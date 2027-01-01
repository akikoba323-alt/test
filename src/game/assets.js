// Embedded character meshes (gzip) -> BufferGeometry.
import * as THREE from 'three';
import jonah from './assets/jonah.bin';
import marcus from './assets/marcus.bin';
import jonah0 from './assets/jonah0.bin';
import marcus0 from './assets/marcus0.bin';
import man from './assets/man.bin';
import woman from './assets/woman.bin';
import hung from './assets/hung.bin';
import soldier from './assets/soldier.bin';
import soldier1 from './assets/soldier_lod1.bin';
import zombie from './assets/zombie.bin';
import zombie1 from './assets/zombie_lod1.bin';

const RAW = { hung, jonah, marcus, jonah0, marcus0, man, woman, irena: woman, woman1: woman, holt: man, man1: man, man2: man, soldier, soldier1, zombie, zombie1 };
export async function loadGeometry(name) {
  const s = new Blob([RAW[name]]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buf = await new Response(s).arrayBuffer(), dv = new DataView(buf);
  const n = dv.getUint32(0, true), ni = dv.getUint32(4, true), is = dv.getUint32(8, true), sc = dv.getFloat32(12, true);
  const S = 32, base = 16;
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
  g.computeBoundingSphere();
  if (g.userData.far) g.userData.far.boundingSphere = g.boundingSphere; return g;
}
