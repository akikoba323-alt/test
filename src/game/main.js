// 収容率97% — boot, loop and the glue between bodies, stage, camera, light and sound.
import * as THREE from 'three';
import { noiseVolume } from './render/noise.js';
import { buildSurfaces } from './render/surf.js';
import { loadLight } from './render/gi.js';
import { loadScans } from './render/scanload.js';
import { Post } from './render/post.js';
import { frameLights, QUALITY } from './render/frame.js';
import { lampU } from './render/lamps.js';
import { skinMaterial, TABLES } from './render/skin.js';
import { Stage } from './world/stage.js';
import { Geo, MAT } from './world/geo.js';
import { cx } from './mine/drift.js';
import { loadGeometry } from './assets.js';
import { loadCloth } from './render/fold.js';
import { addHair, layers } from './render/hair.js';
import { bite } from './render/bite.js';
import { Input } from './play/input.js';
import { ShoulderCam } from './play/camera.js';
import { Hero } from './play/hero.js';
import { Ground } from './play/ground.js';
import { Mate, lane } from './play/mate.js';
import { Story } from './play/story.js';
import { Attack, clinch, Duct } from './play/attack.js';
import { Person, face } from './play/people.js';
import { DUCT_UP, ductUp } from './mine/upper.js';
import { UP, AIR } from './mine/line.js';
import { SECOND } from './play/second.js';
import { Fx } from './play/fx.js';
import { Sfx } from './play/sfx.js';
import { Bank } from './play/sound/bank.js';
import { Around } from './play/sound/around.js';
import { Ui } from './play/ui.js';
import { PadMenu } from './play/padmenu.js';
import { damp, smooth } from './actor/ik.js';

