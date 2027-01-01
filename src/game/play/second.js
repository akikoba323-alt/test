// The second chapter. What was missing below is already above; the man beside you is holding his sleeve.
// One function per scene; `st` is the story, which owns time, words and the staged view.
import * as THREE from 'three';
import { cx, yawAt, UP, LEVELS } from '../mine/line.js';
import { stageAbove, shift } from './above.js';
import { hold, sit, palm } from './people.js';
import { Prowl } from './prowl.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), J = 'ジョナ', M = 'マーカス', G = '兵士', H = 'ホルト', W = '女性職員', N = '男性職員';
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const SECOND = ['up', 'undress', 'gate', 'mess', 'shelves', 'record'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const K = Math.PI, at = (z, off, y = 0) => V(cx(z) + off, y, z), head = (b) => b.boneWorld('head', V());
const STOP = LEVELS[1].y - 0.30;      // the cage never stops quite level
const guard = (st, k) => st.g.stage.nLow + 7 + k;      // the four men on level 08

// where the torn place on his right sleeve is now, and which way it faces (the same spot the cloth shader cuts)
const TURN = 0;      // how far he rolls the forearm to look at it himself
const CUT = V(-0.4428, 1.1828, 0.0671), AXIS = V(-0.4428, 1.1628, 0.0311);
function wound(b, p, n) {
  const sk = b.skeleton, i = sk.bones.indexOf(b.b.farmR), m = sk.bones[i].matrixWorld; sk.bones[i].updateWorldMatrix(true, false);
  p.copy(CUT).applyMatrix4(sk.boneInverses[i]).applyMatrix4(m); n.copy(AXIS).applyMatrix4(sk.boneInverses[i]).applyMatrix4(m); n.subVectors(p, n).normalize(); return p;
}
// keep a camera inside the cage
const inCage = (st, p) => { const c = st.g.stage.cage.root; c.updateMatrixWorld(true); c.worldToLocal(p); p.x = Math.max(-0.86, Math.min(0.86, p.x)); p.z = Math.max(-0.84, Math.min(0.88, p.z)); p.y = Math.min(2.1, p.y); return c.localToWorld(p); };

export function stageSecond(st, from = 'up') {
  stageAbove(st, 'ride'); const g = st.g; g.stage.suits[3].visible = false; g.uCut.set(1.35, 1); g.hero.canLight = true; st.drone = 0.3;
  for (const p of Object.values(g.people)) p.b.group.visible = false; if (from === 'up') shift(st, LEVELS[1].y - 7.5); else g.uCut.set(2, 1); g.uCut0.copy(g.uCut);
  const n = SECOND.indexOf(from), D = g.stage.up.doors, hs = g.stage.up.handset; st.supper = null; st.rev = true; hs.position.copy(hs.userData.home); hs.rotation.set(0, yawAt(-36.25), 0); hs.updateMatrixWorld(true); hs.userData.cord();
  if (n > 1) { const [a, b] = { gate: [at(-42.9, 0.1), at(-43.6, -0.75)], mess: [at(-32.3, 0.05), at(-33.1, -0.45)], shelves: [at(-23.7, -0.9), at(-24.5, 0.1)], record: [at(-8.95, 0.95), at(-8.6, 1.55)] }[from]; g.hero.wear(0); g.mate.wear(0); g.hero.light = g.hero.canLight = false; g.stage.suits[3].visible = true; g.hero.b.place(a.x, 0, a.z, 0); g.mate.b.place(b.x, 0, b.z, 0); g.mate.goal = null; g.cam.view(0, 0.05); D.suits.t = D.suits.k = 1; D.land.t = D.land.k = 0; if (from === 'gate') st.calling = { p: at(-5, 0.49, 0.95), t: 1.5, k: 1 }; else D.steel.t = D.steel.k = 1; if (from === 'record') { dark(st); nest(st); } }
}

// coming up, the cage stops where it should not, and somebody on the telephone is being told to wait
function* stuck(st) {
  const g = st.g, { hero, mate, stage, cam, ui } = g, S = () => g.sfx, out = (y = 1.3, z = 4, x = 0) => V(cx(UP + z) + x, g.ground.lift + y, UP + z);
  ui.goal(''); hero.locked = false; mate.goal = { z: UP + 1.98, off: -0.60, yaw: 0.5, stay: true }; cam.view(0.1, 0.02); S()?.cage(true); st.ride = 1; st.lookK = 0.4; st.blackRate = 0.7; st.fade = 0;
  const climb = function* (to, top) { let v = 0; while (g.ground.lift < to - 0.002) { const left = to - g.ground.lift; v += Math.max(-2.2, Math.min(0.55, Math.min(top, Math.sqrt(2 * 0.7 * left) + 0.02) - v)) * st.dt * 2; shift(st, Math.min(left, Math.max(0.03, v) * st.dt)); cam.trauma = Math.max(cam.trauma, 0.10); yield 0; } };
  st.later(1.6, () => st.bg([M, '……あと二層で、上だ。'], [J, '手。下げるな。'], [M, '分かってる。']));
  yield* climb(STOP, 0.95);
  // it stops hard
  st.ride = 0; S()?.cage(false); S()?.play(S().clank[1], 1.3, null, { rate: 0.45, wet: 0.9 }); cam.shake(0.55); st.quake = Math.max(st.quake, 0.35); stage.flick = 0.5; yield 0.5; stage.flick = 0; st.drone = 0.15; yield 0.4; S()?.click(null, 0.5); hero.light = true;
  st.lookAt = out(1.35, 5.2, -0.5); hero.lookAt = st.lookAt; mate.lookAt = st.lookAt; yield 1.1; yield* st.talk([[M, '……止まったぞ。'], 0.8, [J, '08だ。降りる層じゃない。']]);
  stage.man(guard(st, 2), { clip: 0 }); stage.walk(guard(st, 0), cx(-55.7) - 0.95, -55.7, 1.1, 6, 2.7); S()?.play(S().clank[0], 0.5, V(cx(-55), STOP + 1, -55), { rate: 0.8, wet: 0.9 });
  // one half of a telephone call
  hero.locked = true; hero.go(cx(UP + 1.22) + 0.32, UP + 1.22, -0.55); hero.lookAt = out(1.4, 4.2, -0.9); st.lookAt = null; st.shot = { pos: out(1.55, 1.7, 0.10), look: out(1.42, 4.8, -0.85), fov: 44, rate: 0.9 };
  yield* st.talk([1.0, [G, '……そうだ、四体だ。下で止めた。'], 1.5, [G, '許可は。'], 2.0, [G, '何時間、そう言ってる。'], 1.4, [G, 'こっちは九十七だ。次に割れたら、入れる所がない。'], 1.8]);
  // meanwhile, a hand's breadth from you: he lifts his own hand off the tape to see, and finds you seeing
  { const at = mate.b.boneWorld('ftwR', V()), peek = { k: 0, t: 0 }, lo = V(); let want = 0;
    mate.hurt = 1; mate.show = 0.12; mate.lookAt = at; mate.pose = (b, k, dt) => { peek.k += (want - peek.k) * (1 - Math.exp(-(dt || st.dt) * (want ? 4.5 : 9))); const H = b.hand.L; b.boneWorld('ftwR', lo); H.p.copy(lo); H.p.y += 0.045 + peek.k * 0.062; H.p.x += Math.sin(b.yaw + 1.3) * peek.k * 0.10; H.p.z += Math.cos(b.yaw + 1.3) * peek.k * 0.10; H.q = null; H.pole = null; H.grip = 0.75 - peek.k * 0.35; H.w = 1; const F = b.add.farmR; if (F) F[1] += TURN * (0.35 + 0.65 * peek.k); };
    mate.goal = { z: UP + 1.90, off: -0.52, yaw: 2.75, stay: true }; yield 1.5; const n = V(), look = V(), h = mate.b.boneWorld('head', V()), q = hero.b.boneWorld('head', V()), d = V().subVectors(q, h).setY(0), l = d.length(); d.divideScalar(l);
    // (he has turned his back to the gate, so that nobody out there sees)
    // one place to look from, where his eyes are: down at the sleeve, then up at the face
    const eye = inCage(st, V(h.x + d.x * 0.76 - d.z * 0.10, h.y + 0.04, h.z + d.z * 0.76 + d.x * 0.10)); wound(mate.b, at, n); look.copy(at); st.shot = { pos: eye, look, fov: 30, rate: 1.1 }; hero.lookAt = at; yield 1.0; want = 1; S()?.cloth(0.5);
    for (let t = 0; t < 3.2; t += st.dt) { wound(mate.b, at, n); look.lerp(at, 1 - Math.exp(-st.dt * 5)); g.uCut.x = 1.35 + 0.65 * Math.min(1, t / 2.6); yield 0; }
    mate.lookAt = q; yield 0.45; want = 0; S()?.cloth(0.7); yield 0.35; for (let t = 0; t < 1.5; t += st.dt) { mate.b.boneWorld('head', h); look.lerp(h, 1 - Math.exp(-st.dt * 3.2 * Math.min(1, t * 2.5))); st.shot.fov += (37 - st.shot.fov) * (1 - Math.exp(-st.dt * 2.5)); yield 0; }
    yield* st.talk([[M, '……何だ。'], 1.3, [J, '……何でもない。'], 0.9]); mate.pose = null; mate.show = 0; mate.hurt = 0.55; }
  st.free(); st.shot = null; st.lookAt = out(1.4, 4.0, -0.9); hero.lookAt = mate.lookAt = st.lookAt;
  yield* st.talk([0.6, [G, '……了解。待つ。'], 1.0, [G, '籠の二人。袖は。'], 0.7, [J, '見せた。下で。'], 1.6, [G, '……上げろ。']]);
  S()?.play(S().clank[0], 0.9, null, { rate: 0.6, wet: 0.9 }); S()?.cage(true); st.ride = 1; cam.shake(0.35); yield 0.5; st.lookAt = hero.lookAt = mate.lookAt = null; yield* climb(0, 1.0); st.ride = 0; S()?.cage(false); cam.shake(0.25); st.lookK = 1;
}

// the same room, the other way round: one of them takes the suit off, the other one only the mask
function* undress(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui } = g, S = () => g.sfx, D = stage.up.doors, s5 = stage.nLow + stage.up.posts.length - 1;
  st.fade = 0; st.rev = true; hero.locked = false; hero.auto = null; st.noRun = true; st.drone = 0.12; D.land.t = 1; D.suits.t = 0; ground.zMin = undefined; mate.pose = null; mate.hurt = 0.55; mate.show = 0; g.uCut0.copy(g.uCut); stage.man(s5, { yaw: yawAt(-56) - 1.5, clip: 9 });
  S()?.gate(at(-57.2, 0, 1.2)); stage.gateT = 1; ground.shut = false; cam.view(0, 0.04); yield 0.8; ui.goal('着替え部屋へ戻る'); mate.goal = { z: -53.4, off: 0.35 };
  while (hero.pos.z < -56.6) yield 0; stage.man(s5, { yaw: yawAt(-56) - 0.9 }); yield* st.talk([[G, '二人か。'], 0.5, [M, '……二人だ。']]);
  const YW = 0.9; mate.goal = { z: -46.5, off: -1.02, yaw: YW, stay: true }; while (hero.pos.z < -47.4) yield 0; D.land.t = 0; S()?.door(); ground.zMin = -49.18; mate.hurt = 0; mate.lookAt = null;
  // his own suit goes back on the rail it came from; the view is on the man who is not undressing
  const rail = at(-45.9, 1.55); ui.goal('着替える'); yield* st.use(rail, '防護服を脱ぐ', 1.35); yield* st.goTo(rail.x - 0.12, rail.z, K / 2); S()?.zip(); for (let t = 0; t < 4 && !mate.arrived; t += st.dt) yield 0; yield 0.9;
  { const e = head(mate.b), c = Math.cos(YW), n = Math.sin(YW), look = e.clone().setY(e.y - 0.06); st.shot = { pos: V(e.x + n * 0.86 + c * 0.34, 1.56, e.z + c * 0.86 - n * 0.34), look, fov: 37, rate: 1.5 }; let k = 0, off = 0;
    // both hands up to the straps, the mask comes down, and he breathes
    mate.pose = (b, dt0) => { const dt = dt0 || st.dt; k += ((off > 1 ? 0 : 1) - k) * (1 - Math.exp(-dt * (off > 1 ? 2.6 : 3.4))); const q = b.boneWorld('head', V()), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), dn = Math.min(1, off) * 0.42; for (const [s, i] of [['L', 1], ['R', -1]]) { const H = b.hand[s]; H.p.set(q.x + cy * i * 0.105 + sy * (0.10 + dn * 0.55), q.y + 0.01 - dn, q.z - sy * i * 0.105 + cy * (0.10 + dn * 0.55)); H.q = null; H.pole = null; H.grip = 0.5; H.w = k; } b.look.pitch = 0.22 * k; };
    yield 1.5; S()?.cloth(1.0); mate.wear(0); hero.wear(0); hero.light = false; hero.canLight = false; stage.suits[3].visible = true;
    for (let t = 0; t < 0.9; t += st.dt) { off = t / 0.9; yield 0; } off = 2; mate.b.effort = 0.9; yield 1.3; mate.pose = null; }
  // Jonah comes over, close enough to keep it between the two of them
  const hx = cx(-46.15) - 0.06, hz = -46.15, toH = Math.atan2(hx - mate.pos.x, hz - mate.pos.z), dx = Math.sin(toH), dz = Math.cos(toH); mate.goal = { z: -46.5, off: -1.02, yaw: toH - 0.12, stay: true };
  { const e = head(mate.b); hero.auto = null; st.shot = { pos: V(hx + dx * 0.78 - dz * 0.30, 1.64, hz + dz * 0.78 + dx * 0.30), look: V(e.x + dx * 0.25, e.y - 0.07, e.z + dz * 0.25), fov: 38, rate: 1.1 }; yield* st.goTo(hx, hz, toH + K); hero.lookAt = e; mate.lookAt = V(mate.pos.x + dx * 0.9, 0.9, mate.pos.z + dz * 0.9); }
  yield* st.talk([0.6, [J, '脱がないのか。'], 1.0, [M, '寒いんだ。'], 0.6, [J, '上は、暖かいだろ。'], 1.3]); mate.lookAt = head(hero.b); yield* st.talk([0.5, [M, '……じゃあ、俺が寒いんだ。'], 1.2]);
  // the sleeve, for as long as he lets it be seen; then his face, near
  { mate.hurt = 0.5; const w = mate.b.boneWorld('ftwR', V()), look = w.clone(), eye = V(hx - dz * 0.18, 1.56, hz + dx * 0.18); hero.lookAt = w; yield 0.5; mate.b.boneWorld('ftwR', look); st.shot = { pos: eye, look, fov: 31, rate: 1.0 }; for (let t = 0; t < 2.4; t += st.dt) { mate.b.boneWorld('ftwR', w); look.lerp(w, 1 - Math.exp(-st.dt * 5)); yield 0; } yield* st.talk([[J, '手、見せろ。'], 0.8]);
    mate.hurt = 0.15; for (let t = 0; t < 1.3; t += st.dt) { const e = head(mate.b); look.lerp(e, 1 - Math.exp(-st.dt * 3.4 * Math.min(1, t * 2.5))); yield 0; } hero.lookAt = head(mate.b); yield* st.talk([[M, 'さっき巻いただろ。二重に。'], 1.4]); }
  // both of them, from the side, and the number between them
  { const mx = (hero.pos.x + mate.pos.x) / 2, mz = (hero.pos.z + mate.pos.z) / 2; st.shot = { pos: V(mx - dz * 1.62, 1.50, mz + dx * 1.62), look: V(mx, 1.48, mz), fov: 38, rate: 0.9 }; yield* st.talk([0.7, [M, 'ジョナ。今日の数、いくつで書いた。'], 1.2, [J, '……二百九十一。'], 1.0, [M, 'それでいい。'], 0.5]); }
  // and above them
  { const d = V(cx(-45.2) + 0.75, 2.35, -45.2), m = V(d.x - 1.5, 1.35, d.z - 1.7); S()?.drag(d, 1.1); g.fx.grit(d.clone().setY(2.0), 20, 0.5); st.quake = Math.max(st.quake, 0.06); hero.lookAt = d; mate.lookAt = d; st.shot = { pos: m, look: d, fov: 50, rate: 1.7 }; yield 1.6; S()?.drag(V(d.x, d.y, d.z + 1.2), 0.9); g.fx.grit(V(d.x, 2.0, d.z + 0.9), 14, 0.4); yield* st.talk([0.8, [M, '……地鳴りだ。'], 1.3, [J, '……ああ。']]); }
  mate.lookAt = hero.lookAt = null; st.free(); cam.view(0, 0.05); st.calling = { p: at(-5, 0.49, 0.95), t: 0.4, k: 1 }; ui.goal('検問へ戻る'); D.suits.rate = 1.5; D.suits.t = 1; S()?.door(); ground.zMin = undefined; mate.hurt = 0.5; mate.goal = { z: -43.2, off: -0.35 }; while (hero.pos.z < -42.4) yield 0;
}

