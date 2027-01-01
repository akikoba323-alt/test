// The lowest level after the air has been taken away from it, the cage that goes there, and the telephone that rings in it.
// The first sound down here is one that is missing. What is left is made by people who have to work for each breath, and by
// the ones who do not need any; all of it is read off the picture: the clip a man lies or kneels in, the angle of the beam,
// how far the chalk has got.
import { cx, CAGE } from '../../mine/line.js';
import { TROOP_CLIPS, SLUMP } from '../../actor/moves.js';
import { wind } from '../../actor/gasp.js';

const U = (a, b) => a + (b - a) * Math.random(), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, P = (x, y, z) => ({ x, y, z }), db = (v) => 20 * Math.log10(Math.max(1e-4, v)), hs = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const due = (o, k, dt, next) => { o[k] = (o[k] ?? next() * Math.random()) - dt; if (o[k] > 0) return false; o[k] = next(); return true; };
// how high the mouth is in each of the clips
const MOUTH = { [SLUMP.sit]: 0.84, [SLUMP.kneel]: 0.80, [SLUMP.lean]: 1.50, [SLUMP.tend]: 0.98, [SLUMP.lie]: 0.52, [SLUMP.look]: 0.95, [SLUMP.wave]: 0.95 };
// the nearest one is a person; the rest are what the dark is made of
const BACK = [0, 2, 7, 9, 11];
// the breath of a clip as a list: when each one starts, how long it is, how deep. The same numbers the shoulders move by
const LIST = {};
function breaths(c) {
  if (LIST[c] !== undefined) return LIST[c]; const q = TROOP_CLIPS[c]; if (!q?.secs) return LIST[c] = null; const w = wind(q.secs, q.n, q.seed, q.bouts), N = Math.round(q.secs * 100), v = [], e = []; for (let i = 0; i <= N; i++) { const s = w((i / 100) % q.secs); v.push([s.v, s.c]); }
  let dir = 0, cur = null; for (let i = 1; i <= N; i++) { const d = v[i][0] - v[i - 1][0], n = d > 2e-4 ? 1 : d < -2e-4 ? -1 : dir; if (v[i][1] > 0.3 && v[i - 1][1] <= 0.3) { if (cur?.k === 'out') e.pop(); cur = null; dir = -1; e.push({ k: 'cough', t: i / 100, d: 0.3, a: Math.max(...v.slice(i, i + 12).map((q) => q[1])) }); continue; } if (v[i][1] > 0.05) { dir = n; continue; } if (n !== dir) { dir = n; cur = { k: n > 0 ? 'in' : 'out', t: i / 100, d: 0, a: 0, v0: v[i - 1][0] }; e.push(cur); } if (cur) { cur.d = i / 100 - cur.t; cur.a = Math.max(cur.a, Math.abs(v[i][0] - cur.v0)); } }
  return LIST[c] = { secs: q.secs, e: e.filter((x) => x.k === 'cough' || (x.d > 0.15 && x.a > 0.15)) };
}

export class Airless {
  constructor(g, S) { this.g = g; this.S = S; this.again(); }
  again() { this.T = {}; this.was = {}; this.men = new Map(); this.e = 0; this.up = null; this.hung = false; this.chalk = null; this.rest = 1; this.S.back?.(); }
  get here() { const c = this.g.story.cp; return c === 'below' || c === 'call' || (c === 'down' && this.e > 0.5); }

  update(dt, { L, z, quiet, sub }) {
    const { g, S, T } = this, st = g.story, sl = g.stage.slack, low = z > 0; this.e = low && sl ? sm(0, 1, sl.k) : 0; this.sub = sub; this.L = L; this.up = null;
    if (st.cp === 'down' && !low) this.shaft(dt, L); const ride = !low && st.cp === 'down' && !!st.ride; if (ride || this.e > 0.4) this.people(dt, L, ride); else this.men.clear(); if (!low || !sl) return;
    this.lamp(dt, sl, L); this.nine(dt, { L, quiet }); if (g.stage.reachers) this.fourteen(dt, g.stage.reachers, L); if (g.stage.cell) { this.thirteen(dt, g.stage.cell); this.phone(dt, g.stage.cell.phone); } this.empty(dt, st); void T;
  }

