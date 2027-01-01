// Frame pipeline of the game: HDR scene -> half-res contact AO -> analytic lamp glow and searchlight
// shafts in the hall's haze -> optional lens blur -> camera motion blur that leaves the hero sharp ->
// bloom -> film response, grade, grain -> edge AA when multisampling is off.
import * as THREE from 'three';
import { lampU } from './lamps.js';
import { Motion } from './motion.js';

const VERT = 'varying vec2 uvv; void main() { uvv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
class Pass {
  constructor(frag, u) { this.u = {}; for (const k in u) this.u[k] = { value: u[k] }; this.m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'precision highp float;\nvarying vec2 uvv;\n' + frag, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false }); this.q = new THREE.Mesh(tri, this.m); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); }
  go(r, t, v) { for (const k in v) this.u[k].value = v[k]; r.setRenderTarget(t); r.render(this.s, cam0); }
}
const V2 = () => new THREE.Vector2(), V3 = () => new THREE.Vector3(), M4 = () => new THREE.Matrix4();
const LIN = 'float lz(float d, vec2 nf) { return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }\nfloat ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n';
const NL = 16, NS = 5, WB = 0.60;

const HALF = `uniform sampler2D tD; uniform vec2 nf; void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2; float a = texelFetch(tD, p, 0).r, b = texelFetch(tD, p + ivec2(1, 1), 0).r; float d = (int(gl_FragCoord.x + gl_FragCoord.y) & 1) == 0 ? min(a, b) : max(a, b); gl_FragColor = vec4(nf.x * nf.y / (nf.y - d * (nf.y - nf.x))); }`;

// r: how much is kept out by what stands close; g: a short shadow along the strongest lamp, found in the picture itself:
// nose, lids, collar, fingers, all the small things the coarse doubles in the lamps' shadow maps do not have
const AO = LIN + `uniform sampler2D tZ; uniform vec2 px; uniform vec2 tanF; uniform float fr; uniform int sn; uniform mat4 cw; uniform vec3 co; uniform vec4 uKP[8], uKD[8], uKC[8];
vec3 lampDir(vec3 P) { float best = 0.0; vec3 L = vec3(0.0); for (int i = 0; i < 8; i++) { if (uKC[i].w <= 0.0) continue; vec3 v = uKP[i].xyz - P; float r = length(v); if (r > uKP[i].w) continue; vec3 l = v / r; float cn = clamp((-dot(l, uKD[i].xyz) - uKD[i].w) / 0.32, 0.0, 1.0), wn = 1.0 - r / uKP[i].w, I = cn * cn * wn * wn / (1.0 + r * r * 0.045) * uKC[i].w * dot(uKC[i].rgb, vec3(0.3, 0.6, 0.1)); if (I > best) { best = I; L = l; } } return L; }
vec3 vp(vec2 uv) { float z = texture2D(tZ, uv).r; return vec3((uv * 2.0 - 1.0) * tanF * z, z); }
void main() {
  vec3 p = vp(uvv); if (p.z > 60.0) { gl_FragColor = vec4(1.0); return; }
  vec3 r = vp(uvv + vec2(px.x, 0.0)) - p, l = p - vp(uvv - vec2(px.x, 0.0)), u = vp(uvv + vec2(0.0, px.y)) - p, d = p - vp(uvv - vec2(0.0, px.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(u.z) < abs(d.z) ? u : d; vec3 n = normalize(cross(dy, dx));
  float a = ign(gl_FragCoord.xy + fr * 5.3) * 6.2832, occ = 0.0, R = 0.55;
  float sr = min(0.16, R / (p.z * tanF.y * 2.0));
  for (int i = 0; i < 10; i++) {
    float f = (float(i) + 0.5) / 10.0; float t = a + float(i) * 2.39996; vec2 o = vec2(cos(t), sin(t) * tanF.x / tanF.y) * sr * f * vec2(tanF.y / tanF.x, 1.0) ; 
    vec3 v = vp(uvv + o) - p; float dd = dot(v, v); float c = dot(v, n) / sqrt(dd + 1e-5);
    occ += max(0.0, c - 0.12) * (1.0 - smoothstep(0.5, 1.0, sqrt(dd) / R));
  }
  float sh = 0.0; if (sn > 0) {
    vec3 L = transpose(mat3(cw)) * lampDir(co + mat3(cw) * vec3(p.xy, -p.z)); L.z = -L.z; vec3 nn = n.z < 0.0 ? n : -n; float nl = smoothstep(0.02, 0.30, dot(nn, L)), jt = ign(gl_FragCoord.yx + fr * 7.1);
    if (nl > 0.0) { p += nn * (0.0015 + p.z * 0.0015); for (int i = 0; i < 14; i++) { if (i >= sn) break; float s = (float(i) + jt) / float(sn); s *= s; float t = s * 0.14; vec3 q = p + L * t; if (q.z < 0.08) break; float d = q.z - texture2D(tZ, q.xy / (tanF * q.z) * 0.5 + 0.5).r; if (d > 0.0015 + p.z * 0.0012 + t * 0.10 && d < 0.035 + t * 0.8) sh = max(sh, 1.0 - s); } sh *= nl; } }
  gl_FragColor = vec4(clamp(1.0 - occ * 0.30, 0.0, 1.0), 1.0 - sh, 0.0, 1.0);
}`;

