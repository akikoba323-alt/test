// Who is heard, and from where. Reads the game every frame and gives a voice to what moves in it: feet, lungs,
// soldiers' straps, the ones behind the doors, the air in the yellow duct. The story asks for the events; everything
// that goes on by itself is here, so that what is seen and what is heard cannot drift apart.
import { cx, UP, AIR, LEVELS, H } from '../../mine/line.js';
import { CELLS, DUCT } from '../../mine/drift.js';
import { ductUp } from '../../mine/upper.js';
import { Further, ROOMS, FLOOR } from './further.js';
import { Airless } from './airless.js';

const U = (a, b) => a + (b - a) * Math.random(), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, P = (x, y, z) => ({ x, y, z }), low = (z) => H - 0.40 - Math.sin(((z / 2.4) % 1) * Math.PI) * 0.07;
// how long something has to wait for its next turn
const due = (o, k, dt, next) => { o[k] = (o[k] ?? next() * Math.random()) - dt; if (o[k] > 0) return false; o[k] = next(); return true; };

const SHE = new Set(['record', 'fan', 'med']);

export class Around {
  constructor(g, S) {
    this.g = g; this.S = S; this.T = {}; this.feet = new Map(); this.was = {}; this.ear = 0; this.air = 1; this.gap = 0; this.held = 0; this.eff = 0.12; this.meff = 0.15; this.crowd = 0; this.dead = new Map(); this.lungs = { t: 0.6, out: false }; this.mlungs = { t: 1.1, out: false }; this.sub = 0; this.stir = 0;
    this.more = new Further(g, S); this.low = new Airless(g, S); S.walls = (p, L) => this.walls(p, L); S.what = (p) => this.what(p);
    // whoever is on the radio is heard as a radio, whatever the subtitle says
    const say = g.ui.say; g.ui.say = (who, text, sec) => { this.said(who, sec); return say.call(g.ui, who, text, sec); };
  }
  said(who, sec) { this.sub = sec; if (who !== '無線') return; const q = this.nearest(14) || P(cx(this.g.hero.pos.z), 1.3, this.g.hero.pos.z - 2); q.y += 0.2; this.S.squelch(q); this.rad = { t: sec, q }; }

  // ---- what stands between: doors that are shut, and rock
  walls(p, L) {
    let db = 0, lp = 20000; if (Math.abs((p.y ?? 1.2) - L.y) > 5) { db += 14; lp = 700; }
    if (p.z > 0 !== L.z > 0) return { db: db + 40, lp: 300 };
    if (L.z < 0) for (const d of Object.values(this.g.stage.up.doors)) { const z = d.o.position.z; if ((z - L.z) * (z - p.z) >= 0) continue; const s = 1 - sm(0.02, 0.5, Math.abs(d.k)); db += 11 * s; lp = Math.min(lp, 20000 * (0.05 + 0.95 * (1 - s))); }
    // the wall the fan sits in has an opening beside it, with strips
    if (L.z < AIR && p.z < AIR && (p.z + 84.05) * (L.z + 84.05) < 0) { db += 6; lp = Math.min(lp, 2200); }
    return { db, lp };
  }
  // which of the small things on the table this is
  what(p) { for (const [n, o] of Object.entries(this.g.stage.up.items)) if (o.position === p || (Math.abs(o.position.x - p.x) < 0.02 && Math.abs(o.position.z - p.z) < 0.02)) return n === 'pouch' ? 'paper' : n; return this.more.what(p); }
  // the soldier nearest to you
  nearest(r, pick) { const T = this.g.stage.troops, L = this.S.L, N = this.g.stage.ps.length, near = []; let q = null, m = r; for (let i = 0; i < N; i++) { const k = i * 4, x = T.A[k], y = T.A[k + 1], z = T.A[k + 2], d = Math.hypot(x - L.x, y + 1.2 - L.y, z - L.z); if (d > r || (z < 0) !== (L.z < 0.2) || Math.abs(y - L.y + 1.6) > 7) continue; near.push(i); if (d < m) { m = d; q = P(x, y + 1.2, z); } } if (pick && near.length) { const k = near[(Math.random() * near.length) | 0] * 4; return P(T.A[k], T.A[k + 1] + 1.15, T.A[k + 2]); } return q; }

