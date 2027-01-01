// Over-the-shoulder camera. The pivot trails the body with weight; arm length, shoulder offset and lens
// follow what the player is doing; walls push it in fast and let it out slowly; staged moments blend
// out of and back into the player's own view without a cut. pitch > 0 looks down.
import * as THREE from 'three';
import { damp, clamp, Spring, smooth, wrap } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

//               arm, shoulder, rise, vertical fov
const MODES = {
  walk: [1.80, 0.46, 0.04, 47], run: [2.3, 0.40, -0.02, 52], crouch: [1.62, 0.46, 0.06, 44], focus: [1.02, 0.44, 0.05, 33],
  indoor: [1.62, 0.40, 0.02, 46], vista: [2.75, 0.72, 0.30, 52], squeeze: [1.25, 0.20, 0.10, 50], cage: [1.05, 0.34, 0.06, 50], talk: [1.55, 0.52, 0.0, 38],
};
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();

export class ShoulderCam {
  constructor(cam, blockers, opt) {
    this.cam = cam; this.box = blockers; this.opt = opt;
    this.yaw = 0; this.pitch = 0.05; this.side = 1; this.sideS = 1; this.t = 0; this.idle = 9; this.trauma = 0; this.stage = 0; this.shot = null; this.first = true;
    this.pivot = new THREE.Vector3(); this.sh = new THREE.Vector3(); this.cur = [...MODES.indoor]; this.dist = 1.6;
    this.y = new Spring(2.1, 0.9); this.kick = new Spring(4.2, 0.32); this.kickR = new Spring(3.6, 0.35); this.roll = new Spring(1.8, 0.8);
  }
  carry(dy, dz = 0) { for (const p of [this.pivot, this.sh, this.cam.position, this.shot?.pos, this.shot?.look]) if (p) { p.y += p === this.pivot ? 0 : dy; p.z += dz; } this.y.x += dy; }
  // where the player will be looking when the staged view lets go
  view(yaw, pitch = 0.05) { this.yaw = yaw; this.pitch = pitch; this.idle = 0; }
  shake(t) { this.trauma = Math.min(1, this.trauma + t); }
  // shortest free distance from o along d against the blockers grown by r
  ray(o, d, L, r) {
    if (this.box.ray) return this.box.ray(o, d, L, r);
    let best = L;
    for (const [x0, x1, y0, y1, z0, z1] of this.box()) {
      let t0 = 0, t1 = best, hit = true;
      for (const [p, v, lo, hi] of [[o.x, d.x, x0 - r, x1 + r], [o.y, d.y, y0 - r, y1 + r], [o.z, d.z, z0 - r, z1 + r]]) {
        if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) { hit = false; break; } continue; }
        let u = (lo - p) / v, w = (hi - p) / v; if (u > w) [u, w] = [w, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) { hit = false; break; }
      }
      if (hit && t0 > 0) best = Math.min(best, t0);
    }
    return best;
  }
  update(dt, body, mode, inp, extra) {
    this.t += dt;
    const shakeK = this.opt.shake, sp = Math.hypot(body.vel.x, body.vel.z);
    this.yaw = wrap(this.yaw + inp.yaw); this.pitch = clamp(this.pitch + inp.pitch, -0.98, 1.02);
    this.idle = Math.abs(inp.yaw) + Math.abs(inp.pitch) > 1e-4 ? 0 : this.idle + dt;
    // the view may be suggested, never forced: only while the player's hand is off it
    if (extra.lookAt && this.idle > 0.7) {
      const g = smooth(0.7, 2.0, this.idle) * (extra.lookK ?? 1);
      a.copy(extra.lookAt).sub(this.sh); const near = smooth(0.5, 1.1, Math.hypot(a.x, a.z));   // aim through the shoulder point, so close things do not spin the view
      if (near > 0) this.yaw = wrap(this.yaw + wrap(Math.atan2(a.x, a.z) - this.yaw) * (1 - Math.exp(-dt * 1.15 * g * near)));
      this.pitch += (clamp(-Math.atan2(a.y, Math.max(0.8, Math.hypot(a.x, a.z))), -0.5, 0.5) - this.pitch) * (1 - Math.exp(-dt * g * near));
    } else if (extra.follow && this.idle > 1.1 && sp > 0.5) {
      const d = wrap(Math.atan2(body.vel.x, body.vel.z) - this.yaw);
      if (Math.abs(d) < 2.2) this.yaw = wrap(this.yaw + d * (1 - Math.exp(-dt * 0.9 * extra.follow)));
      this.pitch += (0.1 - this.pitch) * (1 - Math.exp(-dt * 0.35 * extra.follow));
    }
    const M = MODES[mode] || MODES.walk, rate = mode === 'focus' ? 9 : mode === 'vista' ? 1.5 : 3.6;
    for (let i = 0; i < 4; i++) this.cur[i] = this.first ? M[i] : damp(this.cur[i], M[i], rate, dt);
    this.sideS = damp(this.sideS, this.side, 7, dt);

    const k = this.first ? 1 : 1 - Math.exp(-dt * 9.5);
    this.pivot.x += (body.pos.x + body.vel.x * 0.075 - this.pivot.x) * k; this.pivot.z += (body.pos.z + body.vel.z * 0.075 - this.pivot.z) * k;
    const h = body.pos.y + 1.50 - body.crouch * 0.46 + (body.hipY - 0.95) * 0.12;
    if (this.first) { this.y.x = h; this.y.v = 0; this.first = false; }
    const py = this.y.step(h, dt);

    for (const s of body.steps) { this.kick.v -= (0.05 + s.speed * 0.06) * shakeK; this.kickR.v += (s.side === 'L' ? 1 : -1) * (0.05 + s.speed * 0.03) * shakeK; }
    const kx = this.kick.step(0, dt), kr = this.kickR.step(0, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.1);
    const tr = this.trauma * this.trauma * shakeK, hand = (0.0022 + sp * 0.0009 + body.effort * 0.0025) * shakeK, n = (s, f) => noise2(this.t * f, s);
    const ry = this.yaw + n(1, 0.55) * hand + n(11, 9) * tr * 0.035, rp = this.pitch + n(2, 0.6) * hand * 0.9 - kx * 0.035 + n(12, 10) * tr * 0.045;
    const rr = this.roll.step(clamp(-body.yawRate * sp * 0.0016, -0.02, 0.02), dt) + n(3, 0.4) * hand * 0.5 + kr * 0.012 + n(13, 8) * tr * 0.05;
    q.setFromEuler(e.set(-rp, ry + Math.PI, rr));

    // arm: pivot -> shoulder -> camera
    const [dist, side, up, fov] = this.cur, down = smooth(0.2, 1.0, this.pitch), upk = smooth(-0.1, -0.9, this.pitch);
    a.set(this.pivot.x, py, this.pivot.z);
    b.set(1, 0, 0).applyQuaternion(q).multiplyScalar(side * this.sideS * (1 - upk * 0.25)); b.y += up + down * 0.22 - upk * 0.12;
    const L = b.length(); b.divideScalar(L);
    c.copy(a).addScaledVector(b, this.ray(a, b, L, 0.15));
    this.sh.copy(c); b.set(0, 0, 1).applyQuaternion(q);
    const free = this.ray(c, b, dist * (1 - upk * 0.28), 0.15);
    this.dist = Math.min(damp(this.dist, free, free < this.dist ? 26 : 3.2, dt), free + 0.02);
    c.addScaledVector(b, Math.max(0.28, this.dist));
    if (this.box.solidAt?.(c.x, c.y, c.z, 0.06)) { a.set(body.pos.x, py + 0.08, body.pos.z); for (let i = 1; i <= 10 && this.box.solidAt(c.x, c.y, c.z, 0.06); i++) c.lerp(a, i / 10); }   // never inside anything

    const st = extra.shot; if (st) this.shot = st;
    this.stage = st?.cut ? st.w ?? 1 : damp(this.stage, st ? st.w ?? 1 : 0, st ? st.rate ?? 3 : extra.release ?? 2.2, dt);
    let F = fov;
    if (this.shot && this.stage > 0.002) {
      const S = this.shot, s = this.stage * this.stage * (3 - 2 * this.stage);
      a.copy(S.look).sub(S.pos).normalize();
      q2.setFromEuler(e.set(Math.asin(clamp(a.y, -1, 1)) + n(5, 0.7) * 0.006 * shakeK + n(12, 10) * tr * 0.03, Math.atan2(-a.x, -a.z) + n(6, 0.6) * 0.006 * shakeK + n(11, 9) * tr * 0.025, (S.roll || 0) + n(7, 0.5) * 0.006 * shakeK + n(13, 8) * tr * 0.04));
      c.lerp(S.pos, s); q.slerp(q2, s); F += ((S.fov ?? fov) - F) * s;
    }
    this.cam.position.copy(c); this.cam.quaternion.copy(q);
    if (Math.abs(this.cam.fov - F) > 0.01) { this.cam.fov = F; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld(true);
  }
  forward(out) { return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); }
}
