// Everyone above ground with a face: eyes that settle, blink and drift, mouths that move when they talk,
// small habits, and the moment when all of it stops because something far below has moved.
import * as THREE from 'three';
import { Body, HUMAN_STYLE, pinchAt } from '../actor/body.js';
import { drive, arrive, PEOPLE } from './hero.js';
import { damp, clamp, wrap, smooth } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';
import { UP, CAGE, cx } from '../mine/line.js';
import { FaceAct } from '../actor/faceact.js';
import { Ramp, reachTime } from '../actor/alive.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), Z = new THREE.Vector3(), UPY = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), fr = (x) => x - Math.floor(x), h1 = (n) => fr(Math.sin(n * 127.1) * 43758.5453);
// eyes, mouth and what shows on the face of a living person. u: uniforms of the face being worn
export function face(b, u, dt, o = {}) {
  const F = b.fa ||= new FaceAct(b.seed), t = b.faceT = (b.faceT ?? b.seed * 3.7) + dt, far = F.skip;
  // the eyes jump, rest, jump again; they get there before the head does and come back as it catches up
  F.sac = (F.sac ?? 0) - dt; if (F.sac < 0) { F.sac = 0.35 + 1.5 * h1(Math.floor(t * 7) + b.seed) ** 2; const f = (o.fix ?? 0.35); F.sx = (h1(t * 3.1 + b.seed) - 0.5) * 0.26 * f; F.sy = (h1(t * 5.7 + b.seed) - 0.5) * 0.13 * f; }
  const eT = b.eyeT || [b.look.yaw, b.look.pitch], want = clamp((eT[0] - (b.lookS?.[0].x ?? 0)) * 0.95, -0.42, 0.42), wy = (o.down ?? 0) - clamp((eT[1] - (b.lookS?.[1].x ?? 0)) * 0.8, -0.30, 0.24), tx = F.sx + want, ty = F.sy + wy, jump = Math.hypot(tx - (b.eyeX ?? 0), ty - (b.eyeY ?? 0));
  b.eyeX = damp(b.eyeX ?? 0, tx, 34, dt); b.eyeY = damp(b.eyeY ?? 0, ty, 34, dt); b.lidK = damp(b.lidK ?? 0.86, o.lid ?? 0.86, 8, dt);
  F.update(dt, { gx: b.eyeX, gy: b.eyeY, effort: b.effort > 0.3 ? b.effort : 0, lid: b.lidK, shift: jump, still: o.still, flow: b.al?.out.flow }); void far; for (const s of Array.isArray(u) ? u : [u]) s.uGaze.value.set(b.eyeX, b.eyeY, 1); F.write(u); b.jaw = F.jaw;
}
// move a body by a step that is not its own: the floor it stands on is moving
export function carryBody(b, dy, dz = 0) { const s = (p) => { p.y += dy; p.z += dz; }; s(b.pos); b.floor += dy; if (b.at) s(b.at); if (b.gripAt) s(b.gripAt); if (b.ez) b.ez.mass.p[1] += dz; for (const k of ['L', 'R']) { const f = b.feet[k]; s(f.g); s(f.from); s(f.to); s(f.ankle); s(b.hand[k].p); } }