  update(dt) {
    const { g, S, T } = this, { hero, mate, attack: K, story: st, stage, people: Q, camera: cam } = g, m = cam.matrixWorld.elements, c = cam.position, L = { x: c.x, y: c.y, z: c.z, rx: m[0], ry: m[1], rz: m[2], ux: m[4], uy: m[5], uz: m[6], bx: m[8], by: m[9], bz: m[10] }, z = hero.pos.z, below = z > 0, sp = Math.hypot(hero.b.vel.x, hero.b.vel.z), mask = hero.fit === 1, C = st.clinch; S.L = L; this.sub = Math.max(0, this.sub - dt);
    if (this.run !== st.run && (this.was.cp !== st.cp || st.tries !== this.was.tries || S.silent)) this.again(); this.run = st.run;
    const next = st.next, listening = !!next && !next.open && hero.locked && !!hero.pose && !st.shot?.cut; if (listening && !this.was.lis) { S.put('lid', -38, null, { rate: 1.1, to: 'inner', wet: -14 }); S.put('suit', -42, null, { wet: -14 }); this.held = 0; } this.was.lis = listening; this.ear += ((listening ? 1 : 0) - this.ear) * (1 - Math.exp(-dt / (listening ? 0.45 : 0.10))); if (this.ear < 0.004) this.ear = 0;
    const hush = below ? st.hushK : 1, stale = below ? this.low.e : 0, still = this.still = below && stale < 0.5 && (stage.quiet > 0 || st.hushK < 0.5), zone = z > 0 || z < UP + 30 ? sm(-48.5, -50.5, z) || (below ? 1 : 0) : sm(-48.5, -50.5, z), far = z < AIR + 0.8;
    // how much is at stake: the company on a working day, the count, and the minutes when it all comes down
    const tense = g.ductUp.want > 0.1 && !below ? 1 : z < 0 ? (st.ride || st.cp === 'fan' ? 0.55 : st.rev || st.cp === 'down' ? 0.35 : 0) : stale > 0.5 ? 0.5 : st.cp === 'lower' ? (next?.n === 18 || stage.quiet ? 1 : 0.6) : st.cp === 'walk' ? 0.5 : 1, loud = st.prowl && (st.prowl.st === 'hunt' || st.prowl.st === 'seen' || C); S.tripod = K.burst > 0; S.update(dt, { L, zone, rooms: far ? ROOMS(L.z) : undefined, ear: this.ear, tense: loud ? 1 : tense });
    this.gap = Math.max(0, this.gap - dt, S.lulled || 0); S.lulled = 0; this.events(dt, { z, st, K, stage, C, L }); this.grip(C, dt); if (st.calling) this.rang = true;
    // the telephone has stopped, and the whole checkpoint listens for what comes next
    this.hung = (!!this.rang && !st.calling && st.cp === 'gate' && st.hushK === 0) || this.more.dead; this.loose(st.prowl, dt, L); const quiet = still || this.gap > 0 || listening || this.hark || this.hung;

    this.walk(dt, { hero, mate, K, Q, stage, mask, sp, z }); this.breathe(dt, { hero, mate, mask, still, listening, C, L });
    this.more.update(dt, { L, z, hero, mate, sub: this.sub }); this.low.update(dt, { L, z, quiet, sub: this.sub }); this.ducts(dt, { below, hush, K, L, z, stale }); this.rooms(dt, { z, st, next, listening, still, C, L, below }); this.others(dt, { quiet: quiet || stale > 0.5, still, Q, L, z, below, stage, mate }); this.ground(dt, { quiet, st, L, z, below, stage });
    // the cage
    // between the two chapters: the picture is gone, and under the number the cage is already on its way up
    const nobody = hero.b.group.visible === false; if (nobody && st.fade === 1) { if (!this.dark) this.gap = 12; this.dark = (this.dark || 0) + dt; this.early = 0.85 * sm(5.0, 9.0, this.dark); } else { if (this.dark > 5) this.gap = 0; this.dark = 0; this.early = Math.max(0, (this.early || 0) - dt * 0.34); }
    const v = Math.abs(g.ground.lift - (this.was.lift ?? g.ground.lift)) / dt; this.was.lift = g.ground.lift; this.ride = (this.ride ?? 0) + (Math.max(this.early, st.ride ? Math.min(1.1, v > 20 ? this.ride : v) : 0) - (this.ride ?? 0)) * (1 - Math.exp(-dt * 2.2)); const E = this.low.up, r = E ? E.v : this.ride, soft = st.cp === 'down' ? 1 + 0.6 * (this.low.pass || 0) : 0; S.hum('shaft', { to: 'bed', wide: true, wet: -8 })?.set(r > 0.02 ? -29 + 12 * Math.log10(r) - 7 * soft - (E ? 9 + E.loss : 0) : -99, null, { rate: 0.7 + 0.35 * r, tau: 0.25 }); S.hum('winch', { to: 'bed', wet: -3 })?.set(r > 0.02 ? -40 + 14 * Math.log10(r) - 2 * soft + (E ? 7 : 0) : -99, E ? E.p : P(L.x, L.y + 3, L.z + 0.6), { rate: 0.5 + 0.55 * r, tau: 0.3, loss: E?.loss, deep: E?.deep });
    // the weight of the place. Under a line of talk it makes room
    const dr = st.drone * (this.gap > 0 || C ? 0.25 : 1) * (still ? 0.1 : 1) * (1 - 0.7 * stale); this.dr = (this.dr ?? 0) + (dr - (this.dr ?? 0)) * (1 - Math.exp(-dt / (dr < (this.dr ?? 0) ? 0.5 : 1.8))); S.hum('dread', { to: 'bed', wide: true, wet: -20 })?.set(this.dr > 0.02 ? -37 + 11 * Math.log10(this.dr) - (this.sub > 0 ? 2 : 0) : -99, null, { tau: 0.3 });
    this.was.cp = st.cp; this.was.tries = st.tries; void T;
  }
  // a new beginning: nothing that was going on goes on
  again() { this.T = {}; this.gap = 0; this.dead.clear(); this.feet.clear(); this.air = 1; this.eff = this.meff = 0.12; this.was = { }; this.more.again(); this.low.again(); this.rad = null; this.pr = null; this.hark = this.hung = this.rang = false; this.first = new Set(); this.S.line(false); this.S.torn = null; }

