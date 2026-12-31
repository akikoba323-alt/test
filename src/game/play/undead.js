// The one that got up. Climbs through the torn rail, seizes the player, can be thrown off, comes again,
// and is put down by the garrison.
import * as THREE from 'three';
import { Body, DEAD_STYLE } from '../actor/body.js';
import { Ragdoll } from '../actor/ragdoll.js';
import { reach } from '../actor/moves.js';
import { drive } from './hero.js';
import { damp, wrap, smooth, sat, mixf, clamp } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';
import { DECK } from '../world/level.js';

const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const basis = (h, X, Y) => { const x = X.clone().normalize(), y = Y.clone().addScaledVector(x, -Y.dot(x)).normalize(), z = new THREE.Vector3().crossVectors(x, y); h.q = h.q || new THREE.Quaternion(); h.q.setFromRotationMatrix(m.makeBasis(x, y, z)); };

export class Undead {
  constructor(geo, mat, floorAt) { this.b = new Body(geo, mat, DEAD_STYLE, 21); this.radius = 0.24; this.floorAt = floorAt; this.st = 'off'; this.t = 0; this.b.group.visible = false; this.m = 0.45; this.voice = 0; }
  get pos() { return this.b.pos; }
  start(x, z) { this.st = 'climb'; this.t = 0; this.b.group.visible = true; this.rag = null; this.b.place(x, -1.9, z, -Math.PI / 2); this.x0 = x; this.b.crouchT = this.b.crouch = 0.9; this.b.first = true; this.b.look.w = 1; }
  kill(dir, force = 6.5) { this.rag = new Ragdoll(this.b, null, 1 / 60, this.floorAt); this.rag.kick('headTop', a.copy(dir).multiplyScalar(force)); this.rag.kick('neck', a.copy(dir).multiplyScalar(force * 0.6)); this.rag.kick('chest', a.copy(dir).multiplyScalar(force * 0.35)); this.rag.kick('uarmR', a.copy(dir).multiplyScalar(force * 0.4)); this.st = 'dead'; this.t = 0; }
  shove(dir, v = 3.7) { this.st = 'reel'; this.t = 0; this.b.vel.copy(dir).multiplyScalar(v); this.b.chestX.v -= 60; this.b.headX.v += 90; }
  // hero: Hero, press: 0..1 push from the player this frame
  update(dt, target) {
    const z = this.b, A = z.add; this.t += dt; const t = this.t;
    if (this.st === 'off') return; if (this.st === 'dead') { this.rag.step(dt); return; }
    for (const k in A) A[k] = [0, 0, 0];
    const T = target.pos; d.set(T.x - z.pos.x, 0, T.z - z.pos.z); const dist = d.length(), yaw = Math.atan2(d.x, d.z);
    if (this.st === 'climb') {
      // hands on the deck edge, haul, knee over, up
      const u = sat(t / 1.15), h = smooth(0, 0.62, u), f = smooth(0.42, 1, u);
      z.pos.x = mixf(this.x0, DECK - 0.22, f); z.pos.y = z.floor = mixf(-1.75, 0, h); z.yaw = -Math.PI / 2 + wrap(yaw + Math.PI / 2) * smooth(0.6, 1, u); z.vel.set(0, 0, 0); z.crouchT = mixf(0.95, 0.35, f);
      const g = 1 - smooth(0.62, 0.9, u); for (const [s, i] of [['L', 1], ['R', -1]]) { const H = z.hand[s]; H.p.set(DECK - 0.04 - 0.1 * h, 0.03, z.pos.z - i * 0.2); basis(H, a.set(0, i, 0), b.set(0.9, 0.35, 0)); H.w = g; H.grip = 0.5; }
      A.sp2 = [26 * (1 - f), 0, 0]; A.chest = [20 * (1 - f), 0, 0]; A.neck = [-34 * (1 - f), 0, 0]; A.thighL = [-70 * Math.sin(u * 3.14), 0, 14]; z.jaw = 0.5 + 0.5 * h; if (u >= 1) { this.st = 'rush'; this.t = 0; }
    } else if (this.st === 'rush') {
      for (const s of ['L', 'R']) z.hand[s].w = damp(z.hand[s].w, 0, 10, dt); z.crouchT = 0.22; drive(z, d.x / dist * 2.5, d.z / dist * 2.5, yaw, dt, { accel: 9, turn: 9 }); reach(z, t * 1.6 + 3, smooth(0, 0.35, t), 0.28, 5); z.pos.addScaledVector(z.vel, dt); z.look.yaw = 0; z.look.pitch = -0.1; z.jaw = 1;
    } else if (this.st === 'reel') {
      z.vel.multiplyScalar(Math.exp(-dt * 2.6)); z.pos.addScaledVector(z.vel, dt); z.pos.x = clamp(z.pos.x, -DECK + 0.2, DECK - 0.1); const w = 1 - smooth(0.2, 1.3, t), f = Math.sin(t * 15) * 24 * w; for (const s of ['L', 'R']) z.hand[s].w = damp(z.hand[s].w, 0, 14, dt);
      A.uarmL = [-70 * w + f, 0, 62 * w]; A.uarmR = [-60 * w - f, 0, -66 * w]; A.farmL = [-30 * w, 0, 0]; A.farmR = [-22 * w, 0, 0]; A.sp2 = [-22 * w, 0, f * 0.3]; A.chest = [-16 * w, f * 0.5, 0]; A.head = [22 * w, 0, 0]; z.crouchT = 0.35 * w; z.yaw = wrap(z.yaw + wrap(yaw - z.yaw) * dt * 3);
    } else if (this.st === 'menace') { drive(z, d.x / dist * 0.75, d.z / dist * 0.75, yaw, dt, { accel: 3, turn: 4 }); reach(z, t * 1.3 + 9, smooth(0, 0.7, t), 0.3, 13); z.pos.addScaledVector(z.vel, dt); z.jaw = 0.9; }
    z.update(dt);
  }
}