const $ = (id) => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const store = { get(k) { try { return localStorage.getItem('s97.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('s97.' + k, v); } catch { /* private mode */ } } };
const NONE = { x: 0, y: 0, yaw: 0, pitch: 0, run: false, focus: false, crouch: false, light: false, act: false, swap: false, pause: false };

class Game {
  constructor(canvas) {
    this.canvas = canvas; this.opt = { sens: 1, invert: false, shake: 1, hold: false, dist: 0, wide: 0, assist: 'auto', dash: false, dot: false }; this.inp = NONE;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: __DEV__ });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.07, 120); this.input = new Input(canvas, this.opt); this.ui = new Ui(this); this.time = 0; this.scale = 1; this.lamp = { p: V(), d: V(0, 0, 1), on: 0 }; this.state = 'load';
  }
  pickQuality(q) {
    if (q && q !== 'auto') return q;
    const gl = this.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) return 'low'; if (/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) return 'medium'; if (/Intel|UHD|Iris|Vega|Radeon\(TM\) Graphics|Mali|Adreno/i.test(n)) return 'medium'; return 'high';
  }
  async init(qname, tick) {
    this.auto = !qname || qname === 'auto'; this.qn = this.pickQuality(qname); const q = this.q = { ...QUALITY[this.qn] }, sc = this.scene; lampU.uKN.value = q.taps ?? 9; await tick('岩の表面を貼っています', 0.05); const noise = this.noise = noiseVolume(); buildSurfaces(this.r, q.tex, q.aniso); await loadLight(); await tick('岩の表面を貼っています', 0.14); await loadScans(q.tex, q.aniso); await loadCloth(Math.min(4, q.aniso));
    this.stage = new Stage(); await this.stage.init(this.r, sc, noise, q, tick); const lv = this.stage.lv; await tick('人を配置しています', 0.72);
    const [gj, gm] = await Promise.all(['jonah', 'marcus'].map(loadGeometry)), S = (t, o) => skinMaterial(t, noise, o); this.ground = new Ground(lv, this.stage.up); this.ground.measure(lv.root);
    this.hero = new Hero(gj, S(TABLES.jonah, { live: 1, seed: 1 }), this.ground); this.mate = new Mate(gm, S(TABLES.marcus, { live: 1, seed: 2 }), this.ground); for (const b of [this.hero, this.mate]) sc.add(b.b.group); const [j0, m0, gw, gh, g1, g2, g3] = await Promise.all(['jonah0', 'marcus0', 'irena', 'holt', 'man1', 'man2', 'woman1'].map(loadGeometry)), dress = (w, g0, name, seed) => { const a = w.b.mesh, m = new THREE.SkinnedMesh(g0, S(TABLES[name], { live: 1, seed })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; w.b.group.add(m); m.bind(w.b.skeleton, new THREE.Matrix4()); w.outfit([m, a]); return m.material.userData.u.uCut.value; }; this.uCut = this.mate.b.mesh.material.userData.u.uCut.value; dress(this.hero, j0, 'jonah0', 1); this.uCut0 = dress(this.mate, m0, 'marcus0', 2); for (const m of this.mate.fits) bite(m);
    this.people = {}; for (const [n, geo, seed, st] of [['irena', gw, 5, { armOut: 5, toeOut: 5 }], ['woman1', g3, 6, { armOut: 5, toeOut: 5 }], ['man1', g1, 7, {}], ['man2', g2, 8, {}], ['holt', gh, 9, { sway: 0.7 }]]) { const p = this.people[n] = new Person(geo, S(TABLES[n], { live: 1, seed }), st, seed); sc.add(p.b.group); }
    this.hairs = []; { const H = (m, n, seed) => { const h = addHair(m, n, TABLES[n].who, seed); if (h) { h.userData.at = m; this.hairs.push(h); } }; H(this.hero.fits[0], 'jonah0', 1); H(this.hero.fits[1], 'jonah', 1); H(this.mate.fits[0], 'marcus0', 2); H(this.mate.fits[1], 'marcus', 2); for (const n in this.people) H(this.people[n].b.mesh, n, this.people[n].b.seed); }
    this.stage.keys.actors = [...this.hero.fits, ...this.mate.fits, ...Object.values(this.people).map((p) => p.b.mesh)]; this.pen = this.stage.up.pen; { const tail = new THREE.Vector3(-0.46, 0.86, 0.215).normalize(); this.pen.position.set(0.057, -0.0779, 0.0331).addScaledVector(tail, -0.030); this.pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tail); } this.hero.b.b.handR.add(this.pen); this.bulb = this.stage.keys.carry(this.stage.cage.root, { at: [0.3, 2.23, -0.3], c: [4.4, 3.7, 2.55], range: 3.9, cos: -0.25 }); this.ductUp = new Duct(sc, lv.mat, { z0: DUCT_UP[0], z1: DUCT_UP[1], y: ductUp, r: 0.245, seam: (z) => Math.abs(((-z - 1.5 + 1.2) % 2.4) - 1.2) }); const gz = await loadGeometry('zombie');
    { // the board he writes on
      const g = new Geo(1e4); g.box(0, 0, 0, 0.007, 0.31, 0.225, { ...MAT.duct, c: [0.10, 0.055, 0.025] }, { r: 0.002 }); for (let k = 0; k < 3; k++) g.box(-0.005 - k * 0.0012, 0.004 - k * 0.002, k * 0.002, 0.0012, 0.262, 0.2, { ...MAT.white, c: [0.55, 0.53, 0.46] }, { rot: [k * 0.01, 0, 0], r: 0.0004 }); g.box(-0.007, 0.145, 0, 0.012, 0.03, 0.1, MAT.steel, { r: 0.002 }); for (let k = 0; k < 9; k++) g.box(-0.0082, 0.10 - k * 0.022, -0.03 + (k % 3) * 0.006, 0.0004, 0.0035, 0.10 + (k % 4) * 0.012, MAT.black); const c = this.clip = g.build(lv.mat, { cast: true, dynamic: true }); c.position.set(-0.034, -0.12, 0.035); this.mate.b.b.handL.add(c); }
    const l = this.lFlash = new THREE.SpotLight(0xfff0da, 0, 30, 0.42, 0.75, 1.55); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.camera.near = 0.25; sc.add(l, l.target);
    { // dim surroundings for highlights on helmets, glass and wet things
      const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.047, 0.042), side: THREE.BackSide })); s.add(box); for (const [x, y, z, w, h, c] of [[0, 1.5, 0, 0.3, 1.3, [5, 5.4, 5]], [0, 1.5, 6, 0.3, 1.3, [5, 5.4, 5]], [0, 1.5, -6, 0.3, 1.3, [5, 5.4, 5]], [2.6, 0.4, 3, 0.3, 0.4, [6, 4, 2]]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); s.add(m); } const p = new THREE.PMREMGenerator(this.r); sc.environment = p.fromScene(s, 0.02).texture; sc.environmentIntensity = 0.32; }
    this.fx = new Fx(sc, () => 0); this.post = new Post(this.r, q); this.cam = new ShoulderCam(this.camera, this.ground, this.opt); this.attack = new Attack(this, gz, (seed) => S(TABLES.zombie, { dead: seed })); this.story = new Story(this); this.resize();
    await tick('灯りをつけています', 0.86); const c = this.camera; this.lFlash.visible = false; for (const z of [17, 42, 1, -34, -87.5, -12]) { c.position.set(cx(z), 1.6, z); c.lookAt(cx(z + 4 * Math.sign(z)), 1.3, z + 4 * Math.sign(z)); c.updateMatrixWorld(true); this.stage.update(0.016, c); this.stage.dead.cull(c, true); this.stage.troops.cull(c, true); this.stage.shadows(c); if (z > 1) await tick('灯りをつけています', 0.92); }
    await Promise.all(this.kinds().filter((q) => !q.late).map((q) => this.r.compileAsync(q.o, c, sc).catch(() => { /* compiled on demand */ }))); await tick('灯りをつけています', 0.96);
    this.draw(); this.post.warm(); this.titleView(); await tick('準備ができました', 1);
  }
  // one thing for every shader program there will be, and whether nobody sees any of its kind before the cage has gone down
  kinds() {
    const S = this.stage, late = new Set([S.lv.root, S.air.root, S.dead.group, S.reachers.group, ...this.attack.z.map((z) => z.b.group)]), L = new Map();
    const walk = (o, l) => { l ||= late.has(o); const m = o.material; if (m) { const k = [].concat(m).map((q) => q.uuid).join() + [o.type, +!!o.isInstancedMesh, +!!o.geometry?.morphAttributes?.position, +!!o.receiveShadow], q = L.get(k); if (!q) L.set(k, { o, late: l }); else if (q.late && !l) { q.o = o; q.late = false; } } for (const c of o.children) walk(c, l); }; walk(this.scene, false); return [...L.values()];
  }
  // What the first rooms need is there when the title comes up. The rest is made one after the other behind the title and the
  // first scenes: first what belongs further down, then, for every lit surface, a second program for when the lamp on the
  // helmet is on. All at once they would keep the title waiting, and left until they are needed the picture would stand still
  spare() {
    const l = this.lFlash, all = this.kinds(), Q = [...all.filter((q) => q.late).map((q) => [q.o, false]), ...all.filter((q) => q.o.material.isMeshStandardMaterial).map((q) => [q.o, true])];
    const next = () => { const q = Q.shift(); if (!q) return; const was = l.visible; l.visible = q[1]; try { this.r.compile(q[0], this.camera, this.scene); } catch { /* then when it is needed */ } l.visible = was; setTimeout(next, this.state === 'title' ? 90 : 900); }; setTimeout(next, 400);
  }
  titleView() { this.state = 'title'; this.story.black = this.story.fade = 0; const h = this.hero.b, m = this.mate.b; h.group.visible = m.group.visible = false; for (const p of Object.values(this.people)) p.b.group.visible = false; for (const i of Object.values(this.stage.up.items)) i.visible = true; this.stage.up.box.visible = true; this.stage.up.box.position.set(cx(-5) + 0.28, 0.931, -5.10); this.pen.visible = false; }
  play(from = 'start') { this.hero.b.group.visible = this.mate.b.group.visible = true; this.story.tries = 0; this.story.reset(from); this.state = 'play'; }
  save(n) { store.set('cp', n || ''); }
  resize() {
    const q = this.q, w = Math.max(320, innerWidth), h = Math.max(180, innerHeight), k = this.outK ?? 1, d = Math.min(Math.min(devicePixelRatio || 1, q.dpr), Math.sqrt(q.out * 1e6 / (w * h))) * k, ow = Math.round(w * d / 2) * 2, oh = Math.round(h * d / 2) * 2, s = Math.min(1, Math.max(0.34, q.scale * this.scale)); this.ratio = s; this.w = Math.max(160, Math.round(ow * s / 2) * 2); this.h = Math.max(90, Math.round(oh * s / 2) * 2); this.ow = ow; this.oh = oh;
    this.r.setPixelRatio(1); if (this.cw !== ow || this.ch !== oh) { this.r.setSize(ow, oh, false); this.cw = ow; this.ch = oh; } this.post.size(ow, oh, this.w, this.h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  // the machine decides how much is drawn. First the number of points drawn goes down a little way, for 48 pictures a second and
  // more. A machine that cannot do that is asked for a steady 30 instead, and given the finer picture back: then go the blur of
  // the lens, the costlier shadows and hair, the points again, and the size of the picture last
  pace(ms) {
    const p = this.pc ||= { s: 0, n: 0, good: 0, cap: 9, t: 0, long: 0, slow: false }, q = this.q; if (ms > 250) { if (++p.long < 4) return; ms = 400; } else p.long = 0;   // one long wait is a tab in the background, four running are the machine
    p.s += ms; p.n++; p.t += ms; if (p.t > 25000) { p.t = 0; p.cap = 9; } if (p.n < 24 && p.s < 2200) return; const a = p.s / p.n, goal = p.slow ? 33 : 17, over = a > goal * (p.slow ? 1.14 : 1.24), floor = p.slow ? 0.345 : q.scale * 0.74; p.s = p.n = 0;
    const less = (to) => { p.cap = this.scale * 0.97; p.t = 0; this.scale = Math.max(to / q.scale, this.scale * Math.max(0.62, Math.min(0.96, Math.sqrt(goal / a)))); this.resize(); };
    if (over) { p.good = 0; if (!p.slow && this.ratio > floor * 1.01) less(floor); else if (!p.slow) { p.slow = true; p.cap = 9; if (a < 30) { this.scale = Math.min(1, this.scale * Math.sqrt(31 / a)); this.resize(); } } else if (q.lens || q.blur) { q.lens = q.blur = false; this.post.setQuality(q); } else if (!q.bare) this.bare(); else if (this.ratio > floor * 1.01) less(floor); else if (a > 40 && (this.outK ?? 1) > 0.56) { this.outK = (this.outK ?? 1) * 0.86; this.resize(); } }
    else if (a < goal * (p.slow ? 0.8 : 1.035) && ++p.good > 4) { if (this.scale < 0.99 && this.scale * 1.07 < p.cap) { p.good = 2; this.scale = Math.min(1, this.scale * 1.07); this.resize(); } else if (p.slow && a < 18 && p.good > 40) { p.slow = false; p.good = 0; } }
  }
  // what the lowest level leaves out and can be left out at any time
  bare() { const q = this.q, c = QUALITY.low; q.bare = true; for (const k of ['taps', 'hair', 'near', 'air', 'bloom', 'fine']) q[k] = Math.min(q[k], c[k]); lampU.uKN.value = q.taps; this.post.setQuality(q); }
  // where everybody else stands
  folk() { const L = this.fk ||= []; L.length = 0; L.push(this.mate.pos); if (this.hero.pos.z < 0.5) for (const k in this.people) { const p = this.people[k]; if (p.b.group.visible) L.push(p.pos); } return L; }
  // everybody the player cannot walk through
  around(h) { const L = this.near ||= []; L.length = 0; L.push(this.mate); if (h.pos.z < 0.5) for (const k in this.people) { const p = this.people[k]; if (p.b.group.visible && Math.abs(p.pos.z - h.pos.z) < 2) L.push(p); } return L; }
  // who moved since the last picture, and by how much
  movers() {
    const L = this.mvs ||= new Map(), out = [], P = this.camera.position, all = [this.hero.b, this.mate.b, ...Object.values(this.people).map((p) => p.b), ...this.attack.z.map((z) => z.b)];
    for (const b of all) { let m = L.get(b); if (!m) L.set(b, m = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, d: 0 }); const q = b.pos, dx = q.x - m.x, dy = b.floor - m.y, dz = q.z - m.z, far = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.8; m.dx = far ? 0 : dx; m.dy = far ? 0 : dy; m.dz = far ? 0 : dz; m.x = q.x; m.y = b.floor; m.z = q.z; m.d = Math.hypot(q.x - P.x, q.z - P.z); if (b.group.visible) out.push(m); }
    return out.sort((a, b) => a.d - b.d).slice(0, 6);
  }
  // the coarse doubles of everybody in the picture
  doubles() { const K = this.stage.keys, L = this.dbl ||= []; L.length = 0; for (const a of K.actors) { let v = a.visible; for (let o = a.parent; o && v; o = o.parent) v = o.visible; if (v) { const p = K.proxy(a); if (p !== a) L.push(p); } } return L; }
  // what is moved as one piece: doors, the gate of the cage, what somebody holds
  things() { if (this.tgs) return this.tgs; const U = this.stage.up, L = this.tgs = []; for (const o of [this.clip, this.pen, ...this.stage.cell.rigid, U.handset, U.box, U.fallen, ...this.stage.cage.gate, ...Object.values(U.doors).map((d) => d.o), ...Object.values(U.items)]) o.traverse((m) => { if (m.isMesh && !m.material.transparent) L.push(m); }); return L; }

  step(dt, inp) {
    const { hero, mate, story, stage, cam, sfx: S } = this; this.time += dt; lampU.uTime.value += dt; this.inp = inp; if (inp.swap) cam.side *= -1; mate.lens = cam.sideS; if (inp.light && !hero.locked && hero.canLight) { hero.light = !hero.light; S?.click(null, 0.25); }
    story.update(dt); const C = story.clinch; if (C) { clinch(hero, C.z, Math.max(0, Math.min(1, C.k)), C.t, dt, this.ground); hero.b.effort = damp(hero.b.effort, 1, 1.4, dt); } else hero.update(dt, story.noRun ? { ...inp, run: false } : inp, cam, this.around(hero), { slow: story.slow }); mate.update(dt, hero, [hero]); this.attack.update(dt, hero, C?.z); const above = hero.pos.z < 0 || this.camera.position.z < 0; if (above) { for (const p of Object.values(this.people)) if (p.b.group.visible) p.update(dt, hero); this.ductUp.update(dt); } this.ductUp.mesh.visible = above; face(hero.b, hero.b.mesh.material.userData.u, dt, { talk: hero.talk, ...(hero.b.faceO || {}) }); face(mate.b, mate.b.mesh.material.userData.u, dt, { talk: mate.talk });
    const sp = Math.hypot(hero.b.vel.x, hero.b.vel.z), z = hero.pos.z; stage.sounds.push(sp < 0.2 ? { x: hero.pos.x, z, r: 1.6, k: 0.3 } : { x: hero.pos.x, z, r: hero.crouch ? 3.5 : 5 + sp * 2, k: hero.crouch ? 0.35 : 0.5 + sp * 0.14 }); if (mate.talk > 0) stage.sounds.push({ x: mate.pos.x, z: mate.pos.z, r: 7, k: 0.7 });
    const mode = story.mode || ((z > 0 && z < 2.9) || (z < UP + 2.9 && z > AIR) ? 'cage' : z < 0 ? (inp.focus && !hero.locked ? 'focus' : z < -49.5 && z > AIR ? 'walk' : 'indoor') : hero.sq > 0.4 ? 'squeeze' : hero.crouch ? 'crouch' : inp.focus && !hero.locked ? 'focus' : hero.running && sp > 2 ? 'run' : 'walk');
    this.ground.me = hero.pos; this.ground.staged = !!story.shot; cam.update(dt, hero.b, mode, story.shot && cam.stage > 0.6 ? { ...inp, yaw: inp.yaw * 0.15, pitch: inp.pitch * 0.15 } : inp, { release: 1.7, folk: this.folk(), shot: story.shot, lookAt: story.lookAt, lookK: 0.9, follow: Math.max(story.follow, this.opt.assist === 'on' || (this.opt.assist !== 'off' && this.input.device === 'touch') ? 1 : 0) }); hero.b.mesh.visible = true; { const d = (n) => this.camera.position.distanceTo(hero.b.boneWorld(n, _a)), want = cam.stage > 0.35 && story.shot ? (Math.min(d('neck'), d('chest'), d('head') + 0.06) < 0.29 ? 1 : 0) : 1 - smooth(0.34, 0.56, d('neck')); this.gone = cam.cutNow ? want : damp(this.gone ?? 0, want, 14, dt); }   /* in a staged picture only when the lens stands inside him */
    for (const q of hero.fits) { q.material.userData.u.uGone.value = this.gone; if (q.userData.hair) q.userData.hair.userData.u.uGone.value = this.gone; } { const x = this.stage.up.box, far = this.gone > 0.5 && x.position.distanceTo(hero.pos) < 1.6; if (far !== !!this.boxOff) { this.boxOff = far; x.traverse((o) => o.layers.set(far ? 1 : 0)); } }   // he dissolves when the lens comes too close, and what he carries with him; his shadow stays
    stage.px = this.h * 0.5; stage.update(dt, this.camera); lampU.uNear.value = cam.stage > 0.35 && story.shot ? 0 : 1; this.fx.update(dt, this.camera, this.h, this.lamp, []); this.grains(dt); this.ui.update(dt); this.lights(dt);
    // a fault in the sound must never stop the picture
    if (S && !this.deaf) { try { if (this.hears?.S !== S) this.hears = new Around(this, S); this.hears.update(dt); } catch (e) { console.error(e); this.deaf = true; } }
  }
  // dust shaken off the roof
  grains(dt) { const q = this.story.quake; if (q < 0.02) return; const p = this.camera.position, n = Math.min(14, q * 260 * dt + Math.random()); for (let i = 0; i < n; i++) { const z = p.z + (Math.random() - 0.35) * 7, x = cx(z) + (Math.random() - 0.5) * 4.4; this.fx.emit(3, x, 2.9 + Math.random() * 0.3, z, (Math.random() - 0.5) * 0.3, -0.4, (Math.random() - 0.5) * 0.3, 0.004 + Math.random() ** 3 * 0.018, 0.8 + Math.random() * 0.5); } }
  lights(dt) {
    // the lamp is on his helmet: in a staged view it lights what he is looking at, otherwise where the player looks
    const { hero, cam, story } = this, b = hero.b.b, U = lampU, L = this.lamp; { const t = hero.lookAt, near = story.shot && hero.locked && t?.isVector3 ? Math.max(0.07, Math.min(1, (t.distanceTo(L.p) / 3.4) ** 2)) : 1; L.on = damp(L.on, hero.light ? (story.clinch ? 0.085 : near) : 0, near < L.on ? 22 : 6, dt); } L.p.set(0, 0.165, 0.14).applyMatrix4(b.head.matrixWorld); { const t = hero.lookAt, staged = story.shot && hero.locked && t?.isVector3; if (staged && t.distanceToSquared(L.p) > 0.04) _a.copy(t).sub(L.p).normalize(); else cam.forward(_a); L.d.lerp(_a, 1 - Math.exp(-dt * (staged ? 5 : 11))).normalize(); }
    const pe = story.pen, cg = this.stage.cage.root.position, lift = Math.abs(cg.y), ck = (cg.z < 0 ? 1 : 0.6 + 0.4 * smooth(0.1, 2, lift)) * (0.9 + 0.1 * Math.sin(this.time * 31) * Math.sin(this.time * 7.3)); { const fl = this.stage.flick, on = this.bulb.on = ck * this.stage.power * (fl > 0 && Math.sin(Math.floor(this.time * 21) * 91.7) * 0.5 + 0.5 < fl ? 0.08 : 1); U.uFireP.value[7].set(cg.x, cg.y + 0.35, cg.z, 2.8); U.uFireC.value[7].set(0.60 * on, 0.53 * on, 0.43 * on); }   /* the bulb itself throws shadows (keylights.js); this is what comes back from the floor of the cage */ if (pe && pe.on) { L.p.copy(pe.p); L.d.copy(pe.d); L.on = 0.10; }
    this.lFlash.visible = L.on > 0.01; this.lFlash.position.copy(L.p); this.lFlash.target.position.copy(L.p).addScaledVector(L.d, 5); this.lFlash.target.updateMatrixWorld(); { const s = this.lFlash.shadow, e = this.flashP ||= new THREE.Vector3(0, -99, 0); s.autoUpdate = false; if (L.on > 0.01 && ((this.flashN = (this.flashN || 0) + 1) >= (4 - (this.q.taps >> 1)) || e.distanceToSquared(L.p) > 0.0036)) { s.needsUpdate = true; this.flashN = 0; e.copy(L.p); } }   /* its shadows every frame, every second one on the lower levels: map and place stay together */
    this.lFlash.intensity = 46 * L.on; hero.b.mesh.material.userData.u.uEmit.value.setRGB(0.25 + 9 * L.on, 0.24 + 8 * L.on, 0.2 + 6.2 * L.on); this.mate.b.mesh.material.userData.u.uEmit.value.setRGB(5, 4.6, 3.8);
    U.uSpotP.value[4].set(L.p.x, L.p.y, L.p.z, 26); U.uSpotD.value[4].set(L.d.x, L.d.y, L.d.z, Math.cos(0.40)); U.uSpotC.value[4].set(3.4 * L.on, 3.1 * L.on, 2.6 * L.on);
  }
  // fewer layers of hair on people who are further away
  comb() { const P = this.camera.position, N = this.q.hair ?? 10, near = Math.max(1.5, 3.4 * this.q.fine), u = Math.max(0.6, this.q.fine); for (const h of this.hairs) { const w = h.userData.at, e = w.skeleton.bones[0].matrixWorld.elements, d = Math.hypot(e[12] - P.x, e[14] - P.z), G = w.userData.near ||= w.geometry, F = G.userData.far, M = G.userData.off || F; if (F) { const now = w.geometry; w.geometry = d * (now === F ? 1.08 : 1) > near * 2.1 ? F : d * (now === G ? 1 : 1.08) > near ? M : G; } const n = d > 14 * u ? 0 : d > 7 * u ? 4 : d > 3.5 * u ? Math.ceil(N * 0.6) : N; if (h.userData.n !== n) { h.userData.n = n; layers(h, n); } } }
  cageStep() { const c = this.stage.cage.root.position, m = this.cm ||= { x: c.x, y: c.y, z: c.z, dx: 0, dy: 0, dz: 0 }, far = Math.abs(c.y - m.y) + Math.abs(c.z - m.z) > 0.8; m.dx = far ? 0 : c.x - m.x; m.dy = far ? 0 : c.y - m.y; m.dz = far ? 0 : c.z - m.z; m.x = c.x; m.y = c.y; m.z = c.z; return m; }
  draw() {
    lampU.uFr.value = (lampU.uFr.value + 0.61803399) % 1;
    const { story, hero } = this; this.r.info.reset(); this.comb(); const cut = this.cut || this.cam?.cutNow; if (cut) this.scene.updateMatrixWorld(); this.stage.shadows(this.camera, cut);   /* after a cut everything is put where it belongs and every lamp looks anew: otherwise an old shadow lies on the wall for the first few pictures */
    const lens = this.cam?.stage > 0.3 && story.shot ? { focus: this.camera.position.distanceTo(story.shot.look), ap: 5.5 * this.cam.stage } : null;
    this.post.render(this.scene, this.camera, { ...frameLights(this.camera, lampU), dust: this.noise, first: this.stage.keys.still.map((q) => q.o), time: lampU.uTime.value, exposure: 1.25, haze: 0.10, movers: this.movers(), people: this.doubles(), things: this.things(), cage: this.cageStep(), hero: _b.copy(hero.pos), blur: 0.42 * this.opt.shake, lens, cut, fade: story?.black ?? 0, hurt: story?.hurt ?? 0, vig: 0.44 + (story?.hurt ?? 0) * 0.3, sat: 0.98 }); this.cut = false;
  }
  finish() { this.state = 'end'; this.sfx?.pause(1.6); document.body.classList.remove('playing'); this.input.on = false; this.input.unlock(); $('ttl').textContent = '収容率97%'; $('lead').textContent = 'プロローグ　終わり'; $('go').textContent = 'もう一度'; $('cont').hidden = true; $('go').disabled = false; $('menu').classList.remove('off'); }
}
const _a = V(), _b = V(), _m = new THREE.Matrix4();
// The renderer wants to know how far away somebody is, only to put the drawing in order, and would carry fifty thousand points
// through their bones for it the first time they are seen. Where the hips are is near enough
THREE.SkinnedMesh.prototype.computeBoundingSphere = function () { const s = this.boundingSphere ||= new THREE.Sphere(); s.center.setFromMatrixPosition(this.skeleton.bones[0].matrixWorld).applyMatrix4(_m.copy(this.bindMatrixInverse)); s.radius = 1.6; };

