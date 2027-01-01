// The count. Jonah and Marcus go down to the lowest level and number what is kept there, room by room.
// Written as one script that waits on the player; nothing here ever cuts the picture away from them.
import * as THREE from 'three';
import { CELLS, cx, yawAt } from '../mine/drift.js';
import { damp, smooth, wrap } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cell = (n) => CELLS.find((c) => c.n === n), J = 'ジョナ', M = 'マーカス', G = '兵士', R = '無線';
const dur = (s) => Math.min(6, 1.05 + s.replace(/[…、。「」]/g, '').length * 0.118 + (s.match(/[…、。]/g)?.length || 0) * 0.16);

// ---- what the hands and the head do while he works
const ear = (s) => (b, k) => { // palms and one ear on a cold steel door
  const sn = Math.sin(b.yaw), c = Math.cos(b.yaw), A = b.add; A.hips = [7 * k, 0, 0]; A.sp1 = [6 * k, 0, 0]; A.sp2 = [6 * k, 8 * k, 0]; A.chest = [3 * k, 12 * k, 0]; A.neck = [4 * k, 30 * k, 4 * k]; A.head = [2 * k, 32 * k, 10 * k]; b.stand.R = [0.02 * k, -0.14 * k]; b.look.w = 1 - k; void s;
  for (const [h, x, y] of [['L', 0.25, 1.50], ['R', -0.20, 1.28]]) { const H = b.hand[h]; H.p.set(b.pos.x + c * x + sn * 0.37, y, b.pos.z - sn * x + c * 0.37); H.q = (H.q || new THREE.Quaternion()).setFromRotationMatrix(m4.makeBasis(vx.set(-sn, 0, -c), vy.set(c * x * -0.4, -0.92, -sn * x * -0.4).normalize(), vz.crossVectors(vx, vy).normalize())); H.pole = null; H.w = k; H.grip = 0.06; }
};
const m4 = new THREE.Matrix4(), vx = V(), vy = V(), vz = V();
const count = (st) => (b, k, dt) => { // a pencil beating along the rows
  st.t += dt; const A = b.add, beat = st.on ? Math.max(0, Math.sin(st.t * 8.2)) ** 2 : 0, sweep = Math.sin(st.t * 0.8) * 16; A.uarmR = [(-62 - beat * 5) * k, 0, -4 * k]; A.farmR = [(-34 - beat * 10) * k, sweep * 0.5 * k, 0]; A.handR = [-8 * beat * k, 0, 0]; b.hand.R.grip = 0.62; A.chest = [0, sweep * 0.25 * k, 0]; A.uarmL = [-12 * k, 0, 2 * k]; A.farmL = [-42 * k, 0, 0];
  b.look.yaw = -sweep * 0.018; b.look.pitch = 0.02 + beat * 0.02;
};