  // ---- things that happen once, seen from here
  events(dt, { z, st, K, stage, C, L }) {
    const { S, was } = this, first = this.first ||= new Set();
    // a door was asked for: it is the one whose leaf has just been told to move
    for (const [n, d] of Object.entries(stage.up.doors)) { const t0 = was['d' + n]; was['d' + n] = d.t; if (S.doorAsk !== undefined && S.doorAsk !== null && t0 !== undefined && t0 !== d.t) { this.leaf(d); S.doorAsk = null; } } if (S.doorAsk !== undefined && S.doorAsk !== null && S.c.currentTime - S.doorAsk > 0.1) { S.doorAsk = null; S.put('bolt', -26, null, {}); S.put('slam', -24, null, { delay: 1.6, wet: -1 }); }
    // the folding gate says so by itself whenever it moves
    if (was.gate !== undefined && was.gate !== stage.gateT && Math.abs(stage.gateK - stage.gateT) > 0.3) { const cg = stage.cage.root.position; S.gate(P(cx(cg.z + 1.05), 1.2 + cg.y, cg.z + 1.05)); } was.gate = stage.gateT;
    // the seam goes, and the whole tunnel holds its breath until one of them has hold of you
    if (S.torn && S.torn !== was.torn && z > 0) this.gap = 4.5; was.torn = S.torn; if (C && !was.C) { this.gap = 0; this.stir = 2.4; for (let i = 0; i < 3; i++) S.put('rattle', -19, this.bars(CELLS[5]), { delay: i * 0.16, wet: -2 }); } was.C = !!C;
    // the turn into the first open room: they were loud, and now they have all seen you
    if (st.cp === 'lower' && st.next?.n === 16 && z > 17.9 && !first.has(16)) { first.add(16); this.gap = 2.3; } if (was.gap > 0 && !this.gap && first.has(16) && !first.has('16b') && z < 25) { first.add('16b'); this.stir = 2.6; const r = CELLS[2]; S.press(-4, 0.3, 0.6); S.put('snarl', -19, this.bars(r), { wet: -3, rate: 0.9 }); for (let i = 0; i < 4; i++) S.put('rattle', -20, this.bars(r), { delay: 0.12 + i * 0.21, wet: -2 }); } was.gap = this.gap;
    // the running starts: everything that held its breath lets go at the same moment
    if (st.cp === 'run' && was.cp === 'fall') { this.gap = 0; this.stir = 3; S.lulled = 0; S.press(-3, 0.2, 0.4); const r = CELLS[5]; for (let i = 0; i < 5; i++) S.put('rattle', -17, this.bars(r), { delay: 0.03 + i * 0.15, wet: -1 }); for (const q of K.z) if (q.alive) S.put('snarl', -15, P(q.pos.x, 1.3, q.pos.z), { delay: U(0, 0.25), wet: 0, rate: U(0.9, 1.1) }); S.put('blow', -16, null, { to: 'big', wet: -6 }); }
    // all the red lamps, and the horn that belongs to them
    if (stage.alarm > 0.8 && S.c.currentTime > (S.horned ?? 0) + 2.9) S.klaxon(1);
    // the radio lets go of the line
    if (this.rad && (this.rad.t -= dt) <= 0) { S.squelch(this.rad.q, true); this.rad = null; }
    for (const q of K.z) { const o = this.dead.get(q) || { st: 'off', t: 0 }; this.dead.set(q, o); o.t += dt; if (o.st !== q.st) { const head = P(q.pos.x, 1.4, q.pos.z); if (q.st === 'rise') { S.put('rasp', -25, P(q.pos.x, 0.6, q.pos.z), { rate: 0.78, wet: -4, vary: 0 }); o.next = 0.95; } else if (q.st === 'rush') { S.put('snarl', -16, head, { wet: -3, vary: 1, rate: 1.05 }); o.next = U(0.6, 0.9); } else if (q.st === 'chase' && o.st !== 'rush') { S.put('snarl', -18, head, { wet: -3 }); o.next = U(0.5, 0.9); } else if (q.st === 'reel') { S.put('rasp', -20, head, { rate: 1.1 }); o.next = 0.9; } else if (q.st === 'dead') { o.fell = false; S.put('bite', -27, head, { rate: 1.25, wet: -4 }); } o.st = q.st; o.t = 0; }
      if (q.st === 'dead' && !o.fell && o.t > 0.15) { const y = q.b.b.head ? q.b.b.head.matrixWorld.elements[13] : 0; if (y < 0.55 || o.t > 1.3) { o.fell = true; S.body(P(q.pos.x, 0.2, q.pos.z)); } } }
    void L;
  }
  // two bodies locked together: every time its weight comes in, every time he throws it back, and the rock behind him
  grip(C, dt) {
    const { S } = this, G = C?.z.lock; if (!G) { this.lu = null; this.hv = 0; return; } const q = G.lu, m = P((G.H.pos.x + G.Z.pos.x) / 2, 1.25, (G.H.pos.z + G.Z.pos.z) / 2);
    if (q?.hit && this.lu !== q) { this.lu = q; S.put('bangS', -27 + q.a * 4, m, { rate: 1.25, lp: 900, wet: -8 }); S.put('suit', -25, null, { to: 'foley', wet: -12, rate: 0.9 }); S.put('bite', -31 + q.a * 3, m, { rate: 1.35, wet: -8, lp: 5000 }); if (!this.lungs.out) this.lungs.t = Math.min(this.lungs.t, 0.05); }
    if (G.hv > this.hv + 5) { S.put('suit', -26, null, { to: 'foley', wet: -12, rate: U(1.05, 1.25) }); S.put('scuff', -28, P(G.H.pos.x, 0.05, G.H.pos.z), { wet: -4 }); this.lungs.out = true; this.lungs.t = Math.min(this.lungs.t, 0.04); } this.hv = G.hv;
    if (G.hit && !this.back) { S.put('bangS', -20, P(G.H.pos.x, 1.3, G.H.pos.z), { rate: 0.72, wet: -4 }); S.put('crumbs', -32, P(G.H.pos.x, 1.0, G.H.pos.z), { delay: 0.07 }); } this.back = G.hit; void dt;
  }
  // the one among the shelves. While it pulls its box it hears nothing but the box; then it stops, and so does everything else
  loose(p, dt, L) {
    const { S } = this, on = p && p.st !== 'off', o = this.pr ||= { st: 'off', t: 0, next: 0 }; this.hark = !!on && p.st === 'hark' && L.z < 0; if (!on) { o.st = 'off'; return; } const q = p.z.b, h = q.boneWorld('head', this.v3 ||= q.pos.clone()), head = P(h.x, h.y, h.z); o.t += dt;
    if (o.st !== p.st) { if (p.st === 'hark') { S.press(-9, 0.4, 0.6); S.put('cloth', -33, head, { rate: 0.8 }); o.next = U(1.1, 1.7); } else if (p.st === 'seen') { S.press(-9, 0.5, 0.5, true); S.put('snarl', -14, head, { wet: -1, rate: 0.94, vary: 1 }); } else if (p.st === 'hunt') o.next = 0.3; else if (p.st === 'drag' && o.st === 'hark') S.put('haul', -19, p.T, { rate: 0.8, wet: -1, ear3d: true }); o.st = p.st; o.t = 0; }
    o.next -= dt; if (o.next > 0) return;
    if (p.st === 'hunt') { S.put(Math.random() < 0.24 ? 'snarl' : 'rasp', p.dist < 2 ? -19 : -21, head, { wet: -3, rate: U(0.9, 1.12), ear3d: true }); o.next = U(0.62, 1.05); }
    // listening, it breathes through a throat that is not used any more: near it, that is all there is
    else if (p.st === 'hark') { S.put('rasp', -36, head, { wet: -6, rate: U(0.62, 0.70), vary: 1, ear3d: true }); o.next = U(1.5, 2.2); }
    else if (p.st === 'drag') { S.put('groan', -33, head, { wet: -4, rate: U(0.78, 0.9), vary: 2, ear3d: true }); o.next = U(3, 7); }
  }
  // how a steel leaf goes: the bars drawn, the pins, and the stop or the frame at the moment the picture shows it
  leaf(d) { const { S } = this, p = P(d.o.position.x, 1.2, d.o.position.z), T = 3 / (d.rate ?? 2.6), k = U(0.92, 1.05); if (d.t) { S.put('bolt', -23, p, { rate: 0.9 * k }); S.put('bolt', -26, p, { rate: 1.05 * k, delay: 0.13 }); S.put('hinge', -30, p, { delay: 0.22, rate: clamp(1.9 / T) * k, wet: -2 }); S.put('bangS', -24, p, { delay: T * 0.93, rate: 0.72, wet: -2 }); } else { S.put('hinge', -32, p, { rate: clamp(2.1 / T) * k, wet: -2 }); S.put('slam', -22, p, { delay: T * 0.80, rate: 0.95 * k, wet: -1, vary: 1 }); S.put('bolt', -25, p, { delay: T * 0.80 + 0.42, rate: 0.9 }); } }