// Two bodies locked together. k: 0 the dead one is winning .. 1 thrown off
export function clinch(h, z, k, t, dt, mate) {
  const H = h.b, Z = z.b, A = H.add, B = Z.add, w1 = noise2(t * 1.5, 1) * 0.09, w2 = noise2(t * 1.9, 7) * 0.06, lunge = Math.pow(Math.max(0, Math.sin(t * 5.1)), 3) * (1 - k * 0.6);
  d.set(Z.pos.x - H.pos.x, 0, Z.pos.z - H.pos.z); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize();
  const yaw = Math.atan2(d.x, d.z) + w1, gap = 0.47 + k * 0.13 - lunge * 0.035; d.set(Math.sin(yaw), 0, Math.cos(yaw));
  // the pair drifts; the player gives ground when losing
  const push = (0.42 - k) * 0.55; H.vel.set(-d.x * push + w2, 0, -d.z * push); H.pos.addScaledVector(H.vel, dt); H.pos.x = clamp(H.pos.x, -DECK + 0.24, DECK - 0.3);
  H.yaw = wrap(H.yaw + wrap(yaw + 0.22 - H.yaw) * (1 - Math.exp(-dt * 12))); a.copy(H.pos).addScaledVector(d, gap); Z.vel.copy(a).sub(Z.pos).multiplyScalar(9).clampLength(0, 2.4); Z.pos.addScaledVector(Z.vel, dt); Z.yaw = wrap(Z.yaw + wrap(yaw + Math.PI - 0.1 - Z.yaw) * (1 - Math.exp(-dt * 12)));
  H.crouchT = 0.2 + (1 - k) * 0.12; Z.crouchT = 0.12; const back = 1 - k;
  A.hips = [-4 * back, 0, 0]; A.sp1 = [-6 * back, w1 * 60, 0]; A.sp2 = [-7 * back - lunge * 4, w1 * 40, w2 * 50]; A.chest = [-8 * back, 0, 0]; A.neck = [-6 * back - lunge * 6, 14 * back, 0]; A.head = [-4, 12 * back, 5 * back];
  for (const n in B) B[n] = [0, 0, 0]; B.sp1 = [9 + lunge * 6, 0, 0]; B.sp2 = [10 + lunge * 10, w2 * 80, 0]; B.chest = [8 + lunge * 10 - k * 14, w1 * 70, 0]; B.neck = [-8 + lunge * 16 - k * 14, noise2(t * 3, 3) * 16, noise2(t * 2.4, 5) * 14]; B.head = [-16 + lunge * 18 - k * 8, noise2(t * 3.3, 13) * 18, noise2(t * 2.7, 15) * 16]; Z.jaw = 0.5 + 0.5 * (1 - lunge); Z.look.yaw = 0; Z.look.pitch = 0;
  H.look.yaw = 0; H.look.pitch = -0.05; const L = new THREE.Vector3().crossVectors(UP, d); // left of the player
  // player: right forearm under the jaw, left hand on its arm
  Z.boneWorld('neck', a); const R = H.hand.R, l = H.hand.L; R.p.copy(a).addScaledVector(d, -0.085).addScaledVector(L, -0.02); R.p.y += 0.0; basis(R, d, b.set(0, -1, 0).addScaledVector(L, -0.35)); R.w = damp(R.w, 1, 14, dt); R.grip = 0.35; R.pole = (R.pole || new THREE.Vector3()).copy(L).multiplyScalar(-0.7).addScaledVector(d, -0.3).setY(-0.8);
  Z.boneWorld('uarmR', a); l.p.copy(a).addScaledVector(d, -0.07); l.p.y -= 0.05; basis(l, b.copy(d).negate(), new THREE.Vector3(0, -1, 0).addScaledVector(L, 0.3)); l.w = damp(l.w, 1, 14, dt); l.grip = 0.6; l.pole = (l.pole || new THREE.Vector3()).copy(L).multiplyScalar(0.8).setY(-0.7);
  // the dead one: hands clawed over both shoulders
  for (const [s, i, o] of [['L', 1, 'R'], ['R', -1, 'L']]) { const q = Z.hand[s]; H.boneWorld('uarm' + o, a); q.p.copy(a).addScaledVector(d, 0.03 - lunge * 0.05).addScaledVector(L, -i * 0.035); q.p.y += 0.055; basis(q, b.set(0, i, 0).addScaledVector(L, i * 0.35), new THREE.Vector3().copy(d).multiplyScalar(0.9).setY(0.35)); q.w = damp(q.w, mate && s === 'R' ? 0.25 : 1, 16, dt); q.grip = 0.62; q.pole = (q.pole || new THREE.Vector3()).copy(L).multiplyScalar(-i * 0.9).setY(-0.35); }
  Z.update(dt); H.update(dt);
}
