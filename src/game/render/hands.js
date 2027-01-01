// What hands show up close, bare or in rubber: the lines where a finger bends, the loose skin over the knuckles, the
// slack of a glove, and tape wound round a cuff in turns that lie over each other. All of it is worked out from where
// the bones of the hand lie in the bind pose, so it stays in its place whatever the hand does.
import * as THREE from 'three';
import { makeRig } from '../sculpt/rig.js';
const J = makeRig().J, f = (v) => v.toFixed(6), v3 = (v) => `vec3(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`, V = (v) => new THREE.Vector3(v.x, v.y, v.z);
const H = V(J.handL), A = H.clone().sub(J.farmL).normalize(), W = V(J.f4aL).sub(J.f1aL), Wl = W.addScaledVector(A, -W.dot(A)).normalize(), U = A.clone().cross(Wl).normalize(), at = (n) => V(J[n]).sub(H), F = [1, 2, 3, 4].map((i) => ({ l: at(`f${i}aL`).dot(Wl), m: at(`f${i}aL`).dot(A), p: at(`f${i}bL`).dot(A) })), T0 = at('thaL'), T1 = at('thbL'), T = T1.clone().sub(T0).normalize(), v4 = (k) => `vec4(${F.map((q) => f(q[k])).join(', ')})`;
if (U.x < 0) U.negate();
export const HAND_GLSL = /* glsl */ `
const vec3 hdA = ${v3(A)}, hdW = ${v3(Wl)}, hdU = ${v3(U)}, hdT = ${v3(T)}, hdT1 = ${v3(T1)}; const vec4 hdL = ${v4('l')}, hdM = ${v4('m')}, hdP = ${v4('p')};
float crease(float x, float w) { x /= w; return exp(-x * x); }
// x: height in metres, y: how much redder the skin is here, z: how deep a line (for dirt). loose: 0 skin .. 1 rubber glove
vec3 handRelief(vec3 bp, vec3 bn, float px, float loose, float age) {
  vec3 q = vec3(abs(bp.x), bp.yz) - ${v3(H)}, n = vec3(bn.x * sign(bp.x), bn.yz); float a = dot(q, hdA), l = dot(q, hdW), h = dot(q, hdU); if (a < -0.075 || px > 0.0070) return vec3(0.0);
  float see = 1.0 - smoothstep(0.0024, 0.0070, px), cl = 1.0 - smoothstep(0.0009, 0.0026, px), back = smoothstep(-0.15, 0.55, dot(n, hdU)), palm = smoothstep(-0.15, 0.55, -dot(n, hdU)), nz = vn3(bp * 260.0) - 0.5, n2 = vn3(bp * 90.0) - 0.5, H = 0.0, red = 0.0, k = 0.0, wd = mix(0.0006, 0.0012, loose) + px * 0.6;
  // which finger, and how far this point is from its joints. From one finger to the next it changes over smoothly
  vec4 dl = abs(vec4(l) - hdL); float d = min(min(dl.x, dl.y), min(dl.z, dl.w)); vec4 is = exp(-dl * dl / 0.0000160) + 1e-5; float m = dot(is, hdM) / dot(is, vec4(1.0)), p = dot(is, hdP) / dot(is, vec4(1.0)), th = length(q - hdT1 - hdT * clamp(dot(q - hdT1, hdT), -0.03, 0.04)), tb = 1.0 - smoothstep(0.014, 0.020, th), fg = (1.0 - tb) * smoothstep(0.068, 0.086, a);
  float x1 = a - p + nz * 0.0016, x2 = a - p - 0.0245 + nz * 0.0014, x0 = a - m, xt = dot(q - hdT1, hdT) + nz * 0.0016, xu = xt - 0.026;
  // over the joints: a knot of short folds when the hand is open
  float kn = fg * back * (crease(x1, 0.0062) + 0.55 * crease(x2, 0.0036)) + tb * (crease(xu, 0.0050) + 0.4 * crease(xt, 0.0060)) * smoothstep(-0.3, 0.3, dot(n, hdU) * 0.6 + 0.3), f1 = 0.5 + 0.5 * sin((mix(x1, xu, tb) + n2 * 0.0018) * mix(2600.0, 1150.0, loose)); f1 = mix(0.36, f1 * f1, cl); k += kn * f1 * 1.3; H -= kn * f1 * mix(0.00034, 0.00046, loose) * cl;
  // on the inside: one or two clean lines at every joint, and the three of the palm
  float pl = fg * palm * (crease(x1, wd) + 0.7 * crease(x1 - 0.0028, wd) + crease(x2, wd) + 0.9 * crease(a - m - 0.0165, wd)) + tb * crease(xu, wd) * 0.8; { float c1 = a - 0.064 - 0.010 * sin((l + 0.030) * 46.0), c2 = a - 0.050 + 0.34 * (l + 0.030), c3 = length(vec2((a - 0.008) * 0.72, l + 0.040)) - 0.037; pl += (1.0 - tb) * palm * (1.0 - fg) * (crease(c1 + n2 * 0.004, wd * 1.3) * smoothstep(-0.034, -0.012, l) + crease(c2 + n2 * 0.004, wd * 1.3) * smoothstep(0.030, 0.010, l) + crease(c3 + n2 * 0.003, wd * 1.4)) * step(0.004, a) * step(a, 0.088); } pl *= 1.0 - loose; k += pl; H -= pl * 0.00034;
  // knuckles stand up under the skin, with a hollow between them; cords run from there to the wrist
  float ro = back * (1.0 - tb), cord = ro * smoothstep(0.012, 0.040, a) * (1.0 - smoothstep(m - 0.010, m + 0.004, a)) * crease(d, 0.0042); H += (cord * 0.00045 + ro * crease(x0, 0.0085) * crease(d, 0.0070) * 0.00060) * (1.0 - 0.95 * loose); red += ro * crease(x0, 0.010) * 0.7 + kn * 0.6 + fg * smoothstep(0.155, 0.185, a) * 0.7 + palm * 0.25;
  if (loose > 0.5) { // a glove a size too large: slack folds across the back, round the wrist and in front of every joint; a moulding seam down the side
    float rg = abs(vn3(vec3(a * 150.0, l * 46.0, h * 46.0)) - 0.5) * 2.0, r2 = abs(vn3(vec3(a * 330.0 + l * 90.0, l * 120.0, h * 120.0)) - 0.5) * 2.0, slack = 0.16 + 0.9 * (fg * (crease(a - m - 0.010, 0.010) + crease(a - p + 0.010, 0.008)) + tb * 0.5); float g1 = (1.0 - smoothstep(0.0, 0.80, rg)) * smoothstep(0.46, 0.62, vn3(bp * 210.0 + 4.0)), g2 = (1.0 - smoothstep(0.0, 0.62, r2)) * smoothstep(0.44, 0.60, vn3(bp * 380.0 + 8.0)) * 0.7; H -= (g1 * 0.00052 * (0.35 + 0.65 * cl) + g2 * 0.00018 * cl) * slack; k += g1 * slack * 0.22 + g2 * slack * 0.06; float sm = crease(abs(dot(n, hdU)) , 0.05 + px * 30.0) * fg; H += sm * 0.00030; }
  else { float fine = 1.0 - smoothstep(0.0004, 0.0012, px); H -= fine * back * (1.0 - smoothstep(0.16, 0.30, abs(vn3(vec3(a * 900.0, l * 620.0, h * 620.0)) - 0.5) * 2.0)) * 0.00006 * (0.6 + age); float ve = abs(vn3(vec3(a * 26.0, l * 70.0, 5.0)) - 0.5) * 2.0; H += back * (1.0 - fg) * (1.0 - smoothstep(0.0, 0.20, ve)) * 0.00035 * (0.5 + age); }
  return vec3(H * see, red * see, clamp(k, 0.0, 1.0) * see);
}
// tape wound round a cuff. The turns are modelled; this is the cloth in it, the puckers across, the grit along its edges. x: height, y: dirt
vec2 wound(vec3 bp, float px) {
  vec3 q = vec3(abs(bp.x), bp.yz); float s, an, r = 0.036; if (bp.y < 0.7) { s = -bp.y; r = 0.055; vec2 c = q.xz - vec2(${f(J.shinL.x)}, ${f(J.shinL.z)}) - vec2(${f(J.footL.x - J.shinL.x)}, ${f(J.footL.z - J.shinL.z)}) * clamp((${f(J.shinL.y)} - bp.y) / ${f(J.shinL.y - J.footL.y)}, 0.0, 1.0); an = atan(c.x, c.y); } else { q -= ${v3(V(J.farmL))}; s = dot(q, hdA); an = atan(dot(q, hdU), dot(q, hdW)); }
  float pk = vn3(vec3(an * 5.0, s * 60.0, 2.0)), cr = vn3(vec3(an * 14.0, s * 95.0, 7.0)), tw = smoothstep(0.55, 0.95, pk) * (1.0 - smoothstep(0.0, 0.20, abs(cr - 0.5)));   // where it was pulled it lies flat, here and there it puckers across
  float see = 1.0 - smoothstep(0.0012, 0.0045, px), web = 1.0 - smoothstep(0.00012, 0.00034, px); return vec2(tw * 0.00022 * see + sin(s * 6283.0) * sin(an * r * 6283.0) * 0.000030 * web, smoothstep(0.60, 0.86, vn3(bp * vec3(70.0, 210.0, 70.0))) * 0.35 * see);
}
`;