const FOG = LIN + `uniform sampler2D tZ; uniform mat4 cw; uniform vec2 tanF; uniform vec3 co; uniform float fr, time, haze; uniform vec4 lp[${NL}]; uniform vec3 lc[${NL}]; uniform vec4 sp[${NS}]; uniform vec4 sd[${NS}]; uniform vec3 sc[${NS}]; uniform vec3 fogNear, fogFar;
precision highp sampler3D; precision highp sampler2DShadow; uniform sampler2DShadow tKey; uniform sampler3D tDust; uniform vec4 uKP[8], uKD[8], uKC[8], uKW[8]; uniform mat4 uKM[8]; uniform int vn; uniform float vk;
// dust in the light of the lamps, with the shadows of everything that stands in it
vec3 air(vec3 rd, float T, float jit) {
  vec3 L = vec3(0.0); if (vn < 1) return L; float far = min(T, 13.0), st = far / float(vn);
  for (int j = 0; j < 12; j++) { if (j >= vn) break; float s = (float(j) + jit) / float(vn); s = s * (0.35 + 0.65 * s); float t = s * far; vec3 p = co + rd * t; float w = (0.35 + 1.30 * (float(j) + jit) / float(vn)) * st; if (p.y < -0.05 && p.z > 0.2) continue;
    float du = texture(tDust, p * vec3(0.16, 0.22, 0.16) + vec3(time * 0.006, -time * 0.004, time * 0.009)).r; du = 0.35 + 1.5 * smoothstep(0.36, 0.68, du); vec3 S = vec3(0.0);
    for (int i = 0; i < 8; i++) { if (uKC[i].w <= 0.0) continue; vec3 v = uKP[i].xyz - p; float r = length(v); if (r > uKP[i].w) continue; vec3 l = v / r; float cn = clamp((-dot(l, uKD[i].xyz) - uKD[i].w) / 0.32, 0.0, 1.0); if (cn <= 0.0) continue; cn = cn * cn * (3.0 - 2.0 * cn); float wn = 1.0 - r / uKP[i].w; float I = cn * wn * wn / (0.35 + r * r * 0.55) * uKC[i].w; if (I < 0.004) continue;
      vec4 q = uKM[i] * vec4(p, 1.0); q.xyz = q.xyz / q.w * 0.5 + 0.5; float e = q.w > 0.0 ? max(abs(q.x - 0.5), abs(q.y - 0.5)) : 1.0; float sh = e > 0.49 ? step(dot(uKW[i].xyz, p), uKW[i].w) : textureLod(tKey, vec3((q.xy + vec2(float(i % 4), float(i / 4))) * vec2(0.25, 0.5), q.z), 0.0); float c = dot(rd, l), hg = 0.62 / pow(1.30 - 1.10 * c, 1.5) * 0.55 + 0.35; S += uKC[i].rgb * I * sh * hg; }
    L += S * du * w; }
  return L * vk;
}
void main() {
  float z = texture2D(tZ, uvv).r; vec3 v = vec3((uvv * 2.0 - 1.0) * tanF, -1.0); float k = length(v); vec3 rd = normalize(mat3(cw) * v); float T = min(z * k, 230.0);
  vec3 L = vec3(0.0);
  for (int i = 0; i < ${NL}; i++) {
    if (lc[i].x <= 0.0) continue;
    vec3 q = co - lp[i].xyz; float b = dot(rd, q), c = dot(q, q), s = 1.0 / sqrt(max(c - b * b, lp[i].w)); float I = s * (atan((T + b) * s) - atan(b * s));
    L += lc[i] * I;
  }
  float jit = ign(gl_FragCoord.xy + fr * 3.7);
  for (int i = 0; i < ${NS}; i++) {
    if (sc[i].x + sc[i].y <= 0.0) continue;
    // interval of the ray inside the beam cone
    vec3 D = sd[i].xyz, O = co - sp[i].xyz; float cs = sd[i].w, c2 = cs * cs, a = dot(rd, D), b = dot(O, D);
    float A = a * a - c2, B = 2.0 * (a * b - c2 * dot(rd, O)), C = b * b - c2 * dot(O, O), h = B * B - 4.0 * A * C, t0 = 0.0, t1 = T;
    if (h < 0.0) { if (C < 0.0) continue; } else {
      h = sqrt(h); float ra = (-B - h) / (2.0 * A), rb = (-B + h) / (2.0 * A), lo = min(ra, rb), hi = max(ra, rb);
      if (A < 0.0) { t0 = max(lo, 0.0); t1 = min(hi, T); } else { if (b + a * hi > 0.0 && hi < T) { if (C > 0.0 && b > 0.0 && lo > 0.0) { t0 = 0.0; t1 = min(lo, T); } else t0 = max(hi, 0.0); } else if (C > 0.0 && b > 0.0) { t1 = lo > 0.0 ? min(lo, T) : T; } else continue; }
    }
    if (t1 <= t0) continue;
    t1 = min(t1, t0 + sp[i].w * 1.6);
    float st = (t1 - t0) / 9.0; vec3 acc = vec3(0.0);
    for (int j = 0; j < 9; j++) { vec3 p = O + rd * (t0 + (float(j) + jit) * st); float r = length(p), c = dot(p, D) / max(r, 1e-3); float w = clamp(1.0 - r / sp[i].w, 0.0, 1.0); acc += smoothstep(cs, mix(cs, 1.0, 0.6), c) * smoothstep(0.1, 3.0, r) * w * w / (1.0 + r * r * 0.012); }
    L += sc[i] * acc * st * 0.055;
  }
  L += air(rd, T, ign(gl_FragCoord.xy * 1.0 + 3.0 + fr * 11.3));
  float depthK = 1.0 - exp(-T * 0.0105 * haze); vec3 end = co + rd * T;
  vec3 amb = mix(fogNear, fogFar, clamp(T / 120.0, 0.0, 1.0)); amb *= mix(0.55, 1.0, clamp((end.y + 9.5) / 12.0, 0.0, 1.0));
  if (co.z < 0.0) { depthK *= clamp((end.z) / 30.0, 0.05, 1.0); }
  gl_FragColor = vec4(L * haze + amb * depthK, exp(-T * 0.0088 * haze));
}`;

