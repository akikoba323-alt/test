// The third chapter: an empty room. One lie about a number, and forty minutes. The men who come down belong to the same side.
import * as THREE from 'three';
import { cx, yawAt, CAGE } from '../mine/line.js';
import { hold } from './people.js';
import { SLUMP as CLIP } from '../actor/moves.js';
import { V, J, M, G, smooth, clamp, K, at, head, grab, cutTo } from './stagecraft.js';
import { haul } from './deep.js';
import { sealed, pfOf } from './below.js';

// the nine who are left down here: z, metres off the middle, turned, what they do
const NINE = [[4.55, 2.04, -K / 2, 'sit'], [9.35, -1.85, K, 'tend'], [8.5, -1.85, K, 'lie'], [10.9, -2.00, -K / 2, 'lean'], [11.6, 2.05, -K / 2 - 0.3, 'kneel'], [24.6, 1.55, K / 2, 'sit'], [27.6, -0.55, K - 0.5, 'kneel'], [28.2, 0.85, K + 0.5, 'sit'], [17.4, 2.05, -K / 2, 'sit']];
const men = (s) => { NINE.forEach(([z, off, turn, n], i) => s.man(i, { x: cx(z) + off, z, yaw: yawAt(z) + turn, clip: CLIP[n] })); s.relief(1, 2, cx(8.5) - 1.85, 8.5, yawAt(8.5) + K); };
// down here, after the call: nobody has come, the cage is at the top
function quietBelow(st) {
  const g = st.g, { hero, mate, stage, ground, cam } = g, C = stage.cell; if (!st.heard.has('sunk')) sealed(st); st.heard.add('sunk'); men(stage); stage.stale(1, true); stage.lantern(2.02, 3.80, -2.5); stage.home(CAGE, 34); stage.gateT = 0; ground.zLow = 2.95; ground.zMax = 30.4; mate.noBoard = true; mate.goal = null; mate.hurt = 0.4; st.noRun = true; st.drone = 0.10; st.hushK = 0.35; cam.first = true; void hero; void C;
}
// one face, then the other. They are two metres apart and one of them sits on the floor
const low = (p, l, f = 34) => ({ pos: at(...p), look: at(...l), fov: f, rate: 0.9, cut: true });

