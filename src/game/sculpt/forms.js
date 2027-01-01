// Sculpting vocabulary for the game characters: limb frames, capped cylinders, straps that are
// projected onto the surface underneath them, hands, footwear and cloth folds.
import * as THREE from 'three';
import { sphere, ellipsoid, roundCone, roundBox, torus, basisFromY, basisEuler, custom, evalSDF } from '../../character/sdf.js';
import { noise3 } from '../../core/rng.js';

export { sphere, ellipsoid, roundCone, roundBox, torus, basisFromY, basisEuler, custom, evalSDF, noise3 };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mix = (a, b, t) => a.clone().lerp(b, t);
export const off = (a, x, y, z) => new THREE.Vector3(a.x + x, a.y + y, a.z + z);
export const SIDES = [['L', 1], ['R', -1]];

// local frame along a limb: at(t, out, front) where out is away from the body, front is +Z-ish
export function limb(A, B, m = 1) {
  const ax = B.clone().sub(A), len = ax.length(); ax.divideScalar(len);
  const fr = V(0, 0, 1).addScaledVector(ax, -ax.z).normalize();
  const out = new THREE.Vector3().crossVectors(fr, ax).multiplyScalar(1).normalize();
  if (out.x * m < 0) out.negate();
  return { A, B, ax, fr, out, len, basis: basisFromY(ax.clone(), V(0, 0, 1)), at: (t, o = 0, f = 0) => A.clone().addScaledVector(ax, t * len).addScaledVector(out, o).addScaledVector(fr, f) };
}

// capped cylinder with rounded rim
export function cyl(a, b, r, round, opts) {
  const ax = b.clone().sub(a), L = ax.length(); ax.divideScalar(L);
  const R = r + round;
  const bb = [Math.min(a.x, b.x) - R, Math.min(a.y, b.y) - R, Math.min(a.z, b.z) - R, Math.max(a.x, b.x) + R, Math.max(a.y, b.y) + R, Math.max(a.z, b.z) + R];
  return custom(bb, (x, y, z) => {
    const dx = x - a.x, dy = y - a.y, dz = z - a.z;
    const t = dx * ax.x + dy * ax.y + dz * ax.z;
    const rr = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t));
    const qx = rr - r + round, qy = Math.abs(t - L / 2) - L / 2 + round;
    return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - round;
  }, opts);
}
// ellipsoid clipped by a plane (keeps the side the normal points to): helmets, bowls
export function dome(c, rx, ry, rz, planeY, tiltX, opts) {
  const R = Math.max(rx, ry, rz), ct = Math.cos(tiltX), st = Math.sin(tiltX);
  return custom([c.x - R, c.y - R, c.z - R, c.x + R, c.y + R, c.z + R], (x, y, z) => {
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const ax = dx / rx, ay = dy / ry, az = dz / rz, k0 = Math.hypot(ax, ay, az), k1 = Math.hypot(ax / rx, ay / ry, az / rz) || 1e-6;
    const e = k0 < 1e-6 ? -ry : k0 * (k0 - 1) / k1;
    return Math.max(e, planeY - (dy * ct + dz * st));
  }, opts);
}

