// The count. Jonah and Marcus go down to the lowest level and number what is kept there, room by room.
// Written as one script that waits on the player; nothing here ever cuts the picture away from them.
import * as THREE from 'three';
import { SECOND, second, stageSecond } from './second.js';
import { CELLS, cx, yawAt } from '../mine/drift.js';
import { damp, smooth, wrap } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';
import { ductY } from './attack.js';
import { startle } from '../actor/react.js';
import { dropBoard, haul, cower } from './fear.js';
import { above, stageAbove, shift, ORDER } from './above.js';
import { UP, CAGE } from '../mine/line.js';
import { act } from './acting.js';
import { FaceAct } from '../actor/faceact.js';
import { marks, Ramp } from '../actor/alive.js';

export const WHO = { 'イレーナ': 'irena', 'ホルト': 'holt', '女性職員': 'woman1' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cell = (n) => CELLS.find((c) => c.n === n), J = 'ジョナ', M = 'マーカス', G = '兵士', R = '無線';
const dur = (s) => Math.min(6, 1.05 + s.replace(/[…、。「」]/g, '').length * 0.118 + (s.match(/[…、。]/g)?.length || 0) * 0.16);

// ---- what the hands and the head do while he works
const ear = (s) => (b, k) => { // palms and one ear on a cold steel door
  const sn = Math.sin(b.yaw), c = Math.cos(b.yaw), A = b.add; A.hips = [7 * k, 0, 0]; A.sp1 = [6 * k, 0, 0]; A.sp2 = [6 * k, 8 * k, 0]; A.chest = [3 * k, 12 * k, 0]; A.neck = [4 * k, 30 * k, 4 * k]; A.head = [2 * k, 32 * k, 10 * k]; b.stand.R = [0.02 * k, -0.14 * k]; b.look.w = 1 - k; if (b.al) b.al.quiet = 0.7 * k; void s;
  for (const [h, x, y] of [['L', 0.25, 1.50], ['R', -0.20, 1.28]]) { const H = b.hand[h]; H.p.set(b.pos.x + c * x + sn * 0.37, y, b.pos.z - sn * x + c * 0.37); H.q = (H.q || new THREE.Quaternion()).setFromRotationMatrix(m4.makeBasis(vx.set(-sn, 0, -c).multiplyScalar(h === 'L' ? 1 : -1), vy.set(c * x * -0.4, -0.92, -sn * x * -0.4).normalize(), vz.crossVectors(vx, vy).normalize())); H.pole = null; H.w = k; H.grip = 0.06; }
};
const m4 = new THREE.Matrix4(), vx = V(), vy = V(), vz = V();
const wrap2 = (at) => { const o = { t: 0, a: new Ramp(0.6), n: 0, w: 0.25 }; return (b, k, dt) => { o.t += dt; o.w -= dt; if (o.w < 0) { const T = 0.46 + 0.08 * ((o.n * 7) % 3); o.n++; o.a.go(0.6 + o.n * 2.35, T); o.w = T + 0.14; } o.a.step(dt); const pull = Math.sin(Math.PI * o.a.u), A = b.add, w = o.a.x, s = Math.sin(b.yaw), c = Math.cos(b.yaw); A.sp2 = [12 * k, 0, 0]; A.chest = [(8 + 1.2 * pull) * k, -2.5 * pull * k, 0]; for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.q = null; H.pole = null; H.grip = i > 0 ? 0.55 + 0.12 * pull : 0.50 + 0.16 * pull; H.w = k; const q = i > 0 ? 0 : w; H.p.set(at.x + c * (i * 0.07 + Math.cos(q) * (i < 0 ? 0.06 : 0)) - s * 0.03, at.y + (i < 0 ? Math.sin(q) * 0.07 : -0.05), at.z - s * (i * 0.07 + Math.cos(q) * (i < 0 ? 0.06 : 0)) - c * 0.03); } }; };
const count = (st) => (b, k, dt) => { // a pencil that taps once for every head. The eyes are on the next one before the hand is, and rest at the end of a row
  st.t += dt; st.n = (st.n ?? 0.6) - dt; st.b = (st.b ?? 9) + dt; if (st.on && st.n < 0) { st.i = ((st.i ?? -1) + 1) % 13; const end = st.i === 12; st.n = end ? 0.85 : 0.29 + 0.13 * b.al.rnd() + (st.i === 5 ? 0.16 : 0); if (!end) st.b = -0.13; st.to = end ? 15 : 15 - st.i * 2.6; }
  st.s = damp(st.s ?? 15, st.to ?? 15, 7, dt); st.lo = damp(st.lo ?? 0, st.on ? 0 : 1, 1.8, dt); const A = b.add, beat = Math.exp(-(((st.b - 0.05) / 0.05) ** 2)), sweep = st.s, lo = st.lo, q = k * (1 - 0.45 * lo); A.uarmR = [(-62 - beat * 4) * q, 0, -4 * k]; A.farmR = [(-34 - beat * 8) * k - 22 * lo * k, sweep * 0.5 * q, 0]; A.handR = [-9 * beat * k, 0, 0]; b.hand.R.grip = 0.62; A.chest = [0, sweep * 0.25 * q, 0]; A.uarmL = [-12 * k, 0, 2 * k]; A.farmL = [-42 * k, 0, 0];
  b.look.yaw = -(st.on ? st.to ?? 15 : 0) * 0.018; b.look.pitch = 0.03;
};

