// The parts of a face that have to be exact: lids with a real edge and a fold above them, the ball of the
// eye with its cornea, lashes, teeth in their gums, a tongue. Laid out loop by loop, so they can bend and
// close cleanly. Head-local metres, mirrored for the two sides. Same piece format as hard.js.
import * as THREE from 'three';
import { evalSDF } from './forms.js';
const LIP = 0.0185;   // where the lips meet (face.js)

const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, g1 = (x, s) => Math.exp(-(x * x) / (s * s));
const smax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * 0.25; };
export const BALL = { x: 0.0312, y: 0.0835, z: 0.0618, r: 0.0122 }, LID = 0.0019;
// the opening between the lids: a from the outer corner round over the top. Returns offsets from the eye's centre
const rim = (a, op) => { const c = Math.cos(a), s = Math.sin(a), up = s > 0, k = Math.abs(s); let x = 0.0002 + 0.0142 * c, y = up ? 0.0052 * op * k ** 0.80 : -0.0042 * k ** 0.92; x += (up ? -0.0013 : 0.0016) * k * k; if (c < -0.80) { const q = (-c - 0.80) / 0.20; x -= q * q * 0.0014; y *= 1 - q * 0.15; } return [x, y + x * 0.055]; };
const out = (a) => { const c = Math.cos(a), s = Math.sin(a); return [0.0010 + (c > 0 ? 0.0222 : 0.0184) * c, 0.0010 + (s > 0 ? 0.0184 : 0.0168) * s]; };
// how far outside (+) the hole a point is; the sculpted head is cut open there so that nothing lies under the lids
export const hole = (ex, ey) => (Math.hypot((ex - 0.0010) / (ex > 0 ? 0.0170 : 0.0136), (ey - 0.0010) / (ey > 0 ? 0.0134 : 0.0118)) - 1) * 0.013;

