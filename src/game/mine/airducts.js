// Cloth that the air holds up: the yellow duct of the mine as it leaves the gates, the torn curtain in the fan wall, rags.
// Every piece has its full shape and the one it falls into when nothing blows any more; they are mixed on the card.
import * as THREE from 'three';
import { MAT as M } from '../world/geo.js';
import { K, hs, n3, ss, mix, clamp, curve, cloth, lathe, tint } from './airkit.js';

const DUCT = { ...M.duct, w: 0.7 }, V = (p) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0);
// path: points of the middle line; hoops: how far apart the steel rings sit; ends: the lengths at both ends that stay open on their collars
export function duct(mat, g, gc, path, r, o = {}) {
  const P = curve(path, 400).map(V), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + P[i].distanceTo(P[i - 1])); const L = S[S.length - 1], at = (s) => { s = clamp(s, 0, L); let i = 1; while (i < S.length - 1 && S[i] < s) i++; return P[i - 1].clone().lerp(P[i], (s - S[i - 1]) / (S[i] - S[i - 1] || 1)); };
  const nh = Math.max(1, Math.round(L / (o.every ?? 1.15))), H = Array.from({ length: nh + 1 }, (_, i) => i / nh * L), nv = Math.round(L / 0.062), nu = 30, seed = o.seed ?? 1;
  // a frame that keeps its back to the roof, and turns with the cloth where it climbs
  const F = Array.from({ length: nv + 1 }, (_, j) => { const s = j / nv * L, p = at(s), T = at(s + 0.05).sub(at(s - 0.05)).normalize(), U = UP.clone().addScaledVector(T, -T.y), l = U.length(); return { s, p, T, U: l > 0.12 ? U.divideScalar(l) : null, flat: ss(0.25, 0.8, l) }; });
  for (let j = 1; j <= nv; j++) if (!F[j].U && F[j - 1].U) F[j].U = F[j - 1].U.clone().addScaledVector(F[j].T, -F[j - 1].U.dot(F[j].T)).normalize(); for (let j = nv - 1; j >= 0; j--) if (!F[j].U) F[j].U = F[j + 1].U.clone().addScaledVector(F[j].T, -F[j + 1].U.dot(F[j].T)).normalize(); for (const f of F) f.X = new THREE.Vector3().crossVectors(f.T, f.U).normalize();
  const shape = (u, v, s) => {
    const f = F[Math.round(v * nv)], w = u * K * 2, a = w <= K ? w : w - K * 2, aa = Math.abs(a), sg = Math.sign(a) || 1; let h = 0; while (h < nh - 1 && H[h + 1] < f.s) h++; const d = Math.min(f.s - H[h], H[h + 1] - f.s), t = (f.s - H[h]) / (H[h + 1] - H[h]), end = Math.min(f.s, L - f.s), open = ss(0.02, o.tight ?? 0.30, d) * ss(0.05, 0.35, end), mid = Math.sin(t * K);
    // full: round, a little waisted at the rings, drawn into small pleats beside them
    let R = r * (1 - 0.030 * Math.exp(-((d / 0.045) ** 2)) + 0.014 * mid) + Math.cos(w * 9 + seed) * 0.0035 * Math.exp(-d / 0.09) + n3(f.s * 1.9, w, 2, seed) * 0.005, x = Math.sin(w) * R, y = Math.cos(w) * R, z = 0;
    if (s === 0) { // empty: it hangs from its back like a wet sheet, the two sides lying against one another
      const arc = r * aa, n1 = n3(f.s * 2.3, arc * 2.6, 1, seed), n2 = n3(f.s * 6.0 + arc * 4.0, arc * 2.2, 3, seed), swing = (0.055 * Math.sin(f.s * 2.7 + seed * 1.7) + 0.05 * n3(f.s * 0.9, 0, 5, seed)) * (arc / (K * r)), th = 0.016 + 0.052 * Math.sin(Math.min(1, aa / K) * K) ** 0.8 * (0.55 + 0.45 * n1) * mix(1, 0.55, mid), Y = r - 0.085 * mid - arc * 0.90 - 0.03 * n1 * mid, Xh = sg * th + swing + n2 * 0.022 * ss(0, 0.5, arc / r);
      const Xv = Math.sin(w) * r * (1 - 0.62 * (0.7 + 0.3 * n1)), Yv = Math.cos(w) * r * (1.10 + 0.10 * n2) + 0.045 * Math.sin(f.s * 21 + Math.cos(w) * 1.6 + seed), hz = f.flat; x = mix(x, mix(Xv, Xh, hz), open); y = mix(y, mix(Yv, Y, hz), open); z = (1 - hz) * open * (-0.05 * (0.5 + 0.5 * Math.sin(f.s * 21 + 1.1))); }
    else if (s === 1) { const q = open * 0.009 * Math.sin(f.s * 7.5 + w * 2 + seed) ; x += Math.sin(w) * q; y += Math.cos(w) * q; }      // the shiver of it
    return [f.p.x + f.X.x * x + f.U.x * y + f.T.x * z, f.p.y + f.X.y * x + f.U.y * y + f.T.y * z, f.p.z + f.X.z * x + f.U.z * y + f.T.z * z];
  };
  const list = [{ nu, nv, wrap: true, m: DUCT, f: shape, side: o.side ?? 1, paint: (u, v, m) => { const f = F[Math.round(v * nv)]; let d = 9; for (const h of H) d = Math.min(d, Math.abs(f.s - h)); const k = 0.90 + 0.16 * hs(Math.floor(f.s / 1.15) + seed * 3); return d < 0.03 ? { ...m, c: m.c.map((q) => q * 0.62) } : { ...m, c: m.c.map((q) => q * k) }; } }];
  // rings, hooks and the wires they hang from
  H.forEach((s, i) => { const f = F[Math.round(s / L * nv)], e = [f.T.x, f.T.y, f.T.z], q = [f.p.x - e[0] * 0.013, f.p.y - e[1] * 0.013, f.p.z - e[2] * 0.013]; if ((i === 0 || i === nh) && o.open) return; lathe(gc, q, e, [[0, r * 0.985], [0, r + 0.010], [0.004, r + 0.013], [0.022, r + 0.013], [0.026, r + 0.010], [0.026, r * 0.985]], 30, { ...M.steelD, w: 0.8 }); if (f.flat > 0.5 && o.roof) { const t = f.p.clone().addScaledVector(f.U, r + 0.012), y1 = o.roof(f.p.z); g.path([[t.x, t.y, t.z], [t.x + 0.012, t.y + 0.022, t.z], [t.x - 0.004, t.y + 0.040, t.z], [t.x + (hs(i) - 0.5) * 0.05, y1, t.z + (hs(i * 3) - 0.5) * 0.05]], 0.0032, M.steelD, 5); } });
  const m = cloth(list, 2, mat); m.userData.noBake = o.bake !== true; m.userData.at = (s) => at(s); m.userData.len = L; return m;
}
// strips that hang from a rail and blow towards -z: each {x, w, y0, y1, z, m, bend, torn, lag}
export function strips(mat, list) {
  return cloth(list.map((q, k) => { const h = q.y1 - q.y0, nv = q.nv ?? Math.max(6, Math.round(h / 0.11)), nu = q.nu ?? 4, sd = k * 3.7 + (q.seed ?? 0); return { nu, nv, m: q.m, two: true, paint: q.paint, f: (u, v, s) => {
    const l = v * h, tear = q.torn ? (u - 0.5) * 0.0 : 0, e = v > 0.94 ? n3(u * 5, 0, 1, sd) * 0.05 * (q.ragged ?? 1) : 0, cup = Math.sin(u * K) * 0.018 + 0.012 * Math.sin(u * 9 + sd) * v, wv = 0.010 * n3(u * 2, v * 3, 2, sd); let x = q.x + (u - 0.5) * q.w * (1 - 0.06 * v) + 0.02 * Math.sin(sd) * v, y = q.y1 - l + e, z = q.z + cup + wv; void tear;
    const b = q.bend ?? 0.8;
    if (s === 0) { const a = b * (0.35 + 0.65 * v), c = (Math.sin(b) / b); void c; let yy = 0, zz = 0; const n = 12; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * v, th = b * (1 - Math.exp(-t * 2.2)) * 1.1; yy -= Math.cos(th) * h * v / n; zz -= Math.sin(th) * h * v / n; } y = q.y1 + yy + e * 0.6; z = q.z + zz + cup * 0.5; void a; }
    else if (s === 1) { z += 0.055 * (q.flap ?? 1) * v ** 1.2 * Math.sin(v * 5.5 + sd); x += 0.014 * v * Math.sin(v * 4 + sd); } else if (s === 2) { z += 0.055 * (q.flap ?? 1) * v ** 1.2 * Math.cos(v * 5.5 + sd); x += 0.014 * v * Math.cos(v * 4 + sd); } if (q.turn) { const c = Math.cos(q.turn), n = Math.sin(q.turn), dx = x - q.x, dz = z - q.z; return [q.x + dx * c + dz * n, y, q.z - dx * n + dz * c]; } return [x, y, z]; } }; }), 3, mat);
}
export { tint };