  // ---- feet, and what is worn over them
  walk(dt, { hero, mate, K, Q, stage, mask, sp, z }) {
    const { S } = this, foot = (b, own, how, suit) => { for (const s of b.steps) { const q = b.pos.z; S.step(own ? null : s.pos, s.speed, (q > 0 && q < 2.6) || (q < UP + 2.6 && q > AIR), own, FLOOR(q) || (q < 0 && q > -31.5), how); if (s.speed > 0.5 && how !== 'dead') S.swish(own ? null : P(s.pos.x, 0.8, s.pos.z), s.speed, own, suit); } };
    foot(hero.b, true, null, mask); foot(mate.b, false, null, mate.fit === 1); for (const q of K.z) if (q.alive) foot(q.b, false, 'dead'); if (z < 0.5) for (const k in Q) if (Q[k].b.group.visible) foot(Q[k].b, false, 'shoe');
    // soldiers have no skeleton of their own here; they have a place, and it moves
    const A = stage.troops.A; for (const i in stage.going || {}) { const g = stage.going[i], k = i * 4, x = A[k], zz = A[k + 2], o = this.feet.get(i) || { x, z: zz, d: 0 }; this.feet.set(i, o); const d = Math.hypot(x - o.x, zz - o.z); o.x = x; o.z = zz; if (d > 1) continue; o.d += d; const run = g.v > 2, L = run ? 1.15 : 0.70; if (o.d > L) { o.d -= L; S.step(P(x, A[k + 1] + 0.05, zz), this.still ? Math.min(g.v, 0.9) : g.v, false, false, zz < 0 && zz > -31.5, 'boot'); } }
    // the ground is not where the foot thought it was
    const tr = hero.dread?.trip; if (tr && tr !== this.trip) { S.put('scuff', -24, null, { to: 'foley', wet: -4, rate: 0.9 }); S.put('saltRun', -24, null, { to: 'foley', wet: -4, delay: 0.24, rate: 0.85 }); S.put('suit', -28, null, { to: 'foley', wet: -12, delay: 0.1 }); this.lungs.out = false; this.lungs.t = 0.06; } this.trip = tr;
    // shoulder to the armour
    if (hero.sq > 0.4 && sp > 0.15 && due(this.T, 'scrape', dt, () => U(0.28, 0.55))) { S.put('suit', -36, null, { to: 'foley', wet: -10, rate: 0.8 }); S.put(Math.random() < 0.5 ? 'gear' : 'scuff', -38, null, { to: 'foley', wet: -8 }); }
    if (mate.sq > 0.4 && Math.hypot(mate.b.vel.x, mate.b.vel.z) > 0.15 && due(this.T, 'scrape2', dt, () => U(0.35, 0.7))) S.put('suit', -36, P(mate.pos.x, 1.2, mate.pos.z), { wet: -5, rate: 0.85 });
  }

