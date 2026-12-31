// The player's body under control: weighty acceleration, planted reversals, a free hand that finds the
// rail or the wall, eyes that go where the camera looks, breath that follows effort.
import * as THREE from 'three';
import { Body, HUMAN_STYLE } from '../actor/body.js';
import { damp, clamp, wrap, smooth, sat } from '../actor/ik.js';
import { DECK, GAP, END } from '../world/level.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), m = new THREE.Matrix4();
export class Ground {
  constructor(lv) { this.lv = lv; this.doorShut = true; }
  free(x, z, r) {
    if (this.doorShut && z > -0.62 - r && z < 0.2 + r) return false;
    let ok = false;
    for (const [x0, x1, z0, z1] of this.lv.walk) if (x > x0 + r && x < x1 - r && z > z0 + r && z < z1 - r) { ok = true; break; }
    if (!ok) return false;
    for (const [x0, x1, z0, z1] of this.lv.solid) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return false;
    return true;
  }
  move(b, dt, r, others) {
    let nx = b.pos.x + b.vel.x * dt, nz = b.pos.z + b.vel.z * dt;
    for (const o of others) { const dx = nx - o.pos.x, dz = nz - o.pos.z, d = Math.hypot(dx, dz), R = r + (o.radius ?? 0.24); if (d < R && d > 1e-4) { nx += dx / d * (R - d) * 0.6; nz += dz / d * (R - d) * 0.6; o.shoved?.(-dx / d * (R - d), -dz / d * (R - d)); } }
    if (!this.free(nx, nz, r)) { if (this.free(nx, b.pos.z, r)) { nz = b.pos.z; b.vel.z *= 0.2; } else if (this.free(b.pos.x, nz, r)) { nx = b.pos.x; b.vel.x *= 0.2; } else { nx = b.pos.x; nz = b.pos.z; b.vel.multiplyScalar(0.1); } }
    b.pos.x = nx; b.pos.z = nz;
  }
}
// steer a body toward a wished velocity and heading with human limits
export function drive(b, wx, wz, face, dt, o = {}) {
  const sp = Math.hypot(b.vel.x, b.vel.z), ws = Math.hypot(wx, wz);
  const dot = sp > 0.3 && ws > 0.1 ? (b.vel.x * wx + b.vel.z * wz) / (sp * ws) : 1;
  const acc = dot < -0.3 ? 9.5 : ws < sp - 0.05 ? o.decel ?? 6.8 : o.accel ?? (sp < 0.5 ? 4.6 : 5.6);
  if (dot < -0.3 && sp > 0.8) { wx *= 0.05; wz *= 0.05; }                       // plant first, then go the other way
  let dx = wx - b.vel.x, dz = wz - b.vel.z; const d = Math.hypot(dx, dz), st = acc * dt; if (d > st) { dx *= st / d; dz *= st / d; }
  b.vel.x += dx; b.vel.z += dz;
  if (face !== null) {
    const e = wrap(face - b.yaw), max = (o.turn ?? 7.5) * (sp > 2.4 ? 0.62 : 1); b.wy ??= 0;
    const want = clamp(e * 9, -max, max); b.wy += clamp(want - b.wy, -46 * dt, 46 * dt); b.yaw = wrap(b.yaw + b.wy * dt);
  } else b.wy = 0;
}
// a hand laid on the rail or a wall beside the body
export function railTouch(b, side, dt, want) {
  const h = b.hand[side], s = side === 'L' ? 1 : -1; let k = 0;
  if (want) {
    const fz = Math.cos(b.yaw), sx = Math.sign(s * fz) || 1;                    // which rail is on that side
    const on = b.pos.z > 1.2 && b.pos.z < END - 1, rx = sx * (DECK + 0.03), d = Math.abs(rx - b.pos.x), torn = sx > 0 && b.pos.z > GAP[0] - 0.7 && b.pos.z < GAP[1] + 0.5;
    if (on && !torn && d < 0.78 && Math.abs(fz) > 0.55) {
      k = 1 - smooth(0.62, 0.78, d); const f = Math.sign(fz), z = b.pos.z + f * 0.24;
      v.set(rx, 1.106, z);
      // palm down, fingers wrapped outward and a little forward
      const Y = w.set(-sx * 0.82, 0.24, -f * 0.55).normalize().clone(), X = new THREE.Vector3(0, s, 0).addScaledVector(Y, -Y.y * s).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
      h.q = (h.q || new THREE.Quaternion()).slerp(new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(X, Y, Z)), h.w < 0.05 ? 1 : 1 - Math.exp(-dt * 10)); h.pole = null; h.grip = damp(h.grip, 0.55, 8, dt);
      if (h.w < 0.05) h.p.copy(v); else h.p.lerp(v, 1 - Math.exp(-dt * 13));
    }
  }
  h.w = damp(h.w, k, k > h.w ? 5 : 7, dt); if (k === 0) h.grip = damp(h.grip, 0.3, 5, dt);
}