export class Person {
  constructor(geo, mat, style, seed) { this.b = new Body(geo, mat, { ...HUMAN_STYLE, armOut: 7, skull: 1.05, ...style }, seed); this.b.shut = 2.35; this.u = mat.userData.u; this.talk = 0; this.look = null; this.act = null; this.path = []; this.still = 0; this.sk = 0; this.t = seed * 1.7; this.radius = 0.25; this.face = null; this.ak = 0; }
  get pos() { return this.b.pos; }
  place(x, z, yaw) { this.b.place(x, 0, z, yaw); this.yaw = yaw; this.path.length = 0; this.b.first = true; }
  walk(...pts) { this.path = pts; }
  // the cup stands on the table until the hand has closed round it, and then goes as the hand goes
  carryMug() {
    const b = this.b, m = this.mug, top = b.floor + 0.767, on = !!this.act && !this.path.length && b.group.visible && (b.handE?.R.w ?? 0) > 0.985; if (!on) { const p = this.mugAt || b.cupAt; if (p) { m.position.copy(p); m.rotation.set(0, 0, 0); m.visible = true; } return; }
    const M = b.b.handR.matrixWorld; m.visible = true; m.position.copy(MUG).applyMatrix4(M); m.quaternion.setFromRotationMatrix(mr.extractRotation(M)).multiply(UPZ); const h = m.position.y - top; if (h < 0.012) { m.position.y = top; m.quaternion.slerp(Q0, smooth(0.012, 0.002, h)); this.mugAt = (this.mugAt || V()).copy(m.position); }
  }
  // somebody has to get past: a step aside, and back when they have gone
  shoved(x, z) { if (!this.soft) return; if (this.bump > 0) return; const d = Math.hypot(x, z) || 1; this.bump = 0.45; this.sx = x / d * 0.75; this.sz = z / d * 0.75; }
  aim(p) { const b = this.b, e = b.b.head.matrixWorld.elements, dx = p.x - e[12], dy = p.y - e[13], dz = p.z - e[14]; const y = wrap(Math.atan2(dx, dz) - b.yaw), back = Math.abs(y) > (this.behind ? 2.0 : 2.45); this.behind = back; b.look.yaw = back ? 0 : clamp(y, -1.25, 1.25); b.look.pitch = -Math.atan2(dy, Math.hypot(dx, dz)); }
  update(dt, hero) {
    const b = this.b, A = b.add; this.sk = damp(this.sk, this.still, this.still ? 9 : 3, dt); const q = 1 - this.sk * 0.97; this.t += dt * q; this.talk = Math.max(0, this.talk - dt); const t = this.t; for (const n in A) A[n] = [0, 0, 0]; b.hipOff.set(0, 0, 0); b.stand.L = [0, 0]; b.stand.R = [0, 0]; b.crouchT = this.stoop || 0; b.look.w = 1;
    let P = this.path[0]; if (P) { this.off ??= Math.hypot(P.x - b.pos.x, P.z - b.pos.z) > 0.6 && !this.soft ? 0.42 : 0; if (this.off > 0) { if (this.off > 0.41) b.glance(new THREE.Vector3(P.x, b.floor + 1.2, P.z), 0.9); this.off -= dt * q; P = null; } } else this.off = undefined; if (b.al) b.al.quiet = this.sk;
    let wx = 0, wz = 0, yaw = this.yaw; if (P) { const dx = P.x - b.pos.x, dz = P.z - b.pos.z, d = Math.hypot(dx, dz), s = arrive(d, P.v ?? 1.2) * q; if (d < 0.1) { if (P.yaw !== undefined) this.yaw = P.yaw; this.path.shift(); } else { wx = dx / d * s; wz = dz / d * s; yaw = d > 0.35 ? Math.atan2(dx, dz) : P.yaw ?? yaw; } }
    if (this.soft && !P) { const hx = this.hx ??= b.pos.x, hz = this.hz ??= b.pos.z, ex = hx - b.pos.x, ez = hz - b.pos.z, d = Math.hypot(ex, ez); this.bump = Math.max(0, (this.bump || 0) - dt); if (hero) { const v0 = hero.b.vel, vs = v0.x * v0.x + v0.z * v0.z, rx = b.pos.x - hero.pos.x, rz = b.pos.z - hero.pos.z, tc = vs > 0.15 ? (rx * v0.x + rz * v0.z) / vs : -1; if (tc > 0 && tc < 1.0) { const px = rx - v0.x * tc, pz = rz - v0.z * tc, off = Math.hypot(px, pz); if (off < 0.52) { const sp = Math.sqrt(vs), nx = -v0.z / sp, nz = v0.x / sp; if (this.bump <= 0) this.sd = px * nx + pz * nz >= 0 ? 1 : -1; this.bump = 0.3; this.sx = nx * this.sd * 0.8; this.sz = nz * this.sd * 0.8; } } } if (this.bump > 0) { wx = this.sx; wz = this.sz; } else if (d > 0.04 && (!hero || Math.hypot(hx - hero.pos.x, hz - hero.pos.z) > 0.85)) { const k = Math.min(0.6, d * 2.4) / d; wx = ex * k; wz = ez * k; } } else this.hx = this.hz = undefined;
    drive(b, wx, wz, yaw, dt, PEOPLE); b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; if (this.soft && hero && this.bump > 0) hero.g.resolve(b.pos, 0.20, N2);
    [b.look.yaw, b.look.pitch] = b.al.rove(dt * q, 0, 0.11, P ? 0.16 : 0.30, 0.11);
    { const r = this.ar ||= new Ramp(this.ak), w = this.act && !this.path.length ? 1 : 0; if (r.x !== this.ak) r.set(this.ak); if (r.to !== w) r.go(w, w ? 0.95 : 1.05); this.ak = clamp(r.step(dt), 0, 1); } for (const s of ['L', 'R']) if (!this.act) b.hand[s].w = damp(b.hand[s].w, 0, 6, dt); if (this.act) this.act(b, t, dt * q, this.ak, this);
    if (this.bow) { A.neck = [-this.bow * 0.4, 0, 0]; A.head = [(A.head?.[0] || 0) - this.bow * 0.6, A.head?.[1] || 0, A.head?.[2] || 0]; }
    if (this.look) this.aim(this.look.isVector3 ? this.look : this.look.boneWorld('head', v)); else if (this.talk > 0 && hero) this.aim(hero.b.boneWorld('head', v)); if (this.frozen) { b.gl = null; this.aim(this.frozen); }
    b.effort = this.still ? 0 : 0.1; face(b, this.u, dt, { talk: this.talk, ...(this.face || {}) }); b.update(dt);
    if (this.mug) this.carryMug(); if (this.held) for (let i = 1; i < this.held.length; i++) this.held[i].visible = this.act === this.held[0];   // what belongs to one occupation is put away with it
  }
}
// palm basis: X out of the left palm's back (into the right palm), Y from the fingers to the wrist
export function palm(h, X, Y) { const x = X.clone().normalize(), y = Y.clone().addScaledVector(x, -Y.dot(x)).normalize(), z = new THREE.Vector3().crossVectors(x, y); (h.q ||= new THREE.Quaternion()).setFromRotationMatrix(m.makeBasis(x, y, z)); }
const N2 = { x: 0, z: 0 }, w2 = new THREE.Vector3();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MUG = V(0.050, -0.076, -0.046), UPZ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0, 1)), Q0 = new THREE.Quaternion(), mr = new THREE.Matrix4();   // where a cup is in the hand that holds it
// both arms round a box. box: the object that follows
export const carry = (box) => (b, k) => {
  const A = b.add, s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), y = b.floor + 0.93 + (b.hipY - 0.95 - (b.ride?.y || 0) * 1.18) * 0.9; A.sp1 = [-3 * k, 0, 0]; A.sp2 = [-3 * k, 0, 0]; box.position.set(b.pos.x, y, b.pos.z).addScaledVector(F, 0.385); if (b.live) box.position.addScaledVector(L, b.live[0] * 0.85).addScaledVector(F, b.live[2] * 0.85); box.rotation.set(0, b.yaw + Math.PI / 2, 0);
  for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.p.copy(box.position).addScaledVector(L, i * 0.185).addScaledVector(F, -0.03); H.p.y += 0.075; palm(H, L, V().copy(F).multiplyScalar(-0.9).addScaledVector(L, i * 0.35).setY(0.12)); H.w = k; H.ride = 1; H.grip = 0.22; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.75).addScaledVector(F, -0.4); }
  if (b.ride) { box.position.addScaledVector(L, b.ride.x); box.position.y += b.ride.y; }
};
// a hand that lies on a table: now and then it is set down a little differently
const lying = (b, st, dt) => { const r = st.lie ||= { t: 3 + 5 * b.al.rnd(), x: new Ramp(0), z: new Ramp(0), g: new Ramp(0) }, q = b.al; r.t -= dt; if (r.t < 0) { r.t = 6 + 12 * q.rnd(); const T = 0.45 + 0.3 * q.rnd(); r.x.go((q.rnd() - 0.5) * 0.05, T); r.z.go((q.rnd() - 0.5) * 0.035, T); r.g.go((q.rnd() - 0.4) * 0.14, T); } r.g.step(dt); r.z.step(dt); const e = r.x.u; r.x.step(dt); return [r.x.x, 4 * e * (1 - e) * 0.010, r.z.x, r.g.x]; };
// pen on paper: `at` the line being written, st.on while he writes. Words, gaps between them, and back to the next line
export const write = (at, rest, st) => (b, k, dt) => {
  st.t = (st.t || 0) + dt; st.k = damp(st.k || 0, st.on ? 1 : 0, 6, dt); const A = b.add, s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), rnd = () => b.al.rnd();
  // a word: 0.35 to 0.9 s of small strokes; then the pen is up for a moment and goes on
  st.w = (st.w ?? 0.5) - dt; if (st.w < 0) { st.down = !st.down; st.w = st.down ? 0.35 + 0.55 * rnd() : 0.12 + 0.16 * rnd(); } const ink = st.ink = damp(st.ink || 0, st.on && st.down ? 1 : 0, 26, dt); st.a = (st.a || 0) + dt * ink; if (st.on) st.x = (st.x || 0) + dt * (st.down ? 0.016 : 0.030); if (st.x > 0.075) { st.x = 0; st.row = ((st.row || 0) + 1) % 4; }
  st.px = damp(st.px ?? 0, st.x || 0, 11, dt); st.pr = damp(st.pr ?? 0, (st.row || 0) * 0.007, 11, dt); const u = st.a;
  // when there is nothing to write he comes up off the paper a little, and the pen hand rests
  const up = st.up ||= new Ramp(0); st.off = st.on ? 0 : (st.off || 0) + dt; { const w = st.off > 0.7 ? 1 : 0; if (up.to !== w) up.go(w, w ? 1.2 : 0.75); } const r = clamp(up.step(dt), 0, 1), q = k * (1 - 0.55 * r);
  A.hips = [5 * q, 0, 0]; A.sp1 = [6 * q, 0, 0]; A.sp2 = [7 * q, -4 * k, 0]; A.chest = [3 * q, -4 * k, 0]; A.head = [0, 0, 3 * q];
  const R = b.hand.R, H = b.hand.L; palm(R, V(0, -0.72, 0).addScaledVector(L, 0.68 + 0.16 * r), V().copy(F).multiplyScalar(-0.85).setY(0.30 - 0.06 * r)); R.p.copy(at).addScaledVector(L, 0.03 - st.px - 0.018 * r).addScaledVector(F, -st.pr - 0.012 * r); R.p.y += (1 - ink) * 0.0035 + (1 - st.k) * 0.008 * (1 - 0.6 * r); R.p.addScaledVector(L, ink * Math.sin(u * 27) * 0.0024).addScaledVector(F, ink * (Math.sin(u * 23) * 0.0026 + Math.sin(u * 9.1) * 0.0014)); R.p.sub(w.set(0.078, -0.0426, 0.0232).applyQuaternion(R.q)); R.w = k; R.grip = 0.62; R.pinch = k; R.pole = (R.pole || V()).copy(L).multiplyScalar(-0.7).setY(-0.7).addScaledVector(F, -0.3);
  const e = lying(b, st, dt); H.p.copy(rest).addScaledVector(L, e[0]).addScaledVector(F, e[2]); H.p.y += 0.045 + e[1]; palm(H, V(0, 1, 0), V().copy(F).multiplyScalar(-1).addScaledVector(L, e[0] * 4)); H.w = k; H.grip = 0.14 + e[3]; H.rest = 1; H.pole = (H.pole || V()).copy(L).multiplyScalar(0.7).setY(-0.7).addScaledVector(F, -0.3);
};
// things taken from a tray one by one, shown, and put down. The eyes are on the thing before the hand goes, and off it before the hand is done
export const handler = (rest, st) => (b, t, dt, k, who) => {
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), A = b.add, R = b.hand.R, H = b.hand.L, rnd = () => b.al.rnd(); A.hips = [5 * k, 0, 0]; A.sp1 = [6 * k, 0, 0]; A.sp2 = [7 * k, 0, 0]; A.chest = [4 * k, 0, 0];
  const home = v.copy(rest).addScaledVector(L, -0.28); st.p ||= home.clone(); st.from ||= home.clone(); st.to ||= home.clone(); st.way ||= new Ramp(1); st.raise ||= new Ramp(0); st.spin ||= new Ramp(0); st.shut ??= 0;
  const go = (p) => { st.from.copy(st.p); st.to.copy(p); st.d = st.from.distanceTo(p); st.way.set(0); st.way.go(1, reachTime(st.d, b.al.o.tempo)); };
  if (st.item !== st.cur) { st.cur = st.item; st.shut = 0; st.lead = 0; if (st.item) { const it = st.item; it.home ||= it.position.clone(); it.ry ??= it.rotation.y; st.turnT = 0.5; st.lead = 0.36; st.see = 0; b.glance(it, 2.6); } else { go(home); st.wayOn = 1; } st.wayOn = st.item ? 0 : 1; }
  if (st.lead > 0) st.lead -= dt; else if (st.item && !st.wayOn) { st.wayOn = 1; const it = st.item; go(u.copy(it.userData.grab || Z).applyAxisAngle(UPY, it.ry).add(it.home)); }
  const w = st.wayOn ? clamp(st.way.step(dt), 0, 1) : 0, q = st.wayOn ? st.way.u : 0; if (st.wayOn) { st.p.copy(st.from).lerp(st.to, w); st.p.y += 4 * w * (1 - w) * (0.018 + 0.14 * (st.d || 0)); st.p.addScaledVector(F, -4 * w * (1 - w) * 0.05 * (st.d || 0)); }
  const it = st.item; let up = 0; if (it) { if (st.wayOn && w > 0.985) st.shut = Math.min(1, st.shut + dt / 0.17); const wantUp = st.shut >= 1 && !st.down ? 1 : 0; if (st.raise.to !== wantUp) st.raise.go(wantUp, wantUp ? 0.80 : 0.50); }
  up = st.raise.step(dt); const late = st.raise.at(0.07); st.near = it ? Math.max(st.shut, smooth(0.72, 1, q) * 0.8) : 0; st.up = up;
  // turned in the fingers, looked at, turned again; in between a look at the one who writes it down
  st.turnT = (st.turnT ?? 1) - dt; if (it && st.turnT < 0 && !st.down) { st.spin.go((rnd() - 0.5) * 0.75, 0.45 + 0.3 * rnd()); st.turnT = 0.9 + 1.6 * rnd(); } if (st.down && st.spin.to !== 0) st.spin.go(0, 0.42); const sp = st.spin.step(dt);
  if (it && up > 0.98 && !st.down && who?.look?.isVector3 && (st.see = (st.see || 0.9) - dt) < 0.01) { st.at = !st.at; st.see = st.at ? 1.1 + 1.3 * rnd() : 0.7 + 0.6 * rnd(); if (st.at) b.glance(it, st.see); else if (st.other) b.glance(st.other(), st.see); }
  palm(R, V(0, -0.85, 0).addScaledVector(L, 0.45), V().copy(F).multiplyScalar(-0.85).setY(0.55 - late * 0.25)); if (it) { it.position.copy(it.home); it.position.y += up * 0.135; it.position.addScaledVector(F, -up * 0.10).addScaledVector(L, -up * 0.02); if (up > 0.01 && b.live) { it.position.addScaledVector(L, up * (b.live[0] * 0.8 + 0.006 * b.al.n(0.21, 51))).addScaledVector(F, up * b.live[2] * 0.8); it.position.y += up * 0.006 * b.al.n(0.18, 52); } it.rotation.set(late * 0.55, it.ry + late * sp, late * 0.2); it.updateMatrixWorld(); w2.copy(it.userData.grab || Z); it.localToWorld(w2); R.p.copy(st.p).lerp(w2, st.shut); } else R.p.copy(st.p); R.p.sub(pinchAt('R', u).applyQuaternion(R.q).multiplyScalar(it ? 1 : 0)); if (!it) R.p.y += 0.045;
  const open = smooth(0.05, 0.6, q) * (1 - smooth(0.74, 1, q)); R.grip = it ? 0.30 - 0.20 * open : 0.15 + 0.1 * open; R.pinch = it ? st.near * (1 - open) : 0;
  if (st.down && it && up < 0.02) { it.position.copy(it.home); it.rotation.set(0, it.ry, 0); st.item = null; st.down = false; }
  const e = lying(b, st, dt); R.w = k; R.pole = (R.pole || V()).copy(L).multiplyScalar(-0.7).setY(-0.7).addScaledVector(F, -0.3); H.p.copy(rest).addScaledVector(L, 0.26 + e[0]).addScaledVector(F, e[2]); H.p.y += 0.045 + e[1]; palm(H, V(0, 1, 0), V().copy(F).multiplyScalar(-1).addScaledVector(L, e[0] * 4)); H.w = k; H.grip = 0.15 + e[3]; H.rest = 1; H.pole = (H.pole || V()).copy(L).multiplyScalar(0.7).setY(-0.7).addScaledVector(F, -0.3);
};
// counting what stands on the shelves: a look at a box, a look at the board, a few strokes, the next box
export const tally = (boxes) => { const st = { t: 1.5, i: 0, k: new Ramp(0), a: 0 }; return (b, t, dt, k, who) => {
  const al = b.al, on = who.talk > 0 || who.look; st.t -= dt; if (on) { if (st.k.to) st.k.go(0, 0.6); st.write = false; st.t = Math.max(st.t, 1.2); } else if (st.t < 0) { st.write = !st.write; if (st.write) { st.t = 1.1 + 1.3 * al.rnd(); } else { st.t = 1.4 + 2.2 * al.rnd(); st.i = (st.i + 1 + ((al.rnd() * 2) | 0)) % boxes.length; } st.lag = 0.34; }
  if (st.lag > 0 && (st.lag -= dt) <= 0) st.k.go(st.write ? 1 : 0, st.write ? 0.5 : 0.65);
  const q = clamp(st.k.step(dt), 0, 1); st.w = (st.w ?? 0.4) - dt; if (st.w < 0) { st.down = !st.down; st.w = st.down ? 0.3 + 0.5 * al.rnd() : 0.12 + 0.15 * al.rnd(); } const ink = st.ink = damp(st.ink || 0, q > 0.985 && st.down ? 1 : 0, 26, dt); st.a += dt * ink; if (st.write && q > 0.9) st.x = ((st.x || 0) + dt * (st.down ? 0.016 : 0.03)) % 0.08;
  // the board lies on the left hand, and the pen goes where the board is
  hold(b, 'L', 0.13, 1.035 + 0.02 * q, 0.28, k, [0.16, -0.84, 0.50], [0.72, -0.16, -0.66], 0.42); const R = b.hand.R, s = Math.sin(b.yaw), c = Math.cos(b.yaw); hold(b, 'R', 0, 0, 0, k, [0.68, -0.72, 0], [-0.70, 0.26, -0.56], 0.62); R.pinch = 1; st.px = damp(st.px ?? 0, st.x || 0, 11, dt);
  const tip = b.b.handL.localToWorld(w.set(-0.043 - (1 - ink) * 0.004 - (1 - q) * 0.060, -0.060 - ink * (Math.sin(st.a * 27) * 0.0024 + st.px) - 0.030 * (1 - q), 0.03 + ink * Math.sin(st.a * 22) * 0.0024 - 0.012 * (st.i % 4))); tip.x -= (c * 0.03 + s * 0.02) * (1 - q); tip.z -= (c * 0.02 - s * 0.03) * (1 - q); R.p.copy(tip).sub(w2.set(0.078, -0.0426, 0.0232).applyQuaternion(R.q)); R.free = 0;
  if (!on) { const p = st.write ? b.boneWorld('handR', w) : w.copy(boxes[st.i]); b.glance(st.eye ||= V(), 0.1); st.eye.copy(p); }
}; };
// a cup without a handle, from the table to the mouth. d: 0 stands on the table, 1 at the lips; at: where it stands (left, forward, height of the table).
// On the way the hand comes round to the far side of it, so that the forearm rises from below and beside, and the rim is brought to the lower lip
const CUP = { h: 0.088, r: 0.038 }, ca = V(), ce = V(), cl = V(), cp = V(), cq = V(), cx0 = V(), cy0 = V();
export const drink = (b, d, k, at = [-0.02, 0.45, 0.767], tip = smooth(0.80, 1, d)) => {
  const H = b.hand.R, s = Math.sin(b.yaw), c = Math.cos(b.yaw), e = b.b.head.matrixWorld.elements, up = smooth(0.25, 0.9, d), l = Math.hypot(e[8], e[10]) || 1, fx = s + (e[8] / l - s) * up, fz = c + (e[10] / l - c) * up, n = Math.hypot(fx, fz), X = fx / n, Z = fz / n, tl = 0.18 * up + 0.52 * tip, st = Math.sin(tl), ct = Math.cos(tl), ps = TURNED[0] + (TURNED[1] - TURNED[0]) * up;
  ca.set(-X * st, ct, -Z * st); ce.set(-X * ct, -st, -Z * ct); cl.set(Z, 0, -X);   // the axis of the cup; the side of its rim where the lips are; his left
  cp.set(0, 0.0165, 0.089).applyMatrix4(b.b.head.matrixWorld).addScaledVector(ce, -CUP.r).addScaledVector(ca, -CUP.h);   // the middle of its bottom when he drinks
  cq.set(b.pos.x + c * at[0] + s * at[1], b.floor + at[2], b.pos.z - s * at[0] + c * at[1]); (b.cupAt ||= V()).copy(cq); const q = smooth(0, 1, d), a = 4 * q * (1 - q); cq.lerp(cp, q); cq.x += (s * 0.045 - c * 0.02) * a; cq.z += (c * 0.045 + s * 0.02) * a;
  cx0.copy(cl).multiplyScalar(Math.cos(ps)).addScaledVector(ce, Math.sin(ps)); cy0.crossVectors(ca, cx0); palm(H, cx0, cy0); H.p.copy(cq).addScaledVector(ca, 0.046).addScaledVector(cx0, -0.050);
  H.w = k; H.free = 0; H.grip = 0.62; H.on = false; H.pole = (H.pole || V()).set(-c * 1.0 + s * 0.3, 0.60, s * 1.0 + c * 0.3);
};
const TURNED = [0.45, 1.05];   // radians the hand is round the cup, on the table and at the mouth: 0 beside it, half pi on the far side
// a cup that is mostly only held: a sip, a long while, another sip
export const sip = (b, t, dt, k, who) => { const st = who.sp ||= { t: 5, d: new Ramp(0), n: 0 }, al = b.al; st.t -= dt; const busy = who.talk > 0; if (st.d.to === 0 && st.t < 0 && !busy) { st.d.go(1, 1.0); st.t = 2.1 + 0.6 * al.rnd(); } else if (st.d.to === 1 && (st.t < 0 || busy)) { st.d.go(0, 1.05); st.t = 12 + 24 * al.rnd(); }
  const d = clamp(st.d.step(dt), 0, 1), h = clamp(st.d.at(0.16), 0, 1), tip = smooth(0.82, 1, d); drink(b, d, k, [-0.02, 0.45, 0.767], tip); b.add.neck = [(b.add.neck?.[0] || 0) + 5 * h, 0, 0]; b.add.head = [7 * h - 11 * tip, 0, 0];
  const e = lying(b, st, dt); hold(b, 'L', 0.16 + e[0], 0.805 + e[1], 0.40 + e[2], k, [0, 1, 0], [0.3, 0, -0.9], 0.15 + e[3]); b.hand.L.free = 0; b.hand.L.rest = 1; if (d > 0.3) b.glance(st.eye ||= V(), 0.1); if (st.eye) { st.eye.copy(b.hand.R.p); const u = smooth(0.35, 0.75, d); st.eye.lerp(cq.set(b.pos.x + Math.sin(b.yaw) * 0.9, b.floor + 0.80, b.pos.z + Math.cos(b.yaw) * 0.9), u); } };   // he looks at the cup until it covers the view, then over it
