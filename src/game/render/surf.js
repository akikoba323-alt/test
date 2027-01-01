// Surface library: ten tileable materials (relief, tone, roughness, wear mask) computed on the GPU at
// start-up into two texture arrays. Everything built or worn in the game samples these.
import * as THREE from 'three';

export const LAYER = { rock: 0, shotcrete: 1, concrete: 2, paint: 3, steel: 4, ground: 5, plaster: 6, cloth: 7, mud: 8, tread: 9 };
//                     metres per tile, relief depth in metres
const TILE = [5.0, 2.4, 3.6, 1.4, 1.4, 4.0, 2.4, 0.11, 3.2, 0.52], DEPTH = [0.42, 0.05, 0.016, 0.0035, 0.0045, 0.030, 0.0035, 0.0011, 0.16, 0.006];

const LIB = `precision highp float; precision highp int; varying vec2 uvv; uniform float L; uniform float px;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 h3(ivec2 p, int per, int s) { p = ((p % per) + per) % per; return vec3(pcg(uvec3(p, s)) >> 8u) / 16777215.0; }
float vn(vec2 u, int per, int s) { u *= float(per); ivec2 i = ivec2(floor(u)); vec2 f = fract(u); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h3(i, per, s).x, h3(i + ivec2(1, 0), per, s).x, f.x), mix(h3(i + ivec2(0, 1), per, s).x, h3(i + ivec2(1, 1), per, s).x, f.x), f.y); }
float vn2(vec2 u, ivec2 per, int s) { u *= vec2(per); ivec2 i = ivec2(floor(u)); vec2 f = fract(u); f = f * f * (3.0 - 2.0 * f); ivec2 a = ((i % per) + per) % per, b = (((i + 1) % per) + per) % per; float A = vec3(pcg(uvec3(a, s)) >> 8u).x, B = vec3(pcg(uvec3(b.x, a.y, s)) >> 8u).x, C = vec3(pcg(uvec3(a.x, b.y, s)) >> 8u).x, D = vec3(pcg(uvec3(b, s)) >> 8u).x; return mix(mix(A, B, f.x), mix(C, D, f.x), f.y) / 16777215.0; }
float fb(vec2 u, int per, int o, int s) { float a = 0.5, r = 0.0, n = 0.0; for (int i = 0; i < o; i++) { r += a * vn(u, per, s + i); n += a; a *= 0.52; per *= 2; } return r / n; }
float rdg(vec2 u, int per, int o, int s) { float a = 0.5, r = 0.0, n = 0.0; for (int i = 0; i < o; i++) { r += a * (1.0 - abs(vn(u, per, s + i) * 2.0 - 1.0)); n += a; a *= 0.5; per *= 2; } return r / n; }
// nearest cell: offset to its centre, distance to the border, random triple
void cell(vec2 u, int per, int s, out vec2 of, out float edge, out vec3 id) { u *= float(per); ivec2 i = ivec2(floor(u)); vec2 f = fract(u), mr, mg; float md = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 g = ivec2(x, y); vec3 h = h3(i + g, per, s); vec2 r = vec2(g) + h.xy - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = vec2(g); id = h; } } edge = 9.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y); vec2 r = g + h3(i + ivec2(g), per, s).xy - f; if (dot(mr - r, mr - r) > 1e-4) edge = min(edge, dot(0.5 * (mr + r), normalize(r - mr))); } of = -mr; id = h3(i + ivec2(mg), per, s + 77); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
`;
// x relief, y wear mask, z tone, w hue / secondary
const RELIEF = LIB + `
vec4 relief(vec2 u, int l) {
  float n1 = fb(u, 4, 7, 1), n2 = fb(u, 16, 5, 21), n3 = fb(u, 64, 3, 41);
  if (l == 0) { // blasted rock: tilted facets on three scales, ledges, open joints
    vec2 w = u + (vec2(fb(u, 5, 4, 3), fb(u, 5, 4, 9)) - 0.5) * 0.13; float h = 0.0, a = 1.0, cr = 1.0, tn = 0.0; int per = 3;
    for (int i = 0; i < 4; i++) { vec2 of; float e; vec3 id; cell(w * vec2(1.0, 1.0), per, 5 + i * 7, of, e, id); vec2 d = (id.xy - 0.5) * 2.2; h += a * (id.z * 0.75 + dot(d, of) * 0.62); cr = min(cr, smoothstep(0.0, 0.05 + 0.03 * float(i), e) + 0.35 * float(i)); tn += a * (id.x - 0.5); a *= 0.50; per = per * 2 + 1; }
    h = h * 0.52 - 0.05 + n2 * 0.10 + n3 * 0.05; h -= (1.0 - cr) * 0.16; return vec4(sat(h), 1.0 - sat(cr), 0.5 + tn * 0.30 + (n2 - 0.5) * 0.35, n1); }
  if (l == 1) { float b = fb(u, 24, 5, 3), g = vn(u, 190, 8); float h = b * 0.6 + n1 * 0.3 + g * 0.16; return vec4(sat(h), smoothstep(0.62, 0.72, n1), 0.5 + (b - 0.5) * 0.35 + (g - 0.5) * 0.10, n1); }
  if (l == 2) { // cast against boards and panels: joints with fins, tie holes, blowholes, hairline cracks, pour lines
    vec2 g = vec2(u.x * 2.0, u.y * 4.0), f = abs(fract(g) - 0.5); float jx = smoothstep(0.4965, 0.4990, f.x), jy = smoothstep(0.4930, 0.4980, f.y), j = max(jx, jy); vec2 t = vec2(fract(u.x * 4.0) - 0.5, fract(u.y * 4.0) - 0.5) * vec2(0.9, 0.9); float tie = 1.0 - smoothstep(0.016, 0.020, length(t));
    vec2 of; float e; vec3 id; cell(u, 46, 3, of, e, id); float bug = id.z > 0.84 ? 1.0 - smoothstep(0.02 + id.x * id.x * 0.15, 0.07 + id.x * id.x * 0.16, length(of)) : 0.0; float ck = smoothstep(0.972, 0.992, rdg(u + (n2 - 0.5) * 0.02, 3, 3, 31)) * smoothstep(0.5, 0.62, fb(u, 3, 3, 61)); float pan = h3(ivec2(floor(g)), 8, 9).x;
    float h = 0.62 + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.10 + (pan - 0.5) * 0.10 + j * 0.10 - tie * 0.5 - bug * 0.34 - ck * 0.35; return vec4(sat(h), sat(j * 0.6 + ck + tie), 0.5 + (pan - 0.5) * 0.16 + (n1 - 0.5) * 0.55 + (n3 - 0.5) * 0.12 - bug * 0.22 - ck * 0.35 - tie * 0.3, n1); }
  if (l == 3) { // paint: brushed film, chips down to primer and rust, scratches, dents
    float c = fb(u, 9, 6, 3) * 0.62 + fb(u, 44, 3, 13) * 0.38, chip = smoothstep(0.585, 0.605, c), sc = 0.0; for (int i = 0; i < 3; i++) { vec2 r = i == 0 ? u : i == 1 ? vec2(u.x + u.y, u.y - u.x) : vec2(u.y, u.x); sc = max(sc, smoothstep(0.915, 0.95, vn2(r, ivec2(3 + i, 260), 50 + i)) * smoothstep(0.55, 0.7, vn(u, 7, 70 + i))); }
    float h = 0.6 + (fb(u, 120, 2, 5) - 0.5) * 0.16 + (n1 - 0.5) * 0.25 - chip * 0.42 - sc * 0.22; return vec4(sat(h), max(chip, sc * 0.8), 0.5 + (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.16, c); }
  if (l == 4) { float r = smoothstep(0.46, 0.60, fb(u, 5, 6, 3)), p = smoothstep(0.60, 0.72, fb(u, 70, 3, 9)), br = vn2(u, ivec2(5, 300), 4); return vec4(sat(0.55 + (n3 - 0.5) * 0.3 * r + r * 0.12 - p * r * 0.4 + (br - 0.5) * 0.10 * (1.0 - r)), r, 0.5 + (n2 - 0.5) * 0.5 + (br - 0.5) * 0.2, p); }
  if (l == 5) { // trafficked floor: aggregate, trowel swirls, cracks, tyre dirt
    vec2 of; float e; vec3 id; cell(u, 150, 3, of, e, id); float st = id.z > 0.45 ? 1.0 - smoothstep(0.18, 0.34, length(of)) : 0.0, ck = smoothstep(0.955, 0.985, rdg(u + (n2 - 0.5) * 0.03, 4, 4, 31)), dirt = smoothstep(0.42, 0.66, n1); float h = 0.55 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.25 + st * 0.10 * (1.0 - dirt * 0.7) - ck * 0.35; return vec4(sat(h), dirt, 0.5 + (n1 - 0.5) * 0.45 + (st - 0.3) * 0.12 - ck * 0.35, ck); }
  if (l == 6) { float r = fb(u, 150, 2, 3), ck = smoothstep(0.978, 0.994, rdg(u + (n2 - 0.5) * 0.02, 3, 3, 31)) * smoothstep(0.5, 0.65, n1), sf = smoothstep(0.90, 0.95, vn2(u, ivec2(4, 90), 5)) * smoothstep(0.5, 0.7, vn(u, 5, 6)); return vec4(sat(0.6 + (r - 0.5) * 0.5 + (n2 - 0.5) * 0.12 - ck * 0.5), sat(ck + sf * 0.5), 0.5 + (n1 - 0.5) * 0.22 - ck * 0.3 - sf * 0.12, n1); }
  if (l == 7) { // twill
    vec2 g = u * 64.0; float a = fract((g.x + floor(g.y)) * 0.5), warp = pow(abs(sin(3.14159 * g.x)), 0.6), weft = pow(abs(sin(3.14159 * g.y)), 0.6), over = step(0.5, fract((floor(g.x) + floor(g.y)) * 0.25 + 0.01)); float h = mix(warp * (0.6 + 0.4 * weft), weft * (0.5 + 0.35 * warp), over) * 0.8 + (vn(u, 256, 3) - 0.5) * 0.25; return vec4(sat(h), 0.0, 0.5 + (h - 0.5) * 0.45 + (fb(u, 30, 3, 9) - 0.5) * 0.25, a); }
  if (l == 8) { float t = rdg(u + (n2 - 0.5) * 0.08, 7, 5, 3), w = smoothstep(0.50, 0.36, n1 * 0.7 + t * 0.3); float h = n1 * 0.55 + t * 0.35 + n3 * 0.12; return vec4(mix(sat(h), 0.36, w), w, 0.5 + (n2 - 0.5) * 0.6, n1); }
  // tread plate: raised lozenges in alternating directions, worn bright on top
  vec2 g = u * 8.0; ivec2 c = ivec2(floor(g)); vec2 f = fract(g) - 0.5; f = ((c.x + c.y) & 1) == 0 ? vec2(f.x + f.y, f.y - f.x) : vec2(f.x - f.y, f.x + f.y); f *= 0.7071; float d = length(vec2(max(abs(f.x) - 0.26, 0.0), f.y)) , bar = 1.0 - smoothstep(0.045, 0.085, d); return vec4(sat(0.35 + bar * 0.55 + (n3 - 0.5) * 0.12), smoothstep(0.45, 0.65, n1) * (1.0 - bar * 0.7), 0.5 + (n2 - 0.5) * 0.35 + bar * 0.18, bar);
}
void main() { gl_FragColor = relief(uvv, int(L + 0.5)); }`;
// normal.xy, relief, wear
const PACK_N = `precision highp float; varying vec2 uvv; uniform sampler2D t; uniform float px, k; void main() { float a = texture2D(t, uvv + vec2(px, 0)).x - texture2D(t, uvv - vec2(px, 0)).x, b = texture2D(t, uvv + vec2(0, px)).x - texture2D(t, uvv - vec2(0, px)).x; vec3 n = normalize(vec3(-a * k, -b * k, 1.0)); vec4 c = texture2D(t, uvv); gl_FragColor = vec4(n.xy * 0.5 + 0.5, c.x, c.y); }`;
// tone, cavity, roughness offset, secondary
const PACK_A = `precision highp float; varying vec2 uvv; uniform sampler2D t; uniform float px, L; void main() { vec4 c = texture2D(t, uvv); float s = 0.0; for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 24.0) * 14.0; s += texture2D(t, uvv + vec2(cos(a), sin(a)) * r * px).x; } float cav = clamp(0.5 + (c.x - s / 24.0) * 2.2, 0.0, 1.0); float r = 0.5 + (c.z - 0.5) * -0.35 + (0.5 - cav) * 0.4; gl_FragColor = vec4(c.z, cav, clamp(r, 0.0, 1.0), c.w); }`;