// he has to say it to somebody, and then he takes the number off the wall
export function* erase(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui } = g, S = () => g.sfx, C = stage.cell; quietBelow(st); const fresh = st.cp === 'erase'; stage.power = 0.66;
  hero.b.place(at(3.30, 0.10).x, 0, 3.30, K); hero.locked = true; hero.pose = null; hero.lookAt = V(at(1.5).x, 1.9, 1.5); mate.b.place(C.face.x, 0, C.face.z, C.stand.yaw + K); mate.lookAt = V(C.stand.x + 1.2, 1.3, C.stand.z - 1.6); C.light(0.55); C.plate.write(1); C.plate.wipe(0); cam.view(K, 0.02); ui.goal(''); void fresh;
  const him = (f = 36, k = 0) => low([3.72 + 0.10 * k, 1.60 + 0.10 * k, 0.82], [4.60, 2.00, 0.70], f), me = (f = 34) => { const e = head(hero.b); return { pos: V(e.x + 0.62, e.y - 0.16, e.z + 0.42), look: V(e.x, e.y + 0.02, e.z), fov: f, rate: 0.9, cut: true }; }, back = { pos: at(4.55, 0.82, 1.22), look: at(1.55, -0.10, 1.66), fov: 41, rate: 0.5, cut: true };
  st.black = 1; st.shot = back; st.blackRate = 0.45; st.fade = 0; yield 4.2; st.shot = him(38); yield* st.talk([1.3, [G, '……何だって。'], 1.5]); st.shot = { ...back, pos: at(4.20, 0.70, 1.30), fov: 38 }; yield* st.talk([1.5, [J, '……許可が下りた。'], 1.8]);
  st.shot = him(35, 1); yield* st.talk([0.9, [G, '……そうか。'], 1.5, [G, 'やっと、撃てるのか。'], 0.7]); { const s0 = at(4.55, 2.04), q = at(3.45, 0.30); hero.go(q.x, q.z, Math.atan2(s0.x - q.x, s0.z - q.z)); hero.lookAt = at(4.50, 1.95, 0.82); } yield 1.3; st.shot = me(); yield* st.talk([0.7, [J, '全員だ。'], 1.9]);
  st.shot = him(33, 1.4); yield* st.talk([1.1, [G, '……全員。'], 1.3]); st.shot = me(32); yield* st.talk([0.5, [J, '……兵隊も。'], 1.2]); st.shot = him(31, 1.8); yield* st.talk([2.4, [G, '……何て、答えた。'], 0.7]); st.shot = me(31); yield* st.talk([0.9, [J, '部屋の数だけだ。あんたらの数は、聞かれてない。'], 1.1]); st.shot = him(31, 1.8); yield* st.talk([1.0, [G, '聞くまでも、ないんだろ。'], 1.9, [G, '四十分か。……瓶は、三十分だ。'], 1.7]);
  st.shot = me(33); hero.lookAt = V(C.plate.centre.x, 1.4, C.plate.centre.z); yield 1.6; hero.lookAt = null; st.free(); cam.view(-0.9, 0.03); ui.goal('13番の番号を消す'); st.bg([M, '……おい。誰からだった。'], [J, '……間違いだ。'], [M, 'あの電話に、間違いがあるか。']);
  // the same arm that wrote it. Chalk does not go altogether
  const P = C.plate; yield* st.use(P.stand, '袖で消す', 1.3); while (st.queue.length || st.qT > 0) yield 0; yield* st.goTo(P.stand.x, P.stand.z, P.yaw); hero.lookAt = P.centre; st.shot = { pos: V(P.centre.x + 0.58, P.centre.y + 0.10, P.centre.z + 0.46), look: P.centre.clone(), fov: 37, rate: 1.0, cut: true };
  { let w = 0, ph = 0, last = 0; const q = V(), put = (b, k) => { const s = Math.sin(ph * K * 2); P.spot(clamp(w * 1.05 - 0.52 + 0.05 * Math.cos(ph * K * 2), -0.46, 0.46), 0.30 * s, q); grab(b, 'R', V(q.x, q.y, q.z), [0.25, -0.15, -0.95], [-0.25, -0.80 - 0.12 * s, -0.45], k, 0.72); b.add.sp2 = [5 * k, 0, 0]; b.add.chest = [0, -4 * s * k, 0]; }; hero.pose = put; yield 0.8;
    const wipe = (to) => haul(st, '消す', () => 1 - w, (v) => { w = 1 - v; P.wipe(w); }, 1 - to, { kick: 0.13, top: 0.34, pull: 0.55, each: (v, dt) => { ph += dt * (0.5 + 3.4 * v); if (Math.floor(ph * 2) !== last) { last = Math.floor(ph * 2); S()?.rub?.(P.centre, clamp(0.4 + v * 1.6, 0, 1)); } } });
    yield* wipe(0.42); const face = (f = 31) => { const e = pfOf(mate); return { pos: C.W(0.14, 1.34, 0.30), look: V(e.x, e.y + 0.05, e.z), fov: f, rate: 0.8, cut: true }; }, his = () => { const e = head(hero.b); return { pos: V(e.x + 0.58, e.y + 0.04, e.z - 0.34), look: V(e.x, e.y + 0.03, e.z), fov: 34, rate: 0.9, cut: true }; }; mate.lookAt = hero.b; st.shot = face(); yield* st.talk([0.9, [M, '……消すなよ。書いたばかりだろ。'], 0.8]); st.shot = his(); hero.lookAt = mate.b; yield* st.talk([1.1, [J, '十三番は、空きだ。'], 1.3]); st.shot = face(30); yield* st.talk([0.9, [M, '……誰に言った。'], 0.5]); st.shot = his(); yield* st.talk([0.6, [J, '上に。'], 1.4]);
    hero.lookAt = P.centre; st.shot = { pos: V(P.centre.x + 0.44, P.centre.y + 0.16, P.centre.z + 0.52), look: P.centre.clone(), fov: 35, rate: 0.9, cut: true }; yield* wipe(1); hero.pose = null; yield 1.7;
    st.shot = face(31); hero.lookAt = mate.b; yield* st.talk([0.7, [M, 'お前が、数をごまかすとはな。'], 0.9]); st.shot = his(); yield* st.talk([0.5, [J, '声を出すな。咳もだ。'], 0.6]); st.shot = face(29); yield* st.talk([0.5, [M, '咳は、俺に言っても止まらない。'], 0.7, () => S()?.cough?.(pfOf(mate), 0.35), 1.6]); st.shot = his(); yield* st.talk([0.5, [J, '四十分でいい。'], 0.9]); st.shot = face(29); yield* st.talk([1.2, [M, '……四十分たったら、何が変わる。'], 1.9]); st.shot = his(); yield 2.2; }
  // the last thing in there that says somebody is in
  hero.lookAt = C.switch; st.shot = { pos: V(P.centre.x + 0.62, 1.52, P.centre.z + 0.72), look: V(C.switch.x, 1.36, C.switch.z), fov: 45, rate: 0.9, cut: true }; { let u = 0; hero.pose = (b, k, dt) => { u = Math.min(1, u + (dt || st.dt) / 0.9); grab(b, 'R', V(C.switch.x, C.switch.y - 0.01, C.switch.z), [0.3, -0.1, -0.95], [-0.1, -0.55, -0.80], k * smooth(0, 1, u), 0.45); b.hand.R.pinch = k; }; yield 1.1; st.pr = '灯りを消す'; while (!g.inp.act) yield 0; st.pr = null; C.light(0); yield 0.7; hero.pose = null; }
  hero.lookAt = null; yield* st.talk([1.6, [M, '……暗いな。'], 1.0, [J, '寝てろ。'], 1.6, [M, '寝るのは、嫌だ。'], 2.2, [M, '……起きた時、俺か分からん。'], 2.6]);
}

