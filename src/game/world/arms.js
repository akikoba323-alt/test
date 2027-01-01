import { noise3 } from '../../core/rng.js';
// What the garrison brought: armoured carriers, heavy machine guns behind shields, hanging gun
// turrets, searchlights, sandbags, wire. Built around the origin; the caller sets g.at(...).
import { sheet } from '../mine/salt.js';
import { MAT as M } from './geo.js';
const S2 = [-1, 1];
export function carrier(g, tur) { // eight-wheeled carrier with a 30 mm turret; +Z is forward
  const A = M.armour, D = { ...M.armour, c: M.armour.c.map((v) => v * 0.55) }, G = M.gun;
  g.loft([-3.75, 0.62, 1.2, 0.95, 1.34], [2.9, 0.62, 1.2, 0.95, 1.34], D); g.loft([2.9, 0.62, 1.2, 0.95, 1.34], [3.95, 1.0, 1.2, 1.05, 1.26], D);
  g.loft([-3.85, 1.2, 2.18, 1.46, 1.16], [1.5, 1.2, 2.18, 1.46, 1.16], A, { r: 0.02 }); g.loft([1.5, 1.2, 2.18, 1.46, 1.16], [3.98, 1.2, 1.36, 1.3, 1.2], A, { r: 0.02 });
  g.box(0, 1.5, -3.92, 2.1, 1.05, 0.1, A, { r: 0.02 }); g.box(0, 1.5, -3.99, 1.7, 0.8, 0.05, D, { r: 0.015 }); for (const s of S2) { g.tube([s * 0.75, 1.15, -3.98], [s * 0.75, 1.85, -3.98], 0.035, G, 8); g.box(s * 1.18, 1.72, -3.93, 0.16, 0.26, 0.07, M.lampR, { r: 0.01 }); }
  for (const s of S2) {
    for (const z of [-2.95, -1.55, 0.35, 1.8]) { // wheels: tyre with shoulders, rim, hub, lugs
      g.tube([s * 1.42, 0.56, z], [s * 1.06, 0.56, z], 0.56, M.tyre, 22); g.tube([s * 1.45, 0.56, z], [s * 1.02, 0.56, z], 0.47, M.tyre, 20); g.tube([s * 1.455, 0.56, z], [s * 1.3, 0.56, z], 0.30, D, 16); g.tube([s * 1.49, 0.56, z], [s * 1.3, 0.56, z], 0.12, G, 12); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; g.tube([s * 1.475, 0.56 + Math.sin(a) * 0.21, z + Math.cos(a) * 0.21], [s * 1.43, 0.56 + Math.sin(a) * 0.21, z + Math.cos(a) * 0.21], 0.022, G, 5); }
      for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; g.box(s * 1.24, 0.56 + Math.sin(a) * 0.562, z + Math.cos(a) * 0.562, 0.34, 0.035, 0.085, M.tyre, { rot: [-a, 0, 0], r: 0.006 }); }
      g.box(s * 1.36, 1.19, z, 0.34, 0.05, 1.22, D, { r: 0.012 });
    }
    // add-on armour bolted over the flanks, stowage, cable, ladder
    for (let k = 0; k < 5; k++) { const z = -3.2 + k * 1.02; g.box(s * 1.37, 1.66, z, 0.055, 0.84, 0.96, A, { rot: [0, 0, s * 0.30], r: 0.014 }); for (const [dy, dz] of [[0.32, 0.38], [0.32, -0.38], [-0.32, 0.38], [-0.32, -0.38]]) g.tube([s * (1.385 - dy * 0.3), 1.66 + dy, z + dz], [s * (1.435 - dy * 0.3), 1.67 + dy, z + dz], 0.02, G, 6); }
    g.box(s * 1.02, 2.27, -2.9, 0.36, 0.2, 1.4, D, { r: 0.02 }); g.box(s * 0.98, 2.36, -1.35, 0.3, 0.32, 0.7, M.canvas, { r: 0.07 }); g.path([[s * 1.2, 2.2, -0.5], [s * 1.23, 2.23, 0.3], [s * 1.2, 2.2, 1.2]], 0.022, G, 6); g.tube([s * 0.95, 2.18, -3.6], [s * 0.98, 4.1, -3.95], 0.009, M.black, 4);
    g.box(s * 1.02, 1.36, 3.42, 0.3, 0.2, 0.18, D, { r: 0.02, rot: [-0.3, 0, 0] }); g.box(s * 1.02, 1.36, 3.525, 0.22, 0.13, 0.03, M.lampF, { r: 0.01, rot: [-0.3, 0, 0] }); g.path([[s * 0.86, 1.28, 3.62], [s * 0.86, 1.52, 3.62], [s * 1.2, 1.52, 3.62], [s * 1.2, 1.28, 3.62]], 0.014, G, 5); g.tube([s * 0.55, 0.98, 3.9], [s * 0.55, 0.98, 4.08], 0.045, G, 8);
  }
  for (const x of [-0.62, 0.62]) { g.tube([x, 1.98, 1.95], [x, 2.09, 1.98], 0.27, D, 18); for (let k = -1; k <= 1; k++) g.box(x + k * 0.17, 1.99, 2.24 - Math.abs(k) * 0.05, 0.13, 0.08, 0.05, M.optic, { rot: [-0.3, k * 0.35, 0], r: 0.01 }); }
  g.box(0, 1.62, 2.92, 1.7, 0.05, 0.36, D, { rot: [0.33, 0, 0], r: 0.01 }); g.box(0, 2.21, -2.6, 1.3, 0.05, 1.5, D, { r: 0.01 }); for (let k = 0; k < 7; k++) g.box(0, 2.245, -3.15 + k * 0.18, 1.05, 0.02, 0.07, G, { r: 0.004 });
  if (tur) turret(tur);
}
export function turret(g) { // origin on the ring, +Z along the gun
  const A = M.armour, D = { ...M.armour, c: M.armour.c.map((v) => v * 0.55) }, G = M.gun;
  g.tube([0, -0.04, 0], [0, 0.07, 0], 0.78, D, 26); g.loft([-1.05, 0.06, 0.62, 0.72, 0.58], [0.35, 0.06, 0.68, 0.84, 0.66], A, { r: 0.02 }); g.loft([0.35, 0.06, 0.68, 0.84, 0.66], [1.12, 0.12, 0.42, 0.46, 0.36], A, { r: 0.02 });
  for (const s of S2) { g.box(s * 0.86, 0.36, -0.2, 0.06, 0.42, 0.95, A, { rot: [0, s * -0.04, s * 0.22], r: 0.012 }); for (let k = 0; k < 4; k++) g.tube([s * (0.80 + k * 0.012), 0.46 - (k % 2) * 0.13, 0.55 + Math.floor(k / 2) * 0.13], [s * (0.98 + k * 0.012), 0.58 - (k % 2) * 0.13, 0.76 + Math.floor(k / 2) * 0.13], 0.045, G, 8); }
  g.tube([0, 0.30, 1.0], [0, 0.31, 1.42], 0.105, D, 12); g.tube([0, 0.31, 1.4], [0, 0.32, 3.15], 0.042, G, 10); g.tube([0, 0.32, 3.1], [0, 0.322, 3.42], 0.066, G, 10); for (let k = 0; k < 3; k++) g.box(0, 0.32, 3.16 + k * 0.09, 0.15, 0.03, 0.035, G, { r: 0.004 }); g.tube([0.24, 0.30, 0.95], [0.24, 0.305, 1.75], 0.022, G, 8);
  g.box(-0.36, 0.80, 0.28, 0.32, 0.26, 0.36, D, { r: 0.03 }); g.box(-0.36, 0.81, 0.465, 0.22, 0.15, 0.02, M.optic, { r: 0.01 }); g.tube([0.3, 0.66, -0.32], [0.3, 0.76, -0.32], 0.27, D, 16); g.tube([0.3, 0.74, -0.32], [0.3, 1.02, -0.32], 0.03, G, 6); g.box(0.3, 1.06, -0.16, 0.09, 0.12, 0.52, G, { r: 0.01 }); g.tube([0.3, 1.08, 0.08], [0.3, 1.08, 0.86], 0.018, G, 7); g.box(0.44, 1.02, -0.12, 0.16, 0.15, 0.22, D, { r: 0.01 }); g.box(0.3, 1.1, 0.06, 0.52, 0.36, 0.02, A, { r: 0.006 });
  g.box(0, 0.36, -1.22, 1.1, 0.4, 0.34, M.canvas, { r: 0.08 }); g.tube([0, 0.66, -0.75], [0, 0.98, -0.75], 0.03, G, 6); g.box(0, 1.04, -0.75, 0.13, 0.13, 0.13, M.lampR, { r: 0.03 });
}
const sg = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function pillow(g, x, y, z, a, b, c, yaw, h, m) { const co = Math.cos(yaw), si = Math.sin(yaw); sheet(g, (u, v) => { const t = u * Math.PI * 2, f = (v - 0.5) * Math.PI, r = Math.cos(f) ** 0.55, X = sg(Math.cos(t), 0.42) * r * a, Z = sg(Math.sin(t), 0.55) * r * c, e = Math.abs(X) / a, sag = 1 - 0.34 * e ** 4, Y = sg(Math.sin(f), 0.72) * b * sag - 0.016 * (1 - e) + Math.sin(X * 34 + h * 9) * 0.004 + Math.sin(Z * 41 + X * 18 + h * 7) * 0.003; return [x + co * X + si * Z, y + Y, z - si * X + co * Z]; }, 20, 9, m, z, [x - co * 9, y, z + si * 9]); }
// a filled sack: heavy, flattened by the ones above, drawn together at the ends where it is sewn
function sack(g, cx, cy, cz, hx, hy, hz, yaw, seed, m) {
  const b = g.bucket(cz), nu = 20, nv = 14, id = [], c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => {
    const a = u * Math.PI * 2, x = -Math.cos(v * Math.PI), e = Math.abs(x), ca = Math.cos(a), sa = Math.sin(a), prof = Math.pow(Math.max(0, 1 - Math.pow(e, 3.2)), 0.42), ear = e > 0.93 ? (e - 0.93) / 0.07 : 0, q = (n, f) => noise3(x * f + seed * 7.1, ca * f * 0.6 + n, sa * f * 0.6 - seed * 3.3);
    const gather = Math.sin(a * 7 + seed * 9 + x * 2) * 0.05 * Math.max(0, e - 0.45) / 0.55, r = 1 + q(1, 1.6) * 0.16 + q(5, 4.2) * 0.07 + gather, y = Math.sign(sa) * Math.pow(Math.abs(sa), 0.72) * hy * prof * r, w = Math.sign(ca) * Math.pow(Math.abs(ca), 0.82) * hz * (prof * r + ear * 0.55); return [(x * (1 + (1 - Math.abs(ca)) * 0.02)) * hx, y * (1 - ear * 0.9) - (1 - e) * hy * 0.06 * (1 + q(9, 1.2)), w]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i % nu) / nu, v = Math.min(0.9995, Math.max(0.0005, j / nv)), e = 0.012, p = P(u, v), a = P((u + e) % 1, v), a2 = P((u - e + 1) % 1, v), d = P(u, Math.min(0.9995, v + e)), d2 = P(u, Math.max(0.0005, v - e)); let nx = (d[1] - d2[1]) * (a[2] - a2[2]) - (d[2] - d2[2]) * (a[1] - a2[1]), ny = (d[2] - d2[2]) * (a[0] - a2[0]) - (d[0] - d2[0]) * (a[2] - a2[2]), nz = (d[0] - d2[0]) * (a[1] - a2[1]) - (d[1] - d2[1]) * (a[0] - a2[0]); const l = Math.hypot(nx, ny, nz) || 1, o = nx * p[0] / hx + ny * p[1] / hy + nz * p[2] / hz < 0 ? -1 / l : 1 / l; nx *= o; ny *= o; nz *= o; const dirt = 0.70 + 0.30 * Math.min(1, Math.max(0, p[1] / hy + 0.9)) + noise3(p[0] * 9 + seed, p[1] * 9, p[2] * 9) * 0.16; id.push(g.push(b, cx + p[0] * c + p[2] * s, cy + p[1], cz - p[0] * s + p[2] * c, nx * c + nz * s, ny, -nx * s + nz * c, { ...m, c: m.c.map((k) => k * dirt) })); }
  const w = nu + 1, A = id[3 * w + 3]; void A; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = id[j * w + i], q = id[j * w + i + 1], r = id[(j + 1) * w + i + 1], t = id[(j + 1) * w + i]; b.i.push(p, t, r, p, r, q); }
}
export function bags(g, pts, rows = 4) { // sandbag wall along a polyline
  let n = 0; for (let r = 0; r < rows; r++) for (let i = 0; i < pts.length - 1; i++) { const [x0, y0, z0] = pts[i], [x1, , z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), c = Math.max(1, Math.round(L / 0.50)), yaw = Math.atan2(z0 - z1, x1 - x0); for (let k = 0; k < c; k++) { const t = (k + (r % 2 ? 0.75 : 0.25)) / c; if (t > 1) continue; const h = Math.sin(++n * 91.7) * 0.5; sack(g, x0 + (x1 - x0) * t, y0 + 0.074 + r * 0.128, z0 + (z1 - z0) * t, 0.272 + h * 0.03, 0.082, 0.158 + h * 0.02, yaw + h * 0.14, n * 1.37, { ...M.sand, c: M.sand.c.map((v, q) => v * (0.66 + 0.40 * Math.abs(h)) * [0.94, 0.95, 0.90][q]), w: 1 }); } }
}
export function heavyGun(g) { // .50 calibre on a tripod with a shield, muzzle +Z, grips at y 1.05
  const G = M.gun, A = M.armour; for (const [x, z] of [[-0.55, 0.45], [0.55, 0.45], [0, -0.8]]) { g.tube([0, 0.86, 0], [x, 0.04, z], 0.030, G, 7); g.box(x, 0.02, z, 0.14, 0.04, 0.14, G, { r: 0.01 }); }
  g.tube([0, 0.82, 0], [0, 1.0, 0], 0.06, G, 10); g.box(0, 1.1, -0.05, 0.13, 0.17, 0.66, G, { r: 0.012 }); g.tube([0, 1.13, 0.25], [0, 1.13, 0.75], 0.046, G, 10); g.tube([0, 1.13, 0.7], [0, 1.13, 1.45], 0.021, G, 8); g.tube([0, 1.13, 1.42], [0, 1.13, 1.55], 0.032, G, 8); for (let k = 0; k < 7; k++) g.tube([0, 1.13, 0.30 + k * 0.06], [0, 1.13, 0.325 + k * 0.06], 0.054, G, 10);
  for (const s of S2) g.tube([s * 0.055, 1.02, -0.4], [s * 0.055, 1.18, -0.42], 0.016, M.black, 6); g.box(0.24, 1.0, 0.0, 0.2, 0.22, 0.34, M.armour, { r: 0.01 }); g.path([[0.16, 1.14, 0.02], [0.1, 1.17, 0.02], [0.05, 1.14, 0.02]], 0.03, { ...M.lampS, k: 2, m: 0.9, r: 0.3, c: [0.42, 0.28, 0.10] }, 6);
  g.hex([[-0.62, 0.62, 0.36], [-0.06, 0.62, 0.36], [-0.56, 1.52, 0.28], [-0.06, 1.62, 0.28], [-0.62, 0.62, 0.375], [-0.06, 0.62, 0.375], [-0.56, 1.52, 0.295], [-0.06, 1.62, 0.295]], A, { r: 0.004 }); g.hex([[0.06, 0.62, 0.36], [0.62, 0.62, 0.36], [0.06, 1.62, 0.28], [0.56, 1.52, 0.28], [0.06, 0.62, 0.375], [0.62, 0.62, 0.375], [0.06, 1.62, 0.295], [0.56, 1.52, 0.295]], A, { r: 0.004 });
}
export function sentry(g) { // remote turret hanging from the structure; pivots at the origin, muzzles +Z and down
  const G = M.gun, A = M.grey; g.tube([0, 0.5, 0], [0, 0.12, 0], 0.17, G, 14); g.box(0, 0, 0, 0.62, 0.36, 0.72, A, { r: 0.04 }); g.box(0, -0.02, 0.38, 0.22, 0.2, 0.06, G, { r: 0.02 }); g.box(0, 0.02, 0.42, 0.10, 0.07, 0.03, M.lampR, { r: 0.01 });
  for (const s of S2) { g.box(s * 0.44, -0.03, 0.0, 0.22, 0.28, 0.62, A, { r: 0.03 }); g.tube([s * 0.44, -0.04, 0.28], [s * 0.44, -0.04, 0.45], 0.10, G, 12); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.tube([s * 0.44 + Math.cos(a) * 0.055, -0.04 + Math.sin(a) * 0.055, 0.42], [s * 0.44 + Math.cos(a) * 0.055, -0.04 + Math.sin(a) * 0.055, 1.18], 0.017, G, 6); } g.tube([s * 0.44, -0.04, 0.95], [s * 0.44, -0.04, 1.0], 0.085, G, 12); g.tube([s * 0.44, -0.03, -0.30], [s * 0.44, -0.03, -0.62], 0.17, A, 14); }
}
export function searchlight(g) { const G = M.gun; g.tube([0, -0.75, 0], [0, -0.5, 0], 0.16, G, 12); g.path([[-0.52, 0, 0], [-0.52, -0.5, 0], [0.52, -0.5, 0], [0.52, 0, 0]], 0.035, G, 7); g.tube([0, 0, -0.32], [0, 0, 0.30], 0.40, M.grey, 24, { r2: 0.46 }); g.tube([0, 0, 0.29], [0, 0, 0.34], 0.49, G, 24); g.tube([0, 0, 0.30], [0, 0, 0.345], 0.44, M.lampF, 24); for (let k = 0; k < 5; k++) g.box(0, 0, -0.36 - k * 0.05, 0.5 - k * 0.04, 0.5 - k * 0.04, 0.018, G, { r: 0.004 }); }
export function wire(g, x0, y, z0, z1, r = 0.34) { const n = Math.round((z1 - z0) * 3.2 * 14); let p = null; for (let i = 0; i <= n; i++) { const a = i / 14 * 6.283, z = z0 + (z1 - z0) * i / n, q = [x0 + Math.cos(a) * r, y + r + Math.sin(a) * r, z + Math.sin(a * 0.5) * 0.06]; if (p) g.tube(p, q, 0.0042, M.steel, 3, { caps: false }); p = q; } }
