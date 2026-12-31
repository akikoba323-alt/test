// Everything that lives in the hall besides the main characters: the stored thousands, the garrison
// on the road and gallery, searchlights, the truck column, the crane and tonight's delivery.
import * as THREE from 'three';
import { buildLevel, pile, LEN } from './level.js';
import { Horde, bakeClips } from './horde.js';
import { DEAD_CLIPS, TROOP_CLIPS, rifleForHorde, withRifle } from '../actor/moves.js';
import { loadGeometry } from '../assets.js';
import { makeRig, BONE_INDEX } from '../sculpt/rig.js';
import { TABLES } from '../render/skin.js';
import { lampU, PIT } from '../render/lamps.js';
import { smooth, mixf, sat } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';

const h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export class Stage {
  async init(scene, noise, q, step) {
    this.scene = scene; this.t = 0;
    await step('貯蔵槽を掘削', 0.25);
    this.lv = buildLevel(noise); scene.add(this.lv.root);
    await step('保管物を搬入', 0.42);
    const [z1, z2, z3, s1, s2] = await Promise.all(['zombie1', 'zombie2', 'zombie3', 'soldier1', 'soldier2'].map(loadGeometry));
    // ---- the stored
    const gap = q.crowdGap, P = [];
    for (let z = 2.2; z < LEN - 2; z += gap * 0.87) { const odd = Math.round(z / (gap * 0.87)) % 2; for (let x = -10.7; x < 10.8; x += gap) {
      const i = P.length, px = x + (odd ? gap / 2 : 0) + (h(i) - 0.5) * gap * 0.75, pz = z + (h(i + 0.37) - 0.5) * gap * 0.75;
      if (Math.abs(((pz + 44) % 44) - 0) < 0.75 && pz > 40) continue; if (Math.abs((pz % 44) - 44) < 0.75) continue;
      if (z > 96 && h(i + 0.9) < 0.35) continue; P.push([px, pz]);
    } }
    // the fallen: they are what the others climb on
    const lie = []; for (let k = 0; k < 420; k++) { const a = h(k + 0.13) * 6.283, r = Math.sqrt(h(k + 0.71)), c = [[3.6, 72, 4.6, 7.4, 0.62], [-6, 38, 5, 7.5, 0.2], [5, 112, 5, 8, 0.18]][k < 260 ? 0 : k < 340 ? 1 : 2]; const x = c[0] + Math.cos(a) * r * c[2], z = c[1] + Math.sin(a) * r * c[3]; if (Math.abs(x) < 10.6) lie.push([x, z]); }
    const extra = 10; this.nStored = P.length + lie.length; this.falls = []; this.falls = [];
    const dead = this.dead = new Horde(this.nStored + extra, bakeClips(DEAD_CLIPS), TABLES.zombie, [{ geo: z1, max: q.crowdNear, dist: 13, frag: true }, { geo: z2, max: 1600, dist: 34, frag: false }, { geo: z3, max: 9000, dist: 1e9, frag: false }], { pack: 1, vary: 1, react: [3, 4, 3, 5, 4] });
    P.forEach(([x, z], i) => { const up = pile(x, z), on = up > 0.9; dead.set(i, x, PIT + up + (on ? (h(i + 4) - 0.5) * 0.5 : 0), z, on && h(i + 3) < 0.7 ? Math.atan2(3.4 - x, 72 - z) * (z > 60 && z < 84 ? 1 : 0) + (h(i) - 0.5) : h(i + 0.2) * 6.283, on ? (h(i + 8) < 0.55 ? 6 : 5) : [0, 0, 1, 2, 1, 0, 2][Math.floor(h(i + 0.6) * 7)], h(i + 0.8), 0.93 + h(i + 0.5) * 0.14, h(i + 0.11) * 977); });
    lie.forEach(([x, z], k) => { const i = P.length + k, up = pile(x, z), f = h(k + 0.4) < 0.5 ? 1 : -1; dead.set(i, x, PIT + up + 0.02 - h(k) * 0.12, z, h(k + 0.9) * 6.283, k % 3, h(k + 0.2), 0.95 + h(k + 0.6) * 0.1, h(k + 0.33) * 611); dead.C[i * 4 + 2] = f * (1.35 + h(k + 0.8) * 0.3); dead.live[i] = 0; });
    for (let k = 0; k < extra; k++) { const i = this.nStored + k; dead.set(i, 0, -200, 0, h(k) * 6, 1, h(k + 5), 0.95 + h(k) * 0.1, k * 31.7); dead.live[i] = 0; }
    scene.add(dead.group);
    // ---- the garrison
    await step('警備部隊を配置', 0.6);
    const rf = rifleForHorde(makeRig(), BONE_INDEX.handR), T = [];
    for (let z = 5; z < LEN - 6; z += 9.5) { const i = T.length; T.push([-8.95 + h(i) * 0.2, -2.04, z + h(i + 1) * 3, Math.PI / 2 + (h(i + 2) - 0.5) * 0.5, h(i + 3) < 0.62 ? 1 : 0]); }
    for (let z = 9; z < LEN - 6; z += 12.5) { const i = T.length + 300; T.push([6.75, -4, z + h(i) * 5, -Math.PI / 2 + (h(i + 2) - 0.5) * 0.8, h(i + 3) < 0.5 ? 1 : 0]); }
    this.patrol = []; for (let k = 0; k < 9; k++) { this.patrol.push({ i: T.length, x: k % 3 ? 10.3 : -9.7, y: k % 3 ? -4 : -2.04, z: 12 + k * 23, d: k % 2 ? 1 : -1, v: 1.2 }); T.push([0, 0, 0, 0, 2]); }
    for (const [x, z, yaw, c] of [[-2.9, 99.2, Math.PI - 0.5, 0], [2.9, 100.4, Math.PI + 0.4, 1], [-0.6, 106.2, Math.PI, 0]]) T.push([x, 0, z, yaw, c]);
    this.guards = [T.length - 3, T.length - 2, T.length - 1];
    const tr = this.troops = new Horde(T.length, bakeClips(TROOP_CLIPS), TABLES.soldier, [{ geo: withRifle(s1, rf), max: 14, dist: 26, frag: true }, { geo: withRifle(s2, rf), max: 90, dist: 1e9, frag: false }], { pack: 0, vary: 0 });
    T.forEach(([x, y, z, yaw, c], i) => tr.set(i, x, y, z, yaw, c, h(i + 0.3), 1.0 + h(i) * 0.04, i * 17.3)); scene.add(tr.group);

    // ---- searchlights on the gallery; the lamp heads are part of the light
    this.search = [{ p: [-9.3, -0.4, 17], z: 26, s: 0.31 }, { p: [7.2, -1.9, 44], z: 40, s: 0.23 }, { p: [-9.3, -0.4, 79], z: 70, s: 0.27 }, { p: [7.2, -1.9, 104], z: 92, s: 0.35 }];
    this.search.forEach((s, i) => { lampU.uSpotP.value[i].set(...s.p, 62); lampU.uSpotC.value[i].set(20, 22, 22); });
    const c = this.lv.crane; for (const k of ['bridge', 'trolley', 'cable', 'cage', 'flapA', 'flapB']) c[k].position.z = 47; this.craneT = -1; this.cranePose(-1);
    this.sounds = [];
  }
  resetCrane() { this.craneT = -1; if (this.cargo) for (const g of this.cargo) { this.dead.A[g.i * 4 + 1] = -200; this.dead.live[g.i] = 0; } this.cargo = null; this.cranePose(-1); }
  startCrane() { if (this.craneT < 0) { this.craneT = 0; this.cargo = Array.from({ length: 9 }, (_, k) => ({ i: this.nStored + k, x: ((k % 3) - 1) * 0.86 + (h(k) - 0.5) * 0.3, z: (Math.floor(k / 3) - 1) * 0.66 + (h(k + 3) - 0.5) * 0.2, st: 0, v: 0, d: h(k + 7) * 0.5 })); } }
  // trolley from the road over the walkway to the far side, lower, release
  cranePose(t) {
    const c = this.lv.crane; let x = 7.6, y = 1.2, open = 0;
    if (t >= 0) { x = mixf(7.6, -5.4, smooth(0, 11, t)); y = mixf(mixf(1.2, 3.3, smooth(0, 2.6, t)), -3.3, smooth(9.6, 15, t)); open = smooth(17, 17.5, t); }
    const sw = Math.sin((t < 0 ? this.t : t) * 1.5) * 0.045 * (t < 0 ? 0.3 : 1);
    c.trolley.position.x = x; c.cage.position.set(x + sw * 5, y, 47.6); c.cage.rotation.z = sw; c.cable.position.set(x + sw * 2.5, y + 2.5, 47); c.cable.scale.y = Math.max(0.1, 6.1 - y - 2.5); c.cable.position.z = 47;
    for (const [f, m] of [[c.flapA, 1], [c.flapB, -1]]) { f.position.set(c.cage.position.x - m * 1.5 * Math.cos(sw) , y - 1.27, 47.6); f.rotation.z = m * -open * 1.5 + sw; }
    this.cage = { x: c.cage.position.x, y, z: 47.6, open, moving: t >= 0 && t < 16 };
  }
  update(dt, cam, hero) {
    this.t += dt; const t = this.t, dead = this.dead, A = dead.A;
    if (this.craneT >= 0) this.craneT += dt; this.cranePose(this.craneT);
    if (this.cargo) for (const g of this.cargo) {
      const o = g.i * 4;
      if (!g.st) { A[o] = this.cage.x + g.x; A[o + 1] = this.cage.y - 1.22; A[o + 2] = this.cage.z + g.z; dead.C.set([3, 1, 0, 0], o); dead.B[o] = 1; if (this.cage.open > 0.35 + g.d) { g.st = 1; dead.B[o] = 7; dead.C.set([7, 1, 0, 0], o); g.vx = (h(g.i) - 0.5) * 1.6; } } else if (g.st === 1) { g.v -= 9.8 * dt; A[o + 1] += g.v * dt; A[o] += g.vx * dt; dead.C[o + 2] += dt * (h(g.i + 2) - 0.4) * 5; if (A[o + 1] < PIT + 0.9) { g.st = 2; A[o + 1] = PIT + 0.5; dead.C[o + 2] = 0; dead.C[o] = 5; dead.live[g.i] = 1; dead.act[g.i] = 1; dead.want[g.i] = 1; this.onLand?.(A[o], A[o + 2]); } }
    }
    // patrols walk the length of the hall and turn round
    for (const p of this.patrol) { p.z += p.d * p.v * dt; if (p.z > LEN - 8) p.d = -1; if (p.z < 6) p.d = 1; const o = p.i * 4, T = this.troops; T.A[o] = p.x; T.A[o + 1] = p.y; T.A[o + 2] = p.z; const want = p.d > 0 ? 0 : Math.PI; let d = want - T.A[o + 3]; d = Math.atan2(Math.sin(d), Math.cos(d)); T.A[o + 3] += d * Math.min(1, dt * 3); }
    // column of trucks creeping forward, braking in a wave
    this.lv.trucks.forEach((k, i) => { const v = Math.max(0, noise2(t * 0.09 + i * 0.35, 1.5) + 0.25) * 1.9; k.position.z -= v * dt; k.position.y = -4 + Math.sin(t * 21 + i) * 0.004; if (k.position.z < 4) k.position.z += 24 * this.lv.trucks.length; });
    this.search.forEach((s, i) => { const a = lampU.uSpotD.value[i], tz = s.aim ? s.aim.z : s.z + Math.sin(t * s.s + i * 2) * 26, tx = s.aim ? s.aim.x : Math.sin(t * s.s * 1.7 + i) * 7, ty = s.aim ? s.aim.y : PIT + 1; s.c ||= { x: tx, y: ty, z: tz }; const k = 1 - Math.exp(-dt * (s.aim ? 5 : 1.6)); s.c.x += (tx - s.c.x) * k; s.c.y += (ty - s.c.y) * k; s.c.z += (tz - s.c.z) * k; const v = _v.set(s.c.x - s.p[0], s.c.y - s.p[1], s.c.z - s.p[2]).normalize(); a.set(v.x, v.y, v.z, Math.cos(0.075)); });
    if (this.cage.moving) this.sounds.push({ x: this.cage.x, z: this.cage.z, r: 17, k: 0.95 });
    dead.hear(this.sounds, dt); this.sounds.length = 0;
    dead.cull(cam); this.troops.cull(cam);
  }
}
const _v = new THREE.Vector3();
