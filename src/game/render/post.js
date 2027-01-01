// Frame pipeline of the game: HDR scene -> half-res contact AO -> analytic lamp glow and searchlight
// shafts in the hall's haze -> optional lens blur -> camera motion blur that leaves the hero sharp ->
// bloom -> film response, grade, grain -> edge AA when multisampling is off.
import * as THREE from 'three';

const VERT = 'varying vec2 uvv; void main() { uvv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
class Pass {
  constructor(frag, u) { this.u = {}; for (const k in u) this.u[k] = { value: u[k] }; this.m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'precision highp float;\nvarying vec2 uvv;\n' + frag, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false }); this.q = new THREE.Mesh(tri, this.m); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); }
  go(r, t, v) { for (const k in v) this.u[k].value = v[k]; r.setRenderTarget(t); r.render(this.s, cam0); }
}
const V2 = () => new THREE.Vector2(), V3 = () => new THREE.Vector3(), M4 = () => new THREE.Matrix4();
const LIN = 'float lz(float d, vec2 nf) { return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }\nfloat ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n';
const NL = 16, NS = 5;

const HALF = `uniform sampler2D tD; uniform vec2 nf; void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2; float a = texelFetch(tD, p, 0).r, b = texelFetch(tD, p + ivec2(1, 1), 0).r; float d = (int(gl_FragCoord.x + gl_FragCoord.y) & 1) == 0 ? min(a, b) : max(a, b); gl_FragColor = vec4(nf.x * nf.y / (nf.y - d * (nf.y - nf.x))); }`;

const AO = LIN + `uniform sampler2D tZ; uniform vec2 px; uniform vec2 tanF; uniform float fr;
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
  gl_FragColor = vec4(clamp(1.0 - occ * 0.24, 0.0, 1.0));
}`;

const FOG = LIN + `uniform sampler2D tZ; uniform mat4 cw; uniform vec2 tanF; uniform vec3 co; uniform float fr, time, haze; uniform vec4 lp[${NL}]; uniform vec3 lc[${NL}]; uniform vec4 sp[${NS}]; uniform vec4 sd[${NS}]; uniform vec3 sc[${NS}]; uniform vec3 fogNear, fogFar;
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
  if (aoK > 0.0) { float s = 0.0; W = 0.0; for (int j = -2; j <= 1; j++) for (int i = -2; i <= 1; i++) { ivec2 q = clamp(i0 + ivec2(i, j) + 1, ivec2(0), ivec2(hs) - 1); float w = 1.0 / (0.03 + abs(texelFetch(tZ, q, 0).r - z) / z); s += texelFetch(tA, q, 0).r * w; W += w; } a = s / W; } else a = 1.0;
  vec3 c = texture2D(tC, uvv).rgb; if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 && c.r + c.g + c.b < 1e5)) c = vec3(0.02); float l = dot(c, vec3(0.3, 0.6, 0.1)); a = mix(1.0, a, aoK * (1.0 - smoothstep(0.6, 2.5, l)));
  gl_FragColor = vec4(min(c * a * F.a + F.rgb, vec3(60.0)), 1.0);
}`;

