// Performances layered over the walking body: what the dead do, how troopers carry a rifle.
import * as THREE from 'three';
import { DEAD_STYLE, HUMAN_STYLE } from './body.js';
import { noise2 } from '../../core/rng.js';

const V = () => new THREE.Vector3(), Qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const a = V(), b = V(), c = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), e = new THREE.Euler();

// rifle pose relative to the chest: grip offset (left, up, fwd), yaw/pitch/roll of the barrel (deg)
export const RIFLE = { low: { o: [-0.10, -0.20, 0.27], r: [38, 34, -8] }, ready: { o: [-0.10, -0.06, 0.30], r: [10, 16, 0] }, aim: { o: [-0.085, 0.115, 0.30], r: [2, 0, 0] }, down: { o: [-0.085, 0.09, 0.33], r: [2, 33, 0] } };
export function holdRifle(body, p, aimYaw = 0, aimPitch = 0) {
  const D = Math.PI / 180, y = body.yaw + p.r[0] * D + aimYaw;
  body.boneWorld('chest', a); const s = Math.sin(body.yaw), k = Math.cos(body.yaw);
  c.set(a.x + k * p.o[0] + s * p.o[2], a.y + 0.1 + p.o[1], a.z - s * p.o[0] + k * p.o[2]);
  q.setFromEuler(e.set(p.r[1] * D + aimPitch, y, p.r[2] * D, 'YXZ'));
  const R = body.hand.R, L = body.hand.L;
  R.q = (R.q || new THREE.Quaternion()).copy(q).multiply(Qx); R.p.copy(c); R.w = 1; R.grip = 0.78; R.pole = (R.pole || V()).set(-k * 0.7 - s * 0.35, -0.75, s * 0.7 - k * 0.35);
  // support hand under the fore-end, palm up
  const X = V().set(0, -1, 0).applyQuaternion(q), Y = V().set(1, 0, 0).applyQuaternion(q), Z = V().set(0, 0, 1).applyQuaternion(q);
  L.q = (L.q || new THREE.Quaternion()).setFromRotationMatrix(m.makeBasis(X, Y, Z)); L.p.copy(c).addScaledVector(Z, 0.33).addScaledVector(X, 0.012); L.w = 1; L.grip = 0.62; L.pole = (L.pole || V()).set(k * 0.35, -1, -s * 0.35);
}

