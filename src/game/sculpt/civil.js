// People upstairs. One sculptor with a sheet of traits per person.
import { smin } from '../../character/sdf.js';
import { V, mix, off, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, torus, basisEuler, cyl, custom, strap, belt, hands, boots, torso, arms, legs, limbFolds, foldAt, noise3 } from './forms.js';

// work clothes of 東和倉庫: blouson over a white shirt, cap, non-woven mask
export const C = { SKIN: 0, COAT: 1, PANTS: 2, SHOE: 3, HAIR: 4, TRIM: 5, WHITE: 6, EYE: 7 };
export const EYES = (H) => SIDES.map(([, m]) => off(H, m * 0.0312, 0.0835, 0.0662));
let folds = null;

function face(p, rig, o) {
  const H = rig.J.head, sk = C.SKIN, hb = ['head'], jb = ['jaw', 'head'], F = (x, y, z) => off(H, x, y, z), fat = o.fat ?? 0;
  const add = (q) => p.push(q), E = (x, y, z, rx, ry, rz, k, b = hb, m = null, mat = sk) => add(ellipsoid(F(x, y, z), rx, ry, rz, m, { k, mat, bones: b }));
  E(0, 0.112, -0.018, 0.0745, 0.088, 0.095, 0.02); E(0, 0.130, 0.028, 0.0635, 0.052, 0.0535, 0.03); E(0, 0.066, 0.036, 0.0575 + fat * 0.5, 0.052, 0.0495, 0.025);
  add(roundCone(F(-0.031, 0.1025, 0.0722), F(0.031, 0.1025, 0.0722), 0.0088, 0.0088, { k: 0.022, mat: sk, bones: hb }));
  for (const [, m] of SIDES) {
    add(roundCone(F(m * 0.034, 0.063, 0.0655), F(m * 0.063, 0.071, 0.02), 0.0135 + fat * 0.3, 0.0095, { k: 0.02, mat: sk, bones: hb }));
    E(m * 0.034, 0.043, 0.0535, 0.0215 + fat, 0.0255, 0.0215 + fat, 0.02, jb);
    add(ellipsoid(F(m * 0.0315, 0.0835, 0.0845), 0.0195, 0.0135, 0.0125, basisEuler(0, m * 14, 0), { op: 'sub', k: 0.012 }));
  }
  // eyes: ball, then a lid shell with an almond opening cut through it
  for (const [i, c] of EYES(H).entries()) {
    const m = i ? -1 : 1, R = 0.0126, ow = 0.0134, oh = o.eye ?? 0.0043, tilt = m * 0.09;
    add(sphere(c, R, { k: 0.0004, mat: C.EYE, bones: hb, tag: 'eye' }));
    add(custom([c.x - 0.018, c.y - 0.018, c.z - 0.018, c.x + 0.018, c.y + 0.018, c.z + 0.02], (x, y, z) => {
      const dx = x - c.x, dy = y - c.y + 0.0004, dz = z - c.z, r = Math.hypot(dx, dy, dz), lid = r - R - (dy > 0 ? 0.0019 : 0.0014);
      if (dz < 0) return Math.max(lid, 0.001 - 0.004);
      const u = dx / ow, w = (dy - dx * tilt * 1.0 - 0.0006) / (oh * (dy > 0 ? 1.12 : 0.86)), e = (Math.sqrt(u * u + w * w) - 1) * oh * 0.9;
      return Math.max(lid, -e);
    }, { k: 0.0028, mat: sk, bones: hb, tag: 'lid' }));
    add(roundCone(F(m * 0.0165, 0.1015, 0.0805), F(m * 0.047, 0.1035, 0.0665), o.brow ?? 0.0026, (o.brow ?? 0.0026) * 0.62, { k: 0.0035, mat: C.HAIR, bones: hb }));
  }
  // nose
  add(roundCone(F(0, 0.0885, 0.0755), F(0, 0.0575, 0.0945), 0.0062, 0.0088, { k: 0.012, mat: sk, bones: hb }));
  for (const [, m] of SIDES) { add(sphere(F(m * 0.0098, 0.0515, 0.0868), 0.0074, { k: 0.006, mat: sk, bones: hb })); add(ellipsoid(F(m * 0.0056, 0.0452, 0.0915), 0.0032, 0.003, 0.0044, null, { op: 'sub', k: 0.002 })); }
  // mouth
  E(0, 0.0215, 0.0625, 0.0345, 0.027, 0.0235, 0.018, jb);
  add(ellipsoid(F(0, 0.0152, 0.0815), 0.0205, 0.0050, 0.0082, basisEuler(-14, 0, 0), { k: 0.0045, mat: sk, bones: hb, tag: 'lip' }));
  add(ellipsoid(F(0, 0.0062, 0.0795), 0.0180, 0.0058, 0.0084, basisEuler(12, 0, 0), { k: 0.0045, mat: sk, bones: jb, tag: 'lip' }));
  add(ellipsoid(F(0, 0.0106, 0.0888), 0.0215, 0.0011, 0.0085, null, { op: 'sub', k: 0.0022 }));
  E(0, -0.006, 0.0395, 0.0455 + fat, 0.0245, 0.0445, 0.02, jb); E(0, -0.0225, 0.0665, 0.0195, 0.0150, 0.0160, 0.018, jb);
  for (const [, m] of SIDES) add(roundCone(F(m * 0.028, -0.018, 0.05), F(m * (0.0545 + fat * 0.6), 0.030, 0.003), 0.0135, 0.0150, { k: 0.018, mat: sk, bones: jb }));
  for (const [, m] of SIDES) { // ear: rim, bowl, lobe
    const B = basisEuler(8, m * 24, 0); add(ellipsoid(F(m * 0.0755, 0.078, -0.012), 0.0062, 0.0305, 0.0185, B, { k: 0.007, mat: sk, bones: hb })); add(ellipsoid(F(m * 0.0815, 0.081, -0.0065), 0.0048, 0.0195, 0.0105, B, { op: 'sub', k: 0.004 }));
    add(roundCone(F(m * 0.079, 0.101, -0.004), F(m * 0.0835, 0.094, -0.0245), 0.0032, 0.0034, { k: 0.004, mat: sk, bones: hb })); add(sphere(F(m * 0.0745, 0.052, -0.004), 0.0068, { k: 0.006, mat: sk, bones: hb })); add(sphere(F(m * 0.0755, 0.074, 0.004), 0.0042, { k: 0.004, mat: sk, bones: hb }));
  }
}


