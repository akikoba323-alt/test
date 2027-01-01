// A face that moves the way muscles move it. Every action pulls a patch of skin in one direction and
// fades out where the muscle ends; lids slide over the ball of the eye, lips purse, press and part, the
// jaw is a joint. Evaluated per vertex in the bind pose, head-local metres (+x the person's left), and
// the normals follow from the moved surface itself.
import * as THREE from 'three';

// names of the actions, in the order the shader reads them
export const ACT = ['browIn', 'browOutL', 'browOutR', 'knit', 'lidL', 'lidR', 'squint', 'cheek', 'smileL', 'smileR', 'stretch', 'sneer', 'upLip', 'loLip', 'purse', 'press', 'chin', 'puff', 'flare', 'wide'];
export const faceUniforms = () => ({ uFace: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uFaceOn: { value: 1 }, uOpen: { value: 1 } });
export function setFace(u, a) { const F = u.uFace.value; for (let i = 0; i < ACT.length; i++) F[i >> 2].setComponent(i & 3, a[i]); }

export const FACE_GLSL = /* glsl */ `
uniform vec4 uFace[5]; uniform float uFaceOn, uOpen;
float fb(float x, float w) { x /= w; return exp(-x * x); }
float fs(float a, float b, float x) { return smoothstep(a, b, x); }
vec3 faceMove(vec3 q, float lash) {
  vec4 A0 = uFace[0], A1 = uFace[1], A2 = uFace[2], A3 = uFace[3], A4 = uFace[4];
  float s = q.x < 0.0 ? -1.0 : 1.0, x = abs(q.x), y = q.y, L = smoothstep(-0.010, 0.010, q.x), front = smoothstep(0.012, 0.040, q.z); vec3 d = vec3(0.0);
  // ---- forehead and brows. Skin is carried up as far as the hair, least at the top
  float up = fs(0.0955, 0.1075, y + max(0.0, x - 0.040) * 0.5) * (1.0 - fs(0.118, 0.156, y)), bi = fb(x - 0.010, 0.019), bo = fb(x - 0.043, 0.020), out_ = mix(A0.z, A0.y, L);
  d.y += up * (A0.x * 0.0068 * bi + out_ * 0.0066 * bo); d.z += up * (abs(A0.x) * bi + abs(out_) * bo) * 0.0004;
  { float w = fb(x - 0.013, 0.015) * fs(0.088, 0.103, y) * (1.0 - fs(0.114, 0.138, y)) * A0.w; d += w * vec3(-s * min(x, 0.0042), -0.0036, 0.0010); float mid = fb(x, 0.0085) * fb(y - 0.105, 0.012) * A0.w; d.z += mid * 0.0012; }
  // ---- eyes: the lids turn about the centre of the ball
  { vec3 e = vec3(x - 0.0312, y - 0.0835, q.z - 0.0618); float r = length(e), lid = mix(A1.y, A1.x, L), sq = A1.z, wide = A4.w;
    if (r < 0.032 && e.z > -0.006) { float c0 = clamp((e.x - 0.0002) / 0.0142, -1.0, 1.0), cu = clamp((e.x - 0.0002 + 0.0013 * (1.0 - c0 * c0)) / 0.0142, -1.0, 1.0), cl = clamp((e.x - 0.0002 - 0.0016 * (1.0 - c0 * c0)) / 0.0142, -1.0, 1.0), h0 = max(length(e.yz), 0.0042), inx = 1.0 - fs(0.0142, 0.0172, abs(e.x));
      // where the two edges are, as angles round the ball
      float mu = asin(clamp((0.0052 * uOpen * pow(max(1.0 - cu * cu, 0.0), 0.40) + e.x * 0.055) / h0, -0.9, 0.9)), lo = asin(clamp((-0.0042 * pow(max(1.0 - cl * cl, 0.0), 0.46) + e.x * 0.055) / h0, -0.9, 0.9)), gap = max(mu - lo, 0.0), cr = mu + 0.0080 / h0;
      float th = atan(e.y, e.z), th0 = th, h1 = length(e.yz), skin = mix((1.0 - fs(0.0172, 0.0270, r)) * fs(-0.004, 0.003, e.z), 1.0, lash) * inx, h = h1, mid = mix(lo, mu, 0.5);
      if (th > mid) { float t = clamp((th - mu) / (cr - mu), 0.0, 1.0) * (1.0 - lash); float gs = mix(gap, 0.0090 * uOpen * (1.0 - cu * cu) / h0, fs(0.0, 0.5, t)); th += (-gs * 0.90 * lid * (1.0 - fs(0.12, 1.0, t)) + 0.13 * fs(0.0, 0.5, gap) * wide * (1.0 - t)) * skin; h *= 1.0 + 0.055 * lid * (1.0 - t) * skin * sqrt(max(0.0, 1.0 - cu * cu)); h += 0.0010 * lid * fb(t - 0.42, 0.17) * (1.0 - cu * cu) * skin; /* a closed lid is stretched over the ball: its fold runs out */ }
      else { float t = clamp((lo - th) / 0.70, 0.0, 1.0) * (1.0 - lash); th += (gap * 0.10 * lid + 0.17 * fs(0.0, 0.5, gap) * sq) * (1.0 - t) * skin; h += 0.0006 * sq * skin * (1.0 - t); }
      d.y += h * sin(th) - h1 * sin(th0); d.z += h * cos(th) - h1 * cos(th0); } }
  { float w = fb(x - 0.054, 0.012) * fb(y - 0.084, 0.016) * front; d += w * A1.z * vec3(-s * 0.0012, -0.0004, 0.0); }
  // ---- cheeks: pushed up against the eye, and out
  float sm = mix(A2.y, A2.x, L), pos = max(sm, 0.0), neg = max(-sm, 0.0), ck = A1.w + pos * 0.85;
  { float w = fb(x - 0.041, 0.019) * fb(y - 0.0545, 0.0165) * front; d += w * ck * vec3(s * 0.0014, 0.0046, 0.0022); }
  d += fb(x - 0.046, 0.017) * fb(y - 0.018, 0.020) * front * A4.y * vec3(s * 0.0052, 0.0, 0.0030);
  // ---- nose
  { float w = fb(x - 0.0135, 0.0075) * fb(y - 0.0505, 0.0085) * front; d += w * (A2.w * vec3(s * 0.0006, 0.0026, -0.0004) + A4.z * vec3(s * 0.0013, 0.0, 0.0)); d += fb(x - 0.011, 0.009) * fb(y - 0.078, 0.013) * front * A2.w * vec3(-s * 0.0008, 0.0016, 0.0008); }
  // ---- mouth. mw: how much of this point belongs to the ring of muscle round the lips
  float my = y - 0.0185, mw = fb(x, 0.033) * fb(my - 0.002, 0.021) * front, co = fb(x - 0.0255, 0.0135) * fb(my, 0.0150) * front, upr = fs(-0.0004, 0.0010, my), lwr = 1.0 - upr;
  // corners: up and out along the cheek, or down
  d += co * pos * vec3(s * 0.0062, 0.0066, -0.0040); d += mw * pos * fs(0.004, 0.024, x) * vec3(s * 0.0022, 0.0010, -0.0012); d.y += co * -neg * 0.0066; d += co * neg * vec3(s * 0.0008, 0.0, -0.0006);
  { float pull = fb(x - 0.0330, 0.0120) * fb(my - 0.0150, 0.0160) * front; d += pull * pos * vec3(s * 0.0034, 0.0036, 0.0016); }
  d += A2.z * (co * vec3(s * 0.0064, -0.0006, -0.0034) + mw * fs(0.0, 0.024, x) * vec3(s * 0.0024, 0.0, -0.0010));
  // the two lips by themselves
  { float ul = fb(x, 0.0200) * fs(-0.0004, 0.0012, my) * (1.0 - fs(0.010, 0.030, my)) * front; d.y += ul * (A3.x * 0.0052 + A2.w * 0.0042); d.z += ul * (A3.x * 0.0004); float ll = fb(x, 0.0190) * (1.0 - fs(-0.0012, 0.0004, my)) * fs(-0.032, -0.012, my) * front; d.y -= ll * A3.y * 0.0054; d.z += ll * A3.y * 0.0006; }
  // pursed: everything drawn to the middle and pushed forward, lips rolled out
  { float w = fb(x, 0.030) * fb(my, 0.0170) * front, P = A3.z; d.x -= q.x * w * P * 0.40; d.z += w * P * (0.0062 - 0.0016 * fb(x, 0.006)) ; d.y += P * fb(x, 0.020) * front * (fb(my - 0.0048, 0.0050) * 0.0013 - fb(my + 0.0060, 0.0055) * 0.0012); }
  // pressed: rolled in against the teeth
  { float w = fb(x, 0.0255) * front, P = A3.w; d.z -= w * P * fb(my, 0.0068) * 0.0026; d.y += w * P * (upr * fb(my - 0.0040, 0.0052) * -0.0019 + lwr * fb(my + 0.0045, 0.0055) * 0.0021); }
  // the chin pushes up and carries the lower lip with it
  { float w = fb(x, 0.0210) * fs(-0.032, -0.012, y) * (1.0 - fs(0.0135, 0.0190, y)) * front; d += w * A4.x * vec3(0.0, 0.0040, 0.0010); d.y += fb(x, 0.018) * upr * fb(my - 0.003, 0.006) * front * A4.x * 0.0012; }
  return q + d * uFaceOn;
}
`;
// the lines all of that folds into the skin. x: height, y: how much darker
export const LINES_GLSL = /* glsl */ `
vec2 faceLines(vec3 q, float age, float fem) {
  vec4 A0 = uFace[0], A1 = uFace[1], A2 = uFace[2]; float x = abs(q.x), L = smoothstep(-0.010, 0.010, q.x), front = smoothstep(0.02, 0.05, q.z), h = 0.0, k = 0.0, a = 0.45 + 0.75 * age - 0.15 * fem;
  float raise = clamp(0.10 * fs(0.5, 1.0, age) + max(A0.x * fb(x, 0.030), mix(A0.z, A0.y, L) * fb(x - 0.038, 0.022)), 0.0, 1.2); // across the forehead
  if (raise > 0.02) { float w = vn3(vec3(q.x * 60.0, 1.0, 3.0)) * 0.0026 + vn3(vec3(q.x * 190.0, 5.0, 1.0)) * 0.0007, f = (q.y + w) / 0.0088, l = abs(fract(f) - 0.5) * 2.0, g = 1.0 - smoothstep(0.0, 0.34, l); g *= fs(0.114, 0.121, q.y) * (1.0 - fs(0.138, 0.150, q.y)) * smoothstep(0.25, 0.6, vn3(vec3(q.x * 34.0, floor(f) * 3.7, 9.0)) + raise * 0.35) * (1.0 - fs(0.040, 0.056, x)); h -= g * raise * 0.00085 * a; k += g * raise * 0.30 * a; }
  if (A0.w > 0.02) { float l = abs(x - 0.0068 - (q.y - 0.104) * 0.10), g = (1.0 - smoothstep(0.0, 0.0026, l)) * fb(q.y - 0.107, 0.0095); h -= g * A0.w * 0.0011 * a; k += g * A0.w * 0.34 * a; }   // between the brows
  float pinch = clamp(0.30 * fs(0.3, 1.0, age) + A1.z * 0.8 + A1.w * 0.7 + max(mix(A2.y, A2.x, L), 0.0) * 0.5, 0.0, 1.3);
  if (pinch > 0.02) { vec2 e = vec2(x - 0.0470, q.y - 0.0825); float r = length(e), t = atan(e.y, max(e.x, 0.0001)), f = t * 3.1 + 0.3 + vn3(vec3(r * 300.0, 2.0, 7.0)) * 0.3, l = abs(fract(f) - 0.5) * 2.0, g = (1.0 - smoothstep(0.0, 0.42, l)) * smoothstep(0.001, 0.005, r) * (1.0 - smoothstep(0.009, 0.019, r)) * step(0.0, e.x); h -= g * pinch * 0.00045 * a; k += g * pinch * 0.20 * a; }   // the corner of the eye
  float fold = clamp(max(mix(A2.y, A2.x, L), 0.0) * 1.0 + A2.w * 0.9 + A1.w * 0.4 + A2.z * 0.3, 0.0, 1.3);
  if (fold > 0.02) { float t = clamp((0.050 - q.y) / 0.036, 0.0, 1.0), nx = 0.0162 + 0.0190 * pow(t, 1.2), dl = (x - nx) / 0.0042, g = exp(-dl * dl) * smoothstep(-0.05, 0.25, (0.050 - q.y) / 0.036) * (1.0 - smoothstep(0.70, 1.15, (0.050 - q.y) / 0.036)); h -= g * fold * 0.0010; k += g * fold * 0.16; }   // nose to mouth
  return vec2(h, k) * front;
}
`;