const n = (t, s) => noise2(t, s), smooth01 = (v) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };
// pelvis at height h above the floor, each boot [sideways, forward] of it
const sit = (b1, h, L, R) => { b1.hipOff.set(0, h - (b1.P.hipY - 0.014), 0); b1.stand.L = L; b1.stand.R = R; b1.look.w = 0; };
export function reach(body, t, k, up, seed) {
  // arms thrown up / out toward whatever made the noise, fingers clawing
  const A = body.add, w = k;
  for (const [s, i] of [['L', 1], ['R', -1]]) {
    const f = n(t * 1.9 + seed, i * 3) * 26, g = Math.sin(t * (3.1 + i * 0.4) + seed + i) * 14;
    A['clav' + s] = [0, 0, i * 16 * w * up]; A['uarm' + s] = [-(up * 142 + (1 - up) * 78 + f) * w, i * 8 * w, i * (6 + g * 0.4) * w]; A['farm' + s] = [(-18 + g) * w + 6 * w, 0, 0]; A['hand' + s] = [-24 * w + f * 0.5, 0, 0];
    body.hand[s].grip = 0.32 + 0.3 * Math.sin(t * 4.3 + i + seed);
  }
  body.look.pitch = -0.75 * up * w; A.chest = [-13 * up * w, n(t, seed) * 10, n(t * 1.3, seed + 4) * 6]; A.sp2 = [-7 * up * w, 0, 0]; body.jaw = 0.4 + 0.6 * Math.max(0, n(t * 2.2, seed + 9)) * w;
}
export const DEAD_CLIPS = [
  { style: DEAD_STYLE, seed: 1, pose: (b1, t) => { b1.jaw = 0.4; b1.look.pitch = 0.35; b1.add.head = [10, 0, n(t * 0.5, 1) * 14]; } },
  { style: { ...DEAD_STYLE, sway: 3.4 }, seed: 4, pose: (b1, t) => { b1.look.yaw = n(t * 0.7, 3) * 0.9; b1.jaw = 0.7; b1.add.uarmL = [-24 + n(t, 2) * 18, 0, 6]; } },
  { style: DEAD_STYLE, seed: 7, pose: (b1) => { b1.vel.set(0, 0, 0.55); b1.jaw = 0.5; } },
  { style: DEAD_STYLE, seed: 9, pose: (b1, t) => reach(b1, t, 1, 1, 2) },
  { style: { ...DEAD_STYLE, sway: 4 }, seed: 12, pose: (b1, t) => { reach(b1, t * 1.25, 1, 0.82, 11); b1.look.yaw = n(t, 5) * 0.4; } },
  { style: { ...DEAD_STYLE, sway: 4 }, seed: 15, pose: (b1, t) => { reach(b1, t * 1.3, 1, 0.35, 23); b1.vel.set(0, 0, 0.35); b1.crouchT = 0.25; } },
  // hauling itself up over the others
  { style: { ...DEAD_STYLE, sway: 3 }, seed: 18, pose: (b1, t) => { const s = Math.sin(t * 3.14159); reach(b1, t, 1, 0.75, 31); b1.crouchT = 0.75 + 0.2 * s; b1.add.uarmL[0] -= 26 * s; b1.add.uarmR[0] += 26 * s; b1.add.hips = [26, 0, s * 9]; } },
  // falling
  { style: { ...DEAD_STYLE, sway: 3 }, seed: 21, pose: (b1, t) => { reach(b1, t * 2.4, 1, 0.7, 41); b1.add.thighL = [-30, 0, 0]; } },
];
// Behind bars. The bars stand BAR ahead of the front row; whoever is there is being pushed from behind.
export const BAR = 0.36;
const put = (b1, s, x, y, z, grip, px, py) => { const h = b1.hand[s]; h.q = null; h.w = 1; h.grip = grip; h.p.set(x, y, z).add(b1.pos); h.pole = (h.pole || V()).set(px, py, -0.35); };
const gnash = (t, s) => { const v = n(t * 2.6, s) * 2.2 + 0.35; return Math.max(0, Math.min(1, v)); };
const shove = (t, s) => Math.max(0, Math.sin(t * 5.2 + s + n(t * 0.9, s) * 3)) ** 3;
const at = (b1, l, r, lean) => { b1.stand.L = l; b1.stand.R = r; b1.add.hips = [lean * 0.45, 0, 0]; b1.add.sp1 = [lean * 0.25, 0, 0]; b1.add.sp2 = [lean * 0.2, 0, 0]; };
export const CAGE_CLIPS = [
  // 0: hanging on to the bars with both fists, face jammed into the gap
  { style: { ...DEAD_STYLE, sway: 2.4 }, seed: 61, pose: (b1, t) => { const k = shove(t, 1); b1.crouchT = 0.14; at(b1, [0.02, -0.02], [0.04, -0.26], 13 + k * 4); b1.hipOff.z = 0.05 + k * 0.05; put(b1, 'L', 0.19, 1.36 + n(t * 0.6, 1) * 0.03, BAR - 0.01, 0.92, 0.9, -0.8); put(b1, 'R', -0.15, 1.20, BAR - 0.01, 0.92, -0.9, -0.8); b1.add.neck = [-7, n(t * 1.2, 2) * 12, 0]; b1.add.head = [-9 - k * 5, n(t * 1.7, 3) * 12, n(t * 1.3, 4) * 16]; b1.jaw = gnash(t, 1); } },
  // 1: one arm through to the shoulder, cheek against the steel, feeling for something
  { style: { ...DEAD_STYLE, sway: 2.0 }, seed: 64, pose: (b1, t) => { at(b1, [0.03, -0.20], [0.03, 0.04], 11); b1.hipOff.z = 0.07; b1.add.chest = [4, 30, 0]; const c = Math.max(0, n(t * 1.9, 5) * 2); put(b1, 'R', -0.16 + n(t * 1.1, 1) * 0.30, 1.27 + n(t * 1.4, 2) * 0.24, BAR + 0.46 + n(t * 0.9, 3) * 0.10, 0.15 + c * 0.7, -0.5, -0.9); put(b1, 'L', 0.20, 1.47, BAR - 0.01, 0.92, 0.9, -0.7); b1.add.neck = [-4, -36, 6]; b1.add.head = [-6, -26, 12 + n(t, 4) * 8]; b1.jaw = gnash(t, 7) * 0.8; } },
  // 2: both arms out between the bars, clawing at the air in turn
  { style: { ...DEAD_STYLE, sway: 3.0 }, seed: 67, pose: (b1, t) => { const k = shove(t, 4), a1 = Math.sin(t * 3.14159), a2 = Math.sin(t * 3.14159 + 2.2); b1.crouchT = 0.10; at(b1, [0.02, 0.02], [0.03, -0.24], 14); b1.hipOff.z = 0.05 + k * 0.04; put(b1, 'L', 0.17 + n(t * 1.3, 8) * 0.16, 1.33 + a1 * 0.12, BAR + 0.34 + a1 * 0.14, 0.3 + 0.35 * a2, 0.6, -0.9); put(b1, 'R', -0.17 + n(t * 1.2, 9) * 0.16, 1.24 + a2 * 0.14, BAR + 0.34 + a2 * 0.14, 0.3 + 0.35 * a1, -0.6, -0.9); b1.add.neck = [-10, 0, 0]; b1.add.head = [-12 + a1 * 5, n(t * 1.5, 6) * 16, n(t, 7) * 14]; b1.jaw = 0.4 + 0.6 * gnash(t, 3); } },
  // 3: worn out on its feet: forehead on the bars, one hand still hooked over the rail
  { style: { ...DEAD_STYLE, sway: 1.6, jerk: 0.5 }, seed: 70, pose: (b1, t) => { at(b1, [0.02, -0.06], [0.05, -0.16], 15); b1.hipOff.z = 0.03; put(b1, 'L', 0.15, 1.10, BAR - 0.02, 0.8, 0.9, -0.9); b1.add.neck = [14, 0, 4]; b1.add.head = [12, 8, 7 + n(t * 0.5, 2) * 5]; b1.add.uarmR = [-6 + n(t * 0.4, 3) * 5, 0, 0]; b1.jaw = 0.25 + n(t * 0.6, 4) * 0.2; } },
  // 4: behind the front row: both hands on whoever is there, pushing with the whole body
  { style: { ...DEAD_STYLE, sway: 3.0 }, seed: 73, pose: (b1, t) => { const k = shove(t, 6); b1.crouchT = 0.30; at(b1, [0.03, 0.08], [0.05, -0.34], 17 + k * 7); b1.hipOff.z = 0.02 + k * 0.06; put(b1, 'L', 0.18, 1.33, 0.33 + k * 0.04, 0.35, 0.9, -0.5); put(b1, 'R', -0.18, 1.29, 0.33 + k * 0.04, 0.35, -0.9, -0.5); b1.add.neck = [-12, 0, n(t, 3) * 12]; b1.add.head = [-13, n(t * 1.1, 4) * 20, 0]; b1.jaw = gnash(t, 11); } },
  // 5: nothing to go for; stands and sways
  { style: { ...DEAD_STYLE, sway: 3.2 }, seed: 76, pose: (b1, t) => { b1.stand.L = [0.01, 0.06]; b1.stand.R = [0.04, -0.08]; b1.add.neck = [8, 0, 8]; b1.add.head = [12, n(t * 0.4, 1) * 18, 10 + n(t * 0.5, 2) * 10]; b1.add.uarmL = [4, 0, 2]; b1.add.farmR = [-22, 0, 0]; b1.jaw = 0.35; } },
  // 6: head back, mouth open, listening
  { style: { ...DEAD_STYLE, sway: 2.2, hunch: 9 }, seed: 79, pose: (b1, t) => { b1.stand.R = [0.02, -0.12]; b1.look.yaw = n(t * 0.5, 3) * 1.1; b1.add.neck = [-14, 0, -6]; b1.add.head = [-16 + n(t * 0.9, 5) * 6, 0, -8 + n(t * 0.6, 6) * 12]; b1.add.uarmR = [-16 + n(t * 0.8, 2) * 12, 0, 4]; b1.add.farmR = [-34, 0, 0]; b1.jaw = 0.7 + n(t * 1.6, 7) * 0.3; } },
  // 7: one arm over the shoulders in front
  { style: { ...DEAD_STYLE, sway: 2.8 }, seed: 82, pose: (b1, t) => { const k = shove(t, 9); at(b1, [0.02, 0.04], [0.04, -0.26], 13 + k * 5); put(b1, 'R', -0.10 + n(t * 1.3, 2) * 0.22, 1.60 + n(t * 1.6, 3) * 0.14, 0.52 + n(t, 4) * 0.08, 0.25 + 0.4 * Math.max(0, Math.sin(t * 6.28)), -0.8, -0.5); b1.add.uarmL = [-22, 0, 6]; b1.add.farmL = [-46, 0, 0]; b1.add.neck = [-12, 8, 0]; b1.add.head = [-12, n(t * 1.2, 6) * 18, n(t, 8) * 12]; b1.jaw = gnash(t, 13); } },
];
// the two that take a man somewhere, by their place in the list
export const GO = { walk: 2, run: 13 };
export const TROOP_CLIPS = [
  { style: HUMAN_STYLE, seed: 2, pose: (b1, t) => { b1.look.yaw = n(t * 0.4, 1) * 0.7; b1.look.pitch = 0.25; holdRifle(b1, RIFLE.low); } },
  { style: HUMAN_STYLE, seed: 5, pose: (b1, t) => { b1.look.pitch = 0.5; b1.crouchT = 0.12; b1.add.chest = [8, 0, 0]; holdRifle(b1, RIFLE.down, n(t * 0.35, 2) * 0.16, n(t * 0.3, 8) * 0.06); } },
  { style: HUMAN_STYLE, seed: 8, period: 2 * 1.27 * 1, pose: (b1) => { b1.vel.set(0, 0, 1.2); holdRifle(b1, RIFLE.low); } },
  // down on one knee at a firing slot
  { style: HUMAN_STYLE, seed: 11, pose: (b1, t) => { b1.crouchT = 1.35; b1.add.chest = [14, 0, 0]; b1.look.pitch = 0.32; holdRifle(b1, RIFLE.aim, n(t * 0.3, 2) * 0.2, 0.34 + n(t * 0.25, 8) * 0.05); } },
  // both hands on the spade grips of the heavy gun
  { style: HUMAN_STYLE, seed: 14, pose: (b1, t) => { b1.crouchT = 0.22; b1.add.sp2 = [9, 0, 0]; b1.add.chest = [9, n(t * 0.3, 3) * 6, 0]; b1.look.pitch = 0.3; for (const [s, i] of [['L', 1], ['R', -1]]) { const h = b1.hand[s]; h.w = 1; h.grip = 0.75; h.q = null; h.p.set(i * 0.075, 1.1, 0.52).add(b1.pos); } } },
  // firing from the shoulder
  { style: HUMAN_STYLE, seed: 17, pose: (b1, t) => { const k = Math.max(0, Math.sin(t * Math.PI * 9)) ** 6; b1.crouchT = 0.3; b1.add.chest = [10 - k * 5, 0, 0]; b1.look.pitch = 0.4; holdRifle(b1, { o: [RIFLE.aim.o[0], RIFLE.aim.o[1], RIFLE.aim.o[2] - k * 0.022], r: RIFLE.aim.r }, n(t * 1.2, 2) * 0.10, 0.36 + n(t, 8) * 0.05 - k * 0.02); } },
  // directing: one arm out over the pit, the other at the throat microphone
  { style: HUMAN_STYLE, seed: 20, pose: (b1, t) => { const p = Math.max(0, n(t * 0.5, 4)) * 1.4; b1.look.yaw = n(t * 0.4, 1) * 0.9; b1.look.pitch = 0.2; b1.add.uarmR = [-70 * p, 0, -12 * p]; b1.add.farmR = [-8 * p, 0, 0]; b1.add.uarmL = [-46, 0, 10]; b1.add.farmL = [-104, -26, 0]; b1.hand.L.grip = 0.6; b1.hand.R.grip = 0.15; } },
  // ---- men who have been down here too long
  // 7: sitting on a crate, forearms on the thighs, rifle across the lap; now and then the head comes up
  { style: HUMAN_STYLE, seed: 31, pose: (b1, t) => { const up = smooth01(n(t * 0.55, 3) * 2.4 - 0.5); sit(b1, 0.47, [0.10, 0.40], [0.13, 0.52]); b1.add.sp1 = [14, 0, 2]; b1.add.sp2 = [13, 0, 0]; b1.add.chest = [9, 3, 0]; b1.add.neck = [20 - up * 22, 0, 0]; b1.add.head = [24 - up * 30, n(t * 0.3, 5) * 9, 3]; b1.effort = 0.25; holdRifle(b1, { o: [-0.13, -0.40, 0.25], r: [74, 6, 20] }); } },
  // 8: down on the floor with the back to the rock, one leg out, chin on the chest: asleep
  { style: HUMAN_STYLE, seed: 34, pose: (b1, t) => { sit(b1, 0.155, [0.03, 0.92], [0.06, 0.50]); b1.add.hips = [-10, 0, 0]; b1.add.sp1 = [4, 0, 2]; b1.add.sp2 = [9, 0, 2]; b1.add.chest = [8 + Math.sin(t * 1.6) * 1.6, 0, 3]; b1.add.neck = [26, 6, 8]; b1.add.head = [22, 8, 10]; holdRifle(b1, { o: [-0.05, -0.30, 0.30], r: [14, -76, 0] }); } },
  // 9: shoulders against the wall, boots away from it, weapon hanging
  { style: HUMAN_STYLE, seed: 37, pose: (b1, t) => { b1.hipOff.set(0.01, -0.045, -0.10); b1.stand.L = [0.02, 0.20]; b1.stand.R = [0.0, 0.34]; b1.add.hips = [-5, 0, 2]; b1.add.sp1 = [-5, 0, 0]; b1.add.sp2 = [3, 0, 0]; b1.add.chest = [7, 0, 0]; b1.add.neck = [9, n(t * 0.35, 2) * 24, 0]; b1.add.head = [9, n(t * 0.35, 2) * 16, 2]; holdRifle(b1, { o: [-0.13, -0.33, 0.20], r: [52, 52, -6] }); } },
  // 10: cannot take the eyes off the bars: half turned away, weight on the back foot, flinching at every knock
  { style: HUMAN_STYLE, seed: 41, pose: (b1, t) => { const f = Math.max(0, n(t * 1.3, 6) * 2.6 - 1.15), k = Math.min(1, f); b1.hipOff.set(-0.03, -0.05, -0.05 - k * 0.05); b1.stand.L = [0.03, 0.17]; b1.stand.R = [0.05, -0.17]; b1.crouchT = 0.14 + k * 0.10; b1.add.sp2 = [4 - k * 7, 12, 0]; b1.add.chest = [6 - k * 9, 10, 0]; b1.look.yaw = -0.35; b1.look.pitch = 0.05; b1.add.head = [0, 0, -4]; b1.effort = 0.85; holdRifle(b1, { o: [-0.10, -0.10 + k * 0.05, 0.27 - k * 0.04], r: [-8 + n(t * 3.1, 2) * 3, 16 - k * 12 + n(t * 3.7, 8) * 3, 0] }); } },
  // 11: bent over the table, one fist on it, head down to the radio
  { style: HUMAN_STYLE, seed: 44, pose: (b1, t) => { b1.hipOff.set(0.02, -0.03, -0.06); b1.stand.L = [0.05, 0.06]; b1.stand.R = [0.05, -0.20]; b1.add.hips = [20, 0, 0]; b1.add.sp1 = [12, 0, 0]; b1.add.sp2 = [10, 0, 0]; b1.add.chest = [4, 0, 0]; b1.add.neck = [4, -10, 0]; b1.add.head = [10, -14 + n(t * 0.4, 1) * 8, 6]; holdRifle(b1, { o: [-0.17, -0.40, 0.20], r: [40, 62, 0] }); const L = b1.hand.L; L.q = null; L.p.set(0.20, 0.80, 0.60).add(b1.pos); L.grip = 0.9; L.w = 1; L.pole = (L.pole || V()).set(0.7, -0.2, -0.5); } },
  // 12: one knee down at the foot of a jack, leaning into it, looking up at the frame
  { style: HUMAN_STYLE, seed: 47, pose: (b1, t) => { b1.crouchT = 1.35; b1.add.chest = [16, -8, 0]; b1.look.pitch = -0.45 + n(t * 0.5, 2) * 0.1; b1.look.yaw = 0.15; holdRifle(b1, { o: [-0.20, -0.34, 0.10], r: [30, 48, 0] }); const L = b1.hand.L, w = Math.sin(t * Math.PI) * 0.05; L.q = null; L.p.set(0.10 + w, 0.62 + Math.abs(w) * 0.4, 0.50).add(b1.pos); L.grip = 0.85; L.w = 1; L.pole = (L.pole || V()).set(0.8, -0.5, -0.2); } },
  // double time
  { style: HUMAN_STYLE, seed: 23, period: 2 * 0.72, pose: (b1) => { b1.vel.set(0, 0, 3.1); holdRifle(b1, RIFLE.ready); } },
];

