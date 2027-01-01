// What lies past the landing: the crawlway, the fan that everybody breathes from, the gates, the room where they bandage people;
// and the small things of chapter two that move by themselves. Everything here follows what the picture is doing: the wheel's
// own speed, the angle of a hand wheel, how full the cloth of a duct is. Nothing is timed by hand.
import { cx, AIR } from '../../mine/line.js';

const U = (a, b) => a + (b - a) * Math.random(), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, P = (x, y, z) => ({ x, y, z }), db = (v) => 20 * Math.log10(Math.max(1e-4, v));
const due = (o, k, dt, next) => { o[k] = (o[k] ?? next() * Math.random()) - dt; if (o[k] > 0) return false; o[k] = next(); return true; };
const C = cx(-70), WALL = -84.05, OPEN = P(C - 1.6, 1.3, WALL), MOTOR = P(C + 1.72, 0.62, -85.24), BOARD = P(C - 1.9, 1.3, -87.62), RAISE = P(C + 2.0, 0.1, -88.7), TAP = P(C + 1.91, 0.72, -71.55);
// which room answers: [from, to] in metres along the line, a metre and a half to change over
export const ROOMS = (z) => { const k = (a, b) => sm(a - 0.7, a + 0.7, z) * (1 - sm(b - 0.7, b + 0.7, z)), p = { crawlway: Math.max(k(-999, -91), k(-66, -61.3) * 0.7), planthall: k(-91, -77.9), clinic: k(-77.9, -66) }; for (const n in p) p[n] = Math.sqrt(p[n]); return p; };
export const FLOOR = (z) => z < -77.9 || (z > -66 && z < AIR) ? 'earth' : z < -66 ? 'lino' : null;

export class Further {
  constructor(g, S) { this.g = g; this.S = S; this.again(); }
  again() { this.age = 0; this.T = {}; this.v = null; this.pass = null; this.turn = 0; this.on = null; this.w = []; this.d = []; this.bled = 0; this.stop = 99; this.was = {}; this.b0 = null; }

  // ---- what stands between the fan and him: [how much is lost, where the rest is cut off]
  wall(z) {
    const D = this.g.stage.up.doors, shut = (n) => 1 - sm(0.02, 0.5, Math.abs(D[n]?.k ?? 1)); if (z < -91) { const s = shut('crawl'); return [5 + 12 * s, 2600 - 2280 * s]; } if (z < WALL) return [0, 16000]; if (z < -77.9) return [7, 1500];
    const s = shut('med'); if (z < -63) return [14 + 12 * s, 900 - 690 * s]; return [24 + 11 * shut('back'), 200];
  }
  // how silent it is when nothing turns: for those who would otherwise make a noise of their own
  get dead() { return this.g.story.cp === 'fan' && this.v < 0.02 && this.g.story.hushK < 0.3; }

  update(dt, e) {
    const { g, S } = this, { L, z } = e, A = g.stage.air; if (z >= 0 || !A) return; this.age += dt; this.small(dt, e); const V = this.v = A.fan.state.speed;
    if (z < AIR) { this.fan(dt, A, V, e); this.pipes(dt, A, V, L); this.people(dt, e, A); this.lamps(dt, L, V); if (z > -79) { this.sleeve(dt); this.couch(dt); } }
    // upstairs it is only the lowest note of it, in the duct over everybody's head; and out of the torn end, a breath
    else { const T = g.ductUp.torn, here = z > -61; S.hum('fantone', { id: 'far', lp: 170, wet: -8 })?.set(here && V > 0.05 ? (typeof T === 'number' ? -43 : -53) + 40 * Math.log10(V) : -99, typeof T === 'number' ? P(cx(T) + 0.75, 2.3, T) : null, { rate: Math.max(0.12, V), tau: 0.2 }); }
    if (z < AIR) S.hum('fantone', { id: 'far', lp: 170, wet: -8 })?.set(-99);
  }