  // ---- a shaft nothing goes up or down in: water that has a long way to fall, a rope with nothing to do
  shaft(dt, L) { const { S, T } = this, c = P(cx(-56.5), 0, -56.5), d = Math.hypot(c.x - L.x, c.z - L.z), r = this.g.story.ride; S.hum('brown', { to: 'bed', lp: 110, id: 'pit', wet: -5 })?.set(r ? -99 : -46, P(c.x, -1.5, c.z), { tau: 0.8 }); if (r || d > 11) return; if (due(T, 'drop', dt, () => U(3.5, 11))) S.put('drop', -40, P(c.x + U(-0.8, 0.8), -2.9, c.z), { lp: 1700, wet: 7, rate: U(0.7, 1) }); if (due(T, 'rope', dt, () => U(8, 21))) S.put(Math.random() < 0.6 ? 'chain' : 'relay', -45, P(c.x, 3.4, c.z), { rate: U(0.55, 0.72), wet: 2 }); }

  // ---- everybody breathes at his own pace, with his own throat
  people(dt, L, ride) {
    const { S, g } = this, t = g.stage.troops, A = t.A, M = t.mind?.M, N = g.stage.ps.length, near = []; if (!M) return;
    for (let i = ride ? g.stage.nLow : 0; i < (ride ? N : g.stage.nLow); i++) { const k = i * 4, dy = A[k + 1] + 0.9 - L.y, d = Math.hypot(A[k] - L.x, dy * (ride ? 1.3 : 1), A[k + 2] - L.z); if (d < (ride ? 7 : 14)) near.push([d, i]); } near.sort((a, b) => a[0] - b[0]); this.pass = ride && near.length ? sm(7, 4.6, near[0][0]) : 0;
    near.slice(0, 5).forEach(([, i], rank) => {
      const m = M[i], c = m.b !== m.a && m.k > 0.5 ? m.b : m.a, q = breaths(c), n = t.mind.clips[c]?.n; if (!q || !n) return; const T = ((c === m.a ? m.ta : m.tb) || 0) / n * q.secs, o = this.men.get(i); if (!o || o.c !== c) { this.men.set(i, { c, T }); return; } let d = T - o.T; if (d < -q.secs / 2) d += q.secs; if (d <= 0 || d > 0.5) { o.T = T; return; }
      const v = d / dt, a = o.T, y = A[i * 4 + 1] + (MOUTH[c] ?? 1), yaw = A[i * 4 + 3], p = P(A[i * 4] + Math.sin(yaw) * 0.16, y, A[i * 4 + 2] + Math.cos(yaw) * 0.16), r = 0.84 + 0.32 * hs(i, 1), lie = c === SLUMP.lie, l = (ride ? -22.5 : -31.5) + 4 * (hs(i, 2) - 0.5) - (lie ? 2.5 : 0) - (this.sub > 0 ? 2.5 : 0) + (this.hung ? 1.5 : 0) - (ride ? 0 : BACK[rank]), w = { wet: ride ? 0 : -13, lp: (3000 + 6500 * hs(i, 3)) * (rank < 2 || ride ? 1 : 0.6), ear3d: rank < 2 ? undefined : false, vary: 1.5 }; o.T = T;
      for (const e of q.e) { const f = e.t, hit = a <= T ? f > a && f <= T : f > a || f <= T; if (!hit) continue; if (e.k === 'cough') { if (rank < 2 || hs(i, Math.floor(this.g.time / 9)) < 0.5) S.put('cough', l + 8 + db(e.a), p, { ...w, rate: r * U(0.96, 1.04), lp: rank < 2 ? 5200 : 2400, wet: ride ? 1 : -4 }); continue; } const s = e.d / Math.max(0.3, v), inh = e.k === 'in'; if (inh && e.a > 1.28 && e.d < 0.65) { S.put('gasp', l + 2, p, { ...w, rate: r }); continue; } S.put((inh ? 'in' : 'out') + (e.a > 0.7 ? 2 : 1), l + db(Math.min(1.3, e.a)) - (inh ? 0 : 1.5), p, { ...w, rate: r * Math.max(0.82, Math.min(1.25, (inh ? 0.72 : 0.84) / s)) });
        // some of them cannot keep the voice out of it
        if (!inh && hs(i, 4) < 0.55 && Math.random() < (lie ? 0.25 : 0.5)) S.put('husk', l - 4, p, { ...w, rate: 0.9 + 0.3 * hs(i, 5), delay: 0.04 }); }
    });
  }

