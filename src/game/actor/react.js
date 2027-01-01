// What happens to a body, as against what it does: a knock, a fright. The angles go in beside the pose, as springs of
// their own, because the pose itself is smoothed and holds back everything quicker than eighty degrees a second.
import { clamp, sat, smooth, wrap } from './ik.js';

// each bone answers as a weight on a spring: [Hz, damping, degrees at the top of the swing for a change of speed of 1 m/s, seconds after the hit]
const CHAIN = { hips: [2.6, 0.55, 3, 0], sp1: [2.9, 0.5, 4, 0.01], sp2: [3.1, 0.45, 5, 0.015], chest: [3.4, 0.42, 6, 0.02], neck: [3.0, 0.38, -9, 0.03], head: [2.7, 0.35, -11, 0.05], uarmL: [2.0, 0.4, 22, 0.03], uarmR: [2.0, 0.4, 20, 0.03], farmL: [2.4, 0.4, 16, 0.05], farmR: [2.4, 0.4, 18, 0.05] };
const peak = (f, z) => { const w = f * 6.2832, q = Math.sqrt(1 - z * z); return Math.exp(-z / q * Math.acos(z)) / w; };   // the top of the swing for a start speed of 1
// Fright, in the order and with the delays it has in people: the head 60 to 120 ms after the bang, the neck 75 to 121, the
// shoulders 100 to 121, the arms 125 to 195, the legs 145 to 395. A folding up, not a jump.
// part: [delay, its spread, seconds it takes, half-life of the letting go, degrees x y z]
const FOLD = { head: [0.070, 0.025, 0.08, 0.16, [9, 0, 0]], neck: [0.080, 0.02, 0.09, 0.18, [13, 0, 0]], clavL: [0.105, 0.015, 0.10, 0.26, [0, -6, 13]], clavR: [0.105, 0.015, 0.10, 0.26, [0, 6, -13]], sp2: [0.12, 0.02, 0.12, 0.22, [7, 0, 0]], sp1: [0.13, 0.02, 0.13, 0.22, [6, 0, 0]], uarmL: [0.145, 0.03, 0.15, 0.24, [-13, 0, 11]], uarmR: [0.145, 0.03, 0.15, 0.24, [-13, 0, -11]], farmL: [0.150, 0.03, 0.16, 0.24, [-32, 0, 0]], farmR: [0.150, 0.03, 0.16, 0.24, [-32, 0, 0]], sink: [0.190, 0.06, 0.15, 0.28, [0.055, 0, 0]] };
const PARTS = Object.entries(FOLD);

