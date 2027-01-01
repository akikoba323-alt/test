// SDF sculpt -> skinned mesh. Meshes every part at its own resolution, displaces cloth into folds,
// recomputes normals from the displaced surface, bakes ambient occlusion from the distance field and
// solves skin weights. Runs offline in Node (tools/game/bake.mjs); the game only loads the result.
import { meshSDF, adjacency, buildPrimIndex, queryPrims, evalIndexed } from '../../character/mesher.js';
import { BONE_NAMES, BONE_INDEX } from './rig.js';

const NB = BONE_NAMES.length;
function segDist(x, y, z, a, b) {
  const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z;
  let t = ((x - a.x) * ax + (y - a.y) * ay + (z - a.z) * az) / (ax * ax + ay * ay + az * az || 1e-9);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - a.x - ax * t, y - a.y - ay * t, z - a.z - az * t);
}

const step3 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const FINGER = /^(f\d|th)[ab]([LR])$/;
export function buildMesh(def, rig, lod = 0) {
  const { J, tip } = rig;
  const prims = def.sculpt(rig);
  const parts = def.parts(rig, lod);
  const lock = [], net = [], pos = [], nrm = [], idx = [], partOf = [], edge = [], given = [], from = [], solid = prims.filter((p) => !p.ghost), index = buildPrimIndex(prims, 0.08), D = (x, y, z) => evalIndexed(index, x, y, z);
  for (const [pi, part] of parts.entries()) {
    const m = meshSDF(part.filter ? solid.filter(part.filter) : solid, { cell: part.cell, bounds: part.bounds, region: part.region, project: part.project ?? 2 });
    const base = pos.length / 3, q = m.positions, N = m.normals; let tri = m.indices;
    if (part.region) { // a part cut off from the rest is an open sheet: no lid over the cut, and the rim is lit like the surface it belongs to
      const lid = new Uint8Array(q.length / 3), e = part.cell * 0.25; for (let v = 0; v < lid.length; v++) { const [x, y, z] = [q[v * 3], q[v * 3 + 1], q[v * 3 + 2]]; if (part.region(x, y, z) < -part.cell * 1.6) continue; if (D(x, y, z) < -part.cell * 0.30) { lid[v] = 1; continue; } const g = [D(x + e, y, z) - D(x - e, y, z), D(x, y + e, z) - D(x, y - e, z), D(x, y, z + e) - D(x, y, z - e)], l = Math.hypot(...g) || 1; for (let a = 0; a < 3; a++) N[v * 3 + a] = g[a] / l; }
      const keep = []; for (let t = 0; t < tri.length; t += 3) if (!lid[tri[t]] && !lid[tri[t + 1]] && !lid[tri[t + 2]]) keep.push(tri[t], tri[t + 1], tri[t + 2]); tri = keep;
    }
    for (const v of m.positions) pos.push(v);
    for (const v of m.normals) nrm.push(v);
    for (const i of tri) idx.push(i + base);
    for (let i = 0; i < m.positions.length / 3; i++) { // where two parts overlap, one slips under the other
      partOf.push(pi); const k = (base + i) * 3, t = part.tuck ? -part.tuck(pos[k], pos[k + 1], pos[k + 2]) : 0; if (t > 0) for (let a = 0; a < 3; a++) pos[k + a] -= nrm[k + a] * Math.min(0.0017, Math.max(0, t - 0.0005) * 0.35); edge.push(part.region && part.region(pos[k], pos[k + 1], pos[k + 2]) > -part.cell * 1.6 ? 1 : 0);
    }
  }
  const hard0 = pos.length / 3; if (def.hard && !lod) for (const h of def.hard(rig, solid)) { const b = pos.length / 3; for (const v of h.pos) pos.push(v); for (const v of h.nrm) nrm.push(v); for (const i of h.idx) idx.push(i + b); for (let i = 0; i < h.pos.length / 3; i++) { from[b + i] = b - hard0 + i + 1; given[b + i] = h.exv ? { ...h, ex: h.exv[i] } : h; if (h.keep) lock.push(b + i); if (h.net) net[b + i] = h.net; partOf.push(parts.length); edge.push(0); } }
  const nV = pos.length / 3;

  // materials: soft nearest primitive, 8 channels + 4 extra channels (def decides their meaning)
  const mat = new Float32Array(nV * 8), ex = new Float32Array(nV * 4);
  const mw = new Float32Array(8), e4 = new Float32Array(4);
  const near = [];
  const W = new Float32Array(nV * NB);
  for (let v = 0; v < nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    near.length = 0;
    let dmin = 1e9;
    for (const p of queryPrims(index, x, y, z)) {
      if (p.op !== 'add' || p.ghost) continue;
      const d = Math.abs(p.d(x, y, z));   // what is cut away or buried is not what you see
      near.push(d, p);
      if (d < dmin) dmin = d;
    }
    mw.fill(0); e4.fill(0);
    const sharp = lod ? 0.006 : 0.0008;
    for (let i = 0; i < near.length; i += 2) {
      const w = Math.exp(-(near[i] - dmin) / sharp);
      if (w > 1e-3 && near[i + 1].mat !== null) mw[near[i + 1].mat] += w;
    }
    if (given[v]) { mw.fill(0); mw[given[v].mat] = 1; near.length = 0; }
    def.paint?.({ hard: !!given[v], x, y, z, nx: nrm[v * 3], ny: nrm[v * 3 + 1], nz: nrm[v * 3 + 2] }, mw, e4, rig);
    if (given[v]?.ex) for (let i = 0; i < 4; i++) e4[i] = given[v].ex[i];
    let s = 0;
    for (let i = 0; i < 8; i++) s += mw[i];
    if (!(s > 0)) { mw[1] = 1; s = 1; }
    for (let i = 0; i < 8; i++) mat[v * 8 + i] = mw[i] / s;
    for (let i = 0; i < 4; i++) ex[v * 4 + i] = e4[i];
    // skin weights: inverse distance to the bones the nearby shapes are allowed to follow
    const allowed = new Set();
    for (let i = 0; i < near.length; i += 2) if (near[i] < dmin + 0.02 && near[i + 1].bones) for (const b of near[i + 1].bones) allowed.add(b);
    if (given[v]) for (const b of given[v].bones) allowed.add(b);
    if (!allowed.size) allowed.add('chest');
    // a finger follows its own bones only: its neighbours lie a finger's breadth away, and would pull it into a mitten
    let own = null; for (let i = 0; i < near.length; i += 2) if (near[i + 1].bones) for (const b of near[i + 1].bones) { const f = FINGER.exec(b); if (!f) continue; const k = f[1] + f[2]; own ||= new Map(); if (!(own.get(k) <= near[i])) own.set(k, near[i]); } const dig = own ? Math.min(...own.values()) : 0;
    let tot = 0;
    for (const b of allowed) {
      const d = segDist(x, y, z, J[b], tip[b]);
      const fg = own && FINGER.exec(b); let w = 1 / Math.pow(d * d + (fg ? 0.00008 : 0.0003), 2); if (fg && own.has(fg[1] + fg[2])) w *= Math.exp(-((own.get(fg[1] + fg[2]) - dig) / 0.0022));   // a waistband stays on the hips whatever the thighs and the spine do, the top of a shoulder on the collarbone
      if (b.startsWith('thigh')) w *= 1 - step3(0.875, 0.965, y); else if (b.startsWith('uarm')) { const A = J[b], E = J[b.replace('uarm', 'farm')], l = A.distanceTo(E); w *= 0.03 + step3(-0.030, 0.050, ((x - A.x) * (E.x - A.x) + (y - A.y) * (E.y - A.y) + (z - A.z) * (E.z - A.z)) / l); } else if (b.startsWith('clav')) w *= 0.02 + step3(0.034, 0.086, Math.abs(x)); else if (b === 'sp1' || b === 'sp2' || b === 'chest') w *= 0.0001 + step3(0.935, 1.055, y);
      if (BONE_INDEX[b] === undefined) throw new Error('unknown bone ' + b);
      W[v * NB + BONE_INDEX[b]] += w; tot += w;
    }
    for (let b = 0; b < NB; b++) W[v * NB + b] /= tot;
  }
  const adj = adjacency(idx, nV);
  const tmp = new Float32Array(W.length);
  const iters = lod ? 1 : 7;
  for (let it = 0; it < iters; it++) {
    for (let v = 0; v < nV; v++) {
      const nb = adj[v], o = v * NB, k = nb.length ? 0.55 / nb.length : 0;
      for (let b = 0; b < NB; b++) tmp[o + b] = W[o + b] * (nb.length ? 0.45 : 1);
      for (const u of nb) { const ou = u * NB; for (let b = 0; b < NB; b++) if (W[ou + b]) tmp[o + b] += W[ou + b] * k; }
    }
    W.set(tmp);
  }

  // a definition may also say how the neck hands over to the head above it and the chest below it
  if (def.weigh && !lod) for (let v = 0; v < hard0; v++) { const o = v * NB, q = def.weigh(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], mat.subarray(v * 8, v * 8 + 8), W.subarray(o, o + NB), rig); if (!q) continue; const [k, to] = q; for (let b = 0; b < NB; b++) W[o + b] *= 1 - k; for (const n in to) W[o + BONE_INDEX[n]] += to[n] * k; }
  // a definition may say outright what follows one bone (the jaw)
  if (def.follow) for (let v = 0; v < nV; v++) { if (given[v]?.keep) continue; const [bone, w] = def.follow(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], rig), i = BONE_INDEX[bone], o = v * NB; if (w === undefined) continue; const r = 1 - W[o + i]; for (let b = 0; b < NB; b++) W[o + b] = b === i ? w : r > 1e-4 ? W[o + b] / r * (1 - w) : b === BONE_INDEX.head ? 1 - w : 0; }

  const stick = [];
  // what is sewn on moves exactly like the cloth it is sewn to: it takes the weights of the nearest sculpted points
  if (hard0 < nV && !lod) { const C = 0.012, cells = new Map(), key = (x, y, z) => (Math.floor(x / C) + 512) * 1048576 + (Math.floor(y / C) + 512) * 1024 + Math.floor(z / C) + 512; let any = false; for (let v = hard0; v < nV; v++) if (given[v].cling) { any = true; break; }
    if (any) { for (let v = 0; v < hard0; v++) { if (edge[v]) continue; const k = key(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); (cells.get(k) || cells.set(k, []).get(k)).push(v); }
      const acc = new Float64Array(NB); for (let v = hard0; v < nV; v++) { const ms = given[v].cling; if (!ms) continue; const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], L = []; for (let R = 1; R < 5 && !L.length; R++) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) for (const u of cells.get(key(x + a * C, y + b * C, z + c * C)) || []) { let w = 0; for (const m of ms) w += mat[u * 8 + m]; if (w > 0.6) L.push([Math.hypot(pos[u * 3] - x, pos[u * 3 + 1] - y, pos[u * 3 + 2] - z), u]); }
        if (!L.length) continue; let d0 = 9; for (const [d] of L) d0 = Math.min(d0, d); acc.fill(0); let t = 0; const st = stick[v] = []; for (const [d, u] of L) { const q = Math.exp(-(((d - d0) / 0.006) ** 2)); if (q < 0.01) continue; t += q; st.push(u, q); for (let b = 0; b < NB; b++) acc[b] += W[u * NB + b] * q; } for (let b = 0; b < NB; b++) W[v * NB + b] = acc[b] / t; if (given[v].hold) { const [q, to] = given[v].hold(x, y, z); for (let b = 0; b < NB; b++) W[v * NB + b] *= 1 - q; for (const n in to) W[v * NB + BONE_INDEX[n]] += to[n] * q; } for (let k = 1; k < st.length; k += 2) st[k] /= t; } } }

  // cloth folds and other surface displacement, then normals from the displaced triangles
  if (def.displace && !lod) {
    const d = new Float32Array(nV);
    const P = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, m: null };
    for (let v = 0; v < nV; v++) {
      P.x = pos[v * 3]; P.y = pos[v * 3 + 1]; P.z = pos[v * 3 + 2]; P.nx = nrm[v * 3]; P.ny = nrm[v * 3 + 1]; P.nz = nrm[v * 3 + 2];
      P.m = mat.subarray(v * 8, v * 8 + 8);
      d[v] = given[v] ? 0 : def.displace(P, rig);
    }
    for (const v in stick) { const s = stick[v]; for (let k = 0; k < s.length; k += 2) { const u = s[k], q = s[k + 1] * d[u]; if (q) for (let a = 0; a < 3; a++) pos[v * 3 + a] += nrm[u * 3 + a] * q; } }   // and goes where its folds go
    for (let v = 0; v < nV; v++) for (let a = 0; a < 3; a++) pos[v * 3 + a] += nrm[v * 3 + a] * d[v];
    const N = new Float64Array(nV * 3);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [a, b, c]) { N[i] += nx; N[i + 1] += ny; N[i + 2] += nz; }
    }
    for (let v = 0; v < nV; v++) {
      const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1;
      const k = edge[v] ? 0 : d[v] !== 0 || adj[v].some((u) => d[u] !== 0) ? 1 : 0;
      if (k) for (let a = 0; a < 3; a++) nrm[v * 3 + a] = N[v * 3 + a] / l;
    }
  }
  // ambient occlusion from the distance field, softened by the fold cavities
  const ao = new Float32Array(nV);
  for (let v = 0; v < nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
    let o = 0, w = 1;
    for (const h of [0.012, 0.03, 0.065, 0.12]) { const d = evalIndexed(index, x + nx * h, y + ny * h, z + nz * h); o += w * Math.max(0, h - Math.max(d, 0)) / h; w *= 0.72; }
    ao[v] = Math.max(0.12, 1 - o * 0.42);
  }
  const cav = new Float32Array(nV).fill(1);   // concave neighbourhoods get darker (folds, seams)
  for (let v = 0; v < nV; v++) {
    let c = 0;
    for (const u of adj[v]) c += (pos[u * 3] - pos[v * 3]) * nrm[v * 3] + (pos[u * 3 + 1] - pos[v * 3 + 1]) * nrm[v * 3 + 1] + (pos[u * 3 + 2] - pos[v * 3 + 2]) * nrm[v * 3 + 2];
    if (adj[v].length && !edge[v]) { cav[v] = Math.min(1.05, Math.max(0.55, 1 - (c / adj[v].length) * (lod ? 8 : 150))); ao[v] *= cav[v]; }
  }

  const si = new Uint8Array(nV * 4), sw = new Uint8Array(nV * 4);
  for (let v = 0; v < nV; v++) {
    const o = v * NB, top = [];
    for (let b = 0; b < NB; b++) if (W[o + b] > 0.004) top.push(b);
    top.sort((a, b) => W[o + b] - W[o + a]);
    let s = 0; const n = Math.min(4, top.length);
    for (let k = 0; k < n; k++) s += W[o + top[k]];
    let left = 255;
    for (let k = n - 1; k >= 0; k--) { si[v * 4 + k] = top[k]; const q = k === 0 ? left : Math.round(W[o + top[k]] / s * 255); sw[v * 4 + k] = q; left -= q; }
  }
  return { nV, pos, nrm, idx, mat, ex, ao, cav, si, sw, D, lock, net, from: Int32Array.from({ length: nV }, (_, i) => from[i] || 0) };   // from: 1 + which point of the exact parts this is, 0 for the sculpted surface
}