  // ---- the fan. Air, blades, motor, belts and everything that is loose follow its speed; the current does not
  fan(dt, A, V, e) {
    const { S, T } = this, { L } = e, F = A.fan, M = F.rot.matrixWorld.elements, p = P(M[12], M[13], M[14]), [loss, cut] = this.wall(L.z), inside = L.z > -91 && L.z < -77.9, o = { loss, deep: inside ? 0.55 : 0.95, tau: 0.07 }, l10 = V > 0.001 ? Math.log10(V) : -3, near = L.z > -91 && L.z < WALL, on = F.state.on; this.free = (this.free ?? 0) + ((on ? 0 : 1) - (this.free ?? 0)) * (1 - Math.exp(-dt / 0.4)); this.say = (this.say ?? 0) + ((e.sub > 0 ? 1 : 0) - (this.say ?? 0)) * (1 - Math.exp(-dt / 0.5)); const dip = -1.5 - 2 * this.say, put = (n, l, q, x = {}) => S.put(n, l, q, { wet: -2, ear3d: false, ...x });
    const run = V > 0.045, tone = (n, l, q, x, id) => S.hum(n, { id: id || '', lp: 18000, wet: x.wet ?? -3 })?.set(run ? l + dip : -99, q, { ...o, f: cut, rate: Math.max(0.05, V) });
    tone('fanair', -17 + 42 * l10, p, {}); tone('fantone', -17 + 28 * l10, p, { wet: -1 }); tone('motor', -27 + 16 * l10 + this.free * 11, MOTOR, {});      // left alone it can be heard falling, which the wind of it hides while it runs
    // as the belts lose their pull they begin to slap; and there are two speeds at which everything that is loose joins in
    tone('belt', -31 + 13 * l10 + 5 * sm(0.55, 0.16, V), MOTOR, {}); tone('rattleF', -39 + 12 * l10 + 11 * Math.exp(-(((V - 0.36) / 0.12) ** 2)) + 7 * Math.exp(-(((V - 0.72) / 0.06) ** 2)), P(p.x, 1.9, p.z - 0.3), {});
    S.hum('mains', { lp: 18000, wet: -4 })?.set(on ? -35 + 12 * (1 - V) ** 2 : -99, MOTOR, { loss, f: cut, tau: 0.012 });
    // through the opening beside it, once he is behind the wall
    S.hum('fanair', { id: 'gap', lp: 18000, wet: -3 })?.set(run && L.z > WALL && L.z < -77.9 ? -30 + 44 * l10 + dip : -99, OPEN, { loss: 0, f: 3200, rate: Math.max(0.05, V), tau: 0.07 });

    // one blade after the other, when they can be counted
    const n = Math.floor(F.state.ang * 10 / (Math.PI * 2)); if (this.pass !== null && n !== this.pass && V < 0.20 && V > 0.0015) { const k = sm(0.20, 0.12, V); put('whoosh', -33 + 20 * Math.log10(Math.min(1, V / 0.12)) + 20 * Math.log10(Math.max(0.05, k)), P(p.x + U(-0.4, 0.4), p.y, p.z), { rate: 0.62 + Math.min(1, V / 0.12) * 0.5, vary: 1.5 }); if (Math.random() < 0.10 + 0.14 * sm(0.03, 0.12, V)) put('slap', -35 + 30 * (V - 0.05), P((p.x + MOTOR.x) / 2, 1.0, MOTOR.z), { rate: U(0.86, 1.05) }); if (V < 0.07 && Math.random() < 0.5) put('ball', -41 + 40 * V, P(p.x, p.y, p.z - 0.5), { rate: 0.7 + V * 6 }); } this.pass = n;
    // it rocks back, and forward, and lies still
    if (!on && V < 0.004) { const q = Math.floor(F.state.settle * 3.1 / Math.PI + 0.5); if (F.state.settle > 0 && q !== this.rock && q > 0 && q < 4) put('ball', -42 - q * 4, P(p.x, p.y, p.z - 0.5), { rate: 0.58 - q * 0.05 }); this.rock = q; this.stop += dt; } else { this.stop = 0; this.rock = 0; }
    // iron that was warm
    if (!on && V < 0.05 && this.stop < 60 && near && due(T, 'cool', dt, () => U(2, 7) * (1 + this.stop / 25))) S.put('chain', -50, P(MOTOR.x + U(-0.3, 0.3), 0.7, MOTOR.z), { rate: U(0.6, 0.85), wet: -4 });

    // the handle, and what the current does when it is taken away
    const Lv = F.lever, k = Lv.k, s = (k - (this.lk ?? k)) / Math.max(dt, 1e-3), h = Lv.hand; this.lk = k; if (Math.abs(s) > 0.10 && due(T, 'jaw', dt, () => U(0.16, 0.34) / Math.min(1.6, Math.abs(s) + 0.3))) put('squeak', -37, h, { rate: U(0.66, 0.8), lp: 2600 });
    if (this.on !== null && on !== this.on) { S.put('arc', on ? -25 : -19, P(BOARD.x, 1.5, BOARD.z), { wet: -2, vary: 0 }); S.put('knife', on ? -24 : -22, h, { wet: -3, vary: 0, delay: 0.01 }); for (const [t, l] of on ? [[0.09, -20]] : [[0.05, -21], [0.19, -29]]) S.put('contact', l, P(BOARD.x, 1.0, BOARD.z + 0.3), { delay: t, wet: -2, vary: 0.5, rate: on ? 0.94 : 1.03 }); if (on) for (let i = 0; i < 4; i++) S.put('squeak', -25 - i * 2, MOTOR, { delay: 0.16 + i * 0.34, rate: 1.5 - i * 0.08, wet: -3 }); } this.on = on;
    if (k < 0.012 && (this.end ?? 1) >= 0.012 && near) S.put('knife', -25, h, { wet: -3, rate: 0.84, vary: 0, off: 0.15 }); this.end = k;

    // the strips in the opening
    const q = V; if (inside && q > 0.22 && due(T, 'strip', dt, () => U(0.10, 0.5) / (q + 0.1))) S.put('strip', -38 + 12 * Math.log10(q), P(OPEN.x + U(-0.4, 0.4), U(0.6, 1.9), WALL), { wet: -3, rate: U(0.85, 1.15) });
    for (const [n2, b] of [['me', this.g.hero.b], ['mate', this.g.mate.b], ['irena', this.g.people.irena?.b]]) { if (!b?.group.visible) continue; const d = Math.abs(b.pos.z - WALL) < 0.34 && b.pos.x < C - 0.6; if (d && !this.was[n2]) for (let i = 0; i < 4; i++) S.put('strip', n2 === 'me' ? -28 : -31, n2 === 'me' ? null : P(b.pos.x, 1.2, b.pos.z), { delay: i * U(0.07, 0.13), to: n2 === 'me' ? 'foley' : 'world', wet: -5, pan: i % 2 ? 0.4 : -0.4, rate: U(0.85, 1.1) }); this.was[n2] = d; }
  }

