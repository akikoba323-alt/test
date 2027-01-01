// Embedded character meshes (gzip) -> BufferGeometry.
import * as THREE from 'three';
import jonah from './assets/jonah.bin';
import marcus from './assets/marcus.bin';
import jonah0 from './assets/jonah0.bin';
import marcus0 from './assets/marcus0.bin';
import man from './assets/man.bin';
import woman from './assets/woman.bin';
import man1 from './assets/man1.bin';
import man2 from './assets/man2.bin';
import woman1 from './assets/woman1.bin';
import soldier from './assets/soldier.bin';
import soldier1 from './assets/soldier_lod1.bin';
import zombie from './assets/zombie.bin';
import zombie1 from './assets/zombie_lod1.bin';
import deadarm from './assets/deadarm.bin';

const RAW = { jonah, marcus, jonah0, marcus0, man, woman, irena: woman, woman1: woman, holt: man, man1: man, man2: man, soldier, soldier1, zombie, zombie1, deadarm };
const FACE = { man1, man2, woman1 };   // another face for the same triangles: how far each point of the head moves (tools/game/bake.mjs, reface)
const gunzip = (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), open = async (b) => { const q = await gunzip(b); return new DataView(q).getUint32(0, true) === 0x315a5153 ? unfold(q) : q; };
// the released files hold, property by property, how every vertex differs from a neighbour that came before it (tools/game/squeeze.mjs)
function unfold(buf) {
  const dv = new DataView(buf), src = new Uint8Array(buf), N = dv.getUint32(4, true), ni = dv.getUint32(8, true), is = dv.getUint32(12, true), len = dv.getUint32(20, true), S = 32, at = 16 + N * S, n = Math.floor((len - at) / is), raw = new Uint8Array(len), out = new DataView(raw.buffer), I = new Uint32Array(n); raw.set(src.subarray(4, 20)); let o = 24;
  const plane = (from, c) => { for (let b = 0; b < is; b++, o += c) for (let i = 0; i < c; i++) I[from + i] |= src[o + i] << (b * 8); }; plane(0, ni); plane(ni, n - ni);
  let hi = 0; for (let i = 0; i < ni; i++) { const v = hi - I[i]; I[i] = v; if (v === hi) hi++; } for (let i = ni, p = 0; i < n; i++) { const z = I[i]; p = (p + ((z >>> 1) ^ -(z & 1))) >>> 0; if (is === 2) p &= 65535; I[i] = p; }
  for (let i = 0; i < n; i++) if (is === 4) out.setUint32(at + i * 4, I[i], true); else out.setUint16(at + i * 2, I[i], true); const tail = len - at - n * is; raw.set(src.subarray(o, o + tail), at + n * is); o += tail;
  const a = new Int32Array(N), b = new Int32Array(N), seen = new Uint8Array(N); for (let v = 0; v < N; v++) a[v] = b[v] = v - 1;
  for (let t = 0; t < ni; t += 3) for (let k = 0; k < 3; k++) { const v = I[t + k]; if (seen[v]) continue; const p = I[t + (k + 1) % 3], q = I[t + (k + 2) % 3], P = p < v && seen[p], Q = q < v && seen[q]; if (P) { a[v] = p; b[v] = Q ? q : p; } else if (Q) a[v] = b[v] = q; seen[v] = 1; }
  const H = new Int16Array(N); for (let k = 0; k < 4; k++, o += N * 2) { for (let v = 0; v < N; v++) { const z = src[o + v] | src[o + N + v] << 8, d = (z >>> 1) ^ -(z & 1); H[v] = d + (v ? (H[a[v]] + H[b[v]]) >> 1 : 0); } for (let v = 0; v < N; v++) out.setInt16(16 + v * S + k * 2, k === 3 ? H[v] * 64 : H[v], true); }
  for (let k = 8; k < S; k++, o += N) for (let v = 0, w = 16 + k; v < N; v++, w += S) raw[w] = src[o + v] + (v ? raw[16 + a[v] * S + k] : 0);
  return raw.buffer;
}
// On the model hair ends from one point to the next, like the rim of a cap. Here it thins out over a finger's breadth across
// the forehead and the temples, unevenly, and over a few millimetres elsewhere: the share of hair falls, that of skin rises
function hairline(g) {
  const P = g.attributes.position, A = g.attributes.aMatA, B = g.attributes.aMatB, X = g.attributes.aEx, I = g.index.array, on = (v) => B.getX(v) > 0.5, E = [], seen = new Set(), head = (v) => P.getY(v) > 1.63 && X.getW(v) < 0.5;
  for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + (k + 1) % 3]; if (a > b || on(a) === on(b) || !head(a) || !head(b) || A.getX(on(a) ? b : a) < 0.5) continue; const x = (P.getX(a) + P.getX(b)) / 2, y = (P.getY(a) + P.getY(b)) / 2, z = (P.getZ(a) + P.getZ(b)) / 2, c = [x, y, z].map((q) => Math.round(q / 0.003)).join(); if (!seen.has(c)) { seen.add(c); E.push(x, y, z); } }
  if (!E.length) return; const wave = (x, y, z) => Math.sin(x * 260 + 1.3 * Math.sin(y * 190)) * 0.5 + Math.sin(x * 610 + z * 480 + 2) * 0.3 + Math.sin(y * 890 - x * 330) * 0.2, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let v = 0; v < P.count; v++) { const h = B.getX(v), s = A.getX(v); if (!head(v) || h + s < 0.5) continue; const x = P.getX(v), y = P.getY(v), z = P.getZ(v); let d = 1; for (let i = 0; i < E.length; i += 3) { const q = (E[i] - x) ** 2 + (E[i + 1] - y) ** 2 + (E[i + 2] - z) ** 2; if (q < d) d = q; } d = Math.sqrt(d) * (on(v) ? 1 : -1); if (d > 0.03 || d < -0.008) continue;
    const f = ss(0.018, 0.045, z) * ss(1.685, 1.70, y), lo = -0.0005 - 0.0035 * f, w = h + s, k = ss(lo, 0.0045 + 0.0115 * f, d + 0.0035 * f * wave(x, y, z)) * w; if (!on(v) && f < 0.01) continue; B.setX(v, k); A.setX(v, w - k); }
}
export async function loadGeometry(name) {
  const buf = await open(RAW[name]), dv = new DataView(buf), other = FACE[name] && new Uint8Array(await open(FACE[name]), 4);
  const n = dv.getUint32(0, true), ni = dv.getUint32(4, true), is = dv.getUint32(8, true), sc = dv.getFloat32(12, true);
  const S = 32, base = 16;
  if (other) for (let v = 0, o = base; v < n; v++, o += S) for (let a = 0; a < 3; a++) { dv.setInt16(o + a * 2, dv.getInt16(o + a * 2, true) + ((other[a * n + v] | other[(3 + a) * n + v] << 8) << 16 >> 16), true); dv.setInt8(o + 8 + a, dv.getInt8(o + 8 + a) + (other[(6 + a) * n + v] << 24 >> 24)); }
  const pos = new Float32Array(n * 3), ao = new Float32Array(n);
  for (let v = 0, o = base; v < n; v++, o += S) { for (let a = 0; a < 3; a++) pos[v * 3 + a] = dv.getInt16(o + a * 2, true) * sc; ao[v] = dv.getInt16(o + 6, true) / 16384; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  const i8 = new THREE.InterleavedBuffer(new Int8Array(buf, base, n * S), S), u8 = new THREE.InterleavedBuffer(new Uint8Array(buf, base, n * S), S);
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 8, true));
  g.setAttribute('skinIndex', new THREE.InterleavedBufferAttribute(u8, 4, 12, false));
  g.setAttribute('skinWeight', new THREE.InterleavedBufferAttribute(u8, 4, 16, true));
  g.setAttribute('aMatA', new THREE.InterleavedBufferAttribute(u8, 4, 20, true));
  g.setAttribute('aMatB', new THREE.InterleavedBufferAttribute(u8, 4, 24, true));
  g.setAttribute('aEx', new THREE.InterleavedBufferAttribute(u8, 4, 28, true));
  const T = is === 4 ? Uint32Array : Uint16Array; let o = base + n * S; const list = (c) => { const a = new T(buf.slice(o, o + c * is)); o += Math.ceil(c * is / 4) * 4; return a; }; g.setIndex(new THREE.BufferAttribute(list(ni), 1));
  const L = []; if (o + 4 <= buf.byteLength) { let c = dv.getUint32(o, true); o += 4; while (c--) { const k = dv.getUint32(o, true); o += 4; L.push(list(k)); } }
  if (L[0]) g.userData.shade = L[0]; if (L[2]?.length) g.userData.hair = L[2]; if (L[1]?.length) { const f = g.userData.far = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(new THREE.BufferAttribute(L[1], 1)); f.userData.shade = L[0]; }
  if (L[2]?.length) hairline(g);
  if (L[3]?.length) { const f = g.userData.off = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(new THREE.BufferAttribute(L[3], 1)); f.userData.shade = L[4]?.length ? L[4] : L[0]; }   // for two steps away, and for the back of a crowd (tools/game/squeeze.mjs, further)
  g.computeBoundingSphere();
  for (const k of ['far', 'off']) if (g.userData[k]) g.userData[k].boundingSphere = g.boundingSphere; return g;
}
