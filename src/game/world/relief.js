// What keeps one man breathing while another holds it: a small bottle on its side, a hose, and a rubber cup over the inlet of
// his mask. Built in the frame of the man who lies there (clip 19): his hips at the origin, his feet toward +Z.
import * as THREE from 'three';
import { Geo, MAT as M, rgb } from './geo.js';

const c = (r, g, b, o = {}) => ({ c: rgb(r, g, b), r: 0.45, m: 0, k: 10, w: 0.3, ...o });
// where the inlet is (sculpt/soldier.js, the canister on his left cheek), and the way it looks
export const INLET = { p: [0.086, 0.553, -0.476], d: [0.943, 0.128, 0.307] };
export function bottle(g) {
  const { p, d } = INLET, at = (k, x = 0, y = 0, z = 0) => [p[0] + d[0] * k + x, p[1] + d[1] * k + y, p[2] + d[2] * k + z], rubber = c(26, 27, 28, { r: 0.72 }), grey = c(112, 116, 112), white = c(186, 184, 174), brass = { ...M.steel, c: rgb(150, 126, 78), r: 0.32 }, dark = c(40, 42, 42);
  // the cup: a lip, a soft wall, a back plate with the hose coming out below
  g.tube(at(-0.012), at(0.004), 0.0490, rubber, 22); g.tube(at(0.004), at(0.022), 0.0455, rubber, 22); g.tube(at(0.022), at(0.030), 0.0380, dark, 18); g.tube(at(0.016, 0, -0.035, 0.010), at(0.016, 0.004, -0.066, 0.022), 0.0125, dark, 10);
  const way = new THREE.CatmullRomCurve3([at(0.016, 0.004, -0.062, 0.020), at(0.016, 0.016, -0.105, 0.035), [0.238, 0.392, -0.352], [0.318, 0.225, -0.322], [0.400, 0.050, -0.335], [0.480, 0.014, -0.410], [0.570, 0.020, -0.445], [0.625, 0.058, -0.424]].map((q) => new THREE.Vector3(...q))), H = way.getPoints(64).map((q) => q.toArray());
  g.path(H, 0.0098, rubber, 9); for (let i = 1; i < 64; i++) g.path([H[i], [0, 1, 2].map((a) => H[i][a] + (H[i + 1][a] - H[i][a]) * 0.45)], 0.0116, rubber, 9);   // ribbed
  // the bottle, its shoulder, valve, reducer with a dial, and the strap it was carried by
  const B = [0.640, 0.058, -0.400], Y = 0.45, dir = [Math.sin(Y), 0, Math.cos(Y)], b = (k, y = 0, s = 0) => [B[0] + dir[0] * k + dir[2] * s, B[1] + y, B[2] + dir[2] * k - dir[0] * s];
  g.tube(b(0.10), b(0.42), 0.0560, grey, 24); g.tube(b(0.42), b(0.435), 0.0500, grey, 24); g.tube(b(0.082), b(0.10), 0.0520, white, 24); g.tube(b(0.064), b(0.082), 0.0410, white, 24); g.tube(b(0.050), b(0.064), 0.0260, white, 18); g.tube(b(0.135), b(0.165), 0.0566, white, 24); g.tube(b(0.34), b(0.352), 0.0566, white, 24);
  g.tube(b(0.010), b(0.052), 0.0150, brass, 12); g.tube(b(0.022, 0, -0.030), b(0.022, 0, 0.034), 0.0120, brass, 10); g.tube(b(0.022, 0, 0.034), b(0.022, 0, 0.054), 0.0190, dark, 8); g.tube(b(0.018, 0.010), b(0.018, 0.046), 0.0075, brass, 8); g.tube(b(0.018, 0.040, -0.008), b(0.018, 0.044, 0.010), 0.0200, dark, 18); g.tube(b(0.018, 0.0445, 0.0105), b(0.018, 0.0446, 0.0112), 0.0165, white, 18); g.tube(b(-0.012), b(0.012), 0.0095, brass, 8);
  for (const k of [0.20, 0.30]) g.tube(b(k), b(k + 0.018), 0.0578, dark, 24);
}
export function relief(material) { const g = new Geo(12); bottle(g); return g.build(material); }
