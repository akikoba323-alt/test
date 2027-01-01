// Allocation-free bone helpers: world-space rotation setting and an analytic two-bone solver.
import * as THREE from 'three';

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), x = new THREE.Vector3(), S = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion();
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();

export function worldQuat(bone, out) { return out.setFromRotationMatrix(m1.extractRotation(bone.matrixWorld)); }
export function setWorldQuat(bone, q) {
  worldQuat(bone.parent, q1);
  bone.quaternion.copy(q1.invert().multiply(q));
  bone.updateMatrixWorld(true);
}
// rotation taking the bone's child offset onto dir with local X on xAxis
function aim(off, dir, xAxis, out) {
  a.copy(off).normalize(); b.set(1, 0, 0).addScaledVector(a, -a.x).normalize(); c.crossVectors(b, a);
  m1.makeBasis(b, a, c).transpose();
  d.copy(dir).normalize(); e.copy(xAxis).addScaledVector(d, -xAxis.dot(d)).normalize(); c.crossVectors(e, d);
  m2.makeBasis(e, d, c).multiply(m1);
  return out.setFromRotationMatrix(m2);
}
const u = new THREE.Vector3(), v = new THREE.Vector3(), E = new THREE.Vector3(), T = new THREE.Vector3(), T2 = new THREE.Vector3(), E2 = new THREE.Vector3();
// pole: world direction the middle joint points to; leg: knees bend forward, elbows backward
export function twoBone(upper, lower, end, target, pole, leg, w = 1, soft = 0.3) {
  if (w <= 0.001) return;
  S.setFromMatrixPosition(upper.matrixWorld);
  // half way to a thing the hand is half way there, and the elbow with it
  if (w < 1 && !leg) { const t0 = T2.setFromMatrixPosition(end.matrixWorld), e0 = E2.setFromMatrixPosition(lower.matrixWorld); u.copy(t0).sub(S).normalize(); e0.sub(S); e0.addScaledVector(u, -e0.dot(u)); const h = e0.length(); if (h > 1e-4) e0.divideScalar(h); target = t0.lerp(target, w); pole = e0.multiplyScalar(0.9 * (1 - w)).addScaledVector(pole, w); w = Math.min(1, w / soft); w = w * w * (3 - 2 * w); }
  const l1 = lower.position.length(), l2 = end.position.length();
  u.copy(target).sub(S);
  let L = u.length(); if (L < 1e-5) return;
  u.divideScalar(L);
  { const M = (l1 + l2) * 0.9985, s = leg === true ? 0.016 : leg || 0.010; if (L > M - s) L = M - s * Math.exp(-(L - M + s) / s); }   // a limb eases into being straight, it does not snap
  L = Math.min(Math.max(L, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-4);
  const ca = Math.min(1, Math.max(-1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L))), sa = Math.sqrt(1 - ca * ca);
  v.copy(pole).addScaledVector(u, -pole.dot(u));
  if (v.lengthSq() < 1e-8) v.set(0, 0, 1).addScaledVector(u, -u.z);
  v.normalize();
  E.copy(S).addScaledVector(u, l1 * ca).addScaledVector(v, l1 * sa);
  T.copy(S).addScaledVector(u, L);
  x.crossVectors(u, v).multiplyScalar(leg ? -1 : 1);
  aim(lower.position, T.clone().copy(E).sub(S), x, q3);
  aim(end.position, T.sub(E), x, q4);
  if (w < 1) { worldQuat(upper, q2); q3.copy(q2.slerp(q3, w)); worldQuat(lower, q2); q4.copy(q2.slerp(q4, w)); }
  const k3 = q3.clone(), k4 = q4.clone();
  setWorldQuat(upper, k3);
  setWorldQuat(lower, k4);
}

export const damp = (from, to, rate, dt) => to + (from - to) * Math.exp(-rate * dt);
export const clamp = (v0, lo, hi) => (v0 < lo ? lo : v0 > hi ? hi : v0);
export const sat = (v0) => clamp(v0, 0, 1);
export const mixf = (p, q, t) => p + (q - p) * t;
export const smooth = (p, q, v0) => { const t = sat((v0 - p) / (q - p)); return t * t * (3 - 2 * t); };
export const wrap = (r) => { r = (r + Math.PI) % (Math.PI * 2); return (r < 0 ? r + Math.PI * 2 : r) - Math.PI; };
// critically damped / underdamped spring, stable for any dt
export class Spring {
  constructor(freq, zeta = 1, x0 = 0) { this.f = freq; this.z = zeta; this.x = x0; this.v = 0; }
  step(target, dt) {
    const w = this.f * Math.PI * 2, n = Math.max(1, Math.ceil(dt * w / 0.5)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (w * w * (target - this.x) - 2 * this.z * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
}
