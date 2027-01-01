// When the air stands still. The cloth duct under the roof goes slack, the salt dust stays where it is, the lamps burn
// low and yellow, and by the cage hangs the old lamp that is there to tell: a flame that gets less when the air does.
import * as THREE from 'three';
import { Geo, MAT as M } from '../world/geo.js';
import { lampU, LAMP_GLSL, patchLamps } from '../render/lamps.js';
import { duct } from './airducts.js';
import { BRASS } from './airfan.js';
import { K, hs, ss, mix, clamp, curve, lathe, rivet } from './airkit.js';
import { cx, yawAt, H, CAGE } from './line.js';

export const SLACK = [2.4, 31.2];                                // the stretch of duct that can go slack
const IRON = { ...M.steelD, w: 0.5 }, Q = [[2.4, 16.8], [16.8, 31.2]], HANG = [-1.325, 1.845, 1.43 + 0.062];

// ---- the flame lamp: an oil pot, a thick glass, a steel hood with holes in it, a hook. The flame lies open to nothing
function lampBody() {
  const G = new Geo(1e5); G.bz = 0; const br = { ...BRASS, w: 0.5 }, o = [0, 0, 0], up = [0, 1, 0], t = (p, m, n = 30) => lathe(G, o, up, p, n, m);
  t([[0, 0], [0, 0.0365], [0.0025, 0.0405], [0.0050, 0.0418], [0.0070, 0.0418], [0.0070, 0.0405], [0.0290, 0.0405], [0.0290, 0.0420], [0.0330, 0.0420], [0.0355, 0.0395], [0.0355, 0.0375]], br); t([[0.0355, 0.0372], [0.0400, 0.0372], [0.0400, 0.0412], [0.0475, 0.0412], [0.0485, 0.0395], [0.0485, 0.0240], [0.0470, 0.0225], [0.0470, 0.0]], br);
  for (let k = 0; k < 40; k++) { const a = k / 40 * K * 2; G.box(Math.sin(a) * 0.0412, 0.0438, Math.cos(a) * 0.0412, 0.0016, 0.0066, 0.0022, br, { rot: [0, a, 0] }); }              // milled edge: this is where one turns it open
  t([[0.1085, 0.0240], [0.1085, 0.0395], [0.1095, 0.0410], [0.1165, 0.0410], [0.1175, 0.0395], [0.1175, 0.0340]], br); for (let k = 0; k < 5; k++) { const a = k / 5 * K * 2, x = Math.sin(a) * 0.0365, z = Math.cos(a) * 0.0365; G.tube([x, 0.0480, z], [x, 0.1090, z], 0.0023, br, 8, { caps: false }); for (const y of [0.0480, 0.1060]) G.tube([x, y, z], [x, y + 0.0030, z], 0.0036, br, 8); }
  const st = { ...M.steel, c: [0.115, 0.112, 0.105], r: 0.46, w: 0.65 }; t([[0.1175, 0.0345], [0.1215, 0.0355], [0.1215, 0.0338], [0.1960, 0.0305], [0.2010, 0.0318], [0.2050, 0.0318], [0.2085, 0.0300], [0.2160, 0.0235], [0.2200, 0.0140], [0.2215, 0.0060], [0.2215, 0]], st);
  for (const [y, n, r] of [[0.1290, 13, 0.0026], [0.1900, 13, 0.0026]]) for (let k = 0; k < n; k++) { const a = k / n * K * 2, R = mix(0.0338, 0.0305, (y - 0.1215) / 0.0745); G.tube([Math.sin(a) * (R - 0.002), y, Math.cos(a) * (R - 0.002)], [Math.sin(a) * (R + 0.0004), y, Math.cos(a) * (R + 0.0004)], r, { c: [0.004, 0.004, 0.004], r: 1, m: 0, k: 0, w: 0 }, 8); }
  for (const s of [-1, 1]) { G.tube([s * 0.0316, 0.2030, 0], [s * 0.0352, 0.2030, 0], 0.0042, st, 8); } G.path(curve([[-0.0345, 0.2030, 0], [-0.0330, 0.2250, 0], [-0.0200, 0.2400, 0], [0, 0.2440, 0], [0.0200, 0.2400, 0], [0.0330, 0.2250, 0], [0.0345, 0.2030, 0]], 20), 0.0019, M.steel, 7);
  G.path(curve([[0, 0.2400, 0.004], [0, 0.2440, -0.0035], [0, 0.2520, 0.0010], [0, 0.2760, 0.0020], [0, 0.2930, -0.0060], [0, 0.3020, -0.0190], [0, 0.2980, -0.0320], [0, 0.2860, -0.0360]], 22), 0.0024, IRON, 7); rivet(G, [0, 0.0190, 0.0405], [0, 0, 1], 0.0042, { ...M.steel, c: [0.32, 0.32, 0.32], r: 0.55 });
  G.tube([0, 0.0480, 0], [0, 0.0560, 0], 0.0048, br, 12, { r2: 0.0042 }); G.box(0, 0.0568, 0, 0.0058, 0.0030, 0.0024, { c: [0.010, 0.008, 0.006], r: 1, m: 0, k: 3, w: 0 }, { r: 0.0006 }); G.path([[0.013, 0.048, 0.004], [0.013, 0.060, 0.003], [0.005, 0.062, 0.001]], 0.0007, br, 5);
  return G;
}
// thick glass, browned on the inside where the smoke goes up, lit from behind by what burns in it
function lampGlass(U) {
  const G = new Geo(1e5); G.bz = 0; lathe(G, [0, 0, 0], [0, 1, 0], [[0.0485, 0.0292], [0.0520, 0.0300], [0.1050, 0.0300], [0.1085, 0.0292]], 34, { c: [1, 1, 1], r: 0.05, m: 0, k: 0, w: 0 }); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, premultipliedAlpha: true }); m.customProgramCacheKey = () => 'flameglass';
  m.onBeforeCompile = (sh) => { patchLamps(sh); Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vG; uniform float uLow, uBeat;
float gh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `float ga = atan(vG.x, vG.z), gy = (vG.y - 0.0485) / 0.060, side = 0.5 + 0.5 * cos(ga - 2.3); float soot = smoothstep(0.42 - 0.22 * side, 1.02, gy + 0.10 * gn(vec2(ga * 2.6, 3.0)) + 0.06 * gn(vec2(ga * 9.0, gy * 3.0))) * (0.62 + 0.38 * side) * (0.72 + 0.28 * gn(vec2(ga * 14.0, gy * 5.0))) + 0.05 * gn(vec2(ga * 5.0, gy * 9.0)); soot += smoothstep(0.07, 0.0, gy) * 0.35;
float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5), ring = smoothstep(0.55, 1.0, fr);
diffuseColor = vec4(mix(vec3(0.10, 0.12, 0.11), vec3(0.030, 0.019, 0.010), clamp(soot * 1.6, 0.0, 1.0)), clamp(0.045 + soot * 0.80 + ring * 0.30, 0.0, 0.93));`)
      // what it mirrors is as bright on clear glass as on black glass: only what is behind it is covered by soot
      .replace('#include <opaque_fragment>', `{ vec3 wN2 = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz), wV2 = normalize(cameraPosition - vWPl), Rr = reflect(-wV2, wN2), R0, D; giAt(vWPl + Rr * 0.5, Rr, R0, D); float nv = max(dot(wN2, wV2), 0.0), F = 0.045 + 0.955 * pow(1.0 - nv, 5.0), dl = length(D), dd = 0.5 + 0.5 * dot(D / max(dl, 1e-3), Rr); vec3 env = R0 * (0.35 + 3.2 * dl * dd * dd * dd * dd) * F * 1.6; gl_FragColor = vec4(totalDiffuse * diffuseColor.a + totalSpecular + totalEmissiveRadiance + env, diffuseColor.a); }`).replace('#include <premultiplied_alpha_fragment>', '')
      .replace('#include <emissivemap_fragment>', `{ float fh = 0.0585 + 0.0095 * (1.0 - uLow), q = length(vec2(vG.y - fh, 0.030)); totalEmissiveRadiance += vec3(1.0, 0.50, 0.15) * (soot * 0.60 + ring * 0.16 + 0.010) * (1.0 - 0.80 * uLow) * uBeat * 0.0011 / (q * q); }`); };
  const o = new THREE.Mesh(G.build(m, { cast: false, dynamic: true }).children[0].geometry, m); o.renderOrder = 6; return o;
}
// the flame: blue where the air comes in, a dark place over the wick, yellow above it. uLow 0..1: how little there is to burn with
function flame(U) {
  const g = new THREE.PlaneGeometry(0.22, 0.22), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uTime: lampU.uTime }, vertexShader: 'varying vec2 vP; void main() { vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, f = cameraPosition - c; float pitch = clamp(f.y / max(length(f), 1e-3), -0.8, 0.8); f.y = 0.0; f = normalize(f); vec3 r = vec3(f.z, 0.0, -f.x); vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(c + r * position.x + vec3(0.0, 1.0, 0.0) * position.y * sqrt(1.0 - pitch * pitch) + f * 0.0005, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uLow, uBeat, uTime; void main() {
  float T = uTime, h = mix(0.0195, 0.0056, uLow) * (1.0 + (uBeat - 1.0) * mix(0.35, 1.3, uLow)), w = mix(0.0052, 0.0034, uLow), t = (vP.y + 0.0012) / (h + 0.0012); vec3 c = vec3(0.0);
  float sw = (sin(T * 1.7) * 0.6 + sin(T * 4.3 + 1.0) * 0.3 + sin(T * 9.1) * 0.12) * 0.0006 * t * t;
  if (t > 0.0 && t < 1.25) { float tt = min(t, 1.0), pr = w * (0.62 + 0.38 * smoothstep(0.0, 0.25, tt)) * pow(max(0.0, 1.0 - tt), 0.62) * (1.0 + 0.55 * tt), d = abs(vP.x - sw) / max(pr, 1e-5), body = smoothstep(1.0, 0.62, d) * smoothstep(1.0, 0.90, t);
    float lum = smoothstep(0.10, 0.46, t) * mix(1.0, 0.42, uLow), dark = exp(-pow((t - 0.10) / 0.13, 2.0) - d * d * 2.2);
    c += mix(mix(vec3(1.0, 0.66, 0.26), vec3(1.0, 0.44, 0.10), smoothstep(0.35, 1.0, d * 0.7 + t * 0.45)), vec3(1.0, 0.36, 0.08), uLow * 0.6) * 6.0 * body * lum * (1.0 - 0.75 * dark);
    float rim = smoothstep(1.35, 0.95, d) * smoothstep(0.35, 0.95, d); c += vec3(0.07, 0.20, 1.0) * 2.1 * rim * smoothstep(0.55, 0.05, t) * smoothstep(-0.02, 0.10, t); c += vec3(0.16, 0.14, 0.30) * 0.35 * rim * smoothstep(0.2, 0.7, t) * smoothstep(1.2, 0.95, t); }
  c += vec3(1.0, 0.26, 0.04) * 1.5 * (1.0 - 0.3 * uLow) * smoothstep(0.0016, 0.0002, length(vec2(vP.x * 0.55, vP.y)));           // the edge of the wick
  float r = length(vec2(vP.x, vP.y - h * 0.5)); c += vec3(1.0, 0.50, 0.16) * (exp(-r * r / 0.00016) * 0.10 + exp(-r / 0.022) * 0.055 * smoothstep(0.11, 0.05, r)) * mix(1.0, 0.16, uLow) * uBeat; gl_FragColor = vec4(c, 1.0); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
