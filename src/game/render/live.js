// The living, up close: skin with blood under it, eyes that are wet and follow something, hair, and a
// coated work suit that has been worn, washed, taped and dragged along salt. Bind-pose space.
import { TAPER } from './hair.js';
import { FOLD_GLSL } from './fold.js';
import { HAND_GLSL } from './hands.js';
import { CUT_GLSL, SLEEVE_GLSL } from './bite.js';
export const LIVE_GLSL = /* glsl */ `
${TAPER}
${FOLD_GLSL}
${HAND_GLSL}
${CUT_GLSL}
struct Live { vec3 c; float r; float h; float sss; float eye; vec2 g; };
float gOcc = 1.0, gFine = 0.0;   // light kept out by what lies over a point: lids, lips; 1: teeth and eyes, which know their own shade
float l1(float x, float c, float w) { return 1.0 - smoothstep(0.0, w, abs(x - c)); }
// w0 skin, suit, rubber, tape | w1 hair, helmet, gear, eye ; ex: lamp, dirt, blood, filter
Live live(vec3 bp, vec4 w0, vec4 w1, vec4 ex, float ao, vec3 bn, float px, vec3 dx, vec3 dy) {
  Live o; vec3 q = bp - vec3(0.0, 1.605, 0.0); float near = 1.0 - smoothstep(0.0012, 0.0060, px), fine = 1.0 - smoothstep(0.0003, 0.0012, px), old = uWho.x, sd = uWho.y * 11.3;
  float n5 = vn3(bp * 5.0 + sd), n13 = vn3(bp * 13.0 + sd), n34 = vn3(bp * 34.0 + sd), n90 = vn3(bp * 90.0 + sd); o.h = 0.0; o.sss = 0.0; o.eye = 0.0; o.g = vec2(0.0); vec3 c = vec3(0.0); float r = 0.0;
  float fl = 1.0, kl = 1.0; if (w0.x + w1.x + w1.w < 0.98) { Scan F = scan(2, bp * 1.0 + sd, bn, 0.55, dx, dy); fl = clamp(lumi(F.c), 0.3, 1.6); if (w1.z > 0.004) { Scan K = scan(5, bp + sd, bn, 0.42, dx, dy); kl = clamp(lumi(K.c), 0.3, 1.6); } }
  // ---- lashes, and what is behind the lips
    if (ex.w > 0.5 && q.y > 0.06 && w1.x > 0.5) { o.c = mix(uHair * 0.5, vec3(0.006), 0.5); o.r = 0.55; return o; } if (uMouth > 0.5 && ex.z > 0.5 && ex.w < 0.5 && q.y < 0.05 && q.y > -0.01) { c = vec3(0.030, 0.008, 0.007); o.r = 0.4; o.c = c; return o; } if (uMouth > 0.5 && ex.w > 0.5 && q.y < 0.05 && w1.w > 0.5) { float back = smoothstep(0.040, 0.0785, q.z); if (ex.z > 0.5) { o.c = mix(vec3(0.30, 0.095, 0.085), vec3(0.34, 0.13, 0.115), ex.y) * (0.22 + 0.60 * back) * (0.85 + 0.3 * n90); o.r = 0.25; return o; } o.c = mix(vec3(0.44, 0.355, 0.235), vec3(0.56, 0.52, 0.43), smoothstep(0.05, 0.75, ex.y)) * (0.44 + 0.76 * back) * (1.0 - 0.10 * old); o.r = 0.20; o.sss = 0.8; gFine = 1.0;
      { float ty = q.y - 0.0185, un = ty > -0.0007 ? 0.0052 * uFace[3].x + 0.0042 * uFace[2].w + 0.0016 * max(uFace[2].x, uFace[2].y) - ty : ty + 0.0054 * uFace[3].y, vis = smoothstep(-0.0016, 0.0044, un); gOcc = mix(0.34, 0.86, vis) * (ty > -0.0007 ? 1.0 : 0.62); o.c *= mix(vec3(0.66, 0.58, 0.50), vec3(1.0), vis); } return o; } /* in the shade of the lips, as far as those do not draw back */
#ifdef CIVIL
  { // shirt (slot 1), trousers (slot 3) and the long coat (slot 5) of somebody who works in a dry cold place
    Scan W = scan(6, bp, bn, 0.085, dx, dy); float wv = mix(1.0, clamp(lumi(W.c), 0.4, 1.5), near), s1 = uWho.y, front = step(0.0, bn.z); vec3 a = uSuit, t = uTrs, k = uHat; float ax = abs(bp.x);
    if (uCloth.x > 0.5 && uCloth.x < 1.5) { vec3 g = abs(fract(vec3(bp.x, bp.y, 0.0) * 13.0) - 0.5); a = mix(a, a * 0.45, max(smoothstep(0.42, 0.45, g.x), smoothstep(0.42, 0.45, g.y)) * 0.6); } else if (uCloth.x > 1.5) { float rb = sin(bp.x * 620.0) ; o.h += w0.y * rb * 0.0006 * fine; a *= 0.90 + 0.10 * rb * fine; }
    float pl = l1(bp.x, 0.004, 0.0011 + px) * front * step(0.95, bp.y) * step(bp.y, 1.445); a *= 1.0 - pl * 0.45; o.h -= w0.y * pl * 0.0008; float bt = length(vec2(bp.x + 0.007, (fract(bp.y * 11.0) - 0.5) / 11.0)); float bm = (1.0 - smoothstep(0.0042, 0.0042 + px, bt)) * front * step(1.0, bp.y) * step(bp.y, 1.45) * step(uCloth.x, 1.5); a = mix(a, vec3(0.34, 0.33, 0.30), bm);
    float cb = length(vec2(bp.x + 0.024, (fract(bp.y * 7.5 + 0.2) - 0.5) / 7.5)), cm = (1.0 - smoothstep(0.0075, 0.0075 + px, cb)) * front * step(0.62, bp.y) * step(bp.y, 1.18); k = mix(k, vec3(0.05, 0.042, 0.035), cm); o.h += w1.y * cm * 0.0014; float sm = l1(bp.z, -0.004, 0.0022 + px) * step(0.11, ax) * step(bp.y, 1.36) + l1(bp.x, 0.0, 0.0018 + px) * step(bn.z, -0.3) * step(bp.y, 1.45); k *= 1.0 - sm * 0.35; o.h -= w1.y * sm * 0.0009 * near; t *= 1.0 - l1(bp.z, -0.004, 0.0020 + px) * step(0.1, ax) * 0.35;
    vec3 cc = a * w0.y + t * w0.w + k * w1.y; cc *= (0.74 + 0.30 * wv) * (0.80 + 0.22 * fl) * (0.88 + 0.24 * n5); cc = mix(cc, vec3(0.30, 0.285, 0.25), clamp(smoothstep(0.62, 0.9, n13 * 0.5 + n34 * 0.3 + smoothstep(0.5, 0.0, bp.y) * 0.35), 0.0, 1.0) * 0.35 * clamp(w0.y + w0.w + w1.y, 0.0, 1.0)); c += cc; r += 0.90 * (w0.y + w0.w + w1.y); o.h += (w0.y + w0.w + w1.y) * near * (n34 * 0.0005 + (wv - 1.0) * 0.00025);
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
${SLEEVE_GLSL}    c += s * w0.y; r += rr * w0.y; o.h += w0.y * ((1.0 - crack) * 0.0 + n34 * 0.0007 * near + sin((bp.x + bp.z) * 1500.0) * sin(bp.y * 1500.0) * 0.00005 * fine);
  }
  if (w0.z > 0.004) { vec3 s = vec3(0.030, 0.031, 0.033) * (0.8 + 0.5 * n13); float web = step(0.9, bp.y) * step(bp.y, 1.50) * step(abs(bp.x), 0.30), du = smoothstep(0.5, 0.8, n34 * 0.5 + n13 * 0.4 + smoothstep(0.3, 0.0, bp.y) * 0.6); if (bp.y < 1.14 && bp.y > 0.85 && abs(bp.x) > 0.47) { vec3 hr = handRelief(bp, bn, px, 1.0, old); o.h += w0.z * hr.x; s *= 1.0 - 0.45 * hr.z; du = clamp(du * 0.7 + 0.5 * smoothstep(0.45, 0.75, n34) * (1.0 - hr.z), 0.0, 1.0); } s = mix(s, vec3(0.30, 0.285, 0.25), du * 0.42); o.h += w0.z * near * (web * sin(bp.y * 900.0) * 0.0002 + n90 * 0.00012); c += s * w0.z; r += mix(mix(0.50, 0.86, web), 0.9, du) * w0.z; }
  if (w0.w * SUITW > 0.004) { float fil = ex.w; vec3 s = mix(vec3(0.42, 0.36, 0.25), vec3(0.34, 0.115, 0.10), fil) * (0.86 + 0.22 * n13); vec2 wo = wound(bp, px) * (1.0 - fil); o.h += w0.w * wo.x; s = mix(s, vec3(0.085, 0.070, 0.050), wo.y * 0.85); s = mix(s, vec3(0.06, 0.05, 0.04), smoothstep(0.50, 0.85, n34 * 0.6 + n90 * 0.3) * 0.45); gOcc *= mix(1.0, 0.82 / max(ao, 0.14), w0.w * (1.0 - fil)); /* taut tape has no pits */ c += s * w0.w; r += mix(0.40 + 0.18 * n34, 0.8, fil) * w0.w; }
  // ---- helmet: scratched shell, scuffs down to another colour
  if (w1.y * SUITW > 0.004) { float sc = smoothstep(0.93, 0.985, vn3(bp * vec3(36.0, 190.0, 36.0) + sd)) + smoothstep(0.94, 0.99, vn3(bp * vec3(190.0, 40.0, 60.0) + sd)), di = smoothstep(0.48, 0.80, n13 * 0.5 + n34 * 0.3 + (1.0 - ao) * 0.8); vec3 s = uHat * (0.88 + 0.2 * n13); s = mix(s, uHat * 0.45 + 0.10, clamp(sc, 0.0, 1.0) * near * 0.7); s = mix(s, vec3(0.11, 0.098, 0.078), di * 0.62); o.h -= w1.y * clamp(sc, 0.0, 1.0) * 0.00016 * near; c += s * w1.y; r += mix(0.34, 0.74, max(di, clamp(sc, 0.0, 1.0))) * w1.y; }
  if (w1.z > 0.004) { vec3 s = vec3(0.052, 0.054, 0.056) * (0.7 + 0.6 * kl); float wear = smoothstep(0.90, 1.0, ao) * smoothstep(0.40, 0.65, n34); s = mix(s, vec3(0.22, 0.215, 0.20), wear * 0.6); c += s * w1.z; r += mix(0.42, 0.55, wear) * w1.z; }
  // ---- what the cloth does by itself
  { float cw = CLOTHW; if (cw > 0.02) { vec3 fo = folds(bp, COATW); o.g = fo.xy * cw * 1.15; c *= mix(1.0, clamp(1.0 + min(fo.z, 0.0) * 150.0 + max(fo.z, 0.0) * 35.0, 0.45, 1.15), cw); r -= max(fo.z, 0.0) * 24.0 * cw * SUITW; } }
  // ---- skin
  float sk = w0.x + w1.x; if (sk > 0.004) {
    vec3 e = vec3(abs(q.x) - 0.0312, q.y - 0.0835, q.z - 0.0618); float fr = step(0.02, q.z), ds = length(e * vec3(1.0, 1.25, 0.7)), le = length(e);
    float brow = 0.0, lips = 0.0; vec3 s = uSkin; if (uMouth > 0.5) { float lwd = 0.0250 - 0.0032 * uFem, lx = abs(q.x), u = lx / lwd, wl = pow(max(0.0, 1.0 - u * u), 0.65), up = 0.0186 + (0.0098 + 0.0010 * exp(-pow((lx - 0.0062) / 0.0032, 2.0)) - 0.0008 * exp(-pow(lx / 0.0028, 2.0))) * wl, dn = 0.0184 - 0.0100 * wl, lp = smoothstep(up + 0.0009, up - 0.0009, q.y) * smoothstep(dn - 0.0011, dn + 0.0011, q.y) * step(0.045, q.z) * step(lx, lwd);
      lips = lp; s = mix(s, s * mix(vec3(0.86, 0.60, 0.58), vec3(0.82, 0.48, 0.47), uFem), lp * 0.85); s *= 1.0 - 0.45 * lp * (1.0 - smoothstep(0.0, 0.0030, abs(q.y - 0.0185) - 0.0006)); { float cr = vn3(vec3(q.x * 900.0, q.y * 60.0, 2.0)); o.h -= lp * near * smoothstep(0.50, 0.90, cr) * 0.00005; s *= 1.0 - lp * smoothstep(0.5, 0.95, cr) * 0.09; } } float red = clamp(bell(length((vec3(abs(q.x), q.yz) - vec3(0.043, 0.056, 0.064)) * vec3(1.0, 1.2, 1.0)), 0.0, 0.022) + bell(length(q - vec3(0.0, 0.058, 0.100)), 0.0, 0.016) * 0.9 + smoothstep(0.068, 0.082, abs(q.x)) * 0.8, 0.0, 1.0); s = mix(s, s * vec3(1.06, 0.72, 0.66), red * (0.34 + 0.16 * old - 0.16 * uFem)); s = mix(s, s * vec3(0.94, 0.84, 0.79), smoothstep(0.30, 0.85, n34 * 0.7 + n13 * 0.3) * 0.45);
    s = mix(s, s * vec3(0.62, 0.48, 0.47), (1.0 - smoothstep(0.013, 0.028, ds)) * fr * (0.28 + 0.22 * old)); float rim = (1.0 - smoothstep(0.0, 0.0017, abs(le - 0.0138))) * (1.0 - smoothstep(0.0026, 0.0056, abs(e.y))) * fr * smoothstep(0.0010, 0.0060, e.z); s = mix(s, s * vec3(0.62, 0.30, 0.27), rim * 0.85); s = mix(s, vec3(0.020, 0.013, 0.010), rim * step(0.0, e.y) * 0.72);
    float pk = (1.0 - 0.45 * uFem) * (0.75 + 0.35 * old) * mix(0.55, 1.0, smoothstep(0.35, 0.65, n34)) * (1.0 - 0.75 * (1.0 - smoothstep(0.010, 0.020, ds)) * fr); vec3 pr = pores(bp, bn, dx, dy, bp.y < 1.3 ? 2.0 : 1.75); o.g += pr.xy * pk * sk * 0.95; s *= mix(1.0, 0.80 + 0.21 * pr.z, 0.8 * pk);
    float aged = smoothstep(0.15, 1.0, old), fw = vn3(q * vec3(26.0, 8.0, 26.0) + sd), fl3 = pow(0.5 + 0.5 * sin(q.y * 560.0 + fw * 5.0), 6.0); o.h += near * (bell(q.y, 0.139, 0.015) * fl3 * smoothstep(0.046, 0.020, abs(q.x)) * smoothstep(0.30, 0.55, vn3(q * vec3(40.0, 130.0, 40.0) + sd)) * -0.00045 * aged * fr + bell(abs(q.x), 0.006, 0.0025) * bell(q.y, 0.108, 0.010) * -0.0006 * aged * fr);
    { // brows: short hairs that stand up near the nose, lie along the bone, and turn down at the tail. Each grows from a root on
      // the bone line (r1: up and outwards, r2: along it), and no two are equally long, so there is no edge to see
      float bx = abs(q.x), by = 0.1085 + (bx - 0.030) * 0.10 - max(0.0, bx - 0.038) * 0.55, hv = (0.0043 + 0.0012 * old - 0.0009 * uFem) * mix(1.0, 0.42, smoothstep(0.030, 0.058, bx)), uu = (bx - 0.0085) / 0.0475, yy = q.y - by, rim0 = abs(yy / hv + 0.10);
      if (rim0 < 2.0 && uu > 0.0 && uu < 1.02 && q.z > 0.035) { float r1 = bx - yy * mix(0.45, 2.4, smoothstep(0.0, 0.6, uu)), r2 = yy + (bx - 0.030) * 0.22, lie = smoothstep(0.38, 0.70, uu);
        float len = mix(vn3(vec3(r1 * 1250.0, yy * 120.0, 11.0)), vn3(vec3(bx * 120.0, r2 * 1500.0, 13.0)), lie), den = smoothstep(1.45, mix(0.40, 0.25, uFem), rim0 + (len - 0.5) * 1.15 + (n90 - 0.5) * 0.5) * smoothstep(0.0, 0.18, uu + (len - 0.5) * 0.10) * smoothstep(1.02, 0.72, uu);
        float hr = mix(vn3(vec3(r1 * 2300.0, yy * 200.0, 31.0)), vn3(vec3(bx * 190.0, r2 * 2700.0, 33.0)), lie), det = 1.0 - smoothstep(0.00022, 0.00070, px), cv = clamp(den * (0.92 + 0.04 * old - 0.12 * uFem) * mix(1.0, 0.62 + 0.62 * smoothstep(0.30, 0.66, hr), det), 0.0, 1.0);
        s = mix(s, uHair * mix(vec3(1.05), vec3(0.56, 0.49, 0.43), old), cv * 0.86); brow = cv; o.h += cv * 0.00010 * near * mix(1.0, 0.6 + 0.8 * hr, det); } }
    float sb = smoothstep(0.066, 0.040, q.y + max(0.0, 0.03 - q.z) * 0.9) * smoothstep(-0.075, -0.045, q.y) * smoothstep(0.0, 0.02, q.z + 0.012); sb *= 1.0 - uFem; vec4 A = textureGrad(tNoise, bp * 62.0 + sd, dx * 62.0, dy * 62.0), B = textureGrad(tNoise, bp * 21.0 + sd, dx * 21.0, dy * 21.0); float dots = mix(clamp(0.40 + (A.w * 0.6 + A.y * 0.4 - 0.5) * 2.4, 0.0, 1.0), clamp((1.0 - pr.z) * 3.2, 0.0, 1.0), fine * 0.85); s = mix(s, mix(s * vec3(0.60, 0.57, 0.57), uHair, 0.25), sb * (0.40 + 0.60 * dots) * (0.62 + 0.36 * old) * (0.80 + 0.40 * n90)); float rr = mix(0.60, 0.50, red) - 0.06 * n34;
    { // the unevenness a face has at the size of a lentil, open pores on nose, cheeks and chin, and where it is greasy. Two looks into the noise block, which fades by itself
      vec3 qa = vec3(abs(q.x), q.yz); float calm = 1.0 - 0.75 * (1.0 - smoothstep(0.013, 0.024, ds)) * fr, zone = 0.35 + 0.65 * clamp(bell(length((qa - vec3(0.022, 0.050, 0.095)) * vec3(1.0, 0.9, 0.7)), 0.0, 0.034) + bell(length(q - vec3(0.0, -0.010, 0.092)), 0.0, 0.022), 0.0, 1.0), pit = (1.0 - smoothstep(0.07, 0.27, A.z)) * zone, b1 = B.x * 0.62 + n34 * 0.38, am = (0.55 + 0.45 * old) * (1.0 - 0.45 * uFem) * fr;
      float oil = clamp(bell(length((q - vec3(0.0, 0.078, 0.100)) * vec3(1.5, 0.8, 1.0)), 0.0, 0.042) + bell(length((q - vec3(0.0, 0.136, 0.085)) * vec3(0.7, 1.2, 1.0)), 0.0, 0.032) * 0.8 + bell(length(q - vec3(0.0, -0.016, 0.092)), 0.0, 0.016) * 0.6, 0.0, 1.0);
      o.h += (B.y * 0.00028 + A.y * 0.00013 - pit * 0.00010) * (0.75 + 0.55 * old) * (1.0 - 0.30 * uFem) * calm * sk; rr += 0.03 + (pit * 0.20 + (B.y - 0.5) * 0.40 + (n90 - 0.5) * 0.12) * calm - 0.07 * oil;
      s *= 1.0 + ((B.y - 0.5) * 0.34 + (A.y - 0.5) * 0.18 - pit * 0.07) * calm; s *= mix(vec3(1.0), vec3(0.66, 0.52, 0.44), (1.0 - smoothstep(0.05, 0.17, B.z)) * smoothstep(0.42, 0.66, n34) * (0.35 + 0.40 * old) * (1.0 - 0.5 * uFem)); s *= mix(vec3(1.0), vec3(0.94, 0.76, 0.71), smoothstep(0.50, 0.66, b1) * 0.66 * am); s *= mix(vec3(1.0), vec3(1.07, 1.08, 1.05), smoothstep(0.48, 0.34, b1) * am); }
    if (bp.y < 1.16 && abs(bp.x) > 0.44) { vec3 hr = handRelief(bp, bn, px, 0.0, old); o.h += hr.x * sk * (1.0 - 0.35 * uFem); s *= mix(vec3(1.0), vec3(1.02, 0.74, 0.68), clamp(hr.y, 0.0, 1.0) * 0.75) * mix(vec3(1.0), vec3(0.60, 0.46, 0.42), hr.z * 0.8); rr = clamp(rr + 0.07, 0.0, 1.0); }
    { vec2 fl2 = faceLines(q, old, uFem); o.h += fl2.x * mix(0.35, 1.0, near); s *= mix(vec3(1.0), vec3(0.74, 0.60, 0.55), clamp(fl2.y * 1.5, 0.0, 0.85)); }
    s = mix(s, s * vec3(0.66, 0.60, 0.54), smoothstep(0.62, 0.86, n13 * 0.6 + n34 * 0.4) * mix(0.15, 0.6, SUITW));                                                                            // dust and sweat
    if (w1.x > 0.004) { float h1 = w1.x / sk, top = smoothstep(0.10, 0.16, q.y) * (1.0 - smoothstep(0.045, 0.072, abs(q.x))); vec3 fa = vec3(q.x * 420.0, q.z * 22.0 + q.y * 22.0, sd), fs = vec3(q.z * 400.0 + q.y * mix(60.0, 330.0, uFem), q.y * 26.0 - q.z * 20.0 * uFem, sd + 3.0); float wob = (n13 - 0.5) * 26.0; fa.x += wob; fs.x += wob; if (ex.x > 0.5) { fa = vec3(ex.y * 13.0 + n13 * 2.0, q.y * 9.0, floor(n5 * 9.0)); fs = fa; } float a1 = mix(vn3(fs * vec3(0.30, 1.0, 1.0)), vn3(fa * vec3(0.30, 1.0, 1.0)), top), a2 = mix(vn3(fs), vn3(fa), top), cl = a1 * 0.6 + a2 * 0.4; vec3 hc = uHair * (0.45 + 1.15 * cl); hc = mix(hc, hc * 1.5 + 0.03, old * smoothstep(0.55, 0.8, a2) * 0.6);
      float cov = smoothstep(0.02, 0.55, h1 * 1.25 - (1.0 - a2) * 0.55 * (1.0 - smoothstep(0.75, 1.0, h1))); float tpr = mix(taper(q), 1.0, uFem), thn = step(0.95, old); cov *= mix(0.30, 1.0, smoothstep(0.0, 0.7, tpr)) * (1.0 - 0.55 * thn); s = mix(s, mix(s * mix(0.80, 0.50, tpr), hc * 0.72, cov), smoothstep(0.0, 0.30, h1)); rr = mix(rr, 0.72, cov); o.h += cov * near * (a1 * 0.0007 + a2 * 0.0004); o.sss -= cov; }
#ifdef CIVIL
    { float nl = smoothstep(0.35, 0.65, ex.x) * step(bp.y, 1.3); s = mix(s, uSkin * vec3(1.18, 0.98, 0.92) + vec3(0.050, 0.038, 0.032), nl * 0.75); rr = mix(rr, 0.30, nl); }
#endif
    c += s * sk; r += rr * sk; o.sss += 1.0; o.sss *= sk;
  }
  // ---- eyes
  if (w1.w > 0.05) {
    vec3 e0 = vec3(q.x - sign(q.x) * 0.0312, q.y - 0.0835, q.z - 0.0618), e = normalize(e0); vec2 g = e.xy - uGaze.xy; float rr = length(g), ir = 1.0 - smoothstep(0.400, 0.465, rr), pu = 1.0 - smoothstep(0.150, 0.190, rr), an = atan(g.y, g.x), fib = 0.55 + 0.45 * vn3(vec3(an * 9.0, rr * 5.0, 3.0)), ve = (1.0 - smoothstep(0.0, 0.09, abs(vn3(vec3(e.xy * 7.0, 4.0)) - 0.5))) * smoothstep(0.45, 0.85, abs(e.x - uGaze.x));
    // where the two lids are now (facerig.js); the upper one throws a soft shadow on the ball, the lower one holds a line of water
    float sx = e0.x * sign(q.x), ld = mix(uFace[1].y, uFace[1].x, step(0.0, q.x)), c0 = clamp((sx - 0.0002) / 0.0142, -1.0, 1.0), cb = 1.0 - c0 * c0, cu = clamp(c0 + 0.0915 * cb, -1.0, 1.0), cd = clamp(c0 - 0.1127 * cb, -1.0, 1.0), up = 0.0052 * uOpen * pow(max(1.0 - cu * cu, 0.0), 0.40) + sx * 0.055, lo = -0.0042 * pow(max(1.0 - cd * cd, 0.0), 0.46) + sx * 0.055; up += 0.0015 * uFace[4].w - (up - lo) * 0.90 * ld; lo += (up - lo) * 0.10 * ld + 0.0020 * uFace[1].z;
    float du = up - e0.y, dl = e0.y - lo, edge = 0.0142 - abs(sx - 0.0002); gOcc = mix(0.22, 1.0, smoothstep(-0.0004, 0.0036, du)) * mix(0.60, 1.0, smoothstep(-0.0002, 0.0014, dl)) * mix(0.50, 1.0, smoothstep(0.0002, 0.0042, edge)); gOcc = mix(1.0, gOcc, w1.w); gFine = step(0.5, w1.w);
    vec3 wc = mix(vec3(0.365, 0.335, 0.312), vec3(0.29, 0.115, 0.095), clamp(ve * (0.14 + 0.32 * old) + (1.0 - smoothstep(0.0010, 0.0062, edge)) * 0.55, 0.0, 1.0)), ic = uIris * fib * (1.15 + 0.9 * smoothstep(0.20, 0.34, rr) * (1.0 - smoothstep(0.34, 0.42, rr)));
    ic *= (1.0 - smoothstep(0.32, 0.46, rr) * 0.60) * (0.70 + 0.95 * smoothstep(0.16, -0.36, g.y)); vec3 s = mix(wc, ic, ir); s = mix(s, vec3(0.003), pu);   /* light from above gathers in the lower half of the iris */
    o.h += w1.w * (0.00094 * max(0.0, 1.0 - rr * rr / 0.2116) + 0.00045 * (1.0 - smoothstep(0.0, 0.0012, dl))); c += s * w1.w; r += mix(0.16, 0.05, ir) * w1.w; o.eye = w1.w; o.sss += w1.w * 0.5;
  }
  o.c = c; o.r = clamp(r, 0.04, 1.0); return o;
}`;
