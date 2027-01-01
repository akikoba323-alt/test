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
export const grab = (b, s, p, X, Y, k, grip = 0.6) => { hold(b, s, 0, 0, 0, k, X, Y, grip); b.hand[s].p.copy(p); b.hand[s].free = 0; };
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
// down on the right knee and back on the heel, the left foot flat in front: to somebody who sits on the floor. Both hands on the knee that is up. `u.to = 0` and he stands again
export const kneel = (o = {}) => { const u = o.u = new Ramp(0); u.go(1, 1.35); return (b, k, dt) => {
  u.step(dt || 1 / 60); const e = u.x * k, A = b.add, n = o.nod || 0; b.hipOff.set(0, (0.345 - (b.P.hipY - 0.014)) * e, -0.02 * e); b.stand.L = [0.015 * e, 0.385 * smooth(0, 0.35, e)]; b.stand.R = [0.0, -0.06 * smooth(0.15, 0.6, e)]; const dip = 15 * Math.sin(Math.PI * Math.min(1, e));
  A.sp1 = [11 * e + dip * 0.5, 0, 0]; A.sp2 = [10 * e + dip * 0.4 + n, 0, 0]; A.chest = [6 * e, -4 * e, 0]; const w = smooth(0.45, 1, e);
  hold(b, 'L', 0.115, 0.625 + 0.28 * (1 - w), 0.300, w, [0.10, 1, 0.16], [0.16, 0.10, -1], 0.34); hold(b, 'R', 0.030, 0.655 + 0.28 * (1 - w), 0.265, w, [0.42, -0.90, 0.05], [-0.78, 0.16, -0.66], 0.36);
}; };
// the camera between two people who talk: always from the same side of the line that joins them. side 1: to the right of whoever looks from a to b
export const cutTo = (st, pos, look, fov = 34, push = 0) => { st.shot = { pos, look, fov, push, cut: true }; };
export const between = (st, a, b, side = 1) => {
  const at2 = () => { const p = head(a), q = head(b), u = q.clone().sub(p).setY(0).normalize(); return { p, q, u, c: V(-u.z, 0, u.x).multiplyScalar(side) }; };
  return {
    at: at2,
    // the face of `who`, seen from beside the eyes of the other one: d away, s off the line, y above his own eyes
    on(who, { d = 0.72, s = 0.36, y = 0.02, dy = 0, fov = 31, push = 0.012 } = {}) { const { p, q, u, c } = at2(), e = who === a ? p : q, m = who === a ? 1 : -1; cutTo(st, e.clone().addScaledVector(u, m * d).addScaledVector(c, s).setY(e.y + y), V(e.x, e.y + dy, e.z), fov, push); },
    // the same over the shoulder of the one who listens
    past(who, { back = 0.48, s = 0.34, y = 0.10, dy = -0.03, fov = 32, push = 0.01 } = {}) { const { p, q, u, c } = at2(), e = who === a ? p : q, o = who === a ? q : p, m = who === a ? 1 : -1; cutTo(st, o.clone().addScaledVector(u, m * back).addScaledVector(c, s).setY(o.y + y), V(e.x, e.y + dy, e.z), fov, push); },
    two({ o = 1.6, y = -0.10, dy = -0.16, fov = 40, k = 0.5, push = 0.01 } = {}) { const { p, q, c } = at2(), m = p.clone().lerp(q, k); cutTo(st, m.clone().addScaledVector(c, o).setY(m.y + y), m.clone().setY(m.y + dy), fov, push); },
  };
};
// A receiver against a head (i: -1 his right ear, 1 his left). The ear is 7 cm beside the middle of the head and 8 above its joint; the far cup lies before the
// corner of the mouth. p, q: the receiver, h: where the hand has it, nearer to the mouth; its x runs from the mouth to the ear, its y away from the head. N, F: palm and fingers of the hand that holds it:
// his own, along the cheek with the thumb behind, or that of somebody who stands in front of him and holds it there
const em = new THREE.Matrix4(), ez = V();
export const atEar = (b, i, o = {}, other = false) => { const m = b.b.head.matrixWorld, X = o.X ||= V(), Y = o.Y ||= V(), p = o.p ||= V(), F = o.F ||= V(), N = o.N ||= V(); X.set(i * 0.10, 0.68, -0.72).transformDirection(m); Y.set(i, -0.05, 0.10).transformDirection(m); Y.addScaledVector(X, -Y.dot(X)).normalize(); ez.crossVectors(X, Y); (o.q ||= new THREE.Quaternion()).setFromRotationMatrix(em.makeBasis(X, Y, ez));
  p.set(i * 0.072, 0.082, -0.010).applyMatrix4(m).addScaledVector(X, -0.085).addScaledVector(Y, 0.034); if (other) F.set(i * 0.10, -0.12, -0.98); else F.set(-i * 0.30, 0.90, -0.35); F.transformDirection(m); N.copy(Y).negate(); (o.h ||= V()).copy(p).addScaledVector(X, other ? 0 : -0.022); return o; };
// the hand round the grip of it: P the middle of the receiver, F and N in the world
const own = (b, v) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [c * v.x - s * v.z, v.y, s * v.x + c * v.z]; }, gp = V(), gf = V(), gn = V();
export const clasp = (b, s, P, F, N, k, grip) => { gf.copy(F).normalize(); gn.copy(N).addScaledVector(gf, -N.dot(gf)).normalize(); gp.copy(P).addScaledVector(gf, -0.007).addScaledVector(gn, -0.034); const n = own(b, gn); if (s === 'L') for (let i = 0; i < 3; i++) n[i] = -n[i]; grab(b, s, gp, n, own(b, gf.negate()), k, grip); };
// where the middle of something that thick is in a hand as it is now
export const inHand = (b, s, out) => out.set(s === 'L' ? -0.034 : 0.034, -0.082, 0).applyMatrix4(b.b['hand' + s].matrixWorld);
