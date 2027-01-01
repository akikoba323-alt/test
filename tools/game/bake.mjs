// Sculpts the game characters offline: node tools/game/bake.mjs [worker soldier zombie]
// Writes gzip-packed meshes to src/game/assets/<name>[_lodN].bin
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import './clothcache.mjs';
import { hole } from '../../src/game/sculpt/features.js';
import { makeRig } from '../../src/game/sculpt/rig.js';
import { buildMesh, packMesh, occlusion } from '../../src/game/sculpt/build.js';
import { SOLDIER } from '../../src/game/sculpt/soldier.js';
import { ZOMBIE } from '../../src/game/sculpt/zombie.js';
import { JONAH, MARCUS, JONAH0, MARCUS0, MAN, WOMAN } from '../../src/game/sculpt/staff.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/game/assets');
await MeshoptSimplifier.ready;
// quadric reduction that protects folds, straps and material borders; keeps the dense normals
// a face has to bend: an even net of points that must stay, finest round the lips and the eyes
function mimic(m) {
  const keep = new Uint8Array(m.nV), grid = new Map(), C = 0.005, E = [0.0312, 0.0835, 0.0618]; let n = 0;
  const gap = (x, y, z) => { x = Math.abs(x); const e = Math.hypot(x - E[0], (y - E[1]) * 1.15, (z - E[2]) * 0.6); if (e < 0.0215) return 0.0016; if (x < 0.033 && y > -0.002 && y < 0.040) return 0.0017; if (y > 0.094 && y < 0.122 && x < 0.060) return 0.0028; if (x < 0.062 && y > -0.020 && y < 0.094) return 0.0034; return 0.0050; };
  const order = [...Array(m.nV).keys()].filter((v) => { const y = m.pos[v * 3 + 1] - 1.605, z = m.pos[v * 3 + 2]; return m.mat[v * 8] > 0.5 && z > 0.012 && y > -0.045 && y < 0.160; }); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const v of m.lock || []) keep[v] = 1;
  for (const v of order) { const x = m.pos[v * 3], y = m.pos[v * 3 + 1] - 1.605, z = m.pos[v * 3 + 2], g = gap(x, y, z), i = Math.floor(x / C), j = Math.floor(y / C), k = Math.floor(z / C); let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (let c = -1; c < 2 && ok; c++) for (const u of grid.get((i + a) * 1e6 + (j + b) * 1e3 + k + c) || []) if (Math.hypot(m.pos[u * 3] - x, m.pos[u * 3 + 1] - 1.605 - y, m.pos[u * 3 + 2] - z) < g) { ok = false; break; } if (!ok) continue; const q = i * 1e6 + j * 1e3 + k; if (!grid.has(q)) grid.set(q, []); grid.get(q).push(v); keep[v] = 1; n++; }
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
  return { nV: keep.length, pos: pick(m.pos, 3), nrm: pick(m.nrm, 3), idx: Array.from(idx, (i) => map[i]), mat: pick(m.mat, 8), ex: pick(m.ex, 4), ao: pick(m.ao, 1), cav: pick(m.cav, 1), D: m.D, si: pick(m.si, 4), sw: pick(m.sw, 4) };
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
  if (/soldier|zombie/.test(n)) return; const near = [], k = new Set(); for (let v = 0; v < m.nV; v++) { const x = Math.abs(m.pos[v * 3]) - 0.0312, y = m.pos[v * 3 + 1] - 1.605 - 0.0835, z = m.pos[v * 3 + 2]; if (Math.hypot(x, y) < 0.034 && z > 0.03 && m.mat[v * 8] > 0.5) { const h = hole(x, y); (h > 0.0025 ? near : null)?.push(v); if (h > -0.006 && h < 0.0062) k.add(v); } }
  const out = new Map(); for (const v of k) { let s = 0, W = 0; for (const u of near) { const d = Math.hypot(m.pos[u * 3] - m.pos[v * 3], m.pos[u * 3 + 1] - m.pos[v * 3 + 1], m.pos[u * 3 + 2] - m.pos[v * 3 + 2]); if (d > 0.008) continue; const w = 1 / (0.0008 + d) ** 2; s += m.ao[u] * w; W += w; } if (!W) continue; const h = hole(Math.abs(m.pos[v * 3]) - 0.0312, m.pos[v * 3 + 1] - 1.605 - 0.0835), t = Math.max(0, Math.min(1, (h + 0.006) / 0.006)); out.set(v, m.ao[v] + (s / W - m.ao[v]) * t * t * (3 - 2 * t)); } for (const [v, a] of out) m.ao[v] = a;
}
const TARGET = { soldier: 78000, zombie: 40000, jonah: 74000, marcus: 74000, jonah0: 66000, marcus0: 66000, man: 57000, woman: 62000 }, MID = { soldier: 15000, zombie: 9500 };   // triangles up close, and across the drift
const DEFS = { soldier: [SOLDIER, [0, 1]], zombie: [ZOMBIE, [0, 1]], jonah: [JONAH, [0]], marcus: [MARCUS, [0]], jonah0: [JONAH0, [0]], marcus0: [MARCUS0, [0]], man: [MAN, [0]], woman: [WOMAN, [0]] };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DEFS);
for (const n of names) {
  let [def, lods] = DEFS[n]; const HEAD = process.env.HEAD; if (HEAD) { const d = def; def = { ...d, parts: (r, l) => d.parts(r, l).filter((p) => p.name === 'head') }; TARGET[n] -= 24000; }   // HEAD=1: only the head, for trying things out
  const t = Date.now(), rig = makeRig(), say = (m, file, shade, more = []) => { const raw = packMesh(m, [shade, ...more]), z = zlib.gzipSync(raw, { level: 9 }); fs.writeFileSync(path.join(out, file + '.bin'), z); console.log(`${file}: ${m.nV} verts ${m.idx.length / 3} tris (shadow ${shade.length / 3}), ${(raw.length / 1024) | 0} KB -> ${(z.length / 1024) | 0} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`); };
  const m = reduce(buildMesh(def, rig, 0), TARGET[n], 0.02, /0$|man$/.test(n) ? 1.1 : 0.4, ['LockBorder'], 0.35, !/soldier|zombie/.test(n)); occlusion(m); evenLids(m, n); say(m, n, coarse(m, /soldier|zombie/.test(n) ? 2400 : 4000), /soldier|zombie/.test(n) ? [] : [thin(m, 12000), scalp(m, 2600)]);
  if (lods.length > 1) { const f = reduce(weld(m), MID[n], 0.3, 0.2, ['Prune'], 0.12); say(f, n + '_lod1', coarse(f, 1500)); }   // what stands further away is the same model with fewer triangles
}