  // ---- the yellow cloth, the hand wheels and what is in the last of them
  pipes(dt, A, V, L) {
    const { S, T } = this, crawl = L.z < -90.6; A.ducts.forEach((d, i) => {
      const m = d.m[i === 0 && L.z < WALL ? 1 : 0], o = m.userData, at = o.at(o.len * (i === 0 ? 0.35 : 0.5)), p = P(at.x + C, at.y, at.z), was = this.d[i] ?? d.k; this.d[i] = d.k; if (Math.abs(p.z - L.z) > 9 || this.age < 1.5) return; const loss = (p.z > WALL) !== (L.z > WALL) ? 9 : 0;
      for (const [q, l, r] of [[0.84, -33, 1.1], [0.55, -27, 0.95], [0.22, -32, 0.82]]) if (was >= q && d.k < q) S.put('sag', l - loss, p, { rate: r * U(0.94, 1.06), wet: -2, delay: i * 0.05 }); if (was < 0.42 && d.k >= 0.42) S.put('fill', -24 - loss, p, { wet: -2, delay: i * 0.06, rate: U(0.9, 1.05) });
      if (i === 0 || i === 2) { const f = d.k * (0.45 + 1.4 * (1 - Math.min(1, d.k))) * sm(0.02, 0.25, V) * (1 - sm(0.97, 1.0, d.k) * 0.6); S.hum('flutter', { id: i, wet: -4 })?.set(f > 0.03 ? (L.z > -77.9 ? -40 : -35) + 20 * Math.log10(f) - loss : -99, p, { rate: 0.75 + 0.4 * V, tau: 0.1, loss: 0 }); }
    });
    // in the crawlway it runs at his shoulder, all the way
    const zz = Math.max(-97, Math.min(-91.3, L.z)); S.hum('pink', { id: 'crawl', bp: 620, q: 0.5, wet: -8 })?.set(crawl && V > 0.05 ? -44 + 32 * Math.log10(V) + (Math.abs(((L.z * 0.83) % 1) - 0.5) < 0.1 ? 2 : 0) : -99, P(cx(zz) - 0.44, 1.27, zz), { f: 260 + 420 * V, tau: 0.12, loss: 0 });
    S.hum('fantone', { id: 'duct', lp: 240, wet: -6 })?.set(crawl && V > 0.05 ? -39 + 38 * Math.log10(V) : -99, P(cx(zz) - 0.44, 1.27, zz), { rate: Math.max(0.1, V), tau: 0.1, loss: 0 });
    // a dry thread: it is heard in hand's breadths, and it groans the lower the harder it goes
    A.fan.wheels.forEach((W, i) => { const a = W.k * 7 * Math.PI, q = this.w[i] ||= { a, n: 0, g: 0, h: 0 }, d = Math.abs(a - q.a), v = d / Math.max(dt, 1e-3); q.a = a; if (d > 1 || this.age < 1.5) return;      // at a new beginning things are only being put where they belong
      q.n += d; q.g += d; q.v = (q.v || 0) + (v - (q.v || 0)) * (1 - Math.exp(-dt * 8)); const hard = W.turn < 0.28 ? 1 : 0; if (q.n > Math.max(0.34 - hard * 0.12, q.v * 0.30)) { q.n = 0; S.put('thread', -27 + 7 * Math.log10(Math.max(0.05, Math.min(1, q.v / 2.5))) + hard * 5, W.centre, { rate: U(0.90, 1.08) * (hard ? 0.80 : 1), wet: -2 }); } if (q.g > Math.PI / 2) { q.g = 0; S.put('suit', -36, W.centre, { rate: 1.2, wet: -5 }); S.put('nailtap', -42, W.centre, { rate: 0.6, wet: -5 }); } });
    // it runs out of the collar, then it drips
    const W = A.fan.wheels[3]; if (S.squashed && S.squashed !== this.sq) { this.sq = S.squashed; this.bled = 1; this.bt = 0; } this.bt = (this.bt ?? 99) + dt; const own = W.bleed, b = own !== undefined ? own : this.bled * (this.bt < 1.2 ? sm(0.5, 1.2, this.bt) : Math.exp(-(this.bt - 1.2) / 9)); const c = W.centre, pour = P(c.x + 0.25, 0.25, c.z); S.hum('trickle', { wet: -3 })?.set(b > 0.05 && L.z > WALL ? -33 + 16 * Math.log10(b) : -99, pour, { tau: 0.2 }); if (b > 0.004 && b < 0.5 && L.z > WALL && due(T, 'bleed', dt, () => U(0.22, 0.6) / Math.sqrt(b + 0.05))) S.put('drop', -37, P(pour.x + U(-0.1, 0.1), 0.05, pour.z), { wet: -4 });
  }

