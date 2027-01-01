// Performances layered over the walking body: what the dead do, how troopers carry a rifle.
import * as THREE from 'three';
import { DEAD_STYLE, HUMAN_STYLE } from './body.js';
import { noise2, hash01 } from '../../core/rng.js';
import { gaspClips } from './gasp.js';

const V = () => new THREE.Vector3(), Qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const a = V(), b = V(), c = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), e = new THREE.Euler();

// where the rifle sits in the right hand: its own frame (grip at the origin, barrel +Z, sights +Y) in the frame of that hand
export const IN_HAND = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.025, -0.075, 0);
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
// Behind bars. The bars stand BAR ahead of the front row; whoever is there is being pushed from behind.
export const BAR = 0.36;
const put = (b1, s, x, y, z, grip, px, py) => { const h = b1.hand[s]; h.q = null; h.w = 1; h.grip = grip; h.p.set(x, y, z).add(b1.pos); h.pole = (h.pole || V()).set(px, py, -0.35); };
const gnash = (t, s) => { const v = n(t * 2.6, s) * 2.2 + 0.35; return Math.max(0, Math.min(1, v)); };
// something done now and again and never on a beat: 0..1, there in `up` seconds and gone in `down`, about once in `gap` seconds, some of them left out, no two alike
const burst = (t, s, gap, up, down, often = 0.8) => { let k = 0; const c = Math.floor(t / gap); for (let i = c - Math.ceil((up + down) / gap); i <= c; i++) { if (hash01(i, s, 1) > often) continue; const d = t - (i + 0.8 * hash01(i, s, 2)) * gap, m = 0.5 + 0.5 * hash01(i, s, 3), U = up * (0.8 + 0.5 * hash01(i, s, 4)); if (d > 0) k = Math.max(k, m * (d < U ? smooth01(d / U) : 1 - smooth01((d - U) / down))); } return k; };
const shove = (t, s) => burst(t, s, 0.95, 0.14, 0.55, 0.7);
const at = (b1, l, r, lean) => { b1.stand.L = l; b1.stand.R = r; b1.add.hips = [lean * 0.45, 0, 0]; b1.add.sp1 = [lean * 0.25, 0, 0]; b1.add.sp2 = [lean * 0.2, 0, 0]; };
export const CAGE_CLIPS = [
  // 0: hanging on to the bars with both fists, face jammed into the gap
  { style: { ...DEAD_STYLE, sway: 2.4 }, seed: 61, secs: 3.6, pose: (b1, t) => { const k = shove(t, 1); b1.crouchT = 0.14; at(b1, [0.02, -0.02], [0.04, -0.26], 13 + k * 4); b1.hipOff.z = 0.05 + k * 0.05; put(b1, 'L', 0.19, 1.36 + n(t * 0.6, 1) * 0.03, BAR - 0.01, 0.92, 0.9, -0.8); put(b1, 'R', -0.15, 1.20, BAR - 0.01, 0.92, -0.9, -0.8); b1.add.neck = [-7, n(t * 1.2, 2) * 12, 0]; b1.add.head = [-9 - k * 5, n(t * 1.7, 3) * 12, n(t * 1.3, 4) * 16]; b1.jaw = gnash(t, 1); } },
  // 1: one arm through to the shoulder, cheek against the steel, feeling for something
  { style: { ...DEAD_STYLE, sway: 2.0 }, seed: 64, secs: 3.6, pose: (b1, t) => { at(b1, [0.03, -0.20], [0.03, 0.04], 11); b1.hipOff.z = 0.07; b1.add.chest = [4, 30, 0]; const c = Math.max(0, n(t * 1.9, 5) * 2); put(b1, 'R', -0.16 + n(t * 1.1, 1) * 0.30, 1.27 + n(t * 1.4, 2) * 0.24, BAR + 0.46 + n(t * 0.9, 3) * 0.10, 0.15 + c * 0.7, -0.5, -0.9); put(b1, 'L', 0.20, 1.47, BAR - 0.01, 0.92, 0.9, -0.7); b1.add.neck = [-4, -36, 6]; b1.add.head = [-6, -26, 12 + n(t, 4) * 8]; b1.jaw = gnash(t, 7) * 0.8; } },
  // 2: both arms out between the bars, clawing at the air in turn
  { style: { ...DEAD_STYLE, sway: 3.0 }, seed: 67, secs: 3.6, pose: (b1, t) => { const k = shove(t, 4), a1 = burst(t, 21, 1.0, 0.25, 0.50) * 2 - 0.8, a2 = burst(t, 34, 1.2, 0.28, 0.55) * 2 - 0.8; b1.crouchT = 0.10; at(b1, [0.02, 0.02], [0.03, -0.24], 14); b1.hipOff.z = 0.05 + k * 0.04; put(b1, 'L', 0.17 + n(t * 1.3, 8) * 0.16, 1.33 + a1 * 0.12, BAR + 0.34 + a1 * 0.14, 0.45 - 0.35 * a1, 0.6, -0.9); put(b1, 'R', -0.17 + n(t * 1.2, 9) * 0.16, 1.24 + a2 * 0.14, BAR + 0.34 + a2 * 0.14, 0.45 - 0.35 * a2, -0.6, -0.9); b1.add.neck = [-10, 0, 0]; b1.add.head = [-12 - Math.max(a1, a2) * 5, n(t * 1.5, 6) * 16, n(t, 7) * 14]; b1.jaw = 0.4 + 0.6 * gnash(t, 3); } },
  // 3: worn out on its feet: forehead on the bars, one hand still hooked over the rail
  { style: { ...DEAD_STYLE, sway: 1.6, jerk: 0.5 }, seed: 70, secs: 3.6, pose: (b1, t) => { at(b1, [0.02, -0.06], [0.05, -0.16], 15); b1.hipOff.z = 0.03; put(b1, 'L', 0.15, 1.10, BAR - 0.02, 0.8, 0.9, -0.9); b1.add.neck = [14, 0, 4]; b1.add.head = [12, 8, 7 + n(t * 0.5, 2) * 5]; b1.add.uarmR = [-6 + n(t * 0.4, 3) * 5, 0, 0]; b1.jaw = 0.25 + n(t * 0.6, 4) * 0.2; } },
  // 4: behind the front row: both hands on whoever is there, pushing with the whole body
  { style: { ...DEAD_STYLE, sway: 3.0 }, seed: 73, secs: 3.6, pose: (b1, t) => { const k = shove(t, 6); b1.crouchT = 0.30; at(b1, [0.03, 0.08], [0.05, -0.34], 17 + k * 7); b1.hipOff.z = 0.02 + k * 0.06; put(b1, 'L', 0.18, 1.33, 0.33 + k * 0.04, 0.35, 0.9, -0.5); put(b1, 'R', -0.18, 1.29, 0.33 + k * 0.04, 0.35, -0.9, -0.5); b1.add.neck = [-12, 0, n(t, 3) * 12]; b1.add.head = [-13, n(t * 1.1, 4) * 20, 0]; b1.jaw = gnash(t, 11); } },
  // 5: nothing to go for; stands and sways
  { style: { ...DEAD_STYLE, sway: 3.2 }, seed: 76, secs: 3.6, pose: (b1, t) => { b1.stand.L = [0.01, 0.06]; b1.stand.R = [0.04, -0.08]; b1.add.neck = [8, 0, 8]; b1.add.head = [12, n(t * 0.4, 1) * 18, 10 + n(t * 0.5, 2) * 10]; b1.add.uarmL = [4, 0, 2]; b1.add.farmR = [-22, 0, 0]; b1.jaw = 0.35; } },
  // 6: head back, mouth open, listening
  { style: { ...DEAD_STYLE, sway: 2.2, hunch: 9 }, seed: 79, secs: 3.6, pose: (b1, t) => { b1.stand.R = [0.02, -0.12]; b1.look.yaw = n(t * 0.5, 3) * 1.1; b1.add.neck = [-14, 0, -6]; b1.add.head = [-16 + n(t * 0.9, 5) * 6, 0, -8 + n(t * 0.6, 6) * 12]; b1.add.uarmR = [-16 + n(t * 0.8, 2) * 12, 0, 4]; b1.add.farmR = [-34, 0, 0]; b1.jaw = 0.7 + n(t * 1.6, 7) * 0.3; } },
  // 7: one arm over the shoulders in front
  { style: { ...DEAD_STYLE, sway: 2.8 }, seed: 82, secs: 3.6, pose: (b1, t) => { const k = shove(t, 9); at(b1, [0.02, 0.04], [0.04, -0.26], 13 + k * 5); put(b1, 'R', -0.10 + n(t * 1.3, 2) * 0.22, 1.60 + n(t * 1.6, 3) * 0.14, 0.52 + n(t, 4) * 0.08, 0.25 + 0.5 * burst(t, 55, 0.8, 0.15, 0.35), -0.8, -0.5); b1.add.uarmL = [-22, 0, 6]; b1.add.farmL = [-46, 0, 0]; b1.add.neck = [-12, 8, 0]; b1.add.head = [-12, n(t * 1.2, 6) * 18, n(t, 8) * 12]; b1.jaw = gnash(t, 13); } },
];
// those that take a man somewhere, by their place in the list
export const GO = { walk: 2, run: 13, back: 14 };
// men without air (gasp.js): where each of them is in the list below. Everything from `sit` on is baked while the game is already running
export const SLUMP = { sit: 15, kneel: 16, lean: 17, tend: 18, lie: 19, walk: 20, look: 21, wave: 22 };
export const TROOP_CLIPS = [
  { style: HUMAN_STYLE, seed: 2, pose: (b1, t) => { b1.look.yaw = n(t * 0.4, 1) * 0.7; b1.look.pitch = 0.25; holdRifle(b1, RIFLE.low); } },
  { style: HUMAN_STYLE, seed: 5, pose: (b1, t) => { b1.look.pitch = 0.5; b1.crouchT = 0.12; b1.add.chest = [8, 0, 0]; holdRifle(b1, RIFLE.down, n(t * 0.35, 2) * 0.16, n(t * 0.3, 8) * 0.06); } },
  { style: HUMAN_STYLE, seed: 8, pose: (b1) => { b1.vel.set(0, 0, 1.2); holdRifle(b1, RIFLE.low); } },
  // down on one knee at a firing slot
  { style: HUMAN_STYLE, seed: 11, pose: (b1, t) => { b1.crouchT = 1.35; b1.add.chest = [14, 0, 0]; b1.look.pitch = 0.32; holdRifle(b1, RIFLE.aim, n(t * 0.3, 2) * 0.2, 0.34 + n(t * 0.25, 8) * 0.05); } },
  // both hands on the spade grips of the heavy gun
  { style: HUMAN_STYLE, seed: 14, pose: (b1, t) => { b1.crouchT = 0.22; b1.add.sp2 = [9, 0, 0]; b1.add.chest = [9, n(t * 0.3, 3) * 6, 0]; b1.look.pitch = 0.3; for (const [s, i] of [['L', 1], ['R', -1]]) { const h = b1.hand[s]; h.w = 1; h.grip = 0.75; h.q = null; h.p.set(i * 0.075, 1.1, 0.52).add(b1.pos); } } },
  // at the shoulder: one foot back, knees loose, the trunk forward over them. The recoil comes with each round (crowd.js)
  { style: HUMAN_STYLE, seed: 17, aim: true, pose: (b1, t) => { b1.crouchT = 0.34; b1.stand.L = [0.03, 0.17]; b1.stand.R = [0.06, -0.20]; b1.add.hips = [4, -8, 0]; b1.add.sp2 = [4, 0, 0]; b1.add.chest = [5, 6, 0]; b1.add.neck = [8, 0, 0]; b1.add.head = [3, -4, -7]; b1.look.pitch = 0.04; b1.effort = 0.5; holdRifle(b1, RIFLE.aim, n(t * 0.9, 2) * 0.035, 0.03 + n(t * 0.7, 8) * 0.025); } },
  // directing: one arm out over the pit, the other at the throat microphone
  { style: HUMAN_STYLE, seed: 20, pose: (b1, t) => { const p = Math.max(0, n(t * 0.5, 4)) * 1.4; b1.look.yaw = n(t * 0.4, 1) * 0.9; b1.look.pitch = 0.2; b1.add.uarmR = [-70 * p, 0, -12 * p]; b1.add.farmR = [-8 * p, 0, 0]; b1.add.uarmL = [-46, 0, 10]; b1.add.farmL = [-104, -26, 0]; b1.hand.L.grip = 0.6; b1.hand.R.grip = 0.15; } },
  // ---- men who have been down here too long
  // 7: sitting on a crate, forearms on the thighs, rifle across the lap; now and then the head comes up
  { style: HUMAN_STYLE, seed: 31, pose: (b1, t) => { const up = smooth01(n(t * 0.55, 3) * 2.4 - 0.5); sit(b1, 0.47, [0.10, 0.40], [0.13, 0.52]); b1.add.sp1 = [14, 0, 2]; b1.add.sp2 = [13, 0, 0]; b1.add.chest = [9, 3, 0]; b1.add.neck = [20 - up * 22, 0, 0]; b1.add.head = [24 - up * 30, n(t * 0.3, 5) * 9, 3]; b1.effort = 0.25; holdRifle(b1, { o: [-0.13, -0.40, 0.25], r: [74, 6, 20] }); } },
  // 8: down on the floor with the back to the rock, one leg out, chin on the chest: asleep
  { style: HUMAN_STYLE, seed: 34, secs: 4, pose: (b1, t) => { sit(b1, 0.155, [0.03, 0.92], [0.06, 0.50]); b1.add.hips = [-10, 0, 0]; b1.add.sp1 = [4, 0, 2]; b1.add.sp2 = [9, 0, 2]; b1.add.chest = [9.2 - 3.4 * burst(t, 3, 4, 1.3, 1.9, 1), 0, 3]; b1.add.neck = [26, 6, 8]; b1.add.head = [22, 8, 10]; holdRifle(b1, { o: [-0.05, -0.30, 0.30], r: [14, -76, 0] }); } },
  // 9: shoulders against the wall, boots away from it, weapon hanging
  { style: HUMAN_STYLE, seed: 37, pose: (b1, t) => { b1.hipOff.set(0.01, -0.045, -0.10); b1.stand.L = [0.02, 0.20]; b1.stand.R = [0.0, 0.34]; b1.add.hips = [-5, 0, 2]; b1.add.sp1 = [-5, 0, 0]; b1.add.sp2 = [3, 0, 0]; b1.add.chest = [7, 0, 0]; b1.add.neck = [9, n(t * 0.35, 2) * 24, 0]; b1.add.head = [9, n(t * 0.35, 2) * 16, 2]; holdRifle(b1, { o: [-0.13, -0.33, 0.20], r: [52, 52, -6] }); } },
  // 10: cannot take the eyes off the bars: half turned away, weight on the back foot, flinching at every knock
  { style: HUMAN_STYLE, seed: 41, pose: (b1, t) => { const f = Math.max(0, n(t * 1.3, 6) * 2.6 - 1.15), k = Math.min(1, f); b1.hipOff.set(-0.03, -0.05, -0.05 - k * 0.05); b1.stand.L = [0.03, 0.17]; b1.stand.R = [0.05, -0.17]; b1.crouchT = 0.14 + k * 0.10; b1.add.sp2 = [4 - k * 7, 12, 0]; b1.add.chest = [6 - k * 9, 10, 0]; b1.look.yaw = -0.35; b1.look.pitch = 0.05; b1.add.head = [0, 0, -4]; b1.effort = 0.85; holdRifle(b1, { o: [-0.10, -0.10 + k * 0.05, 0.27 - k * 0.04], r: [-8 + n(t * 3.1, 2) * 3, 16 - k * 12 + n(t * 3.7, 8) * 3, 0] }); } },
  // 11: bent over the table, one fist on it, head down to the radio
  { style: HUMAN_STYLE, seed: 44, pose: (b1, t) => { b1.hipOff.set(0.02, -0.03, -0.06); b1.stand.L = [0.05, 0.06]; b1.stand.R = [0.05, -0.20]; b1.add.hips = [20, 0, 0]; b1.add.sp1 = [12, 0, 0]; b1.add.sp2 = [10, 0, 0]; b1.add.chest = [4, 0, 0]; b1.add.neck = [4, -10, 0]; b1.add.head = [10, -14 + n(t * 0.4, 1) * 8, 6]; holdRifle(b1, { o: [-0.17, -0.40, 0.20], r: [40, 62, 0] }); const L = b1.hand.L; L.q = null; L.p.set(0.20, 0.80, 0.60).add(b1.pos); L.grip = 0.9; L.w = 1; L.pole = (L.pole || V()).set(0.7, -0.2, -0.5); } },
  // 12: one knee down at the foot of a jack, leaning into it, looking up at the frame
  { style: HUMAN_STYLE, seed: 47, secs: 4, pose: (b1, t) => { b1.crouchT = 1.35; b1.add.chest = [16, -8, 0]; b1.look.pitch = -0.45 + n(t * 0.5, 2) * 0.1; b1.look.yaw = 0.15; holdRifle(b1, { o: [-0.20, -0.34, 0.10], r: [30, 48, 0] }); const L = b1.hand.L, w = burst(t, 7, 0.85, 0.30, 0.36, 0.72) * 0.11 - 0.05; L.q = null; L.p.set(0.10 + w, 0.62 + Math.max(0, w) * 0.5, 0.50).add(b1.pos); L.grip = 0.85; L.w = 1; L.pole = (L.pole || V()).set(0.8, -0.5, -0.2); } },
  // double time
  { style: HUMAN_STYLE, seed: 23, pose: (b1) => { b1.vel.set(0, 0, 3.1); holdRifle(b1, RIFLE.ready); } },
  // going backwards with the sights on something: bent at the waist, hips quiet, the knees take the steps
  { style: HUMAN_STYLE, seed: 29, aim: true, pose: (b1, t) => { b1.vel.set(0, 0, -0.95); b1.crouchT = 0.30; b1.add.sp2 = [5, 0, 0]; b1.add.chest = [6, 4, 0]; b1.add.neck = [8, 0, 0]; b1.add.head = [3, -4, -7]; b1.effort = 0.7; holdRifle(b1, RIFLE.aim, n(t * 1.1, 4) * 0.03, 0.03); } },
  // 15 and on: in air that is no good any more
  ...gaspClips({ holdRifle }),
];

