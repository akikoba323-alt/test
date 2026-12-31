// Skeleton of the game characters: 46 bones, three spine segments, forearm twist and separate
// fingers. Neutral frame (all local rotations identity) = standing, facing +Z, arms hanging, Y up,
// +X is the character's left. Pose angles are degrees in ZXY order:
//   spine/neck/head +X bends forward, +Y turns left, +Z leans to the character's right (-X)
//   thigh -X lifts the knee, shin +X flexes, foot +X points the toes down
//   upper arm -X swings forward, Z abducts (left +, right -), forearm -X flexes
import * as THREE from 'three';

export const HUMAN = {
  hipY: 0.97, sp1: 0.09, sp2: 0.11, chest: 0.12, neck: 0.225, head: 0.09,
  clavX: 0.02, clavY: 0.185, shX: 0.158, uarm: 0.285, farm: 0.255, palm: 0.092, fa: 0.044, fb: 0.036,
  hipX: 0.092, thigh: 0.43, shin: 0.42, ankle: 0.085, foot: 0.135,
};

const FING = [['f1', 0.030, 0.0], ['f2', 0.0105, 0.004], ['f3', -0.0095, 0.002], ['f4', -0.028, -0.007]];
const side = (s, m) => {
  const f = (v) => v * m;
  const b = [
    ['clav' + s, 'chest', (P) => [f(P.clavX), P.clavY, 0.03]],
    ['uarm' + s, 'clav' + s, (P) => [f(P.shX), -0.018, -0.035]],
    ['farm' + s, 'uarm' + s, (P) => [0, -P.uarm, 0]],
    ['ftw' + s, 'farm' + s, (P) => [0, -P.farm * 0.5, 0]],
    ['hand' + s, 'farm' + s, (P) => [0, -P.farm, 0]],
  ];
  for (const [n, z, dy] of FING) {
    b.push([n + 'a' + s, 'hand' + s, (P) => [0, -P.palm - dy, z]]);
    b.push([n + 'b' + s, n + 'a' + s, (P) => [0, -P.fa * (n === 'f4' ? 0.8 : 1), 0]]);
  }
  b.push(['tha' + s, 'hand' + s, () => [f(-0.012), -0.026, 0.03]]);
  b.push(['thb' + s, 'tha' + s, () => [f(-0.006), -0.034, 0.018]]);
  b.push(['thigh' + s, 'hips', (P) => [f(P.hipX), -0.035, 0.0]]);
  b.push(['shin' + s, 'thigh' + s, (P) => [0, -P.thigh, 0.01]]);
  b.push(['foot' + s, 'shin' + s, (P) => [0, -P.shin, -0.016]]);
  b.push(['toe' + s, 'foot' + s, (P) => [0, -P.ankle + 0.018, P.foot]]);
  return b;
};

export const BONES = [
  ['root', null, () => [0, 0, 0]],
  ['hips', 'root', (P) => [0, P.hipY, 0]],
  ['sp1', 'hips', (P) => [0, P.sp1, -0.012]],
  ['sp2', 'sp1', (P) => [0, P.sp2, -0.002]],
  ['chest', 'sp2', (P) => [0, P.chest, -0.006]],
  ['neck', 'chest', (P) => [0, P.neck, 0.004]],
  ['head', 'neck', (P) => [0, P.head, 0.016]],
  ['jaw', 'head', () => [0, 0.022, 0.012]],
  ...side('L', 1), ...side('R', -1),
];
export const BONE_NAMES = BONES.map((b) => b[0]);
export const PARENT = Object.fromEntries(BONES.map((b) => [b[0], b[1]]));
export const BONE_INDEX = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

// far end of each bone's segment, used for skin weights
const tipOf = (n, P) => {
  const s = n.slice(-1), m = s === 'L' ? 1 : -1, k = n.slice(0, -1);
  const T = { hips: 'sp1', sp1: 'sp2', sp2: 'chest', chest: 'neck', neck: 'head', head: [0, 0.17, 0.01], jaw: [0, -0.03, 0.075], root: [0, 0.05, 0] };
  if (T[n]) return T[n];
  const U = { clav: 'uarm' + s, uarm: 'farm' + s, farm: 'ftw' + s, ftw: 'hand' + s, hand: 'f2a' + s, tha: 'thb' + s, thb: [m * -0.002, -0.026, 0.01], thigh: 'shin' + s, shin: 'foot' + s, foot: 'toe' + s, toe: [0, -0.004, 0.07] };
  if (U[k]) return U[k];
  if (/^f\da$/.test(k)) return k[0] + k[1] + 'b' + s;
  return [0, -P.fb, 0];
};

export const BIND = {
  uarmL: [-4, 0, 42], uarmR: [-4, 0, -42], farmL: [-14, 0, 0], farmR: [-14, 0, 0],
  thighL: [0, 0, 4], thighR: [0, 0, -4],
  thaL: [-8, 0, -12], thaR: [-8, 0, 12],
};
for (const s of ['L', 'R']) for (let i = 1; i <= 4; i++) { BIND[`f${i}a${s}`] = [0, 0, 0]; BIND[`f${i}b${s}`] = [0, 0, 0]; }

const _e = new THREE.Euler();
export function qdeg(x, y, z, out = new THREE.Quaternion()) {
  const d = Math.PI / 180;
  return out.setFromEuler(_e.set(x * d, y * d, z * d, 'ZXY'));
}

export function makeRig(P = HUMAN) {
  const bones = [], by = {};
  for (const [name, parent, off] of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.fromArray(off(P));
    if (BIND[name]) qdeg(...BIND[name], b.quaternion);
    if (parent) by[parent].add(b);
    bones.push(b);
    by[name] = b;
  }
  bones[0].updateMatrixWorld(true);
  const J = {}, tip = {}, M = {};
  for (const b of bones) { J[b.name] = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); M[b.name] = b.matrixWorld.clone(); }
  for (const b of bones) {
    const t = tipOf(b.name, P);
    tip[b.name] = typeof t === 'string' ? J[t].clone() : new THREE.Vector3(...t).applyMatrix4(b.matrixWorld);
  }
  return { P, bones, by, J, tip, M };
}