// the checkpoint again, from behind. Far away a telephone rings that nobody picks up, and then somebody does
function* gate(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui, people: Q } = g, S = () => g.sfx, D = stage.up.doors, hd = Q.holt, hs = stage.up.handset, door = at(-31.6, 0, 1.5), tap = (n, k = 1) => { for (let i = 0; i < n; i++) st.later(i * 0.44 + Math.random() * 0.03, () => S()?.nz(2300, 1500, 3.5, 0.045, 0.14 * k, { a: 0.001, wet: 0.02 })); };
  st.fade = 0; st.noRun = true; hero.locked = false; hero.auto = null; ground.zMin = undefined; ground.zTop = -32.2; seat(st); st.drone = 0.05; D.steel.t = D.steel.k = 0; hd.b.group.visible = true; hd.place(cx(-35.9) + 0.42, -35.85, 0.1); hd.act = null; hd.look = door; hd.face = null; mate.hurt = 0.35; mate.goal = { z: -38.35, off: -0.62, yaw: 0.25, stay: true }; mate.lookAt = null; ui.goal('検問へ戻る');
  while (hero.pos.z < -38.9) yield 0; hd.walk({ x: cx(-35.9) + 0.30, z: -35.95, yaw: K - 0.1, v: 0.6 }); yield 0.5; hd.look = hero.b;
  const p = at(-37.15, 0.16); yield* st.goTo(p.x, p.z, 0.05); hero.lookAt = hd.b; st.shot = { pos: at(-38.05, 0.62, 1.60), look: at(-36.0, 0.10, 1.50), fov: 38, rate: 1.1 };
  yield* st.talk([[H, '遅かったな。'], 0.5, [M, '籠が止まった。'], 0.6, [H, 'こっちも止まってる。']]); hd.look = door; hero.lookAt = door; yield* st.talk([1.4, [H, '記録室の内線だ。十五分、誰も取らない。'], 0.7, [J, 'イレーナは。'], 0.9]); hd.look = hero.b; hero.lookAt = hd.b; yield* st.talk([[H, '席を外してるんだろう。……そう思うことにしてる。'], 0.9]);
  // he has seen the suit that should have stayed behind
  for (let t = 0; t < 3 && !mate.arrived; t += st.dt) yield 0; hd.look = mate.b; mate.lookAt = V(mate.pos.x + 0.5, 1.0, mate.pos.z + 1.2); { const e = head(mate.b); st.shot = { pos: V(e.x + 0.62, 1.54, e.z + 1.05), look: V(e.x + 0.10, e.y - 0.14, e.z), fov: 37, rate: 1.2 }; } hero.lookAt = mate.b.boneWorld('head', V());
  yield* st.talk([0.6, [H, 'お前。それを着たまま通る気か。'], 1.1, [M, '寒いんだ。'], 1.2]); { const w = mate.b.boneWorld('ftwR', V()), e = head(hd.b), q = at(-36.55, 0.62); st.shot = { pos: V(q.x - 0.15, 1.58, q.z - 0.55), look: V(e.x, e.y - 0.03, e.z), fov: 31, rate: 1.2 }; hd.look = w; yield 1.6; }
  // it stops
  st.calling = null; st.drone = 0; st.hushK = 0; yield 1.7; hd.look = door; hero.lookAt = door; mate.lookAt = door; st.shot.look = st.shot.look.clone(); yield 1.5; yield* st.talk([[H, '……止んだ。'], 0.8]);
  // the field telephone on his own table, to his ear, and then to Jonah's
  const tb = at(-36.25, 1.38, 0.97), grip = { k: 0, to: 0, on: false }, q0 = hs.quaternion.clone(), pos = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(); hd.look = tb; hd.walk({ x: cx(-36.2) + 0.80, z: -36.18, yaw: K * 0.58, v: 0.7 }); yield 1.5;
  hd.act = (b, t, dt, k) => { grip.k += (grip.to - grip.k) * (1 - Math.exp(-dt * 3.2)); const H1 = b.hand.R, u = Math.min(1, grip.k), o = Math.max(0, grip.k - 1); hold(b, 'R', -0.125 + o * 0.08, 1.585, 0.085 + o * 0.44, 1, [0.9, 0, 0.35], [0.15, -0.9, -0.25], 0.72); H1.p.lerp(tb, 1 - u); if (u < 0.05) H1.p.copy(tb); H1.w = k; { const l = (1 - u) * k; b.add.sp1 = [13 * l, 0, 0]; b.add.sp2 = [13 * l, 0, 0]; b.add.chest = [9 * l, -10 * l, 0]; } if (grip.on) { b.boneWorld('handR', pos); q1.setFromEuler(e1.set(0, b.yaw + K / 2 - o * 0.5, 1.25 * u)); pos.y += 0.035 * u; hs.position.lerp(pos, Math.min(1, dt * 22)); hs.quaternion.slerp(q2.copy(q0).slerp(q1, u), Math.min(1, dt * 12)); hs.userData.cord(); } };
  for (let t = 0; t < 2.2 && (t < 1.0 || (hd.b.handE?.R.miss ?? 0) > 0.03); t += st.dt) yield 0; grip.on = true; grip.to = 1; S()?.click(null, 0.5); yield 0.9; hd.look = at(-36.9, 2.1, 1.25); { const e = head(hd.b); st.shot = { pos: V(e.x + 0.62, 1.58, e.z + 0.34), look: V(e.x - 0.02, e.y - 0.05, e.z), fov: 36, rate: 1.1 }; } yield 0.9; yield* st.talk([[H, '……誰だ。'], 1.0]); tap(5); yield 3.3; yield* st.talk([[H, 'イレーナか。'], 0.5]); tap(5); yield 2.6;
  { const q = at(-36.80, 0.24); hd.look = hero.b; hd.walk({ x: hd.pos.x, z: hd.pos.z, yaw: Math.atan2(q.x - hd.pos.x, q.z - hd.pos.z) + 0.12, v: 0.5 }); hero.lookAt = hs.position; yield 0.5; grip.to = 1.95; yield* st.goTo(q.x, q.z, 0.75); const e = head(hero.b); st.shot = { pos: V(e.x + 0.70, 1.60, e.z + 0.66), look: V(e.x + 0.03, e.y - 0.04, e.z), fov: 33, rate: 1.1 }; } hero.lookAt = V(hero.pos.x + 0.1, 1.15, hero.pos.z + 1.6); yield 0.8; tap(5, 1.25); yield 3.2; yield* st.talk([[J, '……五回。'], 0.6]); tap(5, 1.25); yield 3.0;
  yield* st.talk([[H, '何の話だ。'], 0.9]); hero.lookAt = mate.b.boneWorld('head', V()); mate.lookAt = head(hero.b); yield* st.talk([[J, '足りなかったのは、五だ。'], 1.3]); { const e = head(mate.b); st.shot = { pos: V(e.x + 0.48, 1.56, e.z + 0.86), look: V(e.x, e.y - 0.05, e.z), fov: 34, rate: 1.3 }; } yield* st.talk([0.5, [M, '……落ちてきたのは、四。'], 1.4]);
  grip.to = 1; hd.look = mate.b; yield 0.3; { const e = head(hd.b); st.shot = { pos: V(e.x - 0.62, 1.58, e.z - 0.80), look: V(e.x, e.y - 0.06, e.z), fov: 35, rate: 1.2 }; } hd.look = hero.b; hero.lookAt = hd.b; yield* st.talk([0.9, [H, '……食堂に、まだ人がいる。'], 0.5, [H, '走るな。騒ぐな。お前らで、連れ出せ。'], 1.0]); hd.look = mate.b; yield* st.talk([[H, '袖の話は、後だ。'], 0.6]);
  st.free(); cam.view(0, 0.04); hero.lookAt = mate.lookAt = null; st.hushK = 1; D.steel.rate = 1.1; D.steel.t = 1; S()?.door(); ground.zTop = undefined; ui.goal('記録室へ行く。走らない'); mate.goal = { z: -32.6, off: -0.5 }; hd.look = door; while (hero.pos.z < -31.9) yield 0;
}

