// The hall's own lighting. Hundreds of fixed lamps repeat along the tunnel axis, so instead of
// hundreds of light objects every surface (rock, steel, crowd, characters) evaluates the few nearest
// lamps of each row analytically. Rows: high-bay floods under the vault, sodium lamps on the walkway,
// lamps on the truck road. Broken lamps are chosen by hash; alarm turns the walkway lamps red.
import * as THREE from 'three';

const noKey = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); noKey.compareFunction = THREE.LessEqualCompare; noKey.needsUpdate = true; // stands in until the shadow atlas exists
export const lampU = {
  uTime: { value: 0 },
  uFloodI: { value: 1 }, uDeckI: { value: 1 }, uRoadI: { value: 1 }, uAlarm: { value: 0 }, uFill: { value: 1 },
  uDark: { value: new THREE.Vector3(66, 82, 0.05) }, // walkway stretch whose lamps are dead: z0, z1, remaining level
  uNear: { value: 1 }, // 0 while a staged close-up is on screen
  uSpotP: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 1)) },   // position, range
  uSpotD: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -1, 0, 0.98)) }, // direction, cos(outer)
  uSpotC: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) },
  uFireP: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uFireC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
  // fixtures with cast shadows (render/keylights.js)
  tKey: { value: noKey }, uKTex: { value: 1 / 1024 }, uKP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uKD: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -1, 0, 0)) }, uKC: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uKM: { value: Array.from({ length: 8 }, () => new THREE.Matrix4()) }, uKW: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) },   // uKW: a wall the lamp has in front of it (normal, distance): past it only what its map has seen is lit
 
  // baked light volumes: A = the hall, B = everything indoors (offices are stored behind the lower level)
  tGA0: { value: null }, tGA1: { value: null }, tGB0: { value: null }, tGB1: { value: null },
  uGA0: { value: new THREE.Vector3() }, uGA1: { value: new THREE.Vector3(1, 1, 1) }, uGB0: { value: new THREE.Vector3() }, uGB1: { value: new THREE.Vector3(1, 1, 1) }, uTone: { value: new THREE.Vector3(1, 1, 1) }, uStill: { value: 0 }, uGBz: { value: 0 }, uKN: { value: 6 }, uQuad: { value: 0 }, uFr: { value: 0 }, uOffice: { value: 1 }, uCorr: { value: 1 }, uBounce: { value: 0.5 },   // uBounce: how strongly a face is lit from the side it is looked at (post.js sets it from the exposure)
};
export const PIT = -9.5;
// Shaders are worked out for two by two points at a time, and a point may ask how a value differs from its neighbours'. Some
// machines answer each point for itself (1), some give all four the differences of one row and one column (2, 3). Found out
// once, at the start: it decides how the four may share their shadow samples (uQuad; 0: they do not)
export function quadTest(r) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const u = { k: { value: 0 } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float k; void main() { vec2 p = floor(gl_FragCoord.xy); if (k > 2.5) p.y = 1.0 - p.y; float a = (1.0 - p.x) * (1.0 - p.y), b = p.x * (1.0 - p.y), c = (1.0 - p.x) * p.y, v = p.x * p.y, dv = abs(dFdx(v)), ev = abs(dFdy(v)), da = abs(dFdx(a)), db = abs(dFdx(b)), dc = abs(dFdy(c)); gl_FragColor = k < 1.5 ? vec4(abs(dv - p.y) < 0.1 ? 1.0 : 0.0, abs(ev - p.x) < 0.1 ? 1.0 : 0.0, 1.0, 1.0) : vec4(da, db, dc, 1.0); }', depthTest: false, depthWrite: false, toneMapped: false });
  const q = new THREE.Mesh(g, m), s = new THREE.Scene(), c = new THREE.Camera(), t = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false }), o = r.getRenderTarget(), b = new Uint8Array(16); q.frustumCulled = false; s.add(q); lampU.uQuad.value = 0;
  for (let k = 1; k < 4 && !lampU.uQuad.value; k++) { u.k.value = k; r.setRenderTarget(t); r.render(s, c); r.readRenderTargetPixels(t, 0, 0, 2, 2, b); if (b.every((v) => v > 200)) lampU.uQuad.value = k; }
  r.setRenderTarget(o); t.dispose(); m.dispose(); g.dispose(); return lampU.uQuad.value;
}

