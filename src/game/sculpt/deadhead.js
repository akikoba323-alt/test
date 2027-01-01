// The head of someone who died weeks ago: skull first, then the muscles that shrank over it, lids,
// lips and ears. Offsets are from the head joint, metres; the jaw hangs open in the bind pose.
import { V, off, SIDES, sphere, ellipsoid, roundCone, basisEuler, custom, noise3 } from './forms.js';

export const EYE = [0.0312, 0.0835, 0.0650, 0.0122];   // x, y, z, radius
// eyelids: a shell over the ball, parted by an almond slit that droops outward
export function lids(c, m, o, op = 1, th = 0.0026) {
  const R = EYE[3] + th, r1 = R + 0.002;
  return custom([c.x - r1, c.y - r1, c.z - r1, c.x + r1, c.y + r1, c.z + r1], (x, y, z) => {
    const dx = (x - c.x) * m, dy = y - c.y, dz = z - c.z, r = Math.hypot(dx, dy, dz), u = (dx + 0.0006) / 0.0125, k = 1 - u * u, t = -dx * 0.10;
    const open = Math.min(0.0044 * op * k + t - dy, dy - t + 0.0042 * k);
    return Math.max(r - R, dz > 0 ? open * 0.9 : -0.02);
  }, o);
}
export const chain = (p, pts, r, o) => { for (let i = 0; i + 1 < pts.length; i++) p.push(roundCone(pts[i], pts[i + 1], typeof r === 'function' ? r(i / (pts.length - 1)) : r, typeof r === 'function' ? r((i + 1) / (pts.length - 1)) : r, o)); };

export function ears(p, F, S) {
  for (const [, m] of SIDES) {
    const E = (b, u, o = 0) => F(m * (0.0715 + o + b * 0.28), 0.077 + u, -0.006 - b), rim = [[-0.008, 0.008], [-0.006, 0.020], [0.003, 0.028], [0.013, 0.027], [0.0195, 0.018], [0.0195, 0.005], [0.0145, -0.010], [0.007, -0.020], [0.000, -0.026]];
    p.push(ellipsoid(E(0.007, 0.003, 0.0005), 0.0035, 0.0285, 0.0155, basisEuler(6, m * 16, 0), S(0.004)));
    chain(p, rim.map(([b, u]) => E(b, u, 0.0035)), 0.0026, S(0.0022));
    chain(p, [[0.010, 0.020], [0.0125, 0.008], [0.009, -0.006], [0.003, -0.012]].map(([b, u]) => E(b, u, 0.0030)), 0.0021, S(0.0025));
    p.push(ellipsoid(E(0.0020, 0.0010, 0.0055), 0.0055, 0.0095, 0.0070, null, { op: 'sub', k: 0.003 }));
    p.push(sphere(E(-0.0080, -0.0010, 0.0025), 0.0042, S(0.004))); p.push(ellipsoid(E(0.0000, -0.0250, 0.0020), 0.0032, 0.0075, 0.0058, null, S(0.004)));
  }
}

