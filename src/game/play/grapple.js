// Two bodies locked together: what arrives with its whole weight, and somebody who has to take it. Nothing in here keeps
// time by a wave; a lunge is a thing that is got ready, thrown, held and let go of, never twice the same.
import * as THREE from 'three';
import { Nerves } from '../actor/react.js';
import { track } from '../actor/ragdoll.js';
import { clamp, damp, sat, smooth, wrap, mixf } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), d = V(), L = V(), m = new THREE.Matrix4(), UP = V(0, 1, 0), R = Math.random;
const basis = (h, X, Y) => { const x = X.clone().normalize(), y = Y.clone().addScaledVector(x, -Y.dot(x)).normalize(), z = V().crossVectors(x, y); h.q = h.q || new THREE.Quaternion(); h.q.setFromRotationMatrix(m.makeBasis(x, y, z)); };
export class Grapple {
  constructor(hero, z) {
    this.effort = 0; const H = this.H = hero.b, Z = this.Z = z.b; this.h = hero; this.z = z; d.set(Z.pos.x - H.pos.x, 0, Z.pos.z - H.pos.z); const l = d.length() || 1; d.divideScalar(l); this.yaw = Math.atan2(d.x, d.z);
    // what it brought along is shared out between the two of them
    const v = clamp(-(Z.vel.x * d.x + Z.vel.z * d.z), 0, 3); this.in = v * 0.5 + 0.25; this.t = 0; this.late = 0.20; this.fall = clamp(this.in, 0, 1.4); this.gap = Math.min(l, 0.66); this.gv = -v; this.s = R() * 99; this.turn = 0; this.next = 0.8 + R() * 0.5; this.lu = null; this.heave = this.hv = 0; this.up = 0; this.near = 1; this.hit = false;
    this.nh = H.nerves || new Nerves(H); this.nz = Z.nerves || new Nerves(Z, 1.25); this.nh.fold = null; this.ready = clamp(-(this.nh.with?.farmL?.[0] || 0) / 60, 0, 1); H.hold = this.late; this.nh.knock(-d.x * this.in * 1.3, -d.z * this.in * 1.3, 1, 0.35); this.nz.knock(d.x * v * 0.35, d.z * v * 0.35, 0.9, -0.3); this.nh.with = {}; this.nz.with = {};
    if (H.al) { this.tempo = H.al.o.tempo; H.al.o.tempo = 0.42; }                                            // nobody reaches out at leisure now
  }
  end() { this.nh.with = this.nz.with = null; this.nh.low = 0; this.Z.jaw = 1; if (this.tempo) { this.H.al.o.tempo = this.tempo; this.tempo = 0; } }
  // the player pushes: knees, back and arms go into it, and its head is thrown back
  press() { this.hv = Math.max(this.hv, 0); this.effort += 11; this.side = R() * 2 - 1; d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.nz.knock(d.x * 0.75, d.z * 0.75, 1, this.side * 0.5); if (this.lu && R() < 0.5) { const Q = this.lu, r = Q.back + Q.go; if (Q.t < r) { this.lu = null; this.next = this.t + 0.25 + 0.3 * R(); } else Q.t = Math.max(Q.t, r + Q.stay); } }
  // a body is turned by what pulls at it: it starts slowly
  round(i, yaw, to, dt) { const V = this.yv ||= [0, 0]; V[i] += (wrap(to - yaw) * 200 - V[i] * 27) * dt; return wrap(yaw + V[i] * dt); }
  step(k, dt, ground) {
    if (this.H.al) this.H.al.quiet = 1;
    const { H, Z } = this, t = (this.t += dt), A = H.add, B = Z.add, n = (f, s) => noise2(t * f + this.s, s), hw = this.nh.with, zw = this.nz.with, back = 1 - k;
    if (!this.lu && t > this.next) this.lu = { t: 0, a: 0.6 + 0.6 * R(), back: 0.10 + 0.08 * R(), go: 0.14 + 0.05 * R(), stay: 0.06 + 0.35 * R(), off: 0.25 + 0.2 * R(), side: R() * 2 - 1 };
    let lunge = 0; if (this.lu) { const Q = this.lu; Q.t += dt; const p = Q.back, q = p + Q.go, r = q + Q.stay, e = r + Q.off; lunge = Q.a * (Q.t < p ? -0.35 * smooth(0, p, Q.t) : Q.t < q ? mixf(-0.35, 1, smooth(p, q, Q.t)) : Q.t < r ? 1 : 1 - smooth(r, e, Q.t)); if (lunge > 0) lunge *= smooth(0.12, 0.24, this.near); if (Q.t > q && !Q.hit) { Q.hit = true; this.nh.knock(-Math.sin(this.yaw) * 0.55 * Q.a, -Math.cos(this.yaw) * 0.55 * Q.a, 1, Q.side * 0.6); this.in += 0.30 * Q.a * (1 - k * 0.5); } if (Q.t > e) { this.lu = null; this.next = t + 0.2 - Math.log(1 - R() * 0.95) * (0.35 + k * 0.5); } }
    lunge = this.lg = (this.lg || 0) + clamp(lunge - (this.lg || 0), -dt * 9, dt * 14);                      // pushed back half way through it, it still has its weight
    { const e = Math.min(this.effort, dt * 160); this.effort -= e; this.hv += e; } this.hv += (-this.heave * 90 - this.hv * 9) * dt; this.heave += this.hv * dt; const he = clamp(this.heave, -0.5, 1.1), up = Math.max(0, he), dip = Math.max(0, -he);
    // both go where what arrived takes them, then where the stronger one pushes, and turn about each other while they do
    if (t > this.late) this.in = Math.max(0, this.in - (1.8 + 1.5 * k) * dt); const drive = (0.42 - k) * 0.55 - up * 0.45 + n(0.55, 3) * 0.10, sp = (this.in + Math.max(-0.55, drive)) * (0.35 + 0.65 * smooth(0, 0.08, t)); this.turn = damp(this.turn, n(0.4, 9) * 0.75, 3, dt); this.yaw = wrap(this.yaw + this.turn * dt); d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); L.crossVectors(UP, d); const side = n(0.7, 21) * 0.14;
    H.vel.set(-d.x * sp + L.x * side, 0, -d.z * sp + L.z * side); const x0 = H.pos.x, z0 = H.pos.z; ground.move(H, dt, 0.24, []); const went = -((H.pos.x - x0) * d.x + (H.pos.z - z0) * d.z) / dt;
    if (sp > 0.5 && went < sp * 0.4) { if (!this.hit) { this.hit = true; this.nh.knock(d.x * 0.8 * sp, d.z * 0.8 * sp, 0.9, 0); this.nz.knock(-d.x * 0.4 * sp, -d.z * 0.4 * sp, 0.9, 0); } this.in *= Math.exp(-dt * 18); } else if (sp < 0.3) this.hit = false;   // his back is against the rock
    const yw = this.yaw + n(0.9, 1) * 0.10; H.yaw = this.round(0, H.yaw, yw + 0.24, dt);
    // the distance between them is held by arms, which give
    const want = 0.445 + k * 0.13 + up * 0.10 - lunge * 0.06; this.gv += ((want - this.gap) * 190 - this.gv * 15) * dt; this.gap = clamp(this.gap + this.gv * dt, 0.40, 0.80);
    Z.vel.set((H.pos.x + d.x * this.gap - Z.pos.x) / dt, 0, (H.pos.z + d.z * this.gap - Z.pos.z) / dt).clampLength(0, 3.2); Z.pos.addScaledVector(Z.vel, dt); Z.pos.y = Z.floor = 0; Z.yaw = this.round(1, Z.yaw, yw + Math.PI - 0.1 + n(0.8, 13) * 0.15, dt);
    // he: thrown back first; then one foot behind, low, shoulders up, chin down, the face turned away from the mouth
    for (const q in A) A[q] = [0, 0, 0]; H.hipOff.set(n(0.6, 31) * 0.03, 0, 0); H.stand.L = [0.03, 0.15]; H.stand.R = [0.05, -0.22]; H.crouchT = 0.24 + back * 0.16; const pr = smooth(0.5, 0.1, k), f = Math.max(0, 1 - t / 0.9) * this.fall;
    A.hips = [5 * (1 - sat(f)) - 12 * pr - 7 * f, 0, n(0.5, 41) * 3]; A.sp1 = [-5 * pr - 6 * f, n(0.7, 43) * 6, 0]; A.sp2 = [-8 * pr - 7 * f, n(0.9, 45) * 5, n(0.8, 47) * 4]; A.chest = [-9 * pr, 0, 0]; A.neck = [-5 - 8 * pr, 15, 0]; A.head = [2 - 5 * pr, 13, 6]; A.clavL = [0, 0, 9 * (0.5 + 0.5 * back)]; A.clavR = [0, 0, -9 * (0.5 + 0.5 * back)];
    if (t < 0.24) { const on = smooth(0, 0.24, t); for (const q in A) for (let i = 0; i < 3; i++) A[q][i] *= on; }
    hw.hips = [he * 9, 0, 0]; hw.sp1 = [he * 7, 0, 0]; hw.sp2 = [he * 7 - lunge * 4, 0, 0]; hw.chest = [he * 5 - lunge * 3, this.side * up * 7 || 0, 0]; hw.neck = [-lunge * 6, 8 * lunge, 0]; hw.head = [-he * 5, 9 * lunge, 4 * lunge]; this.nh.low = dip * 0.06;
    // it: the back follows the head, and the head looks for a way past the forearm
    for (const q in B) B[q] = [0, 0, 0]; Z.crouchT = 0.14; Z.hipOff.set(0, 0, 0); const hunt = this.lu?.side ?? n(0.6, 51); B.hips = [4, 0, 0]; B.sp1 = [4, 0, 0]; B.sp2 = [4, n(0.7, 53) * 7, hunt * 5]; B.chest = [2 - k * 13, hunt * 8, 0]; B.neck = [-4 - k * 12, hunt * 14, n(0.9, 55) * 10]; B.head = [-18 - k * 8, hunt * 10 + n(1.7, 57) * 6, hunt * 14 + n(1.3, 59) * 8];
    zw.hips = [lunge * 5, 0, 0]; zw.sp1 = [lunge * 6, 0, 0]; zw.sp2 = [lunge * 8 - up * 6, 0, 0]; zw.chest = [lunge * 8 - up * 9, 0, 0]; zw.neck = [lunge * 15 - up * 12, 0, 0]; zw.head = [lunge * 15 - up * 10, 0, 0];
    Z.jaw = lunge > 0.45 ? (this.lu.t % 0.24 < 0.12 ? 0.95 : 0.1) : 0.45 + 0.35 * n(1.1, 61); Z.look.yaw = Z.look.pitch = 0; H.look.yaw = 0; H.look.pitch = -0.05;
    this.hands(lunge, smooth(0.10 - 0.10 * this.ready, 0.34 - 0.20 * this.ready, t), 1 - k * 0.4 + up, dt); { const e = Math.exp(-dt * 12); H.rw?.multiplyScalar(e); Z.rw?.multiplyScalar(e); }                        // his back must not bend towards what is throwing him over
    Z.update(dt); H.update(dt); track(Z);
    { const p = H.b.head.matrixWorld.elements, q = Z.b.head.matrixWorld.elements; this.near = damp(this.near, Math.hypot(p[12] - q[12], p[13] - q[13], p[14] - q[14]), 20, dt); }
  }
  // his right forearm is across its throat, the left pushes at the shoulder; it has hold of his collar with both. late: his come up after the first shock, at once if he had them up already. strain: they shake
  hands(lunge, late, strain, dt) {
    const { H, Z } = this, t = this.t, sh = (s) => noise2(t * 8.5 + this.s, s) * 0.007 * strain, r = H.hand.R, l = H.hand.L; Z.boneWorld('neck', a); r.p.copy(a).addScaledVector(d, -0.085).addScaledVector(L, -0.02 + sh(71)); r.p.y += sh(73); basis(r, d, b.set(0, -1, 0).addScaledVector(L, -0.35)); r.w = damp(r.w, late, 14, dt); r.grip = 0.35; r.pole = (r.pole || V()).copy(L).multiplyScalar(-0.7).addScaledVector(d, -0.3).setY(-0.8);
    Z.boneWorld('uarmR', a); l.p.copy(a).addScaledVector(d, -0.07).addScaledVector(L, sh(75)); l.p.y += sh(77) - 0.05; basis(l, b.copy(d).negate(), V(0, -1, 0).addScaledVector(L, 0.3)); l.w = damp(l.w, late, 14, dt); l.grip = 0.6; l.pole = (l.pole || V()).copy(L).multiplyScalar(0.8).setY(-0.7);
    for (const [s, i, o] of [['L', 1, 'R'], ['R', -1, 'L']]) { const q = Z.hand[s]; H.boneWorld('uarm' + o, a); q.p.copy(a).addScaledVector(d, 0.03 - lunge * 0.05).addScaledVector(L, -i * 0.035); q.p.y += 0.055; basis(q, b.set(0, i, 0).addScaledVector(L, i * 0.35), V().copy(d).multiplyScalar(0.9).setY(0.35)); q.w = damp(q.w, 1, 16, dt); q.grip = 0.62; q.pole = (q.pole || V()).copy(L).multiplyScalar(-i * 0.9).setY(-0.35); }
  }
}
// k: 0 the dead one is winning .. 1 thrown off. t: seconds since it got hold of him
export function clinch(h, z, k, t, dt, ground) { if (!z.lock || t < z.lock.t - 0.1) { z.lock?.end(); z.lock = new Grapple(h, z); } z.lock.step(k, dt, ground); }
