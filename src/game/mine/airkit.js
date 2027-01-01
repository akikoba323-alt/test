// What the air plant is made with: turned parts, plates with holes, planks cut round openings, bricks, bolts,
// and cloth that has two shapes, one with the air in it and one without.
import * as THREE from 'three';
import { noise3 } from '../../core/rng.js';
import { MAT as M } from '../world/geo.js';

export const K = Math.PI, hs = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); }, n3 = (x, y, z, s = 0) => noise3(x + s * 17.3, y - s * 9.1, z + s * 5.7), sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wood = (c, w = 0.6) => ({ c, r: 0.62, m: 0, k: 13, w }), tint = (m, t) => ({ ...m, c: m.c.map((v) => v * t) });
export const curve = (P, n = 24, closed = false) => new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), closed, 'centripetal').getPoints(n).map((p) => [p.x, p.y, p.z]);

// how rock looks where a machine has cut it and people have rubbed along it since
export const rough = (x, y, z, k) => { const a = (s) => n3(x * 0.36, y * 0.42, z * 0.36, s + 31) * 0.19 + n3(x * 1.35, y * 1.8, z * 1.35, s + 35) * 0.060 + n3(x * 4.3, y * 5.2, z * 4.3, s + 39) * 0.015; return [x + a(0) * k, y + a(1) * k * 0.7, z + a(2) * k * 0.5]; };