export class Story {
  constructor(g) { this.g = g; this.reset(); }
  reset() {
    const { hero, mate, stage, ground, cam, ui } = this.g; ui.clear(); this.black = 1; this.fade = 1; this.shot = null; this.lookAt = null; this.follow = 0; this.mode = null; this.slow = 0; this.queue = []; this.qT = 0; this.wait = 0; this.pr = null; this.heard = new Set(); this.drone = 0; this.rage = 0; this.quake = 0; this.open = 0.25; this.hushK = 1; this.next = null; this.aimAt = null;
    stage.gateT = stage.gateK = 0; stage.flick = 0; stage.power = 1; stage.quiet = 0; ground.shut = true; hero.locked = false; hero.auto = hero.pose = null; hero.light = false; hero.crouch = false; hero.b.place(cx(1.5) - 0.34, 0, 1.55, 0.10); mate.b.place(cx(2.1) + 0.56, 0, 2.06, -1.9); mate.goal = { z: 2.06, off: 0.56, yaw: -2.0, stay: true }; cam.side = cam.sideS = 1; hero.locked = true; mate.talk = 0; mate.writeT = 0; mate.lookAt = null; cam.first = true; cam.yaw = 0.16; cam.pitch = 0.02; cam.stage = 0; cam.shot = null; cam.idle = 0;
    this.run = this.script(); this.cond = null; this.started = false;
  }
  say(who, text, hold) { const d = (hold ?? dur(text)); this.g.ui.say(who, text, d); if (who === M) this.g.mate.talk = d; return d; }
  *talk(lines) { while (this.queue.length || this.qT > 0) yield 0.05; for (const l of lines) { if (typeof l === 'number') yield l; else if (typeof l === 'function') l(); else yield this.say(...l) + 0.12; } }
  bg(...lines) { this.queue.push(...lines); }
  // talk that belongs to a place: walk away and it stops being yours to hear
  by(z, ...lines) { this.queue.push(...lines.map((l) => [...l, z])); }
  once(k, f) { if (this.heard.has(k)) return; this.heard.add(k); f(); }
  // wait for the player to come to a place and choose to act there
  *use(p, label, r = 1.5) { const g = this.g, h = g.hero; this.aimAt = p; for (;;) { const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z), near = d < r; this.pr = near ? label : null; if (near && g.inp.act) { this.pr = null; this.aimAt = null; g.sfx?.click(null, 0.35); return; } yield 0; } }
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

  *script() {
    const g = this.g, { hero, mate, stage, ground, cam, ui } = g, S = () => g.sfx, tap = (D, n, k, gap) => S()?.knock(D, n, k, gap);
    // ---- coming down. Dark, the cage, two voices
    S()?.cage(true); this.ride = 1; yield 1.6;
    yield* this.talk([[M, '耳、抜けたか。'], [J, 'まだだ。奥で、紙を丸めてるみたいな音がする。'], [M, '唾を飲め。三回。'], 0.9]);
    this.fade = 0; yield* this.talk([[M, '次のは、急に止まるぞ。'], 0.5]);
    S()?.cage(false); this.ride = 0; cam.shake(0.75); S()?.hit(0.9); S()?.play(S().clank[0], 1, null, { rate: 0.55, wet: 0.9 }); this.quake = 0.5; yield 1.3;
    yield* this.talk([[M, '最下層。九部屋、数えて帰る。いつも通りだ。'], [J, 'いつも通りって言った日に、いつも何か起きる。'], [M, 'じゃあ最悪の日だ。ほら、降りろ。']]);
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
      // everything behind the bars goes quiet at once
      stage.quiet = 1; this.hushK = 0; this.drone = 0; this.rage = 0; yield 1.0; stage.flick = 0.5; S()?.creak(null, 0.8); this.quake = 0.4; yield 1.1; stage.flick = 0; yield 1.5;
      const W = V(cx(45.3) + 2.5, 1.2, 45.3); tap(W, 1, 1.5); hero.auto = null; hero.locked = true; this.lookAt = W; hero.lookAt = W; mate.lookAt = W; this.shot = { pos: V(cx(46.4) - 0.2, 1.55, 47.3), look: V(cx(45.2) + 1.6, 1.3, 45.1), fov: 40, rate: 1.1 }; yield 2.0; tap(W, 2, 2, 0.5); yield 1.8;
      yield* this.talk([[M, '……そっちは、壁だ。']]); yield 0.5; stage.flick = 0.85; tap(W, 3, 3, 0.35); S()?.sting(1); cam.shake(0.8); this.quake = 1; yield 1.1; this.fade = 1; this.blackRate = 9; yield 1.4; stage.flick = 0; ui.clear(); ui.card('続く', 3.5); yield 4.5; ui.end(); while (true) yield 1; }
  }

  update(dt) {
    const g = this.g, { hero, cam, ui, mate } = g; this.black = damp(this.black, this.fade, this.blackRate ?? 1.5, dt); this.quake = Math.max(0, this.quake - dt * 0.8);
    if (this.ride) cam.trauma = Math.max(cam.trauma, 0.16 + noise2(g.time * 3, 2) * 0.05);
    // words in the background, one at a time
    if (this.qT > 0) this.qT -= dt; else if (this.queue.length) { const [w, t, z] = this.queue.shift(); if (z !== undefined && Math.abs(hero.pos.z - z) > 6.5) this.queue = this.queue.filter((l) => l[2] === undefined); else this.qT = this.say(w, t) + 0.12; }
    this.wait -= dt; let n = 0; while (this.wait <= 0 && n++ < 4) { const r = this.run.next(); if (r.done) break; this.wait = Math.max(this.wait, 0) + (r.value || 0); if (!r.value) break; }
    ui.prompt(this.pr ? 'act' : null, this.pr || ''); if (this.next && hero.pos.z > this.next.z + 5.5 && !hero.locked) this.once('back' + this.next.n, () => this.bg([M, `おい、${this.next.n}番がまだだ。`]));
    const c = this.next, near = c && c.open ? smooth(6.5, 1.5, Math.hypot(hero.pos.x - cx(c.z) - c.s * 2.4, hero.pos.z - c.z)) : 0; this.near = near; if (!this.lookAt && hero.lookAt && !hero.locked) hero.lookAt = null; if (this.lookAt) hero.lookAt = this.lookAt; else if (!hero.locked) hero.lookAt = null; void wrap; void mate;
  }
}