  // ---- lungs: effort climbs in a second and a half and takes nine to leave
  breathe(dt, { hero, mate, mask, still, listening, C, L }) {
    // where there is nothing in the air, one is out of breath without having done anything
    const { S } = this, thin = below(L) * this.low.e, e = C ? 1 : Math.max(hero.b.effort, 0.36 * thin); this.eff += (e - this.eff) * (1 - Math.exp(-dt / (e > this.eff ? 1.5 : 9))); this.meff += (Math.max(mate.b.effort, 0.40 * thin) - this.meff) * (1 - Math.exp(-dt / (mate.b.effort > this.meff ? 2 : 10)));
    // with his ear on a door, and under the thing in the duct, he holds it for as long as he can
    const hold = (listening || still || this.hark) && this.eff < 0.6 && this.sub <= 0; this.held = hold ? this.held + dt : Math.max(0, this.held - dt * 0.7); const o = this.lungs; o.t -= dt; if (hold && this.held < 5.2 && !o.out) { o.t = Math.max(o.t, 0.25); o.pent = true; }
    if (hero.b.group.visible === false) o.t = Math.max(o.t, 0.5);      // he is not there
    if (o.t <= 0) { const soft = hold ? 7 : 0, k = this.eff; if (o.pent && !o.out) { o.pent = false; o.out = true; } const inh = !o.out; S.breath(inh, Math.max(0.05, k) - soft / 15, mask); o.out = inh; const a = mask ? (inh ? 1.25 - k * 0.62 : 1.5 - k * 0.8) : inh ? 1.2 - k * 0.5 : 1.45 - k * 0.6; o.t = (a + (inh ? 0.10 : 0.45 * (1 - k) + 0.08)) * U(0.9, 1.14); }
    const M = this.mlungs, vis = mate.b.group.visible && Math.abs(mate.pos.z - L.z) < 9; M.t -= dt; if (vis && M.t <= 0) { M.out = !M.out; const k = this.meff, h = mate.b.boneWorld('head', this.v ||= mate.b.pos.clone()); S.breath(M.out, k * (still || this.hark ? 0.5 : 1), mate.fit === 1, P(h.x, h.y - 0.05, h.z), 0.9); M.t = ((M.out ? 1.35 : 1.6) * (1 - k * 0.5) + (M.out ? 0.06 : 0.35 * (1 - k))) * U(0.9, 1.15); }
    // she has been breathing quietly for hours
    const I = this.g.people.irena, N = this.ilungs ||= { t: 0.9, out: false }; N.t -= dt; if (I?.b.group.visible && L.z < 0 && N.t <= 0 && Math.abs(I.pos.z - L.z) < 5 && (SHE.has(this.g.story.cp) || hero.b.group.visible === false) && this.g.story.fade < 1) { N.out = !N.out; const h = I.b.boneWorld('head', this.v ||= mate.b.pos.clone()); S.breath(N.out, this.more.dead ? 0.30 : 0.18, false, P(h.x, h.y - 0.05, h.z), 1.14); N.t = (N.out ? 1.15 : 1.75) * U(0.88, 1.15); }
  }

