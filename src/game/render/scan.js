// Photographed surfaces (CC0, see docs/game/assets.md) as two texture arrays: colour levelled to a
// common mean, and normal.xy + roughness.
export const scanU = { tScC: { value: null }, tScN: { value: null } };
export const SCAN_GLSL = `
uniform sampler2DArray tScC, tScN;
struct Scan { vec3 c; vec3 dn; float r; };
// Where a surface leans between two of the three directions it is photographed from, every point takes only one of them, by
// lot, in proportion; the pictures that follow even it out (post.js), and it costs no more than a flat wall. Two by two
// points draw the same lot, because relief is worked out from the difference between them
float lot(float k) { return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy * 0.5) + k, vec2(0.06711056, 0.00583715))) + uFr * 1.7); }
vec3 one(vec3 w, float k) { float r = lot(k) * (w.x + w.y + w.z); return r < w.x ? vec3(1.0, 0.0, 0.0) : r < w.x + w.y ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0); }
// c comes back as a ratio around 1; 'tile' is metres per repeat
Scan scan(int l, vec3 P, vec3 N, float tile, vec3 dx, vec3 dy) {
  vec3 w = one(pow(abs(N), vec3(8.0)), 0.0); float k = 1.0 / tile, lf = float(l); P *= k; dx *= k; dy *= k; Scan s; s.c = vec3(0.0); s.dn = vec3(0.0); s.r = 0.0;
  if (w.x > 0.04) { s.c += textureGrad(tScC, vec3(P.zy, lf), dx.zy, dy.zy).rgb * w.x; vec3 n = textureGrad(tScN, vec3(P.zy, lf), dx.zy, dy.zy).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(0.0, t.y, t.x) * w.x; s.r += n.z * w.x; }
  if (w.y > 0.04) { s.c += textureGrad(tScC, vec3(P.xz, lf), dx.xz, dy.xz).rgb * w.y; vec3 n = textureGrad(tScN, vec3(P.xz, lf), dx.xz, dy.xz).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(t.x, 0.0, t.y) * w.y; s.r += n.z * w.y; }
  if (w.z > 0.04) { s.c += textureGrad(tScC, vec3(P.xy, lf), dx.xy, dy.xy).rgb * w.z; vec3 n = textureGrad(tScN, vec3(P.xy, lf), dx.xy, dy.xy).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(t.x, t.y, 0.0) * w.z; s.r += n.z * w.z; }
  s.c *= 5.0; return s;
}
float lumi(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
