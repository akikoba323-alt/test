// Over-the-shoulder camera. The pivot trails the body with weight; arm length, shoulder offset and lens
// follow what the player is doing; walls push it in fast and let it out slowly; staged moments blend
// out of and back into the player's own view without a cut. pitch > 0 looks down.
import * as THREE from 'three';
import { damp, clamp, Spring, smooth, wrap } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

//               arm, shoulder, rise, vertical fov
const MODES = {
  walk: [1.85, 0.47, 0.04, 46], run: [2.3, 0.45, 0.0, 47], crouch: [1.62, 0.46, 0.06, 44], focus: [1.02, 0.44, 0.05, 33],
  indoor: [1.48, 0.41, 0.02, 46], vista: [2.75, 0.72, 0.30, 52], squeeze: [1.25, 0.20, 0.10, 50], cage: [1.05, 0.34, 0.06, 50], talk: [1.55, 0.52, 0.0, 38],
};
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), w3 = new THREE.Vector3(), w4 = new THREE.Vector3(), w5 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const SWING = [0.2, -0.2, 0.42, -0.42, 0.68, -0.68], ACROSS = [1, 0.42, -0.14, -0.55, -1], FEEL = [0.10, 0.20, 0.32, 0.46, 0.62], AHEAD = [0.04, 0.10, 0.17, 0.25, 0.34], IN = 3.6;

// from one framing to the next as one move: starts with the speed the view already has, ends at rest
const Q5 = (u, x0, v0, T) => { const u3 = u * u * u, u4 = u3 * u, u5 = u4 * u; return x0 * (1 - 10 * u3 + 15 * u4 - 6 * u5) + v0 * T * (u - 6 * u3 + 8 * u4 - 3 * u5); };
class Travel {
  constructor() { this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.f = 40; this.of = new THREE.Vector3(); this.ov = new THREE.Vector3(); this.ax = new THREE.Vector3(1, 0, 0); this.an = 0; this.av = 0; this.ff = 0; this.t = 9; this.T = 1; this.v = new THREE.Vector3(); this.on = false; this.dq = new THREE.Quaternion(); this.lp = new THREE.Vector3(); this.st = new THREE.Vector3(); }
  // the place on the way `ahead` seconds from now, if where it is going stays put
  at(P, ahead) { const u = Math.min(1, (this.t + ahead) / this.T); w2.copy(P).lerp(this.st, Q5(u, 1, 0, this.T)).addScaledVector(this.ov, Q5(u, 0, 1, this.T)); if (this.bow) w2.addScaledVector(this.bow, 16 * (u * (1 - u)) ** 2); return w2; }
  step(P, O, F, next, dt, T, slow = 1, most = 3.0, rush = 1, folk = null, solid = null) {
    if (!this.on) { this.p.copy(P); this.q.copy(O); this.f = F; this.t = 9; this.T = 1; this.v.set(0, 0, 0); this.on = true; this.lp.copy(this.p); return; }
    if (next) {
      // from where it was towards where the goal is now: a goal that swings round meanwhile does not fling the view outwards
      this.st.copy(this.p); this.of.copy(this.p).sub(P); this.ov.copy(this.v); this.dq.copy(O).invert().premultiply(this.q); if (this.dq.w < 0) this.dq.set(-this.dq.x, -this.dq.y, -this.dq.z, -this.dq.w); this.an = 2 * Math.acos(Math.min(1, this.dq.w)); const s = Math.sqrt(Math.max(1e-12, 1 - this.dq.w * this.dq.w)); this.ax.set(this.dq.x / s, this.dq.y / s, this.dq.z / s); if (this.an < 1e-4) this.ax.set(1, 0, 0);
      // a straight line through somebody's chest becomes a way round them
      this.bow = (this.bow || new THREE.Vector3()).set(0, 0, 0); { const dx = P.x - this.p.x, dz = P.z - this.p.z, l = Math.hypot(dx, dz); if (l > 0.5) for (const q of folk || []) { const t = ((q.x - this.p.x) * dx + (q.z - this.p.z) * dz) / (l * l); if (t < 0.08 || t > 0.92) continue; const nx = -dz / l, nz = dx / l, off = (this.p.x + dx * t - q.x) * nx + (this.p.z + dz * t - q.z) * nz, need = 0.52 - Math.abs(off); if (need > 0) { const w = Math.max(0.35, 16 * (t * (1 - t)) ** 2), m = need / w * (off >= 0 ? 1 : -1); if (Math.abs(m) > this.bow.length()) this.bow.set(nx * m, 0, nz * m); } } if (this.bow.length() > 0.9) this.bow.setLength(0.9); }
      if (solid) { // and a line through a wall or a frame swings out until it is clear
        const dx = P.x - this.p.x, dz = P.z - this.p.z, l = Math.hypot(dx, dz) || 1, b0 = this.bow.clone(), cost = (bx, bz, by = 0) => { let n = 0; for (let i = 1; i < 12; i++) { const u = i / 12, e = 1 - Q5(u, 1, 0, 1), w = 16 * (u * (1 - u)) ** 2; const y = this.p.y + (P.y - this.p.y) * e + by * w; if (solid(this.p.x + dx * e + bx * w, y, this.p.z + dz * e + bz * w)) n += 3; for (const q of folk || []) if (y < (q.y ?? 0) + 1.96 && Math.hypot(this.p.x + dx * e + bx * w - q.x, this.p.z + dz * e + bz * w - q.z) < 0.40) n += 0.5; } return n; };
        let best = cost(b0.x, b0.z); if (best > 0) for (const m of [0.35, 0.65, 0.95]) for (const s of [1, -1]) { const x = -dz / l * m * s, z = dx / l * m * s, n = cost(x, z) + m * 0.2; if (n < best) { best = n; this.bow.set(x, 0, z); } }
        if (best > 0.5) for (const y of [0.4, 0.62]) { const n = cost(0, 0, y) + 0.3 + y; if (n < best) { best = n; this.bow.set(0, y, 0); } }   // no way past him on either side: over his head
      }
      this.ff = this.f - F; this.t = 0; this.T = T ?? clamp((0.95 + this.of.length() * 0.42 + this.an * 0.35) * slow, 0.42, most);
    }
    this.t += dt * rush; const u = Math.min(1, this.t / this.T), k = Q5(u, 1, 0, this.T), kv = Q5(u, 0, 1, this.T);
    this.p.copy(P).lerp(this.st, k).addScaledVector(this.ov, kv); if (this.bow && u < 1) this.p.addScaledVector(this.bow, 16 * (u * (1 - u)) ** 2); this.q.setFromAxisAngle(this.ax, this.an * k).multiply(O); this.f = F + this.ff * k; if (dt > 0) this.v.copy(this.p).sub(this.lp).divideScalar(dt); this.lp.copy(this.p);
  }
}

