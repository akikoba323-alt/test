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

const TAU = Math.PI * 2, DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
const v4 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qy = new THREE.Quaternion(), qi = new THREE.Quaternion(), su = new THREE.Vector3(), sv = new THREE.Vector3(), sw = new THREE.Vector3();

export const HUMAN_STYLE = { stride: 1, arms: 1, hunch: 0, gap: 0.1, toeOut: 7, drag: 0, sway: 1, bounce: 1, jerk: 0, armOut: 8, elbow: 11, lift: 1 };
export const DEAD_STYLE = { stride: 0.72, arms: 0.25, hunch: 17, gap: 0.12, toeOut: 14, drag: 1, sway: 2.3, bounce: 1.3, jerk: 1, armOut: 10, elbow: 26, lift: 0.4 };

export class Body {
  constructor(geometry, material, style = HUMAN_STYLE, seed = 1) {
    this.rig = makeRig();
    this.b = this.rig.by;
    this.style = { ...style };
    this.seed = seed;
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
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
    this.hand = { L: { w: 0, p: new THREE.Vector3(), q: null, pole: null, grip: 0.36 }, R: { w: 0, p: new THREE.Vector3(), q: null, pole: null, grip: 0.36 } };
    this.jaw = 0; this.stand = { L: [0, 0], R: [0, 0], toe: 0 };   // where the feet rest when still: extra sideways, forward; toe-out
    this.feet = { L: this.newFoot(1), R: this.newFoot(-1) };
    this.leanF = new Spring(1.7, 0.75); this.leanS = new Spring(1.7, 0.75); this.dip = new Spring(2.4, 0.6);
    this.armLag = new Spring(2.0, 0.5); this.twist = new Spring(1.9, 0.7); this.chestX = new Spring(3.2, 0.42); this.chestZ = new Spring(3.2, 0.42); this.headX = new Spring(3.8, 0.4); this.headZ = new Spring(3.8, 0.4);
    this.prevVel = new THREE.Vector3(); this.prevYaw = 0; this.yawRate = 0;
    this.w = { v: new Float32Array(10), o: new Float32Array(10), t: 9 }; this.jump = true; this.weight = new Spring(0.55, 0.9); this.side = seed % 2 ? 0.8 : -0.8; this.restT = 2 + seed % 3; this.hipS = new Spring(7.5, 1); this.ampS = new Spring(1.5, 1); this.runS = new Spring(2.0, 1); this.v01S = new Spring(2.4, 1); this.acc = new THREE.Vector3();
    this.steps = [];                    // footfalls this frame: {side, pos, speed}
    this.hipY = this.P.hipY; this.al = style.jerk ? null : new Alive(seed, style.alive);
    this.first = true;
  }
  // what the scene asks for, taken over without a jump
  settle(dt) {
    const J = this.style.jerk ? 2.4 : 1, E = this.ez ||= { add: {}, hip: new Glide(3, 0.3, 7.5), mass: new Mass(26, 7, 0.11), L: null, R: null }; if (!E.L) for (const s of ['L', 'R']) E[s] = { r: new Ramp(0), want: 0, lw: 0, d: 0.4, p: this.al ? new Ease(3, 0.9, (o) => reachTime(o, this.al.o.tempo)) : new Glide(3, 0.9 * J, 11 * J), pole: new Glide(3, 3 * J, 10 * J), w: new Glide(1, 2.5 * J, 11 * J), g: new Glide(2, 6, 12), q: new Turn(7 * J, 9 * J), qw: 0 };
    if (this.first) { this.rw?.set(0, 0, 0); for (const n in E.add) E.add[n].reset(); E.hip.reset(); E.mass.reset(); for (const s of ['L', 'R']) { const h = E[s]; h.p.reset(); h.pole.reset(); h.w.reset(); h.g.reset(); h.q.reset(); h.qw = this.hand[s].q ? 1 : 0; } }
    const B = this.addE ||= {}; for (const n in this.add) { let G = E.add[n]; if (!G) { G = E.add[n] = this.al ? new Ease(3, 80, (o) => clamp(0.36 + 0.0075 * o, 0.36, 1.1) * this.al.o.tempo, LATE[n] || LATE[n.slice(0, -1)] || 0) : new Glide(3, 80 * J, 10.5 * J); if (!this.first) G.step(Z3, dt); } B[n] = G.step(this.add[n] || Z3, dt); }
    const ho = this.hipOff; this.hipE = E.hip.step([ho.x, ho.y, ho.z], dt); const c = Math.cos(this.yaw), n = Math.sin(this.yaw), mo = this.off = E.mass.step(this.pos.x, this.pos.z, dt), ox = this.pos.x + mo[0], oz = this.pos.z + mo[1]; qy.setFromAxisAngle(UP, this.yaw); qi.copy(qy).invert();
    for (const s of ['L', 'R']) {
      let h = this.hand[s]; const e = E[s], al = this.al; if (al) { (al.held ||= {})[s] = h.w >= 0.02 && !h.rest; const g = al.held[s] ? null : al.want(s); if (g) h = this.gest(s, g); } const H = (this.handE ||= {})[s] ||= { p: new THREE.Vector3(), pole: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0, qw: 0, grip: 0, pinch: 0 }, m = s === 'L' ? 1 : -1; if (al) {   // taken or let go: the whole way is planned at once, by its length
        if (h.w < 0.02) e.fast = 1; else if (e.lw < 0.02 && h.plan === undefined && h.w > 0.15 && h.w < 0.6) e.fast = 0.5; const want = h.plan !== undefined ? h.plan : h.w > e.lw + 1e-4 || h.w > 0.985 ? 1 : h.w < e.lw - 1e-4 || h.w < 0.01 ? 0 : e.want; e.lw = h.w; if (this.first) e.r.set(e.want = want); else if (want !== e.want) { e.want = want; if (want) { v1.setFromMatrixPosition(this.b['hand' + s].matrixWorld); e.d = Math.max(0.08, v1.distanceTo(h.p) - (h.q ? 0.06 : 0)); } e.r.go(want, reachTime(e.d, al.o.tempo) * (want ? 1 : 1.1) * (e.fast || 1)); } H.w = sat(e.r.step(dt)); { const t0 = Math.min(0.16, e.r.T * 0.17), k = sat((e.r.t - t0) / Math.max(0.1, e.r.T - t0)), q = want ? k * k * k * (10 - 15 * k + 6 * k * k) : H.w; H.late = this.first ? H.w : want ? damp(H.late ?? 0, q, 40, dt) : Math.min(H.late, q); } H.d = e.ds = H.w < 0.02 ? e.d : damp(e.ds ?? e.d, e.d, 7, dt); h.plan = undefined;   // the wrist turns last, and is done before the hand arrives
        e.dx = (al.n(0.22, 31 + m) * 0.010 + al.n(0.7, 33 + m) * 0.0035) * (h.free ? 1 : 0); e.dy = (al.n(0.19, 35 + m) * 0.008 + al.n(0.8, 37 + m) * 0.0028) * (h.free ? 1 : 0);
      } else { H.w = sat(e.w.step([h.w], dt)[0]); H.late = H.w; H.d = 0; } const g = e.g.step([h.grip, h.pinch || 0], dt); H.grip = g[0]; H.pinch = g[1]; if (al && e.want && e.r.u < 1 && h.grip > 0.25) { const o = smooth(0.05, 0.60, e.r.u) * (1 - smooth(0.74, 1, e.r.u)); H.grip = mixf(H.grip, 0.10, o * 0.85); }   // the fingers open on the way and close as the hand slows down
      if (h.w > 0.002) { const x = h.p.x - ox, z = h.p.z - oz; if (H.w < 0.01) { e.p.reset(); e.pole.reset(); e.q.reset(); } const L = this.live, f = L && h.free ? 0.85 : 0; e.t = [x * c - z * n + (L ? L[0] * f + e.dx : 0), h.p.y - this.floor + (L ? L[1] * f + e.dy : 0), x * n + z * c + (L ? L[2] * f : 0)]; }
      if (!e.t) { H.w = 0; continue; } { const q = e.p.step(e.t, dt); H.p.set(ox + q[0] * c + q[2] * n, this.floor + q[1], oz - q[0] * n + q[2] * c); }
      const po = h.pole, pl = po ? [po.x * c - po.z * n, po.y, po.x * n + po.z * c] : [m * 0.55, -0.75, -0.5], r = e.pole.step(pl, dt); H.pole.set(r[0] * c + r[2] * n, r[1], -r[0] * n + r[2] * c);
      if (h.q && h.w > 0.002) { if (e.qw < 0.01) e.q.reset(); e.tq = (e.tq || new THREE.Quaternion()).copy(qi).multiply(h.q); } if (e.tq) H.q.copy(qy).multiply(e.q.step(e.tq, dt)); e.qw = H.w < 0.02 ? (h.q ? 1 : 0) : damp(e.qw, h.q || h.w <= 0.002 ? 1 : 0, 12, dt); H.qw = e.tq ? e.qw : 0;
    }
  }
  // a hand that talks: a place in front of the breastbone, carried by the body
  gest(s, g) { const o = (this.gh ||= {})[s] ||= { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: null, w: 1, grip: 0.3 }, c = Math.cos(this.yaw), n = Math.sin(this.yaw), y = this.floor + this.hipY + 0.335, P = g.p, W = (a, out) => out.set(a[0] * c + a[2] * n, a[1], -a[0] * n + a[2] * c); o.p.set(this.pos.x + P[0] * c + P[2] * n, y + P[1], this.pos.z - P[0] * n + P[2] * c); if (g.wrist) { this.boneWorld('ftw' + (s === 'L' ? 'R' : 'L'), v3); v3.y += 0.046; o.p.lerp(v3, g.wrist); } W(g.X, v1).normalize(); W(g.Y, v2).addScaledVector(v1, -v2.dot(v1)).normalize(); v3.crossVectors(v1, v2); o.q.setFromRotationMatrix(mb.makeBasis(v1, v2, v3)); o.pole = W([g.m * 0.20, -0.88, -0.45], o.pole || new THREE.Vector3()); o.grip = g.grip; o.w = 1; o.free = 1; return o; }
  newFoot(m) { return { m, g: new THREE.Vector3(), yaw: 0, from: new THREE.Vector3(), fromYaw: 0, to: new THREE.Vector3(), air: false, u: 0, dur: 0.4, pitch: 0, fromPitch: 0, solo: false, planted: true, h: 0, ankle: new THREE.Vector3(), age: 1, fresh: true, po: 0, pa: 9, T: 0.4, t: 0, late: false, free: false, lack: 0, al: 0, a0: 0, st: 0, peel: 0 }; }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z); this.floor = y; this.yaw = this.prevYaw = yaw; this.vel.set(0, 0, 0); this.prevVel.set(0, 0, 0);
    for (const s of ['L', 'R']) { const f = this.feet[s]; this.neutral(f, f.g); f.yaw = yaw + f.m * this.style.toeOut * DEG; f.air = f.solo = f.late = f.free = false; f.fresh = true; f.pitch = f.h = f.vx = f.vz = f.pv = f.hv = f.al = f.a0 = f.lack = f.peel = f.st = 0; f.age = 1; this.solveAnkle(f); }
    this.cs = 0; this.fk = 1; this.moving = 0; this.amp = 0; this.ampS.x = this.ampS.v = 0; this.acc.set(0, 0, 0); if (this.wish) this.wish.x = this.wish.z = 0; this.first = true;
  }
  fwd(out, yaw = this.yaw) { return out.set(Math.sin(yaw), 0, Math.cos(yaw)); }
  left(out, yaw = this.yaw) { return out.set(Math.cos(yaw), 0, -Math.sin(yaw)); }
  neutral(f, out) {
    const o = this.stand[f.m > 0 ? 'L' : 'R'], w = this.style.gap * (1 + this.crouch * 0.55), k = f.m * (w + o[0] + (this.al && !o[0] && !o[1] ? this.al.foot[f.m > 0 ? 'L' : 'R'][0] : 0)), z = (f.m > 0 ? 0.035 : -0.035) * (1 + this.crouch * 3.2) + o[1] + (this.al && !o[0] && !o[1] ? this.al.foot[f.m > 0 ? 'L' : 'R'][1] : 0);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return out.set(this.pos.x + c * k + s * z, this.floor, this.pos.z - s * k + c * z);
  }
  // the periodic part: bob, sideways, pelvis turn, list, then shoulder, elbow and wrist of each arm, each a little later than the last
  wave(p, run, duty) { const c = (x) => Math.cos(TAU * x), o = this.wv ||= new Float32Array(10); o[0] = mixf(-c(2 * p + 0.03), -c(2 * (p - duty * 0.5)), run); o[1] = c(p - 0.3) * 0.021; o[2] = c(p); o[3] = c(p - 0.2); o[4] = c(p - 0.045); o[5] = -o[4]; o[6] = c(p - 0.105); o[7] = -o[6]; o[8] = c(p - 0.17); o[9] = -o[8]; return o; }
  strideLen(v) { const k = this.fk ?? 1; return (0.55 + 0.6 * v) * this.style.stride * (1 - 0.16 * this.crouch) * (k > 0 ? mixf(0.66, 1, k) : mixf(0.66, 0.82, -k)); }

  update(dt) {
    if (dt <= 0) return;
    const S = this.style, B = this.b;
    this.settle(dt); this.t += dt; this.steps.length = 0;
    const t = this.t, sd = this.seed * 13.7;
    this.crouch = damp(this.crouch, this.crouchT, 7, dt);
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const vf = this.vel.x * sy + this.vel.z * cy, vl = this.vel.x * cy - this.vel.z * sy; // forward / left speed
    const run0 = smooth(1.9, 3.0, speed), v00 = sat(speed / 1.4), run = clamp(this.runS.step(run0, dt), 0, 1), v01 = clamp(this.v01S.step(v00, dt), 0, 1), fk = this.fk = damp(this.fk ?? 1, speed > 0.15 ? clamp(vf / speed, -1, 1) : this.fk ?? 1, 9, dt);
    // inertia
    const ax = (this.vel.x - this.prevVel.x) / dt, az = (this.vel.z - this.prevVel.z) / dt;
    this.prevVel.copy(this.vel); { const k = 1 - Math.exp(-dt * 14); this.acc.x += (clamp(ax, -8, 8) - this.acc.x) * k; this.acc.z += (clamp(az, -8, 8) - this.acc.z) * k; }
    const af = clamp(ax * sy + az * cy, -14, 14), al = clamp(ax * cy - az * sy, -14, 14);
    this.yawRate = damp(this.yawRate, wrap(this.yaw - this.prevYaw) / dt, 14, dt); this.prevYaw = this.yaw;
    const turn = clamp(this.yawRate, -6, 6);
    const leanF = this.leanF.step(af * 1.5 + run * 7 * fk + v01 * 2.2 * fk, dt), leanS = this.leanS.step(-al * 1.1 - turn * speed * 0.9, dt);
    this.chestX.step(-af * 0.55, dt); this.chestZ.step(al * 0.45, dt); this.headX.step(-af * 0.5, dt); this.headZ.step(al * 0.4, dt);
    this.twist.step(-turn * 5.5, dt);
    const dip = this.dip.step(-sat(Math.abs(af) / 14) * 0.035, dt);

    // ---- gait phase
    // the legs keep the beat they are about to need: quick at a start, and still quick while coming to a stop
    const soon = this.wish ? Math.min(Math.max(speed, Math.hypot(this.wish.x, this.wish.z)), speed + 1.3) : speed, cs = this.cs = Math.max(soon, speed, damp(this.cs ?? 0, speed, 2.2, dt)), L = this.strideLen(speed), T = clamp(this.strideLen(cs) / Math.max(cs, 0.05), 0.5, 2.1);
    const duty = mixf(0.63, 0.35, run);
    const go = speed > 0.12;
    if (go && !this.moving) {
      // step off with the foot that is further behind the direction of travel
      const d = (f) => (f.g.x - this.pos.x) * this.vel.x + (f.g.z - this.pos.z) * this.vel.z;
      this.phase = d(this.feet.L) < d(this.feet.R) ? duty : (duty + 0.5) % 1; this.jump = true;
      this.moving = 1;
    } else if (!go && this.moving && !this.feet.L.air && !this.feet.R.air) this.moving = 0;
    if (go) this.phase = (this.phase + dt / T) % 1;
    // turned or pushed until the standing leg trails further than a step ever does: take the next step now
    if (go && !this.feet.L.air && !this.feet.R.air) for (const s of ['L', 'R']) { const f = this.feet[s], pf = (this.phase + (s === 'R' ? 0.5 : 0)) % 1, lim = Math.max(0.34, L * duty - 0.345 + 0.05); if (pf > 0.30 && pf < duty - 0.01 && ((this.pos.x - f.g.x) * this.vel.x + (this.pos.z - f.g.z) * this.vel.z) / speed > lim) { this.phase = (this.phase + duty - pf) % 1; this.jump = true; break; } }
    const p = this.phase;
    const A = this.amp = clamp(this.ampS.step(go ? 1 : 0, dt), 0, 1.1);

    // ---- feet
    const strike = mixf(-19, -5, run) * v01 * Math.max(0, fk) * (1 - S.drag * 0.8) + 14 * Math.max(0, -fk) * v01;
    const push = mixf(60, 62, run) * v01 * Math.max(0.15, fk) * (1 - S.drag * 0.45);
    for (const s of ['L', 'R']) {
      const f = this.feet[s], pf = (p + (s === 'R' ? 0.5 : 0)) % 1;
      f.age += dt; const gx = f.g.x, gz = f.g.z, p0 = f.pitch, h0 = f.h;
      const lame = S.drag && s === 'R' ? S.drag : 0;
      const other = this.feet[s === 'L' ? 'R' : 'L'], keep = () => { f.vx = (f.g.x - gx) / dt; f.vz = (f.g.z - gz) / dt; f.pv = (f.pitch - p0) / dt; f.hv = (f.h - h0) / dt; this.solveAnkle(f); };
      // a foot the body has left behind is picked up at once, whatever the beat says
      if (!f.air && !f.free && f.age > 0.07 && (f.lack || 0) > 0.060 && (!other.air || other.u > 0.72) && !(go && pf < duty && (duty - pf) * T < 0.10)) { this.liftoff(f); f.free = true; f.t = 0; f.T = clamp(0.20 + (f.lack - 0.05) * 0.5, 0.20, 0.30); }
      if (f.free) {
        f.t += dt; const k = sat(f.t / f.T), ah = (1 - k) * f.T + (go ? duty * T * 0.42 : 0), w = S.gap; f.u = k; this.coast(ah, 0, v2);
        v3.set(this.pos.x + v2.x + cy * w * f.m, this.floor, this.pos.z + v2.z - sy * w * f.m); if (k < 0.12) f.to.copy(v3); else f.to.lerp(v3, 1 - Math.exp(-dt * 11)); this.fly(f, k, wrap(this.yaw + f.m * S.toeOut * DEG), strike * 0.4, 0.045 + run * 0.05);
        if (k >= 1) { this.land(s, f, Math.max(0.6, speed)); if (go) { this.phase = s === 'R' ? 0.5 : 0; this.jump = true; } } keep(); continue;
      }
      if (go) {
        const broken = f.air && f.solo; f.solo = false;
        if (pf >= duty && (f.air || (1 - pf) * T > 0.13)) {
          const u = (pf - duty) / (1 - duty);
          if ((!f.air || broken || f.late) && (1 - u) * (1 - duty) * T < 0.17) { this.liftoff(f); f.late = false; f.free = true; f.t = 0; f.T = 0.21; f.g.y = this.floor; keep(); continue; }   // too late in the beat for a whole step: a quick one of its own
          if (!f.air || broken || f.late) { this.liftoff(f); f.late = false; f.u0 = u; f.T = Math.max(0.12, (1 - u) * (1 - duty) * T); }
          const k = f.u0 < 0.98 ? sat((u - f.u0) / (1 - f.u0)) : 1; f.u = k;
          { const rem = (1 - u) * (1 - duty) * T, d0 = this.coast(rem, 0, v2).length(), d1 = this.coast(rem + duty * T * 0.5, mixf(0.085, 0.17, run) * v01, v2).length(), lim = d0 + 0.345 + run * 0.03; if (d1 > lim) v2.multiplyScalar(lim / d1); }   // where the body will be, speeding up or slowing down as it is
          const w = mixf(S.gap * 0.86, 0.045, run) + this.crouch * 0.05;
          v3.set(this.pos.x + v2.x + cy * w * f.m, this.floor, this.pos.z + v2.z - sy * w * f.m); if (k < 0.12) f.to.copy(v3); else f.to.lerp(v3, 1 - Math.exp(-dt * 11));
          this.fly(f, k, wrap(this.yaw + f.m * (S.toeOut + lame * 16) * DEG), strike, (0.030 + 0.030 * speed + run * 0.10) * S.lift * (1 - lame * 0.75));
        } else {
          if (f.air && f.h > 0.006) { // the step is over before the foot is down: bring it down, do not drop it
            if (!f.late) { this.liftoff(f); f.late = true; f.T = 0.13; f.t = 0; } f.t += dt; const k = sat(f.t / f.T); f.u = k; this.fly(f, k, wrap(this.yaw + f.m * S.toeOut * DEG), 0, 0, f.fromPitch * 0.4); if (k < 1) { keep(); continue; }
          }
          if (f.air) this.land(s, f, speed);
          const st = Math.min(1, pf / duty); f.st = st;
          const want = (st < 0.16 ? strike * (1 - smooth(0, 0.16, st)) : 0) + push * Math.pow(smooth(0.50, 1.0, st), 1.5) * (1 - lame * 0.5);
          if (f.fresh) { f.po = f.pitch - want; f.pa = 0; f.fresh = false; }
          f.pa += dt; f.pitch = want + f.po * (1 + 30 * f.pa) * Math.exp(-30 * f.pa); f.h = 0;
        }
      } else {
        // standing: finish the swing, then take small corrective steps
        this.neutral(f, v1); const yw = wrap(this.yaw + f.m * (S.toeOut + this.stand.toe + (this.al ? this.al.foot[s][2] : 0)) * DEG), al = this.al, free = al && al.move[s] && al.load.x * f.m < -0.25 && this.hipE[1] > -0.1;
        const err = Math.hypot(f.g.x - v1.x, f.g.z - v1.z), ye = Math.abs(wrap(yw - f.yaw));
        if (f.air && !f.solo) { const up = f.h; this.liftoff(f); f.solo = true; f.h0 = up; f.T = 0.24 + Math.min(0.16, err * 0.25); f.t = 0; }
        else if (!f.air && !other.air && f.age > 0.10 && (err > (free ? 0.025 : 0.085) || ye > (free ? 0.09 : 0.42)) && (other.age > 0.16 || err > 0.2)) { this.liftoff(f); f.solo = true; f.T = 0.30 + Math.min(0.16, err * 0.3); f.t = 0; if (al) al.move[s] = false; }
        if (f.air) { f.t += dt; const k = sat(f.t / f.T); f.u = k; f.to.copy(v1); this.fly(f, k, yw, 0, 0.022 + Math.min(0.05, err * 0.12), 12); if (k >= 1) this.land(s, f, 0.5, al ? 0.12 : 1); }
        else { f.pitch = damp(f.pitch, 0, 14, dt); f.h = 0; f.fresh = true; f.st = 0; }
      }
      keep();
    }

    // ---- pelvis
    this.brP = (this.brP ?? sd) + dt * mixf(1.5, 4.4, this.effort); const idle = 1 - A, AL = this.al, o = AL ? AL.step(dt, idle * (1 - this.crouch), this.effort) : null, breath = AL ? AL.lift * 2 - 1 : Math.sin(this.brP), bA = mixf(0.7, 2.2, this.effort);
    const jerk = S.jerk ? noise2(t * 1.7 + sd, 3.1) * S.jerk : 0, jerk2 = S.jerk ? noise2(t * 2.6 + sd, 9.7) * S.jerk : 0;
    // everything that follows the phase of the step. When the step starts over somewhere else, what it was is let go of smoothly
    const wave = this.wave(this.phase, run, duty), W = this.w; if (this.jump) { for (let i = 0; i < wave.length; i++) W.o[i] = W.v[i] - wave[i]; W.t = 0; this.jump = false; } W.t += dt; { const e = (1 + 11 * W.t) * Math.exp(-11 * W.t); for (let i = 0; i < wave.length; i++) W.v[i] = wave[i] + W.o[i] * e; }
    const [bob, lat, rotW, listW, armL, armR, elL, elR, wrL, wrR] = W.v, c1 = rotW;
    // standing still the weight goes from one leg to the other, and the free knee gives
    this.restT -= dt; if (this.restT < 0) { this.restT = 4 + 5 * (0.5 + 0.5 * noise2(t * 1.3, sd + 2)); this.side = this.side > 0 ? -0.55 - 0.45 * Math.abs(noise2(t, sd)) : 0.55 + 0.45 * Math.abs(noise2(t, sd + 1)); if (noise2(t * 2.1, sd + 6) > 0.45) this.side *= 0.15; }
    const wt = this.weight.step(this.side * idle * (1 - this.crouch) * (this.calm ?? 1) * (S.jerk ? 0.4 : 1), dt);
    const ft = this.feet, half1 = Math.abs((ft.L.g.x - ft.R.g.x) * cy - (ft.L.g.z - ft.R.g.z) * sy) * 0.5, mid1 = ((ft.L.g.x + ft.R.g.x) * 0.5 - this.pos.x) * cy - ((ft.L.g.z + ft.R.g.z) * 0.5 - this.pos.z) * sy, half0 = this.halfS = damp(this.halfS ?? half1, half1, 7, dt), mid = this.midS = damp(this.midS ?? mid1, mid1, 7, dt), seat = sat(-this.hipE[1] * 4), busy = this.busy = damp(this.busy ?? 0, AL && ['L', 'R'].some((s) => this.handE[s].w > 0.5 && !this.hand[s].free && !AL.g) ? 1 : 0, 3, dt), lo = o ? o.load * (1 - this.crouch) * (this.calm ?? 1) * (1 - seat) * (1 - 0.6 * busy) : 0;   // somebody sitting, or with his hands on a table, shifts less
    const sway = lat * v01 * (1 - run * 0.6) * A * S.sway + (o ? (clamp(mid, -0.05, 0.05) + lo * clamp(half0, 0.06, 0.16) * 0.80 + o.sx) * idle : wt * 0.030 + noise2(t * 0.23 + sd, 0.5) * 0.008 * idle * S.sway);
    // how high the hips ride: between what the spread legs allow and a knee that is never locked
    const R0 = this.P.thigh + this.P.shin, half = clamp(L * 0.5 * duty - mixf(0.115, 0.20, run) * v01, 0, 0.5), hds = this.P.ankle + 0.013 + Math.sqrt(R0 * R0 * 0.972 - half * half) + 0.035, top0 = this.P.hipY - 0.012 * (o ? A : 1) - (o ? 0 : Math.abs(wt) * 0.006), walk = mixf(Math.min(hds, top0), Math.min(top0, hds + 0.046), 0.5 + 0.5 * bob), runH = this.P.hipY - 0.062 + bob * 0.030;
    let hy = mixf(top0, mixf(walk, runH, run), A * v01) * 1 - this.crouch * 0.3 + dip + breath * 0.0016 * bA + this.hipE[1] - S.hunch * 0.0016;
    if (S.bounce !== 1) hy += bob * 0.006 * (S.bounce - 1) * A;
    const hx = sway + this.hipE[0], hz = leanF * 0.0022 + this.hipE[2] - this.crouch * 0.05 + (o ? o.sz * (1 - this.crouch) * (1 - sat(Math.abs(this.hipE[1]) * 4)) : 0);
    if (o) { const L = this.live ||= [0, 0, 0]; L[0] = (sway + o.sx * 0.35) * idle; L[1] = (AL.lift - 0.4) * 0.0035 + (this.hipY - this.hipE[1] - this.P.hipY) * idle; L[2] = o.sz * 1.3 * idle; for (const s of ['L', 'R']) this.hand[s].free = this.hand[s].rest = 0; }
    const px = this.pos.x + this.off[0] + cy * hx + sy * hz, pz = this.pos.z + this.off[1] - sy * hx + cy * hz;
    // a leg that stands on something decides how high the pelvis can be; one in the air only as it comes down
    const st0 = o ? idle * (1 - this.crouch) * (1 - smooth(0.25, 0.9, Math.abs(this.yawRate))) : 0, still = this.stillK = damp(this.stillK ?? st0, st0, st0 > (this.stillK ?? 0) ? 2.2 : 9, dt), reach = R0 * mixf(0.990, 0.9978, still), hd = hy;
    const K = mixf(0.032, 0.007, still), list = listW * 3.6 * v01 * A * (1 - run * 0.3) + (o ? lo * 9 * idle : -wt * 3.4), up = Math.sin(list * DEG) * this.P.hipX * still;
    for (const s of ['L', 'R']) {
      const f = this.feet[s], jx = px + cy * f.m * this.P.hipX, jz = pz - sy * f.m * this.P.hipX, topOf = () => f.ankle.y - this.floor + Math.sqrt(Math.max(0.02, reach * reach - (f.ankle.x - jx) ** 2 - (f.ankle.z - jz) ** 2)) + 0.035 - f.m * up;
      let top = topOf();
      // before the hips are pulled down, the heel comes up
      const trail = speed > 0.2 ? smooth(0.06, 0.22, -((f.g.x - jx) * this.vel.x + (f.g.z - jz) * this.vel.z) / speed) : 0; const peel = trail * sat(fk + 0.25); if (!f.air && top < hd + K && f.pitch > -2 && peel > 0) { const p1 = f.pitch; let a = p1, b = 76; for (let i = 0; i < 8; i++) { f.pitch = (a + b) * 0.5; this.solveAnkle(f); if (topOf() < hd + K) a = f.pitch; else b = f.pitch; } f.peel = damp(f.peel || 0, (b - p1) * peel, 40, dt); f.pitch = Math.min(76, p1 + f.peel); this.solveAnkle(f); top = topOf(); } else f.peel = 0;
      f.al = f.air ? Math.max(0.3 * (1 - smooth(0.35, 0.95, f.u)), (f.a0 || 0) * (1 - smooth(0, 0.9, f.u))) : f.st ? 0.13 * smooth(0.72, 1, f.st) * trail : 0; top += f.al; const d = hy - top;
      f.lack = f.air ? 0 : hd - top; hy = d > K ? top : d < -K ? hy : hy - (d + K) * (d + K) / (4 * K);
    }
    hy = Math.max(hy, hd - 0.13); if (this.first) { this.hipS.x = hy; this.hipS.v = 0; }
    this.hipS.f = hy > this.hipS.x ? mixf(4.6, 1.4, o ? idle : 0) : 7.5; this.hipY = this.hipS.step(hy, dt); this.first = false;
    B.root.position.set(px, this.floor, pz);
    qdeg(0, 0, 0, B.root.quaternion).setFromAxisAngle(UP, this.yaw);
    const add = (n) => this.addE[n] || Z3;
    const rot = (n, x, y, z) => { const a = add(n); qdeg(x + a[0], y + a[1], z + a[2], B[n].quaternion); };
    const pyaw = (-5.2 * c1 * v01 * fk * A) * (1 + run * 0.7), w0 = o ? lo * idle : wt;
    const cr = this.crouch, hun = S.hunch + jerk * 6;
    B.hips.position.set(0, this.hipY, 0);
    const gz = o ? this.gaze(dt, o) : null, gc = gz ? gz.chest : 0, gp = gz ? gz.hips : 0;
    rot('hips', 2.5 * A + leanF * 0.42 + cr * 17 + hun * 0.2 + (o ? o.pitch + 1.0 * idle : 0), pyaw + w0 * (o ? 4.5 : 3.0) + gp + (o ? o.turn : 0), list + leanS * 0.35 + (o ? o.roll : noise2(t * 0.2 + sd, 7) * 0.8 * idle));
    // spine counter-rotates the pelvis; the chest carries breathing and inertia
    const cyaw = -pyaw * 2.0 + this.twist.x * 0.5 - w0 * (o ? 3.6 : 2.2) - (o ? o.turn * 0.5 : 0), cl = o ? 1.32 : 1;
    rot('sp1', leanF * 0.18 + cr * 7 + hun * 0.25 + this.chestX.x * 0.3 - (o ? 1.5 * idle : 0), cyaw * 0.3 + gc * 0.3, -list * 0.45 * cl + leanS * 0.2 + this.chestZ.x * 0.3);
    rot('sp2', leanF * 0.16 + cr * 6 + hun * 0.3 + (o ? o.jolt * 2.5 : 0) - breath * 0.5 * bA + this.chestX.x * 0.4, cyaw * 0.35 + gc * 0.35, -list * 0.4 * cl + leanS * 0.2 + this.chestZ.x * 0.4);

    // ---- look: spread over chest, neck and head
    const LT = this.lookT ||= [0, 0], lt = (i, x, r) => { LT[i] += clamp(x - LT[i], -r * dt, r * dt); return LT[i]; }; const ly = gz ? gz.head + gz.neck + gc : this.lookS[0].step(lt(0, clamp(this.look.yaw, -1.35, 1.35) * this.look.w, 5.5), dt) / DEG, lp = gz ? gz.pitch : this.lookS[1].step(lt(1, clamp(this.look.pitch, -0.9, 0.8) * this.look.w, 4), dt) / DEG;
    rot('chest', leanF * 0.08 + cr * 2 + hun * 0.35 - breath * 0.9 * bA + this.chestX.x * 0.3 + lp * 0.12 + (o ? o.chest[0] : 0), cyaw * 0.35 + (gz ? gc * 0.35 + o.chest[1] : ly * 0.2), -list * 0.15 * cl + leanS * 0.15 + this.chestZ.x * 0.3 + (o ? o.chest[2] : 0));
    const carry = (2.5 * A + leanF * 0.84 + cr * 32 + hun * 0.55) * 0.88;   // keep the gaze level
    const hyw = -(pyaw + cyaw) * 0.9 - (o ? w0 * 4.5 * 0.9 + o.turn * 0.45 : 0), lev = o ? list * (cl - 1) * 0.8 - o.roll * 0.5 : 0;
    rot('neck', -carry * 0.5 + lp * 0.38 + breath * 0.5 * bA + jerk2 * 5, (gz ? gz.neck : ly * 0.34) + hyw * 0.4, -leanS * 0.3 + this.headZ.x * 0.5 + jerk * 7 + lev * 0.4 + (gz ? gz.roll * 0.4 : 0));
    rot('head', -carry * 0.5 + lp * 0.5 + this.headX.x + S.hunch * 0.15 + (o ? o.head[0] + gz.dip : noise2(t * 0.35 + sd, 2) * 1.3), (gz ? gz.head + o.head[1] : ly * 0.46) + hyw * 0.6 + (o ? 0 : noise2(t * 0.27 + sd, 5) * 2 * idle), -leanS * 0.35 + this.headZ.x + jerk2 * 9 + lev * 0.6 + (gz ? gz.roll * 0.6 + o.head[2] : 0));
    rot('jaw', this.jaw * 16 - (this.shut || 0), 0, 0);

    // ---- arms
    const swing = mixf(17, 36, run) * v01 * S.arms * A, lag = this.armLag.step(-af * 0.8, dt);
    for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, cc = (m > 0 ? armL : armR) * fk, ce = (m > 0 ? elL : elR) * fk, cw = (m > 0 ? wrL : wrR) * fk;
      const el = mixf(S.elbow + 4 * A + (0.5 - 0.5 * ce) * 15 * v01, 84 - ce * 13, run * Math.max(0, fk) * S.arms) + cr * 26;
      const c0 = add('clav' + s), u0 = add('uarm' + s), f0 = add('farm' + s), h0 = add('hand' + s);
      qdeg(c0[0], c0[1] + m * cc * -2.5 * A, c0[2] + m * (breath * 0.7 * bA + (o ? o.clav : 0) + 1.5 * run - (S.skull ? 7 : 0)), B['clav' + s].quaternion);
      const nx = S.jerk ? noise2(t * 1.1 + sd, m * 4) * 9 * S.jerk : noise2(t * 0.3 + sd, m * 4) * 1.4;
      qdeg(5.0 * A * (1 - run) - 1 + cc * swing + lag - cr * 22 - run * 4 + nx - S.hunch * 0.7 + u0[0] + (o ? AL.rest[s][0] * idle : 0), m * (4 + run * 10) + u0[1], m * (S.armOut + 2.2 * v01 + cr * 7 + this.armLag.v * 0.0) - leanS * 0.35 + u0[2], B['uarm' + s].quaternion);
      qdeg(-el + f0[0] + nx * 0.7 - (o ? AL.rest[s][1] * idle : 0), m * 6 + f0[1], f0[2], B['farm' + s].quaternion);
      qdeg(0, m * -19 * (1 - this.handE[s].w), 0, B['ftw' + s].quaternion);
      qdeg(-4 + cw * 7 * v01 * A * S.arms + h0[0], m * -19 + h0[1], m * -4 + h0[2], B['hand' + s].quaternion);
      this.fingers(s, m, this.handE[s].grip + noise2(t * 0.5 + sd, m * 8) * 0.05, this.handE[s].pinch);
    }
    B.root.updateMatrixWorld(true); this.stretch(dt);

    // ---- legs
    for (const s of ['L', 'R']) {
      const f = this.feet[s];
      const ky = mixf(this.yaw, f.yaw, 0.55) + f.m * (0.05 + cr * 0.28);
      v2.set(Math.sin(ky), 0.12, Math.cos(ky));
      if (f.air) { v1.setFromMatrixPosition(B['thigh' + s].matrixWorld); v3.copy(f.ankle).sub(v1); const l = v3.length(), e = o ? mixf(1, smooth(0, 0.4, f.u), still) : 1, M = R0 * mixf(0.9985, 0.988, e), z = mixf(0.003, 0.02, e); if (l > M - z) f.ankle.copy(v1).addScaledVector(v3, (M - z * Math.exp(-(l - M + z) / z)) / l); }   // a foot in the air comes along with the leg, the hips do not go down to fetch it
      twoBone(B['thigh' + s], B['shin' + s], B['foot' + s], f.ankle, v2, o ? mixf(0.016, 0.009, still) : true);
      q1.setFromAxisAngle(UP, f.yaw).multiply(q2.setFromAxisAngle(RIGHT, f.pitch * DEG));
      setWorldQuat(B['foot' + s], q1);
      qdeg(f.air ? -Math.max(0, f.pitch) * 0.25 : -clamp(f.pitch, 0, 48) * 0.92, 0, 0, B['toe' + s].quaternion);
    }
    // ---- hands on things
    for (const s of ['L', 'R']) this.solveHand(s);
    B.root.updateMatrixWorld(true);
  }
  // look at a thing (a place or an object) for a while, whatever else the head was told
  glance(p, secs) { this.gl = { p, t: secs }; }
  // eyes, then the head, then the chest, then the hips. Small things the eyes do alone; a turn is never level
  gaze(dt, o) {
    const G = this.gz ||= { e0: 10, h: new Ease(2, 70, (a) => (0.38 + 0.0047 * a) * this.al.o.tempo, 0.05), c: new Ease(1, 30, (a) => (0.52 + 0.006 * a) * this.al.o.tempo, 0.13), p: new Ease(1, 20, (a) => (0.70 + 0.01 * a) * this.al.o.tempo, 0.24), last: 0, lastP: 0, arc: [0, 0], A: 0 }; if (this.first0 !== this.b) { this.first0 = this.b; }
    let k = this.look.w, ly = this.look.yaw, lp = this.look.pitch, ex = o.eye[0], ey = o.eye[1]; const g = this.gl; if (g && (g.t -= dt) > 0) { const e = this.b.head.matrixWorld.elements; if (g.p.isVector3) v4.copy(g.p); else v4.setFromMatrixPosition(g.p.matrixWorld); v4.x -= e[12]; v4.y -= e[13]; v4.z -= e[14]; ly = wrap(Math.atan2(v4.x, v4.z) - this.yaw); lp = -Math.atan2(v4.y, Math.hypot(v4.x, v4.z)); k = 1; ex = ey = 0; }
    // a back that leans carries the head with it, so the neck has that much less to do; and for what lies low the eyes do a good part
    const T = this.addE, lean = ((T.hips?.[0] || 0) + (T.sp1?.[0] || 0) + (T.sp2?.[0] || 0) + (T.chest?.[0] || 0)) * 0.75, raw = clamp(lp, -0.9, 0.95) * k / DEG + ey, Y = clamp(ly, -1.35, 1.35) * k / DEG + ex, Pt = (raw > 0 ? raw * 0.66 : raw) - clamp(lean, -10, 26) * k, dY = Y - G.last, dP = Pt - G.lastP; G.last = Y; G.lastP = Pt;
    if (Math.hypot(dY, dP) > 5) { G.e0 = 10; G.A = Math.hypot(dY, dP); const al = this.al; G.arc = [clamp(0.10 * G.A, 0, 7) * (al.rnd() < 0.58 ? 1 : -0.7), clamp(0.08 * G.A, 0, 6) * (al.rnd() < 0.58 ? 1 : -1) * Math.sign(dY || 1)]; if (G.A > 12) al.tip(); G.t = 0; }
    G.e0 = damp(G.e0, 3, 0.5, dt); const gate = (a, e) => Math.sign(a) * Math.max(0, Math.abs(a) - e) * (Math.abs(a) > e ? 1 : 0), H = G.h.step([gate(Y, G.e0), gate(Pt, G.e0 * 0.6)], dt), u = G.h.u, arc = 4 * u * (1 - u);
    const far = gate(Y, 14), C = G.c.step([far * 0.30], dt)[0], Q = G.p.step([clamp(gate(Y, 22) * 0.16, -7, 7)], dt)[0], n = H[0] - C - Q, t = G.tl ||= [0, 0]; t[0] += (this.al.tilt[0] - t[0]) * (1 - Math.exp(-dt * 3)); t[1] += (this.al.tilt[1] - t[1]) * (1 - Math.exp(-dt * 3));
    o.head[0] += t[1]; o.head[2] += t[0]; this.lookS[0].x = (H[0]) * DEG; this.lookS[1].x = H[1] * DEG; this.eyeT = [Y * DEG, (raw - clamp(lean, -10, 26) * k) * DEG];
    const a = G.s ||= [0, 0]; a[0] = damp(a[0], G.arc[0] * arc, 14, dt); a[1] = damp(a[1], G.arc[1] * arc, 14, dt); return { hips: Q, chest: C, neck: n * 0.42, head: n * 0.58, pitch: H[1], dip: a[0], roll: a[1] };
  }
  // how far the body gets in t seconds if it goes on like this; slowing down it comes to rest, it does not turn back. less: metres short of that
  coast(t, less, out) {
    const v = Math.hypot(this.vel.x, this.vel.z); if (v < 0.02) return out.set(0, 0, 0); const ux = this.vel.x / v, uz = this.vel.z / v, a0 = this.acc.x * ux + this.acc.z * uz, W = this.wish, w = W ? Math.max(0, W.x * ux + W.z * uz) : clamp(v + a0 * 0.15, 0, v + 0.3);
    const a = W ? (w > v ? 5 : 6.8) : 5, e = Math.min(t, Math.abs(w - v) / a), d = Math.max(0, v * t + Math.sign(w - v) * a * e * (t - e * 0.5) - less); return out.set(ux * d, 0, uz * d);
  }
  // a foot leaves the ground with the speed it already has, and is carried to its next place without a kink
  liftoff(f) { f.air = true; f.from.copy(f.g); f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.v0x = f.vx || 0; f.v0z = f.vz || 0; f.p0v = clamp(f.pv || 0, -260, 260); f.h0 = f.h; f.h0v = f.hv || 0; f.a0 = f.al || 0; f.lack = 0; f.age = 0; }
  fly(f, k, yaw, strike, rise, mid = 7) {
    const T = f.T, k2 = k * k, k3 = k2 * k, a = 2 * k3 - 3 * k2 + 1, b = (k3 - 2 * k2 + k) * T, c = 1 - a; f.g.set(f.from.x * a + f.v0x * b + f.to.x * c, f.to.y, f.from.z * a + f.v0z * b + f.to.z * c);
    f.yaw = f.fromYaw + wrap(yaw - f.fromYaw) * c;
    if (k < 0.5) { const q = k * 2, q2 = q * q, q3 = q2 * q; f.pitch = f.fromPitch * (2 * q3 - 3 * q2 + 1) + f.p0v * T * 0.5 * (q3 - 2 * q2 + q) + mid * (3 * q2 - 2 * q3); } else f.pitch = mixf(mid, strike, smooth(0.5, 1, k));
    const w = Math.sin(Math.PI * Math.pow(k, 0.86)); f.h = Math.max(0, rise * w * w + f.h0 * a + f.h0v * b);
  }
  land(s, f, speed, k = 1) { if (this.al) this.al.last = s;
    f.air = false; f.solo = false; f.late = false; f.free = false; f.st = 0; f.h = 0; f.age = 0; f.fresh = true;
    this.steps.push({ side: s, pos: f.g.clone(), speed });
    this.dip.v -= (0.12 + speed * 0.05) * k;
  }
  solveAnkle(f) {
    const a = this.P.ankle, k = f.pitch * DEG, c = Math.cos(k), s = Math.sin(k);
    let y, z;
    if (k >= 0) { const by = a - 0.018, bz = -this.P.foot; y = 0.018 + by * c - bz * s; z = this.P.foot + by * s + bz * c; } else { const hz = 0.06; y = a * c - hz * s; z = -hz + a * s + hz * c; }
    f.ankle.set(f.g.x + Math.sin(f.yaw) * z, this.floor + y + f.h, f.g.z + Math.cos(f.yaw) * z);
  }
  // g: how far the hand is closed. p: thumb and forefinger meet on something small
  fingers(s, m, g, p = 0) {
    const B = this.b, live = this.al ? mixf(0.22, 0.05, this.handE[s].w) : 0; g = sat(g + (this.al ? this.al.rubs(s) * (1 - this.handE[s].w) : 0));
    for (let i = 1; i <= 4; i++) {
      const k = 0.70 + i * 0.11 + (live ? live * this.al.n(0.09 + 0.03 * i, 40 + i + m * 5) : 0);
      qdeg(0, 0, m * -mixf((8 + g * 78) * k, PINCH[i - 1][0], p), B[`f${i}a${s}`].quaternion);
      qdeg(0, 0, m * -mixf((12 + g * 92) * k, PINCH[i - 1][1], p), B[`f${i}b${s}`].quaternion);
    }
    qdeg(mixf(-14 - g * 16, -11.4, p), m * mixf(-g * 34, -44.5, p), m * mixf(-10 - g * 24, -20.6, p), B['tha' + s].quaternion);
    qdeg(mixf(-6 - g * 12, -5.3, p), 0, m * mixf(-g * 38, -19.2, p), B['thb' + s].quaternion);
  }
  // what the arms cannot reach by themselves the back reaches for: it bends and turns toward the thing until they can
  stretch(dt) {
    const B = this.b, W = this.rw ||= new THREE.Vector3(), E = this.handE, full = this.armLen ||= (B.farmL.position.length() + B.handL.position.length()) * 0.978; if (!E || (W.lengthSq() < 1e-7 && E.L.w < 0.05 && E.R.w < 0.05)) return;
    if (W.lengthSq() > 1e-7) {
      worldQuat(B.head, q2); const a = W.length(); v1.copy(W).applyAxisAngle(UP, this.yaw).divideScalar(a);
      for (const [n, k] of [['hips', 0.34], ['sp1', 0.30], ['sp2', 0.36], ['chest', 0.34]]) { worldQuat(B[n], q1); setWorldQuat(B[n], qy.setFromAxisAngle(v1, a * k).multiply(q1)); B[n].updateMatrixWorld(true); }
      worldQuat(B.head, q1); setWorldQuat(B.head, q1.slerp(q2, 0.75)); B.head.updateMatrixWorld(true);
    }
    const P = v3.setFromMatrixPosition(B.sp2.matrixWorld), add = sv.set(0, 0, 0);
    for (const s of ['L', 'R']) { const h = E[s]; if (h.w < 0.05) continue; v1.copy(h.p); if (h.qw > 0.002) v1.addScaledVector(sw.set(0, 0.075, 0).applyQuaternion(h.q), h.qw); const S0 = su.setFromMatrixPosition(B['uarm' + s].matrixWorld); v1.sub(S0); const l = v1.length(), e = clamp(l - full, 0, 0.3) * h.w; if (e <= 0) continue; S0.sub(P); const r2 = Math.max(0.05, S0.lengthSq()); add.add(S0.cross(v1.multiplyScalar(e / l)).divideScalar(r2)); }
    add.applyAxisAngle(UP, -this.yaw); W.addScaledVector(add, Math.min(0.5, dt * 15)).multiplyScalar(Math.exp(-dt * 0.7)); const m = W.length(); if (m > 0.80) W.multiplyScalar(0.80 / m);
  }
  // hand.p is the palm contact point in world space, hand.q the world rotation of the hand
  solveHand(s) {
    const h = this.handE[s], B = this.b; if (h.w <= 0.002) return;
    v1.copy(h.p); if (h.qw > 0.002) { v3.set(0, 0.075, 0).applyQuaternion(h.q); v1.addScaledVector(v3, h.qw); }
    h.miss = Math.max(0, v3.setFromMatrixPosition(B['uarm' + s].matrixWorld).distanceTo(v1) - (B['farm' + s].position.length() + B['hand' + s].position.length()));   // metres the arm is short of it
    if (h.d && h.w < 0.999) { const m = s === 'L' ? 1 : -1, c = Math.cos(this.yaw), n = Math.sin(this.yaw), k = 0.50 * h.d * (1 - h.w), x = m * 0.52 * k, z = 0.80 * k; v1.x += x * c + z * n; v1.y -= 0.30 * k; v1.z += -x * n + z * c; }   // not a straight line: out, and round
    twoBone(B['uarm' + s], B['farm' + s], B['hand' + s], v1, h.pole, false, h.w, this.al ? 0.05 : 0.3);
    if (h.qw > 0.002) { worldQuat(B['hand' + s], q2); turnTo(q2, h.q, h.late * h.qw, h); setWorldQuat(B['hand' + s], q2); }
  }
  boneWorld(n, out) { return out.setFromMatrixPosition(this.b[n].matrixWorld); }
}
// goes round the same way it started, also when that stops being the short way
const same = (q, l) => { if (q.x * l.x + q.y * l.y + q.z * l.z + q.w * l.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); l.copy(q); return q; };
function turnTo(a, b0, k, m) { const b = tq.copy(b0); m.la ||= a.clone(); m.lb ||= b.clone(); same(a, m.la); same(b, m.lb); let d = a.dot(b); if (m.sg === undefined || k < 0.03) m.sg = d < 0 ? -1 : 1; d = clamp(d * m.sg, -0.9999, 1); if (d > 0.9995) { a.slerp(b, k); return; } const w = Math.acos(d), i = Math.sin((1 - k) * w) / Math.sin(w), j = Math.sin(k * w) / Math.sin(w) * m.sg; a.set(a.x * i + b.x * j, a.y * i + b.y * j, a.z * i + b.z * j, a.w * i + b.w * j).normalize(); }
const tq = new THREE.Quaternion(), mb = new THREE.Matrix4(), LATE = { hips: 0, sp1: 0.03, sp2: 0.06, chest: 0.09, neck: 0.12, head: 0.15, clav: 0, uarm: 0, farm: 0.05, hand: 0.11 };   // seconds each part starts after the hips
const Z3 = [0, 0, 0], PINCH = [[79.7, 54.6], [70, 62], [58, 66], [50, 62]];
// where thumb and forefinger meet, from the palm point, in the hand's own axes
export const pinchAt = (s, out) => out.set(s === 'L' ? -0.057 : 0.057, -0.003, 0.033);
