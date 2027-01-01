// What fear does to the two of them: shoulders and hands up, a look back that costs a step, a stumble, a hand that goes out.
// It is laid over whatever the body is doing, by the quick way in (actor/react.js), and lets go slowly.
import * as THREE from 'three';
import { Nerves } from '../actor/react.js';
import { clamp, damp, smooth, wrap } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

const R = Math.random, v = new THREE.Vector3();
export class Dread {
  constructor(body) { this.b = body; this.n = body.nerves || new Nerves(body); this.k = 0; this.g = 0; this.next = 1.6; this.glance = null; this.trip = null; this.s0 = body.style.stride; this.w = {}; this.back = 0; }
  // near: {pos, dist, alive} the closest of them or null. run: speed. side: where to look over (0 either)
  step(dt, near, locked = false) {
    const b = this.b, n = this.n, sp = Math.hypot(b.vel.x, b.vel.z), d = near ? near.dist : 99, want = near ? smooth(9, 3, d) : 0; this.k = damp(this.k, want, want > this.k ? 5 : 0.5, dt); const k = this.k, w = this.w;
    if (k < 0.01 && !this.trip && this.g < 0.01) { if (this.on) { n.with = null; n.low = 0; b.style.stride = this.s0; b.style.cvT = b.style.sdW = 0; this.on = false; } return; } this.on = true;
    const to = near ? wrap(Math.atan2(near.pos.x - b.pos.x, near.pos.z - b.pos.z) - b.yaw) : 0, run = smooth(1.8, 3, sp), facing = near && Math.abs(to) < 1.3 ? smooth(4.2, 2.2, d) * (1 - run) : 0; this.seen = facing > 0.05 ? (this.seen || 0) + dt : 0; if (facing > this.g || this.gv > 0) { const go = this.seen > 0.2 ? facing : Math.min(facing, this.g), c = (this.gv || 0) + 15 * (this.g - go), e = Math.exp(-15 * dt), x = go + (this.g - go + c * dt) * e; this.gv = ((this.gv || 0) - 15 * c * dt) * e; this.g = x; } else { this.gv = 0; this.g = damp(this.g, facing, 1.6, dt); } const g = this.g;       // his hands are up a good third of a second after it is there
    // the steps come quicker, shorter and less even
    b.style.stride = this.s0 * (1 - 0.07 * k * run); b.style.cvT = 0.05 * k; b.style.sdW = 0.014 * k * run;
    // running from it: a look over the shoulder, not at regular times
    this.next -= dt * (near && Math.abs(to) > 1.7 ? 1 : 0); if (!this.glance && this.next < 0 && run > 0.6 && !locked) { this.glance = { t: 0, s: to > 0 ? 1 : -1, len: 0.34 + 0.16 * R() }; this.next = 2.4 + 2.8 * R(); }
    let gl = 0, gs = 1; if (this.glance) { const q = this.glance; q.t += dt; gs = q.s; gl = smooth(0, 0.16, q.t) * (1 - smooth(q.len, q.len + 0.20, q.t)); if (q.t > q.len + 0.22) this.glance = null; }
    // and once the ground is not where the foot thought it was
    let f = 0, low = 0, out = 0; if (this.trip) { const t = (this.trip.t += dt); f = smooth(0.05, 0.22, t) * (1 - smooth(0.30, 0.95, t)); low = smooth(0.10, 0.26, t) * (1 - smooth(0.34, 0.8, t)); out = smooth(0.09, 0.20, t) * (1 - smooth(0.42, 0.9, t)); if (t > 1) this.trip = null; }
    const n1 = noise2(b.t * 1.3, 91) * 5 * k, up = 9 * k, hun = 5 * k * run, lean = -5 * g;
    w.hips = [f * 9 + lean * 0.4, 0, 0]; w.sp1 = [hun * 0.4 + f * 8 + lean, gl * gs * 7, 0]; w.sp2 = [hun * 0.5 + f * 8 + lean, gl * gs * 9, 0]; w.chest = [hun * 0.3 + f * 4, gl * gs * 10, 0]; w.neck = [6 * k * (1 - gl) - f * 10, gl * gs * 24, 0]; w.head = [2 * k - f * 9, gl * gs * 32, 0];
    w.clavL = [0, 0, up + 4 * g]; w.clavR = [0, 0, -up - 4 * g];
    // hands: pumping higher at a run, in front of the face when it is close and he cannot get away, out to catch himself when he trips
    w.uarmL = [-8 * k * run - 44 * g - 46 * out + n1, 0, 6 * out - 4 * g]; w.uarmR = [-10 * k * run - 36 * g - 58 * out - n1, 0, -9 * out + 6 * g]; w.farmL = [-70 * g + 6 * out, 0, 0]; w.farmR = [-82 * g + 4 * out, 0, 0]; w.handL = [-22 * g - 30 * out, 0, 0]; w.handR = [-26 * g - 34 * out, 0, 0];
    n.with = w; n.low = 0.05 * g + 0.10 * low + 0.02 * k;
  }
  stumble() { if (!this.trip) this.trip = { t: 0 }; }
  end() { this.n.with = null; this.n.low = 0; this.k = this.g = this.gv = this.seen = 0; this.glance = this.trip = null; this.b.style.stride = this.s0; this.b.style.cvT = this.b.style.sdW = 0; this.on = false; }
}