  // ---- the old lamp by the cage. Once the air is used up there is so little of it that one hears it catch
  lamp(dt, sl, L) {
    const { S } = this, e = this.e, F = sl.flame, d = Math.hypot(F.x - L.x, F.y - L.y, F.z - L.z), t = sl.T ?? 0, gut = Math.max(0, Math.sin(t * 0.83) * Math.sin(t * 1.31 + 1) - 0.55) * 1.3 * e; S.hum('flamelow', { to: 'world', lp: 900, wet: -14 })?.set(d < 5 ? -43 - 8 * e - 9 * gut : -99, F, { f: 1500 - 950 * e - 200 * gut, rate: 1 + 0.16 * e, tau: 0.08 });
    if (gut > 0.22 && !(this.was.gut > 0.22) && d < 6) S.put('gut', -41, F, { wet: -12, rate: U(1, 1.3) }); this.was.gut = gut; void dt;
  }

  // ---- the men against the wall: a bottle with a little in it, a radio nobody gets an answer from
  nine(dt, { L, quiet }) {
    const { S, T, g } = this, st = g.story; if (this.e < 0.4) { this.air = null; return; } const A = g.stage.troops.A, M = g.stage.troops.mind.M; let o = null; for (let i = 0; i < g.stage.nLow; i++) if (M[i].a === SLUMP.lie) { const k = i * 4, y = A[k + 3]; o = P(A[k] + Math.cos(y) * 0.64 - Math.sin(y) * 0.38, 0.12, A[k + 2] - Math.sin(y) * 0.64 - Math.cos(y) * 0.38); if (Math.hypot(o.x - L.x, o.z - L.z) < 12) break; }
    // it gets less, and then it only comes in spells
    const late = st.cp === 'call', run = late ? 0.55 + 0.45 * sm(-0.2, 0.5, Math.sin(g.time * 0.9) + 0.6 * Math.sin(g.time * 2.3)) : 1; S.hum('oxy', { to: 'world', wet: -9 })?.set(o ? -44 + db(run) - (late ? 3 : 0) : -99, o, { rate: late ? 1.07 : 1, tau: 0.12 });
    if (st.cp === 'below' && !quiet && !(this.sub > 0) && due(T, 'radio', dt, () => U(9, 21))) { const k = [0, 3, 4][(Math.random() * 3) | 0] * 4; S.put('radiocut', -32, P(A[k], A[k + 1] + 0.7, A[k + 2]), { wet: -6, lp: 4200, vary: 1.5, rate: U(0.95, 1.05) }); }
    // a hand on a strap, a heel that slips; nobody down here stands up for it
    if (!quiet && due(T, 'sag', dt, () => U(5, 14))) { const k = ((Math.random() * 5) | 0) * 4; S.put(['gear', 'cloth', 'scuff', 'suit'][(Math.random() * 4) | 0], -40, P(A[k], A[k + 1] + 0.5, A[k + 2]), { wet: -3, rate: U(0.8, 0.95) }); }
  }

