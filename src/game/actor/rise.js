// Getting up off the floor. A few postures a body goes through on the way, as the places of its joints, hands and feet where
// they will carry the weight; between them the bones keep their lengths and the floor holds. At the end the walking body takes over.
import * as THREE from 'three';
import { I } from './ragdoll.js';
import { clamp, smooth, wrap, twoBone, worldQuat, setWorldQuat } from './ik.js';

const MIR = [0, 2, 1, 4, 3, 6, 5, 7, 8, 10, 9, 12, 11, 14, 13, 15], v = new THREE.Vector3();
// order: hips, thighs L R, knees L R, ankles L R, chest, neck, shoulders L R, elbows L R, wrists L R, top of the head. [left, up, forward]
const P = (...a) => a;
const FOURS = [P(0, 0.52, -0.02), P(0.09, 0.47, -0.03), P(-0.09, 0.47, -0.03), P(0.13, 0.07, 0.04), P(-0.12, 0.07, -0.08), P(0.15, 0.08, -0.40), P(-0.13, 0.08, -0.52), P(0, 0.60, 0.32), P(0, 0.64, 0.52), P(0.18, 0.60, 0.47), P(-0.18, 0.58, 0.47), P(0.23, 0.32, 0.46), P(-0.25, 0.30, 0.42), P(0.22, 0.07, 0.55), P(-0.23, 0.07, 0.46), P(0, 0.80, 0.66)];
// on one forearm, that shoulder low, a leg dragged after
const FOREARM = [P(0, 0.34, 0), P(0.09, 0.30, 0), P(-0.09, 0.36, 0), P(0.16, 0.08, 0.10), P(-0.18, 0.10, -0.32), P(0.18, 0.07, -0.34), P(-0.24, 0.07, -0.72), P(0.02, 0.38, 0.34), P(0.03, 0.46, 0.53), P(0.20, 0.40, 0.47), P(-0.15, 0.50, 0.48), P(0.26, 0.08, 0.50), P(-0.27, 0.26, 0.42), P(0.20, 0.06, 0.74), P(-0.26, 0.07, 0.60), P(0.01, 0.62, 0.66)];
// one foot under it, the other knee still down, a hand on the floor
const KNEEL = [P(0, 0.52, 0.04), P(0.09, 0.50, 0.05), P(-0.09, 0.50, 0.04), P(0.13, 0.07, 0.10), P(-0.15, 0.50, 0.44), P(0.14, 0.10, -0.33), P(-0.15, 0.09, 0.38), P(0.02, 0.78, 0.26), P(0.03, 0.92, 0.40), P(0.20, 0.84, 0.36), P(-0.14, 0.86, 0.38), P(0.28, 0.56, 0.44), P(-0.28, 0.62, 0.48), P(0.26, 0.32, 0.56), P(-0.20, 0.50, 0.62), P(0.02, 1.09, 0.50)];
// sitting up from the back, hands behind it
const SIT = [P(0, 0.12, 0), P(0.09, 0.11, 0.02), P(-0.09, 0.11, 0.02), P(0.17, 0.42, 0.30), P(-0.14, 0.30, 0.38), P(0.14, 0.08, 0.50), P(-0.18, 0.07, 0.72), P(0.02, 0.44, -0.06), P(0.03, 0.63, 0.02), P(0.20, 0.56, -0.02), P(-0.15, 0.58, 0.00), P(0.34, 0.34, -0.14), P(-0.32, 0.36, -0.08), P(0.32, 0.06, -0.16), P(-0.24, 0.20, 0.14), P(0.03, 0.82, 0.10)];
// low over its feet, both hands down in front: where most of them pass through
const SQUAT = [P(0, 0.44, 0.02), P(0.09, 0.41, 0.03), P(-0.09, 0.41, 0.03), P(0.19, 0.46, 0.42), P(-0.17, 0.40, 0.38), P(0.14, 0.08, 0.16), P(-0.14, 0.09, 0.06), P(0, 0.64, 0.26), P(0, 0.75, 0.42), P(0.18, 0.67, 0.38), P(-0.18, 0.69, 0.38), P(0.28, 0.38, 0.46), P(-0.27, 0.40, 0.44), P(0.21, 0.09, 0.58), P(-0.22, 0.14, 0.50), P(0, 0.90, 0.54)];
// ways up from lying on the front or the back: [posture, seconds it takes to get there, seconds it stays]. fast: one that hardly fell
const WAYS = {
  front: [[[FOURS, 0.62, 0.22], [KNEEL, 0.55, 0.10]], [[FOREARM, 0.70, 0.35], [FOURS, 0.55, 0.05], [KNEEL, 0.50, 0.05]], [[FOREARM, 0.55, 0.10], [SQUAT, 0.70, 0.08]]],
  back: [[[SIT, 0.60, 0.25], [SQUAT, 0.70, 0.05]], [[SIT, 0.75, 0.12], [KNEEL, 0.80, 0.10]]],
  fast: [[[FOURS, 0.34, 0.02], [SQUAT, 0.30, 0]], [[SQUAT, 0.50, 0]]],
};
// where the joints of a posture are, standing at x, z and facing yaw; lifted by up, and nodded forward by tip radians about the middle
export function posture(K, x, z, yaw, up = 0, tip = 0, flip = false) { const s = Math.sin(yaw), c = Math.cos(yaw), ct = Math.cos(tip), st = Math.sin(tip), o = new Float64Array(48); for (let i = 0; i < 16; i++) { let [l, h, f] = K[flip ? MIR[i] : i]; if (flip) l = -l; if (tip) { const y = h - 0.5; h = 0.5 + y * ct - f * st; f = f * ct + y * st; } o[i * 3] = x + c * l + s * f; o[i * 3 + 1] = h + up; o[i * 3 + 2] = z - s * l + c * f; } return o; }
export const CRAWL = FOURS;