export class Hero {
  constructor(geo, mat, ground) { this.b = new Body(geo, mat, HUMAN_STYLE, 3); this.g = ground; this.light = false; this.crouch = false; this.locked = false; this.lookAt = null; this.radius = 0.24; this.maxZ = 1e3; }
  get pos() { return this.b.pos; }
  update(dt, inp, cam, others, o = {}) {
    const b = this.b; let mag = Math.min(1, Math.hypot(inp.x, inp.y));
    if (inp.crouch && !this.locked) this.crouch = !this.crouch;
    if (inp.run && mag > 0.6 && this.crouch) this.crouch = false;
    b.crouchT = this.crouch ? 1 : 0; const run = inp.run && mag > 0.6 && !this.crouch && !inp.focus && !o.noRun; this.running = run;
    let top = this.crouch ? 0.95 : run ? 3.45 : inp.focus ? 0.95 : 1.62; if (o.slow) top *= o.slow;
    if (this.locked) mag = 0;
    const a = cam.yaw, s = Math.sin(a), c = Math.cos(a), l = mag > 0.02 ? Math.hypot(inp.x, inp.y) : 1;
    const wx = (s * inp.y - c * inp.x) / l * mag * top, wz = (c * inp.y + s * inp.x) / l * mag * top;
    let face = null; if (mag > 0.05) face = inp.focus ? a : Math.atan2(wx, wz); else if (inp.focus) face = a; else if (Math.abs(wrap(a - b.yaw)) > 1.5 && cam.idle < 0.6) face = a;
    if (!this.locked) { drive(b, wx, wz, face, dt, { accel: run ? 5.2 : undefined }); this.g.move(b, dt, this.radius, others); if (b.pos.z > this.maxZ) { b.pos.z += (this.maxZ - b.pos.z) * Math.min(1, dt * 14); if (b.vel.z > 0) b.vel.z *= Math.exp(-dt * 16); } } else b.vel.multiplyScalar(Math.exp(-dt * 9));
    // eyes: the thing of interest if there is one in front, else where the camera points
    let ly = wrap(a - b.yaw), lp = cam.pitch; const L = this.lookAt;
    if (L) { b.boneWorld('head', v); w.copy(L).sub(v); const y = wrap(Math.atan2(w.x, w.z) - b.yaw); if (Math.abs(y) < 1.6) { ly = y; lp = -Math.atan2(w.y, Math.hypot(w.x, w.z)); } }
    b.look.yaw = Math.abs(ly) > 2.3 ? 0 : ly; b.look.pitch = lp;
    const sp = Math.hypot(b.vel.x, b.vel.z); b.effort = damp(b.effort, o.strain ?? (sp > 2.6 ? 0.85 : 0.12), sp > 2.6 || o.strain ? 0.35 : 0.16, dt);
    if (!o.handsBusy) for (const side of ['L', 'R']) railTouch(b, side, dt, !run && sp < 2.2 && !this.locked);
    b.update(dt);
  }
}