// who sits at supper, and how; they are there before the door to them opens
function seat(st) {
  const { man1: m1, man2: m2, woman1: w1 } = st.g.people, sup = st.supper = { cover: 0, talk: 0 }; let ck = 0, hush = 0; [m1, w1, m2].forEach((q, i) => { q.mug = st.g.stage.up.cups[i]; q.mugAt = null; });
  // a cup has been covered with a palm in this room so often that the hand does it alone
  const eat = (phase, cupX, other) => sit(0.475, [0.05, 0.40], [0.07, 0.34], (b, t, dt, k) => { ck += (sup.cover - ck) * (1 - Math.exp(-dt * 3)); hush += (sup.talk - hush) * (1 - Math.exp(-dt * 2)); const u = (t * 0.155 + phase) % 1, d = smooth(0.30, 0.42, u) * (1 - smooth(0.56, 0.72, u)) * (1 - ck) * (1 - hush), c = cupX; hold(b, 'R', -0.07 - ck * 0.02, 0.83 + d * 0.33, 0.43 - d * 0.20, k, [1, 0, 0.2], [-0.2, 0.05, -1], 0.62); hold(b, 'L', 0.16 + (c - 0.16) * ck, 0.805 + ck * 0.075, 0.40 + ck * 0.03, k, [0, 1, 0], [0.3 - ck * 0.5, 0, -0.9], 0.15 - ck * 0.10); b.look.pitch = (other ? 0.12 : 0.28) + d * 0.1; });
  for (const p of [m1, m2, w1]) { p.b.group.visible = true; p.soft = false; p.look = null; p.face = null; p.path.length = 0; }
  m1.place(cx(-25.0) - 2.0, -25.0, K / 2); m1.act = eat(0, -0.05, true); w1.place(cx(-25.42) - 0.60, -25.42, -K / 2); w1.act = eat(0.45, -0.05, true); m2.place(cx(-28.6) - 2.0, -28.6, K / 2); m2.act = eat(0.72, -0.05, false); m1.look = w1.b; w1.look = m1.b;
}
// people at their supper, who know nothing. They have to be walked out of here without being told why
function* mess(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui, people: Q } = g, S = () => g.sfx, D = stage.up.doors, { man1: m1, man2: m2, woman1: w1 } = Q;
  st.fade = 0; st.rev = true; st.noRun = true; hero.locked = false; hero.auto = null; st.drone = 0; st.hushK = 1; ground.zMin = undefined; ground.zTop = -25.7; D.steel.t = 1; D.racks.t = 1; mate.hurt = 0.3; mate.goal = { z: -30.0, off: 0.55 };
  if (!st.supper) seat(st); const sup = st.supper; ui.goal('記録室へ行く。走らない');
  const spot = { x: cx(-26.35) + 0.05, z: -26.35 }; let shook = 0; st.bg([W, 'スープ、しょっぱくない？'], [N, '塩の山で働いてて、何言ってんだ。'], [W, 'あれ。電話、止まった。'], [N, 'やっとか。']);
  st.pr = null; for (;;) { const d = Math.hypot(hero.pos.x - spot.x, hero.pos.z - spot.z); if (!shook && hero.pos.z > -29.4) { shook = 1; S()?.knock(V(cx(-20), -6, -20), 2, 0.8, 0.5); st.quake = Math.max(st.quake, 0.14); cam.shake(0.10); sup.cover = 1; for (const q of [[-1.3, -25.1], [-1.2, -28.7], [0.2, -27]]) g.fx.grit(V(cx(q[1]) + q[0], 2.75, q[1]), 12, 0.5); st.later(3.4, () => { sup.cover = 0; }); st.later(0.9, () => st.bg([W, 'それで、犬がね。靴を、片方だけ持ってくのよ。'], [N, '片方だけか。'])); } if (d < 1.9) { st.pr = '声をかける'; st.aimAt = spot; if (g.inp.act) break; } else st.pr = null; yield 0; }
  sup.talk = 1; st.pr = null; st.aimAt = null; st.cut(); S()?.cloth(0.4); mate.goal = { z: -27.25, off: 0.72, yaw: -0.55, stay: true }; hero.lookAt = w1.b.boneWorld('head', V());
  st.shot = { pos: at(-24.10, -1.15, 1.42), look: at(-26.2, -0.25, 1.38), fov: 42, rate: 1.1 }; yield* st.goTo(spot.x, spot.z, -0.95); w1.look = hero.b; m1.look = hero.b; yield* st.talk([0.4, [J, 'みんな。ホルトが呼んでる。検問まで。'], 0.5]);
  { const a = head(m1.b), b = head(w1.b); st.shot = { pos: at(-26.92, -1.12, 1.46), look: V((a.x + b.x) / 2 + 0.05, 1.10, (a.z + b.z) / 2), fov: 43, rate: 1.2 }; } yield* st.talk([0.4, [W, '今？　まだ食べてるんだけど。'], 0.4, [J, '今。'], 1.1, [N, '……何かあったのか。'], 0.4]);
  // the word they have all been given for it, and now he is the one who says it
  { const e = head(hero.b); hero.lookAt = m1.b.boneWorld('head', V()); st.shot = { pos: V(e.x - 0.72, 1.54, e.z + 0.52), look: V(e.x + 0.03, e.y - 0.05, e.z), fov: 32, rate: 1.1 }; } yield* st.talk([1.9, [J, '……地鳴りだ。'], 1.4]);
  { const e = head(m1.b); st.shot = { pos: V(e.x + 0.98, e.y + 0.10, e.z - 0.42), look: V(e.x, e.y - 0.05, e.z), fov: 33, rate: 1.1 }; } yield* st.talk([0.5, [N, '地鳴りなら、いつものことだろ。'], 1.6, [N, '……二枚、はめたか。'], 1.0]);
  // his answer is heard on the face of the man who asked
  for (let t = 0; t < 0.5; t += st.dt) { st.shot.fov += (29 - st.shot.fov) * (1 - Math.exp(-st.dt * 0.7)); yield 0; } yield* st.talk([[J, '……はめた。'], 1.7]); m1.act = null; S()?.board(at(-25, -2.0, 0.45), 0.5); st.shot = { pos: at(-26.98, -0.98, 1.60), look: at(-25.0, -1.45, 1.28), fov: 46, rate: 1.0 }; yield* st.talk([0.9, [N, '……行くぞ。皿は置いとけ。'], 0.3]);
  w1.act = null; m2.act = null; m2.look = m1.b; m1.look = null; yield 0.8; const out = (z, off) => ({ x: cx(z) + off, z, v: 1.05 });
  m1.walk(out(-23.85, -2.0), out(-23.75, -0.35), out(-25.2, 0.02), out(-29.2, 0.30), out(-31.5, 0.02), { ...out(-34.0, -0.1), yaw: K }); m2.walk(out(-27.05, -2.0), out(-27.0, -0.9), out(-29.6, -0.05), out(-31.5, 0.02), { ...out(-34.9, 0.0), yaw: K }); w1.walk({ ...out(-25.42, -0.28), v: 0.6 }); yield 0.9; w1.look = hero.b; st.free(); hero.lookAt = null; mate.goal = { z: -24.3, off: 0.62 };
  yield* st.talk([[W, 'イレーナも呼んでくる。'], 0.5, [J, '俺が行く。'], 0.8, [W, '……そう？　じゃ、スープ残しといて。']]); w1.look = null; w1.walk(out(-26.8, 0.10), out(-29.4, 0.05), out(-31.5, 0.02), { ...out(-34.4, 0.35), yaw: K }); ground.zTop = undefined; ui.goal('棚の奥の記録室へ');
  st.later(3.2, () => st.bg([M, '便利な言葉だな。'], [J, '……ああ。'])); while (hero.pos.z < -22.7) yield 0;
}

