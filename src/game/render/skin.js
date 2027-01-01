// Character surface: eight-slot material table blended per vertex, baked AO, woven / rubber / skin
// micro relief in bind space, grime, wet and dried blood. Extends MeshStandardMaterial so the
// shadowed lights and the hall's own lamps (lamps.js) both apply.
import * as THREE from 'three';
import { patchLamps } from './lamps.js';
import { scanU, SCAN_GLSL } from './scan.js';
import { PERSON_GLSL, DEAD_GLSL } from './dead.js';
import { LIVE_GLSL } from './live.js';
import { foldUniforms } from './fold.js';
import { TROOP_GLSL } from './trooper.js';
import { makeRig } from '../sculpt/rig.js';
import { FACE_GLSL, LINES_GLSL, faceUniforms } from './facerig.js';
import { poreU, makePores, PORE_GLSL } from './pores.js';

const lin = (r, g, b) => [Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2)];
// kind: 0 smooth, 1 woven, 2 rubber/leather, 3 skin, 4 hair, 5 raw flesh, 6 plastic film (Tyvek)
export const TABLES = {
  soldier: [ // charcoal against white salt
    { c: lin(10, 12, 14), r: 0.06, k: 0 }, { c: lin(70, 74, 78), r: 0.9, k: 9 }, { c: lin(27, 27, 28), r: 0.6, k: 2 }, { c: lin(34, 34, 35), r: 0.72, k: 2 },
    { c: lin(44, 47, 50), r: 0.86, k: 9 }, { c: lin(58, 61, 64), r: 0.5, k: 0 }, { c: lin(25, 26, 27), r: 0.38, k: 0 }, { c: lin(214, 212, 200), r: 0.6, k: 1 },
  ],
  zombie: [
    { c: lin(142, 136, 116), r: 0.52, k: 3 }, { c: lin(122, 126, 128), r: 0.9, k: 1 }, { c: lin(50, 54, 66), r: 0.92, k: 1 }, { c: lin(38, 34, 31), r: 0.6, k: 2 },
    { c: lin(30, 25, 22), r: 0.6, k: 4 }, { c: lin(84, 18, 15), r: 0.26, k: 5 }, { c: lin(172, 154, 116), r: 0.36, k: 0 }, { c: lin(186, 184, 168), r: 0.12, k: 0 },
  ],
};