  // ---- fourteen. The leaf goes as far as they push it, and what comes through the gap feels its way along the iron
  fourteen(dt, R, L) {
    const { S, T, was } = this, s = R.slit, k = R.k, v = (k - (was.rk ?? k)) / dt; was.rk = k; const at = P(s.x, 1.25, s.z), d = Math.hypot(s.x - L.x, s.z - L.z), h = this.g.hero.pos, hot = k * (0.15 + 0.85 * sm(3.4, 1.25, Math.hypot(h.x - s.x, h.z - s.z))); S.hum('crowd', { to: 'bed', lp: 900, id: 'slit', wet: -3 })?.set(k > 0.02 && d < 15 ? -37 + 10 * Math.log10(hot) - (this.sub > 0 ? 3 : 0) : -99, at, { f: 600 + 1900 * hot, tau: 0.3 }); if (k < 0.02) { was.open = false; return; }
    if (Math.abs(v) > 0.25 && !was.open) { was.open = true; const q = Math.abs(R.on - k); S.put('wrench', -26 + 5 * Math.min(1, q + 0.2), P(s.x, 1.0, s.z), { wet: -1, rate: v > 0 ? U(0.86, 1) : U(1, 1.12), vary: 1 }); S.put('bolt', -32, at, { rate: 0.7, delay: 0.1, wet: -2 }); if (v > 0 && q > 0.35) S.put('nail', -33, at, { delay: 0.5 }); } if (Math.abs(v) < 0.05) was.open = false; if (d > 11) return;
    if (due(T, 'strain', dt, () => U(3, 7.5) / (0.2 + hot))) S.put('wrench', -38 + 7 * hot, P(s.x, U(0.5, 1.9), s.z), { wet: -2, rate: U(1.05, 1.3), lp: 3200 });
    // where each of the hands is
    const near = R.arms.reduce((a, q) => Math.max(a, q.near || 0), 0); for (let i = 0; i < R.arms.length; i++) { const q = R.arms[i]; if (!due(T, 'hand' + i, dt, () => U(0.9, 3.2) / (0.12 + 0.88 * hot))) continue; const p = P(s.x - Math.max(0.03, (q.r || 0) * 0.25), q.P?.[1]?.x ?? 1.2, s.z); if (near > 0.5 && Math.random() < 0.6) S.put('cloth', -39, P(s.x - (q.r || 0.3), p.y, s.z), { wet: -8, rate: U(0.9, 1.1) }); else if (Math.random() < 0.62) S.put('pads', -37 + 5 * hot, p, { wet: -3 }); else S.put('nail', -40 + 4 * hot, p, { wet: -4, rate: U(0.9, 1.2) }); if (Math.random() < 0.3 * hot + 0.05) S.put('joint', -38, p, { wet: -6 }); }
    if (due(T, 'mouth', dt, () => U(2.2, 6.5) / (0.22 + 0.78 * hot))) S.put(Math.random() < 0.25 ? 'rasp' : 'groan', -31 + 6 * hot - (this.sub > 0 ? 4 : 0), P(s.x + 0.35, U(1, 1.6), s.z + U(-0.2, 0.2)), { lp: 1100 + 2400 * hot, wet: -5, rate: U(0.78, 1.08) });
  }

