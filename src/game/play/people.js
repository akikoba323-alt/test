// Everyone above ground with a face: eyes that settle, blink and drift, mouths that move when they talk,
// small habits, and the moment when all of it stops because something far below has moved.
import * as THREE from 'three';
import { Body, HUMAN_STYLE, pinchAt } from '../actor/body.js';
import { drive } from './hero.js';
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
  F.update(dt, { gx: b.eyeX, gy: b.eyeY, effort: b.effort > 0.3 ? b.effort : 0, lid: b.lidK, shift: jump, still: o.still }); void far; for (const s of Array.isArray(u) ? u : [u]) s.uGaze.value.set(b.eyeX, b.eyeY, 1); F.write(u); b.jaw = F.jaw;
}
// move a body by a step that is not its own: the floor it stands on is moving
export function carryBody(b, dy, dz = 0) { const s = (p) => { p.y += dy; p.z += dz; }; s(b.pos); b.floor += dy; if (b.ez) b.ez.mass.p[1] += dz; for (const k of ['L', 'R']) { const f = b.feet[k]; s(f.g); s(f.from); s(f.to); s(f.ankle); s(b.hand[k].p); } }

export class Person {
  constructor(geo, mat, style, seed) { this.b = new Body(geo, mat, { ...HUMAN_STYLE, armOut: 7, skull: 1.05, ...style }, seed); this.b.shut = 2.35; this.u = mat.userData.u; this.talk = 0; this.look = null; this.act = null; this.path = []; this.still = 0; this.sk = 0; this.t = seed * 1.7; this.radius = 0.25; this.face = null; this.ak = 0; }
  get pos() { return this.b.pos; }
  place(x, z, yaw) { this.b.place(x, 0, z, yaw); this.yaw = yaw; this.path.length = 0; this.b.first = true; }
  walk(...pts) { this.path = pts; }
  // somebody has to get past: a step aside, and back when they have gone
  shoved(x, z) { if (!this.soft) return; if (this.bump > 0) return; const d = Math.hypot(x, z) || 1; this.bump = 0.45; this.sx = x / d * 0.75; this.sz = z / d * 0.75; }
  aim(p) { const b = this.b, e = b.b.head.matrixWorld.elements, dx = p.x - e[12], dy = p.y - e[13], dz = p.z - e[14]; const y = wrap(Math.atan2(dx, dz) - b.yaw), back = Math.abs(y) > (this.behind ? 2.0 : 2.45); this.behind = back; b.look.yaw = back ? 0 : clamp(y, -1.25, 1.25); b.look.pitch = -Math.atan2(dy, Math.hypot(dx, dz)); }
  update(dt, hero) {
    const b = this.b, A = b.add; this.sk = damp(this.sk, this.still, this.still ? 9 : 3, dt); const q = 1 - this.sk * 0.97; this.t += dt * q; this.talk = Math.max(0, this.talk - dt); const t = this.t; for (const n in A) A[n] = [0, 0, 0]; b.hipOff.set(0, 0, 0); b.stand.L = [0, 0]; b.stand.R = [0, 0]; b.crouchT = 0; b.look.w = 1;
    const P = this.path[0]; let wx = 0, wz = 0, yaw = this.yaw; if (P) { const dx = P.x - b.pos.x, dz = P.z - b.pos.z, d = Math.hypot(dx, dz), s = Math.min(P.v ?? 1.2, d * 2.4) * q; if (d < 0.1) { if (P.yaw !== undefined) this.yaw = P.yaw; this.path.shift(); } else { wx = dx / d * s; wz = dz / d * s; yaw = d > 0.35 ? Math.atan2(dx, dz) : P.yaw ?? yaw; } }
    if (this.soft && !P) { const hx = this.hx ??= b.pos.x, hz = this.hz ??= b.pos.z, ex = hx - b.pos.x, ez = hz - b.pos.z, d = Math.hypot(ex, ez); this.bump = Math.max(0, (this.bump || 0) - dt); if (hero) { const v0 = hero.b.vel, vs = v0.x * v0.x + v0.z * v0.z, rx = b.pos.x - hero.pos.x, rz = b.pos.z - hero.pos.z, tc = vs > 0.15 ? (rx * v0.x + rz * v0.z) / vs : -1; if (tc > 0 && tc < 1.0) { const px = rx - v0.x * tc, pz = rz - v0.z * tc, off = Math.hypot(px, pz); if (off < 0.52) { const sp = Math.sqrt(vs), nx = -v0.z / sp, nz = v0.x / sp; if (this.bump <= 0) this.sd = px * nx + pz * nz >= 0 ? 1 : -1; this.bump = 0.3; this.sx = nx * this.sd * 0.8; this.sz = nz * this.sd * 0.8; } } } if (this.bump > 0) { wx = this.sx; wz = this.sz; } else if (d > 0.04 && (!hero || Math.hypot(hx - hero.pos.x, hz - hero.pos.z) > 0.85)) { const k = Math.min(0.6, d * 2.4) / d; wx = ex * k; wz = ez * k; } } else this.hx = this.hz = undefined;
    drive(b, wx, wz, yaw, dt, { turn: 4 }); b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; if (this.soft && hero && this.bump > 0) hero.g.resolve(b.pos, 0.20, N2);
    { const a = b.al, G = this.gl ||= { t: 0, y: 0, p: 0.1 }; G.t -= dt * q; if (G.t < 0) { G.t = 0.9 + 4.5 * a.rnd() ** 2 + 1.2 * a.rnd(); G.y = clamp(a.g1() * 0.30, -0.9, 0.9); G.p = 0.10 + clamp(a.g1() * 0.11, -0.2, 0.3); } b.look.yaw = G.y; b.look.pitch = G.p; }   // looks at one thing, then at another; does not pan
    { const r = this.ar ||= new Ramp(this.ak), w = this.act && !P ? 1 : 0; if (r.x !== this.ak) r.set(this.ak); if (r.to !== w) r.go(w, w ? 0.95 : 1.05); this.ak = clamp(r.step(dt), 0, 1); } for (const s of ['L', 'R']) if (!this.act) b.hand[s].w = damp(b.hand[s].w, 0, 6, dt); if (this.act) this.act(b, t, dt * q, this.ak, this);
    if (this.bow) { A.neck = [-this.bow * 0.4, 0, 0]; A.head = [(A.head?.[0] || 0) - this.bow * 0.6, A.head?.[1] || 0, A.head?.[2] || 0]; }
    if (this.look) this.aim(this.look.isVector3 ? this.look : this.look.boneWorld('head', v)); else if (this.talk > 0 && hero) this.aim(hero.b.boneWorld('head', v)); if (this.frozen) this.aim(this.frozen);
    b.effort = this.still ? 0 : 0.1; face(b, this.u, dt, { talk: this.talk, ...(this.face || {}) }); b.update(dt);
  }
}
// palm basis: X out of the left palm's back (into the right palm), Y from the fingers to the wrist
export function palm(h, X, Y) { const x = X.clone().normalize(), y = Y.clone().addScaledVector(x, -Y.dot(x)).normalize(), z = new THREE.Vector3().crossVectors(x, y); (h.q ||= new THREE.Quaternion()).setFromRotationMatrix(m.makeBasis(x, y, z)); }
const N2 = { x: 0, z: 0 }, w2 = new THREE.Vector3();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// both arms round a box. box: the object that follows
export const carry = (box) => (b, k) => {
  const A = b.add, s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), y = b.floor + 0.93 + (b.hipY - 0.95) * 0.9; A.sp1 = [-3 * k, 0, 0]; A.sp2 = [-3 * k, 0, 0]; box.position.set(b.pos.x, y, b.pos.z).addScaledVector(F, 0.385); box.rotation.set(0, b.yaw + Math.PI / 2, 0);
  for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.p.copy(box.position).addScaledVector(L, i * 0.185).addScaledVector(F, -0.03); H.p.y += 0.075; palm(H, L, V().copy(F).multiplyScalar(-0.9).addScaledVector(L, i * 0.35).setY(0.12)); H.w = k; H.grip = 0.22; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.75).addScaledVector(F, -0.4); }
};
// pen on paper: `at` the line being written, st.on while he writes
export const write = (at, rest, st) => (b, k, dt) => {
  st.t = (st.t || 0) + dt; st.k = damp(st.k || 0, st.on ? 1 : 0, 6, dt); const A = b.add, s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), u = st.t; A.hips = [5 * k, 0, 0]; A.sp1 = [6 * k, 0, 0]; A.sp2 = [7 * k, -4 * k, 0]; A.chest = [3 * k, -4 * k, 0]; A.neck = [-4 * k, 0, 0]; A.head = [-8 * k, 0, 3 * k]; b.look.w = 1 - 0.35 * k;
  const R = b.hand.R, H = b.hand.L; palm(R, V(0, -0.72, 0).addScaledVector(L, 0.68), V().copy(F).multiplyScalar(-0.85).setY(0.30)); R.p.copy(at).addScaledVector(L, -((u * 0.018 * st.k) % 0.07) + 0.03); R.p.y += st.k * Math.max(0, Math.sin(u * 17)) * 0.0016 + (1 - st.k) * 0.012; R.p.addScaledVector(L, st.k * Math.sin(u * 23) * 0.003).addScaledVector(F, st.k * Math.sin(u * 19) * 0.0025); R.p.sub(w.set(0.078, -0.0426, 0.0232).applyQuaternion(R.q)); R.w = k; R.grip = 0.62; R.pinch = k; R.pole = (R.pole || V()).copy(L).multiplyScalar(-0.7).setY(-0.7).addScaledVector(F, -0.3);
  H.p.copy(rest); H.p.y += 0.045; palm(H, V(0, 1, 0), V().copy(F).multiplyScalar(-1)); H.w = k; H.grip = 0.14; H.pole = (H.pole || V()).copy(L).multiplyScalar(0.7).setY(-0.7).addScaledVector(F, -0.3);
};
// things taken from a tray one by one, shown, and put down
export const handler = (rest, st) => (b, t, dt, k) => {
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -s), F = V(s, 0, c), A = b.add, R = b.hand.R, H = b.hand.L, rnd = () => b.al.rnd(); A.hips = [5 * k, 0, 0]; A.sp1 = [6 * k, 0, 0]; A.sp2 = [7 * k, 0, 0]; A.chest = [4 * k, 0, 0];
  const home = v.copy(rest).addScaledVector(L, -0.28); st.p ||= home.clone(); st.from ||= home.clone(); st.to ||= home.clone(); st.way ||= new Ramp(1); st.raise ||= new Ramp(0); st.spin ||= new Ramp(0); st.shut ??= 0;
  const go = (p) => { st.from.copy(st.p); st.to.copy(p); st.d = st.from.distanceTo(p); st.way.set(0); st.way.go(1, reachTime(st.d, b.al.o.tempo)); };
  if (st.item !== st.cur) { st.cur = st.item; st.shut = 0; if (st.item) { const it = st.item; it.home ||= it.position.clone(); it.ry ??= it.rotation.y; go(u.copy(it.userData.grab || Z).applyAxisAngle(UPY, it.ry).add(it.home)); st.turnT = 0.5; } else go(home); }
  const w = clamp(st.way.step(dt), 0, 1), q = st.way.u; st.p.copy(st.from).lerp(st.to, w); st.p.y += 4 * w * (1 - w) * (0.018 + 0.14 * (st.d || 0)); st.p.addScaledVector(F, -4 * w * (1 - w) * 0.05 * (st.d || 0));      // over the other things, not through them
  const it = st.item; let up = 0; if (it) { if (w > 0.985) st.shut = Math.min(1, st.shut + dt / 0.17); const wantUp = st.shut >= 1 && !st.down ? 1 : 0; if (st.raise.to !== wantUp) st.raise.go(wantUp, wantUp ? 0.80 : 0.50); }
  up = st.raise.step(dt); const late = st.raise.at(0.07); st.near = it ? Math.max(st.shut, smooth(0.72, 1, q) * 0.8) : 0; st.up = up; st.turnT = (st.turnT ?? 1) - dt; if (it && st.turnT < 0 && !st.down) { st.spin.go((rnd() - 0.5) * 0.75, 0.45 + 0.3 * rnd()); st.turnT = 0.9 + 1.6 * rnd(); } if (st.down && st.spin.to !== 0) st.spin.go(0, 0.42); const sp = st.spin.step(dt);   // turned in the fingers, looked at, turned again
  palm(R, V(0, -0.85, 0).addScaledVector(L, 0.45), V().copy(F).multiplyScalar(-0.85).setY(0.55 - late * 0.25)); if (it) { it.position.copy(it.home); it.position.y += up * 0.135; it.position.addScaledVector(F, -up * 0.10).addScaledVector(L, -up * 0.02); it.rotation.set(late * 0.55, it.ry + late * sp, late * 0.2); it.updateMatrixWorld(); w2.copy(it.userData.grab || Z); it.localToWorld(w2); R.p.copy(st.p).lerp(w2, st.shut); } else R.p.copy(st.p); R.p.sub(pinchAt('R', u).applyQuaternion(R.q).multiplyScalar(it ? 1 : 0)); if (!it) R.p.y += 0.045;
  const open = smooth(0.05, 0.6, q) * (1 - smooth(0.74, 1, q)); R.grip = it ? 0.30 - 0.20 * open : 0.15 + 0.1 * open; R.pinch = it ? st.near * (1 - open) : 0;
  if (st.down && it && up < 0.02) { it.position.copy(it.home); it.rotation.set(0, it.ry, 0); st.item = null; st.down = false; }
  R.w = k; R.pole = (R.pole || V()).copy(L).multiplyScalar(-0.7).setY(-0.7).addScaledVector(F, -0.3); H.p.copy(rest).addScaledVector(L, 0.26); H.p.y += 0.045; palm(H, V(0, 1, 0), V().copy(F).multiplyScalar(-1)); H.w = k; H.grip = 0.15; H.pole = (H.pole || V()).copy(L).multiplyScalar(0.7).setY(-0.7).addScaledVector(F, -0.3);
};
export const sit = (h, L, R, arms) => (b, t, dt, k) => { const A = b.add; b.hipOff.set(0, (h - (b.P.hipY - 0.014)) * k, 0); b.stand.L = [L[0] * k, L[1] * k]; b.stand.R = [R[0] * k, R[1] * k]; A.sp1 = [12 * k, 0, 0]; A.sp2 = [12 * k, 0, 0]; A.chest = [7 * k, 0, 0]; A.neck = [-6 * k, 0, 0]; arms?.(b, t, dt, k); };
// a hand that holds something at a place in front of the body (left, up from the floor, forward)
export const hold = (b, s, x, y, z, k, X, Y, grip = 0.5) => { const sn = Math.sin(b.yaw), c = Math.cos(b.yaw), L = V(c, 0, -sn), F = V(sn, 0, c), H = b.hand[s], i = s === 'L' ? 1 : -1; H.p.set(b.pos.x, b.floor + y, b.pos.z).addScaledVector(L, x).addScaledVector(F, z); palm(H, V().addScaledVector(L, X[0]).addScaledVector(F, X[2]).setY(X[1]), V().addScaledVector(L, Y[0]).addScaledVector(F, Y[2]).setY(Y[1])); H.w = k; H.free = 1; H.grip = grip; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.7).addScaledVector(F, -0.3); };
export const cageZ = (up) => (up ? UP : 0) + CAGE, cageX = () => cx(CAGE);
