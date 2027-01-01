// Cloth that is really hung on the body. A tube of cloth, cut larger than what it covers, is pinned where a
// garment is sewn or cinched and left to gravity; it buckles against the body underneath and the folds it
// ends up with become the sculpted surface. First with a coarse weave, then twice again with a finer one, so
// big folds carry small ones. Runs offline while a model is baked.
import { evalSDF, noise3 } from './forms.js';

const TAU = Math.PI * 2, { sqrt, sin, cos, round } = Math;
// o: y0 (bottom) y1 (top), cz(y), r(y, an) the cut, body: prims to hang on (or reach(y, an) -> how far it reaches),
// loose(y, an) extra width, slack(y) extra length, pin(y, an) -> radius where the cloth is held, or undefined; seed,
// steps, stiff, levels: how many times the weave is halved, crisp: extra cloth added at each finer level
export function drape(o) {
  const H = o.y1 - o.y0, skin = o.skin ?? 0.003, wk = o.work; let cell = o.cell ?? 0.0075, na = o.na ?? 128, nt, n, dy, X, P, X0, rb, pin, LH, LV, at; const yOf = (i) => o.y1 - i * dy, fixed = (v) => pin[v] === pin[v], cz0 = o.cz || (() => 0);
  const reach = o.reach || ((y, a) => { const s = sin(a), c = cos(a), cz = cz0(y); let r = 0.36; for (let k = 0; k < 40 && r > 0.02; k++) { const d = evalSDF(o.body, s * r, y, cz + c * r); if (d < 0.0006) break; r -= Math.min(0.03, d * 0.9); } return Math.max(0.02, r); });
  const grid = (c, m) => { cell = c; na = m; nt = round(H / cell) + 1; n = nt * na; dy = H / (nt - 1); at = (i, j) => i * na + ((j % na) + na) % na; };
  const weave = () => { // the cut of the cloth: how long every thread is at rest, and where it is held
    pin = new Float32Array(n).fill(NaN); LH = new Float32Array(n); LV = new Float32Array(n); for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const y = yOf(i), a = j / na * TAU, a2 = (j + 1) / na * TAU, v = at(i, j), R0 = o.r(y, a), R2 = o.r(y, a2), q = o.pin?.(y, a, rb[v], Math.max(R0, rb[v] * (o.over ?? 1))); if (q !== undefined) pin[v] = q; LH[v] = Math.hypot(sin(a2) * R2 - sin(a) * R0, cos(a2) * R2 - cos(a) * R0) * (o.loose?.(y, a) ?? 1.06); LV[v] = dy * (o.slack?.(y, a) ?? 1.05); }
  };
  grid(cell, na); rb = new Float32Array(n); for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) rb[at(i, j)] = reach(yOf(i), j / na * TAU) + skin;   // how far out the body reaches in every direction
  for (let it = 0; it < (o.soft ?? 10); it++) { const G = rb.slice(); for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const v = at(i, j); rb[v] = (G[v] * 2 + G[at(i, j - 2)] + G[at(i, j + 2)] + G[Math.max(0, i - 1) * na + j] + G[Math.min(nt - 1, i + 1) * na + j]) / 6; } }   // cloth does not feel every muscle
  weave(); X = new Float32Array(n * 3);
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const y = yOf(i), a = j / na * TAU, v = at(i, j), R = Math.max(o.r(y, a), rb[v] * (o.over ?? 1)), r = fixed(v) ? pin[v] : Math.max(rb[v] + 0.001, R + noise3(sin(a) * 5 + (o.seed ?? 0), y * 7, cos(a) * 5) * 0.010); X[v * 3] = sin(a) * r; X[v * 3 + 1] = y; X[v * 3 + 2] = cz0(y) + cos(a) * r; }
  const settle = (S, lv) => {
    P = X.slice(); X0 = X.slice(); if (!lv) grid.x0 = X0; const stiff = (o.stiff ?? 0.22) * (lv ? 0.45 : 1), bend = (o.bend ?? 0.10) * (lv ? 1.1 : 1), g = (o.g ?? 9.8) * (1 / 90) ** 2;
    const wa = new Float32Array(n); for (let v = 0; v < n; v++) wa[v] = fixed(v) ? 0 : 1;
    const link = (a, b, L, pull, push) => { // strong against stretching, weak against being pushed together
      const fa = wa[a], fb = wa[b], w = fa + fb; if (w === 0) return; const A = a * 3, B = b * 3, x = X[B] - X[A], y = X[B + 1] - X[A + 1], z = X[B + 2] - X[A + 2], d = sqrt(x * x + y * y + z * z) || 1e-9, e = d - L, k = (e > 0 ? pull : push) * e / (d * w), p = k * fa, q = k * fb; X[A] += x * p; X[A + 1] += y * p; X[A + 2] += z * p; X[B] -= x * q; X[B + 1] -= y * q; X[B + 2] -= z * q; };
    for (let s = 0; s < S; s++) {
      if (wk && !lv) { // the wearer turns and bends before he stands still, and the cloth remembers
        const q = s / S, e = Math.max(0, 1 - q / 0.72), tw = wk.twist * (sin(q * 19) * e * 2.2 + (wk.rest ?? 0.6)), up = wk.bend * e * (0.5 + 0.5 * sin(q * 31 + 1)) + (wk.slump ?? 0), sd = wk.bend * e * sin(q * 23); for (let v = 0; v < n; v++) if (!wa[v]) { const A = v * 3, k = (o.y1 - X0[A + 1]) / H, cz = cz0(X0[A + 1]), c = cos(tw * k), q2 = sin(tw * k), x = X0[A], z = X0[A + 2] - cz; X[A] = P[A] = x * c + z * q2; X[A + 2] = P[A + 2] = cz - x * q2 + z * c; X[A + 1] = P[A + 1] = X0[A + 1] + k * k * (up + sd * x * 6) * (o.side ? 1 + o.side * X0[A + 2] : 1); } }
      const damp = lv ? 0.86 : s > S * 0.7 ? 0.90 : 0.975;
      for (let v = 0; v < n; v++) { if (!wa[v]) continue; for (let k = 0; k < 3; k++) { const q = v * 3 + k, now = X[q]; X[q] += (now - P[q]) * damp - (k === 1 ? g : 0); P[q] = now; } }
      for (let it = 0; it < (lv ? 5 : 7); it++) for (let i = 0; i < nt; i++) { const row = i * na, dn = i + 1 < nt, d3 = i + 3 < nt; for (let j = 0; j < na; j++) {
        const v = row + j, h = j + 1 < na ? v + 1 : row; link(v, h, LH[v], 0.9, stiff); if (dn) { link(v, v + na, LV[v], 0.9, stiff); const D = sqrt(LH[v] * LH[v] + LV[v] * LV[v]); link(v, h + na, D, 0.25, 0.04); link(h, v + na, D, 0.25, 0.04); }
        link(v, row + (j + 3) % na, LH[v] * 2.86, 0, bend); if (d3) link(v, v + na * 3, LV[v] * 2.86, 0, bend); } }
      for (let v = 0; v < n; v++) { // the body pushes back; cloth rubs against it
        if (!wa[v]) continue; const A = v * 3, y = Math.min(o.y1, Math.max(o.y0, X[A + 1])); X[A + 1] = Math.max(o.y0 - 0.002, X[A + 1]); const cz = cz0(y), x = X[A], z = X[A + 2] - cz, r = sqrt(x * x + z * z) || 1e-6, fi = (o.y1 - y) / dy, i = Math.min(nt - 2, fi | 0), ti = fi - i; let fj = Math.atan2(x, z) / TAU * na; if (fj < 0) fj += na; const j = Math.min(na - 1, fj | 0), tj = fj - j, j1 = (j + 1) % na, r0 = i * na, r1 = r0 + na;
        const R = (rb[r0 + j] * (1 - tj) + rb[r0 + j1] * tj) * (1 - ti) + (rb[r1 + j] * (1 - tj) + rb[r1 + j1] * tj) * ti; if (r < R) { const k = R / r; X[A] *= k; X[A + 2] = cz + z * k; for (let q = 0; q < 3; q++) P[A + q] += (X[A + q] - P[A + q]) * (o.rub ?? 0.55); }
      }
    }
  };
  settle(o.steps ?? 260, 0);
  for (let lv = 1; lv <= (o.levels ?? 0); lv++) { // a finer weave takes over the shape and finds its own small folds
    const X1 = X, rb1 = rb, nt1 = nt, na1 = na; grid(cell / 2, na * 2); const C = [0, 1, 2].map((k) => { const F = new Float32Array(nt1 * na1); for (let v = 0; v < F.length; v++) F[v] = X1[v * 3 + k]; return F; }); X = new Float32Array(n * 3); rb = new Float32Array(n);
    for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const fi = i / (nt - 1) * (nt1 - 1), v = at(i, j); rb[v] = lerpGrid(rb1, nt1, na1, fi, j / 2); const nz = noise3(j * 0.31, i * 0.31, lv * 9 + (o.seed ?? 0)) * cell * 0.05; for (let k = 0; k < 3; k++) X[v * 3 + k] = lerpGrid(C[k], nt1, na1, fi, j / 2) + (k === 1 ? 0 : nz); }
    weave(); const cr = 1 + (o.crisp ?? 0.012) * lv; for (let v = 0; v < n; v++) { LH[v] *= cr; LV[v] *= cr; } settle(o.fine ?? 70, lv);
  }
  // the outermost layer, read back as a radius for every height and direction
  const un = (y) => { const sl = wk?.slump ?? 0; if (!sl) return y; let k = (o.y1 - y) / H; for (let i = 0; i < 6; i++) k = (o.y1 - y + k * k * sl) / H; return o.y1 - k * H; };   // stand straight again
  const F = new Float32Array(n).fill(-1), put = (x, y0, z) => { const y = un(y0), cz = cz0(Math.min(o.y1, Math.max(o.y0, y))), i = round((o.y1 - y) / dy), r = Math.hypot(x, z - cz); if (i < 0 || i >= nt) return; const v = at(i, round(Math.atan2(x, z - cz) / TAU * na)); if (r > F[v]) F[v] = r; };
  for (let i = 0; i + 1 < nt; i++) for (let j = 0; j < na; j++) { const a = at(i, j) * 3, b = at(i, j + 1) * 3, c = at(i + 1, j) * 3, d = at(i + 1, j + 1) * 3; for (let u = 0; u < 1; u += 0.25) for (let w = 0; w <= 1; w += 0.25) { const q = (k) => (X[a + k] * (1 - u) + X[b + k] * u) * (1 - w) + (X[c + k] * (1 - u) + X[d + k] * u) * w; put(q(0), q(1), q(2)); } }
  for (let it = 0; it < 40; it++) for (let v = 0; v < n; v++) if (F[v] < 0) { const i = (v / na) | 0, j = v % na; let s = 0, c = 0; for (const u of [at(i, j - 1), at(i, j + 1), i ? v - na : v, i + 1 < nt ? v + na : v]) if (F[u] > 0) { s += F[u]; c++; } if (c) F[v] = s / c; }
  const blur = (F, times) => { for (let it = 0; it < times; it++) { const G = F.slice(); for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const v = at(i, j); F[v] = G[v] * 0.5 + (G[at(i, j - 1)] + G[at(i, j + 1)] + G[i ? v - na : v] + G[i + 1 < nt ? v + na : v]) * 0.125; } } return F; };
  // Where the cloth has folded over itself only the outer layer is seen, and its edge would stand as a cliff one cell wide.
  // Cloth lying on cloth has thickness and a soft roll: the step is filled from below (and worn down a little from
  // above) until nothing is steeper than `steep`
  if (o.steep) { const T = F.slice(), C = F.slice(), nb = [[0, 1], [1, 0], [1, 1], [1, -1]], pass = (A, sg) => { for (let it = 0; it < 3; it++) for (const rev of [0, 1]) for (let q = 0; q < nt; q++) { const i = rev ? nt - 1 - q : q; for (let w = 0; w < na + 6; w++) { const j = rev ? na + 5 - w : w, v = at(i, j); for (const [a, b] of nb) for (const e of [1, -1]) { const i2 = i + a * e; if (i2 < 0 || i2 >= nt) continue; const u = at(i2, j + b * e), d = o.steep * Math.hypot(a * dy, b * TAU / na * F[v]); if (sg > 0 ? A[u] - d > A[v] : A[u] + d < A[v]) A[v] = A[u] - sg * d; } } } return A; }; pass(T, 1); pass(C, -1); const k = o.fill ?? 0.7; for (let v = 0; v < n; v++) F[v] = T[v] * k + C[v] * (1 - k); blur(F, 2); }
  blur(F, o.levels ? 1 : o.blur ?? 1); const M = o.levels ? blur(F.slice(), o.smooth ?? round((0.0055 / cell) ** 2 * 4)) : F;   // M: what the mesh can carry. F - M: what is left for the surface detail
  return hung({ M, F, nt, na, y0: o.y0, y1: o.y1 });
}
function lerpGrid(F, nt0, na0, i, j) { const fi = Math.min(nt0 - 1.001, i), a = fi | 0, t = fi - a, b = j | 0, u = j - b, q = (k, l) => F[k * na0 + ((l % na0) + na0) % na0]; return (q(a, b) * (1 - u) + q(a, b + 1) * u) * (1 - t) + (q(a + 1, b) * (1 - u) + q(a + 1, b + 1) * u) * t; }
// a finished piece as a function: radius for a height and a direction
export function hung(d) { const dy = (d.y1 - d.y0) / (d.nt - 1), read = (T) => (y, a) => { let fj = a / TAU * d.na; fj -= Math.floor(fj / d.na) * d.na; return lerpGrid(T, d.nt, d.na, Math.max(0, (d.y1 - y) / dy), fj); }, f = read(d.M); f.full = read(d.F); f.y0 = d.y0; f.y1 = d.y1; f.data = d; return f; }