// what it looks like up here after one of them has come down through the pipe
function dark(st) { const { stage, ductUp } = st.g; if (ductUp.torn === null) { ductUp.tear(-5.35); ductUp.k = 1; ductUp.want = 0; } stage.off.push([-20.4, -13.2, 0.05, 0, -1], [-14.5, -13.2, 0.05, 0, 1], [-19.5, -18.5, 0.05, 0, 1], [-9.6, -4.5, 0.55], [-3, -2, 1.9]); }
// Irena on the floor behind her table, where nobody can see her from the door: the receiver in one hand, a fingernail of the other on it
function nest(st) {
  const g = st.g, I = g.people.irena, ph = g.stage.up.phone, n = st.nest = { tap: 1, k: 1, t: 0, n: 0, hit: 0, hold: 1, up: 0 }, m4 = new THREE.Matrix4(), pos = V(), tmp = V(), tip = V(), cap = V(0, 0.5, 0), X = V(), Y = V(), Z = V(), W = V(); I.b.group.visible = true; I.soft = false; I.path.length = 0; I.place(cx(-4.3) + 0.06, -4.24, 0.10); I.look = null; I.face = { down: 0.25 }; ph.off(true); g.stage.up.blank.visible = true; g.stage.up.blank.position.set(cx(-5) - 0.05, 0.934, -4.74); g.stage.up.blank.rotation.set(0, K * 1.5, 0); for (const it of Object.values(g.stage.up.items)) it.visible = false;
  I.act = (b, t, dt, k) => {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), u = 1 - n.up; b.hipOff.set(0, (0.135 - (b.P.hipY - 0.014)) * u, -0.02 * u); b.stand.L = [0.07 * u, 0.50 * u]; b.stand.R = [0.01 * u, 0.33 * u]; b.add.sp1 = [7 * u, 0, 0]; b.add.sp2 = [12 * u, 0, 0]; b.add.chest = [9 * u, 0, 0];
    // five, and a rest, and five
    n.t += dt; n.hit = Math.max(0, n.hit - dt * 7); if (n.tap && n.t > (n.n % 5 === 0 ? 2.2 : 0.43)) { n.t = (Math.random() - 0.5) * 0.05; n.n++; n.hit = 1; g.sfx?.put('earpiece', -25, pos, { rate: 0.95 + Math.random() * 0.08, wet: -9, vary: 1 }); }
    const l = (x, y, z, v) => v.set(c * x + s * z, y, -s * x + c * z), H = b.hand.L, y = 0.34 + 0.52 * n.up; b.add.sp1[0] += 26 * Math.sin(Math.PI * n.up); b.add.sp2[0] += 16 * Math.sin(Math.PI * n.up);
    hold(b, 'R', -0.085, y, 0.25, 1, [1, 0, 0.15], [-0.35, -0.25, -0.9], 0.78);
    if (ph.set.visible && !n.laid) { pos.copy(b.boneWorld('handR', tmp)).lerp(b.boneWorld('f2bR', tip), 0.66).add(l(0.016, 0, 0, tip)); m4.makeBasis(l(-0.10, 0.97, -0.22, X).normalize(), l(-0.97, -0.10, 0.1, Y).addScaledVector(X, -X.dot(Y)).normalize(), Z.crossVectors(X, Y)); ph.set.position.copy(pos); ph.set.quaternion.setFromRotationMatrix(m4); ph.cord(); cap.copy(pos).addScaledVector(X, 0.0865).addScaledVector(Y, -0.030); }
    // the nail on the cap
    l(0.72, 0.42, -0.55, W).normalize(); palm(H, l(0.25, 0.90, 0.36, tip), W); H.p.copy(cap).addScaledVector(W, 0.158); H.p.addScaledVector(l(0.3, 0.9, 0, tip), 0.030 * (1 - n.hit)); H.w = n.k; H.free = 1; H.grip = 0.30; H.pole = (H.pole || V()).copy(l(0.7, -0.7, -0.2, tip));
  };
}