const COMB = LIN + `uniform sampler2D tC, tD, tZ, tF, tA; uniform vec2 nf; uniform float aoK;
void main() {
  float z = lz(texture2D(tD, uvv).r, nf); vec2 hs = vec2(textureSize(tZ, 0)), p = uvv * hs - 0.5, f = fract(p); ivec2 i0 = ivec2(floor(p)); vec4 F = vec4(0.0); float a = 0.0, W = 0.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { ivec2 q = clamp(i0 + ivec2(i, j), ivec2(0), ivec2(hs) - 1); float zq = texelFetch(tZ, q, 0).r; float w = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y) / (0.02 + abs(zq - z) / z) + 1e-5; F += texelFetch(tF, q, 0) * w; W += w; }
  F /= W;
  if (aoK > 0.0) { vec2 s = vec2(0.0); W = 0.0; for (int j = -2; j <= 1; j++) for (int i = -2; i <= 1; i++) { ivec2 q = clamp(i0 + ivec2(i, j) + 1, ivec2(0), ivec2(hs) - 1); float w = 1.0 / (0.03 + abs(texelFetch(tZ, q, 0).r - z) / z); s += texelFetch(tA, q, 0).rg * w; W += w; } s /= W; float m = texture2D(tC, uvv).a; a = m < 0.46 ? mix(1.0, s.x, 0.40) : s.x * mix(1.0, s.y, m < 0.9 ? 0.60 : 0.45); } /* 0.42: hair, teeth, eyes. Too fine for shadows found in the picture: these would only make dark spots of them */ else a = 1.0;
  vec4 c4 = texture2D(tC, uvv); vec3 c = c4.rgb; if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 && c.r + c.g + c.b < 1e5)) c = vec3(0.02); float l = dot(c, vec3(0.3, 0.6, 0.1)); a = mix(1.0, a, aoK * (1.0 - smoothstep(3.0, 9.0, l)));   /* a white wall has corners too; only what gives light itself has none */
  gl_FragColor = vec4(min(c * a * F.a + F.rgb, vec3(60.0)), clamp(c4.a, 0.0, 1.0));
}`;

// The blur of the lens is made before the pictures are laid over one another, at the size that is drawn: whoever stands sharp in
// front of a blurred wall has the jagged edge of a single picture, and only the laying over makes it smooth. It costs a third of
// what it does at full size, and its own grain is evened out with everything else
const LENS = LIN + `uniform sampler2D tC, tD; uniform vec2 nf; uniform float focus, ap, maxR, fr; uniform vec2 px;
float coc(vec2 uv) { float z = lz(texture2D(tD, uv).r, nf); return clamp(ap * (z - focus) / z, -maxR, maxR); }
// how far the blur of a point at uv reaches: what lies behind never spills over what is sharp in front of it
float reach(vec2 uv, float c0) { float c = coc(uv); return c > c0 ? min(abs(c), abs(c0) * 1.8) : abs(c); }
void main() {
  float c0 = coc(uvv), a = fract(ign(gl_FragCoord.xy) + fr) * 6.2832, R = abs(c0), W = 1.0; vec4 me = texture2D(tC, uvv); vec3 acc = me.rgb;
  // first ask ten places whether anything spills in here at all, and from how far. Most of a sharp face needs no more than that
  for (int i = 0; i < 10; i++) { float r = (i < 4 ? 0.42 : 0.92) * maxR, t = a + float(i) * (i < 4 ? 1.5708 : 1.0472); R = max(R, reach(uvv + vec2(cos(t), sin(t)) * r * px, c0)); }
  if (R < 0.5) { gl_FragColor = me; return; } R = min(maxR, R + 0.7); int n = int(clamp(26.0 * R * R / (maxR * maxR), 7.0, 22.0));
  for (int i = 0; i < 22; i++) { if (i >= n) break; float r = sqrt((float(i) + 0.5) / float(n)) * R, t = a + float(i) * 2.39996; vec2 uv = uvv + vec2(cos(t), sin(t)) * r * px; float w = smoothstep(r - 0.7, r + 0.7, reach(uv, c0)); acc += texture2D(tC, uv).rgb * w; W += w; }
  gl_FragColor = vec4(acc / W, me.a);
}`;

