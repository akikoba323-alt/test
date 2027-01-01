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
    this.keys = new KeyLights(r, LAMPS, q.shadow); this.keys.cast(lv.root, lv.mat, [D, T]); this.sounds = []; this.flick = 0; this.power = 1; this.gateT = 0; this.gateK = 0; lampU.uDeckI.value = 0; lampU.uAlarm.value = 0;
  }
  // the lamp nearest z stutters; power 0..1 dims the whole level
  lamps(dt) { const t = this.t, K = this.keys.lamps; K.forEach((k, i) => { let on = this.power; if (i % 7 === 3) on *= fr(Math.sin(Math.floor(t * 13) * 12.9 + i) * 43758) < 0.06 ? 0.25 : 1; if (this.flick > 0) on *= fr(Math.sin(Math.floor(t * 21) * 7.7 + i * 3) * 9631) < this.flick ? 0.04 : 1; k.on = on; }); lampU.uFloodI.value = this.power * (1 - this.flick * 0.45); }
  hush(k) { this.quiet = k; }
  update(dt, cam) {
    this.t += dt; this.lamps(dt); const lv = this.lv; this.gateK += ((this.gateT) - this.gateK) * (1 - Math.exp(-dt * 3.2)); lv.gate.forEach((m, i) => { const q = i ? 1 : -1, k = this.gateK; m.scale.x = 1 - k * 0.78; const a = m.rotation.y; m.position.x = cx(lv.cageZ + 1.06) + Math.cos(a) * q * k * 0.80; m.position.z = lv.cageZ + 1.06 - Math.sin(a) * q * k * 0.80; });
    this.dead.hear(this.quiet ? [] : this.sounds, dt); this.sounds.length = 0; this.dead.cull(cam); this.troops.cull(cam);
  }
  shadows(cam) { this.keys.update(cam); }
}