const LENS = LIN + `uniform sampler2D tC, tD; uniform vec2 nf; uniform float focus, ap, maxR; uniform vec2 px;
float coc(vec2 uv) { float z = lz(texture2D(tD, uv).r, nf); return clamp(ap * (z - focus) / z, -maxR, maxR); }
void main() {
  float c0 = coc(uvv); vec3 acc = texture2D(tC, uvv).rgb; float W = 1.0; float a = ign(gl_FragCoord.xy) * 6.2832;
  for (int i = 0; i < 34; i++) { float r = sqrt((float(i) + 0.5) / 34.0) * maxR; float t = a + float(i) * 2.39996; vec2 uv = uvv + vec2(cos(t), sin(t)) * r * px; float c = coc(uv); float s = c > c0 ? min(abs(c), abs(c0) * 1.8) : abs(c); float w = smoothstep(r - 1.0, r + 1.0, s); acc += texture2D(tC, uv).rgb * w; W += w; }
  gl_FragColor = vec4(acc / W, 1.0);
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
const PRE = `uniform sampler2D t; uniform vec2 px; uniform float th; void main() { vec3 s = vec3(0.0); float W = 0.0; for (int j = -1; j <= 1; j += 2) for (int i = -1; i <= 1; i += 2) { vec3 c = texture2D(t, uvv + vec2(i, j) * px).rgb; float w = 1.0 / (1.0 + max(c.r, max(c.g, c.b))); s += c * w; W += w; } s /= W; float b = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s * max(0.0, b - th) / max(b, 1e-3), 1.0); }`;
const DOWN = `uniform sampler2D t; uniform vec2 px; void main() { vec3 s = texture2D(t, uvv).rgb * 4.0; for (int j = -1; j <= 1; j += 2) for (int i = -1; i <= 1; i += 2) s += texture2D(t, uvv + vec2(i, j) * px).rgb; gl_FragColor = vec4(s / 8.0, 1.0); }`;
const UP = `uniform sampler2D t, b; uniform vec2 px; uniform float k; void main() { vec3 s = vec3(0.0); s += texture2D(t, uvv + vec2(-2, 0) * px).rgb + texture2D(t, uvv + vec2(2, 0) * px).rgb + texture2D(t, uvv + vec2(0, 2) * px).rgb + texture2D(t, uvv + vec2(0, -2) * px).rgb; s += 2.0 * (texture2D(t, uvv + px).rgb + texture2D(t, uvv - px).rgb + texture2D(t, uvv + vec2(px.x, -px.y)).rgb + texture2D(t, uvv + vec2(-px.x, px.y)).rgb); gl_FragColor = vec4(texture2D(b, uvv).rgb + s / 12.0 * k, 1.0); }`;
const FIN = LIN + `uniform sampler2D t, b; uniform float time, ev, bl, fade, vig, hurt, sat, ar, grain; uniform vec3 fadeC;
vec3 film(vec3 x) { // filmic curve with a soft toe and a long shoulder, applied on a slightly desaturated basis so sodium light stays orange
  mat3 A = mat3(0.842, 0.0424, 0.0424, 0.0784, 0.878, 0.0784, 0.0792, 0.0792, 0.879), B = mat3(1.197, -0.053, -0.053, -0.098, 1.152, -0.098, -0.099, -0.099, 1.151);
  x = A * x; x = clamp((log2(max(x, 1e-6)) + 11.2) / 15.2, 0.0, 1.0); vec3 x2 = x * x, x4 = x2 * x2;
  x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; return max(B * x, 0.0); }
