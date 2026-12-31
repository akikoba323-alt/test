// 警備部隊: containment trooper. Dark fatigues, plate carrier with magazines, high-cut helmet with
// a visor mount and ear protection, single-canister gas mask, knee pads, thigh holster.
import { V, mix, off, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, torus, basisEuler, cyl, dome, strap, belt, hands, boots, torso, arms, legs, limbFolds, foldAt, stdParts, lodPart, noise3 } from './forms.js';

export const S = { LENS: 0, CLOTH: 1, BOOT: 2, GLOVE: 3, PLATE: 4, HELMET: 5, GEAR: 6, PATCH: 7 };
let folds = null;

export const SOLDIER = {
  name: 'soldier',
  sculpt(rig) {
    const { J } = rig, p = [], H = J.head;
    torso(p, rig, { ease: 0.012, bulk: 1.06, top: S.CLOTH });
    arms(p, rig, { ease: 0.0095, bulk: 1.08, mat: S.CLOTH, cuff: 0.7 });
    legs(p, rig, { ease: 0.0135, bulk: 1.04, mat: S.CLOTH, end: 0.8, endR: 0.046 });
    // neck gaiter
    p.push(roundCone(off(J.neck, 0, -0.03, -0.004), off(H, 0, 0.03, -0.01), 0.072, 0.066, { k: 0.03, mat: S.CLOTH, bones: ['neck', 'head', 'chest'] }));
    p.push(ellipsoid(off(H, 0, 0.09, -0.015), 0.08, 0.1, 0.1, null, { k: 0.02, mat: S.CLOTH, bones: ['head'] }));
    // plate carrier
    p.push(roundBox(off(J.chest, 0, 0.022, 0.115), 0.128, 0.155, 0.02, 0.018, basisEuler(-5, 0, 0), { k: 0.012, mat: S.PLATE, bones: ['chest', 'sp2'] }));
    p.push(roundBox(off(J.chest, 0, 0.026, -0.128), 0.13, 0.16, 0.022, 0.018, basisEuler(4, 0, 0), { k: 0.012, mat: S.PLATE, bones: ['chest', 'sp2'] }));
    for (const [s, m] of SIDES) {
      p.push(roundBox(off(J.chest, m * 0.158, -0.06, -0.004), 0.016, 0.062, 0.1, 0.012, basisEuler(0, m * 4, m * -3), { k: 0.014, mat: S.PLATE, bones: ['chest', 'sp2'] }));
      strap(p, [[off(J.chest, m * 0.085, 0.13, 0.14), V(0, -0.1, -1), 0.1], [off(J.chest, m * 0.1, 0.2, 0.05), V(0, -1, -0.6), 0.06], [off(J.chest, m * 0.1, 0.212, -0.03), V(0, -1, 0.2), 0.06], [off(J.chest, m * 0.085, 0.14, -0.13), V(0, -0.1, 1)]], 0.029, 0.009, { mat: S.PLATE, bones: ['chest', 'clavL', 'clavR'] });
    }
    // three magazine pouches with flaps, admin panel, radio, hydration carrier
    for (const x of [-0.082, 0, 0.082]) {
      p.push(roundBox(off(J.sp2, x, 0.058, 0.163), 0.035, 0.066, 0.018, 0.007, basisEuler(-3, x * 60, 0), { k: 0.002, mat: S.PLATE, bones: ['sp2', 'chest'] }));
      p.push(roundBox(off(J.sp2, x, 0.108, 0.168), 0.036, 0.022, 0.019, 0.006, basisEuler(-3, x * 60, 0), { k: 0.002, mat: S.GEAR, bones: ['sp2', 'chest'] }));
    }
    p.push(roundBox(off(J.chest, 0.045, 0.095, 0.146), 0.052, 0.034, 0.011, 0.005, basisEuler(-8, 0, 0), { k: 0.002, mat: S.PLATE, bones: ['chest'] }));
    p.push(roundBox(off(J.chest, 0.045, 0.1, 0.158), 0.034, 0.014, 0.002, 0.001, basisEuler(-8, 0, 0), { k: 0.001, mat: S.PATCH, bones: ['chest'] }));
    p.push(roundBox(off(J.chest, -0.108, 0.06, 0.148), 0.024, 0.056, 0.019, 0.006, basisEuler(-4, -14, 0), { k: 0.002, mat: S.GEAR, bones: ['chest'] }));
    p.push(roundCone(off(J.chest, -0.115, 0.11, 0.145), off(J.chest, -0.125, 0.29, 0.1), 0.0055, 0.003, { k: 0.002, mat: S.GEAR, bones: ['chest'] }));
    p.push(roundBox(off(J.chest, 0, 0.02, -0.168), 0.085, 0.125, 0.026, 0.02, null, { k: 0.005, mat: S.PLATE, bones: ['chest', 'sp2'] }));
    p.push(roundBox(off(J.chest, 0, 0.1, -0.194), 0.06, 0.018, 0.003, 0.002, null, { k: 0.001, mat: S.PATCH, bones: ['chest'] }));
    belt(p, off(J.sp1, 0, -0.05, 0), 0.004, 0.026, 0.008, { mat: S.PLATE, bones: ['hips', 'sp1'] }, 40);
    for (const [x, z, hx, hy, hz] of [[0.165, 0.03, 0.024, 0.052, 0.045], [0.15, -0.07, 0.03, 0.045, 0.034], [-0.13, -0.085, 0.034, 0.05, 0.03]]) p.push(roundBox(off(J.hips, x, 0.02, z), hx, hy, hz, 0.01, null, { k: 0.002, mat: S.PLATE, bones: ['hips'] }));
    // helmet, side rails, mount, ear cups, chin strap
    p.push(dome(off(H, 0, 0.1, -0.012), 0.121, 0.122, 0.143, 0.018, -0.12, { k: 0.003, mat: S.HELMET, bones: ['head'] }));
    p.push(ellipsoid(off(H, 0, 0.112, -0.05), 0.113, 0.075, 0.102, null, { k: 0.02, mat: S.HELMET, bones: ['head'] }));
    p.push(roundBox(off(H, 0, 0.178, 0.112), 0.022, 0.026, 0.01, 0.004, basisEuler(-32, 0, 0), { k: 0.003, mat: S.GEAR, bones: ['head'] }));
    p.push(roundBox(off(H, 0, 0.196, 0.128), 0.016, 0.01, 0.016, 0.004, basisEuler(-10, 0, 0), { k: 0.002, mat: S.GEAR, bones: ['head'] }));
    for (const [, m] of SIDES) {
      p.push(roundBox(off(H, m * 0.12, 0.128, -0.005), 0.005, 0.01, 0.062, 0.003, basisEuler(6, m * 4, 0), { k: 0.002, mat: S.GEAR, bones: ['head'] }));
      p.push(cyl(off(H, m * 0.078, 0.062, -0.012), off(H, m * 0.118, 0.062, -0.012), 0.039, 0.012, { k: 0.003, mat: S.GEAR, bones: ['head'] }));
      strap(p, [[off(H, m * 0.085, 0.05, 0.03), V(-m, 0, 0), 0.04], [off(H, m * 0.06, -0.008, 0.05), V(-m, 0.4, -0.3), 0.04], [off(H, 0, -0.03, 0.07), V(0, 1, -0.4), 0.04]], 0.008, 0.003, { mat: S.GEAR, bones: ['head', 'jaw'] });
    }
    // gas mask: moulded face, twin round lenses, canister on the left cheek
    p.push(ellipsoid(off(H, 0, 0.05, 0.036), 0.073, 0.088, 0.074, null, { k: 0.008, mat: S.BOOT, bones: ['head'] }));
    for (const [, m] of SIDES) {
      p.push(cyl(off(H, m * 0.031, 0.079, 0.082), off(H, m * 0.036, 0.078, 0.11), 0.028, 0.004, { k: 0.004, mat: S.BOOT, bones: ['head'] }));
      p.push(ellipsoid(off(H, m * 0.036, 0.078, 0.105), 0.0235, 0.0235, 0.01, basisEuler(2, m * 12, 0), { k: 0.0008, mat: S.LENS, bones: ['head'] }));
    }
    p.push(ellipsoid(off(H, 0, 0.012, 0.096), 0.033, 0.034, 0.032, null, { k: 0.014, mat: S.BOOT, bones: ['head'] }));
    p.push(cyl(off(H, 0, 0.01, 0.112), off(H, 0, 0.007, 0.134), 0.02, 0.004, { k: 0.002, mat: S.GEAR, bones: ['head'] }));
    p.push(cyl(off(H, 0.045, 0.0, 0.085), off(H, 0.108, -0.028, 0.118), 0.04, 0.006, { k: 0.003, mat: S.GEAR, bones: ['head'] }));
    // pads, holster, sleeves
    for (const [s, m] of SIDES) {
      const T = limb(J['thigh' + s], J['shin' + s], m), A = limb(J['uarm' + s], J['farm' + s], m), F = limb(J['farm' + s], J['hand' + s], m), Sh = limb(J['shin' + s], J['foot' + s], m);
      p.push(ellipsoid(off(J['shin' + s], 0, -0.005, 0.052), 0.05, 0.072, 0.028, null, { k: 0.004, mat: S.GEAR, bones: ['shin' + s] }));
      p.push(torus(off(J['shin' + s], 0, 0.028, 0.0), 0.062, 0.0065, null, { k: 0.002, mat: S.GEAR, bones: ['shin' + s, 'thigh' + s] }));
      p.push(torus(off(J['shin' + s], 0, -0.045, -0.002), 0.06, 0.0065, null, { k: 0.002, mat: S.GEAR, bones: ['shin' + s] }));
      p.push(roundBox(A.at(0.34, 0.062, 0), 0.0045, 0.036, 0.032, 0.003, A.basis, { k: 0.002, mat: S.PATCH, bones: ['uarm' + s] }));
      p.push(cyl(F.at(0.8), F.at(0.98), 0.0385, 0.004, { k: 0.003, mat: S.GLOVE, bones: ['ftw' + s, 'hand' + s] }));
      p.push(torus(Sh.at(0.6), 0.055, 0.007, Sh.basis, { k: 0.005, mat: S.CLOTH, bones: ['shin' + s] }));
      if (s === 'R') {
        p.push(roundBox(T.at(0.38, 0.098, 0.012), 0.019, 0.085, 0.036, 0.01, T.basis, { k: 0.003, mat: S.PLATE, bones: ['thighR'] }));
        p.push(roundBox(T.at(0.14, 0.104, -0.002), 0.012, 0.042, 0.017, 0.006, T.basis, { k: 0.002, mat: S.GEAR, bones: ['thighR'] }));
        p.push(torus(T.at(0.3), 0.098, 0.006, T.basis, { k: 0.002, mat: S.PLATE, bones: ['thighR'] }));
        p.push(torus(T.at(0.5), 0.089, 0.006, T.basis, { k: 0.002, mat: S.PLATE, bones: ['thighR'] }));
      }
    }
    hands(p, rig, { mat: S.GLOVE, size: 1.1 });
    boots(p, rig, { mat: S.BOOT, sole: S.BOOT, shaft: 0.42, shaftR: 0.056, w: 1.06 });
    return p;
  },
  paint(p, mw, ex, rig) {
    const low = Math.max(0, 1 - p.y / 0.8);
    ex[1] = Math.min(1, 0.15 + low * 0.6 + Math.max(0, noise3(p.x * 6, p.y * 4, p.z * 6)) * 0.3);
  },
  displace(p, rig) {
    const c = p.m[S.CLOTH];
    if (c < 0.05 || p.y > rig.J.neck.y + 0.045) return 0;
    const seam = Math.min(1, (rig.J.neck.y + 0.045 - p.y) / 0.03);
    folds ||= limbFolds(rig, { k: 1.2, stack: 0.6 });
    return seam * c * (foldAt(folds, p) + noise3(p.x * 8, p.y * 5, p.z * 8) * 0.003);
  },
  parts(rig, lod) {
    if (lod) return lodPart(lod);
    return stdParts(rig, { neckY: rig.J.neck.y + 0.045, body: 0.0074, head: 0.0044, hand: 0.0046, wrist: 0.86 });
  },
};
