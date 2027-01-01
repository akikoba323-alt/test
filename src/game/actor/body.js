// A walking human body. The gait is driven by phase but the feet are placed: a planted foot is
// locked to the world until it lifts, the swinging foot flies to where the body will be. Pelvis bob,
// sway, list and rotation, spine counter-rotation, arm swing and foot roll follow published gait
// kinematics, and everything on top (look, breathing, inertia, hands on things) is layered.
import * as THREE from 'three';
import { makeRig, qdeg } from '../sculpt/rig.js';
import { twoBone, setWorldQuat, worldQuat, damp, clamp, sat, mixf, smooth, wrap, Spring } from './ik.js';
import { noise2 } from '../../core/rng.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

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
    this.hand = { L: { w: 0, p: new THREE.Vector3(), q: null, pole: null, grip: 0.3 }, R: { w: 0, p: new THREE.Vector3(), q: null, pole: null, grip: 0.3 } };
    this.jaw = 0; this.stand = { L: [0, 0], R: [0, 0], toe: 0 };   // where the feet rest when still: extra sideways, forward; toe-out
    this.feet = { L: this.newFoot(1), R: this.newFoot(-1) };
    this.leanF = new Spring(1.7, 0.75); this.leanS = new Spring(1.7, 0.75); this.dip = new Spring(2.4, 0.6);
    this.armLag = new Spring(2.0, 0.5); this.twist = new Spring(1.9, 0.7); this.chestX = new Spring(3.2, 0.42); this.chestZ = new Spring(3.2, 0.42); this.headX = new Spring(3.8, 0.4); this.headZ = new Spring(3.8, 0.4);
    this.prevVel = new THREE.Vector3(); this.prevYaw = 0; this.yawRate = 0;
    this.steps = [];                    // footfalls this frame: {side, pos, speed}
    this.hipY = this.P.hipY;
    this.first = true;
  }
  newFoot(m) { return { m, g: new THREE.Vector3(), yaw: 0, from: new THREE.Vector3(), fromYaw: 0, to: new THREE.Vector3(), air: false, u: 0, dur: 0.4, pitch: 0, fromPitch: 0, solo: false, planted: true, h: 0, ankle: new THREE.Vector3(), age: 1 }; }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z); this.floor = y; this.yaw = this.prevYaw = yaw; this.vel.set(0, 0, 0); this.prevVel.set(0, 0, 0);
    for (const s of ['L', 'R']) { const f = this.feet[s]; this.neutral(f, f.g); f.yaw = yaw + f.m * this.style.toeOut * DEG; f.air = false; f.pitch = 0; f.h = 0; }
  }
  fwd(out, yaw = this.yaw) { return out.set(Math.sin(yaw), 0, Math.cos(yaw)); }
  left(out, yaw = this.yaw) { return out.set(Math.cos(yaw), 0, -Math.sin(yaw)); }
  neutral(f, out) {
    const o = this.stand[f.m > 0 ? 'L' : 'R'], w = this.style.gap * (1 + this.crouch * 0.55), k = f.m * (w + o[0]), z = (f.m > 0 ? 0.035 : -0.035) * (1 + this.crouch * 3.2) + o[1];
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return out.set(this.pos.x + c * k + s * z, this.floor, this.pos.z - s * k + c * z);
  }
  strideLen(v) { return (0.55 + 0.6 * v) * this.style.stride * (1 - 0.16 * this.crouch); }

  update(dt) {
    if (dt <= 0) return;
    const S = this.style, B = this.b;
    this.t += dt; this.steps.length = 0;
    const t = this.t, sd = this.seed * 13.7;
    this.crouch = damp(this.crouch, this.crouchT, 7, dt);
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const vf = this.vel.x * sy + this.vel.z * cy, vl = this.vel.x * cy - this.vel.z * sy; // forward / left speed
    const run = smooth(1.9, 3.0, speed), v01 = sat(speed / 1.4), fk = speed > 0.05 ? vf / speed : 1;
    // inertia
    const ax = (this.vel.x - this.prevVel.x) / dt, az = (this.vel.z - this.prevVel.z) / dt;
    this.prevVel.copy(this.vel);
    const af = clamp(ax * sy + az * cy, -14, 14), al = clamp(ax * cy - az * sy, -14, 14);
    this.yawRate = damp(this.yawRate, wrap(this.yaw - this.prevYaw) / dt, 14, dt); this.prevYaw = this.yaw;
    const turn = clamp(this.yawRate, -6, 6);
    const leanF = this.leanF.step(af * 1.5 + run * 7 * fk + v01 * 2.2 * fk, dt), leanS = this.leanS.step(-al * 1.1 - turn * speed * 0.9, dt);
    this.chestX.step(-af * 0.55, dt); this.chestZ.step(al * 0.45, dt); this.headX.step(-af * 0.5, dt); this.headZ.step(al * 0.4, dt);
    this.twist.step(-turn * 5.5, dt);
    const dip = this.dip.step(-sat(Math.abs(af) / 14) * 0.035, dt);

    // ---- gait phase
    const L = this.strideLen(speed), T = clamp(L / Math.max(speed, 0.05), 0.5, 2.1);
    const duty = mixf(0.63, 0.37, run);
    const go = speed > 0.12;
    if (go && !this.moving) {
      // step off with the foot that is further behind the direction of travel
      const d = (f) => (f.g.x - this.pos.x) * this.vel.x + (f.g.z - this.pos.z) * this.vel.z;
      this.phase = d(this.feet.L) < d(this.feet.R) ? duty : (duty + 0.5) % 1;
      this.moving = 1;
    } else if (!go && this.moving && !this.feet.L.air && !this.feet.R.air) this.moving = 0;
    if (go) this.phase = (this.phase + dt / T) % 1;
    const p = this.phase;
    this.amp = damp(this.amp ?? 0, go ? 1 : 0, 8, dt);
    const A = this.amp;

    // ---- feet
    const strike = mixf(-19, -5, run) * v01 * Math.max(0, fk) * (1 - S.drag * 0.8) + 14 * Math.max(0, -fk) * v01;
    const push = mixf(44, 58, run) * v01 * Math.max(0.15, fk) * (1 - S.drag * 0.45);
    for (const s of ['L', 'R']) {
      const f = this.feet[s], pf = (p + (s === 'R' ? 0.5 : 0)) % 1;
      f.age += dt;
      const lame = S.drag && s === 'R' ? S.drag : 0;
      if (go) {
        if (f.solo) f.solo = false;
        if (pf >= duty) {
          const u = (pf - duty) / (1 - duty);
          if (!f.air) { f.air = true; f.from.copy(f.g); f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.u0 = u; }
          f.u = Math.max(u, f.u0 ?? 0);
          const k = f.u0 < 0.98 ? sat((u - f.u0) / (1 - f.u0)) : 1;
          const rem = (1 - u) * (1 - duty) * T, ahead = rem + duty * T * 0.5;
          const w = mixf(S.gap * 0.86, 0.045, run) + this.crouch * 0.05;
          f.to.set(this.pos.x + this.vel.x * ahead + cy * w * f.m, this.floor, this.pos.z + this.vel.z * ahead - sy * w * f.m);
          const e = k * k * (3 - 2 * k), ee = mixf(e, k, 0.25);
          f.g.lerpVectors(f.from, f.to, ee);
          f.yaw = f.fromYaw + wrap(this.yaw + f.m * (S.toeOut + lame * 16) * DEG - f.fromYaw) * e;
          f.pitch = k < 0.55 ? mixf(f.fromPitch, 6, smooth(0, 0.55, k)) : mixf(6, strike, smooth(0.55, 1, k));
          f.h = Math.sin(Math.PI * Math.pow(k, 0.72)) * (0.035 + 0.032 * speed + run * 0.1) * S.lift * (1 - lame * 0.75);
        } else {
          if (f.air) this.land(s, f, speed);
          const st = pf / duty;
          const heel = st < 0.14 ? strike * (1 - smooth(0, 0.14, st)) : 0;
          const toe = push * Math.pow(smooth(0.55, 1.0, st), 1.35) * (1 - lame * 0.5);
          const want = heel + toe;
          f.pitch = f.age < 0.1 ? mixf(f.pitch, want, 0.6) : want;
          f.h = 0;
        }
      } else {
        // standing: finish the swing, then take small corrective steps
        const other = this.feet[s === 'L' ? 'R' : 'L'];
        this.neutral(f, v1);
        const err = Math.hypot(f.g.x - v1.x, f.g.z - v1.z), ye = Math.abs(wrap(this.yaw + f.m * S.toeOut * DEG - f.yaw));
        if (f.air && !f.solo) { f.solo = true; f.from.copy(f.g); f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.u = 0; f.dur = 0.2; f.h0 = f.h; }
        else if (!f.air && !other.air && f.age > 0.12 && (err > 0.1 || ye > 0.5)) { f.air = f.solo = true; f.from.copy(f.g); f.fromYaw = f.yaw; f.fromPitch = 0; f.u = 0; f.dur = 0.26 + Math.min(0.16, err * 0.3); f.h0 = 0; }
        if (f.air) {
          f.u += dt / f.dur;
          const k = sat(f.u), e = k * k * (3 - 2 * k);
          f.g.lerpVectors(f.from, v1, e); f.yaw = f.fromYaw + wrap(this.yaw + f.m * S.toeOut * DEG - f.fromYaw) * e;
          f.pitch = f.fromPitch * (1 - e) + Math.sin(k * Math.PI) * 14 * (f.h0 ? 0 : 1);
          f.h = (f.h0 || 0) * (1 - e) + Math.sin(k * Math.PI) * 0.045;
          if (k >= 1) this.land(s, f, 0.5);
        } else { f.pitch = damp(f.pitch, 0, 14, dt); f.h = 0; }
      }
      this.solveAnkle(f);
    }

    // ---- pelvis
    const c1 = Math.cos(TAU * p), breath = Math.sin(t * mixf(1.5, 4.4, this.effort) + sd), bA = mixf(0.6, 2.2, this.effort);
    const idle = 1 - A;
    const jerk = S.jerk ? noise2(t * 1.7 + sd, 3.1) * S.jerk : 0, jerk2 = S.jerk ? noise2(t * 2.6 + sd, 9.7) * S.jerk : 0;
    const bobW = -Math.cos(2 * TAU * p) * 0.019 * v01, bobR = -Math.cos(2 * TAU * (p - duty * 0.5)) * 0.034;
    const sway = (Math.cos(TAU * (p - 0.3)) * 0.021 * v01 * (1 - run * 0.6) * A + noise2(t * 0.23 + sd, 0.5) * 0.02 * idle) * S.sway;
    let hy = this.P.hipY - 0.014 - run * 0.045 - this.crouch * 0.3 + (mixf(bobW, bobR, run) * A) * S.bounce + dip + breath * 0.0016 * bA + this.hipOff.y - S.hunch * 0.0016;
    const hx = sway + this.hipOff.x, hz = leanF * 0.0022 + this.hipOff.z - this.crouch * 0.05;
    const px = this.pos.x + cy * hx + sy * hz, pz = this.pos.z - sy * hx + cy * hz;
    // the legs decide how high the pelvis can be
    const reach = (this.P.thigh + this.P.shin) * 0.992;
    for (const s of ['L', 'R']) {
      const f = this.feet[s], jx = px + cy * f.m * this.P.hipX, jz = pz - sy * f.m * this.P.hipX;
      const h2 = (f.ankle.x - jx) ** 2 + (f.ankle.z - jz) ** 2;
      const top = f.ankle.y - this.floor + Math.sqrt(Math.max(0.02, reach * reach - h2)) + 0.02;
      if (top < hy) hy = mixf(hy, top, f.air ? 0.6 : 1);
    }
    this.hipY = this.first ? hy : damp(this.hipY, hy, 26, dt); this.first = false;
    B.root.position.set(px, this.floor, pz);
    qdeg(0, 0, 0, B.root.quaternion).setFromAxisAngle(UP, this.yaw);
    const add = (n) => this.add[n] || Z3;
    const rot = (n, x, y, z) => { const a = add(n); qdeg(x + a[0], y + a[1], z + a[2], B[n].quaternion); };
    const pyaw = (-5.2 * c1 * v01 * fk * A) * (1 + run * 0.7), list = Math.cos(TAU * (p - 0.2)) * 3.6 * v01 * A * (1 - run * 0.3);
    const cr = this.crouch, hun = S.hunch + jerk * 6;
    B.hips.position.set(0, this.hipY, 0);
    rot('hips', 2.5 * A + leanF * 0.42 + cr * 17 + hun * 0.2, pyaw, list + leanS * 0.35 + noise2(t * 0.2 + sd, 7) * 1.2 * idle);
    // spine counter-rotates the pelvis; the chest carries breathing and inertia
    const cyaw = -pyaw * 2.0 + this.twist.x * 0.5;
    rot('sp1', leanF * 0.18 + cr * 7 + hun * 0.25 + this.chestX.x * 0.3, cyaw * 0.3, -list * 0.45 + leanS * 0.2 + this.chestZ.x * 0.3);
    rot('sp2', leanF * 0.16 + cr * 6 + hun * 0.3 - breath * 0.5 * bA + this.chestX.x * 0.4, cyaw * 0.35, -list * 0.4 + leanS * 0.2 + this.chestZ.x * 0.4);

    // ---- look: spread over chest, neck and head
    const ly = this.lookS[0].step(clamp(this.look.yaw, -1.35, 1.35) * this.look.w, dt) / DEG, lp = this.lookS[1].step(clamp(this.look.pitch, -0.9, 0.8) * this.look.w, dt) / DEG;
    rot('chest', leanF * 0.08 + cr * 2 + hun * 0.35 - breath * 0.9 * bA + this.chestX.x * 0.3 + lp * 0.12, cyaw * 0.35 + ly * 0.2, -list * 0.15 + leanS * 0.15 + this.chestZ.x * 0.3);
    const carry = (2.5 * A + leanF * 0.84 + cr * 32 + hun * 0.55) * 0.88;   // keep the gaze level
    const hyw = -(pyaw + cyaw) * 0.9;
    rot('neck', -carry * 0.5 + lp * 0.38 + breath * 0.5 * bA + jerk2 * 5, ly * 0.34 + hyw * 0.4, -leanS * 0.3 + this.headZ.x * 0.5 + jerk * 7);
    rot('head', -carry * 0.5 + lp * 0.5 + this.headX.x + S.hunch * 0.15 + noise2(t * 0.35 + sd, 2) * 1.3, ly * 0.46 + hyw * 0.6 + noise2(t * 0.27 + sd, 5) * 2 * idle, -leanS * 0.35 + this.headZ.x + jerk2 * 9);
    rot('jaw', this.jaw * 16 - (this.shut || 0), 0, 0);

    // ---- arms
    const swing = mixf(24, 38, run) * v01 * S.arms * A, lag = this.armLag.step(-af * 0.8, dt);
    for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, cc = Math.cos(TAU * (p - 0.045) + (m > 0 ? 0 : Math.PI)) * fk;
      const el = mixf(S.elbow + 9 * A + Math.max(0, -cc) * 16 * v01, 82 + Math.max(0, -cc) * 14 - Math.max(0, cc) * 12, run * Math.max(0, fk) * S.arms) + cr * 26;
      const c0 = add('clav' + s), u0 = add('uarm' + s), f0 = add('farm' + s), h0 = add('hand' + s);
      qdeg(c0[0], c0[1] + m * cc * -2.5 * A, c0[2] + m * (breath * 0.7 * bA + 1.5 * run - (S.skull ? 7 : 0)), B['clav' + s].quaternion);
      const nx = S.jerk ? noise2(t * 1.1 + sd, m * 4) * 9 * S.jerk : noise2(t * 0.3 + sd, m * 4) * 1.4;
      qdeg(2.5 * A - 1 + cc * swing + lag - cr * 22 - run * 4 + nx - S.hunch * 0.7 + u0[0], m * (4 + run * 10) + u0[1], m * (S.armOut + 2.2 * v01 + cr * 7 + this.armLag.v * 0.0) - leanS * 0.35 + u0[2], B['uarm' + s].quaternion);
      qdeg(-el + f0[0] + nx * 0.7, m * 6 + f0[1], f0[2], B['farm' + s].quaternion);
      qdeg(0, m * -8, 0, B['ftw' + s].quaternion);
      qdeg(-4 + h0[0], m * -14 + h0[1], m * -4 + h0[2], B['hand' + s].quaternion);
      this.fingers(s, m, this.hand[s].grip + noise2(t * 0.5 + sd, m * 8) * 0.05, this.hand[s].pinch || 0);
    }
    B.root.updateMatrixWorld(true);

    // ---- legs
    for (const s of ['L', 'R']) {
      const f = this.feet[s];
      const ky = mixf(this.yaw, f.yaw, 0.55) + f.m * (0.05 + cr * 0.28);
      v2.set(Math.sin(ky), 0.12, Math.cos(ky));
      twoBone(B['thigh' + s], B['shin' + s], B['foot' + s], f.ankle, v2, true);
      q1.setFromAxisAngle(UP, f.yaw).multiply(q2.setFromAxisAngle(RIGHT, f.pitch * DEG));
      setWorldQuat(B['foot' + s], q1);
      qdeg(f.air ? -Math.max(0, f.pitch) * 0.25 : -clamp(f.pitch, 0, 48) * 0.92, 0, 0, B['toe' + s].quaternion);
    }
    // ---- hands on things
    for (const s of ['L', 'R']) this.solveHand(s);
    B.root.updateMatrixWorld(true);
  }
  land(s, f, speed) {
    f.air = false; f.solo = false; f.h = 0; f.age = 0;
    this.steps.push({ side: s, pos: f.g.clone(), speed });
    this.dip.v -= 0.12 + speed * 0.05;
  }
  solveAnkle(f) {
    const a = this.P.ankle, k = f.pitch * DEG, c = Math.cos(k), s = Math.sin(k);
    let y, z;
    if (k >= 0) { const by = a - 0.018, bz = -this.P.foot; y = 0.018 + by * c - bz * s; z = this.P.foot + by * s + bz * c; } else { const hz = 0.06; y = a * c - hz * s; z = -hz + a * s + hz * c; }
    f.ankle.set(f.g.x + Math.sin(f.yaw) * z, this.floor + y + f.h, f.g.z + Math.cos(f.yaw) * z);
  }
  // g: how far the hand is closed. p: thumb and forefinger meet on something small
  fingers(s, m, g, p = 0) {
    const B = this.b; g = sat(g);
    for (let i = 1; i <= 4; i++) {
      const k = 0.86 + i * 0.05;
      qdeg(0, 0, m * -mixf((8 + g * 78) * k, PINCH[i - 1][0], p), B[`f${i}a${s}`].quaternion);
      qdeg(0, 0, m * -mixf((12 + g * 92) * k, PINCH[i - 1][1], p), B[`f${i}b${s}`].quaternion);
    }
    qdeg(mixf(-14 - g * 16, -11.4, p), m * mixf(-g * 34, -44.5, p), m * mixf(-10 - g * 24, -20.6, p), B['tha' + s].quaternion);
    qdeg(mixf(-6 - g * 12, -5.3, p), 0, m * mixf(-g * 38, -19.2, p), B['thb' + s].quaternion);
  }
  // hand.p is the palm contact point in world space, hand.q the world rotation of the hand
  solveHand(s) {
    const h = this.hand[s], B = this.b, m = s === 'L' ? 1 : -1;
    if (h.w <= 0.002) return;
    if (h.pole) v2.copy(h.pole); else this.left(v2).multiplyScalar(m * 0.55).addScaledVector(this.fwd(v3), -0.5).setY(-0.75);
    v1.copy(h.p);
    if (h.q) { v3.set(0, 0.075, 0).applyQuaternion(h.q); v1.add(v3); }
    twoBone(B['uarm' + s], B['farm' + s], B['hand' + s], v1, v2, false, h.w);
    if (h.q) { worldQuat(B['hand' + s], q2); q2.slerp(h.q, h.w); setWorldQuat(B['hand' + s], q2); }
  }
  boneWorld(n, out) { return out.setFromMatrixPosition(this.b[n].matrixWorld); }
}
const Z3 = [0, 0, 0], PINCH = [[79.7, 54.6], [70, 62], [58, 66], [50, 62]];
// where thumb and forefinger meet, from the palm point, in the hand's own axes
export const pinchAt = (s, out) => out.set(s === 'L' ? -0.057 : 0.057, -0.003, 0.033);
