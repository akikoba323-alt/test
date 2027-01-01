// The sound of the place. Samples come from sound/make.js, every one of them at -20 LUFS, so the level given to
// put() is the loudness it has one metre away. sound/around.js watches the game and decides who is heard.
//
//   bed    the crowd, the air, the machines          steps back first
//   foley  himself: boots, suit, breath              steps back for the big ones
//   world  everything that has a place               steps back for the big ones
//   big    shots, the tear, the blow                 never steps back
//   inner  through the door his ear is on            heard instead of the world; his own breath stays as near as it was
import { Bank } from './sound/bank.js';

const dB = (x) => 10 ** (x / 20), lin = (g) => 20 * Math.log10(Math.max(1e-4, g)), U = (a, b) => a + (b - a) * Math.random(), clamp = (a, b, x) => Math.max(a, Math.min(b, x));
// older calls hand over one of these instead of a name
const token = (n, i) => ({ n, i });
// samples are at -20; the room and the limiter's own gain give three and a half back
const REF = 19, VOICES = 34, EARS = 6;
// how loud each room answers
const ROOMS = { office: 0.64, drift: 0.88, crawlway: 0.62, planthall: 0.80, clinic: 0.74 };

export class Sfx {
  // once: there will never be a second engine on this bank, so what has been handed to the browser need not be kept here as well
  constructor(ctx, bank, once = false) {
    this.once = once;
    const c = this.c = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }), g = this.g = (v, to) => { const x = c.createGain(); x.gain.value = v; if (to) x.connect(to); return x; }, flt = this.flt = (t, f, q = 0) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
    this.bank = bank || new Bank(); this.S = {}; this.last = {}; this.live = []; this.loops = {}; this.L = { x: 0, y: 1.6, z: 0, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, bx: 0, by: 0, bz: 1 }; this.walls = null; this.ear = 0; this.wantRun = false; this.pr = { db: 0, until: 0 };
    // the end of the line: volume, a limiter that is hardly ever reached, a soft stop under full scale, and a fader for pauses
    this.fade = g(1, c.destination); const clip = c.createWaveShaper(); clip.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 1.5, a = Math.abs(x); return Math.sign(x) * (a < 0.72 ? a : 0.72 + 0.16 * Math.tanh((a - 0.72) / 0.16)); }); clip.connect(this.fade); const lim = this.lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12; lim.connect(g(1 / 1.5, clip)); this.vol = g(1, lim); this.sum = g(dB(-1.5), this.vol);
    // after a shot the ears close: everything but the next shot goes through here
    // calm or not: on an ordinary day the small things are nearer and the big ones smaller, and nobody notices it change
    this.lift = g(1, this.sum); this.top = g(1, this.sum); this.ears = flt('lowpass', 20000); this.ears.connect(this.lift); this.muf = flt('lowpass', 20000); this.mufG = g(1, this.ears); this.muf.connect(this.mufG);
    // five rooms, scaled so that what is sent is what comes back. Only the ones he stands in, or between, are at work
    this.room = {}; this.into = {}; this.wire = {}; for (const n in ROOMS) { const v = this.room[n] = c.createConvolver(); v.normalize = false; v.connect(this.muf); this.into[n] = g(0, v); }
    this.wetIn = g(1);
    // the big ones stand four decibels clear of everybody else
    const pair = (dry, wet, v = 1) => ({ dry: g(v, dry), wet: g(v, wet) }), low = dB(-4); this.step1 = pair(this.muf, this.wetIn); this.step2 = pair(this.muf, this.wetIn); this.step3 = pair(this.ears, this.wetIn); this.bus = { bed: pair(this.step1.dry, this.step1.wet, low), foley: pair(this.step3.dry, this.step3.wet, low), world: pair(this.step2.dry, this.step2.wet, low), big: pair(this.top, this.wetIn), inner: pair(this.ears, this.wetIn) };
    this.grate = Array.from({ length: 6 }, () => token('lattice')); this.conc = Array.from({ length: 5 }, () => token('salt')); this.clank = [token('slam'), token('slam'), token('bolt'), token('slam')]; this.moans = Array.from({ length: 9 }, (_, i) => i === 3 ? token('song', 0) : i === 5 ? token('song', 1) : token('groan')); this.growl = [0, 1, 2].map(() => token('snarl')); this.rip = token('bite');
    // the first of these loads the browser's table of ears; better now than under the first footstep overhead
    try { const p = c.createPanner(); p.panningModel = 'HRTF'; p.connect(this.sum); } catch { /* stereo then */ }
    c.onstatechange = () => { if (this.wantRun && c.state !== 'running') this.onlost?.(); };
  }

  // ---- samples
  have(n, i) { const b = this.S[n] ||= []; if (b[i]) return b[i]; const d = this.bank.got[n]?.[i]; if (!d) return null; const a = this.c.createBuffer(d.ch.length, d.ch[0].length, d.rate); d.ch.forEach((o, k) => a.getChannelData(k).set(o)); if (this.once) this.bank.got[n][i] = { rate: d.rate, ch: [] }; return b[i] = a; }
  // any of them but the one before
  one(n) { const k = this.bank.got[n]?.length || 0; if (!k) return null; let i = (Math.random() * k) | 0; if (k > 1 && i === this.last[n]) i = (i + 1 + ((Math.random() * (k - 1)) | 0)) % k; this.last[n] = i; return this.have(n, i) || this.have(n, 0); }
  async build(tick, all = true) { this.bank.hurry = true; while (this.bank.share(all) < 1) { await tick?.(this.bank.share(all)); await new Promise((r) => setTimeout(r, 50)); } this.bank.hurry = false; for (const n in ROOMS) this.rooms(n); }
  rooms(n) { const v = this.room[n], d = this.bank.got[n][0]; if (v.buffer || !d?.ch.length) return; const sr = this.c.sampleRate, k = d.rate / sr, N = Math.floor(d.ch[0].length / k) - 1, b = this.c.createBuffer(2, N, sr); d.ch.forEach((o, q) => { const x = b.getChannelData(q); if (k === 1) x.set(o.subarray(0, N)); else for (let i = 0; i < N; i++) { const p = i * k, j = p | 0; x[i] = (o[j] + (o[j + 1] - o[j]) * (p - j)) * k; } }); v.buffer = b; }

  // ---- running, and not running
  // never longer than most of a second: a browser that does not answer must not hold the game up
  resume() { this.wantRun = true; const t = this.c.currentTime; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only some have it */ } clearTimeout(this.off); this.fade.gain.cancelScheduledValues(t); this.fade.gain.setTargetAtTime(1, t, 0.03); return Promise.race([Promise.resolve(this.c.resume()).catch(() => {}), new Promise((r) => setTimeout(r, 800))]); }
  // any touch or key while the game runs: ask again
  wake() { if (this.wantRun && this.c.state !== 'running') this.c.resume()?.catch?.(() => {}); }
  pause(sec = 0.05) { if (!this.wantRun) return; this.wantRun = false; const t = this.c.currentTime; this.fade.gain.cancelScheduledValues(t); this.fade.gain.setTargetAtTime(0, t, sec / 4); clearTimeout(this.off); this.off = setTimeout(() => { if (!this.wantRun) this.c.suspend()?.catch?.(() => {}); }, sec * 1000 + 30); }
  // 0..1 from the menu; 0.7 is the level everything is mixed at
  volume(v) { this.vol.gain.setTargetAtTime((v / 0.7) ** 2, this.c.currentTime, 0.03); }
  start() { this.on = true; }

  // ---- one sound, in its place
  // the direct sound falls with distance, the room hardly does: that, and not loudness, is what far away sounds like
  put(n, lvl, p, o = {}) {
    const b = typeof n === 'string' ? (o.i !== undefined ? this.have(n, o.i) : this.one(n)) : n; if (!b || !this.on) return null;
    const c = this.c, L = this.L, now = c.currentTime, t = now + (o.delay ?? 0), name = o.to || 'world', inner = name === 'inner'; let d = 1, x = 0, y = 0, z = -1, cut = o.lp ?? 20000, loss = 0;
    if (p) { const X = p.x - L.x, Y = (p.y ?? 1.2) - L.y, Z = p.z - L.z; d = Math.max(0.5, Math.hypot(X, Y, Z)); x = (X * L.rx + Y * L.ry + Z * L.rz) / d; y = (X * L.ux + Y * L.uy + Z * L.uz) / d; z = (X * L.bx + Y * L.by + Z * L.bz) / d; if (this.walls && !inner) { const w = this.walls(p, L); loss = w.db; cut = Math.min(cut, w.lp); } if (d > 4) cut = Math.min(cut, 16000 * (4 / d) ** 0.6); }
    if (o.door) { loss += 15; cut = Math.min(cut, 620); }
    const v = lvl + (o.vary === 0 ? 0 : U(-1, 1) * (o.vary ?? 2.5)), dry = v - loss - 18 * Math.log10(d), wet = v + (o.wet ?? -4) - loss * 0.55 - 7.6 * Math.log10(d), loud = Math.max(dry, wet); if (!(loud >= -66)) return null;      // too faint, or a place that is not a place
    this.purge(now); if (this.live.length >= VOICES) { let q = null; for (const e of this.live) if (!q || e.loud < q.loud) q = e; if (q.loud > loud) return null; this.drop(q, now); }
    const s = c.createBufferSource(), end = []; s.buffer = b; const rate = s.playbackRate.value = o.rate ?? U(0.94, 1.06); let e = s; const link = (q) => { e.connect(q); e = q; };
    if (cut < 15000) link(flt2(this, cut)); if (loss > 9) link(flt2(this, cut)); if (!o.plain) { const q = this.flt('peaking', U(500, 3000), 0.8); q.gain.value = U(-3, 3); link(q); }
    // the browser's table of ears is a little loud and a little dull: both are put right before it
    const B = this.bus[name], ears = p && !inner && o.ear3d !== false && (o.ear3d || d < 9) && !!c.createPanner && this.live.filter((q) => q.h).length < EARS; if (ears) { const q = this.flt('highshelf', 1900); q.gain.value = 4.5; link(q); } const G = this.g(dB(dry + REF - (ears ? 2.2 : 0))); e.connect(G); let P = null;
    if (ears) { P = c.createPanner(); P.panningModel = 'HRTF'; P.distanceModel = 'linear'; P.rolloffFactor = 0; const k = P.positionX ? null : P.setPosition(x, y, z); if (k === null) { P.positionX.value = x; P.positionY.value = y; P.positionZ.value = z; } }
    else if (c.createStereoPanner) { P = c.createStereoPanner(); P.pan.value = p ? clamp(-0.9, 0.9, x * Math.min(1, d / 1.5)) : o.pan ?? 0; }
    if (P) { G.connect(P); P.connect(B.dry); end.push(P); } else { G.connect(B.dry); end.push(G); }
    if (wet > -70) { const W = this.g(dB(wet + REF)); e.connect(W); W.connect(B.wet); end.push(W); s.W = W; }
    s.start(t, o.off ?? 0); const E = { s, G, end, loud, h: P?.panningModel === 'HRTF', until: t + (b.duration - (o.off ?? 0)) / rate + 0.1 }; this.live.push(E); return E;
  }
  purge(now) { for (const e of this.live) if (e.cut && now > e.cut) { e.cut = 0; this.drop(e, now, 0.012); } if (!this.live.length || now < (this.swept ?? 0)) return; this.swept = now + 0.1; this.live = this.live.filter((e) => { if (e.until > now) return true; for (const q of e.end) q.disconnect(); return false; }); }
  drop(e, now, tau = 0.006) { e.G.gain.setTargetAtTime(0, now, tau); e.s.W?.gain.setTargetAtTime(0, now, tau); try { e.s.stop(now + tau * 7); } catch { /* not started yet */ } e.until = now + tau * 7; e.loud = -99; }
  // something that goes on and on. set(level, place) each frame; it costs nothing while nothing changes, and while it is silent it is not there
  // id: a second one of the same kind somewhere else. o.loss: what stands between, where walls() cannot know it; o.deep: how much of that the
  // room loses too (all of it, when the sound comes from another room). o.f: where its filter sits
  hum(n, { to = 'bed', rate = 1, lp, bp, q = 0.7, wet = -4, wide = false, id = '' } = {}) {
    const key = n + id + to + (lp || bp || '') + rate; if (this.loops[key]) return this.loops[key]; const c = this.c, B = this.bus[to]; let N = null, off = 0;
    const make = () => { const b = this.have(n, 0); if (!b || !this.on) return null; const s = c.createBufferSource(), G = this.g(0), W = this.g(0), P = wide || !c.createStereoPanner ? null : c.createStereoPanner(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; let e = s, F = null; if (lp || bp) { F = this.flt(lp ? 'lowpass' : 'bandpass', lp || bp, lp ? 0 : q); e.connect(F); e = F; } e.connect(G); e.connect(W); if (P) { G.connect(P); P.connect(B.dry); } else G.connect(B.dry); W.connect(B.wet); s.start(c.currentTime, Math.random() * b.duration); return { s, G, W, P, F, v: { g: 0, w: 0, p: 9, f: lp || bp || 0, r: rate } }; };
    const to1 = (a, v, tau, k, tol, now) => { const o = N.v[k]; if (Math.abs(v - o) <= tol * Math.max(Math.abs(v), Math.abs(o)) || (v < 2e-5 && o < 2e-5 && k !== 'p')) return; N.v[k] = v; if (now) a.value = v; else a.setTargetAtTime(v, c.currentTime, tau); };
    return this.loops[key] = { set: (lvl, p, o = {}) => {
      const t = c.currentTime, on = lvl > -75; let first = false; if (!N) { if (!on || !(N = make())) return; first = true; } if (on) off = 0; else { off ||= t; if (t - off > 3) { N.s.stop(); (N.P || N.G).disconnect(); N.W.disconnect(); N = null; off = 0; return; } }
      const L = this.L; let d = 1, x = 0, loss = 0; if (p) { const X = p.x - L.x, Y = (p.y ?? 1.2) - L.y, Z = p.z - L.z; d = Math.max(0.6, Math.hypot(X, Y, Z)); x = (X * L.rx + Y * L.ry + Z * L.rz) / d * Math.min(1, d / 1.5); loss = o.loss ?? this.walls?.(p, L).db ?? 0; if (!(d > 0)) return; } const tau = o.tau ?? 0.15;
      to1(N.G.gain, on ? dB(lvl + REF - loss - 18 * Math.log10(d)) : 0, tau, 'g', 0.02); to1(N.W.gain, on ? dB(lvl + REF + wet - loss * (o.deep ?? 0.55) - 7.6 * Math.log10(d)) : 0, tau, 'w', 0.02); if (N.P) to1(N.P.pan, clamp(-0.9, 0.9, x), 0.08, 'p', 0.03, first); if (o.f && N.F) to1(N.F.frequency, o.f, tau, 'f', 0.01, first); if (o.rate) to1(N.s.playbackRate, o.rate, tau, 'r', 0.005, first);
    } };
  }
  // the rest of the world steps back: how far, how long, how slowly it returns. A smaller reason never undoes a bigger one
  press(db, hold, rel, all) { const t = this.c.currentTime; if (t < this.pr.until && db > this.pr.db + 1) return; this.pr = { db, until: t + hold }; for (const q of all ? [this.step1, this.step2, this.step3] : [this.step1]) for (const n of [q.dry, q.wet]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(dB(db), t, 0.008); n.gain.setTargetAtTime(1, t + hold, rel); } }
  // noise shaped by hand, kept for odd jobs
  nz(f0, f1, q, dur, gain, o = {}) { const b = this.have('pink', 0); if (!b || !this.on) return; const c = this.c, t = c.currentTime + (o.delay ?? 0), s = c.createBufferSource(), f = this.flt('bandpass', f0, q), g = this.g(0), B = this.bus.world; s.buffer = b; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * 0.4, t + (o.a ?? 0.005)); g.gain.setTargetAtTime(0, t + (o.a ?? 0.005), dur / 5); s.connect(f); f.connect(g); g.connect(B.dry); s.start(t, Math.random() * 3, dur + 0.1); this.live.push({ s, G: g, end: [g], loud: -40, until: t + dur + 0.2 }); }
  // a sound another part of the game has made for itself: brought to the same loudness as the rest, without a step at either end
  buf(f, sec) { const c = this.c, n = Math.floor(sec * c.sampleRate), d = f(n), b = c.createBuffer(1, n, c.sampleRate), k = dB(-20 - this.bank.M.weigh([d])), e = Math.min(240, n >> 2); for (let i = 0; i < e; i++) { d[i] *= i / e; d[n - 1 - i] *= i / e; } for (let i = 0; i < n; i++) d[i] *= k; b.getChannelData(0).set(d); return b; }
  play(k, gain, p, o = {}) { const n = k?.n, l = lin(gain); if (!n) return k?.duration ? this.put(k, -20 + l, p, { delay: o.delay, rate: o.rate, wet: -4 }) : null; if (n === 'song') return this.sing(k.i, l, p, o); if (n === 'snarl') return this.snarl(l, p); if (n === 'bite') return this.die(); if (n === 'slam') return this.put('slam', -21 + l, p, { rate: clamp(0.72, 1.06, (o.rate ?? 0.6) * 1.4), delay: o.delay, wet: -2, vary: 1 }); if (n === 'bolt') return this.put('bolt', -24 + l, p, { wet: -3, delay: o.delay }); if (n === 'lattice') return this.put('lattice', -31 + l, p, { wet: -2, delay: o.delay, rate: U(0.7, 1) }); return this.put(n, -28 + l, p, { delay: o.delay, rate: o.rate ? clamp(0.78, 1.2, o.rate * 1.3) : undefined }); }

  // ---- feet
  // wood: true, or the name of another floor: 'earth', 'lino'
  // how: 'dead' drags them, 'boot' belongs to somebody in armour, 'shoe' to somebody from the office
  step(p, sp, steel, own, wood, how) {
    const run = sp > 2.3, kind = typeof wood === 'string' ? wood : wood ? 'wood' : steel ? 'steel' : run ? 'saltRun' : 'salt', soft = sp < 1.05 ? 9 : 0, l = (own ? -34 : how === 'shoe' ? -33 : how === 'boot' ? -28 : -30) + clamp(-3, 7, (sp - 1.55) * 4.2) - soft, o = { to: own ? 'foley' : 'world', wet: own ? -5 : -2 };
    if (how === 'dead') { if (wood) { this.put(kind, l - 1, p, { ...o, rate: U(0.78, 0.88) }); this.put('scuff', l, p, { ...o, delay: 0.06, rate: U(0.95, 1.15) }); return; } this.put('drag', l + 3, p, { ...o, rate: U(0.85, 1.05) }); if (run) this.put('saltRun', l - 2, p, { ...o, rate: U(0.82, 0.95) }); return; }
    this.put(kind, l - (kind === 'lino' ? 3.5 : kind === 'earth' ? 1.5 : 0), p, { ...o, rate: how === 'boot' ? U(0.82, 0.92) : how === 'shoe' ? U(1.02, 1.14) : undefined }); if (how === 'boot') this.put('gear', l - 7, p, { ...o, delay: U(0.02, 0.08) });
  }
  swish(p, sp, own, suit) { this.put(suit ? 'suit' : 'cloth', (own ? -45 : -42) + clamp(-3, 9, (sp - 1.5) * 5) - (suit ? 0 : 5), p, { to: own ? 'foley' : 'world', wet: -12, rate: U(0.9, 1.15) + (sp > 2.3 ? 0.15 : 0) }); }
  // ---- lungs. e: 0 resting .. 1 finished. Inside the mask there is no room around it
  breath(inhale, e, mask = true, p = null, rate = 1) { const k = e < 0.3 ? 0 : e < 0.66 ? 1 : 2, l = p ? -43 + e * 13 : -41 + e * 15; if (mask) return this.put((inhale ? 'in' : 'out') + k, l - (inhale ? 0 : 1), p, { to: p ? 'world' : 'foley', wet: p ? -6 : -24, vary: 1.5, rate: rate * U(0.95, 1.05) }); return this.put(e > 0.45 ? (inhale ? 'mouth' : 'mouthOut') : inhale ? 'nin' : 'nout', l - 9, p, { to: p ? 'world' : 'foley', wet: -14, vary: 1.5, rate: rate * U(0.95, 1.05) }); }
  gasp(mask = true) { return mask ? this.put('gasp', -24, null, { to: 'foley', wet: -18, vary: 0 }) : this.put('mouth', -32, null, { to: 'foley', wet: -12, rate: 1.5 }); }

  // ---- guns. The blast is short; the tunnel makes the rest of it, and then the ears close
  deafen(to, hold) { const t = this.c.currentTime, f = this.ears.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(to, t + 0.05, 0.05); f.setTargetAtTime(3200, t + hold, 0.9); f.setTargetAtTime(20000, t + hold + 1.9, 0.9); }
  gun(p) {
    const t = this.c.currentTime, more = t - (this.shot ?? -9) < 0.45; this.shot = t; this.press(-26, more ? 0.4 : 0.75, 1.1, true); this.put('round', more ? -18 : -15, p, { to: 'big', vary: more ? 1.2 : 0.5, wet: more ? 11 : 15, plain: true, ear3d: false, rate: more ? U(0.96, 1.05) : undefined }); if (!more) { this.deafen(850, 0.9); this.ring5k(0.9); }
    // emptied in one go: most of it goes into the rock
    if (more && Math.random() < 0.7) this.put('spall', -22, { x: p.x + U(-1.5, 0.5), y: U(0.6, 2), z: p.z - U(0.8, 2.4) }, { to: 'big', delay: 0.01, wet: -3 }); if (!more || Math.random() < 0.5) this.put('brass', -36, p, { delay: U(0.38, 0.55), to: 'big', wet: -3 });
  }
  ring5k(k) { const c = this.c, t = c.currentTime; if (t < (this.rung ?? 0) || !this.on) return; this.rung = t + 3; for (const [f, a] of [[5150, 0.006], [5193, 0.004]]) { const o = c.createOscillator(), g = this.g(0, this.sum); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * k, t + 0.25); g.gain.setTargetAtTime(0, t + 0.3, 1.9); o.connect(g); o.start(t); o.stop(t + 11); this.live.push({ s: o, G: g, end: [g], loud: 0, until: t + 11.2 }); } }
  // what it hits, as well as what it says
  heavy(p) { const big = this.tripod; this.press(-24, 0.30, 0.8, true); this.put(big ? 'roundBig' : 'round', big ? -12 : -15, p, { to: 'big', vary: 1, wet: big ? 3 : 5, plain: true, ear3d: false, rate: U(0.95, 1.05) }); const q = { x: p.x + U(-1.4, 1.4), y: U(0.5, 2.2), z: p.z + (big ? (this.L.z > p.z ? 1 : -1) * U(2.5, 6) : U(-2.4, -1)) }; this.put('spall', -21, q, { to: 'big', delay: 0.012, wet: -3 }); if (Math.random() < 0.55) this.put('brass', -39, p, { to: 'big', delay: U(0.3, 0.6), wet: -3 }); if (big && (this.belt = (this.belt || 0) + 1) % 6 === 1) this.deafen(2600, 0.5); }

  // ---- bodies
  hit(k = 1) { const l = lin(k); this.put('lid', -20 + l, null, { rate: 0.72, wet: -6, vary: 1 }); this.put('drag', -25 + l, null, { rate: 0.9, wet: -6 }); this.put('cloth', -27 + l, null, { rate: 1.1, wet: -8 }); }
  body(p) { this.press(-10, 0.3, 0.5); this.put('bangS', -17, p, { rate: 0.66, wet: -3, vary: 1 }); this.put('drag', -20, p, { rate: 0.8 }); this.put('crumbs', -30, p, { delay: 0.08 }); this.put('cloth', -25, p, { delay: 0.03, rate: 0.85 }); }
  snarl(l = 0, p) { this.press(-9, 0.5, 0.5); return this.put('snarl', -17 + l, p, { wet: -8, vary: 2, rate: U(0.88, 1.12) }); }
  sing(i, l, p, o) { return this.put('song', -27 + l, p, { i, rate: 1, wet: -6, vary: 0, plain: true, to: this.ear > 0.3 ? 'inner' : 'world', lp: this.ear > 0.3 ? 900 : undefined, door: this.ear <= 0.3, delay: o?.delay }); }
  // teeth, cloth, half a breath; and then the sound is taken away with the picture
  die() { this.put('bite', -12, null, { to: 'big', wet: -14, vary: 0, rate: 1 }); this.press(-60, 2.6, 0.5, true); }

  // ---- doors
  // which door it is, and when its leaf stops, only the scene knows: around.js answers in the same frame
  door() { this.doorAsk = this.c.currentTime; }
  // n blows from inside (k about 1: one of them, with one hand; 3: all of them at once)
  knock(p, n = 3, k = 1, gap = 0.42) { const hard = k > 1.35, deep = (p.y ?? 0) > -5 ? 0 : Math.abs(p.y - this.L.y) > 5 ? 20 : 3, mine = p.z < 0 && p.z > -40 && deep < 9, inner = this.ear > 0.3 && !hard; let t = 0; if (k > 1.8) this.press(-18, 0.55, 0.8, true); else if (deep > 9) this.press(-7, 0.5, 0.7, true); for (let i = 0; i < n; i++) { this.put(mine ? 'rap' : hard || deep ? 'bangH' : 'bangS', (mine ? -27 : inner ? -25 : -22) + deep + lin(k) * 1.25, p, { delay: t, wet: inner ? -12 : -1, rate: U(0.9, 1.1), to: inner ? 'inner' : k > 2.5 ? 'big' : 'world', lp: inner ? 2600 : undefined, vary: 2, ear3d: !inner }); if (hard && Math.random() < 0.5) this.put('crumbs', -40, p, { delay: t + 0.08 }); t += gap * U(0.55, 1.5); } }
  gate(p) { const t0 = this.gated; this.gated = this.c.currentTime; if (t0 !== undefined && this.gated - t0 < 0.3) return; for (let i = 1; i < 15; i++) this.put('lattice', -33 - i * 0.35, p, { delay: -Math.log(1 - i / 15.2) / 3.2 * U(0.94, 1.06), rate: U(0.8, 1.25) - i * 0.01 }); this.put('bolt', -28, p, { wet: -3 }); this.put('bangS', -30, p, { delay: 0.86, rate: 1.15, wet: -2 }); }
  // p: it goes without him; k: how hard it starts
  cage(on, p = null, k = 1) { const l = lin(k); if (on) { this.put('relay', -33 + l, p, {}); this.put('slam', -26 + l, p, { rate: 0.92, wet: -3, delay: 0.12 }); } else this.put('bolt', -29 + l, p, { wet: -3 }); }
  // one more length of the shaft gone by. Where there is somebody to hear, it goes by without a sound
  rail(y) { if (y > 24.5 && y < 32) return; this.put('lattice', -45, null, { rate: U(0.62, 0.82), wet: 3, lp: 3400 }); }
  hinge(p) { this.put('squeak', -36, p, {}); this.put('relay', -35, p, {}); }
  click(p, k = 1) { this.put('relay', -33 + lin(k), p, { wet: -10 }); }
  ratchet(p) { this.put('jack', -28, p, {}); this.put('jack', -33, p, { delay: U(0.5, 0.9), rate: 1.1 }); }

  // ---- the duct
  // on hands and knees, never in step: now and then it stops, and listens
  drag(p, k = 1) { if (k > 1.25 && (this.knee = (this.knee || 0) + 1) % 6 === 4) return; const L = this.L, q = p || { x: L.x + L.bx * -0.6 + 0.3, y: L.y + 1.5, z: L.z - L.bz * 0.6 }; this.put('crawl', -24 + lin(k) * 1.15, q, { wet: -5, rate: U(0.86, 1.1), ear3d: true, vary: 2, delay: k > 1.25 ? U(0, 0.24) : 0 }); }
  tearing(p) { this.press(-30, 0.9, 0.9, true); this.put('tear', -8, p, { to: 'big', wet: -1, vary: 0, rate: 1, plain: true }); this.torn = this.c.currentTime; }

  // ---- the ground, and what stands on it
  thud() { this.press(-24, 1.5, 1.6, true); this.put('deep', -15.5, null, { to: 'big', wet: -6, vary: 0, rate: 1, plain: true }); const L = this.L; for (const [x, z, t] of [[-2, -1.5, 0], [1.8, 1, 0.07], [-1, 3, 0.15]]) this.put('answer', -23, { x: L.x + x, y: 1.5, z: L.z + z }, { to: 'big', delay: 0.03 + t, rate: U(0.9, 1.1), wet: -4 }); this.put('crumbs', -36, { x: L.x + 0.6, y: 2.6, z: L.z - 1.4 }, { to: 'big', delay: 1.3 }); this.put('crumbs', -40, { x: L.x - 1, y: 2.6, z: L.z + 0.8 }, { to: 'big', delay: 2.1 }); }
  creak(p, k = 1) { const L = this.L, q = p || { x: L.x + 1.2, y: 2.9, z: L.z + 1.6 }; if (k > 1.6) { this.press(-16, 0.9, 1.1); this.put('giveway', -10, q, { to: 'big', wet: 0, vary: 0, plain: true }); return; } this.put('creak', -31 + lin(k) * 0.9, q, { wet: -3, rate: U(0.85, 1.1), vary: 1.5 }); if (k >= 0.9) this.put('crumbs', -38, q, { delay: U(0.9, 1.6) }); }
  sting(k = 1) { this.put('blow', -14 + lin(k), null, { to: 'big', wet: -9, vary: 0, plain: true }); }
  klaxon(n = 1) { const L = this.L; this.horned = this.c.currentTime + n * 1.1; for (let i = 0; i < n; i++) for (const [z, d] of [[9, 0], [-11, 0.012]]) this.put('horn', -18, { x: L.x + 1.4, y: 2.7, z: L.z + z }, { delay: i * 1.1 + d, wet: 2, rate: 1, vary: 0, plain: true, ear3d: false }); }
  squelch(p, out) { this.put('relay', -42, p, { wet: -12, rate: 1.3 }); const b = this.have('pink', 0); if (b) { const e = this.put(b, out ? -38 : -41, p, { lp: 3000, wet: -12, rate: 1, off: Math.random() * 3, vary: 1 }); if (e) { const t = this.c.currentTime; e.G.gain.setTargetAtTime(0, t + (out ? 0.16 : 0.09), 0.012); e.s.stop(t + 0.4); e.until = t + 0.5; } } }

  // ---- things in hands
  // sec given: a line of writing that long. Without: one stroke
  pen(sec, p) { if (!sec) { this.put('pen', -41, p || null, { wet: -12 }); return; } for (let t = 0; t < sec; t += U(0.09, 0.26) + (Math.random() < 0.15 ? 0.22 : 0)) this.put('pen', -40, p || null, { delay: t, wet: -12, rate: U(0.85, 1.2), vary: 3 }); }
  thing(p, k = 1) { const m = this.what?.(p) || 'shoe', n = m === 'lighter' ? 'glasses' : m === 'tape' ? 'shoe' : m; if (n !== m) { this.put(n, -38 + lin(k), p, { wet: -7, rate: m === 'lighter' ? 0.78 : 1.4 }); return; } this.put(n, (n === 'keys' ? -33 : n === 'glasses' ? -36 : n === 'paper' ? -34 : -32) + lin(k), p, { wet: -7 }); }
  // v metres a second: a box of papers pulled over the boards. It is the only thing that says where the one who pulls it is
  haul(p, v) { const now = this.c.currentTime; if (v < 0.06 || now < (this.hauled ?? 0)) return; const e = this.put('haul', -22 + clamp(-7, 3, 16 * Math.log10(v / 0.5)), p, { wet: -1, rate: U(0.86, 1.1), vary: 2, ear3d: true }); this.hauled = now + (e ? e.s.buffer.duration * U(0.50, 0.72) : 0.3); }
  board(p, k = 1) { this.put('lid', -28 + lin(k), p, { wet: -6 }); this.put('cloth', -40 + lin(k), p, { wet: -10 }); }
  zip() { this.put('zip', -31, null, { wet: -12 }); this.put('suit', -35, null, { wet: -12, delay: 0.2 }); }
  cloth(k = 1) { this.put('cloth', -35 + lin(k), null, { wet: -12 }); }
  tape() { this.put('tape', -27, null, { wet: -12, vary: 1, rate: U(0.97, 1.03) }); }

  // one turn of tape coming away; a tube of glass back into its rack; something steel laid in a dish; paper under a hand
  peel(p, k = 1) { return this.put('peel', -34 + lin(k), p || null, { wet: p ? -4 : -10, vary: 1.5, rate: U(0.92, 1.06) }); }
  vial(p, k = 1) { this.put('vial', -33 + lin(k), p || null, { wet: p ? -3 : -10, vary: 1.5 }); }
  tray(p, k = 1) { this.put('tray', -32 + lin(k), p || null, { wet: p ? -2 : -9, vary: 2 }); }
  paper(k = 1, p) { this.put('crinkle', -36 + lin(k), p || null, { wet: p ? -4 : -12, vary: 2 }); }
  carton(p, k = 1) { this.put('carton', -30 + lin(k), p, { wet: -5 }); }
  // a lamp on a jointed arm, pulled down: springs, and a joint that wants oil
  arm(p) { this.put('squeak', -37, p, { rate: 1.35, wet: -3 }); this.put('chain', -43, p, { rate: 0.7, wet: -3 }); for (const [t, l, r] of [[0.45, -41, 1.5], [1.0, -39, 1.25]]) this.put('squeak', l, p, { delay: t, rate: r, wet: -3 }); this.put('relay', -40, p, { delay: 1.5, rate: 1.2 }); }
  // a door of planks, and the same door going home
  plank(p, open = true, k = 1) { this.put(open ? 'plank' : 'shut', (open ? -28 : -27) + lin(k), p, { wet: -3, vary: 1, rate: U(0.94, 1.05) }); }

  // ---- the gates in the pipes
  // something in the pipe that is not iron, and the plate going through it all the same
  jam(p) { this.press(-5, 0.4, 0.5); this.put('jam', -17, p, { wet: -3, vary: 0, rate: 1 }); }
  // it is still in there, an arm's length away, behind a sheet of steel
  inside(p) { this.put('crawl', -22, p, { lp: 1900, wet: -1, rate: 0.88 }); this.put('snarl', -21, p, { lp: 1000, wet: 0, rate: 0.82, delay: 0.28, vary: 1, ear3d: false }); this.put('rattleF', -40, p, { lp: 2600, wet: -2 }).cut = this.c.currentTime + 0.5; }
  squash(p) { const t = this.c.currentTime; this.press(-12, 1.2, 0.9); this.put('crush', -14.5, p, { to: 'big', wet: -4, vary: 0, rate: 1 }); const e = this.put('snarl', -19, { x: p.x + 0.2, y: p.y + 0.4, z: p.z }, { rate: 1.12, lp: 1100, wet: -2, vary: 0, ear3d: false }); if (e) e.cut = t + 1.06; this.squashed = t; }
  // what the wind has been carrying: several of them, a long way down the pipe that opens at p
  inPipe(p, n = 6) { for (let i = 0, t = 0; i < n; i++) { this.put('pipevoice', -37 + i * 0.8, p, { delay: t, wet: 0, vary: 2, rate: U(0.84, 1.1), plain: true, ear3d: i < 3 }); if (i % 2) this.put('pipecrawl', -38, p, { delay: t + U(0.3, 1.1), wet: 0, plain: true }); t += [0.9, 1.3, 0.8, 1.5, 0.5][i % 5] * U(0.85, 1.2); } }

  // ---- telephones
  // a fingernail on the cap of a receiver; the receiver laid on wood; its cord
  nail(p, k = 1) { this.put('nailtap', -33 + lin(k), p, { wet: -4, vary: 1.5, rate: U(0.95, 1.05) }); }
  cradle(p, k = 1) { this.put('cradle', -33 + lin(k), p, { wet: -4, vary: 1 }); }
  cord(p, k = 1) { this.put('cord', -42 + lin(k), p, { wet: -6 }); }
  // one ring of the one in the records room. How it gets here is a matter of doors: walls() knows
  // in the drift it is a small thing in a long pipe of stone: what comes back from the far end comes later, and has lost its edge
  ring(p, k = 1) { const o = { rate: 1, vary: 0.5, wet: 0, plain: true }; if (!(p?.z > 0)) { this.put('bell', -12 + lin(k), p, o); return; } const L = this.L, far = (d, l, lp, t) => this.put('bell', l + lin(k), { x: L.x * 0.5 + p.x * 0.5, y: 1.9, z: p.z + d }, { ...o, lp, delay: t, wet: 6, ear3d: false }); this.rings = [this.put('bell', -12.5 + lin(k), p, { ...o, wet: 0 }), far(9, -22, 2600, 0.052), far(21, -19, 1700, 0.124), far(38, -16, 1100, 0.226)].filter(Boolean); }
  // fingertips on the other receiver, held near an ear
  tap(k = 1, delay = 0) { this.put('earpiece', -34 + lin(k), null, { delay, wet: -24, vary: 1.5, rate: U(0.96, 1.04), pan: 0.2 }); }
  // the open line itself
  line(on) { this.lineOn = on; }
  // for so long, nothing but what was asked for. A short one lets go of what is still ringing as well, and its first half is as near to
  // silence as it gets; a long one only keeps everybody quiet who has no reason to speak
  lull(sec) { this.lulled = sec; if (sec > 3) return; const t = this.c.currentTime, a = this.sum.gain; a.cancelScheduledValues(t); a.setTargetAtTime(dB(-34), t + 0.03, 0.07); a.setTargetAtTime(dB(-1.5), t + sec / 2 - 0.01, 0.004); }

  // ---- down where the air stands still
  // the stud of a holster: undone, done up again; a sleeve pressed on what is wet under it; what is in the box that is said to be empty
  strap(p, open = true) { this.put('stud', open ? -34 : -35, p, { i: ((Math.random() * 3) | 0) + (open ? 0 : 3), wet: -5, vary: 1, rate: U(0.96, 1.04) }); }
  damp(p) { this.put('damp', -33, p, { wet: -9, vary: 1 }); this.put('cloth', -41, p, { wet: -9 }); }
  boxed(p, k = 1) { const soft = k < 0.7; this.put('keybox', -30.5 + lin(k), p, { i: ((Math.random() * 2) | 0) + (soft ? 2 : 0), wet: -6, vary: 0.5, rate: U(0.97, 1.03) }); if (soft) { this.put('carton', -37, p, { wet: -6 }); this.put('cloth', -38, null, { wet: -12, delay: 0.1 }); } }
  boxDown(p) { this.put('lid', -33, p, { wet: -4 }); this.put('carton', -33, p, { wet: -4, delay: 0.05 }); this.put('keybox', -34, p, { i: 1, wet: -5, delay: 0.07 }); }
  // an arm as far out as it will go (k about 1), or only turned over in its sleeve (0.1): cloth, the elbow, and the rest of him against
  // the other side of the steel
  lunge(p, k = 1) { const l = lin(k) * 0.8 - 2.5; this.put('sleeveout', -26 + l, p, { wet: -5, vary: 1.5 }); if (k < 0.3) return; this.put('joint', -32 + l, p, { delay: U(0.12, 0.26), wet: -6 }); const q = { x: p.x + 0.55, y: p.y, z: p.z }, a = Math.random(); if (a < 0.6) this.put(a < 0.2 ? 'snarl' : 'groan', -26 + l, q, { lp: 2400, wet: -4, rate: U(0.8, 1.05), delay: 0.05 }); this.put('bangS', -26 + l, q, { lp: 1500, rate: U(0.7, 0.85), wet: -3, delay: U(0.05, 0.12) }); if (k > 0.6) this.put('wrench', -31 + l, q, { rate: U(1, 1.25), delay: 0.06, wet: -3 }); }
  // more of them than the gap has room for
  behind(p) { this.press(-4, 0.5, 0.8); for (const [t, n, l, r, x, y] of [[0, 'groan', -22, 0.74, 0.5, 1.5], [0.35, 'snarl', -24.5, 0.82, 0.7, 1.2], [0.9, 'groan', -24, 0.92, 0.6, 0.9], [1.5, 'rasp', -26, 0.8, 0.5, 1.4]]) this.put(n, l, { x: p.x + x, y, z: p.z + U(-0.2, 0.2) }, { delay: t, rate: r, lp: 2600, wet: -2, vary: 1, ear3d: false }); this.put('bangS', -24, p, { delay: 0.2, rate: 0.75, lp: 1400 }); this.put('scuff', -30, p, { delay: 0.6, lp: 1800 }); }
  // the roll goes from one side of the grille to the other
  through(p) { this.put('rollbar', -32, p, { wet: -5, vary: 1, i: 0, rate: 1 }); this.put('cloth', -40, null, { wet: -12, delay: 0.5 }); }
  // the other one puts his receiver down. Two knocks, and there is no room behind them any more
  hangUp() { this.put('farhang', -29, null, { to: 'foley', wet: -60, pan: 0.32, vary: 0, rate: 1, plain: true }); this.ended = this.c.currentTime + 0.125; this.lull(4.2); }
  // everything stops. Only what goes to 'big' is still let through, until back()
  out(sec = 0.05) { const t = this.c.currentTime; this.silent = true; this.pr = { db: -99, until: Infinity }; for (const q of [this.step1, this.step2, this.step3]) for (const n of [q.dry, q.wet]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0, t, sec / 3); } }
  back() { if (!this.silent) return; const t = this.c.currentTime; this.silent = false; this.pr = { db: 0, until: 0 }; for (const q of [this.step1, this.step2, this.step3]) for (const n of [q.dry, q.wet]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(1, t, 0.05); } }
  // the cage is up. Nothing for a moment; then the weight of it, once
  finish() { this.out(0.06); this.put('toll', -15, null, { to: 'big', wet: -3, vary: 0, rate: 1, plain: true, delay: 0.34 }); }

  // ---- every frame. s: { L, zone 0 office .. 1 drift, ear 0..1, tense 0..1 }
  update(dt, s) {
    if (!this.on) return; const c = this.c, t = c.currentTime; if (s.L) this.L = s.L; this.purge(t); for (const n in ROOMS) if (!this.room[n].buffer) this.rooms(n);
    const to = (k, a, v, tau, tol) => { const m = this.was ||= {}; if (m[k] !== undefined && Math.abs(m[k] - v) < tol) return; m[k] = v; a.setTargetAtTime(v, t, tau); };
    const z = s.zone ?? 0, W = s.rooms || { office: Math.cos(z * Math.PI / 2), drift: Math.sin(z * Math.PI / 2) }; for (const n in ROOMS) { const v = (W[n] || 0) * ROOMS[n], w = this.wire[n]; if (v > 0.004) { if (!w) this.wetIn.connect(this.into[n]); this.wire[n] = t; } else if (w && t - w > 2.5) { this.wetIn.disconnect(this.into[n]); this.wire[n] = 0; } if (this.wire[n]) to('z' + n, this.into[n].gain, v > 0.004 ? v : 0, 0.25, 0.01); }
    const q = s.tense ?? 1; to('lift', this.lift.gain, dB(7 * (1 - q)), 1.6, 0.01); to('top', this.top.gain, dB(-5 * (1 - q)), 1.6, 0.01);
    const e = this.ear = s.ear ?? 0; to('muf', this.muf.frequency, 20000 * (900 / 20000) ** e, 0.06, 20); to('mufG', this.mufG.gain, dB(-13 * e), 0.06, 0.004);
    this.hum('brown', { to: 'inner', lp: 320, wet: -60 })?.set(e > 0.02 ? -50 + 8 * Math.log10(e) : -99, null); this.hum('pink', { to: 'foley', bp: 1700, q: 0.9, wet: -60 })?.set(this.lineOn ? -47 : -99, null, { tau: 0.03 });
  }
}
function flt2(S, f) { const q = S.flt('lowpass', f); q.Q.value = -3; return q; }
