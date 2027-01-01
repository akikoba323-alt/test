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
      let live = false; for (const g in this.plan) { const s = this.tone(g); k[g] = s < 0.004 ? 0 : 1 - Math.pow(1 - Math.min(0.985, s * 0.9), 1 / N); live ||= k[g] > 0; } dep.fill(0);
      const hold = this.clutch && this.t > 0.18 && this.t < 1.5 ? 0.02 * Math.min(1, (this.t - 0.18) * 4) : 0;
      for (let it = 0; it < N; it++) {
        if (live) this.solve(this.fm, 2, k); if (hold) this.draw(I['hand' + this.clutch.s] * 3, I.chest * 3, this.clutch.d, hold); this.solve(this.fr, 0); this.solve(this.fn, 1); this.knees();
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
  // knees stay in front of the hip-ankle line. Both ends of the leg give way to the joint, so the body gains nothing from it
  knees() {
    const P = this.P, tl = 3, tr = 6, nk = I.neck * 3; let xx = P[tl] - P[tr], xy = P[tl + 1] - P[tr + 1], xz = P[tl + 2] - P[tr + 2]; const ux = P[nk] - P[0], uy = P[nk + 1] - P[1], uz = P[nk + 2] - P[2]; let fx = xy * uz - xz * uy, fy = xz * ux - xx * uz, fz = xx * uy - xy * ux; const l = Math.hypot(fx, fy, fz) + 1e-9; fx /= l; fy /= l; fz /= l;
    for (const [i, j, k] of LEG) { const d = (P[j] - (P[i] + P[k]) / 2) * fx + (P[j + 1] - (P[i + 1] + P[k + 1]) / 2) * fy + (P[j + 2] - (P[i + 2] + P[k + 2]) / 2) * fz; if (d >= 0.015) continue; const wi = this.w[i / 3], wj = this.w[j / 3], wk = this.w[k / 3], e = (0.015 - d) * 0.4 / (wj + (wi + wk) * 0.25), a1 = e * wj, a2 = -e * wi * 0.5, a3 = -e * wk * 0.5; P[j] += fx * a1; P[j + 1] += fy * a1; P[j + 2] += fz * a1; P[i] += fx * a2; P[i + 1] += fy * a2; P[i + 2] += fz * a2; P[k] += fx * a3; P[k + 1] += fy * a3; P[k + 2] += fz * a3; }
  }
  // after the fall: single, uneven jerks in one limb or another, fewer and fewer
  twitch(h) { const E = this.jerk; if (!E.on) return; E.left -= h; if (E.left <= 0 || this.t < E.next) return; const n = ['handL', 'handR', 'footL', 'footR', 'headTop', 'farmL', 'farmR'][(this.R() * 7) | 0], s = (0.3 + 0.9 * this.R()) * E.on; this.push(n, b.set(this.R() - 0.5, 0.2 + this.R() * 0.6, this.R() - 0.5).normalize().multiplyScalar(s)); E.next = this.t + 0.12 - Math.log(1 - this.R()) * (0.5 + 1.1 * Math.max(0, 1 - E.left / 8)); }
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
    for (const s of ['L', 'R']) {
      const limb = (bone, from, to, side) => { const d = P(to).clone().sub(P(from)).multiplyScalar(-1); this.axis(B[bone + s], bone + s, d, side); };
      limb('thigh', 'thigh' + s, 'shin' + s, hx); limb('shin', 'shin' + s, 'foot' + s, hx);
      // the foot hangs; standing on it, it lies flat. A hand that carries weight is spread on the ground
      const sh = P('shin' + s), ft = P('foot' + s), el = P('farm' + s), hn = P('hand' + s); worldQuat(B['shin' + s], q); q.multiply(q1.setFromAxisAngle(a.set(1, 0, 0), 0.45));
      { const k = this.alive * smooth(0.5, 0.8, (sh.y - ft.y) / (sh.distanceTo(ft) + 1e-6)) * smooth(0.22, 0.13, ft.y - this.floorAt(ft.x, ft.y, ft.z)); if (k > 0) { a.subVectors(sh, ft).setY(0).addScaledVector(c.crossVectors(hx, UP).normalize(), 0.3); q.slerp(q2.setFromAxisAngle(UP, Math.atan2(a.x, a.z)), k); } } this.put(B['foot' + s], 'foot' + s, q);
      limb('uarm', 'uarm' + s, 'farm' + s, sx); limb('farm', 'farm' + s, 'hand' + s, sx); worldQuat(B['farm' + s], q); q.multiply(q1.setFromAxisAngle(a.set(1, 0, 0), -0.2));
      { const k = this.alive * smooth(0.25, 0.6, (el.y - hn.y) / (el.distanceTo(hn) + 1e-6)) * smooth(0.16, 0.08, hn.y - this.floorAt(hn.x, hn.y, hn.z)); if (k > 0) { a.subVectors(hn, el).setY(0).addScaledVector(c.crossVectors(sx, UP), 0.25).normalize().multiplyScalar(-1); z.crossVectors(x.copy(UP).multiplyScalar(s === 'L' ? 1 : -1), a).normalize(); m.makeBasis(x, a, z); q.slerp(q2.setFromRotationMatrix(m), k); } } this.put(B['hand' + s], 'hand' + s, q);
    }
  }
}
