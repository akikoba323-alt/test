// Jonah and Marcus, dressed for the lowest level: coated two-piece suit with the hood down, half mask that
// leaves the eyes, helmet lamp wired to a belt battery, sleeves and trouser legs taped shut.
import { V, off, mix, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, basisEuler, cyl, strap, belt, dome, hands, boots, torso, arms, legs, limbFolds, foldAt, stdParts, lodPart, noise3, custom, torus } from './forms.js';
import { EYE, lids, chain, ears } from './deadhead.js';

export const P = { SKIN: 0, SUIT: 1, RUBBER: 2, TAPE: 3, HAIR: 4, HAT: 5, GEAR: 6, EYE: 7 };
const ridge = (v) => { const a = 1 - Math.abs(v) * 1.7; return a > 0 ? a * a : 0; };

function liveHead(p, rig, o) {
  const { J } = rig, H = J.head, F = (x, y, z) => off(H, x, y, z), sk = P.SKIN, hb = ['head'], a = o.age, w = o.wide;
  const add = (q) => p.push(q), S = (k, bones = hb, mat = sk) => ({ k, mat, bones });
  add(roundCone(off(J.neck, 0, -0.04, -0.010), F(0, 0.035, -0.020), 0.056 * w, 0.050 * w, { k: 0.03, mat: sk, bones: ['neck', 'head', 'chest'] })); add(sphere(F(0, -0.050, 0.034), 0.011, S(0.014, ['neck'])));
  for (const [, m] of SIDES) add(roundCone(F(m * 0.056, 0.036, -0.022), off(J.neck, m * 0.018, -0.035, 0.044), 0.0115, 0.0095, S(0.018, ['neck', 'head'])));
  add(ellipsoid(F(0, 0.119, -0.022), 0.0745, 0.082, 0.094, null, S(0.02))); add(ellipsoid(F(0, 0.094, -0.050), 0.067, 0.060, 0.062, null, S(0.03))); add(ellipsoid(F(0, 0.136, 0.031), 0.0575, 0.046, 0.046, null, S(0.03)));
  for (const [, m] of SIDES) add(sphere(F(m * 0.026, 0.139, 0.052), 0.0235, S(0.028)));
  add(ellipsoid(F(0, 0.062, 0.038), 0.051 * w, 0.050, 0.043, null, S(0.026))); add(ellipsoid(F(0, 0.030, 0.056), 0.036, 0.030, 0.031, null, S(0.02)));
  for (const [, m] of SIDES) {
    add(roundCone(F(m * 0.011, 0.1010, 0.0765), F(m * 0.035, 0.1065, 0.0680), 0.0080 + a * 0.0012, 0.0078 + a * 0.0014, S(0.016))); add(roundCone(F(m * 0.035, 0.1065, 0.0680), F(m * 0.0535, 0.0980, 0.046), 0.0078 + a * 0.0014, 0.0068, S(0.015)));
    add(ellipsoid(F(m * 0.0318, 0.0838, 0.0870), 0.0185, 0.0125, 0.0165, basisEuler(0, m * 14, m * -4), { op: 'sub', k: 0.012 }));
    add(roundCone(F(m * 0.036, 0.0590, 0.0655), F(m * 0.0575, 0.0650, 0.040), 0.0120, 0.0100, S(0.020))); add(roundCone(F(m * 0.0575, 0.0650, 0.040), F(m * 0.0700, 0.0710, 0.004), 0.0100, 0.0080, S(0.020)));
    add(ellipsoid(F(m * 0.0680, 0.1130, 0.032), 0.011, 0.020, 0.022, null, { op: 'sub', k: 0.030 }));
    add(ellipsoid(F(m * 0.0360, 0.0360, 0.0480), 0.0230 * w, 0.0300, 0.0230, null, S(0.022))); add(ellipsoid(F(m * 0.0520, 0.0320, 0.0160), 0.0150 * w, 0.0360, 0.0240, null, S(0.022)));
    add(roundCone(F(m * 0.013, -0.0150, 0.0700), F(m * 0.0510 * w, 0.0080, 0.0100), 0.0130, 0.0120, S(0.018, ['jaw', 'head']))); add(roundCone(F(m * 0.0510 * w, 0.0080, 0.0100), F(m * 0.0610, 0.0600, -0.0010), 0.0120, 0.0110, S(0.018)));
  }
  add(ellipsoid(F(0, -0.0160, 0.0720), 0.0200, 0.0140, 0.0130, null, S(0.014, ['jaw', 'head']))); add(ellipsoid(F(0, -0.0060, 0.0360), 0.0400 * w, 0.0150 + a * 0.004, 0.0380, basisEuler(8, 0, 0), S(0.02, ['jaw', 'head'])));
  add(roundCone(F(0, 0.0965, 0.0735), F(0, 0.0640, 0.0965), 0.0072 + a * 0.0006, 0.0082, S(0.013))); add(sphere(F(0, 0.0565, 0.0970), 0.0095 + a * 0.001, S(0.009)));
  for (const [, m] of SIDES) {
    const c = F(m * EYE[0], EYE[1], EYE[2]); add(lids(c, m, S(0.0048), o.open)); add(sphere(c, EYE[3], { k: 0.0004, mat: P.EYE, bones: hb, tag: 'eye' }));
    if (a > 0.5) { add(ellipsoid(F(m * 0.0310, 0.0672, 0.0735), 0.0120, 0.0042, 0.0050, basisEuler(0, m * 18, m * 6), S(0.007))); add(ellipsoid(F(m * 0.0395, 0.0945, 0.0690), 0.0120, 0.0042, 0.0060, basisEuler(0, m * 24, m * -16), S(0.006))); }   // bags, and lids that have started to hang
  }
  ears(p, F, S);
  add(custom([H.x - 0.10, H.y + 0.02, H.z - 0.14, H.x + 0.10, H.y + 0.23, H.z + 0.10], (x, y, z) => {
    const q = [(x - H.x) / 0.0770, (y - H.y - 0.120) / 0.0850, (z - H.z + 0.0235) / 0.0975], l = Math.hypot(...q) || 1e-6, d = (l - 1) * 0.080, ny = y - H.y, nz = z - H.z, side = Math.abs(x) / 0.07;
    const line = nz > 0.02 ? 0.158 + (1 - side) * 0.008 - Math.max(0, side - 0.7) * 0.12 : nz > -0.012 ? 0.066 + (nz + 0.012) * 2.4 : Math.max(0.024, 0.052 + nz * 0.25); return Math.max(d - o.hair, (line + noise3(x * 55, y * 55, z * 55) * 0.005 - ny) * 0.5);
  }, { k: 0.0015, mat: P.HAIR, bones: hb }));
}

