// The hall's own lighting. Hundreds of fixed lamps repeat along the tunnel axis, so instead of
// hundreds of light objects every surface (rock, steel, crowd, characters) evaluates the few nearest
// lamps of each row analytically. Rows: high-bay floods under the vault, sodium lamps on the walkway,
// lamps on the truck road. Broken lamps are chosen by hash; alarm turns the walkway lamps red.
import * as THREE from 'three';

export const lampU = {
  uTime: { value: 0 },
  uFloodI: { value: 1 }, uDeckI: { value: 1 }, uRoadI: { value: 1 }, uAlarm: { value: 0 }, uFill: { value: 1 },
  uDark: { value: new THREE.Vector3(66, 82, 0.05) }, // walkway stretch whose lamps are dead: z0, z1, remaining level
  uNear: { value: 1 }, // 0 while a staged close-up is on screen
  uSpotP: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 1)) },   // position, range
  uSpotD: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -1, 0, 0.98)) }, // direction, cos(outer)
  uSpotC: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) },
};
export const PIT = -9.5;

export const LAMP_GLSL = /* glsl */ `
uniform float uTime, uFloodI, uDeckI, uRoadI, uAlarm, uFill;
uniform vec3 uDark;
uniform vec4 uSpotP[5]; uniform vec4 uSpotD[5]; uniform vec3 uSpotC[5];
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
// one point-like lamp with a downward cone: returns irradiance colour and adds a GGX-ish highlight
void lampAdd(vec3 P, vec3 N, vec3 Vd, float rough, vec3 lp, vec3 col, float range, float cone, inout vec3 diff, inout vec3 spec) {
  vec3 d = lp - P; float r2 = dot(d, d); float r = sqrt(r2);
  float win = clamp(1.0 - r / range, 0.0, 1.0); win *= win;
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
float lampOn(float i, float dead) {
  float h = hash1(i);
  if (h < dead) return 0.0;
  if (h > 0.93) return 0.35 + 0.65 * step(0.45, fract(sin(floor(uTime * 11.0) * 12.99 + i) * 43758.5)); // failing tube
  return 1.0;
}
void hallLight(vec3 P, vec3 N, vec3 Vd, float rough, out vec3 diff, out vec3 spec) {
  diff = vec3(0.0); spec = vec3(0.0);
  if (P.z > 1.0) {
    // vault floods, two rows, every 24 m
    float fi = floor(P.z / 24.0);
    for (int k = 0; k < 2; k++) {
      float i = fi + float(k) + (fract(P.z / 24.0) < 0.5 ? -0.5 : 0.5) - 0.5; i = floor(i + 0.5);
      if (i < 0.0) continue;
      float z = i * 24.0 + 12.0;
      vec3 c = vec3(0.74, 0.96, 1.0) * 19.0 * uFloodI;
      lampAdd(P, N, Vd, rough, vec3(-6.2, 10.6, z), c * lampOn(i * 2.0 + 1.0, 0.16), 34.0, 0.18, diff, spec);
      lampAdd(P, N, Vd, rough, vec3(6.2, 10.6, z), c * lampOn(i * 2.0 + 2.0, 0.16), 34.0, 0.18, diff, spec);
    }
    // sodium lamps along the walkway, every 9 m, on alternating posts
    float di = floor(P.z / 9.0);
    for (int k = -1; k <= 1; k++) {
      float i = di + float(k);
      if (i < 0.0) continue;
      float z = i * 9.0 + 4.5, sx = mod(i, 2.0) < 0.5 ? -1.17 : 1.17;
      float on = (z > uDark.x && z < uDark.y) ? uDark.z : 1.0;
      float al = uAlarm * (0.35 + 0.65 * max(0.0, sin(uTime * 5.5 - z * 0.12)));
      vec3 c = mix(vec3(1.0, 0.50, 0.16) * 8.2 * on, vec3(1.0, 0.05, 0.03) * 11.0 * al, uAlarm) * uDeckI;
      lampAdd(P, N, Vd, rough, vec3(sx, 2.55, z), c, 13.0, -0.25, diff, spec);
    }
    // truck road under the left wall
    float ri = floor(P.z / 14.0);
    for (int k = 0; k < 2; k++) {
      float i = floor(ri + float(k) + (fract(P.z / 14.0) < 0.5 ? -1.0 : 0.0) + 0.5);
      if (i < 0.0) continue;
      lampAdd(P, N, Vd, rough, vec3(10.4, -1.2, i * 14.0 + 7.0), vec3(1.0, 0.72, 0.42) * 12.0 * uRoadI, 15.0, -0.3, diff, spec);
      // work lights slung under the road edge and the gallery, raking across the heads
      lampAdd(P, N, Vd, rough, vec3(6.0, -4.75, i * 14.0 + 7.0), vec3(1.0, 0.80, 0.46) * 23.0 * uRoadI * lampOn(i + 31.0, 0.12), 17.0, -0.2, diff, spec);
      lampAdd(P, N, Vd, rough, vec3(-8.5, -3.1, i * 14.0 + 7.0), vec3(0.62, 0.96, 0.88) * 21.0 * uRoadI * lampOn(i + 67.0, 0.12), 17.0, -0.2, diff, spec);
    }
    // bounce: cold from above, warm from the sodium, dying toward the pit floor
    float h = clamp((P.y + 9.5) / 21.0, 0.0, 1.0);
    vec3 amb = mix(vec3(0.030, 0.036, 0.034), vec3(0.064, 0.082, 0.092), h) * (0.75 + 0.25 * N.y);
    // searchlights (index 4 is the player's lamp, used only by surfaces without real light objects)
    for (int i = 0; i < SPOTS; i++) {
      if (uSpotC[i].x + uSpotC[i].y <= 0.0) continue;
      vec3 d = uSpotP[i].xyz - P; float r = length(d); vec3 L = d / r;
      float c = dot(-L, uSpotD[i].xyz), k = smoothstep(uSpotD[i].w, mix(uSpotD[i].w, 1.0, 0.55), c);
      float w = clamp(1.0 - r / uSpotP[i].w, 0.0, 1.0);
      diff += uSpotC[i] * k * w * max(dot(N, L) * 0.85 + 0.15, 0.0) / (1.0 + r * r * 0.004);
    }
    diff += (amb * uFloodI + vec3(0.05, 0.004, 0.003) * uAlarm) * uFill;
  } else {
    // entry corridor: caged tubes every 5 m
    float i = floor(P.z / 5.0);
    for (int k = -1; k <= 1; k++) {
      float j = i + float(k); float z = j * 5.0 + 2.5;
      if (z > 0.0) continue;
      vec3 c = mix(vec3(0.86, 1.0, 0.94) * 5.6 * (j == -2.0 ? lampOn(999.0, 0.0) * (0.55 + 0.45 * step(0.2, fract(uTime * 1.7))) : 1.0), vec3(1.0, 0.05, 0.03) * 5.0 * (0.3 + 0.7 * max(0.0, sin(uTime * 5.5))), uAlarm);
      lampAdd(P, N, Vd, rough, vec3(0.0, 2.92, z), c, 8.5, -0.2, diff, spec);
    }
    diff += vec3(0.052, 0.062, 0.058) * (0.8 + 0.2 * N.y) + vec3(0.16, 0.19, 0.17) * max(0.0, -N.y);
  }
}
`;

// Inject the hall lighting into a built-in lit material. Needs world position and normal.
export function patchLamps(sh, o = {}) {
  const spots = '#ifndef SPOTS\n#define SPOTS 4\n#endif\n';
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
{ float nd = length(vWPl - cameraPosition); if (uNear > 0.5 && nd < 0.62 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.24, 0.62, nd)) discard; }`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  vec3 wN = (vec4(normal, 0.0) * viewMatrix).xyz; float nl2 = dot(wN, wN); wN = nl2 > 1e-12 ? wN * inversesqrt(nl2) : vec3(0.0, 1.0, 0.0);
  vec3 wV = normalize(cameraPosition - vWPl);
  vec3 ld, ls; hallLight(vWPl, wN, wV, roughnessFactor, ld, ls);
  float aoL = ${o.ao || '1.0'};
  reflectedLight.indirectDiffuse += ld * material.diffuseColor * aoL * ${(o.gain ?? 1).toFixed(2)};
  reflectedLight.indirectSpecular += ls * aoL;
}`);
}
