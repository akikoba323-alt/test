// 収容率97% — boot, loop and the glue between bodies, stage, camera, light and sound.
import * as THREE from 'three';
import { noiseVolume } from './render/noise.js';
import { buildSurfaces } from './render/surf.js';
import { loadLight } from './render/gi.js';
import { Post } from './render/post.js';
import { frameLights, QUALITY } from './render/frame.js';
import { lampU, PIT } from './render/lamps.js';
import { skinMaterial, TABLES } from './render/skin.js';
import { Stage } from './world/stage.js';
import { DECK, END, GAP } from './world/level.js';
import { Geo, MAT } from './world/geo.js';
import { loadGeometry } from './assets.js';
import { BONE_INDEX } from './sculpt/rig.js';
import { Input } from './play/input.js';
import { ShoulderCam } from './play/camera.js';
import { Hero, Ground } from './play/hero.js';
import { Mate } from './play/mate.js';
import { Undead, clinch } from './play/undead.js';
import { Trooper } from './play/trooper.js';
import { Story } from './play/story.js';
import { Fx } from './play/fx.js';
import { Sfx } from './play/sfx.js';
import { Ui } from './play/ui.js';
import { damp, smooth, sat } from './actor/ik.js';

const $ = (id) => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const store = { get(k) { try { return localStorage.getItem('s97.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('s97.' + k, v); } catch { /* private mode */ } } };
const NONE = { x: 0, y: 0, yaw: 0, pitch: 0, run: false, focus: false, crouch: false, light: false, act: false, swap: false, pause: false };

class Game {
  constructor(canvas) {
    this.canvas = canvas; this.opt = { sens: 1, invert: false, shake: 1, hold: false };
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: __DEV__ });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.07, 320); this.input = new Input(canvas, this.opt); this.ui = new Ui(this); this.time = 0; this.flash = 0; this.weapons = 0; this.scale = 1; this.lamp = { p: V(), d: V(0, 0, 1), on: 0 }; this.state = 'load';
  }
  pickQuality(q) {
    if (q && q !== 'auto') return q;
    const gl = this.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) return 'low'; if (/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) return 'low'; if (/Intel|UHD|Iris|Vega|Radeon\(TM\) Graphics|Mali|Adreno/i.test(n)) return 'medium'; return 'high';
  }
  async init(qname, tick) {
    this.auto = !qname || qname === 'auto'; this.qn = this.pickQuality(qname); const q = this.q = { ...QUALITY[this.qn] }, sc = this.scene; await tick('質感', 0.05); const noise = noiseVolume(); await tick('質感', 0.10); buildSurfaces(this.r, q.tex); await loadLight(); await tick('質感', 0.18);
    this.stage = new Stage(); await this.stage.init(sc, noise, q, tick); const lv = this.stage.lv; await tick('人を配置', 0.72);
    const [gw, gz, gs] = await Promise.all(['worker', 'zombie', 'soldier'].map(loadGeometry)), S = (t, o) => skinMaterial(t, noise, o); this.ground = new Ground(lv);
    const floorAt = (x, y, z) => (z < 0.2 || (Math.abs(x) < DECK + 0.04 && z < END + 0.2 && y > -0.35) || (z > END && Math.abs(x) < 5.2 && y > -0.35) ? 0 : PIT + 1.3);
    this.hero = new Hero(gw, S(TABLES.worker, { emit: [0, 0, 0], grime: 1 }), this.ground);
    const t2 = TABLES.worker.map((t) => ({ ...t })); t2[5] = { c: [0.46, 0.45, 0.40], r: 0.4, k: 0 }; t2[7] = { c: [0.035, 0.085, 0.13], r: 0.55, k: 0 }; t2[1] = { ...t2[1], c: t2[1].c.map((v, i) => v * [0.86, 0.85, 0.80][i]) }; this.mate = new Mate(gw, S(t2, { emit: [5, 4.6, 3.8], grime: 1.35, blood: 0 }), this.ground);
    this.undead = new Undead(gz, S(TABLES.zombie, { blood: 1 }), floorAt); this.troopers = [0, 1].map((i) => new Trooper(gs, S(TABLES.soldier, {}), lv.mat, 40 + i * 9)); for (const b of [this.hero, this.mate, this.undead, ...this.troopers]) sc.add(b.b.group);
    { const g = new Geo(1e4); g.box(0, 0, 0, 0.007, 0.31, 0.225, { ...MAT.duct, c: [0.10, 0.055, 0.025] }, { r: 0.002 }); g.box(-0.005, 0.008, 0, 0.003, 0.27, 0.2, MAT.white, { r: 0.0008 }); g.box(-0.006, 0.145, 0, 0.012, 0.03, 0.1, MAT.steel, { r: 0.002 }); const c = this.clip = g.build(lv.mat, { cast: true, dynamic: true }); c.position.set(-0.034, -0.12, 0.035); this.mate.b.b.handL.add(c); const d = this.clipDrop = new THREE.Mesh(c.geometry, lv.mat); d.visible = false; sc.add(d); const P = new THREE.Matrix4().copy(this.mate.b.skeleton.boneInverses[BONE_INDEX.ftwR]).invert().elements; this.mate.b.mesh.material.userData.u.uTear.value.set(P[12], P[13] + 0.01, P[14] + 0.034, 0); }
    // real, shadow-casting lights: the player's lamp and whichever fixture hangs nearest
    const sh = (l, n) => { l.castShadow = true; l.shadow.mapSize.set(n, n); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; sc.add(l, l.target); return l; };
    this.lFlash = sh(new THREE.SpotLight(0xfff0da, 0, 46, 0.42, 0.75, 1.55), q.shadow); this.lFlash.shadow.camera.near = 0.25; this.lKey = sh(new THREE.SpotLight(0xffffff, 0, 9, 1.12, 0.8, 1.3), q.shadow); this.lKey.shadow.camera.near = 0.12; this.lBeacon = new THREE.PointLight(0xff1208, 0, 14, 1.6); this.lMate = new THREE.SpotLight(0xffedd2, 0, 26, 0.36, 0.8, 1.6); this.lMuzzle = new THREE.PointLight(0xffd9a0, 0, 60, 1.2); this.lMuzzle.position.set(-1, 1.8, 96); sc.add(this.lBeacon, this.lMate, this.lMate.target, this.lMuzzle);
    { // dim, coloured surroundings for highlights on helmets, glass and wet things
      const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.035, 0.042, 0.044), side: THREE.BackSide })); s.add(box); for (const [x, y, z, w, h, c] of [[0, 5.8, 0, 5, 1, [2.2, 2.7, 2.8]], [-6, 5.5, 5, 2, 1, [2.0, 2.5, 2.6]], [7, 2, -5, 1, 1, [4, 2, 0.6]], [-8, 1, -4, 0.8, 0.8, [4, 2, 0.6]], [5, 5.5, 7, 2, 1, [2, 2.5, 2.6]]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); s.add(m); } const p = new THREE.PMREMGenerator(this.r); sc.environment = p.fromScene(s, 0.02).texture; sc.environmentIntensity = 0.5; }
    this.fx = new Fx(sc, floorAt); this.post = new Post(this.r, q); this.cam = new ShoulderCam(this.camera, () => (this.ground.doorShut || this.story.open < 0.9 ? [...lv.view, [-1.7, 1.7, -0.1, 2.8, -0.5, -0.2]] : lv.view), this.opt); this.story = new Story(this); this.resize();
    await tick('光を調整', 0.86); // compile everything once so nothing hitches later
    const all = [this.undead, ...this.troopers]; for (const o of all) { o.b.group.visible = true; o.b.place(0, 0, 8, 0); o.b.update(0.016); } this.fx.tr.visible = true; this.camera.position.set(0, 1.7, 1); this.camera.lookAt(0, 0, 30); this.camera.updateMatrixWorld(true); this.stage.update(0.016, this.camera); this.stage.dead.cull(this.camera, true); this.stage.troops.cull(this.camera, true); try { await this.r.compileAsync(sc, this.camera); } catch { /* compiled on demand */ } this.draw(); this.fx.tr.visible = false; this.story.reset('start'); this.titleView(); await tick('準備完了', 1);
  }
  titleView() { this.state = 'title'; }
  resize() { const d = Math.min(devicePixelRatio || 1, this.q.dpr), w = Math.max(320, innerWidth), h = Math.max(180, innerHeight), s = d * this.q.scale * this.scale; this.w = Math.round(w * s); this.h = Math.round(h * s); this.r.setPixelRatio(1); this.r.setSize(this.w, this.h, false); this.post.size(this.w, this.h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  step(dt, inp) {
    const { hero, mate, undead, story, stage, cam } = this; this.time += dt; lampU.uTime.value += dt; if (inp.swap) cam.side *= -1; if (inp.light && !hero.locked) { hero.light = !hero.light; this.sfx?.play(this.sfx.clank[0], 0.05, null, { rate: 5, wet: 0.05 }); } if (inp.act && story.clinch) this.ui.pressed();
    story.update(dt, inp); const all = [mate, undead.st !== 'off' && undead.st !== 'dead' ? undead : null, ...this.troopers.filter((t) => t.b.group.visible)].filter(Boolean);
    if (story.clinch) { const C = story.clinch; clinch(hero, undead, sat(C.k), C.t, dt, C.mate); hero.b.effort = damp(hero.b.effort, 1, 1.4, dt); } else { if (this.wasClinch) { for (const k in hero.b.add) hero.b.add[k] = [0, 0, 0]; } hero.update(dt, story.noRun ? { ...inp, run: false } : inp, cam, all, { slow: story.slow, strain: story.strain || undefined, handsBusy: story.handsBusy }); undead.update(dt, hero); } this.wasClinch = !!story.clinch;
    mate.update(dt, hero, [hero]); this.clip.visible = mate.clip > 0.5; for (const t of this.troopers) t.update(dt);
    const sp = Math.hypot(hero.b.vel.x, hero.b.vel.z), S = this.sfx; if (hero.pos.z > 0) stage.sounds.push({ x: hero.pos.x, z: hero.pos.z, r: hero.crouch ? 7 : 9 + sp * 3.2, k: hero.crouch ? 0.4 : 0.5 + sp * 0.16 });
    for (const [b, own] of [[hero.b, true], [mate.b, false], ...this.troopers.map((t) => [t.b, false]), [undead.b, false]]) if (b.group.visible) for (const s of b.steps) S?.step(own ? null : s.pos, s.speed, b.pos.z > -0.1, own);
    stage.update(dt, this.camera); const mode = story.mode || (hero.crouch ? 'crouch' : inp.focus && !hero.locked ? 'focus' : hero.running && sp > 2 ? 'run' : hero.pos.z < 0 ? 'indoor' : 'walk'); cam.update(dt, hero.b, mode, hero.locked && story.clinch ? NONE : inp, { release: story.release, shot: story.shot, lookAt: story.lookAt, lookK: story.lookK, follow: Math.max(story.follow, this.input.device === 'kb' ? 0 : 1) }); hero.b.mesh.visible = this.camera.position.distanceTo(hero.b.boneWorld('neck', _a)) > 0.22;
    // door, wheel, beacons
    const lv = stage.lv; lv.door.position.x = -3.32 * story.open; lv.wheel.position.x = -0.6 + lv.door.position.x; lv.wheel.rotation.z = -story.wheel; const bl = Math.max(0, Math.sin(this.time * 7)), bon = lv.beacons[0].visible; this.lBeacon.intensity = bon ? 16 * bl : 0; this.lBeacon.position.set(0, 2.4, hero.pos.z > 0 ? 0.6 : -1.1); for (const b of lv.beacons) b.scale.setScalar(bon ? 0.7 + bl * 0.5 : 1);
    lampU.uNear.value = cam.stage > 0.35 && story.shot && !story.shot.wide ? 0 : 1;
    this.fx.update(dt, this.camera, this.h, this.lamp, this.troopers); this.ui.update(dt); this.lights(dt); this.flash = Math.max(0, this.flash - dt * 9); if (story.flash) { this.flash = story.flash; story.flash = 0; }
    if (S) { const m = this.camera.matrixWorld.elements, z = hero.pos.z; S.update(dt, { L: { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z, rx: m[0], rz: m[2] }, open: z < 0 ? story.open : 1, hall: smooth(-1.2, 1.8, z), rage: story.rage, speed: sp, wrestle: story.wrestle, crane: stage.cage.moving ? 1 : 0, drone: story.drone, effort: hero.b.effort }); }
  }
  lights(dt) {
    const { hero, mate, cam } = this, b = hero.b.b, U = lampU, L = this.lamp, z = hero.pos.z; L.on = damp(L.on, hero.light ? 1 : 0, 22, dt); cam.forward(_a); if (hero.locked && this.story.clinch) _a.set(Math.sin(hero.b.yaw), -0.1, Math.cos(hero.b.yaw)); L.d.lerp(_a, 1 - Math.exp(-dt * 11)).normalize(); L.p.set(0.09, 0.105, 0.215).applyMatrix4(b.chest.matrixWorld);
    _b.set(0, 0, 1).transformDirection(b.chest.matrixWorld); const f = _b.dot(L.d); _c.copy(L.d); if (f < 0.35) _c.addScaledVector(_b, 0.35 - f).normalize();
    this.lFlash.position.copy(L.p); this.lFlash.target.position.copy(L.p).addScaledVector(_c, 5); this.lFlash.target.updateMatrixWorld(); { let near = 9; for (const o of [mate, this.undead, ...this.troopers]) { if (!o.b.group.visible) continue; _d.copy(o.b.pos).setY(1.25).sub(L.p); const r = _d.length(); if (_d.dot(_c) > r * 0.86) near = Math.min(near, r); } this.iris = damp(this.iris ?? 1, 0.05 + 0.95 * smooth(0.3, 5, near) ** 1.2, 7, dt); }
    this.lFlash.intensity = 85 * L.on * this.iris; hero.b.mesh.material.userData.u.uEmit.value.setRGB(9 * L.on, 8 * L.on, 6.2 * L.on); U.uSpotP.value[4].set(L.p.x, L.p.y, L.p.z, 40); U.uSpotD.value[4].set(_c.x, _c.y, _c.z, Math.cos(0.40)); U.uSpotC.value[4].set(5.5 * L.on, 5.1 * L.on, 4.4 * L.on);
    const mc = mate.b.b.chest.matrixWorld; this.lMate.position.set(0.09, 0.105, 0.215).applyMatrix4(mc); _b.set(Math.sin(mate.b.look.yaw) * 0.4, -0.16 - mate.b.look.pitch * 0.4, 1).transformDirection(mc); this.lMate.target.position.copy(this.lMate.position).addScaledVector(_b, 4); this.lMate.target.updateMatrixWorld(); this.lMate.intensity = z > 55 ? 30 * smooth(55, 62, z) : 7;
    // nearest fixture casts the shadow
    const al = U.uAlarm.value; let k = 0; if (z < 0.2) { const i = Math.floor(z / 5), lz = i * 5 + 2.5; this.lKey.position.set(0, 2.86, Math.min(-2.5, lz)); this.lKey.color.setRGB(0.88, 1, 0.94); k = smooth(2.5, 1.7, Math.abs(z - this.lKey.position.z)) * 9; } else { const i = Math.max(0, Math.min(10, Math.round((z - 4.5) / 9))), lz = i * 9 + 4.5; this.lKey.position.set(i % 2 ? 1.17 : -1.17, 2.46, lz); this.lKey.color.setRGB(1, al > 0.5 ? 0.04 : 0.52, al > 0.5 ? 0.02 : 0.18); const dead = lz > U.uDark.value.x && lz < U.uDark.value.y; k = smooth(4.5, 3.2, Math.abs(z - lz)) * (dead ? al * 14 : 15); if (al > 0.5) k *= 0.35 + 0.65 * Math.max(0, Math.sin(this.time * 5.5 - lz * 0.12)); } this.lKey.target.position.set(this.lKey.position.x * 0.2, 0, this.lKey.position.z); this.lKey.target.updateMatrixWorld(); this.lKey.intensity = k;
    this.lMuzzle.intensity = this.flash * 260;
    if (this.story.fill > 0.01) { const S = this.story, m = this.camera.matrixWorld.elements, p = S.fillAt; this.lKey.position.set(p.x + m[0] * -0.75 + m[8] * 0.75, p.y + 0.95, p.z + m[2] * -0.75 + m[10] * 0.75); this.lKey.target.position.copy(p); this.lKey.target.updateMatrixWorld(); this.lKey.color.setRGB(1, 0.86, 0.68); this.lKey.intensity = 3.4 * S.fill; }
    if (this.weapons) this.troopers.forEach((t, i) => { const s = [1, 3][i]; if (!t.b.group.visible) return; U.uSpotP.value[s].set(t.muzzle.x, t.muzzle.y, t.muzzle.z, 34); U.uSpotD.value[s].set(t.dir.x, t.dir.y, t.dir.z, Math.cos(0.15)); U.uSpotC.value[s].set(8, 8.4, 8.8); }); this.stage.beam = this.weapons ? 0 : 1;
  }
  draw() {
    const { story, hero, undead } = this, z = this.camera.position.z, inside = smooth(1.5, -1.5, z); this.r.info.reset(); const act = story?.clinch, near = act ? this.camera.position.distanceTo(undead.b.boneWorld('head', _a)) : story?.stage;
    const lens = act ? { focus: near, ap: 7 } : this.cam?.stage > 0.3 && story.shot && !story.shot.wide ? { focus: this.camera.position.distanceTo(story.shot.look), ap: 8 * this.cam.stage } : story?.mode === 'talk' ? { focus: this.camera.position.distanceTo(this.mate.b.boneWorld('head', _a)), ap: 3.5 } : null;
    this.post.render(this.scene, this.camera, { ...frameLights(this.camera, lampU), time: lampU.uTime.value, exposure: (1.32 - inside * 0.30) * (1 + this.flash * 0.35), haze: 0.17 - inside * 0.02, hero: _b.copy(hero.pos), blur: 0.42 * this.opt.shake, lens, fade: story?.black ?? 0, hurt: story?.hurt ?? 0, vig: 0.44 + (story?.hurt ?? 0) * 0.3, sat: 0.98 });
  }
  finish() { this.state = 'end'; document.body.classList.remove('playing'); this.input.on = false; this.input.unlock(); $('ttl').textContent = '収容率97%'; $('lead').textContent = 'プロローグ　終わり'; $('go').textContent = 'もう一度'; $('go').disabled = false; $('menu').classList.remove('off'); }
}
const _a = V(), _b = V(), _c = V(), _d = V();

async function boot() {
  const qs = new URLSearchParams(location.search), canvas = $('view');
  if (__DEV__) { for (const n of ['preview', 'gait', 'scene', 'mine', 'drift']) if (qs.has(n)) { document.querySelector('#menu').hidden = true; const m = await (n === 'preview' ? import('./dev/preview.js') : n === 'gait' ? import('./dev/gait.js') : n === 'drift' ? import('./dev/drift.js') : n === 'mine' ? import('./dev/mine.js') : import('./dev/scene.js')); return m[n](canvas, qs); } }
  const g = new Game(canvas), go = $('go'), O = { oq: 'auto', os: '1', ok: matchMedia('(prefers-reduced-motion: reduce)').matches ? '0.3' : '1', oi: '', oh: '' };
  const read = () => { g.opt.sens = +$('os').value; g.opt.shake = +$('ok').value; g.opt.invert = $('oi').checked; g.opt.hold = $('oh').checked; for (const k in O) store.set(k, $(k).type === 'checkbox' ? ($(k).checked ? '1' : '') : $(k).value); };
  for (const k in O) { const v = store.get(k) ?? O[k]; if ($(k).type === 'checkbox') $(k).checked = !!v; else $(k).value = v; $(k).addEventListener('input', read); } read(); g.input.bindTouch($('hud')); if (matchMedia('(pointer: coarse)').matches) { document.body.classList.add('touch'); g.input.device = 'touch'; }
  const tick = async (m, f) => { go.textContent = `${m}　${Math.round(f * 100)}%`; await new Promise((r) => setTimeout(r, 0)); };
  await g.init(qs.get('q') || $('oq').value, tick); go.textContent = 'はじめる'; go.disabled = false; $('oq').addEventListener('change', () => { const n = g.pickQuality($('oq').value); g.auto = $('oq').value === 'auto'; const c = QUALITY[n]; Object.assign(g.q, { ...c, crowdGap: g.q.crowdGap }); g.qn = n; g.scale = 1; g.post.setQuality(g.q); g.resize(); });
  addEventListener('resize', () => g.resize());
  if (__DEV__) { window.G = g; window.NONE = NONE; window.Sfx = Sfx; if (qs.has('auto')) { $('menu').hidden = true; g.state = 'play'; window.__ready = true; return; } }
  let last = performance.now(), slowN = 0, fastN = 0, busy = false;
  const pause = () => { if (g.state !== 'play') return; g.state = 'pause'; document.body.classList.remove('playing'); g.input.on = false; g.input.unlock(); g.sfx?.pause(); $('lead').textContent = '一時停止中'; go.textContent = '再開'; $('menu').classList.remove('off'); };
  g.input.onUnlock = pause; $('tpause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('keydown', (e) => { if (e.code === 'Escape') pause(); });
  const hold = (v) => () => { g.input.touchHold = v; }; $('tact').addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('tact').addEventListener(n, hold(false));
  go.onclick = async () => { if (busy) return; busy = true; try { if (!g.sfx) { try { g.sfx = new Sfx(); await g.sfx.resume(); go.disabled = true; await g.sfx.build(async () => { go.textContent = '音を用意しています'; await new Promise((r) => setTimeout(r, 0)); }); g.sfx.start(); } catch (e) { console.warn(e); g.sfx = null; } go.disabled = false; } else await g.sfx.resume(); } finally { busy = false; } if (g.state === 'end') g.story.reset('start'); else if (g.state === 'title') g.story.reset('start'); $('menu').classList.add('off'); $('view').focus?.(); g.state = 'play'; document.body.classList.add('playing'); g.input.on = true; if (g.input.device !== 'touch') g.input.lock(); last = performance.now(); };
  let tt = 0; const loop = (now) => {
    requestAnimationFrame(loop); const ms = now - last; last = now; const dt = Math.max(0.001, Math.min(0.1, ms / 1000));
    if (g.state === 'play') { const inp = g.input.read(dt); if (inp.pause) pause(); const n = Math.max(1, Math.ceil(dt / 0.024)); for (let i = 0; i < n; i++) g.step(dt / n, i ? { ...inp, yaw: 0, pitch: 0, act: false, light: false, crouch: false, swap: false } : inp); } else if (g.state === 'title') { tt += dt; lampU.uTime.value += dt; g.story.black = 0; const c = g.camera; c.position.set(-0.62 + Math.sin(tt * 0.12) * 0.05, 1.45 + Math.sin(tt * 0.17) * 0.03, -7.4 + Math.sin(tt * 0.07) * 0.4); c.lookAt(0.9, 1.35, 0); if (c.fov !== 40) { c.fov = 40; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); g.lKey.position.set(0, 2.86, -2.5); g.lKey.target.position.set(0, 0, -2.5); g.lKey.target.updateMatrixWorld(); g.lKey.intensity = 9; } else if (g.state !== 'end' && g.state !== 'pause') return; if (g.state === 'pause') return; g.draw();
    // keep the frame rate by trading resolution
    if (g.auto && g.state === 'play') { if (ms > 24) { slowN++; fastN = 0; } else if (ms < 17.5) { fastN++; slowN = Math.max(0, slowN - 1); } if (slowN > 40 && g.scale > 0.5) { g.scale = Math.max(0.5, g.scale * 0.86); slowN = 0; g.resize(); } if (fastN > 900 && g.scale < 1) { g.scale = Math.min(1, g.scale * 1.08); fastN = 0; g.resize(); } }
  };
  requestAnimationFrame(loop); window.__ready = true;
}
boot().catch((e) => { console.error(e.stack || e); window.__failed = true; const b = $('go'); if (b) b.textContent = '起動できませんでした'; const l = $('lead'); if (l) l.textContent = 'WebGL2に対応したブラウザで開いてください（' + (e.message || e) + '）'; });