// h: a centimetre above what he sits on. The joints of the hips are a hand's breadth higher: that much of him is under them
const FLESH = 0.14;
export const sit = (h, L, R, arms) => (b, t, dt, k, who) => { const A = b.add; b.hipOff.set(0, (h + FLESH - (b.P.hipY - 0.014)) * k, 0); b.stand.L = [L[0] * k, L[1] * k]; b.stand.R = [R[0] * k, R[1] * k]; A.sp1 = [12 * k, 0, 0]; A.sp2 = [12 * k, 0, 0]; A.chest = [7 * k, 0, 0]; arms?.(b, t, dt, k, who); };
// a sore right forearm, carried in front of the belly with the other hand on it; q: held out for somebody to look at. k: how sore
export const nursed = (b, k, q = 0) => { const A = b.add, h = k * (1 - q), H = b.hand.L; b.nurse.R = clamp(k, 0, 1);
  A.uarmR = [-20 * h - 34 * k * q, 34 * h + 6 * k * q, 2 * h]; A.farmR = [-72 * h - 54 * k * q, 12 * h, 0]; A.handR = [-8 * h, 0, 0]; A.sp2 = [7 * h, 0, 0]; A.chest = [6 * h, -5 * h, 0]; A.uarmL = [-14 * h, 0, -2 * h]; A.farmL = [-30 * h, 0, 0];
  b.boneWorld('ftwR', H.p); H.p.y += 0.045; H.q = null; H.pole = null; H.on = k > 0.01; H.grip = 0.60; };
