// Renders the sound engine offline and reports level and spectrum per cue, plus a spectrogram sheet.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const out = process.argv[2], srv = await serve(0), port = srv.address().port, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
p.on('console', (m) => { const t = m.text(); if (!/GL Driver|parallel/.test(t)) console.log('[page]', t.slice(0, 400)); }); p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?auto=1&q=low`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 60000 });
const CUES = { corridor: ['{}', 's.step(null,1.5,false,true);s.breath(true,.2)'], doorOpen: ['{open:1}', 's.door();s.klaxon(2)'], hall: ['{open:1,hall:1}', 's.step(null,1.5,true,true)'], crane: ['{open:1,hall:1,crane:1}', ''], pa: ['{open:1,hall:1}', 's.chime();s.pa(4)'], grab: ['{open:1,hall:1,rage:.4,wrestle:1,effort:1,drone:.6}', 's.hit(1);s.play(s.growl[2],1,null,{})'], gun: ['{open:1,hall:1,rage:1,drone:.6}', 's.gun({x:0,y:1,z:3})'], alarm: ['{open:1,hall:1,rage:1,drone:.7}', 's.klaxon(3)'] };
const res = await p.evaluate(async (CUES) => {
  const o = {}; for (const [k, [st, act]] of Object.entries(CUES)) {
    const sr = 44100, c = new OfflineAudioContext(2, sr * 4, sr), s = new Sfx(c); await s.build(); s.start(); const S = { L: { x: 0, y: 1.6, z: 0, rx: -1, rz: 0 }, open: 0, hall: 0, rage: 0, speed: 1.5, wrestle: 0, crane: 0, drone: 0, effort: 0.2, ...(new Function('return ' + st))() };
    s.update(0.016, S); const at = s.c; if (act) new Function('s', act)(s); const r = await c.startRendering(), d = r.getChannelData(0); let pk = 0, bad = 0; for (const v of d) { if (!Number.isFinite(v)) bad++; pk = Math.max(pk, Math.abs(v)); } void at;
    // octave bands by FFT, then an A-weighted level per 0.1 s
    const N = 4096, oct = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000], E = oct.map(() => 0), env = []; const Aw = (f) => { const q = f * f; return 1.2589 * (12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); };
    for (let o0 = 0; o0 + N < d.length; o0 += 4410) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = d[o0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } } for (let L = 2; L <= N; L <<= 1) { const w = -2 * Math.PI / L; for (let i = 0; i < N; i += L) for (let k = 0; k < L / 2; k++) { const cs = Math.cos(w * k), sn = Math.sin(w * k), a = i + k, b = a + L / 2, x = re[b] * cs - im[b] * sn, y = re[b] * sn + im[b] * cs; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
      let A = 0; for (let i = 1; i < N / 2; i++) { const f = i * sr / N, P = (re[i] ** 2 + im[i] ** 2) * 2 / (N * N * 0.375); A += P * Aw(f) ** 2; let m = 0; for (let q = 0; q < oct.length; q++) if (f > oct[q] * 0.707) m = q; E[m] += P; } env.push(Math.round(10 * Math.log10(A + 1e-9))); }
    o[k] = { peak: +pk.toFixed(2), bad, bands: E.map((e) => Math.round(10 * Math.log10(e / env.length + 1e-9))), env: env.join(' ') };
  } return o;
}, CUES);
for (const k in res) console.log(k.padEnd(9), 'peak', res[k].peak, 'nan', res[k].bad, 'oct31-16k', JSON.stringify(res[k].bands), '\n   dBA/0.1s', res[k].env);
await b.close(); srv.close(); void out; void fs; void execFileSync;
