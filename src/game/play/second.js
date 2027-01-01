// The second chapter. What was missing below is already above; the man beside you is holding his sleeve.
// One function per scene; `st` is the story, which owns time, words and the staged view.
import * as THREE from 'three';
import { cx, yawAt, UP, LEVELS } from '../mine/line.js';
import { stageAbove, shift } from './above.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), J = 'ジョナ', M = 'マーカス', G = '兵士';
export const SECOND = ['up', 'undress'];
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
  { const e = head(mate.b); hero.auto = null; st.shot = { pos: V(hx + dx * 0.62 - dz * 0.40, 1.63, hz + dz * 0.62 + dx * 0.40), look: V(e.x + 0.06, e.y - 0.05, e.z), fov: 36, rate: 1.1 }; yield* st.goTo(hx, hz, toH + K); hero.lookAt = e; mate.lookAt = V(mate.pos.x + dx * 0.9, 0.9, mate.pos.z + dz * 0.9); }
  yield* st.talk([0.6, [J, '脱がないのか。'], 1.0, [M, '寒いんだ。'], 0.6, [J, '上は、暖かいだろ。'], 1.3]); mate.lookAt = head(hero.b); yield* st.talk([0.5, [M, '……じゃあ、俺が寒いんだ。'], 1.2]);
  // the sleeve, for as long as he lets it be seen; then his face, near
  { mate.hurt = 0.5; const w = mate.b.boneWorld('ftwR', V()), look = w.clone(), eye = V(hx - dz * 0.18, 1.56, hz + dx * 0.18); hero.lookAt = w; yield 0.5; mate.b.boneWorld('ftwR', look); st.shot = { pos: eye, look, fov: 31, rate: 1.0 }; for (let t = 0; t < 2.4; t += st.dt) { mate.b.boneWorld('ftwR', w); look.lerp(w, 1 - Math.exp(-st.dt * 5)); yield 0; } yield* st.talk([[J, '手、見せろ。'], 0.8]);
    mate.hurt = 0.15; for (let t = 0; t < 1.3; t += st.dt) { const e = head(mate.b); look.lerp(e, 1 - Math.exp(-st.dt * 3.4 * Math.min(1, t * 2.5))); yield 0; } hero.lookAt = head(mate.b); yield* st.talk([[M, 'さっき巻いただろ。二重に。'], 1.4]); }
  // both of them, from the side, and the number between them
  { const mx = (hx + mate.pos.x) / 2, mz = (hz + mate.pos.z) / 2; st.shot = { pos: V(mx - dz * 1.42, 1.50, mz + dx * 1.42), look: V(mx, 1.50, mz), fov: 35, rate: 0.9 }; yield* st.talk([0.7, [M, 'ジョナ。今日の数、いくつで書いた。'], 1.2, [J, '……二百九十一。'], 1.0, [M, 'それでいい。'], 0.5]); }
  // and above them
  { const d = V(cx(-45.2) + 0.75, 2.35, -45.2), m = V(d.x - 1.5, 1.35, d.z - 1.7); S()?.drag(d, 1.1); g.fx.grit(d.clone().setY(2.0), 20, 0.5); st.quake = Math.max(st.quake, 0.06); hero.lookAt = d; mate.lookAt = d; st.shot = { pos: m, look: d, fov: 50, rate: 1.7 }; yield 1.6; S()?.drag(V(d.x, d.y, d.z + 1.2), 0.9); g.fx.grit(V(d.x, 2.0, d.z + 0.9), 14, 0.4); yield* st.talk([0.8, [M, '……地鳴りだ。'], 1.3, [J, '……ああ。']]); }
  mate.lookAt = hero.lookAt = null; st.free(); cam.view(0, 0.05); st.calling = { p: at(-5, 0.49, 0.95), t: 0.4, k: 1 }; ui.goal('検問へ戻る'); D.suits.rate = 1.5; D.suits.t = 1; S()?.door(); ground.zMin = undefined; mate.hurt = 0.5; mate.goal = { z: -43.2, off: -0.35 }; while (hero.pos.z < -42.4) yield 0;
}

const SCENES = { up: stuck, undress };
export function* second(st, from = 'up') { for (const n of SECOND.slice(SECOND.indexOf(from))) { st.cp = n; if (n !== from) st.g.save?.(n); yield* SCENES[n](st); } while (true) yield 1; }
