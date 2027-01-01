// Photographed surfaces (CC0, see docs/game/assets.md) as two texture arrays: colour levelled to a
// common mean, and normal.xy + roughness.
import * as THREE from 'three';
import c0 from '../assets/scan0_c.bin'; import c1 from '../assets/scan1_c.bin'; import c2 from '../assets/scan2_c.bin'; import c3 from '../assets/scan3_c.bin'; import c4 from '../assets/scan4_c.bin'; import c5 from '../assets/scan5_c.bin'; import c6 from '../assets/scan6_c.bin'; import c7 from '../assets/scan7_c.bin';
import n0 from '../assets/scan0_n.bin'; import n1 from '../assets/scan1_n.bin'; import n2 from '../assets/scan2_n.bin'; import n3 from '../assets/scan3_n.bin'; import n4 from '../assets/scan4_n.bin'; import n5 from '../assets/scan5_n.bin'; import n6 from '../assets/scan6_n.bin'; import n7 from '../assets/scan7_n.bin';
export const scanU = { tScC: { value: null }, tScN: { value: null } };
export async function loadScans(size = 1024, aniso = 8) {
  const pack = async (raw, srgb) => { const n = raw.length, d = new Uint8Array(size * size * 4 * n), cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < n; i++) { const b = await createImageBitmap(new Blob([raw[i]]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); g.setTransform(1, 0, 0, -1, 0, size); g.drawImage(b, 0, 0, size, size); d.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); b.close(); }
    const t = new THREE.DataArrayTexture(d, size, size, n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  [scanU.tScC.value, scanU.tScN.value] = await Promise.all([pack([c0, c1, c2, c3, c4, c5, c6, c7], true), pack([n0, n1, n2, n3, n4, n5, n6, n7], false)]);
}
export const SCAN_GLSL = `
uniform sampler2DArray tScC, tScN;
struct Scan { vec3 c; vec3 dn; float r; };
// c comes back as a ratio around 1; 'tile' is metres per repeat
Scan scan(int l, vec3 P, vec3 N, float tile, vec3 dx, vec3 dy) {
  vec3 w = pow(abs(N), vec3(8.0)); w /= w.x + w.y + w.z; float k = 1.0 / tile, lf = float(l); P *= k; dx *= k; dy *= k; Scan s; s.c = vec3(0.0); s.dn = vec3(0.0); s.r = 0.0;
  if (w.x > 0.04) { s.c += textureGrad(tScC, vec3(P.zy, lf), dx.zy, dy.zy).rgb * w.x; vec3 n = textureGrad(tScN, vec3(P.zy, lf), dx.zy, dy.zy).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(0.0, t.y, t.x) * w.x; s.r += n.z * w.x; }
  if (w.y > 0.04) { s.c += textureGrad(tScC, vec3(P.xz, lf), dx.xz, dy.xz).rgb * w.y; vec3 n = textureGrad(tScN, vec3(P.xz, lf), dx.xz, dy.xz).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(t.x, 0.0, t.y) * w.y; s.r += n.z * w.y; }
  if (w.z > 0.04) { s.c += textureGrad(tScC, vec3(P.xy, lf), dx.xy, dy.xy).rgb * w.z; vec3 n = textureGrad(tScN, vec3(P.xy, lf), dx.xy, dy.xy).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(t.x, t.y, 0.0) * w.z; s.r += n.z * w.z; }
  s.c *= 5.0; return s;
}
float lumi(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
