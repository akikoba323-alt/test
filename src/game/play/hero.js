// The player's body under control: weighty acceleration, planted reversals, a free hand that finds the
// rail or the wall, eyes that go where the camera looks, breath that follows effort.
import * as THREE from 'three';
import { Body, HUMAN_STYLE } from '../actor/body.js';
import { damp, clamp, wrap, smooth, sat } from '../actor/ik.js';
import { cx, yawAt } from '../mine/drift.js';
import { Ramp } from '../actor/alive.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), m = new THREE.Matrix4();
// How quickly a body changes its speed (m/s², the fast ones above 2.2 m/s), how sharply the push itself sets in (jerk, m/s³),
// how quickly it settles on the wished speed (ease, 1/s), and how it turns (turn rad/s, spin rad/s²).
// Measured on people: 1.4 s to walking speed, 1.1 to 1.6 s to stand still again, 1.1 to 1.35 s into a run, turns of 140 to 270 degrees a second.
// The player has to feel an answer at once. His numbers give what was measured on The Last of Us Part II: walking in under 0.3 s, a stop
// within 0.2 m, 63 % of the run after 0.2 s and 90 % after 0.37 s, out of the run in 0.45 s and 0.8 m. The weight is in what the body does.
export const PLAYER = { accel: 8, decel: 7.5, fastAccel: 13, fastDecel: 7.5, jerk: 170, ease: 11, fastEase: 8, turn: 6.2, spin: 36 };
export const PEOPLE = { accel: 1.7, decel: 2.3, fastAccel: 3.0, fastDecel: 3.3, jerk: 16, ease: 5.5, fastEase: 5.5, turn: 3.0, spin: 13, first: true };
// the speed at which somebody comes up to a place d metres away and stops on it
export const arrive = (d, top) => Math.min(top, d * 2.2, Math.sqrt(2.6 * d));
// steer a body toward a wished velocity and heading with human limits
export function drive(b, wx, wz, face, dt, o = PLAYER) {
  const sp = Math.hypot(b.vel.x, b.vel.z); if (o.first && face !== null && sp < 1.3) { const e = Math.cos(face - b.yaw), k = 1 - (1 - smooth(-0.3, 0.8, e)) * 0.85 * (1 - smooth(0.7, 1.3, sp)); wx *= k; wz *= k; }   // from standing he turns first and then goes: who sets off backwards while he is still turning trips over his own feet
  const ws = Math.hypot(wx, wz);
  const dot = sp > 0.3 && ws > 0.1 ? (b.vel.x * wx + b.vel.z * wz) / (sp * ws) : 1, W = b.wish ||= { x: 0, z: 0 }, slow = dot < -0.3 || ws < sp - 0.05;
  W.x = wx; W.z = wz;
  if (o.jerk) {
    const fast = smooth(1.8, 2.8, Math.max(sp, ws)), most = W.a = slow ? o.decel + (o.fastDecel - o.decel) * fast : o.accel + (o.fastAccel - o.accel) * fast, ease = W.e = o.ease + (o.fastEase - o.ease) * fast;
    if (dot < -0.3 && sp > 0.8) { wx *= 0.05; wz *= 0.05; }                       // plant first, then go the other way
    let ax = (wx - b.vel.x) * ease, az = (wz - b.vel.z) * ease; const a = Math.hypot(ax, az); if (a > most) { ax *= most / a; az *= most / a; }
    ax -= W.ax || 0; az -= W.az || 0; const j = Math.hypot(ax, az), m = o.jerk * dt; if (j > m) { ax *= m / j; az *= m / j; }
    W.ax = (W.ax || 0) + ax; W.az = (W.az || 0) + az; b.vel.x += W.ax * dt; b.vel.z += W.az * dt;
    if (ws < 0.01 && sp < 0.03) { b.vel.x = b.vel.z = W.ax = W.az = 0; }
  } else {
    const acc = dot < -0.3 ? 9.5 : slow ? o.decel ?? 6.8 : o.accel ?? (sp < 0.5 ? 4.6 : 5.6); W.a = acc; W.e = 0;
    if (dot < -0.3 && sp > 0.8) { wx *= 0.05; wz *= 0.05; } W.x = wx; W.z = wz;
    let dx = wx - b.vel.x, dz = wz - b.vel.z; const d = Math.hypot(dx, dz), st = acc * dt; if (d > st) { dx *= st / d; dz *= st / d; }
    b.vel.x += dx; b.vel.z += dz;
  }
  if (face !== null) {
    const e = b.turnTo = wrap(face - b.yaw), max = (o.turn ?? 7.5) * (sp > 2.4 ? 0.62 : 1), spin = o.spin ?? 46; b.wy ??= 0;
    const want = Math.sign(e) * Math.min(Math.abs(e) * 9, max, Math.sqrt(1.3 * spin * Math.abs(e))); b.wy += clamp(want - b.wy, -spin * dt, spin * dt); b.yaw = wrap(b.yaw + b.wy * dt);
  } else if (o.spin) { b.turnTo = 0; b.wy = (b.wy || 0) * Math.exp(-dt * 12); b.yaw = wrap(b.yaw + b.wy * dt); } else b.wy = b.turnTo = 0;
}
// a hand trailed along the rock on whichever side is close enough
export function wallTouch(b, side, dt, want) {
  const h = b.hand[side], s = side === 'L' ? 1 : -1; let k = 0;
  if (want) {
    const a = yawAt(b.pos.z), f = Math.cos(b.yaw - a), sx = Math.sign(s * f) || 1, off = b.pos.x - cx(b.pos.z), d = 2.36 - sx * off;      // which wall is on that side, and how far
    if (Math.abs(f) > 0.6 && d < 0.66 && (b.pos.z > 3.2 || (b.pos.z < -50 && b.pos.z > -56))) {
      k = 1 - smooth(0.50, 0.66, d); const fz = Math.sign(f), z = b.pos.z + fz * 0.20, nx = -sx * Math.cos(a), nz = sx * Math.sin(a);
      v.set(cx(z) + sx * 2.34, 1.16 + Math.sin(z * 2.3) * 0.05, z); const Y = w.set(-Math.sin(a) * fz * 0.55, -0.8, -Math.cos(a) * fz * 0.55).normalize().clone(), X = new THREE.Vector3(nx, 0, nz).addScaledVector(Y, -(nx * Y.x + nz * Y.z)).normalize().multiplyScalar(s), Z = new THREE.Vector3().crossVectors(X, Y);
      h.q = (h.q || new THREE.Quaternion()).slerp(new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(X, Y, Z)), h.w < 0.05 ? 1 : 1 - Math.exp(-dt * 10)); h.pole = null; h.grip = damp(h.grip, 0.12, 8, dt);
      if (h.w < 0.05) h.p.copy(v); else h.p.lerp(v, 1 - Math.exp(-dt * 12));
    }
  }
  h.w = damp(h.w, k, k > h.w ? 4 : 7, dt); h.plan = k > 0.5 || (b.touch?.[side] && k > 0.12) ? 1 : 0; (b.touch ||= {})[side] = h.plan; if (k === 0) h.grip = damp(h.grip, 0.3, 5, dt);
}