  // ---- how three people get along a hole that was made for a pipe; and who is carrying a box
  people(dt, { hero, mate, L }, A) {
    const { S, T } = this, Q = this.g.people.irena, all = [[hero.b, 'a', hero.stoop, true], [mate.b, 'b', mate.b.crouchT], [Q?.b, 'c', Q?.stoop]]; for (const [b, k, st, own] of all) {
      if (!b?.group.visible || b.pos.z > -90.9) continue; const v = Math.hypot(b.vel.x, b.vel.z); if (v < 0.2) continue; const at = (x, y) => own ? null : P(b.pos.x + x, y, b.pos.z), to = own ? 'foley' : 'world', l = own ? -1 : 0, low = (st || 0) > 0.15 ? 1 : 0.45;
      if (due(T, k + 1, dt, () => U(0.45, 1.1) / low / (0.5 + v))) S.put('cloth', -35 + l, at(0, 1.4), { to, wet: -6, rate: U(0.95, 1.2), pan: U(-0.3, 0.3) });
      // the top of the back along the timber, and what it brings down
      if (low === 1 && due(T, k + 2, dt, () => U(0.9, 2.2))) { S.put('haul', -37 + l, at(0, 1.6), { to, wet: -6, rate: U(1.2, 1.45) }); S.put('crumbs', -45, P(b.pos.x, 0.1, b.pos.z), { delay: 0.3, wet: -6 }); }
      // the left shoulder on the cloth of the pipe: it gives, and comes back
      if (due(T, k + 3, dt, () => U(0.8, 2.4))) S.put('sag', -36 + l, at(-0.35, 1.3) || P(L.x - 0.35, 1.25, L.z), { to, wet: -8, rate: U(1.3, 1.6), off: 0.05 });
    } void A;
  }
  // tubes, and the tap
  lamps(dt, L, V) {
    const { S, T } = this, K = this.g.stage.keys.lamps, med = L.z > -79; for (const [n, l] of [['med', -46], ['wait', -48], ['tools', -50]]) { const q = (this.k ||= {})[n] ??= K.find((k) => k.l?.n === n); if (!q) continue; const near = Math.abs(q.p.z - L.z) < 9 && (n === 'tools' ? L.z < WALL && L.z > -91 && V < 0.3 : med); S.hum('ballast', { id: n, wet: -5 })?.set(near ? l + db(q.on ?? 1) : -99, q.p, { tau: 0.02 }); }
    if (L.z > -79 && L.z < -64 && due(T, 'tap', dt, () => U(1.5, 3.4))) S.put('plink', -36, TAP, { wet: -1, vary: 2 });
    if (L.z < WALL && L.z > -91 && V < 0.3 && due(T, 'raise', dt, () => U(1.9, 4.6))) S.put('drop', -37, P(RAISE.x + U(-0.2, 0.2), 0.1, RAISE.z + U(-0.2, 0.2)), { wet: 0, vary: 2 });
  }

