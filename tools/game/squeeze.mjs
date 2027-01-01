// Packs a model file smaller for the way to the player (build.mjs). What gzip sees is no longer the vertices one after the
// other but how each one differs from a neighbour that is already known, one property at a time; src/game/assets.js puts the
// same bytes together again. Only the baked shade is rounded (to 1/256).
import zlib from 'node:zlib';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
export const MAGIC = 0x315a5153;
// the two neighbours a vertex is guessed from: the corners of the first triangle that uses it, as far as they come earlier
export function kin(N, I) {
  const a = new Int32Array(N), b = new Int32Array(N), seen = new Uint8Array(N); for (let v = 0; v < N; v++) a[v] = b[v] = v - 1;
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const v = I[t + k]; if (seen[v]) continue; const p = I[t + (k + 1) % 3], q = I[t + (k + 2) % 3], P = p < v && seen[p], Q = q < v && seen[q]; if (P) { a[v] = p; b[v] = Q ? q : p; } else if (Q) a[v] = b[v] = q; seen[v] = 1; }
  return [a, b];
}
export function squeeze(file) {
  const raw = zlib.gunzipSync(file), dv = new DataView(raw.buffer, raw.byteOffset, raw.length), N = dv.getUint32(0, true), ni = dv.getUint32(4, true), is = dv.getUint32(8, true), S = 32; if (dv.getUint32(0, true) === MAGIC) return file;
  const at = 16 + N * S, n = Math.floor((raw.length - at) / is), get = is === 4 ? (i) => dv.getUint32(at + i * 4, true) : (i) => dv.getUint16(at + i * 2, true), I = new Uint32Array(n).map((_, i) => get(i)), out = [], planes = (A) => { for (let b = 0; b < is; b++) out.push(Uint8Array.from(A, (v) => (v >>> (b * 8)) & 255)); };
  let hi = 0; const M = new Uint32Array(ni); for (let i = 0; i < ni; i++) { if (I[i] > hi) return file; M[i] = hi - I[i]; if (I[i] === hi) hi++; } planes(M);
  const R = new Uint32Array(n - ni); let p = 0; for (let i = ni; i < n; i++) { const d = (I[i] - p) | 0; R[i - ni] = ((d << 1) ^ (d >> 31)) >>> 0; if (is === 2) R[i - ni] = (((d << 16 >> 16) << 1) ^ ((d << 16) >> 31)) & 65535; p = I[i]; } planes(R); out.push(raw.subarray(at + n * is));
  const [a, b] = kin(N, I.subarray(0, ni)), sh = (v, k) => (v < 0 ? 0 : k === 3 ? Math.round(dv.getInt16(16 + v * S + 6, true) / 64) * 64 : dv.getInt16(16 + v * S + k * 2, true)), by = (v, k) => (v < 0 ? 0 : raw[16 + v * S + k]);
  for (let k = 0; k < 4; k++) { const lo = new Uint8Array(N), up = new Uint8Array(N); for (let v = 0; v < N; v++) { let d = sh(v, k) - ((sh(a[v], k) + sh(b[v], k)) >> 1); if (k === 3) d = sh(v, 3) / 64 - ((sh(a[v], 3) / 64 + sh(b[v], 3) / 64) >> 1); d = d << 16 >> 16; const z = ((d << 1) ^ (d >> 31)) & 65535; lo[v] = z & 255; up[v] = z >> 8; } out.push(lo, up); }
  for (let k = 8; k < S; k++) { const c = new Uint8Array(N); for (let v = 0; v < N; v++) c[v] = (by(v, k) - by(a[v], k)) & 255; out.push(c); }
  const head = Buffer.alloc(24); head.writeUInt32LE(MAGIC, 0); raw.copy(head, 4, 0, 16); head.writeUInt32LE(raw.length, 20); const z = zlib.gzipSync(Buffer.concat([head, ...out.map((q) => Buffer.from(q.buffer, q.byteOffset, q.length))]), { level: 9, memLevel: 9 }); return z.length < file.length ? z : file;
}

// More sets of triangles over the same points, worked out here from the model as it is, so they can never belong to an older one.
// Lists in a file: shade, far, hair, off, off shade. Of a person, off is the one drawn from two or three steps away (far is for
// the other side of a room). Of a crowd model, off is for whoever stands at the back, and the last one for his shadow
export function further(file, crowd) {
  const raw = zlib.gunzipSync(file), N = raw.readUInt32LE(0), ni = raw.readUInt32LE(4), is = raw.readUInt32LE(8), sc = raw.readFloatLE(12), S = 32, pos = new Float32Array(N * 3), at = new Float32Array(N * 7); let o = 16 + N * S; const list = (c) => { const a = new Uint32Array(c); for (let i = 0; i < c; i++) a[i] = is === 4 ? raw.readUInt32LE(o + i * 4) : raw.readUInt16LE(o + i * 2); o += Math.ceil(c * is / 4) * 4; return a; };
  for (let v = 0; v < N; v++) { const b = 16 + v * S; for (let a = 0; a < 3; a++) { pos[v * 3 + a] = raw.readInt16LE(b + a * 2) * sc; at[v * 7 + a] = raw.readInt8(b + 8 + a) / 127; } for (let k = 0; k < 4; k++) at[v * 7 + 3 + k] = (raw[b + 20 + k * 2] + raw[b + 21 + k * 2] * 0.5) / 255; }
  const I = list(ni), L = []; if (o + 4 <= raw.length) { let c = raw.readUInt32LE(o); o += 4; while (c--) { const k = raw.readUInt32LE(o); o += 4; L.push(list(k)); } } while (L.length < 3) L.push(new Uint32Array(0)); const less = (tris, n, m, err) => MeshoptSimplifier.simplifyWithAttributes(I, pos, 3, at, 7, [n, n, n, m, m, m, m], null, tris * 3, err, ['Prune'])[0];
  if (crowd) { L[3] = less(2600, 0.12, 0.3, 0.5); L[4] = MeshoptSimplifier.simplifySloppy(I, pos, 3, null, 460 * 3, 0.3)[0]; } else L[3] = less(21000, 0.15, 0.4, 0.06);
  const head = raw.subarray(0, 16 + N * S + Math.ceil(ni * is / 4) * 4), out = [head], u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; }; out.push(u32(L.length)); for (const l of L) { const b = Buffer.alloc(Math.ceil(l.length * is / 4) * 4); for (let i = 0; i < l.length; i++) if (is === 4) b.writeUInt32LE(l[i], i * 4); else b.writeUInt16LE(l[i], i * 2); out.push(u32(l.length), b); } return zlib.gzipSync(Buffer.concat(out), { level: 9 });
}
