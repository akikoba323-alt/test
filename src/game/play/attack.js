// Five were missing. The air duct that runs over everybody's head, what is in it, and what the garrison
// does about it in a tunnel where nobody dares to hit a prop.
import * as THREE from 'three';
import { Body, DEAD_STYLE } from '../actor/body.js';
import { Ragdoll } from '../actor/ragdoll.js';
import { reach } from '../actor/moves.js';
import { drive } from './hero.js';
import { lane } from './mate.js';
import { cx, yawAt, DUCT, H } from '../mine/drift.js';
import { MAT } from '../world/geo.js';
import { lampU } from '../render/lamps.js';
import { damp, wrap, smooth, sat, mixf, clamp } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), d = V(), m = new THREE.Matrix4(), UP = V(0, 1, 0), R = Math.random;
const basis = (h, X, Y) => { const x = X.clone().normalize(), y = Y.clone().addScaledVector(x, -Y.dot(x)).normalize(), z = V().crossVectors(x, y); h.q = h.q || new THREE.Quaternion(); h.q.setFromRotationMatrix(m.makeBasis(x, y, z)); };
export const ductY = (z) => H - 0.40 - Math.sin(((z / 2.4) % 1) * Math.PI) * 0.07;

// ---- the stretch of cloth duct over room 19. Something on hands and knees travels inside it
export class Duct {
  constructor(scene, mat, o = {}) {
    this.z0 = o.z0 ?? DUCT[0]; this.z1 = o.z1 ?? DUCT[1]; this.yf = o.y || ductY; this.r = o.r ?? 0.30; this.seam = o.seam || ((z) => Math.abs(((z + 1.2) % 2.4) - 1.2));
    const U = this.U = 30, N = this.N = 130, n = (U + 1) * (N + 1), g = this.g = new THREE.BufferGeometry(), s = [MAT.duct.r ?? 0.6, MAT.duct.m ?? 0, MAT.duct.k ?? 0, MAT.duct.w ?? 0]; this.Z = new Float32Array(N + 1); this.hoops = []; { let a = this.seam(this.z0), b = this.seam(this.z0 + 0.01); for (let z = this.z0 + 0.02; z < this.z1; z += 0.01) { const c = this.seam(z); if (b <= a && b < c) this.hoops.push(z - 0.01); a = b; b = c; } }
    for (const [k, m] of [['position', 3], ['normal', 3], ['aCol', 3], ['aSurf', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * m), m)); this.ringC = [0.05, 0.05, 0.05]; for (let i = 0; i < n; i++) g.attributes.aSurf.array.set(s, i * 4);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh); this.reset();
  }
  // where the rings of the mesh go: a few along the quiet length, either side of every hoop, and many where something is moving inside
  rings(zc) { const Q = [this.z0, this.z1]; for (const h of this.hoops) Q.push(h - 0.036, h - 0.026, h + 0.026, h + 0.036); for (let z = this.z0 + 0.8; z < this.z1; z += 0.8) Q.push(z); if (zc > this.z0 - 2 && zc < this.z1 + 2) for (let k = -44; k <= 44; k++) { const z = zc + Math.sign(k) * (Math.abs(k) * 0.027 + Math.max(0, Math.abs(k) - 28) ** 2 * 0.0042); if (z > this.z0 && z < this.z1) Q.push(z); } Q.sort((a, b) => a - b); const L = Q.slice(0, this.N + 1); L[L.length - 1] = this.z1; while (L.length < this.N + 1) L.push(this.z1); this.Z.set(L); }
  index(cut) { const { U, N } = this, id = []; for (let j = 0; j < N; j++) { if (cut !== null && j === cut) continue; for (let i = 0; i < U; i++) { const p = j * (U + 1) + i, q = p + U + 1; id.push(p, p + 1, q, q, p + 1, q + 1, p, q, p + 1, q, q + 1, p + 1); } } this.g.setIndex(id); }
  reset() { this.z = 60; this.amp = 0; this.want = 0; this.k = 0; this.kv = 0; this.torn = null; this.t = 0; this.index(null); this.rings(99); this.shape(); }
  tear(z) { this.torn = z; this.k = 0; this.kv = 0.6; this.rings(z); let j = 0; while (j < this.N - 1 && this.Z[j + 1] < z) j++; this.cutRow = j; this.index(j); }
  shape() {
    if (this.torn === null) this.rings(this.amp > 0.004 ? this.z : 99); const { U, N, g } = this, P = g.attributes.position.array, C = g.attributes.aCol.array, c0 = MAT.duct.c, t = this.t, A = this.amp, T = this.torn, L = 1.9;
    for (let j = 0, o = 0; j <= N; j++) {
      const z = this.Z[j], c = cx(z) + 0.75, y = this.yf(z), q = z - this.z, body = A * Math.exp(-((q / 0.62) ** 2)), sag = A * 0.15 * Math.exp(-((q / 1.25) ** 2)), seam = this.seam(z), loose = smooth(0.02, 0.5, seam), cr = A * Math.exp(-((q / 1.0) ** 2)), col = seam < 0.030 ? this.ringC : c0;
      let hang = 0, sgn = 1; if (T !== null) { const e = z - T; sgn = e < 0 ? -1 : 1; hang = Math.max(0, L - Math.abs(e)); }
      for (let i = 0; i <= U; i++, o += 3) {
        const w = i / U * Math.PI * 2, sn = Math.sin(w), cs = -Math.cos(w), down = 0.5 - 0.5 * cs; let r = this.r + loose * (noise2(z * 3.1, w * 1.3) * 0.006);
        if (cr > 0.02) { const n1 = noise2(w * 0.9 + q * 2.6, q * 3.4 + 3), n2 = noise2(w * 1.7 - q * 5.2, q * 6.1 + 9); r += cr * loose * ((1 - Math.sqrt(n1 * n1 + 0.010) * 1.6) * 0.013 + (1 - Math.sqrt(n2 * n2 + 0.016) * 1.6) * 0.0045); } r += body * (0.030 + 0.10 * down) * loose; for (const [hz, hw, ph] of [[-0.62, 0.55, 0], [-0.55, -0.6, 2.1], [0.42, 0.42, 3.4], [0.48, -0.4, 5.0]]) { const dz = (q - hz - 0.16 * Math.sin(t * 3.4 + ph)) / 0.085, dw = wrap(w - hw) / 0.26; r += A * 0.062 * Math.exp(-dz * dz - dw * dw) * (0.5 + 0.5 * Math.sin(t * 3.4 + ph + 1.2)); }
        let X = c + sn * r, Y = y + cs * r - sag, Z = z; if (hang > 0) { const th = this.k * (1.25 + 0.1 * Math.sin(t * 1.3 + sgn)), fl = 1 - 0.55 * this.k * smooth(0, 0.8, hang), pz = T + sgn * L, lo = Y - (y + this.r), ca = Math.cos(th), sa = Math.sin(th); X = c + sn * r * fl + Math.sin(t * 1.1 + sgn) * 0.03 * hang; Y = y + this.r + lo * ca * (1 - 0.3 * this.k) - hang * sa + Math.sin(w * 3 + sgn) * 0.05 * smooth(1.2, L, hang) * this.k; Z = pz - sgn * (hang * ca - lo * sa * -1); }
        P[o] = X; P[o + 1] = Y; P[o + 2] = Z; C[o] = col[0]; C[o + 1] = col[1]; C[o + 2] = col[2];
      }
    }
    g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.normal.needsUpdate = true; // both sides of the cloth are in the index, so the normals come from the grid itself, never from summed faces
    const Nn = g.attributes.normal.array, cut = T === null ? -9 : this.cutRow; for (let j = 0; j <= N; j++) { let a = j, b = j; while (a > 0 && a - 1 !== cut && this.Z[j] - this.Z[a] < 0.004) a--; while (b < N && b !== cut && this.Z[b] - this.Z[j] < 0.004) b++; for (let i = 0; i <= U; i++) {
      const o = (j * (U + 1) + i) * 3, A = (a * (U + 1) + i) * 3, B = (b * (U + 1) + i) * 3, l = (j * (U + 1) + (i ? i - 1 : U - 1)) * 3, r = (j * (U + 1) + (i < U ? i + 1 : 1)) * 3, x1 = P[r] - P[l], y1 = P[r + 1] - P[l + 1], z1 = P[r + 2] - P[l + 2], x2 = P[B] - P[A], y2 = P[B + 1] - P[A + 1], z2 = P[B + 2] - P[A + 2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const q = Math.hypot(nx, ny, nz), w = i / U * Math.PI * 2; if (q > 1e-9) { nx /= q; ny /= q; nz /= q; } else { nx = Math.sin(w); ny = -Math.cos(w); nz = 0; } if (T === null && nx * Math.sin(w) - ny * Math.cos(w) < 0) { nx = -nx; ny = -ny; nz = -nz; } Nn[o] = nx; Nn[o + 1] = ny; Nn[o + 2] = nz; } }
  }
  update(dt) { this.t += dt; this.amp = damp(this.amp, this.want, 2.2, dt); if (this.torn !== null) { this.kv += (1 - this.k) * 16 * dt - this.kv * 3.2 * dt; this.k += this.kv * dt; } if (this.amp > 0.004 || (this.torn !== null)) this.shape(); }
}

