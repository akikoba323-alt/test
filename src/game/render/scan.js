// Photographed surfaces (CC0, see docs/game/assets.md) as two texture arrays: colour levelled to a
// common mean, and normal.xy + roughness.
export const scanU = { tScC: { value: null }, tScN: { value: null } };
export const SCAN_GLSL = `
uniform sampler2DArray tScC, tScN;
struct Scan { vec3 c; vec3 dn; float r; };
// c comes back as a ratio around 1; 'tile' is metres per repeat
Scan scan(int l, vec3 P, vec3 N, float tile, vec3 dx, vec3 dy) {
  vec3 w = pow(abs(N), vec3(8.0)); w /= w.x + w.y + w.z; float k = 1.0 / tile, lf = float(l); P *= k; dx *= k; dy *= k; Scan s; s.c = vec3(0.0); s.dn = vec3(0.0); s.r = 0.0;
  if (w.x > 0.04) { s.c += textureGrad(tScC, vec3(P.zy, lf), dx.zy, dy.zy).rgb * w.x; vec3 n = textureGrad(tScN, vec3(P.zy, lf), dx.zy, dy.zy).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(0.0, t.y, t.x) * w.x; s.r += n.z * w.x; }
  if (w.y > 0.04) { s.c += textureGrad(tScC, vec3(P.xz, lf), dx.xz, dy.xz).rgb * w.y; vec3 n = textureGrad(tScN, vec3(P.xz, lf), dx.xz, dy.xz).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(t.x, 0.0, t.y) * w.y; s.r += n.z * w.y; }
  if (w.z > 0.04) { s.c += textureGrad(tScC, vec3(P.xy, lf), dx.xy, dy.xy).rgb * w.z; vec3 n = textureGrad(tScN, vec3(P.xy, lf), dx.xy, dy.xy).rgb; vec2 t = n.xy * 2.0 - 1.0; t /= max(0.35, sqrt(max(0.0, 1.0 - dot(t, t)))); s.dn += vec3(t.x, t.y, 0.0) * w.z; s.r += n.z * w.z; }
  s.c *= 5.0; return s;
}
float lumi(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