  // what he had in his pockets: whoever takes it out is told here what it is
  what(p) { for (const [n, o] of Object.entries(this.own || {})) if (o?.position && Math.hypot(o.position.x - p.x, o.position.z - p.z) < 0.02) return n; return null; }
  // ---- his sleeve. What is wound round it comes off turn by turn: uCut.y says how much of it is left
  sleeve(dt) {
    const { S, g } = this, u = g.uCut, y = u.y, from = this.b0 ?? y; this.b0 = y; const A = g.stage.air; if (A.pocket && !A.pocket.told) { const f = A.pocket; (A.pocket = (...a) => this.own = f(...a)).told = true; }
    // and round it again
    if (y > from && y - from < 0.1 && u.x > 1.5) { this.up = (this.up ?? 0) + y - from; if (this.up > 0.01 && !(S.c.currentTime < this.wound)) { this.wound = S.c.currentTime + 2; const p = g.mate.b.boneWorld('ftwR', this.v2 ||= g.mate.b.pos.clone()), q = P(p.x, p.y, p.z); S.put('tape', -31, q, { wet: -4, vary: 1 }); S.put('cloth', -42, q, { delay: 0.9, wet: -6, rate: 1.2 }); } return; } this.up = 0;
    if (!(y < from && from - y < 0.2 && u.x > 1.5)) { this.un = 0; return; } this.un += from - y; if (this.un < 0.02) return; if (!this.peeled || S.c.currentTime > this.peeled) { const p = g.mate.b.boneWorld('ftwR', this.v2 ||= g.mate.b.pos.clone()), e = S.peel(P(p.x, p.y, p.z), 0.8 + 0.5 * (1 - y)); this.peeled = S.c.currentTime + (e ? e.s.buffer.duration * 0.72 : 0.6) + U(0.10, 0.34); if (Math.random() < 0.5) S.put('cloth', -40, P(p.x, p.y, p.z), { delay: U(0.3, 0.6), wet: -6, rate: 1.2 }); }
  }
  // paper on a couch, when somebody sits down on it or cannot sit still
  couch(dt) { const { S, T, g } = this, s = g.mate.sat; if (!s || s.x === undefined || !s.k) { this.seat = 0; return; } const p = P(s.x, 0.66, s.z); if (!this.seat && s.k > 0.55) { this.seat = 1; S.paper(1.9, p); S.put('cloth', -32, p, { wet: -4, rate: 0.9 }); S.put('chain', -44, P(s.x, 0.3, s.z), { delay: 0.12, rate: 0.6 }); S.put('crinkle', -40, p, { delay: 0.55, wet: -5, rate: 0.9 }); } else if (this.seat && due(T, 'fidget', dt, () => U(5, 13))) S.paper(0.5, p); }

