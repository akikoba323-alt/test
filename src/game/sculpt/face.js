// A living face, built the way it is measured: horizontal contours of the head at nine heights, filled
// in between, then the features laid on that surface a millimetre or two at a time. Nothing is stacked
// up out of balls, so nothing swells where it should not. Offsets from the head joint, metres.
import { V, off, SIDES, sphere, ellipsoid, roundCone, torus, basisEuler, custom, noise3 } from './forms.js';
import { EYE as E0, lids, chain, ears } from './deadhead.js';
export const EYE = [E0[0], E0[1], 0.0618, E0[3]];   // a living eye sits a little deeper in its socket

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, g1 = (x, s) => Math.exp(-(x * x) / (s * s)), smax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * 0.25; }, smin = (a, b, k) => -smax(-a, -b, k);
const ZA = 0.000;   // the axis the contours are measured from
// height, then half-breadth / depth pairs from the midline back toward the ear (millimetres)
const ROWS = {
  155: [[0, 74], [30, 70], [52, 50], [64, 18], [70, -20], [70, -45]], 140: [[0, 80], [30, 76.5], [53, 56], [65, 26], [72, -12], [73, -45]], 124: [[0, 83.5], [30, 80], [52, 61], [63, 33], [71, -6], [74, -45]],
  106: [[0, 85], [26, 83], [44, 71], [57, 46], [65, 16], [72, -12], [74, -45]], 86: [[0, 79], [22, 77], [42, 66], [57, 46], [64.5, 18], [69, -10], [72, -45]], 64: [[0, 79], [22, 78], [41, 68.5], [56, 49], [65, 22], [67, -8], [68, -45]],
  42: [[0, 83], [18, 80.5], [34, 68], [48, 47], [57.5, 20], [60.5, -6], [60, -45]], 18: [[0, 83], [16, 79.5], [30, 66], [43, 44], [53, 15], [56.5, -8], [54, -45]], 2: [[0, 78.5], [15, 74.5], [28, 60], [41, 37], [51, 10], [54.5, -8], [50, -45]],
  '-14': [[0, 81.5], [13, 78.5], [25, 64], [37, 38], [48, 10], [51, -8], [48, -45]], '-30': [[0, 75], [12, 71], [23, 57], [34, 34], [45, 8], [48, -8], [46, -45]], '-44': [[0, 66], [11, 62], [21, 50], [32, 30], [42, 6], [45, -8], [44, -45]],
};
const NT = 80, NY = 76, Y0 = -0.046, Y1 = 0.158;
function field(o) {
  const ys = Object.keys(ROWS).map(Number).sort((a, b) => a - b), T = (i) => i / (NT - 1) * Math.PI * 0.86, cols = ys.map((y) => {
    const fem = o.female ? 1 : 0, low = sm(0.055, -0.01, y / 1000), W = (o.wide ?? 1) * (1 - fem * (0.035 + low * 0.075)) * (1 + ((o.jaw ?? 1) - 1) * low), D = 1 - fem * 0.022, P = ROWS[y].map(([x, z]) => [x * W / 1000, z * D / 1000]), A = P.map(([x, z]) => Math.atan2(x, z - ZA)), R = P.map(([x, z]) => Math.hypot(x, z - ZA));
    return Array.from({ length: NT }, (_, i) => { const t = T(i); let j = 0; while (j < A.length - 2 && t > A[j + 1]) j++; const [x0, z0] = P[j], [x1, z1] = P[j + 1], dx = Math.sin(t), dz = Math.cos(t), ex = x1 - x0, ez = z1 - z0, den = dx * ez - dz * ex; return t > A[A.length - 1] ? R[A.length - 1] : Math.abs(den) < 1e-9 ? R[j] : (x0 * ez - z0 * ex) / den; }); });
  let G = Array.from({ length: NY }, (_, n) => { const y = (Y0 + n / (NY - 1) * (Y1 - Y0)) * 1000; let j = 0; while (j < ys.length - 2 && y > ys[j + 1]) j++; const u = Math.max(0, Math.min(1, (y - ys[j]) / (ys[j + 1] - ys[j]))), m1 = (a, k) => (cols[Math.min(ys.length - 1, a + 1)][k] - cols[Math.max(0, a - 1)][k]) / (ys[Math.min(ys.length - 1, a + 1)] - ys[Math.max(0, a - 1)]), h = ys[j + 1] - ys[j]; return Float64Array.from({ length: NT }, (_, k) => { const p = cols[j][k], q = cols[j + 1][k], u2 = u * u, u3 = u2 * u; return p * (2 * u3 - 3 * u2 + 1) + m1(j, k) * h * (u3 - 2 * u2 + u) + q * (3 * u2 - 2 * u3) + m1(j + 1, k) * h * (u3 - u2); }); });
  const K = [0.06, 0.24, 0.40, 0.24, 0.06]; for (let it = 0; it < 4; it++) G = G.map((r) => r.map((_, k) => K.reduce((s, w, i) => s + w * r[Math.min(NT - 1, Math.abs(k + i - 2))], 0))); for (let it = 0; it < 2; it++) G = G.map((r, n) => r.map((_, k) => K.reduce((s, w, i) => s + w * G[Math.max(0, Math.min(NY - 1, n + i - 2))][k], 0)));
  const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return (t, y) => { const u = Math.min(NT - 1.001, t / (Math.PI * 0.86) * (NT - 1)), v = Math.max(0, Math.min(NY - 1.001, (y - Y0) / (Y1 - Y0) * (NY - 1))), i = u | 0, j = v | 0, fu = u - i, fv = v - j, row = (n) => { const r = G[Math.max(0, Math.min(NY - 1, n))]; return cr(r[Math.abs(i - 1)], r[i], r[i + 1], r[Math.min(NT - 1, i + 2)], fu); }; return cr(row(j - 1), row(j), row(j + 1), row(j + 2), fv); };
}
export const LIP = 0.0185, GAP = 0.0016;   // where the lips meet; half the gap they are sculpted with (the jaw closes it)
export function makeFace(o) {
  const R = field(o), a = o.age, fem = o.female ? 1 : 0, lf = (o.lips ?? 1) * (1 + fem * 0.30), lw = (o.mouthW ?? 1) * 0.0255 * (1 - fem * 0.08), ch = o.cheek ?? 1, br = (o.brow ?? 1) * (1 - fem * 0.75);
  // what the features add to the surface at (x, y), x >= 0
  const feat = (x, y) => {
    let d = 0; const by = 0.1035 + x * 0.10 - Math.max(0, x - 0.036) * 0.55; d += br * 0.0030 * g1(y - by, 0.0075) * sm(0.002, 0.012, x) * sm(0.060, 0.044, x); d -= (1 - fem * 0.6) * 0.0012 * g1(x, 0.008) * g1(y - 0.101, 0.008);                        // brow, and the dip between
    d -= (0.0082 - fem * 0.0012) * Math.exp(-(((x - 0.0318) / 0.0185) ** 2) - ((y - 0.0872) / 0.0112) ** 2); d -= 0.0030 * g1(x - 0.0165, 0.006) * g1(y - 0.088, 0.010);                                                                                                             // sockets
    d += 0.0042 * g1(x, 0.0125) * sm(0.040, 0.056, y) * sm(0.104, 0.084, y);
    d += (0.0002 + a * 0.0018) * Math.exp(-(((x - 0.0320) / 0.014) ** 2) - ((y - 0.0665 - (x - 0.032) * 0.14) / 0.0042) ** 2); { const q = (x - 0.018) * 0.55 - (0.0735 - y) * 0.83; d -= (0.0003 + a * 0.0018) * g1(q + 0.001, 0.0030) * sm(0.012, 0.018, x) * sm(0.040, 0.028, x) * sm(0.052, 0.060, y); }   // bag and tear trough
    d += ch * (0.0026 + fem * 0.0008) * Math.exp(-(((x - 0.0480) / 0.0165) ** 2) - ((y - 0.0620) / 0.0115) ** 2); d -= (ch * 0.0026 + a * 0.0010) * Math.exp(-(((x - 0.0475) / 0.0135) ** 2) - ((y - 0.0280) / 0.0170) ** 2); d -= 0.0020 * Math.exp(-(((x - 0.064) / 0.014) ** 2) - ((y - 0.118) / 0.020) ** 2);   // cheekbone, hollow, temple
    { const t = (0.050 - y) / 0.036, nx = 0.0155 + 0.0165 * Math.max(0, Math.min(1, t)) ** 1.25, w = sm(-0.05, 0.15, t) * sm(1.25, 0.75, t); d -= (0.0007 - fem * 0.0004 + a * 0.0020) * g1(x - nx, 0.0026 + fem * 0.0012) * w; d += (0.0008 + a * 0.0016) * g1(x - nx - 0.0070, 0.0062) * w; }                       // nose to mouth
    d += 0.0007 * g1(x - 0.0042, 0.0020) * sm(0.027, 0.031, y) * sm(0.043, 0.037, y) - 0.0007 * g1(x, 0.0026) * sm(0.027, 0.031, y) * sm(0.043, 0.037, y);
    const u = x / lw; if (u < 1.2) { const k = Math.max(0, 1 - u * u) ** 0.75, bow = 0.0004 * g1(x - 0.0062, 0.0030) - 0.0006 * g1(x, 0.0030); d += lf * 0.0036 * k * Math.exp(-(((y - 0.0240 - bow * 2) / (0.0046)) ** 2)); d += lf * 0.0043 * k * Math.exp(-(((y - 0.0124) / 0.0047) ** 2)); d += 0.0010 * g1(y - 0.0290 - bow * 3, 0.0016) * k; }
    d -= 0.0022 * (1 - fem * 0.45) * Math.exp(-(((x - lw - 0.001) / 0.0042) ** 2) - ((y - LIP + 0.0005) / 0.0040) ** 2); d -= 0.0018 * Math.exp(-((x / 0.020) ** 2) - ((y - 0.0030) / 0.0038) ** 2); d += (o.chin ?? 1) * 0.0030 * (1 - fem * 0.45) * Math.exp(-((x / 0.0165) ** 2) - ((y + 0.0155) / 0.0095) ** 2);
    d += a * 0.0022 * Math.exp(-(((x - 0.036) / 0.011) ** 2) - ((y + 0.004) / 0.013) ** 2); return d;                                                                                                                                                                                             // jowl
  };
  const jawLine = (x, z) => { const t = Math.max(0, Math.min(1, (0.078 - z) / 0.084)); return -0.0300 - 0.002 * (1 - fem) + 0.0350 * Math.pow(t, 1.25) + 0.010 * Math.max(0, 1 - x / (0.016 + 0.040 * t)) * sm(0.0, 0.25, t); };
  return (x, y, z) => {
    x = Math.abs(x); const q = [x / 0.0750, (y - 0.1180) / 0.0850, (z + 0.0155) / 0.0965], e = Math.hypot(...q) || 1e-6, skull = (e - 1) * Math.min(0.0965, 0.075 / Math.max(0.78, Math.hypot(q[0], q[1] * 0.9, q[2] * 0.8) / e)) * 1.0, occ = (Math.hypot(x / 0.064, (y - 0.090) / 0.056, (z + 0.052) / 0.056) - 1) * 0.056, back = smin(skull, occ, 0.022);
    if (y < -0.075 || y > 0.19) return back; const r = Math.hypot(x, z - ZA), t = Math.atan2(x, z - ZA); let f = (r - R(t, y) - (z > 0 ? feat(x, y) * sm(0, 0.02, z) : 0)) * 0.9; f = smax(f, (jawLine(x, z) - y) * 0.85, 0.019); f = smax(f, -0.012 - z + (y < 0.05 ? 0 : (0.05 - y) * 0.8), 0.014); f = smax(f, y - 0.149, 0.020); return smin(f, back, 0.010);
  };
}
const LINE = [[0.20, 0.158], [0.062, 0.157], [0.052, 0.150], [0.043, 0.136], [0.037, 0.120], [0.030, 0.109], [0.020, 0.101], [0.014, 0.088], [0.012, 0.066], [0.002, 0.062], [-0.002, 0.086], [-0.006, 0.104], [-0.020, 0.108], [-0.030, 0.098], [-0.034, 0.078], [-0.040, 0.058], [-0.055, 0.038], [-0.090, 0.027], [-0.20, 0.024]];
const MEMO = new Map(); export const faceOf = (o) => { if (!MEMO.has(o)) MEMO.set(o, makeFace(o)); return MEMO.get(o); };

