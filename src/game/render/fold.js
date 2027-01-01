// The small folds of every garment, as simulated by sculpt/cloth.js: relief maps read in the coordinates of the
// body part they wrap (height and direction round the trunk, distance and direction round a limb).
import * as THREE from 'three';
import raw from '../assets/cloth.bin';
import { makeRig } from '../sculpt/rig.js';
import { limb } from '../sculpt/forms.js';

const W = 512, H = 384, RANGE = 0.006, ORDER = ['shirt', 'suitA', 'suitB', 'coatM', 'coatF', 'shirtL', 'shirtR', 'suitL', 'suitR', 'coatL', 'coatR', 'slackL', 'slackR', 'legL', 'legR', 'rag'];
export const foldU = { tCloth: { value: null } }; const info = {};
export async function loadCloth(aniso = 4) {
  const b = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), D = new Uint16Array(W * H * head.length), val = new Float32Array(256), half = THREE.DataUtils.toHalfFloat; for (let i = 0; i < 256; i++) { const q = (i - 128) / 127; val[i] = Math.sign(q) * q * q * RANGE * 100; } let o = 4 + n;
  for (const [l, p] of head.entries()) { const S = new Uint8Array(b, o, p.w * p.h), F = new Float32Array(p.w * p.h); o += p.w * p.h; let q = 128; for (let k = 0; k < S.length; k++) { q = ((k % p.w ? F[k - 1] : k ? F[k - p.w] : 128) + S[k]) & 255; F[k] = q; } for (let k = 0; k < F.length; k++) F[k] = val[F[k]];
    for (let y = 0; y < H; y++) { const fy = Math.min(p.h - 1.001, Math.max(0, (y + 0.5) / H * p.h - 0.5)), j = fy | 0, v = fy - j, a = j * p.w, c = a + p.w; for (let x = 0; x < W; x++) { const fx = x / W * p.w, i = fx | 0, u = fx - i, i1 = (i + 1) % p.w; D[(l * H + y) * W + x] = half((F[a + i] * (1 - u) + F[a + i1] * u) * (1 - v) + (F[c + i] * (1 - u) + F[c + i1] * u) * v); } } info[p.n] = { l, y0: p.y0, y1: p.y1 }; }
  const t = foldU.tCloth.value = new THREE.DataArrayTexture(D, W, H, head.length); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.internalFormat = 'R16F'; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
// uniforms saying which garments somebody wears. kind: suitA suitB shirt coatM coatF
export function foldUniforms(kind) {
  const arm = kind === 'rag' ? 'coatL' : kind.startsWith('suit') ? 'suitL' : kind.startsWith('coat') ? 'coatL' : 'shirtL', leg = kind.startsWith('suit') ? 'legL' : 'slackL', q = (n) => { const i = info[n]; return i ? new THREE.Vector3(i.l, i.y1, 1 / (i.y1 - i.y0)) : new THREE.Vector3(ORDER.indexOf(n), 0, 0); }; return { ...foldU, uFoldT: { value: q(kind) }, uFoldA: { value: q(arm) }, uFoldL: { value: q(leg) } };
}
const v3 = (v) => `vec3(${v.x.toFixed(6)}, ${v.y.toFixed(6)}, ${v.z.toFixed(6)})`, tube = (name, a, b, c) => { const J = makeRig().J, U = limb(J[a], J[b], 1), L = limb(J[b], J[c], 1), n = U.ax.clone().add(L.ax).normalize(); return `vec3 ${name}(vec3 p) { vec3 u = p - ${v3(U.A)}, l = p - ${v3(L.A)}; float w = smoothstep(-0.035, 0.035, dot(l, ${v3(n)})); vec2 q = mix(vec2(dot(u, ${v3(U.out)}), dot(u, ${v3(U.fr)})), vec2(dot(l, ${v3(L.out)}), dot(l, ${v3(L.fr)})), w); return vec3(mix(dot(u, ${v3(U.ax)}), ${U.len.toFixed(6)} + dot(l, ${v3(L.ax)}), w), atan(q.x, q.y), length(q)); }\n`; };
export const FOLD_GLSL = `uniform sampler2DArray tCloth; uniform vec3 uFoldT, uFoldA, uFoldL;
${tube('armC', 'uarmL', 'farmL', 'handL')}${tube('legC', 'thighL', 'shinL', 'footL')}
float gCrease = 0.0;   // how the slope changes here: above 0 at the bottom of a fold, below 0 on its ridge
vec4 relief(float layer, vec2 uv, float pm) { // slope across the screen in both directions, and depth, in metres; and how sharply it is bent. pm: metres to a pixel
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5); const vec2 sz = vec2(${W}.0, ${H}.0); float kx = max(1.0, 1.3 / max(length(dx * sz), 1e-5)), ky = max(1.0, 1.3 / max(length(dy * sz), 1e-5)); if (kx > 400.0 || ky > 400.0) return vec4(0.0);
  #define RT(o) textureGrad(tCloth, vec3(uv + (o), layer), dx, dy).r
  float a = RT(dx * kx), b = RT(-dx * kx), c = RT(dy * ky), d = RT(-dy * ky), e = RT(vec2(0.0)); return vec4((a - b) / (2.0 * kx), (c - d) / (2.0 * ky), e, ((a + b - 2.0 * e) / kx + (c + d - 2.0 * e) / ky) / max(pm, 1e-5)) * 0.01;
}
// coat: how much of this point is a long coat, which covers the thighs
vec3 folds(vec3 p, float coat) {
  vec3 pa = vec3(abs(p.x), p.yz), a = armC(pa), l = legC(pa); float sd = step(p.x, 0.0), arm = smoothstep(0.0, 0.05, a.x) * (1.0 - smoothstep(0.086, 0.104, a.z)) * smoothstep(0.125, 0.15, pa.x), leg = smoothstep(0.075, 0.115, l.x) * (1.0 - coat) * (1.0 - arm) * step(p.y, 0.92), tr = (1.0 - arm) * (1.0 - leg), pm = length(fwidth(p)) * 0.7; vec4 r = vec4(0.0);
  if (tr > 0.01) { float v = (uFoldT.y - p.y) * uFoldT.z; if (v > 0.0 && v < 1.0) r += relief(uFoldT.x, vec2(atan(p.x, p.z) * 0.15915494, v), pm) * tr; }
  if (arm > 0.01) { float v = (uFoldA.y + a.x) * uFoldA.z; if (v > 0.0 && v < 1.0) r += relief(uFoldA.x + sd, vec2(a.y * 0.15915494, v), pm) * arm; }
  if (leg > 0.01) { float v = (uFoldL.y + l.x) * uFoldL.z; if (v > 0.0 && v < 1.0) r += relief(uFoldL.x + sd, vec2(l.y * 0.15915494, v), pm) * leg; }
  gCrease = r.w; return r.xyz;
}
`;