// A plain service rifle, built in its own frame: grip at the origin, barrel +Z, sights +Y.
export function rifleParts(add) {
  add(0, -0.045, -0.012, 0.028, 0.1, 0.038, 0.28); add(0, 0.035, 0.05, 0.042, 0.062, 0.24, 0); add(0, 0.03, 0.29, 0.046, 0.05, 0.27, 0); add(0, 0.076, 0.17, 0.022, 0.012, 0.46, 0);
  add(0, 0.026, -0.2, 0.034, 0.05, 0.24, 0); add(0, 0.0, -0.29, 0.036, 0.13, 0.05, 0.1); add(0, -0.075, 0.11, 0.024, 0.17, 0.058, -0.2); add(0, 0.035, 0.52, 0.018, 0.018, 0.22, 0); add(0, 0.035, 0.63, 0.03, 0.03, 0.07, 0);
  add(0, 0.112, 0.06, 0.038, 0.05, 0.075, 0); add(-0.03, 0.03, 0.34, 0.024, 0.026, 0.085, 0);
}
export function rifleForHorde(rig, handIndex) {
  // merged into the instanced trooper: rigid on the right hand, in the bind pose of that hand
  const p = [], nn = [], id = [], M = rig.M.handR.clone(), R = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.025, -0.075, 0); M.multiply(R);
  const nm = new THREE.Matrix3().setFromMatrix4(M), box = new THREE.Matrix4();
  rifleParts((x, y, z, sx, sy, sz, rx) => {
    const g = new THREE.BoxGeometry(sx, sy, sz); box.makeRotationX(rx).setPosition(x, y, z); const base = p.length / 3;
    for (let i = 0; i < g.attributes.position.count; i++) { a.fromBufferAttribute(g.attributes.position, i).applyMatrix4(box).applyMatrix4(M); b.fromBufferAttribute(g.attributes.normal, i).transformDirection(box).applyMatrix3(nm).normalize(); p.push(a.x, a.y, a.z); nn.push(b.x, b.y, b.z); }
    for (const i of g.index.array) id.push(i + base);
  });
  return { p, nn, id, bone: handIndex };
}
export function withRifle(geo, r) {
  const n0 = geo.attributes.position.count, k = r.p.length / 3, g = new THREE.BufferGeometry(), get = (at, i, c) => at.getComponent(i, c);
  const mk = (name, s, fill) => { const o = new Float32Array((n0 + k) * s), at = geo.attributes[name]; for (let i = 0; i < n0; i++) for (let c2 = 0; c2 < s; c2++) o[i * s + c2] = get(at, i, c2); for (let i = 0; i < k; i++) fill(o, (n0 + i) * s, i); g.setAttribute(name, new THREE.BufferAttribute(o, s)); };
  mk('position', 3, (o, j, i) => o.set(r.p.slice(i * 3, i * 3 + 3), j)); mk('normal', 3, (o, j, i) => o.set(r.nn.slice(i * 3, i * 3 + 3), j)); mk('skinIndex', 4, (o, j) => o.set([r.bone, r.bone, 0, 0], j)); mk('skinWeight', 4, (o, j) => o.set([1, 0, 0, 0], j));
  mk('aMatA', 4, () => {}); mk('aMatB', 4, (o, j) => o.set([0, 0, 1, 0], j)); mk('aEx', 4, () => {}); mk('aAO', 1, (o, j) => { o[j] = 0.9; });
  const far = r.id.map((i) => i + n0); g.setIndex([...geo.index.array, ...far]); if (geo.userData.shade) g.userData.shade = new Uint32Array([...geo.userData.shade, ...far]); return g;
}