export class Ghoul {
  constructor(geo, mat, ground, seed) { this.b = new Body(geo, mat, DEAD_STYLE, seed); this.g = ground; this.radius = 0.22; this.b.group.visible = false; this.st = 'off'; this.t = 0; this.seed = seed; this.pace = 2.7; this.onLand = null; }
  get pos() { return this.b.pos; }
  get alive() { return this.st !== 'off' && this.st !== 'dead'; }
  hide() { this.st = 'off'; this.b.group.visible = false; this.rag = null; }
  drop(x, z, yaw, hold = 0.9) { const B = this.b; this.rag = null; B.group.visible = true; B.place(x, 2.1, z, yaw); this.y = 2.1; this.v = -0.6; this.st = 'fall'; this.t = 0; this.hold = hold; B.crouch = B.crouchT = 1.15; B.first = true; }
  set(st) { this.st = st; this.t = 0; }
  shove(dir, v = 3.4) { this.set('reel'); this.b.vel.copy(dir).multiplyScalar(v); this.b.chestX.v -= 60; this.b.headX.v += 90; }
  // force: metres a second at the head. A round stops in him, it does not throw him: he goes on the way he was going
  kill(dir, force = 0.25) { if (this.st === 'dead') return; const r = this.rag = new Ragdoll(this.b, null, 1 / 60, () => 0), k = (n, f) => r.kick(n, a.copy(dir).multiplyScalar(force * f)); k('headTop', 1); k('neck', 0.6); k('chest', 0.5); k('uarmR', 0.4); k('hips', 0.3); this.set('dead'); }
  update(dt, T, others = []) {
    const B = this.b, A = B.add; this.t += dt; const t = this.t; if (this.st === 'off') return; if (this.st === 'dead') { if (t < 7) this.rag.step(dt); return; }
    for (const k in A) A[k] = [0, 0, 0]; for (const s of ['L', 'R']) B.hand[s].w = damp(B.hand[s].w, 0, 9, dt); d.set(T.pos.x - B.pos.x, 0, T.pos.z - B.pos.z); const dist = this.dist = d.length() || 1, yaw = Math.atan2(d.x, d.z); B.look.w = 1; B.look.yaw = 0;
    const floor = (k) => { A.hips = [34 * k, 0, 8 * k]; A.sp1 = [22 * k, 0, 0]; A.sp2 = [20 * k, 6 * k, 0]; A.chest = [14 * k, 0, 0]; A.neck = [-26 * k, 0, 14 * k]; A.head = [-22 * k, 20 * k, 0]; for (const [s, i] of [['L', 1], ['R', -1]]) { const h = B.hand[s], c = Math.cos(B.yaw), n = Math.sin(B.yaw); h.q = null; h.p.set(B.pos.x + c * i * 0.26 + n * 0.42, B.floor + 0.06, B.pos.z - n * i * 0.26 + c * 0.42); h.w = k; h.grip = 0.2; } };
    if (this.st === 'fall') { this.v -= 9.8 * dt; this.y += this.v * dt; if (this.y <= 0) { this.y = 0; this.set('heap'); B.dip.v -= 2.2; B.crouch = 1.5; this.onLand?.(this); } B.pos.y = B.floor = this.y; B.vel.set(0, 0, 0); B.crouchT = 1.3; A.uarmL = [-120, 0, 40]; A.uarmR = [-90, 0, -60]; A.sp2 = [30, 0, 0]; }
    else if (this.st === 'heap') { B.vel.set(0, 0, 0); B.crouchT = 1.5; floor(1); B.jaw = 0.4; if (t > this.hold) this.set('rise'); }
    else if (this.st === 'rise') { const u = sat(t / 0.95); B.crouchT = mixf(1.5, 0.3, smooth(0.1, 1, u)); floor(1 - smooth(0.05, 0.7, u)); A.head = [-22 * (1 - u), Math.sin(u * 9) * 16, Math.sin(u * 7) * 18]; B.jaw = 1; drive(B, 0, 0, yaw, dt, { turn: 4 }); if (u >= 1) this.set('rush'); }
    else if (this.st === 'rush' || this.st === 'chase') {
      let wx = d.x / dist, wz = d.z / dist, v = this.st === 'rush' ? 2.7 : clamp(2.25 + (dist - 1.5) * 0.45, 1.9, this.pace); if (Math.abs(d.z) > 1.3) { const z1 = B.pos.z + Math.sign(d.z) * 0.85, ex = cx(z1) + lane(z1) - B.pos.x, ez = z1 - B.pos.z, l = Math.hypot(ex, ez); wx = ex / l; wz = ez / l; }
      const sq = this.g.squeeze(B.pos.z); v *= 1 - sq * 0.62; this.calm = Math.max(0, (this.calm || 0) - dt); if (this.calm > 0) v *= dist < 2.2 ? 0 : 0.6; if (this.back && dist < 1.7) v = 0; for (const o of others) if (o !== this && o.alive) { const ox = B.pos.x - o.pos.x, oz = B.pos.z - o.pos.z, l = Math.hypot(ox, oz); if (l < 0.6 && l > 0.01) { wx += ox / l * 0.8; wz += oz / l * 0.8; } }
      B.crouchT = 0.2; drive(B, wx * v, wz * v, sq > 0.5 ? yawAt(B.pos.z) - Math.PI / 2 : Math.atan2(wx, wz), dt, { accel: 8, turn: 8 }); reach(B, t * 1.6 + this.seed, smooth(0, 0.35, t) * (1 - sq * 0.3), 0.24, this.seed); B.look.pitch = -0.1; if (sq > 0.5) B.look.yaw = clamp(wrap(yaw - B.yaw), -1.3, 1.3); B.jaw = 1; this.g.move(B, dt, this.radius - sq * 0.06, []);
    } else if (this.st === 'reel') { B.vel.multiplyScalar(Math.exp(-dt * 2.6)); const w = 1 - smooth(0.2, 1.4, t), f = Math.sin(t * 15) * 24 * w; A.uarmL = [-70 * w + f, 0, 62 * w]; A.uarmR = [-60 * w - f, 0, -66 * w]; A.farmL = [-30 * w, 0, 0]; A.farmR = [-22 * w, 0, 0]; A.sp2 = [-22 * w, 0, f * 0.3]; A.chest = [-16 * w, f * 0.5, 0]; A.head = [22 * w, 0, 0]; B.crouchT = 0.35 * w; this.g.move(B, dt, this.radius, []); if (t > 1.9) { this.calm = 1.2; this.set('chase'); } }
    else if (this.st === 'maul') { B.vel.set(0, 0, 0); B.crouchT = 0.5; reach(B, t * 2.2 + 3, 1, 0.1, 7); A.sp2 = [26, 0, 0]; A.neck = [14, Math.sin(t * 9) * 16, 0]; B.jaw = Math.max(0, Math.sin(t * 11)); drive(B, 0, 0, this.face ?? yaw, dt, {}); }
    B.update(dt);
  }
}

