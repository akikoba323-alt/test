// What a person does without deciding to: stands on one leg and then on the other, sways, breathes, looks away
// and back, nods, lets the hands talk. The numbers come from measured people.
import { noise2 } from '../../core/rng.js';
import { clamp, sat } from './ik.js';

const PI = Math.PI;
// five numbers that carry (x, v, a) to (to, 0, 0) in T seconds with the least jerk
function quint(c, x, v, a, to, T) { const T2 = T * T, D = to - x; c[0] = x; c[1] = v; c[2] = a / 2; c[3] = (20 * D - 12 * v * T - 3 * a * T2) / (2 * T2 * T); c[4] = (-30 * D + 16 * v * T + 3 * a * T2) / (2 * T2 * T2); c[5] = (12 * D - 6 * v * T - a * T2) / (2 * T2 * T2 * T); }
const q0 = (c, t) => c[0] + t * (c[1] + t * (c[2] + t * (c[3] + t * (c[4] + t * c[5]))));
const q1 = (c, t) => c[1] + t * (2 * c[2] + t * (3 * c[3] + t * (4 * c[4] + t * 5 * c[5])));
const q2 = (c, t) => 2 * c[2] + t * (6 * c[3] + t * (12 * c[4] + t * 20 * c[5]));

// a value that goes where it is wanted the way a limb does: slow, fast, slow. Turned round half way it keeps its speed
export class Ramp {
  constructor(x = 0) { this.c = new Float64Array(6); this.c[0] = x; this.t = 1; this.T = 1; this.x = x; this.to = x; }
  set(x) { this.c.fill(0); this.c[0] = this.x = this.to = x; this.t = this.T; }
  go(to, T) { const t = Math.min(this.t, this.T), e = this.t >= this.T, x = q0(this.c, t), v = e ? 0 : q1(this.c, t), a = e ? 0 : q2(this.c, t); quint(this.c, x, v, a, to, T); this.t = 0; this.T = T; this.to = to; }
  step(dt) { this.t += dt; return this.x = q0(this.c, clamp(this.t, 0, this.T)); }
  // the same movement as a part further out shows it: d seconds later
  at(d) { return q0(this.c, clamp(this.t - d, 0, this.T)); }
  get u() { return sat(this.t / this.T); }
}
// takes the place of Glide: follows exactly, and when what is asked jumps, goes over to it with a bell-shaped speed.
// time(size of the jump) -> seconds
export class Ease {
  constructor(n, rate, time, delay = 0) { this.n = n; this.rate = rate; this.time = time; this.d = delay; this.x = new Float64Array(n); this.last = new Float64Array(n); this.v = new Float64Array(n); this.c = Array.from({ length: n }, () => new Float64Array(6)); this.t = 9; this.T = 1; this.size = 0; this.q = []; this.on = false; }
  reset() { this.on = false; this.q.length = 0; }
  step(t0, dt) {
    let t = t0; const { n, last, v, x, c } = this;
    if (this.d > 0) { this.q.push([...t0]); const k = Math.round(this.d / dt); while (this.q.length > k + 1) this.q.shift(); t = this.q[0]; }
    if (!this.on) { for (let i = 0; i < n; i++) { last[i] = x[i] = t[i]; v[i] = 0; c[i].fill(0); } this.t = this.T = 1; this.on = true; return x; }
    let d = 0; for (let i = 0; i < n; i++) d += (t[i] - last[i] - v[i] * dt) ** 2;
    if (Math.sqrt(d) > this.rate * dt) {
      const e = this.t >= this.T, s = Math.min(this.t, this.T); let m = 0; const o = [], ov = [], oa = [];
      for (let i = 0; i < n; i++) { o[i] = (e ? 0 : q0(c[i], s)) + last[i] - t[i]; ov[i] = (e ? 0 : q1(c[i], s)) + v[i]; oa[i] = e ? 0 : q2(c[i], s); m += o[i] * o[i]; v[i] = 0; }
      this.size = Math.sqrt(m); this.T = this.time(this.size); this.t = 0; for (let i = 0; i < n; i++) quint(c[i], o[i], ov[i], oa[i], 0, this.T);
    } else for (let i = 0; i < n; i++) v[i] = (t[i] - last[i]) / dt;
    this.t += dt; const s = Math.min(this.t, this.T), e = this.t >= this.T; for (let i = 0; i < n; i++) { last[i] = t[i]; x[i] = t[i] + (e ? 0 : q0(c[i], s)); }
    return x;
  }
  get u() { return sat(this.t / this.T); }
}
export const reachTime = (d, tempo = 1.15) => clamp(0.39 + 0.81 * d, 0.42, 1.25) * tempo;      // fitted to 115 recorded hand movements

