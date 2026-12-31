// Every sound is synthesised here: throats by a glottal source through moving formants, steel by modal
// banks, breath through a respirator valve, a rock hall by a generated impulse response.
const TAU = Math.PI * 2;
let sd = 1234567; const R = () => ((sd = (sd * 48271) % 2147483647) / 2147483647), N = () => R() * 2 - 1;

function resonator(sr) { let y1 = 0, y2 = 0; return (x, f, bw) => { const r = Math.exp(-Math.PI * bw / sr), c = 2 * r * Math.cos(TAU * f / sr), y = x * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; }; }
// one dead throat
function moan(sr, len, f0, rough, vowel) {
  const n = (len * sr) | 0, o = new Float32Array(n), F = [resonator(sr), resonator(sr), resonator(sr), resonator(sr)]; let ph = 0, jit = 0, sub = 0;
  const V = [[640, 1080, 2400], [430, 820, 2300], [520, 1500, 2450], [330, 700, 2200]], A = V[vowel % 4], B = V[(vowel + 1) % 4];
  for (let i = 0; i < n; i++) {
    const u = i / n, t = i / sr, e = Math.min(1, u * 7) * Math.pow(1 - u, 0.7) * (0.8 + 0.2 * Math.sin(t * 9)); jit += (N() * 0.05 - jit) * 0.02;
    const f = f0 * (1 + 0.16 * Math.sin(u * 3.1) - 0.14 * u + jit * rough * 3); const p0 = ph; ph += f / sr; if (Math.floor(ph) !== Math.floor(p0)) sub = R() < rough * 0.5 ? 0.35 : 1;
    const q = ph % 1, g = (q < 0.62 ? Math.sin(Math.PI * q / 0.62) ** 2 : 0) - 0.31, src = g * sub + N() * (0.10 + rough * 0.24) * (q < 0.6 ? 1 : 0.35), k = 0.5 + 0.5 * Math.sin(u * 4.2 + vowel);
    o[i] = (F[0](src, A[0] + (B[0] - A[0]) * k, 90) * 9 + F[1](src, A[1] + (B[1] - A[1]) * k, 120) * 5 + F[2](src, A[2] + (B[2] - A[2]) * k, 190) * 2.4 + F[3](src, 3300, 260) * 0.9) * e;
  }
  let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] / m * (1.3 + rough)) * 0.8; return o;
}
function modal(sr, len, modes, noise, nd, thud) {
  const n = (len * sr) | 0, o = new Float32Array(n); for (const [f, a, d] of modes) { const p = R() * TAU, w = TAU * f / sr; for (let i = 0; i < n; i++) o[i] += Math.sin(p + w * i) * a * Math.exp(-i / sr / d); }
  let l = 0; for (let i = 0; i < n; i++) { const t = i / sr; l += (N() - l) * 0.5; o[i] += l * noise * Math.exp(-t / nd) + Math.sin(TAU * (thud ? 62 + 60 * Math.exp(-t * 40) : 0) * t) * (thud || 0) * Math.exp(-t / 0.055); o[i] *= Math.min(1, i / (sr * 0.0012)); } return o;
}