export function deadHead(p, rig, Z) {
  const { J } = rig, H = J.head, F = (x, y, z) => off(H, x, y, z), sk = Z.SKIN, hb = ['head'], jb = ['jaw'], jh = ['jaw', 'head'];
  const add = (q) => p.push(q), S = (k, bones = hb, mat = sk) => ({ k, mat, bones });
  // ---- neck: wasted, so the cords and the windpipe stand out
  add(roundCone(off(J.neck, 0, -0.03, -0.012), F(0, 0.035, -0.022), 0.049, 0.044, { k: 0.03, mat: sk, bones: ['neck', 'head', 'chest'] }));
  add(roundCone(off(J.neck, 0, -0.02, 0.022), F(0, -0.014, 0.026), 0.017, 0.016, S(0.016, ['neck'])));
  add(sphere(F(0, -0.052, 0.036), 0.0105, S(0.012, ['neck'])));
  for (const [, m] of SIDES) { add(roundCone(F(m * 0.056, 0.038, -0.022), off(J.neck, m * 0.016, -0.035, 0.046), 0.0105, 0.0085, S(0.012, ['neck', 'head']))); add(roundCone(F(m * 0.040, 0.02, -0.05), off(J.neck, m * 0.07, -0.01, -0.02), 0.014, 0.016, S(0.022, ['neck', 'chest']))); }
  // ---- cranium
  add(ellipsoid(F(0, 0.119, -0.022), 0.0735, 0.082, 0.094, null, S(0.02)));
  add(ellipsoid(F(0, 0.094, -0.050), 0.066, 0.060, 0.062, null, S(0.03)));
  add(ellipsoid(F(0, 0.136, 0.030), 0.0565, 0.046, 0.046, null, S(0.03)));
  for (const [, m] of SIDES) add(sphere(F(m * 0.027, 0.139, 0.052), 0.0235, S(0.026)));                       // frontal eminences
  // ---- middle of the face
  add(ellipsoid(F(0, 0.066, 0.036), 0.047, 0.046, 0.042, null, S(0.026)));
  add(ellipsoid(F(0, 0.040, 0.056), 0.0315, 0.024, 0.029, null, S(0.016)));
  for (const [, m] of SIDES) {
    add(roundCone(F(m * 0.010, 0.1015, 0.0765), F(m * 0.036, 0.1075, 0.0675), 0.0085, 0.0085, S(0.016)));       // brow
    add(roundCone(F(m * 0.036, 0.1075, 0.0675), F(m * 0.0535, 0.0985, 0.045), 0.0085, 0.0070, S(0.014)));
    add(ellipsoid(F(m * 0.0320, 0.0835, 0.0850), 0.0195, 0.0140, 0.0185, basisEuler(0, m * 14, m * -5), { op: 'sub', k: 0.012 }));
    add(roundCone(F(m * 0.036, 0.0600, 0.0655), F(m * 0.0575, 0.0660, 0.040), 0.0110, 0.0095, S(0.016)));       // cheekbone
    add(roundCone(F(m * 0.0575, 0.0660, 0.040), F(m * 0.0690, 0.0715, 0.004), 0.0095, 0.0070, S(0.018)));       // and its arch
    add(ellipsoid(F(m * 0.0660, 0.1120, 0.030), 0.012, 0.022, 0.024, null, { op: 'sub', k: 0.026 }));            // temple
  }
  // ---- jaw
  add(ellipsoid(F(0, -0.0375, 0.0715), 0.0175, 0.0125, 0.0120, null, S(0.014, jb)));
  for (const [, m] of SIDES) {
    add(roundCone(F(m * 0.012, -0.0365, 0.0700), F(m * 0.0480, -0.0060, 0.0110), 0.0115, 0.0105, S(0.016, jb)));
    add(roundCone(F(m * 0.0480, -0.0060, 0.0110), F(m * 0.0600, 0.0560, -0.0010), 0.0110, 0.0100, S(0.018, jh)));
    add(ellipsoid(F(m * 0.0510, 0.0270, 0.0140), 0.0120, 0.0350, 0.0210, basisEuler(10, m * 12, m * -8), S(0.022, jh)));    // masseter
    add(ellipsoid(F(m * 0.0385, 0.0260, 0.0440), 0.0110, 0.0340, 0.0200, basisEuler(8, m * 24, 0), S(0.020, jh)));          // cheek, stretched by the open mouth
    add(ellipsoid(F(m * 0.0560, 0.0270, 0.0440), 0.0100, 0.0210, 0.0190, basisEuler(0, m * 20, 0), { op: 'sub', k: 0.024 })); // and sunk between the bones
  }
  add(ellipsoid(F(0, -0.0200, 0.0360), 0.0360, 0.0140, 0.0360, basisEuler(14, 0, 0), S(0.018, jb)));
  // ---- nose
  add(roundCone(F(0.0006, 0.0960, 0.0740), F(-0.0010, 0.0640, 0.0960), 0.0066, 0.0070, S(0.012)));
  add(sphere(F(-0.0014, 0.0565, 0.0965), 0.0086, S(0.008)));
  for (const [, m] of SIDES) { add(ellipsoid(F(m * 0.0118 - 0.001, 0.0535, 0.0845), 0.0058, 0.0068, 0.0092, basisEuler(0, m * 18, 0), S(0.007))); add(ellipsoid(F(m * 0.0066 - 0.001, 0.0478, 0.0895), 0.0032, 0.0036, 0.0058, null, { op: 'sub', k: 0.0025 })); }
  for (const [, m] of SIDES) add(roundCone(F(m * 0.0170, 0.0520, 0.0790), F(m * 0.0335, 0.0160, 0.0610), 0.0016, 0.0020, { op: 'sub', k: 0.009 }));   // fold from nose to mouth
  // ---- mouth: hole first, then lips drawn back over gums and teeth
  add(ellipsoid(F(0, 0.0015, 0.0640), 0.0265, 0.0185, 0.0340, null, { op: 'sub', k: 0.006 }));
  const arc = (a, rx, rz, y0, dy, z0) => F(Math.sin(a) * rx, y0 - dy * (1 - Math.cos(a)), z0 + Math.cos(a) * rz), up = [], lo = [], gu = [], gl = [];
  for (let i = -5; i <= 5; i++) { const a = i / 5; up.push(arc(a * 1.28, 0.0275, 0.0315, 0.0245, 0.0150, 0.0500)); lo.push(arc(a * 1.28, 0.0260, 0.0300, -0.0190, -0.0150, 0.0480)); gu.push(arc(a * 1.15, 0.0225, 0.0285, 0.0210, 0.0, 0.0480)); gl.push(arc(a * 1.15, 0.0210, 0.0270, -0.0155, 0.0, 0.0460)); }
  const lipR = (t) => 0.0030 + 0.0016 * Math.sin(Math.PI * t);
  chain(p, up, lipR, S(0.0045)); chain(p, lo, lipR, S(0.0045, jb));
  for (const [, m] of SIDES) add(roundCone(up[m > 0 ? 10 : 0], lo[m > 0 ? 10 : 0], 0.0030, 0.0030, S(0.006, jh)));
  chain(p, gu, 0.0042, S(0.003, hb, Z.FLESH)); chain(p, gl, 0.0040, S(0.003, jb, Z.FLESH));
  add(ellipsoid(F(0, -0.0100, 0.0430), 0.0175, 0.0062, 0.0260, basisEuler(-8, 0, 0), S(0.003, jb, Z.FLESH)));
  for (let i = -5; i <= 5; i++) for (const q of [0, 1]) {
    if ((q ? [-3, 2] : [4]).includes(i)) continue;
    const a = i * 0.215, w = Math.abs(i) === 2 ? 1.25 : Math.abs(i) > 2 ? 0.9 : 1, t = arc(a, q ? 0.0215 : 0.0235, q ? 0.0278 : 0.0295, q ? -0.0125 : 0.0190, 0, q ? 0.0460 : 0.0480), b = t.clone(); b.y += (q ? 1 : -1) * 0.0068 * w; b.z -= 0.0006;
    add(roundCone(t, b, 0.0031, q ? 0.0024 : 0.0027, S(0.0006, q ? jb : hb, Z.TEETH)));
  }
  // ---- eyes
  for (const [, m] of SIDES) {
    const c = F(m * EYE[0], EYE[1], EYE[2]);
    add(lids(c, m, S(0.0045)));
    add(sphere(c, EYE[3], { k: 0.0004, mat: Z.EYE, bones: hb, tag: 'eye' }));
    add(ellipsoid(F(m * 0.0300, 0.0655, 0.0735), 0.0125, 0.0028, 0.0040, basisEuler(0, m * 22, m * 10), { op: 'sub', k: 0.007 }));   // hollow under the lid
  }
  ears(p, F, S);
  // ---- hair: what is left of it, flat with grease
  add(custom([H.x - 0.10, H.y + 0.03, H.z - 0.14, H.x + 0.10, H.y + 0.23, H.z + 0.10], (x, y, z) => {
    const q = [(x - H.x) / 0.0762, (y - H.y - 0.120) / 0.0845, (z - H.z + 0.0235) / 0.0968], l = Math.hypot(...q) || 1e-6, d = (l - 1) * 0.080;
    const ny = y - H.y, nz = z - H.z, e = noise3(x * 55, y * 55, z * 55) * 0.007, side = Math.abs(x) / 0.07;
    const line = nz > 0.02 ? 0.156 + (1 - side) * 0.010 - Math.max(0, side - 0.7) * 0.10 : nz > -0.012 ? 0.088 + (nz + 0.012) * 1.9 : Math.max(0.042, 0.066 + nz * 0.25);
    return Math.max(d - 0.0012, (line + e - ny) * 0.5);
  }, { k: 0.0015, mat: Z.HAIR, bones: hb }));
  return p;
}
