// Loads the baked light volumes (tools/game/bakelight.mjs) into 3D textures.
import * as THREE from 'three';
import { lampU } from './lamps.js';
import hall from '../assets/gi_hall.bin';
import upper from '../assets/gi_upper.bin';
import air from '../assets/gi_air.bin';
async function read(raw, a, b, p0, p1) {
  const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), dv = new DataView(buf), n = [0, 4, 8].map((o) => dv.getUint32(o, true)), mn = [12, 16, 20].map((o) => dv.getFloat32(o, true)), sz = [24, 28, 32].map((o) => dv.getFloat32(o, true)), N = n[0] * n[1] * n[2] * 4, off = 40;
  const mk = (o) => { const d = new Uint8Array(N), src = new Uint8Array(buf, o, N); for (let c = 0, k = 0; c < 4; c++) for (let i = c; i < N; i += 4) d[i] = src[k++]; const t = new THREE.Data3DTexture(d, ...n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  lampU[a].value = mk(off); lampU[b].value = mk(off + N); lampU[p0].value.set(...mn); lampU[p1].value.set(1 / sz[0], 1 / sz[1], 1 / sz[2]); return dv.getFloat32(36, true);
}
// the air plant shares the second pair with the company: one of them is always out of sight (stage.js says which)
const B = ['tGB0', 'tGB1'], P = ['uGB0', 'uGB1'], kept = {};
const keep = async (n, raw) => { await read(raw, ...B, ...P); kept[n] = [...B.map((k) => lampU[k].value), ...P.map((k) => lampU[k].value.clone())]; };
export function lightOf(n) { const q = kept[n]; if (!q || lampU.tGB0.value === q[0]) return; lampU.tGB0.value = q[0]; lampU.tGB1.value = q[1]; lampU.uGB0.value.copy(q[2]); lampU.uGB1.value.copy(q[3]); }
export async function loadLight() { await read(hall, 'tGA0', 'tGA1', 'uGA0', 'uGA1'); await keep('air', air); await keep('upper', upper); }
