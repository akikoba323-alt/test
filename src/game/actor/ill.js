// What it does to people. Nobody in here is ill in the same way, so nobody walks the same way: one has lost the feeling for
// where his feet are, one drags half a body, one only falls forward and runs after himself. Ranges, not values; each draws his own.
// The ranges lean on what has been measured on patients (ataxic, hemiparetic, Parkinson's, antalgic gait), pushed a little past it.
//   p: how many are like this. speed: walking, rushing (m/s). stride: length of a step against a healthy one. gap: half the width of the track (m)
//   cvT, cvL: how unevenly in time and in length the steps come. sdW: spread of the width (m). asym: less time on the bad leg. short: the good leg's shorter step
//   circ: the stiff leg swings out in an arc (m). lurch: the trunk is thrown over the bad leg (degrees). tilt: it stands askew. carry: what the arms do (moves.js)
import { noise2 } from '../../core/rng.js';
import { clamp, smooth } from './ik.js';

export const ILL = {
  ataxic: { p: 0.26, speed: [0.9, 2.6], stride: [0.92, 1.08], gap: [0.125, 0.165], cvT: [0.050, 0.08], cvL: [0.07, 0.12], sdW: [0.030, 0.050], asym: [0, 0.03], short: [0, 0.05], circ: [0, 0], lurch: [0, 4], tilt: [-5, 5], hunch: [8, 18], toeOut: [12, 22], lift: [0.9, 1.5], drag: 0, carry: 'wide' },
  hemiparetic: { p: 0.22, speed: [0.7, 1.9], stride: [0.80, 0.95], gap: [0.10, 0.135], cvT: [0.035, 0.06], cvL: [0.04, 0.08], sdW: [0.020, 0.032], asym: [0.06, 0.15], short: [0.12, 0.28], circ: [0.07, 0.12], lurch: [5, 11], tilt: [-9, 9], hunch: [6, 16], toeOut: [8, 20], lift: [0.5, 0.8], drag: 1, carry: 'curled' },
  festinating: { p: 0.14, speed: [0.6, 1.8], stride: [0.52, 0.66], gap: [0.07, 0.10], cvT: [0.04, 0.07], cvL: [0.08, 0.14], sdW: [0.015, 0.025], asym: [0, 0.03], short: [0, 0.05], circ: [0, 0], lurch: [0, 2], tilt: [-8, 8], hunch: [26, 42], toeOut: [4, 10], lift: [0.25, 0.5], drag: 0.5, carry: 'bent' },
  antalgic: { p: 0.20, speed: [0.9, 2.5], stride: [0.82, 0.98], gap: [0.09, 0.12], cvT: [0.03, 0.05], cvL: [0.04, 0.07], sdW: [0.018, 0.028], asym: [0.10, 0.20], short: [0.08, 0.20], circ: [0, 0.02], lurch: [6, 12], tilt: [-4, 4], hunch: [6, 20], toeOut: [6, 26], lift: [0.7, 1.0], drag: 0.6, carry: 'hang' },
  broken: { p: 0.08, speed: [0.5, 1.3], stride: [0.60, 0.80], gap: [0.11, 0.15], cvT: [0.07, 0.11], cvL: [0.10, 0.16], sdW: [0.030, 0.045], asym: [0.20, 0.32], short: [0.25, 0.40], circ: [0.03, 0.06], lurch: [10, 18], tilt: [-14, 14], hunch: [14, 30], toeOut: [20, 70], lift: [0.2, 0.4], drag: 1, carry: 'hang' },
  fresh: { p: 0.10, speed: [1.2, 3.3], stride: [0.95, 1.05], gap: [0.085, 0.11], cvT: [0.03, 0.05], cvL: [0.04, 0.07], sdW: [0.020, 0.030], asym: [0, 0.05], short: [0, 0.03], circ: [0, 0], lurch: [0, 2], tilt: [-3, 3], hunch: [4, 12], toeOut: [6, 12], lift: [0.8, 1.0], drag: 0, carry: 'reach' },
};
// u(k): an even draw 0..1, always the same for the same k of the same body
export function ill(seed, base, only) {
  const u = (k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; let r = u(0), kind = only; if (!kind) for (const n in ILL) if ((r -= ILL[n].p) <= 0) { kind = n; break; } const K = ILL[kind ||= 'ataxic'], o = { ...base, kind };
  ['stride', 'gap', 'cvT', 'cvL', 'sdW', 'asym', 'short', 'circ', 'lurch', 'tilt', 'hunch', 'toeOut', 'lift'].forEach((n, k) => { const [a, b] = K[n]; o[n] = a + (b - a) * u(k + 1); });
  o.side = u(40) < 0.5 ? 'L' : 'R'; o.drag = K.drag; o.carry = K.carry; o.walk = K.speed[0] * (0.85 + 0.3 * u(41)); o.rush = K.speed[1] * (0.9 + 0.2 * u(42)); o.sway = 1 + 1.6 * u(43); o.arms = 0.25; return o;
}

// ---- arms. Degrees: [shoulder forward, outward, elbow]; rest: what they do on the way. snatch: thrown out at somebody
const CARRY = { reach: [[-52, 8, -30], [-86, 4, -6]], wide: [[-26, 36, -44], [-82, 14, -8]], curled: [[-20, 12, -34], [-84, 6, -8]], bent: [[-10, 12, -82], [-66, 8, -26]], hang: [[2, 10, -18], [-76, 8, -10]] };
// One arm is thrown out first and the other follows late and less far; got ready, thrown, held, let go, and never at an even pace.
// k: how much of it. near: 1 when he is within reach, then both hands want him
export function grope(b, dt, k, near) {
  const S = b.style, C = CARRY[S.carry] || CARRY.reach, E = b.gr ||= { x: { L: 0, R: 0 }, next: 0.2 + Math.random() * 0.8, q: null, t: 0 }, A = b.add, R = Math.random; E.t += dt;
  if (!E.q && E.t > E.next) { const a = 0.06 + 0.10 * R(), go = 0.09 + 0.05 * R(), stay = 0.10 + 0.5 * R(), off = 0.25 + 0.35 * R(); E.q = { t: 0, lead: R() < 0.62 === (S.side === 'L') ? 'R' : 'L', a, go, stay, off, late: 0.08 + 0.12 * R(), less: 0.3 + 0.5 * R(), size: 0.7 + 0.35 * R() }; }
  const arc = (t, q) => (t <= 0 ? 0 : t < q.a ? -0.3 * smooth(0, q.a, t) : t < q.a + q.go ? -0.3 + 1.3 * smooth(q.a, q.a + q.go, t) : t < q.a + q.go + q.stay ? 1 : 1 - smooth(0, q.off, t - q.a - q.go - q.stay)); let end = true;
  for (const [s, i] of [['L', 1], ['R', -1]]) {
    let x = 0; if (E.q) { const q = E.q, lead = q.lead === s, t = q.t - (lead ? 0 : q.late), m = lead ? q.size : q.size * q.less; x = arc(t, q) * m; if (t < q.a + q.go + q.stay + q.off) end = false; }
    x = Math.max(x, near * (0.86 + 0.14 * x)); const [r0, o0, e0] = C[0], [r1, o1, e1] = C[1], n1 = noise2(b.t * 0.9 + b.seed, i * 3) * 7, n2 = noise2(b.t * 1.3 + b.seed, i * 5) * 9, g = clamp(x, 0, 1); let u = r0 + (r1 - r0) * x + n1, o = o0 + (o1 - o0) * x, e = e0 + (e1 - e0) * g + n2, h = -18 - 14 * g, grip = 0.5 - 0.3 * g + (x < 0 ? 0.3 : 0);
    if (b.limpArm === s) { u = 5 + n1 * 0.5; o = 3; e = -8 + n2 * 0.3; h = -6; grip = 0.4; }
    else if (S.carry === 'curled' && s === S.side) { u = -16 + n1 * 0.4 - 34 * near; o = 14; e = -98 + n2 * 0.4 + 40 * near; h = -52; grip = 0.85; }          // the dead half: elbow and wrist drawn up, fist shut
    A['uarm' + s] = [u * k, i * 6 * k, i * (o + 4) * k]; A['farm' + s] = [e * k, 0, 0]; A['hand' + s] = [h * k, 0, 0]; A['clav' + s] = [0, 0, i * 6 * g * k]; b.hand[s].grip = grip;
    if (E.q && E.q.lead === s) { const w = x * k * (1 - near); A.chest = [3 * w, -i * 11 * w, 0]; A.sp2 = [5 * w, -i * 6 * w, 0]; }
  }
  if (E.q) { E.q.t += dt; if (end) { E.q = null; E.next = E.t + 0.15 - Math.log(1 - R() * 0.96) * 0.55; } }
}
