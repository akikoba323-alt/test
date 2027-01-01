// Motion strips: a body driven through a speed script, rendered side-on, plus foot-slip numbers.
import * as THREE from 'three';
import { Body, HUMAN_STYLE, DEAD_STYLE } from '../actor/body.js';
import { drive } from '../play/hero.js';
import { loadGeometry } from '../assets.js';
import { skinMaterial, TABLES } from '../render/skin.js';
import { noiseVolume } from '../render/noise.js';
import { lampU } from '../render/lamps.js';
import { loadScans } from '../render/scanload.js';
import { loadCloth } from '../render/fold.js';

export async function gait(canvas) {
  const W = 300, H = 420;
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2b2f33);
  lampU.uFill.value = lampU.uFloodI.value = lampU.uDeckI.value = lampU.uRoadI.value = 0;
  const key = new THREE.DirectionalLight(0xfff0dd, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1 }); key.shadow.normalBias = 0.01;
  sc.add(key, key.target, new THREE.HemisphereLight(0xaab4c0, 0x40382e, 1.1));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 200), new THREE.MeshStandardMaterial({ color: 0x55585a })); fl.rotation.x = -Math.PI / 2; fl.position.z = 50; fl.receiveShadow = true;
  const grid = new THREE.GridHelper(200, 400, 0x222222, 0x3a3d40); grid.position.set(0, 0.002, 50); sc.add(fl, grid);
  const noise = noiseVolume(24); await loadScans(512); await loadCloth(); lampU.uNear.value = 0;
  const geo = {};
  window.__strip = async (who, script, times, view) => {
    geo[who] ||= await loadGeometry(who);
    const b = new Body(geo[who], skinMaterial(TABLES[who], noise, { live: !!TABLES[who].who, blood: who === 'zombie' ? 1 : 0 }), who === 'zombie' ? DEAD_STYLE : { ...HUMAN_STYLE, skull: 1.05 });
    sc.add(b.group); b.place(0, 0, 5, 0);
    const f = new Function('t', 'b', 'drive', 'dt', script), out = [];   // the script may set b.vel itself or steer with drive()
    let t = 0, slip = 0, ti = 0, kneeMin = 9; const last = { L: null, R: null };
    const cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 100);
    while (ti < times.length) {
      const dt = 1 / 60; t += dt; f(t, b, drive, dt); b.pos.addScaledVector(b.vel, dt); b.update(dt);
      for (const s of ['L', 'R']) { const ft = b.feet[s]; if (!ft.air) { if (last[s]) slip = Math.max(slip, Math.hypot(ft.g.x - last[s].x, ft.g.z - last[s].z)); last[s] = ft.g.clone(); } else last[s] = null;
        const an = b.boneWorld('foot' + s, new THREE.Vector3()); kneeMin = Math.min(kneeMin, 1 - an.distanceTo(ft.ankle)); }
      if (t >= times[ti] - 1e-6) {
        const a = (view ?? 90) * Math.PI / 180, d = 5.6;
        cam.position.set(b.pos.x + Math.sin(a) * d, 1.15, b.pos.z + Math.cos(a) * d); cam.lookAt(b.pos.x, 0.92, b.pos.z);
        key.position.set(b.pos.x + 3, 5, b.pos.z + 2); key.target.position.copy(b.pos);
        r.render(sc, cam); out.push(canvas.toDataURL('image/png')); ti++;
      }
    }
    sc.remove(b.group);
    return { out, slip, ankleErr: 1 - kneeMin };
  };
  window.__ready = true;
}