// the shelves. Half the lamps are out. In the other passage somebody is dragging a box, and stops, and drags it again
function* shelves(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui, attack: K9 } = g, S = () => g.sfx, D = stage.up.doors, box = stage.up.box; for (const n of ['man1', 'man2', 'woman1']) if (g.people[n].b.group.visible && g.people[n].pos.z > -31) g.people[n].b.group.visible = false;
  dark(st); nest(st); st.fade = 0; st.rev = true; st.noRun = true; hero.locked = false; hero.auto = null; st.drone = 0; st.hushK = 0.5; ground.zMin = -23.0; ground.zTop = undefined; D.racks.t = 1; stage.flick = 0; stage.fallen.on = 1; stage.fallen.o.visible = true; stage.knock(0.12, 0.25); stage.onDip = (p, d) => { if (Math.random() < 0.6) S()?.put('relay', d ? -40 : -37, p, { rate: 1.6 + Math.random() * 0.5, wet: -8 }); }; mate.hurt = 0.3; mate.goal = { z: -23.2, off: -0.9 }; K9.gone = true;
  const P = st.prowl ||= new Prowl(g, K9.z[1], box); P.start(1.34, -13.4, K, 0); ui.goal('棚の奥の記録室へ'); while (hero.pos.z < -22.3) yield 0;
  // he takes hold of Jonah's shoulder
  ground.zTop = -21.2; st.still = true; mate.goal = { z: hero.pos.z - 0.46, off: hero.pos.x - cx(hero.pos.z) - 0.34, yaw: 0.35, stay: true }; for (let t = 0; t < 1.6 && !mate.arrived; t += st.dt) yield 0; hero.locked = true; hero.auto = null; { const e = head(hero.b); mate.pose = (b) => { const q = hero.b.boneWorld('uarmR', V()); const H1 = b.hand.L; H1.p.copy(q).add(V(0, 0.05, -0.06)); H1.q = null; H1.pole = null; H1.grip = 0.35; H1.w = 1; }; st.shot = { pos: V(e.x - 0.62, 1.50, e.z + 0.86), look: V(e.x + 0.10, e.y - 0.07, e.z - 0.12), fov: 38, rate: 1.4 }; } hero.lookAt = P.pos; mate.lookAt = P.pos;
  yield* st.talk([0.6, [M, '……待て。'], 1.9, [J, '……箱を、引きずってる。'], 0.9, [M, '音が止まったら、動くな。向こうも、聞いてる。'], 0.5]);
  mate.pose = null; st.free(); cam.view(0, 0.05); hero.lookAt = mate.lookAt = null; ground.zTop = undefined; st.still = false; ui.goal('音を立てずに記録室へ。音が止まったら動かない'); P.mark = -18.52; P.want = (z) => -16.0 - 2.7 * clamp((z + 22.1) / 2.9, 0, 1); ground.zTop = -18.75;
  let caught = 0; const walk = function* (until) { while (!until()) { st.still = P.listening && !caught; { const e = P.listening ? P.z.b.boneWorld('head', V()) : null; mate.lookAt = e; } if (P.listening) { mate.goal = { z: mate.pos.z, off: mate.pos.x - cx(mate.pos.z), stay: true }; } else mate.goal = hero.pos.z > -11.0 ? { z: -10.92, off: mate.pos.z > -11.15 ? 0.95 : -0.55, hurry: P.st === 'hunt' } : { z: hero.pos.z - 0.95, off: -1.45, hurry: P.st === 'hunt' };
    if (P.st === 'seen') st.once('seen' + st.tries + caught, () => { st.bg([M, '走れ！']); st.noRun = false; st.hushK = 1; st.drone = 0.9; }); if (P.st === 'hunt' && P.dist < 0.74 && !(P.calm > 0)) { caught++; P.z.st = 'held'; const ok = yield* st.fight(P.z, { k: caught > 1 ? 0.36 : 0.45, gain: 0.1 }); if (!ok) return; st.shot = null; hero.locked = false; } yield 0; } };
  // where the two of them pass each other, with a row of boxes between
  yield* walk(() => (P.listening && P.at) || hero.pos.z > -12.4 || P.st === 'hunt');
  P.want = null; ground.zTop = undefined;
  if (P.listening && P.at) { P.at = false; P.span = P.t + 9.9; P.heard = 0; st.still = true; hero.locked = true; hero.crouch = true; const w = box.position.clone(), c = cx(w.z); hero.lookAt = w; mate.lookAt = w; yield 0.35; mate.goal = { z: hero.pos.z - 0.85, off: -1.5, yaw: 0.9, stay: true };
    // low down: the box, and the number on it. Then something comes to rest on the board above, where his own hand could be
    const hz = P.pos.z - 0.10, look = V(c + 0.95, 0.34, w.z - 0.22), at0 = V(c - 0.74, 0.40, hz - 0.20); st.shot = { pos: at0, look, fov: 34, rate: 1.0 }; for (let t = 0; t < 2.3; t += st.dt) { P.heard = 0; yield 0; }
    P.reach = true; const ring = V(cx(hz) + 0.36, 0.655, hz); hero.lookAt = ring; for (let t = 0; t < 4.6; t += st.dt) { const u = smooth(0.0, 1.5, t); at0.y = 0.40 + 0.50 * u; at0.x = c - 0.74 + 0.10 * u; at0.z = hz - 0.20 + 0.02 * u; look.lerp(ring, 1 - Math.exp(-st.dt * 3.2)); st.shot.fov = 34 - 14 * smooth(0.5, 3.0, t); if (t > 0.9) st.once('paw' + st.tries, () => S()?.put('cloth', -34, ring, { wet: -12 })); P.heard = 0; yield 0; }
    { const e = head(hero.b); st.shot = { pos: V(cx(e.z) - 0.76, e.y - 0.05, e.z + 0.52), look: V(e.x, e.y - 0.06, e.z), fov: 42, rate: 1.9 }; } yield 1.3; yield* st.talk([[J, '……指輪。'], 1.0]); hero.crouch = false; hero.lookAt = mate.lookAt = null; st.free(); cam.view(0, 0.05); }
  yield* walk(() => hero.pos.z > -9.1); ui.goal(''); const dr = at(-9.55, 0.95); mate.goal = { z: -10.92, off: 0.95, hurry: true }; for (let t = 0; t < 5 && !mate.arrived; t += st.dt) yield 0; mate.goal = { z: -8.5, off: 1.6, hurry: true, yaw: K + 0.4, stay: true }; for (let t = 0; t < 5 && mate.pos.z < -9.2; t += st.dt) yield 0;
  ground.zMin = -9.3; yield* st.use({ x: dr.x, z: -9.1 }, '戸を閉める', 1.3); hero.locked = true; st.shot = { pos: at(-7.75, 0.18, 1.48), look: at(-9.9, 0.98, 1.36), fov: 38, rate: 1.3 }; yield* st.goTo(dr.x, -8.95, K); hero.lookAt = at(-12, 0.95, 1.4); yield 1.1; D.racks.rate = 0.55; D.racks.t = 0; yield 2.2; hero.lookAt = null; S()?.click(dr, 0.5); st.still = false; yield 0.8; st.free();
}

