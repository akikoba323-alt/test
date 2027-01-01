// A walking human body. The gait is driven by phase but the feet are placed: a planted foot is
// locked to the world until it lifts, the swinging foot flies to where the body will be. Pelvis bob,
// sway, list and rotation, spine counter-rotation, arm swing and foot roll follow published gait
// kinematics, and everything on top (look, breathing, inertia, hands on things) is layered.
import * as THREE from 'three';
import { makeRig, qdeg } from '../sculpt/rig.js';
import { twoBone, setWorldQuat, worldQuat, damp, clamp, sat, mixf, smooth, wrap, Spring } from './ik.js';
import { noise2 } from '../../core/rng.js';
import { Glide, Turn, Mass } from './ease.js';
import { Alive, Ramp, Ease, reachTime } from './alive.js';
import { Gait, Habit } from './gait.js';

// what follows the beat of the steps: trunk and head, then both arms (the right one half a stride later)
const CH = ['pelvisY', 'pelvisX', 'pelvisF', 'pelvisYaw', 'pelvisList', 'pelvisTilt', 'chestYaw', 'chestList', 'chestPitch', 'headYaw', 'headList', 'headPitch', 'shoulder', 'elbow', 'shoulderAbd', 'shoulderUp', 'shoulder', 'elbow', 'shoulderAbd', 'shoulderUp'], RIGHT_ARM = 16;
const TAU = Math.PI * 2, DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
const v4 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qy = new THREE.Quaternion(), qi = new THREE.Quaternion(), su = new THREE.Vector3(), sv = new THREE.Vector3(), sw = new THREE.Vector3();

export const HUMAN_STYLE = { stride: 1, arms: 1, hunch: 0, gap: 0.1, toeOut: 7, drag: 0, sway: 1, bounce: 1, jerk: 0, armOut: 8, elbow: 11, lift: 1, cvT: 0.016, cvL: 0.015, sdW: 0.009 };   // cvT, cvL, sdW: how much one step differs from the next in time, length (shares) and width (m)
export const DEAD_STYLE = { stride: 0.72, arms: 0.25, hunch: 17, gap: 0.12, toeOut: 14, drag: 1, sway: 2.3, bounce: 1.3, jerk: 1, armOut: 10, elbow: 26, lift: 0.4 };