export const LAMP_GLSL = /* glsl */ `
uniform float uTime, uFloodI, uDeckI, uRoadI, uAlarm, uFill;
uniform vec3 uDark;
uniform vec4 uSpotP[5]; uniform vec4 uSpotD[5]; uniform vec3 uSpotC[5]; uniform vec4 uFireP[8]; uniform vec3 uFireC[8];
precision highp sampler3D;
uniform sampler3D tGA0, tGA1, tGB0, tGB1; uniform vec3 uGA0, uGA1, uGB0, uGB1; uniform float uGBz, uOffice, uCorr; uniform vec3 uTone;
precision highp sampler2DShadow; uniform sampler2DShadow tKey; uniform float uKTex, uFr; uniform int uKN; uniform float uQuad; uniform vec4 uKP[8], uKD[8], uKC[8], uKW[8]; uniform mat4 uKM[8];
uniform float uBounce; float gAmb = 0.0; vec3 gDom = vec3(0.0), gTint = vec3(1.0);
#ifdef SSS
vec3 gSoftN; float gSoft = 0.0;
#endif
float keyAt(vec2 u, vec2 tile, float z) { return textureLod(tKey, vec3((clamp(u, vec2(uKTex), vec2(1.0 - uKTex)) + tile) * vec2(0.25, 0.5), z), 0.0); }
#ifdef KEYROT
vec3 gFace; float gWide;   // which way the surface really faces, without its relief; 1: the last shadow asked for was a soft one, made of scattered samples
#endif
float keyShadow(int i, vec3 P, vec3 N, float r, float nl) {
#ifdef KEYROT
  N = gFace;   // relief must not fray the edge of a shadow
#endif
  vec3 Pk = P + N * (0.010 + 0.010 * r * (1.0 - nl));
#ifdef SSS
  // the body that casts is coarse and its face does not move: on skin it must not draw blobs of itself. What is left are
  // the shadows of things a hand's breadth away, hat, chin, other people; the small ones come from the picture (post.js)
  Pk += (gSoftN * 0.016 + normalize(uKP[i].xyz - P) * 0.030) * gSoft;
#endif
#ifdef HAIRKK
  // hair lies on a coarse head that casts for it: without this it stands in its own shadow and turns black
  Pk += N * 0.008 + normalize(uKP[i].xyz - P) * 0.034;
#endif
  float away = step(dot(uKW[i].xyz, P), uKW[i].w); vec4 q = uKM[i] * vec4(Pk, 1.0); if (q.w <= 0.0) return away; vec3 nd = q.xyz / q.w; q.xyz = nd * 0.5 + 0.5; float e = max(abs(q.x - 0.5), abs(q.y - 0.5)); if (e > 0.492) return away;
  vec2 tile = vec2(float(i % 4), float(i / 4)); float s = 0.0;
#ifdef KEYROT
  // how the depth of this very surface changes across the map: every sample is compared with where the surface would be
  // there, so a wide filter does not darken a wall that the light only grazes
  vec2 g = vec2(0.0); { vec3 t1 = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(N, t1); vec4 a4 = uKM[i] * vec4(t1, 0.0), b4 = uKM[i] * vec4(t2, 0.0); vec3 da = a4.xyz - nd * a4.w, db = b4.xyz - nd * b4.w; float dt = da.x * db.y - da.y * db.x; if (abs(dt) > 1e-6) g = vec2(db.y * da.z - da.y * db.z, da.x * db.z - db.x * da.z) / dt; }
  float zv = 1.0 - q.z, lim = zv * 0.35;
  // the edge itself: a small smooth tent that lies still on the map, so there is nothing in it to flicker or to show a pattern
  { vec2 m = q.xy / uKTex, b = floor(m + 0.5), f = m + 0.5 - b, w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f, o0 = (b - 0.5 + (2.0 - f) / w0 - 1.0) * uKTex, o1 = (b - 0.5 + f / w1 + 1.0) * uKTex, d0 = o0 - q.xy, d1 = o1 - q.xy;
    s = (w0.x * w0.y * keyAt(o0, tile, q.z + clamp(dot(g, d0), -lim, lim)) + w1.x * w0.y * keyAt(vec2(o1.x, o0.y), tile, q.z + clamp(dot(g, vec2(d1.x, d0.y)), -lim, lim)) + w0.x * w1.y * keyAt(vec2(o0.x, o1.y), tile, q.z + clamp(dot(g, vec2(d0.x, d1.y)), -lim, lim)) + w1.x * w1.y * keyAt(o1, tile, q.z + clamp(dot(g, d1), -lim, lim))) / 16.0; }
  // what hangs well above the surface throws a soft edge. Four feelers say whether there is such a thing close by; only there is it worth asking more
  float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFr), f2 = 0.0, f1 = 0.0; vec2 c = vec2(cos(a), sin(a));
  for (int k = 0; k < 4; k++) { vec2 o = c * ((k & 1) == 0 ? 7.0 : 3.5) * uKTex; f2 += keyAt(q.xy + o, tile, 1.0 - (zv - clamp(dot(g, o), -lim, lim)) * 1.05); c = vec2(-c.y, c.x); }
  if (f2 < 3.99 && f2 + s > 0.01) {
    // how far above: four heights asked for, shifted a little from point to point, so that the edge widens without a step
    for (int k = 0; k < 4; k++) { vec2 o = c * ((k & 1) == 0 ? 7.0 : 3.5) * uKTex; float w = (float(k) + fract(a * 4.236)) * 0.25; f1 += keyAt(q.xy + o, tile, 1.0 - (zv - clamp(dot(g, o), -lim, lim)) * (1.05 + 0.45 * w * sqrt(w))); c = vec2(-c.y, c.x); }
    float rad = (1.3 + 6.7 * clamp((4.0 - f1) / (4.0 - f2), 0.0, 1.0)) * uKTex, nt = float(uKN + 3), jr = fract(a * 1.618); s = 0.0; gWide = 1.0;
    for (int k = 0; k < 12; k++) { if (k >= uKN + 3) break; float t = a + float(k) * 2.39996; vec2 o = vec2(cos(t), sin(t)) * sqrt((float(k) + jr) / nt) * rad; s += keyAt(q.xy + o, tile, q.z + clamp(dot(g, o), -lim, lim)); } s /= nt; }
#else
  s = keyAt(q.xy, tile, q.z);
#endif
  return mix(s, away, smoothstep(0.455, 0.492, e));
}
#ifdef SSS
// light that enters skin comes out again a little further on, red furthest
vec3 skinN(float nl, vec3 L) { vec3 w = vec3(0.145, 0.115, 0.100); return mix(vec3(max(nl, 0.0)), max((mix(vec3(nl), vec3(dot(gSoftN, L)), vec3(0.78, 0.48, 0.36)) + w) / (1.0 + w) / (1.0 + w * 0.5), 0.0), gSoft); }   /* red travels far and hides the grain, blue stays where it fell and shows it */
#endif
#ifdef HAIRKK
// a strand is a thin thread: one narrow pale highlight drawn towards the root, one wide one in the colour of the hair
// drawn towards the tip, and light that comes through it from behind
vec3 gHair, gT; float gKK = 0.5; vec2 gKN = vec2(70.0, 0.075);
vec3 strand(vec3 L, vec3 V, vec3 N) { vec3 H = normalize(L + V); float a = dot(normalize(gT - N * 0.10), H), b = dot(normalize(gT + N * 0.16), H); return vec3(pow(max(0.0, 1.0 - a * a), gKN.x) * gKN.y) + gHair * (pow(max(0.0, 1.0 - b * b), 11.0) * 1.6 * mix(0.5, 1.25, gKK) + pow(max(0.0, -dot(L, V)), 6.0) * 1.1); }
#endif
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
// one point-like lamp with a downward cone: returns irradiance colour and adds a GGX-ish highlight
void lampAdd(vec3 P, vec3 N, vec3 Vd, float rough, vec3 lp, vec3 col, float range, float cone, inout vec3 diff, inout vec3 spec) {
  vec3 d = lp - P; float r2 = dot(d, d); float r = sqrt(r2);
  if (cone > 1.0) return; float win = clamp(1.0 - r / range, 0.0, 1.0); win *= win;
  if (win <= 0.0) return;
  vec3 L = d / r;
  float dn = smoothstep(cone, cone + 0.35, L.y);
  float nl = max(dot(N, L), 0.0);
  float wrap = max((dot(N, L) + 0.25) / 1.25, 0.0);
  vec3 E = col * dn * win / (1.0 + r2 * 0.06);
  diff += E * mix(nl, wrap, 0.35);
  vec3 H = normalize(L + Vd);
  float a = max(rough * rough, 0.02), nh = max(dot(N, H), 0.0), a2 = a * a;
  float den = nh * nh * (a2 - 1.0) + 1.0;
  spec += E * nl * min(a2 / (3.1416 * den * den), 40.0) * 0.045 * (1.0 + 3.0 * pow(1.0 - max(dot(N, Vd), 0.0), 5.0));
}
// baked light: average (rgb) and dominant direction (length = how directional) per cell, two volumes
void giAt(vec3 P, vec3 N, out vec3 R0, out vec3 D) {
  vec4 g0, g1;
  if (P.z > 0.2) { vec3 u = (P + N * 0.55 - uGA0) * uGA1; g0 = texture(tGA0, u); g1 = texture(tGA1, u); g0.rgb *= sqrt(uTone); } else { vec3 u = (P + N * 0.30 - uGB0) * uGB1; g0 = texture(tGB0, u); g1 = texture(tGB1, u); }
  R0 = g0.rgb * g0.rgb * 24.0 * uFloodI; if (P.z < 0.2 && P.y < -0.6) { R0 = mix(R0, vec3(0.050, 0.050, 0.044), smoothstep(-0.6, -2.0, P.y)); g1 = vec4(0.5, 0.62, 0.5, 0.0); }
  D = g1.xyz * 2.0 - 1.0;
}
void hallLight(vec3 P, vec3 N, vec3 Vd, float rough, out vec3 diff, out vec3 spec) {
  diff = vec3(0.022, 0.023, 0.024); spec = vec3(0.0); vec3 R0, D; giAt(P, N, R0, D); gDom = D; gAmb = dot(R0, vec3(0.3, 0.6, 0.1)); gTint = R0;
#ifdef KEYROT
  { vec3 f = cross(dFdx(P), dFdy(P)); float l = dot(f, f); gFace = l > 1e-26 ? f * inversesqrt(l) : N; if (dot(gFace, Vd) < 0.0) gFace = -gFace; }
#endif
  float r = clamp(length(D), 0.0, 0.96); vec3 L = D / max(r, 1e-3); float q = max(0.5 + 0.5 * dot(L, N), 1e-4), p = 1.0 + 2.0 * r, a0 = (1.0 - r) / (1.0 + r);
  diff += R0 * (a0 + (1.0 - a0) * (p + 1.0) * pow(q, p));
#ifdef HAIRKK
  spec += R0 * (0.6 + 2.0 * r) * strand(L, Vd, N);
#else
  { vec3 H = normalize(L + Vd); float a = max(rough * rough, 0.03), nh = max(dot(N, H), 0.0), a2 = a * a, den = nh * nh * (a2 - 1.0) + 1.0; spec += R0 * 4.0 * r * max(dot(N, L), 0.0) * min(a2 / (3.1416 * den * den), 14.0) * 0.045 * (1.0 + 4.0 * pow(1.0 - max(dot(N, Vd), 0.0), 5.0)); spec += R0 * (1.0 - rough) * 0.05 * (1.0 + 5.0 * pow(1.0 - max(dot(N, Vd), 0.0), 5.0)); }
#endif
#if defined(SSS)
#define NLMIN -0.20 * gSoft
#elif defined(HAIRKK)
#define NLMIN -0.30
#else
#define NLMIN 0.0
#endif
  {
#ifdef KEYROT
    // all shadows first. Four neighbouring points have each scattered their samples differently: where the edge is soft they
    // share what they found, which is as good as four times the samples and leaves no dots
    float ks8[8], kw8[8];
    for (int i = 0; i < 8; i++) { ks8[i] = 1.0; kw8[i] = 0.0; if (uKC[i].w <= 0.0) continue; vec3 v = uKP[i].xyz - P; float rr = length(v); if (rr > uKP[i].w) continue; vec3 Lk = v / rr; float nl = dot(N, Lk); if (nl <= NLMIN) continue; float cn = clamp((-dot(Lk, uKD[i].xyz) - uKD[i].w) / 0.32, 0.0, 1.0), wn = 1.0 - rr / uKP[i].w; if (cn * cn * (3.0 - 2.0 * cn) * wn * wn / (1.0 + rr * rr * 0.045) * uKC[i].w * uKC[i].y < 0.002) continue; gWide = 0.0; ks8[i] = keyShadow(i, P, N, rr, max(nl, 0.0)); kw8[i] = gWide; }
    if (uQuad > 0.5) { vec2 o = mod(floor(gl_FragCoord.xy), 2.0), h = o - 0.5; vec4 a = vec4(ks8[0], ks8[1], ks8[2], ks8[3]), b = vec4(ks8[4], ks8[5], ks8[6], ks8[7]);
      if (uQuad < 1.5) { a -= h.x * dFdx(a); b -= h.x * dFdx(b); a -= h.y * dFdy(a); b -= h.y * dFdy(b); }
      else { if (uQuad > 2.5) o.y = 1.0 - o.y; float m0 = (1.0 - o.x) * (1.0 - o.y), m1 = o.x * (1.0 - o.y), m2 = (1.0 - o.x) * o.y, own = o.x * o.y * 0.25; a = mix((abs(dFdx(a * m0)) + abs(dFdx(a * m1)) + abs(dFdy(a * m2))) / 3.0, a, own); b = mix((abs(dFdx(b * m0)) + abs(dFdx(b * m1)) + abs(dFdy(b * m2))) / 3.0, b, own); }
      for (int i = 0; i < 8; i++) ks8[i] = mix(ks8[i], i < 4 ? a[i & 3] : b[i & 3], kw8[i]); }
#endif
    for (int i = 0; i < 8; i++) { // the fixtures themselves, each with its shadow
      if (uKC[i].w <= 0.0) continue; vec3 v = uKP[i].xyz - P; float rr = length(v); if (rr > uKP[i].w) continue; vec3 Lk = v / rr; float nl = dot(N, Lk), cn = clamp((-dot(Lk, uKD[i].xyz) - uKD[i].w) / 0.32, 0.0, 1.0); cn = cn * cn * (3.0 - 2.0 * cn); float wn = 1.0 - rr / uKP[i].w; float I = cn * wn * wn / (1.0 + rr * rr * 0.045) * uKC[i].w; gAmb += dot(uKC[i].rgb, vec3(0.3, 0.6, 0.1)) * I * 0.12; gTint += uKC[i].rgb * I * 0.12;
#ifdef SSS
      // what the lamp throws on chest, table and floor comes back to a face from the other side
      diff += uKC[i].rgb * vec3(1.0, 0.94, 0.86) * I * gSoft * 0.065 * (0.55 - 0.45 * dot(gSoftN, Lk));
#endif
      if (nl <= NLMIN) continue; if (I * uKC[i].y < 0.002) continue;
#ifdef KEYROT
      float ks = ks8[i];
#else
      float ks = keyShadow(i, P, N, rr, max(nl, 0.0));
#endif
      vec3 E = uKC[i].rgb * I * ks * max(nl, 0.0);
#ifdef SSS
      diff += uKC[i].rgb * I * skinN(nl, Lk) * mix(vec3(ks), pow(vec3(ks), vec3(0.95, 1.0, 1.02)), gSoft); if (nl <= 0.0) continue;
#elif defined(HAIRKK)
      { float tl = dot(gT, Lk); vec3 Ik = uKC[i].rgb * I * ks; diff += Ik * clamp((nl + 0.30) / 1.30, 0.0, 1.0) * sqrt(max(0.0, 1.0 - tl * tl)) * 0.85; spec += Ik * smoothstep(-0.25, 0.35, nl) * strand(Lk, Vd, N); } continue;
#else
      diff += E;
#endif

      vec3 Hk = normalize(Lk + Vd); float ak = max(rough * rough, 0.02), nh = max(dot(N, Hk), 0.0), a2 = ak * ak, dk = nh * nh * (a2 - 1.0) + 1.0;
#ifdef SSS
      { float b1 = max(rough * rough * 0.45, 0.02), b2 = b1 * b1, db = nh * nh * (b2 - 1.0) + 1.0; spec += E * gSoft * 0.0015 * min(b2 / (3.1416 * db * db), 30.0); } /* the thin film of grease on top of the skin */
#endif
      spec += E * min(a2 / (3.1416 * dk * dk), 30.0) * 0.05 * (1.0 + 5.0 * pow(1.0 - max(dot(Hk, Vd), 0.0), 5.0));
    }
    for (int i = 0; i < SPOTS; i++) { // searchlights (index 4 is the player's lamp, used only by surfaces without real light objects)
      if (uSpotC[i].x + uSpotC[i].y <= 0.0) continue; vec3 d = uSpotP[i].xyz - P; float rr = length(d); vec3 Ls = d / rr; float c = dot(-Ls, uSpotD[i].xyz), k = smoothstep(uSpotD[i].w, mix(uSpotD[i].w, 1.0, 0.55), c), w = clamp(1.0 - rr / uSpotP[i].w, 0.0, 1.0);
      diff += uSpotC[i] * k * w * max(dot(N, Ls) * 0.85 + 0.15, 0.0) / (1.0 + rr * rr * 0.004);
    }
    // muzzle flashes and fire: up to eight momentary lights
    for (int i = 0; i < 8; i++) { if (uFireC[i].x <= 0.0) continue; vec3 v = uFireP[i].xyz - P; float rr = length(v), w = clamp(1.0 - rr / uFireP[i].w, 0.0, 1.0); diff += uFireC[i] * w * w * max(dot(N, v / rr) * 0.75 + 0.25, 0.0) / (1.0 + rr * rr * 0.05); }
  }
}
`;

