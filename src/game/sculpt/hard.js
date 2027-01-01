// Things that are made in a factory: webbing, cable, buckles, a helmet, a lamp. They are built edge by edge
// instead of being squeezed out of a distance field, so their edges stay straight and their rims catch light.
// Every piece: { pos, nrm, idx, mat, bones, ex }. Skin weights, occlusion and packing happen in build.js.
import * as THREE from 'three';
import { evalSDF, onSurface, mix } from './forms.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// flat vertex grid -> piece; normals averaged over faces meeting at less than a sharp angle
function finish(P, T, o) {
  const pos = [], nrm = [], idx = [], fn = [], at = P.map(() => []); T.forEach((t, k) => { const [a, b, c] = t.map((i) => P[i]), n = b.clone().sub(a).cross(c.clone().sub(a)); fn.push(n); for (const i of t) at[i].push(k); });
  const cosA = Math.cos((o.crease ?? 38) * Math.PI / 180), un = fn.map((n) => n.clone().normalize()), key = new Map(); T.forEach((t, k) => { if (fn[k].lengthSq() < 1e-20) return; for (const i of t) { const n = V(0, 0, 0); for (const q of at[i]) if (un[q].dot(un[k]) > cosA) n.add(fn[q]); n.normalize(); const s = i + ':' + [n.x, n.y, n.z].map((v) => Math.round(v * 40)).join(); let v = key.get(s); if (v === undefined) { v = pos.length / 3; key.set(s, v); pos.push(P[i].x, P[i].y, P[i].z); nrm.push(n.x, n.y, n.z); } idx.push(v); } });
  return { pos, nrm, idx, mat: o.mat, bones: o.bones, ex: o.ex };
}
const quad = (T, a, b, c, d) => { T.push([a, b, c], [a, c, d]); };
const frame = (t, n) => { const x = V(0, 0, 0).crossVectors(t, n).normalize(); return [x, V(0, 0, 0).crossVectors(x, t).normalize()]; };
// where a strap runs: dropped on to the surface, then pulled tight over the hollows
export function lay(prims, pts, step = 0.011, tight = 10) {
  const S = []; for (let i = 0; i + 1 < pts.length; i++) { const [a, da, fa = 0.35] = pts[i], [b, db, fb = 0.35] = pts[i + 1], n = Math.max(1, Math.ceil(a.distanceTo(b) / step)); for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) S.push(onSurface(prims, mix(a, b, k / n), mix(da, db, k / n).normalize(), fa + (fb - fa) * k / n)); }
  const e = 0.01; for (let it = 0; it < tight; it++) for (let i = 1; i < S.length - 1; i++) { const m = mix(S[i - 1].p, S[i + 1].p, 0.5), d = m.sub(S[i].p), o = d.dot(S[i].n); S[i].p.addScaledVector(d, 0.35).addScaledVector(S[i].n, o > 0 ? o * 0.3 : -o * 0.35); const q = evalSDF(prims, S[i].p.x, S[i].p.y, S[i].p.z); if (q < 0.0008) S[i].p.addScaledVector(S[i].n, Math.min(0.006, 0.0008 - q)); }
  for (let it = 0; it < 6; it++) for (let i = 1; i < S.length - 1; i++) S[i].n.add(S[i - 1].n).add(S[i + 1].n).normalize(); void e; return S;
}
// webbing: two rolled edges and a flat middle
export function ribbon(S, w, th, o) {
  const pf = [[-w, 0], [-w, th * 0.62], [-w * 0.965, th], [-w * 0.86, th], [-w * 0.80, th * 0.74], [0, th * 0.78], [w * 0.80, th * 0.74], [w * 0.86, th], [w * 0.965, th], [w, th * 0.62], [w, 0]], P = [], T = [], m = pf.length, lift = o.lift ?? 0;
  S.forEach((s, i) => { const t = (S[i + 1] || s).p.clone().sub((S[i - 1] || s).p).normalize(), [x, z] = frame(t, s.n), k = o.taper?.(i / (S.length - 1)) ?? 1; for (const [u, v] of pf) P.push(s.p.clone().addScaledVector(x, u * k).addScaledVector(z, v + lift)); });
  for (let i = 0; i + 1 < S.length; i++) for (let k = 0; k + 1 < m; k++) quad(T, i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k); for (let k = 1; k + 1 < m; k++) { T.push([0, k + 1, k]); const q = (S.length - 1) * m; T.push([q, q + k, q + k + 1]); }
  return finish(P, T, { crease: 50, ...o });
}
export function tube(pts, r, o) {
  const C = new THREE.CatmullRomCurve3(pts), n = o.seg ?? Math.max(4, Math.ceil(C.getLength() / 0.008)), m = o.sides ?? 8, P = [], T = []; let x = null; for (let i = 0; i <= n; i++) { const p = C.getPointAt(i / n), t = C.getTangentAt(i / n); if (!x) x = frame(t, Math.abs(t.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0))[0]; x.addScaledVector(t, -x.dot(t)).normalize(); const z = V(0, 0, 0).crossVectors(x, t); for (let k = 0; k < m; k++) { const a = k / m * Math.PI * 2; P.push(p.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(z, Math.sin(a) * r)); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) quad(T, i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k); return finish(P, T, { crease: 60, ...o });
}
// turned parts: profile of [distance along the axis, radius] from a along dir
export function lathe(a, dir, prof, o) {
  const d = dir.clone().normalize(), [x, z] = frame(d, Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)), m = o.sides ?? 28, P = [], T = []; for (const [h, r] of prof) for (let k = 0; k < m; k++) { const t = k / m * Math.PI * 2, q = r * (o.shape?.(t, h) ?? 1); P.push(a.clone().addScaledVector(d, h).addScaledVector(x, Math.cos(t) * q).addScaledVector(z, Math.sin(t) * q)); }
  for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < m; k++) quad(T, i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k); return orient(P, T, { crease: 32, ...o }, a.clone().addScaledVector(d, prof[prof.length - 1][0] / 2));
}
function orient(P, T, o, c) { let s = 0; for (const [a, b, q] of T) { const n = P[b].clone().sub(P[a]).cross(P[q].clone().sub(P[a])); s += n.dot(P[a].clone().sub(c)); } if (s < 0) for (const t of T) [t[1], t[2]] = [t[2], t[1]]; return finish(P, T, o); }
// box with rounded edges; puff: how far the faces swell, for filled pouches
export function rbox(c, hx, hy, hz, r, B, o) {
  const P = [], T = [], n = o.n ?? 2, m = 2 * n + 2, h = [hx, hy, hz], g = (k, H) => { const i = k <= n ? k : k - n - 1, a = i / n * Math.PI / 4; return k <= n ? [-(H - r), -Math.tan(Math.PI / 4 - a)] : [H - r, Math.tan(a)]; }, puff = o.puff ?? 0;
  for (let f = 0; f < 6; f++) { const ax = f >> 1, sg = f & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3, b = P.length, K = []; for (let i = 0; i < m; i++) { K.push(i); if (i === n && puff) K.push(-1); } const L = K.length, pt = (i, H) => i < 0 ? [0, 0] : g(i, H);
    for (const i of K) for (const j of K) { const [cu, tu] = pt(i, h[u]), [cv, tv] = pt(j, h[v]), d = [0, 0, 0]; d[ax] = sg; d[u] = tu; d[v] = tv; const l = Math.hypot(...d), q = [0, 0, 0]; q[ax] = sg * (h[ax] - r); q[u] = cu; q[v] = cv; for (let k = 0; k < 3; k++) q[k] += d[k] / l * r; if (puff) q[ax] += sg * puff * (1 - (q[u] / h[u]) ** 2) * (1 - (q[v] / h[v]) ** 2); const p = V(...q); if (B) p.applyMatrix3(B); P.push(p.add(c)); }
    for (let i = 0; i + 1 < L; i++) for (let j = 0; j + 1 < L; j++) { const a = b + i * L + j; if (sg > 0) quad(T, a, a + L, a + L + 1, a + 1); else quad(T, a, a + 1, a + L + 1, a + L); } }
  const map = new Map(), id = P.map((p, i) => { const k = [p.x, p.y, p.z].map((v) => Math.round(v * 2e5)).join(); if (!map.has(k)) map.set(k, i); return map.get(k); }); return finish(P, T.map((t) => t.map((i) => id[i])).filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]), { crease: 50, ...o });
}
// a miner's helmet: shell with three pressed ribs, a rolled rim all round and a short peak
export function helmet(at, o) {
  const P = [], T = [], M = 72, rows = [], g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const R = 30; for (let i = 0; i <= R; i++) rows.push(['o', i / R]); for (const q of [0.25, 0.5, 0.75, 1]) rows.push(['r', q]); for (let i = 0; i <= 10; i++) rows.push(['i', i / 10]);
  for (const [kind, q] of rows) for (let k = 0; k < M; k++) {
    const t = k / M * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), peak = Math.max(0, c) ** 5, e = Math.pow(Math.pow(Math.abs(s), 2.25) + Math.pow(Math.abs(c), 2.25), -1 / 2.25), outs = (f, d) => { const ph = f * Math.PI / 2, rr = Math.sin(ph) ** 0.92; let x = s * rr * (0.1085 - d) * e, z = c * rr * (0.1290 - d) * e, y = Math.cos(ph) * (0.0985 - d); if (d === 0) { const rib = (g(x, 0, 0.0068) + g(Math.abs(x), 0.0270, 0.0056)) * sm(0.985, 0.86, f) * sm(-1.1, -0.35, z / 0.129 * 1.0) * 1.0; y += rib * 0.0042 * Math.cos(ph); z += rib * 0.0042 * Math.sin(ph) * Math.sign(c) * Math.abs(c); } const fl = sm(0.90, 1.0, f) * (0.0075 + peak * 0.040); x += s * fl * (1 - peak * 0.5); z += c * fl; y -= sm(0.94, 1, f) * (0.0020 + peak * 0.0080); return V(x, y, z); };
    let p; if (kind === 'o') p = outs(q, 0); else if (kind === 'r') { const a = outs(1, 0), ang = q * Math.PI; p = a.add(V(s * Math.sin(ang) * 0.0024, -(1 - Math.cos(ang)) * 0.0022, c * Math.sin(ang) * 0.0024)); } else { p = outs(1 - q * 0.9, 0.0034); if (q === 0) { const a = outs(1, 0); p = V(a.x - s * 0.002, a.y - 0.0044, a.z - c * 0.002); } } P.push(at(p.x, p.y, p.z));
  }
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < M; k++) quad(T, i * M + k, (i + 1) * M + k, (i + 1) * M + (k + 1) % M, i * M + (k + 1) % M); return finish(P, T.filter((t) => P[t[0]].distanceToSquared(P[t[1]]) > 1e-12 && P[t[1]].distanceToSquared(P[t[2]]) > 1e-12 && P[t[0]].distanceToSquared(P[t[2]]) > 1e-12), { crease: 55, ...o });
}
export { V, frame };
export const meshOf = (P, T, o) => finish(P, T.filter((t) => P[t[0]].distanceToSquared(P[t[1]]) > 1e-12 && P[t[1]].distanceToSquared(P[t[2]]) > 1e-12 && P[t[0]].distanceToSquared(P[t[2]]) > 1e-12), o);
// curved plate: bent round an axis (arc half angle au at radius R), domed along the other way, with a rolled edge.
// c: centre of the plate, M: basis (x across, y along, z outwards)
export function plate(c, M, hx, hy, th, o = {}) {
  const P = [], T = [], nu = o.nu ?? 14, nv = o.nv ?? 12, R = o.R ?? 1e3, dome = o.dome ?? 0, cut = o.corner ?? 0.25, L = []; for (const [inn, d] of [[1, 0], [0.965, 1], [0, 1]]) void inn, d;
  const prof = [[1, 0], [1, 0.55], [0.985, 0.88], [0.955, 1]], f = (u, v, d) => { const su = Math.sign(u), sv = Math.sign(v); let a = Math.abs(u), b = Math.abs(v); const k = Math.max(0, a + b - (2 - cut)); a -= k / 2; b -= k / 2; const X = su * a * hx * (1 + (o.taper ?? 0) * v), Y = sv * b * hy, an = X / R, z = R * (Math.cos(an) - 1) - dome * (Y / hy) ** 2 * hy + (o.rib ? o.rib(u, v) : 0) * (d > 0.99 ? 1 : 0), x = R * Math.sin(an); return V(x + Math.sin(an) * th * d, Y, z + Math.cos(an) * th * d).applyMatrix3(M).add(c); };
  const top = P.length; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f((i / nu * 2 - 1) * 0.955, (j / nv * 2 - 1) * 0.955, 1)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = top + j * (nu + 1) + i; quad(T, a, a + 1, a + nu + 2, a + nu + 1); }
  const ring = []; for (let i = 0; i < nu; i++) ring.push([i / nu * 2 - 1, -1]); for (let j = 0; j < nv; j++) ring.push([1, j / nv * 2 - 1]); for (let i = nu; i > 0; i--) ring.push([i / nu * 2 - 1, 1]); for (let j = nv; j > 0; j--) ring.push([-1, j / nv * 2 - 1]); const b0 = P.length, n = ring.length; for (const [s, d] of prof) for (const [u, v] of ring) P.push(f(u * s, v * s, d)); for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) quad(T, b0 + k * n + i, b0 + k * n + (i + 1) % n, b0 + (k + 1) * n + (i + 1) % n, b0 + (k + 1) * n + i);
  const map = new Map(), id = P.map((p, i) => { const k = [p.x, p.y, p.z].map((v) => Math.round(v * 1e5)).join(); if (!map.has(k)) map.set(k, i); return map.get(k); }); void L; return finish(P, T.map((t) => t.map((i) => id[i])).filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]), { crease: 48, ...o });
}
// a row of webbing sewn down at intervals, standing off between the stitches
export function molle(at, w, h, o) { const S = [], n = o.n ?? 6, K = n * 6; for (let i = 0; i <= K; i++) { const u = i / K * 2 - 1, l = Math.abs(Math.sin(i / 6 * Math.PI)) ** 0.7 * 0.0021; S.push({ p: at(u * w, 0, l), n: at(0, 0, 1).sub(at(0, 0, 0)).normalize() }); } return ribbon(S, h, 0.0013, o); }