const REST = { irena: 'focus', holt: 'stern', woman1: 'tired', man1: 'tired', man2: 'worry' }, HEAR = { worry: 'worry', fear: 'worry', sad: 'sad', angry: 'doubt', stern: 'focus', wry: 'warm', warm: 'warm', doubt: 'doubt' };
export class Story {
  constructor(g) { this.g = g; this.reset(); }
  reset(from = 'start') {
    this.cp = from; this.g.ground.zTop = undefined; this.prowl?.stop(); this.still = false; this.each = null; this.pull = false; this.g.mate.sat = null; this.g.mate.b.hipOff.set(0, 0, 0); for (const k of ['L', 'R']) this.g.mate.b.stand[k] = [0, 0]; this.g.hero.stoop = 0; for (const p of Object.values(this.g.people || {})) p.stoop = 0; this.rev = false; this.calling = null; this.clinch = null; this.hurt = 0; this.g.attack?.reset(); this.g.stage.reset(); this.blackRate = 1.5; this.g.mate.hurt = this.g.mate.show = 0; this.g.mate.pose = null; this.g.mate.lead = 1.5; this.g.uCut?.set(0, 0); this.g.mate.b.group.visible = true;
    const { hero, mate, stage, ground, cam, ui } = this.g; ui.clear(); this.black = 1; this.fade = 1; this.shot = null; this.lookAt = null; this.follow = 0; this.mode = null; this.slow = 0; this.queue = []; this.qT = 0; this.wait = 0; this.pr = null; this.heard = new Set(); this.drone = 0; this.rage = 0; this.quake = 0; this.open = 0.25; this.hushK = 1; this.next = null; this.aimAt = null;
    stage.gateT = stage.gateK = 0; stage.flick = 0; stage.power = 1; stage.quiet = 0; ground.shut = true; hero.locked = false; hero.auto = hero.pose = null; hero.light = false; hero.crouch = false; hero.b.place(cx(1.3) + 0.32, 0, 1.25, -0.1); mate.b.place(cx(1.98) - 0.60, 0, 1.98, 1.5); mate.goal = { z: 1.98, off: -0.60, yaw: 1.5, stay: true }; cam.side = cam.sideS = 1; hero.locked = true; mate.talk = 0; mate.writeT = 0; mate.lookAt = null; cam.first = true; cam.yaw = 0.16; cam.pitch = 0.02; cam.stage = 0; cam.shot = null; cam.idle = 0;
    this.timers = []; this.pen = null; this.turn = 0; hero.b.faceO = null; hero.talk = 0; for (const n of Object.values(this.g.people)) n.b.group.visible = false; const up = ORDER.includes(from), sec = SECOND.includes(from); if (sec) { stageSecond(this, from); this.shot = null; } else if (up) { stageAbove(this, from); this.shot = null; } else { hero.wear(1); mate.wear(1); hero.canLight = true; mate.noBoard = false; this.g.clip.visible = true; this.g.attack.gone = false; stage.home(CAGE, 0); ground.lift = 0; ground.zMin = undefined; ground.zLow = undefined; this.g.uCut.set(0.001, 1); hero.b.group.visible = true; if (from !== 'lower') this.place(from); }
    this.run = sec ? second(this, from) : up ? this.whole(from) : from === 'lower' ? this.script() : this.after(from); this.cond = null; this.started = false;
  }
  // faces of the people who are not talking: what they carry around with them, and what the moment does to them
  react(dt) {
    const g = this.g, C = this.clinch, F = (b) => (b.fa ||= new FaceAct(b.seed)), all = [[g.hero.b, 'tired'], [g.mate.b, 'tired'], ...Object.entries(g.people).filter(([, p]) => p.b.group.visible).map(([n, p]) => [p.b, REST[n] || 'flat'])];
    for (const [b, m] of all) F(b).rest(m); const q = this.quake || 0, hit = q > (this.q0 || 0) + 0.2; this.q0 = q;
    if (hit) { const k = Math.min(1, 0.25 + q * 0.75); startle(all.map(([b]) => b), this.shockAt, k); if (this.shockAt) g.stage.bang(this.shockAt, k); this.shockAt = null; }   // the body first, the face with it
    if (hit) for (const [b] of all) { const f = F(b); if (!f.talking) { f.feel('shock', 0.55 + (b.seed % 5) * 0.05, Math.min(1, 0.4 + q * 0.6)); f.next = ['worry', 3.2, 0.7]; } }
    for (const [b] of all) { const f = F(b); if (f.next && f.curT <= 0.02 && !f.talking) { f.feel(...f.next); f.next = null; } }
    const h = F(g.hero.b), n = g.attack && !g.attack.gone ? g.attack.near : null; if (C) h.feel(C.k < 0.35 ? 'pain' : 'fear', 0.3, 1); else if (n && n.dist < 3.2 && !h.talking) h.feel('fear', 0.4, 0.85); if (n && Math.abs(n.pos.z - g.mate.pos.z) < 3.5) { const m = F(g.mate.b); if (!m.talking) m.feel('angry', 0.4, 0.6); }
  }
  say(who, text, hold) { const d = (hold ?? dur(text)), g = this.g; g.ui.say(who, text, d); { const b = this.mouth(who), A = act(text); if (b) (b.fa ||= new FaceAct(b.seed)).speak(A.kana, d, A.mood, A.k); const ear = who === J ? g.mate.b : who === M ? g.hero.b : null, e = ear && HEAR[A.mood]; if (e && !this.clinch) { const f = ear.fa ||= new FaceAct(ear.seed); if (!f.talking) f.feel(e, d + 0.6, 0.45 * (A.k ?? 1)); } } this.bodies(who, d, act(text)); if (who === M) g.mate.talk = d; else if (who === J) g.hero.talk = d; else if (WHO[who]) g.people[WHO[who]].talk = d; else if (who === '男性職員') { const h = g.hero.pos, a = g.people.man1, b = g.people.man2; (Math.abs(a.pos.z - h.z) < Math.abs(b.pos.z - h.z) ? a : b).talk = d; } return d; }
  // the whole body says it, and the others hear it with theirs: who is near enough and not busy running
  bodies(who, d, A) { const g = this.g, b = this.mouth(who), F = b?.fa?.line, mk = F ? marks(F) : { start: [0.3], end: [d - 0.4] }; if (this.clinch) return; if (b?.al) b.al.speak(d, mk, A.cue || []);
    for (const o of [g.hero.b, g.mate.b, ...Object.values(g.people).map((p) => p.b)]) { if (o === b || !o.al || !o.group.visible) continue; const e = b || g.hero.b; if (Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 3.5) o.al.hear(d, mk); } }
  // whose face says it
  mouth(who) { const g = this.g; if (who === M) return g.mate.b; if (who === J) return g.hero.b; if (WHO[who]) return g.people[WHO[who]].b; if (who === '男性職員') { const z = g.hero.pos.z, a = g.people.man1, b = g.people.man2; return (Math.abs(a.pos.z - z) < Math.abs(b.pos.z - z) ? a : b).b; } return null; }
  *whole(from) { yield* above(this, from); this.g.save?.('lower'); yield* this.script(true); }
  later(t, f) { this.timers.push([t, f]); }
  wrap2(at) { return wrap2(at); }
  free2() { const h = this.g.hero; h.auto = null; h.locked = false; this.shot = null; }
  *talk(lines) { while (this.queue.length || this.qT > 0) yield 0.05; for (const l of lines) { if (typeof l === 'number') yield l; else if (typeof l === 'function') l(); else yield this.say(...l) + 0.12; } }
  bg(...lines) { this.queue.push(...lines); }
  // talk that belongs to a place: walk away and it stops being yours to hear
  by(z, ...lines) { this.queue.push(...lines.map((l) => [...l, z])); }
  once(k, f) { if (this.heard.has(k)) return; this.heard.add(k); f(); }
  // wait for the player to come to a place and choose to act there
  *use(p, label, r = 1.5) { const g = this.g, h = g.hero; this.aimAt = p; for (;;) { const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z), near = d < r; this.pr = near ? label : null; if (near && g.inp.act) { this.pr = null; this.aimAt = null; h.b.glance(V(p.x, (p.y || 0) > 0.3 ? p.y : h.b.floor + 1.2, p.z), 1.3); g.sfx?.cloth(0.5); return; } yield 0; } }
  *goTo(x, z, yaw) { const h = this.g.hero; h.locked = true; h.go(x, z, yaw); while (!h.there) yield 0; }
  free() { const h = this.g.hero; h.auto = null; h.pose = null; h.locked = false; this.shot = null; }
  // a clear spot in front of a room, off a jack's foot
  spot(c, off) { const p = { x: 0, z: 0 }; for (const d of [0.15, -0.45, 0.7, -0.9, 1.1, -1.2]) { p.z = c.z + d; p.x = cx(p.z) + c.s * off; const x = p.x, z = p.z; if (!this.g.ground.resolve(p, 0.24, { x: 0, z: 0 }) || Math.hypot(p.x - x, p.z - z) < 0.05) return { x, z, yaw: yawAt(z) + c.s * Math.PI / 2 }; } return { x: cx(c.z) + c.s * off, z: c.z, yaw: yawAt(c.z) + c.s * Math.PI / 2 }; }
  cut() { this.queue.length = 0; }
  // the first lens position that no prop stands in front of
  lens(look, list) { const S = this.g.stage.lv.solid, ok = (p) => { for (let i = 0; i < 16; i++) { const k = i / 15 * 0.86, x = p.x + (look.x - p.x) * k, y = p.y + (look.y - p.y) * k, z = p.z + (look.z - p.z) * k; if (i === 0 && this.g.ground.solidAt(x, y, z, 0.06)) return false; for (const [X, Z, hx, hz, yaw, h] of S) { if (y > h + 0.05) continue; const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - X, dz = z - Z; if (Math.abs(dx * c - dz * s) < hx + 0.10 && Math.abs(dx * s + dz * c) < hz + 0.10) return false; } } return true; }; return list.find(ok) || list[0]; }
  // him at one side of the frame, the bars filling the rest
  beside(p, c, f, side) { const t = []; for (const g of [-1, 1]) for (const [b, a, w] of [[0.62, 0.95, 1.05], [0.85, 0.75, 0.9], [0.45, 1.15, 1.2]]) t.push({ pos: V(p.x, 1.62, p.z).addScaledVector(side, -c.s * b).addScaledVector(f, g * a), look: V(p.x, 1.40, p.z).addScaledVector(side, c.s * 1.5).addScaledVector(f, -g * w) }); const pos = this.lens(V(p.x, 1.45, p.z).addScaledVector(side, c.s * 1.1), t.map((q) => q.pos)); return t.find((q) => q.pos === pos); }
  // what he sees when he stops counting heads
  faces(p, c, f, side) { const t = []; for (const o of [0.45, -0.45, 0.15, -0.15, 0.8, -0.8]) t.push({ pos: V(p.x, 1.58, p.z).addScaledVector(side, c.s * 0.32).addScaledVector(f, o * 0.5), look: this.door(c, 1.40).addScaledVector(side, c.s * 0.5).addScaledVector(f, p.z - c.z + o * 1.5) }); let k = null; for (const q of t) if (this.lens(q.look, [q.pos]) && this.clear(q)) { k = q; break; } return k || t[0]; }
  clear(q) { const S = this.g.stage.lv.solid; for (let i = 0; i < 20; i++) { const u = i / 19, x = q.pos.x + (q.look.x - q.pos.x) * u, z = q.pos.z + (q.look.z - q.pos.z) * u; for (const [X, Z, hx, hz, yaw] of S) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - X, dz = z - Z; if (Math.abs(dx * c - dz * s) < hx + 0.1 && Math.abs(dx * s + dz * c) < hz + 0.22) return false; } } return true; }
  door(c, y = 1.5) { return V(cx(c.z) + c.s * 2.5, y, c.z); }

  *listen(n, mateZ, mateOff, body) {
    const { hero, mate } = this.g, c = cell(n), p = this.spot(c, 2.04), D = this.door(c); this.next = c; mate.goal = { z: mateZ, off: mateOff, yaw: yawAt(mateZ) + c.s * Math.PI / 2 };
    yield* this.use(p, '戸に耳を当てる', 1.55); this.lookAt = null; yield* this.goTo(p.x, p.z, p.yaw);
    hero.pose = ear(c.s); const a = yawAt(p.z), f = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a)), sg = Math.sign(mateZ - p.z) || 1;
    // the lens sits low by the hinge, so the ear, the door and the man waiting share the frame
    const look = V(p.x, 1.50, p.z).addScaledVector(side, c.s * 0.04), at = (k, d, o, y) => V(p.x, y, p.z).addScaledVector(f, k * d).addScaledVector(side, -c.s * o); this.shot = { pos: this.lens(look, [at(-sg, 1.15, 0.50, 1.50), at(sg, 1.15, 0.50, 1.50), at(-sg, 0.80, 0.85, 1.62), at(sg, 0.80, 0.85, 1.62), at(-sg, 0.45, 1.15, 1.66), at(sg, 0.45, 1.15, 1.66)]), look, fov: 40, rate: 1.9 }; yield 1.3;
    yield* body(D, p); this.next = null; this.free(); yield 0.35;
  }
  *number(n, after) { const { mate } = this.g; mate.writeT = 2.4; yield 0.4; if (after) yield* this.talk(after); void n; }

  *script(rode) {
    const g = this.g, { hero, mate, stage, ground, cam, ui } = g, S = () => g.sfx, tap = (D, n, k, gap) => S()?.knock(D, n, k, gap);
    if (!rode) { yield 0.8; this.fade = 0; }
    S()?.cage(false); this.ride = 0; cam.shake(0.75); S()?.hit(0.9); S()?.play(S().clank[0], 1, null, { rate: 0.55, wet: 0.9 }); this.quake = 0.5; yield 1.3;
    this.drone = 0; this.hushK = 1; this.noRun = false; yield* this.talk([[M, '最下層。九部屋、数えて帰る。いつも通りだ。'], [J, 'いつも通りって言った日に、いつも何か起きる。'], [M, 'じゃあ最悪の日だ。ほら、降りろ。']]);
    S()?.gate(V(cx(2.6), 1.2, 2.6)); stage.gateT = 1; yield 0.8; ground.shut = false; hero.locked = false; ui.goal('14番から順に数える'); mate.goal = { z: 7.3, off: -0.35 };
    while (hero.pos.z < 3.6) yield 0;
    this.bg([J, '……冷えるな。'], [M, '塩は息をしないからな。夏でもこうだ。']);

    // ---- 14: something is knocking
    yield* this.listen(14, 7.35, 0.75, function* (D) {
      tap(D, 1, 0.8); yield 1.5; tap(D, 1, 0.8); yield 1.3;
      yield* this.talk([[J, '……いる。手前で、ひとつだけ叩いてる。'], [M, 'ひとつ？'], [J, '残りは黙ってる。……こっちを聞いてる。']]); tap(D, 1, 1); yield 0.9;
    }.bind(this));
    yield* this.number(14, [[M, '板は291。変わらず、と書くぞ。'], [M, '次、15。']]);

    // ---- 15: almost a voice
    yield* this.listen(15, 13.3, -0.55, function* (D) {
      S()?.play(S().moans[3], 1.1, D, { rate: 0.62, lp: 420, wet: 0.9, ref: 3 }); yield 1.9; yield* this.talk([[J, '歌ってるみたいに聞こえる。']]); S()?.play(S().moans[5], 0.9, D, { rate: 0.7, lp: 420, wet: 0.9, ref: 3 }); yield* this.talk([[M, '空気だ。喉を通ってるだけだ。'], [J, '……分かってる。']]);
    }.bind(this));
    yield* this.number(15, [[M, '分かってる顔じゃないな。290、変わらず。']]);

    // ---- 16: the first time you see them
    { const c = cell(16), p = this.spot(c, 1.18); mate.goal = { z: 19.2, off: -0.5, yaw: yawAt(19.2) + 0.9 }; this.next = c;
      while (hero.pos.z < 15.9) yield 0; this.by(17.3, [G, '……あんた、数えるやつだろ。'], [J, 'ああ。'], [G, '増えてるか。'], [J, '変わってない。'], [G, '……嘘でも助かるよ。']);
      while (hero.pos.z < 18.3) yield 0; this.drone = 0.5; this.rage = 0.25; this.lookAt = this.door(c, 1.35); while (this.queue.length || this.qT > 0) yield 0.05; yield 0.4; this.bg([M, '黄色い線だ。越えるなよ。']);
      yield* this.use(p, '数える', 1.5); this.lookAt = null; yield* this.goTo(p.x, p.z, p.yaw); const st = { t: 0, on: 1 }; hero.pose = count(st); const a = yawAt(p.z), f = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a));
      this.shot = { ...this.beside(p, c, f, side), fov: 44, rate: 1.5 }; yield 2.2;
      yield* this.talk([[J, '前の列が、十二。'], 0.5, [J, '奥へ二十四。余りが、ひとつ。'], 0.3]); st.on = 0;
      this.shot = { ...this.faces(p, c, f, side), fov: 30, rate: 0.9 }; this.rage = 0.5;
      yield* this.talk([0.8, [J, '289。……青いシャツのやつ、今日もいちばん前だ。'], [M, '顔は見るな。頭だけ数えろ。'], [J, '昨日は、あいつが先にこっちを見た。'], 0.6]); this.rage = 0.25; this.free(); yield* this.number(16, [[M, '289、変わらず。行くぞ。']]); this.drone = 0.2; this.next = null; }

    // ---- past the watch, and the gun that points the wrong way
    mate.goal = { z: 29.2, off: 1.5 }; while (hero.pos.z < 22.6) yield 0;
    this.by(24.8, [G, '最下層より上へ。許可はまだか。'], [R, '……審議中。保管を続けろ。'], [G, '十一日目だぞ。'], [J, '何の許可だ。'], [M, '聞くな。俺たちは数えるだけだ。']);
    while (hero.pos.z < 27.9) yield 0; this.by(28.5, [J, 'なあ。あの機関銃、なんで出口を向いてるんだ。'], [M, '中のやつを、上へ行かせないためだ。'], [J, '俺たちも、帰りにあの前を通るぞ。'], [M, 'だから毎回、袖を見せるんだよ。']);
    while (hero.pos.z < 30.2) yield 0; if (hero.pos.z < 33) { let t = 0; while ((this.queue.length || this.qT > 0) && hero.pos.z < 31.2 && t < 9) { t += 0.05; yield 0.05; } } this.cut();

    // ---- beside the carrier, a shoulder's width
    mate.lead = 1.15; mate.goal = { z: 41.0, off: 0.35, yaw: yawAt(41) + Math.PI - 0.5 }; this.bg([M, '横向きになれ。腹を引っ込めろ。']); while (hero.pos.z < 32.0) yield 0;
    this.by(35, [J, 'どうやって入れたんだ、こんなもの。'], [M, 'ばらして運んで、ここで組んだ。'], [J, '出す時は。'], [M, '……出す気がないんだろ。']); while (hero.pos.z < 35.9) yield 0;
    { const D = this.door(cell(17)); tap(D, 3, 2.0, 0.55); cam.shake(0.45); this.quake = 0.35; yield 1.9; tap(D, 2, 1.5, 0.6); this.cut(); this.bg([M, '止まるな。17だ。朝のうちに数えてある。']); } while (hero.pos.z < 38.9) yield 0; mate.lead = 1.5;

    // ---- 18: nothing at all
    yield* this.listen(18, 40.9, 0.55, function* (D, p) {
      yield 1.4; yield* this.talk([[J, '……何も聞こえない。'], [M, '寝てるんだろ。'], [J, '寝ないよ、こいつらは。']]);
      const a = yawAt(p.z); this.shot = { ...this.shot, pos: this.shot.pos.clone().lerp(V(p.x, 1.52, p.z), 0.28), fov: 32, rate: 0.6 }; stage.quiet = 1; this.hushK = 0.15; yield 2.6; void a;
      tap(D, 1, 3.2); cam.shake(1); S()?.sting(0.8); this.quake = 1; hero.pose = null; hero.auto = null; hero.locked = false; const c = cell(18); hero.b.vel.set(-c.s * 2.3, 0, 0.3); hero.b.effort = 1; this.hushK = 1; stage.quiet = 0; this.rage = 0.5; yield 0.5; tap(D, 5, 2.2, 0.3); this.shot = null; yield 2.2; this.rage = 0.2;
    }.bind(this));
    yield* this.talk([[M, '……287。変わらず。'], [J, '……変わらず。']]); mate.writeT = 1.8;

    // ---- 19: the frame is losing
    { const c = cell(19), p = this.spot(c, 1.18); this.next = c; mate.goal = { z: 44.9, off: 0.1, yaw: yawAt(44.9) - 0.9 }; while (hero.pos.z < 43.2) yield 0; S()?.creak(this.door(c), 1); S()?.ratchet(V(cx(46.9) - 1.2, 0.6, 46.9)); this.quake = 0.25;
      this.by(46, [G, 'そこ、触るな。昨日から三センチ寄ってる。'], [J, '何が。'], [G, '壁だよ。塩は動くんだとさ。'], [G, '山が、穴を閉じたがってる。']);
      yield* this.use(p, '数える', 1.5); yield* this.goTo(p.x, p.z, p.yaw); const st = { t: 0, on: 1 }, a = yawAt(p.z), f = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a)); hero.pose = count(st); this.drone = 0.4; this.rage = 0.3;
      this.shot = { ...this.beside(p, c, f, side), fov: 44, rate: 1.5 }; yield 2;
      yield* this.talk([[J, '前の列が、十二。'], 0.4, [J, '奥へ二十三。余りが……五。'], 0.7]); st.on = 0; yield* this.talk([[J, '……281。'], [M, '板は286だ。'], [J, 'もう一回やる。']]); st.on = 1; S()?.creak(this.door(c), 1.2); this.quake = 0.3;
      this.shot = { ...this.faces(p, c, f, side), fov: 31, rate: 0.55 }; this.drone = 0.8; yield 4.2; st.on = 0; yield* this.talk([[J, '281。'], 0.5, [M, '……五、足りない。']]);
      this.shot = null; hero.pose = null; yield* this.talk([[G, '足りないって何だ。ここから出たやつはいないぞ。'], 0.5, [J, 'じゃあ、五人はどこにいる。']]);
      yield* this.after('fall'); } }

  // ---- put everyone where a retry begins
  place(from) {
    const { hero, mate, stage, ground, cam } = this.g, z = from === 'fall' ? 46 : 44.2; stage.gateT = stage.gateK = 1; ground.shut = false; hero.locked = false; hero.b.place(cx(z) - (from === 'fall' ? 1.1 : 0), 0, z, from === 'fall' ? yawAt(z) - Math.PI / 2 : Math.PI); mate.b.place(cx(44.9) + 0.1, 0, from === 'fall' ? 44.9 : 42.6, from === 'fall' ? -1 : Math.PI); mate.goal = { z: 44.9, off: 0.1 }; cam.yaw = hero.b.yaw; cam.pitch = 0.05; this.fade = 0; this.drone = 0;
  }
  // both hands on something that wants your throat. Returns true when it is thrown off
  *fight(z, o = {}) {
    const g = this.g, { hero, ui, cam } = g, C = this.clinch = { z, k: o.k ?? 0.42, t: 0, s: o.side, help: 0 }, { mate } = g, post = mate.goal; hero.locked = true; hero.light = true; hero.auto = hero.pose = null; z.st = 'held'; g.sfx?.play(g.sfx.growl[0], 1.1, z.pos, { ref: 4, wet: 0.3 }); cam.shake(0.6); let gr = 0.9;
    for (;;) {
      const dt = this.dt; C.t += dt; if (g.inp.act) { z.lock?.press(); C.k += o.gain ?? 0.095; ui.pressed(); cam.shake(0.12); } if (g.opt.hold && g.inp.hold) C.k += dt * 0.42; C.k -= dt * ((o.drain ?? 0.19) + Math.min(0.10, C.t * 0.012)); gr -= dt; if (gr < 0) { gr = 0.7 + Math.random() * 0.8; g.sfx?.play(g.sfx.growl[(Math.random() * 3) | 0], 0.9, z.pos, { ref: 4, wet: 0.3, rate: 0.9 + Math.random() * 0.3 }); }
      // Marcus: a moment of nothing, then he is round behind it and hauls at its collar
      if (o.help && C.t > 0.55) { const ax = z.pos.x - hero.pos.x, az = z.pos.z - hero.pos.z, n = Math.hypot(ax, az) || 1, q = -(C.s ?? 1), x = z.pos.x + ax / n * 0.34 - az / n * q * 0.52, w = z.pos.z + az / n * 0.34 + ax / n * q * 0.52; mate.goal = { z: w, off: x - cx(w), yaw: Math.atan2(z.pos.x - mate.pos.x, z.pos.z - mate.pos.z), hurry: true, stay: true }; mate.pose ||= haul(z, C); C.k += C.help * 0.05 * dt; }
      ui.struggle(C.k); this.hurt = smooth(0.35, 0, C.k) * 0.9; const P = hero.pos, Q = z.pos, mx = (P.x + Q.x) / 2, mz = (P.z + Q.z) / 2, dx = Q.x - P.x, dz = Q.z - P.z, l = Math.hypot(dx, dz) || 1; C.s ??= this.sideOf(mx, mz, dx / l, dz / l); { const e = Math.min(1, C.t * 0.25), a = 0.80 - e * 0.10, b = 0.52 - e * 0.06; this.shot = { pos: V(P.x - dz / l * C.s * a - dx / l * b, 1.60 - e * 0.05, P.z + dx / l * C.s * a - dz / l * b), look: V(mx + dx / l * 0.16, 1.475, mz + dz / l * 0.16), fov: 44, rate: 5 }; }   // over his shoulder, close enough to count its teeth
      if (C.k >= 1 || (o.until && o.until(C))) { if (o.help) { mate.pose = null; mate.b.crouchT = 0; for (const k of ['L', 'R']) { mate.b.stand[k][0] = mate.b.stand[k][1] = 0; mate.b.hand[k].w = 0; } mate.goal = post; } ui.struggle(null); this.clinch = null; this.hurt = 0; hero.b.hand.L.w = hero.b.hand.R.w = 0; z.shove(V(dx / l, 0, dz / l)); g.sfx?.hit(0.8); hero.b.vel.set(-dx / l * 0.9, 0, -dz / l * 0.9); hero.b.nerves?.knock(-dx / l * 0.4, -dz / l * 0.4, 1, 0.3); return true; }
      if (C.k <= 0) { ui.struggle(null); this.hurt = 1; g.sfx?.play(g.sfx.rip, 1.2, null); g.fx.blood(hero.b.boneWorld('neck', V()), V(dx / l, 0.2, dz / l), 60, 0.8); cam.shake(1); this.fade = 1; this.blackRate = 3.2; yield 1.9; this.clinch = null; this.dead = true; yield 60; }
      yield 0;
    }
  }
  // three men in a passage two can hardly pass in: one goes back while the others keep their sights on what is coming, and
  // none of them may fire while somebody of their own is in the line
  cover(zs) {
    const { g } = this, { stage, hero, mate, attack: K } = g, T = stage.troops, me = (i) => ({ x: T.A[i * 4], z: T.A[i * 4 + 2] }), now = () => zs.filter((z) => z.alive && z.st !== 'fall').sort((a, b) => a.pos.z - b.pos.z)[0], v = V();
    const clear = (a, b) => [hero.pos, mate.pos, ...[6, 7, 8].map(me)].every((p) => { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2; return t < 0.08 || t > 1 || Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) > 0.55; }), over = () => this.cp !== 'run' || hero.pos.z < 33;
    const aim = (i) => T.mind.track(i, () => { const z = now(); return z ? z.b.boneWorld('chest', v) : null; }), fire = (i) => { if (over()) { T.mind.track(i, null); return; } const z = now(), p = me(i); let t = 0.3 + 0.5 * Math.random(); if (z && z.pos.z > p.z - 0.5 && Math.hypot(z.pos.x - p.x, z.pos.z - p.z) < 7 && !stage.going?.[i]?.gone && clear(p, z.pos)) { const u = Math.random(), m = stage.shot(i); if (u < 0.55) K.round(m, z, ['chest', 'chest', 'arm', 'thigh'][(Math.random() * 4) | 0]); else K.round(m, null, null, V(z.pos.x + (Math.random() - 0.5) * 0.9, 1.1 + Math.random(), z.pos.z + 1.5)); t = 0.35 + 0.55 * Math.random(); } this.later(t, () => fire(i)); };
    const back = (i, o, z) => { if (!over()) stage.walk(i, cx(z) + o, z, 0.95, 5, 0.05, { back: true }); };
    if (me(6).z < 42) stage.man(6, { x: cx(43.9) + 0.5, z: 43.9, yaw: 0 }); if (me(7).z < 42) stage.man(7, { x: cx(44.9) + 1.55, z: 44.9, yaw: 0 }); stage.walk(8, cx(43.2) - 1.55, 43.2, 2.3, 5, 0.1);
    for (const [i, t] of [[7, 0.3], [6, 0.7], [8, 2.6]]) { if (i !== 8) stage.man(i, { clip: 5 }); this.later(t, () => { aim(i); fire(i); }); }
    // one that gets in among them is pushed off with the rifle, by those who are quick enough
    const met = new Set(), fend = () => { if (over()) return; for (const z of zs) if (z.alive && z.st !== 'fall' && z.st !== 'heap' && z.st !== 'rise') for (const i of [6, 7, 8]) { const p = me(i), dx = z.pos.x - p.x, dz = z.pos.z - p.z, l = Math.hypot(dx, dz), k = i + z.seed * 10; if (l > 0.95 || met.has(k)) continue; met.add(k); if (Math.random() < 0.3) { T.mind.fright(i, 0.8, { x: z.pos.x, y: 1.5, z: z.pos.z }); continue; } const y = wrap(Math.atan2(dx, dz) - T.A[i * 4 + 3]); T.mind.thrust(i, Math.sign(y)); z.fend(V(dx / l, 0, dz / l)); g.sfx?.hit(0.5); } this.later(0.05, fend); }; fend();
    this.later(1.3, () => back(7, 1.45, 42.6)); this.later(3.6, () => back(6, 0.9, 41.9)); this.later(5.6, () => back(8, -1.5, 41.3));
  }
  sideOf(x, z, dx, dz) { const G = this.g.ground; for (const s of [1, -1]) if (!G.solidAt(x - dz * s * 0.80 - dx * 0.75, 1.58, z + dx * s * 0.80 - dz * 0.75, 0.15)) return s; return 1; }

  *after(from) {
    const g = this.g, { hero, mate, stage, ground, cam, ui, attack: K } = g, S = () => g.sfx, D = (z) => V(cx(z) + 0.75, ductY(z), z), [A, B2, C2] = K.z; this.next = null;
    for (const [i, o, z] of [[6, -1.3, 39.9], [7, 1.0, 39.2], [8, -0.2, 38.9]]) stage.man(i, { x: cx(z) + o, z, yaw: yawAt(z), clip: 1 });
    if (from === 'run') { mate.noBoard = true; g.clip.visible = false; }
    if (from === 'fall') {
      stage.walk(3, cx(43.4) - 1.5, 43.4, 1.1, 1, 0.3); this.cp = 'fall'; g.save?.('fall'); hero.locked = true; stage.quiet = 1; this.hushK = 0; this.drone = 0; this.rage = 0; yield 1.5; K.duct.z = 50.2; K.duct.want = 0.55; S()?.drag(D(49.4), 1.2); yield 0.9; stage.flick = 0.4; S()?.creak(null, 0.5); yield 0.7; stage.flick = 0; yield 1.0;
      hero.auto = null; hero.locked = true; hero.go(cx(45.7) - 0.75, 45.7, yawAt(45.7) + 0.9); K.duct.want = 1; S()?.drag(D(49), 1.5); const eye = V(); this.lookAt = eye; hero.lookAt = eye; mate.lookAt = eye; mate.goal = { z: 44.3, off: -0.6, yaw: yawAt(44.3) + 0.8, stay: true };
      // from the floor, past his helmet, at the thing everyone has been walking under
      this.shot = { pos: V(cx(45.2) - 1.55, 0.95, 44.5), look: D(47.6), fov: 50, rate: 1.4 }; yield* this.talk([[M, '……風か。']]);
      for (let t = 0, n = 0; t < 7.5; t += this.dt) { const u = Math.min(1, t / 6.6), e = u + Math.sin(u * 31) * 0.012; K.duct.z = 50.2 - e * 4.7; eye.copy(D(K.duct.z)); this.shot.look.lerp(D(K.duct.z - 0.2), 1 - Math.exp(-this.dt * 2)); if (t > n * 0.62) { n++; S()?.drag(D(K.duct.z), 1.5); this.quake = Math.max(this.quake, 0.05); } if (t > 1.3) this.once('k1' + this.tries, () => this.bg([G, '風は、膝で歩かない。'])); if (t > 4.2) this.once('k2' + this.tries, () => this.bg([J, '……ずっと、上にいたのか。'])); yield 0; }
      while (this.queue.length || this.qT > 0) yield 0.05; yield 1.5; S()?.drag(D(45.5), 1.0); yield 0.7;
      // it comes down
      S()?.tearing(D(45.5)); S()?.sting(1); K.duct.tear(45.5); K.duct.want = 0; cam.shake(0.8); this.shockAt = D(45.5); this.quake = 0.9; stage.off.push([40.5, 50, 0.12, 2.5]); stage.off.push([46, 47.2, 0.34, 1]); stage.boost = 2.1; stage.flick = 0.35; A.drop(cx(45.5) + 0.45, 45.5, 2.0, 0.75); stage.quiet = 0; this.hushK = 1; this.rage = 1; this.drone = 1; const eyes = (z, n = 'chest') => { const v = V(); return () => z.b.boneWorld(n, v); }, sight = (i, z, n) => stage.troops.mind.track(i, z && eyes(z, n)), up = (i, o, z, v, a) => { stage.walk(i, cx(z) + o, z, v, 5, Math.atan2(a.pos.x - cx(z) - o, a.pos.z - z)); };
      // the rifles come up one after the other, whoever is nearest first
      this.later(0.55, () => { up(6, -1.3, 39.9, 1, A); }); this.later(0.80, () => { up(7, 1.0, 39.2, 1, A); }); this.later(1.05, () => { up(8, -0.2, 38.9, 1, A); }); this.later(0.22, () => dropBoard(g)); yield 0.35; hero.go(cx(45.2) - 1.2, 45.25, yawAt(45.3) + 1.25); this.shot = { pos: V(cx(46.7) - 1.35, 1.12, 46.75), look: V(cx(45.4) + 0.5, 0.62, 45.35), fov: 46, rate: 4 }; yield 0.9; stage.flick = 0.12;
      this.later(0.9, () => stage.walk(8, cx(38.9) - 0.2, 38.9, 1, 1, 0)); this.later(1.2, () => up(6, 0.35, 43.95, 2.3, A)); this.later(1.9, () => up(7, 1.55, 45.0, 2.6, A)); this.lookAt = null; hero.lookAt = null; mate.lookAt = null; this.bg([G, '撃つな！　支柱に当たる！']); while (A.st !== 'rise') yield 0; yield 0.9;
      // over his shoulder while it finds its feet, and from there straight into it: the picture does not let go of them
      let side = null, B2on = false; while (A.dist > 0.72) { const P = hero.pos, Q = A.pos, dx = (Q.x - P.x) / A.dist, dz = (Q.z - P.z) / A.dist; side ??= this.sideOf((P.x + Q.x) / 2, (P.z + Q.z) / 2, dx, dz); hero.go(cx(45.05) - 1.45, 45.05, Math.atan2(dx, dz)); this.shot = { pos: V(P.x - dz * side * 0.74 - dx * 0.78, 1.60, P.z + dx * side * 0.74 - dz * 0.78), look: A.b.boneWorld('chest', V()).setY(Math.max(0.75, A.b.boneWorld('head', V()).y - 0.22)), fov: 46, rate: 2.6 }; if (A.st === 'rush' && !B2on) { B2on = true; B2.drop(cx(48.2) + 0.5, 48.2, 2.6, 2.7); } yield 0; }
      const ok = yield* this.fight(A, { k: 0.45, gain: 0.1, side, help: true }); if (!ok) return; this.bg([M, '今だ！']); stage.man(6, { x: cx(43.95) + 0.35, z: 43.95, clip: 5 }); sight(6, A, 'head'); yield 0.38; K.shoot(stage.shot(6), A); this.later(0.27, () => { K.round(stage.shot(6), A, 'chest'); });
      // the picture stays on it until it has stopped falling
      for (let t = 0, f = this.shot.look.clone(), P = this.shot.pos.clone(), lim = cx(P.z) - 1.8; t < 1.15; t += this.dt) { f.lerp(A.b.boneWorld('chest', V()), 1 - Math.exp(-this.dt * 6)); P.x = damp(P.x, Math.max(P.x, lim), 5, this.dt); this.shot = { pos: P, look: f.clone().setY(Math.max(0.45, f.y)), fov: 48, rate: 4 }; yield 0; }
      stage.walk(7, cx(45.6) + 1.45, 45.6, 1.3, 5, yawAt(45.6)); const over7 = V(cx(44.7) + 1.0, 1.64, 44.7), to7 = V(cx(47.6) + 0.45, 1.0, 47.6); this.shot = { pos: over7, look: to7, fov: 54, rate: 3.0 }; yield 0.75;
      // the other one loses his head: he empties half a magazine at the second of them, it runs away with him, and the prop takes it
      const wild = V(cx(47.3) - 0.3, 1.25, 47.3), prop = V(cx(46) - 1.5, 1.2, 46.0); stage.man(7, { clip: 5 }); stage.troops.mind.track(7, () => wild); yield 0.25;
      for (let i = 0; i < 9; i++) { const u = Math.min(1, i / 6); wild.lerp(prop, 0.28); const t = wild.clone(); t.x += (Math.random() - 0.5) * 0.35; t.y = 1.0 + u * 0.5 + Math.random() * 0.45; t.z += (Math.random() - 0.5) * 0.5; K.round(stage.shot(7), null, null, t); g.fx.sparks(t, 8); to7.lerp(wild, 0.16); yield 0.075 + Math.random() * 0.035; } stage.troops.mind.track(7, null); S()?.creak(V(cx(46) - 2, 1, 46), 2); this.quake = 1; cam.shake(0.7); this.bg([G, '支柱が抜けた！　下がれ、下がれ！']); C2.drop(cx(48.4) + 0.3, 48.4, 2.9, 0.7, true); this.shot.rate = 2.4; for (let t = 0; t < 1.0; t += this.dt) { to7.lerp(C2.b.boneWorld('chest', V()), 1 - Math.exp(-this.dt * 4)); yield 0; } S()?.lull(1.5); yield 0.75;
    }
    // ---- back the way you came
    this.cp = 'run'; g.save?.('run'); this.hushK = 1; stage.quiet = 0; stage.alarm = 1; this.rage = 1; this.drone = 1; if (from === 'run') { stage.boost = 2.1; stage.off.push([40.5, 50, 0.12, 2.5]); K.duct.tear(45.5); B2.drop(cx(46.9), 46.9, 3, 0.15, true); C2.drop(cx(48.2) + 0.5, 48.2, 2.7, 0.45, true); }
    cam.view(Math.PI, 0.05); this.shot = null; this.lookAt = null; hero.lookAt = null; hero.auto = null; hero.locked = false; this.noRun = false; ground.zMax = 47.5; for (const z of [B2, C2]) { z.pace = 3.25; if (z.st === 'rush') z.set('chase'); } S()?.klaxon(2); mate.goal = { z: 3.4, hurry: true }; mate.lead = 1.7; this.bg([M, 'ジョナ！　走れ！　籠だ！']); ui.goal('籠まで走る'); let hot = 0, safe = 3.0; for (const z of [B2, C2]) z.calm = 1.6; K.gunT = yawAt(26.6) + Math.PI; hero.b.effort = 1; this.cover([B2, C2]);
    while (hero.pos.z > 30.6) { for (const z of [B2, C2]) if (z.st === 'rush') z.set('chase'); const n = K.near; safe = Math.max(0, safe - this.dt); hot = n && n.dist < 0.66 && n.st === 'chase' && safe <= 0 ? hot + this.dt : 0; if (hot > 0.28) { if (!(yield* this.fight(n, { k: 0.5, gain: 0.12 }))) return; this.shot = null; hero.locked = false; hot = 0; safe = 5; for (const z of [B2, C2]) if (z !== n) { z.calm = 2.4; } }
      if (hero.pos.z < 41.6 && hero.running) this.once('trip' + this.tries, () => { hero.dread?.stumble(); cam.shake(0.25); S()?.step(null, 2.6, false, true, false); });
      if (hero.pos.z < 39.4) this.once('sq' + this.tries, () => this.bg([M, '横向き！　止まるな！'])); if (hero.pos.z < 37.0) this.once('turn' + this.tries, () => { K.gunT = yawAt(26.6); stage.walk(3, cx(26.6) - 1.7, 25.72, 1.4, 4, yawAt(26.6)); K.gunner = 3; }); if (hero.pos.z < 34) this.once('turn2' + this.tries, () => this.bg([G, '回せ！　銃口をこっちへ回せ！'])); yield 0; }
    // they come out of the gap behind you, and the gun is finally pointing the right way
    this.cut(); this.bg([G, '伏せろ！！']); this.pr = null; this.duck = true; let t = 0; while (!hero.crouch && hero.pos.z > 27.9 && t < 2.6) { t += this.dt; const n = K.near; if (n && n.dist < 0.6) break; yield 0; } this.duck = false; hero.locked = true; hero.auto = null; hero.crouch = true; hero.pose = cower; mate.goal = { z: 22.5, off: -0.8, hurry: true };
    for (const z of [B2, C2]) { z.hp = 2; if (z.alive) { z.pace = 2.6; const far = z === B2 ? 33.2 : 34.3; if (z.pos.z > far + 0.4 || (z.pos.z > 31.6 && z.st !== 'chase')) z.bring(far); } } { const P = hero.pos.clone(); this.shot = { pos: V(P.x - 0.55, 0.62, P.z - 1.35), look: V(cx(31) + 1.0, 1.15, P.z + 2.4), fov: 54, rate: 7 }; } yield 0.35; K.fire(2.7); yield 1.2; for (let i = 0; i < 40 && K.z.some((z) => z.alive); i++) { if (K.burst < 0.2) K.fire(0.6); yield 0.1; } for (const z of K.z) if (z.alive) z.kill(V(0, 0, 1)); yield 1.2;
    // he gets up and comes out past the lens, and it turns after him: where it ends is where his own view begins
    hero.pose = null; hero.crouch = false; ground.zLow = 7.6; this.rage = 0.15; this.drone = 0.25; stage.alarm = 0.55; { const P = hero.pos.clone(), at = V(P.x - 1.12, 1.42, P.z - 1.3), look = this.shot.look.clone(); let t = 0; while (t < 0.7 || !hero.there) { if (t < 0.7 && t + this.dt >= 0.7) hero.go(cx(27.5) + 0.9, 27.5, yawAt(27.5) + Math.PI); t += this.dt; look.lerp(hero.b.boneWorld('chest', V()).setY(1.4), 1 - Math.exp(-this.dt * 4)); this.shot = { pos: at, look: look.clone(), fov: 50, rate: 2.6 }; yield 0; } }
    cam.view(yawAt(27.5) + Math.PI, 0.05); this.shot = null; hero.auto = null; hero.locked = false; yield 0.4; yield* this.talk([[G, '……数は。'], [M, 'こっちで二。向こうで一。'], [G, '五だろ。足りないのは五だ。']]);

    // ---- the walk back. He is holding his arm
    this.cp = 'walk'; this.noRun = true; mate.hurt = 1; g.uCut.set(1, 0); ui.goal('籠へ戻る'); ground.zLow = 7.6; stage.gateT = 0; stage.man(9, { x: cx(4.1) + 0.95, z: 4.1, yaw: 0.35, clip: 1 }); stage.man(1, { x: cx(3.9) - 1.0, z: 3.9, yaw: -0.1, clip: 0 }); mate.goal = { z: 11.6, off: 1.35, yaw: -1.2 }; stage.walk(0, cx(33) + 1.6, 30.2, 3.0, 0, 0); while (hero.pos.z > 20.5) yield 0; this.bg([R, '19番、枠は持ちこたえた。管の中で、もう一体仕留めた。'], [R, '落ちてきたのは四体。繰り返す、四体だ。'], [J, '……四？'], [M, '数えるな。今は。']);
    for (let w = 0; hero.pos.z > 13.6 || this.queue.length || this.qT > 0;) { if (hero.pos.z < 9.3 && !w) { w = 1; this.bg([G, 'そこで待て。相棒の腕を見てやれ。']); } yield 0; } { const p = { x: cx(11.6) + 0.62, z: 11.9 }; yield* this.use(p, '腕を見る', 1.5); yield* this.goTo(p.x, p.z, Math.atan2(mate.pos.x - p.x, mate.pos.z - p.z)); mate.goal = { z: mate.pos.z, off: mate.pos.x - cx(mate.pos.z), yaw: Math.atan2(p.x - mate.pos.x, p.z - mate.pos.z), stay: true }; mate.show = 1; yield 1.0;
      const w = () => mate.b.boneWorld('ftwR', V()), at = w(); hero.lookAt = at; mate.lookAt = at; const n = V(hero.pos.x - mate.pos.x, 0, hero.pos.z - mate.pos.z).normalize(), sd = V(n.z, 0, -n.x); this.shot = { pos: at.clone().addScaledVector(n, 0.34).addScaledVector(sd, -0.40).setY(at.y + 0.36), look: at.clone(), fov: 34, rate: 1.6 }; yield* this.talk([0.9, [J, '……マーカス。'], [M, 'テープが切れた。それだけだ。'], 1.2, [J, '……。'], [M, '籠の前で、袖を見られる。分かるな。'], 0.5]);
      for (const k of [0.5, 1]) { this.pr = k < 1 ? 'テープを巻く' : 'もう一度巻く'; while (!g.inp.act) yield 0; this.pr = null; S()?.tape(); hero.pose = wrap2(at); for (let u = 0; u < 1; u += this.dt / 1.3) { g.uCut.y = k - 0.5 + 0.5 * smooth(0, 1, u); yield 0; } S()?.click(null, 0.3); hero.pose = null; yield* this.talk(k < 1 ? [[J, '二重に巻け、だったな。']] : [0.3, [M, '……ああ。二重だ。']]); }
      mate.hurt = 0; mate.show = 0; mate.lookAt = null; hero.lookAt = null; this.free(); }

    // ---- "show me your sleeves"
    ground.zLow = 3.2; stage.gateT = 1; mate.goal = { z: 6.3, off: 0.75, yaw: Math.PI }; this.noRun = true; while (hero.pos.z > 7.0) yield 0; yield* this.talk([[G, '止まれ。袖を見せろ。']]); yield* this.goTo(cx(5.3) - 0.15, 5.3, Math.PI + yawAt(5)); const arms = (b) => { const A = b.add; A.uarmL = [-58, 0, 10]; A.uarmR = [-58, 0, -10]; A.farmL = [-16, -50, 0]; A.farmR = [-16, 50, 0]; b.hand.L.grip = b.hand.R.grip = 0.08; }; hero.pose = (b, k) => { const A = b.add; A.uarmL = [-58 * k, 0, 10 * k]; A.uarmR = [-58 * k, 0, -10 * k]; A.farmL = [-16 * k, -50 * k, 0]; A.farmR = [-16 * k, 50 * k, 0]; b.hand.L.grip = b.hand.R.grip = 0.08; };
    this.shot = { pos: V(cx(4.4) + 1.15, 1.55, 6.25), look: V(cx(5) - 0.15, 1.28, 5.0), fov: 42, rate: 1.5 }; this.drone = 0.5; yield 2.6; yield* this.talk([[G, 'よし。……次。']]); hero.pose = null; yield* this.goTo(cx(4.9) - 1.25, 5.6, 1.9); mate.goal = { z: 5.25, off: 0.1, yaw: Math.PI, stay: true }; while (!mate.arrived) yield 0; yield 0.3; g.clip.visible = false; mate.pose = arms; yield 0.5;
    { const at = mate.b.boneWorld('ftwR', V()); hero.lookAt = at; this.shot = { pos: at.clone().add(V(0.50, 0.30, -0.52)), look: at.clone().add(V(-0.03, 0.03, 0.10)), fov: 38, rate: 1.3 }; } this.hushK = 0.3; yield 2.8; yield* this.talk([[G, '……二重か。'], 0.7, [M, '性分でね。'], 1.3, [G, '乗れ。']]); mate.pose = null; hero.lookAt = null; this.hushK = 1; this.free(); mate.goal = { z: 1.98, off: -0.60, yaw: 1.2, stay: true }; ui.goal('籠に乗る'); ground.zLow = undefined; while (hero.pos.z > 2.1 || !mate.arrived) yield 0;
    ground.shut = true; hero.locked = true; hero.go(cx(1.3) + 0.32, 1.25, 0); cam.idle = 3; this.lookAt = V(cx(4), 1.35, 4); stage.gateT = 0; S()?.gate(V(cx(2.6), 1.2, 2.6)); yield* this.talk([0.8, [G, 'おい、数えるやつ。いくつ足りなかった。'], [J, '……五。'], [G, '落ちてきたのは、四だ。'], 0.8]); S()?.cage(true); this.ride = 1; yield 1.2; this.fade = 1; this.blackRate = 1.1; stage.power = 0.3; yield 1.6; yield* this.talk([[J, 'あの管、どこへ続いてる。'], 0.6, [M, '……上だ。'], [M, 'うちの記録室の、上を通ってる。'], 1.2]); S()?.cage(false); this.ride = 0; S()?.drag(null, 1.2); yield 2.2; yield* this.ending();
  }
