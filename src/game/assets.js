// Embedded character meshes (gzip) -> BufferGeometry.
import * as THREE from 'three';
import worker from './assets/worker.bin';
import soldier from './assets/soldier.bin';
import soldier1 from './assets/soldier_lod1.bin';
import soldier2 from './assets/soldier_lod2.bin';
import zombie from './assets/zombie.bin';
import zombie1 from './assets/zombie_lod1.bin';
import zombie2 from './assets/zombie_lod2.bin';
import zombie3 from './assets/zombie_lod3.bin';
import zombie4 from './assets/zombie_lod4.bin';
import zombie5 from './assets/zombie_lod5.bin';
import nagi from './assets/nagi.bin';
import rou from './assets/rou.bin';
import mina from './assets/mina.bin';
import boss from './assets/boss.bin';

const RAW = { worker, soldier, soldier1, soldier2, zombie, zombie1, zombie2, zombie3, zombie4, zombie5, nagi, rou, mina, boss };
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
  const ib = buf.slice(base + n * S);
  g.setIndex(new THREE.BufferAttribute(is === 4 ? new Uint32Array(ib) : new Uint16Array(ib), 1));
  g.computeBoundingSphere();
  return g;
}
