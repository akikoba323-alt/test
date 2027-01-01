// Photographed surfaces (CC0, see docs/game/assets.md) as two texture arrays: colour levelled to a
// common mean, and normal.xy + roughness.
import * as THREE from 'three';
import c0 from '../assets/scan0_c.bin'; import c1 from '../assets/scan1_c.bin'; import c2 from '../assets/scan2_c.bin'; import c3 from '../assets/scan3_c.bin'; import c4 from '../assets/scan4_c.bin'; import c5 from '../assets/scan5_c.bin'; import c6 from '../assets/scan6_c.bin'; import c7 from '../assets/scan7_c.bin';
import n0 from '../assets/scan0_n.bin'; import n1 from '../assets/scan1_n.bin'; import n2 from '../assets/scan2_n.bin'; import n3 from '../assets/scan3_n.bin'; import n4 from '../assets/scan4_n.bin'; import n5 from '../assets/scan5_n.bin'; import n6 from '../assets/scan6_n.bin'; import n7 from '../assets/scan7_n.bin';
import { scanU } from './scan.js';
export async function loadScans(size = 1024, aniso = 8) {
  const pack = async (raw, srgb) => { const n = raw.length, d = new Uint8Array(size * size * 4 * n), cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < n; i++) { const b = await createImageBitmap(new Blob([raw[i]]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); g.setTransform(1, 0, 0, -1, 0, size); g.drawImage(b, 0, 0, size, size); d.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); b.close(); }
    const t = new THREE.DataArrayTexture(d, size, size, n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  [scanU.tScC.value, scanU.tScN.value] = await Promise.all([pack([c0, c1, c2, c3, c4, c5, c6, c7], true), pack([n0, n1, n2, n3, n4, n5, n6, n7], false)]);
}
