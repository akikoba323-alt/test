// 職員: the player. Soiled white protective suit with hood, hard hat with a lamp, full-face
// respirator, powered air unit on the lower back, webbing harness with a chest light and a radio.
import { V, mix, off, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, torus, basisEuler, basisFromY, cyl, dome, strap, belt, hose, hands, boots, torso, arms, legs, limbFolds, foldAt, stdParts, lodPart, noise3 } from './forms.js';
import * as THREE from 'three';

// material slots
export const W = { GLASS: 0, SUIT: 1, RUBBER: 2, GLOVE: 3, WEB: 4, HAT: 5, GEAR: 6, TAPE: 7 };
let folds = null;

export const WORKER = {
  name: 'worker',
  sculpt(rig) {
    const { J, M } = rig, p = [], H = J.head;
    torso(p, rig, { ease: 0.022, top: W.SUIT, waist: 1.08, belly: 1.05 });
    arms(p, rig, { ease: 0.0155, mat: W.SUIT, cuff: 0.8 });
    legs(p, rig, { ease: 0.019, mat: W.SUIT, end: 0.72, endR: 0.05 });
    // crotch gusset and seat hang lower than the body
    p.push(ellipsoid(off(J.hips, 0, -0.11, 0.0), 0.075, 0.05, 0.085, null, { k: 0.06, mat: W.SUIT, bones: ['hips', 'thighL', 'thighR'] }));
    // hood: skull, nape and a drape that runs into the shoulders
    p.push(ellipsoid(off(H, 0, 0.082, -0.018), 0.099, 0.118, 0.115, null, { k: 0.03, mat: W.SUIT, bones: ['head'] }));
    p.push(roundCone(off(J.neck, 0, -0.045, -0.008), off(H, 0, 0.04, -0.018), 0.092, 0.084, { k: 0.05, mat: W.SUIT, bones: ['neck', 'head', 'chest'] }));
    p.push(ellipsoid(off(J.neck, 0, -0.03, 0.045), 0.075, 0.06, 0.05, null, { k: 0.04, mat: W.SUIT, bones: ['neck', 'chest'] }));
    // zip flap down the front
    strap(p, [[off(J.neck, 0, -0.03, 0.1), V(0, 0, -1)], [off(J.chest, 0, 0.08, 0.1), V(0, 0, -1)], [off(J.sp1, 0, 0.0, 0.1), V(0, 0, -1)], [off(J.hips, 0, -0.06, 0.1), V(0, 0, -1)]], 0.021, 0.0035, { mat: W.SUIT, bones: ['chest', 'sp2', 'sp1', 'hips'], tag: 'zip' });
    // respirator: rubber skirt, wide lens, frame, exhale valve, two filter canisters, head straps
    p.push(ellipsoid(off(H, 0, 0.052, 0.034), 0.079, 0.094, 0.078, null, { k: 0.008, mat: W.RUBBER, bones: ['head'] }));
    p.push(ellipsoid(off(H, 0, 0.083, 0.052), 0.0715, 0.05, 0.068, null, { k: 0.002, mat: W.GLASS, bones: ['head'] }));
    for (const [x, y, x2, y2] of [[-0.05, 0.128, 0.05, 0.128], [0.05, 0.128, 0.072, 0.1], [-0.05, 0.128, -0.072, 0.1], [0.072, 0.1, 0.066, 0.058], [-0.072, 0.1, -0.066, 0.058], [0.066, 0.058, 0.03, 0.037], [-0.066, 0.058, -0.03, 0.037], [-0.03, 0.037, 0.03, 0.037]]) {
      const zz = (xx, yy) => { const a = xx / 0.0745, b = (yy - 0.083) / 0.053; return 0.052 + 0.07 * Math.sqrt(Math.max(0.04, 1 - a * a - b * b)); };
      p.push(roundCone(off(H, x, y, zz(x, y)), off(H, x2, y2, zz(x2, y2)), 0.0058, 0.0058, { k: 0.002, mat: W.GEAR, bones: ['head'] }));
    }
    p.push(ellipsoid(off(H, 0, 0.012, 0.098), 0.034, 0.031, 0.03, null, { k: 0.014, mat: W.RUBBER, bones: ['head'] }));
    p.push(cyl(off(H, 0, 0.008, 0.112), off(H, 0, 0.004, 0.138), 0.021, 0.004, { k: 0.002, mat: W.GEAR, bones: ['head'] }));
    for (const [, m] of SIDES) {
      const a = off(H, m * 0.04, 0.006, 0.09), b = off(H, m * 0.077, -0.012, 0.106), c = off(H, m * 0.108, -0.02, 0.118);
      p.push(roundCone(a, b, 0.018, 0.016, { k: 0.006, mat: W.RUBBER, bones: ['head'] }));
      p.push(cyl(b, c, 0.041, 0.005, { k: 0.002, mat: W.GEAR, bones: ['head'] }));
      p.push(cyl(c, off(H, m * 0.114, -0.021, 0.12), 0.035, 0.002, { k: 0.001, mat: W.TAPE, bones: ['head'] }));
      strap(p, [[off(H, m * 0.075, 0.105, 0.05), V(-m, 0, -0.2)], [off(H, m * 0.09, 0.085, -0.03), V(-m, 0, 0)], [off(H, m * 0.03, 0.06, -0.1), V(-m * 0.3, 0, 1)]], 0.009, 0.003, { mat: W.WEB, bones: ['head'] });
    }
    // hard hat: dome, brim, three ribs, lamp and its cable clip
    p.push(dome(off(H, 0, 0.118, -0.012), 0.124, 0.103, 0.142, 0.012, 0.05, { k: 0.002, mat: W.HAT, bones: ['head'] }));
    p.push(ellipsoid(off(H, 0, 0.133, 0.006), 0.134, 0.0115, 0.165, basisEuler(5, 0, 0), { k: 0.006, mat: W.HAT, bones: ['head'] }));
    for (const x of [-0.034, 0, 0.034]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) { const a = -1.15 + i / 10 * 2.35; pts.push(off(H, x * (1 - 0.1 * Math.abs(a)), 0.118 + Math.cos(a) * 0.1005 * Math.sqrt(1 - (x / 0.124) ** 2), -0.012 + Math.sin(a) * 0.139)); }
      for (let i = 0; i < 10; i++) p.push(roundCone(pts[i], pts[i + 1], 0.0062, 0.0062, { k: 0.008, mat: W.HAT, bones: ['head'] }));
    }
    p.push(roundBox(off(H, 0, 0.168, 0.118), 0.024, 0.017, 0.014, 0.006, basisEuler(-18, 0, 0), { k: 0.003, mat: W.GEAR, bones: ['head'] }));
    // air unit: moulded box with two filter pots and a corrugated hose to the hood
    const U = off(J.sp2, 0, -0.025, -0.172);
    p.push(roundBox(U, 0.118, 0.078, 0.04, 0.022, null, { k: 0.004, mat: W.GEAR, bones: ['sp1', 'sp2'] }));
    p.push(roundBox(off(U, 0, 0.012, -0.034), 0.05, 0.05, 0.012, 0.008, null, { k: 0.004, mat: W.RUBBER, bones: ['sp1', 'sp2'] }));
    for (const [, m] of SIDES) p.push(cyl(off(U, m * 0.077, -0.004, -0.025), off(U, m * 0.077, -0.004, -0.058), 0.036, 0.005, { k: 0.002, mat: W.TAPE, bones: ['sp1', 'sp2'] }));
    hose(p, [off(U, -0.05, 0.07, -0.008), off(U, -0.055, 0.15, -0.022), off(J.chest, -0.035, 0.12, -0.165), off(J.neck, -0.015, 0.01, -0.135), off(H, -0.005, 0.03, -0.125), off(H, 0, 0.055, -0.108)], 0.0185, { mat: W.RUBBER, bones: ['sp2', 'chest', 'neck', 'head'], tag: 'hose' });
    // harness
    belt(p, off(J.sp1, 0, -0.035, 0), 0.004, 0.0225, 0.005, { mat: W.WEB, bones: ['hips', 'sp1'], k: 0.0015 }, 44);
    for (const [, m] of SIDES) {
      strap(p, [
        [off(J.sp1, m * 0.105, 0.0, 0.1), V(-m * 0.5, 0, -1)], [off(J.chest, m * 0.094, 0.0, 0.1), V(-m * 0.3, 0, -1)], [off(J.chest, m * 0.092, 0.12, 0.09), V(0, -0.15, -1), 0.1],
        [off(J.chest, m * 0.104, 0.205, 0.03), V(0, -1, -0.5), 0.07], [off(J.chest, m * 0.106, 0.215, -0.025), V(0, -1, 0.2), 0.07], [off(J.chest, m * 0.1, 0.13, -0.1), V(0, -0.2, 1), 0.1], [off(J.sp2, m * 0.082, 0.03, -0.12), V(0, 0, 1)],
      ], 0.0205, 0.0048, { mat: W.WEB, bones: ['chest', 'sp2', 'sp1', 'clavL', 'clavR'] });
    }
    strap(p, [[off(J.chest, -0.09, 0.075, 0.12), V(0, 0, -1)], [off(J.chest, 0.09, 0.075, 0.12), V(0, 0, -1)]], 0.0135, 0.0045, { mat: W.WEB, bones: ['chest'] });
    p.push(roundBox(off(J.chest, 0, 0.077, 0.142), 0.017, 0.015, 0.006, 0.004, null, { k: 0.001, mat: W.GEAR, bones: ['chest'] }));
    // chest light (character's left strap) and radio (right strap)
    const L0 = off(J.chest, 0.09, 0.098, 0.135);
    p.push(cyl(L0, off(L0, 0.0, 0.006, 0.058), 0.0205, 0.004, { k: 0.002, mat: W.GEAR, bones: ['chest'] }));
    p.push(cyl(off(L0, 0.0, 0.006, 0.054), off(L0, 0, 0.0065, 0.061), 0.0165, 0.001, { k: 0.0005, mat: W.TAPE, bones: ['chest'], tag: 'lens' }));
    p.push(roundBox(off(J.chest, 0.09, 0.07, 0.137), 0.018, 0.034, 0.012, 0.006, null, { k: 0.002, mat: W.GEAR, bones: ['chest'] }));
    p.push(roundBox(off(J.chest, -0.092, 0.072, 0.146), 0.026, 0.047, 0.016, 0.006, basisEuler(0, 0, 4), { k: 0.002, mat: W.GEAR, bones: ['chest'] }));
    p.push(roundCone(off(J.chest, -0.108, 0.115, 0.147), off(J.chest, -0.112, 0.195, 0.143), 0.0062, 0.0045, { k: 0.002, mat: W.RUBBER, bones: ['chest'] }));
    // belt kit: sample pouch, tool roll, carabiners
    p.push(roundBox(off(J.hips, 0.168, 0.0, 0.035), 0.026, 0.062, 0.052, 0.014, basisEuler(0, 8, -5), { k: 0.002, mat: W.WEB, bones: ['hips'] }));
    p.push(roundBox(off(J.hips, 0.172, 0.043, 0.035), 0.029, 0.02, 0.055, 0.008, basisEuler(0, 8, -5), { k: 0.002, mat: W.WEB, bones: ['hips'] }));
    p.push(roundBox(off(J.hips, -0.17, -0.012, 0.012), 0.022, 0.075, 0.034, 0.012, basisEuler(0, -6, 5), { k: 0.002, mat: W.WEB, bones: ['hips'] }));
    p.push(roundCone(off(J.hips, -0.178, 0.075, 0.018), off(J.hips, -0.176, -0.03, 0.012), 0.011, 0.012, { k: 0.002, mat: W.HAT, bones: ['hips'] }));
    // gauntlets taped over the sleeves
    for (const [s, m] of SIDES) {
      const F = limb(J['farm' + s], J['hand' + s], m);
      p.push(roundCone(F.at(0.66), F.at(1.0), 0.051, 0.0405, { k: 0.006, mat: W.GLOVE, bones: ['ftw' + s, 'farm' + s, 'hand' + s] }));
      p.push(torus(F.at(0.655), 0.047, 0.006, F.basis, { k: 0.002, mat: W.GLOVE, bones: ['farm' + s, 'ftw' + s] }));
      p.push(cyl(F.at(0.71), F.at(0.83), 0.0535, 0.002, { k: 0.0012, mat: W.TAPE, bones: ['ftw' + s, 'farm' + s] }));
      const S = limb(J['shin' + s], J['foot' + s], m);
      p.push(torus(S.at(0.46), 0.0665, 0.0075, S.basis, { k: 0.003, mat: W.RUBBER, bones: ['shin' + s] }));
      p.push(cyl(S.at(0.5), S.at(0.58), 0.0755, 0.002, { k: 0.0012, mat: W.TAPE, bones: ['shin' + s] }));
      const A = limb(J['uarm' + s], J['farm' + s], m);
      p.push(cyl(A.at(0.4), A.at(0.55), 0.0665, 0.002, { k: 0.002, mat: W.TAPE, bones: ['uarm' + s] }));
    }
    hands(p, rig, { mat: W.GLOVE, size: 1.13 });
    boots(p, rig, { mat: W.RUBBER, sole: W.RUBBER, shaft: 0.52, shaftR: 0.07, w: 1.12 });
    return p;
  },
  // ex: 0 = emissive (lamps), 1 = grime amount, 2 = blood, 3 = back stencil
  paint(p, mw, ex, rig) {
    const { J } = rig, H = J.head;
    if (Math.abs(p.x) < 0.02 && p.y > H.y + 0.155 && p.y < H.y + 0.182 && p.z > H.z + 0.125) { ex[0] = 0.55; }
    if (p.z > J.chest.z + 0.189 && Math.abs(p.x - 0.09) < 0.018 && Math.abs(p.y - J.chest.y - 0.104) < 0.018) ex[0] = 1;
    const low = Math.max(0, 1 - p.y / 0.95);
    ex[1] = Math.min(1, 0.22 + low * low * 0.9 + Math.max(0, noise3(p.x * 6, p.y * 4, p.z * 6)) * 0.35 + (p.nz < -0.2 && p.y < 1.0 && p.y > 0.75 ? 0.15 : 0));
  },
  displace(p, rig) {
    const suit = p.m[W.SUIT];
    if (suit < 0.05) return 0;
    folds ||= limbFolds(rig, { k: 1.15, stack: 0.36 });
    const hood = p.y > rig.J.neck.y - 0.02 ? (noise3(p.x * 14, p.y * 26, p.z * 14) * 0.0035 + noise3(p.x * 26, p.y * 40, p.z * 26) * 0.0005) : 0;
    const sag = noise3(p.x * 7 + 3, p.y * 4, p.z * 7) * 0.005 + noise3(p.x * 15, p.y * 8, p.z * 15) * 0.0011;
    const seam = Math.min(1, Math.abs(p.y - rig.J.neck.y - 0.03) / 0.03);
    return seam * suit * (foldAt(folds, p) + sag + hood);
  },
  parts(rig, lod) {
    if (lod) return lodPart(lod);
    return stdParts(rig, { neckY: rig.J.neck.y + 0.03, body: 0.0072, head: 0.0042, hand: 0.0042, wrist: 0.86 });
  },
};