// a box held against the front of somebody who is not as tall as the men; taken up from where it stands
const hug = (box) => { const from = box.position.clone(), q0 = box.quaternion.clone(), q1 = new THREE.Quaternion(), up = V(0, 1, 0), L = V(), F = V(), to = V(); let u = 0; return (b, t, dt, k) => {
  u = Math.min(1, u + dt / 1.1); const e = smooth(0.25, 1, u), s = Math.sin(b.yaw), c = Math.cos(b.yaw); L.set(c, 0, -s); F.set(s, 0, c); to.copy(b.pos).addScaledVector(F, 0.35).setY(b.floor + 0.90 + 0.05 * Math.sin(Math.PI * e)); if (b.live) to.addScaledVector(L, b.live[0] * 0.8).addScaledVector(F, b.live[2] * 0.8); box.position.lerpVectors(from, to, e); box.quaternion.slerpQuaternions(q0, q1.setFromAxisAngle(up, b.yaw + K / 2), e);
  b.add.sp1 = [6 * (1 - e) - 4 * e, 0, 0]; b.add.sp2 = [6 * (1 - e) - 3 * e, 0, 0]; for (const [h, i] of [['L', 1], ['R', -1]]) { const H = b.hand[h]; H.p.copy(box.position).addScaledVector(L, i * 0.185).addScaledVector(F, -0.05); H.p.y += 0.06; palm(H, L, V().copy(F).multiplyScalar(-0.9).addScaledVector(L, i * 0.35).setY(0.12)); H.w = k * smooth(0, 0.25, u); H.free = 1; H.grip = 0.22; H.pole = (H.pole || V()).copy(L).multiplyScalar(i * 0.7).setY(-0.75).addScaledVector(F, -0.4); }
}; };

