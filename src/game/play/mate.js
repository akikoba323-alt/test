// Marcus: walks with you, not in front of you. Keeps a lead, matches your pace, stops and turns when you
// fall behind, looks at you when he talks, writes the number down, goes sideways where you must.
import * as THREE from 'three';
import { Body, HUMAN_STYLE } from '../actor/body.js';
import { drive, arrive, wallTouch, PEOPLE } from './hero.js';
import { cx, yawAt } from '../mine/drift.js';
import { damp, clamp, wrap, smooth } from '../actor/ik.js';
import { palm, hold, nursed } from './people.js';
import { sick } from '../actor/sick.js';

const N = { x: 0, z: 0 }, v = new THREE.Vector3(), w = new THREE.Vector3(), Z = [0, 0, 0], PACE = { ...PEOPLE, accel: 2.1, decel: 2.6, fastAccel: 3.8, turn: 3.3 };   // he keeps up with somebody who is quicker than people are
// the line he walks: distance along the drift, metres left (+x) of its middle
const LANE = [[-97, 0.24], [-91, 0.34], [-90.2, 0.2], [-88, -0.8], [-85.6, -1.35], [-84, -1.60], [-83, -1.40], [-79.5, -0.80], [-77.6, -0.84], [-76.4, -0.75], [-73, -0.55], [-70.5, -0.30], [-66, -0.03], [-61.5, 0.0], [-58.6, 0.45], [-57.3, 0.2], [-55, 0.0], [-51, -0.25], [-49.5, -0.25], [-48.4, -0.45], [-47.4, -0.95], [-43, -0.95], [-41.5, 0.15], [-30.5, 0.25], [-24.4, 0.5], [-23.6, -0.6], [-22.9, -1.4], [-12.3, -1.35], [-11.2, -0.8], [-10.6, -0.1], [-10.35, 0.5], [-10.0, 0.94], [-9.0, 0.94], [-7.4, 0.2], [0, 0], [1.5, 0.42], [3.4, 0.25], [6.5, -0.45], [12, -0.1], [14.5, 0.35], [17, -0.5], [20.5, -0.75], [24, -0.55], [25.6, -0.2], [28.5, 0.6], [30.3, 1.86], [36.3, 1.84], [37.1, 1.60], [38.5, 1.60], [39.1, 0.45], [42, 0.1], [45, 0.0], [47.5, 0.9], [52, 0.2], [70, 0]];
export const lane = (z) => { let i = 0; while (i < LANE.length - 2 && z > LANE[i + 1][0]) i++; const a = LANE[i], b = LANE[i + 1]; return a[1] + (b[1] - a[1]) * clamp((z - a[0]) / (b[0] - a[0]), 0, 1); };
export class Mate {
  constructor(geo, mat, ground) { this.b = new Body(geo, mat, { ...HUMAN_STYLE, skull: 1.05, armOut: 10, sway: 1.35, toeOut: 12, bounce: 1.1 }, 11); this.g = ground; this.radius = 0.25; this.goal = null; this.lead = 1.5; this.talk = 0; this.wait = 0; this.t = 0; this.px = this.pz = 0; this.write = 0; this.writeT = 0; this.lookAt = null; this.sq = 0; this.hurt = 0; this.show = 0; this.ill = 0; this.pose = null; }
  // a place, or somebody (then it is their face)
  get gaze() { const L = this.lookAt; return L?.boneWorld ? L.boneWorld('head', this.gz ||= new THREE.Vector3()) : L; }
  get pos() { return this.b.pos; }
  outfit(list) { this.fits = list; this.wear(0); }
  wear(i) { this.fit = i; this.fits.forEach((q, k) => { q.visible = k === i; }); this.b.mesh = this.fits[i]; this.b.shut = i ? 0 : 2.35; this.b.mask = i > 0; }
  shoved(x, z) { this.px += x * 3; this.pz += z * 3; }
  // goal: {z, off?, yaw?, stay?}; off = exact place across the drift once he is there
  get arrived() { const g = this.goal, b = this.b; return !g || (Math.abs(g.z - b.pos.z) < 0.25 && (g.off === undefined || Math.abs(cx(g.z) + g.off - b.pos.x) < 0.25)); }
  // can the two of them see each other?
  seen(p) { const q = this.b.pos, n = Math.min(24, Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 0.25)); for (let i = 1; i < n; i++) if (this.g.solidAt(q.x + (p.x - q.x) * i / n, this.b.floor + 1.5, q.z + (p.z - q.z) * i / n, 0.02)) return false; return true; }
  // his line, drawn a little to the side the lens stands on: he walks where he is seen past the player's shoulder, if nothing stands there
  beside(h, z, way, dt) {
    const l = lane(z), want = h.pos.x - cx(h.pos.z) - way * (this.lens ?? 1) * 0.55, o = clamp((want - l) * 0.6, -0.34, 0.34), p = { x: cx(z) + l + o, z }; const hit = this.g.squeeze(z) > 0.01 || (z > 28 && z < 41) || this.g.resolve(p, this.radius + 0.06, N, false) !== null;
    return l + (this.shift = damp(this.shift || 0, hit ? 0 : o, hit ? 3 : 1.1, dt));
  }
  // nobody waits squarely in front of somebody: the body stays half turned to the way on, the head comes round
  aslant(h, dt) {
    const to = Math.atan2(h.pos.x - this.b.pos.x, h.pos.z - this.b.pos.z), k = this.talk > 0 ? 0.62 : 1.38, S = this.slant ||= { s: wrap(this.b.yaw - to) < 0 ? -1 : 1, yaw: null, t: 2.5 + this.b.al.rnd() * 3 }; const y = to + S.s * k;
    if (S.yaw === null || Math.abs(wrap(y - S.yaw)) > 0.55) S.yaw = y; S.t -= dt; if (S.t < 0 && !(this.talk > 0) && this.goal) { S.t = 4 + this.b.al.rnd() * 4; const w = this.goal.z > this.b.pos.z ? 1 : -1, z = this.b.pos.z + w * 3; this.b.glance(new THREE.Vector3(cx(z) + lane(z), this.b.floor + 1.35, z), 1.1); }
    return S.yaw;
  }
  update(dt, hero, others) {
    const b = this.b, h = hero.b, A = b.add; this.t += dt; this.talk = Math.max(0, this.talk - dt); let wx = 0, wz = 0, face = null; this.idle = Math.hypot(h.vel.x, h.vel.z) < 0.25 && !hero.locked && !this.pose && !(this.writeT > 0) && this.goal && !this.goal.stay ? (this.idle || 0) + dt : 0; const sq = this.sq = this.g.squeeze(b.pos.z), hs = Math.hypot(h.vel.x, h.vel.z), ahead = b.pos.z - h.pos.z, G = this.goal;
    if (G !== this.g0) { const d = G ? Math.hypot(cx(G.z) + (G.off ?? 0) - b.pos.x, G.z - b.pos.z) : 0; this.off = G && !G.hurry && d > 0.8 && Math.hypot(b.vel.x, b.vel.z) < 0.2 ? 0.38 : 0; if (this.off) { const k = Math.min(1, 3.5 / d); b.glance(new THREE.Vector3(b.pos.x + (cx(G.z) + (G.off ?? 0) - b.pos.x) * k, b.floor + 1.3, b.pos.z + (G.z - b.pos.z) * k), 0.85); } this.g0 = G; } this.off = Math.max(0, (this.off || 0) - dt);
    if (G) {
      // it is not only the distance: once a corner has been between the two of them for a second he stops, and if nobody comes he goes back to look
      const way = G.z > b.pos.z ? 1 : -1, gap = Math.min(b.pos.z, h.pos.z) < 41 && Math.max(b.pos.z, h.pos.z) > 29, free = !G.stay && !G.hurry && !gap && way * ahead > 1.4; this.lost = free && !this.seen(h.pos) ? (this.lost || 0) + dt : Math.max(0, Math.min(this.lost || 0, 1.2) - dt * 4); const late = (way * ahead > (G.hurry ? 6 : 3.6) || this.lost > 1) && !G.stay, back = this.lost > 3.2 && this.wait > 0.9; this.wait = late ? Math.min(1, this.wait + dt * 2) : way * ahead < 2.3 ? Math.max(0, this.wait - dt * 3) : this.wait; if (!late && this.lost === 0 && this.saw) { this.wait = Math.max(0, this.wait - dt * 3); if (this.wait === 0) this.saw = false; } if (this.lost > 1) this.saw = true;
      const lead = this.lead + hs * (G.hurry ? 0.7 : 0.35), tz = G.stay ? G.z : way > 0 ? Math.min(G.z, Math.max(h.pos.z + lead, b.pos.z)) : Math.max(G.z, Math.min(h.pos.z - lead, b.pos.z)), dz = tz - b.pos.z, near = Math.abs(G.z - b.pos.z) < 1.1 && G.off !== undefined, z1 = near ? G.z : b.pos.z + clamp(dz, -0.9, 0.9), ex = cx(z1) + (near ? G.off : this.beside(h, z1, way, dt)) - b.pos.x, ez = z1 - b.pos.z, d = Math.hypot(ex, ez);
      if (this.wait < 0.5 && (near ? d > 0.08 : Math.abs(dz) > 0.12)) { const pace = (near ? arrive(d, 1.3) : clamp(1.35 + Math.abs(dz) * 0.5 + Math.max(0, hs - 1.5) * 0.8 + (G.hurry ? 0.9 : 0), 0.5, hs > 2 || G.hurry ? 3.7 + clamp(0.7 - way * ahead * 0.5, 0, 0.5) : 3.1)) * (1 - sq * 0.58) * (G.hurry ? 1 : 1 - 0.25 * this.ill); wx = ex / d * pace; wz = ez / d * pace;
        // where his line goes across the room to a door he does not run into the door post
        if (!near && b.pos.z < 0) { const q = Math.abs(lane(b.pos.z + way * 1.3) - lane(b.pos.z)) / 1.3, k = Math.min(1, (3.7 - 2.1 * smooth(0.25, 0.55, q)) / pace); wx *= k; wz *= k; }
        // round the tail of the carrier it is narrow and the way turns twice: he takes it at a walk, and along the line that fits
        if (!near && b.pos.z > 38.4 && b.pos.z < 43.5) { const q = this.ld ||= { x: 0, z: 0 }, k = this.g.lead(b.pos, way, q), lx = q.x - b.pos.x, lz = q.z - b.pos.z, l = Math.hypot(lx, lz) || 1, most = Math.min(pace, Math.sqrt(1.8 + 4.2 * Math.max(0, way < 0 ? b.pos.z - 39.8 : 0))), ux = ex / d + (lx / l - ex / d) * k, uz = ez / d + (lz / l - ez / d) * k, u = Math.hypot(ux, uz) || 1; wx = ux / u * most; wz = uz / u * most; } }
      if (back) { const z2 = b.pos.z - way * 0.6, qx = cx(z2) + lane(z2) - b.pos.x, qz = z2 - b.pos.z, q = Math.hypot(qx, qz); wx = qx / q * 1.3; wz = qz / q * 1.3; }
      if (Math.hypot(wx, wz) < 0.2 && G.yaw !== undefined && Math.abs(G.z - b.pos.z) < 0.5) face = G.yaw;
    }
    if (this.off > 0) { wx = wz = 0; face = null; } wx += this.px; wz += this.pz; this.px *= Math.exp(-dt * 6); this.pz *= Math.exp(-dt * 6);
    if (sq > 0.5) face = yawAt(b.pos.z) - Math.PI / 2; else if (Math.hypot(wx, wz) > 0.25) face = Math.atan2(wx, wz); else if (face === null && (this.wait > 0.5 || this.talk > 0 || this.idle > 1.6)) face = this.aslant(h, dt); else this.slant = null;
    // sat: a seat he goes down on, {x, z, yaw, t}: the pose does the rest
    // way: points he walks through one after the other, where nobody else may go; the last one may say which way he ends up facing
    if (this.way?.length) { const P = this.way[0], dx = P.x - b.pos.x, dz = P.z - b.pos.z, d = Math.hypot(dx, dz), last = this.way.length === 1, pace = last ? arrive(d, P.v ?? 0.9) : P.v ?? 0.9; if (d < (last ? 0.06 : 0.16)) { if (last && P.yaw !== undefined) this.faceTo = P.yaw; this.way.shift(); } drive(b, d > 0.05 ? dx / d * pace : 0, d > 0.05 ? dz / d * pace : 0, d > 0.25 ? Math.atan2(dx, dz) : P.yaw ?? null, dt, PACE); b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; this.goal = null; }
    else if (this.sat) { const S = this.sat, F = S.from ||= { x: b.pos.x, z: b.pos.z, yaw: b.yaw }; S.k = Math.min(1, (S.k || 0) + dt / (S.t || 1.3)); const e = smooth(0, 1, S.k); b.vel.set(0, 0, 0); b.pos.x = F.x + (S.x - F.x) * e; b.pos.z = F.z + (S.z - F.z) * e; b.yaw = F.yaw + wrap(S.yaw - F.yaw) * e; } else { drive(b, wx, wz, face, dt, PACE); this.g.move(b, dt, this.radius - sq * 0.08, others); }
    const sp = Math.hypot(b.vel.x, b.vel.z); let L = this.gaze; this.said = this.talk > 0 ? (this.said || 0) + dt : 0; if (!L && ((this.talk > 0 && (sp < 0.5 || this.said < 1.5)) || this.wait > 0.5 || (this.idle > 1.6 && this.idle < 5))) L = h.boneWorld('head', v);
    if (L) { const p = b.b.head.matrixWorld.elements, dx = L.x - p[12], dy = L.y - p[13], dz2 = L.z - p[14], y = wrap(Math.atan2(dx, dz2) - b.yaw); b.look.yaw = Math.abs(y) > (this.behind ? 2.0 : 2.45) ? 0 : clamp(y, -1.25, 1.25); this.behind = Math.abs(y) > (this.behind ? 2.0 : 2.45); b.look.pitch = -Math.atan2(dy, Math.hypot(dx, dz2)); } else { const e = b.al.rove(dt, 0, 0.14, sp > 0.5 ? 0.20 : 0.34, 0.13); b.look.yaw = sq > 0.5 ? 1.2 : e[0]; b.look.pitch = e[1]; }
    // the board in the crook of the left arm; the other hand writes, or talks
    this.fast = sp > 2.7 ? 1 : sp < 1.9 ? 0 : this.fast || 0; const run = this.rn = damp(this.rn || 0, this.fast, 3.5, dt), c = (1 - run) * (1 - sq), wr = this.write = damp(this.write, this.writeT > 0 ? 1 : 0, 5, dt); this.writeT -= dt; b.al.only = this.noBoard ? null : 'R'; if (wr > 0.3) { this.wt = (this.wt ?? 0.4) - dt; if (this.wt < 0) { this.pen = !this.pen; this.wt = this.pen ? 0.35 + 0.5 * b.al.rnd() : 0.12 + 0.18 * b.al.rnd(); } } const ink = this.ink = damp(this.ink || 0, this.pen && wr > 0.6 ? 1 : 0, 24, dt);
    const c0 = c; if (this.noBoard) A.uarmL = A.farmL = A.handL = Z; else { A.uarmL = [-12 * c0 - 26 * sq, 6 * c, 3 * c + 24 * sq]; A.farmL = [-55 * c - 50 * sq, -18 * c, 0]; A.handL = [-6 * c, 0, 0]; b.hand.L.grip = 0.3 + 0.42 * c; }
    A.uarmR = [-26 * sq, 0, -24 * sq]; A.farmR = [-50 * sq, 0, 0]; A.neck = Z; A.head = Z; A.sp2 = sq > 0.02 ? [-6 * sq, 0, 0] : Z;
    // sore, he holds on to it; when it is only on his mind the hand goes there now and then
    const sore = this.sore = this.pose ? this.hurt : Math.max(this.hurt, (this.sore || 0) - dt * 1.1);   // told that it is over he lets the arm down, he does not drop it
    if (sore > 0.01 || (!this.pose && this.ak > 0.015)) { const cue = b.al.g?.G.other ? 1 : 0, k0 = sore * (1 - sq), q = this.show, h2 = b.hand.L, k = this.ak = damp(this.ak ?? k0, this.held && q < 0.5 ? Math.max(k0, 0.85 * (1 - sq)) : k0, 3.5, dt); nursed(b, k, q); const ache = k0 * (1 - q); if (cue) { this.held = 1; this.heldT = 0.5; } if (ache > 0.45) this.held = 1; else if ((this.heldT = (this.heldT ?? 3) - dt) < 0) { this.held = this.held ? 0 : 1; this.heldT = this.held ? 2.0 + 2.5 * b.al.rnd() : 5 + 8 * b.al.rnd(); } if (!(this.hurt > 0.01) && !cue) this.held = 0; const on = this.held && (q < 0.5 || cue) ? 1 - sq : 0; h2.w = damp(h2.w, on, 6, dt); h2.plan = on > 0.5 ? 1 : 0; } else { this.ak = undefined; b.nurse.R = 0; A.handR = Z; if (b.hand.L.w > 0) b.hand.L.w = damp(b.hand.L.w, 0, 8, dt); if (this.pose || !(b.hand.L.w > 0)) b.hand.L.on = false; }
    // the pen goes where the board is, wherever the arm that carries it has swayed to
    const writing = this.writeT > 0 && !this.noBoard && sq < 0.1 && sp < 1.2, wall = !writing && wr < 0.05 && sq < 0.1 && !this.hurt && !this.pose; if (!wall) { b.hand.R.w = damp(b.hand.R.w, 0, 8, dt); b.hand.R.pinch = 0; }
    if (writing) { hold(b, 'L', 0.13, 1.075, 0.245, 1, [0.16, -0.84, 0.50], [0.72, -0.16, -0.66], 0.62); const R = b.hand.R, s = Math.sin(b.yaw), k = Math.cos(b.yaw); this.pa = (this.pa || 0) + dt * ink; this.nib = ((this.nib || 0) + dt * (this.pen ? 0.016 : 0.03) * wr) % 0.08; this.nibS = damp(this.nibS ?? 0, this.nib, 11, dt); palm(R, v.set(k * 0.68, -0.72, -s * 0.68), w.set(k * 0.10 - s * 0.85, 0.34, -s * 0.10 - k * 0.85)); b.b.handL.localToWorld(R.p.set(-0.045 - (1 - ink) * 0.005, -0.055 - this.nibS - ink * Math.sin(this.pa * 27) * 0.0024, 0.03 + ink * Math.sin(this.pa * 22) * 0.0024)); R.p.sub(w.set(0.078, -0.0426, 0.0232).applyQuaternion(R.q)); R.pole = null; R.grip = 0.62; R.pinch = 1; R.w = 1; b.glance(this.eye ||= new THREE.Vector3(), 0.1); this.eye.copy(R.p); }
    this.pose?.(b, dt); this.dread?.step(dt, this.threat, this.pose !== null); b.effort = damp(b.effort, this.hurt > 0 ? 0.75 : sq > 0.5 ? 0.5 : 0.18, 0.8, dt); if (wall) wallTouch(b, 'R', dt, sp < 2);
    if (this.ill > 0 || b.ails?.on) sick(b, dt, this.ill);   // ill: 0.2 he is not well, 0.6 it is bad
    b.update(dt);
  }
}