const Z0 = [0, 0, 0], AUTO = { ...PLAYER, accel: 2.6, decel: 3.0, turn: 4.0, spin: 20, first: true };   // when the story walks him
export class Hero {
  constructor(geo, mat, ground) { this.b = new Body(geo, mat, { ...HUMAN_STYLE, skull: 1.05 }, 3); this.b.mine = true; this.g = ground; this.light = false; this.crouch = false; this.locked = false; this.lookAt = null; this.radius = 0.24; this.auto = null; this.pose = null; this.pk = 0; this.sq = 0; }
  // walk by yourself to a mark and face something; done() when there
  go(x, z, yaw) { this.auto = { x, z, yaw, t: 0 }; }
  get there() { const A = this.auto, b = this.b; return !A || (Math.hypot(A.x - b.pos.x, A.z - b.pos.z) < 0.13 && Math.abs(wrap(A.yaw - b.yaw)) < 0.16) || A.t > 5; }
  get pos() { return this.b.pos; }
  // clothes: every outfit is a mesh on the same bones
  outfit(list) { this.fits = list; this.wear(0); }
  wear(i) { this.fit = i; this.fits.forEach((q, k) => { q.visible = k === i; }); this.b.mesh = this.fits[i]; this.b.shut = i ? 0 : 2.35; this.b.mask = i > 0; }
  update(dt, inp, cam, others, o = {}) {
    const b = this.b; let mag = Math.min(1, Math.hypot(inp.x, inp.y));
    if (inp.crouch && !this.locked) { this.crouch = !this.crouch; this.held = this.crouch && inp.run; }   // going down at a run: the run key has to be let go before it stands him up again
    if (!inp.run) this.held = false; if (inp.run && !this.held && !this.locked && mag > 0.6 && this.crouch) this.crouch = false;
    b.crouchT = this.crouch ? 1 : this.stoop || 0; const run = inp.run && mag > 0.6 && !this.crouch && !inp.focus && !o.noRun; this.running = run;
    const sq = this.sq = this.g.squeeze(b.pos.z); let top = this.crouch ? 0.95 : run ? 3.35 : inp.focus ? 0.95 : 1.55; if (o.slow) top *= o.slow; top *= 1 - sq * 0.58;
    if (this.locked) mag = 0;
    // forward is where the picture looks. While a staged view hands back to him that is not yet where his own will look: a push that
    // starts meanwhile goes by the picture, one held since before keeps its way
    const a = cam.yaw, busy = Math.abs(wrap((cam.seen ?? a) - a)) > 0.03; if (Math.hypot(inp.x, inp.y) < 0.05) this.bySight = busy; const m0 = this.bySight && busy ? cam.seen : a;
    const s = Math.sin(m0), c = Math.cos(m0), l = mag > 0.02 ? Math.hypot(inp.x, inp.y) : 1;
    let wx = (s * inp.y - c * inp.x) / l * mag * top, wz = (c * inp.y + s * inp.x) / l * mag * top;
    if (mag > 0.05 && b.pos.z > 29.6 && b.pos.z < 40.6) {   // in the squeeze there is only on and back: the push is taken along the gap, and the feet find the way round its corners
      const ya = this.g.axis(b.pos.z), on = wx * Math.sin(ya) + wz * Math.cos(ya), at = this.way ||= { x: 0, z: 0 }, k = this.g.lead(b.pos, Math.sign(on) || 1, at) * smooth(0.1, 0.5, Math.abs(on) / (mag * top));
      if (k > 0.01) { const dx = at.x - b.pos.x, dz = at.z - b.pos.z, d = Math.hypot(dx, dz) || 1, v = Math.min(Math.max(Math.abs(on), 0.55 * mag * top), on < 0 ? Math.sqrt(2.2 + 7 * Math.max(0, b.pos.z - 39.7)) : 9); wx += (dx / d * v - wx) * k; wz += (dz / d * v - wz) * k; }
    }
    let face = null; if (mag > 0.05) face = inp.focus ? a : Math.atan2(wx, wz); else if (inp.focus) face = a; else if (this.light && Math.abs(wrap(a - b.yaw)) > 1.5 && cam.idle < 0.6) face = a;   // standing, he can be looked at from every side; only with the lamp on does he turn to where it points
    if (sq > 0.5) face = yawAt(b.pos.z) - Math.PI / 2;                          // chest to the armour, back to the rock
    if (this.auto) { const A = this.auto, dx = A.x - b.pos.x, dz = A.z - b.pos.z, d = Math.hypot(dx, dz), k = arrive(d, 1.25); A.t += dt; drive(b, d > 0.05 ? dx / d * k : 0, d > 0.05 ? dz / d * k : 0, d > 0.45 ? Math.atan2(dx, dz) : A.yaw, dt, AUTO); this.g.move(b, dt, this.radius - sq * 0.07, []); } else if (!this.locked) { wz = this.g.upTo(b, wz); drive(b, wx, wz, face, dt); this.g.move(b, dt, this.radius - sq * 0.07, others); } else b.vel.multiplyScalar(Math.exp(-dt * 9));
    // eyes: the thing of interest if there is one in front, else where the camera points
    let ly = wrap(a - b.yaw), lp = cam.pitch; const L = this.lookAt?.boneWorld ? this.lookAt.boneWorld('head', this.gz ||= new THREE.Vector3()) : this.lookAt;      // a place, or somebody: then it is their face
    if (L) { b.boneWorld('head', v); w.copy(L).sub(v); const y = wrap(Math.atan2(w.x, w.z) - b.yaw); if (Math.abs(y) < (this.far ? 2.1 : 2.3)) { ly = y; lp = -Math.atan2(w.y, Math.hypot(w.x, w.z)); this.far = false; } else this.far = true; } const held = L && !this.far; if (!L) this.far = false;
    b.look.yaw = held ? ly : ly * (1 - smooth(1.5, 2.3, Math.abs(ly))); b.look.pitch = lp; if (b.first && !this.pose) { this.pk = 0; this.last = null; } { const r = this.pr ||= new Ramp(this.pk), w = this.pose ? 1 : 0; if (r.x !== this.pk) r.set(this.pk); if (r.to !== w) r.go(w, w ? 0.95 : 1.05); this.pk = clamp(r.step(dt), 0, 1); } if (this.pose) this.last = this.pose;
    const sp = Math.hypot(b.vel.x, b.vel.z); b.effort = damp(b.effort, o.strain ?? (sp > 2.6 ? 0.85 : 0.12), sp > 2.6 || o.strain ? 0.35 : 0.16, dt);
    if (b.al) b.al.quiet = 0; for (const n in b.add) b.add[n] = Z0; b.stand.L[0] = b.stand.L[1] = b.stand.R[0] = b.stand.R[1] = 0; b.hipOff.set(0, 0, 0);
    if (sq > 0.02) { b.add.sp2 = [-6 * sq, 0, 0]; b.add.uarmL = [-26 * sq, 0, 26 * sq]; b.add.uarmR = [-26 * sq, 0, -26 * sq]; b.add.farmL = [-50 * sq, 0, 0]; b.add.farmR = [-50 * sq, 0, 0]; b.add.chest = [-4 * sq, 0, 0]; }
    if (this.pk > 0.01 && this.last) this.last(b, this.pk, dt); else if (!o.handsBusy) for (const side of ['L', 'R']) wallTouch(b, side, dt, !run && sp < 2.2 && !this.locked && sq < 0.3);
    this.dread?.step(dt, this.threat, this.locked); b.update(dt);
  }
}