// project a point onto the current surface along dir (from outside)
export function onSurface(prims, p, dir, far = 0.35) {
  const q = p.clone().addScaledVector(dir, -far);
  for (let i = 0; i < 60; i++) {
    const d = evalSDF(prims, q.x, q.y, q.z);
    if (d < 0.0004) break;
    q.addScaledVector(dir, Math.min(d, 0.05) * 0.9);
  }
  const e = 0.004, g = (dx, dy, dz) => evalSDF(prims, q.x + dx, q.y + dy, q.z + dz);
  const n = V(g(e, 0, 0) - g(-e, 0, 0), g(0, e, 0) - g(0, -e, 0), g(0, 0, e) - g(0, 0, -e)).normalize();
  return { p: q, n };
}
// webbing strap through a list of [point, inward direction]; follows the surface below
export function strap(prims, pts, w, th, opts, step = 0.018, lift = 0) {
  const base = prims.slice(), samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, da] = pts[i], [b, db] = pts[i + 1];
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / step));
    for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) samples.push(onSurface(base, mix(a, b, k / n), mix(da, db, k / n).normalize(), (pts[i][2] ?? 0.35) + ((pts[i + 1][2] ?? 0.35) - (pts[i][2] ?? 0.35)) * k / n));
  }
  // smooth so the strap bridges hollows instead of hugging them
  for (let it = 0; it < 3; it++) for (let i = 1; i < samples.length - 1; i++) {
    const m = mix(samples[i - 1].p, samples[i + 1].p, 0.5), d = m.clone().sub(samples[i].p);
    const out = d.dot(samples[i].n);
    samples[i].p.addScaledVector(samples[i].n, Math.max(0, out) * 0.7);
  }
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i], b = samples[i + 1];
    const t = b.p.clone().sub(a.p), L = t.length();
    if (L < 1e-4) continue;
    t.divideScalar(L);
    const n = a.n.clone().add(b.n).normalize(), x = new THREE.Vector3().crossVectors(t, n).normalize(), z = new THREE.Vector3().crossVectors(x, t).normalize();
    const m = new THREE.Matrix3().set(x.x, t.x, z.x, x.y, t.y, z.y, x.z, t.z, z.z);
    prims.push(roundBox(mix(a.p, b.p, 0.5).addScaledVector(n, th * 0.35 + lift), w, L * 0.62, th, th * 0.6, m, { k: 0.0015, ...opts }));
  }
  return samples;
}
// closed loop around a vertical axis
export function belt(prims, c, tilt, w, th, opts, n = 40, lift = 0, r = 0.4) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, d = V(-Math.sin(a), 0, -Math.cos(a));
    pts.push([V(c.x + Math.sin(a) * 0.02, c.y + Math.cos(a) * tilt, c.z + Math.cos(a) * 0.02), d]);
  }
  return strap(prims, pts, w, th, opts, 0.03, lift);
}
// flexible hose
export function hose(prims, pts, r, opts) {
  const c = new THREE.CatmullRomCurve3(pts), n = Math.ceil(c.getLength() / 0.012);
  let prev = c.getPointAt(0);
  for (let i = 1; i <= n; i++) {
    const p = c.getPointAt(i / n);
    prims.push(roundCone(prev, p, r * (i % 2 ? 1 : 0.8), r * (i % 2 ? 0.8 : 1), { k: 0.001, ...opts }));
    prev = p;
  }
}

export function hands(prims, rig, o) {
  const { J, M, tip } = rig;
  for (const [s, m] of SIDES) {
    const at = (b, x, y, z) => V(x * m, y, z).applyMatrix4(M[b + s]);
    const B = new THREE.Matrix3().setFromMatrix4(M['hand' + s]);
    const g = o.size ?? 1, mat = o.mat;
    prims.push(roundCone(at('hand', 0, 0.03, 0), at('hand', 0, -0.012, 0), 0.027 * g, 0.026 * g, { k: 0.012, mat, bones: ['farm' + s, 'ftw' + s, 'hand' + s] }));
    prims.push(roundBox(at('hand', 0.001, -0.052, 0.002), 0.0135 * g, 0.044, 0.04 * g, 0.012, B, { k: 0.014, mat, bones: ['hand' + s] }));
    prims.push(ellipsoid(at('hand', -0.009, -0.04, 0.027), 0.016 * g, 0.03, 0.017 * g, B, { k: 0.012, mat, bones: ['hand' + s, 'tha' + s] })); // thenar
    prims.push(ellipsoid(at('hand', -0.007, -0.055, -0.026), 0.013 * g, 0.032, 0.014 * g, B, { k: 0.012, mat, bones: ['hand' + s] }));
    for (let i = 1; i <= 4; i++) {
      const a = 'f' + i + 'a' + s, b = 'f' + i + 'b' + s, r = (i === 4 ? 0.0084 : i === 2 ? 0.0102 : 0.0096) * g;
      prims.push(roundCone(J[a].clone().lerp(J['hand' + s], 0.12), J[a], r * 1.06, r * 1.12, { k: 0.007, mat, bones: ['hand' + s, a] }));
      prims.push(roundCone(J[a], J[b], r * 1.08, r, { k: 0.0025, mat, bones: [a] }));
      prims.push(sphere(J[b], r * 1.05, { k: 0.003, mat, bones: [a, b] }));
      prims.push(roundCone(J[b], tip[b], r, r * 0.8, { k: 0.0025, mat, bones: [b] }));
    }
    prims.push(roundCone(J['tha' + s], J['thb' + s], 0.0135 * g, 0.0118 * g, { k: 0.009, mat, bones: ['tha' + s, 'hand' + s] }));
    prims.push(roundCone(J['thb' + s], tip['thb' + s], 0.0116 * g, 0.0092 * g, { k: 0.003, mat, bones: ['thb' + s] }));
  }
}