// what hangs in the air when nothing moves it: a cloud of grains that goes with the viewer and has no wind in it
function still(U) {
  const N = 1300, d = new Float32Array(N * 3); for (let i = 0; i < d.length; i++) d[i] = hs(i * 1.37 + 0.3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d, 3));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...lampU, ...U }, vertexShader: `#define SPOTS 5\n${LAMP_GLSL}\nuniform vec3 uC; uniform float uH, uStale; varying vec3 vC; void main() { vec3 s = vec3(6.4, 3.2, 7.2), o = position * s; float a = position.x * 90.0, b = position.y * 70.0; o += vec3(sin(uTime * 0.05 + a), sin(uTime * 0.037 + b) * 0.7 - uTime * 0.0011, cos(uTime * 0.043 + a + b)) * 0.030; vec3 w = uC + mod(o - uC, s) - s * 0.5; vec3 d, sp; hallLight(w, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0), 1.0, d, sp); vec4 p = viewMatrix * vec4(w, 1.0); float big = fract(position.z * 91.0); big *= big * big; float in_ = smoothstep(2.9, 3.6, w.z) * smoothstep(33.0, 29.0, w.z) * smoothstep(3.0, 2.7, w.y); vC = d * (0.20 + 0.55 * big) * uStale * in_ * smoothstep(0.22, 0.8, -p.z) * smoothstep(3.6, 2.2, -p.z); gl_Position = projectionMatrix * p; gl_PointSize = clamp((0.0016 + 0.0038 * big) * uH * projectionMatrix[1][1] / max(-p.z, 0.1), 1.0, 8.0); }`,
    fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; gl_FragColor = vec4(vC * max(0.0, 1.0 - dot(q, q)), 1.0); }' })); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; o.userData.noBake = true; return o;
}

