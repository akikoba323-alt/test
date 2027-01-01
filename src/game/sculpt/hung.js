// A protective suit with nobody in it, hanging from a hook by the loop behind its collar.
import { drape } from './drape.js';
import { V, off, SIDES, sphere, ellipsoid, roundCone, roundBox, basisEuler, custom, cyl, noise3 } from './forms.js';
const ridge = (v) => { const a = 1 - Math.abs(v) * 1.7; return a > 0 ? a * a : 0; }, O = V(0, 0, 0);
export const HUNG = {
  name: 'hung',
  sculpt() {
    const p = [], b = ['chest'], add = (q) => p.push(q), S = (k, mat = 1) => ({ k, mat, bones: b }), F = (x, y, z) => off(O, x, y, z), T = [[0.86, 0.200, 0.062], [1.05, 0.196, 0.066], [1.25, 0.205, 0.070], [1.42, 0.190, 0.062], [1.50, 0.120, 0.050]];
    const at = (y) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const A = T[i], C = T[i + 1], t = Math.max(0, Math.min(1, (y - A[0]) / (C[0] - A[0]))); return [A[1] + (C[1] - A[1]) * t, A[2] + (C[2] - A[2]) * t]; }, el = (y, a, k = 1) => { const [x, z] = at(y); return k / Math.hypot(Math.sin(a) / x, Math.cos(a) / z); };
    const core = [custom([-0.26, 0.5, -0.12, 0.26, 1.54, 0.12], (x, y, z) => { const [a, b] = at(y); return (Math.hypot(x / (a * 0.90), z / (b * 0.45)) - 1) * b * 0.4; }, { k: 0.001, mat: 1, bones: ['chest'] })];
    const f = drape({ y0: 0.84, y1: 1.49, cz: () => 0, r: el, body: core, seed: 21, na: 132, cell: 0.009, soft: 2, slack: () => 1.05, loose: (y) => 1.05 + Math.max(0, 1.44 - y) * 0.16, stiff: 0.14, bend: 0.10, g: 1.2, rub: 0.5, blur: 2, work: { twist: 0.20, rest: 0.9, bend: 0.03, slump: 0.03 }, pin: (y, a, rb, R) => y > 1.474 ? R : Math.abs(Math.sin(a)) > 0.95 && y > 1.36 ? R : undefined });
    add(custom([-0.28, 0.82, -0.16, 0.28, 1.54, 0.16], (x, y, z) => { const a = Math.atan2(x, z); return Math.max((Math.hypot(x, z) - f(y, a)) * 0.5, 0.85 - y, y - 1.52); }, S(0.01)));
    for (const [, m] of SIDES) { add(roundCone(F(m * 0.165, 1.42, 0), F(m * 0.222, 1.16, 0.010), 0.050, 0.046, S(0.03))); add(roundCone(F(m * 0.222, 1.16, 0.010), F(m * 0.214, 0.88, 0.028), 0.046, 0.038, S(0.016))); add(cyl(F(m * 0.214, 0.865, 0.029), F(m * 0.213, 0.835, 0.030), 0.036, 0.004, S(0.002, 3))); add(roundCone(F(m * 0.085, 0.92, 0), F(m * 0.098, 0.52, 0.006), 0.078, 0.066, S(0.03))); add(roundCone(F(m * 0.098, 0.52, 0.006), F(m * 0.094, 0.20, 0.004), 0.066, 0.058, S(0.016))); add(cyl(F(m * 0.094, 0.175, 0.004), F(m * 0.094, 0.14, 0.004), 0.054, 0.004, S(0.002, 3))); }
    add(ellipsoid(F(0, 1.475, -0.030), 0.110, 0.085, 0.050, basisEuler(14, 0, 0), S(0.02))); add(ellipsoid(F(0, 1.55, -0.014), 0.072, 0.060, 0.040, null, S(0.03))); add(ellipsoid(F(0, 1.525, 0.030), 0.052, 0.050, 0.040, null, { op: 'sub', k: 0.012 })); add(roundBox(F(0.016, 1.16, 0.066), 0.018, 0.30, 0.006, 0.004, null, S(0.004))); void sphere; return p;
  },
  paint() {},
  displace(p) { if (p.y > 0.90 && Math.abs(p.x) < 0.17) return noise3(p.x * 20, p.y * 14, p.z * 20) * 0.0010; const an = Math.atan2(p.x, p.z); return ridge(noise3(p.x * 9, p.y * 3.2, p.z * 9)) * 0.010 + ridge(noise3(p.x * 7 + p.y * 3, p.y * 11, p.z * 7)) * 0.0060 + noise3(p.x * 14, p.y * 8, an) * 0.0030 - 0.003; },
  parts() { return [{ name: 'all', cell: 0.0075, bounds: [-0.32, 0.10, -0.14, 0.32, 1.66, 0.14] }]; },
};
