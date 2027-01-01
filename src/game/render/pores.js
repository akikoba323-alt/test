// The grain of skin, worked out once when the game loads: pits where hairs and glands come out, and the fine
// net of creases that joins them. Stored as a slope, so it fades by itself as the skin gets further away.
import * as THREE from 'three';
export const PORE_TILE = 0.022;
export const poreU = { tPore: { value: null } };
export function makePores(N = 512) {
  if (poreU.tPore.value) return poreU.tPore.value; const H = new Float32Array(N * N), h1 = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const layer = (C, pit, pr, line, lw, seed) => { const px = new Float32Array(C * C), py = new Float32Array(C * C), pk = new Float32Array(C * C); for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const k = j * C + i; px[k] = i + 0.12 + 0.76 * h1(i, j, seed); py[k] = j + 0.12 + 0.76 * h1(i, j, seed + 1); pk[k] = h1(i, j, seed + 2); }
    const mm = PORE_TILE * 1000 / C; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * C, v = y / N * C, ci = Math.floor(u), cj = Math.floor(v); let f1 = 9, f2 = 9, k1 = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const i = (ci + a + C) % C, j = (cj + b + C) % C, k = j * C + i, dx = px[k] - i + ci + a - u, dy = py[k] - j + cj + b - v, d = Math.sqrt(dx * dx + dy * dy); if (d < f1) { f2 = f1; f1 = d; k1 = k; } else if (d < f2) f2 = d; }
      const q = pk[k1]; H[y * N + x] -= (q > 0.35 ? (0.5 + q * 0.6) * pit * Math.exp(-((f1 * mm / (pr * (0.7 + q * 0.6))) ** 2)) : 0) + line * Math.exp(-(((f2 - f1) * mm / lw) ** 2)); } };
  layer(30, 0.046, 0.115, 0.007, 0.085, 1); layer(62, 0.010, 0.070, 0.0035, 0.050, 9); layer(9, 0, 1, 0.005, 0.30, 17);   // millimetres
  const D = new Uint8Array(N * N * 4), st = PORE_TILE * 1000 / N, S = 0.55; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], b = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], o = (y * N + x) * 4, e = (v) => Math.max(0, Math.min(255, Math.round(127.5 + v / (2 * st) / S * 127.5))); D[o] = e(a); D[o + 1] = e(b); D[o + 2] = Math.max(0, Math.min(255, 255 + H[y * N + x] * 3600)); D[o + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; poreU.tPore.value = t; return t;
}
export const PORE_GLSL = /* glsl */ `
uniform sampler2D tPore;
// slope of the grain in screen steps (xy) and how open the skin is here (z)
vec3 pores(vec3 p, vec3 n, vec3 dx, vec3 dy, float k) {
  vec3 w = abs(n); w = w * w * w; float s = w.x + w.y + w.z, r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFr * 0.7) * s; vec2 u, ux, uy;
  if (r < w.z) { u = p.xy; ux = dx.xy; uy = dy.xy; } else if (r < w.z + w.x) { u = p.zy; ux = dx.zy; uy = dy.zy; } else { u = p.xz; ux = dx.xz; uy = dy.xz; }
  float f = ${(1 / PORE_TILE).toFixed(3)} / k; vec4 t = textureGrad(tPore, u * f, ux * f, uy * f); vec2 g = (t.xy * 2.0 - 1.0) * 0.55; return vec3(dot(g, ux), dot(g, uy), t.z);
}
`;