// A plain service rifle, built in its own frame: grip at the origin, barrel +Z, sights +Y.
export function rifleParts(add) {
  add(0, -0.045, -0.012, 0.028, 0.1, 0.038, 0.28); add(0, 0.035, 0.05, 0.042, 0.062, 0.24, 0); add(0, 0.03, 0.29, 0.046, 0.05, 0.27, 0); add(0, 0.076, 0.17, 0.022, 0.012, 0.46, 0);
  add(0, 0.026, -0.2, 0.034, 0.05, 0.24, 0); add(0, 0.0, -0.29, 0.036, 0.13, 0.05, 0.1); add(0, -0.075, 0.11, 0.024, 0.17, 0.058, -0.2); add(0, 0.035, 0.52, 0.018, 0.018, 0.22, 0); add(0, 0.035, 0.63, 0.03, 0.03, 0.07, 0);
  add(0, 0.112, 0.06, 0.038, 0.05, 0.075, 0); add(-0.03, 0.03, 0.34, 0.024, 0.026, 0.085, 0);
}
export function rifleForHorde(rig, handIndex) {
  // merged into the instanced trooper: rigid on the right hand, in the bind pose of that hand
  const p = [], nn = [], id = [], M = rig.M.handR.clone().multiply(IN_HAND);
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
  const far = r.id.map((i) => i + n0); g.setIndex([...geo.index.array, ...far]); if (geo.userData.shade) g.userData.shade = new Uint32Array([...geo.userData.shade, ...far]); const q = geo.userData.off; if (q) { const f = g.userData.off = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex([...q.index.array, ...far]); f.userData.shade = new Uint32Array([...q.userData.shade, ...far]); } return g;
}
