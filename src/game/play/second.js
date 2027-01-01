// The second chapter. What was missing below is already above; the man beside you is holding his sleeve.
// One function per scene; `st` is the story, which owns time, words and the staged view.
import * as THREE from 'three';
import { cx, yawAt, UP, LEVELS } from '../mine/line.js';
import { stageAbove, shift } from './above.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), J = 'ジョナ', M = 'マーカス', G = '兵士';
export const SECOND = ['up'];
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

export function stageSecond(st) {
  stageAbove(st, 'ride'); const g = st.g; g.uCut.set(1.35, 1); g.hero.canLight = true; st.drone = 0.3;
  for (const p of Object.values(g.people)) p.b.group.visible = false; shift(st, LEVELS[1].y - 7.5);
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

export function* second(st) { st.cp = 'up'; yield* stuck(st); while (true) yield 1; }
