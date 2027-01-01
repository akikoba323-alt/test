// A clock and a mind for each of the people who are only drawn in numbers. The clips are the same few for everybody; what
// nobody shares is when he is where in them, how fast they run for him, when he stops, what he turns his head to, and what
// pushes him. One pose a body is put together here and handed to the shader as a single row of bones.
import * as THREE from 'three';
import { noise2 } from '../../core/rng.js';
import { clamp, sat, smooth, wrap } from '../actor/ik.js';
import { BONE_NAMES, BONE_INDEX, makeRig } from '../sculpt/rig.js';
import { IN_HAND } from '../actor/moves.js';

const NB = BONE_NAMES.length, N = NB * 12, R = Math.random, J = makeRig().J, pick = (re) => BONE_NAMES.map((n, i) => (re.test(n) ? i : -1)).filter((i) => i >= 0);
const BACK = BONE_NAMES.map((n, i) => (/root|hips|thigh|shin|foot|toe/.test(n) ? -1 : i)).filter((i) => i >= 0), SKULL = pick(/^(neck|head|jaw)$/), HEAD = pick(/^(head|jaw)$/), ARMS = pick(/^(clav|uarm|farm|ftw|hand|f\d|th[ab])/);
const spring = (o, x, v, goal, f, z, dt) => { const w = f * 6.2832, k = Math.max(1, Math.ceil(dt * w * 2)), h = dt / k; for (let j = 0; j < k; j++) { o[v] += (w * w * (goal - o[x]) - 2 * z * w * o[v]) * h; o[x] += o[v] * h; } };
// turn a set of bones about a joint (radians, x nods forward, y turns left, z leans), wherever the clip has put that joint
function bend(out, o, set, at, x, y, z) {
  if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 0.002) return; const b = J[at], q = o + BONE_INDEX[at] * 12, px = out[q] * b.x + out[q + 1] * b.y + out[q + 2] * b.z + out[q + 3], py = out[q + 4] * b.x + out[q + 5] * b.y + out[q + 6] * b.z + out[q + 7], pz = out[q + 8] * b.x + out[q + 9] * b.y + out[q + 10] * b.z + out[q + 11];
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z), a = cy * cz + sy * sx * sz, c = -cy * sz + sy * sx * cz, d = sy * cx, e = cx * sz, f = cx * cz, g = -sx, h = -sy * cz + cy * sx * sz, k = sy * sz + cy * sx * cz, l = cy * cx;
  for (const n of set) { const s = o + n * 12; for (let j = 0; j < 4; j++) { const t = j === 3 ? 1 : 0, X = out[s + j] - t * px, Y = out[s + 4 + j] - t * py, Z = out[s + 8 + j] - t * pz; out[s + j] = a * X + c * Y + d * Z + t * px; out[s + 4 + j] = e * X + f * Y + g * Z + t * py; out[s + 8 + j] = h * X + k * Y + l * Z + t * pz; } }
}
// the rifle: the first row of a soldier carries it. k: 0 in his right hand, 1 where the clip has laid it, between them on the way
const HR = BONE_INDEX.handR * 12, HELD = makeRig().M.handR.clone().multiply(IN_HAND), LET = HELD.clone().invert(), g1 = new THREE.Matrix4(), g2 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), one = new THREE.Vector3();
const row = (M, a, o) => M.set(a[o], a[o + 1], a[o + 2], a[o + 3], a[o + 4], a[o + 5], a[o + 6], a[o + 7], a[o + 8], a[o + 9], a[o + 10], a[o + 11], 0, 0, 0, 1).multiply(HELD);
function rifle(out, o, k, D, lain) {
  if (k >= 1) return; if (k <= 0) { out.copyWithin(o, o + HR, o + HR + 12); return; }
  row(g1, out, o + HR).decompose(p1, q1, one); row(g2, D, lain).decompose(p2, q2, one); const e = g1.compose(p1.lerp(p2, k), q1.slerp(q2, k), one.setScalar(1)).multiply(LET).elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[o + r * 4 + c] = e[c * 4 + r];
}
// what each clip of the cage may turn into while nobody makes a sound, and when somebody does. Hands stay about where they were
const CALM = [[0, 1, 2, 0, 3], [1, 2, 0, 1, 3], [2, 0, 1, 2, 2], [3, 0, 3, 1], [4, 7], [5, 6], [6, 5], [7, 4]], ROUSED = [[0, 2, 1], [1, 2, 0], [2, 1, 2], [0, 1, 2], [4, 7, 2], [2, 7, 5], [2, 7, 6], [7, 4, 2]];