// Two bodies locked together. k: 0 the dead one is winning .. 1 thrown off
export function clinch(h, z, k, t, dt, ground) {
  const Hb = h.b, Z = z.b, A = Hb.add, B = Z.add, w1 = noise2(t * 1.5, 1) * 0.09, w2 = noise2(t * 1.9, 7) * 0.06, lunge = Math.pow(Math.max(0, Math.sin(t * 5.1)), 3) * (1 - k * 0.6);
  d.set(Z.pos.x - Hb.pos.x, 0, Z.pos.z - Hb.pos.z); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize(); const yaw = Math.atan2(d.x, d.z) + w1, gap = 0.45 + k * 0.13 - lunge * 0.045; d.set(Math.sin(yaw), 0, Math.cos(yaw));
  const push = (0.42 - k) * 0.55; Hb.vel.set(-d.x * push + w2, 0, -d.z * push); ground.move(Hb, dt, 0.24, []); Hb.yaw = wrap(Hb.yaw + wrap(yaw + 0.22 - Hb.yaw) * (1 - Math.exp(-dt * 12))); a.copy(Hb.pos).addScaledVector(d, gap); Z.vel.copy(a).sub(Z.pos).multiplyScalar(9).clampLength(0, 2.4); Z.pos.addScaledVector(Z.vel, dt); Z.pos.y = Z.floor = 0; Z.yaw = wrap(Z.yaw + wrap(yaw + Math.PI - 0.1 - Z.yaw) * (1 - Math.exp(-dt * 12)));
  for (const n in A) A[n] = [0, 0, 0]; Hb.hipOff.set(0, 0, 0); Hb.crouchT = 0.2 + (1 - k) * 0.12; Z.crouchT = 0.12; const back = 1 - k; A.hips = [-4 * back, 0, 0]; A.sp1 = [-6 * back, w1 * 60, 0]; A.sp2 = [-7 * back - lunge * 4, w1 * 40, w2 * 50]; A.chest = [-8 * back, 0, 0]; A.neck = [-6 * back - lunge * 6, 14 * back, 0]; A.head = [-4, 12 * back, 5 * back];
  for (const n in B) B[n] = [0, 0, 0]; B.sp1 = [4 + lunge * 5, 0, 0]; B.sp2 = [4 + lunge * 7, w2 * 80, 0]; B.chest = [2 + lunge * 8 - k * 14, w1 * 70, 0]; B.neck = [-4 + lunge * 14 - k * 12, noise2(t * 3, 3) * 10, noise2(t * 2.4, 5) * 12]; B.head = [-20 + lunge * 16 - k * 8, noise2(t * 3.3, 13) * 12, 8 + noise2(t * 2.7, 15) * 16]; Z.jaw = 0.5 + 0.5 * (1 - lunge); Z.look.yaw = Z.look.pitch = 0; Hb.look.yaw = 0; Hb.look.pitch = -0.05; const L = V().crossVectors(UP, d);
  Z.boneWorld('neck', a); const r = Hb.hand.R, l = Hb.hand.L; r.p.copy(a).addScaledVector(d, -0.085).addScaledVector(L, -0.02); basis(r, d, b.set(0, -1, 0).addScaledVector(L, -0.35)); r.w = damp(r.w, 1, 14, dt); r.grip = 0.35; r.pole = (r.pole || V()).copy(L).multiplyScalar(-0.7).addScaledVector(d, -0.3).setY(-0.8);
  Z.boneWorld('uarmR', a); l.p.copy(a).addScaledVector(d, -0.07); l.p.y -= 0.05; basis(l, b.copy(d).negate(), V(0, -1, 0).addScaledVector(L, 0.3)); l.w = damp(l.w, 1, 14, dt); l.grip = 0.6; l.pole = (l.pole || V()).copy(L).multiplyScalar(0.8).setY(-0.7);
  for (const [s, i, o] of [['L', 1, 'R'], ['R', -1, 'L']]) { const q = Z.hand[s]; Hb.boneWorld('uarm' + o, a); q.p.copy(a).addScaledVector(d, 0.03 - lunge * 0.05).addScaledVector(L, -i * 0.035); q.p.y += 0.055; basis(q, b.set(0, i, 0).addScaledVector(L, i * 0.35), V().copy(d).multiplyScalar(0.9).setY(0.35)); q.w = damp(q.w, 1, 16, dt); q.grip = 0.62; q.pole = (q.pole || V()).copy(L).multiplyScalar(-i * 0.9).setY(-0.35); }
  Z.update(dt); Hb.update(dt);
}

