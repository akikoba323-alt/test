// Hair made of strands. The scalp is drawn again a few millimetres further out, several times over, and every
// layer keeps only the places where a strand still reaches that high. Strands lean, curl and gather into locks,
// so the outline of a head is never a clean line. Same bones and same buffers as the body underneath.
import * as THREE from 'three';
import { patchLamps, lampU } from './lamps.js';
import { dissolve } from './skin.js';

// len: metres at the crown, side: how much of it is left above the ears, cell: spacing of strands, lean: how far
// they lie over, flow: where they lie to, curl, lock: how strongly tips gather, long: drawn back into a knot
export const CUTS = {
  jonah: { len: 0.0085, side: 0.40, cell: 0.00095, lean: 0.35, flow: [0, 0.1, 0.5], curl: 1.0, lock: 0.75, tuft: 0.0056, round: 0.95 },
  marcus: { len: 0.0030, side: 0.6, cell: 0.00095, lean: 0.9, flow: [0, -0.3, 0.6], curl: 0.15, lock: 0.25, thin: 0.45, tuft: 0.0034, round: 0.18 },
  holt: { len: 0.0120, side: 0.38, cell: 0.00095, lean: 1.15, flow: [0.35, 0.0, -1.0], curl: 0.25, lock: 0.7, tuft: 0.0058, round: 0.55 },
  man1: { len: 0.0060, side: 0.45, cell: 0.00100, lean: 0.25, flow: [0, 0, 0.3], curl: 1.4, lock: 0.9, tuft: 0.0050, round: 1.0 },
  man2: { len: 0.0150, side: 0.55, cell: 0.00100, lean: 0.95, flow: [0.5, -0.1, 0.8], curl: 0.7, lock: 0.85, tuft: 0.0062, round: 0.75 },
  irena: { len: 0.0017, side: 1, cell: 0.00040, lean: 3.4, flow: [0, 0, -1], curl: 0.1, lock: 0.22, long: 1 },
  woman1: { len: 0.0022, side: 1, cell: 0.00044, lean: 2.8, flow: [0, 0, -1], curl: 0.35, lock: 0.28, long: 1 },
};
CUTS.jonah0 = CUTS.jonah; CUTS.marcus0 = CUTS.marcus; CUTS.jonah = { ...CUTS.jonah, len: 0.0045, side: 0.75, below: 1.742 }; CUTS.marcus = { ...CUTS.marcus, below: 1.742 };   // what shows under a helmet