// ---- gestures. Places are from the breastbone: left, up, forward (metres). x is for the left hand, mirrored for the right
// pts: where the hand goes [x, y, z, seconds to get there, seconds to stay]; the first is the getting ready, the second the stroke
// X: the way the back of the left hand faces, Y: from the fingers to the wrist (left, up, forward); body: degrees that go along
export const GEST = {
  lift:   { pts: [[0.20, -0.17, 0.27, 0.42, 0], [0.19, -0.12, 0.33, 0.24, 0.45]], X: [0.5, -0.75, -0.2], Y: [0.25, -0.2, -1], grip: 0.22, chest: [1.2, 0, 0], head: [1.5, 0, 0] },                   // the forearm comes up, palm half open: "this is how it is"
  beat:   { pts: [[0.17, -0.16, 0.28, 0.36, 0], [0.16, -0.215, 0.315, 0.20, 0.22]], X: [0.9, 0.3, 0], Y: [0.2, -0.1, -1], grip: 0.38, chest: [1.0, 0, 0], head: [2.2, 0, 0] },                    // a short fall of the hand on the word that counts
  press:  { pts: [[0.16, -0.12, 0.30, 0.42, 0], [0.16, -0.20, 0.34, 0.28, 0.70]], X: [0.1, 1, 0.1], Y: [0.1, 0.25, -1], grip: 0.14, chest: [1.8, 0, 0], head: [2.0, 0, 0] },                       // palm down, holds something under: quiet, leave it
  flick:  { pts: [[0.17, -0.18, 0.26, 0.34, 0], [0.27, -0.15, 0.28, 0.22, 0.25]], X: [-0.2, -0.8, 0.3], Y: [-0.5, -0.1, -0.9], grip: 0.2, chest: [0, 3, 0], head: [-1.5, 3, 4] },                     // turned outwards and let go: what can you do
  back:   { pts: [[0.24, -0.10, 0.16, 0.40, 0], [0.27, -0.05, 0.06, 0.26, 0.40]], X: [0.9, 0.2, -0.3], Y: [-0.1, -0.6, -0.8], grip: 0.62, chest: [0, 4, 0], head: [0, 6, 2] },                       // the thumb over the shoulder: over there, up there
  cuff:   { pts: [[0.07, -0.25, 0.24, 0.50, 0], [0.05, -0.26, 0.245, 0.22, 0.80]], X: [0.2, 1, -0.1], Y: [1, 0.1, -0.5], grip: 0.5, chest: [2.5, -3, 0], head: [7, -4, 0], other: [0.03, -0.29, 0.24] }, // his own other sleeve, pulled or pressed
  brow:   { pts: [[0.10, 0.10, 0.24, 0.62, 0], [0.035, 0.315, 0.13, 0.34, 0.9]], X: [0.35, 0.1, 0.93], Y: [0.74, -0.62, 0.26], grip: 0.3, chest: [3, 0, 0], head: [7, 0, 2], face: [0.058, 0.032, 0.138] },   // thumb and finger to the brow: tired. face: where on the head, so that it finds it however the head is held; from the side, the mouth stays free
  nape:   { pts: [[0.20, 0.20, 0.24, 0.60, 0], [0.045, 0.255, -0.065, 0.40, 1.2]], X: [0.5, 0.5, -0.5], Y: [0.85, -0.05, 0.3], grip: 0.25, chest: [-1, 3, 0], head: [6, 8, -5], face: [0.01, -0.01, -0.097], pole: [0.85, 0.25, 0.45] },                       // hand on the back of the neck
};
// in the rig the same axis comes out of the back of the left hand and out of the palm of the right one
const back = (X, m) => m > 0 ? X : [X[0], -X[1], -X[2]];