export class Body {
  constructor(geometry, material, style = HUMAN_STYLE, seed = 1) {
    this.rig = makeRig();
    this.b = this.rig.by;
    this.style = { ...style };
    this.seed = seed;
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.renderOrder = -3;   // people first, then their hair, then the crowd, the room last: what they stand in front of need not be worked out
   
    this.mesh.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.rig.bones[0], this.mesh);
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.rig.bones);
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    this.P = this.rig.P; if (style.skull) { this.b.head.scale.setScalar(style.skull); this.b.head.position.y -= 0.016; }   // the bind pose stretches the neck; people carry it shorter
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0;
    this.floor = 0; this.t = seed * 7.3; this.phase = 0; this.moving = 0;
    this.crouch = 0; this.crouchT = 0;
    this.look = { yaw: 0, pitch: 0, w: 1 }; this.lookS = [new Spring(2.6, 0.95), new Spring(2.6, 0.95)];
    this.effort = 0;                    // 0 calm .. 1 out of breath
    this.add = {};                      // additive euler degrees per bone, set by gameplay each frame
    this.ground = {};                   // absolute pelvis offsets
    this.hipOff = new THREE.Vector3();  // body-space pelvis offset (left, up, forward)
    this.nurse = { L: 0, R: 0 };   // how much an arm is spared: 1 hangs or is held as the pose says, and takes no part in walking
    this.hand = { L: { w: 0, p: new THREE.Vector3(), q: null, pole: null, grip: 0.36 }, R: { w: 0, p: new THREE.Vector3(), q: null, pole: null, grip: 0.36 } };
    this.jaw = 0; this.stand = { L: [0, 0], R: [0, 0], toe: 0 };   // where the feet rest when still: extra sideways, forward; toe-out
    this.feet = { L: this.newFoot(1), R: this.newFoot(-1) };
    this.leanF = new Spring(1.7, 0.75); this.leanS = new Spring(1.7, 0.75); this.dip = new Spring(2.4, 0.6);
    this.armLag = new Spring(2.0, 0.5); this.twist = new Spring(1.9, 0.7); this.chestX = new Spring(3.2, 0.42); this.chestZ = new Spring(3.2, 0.42); this.headX = new Spring(3.8, 0.4); this.headZ = new Spring(3.8, 0.4);
    this.prevVel = new THREE.Vector3(); this.prevYaw = 0; this.yawRate = 0;
    this.w = { v: new Float32Array(CH.length), o: new Float32Array(CH.length), d: new Float32Array(CH.length), r: new Float32Array(CH.length), t: 9 }; this.gt = new Gait(); this.gv = 0; this.jump = true; this.weight = new Spring(0.55, 0.9); this.side = seed % 2 ? 0.8 : -0.8; this.restT = 2 + seed % 3; this.hipS = new Spring(7.5, 1); this.ampS = new Spring(1.5, 1); this.runS = new Spring(2.0, 1); this.v01S = new Spring(2.4, 1); this.acc = new THREE.Vector3();
    this.steps = [];                    // footfalls this frame: {side, pos, speed}
    this.hipY = this.P.hipY; this.al = style.jerk ? null : new Alive(seed, style.alive);
    this.first = true; let q = (seed * 7919 + 13) % 2147483647; this.rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; this.gs = () => Math.max(-2.2, Math.min(2.2, Math.sqrt(-2 * Math.log(1e-9 + this.rnd())) * Math.cos(TAU * this.rnd())));   // a random stream of his own
    this.beat = 1; this.half = -1; this.lame = this.style.side || (this.rnd() < 0.5 ? 'L' : 'R');
    this.hab = new Habit(this.gs);
  }
  // what the scene asks for, taken over without a jump
  settle(dt) {
    const J = this.style.jerk ? 2.4 : 1, E = this.ez ||= { add: {}, hip: new Glide(3, 0.3, 7.5), mass: new Mass(26, 7, 0.11), L: null, R: null }; if (!E.L) for (const s of ['L', 'R']) E[s] = { r: new Ramp(0), want: 0, lw: 0, d: 0.4, p: this.al ? new Ease(3, 0.9, (o) => reachTime(o, this.al.o.tempo)) : new Glide(3, 0.9 * J, 11 * J), pole: new Glide(3, 3 * J, 10 * J), w: new Glide(1, 2.5 * J, 11 * J), g: new Glide(2, 6, 12), q: new Turn(7 * J, 9 * J, this.al ? (a) => clamp(0.34 + 0.0042 * a, 0.34, 1) * this.al.o.tempo * (E[s].fast || 1) : null), qw: 0 };
    if (this.first) { this.rw?.set(0, 0, 0); this.gripAt = undefined; for (const s of ['L', 'R']) if (this.handE?.[s]) { this.handE[s].on = undefined; this.handE[s].lo = undefined; } for (const n in E.add) E.add[n].reset(); E.hip.reset(); E.mass.reset(); for (const s of ['L', 'R']) { const h = E[s]; h.p.reset(); h.pole.reset(); h.w.reset(); h.g.reset(); h.q.reset(); h.qw = this.hand[s].q ? 1 : 0; h.want = this.hand[s].plan ?? (this.hand[s].w > 0.5 ? 1 : 0); h.r.set(h.want); h.lw = this.hand[s].w; } }
    const B = this.addE ||= {}; for (const n in this.add) { let G = E.add[n]; if (!G) { G = E.add[n] = this.al ? new Ease(3, 80, (o) => clamp(0.36 + 0.0075 * o, 0.36, 1.1) * this.al.o.tempo, LATE[n] || LATE[n.slice(0, -1)] || 0) : new Glide(3, 80 * J, 10.5 * J); if (!this.first) G.step(Z3, dt); } B[n] = G.step(this.add[n] || Z3, dt); }
    const ho = this.hipOff; this.hipE = E.hip.step([ho.x, ho.y, ho.z], dt); const c = Math.cos(this.yaw), n = Math.sin(this.yaw), mo = this.off = E.mass.step(this.pos.x, this.pos.z, dt), ox = this.pos.x + mo[0], oz = this.pos.z + mo[1]; qy.setFromAxisAngle(UP, this.yaw); qi.copy(qy).invert();
    for (const s of ['L', 'R']) {
      let h = this.hand[s]; const e = E[s], al = this.al; if (al) { (al.held ||= {})[s] = h.w >= 0.02 && !h.rest || this.nurse[s] > 0.3; const g = al.held[s] ? null : al.want(s); h.lent = g ? 0.5 : Math.max(0, (h.lent || 0) - dt); if (g) h = this.gest(s, g); } const H = (this.handE ||= {})[s] ||= { p: new THREE.Vector3(), pole: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0, qw: 0, grip: 0, pinch: 0 }, m = s === 'L' ? 1 : -1; if (al) {   // taken or let go: the whole way is planned at once, by its length
        if (h.w < 0.02) e.fast = 1; else if (e.lw < 0.02 && h.plan === undefined && h.w > 0.15 && h.w < 0.6) e.fast = 0.5; const want = h.plan !== undefined ? h.plan : h.w > e.lw + 1e-4 || h.w > 0.985 ? 1 : h.w < e.lw - 1e-4 || h.w < 0.01 ? 0 : e.want; e.lw = h.w; if (this.first) e.r.set(e.want = want); else if (want !== e.want) { e.want = want; if (want) { v1.setFromMatrixPosition(this.b['hand' + s].matrixWorld); e.d = Math.max(0.08, v1.distanceTo(h.p) - (h.q ? 0.06 : 0)); } e.r.go(want, reachTime(e.d, al.o.tempo) * (want ? 1 : 1.1) * (e.fast || 1)); } H.w = sat(e.r.step(dt)); { const t0 = Math.min(0.16, e.r.T * 0.17), k = sat((e.r.t - t0) / Math.max(0.1, e.r.T - t0)), q = want ? k * k * k * (10 - 15 * k + 6 * k * k) : smooth(0.25, 1, H.w); H.late = this.first ? H.w : want ? damp(H.late ?? 0, q, 40, dt) : Math.min(H.late, q); } H.d = e.ds = H.w < 0.02 ? e.d : damp(e.ds ?? e.d, e.d, 7, dt); h.plan = undefined;   // the wrist turns last, and is done before the hand arrives
        e.dx = (al.n(0.22, 31 + m) * 0.010 + al.n(0.7, 33 + m) * 0.0035) * (h.free || 0); e.dy = (al.n(0.19, 35 + m) * 0.008 + al.n(0.8, 37 + m) * 0.0028) * (h.free || 0);
      } else { H.w = sat(e.w.step([h.w], dt)[0]); H.late = H.w; H.d = 0; } if (h.w > 0.002) H.up = h.up || 0; const g = e.g.step([h.grip, h.pinch || 0], dt); H.grip = g[0]; H.pinch = g[1]; if (al && e.want && e.r.u < 1 && h.grip > 0.25) { const o = smooth(0.05, 0.60, e.r.u) * (1 - smooth(0.74, 1, e.r.u)); H.grip = mixf(H.grip, 0.10, o * 0.85); }   // the fingers open on the way and close as the hand slows down
      const left = e.t && e.want === 0 && e.hp && e.hp.equals(h.p); (e.hp ||= new THREE.Vector3()).copy(h.p); H.left = left;   // let go, and nobody says any more where it should be: it goes on with the body, it does not stay behind in the air
      if (h.w > 0.002 && !left) { const x = h.p.x - ox, z = h.p.z - oz; if (H.w < 0.01) { e.p.reset(); e.pole.reset(); e.q.reset(); } const L = this.live, f = L ? 0.85 * (h.free || 0) : 0; e.t = [x * c - z * n + (L ? L[0] * f + e.dx : 0), h.p.y - this.floor + (L ? L[1] * f + e.dy : 0), x * n + z * c + (L ? L[2] * f : 0)]; if (L) { const a = L[0] * f + e.dx, d = L[2] * f, o = h.o ||= [0, 0, 0]; o[0] = a * c + d * n; o[1] = L[1] * f + e.dy; o[2] = d * c - a * n; } }
      if (!e.t) { H.w = 0; continue; } { const q = e.p.step(e.t, dt); H.p.set(ox + q[0] * c + q[2] * n, this.floor + q[1], oz - q[0] * n + q[2] * c); const r = this.ride, a = h.rode = h.ride || h.free || 0; if (r && a) { H.p.x += r.x * c * a; H.p.z -= r.x * n * a; H.p.y += r.y * a; } H.loose = h.free; h.free = h.ride = 0; }   // going along with the body is asked for anew each time: what is set down somewhere in the world stays where it is
      const po = h.pole, pl = po ? [po.x * c - po.z * n, po.y, po.x * n + po.z * c] : [m * 0.55, -0.75, -0.5], r = e.pole.step(pl, dt); H.pole.set(r[0] * c + r[2] * n, r[1], -r[0] * n + r[2] * c);
      if (h.q && h.w > 0.002) { if (e.qw < 0.01) e.q.reset(); if (!left || !e.tq) e.tq = (e.tq || new THREE.Quaternion()).copy(qi).multiply(h.q); } if (e.tq) H.q.copy(qy).multiply(e.q.step(e.tq, dt)); e.qw = H.w < 0.02 ? (h.q ? 1 : 0) : damp(e.qw, h.q || h.w <= 0.002 ? 1 : 0, 12, dt); H.qw = e.tq ? e.qw : 0;
    }
  }
  // a hand that talks: a place in front of the breastbone, carried by the body
  gest(s, g) { const o = (this.gh ||= {})[s] ||= { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: null, w: 1, grip: 0.3 }, c = Math.cos(this.yaw), n = Math.sin(this.yaw), y = this.floor + this.hipY + 0.335, P = g.p, W = (a, out) => out.set(a[0] * c + a[2] * n, a[1], -a[0] * n + a[2] * c); o.p.set(this.pos.x + P[0] * c + P[2] * n, y + P[1], this.pos.z - P[0] * n + P[2] * c); const P0 = this.at, mx = P0 && Math.abs(this.pos.x - P0.x) < 0.3 ? this.pos.x - P0.x : 0, mz = P0 && Math.abs(this.pos.z - P0.z) < 0.3 ? this.pos.z - P0.z : 0;   // the bones are still where they were a step ago
    if (g.wrist) { this.boneWorld('ftw' + (s === 'L' ? 'R' : 'L'), v3); v3.x += mx; v3.z += mz; v3.y += 0.046; o.p.lerp(v3, g.wrist); } if (g.face) { v3.set(g.m * g.face[0], g.face[1], g.face[2]).applyMatrix4(this.b.head.matrixWorld); v3.x += mx; v3.z += mz; o.p.lerp(v3, g.u); } W(g.X, v1).normalize(); W(g.Y, v2).addScaledVector(v1, -v2.dot(v1)).normalize(); v3.crossVectors(v1, v2); o.q.setFromRotationMatrix(mb.makeBasis(v1, v2, v3)); { const P = g.pole || [0.20, -0.88, -0.45]; o.pole = W([g.m * P[0], P[1], P[2]], o.pole || new THREE.Vector3()); o.up = g.pole ? 1 : 0; } o.grip = g.grip; o.w = 1; o.free = 1 - Math.max(g.wrist, g.face ? g.u : 0); return o; }
  newFoot(m) { return { m, tx: 0, tz: 0, g: new THREE.Vector3(), yaw: 0, from: new THREE.Vector3(), fromYaw: 0, to: new THREE.Vector3(), air: false, u: 0, dur: 0.4, pitch: 0, fromPitch: 0, solo: false, planted: true, h: 0, ankle: new THREE.Vector3(), age: 1, fresh: true, po: 0, pa: 9, T: 0.4, t: 0, late: false, free: false, lack: 0, al: 0, a0: 0, st: 0, peel: 0 }; }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z); this.at?.copy(this.pos); this.floor = y; this.yaw = this.prevYaw = yaw; this.vel.set(0, 0, 0); this.prevVel.set(0, 0, 0);
    for (const s of ['L', 'R']) { const f = this.feet[s]; this.neutral(f, f.g); f.yaw = yaw + f.m * this.style.toeOut * DEG; f.air = f.solo = f.late = f.free = false; f.fresh = true; f.pitch = f.h = f.vx = f.vz = f.pv = f.hv = f.al = f.a0 = f.lack = f.peel = f.st = 0; f.age = 1; this.solveAnkle(f); }
    this.cs = 0; this.fk = 1; this.moving = 0; this.old = null; this.amp = 0; this.ampS.x = this.ampS.v = 0; this.acc.set(0, 0, 0); if (this.wish) this.wish.x = this.wish.z = 0; this.first = true;
    this.gz = this.gl = null; if (this.al) { this.al.g = null; this.al.q.length = this.al.nods.length = 0; } for (const s of ['L', 'R']) { this.hand[s].w = this.hand[s].lent = 0; this.hand[s].plan = undefined; }   // what he was looking at and holding stays behind
    const B = this.b; B.root.position.set(x, y, z); B.root.quaternion.setFromAxisAngle(UP, yaw); B.root.updateWorldMatrix(true, true);   // whoever asks where his head is before the next step gets the new place
  }
  // the body has been lying, falling or getting up by other means (ragdoll.js, rise.js) and walks by itself from here. Where its hands, head and hips are now is
  // let go of over T seconds; its feet stand where they are, as steep and as turned as they are, and the one that is off the floor is on its way down
  takeOver(x, y, z, yaw, T = 0.55) {
    const B = this.b, old = { q: {}, h: new THREE.Vector3().setFromMatrixPosition(B.hips.matrixWorld), hq: worldQuat(B.hips, new THREE.Quaternion()), t: 0, T, L: null, R: null }; for (const n in B) if (!/root|hips|thigh|shin|foot|toe/.test(n)) old.q[n] = B[n].quaternion.clone();
    const F = {}; for (const s of ['L', 'R']) F[s] = { a: new THREE.Vector3().setFromMatrixPosition(B['foot' + s].matrixWorld), q: worldQuat(B['foot' + s], new THREE.Quaternion()) };
    this.place(x, y, z, yaw); for (const s of ['L', 'R']) {
      const f = this.feet[s], { a, q } = F[s]; v1.set(0, 0, 1).applyQuaternion(q); if (Math.abs(v1.y) < 0.97) { f.yaw = yaw + clamp(wrap(Math.atan2(v1.x, v1.z) - yaw), -1.2, 1.2); f.pitch = clamp(-Math.asin(clamp(v1.y, -1, 1)) / DEG, 0, 70); }
      for (let i = 0; i < 24 && f.pitch > 0; i++) { this.solveAnkle(f); if (f.ankle.y <= a.y + 0.008) break; f.pitch = Math.max(0, f.pitch - 3); }   // no steeper than the height of the heel allows: a foot that lay there pointed into the floor
      this.solveAnkle(f); f.g.x += a.x - f.ankle.x; f.g.z += a.z - f.ankle.z; f.h = Math.max(0, a.y - f.ankle.y); f.st = 0;
    }
    const off = (s) => { const f = this.feet[s]; this.solveAnkle(f); old[s] = { a: F[s].a.clone().sub(f.ankle), q: q1.setFromAxisAngle(UP, f.yaw).multiply(q2.setFromAxisAngle(RIGHT, f.pitch * DEG)).invert().multiply(F[s].q).clone() }; return f.h + 0.08 * 2 * Math.acos(Math.min(1, Math.abs(old[s].q.w))); };
    const l = off('L'), r = off('R'), up = this.feet[l > r ? 'L' : 'R'], on = Math.max(l, r) > 0.04;   // the one that is higher, or lies worse, is the one that steps
    for (const s of ['L', 'R']) { const f = this.feet[s]; if (on && f === up) { this.liftoff(f); f.solo = true; f.t = 0; f.T = 0.34; } else if (f.h > 0) { f.h = 0; off(s); } } this.old = old;
  }
  // what is left of the pose it had; the legs are bent after this, so the feet stay where they are
  letGo(dt) {
    const o = this.old, B = this.b; o.t += dt; const k = 1 - smooth(0, o.T, o.t); if (k <= 0) { this.old = null; return; }
    for (const n in o.q) B[n].quaternion.slerp(o.q[n], k); v1.copy(o.h); B.root.updateMatrixWorld(true); B.root.worldToLocal(v1); B.hips.position.lerp(v1, k); worldQuat(B.root, q1).invert().multiply(o.hq); B.hips.quaternion.slerp(q1, k); B.root.updateMatrixWorld(true);
    const e = 1 - smooth(0, 0.24, o.t); if (e > 0) for (const s of ['L', 'R']) this.feet[s].ankle.addScaledVector(o[s].a, e);
  }
  fwd(out, yaw = this.yaw) { return out.set(Math.sin(yaw), 0, Math.cos(yaw)); }
  left(out, yaw = this.yaw) { return out.set(Math.cos(yaw), 0, -Math.sin(yaw)); }
  neutral(f, out) {
    const o = this.stand[f.m > 0 ? 'L' : 'R'], w = this.style.gap * (1 + this.crouch * 0.55), k = f.m * (w + o[0] + (this.al && !o[0] && !o[1] ? this.al.foot[f.m > 0 ? 'L' : 'R'][0] : 0)), z = (f.m > 0 ? 0.035 : -0.035) * (1 + this.crouch * 3.2) + o[1] + (this.al && !o[0] && !o[1] ? this.al.foot[f.m > 0 ? 'L' : 'R'][1] : 0);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return out.set(this.pos.x + c * k + s * z, this.floor, this.pos.z - s * k + c * z);
  }
  // the part that repeats with the steps, at phase p
  wave(p) { const g = this.gt, o = this.wv ||= new Float32Array(CH.length); g.beat(p); for (let i = 1; i < CH.length; i++) o[i] = g.osc(CH[i], i >= RIGHT_ARM); o[0] = this.rise(p); return o; }
  // the rise and fall of the hips (cm), a little earlier than measured at the sacrum: where legs of this length need it
  rise(p) { return this.gt.at('pelvisY', p + 0.035 - 0.015 * clamp(this.runS.x, 0, 1)); }
  // how far the hips ride below standing height on the average, and how much of the measured rise and fall (cm) fits legs of this length
  rideLow(v, run) { return mixf(-0.006 - 0.0115 * Math.min(v, 2), -0.0030 - 0.017 * clamp(v, 2, 4.5), run); }
  rideK(v, run) { return 0.01 * mixf(0.85 + 0.10 * Math.min(v, 2), 0.86, run); }
  // how much less than half of a standing foot's way the foot comes down ahead of the hips
  short(v, run) { return mixf(clamp(0.106 * v - 0.027, 0, 0.17), 0.172 - 0.025 * clamp(v, 2, 4.5), run); }
  strideLen(v) { const k = this.fk ?? 1, n = this.runS ? clamp(this.runS.x, 0, 1) : 0; return (0.50 + mixf(0.68, 0.55, n) * v) * (this.hab?.pace ?? 1) * this.style.stride * (1 - 0.16 * this.crouch) * (1 - 0.06 * (this.load || 0)) * mixf(k > 0 ? mixf(0.66, 1, k) : mixf(0.66, 0.82, -k), 0.47, this.sid || 0); }

  update(dt) {
    if (dt <= 0) return;
    const S = this.style, B = this.b;
    this.nerves?.step(dt); this.settle(dt); this.t += dt; this.steps.length = 0;
    // put somewhere else between two pictures (the story does that behind a cut): the feet come along, they do not stay metres behind
    { const P = this.at ||= this.pos.clone(), x = this.pos.x - P.x, z = this.pos.z - P.z; P.copy(this.pos); if (Math.hypot(x - this.vel.x * dt, z - this.vel.z * dt) > 0.35) for (const s of ['L', 'R']) { const f = this.feet[s]; for (const q of [f.g, f.from, f.to]) { q.x += x; q.z += z; } } }
    const t = this.t, sd = this.seed * 13.7;
    { const w = 9.5, n = Math.max(1, Math.ceil(dt * 30)), h = dt / n; for (let i = 0; i < n; i++) { this.crouchV = (this.crouchV || 0) + (w * w * (this.crouchT - this.crouch) - 2 * w * (this.crouchV || 0)) * h; this.crouch += this.crouchV * h; } }   // going down and up starts and ends softly
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const vf = this.vel.x * sy + this.vel.z * cy, vl = this.vel.x * cy - this.vel.z * sy; // forward / left speed
    const run0 = smooth(1.9, 2.5, speed), v00 = sat(speed / 1.4), run = clamp(this.runS.step(run0, dt), 0, 1), v01 = clamp(this.v01S.step(v00, dt), 0, 1), fk = this.fk = damp(this.fk ?? 1, speed > 0.15 ? clamp(vf / speed, -1, 1) : this.fk ?? 1, 9, dt);
    { const q = speed > 0.15 ? smooth(0.35, 0.9, 1 - Math.abs(fk)) : 0; this.sid = damp(this.sid || 0, q, q > (this.sid || 0) ? 4 : 9, dt); }   // really going sideways, not just turning round
    this.gv = this.first ? speed : damp(this.gv, speed, 9, dt); this.gt.set(this.gv, run);
    // inertia
    const ax = (this.vel.x - this.prevVel.x) / dt, az = (this.vel.z - this.prevVel.z) / dt;
    this.prevVel.copy(this.vel); const dYaw = wrap(this.yaw - this.prevYaw); { const k = 1 - Math.exp(-dt * 14); this.acc.x += (clamp(ax, -8, 8) - this.acc.x) * k; this.acc.z += (clamp(az, -8, 8) - this.acc.z) * k; }
    const af = clamp(ax * sy + az * cy, -14, 14), al = clamp(ax * cy - az * sy, -14, 14);
    this.yawRate = damp(this.yawRate, wrap(this.yaw - this.prevYaw) / dt, 14, dt); this.prevYaw = this.yaw;
    const turn = clamp(this.yawRate, -6, 6);
    // what somebody is about to do shows in the body before the speed does: he leans into it and his hips go down
    const wi = this.wish, will = this.will = damp(this.will || 0, wi ? clamp((wi.x - this.vel.x) * sy + (wi.z - this.vel.z) * cy, -3.4, 3.4) : 0, 14, dt), eager = will * Math.max(1.2, 2.5 * Math.abs(will) - 1.8) * (S.jerk ? 0.4 : 1);
    const leanF = this.leanF.step(af * 1.2 + eager + run * 12 * fk + v01 * 2.2 * fk, dt), leanS = this.leanS.step(-al * 1.1 - turn * speed * 0.9, dt);
    this.chestX.step(-af * 0.55, dt); this.chestZ.step(al * 0.45, dt); this.headX.step(-af * 0.5, dt); this.headZ.step(al * 0.4, dt);
    this.twist.step(-turn * 4.2, dt); const ahd = (this.headTurn ||= new Spring(2.4, 1)).step(clamp(this.turnTo || 0, -1.1, 1.1) * 26, dt);   // the head turns first, the chest with the body, the hips after them
    const dip = this.dip.step(-sat(Math.abs(af) / 14) * 0.035 - Math.min(0.06, will * will * 0.0055), dt);

    // something held before him in both hands: shorter steps, longer on both feet, the shoulders do not swing, and the trunk stays back against the weight
    { const E = this.handE; let two = !this.hand.L.on && !this.hand.R.on; for (const s of ['L', 'R']) { const h = E?.[s]; if (!two || !h || h.w < 0.6) { two = false; break; } const x = h.p.x - this.pos.x, z = h.p.z - this.pos.z, u = x * cy - z * sy, w = x * sy + z * cy, y = h.p.y - this.floor; if (w < 0.18 || Math.abs(u) > 0.34 || y < 0.7 || y > 1.35) two = false; } this.load = damp(this.load || 0, two ? 1 : 0, 4, dt); }

    // ---- gait phase
    // the legs keep the beat they are about to need: quick at a start, and still quick while coming to a stop
    const soon = this.wish ? Math.min(Math.max(speed, Math.hypot(this.wish.x, this.wish.z)), speed + 1.3) : speed, cs = this.cs = Math.max(soon, speed, damp(this.cs ?? 0, speed, 2.2, dt)), L = this.strideLen(speed), brisk = this.brisk = damp(this.brisk || 0, smooth(0.5, 1.7, Math.abs(this.turnTo || 0)) * (1 - smooth(1.0, 2.0, speed)) * (1 - smooth(3.2, 5, Math.abs(this.yawRate))), 9, dt), T = clamp(this.strideLen(cs) / Math.max(cs, 0.05) * (1 - 0.4 * brisk), 0.5, 2.1);   // turning round takes more and quicker steps
    const duty = mixf(0.612 - 0.034 * Math.min(speed, 2) + 0.015 * (this.load || 0), 0.405 - 0.03 * clamp(speed, 2, 4.5), run), G = this.gt;   // how much of a stride a foot stands
    // hold: knocked, he stands on the old feet for a moment before the first step comes
    this.hold = Math.max(0, (this.hold || 0) - dt); const go = speed > 0.12 && !(this.hold > 0);
    if (go && !this.moving) {
      // step off with the foot that is further behind the direction of travel; one that is in the air already goes on
      const d = (f) => (f.g.x - this.pos.x) * this.vel.x + (f.g.z - this.pos.z) * this.vel.z;
      const A0 = this.feet.L.air, B0 = this.feet.R.air; const side = Math.abs(vl) > 0.45 * speed ? vl / speed : Math.abs(this.turnTo || 0) > 0.6 ? this.turnTo : 0;   // going off to one side it is the leg of that side that opens the way
      this.phase = (A0 !== B0 ? A0 : side ? side > 0 : d(this.feet.L) < d(this.feet.R)) ? duty : (duty + 0.5) % 1; this.jump = true;
      this.moving = 1;
    } else if (!go && this.moving && !this.feet.L.air && !this.feet.R.air) this.moving = 0;
    // every step takes its own time (cvT), one side a little longer than the other, and the time spent on a bad leg is shorter (asym)
    const H = this.hab; if (go) { const hf = Math.floor(this.phase * 2), other = ((this.phase + (this.lame === 'L' ? 0.5 : 0)) % 1) >= duty; if (hf !== this.half) { this.half = hf; this.beat = 1 + this.gs() * (S.cvT || 0); if (hf === 0) H.stride(); } let rush = 0; for (const q of ['L', 'R']) { const f = this.feet[q], x = (this.phase + (q === 'R' ? 0.5 : 0)) % 1; if (!f.air && x > 0.08 && x < duty - 0.06) rush = Math.max(rush, smooth(25, 65, f.pitch - Math.max(0, G.at('foot', x)))); } this.rush = damp(this.rush || 0, rush, 18, dt);   // a standing foot that is left behind before its time: the next step comes sooner
      this.phase = (this.phase + dt / T * (1 + this.rush * 1.4) * clamp(this.beat * (1 + (hf ? 1 : -1) * H.uneven) * (S.asym ? (other ? 1 + S.asym : 1 - S.asym * 0.6) : 1), 0.45, 1.9)) % 1; } H.step(dt);
    // turned or pushed until the standing leg trails further than a step ever does: take the next step now
    if (go && !this.feet.L.air && !this.feet.R.air) for (const s of ['L', 'R']) { const f = this.feet[s], pf = (this.phase + (s === 'R' ? 0.5 : 0)) % 1, lim = Math.max(0.34, L * duty * 0.5 + this.short(speed, run) + 0.07) + 0.18 * (1 - Math.abs(fk)); if (pf > 0.30 && pf < duty - 0.01 && ((this.pos.x - f.g.x) * this.vel.x + (this.pos.z - f.g.z) * this.vel.z) / speed > lim) { this.phase = (this.phase + duty - pf) % 1; this.jump = true; break; } }
    const p = this.phase;
    const A = this.amp = clamp(this.ampS.step(go ? 1 : 0, dt), 0, 1.1);

    // ---- feet
    const skip = this.jump || this.skip, ahead = Math.max(0, fk), some = Math.min(1, v00 * 2.2), strike = G.at('foot', 0) * ahead * some * (1 - S.drag * 0.8) + 14 * Math.max(0, -fk) * v01;
    for (const s of ['L', 'R']) {
      const f = this.feet[s], pf = (p + (s === 'R' ? 0.5 : 0)) % 1;
      f.age += dt; const gx = f.g.x, gz = f.g.z; if (!f.air && dYaw) this.swivel(f, dYaw); const p0 = f.pitch, h0 = f.h;
      const lame = S.drag && s === this.lame ? S.drag : 0;
      const other = this.feet[s === 'L' ? 'R' : 'L'], keep = () => { f.vx = (f.g.x - gx) / dt; f.vz = (f.g.z - gz) / dt; f.pv = (f.pitch - p0) / dt; f.hv = (f.h - h0) / dt; this.solveAnkle(f); };
      // a foot the body has left behind is picked up at once, whatever the beat says
      if (!f.air && !f.free && f.age > 0.07 && (f.lack || 0) > 0.060 && (!other.air || other.u > 0.72) && !(go && pf < duty && (duty - pf) * T < 0.10)) { this.liftoff(f); f.free = true; f.t = 0; f.T = clamp(0.20 + (f.lack - 0.05) * 0.5, 0.20, 0.30); }
      if (f.free) {
        f.t += dt; const k = sat(f.t / f.T), ah = (1 - k) * f.T + (go ? duty * T * 0.42 : 0), w = S.gap, yl = this.facing((1 - k) * f.T); f.u = k; this.coast(ah, 0, v2);
        v3.set(this.pos.x + v2.x + Math.cos(yl) * w * f.m, this.floor, this.pos.z + v2.z - Math.sin(yl) * w * f.m); this.beside(f, other, v3, f.yw = wrap(yl + f.m * S.toeOut * DEG + this.ahead(f, yl)), yl); this.chase(f, v3, dt); this.fly(f, k, f.yw, strike * 0.4, 0.045 + run * 0.05); this.round(f, other, k * k * (3 - 2 * k), f.yw, dt);
        if (k >= 1) { this.land(s, f, Math.max(0.6, speed)); if (go && !(other.air && !other.free && pf < duty - 0.12)) { this.phase = s === 'R' ? 0.5 : 0; this.jump = true; } } keep(); continue;
      }
      if (go) {
        const broken = f.air && f.solo; f.solo = false;
        if (pf >= duty && (f.air || (1 - pf) * T > 0.13)) {
          const u = (pf - duty) / (1 - duty);
          if ((!f.air || broken || f.late) && (1 - u) * (1 - duty) * T < 0.17) { this.liftoff(f); f.late = false; f.free = true; f.t = 0; f.T = 0.21; f.g.y = this.floor; keep(); continue; }   // too late in the beat for a whole step: a quick one of its own
          if (!f.air || broken || f.late) { this.liftoff(f); f.late = false; f.u0 = u; f.T = Math.max(0.12, (1 - u) * (1 - duty) * T); }
          const k = f.u0 < 0.98 ? sat((u - f.u0) / (1 - f.u0)) : 1; f.u = k;
          { const rem = (1 - u) * (1 - duty) * T, back = 0.06 + 0.085 * Math.sin(-Math.min(0, strike) * DEG) - 0.06 * Math.cos(strike * DEG) + (this.lead || 0) * ahead, d0 = this.coast(rem, 0, v2).length(), d1 = this.coast(rem + duty * T * 0.5, this.short(speed, run) * v01 - back, v2).length(), hl = this.hipY + (this.rise(0) - this.rise(p)) * this.rideK(speed, run) * A * sat(v01 * 2.2) - 0.035 - this.P.ankle - 0.016 * v01, lim = d0 + Math.sqrt(Math.max(0.04, 0.361 + 0.361 * Math.cos((6 + 9 * run) * DEG) - hl * hl)) + back - 0.005 - 0.015 * run; if (d1 > lim) v2.multiplyScalar(lim / d1); f.far = lim - d0; }   // where the body will be, speeding up or slowing down as it is
          const sidle = this.sid, w0 = mixf(S.gap * (S.jerk ? 0.86 : 0.62), S.gap * 0.4, run) + this.crouch * 0.05, w = w0 + sidle * Math.max(0.10, L * 0.25 + 0.062 - w0) + (f.rw || 0); if (f.rl) v2.multiplyScalar(1 + f.rl);   // going sideways the one foot steps out and the other closes up to it
          const yl = this.facing((1 - u) * (1 - duty) * T); v3.set(this.pos.x + v2.x + Math.cos(yl) * w * f.m, this.floor, this.pos.z + v2.z - Math.sin(yl) * w * f.m); f.yw = wrap(yl + f.m * (S.toeOut + lame * 16) * DEG + this.ahead(f, yl)); if (duty > 0.5) { this.beside(f, other, v3, f.yw, yl); this.within(f, v3, (1 - u) * (1 - duty) * T, yl); } this.chase(f, v3, dt);
          this.swing(f, k, pf, f.yw, strike, S.lift * (1 - lame * 0.75) * (1 + sidle * 1.2), f.big = k < 0.02 ? some * Math.max(0.2, ahead) : damp(f.big ?? 1, some * Math.max(0.2, ahead), 4, dt), dt); this.round(f, other, G.tab(G.along, k), f.yw, dt);
        } else {
          if (f.air && f.h > 0.014 + run * 0.01) { // the step is over before the foot is down: bring it down, do not drop it
            if (!f.late) { this.liftoff(f); f.late = true; f.T = 0.13; f.t = 0; } f.t += dt; const k = sat(f.t / f.T); f.u = k; this.fly(f, k, wrap(this.yaw + f.m * S.toeOut * DEG), 0, 0, f.fromPitch * 0.4); if (k < 1) { keep(); continue; }
          }
          if (f.air) { this.land(s, f, speed); f.sx = clamp(f.vx, -2, 2); f.sz = clamp(f.vz, -2, 2); }
          if (f.age < 0.05 && (f.sx || f.sz)) { const e = Math.exp(-f.age / 0.015) * dt; f.g.x += f.sx * e; f.g.z += f.sz * e; } else f.sx = f.sz = 0;   // the heel does not stop dead: the last of its speed goes within a few hundredths of a second
          const st = Math.min(1, pf / duty); f.st = st;
          // down on the heel, flat at once, and up again on the ball
          const sole = (x) => { const q = G.at('foot', x); return (x < 0.115 ? strike * (1 - x / 0.115) ** 2.6 : 0) + q * smooth(1.5, 7, q) * smooth(0.10, 0.22, x) * some * Math.max(0.15, fk) * (1 - S.drag * 0.45) * (1 - lame * 0.5); }, want = sole(pf);
          if (f.fresh || skip) { f.po = f.pitch - (skip ? want : sole(Math.max(0, pf - dt / T))); f.pa = 0; f.fresh = false; }
          f.pa += dt; f.pitch = want + f.po * (1 + 30 * f.pa) * Math.exp(-30 * f.pa); f.h = 0;
        }
      } else {
        // standing: finish the swing, then take small corrective steps
        this.neutral(f, v1); const yw = wrap(this.yaw + f.m * (S.toeOut + this.stand.toe + (this.al ? this.al.foot[s][2] : 0)) * DEG), al = this.al, free = al && al.move[s] && al.load.x * f.m < -0.25 && this.hipE[1] > -0.1;
        const err = Math.hypot(f.g.x - v1.x, f.g.z - v1.z), ye = Math.abs(wrap(yw - f.yaw));
        if (f.air && !f.solo) { const up = f.h; this.liftoff(f); f.solo = true; f.h0 = up; f.T = 0.24 + Math.min(0.16, err * 0.25); f.t = 0; }
        else if (!f.air && !other.air && f.age > 0.10 && (err > (free ? 0.025 : 0.085) || ye > (free ? 0.09 : 0.42)) && (other.age > 0.16 || err > 0.2)) { this.liftoff(f); f.solo = true; f.T = 0.30 + Math.min(0.16, err * 0.3); f.t = 0; if (al) al.move[s] = false; }
        if (f.air) { f.t += dt; const k = sat(f.t / f.T); f.u = k; this.beside(f, other, v1, yw); f.to.copy(v1); this.fly(f, k, yw, 0, 0.022 + Math.min(0.05, err * 0.12), 12); this.round(f, other, k * k * (3 - 2 * k), yw, dt); if (k >= 1) this.land(s, f, 0.5, al ? 0.12 : 1); }
        else { f.pitch = damp(f.pitch, 0, 14, dt); f.h = 0; f.fresh = true; f.st = 0; }
      }
      keep();
    }

    // ---- pelvis
    this.brP = (this.brP ?? sd) + dt * mixf(1.5, 4.4, this.effort); const idle = 1 - A, AL = this.al, o = AL ? AL.step(dt, idle * (1 - this.crouch), this.effort) : null, breath = AL ? AL.lift * 2 - 1 : Math.sin(this.brP), bA = mixf(0.7, 2.2, this.effort);
    const jerk = S.jerk ? noise2(t * 1.7 + sd, 3.1) * S.jerk : 0, jerk2 = S.jerk ? noise2(t * 2.6 + sd, 9.7) * S.jerk : 0;
    // everything that follows the phase of the step. When the step starts over somewhere else, what it was is let go of smoothly
    const W = this.w; if (this.going !== go) { this.going = go; this.jump = true; } if (this.jump) { const e = 0.01, on = go ? dt / T / e : 0, n = this.wave(this.phase + e); for (let i = 0; i < CH.length; i++) W.r[i] -= n[i] * on; const q = this.wave(this.phase); for (let i = 0; i < CH.length; i++) { W.o[i] = W.v[i] - q[i]; W.d[i] = (W.r[i] + q[i] * on) / dt; } W.t = 0; this.jump = false; this.skip = true; } else this.skip = false;
    W.t += dt; { const wave = this.wave(this.phase), e = Math.exp(-11 * W.t); for (let i = 0; i < CH.length; i++) { const x = wave[i] + (W.o[i] + (W.d[i] + 11 * W.o[i]) * W.t) * e; W.r[i] = x - W.v[i]; W.v[i] = x; } }
    const [, pvX, pvF, pvY, pvL, pvT, chY, chL, chP, hdY, hdL, hdP] = W.v, pvU = W.v[0];
    // standing still the weight goes from one leg to the other, and the free knee gives
    this.restT -= dt; if (this.restT < 0) { this.restT = 4 + 5 * (0.5 + 0.5 * noise2(t * 1.3, sd + 2)); this.side = this.side > 0 ? -0.55 - 0.45 * Math.abs(noise2(t, sd)) : 0.55 + 0.45 * Math.abs(noise2(t, sd + 1)); if (noise2(t * 2.1, sd + 6) > 0.45) this.side *= 0.15; }
    const wt = this.weight.step(this.side * idle * (1 - this.crouch) * (this.calm ?? 1) * (S.jerk ? 0.4 : 1), dt);
    // standing: where the feet are, and how much of him is over which of them. Somebody sitting, or with his hands on a table, shifts less
    const ft = this.feet, half1 = Math.abs((ft.L.g.x - ft.R.g.x) * cy - (ft.L.g.z - ft.R.g.z) * sy) * 0.5, mid1 = ((ft.L.g.x + ft.R.g.x) * 0.5 - this.pos.x) * cy - ((ft.L.g.z + ft.R.g.z) * 0.5 - this.pos.z) * sy, half0 = this.halfS = damp(this.halfS ?? half1, half1, 7, dt), mid0 = this.midS = damp(this.midS ?? mid1, mid1, 7, dt), seat = sat(-this.hipE[1] * 4), busy = this.busy = damp(this.busy ?? 0, AL && ['L', 'R'].some((s) => this.handE[s].w > 0.5 && !this.handE[s].loose && !AL.g) ? 1 : 0, 3, dt), lo = o ? o.load * (1 - this.crouch) * (this.calm ?? 1) * (1 - seat) * (1 - 0.6 * busy) * idle : 0, w0 = o ? lo : wt, drop = o ? lo * 9 : wt * 3.4;
    const sway = (pvX * 0.01 + H.x) * A * S.sway + (o ? (clamp(mid0, -0.05, 0.05) + o.sx) * idle + lo * clamp(half0, 0.06, 0.16) * 0.80 : wt * 0.030 + noise2(t * 0.23 + sd, 0.5) * 0.008 * idle * S.sway);
    const gz = o ? this.gaze(dt, o) : null, gc = gz ? gz.chest : 0;
    // jolt: what hits him from outside (react.js). It does not go through settle(), which would make a slow curve of it
    const add = (n) => { const a = this.addE[n] || Z3, j = this.jolt && this.jolt[n]; return j && (j[0] || j[1] || j[2]) ? [a[0] + j[0], a[1] + j[1], a[2] + j[2]] : a; };
    const rot = (n, x, y, z) => { const a = add(n); qdeg(x + a[0], y + a[1], z + a[2], B[n].quaternion); };
    // the trunk goes over the bad leg while it carries the weight; to get a leg past that does not bend, the other goes up on its toes and the hip is hitched
    const bad = this.feet[this.lame], hitch = this.hitch = damp(this.hitch || 0, S.circ && bad.air && !bad.solo ? Math.sin(Math.PI * bad.u) * A : 0, 18, dt), bs = this.lame === 'L' ? -1 : 1;
    const onLame = S.lurch ? this.thrown = damp(this.thrown || 0, smooth(0, 1, Math.max(0, Math.cos(TAU * (this.phase + (this.lame === 'L' ? 0 : 0.5) + 0.05 - duty * 0.5)))) * A * sat(v01 * 2.5) * S.lurch * bs, 15, dt) : 0, tl = (S.tilt || 0);
    const pyaw = (pvY * fk + H.yaw) * A, list = (pvL + H.list) * A + drop - hitch * (S.circ || 0) * 90 * bs, tilt = (pvT + H.tilt) * A;
    const cr = this.crouch, st = this.bent = damp(this.bent || 0, o && Math.abs(this.crouchT - cr) < 0.15 ? 4 * sat(cr) * (1 - sat(cr)) : 0, 3.5, dt), hun = S.hunch + jerk * 6;
    // sitting low with the knees drawn up the pelvis rolls back and the small of the back goes round: a hip does not bend that far by itself
    const sg = this.sag = damp(this.sag || 0, this.hipE[1] < -0.30 ? clamp((this.sag || 0) + Math.max(this.flex?.L || 0, this.flex?.R || 0) - 116, 0, 42) : 0, 7, dt);
    rot('hips', -sg + tilt + 2.5 * A + leanF * 0.42 + cr * 17 + st * 9 + hun * 0.2 + (o ? o.pitch + idle : 0), pyaw + this.twist.x + w0 * (o ? 4.5 : 3.0) + (o ? gz.hips + o.turn : 0), list + leanS * 0.35 + (o ? o.roll : noise2(t * 0.2 + sd, 7) * 0.8 * idle));
    const hx = sway + this.hipE[0], hz = pvF * 0.01 * A * fk + leanF * 0.0022 + this.hipE[2] - cr * 0.05 - st * 0.04 + (o ? o.sz * (1 - cr) * (1 - seat) : 0); this.lead = leanF * 0.0022 + (this.gt.at('pelvisF', 0) - this.gt.mean('pelvisF')) * 0.01 * A * fk;   // how far the hips are ahead of the middle when a foot comes down
    if (o) { const L = this.live ||= [0, 0, 0]; L[0] = (sway + o.sx * 0.35) * idle; L[1] = (AL.lift - 0.4) * 0.0035 + (this.hipY - this.hipE[1] - this.P.hipY) * idle; L[2] = o.sz * 1.3 * idle; for (const s of ['L', 'R']) this.hand[s].free = this.hand[s].rest = this.hand[s].ride = 0; }
    const px = this.pos.x + this.off[0] + cy * hx + sy * hz, pz = this.pos.z + this.off[1] - sy * hx + cy * hz;
    B.root.position.set(px, this.floor, pz); qdeg(0, 0, 0, B.root.quaternion).setFromAxisAngle(UP, this.yaw);
    { const R = this.ride ||= { x: 0, y: 0 }; R.x = pvX * 0.0085 * A * S.sway; R.y = pvU * this.rideK(speed, run) * S.bounce * A * sat(v01 * 2.2) * 0.85; }   // what he carries goes along with him as he walks (hand.ride, and the thing in his hands)
    // how high the hips ride. The curve people make is the line to follow; the ground and the places the feet have found are made up for slowly
    const l1 = B.shinL.position.length(), l2 = B.footL.position.length(), R0 = l1 + l2, legAt = (k) => Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos((k + 3.5) * DEG));   // hip to ankle with the knee bent by k
    const low = hitch * (S.circ || 0) * 0.35 - (this.sink || 0) - cr * 0.3 + st * 0.05 + dip + breath * 0.0016 * bA + this.hipE[1] - S.hunch * 0.0016, top0 = this.P.hipY - 0.0055 - (o ? 0 : Math.abs(wt) * 0.006);
    for (const s of ['L', 'R']) { const f = this.feet[s], o = (f.o ||= new THREE.Vector3()).copy(B['thigh' + s].position).applyQuaternion(B.hips.quaternion).applyQuaternion(B.root.quaternion); f.jx = px + o.x; f.jz = pz + o.z; }   // where the hip joints are
    const topOf = (f, l) => f.ankle.y - this.floor - f.o.y + Math.sqrt(Math.max(0.02, l * l - (f.ankle.x - f.jx) ** 2 - (f.ankle.z - f.jz) ** 2));
    let num = 0, den = 0; for (const s of ['L', 'R']) {
      const f = this.feet[s], pf = (p + (s === 'R' ? 0.5 : 0)) % 1; if (f.air) continue; const wl = go || f.st ? smooth(-0.03, 0.07, pf) * (1 - smooth(duty - 0.17, duty - 0.05, pf)) : 1;
      num += wl * topOf(f, legAt(mixf(3, Math.max(2, G.at('knee', pf)), A * v01))); den += wl;
    }
    const mid = this.P.hipY + this.rideLow(speed, run) - 0.014 * (1 - Math.abs(fk)), line = mixf(top0, mid, A * v01) + pvU * this.rideK(speed, run) * S.bounce * A * sat(v01 * 2.2), off = den > 0.3 ? clamp(num / den - line, -0.03, 0.015) * idle : 0; this.hErr = this.first ? off : damp(this.hErr || 0, off, mixf(8, mixf(4, 2, run), A), dt);
    const base = line + this.hErr + low + H.y * A; let hy = base;
    // a leg that stands on something decides how high the pelvis can be; one in the air only as it comes down; one that trails goes up on its toes instead
    const reach = R0 * 0.997, K = 0.010, way = this.way ||= { x: sy, z: cy }; if (speed > 0.25) { way.x = this.vel.x / speed; way.z = this.vel.z / speed; }   // the way he goes, or went last
    for (const s of ['L', 'R']) {
      const f = this.feet[s], trail = smooth(0.06, 0.22, -((f.g.x - f.jx) * way.x + (f.g.z - f.jz) * way.z)), tip = f.trail = f.air ? 0 : trail * sat(fk + 0.25);
      let top = topOf(f, reach); if (tip > 0) { const q = f.pitch; f.pitch = Math.max(q, 68 * tip); this.solveAnkle(f); top = Math.max(top, topOf(f, reach)); f.pitch = q; this.solveAnkle(f); }
      f.al = f.air ? Math.max(0.3 * (1 - smooth(0.72, 1, f.u)), (f.a0 || 0) * (1 - smooth(0, 0.9, f.u))) : f.st ? 0.13 * smooth(0.72, 1, f.st) * trail : 0; top += f.al; const d = hy - top;
      f.lack = f.air ? 0 : base - top; hy = d > K ? top : d < -K ? hy : hy - (d + K) * (d + K) / (4 * K);
    }
    hy = Math.max(hy, base - 0.13) - base; if (this.first) { this.hipS.x = hy; this.hipS.v = 0; }
    this.hipS.f = hy > this.hipS.x ? mixf(5, 1.4, o ? idle : 0) : 7; this.hipY = base + this.hipS.step(hy, dt); this.first = false; B.hips.position.set(0, this.hipY, 0);
    // the heel comes up as the knee gives: as far as it takes for the knee to be bent the way it is at that moment of a step
    for (const s of ['L', 'R']) {
      const f = this.feet[s], hj = this.hipY + f.o.y + this.floor, D = () => { this.solveAnkle(f); return Math.hypot(f.ankle.x - f.jx, f.ankle.y - hj, f.ankle.z - f.jz); }; if (f.air && cr > 0.4) this.heelUp(f, D, smooth(0.4, 0.9, cr)); if (f.air || f.free) continue; const pf = (p + (s === 'R' ? 0.5 : 0)) % 1, q = f.pitch;
      const w = f.hw = clamp((go ? 1 : 0) * smooth(0.45, 0.9, f.st) * ahead * some * A * f.trail * (1 - S.drag * 0.5), 0, (f.hw || 0) + dt * 7), d0 = D(), M = legAt(3 + 8 * run), m = 0.006; let L1 = mixf(d0, legAt(Math.max(3, G.at('knee', pf) + H['knee' + s])) + Math.min(0, low), w); { const e = L1 - M; if (e > -m) L1 = M - (e > m ? 0 : (m - e) * (m - e) / (4 * m)); }
      if (Math.abs(L1 - d0) > 1e-4 && f.trail > 0) { let a = L1 < d0 ? q : q * 0.6, b = L1 < d0 ? Math.max(q, 80 * f.trail) : q; for (let i = 0; i < 12; i++) { f.pitch = (a + b) * 0.5; if (D() > L1) a = f.pitch; else b = f.pitch; } f.pitch = (a + b) * 0.5; this.solveAnkle(f); }
      // low down the shin leans further than an ankle bends: the heel comes up
      if (cr > 0.05 || this.hipE[1] < -0.05) this.heelUp(f, D, 1);
      f.pv = (f.pitch - (f.lastP ?? f.pitch)) / dt;
    }
    for (const s of ['L', 'R']) this.feet[s].lastP = this.feet[s].pitch;
    // work for both hands that lies to one side: the back turns to it
    { const E = this.handE, l = E?.L, q = E?.R; let a = 0; if (o && l && q && !this.hand.L.on && l.w > 0.5 && q.w > 0.5) { const x = (l.p.x + q.p.x) * 0.5 - this.pos.x, z = (l.p.z + q.p.z) * 0.5 - this.pos.z, u = x * cy - z * sy, w = x * sy + z * cy; if (w > 0.12) a = clamp(Math.atan2(u, w) / DEG * 0.62, -25, 25); } this.toWork = damp(this.toWork || 0, a, 3.2, dt); } const tw = this.toWork;
    // spine counter-rotates the pelvis; the chest carries breathing and inertia
    const ld = this.load * A, cyaw = (chY * fk * (1 - 0.6 * ld) + H.chestYaw) * A - pyaw - this.twist.x - w0 * (o ? 3.6 : 2.2) - (o ? o.turn * 0.5 : 0), clist = (chL + H.chestList) * A - list - (o ? drop * 0.32 : 0), cpit = (chP + H.chestPitch) * A - tilt - 3 * ld;
    rot('sp1', sg * 0.34 + cpit * 0.35 + leanF * 0.18 + cr * 7 + st * 4 + hun * 0.25 + this.chestX.x * 0.3 - (o ? 1.5 * idle : 0), cyaw * 0.3 + gc * 0.3 + tw * 0.34, clist * 0.45 + leanS * 0.2 + this.chestZ.x * 0.3 + onLame * 0.5 + tl * 0.4);
    rot('sp2', sg * 0.28 + cpit * 0.35 + leanF * 0.16 + cr * 6 + st * 3 + hun * 0.3 - breath * 0.5 * bA + this.chestX.x * 0.4, cyaw * 0.35 + gc * 0.35 + tw * 0.36, clist * 0.4 + leanS * 0.2 + this.chestZ.x * 0.4 + onLame * 0.5 + tl * 0.6);

    // ---- look: spread over chest, neck and head
    const LT = this.lookT ||= [0, 0], lt = (i, x, r) => { LT[i] += clamp(x - LT[i], -r * dt, r * dt); return LT[i]; }; const ly = gz ? gz.head + gz.neck + gc : this.lookS[0].step(lt(0, clamp(this.look.yaw, -1.35, 1.35) * this.look.w, 5.5), dt) / DEG, lp = gz ? gz.pitch : this.lookS[1].step(lt(1, clamp(this.look.pitch, -0.9, 0.8) * this.look.w, 4), dt) / DEG;
    rot('chest', sg * 0.16 + cpit * 0.3 + leanF * 0.08 + cr * 2 + hun * 0.35 - breath * 0.9 * bA + this.chestX.x * 0.3 + lp * 0.12 + (o ? o.chest[0] : 0), tw * 0.3 + cyaw * 0.35 + (o ? gc * 0.35 + o.chest[1] : ly * 0.2), clist * 0.15 + leanS * 0.15 + this.chestZ.x * 0.3 + (o ? o.chest[2] : 0));
    const carry = (2.5 * A + leanF * 0.84 + cr * 32 + st * 16 + hun * 0.55) * 0.88;   // keep the gaze level
    const hyw = (hdY + H.headYaw) * A - (pyaw + this.twist.x + cyaw) * 0.9 + ahd - (o ? w0 * 4.05 + o.turn * 0.45 : 0), lev = o ? drop * 0.256 - o.roll * 0.5 : 0, hl = (hdL - chL + H.headList - H.chestList) * A, hp = (hdP - chP + H.headPitch - H.chestPitch) * A;
    rot('neck', hp * 0.45 - carry * 0.5 + lp * 0.38 + breath * 0.5 * bA + jerk2 * 5, (gz ? gz.neck : ly * 0.34) + hyw * 0.4, hl * 0.4 - leanS * 0.3 + this.headZ.x * 0.5 + jerk * 7 + lev * 0.4 + (gz ? gz.roll * 0.4 : 0));
    rot('head', hp * 0.55 - carry * 0.5 + lp * 0.5 + this.headX.x + S.hunch * 0.15 + (o ? o.head[0] + gz.dip : noise2(t * 0.35 + sd, 2) * 1.3), (gz ? gz.head + o.head[1] : ly * 0.46) + hyw * 0.6 + (o ? 0 : noise2(t * 0.27 + sd, 5) * 2 * idle), hl * 0.6 - leanS * 0.35 + this.headZ.x + jerk2 * 9 + lev * 0.6 + (gz ? gz.roll * 0.6 + o.head[2] : 0));
    if (gz) {
      const E = (i) => { let q = (this.addE.neck?.[i] || 0) + (this.addE.head?.[i] || 0); if (this.jolt) for (const n of TRUNK) q += this.jolt[n]?.[i] || 0; return q; };   // what is meant to move it: a pose, a knock
      this.aim((hdP + H.headPitch) * A + carry * 0.136 - cr * 3.8 + lp + this.chestX.x + this.headX.x + 0.5 * (o.pitch + o.chest[0]) - 0.9 * breath * bA + o.head[0] + gz.dip + E(0), (hdY + H.headYaw) * A + (chY * fk + H.chestYaw) * A * 0.1 + ahd + gz.yaw + o.head[1] + E(1), (hdL + H.headList) * A + leanS * 0.25 + this.chestZ.x + this.headZ.x * 1.5 - drop * 0.064 + 0.5 * (o.roll + o.chest[2]) + gz.roll + o.head[2] + E(2), gz.k);
    }
    rot('jaw', this.jaw * 16 - (this.shut || 0), 0, 0);

    // ---- arms
    const arm0 = S.arms * A * (1 - 0.85 * sat(cr * 1.5)), ra0 = clamp((this.armR ||= new Spring(1.25, 1)).step(run0, dt), 0, 1), lag = this.armLag.step(-af * 0.8, dt);
    for (const s of ['L', 'R']) {
      const own = 1 - sat(this.nurse[s]), arm = arm0 * own, ra = ra0 * own, m = s === 'L' ? 1 : -1, j = m > 0 ? 12 : RIGHT_ARM, big = 1 + H['swing' + s], cc = -(W.v[j] * fk * arm * big - 24 * ra * S.arms), ce = W.v[j + 1] * arm * big + H['elbow' + s] * A, ab = W.v[j + 2] * arm, up = W.v[j + 3] * arm;
      const el = mixf(S.elbow + 2, Math.max(4, mixf(S.elbow + 12, 102, ra * S.arms) + ce), A * mixf(1, Math.max(0, fk), run)) + cr * 66;
      const c0 = add('clav' + s), u0 = add('uarm' + s), f0 = add('farm' + s), h0 = add('hand' + s);
      qdeg(c0[0], c0[1] - m * cc * 0.05, c0[2] + m * (up * 3.6 + breath * 0.7 * bA + (o ? o.clav : 0) + 1.5 * run - (S.skull ? 7 : 0)), B['clav' + s].quaternion);
      const nx = S.jerk ? noise2(t * 1.1 + sd, m * 4) * 9 * S.jerk : noise2(t * 0.3 + sd, m * 4) * 1.4;
      qdeg(5.0 * A * (1 - run) - 1 + cc - chP * A - leanF * 0.84 * ra + lag - cr * 22 - st * 15 + H['arm' + s] * A + nx - S.hunch * 0.7 + u0[0] + (o ? AL.rest[s][0] * idle : 0), m * (4 + run * 10) + u0[1], m * (S.armOut + 2.2 * v01 + ab * 0.55 + cr * 7 + (this.clear ||= { L: 0, R: 0 })[s]) - leanS * 0.35 + u0[2], B['uarm' + s].quaternion);
      let fl = el - f0[0] - nx * 0.7 + (o ? AL.rest[s][1] * idle : 0); if (fl > 112) fl = 112 + 32 * (1 - Math.exp((112 - fl) / 32)); else if (fl < 3) fl = 3 * Math.exp((fl - 3) / 6);
      qdeg(-fl, m * 6 + f0[1], f0[2], B['farm' + s].quaternion);
      qdeg(0, m * -19 * (1 - this.handE[s].w), 0, B['ftw' + s].quaternion);
      qdeg(-4 - ce * 0.2 * fk + h0[0], m * -19 + h0[1], m * -4 + h0[2], B['hand' + s].quaternion);
      this.fingers(s, m, this.handE[s].grip + (1 - this.handE[s].w) * ra * 0.22 * S.arms + noise2(t * 0.5 + sd, m * 8) * 0.05, this.handE[s].pinch);
    }
    B.root.updateMatrixWorld(true); this.stretch(dt);

    if (this.old) this.letGo(dt);
    // ---- legs
    const fl = this.feet.L.g, fr = this.feet.R.g, split = cr > 0.02 ? smooth(0.25, 0.60, Math.abs((fl.x - fr.x) * sy + (fl.z - fr.z) * cy)) : 0;   // one foot far before the other: the knees point ahead
    for (const s of ['L', 'R']) {
      const f = this.feet[s]; if (!f.air && f.age >= 0.08) f.ease = 0.008;
      let low = 0, sp = wrap(f.yaw - this.yaw) * 0.55 + f.m * (0.05 + cr * 0.28 * (1 - 0.85 * split)); v1.setFromMatrixPosition(B['thigh' + s].matrixWorld); v3.copy(f.ankle).sub(v1).normalize();
      { const a = v3.x * sy + v3.z * cy, q = smooth(0.15, 0.6, -a); if (q > 0) { sp *= mixf(1, Math.sqrt(Math.max(0, 1 - a * a)), q); low = q * sat(cr) * 0.9; } }   // the leg somebody kneels on points back: its knee goes down to the floor, not out to the side
      const ky = this.yaw + sp; v2.set(Math.sin(ky), 0.12 - low, Math.cos(ky));
      if (f.air || f.age < 0.08) { v1.setFromMatrixPosition(B['thigh' + s].matrixWorld); v3.copy(f.ankle).sub(v1); const l = v3.length(), M = legAt(0.5 + 8 * run * (f.air ? 1 : 1 - f.age / 0.08)), e = f.ease = damp(f.ease || 0.008, 0.008 + 0.034 * (1 - smooth(0.7, 1, f.u)) * smooth(0, 0.3 - 0.2 * run, f.u), 20 + 20 * run, dt); if (l > M - e) f.ankle.copy(v1).addScaledVector(v3, (M - e * Math.exp(-(l - M + e) / e)) / l); }   // a foot in the air comes along with the leg, the hips do not go down to fetch it
      twoBone(B['thigh' + s], B['shin' + s], B['foot' + s], f.ankle, v2, true); v1.set(0, -1, 0).applyQuaternion(B['thigh' + s].quaternion); (this.flex ||= { L: 0, R: 0 })[s] = Math.atan2(v1.z, -v1.y) / DEG;
      q1.setFromAxisAngle(UP, f.yaw).multiply(q2.setFromAxisAngle(RIGHT, f.pitch * DEG));
      if (this.old) q1.multiply(q2.identity().slerp(this.old[s].q, 1 - smooth(0, 0.20, this.old.t)));
      setWorldQuat(B['foot' + s], q1);
      f.toe = damp(f.toe || 0, f.air ? -clamp(f.pitch, 0, 60) * 0.2 : -clamp(f.pitch, 0, TOES), f.air ? 14 : 60, dt);
      { const k = f.pitch * DEG, up = f.ankle.y - this.floor - (this.P.ankle - 0.018) * Math.cos(k) - this.P.foot * Math.sin(k); if (f.pitch > 0 && up < 0.077) f.toe = Math.max(-64, Math.min(f.toe, Math.asin(clamp(up / 0.0771, -1, 1)) / DEG - 13.5 - f.pitch)); }   // the tips of the toes stay above the floor
      qdeg(f.toe, 0, 0, B['toe' + s].quaternion);
    }
    if (this.al) for (const s of ['L', 'R']) this.pass(s, dt);
    // ---- hands on things
    for (const s of this.hand.L.on || this.handE.L.on > 0 ? ['R', 'L'] : ['L', 'R']) {   // a hand that was busy elsewhere comes to the other arm, and leaves it, by a way of its own
      const E = this.handE[s], on = this.laid(s); E.on = E.w <= 0.02 || E.on === undefined ? (on ? 1 : 0) : clamp((E.on || 0) + (on ? dt / 0.55 : -dt / 0.35), 0, 1); if (E.on > 0 && E.w > 0.002) this.clasp(s, smooth(0, 1, E.on), on); this.solveHand(s, dt);
    }
    if (this.hand.L.on || this.hand.R.on) this.b['ftw' + (this.hand.L.on ? 'R' : 'L')].getWorldPosition(this.gripAt ||= new THREE.Vector3());
    B.root.updateMatrixWorld(true);
  }
  // look at a thing (a place or an object) for a while, whatever else the head was told
  glance(p, secs) { this.gl = { p, t: secs }; }
  // eyes, then the head, then the chest, then the hips. Small things the eyes do alone; a turn is never level
  gaze(dt, o) {
    const G = this.gz ||= { e0: 10, h: new Ease(2, 70, (a) => (0.38 + 0.0047 * a) * this.al.o.tempo, 0.05), c: new Ease(1, 30, (a) => (0.52 + 0.006 * a) * this.al.o.tempo, 0.13), p: new Ease(1, 20, (a) => (0.70 + 0.01 * a) * this.al.o.tempo, 0.24), last: 0, lastP: 0, arc: [0, 0], A: 0 }; if (this.first0 !== this.b) { this.first0 = this.b; }
    let k = this.look.w, ly = this.look.yaw || 0, lp = this.look.pitch || 0, ex = o.eye[0], ey = o.eye[1]; const g = this.gl; if (g && (g.t -= dt) > 0) { const e = this.b.head.matrixWorld.elements; if (g.p.isVector3) v4.copy(g.p); else v4.setFromMatrixPosition(g.p.matrixWorld); v4.x -= e[12]; v4.y -= e[13]; v4.z -= e[14]; ly = wrap(Math.atan2(v4.x, v4.z) - this.yaw); lp = -Math.atan2(v4.y, Math.hypot(v4.x, v4.z)); k = 1; ex = ey = 0; }
    // for what lies low the eyes do a part, unless a mask hides half of the floor from them
    const raw = clamp(lp, -0.9, 0.95) * k / DEG + ey, Y = clamp(ly, -1.45, 1.45) * k / DEG + ex, Pt = raw <= 0 ? Math.max(raw, -16) * 0.45 + Math.min(0, raw + 16) * 0.86 : this.mask ? raw * 0.94 : Math.min(raw, 18) * 0.82 + Math.max(0, raw - 18) * 0.60, dY = Y - G.last, dP = Pt - G.lastP; G.last = Y; G.lastP = Pt;
    if (Math.hypot(dY, dP) > 5) { G.e0 = 10; G.A = Math.hypot(dY, dP); const al = this.al; G.arc = [clamp(0.10 * G.A, 0, 7) * (al.rnd() < 0.58 ? 1 : -0.7), clamp(0.08 * G.A, 0, 6) * (al.rnd() < 0.58 ? 1 : -1) * Math.sign(dY || 1)]; if (G.A > 12) al.tip(); G.t = 0; }
    G.e0 = damp(G.e0, 3, 0.5, dt); const gate = (a, e) => Math.sign(a) * Math.max(0, Math.abs(a) - e) * (Math.abs(a) > e ? 1 : 0), H = G.h.step([gate(Y, G.e0), gate(Pt, G.e0 * 0.6)], dt), u = G.h.u, arc = 4 * u * (1 - u);
    const far = gate(Y, 14), C = G.c.step([far * 0.30], dt)[0], Q = G.p.step([clamp(gate(Y, 22) * 0.16, -7, 7)], dt)[0], n = H[0] - C - Q, t = G.tl ||= [0, 0]; t[0] += (this.al.tilt[0] - t[0]) * (1 - Math.exp(-dt * 3)); t[1] += (this.al.tilt[1] - t[1]) * (1 - Math.exp(-dt * 3));
    o.head[0] += t[1]; o.head[2] += t[0]; this.eyeT = [Y * DEG, raw * DEG]; G.k = damp(G.k ?? k, k, 7, dt);
    const a = G.s ||= [0, 0]; a[0] = damp(a[0], G.arc[0] * arc, 14, dt); a[1] = damp(a[1], G.arc[1] * arc, 14, dt); return { hips: Q, chest: C, neck: n * 0.42, head: n * 0.58, yaw: H[0], pitch: H[1], dip: a[0], roll: a[1], k: G.k };
  }
  // the head looks the way it was told to (degrees from straight ahead, level with the ground), whatever the back under it is
  // doing: the neck makes up for all of that, as far as a neck goes. What is left over the eyes do
  aim(x, y, z, k) {
    const B = this.b, c = qi.copy(B.hips.quaternion).multiply(B.sp1.quaternion).multiply(B.sp2.quaternion).multiply(B.chest.quaternion), up = 1 - 2 * (c.x * c.x + c.z * c.z); k *= smooth(0.15, 0.5, up);
    if (k > 0.001) {
      q1.copy(c).invert().multiply(q2.setFromEuler(eu.set(x * DEG, y * DEG, z * DEG, 'YXZ'))); this.bow(q1, k);
    }
    c.multiply(B.neck.quaternion).multiply(B.head.quaternion); v4.set(0, 0, 1).applyQuaternion(c); this.lookS[0].x = Math.atan2(v4.x, v4.z); this.lookS[1].x = -Math.asin(clamp(v4.y, -1, 1));
  }
  // the head turned q against the chest, shared out between neck and head, as far as they go. Bent over and looking to the side the neck goes over sideways: that is a limit too
  bow(q, k) {
    const B = this.b; eu.setFromQuaternion(q, 'YXZ'); const X = soft(eu.x / DEG, eu.x < 0 ? 54 : 48); let Y = soft(eu.y / DEG, 78), Z = soft(eu.z / DEG, 38);
    const u = Math.cos(Z * DEG) * Math.cos(X * DEG), w = Math.cos(Z * DEG) * Math.sin(X * DEG) * Math.sin(Y * DEG) - Math.sin(Z * DEG) * Math.cos(Y * DEG), a = Math.acos(clamp(u, -1, 1)) / DEG * w / Math.max(0.01, Math.sqrt(1 - Math.min(1, u * u))); if (Math.abs(a) > 20) { const f = soft(a, 42) / a; Y *= f; Z *= f; }
    q1.setFromEuler(eu.set(X * 0.45 * DEG, Y * 0.42 * DEG, Z * 0.40 * DEG, 'YXZ')); q2.setFromEuler(eu.set(X * DEG, Y * DEG, Z * DEG, 'YXZ')); q2.premultiply(qy.copy(q1).invert()); B.neck.quaternion.slerp(q1, k); B.head.quaternion.slerp(q2, k);
  }
  // how far the body gets in t seconds if it goes on like this; slowing down it comes to rest, it does not turn back. less: metres short of that
  coast(t, less, out) {
    const v = Math.hypot(this.vel.x, this.vel.z); if (v < 0.02) return out.set(0, 0, 0); const ux = this.vel.x / v, uz = this.vel.z / v, a0 = this.acc.x * ux + this.acc.z * uz, W = this.wish, w = W ? Math.max(0, W.x * ux + W.z * uz) : clamp(v + a0 * 0.15, 0, v + 0.3);
    const a = W ? W.a || (w > v ? 5 : 6.8) : 5, D = Math.abs(w - v), g = Math.sign(w - v), E = W?.e || 0, d1 = E ? Math.max(0, D - a / E) : D, t1 = Math.min(t, d1 / a), v1 = v + g * a * t1; let d = v * t1 + g * a * t1 * t1 * 0.5; if (t > t1) { const r = D - a * t1, q = t - t1; d += E ? w * q - g * r * (1 - Math.exp(-E * q)) / E : v1 * q; }   // a steady push, then easing into the wished speed
    d = Math.max(0, d - less); out.set(ux * d, 0, uz * d);
    // turning, he is carried round toward where he wants to go as well: the same push, across (not too far ahead: he may turn back)
    if (W) { const px = W.x - ux * (W.x * ux + W.z * uz), pz = W.z - uz * (W.x * ux + W.z * uz), P = Math.hypot(px, pz); if (P > 0.05) { const s1 = Math.min(t, P / a), e = Math.min(0.10, a * s1 * s1 * 0.5 + P * (t - s1)) / P; out.x += px * e; out.z += pz * e; } } return out;
  }
  // a planted foot goes along with the turning body when hip and knee are turned as far as they go: it swivels on its ball
  swivel(f, dy) {
    const d = wrap(f.yaw - this.yaw - f.m * this.style.toeOut * DEG) / DEG, k = d * dy < 0 ? (d * f.m < 0 ? smooth(10, 32, Math.abs(d)) : smooth(26, 46, Math.abs(d))) : 0; if (k <= 0) return;   // toes in it goes less far than toes out
    const a = f.yaw, b = wrap(a + dy * k), fo = this.P.foot; f.g.x += (Math.sin(a) - Math.sin(b)) * fo; f.g.z += (Math.cos(a) - Math.cos(b)) * fo; f.yaw = b;
  }
  // a hip that turns takes the leg in the air round with it, or the thighs would cross
  carry(f, k) {
    const d = wrap(this.yaw - f.y0) * 0.8 * smooth(0, 0.35, k); f.y0 = this.yaw; if (Math.abs(d) < 1e-5) return; f.fromYaw = wrap(f.fromYaw + d);
    const c = Math.cos(d), n = Math.sin(d), x = f.from.x - this.pos.x, z = f.from.z - this.pos.z; f.from.x = this.pos.x + x * c + z * n; f.from.z = this.pos.z - x * n + z * c;
  }
  // the foot in the air on a whole step: how far along, how high and how steep it is follows what people do
  swing(f, k, pf, yaw, strike, lift, amp, dt) {
    this.carry(f, k);
    const G = this.gt, T = f.T, S = G.tab(G.along, k), k2 = k * k, k3 = k2 * k, b = (k3 - 2 * k2 + k) * T, a = 1 - S; f.g.set(f.from.x * a + f.v0x * b + f.to.x * S, f.to.y, f.from.z * a + f.v0z * b + f.to.z * S);
    if (f.circ) { const e = Math.sin(Math.PI * smooth(0, 1, k)) * f.circ * f.m; f.g.x += Math.cos(this.yaw) * e; f.g.z -= Math.sin(this.yaw) * e; }   // a stiff leg swings out in an arc, the toes hanging
    { const d = wrap(yaw - f.fromYaw); f.yaw = f.fromYaw + d * smooth(0, mixf(1, 0.75, smooth(0.25, 0.6, Math.abs(d)) * (1 - clamp(this.runS.x, 0, 1))), k); }
    const hang = sat((f.circ || 0) / 0.05), wish = (q, u) => mixf(mixf(G.at('foot', q) * amp, 24, hang), mixf(strike, 9, hang), smooth(0.7, 1, u)), want = wish(pf, k), t = f.at = (f.at || 0) + dt, w = 16; if (t <= dt * 1.001) { const dk = Math.min(dt / T, 0.2), q = pf - dk * (1 - pf) / Math.max(0.05, 1 - k), was = wish(q, Math.max(0, k - dk)); f.ox = f.fromPitch - was; f.ov = clamp(f.pv0 - (want - was) / dt, -700, 700) + w * f.ox; }
    const e = Math.exp(-w * t) * (1 - smooth(0.6, 1, k)); f.pitch = want + (f.ox + f.ov * t) * e;
    f.h = Math.max(0, G.tab(G.high, k) * lift * Math.min(1, amp * 1.4) + (f.h0 + (f.h0v + w * f.h0) * t) * e);
  }
  // but no further from the hip than the leg reaches without the whole body dropping to it
  within(f, p, t, yl) { const o = this.coast(t, 0, v4), x = p.x - this.pos.x - o.x - Math.cos(yl) * 0.09 * f.m, z = p.z - this.pos.z - o.z + Math.sin(yl) * 0.09 * f.m, d = Math.hypot(x, z), R = Math.max(0.24, f.far); if (d > R) { p.x -= x * (1 - R / d); p.z -= z * (1 - R / d); } }
  // the place a foot is going to is seen anew all the time; the foot bends its way there, it does not jerk
  chase(f, p, dt) { if (f.anew) { f.to.copy(p); f.tx = f.tz = 0; f.anew = false; return; } const w = 17, n = Math.max(1, Math.ceil(dt * 50)), h = dt / n; for (let i = 0; i < n; i++) { f.tx += (w * w * (p.x - f.to.x) - 2 * w * f.tx) * h; f.tz += (w * w * (p.z - f.to.z) - 2 * w * f.tz) * h; f.to.x += f.tx * h; f.to.z += f.tz * h; } f.to.y = p.y; }
  // which way he will be facing in t seconds: a foot is put down for that, not for the way he faces while it is in the air
  facing(t) { const q = this.turnTo, v = this.yawRate, lim = t * Math.max(1.6, Math.abs(v)) * 0.8; return this.yaw + clamp(q === undefined ? v * t * 0.7 : clamp(q, -lim, lim), -0.75, 0.75); }
  // and turned further still if the turn goes on after that: the foot on the inside opens as far as a hip lets it, the outer one only a little
  ahead(f, yl) { const q = this.turnTo; if (q === undefined) return 0; const e = q - (yl - this.yaw), k = 1 - clamp(this.runS.x, 0, 1); return (f.m * e > 0 ? clamp(e, -0.62, 0.62) * 0.9 : clamp(e, -0.28, 0.28)) * k; }
  // feet do not go through each other. `beside`: the place a foot is going to is next to the one that stands, not on it. `round`: on the way there it
  // goes round it, before the toes or behind the heel, whichever is less of a detour. x: how far along it is
  beside(f, q, p, yaw, to = this.yaw) {
    if (q.air) return; const c = Math.cos(to) * f.m, n = -Math.sin(to) * f.m, x = p.x - q.g.x, z = p.z - q.g.z, e = Math.max(0, mixf(0.08, -0.12, smooth(0.20, 0.45, Math.abs(x * -n + z * c))) - x * c - z * n);
    const a = e + shift(p.x + c * e, p.z + n * e, yaw, q, c, n, 0.085); if (!a) return; let X = c * a, Z = n * a; const W = this.wish || this.vel, v = Math.hypot(W.x, W.z), b = v > 0.1 ? (X * W.x + Z * W.z) / v : 0;
    if (b < 0) { const k = smooth(0.4, 1, v) * b / v; X -= W.x * k; Z -= W.z * k; }   // never back from where he is going: then the step would be too short to walk on
    p.x += X; p.z += Z;
  }
  round(f, q, x, yaw, dt) {
    if (q.air && !f.ra && !f.pu && !(x < q.u)) return; let want = 0; const dx = f.to.x - f.from.x, dz = f.to.z - f.from.z, l = Math.hypot(dx, dz), d = wrap(yaw - f.fromYaw); let nx, nz; if (l > 0.04) { nx = dz / l; nz = -dx / l; } else { nx = Math.cos(this.yaw); nz = -Math.sin(this.yaw); }
    if (!q.air) { let A = 0, Z = 0; for (let i = 1; i < 8; i++) { const u = i / 8; if (u < x - 0.06) continue; const B = Math.pow(4 * u * (1 - u), 0.75), px = f.from.x + dx * u, pz = f.from.z + dz * u, w = f.fromYaw + d * u, a = shift(px, pz, w, q, nx, nz, 0.075); if (a > 0) { A = Math.max(A, a / B); Z = Math.max(Z, shift(px, pz, w, q, -nx, -nz, 0.075) / B); } } if (A > 0) { const own = (nx * Math.cos(yaw) - nz * Math.sin(yaw)) * f.m * 0.30; if (!f.rs || (x < 0.3 && Math.abs(A - Z - own * 2) > 0.05)) f.rs = A - own < Z + own ? 1 : -1; want = Math.min(mixf(0.30, 0.10, clamp(this.runS.x, 0, 1)), f.rs > 0 ? A : Z) * f.rs; } } else want = f.ra;
    // once he has set out on one side of it he stays there until he is past, even if the straight way has come free meanwhile: that would lead through the leg that stands
    if (!q.air && Math.abs(f.ra) > 0.02) { const g = f.ra > 0 ? 1 : -1; let hold = 0; for (let i = 0; i < 3; i++) { const u = x + i * 0.10; if (u > 0.97) break; const B = Math.pow(4 * u * (1 - u), 0.75), w = f.fromYaw + d * u, e = Math.abs(f.ra) * B; for (let y = e; y > 0; y -= 0.03) { const a = shift(f.from.x + dx * u + nx * g * y, f.from.z + dz * u + nz * g * y, w, q, nx * g, nz * g, 0.095); if (a > 0) { hold = Math.max(hold, Math.min(0.30, (y + a) / B)); break; } } } if (want * g < hold) want = hold * g; }
    f.ra = x < 0.04 ? want : damp(f.ra, want, 20, dt); const e = f.ra * Math.pow(Math.max(0, 4 * x * (1 - x)), 0.75); f.g.x += nx * e; f.g.z += nz * e;
    // the way round was guessed beforehand, and the body has turned since: what is left is made good on the spot
    let g = 0; if (!q.air || x < q.u) { if (!(f.pu > 0.002)) f.ps = f.rs || (shift(f.g.x, f.g.z, f.yaw, q, nx, nz, 0.085) <= shift(f.g.x, f.g.z, f.yaw, q, -nx, -nz, 0.085) ? 1 : -1); g = Math.min(0.16, shift(f.g.x, f.g.z, f.yaw, q, nx * f.ps, nz * f.ps, 0.085)); } { const w = g > f.pu ? 72 : 22, n = Math.max(1, Math.ceil(dt * 200)), h = dt / n; for (let i = 0; i < n; i++) { f.pq += (w * w * (g - f.pu) - 2 * w * f.pq) * h; f.pu += f.pq * h; } if (f.pu < 1e-4) f.pu = f.pq = 0; } f.g.x += nx * f.ps * f.pu; f.g.z += nz * f.ps * f.pu;
  }
  // a foot leaves the ground with the speed it already has, and is carried to its next place without a kink. rw, rl: every step is a little
  // wide or narrow, short or long; a sick body more so, and it steps short on the good side. circ: a stiff leg
  liftoff(f) { f.air = f.anew = true; f.y0 = this.yaw; f.hw = 0; f.ra = 0; f.rs = 0; f.pu = f.pq = 0; f.ps = 1; const S = this.style; f.rw = S.sdW ? this.gs() * S.sdW : 0; f.rl = S.cvL ? this.gs() * S.cvL - (f.m > 0 === (this.lame === 'L') ? 0 : S.short || 0) : 0; f.circ = S.circ && (f.m > 0) === (this.lame === 'L') ? S.circ : 0; f.from.copy(f.g); f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.v0x = f.vx || 0; f.v0z = f.vz || 0; f.pv0 = f.pv || 0; f.p0v = clamp(f.pv0, -260, 260); f.h0 = f.h; f.h0v = f.hv || 0; f.a0 = f.al || 0; f.lack = 0; f.age = 0; f.at = 0; }
  fly(f, k, yaw, strike, rise, mid = 7) {
    this.carry(f, k);
    const T = f.T, k2 = k * k, k3 = k2 * k, a = 2 * k3 - 3 * k2 + 1, b = (k3 - 2 * k2 + k) * T, c = 1 - a; f.g.set(f.from.x * a + f.v0x * b + f.to.x * c, f.to.y, f.from.z * a + f.v0z * b + f.to.z * c);
    if (f.circ) { const e = Math.sin(Math.PI * k) * f.circ * f.m; f.g.x += Math.cos(this.yaw) * e; f.g.z -= Math.sin(this.yaw) * e; mid = 24; strike = 9; }
    f.yaw = f.fromYaw + wrap(yaw - f.fromYaw) * c;
    if (k < 0.5) { const q = k * 2, q2 = q * q, q3 = q2 * q; f.pitch = f.fromPitch * (2 * q3 - 3 * q2 + 1) + f.p0v * T * 0.5 * (q3 - 2 * q2 + q) + mid * (3 * q2 - 2 * q3); } else f.pitch = mixf(mid, strike, smooth(0.5, 1, k));
    const w = Math.sin(Math.PI * Math.pow(k, 0.86)); f.h = Math.max(0, rise * w * w + f.h0 * a + f.h0v * b);
  }
  land(s, f, speed, k = 1) { if (this.al) this.al.last = s;
    f.air = false; f.solo = false; f.late = false; f.free = false; f.st = 0; f.h = 0; f.age = 0; f.fresh = true;
    this.steps.push({ side: s, pos: f.g.clone(), speed });
    this.dip.v -= (0.02 + speed * 0.008) * k;
  }
  // the foot is turned down until the ankle is bent no further than it goes, with the shin where a hip at distance D() puts it
  heelUp(f, D, w) {
    const l1 = this.P.thigh, l2 = this.P.shin, x0 = f.pitch, bent = (x) => { f.pitch = x; const l = clamp(D(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 1e-4), h = (f.jx - f.ankle.x) * Math.sin(f.yaw) + (f.jz - f.ankle.z) * Math.cos(f.yaw); return (Math.asin(clamp(h / l, -1, 1)) + Math.acos(clamp((l2 * l2 + l * l - l1 * l1) / (2 * l2 * l), -1, 1))) / DEG - x - 40; };
    let p = x0; if (bent(x0) > 0) { let a = x0, b = x0 + (f.air ? 80 : 45); for (let i = 0; i < 9; i++) { const c = (a + b) * 0.5; if (bent(c) > 0) a = c; else b = c; } p = mixf(x0, (a + b) * 0.5, w); } f.pitch = p; this.solveAnkle(f);
  }
  solveAnkle(f) {
    const a = this.P.ankle, k = f.pitch * DEG;
    // the foot turns over the ball or over the heel. On the floor one or the other; in the air the one passes into the other
    const e = f.air ? 7 * DEG * Math.sin(Math.PI * clamp(f.u, 0, 1)) : 0, m = e > 1e-3 ? Math.sqrt(k * k + e * e) : Math.abs(k), kb = (k + m) * 0.5, kh = (k - m) * 0.5, by = a - 0.018, fo = this.P.foot, hz = 0.06;
    const cb = Math.cos(kb), sb = Math.sin(kb), ch = Math.cos(kh), sh = Math.sin(kh), tip = Math.max(0, kb - TOES * DEG), tl = f.air ? 0.07 * (1 - smooth(0, 0.35, f.u)) : 0.07;
    const y = 0.018 + by * cb + fo * sb + a * (ch - 1) - hz * sh + tl * Math.sin(tip), z = fo + by * sb - fo * cb - hz + a * sh + hz * ch + tl * (1 - Math.cos(tip));
    f.ankle.set(f.g.x + Math.sin(f.yaw) * z, this.floor + y + f.h, f.g.z + Math.cos(f.yaw) * z);
  }
  // g: how far the hand is closed. p: thumb and forefinger meet on something small
  fingers(s, m, g, p = 0) {
    const B = this.b, live = this.al ? mixf(0.22, 0.05, this.handE[s].w) : 0; g = sat(g + (this.al ? this.al.rubs(s) * (1 - this.handE[s].w) : 0)); const pt = this.hand[s].point || 0, tap = (this.hand[s].tap || 0) * pt;
    for (let i = 1; i <= 4; i++) {
      const k = 0.70 + i * 0.11 + (live ? live * this.al.n(0.09 + 0.03 * i, 40 + i + m * 5) : 0), j = this.jolt?.[`f${i}${s}`]?.[0] || 0, g1 = pt ? i === 1 ? mixf(g, 0.16, pt) : mixf(g, 0.50 + i * 0.05, pt) : g;
      qdeg(0, 0, m * -Math.min(94, mixf((8 + g1 * 78) * k, PINCH[i - 1][0], p) + j * 52 - (i === 1 ? tap * 26 : 0)), B[`f${i}a${s}`].quaternion);
      qdeg(0, 0, m * -Math.min(112, mixf((12 + g1 * 92) * k, PINCH[i - 1][1], p) + j * 66), B[`f${i}b${s}`].quaternion);
    }
    const fr = (1 - this.handE[s].w) * (1 - p);   // hanging, the thumb lies along the forefinger; it stands off only to take hold of something
    qdeg(mixf(mixf(-14 - g * 16, 3, fr), -11.4, p), m * mixf(-g * 34, -44.5, p), m * mixf(-10 - g * 24, -20.6, p), B['tha' + s].quaternion);
    qdeg(mixf(mixf(-6 - g * 12, 15, fr), -5.3, p), 0, m * mixf(-g * 38, -19.2, p), B['thb' + s].quaternion);
  }
  // what the arms cannot reach by themselves the back reaches for: it bends and turns toward the thing until they can
  stretch(dt) {
    const B = this.b, W = this.rw ||= new THREE.Vector3(), E = this.handE, full = this.armLen ||= (B.farmL.position.length() + B.handL.position.length()) * 0.978; if (!E || (W.lengthSq() < 1e-7 && E.L.w < 0.05 && E.R.w < 0.05)) return;
    if (W.lengthSq() > 1e-7) {
      worldQuat(B.head, q2); const a = W.length(); v1.copy(W).applyAxisAngle(UP, this.yaw).divideScalar(a);
      for (const [n, k] of [['hips', 0.34], ['sp1', 0.30], ['sp2', 0.36], ['chest', 0.34]]) { worldQuat(B[n], q1); setWorldQuat(B[n], qy.setFromAxisAngle(v1, a * k).multiply(q1)); B[n].updateMatrixWorld(true); }
      worldQuat(B.head, q1).slerp(q2, 0.75); worldQuat(B.chest, qy).invert(); this.bow(q1.premultiply(qy), 1); B.neck.updateMatrixWorld(true);
    }
    const P = v3.setFromMatrixPosition(B.sp2.matrixWorld), add = sv.set(0, 0, 0);
    for (const s of ['L', 'R']) { const h = E[s]; if (h.w < 0.05) continue; v1.copy(h.p); if (h.qw > 0.002) v1.addScaledVector(sw.set(0, 0.075, 0).applyQuaternion(h.q), h.qw); const S0 = su.setFromMatrixPosition(B['uarm' + s].matrixWorld); v1.sub(S0); const l = v1.length(), e = clamp(l - full, 0, 0.3) * h.w; if (e <= 0) continue; S0.sub(P); const r2 = Math.max(0.05, S0.lengthSq()); add.add(S0.cross(v1.multiplyScalar(e / l)).divideScalar(r2)); }
    add.applyAxisAngle(UP, -this.yaw); W.addScaledVector(add, Math.min(0.5, dt * 15)).multiplyScalar(Math.exp(-dt * 0.7)); const m = W.length(); if (m > 0.80) W.multiplyScalar(0.80 / m);
  }
  // metres a point is under the skin of the trunk (below 0: outside); the trunk is the shape the clothes are made on, see sculpt/forms.js
  inside(p) {
    let d = -1; for (const [n, c, r] of TORSO) { const e = this.b[n].matrixWorld.elements, x = p.x - e[12], y = p.y - e[13], z = p.z - e[14], a = (e[0] * x + e[1] * y + e[2] * z - c[0]) / r[0], g = (e[4] * x + e[5] * y + e[6] * z - c[1]) / r[1], h = (e[8] * x + e[9] * y + e[10] * z - c[2]) / r[2], k = Math.hypot(a, g, h); if (k > 2.2) continue; d = Math.max(d, k * (1 - k) / (Math.hypot(a / r[0], g / r[1], h / r[2]) || 1)); }
    return d;
  }
  // an arm that hangs or swings goes past the hip and the thigh, not through them: it is held a little further out for as long as it takes
  pass(s, dt) {
    const B = this.b, w = this.handE[s].w, S0 = su.setFromMatrixPosition(B['uarm' + s].matrixWorld), el = v1.setFromMatrixPosition(B['farm' + s].matrixWorld), wr = v2.setFromMatrixPosition(B['hand' + s].matrixWorld), ti = v3.set(0, -0.13, 0).applyMatrix4(B['hand' + s].matrixWorld); let e = -9;
    for (const [a, b, k, m] of [[el, wr, 0, 0.026], [el, wr, 0.4, 0.022], [el, wr, 0.8, 0.020], [wr, ti, 0.4, 0.016], [wr, ti, 1, 0.012]]) {
      sv.copy(a).lerp(b, k); const far = Math.max(0.2, S0.distanceTo(sv)); e = Math.max(e, (this.inside(sv) + m) / far);
      if (b === ti || k > 0.7) for (const q of SIDES) { const t = B['thigh' + q].matrixWorld.elements, x = sv.x - t[12], y = sv.y - t[13], z = sv.z - t[14], Y = t[4] * x + t[5] * y + t[6] * z; if (Y > 0.02 || Y < -0.42) continue; const X = t[0] * x + t[1] * y + t[2] * z, Z = t[8] * x + t[9] * y + t[10] * z; e = Math.max(e, (0.072 + 0.022 * (1 + Y / 0.43) + m - Math.sqrt(X * X + Z * Z)) / far); }
    }
    const c = this.clear, c0 = c[s]; e = clamp(e / DEG, -4, 18) * (1 - w); c[s] = clamp(c[s] + e * (1 - Math.exp(-dt * (e > 0 ? 75 : 1))), 0, 28) * (1 - w * (1 - Math.exp(-dt * 8)));
    if (c[s] - c0 > 0.01) { B['uarm' + s].quaternion.premultiply(q1.setFromAxisAngle(v1.set(0, 0, 1), (s === 'L' ? 1 : -1) * (c[s] - c0) * DEG)); B['uarm' + s].updateMatrixWorld(true); }   // at once, not a step later: the thigh is there now
  }
  // out of the body again: a place the scene put under the skin comes to lie on it. m: metres it stays clear
  clearOf(p, m) {
    for (const [n, c, r] of BULK) {
      const e = this.b[n].matrixWorld.elements, sc = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], x = p.x - e[12], y = p.y - e[13], z = p.z - e[14], a = (e[0] * x + e[1] * y + e[2] * z) / sc - c[0], g = (e[4] * x + e[5] * y + e[6] * z) / sc - c[1], h = (e[8] * x + e[9] * y + e[10] * z) / sc - c[2], k = Math.hypot(a / r[0], g / r[1], h / r[2]); if (k > 1.5 || k < 0.05) continue;
      const nx = a / (r[0] * r[0]), ny = g / (r[1] * r[1]), nz = h / (r[2] * r[2]), l = Math.hypot(nx, ny, nz), d = k * (1 - k) / l + m; if (d <= 0) continue; const q = d / l;
      p.x += (e[0] * nx + e[4] * ny + e[8] * nz) * q; p.y += (e[1] * nx + e[5] * ny + e[9] * nz) * q; p.z += (e[2] * nx + e[6] * ny + e[10] * nz) * q;
    }
    if (this.hipE[1] < -0.15) for (const q of ['L', 'R']) {   // somebody sitting: the same for the thighs
      const e = this.b['thigh' + q].matrixWorld.elements, l = Math.hypot(e[0], e[1], e[2]), x = p.x - e[12], y = p.y - e[13], z = p.z - e[14], Y = (e[4] * x + e[5] * y + e[6] * z) / l; if (Y > -0.05 || Y < -0.44) continue;
      const X = (e[0] * x + e[1] * y + e[2] * z) / l, Z = (e[8] * x + e[9] * y + e[10] * z) / l, r = Math.hypot(X, Z), d = 0.070 + 0.022 * (1 + Y / 0.43) + m + 0.006 - r; if (d <= 0 || r < 0.01) continue; const k = d / r / l; p.x += (e[0] * X + e[8] * Z) * k; p.y += (e[1] * X + e[9] * Z) * k; p.z += (e[2] * X + e[10] * Z) * k;
    }
    return p;
  }
  // hand.on: this hand lies on the other forearm, on its thumb side, the fingers over the back of it. Taken from where that arm is now, so it goes along with
  // it; what the scene adds to hand.p (the hand lifted to look under it) is kept
  // is the hand to lie on the other arm now? Not when the scene has sent it somewhere else meanwhile
  laid(s) { const h = this.hand[s]; if (!h.on || h.q || this.handE[s].left) return false; if (!this.gripAt) return true; hx1.copy(h.p).sub(this.gripAt); hx1.y -= 0.045; return hx1.lengthSq() < 0.04; }
  clasp(s, k, on) {
    const h = this.hand[s], H = this.handE[s], m = s === 'L' ? 1 : -1, F = this.b['farm' + (m > 0 ? 'R' : 'L')]; F.updateMatrixWorld(true); const e = F.matrixWorld.elements, l = Math.hypot(e[0], e[1], e[2]); v1.set(e[8], e[9], e[10]).divideScalar(l); v2.set(e[0] * m, e[1] * m, e[2] * m).divideScalar(l); v3.crossVectors(v1, v2);
    if (on && this.gripAt) { hx1.copy(h.p).sub(this.gripAt); hx1.y -= 0.045; (H.lo ||= new THREE.Vector3()).copy(hx1); } else if (H.lo) hx1.copy(H.lo); else hx1.set(0, 0, 0);
    hx2.set(m * -0.004, -0.117, 0.046).applyMatrix4(F.matrixWorld).add(hx1); q1.setFromRotationMatrix(mb.makeBasis(v1, v2, v3)); H.p.lerp(hx2, k); if (H.qw > 0.02) H.q.slerp(q1, k); else H.q.copy(q1); H.qw = mixf(H.qw, 1, k);
  }
  // hand.p is the palm contact point in world space, hand.q the world rotation of the hand. Between the shoulder and the hand the elbow is free to go
  // round; it goes where the wrist, the forearm and the trunk can live with what the hand is asked to do. What is still too much for a wrist it does not do
  solveHand(s, dt) {
    const h = this.handE[s], B = this.b, m = s === 'L' ? 1 : -1, l1 = B['farm' + s].position.length(), l2 = B['hand' + s].position.length(); if (h.w <= 0.002) { h.phi = undefined; h.turned = false; return; }
    const P0 = hp.copy(h.p), Q = hq.copy(h.q), aim = h.qw > 0.002; if (this.al) { this.clearOf(P0, 0.004); if (aim) for (const y of [0.075, -0.055]) { hx1.set(0, y, 0).applyQuaternion(Q).add(P0); hx2.copy(hx1); this.clearOf(hx1, y > 0 ? 0.014 : 0); P0.add(hx1.sub(hx2)); } } const S0 = su.setFromMatrixPosition(B['uarm' + s].matrixWorld);
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw);
    for (let pass = 0; pass < (aim && this.al ? 2 : 1); pass++) {
      v1.copy(P0); if (aim) { v3.set(0, 0.075, 0).applyQuaternion(Q); v1.addScaledVector(v3, h.qw); }
      if (!pass) h.miss = Math.max(0, S0.distanceTo(v1) - (l1 + l2));   // metres the arm is short of it
      if (h.d && h.w < 0.999) { const k = 0.50 * h.d * (1 - h.w), x = m * 0.52 * k, z = 0.80 * k; v1.x += x * c + z * n; v1.y -= 0.30 * k; v1.z += -x * n + z * c; }   // not a straight line: out, and round
      if (this.al && !pass) {
        // u: shoulder to wrist; a: where the elbow was asked to point; b: across
        const u = ha.copy(v1).sub(S0), L = clamp(u.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998); u.normalize(); const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)), a = hb.copy(h.pole).addScaledVector(u, -h.pole.dot(u)); if (a.lengthSq() < 1e-6) a.set(-u.y * 0.5, -1, 0).addScaledVector(u, u.y); a.normalize(); const b = hc.crossVectors(u, a);
        worldQuat(B.chest, q1).invert();
        const cost = (f) => {
          const cf = Math.cos(f), sf = Math.sin(f); hv.copy(a).multiplyScalar(cf).addScaledVector(b, sf); he.copy(S0).addScaledVector(u, l1 * ca).addScaledVector(hv, l1 * sa);
          let e = (f / 1.1) ** 2 * 0.5 + (1 + (he.y - S0.y) / l1) ** 2 * 0.3; if (h.phi !== undefined) e += ((f - h.phi) / 0.7) ** 2 * 0.35;
          if (aim) { const w = this.wristOf(he, v1, hv, u, Q, m), F = w[0], D = w[1], T = w[2], o = (x, lo, hi) => (x < lo ? lo - x : x > hi ? x - hi : 0); e += ((F - 5) / 55) ** 2 * 0.5 + ((D + 6) / 24) ** 2 * 0.5 + ((T + 15) / 70) ** 2 * 0.35 + (o(F, -62, 64) / 14) ** 2 + (o(D, -32, 20) / 9) ** 2 + (o(T, -86, 80) / 14) ** 2; }
          const in1 = this.inside(he) + 0.034; if (in1 > 0) e += (in1 / 0.014) ** 2; hx2.copy(S0).lerp(he, 0.68); const in2 = this.inside(hx2) + 0.020; if (in2 > 0) e += (in2 / 0.011) ** 2; hx2.copy(he).lerp(v1, 0.5); const in3 = this.inside(hx2) + 0.022; if (in3 > 0) e += (in3 / 0.018) ** 2;
          // the elbow is not carried above the shoulder, nor far behind the back
          hx2.copy(he).sub(S0).applyQuaternion(q1); if (hx2.y > -0.02) e += ((hx2.y + 0.02) / 0.10) ** 2 * (h.up ? 0.05 : 0.6); if (hx2.z < -0.16) e += ((hx2.z + 0.16) / 0.06) ** 2; if (hx2.x * m < -0.05) e += ((hx2.x * m + 0.05) / 0.06) ** 2;
          // and the upper arm turns about itself only so far: in until the forearm lies across the belly, out until it points to the side
          hx2.divideScalar(l1); hz.crossVectors(u, hv).applyQuaternion(q1); const k = hx2.x / Math.max(0.05, 1 - hx2.y), x0 = 1 - k * hx2.x, y0 = k * (1 - hx2.y), z0 = -k * hx2.z, R = Math.atan2(-((y0 * hz.z - z0 * hz.y) * hx2.x + (z0 * hz.x - x0 * hz.z) * hx2.y + (x0 * hz.y - y0 * hz.x) * hx2.z), x0 * hz.x + y0 * hz.y + z0 * hz.z) / DEG * -m, lo = hx2.z > 0.5 ? mixf(-62, -34, smooth(0.5, 0.9, hx2.z)) : -62; if (R > 84) e += ((R - 84) / 12) ** 2; else if (R < lo) e += ((R - lo) / 12) ** 2;
          return e;
        };
        let best = 1e9, f0 = 0; for (let i = -7; i <= 7; i++) { const f = i * 0.24, e = cost(f); if (e < best) { best = e; f0 = f; } } for (let w = 0.12; w > 0.01; w *= 0.5) { const e1 = cost(f0 - w), e2 = cost(f0 + w); if (e1 < best && e1 <= e2) { best = e1; f0 -= w; } else if (e2 < best) { best = e2; f0 += w; } }
        if (h.phi === undefined) { h.phi = f0; h.phiV = 0; } else { const w = 9, x = h.phi - f0; h.phiV += (-w * w * x - 2 * w * h.phiV) * Math.min(dt, 0.04); h.phi += h.phiV * Math.min(dt, 0.04); }
        h.pv ||= new THREE.Vector3(); h.pv.copy(a).multiplyScalar(Math.cos(h.phi)).addScaledVector(b, Math.sin(h.phi));
      }
      if (aim && this.al && !pass) {   // the hand as far round as the wrist lets it
        const u = ha.copy(v1).sub(S0), L = clamp(u.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998); u.normalize(); const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); hv.copy(h.pv); he.copy(S0).addScaledVector(u, l1 * ca).addScaledVector(hv, l1 * sa);
        const w = this.wristOf(he, v1, hv, u, Q, m), F = lim(w[0], -74, 78), D = lim(w[1], -40, 26), T = lim(w[2], -100, 96); if (Math.abs(F - w[0]) + Math.abs(D - w[1]) + Math.abs(T - w[2]) < 0.05) break;
        const sf = Math.sin(F * DEG), cf = Math.cos(F * DEG), sd = Math.sin(D * DEG), cd = Math.cos(D * DEG); hx2.set(sf * cd * m, -cf * cd, -sd); q3.setFromUnitVectors(hx2, DOWN); Q.copy(hf).multiply(q4.setFromAxisAngle(UP, T * m * DEG)).multiply(q3);
      }
    }
    if (this.al) {   // however the wrist is asked to go over, it goes over in the time a wrist needs
      if (aim) { const o = h.qf ||= new THREE.Quaternion(), a = qy.setFromAxisAngle(UP, -this.yaw).multiply(Q), d = 2 * Math.acos(Math.min(1, Math.abs(a.dot(o)))), M = 14 * dt; if (h.turned && d > M) { v3.set(0, 0.075, 0).applyQuaternion(Q); v1.addScaledVector(v3, -h.qw); a.copy(o.slerp(a, M / d)); Q.setFromAxisAngle(UP, this.yaw).multiply(a); v3.set(0, 0.075, 0).applyQuaternion(Q); v1.addScaledVector(v3, h.qw); } else o.copy(a); } h.turned = aim;
    }
    if (this.al && h.w > 0.04 && h.w < 0.985) { const t0 = hz.setFromMatrixPosition(B['hand' + s].matrixWorld), T = hv.copy(t0).lerp(v1, h.w), el = ha.setFromMatrixPosition(B['farm' + s].matrixWorld).sub(t0).multiplyScalar(-(1 - h.w) / l2), q = hx2.copy(v1).sub(S0).addScaledVector(h.pv, -l1 * 0.7).normalize(); el.addScaledVector(q, h.w).normalize(); he.copy(T); this.clearOf(T, 0.045); q.copy(T).addScaledVector(el, 0.10); el.copy(q); this.clearOf(q, 0.030); T.add(q.sub(el)); if (T.distanceToSquared(he) > 1e-8) v1.copy(t0).addScaledVector(T.sub(t0), 1 / h.w); }   // on the way there or back it goes round the trunk
    twoBone(B['uarm' + s], B['farm' + s], B['hand' + s], v1, this.al ? h.pv : h.pole, false, h.w, this.al ? 0.05 : 0.3);
    if (aim) { worldQuat(B['hand' + s], q2); turnTo(q2, Q, h.late * h.qw, h); setWorldQuat(B['hand' + s], q2); }
    if (this.al) { const q = B['hand' + s].quaternion, k = Math.sqrt(Math.max(1e-6, (1 + 1 - 2 * (q.x * q.x + q.z * q.z)) / 2)), t = wrap(2 * Math.atan2(q.y, q.w)); if (k > 0.05) B['ftw' + s].quaternion.setFromAxisAngle(UP, mixf(m * -19 * DEG, clamp(t, -1.9, 1.9) * 0.62, h.w)); }   // the skin of the forearm turns along with the hand
  }
  // palm/back, thumb/little finger and turn of the forearm (degrees) for a hand turned Q, with the elbow at E and the wrist at W. Leaves the frame of the forearm in hf
  wristOf(E, W, v, u, Q, m) {
    const y = hy.copy(E).sub(W).normalize(), x = hx1.crossVectors(u, v).normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); hz.crossVectors(x, y); hf.setFromRotationMatrix(mb.makeBasis(x, y, hz));
    const q = hr.copy(hf).invert().multiply(Q), dx = -2 * (q.x * q.y + q.w * q.z), dy = 2 * (q.x * q.x + q.z * q.z) - 1, dz = -2 * (q.y * q.z - q.w * q.x), k = Math.sqrt(Math.max(1e-6, (1 - dy) / 2)), sx = dz / (2 * k), sz = -dx / (2 * k), o = this.wo ||= [0, 0, 0];
    o[0] = Math.atan2(dx * m, -dy) / DEG; o[1] = Math.asin(clamp(-dz, -1, 1)) / DEG; o[2] = wrap(2 * Math.atan2(q.y * k + q.x * sz - q.z * sx, q.w * k + q.x * sx + q.z * sz)) / DEG * m; return o;
  }
  boneWorld(n, out) { return out.setFromMatrixPosition(this.b[n].matrixWorld); }
}
// goes round the same way it started, also when that stops being the short way
const same = (q, l) => { if (q.x * l.x + q.y * l.y + q.z * l.z + q.w * l.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); l.copy(q); return q; };
function turnTo(a, b0, k, m) { const b = tq.copy(b0); m.la ||= a.clone(); m.lb ||= b.clone(); same(a, m.la); same(b, m.lb); let d = a.dot(b); if (m.sg === undefined || k < 0.03) m.sg = d < 0 ? -1 : 1; d = clamp(d * m.sg, -0.9999, 1); if (d > 0.9995) { a.slerp(b, k); return; } const w = Math.acos(d), i = Math.sin((1 - k) * w) / Math.sin(w), j = Math.sin(k * w) / Math.sin(w) * m.sg; a.set(a.x * i + b.x * j, a.y * i + b.y * j, a.z * i + b.z * j, a.w * i + b.w * j).normalize(); }
const TRUNK = ['hips', 'sp1', 'sp2', 'chest', 'neck', 'head'], eu = new THREE.Euler(), soft = (a, m) => { const b = Math.abs(a) / m; return b < 0.8 ? a : Math.sign(a) * m * (0.8 + 0.2 * Math.tanh((b - 0.8) / 0.2)); };   // near its limit a joint gives less and less
const tq = new THREE.Quaternion(), mb = new THREE.Matrix4(), LATE = { hips: 0, sp1: 0.03, sp2: 0.06, chest: 0.09, neck: 0.12, head: 0.15, clav: 0, uarm: 0, farm: 0.05, hand: 0.11 };   // seconds each part starts after the hips
const TORSO = [['hips', [0, -0.005, 0], [0.150, 0.100, 0.105]], ['sp1', [0, 0.03, 0.012], [0.135, 0.120, 0.100]], ['sp2', [0, 0.05, 0.008], [0.142, 0.120, 0.104]], ['chest', [0, 0.035, 0], [0.152, 0.170, 0.113]]];
const SIDES = ['L', 'R'], BULK = [...TORSO, ['head', [0, 0.085, 0.015], [0.072, 0.108, 0.092]]], DOWN = new THREE.Vector3(0, -1, 0);
const q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion(), hp = new THREE.Vector3(), ha = new THREE.Vector3(), hb = new THREE.Vector3(), hc = new THREE.Vector3(), hv = new THREE.Vector3(), he = new THREE.Vector3(), hx1 = new THREE.Vector3(), hx2 = new THREE.Vector3(), hy = new THREE.Vector3(), hz = new THREE.Vector3(), hq = new THREE.Quaternion(), hf = new THREE.Quaternion(), hr = new THREE.Quaternion();
// as it is up to a tenth before the end of what a joint does, and then softly against it
const lim = (x, lo, hi) => { const c = (lo + hi) / 2, r = (hi - lo) / 2, a = Math.abs(x - c) / r; return a < 0.88 ? x : c + Math.sign(x - c) * r * (0.88 + 0.12 * Math.tanh((a - 0.88) / 0.12)); };
const TOES = 46;   // degrees the toes bend back; past that the foot goes on over their tips
const Z3 = [0, 0, 0], PINCH = [[79.7, 54.6], [70, 62], [58, 66], [50, 62]];
// where thumb and forefinger meet, from the palm point, in the hand's own axes
export const pinchAt = (s, out) => out.set(s === 'L' ? -0.057 : 0.057, -0.003, 0.033);
// metres a foot (ankle over px, pz, turned to yaw) has to be moved along (nx, nz) until it is R from the foot q, both taken as a line from heel to toes
const toLine = (x, z, ax, az, bx, bz) => { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); return Math.hypot(x - ax - ux * t, z - az - uz * t); };
const turn = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
const shift = (px, pz, yaw, q, nx, nz, R) => {
  const s = Math.sin(yaw) * 0.25, c = Math.cos(yaw) * 0.25, ax = q.g.x - Math.sin(q.yaw) * 0.055, az = q.g.z - Math.cos(q.yaw) * 0.055, bx = ax + Math.sin(q.yaw) * 0.25, bz = az + Math.cos(q.yaw) * 0.25; let t = 0;
  for (let i = 0; i < 9; i++) {
    const hx = px + nx * t - s * 0.22, hz = pz + nz * t - c * 0.22, tx = hx + s, tz = hz + c, over = turn(ax, az, bx, bz, hx, hz) * turn(ax, az, bx, bz, tx, tz) < 0 && turn(hx, hz, tx, tz, ax, az) * turn(hx, hz, tx, tz, bx, bz) < 0;
    const d = over ? 0 : Math.min(toLine(hx, hz, ax, az, bx, bz), toLine(tx, tz, ax, az, bx, bz), toLine(ax, az, hx, hz, tx, tz), toLine(bx, bz, hx, hz, tx, tz)); if (d > R - 0.002) return t; t += R - d;
  }
  return t;
};