export function makeStaff(name, o) {
  let folds = null;
  const B = o.bulk, DROP = [[0.80, 0.176, 0.140, 0.002], [0.90, 0.174, 0.140, 0.002], [0.99, 0.160, 0.126, 0.004], [1.05, 0.156, 0.120 + o.belly * 0.3, 0.006 + o.belly * 0.4], [1.16, 0.166, 0.128 + o.belly, 0.006 + o.belly * 0.9], [1.30, 0.176, 0.132, 0.000], [1.40, 0.160, 0.120, -0.008], [1.475, 0.108, 0.088, -0.016]].map(([y, a, b, c]) => [y, a * B, b * B, c]);
  return {
    name,
    sculpt(rig) {
      const { J } = rig, p = [], H = J.head;
      torso(p, rig, { bulk: B, ease: 0.004, top: P.SUIT, bottom: P.SUIT, waist: 1.0, belly: 1.0 }); arms(p, rig, { bulk: 1.02 * B, ease: 0.016, mat: P.SUIT }); legs(p, rig, { bulk: 1.02 * B, ease: 0.024, mat: P.SUIT, end: 0.86, endR: 0.05 });
      p.push(custom([-0.25, 0.78, -0.22, 0.25, 1.52, 0.24], (x, y, z) => { // the jacket, cinched at the belt
        let i = 0; while (i < DROP.length - 2 && y > DROP[i + 1][0]) i++; const A = DROP[i], C = DROP[i + 1], t = Math.max(0, Math.min(1, (y - A[0]) / (C[0] - A[0]))), s = t * t * (3 - 2 * t), rx = A[1] + (C[1] - A[1]) * s, rz = A[2] + (C[2] - A[2]) * s, cz = A[3] + (C[3] - A[3]) * s;
        return Math.max((Math.hypot(x / rx, (z - cz) / rz) - 1) * Math.min(rx, rz), (0.835 + noise3(x * 5, 1, z * 5) * 0.012 - y) * 0.9, y - 1.495);
      }, { k: 0.024, mat: P.SUIT, bones: ['hips', 'sp1', 'sp2', 'chest'] }));
      strap(p, [[off(J.neck, 0.018, -0.05, 0.1), V(0, 0, -1)], [off(J.chest, 0.018, 0.08, 0.1), V(0, 0, -1)], [off(J.sp1, 0.018, 0.0, 0.1), V(0, 0, -1)], [off(J.hips, 0.018, -0.09, 0.1), V(0, 0, -1)]], 0.027, 0.004, { mat: P.SUIT, bones: ['chest', 'sp2', 'sp1', 'hips'], tag: 'flap' });
      // collar, and the hood lying on the back in two folds
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, b = (i + 1) / 14 * Math.PI * 2, R = (q) => [Math.sin(q) * 0.083, Math.cos(q) * 0.076 - 0.014, Math.max(0, Math.cos(q)) * -0.030], [x, z, y] = R(a), [x2, z2, y2] = R(b); if (Math.cos((a + b) / 2) > 0.93) continue; p.push(roundCone(off(J.neck, x, y - 0.006, z), off(J.neck, x2, y2 - 0.006, z2), 0.0155, 0.0155, { k: 0.016, mat: P.SUIT, bones: ['neck', 'chest'] })); }
      p.push(ellipsoid(off(J.neck, 0, -0.055, -0.100), 0.108, 0.070, 0.046, basisEuler(18, 0, 0), { k: 0.022, mat: P.SUIT, bones: ['chest', 'neck'] })); p.push(ellipsoid(off(J.neck, 0, -0.012, -0.096), 0.096, 0.030, 0.036, basisEuler(10, 0, 0), { k: 0.008, mat: P.SUIT, bones: ['neck', 'chest'] })); p.push(ellipsoid(off(J.neck, 0, 0.012, -0.072), 0.070, 0.020, 0.030, null, { op: 'sub', k: 0.014 }));
      for (const [, m] of SIDES) p.push(roundCone(off(J.neck, m * 0.085, -0.035, -0.045), off(J.neck, m * 0.070, -0.060, 0.050), 0.022, 0.012, { k: 0.016, mat: P.SUIT, bones: ['neck', 'chest'] }));
      liveHead(p, rig, o);
      // ---- half mask: rubber cup over nose and chin, two filters, valve, two straps round the skull
      const hb = ['head'], F = (x, y, z) => off(H, x, y, z), R = (k = 0.003) => ({ k, mat: P.RUBBER, bones: hb }), Gk = (k = 0.0015) => ({ k, mat: P.GEAR, bones: hb });
      p.push(ellipsoid(F(0, 0.022, 0.0780), 0.0470, 0.0480, 0.0400, basisEuler(-6, 0, 0), R(0.004))); p.push(roundCone(F(0, 0.066, 0.0935), F(0, 0.030, 0.1080), 0.0170, 0.0250, R(0.010))); p.push(ellipsoid(F(0, -0.012, 0.0860), 0.0300, 0.0200, 0.0270, null, R(0.010)));
      const rim = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2, x = Math.sin(a) * 0.0490, y = 0.022 + Math.cos(a) * 0.0490 + Math.max(0, Math.cos(a)) ** 3 * 0.004; rim.push(F(x, y, 0.0980 - Math.abs(x) * 0.80 - (y < 0 ? 0.008 : 0))); } chain(p, rim, 0.0048, R(0.005));
      p.push(cyl(F(0, 0.010, 0.112), F(0, 0.004, 0.1385), 0.0195, 0.004, Gk())); for (let i = -1; i < 2; i++) p.push(roundBox(F(i * 0.008, 0.0035, 0.1390), 0.0018, 0.010, 0.0020, 0.001, null, { k: 0.0006, mat: P.RUBBER, bones: hb }));
      for (const [, m] of SIDES) { const a = F(m * 0.034, 0.016, 0.0960), b = F(m * 0.0600, 0.006, 0.1060), c = F(m * 0.0790, 0.000, 0.1130); p.push(roundCone(a, b, 0.0165, 0.0165, R(0.006))); p.push(cyl(b, c, 0.0345, 0.0045, Gk())); p.push(cyl(c, F(m * 0.0830, -0.001, 0.1145), 0.0300, 0.002, { k: 0.001, mat: P.TAPE, bones: hb })); }
      for (const [, m] of SIDES) { strap(p, [[F(m * 0.050, 0.040, 0.100), V(-m * 0.9, 0, -0.5)], [F(m * 0.085, 0.052, 0.030), V(-m, 0, 0)], [F(m * 0.090, 0.050, -0.040), V(-m, 0, 0.2)], [F(m * 0.030, 0.046, -0.110), V(-m * 0.2, 0, 1)], [F(0, 0.046, -0.120), V(0, 0, 1)]], 0.0062, 0.0026, { mat: P.RUBBER, bones: hb }, 0.014); }
      // ---- helmet: short peak, three ribs, lamp on a bracket, cable running down the back to the battery
      const ht = { k: 0.002, mat: P.HAT, bones: hb }; p.push(dome(F(0, 0.128, -0.014), 0.1060, 0.0960, 0.1260, 0.002, 0.06, ht)); p.push(torus(F(0, 0.1310, -0.0140), 0.1085, 0.0052, basisEuler(3, 0, 0), { ...ht, k: 0.006 })); p.push(ellipsoid(F(0, 0.1250, 0.1000), 0.0720, 0.0055, 0.0420, basisEuler(9, 0, 0), { ...ht, k: 0.010 }));
      for (const x of [-0.030, 0, 0.030]) { const q = []; for (let i = 0; i <= 10; i++) { const a = -1.25 + i * 0.23; q.push(F(x, 0.128 + Math.cos(a) * 0.0950 * Math.sqrt(1 - (x / 0.106) ** 2), -0.014 + Math.sin(a) * 0.1240)); } chain(p, q, 0.0052, { ...ht, k: 0.009 }); }
      p.push(roundBox(F(0, 0.170, 0.1060), 0.0200, 0.0150, 0.0100, 0.004, basisEuler(-16, 0, 0), Gk())); p.push(cyl(F(0, 0.1690, 0.1100), F(0, 0.1640, 0.1360), 0.0215, 0.004, Gk())); p.push(cyl(F(0, 0.1642, 0.1350), F(0, 0.1638, 0.1375), 0.0175, 0.001, { k: 0.0004, mat: P.GEAR, bones: hb, tag: 'lens' }));
      const ca = []; for (let i = 0; i <= 8; i++) { const a = 0.95 - i * 0.30; ca.push(F(0.016, 0.128 + Math.cos(a) * 0.1010, -0.014 + Math.sin(a) * 0.1300)); } ca.push(F(0.020, 0.085, -0.145), F(0.030, 0.010, -0.150)); chain(p, ca, 0.0040, { k: 0.0015, mat: P.RUBBER, bones: hb });
      chain(p, [F(0.030, 0.010, -0.150), off(J.neck, 0.045, -0.060, -0.160), off(J.chest, 0.050, 0.060, -0.168), off(J.sp2, 0.060, 0.0, -0.158), off(J.sp1, 0.075, 0.02, -0.160)], 0.0042, { k: 0.0015, mat: P.RUBBER, bones: ['head', 'neck', 'chest', 'sp2', 'sp1'] });
      // ---- harness, belt, battery, pouches, satchel for the forms
      const W = (bones, k = 0.0015) => ({ k, mat: P.RUBBER, bones }); belt(p, off(J.sp1, 0, -0.045, 0), 0.004, 0.0240, 0.005, W(['hips', 'sp1']), 44);
      for (const [, m] of SIDES) strap(p, [[off(J.sp1, m * 0.105, -0.02, 0.12), V(-m * 0.4, 0, -1)], [off(J.chest, m * 0.096, 0.0, 0.12), V(-m * 0.3, 0, -1)], [off(J.chest, m * 0.096, 0.12, 0.11), V(0, -0.15, -1), 0.1], [off(J.chest, m * 0.108, 0.205, 0.03), V(0, -1, -0.5), 0.07], [off(J.chest, m * 0.108, 0.215, -0.030), V(0, -1, 0.2), 0.07], [off(J.chest, m * 0.085, 0.11, -0.12), V(0, -0.2, 1), 0.1], [off(J.sp2, m * 0.020, 0.05, -0.14), V(0, 0, 1)], [off(J.sp1, m * 0.050, -0.03, -0.14), V(0, 0, 1)]], 0.0180, 0.0045, W(['chest', 'sp2', 'sp1', 'clavL', 'clavR']));
      strap(p, [[off(J.chest, -0.09, 0.055, 0.13), V(0, 0, -1)], [off(J.chest, 0.09, 0.055, 0.13), V(0, 0, -1)]], 0.0125, 0.0045, W(['chest'])); p.push(roundBox(off(J.chest, 0, 0.056, 0.150), 0.018, 0.015, 0.006, 0.004, null, { k: 0.001, mat: P.GEAR, bones: ['chest'] }));
      p.push(roundBox(off(J.sp1, 0.085, -0.040, -0.150), 0.048, 0.056, 0.024, 0.010, basisEuler(0, -14, 0), { k: 0.002, mat: P.GEAR, bones: ['sp1', 'hips'] })); p.push(roundBox(off(J.sp1, 0.085, 0.018, -0.150), 0.040, 0.008, 0.026, 0.004, basisEuler(0, -14, 0), { k: 0.001, mat: P.RUBBER, bones: ['sp1', 'hips'] }));
      p.push(roundBox(off(J.sp1, -0.070, -0.050, -0.150), 0.040, 0.050, 0.026, 0.012, basisEuler(0, 12, 0), W(['sp1', 'hips'], 0.003)));
      if (o.bag) { const c = off(J.hips, -0.205, -0.060, -0.020); p.push(roundBox(c, 0.032, 0.105, 0.125, 0.016, basisEuler(0, -6, 7), W(['hips'], 0.004))); p.push(roundBox(off(c, -0.014, 0.030, 0), 0.026, 0.078, 0.130, 0.010, basisEuler(0, -6, 7), W(['hips'], 0.003))); strap(p, [[off(J.hips, -0.19, 0.05, 0.03), V(1, 0, 0), 0.05], [off(J.chest, -0.02, 0.02, 0.14), V(0, 0, -1)], [off(J.chest, 0.100, 0.20, 0.03), V(0, -1, -0.4), 0.07], [off(J.chest, 0.09, 0.14, -0.12), V(0, -0.2, 1), 0.1], [off(J.sp2, -0.04, 0.02, -0.15), V(0, 0, 1)], [off(J.hips, -0.16, 0.05, -0.07), V(0.8, 0, 0.5), 0.05]], 0.0165, 0.0045, W(['chest', 'sp2', 'sp1', 'hips'])); }
      else { p.push(roundBox(off(J.hips, 0.182, -0.015, 0.02), 0.026, 0.070, 0.050, 0.014, basisEuler(0, 8, -5), W(['hips'], 0.003))); p.push(roundCone(off(J.hips, -0.190, 0.05, 0.02), off(J.hips, -0.195, -0.13, 0.00), 0.0155, 0.0165, { k: 0.002, mat: P.GEAR, bones: ['hips'] })); }   // pouch and a hand lamp
      // ---- taped shut: two turns at each wrist, above the boots, and a repair
      for (const [s, m] of SIDES) { const A = limb(J['farm' + s], J['hand' + s], m), S = limb(J['shin' + s], J['foot' + s], m), T = (bones) => ({ k: 0.0012, mat: P.TAPE, bones }); p.push(roundCone(A.at(0.72), A.at(1.0), 0.0450, 0.0380, { k: 0.006, mat: P.RUBBER, bones: ['ftw' + s, 'farm' + s, 'hand' + s] })); p.push(cyl(A.at(0.70), A.at(0.79), 0.0490, 0.002, T(['ftw' + s, 'farm' + s]))); p.push(cyl(A.at(0.765, 0.001), A.at(0.855, 0.001), 0.0475, 0.002, T(['ftw' + s, 'farm' + s]))); p.push(cyl(S.at(0.52), S.at(0.60), 0.0730 * B, 0.002, T(['shin' + s]))); p.push(cyl(S.at(0.575), S.at(0.65), 0.0715 * B, 0.002, T(['shin' + s]))); p.push(torus(S.at(0.66), 0.0640, 0.0070, S.basis, { k: 0.003, mat: P.RUBBER, bones: ['shin' + s] })); }
      if (o.patch) { const K = limb(J.thighL, J.shinL, 1); p.push(cyl(K.at(0.62), K.at(0.72), 0.0830 * B, 0.002, { k: 0.001, mat: P.TAPE, bones: ['thighL'] })); }
      hands(p, rig, { mat: P.RUBBER, size: 1.10 }); boots(p, rig, { mat: P.RUBBER, sole: P.RUBBER, shaft: 0.36, shaftR: 0.064, w: 1.12 });
      return p;
    },
    // ex: 0 lamp glass, 1 dirt, 2 blood, 3 filters (the coloured band)
    paint(p, mw, ex, rig) {
      const { J } = rig, H = J.head; if (Math.hypot(p.x, p.y - H.y - 0.164) < 0.0168 && p.z > H.z + 0.1350) ex[0] = 1;
      const low = Math.max(0, 1 - p.y / 0.95); ex[1] = Math.min(1, 0.18 + low * low * 0.9 + Math.max(0, noise3(p.x * 6, p.y * 4, p.z * 6)) * 0.35); if (p.y > H.y - 0.06 && mw[P.TAPE] > 0.4) ex[3] = 1;
    },
    displace(p, rig) {
      const suit = p.m[P.SUIT]; if (suit < 0.05) return p.m[P.SKIN] > 0.5 ? noise3(p.x * 40, p.y * 50, p.z * 40) * 0.0004 : 0;
      folds ||= limbFolds(rig, { k: 1.25, stack: 0.30 }); const { J } = rig, an = Math.atan2(p.x, p.z), ax = Math.abs(p.x), fade = Math.min(1, Math.abs(p.y - J.neck.y - 0.03) / 0.03); let d = foldAt(folds, p) * 0.85 + noise3(p.x * 7 + 3, p.y * 4, p.z * 7) * 0.005;
      if (ax < 0.26 && p.y > 0.78) { const w = (c, r) => Math.exp(-(((p.y - c) / r) ** 2)), v = ridge(noise3(Math.sin(an) * 3.4, p.y * 2.2, Math.cos(an) * 3.4 + 7)), h = ridge(noise3(p.x * 5 + p.y * 4, p.y * 17, p.z * 5)), pull = ridge(noise3((ax - 0.15) * 8 - (1.42 - p.y) * 9, (ax - 0.15) * 9 + (1.42 - p.y) * 6, p.z * 6 + Math.sign(p.x) * 5)); d += v * 0.0130 * w(0.90, 0.09) + h * 0.0090 * w(1.09, 0.08) + pull * 0.0120 * w(1.30, 0.13) + v * 0.007 * w(1.2, 0.15) - 0.003; }
      return fade * suit * d;
    },
    parts(rig, lod) { if (lod) return lodPart(lod); return stdParts(rig, { neckY: rig.J.neck.y + 0.032, body: 0.0062, head: 0.0021, hand: 0.0040, wrist: 0.90, headBox: [-0.15, rig.J.neck.y + 0.010, -0.19, 0.15, rig.J.head.y + 0.25, 0.17] }); },
  };
}
export const JONAH = makeStaff('jonah', { bulk: 0.97, belly: 0.0, age: 0.2, wide: 0.97, hair: 0.0045, open: 1.0, bag: true });
export const MARCUS = makeStaff('marcus', { bulk: 1.07, belly: 0.026, age: 1.0, wide: 1.06, hair: 0.0025, open: 0.84, patch: true });
void mix;