export const surfU = { tSn: { value: null }, tSa: { value: null } };
export function buildSurfaces(r, size = 1024, aniso = 8) {
  const N = TILE.length, tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mk = (f, u) => { const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 uvv; void main() { uvv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return s; };
  const cam = new THREE.Camera(), h = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const arr = () => { const t = new THREE.WebGLArrayRenderTarget(size, size, N, { depthBuffer: false }); Object.assign(t.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: Math.min(aniso, r.capabilities.getMaxAnisotropy()), generateMipmaps: false }); return t; };
  const A = arr(), B = arr(), uR = { L: { value: 0 }, px: { value: 1 / size } }, uN = { t: { value: h.texture }, px: { value: 1 / size }, k: { value: 1 } }, uA = { t: { value: h.texture }, px: { value: 1 / size }, L: { value: 0 } }, sR = mk(RELIEF, uR), sN = mk(PACK_N, uN), sA = mk(PACK_A, uA), old = r.getRenderTarget();
  for (let i = 0; i < N; i++) { uR.L.value = uA.L.value = i; uN.k.value = DEPTH[i] / TILE[i] * size * 0.5; r.setRenderTarget(h); r.render(sR, cam); if (i === N - 1) { A.texture.generateMipmaps = B.texture.generateMipmaps = true; } r.setRenderTarget(B, i); r.render(sN, cam); r.setRenderTarget(A, i); r.render(sA, cam); }
  r.setRenderTarget(old); h.dispose(); surfU.tSn.value = B.texture; surfU.tSa.value = A.texture;
}
export const SURF_GLSL = `
precision highp sampler2DArray;
uniform sampler2DArray tSn, tSa;
const float TILE[10] = float[10](${TILE.map((v) => v.toFixed(3)).join(', ')});
struct Surf { vec4 a; vec3 dn; float h; float wear; };
// box-projected sample; gradients are passed so the branches stay legal
Surf surf(int l, vec3 P, vec3 N, float sc, vec3 dx, vec3 dy) {
  vec3 w = one(pow(abs(N), vec3(7.0)), 17.0); float k = sc / TILE[l]; P *= k; dx *= k; dy *= k; float lf = float(l); Surf s; s.a = vec4(0.0); s.dn = vec3(0.0); s.h = 0.0; s.wear = 0.0;
  if (w.x > 0.03) { vec4 a = textureGrad(tSa, vec3(P.zy, lf), dx.zy, dy.zy), n = textureGrad(tSn, vec3(P.zy, lf), dx.zy, dy.zy); s.a += a * w.x; vec2 t = n.xy * 2.0 - 1.0; s.dn += vec3(0.0, t.y, t.x) * w.x; s.h += n.z * w.x; s.wear += n.w * w.x; }
  if (w.y > 0.03) { vec4 a = textureGrad(tSa, vec3(P.xz, lf), dx.xz, dy.xz), n = textureGrad(tSn, vec3(P.xz, lf), dx.xz, dy.xz); s.a += a * w.y; vec2 t = n.xy * 2.0 - 1.0; s.dn += vec3(t.x, 0.0, t.y) * w.y; s.h += n.z * w.y; s.wear += n.w * w.y; }
  if (w.z > 0.03) { vec4 a = textureGrad(tSa, vec3(P.xy, lf), dx.xy, dy.xy), n = textureGrad(tSn, vec3(P.xy, lf), dx.xy, dy.xy); s.a += a * w.z; vec2 t = n.xy * 2.0 - 1.0; s.dn += vec3(t.x, t.y, 0.0) * w.z; s.h += n.z * w.z; s.wear += n.w * w.z; }
  return s;
}
`;