  // ---- thirteen: a lamp, some boards, a grille, a beam, a slate
  thirteen(dt, C) {
    const { S, T, was, g } = this, D = C.door, B = C.bar, Q = C.plate, m = g.mate, y = (p, h) => P(p.x, h, p.z); void T;
    if (was.on !== undefined && C.on > 0 && !was.on) { S.put('rotary', -31, C.switch, { wet: -3, i: 0, rate: 1 }); S.put('ting', -44, C.bulb, { delay: 0.5, wet: -6 }); S.put('ting', -48, C.bulb, { delay: 1.7, wet: -6 }); } else if (was.on && !C.on) S.put('rotary', -31, C.switch, { wet: -3, i: 1, rate: 1 }); was.on = C.on;
    const sat = m.sat; if (was.sat !== undefined && sat !== was.sat) { const at = y(C.inside, 0.45); if (sat && !was.sat) { S.put('cloth', -35, at, { wet: -4, delay: 0.2 }); S.put('cot', -28, at, { wet: -2, delay: 0.62, i: 0, rate: 1 }); S.put('gear', -42, at, { delay: 0.9 }); } else if (sat) { S.put('cot', -32, at, { wet: -2, delay: 0.25, i: 2, rate: 1.12 }); S.put('cloth', -37, at, { wet: -4, delay: 0.5 }); } } was.sat = sat || null;
    if (sat && Math.abs(m.pos.z - C.inside.z) < 1.2 && due(T, 'shift', dt, () => U(6, 17))) { S.put('cot', -41, y(C.inside, 0.45), { wet: -3, rate: U(1.05, 1.25), lp: 3200 }); }
    // the grille, as fast as its leaf; it meets the post when the picture says so
    const gate = y(C.mouth, 1.1); if (was.dt !== undefined && D.t !== was.dt && Math.abs(D.k - D.t) > 0.3) { S.put('grille', -28, gate, { wet: -2, rate: Math.max(0.72, Math.min(1.1, (D.rate ?? 1.6) * 0.8)), vary: 1 }); this.rest = 0; } was.dt = D.t; if (!this.rest && Math.abs(D.k - D.t) < 0.055) { this.rest = 1; S.put(D.t ? 'rattle' : 'grilleshut', D.t ? -36 : -27, gate, { wet: -2, vary: 1, rate: 1 }); }
    // the beam: it complains on its pin for as long as it is let down, and then it is in
    if (was.bar !== undefined && B.k !== was.bar) { const d = Math.abs(B.k - was.bar); this.turned = (this.turned ?? 0.1) - d; if (d < 0.5 && this.turned <= 0) { this.turned = U(0.14, 0.24); S.put('pivot', -29 + Math.min(6, db(d / dt / 0.5)), P(B.o.position.x, B.o.position.y, B.o.position.z), { wet: -3, rate: U(0.88, 1.1) }); } if (d < 0.5 && B.k >= 0.995 && was.bar < 0.995) { S.press(-7, 0.35, 0.8); S.put('beam', -19, B.hand, { wet: 1, vary: 0, rate: 1 }); S.put('rattle', -31, gate, { delay: 0.03, rate: 0.9 }); S.put('crumbs', -40, gate, { delay: 0.2 }); } } was.bar = B.k;
    // one stroke after another, as the point of the chalk goes
    let v = 0, lift = 1; if (Q.k > 0 && Q.k < 1) { const p = Q.tip(Q.k, this.tip ||= Q.centre.clone()), n = [-Math.sin(Q.yaw), -Math.cos(Q.yaw)]; lift = ((p.x - Q.centre.x) * n[0] + (p.z - Q.centre.z) * n[1] - 0.002) / 0.03; if (this.chalk) { v = Math.hypot(p.x - this.chalk.x, p.y - this.chalk.y, p.z - this.chalk.z) / dt; if (v > 0.01) this.fall = (this.fall ?? 0) + ((this.chalk.y - p.y) / dt / v - (this.fall ?? 0)) * 0.3; } if (lift < 0.2 && (this.chalk ? this.chalk.l >= 0.2 : was.on !== undefined)) S.put('chalktick', -33, p, { wet: -5, rate: U(0.92, 1.1) }); this.chalk = { x: p.x, y: p.y, z: p.z, l: lift }; if (lift >= 0.2) v = 0; } else this.chalk = null; this.cv = (this.cv ?? 0) + (v - (this.cv ?? 0)) * (1 - Math.exp(-dt / 0.02)); // a stroke pulled down is pressed; one that goes up again hardly touches
    S.hum('chalk', { to: 'world', lp: 9000, wet: -7 })?.set(this.cv > 0.01 ? -36 + Math.max(-10, Math.min(4, 14 * Math.log10(this.cv / 0.25))) + 5 * (this.fall ?? 0) : -99, Q.centre, { rate: 0.95 + 0.4 * Math.min(1, this.cv / 0.5) - 0.13 * (this.fall ?? 0), f: 6500 + 3500 * (this.fall ?? 0), tau: 0.014 });
  }