export class Rise {
  // rag: the one it has been lying as. to: who it is after. pace: 1 an ordinary one, 0.7 somebody in a hurry
  constructor(rag, to, o = {}) {
    this.r = rag; rag.alive = 1; rag.jerk.on = 0; this.to = to; this.t = 0; this.pace = o.pace ?? 0.62 + 0.28 * Math.random(); const Q = rag.P, h = (n) => I[n] * 3, d = (n, m, k) => Q[h(n) + k] - Q[h(m) + k];
    // which way is its front: across the shoulders and along the back
    const lx = d('uarmL', 'uarmR', 0), ly = d('uarmL', 'uarmR', 1), lz = d('uarmL', 'uarmR', 2), ux = d('neck', 'hips', 0), uy = d('neck', 'hips', 1), uz = d('neck', 'hips', 2), ny = lz * ux - lx * uz, nl = Math.hypot(ly * uz - lz * uy, ny, lx * uy - ly * ux) + 1e-6, front = ny / nl < 0.25;
    const head = Math.atan2(ux, uz), yaw = front ? head : wrap(head + Math.PI), want = Math.atan2(to.x - Q[0], to.z - Q[2]); this.yaw = wrap(yaw + clamp(wrap(want - yaw), -0.5, 0.5)); const W = o.fast ? WAYS.fast : WAYS[front ? 'front' : 'back'], L = this.way = W[(o.way ?? Math.floor(Math.random() * W.length)) % W.length], flip = Math.random() < 0.5;
    // every posture a little further on and a little more turned towards what it wants
    let x = Q[0], z = Q[2]; this.keys = L.map(([K, a, b], i) => { const e = (i + 1) / L.length, y = wrap(yaw + wrap(this.yaw - yaw) * e + clamp(wrap(want - this.yaw), -0.6, 0.6) * e * 0.5), f = i ? 0.10 : 0; x += Math.sin(y) * f; z += Math.cos(y) * f; this.end = y; return { T: posture(K, x, z, y, 0, 0, flip), a: a * this.pace * (0.85 + 0.3 * Math.random()), b: b * this.pace * (0.4 + 1.3 * Math.random()) }; });
    this.from = Float64Array.from(Q); this.k = 0; this.u = 0; this.late = Float64Array.from({ length: 16 }, (_, i) => (i === I.headTop ? 0 : i === I.neck || i === I.chest ? 0.05 : /* limbs that are about to carry it go first */ i >= 11 ? 0.04 : i >= 3 && i <= 6 ? 0.12 : 0.18)); this.slip = front && !o.fast && Math.random() < 0.35 ? 0.5 + 0.3 * Math.random() : 0; rag.gaze = { p: to, k: 0 };
  }
  // true while it is still on the way; x, z, yaw: where its feet will be
  step(dt) {
    const R = this.r, P = R.P, O = R.O, K = this.keys[this.k]; if (!K) return false; this.t += dt; this.u += dt; R.gaze.k = smooth(0.1, 0.7, this.t); R.t += dt;
    const tremble = 0.006; for (let i = 0; i < 16; i++) { const o = i * 3, l = this.late[i], e = smooth(l, 0.82 + l, this.u / K.a), lift = Math.sin(Math.PI * e) * (i >= 3 && i <= 6 || i >= 13 && i <= 14 ? 0.05 : 0); for (let j = 0; j < 3; j++) { const t = this.from[o + j] + (K.T[o + j] - this.from[o + j]) * e + (j === 1 ? lift : 0) + tremble * (1 - e) * Math.sin(this.t * (11 + i * 1.7) + i * 2.1 + j); O[o + j] = P[o + j]; P[o + j] += (t - P[o + j]) * (1 - Math.exp(-dt * 22)); } }
    // one hand goes from under it and it drops on that shoulder before it tries again
    if (this.slip && this.k === 0 && this.u > K.a * 0.95) { const h = I.handL * 3, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.from = Float64Array.from(P); const S = 0.14; for (const n of ['chest', 'neck', 'uarmL', 'headTop']) this.from[I[n] * 3 + 1] -= S * (n === 'uarmL' ? 1.6 : 1); this.from[h] += s * 0.25 + c * 0.1; this.from[h + 2] += c * 0.25 - s * 0.1; this.sl = { a: Float64Array.from(P), t: 0 }; this.slip = 0; }
    if (this.sl) { this.sl.t += dt; const e = smooth(0, 0.17, this.sl.t); for (let i = 0; i < 48; i++) P[i] = this.sl.a[i] + (this.from[i] - this.sl.a[i]) * e; if (this.sl.t > 0.34) { this.sl = null; this.u = 0; } else this.u = K.a * 0.95; }
    for (let n = 0; n < 5; n++) { R.solve(R.fr, 0); R.solve(R.fn, 1); R.knees(); for (let i = 0; i < 16; i++) { const f = R.floorAt(P[i * 3], 0, P[i * 3 + 2]) + R.r[i] * (i === 5 || i === 6 || i === 13 || i === 14 ? 1 : 0.8); if (P[i * 3 + 1] < f) P[i * 3 + 1] = f; } } if (R.wall) R.walls();
    { const e = Math.min(1, 1 / 120 / dt); for (let i = 0; i < 48; i++) O[i] = P[i] - Math.max(-0.05, Math.min(0.05, (P[i] - O[i]) * e)); }                    // the speed it has, should it be shot now
    for (let i = 0; i < 16; i++) R.p[i].fromArray(P, i * 3); R.mix = 0; R.apply();
    // it does not stand up on a foot that is still on its way
    const last = this.k === this.keys.length - 1, foot = Math.max(...[5, 6].map((i) => Math.hypot(P[i * 3] - O[i * 3], P[i * 3 + 2] - O[i * 3 + 2]))) * 120, over = this.u - K.a * 1.18 - K.b;
    if (!this.sl && over > 0 && (!last || foot < 0.35 || over > 0.3)) { this.k++; this.u = 0; this.from = Float64Array.from(P); } return this.k < this.keys.length;
  }
  // the spot between the two feet, and the way it faces: a walking body put there has its feet where they are
  get spot() { const P = this.r.P, l = I.footL * 3, r = I.footR * 3; return { x: (P[l] + P[r]) / 2, z: (P[l + 2] + P[r + 2]) / 2, yaw: this.end }; }
}
// the pose a body has now, let go of while something else already moves it
export class Over {
  constructor(b) { this.q = {}; for (const n in b.b) if (n !== 'root') this.q[n] = b.b[n].quaternion.clone(); this.h = new THREE.Vector3().setFromMatrixPosition(b.b.hips.matrixWorld); this.hq = new THREE.Quaternion().setFromRotationMatrix(M.extractRotation(b.b.hips.matrixWorld)); this.v = b.vel.clone(); this.legs = ['L', 'R'].map((s) => ({ s, a: new THREE.Vector3().setFromMatrixPosition(b.b['foot' + s].matrixWorld), q: worldQuat(b.b['foot' + s], new THREE.Quaternion()), n: new THREE.Vector3(), nq: new THREE.Quaternion() })); }
  // after the body has moved by itself: k 1 all the old pose, 0 none of it. The feet go where the body puts them, whatever the hips do
  apply(b, k) {
    if (k <= 0) return; const B = b.b; for (const l of this.legs) { l.n.setFromMatrixPosition(B['foot' + l.s].matrixWorld); worldQuat(B['foot' + l.s], l.nq); if (!l.on) { l.on = true; l.a.sub(l.n); } } for (const n in this.q) if (n !== 'hips') B[n].quaternion.slerp(this.q[n], k); const r = B.root; Q1.setFromRotationMatrix(M.extractRotation(r.matrixWorld)).invert(); v.copy(this.h); r.worldToLocal(v); B.hips.position.lerp(v, k); B.hips.quaternion.slerp(Q1.multiply(this.hq), k); r.updateMatrixWorld(true);
    for (const l of this.legs) { const T = B['thigh' + l.s], S = B['shin' + l.s], F = B['foot' + l.s]; l.n.addScaledVector(l.a, k); w1.setFromMatrixPosition(T.matrixWorld).add(l.n).multiplyScalar(-0.5); pole.setFromMatrixPosition(S.matrixWorld).add(w1); const e = 0.04 * (1 - k); pole.x += Math.sin(b.yaw) * e; pole.z += Math.cos(b.yaw) * e; twoBone(T, S, F, l.n, pole, true); setWorldQuat(F, l.nq.slerp(l.q, k)); }
  }
}
const M = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), w1 = new THREE.Vector3(), pole = new THREE.Vector3();