// Head, neck, ears, eyes, mouth, hair. P: material slots. o.neckK: how softly the neck meets what is under it
export function liveHead(p, rig, P, o) {
  const { J } = rig, H = J.head, F = (x, y, z) => off(H, x, y, z), sk = P.SKIN, hb = ['head'], a = o.age, fem = o.female ? 1 : 0, nw = fem ? 0.84 : o.wide, face = faceOf(o.face || o), S = (k, bones = hb, mat = sk) => ({ k, mat, bones }), add = (q) => p.push(q);
  add(roundCone(off(J.neck, 0, -0.045, -0.010), F(0, 0.030, -0.022), 0.0545 * nw, 0.0500 * nw, { k: o.neckK ?? 0.03, mat: sk, bones: ['neck', 'head', 'chest'] }));
  for (const [, m] of SIDES) { add(roundCone(F(m * 0.055 * nw, 0.034, -0.022), off(J.neck, m * 0.014, -0.040, 0.046), 0.0105, 0.0080, S(0.018, ['neck', 'head']))); if (!o.dressed) add(roundCone(F(m * 0.034, 0.02, -0.052), off(J.neck, m * 0.075, -0.030, -0.030), 0.018, 0.020, S(0.030, ['neck', 'chest']))); }
  add(roundCone(F(0, 0.066, -0.0640), off(J.neck, 0, 0.012, -0.0230), 0.0440 * nw, 0.0420 * nw, S(0.022, ['neck', 'head', 'chest'])));   // the nape runs up into the back of the skull without a step
  if (!fem) add(ellipsoid(F(0, -0.054, 0.0295), 0.0070, 0.0110, 0.0085, null, S(0.018, ['neck'])));
  add(custom([H.x - 0.10, H.y - 0.055, H.z - 0.135, H.x + 0.10, H.y + 0.225, H.z + 0.115], (x, y, z) => face(x - H.x, y - H.y, z - H.z), S(0.016)));
  // ---- nose
  const N = o.nose || {}, nl = (N.len ?? 1) * (1 - fem * 0.10), nb = (N.wide ?? 1) * (1 - fem * 0.14), hp = (N.hump ?? 0) * 0.002, tip = 0.0530 + (N.up ?? 0) * 0.003 + fem * 0.0015, tz = 0.0800 + 0.0168 * nl;
  add(roundCone(F(0, 0.0960, 0.0765), F(0, 0.0770, 0.0812 + 0.0030 * nl + hp), 0.0062 * nb, 0.0072 * nb, S(0.014))); add(roundCone(F(0, 0.0770, 0.0812 + 0.0030 * nl + hp), F(0, tip + 0.0040, tz - 0.0020), 0.0072 * nb, 0.0076 * nb, S(0.013))); add(ellipsoid(F(0, tip, tz - 0.0005), 0.0090 * nb, 0.0078, 0.0082, null, S(0.006)));
  add(roundCone(F(0, tip - 0.0040, tz - 0.004), F(0, 0.0430, 0.0815), 0.0036, 0.0034, S(0.005)));
  for (const [, m] of SIDES) { add(ellipsoid(F(m * 0.0112 * nb, tip - 0.0022, tz - 0.0125), 0.0054 * nb, 0.0074, 0.0105, basisEuler(8, m * 18, 0), S(0.0075))); add(ellipsoid(F(m * 0.0064 * nb, tip - 0.0098, tz - 0.0105), 0.0029 * nb, 0.0032, 0.0060, basisEuler(-14, m * 18, 0), { op: 'sub', k: 0.0016 })); add(ellipsoid(F(m * 0.0186 * nb, tip - 0.0015, tz - 0.0160), fem ? 0.0006 : 0.0011, 0.0055, 0.0034, basisEuler(0, m * 30, 0), { op: 'sub', k: fem ? 0.0042 : 0.0055 })); }
  // ---- eyes
  for (const [, m] of SIDES) {
    const c = F(m * EYE[0], EYE[1], EYE[2]); add(lids(c, m, S(0.0046 + fem * 0.0026), o.open, 0.0020 - fem * 0.0005)); add(sphere(c, EYE[3], { k: 0.0004, mat: P.EYE, bones: hb, tag: 'eye' }));
    for (let i = 0; i < 6; i++) { const Q = (t) => { const u = -1 + t / 3, X = u * 0.0132 + 0.0008, Y = 0.0036 + 0.0058 * (1 - u * u) - a * 0.0008, R2 = 0.0162; return F(m * (EYE[0] + X), EYE[1] + Y, EYE[2] + Math.sqrt(Math.max(1e-6, R2 * R2 - X * X * 0.8 - Y * Y))); }; add(roundCone(Q(i), Q(i + 1), 0.0007 - fem * 0.0003, 0.0007 - fem * 0.0003, { op: 'sub', k: 0.0030 + fem * 0.0015 })); }   // crease above the lid
    if (a > 0.5) add(ellipsoid(F(m * 0.0385, 0.0945, 0.0715), 0.0115, 0.0036, 0.0045, basisEuler(0, m * 24, m * -18), S(0.006)));
  }
  ears(p, (x, y, z) => F(x - Math.sign(x) * 0.0042, y, z), S);
  // ---- mouth: sculpted just open, teeth behind it. The jaw joint closes it again
  const lw = (o.mouthW ?? 1) * 0.0245 * (1 - fem * 0.08); add(custom([H.x - 0.028, H.y - 0.004, H.z + 0.040, H.x + 0.028, H.y + 0.036, H.z + 0.110], (x, y, z) => { const X = (x - H.x) / lw, k = 1 - X * X, s = 0.0865 - 0.0150 * X * X - (z - H.z), hh = GAP * Math.max(0, k) ** 0.6 + Math.max(0, Math.min(0.0085, (s - 0.0062) * 1.3)) * Math.max(0, k); return Math.max(Math.abs(y - H.y - LIP) - hh, (Math.abs(x - H.x) - lw) * 0.8, H.z + 0.044 - z); }, { op: 'sub', k: 0.0012 }));
  for (const [y, h, dz, b] of [[0.0236, 0.0040, 0, hb], [0.0128, 0.0036, -0.0018, ['jaw']]]) for (let i = -4; i <= 4; i++) { const t = i * 0.235, rx = 0.0205, w = Math.abs(i) < 1 ? 0.0024 : 0.0027, x = Math.sin(t) * rx, z = 0.0560 + dz + Math.cos(t) * 0.0215; add(roundCone(F(x, y - h * 0.6, z), F(x, y + h * 0.6, z), w, w * 0.9, { k: 0.0003, mat: P.EYE, bones: b, tag: 'tooth' })); }
  add(ellipsoid(F(0, 0.0085, 0.0560), 0.0150, 0.0045, 0.0170, null, { k: 0.0005, mat: sk, bones: ['jaw'], tag: 'tongue' }));
  // ---- hair grows out of the surface: nothing at the hairline, full depth a finger's breadth behind it
  const T = o.hair, f0 = o.hairline ?? 0.158, rec = o.recede ?? 0; add(custom([H.x - 0.115, H.y + 0.01, H.z - 0.155, H.x + 0.115, H.y + 0.245, H.z + 0.115], (x, y, z) => {
    const X = Math.abs(x - H.x), Y = y - H.y, Zz = z - H.z, d = face(X, Y, Zz); if (d > 0.05) return d - 0.02;
    let q = 9, yl = 0; for (let i = 0; i + 1 < LINE.length; i++) { const [z0, y0] = LINE[i], [z1, y1] = LINE[i + 1], f = Zz > 0.03 ? f0 - 0.158 + 0.0030 * g1(X, 0.016) + rec * 0.016 * g1(X - 0.040, 0.016) * sm(0.03, 0.05, Zz) : 0, ax = Zz - z0, ay = Y - y0 - f, bx = z1 - z0, by = y1 - y0, t = Math.max(0, Math.min(1, (ax * bx + ay * by) / (bx * bx + by * by))); q = Math.min(q, Math.hypot(ax - bx * t, ay - by * t)); if (Zz <= z0 && Zz > z1) yl = y0 + f + (y1 - y0) * (z0 - Zz) / (z0 - z1); } if (Y < yl) q = -q; q += noise3(x * 75, y * 75, z * 75) * 0.0028; const crown = sm(0.10, 0.17, Y);
    const th = T * (0.30 + 0.70 * crown) * (1 + fem * (0.35 * sm(0.0, -0.06, Zz) + 0.25 * g1(Zz - 0.035, 0.03) * crown)) * sm(-0.001, 0.014 + crown * 0.010, q) + 0.0008 * sm(0, 0.004, q) - 0.0040 * (1 - sm(-0.005, 0.001, q)), ph = Math.atan2(x - H.x, Y - 0.095), lock = fem ? noise3(ph * 9, Zz * 5, 9) * 0.0016 + noise3(ph * 30, Zz * 8, 3) * 0.0012 : noise3(ph * 12, Zz * 26, Y * 20 + 9) * 0.0013 + noise3(ph * 34, Zz * 50, Y * 30) * 0.0008; return d - th - Math.max(0, th) / Math.max(T, 0.004) * lock;
  }, { k: 0.0006, mat: P.HAIR, bones: hb }));
  if (fem) { // gathered behind; a strand or two that got away
    const W = { k: 0.004, mat: P.HAIR, bones: hb }; add(ellipsoid(F(0, 0.1020, -0.1290), 0.0330, 0.0300, 0.0250, null, { k: 0.008, mat: P.HAIR, bones: hb })); for (let i = 0; i < 3; i++) add(torus(F(0, 0.1020 + (i - 1) * 0.004, -0.1330 - i * 0.0015), 0.0215 - i * 0.004, 0.0085, basisEuler(90 + (i - 1) * 16, (i - 1) * 20, 0), { ...W, k: 0.0025 }));
    for (const [, m] of SIDES) { chain(p, [F(m * 0.064, 0.140, 0.030), F(m * 0.0735, 0.115, 0.028), F(m * 0.0755, 0.085, 0.022), F(m * 0.0725, 0.052, 0.021)], (t) => 0.0026 - t * 0.0018, { k: 0.0015, mat: P.HAIR, bones: hb }); chain(p, [F(m * 0.066, 0.136, 0.022), F(m * 0.0760, 0.108, 0.017), F(m * 0.0765, 0.074, 0.016)], (t) => 0.0022 - t * 0.0016, { k: 0.0015, mat: P.HAIR, bones: hb }); }
  }
}
// how far each point of the lower face follows the jaw
export function jawWeight(x, y, z) { x = Math.abs(x); if (z < -0.02 || y > 0.06) return 0; const s = 0.0010 + Math.max(0, x - 0.0205) * 0.62 + Math.max(0, 0.070 - z) * 0.05, up = sm(s, -s, y - LIP + Math.max(0, x - 0.024) * 0.10); return up * sm(-0.015, 0.022, z) * sm(-0.075, -0.034, y + Math.max(0, 0.060 - z) * 0.25); }