// Inject the hall lighting into a built-in lit material. Needs world position and normal. thin: for wires a few millimetres
// wide, on which nobody can see whether the edge of a shadow is soft: one look into the shadow map a lamp
export function patchLamps(sh, o = {}) {
  const spots = '#ifndef SPOTS\n#define SPOTS 4\n#endif\n' + (o.thin ? '' : '#define KEYROT\n') + (o.sss ? '#define SSS\n' : '') + (o.hair ? '#define HAIRKK\n' : '');
  Object.assign(sh.uniforms, lampU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPl;')
    .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wl = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wl = instanceMatrix * wl;
#endif
vWPl = (modelMatrix * wl).xyz; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPl;\nuniform float uNear;\n' + spots + LAMP_GLSL)
    // anything the camera brushes against dissolves instead of filling the frame
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${o.fade ? `{ float nd = length(vWPl - cameraPosition); if (uNear > 0.5 && nd < 0.42 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFr) > smoothstep(0.17, 0.42, nd)) discard; }` : ''}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  vec3 wN = (vec4(normal, 0.0) * viewMatrix).xyz; float nl2 = dot(wN, wN); wN = nl2 > 1e-12 ? wN * inversesqrt(nl2) : vec3(0.0, 1.0, 0.0);
  vec3 wV = normalize(cameraPosition - vWPl);
  ${o.sss ? 'gSoft = clamp(gSSS, 0.0, 1.0); gSoftN = normalize((vec4(normalize(vNormal) * faceDirection, 0.0) * viewMatrix).xyz);' : ''}
  ${o.hair ? 'gHair = diffuseColor.rgb;' : ''}
  vec3 ld, ls; hallLight(vWPl, wN, wV, roughnessFactor, ld, ls);
  float aoL = ${o.ao || '1.0'};
  ${o.sss || o.hair ? `{ // a face is never left to one lamp: the light in the room comes back to it from walls, floor and clothes on the side one
    // stands on, a little above the eyes and from the side the strongest lamp is on. Only as much as there is light around
    vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), wV) + vec3(1e-4, 0.0, 0.0)), Lf = normalize(wV * 0.72 + rt * clamp(dot(gDom, rt) * 3.0, -1.0, 1.0) * 0.60 + vec3(0.0, 0.40, 0.0)); float nf = dot(wN, Lf);
    vec3 E = mix(vec3(1.0), gTint / max(dot(gTint, vec3(0.3, 0.6, 0.1)), 1e-4), 0.55) * uBounce * gAmb / (gAmb + 0.035);
    ${o.sss ? `{ vec3 rf = reflect(-wV, wN), e0, e1; giAt(vWPl + rf * 1.1, wN, e0, e1); float fv = 1.0 - max(dot(wN, wV), 0.0), f2 = fv * fv; ls += e0 * (0.035 + 0.55 * f2 * f2 * fv) * (1.15 - roughnessFactor) * (1.0 - 0.7 * gFuzz); }   /* the room itself, as an oily forehead, a wet eye or a helmet shows it: as bright as the light is a good step away in the direction it is thrown to. Hardly there from the front, strong along the edge */
    float m = max(gSoft, min(1.0, gEye * 2.0)); ld += E * m * skinN(nf, Lf); float a = max(roughnessFactor * roughnessFactor, 0.10), nh = max(dot(wN, normalize(Lf + wV)), 0.0), a2 = a * a, dn = nh * nh * (a2 - 1.0) + 1.0; ls += E * m * max(nf, 0.0) * min(a2 / (3.1416 * dn * dn), 6.0) * 0.045; if (gFuzz > 0.0) { float rm = 1.0 - max(dot(wN, wV), 0.0); rm *= rm; ld *= 1.0 + 0.85 * gFuzz * rm * rm; }   /* cloth is full of loose fibres that catch the light where one looks along it */ ls += E * gEye * 2.2 * smoothstep(0.962, 0.985, dot(reflect(-wV, wN), Lf));   /* the spark in the eye */`
    : `ld += E * clamp((nf + 0.4) / 1.4, 0.0, 1.0) * 0.8; ls += E * 0.55 * smoothstep(-0.2, 0.4, nf) * strand(Lf, wV, wN);`} }` : ''}
  ${o.fill ? `{ vec3 R0, D; giAt(vWPl, wV, R0, D); ld += (vec3(0.060) + mix(R0, vec3(dot(R0, vec3(0.3, 0.5, 0.2))), 0.5) * 0.85) * (0.35 + 0.65 * max(dot(wN, wV), 0.0)) * ${o.fill.toFixed(2)}; }` : ''}   // what comes back from the walls on the side you look from, too fine for the baked light
  reflectedLight.indirectDiffuse += ld * material.diffuseColor * aoL * ${(o.gain ?? 1).toFixed(2)};
  ${o.sss ? 'ls *= mix(1.0, 0.54, gSoft);' : ''}
  reflectedLight.indirectSpecular += ls * aoL * ${(o.shine ?? 1).toFixed(2)};
}`);
}