const MB = LIN + `uniform sampler2D tC, tD; uniform mat4 ip, pv; uniform vec3 hero; uniform float k, ar;
vec3 wp(vec2 uv) { vec4 p = ip * vec4(vec3(uv, texture2D(tD, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float keep(vec3 p) { vec2 d = p.xz - hero.xz; return step(0.62, dot(d, d)); }
void main() {
  vec3 w = wp(uvv); vec4 q = pv * vec4(w, 1.0); vec2 v = (uvv - (q.xy / q.w * 0.5 + 0.5)) * k * keep(w); vec2 va = v * vec2(ar, 1.0); float L = length(va); if (L > 0.045) v *= 0.045 / L;
  vec3 c = texture2D(tC, uvv).rgb; if (L < 0.0012) { gl_FragColor = vec4(c, 1.0); return; }
  float j = ign(gl_FragCoord.xy) - 0.5, W = 1.0; for (int i = 0; i < 9; i++) { vec2 uv = uvv + v * ((float(i) + 0.5 + j) / 9.0 - 0.5); float s = keep(wp(uv)); c += texture2D(tC, uv).rgb * s; W += s; }
  gl_FragColor = vec4(c / W, 1.0);
}`;
const HAL = Array.from({ length: 32 }, (_, i) => [2, 3].map((b) => { let f = 1, r = 0, n = i + 1; while (n > 0) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - 0.5; }));
const PRE = `uniform sampler2D t; uniform vec2 px; uniform float th; void main() { vec3 s = vec3(0.0); float W = 0.0; for (int j = -1; j <= 1; j += 2) for (int i = -1; i <= 1; i += 2) { vec3 c = texture2D(t, uvv + vec2(i, j) * px).rgb; float w = 1.0 / (1.0 + max(c.r, max(c.g, c.b))); s += c * w; W += w; } s /= W; float b = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s * max(0.0, b - th) / max(b, 1e-3), 1.0); }`;
const DOWN = `uniform sampler2D t; uniform vec2 px; void main() { vec3 s = texture2D(t, uvv).rgb * 4.0; for (int j = -1; j <= 1; j += 2) for (int i = -1; i <= 1; i += 2) s += texture2D(t, uvv + vec2(i, j) * px).rgb; gl_FragColor = vec4(s / 8.0, 1.0); }`;
const UP = `uniform sampler2D t, b; uniform vec2 px; uniform float k; void main() { vec3 s = vec3(0.0); s += texture2D(t, uvv + vec2(-2, 0) * px).rgb + texture2D(t, uvv + vec2(2, 0) * px).rgb + texture2D(t, uvv + vec2(0, 2) * px).rgb + texture2D(t, uvv + vec2(0, -2) * px).rgb; s += 2.0 * (texture2D(t, uvv + px).rgb + texture2D(t, uvv - px).rgb + texture2D(t, uvv + vec2(px.x, -px.y)).rgb + texture2D(t, uvv + vec2(-px.x, px.y)).rgb); gl_FragColor = vec4(texture2D(b, uvv).rgb + s / 12.0 * k, 1.0); }`;
const FIN = LIN + `uniform sampler2D t, b; uniform float time, ev, bl, fade, vig, hurt, sat, ar, grain; uniform vec3 fadeC, wb;
vec3 film(vec3 x) { // filmic curve with a soft toe and a long shoulder, applied on a slightly desaturated basis so sodium light stays orange
  mat3 A = mat3(0.842, 0.0424, 0.0424, 0.0784, 0.878, 0.0784, 0.0792, 0.0792, 0.879), B = mat3(1.197, -0.053, -0.053, -0.098, 1.152, -0.098, -0.099, -0.099, 1.151);
  x = A * x; x = clamp((log2(max(x, 1e-6)) + 11.2) / 15.2, 0.0, 1.0); vec3 x2 = x * x, x4 = x2 * x2;
  x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; return max(B * x, 0.0); }
void main() {
  vec2 c = uvv - 0.5; float r2 = dot(c * vec2(ar, 1.0), c * vec2(ar, 1.0)); vec2 ca = c * r2 * 0.0020;
  vec3 x = vec3(texture2D(t, uvv + ca).r, texture2D(t, uvv).g, texture2D(t, uvv - ca).b) + texture2D(b, uvv).rgb * bl;
  x = film(x * ev * wb); x = pow(max(x, 0.0), vec3(2.2)); { x = max(x, 0.0); float l0 = dot(x, vec3(0.30, 0.59, 0.11)) + 1e-5, l1 = pow(l0 * 1.17, 1.42); x = mix(pow(x * 1.17, vec3(1.42)), x * (l1 / l0), 0.62); } /* more contrast without more colour */ float l = dot(x, vec3(0.2126, 0.7152, 0.0722)); x = mix(vec3(l), x, sat * 1.02);
  x = mix(x, x * vec3(0.84, 1.00, 1.08) , (1.0 - smoothstep(0.0, 0.14, l)) * 0.8);           // cool, slightly green shadows
  x = x * x * 0.25 + x * 0.86; x = max(x - 0.0006, 0.0); x = mix(x, 1.0 - 0.45 * exp((0.55 - x) / 0.45), step(0.55, x));   /* white is approached, never reached: paper and lime keep their folds */
  x *= 1.0 - vig * smoothstep(0.16, 0.95, r2); x = mix(x, x * vec3(0.62, 0.05, 0.04), hurt * smoothstep(0.05, 0.6, r2));
  x = pow(x, vec3(1.0 / 2.2)); 
  gl_FragColor = vec4(mix(x, fadeC, fade), 1.0);
}`;
// Builds the full-size picture out of smaller ones. Every frame looks through a slightly different hole in
// the same pixel; frames are laid over each other where they belong, so detail and smooth edges come from
// time instead of from drawing four times as many pixels.
const TAA = LIN + `uniform sampler2D tC, tD, tH, tV; uniform vec2 nf; uniform mat4 ip, pv; uniform vec2 inS, outS, jit; uniform float fresh, still; uniform vec4 mp[6]; uniform vec3 md[6], cp, cd;
vec3 fw(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); } vec3 bw(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.002); }
vec3 yc(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); } vec3 cy(vec3 c) { float t = c.x - c.z; return vec3(t + c.y, c.x + c.z, t - c.y); }
vec3 hist(vec2 uv) { // sharp filter: nine samples folded into five
  vec2 sp = uv * outS, t1 = floor(sp - 0.5) + 0.5, f = sp - t1, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2, t0 = (t1 - 1.0) / outS, t3 = (t1 + 2.0) / outS, t12 = (t1 + w2 / w12) / outS;
  vec3 r = texture2D(tH, vec2(t12.x, t0.y)).rgb * w12.x * w0.y + texture2D(tH, vec2(t0.x, t12.y)).rgb * w0.x * w12.y + texture2D(tH, t12).rgb * w12.x * w12.y + texture2D(tH, vec2(t3.x, t12.y)).rgb * w3.x * w12.y + texture2D(tH, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
  float W = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(r / W, 0.0); }
void main() {
  vec2 p = uvv * inS; ivec2 kb = ivec2(0), k0 = ivec2(floor(p + jit)), hi = ivec2(inS) - 1; float up = clamp(outS.x / inS.x, 1.0, 2.2), W = 0.0, W2 = 0.0, best = 9.0, dz = 1.0, mark = 0.0; vec3 sum = vec3(0.0), sof = vec3(0.0), m2 = vec3(0.0), lo = vec3(9.0), hh = vec3(-9.0), C[9];
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 q = clamp(k0 + ivec2(i, j), ivec2(0), hi); vec4 s4 = texelFetch(tC, q, 0); vec3 c = yc(fw(s4.rgb)); vec2 d = vec2(k0 + ivec2(i, j)) + 0.5 - jit - p; float dd = dot(d, d), w2 = exp(-dd * 1.5); C[j * 3 + i + 4] = c; sof += c * w2; W2 += w2; best = min(best, dd); m2 += c * c * w2; lo = min(lo, c); hh = max(hh, c); if (((i + j) & 1) == 0) { float z = texelFetch(tD, q, 0).r; if (z < dz) { dz = z; mark = s4.a; kb = q; } } }
  // along an edge the samples on both sides of this one are the same thing: there the filter is drawn out, across it narrow. A
  // slanted outline comes out as a line even from one small picture, and somebody who turns his head has no steps along it
  vec2 g2 = vec2(C[2].x + 2.0 * C[5].x + C[8].x - C[0].x - 2.0 * C[3].x - C[6].x, C[6].x + 2.0 * C[7].x + C[8].x - C[0].x - 2.0 * C[1].x - C[2].x); float gl = length(g2), ct = hh.x - lo.x, ed = smoothstep(0.03, 0.12, ct) * smoothstep(1.6, 3.2, gl / max(ct, 1e-4)); g2 /= max(gl, 1e-5);
  for (int k = 0; k < 9; k++) { vec2 d = vec2(k0 + ivec2(k % 3, k / 3) - 1) + 0.5 - jit - p; float n = dot(d, g2), t = dot(d, vec2(-g2.y, g2.x)), w = exp(-(n * n * mix(1.0, 1.15, ed) + t * t * mix(1.0, 0.24, ed)) * 2.0 * up * up); sum += C[k] * w; W += w; }
  best = exp(-best * 2.0 * up * up); vec3 cur = sum / max(W, 1e-5); sof /= W2; vec3 sg = sqrt(max(m2 / W2 - sof * sof, 0.0));   /* what is usual around here, nearer samples counting for more: so the limits change smoothly from point to point, and not in steps of the small picture */
  vec4 wp = ip * vec4(uvv * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0); wp /= wp.w; bool own = mark < 0.9, known = false; vec4 mv = texelFetch(tV, min(kb / 2, textureSize(tV, 0) - 1), 0); float zz = lz(dz, nf); if (own) { known = mv.w > 0.0 && abs(mv.w - zz) < 0.22;
    if (known) wp.xyz -= mv.xyz; else { float bd = 0.8; vec3 mvv = vec3(0.0); for (int i = 0; i < 6; i++) { if (mp[i].w <= 0.0) continue; vec3 e = wp.xyz - mp[i].xyz; float l = length(e.xz); if (l < bd && e.y > -0.2 && e.y < 2.2) { bd = l; mvv = md[i]; } } wp.xyz -= mvv; } } else if (mv.w < 0.0 && abs(mv.w + zz) < 0.02 + zz * 0.012) wp.xyz -= mv.xyz; else { vec3 e = wp.xyz - cp; if (abs(e.x) < 1.25 && abs(e.z) < 1.45 && e.y > -0.2 && e.y < 2.75) wp.xyz -= cd; }
  vec4 q = pv * vec4(wp.xyz, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5; float mot = length((uv - uvv) * outS); bool off = fresh > 0.5 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0;
  if (off) { gl_FragColor = vec4(bw(max(cy(sof), 0.0)), 1.0); return; }
  vec3 h = yc(fw(hist(uv))); if (still > 0.0) { gl_FragColor = vec4(bw(max(cy(mix(h, cur, clamp(W * still, 0.0, 1.0))), 0.0)), 1.0); return; }
  float g = own && !known ? 1.0 : mix(known ? 1.45 : 2.5, known ? 1.2 : 1.15, smoothstep(0.0, 6.0, mot));   /* what stands still may keep a line too thin to be met by every picture */ vec3 a = sof - sg * g * 1.12, b = sof + sg * g * 1.12; vec3 mid = (a + b) * 0.5, ex = (b - a) * 0.5 + 1e-4, v = h - mid, t = abs(v) / ex; float k = max(t.x, max(t.y, t.z)); if (k > 1.0) { h = mid + v / k; h = mix(h, sof, clamp((k - 1.0) * 0.5, 0.0, 0.85)); }
  float al = mix(0.015, known ? 0.10 : own ? 0.16 : 0.085, best); al = mix(al, max(al, known ? 0.07 + 0.07 * best : 0.10 + 0.10 * best), smoothstep(1.0, 12.0, mot)); float wa = al / (1.0 + cur.x * 2.0), wb = (1.0 - al) / (1.0 + h.x * 2.0);
  gl_FragColor = vec4(bw(max(cy((cur * wa + h * wb) / (wa + wb)), 0.0)), 1.0);
}`;
// contrast-aware sharpening at full size, then the grain on top of it
const SHARP = `uniform sampler2D t; uniform vec2 px; uniform float k, grain, time; float L(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() { vec3 m = texture2D(t, uvv).rgb, a = texture2D(t, uvv + vec2(0.0, px.y)).rgb, b = texture2D(t, uvv - vec2(0.0, px.y)).rgb, c = texture2D(t, uvv + vec2(px.x, 0.0)).rgb, d = texture2D(t, uvv - vec2(px.x, 0.0)).rgb; vec3 lo = min(m, min(min(a, b), min(c, d))), hi = max(m, max(max(a, b), max(c, d))), w = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 1e-4), 0.0, 1.0)) * -k; vec3 x = clamp((m + (a + b + c + d) * w) / (1.0 + 4.0 * w), 0.0, 1.0);
  float g = fract(sin(dot(gl_FragCoord.xy + fract(time) * 517.0, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(gl_FragCoord.xy + fract(time) * 311.0, vec2(39.346, 11.135))) * 24634.6345) - 1.0; gl_FragColor = vec4(x + g * grain * (1.0 - L(x) * 0.7), 1.0); }`;