class Crowd {
  // more: clips that are still being baked (horde.js, baking), for scenes further on
  constructor(n, baked, more) { this.more = more; this.n = n; this.D = baked.data; this.fps = baked.fps; this.clips = baked.clips; this.len = this.clips.map((c) => (c.go ? 1 : c.n / this.fps / c.per)); this.T = 0; this.W = []; this.np = 3; this.M = Array.from({ length: n }, (_, i) => this.born(i)); }
  born() { return { a: 0, b: 0, ta: 0, tb: 0, k: 0, s: R() * 997, nod: 0, nodv: 0, turn: 0, turnv: 0, lean: 0, leanv: 0, side: 0, sidev: 0, gx: 0, gy: 0, pitch: 0 }; }
  // a few poses of what is still to come; whoever needs one of those clips now gets all of it at once
  grow(k) { while (this.more && k-- > 0) { const r = this.more.next(); if (!r.done) continue; const { data, clips } = r.value, D = new Float32Array(this.D.length + data.length); D.set(this.D); D.set(data, this.D.length); clips.forEach((c) => { c.from += this.D.length / N; this.clips.push(c); this.len.push(c.go ? 1 : c.n / this.fps / c.per); }); this.D = D; this.more = null; } }
  // over to another clip, at a place of its own in it
  take(m, c, at = R()) { if (m.b !== m.a || c === m.a) return; m.b = c; m.tb = at * this.clips[c].n; m.k = 0; }
  run(m, dt, rate, over) { m.ta = (m.ta + dt * this.fps * rate * this.len[m.a]) % this.clips[m.a].n; if (m.b !== m.a) { m.tb = (m.tb + dt * this.fps * rate * this.len[m.b]) % this.clips[m.b].n; m.k += dt / over; if (m.k >= 1) { m.a = m.b; m.ta = m.tb; m.k = 0; } } }
  blend(m, out, o) {
    const D = this.D, put = (c, t, w, add) => { const { n, from } = this.clips[c], f = t | 0, u = (t - f) * w, v = w - u, p = (from + f) * N, q = (from + (f + 1) % n) * N; if (add) for (let j = 0; j < N; j++) out[o + j] += D[p + j] * v + D[q + j] * u; else for (let j = 0; j < N; j++) out[o + j] = D[p + j] * v + D[q + j] * u; };
    const k = smooth(0, 1, sat(m.k)); put(m.a, m.ta, 1 - k, false); if (k > 0) put(m.b, m.tb, k, true);
  }
}