// a hand that holds something at a place in front of the body (left, up from the floor, forward)
export const hold = (b, s, x, y, z, k, X, Y, grip = 0.5) => { const sn = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -sn), F = V(sn, 0, c), H = b.hand[s], i = s === 'L' ? 1 : -1; H.on = false; H.p.set(b.pos.x, b.floor + y, b.pos.z).addScaledVector(L, x).addScaledVector(F, z); palm(H, V().addScaledVector(L, X[0]).addScaledVector(F, X[2]).setY(X[1]), V().addScaledVector(L, Y[0]).addScaledVector(F, Y[2]).setY(Y[1])); H.w = k; H.free = 1; H.grip = grip; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.7).addScaledVector(F, -0.3); };
// both hands at the sides of a mask, and it comes off forward and down. off: 0 held, 1 down in front of the chest
export const unmask = (b, k, off = 0) => {
  const M = b.b.head.matrixWorld, s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), o = clamp(off, 0, 1), e = smooth(0, 1, o);
  for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.p.set(i * 0.11, 0.03, 0.06).applyMatrix4(M).addScaledVector(F, 0.10 * smooth(0, 0.35, o) + 0.10 * e); H.p.y -= 0.40 * e; palm(H, V().copy(L).addScaledVector(F, -i * 0.15), V(0, -0.6, 0).addScaledVector(L, i * 0.3).addScaledVector(F, 0.7)); H.pole = (H.pole || V()).copy(L).multiplyScalar(i).setY(-0.35); H.on = false; H.grip = 0.45; H.w = k; }
  b.look.pitch = 0.22 * k;
};
export const cageZ = (up) => (up ? UP : 0) + CAGE, cageX = () => cx(CAGE);