const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), UPv = new THREE.Vector3(0, 1, 0);
// a turned part: profile [[along, radius], ...] round the axis from p in direction d. A repeated point makes a hard edge
export function lathe(G, p, d, prof, seg, m, o = {}) {
  A.set(...d).normalize(); U.copy(Math.abs(A.y) < 0.95 ? UPv : B.set(1, 0, 0)); U.addScaledVector(A, -U.dot(A)).normalize(); W.crossVectors(A, U); const b = G.bucket(o.bz ?? p[2]), rows = [], L = prof.length, a0 = o.a0 ?? 0, a1 = o.a1 ?? K * 2, sg = o.inside ? -1 : 1;
  const nrm = (i, j) => { const ds = prof[j][0] - prof[i][0], dr = prof[j][1] - prof[i][1], l = Math.hypot(ds, dr) || 1; return [-dr / l, ds / l]; };
  for (let i = 0; i < L; i++) { const same = (q, w) => Math.hypot(prof[q][0] - prof[w][0], prof[q][1] - prof[w][1]) < 1e-6; let n; const pr = i > 0 && !same(i, i - 1) ? nrm(i - 1, i) : null, nx = i < L - 1 && !same(i, i + 1) ? nrm(i, i + 1) : null; n = pr && nx ? [pr[0] + nx[0], pr[1] + nx[1]] : pr || nx || [0, 1]; const l = Math.hypot(...n) || 1, [s, r] = prof[i], row = [], mm = o.paint ? o.paint(i, m) : m; for (let k = 0; k <= seg; k++) { const t = a0 + (a1 - a0) * k / seg, c = Math.cos(t), q = Math.sin(t), ux = U.x * c + W.x * q, uy = U.y * c + W.y * q, uz = U.z * c + W.z * q; row.push(G.push(b, p[0] + A.x * s + ux * r, p[1] + A.y * s + uy * r, p[2] + A.z * s + uz * r, (A.x * n[0] + ux * n[1]) / l * sg, (A.y * n[0] + uy * n[1]) / l * sg, (A.z * n[0] + uz * n[1]) / l * sg, mm)); } rows.push(row); }
  for (let i = 0; i + 1 < L; i++) { if (Math.hypot(prof[i][0] - prof[i + 1][0], prof[i][1] - prof[i + 1][1]) < 1e-6) continue; for (let k = 0; k < seg; k++) { const a = rows[i][k], q = rows[i][k + 1], r = rows[i + 1][k + 1], s = rows[i + 1][k]; if (sg > 0) b.i.push(a, q, r, a, r, s); else b.i.push(a, r, q, a, s, r); } }
}
// a hexagonal head on a washer
export function bolt(G, p, d, r, m = M.steelD, turn = 0) { A.set(...d).normalize(); const q = (s) => [p[0] + A.x * s, p[1] + A.y * s, p[2] + A.z * s]; G.tube(q(-0.002), q(r * 0.25), r * 1.75, m, 10); G.tube(q(r * 0.25), q(r * 1.5), r, m, 6); void turn; }
export function rivet(G, p, d, r, m) { lathe(G, p, d, [[0, r], [r * 0.45, r * 0.86], [r * 0.78, r * 0.45], [r * 0.86, 0]], 7, m); }
// a flat plate in the plane z with a round hole; hole centre (x, y); half sizes to the four sides
export function holed(G, x, y, z, [l, r, d, u], R, th, m, seg = 48) {
  const b = G.bucket(z), rim = (t) => { const c = Math.cos(t), s = Math.sin(t), kx = c > 0 ? r / c : -l / c, ky = s > 0 ? u / s : -d / s, k = Math.min(Math.abs(c) < 1e-6 ? 1e9 : kx, Math.abs(s) < 1e-6 ? 1e9 : ky); return [c * k, s * k]; }, T = Array.from({ length: seg }, (_, i) => i / seg * K * 2); for (const [a, e] of [[r, u], [-l, u], [-l, -d], [r, -d]]) T.push((Math.atan2(e, a) + K * 2) % (K * 2)); T.sort((p, q) => p - q); T.push(K * 2);
  for (const s of [-1, 1]) { const Z = z + s * th / 2, I = [], O = []; for (const t of T) { const q = rim(t); I.push(G.push(b, x + Math.cos(t) * R, y + Math.sin(t) * R, Z, 0, 0, s, m)); O.push(G.push(b, x + q[0], y + q[1], Z, 0, 0, s, m)); } for (let i = 0; i + 1 < T.length; i++) if (s > 0) b.i.push(I[i], O[i], O[i + 1], I[i], O[i + 1], I[i + 1]); else b.i.push(I[i], O[i + 1], O[i], I[i], I[i + 1], O[i + 1]); }
  lathe(G, [x, y, z - th / 2], [0, 0, 1], [[0, R], [th, R]], seg, m, { inside: true });
  for (const [a, e, nx, ny] of [[[-l, -d], [-l, u], -1, 0], [[r, u], [r, -d], 1, 0], [[-l, u], [r, u], 0, 1], [[r, -d], [-l, -d], 0, -1]]) { const q = [[a, -1], [e, -1], [e, 1], [a, 1]].map(([v, s]) => G.push(b, x + v[0], y + v[1], z + s * th / 2, nx, ny, 0, m)); b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
}
// what is left of a row of upright planks when rectangular openings [x0, x1, y0, y1] are cut out of it
export function planks(G, x0, x1, top, open, z, bw, th, m, seed, o = {}) {
  const cuts = [...new Set([x0, x1, ...open.flatMap((q) => [q[0], q[1]])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b), rows = []; for (let i = 0; i + 1 < cuts.length; i++) { const n = Math.max(1, Math.round((cuts[i + 1] - cuts[i]) / bw)), w = (cuts[i + 1] - cuts[i]) / n; for (let k = 0; k < n; k++) rows.push([cuts[i] + w * k, cuts[i] + w * (k + 1)]); }
  rows.forEach(([a, b], n) => { const c = (a + b) / 2, H = typeof top === 'function' ? top(c) : top, gone = open.filter((q) => c > q[0] && c < q[1]).sort((p, q) => p[2] - q[2]); let y = o.y0 ?? -0.02; const t = 0.80 + hs(n * 3.7 + seed) * 0.36, put = (p, q) => { if (q - p > 0.02) G.box(c, (p + q) / 2, z + (hs(n + seed * 3) - 0.5) * (o.warp ?? 0.006), b - a - (o.gap ?? 0.005), q - p, th, tint(m, t), { r: 0.0035, rot: [0, (hs(n * 5 + seed) - 0.5) * 0.03, (hs(n * 7 + seed) - 0.5) * 0.004] }); }; for (const q of gone) { put(y, q[2]); y = q[3]; } put(y, H - hs(n * 11 + seed) * (o.ragged ?? 0.02)); });
}
// bricks laid in a region: keep(x, y) says whether there is wall at that place
export function bricks(G, x0, x1, y0, y1, z, keep, m, seed, o = {}) {
  const L = 0.232, H = 0.076, D = o.d ?? 0.11; for (let j = 0, y = y0 + H / 2; y < y1; j++, y += H) for (let x = x0 + (j % 2 ? 0 : L / 2); x < x1 + L / 2; x += L) { const pts = [-0.11, -0.055, 0, 0.055, 0.11].filter((d) => x + d > x0 && x + d < x1 && keep(x + d, y)); if (pts.length < 2) continue; const a = x + pts[0] - (pts[0] === -0.11 ? 0 : 0.02), b = x + pts[pts.length - 1] + (pts[pts.length - 1] === 0.11 ? 0 : 0.02), n = j * 61 + Math.round(x * 50) + seed, t = 0.62 + hs(n) * 0.62, gone = hs(n * 1.9) < (o.lost ?? 0.012); if (gone) continue; G.box((a + b) / 2, y, z + (hs(n * 3.3) - 0.5) * 0.007, b - a - 0.004, H - 0.011, D, { ...m, c: [m.c[0] * t, m.c[1] * t * (0.92 + hs(n * 2.1) * 0.16), m.c[2] * t] }, { r: 0.005, rot: [0, (hs(n * 5.1) - 0.5) * 0.012, (hs(n * 4.3) - 0.5) * 0.012] }); }
}
// a grid of points as a mesh of its own, with further shapes it can take: f(u, v, shape) -> point.
// The shapes are kept as differences, so several of them add up. two: seen from both sides
export function cloth(list, shapes, mat) {
  const P = [], Nn = [], C = [], S = [], I = [], MP = Array.from({ length: shapes }, () => []), MN = Array.from({ length: shapes }, () => []); let base = 0; const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const { f, nu, nv, m, two, wrap, side = 1, paint } of list) {
    const grid = (s) => { const p = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(f(i / nu, j / nv, s)); const q = (i, j) => p[j * (nu + 1) + i], n = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const l = q(i ? i - 1 : wrap ? nu - 1 : 0, j), r = q(i < nu ? i + 1 : wrap ? 1 : nu, j), d = q(i, Math.max(0, j - 1)), u = q(i, Math.min(nv, j + 1)); a.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); b.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]); a.cross(b).multiplyScalar(side); const k = a.length(); if (k > 1e-10) a.divideScalar(k); else a.set(0, 1, 0); n.push([a.x, a.y, a.z]); } return [p, n]; };
    const G0 = grid(-1), T = Array.from({ length: shapes }, (_, s) => grid(s)), n = (nu + 1) * (nv + 1);
    for (const sg of two ? [1, -1] : [1]) { for (let k = 0; k < n; k++) { const p = G0[0][k], q = G0[1][k], mm = paint ? paint(k % (nu + 1) / nu, Math.floor(k / (nu + 1)) / nv, m) : m; P.push(...p); Nn.push(q[0] * sg, q[1] * sg, q[2] * sg); C.push(...mm.c); S.push(mm.r, mm.m, mm.k, mm.w); for (let s = 0; s < shapes; s++) { const t = T[s][0][k], w = T[s][1][k]; MP[s].push(t[0] - p[0], t[1] - p[1], t[2] - p[2]); MN[s].push((w[0] - q[0]) * sg, (w[1] - q[1]) * sg, (w[2] - q[2]) * sg); } }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = base + j * (nu + 1) + i, e = o + nu + 1; if (sg * side > 0) I.push(o, o + 1, e + 1, o, e + 1, e); else I.push(o, e + 1, o + 1, o, e, e + 1); } base += n; }
  }
  const g = new THREE.BufferGeometry(), F = (v, n) => new THREE.Float32BufferAttribute(v, n); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(Nn, 3)); g.setAttribute('aCol', F(C, 3)); g.setAttribute('aSurf', F(S, 4)); g.setIndex(I); g.morphAttributes.position = MP.map((v) => F(v, 3)); g.morphAttributes.normal = MN.map((v) => F(v, 3)); g.morphTargetsRelative = true; g.computeBoundingSphere(); g.boundingSphere.radius += 0.3;
  const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.morphTargetInfluences = new Array(shapes).fill(0); o.userData.noWall = true; return o;
}
// a grid of points whose stuff changes from point to point
export function skin(G, f, nu, nv, m, see, z) { const P = [], b = G.bucket(z), A = new THREE.Vector3(), B = new THREE.Vector3(), id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], nrm = (i, j) => { const l = at(i - 1, j), r = at(i + 1, j), d = at(i, j - 1), u = at(i, j + 1); A.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); B.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]); return A.cross(B).normalize(); }, c = at(nu >> 1, nv >> 1), s = nrm(nu >> 1, nv >> 1).dot(B.set(see[0] - c[0], see[1] - c[1], see[2] - c[2])) < 0 ? -1 : 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j); nrm(i, j).multiplyScalar(s); id.push(G.push(b, ...p, A.x, A.y, A.z, m(i / nu, j / nv))); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, e = a + nu + 1; if (s > 0) b.i.push(id[a], id[a + 1], id[e + 1], id[a], id[e + 1], id[e]); else b.i.push(id[a], id[e + 1], id[a + 1], id[a], id[e], id[e + 1]); } }