export class Sfx {
  constructor() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }), g = (v, to) => { const x = c.createGain(); x.gain.value = v; if (to) x.connect(to); return x; }; this.g = g;
    const lim = c.createDynamicsCompressor(); Object.assign(lim.threshold, { value: -9 }); lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.003; lim.release.value = 0.2; lim.connect(c.destination);
    this.out = g(0.9, lim); this.duck = c.createBiquadFilter(); this.duck.type = 'lowpass'; this.duck.frequency.value = 20000; this.duck.connect(this.out); this.dry = g(1, this.duck);
    this.hall = c.createConvolver(); this.hall.buffer = this.ir(5.2, 2.1, 0.03); this.hallIn = g(0.0, this.hall); this.hall.connect(g(0.8, this.duck)); this.room = c.createConvolver(); this.room.buffer = this.ir(0.9, 6, 0.004); this.roomIn = g(0.35, this.room); this.room.connect(g(0.6, this.duck));
    this.send = g(1); this.send.connect(this.hallIn); this.send.connect(this.roomIn);
    this.white = this.buf((n) => Float32Array.from({ length: n }, N), 2.5); { let l = 0; this.brown = this.buf((n) => Float32Array.from({ length: n }, () => (l = l * 0.985 + N() * 0.12)), 4); }
    this.L = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }; this.where = 0; this.breathT = 0; this.nextMoan = 1;
  }
  buf(f, len) { const sr = this.c.sampleRate, b = this.c.createBuffer(1, (len * sr) | 0, sr); b.getChannelData(0).set(f((len * sr) | 0)); return b; }
  ir(len, k, pre) { const sr = this.c.sampleRate, n = (len * sr) | 0, b = this.c.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; const er = Array.from({ length: 9 }, () => [pre + R() * len * 0.03, N() * 0.7]); for (let i = 0; i < n; i++) { const t = i / sr; if (t < pre) continue; const a = Math.max(0.05, 0.85 * Math.exp(-t * 1.5)); l += (N() - l) * a; d[i] = l * Math.exp(-(t - pre) * k * 1.6 / Math.max(0.6, len * 0.35)) * 0.55; } for (const [t, a] of er) d[(t * sr) | 0] += a; } return b; }
  async build(tick) {
    const sr = this.c.sampleRate; this.moans = []; for (let i = 0; i < 9; i++) { const m = moan(sr, 1.3 + R() * 1.7, 62 + R() * 70, 0.35 + R() * 0.6, i); this.moans.push(this.buf(() => m, m.length / sr)); if (i % 3 === 2) await tick?.(); }
    this.growl = [0, 1, 2].map((i) => { const m = moan(sr, 0.7 + i * 0.25, 92 + i * 17, 1.25, i + 1); return this.buf(() => m, m.length / sr); }); await tick?.();
    // the crowd: a hundred and forty throats folded into a seamless loop
    const len = 9, n = (len * sr) | 0, b = this.c.createBuffer(2, n, sr), src = this.moans.map((m) => m.getChannelData(0)); for (let k = 0; k < 140; k++) { const s = src[(R() * src.length) | 0], r = 0.62 + R() * 0.72, at = (R() * n) | 0, pan = R(), a = 0.05 + R() * 0.12, dl = b.getChannelData(0), dr = b.getChannelData(1), sm = 0.08 + R() * 0.4, m = (s.length / r) | 0; let l = 0; for (let i = 0; i < m; i++) { l += (s[(i * r) | 0] - l) * sm; const j = (at + i) % n; dl[j] += l * a * (1 - pan); dr[j] += l * a * pan; } if (k % 24 === 23) await tick?.(); } this.bedBuf = b;
    const M = (fs, d0) => fs.map((f, i) => [f * (0.97 + R() * 0.06), 0.16 / (1 + i * 0.33), d0 / (1 + i * 0.22)]);
    this.grate = Array.from({ length: 6 }, () => { const m = modal(sr, 0.42, M([318, 547, 811, 1190, 1630, 2240, 2980, 3870, 4920], 0.085), 0.42, 0.012, 0.5); return this.buf(() => m, 0.42); }); this.conc = Array.from({ length: 5 }, () => { const m = modal(sr, 0.2, [], 0.42, 0.022, 0.62); return this.buf(() => m, 0.2); });
    this.clank = Array.from({ length: 4 }, (_, i) => { const m = modal(sr, 1.6, M([142 + i * 21, 311, 506, 777, 1130, 1690, 2410, 3300], 0.5), 0.5, 0.02, 0.8); return this.buf(() => m, 1.6); }); this.rip = this.buf((q) => Float32Array.from({ length: q }, (_, i) => N() * (R() < 0.12 + 0.3 * Math.sin(i / q * 3.1) ? 1 : 0.12) * Math.sin(i / q * 3.14)), 0.34);
  }
  resume() { return this.c.resume(); } pause() { return this.c.suspend(); }
  start() { // continuous layers
    const c = this.c, g = this.g, loop = (b, r = 1) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.start(); return s; }, flt = (t, f, q = 0.7) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
    this.bedF = flt('lowpass', 260); this.bedG = g(0.22); const bed = loop(this.bedBuf), b2 = loop(this.bedBuf, 0.71); bed.connect(this.bedF); b2.connect(this.bedF); this.bedF.connect(this.bedG); this.bedG.connect(this.dry); this.bedG.connect(g(0.35, this.hallIn)); this.bedHi = g(0); const hp = flt('highpass', 700); loop(this.bedBuf, 1.19).connect(hp); hp.connect(this.bedHi); this.bedHi.connect(this.dry);
    const air = loop(this.brown, 0.7), af = flt('lowpass', 210); this.airG = g(0.5, this.dry); air.connect(af); af.connect(this.airG); this.hum = g(0.02, this.dry); for (const [f, a] of [[50, 1], [100, 0.7], [150, 0.25], [200, 0.3]]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(g(a, this.hum)); o.start(); }
    const en = loop(this.brown, 1.25), ef = flt('bandpass', 105, 1.2); this.engG = g(0, this.dry); en.connect(ef); ef.connect(this.engG); const mo = c.createOscillator(), mf = flt('lowpass', 520); mo.type = 'sawtooth'; mo.frequency.value = 74; this.craneO = mo; this.craneG = g(0, this.dry); this.craneG.connect(g(0.5, this.hallIn)); mo.connect(mf); mf.connect(this.craneG); mo.start();
    const cl = loop(this.white), cf = flt('bandpass', 1900, 0.6); this.clothG = g(0, this.dry); cl.connect(cf); cf.connect(this.clothG); this.dr = []; for (const f of [36.7, 38.9, 55.1, 73.6, 77.8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; this.dr.push(o); } this.droneF = flt('lowpass', 120, 2); this.droneG = g(0, this.dry); this.dr.forEach((o) => { o.connect(g(0.2, this.droneF)); o.start(); }); this.droneF.connect(this.droneG);
  }
  to(param, v, t = 0.3) { param.cancelScheduledValues(this.c.currentTime); param.setTargetAtTime(v, this.c.currentTime, t); }
  // one-shot; p = world position or null
  play(b, gain, p, o = {}) { const c = this.c, s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = o.rate ?? 1; const g = c.createGain(); let v = gain, pan = 0, lp = 18000; if (p) { const dx = p.x - this.L.x, dy = (p.y ?? 0) - this.L.y, dz = p.z - this.L.z, d = Math.hypot(dx, dy, dz); v *= (o.ref ?? 2.2) / ((o.ref ?? 2.2) + Math.max(0, d - 1)); pan = d > 0.3 ? (dx * this.L.rx + dz * this.L.rz) / d * Math.min(1, d / 2) : 0; lp = 18000 / (1 + d / 14); } g.gain.value = v; const P = c.createStereoPanner(); P.pan.value = Math.max(-1, Math.min(1, pan * 0.85)); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(lp, o.lp ?? 18000); s.connect(f); f.connect(g); g.connect(P); P.connect(this.dry); P.connect(this.g(o.wet ?? 0.4, this.send)); s.start(c.currentTime + (o.delay ?? 0), o.off ?? 0, o.dur); return s; }
  nz(f0, f1, q, dur, gain, o = {}) { const c = this.c, t = c.currentTime + (o.delay ?? 0), s = c.createBufferSource(); s.buffer = o.brown ? this.brown : this.white; s.loop = true; const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + (o.a ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0002, t + dur); s.connect(f); f.connect(g); g.connect(this.dry); g.connect(this.g(o.wet ?? 0.3, this.send)); s.start(t, R() * 2); s.stop(t + dur + 0.05); }
  osc(type, f0, f1, dur, gain, o = {}) { const c = this.c, t = c.currentTime + (o.delay ?? 0), s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + (o.a ?? 0.005)); g.gain.setValueAtTime(gain, t + dur * (o.hold ?? 0)); g.gain.exponentialRampToValueAtTime(0.0002, t + dur); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp ?? 6000; s.connect(f); f.connect(g); g.connect(this.dry); g.connect(this.g(o.wet ?? 0.3, this.send)); s.start(t); s.stop(t + dur + 0.05); }
  step(p, sp, steel, own) { const b = steel ? this.grate : this.conc, v = (0.1 + sp * 0.075) * (own ? 1 : 0.8); this.play(b[(R() * b.length) | 0], v * (steel ? 0.8 : 1.25), p, { rate: 0.86 + R() * 0.26, wet: steel ? 0.5 : 0.3 }); if (own) this.nz(1500 + R() * 900, 900, 0.8, 0.09, 0.018 + sp * 0.006, { wet: 0.1 }); }
  // respirator: hiss in through the canisters, flutter of the exhale valve
  breath(inhale, e) { if (inhale) this.nz(620 + e * 500, 1500 + e * 700, 1.1, 0.75 - e * 0.3, 0.030 + e * 0.05, { a: 0.18, wet: 0.05 }); else { this.nz(900, 420, 0.9, 0.85 - e * 0.35, 0.026 + e * 0.045, { a: 0.05, wet: 0.05 }); this.nz(240, 170, 5, 0.2, 0.05 + e * 0.06, { a: 0.004, wet: 0.05 }); } }
  gun(p) { const d = Math.hypot(p.x - this.L.x, p.z - this.L.z); this.nz(5200, 700, 0.4, 0.16, 1.1, { a: 0.0008, wet: 0.2, type: 'lowpass' }); this.nz(2600, 160, 0.4, 0.5, 0.9, { a: 0.001, wet: 1.6, type: 'lowpass', delay: Math.min(0.09, d / 343) }); this.osc('sine', 128, 34, 0.32, 0.9, { a: 0.001, wet: 1.2 }); this.nz(7000, 2500, 3, 0.05, 0.5, { a: 0.0005 }); }
  hit(k = 1) { this.osc('sine', 120, 42, 0.2, 0.75 * k, { a: 0.002, wet: 0.25 }); this.nz(900, 200, 0.7, 0.12, 0.42 * k, { wet: 0.2, type: 'lowpass' }); }
  klaxon(n = 1) { for (let i = 0; i < n; i++) for (const [f, d] of [[392, 0], [311, 0.42]]) this.osc('sawtooth', f, f * 0.995, 0.4, 0.075, { a: 0.02, hold: 0.86, delay: i * 0.95 + d, wet: 1.6, lp: 1900 }); }
  chime() { for (const [f, d] of [[659, 0], [523, 0.32], [392, 0.64]]) this.osc('triangle', f, f, 1.1, 0.07, { delay: d, wet: 1.6, lp: 2400 }); }
  // tannoy: syllables you cannot make out, the way a rock hall gives them back
  pa(sec) { let t = 1.15; while (t < sec) { const L = 0.09 + R() * 0.13, f = 125 + R() * 40; this.osc('sawtooth', f * (1 + R() * 0.2), f, L, 0.05, { delay: t, a: 0.015, hold: 0.6, wet: 1.5, lp: 700 + R() * 1500 }); if (R() < 0.35) this.nz(2300, 1700, 1.5, 0.06, 0.028, { delay: t, wet: 1.2 }); t += L + (R() < 0.16 ? 0.28 : 0.03); } }
  squelch() { this.nz(2400, 1800, 1.6, 0.14, 0.12, { wet: 0.1 }); this.osc('square', 1240, 1240, 0.05, 0.022, { delay: 0.13, wet: 0.05 }); }
  door() { this.play(this.clank[0], 0.8, null, { rate: 0.6, wet: 0.7 }); this.nz(150, 90, 0.8, 5.2, 0.5, { brown: true, a: 0.5, wet: 0.4 }); for (let i = 0; i < 4; i++) this.osc('sawtooth', 210 + R() * 160, 170 + R() * 90, 0.7 + R() * 0.7, 0.018, { delay: 0.5 + i * 1.1 + R() * 0.4, a: 0.25, lp: 1300, wet: 0.9 }); this.play(this.clank[1], 1, null, { rate: 0.5, delay: 5.1, wet: 0.9 }); }
  sting(k = 1) { this.osc('sine', 58, 27, 2.6, 0.7 * k, { a: 0.005, wet: 0.7 }); this.nz(400, 80, 0.5, 1.6, 0.3 * k, { brown: true, wet: 0.8 }); }
  // continuous state each frame
  update(dt, s) {
    const c = this.c; this.L = s.L; const open = s.open, hall = s.hall; if (Math.abs(open - (this.o0 ?? -1)) > 0.004 || Math.abs(hall - (this.h0 ?? -1)) > 0.004 || Math.abs(s.rage - (this.r0 ?? -1)) > 0.01) { this.o0 = open; this.h0 = hall; this.r0 = s.rage; const e = Math.max(open * 0.8, hall); this.to(this.bedF.frequency, 170 + e * e * 3600 + s.rage * 3500, 0.25); this.to(this.bedG.gain, 0.20 + e * 0.42 + s.rage * 0.5, 0.3); this.to(this.bedHi.gain, e * 0.05 + s.rage * 0.32, 0.3); this.to(this.hallIn.gain, 0.05 + e * 0.6, 0.3); this.to(this.roomIn.gain, 0.42 * (1 - hall), 0.3); this.to(this.airG.gain, 0.35 + hall * 0.35, 0.5); this.to(this.hum.gain, 0.022 * (1 - hall * 0.75), 0.5); }
    this.clothG.gain.setTargetAtTime(Math.min(0.03, s.speed * 0.0055 + s.wrestle * 0.02), c.currentTime, 0.06); this.engG.gain.setTargetAtTime(hall * 0.34, c.currentTime, 0.4); this.craneG.gain.setTargetAtTime(s.crane * 0.10, c.currentTime, 0.25); this.craneO.frequency.setTargetAtTime(62 + s.crane * 26, c.currentTime, 0.4); this.droneG.gain.setTargetAtTime(s.drone * 0.36, c.currentTime, 1.6); this.droneF.frequency.setTargetAtTime(90 + s.drone * 240, c.currentTime, 2);
    this.breathT -= dt; if (this.breathT <= 0) { this.inh = !this.inh; this.breath(this.inh, s.effort); this.breathT = (this.inh ? 1.45 : 1.9) * (1 - s.effort * 0.62); }
    this.nextMoan -= dt * (hall * 1 + s.rage * 5); if (this.nextMoan <= 0) { this.nextMoan = 0.35 + R() * 1.1; const a = R() * TAU, d = 9 + R() * 14; this.play(this.moans[(R() * this.moans.length) | 0], 0.55 + s.rage * 0.4, { x: this.L.x + Math.cos(a) * d * 0.6, y: this.L.y - 9, z: this.L.z + Math.sin(a) * d }, { rate: 0.8 + R() * 0.5, ref: 5, wet: 0.6 }); }
  }
}