export function boots(prims, rig, o) {
  const { J } = rig;
  for (const [s] of SIDES) {
    const an = J['foot' + s], ball = J['toe' + s], w = o.w ?? 1;
    const f = V(ball.x - an.x, 0, ball.z - an.z).normalize(), r = V(f.z, 0, -f.x);
    const B = new THREE.Matrix3().set(r.x, 0, f.x, r.y, 1, f.y, r.z, 0, f.z);
    const P = (x, y, z) => V(an.x, 0, an.z).addScaledVector(r, x).addScaledVector(f, z).setY(y);
    const ft = ['foot' + s], tt = ['foot' + s, 'toe' + s];
    prims.push(ellipsoid(P(0, 0.052, -0.035), 0.036 * w, 0.045, 0.045, B, { k: 0.02, mat: o.mat, bones: ft }));
    prims.push(roundCone(P(0, 0.075, 0.0), P(0, 0.05, 0.085), 0.04 * w, 0.034 * w, { k: 0.025, mat: o.mat, bones: ft }));
    prims.push(ellipsoid(P(0.002, 0.036, 0.115), 0.046 * w, 0.03, 0.075, B, { k: 0.022, mat: o.mat, bones: tt }));
    prims.push(ellipsoid(P(0.0, 0.036, 0.165), 0.04 * w, 0.029, 0.045, B, { k: 0.015, mat: o.mat, bones: ['toe' + s] }));
    prims.push(roundBox(P(0, 0.012, -0.028), 0.038 * w, 0.013, 0.046, 0.006, B, { k: 0.002, mat: o.sole, bones: ft }));
    prims.push(roundBox(P(0, 0.011, 0.055), 0.036 * w, 0.0085, 0.06, 0.006, B, { k: 0.008, mat: o.sole, bones: ft }));
    prims.push(ellipsoid(P(0.002, 0.012, 0.13), 0.049 * w, 0.0125, 0.082, B, { k: 0.004, mat: o.sole, bones: tt }));
    if (o.shaft) prims.push(roundCone(P(0, 0.09, -0.004), mix(an, J['shin' + s], o.shaft), 0.045 * w, o.shaftR ?? 0.058, { k: 0.025, mat: o.mat, bones: ['shin' + s, ...ft] }));
  }
}