// an open steel ring: one can see that there is nothing in it
export const ring = (g, x, y, z) => lathe(g, [x, y, z - 0.018], [0, 0, 1], [[0, 0.296], [0, 0.313], [0.036, 0.313], [0.036, 0.296], [0, 0.296]], 26, M.steelD);
// a lantern that sits on its own battery, its head turned up to the roof. It has been on since this morning
function handLamp() {
  const G = new Geo(1e5); G.bz = 0; const RB = { c: [0.052, 0.058, 0.044], r: 0.72, m: 0, k: 3, w: 0.6 }, BK = { c: [0.020, 0.020, 0.019], r: 0.5, m: 0, k: 10, w: 0.5 }; G.box(0, 0.057, 0, 0.088, 0.112, 0.088, RB, { r: 0.011 }); for (const y of [0.020, 0.046, 0.072]) G.box(0, y, 0, 0.0925, 0.0085, 0.0925, RB, { r: 0.0035 }); G.box(0, 0.108, 0, 0.078, 0.010, 0.078, BK, { r: 0.004 });
  const d = [0.02, 1, 0.06], l = Math.hypot(...d), D = d.map((v) => v / l), o = [0, 0.116, 0]; lathe(G, o, D, [[-0.006, 0.014], [0.004, 0.026], [0.012, 0.040], [0.034, 0.0520], [0.040, 0.0545], [0.050, 0.0545], [0.0515, 0.0525], [0.0515, 0.0480], [0.0455, 0.0465]], 26, BK); for (let k = 0; k < 14; k++) { const a = k / 14 * K * 2, X = new THREE.Vector3(...D).cross(new THREE.Vector3(0, 0, 1)).normalize(), Z = new THREE.Vector3(...D).cross(X), c = Math.cos(a) * 0.0545, s = Math.sin(a) * 0.0545, p = (q) => [0, 1, 2].map((i) => o[i] + D[i] * q + X.getComponent(i) * c + Z.getComponent(i) * s); G.tube(p(0.041), p(0.049), 0.0022, BK, 5, { caps: false }); }
  for (const s of [-1, 1]) { G.box(s * 0.0465, 0.092, 0, 0.005, 0.026, 0.018, BK, { r: 0.002 }); G.tube([s * 0.046, 0.098, 0], [s * 0.052, 0.098, 0], 0.0042, M.steel, 8); } G.path(curve([[-0.0505, 0.098, 0], [-0.056, 0.080, 0.030], [-0.050, 0.064, 0.060], [0, 0.058, 0.072], [0.050, 0.064, 0.060], [0.056, 0.080, 0.030], [0.0505, 0.098, 0]], 24), 0.0024, M.steel, 7); lathe(G, [0, 0.086, 0.0465], [0, 0, 1], [[0, 0.0085], [0.004, 0.0080], [0.005, 0.0060], [0.005, 0]], 12, { c: [0.20, 0.035, 0.022], r: 0.5, m: 0, k: 10, w: 0.4 });
  const L = new Geo(1e5); L.bz = 0; lathe(L, o, D, [[0.0455, 0.0466], [0.0478, 0.030], [0.0486, 0]], 26, BK); return { G, L, D, top: o.map((v, i) => v + D[i] * 0.05) };
}
export function buildStale(mat, g, gc) {
  const root = new THREE.Group(), P = (z) => [cx(z) + 0.75, H - 0.40 - Math.sin(((z / 2.4) % 1) * K) * 0.07, z];
  const cloths = Q.map(([a, b], i) => { const path = []; for (let z = a; z < b - 0.01; z += 0.3) path.push(P(z)); path.push(P(b)); const m = duct(mat, g, gc, path, 0.30, { seed: 5 + i * 3, rings: false, at: Array.from({ length: 7 }, (_, k) => a + k * 2.4), nu: 24, dv: 0.12, patch: 0.5, bake: true, tight: 0.75, swing: 0.25 }); m.userData.noWall = true; root.add(m); return m; });
  const U = { uLow: { value: 0 }, uBeat: { value: 1 } }, D = { uC: { value: new THREE.Vector3() }, uH: { value: 500 }, uStale: { value: 0 } }, dust = still(D); root.add(dust);
  // it hangs on the post of the gate, on the side one comes out at, where whoever goes down looks at it first
  const a = yawAt(CAGE), on = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(new THREE.Matrix4().makeRotationY(a).setPosition(cx(CAGE), 0, CAGE)), lamp = new THREE.Group(), body = lampBody().build(mat, { cast: true, dynamic: true }).children[0], glass = lampGlass(U), fire = flame(U); fire.position.y = 0.0580; lamp.add(body, fire, glass); for (const o of [body, glass, fire]) o.userData.noBake = o.userData.noWall = true;
  { const y0 = HANG[1], x = HANG[0], z = 1.43; for (const q of [g]) q.at(cx(CAGE), 0, CAGE, a); g.box(x, y0 + 0.005, z + 0.004, 0.046, 0.120, 0.008, IRON, { r: 0.002 }); for (const s of [-0.042, 0.050]) g.tube([x, y0 + s, z + 0.008], [x, y0 + s, z + 0.014], 0.0075, IRON, 6); g.path(curve([[x, y0 + 0.020, z + 0.006], [x, y0 + 0.016, z + 0.030], [x, y0 - 0.002, z + 0.046], [x, y0 - 0.006, z + 0.062], [x, y0 + 0.006, z + 0.074], [x, y0 + 0.024, z + 0.077]], 16), 0.0058, IRON, 8); g.at(); }
  lamp.position.copy(on(HANG[0], HANG[1] - 0.2985 + 0.0035, HANG[2] + 0.0185)); lamp.rotation.y = a + 0.34; root.add(lamp);
  // ---- on the floor by somebody's knee, and only then
  const hl = handLamp(), torch = new THREE.Group(), lens = new THREE.Mesh(hl.L.build(mat, { cast: false, dynamic: true }).children[0].geometry, new THREE.MeshBasicMaterial({ color: 0, toneMapped: false })); torch.add(hl.G.build(mat, { cast: true, dynamic: true }).children[0], lens); torch.traverse((o) => { o.userData.noBake = o.userData.noWall = true; }); torch.visible = false; root.add(torch);
  const T = { o: torch, now: 0, dip: 1, next: 2, want: 1, key: { n: 'torch', p: [0, 0, 0], c: [3.0, 2.25, 1.25], range: 4.4, d: [0, 1, 0], cos: 0.20, glow: 0.05, lift: 0, gain: 1 }, d: new THREE.Vector3(), p: new THREE.Vector3(),
    put(off, z, yaw = 0) { torch.position.set(cx(z) + off, 0.004, z); torch.rotation.y = yaw; torch.updateMatrixWorld(true); T.d.set(...hl.D).applyQuaternion(torch.quaternion); T.p.set(...hl.top).applyMatrix4(torch.matrixWorld); T.p.y += 0.05; T.key.p = [T.p.x, T.p.y, T.p.z]; T.key.d = [T.d.x, T.d.y, T.d.z]; },
    step(dt, e) { torch.visible = e > 0.02; if (!torch.visible) { T.now = 0; return; } T.next -= dt; if (T.next < 0) { const low = T.want > 0.8; T.want = low ? 0.34 + Math.random() * 0.25 : 0.88 + Math.random() * 0.12; T.next = low ? 0.08 + Math.random() * 0.5 : 1.4 + Math.random() * 5.5; } T.dip += (T.want - T.dip) * (1 - Math.exp(-dt * (T.want < T.dip ? 16 : 3.2))); T.now = ss(0.05, 0.6, e) * T.dip * (0.97 + 0.03 * Math.sin(api.T * 23)); const v = T.now; lens.material.color.setRGB(7.5 * v, 4.9 * v * (0.75 + 0.25 * v), 2.3 * v * v); } }; T.put(2.02, 3.80, 0.35);
  const api = {
    torch: T, root, cloths, lamp, dust, k: 0, t: 0, u: 0, T: 0, moving: false, flame: on(HANG[0], HANG[1] - 0.2985 + 0.072, HANG[2] + 0.0185), tone: [1, 1, 1],
    set(k, now) { api.t = clamp(k, 0, 1); if (now) { api.k = api.t; api.v = 0; api.pose(0); } },
    // k goes after what it was told like something heavy: it starts, runs, settles
    pose(sh) { const e = ss(0, 1, api.k), b = e + 0.030 * Math.sin(api.k * 21) * e * (1 - e) * 4; for (const c of cloths) { c.morphTargetInfluences[0] = b; c.morphTargetInfluences[1] = sh; } api.tone[0] = mix(1, 0.76, e); api.tone[1] = mix(1, 0.625, e); api.tone[2] = mix(1, 0.40, e); lampU.uTone.value.set(...api.tone); lampU.uStill.value = e; U.uLow.value = e; D.uStale.value = e; dust.visible = e > 0.01; T.step(api.dt || 0, e); api.dt = 0; },
    step(dt, cam, px) {
      api.T += dt; api.dt = dt; const t = api.T, d = api.t - api.k; api.v = (api.v || 0) + (clamp(d * 1.5, -0.30, 0.30) - (api.v || 0)) * (1 - Math.exp(-dt * 2.2)); api.k = clamp(api.k + api.v * dt, 0, 1); if (Math.abs(d) < 0.002 && Math.abs(api.v) < 0.004) { api.k = api.t; api.v = 0; } api.moving = Math.abs(api.v) > 0.003; const e = ss(0, 1, api.k);
      api.pose((1 - e) * (0.32 * Math.sin(t * 7.3) + 0.22 * Math.sin(t * 11.9 + 1)) + 0.9 * Math.min(1, Math.abs(api.v) * 5) * Math.sin(t * 5.1)); const n = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 5.9 + 2) * 0.3 + Math.sin(t * 13.1) * 0.2, gut = Math.max(0, Math.sin(t * 0.83) * Math.sin(t * 1.31 + 1) - 0.55) * 1.3; U.uBeat.value = 1 + n * mix(0.045, 0.11, e) - gut * e; if (!cam) return; D.uC.value.copy(cam.position); if (px) D.uH.value = px; const z = cam.position.z;
      if (z > 0.2 && z < 11) { const l = mix(1, 0.14, e) * U.uBeat.value, F = api.flame; lampU.uFireP.value[6].set(F.x + Math.sin(a) * 0.03, F.y, F.z + Math.cos(a) * 0.03, 1.9); lampU.uFireC.value[6].set(0.46 * l, 0.235 * l, 0.075 * l); }
    },
  };
  return api;
}
