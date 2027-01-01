// 感染者: an ordinary person who died of it. Gaunt body, slack open jaw with teeth, clouded sunken
// eyes, a bite in the neck and shoulder, torn blood-soaked shirt. Outfit colours vary per instance.
import { V, mix, off, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, basisEuler, cyl, strap, hands, boots, torso, arms, legs, limbFolds, foldAt, stdParts, lodPart, noise3 } from './forms.js';
import { deadHead } from './deadhead.js';

export const Z = { SKIN: 0, SHIRT: 1, PANTS: 2, SHOE: 3, HAIR: 4, FLESH: 5, TEETH: 6, EYE: 7 };
let folds = null;
const wound = (p, J) => {
  // bite: left side of the neck into the shoulder; second one on the right forearm
  const a = Math.hypot(p.x - 0.075, p.y - (J.neck.y + 0.0), p.z - 0.02) / 0.062;
  const b = Math.hypot(p.x - (J.farmR.x + J.handR.x) / 2, p.y - (J.farmR.y + J.handR.y) / 2, p.z - 0.05) / 0.05;
  const n = noise3(p.x * 45, p.y * 45, p.z * 45) * 0.28 + noise3(p.x * 18, p.y * 18, p.z * 18) * 0.25;
  return Math.max(0, 1 - Math.min(a, b) + n);
};
const holes = (p, J) => {
  // where the shirt is ripped open: left shoulder, right flank, ragged hem
  const a = 1 - Math.hypot(p.x - 0.15, p.y - J.uarmL.y - 0.0, p.z - 0.02) / 0.13;
  const b = 1 - Math.hypot((p.x + 0.15) * 0.9, (p.y - J.sp2.y) * 0.8, p.z - 0.06) / 0.1;
  const n = noise3(p.x * 16, p.y * 12, p.z * 16) * 0.42 + noise3(p.x * 40, p.y * 30, p.z * 40) * 0.18;
  return Math.max(a, b) + n;
};