export class Nerves {
  // soft: 1 somebody awake and braced, more than 1 slack
  constructor(body, soft = 1) {
    this.b = body; body.nerves = this; body.jolt ||= {}; this.t = 0; this.q = []; this.calm = 1; this.fold = null; this.gaze = null; this.with = null; this.S = [];
    for (const n in CHAIN) { const [f, z, g, d] = CHAIN[n], F = f / soft; this.S.push({ n, f: F, z, g: g / peak(F, z), d, x: [0, 0, 0], v: [0, 0, 0], on: false }); }
  }
  put(n, x, y, z) { const o = this.b.jolt[n] ||= [0, 0, 0]; o[0] += x; o[1] += y; o[2] += z; }
  // x, z: metres a second the body is given, in the world. high: 1 at the shoulders, 0 the hips, -1 the knees. twist: +1 when it lands on his left
  knock(x, z, high = 0.8, twist = 0) {
    const s = Math.sin(this.b.yaw), c = Math.cos(this.b.yaw), f = x * s + z * c, l = x * c - z * s, a = Math.hypot(x, z);
    for (const b of this.S) { const up = /sp|chest|hips/.test(b.n) ? high : 1, arm = /arm/.test(b.n); this.q.push([this.t + b.d, b, f * b.g * up, twist * a * b.g * (arm ? 0.2 : 0.8) * up, -l * b.g * up]); }
  }
  // k: 1 something bursting two metres away, 0.3 a knock on a door. A second one within half a minute is half as big. at: where it came from
  fright(k, at = null) {
    const R = Math.random, g = k * this.calm * (0.75 + 0.5 * R()); this.calm *= 0.5; if (g < 0.05) return;
    if (this.fold) for (const p of this.fold) { const q = p.g * this.part(p); if (p.n === 'sink') this.dip = (this.dip || 0) + p.a[0] * q; else { const o = (this.left ||= {})[p.n] ||= [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) o[i] += p.a[i] * q; } }   // a second one on top of the first
    this.f0 = this.t; this.fold = PARTS.map(([n, [d, s, up, half, a]]) => ({ n, d: d + (R() - 0.5) * 2 * s, up, half: half * (0.8 + 0.5 * R()), a, g: g * (0.8 + 0.4 * R()) }));
    if (at) this.gaze = { p: at.clone(), a: this.t + 0.28 + 0.22 * R(), b: this.t + 1.1 + 1.2 * R() };                 // first the fold, then the eyes go to it
  }
  part(p) { const t = this.t - this.f0 - p.d; return t <= 0 ? 0 : t < p.up ? smooth(0, p.up, t) : Math.pow(0.5, (t - p.up) / p.half); }
  step(dt) {
    const b = this.b, J = b.jolt; this.t += dt; this.calm = Math.min(1, this.calm + dt / 30); for (const n in J) J[n].fill(0); b.sink = 0;
    // two bodies that meet are not done with it in an instant: the push lasts about a twentieth of a second
    if (this.q.length) this.q = this.q.filter((q) => { const [t, s, x, y, z] = q; if (t > this.t) return true; const k = Math.min(1 - (q[5] || 0), dt / 0.06); s.v[0] += x * k; s.v[1] += y * k; s.v[2] += z * k; s.on = true; q[5] = (q[5] || 0) + k; return q[5] < 0.999; });
    for (const s of this.S) if (s.on) { const w = s.f * 6.2832, k = Math.max(1, Math.ceil(dt * w * 2)), h = dt / k; let m = 0; for (let i = 0; i < 3; i++) { for (let j = 0; j < k; j++) { s.v[i] += (-w * w * s.x[i] - 2 * s.z * w * s.v[i]) * h; s.x[i] += s.v[i] * h; } m += Math.abs(s.x[i]) + Math.abs(s.v[i]) * 0.1; } if (m < 0.05) { s.on = false; s.x.fill(0); s.v.fill(0); } this.put(s.n, s.x[0], s.x[1], s.x[2]); }
    if (this.fold) { let live = false; for (const p of this.fold) { const t = this.t - this.f0 - p.d, e = this.part(p), g = p.g * e; if (t < 0 || e > 0.01) live = true; if (p.n === 'sink') b.sink += p.a[0] * g; else this.put(p.n, p.a[0] * g, p.a[1] * g, p.a[2] * g); } if (!live) this.fold = null; }
    // quick things the scene itself does (with: degrees per bone, set every frame by whoever does them). When somebody else
    // takes over, what the last one left is let go of, gently at first, in a quarter of a second
    { const W = this.with, P = this.was ||= {}, L = this.left ||= {}; if (W !== this.by) { for (const n in P) { const a = W?.[n], o = L[n] ||= [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) o[i] += P[n][i] - (a ? a[i] : 0); } if (W) for (const n in W) if (!P[n]) { const o = L[n] ||= [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) o[i] -= W[n][i]; } this.by = W; } const e = Math.exp(-dt * 15); for (const n in L) { const o = L[n]; for (let i = 0; i < 3; i++) { const c = o[i + 3] + 15 * o[i]; o[i] = (o[i] + c * dt) * e; o[i + 3] = (o[i + 3] - 15 * c * dt) * e; } if (Math.abs(o[0]) + Math.abs(o[1]) + Math.abs(o[2]) > 0.05) this.put(n, o[0], o[1], o[2]); } for (const n in P) if (!W?.[n]) delete P[n]; if (W) for (const n in W) { const a = W[n], o = P[n] ||= [0, 0, 0]; o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; this.put(n, a[0], a[1], a[2]); } }
    if (this.more) for (const n in this.more) { const a = this.more[n]; this.put(n, a[0], a[1], a[2]); }   // an illness (sick.js)
    { const lo = this.low || 0; this.dip = (this.dip ?? lo) + (lo - (this.dip ?? lo)) * (1 - Math.exp(-dt * 16)); b.sink += this.dip; }
    const G = this.gaze; if (G && this.t > G.a) { if (this.t > G.b) this.gaze = null; else { const e = b.b.head.matrixWorld.elements, dx = G.p.x - e[12], dz = G.p.z - e[14], y = wrap(Math.atan2(dx, dz) - b.yaw); b.look.yaw = clamp(y, -1.3, 1.3); b.look.pitch = clamp(-Math.atan2(G.p.y - e[13], Math.hypot(dx, dz)), -0.8, 0.7); b.look.w = 1; } }
  }
}
// a whole body sent off by a push: it goes before it can step, then steps after itself until it stands again. Returns false when it does
export class Shoved {
  // x, z: metres a second. skill: 1 trained, 0.5 tired, 0.2 hardly there
  hit(b, x, z, skill = 0.6) { this.v = Math.hypot(x, z) || 1e-3; this.x = x / this.v; this.z = z / this.v; this.t = 0; this.late = 0.20 + 0.08 * (1 - skill); this.brake = 1.6 + 3.4 * skill; b.hold = this.late; this.on = true; return this; }
  step(b, dt) { if (!this.on) return false; this.t += dt; if (this.t > this.late) this.v = Math.max(0, this.v - this.brake * dt); b.vel.set(this.x * this.v, 0, this.z * this.v); const w = b.wish ||= { x: 0, z: 0 }; w.x = b.vel.x * 0.4; w.z = b.vel.z * 0.4; if (this.v < 0.05) this.on = false; return this.on; }
}
// everybody near enough takes fright at once, each in his own time
export function startle(bodies, at, loud, reach = 14) { for (const b of bodies) { const d = at ? Math.hypot(at.x - b.pos.x, at.z - b.pos.z) : 3, k = loud * sat(1.25 - d / reach); if (k > 0.08) { (b.nerves || new Nerves(b)).fright(k, at); b.al?.start(); b.gl = null; } } }
