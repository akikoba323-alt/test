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
import { cx, CELLS } from './mine/drift.js';
import { loadGeometry } from './assets.js';
import { Input } from './play/input.js';
import { ShoulderCam } from './play/camera.js';
import { Hero } from './play/hero.js';
import { Ground } from './play/ground.js';
import { Mate, lane } from './play/mate.js';
import { Story } from './play/story.js';
import { Attack, clinch, Duct } from './play/attack.js';
import { Person, face } from './play/people.js';
import { DUCT_UP, ductUp } from './mine/upper.js';
import { UP } from './mine/line.js';
import { Fx } from './play/fx.js';
import { Sfx } from './play/sfx.js';
import { Ui } from './play/ui.js';
import { damp, smooth } from './actor/ik.js';

const $ = (id) => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const store = { get(k) { try { return localStorage.getItem('s97.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('s97.' + k, v); } catch { /* private mode */ } } };
const NONE = { x: 0, y: 0, yaw: 0, pitch: 0, run: false, focus: false, crouch: false, light: false, act: false, swap: false, pause: false };

class Game {
  constructor(canvas) {
    this.canvas = canvas; this.opt = { sens: 1, invert: false, shake: 1, hold: false }; this.inp = NONE;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: __DEV__ });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.07, 120); this.input = new Input(canvas, this.opt); this.ui = new Ui(this); this.time = 0; this.scale = 1; this.lamp = { p: V(), d: V(0, 0, 1), on: 0 }; this.state = 'load';
  }
  pickQuality(q) {
    if (q && q !== 'auto') return q;
    const gl = this.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) return 'low'; if (/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) return 'low'; if (/Intel|UHD|Iris|Vega|Radeon\(TM\) Graphics|Mali|Adreno/i.test(n)) return 'medium'; return 'high';
  }
  async init(qname, tick) {
    this.auto = !qname || qname === 'auto'; this.qn = this.pickQuality(qname); const q = this.q = { ...QUALITY[this.qn] }, sc = this.scene; lampU.uKN.value = q.taps ?? 9; await tick('岩の表面を貼っています', 0.05); const noise = noiseVolume(); buildSurfaces(this.r, q.tex); await loadLight(); await tick('岩の表面を貼っています', 0.14); await loadScans(q.tex);
    this.stage = new Stage(); await this.stage.init(this.r, sc, noise, q, tick); const lv = this.stage.lv; await tick('人を配置しています', 0.72);
    const [gj, gm] = await Promise.all(['jonah', 'marcus'].map(loadGeometry)), S = (t, o) => skinMaterial(t, noise, o); this.ground = new Ground(lv, this.stage.up);
    this.hero = new Hero(gj, S(TABLES.jonah, { live: 1, seed: 1 }), this.ground); this.mate = new Mate(gm, S(TABLES.marcus, { live: 1, seed: 2 }), this.ground); for (const b of [this.hero, this.mate]) sc.add(b.b.group); const [j0, m0, gw, gn] = await Promise.all(['jonah0', 'marcus0', 'woman', 'man'].map(loadGeometry)), dress = (w, g0, name, seed) => { const a = w.b.mesh, m = new THREE.SkinnedMesh(g0, S(TABLES[name], { live: 1, seed })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; w.b.group.add(m); m.bind(w.b.skeleton, new THREE.Matrix4()); w.outfit([m, a]); return m.material.userData.u.uCut.value; }; this.uCut = this.mate.b.mesh.material.userData.u.uCut.value; dress(this.hero, j0, 'jonah0', 1); this.uCut0 = dress(this.mate, m0, 'marcus0', 2);
    this.people = {}; for (const [n, geo, seed, st] of [['irena', gw, 5, { armOut: 5, toeOut: 5 }], ['woman1', gw, 6, { armOut: 5, toeOut: 5 }], ['man1', gn, 7, {}], ['man2', gn, 8, {}], ['holt', gn, 9, { sway: 0.7 }]]) { const p = this.people[n] = new Person(geo, S(TABLES[n], { live: 1, seed }), st, seed); sc.add(p.b.group); }
    this.stage.keys.actors = [...this.hero.fits, ...this.mate.fits, ...Object.values(this.people).map((p) => p.b.mesh)]; this.pen = this.stage.up.pen; this.pen.position.set(0.012, -0.095, 0.03); this.pen.rotation.set(2.5, 0, 0.25); this.hero.b.b.handR.add(this.pen); this.ductUp = new Duct(sc, lv.mat, { z0: DUCT_UP[0], z1: DUCT_UP[1], y: ductUp, r: 0.245, seam: (z) => Math.abs(((-z - 1.5 + 1.2) % 2.4) - 1.2) }); const gz = await loadGeometry('zombie');
    { // the board he writes on
      const g = new Geo(1e4); g.box(0, 0, 0, 0.007, 0.31, 0.225, { ...MAT.duct, c: [0.10, 0.055, 0.025] }, { r: 0.002 }); for (let k = 0; k < 3; k++) g.box(-0.005 - k * 0.0012, 0.004 - k * 0.002, k * 0.002, 0.0012, 0.262, 0.2, { ...MAT.white, c: [0.55, 0.53, 0.46] }, { rot: [k * 0.01, 0, 0], r: 0.0004 }); g.box(-0.007, 0.145, 0, 0.012, 0.03, 0.1, MAT.steel, { r: 0.002 }); for (let k = 0; k < 9; k++) g.box(-0.0082, 0.10 - k * 0.022, -0.03 + (k % 3) * 0.006, 0.0004, 0.0035, 0.10 + (k % 4) * 0.012, MAT.black); const c = this.clip = g.build(lv.mat, { cast: true, dynamic: true }); c.position.set(-0.034, -0.12, 0.035); this.mate.b.b.handL.add(c); }
    const l = this.lFlash = new THREE.SpotLight(0xfff0da, 0, 30, 0.42, 0.75, 1.55); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.camera.near = 0.25; sc.add(l, l.target);
    { // dim surroundings for highlights on helmets, glass and wet things
      const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.047, 0.042), side: THREE.BackSide })); s.add(box); for (const [x, y, z, w, h, c] of [[0, 1.5, 0, 0.3, 1.3, [5, 5.4, 5]], [0, 1.5, 6, 0.3, 1.3, [5, 5.4, 5]], [0, 1.5, -6, 0.3, 1.3, [5, 5.4, 5]], [2.6, 0.4, 3, 0.3, 0.4, [6, 4, 2]]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); s.add(m); } const p = new THREE.PMREMGenerator(this.r); sc.environment = p.fromScene(s, 0.02).texture; sc.environmentIntensity = 0.32; }
    this.fx = new Fx(sc, () => 0); this.post = new Post(this.r, q); this.cam = new ShoulderCam(this.camera, this.ground, this.opt); this.attack = new Attack(this, gz, (seed) => S(TABLES.zombie, { dead: seed })); this.story = new Story(this); this.resize();
    await tick('灯りをつけています', 0.86); const c = this.camera; for (const z of [17, 42, 1, -34, -12]) { c.position.set(cx(z), 1.6, z); c.lookAt(cx(z + 4 * Math.sign(z)), 1.3, z + 4 * Math.sign(z)); c.updateMatrixWorld(true); this.stage.update(0.016, c); this.stage.dead.cull(c, true); this.stage.troops.cull(c, true); this.stage.shadows(c); try { await this.r.compileAsync(sc, c); } catch { /* compiled on demand */ } if (z > 1) await tick('灯りをつけています', 0.95); }
    this.draw(); this.titleView(); await tick('準備ができました', 1);
  }
  titleView() { this.state = 'title'; this.story.black = this.story.fade = 0; const h = this.hero.b, m = this.mate.b; h.group.visible = m.group.visible = false; for (const p of Object.values(this.people)) p.b.group.visible = false; for (const i of Object.values(this.stage.up.items)) i.visible = true; this.stage.up.box.visible = true; this.stage.up.box.position.set(cx(-5) + 0.28, 0.931, -5.10); this.pen.visible = false; }
  play(from = 'start') { this.hero.b.group.visible = this.mate.b.group.visible = true; this.story.tries = 0; this.story.reset(from); this.state = 'play'; }
  save(n) { store.set('cp', n || ''); }
  resize() { const d = Math.min(devicePixelRatio || 1, this.q.dpr), w = Math.max(320, innerWidth), h = Math.max(180, innerHeight), s = d * this.q.scale * this.scale; this.w = Math.round(w * s); this.h = Math.round(h * s); this.r.setPixelRatio(1); this.r.setSize(this.w, this.h, false); this.post.size(this.w, this.h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  step(dt, inp) {
    const { hero, mate, story, stage, cam, sfx: S } = this; this.time += dt; lampU.uTime.value += dt; this.inp = inp; if (inp.swap) cam.side *= -1; if (inp.light && !hero.locked && hero.canLight) { hero.light = !hero.light; S?.click(null, 0.25); }
    story.update(dt); const C = story.clinch; if (C) { clinch(hero, C.z, Math.max(0, Math.min(1, C.k)), C.t, dt, this.ground); hero.b.effort = damp(hero.b.effort, 1, 1.4, dt); } else hero.update(dt, story.noRun ? { ...inp, run: false } : inp, cam, [mate], { slow: story.slow }); mate.update(dt, hero, [hero]); this.attack.update(dt, hero, C?.z); const above = hero.pos.z < 0 || this.camera.position.z < 0; if (above) { for (const p of Object.values(this.people)) if (p.b.group.visible) p.update(dt, hero); this.ductUp.update(dt); } this.ductUp.mesh.visible = above; face(hero.b, hero.b.mesh.material.userData.u, dt, { talk: hero.talk, ...(hero.b.faceO || {}) }); face(mate.b, mate.b.mesh.material.userData.u, dt, { talk: mate.talk });
    const sp = Math.hypot(hero.b.vel.x, hero.b.vel.z), z = hero.pos.z; stage.sounds.push({ x: hero.pos.x, z, r: hero.crouch ? 3.5 : 5 + sp * 2, k: hero.crouch ? 0.35 : 0.5 + sp * 0.14 }); if (mate.talk > 0) stage.sounds.push({ x: mate.pos.x, z: mate.pos.z, r: 7, k: 0.7 });
    for (const [b, own] of [[hero.b, true], [mate.b, false], ...this.attack.z.filter((z) => z.alive).map((z) => [z.b, false])]) for (const s of b.steps) { const q = b.pos.z; S?.step(own ? null : s.pos, s.speed, (q > 0 && q < 2.6) || q < UP + 2.6, own, q < 0 && q > -31.5); }
    const mode = story.mode || ((z > 0 && z < 2.9) || z < UP + 2.9 ? 'cage' : z < 0 ? (inp.focus && !hero.locked ? 'focus' : z < -49.5 ? 'walk' : 'indoor') : hero.sq > 0.4 ? 'squeeze' : hero.crouch ? 'crouch' : inp.focus && !hero.locked ? 'focus' : hero.running && sp > 2 ? 'run' : 'walk');
    cam.update(dt, hero.b, mode, story.shot && cam.stage > 0.6 ? { ...inp, yaw: inp.yaw * 0.15, pitch: inp.pitch * 0.15 } : inp, { release: 1.7, shot: story.shot, lookAt: story.lookAt, lookK: 0.9, follow: Math.max(story.follow, this.input.device === 'kb' ? 0 : 1) }); hero.b.mesh.visible = this.camera.position.distanceTo(hero.b.boneWorld('neck', _a)) > 0.22;
    stage.update(dt, this.camera); lampU.uNear.value = cam.stage > 0.35 && story.shot ? 0 : 1; this.fx.update(dt, this.camera, this.h, this.lamp, []); this.grains(dt); this.ui.update(dt); this.lights(dt);
    if (S) { const m = this.camera.matrixWorld.elements; let near = 0, src = null; for (const c of z < 0 ? [] : CELLS) { const d = Math.abs(c.z - z), k = (c.open ? 1 : 0.32) * smooth(c.open ? 17 : 7, 1, d); if (k > near) { near = k; src = c; } } S.update(dt, { L: { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z, rx: m[0], rz: m[2] }, open: 0.1 + near * 0.7 * story.hushK, hall: near * 0.55 * story.hushK, hush: story.hushK, src: src ? V(cx(src.z) + src.s * 3.2, 1.2, src.z) : null, muffled: src && !src.open, rage: story.rage * story.hushK, speed: sp, wrestle: hero.sq * Math.min(1, sp * 2), crane: story.ride ? 1 : 0, drone: story.drone, effort: hero.b.effort, mask: hero.fit === 1 }); }
  }
  // dust shaken off the roof
  grains(dt) { const q = this.story.quake; if (q < 0.02) return; const p = this.camera.position, n = Math.min(14, q * 260 * dt + Math.random()); for (let i = 0; i < n; i++) { const z = p.z + (Math.random() - 0.35) * 7, x = cx(z) + (Math.random() - 0.5) * 4.4; this.fx.emit(3, x, 2.9 + Math.random() * 0.3, z, (Math.random() - 0.5) * 0.3, -0.4, (Math.random() - 0.5) * 0.3, 0.004 + Math.random() ** 3 * 0.018, 0.8 + Math.random() * 0.5); } }
  lights(dt) {
    const { hero, cam, story } = this, b = hero.b.b, U = lampU, L = this.lamp; L.on = damp(L.on, hero.light ? 1 : 0, 22, dt); cam.forward(_a); L.d.lerp(_a, 1 - Math.exp(-dt * 11)).normalize(); L.p.set(0, 0.165, 0.14).applyMatrix4(b.head.matrixWorld);
    const pe = story.pen, cg = this.stage.cage.root.position, lift = Math.abs(cg.y), ck = (cg.z < 0 ? 1 : smooth(0.1, 2, lift)) * (0.9 + 0.1 * Math.sin(this.time * 31) * Math.sin(this.time * 7.3)); U.uFireP.value[7].set(cg.x + 0.3, cg.y + 2.16, cg.z - 0.3, 3.4); U.uFireC.value[7].set(1.5 * ck, 1.25 * ck, 0.85 * ck); if (pe && pe.on) { L.p.copy(pe.p); L.d.copy(pe.d); L.on = 0.42; }
    this.lFlash.visible = L.on > 0.01; this.lFlash.position.copy(L.p); this.lFlash.target.position.copy(L.p).addScaledVector(L.d, 5); this.lFlash.target.updateMatrixWorld(); this.lFlash.intensity = 46 * L.on; hero.b.mesh.material.userData.u.uEmit.value.setRGB(0.25 + 9 * L.on, 0.24 + 8 * L.on, 0.2 + 6.2 * L.on); this.mate.b.mesh.material.userData.u.uEmit.value.setRGB(5, 4.6, 3.8);
    U.uSpotP.value[4].set(L.p.x, L.p.y, L.p.z, 26); U.uSpotD.value[4].set(L.d.x, L.d.y, L.d.z, Math.cos(0.40)); U.uSpotC.value[4].set(3.4 * L.on, 3.1 * L.on, 2.6 * L.on);
  }
  draw() {
    const { story, hero } = this; this.r.info.reset(); this.stage.shadows(this.camera);
    const lens = this.cam?.stage > 0.3 && story.shot ? { focus: this.camera.position.distanceTo(story.shot.look), ap: 5.5 * this.cam.stage } : null;
    this.post.render(this.scene, this.camera, { ...frameLights(this.camera, lampU), first: this.stage.keys.still.map((q) => q.o), time: lampU.uTime.value, exposure: 1.25, haze: 0.10, hero: _b.copy(hero.pos), blur: 0.42 * this.opt.shake, lens, cut: this.cut, fade: story?.black ?? 0, hurt: story?.hurt ?? 0, vig: 0.44 + (story?.hurt ?? 0) * 0.3, sat: 0.98 }); this.cut = false;
  }
  finish() { this.state = 'end'; document.body.classList.remove('playing'); this.input.on = false; this.input.unlock(); $('ttl').textContent = '収容率97%'; $('lead').textContent = 'プロローグ　終わり'; $('go').textContent = 'もう一度'; $('cont').hidden = true; $('go').disabled = false; $('menu').classList.remove('off'); }
}
const _a = V(), _b = V();

async function boot() {
  const qs = new URLSearchParams(location.search), canvas = $('view');
  if (__DEV__) { for (const n of ['preview', 'gait', 'drift']) if (qs.has(n)) { document.querySelector('#menu').hidden = true; const m = await (n === 'preview' ? import('./dev/preview.js') : n === 'gait' ? import('./dev/gait.js') : import('./dev/drift.js')); return m[n](canvas, qs); } }
  const g = new Game(canvas), go = $('go'), O = { oq: 'auto', os: '1', ok: matchMedia('(prefers-reduced-motion: reduce)').matches ? '0.3' : '1', oi: '', oh: '' };
  const read = () => { g.opt.sens = +$('os').value; g.opt.shake = +$('ok').value; g.opt.invert = $('oi').checked; g.opt.hold = $('oh').checked; for (const k in O) store.set(k, $(k).type === 'checkbox' ? ($(k).checked ? '1' : '') : $(k).value); };
  for (const k in O) { const v = store.get(k) ?? O[k]; if ($(k).type === 'checkbox') $(k).checked = !!v; else $(k).value = v; $(k).addEventListener('input', read); } read(); g.input.bindTouch($('hud')); if (matchMedia('(pointer: coarse)').matches) { document.body.classList.add('touch'); g.input.device = 'touch'; }
  const tick = async (m, f) => { go.textContent = `${m}　${Math.round(f * 100)}%`; await new Promise((r) => setTimeout(r, 0)); };
  await g.init(qs.get('q') || $('oq').value, tick); go.textContent = 'はじめる'; go.disabled = false; const cont = $('cont'), cp = store.get('cp'), PARTS = ['racks', 'check', 'suits', 'ride', 'lower', 'fall', 'run']; let from = 'start'; if (PARTS.includes(cp)) { cont.hidden = false; go.textContent = '最初から'; cont.onclick = () => { from = cp; go.onclick(); }; } $('oq').addEventListener('change', () => { const n = g.pickQuality($('oq').value); g.auto = $('oq').value === 'auto'; const c = QUALITY[n]; Object.assign(g.q, { ...c, crowdGap: g.q.crowdGap }); g.qn = n; g.scale = 1; g.post.setQuality(g.q); g.resize(); });
  addEventListener('resize', () => g.resize());
  if (__DEV__) { window.G = g; window.NONE = NONE; window.CX_ = cx; window.LANE_ = lane; window.Sfx = Sfx; if (qs.has('auto')) { $('menu').hidden = true; g.play(); if (qs.get('from')) g.story.reset(qs.get('from')); window.__ready = true; return; } }
  let last = performance.now(), slowN = 0, fastN = 0, busy = false;
  const pause = () => { if (g.state !== 'play') return; g.state = 'pause'; document.body.classList.remove('playing'); g.input.on = false; g.input.unlock(); g.sfx?.pause(); $('lead').textContent = '一時停止中'; go.textContent = '再開'; $('menu').classList.remove('off'); };
  g.input.onUnlock = pause; $('tpause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('keydown', (e) => { if (e.code === 'Escape') pause(); });
  const hold = (v) => () => { g.input.touchHold = v; }; $('tact').addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('tact').addEventListener(n, hold(false));
  go.onclick = async () => { if (busy) return; busy = true; try { if (!g.sfx) { try { g.sfx = new Sfx(); await g.sfx.resume(); go.disabled = true; await g.sfx.build(async () => { go.textContent = '音を用意しています'; await new Promise((r) => setTimeout(r, 0)); }); g.sfx.start(); } catch (e) { console.warn(e); g.sfx = null; } go.disabled = false; } else await g.sfx.resume(); } finally { busy = false; } if (g.state === 'end' || g.state === 'title') { g.play(from); from = 'start'; } cont.hidden = true; $('menu').classList.add('off'); $('view').focus?.(); g.state = 'play'; document.body.classList.add('playing'); g.input.on = true; if (g.input.device !== 'touch') g.input.lock(); last = performance.now(); };
  let tt = 0; const loop = (now) => {
    requestAnimationFrame(loop); const ms = now - last; last = now; const dt = Math.max(0.001, Math.min(0.1, ms / 1000));
    if (g.state === 'play') { const inp = g.input.read(dt); if (inp.pause) pause(); const n = Math.max(1, Math.ceil(dt / 0.024)); for (let i = 0; i < n; i++) g.step(dt / n, i ? { ...inp, yaw: 0, pitch: 0, act: false, light: false, crouch: false, swap: false } : inp); } else if (g.state === 'title') { tt += dt; lampU.uTime.value += dt; const c = g.camera; c.position.set(cx(-4) + 0.95 + Math.sin(tt * 0.12) * 0.05, 1.42 + Math.sin(tt * 0.17) * 0.02, -3.35 + Math.sin(tt * 0.07) * 0.1); c.lookAt(cx(-5) - 0.35, 1.18, -5.6); if (c.fov !== 42) { c.fov = 42; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); g.stage.update(dt, c); g.ductUp.update(dt); g.fx.update(dt, c, g.h, g.lamp, []); } else if (g.state !== 'end' && g.state !== 'pause') return; if (g.state === 'pause') return; g.draw();
    // keep the frame rate by trading resolution
    if (g.auto && g.state === 'play') { if (ms > 24) { slowN++; fastN = 0; } else if (ms < 17.5) { fastN++; slowN = Math.max(0, slowN - 1); } if (slowN > 40) { slowN = 0; if (g.scale < 0.76 && g.q.ao) { g.q.ao = g.q.lens = g.q.blur = false; g.q.msaa = 0; lampU.uKN.value = 4; g.post.setQuality(g.q); } else if (g.scale > 0.5) { g.scale = Math.max(0.5, g.scale * 0.86); g.resize(); } } if (fastN > 900 && g.scale < 1) { g.scale = Math.min(1, g.scale * 1.08); fastN = 0; g.resize(); } }
  };
  requestAnimationFrame(loop); window.__ready = true;
}
boot().catch((e) => { console.error(e.stack || e); window.__failed = true; const b = $('go'); if (b) b.textContent = '起動できませんでした'; const l = $('lead'); if (l) l.textContent = 'WebGL2に対応したブラウザで開いてください（' + (e.message || e) + '）'; });
