// Small tools that every scene uses: where things are, who is who, and what hands do with what they hold.
import * as THREE from 'three';
import { cx } from '../mine/line.js';
import { hold, palm } from './people.js';
import { Ramp } from '../actor/alive.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), J = 'ジョナ', M = 'マーカス', G = '兵士', H = 'ホルト', W = '女性職員', N = '男性職員';
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const K = Math.PI, at = (z, off = 0, y = 0) => V(cx(z) + off, y, z), head = (b) => b.boneWorld('head', V());
// a hand on a thing that is somewhere in the world. X, Y: see people.js, in the body's own left, up and forward
export const grab = (b, s, p, X, Y, k, grip = 0.6) => { hold(b, s, 0, 0, 0, k, X, Y, grip); b.hand[s].p.copy(p); };
// somebody who comes along behind the player, along the way he went
export function tail(st, p, gap = 1.1) {
  const T = [], h = st.g.hero; let wait = 0; const o = { on: true, gap }; return Object.assign(o, { step(dt) {
    const e = T[T.length - 1]; if (!e || Math.hypot(e.x - h.pos.x, e.z - h.pos.z) > 0.12) T.push({ x: h.pos.x, z: h.pos.z }); while (T.length > 120) T.shift(); if (!o.on || (wait -= dt) > 0) return; wait = 0.12;
    let l = 0, i = T.length - 1; for (; i > 0 && l < o.gap; i--) l += Math.hypot(T[i].x - T[i - 1].x, T[i].z - T[i - 1].z); const q = T[i], d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (l < o.gap - 0.15 || d < (p.path.length ? 0.12 : 0.45)) return; p.walk({ x: q.x, z: q.z, v: clamp(0.55 + d * 0.9, 0.6, 1.7) });
  } });
}
// a box held against the front of somebody who is not as tall as the men; taken up from where it stands
export const hug = (box, held) => { const from = box.position.clone(), q0 = box.quaternion.clone(), q1 = new THREE.Quaternion(), up = V(0, 1, 0), L = V(), F = V(), to = V(); let u = held ? 1 : 0; return (b, t, dt, k) => {
  u = Math.min(1, u + dt / 1.1); const e = smooth(0.25, 1, u), s = Math.sin(b.yaw), c = Math.cos(b.yaw); L.set(c, 0, -s); F.set(s, 0, c); to.copy(b.pos).addScaledVector(F, 0.35).setY(b.floor + 0.90 + 0.05 * Math.sin(Math.PI * e)); if (b.live) to.addScaledVector(L, b.live[0] * 0.8).addScaledVector(F, b.live[2] * 0.8); box.position.lerpVectors(from, to, e); box.quaternion.slerpQuaternions(q0, q1.setFromAxisAngle(up, b.yaw + K / 2), e);
  b.add.sp1 = [6 * (1 - e) - 4 * e, 0, 0]; b.add.sp2 = [6 * (1 - e) - 3 * e, 0, 0]; for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.p.copy(box.position).addScaledVector(L, i * 0.185).addScaledVector(F, -0.05); H.p.y += 0.06; palm(H, L, V().copy(F).multiplyScalar(-0.9).addScaledVector(L, i * 0.35).setY(0.12)); H.w = k * smooth(0, 0.25, u); H.ride = 1; H.grip = 0.22; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.75).addScaledVector(F, -0.4); }
  if (b.ride) { box.position.addScaledVector(L, b.ride.x * e); box.position.y += b.ride.y * e; }
}; };
// where the torn place on his right sleeve is now, and which way it faces (the same spot the cloth shader cuts)
const CUT = V(-0.4428, 1.1828, 0.0671), AXIS = V(-0.4428, 1.1628, 0.0311);
export function wound(b, p, n) {
  const sk = b.skeleton, i = sk.bones.indexOf(b.b.farmR), m = sk.bones[i].matrixWorld; sk.bones[i].updateWorldMatrix(true, false);
  p.copy(CUT).applyMatrix4(sk.boneInverses[i]).applyMatrix4(m); n.copy(AXIS).applyMatrix4(sk.boneInverses[i]).applyMatrix4(m); n.subVectors(p, n).normalize(); return p;
}

// and put down again somewhere; `gone` is true when the hands have left it
export const putDown = (box, at1, ry) => { const from = box.position.clone(), q0 = box.quaternion.clone(), q1 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), L = V(), F = V(); let u = 0; const f = (b, t, dt, k) => {
  u = Math.min(1, u + dt / 1.5); const e = smooth(0, 0.68, u), s = Math.sin(b.yaw), c = Math.cos(b.yaw), w = k * (1 - smooth(0.74, 0.95, u)); L.set(c, 0, -s); F.set(s, 0, c); box.position.lerpVectors(from, at1, e); box.position.y += 0.05 * Math.sin(Math.PI * e); box.quaternion.slerpQuaternions(q0, q1, e); f.gone = u >= 1; const lean = Math.sin(Math.PI * Math.min(1, u * 0.95)) * k; b.add.sp1 = [9 * lean, 0, 0]; b.add.sp2 = [9 * lean, 0, 0];
  for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.p.copy(box.position).addScaledVector(L, i * (0.185 + 0.06 * smooth(0.70, 0.95, u))).addScaledVector(F, -0.05); H.p.y += 0.06; palm(H, L, V().copy(F).multiplyScalar(-0.9).addScaledVector(L, i * 0.35).setY(0.12)); H.w = w; H.free = 1; H.grip = 0.22; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.75).addScaledVector(F, -0.4); }
}; return f; };
// both hands winding tape round something that is at `at`
export const wrap2 = (at) => { const o = { t: 0, a: new Ramp(0.6), n: 0, w: 0.25 }; return (b, k, dt) => { o.t += dt; o.w -= dt; if (o.w < 0) { const T = 0.46 + 0.08 * ((o.n * 7) % 3); o.n++; o.a.go(0.6 + o.n * 2.35, T); o.w = T + 0.14; } o.a.step(dt); const pull = Math.sin(Math.PI * o.a.u), A = b.add, w = o.a.x, s = Math.sin(b.yaw), c = Math.cos(b.yaw); A.sp2 = [12 * k, 0, 0]; A.chest = [(8 + 1.2 * pull) * k, -2.5 * pull * k, 0]; for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.q = null; H.pole = null; H.grip = i > 0 ? 0.55 + 0.12 * pull : 0.50 + 0.16 * pull; H.w = k; const q = i > 0 ? 0 : w; H.p.set(at.x + c * (i * 0.07 + Math.cos(q) * (i < 0 ? 0.06 : 0)) - s * 0.03, at.y + (i < 0 ? Math.sin(q) * 0.07 : -0.05), at.z - s * (i * 0.07 + Math.cos(q) * (i < 0 ? 0.06 : 0)) - c * 0.03); } }; };
