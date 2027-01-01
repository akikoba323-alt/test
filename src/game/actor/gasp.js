// Men in air that is no good to them any more. The chest is held by the arms and pulled up by the neck: the shoulders and
// collarbones go with every breath, thirty-four to thirty-eight a minute, in and out about as long, and now and then a cough
// breaks it off. What is quick goes through the jolt channel, because a pose is smoothed.
import * as THREE from 'three';
import { HUMAN_STYLE } from './body.js';
import { twoBone, setWorldQuat, smooth, sat } from './ik.js';
import { noise2, hash01 } from '../../core/rng.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, S3 = (x) => x * x * (3 - 2 * x);
const X = V(), Y = V(), Z = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// ---- breath
// n breaths in `secs` seconds, no two alike, that close on themselves. bouts: [after which breath, how many coughs].
// A cough: a deep quick breath in, the throat shut for 0.2 s, then the air in bursts a third of a second apart.
const GASP = 0.42, SHUT = 0.20, EACH = 0.34, REST = 0.30;
export function wind(secs, n, seed, bouts = []) {
  const ev = []; let free = 0, held = 0;
  for (let i = 0; i < n; i++) { const d = 1 + 0.36 * (hash01(i, seed, 1) - 0.5), after = bouts.some((q) => q[0] === i - 1); ev.push({ d, A: (after ? 1.12 : 0.80) + 0.30 * hash01(i, seed, 2), ti: 0.42 + 0.08 * hash01(i, seed, 3) }); free += d; const c = bouts.find((q) => q[0] === i); if (c) { const d2 = GASP + SHUT + EACH * c[1] + REST; ev.push({ d: d2, c: c[1] }); held += d2; } }
  const k = (secs - held) / free; let t = 0; for (const e of ev) { if (!e.c) e.d *= k; e.t = t; t += e.d; }
  const out = { v: 0, c: 0, rate: 60 / k };
  return (T) => {
    T = ((T % secs) + secs) % secs; let e = ev[0]; for (const q of ev) if (T >= q.t) e = q; const u = T - e.t; out.c = 0;
    if (!e.c) { const a = e.ti * e.d; out.v = e.A * (u < a ? S3(Math.pow(u / a, 0.82)) : 1 - S3(Math.pow((u - a) / (e.d - a), 0.72))); return out; }
    const w = u - GASP - SHUT; if (w < 0) { out.v = 1.3 * S3(sat(u / GASP)); return out; }
    for (let j = 0; j < e.c; j++) { const q = w - j * EACH; if (q > 0) { out.v = 1.3 * (1 - (j + S3(sat(q / 0.16))) / e.c); out.c = Math.max(out.c, (1 - 0.15 * j) * (q < 0.11 ? S3(q / 0.11) : Math.pow(0.5, (q - 0.11) / 0.10))); } } return out;
  };
}
// the breath in the body. lift 1: the shoulders rise about two centimetres
function heave(b, w, lift = 1, cough = 1) {
  const J = b.jolt ||= {}, v = w.v, c = w.c * cough, L = v * lift, put = (n, x, y = 0, z = 0) => { const o = J[n] ||= [0, 0, 0]; o[0] = x; o[1] = y; o[2] = z; };
  put('sp1', 3 * c); put('sp2', -1.6 * L + 4 * c); put('chest', -3.8 * L + 6 * c); put('neck', -2.0 * L + 3.5 * c); put('head', -1.5 * L + 4.5 * c); put('clavL', 0, 2.5 * L - 5 * c, 7.5 * L + 4 * c); put('clavR', 0, -2.5 * L + 5 * c, -7.5 * L - 4 * c);
}

// ---- limbs
// a hand somewhere: where the palm lies, the way the palm faces, the way the fingers point, where the elbow goes
function lay(b, s, p, palm, fing, pole, grip) {
  const h = b.hand[s]; Y.set(...fing).normalize().negate(); X.set(...palm).multiplyScalar(s === 'L' ? -1 : 1); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
  h.q = (h.q || new THREE.Quaternion()).setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.p.set(...p).add(b.pos); h.w = 1; h.grip = grip; (h.pole ||= V()).set(...pole);
}
// a leg laid by hand: the ankle, where the knee points, and how far the foot is pointed (degrees from flat) and turned out
function leg(b, s, ankle, knee, point, out = 0) {
  const B = b.b, m = s === 'L' ? 1 : -1; twoBone(B['thigh' + s], B['shin' + s], B['foot' + s], V(...ankle).add(b.pos), V(...knee), true);
  setWorldQuat(B['foot' + s], Q.setFromEuler(E.set(point * D, b.yaw + m * out * D, 0, 'YXZ'))); B['toe' + s].quaternion.setFromEuler(E.set(-Math.max(0, point - 8) * 0.9 * D, 0, 0)); B['toe' + s].updateMatrixWorld(true);
}
// the rifle on the floor: grip, heading of the barrel (degrees to the left of straight ahead), on which side it lies
const gunAt = (x, y, z, yaw, pitch = 0, roll = 90) => (b, G) => { G.makeRotationFromEuler(E.set(-pitch * D, yaw * D, roll * D, 'YXZ')).setPosition(x, y, z); };
const pelvis = (b, h, z = 0) => b.hipOff.set(0, h - (b.P.hipY - 0.014), z), STILL = { ...HUMAN_STYLE, sway: 0.6 }, LIMP = { ...HUMAN_STYLE, stride: 0.82, arms: 0.55, gap: 0.125, sway: 1.5, bounce: 0.8, lift: 0.6, cvT: 0.05, cvL: 0.06, sdW: 0.02 };
// both knees on the floor, toes tucked under, most of the weight back on the heels
const KNEEL = 0.385, kneel = (b) => { leg(b, 'L', [0.135, 0.150, -0.075], [0.20, -0.4, 1], 58, 4); leg(b, 'R', [-0.125, 0.150, -0.065], [-0.16, -0.4, 1], 58, 4); };
// a leg nobody holds: the heel on the floor, the foot fallen outwards
const limp = (b) => { leg(b, 'L', [0.20, 0.090, 0.70], [0.75, 0.9, 0.2], -52, 42); leg(b, 'R', [-0.15, 0.085, 0.845], [-0.5, 1, 0], -58, 38); };

