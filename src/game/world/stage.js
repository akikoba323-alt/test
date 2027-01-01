// The drift and everyone in it who is not walking with you: the stored, the garrison, the lamps.
import * as THREE from 'three';
import { buildLevel, LAMPS, CELLS, cx } from '../mine/drift.js';
import { buildUpper, buildCage, LAMPS_UP } from '../mine/upper.js';
import { openMaterial } from './mats.js';
import { yawAt, UP, CAGE } from '../mine/line.js';
import { KeyLights } from '../render/keylights.js';
import { Horde, bakeClips } from './horde.js';
import { CAGE_CLIPS, TROOP_CLIPS, rifleForHorde, withRifle } from '../actor/moves.js';
import { loadGeometry } from '../assets.js';
import { makeRig, BONE_INDEX } from '../sculpt/rig.js';
import { TABLES } from '../render/skin.js';
import { lampU } from '../render/lamps.js';
import { smooth } from '../actor/ik.js';

const OPEN = CELLS.filter((c) => c.open), fr = (v) => v - Math.floor(v);
export class Stage {
  async init(r, scene, noise, q, step) {
    await step('坑道を掘っています', 0.28); const lv = this.lv = buildLevel(noise); this.t = 0; await step('会社を建てています', 0.40); const up = this.up = buildUpper(lv.mat, noise, lv), cage = this.cage = buildCage(lv.mat, openMaterial(noise, 'mesh')); const all = this.all = new THREE.Group(); all.add(lv.root, up.root, up.deep, cage.root); scene.add(all); this.ps = [...lv.posts.map((p, i) => [p, lv.solid[lv.men0 + i]]), ...up.posts.map((p, i) => [p, up.solid[up.men0 + i]])]; this.nLow = lv.posts.length; this.home(CAGE, 0);
    { // suits on the rail, each hanging its own way
      const h = await loadGeometry('hung'), P = h.attributes.position, N = h.attributes.normal, A = h.attributes.aAO, Ma = h.attributes.aMatA, I = h.index.array, v = new THREE.Vector3(), n = new THREE.Vector3(); this.suits = [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const q = -1.95 + k * 0.62 + fr(Math.sin(k * 7.1) * 91) * 0.10, z = -45.6 + q, yaw = yawAt(z) - Math.PI / 2 + (fr(Math.sin(k * 3.7) * 57) - 0.5) * 0.7, m = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ((fr(Math.sin(k * 5.3) * 33) - 0.5) * 0.06)).scale(v.set(0.88, 0.88 - (k % 3) * 0.015, 0.95)).setPosition(cx(z) + 2.12, 0.31 + (k % 3) * 0.02, z), c = [[0.100, 0.118, 0.082], [0.092, 0.110, 0.092], [0.112, 0.116, 0.078]][k % 3];
        const g = new THREE.BufferGeometry(), C = new Float32Array(P.count * 3), S = new Float32Array(P.count * 4), p2 = new Float32Array(P.count * 3), n2 = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(p2, i * 3); n.fromBufferAttribute(N, i).transformDirection(m).toArray(n2, i * 3); const tape = Ma.getW(i) > 0.5, a = Math.max(0.25, A.getX(i)) ** 1.4; for (let j = 0; j < 3; j++) C[i * 3 + j] = (tape ? [0.42, 0.36, 0.25][j] : c[j]) * a; S.set([0.58, 0, 3, 0.45], i * 4); }
        g.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n2, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(S, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); const o = new THREE.Mesh(g, lv.mat); o.castShadow = o.receiveShadow = true; up.root.add(o); return o; }); }
    await step('部屋に運び込んでいます', 0.5); const [z0, z1, s0, s1] = await Promise.all(['zombie', 'zombie1', 'soldier', 'soldier1'].map(loadGeometry)), rf = rifleForHorde(makeRig(), BONE_INDEX.handR);
    const D = this.dead = new Horde(lv.dead.length, bakeClips(CAGE_CLIPS), TABLES.zombie, [{ geo: z0, max: q.deadNear, dist: 3.6, frag: true }, { geo: z1, max: 200, dist: 1e9, frag: true }], { pack: 0, vary: 1, react: [2, 1, 0, 7, 2] });
    lv.dead.forEach(([x, y, z, yaw, c, sd], i) => D.set(i, x, y, z, yaw, c, fr(sd * 0.37), 0.94 + fr(sd) * 0.12, sd)); D.hide = (x, z, e, cam) => { const c = Math.abs(z - OPEN[0].z) < 6 ? OPEN[0] : OPEN[1]; return Math.abs(cam.position.z - c.z) > 12; };
    await step('見張りを立てています', 0.62); const T = this.troops = new Horde(this.ps.length, bakeClips(TROOP_CLIPS), TABLES.soldier, [{ geo: withRifle(s0, rf), max: q.troopNear, dist: 4.2, frag: true }, { geo: withRifle(s1, rf), max: 30, dist: 1e9, frag: true }], { pack: 0, vary: 0, army: 1 });
    T.hide = (x, z, e, cam, y) => (z < 0) !== (cam.position.z < 0.2) || Math.abs(y - cam.position.y) > 7; this.ps.forEach(([[x, y, z, yaw, c]], i) => T.set(i, x, y, z, yaw, c, fr(i * 0.31), 1.0 + fr(i * 0.47) * 0.05, i * 17.3)); scene.add(D.group, T.group);
    this.keys = new KeyLights(r, [...LAMPS, ...LAMPS_UP], q.shadow); this.keys.cast(all, lv.mat, [D, T]); this.sounds = []; this.flick = 0; this.power = 1; this.gateT = 0; this.gateK = 0; this.off = []; this.alarm = 0; lampU.uDeckI.value = 0; lampU.uAlarm.value = 0;
  }
  // the lamp nearest z stutters; power 0..1 dims the whole level
  lamps(dt) { const t = this.t, K = this.keys.lamps; K.forEach((k, i) => { let on = this.power; if (i % 7 === 3) on *= fr(Math.sin(Math.floor(t * 13) * 12.9 + i) * 43758) < 0.06 ? 0.25 : 1; if (this.flick > 0) on *= fr(Math.sin(Math.floor(t * 21) * 7.7 + i * 3) * 9631) < this.flick ? 0.04 : 1; const z = k.l.p[2]; for (const [a, b, v, y0] of this.off) if (z > a && z < b && k.l.p[1] > (y0 ?? 0)) on *= v; if (this.alarm > 0.01 && k.l.range === 8.5) { k.c0 ||= [...k.l.c]; const red = i % 2, pu = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4.6 - z * 0.2)); k.l.c = k.c0.map((v, j) => v + ((red ? [7.5 * pu, 0.5 * pu, 0.3 * pu][j] : v * 0.45) - v) * this.alarm); } else if (k.c0) { k.l.c = k.c0; k.c0 = null; } if (k.l.p[1] < 0.6 && this.boost) on *= this.boost; k.on = on; }); lampU.uFloodI.value = this.power * (1 - this.flick * 0.45); }
  // send a man somewhere: he goes at v metres a second, then settles into clip c facing yaw
  walk(i, x, z, v, c, yaw) { (this.going ||= {})[i] = { x, z, v, c, yaw }; this.man(i, { clip: v > 2 ? 7 : 2 }); }
  reset() { const T = this.troops; this.going = {}; T.to = {}; this.ps.forEach(([[x, , z, yaw, c], s], i) => { const q = i * 4; T.A[q] = x; T.A[q + 2] = z; T.A[q + 3] = T.yawT[i] = T.home[i] = yaw; T.B[q] = c; T.C[q + 1] = 0; s[0] = x; s[1] = z; }); for (const d of Object.values(this.up.doors)) { d.t = d.k = 0; } this.off.length = 0; this.boost = 0; this.alarm = 0; this.flick = 0; this.power = 1; this.quiet = 0; }
  // put a man somewhere doing something
  man(i, o) { const T = this.troops, q = i * 4; if (o.x !== undefined) T.A[q] = o.x; if (o.z !== undefined) T.A[q + 2] = o.z; if (o.x !== undefined || o.z !== undefined) { const s = this.ps[i][1]; s[0] = T.A[q]; s[1] = T.A[q + 2]; } if (o.yaw !== undefined) T.A[q + 3] = T.yawT[i] = T.home[i] = o.yaw; if (o.clip !== undefined) { T.C[q] = o.clip; T.C[q + 1] = 0; T.to ||= {}; T.to[i] = o.clip; } }
  hush(k) { this.quiet = k; }
  // where the cage is: z of its middle, height of its floor
  home(z, y) { const c = this.cage.root; c.position.set(cx(z), y, z); c.rotation.y = yawAt(z); c.updateMatrixWorld(true); }
  update(dt, cam) {
    this.t += dt; this.lamps(dt); const lv = this.lv; this.gateK += ((this.gateT) - this.gateK) * (1 - Math.exp(-dt * 3.2)); this.cage.gate.forEach((m, i) => { const q = i ? 1 : -1, k = this.gateK; m.scale.x = 1 - k * 0.78; m.position.x = q * k * 0.80; }); void lv;
    for (const d of Object.values(this.up.doors)) { d.k += (d.t - d.k) * (1 - Math.exp(-dt * (d.rate ?? 2.6))); d.o.rotation.y = d.y0 + d.k * d.turn; d.s[2] = d.k > 0.35 ? 0 : d.hx; }
    const low = cam.position.z > 0.2, sh = cam.position.z < -52; this.lv.root.visible = low; this.up.root.visible = !low && cam.position.y > -6.5; this.up.deep.visible = !low && sh;
    for (const i in this.going || {}) { const g = this.going[i], T = this.troops, q = i * 4, dx = g.x - T.A[q], dz = g.z - T.A[q + 2], l = Math.hypot(dx, dz), st = g.v * dt, turn = (w, k) => { let e = w - T.A[q + 3]; e = Math.atan2(Math.sin(e), Math.cos(e)); T.A[q + 3] += e * (1 - Math.exp(-dt * k)); T.yawT[i] = T.home[i] = T.A[q + 3]; return Math.abs(e); }; if (l > st) { T.A[q] += dx / l * st; T.A[q + 2] += dz / l * st; turn(Math.atan2(dx, dz), 8); } else { if (!g.on) { g.on = 1; this.man(i, { clip: g.c }); } if (turn(g.yaw, 6) < 0.03) delete this.going[i]; } const s = this.ps[i][1]; s[0] = T.A[q]; s[1] = T.A[q + 2]; }
    { const T = this.troops; for (const i in T.to || {}) { const q = i * 4, v = T.C[q + 1] = Math.min(1, T.C[q + 1] + dt * 3.2); if (v >= 1) { T.B[q] = T.to[i]; T.C[q + 1] = 0; delete T.to[i]; } } }
    this.dead.hear(this.quiet ? [] : this.sounds, dt); this.sounds.length = 0; this.dead.cull(cam); this.troops.cull(cam);
  }
  shadows(cam) { this.keys.update(cam); }
}
