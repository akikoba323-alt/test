// Eye-level stills of the drift through the real frame pipeline.
import * as THREE from 'three';
import { noiseVolume } from '../render/noise.js';
import { buildLevel, LAMPS, cx } from '../mine/drift.js';
import { buildUpper, buildCage, LAMPS_UP } from '../mine/upper.js';
import { openMaterial } from '../world/mats.js';
import { yawAt } from '../mine/line.js';
import { KeyLights } from '../render/keylights.js';
import { Horde, bakeClips } from '../world/horde.js';
import { CAGE_CLIPS, TROOP_CLIPS, rifleForHorde, withRifle } from '../actor/moves.js';
import { loadGeometry } from '../assets.js';
import { makeRig, BONE_INDEX } from '../sculpt/rig.js';
import { TABLES } from '../render/skin.js';
import { Post } from '../render/post.js';
import { frameLights, QUALITY } from '../render/frame.js';
import { lampU } from '../render/lamps.js';
import { buildSurfaces } from '../render/surf.js';
import { loadLight } from '../render/gi.js';
import { loadScans } from '../render/scanload.js';
export async function drift(canvas, q) {
  const W = +(q.get('w') || 960), H = +(q.get('h') || 540), r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; buildSurfaces(r, 1024); await loadLight(); await loadScans(1024);
  const Q = QUALITY.high, sc = new THREE.Scene(), nv = noiseVolume(), lv = buildLevel(nv), up = buildUpper(lv.mat, nv, lv), cage = buildCage(lv.mat, openMaterial(nv, 'mesh')); sc.add(lv.root, up.root, up.deep, cage.root); lv.posts.push(...up.posts); { const z = +(q.get('cage') || -58.45), y = +(q.get('cagey') || 0); cage.root.position.set(cx(z), y, z); cage.root.rotation.y = yawAt(z); } window.__up = up; if (q.get('line')) { lv.posts.length = 0; lv.dead.length = 0; for (let i = 0; i < 7; i++) lv.dead.push([cx(17.6) + 0.95 - i * 0.56, 0, 17.6 + (i % 2) * 0.35, Math.PI, [5, 6, 5, 3, 6, 5, 6][i], 3.1 + i * 5.7 + +q.get('line')]); } const [z0, z1, z2, s0, s1] = await Promise.all(['zombie', 'zombie1', 'zombie1', 'soldier', 'soldier1'].map(loadGeometry)), rf = rifleForHorde(makeRig(), BONE_INDEX.handR);
  const D = new Horde(lv.dead.length, bakeClips(CAGE_CLIPS), TABLES.zombie, [{ geo: z0, max: 8, dist: 4.5, frag: true }, { geo: z1, max: 90, dist: 14, frag: true }, { geo: z2, max: 400, dist: 1e9, frag: false }], { pack: 0, vary: 1, react: [2, 1, 0, 7, 2] }); lv.dead.forEach(([x, y, z, yaw, c, sd], i) => D.set(i, x, y, z, yaw, c, (sd * 0.37) % 1, 0.94 + (sd % 1) * 0.12, sd)); const T = new Horde(lv.posts.length, bakeClips(TROOP_CLIPS), TABLES.soldier, [{ geo: withRifle(s0, rf), max: 3, dist: 6.5, frag: true }, { geo: withRifle(s1, rf), max: 30, dist: 1e9, frag: true }], { pack: 0, vary: 0, army: 1 }); lv.posts.forEach(([x, y, z, yaw, c], i) => T.set(i, x, y, z, yaw, c, i * 0.31 % 1, 1.02, i * 17.3)); sc.add(D.group, T.group);
  const K = new KeyLights(r, [...LAMPS, ...LAMPS_UP], 1536), all = new THREE.Group(); sc.add(all); all.add(lv.root, up.root, up.deep, cage.root); K.cast(all, lv.mat, [D, T]); const post = new Post(r, Q); post.size(W, H); const cam = new THREE.PerspectiveCamera(50, W / H, 0.08, 200); lampU.uDeckI.value = 0;
  window.__view = (a, b, c, d, e, f, fov = 50, exp = 1.25, haze = 0.10) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(a, b, c); cam.lookAt(d, e, f); cam.updateMatrixWorld(); lv.root.visible = c > 0.2; up.root.visible = up.deep.visible = c <= 0.2; lampU.uTime.value += 1.7; D.cull(cam, true); T.cull(cam, true); r.info.reset(); K.update(cam, true); post.render(sc, cam, { ...frameLights(cam, lampU), time: lampU.uTime.value, exposure: exp, hero: new THREE.Vector3(0, -99, 0), blur: 0, cut: true, haze }); return canvas.toDataURL('image/png'); };
  window.__info = () => JSON.stringify(r.info.render); window.__ready = true;
}
