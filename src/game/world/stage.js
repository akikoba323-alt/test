// The drift and everyone in it who is not walking with you: the stored, the garrison, the lamps.
import * as THREE from 'three';
import { buildLevel, LAMPS, CELLS, cx } from '../mine/drift.js';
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
    await step('坑道を掘っています', 0.28); const lv = this.lv = buildLevel(noise); scene.add(lv.root); this.t = 0;
    await step('部屋に運び込んでいます', 0.5); const [z0, z1, s0, s1] = await Promise.all(['zombie', 'zombie1', 'soldier', 'soldier1'].map(loadGeometry)), rf = rifleForHorde(makeRig(), BONE_INDEX.handR);
    const D = this.dead = new Horde(lv.dead.length, bakeClips(CAGE_CLIPS), TABLES.zombie, [{ geo: z0, max: q.deadNear, dist: 3.6, frag: true }, { geo: z1, max: 200, dist: 1e9, frag: true }], { pack: 0, vary: 1, react: [2, 1, 0, 7, 2] });
    lv.dead.forEach(([x, y, z, yaw, c, sd], i) => D.set(i, x, y, z, yaw, c, fr(sd * 0.37), 0.94 + fr(sd) * 0.12, sd)); D.hide = (x, z, e, cam) => { const c = Math.abs(z - OPEN[0].z) < 6 ? OPEN[0] : OPEN[1]; return Math.abs(cam.position.z - c.z) > 12; };
    await step('見張りを立てています', 0.62); const T = this.troops = new Horde(lv.posts.length, bakeClips(TROOP_CLIPS), TABLES.soldier, [{ geo: withRifle(s0, rf), max: q.troopNear, dist: 4.2, frag: true }, { geo: withRifle(s1, rf), max: 30, dist: 1e9, frag: true }], { pack: 0, vary: 0, army: 1 });
    lv.posts.forEach(([x, y, z, yaw, c], i) => T.set(i, x, y, z, yaw, c, fr(i * 0.31), 1.0 + fr(i * 0.47) * 0.05, i * 17.3)); scene.add(D.group, T.group);
    this.keys = new KeyLights(r, LAMPS, q.shadow); this.keys.cast(lv.root, lv.mat, [D, T]); this.sounds = []; this.flick = 0; this.power = 1; this.gateT = 0; this.gateK = 0; this.off = []; this.alarm = 0; lampU.uDeckI.value = 0; lampU.uAlarm.value = 0;
  }
  // the lamp nearest z stutters; power 0..1 dims the whole level
  lamps(dt) { const t = this.t, K = this.keys.lamps; K.forEach((k, i) => { let on = this.power; if (i % 7 === 3) on *= fr(Math.sin(Math.floor(t * 13) * 12.9 + i) * 43758) < 0.06 ? 0.25 : 1; if (this.flick > 0) on *= fr(Math.sin(Math.floor(t * 21) * 7.7 + i * 3) * 9631) < this.flick ? 0.04 : 1; const z = k.l.p[2]; for (const [a, b, v, y0] of this.off) if (z > a && z < b && k.l.p[1] > (y0 ?? 0)) on *= v; if (this.alarm > 0.01 && k.l.range === 8.5) { k.c0 ||= [...k.l.c]; const red = i % 2, pu = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4.6 - z * 0.2)); k.l.c = k.c0.map((v, j) => v + ((red ? [7.5 * pu, 0.5 * pu, 0.3 * pu][j] : v * 0.45) - v) * this.alarm); } else if (k.c0) { k.l.c = k.c0; k.c0 = null; } if (k.l.p[1] < 0.6 && this.boost) on *= this.boost; k.on = on; }); lampU.uFloodI.value = this.power * (1 - this.flick * 0.45); }
  // send a man somewhere: he goes at v metres a second, then settles into clip c facing yaw
  walk(i, x, z, v, c, yaw) { (this.going ||= {})[i] = { x, z, v, c, yaw }; this.man(i, { clip: v > 2 ? 7 : 2 }); }
  reset() { const T = this.troops; this.going = {}; T.to = {}; this.lv.posts.forEach(([x, , z, yaw, c], i) => { const q = i * 4; T.A[q] = x; T.A[q + 2] = z; T.A[q + 3] = T.yawT[i] = T.home[i] = yaw; T.B[q] = c; T.C[q + 1] = 0; const s = this.lv.solid[this.lv.men0 + i]; s[0] = x; s[1] = z; }); this.off.length = 0; this.boost = 0; this.alarm = 0; this.flick = 0; this.power = 1; this.quiet = 0; }
  // put a man somewhere doing something
  man(i, o) { const T = this.troops, q = i * 4; if (o.x !== undefined) T.A[q] = o.x; if (o.z !== undefined) T.A[q + 2] = o.z; if (o.yaw !== undefined) T.A[q + 3] = T.yawT[i] = T.home[i] = o.yaw; if (o.clip !== undefined) { T.C[q] = o.clip; T.C[q + 1] = 0; T.to ||= {}; T.to[i] = o.clip; } }
  hush(k) { this.quiet = k; }
  update(dt, cam) {
    this.t += dt; this.lamps(dt); const lv = this.lv; this.gateK += ((this.gateT) - this.gateK) * (1 - Math.exp(-dt * 3.2)); lv.gate.forEach((m, i) => { const q = i ? 1 : -1, k = this.gateK; m.scale.x = 1 - k * 0.78; const a = m.rotation.y; m.position.x = cx(lv.cageZ + 1.06) + Math.cos(a) * q * k * 0.80; m.position.z = lv.cageZ + 1.06 - Math.sin(a) * q * k * 0.80; });
    for (const i in this.going || {}) { const g = this.going[i], T = this.troops, q = i * 4, dx = g.x - T.A[q], dz = g.z - T.A[q + 2], l = Math.hypot(dx, dz), st = g.v * dt, turn = (w, k) => { let e = w - T.A[q + 3]; e = Math.atan2(Math.sin(e), Math.cos(e)); T.A[q + 3] += e * (1 - Math.exp(-dt * k)); T.yawT[i] = T.home[i] = T.A[q + 3]; return Math.abs(e); }; if (l > st) { T.A[q] += dx / l * st; T.A[q + 2] += dz / l * st; turn(Math.atan2(dx, dz), 8); } else { if (!g.on) { g.on = 1; this.man(i, { clip: g.c }); } if (turn(g.yaw, 6) < 0.03) delete this.going[i]; } const s = this.lv.solid[this.lv.men0 + +i]; s[0] = T.A[q]; s[1] = T.A[q + 2]; }
    { const T = this.troops; for (const i in T.to || {}) { const q = i * 4, v = T.C[q + 1] = Math.min(1, T.C[q + 1] + dt * 3.2); if (v >= 1) { T.B[q] = T.to[i]; T.C[q + 1] = 0; delete T.to[i]; } } }
    this.dead.hear(this.quiet ? [] : this.sounds, dt); this.sounds.length = 0; this.dead.cull(cam); this.troops.cull(cam);
  }
  shadows(cam) { this.keys.update(cam); }
}
