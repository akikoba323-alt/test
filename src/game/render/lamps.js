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
  tKey: { value: noKey }, uKTex: { value: 1 / 1024 }, uKP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uKD: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -1, 0, 0)) }, uKC: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uKM: { value: Array.from({ length: 8 }, () => new THREE.Matrix4()) },
  // baked light volumes: A = the hall, B = everything indoors (offices are stored behind the lower level)
  tGA0: { value: null }, tGA1: { value: null }, tGB0: { value: null }, tGB1: { value: null },
  uGA0: { value: new THREE.Vector3() }, uGA1: { value: new THREE.Vector3(1, 1, 1) }, uGB0: { value: new THREE.Vector3() }, uGB1: { value: new THREE.Vector3(1, 1, 1) }, uGBz: { value: 0 }, uKN: { value: 6 }, uFr: { value: 0 }, uOffice: { value: 1 }, uCorr: { value: 1 },
};
export const PIT = -9.5;

export const LAMP_GLSL = /* glsl */ `
uniform float uTime, uFloodI, uDeckI, uRoadI, uAlarm, uFill;
uniform vec3 uDark;
uniform vec4 uSpotP[5]; uniform vec4 uSpotD[5]; uniform vec3 uSpotC[5]; uniform vec4 uFireP[8]; uniform vec3 uFireC[8];
precision highp sampler3D;
uniform sampler3D tGA0, tGA1, tGB0, tGB1; uniform vec3 uGA0, uGA1, uGB0, uGB1; uniform float uGBz, uOffice, uCorr;
precision highp sampler2DShadow; uniform sampler2DShadow tKey; uniform float uKTex, uFr; uniform int uKN; uniform vec4 uKP[8], uKD[8], uKC[8]; uniform mat4 uKM[8];
#ifdef SSS
vec3 gSoftN; float gSoft = 0.0;
#endif
float keyShadow(int i, vec3 P, vec3 N, float r, float nl) {
  vec3 Pk = P + N * (0.010 + 0.010 * r * (1.0 - nl));
#ifdef SSS
  // the body that casts is coarse and its face does not move: on skin it must not draw blobs of itself. What is left are
  // the shadows of things a hand's breadth away, hat, chin, other people; the small ones come from the picture (post.js)
  Pk += (gSoftN * 0.016 + normalize(uKP[i].xyz - P) * 0.030) * gSoft;
#endif
  vec4 q = uKM[i] * vec4(Pk, 1.0); if (q.w <= 0.0) return 1.0; q.xyz = q.xyz / q.w * 0.5 + 0.5; float e = max(abs(q.x - 0.5), abs(q.y - 0.5)); if (e > 0.492) return 1.0;
  vec2 tile = vec2(float(i % 4), float(i / 4)); float s = 0.0;
#ifdef KEYROT
  // what casts the shadow close by draws a hard edge, what hangs far away a soft one: ask again as if this point stood a good part nearer the lamp
  float zv = 1.0 - q.z, rad; { float n1 = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715))) + uFr * 1.7) * 6.2832; vec2 o = vec2(cos(n1), sin(n1)) * 4.5 * uKTex; float z1 = 1.0 - zv * 1.30, z2 = 1.0 - zv * 1.06; vec2 ua = clamp(q.xy + o, vec2(uKTex), vec2(1.0 - uKTex)), ub = clamp(q.xy - o, vec2(uKTex), vec2(1.0 - uKTex)); float f1 = texture(tKey, vec3((ua + tile) * vec2(0.25, 0.5), z1)) + texture(tKey, vec3((ub + tile) * vec2(0.25, 0.5), z1)), f2 = texture(tKey, vec3((ua + tile) * vec2(0.25, 0.5), z2)) + texture(tKey, vec3((ub + tile) * vec2(0.25, 0.5), z2)); rad = 1.5 + 1.6 * (2.0 - f2) * 0.5 + 5.0 * (2.0 - f1) * 0.5; }
  float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFr); for (int k = 0; k < 9; k++) { if (k >= uKN) break; float t = a + float(k) * 2.39996, d = sqrt((float(k) + 0.5) / float(uKN)) * rad * uKTex; vec2 u = clamp(q.xy + vec2(cos(t), sin(t)) * d, vec2(uKTex), vec2(1.0 - uKTex)); s += texture(tKey, vec3((u + tile) * vec2(0.25, 0.5), q.z)); } s /= float(uKN);
#else
  s = textureLod(tKey, vec3((clamp(q.xy, vec2(uKTex), vec2(1.0 - uKTex)) + tile) * vec2(0.25, 0.5), q.z), 0.0);
#endif
  return mix(s, 1.0, smoothstep(0.455, 0.492, e));
}
#ifdef SSS
// light that enters skin comes out again a little further on, red furthest
vec3 skinN(float nl, vec3 L) { vec3 w = vec3(0.145, 0.115, 0.100); return mix(vec3(max(nl, 0.0)), max((vec3(dot(gSoftN, L)) * 0.8 + nl * 0.2 + w) / (1.0 + w) / (1.0 + w * 0.5), 0.0), gSoft); }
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
  if (P.z > 0.2) { vec3 u = (P + N * 0.55 - uGA0) * uGA1; g0 = texture(tGA0, u); g1 = texture(tGA1, u); } else { vec3 u = (P + N * 0.30 - uGB0) * uGB1; g0 = texture(tGB0, u); g1 = texture(tGB1, u); }
  R0 = g0.rgb * g0.rgb * 24.0 * uFloodI; if (P.z < 0.2 && P.y < -0.6) { R0 = mix(R0, vec3(0.050, 0.050, 0.044), smoothstep(-0.6, -2.0, P.y)); g1 = vec4(0.5, 0.62, 0.5, 0.0); }
  D = g1.xyz * 2.0 - 1.0;
}
void hallLight(vec3 P, vec3 N, vec3 Vd, float rough, out vec3 diff, out vec3 spec) {
  diff = vec3(0.022, 0.023, 0.024); spec = vec3(0.0); vec3 R0, D; giAt(P, N, R0, D);
  float r = clamp(length(D), 0.0, 0.96); vec3 L = D / max(r, 1e-3); float q = max(0.5 + 0.5 * dot(L, N), 1e-4), p = 1.0 + 2.0 * r, a0 = (1.0 - r) / (1.0 + r);
  diff += R0 * (a0 + (1.0 - a0) * (p + 1.0) * pow(q, p));
#ifdef HAIRKK
  spec += R0 * (0.6 + 2.0 * r) * strand(L, Vd, N);
#else
  { vec3 H = normalize(L + Vd); float a = max(rough * rough, 0.03), nh = max(dot(N, H), 0.0), a2 = a * a, den = nh * nh * (a2 - 1.0) + 1.0; spec += R0 * 4.0 * r * max(dot(N, L), 0.0) * min(a2 / (3.1416 * den * den), 14.0) * 0.045 * (1.0 + 4.0 * pow(1.0 - max(dot(N, Vd), 0.0), 5.0)); spec += R0 * (1.0 - rough) * 0.05 * (1.0 + 5.0 * pow(1.0 - max(dot(N, Vd), 0.0), 5.0)); }
#endif
  {
    for (int i = 0; i < 8; i++) { // the fixtures themselves, each with its shadow
      if (uKC[i].w <= 0.0) continue; vec3 v = uKP[i].xyz - P; float rr = length(v); if (rr > uKP[i].w) continue; vec3 Lk = v / rr; float nl = dot(N, Lk), cn = clamp((-dot(Lk, uKD[i].xyz) - uKD[i].w) / 0.32, 0.0, 1.0); cn = cn * cn * (3.0 - 2.0 * cn); float wn = 1.0 - rr / uKP[i].w; float I = cn * wn * wn / (1.0 + rr * rr * 0.045) * uKC[i].w;
#ifdef SSS
      // what the lamp throws on chest, table and floor comes back to a face from the other side
      diff += uKC[i].rgb * vec3(1.0, 0.94, 0.86) * I * gSoft * 0.065 * (0.55 - 0.45 * dot(gSoftN, Lk)); if (nl <= -0.20 * gSoft) continue;
#elif defined(HAIRKK)
      if (nl <= -0.30) continue;
#else
      if (nl <= 0.0) continue;
#endif

      if (I * uKC[i].y < 0.002) continue; float ks = keyShadow(i, P, N, rr, max(nl, 0.0)); vec3 E = uKC[i].rgb * I * ks * max(nl, 0.0);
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

// Inject the hall lighting into a built-in lit material. Needs world position and normal.
export function patchLamps(sh, o = {}) {
  const spots = '#ifndef SPOTS\n#define SPOTS 4\n#endif\n#define KEYROT\n' + (o.sss ? '#define SSS\n' : '') + (o.hair ? '#define HAIRKK\n' : '');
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
  ${o.fill ? `{ vec3 R0, D; giAt(vWPl, wV, R0, D); ld += (vec3(0.060) + mix(R0, vec3(dot(R0, vec3(0.3, 0.5, 0.2))), 0.5) * 0.85) * (0.35 + 0.65 * max(dot(wN, wV), 0.0)) * ${o.fill.toFixed(2)}; }` : ''}   // what comes back from the walls on the side you look from, too fine for the baked light
  reflectedLight.indirectDiffuse += ld * material.diffuseColor * aoL * ${(o.gain ?? 1).toFixed(2)};
  ${o.sss ? 'ls *= mix(1.0, 0.66, gSoft);' : ''}
  reflectedLight.indirectSpecular += ls * aoL * ${(o.shine ?? 1).toFixed(2)};
}`);
}
