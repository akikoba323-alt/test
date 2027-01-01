// Set photography for the salt mine through the real frame pipeline.
import * as THREE from 'three';
import { noiseVolume } from '../render/noise.js';
import { buildLevel } from '../mine/level.js';
import { Post } from '../render/post.js';
import { frameLights, QUALITY } from '../render/frame.js';
import { lampU } from '../render/lamps.js';
import { buildSurfaces } from '../render/surf.js';
import { loadLight } from '../render/gi.js';
export async function mine(canvas, q) {
  const W = +(q.get('w') || 960), H = +(q.get('h') || 540), r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
  const Q = QUALITY.high; buildSurfaces(r, 1024); await loadLight(); const sc = new THREE.Scene(); sc.add(buildLevel(noiseVolume()).root); const post = new Post(r, Q); post.size(W, H); const cam = new THREE.PerspectiveCamera(50, W / H, 0.08, 320); lampU.uDeckI.value = 0;
  window.__view = (a, b, c, d, e, f, fov = 50, exp = 1.1, haze = 0.12) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(a, b, c); cam.lookAt(d, e, f); cam.updateMatrixWorld(); r.info.reset(); post.render(sc, cam, { ...frameLights(cam, lampU), time: 1, exposure: exp, hero: new THREE.Vector3(0, -99, 0), blur: 0, cut: true, haze }); return canvas.toDataURL('image/png'); };
  window.__info = () => JSON.stringify(r.info.render); window.__ready = true;
}