export class ShoulderCam {
  constructor(cam, blockers, opt) {
    this.cam = cam; this.box = blockers; this.opt = opt;
    this.yaw = 0; this.pitch = 0.05; this.side = 1; this.sideS = 1; this.t = 0; this.idle = 9; this.trauma = 0; this.stage = 0; this.shot = null; this.first = true;
    this.pivot = new THREE.Vector3(); this.sh = new THREE.Vector3(); this.cur = [...MODES.indoor]; this.dist = 1.6;
    this.trip = new Travel(); this.y = new Spring(2.1, 0.9); this.kick = new Spring(4.2, 0.32); this.kickR = new Spring(3.6, 0.35); this.roll = new Spring(1.8, 0.8);
  }
  carry(dy, dz = 0) { const R = this.trip; for (const p of [this.pivot, this.sh, this.cam.position, this.shot?.pos, this.shot?.look, R.p, R.lp, R.st]) if (p) { p.y += p === this.pivot ? 0 : dy; p.z += dz; } this.y.x += dy; }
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
  // how far along from a (free) to c one can go without being inside anything
  out(a, c, r) { const B = this.box; if (!B.solidAt || !B.solidAt(c.x, c.y, c.z, r)) return 1; let lo = 0, hi = 1; for (let i = 0; i < 9; i++) { const m = (lo + hi) * 0.5; if (B.solidAt(a.x + (c.x - a.x) * m, a.y + (c.y - a.y) * m, a.z + (c.z - a.z) * m, r)) hi = m; else lo = m; } return lo; }
  // is there a wall between the two? Stepping aside for somebody in a doorway must not put the lens behind the boards
  walled(o, p) { const B = this.box; if (!B.solidAt) return false; const d = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z); for (let t = 0.25; t < d; t += 0.07) { const k = t / d; if (B.solidAt(o.x + (p.x - o.x) * k, o.y + (p.y - o.y) * k, o.z + (p.z - o.z) * k, 0.01)) return true; } return false; }
  // out of the other people's faces: step round them, towards the side the view is already on
  clear(p, r) { for (const q of this.folk || []) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4 && p.y - q.y < 2.0) { const k = (r - d) / d; p.x += dx * k; p.z += dz * k; } } }
  // somebody stands between: the lens goes no further back than in front of them (from o along d, L at most); one who stands right at his back does not count
  ahead(o, d, L) { let m = L; for (const q of this.folk || []) { const dx = q.x - o.x, dz = q.z - o.z, t = dx * d.x + dz * d.z; if (t < 0.9 || t > L + 0.45 || o.y + d.y * t - q.y > 2.1) continue; m = Math.min(m, t - 0.44 + smooth(0.24, 0.46, Math.abs(dx * d.z - dz * d.x)) * L); } return m; }
  // is somebody other than the player standing there?
  body(x, z, r) { for (const q of this.folk || []) if (Math.hypot(x - q.x, z - q.z) < 0.24 + r) return true; return false; }
  // can the head be seen from where the arm would end?
  sees(o, c, back, want) { const x = c.x + back.x * want, y = c.y + back.y * want, z = c.z + back.z * want, n = 9; let k = 0; for (let i = 1; i < n; i++) { const t = i / n; if (!this.body(x + (o.x - x) * t, z + (o.z - z) * t, 0.05) && !this.box.solidAt(x + (o.x - x) * t, y + (o.y + 0.06 - y) * t, z + (o.z - z) * t, 0.05) && !this.box.thin(x + (o.x - x) * t, y + (o.y + 0.06 - y) * t, z + (o.z - z) * t, 0.04)) k++; } return k / (n - 1); }
  update(dt, body, mode, inp, extra) {
    this.t += dt; this.folk = extra.folk; this.box.sift?.(body.pos.z);
    const shakeK = this.opt.shake, sp = Math.hypot(body.vel.x, body.vel.z);
    { // the story may point the view somewhere; it turns there, it is not simply there
      const j = wrap(this.yaw - (this.lY ?? this.yaw)), jp = this.pitch - (this.lP ?? this.pitch); if (this.first || this.stage > 0.985) this.oY = this.oP = this.vY = this.vP = 0; else if (Math.abs(j) + Math.abs(jp) > 1e-3) { this.oY = wrap((this.oY || 0) - j); this.oP = (this.oP || 0) - jp; }
      const w = 4.2, e = Math.exp(-w * dt), f = (o, v) => { const k = this[v] + w * this[o]; this[o] = (this[o] + k * dt) * e; this[v] = (this[v] - w * k * dt) * e; }; this.oY ||= 0; this.oP ||= 0; this.vY ||= 0; this.vP ||= 0; f('oY', 'vY'); f('oP', 'vP'); }
    // between the carrier and the rock there is no room to go round him: the view gives only so far to either side and comes back,
    // and it opens again when the lens itself is out, not when he is
    const sqH = this.box.squeeze?.(body.pos.z) ?? 0; this.outT = sqH > 0.05 ? 0 : (this.outT ?? 9) + dt; const sqC = (this.box.squeeze?.(this.cam.position.z) ?? 0) * (1 - smooth(0.7, 1.5, this.outT));   // if he stops right behind it he gets his view back all the same
    let inY = inp.yaw, inP = inp.pitch;
    if (sqH > 0.05 || (this.slot && sqC > 0.05)) {
      if (!this.slot) { this.slot = Math.cos(this.yaw - this.box.axis(body.pos.z)) < 0 ? 2 : 1; this.behind = (this.behind || new THREE.Vector3()).set(0, 0, 0); } 
      // as far back as he can still be seen from: round the corner of the tail it closes up
      const way = this.slot === 2 ? -1 : 1, hy = body.pos.y + 1.55, full = Math.min(1.3, this.cur[0]); let far = full; for (; far > 0.72; far -= 0.09) { const p = this.box.trail({ x: body.pos.x + body.vel.x * 0.2, z: body.pos.z + body.vel.z * 0.2 }, far, way, w5); let clear = true; for (let i = 1; i < 9 && clear; i++) clear = !this.box.solidAt(p.x + (body.pos.x - p.x) * i / 9, hy, p.z + (body.pos.z - p.z) * i / 9, 0.03); if (clear) break; }
      this.railL = damp(this.railL ?? full, far, far < (this.railL ?? full) ? 7 : 3, dt); const R = this.box.trail(body.pos, this.railL, way, this.behind), ax = Math.atan2(body.pos.x - R.x, body.pos.z - R.z) - this.sideS * 0.10; const open = (k, w) => w + (Math.PI - w) * (1 - smooth(0.05, 0.35, k)), lim = Math.min(open(sqH, 0.30), open(sqC, 0.22)), d = wrap(this.yaw - ax), over = Math.abs(d) - lim;
      if (d * inY > 0) { const left = clamp(1 - over / 0.30, 0, 1); inY = over > 0 ? inY * left : Math.sign(inY) * Math.min(Math.abs(inY), -over + 0.16); } if (over > 0) this.yaw = wrap(this.yaw - Math.sign(d) * Math.min(over * (1 - Math.exp(-dt * 6)), 1.9 * dt)); else if (this.idle > 0.15) this.yaw = wrap(this.yaw - d * (1 - Math.exp(-dt * 3 * smooth(0.15, 0.5, this.idle) * smooth(0.5, 1, Math.max(sqH, sqC)))));
      const pl = 0.42 + (1 - smooth(0.05, 0.9, sqH)) * 0.6, po = Math.abs(this.pitch) - pl; if (this.pitch * inP > 0) inP *= clamp(1 - po / 0.2, 0, 1); if (po > 0) this.pitch -= Math.sign(this.pitch) * Math.min(po * (1 - Math.exp(-dt * 6)), 1.2 * dt);
      if (mode !== 'vista' && mode !== 'cage' && (sqH > 0.4 || sqC > 0.3)) mode = 'squeeze';
    } else this.slot = 0;
    this.yaw = wrap(this.yaw + inY); this.pitch = clamp(this.pitch + inP, -0.98, 1.02);
    this.idle = Math.abs(inp.yaw) + Math.abs(inp.pitch) > 1e-4 ? 0 : this.idle + dt;
    // the view may be suggested, never forced: only while the player's hand is off it
    if (extra.lookAt && this.idle > 0.7) {
      const g = smooth(0.7, 2.0, this.idle) * (extra.lookK ?? 1);
      a.copy(extra.lookAt).sub(this.sh); const near = smooth(0.5, 1.1, Math.hypot(a.x, a.z));   // aim through the shoulder point, so close things do not spin the view
      if (near > 0) this.yaw = wrap(this.yaw + wrap(Math.atan2(a.x, a.z) - this.yaw) * (1 - Math.exp(-dt * 1.15 * g * near)));
      this.pitch += (clamp(-Math.atan2(a.y, Math.max(0.8, Math.hypot(a.x, a.z))), -0.5, 0.5) - this.pitch) * (1 - Math.exp(-dt * g * near));
    }
    { // for thumbs: the view comes round by itself, slowly for a slant, 69 degrees a second for straight across, and eases in and out
      const go = extra.follow && !extra.lookAt && !extra.shot && this.idle > 0.25 && sp > 0.5, d = go ? wrap(Math.atan2(body.vel.x, body.vel.z) - this.yaw) : 0, g = Math.abs(d) * 57.2958, r = g < 45 ? g / 3 : g < 90 ? 15 + (g - 45) * 1.2 : 69 + (g - 90) * 0.055;
      this.fw = damp(this.fw || 0, go ? Math.sign(d) * r / 57.2958 * extra.follow : 0, this.idle > 0 ? 5 : 30, dt); this.yaw = wrap(this.yaw + this.fw * dt); if (go) this.pitch += (0.08 - this.pitch) * (1 - Math.exp(-dt * 0.35 * smooth(0.25, 1.5, this.idle) * extra.follow));
    }
    const M = MODES[mode] || MODES.walk, rate = mode === 'focus' ? 9 : mode === 'vista' ? 1.5 : 3.6;
    for (let i = 0; i < 4; i++) this.cur[i] = this.first ? M[i] : damp(this.cur[i], M[i], rate, dt);
    this.sideS = damp(this.sideS, this.side, 7, dt);

    const k = this.first ? 1 : 1 - Math.exp(-dt * 9.5);
    const ve = this.ve ||= { x: 0, z: 0 }, kv = this.first ? 1 : 1 - Math.exp(-dt * 11); ve.x += (body.vel.x - ve.x) * kv; ve.z += (body.vel.z - ve.z) * kv;   // he may be stopped dead, the lens may not
    this.pivot.x += (body.pos.x + ve.x * 0.075 - this.pivot.x) * k; this.pivot.z += (body.pos.z + ve.z * 0.075 - this.pivot.z) * k;
    const h = body.pos.y + 1.50 - body.crouch * 0.46 + (body.hipY - 0.95) * 0.04;
    if (this.first) { this.y.x = h; this.y.v = 0; this.first = false; this.fresh = true; }
    const py = this.y.step(h, dt);

    for (const s of body.steps) { this.kick.v -= (0.05 + s.speed * 0.06) * shakeK; this.kickR.v += (s.side === 'L' ? 1 : -1) * (0.05 + s.speed * 0.03) * shakeK; }
    const kx = this.kick.step(0, dt), kr = this.kickR.step(0, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.1);
    const tr = this.trauma * this.trauma * shakeK, hand = (0.0009 + sp * 0.0002 + body.effort * 0.0006) * shakeK, n = (s, f) => noise2(this.t * f, s);
    this.lY = this.yaw; this.lP = this.pitch; const ry = this.yaw + this.oY + n(1, 0.55) * hand + n(11, 9) * tr * 0.035, rp = this.pitch + this.oP + n(2, 0.6) * hand * 0.9 - kx * 0.035 + n(12, 10) * tr * 0.045;
    const rr = this.roll.step(clamp(-body.yawRate * sp * 0.0016, -0.02, 0.02), dt) + n(3, 0.4) * hand * 0.5 + kr * 0.012 + n(13, 8) * tr * 0.05;
    q.setFromEuler(e.set(-rp, ry + Math.PI, rr));

    // arm: pivot -> shoulder -> camera
    const RR = this.rr = damp(this.rr ?? 0.13, mode === 'squeeze' ? 0.06 : 0.13, 6, dt);   // how much room the lens wants; beside the carrier there is not that much
    const asp = this.cam.aspect, narrow = clamp(asp / 1.45, 0.4, 1);   // on an upright telephone he stands nearer to the middle
    const own = mode === 'vista' || mode === 'cage' || mode === 'squeeze' ? 0 : 1; this.own = damp(this.own ?? own, own, 3.6, dt);   // his own wishes for distance and width, where the place leaves a choice
    const [dist0, side0, up, fov0] = this.cur, dist = dist0 * (1 + 0.05 * (this.opt.dist || 0) * this.own), fov = fov0 + 1.2 * (this.opt.wide || 0) * (0.4 + 0.6 * this.own), side = side0 * narrow, down = smooth(0.2, 1.0, this.pitch), upk = smooth(-0.1, -0.9, this.pitch);
    a.set(this.pivot.x, py, this.pivot.z); const reset = this.kS === undefined || this.fresh; this.fresh = false;
    const back = w1.set(0, 0, 1).applyQuaternion(q), side1 = w2.set(1, 0, 0).applyQuaternion(q).multiplyScalar(side * this.sideS * (1 - upk * 0.25)), rise = up + down * 0.22 - upk * 0.12, want = dist * (1 - upk * 0.28);
    // over the shoulder when there is room, closer in behind the head through a door: asked a moment ahead of the body, so the view is already there
    const bk = this.bk ||= new THREE.Vector3(), arm = (k, o, tw = 0) => {
      bk.copy(back); if (tw) bk.applyAxisAngle(UP, tw); b.copy(side1).multiplyScalar(k); b.y += rise; const L = b.length(); if (L < 1e-3) { c.copy(o); return this.ray(c, bk, want, RR); }
      b.divideScalar(L); const f = this.ray(o, b, L, RR); c.copy(o).addScaledVector(b, f); return Math.min(this.ray(c, bk, want, RR), this.ahead(c, bk, want)) * (0.4 + 0.6 * f / L) * (0.55 + 0.45 * this.sees(o, c, bk, want));
    };
    let best = 1, top = -9; const o2 = w3.set(a.x + body.vel.x * 0.38, a.y, a.z + body.vel.z * 0.38); const crowd = (this.folk || []).some((q) => Math.hypot(q.x - a.x, q.z - a.z) < 2.3); for (const k of crowd ? [1, 0.7, 0.42, 0.14, -0.14, -0.55, -1] : [1, 0.7, 0.42, 0.14, -0.14]) { const s0 = Math.min(arm(k, a), sp > 0.3 ? arm(k, o2) + 0.25 * want : 9) / want - Math.abs(k - (this.kS ?? 1)) * 0.05 - (1 - k) * 0.22; if (s0 > top) { top = s0; best = k; } if (k === 1 && s0 > 0.93) break; }
    // too little room straight back: the arm swings round him, the view stays where the player holds it, and he stays in the picture
    let swing = 0; if (top < (this.tight ? 0.84 : 0.72)) {
      this.tight = true; const was = this.tw || 0, half = Math.min(0.50, 0.8 * Math.max(0.34, Math.tan(fov * Math.PI / 360) * asp)); top -= 0.10 * Math.abs(was);
      for (const tw of SWING) for (const k of ACROSS) {
        if (Math.abs(side * this.sideS * k + want * Math.sin(tw)) > half * want * Math.cos(tw)) continue;
        const s0 = Math.min(arm(k, a, tw), sp > 0.3 ? arm(k, o2, tw) + 0.25 * want : 9) / want - Math.abs(k - (this.kS ?? 1)) * 0.05 - (1 - k) * 0.16 - Math.abs(tw) * 0.22 - Math.abs(tw - was) * 0.10;
        if (s0 > top + 0.02) { top = s0; best = k; swing = tw; }
      }
    } else this.tight = false;
    this.twT = reset ? swing : damp(this.twT ?? 0, swing, 9, dt); this.tw = reset ? swing : damp(this.tw ?? 0, this.twT, 6.5, dt); bk.copy(back).applyAxisAngle(UP, this.tw);
    this.kS = reset ? best : damp(this.kS, this.kT = damp(this.kT ?? best, best, 9, dt), 6, dt); if (reset) this.kT = best;
    b.copy(side1).multiplyScalar(this.kS); b.y += rise; const L = b.length(); b.divideScalar(L); const lat = this.ray(a, b, L, RR) / L; this.latS = reset ? lat : lat < this.latS ? Math.max(lat, damp(this.latS, lat, 16, dt) - 0.01) : damp(this.latS, lat, 4, dt);
    c.copy(a).addScaledVector(b, L * this.latS); this.sh.copy(c);
    // feelers to both sides, further out on the side the view is turning to: the arm is short before the post comes, not when it is there
    const yr = this.yr = damp(this.yr ?? 0, reset ? 0 : wrap(ry - (this.lry ?? ry)) / dt, 20, dt); this.lry = ry; let free = Math.min(this.ray(c, bk, want, RR), this.ahead(c, bk, want));
    if (!this.slot) for (const s of [1, -1]) { const lead = Math.max(0, yr * s) * 0.08; for (const d of FEEL) { if (d > lead + 0.10) break; const pen = Math.max(0, d - lead) * want * 2; if (pen < free) { w4.copy(bk).applyAxisAngle(UP, d * s); free = Math.min(free, this.ray(c, w4, want, RR) + pen, this.ahead(c, w4, want) + pen); } } }
     this.dist = reset ? free : Math.max(free, damp(this.dist, free, free < this.dist ? 13 : 2.6, dt) - (free < this.dist ? dt * 0.4 : 0)); if (free > this.dist) this.dist = reset ? free : damp(this.dist, free, 2.6, dt);
    c.addScaledVector(bk, Math.max(0.28, this.dist));
    // in the squeeze it does not hang behind the view but comes after him on the way he came
    this.rail = reset ? 0 : damp(this.rail || 0, this.slot && Math.max(sqH, sqC) > 0.3 ? 1 : 0, 3.6, dt); if (this.rail > 0.004 && this.behind) { const k = this.rail * this.rail * (3 - 2 * this.rail); c.x += (this.behind.x - c.x) * k; c.z += (this.behind.z - c.z) * k; c.y += (py + up + Math.sin(this.pitch) * dist * 0.8 - c.y) * k; }
    if (this.box.solidAt) {   // never inside anything: give way before the wall is there, and come back slowly
      a.set(body.pos.x, py + 0.08, body.pos.z); const far = (r) => { if (!this.box.solidAt(c.x, c.y, c.z, r)) return 1; let lo = 0, hi = 1; for (let i = 0; i < 8; i++) { const m = (lo + hi) * 0.5; if (this.box.solidAt(a.x + (c.x - a.x) * m, a.y + (c.y - a.y) * m, a.z + (c.z - a.z) * m, r)) hi = m; else lo = m; } return lo; };
      const soft = far(Math.min(0.10, RR)), hard = far(0.03), was = reset ? soft : this.free, l = Math.max(0.3, Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z)); this.free = Math.max(damp(was, soft, soft < was ? 16 : 3, dt), 0); if (this.free > hard) this.free = Math.max(hard, was - 7 * dt / l); if (this.free < 0.999) c.lerp(a, 1 - this.free);
    }
    { const x = c.x, z = c.z; this.box.aside?.(c, 0.24); this.clear(c, 0.52); if (this.box.solidAt?.(c.x, c.y, c.z, 0.08) || ((c.x !== x || c.z !== z) && this.walled(w4.set(body.pos.x, py + 0.08, body.pos.z), c))) { c.x = x; c.z = z; } }
    { // whatever happens around it, the view itself never hops: in the player's frame the lens has a top speed, and weight
      const l = w1.copy(c).sub(a).applyQuaternion(q3.copy(q).invert()), m = this.loc ||= l.clone(), vv = this.lv ||= new THREE.Vector3(); const bp = this.bp ||= { x: body.pos.x, z: body.pos.z, u: 0, w: 0 }, bu = (body.pos.x - bp.x) / dt, bw = (body.pos.z - bp.z) / dt; if (reset || !(dt > 0) || Math.hypot(bu, bw) > 9) { bp.u = body.vel.x; bp.w = body.vel.z; } else { const du = bp.u - bu, dw = bp.w - bw; if (Math.hypot(du, dw) < 6) vv.add(w2.set(du, 0, dw).multiplyScalar(smooth(1.3, 1.9, m.length())).applyQuaternion(q3)); bp.u = bu; bp.w = bw; } bp.x = body.pos.x; bp.z = body.pos.z;   // stopped dead against something: the lens carries on and comes to rest
      if (reset) { vv.set(0, 0, 0); this.pull = 0; }
      else {
        // where it is now, carried on by the turning view and the walking body: when something comes, it gives way before it is there
        const ml = Math.max(0.3, m.length()), whirl = Math.abs(yr) > 0.6; let need = 1; if (this.box.solidAt && !(this.rail > 0.5)) for (const t of AHEAD) {
          const o = w4.copy(m).applyQuaternion(q), k = yr * t, cs = Math.cos(k), sn = Math.sin(k), x = o.x * cs + o.z * sn, z = o.z * cs - o.x * sn; w5.set(a.x + body.vel.x * t, a.y, a.z + body.vel.z * t);
          need = Math.min(need, (whirl ? this.ray(w5, o.set(x / ml, o.y / ml, z / ml), ml, 0.05) / ml : this.out(w5, o.set(w5.x + x, a.y + o.y, w5.z + z), 0.03)) + t * IN / ml);
        }
        if (need < 1) { const L = Math.max(0.25, ml * need); if (l.length() > L) l.setLength(L); } this.pull = damp(this.pull || 0, need < 1 ? 1 : 0, need < 1 ? 60 : 8, dt);
        const d = l.distanceTo(m), k = Math.min(4.6 + 1.4 * this.pull, Math.sqrt(2 * (26 + 60 * this.pull) * d), d / dt) / Math.max(d, 1e-6), wv = w2.copy(l).sub(m).multiplyScalar(k).sub(vv), g = wv.length(), most = (42 + 42 * this.pull) * dt; if (g > most) wv.multiplyScalar(most / g); vv.add(wv); if (vv.length() * dt >= d && g <= most) vv.setLength(d / dt || 0); l.copy(m).addScaledVector(vv, dt);
      }
      c.copy(l).applyQuaternion(q).add(a); const f = this.out(a, c, 0.012); if (f < 1) { c.lerp(a, 1 - f); l.copy(c).sub(a).applyQuaternion(q3); } m.copy(l);
    }

    // the player's own view and every staged one are stations of the same journey: what changes is where it is going
    const st = extra.shot, now = st || null; let next = now !== this.at; if (next && now && this.at && !st.cut && now.pos.distanceTo(this.lsP) < 0.2 && now.look.distanceTo(this.lsL) < 0.3) next = false;   // the same framing, moving along with what it shows
    this.at = now; if (now) { (this.lsP ||= new THREE.Vector3()).copy(now.pos); (this.lsL ||= new THREE.Vector3()).copy(now.look); } if (st) this.shot = st; this.cutNow = !!(next && (st ? st.cut : this.snap)); if (next) this.snap = false; if (this.cutNow || reset) this.trip.on = false;
    this.stage = st?.cut && (next || this.stage > 0.99) ? st.w ?? 1 : !st && this.cutNow ? 0 : damp(this.stage, st ? st.w ?? 1 : 0, st ? st.rate ?? 3 : extra.release ?? 2.2, dt);
    let F = fov; if (st) {
      a.copy(st.look).sub(st.pos).normalize(); const at = w4.copy(st.pos); if (this.box.solidAt?.(at.x, at.y, at.z, 0.02)) { let t = 0.02; while (t < 0.34 && this.box.solidAt(st.pos.x + a.x * t, st.pos.y + a.y * t, st.pos.z + a.z * t, 0.03)) t += 0.02; if (t < 0.34) at.addScaledVector(a, t); }   // the people stood otherwise than planned: out of the wall, along the line of sight
      q2.setFromEuler(e.set(Math.asin(clamp(a.y, -1, 1)), Math.atan2(-a.x, -a.z), st.roll || 0));
      if (st.w !== undefined && st.w < 1) { c.lerp(at, st.w); q.slerp(q2, st.w); F += ((st.fov ?? fov) - F) * st.w; } else { c.copy(at); q.copy(q2); F = st.fov ?? fov; }
    }
    const w0 = this.w0 ||= new THREE.Vector3(); w0.copy(c); this.trip.step(c, q, F, next, dt, st?.move, clamp(2.3 / (st ? st.rate ?? 3 : extra.release ?? 2.2), 0.32, 1.7), st ? 3.0 : clamp(1.5 + (this.trip.p.distanceTo(c) - 2.2) * 0.35, 1.5, 2.6), st ? 1 : 1 + Math.max(0, sp - 0.6) * 0.3 * (1 - 0.7 * (this.way?.k || 0) * smooth(1.6, 2.5, Math.abs(this.way?.arc || 0))), [...(this.folk || []), body.pos], this.box.solidAt ? (x, y, z) => this.box.solidAt(x, y, z, 0.07) : null);   // handing the view back does not keep a running player waiting
    c.copy(this.trip.p); q.copy(this.trip.q); F = this.trip.f;
    // from one side of him to the other the way back goes round his shoulder, not through his head; also when the player whirls the view about meanwhile
    const R = this.trip, home = !st && R.t < R.T, W = this.way ||= { arc: 0, in: 1.5, k: 0 }, mid = (w) => {
      const x0 = R.st.x - body.pos.x, z0 = R.st.z - body.pos.z, r1 = Math.hypot(w0.x - body.pos.x, w0.z - body.pos.z), r0 = Math.hypot(x0, z0), t0 = Math.atan2(x0, z0); return (k, arc, tight) => { const g = (r1 + (r0 - r1) * k) * (1 - tight * k * (1 - k)), t = t0 + arc * (1 - k); w.x = body.pos.x + Math.sin(t) * g; w.z = body.pos.z + Math.cos(t) * g; return w; }; };
    if (home) {
      const arc = wrap(Math.atan2(w0.x - body.pos.x, w0.z - body.pos.z) - Math.atan2(R.st.x - body.pos.x, R.st.z - body.pos.z));
      if (next) { W.arc = arc; W.k = 0; W.asked = false; } else W.arc = arc + Math.PI * 2 * Math.round((W.arc - arc) / (Math.PI * 2));
      if (!W.asked && Math.abs(W.arc) > 1.6) {
        W.asked = true; W.in = 1.5; const far = Math.hypot(R.st.x - body.pos.x, R.st.z - body.pos.z) > 2.6; W.k = far ? 0 : 1; if (this.box.solidAt && !far) {   // from far away the straight line is the shorter one, and it keeps clear of him anyway

          const go = mid(w5); let least = 1.6; W.k = 0; for (const [A, tight, cost] of [[arc, 1.5, 0], [arc, 2.3, 0.3], [arc - Math.sign(arc) * Math.PI * 2, 1.5, 0.4], [arc - Math.sign(arc) * Math.PI * 2, 2.3, 0.7]]) { if (Math.abs(A) > 4.2 || (!next && A !== arc)) continue; let n = cost; for (let i = 1; i < 12; i++) { go(i / 12, A, tight); if (this.box.solidAt(w5.x, R.st.y + (w0.y - R.st.y) * (1 - i / 12), w5.z, 0.05)) n++; } if (n < least) { least = n; W.arc = A; W.in = tight; W.k = 1; } }
          if (W.k && next) R.bow?.set(0, 0, 0);
        }
      }
    }
    const round = (p, s) => { const w = W.k * smooth(1.6, 2.5, Math.abs(W.arc)); if (w <= 0) return p; mid(w5)(Q5(Math.min(1, (R.t + s) / R.T), 1, 0, R.T), W.arc, W.in); p.x += (w5.x - p.x) * w; p.z += (w5.z - p.z) * w; return p; };
    if (home) round(c, 0);
    const give = (f, l) => { const x = this.f2 ??= 1, v0 = this.v2 || 0, wv = clamp((f - x) * (f < x ? 20 : 4), -6.5 / l, 3 / l), dv = 80 / l * dt; this.v2 = v0 + clamp(wv - v0, -dv, dv); this.f2 = clamp(x + this.v2 * dt, 0, 1); if (this.f2 === 1 || this.f2 === 0) this.v2 = 0; };   // it has weight here as well
    if (!st && this.trip.t < this.trip.T && this.box.solidAt) {   // on the way back to the player the view keeps out of the walls as well
      let f = 1; w1.set(body.pos.x, py + 0.08, body.pos.z); for (const s of [0, 0.10, 0.20, 0.30]) f = Math.min(f, this.out(w1, round(R.at(w0, s), s), 0.07));   // where it is, and where it will be in a moment
      give(f, Math.max(0.5, Math.hypot(c.x - body.pos.x, c.z - body.pos.z))); } else give(1, 1.5); if (this.f2 < 0.999) c.lerp(w1.set(body.pos.x, py + 0.08, body.pos.z), 1 - this.f2);
    if (!st) { const px = c.x, pz = c.z; this.clear(c, 0.46); if (this.box.solidAt?.(c.x, c.y, c.z, 0.08) || ((c.x !== px || c.z !== pz) && this.walled(w4.set(body.pos.x, py + 0.08, body.pos.z), c))) { c.x = px; c.z = pz; } let gx = (c.x - px - (this.ax || 0)) * 12, gz = (c.z - pz - (this.az || 0)) * 12; { const g = Math.hypot(gx, gz), m = Math.min(1, 3 / (g + 1e-6)); gx = gx * m - (this.avx || 0); gz = gz * m - (this.avz || 0); const g2 = Math.hypot(gx, gz), m2 = Math.min(1, 36 * dt / (g2 + 1e-6)); this.avx = (this.avx || 0) + gx * m2; this.avz = (this.avz || 0) + gz * m2; } this.ax = (this.ax || 0) + this.avx * dt; this.az = (this.az || 0) + this.avz * dt; c.x = px + this.ax; c.z = pz + this.az; w1.set(body.pos.x, py + 0.08, body.pos.z); const go = this.trip.t < this.trip.T, want3 = this.out(w1, c, go ? 0.03 : 0.05), must = go ? 1 : this.out(w1, c, 0.022); this.f3 = Math.min(must, damp(this.f3 ?? 1, want3, want3 < (this.f3 ?? 1) ? 18 : 3, dt)); if (this.f3 < 0.9995) c.lerp(w1, 1 - this.f3); } else if (this.cutNow) { this.ax = this.az = this.avx = this.avz = 0; this.f3 = 1; } else { const e1 = Math.exp(-dt * 7); this.avx = this.avz = 0; this.ax = (this.ax || 0) * e1; this.az = (this.az || 0) * e1; c.x += this.ax; c.z += this.az; this.f3 = 1 - (1 - (this.f3 ?? 1)) * e1; if (this.f3 < 0.9995) c.lerp(w1.set(body.pos.x, py + 0.08, body.pos.z), 1 - this.f3); }   // on the move the soft giving way above is enough; a hop would show more
    if (this.stage > 0.01) q.multiply(q2.setFromEuler(e.set((n(5, 0.7) * 0.006 * shakeK + n(12, 10) * tr * 0.03) * this.stage, (n(6, 0.6) * 0.006 * shakeK + n(11, 9) * tr * 0.025) * this.stage, (n(7, 0.5) * 0.006 * shakeK + n(13, 8) * tr * 0.04) * this.stage)));
    if (Math.tan(F * Math.PI / 360) * asp < 0.34) F = Math.atan(0.34 / asp) * 360 / Math.PI;   // and the picture never gets narrower than this
    this.cam.position.copy(c); this.cam.quaternion.copy(q); w1.set(0, 0, -1).applyQuaternion(q); this.seen = Math.atan2(w1.x, w1.z);
    if (Math.abs(this.cam.fov - F) > 0.01) { this.cam.fov = F; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld(true);
  }
  forward(out) { return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); }
}
