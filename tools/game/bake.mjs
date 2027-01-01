// Sculpts the game characters offline: node tools/game/bake.mjs [worker soldier zombie]
// Writes gzip-packed meshes to src/game/assets/<name>[_lodN].bin
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import './clothcache.mjs';
import { hole } from '../../src/game/sculpt/features.js';
import { faceOf, marks } from '../../src/game/sculpt/face.js';
import { buildPrimIndex, evalIndexed } from '../../src/character/mesher.js';
import { makeRig } from '../../src/game/sculpt/rig.js';
import { buildMesh, packMesh, occlusion } from '../../src/game/sculpt/build.js';
import { shade } from './shade.mjs';
import { SOLDIER } from '../../src/game/sculpt/soldier.js';
import { ZOMBIE } from '../../src/game/sculpt/zombie.js';
import { DEADARM } from '../../src/game/sculpt/deadarm.js';
import { JONAH, MARCUS, JONAH0, MARCUS0, MAN, WOMAN, MAN1, MAN2, WOMAN1, FACES } from '../../src/game/sculpt/staff.js';

const out = process.env.OUT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/game/assets');
await MeshoptSimplifier.ready;
// quadric reduction that protects folds, straps and material borders; keeps the dense normals
// a face has to bend: an even net of points that must stay, finest round the lips and the eyes; wider ones on the neck, which turns and bends, and on the fingers
function mimic(m) {
  const keep = new Uint8Array(m.nV), grid = new Map(), C = 0.0085, E = [0.0312, 0.0835, 0.0618]; let n = 0;
  const shell = (v) => { const x = m.pos[v * 3], y = m.pos[v * 3 + 1] - 1.605, z = m.pos[v * 3 + 2]; return Math.abs(x) > 0.056 && Math.abs(x) < 0.12 && y > 0.038 && y < 0.118 && z > -0.050 && z < 0.006 && m.mat[v * 8] > 0.5; };   // the ears
  const gap = (x, y, z, v) => { if (m.net?.[v]) return m.net[v]; if (shell(v)) return m.nrm[v * 3] * x > 0 ? 0.0023 : 0.0048; if (Math.abs(x) > 0.5) return Math.abs(x) < 0.560 ? 0.0038 : 0.0046; if (y < -0.045 || z < 0.012) return 0.0066; x = Math.abs(x); const e = Math.hypot(x - E[0], (y - E[1]) * 1.15, (z - E[2]) * 0.6); if (e < 0.0215) return 0.0016; if (x < 0.033 && y > -0.002 && y < 0.040) return 0.0017; if (y > 0.094 && y < 0.122 && x < 0.060) return 0.0028; if (x < 0.062 && y > -0.020 && y < 0.094) return 0.0034; return 0.0050; };
  const order = [...Array(m.nV).keys()].filter((v) => { const y = m.pos[v * 3 + 1] - 1.605, z = m.pos[v * 3 + 2]; return m.net?.[v] || (Math.abs(m.pos[v * 3]) > (m.mat[v * 8 + 2] > 0.5 ? 0.535 : 0.572) && y > -0.80 && m.mat[v * 8] + m.mat[v * 8 + 2] > 0.5 && !m.from[v]) || shell(v) || m.mat[v * 8] > 0.5 && ((z > 0.012 && y > -0.045 && y < 0.160) || (y > -0.160 && y < 0.030 && z > -0.085 && Math.abs(m.pos[v * 3]) < 0.085)); }); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const v of m.lock || []) keep[v] = 1;
  for (const v of order) { const x = m.pos[v * 3], y = m.pos[v * 3 + 1] - 1.605, z = m.pos[v * 3 + 2], g = gap(x, y, z, v), i = Math.floor(x / C), j = Math.floor(y / C), k = Math.floor(z / C); let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (let c = -1; c < 2 && ok; c++) for (const u of grid.get((i + a) * 1e6 + (j + b) * 1e3 + k + c) || []) if (!(m.net?.[v] && (m.net[u] !== m.net[v] || m.nrm[u * 3] * m.nrm[v * 3] + m.nrm[u * 3 + 1] * m.nrm[v * 3 + 1] + m.nrm[u * 3 + 2] * m.nrm[v * 3 + 2] < 0.3)) && Math.hypot(m.pos[u * 3] - x, m.pos[u * 3 + 1] - 1.605 - y, m.pos[u * 3 + 2] - z) < g) { ok = false; break; } if (!ok) continue; const q = i * 1e6 + j * 1e3 + k; if (!grid.has(q)) grid.set(q, []); grid.get(q).push(v); keep[v] = 1; n++; }
  console.log('  face net', n); return keep;
}
function reduce(m, tris, err = 0.02, mw = 0.4, opt = ['LockBorder'], nw = 0.35, face = false) {
  const pos = new Float32Array(m.pos), A = 9, at = new Float32Array(m.nV * A);
  for (let v = 0; v < m.nV; v++) {
    for (let a = 0; a < 3; a++) at[v * A + a] = m.nrm[v * 3 + a];
    at[v * A + 3] = m.ao[v]; at[v * A + 4] = m.ex[v * 4 + 2];
    for (let k = 0; k < 4; k++) at[v * A + 5 + k] = m.mat[v * 8 + k * 2] + m.mat[v * 8 + k * 2 + 1] * 0.5;
  }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(m.idx), pos, 3, at, A, [nw, nw, nw, 0.15, 0.1, mw, mw, mw, mw], face ? mimic(m) : null, tris * 3, err, opt);
  const map = new Int32Array(m.nV).fill(-1), keep = [];
  for (const i of idx) if (map[i] < 0) { map[i] = keep.length; keep.push(i); }
  const pick = (src, n) => { const o = new (Array.isArray(src) ? Float32Array : src.constructor)(keep.length * n); keep.forEach((v, j) => { for (let k = 0; k < n; k++) o[j * n + k] = src[v * n + k]; }); return o; };
  return { nV: keep.length, pos: pick(m.pos, 3), nrm: pick(m.nrm, 3), idx: Array.from(idx, (i) => map[i]), mat: pick(m.mat, 8), ex: pick(m.ex, 4), ao: pick(m.ao, 1), cav: pick(m.cav, 1), D: m.D, si: pick(m.si, 4), sw: pick(m.sw, 4), from: m.from && pick(m.from, 1) };
}
// joins vertices that share a place, so a far model can close its edges and drop its smallest parts
function weld(m) { const key = new Map(), to = new Int32Array(m.nV), nrm = Float32Array.from(m.nrm); for (let v = 0; v < m.nV; v++) { const k = [0, 1, 2].map((a) => Math.round(m.pos[v * 3 + a] * 3000)).join(), u = key.get(k); if (u === undefined) { key.set(k, v); to[v] = v; } else { to[v] = u; for (let a = 0; a < 3; a++) nrm[u * 3 + a] += m.nrm[v * 3 + a]; } } for (let v = 0; v < m.nV; v++) { const l = Math.hypot(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]) || 1; for (let a = 0; a < 3; a++) nrm[v * 3 + a] /= l; } const idx = []; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [to[m.idx[t]], to[m.idx[t + 1]], to[m.idx[t + 2]]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); } return { ...m, nrm, idx }; }
// a coarse set of triangles over the same vertices, for the shadow maps
function coarse(m, tris) {
  const pos = new Float32Array(m.pos), id = new Uint32Array(m.idx), [a] = MeshoptSimplifier.simplify(id, pos, 3, tris * 3, 0.05, []); if (a.length <= tris * 3 * 1.5) return Array.from(a);
  const [b] = MeshoptSimplifier.simplifySloppy(id, pos, 3, null, tris * 3, 0.05); return Array.from(b.length > 300 ? b : a);
}
// the same vertices with fewer triangles, for people who stand further off; and the scalp, for hair
const grouped = (m) => { const key = new Map(), to = new Uint32Array(m.nV); for (let v = 0; v < m.nV; v++) { const k = [0, 1, 2].map((a) => Math.round(m.pos[v * 3 + a] * 20000)).join(); if (!key.has(k)) key.set(k, v); to[v] = key.get(k); } return to; };
function thin(m, tris) { const at = new Float32Array(m.nV * 7); for (let v = 0; v < m.nV; v++) { for (let a = 0; a < 3; a++) at[v * 7 + a] = m.nrm[v * 3 + a]; for (let k = 0; k < 4; k++) at[v * 7 + 3 + k] = m.mat[v * 8 + k * 2] + m.mat[v * 8 + k * 2 + 1] * 0.5; } return Array.from(MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(m.idx), new Float32Array(m.pos), 3, at, 7, [0.15, 0.15, 0.15, 0.4, 0.4, 0.4, 0.4], null, tris * 3, 0.06, ['Prune'])[0]); }
function scalp(m, tris) { const to = grouped(m), I = []; for (let t = 0; t < m.idx.length; t += 3) { const q = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (Math.max(...q.map((v) => m.mat[v * 8 + 4])) > 0.05 && Math.max(...q.map((v) => m.ex[v * 4])) < 0.5 && Math.max(...q.map((v) => m.ex[v * 4 + 3])) < 0.5 && m.pos[q[0] * 3 + 1] > 1.55) I.push(...q.map((v) => to[v])); } if (!I.length) return []; return Array.from(MeshoptSimplifier.simplify(new Uint32Array(I), new Float32Array(m.pos), 3, Math.min(I.length, tris * 3), 0.02, [])[0]); }
// the lids are a piece of their own: towards their outer edge they take the shade of the skin they lie on
function evenLids(m, n) {
  if (/soldier|zombie|dead/.test(n)) return; const near = [], k = new Set(); for (let v = 0; v < m.nV; v++) { const x = Math.abs(m.pos[v * 3]) - 0.0312, y = m.pos[v * 3 + 1] - 1.605 - 0.0835, z = m.pos[v * 3 + 2]; if (Math.hypot(x, y) < 0.034 && z > 0.03 && m.mat[v * 8] > 0.5) { const h = hole(x, y); (h > 0.0025 ? near : null)?.push(v); if (h > -0.006 && h < 0.0062) k.add(v); } }
  const out = new Map(); for (const v of k) { let s = 0, W = 0; for (const u of near) { const d = Math.hypot(m.pos[u * 3] - m.pos[v * 3], m.pos[u * 3 + 1] - m.pos[v * 3 + 1], m.pos[u * 3 + 2] - m.pos[v * 3 + 2]); if (d > 0.008) continue; const w = 1 / (0.0008 + d) ** 2; s += m.ao[u] * w; W += w; } if (!W) continue; const h = hole(Math.abs(m.pos[v * 3]) - 0.0312, m.pos[v * 3 + 1] - 1.605 - 0.0835), t = Math.max(0, Math.min(1, (h + 0.006) / 0.006)); out.set(v, m.ao[v] + (s / W - m.ao[v]) * t * t * (3 - 2 * t)); } for (const [v, a] of out) m.ao[v] = a;
}
// Somebody else's head on the same triangles: every point of the head is carried to where it belongs on the other face
// and laid on that surface. What is written is only how far each point moved, which packs to a tenth of a whole model
function reface(m, defA, oA, defB, oB, rig, file) {
  const A = faceOf(oA), B = faceOf(oB), a = marks(oA), b = marks(oB), pB = defB.sculpt(rig).filter((p) => !p.ghost), index = buildPrimIndex(pB, 0.08), D = (x, y, z) => evalIndexed(index, x, y, z), hard = [], hB = defB.hard(rig, pB); defA.hard(rig, defA.sculpt(rig).filter((p) => !p.ghost)).forEach((g, k) => { const h = hB[k], ok = h && h.pos.length === g.pos.length && (h.bones || []).every((b) => b === 'head' || b === 'jaw'); for (let i = 0; i < g.pos.length / 3; i++) hard.push(ok ? [h, i] : null); });   // only what sits on the head: clothes stay as they are
  const sm = (p, q, x) => { const t = Math.max(0, Math.min(1, (x - p) / (q - p))); return t * t * (3 - 2 * t); }, n = m.nV, dP = new Int16Array(n * 3), dN = new Int8Array(n * 3), U = 2.4 / 32767, QS = [], MS = []; let moved = 0, worst = 0;
  const both = (F) => (x, y, z) => Math.min(F(x, y, z), F.neck(x, y, z));   // under the jaw the head and the neck are one surface
  const root = (f, c, d) => { let s0 = 0.2, s1 = 2.2, v0 = f(c[0] + d[0] * s0, c[1] + d[1] * s0, c[2] + d[2] * s0); for (let s = 0.3; s <= 2.2; s += 0.1) { const v = f(c[0] + d[0] * s, c[1] + d[1] * s, c[2] + d[2] * s); if (v0 < 0 && v >= 0) { s1 = s; break; } s0 = s; v0 = v; } for (let i = 0; i < 24; i++) { const k = (s0 + s1) / 2; if (f(c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k) < 0) s0 = k; else s1 = k; } return (s0 + s1) / 2; };
  for (let v = 0; v < n; v++) {
    const P = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]], N = [m.nrm[v * 3], m.nrm[v * 3 + 1], m.nrm[v * 3 + 2]], skin = m.mat[v * 8] + m.mat[v * 8 + 4] + m.mat[v * 8 + 7]; let Q, M; const h = m.from[v] && hard[m.from[v] - 1];
    if (m.from[v]) { if (!h || P[1] < 1.50) continue; Q = [0, 1, 2].map((k) => h[0].pos[h[1] * 3 + k]); M = [0, 1, 2].map((k) => h[0].nrm[h[1] * 3 + k]); } else {
      if (skin < 0.5 || P[1] < 1.515 || Math.abs(P[0]) > 0.11) continue; const x = P[0], y = P[1] - 1.605, z = P[2], s = x < 0 ? -1 : 1, off = A(x, y, z), neckW = sm(0.004, -0.002, y) * sm(-0.005, 0.005, off - A.neck(x, y, z)); let q;
      const [eu, ev, ew] = a.toEar(Math.abs(x) * 1000, y * 1000, z * 1000); if (off > 0.0016 && eu > -7 && ev > -34 && ev < 36 && m.mat[v * 8] > 0.5) { const t = b.fromEar(eu, ev, ew + Math.max(0, eu + 3) * (b.out - a.out) * 0.29); q = [s * t[0] / 1000, t[1] / 1000, t[2] / 1000]; }
      else { const c = [0, y > 0.012 ? Math.min(0.110, y) : 0.012 + (0.012 - y) * 1.1, -0.012], d = [x, y - c[1], z - c[2]], low = y < (z < 0.030 ? 0.060 : 0.004), sa = root(low ? both(A) : A, c, d), sb = root(low ? both(B) : B, c, d), k = sb + 1 - sa; q = [c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k]; if (off > 0.0006 && Math.abs(x) < 0.027 && z > 0.06 && y > 0.036) { const t = sm(0.100, 0.060, y), bx = sm(0.026, 0.016, Math.abs(x)) * Math.min(1, off / 0.004); q = [x * (1 + (b.nb / a.nb - 1) * t * bx), y + (b.ty - a.ty) * 0.001 * t * bx, z + (b.pr - a.pr) * 0.001 * t * bx + (b.root - a.root) * 0.001 * (1 - t) * bx + (q[2] - z) * (1 - bx)]; } if (neckW > 0) { const e = [0, y, -0.021], g = [x, 0, z + 0.021], off2 = (F) => { const r = root(F.neck, e, g); return r + Math.min(0.06, Math.max(0, root(both(F), e, g) - r)); }, ta = off2(A), tb = off2(B), t = [x * (tb + 1 - ta), y, e[2] + g[2] * (tb + 1 - ta)]; q = q.map((v, i) => v + (t[i] - v) * neckW); } }
      Q = [q[0], q[1] + 1.605, q[2]]; const e = 0.0004, deep = !(m.ex[v * 4 + 2] < 0.3) || (off < -0.0009 && Math.abs(x) < 0.030 && y > 0 && y < 0.037 && z > 0.02); let g = N; if (!deep) for (let it = 0; it < 6; it++) { const d = D(...Q); g = [D(Q[0] + e, Q[1], Q[2]) - D(Q[0] - e, Q[1], Q[2]), D(Q[0], Q[1] + e, Q[2]) - D(Q[0], Q[1] - e, Q[2]), D(Q[0], Q[1], Q[2] + e) - D(Q[0], Q[1], Q[2] - e)]; const l = Math.hypot(...g) / (2 * e); if (l < 0.05) break; const st = Math.max(-0.0015, Math.min(0.0015, d / l)); for (let k = 0; k < 3; k++) Q[k] -= g[k] / (2 * e) / l * st; if (Math.abs(d) < 2e-5) break; } const l = Math.hypot(...g) || 1; M = g.map((t) => t / l); if (Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) > 0.020) continue; if (M[0] * N[0] + M[1] * N[1] + M[2] * N[2] < -0.2) M = N;
    }
    QS[v] = Q; MS[v] = M;
  }
  // under the jaw two ways of carrying a point meet: there the shifts are evened out between neighbours and laid on the surface again
  { const nb = Array.from({ length: n }, () => []), at = (v) => [0, 1, 2].map((k) => m.pos[v * 3 + k]); for (let t = 0; t < m.idx.length; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { nb[m.idx[t + i]].push(m.idx[t + j]); nb[m.idx[t + j]].push(m.idx[t + i]); } const back = (v) => m.pos[v * 3 + 2] < 0.030 && A(m.pos[v * 3], m.pos[v * 3 + 1] - 1.605, m.pos[v * 3 + 2]) < 0.0030, S = []; for (let v = 0; v < n; v++) { const y = m.pos[v * 3 + 1] - 1.605; if (QS[v] && !m.from[v] && m.mat[v * 8] > 0.5 && y < (back(v) ? 0.058 : 0.006) && y > -0.088 && !(m.ex[v * 4 + 2] > 0.3)) S.push(v); }
    const d0 = new Float64Array(n * 3); for (let v = 0; v < n; v++) if (QS[v]) { const P = at(v); for (let k = 0; k < 3; k++) d0[v * 3 + k] = QS[v][k] - P[k]; } for (let it = 0; it < 14; it++) { const o = d0.slice(); for (const v of S) { const y = m.pos[v * 3 + 1] - 1.605, w = 0.7 * (back(v) ? sm(0.058, 0.036, y) : sm(0.006, -0.010, y)), L = nb[v]; for (let k = 0; k < 3; k++) { let a = 0; for (const u of L) a += d0[u * 3 + k]; o[v * 3 + k] = d0[v * 3 + k] * (1 - w) + a / L.length * w; } } d0.set(o); }
    const e = 0.0004; for (const v of S) { const P = at(v), Q = P.map((c, k) => c + d0[v * 3 + k]); let g; for (let it = 0; it < 4; it++) { const d = D(...Q); g = [0, 1, 2].map((k) => { const a = [...Q], b = [...Q]; a[k] += e; b[k] -= e; return D(...a) - D(...b); }); const l = Math.hypot(...g) / (2 * e); if (l < 0.05) break; const st = Math.max(-0.0009, Math.min(0.0009, d / l)); for (let k = 0; k < 3; k++) Q[k] -= g[k] / (2 * e) / l * st; } const l = Math.hypot(...g) || 1, M = g.map((t) => t / l), N = [0, 1, 2].map((k) => m.nrm[v * 3 + k]); QS[v] = Q; MS[v] = M[0] * N[0] + M[1] * N[1] + M[2] * N[2] < -0.2 ? N : M; } }
  for (let v = 0; v < n; v++) { const Q = QS[v], M = MS[v]; if (!Q) continue; moved++; for (let k = 0; k < 3; k++) { const i = Math.round(Q[k] / U) - Math.round(m.pos[v * 3 + k] / U), N = m.nrm[v * 3 + k]; worst = Math.max(worst, Math.abs(i * U)); dP[v * 3 + k] = i; dN[v * 3 + k] = (Math.round(Math.max(-1, Math.min(1, M[k])) * 127) - Math.round(Math.max(-1, Math.min(1, N)) * 127)) << 24 >> 24; } }
  const raw = Buffer.alloc(4 + n * 9); raw.writeUInt32LE(n, 0); for (let k = 0; k < 3; k++) for (let v = 0; v < n; v++) { const q = dP[v * 3 + k]; raw[4 + k * n + v] = q & 255; raw[4 + (3 + k) * n + v] = (q >> 8) & 255; raw[4 + (6 + k) * n + v] = dN[v * 3 + k] & 255; } const z = zlib.gzipSync(raw, { level: 9 }); fs.writeFileSync(path.join(out, file + '.bin'), z); console.log(`  ${file}: ${moved} points moved, at most ${(worst * 1000).toFixed(1)} mm, ${(z.length / 1024) | 0} KB`);
}
const TARGET = { soldier: 78000, zombie: 40000, jonah: 74000, marcus: 74000, jonah0: 66000, marcus0: 66000, man: 57000, woman: 62000, deadarm: 18000 }, MID = { soldier: 15000, zombie: 9500 };   // triangles up close, and across the drift
const DEFS = { soldier: [SOLDIER, [0, 1]], zombie: [ZOMBIE, [0, 1]], jonah: [JONAH, [0]], marcus: [MARCUS, [0]], jonah0: [JONAH0, [0]], marcus0: [MARCUS0, [0]], man: [MAN, [0]], woman: [WOMAN, [0]], deadarm: [DEADARM, [0]] };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DEFS);
for (const n of names) {
  let [def, lods] = DEFS[n]; const HEAD = process.env.HEAD; if (HEAD) { const d = def; def = { ...d, parts: (r, l) => d.parts(r, l).filter((p) => p.name === 'head') }; TARGET[n] -= 24000; } const PART = process.env.PART; if (PART) { const d = def; def = { ...d, parts: (r, l) => d.parts(r, l).filter((p) => PART.includes(p.name)) }; }   // HEAD=1: only the head, for trying things out
  const t = Date.now(), rig = makeRig(), say = (m, file, shade, more = []) => { const raw = packMesh(m, [shade, ...more]), z = zlib.gzipSync(raw, { level: 9 }); fs.writeFileSync(path.join(out, file + '.bin'), z); console.log(`${file}: ${m.nV} verts ${m.idx.length / 3} tris (shadow ${shade.length / 3}), ${(raw.length / 1024) | 0} KB -> ${(z.length / 1024) | 0} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`); };
  const m = reduce(buildMesh(def, rig, 0), TARGET[n], 0.02, /0$|man$/.test(n) ? 1.1 : 0.4, ['LockBorder'], /dead/.test(n) ? 0.8 : 0.35, !/soldier|zombie|dead/.test(n)); occlusion(m); evenLids(m, n); say(m, n, /dead/.test(n) ? coarse(m, 1200) : /soldier|zombie/.test(n) ? coarse(m, 2400) : /0$|man$/.test(n) ? await shade(m, 4000) : coarse(m, 4000), /soldier|zombie|dead/.test(n) ? [] : [thin(m, 12000), scalp(m, 2600)]);
  for (const [k, base, first, other, to] of [['man1', 'man', 'holt', MAN1, 'man1'], ['man2', 'man', 'holt', MAN2, 'man2'], ['woman1', 'woman', 'irena', WOMAN1, 'woman1']]) if (base === n) reface(m, def, FACES[first], other, FACES[to], rig, k);
  if (lods.length > 1) { const f = reduce(weld(m), MID[n], 0.3, 0.2, ['Prune'], 0.12); say(f, n + '_lod1', coarse(f, 1500)); }   // what stands further away is the same model with fewer triangles
}
