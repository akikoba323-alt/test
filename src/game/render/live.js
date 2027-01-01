// The living, up close: skin with blood under it, eyes that are wet and follow something, hair, and a
// coated work suit that has been worn, washed, taped and dragged along salt. Bind-pose space.
export const LIVE_GLSL = /* glsl */ `
struct Live { vec3 c; float r; float h; float sss; float eye; };
float l1(float x, float c, float w) { return 1.0 - smoothstep(0.0, w, abs(x - c)); }
// w0 skin, suit, rubber, tape | w1 hair, helmet, gear, eye ; ex: lamp, dirt, blood, filter
Live live(vec3 bp, vec4 w0, vec4 w1, vec4 ex, float ao, vec3 bn, float px, vec3 dx, vec3 dy) {
  Live o; vec3 q = bp - vec3(0.0, 1.605, 0.0); float near = 1.0 - smoothstep(0.0012, 0.0060, px), fine = 1.0 - smoothstep(0.0003, 0.0012, px), old = uWho.x, sd = uWho.y * 11.3;
  float n5 = vn3(bp * 5.0 + sd), n13 = vn3(bp * 13.0 + sd), n34 = vn3(bp * 34.0 + sd), n90 = vn3(bp * 90.0 + sd); o.h = 0.0; o.sss = 0.0; o.eye = 0.0; vec3 c = vec3(0.0); float r = 0.0;
  Scan F = scan(2, bp * 1.0 + sd, bn, 0.55, dx, dy), K = scan(5, bp + sd, bn, 0.42, dx, dy); float fl = clamp(lumi(F.c), 0.3, 1.6), kl = clamp(lumi(K.c), 0.3, 1.6);
  // ---- suit: cotton under a coat of rubber paint. Shiny where it is whole, chalky where it has cracked
  if (w0.y > 0.004) {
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
    c += s * w0.y; r += rr * w0.y; o.h += w0.y * ((1.0 - crack) * 0.0 + n34 * 0.0007 * near + sin((bp.x + bp.z) * 1500.0) * sin(bp.y * 1500.0) * 0.00005 * fine);
  }
  if (w0.z > 0.004) { vec3 s = vec3(0.030, 0.031, 0.033) * (0.8 + 0.5 * n13); float web = step(0.9, bp.y) * step(bp.y, 1.50), du = smoothstep(0.5, 0.8, n34 * 0.5 + n13 * 0.4 + smoothstep(0.3, 0.0, bp.y) * 0.6); s = mix(s, vec3(0.30, 0.285, 0.25), du * 0.42); o.h += w0.z * near * (web * sin(bp.y * 900.0) * 0.0002 + n90 * 0.0003); c += s * w0.z; r += mix(mix(0.50, 0.86, web), 0.9, du) * w0.z; }
  if (w0.w > 0.004) { float fil = ex.w; vec3 s = mix(vec3(0.42, 0.36, 0.25), vec3(0.34, 0.115, 0.10), fil) * (0.72 + 0.4 * n34); float wr = sin(bp.x * 210.0 + bp.y * 150.0 + n13 * 9.0); o.h += w0.w * near * (wr * 0.00028 + n34 * 0.0010) * (1.0 - fil); s = mix(s, vec3(0.06, 0.05, 0.04), smoothstep(0.55, 0.85, n34 * 0.7 + (1.0 - ao) * 0.7) * 0.6); c += s * w0.w; r += mix(0.46, 0.8, fil) * w0.w; }
  // ---- helmet: scratched shell, scuffs down to another colour
  if (w1.y > 0.004) { float sc = smoothstep(0.93, 0.985, vn3(bp * vec3(36.0, 190.0, 36.0) + sd)) + smoothstep(0.94, 0.99, vn3(bp * vec3(190.0, 40.0, 60.0) + sd)), di = smoothstep(0.48, 0.80, n13 * 0.5 + n34 * 0.3 + (1.0 - ao) * 0.8); vec3 s = uHat * (0.88 + 0.2 * n13); s = mix(s, uHat * 0.45 + 0.10, clamp(sc, 0.0, 1.0) * near * 0.7); s = mix(s, vec3(0.11, 0.098, 0.078), di * 0.62); o.h -= w1.y * clamp(sc, 0.0, 1.0) * 0.00016 * near; c += s * w1.y; r += mix(0.34, 0.74, max(di, clamp(sc, 0.0, 1.0))) * w1.y; }
  if (w1.z > 0.004) { vec3 s = vec3(0.052, 0.054, 0.056) * (0.7 + 0.6 * kl); float wear = smoothstep(0.90, 1.0, ao) * smoothstep(0.40, 0.65, n34); s = mix(s, vec3(0.22, 0.215, 0.20), wear * 0.6); c += s * w1.z; r += mix(0.42, 0.55, wear) * w1.z; }
  // ---- skin
  float sk = w0.x + w1.x; if (sk > 0.004) {
    vec3 e = vec3(abs(q.x) - 0.0312, q.y - 0.0835, q.z - 0.0650); float fr = step(0.02, q.z), ds = length(e * vec3(1.0, 1.25, 0.7)), le = length(e);
    vec3 s = uSkin; float red = clamp(bell(length((vec3(abs(q.x), q.yz) - vec3(0.043, 0.056, 0.064)) * vec3(1.0, 1.2, 1.0)), 0.0, 0.022) + bell(length(q - vec3(0.0, 0.058, 0.100)), 0.0, 0.016) * 0.9 + smoothstep(0.068, 0.082, abs(q.x)) * 0.8, 0.0, 1.0); s = mix(s, s * vec3(1.06, 0.72, 0.66), red * (0.55 + 0.3 * old)); s = mix(s, s * vec3(0.92, 0.80, 0.74), smoothstep(0.42, 0.72, n34) * 0.45);
    s = mix(s, s * vec3(0.62, 0.48, 0.47), (1.0 - smoothstep(0.013, 0.030, ds)) * fr * (0.62 + 0.25 * old)); float rim = (1.0 - smoothstep(0.0, 0.0017, abs(le - 0.0138))) * (1.0 - smoothstep(0.0026, 0.0056, abs(e.y))) * fr; s = mix(s, s * vec3(0.62, 0.30, 0.27), rim * 0.85); s = mix(s, vec3(0.020, 0.013, 0.010), rim * step(0.0, e.y) * 0.72);
    o.h += near * (n90 * 0.00022 + (vn3(bp * 420.0) - 0.5) * 0.00012) ; o.h -= fine * smoothstep(0.55, 0.9, vn3(bp * 760.0)) * 0.00009;
    o.h += near * (0.35 + 0.9 * old) * (bell(q.y, 0.137, 0.020) * sin(q.y * 640.0 + vn3(q * vec3(34.0, 10.0, 34.0) + sd) * 8.0) * 0.00030 * fr + (1.0 - smoothstep(0.018, 0.034, ds)) * smoothstep(0.0145, 0.0185, ds) * step(0.010, abs(q.x) - 0.0312) * sin(e.y * 1300.0 + e.x * 260.0) * 0.00022 + bell(abs(q.x), 0.006, 0.0025) * bell(q.y, 0.108, 0.010) * -0.0006 * fr);
    float hs = vn3(vec3(abs(q.x) * 380.0 + q.y * 520.0, q.y * 190.0 - abs(q.x) * 60.0, 2.0)), by = 0.1085 + (abs(q.x) - 0.030) * 0.10 - max(0.0, abs(q.x) - 0.038) * 0.55, brow = (1.0 - smoothstep(0.30, 1.0, length(vec2((abs(q.x) - 0.0310) / 0.0235, (q.y - by) / (0.0052 + 0.0012 * old))))) * step(0.035, q.z); s = mix(s, uHair * 1.15, brow * smoothstep(0.18, 0.55, hs) * 0.94); o.h += brow * hs * 0.0005 * near;
    float sb = smoothstep(0.066, 0.040, q.y + max(0.0, 0.03 - q.z) * 0.9) * smoothstep(-0.075, -0.045, q.y) * smoothstep(0.0, 0.02, q.z + 0.012); float dots = mix(0.5, smoothstep(0.52, 0.72, vn3(bp * 820.0)), fine); s = mix(s, mix(s * 0.72, uHair, 0.45), sb * (0.35 + 0.55 * dots) * (0.55 + 0.35 * old)); float rr = mix(0.50, 0.40, red) - 0.06 * n34;
    s = mix(s, s * vec3(0.66, 0.60, 0.54), smoothstep(0.62, 0.86, n13 * 0.6 + n34 * 0.4) * 0.6);                                                                            // dust and sweat
    if (w1.x > 0.004) { vec2 d = vec2(q.x, q.z + 0.040); float an = atan(d.x, d.y), rl = length(d), st = vn3(vec3(an * 34.0, rl * 16.0 - q.y * 9.0, sd)), s2 = vn3(vec3(an * 120.0 / max(0.35, rl * 14.0), rl * 26.0 - q.y * 18.0, sd + 4.0)); vec3 hc = uHair * (0.5 + 1.1 * s2); float h1 = w1.x / sk; s = mix(s, mix(s * 0.6, hc, smoothstep(0.10, 0.34, st * 0.5 + s2 * 0.5 + 0.1)), h1); rr = mix(rr, 0.58, h1); o.h += h1 * near * (st * 0.0016 + s2 * 0.0006); o.sss -= h1; }
    c += s * sk; r += rr * sk; o.sss += 1.0; o.sss *= sk;
  }
  // ---- eyes
  if (w1.w > 0.05) {
    vec3 e = normalize(vec3(q.x - sign(q.x) * 0.0312, q.y - 0.0835, q.z - 0.0650)); vec2 g = e.xy - uGaze.xy; float rr = length(g), ir = 1.0 - smoothstep(0.415, 0.455, rr), pu = 1.0 - smoothstep(0.155, 0.185, rr), an = atan(g.y, g.x), fib = 0.55 + 0.45 * vn3(vec3(an * 9.0, rr * 5.0, 3.0)), ve = (1.0 - smoothstep(0.0, 0.09, abs(vn3(vec3(e.xy * 7.0, 4.0)) - 0.5))) * smoothstep(0.45, 0.85, abs(e.x - uGaze.x));
    vec3 wc = mix(vec3(0.50, 0.46, 0.42), vec3(0.34, 0.11, 0.09), clamp(ve * (0.5 + 0.4 * old) + smoothstep(0.62, 1.0, abs(e.x)) * 0.5, 0.0, 1.0)), ic = uIris * fib * (1.0 + 0.9 * smoothstep(0.20, 0.34, rr) * (1.0 - smoothstep(0.34, 0.42, rr))); ic *= 1.0 - smoothstep(0.37, 0.45, rr) * 0.75; vec3 s = mix(wc, ic, ir); s = mix(s, vec3(0.003), pu); s *= 0.42 + 0.58 * smoothstep(0.36, 0.02, e.y);
    float lid = smoothstep(0.0, 0.06, (1.0 - uGaze.z) * 0.95 - (0.42 - e.y)); s = mix(s, uSkin * vec3(0.66, 0.52, 0.50), lid); c += s * w1.w; r += mix(0.045, 0.5, lid) * w1.w; o.eye = w1.w * (1.0 - lid);
  }
  o.c = c; o.r = clamp(r, 0.04, 1.0); return o;
}`;
