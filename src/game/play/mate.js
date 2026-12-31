// ロウ: walks with you, not in front of you. Keeps a lead, matches your pace, stops and turns when you
// fall behind, glances at you when talking and at the pit when not, steps aside when bumped.
import * as THREE from 'three';
import { Body, HUMAN_STYLE } from '../actor/body.js';
import { drive, railTouch } from './hero.js';
import { damp, clamp, wrap, smooth } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

const v = new THREE.Vector3(), v2 = new THREE.Vector3();
export class Mate {
  constructor(geo, mat, ground) { this.b = new Body(geo, mat, { ...HUMAN_STYLE, armOut: 9, sway: 1.25, toeOut: 11 }, 11); this.g = ground; this.radius = 0.24; this.goal = null; this.lane = 0.36; this.lead = 1.35; this.talk = 0; this.wait = 0; this.act = null; this.t = 0; this.px = this.pz = 0; this.busy = false; this.clip = 1; this.hurt = 0; this.lookAt = null; }
  get pos() { return this.b.pos; }
  shoved(x, z) { this.px += x * 3; this.pz += z * 3; }
  update(dt, hero, others) {
    const b = this.b, h = hero.b; this.t += dt; this.talk = Math.max(0, this.talk - dt); let wx = 0, wz = 0, face = null;
    const dz = b.pos.z - h.pos.z, hs = Math.hypot(h.vel.x, h.vel.z);
    if (!this.busy) {
      if (this.goal) {
        // progress is measured along the tunnel; indoors the goal is a plain point
        const g = this.goal, along = g.z > b.pos.z, late = along && dz > 3.4, tx = g.free ? g.x : this.lane;
        this.wait = late ? Math.min(1, this.wait + dt * 2) : along && dz < 2.1 ? Math.max(0, this.wait - dt * 3) : this.wait;
        const target = g.free ? g.z : Math.min(g.z, Math.max(h.pos.z + this.lead + hs * 0.35, b.pos.z)), ex = tx - b.pos.x, ez = target - b.pos.z, d = Math.hypot(ex, ez), end = Math.hypot(g.x ?? tx - b.pos.x, g.z - b.pos.z);
        if (this.wait < 0.5 && d > 0.12) { const pace = g.free ? 1.35 : clamp(1.35 + (target - b.pos.z) * 0.9 + Math.max(0, hs - 1.5) * 0.8, 0.5, 3.3), k = Math.min(pace, d * 2.2); wx = ex / d * k; wz = ez / d * k; if (Math.abs(wz) < 0.15 && !g.free) wx *= 0.7; }
        if (g.free && d < 0.16 && g.yaw !== undefined) face = g.yaw; else if (!g.free && Math.hypot(wx, wz) < 0.12 && g.yaw !== undefined && Math.abs(g.z - b.pos.z) < 0.3) face = g.yaw; void end;
      }
      wx += this.px; wz += this.pz; this.px *= Math.exp(-dt * 6); this.pz *= Math.exp(-dt * 6);
      if (Math.hypot(wx, wz) > 0.25) face = Math.atan2(wx, wz); else if (this.wait > 0.5) face = Math.atan2(h.pos.x - b.pos.x, h.pos.z - b.pos.z);
      drive(b, wx, wz, face, dt, { turn: 5.2, accel: 3.6, decel: 4.6 }); this.g.move(b, dt, this.radius, others);
    }
    // attention
    let L = this.lookAt; if (!L && (this.talk > 0 && Math.sin(this.t * 0.9) > -0.25 || this.wait > 0.5)) L = h.boneWorld('head', v);
    if (L) { const p = b.b.head.matrixWorld.elements, dx = L.x - p[12], dy = L.y - p[13], dz2 = L.z - p[14], y = wrap(Math.atan2(dx, dz2) - b.yaw); b.look.yaw = clamp(y, -1.25, 1.25); b.look.pitch = -Math.atan2(dy, Math.hypot(dx, dz2)); } else { b.look.yaw = noise2(this.t * 0.33, 4) * 0.8; b.look.pitch = 0.16 + noise2(this.t * 0.27, 8) * 0.35; }
    // clipboard in the crook of the left arm; the pen hand checks it, or gestures while talking
    const A = b.add, c = this.clip, run = smooth(2, 3, Math.hypot(b.vel.x, b.vel.z)); A.uarmL = [-20 * c * (1 - run), 6 * c, 3 * c]; A.farmL = [-78 * c * (1 - run), -18 * c, 0]; A.handL = [-6 * c, 0, 0]; b.hand.L.grip = 0.3 + 0.42 * c;
    const ge = this.talk > 0 ? Math.max(0, noise2(this.t * 0.8, 12)) * 1.4 : 0, wr = this.write || 0; A.uarmR = [-26 * ge - 34 * wr, 0, -4 * ge + 8 * wr]; A.farmR = [-46 * ge - 62 * wr + Math.sin(this.t * 13) * 2 * wr, 26 * wr, 0];
    if (this.hurt > 0.01) { const k = this.hurt; A.uarmR = [-34 * k, 0, 18 * k]; A.farmR = [-88 * k, (40 - 46 * (this.show || 0)) * k, 0]; A.sp2 = [13 * k, 0, 0]; A.chest = [12 * k, 10 * k, 0]; A.uarmL = [-14 * k, 0, -2]; A.farmL = [-64 * k, 0, 0]; } else { A.sp2 = Z; A.chest = Z; }
    if (!this.busy) { const h2 = b.hand.L; if (this.hurt > 0.01) { b.boneWorld('ftwR', h2.p); h2.p.addScaledVector(v2.set(Math.sin(b.yaw), 0.1, Math.cos(b.yaw)), 0.055); h2.q = null; h2.grip = 0.75; h2.w = damp(h2.w, this.hurt * (1 - (this.show || 0)), 7, dt); h2.pole = null; } else if (h2.w > 0) h2.w = damp(h2.w, 0, 8, dt); }
    b.effort = damp(b.effort, this.hurt > 0 ? 0.8 : 0.15, 0.8, dt); if (!this.hurt && !this.busy && !wr && !ge) railTouch(b, 'R', dt, Math.hypot(b.vel.x, b.vel.z) < 2); else b.hand.R.w = damp(b.hand.R.w, 0, 8, dt);
    b.jaw = this.talk > 0 ? 0.3 + 0.3 * Math.sin(this.t * 17) : 0; b.update(dt);
  }
}
const Z = [0, 0, 0];
