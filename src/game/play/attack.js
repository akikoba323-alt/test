// Five were missing. The air duct that runs over everybody's head, what is in it, and what the garrison
// does about it in a tunnel where nobody dares to hit a prop.
import * as THREE from 'three';
import { Body, DEAD_STYLE } from '../actor/body.js';
import { Ragdoll, track } from '../actor/ragdoll.js';
import { Rise, Over, posture, CRAWL } from '../actor/rise.js';
import { Nerves, Shoved, startle } from '../actor/react.js';
import { ill, grope } from '../actor/ill.js';
import { Dread, fallBoard, takeBoard } from './fear.js';
import { drive } from './hero.js';
import { lane } from './mate.js';
import { cx, yawAt, DUCT, H } from '../mine/drift.js';
import { MAT } from '../world/geo.js';
import { lampU } from '../render/lamps.js';
import { damp, wrap, smooth, clamp } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';
export { clinch } from './grapple.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), d = V(), m = new THREE.Matrix4(), UP = V(0, 1, 0), R = Math.random;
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

// where a round or a shoulder lands: how he goes down from it, how high up it is, which joint takes the push
const HIT = { head: ['cut', 1, 'headTop'], neck: ['cut', 1, 'neck'], chest: ['sag', 0.9, 'chest'], arm: ['sag', 0.9, 'uarmL'], thigh: ['leg', -0.6, 'thighL'] }, left = V(), spot = { x: 0, z: 0 };
export class Ghoul {
  constructor(geo, mat, ground, seed, kind) { this.b = new Body(geo, mat, ill(seed, DEAD_STYLE, kind), seed); this.n = new Nerves(this.b, 1.25); this.g = ground; this.radius = 0.22; this.b.group.visible = false; this.st = 'off'; this.t = 0; this.seed = seed; this.pace = 2.7; this.onLand = null; this.push = new Shoved(); this.slow = 0; this.rock = (p, r) => ground.resolve(p, r, spot, false); }
  get pos() { return this.b.pos; }
  get alive() { return this.st !== 'off' && this.st !== 'dead'; }
  hide() { this.st = 'off'; this.b.group.visible = false; this.rag = this.up = this.over = null; this.lock?.end(); this.lock = null; this.slow = 0; if (this.whole) { Object.assign(this.b.style, this.whole); this.whole = null; } this.b.limpArm = null; }
  // out of the duct on hands and knees, head first, whichever way round it was lying. hold: seconds on the floor. fast: it is up again almost at once
  drop(x, z, yaw, hold = 0.9, fast = false) {
    const B = this.b, tip = 0.35 + 0.5 * R(); this.hide(); B.group.visible = true; B.place(x, 0, z, yaw); B.update(1 / 60); const r = this.rag = this.limp('drop'); r.alive = 1; r.jerk.on = 0.5; left.set(Math.cos(yaw), 0, -Math.sin(yaw)); r.set(posture(CRAWL, x, z, yaw, 1.86, tip, R() < 0.5), V(Math.sin(yaw) * 0.5 + (R() - 0.5) * 0.4, -0.5, Math.cos(yaw) * 0.5 + (R() - 0.5) * 0.4), left.applyAxisAngle(UP, R() - 0.5), 0.5 + 1.1 * R());
    this.hold = hold * (0.75 + 0.5 * R()); this.fast = fast; this.set('fall');
  }
  // on its feet at z, out of sight, whatever it was doing before
  bring(z) { const B = this.b, S = this.whole, a = B.limpArm; this.whole = null; this.hide(); this.whole = S; B.limpArm = a; B.group.visible = true; B.place(cx(z) + lane(z), 0, z, Math.PI); B.vel.set(0, 0, 0); this.set('chase'); }
  limp(mode, o = {}) { return new Ragdoll(this.b, null, 1 / 60, () => 0, { mode, wall: this.rock, side: R() < 0.5 ? 'L' : 'R', ...o }); }
  set(st) { this.st = st; this.t = 0; }
  // thrown off: it goes as far as its feet can follow, and not always that far
  shove(dir, v = 2.1) { this.lock?.end(); this.lock = null; this.set('reel'); this.push.hit(this.b, dir.x * v, dir.z * v, 0.15 + 0.2 * R()); this.n.knock(dir.x * v * 0.7, dir.z * v * 0.7, 1, R() * 1.2 - 0.6); this.trip = R() < 0.3 ? 0.3 + 0.35 * R() : 9; this.stun = 1.0 + 1.1 * R(); this.wide = [0.5 + 0.6 * R(), 0.4 + 0.7 * R()]; }
  // somebody it runs past pushes it off: it staggers aside and comes on
  fend(dir) { if (this.up || this.rag || this.st === 'held') return; this.b.vel.addScaledVector(dir, 1.1); this.n.knock(dir.x * 1.5, dir.z * 1.5, 1, R() * 1.4 - 0.7); this.slow = 0.45 + 0.3 * R(); }
  // a round that does not stop it
  hurt(dir, part) { const [, high] = HIT[part], k = part === 'chest' || part === 'neck' ? 1.4 : 0.7; if (!this.up && !this.rag) { this.n.knock(dir.x * k, dir.z * k, high, R() * 1.6 - 0.8); this.slow = 0.35 + 0.35 * R(); } else if (this.rag) this.rag.kick(HIT[part][2], a.copy(dir).multiplyScalar(6));
    // and what it leaves: a leg that will not carry any more, an arm that only swings
    const S = this.b.style; if (part === 'thigh') { this.whole ||= { ...S }; Object.assign(S, { side: 'R', asym: Math.max(S.asym, 0.18), short: Math.max(S.short, 0.22), lurch: Math.max(S.lurch, 11), drag: 1, lift: S.lift * 0.7, cvT: Math.max(S.cvT, 0.07), rush: this.whole.rush * 0.72, walk: this.whole.walk * 0.75 }); } else if (part === 'arm') this.b.limpArm = 'L'; }
  // J: newton seconds left in it. A rifle round has about four; it stops in somebody, it does not throw them. Running, it goes on the way it ran
  kill(dir, part = 'head', J = 4) {
    if (this.st === 'dead') return; const [mode, , n] = HIT[part]; this.lock?.end(); this.lock = null; const B = this.b; if (this.rag) { this.rag.fallAs(mode); this.rag.alive = 0; this.rag.gaze = null; } else this.rag = this.limp(mode, { clutch: mode === 'sag' && R() < 0.5 ? (R() < 0.5 ? 'L' : 'R') : null });
    this.up = this.over = null; this.rag.kick(n, a.copy(dir).multiplyScalar(J)); B.jaw = 0.5; this.set('dead');
  }
  update(dt, T, others = []) {
    const B = this.b, A = B.add; this.t += dt; const t = this.t; if (this.st === 'off') return; if (this.st === 'dead') { this.rag.step(dt); return; }
    d.set(T.pos.x - B.pos.x, 0, T.pos.z - B.pos.z); const dist = this.dist = d.length() || 1, yaw = Math.atan2(d.x, d.z);
    // on the floor: nothing but weight, then it finds its way up
    if (this.st === 'fall' || this.st === 'heap') { const r = this.rag, p = r.p; B.steps.length = 0; B.feet.L.air = B.feet.R.air = true; r.step(dt); B.pos.set(p[0].x, 0, p[0].z); if (this.st === 'fall') { if (Math.min(p[0].y, p[7].y) < 0.24 || t > 1.5) { this.set('heap'); this.onLand?.(this); } } else if (t > this.hold) { this.eye = V(T.pos.x, 1.6, T.pos.z); this.up = new Rise(r, this.eye, { fast: this.fast, pace: this.fast ? 0.9 : undefined }); this.set('rise'); } return; }
    if (this.st === 'rise' && this.up) { this.eye.set(T.pos.x, 1.6, T.pos.z); B.steps.length = 0; if (this.up.step(dt)) { const p = this.rag.p[0]; B.pos.set(p.x, 0, p.z); return; } this.over = new Over(B); this.ot = 0; const q = this.up.spot, p = this.rag.p; this.up = this.rag = null; B.place(q.x, 0, q.z, q.yaw); B.trk = null; B.crouch = 1.35; for (const [s, n] of [['L', 5], ['R', 6]]) { const f = B.feet[s]; { const e = B.b['toe' + s].matrixWorld.elements, x = e[12] - p[n].x, y = e[14] - p[n].z; if (Math.hypot(x, y) > 0.06) f.yaw = q.yaw + clamp(wrap(Math.atan2(x, y) - q.yaw), -0.7, 0.7); } f.g.set(p[n].x, 0, p[n].z); B.solveAnkle(f); } }
    for (const k in A) A[k] = [0, 0, 0]; for (const s of ['L', 'R']) B.hand[s].w = damp(B.hand[s].w, 0, 9, dt); B.look.w = 1; B.look.yaw = clamp(wrap(yaw - B.yaw), -1.2, 1.2); this.slow = Math.max(0, this.slow - dt);
    if (this.st === 'rise') { const u = (this.ot += dt) / 0.55; B.crouchT = 0.3; A.sp1 = [12 * (1 - u), 0, 0]; A.sp2 = [14 * (1 - u), 0, 0]; B.jaw = 1; drive(B, Math.sin(yaw) * u * 1.4, Math.cos(yaw) * u * 1.4, yaw, dt, { turn: 3, accel: 3 }); this.g.move(B, dt, this.radius, []); if (u >= 1) this.set('rush'); }
    else if (this.st === 'rush' || this.st === 'chase') {
      let wx = d.x / dist, wz = d.z / dist, S = B.style, most = Math.min(this.pace, S.rush * 1.12), v = this.st === 'rush' ? S.rush * smooth(-0.2, 0.9, t) : clamp(2.25 + (dist - 1.5) * 0.45, Math.min(1.9, most), most); if (Math.abs(d.z) > 1.3) { const z1 = B.pos.z + Math.sign(d.z) * 0.85, ex = cx(z1) + lane(z1) - B.pos.x, ez = z1 - B.pos.z, l = Math.hypot(ex, ez); wx = ex / l; wz = ez / l; }
      const sq = this.g.squeeze(B.pos.z); v *= 1 - sq * 0.62; if (this.slow > 0) v *= 0.4; this.calm = Math.max(0, (this.calm || 0) - dt); if (this.calm > 0) v *= dist < 2.2 ? 0 : 0.6; if (this.back && dist < 1.7) v = 0; for (const o of others) if (o !== this && o.alive) { const ox = B.pos.x - o.pos.x, oz = B.pos.z - o.pos.z, l = Math.hypot(ox, oz); if (l < 0.6 && l > 0.01) { wx += ox / l * 0.8; wz += oz / l * 0.8; } }
      B.crouchT = 0.2; drive(B, wx * v, wz * v, sq > 0.5 ? yawAt(B.pos.z) - Math.PI / 2 : Math.atan2(wx, wz), dt, { accel: 8, turn: 8 }); grope(B, dt, smooth(0, 0.35, t) * (1 - sq * 0.3), smooth(1.5, 0.85, dist)); B.look.pitch = -0.1; if (sq > 0.5) B.look.yaw = clamp(wrap(yaw - B.yaw), -1.3, 1.3); B.jaw = 1; this.g.move(B, dt, this.radius - sq * 0.06, []);
    } else if (this.st === 'reel') {
      const on = this.push.step(B, dt), w = 1 - smooth(0.25, 0.9 + this.wide[0] * 0.5, t); A.uarmL = [-58 * w * this.wide[0], 0, 62 * w * this.wide[0]]; A.uarmR = [-50 * w * this.wide[1], 0, -66 * w * this.wide[1]]; A.farmL = [-34 * w, 0, 0]; A.farmR = [-26 * w, 0, 0]; A.sp2 = [-12 * w, 0, 0]; B.crouchT = 0.1 + 0.4 * w; this.g.move(B, dt, this.radius, []);
      if (t > this.trip) { B.update(dt); track(B); const r = this.rag = this.limp('drop'); r.alive = 1; r.jerk.on = 0.5; r.push('hips', a.copy(B.vel).multiplyScalar(0.3)); this.hold = 0.35 + 0.7 * R(); this.fast = R() < 0.5; this.set('heap'); this.onLand?.(this, 0.5); return; }
      if (!on && t > this.stun) { this.calm = 0.5 + 0.9 * R(); this.set('chase'); }
    }
    B.update(dt); if (this.over) { const k = 1 - smooth(0, 0.45, this.ot += this.st === 'rise' ? 0 : dt); this.over.apply(B, k); if (k <= 0) this.over = null; } track(B);
  }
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
  constructor(g, geo, mk) { this.g = g; const sc = g.scene; this.duct = new Duct(sc, g.stage.lv.mat); g.stage.keys.extra = [this.duct.mesh]; this.shots = new Shots(sc); this.z = [10.0, 15.8, 24.6, 11.2].map((s, i) => new Ghoul(geo, mk(s), g.ground, 21 + i * 7, ['fresh', 'ataxic', 'antalgic', 'hemiparetic'][i])); for (const z of this.z) { sc.add(z.b.group); z.onLand = (q, k = 1) => { g.sfx?.body(q.pos); g.cam.shake(0.35 * k); g.story.quake = Math.max(g.story.quake, 0.35 * k); this.bang(q.pos, 0.5 * k, 8); }; } g.stage.keys.actors.push(...this.z.map((z) => z.b.mesh)); this.gunYaw = null; this.burst = 0; this.acc = 0; this.reset(); }
  reset() { this.duct.reset(); for (const z of this.z) z.hide(); takeBoard(this.g); this.dread(); this.burst = 0; const gun = this.g.stage.lv.gun; this.gunT = yawAt(26.6) + Math.PI; gun.rotation.y = this.gunT; this.men = {}; }
  get near() { let q = null; for (const z of this.z) if (z.alive && (!q || z.dist < q.dist)) q = z; return q; }
  // everybody awake who has a body of his own
  folk() { const g = this.g; return [g.hero.b, g.mate.b, ...Object.values(g.people || {}).map((p) => p.b)].filter((b) => b.group.visible); }
  // the two who walk know where the nearest of them is, and are afraid of it
  dread() { const { hero, mate } = this.g; for (const h of [hero, mate]) { let q = null, n = 99; if (!this.gone) for (const z of this.z) if (z.alive) { const l = Math.hypot(z.pos.x - h.pos.x, z.pos.z - h.pos.z); if (l < n && Math.abs(h.b.floor) < 3) { n = l; q = z; } } h.threat = q ? { pos: q.pos, dist: n } : null; if (q && !h.dread) h.dread = new Dread(h.b); } }
  // something goes off: everybody awake starts, the soldiers and the ones behind the bars too
  bang(at, loud, reach = 14) { startle(this.folk(), at, loud, reach); this.g.stage.bang(at, loud, reach); }
  // one round from a man's shoulder that does not stop it, or goes past into the rock at p
  round(from, z, part, p) { const g = this.g, t = z ? z.b.boneWorld(part === 'arm' ? 'farmL' : part === 'thigh' ? 'shinR' : part, V()) : p; this.shots.fire(from, t); g.sfx?.gun(from); d.copy(t).sub(from).normalize(); if (z) { g.fx.blood(t, d, 34, 0.8); z.hurt(d, part); } else g.fx.sparks(t, 9); g.cam.shake(0.22); }
  // and one that does; blood where it lands
  shoot(from, z, part = 'head') { const g = this.g, t = z.b.boneWorld(part, V()); this.bang(from, 0.7, 10); this.shots.fire(from, t); g.sfx?.gun(from); d.copy(t).sub(from).normalize(); g.fx.blood(t, d, 70, 1); z.kill(d, part); g.cam.shake(0.5); }
  // the heavy gun, for so many seconds: six to nine rounds, the muzzle settles, six to nine more
  fire(sec) { if (!(this.burst > 0)) { this.bang(this.g.stage.lv.gun.position, 0.9); this.left = 6 + ((R() * 4) | 0); this.rest = 0; } this.burst = sec; }
  update(dt, hero, busy) {
    const g = this.g; this.duct.update(dt); this.dread(); fallBoard(g, dt); if (this.gone) { this.shots.update(dt, g.camera, g.h); return; } for (const z of this.z) { z.back = !!busy; if (!(busy && busy === z)) z.update(dt, hero, this.z); } this.shots.update(dt, g.camera, g.h);
    const gun = g.stage.lv.gun, G0 = this.g0 ||= gun.position.clone(), K = this.kick ||= { x: 0, v: 0, y: 0, w: 0 }; gun.rotation.y += wrap(this.gunT - gun.rotation.y) * (1 - Math.exp(-dt * 2.6));
    { const k = Math.max(1, Math.ceil(dt * 120)), h = dt / k; for (let n = 0; n < k; n++) { K.v += (-K.x * 5200 - K.v * 70) * h; K.x += K.v * h; K.w += (-K.y * 900 - K.w * 26) * h; K.y += K.w * h; } gun.position.set(G0.x - Math.sin(gun.rotation.y) * K.x, G0.y, G0.z - Math.cos(gun.rotation.y) * K.x); gun.rotation.x = -K.y; }                    // it jumps on its mount with every round
    if (this.burst > 0) { this.burst -= dt; this.rest -= dt; if (this.rest > 0) this.acc = 0.9; else this.acc += dt * 9.5; while (this.acc > 1) { this.acc -= 1; if (--this.left <= 0) { this.left = 6 + ((R() * 4) | 0); this.rest = 0.30 + 0.30 * R(); } K.v += 1.0 + 0.4 * R(); K.w += 0.10 + 0.10 * R(); if (this.gunner !== undefined) g.stage.troops.mind.shot(this.gunner, 0.30); const y = gun.rotation.y, p = V(gun.position.x + Math.sin(y) * 1.6, 1.13, gun.position.z + Math.cos(y) * 1.6), tg = this.z.filter((z) => z.alive), q = tg[(R() * tg.length) | 0]; let t; if (q && R() < 0.5) { const u = R(), part = u < 0.55 ? 'chest' : u < 0.7 ? 'neck' : u < 0.85 ? 'thigh' : 'arm', side = R() < 0.5 ? 'L' : 'R'; t = q.b.boneWorld(part === 'thigh' ? 'shin' + side : part === 'arm' ? 'farm' + side : part, V()); t.x += (R() - 0.5) * 0.16; t.y += (R() - 0.3) * 0.2; q.hp = (q.hp ?? 3) - 1; d.copy(t).sub(p).normalize(); g.fx.blood(t, d, 46, 1.2); if (q.hp <= 0) q.kill(d, part, 14); else q.hurt(d, part); } else { const L = 3.2 + R() * 3; t = V(p.x + Math.sin(y + (R() - 0.5) * 0.22) * L, 0.9 + R() * 1.0, p.z + Math.cos(y) * L); g.fx.sparks(t, 7); } this.shots.fire(p, t, 0.018, 0.62, [24, 11, 3]); g.sfx?.heavy(p); g.cam.shake(0.16); } }
  }
}
