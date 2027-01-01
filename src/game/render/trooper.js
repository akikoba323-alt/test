// The guards' equipment: faded heavy cotton, woven nylon, moulded plastic, rubber and painted shell, each worn
// the way it wears. Bind-pose space, same calling convention as live.js.
import { FOLD_GLSL } from './fold.js';
export const TROOP_GLSL = /* glsl */ `
${FOLD_GLSL}
struct Live { vec3 c; float r; float h; float sss; float eye; vec2 g; };
float l1(float x, float c, float w) { return 1.0 - smoothstep(0.0, w, abs(x - c)); }
// w0 lens, cloth, boots and mask, gloves | w1 nylon, shell, plastic, strip ; ex: lamp, dirt, blood
Live troop(vec3 bp, vec4 w0, vec4 w1, vec4 ex, float ao, vec3 bn, float px, vec3 dx, vec3 dy) {
  Live o; o.h = 0.0; o.sss = 0.0; o.eye = 0.0; o.g = vec2(0.0); float near = 1.0 - smoothstep(0.0012, 0.0060, px), fine = 1.0 - smoothstep(0.0003, 0.0012, px); vec3 c = vec3(0.0); float r = 0.0;
  float n5 = vn3(bp * 5.0 + 3.1), n13 = vn3(bp * 13.0 + 1.7), n34 = vn3(bp * 34.0), n90 = vn3(bp * 90.0); Scan F = scan(2, bp, bn, 0.55, dx, dy), W = scan(6, bp, bn, 0.070, dx, dy), K = scan(5, bp, bn, 0.30, dx, dy); float fl = clamp(lumi(F.c), 0.3, 1.6), wv = mix(1.0, clamp(lumi(W.c), 0.35, 1.6), near), kl = clamp(lumi(K.c), 0.3, 1.6);
  float edge = smoothstep(0.86, 1.0, ao) * smoothstep(0.42, 0.70, n34 * 0.55 + n13 * 0.45), dust = clamp(smoothstep(0.52, 0.80, n13 * 0.45 + n34 * 0.25 + n5 * 0.2 + smoothstep(0.75, 0.05, bp.y) * 0.34 + ex.y * 0.10) * 0.75, 0.0, 1.0); const vec3 DU = vec3(0.235, 0.215, 0.180);
  if (w0.y > 0.004) { // fatigues: worn pale on the folds, seams at the sides and sleeve heads
    vec3 s = vec3(0.100, 0.110, 0.102) * (0.80 + 0.30 * n5) * (0.66 + 0.38 * wv) * (0.84 + 0.20 * fl); vec3 fo = folds(bp, 0.0); o.g += fo.xy * w0.y * 1.1; s *= clamp(1.0 + min(fo.z, 0.0) * 150.0 + max(fo.z, 0.0) * 70.0, 0.45, 1.25); float ax = abs(bp.x), se = l1(bp.z, -0.004, 0.0024 + px) * step(0.10, ax) * step(bp.y, 1.38); s *= 1.0 - se * 0.35; o.h -= w0.y * se * 0.0010 * near; s = mix(s, DU, dust * 0.42); s = mix(s, vec3(0.026, 0.024, 0.021), (1.0 - ao) * 0.45); c += s * w0.y; r += 0.90 * w0.y; o.h += w0.y * near * ((wv - 1.0) * 0.00030 + n34 * 0.0004); }
  if (w1.x > 0.004) { // nylon: coarse weave, stitching lines, fluff at the corners
    vec3 s = vec3(0.036, 0.038, 0.037) * (0.84 + 0.26 * n13) * (0.86 + 0.18 * fl); float we = sin(bp.x * 1900.0) * sin((bp.y + bp.z) * 1900.0); s *= 1.0 + 0.16 * we * fine; s = mix(s, vec3(0.110, 0.112, 0.105), edge * 0.45); s = mix(s, DU, dust * 0.20); s *= 0.55 + 0.45 * smoothstep(0.1, 0.8, ao); c += s * w1.x; r += 0.82 * w1.x; o.h += w1.x * near * (n34 * 0.0005 + n90 * 0.0002) + w1.x * fine * we * 0.00010; }
  if (w1.y > 0.004) { // painted shell: sprayed texture, chips down to the grey under it
    float ch = smoothstep(0.90, 0.97, vn3(bp * vec3(52.0, 120.0, 52.0)) * 0.6 + n34 * 0.4 + edge * 0.30), sc = smoothstep(0.94, 0.99, vn3(bp * vec3(40.0, 210.0, 40.0))) + smoothstep(0.95, 0.99, vn3(bp * vec3(210.0, 46.0, 70.0))); vec3 s = vec3(0.068, 0.072, 0.064) * (0.86 + 0.24 * n13); s = mix(s, vec3(0.19, 0.19, 0.18), clamp(ch + sc * 0.5, 0.0, 1.0) * 0.7 * near); s = mix(s, DU * 0.8, dust * 0.40); s *= 0.6 + 0.4 * smoothstep(0.1, 0.7, ao); c += s * w1.y; r += mix(0.56, 0.78, dust) * w1.y; o.h += w1.y * near * ((vn3(bp * 620.0) - 0.5) * 0.00022 * fine - clamp(ch, 0.0, 1.0) * 0.0002); }
  if (w1.z > 0.004) { vec3 s = vec3(0.024, 0.0245, 0.025) * (0.75 + 0.5 * kl); s = mix(s, vec3(0.105, 0.105, 0.100), edge * 0.55); s = mix(s, DU * 0.7, dust * 0.26); c += s * w1.z; r += mix(0.44, 0.62, n34) * w1.z; o.h += w1.z * near * n90 * 0.00018; }
  if (w0.z + w0.w > 0.004) { float w = w0.z + w0.w; vec3 s = vec3(0.027, 0.0255, 0.024) * (0.65 + 0.65 * kl); s = mix(s, DU * 0.85, dust * (0.30 + 0.45 * smoothstep(0.35, 0.0, bp.y))); c += s * w; r += mix(0.46, 0.85, max(dust, 0.3 * n34)) * w; o.h += w * near * ((kl - 1.0) * 0.00035 + n90 * 0.0002); }
  if (w1.w > 0.004) { float b = step(0.55, fract((bp.x + bp.y * 0.55) * 46.0)); vec3 s = mix(vec3(0.30, 0.31, 0.30), vec3(0.030), b) * (0.7 + 0.4 * n34); c += mix(s, DU, dust * 0.4) * w1.w; r += 0.42 * w1.w; }
  if (w0.x > 0.004) { c += vec3(0.006, 0.008, 0.010) * w0.x; r += mix(0.05, 0.30, dust * 0.8) * w0.x; }
  o.c = c; o.r = clamp(r, 0.04, 1.0); return o;
}`;