  // ---- the receiver against his head has another room in it, and in that one the air is moving
  phone(dt, ph) {
    const { S, T, g, was } = this, up = !!ph.up, l = this.L; if (up && !was.ph) { S.cord(ph.at, 1.2); if (S.rings) { S.rings.forEach((e) => { if (e.until > S.c.currentTime) e.cut = S.c.currentTime + 0.001; }); S.rings = null; } this.hung = false; S.ended = null; } if (!up && was.ph) S.cord(ph.at, 0.8); was.ph = up; let k = 0; if (up) { const h = g.hero.b.boneWorld('head', this.v ||= g.hero.b.pos.clone()), q = ph.set.position; k = 1 - sm(0.17, 0.42, Math.hypot(h.x - q.x, h.y + 0.05 - q.y, h.z - q.z)); } if (S.ended && S.c.currentTime > S.ended) { this.hung = true; k = 0; }
    const at = (x) => P(l.x + l.rx * x - l.bx * 0.9, l.y + l.ry * x - l.by * 0.9, l.z + l.rz * x - l.bz * 0.9); this.ear = k; S.hum('farair', { to: 'foley', wet: -60 })?.set(k > 0.02 ? -35.5 + db(k) : -99, at(0.5), { tau: this.hung ? 0.003 : 0.05, loss: 0, rate: 1 }); if (k > 0.8 && !(this.sub > 0) && due(T, 'him', dt, () => U(1.4, 2.1))) { const inh = this.in = !this.in; S.put('farbreath', -41, null, { to: 'foley', wet: -60, pan: 0.32, i: (inh ? 1 : 0) + (Math.random() < 0.5 ? 2 : 0), rate: U(0.94, 1.04), plain: true }); }
    if (up && due(T, 'cord', dt, () => U(4, 11))) S.cord(ph.at, 0.5);
  }

  // ---- nobody in it, and it goes up all the same
  empty(dt, st) {
    const { S, T, was, g } = this, y = g.stage.cage.root.position.y, v = st.ride || was.cy === undefined ? 0 : Math.abs(y - was.cy) / dt; was.cy = y; this.ev = (this.ev ?? 0) + ((v > 5 ? 0 : v) - (this.ev ?? 0)) * (1 - Math.exp(-dt * 3)); if (st.cp === 'call' && st.fade === 1 && y > 1) { this.gone = (this.gone ?? y) + dt * 0.85; this.ev = Math.max(this.ev, 0.8); } else this.gone = null; if (this.ev < 0.02) return;
    const h = this.gone ?? y, p = P(cx(CAGE), 1.2 + Math.min(4.4, h), CAGE), loss = 2.4 * Math.max(0, h - 1.6), deep = 0.35; this.up = { v: this.ev, p: P(p.x, p.y + 1.6, p.z), loss, deep }; if (S.silent) { this.up = null; return; }
    if (due(T, 'loose', dt, () => U(0.25, 0.95) / Math.max(0.3, this.ev))) S.put(Math.random() < 0.55 ? 'chain' : 'lattice', -33 - loss * 0.55, p, { rate: U(0.66, 0.95), wet: 1, vary: 3 }); const n = Math.floor(h / 1.5); if (was.n !== undefined && n !== was.n) S.put('slam', -33 - loss * 0.5, p, { rate: U(0.8, 0.95), wet: 2, lp: 2600 }); was.n = n;
  }
}