// the board goes out of his hand with the first fright, turns over once and lies where it fell
export function dropBoard(g) {
  const c = g.clip, m = g.mate; if (m.noBoard || !c.visible || c.parent !== m.b.b.handL) return; m.noBoard = true; (c.home ||= { p: c.position.clone(), q: c.quaternion.clone() }); g.scene.attach(c); c.fall = { v: new THREE.Vector3(m.b.vel.x + Math.sin(m.b.yaw) * 0.5, 0.7, m.b.vel.z + Math.cos(m.b.yaw) * 0.5), w: new THREE.Vector3(R() * 5 - 2.5, R() * 3, 6), t: 0 };
}
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
export function fallBoard(g, dt) {
  const c = g.clip, F = c?.fall; if (!F) return; F.t += dt; F.v.y -= 9.81 * dt; c.position.addScaledVector(F.v, dt); const a = F.w.length(); if (a > 1e-3) c.quaternion.premultiply(Q.setFromAxisAngle(v.copy(F.w).divideScalar(a), a * dt));
  // the thin side of it is its x: lying flat, that points up
  v.copy(X).applyQuaternion(c.quaternion); const y = 0.02 + 0.15 * Math.sqrt(Math.max(0, 1 - v.y * v.y)); if (c.position.y < y) { c.position.y = y; if (F.v.y < -0.6) { F.v.y *= -0.22; F.v.x *= 0.5; F.v.z *= 0.5; F.w.multiplyScalar(0.45); g.sfx?.board(c.position, 0.7); } else { F.v.set(F.v.x * 0.8, 0, F.v.z * 0.8); F.w.multiplyScalar(0.7); Q.setFromUnitVectors(v, UP.set(0, v.y < 0 ? -1 : 1, 0)); c.quaternion.slerp(Q.multiply(c.quaternion), 1 - Math.exp(-dt * 14)); UP.set(0, 1, 0); if (F.t > 2) c.fall = null; } }
}
export function takeBoard(g) { const c = g.clip; if (!c?.home) return; c.fall = null; if (c.parent !== g.mate.b.b.handL) { g.mate.b.b.handL.add(c); c.position.copy(c.home.p); c.quaternion.copy(c.home.q); } }

// Marcus does not stand by. He comes round behind it, gets hold of its collar and hauls: f(body, dt) for mate.pose
export function haul(z, C) {
  const a = new THREE.Vector3(), s = { k: 0, next: 0.3, p: 0, v: 0 };
  return (b, dt) => {
    const near = smooth(1.05, 0.72, Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z)); s.k = damp(s.k, near, 9, dt); C.help = s.k; if ((s.next -= dt) < 0 && near > 0.5) { s.next = 0.45 + 0.6 * R(); s.v += 9; z.n.knock(-(z.pos.x - b.pos.x) * 0.5, -(z.pos.z - b.pos.z) * 0.5, 1, 0); } s.v += (-s.p * 90 - s.v * 11) * dt; s.p += s.v * dt; const A = b.add, k = s.k, p = s.p;
    b.look.yaw = clamp(wrap(Math.atan2(z.pos.x - b.pos.x, z.pos.z - b.pos.z) - b.yaw), -1, 1); b.look.pitch = 0.05; A.sp1 = [(10 - 16 * p) * k, 0, 0]; A.sp2 = [(8 - 18 * p) * k, 0, 0]; A.chest = [-8 * p * k, 0, 0]; A.neck = [6 * k, 0, 0]; b.crouchT = 0.28 * k; b.effort = 1; b.stand.L = [0.04, 0.16 * k]; b.stand.R = [0.05, -0.20 * k];
    for (const [h, n] of [[b.hand.L, 'clavL'], [b.hand.R, 'clavR']]) { z.b.boneWorld(n, a); h.p.copy(a); h.p.y += 0.02; h.p.x += (b.pos.x - a.x) * 0.16; h.p.z += (b.pos.z - a.z) * 0.16; h.q = null; h.grip = 0.85; h.pole = null; h.w = damp(h.w, k, 12, dt); }
  };
}
// down, when somebody shouts it: a knee, a hand on the ground, the other arm over the head. For hero.pose
export function cower(b, k) {
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), A = b.add; b.crouchT = 1 + 0.60 * k; b.stand.L = [-0.03 * k, 0.16 * k]; b.stand.R = [-0.05 * k, -0.40 * k]; A.hips = [-20 * k, 0, 0]; A.sp1 = [-4 * k, 0, 0]; A.sp2 = [0, 0, 0]; A.chest = [0, 0, 0]; A.neck = [14 * k, 0, 0]; A.head = [14 * k, 8 * k, 0]; A.clavL = [0, 0, 10 * k]; A.clavR = [0, 0, -12 * k];
  const L = b.hand.L, H = b.hand.R; L.q = null; L.pole = null; L.p.set(b.pos.x + c * 0.24 + s * 0.46, b.floor + 0.05, b.pos.z - s * 0.24 + c * 0.46); L.w = k; L.grip = 0.1; b.boneWorld('head', v); H.q = null; { const r = 0.04 + 0.14 * (1 - k); H.p.set(v.x - c * r, v.y + 0.17 + 0.10 * (1 - k), v.z + s * r); } H.w = k * 0.95; H.grip = 0.2; H.pole = (H.pole || new THREE.Vector3()).set(-c * 0.6 + s * 0.8, 0.1, s * 0.6 + c * 0.8); b.look.yaw = 0; b.look.pitch = 0.4;
}
