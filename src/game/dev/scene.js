// Set photography through the real frame pipeline: window.__view(px,py,pz, tx,ty,tz, fov, door, craneTime)
import * as THREE from 'three';
import { noiseVolume } from '../render/noise.js';
import { Stage } from '../world/stage.js';
import { Post } from '../render/post.js';
import { frameLights, QUALITY } from '../render/frame.js';
import { lampU } from '../render/lamps.js';
import { buildSurfaces } from '../render/surf.js';
import { loadLight } from '../render/gi.js';
import { Battle } from '../play/battle.js';
export async function scene(canvas, q) {
  const W = +(q.get('w') || 960), H = +(q.get('h') || 540), r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
  const Q = QUALITY[q.get('q') || 'high']; buildSurfaces(r, 1024); await loadLight(); const sc = new THREE.Scene(), st = new Stage(); await st.init(sc, noiseVolume(), Q, async () => {});
  const post = new Post(r, Q); post.size(W, H); const cam = new THREE.PerspectiveCamera(50, W / H, 0.08, 320);
  window.__st = st; const bt = new Battle(sc, st, { blood() {} });
  window.__view = (a, b, c, d, e, f, fov = 50, open = 1, ct = -1, haze = 0.17, war = 0) => { bt.want = war; bt.flameT = war; bt.surgeT = war; if (war) lampU.uAlarm.value = 1;
    if (st.lv.door) st.lv.door.position.x = -3.3 * open; lampU.uDeckI.value = 0; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(a, b, c); cam.lookAt(d, e, f); cam.updateMatrixWorld();
    if (ct >= 0) { st.startCrane(); while (st.craneT < ct) st.update(1 / 30, cam); }
    for (let i = 0; i < (war ? 90 : 50); i++) { st.sounds.push({ x: a, z: c, r: 14, k: 1 }); st.update(1 / 30, cam); bt.update(1 / 30, cam, H); lampU.uTime.value += 1 / 30; }
    st.dead.cull(cam, true); st.troops.cull(cam, true); r.info.reset();
    post.render(sc, cam, { ...frameLights(cam, lampU), time: lampU.uTime.value, exposure: 1.25, hero: new THREE.Vector3(0, -99, 0), blur: 0, cut: true, haze });
    return canvas.toDataURL('image/png');
  };
  window.__info = () => JSON.stringify({ ...r.info.render, stored: st.nStored, lod: st.dead.lods.map((l) => l.c) });
  window.__ready = true;
}