const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// what the cap leaves: a close shell of hair, thin at the edge, longer for the tied style
function hair(p, rig, o) {
  const H = rig.J.head, F = (x, y, z) => off(H, x, y, z), long = o.hair === 'tied', T = long ? 0.0085 : 0.0056;
  p.push(custom([H.x - 0.1, H.y - 0.05, H.z - 0.135, H.x + 0.1, H.y + 0.16, H.z + 0.075], (X, Y, Z) => {
    const x = X - H.x, y = Y - H.y, z = Z - H.z, ax = Math.abs(x), l = Math.hypot(x / 0.0745, (y - 0.112) / 0.088, (z + 0.018) / 0.095), up = (l - 1) * 0.0745;
    const nz = z + 0.022, nr = Math.hypot(x / 0.052, nz / 0.056), nape = (nr - 1) * 0.052; const d0 = smin(up, Math.max(nape, y - 0.06, -0.05 - y), 0.03);
    const low = long ? mixn(0.030, -0.012, sm(-0.01, -0.07, z)) : mixn(0.064, -0.006, sm(-0.030, -0.078, z)), front = (long ? 0.050 : 0.036) - cl(0.13 - y, 0, 0.1) * 0.22; const e = Math.min(y - low, (front - z) * 0.9); void ax;
    return Math.max(d0 - T * sm(0, 0.016, e), -e * 0.7);
  }, { k: 0.002, mat: C.HAIR, bones: ['head'] }));
  if (long) { const K = { k: 0.012, mat: C.HAIR, bones: ['head', 'neck'] }, a = F(0, 0.052, -0.112); p.push(ellipsoid(a, 0.021, 0.019, 0.016, null, K)); p.push(torus(F(0, 0.049, -0.124), 0.0125, 0.0042, basisEuler(62, 0, 0), { k: 0.001, mat: C.TRIM, bones: ['head', 'neck'] })); p.push(roundCone(F(0, 0.040, -0.133), F(0.003, -0.030, -0.146), 0.0155, 0.0185, K)); p.push(roundCone(F(0.003, -0.030, -0.146), F(0.007, -0.118, -0.128), 0.0185, 0.0055, K));
    for (const [, m] of SIDES) { p.push(roundCone(F(m * 0.0625, 0.118, 0.046), F(m * 0.0735, 0.070, 0.034), 0.0052, 0.0044, { k: 0.008, mat: C.HAIR, bones: ['head'] })); p.push(roundCone(F(m * 0.0735, 0.070, 0.034), F(m * 0.0725, 0.014, 0.030), 0.0044, 0.0012, { k: 0.004, mat: C.HAIR, bones: ['head'] })); } }
}
const mixn = (a, b, t) => a + (b - a) * t;
function cap(p, rig, o) {
  const H = rig.J.head, B = [H.x - 0.1, H.y + 0.09, H.z - 0.14, H.x + 0.1, H.y + 0.24, H.z + 0.19], o0 = { k: 0.0015, mat: C.TRIM, bones: ['head'] }, edge = (z) => 0.1185 + z * 0.085;
  const crown = (x, y, z) => { const e = (Math.hypot(x / 0.0885, (y - 0.128) / 0.086, (z + 0.018) / 0.108) - 1) * 0.088, top = y - 0.2035 - (z + 0.02) * 0.10; return smax(e, top, 0.030); };
  p.push(custom(B, (X, Y, Z) => { const x = X - H.x, y = Y - H.y, z = Z - H.z; return Math.max(crown(x, y, z), edge(z) - y); }, o0));
  p.push(custom(B, (X, Y, Z) => { const x = X - H.x, y = Y - H.y, z = Z - H.z, e = edge(z); return Math.max(crown(x, y, z) - 0.0022, e - 0.001 - y, y - e - 0.021); }, { ...o0, k: 0.0006 }));
  p.push(custom(B, (X, Y, Z) => { const x = X - H.x, y = Y - H.y, z = Z - H.z, zz = z - 0.066, pl = (Math.hypot(x / 0.0735, zz / 0.083) - 1) * 0.0735, ys = 0.1255 - zz * 0.24 - zz * zz * 1.6 - x * x * 4.4; return Math.max(Math.abs(y - ys) - 0.0021, pl, 0.052 - z) * 0.8; }, { ...o0, k: 0.002 }));
  p.push(ellipsoid(off(H, 0, 0.205, -0.02), 0.0065, 0.0038, 0.0065, null, { k: 0.001, mat: C.TRIM, bones: ['head'] })); void o;
}
const smax = (a, b, k) => -smin(-a, -b, k);
function mask(p, rig, o) {
  const H = rig.J.head, f = (o.fat ?? 0) * 0.6, hb = ['head', 'jaw'];
  p.push(custom([H.x - 0.09, H.y - 0.06, H.z - 0.01, H.x + 0.09, H.y + 0.09, H.z + 0.125], (X, Y, Z) => {
    const x = X - H.x, y = Y - H.y, z = Z - H.z, ax = Math.abs(x); // tented between the bridge of the nose, the tip, the chin and the cheeks
    const e1 = (Math.hypot(x / (0.0665 + f), (y - 0.022) / 0.066, (z - 0.030) / 0.0665) - 1) * 0.066, rt = cl((0.072 - y) / 0.05), nx = Math.hypot(x, (z - (0.0845 + rt * 0.0135)) * 1.0) - 0.0095, nose = Math.max(nx, y - 0.074, 0.018 - y); let d = smin(e1, nose, 0.034);
    const pleat = ((y + 0.03) / 0.0195) % 1, pk = Math.abs(y - 0.014) < 0.030 ? (pleat - 0.5) * 0.0021 : 0; d -= 0.0016 + pk; const top = 0.0715 - ax * 0.20 - sm(0.02, 0.06, ax) * 0.008, bot = -0.0335 + ax * 0.34;
    return Math.max(d, y - top, bot - y, 0.0135 + (Math.abs(y - 0.018)) * 0.12 - z);
  }, { k: 0.001, mat: C.WHITE, bones: hb }));
  p.push(roundCone(off(H, -0.017, 0.0705, 0.0935), off(H, 0.017, 0.0705, 0.0935), 0.0021, 0.0021, { k: 0.003, mat: C.WHITE, bones: ['head'] }));
  for (const [, m] of SIDES) for (const [y0, y1, z1] of [[0.048, 0.099, -0.008], [-0.010, 0.052, -0.016]]) p.push(roundCone(off(H, m * (0.0655 + f), y0, 0.019), off(H, m * 0.0785, y1, z1), 0.0019, 0.0019, { k: 0.0006, mat: C.WHITE, bones: ['head'] }));
}