  // ---- the yellow duct. It breathes over everybody's head from the first room to the last; when something fills it, it stops
  ducts(dt, { below, hush, K, L, z, stale = 0 }) {
    const { S, g } = this, up = g.ductUp, full = below ? Math.max(K.duct.want > 0.1 ? 1 : 0, 1 - hush) : up.want > 0.1 ? 1 : this.hark ? 0.55 : this.hung ? 0.8 : 0, D = below ? K.duct : up, torn = typeof D.torn === 'number', zt = torn ? D.torn : 0, plant = this.g.stage.air?.fan.state.speed ?? 1; if (L.z < AIR) { this.air = plant; S.hum('brown', { to: 'bed', lp: 210, wet: -60 })?.set((L.z > -77.9 ? -57 : -51) + 9 * Math.log10(0.04 + plant), null, { tau: 0.5 }); S.hum('pink', { to: 'bed', bp: 1250, q: 0.55, wet: -9 })?.set(-99); S.hum('pink', { to: 'bed', bp: 430, q: 0.5, rate: 0.8, wet: -2 })?.set(-99); return; } this.air += ((1 - full) * sm(0.05, 0.6, plant) * (1 - stale) - this.air) * (1 - Math.exp(-dt / (full ? 0.55 : 2.6)));
    const zz = below ? Math.max(3, L.z) : Math.min(-1.6, L.z), y = below ? low(zz) : z < -50 ? low(zz + 60) : Math.min(2.7, ductUp(zz)), seam = Math.abs((((below ? zz : -zz - 0.3) + 1.2) % 2.4) - 1.2), a = this.air, l = -45 + 4 * Math.exp(-((seam / 0.45) ** 2)) + 20 * Math.log10(Math.max(0.003, a)) - (torn ? 9 : 0) - (this.ear * 4);
    S.hum('pink', { to: 'bed', bp: 1250, q: 0.55, wet: -9 })?.set(a > 0.02 ? l : -99, P(cx(zz) + 0.75, y, zz), { f: 900 + 500 * a + 300 * (1 - a) * (full ? 1 : 0), tau: 0.1 });
    // where it is torn the whole mine blows out of it; upstairs there is less of it left
    S.hum('pink', { to: 'bed', bp: 430, q: 0.5, rate: 0.8, wet: -2 })?.set(torn && hush > 0.5 ? (below ? -31 : -37) + 2.5 * Math.sin(g.time * 7.3) * Math.sin(g.time * 3.1) - (this.hark ? 9 : 0) : -99, P(cx(zt) + 0.75, below ? 2.6 : 2.3, zt), { tau: 0.08 });
    S.hum('brown', { to: 'bed', lp: 210, wet: -60 })?.set(-49 + 7 * Math.log10(0.05 + a) - 7 * stale, null, { tau: 0.5 });
  }