// the ball is a little wider than it is high where the lids hide it. Height of its surface, r: how large
const wide = (b) => 1 + 0.30 * Math.sin(Math.min(b, 1.57)) ** 4;
const ballZ = (x, y, r) => { let X = x; for (let i = 0; i < 6; i++) { const s = Math.min(1, Math.hypot(X, y) / r); X = lerp(X, x / (1 + 0.30 * s ** 4), 0.8); } const q = r * r - X * X - y * y; return [Math.sqrt(Math.max(r * r * 0.02, q)), Math.hypot(X, y) / r]; };
export function eyes(rig, prims, o, M) {
  const H = rig.J.head, P = prims.filter((p) => p.tag !== 'eyehole'), res = [], fem = o.female ? 1 : 0, age = o.age, B = BALL;
  for (const m of [1, -1]) {
    const W = (x, y, z) => V(H.x + m * (B.x + x), H.y + B.y + y, H.z + z), D = (x, y, z) => evalSDF(P, H.x + m * (B.x + x), H.y + B.y + y, H.z + z), memo = new Map();
    const skin = (x, y) => { const k = Math.round(x * 4e5) * 1e6 + Math.round(y * 4e5); let z = memo.get(k); if (z === undefined) { z = 0.108; for (let i = 0; i < 90; i++) { const d = D(x, y, z); if (d < 2e-5) break; z -= d * 0.7; } memo.set(k, z); } return z; };
    const fold = (x) => { const u = (x + 0.0006) / 0.0155; return 0.0052 * o.open * Math.sqrt(Math.max(0, 1 - u * u)) * 0.95 + 0.0030 + 0.0012 * fem - age * 0.0009 + x * 0.05; };
    const top = (x, y) => { // the skin: the socket, pushed out by the ball behind the lid, with a fold where the lid tucks in
      const R = B.r + LID, [q0, rho] = ballZ(x, y, R), q = q0 - Math.max(0, rho - 0.97) * R * 4, f = skin(x, y); let z = lerp(smax(f, B.z + q, 0.0060), f, ss(1.20, 1.45, rho)); const w = ss(-0.0165, -0.0095, x) * ss(0.0178, 0.0105, x), e = y - fold(x);
      if (y > 0) z += w * (-0.00125 * g1(e, 0.00085) + (0.00055 + age * 0.0007) * g1(e - 0.0021, 0.0019)); else z += -0.00035 * (0.4 + age) * g1(y + 0.0068 + x * x * 12, 0.0010) * w; return z; };
    const nrm = (x, y) => { const e = 0.00035, a = (top(x + e, y) - top(x - e, y)) / (2 * e), b = (top(x, y + e) - top(x, y - e)) / (2 * e); return V(-m * a, -b, 1).normalize(); };
    // ---- lids
    const N = 56, T = [0.045, 0.10, 0.165, 0.235, 0.31, 0.395, 0.49, 0.60, 0.73, 0.87, 1], pos = [], nr = [], idx = [], L = T.length + 4, push = (p, n) => { pos.push(p.x, p.y, p.z); nr.push(n.x, n.y, n.z); };
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, [x, y] = rim(a, o.open), [ox, oy] = out(a); let dx = Math.cos(a) * 0.55 + (x - 0.0002) * 8, dy = Math.sin(a) + y * 40; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const ball = (X, Y, r) => B.z + ballZ(X, Y, r)[0], flat = V(-m * dx, -dy, 0), corner = ss(0.9, 1.0, Math.abs(Math.cos(a)));
      { const X = x + dx * 0.0009, Y = y + dy * 0.0009; push(W(X, Y, ball(X, Y, B.r - 0.0002)), flat); } push(W(x, y, ball(x, y, B.r + 0.00025)), flat.clone().multiplyScalar(0.9).add(V(0, 0, 0.35)).normalize());   // behind the edge, its inner lip
      const X1 = x + dx * 0.00055, Y1 = y + dy * 0.00055, zt = top(X1, Y1), zi = ball(x, y, B.r + 0.00025); push(W(x + dx * 0.00012, y + dy * 0.00012, lerp(zi, zt, 0.62)), flat.clone().multiplyScalar(0.75).add(V(0, 0, 0.62)).normalize()); push(W(X1 * 1, Y1, zt - 0.00018), nrm(X1, Y1).add(flat.clone().multiplyScalar(0.55)).normalize()); void corner;
      const mx = x + dx * 0.0011, my = y + dy * 0.0011; for (const t of T) { const X = lerp(mx, ox, t), Y = lerp(my, oy, t), n = nrm(X, Y), k = 0.00016 * ss(0.55, 0.85, t) * (t === 1 ? 0.6 : 1); push(W(X, Y, top(X, Y)).addScaledVector(n, k), n); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j + 1 < L; j++) { const a = i * L + j, b = ((i + 1) % N) * L + j; if (m > 0) idx.push(a, a + 1, b + 1, a, b + 1, b); else idx.push(a, b + 1, a + 1, a, b, b + 1); }
    { const P0 = (i) => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), t = idx.slice(30, 33).map(P0), n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])); if (n.dot(V(nr[idx[30] * 3], nr[idx[30] * 3 + 1], nr[idx[30] * 3 + 2])) < 0) for (let q = 0; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]]; }
    res.push({ pos, nrm: nr, idx, mat: M.SKIN, bones: ['head'], keep: true });
    // ---- the ball, front half
    { const p = [], n = [], t = [], R = 16, S = 30; for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) { const b = j / R * 1.62, a = i / S * Math.PI * 2, d = V(Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)); const wd = wide(b), c = W(0, 0, B.z).addScaledVector(V(d.x * wd, d.y, d.z), B.r); p.push(c.x, c.y, c.z); n.push(d.x, d.y, d.z); } for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; t.push(a, a + S, b + S, a, b + S, b); } res.push({ pos: p, nrm: n, idx: t, mat: M.EYE, bones: ['head'], ex: [0, 0, 0, 0], keep: true }); }
    // ---- lashes: thin blades rooted in the outer edge, sweeping out and up (or down). ex: y = how far along, w = this is a lash
    { const p = [], n = [], t = [], ev = [], h = (q) => { const s = Math.sin(q * 127.1 + (m > 0 ? 0 : 5)) * 43758.5453; return s - Math.floor(s); };
      for (const [cnt, a0, a1, len, up] of [[fem ? 46 : 38, 0.10, 2.62, fem ? 0.0082 : 0.0062, 1], [24, -0.25, -2.45, 0.0034, -1]]) for (let i = 0; i < cnt; i++) {
        const f = (i + h(i + up) * 0.7) / cnt, a = lerp(a0, a1, f), [x, y] = rim(a, o.open), X = x, Y = y + up * 0.0007, root = W(X, Y, top(X, Y) - 0.0003), fan = lerp(0.95, -0.35, f) + (h(i * 3 + 7) - 0.5) * 0.35, Lh = len * 0.85 * (0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, 0.25 + (1 - f) * 0.75))) * (0.8 + 0.35 * h(i * 5 + 1)), w = 0.00016, base = p.length / 3;
        for (let k = 0; k <= 4; k++) { const u = k / 4, lift = up > 0 ? -0.0006 * Math.sin(u * 3) + Lh * 0.62 * u * u : -Lh * 0.60 * u * (1 - u * 0.35), c = root.clone().add(V(m * fan * Lh * 0.62 * u, lift, Lh * 0.86 * u * (1 - 0.30 * u))), q = w * (1 - u * 0.92); for (const s of [-1, 1]) { p.push(c.x + s * q, c.y, c.z); n.push(0, 0.35 * up, 0.94); ev.push([0, u, 0, 1]); } if (k) { const b = base + (k - 1) * 2; t.push(b, b + 1, b + 3, b, b + 3, b + 2, b, b + 3, b + 1, b, b + 2, b + 3); } }
      } res.push({ pos: p, nrm: n, idx: t, mat: M.HAIR, bones: ['head'], exv: ev, keep: true }); }
  }
  return res;
}