// ---- tracers, flashes, and the light they throw on the rock
export class Shots {
  constructor(scene) {
    const N = this.N = 90, M = this.M = 90; this.tr = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N); this.tr.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.tr.frustumCulled = false; this.tr.visible = false; this.tr.renderOrder = 6; scene.add(this.tr); this.tp = Array.from({ length: N }, () => ({ p: V(), v: V(), l: 0 })); this.ti = this.fi = this.li = 0;
    const g = new THREE.BufferGeometry(); this.fp = new Float32Array(M * 3).fill(-999); this.fa = new Float32Array(M * 4); g.setAttribute('position', new THREE.BufferAttribute(this.fp, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.fa, 4));
    this.fl = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 700 } }, vertexShader: 'attribute vec4 a; varying vec4 vA; uniform float uH; void main() { vA = a; vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = a.y <= 0.0 ? 0.0 : clamp(a.x * uH * projectionMatrix[1][1] / max(-p.z, 0.3), 1.0, 900.0); }',
      fragmentShader: 'varying vec4 vA; void main() { if (vA.y <= 0.0) discard; vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q), t = atan(q.y, q.x) + vA.w * 6.28, star = pow(max(0.0, 1.0 - r), 2.2) * (0.45 + 0.9 * pow(abs(cos(t * 2.5)), 6.0)) + exp(-r * r * 26.0) * 1.6; vec3 c = vA.z < 0.5 ? vec3(18.0, 11.0, 4.6) : vec3(9.0, 4.0, 1.2); gl_FragColor = vec4(c * star * vA.y, 1.0); }' })); this.fl.frustumCulled = false; this.fl.renderOrder = 7; this.fl.visible = false; scene.add(this.fl);
  }
  star(p, size, kind = 0) { const i = this.fi = (this.fi + 1) % this.M; this.fp.set([p.x, p.y, p.z], i * 3); this.fa.set([size, 1, kind, R()], i * 4); }
  light(p, r, c) { const i = this.li = (this.li + 1) % 7; lampU.uFireP.value[i].set(p.x, p.y, p.z, r); lampU.uFireC.value[i].set(...c); }
  fire(p, t, w = 0.010, size = 0.30, c = [16, 8.5, 2.6]) { const o = this.tp[this.ti = (this.ti + 1) % this.N]; o.p.copy(p); o.v.copy(t).sub(p); o.end = o.v.length(); o.v.divideScalar(o.end); o.l = o.end / 150 + 0.03; o.s = 0; o.w = w; o.c = c; this.star(p, size); this.light(p, 13, [c[0] * 0.9, c[1] * 0.95, c[2]]); this.star(t, 0.16, 1); }
  update(dt, cam, Hh) {
    const F = lampU.uFireC.value; for (let i = 0; i < 7; i++) F[i].multiplyScalar(Math.exp(-dt * 24)); let any = false; const Z1 = V(0, 0, 1), q = new THREE.Quaternion(), s = V();
    this.tp.forEach((o, i) => { if (o.l <= 0) { m.makeScale(0, 0, 0); this.tr.setMatrixAt(i, m); return; } any = true; o.s += dt * 150; o.l -= dt; const h = Math.min(o.end, o.s + 2.6), t = Math.min(o.end, o.s), L = Math.max(0.05, h - t); a.copy(o.p).addScaledVector(o.v, (h + t) / 2); q.setFromUnitVectors(Z1, o.v); m.compose(a, q, s.set(o.w, o.w, L)); this.tr.setMatrixAt(i, m); this.tr.instanceColor.setXYZ(i, ...o.c); }); this.tr.visible = any; if (any) this.tr.instanceMatrix.needsUpdate = this.tr.instanceColor.needsUpdate = true;
    let f = false; for (let i = 0; i < this.M; i++) if (this.fa[i * 4 + 1] > 0) { f = true; this.fa[i * 4 + 1] -= dt * (this.fa[i * 4 + 2] < 0.5 ? 17 : 8); } this.fl.visible = f; if (f) { this.fl.geometry.attributes.position.needsUpdate = this.fl.geometry.attributes.a.needsUpdate = true; this.fl.material.uniforms.uH.value = Hh * 0.5; }
  }
}