  // ---- the rooms. What a shut door lets through, what an open one does not hold back
  bars(c) { const z = c.z + U(-1.5, 1.5); return P(cx(z) + c.s * 2.55, U(0.9, 1.6), z); }
  rooms(dt, { z, st, next, listening, still, C, L, below }) {
    const { S, T, g } = this, hush = st.hushK, gone = this.gap > 0 || still; let o = null, near = 0; if (below) for (const c of CELLS) if (c.open) { const k = sm(15, 1.2, Math.abs(c.z - L.z)); if (k > near) { near = k; o = c; } }
    // at 18 there is nothing to hear, and that has to be true of the room next to it as well
    const mute = next?.n === 18 && !next.open && (listening || Math.abs(z - next.z) < 2.6) && !this.first?.has('18'); this.stir = Math.max(0, this.stir - dt * 0.55); const rage = Math.min(1, st.rage * (gone ? 0 : 1) + Math.min(1, this.stir) * 0.7), want = gone || mute ? 0 : 1; this.crowd += (want - this.crowd) * (1 - Math.exp(-dt / (want ? 0.5 : this.gap > 0 ? 0.16 : 0.5))); if (st.cp === 'lower' && st.rage > 0.4 && next?.n === 18) this.first?.add('18');
    const q = o ? P(cx(o.z) + o.s * 3.4, 1.3, o.z) : null, k = this.crowd * hush * near; S.hum('crowd', { to: 'bed', lp: 900, wet: -4 })?.set(k > 0.01 ? -24 + 14 * Math.log10(k) + rage * 5 - (this.sub > 0 ? 3 : 0) + (C ? 2 : 0) : -99, q, { f: 500 + near * near * 2600 + rage * 2200, tau: 0.16 });
    // one of them, and then another one
    if (o && near > 0.03 && want && due(T, 'moan', dt, () => U(0.5, 2.5) / (0.45 + near * 0.55 + rage * 1.5))) { const a = Math.random(), p = P(cx(o.z) + o.s * U(2.7, 5), U(1.1, 1.6), o.z + U(-1.7, 1.7)); if (a < 0.10 + rage * 0.35) S.put('snarl', -25 + rage * 3, p, { wet: -3, rate: U(0.8, 1.05) }); else S.put('groan', -25 + rage * 3 - (this.sub > 0 ? 3 : 0), p, { wet: -3, rate: U(0.80, 1.2) }); }
    if (o && near > 0.2 && want && due(T, 'body', dt, () => U(0.35, 1.6) / (0.6 + rage))) { const a = Math.random(); S.put(a < 0.55 ? 'scuff' : a < 0.8 ? 'cloth' : 'drag', -33, this.bars(o), { wet: -3 }); }
    if (o && near > 0.35 && want && due(T, 'bars', dt, () => U(2.5, 8) / (0.4 + rage * 2.6))) S.put('rattle', -26 + rage * 5, this.bars(o), { wet: -2, rate: U(0.9, 1.1) });
    // behind steel. The room you are about to count keeps still, and so does 14, always: it is listening to you
    if (below && !gone && !mute && !listening) for (const c of CELLS) { const d = Math.abs(c.z - L.z); if (c.open || d > 8 || c === next || (c.n === 14 && d < 7) || (c.n === 18 && !this.first?.has('18'))) continue; if (!due(T, 'c' + c.n, dt, () => U(5, 14) / (1 + rage))) continue; const a = Math.random(), p = P(cx(c.z) + c.s * 2.5, 1.3, c.z + U(-0.8, 0.8)); if (a < 0.55) S.put('groan', -20, p, { door: true, wet: -3, rate: U(0.78, 1.1) }); else if (a < 0.72) S.put('nail', -34, p, { lp: 2400, wet: -4 }); else if (a < 0.88) S.put('bangS', -30, p, { rate: U(0.8, 1), wet: -2 }); else S.put('scuff', -26, p, { door: true }); }
    // far along, where nobody goes any more, they are still at the doors
    if (below && !gone && !listening && !C && due(T, 'far', dt, () => U(14, 38))) { const zf = L.z > 50 ? 20 : U(54, 70), n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) S.put('bangH', -13, P(cx(zf) + 2.4, 1.3, zf), { delay: i * U(0.35, 0.8), wet: -1, lp: 1500 }); }
    // the ones that are out
    for (const [q2, a] of this.dead) { if (q2.st !== 'rush' && q2.st !== 'chase') continue; a.next = (a.next ?? 0.4) - dt; if (a.next <= 0) { const h = q2.b.boneWorld('head', this.v2 ||= q2.b.pos.clone()), d = q2.dist ?? 4; S.put(Math.random() < 0.24 ? 'snarl' : 'rasp', -21 + (d < 2 ? 3 : 0), P(h.x, h.y, h.z), { wet: -3, rate: U(0.9, 1.12), ear3d: true }); a.next = U(0.62, 1.05) * (d < 2 ? 0.8 : 1); } }
    void g;
  }

  // ---- everybody else: nobody in armour stands without a sound, and nobody at a desk does either
  others(dt, { quiet, Q, L, z, below, stage, mate }) {
    const { S, T } = this; if (!quiet && due(T, 'gear', dt, () => U(1.6, 6))) { const p = this.nearest(13, true); if (p) { S.put('gear', -36, p, { wet: -2, rate: U(0.85, 1.05) }); if (Math.random() < 0.35) S.step(P(p.x, p.y - 1.1, p.z), 1.0, false, false, p.z < 0 && p.z > -31.5, 'boot'); } }
    const s = this.g.story.supper, sup = this.sup = !!s && this.g.story.cp === 'mess'; 
    // what comes up through the floor is heard on the tables: everything on them answers for a moment
    if (sup && s.cover && !this.covered) for (let i = 0; i < 9; i++) { const zz = -25 - (i % 3) * 1.8; S.put('spoon', -24 - i * 0.7, P(cx(zz) - 1.5 + U(-0.4, 0.4), 0.8, zz), { delay: 0.03 + i * U(0.05, 0.09), wet: -2, rate: U(0.86, 1.2) }); } this.covered = !!s?.cover;
    if (!below) { if (sup && !(s.talk || s.cover || this.gap)) for (const k of ['man1', 'man2', 'woman1']) { const q = Q[k]; if (q?.act && q.b.group.visible && Math.abs(q.pos.z - L.z) < 14 && due(T, 'sp' + k, dt, () => U(1.6, 4.5))) { const h = q.b.boneWorld('handR', this.v ||= q.b.pos.clone()); S.put('spoon', -35, P(h.x, h.y, h.z), { wet: -2 }); } } const at = (k, n, l, next) => { const q = Q[k]; if (!q?.b.group.visible || q.still || Math.abs(q.pos.z - L.z) > 12 || !due(T, k, dt, next)) return; S.put(n[(Math.random() * n.length) | 0], l, P(q.pos.x, 1.0, q.pos.z), { wet: -3 }); }; at('woman1', ['lid', 'paper', 'cloth', 'shoe'], -37, () => U(3, 9)); at('man2', ['lid', 'paper', 'cloth'], -37, () => U(3.5, 10)); at('man1', this.sup ? ['spoon', 'lid', 'cloth'] : ['table', 'table', 'cloth'], -37, () => U(1.8, 7)); at('holt', ['paper', 'cloth'], -41, () => U(5, 12)); if (z > -9) at('irena', ['cloth', 'paper'], -44, () => U(4, 9)); }
    // he writes the number down
    if (mate.writeT > 0.15 && mate.write > 0.6 && due(T, 'pen', dt, () => U(0.10, 0.30))) { const h = mate.b.boneWorld('handR', this.v ||= mate.b.pos.clone()); S.put('pen', -38, P(h.x, h.y, h.z), { wet: -6 }); }
    void stage;
  }

  // ---- salt, lamps, and the mine settling on its props
  ground(dt, { quiet, st, L, z, below, stage }) {
    const { S, T, was } = this, q = st.quake; if (q > (was.q ?? 0) + 0.2) for (let i = 0; i < 2 + q * 3; i++) { const zz = L.z + U(-4, 4); S.put('crumbs', -38 + q * 5, P(cx(zz) + U(-2, 2), 0.1, zz), { delay: U(0.15, 1.6) }); } was.q = q;
    if (due(T, 'grain', dt, () => U(7, 21)) && !this.gap) { const zz = L.z + U(-5, 5); S.put('crumbs', below ? -44 : -50, P(cx(zz) + U(-2.3, 2.3), 0.1, zz), {}); }
    if (!quiet && below && due(T, 'settle', dt, () => U(26, 70))) S.put(Math.random() < 0.6 ? 'creak' : 'jack', -27, P(cx(L.z) + U(-2, 2), 2.8, L.z + U(8, 22) * (Math.random() < 0.5 ? -1 : 1)), { wet: 0 });
    // the lamps with a fault in them buzz, and tick when they catch again
    let b = null, bd = 6.5; stage.keys.lamps.forEach((k, i) => { const d = Math.hypot(k.p.x - L.x, k.p.y - L.y, k.p.z - L.z); if ((k.p.z > 0) !== (L.z > 0)) return; const on = k.on ?? 1, o = (this.lit ||= [])[i] ?? on; this.lit[i] = on; if (k.l?.n === 'arm' || k === stage.fallen?.k) return;      // a bulb makes no noise, and the one that hangs by one end speaks for itself (further.js)
      if (d < 9 && ((o < 0.5 && on > 0.7) || (o > 0.7 && on < 0.5)) && S.c.currentTime > (this.tick ?? 0)) { this.tick = S.c.currentTime + U(0.03, 0.09); S.put('relay', stage.flick > 0 ? -36 : -43, k.p, { rate: U(1.2, 1.7), wet: -3, to: stage.flick > 0.2 ? 'big' : 'world' }); } if (i % 7 === 3 && d < bd) { bd = d; b = k; } }); S.hum('ballast', { id: 'bad', wet: -6 })?.set(b && L.z > AIR && !this.gap && st.hushK * (below ? 1 : 0) + (below ? 0 : 1) > 0.5 ? -48 + 20 * Math.log10(Math.max(0.03, Math.min(1, b.on ?? 1))) : -99, b ? b.p : null, { tau: 0.02 });
    void z; void LEVELS; void DUCT;
  }
}
const below = (L) => (L.z > 0 ? 1 : 0);
const clamp = (v) => Math.max(0.7, Math.min(1.25, v));