*ending() {
    const g = this.g, { ui, hero, mate, stage, people: Q, cam } = g, S = () => g.sfx, D = g.ductUp, I = 'イレーナ', P = (z) => V(cx(z) + 0.75, 2.35, z); ui.clear(); this.queue.length = 0; stageAbove(this, 'start'); hero.b.group.visible = mate.b.group.visible = false; g.pen.visible = false; hero.locked = true; hero.pose = null; hero.b.pos.x = 9; for (const k of ['glasses', 'shoe', 'pouch']) stage.up.items[k].visible = false; Q.irena.look = V(cx(-5) - 0.3, 0.95, -5.0); { const K = stage.up.items.keys; (K.home ||= K.position.clone()); K.ry ??= K.rotation.y; K.home0 ||= K.home.clone(); K.home.set(cx(-5) - 0.62, K.home0.y, -5.10); K.position.copy(K.home); this.hand.item = K; } stage.power = 1; stage.gateT = 0; this.drone = 0; g.cut = true;
    this.shot = { pos: V(cx(-5) - 1.15, 1.30, -3.55), look: V(cx(-5) - 0.10, 1.62, -5.6), fov: 44, rate: 1, cut: true }; yield 1.2; this.blackRate = 0.8; this.fade = 0; yield 2.6; yield* this.talk([[I, '二百九十一番。'], 0.8, [I, '……鍵。一本。'], 1.2]); D.z = -2.5; D.want = 0.55; S()?.creak(P(-3), 0.4); yield 0.9; yield* this.talk([[I, '……また、地鳴り。'], 0.6]);
    for (let t = 0, n = 0; t < 6.2; t += this.dt) { const u = Math.min(1, t / 5.6); D.want = 1.15; D.z = -2.6 - u * 2.75 - Math.sin(u * 25) * 0.02; if (t > n * 0.7) { n++; S()?.drag(P(D.z), 1.3); g.fx.grit(P(D.z).setY(2.0), 16, 0.5); this.quake = Math.max(this.quake, 0.05); } if (t > 2.2) { Q.irena.bow = 0; Q.irena.look = P(Math.max(D.z, -5.15)); } if (t > 1.5) this.shot.look.lerp(V(cx(-5) + 0.12, 1.86, -5.45), 1 - Math.exp(-this.dt * 0.8)); if (t > 3.2) this.hand.down = true; yield 0; }
    Q.irena.still = 1; yield 2.2; S()?.drag(P(-5.35), 0.5); g.fx.grit(P(-5.3).setY(2.0), 22, 0.4); D.want = 1.5; yield 1.3; this.blackRate = 14; this.fade = 1; S()?.tearing(P(-5.35)); S()?.sting(1); yield 2.6; { const K = stage.up.items.keys; K.home.copy(K.home0); } ui.card('収容率97%', 5); yield 6; g.save?.(null); ui.end(); while (true) yield 1; }

  update(dt) {
    const g = this.g, { hero, cam, ui, mate } = g; this.dt = dt; { const on = mate.writeT > -0.3 && !mate.noBoard; if (on && !g.pen2) mate.b.b.handR.add(g.pen2 = g.pen.clone()); if (g.pen2) g.pen2.visible = on; } this.react(dt); for (const t of this.timers) t[0] -= dt; for (const t of this.timers.filter((q) => q[0] <= 0)) t[1](); this.timers = this.timers.filter((q) => q[0] > 0); hero.talk = Math.max(0, (hero.talk || 0) - dt); if (this.dead) { this.dead = false; this.tries = (this.tries || 0) + 1; this.reset(this.cp === 'walk' ? 'run' : this.cp); return; } this.black = damp(this.black, this.fade, this.blackRate ?? 1.5, dt); this.quake = Math.max(0, this.quake - dt * 0.8);
    if (this.prowl) this.prowl.update(dt); this.each?.(dt);
    // the telephone nobody answers
    if (this.calling && (this.calling.t -= dt) <= 0) { this.calling.t = 4.6; g.sfx?.ring(this.calling.p, this.calling.k ?? 1); }
    if (this.ride) cam.trauma = Math.max(cam.trauma, 0.16 + noise2(g.time * 3, 2) * 0.05);
    // words in the background, one at a time
    if (this.qT > 0) this.qT -= dt; else if (this.queue.length) { const [w, t, z] = this.queue.shift(); if (z !== undefined && Math.abs(hero.pos.z - z) > 6.5) this.queue = this.queue.filter((l) => l[2] === undefined); else this.qT = this.say(w, t) + 0.12; }
    this.wait -= dt; let n = 0; while (this.wait <= 0 && n++ < 4) { const r = this.run.next(); if (r.done) break; this.wait = Math.max(this.wait, 0) + (r.value || 0); if (!r.value) break; }
    ui.prompt(this.duck ? 'crouch' : this.pr ? 'act' : null, this.duck ? '伏せる' : this.pr || ''); if (this.next && hero.pos.z > this.next.z + 5.5 && !hero.locked) this.once('back' + this.next.n, () => this.bg([M, `おい、${this.next.n}番がまだだ。`]));
    const c = this.next, near = c && c.open ? smooth(6.5, 1.5, Math.hypot(hero.pos.x - cx(c.z) - c.s * 2.4, hero.pos.z - c.z)) : 0; this.near = near; if (!this.lookAt && hero.lookAt && !hero.locked) hero.lookAt = null; if (this.lookAt) hero.lookAt = this.lookAt; else if (!hero.locked) hero.lookAt = null; void wrap; void mate;
  }
}
