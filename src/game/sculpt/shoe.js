// Shoes and rubber boots, built like a cobbler does: an upper drawn over a last (rows of cross sections from the heel to
// the toe), and a sole of its own with a heel, a waist and a welt. Lengths in metres; z runs along the foot from the ankle.
import * as THREE from 'three';
import { V, SIDES, mix, custom, roundCone, noise3 } from './forms.js';
import { tube } from './hard.js';
import { loft, ground } from './tailor.js';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, { min, max, abs, sin, cos, PI, hypot } = Math;
//           z      half   top    under  outwards
const LAST = [[-0.080, 0.006, 0.050, 0.034, 0.000], [-0.074, 0.0195, 0.070, 0.027, 0.000], [-0.060, 0.0290, 0.090, 0.024, 0.000], [-0.035, 0.0335, 0.104, 0.024, 0.000], [0.000, 0.0345, 0.110, 0.0235, -0.001], [0.035, 0.0350, 0.0975, 0.0225, -0.001], [0.070, 0.0405, 0.0790, 0.0200, 0.001], [0.105, 0.0470, 0.0645, 0.0175, 0.003], [0.135, 0.0478, 0.0560, 0.0175, 0.002], [0.162, 0.0425, 0.0500, 0.0195, -0.001], [0.184, 0.0310, 0.0440, 0.0230, -0.005], [0.197, 0.0160, 0.0380, 0.0270, -0.007], [0.2015, 0.004, 0.034, 0.030, -0.008]];
const row = (z) => { let i = 0; while (i < LAST.length - 2 && z > LAST[i + 1][0]) i++; const a = LAST[max(0, i - 1)], b = LAST[i], c = LAST[i + 1], d = LAST[min(LAST.length - 1, i + 2)], h = c[0] - b[0], t = max(0, min(1, (z - b[0]) / h)), t2 = t * t, t3 = t2 * t; return [1, 2, 3, 4].map((k) => { const s0 = i ? (c[k] - a[k]) / (c[0] - a[0]) * h : c[k] - b[k], s1 = (d[k] - b[k]) / (d[0] - b[0]) * h; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * s0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * s1; }); };
const axes = (J, s) => { const an = J['foot' + s], ball = J['toe' + s], f = V(ball.x - an.x, 0, ball.z - an.z).normalize(), r = V(f.z, 0, -f.x); return { an, f, r, P: (x, y, z) => V(an.x, 0, an.z).addScaledVector(r, x).addScaledVector(f, z).setY(y), to: (x, z) => [(x - an.x) * r.x + (z - an.z) * r.z, (x - an.x) * f.x + (z - an.z) * f.z] }; };
// o: mat, w (width), long, boot: a wellington with a shaft (shaft: how far up the shin, shaftR)
export function shoeOn(prims, rig, o) {
  const { J } = rig, w = o.w ?? 1, lg = o.long ?? 1, fat = o.boot ? 0.0045 : 0; for (const [s, m] of SIDES) {
    const A = axes(J, s), fn = (x, y, z) => { const [u, v0] = A.to(x, z), v = max(-0.080, min(0.2015, v0 / lg)), [hw, top, bot, ox] = row(v), W = hw * w + fat, T = top + fat, yc = bot + (T - bot) * 0.40, e = u - ox * m, up = y > yc, H = up ? T - yc : yc - bot + 0.004, p = up ? 2.15 : 3.2, k = (abs(e / W) ** p + abs((y - yc) / H) ** p) ** (1 / p); let d = (k - 1) * min(W, H) * 0.9; d = max(d, bot - 0.0015 - y); d = hypot(max(0, d), v0 - v * lg) + min(0, d);
      if (o.boot) { const c = ss(0.012, 0.040, v) * ss(0.105, 0.070, v) * ss(0.055, 0.085, y); d -= c * (0.0030 * max(0, sin(v * 190 + y * 60 + u * 14 * m)) ** 2 + 0.0010); d -= 0.0016 * ss(0.120, 0.124, v + y * 0.25) * ss(0.046, 0.042, y) ; d -= 0.0018 * ss(0.060, 0.056, y) * ss(-0.030, -0.036, v); return d; }
      const cap = 0.0010 * ss(0.1215, 0.1275, v - abs(e) * 0.28), q = 0.0015 * ss(0.0085, 0.0135, abs(e) + max(0, v - 0.088) * 0.9) * ss(0.103, 0.095, v + abs(e) * 0.55), back = 0.0013 * ss(-0.028, -0.034, v + (0.075 - y) * 0.3); d -= cap + q + back; d -= 0.0014 * ss(0.080, 0.100, v) * ss(0.122, 0.108, v) * sin(v * 300 + e * 30) * ss(0.040, 0.055, y); return d + noise3(x * 45, y * 45, z * 45) * 0.0003; };
    const c = A.P(0, 0.06, 0.06); prims.push(custom([c.x - 0.17, -0.005, c.z - 0.17, c.x + 0.17, 0.135, c.z + 0.17], fn, { k: 0.004, mat: o.mat, bones: ['foot' + s, 'toe' + s] }));
    if (o.boot) prims.push(roundCone(A.P(0, 0.092, -0.016), mix(A.an, J['shin' + s], o.shaft ?? 0.36), 0.0440 * w, o.shaftR ?? 0.058, { k: 0.030, mat: o.mat, bones: ['shin' + s, 'foot' + s] })); else prims.push(roundCone(A.P(0, 0.100, -0.018), A.P(0, 0.150, -0.016), 0.0335 * w, 0.0320 * w, { k: 0.004, mat: o.sock ?? o.mat, bones: ['shin' + s, 'foot' + s] }));
  }
}
// the sole and, on a shoe, the laces
export function soleOn(rig, prims, o) {
  const { J } = rig, out = [], w = o.w ?? 1, lg = o.long ?? 1, fat = o.boot ? 0.0045 : 0; for (const [s, m] of SIDES) {
    const A = axes(J, s), N = 60, rim = []; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, z = 0.0605 - cos(a) * 0.1435; rim.push([z, sin(a) < 0 ? -min(1, -sin(a) * 7) : min(1, sin(a) * 7)]); }
    const wide = (z) => { const [hw, , , ox] = row(max(-0.0795, min(0.2008, z))); return [hw * w + fat, ox]; }, gz = (z) => ss(0.140, 0.205, z) ** 1.5 * 0.013 + ss(-0.060, -0.083, z) * 0.003, arch = (z) => (ss(-0.006, -0.003, z) * ss(0.072, 0.040, z)) * 0.0100;
    const pts = rim.map(([z, sd]) => { const [hw, ox] = wide(z), t = min(1, max(0, min(z + 0.083, 0.204 - z) / 0.010)); return { z, x: ox * m + sd * hw, n: V(0, 0, 0), t }; }); pts.forEach((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], dz = b.z - a.z, dx = b.x - a.x, l = hypot(dx, dz) || 1; p.n.set(-dz / l, 0, dx / l); if (p.n.x * (p.x) + p.n.z * (p.z - 0.06) < 0) p.n.negate(); });
    const at = (p, off, y) => { const u = p.x + p.n.x * off, v = p.z + p.n.z * off; return A.P(u, y, v * lg); }, we = o.boot ? 0.0022 : 0.0036, rows = pts.map((p) => { const g = gz(p.z), q = arch(p.z), top = (row(max(-0.0795, min(0.2008, p.z)))[2]) + 0.0015, narrow = -0.006 * ss(0.0, 0.02, p.z) * ss(0.065, 0.045, p.z); return [at({ ...p, x: p.x * 0.30, z: 0.06 + (p.z - 0.06) * 0.72 }, 0, g + q), at(p, -0.0035 + narrow, g + q), at(p, we * 0.45 + narrow, g + q + 0.0012), at(p, we * 0.55 + narrow * 0.8, g + (top - g) * 0.52), at(p, we * 0.95, top - 0.0042), at(p, we * 1.15, top - 0.0030), at(p, we * 1.05, top - 0.0004), at(p, we * 0.55, top + 0.0002), at(p, -0.0015, top - 0.0008), at({ ...p, x: p.x * 0.30, z: 0.06 + (p.z - 0.06) * 0.72 }, 0, top - 0.0008)]; });
    out.push({ ...loft(rows, { mat: o.sole ?? o.mat, bones: ['foot' + s, 'toe' + s], crease: 48 }, true, A.P(0, 0.014, 0.06)), cling: [o.mat] });
    if (o.boot) continue; const D = ground(prims, (p) => p.mat === o.mat && (p.bones || []).includes('toe' + s)), dn = V(0, -1, 0), on = (x, z, h) => { const q = D.drop(A.P(x, 0.15, z), dn); return q.addScaledVector(D.grad(q), h); }, L = { mat: o.lace ?? o.mat, bones: ['foot' + s], sides: 5, seg: 9 }; for (let k = 0; k < 5; k++) { const z = 0.036 + k * 0.0125, x = 0.0145 - k * 0.0004, d = (k % 2 ? 1 : -1) * 0.0022; out.push({ ...tube([on(-x - 0.0022, z - d, -0.0008), on(-x, z - d, 0.0014), on(0, z, 0.0022), on(x, z + d, 0.0014), on(x + 0.0022, z + d, -0.0008)], 0.00155, L), cling: [o.mat] }); }
    const kn = on(0, 0.030, 0.0034); for (const e of [1, -1]) { out.push({ ...tube([kn, on(e * 0.014, 0.020, 0.0085), on(e * 0.026, 0.026, 0.0035), on(e * 0.016, 0.034, 0.0045), kn.clone().add(V(0, 0.0008, 0))], 0.00145, { ...L, seg: 12 }), cling: [o.mat] }); out.push({ ...tube([kn, on(e * 0.010, 0.040, 0.0050), on(e * 0.021, 0.052, 0.0022), on(e * 0.027, 0.066, 0.0018)], 0.00140, L), cling: [o.mat] }); }
  }
  return out;
}
void THREE;
