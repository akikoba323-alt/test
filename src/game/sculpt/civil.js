// People upstairs: office clothes, bare heads. One sculptor with a sheet of traits per person.
import { V, mix, off, SIDES, limb, sphere, ellipsoid, roundCone, roundBox, torus, basisEuler, cyl, custom, strap, belt, hands, boots, torso, arms, legs, limbFolds, foldAt, noise3 } from './forms.js';

export const C = { SKIN: 0, SHIRT: 1, PANTS: 2, SHOE: 3, HAIR: 4, EXTRA: 5, METAL: 6, EYE: 7 };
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

// locks laid along the growth direction from the crown whorl
function hair(p, rig, o) {
  const H = rig.J.head, F = (x, y, z) => off(H, x, y, z), hb = ['head'], c0 = F(0, 0.114, -0.020), R = V(0.0765, 0.0905, 0.0965), K = { k: 0.0045, mat: C.HAIR, bones: hb }, st = o.hair;
  const on = (d, h = 0) => { const n = d.clone().normalize(); return V(c0.x + n.x * (R.x + h), c0.y + n.y * (R.y + h), c0.z + n.z * (R.z + h)); };
  const line = (d) => { // hairline: how far forward / down hair is allowed
    const f = d.z, u = d.y; if (f > 0) { const lim = st === 'thin' ? 0.80 : 0.50; const side = Math.abs(d.x); return u > lim - side * 0.55 - (side > 0.72 ? 0.32 : 0); } return u > -0.58 - f * 0.25; };
  p.push(custom([c0.x - 0.1, c0.y - 0.09, c0.z - 0.115, c0.x + 0.1, c0.y + 0.11, c0.z + 0.115], (x, y, z) => {
    const dx = (x - c0.x) / R.x, dy = (y - c0.y) / R.y, dz = (z - c0.z) / R.z, l = Math.hypot(dx, dy, dz) || 1e-6, d = V(dx / l, dy / l, dz / l), s = (l - 1 - (st === 'thin' ? 0.012 : 0.05)) * 0.085;
    const f = d.z > 0 ? (st === 'thin' ? 0.80 : 0.50) - Math.abs(d.x) * 0.55 - (Math.abs(d.x) > 0.72 ? 0.32 : 0) : -0.58 - d.z * 0.25; const e = (f - d.y) * 0.08; return Math.max(s, e);
  }, K));
  const N = { short: 230, thin: 150, tied: 170, grey: 230 }[st] ?? 200, ga = 2.39996;
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N, el = Math.PI / 2 - u * 2.15, az = i * ga + noise3(i * 1.7, 2, 3) * 0.5, d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    if (!line(d) || (st === 'thin' && d.y > 0.66)) continue;
    const j = noise3(i * 3.1, 5.5, 1.2), j2 = noise3(i * 2.3, 9.5, 4.2);
    // direction of growth, tangent to the skull
    const w = V(0.10, 0.93, -0.36).normalize(); let t; if (st === 'tied') t = V(-d.x * 0.7, -0.15 - Math.max(0, d.y) * 0.1, -1); else t = d.clone().sub(w).normalize().add(V(d.z > 0.1 && d.y > 0.4 ? 0.55 : 0, -0.22, d.y > 0.55 ? 0.35 : 0)); t.addScaledVector(d, -t.dot(d)).normalize(); t.addScaledVector(V(d.y * 0 + d.z, 0, -d.x), j * 0.35).normalize();
    const top = Math.max(0, d.y), len = st === 'tied' ? 0.045 : (0.018 + top * 0.026) * (1 + j2 * 0.4), lift = st === 'tied' ? 0.004 : 0.004 + top * 0.0055 + Math.max(0, j) * 0.004, r = st === 'tied' ? 0.0078 : 0.0062 + top * 0.0022;
    const a = on(d, lift * 0.55), e = a.clone().addScaledVector(t, len), de = e.clone().sub(c0); de.set(de.x / R.x, de.y / R.y, de.z / R.z).normalize(); const b = on(de, lift * (st === 'tied' ? 0.6 : 0.95 + j2 * 0.5));
    const m = mix(a, b, 0.5).addScaledVector(d, 0.0022); p.push(roundCone(a, m, r * 0.72, r, K)); p.push(roundCone(m, b, r, r * 0.25, K));
  }
  if (st === 'tied') {
    const k0 = F(0, 0.085, -0.122); p.push(sphere(k0, 0.0165, K)); p.push(torus(F(0, 0.083, -0.133), 0.013, 0.0045, basisEuler(70, 0, 0), { k: 0.001, mat: C.EXTRA, bones: hb }));
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, x = Math.cos(a) * 0.010, z = Math.sin(a) * 0.008; p.push(roundCone(off(k0, x * 0.7, -0.004, -0.014 + z), off(k0, x * 1.7, -0.062, -0.024 + z * 1.4), 0.0088, 0.0092, { k: 0.003, mat: C.HAIR, bones: ['head', 'neck'] })); p.push(roundCone(off(k0, x * 1.7, -0.062, -0.024 + z * 1.4), off(k0, x * 0.8 + 0.004, -0.128 - (i % 3) * 0.008, -0.012 + z), 0.0092, 0.0028, { k: 0.003, mat: C.HAIR, bones: ['neck', 'head'] })); }
    for (const [, m] of SIDES) { p.push(roundCone(F(m * 0.062, 0.125, 0.045), F(m * 0.0755, 0.07, 0.032), 0.0062, 0.0045, K)); p.push(roundCone(F(m * 0.0755, 0.07, 0.032), F(m * 0.071, 0.022, 0.035), 0.0045, 0.0014, K)); }
    for (let i = 0; i < 12; i++) { const x = -0.044 + i * 0.008; p.push(roundCone(F(x * 0.8 + 0.008, 0.162 - Math.abs(x) * 0.2, 0.055), F(x * 1.12, 0.113 - Math.abs(x) * 0.12 + (i % 2) * 0.004, 0.0815 - Math.abs(x) * 0.35), 0.0078, 0.0030, K)); }
  }
}