const slot = Array.from({ length: 8 }, () => ({ c: [0.2, 0.2, 0.2], r: 0.6, k: 0 }));
TABLES.jonah = slot.map((t) => ({ ...t })); TABLES.marcus = slot.map((t) => ({ ...t }));
// who he is: age, suit, helmet, skin, hair, iris, number
TABLES.jonah.who = { old: 0.15, suit: [0.086, 0.118, 0.122], hat: [0.50, 0.49, 0.45], skin: [0.300, 0.190, 0.138], hair: [0.058, 0.040, 0.029], iris: [0.060, 0.030, 0.014], no: '31' };
TABLES.marcus.who = { old: 1.0, suit: [0.118, 0.140, 0.132], hat: [0.42, 0.135, 0.030], skin: [0.400, 0.235, 0.172], hair: [0.155, 0.148, 0.138], iris: [0.062, 0.080, 0.083], no: '08' };
{ // above ground. Same two faces, plus the people who stay up there
  const W = (o) => slot.map((t) => ({ ...t })), mk = (n, who) => { TABLES[n] = W(); TABLES[n].who = { mouth: 1, coat: n !== 'jonah0', ...who }; }; const J = TABLES.jonah.who, K = TABLES.marcus.who;
  J.open = 1.0; K.open = 0.84; J.lips = [8.4, 10.0]; K.lips = [6.0, 8.0]; mk('jonah0', { ...J, civil: 1, suit: [0.235, 0.225, 0.195], trs: [0.060, 0.058, 0.055], hat: [0.1, 0.1, 0.1], cloth: 0, mouth: 1 }); mk('marcus0', { ...K, mouth: 1 });
  mk('irena', { lips: [7.6, 9.4], open: 1.04, old: 0.62, fem: 1, civil: 1, skin: [0.420, 0.270, 0.200], hair: [0.068, 0.041, 0.025], iris: [0.066, 0.068, 0.041], suit: [0.20, 0.070, 0.055], trs: [0.045, 0.045, 0.050], hat: [0.185, 0.165, 0.125], cloth: 2 });
  mk('holt', { lips: [6.6, 8.6], open: 0.9, old: 0.9, civil: 1, skin: [0.380, 0.235, 0.180], hair: [0.085, 0.080, 0.072], iris: [0.045, 0.055, 0.060], suit: [0.33, 0.325, 0.30], trs: [0.035, 0.036, 0.040], hat: [0.048, 0.052, 0.060], cloth: 0 });
  mk('man1', { lips: [10.2, 11.4], open: 0.9, old: 0.2, civil: 1, skin: [0.135, 0.078, 0.052], hair: [0.010, 0.009, 0.009], iris: [0.035, 0.018, 0.010], suit: [0.095, 0.120, 0.150], trs: [0.090, 0.082, 0.068], hat: [0.180, 0.160, 0.120], cloth: 1 });
  mk('man2', { lips: [7.0, 9.0], open: 0.9, old: 0.7, civil: 1, skin: [0.400, 0.250, 0.185], hair: [0.120, 0.075, 0.035], iris: [0.070, 0.105, 0.115], suit: [0.100, 0.120, 0.080], trs: [0.055, 0.060, 0.072], hat: [0.172, 0.155, 0.118], cloth: 2 });
  mk('woman1', { lips: [9.4, 10.6], open: 1.04, old: 0.15, fem: 1, civil: 1, skin: [0.290, 0.165, 0.105], hair: [0.014, 0.011, 0.010], iris: [0.045, 0.024, 0.012], suit: [0.250, 0.235, 0.205], trs: [0.060, 0.050, 0.046], hat: [0.178, 0.158, 0.120], cloth: 1 });
}
export const COLOR_FN = /* glsl */ `
float n3v(vec3 p) { return texture(tNoise, p).r; }
vec4 n4v(vec3 p) { return texture(tNoise, p); }
`;

