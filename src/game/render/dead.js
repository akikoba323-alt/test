// How the infected look: one set of GLSL shared by the crowd and by the single actor who gets close.
// Everything is drawn in the bind pose and keyed by a per-person seed, so no two share a face, a
// shirt or a stain. Needs vn3() and scan().
import { FOLD_GLSL } from './fold.js';
export const PERSON_GLSL = /* glsl */ `
float pr(float s, float k) { return fract(sin(s * 12.9898 + k * 78.233) * 43758.5453); }
float bell(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }
// build and bone structure: moves the bind-pose vertex
vec3 person(vec3 p, vec3 n, float s) {
  float fat = pr(s, 2.0), f = (fat - 0.45) * 1.8; vec3 q = p - vec3(0.0, 1.605, 0.0); float ax = abs(p.x);
  if (q.y < -0.075) {
    float trunk = (1.0 - smoothstep(0.17, 0.25, ax)) * smoothstep(0.70, 0.86, p.y);
    p.xz += n.xz * trunk * (bell(p.y, 1.06, 0.17) * (max(0.0, f) * 0.050 + min(0.0, f) * 0.016) + f * 0.008) * (n.z > 0.0 ? 1.0 : 0.55);
    p += n * (1.0 - trunk) * f * 0.0065 * step(0.14, p.y);
    if (pr(floor(s * 64.0 + 0.5) / 64.0, 20.0) < 0.42) { float ta = dot(vec3(ax, p.yz) - vec3(0.3682, 1.2457, -0.0051), vec3(0.6363, -0.7064, 0.3090)) / 0.2551; p -= n * step(0.25, ax) * smoothstep(-0.36, -0.28, ta) * (1.0 - smoothstep(0.80, 0.92, ta)) * 0.0105; }  // bare arm under the short sleeve
  } else {
    float w = pr(s, 3.0) - 0.5, jw = pr(s, 4.0) - 0.5, nz = pr(s, 5.0) - 0.5, bz = pr(s, 6.0) - 0.5, ch = pr(s, 7.0) - 0.5, lg = pr(s, 8.0) - 0.5, hm = smoothstep(-0.075, -0.02, q.y);
    q.x *= 1.0 + hm * (w * 0.11 + jw * 0.26 * smoothstep(0.065, -0.02, q.y) + f * 0.05 * bell(q.y, 0.02, 0.05)); q.y *= 1.0 + hm * lg * 0.085;
    float fr = smoothstep(0.02, 0.06, q.z);
    vec3 d = (q - vec3(0.0, 0.066, 0.092)) / vec3(0.014, 0.022, 0.018); float g = exp(-dot(d, d)); q.z += g * nz * 0.014; q.x += sign(q.x) * g * smoothstep(0.0, 0.006, abs(q.x)) * (pr(s, 9.0) - 0.4) * 0.004; q.x += g * (pr(s, 10.0) - 0.5) * 0.006;
    q.z += fr * bell(q.y, 0.104, 0.012) * bz * 0.008; q.z += fr * bell(q.y, -0.035, 0.018) * ch * 0.014; q.y -= fr * bell(q.y, -0.035, 0.022) * max(0.0, ch) * 0.012;
    q.z -= fr * bell(q.y, 0.062, 0.020) * bell(abs(q.x), 0.045, 0.016) * max(0.0, -f) * 0.006;
    p = q + vec3(0.0, 1.605, 0.0);
  }
  return p;
}`;
export const DEAD_GLSL = /* glsl */ `
${FOLD_GLSL}
struct Dead { vec3 c; float r; float h; float wet; vec2 g; };
const vec3 FAX = vec3(0.6363, -0.7064, 0.3090);
vec3 cloth(float k, float v) { vec3 c = k < 0.16 ? vec3(0.44, 0.43, 0.39) : k < 0.30 ? vec3(0.050, 0.068, 0.115) : k < 0.42 ? vec3(0.17, 0.172, 0.17) : k < 0.52 ? vec3(0.072, 0.088, 0.060) : k < 0.61 ? vec3(0.155, 0.040, 0.036) : k < 0.72 ? vec3(0.024, 0.024, 0.027) : k < 0.81 ? vec3(0.17, 0.24, 0.31) : k < 0.91 ? vec3(0.19, 0.125, 0.065) : vec3(0.36, 0.27, 0.15); return c * (0.72 + 0.5 * v); }
// w0 skin, shirt, trousers, shoes | w1 hair, flesh, teeth, eye ; ex: eye, grime, blood, wound
Dead dead(vec3 bp, float s, vec4 w0, vec4 w1, vec4 ex, vec3 bn, float px, vec3 dx, vec3 dy) {
  s = floor(s * 64.0 + 0.5) / 64.0; Dead o; vec3 q = bp - vec3(0.0, 1.605, 0.0); float sg = s * 3.17, near = 1.0 - smoothstep(0.0012, 0.0060, px), fine = 1.0 - smoothstep(0.0004, 0.0016, px);
  float skn = w0.x, shirt = w0.y, pants = w0.z, shoe = w0.w, hair = w1.x, flesh = w1.y, teeth = w1.z, eye = w1.w, face = smoothstep(-0.075, -0.045, q.y);
  float n5 = vn3(bp * 5.0 + sg), n13 = vn3(bp * 13.0 + sg), n34 = vn3(bp * 34.0 + sg), n90 = vn3(bp * 90.0 + sg);
  o.h = 0.0; o.wet = 0.0;
  // ---- clothes: what each of them happened to be wearing
  float kind = pr(s, 20.0), ta = dot(vec3(abs(bp.x), bp.yz) - vec3(0.3682, 1.2457, -0.0051), FAX) / 0.2551, fore = step(0.30, abs(bp.x)) * skn;
  if (kind < 0.42) { float sl = step(0.22, abs(bp.x)) * shirt * smoothstep(-0.012, 0.0, ta + 0.34 + (n34 - 0.5) * 0.05); shirt -= sl; skn += sl; }   // short sleeves
  // the neck bite is not everybody's wound, and nobody's clothes tore in the same place
  float bite = step(0.52, pr(s, 41.0)); { float fx = flesh * (1.0 - face) * (1.0 - bite) * step(abs(bp.x), 0.26); flesh -= fx; skn += fx * step(1.470, bp.y + (n34 - 0.5) * 0.02); shirt += fx * (1.0 - step(1.470, bp.y + (n34 - 0.5) * 0.02)); ex.z *= 1.0 - (1.0 - bite) * 0.75 * smoothstep(0.15, 0.05, length(bp - vec3(0.075, 1.505, 0.02))) * step(0.03, bp.x); }
  float torn = 0.0; for (int i = 0; i < 2; i++) { float fi = float(i); if (pr(s, 50.0 + fi) < 0.45) continue; vec3 hc = vec3((pr(s, 52.0 + fi) - 0.5) * 0.44, 0.94 + pr(s, 54.0 + fi) * 0.52, pr(s, 56.0 + fi) < 0.65 ? 0.10 : -0.10); vec3 hd = (bp - hc) / (0.05 + 0.08 * pr(s, 58.0 + fi)); hd.y *= 0.55; torn = max(torn, 1.0 - length(hd)); }
  float rip = torn + (n13 - 0.5) * 0.55 + (n34 - 0.5) * 0.35 + (vn3(bp * vec3(150.0, 20.0, 20.0) + sg) - 0.5) * 0.18, hole = smoothstep(0.20, 0.20 + max(0.02, px * 9.0), rip) * step(0.01, torn) * shirt, lipc = smoothstep(0.02, 0.20, rip) * step(0.01, torn) * (1.0 - hole) * shirt;
  shirt -= hole; skn += hole; o.h -= hole * 0.0030; ex.z = max(ex.z, hole * (0.25 + 0.55 * pr(s, 60.0)));
  vec3 cs = cloth(pr(s, 22.0), pr(s, 23.0)), c2 = cloth(pr(s, 24.0), pr(s, 25.0)), cp = mix(vec3(0.030, 0.042, 0.072), vec3(0.16, 0.135, 0.095), step(0.55, pr(s, 26.0))); cp = mix(cp, vec3(0.026, 0.026, 0.029), step(0.78, pr(s, 27.0))) * (0.7 + 0.7 * pr(s, 28.0)); cp *= 1.0 + 0.9 * bell(bp.y, 0.55, 0.14) * smoothstep(0.02, 0.10, bp.z) * (0.4 + n13);
  { float sx = abs(length(bp.xz - vec2(sign(bp.x) * 0.095, 0.0)) * sign(abs(bp.x) - 0.095)), sd = abs(bp.z + 0.004), side = step(0.11, abs(bp.x)) * step(bp.y, 0.93); float sm = side * (1.0 - smoothstep(0.0006, 0.0022 + px, sd)); o.h -= pants * near * sm * 0.0011; cp *= 1.0 - sm * 0.45; vec2 pk = vec2(abs(bp.x) - 0.118, bp.y - 0.905); float pl = abs(pk.x * 0.83 + pk.y * 0.55), pm = step(0.03, bp.z) * step(abs(pk.y), 0.055) * (1.0 - smoothstep(0.0008, 0.0026 + px, pl)); o.h -= pants * near * pm * 0.0016; cp *= 1.0 - pm * 0.55; }
  { float cw = clamp(shirt + pants, 0.0, 1.0); vec3 fo = cw > 0.02 ? folds(bp, 0.0) : vec3(0.0); o.g = fo.xy * cw * 1.15; float sh2 = clamp(1.0 + min(fo.z, 0.0) * 150.0 + max(fo.z, 0.0) * 45.0, 0.45, 1.18); cs *= sh2; cp *= sh2; c2 *= sh2; }
  float rough = 0.9, front = step(0.0, bn.z) * step(abs(bp.x), 0.24) * step(bp.y, 1.56);
  if (kind > 0.42 && kind < 0.60) { // checked shirt with a button line
    vec3 g = abs(fract(vec3(bp.x, bp.y, abs(bp.x) * 0.6 - bp.y) * 11.0) - 0.5); float a = smoothstep(0.20, 0.24, g.x), b = smoothstep(0.20, 0.24, g.y); cs = mix(cs, c2, a * 0.5 + b * 0.5); cs = mix(cs, cs * 0.45, (1.0 - smoothstep(0.0, 0.03, abs(g.x - 0.40))) * 0.6);
    float bl = abs(bp.x - 0.012); cs *= 1.0 - front * (1.0 - smoothstep(0.0, 0.0022 + px, abs(bl - 0.014))) * 0.45; o.h -= front * (1.0 - smoothstep(0.0, 0.0022, abs(bl - 0.014))) * 0.0010 * shirt; float bt = length(vec2(bp.x - 0.012, (fract(bp.y * 10.5) - 0.5) / 10.5)); cs = mix(cs, vec3(0.5, 0.48, 0.42), front * (1.0 - smoothstep(0.0045, 0.0045 + px, bt))); o.h += front * (1.0 - smoothstep(0.003, 0.0055, bt)) * 0.0014 * shirt;
  } else if (kind > 0.60 && kind < 0.80) { // jacket hanging open
    float ed = 0.030 + (1.50 - bp.y) * 0.17 + (n13 - 0.5) * 0.016, d = abs(bp.x + 0.008) - ed, in1 = front * (1.0 - smoothstep(0.0, 0.0012 + px, d)); cs *= 0.62; cs = mix(cs, c2, in1); cs *= 1.0 - front * (1.0 - smoothstep(0.0, 0.010, abs(d - 0.001))) * 0.6; o.h += front * smoothstep(-0.006, 0.002, d) * 0.0045 * shirt; float zp = abs(d - 0.006); cs = mix(cs, vec3(0.20, 0.19, 0.17), front * (1.0 - smoothstep(0.0009, 0.0009 + px, zp)) * step(0.5, fract(bp.y * 260.0)) * fine); rough = mix(0.72, 0.9, in1);
  } else if (kind > 0.80) { float rb = sin(bp.y * 520.0 + n13 * 2.0); o.h += rb * 0.0006 * shirt * fine; cs *= 0.92 + 0.08 * rb * fine; }  // ribbed knit
  else if (kind < 0.10) cs = mix(cs, c2, smoothstep(0.46, 0.50, abs(fract(bp.y * 13.0) - 0.5) + 0.02));                                     // stripes
  float cl = clamp(shirt + pants, 0.0, 1.0); vec3 cc = (cs * shirt + cp * pants) / max(0.001, shirt + pants);
  cc *= 1.0 - lipc * 0.5; float lum = dot(cc, vec3(0.3, 0.6, 0.1)); cc = mix(vec3(lum), cc, 0.80); cc = mix(cc, vec3(0.055, 0.042, 0.028), clamp(ex.y * 0.35 + (n5 - 0.35) * 0.7 + smoothstep(1.0, 0.1, bp.y) * 0.45, 0.0, 0.82)); cc *= 0.75 + 0.5 * n13;
  // ---- skin: no blood moving under it any more
  float tn = pr(s, 30.0); vec3 sk = tn < 0.55 ? mix(vec3(0.270, 0.232, 0.178), vec3(0.225, 0.220, 0.175), pr(s, 31.0)) : tn < 0.80 ? vec3(0.170, 0.128, 0.092) : vec3(0.078, 0.056, 0.044);
  float crp = 0.5, warp = n13 * 0.16; { Scan K = scan(1, bp * vec3(1.0, 0.85, 1.0) + s * 0.3, bn, 0.34, dx, dy); crp = clamp(lumi(K.c), 0.3, 1.5); }
  sk = mix(sk, sk * vec3(0.66, 0.74, 0.66), smoothstep(0.42, 0.68, n5)); sk = mix(sk, sk * vec3(0.52, 0.34, 0.42) + vec3(0.010, 0.002, 0.008), smoothstep(0.52, 0.76, n13 + (n5 - 0.5) * 0.5) * 0.8);
  float vein = (1.0 - smoothstep(0.0, 0.050, abs(vn3(bp * vec3(19.0, 11.0, 19.0) + warp * 6.0 + sg) - 0.5))) * smoothstep(0.45, 0.65, vn3(bp * 7.0 + sg + 3.0)); sk = mix(sk, sk * vec3(0.42, 0.48, 0.60), vein * 0.65); sk *= 0.70 + 0.34 * crp;
  o.h += skn * near * (n34 * 0.0007 + vn3(bp * vec3(70.0, 120.0, 70.0) + sg) * 0.0005) - skn * vein * 0.0002; o.h += skn * fine * (vn3(bp * 620.0) * 0.00016);
  rough = mix(rough, 0.60, skn);
  if (face > 0.01) {
    vec3 e = vec3(abs(q.x) - 0.0312, q.y - 0.0835, q.z - 0.0650); float ds = length(e * vec3(1.0, 1.25, 0.7)), sock = (1.0 - smoothstep(0.014, 0.034, ds)) * step(0.02, q.z);
    sk = mix(sk, sk * vec3(0.34, 0.22, 0.24), sock * (0.65 + 0.35 * n34)); float rim = (1.0 - smoothstep(0.0, 0.0022, abs(length(e) - 0.0140))) * (1.0 - smoothstep(0.0030, 0.0062, abs(e.y))) * step(0.03, q.z); sk = mix(sk, vec3(0.115, 0.018, 0.014), rim * 0.85);
    vec2 m = vec2(q.x / 0.0300, (q.y - 0.0025) / 0.0265); float dl = length(m), lip = (1.0 - smoothstep(0.98, 1.16, dl + (n90 - 0.5) * 0.10)) * step(0.035, q.z); sk = mix(sk, mix(vec3(0.075, 0.024, 0.022), vec3(0.030, 0.012, 0.011), n34), lip * 0.9); o.h += skn * lip * fine * sin(atan(m.x, m.y) * 46.0 + n34 * 8.0) * 0.00022; rough = mix(rough, 0.42, lip * skn);
    sk = mix(sk, sk * vec3(0.55, 0.38, 0.44), smoothstep(0.070, 0.080, abs(q.x)) * 0.8); sk = mix(sk, sk * 0.78, (1.0 - smoothstep(0.010, 0.026, length(vec2(abs(q.x) - 0.050, (q.y - 0.027) * 0.8)))) * step(0.02, q.z) * 0.8);
    o.h += skn * near * bell(q.y, 0.135, 0.024) * sin(q.y * 760.0 + vn3(q * vec3(40.0, 12.0, 40.0) + sg) * 9.0) * 0.00028; o.h += skn * near * (1.0 - smoothstep(0.016, 0.034, ds)) * smoothstep(0.014, 0.018, ds) * sin(ds * 1500.0 + n34 * 6.0) * 0.00016;
    float brow = (1.0 - smoothstep(0.35, 1.0, length(vec2((abs(q.x) - 0.030) / 0.022, (q.y - 0.1065 - (abs(q.x) - 0.030) * 0.05) / 0.0055)))) * step(0.04, q.z), hs = vn3(vec3(abs(q.x) * 420.0 + q.y * 500.0, q.y * 160.0, 1.0)); sk = mix(sk, sk * 0.16, brow * smoothstep(0.25, 0.6, hs) * 0.9);
    float sb = (1.0 - smoothstep(0.02, 0.05, q.y)) * smoothstep(-0.05, -0.02, q.y) * step(0.5, pr(s, 32.0)) * (1.0 - lip); sk *= 1.0 - sb * 0.42 * (0.5 + 0.7 * vn3(bp * 700.0) * fine + 0.25 * (1.0 - fine));
  }
  // ---- hair: greasy strands, thinning to bare scalp
  if (hair > 0.01) {
    vec2 d = vec2(q.x, q.z + 0.040); float an = atan(d.x, d.y), rr = length(d), st = vn3(vec3(an * 30.0, rr * 16.0 - q.y * 11.0, s)), s2 = vn3(vec3(an * 120.0 / max(0.35, rr * 14.0), rr * 26.0 - q.y * 18.0, s + 4.0)), th = pr(s, 33.0); th = th < 0.52 ? 0.05 : th < 0.82 ? 0.46 : 1.3;
    float hk = pr(s, 34.0); vec3 hc = hk < 0.42 ? vec3(0.013, 0.011, 0.010) : hk < 0.70 ? vec3(0.036, 0.022, 0.013) : hk < 0.88 ? vec3(0.13, 0.125, 0.115) : vec3(0.095, 0.066, 0.034);
    float cov = smoothstep(th - 0.14, th + 0.14, vn3(q * vec3(34.0, 20.0, 34.0) + sg) * 0.75 + st * 0.35); hc *= 0.45 + 1.15 * s2 * mix(0.8, 1.0, fine); o.h += hair * cov * (1.0 - smoothstep(0.0006, 0.0025, px)) * (st * 0.0022 + s2 * 0.0006);
    sk = mix(sk, mix(sk * 0.55, hc, cov), hair); rough = mix(rough, 0.66, hair * cov); skn += hair;
  }
  vec3 c = sk * clamp(skn, 0.0, 1.0) + cc * cl + vec3(0.022, 0.019, 0.017) * (0.7 + 0.8 * n13) * shoe; rough = mix(rough, 0.62, shoe);
  // ---- mouth, teeth, eyes
  vec3 fc = mix(vec3(0.050, 0.0075, 0.0060), vec3(0.100, 0.022, 0.018), n34) * (0.55 + 0.9 * n90); if (face > 0.5) { fc = mix(fc, vec3(0.115, 0.036, 0.030), smoothstep(0.066, 0.074, q.z)); fc *= smoothstep(0.022, 0.074, q.z) * 0.85 + 0.15; } o.h += flesh * near * (n90 * 0.0018 + n34 * 0.0024) * (1.0 - face * 0.7);
  c += fc * flesh; rough = mix(rough, 0.30, flesh); o.wet = flesh * 0.9;
  float up = smoothstep(0.0025, 0.0045, q.y), gumd = mix(smoothstep(-0.0100, -0.0135, q.y), smoothstep(0.0150, 0.0195, q.y), up); vec3 tc = mix(vec3(0.30, 0.235, 0.130), vec3(0.135, 0.075, 0.034), clamp(gumd + (n90 - 0.5) * 0.9, 0.0, 1.0)); tc = mix(tc, vec3(0.055, 0.008, 0.006), smoothstep(0.50, 0.72, n34) * 0.8); c += tc * teeth; rough = mix(rough, 0.32, teeth);
  if (eye > 0.05) { vec3 e = normalize(vec3(q.x - sign(q.x) * 0.0312, q.y - 0.0835, q.z - 0.0650)); vec2 g = e.xy - vec2((pr(s, 35.0) - 0.5) * 0.22, (pr(s, 36.0) - 0.5) * 0.20); float r = length(g), ir = 1.0 - smoothstep(0.40, 0.50, r), pu = 1.0 - smoothstep(0.13, 0.24, r), ve = (1.0 - smoothstep(0.0, 0.10, abs(vn3(vec3(e.xy * 6.0, s)) - 0.5))) * smoothstep(0.40, 0.8, r);
    vec3 ec = mix(vec3(0.33, 0.30, 0.235), vec3(0.20, 0.030, 0.022), clamp(ve * 0.8 + smoothstep(0.55, 1.0, abs(e.x)) * 0.75, 0.0, 1.0)); ec = mix(ec, vec3(0.150, 0.165, 0.160), ir * 0.90); ec = mix(ec, vec3(0.060, 0.070, 0.072), pu * 0.75); ec *= 0.45 + 0.55 * smoothstep(0.42, 0.0, e.y); c += ec * eye; rough = mix(rough, 0.10, eye); }
  // ---- blood: from the mouth down, round the bites, on the hands. Mostly old and brown
  float lv = pr(s, 40.0); lv *= lv; float run = vn3(bp * vec3(42.0, 7.0, 42.0) + sg), am = ex.z * mix(0.38, 1.05, lv) + (run - 0.5) * 0.50 * smoothstep(0.05, 0.3, ex.z) + (n34 - 0.5) * 0.30 - eye - hair * 0.25 * face;
  float g1 = smoothstep(0.36, 0.52, am), th = smoothstep(0.62, 0.92, am) * step(0.25, lv); c = mix(c, c * vec3(0.52, 0.27, 0.20), smoothstep(0.20, 0.40, am) * 0.75 * (1.0 - g1)); c = mix(c, mix(vec3(0.046, 0.0165, 0.0105), vec3(0.030, 0.0034, 0.0026), th), g1 * 0.92); rough = mix(rough, mix(0.78, 0.26, th), g1); o.wet = max(o.wet, th * g1);
  o.c = c; o.r = rough; return o;
}`;
