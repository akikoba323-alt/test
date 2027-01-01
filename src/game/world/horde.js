// Instanced crowds (the stored, and the garrison). Every clip is performed by the same Body the main
// characters use and kept as bone matrices. What each of them does with it is decided one by one (crowd.js); the pose
// that comes out is a row of a texture, and the vertex shader only has to read it.
import * as THREE from 'three';
import { scanU, SCAN_GLSL } from '../render/scan.js';
import { PERSON_GLSL, DEAD_GLSL } from '../render/dead.js';
import { TROOP_GLSL } from '../render/trooper.js';
import { foldUniforms } from '../render/fold.js';
import { Body } from '../actor/body.js';
import { BONE_NAMES } from '../sculpt/rig.js';
import { LAMP_GLSL, lampU } from '../render/lamps.js';
import { Penned, Garrison } from './crowd.js';
import { IN_HAND } from '../actor/moves.js';

const NB = BONE_NAMES.length, FRAMES = 60, FPS = 30;
// Every clip as poses of the whole skeleton (three rows of a matrix a bone, out of the bind pose), sixty of them unless the
// clip asks for more. A walking clip is two strides long (or as many as it says), however long those take, so that its end
// is its beginning. The first bone carries no skin: it is where the rifle is, in the right hand or where the clip laid it.
export function bakeClips(clips) { const g = baking(clips); for (;;) { const r = g.next(); if (r.done) return r.value; } }
// the same, a few poses at a time: every `next` is one or two of them, the last one gives the result
export function* baking(clips) {
  const len = clips.map((c) => c.frames || FRAMES), from = []; let all = 0; for (const n of len) { from.push(all); all += n; }
  const data = new Float32Array(NB * 3 * 4 * all), m = new THREE.Matrix4(), G = new THREE.Matrix4(), info = [], HR = BONE_NAMES.indexOf('handR');
  const none = new THREE.BufferGeometry(), nm = new THREE.MeshBasicMaterial();
  for (let ci = 0; ci < clips.length; ci++) {
    const c = clips[ci], b = new Body(none, nm, c.style, c.seed ?? ci + 1), FR = len[ci]; b.place(0, 0, 0, 0); let T = -(c.warm ?? 45) / FPS;   // T: where in the clip, 0 at its first picture
    const go = (dt) => { c.pose(b, b.t, dt, T); b.pos.addScaledVector(b.vel, dt); b.update(dt); c.after?.(b, b.t, T); T += dt; }; for (let i = 0; i < (c.warm ?? (b.vel.lengthSq() > 0.1 ? 90 : 45)); i++) { go(1 / FPS); yield; }
    let per = c.secs || FR / FPS; const walks = Math.hypot(b.vel.x, b.vel.z) > 0.3; if (walks) { const P = b.phase, W = c.strides || 2, h = W > 2 ? 1 / 30 : 1 / 60; let n = 0, t = 0, last = P; while (n < W && t < 12) { go(h); t += h; if (W > 2) yield; const d = (b.phase - P + 1) % 1; if ((last - P + 1) % 1 > 0.5 && d < 0.5 && ++n === W) t -= d / ((b.phase - last + 1) % 1) * h; last = b.phase; } per = t; } info.push({ per, n: FR, from: from[ci], aim: !!c.aim, go: walks ? { v: Math.hypot(b.vel.x, b.vel.z), per } : null, laid: !!c.gun, still: c.still ?? 0 });
    const rec = [], N = FR + 14, sub = Math.max(1, Math.round(per / FR * FPS)), into = b.rig.M.handR.clone().multiply(IN_HAND).invert(); if (!walks) T = 0;
    for (let f = 0; f < N; f++) {
      for (let i = 0; i < sub; i++) go(per / FR / sub); yield;
      const a = new Float32Array(NB * 12);
      b.rig.bones.forEach((bo, i) => { m.multiplyMatrices(bo.matrixWorld, b.skeleton.boneInverses[i]); const e = m.elements; const tx = e[12] - b.pos.x, tz = e[14] - b.pos.z; a.set([e[0], e[4], e[8], tx, e[1], e[5], e[9], e[13], e[2], e[6], e[10], tz], i * 12); });
      if (c.gun) { c.gun(b, G, T); const e = G.multiply(into).elements; a.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], 0); } else a.copyWithin(0, HR * 12, HR * 12 + 12);
      rec.push(a);
    }
    // fold the overrun back over the start so the loop closes
    for (let f = 0; f < FR; f++) { const w = f < 14 ? 1 - (f + 1) / 15 : 0, A = rec[f], B = rec[f + FR] || A, o = (from[ci] + f) * NB * 12; for (let k = 0; k < NB * 12; k++) data[o + k] = A[k] * (1 - w) + B[k] * w; }
  }
  return { data, fps: FPS, clips: info };
}