export class Alive {
  // tempo > 1 slower. restless: how often the weight changes. open: how large the hands speak
  constructor(seed, o = {}) { this.s = seed * 17.31; this.r = (seed * 2654435761) >>> 0 || 1; this.o = { tempo: 1.1, restless: 1, open: 0.7, ...o }; this.t = seed * 7.7; this.load = new Ramp(0); this.load.set(seed % 2 ? 0.72 : -0.72); this.hold = 3 + 9 * this.rnd(); this.fid = 20 + 40 * this.rnd(); this.fd = null; this.foot = { L: [0, 0, 0], R: [0, 0, 0] }; this.move = { L: false, R: false }; this.stance(this.load.to);
    this.bt = this.rnd() * 3; this.newBreath(); this.lift = 0; this.nods = []; this.away = null; this.gap = 3 + 4 * this.rnd(); this.role = null; this.left = 0; this.tilt = [0, 0]; this.arc = [0, 0]; this.g = null; this.q = []; this.rest = { L: [this.g1() * 2.5, 4 + this.rnd() * 9], R: [this.g1() * 2.5, 4 + this.rnd() * 9] }; this.out = { turn: 0, sx: 0, sz: 0, load: 0, pitch: 0, roll: 0, head: [0, 0, 0], eye: [0, 0], clav: 0, chest: [0, 0, 0] }; }
  rnd() { let t = (this.r = (this.r + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  g1() { return Math.sqrt(-2 * Math.log(Math.max(1e-9, this.rnd()))) * Math.cos(2 * PI * this.rnd()); }
  norm(m, s, lo) { return Math.max(lo, m + s * this.g1()); }
  n(f, k) { return noise2(this.t * f / 0.71 + this.s, k); }      // noise whose main frequency is f Hz, rms 0.44

  // where the free foot goes when the weight leaves it: a little forward and out, toes turned
  stance(u) { const free = u > 0.3 ? 'R' : u < -0.3 ? 'L' : null; if (free) this.pend = [free, [0.015 + 0.05 * this.rnd(), -0.02 + 0.11 * this.rnd(), 4 + 15 * this.rnd()]]; }
  shift() { const u = this.load.to, k = this.rnd(); let to; if (this.onto) { to = this.onto; this.onto = 0; } else if (k < 0.66 || Math.abs(u) < 0.3) to = -Math.sign(u || this.g1()) * (0.60 + 0.28 * this.rnd()); else if (k < 0.82) to = 0.18 * this.g1(); else to = u * (0.80 + 0.35 * this.rnd()); to = clamp(to, -0.9, 0.9); const big = Math.abs(to - u); this.load.go(to, (0.85 + 0.65 * big) * (0.85 + 0.3 * this.rnd()) * this.o.tempo); this.hold = clamp(Math.exp(Math.log(13) + 0.6 * this.g1()), 4, 45) / this.o.restless; if (big > 0.5) this.stance(to); }
  newBreath() { this.Ti = this.norm(1.6, 0.18, 1.0); this.Te = this.norm(2.3, 0.3, 1.3); this.Tp = Math.max(0, 0.45 + 0.35 * this.g1()); this.A = this.norm(1, 0.16, 0.5); this.b0 = this.lift ?? 0; this.sp = 0; }
  // in, quickly, before a line; out for as long as it lasts
  inhale(T = 0.45) { this.bt = 0; this.Ti = T; this.Te = 2.2; this.Tp = 0.2; this.A = 1.25; this.b0 = this.lift; this.sp = 1; }

  // somebody says something. marks: seconds from now at which a phrase starts (the word that counts) and ends. cue: gestures [[name, which mark, hand]]
  speak(secs, marks, cue = []) { this.role = 'speak'; this.left = secs; const inT = 0.30; if (this.bt > this.Ti || this.sp === 0) this.inhale(inT); this.Te = Math.max(1.2, secs - inT + 0.2); if (this.rnd() < 0.73) this.away = { at: -0.0, T: this.norm(1.27, 0.5, 0.5), d: this.side() }; this.gap = this.norm(4.75, 1.39, 2); if (this.hold < 6 && this.rnd() < 0.45) this.hold = 0.2 + this.rnd(); marks.start.forEach((t, i) => { if (i === 0 || this.rnd() < 0.5) this.nods.push({ at: Math.max(0, t - 0.25), A: 2.0 + 1.8 * this.rnd(), f: 1.4 + 0.4 * this.rnd(), n: 1 }); }); for (const [name, i, h, size] of cue) this.cue(name, marks.start[i] ?? marks.start[0] ?? 0.3, h, size); }
  cue(name, at = 0.3, hand, size = 1) { if (GEST[name]) this.gesture(name, { at, hand, size }); else this.small(name, at, size); }
  // somebody is being listened to
  hear(secs, marks) { this.role = 'hear'; this.left = secs; this.gap = this.norm(7.21, 1.88, 3) * this.rnd(); for (const t of marks.end) if (this.rnd() < 0.34) this.nods.push({ at: t + 0.15 + 0.35 * this.rnd(), A: 2.4 + 2.6 * this.rnd(), f: 1.3 + 0.7 * this.rnd(), n: this.rnd() < 0.35 ? 2 : 1 }); if (this.rnd() < 0.3) this.tip(); }
  // the eyes rest on one thing, then on another. Round (y0, p0), straying dy and dp; radians
  rove(dt, y0, p0, dy, dp, slow = 1) { const F = this.rv ||= { t: 0, y: 0, p: 0 }; F.t -= dt; if (F.t < 0) { F.t = (0.9 + 1.2 * this.rnd() + 4.5 * this.rnd() ** 2) * slow; F.y = clamp(this.g1(), -2.4, 2.4); F.p = clamp(this.g1(), -1.8, 2.2); } return [y0 + F.y * dy, p0 + F.p * dp]; }
  side() { const k = this.rnd() < 0.5 ? 1 : -1; return [k * (11 + 12 * this.rnd()), this.rnd() < 0.6 ? 6 + 9 * this.rnd() : -3 * this.rnd()]; }
  tip() { this.tilt = [this.g1() * 3.2, Math.max(-1.8, Math.min(1.8, this.g1() * 1.1))]; }
  // now and then the thumb goes over the fingers, or the hand closes and opens once
  rubs(s) { const R = this.rb; return R && R.s === s ? R.a * Math.sin(PI * sat(R.t / R.T)) * (R.n ? 0.6 + 0.4 * Math.sin(2 * PI * R.n * R.t / R.T) : 1) : 0; }
  nod(A = 4, n = 1, at = 0) { this.nods.push({ at, A, f: 1.5, n }); }
  // after a bang nobody goes on with what his hands were saying, and for a moment he does not breathe either. The start itself is in react.js
  start() { this.small('still', 0.95, 1.2); }
  // what the head and the breath do by themselves. at: seconds from now when it shows most
  small(name, at = 0, z = 1) {
    if (name === 'nod' || name === 'nods') this.nod(4.2 * z, name === 'nods' ? 2 : 1, Math.max(0, at - 0.3)); else if (name === 'tilt') this.tilt = [(this.rnd() < 0.5 ? 1 : -1) * 5 * z, 2 * z];
    else if (name === 'aside') { this.away = { at: 0, T: 1.3 * z, d: this.side() }; this.gap = Math.max(this.gap, 2); } else { const lead = name === 'still' ? 0.9 : 0.28, t0 = Math.max(0, at - lead); (this.does ||= []).push({ name, t: -t0, z, T: Math.max(0.6, at - t0) * z, d: this.rnd() < 0.5 ? 1 : -1 }); }
  }
  // shake: small, once over and back. chin: points with it. still: breath and everything else stop, and let go as the word comes
  doing(dt, o) {
    let hush = this.quiet || 0; for (const g of this.does || []) { g.t += dt; if (g.t < 0) continue; const s = (x) => { x = sat(x); return x * x * x * (10 - 15 * x + 6 * x * x); };
      if (g.name === 'shake') { const x = g.t / 1.25; if (x > 1) g.done = true; else o.head[1] += 6 * g.z * g.d * Math.sin(2 * PI * 1.5 * x) * Math.sin(PI * x); }
      else if (g.name === 'chin') { const e = s(g.t / 0.28) * (1 - s((g.t - 0.75) / 0.55)); o.head[0] -= 5 * g.z * e; o.head[1] += 4 * g.z * g.d * e; if (g.t > 1.4) g.done = true; }
      else if (g.name === 'still') { if (g.t < g.T) hush = 1; else { g.done = true; this.A = Math.max(0.5, this.lift); this.bt = this.Ti; this.Te = 2.8; this.Tp = 0.5; this.sp = 1; } } else g.done = true; }
    if (this.does) this.does = this.does.filter((g) => !g.done); this.hush += (hush - this.hush) * (1 - Math.exp(-dt * (hush > this.hush ? 14 : 2.2)));
  }
  // at: seconds from now when the stroke lands
  gesture(name, o = {}) { const G = GEST[name]; if (!G) return; this.q.push({ G, name, hand: o.hand || (this.rnd() < 0.72 ? 'R' : 'L'), at: o.at ?? 0.8, size: (o.size ?? 1) * this.o.open, hold: o.hold, t: 0 }); }

  // idle 0..1: how far he is from walking
  step(dt, idle, effort = 0) {
    this.hush ??= 0; const real = dt, live = 1 - 0.97 * this.hush; const o = this.out, T = this.o.tempo; dt *= live; this.t += dt; this.left -= dt; if (this.left < 0) this.role = null;
    // ---- weight
    if (idle < 0.35) { this.way = (this.way || 0) + dt; if (this.load.to) this.load.go(0, 0.35); this.pend = null; for (const s of ['L', 'R']) { const f = this.foot[s]; f[0] = f[1] = f[2] = 0; } }
    else if (idle > 0.8 && this.way > 0.45) { this.way = 0; this.hold = 0.12 + 0.35 * this.rnd(); this.onto = (this.last === 'L' ? 1 : -1) * (0.55 + 0.28 * this.rnd()); if (!this.role) { this.inhale(0.8); this.Te = 2.9; } }
    if (idle > 0.9) { this.hold -= dt; if (this.hold < 0) this.shift(); } this.load.step(dt); if (this.pend && this.load.x * (this.pend[0] === 'L' ? 1 : -1) < -0.38) { const [s, v] = this.pend; this.foot[s] = v; this.move[s] = true; this.pend = null; }   // not before the other leg has him
    this.fid -= dt; if (this.fid < 0) { this.fid = this.norm(50, 16, 15) / this.o.restless; this.fd = { t: 0, T: 1.6 + this.rnd(), x: (0.10 + 0.14 * this.rnd()) * (this.rnd() < 0.5 ? 1 : -1), z: 0.012 * this.g1() }; }
    let fx = 0, fz = 0; if (this.fd) { const F = this.fd; F.t += dt; const e = Math.sin(PI * sat(F.t / F.T)) ** 2; fx = F.x * e; fz = F.z * e; if (F.t > F.T) this.fd = null; }
    o.clav = 0;
    o.load = (this.load.x + fx) * idle; const ml = 0.0052 * (0.75 * this.n(0.06, 1) + 0.5 * this.n(0.2, 2) + 0.2 * this.n(0.6, 3)), ap = 0.0100 * (0.75 * this.n(0.05, 4) + 0.5 * this.n(0.17, 5) + 0.2 * this.n(0.55, 6));
    o.sx = ml * idle; o.sz = (0.045 + ap + fz) * idle; o.turn = (1.6 * this.n(0.13, 7) + 0.9 * this.n(0.45, 8)) * idle; o.pitch = ap / 0.93 * 57.3 * idle; o.roll = -ml / 0.93 * 57.3 * idle;
    // ---- breath: in faster than out, a rest at the bottom, no two alike
    const k = 1 + 1.5 * effort; this.bt += dt * k; if (this.bt > this.Ti + this.Te + this.Tp) { this.bt = 0; this.newBreath(); } { const b = this.bt, s = (x) => x * x * (3 - 2 * x); this.lift = b < this.Ti ? this.b0 + (this.A - this.b0) * s(b / this.Ti) : b < this.Ti + this.Te ? this.A * (1 - s(Math.pow((b - this.Ti) / this.Te, this.sp ? 1 : 0.8))) : 0; } o.flow = (this.lift - (this.lift0 ?? this.lift)) / real; this.lift0 = this.lift;
    // ---- what idle hands do
    this.rbT = (this.rbT ?? 8 + 20 * this.rnd()) - dt; if (this.rbT < 0) { this.rbT = (16 + 34 * this.rnd()) / this.o.restless; this.rb = { t: 0, T: 0.9 + 1.1 * this.rnd(), a: 0.10 + 0.16 * this.rnd(), n: this.rnd() < 0.5 ? 2 : 0, s: this.rnd() < 0.5 ? 'L' : 'R' }; } if (this.rb && (this.rb.t += dt) > this.rb.T) this.rb = null;
    // ---- eyes that leave and come back
    this.gap -= dt; if (!this.away && this.gap < 0 && this.role) { const sp = this.role === 'speak'; this.away = { at: 0, T: sp ? this.norm(1.96, 0.32, 1) : this.norm(1.14, 0.27, 0.5), d: this.side() }; this.gap = sp ? this.norm(4.75, 1.39, 2) : this.norm(7.21, 1.88, 3); if (this.role === 'speak' && this.left < 2.4) this.away = null; }
    o.eye[0] = o.eye[1] = 0; if (this.away) { const w = this.away; w.at += dt; if (w.at > w.T) this.away = null; else { o.eye[0] = w.d[0]; o.eye[1] = w.d[1]; } }
    // ---- nods: down first, each swing smaller
    let nod = 0; for (const q of this.nods) { q.at -= dt; if (q.at < 0) { const x = -q.at * q.f; if (x < q.n) nod += q.A * 0.5 * (1 - Math.cos(2 * PI * x)) * Math.pow(0.6, Math.floor(x)); else q.done = true; } } if (this.nods.length) this.nods = this.nods.filter((q) => !q.done);
    o.head[0] = nod + 1.6 * this.n(0.12, 11) + 1.3 * this.n(0.45, 12); o.head[1] = 2.2 * this.n(0.1, 13) + 1.7 * this.n(0.4, 14); o.head[2] = 1.8 * this.n(0.07, 15) + 1.0 * this.n(0.35, 16);
    this.doing(real, o); dt = real;
    // ---- the hands
    for (const g of this.q) g.at -= dt; o.chest[0] = o.chest[1] = o.chest[2] = 0; if (!this.g) { const i = this.q.findIndex((g) => g.at < g.G.pts[0][3] * T + g.G.pts[1][3]); if (i >= 0) { this.g = this.q.splice(i, 1)[0]; const H = this.g.hand, O = H === 'L' ? 'R' : 'L'; if (this.only) this.g.hand = this.only; else if (this.held?.[H] && !this.held[O]) this.g.hand = O; this.g.t = 0; this.g.k = new Ramp(0); } }
    // from the face or the neck the hand leaves the way it came (bk: seconds for that)
    if (this.g) { const g = this.g, [a, b] = g.G.pts, ta = a[3] * T, tb = ta + b[3], tc = tb + (g.hold ?? b[4]); g.t += dt; const s = (x) => { x = sat(x); return x * x * x * (10 - 15 * x + 6 * x * x); }; { const bk = g.G.face ? 0.42 * T : 0; g.u = s((g.t - ta) / b[3]) * (bk ? 1 - s((g.t - tc) / bk) : 1); g.on = g.t < tc + bk * 0.85; } if (!g.fin && !g.on) { g.fin = true; } const e = s(g.t / tb) * (1 - s((g.t - tc) / (0.75 * T))); for (let i = 0; i < 3; i++) { o.chest[i] = g.G.chest[i] * e * (i && g.hand === 'R' ? -1 : 1); o.head[i] += g.G.head[i] * e * (i && g.hand === 'R' ? -1 : 1); } if (g.t > tc + 1.0 * T) this.g = null; }
    return o;
  }
  // what the gesturing hand wants: place from the breastbone, or null. s: 'L' | 'R'
  want(s) {
    const g = this.g; if (!g || !g.on || g.G.other && (this.held?.L || this.held?.R)) return null; const m = s === 'L' ? 1 : -1, [a, b] = g.G.pts;
    if (g.hand !== s) { if (!g.G.other) return null; const p = g.G.other; return { p: [m * p[0], p[1], p[2]], X: back([0.3, 0.9, 0], m), Y: [m * 0.9, 0, -0.5], grip: 0.3, m }; }
    const z = g.size, h = this.n(0.3, 21) * 0.008; return { p: [m * (a[0] + (b[0] - a[0]) * g.u * z) + h, a[1] + (b[1] - a[1]) * g.u * z + h * 0.7, a[2] + (b[2] - a[2]) * g.u * z], X: back(g.G.X, m), Y: [m * g.G.Y[0], g.G.Y[1], g.G.Y[2]], grip: g.G.grip + 0.05 * this.n(0.4, 22), wrist: g.G.other ? g.u : 0, face: g.G.face, pole: g.G.pole, u: g.u, m };
  }
}
// where phrases start and end, from the sounds of the line (faceact.sounds)
export const marks = (L) => { const start = [], end = []; for (let i = 0; i < L.length; i++) { if (L[i].rest) continue; if (i === 0 || L[i - 1].rest) start.push(L[i].t); if (i === L.length - 1 || L[i + 1].rest) end.push(L[i].t + L[i].d); } return { start, end }; };
