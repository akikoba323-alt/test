// Cloth that is really hung on the body. A tube of cloth, cut larger than what it covers, is pinned where a
// garment is sewn or cinched and left to gravity; it buckles against the body underneath and the folds it
// ends up with become the sculpted surface. Runs offline while a model is baked.
import { evalSDF, noise3 } from './forms.js';

const TAU = Math.PI * 2;
// o: y0 (bottom) y1 (top), cz(y), r(y, an) the cut, body: prims to hang on, loose(y, an) extra width, slack(y) extra
// length, pin(y, an) -> radius where the cloth is held, or undefined; seed, steps, stiff
export function drape(o) {
  const H = o.y1 - o.y0, cell = o.cell ?? 0.0075, nt = Math.round(H / cell) + 1, na = o.na ?? 128, n = nt * na, dy = H / (nt - 1), X = new Float64Array(n * 3), P = new Float64Array(n * 3), rb = new Float32Array(n), pin = new Float32Array(n).fill(NaN);
  const yOf = (i) => o.y1 - i * dy, at = (i, j) => i * na + ((j % na) + na) % na, skin = o.skin ?? 0.003;
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { // how far out the body reaches in every direction
    const y = yOf(i), a = j / na * TAU, s = Math.sin(a), c = Math.cos(a), cz = o.cz(y); let r = 0.36; for (let k = 0; k < 40 && r > 0.02; k++) { const d = evalSDF(o.body, s * r, y, cz + c * r); if (d < 0.0006) break; r -= Math.min(0.03, d * 0.9); } rb[at(i, j)] = Math.max(0.02, r) + skin;
  }
  for (let it = 0; it < (o.soft ?? 10); it++) { const G = rb.slice(); for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const v = at(i, j), u = Math.max(0, i - 1) * na + j, w = Math.min(nt - 1, i + 1) * na + j; rb[v] = (G[v] * 2 + G[at(i, j - 2)] + G[at(i, j + 2)] + G[u] + G[w]) / 6; } }   // cloth does not feel every muscle
  const LH = new Float32Array(n), LV = new Float32Array(n);
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) {
    const y = yOf(i), a = j / na * TAU, v = at(i, j), R = Math.max(o.r(y, a), rb[v] * (o.over ?? 1)), q = o.pin?.(y, a, rb[v], R), r = q ?? Math.max(rb[v] + 0.001, R + noise3(Math.sin(a) * 5 + (o.seed ?? 0), y * 7, Math.cos(a) * 5) * 0.010); if (q !== undefined) pin[v] = q;
    X[v * 3] = Math.sin(a) * r; X[v * 3 + 1] = y; X[v * 3 + 2] = o.cz(y) + Math.cos(a) * r;
    const a2 = (j + 1) / na * TAU, R2 = Math.max(o.r(y, a2), 0), k = (o.loose?.(y, a) ?? 1.06); LH[v] = Math.hypot(Math.sin(a2) * R2 - Math.sin(a) * o.r(y, a), Math.cos(a2) * R2 - Math.cos(a) * o.r(y, a)) * k; LV[v] = dy * (o.slack?.(y, a) ?? 1.05);
  }
  P.set(X);
  const stiff = o.stiff ?? 0.22, bend = o.bend ?? 0.10, g = (o.g ?? 9.8) * (1 / 90) ** 2, fixed = (v) => pin[v] === pin[v];
  const link = (a, b, L, pull, push) => { // strong against stretching, weak against being pushed together
    const A = a * 3, B = b * 3, x = X[B] - X[A], y = X[B + 1] - X[A + 1], z = X[B + 2] - X[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-9, e = d - L, k = (e > 0 ? pull : push) * e / d, fa = fixed(a), fb = fixed(b); if (fa && fb) return;
    const wa = fa ? 0 : fb ? 1 : 0.5, wb = 1 - wa; X[A] += x * k * wa; X[A + 1] += y * k * wa; X[A + 2] += z * k * wa; X[B] -= x * k * wb; X[B + 1] -= y * k * wb; X[B + 2] -= z * k * wb;
  };
  const wk = o.work, X0 = X.slice();   // the wearer turns and bends before he stands still, and the cloth remembers
  for (let s = 0, S = o.steps ?? 260; s < S; s++) {
    if (wk) { const q = s / S, e = Math.max(0, 1 - q / 0.72), tw = wk.twist * (Math.sin(q * 19) * e * 2.2 + (wk.rest ?? 0.6)), up = wk.bend * e * (0.5 + 0.5 * Math.sin(q * 31 + 1)) + (wk.slump ?? 0), sd = wk.bend * e * Math.sin(q * 23); for (let v = 0; v < n; v++) if (fixed(v)) { const A = v * 3, k = (o.y1 - X0[A + 1]) / H, cz = o.cz(X0[A + 1]), c = Math.cos(tw * k), q2 = Math.sin(tw * k), x = X0[A], z = X0[A + 2] - cz; X[A] = P[A] = x * c + z * q2; X[A + 2] = P[A + 2] = cz - x * q2 + z * c; X[A + 1] = P[A + 1] = X0[A + 1] + k * k * (up + sd * x * 6); } }
    const damp = s > S * 0.7 ? 0.90 : 0.975;
    for (let v = 0; v < n; v++) { if (fixed(v)) continue; for (let k = 0; k < 3; k++) { const q = v * 3 + k, now = X[q]; X[q] += (now - P[q]) * damp - (k === 1 ? g : 0); P[q] = now; } }
    for (let it = 0; it < 7; it++) {
      for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) {
        const v = at(i, j); link(v, at(i, j + 1), LH[v], 0.9, stiff); if (i + 1 < nt) { link(v, v + na, LV[v], 0.9, stiff); const D = Math.hypot(LH[v], LV[v]); link(v, at(i + 1, j + 1), D, 0.25, 0.04); link(at(i, j + 1), v + na, D, 0.25, 0.04); }
        link(v, at(i, j + 3), LH[v] * 2.86, 0, bend); if (i + 3 < nt) link(v, v + na * 3, LV[v] * 2.86, 0, bend);
      }
    }
    for (let v = 0; v < n; v++) { // the body pushes back; cloth rubs against it
      if (fixed(v)) continue; const A = v * 3, y = Math.min(o.y1, Math.max(o.y0, X[A + 1])); X[A + 1] = Math.max(o.y0 - 0.002, X[A + 1]); const cz = o.cz(y), x = X[A], z = X[A + 2] - cz, r = Math.hypot(x, z) || 1e-6, fi = (o.y1 - y) / dy, i = Math.min(nt - 2, fi | 0), ti = fi - i; let fj = Math.atan2(x, z) / TAU * na; if (fj < 0) fj += na; const j = fj | 0, tj = fj - j;
      const R = (rb[at(i, j)] * (1 - tj) + rb[at(i, j + 1)] * tj) * (1 - ti) + (rb[at(i + 1, j)] * (1 - tj) + rb[at(i + 1, j + 1)] * tj) * ti; if (r < R) { const k = R / r; X[A] *= k; X[A + 2] = cz + z * k; for (let q = 0; q < 3; q++) P[A + q] += (X[A + q] - P[A + q]) * (o.rub ?? 0.55); }
    }
  }
  // the outermost layer, read back as a radius for every height and direction
  const un = (y) => { const sl = wk?.slump ?? 0; if (!sl) return y; let k = (o.y1 - y) / H; for (let i = 0; i < 6; i++) k = (o.y1 - y + k * k * sl) / H; return o.y1 - k * H; };   // stand straight again
  const F = new Float32Array(n).fill(-1), put = (x, y0, z) => { const y = un(y0), cz = o.cz(Math.min(o.y1, Math.max(o.y0, y))), i = Math.round((o.y1 - y) / dy), r = Math.hypot(x, z - cz); if (i < 0 || i >= nt) return; let j = Math.round(Math.atan2(x, z - cz) / TAU * na); const v = at(i, j); if (r > F[v]) F[v] = r; };
  for (let i = 0; i + 1 < nt; i++) for (let j = 0; j < na; j++) { const a = at(i, j) * 3, b = at(i, j + 1) * 3, c = at(i + 1, j) * 3, d = at(i + 1, j + 1) * 3; for (let u = 0; u < 1; u += 0.25) for (let w = 0; w <= 1; w += 0.25) { const q = [0, 1, 2].map((k) => (X[a + k] * (1 - u) + X[b + k] * u) * (1 - w) + (X[c + k] * (1 - u) + X[d + k] * u) * w); put(q[0], q[1], q[2]); } }
  for (let it = 0; it < 30; it++) for (let v = 0; v < n; v++) if (F[v] < 0) { const i = (v / na) | 0, j = v % na; let s = 0, c = 0; for (const u of [at(i, j - 1), at(i, j + 1), i ? v - na : v, i + 1 < nt ? v + na : v]) if (F[u] > 0) { s += F[u]; c++; } if (c) F[v] = s / c; }
  for (let it = 0; it < (o.blur ?? 1); it++) { const G = F.slice(); for (let i = 1; i + 1 < nt; i++) for (let j = 0; j < na; j++) { const v = at(i, j); F[v] = G[v] * 0.5 + (G[at(i, j - 1)] + G[at(i, j + 1)] + G[v - na] + G[v + na]) * 0.125; } }
  const f = (y, a) => { const fi = Math.min(nt - 1.001, Math.max(0, (o.y1 - y) / dy)), i = fi | 0, t = fi - i; let fj = a / TAU * na; fj -= Math.floor(fj / na) * na; const j = fj | 0, u = fj - j; return (F[at(i, j)] * (1 - u) + F[at(i, j + 1)] * u) * (1 - t) + (F[at(i + 1, j)] * (1 - u) + F[at(i + 1, j + 1)] * u) * t; };
  return f;
}
