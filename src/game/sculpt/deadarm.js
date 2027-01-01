// One arm of somebody who has been behind a door for weeks, made to be looked at from a hand's breadth away. The flesh has
// gone from between the bones, the skin lies on the cords, the tips of the fingers are worn through on steel, one nail is
// gone and the others are split. Only the left one is made; the right one is its mirror (world/reach.js).
import { V, mix, sphere, roundCone, custom, noise3 } from './forms.js';
import { handOn, nailsOn } from './hand.js';
import { Z } from './zombie.js';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, { hypot, max, min, abs, sin, cos, atan2, PI } = Math;
const HAND = { mat: Z.SKIN, size: 0.99, slim: 0.86, age: 1, soft: 0 }, left = (p) => p.bones.every((b) => b.endsWith('L'));
// millimetres in the frame of the hand: x out of its back, y up the forearm, z to the thumb
const frame = (rig) => { const M = rig.M.handL, I = M.clone().invert(); return { at: (x, y, z) => V(x / 1000, y / 1000, z / 1000).applyMatrix4(M), in: (x, y, z) => V(x, y, z).applyMatrix4(I).multiplyScalar(1000), X: V(1, 0, 0).transformDirection(M), Z: V(0, 0, 1).transformDirection(M) }; };
// an oval bar from a to b
function bar(a, b, r1, r2, flat, up, o) {
  const ax = b.clone().sub(a), L = ax.length(); ax.divideScalar(L); const n = up.clone().addScaledVector(ax, -up.dot(ax)).normalize(), sd = V().crossVectors(ax, n), R = max(r1, r2);
  return custom([min(a.x, b.x) - R, min(a.y, b.y) - R, min(a.z, b.z) - R, max(a.x, b.x) + R, max(a.y, b.y) + R, max(a.z, b.z) + R], (x, y, z) => { const dx = x - a.x, dy = y - a.y, dz = z - a.z, t = dx * ax.x + dy * ax.y + dz * ax.z, k = max(0, min(1, t / L)), e = t - k * L; return (hypot((dx * n.x + dy * n.y + dz * n.z) / flat, dx * sd.x + dy * sd.y + dz * sd.z, e) - (r1 + (r2 - r1) * k)) * min(1, flat * 1.04); }, o);
}
// where the skin is open, 0..1 (hand frame, mm): a long tear down the back of the forearm, a bite on the edge of the hand, scraped knuckles, raw tips
let rubbed = 0;                                        // 1 at the last joint of a finger: what bleeds there is rubbed off and dries
function open(rig, F, x, y, z) {
  const q = F.in(x, y, z), n = noise3(x * 90, y * 90, z * 90) * 0.5 + noise3(x * 240, y * 240, z * 240) * 0.3; let w = 0, tip = 0;
  { const u = (q.y - 122) / 58, c = 5 + 7 * sin(q.y * 0.045), v = (q.z - c - 4 * noise3(q.y * 0.035, 7, 1)) / ((8.0 + 6.5 * noise3(q.y * 0.045, 2, 9)) * Math.sqrt(max(0.02, 1 - u * u))); if (q.x > 6 && abs(u) < 1) w = max(w, sm(1.05, 0.72, abs(v) + n * 0.26) * sm(0, 0.10, 1 - abs(u))); }
  { const r = hypot(q.y + 38, q.x) / 17; if (q.z < -14) for (let i = 0; i < 7; i++) for (const g of [0.42, PI - 0.42]) { const t = g + (i - 3) * 0.27, d = hypot(q.x - cos(t) * 15.5, q.y + 38 - sin(t) * 15.5) / (2.1 + 0.9 * abs(sin(i * 7.1 + g))); w = max(w, sm(1.25, 0.7, d + n * 0.3) * (r < 2 ? 1 : 0)); } }
  for (const [k, r] of [['f1aL', 5.0], ['f2aL', 7.0], ['f3aL', 5.5], ['f2bL', 4.2], ['f3bL', 3.6]]) { const p = F.in(rig.J[k].x, rig.J[k].y, rig.J[k].z), d = hypot(q.y - p.y, q.z - p.z) / r; if (q.x > p.x + 3) w = max(w, sm(1.15, 0.62, d + n * 0.5) * 0.85); }
  for (const [k, r] of [['f1bL', 6.2], ['f2bL', 8.4], ['f3bL', 7.2], ['f4bL', 4.6], ['thbL', 6.0]]) { const p = rig.tip[k], a = rig.J[k], t = F.in(p.x, p.y, p.z), b = F.in(a.x, a.y, a.z), d = t.clone().sub(b).normalize(), s = q.clone().sub(t).dot(d); if (hypot(q.x - t.x, q.y - t.y, q.z - t.z) < 22) { const e = sm(-r * 0.75, r * 0.35, s + n * 7.5) * sm(-0.55, 0.05, n + 0.25 * noise3(x * 520, y * 520, z * 520)); w = max(w, e); tip = max(tip, sm(-r * 2.2, -r * 0.6, s)); } }
  rubbed = tip; return w;
}
export const DEADARM = {
  name: 'deadarm',
  sculpt(rig) {
    const F = frame(rig), { at, X } = F, p = [], up = rig.J.uarmL, el = rig.J.farmL, O = (k, bones, mat = Z.SKIN) => ({ k, mat, bones }), fa = ['farmL', 'ftwL', 'handL'];
    handOn(p, rig, HAND); for (let i = p.length - 1; i >= 0; i--) if (!left(p[i])) p.splice(i, 1);
    // forearm: what is left of the muscle near the elbow, two bones with a hollow between them, the cords inside the wrist
    p.push(bar(at(-3, 236, 1), at(-3, 132, 2), 0.0335, 0.0265, 0.86, X, O(0.016, ['uarmL', 'farmL', 'ftwL']))); p.push(bar(at(-2, 140, 2), at(0, 34, 0), 0.0255, 0.0228, 0.66, X, O(0.014, fa)));
    p.push(roundCone(at(8, 236, -14), at(8.5, 30, -17), 0.0125, 0.0072, O(0.010, fa))); p.push(roundCone(at(1, 205, 17), at(3, 24, 17.5), 0.0120, 0.0092, O(0.011, fa))); p.push(sphere(at(9.5, 25, -17), 0.0098, O(0.007, ['ftwL', 'handL'])));
    for (const [z, r] of [[3.5, 2.0], [-3.0, 1.7], [9.5, 1.5]]) p.push(roundCone(at(-11.5, 96, z * 1.3), at(-14.0, 6, z), 0.0018, r / 1000, O(0.0055, fa)));
    for (const [z, z1] of [[9, 12], [2, 4], [-6, -6]]) p.push(roundCone(at(12.5, 74, z), at(13.4, 2, z1), 0.0014, 0.0017, O(0.0060, fa)));
    // elbow and upper arm, and the rag of a sleeve that ends just past the elbow
    p.push(sphere(at(10, 249, -6), 0.0230, O(0.018, ['farmL', 'uarmL']))); p.push(roundCone(el, mix(el, up, 0.95), 0.0330, 0.0400, O(0.020, ['uarmL', 'farmL'])));
    const ax = el.clone().sub(up).normalize(), len = up.distanceTo(el), n = V(0, 0, 1).addScaledVector(ax, -ax.z).normalize(), sd = V().crossVectors(ax, n);
    p.push(custom([0.10, 1.10, -0.14, 0.50, 1.56, 0.14], (x, y, z) => { const dx = x - up.x, dy = y - up.y, dz = z - up.z, t = dx * ax.x + dy * ax.y + dz * ax.z, u = dx * n.x + dy * n.y + dz * n.z, v = dx * sd.x + dy * sd.y + dz * sd.z, g = atan2(v, u), wob = noise3(cos(g) * 1.7 + 3, sin(g) * 1.7, t * 21) * 0.0048 + noise3(cos(g) * 4 + 8, sin(g) * 4, t * 60 + sin(g) * 3) * 0.0016, hem = len + 0.040 + noise3(cos(g) * 1.9 + 9, sin(g) * 1.9, 2) * 0.050 + noise3(cos(g) * 7, sin(g) * 7, 5) * 0.012; return max((hypot(u, v) - 0.0470 + 0.0035 * sm(0.1, 0.3, t) - wob) * 0.72, (t - hem) * 0.8); }, { k: 0.0015, mat: Z.SHIRT, bones: ['uarmL', 'farmL'] }));
    return p;
  },
  hard(rig, prims) { // the nail of the middle finger has come off; the others stand a little long and were not cut for weeks
    const N = nailsOn(rig, prims, { ...HAND, mat: Z.TEETH, long: 0.0016 }).slice(0, 5), F = frame(rig); N.splice(1, 1);
    // the ring finger's is broken across: what is beyond the break is drawn back to it
    { const g = N[1], P = g.pos, c = rig.tip.f3bL, a = rig.J.f3bL, d = c.clone().sub(a).normalize(); let hi = -9; const t = (i) => (P[i] - c.x) * d.x + (P[i + 1] - c.y) * d.y + (P[i + 2] - c.z) * d.z; for (let i = 0; i < P.length; i += 3) hi = max(hi, t(i)); for (let i = 0; i < P.length; i += 3) { const s = (P[i] - c.x) * F.Z.x + (P[i + 1] - c.y) * F.Z.y + (P[i + 2] - c.z) * F.Z.z, cut = hi - 0.0052 - s * 0.55 + noise3(s * 900, 1, 2) * 0.0008, e = t(i) - cut; if (e > 0) { P[i] -= d.x * e; P[i + 1] -= d.y * e; P[i + 2] -= d.z * e; } } } return N;
  },
  paint(p, mw, ex, rig) {
    const F = this.F ||= frame(rig), q = F.in(p.x, p.y, p.z), n = noise3(p.x * 30, p.y * 30, p.z * 30), n2 = noise3(p.x * 110, p.y * 110, p.z * 110), w = mw[Z.TEETH] > 0.5 ? 0 : open(rig, F, p.x, p.y, p.z) * (mw[Z.SHIRT] < 0.5 ? 1 : 0), dry = mw[Z.TEETH] > 0.5 ? 0 : rubbed;
    if (w > 0.35) { const k = min(1, (w - 0.35) * 4); for (let i = 0; i < 8; i++) mw[i] *= 1 - k; mw[Z.FLESH] += k; ex[3] = k; }
    // old blood: thick on the fingers, run back along the arm because the hands were up; round every hole
    const run = max(0, noise3(q.z * 0.11, q.x * 0.11, q.y * 0.016 + 4)) * sm(190, 20, q.y); ex[2] = max(0, min(1, max(w * 1.15 + n2 * 0.25, 0.86 * sm(-52, -128, q.y) + n * 0.30 + n2 * 0.18, run * 1.25 + n2 * 0.22 - 0.08, mw[Z.TEETH] > 0.5 ? 0.35 + n2 * 0.5 : 0))); if (dry > 0) ex[2] = ex[2] * (1 - dry) + dry * min(ex[2], 0.60 + 0.26 * noise3(p.x * 210, p.y * 210, p.z * 210) + 0.10 * w);
    ex[1] = max(0, min(1, 0.42 + n * 0.5 + n2 * 0.2 + 0.35 * sm(-60, -140, q.y) + 0.30 * dry)); ex[0] = 0;
  },
  displace(p, rig) {
    const F = this.F ||= frame(rig), q = F.in(p.x, p.y, p.z); if (p.m[Z.SHIRT] > 0.5) return noise3(p.x * 34, p.y * 26, p.z * 34) * 0.0011; if (p.m[Z.TEETH] > 0.5) return noise3(p.x * 300, p.y * 60, p.z * 300) * 0.00012;
    let d = noise3(p.x * 55, p.y * 55, p.z * 55) * 0.0005, back = sm(2, 9, q.x);
    // veins stand out on the back of the hand and up the arm
    const v = noise3(q.z * 0.055 + 3, q.y * 0.021, 1.5 + q.x * 0.01), v2 = noise3(q.z * 0.07 + 11, q.y * 0.03 + 5, 4); d += back * (max(0, 1 - abs(v) * 15) + 0.6 * max(0, 1 - abs(v2) * 17)) * 0.00085 * sm(-88, -60, q.y);
    // the skin over the middle joints lies in folds, the hollow of the hand is creased
    for (const [k, r] of [['f1bL', 1], ['f2bL', 1], ['f3bL', 1], ['f4bL', 0.8], ['thbL', 0.9]]) { const j = rig.J[k], a = F.in(j.x, j.y, j.z), e = hypot(q.y - a.y, q.z - a.z, (q.x - a.x) * 0.6); if (e < 13 && q.x > a.x) d += sin((q.y - a.y) * 2.3 + sin(q.z * 0.8) * 0.6) * 0.00022 * r * sm(13, 5, e); }
    if (q.x < -4 && q.y < -10 && q.y > -92) { for (const [y0, k] of [[-38, 0.35], [-62, 0.20], [-74, -0.25]]) d -= 0.0011 * max(0, 1 - abs(q.y - y0 - q.z * k) / 1.9); }
    if (p.m[Z.FLESH] > 0.3) { const w = open(rig, F, p.x, p.y, p.z); d -= (q.y > 20 ? 0.0024 : 0.0009) * sm(0.4, 0.9, w) + abs(noise3(p.x * 260, p.y * 130, p.z * 260)) * 0.0010; } else { const w = open(rig, F, p.x, p.y, p.z); d += 0.0007 * sm(0.02, 0.28, w) * (q.y > 20 ? 1 : 0.5) * sm(-112, -100, q.y); }   // torn edges stand up
    return d;
  },
  parts(rig) {
    const F = frame(rig), c = F.at(0, -82, 4), cut = (x, y, z) => { const q = F.in(x, y, z); return max(q.y / 1000 - 0.030, hypot(x - c.x, y - c.y, z - c.z) - 0.135); };
    return [{ name: 'arm', cell: 0.0027, bounds: [0.10, 1.00, -0.16, 0.62, 1.56, 0.20], region: (x, y, z) => -(cut(x, y, z) + 0.008), tuck: cut }, { name: 'hand', cell: 0.00125, bounds: [c.x - 0.14, c.y - 0.14, c.z - 0.14, c.x + 0.14, c.y + 0.14, c.z + 0.14], region: cut }];
  },
};