// ---- cloth folds: groups of ridges around the places where a garment buckles
export function foldGroup(c, axis, o) {
  const a = axis.clone().normalize();
  const s = (o.side || V(0, 0, 1)).clone().addScaledVector(a, -(o.side || V(0, 0, 1)).dot(a)).normalize();
  return { c, a, s, r: o.r ?? 0.12, lat: o.lat ?? o.r ?? 0.12, lam: o.lam ?? 0.035, amp: o.amp ?? 0.006, skew: o.skew ?? 0.4, bias: o.bias ?? 0, seed: o.seed ?? 0 };
}
export function foldAt(groups, p) {
  let d = 0;
  for (const g of groups) {
    const x = p.x - g.c.x, y = p.y - g.c.y, z = p.z - g.c.z;
    const t = x * g.a.x + y * g.a.y + z * g.a.z;
    if (Math.abs(t) > g.r) continue;
    const lx = x - g.a.x * t, ly = y - g.a.y * t, lz = z - g.a.z * t;
    const rr = Math.hypot(lx, ly, lz);
    if (rr > g.lat) continue;
    const u = lx * g.s.x + ly * g.s.y + lz * g.s.z;             // along the "side" direction
    let fall = (1 - Math.abs(t) / g.r); fall = fall * fall * (3 - 2 * fall);
    const facing = rr > 1e-4 ? u / rr : 0;
    fall *= Math.max(0, 1 + g.bias * facing) / (1 + Math.abs(g.bias));
    const wx = lx * 9 + g.seed, wy = t * 7, wz = lz * 9 + ly * 5;
    const warp = noise3(wx, wy, wz) * 0.75 + noise3(wx * 2.3, wy * 2.3, wz * 2.3) * 0.25;
    const ph = (t + u * g.skew) / g.lam + warp * 0.9;
    const tri = Math.abs(((ph % 1) + 1) % 1 * 2 - 1);           // 0..1 triangle
    const ridge = tri * tri * (3 - 2 * tri);                    // rounded crests, tight valleys
    const br = 0.55 + 0.45 * noise3(wx * 0.6 + 7, wy * 0.6, wz * 0.6);
    d += (ridge - 0.45) * g.amp * fall * br * 1.6;
  }
  return d;
}
export function limbFolds(rig, o) {
  const { J } = rig, G = [];
  for (const [s, m] of SIDES) {
    const ua = J['uarm' + s], fa = J['farm' + s], ha = J['hand' + s], th = J['thigh' + s], kn = J['shin' + s], an = J['foot' + s];
    const A = limb(ua, fa, m), F = limb(fa, ha, m), T = limb(th, kn, m), S = limb(kn, an, m), k = o.k ?? 1;
    G.push(foldGroup(fa.clone(), A.ax, { side: V(0, 0, 1), r: 0.12, lat: 0.12, lam: 0.034, amp: 0.0085 * k, bias: 0.8, skew: 0.35, seed: m * 3 }));
    G.push(foldGroup(A.at(0.18), A.ax, { side: V(0, -1, 0), r: 0.1, lat: 0.13, lam: 0.042, amp: 0.006 * k, bias: 0.6, skew: 0.8, seed: m * 5 }));
    G.push(foldGroup(F.at(0.72), F.ax, { side: F.fr, r: 0.09, lat: 0.1, lam: 0.026, amp: 0.006 * k, bias: 0.2, skew: 0.25, seed: m * 7 }));
    G.push(foldGroup(kn.clone(), T.ax, { side: V(0, 0, -1), r: 0.15, lat: 0.15, lam: 0.041, amp: 0.0095 * k, bias: 0.7, skew: 0.3, seed: m * 11 }));
    G.push(foldGroup(T.at(0.1), T.ax, { side: V(-m, 0, 0.6), r: 0.14, lat: 0.17, lam: 0.048, amp: 0.0085 * k, bias: 0.6, skew: 0.9, seed: m * 13 }));
    G.push(foldGroup(S.at(o.stack ?? 0.55), S.ax, { side: V(0, 0, 1), r: 0.13, lat: 0.13, lam: 0.036, amp: 0.009 * k, bias: 0.15, skew: 0.2, seed: m * 17 }));
  }
  const k = o.k ?? 1;
  G.push(foldGroup(off(J.sp1, 0, 0.03, 0), V(0, 1, 0), { side: V(0, 0, 1), r: 0.13, lat: 0.3, lam: 0.047, amp: 0.009 * k, bias: 0, skew: 0.15, seed: 23 }));
  for (const [, m] of SIDES) G.push(foldGroup(off(J.chest, m * 0.13, 0.03, 0.02), V(m * 0.5, 0.85, 0.1), { side: V(0, 0, 1), r: 0.15, lat: 0.17, lam: 0.05, amp: 0.006 * k, skew: 0.6, seed: 29 * m }));
  G.push(foldGroup(off(J.chest, 0, 0.02, -0.12), V(0, 1, 0), { side: V(1, 0, 0), r: 0.18, lat: 0.2, lam: 0.06, amp: 0.005 * k, skew: 0.35, seed: 31 }));
  return G;
}

