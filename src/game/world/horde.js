// Instanced crowds (the stored, and the garrison). Every clip is performed by the same Body the main
// characters use and baked into a bone-matrix texture; the vertex shader blends two clips per
// instance. Individuals hear noise: they turn to it and raise their arms.
import * as THREE from 'three';
import { scanU, SCAN_GLSL } from '../render/scan.js';
import { PERSON_GLSL, DEAD_GLSL } from '../render/dead.js';
import { Body } from '../actor/body.js';
import { BONE_NAMES } from '../sculpt/rig.js';
import { LAMP_GLSL, lampU } from '../render/lamps.js';

const NB = BONE_NAMES.length, FRAMES = 60, FPS = 30;
export function bakeClips(clips) {
  const data = new Float32Array(NB * 3 * 4 * FRAMES * clips.length), m = new THREE.Matrix4();
  const none = new THREE.BufferGeometry(), nm = new THREE.MeshBasicMaterial();
  clips.forEach((c, ci) => {
    const b = new Body(none, nm, c.style, c.seed ?? ci + 1); b.place(0, 0, 0, 0);
    const rec = [], N = FRAMES + 14, per = c.period || FRAMES / FPS;
    const run = (k) => { const dt = per / FRAMES; for (let i = 0; i < k; i++) { c.pose(b, b.t, dt); b.pos.addScaledVector(b.vel, dt); b.update(dt); c.after?.(b, b.t); } };
    run(c.warm ?? 90);
    for (let f = 0; f < N; f++) {
      run(1);
      const a = new Float32Array(NB * 12);
      b.rig.bones.forEach((bo, i) => { m.multiplyMatrices(bo.matrixWorld, b.skeleton.boneInverses[i]); const e = m.elements; const tx = e[12] - b.pos.x, tz = e[14] - b.pos.z; a.set([e[0], e[4], e[8], tx, e[1], e[5], e[9], e[13], e[2], e[6], e[10], tz], i * 12); });
      rec.push(a);
    }
    // fold the overrun back over the start so the loop closes
    for (let f = 0; f < FRAMES; f++) { const w = f < 14 ? 1 - (f + 1) / 15 : 0, A = rec[f], B = rec[f + FRAMES] || A, o = (ci * FRAMES + f) * NB * 12; for (let k = 0; k < NB * 12; k++) data[o + k] = A[k] * (1 - w) + B[k] * w; }
  });
  const t = new THREE.DataTexture(data, NB * 3, FRAMES * clips.length, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true; return t;
}

function material(tex, table, frag, o) {
  return new THREE.ShaderMaterial({
    uniforms: { ...lampU, ...scanU, tB: { value: tex }, uTab: { value: table.map((t) => new THREE.Color(...t.c)) }, uT: lampU.uTime, uPack: { value: o.pack ?? 0 }, uVar: { value: o.vary ?? 0 }, uArmy: { value: o.army ?? 0 } },
    vertexShader: `
${frag ? '' : '#define SPOTS 5'}
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 aMatA; attribute vec4 aMatB; attribute vec4 aEx; attribute float aAO;
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;   // xyz yaw | clip, phase, scale, seed | clip2, blend, pitch, -
uniform highp sampler2D tB; uniform vec3 uTab[8]; uniform float uPack, uVar;
varying vec3 vC; varying vec3 vP; varying vec3 vN; varying float vA; varying float vR; varying vec4 vB; varying vec2 vK; varying vec3 vBN; varying vec4 vSk; uniform float uArmy;
${frag ? 'uniform float uTime;' : LAMP_GLSL}
${CAMO}
void bone(int row, float bi, float w, inout vec4 a, inout vec4 b, inout vec4 c) { int x = int(bi) * 3; a += texelFetch(tB, ivec2(x, row), 0) * w; b += texelFetch(tB, ivec2(x + 1, row), 0) * w; c += texelFetch(tB, ivec2(x + 2, row), 0) * w; }
float h11(float n) { return fract(sin(n * 78.233) * 43758.5453); }
${PERSON_GLSL}
${frag ? 'varying vec4 vWa; varying vec4 vWb; varying vec4 vEx;' : ''}
void main() {
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0); float sp = 0.82 + 0.36 * h11(iB.w);
  int f1 = int(iB.x) * ${FRAMES} + int(mod(uTime * ${FPS}.0 * sp + iB.y * ${FRAMES}.0, ${FRAMES}.0));
  float k = iC.y, w0 = skinWeight.x / (skinWeight.x + skinWeight.y);
  if (k < 0.995) { bone(f1, skinIndex.x, w0 * (1.0 - k), a, b, c); bone(f1, skinIndex.y, (1.0 - w0) * (1.0 - k), a, b, c); }
  if (k > 0.005) { int f2 = int(iC.x) * ${FRAMES} + int(mod(uTime * ${FPS}.0 * (sp + 0.25) + iB.y * 97.0, ${FRAMES}.0)); bone(f2, skinIndex.x, w0 * k, a, b, c); bone(f2, skinIndex.y, (1.0 - w0) * k, a, b, c); }
  vec4 p4 = vec4(uVar > 0.5 ? person(position, normal, iB.w) : position, 1.0); vec3 p = vec3(dot(a, p4), dot(b, p4), dot(c, p4)); vec3 n = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal));
  float ly = p.y;
  float cp = cos(iC.z), sn = sin(iC.z); p.yz = mat2(cp, sn, -sn, cp) * p.yz; n.yz = mat2(cp, sn, -sn, cp) * n.yz;
  float cy = cos(iA.w), sy = sin(iA.w); mat2 R = mat2(cy, -sy, sy, cy); p.xz = R * p.xz; n.xz = R * n.xz;
  vec3 wp = iA.xyz + p * iB.z; vN = normalize(n); vP = wp;
  float w[8] = float[8](aMatA.x, aMatA.y, aMatA.z, aMatA.w, aMatB.x, aMatB.y, aMatB.z, aMatB.w);
  vec3 col = vec3(0.0); float s1 = h11(iB.w + 1.7), s2 = h11(iB.w + 5.1), s3 = h11(iB.w + 9.3);
  for (int i = 0; i < 8; i++) { vec3 t = uTab[i];
    if (uVar > 0.5) {
      if (i == 1) t = s1 < 0.3 ? mix(vec3(0.30, 0.30, 0.29), vec3(0.5, 0.49, 0.45), s2) : s1 < 0.5 ? vec3(0.055, 0.075, 0.12) * (0.6 + s2) : s1 < 0.62 ? vec3(0.20, 0.045, 0.035) * (0.6 + s2) : s1 < 0.76 ? vec3(0.07, 0.10, 0.07) * (0.7 + s2) : s1 < 0.9 ? vec3(0.045, 0.045, 0.048) * (0.7 + s2) : vec3(0.42, 0.24, 0.05) * (0.5 + 0.6 * s2);
      if (i == 2) t = mix(vec3(0.022, 0.028, 0.045), vec3(0.11, 0.095, 0.07), s3 * s3);
      if (i == 0) t *= 0.55 + 0.6 * s2; if (i == 4) t *= 0.4 + 2.4 * s3 * s3; }
    col += t * w[i]; }
  if (uVar > 0.5) {
    float lum = dot(col, vec3(0.3, 0.6, 0.1)); col = mix(vec3(lum) * vec3(1.02, 1.0, 0.94), col, 0.66) * 0.80;         // weeks in here: everything greys and browns
    col = mix(col, vec3(0.045, 0.034, 0.022), clamp(0.05 + s2 * 0.28 + aEx.y * 0.30 * (1.0 - w[0] * 0.6) + smoothstep(0.9, 0.1, position.y) * 0.4, 0.0, 0.85));
    float gore = smoothstep(0.25, 0.95, aEx.z * (0.35 + 1.05 * s3)); vSk = vec4(w[0] * (1.0 - gore * 0.6), gore, w[5] + w[6] * 0.5, w[7]);
  }
  col *= mix(1.0, 0.65, aEx.y); vB = vec4(position, h11(iB.w) * 9.0); vBN = normal; vK = vec2(w[1] + w[4] * 0.8 + w[5] * 0.8, w[0] + w[5] * 0.7 + w[6] + w[2] * 0.4) * uArmy;
  ${frag ? '' : 'if (uArmy > 0.5) col = mix(col, camo(col, position, vB.w), clamp(vK.x, 0.0, 1.0));'}
  vA = clamp(aAO, 0.0, 1.0) * mix(1.0, smoothstep(-0.35, 1.72, ly) * 0.93 + 0.07, uPack * (1.0 - 0.75 * k * 0.0));
  ${frag ? '' : 'if (uVar > 0.5) col = mix(col, vec3(0.050, 0.010, 0.007), vSk.y * 0.8);'} if (uVar < 0.5) vSk = vec4(0.0); vC = col; vR = 0.75; ${frag ? 'vWa = aMatA; vWb = aMatB; vEx = aEx; if (uArmy < 0.5) vB.w = iB.w;' : ''}
  ${frag ? '' : 'vec3 d, s; hallLight(wp, vN, normalize(cameraPosition - wp), 0.7, d, s); vC = vC * d * vA + s * vA * 0.4;'}
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
    fragmentShader: `
#define SPOTS 5
#define KEYROT
uniform float uArmy; varying vec3 vC; varying vec3 vP; varying vec3 vN; varying float vA; varying float vR; varying vec4 vB; varying vec2 vK; varying vec3 vBN; varying vec4 vSk;
${frag ? LAMP_GLSL + CAMO + 'precision highp sampler2DArray;\n' + SCAN_GLSL + PERSON_GLSL + DEAD_GLSL + 'varying vec4 vWa; varying vec4 vWb; varying vec4 vEx; uniform float uVar;' : ''}
void main() { ${frag ? `vec3 n = normalize(vN), d, s, c = vC; float px = length(fwidth(vB.xyz)), cl = clamp(vK.x, 0.0, 1.0), hd = clamp(vK.y, 0.0, 1.0), near = 1.0 - smoothstep(0.002, 0.012, px);
  vec3 px1 = dFdx(vP), py1 = dFdy(vP), r1 = cross(py1, n), r2 = cross(n, px1); float det = dot(px1, r1);
  if (uArmy < 0.5) {
    vec3 bn = normalize(vBN), bx = dFdx(vB.xyz), by = dFdy(vB.xyz); Dead D = dead(vB.xyz, vB.w, vWa, vWb, vEx, bn, px, bx, by); float soft = clamp(vWa.y + vWa.z, 0.0, 1.0);
    vec3 g = sign(det) * (dFdx(D.h) * r1 + dFdy(D.h) * r2), nn = abs(det) * n - g; float l2 = dot(nn, nn); if (l2 > 1e-20 && l2 < 1e20) n = nn * inversesqrt(l2);
    if (soft > 0.05) { Scan W = scan(6, vB.xyz, bn, 0.13, bx, by), F = scan(2, vB.xyz + vB.w, bn, 0.62, bx, by); vec3 td = W.dn * 0.5 * near + F.dn * 0.5; td -= bn * dot(td, bn); vec3 up3 = abs(bn.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), t1 = normalize(cross(up3, bn)), t2 = cross(bn, t1), q1 = normalize(cross(vec3(0.0, 1.0, 0.0) + n * 1e-3, n)), q2 = cross(n, q1); n = normalize(n + (q1 * dot(td, t1) + q2 * dot(td, t2)) * soft * (1.0 - D.wet)); D.c *= mix(1.0, mix(1.0, lumi(W.c), near) * (0.65 + 0.35 * lumi(F.c)), soft * (1.0 - D.wet)); }
    vec3 V = normalize(cameraPosition - vP); float ao = mix(vA, vA * vA, 0.55); hallLight(vP, n, V, D.r, d, s); vec3 sss = mix(vec3(1.0), vec3(1.10, 0.96, 0.92), vWa.x); gl_FragColor = vec4(D.c * d * sss * ao + s * ao * mix(0.35, 1.0, max(D.wet, max(vWb.w, vWa.x * 0.55))), 1.0); return;
  }
  if (cl > 0.02) c = mix(c, camo(c, vB.xyz, vB.w), cl);
  float h = (vn3(vB.xyz * vec3(26.0, 17.0, 26.0) + vB.w) * 0.010 + vn3(vB.xyz * 95.0) * 0.0022) * (1.0 - hd * 0.85) * near; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2), nn = abs(det) * n - g; float l2 = dot(nn, nn); if (l2 > 1e-20 && l2 < 1e20) n = nn * inversesqrt(l2);
  float soft = 1.0 - hd; { vec3 bn = normalize(vBN), bx = dFdx(vB.xyz), by = dFdy(vB.xyz); Scan W = scan(6, vB.xyz, bn, 0.13, bx, by), F = scan(2, vB.xyz + vB.w, bn, 0.62, bx, by); vec3 td = W.dn * 0.55 * near + F.dn * 0.55; td -= bn * dot(td, bn); vec3 up3 = abs(bn.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), t1 = normalize(cross(up3, bn)), t2 = cross(bn, t1), q1 = normalize(cross(vec3(0.0, 1.0, 0.0) + n * 1e-3, n)), q2 = cross(n, q1); n = normalize(n + (q1 * dot(td, t1) + q2 * dot(td, t2)) * soft); c *= mix(1.0, mix(1.0, lumi(W.c), near) * (0.62 + 0.38 * lumi(F.c)), soft); }
  vec3 V = normalize(cameraPosition - vP); float ao = mix(vA, vA * vA, 0.55), wear = smoothstep(0.90, 1.02, vA) * hd; c = mix(c, c * 2.2 + 0.012, wear * 0.5); c *= 0.86 + 0.28 * vn3(vB.xyz * 7.0 + vB.w); c = mix(c, vec3(0.30, 0.285, 0.26), smoothstep(0.34, 0.0, vB.y) * (0.15 + 0.6 * vn3(vB.xyz * 19.0)) * step(0.01, vK.x + vK.y) * 0.45);
  hallLight(vP, n, V, mix(0.86, 0.50, hd), d, s); gl_FragColor = vec4(c * d * ao + s * ao * mix(0.18, 0.75, hd), 1.0);` : 'gl_FragColor = vec4(vC, 1.0);'} }`,
  });
}

export class Horde {
  // lods: [{geo, max, dist, frag}] ascending distance
  constructor(count, tex, table, lods, o = {}) {
    this.n = count; this.o = o;
    this.A = new Float32Array(count * 4); this.B = new Float32Array(count * 4); this.C = new Float32Array(count * 4);
    this.yawT = new Float32Array(count); this.act = new Float32Array(count); this.want = new Float32Array(count); this.home = new Float32Array(count); this.live = new Uint8Array(count).fill(1);
    this.group = new THREE.Group(); this.cursor = 0; this.tick = 0;
    this.lods = lods.map((l) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = l.geo.index; for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aMatA', 'aMatB', 'aEx', 'aAO']) g.setAttribute(k, l.geo.attributes[k]);
      const at = ['iA', 'iB', 'iC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(l.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
      g.instanceCount = 0; const m = new THREE.Mesh(g, material(tex, table, l.frag, o)); m.frustumCulled = false; this.group.add(m); const dm = material(tex, table, true, o); dm.fragmentShader = 'void main() { gl_FragColor = vec4(1.0); }'; dm.colorWrite = false; dm.side = THREE.DoubleSide; dm.polygonOffset = true; dm.polygonOffsetFactor = 1.6; dm.polygonOffsetUnits = 3;
      const gs = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) gs.setAttribute(k, g.attributes[k]); gs.index = l.geo.userData.shade ? new THREE.BufferAttribute(l.geo.userData.shade, 1) : l.geo.index; gs.instanceCount = 0; const sm = new THREE.Mesh(gs, dm); sm.frustumCulled = false; sm.visible = false; this.group.add(sm); m.userData.shade = false; sm.userData.shade = true;
      return { ...l, g, gs, at, m, c: 0 };
    });
  }
  depth(on) { for (const m of this.group.children) m.visible = m.userData.shade === on; }
  set(i, x, y, z, yaw, clip, phase, scale, seed) { this.A.set([x, y, z, yaw], i * 4); this.B.set([clip, phase, scale, seed], i * 4); this.C.set([o2(this.o.react, seed), 0, 0, 0], i * 4); this.yawT[i] = this.home[i] = yaw; }
  // sounds: [{x, z, r, k}] loudness sources this moment
  hear(sounds, dt) {
    const n = Math.ceil(this.n / 5), A = this.A, C = this.C;
    for (let q = 0; q < n; q++) {
      const i = this.cursor = (this.cursor + 1) % this.n, o = i * 4; if (!this.live[i]) continue;
      let best = 0, bx = 0, bz = 0;
      for (const s of sounds) { const dx = s.x - A[o], dz = s.z - A[o + 2], d = Math.hypot(dx, dz), k = s.k * Math.max(0, 1 - d / s.r); if (k > best) { best = k; bx = dx; bz = dz; } }
      const th = 0.12 + (this.B[o + 3] % 1) * 0.4;                 // some notice before others
      if (best > th) { this.want[i] = Math.min(1, best * 1.5); this.yawT[i] = Math.atan2(bx, bz) + ((this.B[o + 3] * 7) % 1 - 0.5) * 0.5; } else { this.want[i] *= 0.9; if (this.want[i] < 0.05) this.yawT[i] = this.home[i]; }
    }
    const kd = 1 - Math.exp(-dt * 1.7);
    for (let i = 0; i < this.n; i++) { const o = i * 4; if (!this.live[i]) continue; const w = this.want[i]; if (w > 0.03 || this.act[i] > 0.01) { this.act[i] += (w - this.act[i]) * kd; C[o + 1] = this.act[i] * this.act[i] * (3 - 2 * this.act[i]); let d = this.yawT[i] - A[o + 3]; d = Math.atan2(Math.sin(d), Math.cos(d)); A[o + 3] += d * kd * 0.9; } }
  }
  // rebuild the visible lists every few frames, dynamic instances every frame
  cull(cam, force) {
    if (!force && this.tick++ % 3) return;
    const L = this.lods, e = cam.matrixWorldInverse.elements, tan = Math.tan(cam.fov * Math.PI / 360), th = tan * cam.aspect;
    for (const l of L) l.c = 0;
    const A = this.A;
    for (let i = 0; i < this.n; i++) {
      const o = i * 4, x = A[o], y = A[o + 1] + 0.9, z = A[o + 2];
      if (y < -90 || (this.hide && this.hide(x, z, e, cam, y))) continue;
      const vz = -(e[2] * x + e[6] * y + e[10] * z + e[14]); if (vz < -1.5) continue;
      const vx = e[0] * x + e[4] * y + e[8] * z + e[12], vy = e[1] * x + e[5] * y + e[9] * z + e[13], pad = 1.6;
      if (Math.abs(vx) > vz * th * 1.06 + pad || Math.abs(vy) > vz * tan * 1.06 + pad) continue;
      let k = 0; while (k < L.length - 1 && (vz > L[k].dist || L[k].c >= L[k].max)) k++;
      const l = L[k]; if (l.c >= l.max) continue;
      for (let j = 0; j < 4; j++) { l.at[0].array[l.c * 4 + j] = A[o + j]; l.at[1].array[l.c * 4 + j] = this.B[o + j]; l.at[2].array[l.c * 4 + j] = this.C[o + j]; }
      l.c++;
    }
    for (const l of L) { l.g.instanceCount = l.gs.instanceCount = l.c; for (const a of l.at) { a.clearUpdateRanges(); a.addUpdateRange(0, l.c * 4); a.needsUpdate = true; } }
  }
}
const CAMO = `float vh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(vh(i), vh(i + vec3(1, 0, 0)), f.x), mix(vh(i + vec3(0, 1, 0)), vh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(vh(i + vec3(0, 0, 1)), vh(i + vec3(1, 0, 1)), f.x), mix(vh(i + vec3(0, 1, 1)), vh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 camo(vec3 c, vec3 b, float s) { b = floor(b * 130.0) / 130.0; float a1 = vn3(b * vec3(11.0, 8.0, 11.0) + s) + vn3(b * 31.0 + s) * 0.35, a2 = vn3(b * vec3(13.0, 9.0, 13.0) + 7.0 + s) + vn3(b * 37.0) * 0.35; c = mix(c, c * 0.36, step(0.78, a1)); return mix(c, c * 2.15 + 0.008, step(0.86, a2)); }
`;
const o2 = (react, seed) => (react ? react[Math.floor((seed * 13.7) % react.length)] : 0);