export function civil(o) {
  return {
    name: o.name,
    sculpt(rig) {
      const { J } = rig, p = [], b = o.bulk ?? 1;
      torso(p, rig, { bulk: b, ease: 0.011, top: C.SHIRT, bottom: C.PANTS, waist: o.waist ?? 1, belly: o.belly ?? 1 });
      arms(p, rig, { bulk: b * 0.98, ease: o.long ? 0.012 : 0.0025, mat: C.SHIRT, fmat: o.long ? C.SHIRT : C.SKIN, cuff: 1 });
      legs(p, rig, { bulk: b, ease: 0.0165, mat: C.PANTS, end: 0.97, endR: 0.052 });
      for (const [s, m] of SIDES) {
        const A = limb(J['uarm' + s], J['farm' + s], m), Fa = limb(J['farm' + s], J['hand' + s], m);
        if (!o.long) { p.push(roundCone(A.at(0.08), A.at(0.96), 0.053 * b, 0.049 * b, { k: 0.02, mat: C.SHIRT, bones: ['uarm' + s] })); p.push(cyl(A.at(0.92), Fa.at(0.10), 0.0515 * b, 0.006, { k: 0.006, mat: C.SHIRT, bones: ['uarm' + s, 'farm' + s] })); p.push(torus(Fa.at(0.085), 0.0445 * b, 0.0078, Fa.basis, { k: 0.004, mat: C.SHIRT, bones: ['farm' + s] })); p.push(torus(Fa.at(0.13), 0.0425 * b, 0.0062, Fa.basis, { k: 0.004, mat: C.SHIRT, bones: ['farm' + s] })); }
        else { p.push(cyl(Fa.at(0.86), Fa.at(1.02), 0.036, 0.004, { k: 0.004, mat: C.SHIRT, bones: ['ftw' + s, 'hand' + s] })); if (o.cuffs) p.push(cyl(Fa.at(0.95), Fa.at(1.07), 0.032, 0.003, { k: 0.002, mat: C.METAL, bones: ['ftw' + s, 'hand' + s] })); }
        if (s === 'L' && o.watch) { p.push(torus(Fa.at(0.9), 0.0275, 0.004, Fa.basis, { k: 0.001, mat: C.SHOE, bones: ['ftwL', 'handL'] })); p.push(cyl(Fa.at(0.9, 0.024, 0), Fa.at(0.9, 0.036, 0), 0.017, 0.003, { k: 0.001, mat: C.METAL, bones: ['ftwL', 'handL'] })); }
        const T = limb(J['shin' + s], J['foot' + s], m); p.push(torus(T.at(0.965), 0.0535, 0.006, T.basis, { k: 0.008, mat: C.PANTS, bones: ['shin' + s] }));
        // crease and pocket edge
        p.push(roundCone(off(J['thigh' + s], m * 0.05, 0.05, 0.075), off(J['thigh' + s], m * 0.095, -0.03, 0.035), 0.0035, 0.0035, { k: 0.004, mat: C.PANTS, bones: ['hips'] }));
      }
      p.push(ellipsoid(off(J.hips, 0, -0.10, 0.0), 0.07, 0.05, 0.08, null, { k: 0.05, mat: C.PANTS, bones: ['hips', 'thighL', 'thighR'] }));
      p.push(cyl(off(J.sp1, 0, -0.045, 0), off(J.sp1, 0, -0.012, 0), 0.128 * (o.waist ?? 1) * b, 0.01, { k: 0.03, mat: C.PANTS, bones: ['hips', 'sp1'] }));
      belt(p, off(J.sp1, 0, -0.028, 0), 0, 0.0165, 0.0036, { mat: C.SHOE, bones: ['hips', 'sp1'], k: 0.001 }, 40);
      p.push(roundBox(off(J.sp1, 0, -0.028, 0.128 * (o.belly ?? 1) * b), 0.019, 0.0155, 0.004, 0.003, null, { k: 0.001, mat: C.METAL, bones: ['hips', 'sp1'] }));
      // neck
      p.push(roundCone(off(J.neck, 0, -0.03, -0.012), off(J.head, 0, 0.03, -0.018), 0.0535 * (o.neck ?? 1), 0.049 * (o.neck ?? 1), { k: 0.03, mat: C.SKIN, bones: ['neck', 'head', 'chest'] }));
      p.push(roundCone(off(J.neck, 0, -0.012, 0.022), off(J.head, 0, -0.016, 0.03), 0.022, 0.021, { k: 0.02, mat: C.SKIN, bones: ['neck'] }));
      for (const [, m] of SIDES) p.push(roundCone(off(J.head, m * 0.052, 0.03, -0.022), off(J.neck, m * 0.02, -0.03, 0.043), 0.0105, 0.009, { k: 0.02, mat: C.SKIN, bones: ['neck', 'head'] }));
      const chest = p.slice();
      // shirt front: placket, buttons, pocket, collar
      const down = [[off(J.neck, 0, -0.055, 0.12), V(0, 0, -1)], [off(J.chest, 0, 0.08, 0.12), V(0, 0, -1)], [off(J.sp1, 0, 0.0, 0.12), V(0, 0, -1)]];
      if (!o.vest) { strap(p, down, 0.0155, 0.0022, { mat: C.SHIRT, bones: ['chest', 'sp2', 'sp1'] }); }
      for (const [, m] of SIDES) {
        const col = o.jacket ? C.METAL : C.SHIRT;
        strap(p, [[off(J.neck, 0, 0.012, -0.09), V(0, -0.15, 1), 0.05], [off(J.neck, m * 0.05, 0.006, -0.055), V(-m, -0.1, 0.6), 0.05], [off(J.neck, m * 0.068, -0.004, -0.005), V(-m, -0.2, 0), 0.05], [off(J.neck, m * 0.054, -0.026, 0.048), V(-m * 0.6, -0.2, -0.8), 0.05], [off(J.neck, m * 0.013, -0.05, 0.078), V(0, -0.1, -1), 0.05]], 0.0205, 0.0036, { mat: col, bones: ['neck', 'chest'] });
        p.push(roundBox(off(J.neck, m * 0.034, -0.060, 0.082), 0.0205, 0.030, 0.0032, 0.0022, basisEuler(20, m * 22, m * -28), { k: 0.004, mat: col, bones: ['chest', 'neck'] }));
      }
      if (o.vest || o.jacket || o.cardigan) { // second layer over the trunk with a V front
        const deep = o.jacket ? 0.17 : o.vest ? 0.12 : 0.22, W = o.jacket ? 0.36 : 0.42, thick = o.jacket ? 0.013 : 0.008, base = chest.filter((q) => q.mat === C.SHIRT), y0 = J.neck.y - 0.055, hem = o.jacket ? J.hips.y - 0.10 : J.sp1.y - 0.055, sl = o.jacket || o.cardigan;
        const body = base.filter((q) => !/farm|hand|ftw/.test((q.bones || []).join()) || sl);
        p.push(custom([-0.7, hem - 0.01, -0.25, 0.7, J.neck.y + 0.01, 0.25], (x, y, z) => {
          let d = 1e3; for (const q of body) { const e = q.d(x, y, z); if (e < d) d = e; } d -= thick; const open = z > 0 ? Math.max(0.004, (y - (y0 - deep)) * W) - Math.abs(x) : -1; d = Math.max(d, open * 0.8, hem - y, y - (J.neck.y - 0.012) - Math.max(0, 0.055 - Math.abs(x)) * -0.2);
          if (!sl) d = Math.max(d, Math.abs(x) - 0.158); return Math.max(d, 0.09 - Math.hypot(0) * 0 - (Math.abs(x) > 0.14 && y < J.farmL.y - 0.2 ? 0 : 0.09));
        }, { k: 0.003, mat: C.EXTRA, bones: ['chest', 'sp2', 'sp1', 'hips', 'clavL', 'clavR', ...(sl ? ['uarmL', 'uarmR', 'farmL', 'farmR', 'ftwL', 'ftwR'] : [])] }));
        if (o.jacket) for (const [, m] of SIDES) strap(p, [[off(J.neck, m * 0.062, -0.018, 0.02), V(-m * 0.5, -0.6, -0.4), 0.05], [off(J.neck, m * 0.062, -0.075, 0.11), V(0, 0, -1), 0.12], [off(J.chest, m * 0.02, 0.0, 0.14), V(0, 0, -1), 0.12]], 0.021, 0.0035, { mat: C.EXTRA, bones: ['chest'] });
        for (let i = 0; i < (o.jacket ? 2 : 4); i++) p.push(cyl(off(J.chest, 0.008, (o.jacket ? -0.03 : -0.05) - i * 0.075, 0.118 * b * (o.belly ?? 1) + 0.016), off(J.chest, 0.008, (o.jacket ? -0.03 : -0.05) - i * 0.075, 0.124 * b * (o.belly ?? 1) + 0.016), 0.0075, 0.002, { k: 0.001, mat: C.SHOE, bones: ['chest', 'sp2', 'sp1'] }));
      }
      if (o.tie) { p.push(roundBox(off(J.neck, 0, -0.058, 0.099), 0.0145, 0.0155, 0.008, 0.006, basisEuler(18, 0, 0), { k: 0.002, mat: C.SHOE, bones: ['chest', 'neck'] })); strap(p, [[off(J.neck, 0, -0.075, 0.14), V(0, 0, -1), 0.1], [off(J.chest, 0, 0.05, 0.16), V(0, 0, -1), 0.1]], 0.021, 0.003, { mat: C.SHOE, bones: ['chest'] }); }
      if (o.lanyard) {
        for (const [, m] of SIDES) strap(p, [[off(J.neck, m * 0.074, -0.012, -0.02), V(-m * 0.6, -0.7, 0), 0.05], [off(J.chest, m * 0.066, 0.14, 0.12), V(0, 0, -1), 0.12], [off(J.chest, m * 0.012, 0.012, 0.15), V(0, 0, -1), 0.12]], 0.0052, 0.0014, { mat: C.EXTRA, bones: ['chest', 'neck'] });
        p.push(roundBox(off(J.chest, 0, -0.045, 0.1165 * b + 0.018), 0.029, 0.044, 0.0022, 0.002, basisEuler(-4, 0, 3), { k: 0.0008, mat: C.EYE, bones: ['chest', 'sp2'], tag: 'card' }));
        p.push(roundBox(off(J.chest, 0, 0.006, 0.1165 * b + 0.018), 0.0055, 0.0105, 0.003, 0.0015, null, { k: 0.001, mat: C.METAL, bones: ['chest'] }));
      }
      face(p, rig, o); hair(p, rig, o);
      if (o.glasses) for (const [, m] of SIDES) { p.push(torus(off(J.head, m * 0.0325, 0.080, 0.0905), 0.0195, 0.0014, basisEuler(86, m * 8, 0), { k: 0.0003, mat: C.SHOE, bones: ['head'] })); p.push(roundCone(off(J.head, m * 0.052, 0.085, 0.0865), off(J.head, m * 0.0785, 0.088, -0.004), 0.0013, 0.0013, { k: 0.0003, mat: C.SHOE, bones: ['head'] })); if (m > 0) p.push(roundCone(off(J.head, -0.013, 0.084, 0.0925), off(J.head, 0.013, 0.084, 0.0925), 0.0013, 0.0013, { k: 0.0003, mat: C.SHOE, bones: ['head'] })); }
      hands(p, rig, { mat: C.SKIN, size: o.hand ?? 0.95 }); boots(p, rig, { mat: C.SHOE, sole: C.SHOE, w: 0.98 });
      return p;
    },
    // ex: 0 = flush (lips, ears, knuckles), 1 = grime, 2 = blood, 3 = stubble
    paint(p, mw, ex, rig) {
      const H = rig.J.head, x = p.x - H.x, y = p.y - H.y, z = p.z - H.z, n = noise3(p.x * 40, p.y * 40, p.z * 40);
      const lip = Math.max(0, 1 - Math.hypot(x / 0.0225, (y - 0.0105) / 0.0088, (z - 0.083) / 0.016)); ex[0] = Math.min(1, lip * 2.6);
      ex[0] = Math.max(ex[0], 0.30 * Math.max(0, 1 - Math.hypot((Math.abs(x) - 0.038) / 0.022, (y - 0.052) / 0.02, (z - 0.065) / 0.03)), 0.42 * Math.max(0, 1 - Math.hypot(x / 0.016, (y - 0.054) / 0.013, (z - 0.094) / 0.018)), Math.abs(x) > 0.071 && y > 0.04 && y < 0.115 ? 0.34 : 0);
      if (y < -0.3 || Math.abs(p.x) > 0.35) ex[0] = Math.max(0, n) * 0.35;
      const jaw = y < 0.045 && y > -0.055 && z > -0.01 ? 1 : 0; ex[3] = o.beard ? Math.max(0, Math.min(1, jaw * o.beard * (0.55 + n * 0.5) * Math.min(1, (0.05 - y) / 0.02) * (lip > 0.05 ? 0.15 : 1) * Math.min(1, (z + 0.01) / 0.02))) : 0;
      ex[1] = 0.05;
    },
    displace(p, rig) {
      const c = p.m[C.SHIRT] + p.m[C.PANTS] * 0.8 + p.m[C.EXTRA] * (o.jacket ? 0.55 : 0.75); let d = 0; folds ||= limbFolds(rig, { k: 0.95, stack: 0.9 });
      if (c > 0.05 && p.y < rig.J.neck.y - 0.03) d += c * (foldAt(folds, p) + noise3(p.x * 8, p.y * 4, p.z * 8) * 0.003) * Math.min(1, (rig.J.neck.y - 0.03 - p.y) / 0.05);
      if (p.m[C.HAIR] > 0.5 && p.y > rig.J.head.y - 0.03) d += (noise3(p.x * 130, p.y * 30, p.z * 60) * 0.5 + noise3(p.x * 60, p.y * 24, p.z * 130) * 0.5) * 0.0016;
      return d;
    },
    parts(rig) {
      const { J, M } = rig, cut = J.neck.y + 0.034, hs = SIDES.map(([s, m]) => { const w = mix(J['farm' + s], J['hand' + s], o.long ? 1.02 : 0.24), d = J['hand' + s].clone().sub(J['farm' + s]).normalize(), c = V(0, -0.02, 0).applyMatrix4(M['hand' + s]), R = o.long ? 0.2 : 0.30; return { s, c, R, fn: (x, y, z) => Math.max(-((x - w.x) * d.x + (y - w.y) * d.y + (z - w.z) * d.z), Math.hypot(x - c.x, y - c.y, z - c.z) - R) }; });
      const head = (x, y, z) => cut - y;
      return [
        { name: 'body', cell: 0.0068, bounds: [-0.72, -0.02, -0.42, 0.72, cut + 0.03, 0.36], region: (x, y, z) => -Math.min(head(x, y, z) + 0.012, hs[0].fn(x, y, z) + 0.009, hs[1].fn(x, y, z) + 0.009) },
        { name: 'head', cell: 0.00215, bounds: [-0.115, cut - 0.02, -0.185, 0.115, J.head.y + 0.235, 0.125], region: head },
        ...hs.map((h) => ({ name: 'hand' + h.s, cell: 0.0040, bounds: [h.c.x - h.R, h.c.y - h.R, h.c.z - h.R, h.c.x + h.R, h.c.y + h.R, h.c.z + h.R], region: h.fn })),
      ];
    },
  };
}
export const NAGI = civil({ name: 'nagi', hair: 'short', lanyard: 1, watch: 1, beard: 0.25, waist: 0.97 });
export const ROU = civil({ name: 'rou', hair: 'grey', vest: 1, lanyard: 1, beard: 0.95, bulk: 1.05, waist: 1.07, belly: 1.12, fat: 0.003, eye: 0.0036, brow: 0.0033, neck: 1.08, hand: 1.02 });
export const MINA = civil({ name: 'mina', hair: 'tied', long: 1, cardigan: 1, bulk: 0.87, waist: 0.9, neck: 0.88, hand: 0.86, eye: 0.0050, brow: 0.0019 });
export const BOSS = civil({ name: 'boss', hair: 'thin', long: 1, cuffs: 1, jacket: 1, tie: 1, glasses: 1, bulk: 1.06, waist: 1.12, belly: 1.22, fat: 0.005, beard: 0.35, eye: 0.0036, neck: 1.1, hand: 1.0 });
