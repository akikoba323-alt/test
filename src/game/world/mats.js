// Set materials: one surface shader for everything built with Geo, plus open grating, chain-link
// mesh and printed signs. Relief, wear and roughness come from the surface library (render/surf.js);
// where a thing is worn, wet, rusted or dusty is decided in world space.
import * as THREE from 'three';
import { patchLamps } from '../render/lamps.js';
import { surfU, SURF_GLSL } from '../render/surf.js';

const HEAD = `#include <common>
precision highp sampler3D;
varying vec3 vCol; varying vec4 vSurf; varying vec3 vWN;
uniform sampler3D tNoise;
${SURF_GLSL}
float gR, gM; vec3 gE, gN;
vec4 nz(vec3 p) { return texture(tNoise, p); }`;

export function setMaterial(noise) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, envMapIntensity: 1 });
  const u = { tNoise: { value: noise }, uLampGain: { value: 1 }, ...surfU }; m.userData.u = u; m.customProgramCacheKey = () => 'set2';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec4 aSurf; varying vec3 vCol; varying vec4 vSurf; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vSurf = aSurf; vWN = mat3(modelMatrix) * normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', HEAD + '\nuniform float uLampGain;').replace('#include <color_fragment>', `
{
  vec3 P = vWPl, N = normalize(vWN), dx = dFdx(P), dy = dFdy(P); int k = int(vSurf.z + 0.5); float wear = vSurf.w, bend = min(1.0, length(fwidth(N)) / max(length(dx) + length(dy), 1e-5) * 0.012);
  vec3 alb = vCol; gR = vSurf.x; gM = vSurf.y; gE = vec3(0.0); gN = N;
  if (k == 4) { gE = vCol * wear * uLampGain; alb = vec3(0.02); }
  else if (k == 10) { vec4 a = nz(P * 1.7); gR = clamp(gR + (a.g - 0.5) * 0.25 * wear, 0.04, 1.0); alb *= 0.9 + 0.2 * a.r; }
  else {
    float up = clamp(N.y, 0.0, 1.0), side = 1.0 - abs(N.y), dist = length(cameraPosition - P);
    vec4 a = nz(P * 0.055), b = nz(P * 0.31 + 0.3), st = nz(vec3(P.x * 0.55, P.y * 0.03, P.z * 0.55) + 0.17);
    int l = k == 0 ? 2 : k == 1 ? 3 : k == 2 ? 4 : k == 3 ? 7 : k == 5 ? 0 : k == 6 ? 5 : k == 7 ? 6 : k == 8 ? 8 : k == 9 ? 9 : 1;
    Surf s = surf(l, P, N, 1.0, dx, dy); float tone = s.a.x * 2.0, cav = s.a.y; vec3 dn = s.dn; float streak = smoothstep(0.52, 0.72, st.g) * side, damp = smoothstep(0.50, 0.68, a.g * 0.55 + st.g * 0.5);
    if (k == 5) { // rock: close-up relief from the same joints, seepage, mineral stains, lime
      if (dist < 26.0) { Surf s2 = surf(1, P, N, 0.9, dx, dy); dn += s2.dn * 0.75 * smoothstep(26.0, 12.0, dist); tone *= 0.80 + 0.40 * s2.a.x; cav = min(cav, 0.35 + s2.a.y); }
      alb *= tone * (0.55 + 0.9 * a.r); alb *= mix(0.32, 1.12, smoothstep(0.25, 0.65, cav)); alb = mix(alb, alb * vec3(1.35, 0.98, 0.66), smoothstep(0.5, 0.7, b.g) * 0.7); float wet = damp * wear; alb *= mix(1.0, 0.42, wet); gR = mix(0.88, 0.22, wet * smoothstep(0.3, 0.6, s.h)); alb = mix(alb, vec3(0.34, 0.32, 0.27), smoothstep(0.70, 0.80, st.g) * side * 0.55);
    } else if (k == 0 || k == 11) {
      alb *= tone * (0.70 + 0.6 * a.r) * mix(0.55, 1.06, smoothstep(0.25, 0.6, cav)); float wet = damp * wear; alb *= mix(1.0, 0.45, wet); gR = mix(clamp(0.74 + (s.a.z - 0.5) * 0.7, 0.4, 1.0), 0.20, wet * 0.8);
      alb = mix(alb, vec3(0.15, 0.066, 0.026), streak * smoothstep(0.48, 0.72, b.g) * wear * 0.62); alb = mix(alb, vec3(0.33, 0.32, 0.28), smoothstep(0.68, 0.8, st.b * 0.5 + b.r * 0.5) * side * 0.35 * wear); alb = mix(alb, vec3(0.030, 0.027, 0.022), smoothstep(0.30, 0.0, fract(P.y * 0.0)) * 0.0 + bend * 0.25);
    } else if (k == 1) { // paint over steel: chips gather on edges and in patches, rust bleeds down
      float chip = clamp(s.wear * smoothstep(0.42, 0.60, b.g * 0.6 + b.r * 0.4 + wear * 0.16) + bend * smoothstep(0.35, 0.6, nz(P * 3.1).r + wear * 0.12) * 1.2, 0.0, 1.0); vec3 rust = mix(vec3(0.10, 0.034, 0.012), vec3(0.19, 0.17, 0.155), smoothstep(0.55, 0.75, nz(P * 2.0).g) * 0.8);
      alb *= tone * (0.80 + 0.35 * b.r); alb = mix(alb, vec3(0.13, 0.055, 0.022), streak * smoothstep(0.45, 0.70, b.g) * wear * 0.75); alb = mix(alb, rust, chip); alb *= mix(1.0, 0.55, smoothstep(0.5, 0.75, a.g) * wear * 0.6) * mix(0.6, 1.03, smoothstep(0.2, 0.55, cav)); gR = clamp(gR + (s.a.z - 0.5) * 0.5 + chip * 0.3, 0.12, 1.0); gM *= 1.0 - chip * 0.6;
    } else if (k == 2) {
      float rs = clamp(s.wear * (0.35 + wear) * smoothstep(0.38, 0.62, b.g), 0.0, 1.0); alb *= 0.55 + 0.75 * s.a.x; alb = mix(alb, mix(vec3(0.075, 0.026, 0.010), vec3(0.19, 0.070, 0.022), s.a.w), rs); alb = mix(alb, vec3(0.42, 0.42, 0.41), bend * (1.0 - rs) * 0.4); gR = clamp(gR + (s.a.z - 0.5) * 0.55 + rs * 0.42, 0.14, 1.0); gM *= 1.0 - rs * 0.92;
    } else if (k == 3) { dn *= 1.0 - smoothstep(2.0, 9.0, dist); alb *= (0.65 + 0.7 * s.a.x) * (0.62 + 0.7 * b.r); alb = mix(alb, vec3(0.055, 0.046, 0.034), smoothstep(0.45, 0.7, b.g) * wear * 0.6); }
    else if (k == 6) { // floor: dirt in the traffic, oil, standing water where it sags
      alb *= tone * (0.65 + 0.7 * a.r); float oil = smoothstep(0.62, 0.74, b.g * 0.6 + a.b * 0.3), pud = smoothstep(0.55, 0.62, a.g * 0.65 + b.r * 0.35 - s.h * 0.16 + wear * 0.08) * up; alb *= mix(1.0, 0.42, oil); alb = mix(alb, alb * 0.42, pud); gR = mix(clamp(0.70 + (s.a.z - 0.5) * 0.7 - oil * 0.25, 0.25, 1.0), 0.045, pud); dn *= 1.0 - pud;
    } else if (k == 7) { alb *= mix(1.0, tone, 0.75) * (0.86 + 0.28 * a.r); alb = mix(alb, alb * vec3(0.55, 0.50, 0.42), streak * 0.55 * wear); alb *= mix(1.0, 0.60, smoothstep(0.35, 0.0, P.y) * side * wear); gR = clamp(gR + (s.a.z - 0.5) * 0.5, 0.2, 1.0); }
    else if (k == 8) { alb *= tone * (0.6 + 0.8 * a.r); gR = mix(0.75, 0.05, s.wear); alb *= mix(1.0, 0.4, s.wear); alb = mix(alb, vec3(0.040, 0.0055, 0.004), smoothstep(0.52, 0.66, b.g) * 0.65); dn *= 1.0 - s.wear; }
    else if (k == 13) { // sawn timber: grain, checks, boot-worn middle, salt trodden in
      vec4 gr = nz(P * vec3(0.55, 6.0, 9.0)), g2 = nz(P * vec3(1.7, 30.0, 41.0)); alb *= (0.50 + 0.95 * gr.r) * (0.72 + 0.55 * g2.r); float chk = smoothstep(0.66, 0.74, g2.g) * smoothstep(0.5, 0.65, gr.g); alb *= 1.0 - 0.7 * chk; dn += vec3(0.0, 0.0, (g2.r - 0.5) * 0.9 + (gr.r - 0.5) * 0.7); float tr = up * smoothstep(0.95, 0.25, abs(P.x)) * smoothstep(0.35, 0.62, b.r * 0.6 + gr.b * 0.4); alb = mix(alb, vec3(0.27, 0.255, 0.23), tr * 0.62); alb = mix(alb, vec3(0.035, 0.026, 0.02), smoothstep(0.60, 0.72, a.g) * 0.55); gR = 0.72 + (gr.g - 0.5) * 0.4; }
    else if (k == 12) { // rock salt: warped beds of white, grey and rust, cutter-drum scars, seeping brine, crystal facets
      float yy = P.y + (nz(vec3(P.x * 0.011, 0.3, P.z * 0.011)).r - 0.5) * 6.0 + (a.r - 0.5) * 1.1 + (b.r - 0.5) * 0.14, sd = mix(0.22, 1.0, side);
      float q1 = yy * 0.62 + 0.42 * sin(yy * 1.31) + 0.25 * sin(yy * 2.83 + 1.0), w1 = fwidth(yy) * 0.9, i1 = floor(q1), f1 = fract(q1), h1 = hash1(i1 + 3.0), h2 = hash1(i1 + 71.0), e1 = min(f1, 1.0 - f1), q2 = yy * 6.5, w2 = fwidth(q2), h3 = hash1(floor(q2) + 11.0), fd2 = 1.0 - smoothstep(0.25, 0.8, w2), fd1 = 1.0 - smoothstep(0.4, 1.1, w1);
      vec3 bed = alb * mix(0.48, 1.20, h1); bed = mix(bed, alb * vec3(0.24, 0.235, 0.24), step(h2, 0.24) * (0.7 + 0.3 * b.g)); bed = mix(bed, alb * vec3(0.90, 0.56, 0.35), step(0.78, h2) * (0.45 + 0.6 * a.g)); bed = mix(bed, alb * 0.85, smoothstep(0.35, 0.7, b.b) * 0.4); bed *= 1.0 + (h3 - 0.5) * 0.55 * fd2; alb = mix(alb * (0.80 + 0.25 * (1.0 - side)), bed, sd * fd1 * mix(1.0, 0.25, smoothstep(-0.35, -0.85, N.y)));
      float seam = (1.0 - smoothstep(0.012, 0.035 + w1, e1)) * fd1 * side; seam *= smoothstep(0.35, 0.65, b.r + (h2 - 0.5) * 0.4); alb *= 1.0 - 0.34 * seam; dn.y += (f1 < 0.5 ? -1.0 : 1.0) * seam * 0.55 + (h1 - 0.5) * 0.55 * side * fd1 + (h3 - 0.5) * 0.5 * side * fd2;
      float jn = abs(nz(vec3(P.x * 0.17, P.y * 0.022, P.z * 0.17) + 0.4).b - 0.5), jw = fwidth(jn); float crack = (1.0 - smoothstep(0.004, 0.011 + jw, jn)) * (1.0 - smoothstep(0.03, 0.10, jw)); crack *= smoothstep(0.52, 0.70, nz(P * 0.09 + 0.6).g); alb *= 1.0 - 0.45 * crack; dn.y -= crack * 0.2;
      float arc = length(vec2(mod(P.z + P.x + hash1(floor(P.y * 0.42)) * 3.0, 3.1) - 1.55, mod(P.y, 2.38) - 3.0)) * 15.0; float af = (1.0 - smoothstep(0.5, 1.6, fwidth(arc))) * side; dn.y += cos(arc) * 0.20 * af; alb *= 1.0 - 0.16 * af * smoothstep(0.3, 1.0, sin(arc));
      if (dist < 30.0) { Surf s2 = surf(1, P, N, 1.9, dx, dy), s3 = surf(0, P, N, 2.7, dx, dy); float nr = smoothstep(30.0, 6.0, dist); dn += (s2.dn * 0.55 + s3.dn * 0.6) * nr; alb *= mix(1.0, (0.55 + 0.9 * s2.a.x) * (0.5 + s3.a.x), nr * 0.8); cav = min(cav, 0.3 + s2.a.y); }
      float rf = smoothstep(-0.4, -0.8, N.y); alb *= mix(1.0, tone, 0.75 - rf * 0.3) * (0.74 + 0.5 * mix(b.r, 0.5, rf * 0.6)) * mix(0.40, 1.08, smoothstep(0.2, 0.6, cav)); float brine = smoothstep(0.60, 0.74, st.g) * side; alb *= mix(1.0, 0.45, brine); gR = mix(clamp(0.58 + (s.a.z - 0.5) * 0.7, 0.28, 1.0), 0.14, brine);
      vec3 fc = nz(P * 6.1).rgb - 0.5; dn += fc * 0.55 * smoothstep(7.0, 1.5, dist); float reach = (1.0 - smoothstep(-8.3, -6.6, P.y + (b.r - 0.5) * 1.6 + (st.g - 0.5) * 2.4)) * side * step(abs(P.x), 19.0); alb = mix(alb, mix(vec3(0.050, 0.034, 0.024), vec3(0.060, 0.012, 0.008), smoothstep(0.5, 0.66, b.b)), reach * 0.88); gR = mix(gR, 0.38, reach * 0.6); alb = mix(alb, vec3(0.13, 0.12, 0.105), up * wear * smoothstep(0.30, 0.62, b.g) * 0.75); }
    else if (k == 9) { float rs = smoothstep(0.50, 0.68, b.g * 0.7 + s.wear * 0.3) * wear; alb *= 0.55 + 0.8 * s.a.x; alb = mix(alb, vec3(0.40, 0.40, 0.39), s.a.w * 0.35 * (1.0 - rs)); alb = mix(alb, vec3(0.10, 0.038, 0.015), rs * (1.0 - s.a.w * 0.5)); gR = clamp(0.42 + rs * 0.45 - s.a.w * 0.12, 0.15, 1.0); gM = 0.75 * (1.0 - rs); }
    alb = mix(alb, vec3(0.105, 0.092, 0.072), up * smoothstep(0.42, 0.72, b.r + 0.1) * (k == 6 || k == 9 || k == 8 ? 0.12 : 0.55) * wear);
    gN = normalize(N + dn - N * dot(dn, N)); vec3 fn = fwidth(gN); gR = sqrt(clamp(gR * gR + min(0.20, dot(fn, fn) * 0.5), 0.0, 1.0)); // specular that would sparkle becomes roughness
  }
  diffuseColor.rgb = max(alb, vec3(0.0));
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vSurf.z < 3.5 || vSurf.z > 4.5) normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gE;');
    patchLamps(sh);
    // metals keep some body under the analytic lamps
    sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.indirectDiffuse += ld * material.diffuseColor', 'reflectedLight.indirectDiffuse += ld * mix(material.diffuseColor, diffuseColor.rgb * 0.5, metalnessFactor)').replace('reflectedLight.indirectSpecular += ls', 'reflectedLight.indirectSpecular += ls * mix(vec3(1.0), diffuseColor.rgb * 16.0, metalnessFactor)');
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