// teeth stand on a curve behind the lips; the lower row belongs to the jaw
export function mouth(rig, o, M) {
  const H = rig.J.head, res = [], A = (t, r, z) => V(H.x + Math.sin(t) * (0.0235 + r), 0, H.z + 0.0500 + z + Math.cos(t) * (0.0285 + r));
  for (const [row, bone] of [[1, 'head'], [-1, 'jaw']]) {
    const wd = row > 0 ? [8.4, 6.6, 7.4, 6.8, 6.6, 8.5] : [5.4, 5.9, 6.7, 6.9, 7.0, 9.0], ht = row > 0 ? [9.6, 8.2, 9.4, 8.0, 7.4, 7.0] : [8.2, 8.4, 9.2, 8.2, 7.6, 7.0], z0 = row > 0 ? -0.0014 : -0.0062, edge = LIP + (row > 0 ? -0.0006 : -0.0008), P = [], N = [], I = [], E = [];
    for (const s of [1, -1]) { let t = 0; for (let i = 0; i < 6; i++) {
      const w = wd[i] / 1000, h = ht[i] / 1000, r = 0.0262, dt = w / r, tc = t + dt / 2, j = Math.sin(i * 7.3 + s * 2.1 + row) * 0.00025, c = A(s * tc, 0, z0 + j), f = V(Math.sin(s * tc), 0, Math.cos(s * tc)), x = V(f.z, 0, -f.x), K = 12, V0 = P.length / 3, dep = i < 3 ? 0.0030 : 0.0046, drop = (i === 2 ? 0.0004 : i === 1 ? -0.0005 : 0) * row * -1 + Math.sin(i * 3.1 + s) * 0.00015; t += dt * 1.005;
      const Lv = [0, 0.18, 0.42, 0.68, 0.86, 0.96, 1]; for (const v of Lv) { const ww = w * 0.5 * (0.80 + 0.20 * ss(0, 0.6, v)) * (v === 1 ? 0.80 : v > 0.9 ? 0.93 : 0.985) * (i === 2 ? 1 - 0.35 * ss(0.6, 1, v) : 1), dd = dep * (1 - 0.62 * ss(0.15, 1, v) * (i < 3 ? 1 : 0.25)) * (v === 1 ? 0.5 : 1), y = edge + row * (h * (1 - v)) + drop - row * (i === 2 && v === 1 ? 0.0003 : 0); for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), px = Math.sign(ca) * Math.abs(ca) ** 0.55 * ww, pz = Math.sign(sa) * Math.abs(sa) ** 0.75 * dd - dep * 0.35 * ss(0.2, 1, v) * (i < 3 ? 0.5 : 0) + 0.0005 * Math.sin(v * 2.6), q = c.clone().addScaledVector(x, px).addScaledVector(f, pz); q.y = H.y + y; P.push(q.x, q.y, q.z); const n = x.clone().multiplyScalar(ca * 0.55).addScaledVector(f, sa).add(V(0, v === 1 ? -row * 1.4 : v > 0.9 ? -row * 0.5 : 0, 0)).normalize(); N.push(n.x, n.y, n.z); E.push([0, v, 0, 1]); } }
      for (let a = 0; a + 1 < Lv.length; a++) for (let k = 0; k < K; k++) { const p = V0 + a * K + k, q = V0 + a * K + (k + 1) % K; if (row > 0) I.push(p, p + K, q + K, p, q + K, q); else I.push(p, q + K, p + K, p, q, q + K); } { const b = V0 + (Lv.length - 1) * K; for (let k = 1; k + 1 < K; k++) I.push(b, row > 0 ? b + k : b + k + 1, row > 0 ? b + k + 1 : b + k); } } }
    fix(P, N, I); res.push({ pos: P, nrm: N, idx: I, mat: M.EYE, bones: [bone], exv: E, keep: true });
    { const p = [], n = [], ix = [], ev = [], S = 40, K = 9; for (let i = 0; i <= S; i++) { const t = (i / S * 2 - 1) * 1.62, c = A(t, -0.0006, z0), f = V(Math.sin(t), 0, Math.cos(t)), sc = Math.abs(Math.sin(i * 1.55)) * 0.0006; c.y = H.y + edge + row * (0.0096 - sc); for (let k = 0; k < K; k++) { const a = k / (K - 1) * Math.PI * 1.15 - 0.25, d = f.clone().multiplyScalar(Math.cos(a)).add(V(0, row * Math.sin(a) - 0.15 * row, 0)), q = c.clone().addScaledVector(f, Math.cos(a) * 0.0026).add(V(0, row * Math.sin(a) * 0.0050, 0)); p.push(q.x, q.y, q.z); d.normalize(); n.push(d.x, d.y, d.z); ev.push([0, 0.5, 1, 1]); } } for (let i = 0; i < S; i++) for (let k = 0; k + 1 < K; k++) { const a = i * K + k, b = a + K; ix.push(a, b, b + 1, a, b + 1, a + 1); } fix(p, n, ix); res.push({ pos: p, nrm: n, idx: ix, mat: M.EYE, bones: [bone], exv: ev, keep: true }); }
  }
  { const p = [], n = [], ix = [], ev = [], S = 16, K = 14; for (let i = 0; i <= S; i++) { const u = i / S, z = lerp(0.022, 0.0735, u), w = 0.0175 * Math.sqrt(Math.max(0.02, 1 - (Math.max(0, u - 0.45) / 0.56) ** 2.4)), h = 0.0060 * Math.sqrt(Math.max(0.02, 1 - u ** 5)), y = LIP - 0.0098 + 0.0030 * Math.sin(u * 2.4); for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), g = s > 0 ? -0.0011 * g1(c * w, 0.0035) : 0; p.push(H.x + c * w, H.y + y + s * h + g, H.z + z); const d = V(c * 0.5, s, 0.9 * ss(0.8, 1, u)).normalize(); n.push(d.x, d.y, d.z); ev.push([0, 0.9, 1, 1]); } } for (let i = 0; i < S; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; ix.push(a, a + K, b + K, a, b + K, b); } for (let k = 1; k + 1 < K; k++) ix.push(S * K, S * K + k, S * K + k + 1); fix(p, n, ix); res.push({ pos: p, nrm: n, idx: ix, mat: M.EYE, bones: ['jaw'], exv: ev, keep: true }); }
  return res;
}
// hairs that got away from the knot: at the temples, in front of the ears and in the nape. ex.x marks a strand, ex.y is how far along
export function strays(rig, prims, o) {
  const H = rig.J.head, D = (p) => evalSDF(prims, p.x, p.y, p.z), F = (x, y, z) => V(H.x + x, H.y + y, H.z + z), P = [], N = [], I = [], E = [], h = (q) => { const s = Math.sin(q * 91.17 + 4.2) * 43758.5453; return s - Math.floor(s); };
  const grad = (p) => { const e = 0.001, d = D(p); return V(D(V(p.x + e, p.y, p.z)) - d, D(V(p.x, p.y + e, p.z)) - d, D(V(p.x, p.y, p.z + e)) - d).normalize(); };
  const strand = (root, dir, len, lift, curl, w, seed) => { const n = 12, p = root.clone(), d = dir.clone().normalize(), base = P.length / 3; for (let i = 0; i <= n; i++) { const u = i / n, g = grad(p), sd = V(0, 0, 0).crossVectors(d, g).normalize(), q = w * (1 - u * 0.75); for (const s of [-1, 1]) { P.push(p.x + sd.x * s * q, p.y + sd.y * s * q, p.z + sd.z * s * q); N.push(g.x, g.y, g.z); E.push([1, seed, 0, 0]); } if (i) { const b = base + (i - 1) * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2, b, b + 3, b + 1, b, b + 2, b + 3); }
    d.y -= 0.16 * (0.4 + u); d.addScaledVector(sd, Math.sin(u * 5 + seed * 6) * curl); d.normalize(); p.addScaledVector(d, len / n); const c = D(p), want = lift * Math.sin(Math.min(1, u * 1.4) * 1.57) - 0.0008; if (c < want) p.addScaledVector(grad(p), want - c); } };
  for (const m of [1, -1]) { for (let i = 0; i < 26; i++) { const a = h(i + (m > 0 ? 0 : 50)), b = h(i * 3 + 7), c = h(i * 7 + 1); strand(F(m * (0.058 + 0.012 * a), 0.128 - 0.034 * a + 0.010 * b, 0.040 - 0.030 * a), V(m * 0.25, -0.75, -0.10 + 0.5 * (b - 0.5)), 0.030 + 0.062 * c * c, 0.0016 + 0.0040 * b, 0.10 * (c - 0.5), 0.00022, a); } for (let i = 0; i < 16; i++) { const a = h(i * 5 + 90), b = h(i * 11 + 30); strand(F(m * (0.010 + 0.040 * a), 0.040 + 0.012 * b, -0.080 + 0.03 * a), V(m * 0.1 * a, -0.9, 0.05), 0.016 + 0.030 * b, 0.0014 + 0.002 * a, 0.14 * (b - 0.5), 0.00020, b); } }
  for (let i = 0; i < 30; i++) { const a = h(i * 13 + 2) * 2 - 1, b = h(i * 17 + 5); strand(F(a * 0.045, 0.150 - Math.abs(a) * 0.012, 0.062 - Math.abs(a) * 0.020), V(a * 0.5, 0.75, -0.8), 0.020 + 0.035 * b, 0.0030 + 0.005 * b, 0.12 * (h(i) - 0.5), 0.00018, b); }
  return [{ pos: P, nrm: N, idx: I, mat: o.mat, bones: ['head'], exv: E, keep: true }];
}
// turn every triangle to the side its normals look to
function fix(P, N, I) { const a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0); for (let t = 0; t < I.length; t += 3) { const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; a.set(P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]); b.set(P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]); c.crossVectors(a, b); if (c.x * (N[i] + N[j] + N[k]) + c.y * (N[i + 1] + N[j + 1] + N[k + 1]) + c.z * (N[i + 2] + N[j + 2] + N[k + 2]) < 0) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; } }
