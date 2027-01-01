// Set materials: one surface shader for everything built with Geo, plus open grating, chain-link
// mesh and printed signs. Relief, wear and roughness come from the surface library (render/surf.js);
// where a thing is worn, wet, rusted or dusty is decided in world space.
import * as THREE from 'three';
import { patchLamps } from '../render/lamps.js';
import { surfU, SURF_GLSL } from '../render/surf.js';
import { scanU, SCAN_GLSL } from '../render/scan.js';

const HEAD = `#include <common>
precision highp sampler3D; precision highp sampler2DArray;
varying vec3 vCol; varying vec4 vSurf; varying vec3 vWN;
uniform sampler3D tNoise;
${SCAN_GLSL}
${SURF_GLSL}
float gR, gM; vec3 gE, gN;
vec4 nz(vec3 p) { return texture(tNoise, p); }`;

export function setMaterial(noise) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, envMapIntensity: 1 });
  const u = { tNoise: { value: noise }, uLampGain: { value: 1 }, ...surfU, ...scanU }; m.userData.u = u; m.customProgramCacheKey = () => 'set3';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\ninvariant gl_Position;\nattribute vec3 aCol; attribute vec4 aSurf; varying vec3 vCol; varying vec4 vSurf; varying vec3 vWN, vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vSurf = aSurf; vWN = normal; vOP = position;\n#ifdef USE_MORPHNORMALS\nvWN = objectNormal;\n#endif\n#ifdef USE_INSTANCING\nvWN = mat3(instanceMatrix) * normal; vOP = (instanceMatrix * vec4(position, 1.0)).xyz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', HEAD + '\nuniform float uLampGain; uniform mat4 modelMatrix; varying vec3 vOP;').replace('#include <color_fragment>', `
{
  vec3 P = vOP, N = normalize(vWN), dx = dFdx(P), dy = dFdy(P); int k = int(vSurf.z + 0.5); float wear = vSurf.w, bend = min(1.0, length(fwidth(N)) / max(length(dx) + length(dy), 1e-5) * 0.012);
  vec3 alb = vCol; gR = vSurf.x; gM = vSurf.y; gE = vec3(0.0); gN = N;
  if (k == 4) { gE = vCol * wear * uLampGain * (vWPl.z > 0.2 ? uTone : vec3(1.0)); alb = vec3(0.02); }
  else if (k == 10) { vec4 a = nz(P * 1.7); gR = clamp(gR + (a.g - 0.5) * 0.25 * wear, 0.04, 1.0); alb *= 0.9 + 0.2 * a.r; }
  else {
    float up = clamp(N.y, 0.0, 1.0), side = 1.0 - abs(N.y), dist = length(cameraPosition - vWPl);
    vec4 a = nz(P * 0.055), b = nz(P * 0.31 + 0.3), st = nz(vec3(P.x * 0.55, P.y * 0.03, P.z * 0.55) + 0.17);
    int l = k == 0 ? 2 : k == 1 ? 3 : k == 2 ? 4 : k == 3 ? 7 : k == 5 ? 0 : k == 6 ? 5 : k == 7 ? 6 : k == 8 ? 8 : k == 9 ? 9 : 1;
    Surf s; s.a = vec4(0.5); s.dn = vec3(0.0); s.h = 0.5; s.wear = 0.0; if (k < 12 && k != 3) s = surf(l, P, N, 1.0, dx, dy); float tone = s.a.x * 2.0, cav = s.a.y; vec3 dn = s.dn; float streak = smoothstep(0.52, 0.72, st.g) * side, damp = smoothstep(0.50, 0.68, a.g * 0.55 + st.g * 0.5);
    if (k == 5) { // rock: close-up relief from the same joints, seepage, mineral stains, lime
      if (dist < 26.0) { Surf s2 = surf(1, P, N, 0.9, dx, dy); dn += s2.dn * 0.75 * smoothstep(26.0, 12.0, dist); tone *= 0.80 + 0.40 * s2.a.x; cav = min(cav, 0.35 + s2.a.y); }
      alb *= tone * (0.55 + 0.9 * a.r); alb *= mix(0.32, 1.12, smoothstep(0.25, 0.65, cav)); alb = mix(alb, alb * vec3(1.35, 0.98, 0.66), smoothstep(0.5, 0.7, b.g) * 0.7); float wet = damp * wear; alb *= mix(1.0, 0.42, wet); gR = mix(0.88, 0.22, wet * smoothstep(0.3, 0.6, s.h)); alb = mix(alb, vec3(0.34, 0.32, 0.27), smoothstep(0.70, 0.80, st.g) * side * 0.55);
    } else if (k == 0 || k == 11) {
      alb *= tone * (0.70 + 0.6 * a.r) * mix(0.55, 1.06, smoothstep(0.25, 0.6, cav)); float wet = damp * wear; alb *= mix(1.0, 0.45, wet); gR = mix(clamp(0.74 + (s.a.z - 0.5) * 0.7, 0.4, 1.0), 0.20, wet * 0.8);
      alb = mix(alb, vec3(0.15, 0.066, 0.026), streak * smoothstep(0.48, 0.72, b.g) * wear * 0.62); alb = mix(alb, vec3(0.33, 0.32, 0.28), smoothstep(0.68, 0.8, st.b * 0.5 + b.r * 0.5) * side * 0.35 * wear); alb = mix(alb, vec3(0.030, 0.027, 0.022), smoothstep(0.30, 0.0, fract(P.y * 0.0)) * 0.0 + bend * 0.25);
    } else if (k == 1) { // painted steel: wear pattern and rust come from a photographed, flaking plate
      Scan A = scan(5, P, N, 1.35, dx, dy), A2 = scan(5, P + 0.43, N, 0.42, dx, dy); float red = smoothstep(0.10, 0.45, (A.c.r - A.c.g) / max(lumi(A.c), 0.05) * 0.5), low = smoothstep(0.55, 0.0, P.y) * side * 0.10, gate = smoothstep(0.64, 0.74, b.g * 0.62 + b.r * 0.38 + wear * 0.07 + low + bend * 0.16), rs = red * gate; rs = max(rs, bend * smoothstep(0.52, 0.66, b.r) * 0.7);
      alb *= (0.80 + 0.35 * b.r) * (0.80 + 0.20 * lumi(A2.c)); alb = mix(alb, alb * 0.55, smoothstep(0.5, 0.75, a.g) * wear * 0.6); alb = mix(alb, vec3(0.13, 0.055, 0.022), streak * smoothstep(0.45, 0.70, b.g) * wear * 0.45); alb = mix(alb, vec3(0.085, 0.043, 0.026) * (0.35 + 0.75 * lumi(A.c)) * mix(0.55, 1.35, b.b), rs); dn = A.dn * mix(0.18, 0.9, rs) + A2.dn * 0.12; gR = clamp(mix(gR + (A2.r - 0.5) * 0.35, 0.85, rs), 0.15, 1.0); gM *= 1.0 - rs;
    } else if (k == 2) {
      float rs = clamp(s.wear * (0.35 + wear) * smoothstep(0.38, 0.62, b.g), 0.0, 1.0); alb *= 0.55 + 0.75 * s.a.x; alb = mix(alb, mix(vec3(0.075, 0.026, 0.010), vec3(0.19, 0.070, 0.022), s.a.w), rs); alb = mix(alb, vec3(0.42, 0.42, 0.41), bend * (1.0 - rs) * 0.4); gR = clamp(gR + (s.a.z - 0.5) * 0.55 + rs * 0.42, 0.14, 1.0); gM *= 1.0 - rs * 0.92;
    } else if (k == 3 || k == 14) { Scan A = scan(6, P, N, k == 14 ? 0.062 : 0.24, dx, dy); float cn = 1.0 - smoothstep(1.5, 6.0, dist); dn = A.dn * (k == 14 ? 0.45 : 0.8) * cn; alb *= mix(1.0, lumi(A.c), cn * 0.8) * (0.62 + 0.7 * b.r); gR = clamp(A.r, 0.5, 1.0);
      if (k == 3 && vSurf.x > 0.9 && dist < 5.0) { Surf w1 = surf(7, P, N, 0.34, dx, dy), w2 = surf(7, P + 0.37, N, 0.05, dx, dy); float cw = 1.0 - smoothstep(2.2, 5.0, dist); dn += (w1.dn * 0.75 + w2.dn * 0.10) * cw; alb *= mix(1.0, 0.55 + 0.90 * w1.h, cw * 0.55); } /* sacking: you see the threads */
      alb = mix(alb, vec3(0.055, 0.046, 0.034), smoothstep(0.45, 0.7, b.g) * wear * 0.6); }
    else if (k == 6) { // floor: dirt in the traffic, oil, standing water where it sags
      alb *= tone * (0.65 + 0.7 * a.r); float oil = smoothstep(0.62, 0.74, b.g * 0.6 + a.b * 0.3), pud = smoothstep(0.55, 0.62, a.g * 0.65 + b.r * 0.35 - s.h * 0.16 + wear * 0.08) * up; alb *= mix(1.0, 0.42, oil); alb = mix(alb, alb * 0.42, pud); gR = mix(clamp(0.70 + (s.a.z - 0.5) * 0.7 - oil * 0.25, 0.25, 1.0), 0.045, pud); dn *= 1.0 - pud;
    } else if (k == 7 && vSurf.x > 0.91 && vSurf.x < 0.935) { // cardboard: smooth paper over flutes that run up the sides, rubbed pale along every edge, a tide mark where it once stood wet
      float cn = 1.0 - smoothstep(1.0, 4.2, dist), u = (abs(N.x) > abs(N.z) ? P.z : P.x), fl = sin(u * 920.0) * (1.0 - smoothstep(0.0016, 0.0032, length(dx) + length(dy))) * side; vec3 t = abs(N.x) > abs(N.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0); vec4 f1 = nz(P * vec3(19.0, 7.0, 19.0)), f2 = nz(P * 52.0);
      float wb = a.g * 0.5 + b.g * 0.5, tide = (1.0 - smoothstep(0.0, 0.03, abs(wb - 0.57))) * 0.09 + smoothstep(0.57, 0.63, wb) * 0.13, rub = smoothstep(0.10, 0.75, bend) * smoothstep(0.30, 0.55, f1.g);
      alb *= (0.90 + 0.20 * a.r) * (1.0 + (f1.g - 0.5) * 0.16 + (f2.g - 0.5) * 0.22 * cn) * (1.0 + fl * 0.018); alb *= 1.0 - tide * (0.5 + wear); alb = mix(alb, lumi(alb) * vec3(1.30, 1.16, 0.98) * 1.12 + 0.006, rub * 0.45); alb = mix(alb, alb * vec3(0.55, 0.50, 0.42), streak * 0.35 * wear); alb *= mix(1.0, 0.60, smoothstep(0.35, 0.0, P.y) * side * wear);
      dn = dn * 0.16 + t * fl * 0.011 + (f2.xyz - 0.5) * 0.04 * cn; gR = clamp(gR - 0.06 * (1.0 - f2.g) + rub * 0.06, 0.3, 1.0); }
    else if (k == 7) { alb *= mix(1.0, tone, 0.75) * (0.86 + 0.28 * a.r); alb = mix(alb, alb * vec3(0.55, 0.50, 0.42), streak * 0.55 * wear); alb *= mix(1.0, 0.60, smoothstep(0.35, 0.0, P.y) * side * wear); gR = clamp(gR + (s.a.z - 0.5) * 0.5, 0.2, 1.0); }
    else if (k == 8) { alb *= tone * (0.6 + 0.8 * a.r); gR = mix(0.75, 0.05, s.wear); alb *= mix(1.0, 0.4, s.wear); alb = mix(alb, vec3(0.040, 0.0055, 0.004), smoothstep(0.52, 0.66, b.g) * 0.65); dn *= 1.0 - s.wear; }
    else if (k == 13 || k == 15 || k == 16) { Scan A; if (k == 13) A = scan(4, P, N, 0.95, dx, dy); else if (k == 15) { A = scan(4, P.yxz, N.yxz, 0.95, dx.yxz, dy.yxz); A.dn = A.dn.yxz; } else { A = scan(4, P.zyx, N.zyx, 0.95, dx.zyx, dy.zyx); A.dn = A.dn.zyx; } bool lime = vSurf.x > 0.645 && vSurf.x < 0.675; if (lime) alb = vec3(0.17, 0.128, 0.086); vec3 wc = mix(vec3(lumi(A.c)), A.c, 0.62 - 0.30 * wear); alb *= pow(wc, vec3(1.30)) * 1.16 * (0.62 + 0.76 * b.r); float gy = smoothstep(0.40, 0.66, a.g * 0.5 + b.b * 0.5) * wear; alb = mix(alb, lumi(alb) * vec3(1.32, 1.24, 1.10), gy * 0.75); alb *= mix(1.0, 0.48, smoothstep(0.50, 0.70, st.g) * side * wear); alb = mix(alb, vec3(0.26, 0.245, 0.215) * (0.6 + 0.5 * lumi(A.c)), smoothstep(0.55, 0.0, P.y + (b.r - 0.5) * 0.9) * side * wear * 0.55); alb *= 1.0 - bend * 0.5; dn = A.dn * 0.9; gR = clamp(A.r, 0.35, 1.0); alb = mix(alb, vec3(0.27, 0.255, 0.23), up * smoothstep(0.45, 0.68, b.r * 0.6 + a.b * 0.4) * 0.45);
      if (lime) { float q = lumi(A.c), lo = smoothstep(0.42, 0.0, P.y) * side, off = smoothstep(0.60, 0.70, b.g * 0.52 + a.b * 0.22 + (0.55 - q) * 0.34 + bend * 0.34 + lo * 0.13 + wear * 0.06); vec3 pt = vCol * (0.86 + 0.16 * b.r) * mix(0.74, 1.06, smoothstep(0.12, 0.60, q)); pt = mix(pt, pt * vec3(0.72, 0.66, 0.54), smoothstep(0.50, 0.72, st.g) * side * 0.55 * wear + lo * 0.45); pt *= 1.0 - smoothstep(0.47, 0.50, abs(fract(b.b * 9.0) - 0.5)) * 0.10; alb = mix(pt, alb, off); dn *= mix(0.42, 1.0, off); gR = mix(0.56 + 0.16 * A.r, gR, off); } }
    else if (k == 12) { // rock salt: photographed fracture and cut faces, tinted by the beds that run through the level
      float yy = P.y + (nz(vec3(P.x * 0.011, 0.3, P.z * 0.011)).r - 0.5) * 6.0 + (a.r - 0.5) * 1.1 + (b.r - 0.5) * 0.30, q1 = yy * 0.62 + 0.42 * sin(yy * 1.31) + 0.25 * sin(yy * 2.83 + 1.0), i1 = floor(q1), f1 = fract(q1), ft = smoothstep(0.0, 0.16, f1); float ha = mix(hash1(i1 + 70.0), hash1(i1 + 71.0), ft), hb = mix(hash1(i1 + 2.0), hash1(i1 + 3.0), ft);
      vec3 tint = vec3(mix(0.62, 1.12, hb)); tint = mix(tint, tint * vec3(0.46, 0.45, 0.46), smoothstep(0.30, 0.18, ha) * 0.85); tint = mix(tint, tint * vec3(1.02, 0.74, 0.54), smoothstep(0.74, 0.86, ha) * 0.75); tint = mix(vec3(0.92), tint, mix(0.25, 0.9, side));
      Scan A, B; float flo = smoothstep(0.55, 0.8, N.y);
      if (flo < 0.99) { float m = a.b * 0.6 + b.g * 0.4; if (m < 0.61) A = scan(0, P + vec3(0.0, a.g * 0.25, 0.0), N, 2.3, dx, dy); if (m > 0.39) { B = scan(1, P + vec3(0.9, 0.37, 0.4), N, 2.9, dx, dy); if (m >= 0.61) A = B; else { m = smoothstep(0.43, 0.57, m + (lumi(B.c) - lumi(A.c)) * 0.08); A.c = mix(A.c, B.c, m); A.dn = mix(A.dn, B.dn, m); A.r = mix(A.r, B.r, m); } } }   /* two kinds of fracture; only where they meet are both looked up */
      if (flo > 0.01) { Scan F = scan(7, P, N, 2.1, dx, dy); float path = smoothstep(0.35, 0.65, a.g * 0.5 + b.r * 0.5), g2 = (1.0 - path) * 0.9; if (g2 > 0.02) { Scan G = scan(3, P + 0.5, N, 1.5, dx, dy); F.c = mix(F.c, G.c, g2); F.dn = mix(F.dn, G.dn, g2); F.r = mix(F.r, G.r, g2); } F.c *= 0.82; if (flo > 0.99) A = F; else { A.c = mix(A.c, F.c, flo); A.dn = mix(A.dn, F.dn, flo); A.r = mix(A.r, F.r, flo); } }
      vec3 pc = mix(vec3(lumi(A.c)), A.c, 0.45); alb *= tint * pow(pc, vec3(1.12)); dn = A.dn * mix(0.95, 0.75, flo); gR = clamp(A.r * 0.92, 0.25, 1.0);
      if (dist < 7.0) { Scan C = scan(2, P + 0.21, N, 0.62, dx, dy); float nr = smoothstep(7.0, 2.0, dist); alb *= mix(1.0, 0.45 + 0.55 * lumi(C.c), nr * 0.8); dn += C.dn * 0.55 * nr; }
      float brine = smoothstep(0.60, 0.74, st.g) * side; alb *= mix(1.0, 0.5, brine); gR = mix(gR, 0.20, brine * 0.8); alb = mix(alb, alb * vec3(0.52, 0.48, 0.43), flo * smoothstep(0.42, 0.62, b.b) * 0.55);
      if (vSurf.x > 0.645 && vSurf.x < 0.675) { float q = lumi(A.c), on = smoothstep(0.40, 0.50, b.g * 0.45 + a.r * 0.30 + q * 0.42 + 0.17 * smoothstep(0.12, 0.02, vSurf.w)) * (1.0 - brine * 0.6); vec3 pt = vCol * (0.78 + 0.32 * b.r) * mix(0.44, 1.08, smoothstep(0.06, 0.40, q)); pt = mix(pt, pt * vec3(0.74, 0.69, 0.58), smoothstep(0.48, 0.70, st.g) * side * 0.6); alb = mix(alb, pt, on * 0.9); dn *= mix(1.0, 0.72, on); gR = mix(gR, 0.82, on); }
    }
    else if (k == 9) { float rs = smoothstep(0.50, 0.68, b.g * 0.7 + s.wear * 0.3) * wear; alb *= 0.55 + 0.8 * s.a.x; alb = mix(alb, vec3(0.40, 0.40, 0.39), s.a.w * 0.35 * (1.0 - rs)); alb = mix(alb, vec3(0.10, 0.038, 0.015), rs * (1.0 - s.a.w * 0.5)); gR = clamp(0.42 + rs * 0.45 - s.a.w * 0.12, 0.15, 1.0); gM = 0.75 * (1.0 - rs); }
    alb = mix(alb, vec3(0.105, 0.092, 0.072), up * smoothstep(0.42, 0.72, b.r + 0.1) * (k == 6 || k == 9 || k == 8 ? 0.12 : 0.55) * wear);
    gN = normalize(N + dn - N * dot(dn, N)); vec3 fn = fwidth(gN); gR = sqrt(clamp(gR * gR + min(0.20, dot(fn, fn) * 0.5), 0.0, 1.0)); // specular that would sparkle becomes roughness
  }
  diffuseColor.rgb = max(alb, vec3(0.0));
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vSurf.z < 3.5 || vSurf.z > 4.5) normal = normalize((viewMatrix * modelMatrix * vec4(gN, 0.0)).xyz);')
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
    patchLamps(sh, { thin: true });
    sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.indirectDiffuse += ld * material.diffuseColor', 'reflectedLight.indirectDiffuse += ld * diffuseColor.rgb');
  };
  return m;
}

export function signMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  m.customProgramCacheKey = () => 'sign';
  // the empty margin of a sign must not leave its own depth behind, or the wall gets a dark frame round nothing
  m.onBeforeCompile = (sh) => { patchLamps(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'if (diffuseColor.a < 0.05) discard;'); };
  return m;
}
