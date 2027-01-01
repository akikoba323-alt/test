// The living, up close: skin with blood under it, eyes that are wet and follow something, hair, and a
// coated work suit that has been worn, washed, taped and dragged along salt. Bind-pose space.
import { TAPER } from './hair.js';
import { FOLD_GLSL } from './fold.js';
export const LIVE_GLSL = /* glsl */ `
${TAPER}
${FOLD_GLSL}
struct Live { vec3 c; float r; float h; float sss; float eye; vec2 g; };
float l1(float x, float c, float w) { return 1.0 - smoothstep(0.0, w, abs(x - c)); }
// w0 skin, suit, rubber, tape | w1 hair, helmet, gear, eye ; ex: lamp, dirt, blood, filter
Live live(vec3 bp, vec4 w0, vec4 w1, vec4 ex, float ao, vec3 bn, float px, vec3 dx, vec3 dy) {
  Live o; vec3 q = bp - vec3(0.0, 1.605, 0.0); float near = 1.0 - smoothstep(0.0012, 0.0060, px), fine = 1.0 - smoothstep(0.0003, 0.0012, px), old = uWho.x, sd = uWho.y * 11.3;
  float n5 = vn3(bp * 5.0 + sd), n13 = vn3(bp * 13.0 + sd), n34 = vn3(bp * 34.0 + sd), n90 = vn3(bp * 90.0 + sd); o.h = 0.0; o.sss = 0.0; o.eye = 0.0; o.g = vec2(0.0); vec3 c = vec3(0.0); float r = 0.0;
  Scan F = scan(2, bp * 1.0 + sd, bn, 0.55, dx, dy), K = scan(5, bp + sd, bn, 0.42, dx, dy); float fl = clamp(lumi(F.c), 0.3, 1.6), kl = clamp(lumi(K.c), 0.3, 1.6);
#ifdef CIVIL
  { // shirt (slot 1), trousers (slot 3) and the long coat (slot 5) of somebody who works in a dry cold place
    Scan W = scan(6, bp, bn, 0.085, dx, dy); float wv = mix(1.0, clamp(lumi(W.c), 0.4, 1.5), near), s1 = uWho.y, front = step(0.0, bn.z); vec3 a = uSuit, t = uTrs, k = uHat; float ax = abs(bp.x);
    if (uCloth.x > 0.5 && uCloth.x < 1.5) { vec3 g = abs(fract(vec3(bp.x, bp.y, 0.0) * 13.0) - 0.5); a = mix(a, a * 0.45, max(smoothstep(0.42, 0.45, g.x), smoothstep(0.42, 0.45, g.y)) * 0.6); } else if (uCloth.x > 1.5) { float rb = sin(bp.x * 620.0) ; o.h += w0.y * rb * 0.0006 * fine; a *= 0.90 + 0.10 * rb * fine; }
    float pl = l1(bp.x, 0.004, 0.0011 + px) * front * step(0.95, bp.y) * step(bp.y, 1.445); a *= 1.0 - pl * 0.45; o.h -= w0.y * pl * 0.0008; float bt = length(vec2(bp.x + 0.007, (fract(bp.y * 11.0) - 0.5) / 11.0)); float bm = (1.0 - smoothstep(0.0042, 0.0042 + px, bt)) * front * step(1.0, bp.y) * step(bp.y, 1.45) * step(uCloth.x, 1.5); a = mix(a, vec3(0.34, 0.33, 0.30), bm);
    float cb = length(vec2(bp.x + 0.024, (fract(bp.y * 7.5 + 0.2) - 0.5) / 7.5)), cm = (1.0 - smoothstep(0.0075, 0.0075 + px, cb)) * front * step(0.62, bp.y) * step(bp.y, 1.18); k = mix(k, vec3(0.05, 0.042, 0.035), cm); o.h += w1.y * cm * 0.0014; float sm = l1(bp.z, -0.004, 0.0022 + px) * step(0.11, ax) * step(bp.y, 1.36) + l1(bp.x, 0.0, 0.0018 + px) * step(bn.z, -0.3) * step(bp.y, 1.45); k *= 1.0 - sm * 0.35; o.h -= w1.y * sm * 0.0009 * near; t *= 1.0 - l1(bp.z, -0.004, 0.0020 + px) * step(0.1, ax) * 0.35;
    vec3 cc = a * w0.y + t * w0.w + k * w1.y; cc *= (0.74 + 0.30 * wv) * (0.80 + 0.22 * fl) * (0.88 + 0.24 * n5); cc = mix(cc, vec3(0.30, 0.285, 0.25), clamp(smoothstep(0.62, 0.9, n13 * 0.5 + n34 * 0.3 + smoothstep(0.5, 0.0, bp.y) * 0.35), 0.0, 1.0) * 0.35 * clamp(w0.y + w0.w + w1.y, 0.0, 1.0)); c += cc; r += 0.90 * (w0.y + w0.w + w1.y); o.h += (w0.y + w0.w + w1.y) * near * (n34 * 0.0005 + (wv - 1.0) * 0.00025);
    if (ex.z > 0.5) { c = vec3(0.030, 0.008, 0.007); o.r = 0.4; o.c = c; return o; } if (ex.w > 0.5 && q.y < 0.05) { o.c = vec3(0.42, 0.39, 0.32) * (0.7 + 0.4 * ao); o.r = 0.28; return o; }
  }
#define SUITW 0.0
#define CLOTHW (w0.y + w0.w + w1.y)
#define COATW w1.y
#else
#define SUITW 1.0
#define CLOTHW w0.y
#define COATW 0.0
#endif
  // ---- suit: cotton under a coat of rubber paint. Shiny where it is whole, chalky where it has cracked
  if (w0.y * SUITW > 0.004) {
    vec3 s = uSuit * (0.86 + 0.28 * n5); float crack = smoothstep(0.50, 0.75, n13 * 0.6 + (1.0 - fl) * 0.5 + 0.1), rub = smoothstep(0.80, 0.98, ao) * smoothstep(0.45, 0.70, n34 * 0.5 + n5 * 0.5); s = mix(s, s * 1.45 + 0.018, rub * 0.55); s *= 0.80 + 0.22 * fl; float rr = mix(0.50, 0.80, crack);
    float ax = abs(bp.x), side = step(ax, 0.27), ta = dot(vec3(ax, bp.yz) - vec3(0.178, 1.457, -0.025), vec3(0.6686, -0.7430, 0.0700)) / 0.2845;
    // stitched seams: yoke, sides, sleeve heads, inside legs
    float yo = l1(bp.y, 1.395 - bn.z * 0.012, 0.0028 + px) * side * step(1.0, bp.y), si = l1(bp.z, -0.004, 0.0026 + px) * step(0.10, ax) * step(bp.y, 1.38) * step(0.17, bp.y), sh = l1(ta, 0.02, 0.012 + px * 3.0) * step(0.15, ax) * step(1.2, bp.y), he = l1(bp.y, 0.858, 0.0022 + px) * side; float seam = max(max(yo, si), max(sh, he)); o.h -= w0.y * seam * 0.0011 * near; s *= 1.0 - seam * 0.42;
    float st = max(l1(bp.y, 1.388 - bn.z * 0.012, 0.0007 + px * 0.5) * side * step(1.0, bp.y), l1(bp.y, 0.866, 0.0007 + px * 0.5) * side) * step(0.45, fract((bp.x + bp.z) * 190.0)) * near; s = mix(s, s * 1.9 + 0.02, st * 0.7);
    float zip = l1(bp.x, 0.018, 0.0012 + px) * step(0.04, bp.z) * step(0.86, bp.y) * step(bp.y, 1.47); s *= 1.0 - zip * 0.5; o.h -= w0.y * zip * 0.0009; float sn = length(vec2(bp.x - 0.030, (fract(bp.y * 8.2) - 0.5) / 8.2)); float snp = (1.0 - smoothstep(0.0055, 0.0055 + px, sn)) * step(0.04, bp.z) * step(0.88, bp.y) * step(bp.y, 1.45); s = mix(s, vec3(0.19, 0.19, 0.18), snp); rr = mix(rr, 0.32, snp); o.h += w0.y * snp * 0.0012;
    // reflecting bands: chest and back, upper arms, below the knees
    float bt = l1(bp.y, 1.235 + bn.z * 0.004, 0.0255) * side, ba = l1(ta, 0.56, 0.085) * step(0.24, ax) * step(1.0, bp.y), bl = l1(bp.y, 0.405, 0.0250) * step(bp.y, 0.6), b = smoothstep(0.0, 0.08, max(bt, max(ba, bl))); float ed = smoothstep(0.0, 0.10, max(bt, max(ba, bl))) * (1.0 - smoothstep(0.10, 0.22, max(bt, max(ba, bl))));
    float gone = smoothstep(0.58, 0.72, n34 * 0.55 + n90 * 0.25 + n13 * 0.3 + old * 0.05); vec3 rf = vec3(0.36, 0.37, 0.36) * (0.8 + 0.3 * fl); float hx = near * 0.06 * step(0.5, fract(bp.y * 330.0 + floor(bp.x * 330.0) * 0.5)); s = mix(s, mix(rf + hx, s * 1.2, gone), b * 0.94); rr = mix(rr, 0.36, b * (1.0 - gone)); o.h += w0.y * (b * 0.0009 - ed * 0.0006) * near;
    // salt: white where he has knelt, leaned and sweated
    float salt = smoothstep(0.52, 0.82, n13 * 0.45 + n34 * 0.25 + n5 * 0.2 + bell(bp.y, 0.52, 0.10) * smoothstep(0.02, 0.09, bp.z) * 0.42 + smoothstep(0.75, 0.05, bp.y) * 0.34 + step(0.30, ax) * smoothstep(-0.01, -0.05, bp.z) * 0.10 + bell(bp.y, 0.93, 0.07) * smoothstep(-0.03, -0.11, bp.z) * 0.20); s = mix(s, vec3(0.34, 0.325, 0.29), salt * 0.55); rr = mix(rr, 0.92, salt); s = mix(s, vec3(0.040, 0.034, 0.026), clamp((1.0 - ao) * 0.9 + ex.y * 0.3 * n34, 0.0, 0.7));
    // his number, sprayed on with a stencil
    vec2 pu = vec2(0.5 - bp.x / 0.155, (bp.y - 1.120) / 0.085); if (bn.z < -0.25 && bp.z < 0.0 && pu.x > 0.0 && pu.x < 1.0 && pu.y > 0.0 && pu.y < 1.0) { float ink = texture2D(tPrint, pu).a * smoothstep(0.22, 0.48, n90 * 0.5 + n34 * 0.5); s = mix(s, vec3(0.42, 0.41, 0.37), ink * 0.82); rr = mix(rr, 0.75, ink); }
    if (uCut.x > 0.0 && bp.x < -0.25) { // right forearm: cloth bitten through, what is under it, then two turns of tape
      float fa = dot(bp - vec3(-0.3682, 1.2457, -0.0051), vec3(-0.6363, -0.7064, 0.3090)) / 0.2551; vec3 ce = mix(vec3(-0.3682, 1.2457, -0.0051), vec3(-0.5305, 1.0655, 0.0737), 0.46) + vec3(0.0, 0.020, 0.036); vec3 d = (bp - ce) * vec3(1.0, 1.35, 1.0); float rd = length(d) + (n34 - 0.5) * 0.016 + (n90 - 0.5) * 0.008, op = (1.0 - smoothstep(0.019, 0.022, rd)) * uCut.x, lip = (1.0 - smoothstep(0.021, 0.034, rd)) * uCut.x, st2 = (1.0 - smoothstep(0.030, 0.085, rd + (n13 - 0.5) * 0.04)) * uCut.x;
      s = mix(s, vec3(0.046, 0.0085, 0.0065), st2 * 0.88); rr = mix(rr, 0.42, st2); s = mix(s, s * 0.4, lip * (1.0 - op)); float bite = smoothstep(0.35, 0.75, vn3(vec3(atan(d.y, d.x) * 2.6, length(d) * 90.0, 1.0))); s = mix(s, mix(vec3(0.135, 0.020, 0.014), vec3(0.035, 0.003, 0.003), bite), op); rr = mix(rr, 0.22, op); o.h -= w0.y * op * 0.0032;
      float tp = smoothstep(0.285, 0.295, fa) * (1.0 - smoothstep(0.285 + 0.36 * uCut.y, 0.295 + 0.36 * uCut.y, fa)) * step(0.001, uCut.y); vec3 tc = vec3(0.42, 0.36, 0.25) * (0.78 + 0.35 * n34) * (1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.010, abs(fract(fa * 5.6 + bp.z * 1.2) - 0.5) * 0.18))); s = mix(s, tc, tp); rr = mix(rr, 0.46, tp); o.h += w0.y * tp * 0.0014; }
    c += s * w0.y; r += rr * w0.y; o.h += w0.y * ((1.0 - crack) * 0.0 + n34 * 0.0007 * near + sin((bp.x + bp.z) * 1500.0) * sin(bp.y * 1500.0) * 0.00005 * fine);
  }
  if (w0.z > 0.004) { vec3 s = vec3(0.030, 0.031, 0.033) * (0.8 + 0.5 * n13); float web = step(0.9, bp.y) * step(bp.y, 1.50) * step(abs(bp.x), 0.30), du = smoothstep(0.5, 0.8, n34 * 0.5 + n13 * 0.4 + smoothstep(0.3, 0.0, bp.y) * 0.6); s = mix(s, vec3(0.30, 0.285, 0.25), du * 0.42); o.h += w0.z * near * (web * sin(bp.y * 900.0) * 0.0002 + n90 * 0.0003); c += s * w0.z; r += mix(mix(0.50, 0.86, web), 0.9, du) * w0.z; }
  if (w0.w * SUITW > 0.004) { float fil = ex.w; vec3 s = mix(vec3(0.42, 0.36, 0.25), vec3(0.34, 0.115, 0.10), fil) * (0.72 + 0.4 * n34); float wr = sin(bp.x * 210.0 + bp.y * 150.0 + n13 * 9.0); o.h += w0.w * near * (wr * 0.00028 + n34 * 0.0010) * (1.0 - fil); s = mix(s, vec3(0.06, 0.05, 0.04), smoothstep(0.55, 0.85, n34 * 0.7 + (1.0 - ao) * 0.7) * 0.6); c += s * w0.w; r += mix(0.46, 0.8, fil) * w0.w; }
  // ---- helmet: scratched shell, scuffs down to another colour
  if (w1.y * SUITW > 0.004) { float sc = smoothstep(0.93, 0.985, vn3(bp * vec3(36.0, 190.0, 36.0) + sd)) + smoothstep(0.94, 0.99, vn3(bp * vec3(190.0, 40.0, 60.0) + sd)), di = smoothstep(0.48, 0.80, n13 * 0.5 + n34 * 0.3 + (1.0 - ao) * 0.8); vec3 s = uHat * (0.88 + 0.2 * n13); s = mix(s, uHat * 0.45 + 0.10, clamp(sc, 0.0, 1.0) * near * 0.7); s = mix(s, vec3(0.11, 0.098, 0.078), di * 0.62); o.h -= w1.y * clamp(sc, 0.0, 1.0) * 0.00016 * near; c += s * w1.y; r += mix(0.34, 0.74, max(di, clamp(sc, 0.0, 1.0))) * w1.y; }
  if (w1.z > 0.004) { vec3 s = vec3(0.052, 0.054, 0.056) * (0.7 + 0.6 * kl); float wear = smoothstep(0.90, 1.0, ao) * smoothstep(0.40, 0.65, n34); s = mix(s, vec3(0.22, 0.215, 0.20), wear * 0.6); c += s * w1.z; r += mix(0.42, 0.55, wear) * w1.z; }
  // ---- what the cloth does by itself
  { float cw = CLOTHW; if (cw > 0.02) { vec3 fo = folds(bp, COATW); o.g = fo.xy * cw * 1.15; c *= mix(1.0, clamp(1.0 + min(fo.z, 0.0) * 150.0 + max(fo.z, 0.0) * 35.0, 0.45, 1.15), cw); r -= max(fo.z, 0.0) * 24.0 * cw * SUITW; } }
  // ---- skin
  float sk = w0.x + w1.x; if (sk > 0.004) {
    vec3 e = vec3(abs(q.x) - 0.0312, q.y - 0.0835, q.z - 0.0618); float fr = step(0.02, q.z), ds = length(e * vec3(1.0, 1.25, 0.7)), le = length(e);
    vec3 s = uSkin; if (uMouth > 0.5) { float lwd = 0.0250 - 0.0032 * uFem, lx = abs(q.x), u = lx / lwd, wl = pow(max(0.0, 1.0 - u * u), 0.65), up = 0.0186 + (0.0098 + 0.0010 * exp(-pow((lx - 0.0062) / 0.0032, 2.0)) - 0.0008 * exp(-pow(lx / 0.0028, 2.0))) * wl, dn = 0.0184 - 0.0100 * wl, lp = smoothstep(up + 0.0009, up - 0.0009, q.y) * smoothstep(dn - 0.0011, dn + 0.0011, q.y) * step(0.045, q.z) * step(lx, lwd);
      s = mix(s, s * mix(vec3(0.86, 0.60, 0.58), vec3(0.82, 0.48, 0.47), uFem), lp * 0.85); s *= 1.0 - 0.45 * lp * (1.0 - smoothstep(0.0, 0.0030, abs(q.y - 0.0185) - 0.0006)); o.h += lp * near * sin(q.x * 2100.0 + n90 * 5.0) * 0.00005; } float red = clamp(bell(length((vec3(abs(q.x), q.yz) - vec3(0.043, 0.056, 0.064)) * vec3(1.0, 1.2, 1.0)), 0.0, 0.022) + bell(length(q - vec3(0.0, 0.058, 0.100)), 0.0, 0.016) * 0.9 + smoothstep(0.068, 0.082, abs(q.x)) * 0.8, 0.0, 1.0); s = mix(s, s * vec3(1.06, 0.72, 0.66), red * (0.34 + 0.16 * old - 0.16 * uFem)); s = mix(s, s * vec3(0.92, 0.80, 0.74), smoothstep(0.42, 0.72, n34) * 0.45);
    s = mix(s, s * vec3(0.62, 0.48, 0.47), (1.0 - smoothstep(0.013, 0.028, ds)) * fr * (0.28 + 0.22 * old)); float rim = (1.0 - smoothstep(0.0, 0.0017, abs(le - 0.0138))) * (1.0 - smoothstep(0.0026, 0.0056, abs(e.y))) * fr * smoothstep(0.0010, 0.0060, e.z); s = mix(s, s * vec3(0.62, 0.30, 0.27), rim * 0.85); s = mix(s, vec3(0.020, 0.013, 0.010), rim * step(0.0, e.y) * 0.72);
    o.h += near * (1.0 - 0.55 * uFem) * (n90 * 0.00016 + (vn3(bp * 210.0) - 0.5) * 0.00020 + (vn3(bp * 420.0) - 0.5) * 0.00018) ; o.h -= fine * smoothstep(0.55, 0.9, vn3(bp * 760.0)) * 0.00009;
    float aged = smoothstep(0.15, 1.0, old), fw = vn3(q * vec3(26.0, 8.0, 26.0) + sd), fl3 = pow(0.5 + 0.5 * sin(q.y * 560.0 + fw * 5.0), 6.0); o.h += near * (bell(q.y, 0.139, 0.015) * fl3 * smoothstep(0.046, 0.020, abs(q.x)) * smoothstep(0.30, 0.55, vn3(q * vec3(40.0, 130.0, 40.0) + sd)) * -0.00045 * aged * fr + (1.0 - smoothstep(0.018, 0.034, ds)) * smoothstep(0.0145, 0.0185, ds) * step(0.010, abs(q.x) - 0.0312) * sin(e.y * 1300.0 + e.x * 260.0) * 0.00020 * aged + bell(abs(q.x), 0.006, 0.0025) * bell(q.y, 0.108, 0.010) * -0.0006 * aged * fr);
    float hs = vn3(vec3(abs(q.x) * 380.0 + q.y * 520.0, q.y * 190.0 - abs(q.x) * 60.0, 2.0)), by = 0.1085 + (abs(q.x) - 0.030) * 0.10 - max(0.0, abs(q.x) - 0.038) * 0.55, brow = (1.0 - smoothstep(0.30, 1.0, length(vec2((abs(q.x) - 0.0310) / 0.0235, (q.y - by) / (0.0052 + 0.0012 * old))))) * step(0.035, q.z); s = mix(s, uHair * 1.15, brow * smoothstep(0.18, 0.55, hs) * 0.94); o.h += brow * hs * 0.0005 * near;
    float sb = smoothstep(0.066, 0.040, q.y + max(0.0, 0.03 - q.z) * 0.9) * smoothstep(-0.075, -0.045, q.y) * smoothstep(0.0, 0.02, q.z + 0.012); sb *= 1.0 - uFem; float dots = mix(0.5, smoothstep(0.52, 0.72, vn3(bp * 820.0)), fine); s = mix(s, mix(s * 0.72, uHair, 0.45), sb * (0.35 + 0.55 * dots) * (0.55 + 0.35 * old)); float rr = mix(0.60, 0.50, red) - 0.06 * n34; s *= 0.90 + 0.20 * n90 * mix(1.0, n34 * 1.6, 0.5); rr = mix(rr, 0.88, brow);
    s = mix(s, s * vec3(0.66, 0.60, 0.54), smoothstep(0.62, 0.86, n13 * 0.6 + n34 * 0.4) * 0.6);                                                                            // dust and sweat
    if (w1.x > 0.004) { float h1 = w1.x / sk, top = smoothstep(0.10, 0.16, q.y) * (1.0 - smoothstep(0.045, 0.072, abs(q.x))); vec3 fa = vec3(q.x * 420.0, q.z * 22.0 + q.y * 22.0, sd), fs = vec3(q.z * 400.0 + q.y * mix(60.0, 330.0, uFem), q.y * 26.0 - q.z * 20.0 * uFem, sd + 3.0); float wob = (n13 - 0.5) * 26.0; fa.x += wob; fs.x += wob; if (ex.x > 0.5) { fa = vec3(ex.y * 13.0 + n13 * 2.0, q.y * 9.0, floor(n5 * 9.0)); fs = fa; } float a1 = mix(vn3(fs * vec3(0.30, 1.0, 1.0)), vn3(fa * vec3(0.30, 1.0, 1.0)), top), a2 = mix(vn3(fs), vn3(fa), top), cl = a1 * 0.6 + a2 * 0.4; vec3 hc = uHair * (0.45 + 1.15 * cl); hc = mix(hc, hc * 1.5 + 0.03, old * smoothstep(0.55, 0.8, a2) * 0.6);
      float cov = smoothstep(0.02, 0.55, h1 * 1.25 - (1.0 - a2) * 0.55 * (1.0 - smoothstep(0.75, 1.0, h1))); float tpr = mix(taper(q), 1.0, uFem), thn = step(0.95, old); cov *= mix(0.30, 1.0, smoothstep(0.0, 0.7, tpr)) * (1.0 - 0.55 * thn); s = mix(s, mix(s * mix(0.80, 0.50, tpr), hc * 0.55, cov), smoothstep(0.0, 0.30, h1)); rr = mix(rr, 0.72, cov); o.h += cov * near * (a1 * 0.0007 + a2 * 0.0004); o.sss -= cov; }
#ifdef CIVIL
    { float nl = smoothstep(0.35, 0.65, ex.x) * step(bp.y, 1.3); s = mix(s, uSkin * vec3(1.18, 0.98, 0.92) + vec3(0.050, 0.038, 0.032), nl * 0.75); rr = mix(rr, 0.30, nl); }
#endif
    c += s * sk; r += rr * sk; o.sss += 1.0; o.sss *= sk;
  }
  // ---- eyes
  if (w1.w > 0.05) {
    vec3 e = normalize(vec3(q.x - sign(q.x) * 0.0312, q.y - 0.0835, q.z - 0.0618)); vec2 g = e.xy - uGaze.xy; float rr = length(g), ir = 1.0 - smoothstep(0.415, 0.455, rr), pu = 1.0 - smoothstep(0.155, 0.185, rr), an = atan(g.y, g.x), fib = 0.55 + 0.45 * vn3(vec3(an * 9.0, rr * 5.0, 3.0)), ve = (1.0 - smoothstep(0.0, 0.09, abs(vn3(vec3(e.xy * 7.0, 4.0)) - 0.5))) * smoothstep(0.45, 0.85, abs(e.x - uGaze.x));
    vec3 wc = mix(vec3(0.50, 0.46, 0.42), vec3(0.34, 0.11, 0.09), clamp(ve * (0.5 + 0.4 * old) + smoothstep(0.62, 1.0, abs(e.x)) * 0.5, 0.0, 1.0)), ic = uIris * fib * (1.0 + 0.9 * smoothstep(0.20, 0.34, rr) * (1.0 - smoothstep(0.34, 0.42, rr))); ic *= 1.0 - smoothstep(0.37, 0.45, rr) * 0.75; vec3 s = mix(wc, ic, ir); s = mix(s, vec3(0.003), pu); s *= 0.42 + 0.58 * smoothstep(0.36, 0.02, e.y);
    float lid = smoothstep(0.0, 0.06, (1.0 - uGaze.z) * 0.95 - (0.42 - e.y)); s = mix(s, uSkin * vec3(0.66, 0.52, 0.50), lid); c += s * w1.w; r += mix(0.045, 0.5, lid) * w1.w; o.eye = w1.w * (1.0 - lid);
  }
  o.c = c; o.r = clamp(r, 0.04, 1.0); return o;
}`;