// holdRifle: from moves.js, where these clips are put behind the others
export function gaspClips({ holdRifle }) {
  // one clip: its breath, its pose, and what it needs besides
  const clip = (o) => { const w = wind(o.secs, o.n, o.seed, o.bouts); return { style: STILL, frames: Math.round(o.secs * 16), still: 0.75, warm: 15, ...o, pose: (b, t, dt, T) => { b.look.w = 0; const q = w(T); heave(b, q, o.lift, o.cough); o.pose(b, t, T, q); } }; };
  const sitBack = (b) => { pelvis(b, 0.165); b.stand.L = [0.07, 0.50]; b.stand.R = [0.10, 0.39]; b.add.hips = [-14, 0, 1]; b.add.sp1 = [7, 0, 0]; b.add.sp2 = [9, 0, 1]; b.add.chest = [7, 0, 1]; lay(b, 'R', [-0.20, 0.44, 0.30], [0.2, -1, 0.1], [0.35, -0.55, 0.75], [-1, -0.2, -0.3], 0.35); };
  const SIDE = gunAt(-0.40, 0.035, 0.18, 6), hang = (b, up = 0) => lay(b, 'L', [0.19 + 0.02 * up, 0.50 + 0.15 * up, 0.44 + 0.07 * up], [-0.1, -1, -0.5 * up], [-0.25, -0.75 + 0.55 * up, 0.6 + 0.3 * up], [1, -0.3, -0.2], 0.25 - 0.1 * up), walk = wind(4, 3, 67), W = { p: null, n: 0 };
  return [
    // 15: on the floor, the back against the wall, knees up, arms over them so that they carry the shoulders. The head hangs
    clip({ secs: 10, n: 5, seed: 52, bouts: [[2, 2]], gun: SIDE, pose: (b) => { sitBack(b); hang(b); b.add.neck = [20, 3, 2]; b.add.head = [16, 4, 4]; } }),
    // 16: on both knees, hands on the thighs, arms nearly straight under the shoulders
    clip({ secs: 10, n: 5, seed: 55, bouts: [[1, 3]], lift: 1.1, gun: gunAt(-0.46, 0.035, 0.22, -14), after: kneel, pose: (b) => { pelvis(b, KNEEL); b.add.hips = [22, 0, 1]; b.add.sp1 = [9, 0, 0]; b.add.sp2 = [9, 0, 0]; b.add.chest = [6, 0, 0]; b.add.neck = [22, 0, 2]; b.add.head = [22, 2, 3]; lay(b, 'L', [0.155, 0.285, 0.27], [0, -1, -0.3], [-0.45, -0.25, 1], [1, 0.1, -0.5], 0.2); lay(b, 'R', [-0.145, 0.285, 0.26], [0, -1, -0.3], [0.40, -0.25, 1], [-1, 0.1, -0.5], 0.2); } }),
    // 17: on his feet, the left forearm laid against the wall in front of him, the forehead on it, the rifle hanging from the other hand
    clip({ secs: 10, n: 5, seed: 58, bouts: [[3, 2]], pose: (b) => { b.hipOff.set(0.01, -0.06, -0.03); b.stand.L = [0.03, -0.08]; b.stand.R = [0.05, -0.38]; b.add.hips = [18, 0, 0]; b.add.sp1 = [9, 0, 0]; b.add.sp2 = [6, 0, 0]; b.add.chest = [3, 4, 0]; b.add.neck = [20, 0, 0]; b.add.head = [20, 6, 4]; holdRifle(b, { o: [-0.20, -0.52, -0.04], r: [6, 66, 0] }); lay(b, 'L', [0.02, 1.52, 0.58], [0, 0, 1], [-1, 0.35, 0], [0.9, -0.5, 0.3], 0.3); } }),
    // 18 and 19 belong together. 18: on his knees behind the other one's head, which rests against him. He presses the cup of
    // a hose over the inlet of his mask and holds the jaw up; once in a while he looks for somebody who might help
    clip({ secs: 10, n: 5, seed: 61, bouts: [[2, 2]], cough: 0.7, gun: gunAt(0.50, 0.035, -0.42, 24), after: kneel, pose: (b, t, T) => { const u = smooth(6.5, 7.4, T) * (1 - smooth(8.5, 9.6, T)); pelvis(b, KNEEL); b.add.hips = [10, 0, 0]; b.add.sp1 = [9, 0, 0]; b.add.sp2 = [10, 0, 0]; b.add.chest = [9, 0, 0]; b.add.neck = [20 - 16 * u, 10 * u, 0]; b.add.head = [22 - 24 * u, 16 * u, 0]; lay(b, 'L', [0.132, 0.562, 0.378], [-0.94, -0.13, -0.31], [-0.1, -0.35, 0.93], [1, -0.3, -0.4], 0.42); lay(b, 'R', [-0.106, 0.490, 0.392], [0.96, 0.10, -0.25], [0.17, -0.6, 0.78], [-1, -0.3, -0.4], 0.34); } }),
    // 19: laid back on his own pack, nothing in the arms and legs. The breath is quick and shallow and keeps stopping
    clip({ secs: 10, n: 4, seed: 64, bouts: [[2, 1]], lift: 0.55, cough: 0.2, gun: gunAt(-0.62, 0.035, 0.1, 4), after: limp, pose: (b, t) => { pelvis(b, 0.165); b.stand.L = [0.10, 0.55]; b.stand.R = [0.12, 0.80]; b.add.hips = [-68, 0, 0]; b.add.sp1 = [5, 0, 0]; b.add.sp2 = [6, 0, 0]; b.add.chest = [4, 0, 0]; b.add.neck = [4, 4, 4]; b.add.head = [0, 6, 6]; lay(b, 'L', [0.42, 0.05, -0.05], [0, 1, 0], [0.3, 0, 1], [1, 0, -0.3], 0.34 + 0.12 * noise2(t * 0.5, 4)); lay(b, 'R', [-0.42, 0.05, -0.02], [0, 1, 0], [-0.3, 0, 1], [-1, 0, -0.3], 0.3); } }),
    // 20: walking with nothing left in it: short flat steps, wide, no two alike, three breaths to four strides, the rifle hanging
    { style: LIMP, seed: 67, frames: 110, strides: 4, still: 0.6, pose: (b) => { const d = W.p === null ? 0 : (b.phase - W.p + 1.5) % 1 - 0.5; W.p = b.phase; W.n += d; const u = W.n / 4 * Math.PI * 2; b.vel.set(0, 0, 0.62); b.look.w = 0; heave(b, walk(W.n), 1); b.add.hips = [3, 0, 0]; b.add.sp1 = [6, 0, 2.5 * Math.sin(u + 1)]; b.add.sp2 = [8, 0, 0]; b.add.chest = [6, 0, 0]; b.add.neck = [14, 0, 2]; b.add.head = [14 + 5 * Math.sin(u), 5 * Math.sin(u * 2 + 2), 3]; holdRifle(b, { o: [-0.20, -0.50, 0.02], r: [8, 64, 0] }); b.hand.L.w = 0; } },
    // 21: as 15, but the face comes up to somebody standing in front of him, sinks, and comes up again
    clip({ secs: 10, n: 6, seed: 52, gun: SIDE, pose: (b, t, T) => { const k = Math.max(0, Math.sin(T / 10 * Math.PI * 2 - 1.9)) ** 2; sitBack(b); hang(b); b.add.neck = [-7 + 12 * k, 2, 2]; b.add.head = [-15 + 15 * k, 2, 5]; } }),
    // 22: once: the hand comes off the knee and sends somebody on with the backs of the fingers, twice; then it drops
    clip({ secs: 3.2, n: 2, seed: 52, gun: SIDE, warm: 30, frames: 80, pose: (b, t, T) => { const u = smooth(0.25, 0.75, T) * (1 - smooth(1.75, 2.25, T)); sitBack(b); hang(b, u); b.add.neck = [-7 + 3 * u, 2, 2]; b.add.head = [-15 + 6 * u, 2 + 5 * u, 5]; },
      after: (b, t, T) => { const f = (a) => smooth(a, a + 0.15, T) * (1 - smooth(a + 0.22, a + 0.46, T)), k = f(0.78) + 0.85 * f(1.30); b.b.handL.quaternion.multiply(Q.setFromAxisAngle(Z.set(0, 0, 1), 58 * D * k)); b.b.farmL.quaternion.multiply(Q.setFromAxisAngle(X.set(1, 0, 0), 14 * D * k)); b.b.farmL.updateMatrixWorld(true); } }),
  ];
}
