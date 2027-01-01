// A hand, bone by bone: the fan of the palm with its two cushions, knuckles with the cords that run to them, fingers
// that narrow between the joints and carry a pad at the end, a thumb on its own saddle, and a wrist with the knob of the
// ulna. Local millimetres in the frame of the hand bone: x out of the back of the hand, y towards the arm, z to the thumb.
import { V, SIDES, roundCone, sphere, custom, evalSDF } from './forms.js';
import { meshOf } from './hard.js';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, { hypot, max, min, abs } = Math;
// name, half width at the base, the middle joint, the last joint and the tip; how much longer than its bones it is
const FING = [['f1', 9.6, 9.4, 8.2, 6.6, 1.5], ['f2', 9.8, 9.6, 8.4, 6.8, 5.0], ['f3', 9.2, 9.0, 7.9, 6.4, 2.5], ['f4', 8.2, 7.9, 7.0, 5.8, -1.0]];
// a bar with an oval section between two points: r1, r2 half widths across, flat: depth over width, up: where its back looks
function bar(a, b, r1, r2, flat, up, o) {
  const ax = b.clone().sub(a), L = ax.length(); ax.divideScalar(L); const n = up.clone().addScaledVector(ax, -up.dot(ax)).normalize(), R = max(r1, r2), bb = [min(a.x, b.x) - R, min(a.y, b.y) - R, min(a.z, b.z) - R, max(a.x, b.x) + R, max(a.y, b.y) + R, max(a.z, b.z) + R], sd = V(0, 0, 0).crossVectors(ax, n);
  return custom(bb, (x, y, z) => { const dx = x - a.x, dy = y - a.y, dz = z - a.z, t = dx * ax.x + dy * ax.y + dz * ax.z, k = max(0, min(1, t / L)), r = r1 + (r2 - r1) * k, e = t - k * L, u = (dx * n.x + dy * n.y + dz * n.z) / flat, s = dx * sd.x + dy * sd.y + dz * sd.z; return (hypot(u, s, e) - r) * min(1, flat * 1.04); }, o);
}
// where the joints and the tip of every finger are, for the flesh and for the nails
function digits(rig, s, m, g, w) {
  const { J, tip, M } = rig, X = V(m, 0, 0).transformDirection(M['hand' + s]), Z = V(0, 0, 1).transformDirection(M['hand' + s]), out = [];
  for (const [n, r0, r1, r2, r3, more] of FING) { const A = J[n + 'a' + s], B = J[n + 'b' + s], ax = tip[n + 'b' + s].clone().sub(B), L = (ax.length() * 1000 + more) * g / 1000; ax.normalize(); const q = Math.min(0.66, 0.0243 * g / L), C = B.clone().addScaledVector(ax, L * q), d = ax.clone().addScaledVector(X, -0.24).normalize(), T = C.clone().addScaledVector(d, L * (1 - q)); out.push({ n, A, B, C, T, d, up: X.clone().addScaledVector(d, -X.dot(d)).normalize(), r: [r0, r1, r2, r3].map((v) => v * w * g / 1000), a: n + 'a' + s, b: n + 'b' + s }); }
  { const A = J['tha' + s], B = J['thb' + s], ax = tip['thb' + s].clone().sub(B), L = ax.length() * g; ax.normalize(); const up = X.clone().multiplyScalar(0.80).addScaledVector(Z, 0.60), C = B.clone().addScaledVector(ax, L * 0.22), T = B.clone().addScaledVector(ax, L * 1.06); out.push({ n: 'th', A, B, C, T, d: ax, up: up.addScaledVector(ax, -up.dot(ax)).normalize(), r: [11.0, 10.2, 10.0, 8.6].map((v) => v * w * g / 1000), a: 'tha' + s, b: 'thb' + s }); } return out;
}
// o: size, slim (1 = a broad working hand), age 0..1, mat, bulk: metres added all over (a glove), soft: less of what is under the skin
export function handOn(prims, rig, o) {
  const { M } = rig, g = o.size ?? 1, w = o.slim ?? 1, mat = o.mat, B = o.bulk ?? 0, sf = 1 - (o.soft ?? 0), age = o.age ?? 0.3;
  for (const [s, m] of SIDES) {
    const at = (x, y, z) => V(x * m * g / 1000, y / 1000, z * g * w / 1000).applyMatrix4(M['hand' + s]), X = V(m, 0, 0).transformDirection(M['hand' + s]), Y = V(0, 1, 0).transformDirection(M['hand' + s]), Z = V(0, 0, 1).transformDirection(M['hand' + s]), hb = ['hand' + s], R = (v) => v * g / 1000 + B, add = (q) => prims.push(q), O = (k, bones = hb) => ({ k, mat, bones }), D = digits(rig, s, m, g, w);
    // wrist, wider than it is thick, and the knob on its outer side
    add(bar(at(0, 50, -1), at(1, 2, 0), R(28.0), R(28.0), 0.72, X, O(0.014, ['farm' + s, 'ftw' + s, 'hand' + s]))); if (sf > 0.3) add(sphere(at(9.5, 27, -17.5), R(9.0), O(0.010, ['farm' + s, 'ftw' + s])));
    // the palm: four rays of bone side by side, arched like a shallow roof
    const arch = [-1.5, 1.5, 0.5, -3.5], wr = [12, 4, -5, -13]; D.slice(0, 4).forEach((f, i) => { const q = f.A.clone().addScaledVector(X, arch[i] * g / 1000 - 0.0005).addScaledVector(Y, 0.0015); add(bar(at(1.5 + arch[i] * 0.5, -6, wr[i]), q, R(13.5 - i * 0.6), R([11.6, 11.8, 11.2, 10.2][i]), 0.90, X, O(0.010, [...hb, f.a]))); });
    add(bar(at(-4, -30, 2), at(-3.5, -76, 1), R(20), R(26), 0.42, X, O(0.012)));                                        // fills the hollow of the hand
    add(bar(at(-9.5, -14, 14), at(-13.0, -52, 27), R(13.0), R(12.5), 0.95, Z, O(0.013, [...hb, 'tha' + s]))); add(bar(at(-8.5, -18, -19), at(-7.5, -66, -24.5), R(12.5), R(11.5), 1.0, X, O(0.012)));   // ball of the thumb, and the cushion across from it
    // ---- fingers
    for (const f of D.slice(0, 4)) {
      const [r0, r1, r2, r3] = f.r.map((v) => v + B), P = (a, b, t) => a.clone().lerp(b, t), up = f.up, dn = (p, v) => p.clone().addScaledVector(X, v * g / 1000);
      add(sphere(dn(f.A, 2.8), r0 * 1.05, O(0.0065, [...hb, f.a])));                                                       // knuckle
      add(bar(P(f.A, f.B, 0.0), P(f.A, f.B, 0.60), r0 * 1.02, r1 * 0.94, 0.95, X, O(0.0060, [f.a, ...hb]))); add(bar(P(f.A, f.B, 0.60), f.B, r1 * 0.93, r1 * 0.98, 0.96, X, O(0.0030, [f.a])));
      add(sphere(dn(f.B, 0.6), r1 * 0.985, O(0.0030, [f.a, f.b]))); add(bar(f.B, P(f.B, f.C, 0.80), r1 * 0.95, r2 * 0.97, 0.93, X, O(0.0028, [f.b]))); add(sphere(dn(f.C, 0.2), r2 * 0.99, O(0.0028, [f.b])));
      add(bar(f.C, f.T, r2 * 0.95, r3, 0.86, up, O(0.0028, [f.b]))); add(roundCone(dn(P(f.C, f.T, 0.50), -1.8), dn(P(f.C, f.T, 0.86), -1.5), r3 * 0.86, r3 * 0.78, O(0.0040, [f.b])));   // the pad
      if (sf > 0.3) add(roundCone(at(12.4, -14, wr[D.indexOf(f)] * 0.75), dn(f.A, 11.6).addScaledVector(Y, 0.004), R(1.5) * sf, R(1.9) * sf, O(0.0075 - age * 0.0015)));   // the cord on the back
    }
    // ---- thumb: saddle, two joints, a broad end
    { const f = D[4], [r0, r1, r2, r3] = f.r.map((v) => v + B), P = (a, b, t) => a.clone().lerp(b, t), c0 = at(-3, -12, 19); add(bar(c0, f.A, R(12.5), r0 * 1.05, 0.95, f.up, O(0.012, [...hb, 'tha' + s]))); add(bar(f.A, P(f.A, f.B, 0.86), r0 * 1.02, r1 * 0.93, 0.95, f.up, O(0.0080, ['tha' + s, ...hb]))); add(sphere(P(f.A, f.B, 0.93).addScaledVector(f.up, 0.0010), r1 * 1.04, O(0.0040, ['tha' + s, 'thb' + s])));
      add(bar(f.B, f.C, r1 * 0.94, r2 * 0.98, 0.92, f.up, O(0.0035, ['thb' + s]))); add(bar(f.C, f.T, r2 * 0.99, r3, 0.80, f.up, O(0.0035, ['thb' + s]))); add(roundCone(P(f.C, f.T, 0.45).addScaledVector(f.up, -0.0026), P(f.C, f.T, 0.85).addScaledVector(f.up, -0.0022), r3 * 0.84, r3 * 0.76, O(0.0045, ['thb' + s])));
      add(bar(P(f.A, f.B, 0.28), at(-3, -66, 31), R(7.0), R(7.5), 1.0, Z, O(0.013, [...hb, 'tha' + s]))); }                 // the skin between thumb and hand
  }
}
// nails laid on the finished fingers: a thin curved plate, rounded at the root, standing a little over the flesh at its end
export function nailsOn(rig, prims, o) {
  const out = []; for (const [s, m] of SIDES) { const near = prims.filter((p) => p.op === 'sub' || (p.bones || []).some((b) => /^(f\d|th)/.test(b) && b.endsWith(s))); for (const f of digits(rig, s, m, o.size ?? 1, o.slim ?? 1)) {
    const th = f.n === 'th', r = f.r[3] * (th ? 0.98 : 1.0), sd = V(0, 0, 0).crossVectors(f.d, f.up).normalize(), L = f.T.distanceTo(f.C), v0 = th ? 0.42 : 0.44, nu = 8, nv = 8, P = [], T = [], long = o.long ?? 0.0006; for (let j = 0; j <= nv; j++) { const v = j / nv, root = Math.sqrt(max(0, 1 - (1 - min(1, v / 0.28)) ** 2)), end = Math.sqrt(max(0, 1 - max(0, (v - 0.84) / 0.16) ** 2 * 0.75)), wd = r * 0.86 * (0.50 + 0.50 * root) * (0.45 + 0.55 * end); for (let k = 0; k <= nu; k++) { const u = k / nu * 2 - 1, q = f.C.clone().lerp(f.T, v0).addScaledVector(f.d, (L * (1 - v0) + r * 0.72 + long) * v - u * u * 0.0005).addScaledVector(sd, u * wd).addScaledVector(f.up, r * 2); for (let n = 0; n < 40; n++) { const d = evalSDF(near, q.x, q.y, q.z); if (d < 0.0001) break; q.addScaledVector(f.up, -d * 0.8); if (q.clone().sub(f.T).dot(f.up) < r * 0.10) break; } const h = -0.0005 * sm(0.20, 0, v) - 0.0005 * sm(0.72, 1, abs(u)) + 0.00045; P.push(q.addScaledVector(f.up, h)); } }
    for (let i = 0; i <= nu; i++) for (let j = nv - 2; j <= nv; j++) { const a = P[(nv - 2) * (nu + 1) + i], b = P[(nv - 3) * (nu + 1) + i], e = a.clone().sub(b); if (j > nv - 2) { const q = a.clone().addScaledVector(e, j - nv + 2), g = P[j * (nu + 1) + i]; const lift = q.sub(g).dot(f.up); if (lift > 0) g.addScaledVector(f.up, lift * 0.8); } }   // it goes on straight where the finger rounds off
    for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const g = (x, y) => y * (nu + 1) + x; T.push([g(k, j), g(k, j + 1), g(k + 1, j + 1)], [g(k, j), g(k + 1, j + 1), g(k + 1, j)]); } const [a, b, c] = T[20], n = P[b].clone().sub(P[a]).cross(P[c].clone().sub(P[a])); if (n.dot(f.up) < 0) for (const t of T) [t[1], t[2]] = [t[2], t[1]]; out.push(meshOf(P, T, { crease: 80, mat: o.mat, bones: [f.b], ex: [1, 0, 0, 0] })); } } return out;
}