// what every point really sees of its surroundings: rays over the hemisphere, walked through the distance field
const RAYS = Array.from({ length: 22 }, (_, i) => { const u = (i + 0.5) / 22, a = i * 2.39996, s = Math.sqrt(u); return [s * Math.cos(a), s * Math.sin(a), Math.sqrt(1 - u)]; });
export function occlusion(m, far = 0.17) {
  const { pos, nrm, D } = m; for (let v = 0; v < m.nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2], ux = Math.abs(ny) < 0.9 ? nz : 0, uy = Math.abs(ny) < 0.9 ? 0 : -nz, uz = Math.abs(ny) < 0.9 ? -nx : ny, l = 1 / Math.hypot(ux, uy, uz), ax = ux * l, ay = uy * l, az = uz * l, bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax; let s = 0;
    for (const [p, q, r] of RAYS) { const dx = ax * p + bx * q + nx * r, dy = ay * p + by * q + ny * r, dz = az * p + bz * q + nz * r; let t = 0.0045, hit = 0; for (let k = 0; k < 14 && t < far; k++) { const d = D(x + nx * 0.0022 + dx * t, y + ny * 0.0022 + dy * t, z + nz * 0.0022 + dz * t); if (d < 0.0006) { hit = 1 - t / far; break; } t += Math.max(d, 0.0035); } s += 1 - hit * 0.95; }
    m.ao[v] = Math.max(0.10, Math.min(1, s / RAYS.length)) * m.cav[v];
  }
}

