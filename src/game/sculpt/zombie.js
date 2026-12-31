// 感染者: an ordinary person who died of it. Gaunt body, slack open jaw with teeth, clouded sunken
// eyes, a bite in the neck and shoulder, torn blood-soaked shirt. Outfit colours vary per instance.
import { V, mix, off, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, basisEuler, cyl, strap, hands, boots, torso, arms, legs, limbFolds, foldAt, stdParts, lodPart, noise3 } from './forms.js';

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
    // neck: strained tendons
    p.push(roundCone(off(J.neck, 0, -0.03, -0.012), F(0, 0.03, -0.02), 0.05, 0.045, { k: 0.03, mat: sk, bones: ['neck', 'head', 'chest'] }));
    p.push(roundCone(off(J.neck, 0, -0.02, 0.026), F(0, -0.012, 0.028), 0.018, 0.017, { k: 0.016, mat: sk, bones: ['neck'] }));
    for (const [, m] of SIDES) p.push(roundCone(F(m * 0.055, 0.035, -0.022), off(J.neck, m * 0.018, -0.03, 0.045), 0.0095, 0.0085, { k: 0.013, mat: sk, bones: ['neck', 'head'] }));
    // skull
    p.push(ellipsoid(F(0, 0.112, -0.018), 0.0735, 0.087, 0.094, null, { k: 0.02, mat: sk, bones: hb }));
    p.push(ellipsoid(F(0, 0.128, 0.03), 0.062, 0.05, 0.052, null, { k: 0.03, mat: sk, bones: hb }));
    p.push(ellipsoid(F(0, 0.07, 0.04), 0.054, 0.05, 0.048, null, { k: 0.025, mat: sk, bones: hb }));
    p.push(roundCone(F(-0.036, 0.103, 0.072), F(0.036, 0.103, 0.072), 0.0112, 0.0112, { k: 0.018, mat: sk, bones: hb }));
    for (const [, m] of SIDES) {
      p.push(roundCone(F(m * 0.03, 0.062, 0.071), F(m * 0.064, 0.07, 0.022), 0.0125, 0.0085, { k: 0.014, mat: sk, bones: hb })); // cheekbone
      p.push(sphere(F(m * 0.0315, 0.084, 0.088), 0.0205, { op: 'sub', k: 0.013 }));                                                 // orbit
      p.push(sphere(F(m * 0.0315, 0.0835, 0.0668), 0.0134, { k: 0.0012, mat: Z.EYE, bones: hb, tag: 'eye' }));
      p.push(ellipsoid(F(m * 0.0315, 0.0958, 0.0668), 0.0158, 0.0042, 0.0118, basisEuler(14, 0, m * -9), { k: 0.003, mat: sk, bones: hb }));
      p.push(ellipsoid(F(m * 0.0315, 0.0712, 0.067), 0.0148, 0.0034, 0.0112, basisEuler(-10, 0, 0), { k: 0.003, mat: sk, bones: hb }));
      p.push(ellipsoid(F(m * 0.0505, 0.036, 0.046), 0.011, 0.018, 0.02, null, { op: 'sub', k: 0.02 }));                           // hollow cheek
      p.push(ellipsoid(F(m * 0.0735, 0.077, -0.012), 0.0075, 0.03, 0.018, basisEuler(8, m * 22, 0), { k: 0.008, mat: sk, bones: hb }));
      p.push(ellipsoid(F(m * 0.079, 0.079, -0.006), 0.005, 0.017, 0.009, basisEuler(8, m * 22, 0), { op: 'sub', k: 0.005 }));
      p.push(ellipsoid(F(m * 0.066, 0.118, 0.028), 0.011, 0.024, 0.024, null, { op: 'sub', k: 0.02 }));                             // temple
    }
    // nose, broken and thin
    p.push(roundCone(F(0.001, 0.093, 0.0765), F(-0.002, 0.057, 0.0985), 0.0062, 0.0088, { k: 0.01, mat: sk, bones: hb }));
    for (const [, m] of SIDES) { p.push(sphere(F(m * 0.0098 - 0.001, 0.051, 0.0885), 0.0074, { k: 0.007, mat: sk, bones: hb })); p.push(sphere(F(m * 0.0066, 0.0455, 0.093), 0.0036, { op: 'sub', k: 0.002 })); }
    // upper lip pulled back over the teeth
    p.push(ellipsoid(F(0, 0.031, 0.068), 0.034, 0.02, 0.026, null, { k: 0.018, mat: sk, bones: hb }));
    // lower jaw, hanging open
    p.push(ellipsoid(F(0, -0.021, 0.05), 0.037, 0.0165, 0.037, basisEuler(12, 0, 0), { k: 0.012, mat: sk, bones: jb }));
    p.push(ellipsoid(F(0, -0.028, 0.076), 0.017, 0.0145, 0.0135, null, { k: 0.016, mat: sk, bones: jb }));
    for (const [, m] of SIDES) p.push(roundCone(F(m * 0.031, -0.02, 0.05), F(m * 0.056, 0.034, 0.004), 0.0125, 0.0135, { k: 0.016, mat: sk, bones: ['jaw', 'head'] }));
    for (const [, m] of SIDES) p.push(roundCone(F(m * 0.034, -0.004, 0.058), F(m * 0.043, 0.03, 0.05), 0.0045, 0.005, { k: 0.01, mat: sk, bones: ['jaw', 'head'] })); // stretched cheek skin
    for (const [, m] of SIDES) p.push(ellipsoid(F(m * 0.0435, 0.012, 0.03), 0.0085, 0.034, 0.03, basisEuler(14, m * 10, 0), { k: 0.014, mat: sk, bones: ['jaw', 'head'] }));
    p.push(ellipsoid(F(0, 0.004, 0.063), 0.0265, 0.0165, 0.034, null, { op: 'sub', k: 0.005 }));                                    // open mouth
    p.push(ellipsoid(F(0, -0.004, 0.045), 0.019, 0.007, 0.026, basisEuler(-10, 0, 0), { k: 0.003, mat: Z.FLESH, bones: jb }));       // tongue
    for (let i = -4; i <= 4; i++) {
      const a = i / 4 * 1.02, x = Math.sin(a) * 0.0268, z = 0.052 + Math.cos(a) * 0.033;
      const bB = basisEuler(0, a * 57.3, 0);
      if (i !== 3) p.push(roundBox(F(x, 0.0155, z), 0.0031, 0.0052, 0.0022, 0.0012, bB, { k: 0.0008, mat: Z.TEETH, bones: hb }));
      if (i !== -2) p.push(roundBox(F(x * 0.92, -0.0085, z - 0.003), 0.0028, 0.0048, 0.0021, 0.0011, bB, { k: 0.0008, mat: Z.TEETH, bones: jb }));
    }
    // matted hair: a cap with clumps
    p.push(ellipsoid(F(0, 0.126, -0.024), 0.078, 0.085, 0.093, null, { k: 0.006, mat: Z.HAIR, bones: hb }));
    for (let i = 0; i < 46; i++) {
      const u = (i * 0.61803) % 1, w = (i * 0.7548) % 1, az = u * Math.PI * 2, el = 0.12 + w * 1.25;
      const d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      if (d.z > 0.62 && d.y < 0.75) continue;
      const r0 = F(d.x * 0.076, 0.121 + d.y * 0.083, -0.028 + d.z * 0.09);
      const dn = V(d.x * 0.35, -0.75 + d.y * 0.5, d.z * 0.35 - 0.12).normalize();
      p.push(roundCone(r0, r0.clone().addScaledVector(dn, 0.022 + w * 0.026).addScaledVector(d, 0.004), 0.0095, 0.0024, { k: 0.004, mat: Z.HAIR, bones: hb }));
    }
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
    const mx = p.x / 0.029, my = (p.y - H.y - 0.004) / 0.0185, mz = (p.z - H.z - 0.06) / 0.034;
    if (mx * mx + my * my + mz * mz < 1.12 && mw[Z.TEETH] < 0.3) { mw.fill(0); mw[Z.FLESH] = 1; }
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
    if (p.m[Z.FLESH] > 0.4 && p.y < J.head.y - 0.03) d -= 0.006 + Math.abs(noise3(p.x * 70, p.y * 70, p.z * 70)) * 0.006;
    if (p.m[Z.HAIR] > 0.4) d += noise3(p.x * 60, p.y * 16, p.z * 60) * 0.0028;
    return d;
  },
  parts(rig, lod) {
    if (lod) return lodPart(lod);
    return stdParts(rig, { neckY: rig.J.neck.y + 0.028, body: 0.0074, head: 0.0031, hand: 0.004, wrist: 0.72 });
  },
};
