// Sculpts the game characters offline: node tools/game/bake.mjs [worker soldier zombie]
// Writes gzip-packed meshes to src/game/assets/<name>[_lodN].bin
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import { makeRig } from '../../src/game/sculpt/rig.js';
import { buildMesh, packMesh } from '../../src/game/sculpt/build.js';
import { WORKER } from '../../src/game/sculpt/worker.js';
import { SOLDIER } from '../../src/game/sculpt/soldier.js';
import { ZOMBIE } from '../../src/game/sculpt/zombie.js';
import { NAGI, ROU, MINA, BOSS } from '../../src/game/sculpt/civil.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/game/assets');
await MeshoptSimplifier.ready;
// quadric reduction that protects folds, straps and material borders; keeps the dense normals
function reduce(m, tris, err = 0.02) {
  if (m.idx.length / 3 <= tris) return m;
  const pos = new Float32Array(m.pos), A = 9, at = new Float32Array(m.nV * A);
  for (let v = 0; v < m.nV; v++) {
    for (let a = 0; a < 3; a++) at[v * A + a] = m.nrm[v * 3 + a];
    at[v * A + 3] = m.ao[v]; at[v * A + 4] = m.ex[v * 4 + 2];
    for (let k = 0; k < 4; k++) at[v * A + 5 + k] = m.mat[v * 8 + k * 2] + m.mat[v * 8 + k * 2 + 1] * 0.5;
  }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(m.idx), pos, 3, at, A, [0.35, 0.35, 0.35, 0.15, 0.1, 0.4, 0.4, 0.4, 0.4], null, tris * 3, err, []);
  const map = new Int32Array(m.nV).fill(-1), keep = [];
  for (const i of idx) if (map[i] < 0) { map[i] = keep.length; keep.push(i); }
  const pick = (src, n) => { const o = new (Array.isArray(src) ? Float32Array : src.constructor)(keep.length * n); keep.forEach((v, j) => { for (let k = 0; k < n; k++) o[j * n + k] = src[v * n + k]; }); return o; };
  return { nV: keep.length, pos: pick(m.pos, 3), nrm: pick(m.nrm, 3), idx: Array.from(idx, (i) => map[i]), mat: pick(m.mat, 8), ex: pick(m.ex, 4), ao: pick(m.ao, 1), si: pick(m.si, 4), sw: pick(m.sw, 4) };
}
const TARGET = { worker: 62000, soldier: 72000, zombie: 40000, nagi: 60000, rou: 60000, mina: 46000, boss: 46000 };
const DEFS = { worker: [WORKER, [0]], soldier: [SOLDIER, [0, 0.024, 0.0241]], zombie: [ZOMBIE, [0, 0.0201, 0.055, 0.1, 0.101, 0.102]], nagi: [NAGI, [0]], rou: [ROU, [0]], mina: [MINA, [0]], boss: [BOSS, [0]] };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DEFS);
for (const n of names) {
  const [def, lods] = DEFS[n];
  for (const [i, lod] of lods.entries()) {
    if (process.env.ONLY && +process.env.ONLY !== i) continue;
    const t = Date.now(), rig = makeRig();
    const m = lod === 0.0201 ? reduce(buildMesh(def, rig, 0), 8500, 0.3) : lod === 0.102 ? reduce(buildMesh(def, rig, 0.075), 64, 0.7) : lod === 0.101 ? reduce(buildMesh(def, rig, 0.075), 190, 0.3) : lod === 0.0241 ? reduce(buildMesh(def, rig, 0.024), 3400, 0.3) : lod ? buildMesh(def, rig, lod) : reduce(buildMesh(def, rig, 0), TARGET[n]), raw = packMesh(m), z = zlib.gzipSync(raw, { level: 9 });
    fs.writeFileSync(path.join(out, `${n}${i ? '_lod' + i : ''}.bin`), z);
    console.log(`${n} lod${i}: ${m.nV} verts ${m.idx.length / 3} tris, ${(raw.length / 1024) | 0} KB -> ${(z.length / 1024) | 0} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
}