void main() {
  vec2 c = uvv - 0.5; float r2 = dot(c * vec2(ar, 1.0), c * vec2(ar, 1.0)); vec2 ca = c * r2 * 0.0020;
  vec3 x = vec3(texture2D(t, uvv + ca).r, texture2D(t, uvv).g, texture2D(t, uvv - ca).b) + texture2D(b, uvv).rgb * bl;
  x = film(x * ev); x = pow(max(x, 0.0), vec3(2.2)); x = pow(x * 1.10, vec3(1.30)); float l = dot(x, vec3(0.2126, 0.7152, 0.0722)); x = mix(vec3(l), x, sat * 1.16);
  x = mix(x, x * vec3(0.84, 1.00, 1.08) , (1.0 - smoothstep(0.0, 0.14, l)) * 0.8);           // cool, slightly green shadows
  x = x * x * 0.25 + x * 0.86; x = max(x - 0.0006, 0.0);
  x *= 1.0 - vig * smoothstep(0.16, 0.95, r2); x = mix(x, x * vec3(0.62, 0.05, 0.04), hurt * smoothstep(0.05, 0.6, r2));
  x = pow(x, vec3(1.0 / 2.2)); float g = fract(sin(dot(gl_FragCoord.xy + fract(time) * 517.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; x += g * grain * (1.0 - l * 0.7);
  gl_FragColor = vec4(mix(x, fadeC, fade), 1.0);
}`;
const FXAA = `uniform sampler2D t; uniform vec2 px; float L(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() { vec3 m = texture2D(t, uvv).rgb; float M = L(m), a = L(texture2D(t, uvv + vec2(-1, -1) * px).rgb), b = L(texture2D(t, uvv + vec2(1, -1) * px).rgb), c = L(texture2D(t, uvv + vec2(-1, 1) * px).rgb), d = L(texture2D(t, uvv + px).rgb);
  float lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d))); if (hi - lo < max(0.03, hi * 0.11)) { gl_FragColor = vec4(m, 1.0); return; }
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1.0 / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * 0.03125, 0.0078)); g = clamp(g * k, -8.0, 8.0) * px;
  vec3 A = 0.5 * (texture2D(t, uvv + g * (1.0 / 3.0 - 0.5)).rgb + texture2D(t, uvv + g * (2.0 / 3.0 - 0.5)).rgb), B = A * 0.5 + 0.25 * (texture2D(t, uvv - g * 0.5).rgb + texture2D(t, uvv + g * 0.5).rgb); float lb = L(B); gl_FragColor = vec4(lb < lo || lb > hi ? A : B, 1.0); }`;

const LUM = `uniform sampler2D t; uniform vec2 px; void main() { float s = 0.0; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec3 c = texture2D(t, uvv + (vec2(float(x), float(y)) / 4.0 - 0.375) * px).rgb; s += log2(clamp(dot(c, vec3(0.3, 0.6, 0.1)), 0.002, 8.0)); } gl_FragColor = vec4(clamp((s / 16.0 + 9.0) / 12.0, 0.0, 1.0)); }`;
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    const dt = new THREE.DepthTexture(4, 4); dt.type = THREE.UnsignedIntType;
    this.scene = rt({ depthBuffer: true, depthTexture: dt, samples: q.msaa });
    this.z = rt({ type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.f = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.ao = rt({ type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.a = rt(); this.b = rt(); this.ldr = rt({ type: THREE.UnsignedByteType });
    this.mips = Array.from({ length: 6 }, () => rt()); this.ups = Array.from({ length: 6 }, () => rt());
    this.pHalf = new Pass(HALF, { tD: null, nf: V2() }); this.pAO = new Pass(AO, { tZ: null, px: V2(), tanF: V2(), fr: 0 });
    const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 1)), v3 = (n) => Array.from({ length: n }, V3);
    this.pFog = new Pass(FOG, { tZ: null, cw: M4(), tanF: V2(), co: V3(), fr: 0, time: 0, haze: 1, lp: v4(NL), lc: v3(NL), sp: v4(NS), sd: v4(NS), sc: v3(NS), fogNear: new THREE.Color(0.022, 0.030, 0.032), fogFar: new THREE.Color(0.046, 0.074, 0.082) });
    this.pComb = new Pass(COMB, { tC: null, tD: null, tZ: null, tF: null, tA: null, nf: V2(), aoK: 0 });
    this.pLens = new Pass(LENS, { tC: null, tD: null, nf: V2(), focus: 3, ap: 0, maxR: 8, px: V2() });
    this.pMB = new Pass(MB, { tC: null, tD: null, ip: M4(), pv: M4(), hero: V3(), k: 0.4, ar: 1.7 });
    this.pPre = new Pass(PRE, { t: null, px: V2(), th: 1.1 }); this.pDown = new Pass(DOWN, { t: null, px: V2() }); this.pUp = new Pass(UP, { t: null, b: null, px: V2(), k: 1 });
    this.pFin = new Pass(FIN, { t: null, b: null, time: 0, ev: 1, bl: 0.1, fade: 0, vig: 0.4, hurt: 0, sat: 1, ar: 1.7, grain: 0.05, fadeC: V3() }); this.pAA = new Pass(FXAA, { t: null, px: V2() });
    this.pLum = new Pass(LUM, { t: null, px: V2() }); this.lum = new THREE.WebGLRenderTarget(24, 14, { depthBuffer: false }); this.ev = 1; this.evT = 1; this.evN = 0; this.evBusy = false; this.evTime = 0;
    this.pv = M4(); this.vp = M4(); this.ip = M4(); this.n = 0;
  }
  setQuality(q) { this.q = q; if (this.scene.samples !== q.msaa) { this.scene.samples = q.msaa; this.scene.dispose(); } if (this.w) this.size(this.w, this.h); }
  size(w, h) {
    this.w = w; this.h = h; const hw = w >> 1, hh = h >> 1;
    this.scene.setSize(w, h); this.a.setSize(w, h); this.b.setSize(w, h); this.ldr.setSize(w, h); this.z.setSize(hw, hh); this.f.setSize(hw, hh); this.ao.setSize(hw, hh);
    let a = hw, b = hh; for (let i = 0; i < 6; i++) { this.mips[i].setSize(Math.max(2, a), Math.max(2, b)); this.ups[i].setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }
  }
  // the eye opens in the dark and narrows in the light, slowly and only so far
  adapt(t, f) {
    const r = this.r, dt = Math.min(0.1, Math.max(0, f.time - this.evTime)); this.evTime = f.time; const set = (B) => { let s = 0, w = 0; for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) { const k = Math.exp(-(((x - 11.5) / 9) ** 2) - ((y - 6.5) / 5.5) ** 2); s += k * B[(y * 24 + x) * 4] / 255; w += k; } const L = Math.pow(2, s / w * 12 - 9); this.evT = Math.max(0.88, Math.min(1.95, Math.pow(0.085 / L, 0.42))); };
    if (this.sync || (!this.evBusy && this.evN++ % 10 === 0)) { this.pLum.go(r, this.lum, { t, px: V2().set(1 / 24, 1 / 14) }); this.evB ||= new Uint8Array(24 * 14 * 4); if (this.sync) { r.readRenderTargetPixels(this.lum, 0, 0, 24, 14, this.evB); set(this.evB); this.ev = this.evT; } else { this.evBusy = true; r.readRenderTargetPixelsAsync(this.lum, 0, 0, 24, 14, this.evB).then((B) => { set(B); this.evBusy = false; }, () => { this.evBusy = true; }); } }
    if (f.cut) this.ev = this.evT; this.ev += (this.evT - this.ev) * (1 - Math.exp(-dt * (this.evT > this.ev ? 0.9 : 2.2))); return this.ev;
  }
  // depth of the big still pieces first, so nothing hidden is ever shaded
  first(list, cam) {
    if (!this.fm) { this.fs = new THREE.Scene(); this.fs.matrixWorldAutoUpdate = false; this.fm = new THREE.MeshBasicMaterial({ colorWrite: false }); this.fm.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\ninvariant gl_Position;'); }; this.fm.customProgramCacheKey = () => 'first'; }
    const C = this.fs.children; C.length = 0; for (const o of list) { let v = true; for (let q = o; q && v; q = q.parent) v = q.visible; if (v) C.push(o); } this.fs.overrideMaterial = this.fm; this.r.render(this.fs, cam); C.length = 0;
  }
  // f: {time, exposure, haze, lamps:[{x,y,z,s,c}], spots uniforms, hero, lens:{focus,ap}, blur, fade, hurt, vig, sat, cut}
  render(scene, cam, f, out = null) {
    const r = this.r, q = this.q, nf = V2().set(cam.near, cam.far), tan = Math.tan(cam.fov * Math.PI / 360), tanF = V2().set(tan * cam.aspect, tan), hp = V2().set(1 / (this.w >> 1), 1 / (this.h >> 1));
    cam.updateMatrixWorld(); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.ip.copy(this.vp).invert(); if (f.cut || !this.n) this.pv.copy(this.vp);
    r.setRenderTarget(this.scene); if (f.first?.length) { const ac = r.autoClear; r.autoClear = false; r.clear(); this.first(f.first, cam); r.render(scene, cam); r.autoClear = ac; } else r.render(scene, cam); const D = this.scene.depthTexture;
    this.pHalf.go(r, this.z, { tD: D, nf });
    if (q.ao) this.pAO.go(r, this.ao, { tZ: this.z.texture, px: hp, tanF, fr: this.n % 8 });
    const F = this.pFog.u; for (let i = 0; i < NL; i++) { const l = f.lamps[i]; if (l) { F.lp.value[i].set(l.x, l.y, l.z, l.s); F.lc.value[i].set(l.c[0], l.c[1], l.c[2]); } else F.lc.value[i].set(0, 0, 0); }
    for (let i = 0; i < NS; i++) { F.sp.value[i].copy(f.spotP[i]); F.sd.value[i].copy(f.spotD[i]); F.sc.value[i].copy(f.spotC[i]); if (i === 4) F.sc.value[i].multiplyScalar(0.26); }
    this.pFog.go(r, this.f, { tZ: this.z.texture, cw: cam.matrixWorld, tanF, co: cam.position, fr: this.n % 8, time: f.time, haze: f.haze ?? 1 });
    this.pComb.go(r, this.a, { tC: this.scene.texture, tD: D, tZ: this.z.texture, tF: this.f.texture, tA: this.ao.texture, nf, aoK: q.ao ? 1 : 0 });
    let c = this.a, o = this.b; const px = V2().set(1 / this.w, 1 / this.h);
    if (q.lens && f.lens && f.lens.ap > 0.05) { const s = this.h / 1080; this.pLens.go(r, o, { tC: c.texture, tD: D, nf, focus: f.lens.focus, ap: f.lens.ap * s, maxR: 13 * s, px }); [c, o] = [o, c]; }
    if (q.blur && f.blur > 0.02) { this.pMB.go(r, o, { tC: c.texture, tD: D, ip: this.ip, pv: this.pv, hero: f.hero, k: f.blur, ar: cam.aspect }); [c, o] = [o, c]; }
    this.pPre.go(r, this.mips[0], { t: c.texture, px, th: 0.9 });
    const L = q.bloom ?? 6; for (let i = 1; i < L; i++) this.pDown.go(r, this.mips[i], { t: this.mips[i - 1].texture, px: V2().set(0.75 / this.mips[i].width, 0.75 / this.mips[i].height) });
    let u = this.mips[L - 1]; for (let i = L - 2; i >= 0; i--) { this.pUp.go(r, this.ups[i], { t: u.texture, b: this.mips[i].texture, px: V2().set(0.5 / u.width, 0.5 / u.height), k: 0.9 }); u = this.ups[i]; }
    this.pFin.go(r, q.msaa ? out : this.ldr, { t: c.texture, b: u.texture, time: f.time, ev: (f.exposure ?? 1) * this.adapt(c.texture, f), bl: 0.10, fade: f.fade ?? 0, vig: f.vig ?? 0.42, hurt: f.hurt ?? 0, sat: f.sat ?? 1, ar: cam.aspect });
    if (!q.msaa) this.pAA.go(r, out, { t: this.ldr.texture, px });
    this.pv.copy(this.vp); this.n++;
  }
}