// Pack a mesh: int16 positions, int8 normals, uint8 skin/material data, 16/32-bit indices. lists: further sets of
// triangles over the same vertices (what casts the shadow, what is drawn from far away, where hair grows)
export function packMesh(m, lists = []) {
  const n = m.nV, S = 32, big = n > 65535, w = big ? 4 : 2, all = [m.idx, ...lists], size = (l) => Math.ceil(l.length * w / 4) * 4, buf = new ArrayBuffer(16 + n * S + all.reduce((a, l) => a + size(l), 0) + 4 * (1 + lists.length)), dv = new DataView(buf);
  dv.setUint32(0, n, true); dv.setUint32(4, m.idx.length, true); dv.setUint32(8, w, true); dv.setFloat32(12, 2.4 / 32767, true);
  const c8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127))), u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  let o = 16;
  for (let v = 0; v < n; v++) {
    for (let a = 0; a < 3; a++) dv.setInt16(o + a * 2, Math.round(m.pos[v * 3 + a] / 2.4 * 32767), true);
    dv.setInt16(o + 6, Math.round(m.ao[v] * 16384), true);
    for (let a = 0; a < 3; a++) dv.setInt8(o + 8 + a, c8(m.nrm[v * 3 + a]));
    for (let k = 0; k < 4; k++) { dv.setUint8(o + 12 + k, m.si[v * 4 + k]); dv.setUint8(o + 16 + k, m.sw[v * 4 + k]); dv.setUint8(o + 28 + k, u8(m.ex[v * 4 + k])); }
    for (let k = 0; k < 8; k++) dv.setUint8(o + 20 + k, u8(m.mat[v * 8 + k]));
    o += S;
  }
  const put = (l) => { let q = o; for (const i of l) { if (big) dv.setUint32(q, i, true); else dv.setUint16(q, i, true); q += w; } o += size(l); };
  put(m.idx); dv.setUint32(o, lists.length, true); o += 4; for (const l of lists) { dv.setUint32(o, l.length, true); o += 4; put(l); }
  return new Uint8Array(buf);
}
