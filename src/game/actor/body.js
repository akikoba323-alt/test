// A walking human body. The gait is driven by phase but the feet are placed: a planted foot is
// locked to the world until it lifts, the swinging foot flies to where the body will be. Pelvis bob,
// sway, list and rotation, spine counter-rotation, arm swing and foot roll follow published gait
// kinematics, and everything on top (look, breathing, inertia, hands on things) is layered.
import * as THREE from 'three';
import { makeRig, qdeg } from '../sculpt/rig.js';
import { twoBone, setWorldQuat, worldQuat, damp, clamp, sat, mixf, smooth, wrap, Spring } from './ik.js';
import { noise2 } from '../../core/rng.js';
import { Glide, Turn, Mass } from './ease.js';
import { Gait, Habit } from './gait.js';

// what follows the beat of the steps: trunk and head, then both arms (the right one half a stride later)
const CH = ['pelvisY', 'pelvisX', 'pelvisF', 'pelvisYaw', 'pelvisList', 'pelvisTilt', 'chestYaw', 'chestList', 'chestPitch', 'headYaw', 'headList', 'headPitch', 'shoulder', 'elbow', 'shoulderAbd', 'shoulderUp', 'shoulder', 'elbow', 'shoulderAbd', 'shoulderUp'], RIGHT_ARM = 16;
const TAU = Math.PI * 2, DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qy = new THREE.Quaternion(), qi = new THREE.Quaternion(), su = new THREE.Vector3(), sv = new THREE.Vector3(), sw = new THREE.Vector3();