async function boot() {
  const qs = new URLSearchParams(location.search), canvas = $('view');
  if (__DEV__) { for (const n of ['preview', 'gait', 'drift']) if (qs.has(n)) { document.querySelector('#menu').hidden = true; const m = await (n === 'preview' ? import('./dev/preview.js') : n === 'gait' ? import('./dev/gait.js') : import('./dev/drift.js')); return m[n](canvas, qs); } }
  const bank = new Bank(), g = new Game(canvas), go = $('go'), O = { oq: 'auto', ov: matchMedia('(pointer: coarse)').matches ? '0.85' : '0.7', os: '1', ok: matchMedia('(prefers-reduced-motion: reduce)').matches ? '0.3' : '1', oi: '', oh: '', od: '0', ow: '0', oa: 'auto', ot: '', oc: '' };
  const read = () => { g.opt.sens = +$('os').value; g.opt.shake = +$('ok').value; g.opt.invert = $('oi').checked; g.opt.hold = $('oh').checked; g.opt.dist = +$('od').value; g.opt.wide = +$('ow').value; g.opt.assist = $('oa').value; g.opt.dash = $('ot').checked; g.opt.dot = $('oc').checked; g.opt.volume = +$('ov').value; g.sfx?.volume(g.opt.volume); for (const k in O) store.set(k, $(k).type === 'checkbox' ? ($(k).checked ? '1' : '') : $(k).value); };
  for (const k in O) { const v = store.get(k) ?? O[k]; if ($(k).type === 'checkbox') $(k).checked = !!v; else $(k).value = v; $(k).addEventListener('input', read); } read(); g.input.bindTouch($('hud')); if (matchMedia('(pointer: coarse)').matches) { document.body.classList.add('touch'); g.input.device = 'touch'; }
  const tick = async (m, f) => { go.textContent = `${m}　${Math.round(f * 100)}%`; await new Promise((r) => setTimeout(r, 0)); };
  await g.init(qs.get('q') || $('oq').value, tick); go.textContent = 'はじめる'; go.disabled = false; g.spare(); const cont = $('cont'), cp = store.get('cp'), PARTS = ['racks', 'check', 'suits', 'ride', 'lower', 'fall', 'run', ...SECOND]; let from = 'start'; if (PARTS.includes(cp)) { cont.hidden = false; go.textContent = '最初から'; cont.onclick = () => { from = cp; go.onclick(); }; } $('oq').addEventListener('change', () => { const n = g.pickQuality($('oq').value); g.auto = $('oq').value === 'auto'; const c = QUALITY[n]; Object.assign(g.q, { ...c, crowdGap: g.q.crowdGap, bare: false }); g.qn = n; g.scale = g.outK = 1; g.pc = null; lampU.uKN.value = c.taps; g.post.setQuality(g.q); g.resize(); });
  addEventListener('resize', () => g.resize());
  if (__DEV__) { window.G = g; window.LAMPU = lampU; window.NONE = NONE; window.CX_ = cx; window.LANE_ = lane; window.Sfx = class extends Sfx { constructor(c) { super(c, bank); } }; if (qs.has('auto')) { $('menu').hidden = true; g.play(); if (qs.get('from')) g.story.reset(qs.get('from')); window.__ready = true; return; } }
  let last = performance.now(), slowN = 0, fastN = 0, busy = false;
  const pause = () => { if (g.state !== 'play') return; g.state = 'pause'; document.body.classList.remove('playing'); g.input.on = false; g.input.unlock(); g.sfx?.pause(); $('lead').textContent = '一時停止中'; go.textContent = '再開'; $('menu').classList.remove('off'); };
  g.input.onUnlock = pause; $('tpause').onclick = pause; document.addEventListener('visibilitychange', () => { if (!document.hidden) return; pause(); g.sfx?.pause(); }); for (const n of ['pointerdown', 'touchend', 'keydown']) addEventListener(n, () => { if (g.state === 'play') g.sfx?.wake(); }, true); addEventListener('keydown', (e) => { if (e.code === 'Escape') pause(); });
  // another window in front, or the address bar: nothing goes on behind his back
  addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) pause(); }, 60));
  // the mouse is asked for inside the click itself, not after the sound has been made: a click is only good for a few seconds
  const grab = (e) => { const I = g.input, k = e.pointerType; if (k === 'mouse') I.device = 'kb'; else if (k === 'touch') I.device = 'touch'; if (k) document.body.classList.remove('pad'); if (I.device === 'touch') wide(); else if (I.device !== 'pad') I.lock(); }; go.addEventListener('click', grab); cont.addEventListener('click', grab); g.input.onLock = () => { if (g.state !== 'play' && !busy) g.input.unlock(); };
  // a telephone held upright: full screen and lying down where the browser lets us, and the page asks for it where not
  const wide = async () => { if (innerHeight <= innerWidth) return; try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* asked for in words */ } };
  const padMenu = new PadMenu(g.input, $('menu'), (e) => { const u = navigator.userActivation; if (u && !u.hasBeenActive && !g.sfx) { $('lead').textContent = 'キーボードかマウスを一度押すと始められます'; return; } e.click(); });
  const hold = (v) => () => { g.input.touchHold = v; }; $('tact').addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('tact').addEventListener(n, hold(false));
  go.onclick = async () => {
    if (busy) return; busy = true; go.disabled = true; const word = go.textContent;
    // made and woken inside the click, as browsers ask; whatever goes wrong with it, the game starts
    try { if (!g.sfx) { g.sfx = new Sfx(null, bank, !__DEV__); g.sfx.onlost = pause; } g.sfx.volume(g.opt.volume); const up = g.sfx.resume(), all = g.state === 'title' && from !== 'start'; await g.sfx.build((k) => { go.textContent = `音を用意しています　${Math.round(k * 100)}%`; }, all); await up; g.sfx.start(); } catch (e) { console.warn(e); g.sfx = null; } finally { busy = false; go.disabled = false; go.textContent = word; }
    if (g.state === 'end' || g.state === 'title') { g.play(from); from = 'start'; } cont.hidden = true; $('menu').classList.add('off'); $('view').focus?.(); g.state = 'play'; document.body.classList.add('playing'); g.input.on = true; if (g.input.device !== 'touch') g.input.lock(); last = performance.now(); };
  let tt = 0; const loop = (now) => {
    requestAnimationFrame(loop); if (g.state === 'play') padMenu.open = false; else { if (!padMenu.open) { padMenu.open = true; padMenu.settle(); } padMenu.step(now, go); }
    const ms = now - last; last = now; const dt = Math.max(0.001, Math.min(0.1, ms / 1000));
    if (g.state === 'play') { const inp = g.input.read(dt); if (inp.pause) pause(); const n = Math.max(1, Math.ceil(dt / 0.024)); for (let i = 0; i < n; i++) g.step(dt / n, i ? { ...inp, yaw: 0, pitch: 0, act: false, light: false, crouch: false, swap: false } : inp); } else if (g.state === 'title') { tt += dt; lampU.uTime.value += dt; const c = g.camera; c.position.set(cx(-4) + 0.95 + Math.sin(tt * 0.12) * 0.05, 1.42 + Math.sin(tt * 0.17) * 0.02, -3.35 + Math.sin(tt * 0.07) * 0.1); c.lookAt(cx(-5) - 0.35, 1.18, -5.6); if (c.fov !== 42) { c.fov = 42; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); g.stage.update(dt, c); g.ductUp.update(dt); g.fx.update(dt, c, g.h, g.lamp, []); } else if (g.state !== 'end' && g.state !== 'pause') return; if (g.state === 'pause') return; g.draw();
    // keep the frame rate by trading resolution
    if (g.auto) g.pace(ms);
  };
  requestAnimationFrame(loop); window.__ready = true;
}
boot().catch((e) => { console.error(e.stack || e); window.__failed = true; const b = $('go'); if (b) b.textContent = '起動できませんでした'; const l = $('lead'); if (l) l.textContent = 'WebGL2に対応したブラウザで開いてください（' + (e.message || e) + '）'; });
