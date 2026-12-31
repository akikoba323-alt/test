// Tileable 3D value/cellular noise and a 2D grime texture, generated once at start-up.
import * as THREE from 'three';

export function noiseVolume(n = 48) {
  const rnd = (() => { let s = 90210; return () => ((s = (s * 48271) % 2147483647) / 2147483647); })();
  const lat = (p) => { const g = new Float32Array(p * p * p); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const L = [[6, lat(6)], [12, lat(12)], [24, lat(24)]];
  const pts = []; const C = 7;
  for (let i = 0; i < C * C * C; i++) pts.push([rnd(), rnd(), rnd()]);
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const val = ([p, g], x, y, z) => {
    x *= p; y *= p; z *= p;
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = s(x - i), v = s(y - j), w = s(z - k);
    const G = (a, b, c) => g[(((c % p) + p) % p) * p * p + (((b % p) + p) % p) * p + (((a % p) + p) % p)];
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(G(i, j, k), G(i + 1, j, k), u), l(G(i, j + 1, k), G(i + 1, j + 1, k), u), v), l(l(G(i, j, k + 1), G(i + 1, j, k + 1), u), l(G(i, j + 1, k + 1), G(i + 1, j + 1, k + 1), u), v), w);
  };
  const d = new Uint8Array(n * n * n * 4);
  let o = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / n, Y = y / n, Z = z / n;
    const a = val(L[0], X, Y, Z), b = val(L[1], X, Y, Z), c = val(L[2], X, Y, Z);
    const i = Math.floor(X * C), j = Math.floor(Y * C), k = Math.floor(Z * C);
    let m = 9;
    for (let c1 = -1; c1 <= 1; c1++) for (let b1 = -1; b1 <= 1; b1++) for (let a1 = -1; a1 <= 1; a1++) {
      const q = pts[((k + c1 + C) % C) * C * C + ((j + b1 + C) % C) * C + ((i + a1 + C) % C)];
      const dx = i + a1 + q[0] - X * C, dy = j + b1 + q[1] - Y * C, dz = k + c1 + q[2] - Z * C;
      m = Math.min(m, dx * dx + dy * dy + dz * dz);
    }
    d[o++] = Math.min(255, (a * 0.5 + b * 0.32 + c * 0.18) * 255);
    d[o++] = Math.min(255, (b * 0.6 + c * 0.4) * 255);
    d[o++] = Math.min(255, Math.sqrt(m) * 200);
    d[o++] = c * 255;
  }
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