export const HUMAN_STYLE = { stride: 1, arms: 1, hunch: 0, gap: 0.1, toeOut: 7, drag: 0, sway: 1, bounce: 1, jerk: 0, armOut: 8, elbow: 11, lift: 1, cvT: 0.016, cvL: 0.015, sdW: 0.009 };   // cvT, cvL, sdW: how much one step differs from the next in time, length (shares) and width (m)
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
    this.w = { v: new Float32Array(CH.length), o: new Float32Array(CH.length), d: new Float32Array(CH.length), r: new Float32Array(CH.length), t: 9 }; this.gt = new Gait(); this.gv = 0; this.jump = true; this.weight = new Spring(0.55, 0.9); this.side = seed % 2 ? 0.8 : -0.8; this.restT = 2 + seed % 3; this.hipS = new Spring(7.5, 1); this.ampS = new Spring(1.5, 1); this.runS = new Spring(2.0, 1); this.v01S = new Spring(2.4, 1); this.acc = new THREE.Vector3();
    this.steps = [];                    // footfalls this frame: {side, pos, speed}
    this.hipY = this.P.hipY;
    this.first = true; let q = (seed * 7919 + 13) % 2147483647; this.rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; this.gs = () => Math.max(-2.2, Math.min(2.2, Math.sqrt(-2 * Math.log(1e-9 + this.rnd())) * Math.cos(TAU * this.rnd())));   // a random stream of his own
    this.beat = 1; this.half = -1; this.lame = this.style.side || (this.rnd() < 0.5 ? 'L' : 'R');
    this.hab = new Habit(this.gs);
  }
  // what the scene asks for, taken over without a jump
  settle(dt) {
    const J = this.style.jerk ? 2.4 : 1, E = this.ez ||= { add: {}, hip: new Glide(3, 0.3, 7.5), mass: new Mass(26, 7, 0.11), L: null, R: null }; if (!E.L) for (const s of ['L', 'R']) E[s] = { p: new Glide(3, 0.9 * J, 11 * J), pole: new Glide(3, 3 * J, 10 * J), w: new Glide(1, 2.5 * J, 11 * J), g: new Glide(2, 6, 12), q: new Turn(7 * J, 9 * J), qw: 0 };
    if (this.first) { this.rw?.set(0, 0, 0); for (const n in E.add) E.add[n].reset(); E.hip.reset(); E.mass.reset(); for (const s of ['L', 'R']) { const h = E[s]; h.p.reset(); h.pole.reset(); h.w.reset(); h.g.reset(); h.q.reset(); h.qw = this.hand[s].q ? 1 : 0; } }
    const B = this.addE ||= {}; for (const n in this.add) { let G = E.add[n]; if (!G) { G = E.add[n] = new Glide(3, 80 * J, 10.5 * J); if (!this.first) G.step(Z3, dt); } B[n] = G.step(this.add[n] || Z3, dt); }
    const ho = this.hipOff; this.hipE = E.hip.step([ho.x, ho.y, ho.z], dt); const c = Math.cos(this.yaw), n = Math.sin(this.yaw), mo = this.off = E.mass.step(this.pos.x, this.pos.z, dt), ox = this.pos.x + mo[0], oz = this.pos.z + mo[1]; qy.setFromAxisAngle(UP, this.yaw); qi.copy(qy).invert();
    for (const s of ['L', 'R']) {
      const h = this.hand[s], e = E[s], H = (this.handE ||= {})[s] ||= { p: new THREE.Vector3(), pole: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0, qw: 0, grip: 0, pinch: 0 }, m = s === 'L' ? 1 : -1; H.w = sat(e.w.step([h.w], dt)[0]); const g = e.g.step([h.grip, h.pinch || 0], dt); H.grip = g[0]; H.pinch = g[1];
      if (h.w > 0.002) { const x = h.p.x - ox, z = h.p.z - oz; if (H.w < 0.01) { e.p.reset(); e.pole.reset(); e.q.reset(); } e.t = [x * c - z * n, h.p.y - this.floor, x * n + z * c]; }
      if (!e.t) { H.w = 0; continue; } { const q = e.p.step(e.t, dt); H.p.set(ox + q[0] * c + q[2] * n, this.floor + q[1], oz - q[0] * n + q[2] * c); }
      const po = h.pole, pl = po ? [po.x * c - po.z * n, po.y, po.x * n + po.z * c] : [m * 0.55, -0.75, -0.5], r = e.pole.step(pl, dt); H.pole.set(r[0] * c + r[2] * n, r[1], -r[0] * n + r[2] * c);
      if (h.q && h.w > 0.002) { if (e.qw < 0.01) e.q.reset(); e.tq = (e.tq || new THREE.Quaternion()).copy(qi).multiply(h.q); } if (e.tq) H.q.copy(qy).multiply(e.q.step(e.tq, dt)); e.qw = H.w < 0.02 ? (h.q ? 1 : 0) : damp(e.qw, h.q || h.w <= 0.002 ? 1 : 0, 12, dt); H.qw = e.tq ? e.qw : 0;
    }
  }
  newFoot(m) { return { m, g: new THREE.Vector3(), yaw: 0, from: new THREE.Vector3(), fromYaw: 0, to: new THREE.Vector3(), air: false, u: 0, dur: 0.4, pitch: 0, fromPitch: 0, solo: false, planted: true, h: 0, ankle: new THREE.Vector3(), age: 1, fresh: true, po: 0, pa: 9, T: 0.4, t: 0, late: false, free: false, lack: 0, al: 0, a0: 0, st: 0, peel: 0 }; }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z); this.at?.copy(this.pos); this.floor = y; this.yaw = this.prevYaw = yaw; this.vel.set(0, 0, 0); this.prevVel.set(0, 0, 0);
    for (const s of ['L', 'R']) { const f = this.feet[s]; this.neutral(f, f.g); f.yaw = yaw + f.m * this.style.toeOut * DEG; f.air = f.solo = f.late = f.free = false; f.fresh = true; f.pitch = f.h = f.vx = f.vz = f.pv = f.hv = f.al = f.a0 = f.lack = f.peel = f.st = 0; f.age = 1; this.solveAnkle(f); }
    this.cs = 0; this.fk = 1; this.moving = 0; this.amp = 0; this.ampS.x = this.ampS.v = 0; this.acc.set(0, 0, 0); if (this.wish) this.wish.x = this.wish.z = 0; this.first = true;
  }
  fwd(out, yaw = this.yaw) { return out.set(Math.sin(yaw), 0, Math.cos(yaw)); }
  left(out, yaw = this.yaw) { return out.set(Math.cos(yaw), 0, -Math.sin(yaw)); }
  neutral(f, out) {
    const o = this.stand[f.m > 0 ? 'L' : 'R'], w = this.style.gap * (1 + this.crouch * 0.55), k = f.m * (w + o[0]), z = (f.m > 0 ? 0.035 : -0.035) * (1 + this.crouch * 3.2) + o[1];
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return out.set(this.pos.x + c * k + s * z, this.floor, this.pos.z - s * k + c * z);
  }
  // the part that repeats with the steps, at phase p
  wave(p) { const g = this.gt, o = this.wv ||= new Float32Array(CH.length); g.beat(p); for (let i = 1; i < CH.length; i++) o[i] = g.osc(CH[i], i >= RIGHT_ARM); o[0] = this.rise(p); return o; }
  // the rise and fall of the hips (cm), a little earlier than measured at the sacrum: where legs of this length need it
  rise(p) { return this.gt.at('pelvisY', p + 0.035 - 0.015 * clamp(this.runS.x, 0, 1)); }
  // how far the hips ride below standing height on the average, and how much of the measured rise and fall (cm) fits legs of this length
  rideLow(v, run) { return mixf(-0.006 - 0.0115 * Math.min(v, 2), -0.0010 - 0.017 * clamp(v, 2, 4.5), run); }
  rideK(v, run) { return 0.01 * mixf(0.85 + 0.10 * Math.min(v, 2), 0.63, run); }
  // how much less than half of a standing foot's way the foot comes down ahead of the hips
  short(v, run) { return mixf(clamp(0.106 * v - 0.027, 0, 0.17), 0.172 - 0.025 * clamp(v, 2, 4.5), run); }
  strideLen(v) { const k = this.fk ?? 1, n = this.runS ? clamp(this.runS.x, 0, 1) : 0; return (0.50 + mixf(0.68, 0.55, n) * v) * (this.hab?.pace ?? 1) * this.style.stride * (1 - 0.16 * this.crouch) * (k > 0 ? mixf(0.66, 1, k) : mixf(0.66, 0.82, -k)); }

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
    this.gv = this.first ? speed : damp(this.gv, speed, 9, dt); this.gt.set(this.gv, run);
    // inertia
    const ax = (this.vel.x - this.prevVel.x) / dt, az = (this.vel.z - this.prevVel.z) / dt;
    this.prevVel.copy(this.vel); { const k = 1 - Math.exp(-dt * 14); this.acc.x += (clamp(ax, -8, 8) - this.acc.x) * k; this.acc.z += (clamp(az, -8, 8) - this.acc.z) * k; }
    const af = clamp(ax * sy + az * cy, -14, 14), al = clamp(ax * cy - az * sy, -14, 14);
    this.yawRate = damp(this.yawRate, wrap(this.yaw - this.prevYaw) / dt, 14, dt); this.prevYaw = this.yaw;
    const turn = clamp(this.yawRate, -6, 6);
    // what somebody is about to do shows in the body before the speed does: he leans into it and his hips go down
    const wi = this.wish, will = this.will = damp(this.will || 0, wi ? clamp((wi.x - this.vel.x) * sy + (wi.z - this.vel.z) * cy, -3.4, 3.4) : 0, 14, dt), eager = will * Math.max(1.2, 2.5 * Math.abs(will) - 1.8) * (S.jerk ? 0.4 : 1);
    const leanF = this.leanF.step(af * 1.2 + eager + run * 12 * fk + v01 * 2.2 * fk, dt), leanS = this.leanS.step(-al * 1.1 - turn * speed * 0.9, dt);
    this.chestX.step(-af * 0.55, dt); this.chestZ.step(al * 0.45, dt); this.headX.step(-af * 0.5, dt); this.headZ.step(al * 0.4, dt);
    this.twist.step(-turn * 4.2, dt); const ahd = (this.headTurn ||= new Spring(2.4, 1)).step(clamp(this.turnTo || 0, -1.1, 1.1) * 26, dt);   // the head turns first, the chest with the body, the hips after them
    const dip = this.dip.step(-sat(Math.abs(af) / 14) * 0.035 - Math.min(0.06, will * will * 0.0055), dt);

    // ---- gait phase
    // the legs keep the beat they are about to need: quick at a start, and still quick while coming to a stop
    const soon = this.wish ? Math.min(Math.max(speed, Math.hypot(this.wish.x, this.wish.z)), speed + 1.3) : speed, cs = this.cs = Math.max(soon, speed, damp(this.cs ?? 0, speed, 2.2, dt)), L = this.strideLen(speed), T = clamp(this.strideLen(cs) / Math.max(cs, 0.05), 0.5, 2.1);
    const duty = mixf(0.612 - 0.034 * Math.min(speed, 2), 0.405 - 0.03 * clamp(speed, 2, 4.5), run), G = this.gt;   // how much of a stride a foot stands
    // hold: knocked, he stands on the old feet for a moment before the first step comes
    this.hold = Math.max(0, (this.hold || 0) - dt); const go = speed > 0.12 && !(this.hold > 0);
    if (go && !this.moving) {
      // step off with the foot that is further behind the direction of travel
      const d = (f) => (f.g.x - this.pos.x) * this.vel.x + (f.g.z - this.pos.z) * this.vel.z;
      this.phase = d(this.feet.L) < d(this.feet.R) ? duty : (duty + 0.5) % 1; this.jump = true;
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
      f.age += dt; const gx = f.g.x, gz = f.g.z, p0 = f.pitch, h0 = f.h;
      const lame = S.drag && s === this.lame ? S.drag : 0;
      const other = this.feet[s === 'L' ? 'R' : 'L'], keep = () => { f.vx = (f.g.x - gx) / dt; f.vz = (f.g.z - gz) / dt; f.pv = (f.pitch - p0) / dt; f.hv = (f.h - h0) / dt; this.solveAnkle(f); };
      // a foot the body has left behind is picked up at once, whatever the beat says
      if (!f.air && !f.free && f.age > 0.07 && (f.lack || 0) > 0.060 && (!other.air || other.u > 0.72) && !(go && pf < duty && (duty - pf) * T < 0.10)) { this.liftoff(f); f.free = true; f.t = 0; f.T = clamp(0.20 + (f.lack - 0.05) * 0.5, 0.20, 0.30); }
      if (f.free) {
        f.t += dt; const k = sat(f.t / f.T), ah = (1 - k) * f.T + (go ? duty * T * 0.42 : 0), w = S.gap; f.u = k; this.coast(ah, 0, v2);
        v3.set(this.pos.x + v2.x + cy * w * f.m, this.floor, this.pos.z + v2.z - sy * w * f.m); if (k < 0.12) f.to.copy(v3); else f.to.lerp(v3, 1 - Math.exp(-dt * 11)); this.fly(f, k, wrap(this.yaw + f.m * S.toeOut * DEG), strike * 0.4, 0.045 + run * 0.05);
        if (k >= 1) { this.land(s, f, Math.max(0.6, speed)); if (go && !(other.air && !other.free && pf < duty - 0.12)) { this.phase = s === 'R' ? 0.5 : 0; this.jump = true; } } keep(); continue;
      }
      if (go) {
        const broken = f.air && f.solo; f.solo = false;
        if (pf >= duty && (f.air || (1 - pf) * T > 0.13)) {
          const u = (pf - duty) / (1 - duty);
          if ((!f.air || broken || f.late) && (1 - u) * (1 - duty) * T < 0.17) { this.liftoff(f); f.late = false; f.free = true; f.t = 0; f.T = 0.21; f.g.y = this.floor; keep(); continue; }   // too late in the beat for a whole step: a quick one of its own
          if (!f.air || broken || f.late) { this.liftoff(f); f.late = false; f.u0 = u; f.T = Math.max(0.12, (1 - u) * (1 - duty) * T); }
          const k = f.u0 < 0.98 ? sat((u - f.u0) / (1 - f.u0)) : 1; f.u = k;
          { const rem = (1 - u) * (1 - duty) * T, back = 0.06 + 0.085 * Math.sin(-Math.min(0, strike) * DEG) - 0.06 * Math.cos(strike * DEG) + (this.lead || 0) * ahead, d0 = this.coast(rem, 0, v2).length(), d1 = this.coast(rem + duty * T * 0.5, this.short(speed, run) * v01 - back, v2).length(), hl = this.hipY + (this.rise(0) - this.rise(p)) * this.rideK(speed, run) * A * v01 - 0.035 - this.P.ankle - 0.016 * v01, lim = d0 + Math.sqrt(Math.max(0.04, 0.361 + 0.361 * Math.cos((6 + 9 * run) * DEG) - hl * hl)) + back - 0.005 - 0.015 * run; if (d1 > lim) v2.multiplyScalar(lim / d1); }   // where the body will be, speeding up or slowing down as it is
          const sidle = 1 - Math.abs(fk), w = mixf(S.gap * (S.jerk ? 0.86 : 0.62), S.gap * 0.4, run) + this.crouch * 0.05 + sidle * 0.10 + (f.rw || 0); f.pass = f.m * vl < 0 ? sidle * clamp(L * 0.5 - 2 * w + 0.10, 0, 0.16) : 0;   // going sideways the feet are wider, and the one that has to get past goes round the front if (f.rl) v2.multiplyScalar(1 + f.rl);
          v3.set(this.pos.x + v2.x + cy * w * f.m, this.floor, this.pos.z + v2.z - sy * w * f.m); if (k < 0.12) f.to.copy(v3); else f.to.lerp(v3, 1 - Math.exp(-dt * 11));
          this.swing(f, k, pf, wrap(this.yaw + f.m * (S.toeOut + lame * 16) * DEG), strike, S.lift * (1 - lame * 0.75) * (1 + sidle * 1.2), f.big = k < 0.02 ? some * Math.max(0.2, ahead) : damp(f.big ?? 1, some * Math.max(0.2, ahead), 4, dt), dt);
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
        this.neutral(f, v1); const yw = wrap(this.yaw + f.m * (S.toeOut + this.stand.toe) * DEG);
        const err = Math.hypot(f.g.x - v1.x, f.g.z - v1.z), ye = Math.abs(wrap(yw - f.yaw));
        if (f.air && !f.solo) { const up = f.h; this.liftoff(f); f.solo = true; f.h0 = up; f.T = 0.24 + Math.min(0.16, err * 0.25); f.t = 0; }
        else if (!f.air && !other.air && f.age > 0.10 && (err > 0.085 || ye > 0.42) && (other.age > 0.16 || err > 0.2)) { this.liftoff(f); f.solo = true; f.T = 0.30 + Math.min(0.16, err * 0.3); f.t = 0; }
        if (f.air) { f.t += dt; const k = sat(f.t / f.T); f.u = k; f.to.copy(v1); this.fly(f, k, yw, 0, 0.022 + Math.min(0.05, err * 0.12), 12); if (k >= 1) this.land(s, f, 0.5); }
        else { f.pitch = damp(f.pitch, 0, 14, dt); f.h = 0; f.fresh = true; f.st = 0; }
      }
      keep();
    }

    // ---- pelvis
    this.brP = (this.brP ?? sd) + dt * mixf(1.5, 4.4, this.effort); const breath = Math.sin(this.brP), bA = mixf(0.6, 2.2, this.effort);
    const idle = 1 - A;
    const jerk = S.jerk ? noise2(t * 1.7 + sd, 3.1) * S.jerk : 0, jerk2 = S.jerk ? noise2(t * 2.6 + sd, 9.7) * S.jerk : 0;
    // everything that follows the phase of the step. When the step starts over somewhere else, what it was is let go of smoothly
    const W = this.w; if (this.going !== go) { this.going = go; this.jump = true; } if (this.jump) { const e = 0.01, on = go ? dt / T / e : 0, n = this.wave(this.phase + e); for (let i = 0; i < CH.length; i++) W.r[i] -= n[i] * on; const q = this.wave(this.phase); for (let i = 0; i < CH.length; i++) { W.o[i] = W.v[i] - q[i]; W.d[i] = (W.r[i] + q[i] * on) / dt; } W.t = 0; this.jump = false; this.skip = true; } else this.skip = false;
    W.t += dt; { const wave = this.wave(this.phase), e = Math.exp(-11 * W.t); for (let i = 0; i < CH.length; i++) { const x = wave[i] + (W.o[i] + (W.d[i] + 11 * W.o[i]) * W.t) * e; W.r[i] = x - W.v[i]; W.v[i] = x; } }
    const [, pvX, pvF, pvY, pvL, pvT, chY, chL, chP, hdY, hdL, hdP] = W.v, pvU = W.v[0];
    // standing still the weight goes from one leg to the other, and the free knee gives
    this.restT -= dt; if (this.restT < 0) { this.restT = 4 + 5 * (0.5 + 0.5 * noise2(t * 1.3, sd + 2)); this.side = this.side > 0 ? -0.55 - 0.45 * Math.abs(noise2(t, sd)) : 0.55 + 0.45 * Math.abs(noise2(t, sd + 1)); if (noise2(t * 2.1, sd + 6) > 0.45) this.side *= 0.15; }
    const wt = this.weight.step(this.side * idle * (1 - this.crouch) * (this.calm ?? 1) * (S.jerk ? 0.4 : 1), dt);
    const sway = (pvX * 0.01 + H.x) * A * S.sway + wt * 0.030 + noise2(t * 0.23 + sd, 0.5) * 0.008 * idle * S.sway;
    // jolt: what hits him from outside (react.js). It does not go through settle(), which would make a slow curve of it
    const add = (n) => { const a = this.addE[n] || Z3, j = this.jolt && this.jolt[n]; return j && (j[0] || j[1] || j[2]) ? [a[0] + j[0], a[1] + j[1], a[2] + j[2]] : a; };
    const rot = (n, x, y, z) => { const a = add(n); qdeg(x + a[0], y + a[1], z + a[2], B[n].quaternion); };
    // the trunk goes over the bad leg while it carries the weight; to get a leg past that does not bend, the other goes up on its toes and the hip is hitched
    const bad = this.feet[this.lame], hitch = this.hitch = damp(this.hitch || 0, S.circ && bad.air && !bad.solo ? Math.sin(Math.PI * bad.u) * A : 0, 18, dt), bs = this.lame === 'L' ? -1 : 1;
    const onLame = S.lurch ? this.thrown = damp(this.thrown || 0, smooth(0, 1, Math.max(0, Math.cos(TAU * (this.phase + (this.lame === 'L' ? 0 : 0.5) + 0.05 - duty * 0.5)))) * A * sat(v01 * 2.5) * S.lurch * bs, 15, dt) : 0, tl = (S.tilt || 0);
    const pyaw = (pvY * fk + H.yaw) * A, list = (pvL + H.list) * A - wt * 3.4 - hitch * (S.circ || 0) * 90 * bs, tilt = (pvT + H.tilt) * A;
    const cr = this.crouch, hun = S.hunch + jerk * 6;
    rot('hips', tilt + 2.5 * A + leanF * 0.42 + cr * 17 + hun * 0.2, pyaw + this.twist.x + wt * 3.0, list + leanS * 0.35 + noise2(t * 0.2 + sd, 7) * 0.8 * idle);
    const hx = sway + this.hipE[0], hz = pvF * 0.01 * A * fk + leanF * 0.0022 + this.hipE[2] - cr * 0.05; this.lead = leanF * 0.0022 + (this.gt.at('pelvisF', 0) - this.gt.mean('pelvisF')) * 0.01 * A * fk;   // how far the hips are ahead of the middle when a foot comes down
    const px = this.pos.x + this.off[0] + cy * hx + sy * hz, pz = this.pos.z + this.off[1] - sy * hx + cy * hz;
    B.root.position.set(px, this.floor, pz); qdeg(0, 0, 0, B.root.quaternion).setFromAxisAngle(UP, this.yaw);
    // how high the hips ride. The curve people make is the line to follow; the ground and the places the feet have found are made up for slowly
    const l1 = B.shinL.position.length(), l2 = B.footL.position.length(), R0 = l1 + l2, legAt = (k) => Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos((k + 3.5) * DEG));   // hip to ankle with the knee bent by k
    const low = hitch * (S.circ || 0) * 0.35 - (this.sink || 0) - cr * 0.3 + dip + breath * 0.0016 * bA + this.hipE[1] - S.hunch * 0.0016, top0 = this.P.hipY - 0.0055 - Math.abs(wt) * 0.006;
    for (const s of ['L', 'R']) { const f = this.feet[s], o = (f.o ||= new THREE.Vector3()).copy(B['thigh' + s].position).applyQuaternion(B.hips.quaternion).applyQuaternion(B.root.quaternion); f.jx = px + o.x; f.jz = pz + o.z; }   // where the hip joints are
    const topOf = (f, l) => f.ankle.y - this.floor - f.o.y + Math.sqrt(Math.max(0.02, l * l - (f.ankle.x - f.jx) ** 2 - (f.ankle.z - f.jz) ** 2));
    let num = 0, den = 0; for (const s of ['L', 'R']) {
      const f = this.feet[s], pf = (p + (s === 'R' ? 0.5 : 0)) % 1; if (f.air) continue; const wl = go || f.st ? smooth(-0.03, 0.07, pf) * (1 - smooth(duty - 0.17, duty - 0.05, pf)) : 1;
      num += wl * topOf(f, legAt(mixf(3, Math.max(2, G.at('knee', pf)), A * v01))); den += wl;
    }
    const mid = this.P.hipY + this.rideLow(speed, run) - 0.014 * (1 - Math.abs(fk)), line = mixf(top0, mid + pvU * this.rideK(speed, run) * S.bounce, A * v01), off = den > 0.3 ? clamp(num / den - line, -0.03, 0.015) * idle : 0; this.hErr = this.first ? off : damp(this.hErr || 0, off, mixf(8, mixf(4, 2, run), A), dt);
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
    this.hipS.f = hy > this.hipS.x ? 5 : 7; this.hipY = base + this.hipS.step(hy, dt); this.first = false; B.hips.position.set(0, this.hipY, 0);
    // the heel comes up as the knee gives: as far as it takes for the knee to be bent the way it is at that moment of a step
    for (const s of ['L', 'R']) {
      const f = this.feet[s]; if (f.air || f.free) continue; const pf = (p + (s === 'R' ? 0.5 : 0)) % 1, q = f.pitch, hj = this.hipY + f.o.y + this.floor, D = () => { this.solveAnkle(f); return Math.hypot(f.ankle.x - f.jx, f.ankle.y - hj, f.ankle.z - f.jz); };
      const w = f.hw = clamp((go ? 1 : 0) * smooth(0.45, 0.9, f.st) * ahead * some * A * f.trail * (1 - S.drag * 0.5), 0, (f.hw || 0) + dt * 7), d0 = D(), M = legAt(3 + 8 * run), m = 0.006; let L1 = mixf(d0, legAt(Math.max(3, G.at('knee', pf) + H['knee' + s])) + Math.min(0, low), w); { const e = L1 - M; if (e > -m) L1 = M - (e > m ? 0 : (m - e) * (m - e) / (4 * m)); }
      if (Math.abs(L1 - d0) > 1e-4 && f.trail > 0) { let a = L1 < d0 ? q : q * 0.6, b = L1 < d0 ? Math.max(q, 80 * f.trail) : q; for (let i = 0; i < 12; i++) { f.pitch = (a + b) * 0.5; if (D() > L1) a = f.pitch; else b = f.pitch; } f.pitch = (a + b) * 0.5; this.solveAnkle(f); }
      f.pv = (f.pitch - (f.lastP ?? f.pitch)) / dt;
    }
    for (const s of ['L', 'R']) this.feet[s].lastP = this.feet[s].pitch;
    // spine counter-rotates the pelvis; the chest carries breathing and inertia
    const cyaw = (chY * fk + H.chestYaw) * A - pyaw - this.twist.x - wt * 2.2, clist = (chL + H.chestList) * A - list, cpit = (chP + H.chestPitch) * A - tilt;
    rot('sp1', cpit * 0.35 + leanF * 0.18 + cr * 7 + hun * 0.25 + this.chestX.x * 0.3, cyaw * 0.3, clist * 0.45 + leanS * 0.2 + this.chestZ.x * 0.3 + onLame * 0.5 + tl * 0.4);
    rot('sp2', cpit * 0.35 + leanF * 0.16 + cr * 6 + hun * 0.3 - breath * 0.5 * bA + this.chestX.x * 0.4, cyaw * 0.35, clist * 0.4 + leanS * 0.2 + this.chestZ.x * 0.4 + onLame * 0.5 + tl * 0.6);

    // ---- look: spread over chest, neck and head
    const LT = this.lookT ||= [0, 0], lt = (i, x, r) => { LT[i] += clamp(x - LT[i], -r * dt, r * dt); return LT[i]; }; const ly = this.lookS[0].step(lt(0, clamp(this.look.yaw, -1.35, 1.35) * this.look.w, 5.5), dt) / DEG, lp = this.lookS[1].step(lt(1, clamp(this.look.pitch, -0.9, 0.8) * this.look.w, 4), dt) / DEG;
    rot('chest', cpit * 0.3 + leanF * 0.08 + cr * 2 + hun * 0.35 - breath * 0.9 * bA + this.chestX.x * 0.3 + lp * 0.12, cyaw * 0.35 + ly * 0.2, clist * 0.15 + leanS * 0.15 + this.chestZ.x * 0.3);
    const carry = (2.5 * A + leanF * 0.84 + cr * 32 + hun * 0.55) * 0.88;   // keep the gaze level
    const hyw = (hdY + H.headYaw) * A - (pyaw + this.twist.x + cyaw) * 0.9 + ahd, hl = (hdL - chL + H.headList - H.chestList) * A, hp = (hdP - chP + H.headPitch - H.chestPitch) * A;
    rot('neck', hp * 0.45 - carry * 0.5 + lp * 0.38 + breath * 0.5 * bA + jerk2 * 5, ly * 0.34 + hyw * 0.4, hl * 0.4 - leanS * 0.3 + this.headZ.x * 0.5 + jerk * 7);
    rot('head', hp * 0.55 - carry * 0.5 + lp * 0.5 + this.headX.x + S.hunch * 0.15 + noise2(t * 0.35 + sd, 2) * 1.3, ly * 0.46 + hyw * 0.6 + noise2(t * 0.27 + sd, 5) * 2 * idle, hl * 0.6 - leanS * 0.35 + this.headZ.x + jerk2 * 9);
    rot('jaw', this.jaw * 16 - (this.shut || 0), 0, 0);

    // ---- arms
    const arm = S.arms * A, ra = clamp((this.armR ||= new Spring(1.25, 1)).step(run0, dt), 0, 1), lag = this.armLag.step(-af * 0.8, dt);
    for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, j = m > 0 ? 12 : RIGHT_ARM, big = 1 + H['swing' + s], cc = -(W.v[j] * fk * arm * big - 24 * ra * S.arms), ce = W.v[j + 1] * arm * big + H['elbow' + s] * A, ab = W.v[j + 2] * arm, up = W.v[j + 3] * arm;
      const el = mixf(S.elbow + 2, Math.max(4, mixf(S.elbow + 12, 102, ra * S.arms) + ce), A * mixf(1, Math.max(0, fk), run)) + cr * 26;
      const c0 = add('clav' + s), u0 = add('uarm' + s), f0 = add('farm' + s), h0 = add('hand' + s);
      qdeg(c0[0], c0[1] - m * cc * 0.05, c0[2] + m * (up * 3.6 + breath * 0.7 * bA + 1.5 * run - (S.skull ? 7 : 0)), B['clav' + s].quaternion);
      const nx = S.jerk ? noise2(t * 1.1 + sd, m * 4) * 9 * S.jerk : noise2(t * 0.3 + sd, m * 4) * 1.4;
      qdeg(5.0 * A * (1 - run) - 1 + cc - chP * A - leanF * 0.84 * ra + lag - cr * 22 + H['arm' + s] * A + nx - S.hunch * 0.7 + u0[0], m * (4 + run * 10) + u0[1], m * (S.armOut + 2.2 * v01 + ab * 0.8 + cr * 7) - leanS * 0.35 + u0[2], B['uarm' + s].quaternion);
      qdeg(-el + f0[0] + nx * 0.7, m * 6 + f0[1], f0[2], B['farm' + s].quaternion);
      qdeg(0, m * -19 * (1 - this.handE[s].w), 0, B['ftw' + s].quaternion);
      qdeg(-4 - ce * 0.2 * fk + h0[0], m * -19 + h0[1], m * -4 + h0[2], B['hand' + s].quaternion);
      this.fingers(s, m, this.handE[s].grip + (1 - this.handE[s].w) * ra * 0.22 * S.arms + noise2(t * 0.5 + sd, m * 8) * 0.05, this.handE[s].pinch);
    }
    B.root.updateMatrixWorld(true); this.stretch(dt);

    // ---- legs
    for (const s of ['L', 'R']) {
      const f = this.feet[s]; if (!f.air && f.age >= 0.08) f.ease = 0.008;
      const ky = this.yaw + wrap(f.yaw - this.yaw) * 0.55 + f.m * (0.05 + cr * 0.28);
      v2.set(Math.sin(ky), 0.12, Math.cos(ky));
      if (f.air || f.age < 0.08) { v1.setFromMatrixPosition(B['thigh' + s].matrixWorld); v3.copy(f.ankle).sub(v1); const l = v3.length(), M = legAt(0.5 + 8 * run * (f.air ? 1 : 1 - f.age / 0.08)), e = f.ease = damp(f.ease || 0.008, 0.008 + 0.034 * (1 - smooth(0.7, 1, f.u)) * smooth(0, 0.3 - 0.2 * run, f.u), 20 + 20 * run, dt); if (l > M - e) f.ankle.copy(v1).addScaledVector(v3, (M - e * Math.exp(-(l - M + e) / e)) / l); }   // a foot in the air comes along with the leg, the hips do not go down to fetch it
      twoBone(B['thigh' + s], B['shin' + s], B['foot' + s], f.ankle, v2, true);
      q1.setFromAxisAngle(UP, f.yaw).multiply(q2.setFromAxisAngle(RIGHT, f.pitch * DEG));
      setWorldQuat(B['foot' + s], q1);
      f.toe = damp(f.toe || 0, f.air ? -clamp(f.pitch, 0, 60) * 0.2 : -clamp(f.pitch, 0, TOES), f.air ? 14 : 60, dt); qdeg(f.toe, 0, 0, B['toe' + s].quaternion);
    }
    // ---- hands on things
    for (const s of ['L', 'R']) this.solveHand(s);
    B.root.updateMatrixWorld(true);
  }
  // how far the body gets in t seconds if it goes on like this; slowing down it comes to rest, it does not turn back. less: metres short of that
  coast(t, less, out) {
    const v = Math.hypot(this.vel.x, this.vel.z); if (v < 0.02) return out.set(0, 0, 0); const ux = this.vel.x / v, uz = this.vel.z / v, a0 = this.acc.x * ux + this.acc.z * uz, W = this.wish, w = W ? Math.max(0, W.x * ux + W.z * uz) : clamp(v + a0 * 0.15, 0, v + 0.3);
    const a = W ? W.a || (w > v ? 5 : 6.8) : 5, D = Math.abs(w - v), g = Math.sign(w - v), E = W?.e || 0, d1 = E ? Math.max(0, D - a / E) : D, t1 = Math.min(t, d1 / a), v1 = v + g * a * t1; let d = v * t1 + g * a * t1 * t1 * 0.5; if (t > t1) { const r = D - a * t1, q = t - t1; d += E ? w * q - g * r * (1 - Math.exp(-E * q)) / E : v1 * q; }   // a steady push, then easing into the wished speed
    d = Math.max(0, d - less); return out.set(ux * d, 0, uz * d);
  }
  // a hip that turns takes the leg in the air round with it, or the thighs would cross
  carry(f, k) {
    const d = wrap(this.yaw - f.y0) * 0.8 * smooth(0, 0.35, k); f.y0 = this.yaw; if (Math.abs(d) < 1e-5) return;
    const c = Math.cos(d), n = Math.sin(d), x = f.from.x - this.pos.x, z = f.from.z - this.pos.z; f.from.x = this.pos.x + x * c + z * n; f.from.z = this.pos.z - x * n + z * c;
  }
  // the foot in the air on a whole step: how far along, how high and how steep it is follows what people do
  swing(f, k, pf, yaw, strike, lift, amp, dt) {
    this.carry(f, k);
    const G = this.gt, T = f.T, S = G.tab(G.along, k), k2 = k * k, k3 = k2 * k, b = (k3 - 2 * k2 + k) * T, a = 1 - S; f.g.set(f.from.x * a + f.v0x * b + f.to.x * S, f.to.y, f.from.z * a + f.v0z * b + f.to.z * S);
    if (f.circ) { const e = Math.sin(Math.PI * smooth(0, 1, k)) * f.circ * f.m; f.g.x += Math.cos(this.yaw) * e; f.g.z -= Math.sin(this.yaw) * e; }   // a stiff leg swings out in an arc, the toes hanging
    if (f.pass) { const e = Math.sin(Math.PI * smooth(0, 1, k)) * f.pass; f.g.x += Math.sin(this.yaw) * e; f.g.z += Math.cos(this.yaw) * e; }
    f.yaw = f.fromYaw + wrap(yaw - f.fromYaw) * smooth(0, 1, k);
    const hang = sat((f.circ || 0) / 0.05), wish = (q, u) => mixf(mixf(G.at('foot', q) * amp, 24, hang), mixf(strike, 9, hang), smooth(0.7, 1, u)), want = wish(pf, k), t = f.at = (f.at || 0) + dt, w = 16; if (t <= dt * 1.001) { const dk = Math.min(dt / T, 0.2), q = pf - dk * (1 - pf) / Math.max(0.05, 1 - k), was = wish(q, Math.max(0, k - dk)); f.ox = f.fromPitch - was; f.ov = clamp(f.pv0 - (want - was) / dt, -700, 700) + w * f.ox; }
    const e = Math.exp(-w * t) * (1 - smooth(0.6, 1, k)); f.pitch = want + (f.ox + f.ov * t) * e;
    f.h = Math.max(0, G.tab(G.high, k) * lift * Math.min(1, amp * 1.4) + (f.h0 + (f.h0v + w * f.h0) * t) * e);
  }
  // a foot leaves the ground with the speed it already has, and is carried to its next place without a kink. rw, rl: every step is a little
  // wide or narrow, short or long; a sick body more so, and it steps short on the good side. circ: a stiff leg
  liftoff(f) { f.air = true; f.y0 = this.yaw; f.hw = 0; const S = this.style; f.rw = S.sdW ? this.gs() * S.sdW : 0; f.rl = S.cvL ? this.gs() * S.cvL - (f.m > 0 === (this.lame === 'L') ? 0 : S.short || 0) : 0; f.circ = S.circ && (f.m > 0) === (this.lame === 'L') ? S.circ : 0; f.from.copy(f.g); f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.v0x = f.vx || 0; f.v0z = f.vz || 0; f.pv0 = f.pv || 0; f.p0v = clamp(f.pv0, -260, 260); f.h0 = f.h; f.h0v = f.hv || 0; f.a0 = f.al || 0; f.lack = 0; f.age = 0; f.at = 0; }
  fly(f, k, yaw, strike, rise, mid = 7) {
    this.carry(f, k);
    const T = f.T, k2 = k * k, k3 = k2 * k, a = 2 * k3 - 3 * k2 + 1, b = (k3 - 2 * k2 + k) * T, c = 1 - a; f.g.set(f.from.x * a + f.v0x * b + f.to.x * c, f.to.y, f.from.z * a + f.v0z * b + f.to.z * c);
    if (f.circ) { const e = Math.sin(Math.PI * k) * f.circ * f.m; f.g.x += Math.cos(this.yaw) * e; f.g.z -= Math.sin(this.yaw) * e; mid = 24; strike = 9; }
    f.yaw = f.fromYaw + wrap(yaw - f.fromYaw) * c;
    if (k < 0.5) { const q = k * 2, q2 = q * q, q3 = q2 * q; f.pitch = f.fromPitch * (2 * q3 - 3 * q2 + 1) + f.p0v * T * 0.5 * (q3 - 2 * q2 + q) + mid * (3 * q2 - 2 * q3); } else f.pitch = mixf(mid, strike, smooth(0.5, 1, k));
    const w = Math.sin(Math.PI * Math.pow(k, 0.86)); f.h = Math.max(0, rise * w * w + f.h0 * a + f.h0v * b);
  }
  land(s, f, speed) {
    f.air = false; f.solo = false; f.late = false; f.free = false; f.st = 0; f.h = 0; f.age = 0; f.fresh = true;
    this.steps.push({ side: s, pos: f.g.clone(), speed });
    this.dip.v -= 0.02 + speed * 0.008;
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
    const B = this.b; g = sat(g);
    for (let i = 1; i <= 4; i++) {
      const k = 0.70 + i * 0.11;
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
    twoBone(B['uarm' + s], B['farm' + s], B['hand' + s], v1, h.pole, false, h.w);
    if (h.qw > 0.002) { worldQuat(B['hand' + s], q2); q2.slerp(h.q, h.w * h.qw); setWorldQuat(B['hand' + s], q2); }
  }
  boneWorld(n, out) { return out.setFromMatrixPosition(this.b[n].matrixWorld); }
}
const TOES = 46;   // degrees the toes bend back; past that the foot goes on over their tips
const Z3 = [0, 0, 0], PINCH = [[79.7, 54.6], [70, 62], [58, 66], [50, 62]];
// where thumb and forefinger meet, from the palm point, in the hand's own axes
export const pinchAt = (s, out) => out.set(s === 'L' ? -0.057 : 0.057, -0.003, 0.033);