// the record room, and the tapping, which is not on the line any more
function* record(st) {
  const g = st.g, { hero, mate, stage, ground, cam, ui } = g, S = () => g.sfx, D = stage.up.doors, Ir = g.people.irena, n = st.nest, I = 'イレーナ', up = stage.up;
  st.fade = 0; st.rev = true; st.noRun = true; st.still = false; hero.locked = false; hero.auto = null; hero.crouch = false; hero.lookAt = mate.lookAt = null; st.drone = 0; st.hushK = 0.35; D.racks.t = D.racks.k = 0; ground.zMin = -9.3; ground.zTop = -2.6; mate.hurt = 0.35; cam.view(0, 0.05);
  ui.goal('音のするほうへ'); mate.goal = { z: -8.7, off: 1.35, yaw: 0.4, stay: true }; st.later(1.2, () => st.bg([M, '……まだ、叩いてる。']));
  while (hero.pos.z < -4.25) yield 0;
  // he goes down to where she is
  const s = { x: cx(-3.35) - 0.60, z: -3.44 }, yaw = Math.atan2(Ir.pos.x - s.x, Ir.pos.z - s.z), fc = () => head(Ir.b); st.shot = { pos: at(-3.00, 0.86, 0.90), look: at(-4.02, -0.24, 0.74), fov: 47, rate: 1.1 }; hero.lookAt = Ir.b; if (hero.pos.x > s.x + 0.5) { hero.locked = true; yield* st.goTo(cx(-3.1) + 0.45, -3.02, -K / 2); } yield* st.goTo(s.x, s.z, yaw); hero.crouch = true; yield 1.5; yield* st.talk([[J, 'イレーナ。'], 1.9, [J, '……俺だ。'], 0.9]);
  n.tap = 0; yield 0.9; Ir.look = hero.b; Ir.face = {}; { const e = fc(); st.shot = { pos: V(e.x + 0.06, e.y + 0.02, e.z + 0.84), look: V(e.x, e.y - 0.05, e.z), fov: 32, rate: 1.1 }; } yield 1.3;
  yield* st.talk([[I, '……声を出すと、止まるの。'], 0.9, [J, '戸は閉めた。'], 1.6, [I, '二百八十六番。'], 1.2, [I, '指輪、してた。'], 1.1]);
  { const e = head(hero.b); st.shot = { pos: V(e.x + 0.74, e.y - 0.04, e.z - 0.34), look: V(e.x, e.y - 0.05, e.z), fov: 34, rate: 2.3 }; } yield 0.5; yield* st.talk([[J, '……ああ。見た。'], 1.4]);
  { const e = fc(); Ir.look = V(e.x + 1.2, 0.5, e.z + 2.2); st.shot = { pos: V(e.x + 0.30, e.y + 0.02, e.z + 0.68), look: V(e.x, e.y - 0.04, e.z), fov: 30, rate: 2.0 }; } yield* st.talk([0.7, [I, '天井から落ちてきて。まっすぐ、自分の箱のところへ行ったの。'], 1.1, [J, 'たまたまだ。'], 1.3]); Ir.look = hero.b; yield* st.talk([[I, '箱は、三百あるのよ。'], 2.1]);
  // overhead
  { const d = at(-5.1, 0.75, 2.2); g.fx.grit(at(-4.6, 0.7, 2.3), 14, 0.5); S()?.drag(at(-3.4, 0.75, 2.4), 1.25); Ir.look = hero.lookAt = mate.lookAt = d; st.shot = { pos: at(-2.95, 0.20, 0.96), look: d, fov: 50, rate: 1.4 }; yield 1.5; S()?.drag(at(-2.6, 0.75, 2.4), 1.0); yield* st.talk([0.5, [M, '……おい。まだ来るぞ。'], 0.8, [J, '下と、つながってるのか。'], 0.5]); }
  { const e = fc(); Ir.look = hero.b; hero.lookAt = Ir.b; st.shot = { pos: V(e.x + 0.08, e.y + 0.03, e.z + 0.90), look: V(e.x + 0.03, e.y - 0.05, e.z), fov: 36, rate: 1.3 }; } yield* st.talk([[I, '全部よ。上で作った空気を、一本で、下まで送ってるの。'], 0.8, [J, '塞ぐには。'], 1.0, [I, '元を止めるしかない。'], 1.1, [I, '……下にも、人がいるのよ。'], 1.2]);
  { const e = head(hero.b); st.shot = { pos: V(e.x + 0.72, e.y - 0.02, e.z - 0.34), look: V(e.x, e.y - 0.05, e.z), fov: 33, rate: 2.3 }; } yield* st.talk([[J, '知ってる。'], 1.2]);
  // on the other side of the planks the dragging comes nearer, and ends at the door
  const dr = at(-9.9, 0.9, 0.4); for (const [t, k] of [[0, 0.5], [0.7, 0.65], [1.5, 0.8], [2.2, 1.0]]) st.later(t, () => S()?.put('drag', -27 + k * 6, dr, { rate: 0.7, wet: -4, vary: 2 })); st.shot = { pos: at(-2.95, 0.16, 1.00), look: at(-6.5, 0.50, 1.10), fov: 44, rate: 1.5 }; hero.lookAt = mate.lookAt = Ir.look = dr; yield 2.7; yield* st.talk([[M, '……止まった。'], 1.5]);
  // she gets up, and leaves the telephone off the hook
  hero.lookAt = Ir.b; mate.lookAt = null; mate.goal = { z: -3.55, off: 1.45, yaw: -2.2, stay: true }; n.k = 0; for (let t = 0; t < 1.7; t += st.dt) { n.up = smooth(0, 1.6, t); if (t > 0.5) hero.crouch = false; yield 0; } n.up = 1; Ir.look = at(-4.66, 0.16, 0.95); Ir.walk({ x: cx(-4.35) - 0.02, z: -4.33, yaw: K, v: 0.6 });
  { st.shot = { pos: at(-5.95, -0.62, 1.44), look: at(-4.35, 0.0, 1.24), fov: 40, rate: 1.3 }; const ph = up.phone, lay = at(-4.63, 0.20, 0.957), q0 = V(); let u = 0; for (let t = 0; t < 2.6 && Ir.path.length; t += st.dt) yield 0; Ir.act = (b, t, dt, k) => { u = Math.min(1, u + dt / 1.1); const e = smooth(0, 1, u), H = b.hand.R; hold(b, 'R', -0.22, 0.99, 0.33, k, [0.2, -0.9, 0.3], [-0.2, 0.4, -0.9], 0.7 - 0.5 * smooth(0.85, 1, u)); void H; if (!n.laid) { b.boneWorld('f2bR', q0); ph.set.position.lerp(u > 0.8 ? lay : q0, 1 - Math.exp(-dt * 14)); ph.set.rotation.set(0, 0.5 * e, 0); ph.cord(); if (u >= 1) { n.laid = true; ph.set.position.copy(lay); ph.cord(); S()?.click(lay, 0.6); } } };
    yield 1.5; yield* st.talk([[I, '鳴らないほうが、いいでしょう。'], 0.5]); }
  Ir.act = null; yield 0.35; Ir.act = hug(up.blank); S()?.cloth(0.6); yield 1.2; Ir.look = hero.b; yield* st.talk([[J, 'それ、持っていくのか。'], 0.6, [I, '空よ。……癖なの。'], 0.9]);
  hero.lookAt = null; Ir.look = null; st.free(); cam.view(0.5, 0.05); ui.goal('奥の低い戸へ'); ground.zTop = -1.95; const hx = at(-2.35, 1.52); Ir.walk({ x: cx(-3.5) + 0.35, z: -3.35, yaw: 0.9, v: 0.9 }); mate.goal = { z: -3.75, off: 1.15, yaw: 0.2, stay: true };
  yield* st.use({ x: hx.x, z: hx.z }, '戸をくぐる', 0.95); mate.goal = { z: -3.1, off: 1.1, yaw: 0.3, stay: true }; yield* st.goTo(hx.x - 0.02, -2.42, 0); D.hatch.rate = 1.5; D.hatch.t = 1; S()?.hinge(at(-1.55, 1.5, 0.8)); yield 1.1; hero.crouch = true; yield 0.5; S()?.drag(at(-1.2, 1.2, 1.4), 0.4); st.blackRate = 1.1; st.later(0.6, () => { st.fade = 1; }); ground.zTop = -1.2; hero.go(hx.x, -1.55, 0); yield 1.6; hero.crouch = false;
}

const SCENES = { up: stuck, undress, gate, mess, shelves, record };
export function* second(st, from = 'up') { for (const n of SECOND.slice(SECOND.indexOf(from))) { st.cp = n; if (n !== from) st.g.save?.(n); yield* SCENES[n](st); } while (true) yield 1; }