// how bright the picture is (r) and the colour of the light in it (gba), on a small grid; people count for little in the
// second, or a face that fills the picture would be taken for the colour of the lamp
const LUM = `uniform sampler2D t; uniform vec2 px; void main() { float s = 0.0; vec3 m = vec3(0.0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 c = texture2D(t, uvv + (vec2(float(x), float(y)) / 4.0 - 0.375) * px); s += log2(clamp(dot(c.rgb, vec3(0.3, 0.6, 0.1)), 0.002, 8.0)); float S = dot(c.rgb, vec3(1.0)), w = (c.a < 0.9 ? 0.25 : 1.0) * S / (0.06 + S); m += c.rgb / max(S, 1e-4) * w; } gl_FragColor = vec4(clamp((s / 16.0 + 9.0) / 12.0, 0.0, 1.0), m / 16.0); }`;
const V = new THREE.Vector3();
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    const dt = new THREE.DepthTexture(4, 4); dt.type = THREE.UnsignedIntType;
    this.scene = rt({ depthBuffer: true, depthTexture: dt });
    this.z = rt({ type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.f = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.ao = rt({ type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.a = rt(); this.b = rt(); this.h0 = rt(); this.h1 = rt(); this.p1 = rt(); this.p2 = rt(); this.ldr = rt({ type: THREE.UnsignedByteType });
    this.mips = Array.from({ length: 6 }, () => rt()); this.ups = Array.from({ length: 6 }, () => rt());
    this.pHalf = new Pass(HALF, { tD: null, nf: V2() }); this.pAO = new Pass(AO, { tZ: null, px: V2(), tanF: V2(), fr: 0, sn: 0, cw: M4(), co: V3() }); for (const k of ['uKP', 'uKD', 'uKC']) this.pAO.u[k] = this.pAO.m.uniforms[k] = lampU[k];
    const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 1)), v3 = (n) => Array.from({ length: n }, V3);
    this.pFog = new Pass(FOG, { tZ: null, cw: M4(), tanF: V2(), co: V3(), fr: 0, time: 0, haze: 1, lp: v4(NL), lc: v3(NL), sp: v4(NS), sd: v4(NS), sc: v3(NS), fogNear: new THREE.Color(0.022, 0.030, 0.032), fogFar: new THREE.Color(0.046, 0.074, 0.082), vn: 0, vk: 0.060, tDust: null }); for (const k of ['tKey', 'uKP', 'uKD', 'uKC', 'uKM', 'uKW']) this.pFog.u[k] = this.pFog.m.uniforms[k] = lampU[k];
    this.pComb = new Pass(COMB, { tC: null, tD: null, tZ: null, tF: null, tA: null, nf: V2(), aoK: 0 });
    this.pLens = new Pass(LENS, { tC: null, tD: null, nf: V2(), focus: 3, ap: 0, maxR: 8, px: V2(), fr: 0 });
    this.pMB = new Pass(MB, { tC: null, tD: null, ip: M4(), pv: M4(), hero: V3(), k: 0.4, ar: 1.7 });
    this.pPre = new Pass(PRE, { t: null, px: V2(), th: 1.1 }); this.pDown = new Pass(DOWN, { t: null, px: V2() }); this.pUp = new Pass(UP, { t: null, b: null, px: V2(), k: 1 });
    this.pFin = new Pass(FIN, { t: null, b: null, time: 0, ev: 1, bl: 0.1, fade: 0, vig: 0.4, hurt: 0, sat: 1, ar: 1.7, grain: 0.05, fadeC: V3(), wb: V3() }); this.pSh = new Pass(SHARP, { t: null, px: V2(), k: 0.14, grain: 0.026, time: 0 }); this.pT = new Pass(TAA, { tC: null, tD: null, tH: null, tV: null, nf: V2(), ip: M4(), pv: M4(), inS: V2(), outS: V2(), jit: V2(), fresh: 1, still: 0, cp: V3(), cd: V3(), mp: Array.from({ length: 6 }, () => new THREE.Vector4()), md: v3(6) }); this.still = 0;
    this.pLum = new Pass(LUM, { t: null, px: V2() }); this.lum = new THREE.WebGLRenderTarget(24, 14, { depthBuffer: false }); this.ev = 1; this.evT = 1; this.evN = 0; this.evBusy = false; this.evTime = 0; this.wb = [1, 1, 1]; this.wbT = [1, 1, 1];
    this.motion = new Motion(r); this.pv = M4(); this.vp = M4(); this.ip = M4(); this.n = 0;
  }
  // what only a staged picture or a quick turn needs, put together beforehand
  warm() { const t = this.r.getRenderTarget(); for (const p of [this.pLens, this.pMB]) p.go(this.r, this.p1, {}); this.r.setRenderTarget(t); }
  setQuality(q) { this.q = q; if (this.w) this.size(this.ow, this.oh, this.w, this.h); }
  // ow x oh is what reaches the screen, w x h is what gets drawn each frame
  size(ow, oh, w, h) {
    const grown = ow !== this.ow || oh !== this.oh; this.w = w; this.h = h; this.ow = ow; this.oh = oh; const hw = w >> 1, hh = h >> 1, big = this.q.blur;
    this.scene.setSize(w, h); this.a.setSize(w, h); this.b.setSize(this.q.lens ? w : 2, this.q.lens ? h : 2); this.z.setSize(hw, hh); this.f.setSize(hw, hh); this.ao.setSize(hw, hh); this.motion.size(hw, hh); if (grown) { this.h0.setSize(ow, oh); this.h1.setSize(ow, oh); this.ldr.setSize(ow, oh); this.n = 0; } this.p1.setSize(big ? ow : 2, big ? oh : 2); this.p2.setSize(big ? ow : 2, big ? oh : 2);
    let a = ow >> 1, b = oh >> 1; for (let i = 0; i < 6; i++) { this.mips[i].setSize(Math.max(2, a), Math.max(2, b)); this.ups[i].setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }
  }
  // the eye opens in the dark and narrows in the light, slowly and only so far; and after a while it takes most of the
  // yellow of a lamp, or the blue of a tube, for white. Only that: a red or a green light stays what it is
  adapt(t, f) {
    const r = this.r, dt = Math.min(0.1, Math.max(0, f.time - this.evTime)); this.evTime = f.time; if (f.cut) { this.evCut = true; this.evN = 0; }
    const set = (B, snap) => { let s = 0, w = 0; const a = [0, 0, 0]; for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) { const o = (y * 24 + x) * 4, k = Math.exp(-(((x - 11.5) / 9) ** 2) - ((y - 6.5) / 5.5) ** 2); s += k * B[o] / 255; w += k; for (let c = 0; c < 3; c++) a[c] += B[o + 1 + c]; }
      const L = Math.pow(2, s / w * 12 - 9), rg = Math.log(Math.max(1, a[0]) / Math.max(1, a[1])) * 1.2, gb = Math.log(Math.max(1, a[1]) / Math.max(1, a[2])), q = rg > 0 && gb > 0 ? Math.min(rg, gb) : rg < 0 && gb < 0 ? Math.max(rg, gb) : 0, k = Math.max(-0.35, Math.min(0.55, q)) * WB;
      { const e = Math.min(1.95, Math.pow(0.085 / L, 0.42)); this.evL = Math.log2(L); this.evT = e > 0.88 ? e : Math.max(0.60, 0.88 * Math.pow(e / 0.88, 0.6)); } if (a[0] + a[1] + a[2] > 18 * 336) this.wbT = [Math.exp(-0.55 * k), 1, Math.exp(k)]; if (snap) { this.ev = this.evT; this.wb = [...this.wbT]; } };
    if (this.sync || (!this.evBusy && this.evN++ % 10 === 0)) { const snap = this.evCut; this.evCut = false; this.pLum.go(r, this.lum, { t, px: V2().set(1 / 24, 1 / 14) }); this.evB ||= new Uint8Array(24 * 14 * 4); if (this.sync) { r.readRenderTargetPixels(this.lum, 0, 0, 24, 14, this.evB); set(this.evB, true); } else { this.evBusy = true; r.readRenderTargetPixelsAsync(this.lum, 0, 0, 24, 14, this.evB).then((B) => { set(B, snap); this.evBusy = false; }, () => { this.evBusy = true; }); } }
    this.ev += (this.evT - this.ev) * (1 - Math.exp(-dt * (this.evT > this.ev ? 0.9 : 2.2))); for (let c = 0; c < 3; c++) this.wb[c] += (this.wbT[c] - this.wb[c]) * (1 - Math.exp(-dt * 0.7)); lampU.uBounce.value = 0.80 / this.ev; return this.ev;
  }
  // depth of the big still pieces first, so nothing hidden is ever shaded
  first(list, cam) {
    if (!this.fm) { this.fs = new THREE.Scene(); this.fs.matrixWorldAutoUpdate = false; this.fm = new THREE.MeshBasicMaterial({ colorWrite: false }); this.fm.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\ninvariant gl_Position;'); }; this.fm.customProgramCacheKey = () => 'first'; }
    const C = this.fs.children; C.length = 0; const P = cam.position; for (const o of list) { let v = true; for (let q = o; q && v; q = q.parent) v = q.visible; if (!v) continue; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); V.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); if (V.distanceTo(P) - g.boundingSphere.radius < 11) C.push(o); }   /* what is far off hides next to nothing */
    this.fs.overrideMaterial = this.fm; this.r.render(this.fs, cam); C.length = 0;
  }
  // f: {time, exposure, haze, lamps:[{x,y,z,s,c}], spots uniforms, hero, lens:{focus,ap}, blur, fade, hurt, vig, sat, cut}
  render(scene, cam, f, out = null) {
    const r = this.r, q = this.q, nf = V2().set(cam.near, cam.far), tan = Math.tan(cam.fov * Math.PI / 360), tanF = V2().set(tan * cam.aspect, tan), hp = V2().set(1 / (this.w >> 1), 1 / (this.h >> 1));
    cam.updateMatrixWorld(); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.ip.copy(this.vp).invert(); const fresh = f.cut || !this.n; if (fresh) this.pv.copy(this.vp);
    const J = HAL[this.n % 32], jx = J[0], jy = J[1], P = cam.projectionMatrix.elements, p8 = P[8], p9 = P[9]; P[8] -= 2 * jx / this.w; P[9] -= 2 * jy / this.h;
    r.setRenderTarget(this.scene); if (f.first?.length) { const ac = r.autoClear; r.autoClear = false; r.clear(); this.first(f.first, cam); r.render(scene, cam); r.autoClear = ac; } else r.render(scene, cam); const tV = this.motion.draw(f.people || [], f.things || [], cam, this.n, fresh); P[8] = p8; P[9] = p9; const D = this.scene.depthTexture;
    this.pHalf.go(r, this.z, { tD: D, nf });
    if (q.ao) this.pAO.go(r, this.ao, { tZ: this.z.texture, px: hp, tanF, fr: this.n % 8, sn: q.near ?? 8, cw: cam.matrixWorld, co: cam.position });
    const F = this.pFog.u; for (let i = 0; i < NL; i++) { const l = f.lamps[i]; if (l) { F.lp.value[i].set(l.x, l.y, l.z, l.s); F.lc.value[i].set(l.c[0], l.c[1], l.c[2]); } else F.lc.value[i].set(0, 0, 0); }
    for (let i = 0; i < NS; i++) { F.sp.value[i].copy(f.spotP[i]); F.sd.value[i].copy(f.spotD[i]); F.sc.value[i].copy(f.spotC[i]); if (i === 4) F.sc.value[i].multiplyScalar(0.26); }
    this.pFog.go(r, this.f, { tZ: this.z.texture, cw: cam.matrixWorld, tanF, co: cam.position, fr: this.n % 8, time: f.time, haze: f.haze ?? 1, vn: q.air ?? 6, tDust: f.dust });
    this.pComb.go(r, this.a, { tC: this.scene.texture, tD: D, tZ: this.z.texture, tF: this.f.texture, tA: this.ao.texture, nf, aoK: q.ao ? 1 : 0 });
    let seen = this.a; if (q.lens && f.lens && f.lens.ap > 0.05) { const s = this.h / 1080; this.pLens.go(r, this.b, { tC: this.a.texture, tD: D, nf, focus: f.lens.focus, ap: f.lens.ap * s, maxR: 13 * s, px: V2().set(1 / this.w, 1 / this.h), fr: (this.n * 0.61803399) % 1 }); seen = this.b; }
    const T = this.pT.u; for (let i = 0; i < 6; i++) { const m = f.movers?.[i]; T.mp.value[i].set(m ? m.x : 0, m ? m.y : 0, m ? m.z : 0, m ? 1 : 0); if (m) T.md.value[i].set(m.dx, m.dy, m.dz); }
    { const m = f.cage; if (m) { T.cp.value.set(m.x, m.y, m.z); T.cd.value.set(m.dx, m.dy, m.dz); } else T.cp.value.set(0, -999, 0); }
    this.stillN = this.still && !fresh ? (this.stillN || 1) + 1 : 1; this.pT.go(r, this.h1, { tC: seen.texture, tD: D, tH: this.h0.texture, tV, nf, ip: this.ip, pv: this.pv, inS: V2().set(this.w, this.h), outS: V2().set(this.ow, this.oh), jit: V2().set(jx, jy), fresh: fresh ? 1 : 0, still: this.still ? 1 / this.stillN : 0 }); [this.h0, this.h1] = [this.h1, this.h0];
    let c = this.h0, o = this.p1; const px = V2().set(1 / this.ow, 1 / this.oh), swap = () => { const t = c === this.h0 ? this.p2 : c; c = o; o = t; };
    if (q.blur && f.blur > 0.02 && !this.still) { this.pMB.go(r, o, { tC: c.texture, tD: D, ip: this.ip, pv: this.pv, hero: f.hero, k: f.blur, ar: cam.aspect }); swap(); }
    this.pPre.go(r, this.mips[0], { t: c.texture, px, th: 0.9 });
    const L = q.bloom ?? 6; for (let i = 1; i < L; i++) this.pDown.go(r, this.mips[i], { t: this.mips[i - 1].texture, px: V2().set(0.75 / this.mips[i].width, 0.75 / this.mips[i].height) });
    let u = this.mips[L - 1]; for (let i = L - 2; i >= 0; i--) { this.pUp.go(r, this.ups[i], { t: u.texture, b: this.mips[i].texture, px: V2().set(0.5 / u.width, 0.5 / u.height), k: 0.9 }); u = this.ups[i]; }
    const ev = (f.exposure ?? 1) * this.adapt(this.a.texture, f); this.pFin.go(r, this.ldr, { t: c.texture, b: u.texture, time: f.time, ev, wb: V3().fromArray(this.wb), bl: 0.10, fade: f.fade ?? 0, vig: f.vig ?? 0.42, hurt: f.hurt ?? 0, sat: f.sat ?? 1, ar: cam.aspect });
    this.pSh.go(r, out, { t: this.ldr.texture, px, time: f.time });
    this.pv.copy(this.vp); this.n++;
  }
}
