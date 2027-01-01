// the coarse triangles that go into the shadow maps, over the same vertices. Skin and whatever lies against the neck keep
// within two millimetres of the real surface: where a shadow triangle stands out of the throat it draws itself on the skin
import { MeshoptSimplifier } from 'meshoptimizer';
export async function shade({ nV, pos, mat, ex, idx }, tris) {
  await MeshoptSimplifier.ready; const key = new Map(), to = new Uint32Array(nV); for (let v = 0; v < nV; v++) { const k = [0, 1, 2].map((a) => Math.round(pos[v * 3 + a] * 20000)).join(); if (!key.has(k)) key.set(k, v); to[v] = key.get(k); }
  const up = new Uint32Array(nV).map((_, i) => i), find = (v) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; }, all = []; for (let t = 0; t < idx.length; t += 3) { const q = [to[idx[t]], to[idx[t + 1]], to[idx[t + 2]]]; if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; all.push(q); up[find(q[0])] = find(q[1]); up[find(q[1])] = find(q[2]); }
  const box = new Map(); for (const q of all) for (const v of q) { const r = find(v); let e = box.get(r); if (!e) box.set(r, e = [9, 9, 9, -9, -9, -9]); for (let a = 0; a < 3; a++) { e[a] = Math.min(e[a], pos[v * 3 + a]); e[a + 3] = Math.max(e[a + 3], pos[v * 3 + a]); } }
  const small = new Map([...box].map(([r, e]) => { const s = [e[3] - e[0], e[4] - e[1], e[5] - e[2]].sort((a, b) => a - b); return [r, s[2] < 0.035 || s[1] < 0.012]; }));   // buttons, lashes, single hairs: nobody misses their shadow
  const hi = (q, o, n = 8) => Math.max(...q.map((v) => mat[v * n + o])), A = [[], [], []]; for (const q of all) { const v = q[0]; if (small.get(find(v)) || (ex[v * 4] > 0.5 && mat[v * 8 + 4] > 0.24) || ex[v * 4 + 3] > 0.5) continue; const y = Math.min(...q.map((u) => pos[u * 3 + 1])), x = Math.max(...q.map((u) => Math.abs(pos[u * 3]))); A[hi(q, 0) > 0.5 && y > 1.38 ? 0 : y > 1.36 && x < 0.13 && hi(q, 4) < 0.5 ? 1 : 2].push(...q); }
  const P = new Float32Array(pos), run = (I, n, e) => I.length ? MeshoptSimplifier.simplify(new Uint32Array(I), P, 3, n * 3, e, ['Prune', 'ErrorAbsolute'])[0] : [], skin = run(A[0], 300, 0.0016), neck = run(A[1], 300, 0.0026), left = Math.max(1400, tris - (skin.length + neck.length) / 3);
  let rest = run(A[2], left, 0.06); if (rest.length > left * 3 * 1.1) rest = MeshoptSimplifier.simplifySloppy(new Uint32Array(A[2]), P, 3, null, left * 3, 0.05)[0];
  return [...skin, ...neck, ...rest];
}
