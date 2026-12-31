// Set materials: one surface shader for everything built with Geo, plus open grating, chain-link
// mesh and printed signs. Wear, damp, rust and dust come from world-space noise.
import * as THREE from 'three';
import { patchLamps } from '../render/lamps.js';

const FRAG_HEAD = `#include <common>
precision highp sampler3D;
varying vec3 vCol; varying vec4 vSurf; varying vec3 vWN;
uniform sampler3D tNoise; uniform float uLampGain;
float gR, gM, gB; vec3 gE;
vec4 nz(vec3 p) { return texture(tNoise, p); }
vec3 bumpW(vec3 sp, vec3 n, float h, float fd) {
  vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  vec3 r = abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); float l = dot(r, r); return l > 1e-24 && l < 1e24 ? r * inversesqrt(l) : n;
}`;

export function setMaterial(noise) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const u = { tNoise: { value: noise }, uLampGain: { value: 1 } };
  m.userData.u = u;
  m.customProgramCacheKey = () => 'set';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec4 aSurf; varying vec3 vCol; varying vec4 vSurf; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vSurf = aSurf; vWN = mat3(modelMatrix) * normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <color_fragment>', `
{
  vec3 P = vWPl; vec3 N = normalize(vWN); float k = vSurf.z, wear = vSurf.w;
  vec3 alb = vCol; gR = vSurf.x; gM = vSurf.y; gB = 0.0; gE = vec3(0.0);
  float d = length(cameraPosition - P), near = 1.0 - smoothstep(6.0, 22.0, d);
  vec4 a = nz(P * 0.11), b = nz(P * 0.47 + 0.3), c = nz(P * 2.3 + 0.7);
  if (k > 3.5 && k < 4.5) { gE = vCol * wear * uLampGain; alb = vec3(0.02); }
  else {
    float up = clamp(N.y, 0.0, 1.0), side = 1.0 - abs(N.y);
    vec4 st = nz(vec3(P.x * 0.9, P.y * 0.045, P.z * 0.9));                   // vertical run-off streaks
    float streak = smoothstep(0.50, 0.74, st.g) * side;
    if (k < 0.5 || k > 4.5) {
      bool rock = k > 4.5;
      alb *= 0.62 + 0.72 * a.r; alb *= 0.82 + 0.36 * c.g;
      float damp = smoothstep(0.48, 0.70, a.g * 0.6 + st.g * 0.45);
      alb = mix(alb, alb * vec3(0.40, 0.40, 0.38), damp * wear);
      gR = mix(gR, 0.30, damp * wear * 0.85);
      alb = mix(alb, vec3(0.17, 0.085, 0.036), streak * smoothstep(0.5, 0.75, b.g) * wear * 0.55); // iron stain
      alb = mix(alb, vec3(0.30, 0.29, 0.26), smoothstep(0.66, 0.80, b.r) * side * 0.35 * wear);      // lime bloom
      gB = (c.r - 0.5) * 0.012 * near + (rock ? (b.r * 0.10 + b.b * 0.045 + a.r * 0.20 + c.b * 0.008 * near) : (c.b * 0.0045 * near + b.g * 0.004));
      if (!rock) { float jy = abs(fract(P.y / 1.05 + 0.13) - 0.5) * 1.05; float jl = 1.0 - smoothstep(0.004, 0.012, 0.525 - jy); alb *= 1.0 - 0.45 * jl * side * near; }
    } else if (k < 1.5) {
      alb *= 0.84 + 0.3 * b.r;
      vec4 e2 = nz(P * 5.1 + 0.2);
      float chip = smoothstep(0.665, 0.70, e2.r * 0.42 + c.r * 0.33 + b.g * 0.25 + wear * 0.085);
      float rust = smoothstep(0.52, 0.70, b.g * 0.5 + c.g * 0.3 + e2.g * 0.12 + wear * 0.08) * 0.6;
      alb = mix(alb, vec3(0.105, 0.042, 0.018) * (0.6 + c.g), max(chip, rust * streak));
      alb = mix(alb, alb * 0.45, smoothstep(0.55, 0.8, a.g) * wear * 0.6);
      gR = mix(gR, 0.85, max(chip, rust * 0.6)); gM *= 1.0 - chip; gB = -chip * 0.0014 * near + c.g * 0.0006 * near;
    } else if (k < 2.5) {
      float rust = smoothstep(0.55, 0.72, b.g * 0.6 + c.r * 0.4 + wear * 0.1);
      alb *= 0.75 + 0.45 * c.g; alb = mix(alb, vec3(0.10, 0.040, 0.016) * (0.5 + c.g), rust * wear * 1.3);
      gR = clamp(gR + (c.r - 0.5) * 0.35 + rust * 0.4, 0.1, 1.0); gM *= 1.0 - rust * 0.9; gB = c.g * 0.0009 * near;
    } else { alb *= 0.7 + 0.5 * b.r; gB = b.g * 0.012 + c.g * 0.002 * near; }
    alb = mix(alb, vec3(0.085, 0.075, 0.060), up * smoothstep(0.35, 0.8, b.r + 0.12) * 0.55 * wear);   // dust on ledges
  }
  diffuseColor.rgb = alb;
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, 0.06, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (gB != 0.0) normal = bumpW(-vViewPosition, normal, gB, faceDirection);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gE;');
    patchLamps(sh);
    // metals keep some body under the analytic lamps
    sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.indirectDiffuse += ld * material.diffuseColor', 'reflectedLight.indirectDiffuse += ld * mix(material.diffuseColor, diffuseColor.rgb * 0.55, metalnessFactor)');
  };
  return m;
}