function material(tex, table, frag, o) {
  const army = !!o.army;
  return new THREE.ShaderMaterial({
    uniforms: { ...lampU, ...scanU, ...foldUniforms(army ? 'suitA' : 'rag'), tB: { value: tex }, uTab: { value: table.map((t) => new THREE.Color(...t.c)) }, uPack: { value: o.pack ?? 0 }, uVar: { value: o.vary ?? 0 }, uArmy: { value: o.army ?? 0 } },
    vertexShader: `
${frag ? '' : '#define SPOTS 5'}
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 aMatA; attribute vec4 aMatB; attribute vec4 aEx; attribute float aAO;
attribute vec4 iA; attribute vec4 iB;   // xyz yaw | row of bones, lean of the whole body, scale, seed
uniform highp sampler2D tB; uniform vec3 uTab[8]; uniform float uPack, uVar;
varying vec3 vC; varying vec3 vP; varying vec3 vN; varying float vA; varying float vR; varying vec4 vB; varying vec2 vK; varying vec3 vBN; varying vec4 vSk; uniform float uArmy;
${frag ? 'uniform float uTime;' : LAMP_GLSL}
${CAMO}
void bone(int row, float bi, float w, inout vec4 a, inout vec4 b, inout vec4 c) { int x = int(bi) * 3; a += texelFetch(tB, ivec2(x, row), 0) * w; b += texelFetch(tB, ivec2(x + 1, row), 0) * w; c += texelFetch(tB, ivec2(x + 2, row), 0) * w; }
float h11(float n) { return fract(sin(n * 78.233) * 43758.5453); }
${PERSON_GLSL}
${frag ? 'varying vec4 vWa; varying vec4 vWb; varying vec4 vEx;' : ''}
void main() {
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0); int row = int(iB.x); float w0 = skinWeight.x / (skinWeight.x + skinWeight.y); bone(row, skinIndex.x, w0, a, b, c); bone(row, skinIndex.y, 1.0 - w0, a, b, c);
  vec4 p4 = vec4(uVar > 0.5 ? person(position, normal, iB.w) : position, 1.0); vec3 p = vec3(dot(a, p4), dot(b, p4), dot(c, p4)); vec3 n = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal));
  float ly = p.y;
  float cp = cos(iB.y), sn = sin(iB.y); p.yz = mat2(cp, sn, -sn, cp) * p.yz; n.yz = mat2(cp, sn, -sn, cp) * n.yz;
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
  vA = clamp(aAO, 0.0, 1.0) * mix(1.0, smoothstep(-0.35, 1.72, ly) * 0.93 + 0.07, uPack);
  ${frag ? '' : 'if (uVar > 0.5) col = mix(col, vec3(0.050, 0.010, 0.007), vSk.y * 0.8);'} if (uVar < 0.5) vSk = vec4(0.0); vC = col; vR = 0.75; ${frag ? 'vWa = aMatA; vWb = aMatB; vEx = aEx; if (uArmy < 0.5) vB.w = iB.w;' : ''}
  ${frag ? '' : 'vec3 d, s; hallLight(wp, vN, normalize(cameraPosition - wp), 0.7, d, s); vC = vC * d * vA + s * vA * 0.4;'}
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
    fragmentShader: `
#define SPOTS 5
#define KEYROT
uniform float uArmy; varying vec3 vC; varying vec3 vP; varying vec3 vN; varying float vA; varying float vR; varying vec4 vB; varying vec2 vK; varying vec3 vBN; varying vec4 vSk;
${frag ? LAMP_GLSL + CAMO + 'precision highp sampler2DArray;\n' + SCAN_GLSL + (army ? TROOP_GLSL : PERSON_GLSL + DEAD_GLSL) + 'varying vec4 vWa; varying vec4 vWb; varying vec4 vEx; uniform float uVar;' : ''}
void main() { ${frag ? `vec3 n = normalize(vN), d, s, c = vC; float px = length(fwidth(vB.xyz)), near = 1.0 - smoothstep(0.002, 0.012, px);
  vec3 px1 = dFdx(vP), py1 = dFdy(vP), r1 = cross(py1, n), r2 = cross(n, px1); float det = dot(px1, r1);
${army ? `  vec3 bn = normalize(vBN), bx = dFdx(vB.xyz), by = dFdy(vB.xyz), V = normalize(cameraPosition - vP); float ao = clamp(vA, 0.0, 1.0); Live L = troop(vB.xyz, vWa, vWb, vEx, ao, bn, px, bx, by);
  vec3 g = sign(det) * ((dFdx(L.h) + L.g.x) * r1 + (dFdy(L.h) + L.g.y) * r2), nn = abs(det) * n - g; float l2 = dot(nn, nn); if (l2 > 1e-20 && l2 < 1e20) n = nn * inversesqrt(l2);
  hallLight(vP, n, V, L.r, d, s); d += mix(vec3(1.0), gTint / max(dot(gTint, vec3(0.3, 0.6, 0.1)), 1e-4), 0.85) * uBounce * gAmb / (gAmb + 0.035) * 0.42 * pow(max(0.0, 0.5 + 0.5 * dot(n, normalize(V + vec3(0.0, 0.55, 0.0)))), 2.0); /* what the room gives back to the side one stands on: a man in the dark is a man, not a hole */ gl_FragColor = vec4(L.c * d * mix(ao, 1.0, 0.1) + s * ao * mix(0.85, 0.25, L.r), 0.5);` : `    vec3 bn = normalize(vBN), bx = dFdx(vB.xyz), by = dFdy(vB.xyz); Dead D = dead(vB.xyz, vB.w, vWa, vWb, vEx, bn, px, bx, by); float soft = clamp(vWa.y + vWa.z, 0.0, 1.0);
    vec3 g = sign(det) * ((dFdx(D.h) + D.g.x) * r1 + (dFdy(D.h) + D.g.y) * r2), nn = abs(det) * n - g; float l2 = dot(nn, nn); if (l2 > 1e-20 && l2 < 1e20) n = nn * inversesqrt(l2);
    if (soft > 0.05) { Scan W = scan(6, vB.xyz, bn, 0.13, bx, by), F = scan(2, vB.xyz + vB.w, bn, 0.62, bx, by); vec3 td = W.dn * 0.5 * near + F.dn * 0.5; td -= bn * dot(td, bn); vec3 up3 = abs(bn.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), t1 = normalize(cross(up3, bn)), t2 = cross(bn, t1), q1 = normalize(cross(vec3(0.0, 1.0, 0.0) + n * 1e-3, n)), q2 = cross(n, q1); n = normalize(n + (q1 * dot(td, t1) + q2 * dot(td, t2)) * soft * (1.0 - D.wet)); D.c *= mix(1.0, mix(1.0, lumi(W.c), near) * (0.65 + 0.35 * lumi(F.c)), soft * (1.0 - D.wet)); }
    vec3 V = normalize(cameraPosition - vP); float ao = mix(vA, vA * vA, 0.55); hallLight(vP, n, V, D.r, d, s); vec3 sss = mix(vec3(1.0), vec3(1.10, 0.96, 0.92), vWa.x); gl_FragColor = vec4(D.c * d * sss * ao + s * ao * mix(0.35, 1.0, max(D.wet, max(vWb.w, vWa.x * 0.55))), 0.5);`}` : 'gl_FragColor = vec4(vC, 1.0);'} }`,
  });
}

export class Horde {
  // lods: [{geo, max, dist, frag}] ascending distance. o.rows: how many can be in sight at once (a room of them)
  constructor(count, baked, table, lods, o = {}) {
    this.n = count; this.o = o; this.rows = Math.min(count, o.rows || count);
    this.A = new Float32Array(count * 4); this.B = new Float32Array(count * 4); this.seen = new Int32Array(count).fill(-9); this.tick = 0;
    this.mind = new (o.army ? Garrison : Penned)(count, baked, o.more); this.pose = new Float32Array(this.rows * NB * 12); const tex = this.tex = new THREE.DataTexture(this.pose, NB * 3, this.rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    this.group = new THREE.Group(); this.cursor = 0;
    this.lods = lods.map((l) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = l.geo.index; for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aMatA', 'aMatB', 'aEx', 'aAO']) g.setAttribute(k, l.geo.attributes[k]);
      const at = ['iA', 'iB'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(l.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
      g.instanceCount = 0; const m = new THREE.Mesh(g, material(tex, table, l.frag, o)); m.frustumCulled = false; m.renderOrder = -1; this.group.add(m); const dm = material(tex, table, true, o); dm.fragmentShader = 'void main() { gl_FragColor = vec4(1.0); }'; dm.colorWrite = false; dm.side = THREE.DoubleSide; dm.polygonOffset = true; dm.polygonOffsetFactor = 1.6; dm.polygonOffsetUnits = 3;
      const gs = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) gs.setAttribute(k, g.attributes[k]); gs.index = l.geo.userData.shade ? new THREE.BufferAttribute(l.geo.userData.shade, 1) : l.geo.index; gs.instanceCount = 0; const sm = new THREE.Mesh(gs, dm); sm.frustumCulled = false; sm.visible = false; this.group.add(sm); m.userData.shade = false; sm.userData.shade = true;
      return { ...l, g, gs, at, m, c: 0 };
    });
  }
  depth(on) { for (const m of this.group.children) m.visible = m.userData.shade === on; }
  set(i, x, y, z, yaw, clip, scale, seed) { this.A.set([x, y, z, yaw], i * 4); this.B.set([i % this.rows, 0, scale, seed], i * 4); this.mind.set(i, clip, yaw, seed); }
  // sounds: [{x, z, r, k}] what can be heard at this moment. Each of them listens five times in a while, not all in the same frame
  hear(sounds, dt) {
    const n = Math.ceil(this.n / 5), A = this.A;
    if (sounds.length) for (let q = 0; q < n; q++) { const i = this.cursor = (this.cursor + 1) % this.n, o = i * 4; let best = 0, at = null; for (const s of sounds) { const k = s.k * Math.max(0, 1 - Math.hypot(s.x - A[o], s.z - A[o + 2]) / s.r); if (k > best) { best = k; at = s; } } if (best > 0.12 + (this.B[o + 3] % 1) * 0.4) this.mind.hear(i, at.x, at.z, best); }   // some notice before others
    this.mind.step(dt, A);
  }
  // who can be seen, where they are and what they do at this moment: every frame, or they would move in jerks
  cull(cam, all) {
    const L = this.lods, e = cam.matrixWorldInverse.elements, tan = Math.tan(cam.fov * Math.PI / 360), th = tan * cam.aspect, T = ++this.tick; let wrote = false;
    for (const l of L) l.c = 0;
    const A = this.A, B = this.B, F = this.found ||= [], V = this.deep ||= new Float32Array(this.n); F.length = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 4, x = A[o], y = A[o + 1] + 0.9, z = A[o + 2];
      if (y < -90 || (this.hide && this.hide(x, z, e, cam, y))) continue;
      const vz = -(e[2] * x + e[6] * y + e[10] * z + e[14]); if (vz < -1.5) continue;
      const vx = e[0] * x + e[4] * y + e[8] * z + e[12], vy = e[1] * x + e[5] * y + e[9] * z + e[13], pad = 1.6;
      if (Math.abs(vx) > vz * th * 1.06 + pad || Math.abs(vy) > vz * tan * 1.06 + pad) continue;
      V[i] = vz; F.push(i);
    }
    F.sort((a, b) => V[a] - V[b]);   // the nearest first: they hide most of the others, and the fine models go to them
    for (const i of F) {
      const o = i * 4, vz = V[i]; let k = 0; while (k < L.length - 1 && (vz > L[k].dist || L[k].c >= L[k].max)) k++;
      const l = L[k]; if (l.c >= l.max) continue; B[o + 1] = this.mind.M[i].pitch;
      // the far ones get a new pose every other frame; in between nobody can tell
      if (all || vz < 4 || this.seen[i] < T - 1 || (i + T) % 2) { this.mind.write(i, this.pose, B[o] * NB * 12); wrote = true; } this.seen[i] = T;
      for (let j = 0; j < 4; j++) { l.at[0].array[l.c * 4 + j] = A[o + j]; l.at[1].array[l.c * 4 + j] = B[o + j]; }
      l.c++;
    }
    if (wrote) this.tex.needsUpdate = true; for (const l of L) { l.g.instanceCount = l.gs.instanceCount = l.c; for (const a of l.at) { a.clearUpdateRanges(); a.addUpdateRange(0, l.c * 4); a.needsUpdate = true; } }
  }
}
const CAMO = `float vh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(vh(i), vh(i + vec3(1, 0, 0)), f.x), mix(vh(i + vec3(0, 1, 0)), vh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(vh(i + vec3(0, 0, 1)), vh(i + vec3(1, 0, 1)), f.x), mix(vh(i + vec3(0, 1, 1)), vh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 camo(vec3 c, vec3 b, float s) { b = floor(b * 130.0) / 130.0; float a1 = vn3(b * vec3(11.0, 8.0, 11.0) + s) + vn3(b * 31.0 + s) * 0.35, a2 = vn3(b * vec3(13.0, 9.0, 13.0) + 7.0 + s) + vn3(b * 37.0) * 0.35; c = mix(c, c * 0.36, step(0.78, a1)); return mix(c, c * 2.15 + 0.008, step(0.86, a2)); }
`;