export class Penned extends Crowd {
  set(i, clip, yaw, seed) { const m = this.M[i], r = (k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; Object.assign(m, { a: clip, b: clip, home: clip, ta: r(1) * this.clips[clip].n, yaw, want: yaw, base: 0.70 + 0.50 * r(2), rate: 1, still: 0, next: 2 + 8 * r(3), look: 4 * r(4), late: 0.15 + 1.05 * r(5) * r(6), ear: null, deaf: 0, up: 0, hold: 0, front: clip < 4, slow: 0.25 + 0.35 * r(7) }); }
  // a shove that runs on through the pack: with the arms up it goes 1.9 metres a second and a little more the harder it is, with them down 1.1. J: newton seconds
  push(x, z, dx, dz, J) { if (this.W.length < 6) this.W.push({ x, z, dx, dz, J, v: 1.55 + 0.012 * J, t: this.T, done: new Set() }); }
  // what each hears, he hears in his own time; the head goes first, and only some of them turn round or start to reach
  hear(i, x, z, loud) { const m = this.M[i]; if (m.ear || this.T < m.deaf) return; m.ear = { t: this.T + m.late * (0.5 + R()) * (loud > 0.9 ? 0.5 : 1), x, z, loud }; m.deaf = this.T + 1.5 + 3 * R(); }
  step(dt, A) {
    this.T += dt; const T = this.T, W = this.W; let up = 0;
    // from somewhere behind somebody throws himself forward, and it goes through to the bars; the more of them are roused the oftener
    if ((this.np -= dt) < 0) { const k = (R() * this.n) | 0, m = this.M[k]; if (!m.front) this.push(A[k * 4], A[k * 4 + 2], Math.sin(m.yaw), Math.cos(m.yaw), 35 + 75 * R() * R()); this.np = (1.2 + 3.5 * R()) * (1 - 0.65 * (this.stir || 0)) * 96 / this.n; }
    for (let i = 0; i < this.n; i++) { const m = this.M[i], x = A[i * 4], z = A[i * 4 + 2]; if (m.up > 0) up++;
      if (m.ear && T > m.ear.t) { const E = m.ear, a = Math.atan2(E.x - x, E.z - z), y = wrap(a - A[i * 4 + 3]); m.ear = null; m.gy = clamp(y, -1.15, 1.15); m.gx = -0.10 * R(); m.look = 1.2 + 2.5 * R(); if (E.loud > (m.front ? 0.05 : 0.2) + 0.5 * R()) { m.up = 2.5 + 4 * R(); if (!m.front) { m.want = m.yaw + clamp(wrap(a - m.yaw), -1.3, 1.3) * (0.5 + 0.5 * R()); m.back = T + 6 + 8 * R(); m.hold = 0.25 + 0.5 * R(); } if (R() < 0.6) { const L = ROUSED[m.home]; this.take(m, L[(R() * L.length) | 0]); m.next = 2.5 + 4 * R(); } } }
      m.look -= dt; if (m.look < 0) { m.look = 0.5 - 2.4 * Math.log(1 - R() * 0.98); m.gy = (R() - 0.5) * (R() < 0.25 ? 1.9 : 0.7); m.gx = (R() - (m.front ? 0.6 : 0.4)) * (m.front ? 0.34 : 0.42); }
      m.up = Math.max(0, m.up - dt); m.next -= dt; if (m.next < 0) { m.next = 3.5 + 7 * R(); const L = (m.up > 0 ? ROUSED : CALM)[m.home]; this.take(m, L[(R() * L.length) | 0]); }                             // four to ten seconds of one thing
      if (m.back && T > m.back) { m.want = m.yaw; m.back = 0; }
      // now and then one just stops; and one that has been hanging there nods off, and jerks awake
      m.still -= dt; if (m.still < -1 && R() < dt * 0.10) m.still = 0.25 + 1.4 * R() * R(); if (m.a === 3 || m.a === 5) { if (!m.doze && R() < dt * 0.09 && m.up <= 0) m.doze = 0.01; if (m.doze) { m.doze += dt; if (m.doze < 1.7) { m.gx = 0.55 * smooth(0, 1.6, m.doze); m.look = 1; } else { m.nodv -= 7 + 4 * R(); m.gx = -0.05; m.doze = 0; m.look = 0.6; } } } else m.doze = 0;
      const goal = m.still > 0 ? 0.05 : m.base * (0.55 + 0.9 * (0.5 + noise2(T * 0.45 + m.s, 3))) * (m.up > 0 ? 1.18 : 0.92); m.rate += (goal - m.rate) * (1 - Math.exp(-dt * 7)); this.run(m, dt, m.rate, 0.6);
      m.hold = Math.max(0, m.hold - dt); if (!m.hold) { const e = wrap(m.want - A[i * 4 + 3]); m.yv = (m.yv || 0) + clamp(clamp(e * 2.2, -1.5, 1.5) * (0.5 + m.slow) - (m.yv || 0), -4 * dt, 4 * dt); A[i * 4 + 3] += m.yv * dt; if (Math.abs(m.yv) > 0.2) m.side -= m.yv * dt * 0.10; }
      for (const w of W) if (!w.done.has(i)) { const dx = x - w.x, dz = z - w.z, d = dx * w.dx + dz * w.dz, o = Math.abs(dx * w.dz - dz * w.dx); if (d < -0.1 || o > 0.55 + d * 0.25) w.done.add(i); else if (T - w.t > d / w.v) { w.done.add(i); const q = w.J / 75 * Math.exp(-Math.max(0, d) / 2.2) * (0.7 + 0.6 * R()), c = Math.cos(A[i * 4 + 3]), s = Math.sin(A[i * 4 + 3]); m.leanv += 1.5 * q * (w.dx * s + w.dz * c); m.sidev += 1.5 * q * (w.dx * c - w.dz * s); m.nodv -= 1.2 * q; } }
      spring(m, 'lean', 'leanv', 0, 0.9, 0.35, dt); spring(m, 'side', 'sidev', 0, 0.8, 0.38, dt); spring(m, 'turn', 'turnv', m.gy, 1.5, 0.5, dt); spring(m, 'nod', 'nodv', m.gx, 1.7, 0.5, dt); m.pitch = clamp(m.lean, -0.25, 0.30) * 0.35;                // the whole of him goes with it a little, the back more
      if (m.front && m.leanv > 0.5 && W.length < 6 && R() < dt * 2) this.push(x, z, -Math.sin(m.yaw), -Math.cos(m.yaw), 35);    // the bars give it back
    }
    this.stir = up / this.n; if (W.length) this.W = W.filter((w) => T - w.t < 2.6);
  }
  write(i, out, o) { const m = this.M[i]; this.blend(m, out, o); bend(out, o, BACK, 'sp1', m.lean * 0.65, 0, -m.side); bend(out, o, SKULL, 'neck', m.nod - m.lean * 0.5, m.turn * 0.6, m.side * 0.5); bend(out, o, HEAD, 'head', m.nod * 0.4, m.turn * 0.4, m.turn * 0.18); }
}

// Soldiers. What a man does is set from outside; here he goes over to it, walks as fast as he gets on, takes the recoil of
// every round he fires, and starts when something bursts.
export class Garrison extends Crowd {
  set(i, clip) { if (!this.clips[clip]) this.grow(1e9); const m = this.M[i]; Object.assign(m, { a: clip, b: clip, k: 0, ta: R() * this.clips[clip].n, base: 0.85 + 0.3 * R(), v: 0, kick: 0, kickv: 0, up: 0, upv: 0, yw: 0, ywv: 0, heel: 0, heelv: 0, look: 1 + 4 * R(), gy: 0, gx: 0, fold: 0, foldT: 9, foldK: 0, lookAt: null, head: undefined, track: null, watch: null, once: undefined, rise: 0, yv: 0, aim: this.clips[clip].aim, q: [] }); }
  do(i, clip) { if (!this.clips[clip]) this.grow(1e9); const m = this.M[i]; if (m.b !== m.a) { m.a = m.k > 0.5 ? m.b : m.a; m.ta = m.k > 0.5 ? m.tb : m.ta; m.b = m.a; m.k = 0; } m.aim = this.clips[clip].aim; m.once = undefined; this.take(m, clip, this.clips[clip].go ? 0 : R()); }
  // one round out of his rifle
  shot(i, k = 1) { const m = this.M[i], r = (0.8 + 0.4 * R()) * k; m.kickv += 3.2 * r; m.upv += 2.3 * r; m.heelv += 0.85 * r; m.ywv += (R() - 0.35) * 1.1; }
  // he puts his weight behind the rifle and pushes somebody off with it. side: 1 to his left
  thrust(i, side) { const m = this.M[i], r = 0.85 + 0.3 * R(); m.leanv += 5.0 * r; m.upv += 1.8 * r; m.ywv += side * 2.2 * r; m.lookAt = null; }
  // he keeps his sights on something: f gives where it is, null to let go
  track(i, f) { const m = this.M[i]; m.track = f; if (!f) m.yv = 0; }
  // his eyes stay on somebody: f gives where, null to let go
  watch(i, f) { this.M[i].watch = f; }
  // one clip from its beginning to its end, and then clip `back`
  once(i, clip, back) { const m = this.M[i]; this.do(i, clip); m.tb = 0; if (m.a === clip) m.ta = 0; m.once = back; }
  // k: 1 something bursting two metres away. He folds up first and looks after
  fright(i, k, at) { const m = this.M[i]; m.q.push({ t: this.T + 0.07 + 0.06 * R(), k: k * (0.7 + 0.5 * R()), at }); }
  step(dt, A) {
    this.T += dt; const T = this.T;
    for (let i = 0; i < this.n; i++) { const m = this.M[i], c = this.clips[m.b !== m.a ? m.b : m.a], a = this.clips[m.a], rate = (q) => (q.go ? (m.v || 0) / (q.go.v * q.go.per) * q.n / this.fps : q.still ? 1 + (m.base - 1) * 0.35 + 0.06 * noise2(T * 0.3 + m.s, 2) : m.base * (0.8 + 0.4 * noise2(T * 0.3 + m.s, 2)));
      if (m.b !== m.a) m.tb = (m.tb + dt * this.fps * (rate(c) - rate(a)) * this.len[m.b] + c.n) % c.n; this.run(m, dt, rate(a), a.still || c.still ? 0.8 : 0.34);                          // each clip on its own clock; the legs go as far as he does
      for (const q of m.q) if (!q.on && T > q.t) { q.on = true; m.foldT = 0; m.foldK = Math.max(q.k, m.foldK * 0.5); if (q.at) { m.lookAt = { ...q.at, a: T + 0.25 + 0.25 * R(), b: T + 1.4 + 1.5 * R() }; } } if (m.q.length) m.q = m.q.filter((q) => !q.on); m.foldT += dt; m.fold = m.foldK * (m.foldT < 0.13 ? smooth(0, 0.13, m.foldT) : Math.pow(0.5, (m.foldT - 0.13) / 0.26));
      { const p = m.track?.(); let up = 0; if (p) { const dx = p.x - A[i * 4], dz = p.z - A[i * 4 + 2], e = wrap(Math.atan2(dx, dz) - A[i * 4 + 3] + noise2(T * 0.7 + m.s, 8) * 0.03); m.yv += clamp(clamp(e * 7, -3.2, 3.2) - m.yv, -16 * dt, 16 * dt); A[i * 4 + 3] = wrap(A[i * 4 + 3] + m.yv * dt); m.head = e; up = clamp(Math.atan2(p.y - 1.45, Math.hypot(dx, dz)), -0.5, 0.35); } m.rise += (up - m.rise) * (1 - Math.exp(-dt * 7)); }
      m.look -= dt; if (m.look < 0) { m.look = 0.8 - 2.6 * Math.log(1 - R() * 0.98); m.gy = (R() - 0.5) * 0.6; m.gx = (R() - 0.5) * 0.16; } let gy = m.gy, gx = m.gx; if (m.aim) { gy = gx = 0; } else if (c.still) { gy *= 1 - c.still; gx *= 1 - c.still; } const L = m.lookAt; if (L && T > L.a) { if (T > L.b) m.lookAt = null; else { gy = clamp(wrap(Math.atan2(L.x - A[i * 4], L.z - A[i * 4 + 2]) - A[i * 4 + 3]), -1.1, 1.1); gx = clamp(-(L.y - 1.6) * 0.3, -0.5, 0.35); } } else if (m.head !== undefined) gy = clamp(m.head, -1.1, 1.1); else if (m.watch) { const p = m.watch(); if (p) gy = clamp(wrap(Math.atan2(p.x - A[i * 4], p.z - A[i * 4 + 2]) - A[i * 4 + 3]), -1.15, 1.15); }
      if (m.once !== undefined && m.a === m.b && m.ta > c.n - 11) { const back = m.once; m.once = undefined; this.take(m, back); }
      spring(m, 'turn', 'turnv', gy, 2.0, 0.75, dt); spring(m, 'nod', 'nodv', gx, 2.0, 0.75, dt); spring(m, 'kick', 'kickv', 0, 6.0, 0.7, dt); spring(m, 'up', 'upv', 0, 4.2, 0.62, dt); spring(m, 'yw', 'ywv', 0, 4.0, 0.6, dt); spring(m, 'heel', 'heelv', 0, 1.1, 0.7, dt); spring(m, 'lean', 'leanv', 0, 1.1, 0.5, dt); m.pitch = -m.heel * 0.25 + m.lean * 0.5;
    }
  }
  write(i, out, o) { const m = this.M[i], f = m.fold; this.blend(m, out, o); bend(out, o, BACK, 'sp1', f * 0.20 - m.heel * 0.55 + m.lean * 0.5 - m.rise * 0.35, m.kick * 0.55, 0); bend(out, o, ARMS, 'chest', f * 0.10 - m.up * 0.45 - m.rise * 0.65, m.yw * 0.3 - m.kick * 0.25, 0); bend(out, o, SKULL, 'neck', m.nod * 0.5 + f * 0.24 + m.heel * 0.45 - m.kick * 0.6, m.turn * 0.55, 0); bend(out, o, HEAD, 'head', m.nod * 0.5 + f * 0.16, m.turn * 0.45, 0);
    const A = this.clips[m.a], B = this.clips[m.b]; if (A.laid || B.laid) { const C = A.laid ? A : B, k = smooth(0, 1, sat(m.k)); rifle(out, o, A.laid && B.laid ? 1 : A.laid ? 1 - k : k, this.D, (C.from + ((A.laid ? m.ta : m.tb) | 0)) * N); } else rifle(out, o, 0);
  }
  // where a point of the bind pose on one bone is in the world
  point(out, o, bone, p, A, i, scale, v) { const q = o + BONE_INDEX[bone] * 12, x = (out[q] * p[0] + out[q + 1] * p[1] + out[q + 2] * p[2] + out[q + 3]) * scale, y = (out[q + 4] * p[0] + out[q + 5] * p[1] + out[q + 6] * p[2] + out[q + 7]) * scale, z = (out[q + 8] * p[0] + out[q + 9] * p[1] + out[q + 10] * p[2] + out[q + 11]) * scale, c = Math.cos(A[i * 4 + 3]), s = Math.sin(A[i * 4 + 3]); return v.set(A[i * 4] + c * x + s * z, A[i * 4 + 1] + y, A[i * 4 + 2] - s * x + c * z); }
}
