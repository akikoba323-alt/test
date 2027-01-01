// A living head, built the way it is measured. First the bone: horizontal contours from the brow to under the chin
// (bizygomatic, bigonial, minimal frontal breadth, nasion, subnasale, menton and so on, from published adult means),
// a cranium with its own length, breadth and slope, and a neck with a front, a back and a lean. Then what lies on it,
// a millimetre or two at a time: brow, orbit, cheekbone, fat, folds, lips, and the muscles of the neck.
// Lengths inside this file are millimetres from the head joint; the head is drawn 5% larger in the game, so the
// means are divided by 1.05 here. Eyes, lips, brows and nostrils stay where the face rig (render/facerig.js) expects them.
import { V, off, SIDES, ellipsoid, roundCone, torus, sphere, basisEuler, custom, noise3 } from './forms.js';
import { EYE as E0, lids, chain } from './deadhead.js';
import { hole } from './features.js';
import { BONE_INDEX } from './rig.js';
export const EYE = [E0[0], E0[1], 0.0618, E0[3]];   // a living eye sits a little deeper in its socket

const { exp, hypot, sin, cos, max, min, abs, atan2, sqrt, sign, PI } = Math;
const sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, g1 = (x, s) => exp(-(x * x) / (s * s)), g2 = (x, y, cx, cy, sx, sy) => exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2), smax = (a, b, k) => { const h = max(0, k - abs(a - b)) / k; return max(a, b) + h * h * k * 0.25; }, smin = (a, b, k) => -smax(-a, -b, k), mixf = (a, b, t) => a + (b - a) * t;
// a table [x, value, value, ...] read smoothly (monotone cubic, so nothing overshoots). Returns value k at x
function curve(T, k = 1) {
  const n = T.length, X = T.map((t) => t[0]), Y = T.map((t) => t[k]), d = [], m = []; for (let i = 0; i + 1 < n; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t; return Y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + Y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
// signed distance to an open line of points in the plane (+ on its left as it runs), and how far along it that is
function along(P, x, y) { let b = 1e9, s = 1, u = 0; const n = P.length - 1; for (let i = 0; i < n; i++) { const [x0, y0] = P[i], ex = P[i + 1][0] - x0, ey = P[i + 1][1] - y0, t = max(0, min(1, ((x - x0) * ex + (y - y0) * ey) / (ex * ex + ey * ey))), dx = x - x0 - ex * t, dy = y - y0 - ey * t, d = dx * dx + dy * dy; if (d < b) { b = d; s = ex * dy - ey * dx >= 0 ? 1 : -1; u = (i + t) / n; } } return [s * sqrt(b), u]; }

// ---- bone. height: half breadth, depth pairs from the midline round to behind the ear. An average grown man
const ROWS = {
  172: [[0, 50], [19, 47], [34, 37], [46, 20], [52.5, 2], [55, -20], [54.5, -45]], 158: [[0, 66], [22, 62.5], [41, 50], [53, 31], [60, 10], [63.5, -15], [64, -45]],
  144: [[0, 75], [23, 71.5], [41.5, 60], [53.5, 42], [61, 20], [66, -6], [68.5, -45]], 131: [[0, 79.5], [24, 76.5], [42.5, 65.5], [53, 48], [60, 27], [66, 0], [71.5, -45]],
  118: [[0, 82.5], [24, 79.5], [42, 68.5], [51.5, 53], [58, 31], [65, 6], [72, -45]], 106: [[0, 84.8], [14, 84.8], [27, 81.5], [40, 73.5], [48.5, 62], [54, 46], [60, 25], [65.5, 3], [71.5, -45]],
  95: [[0, 80.5], [14, 79], [27, 76], [39, 71], [48, 61.5], [54, 46.5], [60.5, 23], [65.5, 2], [71, -45]], 84: [[0, 76], [14, 72.5], [27, 73], [38, 69.5], [48, 60.5], [54.5, 45], [61.5, 21], [66, 2], [70, -45]],
  72: [[0, 79], [14, 75.5], [26, 74.5], [37, 70.5], [47, 62], [55, 47], [62, 26], [66, 7], [67, -12], [67, -45]], 60: [[0, 82], [14, 79], [25, 76.5], [35, 71.5], [45, 63], [53.5, 49], [60.5, 30], [65, 12], [65.5, -8], [64, -45]],
  46: [[0, 87], [13, 83.5], [22, 78.5], [31, 71.5], [41, 60.5], [49.5, 47], [57, 29], [61, 12], [61.5, -6], [60, -45]], 32: [[0, 88.5], [12, 86], [21, 80], [30, 71.5], [39, 61], [47.5, 46.5], [54.5, 28], [58.5, 11], [59, -6], [56, -45]],
  18: [[0, 86.3], [12, 84.2], [21, 78], [29, 71], [38, 59.5], [46.5, 44.5], [53, 26.5], [57, 9], [57, -6], [53, -45]], 6: [[0, 82.5], [12, 80], [21, 74], [29, 66.5], [37.5, 55], [45.5, 40], [52, 22], [55, 6], [54.5, -8], [50, -45]],
  '-6': [[0, 84], [11, 81.5], [20, 74.5], [28, 65], [36.5, 51.5], [44.5, 36], [50.5, 19], [53, 4], [52, -8], [48, -45]], '-17': [[0, 83.5], [10, 81], [18.5, 73.5], [26.5, 63], [34.5, 49], [42, 34], [48, 18], [50.5, 3], [49, -8], [46, -45]],
  '-28': [[0, 77], [10, 74], [18, 66], [26, 55], [34, 41], [41, 26], [46.5, 10], [47.5, -4], [45, -45]], '-44': [[0, 62], [10, 59], [18, 51], [26, 40], [33, 28], [40, 13], [44, -2], [43, -45]],
};
const NT = 640, Y0 = -50, Y1 = 176, DY = 0.75, NY = Math.round((Y1 - Y0) / DY) + 1, TAU = PI * 2;
// a closed sheet wrapped round an upright axis, stored as distances: smooth to read, quick to read
function sheet(R, rows, y0, dy) {
  const S = new Float32Array(rows * NT); for (let j = 0; j < rows; j++) for (let i = 0; i < NT; i++) { const a = R[j * NT + (i + 1) % NT] - R[j * NT + (i + NT - 1) % NT], b = R[min(rows - 1, j + 1) * NT + i] - R[max(0, j - 1) * NT + i], r = R[j * NT + i]; S[j * NT + i] = 1 / sqrt(1 + (a / (2 * TAU / NT * r)) ** 2 + (b / (2 * dy)) ** 2); }
  const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return (t, y, r) => { let u = (t / TAU + 0.5) * NT; const v = max(0, min(rows - 1.001, (y - y0) / dy)), i = Math.floor(u), j = v | 0, fu = u - i, fv = v - j, c = [0, 1, 2, 3].map((k) => (i + k - 1 + NT * 2) % NT), row = (n) => { const q = max(0, min(rows - 1, n)) * NT; return cr(R[q + c[0]], R[q + c[1]], R[q + c[2]], R[q + c[3]], fu); }; return (r - cr(row(j - 1), row(j), row(j + 1), row(j + 2), fv)) * S[j * NT + c[1]]; };
}
const blurred = (R, rows, n) => { const K = [0.06, 0.24, 0.40, 0.24, 0.06]; for (let it = 0; it < n; it++) { let G = R.slice(); for (let j = 0; j < rows; j++) for (let i = 0; i < NT; i++) { let s = 0; for (let k = -2; k < 3; k++) s += K[k + 2] * G[j * NT + (i + k + NT) % NT]; R[j * NT + i] = s; } G = R.slice(); for (let j = 0; j < rows; j++) for (let i = 0; i < NT; i++) { let s = 0; for (let k = -2; k < 3; k++) s += K[k + 2] * G[max(0, min(rows - 1, j + k)) * NT + i]; R[j * NT + i] = s; } } return R; };

export const LIP = 0.0185, GAP = 0.0016;   // where the lips meet; half the gap they are sculpted with (the jaw closes it)
// the edge of the lips, in the shape the skin is painted with (render/live.js)
const lipEdge = (x, lw, up, o) => { const u = min(1, abs(x) / lw), a = (1 - u * u) ** 0.65; return up ? 18.6 + o.lipU * (0.40 * a + 0.60 * (1 - u) ** 0.80) + (1.3 * g1(abs(x) - 5.8, 2.8) - 1.2 * g1(x, 2.6)) * a : 18.4 - o.lipL * a; };

// Everyone starts from these and says what is different. Numbers are factors, or millimetres where they add
const BASE = { fem: 0, age: 0.3, vault: [1, 1, 1], slope: 0, occiput: 0, brow: 1, browW: 1, temple: 1, cheek: 1, malar: 0, hollow: 1, zyg: 1, jaw: 1, gonY: 2, chinW: 1, chinF: 0, chinL: 1, chin: 1, cleft: 0, fat: 0, jowl: 0, sub: 0, masseter: 1, fold: 1, bag: 1, trough: 1, lips: 1, lipU: 8.6, lipL: 10, philtrum: 1, mid: 0, orbit: 0, hood: 0, neck: 1, neckF: 0, throat: 1, cords: 1, asym: 0.5, nose: {}, ear: {} };
const full = (o) => ({ ...BASE, ...o, fem: o.female ? 1 : o.fem ?? 0 });

export function makeFace(o0) {
  const o = full(o0), a = o.age, fem = o.fem, lw = (o.mouthW ?? 1) * 25.0 * (1 - fem * 0.10), as = o.asym;
  // ---- the bone, person by person: breadth at every height, and how far the middle of the face stands forward
  const brd = curve([[-44, o.jaw * mixf(1, o.chinW, 0.8)], [-22, o.chinW * mixf(1, o.jaw, 0.5)], [-8, mixf(o.chinW, o.jaw, 0.6)], [8, o.jaw], [30, mixf(o.jaw, o.zyg, 0.45)], [62, o.zyg], [84, mixf(o.zyg, o.browW, 0.5)], [106, o.browW], [135, mixf(o.browW, o.vault[0], 0.6)], [172, o.vault[0]]]);
  const fwd = curve([[-30, o.chinF - 1], [-14, o.chinF], [4, o.chinF * 0.45 + o.mid * 0.4], [20, o.mid + fem * -0.5], [44, o.mid], [62, o.mid * 0.5], [84, 0], [96, -fem * 0.1], [106, (o.brow - 1) * 1.6 - fem * 1.7], [120, -o.slope * 0.35 - fem * 0.2], [140, -o.slope + fem * 1.6], [158, -o.slope * 1.9 + fem * 2.2], [172, -o.slope * 2.6 + fem * 2.0]]);
  const chinY = (y) => y > 10 ? y : 10 + (y - 10) / o.chinL, ys = Object.keys(ROWS).map(Number).sort((p, q) => p - q), sz = 1 - fem * 0.055;
  const cols = ys.map((y) => { const k = brd(y > 10 ? y : 10 + (y - 10) * o.chinL) * sz, f = fwd(y), P = ROWS[y].map(([x, z]) => [x * k, z * (1 - fem * 0.022) + f * max(0, z / hypot(x, z)) ** 1.3]), A = P.map(([x, z]) => atan2(x, z)), R = P.map(([x, z]) => hypot(x, z)), C = curve([[-A[1], R[1]], ...A.map((t, i) => [t, R[i]]), [2.6, R[R.length - 1] * 1.0], [PI + 0.01, R[R.length - 1]]]); return Float32Array.from({ length: NT }, (_, i) => C(abs((i / NT - 0.5) * TAU))); });
  const B = new Float32Array(NY * NT); for (let i = 0; i < NT; i++) { const C = curve(ys.map((y, j) => [y, cols[j][i]])); for (let j = 0; j < NY; j++) B[j * NT + i] = C(chinY(Y0 + j * DY)); } blurred(B, NY, 7);

  // ---- what lies on it. x: away from the middle, y up, z forward, s: +1 on their left
  const FOLD = [[16.5, 61], [21.5, 55.5], [25.8, 47], [29.2, 37], [31.8, 27], [33.0, 16]], MAR = [[28.5, 15], [31, 5], [30.5, -5], [27, -14]], WING = [[15.5, 59.5], [19.0, 55], [20.2, 49.5], [18.6, 44]], TEAR = [[14.5, 80], [19, 73], [25, 67.5], [34, 64.5], [43, 67]];
  const on = (x, y, z, s) => {
    const side = sm(36, 46, x); let d = 0;
    // brow: the arch over each eye, thick near the nose, and the swelling between
    { const e = y - (104.5 + x * 0.10 - max(0, x - 37) * 0.52); d += (1 - fem * 0.72) * o.brow * (1.7 * g1(e, 7.5) * sm(4, 19, x) * sm(62, 42, x) * mixf(1, 0.75, sm(20, 44, x)) + 0.9 * g2(x, y, 14, 108.5, 11, 7.5) + 0.4 * g2(x, y, 0, 107, 9, 9)) * (1 + as * 0.10 * s); d -= (1 - fem * 0.6) * (0.5 + a * 0.5) * g1(y - 119, 7) * sm(44, 20, x); }
    d += 1.0 * g2(x, y, 25, 142, 16, 15);                                                                                                // the two rounds of the forehead
    // orbit: deepest at the inner corner and under the brow
    d -= (4.0 - fem * 0.8) * g2(x, y, 17.0, 85.5, 5.5, 7.5); d -= (1.2 + o.orbit - fem * 1.1) * g2(x, y, 28, 95.5, 13, 5.5); d += fem * 1.3 * g2(x, y, 15, 97, 10, 7); d -= (0.3 + a * 0.8 + o.orbit * 0.4) * g2(x, y, 31, 70.5, 13, 4.2);
    { const [q, u] = along(TEAR, x, y), w = sm(0, 0.12, u) * sm(1, 0.6, u); d -= o.trough * (0.35 + a * 1.15) * g1(q, 2.9) * w; d += o.bag * (0.2 + a * 1.5) * g2(x, y, 31.5, 71.5 + (x - 31) * 0.10, 11, 3.0); }
    // cheekbone, its arch back to the ear, the hollow under it, the fat in front
    d += o.cheek * (2.3 + fem * 0.5) * g2(x, y, 47, 63, 14, 10.5) * (1 + as * 0.10 * s); d += side * o.cheek * 0.8 * g1(y - 67, 9) * sm(-10, 8, z) * sm(58, 40, z); d -= o.hollow * 2.7 * g2(x, y, 46, 29, 12.5, 16) * (1 - as * 0.10 * s); d += (o.malar + fem * 1.0) * g2(x, y, 33, 53, 13, 12); d += o.fat * (2.6 * g2(x, y, 42, 26, 18, 22) + 1.2 * g2(x, y, 33, 50, 15, 14));
    // the chewing muscle, and the temple
    d += side * o.masseter * (1.9 - fem * 1.1) * exp(-(((z - 15) / 14) ** 2) - ((y - 15 - (z - 15) * 0.25) / 20) ** 2); d -= side * o.temple * (1.6 + a * 0.9) * exp(-(((z - 36) / 15) ** 2) - ((y - 120) / 19) ** 2);
    // from the wing of the nose to beside the mouth: the cheek hangs over the line. Then down from the corner
    { const [q, u] = along(FOLD, x, y), w = sm(0, 0.22, u) * sm(1.0, 0.62, u), dp = o.fold * (0.25 + a * 1.35 - fem * 0.10) * (1 + as * 0.15 * s); d += w * dp * (-0.36 * g1(q, 1.9 + fem * 0.5) - 0.70 * g1(q + 1.2, 4.4) + 1.20 * (q > 0 ? g1(q - 6.5, 7.0) : 0) * sm(-1, 4.5, q)); }
    { const [q, u] = along(MAR, x, y), w = sm(0, 0.25, u) * sm(1, 0.6, u); d -= w * max(0, a - 0.25) * 1.3 * o.fold * g1(q, 2.3); d += o.jowl * 2.4 * g2(x, y, 38, -7, 9.5, 12) + w * 0; d -= o.jowl * 1.1 * g2(x, y, 24, -19, 6, 7); }
    d -= (1.8 + a * 0.5) * g1(along(WING, x, y)[0], 2.0) * sm(61, 55, y);                                                                // the crease round the wing of the nose
    // ---- mouth: the two lips as they roll out and turn in, the edge that catches light, the groove above
    if (x < lw * 1.35 && y > -14 && y < 50) {
      const u = x / lw, k = max(0, 1 - u * u), kA = k ** 0.55, yu = lipEdge(x, lw, 1, o), yl = lipEdge(x, lw, 0, o), L = o.lips * (1 + fem * 0.10); const ku = (y - 18.5) / max(0.6, yu - 18.5), kl = (18.5 - y) / max(0.6, 18.5 - yl);
      if (ku >= 0) d += L * kA * 3.3 * (ku <= 1 ? sm(-0.10, 0.50, ku) * (1 - 0.46 * sm(0.42, 1.05, ku)) : 0.54 * exp(-(y - yu) / 4.2)) * (1 + 0.10 * g1(x, 3.5) * g1(ku - 0.3, 0.3)) + kA * 0.45 * g1(y - yu - 0.4, 1.15);
      else d += L * kA * 4.0 * (kl <= 1 ? sm(-0.10, 0.46, kl) * (1 - 0.50 * sm(0.48, 1.05, kl)) : 0.50 * exp(-(yl - y) / 2.6)) * (1 + 0.09 * g1(x - 6.5, 4.5) - 0.07 * g1(x, 2.2)) + kA * 0.25 * g1(y - yl + 0.3, 1.1);
      const ph = sm(29, 33, y) * sm(44, 37, y), px = mixf(5.2, 3.4, sm(30, 42, y)); d += o.philtrum * ph * (0.75 * g1(x - px, 1.7) - 0.75 * g1(x, 2.3));
    }
    d -= (1.2 - fem * 0.4) * g2(x, y, lw + 1.8, 17.8, 3.8, 3.6); d += 0.9 * g2(x, y, lw + 8.0, 17, 6, 10);                                   // the corner sinks in, and the knot of muscle beside it
    d -= (2.0 + a * 0.5) * g1(y - 3.2 + x * x * 0.018, 3.6) * sm(23, 9, x); d -= 0.9 * g2(x, y, 16, 9, 6, 5);                            // under the lower lip
    { const yc = 10 - 23.5 * o.chinL; d += o.chin * (2.2 - fem * 0.6) * g2(x, y, 0, yc, 15 * o.chinW, 9) + o.chin * (0.9 - fem * 0.7) * g2(x, y, 12 * o.chinW, yc - 3, 7, 7); d -= o.cleft * 1.3 * g1(x, 2.2) * g1(y - yc + 1, 7); }
    return d;
  };
  const G = new Float32Array(NY * NT); for (let j = 0; j < NY; j++) { const y = Y0 + j * DY; for (let i = 0; i < NT; i++) { const t = (i / NT - 0.5) * TAU, r = B[j * NT + i]; if (abs(t) > 2.0) { G[j * NT + i] = r; continue; } const a1 = B[j * NT + (i + 1) % NT] - B[j * NT + (i + NT - 1) % NT], b1 = B[min(NY - 1, j + 1) * NT + i] - B[max(0, j - 1) * NT + i], nr = 1 / sqrt(1 + (a1 / (2 * TAU / NT * r)) ** 2 + (b1 / (2 * DY)) ** 2), x = sin(t) * r, z = cos(t) * r; G[j * NT + i] = r + on(abs(x), y, z, x < 0 ? -1 : 1) * sm(-14, 4, z) / max(0.6, nr); } } blurred(G, NY, 1);
  const face = sheet(G, NY, Y0, DY);
  // ---- lower edge of the jaw, looked at from the side: chin, body, angle, and up to the ear
  const me = 10 - 34.5 * o.chinL + fem * 1.5, JL = curve([[-20, 46], [-13, 28], [-6, o.gonY + 7], [3, o.gonY], [14, o.gonY - 5], [32, mixf(o.gonY - 8, me, 0.50)], [50, me + 4.5], [64, me + 0.8], [76, me], [92, me + 2]]);
  const [vb, vl, vh] = o.vault, rx = 72.5 * vb * sz, ry = 85 * vh * (1 - fem * 0.028), rzf = 88 * (1 - fem * 0.03) - o.slope * 0.8, rzb = 89.5 * vl * sz, P = 2.24;
  const head = (X, Y, Z) => { // metres in, metres out
    const x = X * 1000, y = Y * 1000, z = Z * 1000, ax = abs(x), cy = 112.5, cz = -12; if (y < -95) return 0.05;
    const e = [ax / rx, abs(y - cy) / ry, abs(z - cz) / (z > cz ? rzf : rzb)], l = (e[0] ** P + e[1] ** P + e[2] ** P) ** (1 / P) || 1e-6, gl = hypot(e[0] ** (P - 1) / rx, e[1] ** (P - 1) / ry, e[2] ** (P - 1) / (z > cz ? rzf : rzb)) / l ** (P - 1) || 1 / rx; let sk = (l - 1) / gl * min(1, 0.6 + 0.4 * l);
    sk -= 1.2 * exp(-(((ax - 54) / 28) ** 2) - ((y - 150) / 30) ** 2 - ((z + 42) / 34) ** 2) + (2.5 + o.occiput) * exp(-((ax / 34) ** 2) - ((y - 108) / 24) ** 2 - ((z + 100) / 26) ** 2) ;
    if (y > 196 || y < -60) return (y < -60 ? max(sk, 10) : sk) / 1000; const r = hypot(x, z); let f = face(atan2(x, z), y, max(r, 1e-3)) * 0.96;
    { const side = ax / (ax + 14 + max(0, z) * 0.45), fl = JL(z) + (1 - side) * mixf(7.5, -3.5, min(1, o.sub)) * sm(74, 48, z) * sm(-10, 20, z); f = smax(f, (fl - y) * 0.86, mixf(12, 17, min(1, o.fat + o.jowl * 0.6)) * mixf(0.8, 1, sm(70, 40, z))); }
    f = smax(f, (-14 - z + max(0, 46 - y) * 0.55) * 0.86, 14); f = smax(f, (y - 166) * 0.9, 22); return smin(f, sk, 11) / 1000;
  };
  // ---- neck: a front, a back and a half breadth at every height, then what runs under the skin
  const nk = o.neck * (1 - fem * 0.115), NR = [[-130, 78, 27, -98], [-112, 69, 30, -92], [-90, 61.5, 33, -84], [-66, 58.0, 35, -76], [-40, 57.0, 35.5, -71.5], [-14, 56.5, 32, -71], [12, 55.5, 24, -75], [38, 53, 12, -83], [62, 49, -2, -90], [84, 38, -22, -84], [100, 22, -40, -74]], na = curve(NR, 1), nf = curve(NR, 2), nb = curve(NR, 3), N0 = -152, ND = 1.0, NN = 253, NG = new Float32Array(NN * NT), axis = (y) => mixf((nf(y) + nb(y)) / 2, -21, 1 - nk) - 1;
  for (let j = 0; j < NN; j++) { const y = N0 + j * ND, A = na(y) * nk, f = (nf(y) - nb(y)) / 2 * nk, zc = axis(y); for (let i = 0; i < NT; i++) { const t = (i / NT - 0.5) * TAU, at = abs(t), s = sin(t), c = cos(t), F = f + (c > 0 ? o.neckF * c : 0), n = 2.12; let r = (abs(s / A) ** n + abs(c / F) ** n) ** (-1 / n); const deg = at * 57.3, sd = 1 + as * 0.12 * (t < 0 ? -1 : 1);
    const ts = curveS(y); let d = o.cords * (2.6 - fem * 0.5) * sd * exp(-(((deg - ts) / mixf(8.5, 12, sm(-60, 20, y))) ** 2)) * sm(44, 20, y); d -= o.cords * (1.1 + a * 0.5) * exp(-(((deg - ts + 17) / 9) ** 2)) * sm(14, -12, y) * sm(-112, -90, y); d -= o.cords * 1.5 * exp(-(((deg - ts - 22) / 13) ** 2)) * sm(-20, -60, y);   // the cord from behind the ear to the breastbone, and the hollows on either side
    const xw = s * r; d += (1 - fem * 0.85) * o.throat * (4.0 * g1(y + 56, 7.5) * g1(xw, 6.0) + 1.8 * g2(abs(xw), y, 7, -51, 6, 9)) + (1 - fem * 0.4) * 1.3 * g1(y + 76, 6) * g1(xw, 12) * sm(70, 30, deg);   // larynx
    d += 2.6 * exp(-(((deg - 146) / 17) ** 2)) * sm(-120, -30, y) * sm(70, 30, y) - 1.8 * exp(-(((180 - deg) / 11) ** 2)) * sm(-100, -40, y); d += o.sub * (4.5 * g2(xw, y, 0, -34, 26, 11) * sm(75, 40, deg) + 1.6 * a * g1(y + 49, 3.2) * sm(80, 30, deg)) - a * 0.50 * (g1(y + 42 + 3.5 * sin(t * 1.9 + 0.8), 2.8) * sm(-0.15, 0.35, noise3(t * 2.1, 1.3, as * 3)) + g1(y + 63 - 3.0 * sin(t * 2.3 + 0.4), 3.2) * sm(-0.10, 0.40, noise3(t * 1.8, 7.7, as * 3))) * sm(85, 40, deg) * (1 - o.sub * 0.6);
    if (a > 0.6) d += (a - 0.6) * 2.2 * o.cords * exp(-(((deg - 20 - (y + 30) * 0.06) / 4.5) ** 2)) * sm(-30, -42, y) * sm(-105, -80, y); NG[j * NT + i] = r + d; } } blurred(NG, NN, 1); const ng = sheet(NG, NN, N0, ND);
  head.neck = (X, Y, Z) => { const y = Y * 1000, x = X * 1000, z = Z * 1000 - axis(max(N0, min(100, y))); return max(ng(atan2(x, z), y, max(1e-3, hypot(x, z))) * 0.97, y - 97, N0 + 2 - y) / 1000; }; head.o = o; return head;
}
const curveS = curve([[-112, 15], [-90, 23], [-60, 38], [-30, 56], [0, 78], [30, 102], [50, 112]]);

const LINE = [[0.20, 0.158], [0.062, 0.157], [0.052, 0.150], [0.043, 0.136], [0.035, 0.120], [0.025, 0.111], [0.012, 0.103], [0.004, 0.090], [0.000, 0.070], [-0.009, 0.066], [-0.012, 0.086], [-0.016, 0.108], [-0.026, 0.113], [-0.038, 0.104], [-0.043, 0.082], [-0.047, 0.060], [-0.056, 0.040], [-0.085, 0.029], [-0.20, 0.026]];
// how far inside the hair a point of the head lies, below nothing outside it
export function hairEdge(o, x, Y, Zz) { const X = abs(x), f0 = o.hairline ?? 0.158, rec = o.recede ?? 0; let q = 9, yl = 0; for (let i = 0; i + 1 < LINE.length; i++) { const [z0, y0] = LINE[i], [z1, y1] = LINE[i + 1], f = (f0 - 0.158) * sm(0.006, 0.042, Zz) + (Zz > 0.03 ? 0.0030 * g1(X, 0.016) + rec * 0.016 * g1(X - 0.040, 0.016) * sm(0.03, 0.05, Zz) : 0), ax = Zz - z0, ay = Y - y0 - f, bx = z1 - z0, by = y1 - y0, t = max(0, min(1, (ax * bx + ay * by) / (bx * bx + by * by))); q = min(q, hypot(ax - bx * t, ay - by * t)); if (Zz <= z0 && Zz > z1) yl = y0 + f + (y1 - y0) * (z0 - Zz) / (z0 - z1); } return Y < yl ? -q : q; }
const MEMO = new Map(); export const faceOf = (o) => { if (!MEMO.has(o)) MEMO.set(o, makeFace(o)); return MEMO.get(o); };

// An ear: one thin sheet of gristle that stands off the head, folded at its rim. u: back from the ear canal, v: up, both mm.
const RIM = [[-4, 13], [-1, 24], [6, 31.5], [15.5, 33.5], [24, 30], [29.5, 21.5], [30.5, 10], [28, -1.5], [23, -11.5], [16.5, -20.5], [9.5, -27], [2, -29], [-3.5, -25], [-5.5, -17], [-5, -8], [-5.5, 2]];
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const round2 = (P, it) => { for (let k = 0; k < it; k++) { const Q = []; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; Q.push([a * 0.75 + c * 0.25, b * 0.75 + d * 0.25], [a * 0.25 + c * 0.75, b * 0.25 + d * 0.75]); } P = Q; } return P; };
const OUTL = round2(RIM, 2), HELIX = [[6, 1.5], [1, 5], [-2, 12], [1, 23.5], [7.5, 29.5], [15.5, 31], [23, 27.5], [27.8, 20], [28.6, 9.5], [26, -2], [21.5, -11]], ANTI = [[9, -14.5], [14, -11], [18.5, -4], [19.5, 4], [17, 11], [12.5, 18.5]], CRUS = [[18.5, 8], [12, 12.5], [4, 13]];
function ear(p, H, m, S, o) {
  const k = (o.size ?? 1) * 0.96, out = (o.out ?? 1) * 0.29, lobe = o.lobe ?? 1, N = 74, C = 1, U0 = -14, V0 = -38, T = new Float32Array(N * N), D = new Float32Array(N * N), L = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = U0 + i * C * 0.75, v0 = V0 + j * C * 1.05, v = v0 < -12 ? -12 + (v0 + 12) / lobe : v0, q = along([...OUTL, OUTL[0]], u, v)[0], e = abs(q) * (inside(OUTL, u, v) ? -1 : 1);
    const [h, hu] = along(HELIX, u, v), [an] = along(ANTI, u, v), [cr] = along(CRUS, u, v); let w = 2 + max(0, u + 3) * out + sm(8, 30, u) * 1.5; w -= 8.5 * sm(1.25, 0.55, hypot((u - 8.5) / 9.5, (v + 3) / 12.5)) * (1 - 0.35 * sm(2, 5, v) * sm(14, 4, u)); w += 2.8 * g1(an, 3.3) + 1.5 * g1(cr, 2.5); w -= 1.3 * g1(hypot((u - 21.5) / 4, (v - 9) / 14), 1); w += (2.6 + 0.6 * sm(0.2, 0.5, hu)) * g1(h, 2.3) * sm(1.02, 0.80, hu) * sm(0, 0.10, hu); w += 4.6 * g2(u, v, -2.6, -3.0, 3.0, 5.0) + 2.4 * g2(u, v, 7.0, -14.5, 3.4, 2.6) + 0.8 * g2(u, v, 3, -23, 6, 5);
    T[j * N + i] = w; D[j * N + i] = e; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = T[j * N + min(N - 1, i + 1)] - T[j * N + max(0, i - 1)], b = T[min(N - 1, j + 1) * N + i] - T[max(0, j - 1) * N + i]; L[j * N + i] = 1 / sqrt(1 + (a / 1.5) ** 2 + (b / 2.1) ** 2); }
  const read = (A, u, v) => { const a = max(0, min(N - 1.001, (u - U0) / 0.75)), b = max(0, min(N - 1.001, (v - V0) / 1.05)), i = a | 0, j = b | 0, fu = a - i, fv = b - j, q = j * N + i; return (A[q] * (1 - fu) + A[q + 1] * fu) * (1 - fv) + (A[q + N] * (1 - fu) + A[q + N + 1] * fu) * fv; };
  const cx = (o.x ?? 65.5), cy = 75.5 + (o.y ?? 0), cz = -9.5 + (o.z ?? 0), tl = (o.tilt ?? 9) * PI / 180, ct = cos(tl), st = sin(tl); p.push(custom([H.x + (m > 0 ? 0.045 : -0.11), H.y + 0.030, H.z - 0.060, H.x + (m > 0 ? 0.11 : -0.045), H.y + 0.125, H.z + 0.012], (x, y, z) => { const a = -(z - H.z) * 1000 + cz, b = (y - H.y) * 1000 - cy, u = (a * ct - b * st) / k, v = (b * ct + a * st) / k, w = ((x - H.x) * m * 1000 - cx) / k, e = read(D, u, v) + hypot(max(0, U0 - u, u - U0 - (N - 2) * 0.75), max(0, V0 - v, v - V0 - (N - 2) * 1.05)), h = read(T, u, v), th = 1.35 + 0.7 * g1(e + 2.5, 2.5) + 0.9 * sm(-16, -24, v); return smax(abs(w - h + th * 0.4) * read(L, u, v) - th, e + 0.6, 1.6) * 0.85 * k / 1000; }, S(0.0030)));
}