// body volumes; g = garment ease added to the radii
export function torso(prims, rig, o) {
  const { J } = rig, g = o.ease ?? 0, b = o.bulk ?? 1, T = o.top, H = o.bottom ?? o.top;
  const E = (c, rx, ry, rz, k, mat, bones, m = null) => prims.push(ellipsoid(c, rx * b + g, ry * b + g, rz * b + g, m, { k, mat, bones }));
  E(off(J.hips, 0, -0.005, 0.0), 0.15, 0.1, 0.105, 0.05, H, ['hips']);
  for (const [s, m] of SIDES) E(off(J.hips, m * 0.068, -0.07, -0.045), 0.078, 0.085, 0.078, 0.05, H, ['hips', 'thigh' + s]);
  E(off(J.sp1, 0, 0.03, 0.012), 0.135 * (o.waist ?? 1), 0.12, 0.1 * (o.belly ?? 1), 0.06, T, ['hips', 'sp1', 'sp2']);
  E(off(J.sp2, 0, 0.05, 0.008), 0.142 * (o.waist ?? 1), 0.12, 0.104, 0.06, T, ['sp1', 'sp2', 'chest']);
  E(off(J.chest, 0, 0.035, 0.0), 0.152, 0.17, 0.113, 0.06, T, ['sp2', 'chest']);
  for (const [s, m] of SIDES) {
    E(off(J.chest, m * 0.072, 0.09, 0.062), 0.076, 0.058, 0.044, 0.045, T, ['chest'], basisEuler(-14, 0, m * 14));
    E(off(J.chest, m * 0.078, 0.07, -0.072), 0.066, 0.098, 0.042, 0.05, T, ['chest', 'clav' + s]);
    prims.push(roundCone(off(J.chest, m * 0.04, 0.195, -0.012), off(J['uarm' + s], -m * 0.01, 0.006, 0.002), 0.05 * b + g, 0.05 * b + g, { k: 0.05, mat: T, bones: ['chest', 'clav' + s] }));
    prims.push(roundCone(off(J.neck, m * 0.02, 0.02 + (o.trap ?? 0), -0.018), off(J.chest, m * 0.11, 0.19 + (o.trap ?? 0) * 0.3, -0.03), 0.042 * b, 0.036 * b + g * 0.6, { k: 0.05, mat: T, bones: ['chest', 'neck', 'clav' + s] }));
  }
}
export function arms(prims, rig, o) {
  const { J } = rig, g = o.ease ?? 0, b = o.bulk ?? 1;
  for (const [s, m] of SIDES) {
    const A = limb(J['uarm' + s], J['farm' + s], m), F = limb(J['farm' + s], J['hand' + s], m);
    const u = ['uarm' + s], f = ['farm' + s, 'ftw' + s], mt = o.mat, fm = o.fmat ?? o.mat;
    prims.push(ellipsoid(A.at(0.1, 0.006, 0), 0.05 * b + g, 0.07 * b, 0.053 * b + g, A.basis, { k: 0.045, mat: mt, bones: ['clav' + s, 'uarm' + s] }));
    prims.push(roundCone(A.at(0.05), A.at(1), 0.045 * b + g, 0.036 * b + g, { k: 0.025, mat: mt, bones: u }));
    prims.push(ellipsoid(A.at(0.55, 0, 0.012), 0.034 * b + g, 0.085, 0.034 * b + g, A.basis, { k: 0.03, mat: mt, bones: u }));
    prims.push(ellipsoid(A.at(0.45, 0.004, -0.014), 0.036 * b + g, 0.095, 0.034 * b + g, A.basis, { k: 0.03, mat: mt, bones: u }));
    prims.push(sphere(J['farm' + s], 0.036 * b + g, { k: 0.03, mat: mt, bones: ['uarm' + s, 'farm' + s] }));
    prims.push(ellipsoid(F.at(0.24, 0.006, 0.004), 0.039 * b + g, 0.082, 0.037 * b + g, F.basis, { k: 0.03, mat: fm, bones: ['farm' + s] }));
    prims.push(roundCone(F.at(0), F.at(0.95), 0.036 * b + g, 0.0255 * b + g * (o.cuff ?? 1), { k: 0.02, mat: fm, bones: f }));
  }
}
export function legs(prims, rig, o) {
  const { J } = rig, g = o.ease ?? 0, b = o.bulk ?? 1;
  for (const [s, m] of SIDES) {
    const T = limb(J['thigh' + s], J['shin' + s], m), S = limb(J['shin' + s], J['foot' + s], m), mt = o.mat;
    prims.push(roundCone(T.at(0.02, 0, 0), T.at(1), 0.078 * b + g, 0.05 * b + g, { k: 0.05, mat: mt, bones: ['thigh' + s, 'hips'] }));
    prims.push(ellipsoid(T.at(0.42, 0.004, 0.022), 0.057 * b + g, 0.17, 0.05 * b + g, T.basis, { k: 0.04, mat: mt, bones: ['thigh' + s] }));
    prims.push(ellipsoid(T.at(0.42, -0.006, -0.025), 0.054 * b + g, 0.16, 0.047 * b + g, T.basis, { k: 0.04, mat: mt, bones: ['thigh' + s] }));
    prims.push(ellipsoid(T.at(0.16, -0.03, 0.0), 0.048 * b + g, 0.11, 0.055 * b + g, T.basis, { k: 0.04, mat: mt, bones: ['thigh' + s, 'hips'] }));
    prims.push(ellipsoid(off(J['shin' + s], 0, 0.0, 0.014), 0.047 * b + g, 0.055 * b + g, 0.044 * b + g, null, { k: 0.035, mat: mt, bones: ['thigh' + s, 'shin' + s] }));
    prims.push(roundCone(S.at(0), S.at(o.end ?? 1), 0.046 * b + g, (o.endR ?? 0.034) * b + g, { k: 0.025, mat: mt, bones: ['shin' + s] }));
    prims.push(ellipsoid(S.at(0.27, 0.002, -0.022), 0.043 * b + g, 0.105, 0.043 * b + g, S.basis, { k: 0.035, mat: mt, bones: ['shin' + s] }));
  }
}