const prints = {};
export function print(text) { // lettering sewn or sprayed on a back
  if (prints[text]) return prints[text]; const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 218px "Noto Sans JP","Hiragino Sans","Yu Gothic","Noto Sans CJK JP","IPAGothic",sans-serif'; g.fillText(text, 512, 136, 1000);
  const t = prints[text] = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const CAMO = `float vh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(vh(i), vh(i + vec3(1, 0, 0)), f.x), mix(vh(i + vec3(0, 1, 0)), vh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(vh(i + vec3(0, 0, 1)), vh(i + vec3(1, 0, 1)), f.x), mix(vh(i + vec3(0, 1, 1)), vh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 camo(vec3 c, vec3 b, float s) { b = floor(b * 130.0) / 130.0; float a1 = vn3(b * vec3(11.0, 8.0, 11.0) + s) + vn3(b * 31.0 + s) * 0.35, a2 = vn3(b * vec3(13.0, 9.0, 13.0) + 7.0 + s) + vn3(b * 37.0) * 0.35; c = mix(c, c * 0.36, step(0.78, a1)); return mix(c, c * 2.15 + 0.008, step(0.86, a2)); }
`;
// uGone 0..1: how much of somebody is let through, pixel by pixel, when the lens stands too close behind them
export const dissolve = (f) => f.replace('#include <common>', '#include <common>\nuniform float uGone;').replace('#include <clipping_planes_fragment>', `if (uGone > 0.004 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFr * 1.3) < uGone * 1.02) discard;
#include <clipping_planes_fragment>`);
export function skinMaterial(table, noise, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0 });
  const u = {
    uTabA: { value: table.map((t) => new THREE.Vector4(...t.c, t.r)) },
    uTabK: { value: table.map((t) => t.k) },
    tNoise: { value: noise },
    uEmit: { value: new THREE.Color(...(opts.emit || [0, 0, 0])) },
    uBlood: { value: opts.blood ?? 0 }, uWet: { value: opts.wet ?? 0.0 }, uGrime: { value: opts.grime ?? 1 },
    uGone: { value: 0 }, uSplat: { value: 0 }, uTear: { value: new THREE.Vector4(0, 0, 0, 0) }, uCivil: { value: opts.civil ? 1 : 0 }, uArmy: { value: table === TABLES.soldier ? 1 : 0 }, tPrint: { value: print(table.who?.no || '0') }, uGaze: { value: new THREE.Vector3(0, 0, 1) },
  };
  const who = opts.live ? table.who : null; if (who) makePores(); if (who) Object.assign(u, { ...scanU, ...poreU, ...faceUniforms(), uWho: { value: new THREE.Vector2(who.old, opts.seed || 1) }, uSuit: { value: new THREE.Color(...who.suit) }, uHat: { value: new THREE.Color(...who.hat) }, uSkin: { value: new THREE.Color(...who.skin) }, uHair: { value: new THREE.Color(...who.hair) }, uIris: { value: new THREE.Color(...who.iris) }, uCut: { value: new THREE.Vector2(0, 0) }, uTrs: { value: new THREE.Color(...(who.trs || [0, 0, 0])) }, uCloth: { value: new THREE.Vector2(who.cloth || 0, 0) }, uMouth: { value: who.mouth ? 1 : 0 }, uFem: { value: who.fem ? 1 : 0 }, ...foldUniforms(who.civil ? (who.coat ? (who.fem ? 'coatF' : 'coatM') : 'shirt') : who.old > 0.9 ? 'suitB' : 'suitA') });
  const arm = table === TABLES.soldier; if (arm) Object.assign(u, { ...scanU, ...foldUniforms('suitA') });
  if (who?.civil) m.defines = { ...m.defines, CIVIL: 1 };
  const dead = opts.dead; if (dead) Object.assign(u, { ...scanU, ...foldUniforms('rag'), uSeed: { value: dead } });
  if (who) { u.uOpen.value = who.open ?? 1; u.uLip = { value: new THREE.Vector2(...(who.lips || [8.6, 10])).multiplyScalar(0.001) }; } m.userData.u = u;
  const key2 = (opts.live && table.who?.civil ? 'civil' : '') + (opts.live && table.who?.fem ? 'fem' : ''); m.customProgramCacheKey = () => key2 + 'game-skin' + (who ? 'live' : dead ? 'dead' : arm ? 'arm' : opts.key || ''); { const H = makeRig().J.head; m.defines = { ...(m.defines || {}), EYEY: (H.y + 0.0835).toFixed(5), EYEZ: (H.z + 0.0662).toFixed(5) }; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aMatA; attribute vec4 aMatB; attribute vec4 aEx; attribute float aAO; ${dead ? 'uniform float uSeed;\n' + PERSON_GLSL : ''}${who ? FACE_GLSL : ''}
varying vec4 vMA; varying vec4 vMB; varying vec4 vEx; varying vec4 vBind; varying vec3 vBN;`)
      .replace('#include <beginnormal_vertex>', who ? `#include <beginnormal_vertex>
vec3 fP = position; { vec3 fq = position - vec3(0.0, 1.605, 0.0); float fk = max(aMatA.x, step(0.5, aEx.w) * step(1.66, position.y)); if (fk > 0.02 && fq.y > -0.046 && fq.y < 0.165 && fq.z > 0.0) {
  float la = step(0.5, aEx.w) * step(1.66, position.y); vec3 p0 = faceMove(fq, la), t1 = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(normal, t1), fa = faceMove(fq + t1 * 0.0008, la) - p0, fbb = faceMove(fq + t2 * 0.0008, la) - p0, nn = cross(fa, fbb); float nl = length(nn);
  fP = position + (p0 - fq) * fk; if (nl > 1e-9) { nn /= nl; float ag = dot(nn, normal); objectNormal = normalize(mix(normal, nn, fk * smoothstep(-0.1, 0.35, ag))); } } }` : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${who ? 'transformed = fP; if (aEx.w < 0.5) transformed -= normal * ' + (who.fem ? '0.0012' : '0.0022') + ' * smoothstep(0.3, 0.9, aMatB.x) * step(1.55, position.y); /* the strands stand on a coarser head: this one stays under it */' : ''} vBN = normal; ${dead ? 'transformed = person(position, normal, uSeed);' : ''} vMA = aMatA; vMB = aMatB; vEx = aEx; vBind = vec4(position, aAO);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler3D;
varying vec4 vMA; varying vec4 vMB; varying vec4 vEx; varying vec4 vBind;
uniform vec4 uTabA[8]; uniform float uTabK[8]; uniform sampler3D tNoise; uniform vec3 uEmit; uniform float uBlood, uWet, uGrime, uSplat; uniform vec4 uTear; uniform float uCivil; uniform sampler2D tPrint; uniform vec3 uGaze;   // gaze x, y, eyelid opening
float gRgh, gSSS, gAO; vec2 gGrad = vec2(0.0); uniform float uArmy;
${CAMO}
${COLOR_FN}
${who ? 'precision highp sampler2DArray; uniform vec2 uWho, uCut; uniform vec3 uTrs; uniform vec2 uCloth; uniform vec2 uLip; uniform float uMouth, uFem; uniform vec3 uSuit, uHat, uSkin, uHair, uIris; varying vec3 vBN; float gEye;\n' + SCAN_GLSL + 'float bell(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }\nuniform vec4 uFace[5]; uniform float uOpen; float fb(float x, float w) { x /= w; return exp(-x * x); } float fs(float a, float b, float x) { return smoothstep(a, b, x); }\n' + PORE_GLSL + LINES_GLSL + LIVE_GLSL : arm ? 'precision highp sampler2DArray; varying vec3 vBN; float gEye;\n' + SCAN_GLSL + TROOP_GLSL : dead ? 'precision highp sampler2DArray; uniform float uSeed; varying vec3 vBN; float gEye;\n' + SCAN_GLSL + PERSON_GLSL + DEAD_GLSL : ''}
vec3 bumpN(vec3 sp, vec3 n, float h, float fd) {
  vec3 sx = dFdx(sp), sy = dFdy(sp);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * ((dFdx(h) + gGrad.x) * r1 + (dFdy(h) + gGrad.y) * r2);
  float gm = length(g), gk = 1.15 * abs(det); if (gm > gk) g *= gk / gm;   // where a bent joint squeezes the skin, a fold must not turn into black specks
  vec3 r = abs(det) * n - g; float l = dot(r, r); return l > 1e-24 && l < 1e24 ? r * inversesqrt(l) : n;
}
float gH;
`)
      .replace('#include <color_fragment>', who ? `{ vec3 bp = vBind.xyz; Live L = live(bp, vMA, vMB, vEx, clamp(vBind.w, 0.0, 1.0), normalize(vBN), length(fwidth(bp)), dFdx(bp), dFdy(bp)); diffuseColor.rgb = L.c; gRgh = L.r; gH = L.h; gSSS = max(0.0, L.sss); gEye = L.eye; gGrad = L.g; gAO = (vMB.w > 0.5 ? (vEx.w > 0.5 ? 1.0 : 0.9) : mix(clamp(vBind.w, 0.0, 1.0), 0.30 + 0.70 * clamp(vBind.w, 0.0, 1.0), gFuzz)) * gOcc; /* a seam is a groove a thread deep, not a line drawn in ink */ }` : arm ? `{ vec3 bp = vBind.xyz; Live L = troop(bp, vMA, vMB, vEx, clamp(vBind.w, 0.0, 1.0), normalize(vBN), length(fwidth(bp)), dFdx(bp), dFdy(bp)); diffuseColor.rgb = L.c; gRgh = L.r; gH = L.h; gSSS = 0.0; gEye = 0.0; gGrad = L.g; gAO = clamp(vBind.w, 0.0, 1.0); }` : dead ? `{ vec3 bp = vBind.xyz; Dead D = dead(bp, uSeed, vMA, vMB, vEx, normalize(vBN), length(fwidth(bp)), dFdx(bp), dFdy(bp)); diffuseColor.rgb = D.c; gRgh = clamp(D.r, 0.05, 1.0); gH = D.h; gGrad = D.g; gSSS = vMA.x * 0.3; gEye = 0.0; gAO = clamp(vBind.w, 0.0, 1.0); }` : `
{
  vec3 bp = vBind.xyz;
  float w[8] = float[8](vMA.x, vMA.y, vMA.z, vMA.w, vMB.x, vMB.y, vMB.z, vMB.w);
  vec3 alb = vec3(0.0); float rg = 0.0, woven = 0.0, rubber = 0.0, skin = 0.0, hair = 0.0, flesh = 0.0, film = 0.0, live = 0.0, eye = 0.0, coat = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = w[i]; if (a < 0.004) continue;
    alb += a * uTabA[i].rgb; rg += a * uTabA[i].a;
    float k = uTabK[i];
    woven += a * float(k == 1.0); rubber += a * float(k == 2.0); skin += a * float(k == 3.0); hair += a * float(k == 4.0); flesh += a * float(k == 5.0); film += a * float(k == 6.0); live += a * float(k == 7.0); eye += a * float(k == 8.0); coat += a * float(k == 9.0);
  }
  vec4 nA = n4v(bp * 2.3), nB = n4v(bp * 9.0 + 0.31), nC = n4v(bp * 31.0 + 0.7);
  float px = length(fwidth(bp));                 // detail fades out before it can shimmer
  float fine = 1.0 - smoothstep(0.0004, 0.0012, px), mid = 1.0 - smoothstep(0.003, 0.012, px);
  gH = 0.0;
  gH += woven * fine * (sin(bp.x * 1500.0 + bp.z * 700.0) * sin(bp.y * 1500.0) * 0.00022 + nC.g * 0.0009);
  gH += film * mid * (abs(n3v(bp * vec3(5.0, 3.4, 5.0) + nA.g * 0.35) - 0.5) * 0.0052 + abs(nB.r - 0.5) * 0.0009);   // crinkled sheet
  gH += rubber * mid * (nC.b * 0.0006);
  gH += skin * mid * (nC.b * 0.0011 + nB.b * 0.0012);
  gH += hair * mid * sin(bp.x * 900.0 + bp.z * 500.0 + nB.r * 14.0) * 0.0007;
  gH += flesh * mid * (nC.b * 0.0042 + nB.g * 0.003);
  alb *= 0.86 + 0.28 * nA.r;
  // skin: livid patches and veins
  alb = mix(alb, alb * vec3(0.80, 0.86, 0.80), skin * smoothstep(0.42, 0.62, nA.g));
  alb = mix(alb, vec3(0.105, 0.055, 0.07), skin * smoothstep(0.55, 0.8, nB.r) * 0.45);
  float vein = 1.0 - smoothstep(0.0, 0.055, abs(n3v(bp * 4.6 + 0.2) - 0.5));
  alb = mix(alb, vec3(0.05, 0.055, 0.075), skin * vein * 0.4);
  alb = mix(alb, alb * (0.5 + nC.g), flesh * 0.8);
  if (uCivil > 0.5) { // living skin: blood under it, pores, stubble; eyes drawn from the ball's own centre
    gH += live * mid * (nC.b * 0.00042 + n3v(bp * 90.0) * 0.00025);
    alb = mix(alb, alb * vec3(1.04, 0.80, 0.74), live * smoothstep(0.35, 0.7, nA.g) * 0.55); alb = mix(alb, alb * vec3(0.92, 0.42, 0.40), live * vEx.r * 0.85); alb = mix(alb, alb * vec3(0.52, 0.56, 0.60), live * vEx.a * (0.45 + 0.75 * n3v(bp * vec3(150.0, 60.0, 150.0)))); rg = mix(rg, 0.36, live * vEx.r * 0.5);
    if (eye > 0.35 && bp.y > 1.50) {
      vec3 ec = vec3(sign(bp.x) * 0.0312, EYEY, EYEZ); vec3 e = normalize(bp - ec); vec2 g = e.xy - uGaze.xy; float r = length(g);
      float ir = 1.0 - smoothstep(0.43, 0.47, r), pu = 1.0 - smoothstep(0.17, 0.20, r), an = atan(g.y, g.x); vec3 iris = mix(vec3(0.035, 0.018, 0.010), vec3(0.11, 0.055, 0.028), smoothstep(0.18, 0.4, r) * (0.55 + 0.45 * sin(an * 31.0 + nC.r * 6.0))); iris *= 1.0 - smoothstep(0.38, 0.46, r) * 0.7;
      alb = mix(vec3(0.62, 0.57, 0.53) * (1.0 - 0.35 * smoothstep(0.5, 1.0, abs(e.x))), iris, ir); alb = mix(alb, vec3(0.004), pu); alb *= 0.55 + 0.45 * smoothstep(0.46, 0.05, e.y); rg = 0.07; live = 0.0;
    }
  }
  if (uArmy > 0.5) { alb = mix(alb, camo(alb, bp, 1.0), coat); gH += coat * (fine * sin((bp.x + bp.y) * 2100.0) * 0.0002 + mid * nC.g * 0.0012); } else if (coat > 0.01) { // work coat: twill, seams with their stitching, company print
    gH += coat * fine * (sin((bp.x + bp.y) * 2100.0 + bp.z * 900.0) * 0.00020 + nC.g * 0.0006); float ax = abs(bp.x), back = step(bp.z, -0.02);
    float s1 = abs(bp.y - (1.405 + ax * ax * 1.2)), s2 = abs(ax - (0.118 + (bp.y - 1.1) * 0.05)); float sd = min(mix(1.0, s1, back * step(ax, 0.19)), mix(1.0, s2, back * step(1.0, bp.y) * step(bp.y, 1.405))); sd = min(sd, abs(bp.y - 0.979)); float w1 = max(px, 0.0006);
    gH -= coat * (1.0 - smoothstep(0.0009, 0.0026, sd)) * 0.0016 * mid; float st = (1.0 - smoothstep(0.0, w1, abs(sd - 0.0045) - 0.0004)) * step(0.35, fract((ax * 1.0 + bp.y) * 260.0)) * fine; alb = mix(alb, alb * 1.5, coat * st * 0.7); alb *= 1.0 - coat * (1.0 - smoothstep(0.0, 0.0022 + px, sd)) * 0.35;
    alb = mix(alb, alb * 1.18, coat * smoothstep(0.55, 0.9, vBind.w) * smoothstep(0.5, 0.75, nB.r) * 0.5);
    vec2 pu = vec2(0.5 - bp.x / 0.27, (bp.y - 1.318) / 0.0675); if (back > 0.5 && pu.x > 0.0 && pu.x < 1.0 && pu.y > 0.0 && pu.y < 1.0) { float ink = texture2D(tPrint, pu).a * smoothstep(0.25, 0.5, nC.r + 0.25); alb = mix(alb, vec3(0.66, 0.66, 0.62), ink * coat * 0.9); }
  }
  // grime settles low, in cavities and where noise says so
  float cav = 1.0 - clamp(vBind.w, 0.0, 1.0);
  float gr = clamp(vEx.g * uGrime * (0.45 + nB.g * 1.1) + cav * 0.45 * uGrime, 0.0, 1.0);
  gr = smoothstep(0.22, 0.95, gr);
  alb = mix(alb, vec3(0.050, 0.040, 0.029), gr * 0.82);
  rg = mix(rg, 0.93, gr * 0.7);
  // blood: dried brown at the edge, wet and dark where thick
  float bl = clamp(vEx.b * uBlood + uSplat * smoothstep(0.0, 0.07, bp.z) * smoothstep(1.02, 1.5, bp.y + (nA.r - 0.5) * 0.5) * (smoothstep(0.60, 0.74, nC.r) + smoothstep(0.62, 0.76, nB.b)), 0.0, 1.0);
  if (uTear.w > 0.0) { // cloth ripped open: ragged lips, skin and blood underneath
    vec3 td = bp - uTear.xyz, tx = vec3(sign(uTear.x) * 0.669, -0.743, 0.0); float tl = dot(td, tx); vec3 tc = td - tx * tl; float ta = length(vec2(tl * 0.42, length(tc))) + (nB.r - 0.5) * 0.012 + (nC.g - 0.5) * 0.009, op = (1.0 - smoothstep(0.0165, 0.0185, ta)) * uTear.w, lip = (1.0 - smoothstep(0.019, 0.026, ta)) * uTear.w;
    alb = mix(alb, vec3(0.07, 0.018, 0.012), lip * 0.6); alb = mix(alb, vec3(0.20, 0.085, 0.055), op); film *= 1.0 - op; bl = max(bl, op * (0.52 + nB.g * 0.5)); bl = max(bl, uTear.w * (1.0 - smoothstep(0.018, 0.052, ta + (nA.g - 0.5) * 0.03)) * 0.86); gH -= op * 0.004;
  }
  float bk = smoothstep(0.34, 0.62, bl + (nB.g - 0.5) * 0.7);
  alb = mix(alb, mix(vec3(0.062, 0.010, 0.006), vec3(0.028, 0.0022, 0.0018), smoothstep(0.55, 0.95, bl)), bk * 0.93);
  rg = mix(rg, mix(0.6, 0.2, smoothstep(0.6, 1.0, bl)), bk);
  rg = mix(rg, rg * 0.5, uWet);
  diffuseColor.rgb = alb;
  gRgh = clamp(rg + (nC.r - 0.5) * 0.12, 0.05, 1.0);
  gSSS = max(skin, live) * (1.0 - bk);
  gAO = clamp(vBind.w, 0.0, 1.0);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRgh;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(-vViewPosition, normal, gH, faceDirection);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${who?.civil ? '' : 'totalEmissiveRadiance += uEmit * vEx.r * smoothstep(0.5, 0.9, vMB.z + vMB.w);'}`)
      .replace('#include <aomap_fragment>', `
reflectedLight.indirectDiffuse *= mix(vec3(gAO), pow(vec3(max(gAO, 0.02)), vec3(0.42, 0.78, 0.90)), clamp(gSSS, 0.0, 1.0)); reflectedLight.indirectSpecular *= gAO * gAO;   /* in a fold of skin it is red, not black: the light comes through from both sides */
reflectedLight.directDiffuse *= mix(1.0, gAO, 0.55); reflectedLight.directSpecular *= mix(1.0, gAO, 0.8);
reflectedLight.directDiffuse *= 1.0 + gSSS * vec3(0.10, 0.04, 0.03);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a = ${who ? 'gFine > 0.5 ? 0.42 : 0.5' : '0.5'};`);   // tells the frame builder that this moves by itself
    sh.fragmentShader = dissolve(sh.fragmentShader);
    patchLamps(sh, { ao: 'gAO', fade: true, sss: !!who, fill: who ? 0.38 : dead ? 0.15 : 0.30 });
  };
  return m;
}
