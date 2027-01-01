// Jonah and Marcus, dressed for the lowest level: coated two-piece suit with the hood down, half mask that
// leaves the eyes, helmet lamp wired to a belt battery, sleeves and trouser legs taped shut.
import { drape } from './drape.js';
import { V, off, mix, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, basisEuler, cyl, strap, belt, dome, hands, boots, torso, arms, legs, limbFolds, foldAt, stdParts, lodPart, noise3, custom, torus } from './forms.js';
import { chain } from './deadhead.js';
import { liveHead, jawWeight, faceOf } from './face.js';

export const P = { SKIN: 0, SUIT: 1, RUBBER: 2, TAPE: 3, HAIR: 4, HAT: 5, GEAR: 6, EYE: 7 };
const ridge = (v) => { const a = 1 - Math.abs(v) * 1.7; return a > 0 ? a * a : 0; };


const ell = (T) => (y, an) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const A = T[i], C = T[i + 1], t = Math.max(0, Math.min(1, (y - A[0]) / (C[0] - A[0]))), q = t * t * (3 - 2 * t), rx = A[1] + (C[1] - A[1]) * q, rz = A[2] + (C[2] - A[2]) * q; return 1 / Math.hypot(Math.sin(an) / rx, Math.cos(an) / rz); }, mid = (T) => (y) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const A = T[i], C = T[i + 1], t = Math.max(0, Math.min(1, (y - A[0]) / (C[0] - A[0]))); return A[3] + (C[3] - A[3]) * t * t * (3 - 2 * t); };
export function makeStaff(name, o) {
  let folds = null, cloth = null;
  const B = o.bulk, DROP = [[0.80, 0.176, 0.140, 0.002], [0.90, 0.174, 0.140, 0.002], [0.99, 0.160, 0.126, 0.004], [1.05, 0.156, 0.120 + o.belly * 0.3, 0.006 + o.belly * 0.4], [1.16, 0.166, 0.128 + o.belly, 0.006 + o.belly * 0.9], [1.30, 0.176, 0.132, 0.000], [1.40, 0.160, 0.120, -0.008], [1.475, 0.108, 0.088, -0.016]].map(([y, a, b, c]) => [y, a * B, b * B, c]);
  return {
    name,
    sculpt(rig) {
      const { J } = rig, p = [], H = J.head;
      torso(p, rig, { bulk: 0.95 * B, ease: 0, top: P.SUIT, bottom: P.SUIT, waist: 1.0, belly: 1.0 + o.belly * 9 }); const trunk = p.slice(); arms(p, rig, { bulk: 1.02 * B, ease: 0.016, mat: P.SUIT }); legs(p, rig, { bulk: 1.02 * B, ease: 0.024, mat: P.SUIT, end: 0.86, endR: 0.05 });
      const cut = ell(DROP), czD = mid(DROP), yB = J.sp1.y - 0.045; cloth = drape({ y0: 0.800, y1: 1.452, cz: czD, r: cut, body: trunk, seed: o.belly ? 11 : 5, na: 120, cell: 0.0085, slack: (y) => y > 1.2 ? 1 + 0.06 * ss(1.42, 1.32, y) : 1.13, loose: (y) => 1 + 0.10 * ss(1.43, 1.28, y), stiff: 0.16, bend: 0.13, g: 0.35, rub: 0.95, blur: 2, work: { twist: o.belly ? -0.30 : 0.33, rest: 1, bend: 0.04, slump: 0.022 },
        pin: (y, a, rb, R) => y > 1.438 ? R : Math.abs(y - yB) < 0.014 ? rb + 0.004 : y < 0.806 ? R : Math.abs(Math.sin(a)) > 0.95 && y > 1.36 ? R : undefined });
      p.push(custom([-0.26, 0.78, -0.24, 0.26, 1.52, 0.26], (x, y, z) => { // the jacket, cinched at the belt
        const c = czD(y), an = Math.atan2(x, z - c), t = ss(1.425, 1.450, y), R = t < 1 ? cloth(y, an) * (1 - t) + cut(y, an) * t : cut(y, an);
        return Math.max((Math.hypot(x, z - c) - R) * 0.78, (0.835 + noise3(x * 5, 1, z * 5) * 0.012 - y) * 0.9, y - 1.495);
      }, { k: 0.020, mat: P.SUIT, bones: ['hips', 'sp1', 'sp2', 'chest'] }));
      strap(p, [[off(J.neck, 0.018, -0.05, 0.1), V(0, 0, -1)], [off(J.chest, 0.018, 0.08, 0.1), V(0, 0, -1)], [off(J.sp1, 0.018, 0.0, 0.1), V(0, 0, -1)], [off(J.hips, 0.018, -0.09, 0.1), V(0, 0, -1)]], 0.027, 0.004, { mat: P.SUIT, bones: ['chest', 'sp2', 'sp1', 'hips'], tag: 'flap' });
      // collar, and the hood lying on the back in two folds
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, b = (i + 1) / 14 * Math.PI * 2, R = (q) => [Math.sin(q) * 0.083, Math.cos(q) * 0.076 - 0.014, Math.max(0, Math.cos(q)) * -0.030], [x, z, y] = R(a), [x2, z2, y2] = R(b); if (Math.cos((a + b) / 2) > 0.93) continue; p.push(roundCone(off(J.neck, x, y - 0.006, z), off(J.neck, x2, y2 - 0.006, z2), 0.0155, 0.0155, { k: 0.016, mat: P.SUIT, bones: ['neck', 'chest'] })); }
      p.push(ellipsoid(off(J.neck, 0, -0.055, -0.100), 0.108, 0.070, 0.046, basisEuler(18, 0, 0), { k: 0.022, mat: P.SUIT, bones: ['chest', 'neck'] })); p.push(ellipsoid(off(J.neck, 0, -0.012, -0.096), 0.096, 0.030, 0.036, basisEuler(10, 0, 0), { k: 0.008, mat: P.SUIT, bones: ['neck', 'chest'] })); p.push(ellipsoid(off(J.neck, 0, 0.012, -0.072), 0.070, 0.020, 0.030, null, { op: 'sub', k: 0.014 }));
      for (const [, m] of SIDES) p.push(roundCone(off(J.neck, m * 0.085, -0.035, -0.045), off(J.neck, m * 0.070, -0.060, 0.050), 0.022, 0.012, { k: 0.016, mat: P.SUIT, bones: ['neck', 'chest'] }));
      liveHead(p, rig, P, o);
      if (!o.mouth) {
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
      }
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
    follow: o.mouth ? (x, y, z, rig) => y > rig.J.neck.y + 0.02 ? ['jaw', jawWeight(x - rig.J.head.x, y - rig.J.head.y, z - rig.J.head.z)] : ['jaw'] : undefined,
    paint(p, mw, ex, rig) {
      const { J } = rig, H = J.head; if (Math.hypot(p.x, p.y - H.y - 0.164) < 0.0168 && p.z > H.z + 0.1350) ex[0] = 1;
      const low = Math.max(0, 1 - p.y / 0.95); ex[1] = Math.min(1, 0.18 + low * low * 0.9 + Math.max(0, noise3(p.x * 6, p.y * 4, p.z * 6)) * 0.35); if (o.mouth) { ex[0] = 0; mouthPaint(p, mw, ex, H, o); } else if (p.y > H.y - 0.06 && mw[P.TAPE] > 0.4) ex[3] = 1;
    },
    displace(p, rig) {
      const suit = p.m[P.SUIT]; if (suit < 0.05) return p.m[P.SKIN] > 0.5 ? noise3(p.x * 40, p.y * 50, p.z * 40) * 0.0004 : 0;
      folds ||= limbFolds(rig, { k: 1.25, stack: 0.30 }); const { J } = rig, an = Math.atan2(p.x, p.z), ax = Math.abs(p.x), fade = Math.min(1, Math.abs(p.y - J.neck.y - 0.03) / 0.03); let d = foldAt(folds, p) * 0.85 + noise3(p.x * 7 + 3, p.y * 4, p.z * 7) * 0.005;
      if (ax < 0.26 && p.y > 0.83 && p.y < 1.45) d = d * ss(0.19, 0.24, ax) + noise3(p.x * 26, p.y * 18, p.z * 26) * 0.0007;
      return fade * suit * d;
    },
    parts(rig, lod) { if (lod) return lodPart(lod); const nk = rig.J.neck.y; return stdParts(rig, { neckY: nk - 0.050, neckR: 0.100, body: 0.0062, head: o.mouth ? 0.0019 : 0.0021, hand: 0.0040, wrist: 0.90, headBox: [-0.15, nk - 0.070, -0.19, 0.15, rig.J.head.y + 0.25, 0.17] }); },
  };
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const VEE = (y) => Math.max(0, y - 1.436) * 0.50;
// collar: a band round the neck and a leaf folded down over it, open at the throat
function collar(p, c, o, opt) {
  const { rx, rz, top, pt, gap, th = 0.0022, fall = 0.42, back = 0.030 } = o; p.push(custom([c.x - rx - 0.06, c.y - 0.09, c.z - rz - 0.06, c.x + rx + 0.06, c.y + top + 0.01, c.z + rz + 0.07], (x, y, z) => {
    const X = x - c.x, Z = z - c.z, h0 = y - c.y, f = Math.atan2(Math.abs(X), Z), fr = Math.max(0, Math.cos(f)), h = h0 + fr * fr * 0.018 - Math.max(0, -Math.cos(f)) * 0.010, r = Math.hypot(X, Z), R = 1 / Math.hypot(Math.sin(f) / rx, Math.cos(f) / rz);
    const op = (q) => (gap + q - f) * R, fl = fall * (0.16 + 0.84 * ss(-0.95, 0.1, Math.cos(f))), stand = Math.max(Math.abs(r - R + h * 0.12 - Math.min(0, h) * 0.7) - th, h - top, -0.030 - h, op(ss(0, top, h) * 0.10)), low = -(back - top) - pt * Math.exp(-(((f - gap - 0.42) / 0.36) ** 2)), u = top - h, leaf = Math.max((o.solid ? r - R - 0.0045 - u * fl - th : Math.abs(r - R - 0.0045 - u * fl) - th) * 0.9, h - top, (low - h) * 0.8, op(0.10 + u * 5.2 * 0.6));
    const fold = Math.hypot(r - R - 0.0022, h - top) - 0.0040; return Math.min(stand, leaf, Math.max(fold, op(0.12)));
  }, opt));
}
// People of the company above: shirt and trousers, some with a storeman's long coat over them.
// slots: 0 skin, 1 upper cloth, 2 shoes and belt, 3 trousers, 4 hair, 5 coat, 6 buttons, 7 eyes and teeth
export function makeCivil(name, o) {
  const lk = { ...o, mouth: true, neckK: 0.0012, dressed: true }; let folds = null; const B = o.bulk, f = o.female ? 1 : 0, bust = (x, y, z) => f * 0.021 * Math.exp(-(((Math.abs(x) - 0.066) / 0.050) ** 2) - ((y - 1.268) / 0.055) ** 2) * ss(0, 0.06, z);
  const DROP = [[0.90, 0.164 + f * 0.006, 0.122, 0.0], [0.98, 0.156, 0.116, 0.002], [1.05, 0.150 - f * 0.014, 0.113 - f * 0.006, 0.005], [1.16, 0.155 - f * 0.014, 0.116 - f * 0.005, 0.006], [1.27, 0.163 - f * 0.010, 0.120 - f * 0.004, 0.003], [1.38, 0.152 - f * 0.010, 0.110, -0.006], [1.42, 0.144 - f * 0.010, 0.103, -0.014], [1.455, 0.116, 0.088, -0.023]].map(([y, a, b, c]) => [y, a * B, b * B, c]); { const r = (f ? 0.0520 : 0.0605 * (o.wide ?? 1)) + 0.004; DROP.push([1.508, r, r, -0.024]); }
  const COAT = [[0.50, 0.212, 0.190, 0.002], [0.70, 0.198, 0.170, 0.002], [0.90, 0.188, 0.150, 0.003], [1.02, 0.172 - f * 0.010, 0.136 - f * 0.003, 0.004], [1.16, 0.176 - f * 0.012, 0.137 - f * 0.003, 0.006], [1.30, 0.186 - f * 0.010, 0.140 - f * 0.002, 0.002], [1.40, 0.172 - f * 0.010, 0.126, -0.006], [1.475, 0.108, 0.086, -0.014]].map(([y, a, b, c]) => [y, a * B, b * B, c]);
  const open = (y) => 0.010 + Math.max(0, 1.0 - y) * 0.11 + Math.max(0, y - 1.20) * 0.24;
  const shell = (T, y0, top) => (x, y, z) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const A = T[i], C = T[i + 1], t = Math.max(0, Math.min(1, (y - A[0]) / (C[0] - A[0]))), s = t * t * (3 - 2 * t), rx = A[1] + (C[1] - A[1]) * s, rz = A[2] + (C[2] - A[2]) * s, cz = A[3] + (C[3] - A[3]) * s; return Math.max((Math.hypot(x / rx, (z - cz) / rz) - 1) * Math.min(rx, rz) - bust(x, y, z), (y0 - y) * 0.9, y - top); };
  let cloth = null, hang = null; const sh0 = shell(DROP, 0.935, 1.512), czS = mid(DROP), sh = (x, y, z) => { if (!cloth || y > 1.450) return sh0(x, y, z); const c = czS(y), an = Math.atan2(x, z - c), d = (Math.hypot(x, z - c) - cloth(y, an)) * 0.78, t = ss(1.425, 1.450, y); return Math.max(t > 0 ? d + (sh0(x, y, z) - d) * t : d, (0.954 - y) * 0.9); }, co0 = shell(COAT, 0.52, 1.488), czC = mid(COAT), co = (x, y, z) => { if (!hang || y > 1.440) return co0(x, y, z); const c = czC(y), an = Math.atan2(x, z - c), d = (Math.hypot(x, z - c) - hang(y, an)) * 0.78 - bust(x, y, z) * 0.5, t = ss(1.415, 1.440, y); return Math.max(t > 0 ? d + (co0(x, y, z) - d) * t : d, (0.52 - y) * 0.9); }, all = ['hips', 'sp1', 'sp2', 'chest'];
  return {
    name,
    sculpt(rig) {
      const { J } = rig, p = [], cu = o.coat ? P.HAT : P.SUIT; torso(p, rig, { bulk: (o.coat ? 0.93 : 0.90) * B, ease: 0, top: cu, bottom: P.TAPE, waist: 0.95, belly: 0.92 }); const body = p.slice(); arms(p, rig, { bulk: (0.96 - f * 0.09) * B, ease: o.coat ? 0.011 : 0.003, mat: cu, fmat: o.coat ? cu : P.SKIN }); legs(p, rig, { bulk: 0.98 * B, ease: 0.016, mat: P.TAPE, end: 0.99, endR: 0.047 });
      if (o.coat) { const cut = ell(COAT), under = [...body, ...p.slice(body.length).filter((q) => q.bones?.some((b) => /thigh|shin/.test(b))), custom([-0.28, 0.80, -0.26, 0.28, 1.53, 0.28], (x, y, z) => sh0(x, y, z) - 0.006, { k: 0.001, mat: 1, bones: all })]; hang = drape({ y0: 0.515, y1: 1.444, cz: czC, r: cut, body: under, seed: 8 + f * 5, cell: 0.0105, na: 120, slack: (y) => 1 + 0.035 * ss(1.41, 1.30, y), loose: (y) => 1 + 0.06 * ss(1.42, 1.28, y) + Math.max(0, 1.1 - y) * 0.10, stiff: 0.16, bend: 0.10, g: 1.2, rub: 0.9, blur: 2, work: { twist: f ? -0.16 : 0.18, rest: 0.8, bend: 0.03, slump: 0.016 },
        pin: (y, a, rb, R) => y > 1.425 ? R : y < 0.52 ? R + 0.006 * Math.sin(a * 7 + f * 2) : Math.abs(Math.sin(a)) > 0.93 && y > 1.315 ? R + 0.006 : undefined }); }
      if (!o.coat) { const cut = ell(DROP); cloth = drape({ y0: 0.925, y1: 1.452, cz: czS, r: cut, body, seed: 3, slack: (y) => y > 1.16 ? 1 + 0.05 * ss(1.42, 1.32, y) : 1.13, loose: (y) => 1 + 0.09 * ss(1.43, 1.28, y), stiff: 0.12, bend: 0.09, g: 0.3, rub: 0.95, blur: 2, work: { twist: 0.33, rest: 1, bend: 0.04, slump: 0.022 },
        pin: (y, a, rb, R) => y > 1.438 ? R : y < 0.9605 ? rb + 0.0015 : Math.abs(Math.sin(a)) > 0.95 && y > 1.36 ? R : undefined }); }
      for (const [s, m] of SIDES) { const A = limb(J['uarm' + s], J['farm' + s], m), Fa = limb(J['farm' + s], J['hand' + s], m); p.push(roundCone(A.at(0.02, -0.004), A.at(0.95, 0, -0.005), (o.coat ? 0.062 : 0.057) * B * (1 - f * 0.20), (o.coat ? 0.052 : 0.048) * B * (1 - f * 0.12), { k: 0.034, mat: cu, bones: ['uarm' + s, 'clav' + s] }));
        if (o.coat) { p.push(roundCone(A.at(0.98), Fa.at(0.84), 0.051 * B, 0.0425 * B, { k: 0.02, mat: cu, bones: ['farm' + s] })); p.push(cyl(Fa.at(0.80), Fa.at(0.915), 0.0430 * B, 0.004, { k: 0.004, mat: cu, bones: ['farm' + s, 'ftw' + s] })); p.push(cyl(Fa.at(0.90), Fa.at(0.945), 0.0330 * B, 0.003, { k: 0.001, mat: P.SUIT, bones: ['farm' + s, 'ftw' + s] })); }
        else { p.push(cyl(A.at(0.93), Fa.at(0.17), 0.0490 * B, 0.006, { k: 0.010, mat: cu, bones: ['farm' + s, 'uarm' + s] })); p.push(cyl(Fa.at(0.02), Fa.at(0.20), 0.0505 * B, 0.004, { k: 0.002, mat: cu, bones: ['farm' + s] })); p.push(cyl(Fa.at(0.07), Fa.at(0.175), 0.0535 * B, 0.004, { k: 0.002, mat: cu, bones: ['farm' + s] })); p.push(roundCone(Fa.at(0.20), Fa.at(0.245), 0.040 * B, 0.039 * B, { op: 'sub', k: 0.002 })); p.push(roundCone(Fa.at(0.05), Fa.at(0.92), 0.0400 * B, 0.0270 * B, { k: 0.001, mat: P.SKIN, bones: ['farm' + s, 'ftw' + s] })); } }
      for (const [s, m] of SIDES) p.push(roundCone(off(J.neck, m * 0.040, 0.006 + f * 0.010, -0.032), off(J.neck, m * 0.122, -0.048 + f * 0.006, -0.022), 0.028, 0.036 * B, { k: 0.030, mat: cu, bones: ['chest', 'neck', 'clav' + s] }));
      if (o.coat) { p.push(custom([-0.28, 0.46, -0.26, 0.28, 1.53, 0.28], co, { k: 0.020, mat: P.HAT, bones: [...all, 'thighL', 'thighR'] })); p.push(custom([-0.16, 0.44, -0.02, 0.16, 1.56, 0.30], (x, y, z) => Math.max(Math.abs(x) - open(y), (y > 1.43 ? -0.012 : 0.035) - z, 0.45 - y), { op: 'sub', k: 0.003 })); }
      p.push(custom([-0.24, 0.84, -0.20, 0.24, 1.52, 0.24], sh, { k: o.coat ? 0.001 : 0.020, mat: P.SUIT, bones: all }));
      p.push(custom([-0.07, 1.42, -0.01, 0.07, 1.56, 0.16], (x, y, z) => Math.max((Math.abs(x) - VEE(y)) * 0.88, -0.008 - z, -(sh(x, y, z) + 0.0070), 1.432 - y), { op: 'sub', k: 0.002 }));   // top buttons undone
      if (o.coat) { // lapels, pockets, and the belt loop across the back: cloth laid on cloth
        const on = (reg, th, e = {}) => p.push(custom([-0.28, 0.60, -0.26, 0.28, 1.53, 0.28], (x, y, z) => Math.max(co(x, y, z) - th, -co(x, y, z) - 0.006, reg(Math.abs(x), y, x, z)), { k: 0.0015, mat: P.HAT, bones: all, ...e })), rc = (u, v, a, b, r) => { const q = Math.abs(u) - a + r, w = Math.abs(v) - b + r; return Math.min(Math.max(q, w), 0) + Math.hypot(Math.max(q, 0), Math.max(w, 0)) - r; };
        on((a, y, x, z) => { const t = (y - 1.16) / 0.24, wd = 0.006 + 0.062 * Math.max(0, t) ** 0.9 * (t > 0.86 ? 1 - (t - 0.86) * 2.4 : 1); return Math.max(open(y) - a, (a - open(y) - wd) * 0.8, 1.16 - y, y - 1.425, 0.02 - z); }, 0.0052);
        on((a, y, x, z) => z < 0.01 ? 0.05 : rc((a - 0.112) - (y - 0.86) * 0.05, y - 0.855, 0.056, 0.074, 0.010), 0.0038, { bones: ['hips', 'thighL', 'thighR'] }); on((a, y, x, z) => z < 0.01 ? 0.05 : rc((a - 0.112) - 0.004, y - 0.932, 0.058, 0.009, 0.004), 0.0062, { bones: ['hips'] }); on((a, y, x, z) => z < 0.02 || x < 0 ? 0.05 : rc(a - 0.092, y - 1.252, 0.038, 0.046, 0.006), 0.0034); p.push(roundCone(off(J.chest, 0.082, 0.02, 0.1420 + f * 0.012), off(J.chest, 0.084, 0.055, 0.1400 + f * 0.010), 0.0034, 0.0034, { k: 0.0008, mat: P.GEAR, bones: ['chest'] }));
        on((a, y, x, z) => z > -0.03 ? 0.05 : rc(x, y - 1.045, 0.105, 0.019, 0.006), 0.0050);
      } else { belt(p, off(J.sp1, 0, -0.085, 0), 0.003, 0.0165, 0.004, { k: 0.0015, mat: P.RUBBER, bones: ['hips', 'sp1'] }, 40); strap(p, [[off(J.chest, 0.055, 0.045, 0.13), V(0, 0, -1)], [off(J.chest, 0.100, 0.045, 0.12), V(-0.2, 0, -1)]], 0.046, 0.0016, { mat: P.SUIT, bones: ['chest'], k: 0.0015 }); }
      for (const [s, m] of SIDES) { const t = limb(J['thigh' + s], J['shin' + s], m); p.push(roundCone(t.at(0.94, 0, 0.018), limb(J['shin' + s], J['foot' + s], m).at(0.10, 0, 0.012), 0.050 * B, 0.050 * B, { k: 0.03, mat: P.TAPE, bones: ['thigh' + s, 'shin' + s] })); }
      liveHead(p, rig, P, lk);
      p.push(roundCone(off(J.neck, 0, 0.022, -0.012), off(J.neck, 0, -0.070, 0.030), 0.0400 * (f ? 0.9 : 1.05), 0.0400, { k: 0.010, mat: P.SKIN, bones: ['neck', 'chest'] })); const nr = f ? 0.0520 : 0.0605 * (o.wide ?? 1), N = off(J.neck, 0, 0.002 + f * 0.010, -0.008); collar(p, N, { rx: nr, rz: nr * 1.02, top: 0.026, pt: 0.030, gap: 0.26 + (o.coat ? 0.10 : 0), solid: true }, { k: 0.0012, mat: P.SUIT, bones: ['neck', 'chest'] });
      if (o.coat) collar(p, off(N, 0, -0.006, 0), { rx: nr + 0.0165, rz: nr + 0.0165, top: 0.022, pt: 0.026, gap: 0.78, th: 0.0030, fall: 0.55, back: 0.046, solid: true }, { k: 0.0020, mat: P.HAT, bones: ['neck', 'chest'] });
      hands(p, rig, { mat: P.SKIN, size: f ? 0.90 : 1.0 }); boots(p, rig, { mat: P.RUBBER, sole: P.RUBBER, w: f ? 0.92 : 1.0 }); return p;
    },
    follow: (x, y, z, rig) => y > rig.J.neck.y - 0.02 ? ['jaw', jawWeight(x - rig.J.head.x, y - rig.J.head.y, z - rig.J.head.z)] : ['jaw'],
    paint(p, mw, ex, rig) { const H = rig.J.head; ex[1] = Math.max(0, 0.4 - p.y * 0.4); mouthPaint(p, mw, ex, H, lk); if (p.z > -0.005 && p.y > 1.43 && p.y < 1.512 && (Math.abs(p.x) < VEE(p.y) + 0.0012 && sh(p.x, p.y, p.z) < -0.0042 || Math.abs(p.x) < Math.min(VEE(p.y), 0.0165))) { mw.fill(0); mw[P.SKIN] = 1; } },
    displace(p, rig) {
      if (f && p.m[P.HAIR] > 0.5 && p.z < rig.J.head.z - 0.106) { const a = Math.atan2(p.x, p.y - rig.J.head.y - 0.102), r = Math.hypot(p.x, p.y - rig.J.head.y - 0.102); return noise3(a * 1.2 + r * 160, r * 90, 2) * 0.0026; } if (p.z > -0.005 && p.y > 1.43 && p.y < 1.525 && Math.abs(p.x) < VEE(p.y) + 0.0012 && p.m[P.SKIN] > 0.5) return 0; const su = p.m[P.SUIT] + p.m[P.TAPE], co = p.m[P.HAT], c = su + co; if (c < 0.05) return p.m[P.SKIN] > 0.5 ? noise3(p.x * 40, p.y * 50, p.z * 40) * 0.0003 : 0; folds ||= limbFolds(rig, { k: 0.9, stack: 0.86 }); const { J } = rig, an = Math.atan2(p.x, p.z), ax = Math.abs(p.x), fade = ss(0.015, 0.075, Math.abs(p.y - J.neck.y) + Math.max(0, ax - 0.09) * 2) * (p.y > J.neck.y + 0.0 ? 0 : 1); let d = foldAt(folds, p) * (co > 0.5 ? 0.60 : 0.66) + noise3(p.x * 8, p.y * 4, p.z * 8) * 0.0026;
      if (!o.coat && p.m[P.SUIT] > 0.5 && p.y < 1.45) d = d * ss(0.165, 0.215, ax) + noise3(p.x * 30, p.y * 22, p.z * 30) * 0.0005; else if (ax < 0.28 && p.y > 0.5) { const w = (q, r) => Math.exp(-(((p.y - q) / r) ** 2)), v = ridge(noise3(Math.sin(an) * 2.6, p.y * 1.2, Math.cos(an) * 2.6 + 7)), pull = ridge(noise3((ax - 0.15) * 8 - (1.42 - p.y) * 9, (ax - 0.15) * 9 + (1.42 - p.y) * 6, p.z * 6 + Math.sign(p.x) * 5)); if (co > 0.5) d = d * ss(0.18, 0.235, ax) * (p.y > 0.9 ? 1 : 0) + noise3(p.x * 26, p.y * 18, p.z * 26) * 0.0006; d += p.m[P.SUIT] * (ridge(noise3(p.x * 4 + p.y * 3, p.y * 15, p.z * 4)) * 0.0050 * w(1.0, 0.06) + v * 0.0034 * w(1.12, 0.12) + pull * 0.0036 * w(1.30, 0.12)); }
      if (p.m[P.TAPE] > 0.5) { const q = (y, r) => Math.exp(-(((p.y - y) / r) ** 2)); d += ridge(noise3(p.x * 6, p.y * 19 + Math.sin(an) * 1.5, p.z * 6)) * (0.0060 * q(0.50, 0.06) + 0.0085 * q(0.13, 0.06) + 0.0040 * q(0.84, 0.05)); }
      return fade * c * d;
    },
    parts(rig, lod) { if (lod) return lodPart(lod); const n = rig.J.neck.y; return stdParts(rig, { neckY: n - 0.050, neckR: 0.098, body: 0.0052, head: 0.00185, hand: 0.0034, wrist: 0.72, headBox: [-0.125, n - 0.070, -0.19, 0.125, rig.J.head.y + 0.25, 0.135] }); },
  };
}
// inside of the mouth, teeth, tongue
function mouthPaint(p, mw, ex, H, o) { const x = p.x - H.x, y = p.y - H.y, z = p.z - H.z; if (Math.abs(x) < 0.027 && y > 0.002 && y < 0.034 && z > 0.035 && faceOf(o.face || o)(x, y, z) < -0.0034) ex[2] = 1; if (mw[P.EYE] > 0.4 && y < 0.05) { ex[3] = 1; ex[2] = 0; } }
const JF = { age: 0.12, wide: 0.97, hair: 0.0110, open: 1.12, lips: 1.10, chin: 0.9, cheek: 1.0, nose: { len: 0.96, wide: 1.06 }, recede: 0.0, hairline: 0.160 }, MF = { age: 0.95, wide: 1.06, jaw: 1.06, hair: 0.0030, open: 0.84, lips: 0.72, chin: 1.3, cheek: 1.1, brow: 1.4, nose: { len: 1.10, wide: 1.10, hump: 1 }, recede: 1.0, hairline: 0.170 };
export const JONAH0 = makeCivil('jonah0', { bulk: 0.97, ...JF });
export const MARCUS0 = makeStaff('marcus0', { bulk: 1.07, belly: 0.026, patch: true, ...MF, mouth: true });
export const MAN = makeCivil('man', { bulk: 1.02, age: 0.55, wide: 1.02, jaw: 1.03, hair: 0.0085, open: 0.9, lips: 0.9, brow: 1.15, nose: { len: 1.04, wide: 1.0 }, recede: 0.55, hairline: 0.163, coat: true });
export const WOMAN = makeCivil('woman', { bulk: 0.90, age: 0.08, wide: 0.99, hair: 0.0120, open: 1.18, lips: 1.12, mouthW: 0.97, cheek: 0.95, chin: 0.9, nose: { len: 0.96, up: 0.4 }, hairline: 0.149, coat: true, female: true });
export const JONAH = makeStaff('jonah', { bulk: 0.97, belly: 0.0, ...JF, hair: 0.0045, face: JF, bag: true });
export const MARCUS = makeStaff('marcus', { bulk: 1.07, belly: 0.026, ...MF, face: MF, patch: true });
void mix;