// they have less air than time. He goes from one to the next, and they put the lamps out
export function* wait(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui } = g, S = () => g.sfx, C = stage.cell, n = (z) => hero.pos.z > z; if (!st.heard.has('wiped')) { quietBelow(st); hero.b.place(C.plate.stand.x, 0, C.plate.stand.z, C.plate.yaw); mate.b.place(C.face.x, 0, C.face.z, C.stand.yaw + K); C.plate.write(1); C.plate.wipe(1); C.light(0); } st.heard.add('wiped');
  st.fade = 0; st.free(); hero.lookAt = null; st.hushK = 0.3; cam.view(0.1, 0.03); mate.lookAt = null; st.bg([G, '……おい。数えるやつ。こっちだ。']); ui.goal('奥の兵士のところへ'); stage.power = 0.66;
  while (!n(7.6)) yield 0; st.bg([G, 'なあ。瓶、持ってくるって言ってたか。'], [J, '……何も、言ってない。'], [G, '……だよな。']); hero.b.glance(at(9.3, -1.8, 0.7), 2.5);
  while (!n(10.2) || st.queue.length || st.qT > 0) { if (n(12.6)) break; yield 0; } hero.b.glance(at(10.9, -2.0, 1.4), 3); S()?.rule?.(at(10.9, -2.5, 1.2)); st.bg([G, '昨日は、三センチだった。'], [J, '……今日は。'], [G, '九センチだ。なのに、鳴らないんだよ。'], [J, '何が。'], [G, '地鳴りだ。山が、黙ってる。']);
  while (!n(18.6)) yield 0; { const b = at(20.5, 2.5, 1.5); hero.b.glance(b, 3.5); }
  while (!n(25.4) || st.queue.length || st.qT > 0) yield 0;
  // the gun has been looking the right way the whole time
  const q = at(26.6, -1.55), gun = at(27.4, -0.1, 1.0); yield* st.goTo(q.x, q.z, 0.5); hero.lookAt = at(28.2, 0.85, 0.85); const two = { pos: at(25.6, 1.45, 1.35), look: at(27.8, -0.35, 1.05), fov: 46, rate: 0.9, cut: true }, man = (f = 34) => ({ pos: at(26.9, 0.15, 1.18), look: at(28.2, 0.85, 0.86), fov: f, rate: 0.8, cut: true }), me = (f = 34) => { const e = head(hero.b); return { pos: V(e.x + 0.56, e.y - 0.14, e.z + 0.50), look: V(e.x, e.y + 0.02, e.z), fov: f, rate: 0.9, cut: true }; }; void gun;
  st.shot = two; yield* st.talk([1.6, [G, '上は、何て言ってた。'], 0.9]); st.shot = me(); yield* st.talk([0.6, [J, '……四十分だ。'], 0.7]); st.shot = man(); yield* st.talk([0.6, [G, 'そうじゃない。俺たちのことだ。'], 1.0]); st.shot = me(32); yield* st.talk([1.9, [J, '……全員だと。'], 1.4]); st.shot = man(32); yield* st.talk([2.0, [G, '……そうか。'], 2.0]);
  st.shot = { pos: at(29.0, -0.45, 1.42), look: at(22.0, 0.10, 1.05), fov: 40, rate: 0.5, cut: true }; yield* st.talk([1.6, [G, 'この銃、最初から出口を向いてるんだ。'], 1.1, [J, '……知ってる。'], 1.5]); st.shot = man(31); yield* st.talk([0.7, [G, '中のやつを、上へ行かせるなって言われた。'], 1.5, [G, '上から来るやつのことは、何も言われてない。'], 2.2]); st.shot = me(31); yield 2.0;
  st.shot = two; yield* st.talk([0.5, [G, '灯りを消せ。……目を慣らしとけ。'], 0.6]); for (const [z, off, p] of [[27.6, -0.5, 0.52], [24.6, 1.6, 0.40], [17.4, 2.0, 0.28], [11.6, 2.0, 0.18]]) { S()?.lampOff?.(at(z, off, 1.2)); stage.power = p; yield 0.9; } st.shot = man(33); yield* st.talk([1.2, [G, 'あんたは、13番の前にいろ。数えるやつがいないと、あいつらは動けない。'], 1.0]); st.shot = me(33); yield* st.talk([0.8, [J, '……十三番は、空きだ。'], 1.6]); st.shot = man(31); yield* st.talk([1.1, [G, '……そうだったな。'], 2.0]);
  hero.lookAt = null; st.free(); cam.view(K, 0.03); ui.goal('13番の前へ戻る'); while (hero.pos.z > 12.5) yield 0;
}

export const THIRD = ['erase', 'wait'], SCENES3 = { erase, wait };
void hold;
