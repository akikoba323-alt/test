// A body that lets go. Verlet points for the joints of somebody of 75 kg, taken over from a Body in the middle of what it was
// doing, with the speed every limb really had. It is not string from the first moment: the strength goes out of it part
// by part, in an order that depends on what was hit, and after the fall single limbs still jerk.
import * as THREE from 'three';
import { setWorldQuat, worldQuat, smooth, clamp, wrap } from './ik.js';

export const J = ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'chest', 'neck', 'uarmL', 'uarmR', 'farmL', 'farmR', 'handL', 'handR', 'headTop'];
export const I = Object.fromEntries(J.map((n, i) => [n, i]));
// kilograms at each joint for a 75 kg body (segment shares after Dempster/Winter, split between the segment's two ends)
const KG = { hips: 12, thighL: 7, thighR: 7, shinL: 5.3, shinR: 5.3, footL: 2.8, footR: 2.8, chest: 13, neck: 7.5, uarmL: 2.6, uarmR: 2.6, farmL: 1.7, farmR: 1.7, handL: 1.1, handR: 1.1, headTop: 3.5 };
const LEG = [[I.thighL * 3, I.shinL * 3, I.footL * 3], [I.thighR * 3, I.shinR * 3, I.footR * 3]];
const DEG = Math.PI / 180, LEGTURN = [-45 * DEG, 52 * DEG], LEGTURN_R = [-52 * DEG, 45 * DEG], ARMTURN = [-112 * DEG, 82 * DEG], ARMTURN_R = [-82 * DEG, 112 * DEG];
const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), x = V(), y = V(), z = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), W = { x: 0, z: 0 };
const headTop = (B, out) => out.set(0, 0.17, 0.01).applyMatrix4(B.head.matrixWorld);
// call once a frame while the body is alive (16 matrix reads): gives the fall the speed every limb really had
export function track(body) { const T = body.trk ||= { p: J.map(V), o: J.map(V), n: 0 }; [T.p, T.o] = [T.o, T.p]; J.forEach((n, i) => n === 'headTop' ? headTop(body.b, T.p[i]) : T.p[i].setFromMatrixPosition(body.b[n].matrixWorld)); T.n++; }
// how each way of going down lets go: [seconds until the tone starts to go, seconds it takes to halve, what is left]
export const FALL = {
  cut:   { legL: [0, 0.03, 0], legR: [0.02, 0.03, 0], back: [0.02, 0.07, 0.04], neck: [0, 0.03, 0.01], arm: [0, 0.05, 0] },          // brain or upper cord: strings cut, down on the spot
  sag:   { legL: [0.05, 0.12, 0], legR: [0.28, 0.16, 0], back: [0.25, 0.30, 0.06], neck: [0.15, 0.20, 0.03], arm: [0.5, 0.3, 0] },   // trunk: one knee goes, then the other, the back last
  leg:   { legL: [0, 0.02, 0], legR: [0.45, 0.25, 0], back: [0.6, 0.6, 0.15], neck: [0.8, 0.5, 0.1], arm: [1.2, 0.5, 0.02] },        // thigh or pelvis: that side is gone at once, the arms still work
  drop:  { legL: [0, 0.2, 0.05], legR: [0, 0.25, 0.05], back: [0, 0.3, 0.12], neck: [0, 0.3, 0.06], arm: [0.2, 0.4, 0.03] },          // thrown or falling from a height, still alive
};
const HINGE = [[...LEG[0], 1, LEGTURN], [...LEG[1], 1, LEGTURN_R], [I.uarmL * 3, I.farmL * 3, I.handL * 3, -1, ARMTURN], [I.uarmR * 3, I.farmR * 3, I.handR * 3, -1, ARMTURN_R]], WAIST = ['thighL', 'thighR', 'uarmL', 'uarmR', 'neck'].map((n) => I[n] * 3), SOFT = 0.85, F9 = new Float64Array(9), A3 = new Float64Array(3);
export class Ragdoll {
  constructor(body, prev, dt, floorAt, o = {}) {
    this.b = body; this.floorAt = floorAt || (() => 0); this.wall = o.wall || null; this.gaze = null; this.alive = 0; this.t = 0; this.still = 0; this.asleep = false; this.R = o.rand || Math.random; this.acc = 0;
    const B = body.b; this.p = J.map((n) => (n === 'headTop' ? headTop(B, V()) : V().setFromMatrixPosition(B[n].matrixWorld)));
    const T = body.trk, h = 1 / 120, far = T && T.n > 1 && T.p[0].distanceTo(this.p[0]) < 0.2;
    this.o = this.p.map((v, i) => { const s = V(); if (far) { s.copy(T.p[i]).sub(T.o[i]).divideScalar(dt); if (s.distanceTo(body.vel) > 7) s.copy(body.vel); } else s.copy(body.vel); return v.clone().addScaledVector(s, -h); });
    this.r = J.map((n) => (/hips/.test(n) ? 0.11 : /chest/.test(n) ? 0.12 : /thigh/.test(n) ? 0.09 : /head/.test(n) ? 0.085 : /neck|uarm/.test(n) ? 0.085 : 0.05)); this.w = J.map((n) => 1 / KG[n]);
    const D = (p, r) => this.p[I[p]].distanceTo(this.p[I[r]]), rod = (p, r, g, s, d) => [I[p], I[r], d ?? D(p, r), g, s];
    this.rods = [['hips', 'thighL'], ['hips', 'thighR'], ['thighL', 'thighR'], ['hips', 'chest'], ['chest', 'neck'], ['chest', 'uarmL'], ['chest', 'uarmR'], ['neck', 'uarmL'], ['neck', 'uarmR'], ['uarmL', 'uarmR'], ['neck', 'headTop'], ['thighL', 'shinL'], ['thighR', 'shinR'], ['shinL', 'footL'], ['shinR', 'footR'], ['uarmL', 'farmL'], ['uarmR', 'farmR'], ['farmL', 'handL'], ['farmR', 'handR']].map(([p, r]) => rod(p, r));
    // muscles: distances across a joint that are held as long as there is tone in that part
    this.mus = [['thighL', 'footL', 'legL', 1], ['thighR', 'footR', 'legR', 1], ['shinL', 'chest', 'legL', 0.5], ['shinR', 'chest', 'legR', 0.5], ['thighL', 'uarmL', 'back', 1], ['thighR', 'uarmR', 'back', 1], ['thighL', 'uarmR', 'back', 1], ['thighR', 'uarmL', 'back', 1], ['hips', 'neck', 'back', 1], ['chest', 'headTop', 'neck', 1], ['uarmL', 'headTop', 'neck', 0.6], ['uarmR', 'headTop', 'neck', 0.6], ['uarmL', 'handL', 'arm', 0.5], ['uarmR', 'handR', 'arm', 0.5], ['farmL', 'chest', 'arm', 0.3], ['farmR', 'chest', 'arm', 0.3]].map(([p, r, g, s]) => rod(p, r, g, s));
    this.min = [['thighL', 'footL', 0.36], ['thighR', 'footR', 0.36], ['uarmL', 'handL', 0.18], ['uarmR', 'handR', 0.18], ['chest', 'headTop', 0.34], ['shinL', 'shinR', 0.11], ['footL', 'footR', 0.09], ['headTop', 'hips', 0.50], ['shinL', 'chest', 0.34], ['shinR', 'chest', 0.34], ['headTop', 'uarmL', 0.17], ['headTop', 'uarmR', 0.17], ['handL', 'chest', 0.12], ['handR', 'chest', 0.12], ['hips', 'neck', 0.30]].map(([p, r, d]) => [I[p], I[r], Math.min(d, D(p, r))]);
    this.side = o.side; this.fallAs(o.mode || 'sag'); this.pace = 0.75 + this.R() * 0.6;   // nobody lets go in the same time
    this.clutch = o.clutch ? { s: o.clutch, d: 0.16 } : null; this.jerk = { on: o.twitch ?? 1, next: 0.6 + this.R(), left: 7 + 8 * this.R() };
    // what the bones show minus what the particles say, let go of in the first quarter of a second
    this.q0 = {}; const keep = Object.fromEntries(Object.entries(B).map(([n, e]) => [n, worldQuat(e, new THREE.Quaternion())])); this.apply(); for (const n in keep) if (!/^f\d|^th[ab]|root|jaw/.test(n)) this.q0[n] = keep[n].multiply(worldQuat(B[n], q1).invert()); this.mix = 1; this.apply(); this.load();
  }
  fallAs(mode) { const F = FALL[mode], flip = this.side === 'R'; this.plan = { legL: flip ? F.legR : F.legL, legR: flip ? F.legL : F.legR, back: F.back, neck: F.neck, arm: F.arm }; }
  tone(g) { const [t0, half, left] = this.plan[g], t = this.t * 1 / this.pace; return t < t0 ? 1 : left + (1 - left) * Math.pow(0.5, (t - t0) / Math.max(half, 1e-3)); }
  // newton seconds into one joint. A rifle round is about 3.5 to 4, a heavy machine gun round about 35 to 40 and most of it goes on through
  kick(n, v) { this.push(n, a.copy(v).multiplyScalar(this.w[I[n]])); }
  // metres a second
  push(n, v) { const i = I[n] * 3, O = this.O; O[i] -= v.x / 120; O[i + 1] -= v.y / 120; O[i + 2] -= v.z / 120; }
  load() { const P = this.P = new Float64Array(48), O = this.O = new Float64Array(48); this.p.forEach((p, i) => p.toArray(P, i * 3)); this.o.forEach((p, i) => p.toArray(O, i * 3)); const flat = (L) => { const A = new Int16Array(L.length * 2), D = new Float64Array(L.length * 3); L.forEach(([i, j, d, g, s], n) => { A[n * 2] = i * 3; A[n * 2 + 1] = j * 3; D[n * 3] = d; D[n * 3 + 1] = this.w[i] / (this.w[i] + this.w[j]); D[n * 3 + 2] = s ?? 1; }); return { A, D, n: L.length, g: L.map((e) => e[3]) }; }; this.fr = flat(this.rods); this.fm = flat(this.mus); this.fn = flat(this.min); this.dep = new Float64Array(16); this.kk = {}; }
  // kind 0: rods, 1: only when too close, 2: muscles (k per part)
  solve(F, kind, k) { const P = this.P, { A, D, n, g } = F; for (let e = 0; e < n; e++) { let s = 1; if (kind === 2) { s = k[g[e]] * D[e * 3 + 2]; if (s < 1e-3) continue; } const i = A[e * 2], j = A[e * 2 + 1], x0 = P[j] - P[i], y0 = P[j + 1] - P[i + 1], z0 = P[j + 2] - P[i + 2], l = Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0) + 1e-9, d = D[e * 3]; if (kind === 1 && l >= d) continue; const f = (l - d) / l * s, u = f * D[e * 3 + 1], v = f - u; P[i] += x0 * u; P[i + 1] += y0 * u; P[i + 2] += z0 * u; P[j] -= x0 * v; P[j + 1] -= y0 * v; P[j + 2] -= z0 * v; } }
  step(dt) {
    if (this.asleep) return; if (!this.P) this.load(); this.acc = Math.min(this.acc + dt, 0.05); const h = 1 / 120, N = this.N || 6, P = this.P, O = this.O, dep = this.dep, k = this.kk, r = this.r, FL = this.floorAt; let did = false, vmax = 0;
    while (this.acc >= h) {
      did = true; this.acc -= h; this.t += h; this.twitch(h);
      for (let i = 0; i < 48; i += 3) { let vx = P[i] - O[i], vy = P[i + 1] - O[i + 1], vz = P[i + 2] - O[i + 2]; { const l = Math.sqrt(vx * vx + vy * vy + vz * vz), e = l > 0.060 ? 0.060 / l : 0.998; vx *= e; vy *= e; vz *= e; } O[i] = P[i]; O[i + 1] = P[i + 1]; O[i + 2] = P[i + 2]; P[i] += vx; P[i + 1] += vy - 9.81 * h * h; P[i + 2] += vz; vmax = Math.max(vmax, (Math.abs(vx) + Math.abs(vy) + Math.abs(vz)) / h); }
      if (dep[0] + dep[I.chest] > 0) this.down = (this.down || 0) + h; const ends = (0.15) * smooth(0.15, 0.9, vmax) * (1 - smooth(0.8, 2.0, this.down || 0)) * (1 - smooth(2.0, 3.2, this.t));   // what lies still is left as it lies
      let live = false; for (const g in this.plan) { const s = this.tone(g); k[g] = s < 0.004 ? 0 : 1 - Math.pow(1 - Math.min(0.985, s * 0.9), 1 / N); live ||= k[g] > 0; } dep.fill(0);
      const hold = this.clutch && this.t > 0.18 && this.t < 1.5 ? 0.02 * Math.min(1, (this.t - 0.18) * 4) : 0;
      for (let it = 0; it < N; it++) {
        if (live) this.solve(this.fm, 2, k); if (hold) this.draw(I['hand' + this.clutch.s] * 3, I.chest * 3, this.clutch.d, hold); this.solve(this.fr, 0); this.solve(this.fn, 1); if (ends > 0) this.hinges(ends);
        for (let i = 0; i < 16; i++) { const o = i * 3, f = FL(P[o], P[o + 1], P[o + 2]) + r[i]; if (P[o + 1] < f) { dep[i] += f - P[o + 1]; P[o + 1] = f; } }
      }
      for (let i = 0; i < 16; i++) if (dep[i] > 0) { const o = i * 3, tx = P[o] - O[o], tz = P[o + 2] - O[o + 2], l = Math.hypot(tx, tz), f = l > 1e-7 ? Math.min(1, 0.75 * dep[i] / l) : 1; O[o] += tx * f; O[o + 2] += tz * f; if (O[o + 1] < P[o + 1]) O[o + 1] = P[o + 1] - (P[o + 1] - O[o + 1]) * 0.05; }   // friction: what the weight on it allows, no more; flesh does not bounce
    }
    if (!did) return; if (this.wall) this.walls(); for (let i = 0; i < 16; i++) this.p[i].fromArray(P, i * 3); if (vmax < 0.08 && this.t > 1 && !(this.jerk.on && this.jerk.left > 0)) { if ((this.still += dt) > 0.5) this.asleep = true; } else this.still = 0;
    this.mix = Math.max(0, this.mix - dt / 0.25); this.apply();
  }
  // out of rock, posts and steel, a little at a time so that nobody is thrown out of them. wall(p, r): moves {x, z}. Only ever towards
  // the middle of the body: one that lies half under the carrier stays there, and is not squeezed upright from both sides
  walls() { const P = this.P, O = this.O, mx = (P[0] + P[I.chest * 3]) / 2, mz = (P[2] + P[I.chest * 3 + 2]) / 2; for (let i = 0; i < 16; i++) { const o = i * 3; W.x = P[o]; W.z = P[o + 2]; this.wall(W, this.r[i] * 0.8); let x = W.x - P[o], z = W.z - P[o + 2]; const l = Math.hypot(x, z); if (l < 1e-5 || (P[o + 1] < 0.45 && x * (mx - P[o]) + z * (mz - P[o + 2]) < 0)) continue; const k = Math.min(1, 0.03 / l); x *= k; z *= k; P[o] += x; P[o + 2] += z; O[o] += x + (P[o] - O[o]) * 0.5; O[o + 2] += z + (P[o + 2] - O[o + 2]) * 0.5; } }
  // put every joint somewhere (48 numbers, world) going at v metres a second, turning about the middle at w radians a second round the axis ax
  set(T, v, ax, w) { const P = this.P, O = this.O; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < 48; i += 3) { cx += T[i] / 16; cy += T[i + 1] / 16; cz += T[i + 2] / 16; } for (let i = 0; i < 48; i += 3) { a.set(T[i] - cx, T[i + 1] - cy, T[i + 2] - cz); b.crossVectors(ax, a).multiplyScalar(w).add(v); P[i] = T[i]; P[i + 1] = T[i + 1]; P[i + 2] = T[i + 2]; O[i] = P[i] - b.x / 120; O[i + 1] = P[i + 1] - b.y / 120; O[i + 2] = P[i + 2] - b.z / 120; } for (let n = 0; n < 12; n++) { this.solve(this.fr, 0); this.solve(this.fn, 1); } { const { A, D, n } = this.fm; for (let e = 0; e < n; e++) { const i = A[e * 2], j = A[e * 2 + 1]; D[e * 3] = Math.hypot(P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]); } } for (let i = 0; i < 16; i++) this.p[i].fromArray(P, i * 3); this.mix = 0; this.apply(); }
  draw(i, j, d, k) { const P = this.P, x0 = P[j] - P[i], y0 = P[j + 1] - P[i + 1], z0 = P[j + 2] - P[i + 2], l = Math.hypot(x0, y0, z0) + 1e-9, f = (l - d) / l * k; P[i] += x0 * f; P[i + 1] += y0 * f; P[i + 2] += z0 * f; }
  // for one who gets up (rise.js): knees stay in front of the hip-ankle line. Both ends of the leg give way to the joint, so the body gains nothing from it
  knees() {
    const P = this.P, tl = 3, tr = 6, nk = I.neck * 3; let xx = P[tl] - P[tr], xy = P[tl + 1] - P[tr + 1], xz = P[tl + 2] - P[tr + 2]; const ux = P[nk] - P[0], uy = P[nk + 1] - P[1], uz = P[nk + 2] - P[2]; let fx = xy * uz - xz * uy, fy = xz * ux - xx * uz, fz = xx * uy - xy * ux; const l = Math.hypot(fx, fy, fz) + 1e-9; fx /= l; fy /= l; fz /= l;
    for (const [i, j, k] of LEG) { const d = (P[j] - (P[i] + P[k]) / 2) * fx + (P[j + 1] - (P[i + 1] + P[k + 1]) / 2) * fy + (P[j + 2] - (P[i + 2] + P[k + 2]) / 2) * fz; if (d >= 0.015) continue; const wi = this.w[i / 3], wj = this.w[j / 3], wk = this.w[k / 3], e = (0.015 - d) * 0.4 / (wj + (wi + wk) * 0.25), a1 = e * wj, a2 = -e * wi * 0.5, a3 = -e * wk * 0.5; P[j] += fx * a1; P[j + 1] += fy * a1; P[j + 2] += fz * a1; P[i] += fx * a2; P[i + 1] += fy * a2; P[i + 2] += fz * a2; P[k] += fx * a3; P[k + 1] += fy * a3; P[k + 2] += fz * a3; }
  }
  // knees and elbows are hinges on a bone that turns about itself only so far: a lower leg or a forearm that has come round further
  // than that is brought back, and the joint gives way to it
  frame(o, lo, hi, ra, rb) { const P = this.P; let yx = P[hi] - P[lo], yy = P[hi + 1] - P[lo + 1], yz = P[hi + 2] - P[lo + 2], l = Math.hypot(yx, yy, yz) + 1e-9; yx /= l; yy /= l; yz /= l; const ax = P[ra] - P[rb], ay = P[ra + 1] - P[rb + 1], az = P[ra + 2] - P[rb + 2]; let zx = ay * yz - az * yy, zy = az * yx - ax * yz, zz = ax * yy - ay * yx; l = Math.hypot(zx, zy, zz) + 1e-9; zx /= l; zy /= l; zz /= l; o[0] = yy * zz - yz * zy; o[1] = yz * zx - yx * zz; o[2] = yx * zy - yy * zx; o[3] = yx; o[4] = yy; o[5] = yz; o[6] = zx; o[7] = zy; o[8] = zz; }
  turned([i, j, k, sign, lim], F, give) {
    const P = this.P; let dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2]; const l = Math.hypot(dx, dy, dz) + 1e-9; dx /= l; dy /= l; dz /= l; const sx = P[k] - P[j], sy = P[k + 1] - P[j + 1], sz = P[k + 2] - P[j + 2], co = -(F[3] * dx + F[4] * dy + F[5] * dz); if (co < -0.94) return;   // the arm straight up: nothing to go by
    // the two axes across the upper bone, where it has only swung from hanging
    const cx = -(F[4] * dz - F[5] * dy), cy = -(F[5] * dx - F[3] * dz), cz = -(F[3] * dy - F[4] * dx), q0 = 1 / (1 + co), sw = (o) => { const x0 = F[o], y0 = F[o + 1], z0 = F[o + 2], ex = cy * z0 - cz * y0, ey = cz * x0 - cx * z0, ez = cx * y0 - cy * x0; A3[0] = x0 + ex + (cy * ez - cz * ey) * q0; A3[1] = y0 + ey + (cz * ex - cx * ez) * q0; A3[2] = z0 + ez + (cx * ey - cy * ex) * q0; };
    sw(0); const Xx = A3[0], Xy = A3[1], Xz = A3[2]; sw(6); const Zx = A3[0], Zy = A3[1], Zz = A3[2], u = sx * Xx + sy * Xy + sz * Xz, v = sx * Zx + sy * Zy + sz * Zz, h = Math.hypot(u, v); if (h < 0.03) return;
    const t = sign > 0 ? Math.atan2(-u, -v) : Math.atan2(u, v), lo = lim[0], hi = lim[1]; if (t >= lo && t <= hi) return; const c0 = Math.abs(wrap(t - lo)) < Math.abs(wrap(t - hi)) ? lo : hi, go = Math.max(0, Math.cos(t - c0)) * h * (sign > 0 ? -1 : 1), eu = (Math.sin(c0) * go - u) * give, ev = (Math.cos(c0) * go - v) * give, wj = this.w[j / 3], wk = this.w[k / 3], n = 1 / (wj + wk), mx = Xx * eu + Zx * ev, my = Xy * eu + Zy * ev, mz = Xz * eu + Zz * ev;
    this.pair(k, j, wk * n, wj * n, mx, my, mz);
  }
  // a joint at its end gives the limb hardly any speed of its own: else a body that lies folded up would never come to rest
  pair(i, j, wi, wj, x, y, z) { const P = this.P, O = this.O, l = Math.hypot(x, y, z) * Math.max(wi, wj), c = l > 0.004 ? 0.004 / l : 1; for (const [o, f] of [[i, wi * c], [j, -wj * c]]) { const g = f * SOFT; P[o] += x * f; P[o + 1] += y * f; P[o + 2] += z * f; O[o] += x * g; O[o + 1] += y * g; O[o + 2] += z * g; } }
  // the thigh in its socket: 35 degrees to the back, 128 to the front, 30 across the other leg, 50 outwards, and there it is at its end
  socket([i, j], F, side, give) {
    const P = this.P, x0 = P[j] - P[i], y0 = P[j + 1] - P[i + 1], z0 = P[j + 2] - P[i + 2], L = Math.hypot(x0, y0, z0) + 1e-9, out = (x0 * F[0] + y0 * F[1] + z0 * F[2]) * side, up = x0 * F[3] + y0 * F[4] + z0 * F[5], fw = x0 * F[6] + y0 * F[7] + z0 * F[8], t = Math.atan2(fw, -up), h = Math.hypot(up, fw); let eu = 0, ef = 0; const ex = (out < -0.50 * L ? -0.50 * L - out : out > 0.77 * L ? 0.77 * L - out : 0) * side;
    if (t < -0.61 || t > 2.24) { const c0 = Math.abs(wrap(t + 0.61)) < Math.abs(wrap(t - 2.24)) ? -0.61 : 2.24, go = Math.max(0.3, Math.cos(t - c0)) * h; eu = -Math.cos(c0) * go - up; ef = Math.sin(c0) * go - fw; } if (!ex && !eu && !ef) return;
    const wi = this.w[i / 3], wj = this.w[j / 3], n = give / (wi + wj), mx = (F[0] * ex + F[3] * eu + F[6] * ef) * n, my = (F[1] * ex + F[4] * eu + F[7] * ef) * n, mz = (F[2] * ex + F[5] * eu + F[8] * ef) * n; this.pair(j, i, wj, wi, mx, my, mz);
  }
  // shoulders and hips turn against each other by 45 degrees and no more
  waist(give) {
    const P = this.P, [hl, hr, sl, sr, nk] = WAIST; let ux = P[nk] - P[0], uy = P[nk + 1] - P[1], uz = P[nk + 2] - P[2]; const l = Math.hypot(ux, uy, uz) + 1e-9; ux /= l; uy /= l; uz /= l; const flat = (i, j) => { const x = P[i] - P[j], y = P[i + 1] - P[j + 1], z = P[i + 2] - P[j + 2], d = x * ux + y * uy + z * uz; A3[0] = x - ux * d; A3[1] = y - uy * d; A3[2] = z - uz * d; };
    flat(hl, hr); const hx = A3[0], hy = A3[1], hz = A3[2], lh = Math.hypot(hx, hy, hz); flat(sl, sr); const sx = A3[0], sy = A3[1], sz = A3[2], ls = Math.hypot(sx, sy, sz); if (lh < 0.05 || ls < 0.05) return;
    const t = Math.atan2((hy * sz - hz * sy) * ux + (hz * sx - hx * sz) * uy + (hx * sy - hy * sx) * uz, hx * sx + hy * sy + hz * sz), e = Math.abs(t) - 0.78; if (e <= 0) return; const g = Math.min(e * give, 0.03) * Math.sign(t) * 0.5, turn = (i, j, x, y, z, k) => { const mx = (uy * z - uz * y) * k, my = (uz * x - ux * z) * k, mz = (ux * y - uy * x) * k; this.pair(i, j, 0.5, 0.5, mx, my, mz); };
    turn(sl, sr, sx, sy, sz, -g); turn(hl, hr, hx, hy, hz, g);
  }
  hinges(give) { this.waist(give); this.frame(F9, 0, I.chest * 3, 3, 6); this.socket(LEG[0], F9, 1, give); this.socket(LEG[1], F9, -1, give); this.turned(HINGE[0], F9, give); this.turned(HINGE[1], F9, give); this.frame(F9, I.chest * 3, I.neck * 3, I.uarmL * 3, I.uarmR * 3); this.turned(HINGE[2], F9, give); this.turned(HINGE[3], F9, give); }
  // after the fall: single, uneven jerks in one limb or another, fewer and fewer
  twitch(h) { const E = this.jerk; if (!E.on) return; E.left -= h; if (E.left <= 0 || this.t < E.next) return; const n = ['handL', 'handR', 'footL', 'footR', 'headTop', 'farmL', 'farmR'][(this.R() * 7) | 0], s = (0.3 + 0.9 * this.R()) * E.on; this.push(n, b.set(this.R() - 0.5, 0.2 + this.R() * 0.6, this.R() - 0.5).normalize().multiplyScalar(s)); E.next = this.t + 0.12 - Math.log(1 - this.R()) * (0.5 + 1.1 * Math.max(0, 1 - E.left / 8)); }
  // the axis of a knee or an elbow, in the world. p0, p1, p2: the ends of the two bones. sign: which way it bends. lim: how far the upper
  // bone may be turned about itself, from where it is when it only swings. A nearly straight joint says nothing: then it stays as it was
  hinge(parent, n, p0, p1, p2, sign, lim, dt) {
    const S = (this.hg ||= {})[n], Yb = new THREE.Vector3().subVectors(p0, p1).normalize(), f = new THREE.Vector3().subVectors(p2, p1).normalize(), qp = worldQuat(parent, new THREE.Quaternion()), sw = new THREE.Quaternion().setFromUnitVectors(a.set(0, 1, 0).applyQuaternion(qp), Yb).multiply(qp), Xb = new THREE.Vector3(1, 0, 0).applyQuaternion(sw), Zb = new THREE.Vector3(0, 0, 1).applyQuaternion(sw);
    const at = (v) => Math.atan2(-v.dot(Zb), v.dot(Xb)), held = (t) => { if (t >= lim[0] && t <= lim[1]) return t; return Math.abs(wrap(t - lim[0])) < Math.abs(wrap(t - lim[1])) ? lim[0] : lim[1]; };
    const w = b.crossVectors(Yb, f).multiplyScalar(-sign), l = w.length(), bent = smooth(0.10, 0.36, l > 0 && f.dot(Yb) > 0 ? 1 : l), now = S ? at(S) : at(c.set(1, 0, 0).applyQuaternion(worldQuat(this.b.b[n], q2)));
    let t = held(now); if (bent > 0) { const k = S ? 1 - Math.exp(-dt * 22 * bent) : bent; t = held(now + wrap(held(at(w)) - now) * k); }
    if (S) { const n0 = at(S); t = n0 + clamp(wrap(t - n0), -13 * dt, 13 * dt); }
    const X = (this.hg[n] ||= new THREE.Vector3()).copy(Xb).multiplyScalar(Math.cos(t)).addScaledVector(Zb, -Math.sin(t)); return X.clone();
  }
  axis(bone, n, dirY, xAxis) { y.copy(dirY).normalize(); z.crossVectors(xAxis, y).normalize(); x.crossVectors(y, z); m.makeBasis(x, y, z); q.setFromRotationMatrix(m); this.put(bone, n, q); }
  // alive, and looking at something: neck and head turn to it as far as they go
  gazing(B) { const G = this.gaze, e = B.head.matrixWorld.elements; worldQuat(B.chest, q); c.set(0, 0, 1).applyQuaternion(q); a.set(G.p.x - e[12], G.p.y - e[13], G.p.z - e[14]); const y0 = Math.atan2(c.x, c.z), d = clamp(wrap(Math.atan2(a.x, a.z) - y0), -1.1, 1.1) * G.k, pi = clamp(Math.atan2(a.y, Math.hypot(a.x, a.z)) + 0.1, -0.4, 0.5); q2.setFromAxisAngle(UP, y0 + d).multiply(q1.setFromAxisAngle(a.set(1, 0, 0), -pi)); worldQuat(B.neck, q); setWorldQuat(B.neck, q.slerp(q2, 0.4 * G.k)); worldQuat(B.head, q); setWorldQuat(B.head, q.slerp(q2, 0.85 * G.k)); }
  put(bone, n, qq) { const o = this.q0[n], k = this.mix; if (o && k > 0) qq.premultiply(q1.identity().slerp(o, k * k * (3 - 2 * k))); setWorldQuat(bone, qq); }
  apply() {
    const B = this.b.b, P = (n) => this.p[I[n]], hx = V().copy(P('thighL')).sub(P('thighR')).normalize(), sx = V().copy(P('uarmL')).sub(P('uarmR')).normalize();
    B.root.position.set(0, 0, 0); B.root.quaternion.identity(); B.hips.position.copy(P('hips')); B.root.updateMatrixWorld(true);
    const up = P('chest').clone().sub(P('hips')), up2 = P('neck').clone().sub(P('chest'));
    this.axis(B.hips, 'hips', up, hx); this.axis(B.sp1, 'sp1', up.clone().lerp(up2, 0.3), hx.clone().lerp(sx, 0.33)); this.axis(B.sp2, 'sp2', up.clone().lerp(up2, 0.6), hx.clone().lerp(sx, 0.66)); this.axis(B.chest, 'chest', up2, sx);
    const hd = P('headTop').clone().sub(P('neck')); this.axis(B.neck, 'neck', up2.clone().lerp(hd, 0.6), sx); this.axis(B.head, 'head', hd, sx); if (this.gaze) this.gazing(B);
    const gone = Math.max(0, this.t - (this.tx ?? this.t)); this.tx = this.t;
    for (const s of ['L', 'R']) {
      const limb = (bone, from, to, side) => { const d = P(to).clone().sub(P(from)).multiplyScalar(-1); this.axis(B[bone + s], bone + s, d, side); }, lx = this.hinge(B.hips, 'thigh' + s, P('thigh' + s), P('shin' + s), P('foot' + s), 1, s === 'L' ? LEGTURN : LEGTURN_R, gone);
      limb('thigh', 'thigh' + s, 'shin' + s, lx); limb('shin', 'shin' + s, 'foot' + s, lx);
      // the foot hangs; standing on it, it lies flat. A hand that carries weight is spread on the ground
      const sh = P('shin' + s), ft = P('foot' + s), el = P('farm' + s), hn = P('hand' + s); worldQuat(B['shin' + s], q); q.multiply(q1.setFromAxisAngle(a.set(1, 0, 0), 0.45));
      { const k = this.alive * smooth(0.5, 0.8, (sh.y - ft.y) / (sh.distanceTo(ft) + 1e-6)) * smooth(0.22, 0.13, ft.y - this.floorAt(ft.x, ft.y, ft.z)); if (k > 0) { a.subVectors(sh, ft).setY(0).addScaledVector(c.crossVectors(hx, UP).normalize(), 0.3); q.slerp(q2.setFromAxisAngle(UP, Math.atan2(a.x, a.z)), k); } } this.put(B['foot' + s], 'foot' + s, q);
      const ax = this.hinge(B.chest, 'uarm' + s, P('uarm' + s), P('farm' + s), P('hand' + s), -1, s === 'L' ? ARMTURN : ARMTURN_R, gone); limb('uarm', 'uarm' + s, 'farm' + s, ax); limb('farm', 'farm' + s, 'hand' + s, ax); worldQuat(B['farm' + s], q); q.multiply(q1.setFromAxisAngle(a.set(1, 0, 0), -0.2));
      { const k = this.alive * smooth(0.25, 0.6, (el.y - hn.y) / (el.distanceTo(hn) + 1e-6)) * smooth(0.16, 0.08, hn.y - this.floorAt(hn.x, hn.y, hn.z)); if (k > 0) { a.subVectors(hn, el).setY(0).addScaledVector(c.crossVectors(sx, UP), 0.25).normalize().multiplyScalar(-1); z.crossVectors(x.copy(UP).multiplyScalar(s === 'L' ? 1 : -1), a).normalize(); m.makeBasis(x, a, z); q.slerp(q2.setFromRotationMatrix(m), k); } } this.put(B['hand' + s], 'hand' + s, q);
    }
  }
}