// where things sit on one head and where the same things sit on another: lets one set of triangles wear several faces
export function marks(o) {
  const q = full(o), fem = q.fem, e = q.ear, k = (e.size ?? 1) * (1 - fem * 0.08) * 0.96, tl = (e.tilt ?? 9) * PI / 180, ct = cos(tl), st = sin(tl), cx = (e.x ?? 65.5) * (1 - fem * 0.055), cy = 75.5 + (e.y ?? 0), cz = -9.5 + (e.z ?? 0), N = q.nose;
  return { nb: (N.wide ?? 1), ty: N.up ?? 0, pr: (N.out ?? 0) + q.mid * 0.6, root: N.root ?? 0, out: e.out ?? 1, toEar: (x, y, z) => { const a = -z + cz, b = y - cy; return [(a * ct - b * st) / k, (b * ct + a * st) / k, (x - cx) / k]; }, fromEar: (u, v, w) => { const a = (u * ct + v * st) * k, b = (v * ct - u * st) * k; return [w * k + cx, b + cy, cz - a]; } };
}

// Head, neck, ears, eyes, mouth, hair. The skin under the jaw runs over into the neck in a soft bend. P: material slots. o.neckK: how softly the neck meets what is under it
export function liveHead(p, rig, P, o) {
  const { J } = rig, H = J.head, F = (x, y, z) => off(H, x, y, z), sk = P.SKIN, hb = ['head'], face = faceOf(o.face || o), q0 = face.o, a = q0.age, fem = q0.fem, S = (k, bones = hb, mat = sk) => ({ k, mat, bones }), add = (q) => p.push(q);
  add(custom([H.x - 0.088, H.y - 0.150, H.z - 0.110, H.x + 0.088, H.y + 0.100, H.z + 0.056], (x, y, z) => { const X = x - H.x, Y = y - H.y, Zz = z - H.z, n = face.neck(X, Y, Zz); if (n > 0.03 || Y > 0.085) return n; const h = face(X, Y, Zz), K = 0.0035 + 0.0095 * sm(0.055, -0.004, Y), e = max(0, K - abs(n - h)) / K; return min(n, h) - e * e * K * 0.25 + (h < n ? 0.0012 * (1 - e) + max(0, n - h - K) : 0); }, { k: o.neckK ?? 0.03, mat: sk, bones: ['neck', 'head', 'chest'] }));
  add(custom([H.x - 0.10, H.y - 0.055, H.z - 0.125, H.x + 0.10, H.y + 0.225, H.z + 0.115], (x, y, z) => face(x - H.x, y - H.y, z - H.z), S(0.013)));
  // ---- nose: a ridge with sloping sides, then the tip, the wings and what is between the nostrils
  const N = q0.nose, nb = (N.wide ?? 1) * (1 - fem * 0.13), br = (N.bridge ?? 1) * (1 - fem * 0.14), tw = (N.tip ?? 1) * (1 - fem * 0.14), ty = 52.5 + (N.up ?? 0) + fem * 1.2, pr = 106.0 + (N.out ?? 0) - fem * 2.4 + q0.mid * 0.6, hump = N.hump ?? 0, dev = N.bent ?? 0, root = 83.2 + (N.root ?? 0) - fem * 1.6;
  const ZR = curve([[38, 60], [43, pr - 24], [47, pr - 9], [ty - 1.5, pr - 2.6], [ty + 3.5, pr - 2.6], [64, mixf(pr - 2.5, root, 0.23) + hump * 0.4 - fem * 0.5], [72, mixf(pr - 2.5, root, 0.50) + hump - fem * 0.9], [80, mixf(pr - 2.5, root, 0.75) + hump * 0.9 - fem * 0.5], [88, root + 1.2 + hump * 0.35], [95, root + 0.2], [103, root + 1.5], [112, root - 4]]), RR = curve([[46, 7], [56, 8.0 * tw], [66, 7.2 * mixf(1, br, 0.6)], [76, 6.4 * br], [86, 5.4 * br], [96, 7.5 * br], [110, 11]]), SL = curve([[46, 2.5], [54, 2.3], [61, 1.85], [70, 1.5], [82, 1.35], [94, 1.05], [110, 0.6]]), bend = (y) => dev * (sm(84, 72, y) - 1.6 * sm(70, 54, y) * 0.5);
  add(custom([H.x - 0.034, H.y + 0.038, H.z + 0.050, H.x + 0.034, H.y + 0.114, H.z + 0.120], (x, y, z) => { const Y = (y - H.y) * 1000, X = (x - H.x) * 1000 - bend(Y), Zz = (z - H.z) * 1000, r = RR(Y), s = SL(Y); return max((Zz - ZR(Y) + (sqrt(X * X + r * r) - r) * s) / sqrt(1 + s * s * X * X / (X * X + r * r)), 39 - Y, Y - 112, abs(X) - 25 + max(0, 72 - Zz)) / 1000; }, S(0.011)));
  const mm = (x, y, z) => F((x + bend(y)) / 1000, y / 1000, z / 1000), E = (x, y, z, rx, ry, rz, e, k) => ellipsoid(mm(x, y, z), rx / 1000, ry / 1000, rz / 1000, e, k);
  for (const [, m] of SIDES) { add(E(m * 12.2 * nb, ty - 1.6, pr - 19.2, 5.0 * nb, 5.7, 9.0, basisEuler(11, m * -21, m * 10), S(0.0034))); add(roundCone(mm(m * 12.0 * nb, ty - 2.6, pr - 16.0), mm(m * 7.0 * nb, ty - 3.3, pr - 7.4), 0.0041 * nb, 0.0036, S(0.0056))); }   // the wing: round and creased at the back, running out into the rim of the nostril in front
  for (const [, m] of SIDES) add(E(m * 3.3 * tw, ty + 0.9, pr - 8.2, 6.5 * tw, 6.8, 8.2, null, S(0.0052)));
  add(roundCone(mm(0, ty - 3.4, pr - 8.0), mm(0, 43.0, 85.5 + q0.mid), 0.0044 * (1 - fem * 0.1), 0.0044, S(0.0052)));
  for (const [, m] of SIDES) { add(E(m * 6.8 * nb, ty - 8.3 - fem * 0.9, pr - 16.6, (2.6 - fem * 0.3) * nb, 3.7, 5.6 - fem * 0.5, basisEuler(-10, m * -24, m * 8), { op: 'sub', k: 0.0020 })); add(E(m * 7.6 * nb, ty - 4.2 - fem * 0.9, pr - 17.8, 2.0 * nb, 3.8, 3.9, basisEuler(-8, m * -20, 0), { op: 'sub', k: 0.0014 })); }
  // ---- eyes
  for (const [, m] of SIDES) {
    const c = F(m * EYE[0], EYE[1], EYE[2]); if (o.exact) add(custom([c.x - 0.021, c.y - 0.018, H.z + 0.045, c.x + 0.021, c.y + 0.020, H.z + 0.12], (x, y, z) => max(hole((x - c.x) * m, y - c.y), H.z + 0.050 - z), { op: 'sub', k: 0.0030, tag: 'eyehole' })); else { add(lids(c, m, S(0.0046 + fem * 0.0026), o.open, 0.0020 - fem * 0.0005)); add(sphere(c, EYE[3], { k: 0.0004, mat: P.EYE, bones: hb, tag: 'eye' })); }
    if (q0.hood > 0) add(ellipsoid(F(m * 0.0385, 0.0962, 0.0705), 0.0115, 0.0042, 0.0045 + q0.hood * 0.0014, basisEuler(0, m * 26, m * -16), S(0.007)));
  }
  for (const [, m] of SIDES) ear(p, H, m, S, { ...q0.ear, x: (q0.ear.x ?? 65.5) * (1 - fem * 0.055), size: (q0.ear.size ?? 1) * (1 - fem * 0.08) });
  // ---- mouth: sculpted just open, teeth behind it. The jaw joint closes it again
  const lw = (q0.mouthW ?? 1) * 0.0242 * (1 - fem * 0.10); add(custom([H.x - 0.028, H.y + 0.002, H.z + 0.020, H.x + 0.028, H.y + 0.036, H.z + 0.110], (x, y, z) => { const X = (x - H.x) / lw, k = 1 - X * X, s = -face(x - H.x, y - H.y, z - H.z) + 0.0006, hh = GAP * max(0, k) ** 0.6 + max(0, min(0.0112, (s - 0.0062) * 7)) * sqrt(max(0, k)); return max(abs(y - H.y - LIP) - hh, (abs(x - H.x) - lw) * 0.8, H.z + 0.030 - z); }, { op: 'sub', k: 0.0012 }));
  // ---- hair grows out of the surface: nothing at the hairline, full depth a finger's breadth behind it
  const T = o.hair; add(custom([H.x - 0.115, H.y + 0.01, H.z - 0.155, H.x + 0.115, H.y + 0.245, H.z + 0.115], (x, y, z) => {
    const X = abs(x - H.x), Y = y - H.y, Zz = z - H.z, d = face(x - H.x, Y, Zz); if (d > 0.05) return d - 0.02;
    const ov = fem * exp(-(((Y - 0.101) / 0.019) ** 2) - ((Zz + 0.021) / 0.024) ** 2), q = max(hairEdge(o, x - H.x, Y, Zz) + noise3(x * 75, y * 75, z * 75) * (0.0028 - fem * 0.0016), ov > 0.35 ? (ov - 0.35) * 0.03 : -1); const crown = sm(0.10, 0.17, Y);
    const th = T * (0.30 + 0.70 * crown) * (1 + fem * (0.35 * sm(0.0, -0.06, Zz) + 0.55 * g1(Zz - 0.030, 0.045) * crown + 0.60 * sm(0.085, 0.13, Y) * sm(0.045, 0.01, Zz))) * sm(-0.001, 0.014 + crown * 0.010, q) + 0.0008 * sm(0, 0.004, q) - 0.0040 * (1 - sm(-0.005, 0.001, q)) + 0.0100 * ov * sm(0, 0.004, q), ph = atan2(x - H.x, Y - 0.095), lock = fem ? noise3(ph * 9, Zz * 5, 9) * 0.0007 + noise3(ph * 30, Zz * 8, 3) * 0.0003 : noise3(ph * 12, Zz * 26, Y * 20 + 9) * 0.0013 + noise3(ph * 34, Zz * 50, Y * 30) * 0.0008; return max(d - th - max(0, th) / max(T, 0.004) * lock, min(Zz - 0.020, 0.102 - Y));   // never inside the mouth or behind the eyes
  }, { k: 0.0006, mat: P.HAIR, bones: hb }));
  if (fem) { // gathered behind; a strand or two that got away
    const W = { k: 0.004, mat: P.HAIR, bones: hb }; add(ellipsoid(F(0, 0.1020, -0.1190), 0.0330, 0.0300, 0.0250, null, { k: 0.008, mat: P.HAIR, bones: hb })); for (let i = 0; i < 3; i++) add(torus(F(0, 0.1020 + (i - 1) * 0.004, -0.1230 - i * 0.0015), 0.0215 - i * 0.004, 0.0085, basisEuler(90 + (i - 1) * 16, (i - 1) * 20, 0), { ...W, k: 0.0025 }));
  }
  void chain; void a; void sign;
}
// Which bone holds the skin of the neck. In the game the head sits lower on it than it was modelled, and it turns and bends:
// the whole length of the neck shares that, from the edge of the jaw to the pit of the throat, or it would gather in one line.
// Cloth round the neck stays with the chest. m: materials, W: weights as they are
export function neckHold(x, y, z, m, W, J, skin = 0, hair = 4) {
  const H = J.head.y, N = BONE_INDEX.neck; if (y < 1.44 || y > H + 0.05 || abs(x) > 0.16) return null; if (m[skin] + m[hair] < 0.5) { const k = W[N] * 0.62; W[N] -= k; W[BONE_INDEX.chest] += k; return null; } if (abs(x) > 0.10) return null;
  const Z = z * 1000, top = H - 0.004 + curveJ(Z) / 1000, low = 1.482 + 0.040 * sm(0.02, -0.07, z), u = (y - low) / (top - low), head = sm(0.10, 1.0, u), chest = (1 - sm(-0.30, 0.62, u)) * (1 - head); return [sm(1.452, 1.478, y) * sm(0.10, 0.082, abs(x)), { head, chest, neck: 1 - head - chest }];
}
const curveJ = curve([[-90, 48], [-20, 46], [-12, 30], [3, 4], [20, -7], [34, -14], [50, -18], [70, -22]]);
// how far each point of the lower face follows the jaw
export function jawWeight(x, y, z) { x = abs(x); if (z < -0.02 || y > 0.06) return 0; const s = 0.0010 + max(0, x - 0.0205) * 0.62 + max(0, 0.070 - z) * 0.05, up = sm(s, -s, y - LIP + max(0, x - 0.024) * 0.10); return up * sm(-0.015, 0.022, z) * sm(-0.075, -0.034, y + max(0, 0.060 - z) * 0.25); }
