// One of them, loose among the shelves, dragging a box by its handle. It goes round and round; every few steps it stops,
// and while it stands still it listens. Its own noise covers yours; its silence does not.
import * as THREE from 'three';
import { cx } from '../mine/line.js';
import { Geo, MAT } from '../world/geo.js';
import { damp, clamp, smooth, wrap } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';
import { grope } from '../actor/ill.js';
import { drive } from './hero.js';
import { hold, palm } from './people.js';

const R = Math.random, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), K = Math.PI, a = V(), X = V(), Y = V(), Z = V(), m = new THREE.Matrix4();
// down one passage, round the end of the double row (clear of the piles on the floor), up the other, and the same way back: [across, along]
const WAY = [[1.34, -12.7], [1.34, -16.6], [1.00, -17.7], [1.00, -19.3], [1.34, -20.5], [0.98, -21.55], [0.1, -21.98], [-1.15, -21.6], [-1.34, -20.4], [-1.30, -12.5]];
export const ROUND = [...WAY.slice(1), ...WAY.slice(0, -1).reverse()];
const LONG = 0.454, HOLD = 0.40;      // from the edge on the floor to the handle; how high the handle is carried

export class Prowl {
  constructor(g, ghoul, box) { this.g = g; this.z = ghoul; this.box = box; this.ring = null; this.st = 'off'; this.T = V(); this.t = 0; this.heard = 0; this.grain = 0; }
  get pos() { return this.z.b.pos; }
  get listening() { return this.st === 'hark'; }
  start(x, z, yaw, leg = 0) {
    const b = this.z.b; this.z.hide(); this.z.st = 'prowl'; b.group.visible = true; b.place(cx(z) + x, 0, z, yaw); this.leg = leg; this.set('drag'); this.span = 3.2; this.heard = 0; this.box.visible = true; this.held = 1; this.T.set(b.pos.x - Math.sin(yaw) * 0.75, 0, b.pos.z - Math.cos(yaw) * 0.75); this.v = 0; this.face = 0; this.calm = 0; this.mark = null; this.at = false; this.want = null; this.reach = false; this.paw = 0; this.pawZ = undefined;
    if (!this.ring) { const G = new Geo(1e5), P = Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * K * 2) * 0.0132, 0, Math.sin(i / 24 * K * 2) * 0.0125]); G.path(P, 0.0021, { ...MAT.steel, c: [0.62, 0.42, 0.14], m: 1, r: 0.22 }, 8); this.ring = G.build(this.g.stage.up.mat, { dynamic: true }); this.ring.traverse((o) => { o.userData.noBake = true; o.frustumCulled = false; }); this.g.scene.add(this.ring); } this.ring.visible = true;
  }
  stop() { this.st = 'off'; this.z.hide(); if (this.ring) this.ring.visible = false; }
  set(st, span) { this.st = st; this.t = 0; if (span) this.span = span; }
  // how much of what the two of them do reaches it from where they are
  noise() {
    const g = this.g, h = g.hero, v = Math.hypot(h.b.vel.x, h.b.vel.z), d = Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z); return smooth(0.22, 1.3, v) * (h.crouch ? 0.45 : 1) * smooth(10, 2.2, d);
  }
  update(dt) {
    if (this.st === 'off') return; const { g, z } = this, b = z.b, A = b.add, H = g.hero, S = g.sfx; this.t += dt; const t = this.t; if (g.story.clinch?.z === z) { this.st = 'held'; this.held = 0; this.drop(dt); return; }
    if (this.st === 'held') { this.st = 'thrown'; this.t = 0; } if (this.st === 'thrown') { z.update(dt, H, []); if (z.st === 'chase' || z.st === 'rush') { z.st = 'prowl'; this.set('hunt'); this.calm = 2.4; } this.drop(dt); return; }
    for (const k in A) A[k] = [0, 0, 0]; b.hipOff.set(0, 0, 0); b.look.w = 1; const dx = H.pos.x - b.pos.x, dz = H.pos.z - b.pos.z, dist = this.dist = Math.hypot(dx, dz), toH = wrap(Math.atan2(dx, dz) - b.yaw), side = (p) => Math.sign(p.x - cx(p.z)) || 1;
    let wx = 0, wz = 0, yaw = b.yaw; const P = ROUND[this.leg % ROUND.length], go = (x, y, v) => { const ex = cx(y) + x - b.pos.x, ez = y - b.pos.z, l = Math.hypot(ex, ez) || 1; wx = ex / l * v; wz = ez / l * v; yaw = Math.atan2(ex, ez); return l; };
    if (this.st === 'drag') {
      // it pulls, the box catches, it pulls again
      const tug = 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.9 + noise2(t * 0.7, b.seed) * 1.4)); this.v = damp(this.v, 0.62 * tug * (this.want ? clamp((b.pos.z - this.want(H.pos.z)) * 1.3, 0.2, 1.5) : 1), 6, dt); if (go(P[0], P[1], this.v) < 0.25) this.leg++; if (this.mark !== null && b.pos.z < this.mark) { this.mark = null; this.at = true; this.span = 0; } this.heard = Math.max(0, this.heard - dt * 0.25); if (dist < 1.25 && side(b.pos) === side(H.pos) && Math.abs(toH) < 1.7) this.heard += dt * 2.2;
      b.look.yaw = damp(b.look.yaw, noise2(t * 0.5, b.seed + 3) * 0.35, 3, dt); b.look.pitch = 0.45; if (t > this.span) { this.set('hark', 2.4 + R() * 1.5); this.face = (R() - 0.5) * 1.6; S?.play(S.moans[(R() * S.moans.length) | 0], 0.28, b.boneWorld('head', a), { ref: 2, wet: 0.5, rate: 0.62 }); }
    } else if (this.st === 'hark') {
      // nothing moves but the head, and that moves like something being tuned
      this.v = 0; if (t > 0.9 && R() < dt * 0.9) this.face = clamp(this.face + (R() - 0.5) * 1.5, -1.2, 1.2); if (this.heard > 0.35) this.face = clamp(toH, -1.3, 1.3); b.look.yaw = damp(b.look.yaw, this.face, 7, dt); b.look.pitch = damp(b.look.pitch, -0.08, 4, dt); A.head = [0, 0, 13 * smooth(0.2, 0.7, t) * (this.face > 0 ? 1 : -1)]; this.heard += this.noise() * dt * 1.15; this.heard = Math.max(0, this.heard - dt * 0.10); if (t > this.span && this.heard < 0.5) this.set('drag', 3.4 + R() * 2.4);
    } else if (this.st === 'seen') {
      b.look.yaw = clamp(toH, -1.35, 1.35); b.look.pitch = -0.05; yaw = b.yaw + clamp(toH, -0.9, 0.9) * smooth(0.25, 0.6, t); this.held = 0; if (t > 0.62) this.set('hunt');
    } else if (this.st === 'hunt') {
      this.held = 0; this.calm = Math.max(0, this.calm - dt); const same = side(b.pos) === side(H.pos) || b.pos.z < -21.2 || b.pos.z > -11.6, v = (this.calm > 0 ? 0.25 : 2.55) * smooth(0, 0.7, t); if (same || H.pos.z > -11.4) { const l = dist || 1; wx = dx / l * v; wz = dz / l * v; yaw = Math.atan2(dx, dz); } else { const end = Math.abs(H.pos.z + 21) + Math.abs(b.pos.z + 21) < Math.abs(H.pos.z + 11.5) + Math.abs(b.pos.z + 11.5) ? -21.9 : -11.8; go(0, end, v); }
      b.look.yaw = clamp(toH, -1.2, 1.2); b.look.pitch = -0.1; b.jaw = 1; grope(b, dt, smooth(0, 0.35, t), smooth(1.5, 0.85, dist));
    }
    if ((this.st === 'drag' || this.st === 'hark') && this.heard > 1) { this.set('seen'); S?.play(S.growl[1], 1.2, b.boneWorld('head', a), { ref: 4, wet: 0.5 }); }
    const k = this.pull = damp(this.pull ?? 1, this.held ? 1 : 0, 6, dt); b.crouchT = this.st === 'hunt' ? 0.2 : 0.40 * k; if (this.st !== 'hunt') { const up = this.st === 'hark' ? 0.55 : 1; A.sp1 = [20 * k * (0.75 + 0.25 * up), 0, -7 * k]; A.sp2 = [21 * k * (0.75 + 0.25 * up), -9 * k, -7 * k]; A.chest = [11 * k * up, -14 * k, -4 * k]; A.uarmL = [-16, 0, 9]; A.farmL = [-38 - noise2(t * 1.1, 7) * 10, 0, 0]; hold(b, 'R', -0.25, 0.50, -0.05, k, [0.14, -0.77, 0.64], [0.05, 0.64, 0.77], 0.34); this.feel(dt); }
    drive(b, wx, wz, yaw, dt, { turn: this.st === 'hunt' ? 7 : 2.6, accel: this.st === 'hunt' ? 7 : 3 }); z.g.move(b, dt, 0.22, []); b.update(dt); this.drop(dt); { const F = g.stage.fallen, near = F.on && Math.hypot(b.pos.x - F.o.position.x, b.pos.z - F.o.position.z) < 0.78; if (near && !this.brushed) g.stage.knock((b.vel.z < 0 ? 1 : -1) * (0.45 + R() * 0.3), 0.5 + R() * 0.3); this.brushed = near; }
  }
  // the hand that has nothing to do finds the edge of a shelf and lies down on it
  feel(dt) {
    const b = this.z.b, H = b.hand.L, A = b.add; this.paw = damp(this.paw || 0, this.reach && this.st === 'hark' ? 1 : 0, this.reach ? 2.4 : 5, dt); const q = this.paw, s = smooth(0, 1, q); if (q < 0.01) { H.w = damp(H.w, 0, 8, dt); return; }
    const z = this.pawZ ??= b.pos.z - 0.10, n = noise2(this.t * 1.7, 31); H.p.set(cx(z) + 0.515 - 0.02 * s, 0.672 + 0.16 * (1 - s), z); palm(H, X.set(0, 1, 0.05), Y.set(1, 0.30 - 0.12 * s, 0.12)); H.w = s; H.free = 1; H.grip = 0.10 + 0.25 * (1 - s) + Math.max(0, n) * 0.10; H.pole = (H.pole || V()).set(0.3, -0.4, 0.8); for (const k of ['sp1', 'sp2']) A[k] = [A[k][0], A[k][1], A[k][2] + 17 * s]; A.chest = [A.chest[0], A.chest[1], A.chest[2] + 9 * s];
  }
  // the box: one edge on the boards, the other at the hand, always trailing; let go, it falls flat where it is
  drop(dt) {
    const b = this.z.b, T = this.T, o = this.box; let hy = HOLD; b.boneWorld('f2bR', a).add(b.boneWorld('f3bR', X)).multiplyScalar(0.5); if (this.held) { hy = clamp(a.y, 0.24, 0.43); this.hy = hy; const ex = a.x - T.x, ez = a.z - T.z, l = Math.hypot(ex, ez) || 1, L = Math.sqrt(Math.max(0.01, LONG * LONG - hy * hy)), mv = l - L; if (Math.abs(mv) > 0.001) { const s = mv > 0 ? mv : mv * 0.3; T.x += ex / l * s; T.z += ez / l * s; this.scrape(Math.abs(s) / Math.max(dt, 1e-4), dt); } this.dx = ex / l; this.dz = ez / l; }
    else { const was = this.hy ?? 0.4; this.vy = (this.vy || 0) + 9.8 * dt; this.hy = hy = Math.max(0.2145, was - this.vy * dt); if (hy <= 0.215 && was > 0.215) { this.vy = 0; this.g.sfx?.board(T, 1.1); } }
    const e = Math.asin(clamp(hy / LONG, 0, 1)) - 0.4933, s = Math.sin(e), c = Math.cos(e), ux = this.dx ?? 1, uz = this.dz ?? 0; X.set(ux * c, s, uz * c); Y.set(-ux * s, c, -uz * s); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z)); o.position.copy(T).addScaledVector(X, 0.2); if (this.held && hy < 0.43) this.hy = hy;
    if (this.ring?.visible) { const q = b.b.f3aL; this.ring.position.set(0, -0.021, 0).applyMatrix4(q.matrixWorld); q.getWorldQuaternion(this.ring.quaternion); }
  }
  // cardboard and tin over old boards: short, uneven, loudest when it breaks loose
  scrape(v, dt) {
    const S = this.g.sfx; if (!S) return; this.grain -= dt * clamp(v / 0.5, 0, 1.6); if (v < 0.06 || this.grain > 0) return;
    this.grain = 0.26 + R() * 0.16; S.put('drag', -25 + clamp(v * 9, 0, 5), this.T, { rate: 0.62 + R() * 0.22, wet: -3, vary: 2, ear3d: true }); if (R() < 0.2) S.board(this.T, 0.5);
  }
}
