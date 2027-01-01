// Sculpts the game characters offline: node tools/game/bake.mjs [worker soldier zombie]
// Writes gzip-packed meshes to src/game/assets/<name>[_lodN].bin
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import { makeRig } from '../../src/game/sculpt/rig.js';
import { buildMesh, packMesh } from '../../src/game/sculpt/build.js';
import { SOLDIER } from '../../src/game/sculpt/soldier.js';
import { ZOMBIE } from '../../src/game/sculpt/zombie.js';
import { HUNG } from '../../src/game/sculpt/hung.js';
import { JONAH, MARCUS, JONAH0, MARCUS0, MAN, WOMAN } from '../../src/game/sculpt/staff.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/game/assets');
await MeshoptSimplifier.ready;
// quadric reduction that protects folds, straps and material borders; keeps the dense normals
function reduce(m, tris, err = 0.02, mw = 0.4) {
  if (m.idx.length / 3 <= tris) return m;
  const pos = new Float32Array(m.pos), A = 9, at = new Float32Array(m.nV * A);
  for (let v = 0; v < m.nV; v++) {
    for (let a = 0; a < 3; a++) at[v * A + a] = m.nrm[v * 3 + a];
    at[v * A + 3] = m.ao[v]; at[v * A + 4] = m.ex[v * 4 + 2];
    for (let k = 0; k < 4; k++) at[v * A + 5 + k] = m.mat[v * 8 + k * 2] + m.mat[v * 8 + k * 2 + 1] * 0.5;
  }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(m.idx), pos, 3, at, A, [0.35, 0.35, 0.35, 0.15, 0.1, mw, mw, mw, mw], null, tris * 3, err, ['LockBorder']);
  const map = new Int32Array(m.nV).fill(-1), keep = [];
  for (const i of idx) if (map[i] < 0) { map[i] = keep.length; keep.push(i); }
  const pick = (src, n) => { const o = new (Array.isArray(src) ? Float32Array : src.constructor)(keep.length * n); keep.forEach((v, j) => { for (let k = 0; k < n; k++) o[j * n + k] = src[v * n + k]; }); return o; };
  return { nV: keep.length, pos: pick(m.pos, 3), nrm: pick(m.nrm, 3), idx: Array.from(idx, (i) => map[i]), mat: pick(m.mat, 8), ex: pick(m.ex, 4), ao: pick(m.ao, 1), si: pick(m.si, 4), sw: pick(m.sw, 4) };
}
// a coarse set of triangles over the same vertices, for the shadow maps
function coarse(m, tris) {
  const pos = new Float32Array(m.pos), id = new Uint32Array(m.idx), [a] = MeshoptSimplifier.simplify(id, pos, 3, tris * 3, 0.05, []); if (a.length <= tris * 3 * 1.5) return Array.from(a);
  const [b] = MeshoptSimplifier.simplifySloppy(id, pos, 3, null, tris * 3, 0.05); return Array.from(b.length > 300 ? b : a);
}
const TARGET = { soldier: 60000, zombie: 40000, jonah: 62000, marcus: 62000, jonah0: 42000, marcus0: 46000, man: 32000, woman: 32000, hung: 7000 }, MID = { soldier: 12000, zombie: 8500 };   // triangles up close, and across the drift
const DEFS = { soldier: [SOLDIER, [0, 1]], zombie: [ZOMBIE, [0, 1]], jonah: [JONAH, [0]], marcus: [MARCUS, [0]], jonah0: [JONAH0, [0]], marcus0: [MARCUS0, [0]], man: [MAN, [0]], woman: [WOMAN, [0]], hung: [HUNG, [0]] };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DEFS);
for (const n of names) {
  const [def, lods] = DEFS[n];
  for (const [i, lod] of lods.entries()) {
    if (process.env.ONLY && +process.env.ONLY !== i) continue;
    const t = Date.now(), rig = makeRig();
    const m = reduce(buildMesh(def, rig, 0), lod ? MID[n] : TARGET[n], lod ? 0.3 : 0.02, /0$|man$/.test(n) ? 1.1 : 0.4), shade = coarse(m, /soldier|zombie/.test(n) ? 1500 : n === 'hung' ? 900 : 4000), raw = packMesh(m, shade), z = zlib.gzipSync(raw, { level: 9 });
    fs.writeFileSync(path.join(out, `${n}${i ? '_lod' + i : ''}.bin`), z);
    console.log(`${n} lod${i}: ${m.nV} verts ${m.idx.length / 3} tris (shadow ${shade.length / 3}), ${(raw.length / 1024) | 0} KB -> ${(z.length / 1024) | 0} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
}
