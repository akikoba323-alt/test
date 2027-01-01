// The drift and everyone in it who is not walking with you: the stored, the garrison, the lamps.
import * as THREE from 'three';
import { buildLevel, LAMPS, CELLS, cx } from '../mine/drift.js';
import { buildUpper, buildCage, LAMPS_UP } from '../mine/upper.js';
import { buildAir, LAMPS_AIR } from '../mine/air.js';
import { lightOf } from '../render/gi.js';
import { openMaterial } from './mats.js';
import { yawAt, UP, CAGE, AIR } from '../mine/line.js';
import { KeyLights } from '../render/keylights.js';
import { Horde, bakeClips, baking } from './horde.js';
import { CAGE_CLIPS, TROOP_CLIPS, GO, SLUMP, rifleForHorde, withRifle } from '../actor/moves.js';
import { relief } from './relief.js';
import { Reachers } from './reach.js';
import { loadGeometry } from '../assets.js';
import { hangSuits } from './suits.js';
import { makeRig, BONE_INDEX } from '../sculpt/rig.js';
import { TABLES } from '../render/skin.js';
import { Poise } from './posts.js';
import { lampU } from '../render/lamps.js';
import { clamp, smooth, wrap } from '../actor/ik.js';

const DOWN = { 8: [0.42, 0.42, 0.8], [SLUMP.sit]: [0.34, 0.50, 0.85], [SLUMP.look]: [0.34, 0.50, 0.85], [SLUMP.wave]: [0.34, 0.50, 0.85], [SLUMP.kneel]: [0.34, 0.36, 0.95], [SLUMP.tend]: [0.34, 0.36, 1.0], [SLUMP.lie]: [0.42, 0.95, 0.5] };
const OPEN = CELLS.filter((c) => c.open), fr = (v) => v - Math.floor(v), ROW = new Float32Array(46 * 12);
// the end of the barrel, in the bind pose of the hand that holds it: the vertices furthest from that hand
const muzzle = (r) => { const h = makeRig().J.handR, P = r.p; let far = 0; for (let i = 0; i < P.length; i += 3) far = Math.max(far, Math.hypot(P[i] - h.x, P[i + 1] - h.y, P[i + 2] - h.z)); const o = [0, 0, 0]; let n = 0; for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] - h.x, P[i + 1] - h.y, P[i + 2] - h.z) > far - 0.02) { o[0] += P[i]; o[1] += P[i + 1]; o[2] += P[i + 2]; n++; } return o.map((v) => v / n); };
export class Stage {
  async init(r, scene, noise, q, step) {
    await step('坑道を掘っています', 0.28); const lv = this.lv = buildLevel(noise); this.t = 0; await step('会社を建てています', 0.40); const up = this.up = buildUpper(lv.mat, noise, lv), air = this.air = up.air = buildAir(lv.mat, noise), cage = this.cage = buildCage(lv.mat, openMaterial(noise, 'mesh')); Object.assign(up.doors, air.doors); up.root.add(air.landing); const all = this.all = new THREE.Group(); all.add(lv.root, up.root, up.deep, air.root, cage.root); scene.add(all); this.ps = [...lv.posts.map((p, i) => [p, lv.solid[lv.men0 + i]]), ...up.posts.map((p, i) => [p, up.solid[up.men0 + i]])]; this.nLow = lv.posts.length; this.home(CAGE, 0);
    const rail = hangSuits(up.root, await loadGeometry('jonah'), noise); this.suits = rail.suits;
    await step('部屋に運び込んでいます', 0.5); const [z0, z1, s0, s1] = await Promise.all(['zombie', 'zombie1', 'soldier', 'soldier1'].map(loadGeometry)), rf = rifleForHorde(makeRig(), BONE_INDEX.root);
    const D = this.dead = new Horde(lv.dead.length, bakeClips(CAGE_CLIPS), TABLES.zombie, [{ geo: z0, max: q.deadNear, dist: 3.6 * q.near3, frag: true }, { geo: z1, max: 200, dist: 8.5 * q.fine, frag: true }, { geo: z1.userData.off, max: 200, dist: 1e9, frag: true }], { pack: 0, vary: 1, rows: lv.dead.length / OPEN.length });
    lv.dead.forEach(([x, y, z, yaw, c, sd], i) => D.set(i, x, y, z, yaw, c, 0.94 + fr(sd) * 0.12, sd)); D.hide = (x, z, e, cam) => { const c = Math.abs(z - OPEN[0].z) < 6 ? OPEN[0] : OPEN[1]; return Math.abs(cam.position.z - c.z) > 12; };
    await step('見張りを立てています', 0.62); const s1r = withRifle(s1, rf), T = this.troops = new Horde(this.ps.length, bakeClips(TROOP_CLIPS.slice(0, SLUMP.sit)), TABLES.soldier, [{ geo: withRifle(s0, rf), max: q.troopNear, dist: 4.2 * q.near3, frag: true }, { geo: s1r, max: 30, dist: 13 * q.fine, frag: true }, { geo: s1r.userData.off, max: 30, dist: 1e9, frag: true }], { pack: 0, vary: 0, army: 1, more: baking(TROOP_CLIPS.slice(SLUMP.sit)) }); this.room = this.ps.map(([, q]) => q.slice());
    T.hide = (x, z, e, cam, y) => (z < 0) !== (cam.position.z < 0.2) || Math.abs(y - cam.position.y) > 7; this.ps.forEach(([[x, y, z, yaw, c]], i) => T.set(i, x, y, z, yaw, c, 1.0 + fr(i * 0.47) * 0.05, i * 17.3)); this.tip = muzzle(rf); scene.add(D.group, T.group);
    this.keys = new KeyLights(r, [...LAMPS, ...LAMPS_UP, ...LAMPS_AIR], q.shadow); this.keys.cast(all, lv.mat, [D, T]); for (const o of rail.all) this.keys.still.push({ o, s: this.keys.sign(o) }); this.sounds = []; this.flick = 0; this.power = 1; this.gateT = 0; this.gateK = 0; this.off = []; this.alarm = 0; lampU.uDeckI.value = 0; lampU.uAlarm.value = 0;
    { const o = this.up.fallen, k = this.keys.make({ p: [0, 0, 0], c: [6.6, 6.2, 4.7], range: 6.5, d: [0.80, -0.42, 0.43], cos: -0.05, glow: 0.1, lift: 0 }), mine = new Set(); o.traverse((q) => mine.add(q)); k.spare = true; k.on = 0; this.keys.lamps.push(k); this.keys.still = this.keys.still.filter((q) => !mine.has(q.o)); this.fallen = { o, k, on: 0, x: 0, z: 0, vx: 0, vz: 0, n: 0, dip: 0, next: 1 }; this.hang(0); }
    this.cell = lv.cell; this.slack = lv.stale; for (const s of [this.cell, this.slack.torch]) { const k = s.k = this.keys.make(s.key); k.spare = true; k.src = s; k.on = 0; this.keys.lamps.push(k); } this.reachers = await new Reachers(lv.slit, noise, this.keys).load(); scene.add(this.reachers.group); this.lively();
  }
  // cloth changes its shape without moving: its shadow has to be asked for every time
  lively() { this.aid = relief(this.lv.mat); this.aid.visible = false; this.all.add(this.aid); this.keys.moving.push(...this.aid.children); const K = this.keys, A = this.air, wire = this.cell.phone.line, full = new Set(A.ducts.flatMap((d) => d.m)), mine = new Set([...A.live.filter((o) => !full.has(o)), wire]); for (const o of full) o.userData.form = () => Math.round(o.morphTargetInfluences[0] * 14);   /* a duct full of air shivers, but its shadow does not show it: it is drawn again when it falls or fills */
    K.still = K.still.filter((q) => !mine.has(q.o) && !full.has(q.o)); for (const o of full) K.still.push({ o, s: K.sign(o) }); K.moving.push(...mine); this.hung(); const k = K.lamps.find((q) => q.l.n === 'arm'); A.arm.light = (p, tilt) => K.place(k, p, new THREE.Vector3(0, -Math.cos(tilt), -Math.sin(tilt)).normalize()); A.arm.dirty = true; }
  // the duct over the lower level stands still as far as its shadow goes, except while it is falling or filling
  hung() { const K = this.keys, S = this.slack, on = S.moving; if (on === this.hungOn) return; this.hungOn = on; const L = new Set(S.cloths); K.still = K.still.filter((q) => !L.has(q.o)); K.moving = K.moving.filter((o) => !L.has(o)); if (on) K.moving.push(...S.cloths); else for (const o of S.cloths) K.still.push({ o, s: K.sign(o) }); for (const k of K.lamps) if (k.p.z > 0.2) k.kept = -1; }
  // how much the air of the lowest level has come to a stop, 0..1. It gets there in its own time; now: at once
  stale(k, now) { this.slack.set(k, now); if (now) this.hungOn = null; }
  // the lantern on the floor of the lowest level (there while the air is still): metres from the middle, z, and how it is turned
  lantern(off, z, yaw) { const T = this.slack.torch; T.put(off, z, yaw); this.keys.place(T.k, T.p, T.d); }
  // the light that hangs by one end: it swings when something brushes it, and its tube is going
  knock(x, z) { this.fallen.vx += x; this.fallen.vz += z; }
  hang(dt) {
    const F = this.fallen, { o, k } = F; if (dt && !F.on) return; const w = 9.8 / o.userData.L; for (const a of ['x', 'z']) { F['v' + a] += (-w * F[a] - 0.42 * F['v' + a]) * dt; F[a] += F['v' + a] * dt; } F.x = clamp(F.x, -0.3, 0.3); if (F.z < -0.02) { F.z = -0.02; F.vz *= -0.35; }   // the shelf is behind it
    o.rotation.x = F.x; o.rotation.z = F.z; o.updateMatrixWorld(true); const p = new THREE.Vector3(0.07, o.userData.mid, 0).applyMatrix4(o.matrixWorld); k.p.copy(p); k.l.p[0] = p.x; k.l.p[1] = p.y; k.l.p[2] = p.z; if (!dt) { k.drawn = 0; this.keys.sway(k); }   // its shadows follow by themselves (keylights.js)
    F.next -= dt; if (F.next < 0) { F.dip = F.dip ? 0 : 1; F.next = F.dip ? 0.04 + Math.random() * 0.10 : Math.random() < 0.45 ? 0.05 + Math.random() * 0.12 : 1.2 + Math.random() * 3.5; this.onDip?.(p, F.dip); } F.now = F.on * (F.dip ? 0.18 : 0.94 + 0.06 * Math.sin(this.t * 61));
  }
  // the lamp nearest z stutters; power 0..1 dims the whole level
  lamps(dt) { const t = this.t, K = this.keys.lamps; K.forEach((k, i) => { let on = this.power; if (i % 7 === 3 && k.l?.n !== 'arm') on *= fr(Math.sin(Math.floor(t * 13) * 12.9 + i) * 43758) < 0.06 ? 0.25 : 1; if (this.flick > 0) on *= fr(Math.sin(Math.floor(t * 21) * 7.7 + i * 3) * 9631) < this.flick ? 0.04 : 1; const z = k.l.p[2]; for (const [a, b, v, y0, side] of this.off) if (z > a && z < b && k.l.p[1] > (y0 ?? 0) && !(side && side * (k.l.p[0] - cx(z)) < 0)) on *= v; if (this.alarm > 0.01 && k.l.range === 8.5) { k.c0 ||= [...k.l.c]; const red = i % 2, pu = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4.6 - z * 0.2)); k.l.c = k.c0.map((v, j) => v + ((red ? [7.5 * pu, 0.5 * pu, 0.3 * pu][j] : v * 0.45) - v) * this.alarm); } else if (k.c0) { k.l.c = k.c0; k.c0 = null; } if (k.l.p[1] < 0.6 && this.boost) on *= this.boost; if (k.spare) on = k.src ? k.src.now : this.power * (this.fallen.now || 0); k.on = on * (k.l.gain ?? 1); }); lampU.uFloodI.value = this.power * (1 - this.flick * 0.45); }
  // send a man somewhere: he looks, turns and goes, up to v metres a second, then settles into clip c facing yaw.
  // o.back: he keeps facing yaw and goes backwards; o.wait: seconds before he sets off; o.gait: another clip to walk with (SLUMP.walk, made for 0.6)
  walk(i, x, z, v, c, yaw, o = {}) { (this.going ||= {})[i] = { x, z, v, c, yaw, t: -(o.wait || 0), back: !!o.back, gait: o.gait }; this.fits(i, GO.walk); }
  march(i, g, dt) {
    const T = this.troops, m = T.mind.M[i], q = i * 4, A = T.A, dx = g.x - A[q], dz = g.z - A[q + 2], l = Math.hypot(dx, dz); g.t += dt; if (g.t < 0) return;
    const far = l > 0.05 && !g.on, way = far && !g.back ? Math.atan2(dx, dz) : g.yaw, e = wrap(way - A[q + 3]); m.head = e;                         // the head is there first, then the weapon, then the feet
    const top = far && g.t > 0.22 && (g.back || Math.abs(e) < 1.1) ? Math.min(g.v, Math.sqrt(2 * 2.6 * Math.max(0, l - 0.02)) + 0.06) : 0; m.v += clamp(top - m.v, -4.5 * dt, 2.8 * dt); m.v = Math.max(0, m.v);
    if (far && !g.gone && m.v > 0.05) { g.gone = true; T.mind.do(i, g.back ? GO.back : g.gait ?? (g.v > 2 ? GO.run : GO.walk)); } if (!far && !g.on && l <= 0.05) { g.on = true; m.v = 0; T.mind.do(i, g.c); }
    if (m.v > 0 && l > 1e-4) { const st = Math.min(l, m.v * dt); A[q] += dx / l * st; A[q + 2] += dz / l * st; }
    m.yv = (m.yv || 0) + clamp(clamp(e * 6, -3.4, 3.4) * smooth(0.10, 0.45, g.t + (g.on ? 1 : 0)) - (m.yv || 0), -14 * dt, 14 * dt); A[q + 3] = wrap(A[q + 3] + m.yv * dt); if (g.on && Math.abs(e) < 0.02) { m.head = undefined; m.yv = 0; delete this.going[i]; }
    const s = this.ps[i][1]; s[0] = A[q]; s[1] = A[q + 2];
  }
  // one round out of a man's rifle; returns where the muzzle is
  shot(i) { const T = this.troops, v = new THREE.Vector3(); T.mind.write(i, ROW, 0); T.mind.point(ROW, 0, 'handR', this.tip, T.A, i, T.B[i * 4 + 2], v); T.mind.shot(i); return v; }
  // something bursts or goes off at p: the men start, and those behind the bars have heard it
  bang(p, loud, reach = 14) { const T = this.troops, D = this.dead; for (let i = 0; i < T.n; i++) { const k = loud * clamp(1.25 - Math.hypot(p.x - T.A[i * 4], p.z - T.A[i * 4 + 2]) / reach, 0, 1); if (k > 0.1 && Math.abs(p.y - T.A[i * 4 + 1] - 1) < 4) T.mind.fright(i, k, p); } if (p.z > 0 && !this.quiet) for (let i = 0; i < D.n; i++) if (Math.hypot(p.x - D.A[i * 4], p.z - D.A[i * 4 + 2]) < reach * 1.6) D.mind.hear(i, p.x, p.z, loud); }
  reset() { const T = this.troops; this.going = {}; this.ps.forEach(([[x, , z, yaw, c], s], i) => { const q = i * 4; T.A[q] = x; T.A[q + 2] = z; T.A[q + 3] = yaw; T.mind.set(i, c); this.room[i].forEach((v, k) => { s[k] = v; }); }); this.pair = null; this.aid.visible = false; this.reachers.reset(); for (const d of Object.values(this.up.doors)) { d.t = d.k = 0; } this.cell.reset(); this.stale(0, true); this.off.length = 0; this.air.set(1); this.fallen.on = 0; this.fallen.now = 0; this.onDip = null; this.fallen.o.visible = false; this.boost = 0; this.alarm = 0; this.flick = 0; this.power = 1; this.quiet = 0; }
  // put a man somewhere doing something
  man(i, o) { const T = this.troops, q = i * 4; if (this.pair?.includes(+i)) { this.pair = null; this.aid.visible = false; } if (o.x !== undefined) T.A[q] = o.x; if (o.z !== undefined) T.A[q + 2] = o.z; if (o.x !== undefined || o.z !== undefined) { const s = this.ps[i][1]; s[0] = T.A[q]; s[1] = T.A[q + 2]; } if (o.yaw !== undefined) T.A[q + 3] = o.yaw; if (o.clip !== undefined) { this.fits(i, o.clip); T.mind.do(i, o.clip); if (o.x !== undefined || o.z !== undefined) T.mind.M[i].k = 1; } if (this.going) delete this.going[i]; }
  // how much floor somebody takes up who is down on it: half width, half length, height
  fits(i, c) { if (!this.room[i][2]) return; const s = this.ps[i][1], q = DOWN[c] || [0.27, 0.27, c === 7 ? 1.2 : 1.7]; s[2] = q[0]; s[3] = q[1]; s[5] = q[2]; s[4] = DOWN[c] ? this.troops.A[i * 4 + 3] : 0; }
  // man i keeps man j breathing. x, z: where the hips of the one who lies there are, yaw: the way his feet point
  relief(i, j, x, z, yaw) { const s = Math.sin(yaw), c = Math.cos(yaw); this.man(j, { x, z, yaw, clip: SLUMP.lie }); this.man(i, { x: x - s * 0.85, z: z - c * 0.85, yaw, clip: SLUMP.tend }); const o = this.aid, y = this.troops.A[j * 4 + 1]; this.pair = [+i, +j]; o.visible = true; o.position.set(x, y, z); o.rotation.y = yaw; for (const m of o.children) m.matrixAutoUpdate = true; o.updateMatrixWorld(true); this.troops.B[i * 4 + 2] = this.troops.B[j * 4 + 2] = 1; }
  // one who sits lifts his face to whoever f gives (null: he lets it hang again); wave: and sends him on with the hand
  face(i, f) { this.man(i, { clip: f ? SLUMP.look : SLUMP.sit }); this.troops.mind.watch(i, f); }
  wave(i) { this.troops.mind.once(i, SLUMP.wave, SLUMP.look); }
  hush(k) { this.quiet = k; }
  // what the guards do while they only stand there (posts.js)
  get poise() { return this._poise ||= new Poise(this.troops.mind); }
  // where the cage is: z of its middle, height of its floor
  home(z, y) { const c = this.cage.root; c.position.set(cx(z), y, z); c.rotation.y = yawAt(z); c.updateMatrixWorld(true); }
  update(dt, cam) {
    this.t += dt; this.hang(dt); this.lamps(dt); const lv = this.lv; this.gateK += ((this.gateT) - this.gateK) * (1 - Math.exp(-dt * 3.2)); this.cage.gate.forEach((m, i) => { const q = i ? 1 : -1, k = this.gateK; m.scale.x = 1 - k * 0.78; m.position.x = q * k * 0.80; }); void lv;
    for (const d of [...Object.values(this.up.doors), this.cell.door]) { d.k += (d.t - d.k) * (1 - Math.exp(-dt * (d.rate ?? 2.6))); d.o.rotation.y = d.y0 + d.k * d.turn; { const r = d.o.rotation.y, w = d.hx, p = d.o.position; d.s[0] = p.x + Math.cos(r) * w; d.s[1] = p.z - Math.sin(r) * w; d.s[2] = w; d.s[4] = r; } }   // the leaf is there wherever it stands, for feet and for the camera
    const low = cam.position.z > 0.2, far = cam.position.z < AIR, sh = cam.position.z < -52; this.lv.root.visible = low; this.up.root.visible = !low && !far && cam.position.y > -6.5; this.up.deep.visible = !low && !far && sh; this.air.root.visible = far; lightOf(far ? 'air' : 'upper'); this.cell.step(dt); this.slack.step(dt, low ? cam : null, this.px); this.hung(); this.air.step(dt, far ? cam : null, this.px);
    for (const i in this.going || {}) this.march(i, this.going[i], dt); this.troops.mind.step(dt, this.troops.A); this.troops.mind.grow(2); this.reachers.update(dt);
    this.dead.hear(this.quiet ? [] : this.sounds, dt); this.sounds.length = 0; this.dead.cull(cam); this.troops.cull(cam);
  }
  shadows(cam, every) { this.keys.update(cam, every); }
}