// how far above the edge of the hair a point is, 0 at the edge: short cuts are shaved down towards it
export const TAPER = `float taper(vec3 q) { float y = q.z < -0.03 ? mix(0.046, 0.030, smoothstep(-0.03, -0.095, q.z)) : 0.072 - 0.10 * max(0.0, q.z - 0.012); return smoothstep(0.0, 1.0, clamp((q.y - y) / 0.050, 0.0, 1.0)); }`;
const cache = new WeakMap();
function scalp(g, top = 9) { // only the triangles hair grows on
  let s = cache.get(g); if (s) return s; const B = g.attributes.aMatB, P = g.attributes.position, I = g.userData.hair || g.index.array, out = []; for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; if (Math.max(B.getX(a), B.getX(b), B.getX(c)) > 0.05 && P.getY(a) > 1.55 && P.getY(a) < top) out.push(a, b, c); }
  s = new THREE.BufferAttribute(new (I.constructor)(out), 1); cache.set(g, s); return s;
}
export function addHair(mesh, name, who, seed = 1) {
  const cut = CUTS[name]; if (!cut) return null; const src = mesh.geometry, g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aMatB', 'aAO']) g.setAttribute(k, src.attributes[k]); g.setIndex(scalp(src, cut.below)); if (!g.index.count) return null; g.boundingSphere = src.boundingSphere;
  const u = { uN: { value: 12 }, uLen: { value: new THREE.Vector4(cut.len, cut.side, cut.lean, cut.cell) }, uFlow: { value: new THREE.Vector3(...cut.flow) }, uCurl: { value: new THREE.Vector4(cut.curl, cut.lock, cut.long || 0, seed * 7.13) }, uHair: { value: new THREE.Color(...who.hair) }, uOld: { value: who.old }, uThin: { value: cut.thin || 0 }, uGone: { value: 0 }, uTuft: { value: new THREE.Vector2(cut.tuft || 0.0042, cut.round ?? (cut.long ? 0 : 0.5)) } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'hair'; m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aMatB; attribute float aAO; uniform float uN; uniform vec4 uLen, uCurl; uniform vec3 uFlow; varying vec3 vRoot, vGrowW; varying vec3 vK;
${TAPER}`)
      .replace('#include <begin_vertex>', `float ht = 1.0 - float(gl_InstanceID) / uN; vec3 qh = position - vec3(0.0, 1.605, 0.0); float crown = smoothstep(0.085, 0.165, qh.y); float ln = uLen.x * mix(uLen.y, 1.0, crown) * smoothstep(0.0, 0.85, aMatB.x); if (uCurl.z < 0.5) ln *= mix(0.16, 1.0, taper(qh));
vec3 fl = uFlow; if (uCurl.z > 0.5) fl = normalize(vec3(0.0, 0.102, -0.135) - qh); else { fl = mix(vec3(0.0, -1.0, -0.25), fl, crown); } fl -= normal * dot(fl, normal); vec3 gr = normal * ht + fl * uLen.z * pow(ht, 1.6) * 0.8;
vec3 transformed = position + gr * ln; vRoot = qh; vK = vec3(ht, aMatB.x, aAO); vGrowW = mat3(modelMatrix) * (skinMatrix * vec4(normalize(uCurl.z > 0.5 ? fl + normal * 0.12 : gr + normal * 0.001), 0.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRoot, vGrowW; varying vec3 vK; uniform vec4 uLen, uCurl; uniform vec3 uHair; uniform float uOld, uThin; uniform vec2 uTuft; float hT, hRnd, hAO, hLock, hDome = 0.62, hShort = 0.0; vec2 hTilt; vec3 hOut = vec3(0.0);
vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
${TAPER}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{ hT = vK.x; vec3 d = vRoot - vec3(0.0, 0.110, -0.018); float px = length(fwidth(vRoot)) * 0.62, cell = uLen.w, face; vec2 uv; 
  if (uCurl.z > 0.5) { // combed back: long thin lanes running to the knot
    vec3 ax = normalize(vec3(0.0, 0.05, -1.0)), q = vRoot - vec3(0.0, 0.102, -0.02); float al = dot(q, ax); vec2 r = vec2(q.x, q.y); float R = max(length(r), 0.012); uv = vec2(atan(r.x, r.y) * 0.075, al * 0.0085); float ws = floor(uv.x / 0.0055); uv.x += sin(al * 34.0 + ws * 2.4) * 0.0011 + sin(al * 90.0 + uv.x * 420.0) * 0.00022; px *= 0.075 / max(R, 0.02); face = 7.0; }
  else { vec3 a = abs(d); if (a.y > a.x && a.y > a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 1.0 : 2.0; } else if (a.x > a.z) { uv = d.zy / a.x; face = d.x > 0.0 ? 3.0 : 4.0; } else { uv = d.xy / a.z; face = d.z > 0.0 ? 5.0 : 6.0; } uv = atan(uv) * 0.0900; }
  // hairs stand together in tufts: each belongs to the nearest of a few scattered middles. A tuft is round on top, catches the
  // light as one thing, and between two of them one sees down to the head
  face += uCurl.w; vec2 lu = uv / uTuft.x + 31.0; lu += vec2(sin(lu.y * 2.3 + lu.x * 0.9), sin(lu.x * 2.7 - lu.y * 1.1)) * 0.22; vec2 l0 = floor(lu), sg = vec2(fract(lu.x) < 0.5 ? -1.0 : 1.0, fract(lu.y) < 0.5 ? -1.0 : 1.0), lm = vec2(0.0); vec3 lr = vec3(0.5); float e1 = 9.0, e2 = 9.0;
  for (int j = 0; j < 4; j++) { vec2 c = l0 + vec2(float(j & 1), float(j >> 1)) * sg; vec3 r = h3(vec3(c, face)); vec2 m = c + 0.5 + (r.xy - 0.5) * 0.80; float e = length(lu - m); if (e < e1) { e2 = e1; e1 = e; lm = m; lr = r; } else e2 = min(e2, e); }
  float full = uTuft.y * clamp(uLen.x * mix(uLen.y, 1.0, smoothstep(0.085, 0.165, vRoot.y)) * mix(0.16, 1.0, taper(vRoot)) / (uTuft.x * 1.3), 0.0, 1.0);   /* where it is cut too short to gather there are no tufts */ float seen = full * (1.0 - smoothstep(0.30, 0.85, px / uTuft.x)), dome = smoothstep(0.0, 0.62, e2 - e1); vec2 out2 = (lu - lm) * 1.5; vec2 lc = (lm - 31.0) * uTuft.x; uv += (uv - lc) * uCurl.y * hT * hT * 0.55; float an = lr.z * 6.283 + hT * 5.0; uv += vec2(cos(an), sin(an)) * uCurl.x * 0.0011 * hT;
  vec2 cu = uv / cell + 97.0, ci = floor(cu), cf = fract(cu) - 0.5; vec3 r1 = h3(vec3(ci, face + 3.0)); hRnd = r1.z; { float kl = uCurl.z > 0.5 ? 0.30 : 1.0; hTilt = vec2((r1.x - 0.5) * (2.0 - kl) + (lr.x - 0.5) * kl, (r1.y - 0.5) * (2.0 - kl) + (lr.y - 0.5) * kl); } vec2 off = (r1.xy - 0.5) * 0.45; float top = mix(0.45, 1.0, r1.z) * mix(0.75, 1.0, lr.y) * mix(1.0, 0.50 + 0.50 * dome, full), k = clamp(1.0 - hT / top, 0.0, 1.0), rad = 0.46 * sqrt(k) * step(0.001, k), dd = length(cf - off), wd = max(px / cell, 0.02); float cv = smoothstep(rad + wd * 0.6, rad - wd * 0.6, dd); cv = mix(cv, min(1.0, 3.1 * rad * rad), smoothstep(0.30, 1.0, wd)); cv *= step(0.001, k); float tp = uCurl.z > 0.5 ? 1.0 : taper(vRoot); cv *= mix(smoothstep(0.0, 0.16, vK.y * 1.14 - fract(r1.x * 7.31 + lr.y)), clamp(vK.y * 1.20 - 0.10, 0.0, 1.0), smoothstep(0.20, 0.70, wd)); /* towards the edge fewer and fewer of them, each one whole; from further off a shade that thins out, not a row of dots */ cv *= step(r1.y * 0.9 + lr.x * 0.1, 1.02 - uThin) * smoothstep(0.0, 0.25, tp + 0.30 - lr.y * 0.28 - r1.x * 0.22);
  float nz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFr + hT * 7.3); if (cv <= nz * 0.98 + 0.01) discard; { float own = 1.0 - smoothstep(0.25, 0.90, wd); hT = mix(0.55 + 0.30 * hT, hT, own);   /* a hair thinner than a point of the picture: root and tip melt into one shade, or the head turns to sand */ hShort = 1.0 - smoothstep(0.0032, 0.0080, uLen.x); hAO = mix(1.0, mix(mix(0.40, 0.74, hShort), 1.0, smoothstep(0.0, 0.8, hT)), smoothstep(0.25, 0.90, vK.y));   /* three millimetres of hair keep no light from the head */ /* a single hair at the edge stands in the light down to its root */ float lk = 1.0 - smoothstep(0.30, 0.90, px / uTuft.x); hLock = mix(0.5, lr.z, lk) * (1.0 - own * 0.45) + hRnd * own * 0.45; hRnd = mix(0.5, hRnd, own); hTilt *= (uCurl.z > 0.5 ? 0.25 : 0.10) + 0.75 * own;
    if (uCurl.z < 0.5) { // the ring a curl makes, once it is large enough to be seen
      float ring = 0.5 + 0.5 * sin(atan(out2.y, out2.x) + length(out2) * 9.0 - lr.z * 40.0); ring = mix(0.5, ring, min(uCurl.x, 1.0) * (1.0 - smoothstep(0.10, 0.24, px / uTuft.x)));
      hDome = mix(0.62, dome * (0.72 + 0.56 * ring), seen); hTilt *= 1.0 - 0.65 * seen;
      // which way the side of the tuft looks, carried over from the head at rest to the head as it is now
      float fc = face - uCurl.w; vec3 w3 = fc < 2.5 ? vec3(out2.x, 0.0, out2.y) : fc < 4.5 ? vec3(0.0, out2.y, out2.x) : vec3(out2, 0.0), ex = dFdx(vRoot), ey = dFdy(vRoot), vx = dFdx(vViewPosition), vy = dFdy(vViewPosition); float gxx = dot(ex, ex), gxy = dot(ex, ey), gyy = dot(ey, ey), wx = dot(w3, ex), wy = dot(w3, ey), gd = gxx * gyy - gxy * gxy;
      if (gd > 1e-22) { vec3 o3 = -(vx * (wx * gyy - wy * gxy) + vy * (wy * gxx - wx * gxy)) / gd; hOut = o3 / max(1.0, length(o3)) * seen; } hAO *= mix(1.0, 0.56 + 0.62 * hDome, full); } } }`)
      // strands of one head differ little in colour; grey comes in locks, not strand by strand
      .replace('#include <color_fragment>', `{ float gy = smoothstep(1.0 - uOld * 0.62, 1.0 - uOld * 0.20, hLock); vec3 hc = uHair * mix(vec3(mix(0.80, 0.90, hShort)), vec3(mix(1.20, 1.10, hShort)), hRnd) * mix(mix(0.95, mix(0.62, 0.84, hShort), smoothstep(0.25, 0.9, vK.y)), mix(1.15, 1.02, hShort), hT) * (uCurl.z > 0.5 ? mix(0.85, 1.15, hLock) : mix(0.86, 1.16, hLock)); hc = mix(hc, hc * 1.30 + 0.012, gy * uOld); diffuseColor.rgb = hc; gT = normalize(normalize(vGrowW) + vec3(hTilt, hTilt.x * hTilt.y) * (uCurl.z > 0.5 ? 0.10 : 0.26 + 0.34 * uCurl.x) + (vec4(hOut, 0.0) * viewMatrix).xyz * 0.7); gKK = mix(hRnd, hLock, 0.5); gKN = uCurl.z > 0.5 ? mix(vec2(70.0, 0.075), vec2(20.0, 0.17), min(uCurl.x, 1.0)) : mix(vec2(16.0, 0.075), vec2(14.0, 0.14), min(uCurl.x, 1.0)); /* curls shine softly and all over */ }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 gv = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); normal = normalize(vNormal); vec3 tx = normalize(cross(normal, gv) + 1e-4), ty = cross(tx, normal); float tl = uCurl.z > 0.5 ? 0.10 : 0.45; normal = normalize(normal + (tx * hTilt.x * 0.95 + ty * hTilt.y * 0.55) * tl + hOut * 0.85); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.55;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= hAO; reflectedLight.directDiffuse *= mix(0.45, 1.0, hAO); reflectedLight.directSpecular *= hAO * 0.7; reflectedLight.indirectSpecular *= hAO * 0.6;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.42;');
    sh.fragmentShader = dissolve(sh.fragmentShader);
    patchLamps(sh, { ao: 'hAO', fade: true, hair: true });
  };
  const h = new THREE.SkinnedMesh(g, m); h.frustumCulled = false; h.castShadow = false; h.receiveShadow = mesh.receiveShadow; h.renderOrder = -2; mesh.add(h); h.updateMatrixWorld(true); h.bind(mesh.skeleton, mesh.bindMatrix); h.userData.full = 12; h.userData.u = u; mesh.userData.hair = h; layers(h, 12); return h;
}
export function layers(h, n) { h.visible = n > 0; h.geometry.instanceCount = n; h.userData.u.uN.value = Math.max(1, n); }