// mesh parts: body / head / hands at separate resolutions, seams hidden under collars and cuffs
export function stdParts(rig, o) {
  const { J, M } = rig, cut = o.neckY;
  const hs = SIDES.map(([s, m]) => {
    const w = mix(J['farm' + s], J['hand' + s], o.wrist ?? 0.9), d = J['hand' + s].clone().sub(J['farm' + s]).normalize(), c = V(0, -0.08, 0).applyMatrix4(M['hand' + s]), R = 0.17;
    return { s, c, R, fn: (x, y, z) => Math.max(-((x - w.x) * d.x + (y - w.y) * d.y + (z - w.z) * d.z), Math.hypot(x - c.x, y - c.y, z - c.z) - R) };
  });
  const head = o.neckR ? (x, y, z) => Math.max(cut - y, Math.min(Math.hypot(x, z + 0.008) - o.neckR, cut + 0.072 - y)) : (x, y, z) => cut - y;
  return [
    { name: 'body', cell: o.body, bounds: [-0.72, -0.02, -0.42, 0.72, cut + (o.neckR ? 0.12 : 0.03), 0.36], region: (x, y, z) => -Math.min(head(x, y, z) + 0.014, hs[0].fn(x, y, z) + 0.01, hs[1].fn(x, y, z) + 0.01), tuck: (x, y, z) => Math.min(head(x, y, z), hs[0].fn(x, y, z), hs[1].fn(x, y, z)) },
    { name: 'head', cell: o.head, bounds: o.headBox || [-0.24, cut - 0.02, -0.3, 0.24, 1.98, 0.3], region: head },
    ...hs.map((h) => ({ name: 'hand' + h.s, cell: o.hand, bounds: [h.c.x - h.R, h.c.y - h.R, h.c.z - h.R, h.c.x + h.R, h.c.y + h.R, h.c.z + h.R], region: h.fn })),
  ];
}
export const lodPart = (cell) => [{ name: 'lod', cell, bounds: [-0.72, -0.03, -0.42, 0.72, 2.0, 0.36], project: 1 }];