  // ---- on the way there: doors of planks, the telephone and its cord, the box she will not put down, the lamp that hangs by one end
  small(dt, { L }) {
    const { S, T, was } = this, up = this.g.stage.up, D = up.doors, st = this.g.story; for (const n of ['hatch', 'crawl', 'med', 'back', 'racks']) { const d = D[n]; if (!d) continue; const t0 = was['d' + n]; was['d' + n] = d.t; if (t0 === undefined || t0 === d.t || Math.abs(d.t - d.k) < 0.3 || (S.doorAsk ?? null) !== null || (n === 'racks' && !st.rev)) continue; const e = d.o.position, T1 = 3 / (d.rate ?? 2.6), p = P(e.x + 0.3, 1.0, e.z); if (d.t) S.plank(p, true, n === 'med' ? 0.8 : n === 'hatch' ? 1.1 : 1); else { S.put('plank', -33, p, { rate: 0.9, off: 0.14, wet: -3 }); S.put('shut', -27 - (T1 > 4 ? 4 : 0), p, { delay: T1 * 0.82, wet: -3 }); } }
    const ph = up.phone?.set, near = (p, d) => Math.abs(p.z - L.z) < d; if (ph?.visible && near(ph.position, 6)) { const p = ph.position, o = was.ph, v = o ? Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) / Math.max(dt, 1e-3) : 0; was.ph = P(p.x, p.y, p.z); if (v > 0.16 && v < 6 && due(T, 'cord', dt, () => U(0.30, 0.8) / (0.5 + v))) S.cord(P(p.x, p.y - 0.15, p.z), 0.6 + Math.min(1, v)); } else was.ph = null;
    const bx = up.blank; if (bx?.visible && near(bx.position, 7)) { const p = bx.position, o = was.bx, v = o ? Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) / Math.max(dt, 1e-3) : 0; was.bx = P(p.x, p.y, p.z); if (v > 0.03 && v < 5) { if ((this.rest ?? 0) > 0.5) S.carton(p, 1); this.rest = 0; if (v > 0.35 && due(T, 'box', dt, () => U(1.1, 3.2))) S.carton(p, 0.28); } else if (v < 0.03) this.rest = (this.rest ?? 0) + dt; } else { was.bx = null; this.rest = 0; }
    const F = this.g.stage.fallen; if (F?.on && near(F.o.position, 9)) { S.hum('ballast', { id: 'loose', wet: -6 })?.set(-45 + db(F.now ?? 1), F.k.p, { tau: 0.006, rate: 1 }); if (F.dip !== was.dip && Math.random() < 0.75) S.put('relay', F.dip ? -41 : -38, F.k.p, { rate: U(1.5, 2.1), wet: -8 }); was.dip = F.dip; const a = Math.hypot(F.vx, F.vz), s = Math.sign(F.vx * 2 + F.vz); if (s !== was.sw && a > 0.02) { was.sw = s; S.put('chain', -45 + 12 * Math.log10(Math.min(1, a / 0.25) + 0.05), P(F.o.position.x, F.o.position.y, F.o.position.z), { wet: -6, rate: U(0.9, 1.1) }); } } else S.hum('ballast', { id: 'loose', wet: -6 })?.set(-99);
  }
}
