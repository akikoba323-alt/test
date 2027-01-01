// Plays a face. Underneath there is a mood that shifts slowly; over it the mouth shapes of what is being
// said, sound by sound; over that the things nobody decides to do: blinks, lids that ride on the eye, a
// brow that lifts on the word that matters, breath.
import { ACT, setFace } from '../render/facerig.js';
import { damp, clamp } from './ik.js';
import { noise2 } from '../../core/rng.js';

const I = Object.fromEntries(ACT.map((n, i) => [n, i])), N = ACT.length;
export const MOOD = {
  flat: {}, tired: { lidL: 0.20, lidR: 0.20, browIn: 0.10, smileL: -0.16, smileR: -0.16 },
  worry: { browIn: 0.75, knit: 0.55, smileL: -0.22, smileR: -0.22, press: 0.15, wide: 0.1 },
  stern: { browIn: -0.55, browOutL: -0.25, browOutR: -0.25, knit: 0.85, squint: 0.45, lidL: 0.10, lidR: 0.10, press: 0.30, sneer: 0.10, smileL: -0.26, smileR: -0.26 },
  angry: { browIn: -0.85, browOutL: -0.2, browOutR: -0.2, knit: 1, squint: 0.55, sneer: 0.45, upLip: 0.25, loLip: 0.35, flare: 0.7, stretch: 0.25 },
  fear: { browIn: 0.95, browOutL: 0.55, browOutR: 0.55, knit: 0.6, wide: 1, stretch: 0.45, upLip: 0.15, loLip: 0.30, flare: 0.6 },
  sad: { browIn: 0.85, knit: 0.45, lidL: 0.26, lidR: 0.26, smileL: -0.50, smileR: -0.50, chin: 0.45 },
  warm: { smileL: 0.42, smileR: 0.34, cheek: 0.30, squint: 0.25, browOutL: 0.10, browOutR: 0.10 },
  wry: { smileL: 0.08, smileR: 0.52, browOutL: 0.45, squint: 0.22, lidL: 0.06, lidR: 0.12 },
  disgust: { sneer: 0.8, browIn: -0.35, knit: 0.5, upLip: 0.35, chin: 0.4, squint: 0.4 },
  pain: { knit: 1, browIn: -0.25, squint: 1, cheek: 0.75, stretch: 0.65, upLip: 0.45, loLip: 0.45, lidL: 0.45, lidR: 0.45, flare: 0.5 },
  focus: { knit: 0.38, browIn: -0.15, squint: 0.28, press: 0.18, smileL: -0.10, smileR: -0.10 },
  doubt: { browOutL: 0.65, browIn: 0.15, knit: 0.30, smileR: -0.25, squint: 0.15, press: 0.15 },
  shock: { browIn: 0.55, browOutL: 0.85, browOutR: 0.85, wide: 1, loLip: 0.2 },
};
// the mouth of each vowel: jaw, then the muscles
const VOWEL = {
  a: { jaw: 0.42, loLip: 0.35, upLip: 0.22 }, i: { jaw: 0.10, stretch: 0.50, loLip: 0.42, upLip: 0.18 }, u: { jaw: 0.10, purse: 0.50, loLip: 0.10 },
  e: { jaw: 0.24, stretch: 0.30, loLip: 0.38, upLip: 0.20 }, o: { jaw: 0.27, purse: 0.66 }, n: { jaw: 0.04, loLip: 0.05 }, q: { jaw: 0.06, press: 0.05 },
};
const ROW = { あ: 'aiueo', か: 'kakikukeko', さ: 'sashisuseso', た: 'tachitsuteto' };
void ROW;
const KANA = {}; for (const [cons, str] of [['', 'あいうえお'], ['k', 'かきくけこ'], ['s', 'さしすせそ'], ['t', 'たちつてと'], ['n', 'なにぬねの'], ['h', 'はひふへほ'], ['m', 'まみむめも'], ['r', 'らりるれろ'], ['k', 'がぎぐげご'], ['s', 'ざじずぜぞ'], ['t', 'だぢづでど'], ['m', 'ばびぶべぼ'], ['m', 'ぱぴぷぺぽ']]) [...str].forEach((c, i) => { KANA[c] = [cons, 'aiueo'[i]]; });
KANA['や'] = ['y', 'a']; KANA['ゆ'] = ['y', 'u']; KANA['よ'] = ['y', 'o']; KANA['わ'] = ['w', 'a']; KANA['を'] = ['', 'o']; KANA['ん'] = ['', 'n'];
const SMALL = { ゃ: 'a', ゅ: 'u', ょ: 'o', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
// a line in kana -> [vowel, consonant, seconds], stretched to the time it stays on screen
export function sounds(kana, secs) {
  const out = []; let n = 0, rest = 0;
  for (const c of kana) {
    if (KANA[c]) { out.push({ v: KANA[c][1], c: KANA[c][0], d: 1 }); n++; } else if (SMALL[c] && out.length) { out[out.length - 1].v = SMALL[c]; if (!out[out.length - 1].c) out[out.length - 1].c = 'y'; } else if (c === 'っ') { out.push({ v: 'q', c: '', d: 0.8 }); n += 0.8; } else if (c === 'ー' && out.length) { out[out.length - 1].d += 0.9; n += 0.9; } else if (c === '、') { out.push({ rest: 0.16 }); rest += 0.16; } else if (c === '。' || c === '？' || c === '！') { out.push({ rest: 0.28 }); rest += 0.28; } else if (c === '…') { out.push({ rest: 0.22 }); rest += 0.22; }
  }
  const per = clamp((secs - 0.55 - rest) / Math.max(1, n), 0.095, 0.165); let t = 0.06; for (const m of out) { m.t = t; m.d = m.rest ?? m.d * per; t += m.d; } out.end = t; return out;
}
const zero = () => new Float32Array(N), T = zero();
const addTo = (o, k) => { for (const n in o) if (I[n] !== undefined) T[I[n]] += o[n] * k; };

export class FaceAct {
  constructor(seed) { this.s = seed * 7.31; this.t = seed * 3.7; this.a = zero(); this.mood = zero(); this.base = 'flat'; this.cur = 'flat'; this.k = 0; this.curT = 0; this.line = null; this.lt = 0; this.jaw = 0; this.blink = 2 + seed % 2; this.bt = 9; this.nod = 0; this.beat = 0; this.gy = 0; this.slow = 0; }
  // what shows when nothing is being said
  rest(m) { this.base = m; }
  speak(kana, secs, mood, k = 1) { this.line = kana ? sounds(kana, secs) : null; this.lt = 0; this.cur = MOOD[mood] ? mood : this.base; this.k = k; this.curT = secs + 0.9; this.hit = 0; }
  feel(mood, secs, k = 1) { this.cur = mood; this.k = k; this.curT = secs; }
  get talking() { return !!this.line && this.lt < this.line.end; }
  // gaze: where the eyes sit in the head; effort 0..1; lid: 1 open
  update(dt, { gx = 0, gy = 0, effort = 0, lid = 1, shift = 0, still = false, flow } = {}) {
    this.t += dt; const t = this.t, s = this.s, M = this.mood; this.curT -= dt; const on = this.curT > 0, mo = MOOD[on ? this.cur : this.base] || MOOD.flat, mk = on ? this.k : 0.55;
    for (let i = 0; i < N; i++) { const g = (mo[ACT[i]] || 0) * mk; M[i] = damp(M[i], g, g > M[i] ? 5.5 : 3.2, dt); T[i] = M[i]; }
    // ---- nothing in a living face is ever quite still
    const q = still ? 0.3 : 1; T[I.browIn] += noise2(t * 0.37, s) * 0.14 * q; T[I.browOutL] += noise2(t * 0.31, s + 2) * 0.09 * q; T[I.browOutR] += noise2(t * 0.31, s + 3) * 0.09 * q; T[I.knit] += Math.max(0, noise2(t * 0.27, s + 5)) * 0.16 * q; T[I.press] += Math.max(0, noise2(t * 0.21, s + 8) - 0.25) * 0.55 * q; T[I.smileL] += noise2(t * 0.24, s + 11) * 0.07; T[I.smileR] += noise2(t * 0.24, s + 13) * 0.07; T[I.flare] += (flow === undefined ? Math.max(0, Math.sin(t * (1.5 + effort * 2.9))) : clamp(flow * 1.1, 0, 1)) * (0.12 + effort * 0.5);
    let jaw = effort * (0.10 + 0.08 * (flow === undefined ? Math.sin(t * 4.4) : clamp(flow * 0.5, -1, 1))) + (flow > 1.2 ? Math.min(0.06, (flow - 1.2) * 0.03) : 0), fast = 12;
    // ---- speech
    this.beat = damp(this.beat, 0, 7, dt);
    if (this.line) {
      const L = this.line; this.lt += dt; const u = this.lt + 0.045; let i = L.findIndex((m) => u >= m.t && u < m.t + m.d); if (u > L.end + 0.25) this.line = null;
      const m = i >= 0 ? L[i] : null; if (m && m.v) {
        const nx = L[i + 1], f = (u - m.t) / m.d, W = VOWEL[m.v], fresh = i === 0 || L[i - 1].rest, amp = (fresh ? 1.15 : 0.82 + 0.22 * noise2(i * 1.7, s)) * (0.85 + this.k * 0.25); if (i !== this.hit) { this.hit = i; if (fresh || (i % 5 === 3 && noise2(i, s + 1) > 0)) this.beat = fresh ? 1 : 0.55; }
        const hold = m.c === 'm' ? 0.42 : m.c === 's' || m.c === 't' ? 0.34 : m.c === 'n' || m.c === 'r' ? 0.22 : m.c === 'w' || m.c === 'h' ? 0.30 : 0; fast = 24; T[I.press] *= 0.25; T[I.stretch] *= 0.7;
        if (f < hold) { if (m.c === 'm') { T[I.press] += 0.85; jaw *= 0.2; } else if (m.c === 's' || m.c === 't') { jaw += 0.07; T[I.loLip] += 0.40; T[I.upLip] += 0.15; T[I.stretch] += m.v === 'i' ? 0.1 : 0.22; if (m.v === 'i' || m.v === 'u') T[I.purse] += 0.25; } else if (m.c === 'w') { T[I.purse] += 0.7; jaw += 0.06; } else if (m.c === 'h' && m.v === 'u') { T[I.purse] += 0.35; T[I.press] += 0.25; } else jaw += 0.13; }
        else { const e = nx && nx.v && f > 0.72 ? (f - 0.72) / 0.28 * 0.45 : 0, X = e ? VOWEL[nx.v] : null, g = (n) => ((W[n] || 0) * (1 - e) + (X ? (X[n] || 0) * e : 0)) * amp; jaw += g('jaw'); for (const n of ['loLip', 'upLip', 'stretch', 'purse', 'press']) T[I[n]] += g(n); }
      }
      T[I.browOutL] += this.beat * 0.22; T[I.browOutR] += this.beat * 0.16; T[I.browIn] += this.beat * 0.12; T[I.cheek] += this.beat * 0.10;
    }
    // ---- lids: they follow the eye down, close on a blink, and close over a big move of the eyes
    this.blink -= dt * (this.talking ? 1.35 : 1); if ((this.blink < 0 || (shift > 0.22 && this.bt > 1.1)) && this.bt > 0.35) { this.bt = 0; this.blink = 1.6 + 3.6 * (0.5 + 0.5 * noise2(t * 3.1, s + 17)) + (noise2(t, s + 19) > 0.55 ? -1.45 : 0); }
    this.bt += dt; const b = this.bt, bl = b < 0.075 ? b / 0.075 : b < 0.105 ? 1 : b < 0.30 ? 1 - ((b - 0.105) / 0.195) ** 0.7 : 0; this.gy = damp(this.gy, gy, 16, dt);
    const down = clamp(-this.gy * 1.05, -0.25, 0.75), base = clamp(1 - lid, 0, 1); T[I.squint] += base * 0.25 + bl * 0.35; T[I.cheek] += bl * 0.03; T[I.browIn] -= bl * 0.05; T[I.browOutL] += Math.max(0, this.gy) * 0.35; T[I.browOutR] += Math.max(0, this.gy) * 0.35;
    for (const [n, e] of [['lidL', 0], ['lidR', 0.012]]) T[I[n]] = clamp(Math.max(T[I[n]] + down + base, bl * (1.02 - e)), -0.1, 1.02); T[I.wide] = Math.max(0, T[I.wide] + Math.max(0, lid - 1) * 1.5) * (1 - bl);
    // ---- to the skin. Lips and jaw are quick, the rest is slower
    const mouth = new Set([I.loLip, I.upLip, I.stretch, I.purse, I.press]); for (let i = 0; i < N; i++) { const r = i === I.lidL || i === I.lidR ? 60 : mouth.has(i) ? fast : 11; this.a[i] = damp(this.a[i], clamp(T[i], -1, 1.25), r, dt); }
    this.jaw = damp(this.jaw, Math.max(0, jaw), fast, dt); return this;
  }
  write(us) { for (const u of Array.isArray(us) ? us : [us]) if (u.uFace) setFace(u, this.a); }
}