export const ZOMBIE = {
  name: 'zombie',
  sculpt(rig) {
    const { J } = rig, p = [], H = J.head, sk = Z.SKIN, hb = ['head'], jb = ['jaw'];
    const F = (x, y, z) => off(H, x, y, z);
    torso(p, rig, { bulk: 0.93, ease: 0.006, top: Z.SHIRT, bottom: Z.PANTS, waist: 0.92, belly: 0.88 });
    arms(p, rig, { bulk: 0.86, ease: 0.002, mat: Z.SHIRT, fmat: Z.SKIN });
    legs(p, rig, { bulk: 0.92, ease: 0.017, mat: Z.PANTS, end: 0.98, endR: 0.042 });
    // rolled sleeve ends, belt line, collar
    for (const [s, m] of SIDES) {
      const Fa = limb(J['farm' + s], J['hand' + s], m);
      p.push(cyl(Fa.at(0.02), Fa.at(s === 'L' ? 0.34 : 0.16), 0.043, 0.004, { k: 0.008, mat: Z.SHIRT, bones: ['farm' + s] }));
      // wrist bones and tendons
      p.push(sphere(Fa.at(0.95, 0.018, 0.004), 0.0125, { k: 0.012, mat: sk, bones: ['hand' + s, 'ftw' + s] }));
    }
    p.push(cyl(off(J.hips, 0, 0.055, 0.0), off(J.hips, 0, 0.09, 0.0), 0.118, 0.008, { k: 0.03, mat: Z.PANTS, bones: ['hips', 'sp1'] }));
    for (const [, m] of SIDES) strap(p, [[off(J.neck, 0, 0.0, -0.09), V(0, -0.3, 1), 0.06], [off(J.neck, m * 0.062, -0.012, -0.02), V(-m, -0.4, 0), 0.05], [off(J.neck, m * 0.05, -0.035, 0.045), V(-m * 0.5, -0.4, -0.7), 0.05], [off(J.neck, m * 0.03, -0.07, 0.085), V(0, -0.2, -1), 0.05]], 0.015, 0.0035, { mat: Z.SHIRT, bones: ['neck', 'chest'] });
    deadHead(p, rig, Z);
    hands(p, rig, { mat: sk, size: 0.9 });
    boots(p, rig, { mat: Z.SHOE, sole: Z.SHOE, w: 0.95 });
    return p;
  },
  // ex: 0 = eye, 1 = grime, 2 = blood, 3 = wound depth
  paint(p, mw, ex, rig) {
    const { J } = rig, H = J.head;
    const w = wound(p, J);
    if (mw[Z.SHIRT] > 0 && holes(p, J) > 0.34) { mw[Z.SKIN] += mw[Z.SHIRT]; mw[Z.SHIRT] = 0; }
    // inside of the mouth
    const mx = p.x / 0.0262, my = (p.y - H.y - 0.0015) / 0.0182, mz = (p.z - H.z - 0.062) / 0.033;
    if (mx * mx + my * my + mz * mz < 1.02 && mw[Z.TEETH] < 0.3) { mw.fill(0); mw[Z.FLESH] = 1; }
    if (w > 0.45 && mw[Z.TEETH] < 0.2 && mw[Z.EYE] < 0.2) { const k = Math.min(1, (w - 0.45) * 4); for (let i = 0; i < 8; i++) mw[i] *= 1 - k; mw[Z.FLESH] += k; ex[3] = k; }
    const n = noise3(p.x * 9, p.y * 6, p.z * 9), n2 = noise3(p.x * 28, p.y * 14, p.z * 28);
    // blood: from the mouth down the chin and chest, around the wounds, on the hands
    const front = Math.max(0, p.nz) , down = p.y < H.y + 0.03 && p.y > J.sp1.y ? 1 : 0;
    let b = down * Math.max(0, 1 - Math.abs(p.x) / (0.05 + (H.y - p.y) * 0.32)) * (0.35 + front) * (1.15 - (H.y - p.y) * 1.3) + n * 0.45 + n2 * 0.2;
    b = Math.max(b, w * 1.3 + n2 * 0.3);
    for (const s of ['L', 'R']) b = Math.max(b, 0.95 - Math.hypot(p.x - J['f2a' + s].x, p.y - J['f2a' + s].y, p.z - J['f2a' + s].z) / 0.16 + n2 * 0.4);
    b = Math.max(b, 0.75 - Math.hypot(p.x, p.y - H.y + 0.01, p.z - H.z - 0.075) / 0.06 + n2 * 0.4);
    ex[2] = Math.max(0, Math.min(1, b));
    ex[0] = mw[Z.EYE] > 0.5 ? 1 : 0;
    ex[1] = Math.max(0, Math.min(1, 0.35 + n * 0.5 + Math.max(0, 0.6 - p.y) * 0.7));
  },
  displace(p, rig) {
    const { J } = rig, c = p.m[Z.SHIRT] + p.m[Z.PANTS] * 0.9;
    folds ||= limbFolds(rig, { k: 1.25, stack: 0.82 });
    let d = 0;
    if (c > 0.05) d += c * (foldAt(folds, p) + noise3(p.x * 9, p.y * 4, p.z * 9) * 0.0045 + 0.0035) * Math.min(1, Math.abs(p.y - J.neck.y - 0.028) / 0.025);
    if (p.m[Z.SKIN] > 0.5 && p.y < J.neck.y && p.y > J.sp1.y && Math.abs(p.x) < 0.2) d += Math.max(0, Math.sin((p.y + Math.abs(p.x) * 0.5) * 210)) * 0.0022 - 0.001; // ribs through the holes
    if (p.m[Z.SKIN] > 0.5 && p.y > J.neck.y + 0.03) d += noise3(p.x * 38, p.y * 52, p.z * 38) * 0.0009;   // skin settling unevenly on the bone
    if (p.m[Z.FLESH] > 0.4 && p.y < J.head.y - 0.03) d -= 0.006 + Math.abs(noise3(p.x * 70, p.y * 70, p.z * 70)) * 0.006;
    if (p.m[Z.HAIR] > 0.4) d += noise3(p.x * 70, p.y * 22, p.z * 70) * 0.0016;
    return d;
  },
  parts(rig, lod) {
    if (lod) return lodPart(lod);
    return stdParts(rig, { neckY: rig.J.neck.y + 0.028, body: 0.0074, head: 0.0019, hand: 0.004, wrist: 0.72, headBox: [-0.115, rig.J.neck.y + 0.008, -0.16, 0.115, rig.J.head.y + 0.225, 0.13] });
  },
};