// Open steel surfaces drawn as filtered coverage: near = real holes, far = the right average density.
export function openMaterial(noise, kind) {
  const m = new THREE.MeshStandardMaterial({ color: kind === 'grate' ? 0x6d7173 : 0x7d8284, roughness: 0.5, metalness: 0.55, transparent: true, side: THREE.DoubleSide, depthWrite: kind === 'grate' });
  m.customProgramCacheKey = () => 'open-' + kind;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tNoise = { value: noise };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = uv;');
    const pat = kind === 'grate'
      // bearing bars every 34 mm along the walkway, twisted cross rods every 100 mm
      ? `float cov(vec2 p) { vec2 w = fwidth(p) + 1e-5; vec2 per = vec2(0.034, 0.1), hw = vec2(0.0034, 0.0042);
           vec2 q = abs(fract(p / per + 0.5) - 0.5) * per; vec2 l = clamp((hw - q) / w + 0.5, 0.0, 1.0); vec2 av = 2.0 * hw / per; vec2 f = clamp(w / per * 1.6 - 0.35, 0.0, 1.0);
           l = mix(l, av, f); return 1.0 - (1.0 - l.x) * (1.0 - l.y); }`
      : `float cov(vec2 p) { vec2 r = vec2(p.x + p.y, p.x - p.y); vec2 w = fwidth(r) + 1e-5; float per = 0.078, hw = 0.0030;
           vec2 q = abs(fract(r / per + 0.5) - 0.5) * per; vec2 l = clamp((hw - q) / w + 0.5, 0.0, 1.0); vec2 f = clamp(w / per * 1.6 - 0.35, 0.0, 1.0);
           l = mix(l, vec2(2.0 * hw / per), f); return 1.0 - (1.0 - l.x) * (1.0 - l.y); }`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler3D;\nvarying vec2 vG; uniform sampler3D tNoise;\n${pat}`)
      .replace('#include <color_fragment>', `
vec4 nn = texture(tNoise, vWPl * 0.6);
float rust = smoothstep(0.50, 0.68, nn.g);
diffuseColor.rgb = mix(diffuseColor.rgb * (0.6 + nn.r * 0.6), vec3(0.085, 0.036, 0.016), rust * 0.75);
diffuseColor.a = cov(vG); if (diffuseColor.a < 0.02) discard;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.42, 0.9, rust);');
    patchLamps(sh);
    sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.indirectDiffuse += ld * material.diffuseColor', 'reflectedLight.indirectDiffuse += ld * diffuseColor.rgb');
  };
  return m;
}

export function signMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  m.customProgramCacheKey = () => 'sign';
  m.onBeforeCompile = (sh) => patchLamps(sh);
  return m;
}