export function civil(o) {
  return {
    name: o.name,
    sculpt(rig) {
      const { J } = rig, p = [], b = o.bulk ?? 1, N = J.neck, hem = J.hips.y - 0.045;
      torso(p, rig, { bulk: b, ease: 0.019, top: C.COAT, bottom: C.PANTS, waist: o.waist ?? 1, belly: o.belly ?? 1 }); const trunk = p.slice();
      const D = (x, y, z) => { let d = 1; for (const q of trunk) d = smin(d, q.d(x, y, z), q.k ?? 0.05); return d; }, BB = [-0.27, hem - 0.03, -0.24, 0.27, N.y + 0.06, 0.27], cb = ['chest', 'sp2', 'sp1', 'hips'], patch = (fn, t, mat, bones = cb, k = 0.0018) => p.push(custom(BB, (x, y, z) => { const e = fn(x, y, z); return e > 0.02 ? e : Math.max(D(x, y, z) - t, e); }, { k, mat, bones }));
      arms(p, rig, { bulk: b * 0.98, ease: 0.0165, mat: C.COAT, cuff: 0.9 });
      legs(p, rig, { bulk: b, ease: 0.0185, mat: C.PANTS, end: 0.97, endR: 0.054 });
      p.push(ellipsoid(off(J.hips, 0, -0.10, 0.0), 0.07, 0.05, 0.08, null, { k: 0.05, mat: C.PANTS, bones: ['hips', 'thighL', 'thighR'] }));
      // blouson below the waist, its band, zip flap, pockets
      patch((x, y) => Math.max(hem - y, y - J.sp1.y - 0.06), 0.0125, C.COAT, cb, 0.012); patch((x, y) => Math.max(hem - y, y - hem - 0.050), 0.0085, C.COAT, cb, 0.006);
      const yV = N.y - (o.open ?? 0.115), vee = (x, y, z) => (z < 0 ? 1 : Math.max(Math.abs(x) - Math.max(0, y - yV) * 0.46, yV - y));
      patch((x, y, z) => (z < 0 ? 1 : Math.max(Math.abs(x) - 0.0125, y - yV, hem - y)), 0.0165, C.TRIM, cb, 0.0015);
      for (const [, m] of SIDES) { const c = m * 0.078 * b, yp = J.chest.y + 0.045; patch((x, y, z) => (z < 0 ? 1 : Math.max(Math.abs(x - c) - 0.045, yp - 0.064 - y, y - yp)), 0.0052, C.COAT); patch((x, y, z) => (z < 0 ? 1 : Math.max(Math.abs(x - c) - 0.048, yp - 0.014 - (0.048 - Math.abs(x - c)) * 0.34 - y, y - yp - 0.014)), 0.0088, C.COAT); patch((x, y, z) => (z < 0 ? 1 : Math.hypot((x - c), (y - yp + 0.012)) - 0.0062), 0.0108, C.TRIM, ['chest'], 0.0006); }
      patch((x, y, z) => (z < 0 ? 1 : Math.max(Math.abs(x - 0.078 * b) - 0.034, Math.abs(y - J.chest.y - 0.079) - 0.0095)), 0.0075, C.WHITE, ['chest'], 0.0008);
      p.push(roundCone(off(J.chest, -0.055 * b, 0.030, 0.1500 * b + 0.004), off(J.chest, -0.055 * b, 0.072, 0.1455 * b + 0.004), 0.0038, 0.0038, { k: 0.0008, mat: C.TRIM, bones: ['chest'] }));
      // the V: coat cut back, shirt showing, tie if there is one
      p.push(custom(BB, (x, y, z) => { const e = vee(x, y, z); return e > 0.02 ? e : Math.max(e, -(D(x, y, z) + 0.011)); }, { op: 'sub', k: 0.004 })); patch((x, y, z) => vee(x, y, z) - 0.008, -0.0072, C.WHITE, ['chest', 'neck'], 0.0008);
      if (o.tie) { patch((x, y, z) => (z < 0 ? 1 : Math.max(Math.abs(x) - 0.009 - Math.max(0, N.y - 0.045 - y) * 0.13, yV + 0.004 - y, y - N.y + 0.034)), 0.0005, C.TRIM, ['chest', 'neck']); p.push(roundBox(off(N, 0, -0.040, 0.0745), 0.0135, 0.0125, 0.008, 0.005, basisEuler(20, 0, 0), { k: 0.002, mat: C.TRIM, bones: ['neck', 'chest'] })); }
      // collars: shirt inside, coat folded over it
      const zc = N.z + 0.000, ring = (R0, hh, th, lean, rise, gap, pt, mat, k = 0.0015) => p.push(custom([-0.13, N.y - 0.13, zc - 0.13, 0.13, N.y + 0.08, zc + 0.14], (x, y, z) => { const X = x, Z = z - zc, a = Math.atan2(Math.abs(X), Z), fr = 0.5 + 0.5 * Math.cos(a), R = R0 * (1 + 0.07 * fr), yc = N.y + rise - 0.050 * fr ** 1.25, w = y - yc, u = Math.hypot(X, Z) - R + w * lean, lo = hh + pt * sm(0.75, 1, fr); return Math.max(Math.hypot(Math.max(0, Math.abs(u) - th + 0.002), Math.max(0, w > 0 ? w - hh + 0.002 : -w - lo + 0.002)) - 0.002, Z > 0 ? (gap + Math.max(0, -w) * 0.55 - Math.abs(X)) * 0.9 : -1) * 0.85; }, { k, mat, bones: ['neck', 'chest'] }));
      ring(0.0605 * (o.neck ?? 1), 0.0205, 0.0036, 0.16, 0.034, 0.004, 0.012, C.WHITE); ring(0.0735 * (o.neck ?? 1), 0.0235, 0.0046, 0.44, 0.021, 0.021, 0.020, C.COAT, 0.004);
      for (const [s, m] of SIDES) {
        const Fa = limb(J['farm' + s], J['hand' + s], m), T = limb(J['shin' + s], J['foot' + s], m), A = limb(J['uarm' + s], J['farm' + s], m); p.push(cyl(Fa.at(0.80), Fa.at(1.00), 0.0385, 0.006, { k: 0.008, mat: C.COAT, bones: ['ftw' + s, 'hand' + s] })); p.push(cyl(Fa.at(0.97), Fa.at(1.035), 0.0325, 0.003, { k: 0.001, mat: C.WHITE, bones: ['ftw' + s, 'hand' + s] })); p.push(ellipsoid(Fa.at(0.90, 0.036, 0), 0.004, 0.0065, 0.0065, Fa.basis, { k: 0.0008, mat: C.TRIM, bones: ['ftw' + s] }));
        p.push(torus(T.at(0.965), 0.0555, 0.0065, T.basis, { k: 0.010, mat: C.PANTS, bones: ['shin' + s] })); if (s === 'L') { p.push(roundBox(A.at(0.42, 0.0565, 0), 0.0055, 0.040, 0.027, 0.004, A.basis, { k: 0.004, mat: C.COAT, bones: ['uarmL'] })); for (const z of [-0.009, 0.006]) p.push(roundCone(A.at(0.50, 0.063, z), A.at(0.24, 0.062, z), 0.0034, 0.0034, { k: 0.001, mat: z > 0 ? C.TRIM : C.WHITE, bones: ['uarmL'] })); }
      }
      // neck
      p.push(roundCone(off(N, 0, -0.03, -0.012), off(J.head, 0, 0.03, -0.018), 0.0535 * (o.neck ?? 1), 0.049 * (o.neck ?? 1), { k: 0.03, mat: C.SKIN, bones: ['neck', 'head', 'chest'] })); p.push(roundCone(off(N, 0, -0.012, 0.022), off(J.head, 0, -0.016, 0.03), 0.022, 0.021, { k: 0.02, mat: C.SKIN, bones: ['neck'] })); for (const [, m] of SIDES) p.push(roundCone(off(J.head, m * 0.052, 0.03, -0.022), off(N, m * 0.02, -0.03, 0.043), 0.0105, 0.009, { k: 0.02, mat: C.SKIN, bones: ['neck', 'head'] }));
      face(p, rig, o); hair(p, rig, o); cap(p, rig, o); mask(p, rig, o);
      if (o.glasses) for (const [, m] of SIDES) { p.push(torus(off(J.head, m * 0.0325, 0.082, 0.0925), 0.0200, 0.0015, basisEuler(86, m * 8, 0), { k: 0.0003, mat: C.SHOE, bones: ['head'] })); p.push(roundCone(off(J.head, m * 0.052, 0.087, 0.0885), off(J.head, m * 0.0785, 0.090, -0.004), 0.0014, 0.0014, { k: 0.0003, mat: C.SHOE, bones: ['head'] })); if (m > 0) p.push(roundCone(off(J.head, -0.013, 0.086, 0.0945), off(J.head, 0.013, 0.086, 0.0945), 0.0014, 0.0014, { k: 0.0003, mat: C.SHOE, bones: ['head'] })); }
      hands(p, rig, { mat: C.SKIN, size: o.hand ?? 0.95 }); boots(p, rig, { mat: C.SHOE, sole: C.SHOE, w: 0.98 });
      return p;
    },
    // ex: 0 = flush, 1 = grime, 2 = blood, 3 = stubble
    paint(p, mw, ex, rig) {
      const H = rig.J.head, x = p.x - H.x, y = p.y - H.y, z = p.z - H.z, n = noise3(p.x * 40, p.y * 40, p.z * 40); ex[0] = Math.max(0.24 * Math.max(0, 1 - Math.hypot((Math.abs(x) - 0.034) / 0.03, (y - 0.066) / 0.014, (z - 0.07) / 0.03)), Math.abs(x) > 0.071 && y > 0.04 && y < 0.115 ? 0.34 : 0);
      if (y < -0.3 || Math.abs(p.x) > 0.35) ex[0] = Math.max(0, n) * 0.35; ex[3] = o.beard && y < 0.045 && y > -0.075 && z > -0.03 ? o.beard * 0.6 : 0; ex[1] = 0.04 + Math.max(0, 0.25 - p.y) * 0.5;
    },
    displace(p, rig) {
      const c = p.m[C.COAT] + p.m[C.PANTS] * 0.8; let d = 0; folds ||= limbFolds(rig, { k: 0.9, stack: 0.8 }); const e = rig.J.neck.y - 0.05 - p.y; if (c > 0.05 && e > 0) d += c * (foldAt(folds, p) + noise3(p.x * 8, p.y * 4, p.z * 8) * 0.003) * Math.min(1, e / 0.10) * (p.z > 0.09 && p.y > rig.J.chest.y - 0.04 ? 0.35 : 1); return d;
    },
    parts(rig) {
      const { J, M } = rig, cut = J.neck.y - 0.075, hs = SIDES.map(([s, m]) => { const w = mix(J['farm' + s], J['hand' + s], 0.99), d = J['hand' + s].clone().sub(J['farm' + s]).normalize(), c = V(0, -0.02, 0).applyMatrix4(M['hand' + s]); return { s, c, R: 0.2, fn: (x, y, z) => Math.max(-((x - w.x) * d.x + (y - w.y) * d.y + (z - w.z) * d.z), Math.hypot(x - c.x, y - c.y, z - c.z) - 0.2) }; });
      const top = J.neck.y + 0.036, col = (x, y, z) => Math.max(cut - y, y - top, Math.hypot(x, z - J.neck.z) - 0.112), head = (x, y, z) => top - 0.004 - y;
      return [
        { name: 'body', cell: 0.0056, bounds: [-0.72, -0.02, -0.42, 0.72, J.neck.y + 0.06, 0.36], region: (x, y, z) => -Math.min(col(x, y, z) + 0.008, head(x, y, z) + 0.008, hs[0].fn(x, y, z) + 0.008, hs[1].fn(x, y, z) + 0.008) },
        { name: 'collar', cell: 0.0027, bounds: [-0.125, cut - 0.01, J.neck.z - 0.125, 0.125, top + 0.01, J.neck.z + 0.125], region: col },
        { name: 'head', cell: 0.00195, bounds: [-0.112, top - 0.012, -0.18, 0.112, J.head.y + 0.225, 0.17], region: head },
        ...hs.map((h) => ({ name: 'hand' + h.s, cell: 0.0040, bounds: [h.c.x - h.R, h.c.y - h.R, h.c.z - h.R, h.c.x + h.R, h.c.y + h.R, h.c.z + h.R], region: h.fn })),
      ];
    },
  };
}
export const NAGI = civil({ name: 'nagi', hair: 'short', waist: 0.98 });
export const ROU = civil({ name: 'rou', hair: 'grey', bulk: 1.05, waist: 1.06, belly: 1.1, fat: 0.003, eye: 0.0036, brow: 0.0033, neck: 1.06, hand: 1.02, beard: 0.9, open: 0.15 });
export const MINA = civil({ name: 'mina', hair: 'tied', bulk: 0.88, waist: 0.92, neck: 0.90, hand: 0.86, eye: 0.0050, brow: 0.0019, open: 0.09 });
export const BOSS = civil({ name: 'boss', hair: 'thin', tie: 1, glasses: 1, bulk: 1.06, waist: 1.12, belly: 1.2, fat: 0.005, eye: 0.0036, neck: 1.08, hand: 1.0, open: 0.16 });
