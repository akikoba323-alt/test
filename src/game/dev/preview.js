// Model turntable used while sculpting: ?m=worker&a=angle&zoom=...
import * as THREE from 'three';
import { makeRig } from '../sculpt/rig.js';
import { loadGeometry } from '../assets.js';
import { skinMaterial, TABLES } from '../render/skin.js';
import { noiseVolume } from '../render/noise.js';
import { lampU } from '../render/lamps.js';
import { loadScans } from '../render/scanload.js';
import { loadCloth } from '../render/fold.js';
import { addHair } from '../render/hair.js';
import { bite } from '../render/bite.js';
import { ACT, setFace } from '../render/facerig.js';
import { MOOD } from '../actor/faceact.js';

export async function preview(canvas, q) {
  const W = +(q.get('w') || 900), H = +(q.get('h') || 900);
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  r.shadowMap.enabled = true;
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x23262a);
  const noise = noiseVolume(); await loadScans(1024); await loadCloth();
  lampU.uNear.value = 0; lampU.uFill.value = 0; lampU.uFloodI.value = 0; lampU.uDeckI.value = 0; lampU.uRoadI.value = 0;
  const key = new THREE.DirectionalLight(0xfff0dd, 3.2); key.position.set(2, 3.4, 2.6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 2.2, bottom: -0.5 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.006;
  const rim = new THREE.DirectionalLight(0x9fc6ff, 2.4); rim.position.set(-2.4, 2.2, -2.5);
  sc.add(key, rim, new THREE.HemisphereLight(0xaab4c0, 0x40382e, 0.9));
  const group = new THREE.Group(); sc.add(group);
  window.__shot = async (name, ang, cx, cy, zoom) => {
    group.clear();
    const rig = makeRig(), g = await loadGeometry(name), base = TABLES[name] ? name : name.replace(/\d$/, '');
    const mesh = new THREE.SkinnedMesh(g, q.has("flat") ? new THREE.MeshNormalMaterial({ side: q.get("flat") === "2" ? THREE.BackSide : THREE.FrontSide }) : skinMaterial(TABLES[base], noise, { live: !!TABLES[base].who, blood: base === 'zombie' ? 1 : 0, dead: base === 'zombie' ? +(q.get('seed') || 3.7) : 0, emit: TABLES[base].who ? [4, 3.7, 3] : [0, 0, 0] }));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    group.add(rig.bones[0], mesh); group.position.z = 5; group.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(rig.bones)); if (TABLES[base].who && !q.has('bald')) addHair(mesh, base, TABLES[base].who); if (q.has('cut') && mesh.material.userData.u?.uCut) { mesh.material.userData.u.uCut.value.set(...q.get('cut').split(':').map(Number)); bite(mesh); } const jb = rig.bones.find((b) => b.name === 'jaw'); if (TABLES[base].who?.mouth && jb) { jb.rotation.x = (q.has('talk') ? 5 : -2.35) * Math.PI / 180; jb.updateMatrixWorld(true); }
    if (q.has('act')) { const a = new Float32Array(20); for (const s of q.get('act').split(',')) { const [n, v] = s.split(':'); if (n === 'jaw') jb.rotation.x = +v * 16 * Math.PI / 180 - 2.35 * Math.PI / 180; else if (MOOD[n]) { for (const m in MOOD[n]) a[ACT.indexOf(m)] += MOOD[n][m] * +(v || 1); } else a[ACT.indexOf(n)] += +(v ?? 1); } jb.updateMatrixWorld(true); if (mesh.material.userData.u?.uFace) setFace(mesh.material.userData.u, a); }
    const d = Math.max(4.6 / zoom, 1.7), cam = new THREE.PerspectiveCamera(Math.atan(Math.tan(12 * Math.PI / 180) * (4.6 / zoom) / d) * 360 / Math.PI, W / H, 0.05, 50), a = ang * Math.PI / 180;
    cam.position.set(Math.sin(a) * d + cx, cy + 0.12 * d, 5 + Math.cos(a) * d); cam.lookAt(cx, cy, 5);
    key.position.set(Math.sin(a + 0.7) * 4, 3.6, 5 + Math.cos(a + 0.7) * 4); key.target.position.set(0, 0.9, 5); sc.add(key.target);
    rim.position.set(Math.sin(a + 3.6) * 4, 3, 5 + Math.cos(a + 3.6) * 4); rim.target.position.set(0, 1, 5); sc.add(rim.target);
    const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d'), N = +(q.get('n') || 6); for (let i = 0; i < N; i++) { lampU.uFr.value = (i * 0.61803399) % 1; cam.setViewOffset(W, H, ((i * 0.7549) % 1) - 0.5, ((i * 0.5698) % 1) - 0.5, W, H); r.render(sc, cam); { const gl = r.getContext(); gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true); r.state.reset(); } x.globalAlpha = 1 / (i + 1); x.drawImage(canvas, 0, 0); }
    return o.toDataURL('image/png');
  };
  window.__ready = true;
}