export class Attack {
  constructor(g, geo, mk) { this.g = g; const sc = g.scene; this.duct = new Duct(sc, g.stage.lv.mat); g.stage.keys.extra = [this.duct.mesh]; this.shots = new Shots(sc); this.z = [10.0, 15.8, 24.6, 11.2].map((s, i) => new Ghoul(geo, mk(s), g.ground, 21 + i * 7)); for (const z of this.z) { sc.add(z.b.group); z.onLand = (q) => { g.sfx?.body(q.pos); g.cam.shake(0.35); g.story.quake = Math.max(g.story.quake, 0.35); }; } g.stage.keys.actors.push(...this.z.map((z) => z.b.mesh)); this.gunYaw = null; this.burst = 0; this.acc = 0; this.reset(); }
  reset() { this.duct.reset(); for (const z of this.z) z.hide(); this.burst = 0; const gun = this.g.stage.lv.gun; this.gunT = yawAt(26.6) + Math.PI; gun.rotation.y = this.gunT; this.men = {}; }
  get near() { let q = null; for (const z of this.z) if (z.alive && (!q || z.dist < q.dist)) q = z; return q; }
  // one round from a man's shoulder at something; blood where it lands
  shoot(from, z, force = 0.25) { const g = this.g, t = z.b.boneWorld('head', V()); this.shots.fire(from, t); g.sfx?.gun(from); d.copy(t).sub(from).normalize(); g.fx.blood(t, d, 70, 1); z.kill(d, force); g.cam.shake(0.5); }
  fire(sec) { this.burst = sec; }
  update(dt, hero, busy) {
    const g = this.g; this.duct.update(dt); if (this.gone) { this.shots.update(dt, g.camera, g.h); return; } for (const z of this.z) { z.back = !!busy; if (!(busy && busy === z)) z.update(dt, hero, this.z); } this.shots.update(dt, g.camera, g.h);
    const gun = g.stage.lv.gun; gun.rotation.y += wrap(this.gunT - gun.rotation.y) * (1 - Math.exp(-dt * 2.6));
    if (this.burst > 0) { this.burst -= dt; this.acc += dt * 9.5; while (this.acc > 1) { this.acc -= 1; const y = gun.rotation.y, p = V(gun.position.x + Math.sin(y) * 1.6, 1.13, gun.position.z + Math.cos(y) * 1.6), tg = this.z.filter((z) => z.alive), q = tg[(R() * tg.length) | 0]; let t; if (q && R() < 0.5) { t = q.b.boneWorld(R() < 0.5 ? 'chest' : 'neck', V()); t.x += (R() - 0.5) * 0.3; t.y += (R() - 0.5) * 0.4; q.hp = (q.hp ?? 3) - 1; d.copy(t).sub(p).normalize(); g.fx.blood(t, d, 46, 1.2); if (q.hp <= 0) q.kill(d, 0.5); } else { const L = 3.2 + R() * 3; t = V(p.x + Math.sin(y + (R() - 0.5) * 0.22) * L, 0.9 + R() * 1.0, p.z + Math.cos(y) * L); g.fx.sparks(t, 7); } this.shots.fire(p, t, 0.018, 0.62, [24, 11, 3]); g.sfx?.heavy(p); g.cam.shake(0.16); } }
  }
}
