// Measures how a body moves, without a picture: node tools/game/motion.mjs
// A walker is steered through starts, stops, turns and runs; every frame is checked for feet that slide or sink,
// joints that snap, and a head that shakes. Prints the worst moments of each script.
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const r = await build({ stdin: { contents: `export { Body, HUMAN_STYLE, DEAD_STYLE } from './src/game/actor/body.js'; export { drive } from './src/game/play/hero.js'; export * as THREE from 'three';`, resolveDir: root }, bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.bin': 'binary' }, logLevel: 'error' });
const { Body, HUMAN_STYLE, drive, THREE } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
const V = () => new THREE.Vector3(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(12), 4));
const SCRIPTS = {
  walk: (t) => [0, 1.5, 0], stroll: () => [0, 0.8, 0], run: () => [0, 3.3, 0], start_stop: (t) => t % 3 < 1.6 ? [0, 1.5, 0] : [0, 0, 0], tap: (t) => t % 1.4 < 0.35 ? [0, 1.5, 0] : [0, 0, 0],
  reverse: (t) => t % 4 < 2 ? [0, 1.5, 0] : [0, -1.5, Math.PI], circle: (t) => [Math.sin(t * 0.9) * 1.5, Math.cos(t * 0.9) * 1.5, t * 0.9], spin: (t) => [0, 0, Math.floor(t / 1.6) * 1.9], run_stop: (t) => t % 4 < 2.2 ? [0, 3.3, 0] : [0, 0, 0], strafe: (t) => [1.1, 0, 0], back: () => [0, -0.9, 0],
};
const TR = process.argv[3]?.split(',').map(Number);   // node motion.mjs NAME from,to : every frame in between
const only = process.argv[2], DT = 1 / 60; let bad = 0;
for (const [n, f] of Object.entries(SCRIPTS)) {
  if (only && only !== n) continue; const b = new Body(geo, new THREE.MeshBasicMaterial(), { ...HUMAN_STYLE, skull: 1.05 }, 3); b.place(0, 0, 0, 0);
  const W = { slide: [0, 0], sink: [0, 0], knee: [0, 0], elbow: [0, 0], head: [0, 0], hip: [0, 0], stretch: [0, 0], foot: [0, 0] }, put = (k, v, t) => { if (v > W[k][0]) W[k] = [v, t]; }; let sl = 0; const P = {}, Q = {}, ang = {}, rate = {};
  for (let i = 0; i < 60 * 12; i++) {
    const t = i * DT, [x, z, y] = f(t); drive(b, x, z, Math.hypot(x, z) > 0.05 || n === 'spin' ? y : null, DT); b.pos.x += b.vel.x * DT; b.pos.z += b.vel.z * DT; b.update(DT); if (t < 0.5) { for (const s of 'LR') for (const j of ['toe', 'foot']) P[j + s] = b.boneWorld(j + s, V()); continue; }
    if (TR && t >= TR[0] && t <= TR[1]) { const h = b.boneWorld('hips', V()), F = (q) => `${q.air ? 'air' : 'on '}${q.solo ? 's' : q.late ? 'l' : ' '} z${q.g.z.toFixed(3)} h${q.h.toFixed(3)} p${q.pitch.toFixed(0)} u${(q.u || 0).toFixed(2)}`; console.log(t.toFixed(3), `v${b.vel.z.toFixed(2)} pos${b.pos.z.toFixed(3)} hip ${h.x.toFixed(4)} ${h.y.toFixed(4)} ${(h.z - b.pos.z).toFixed(4)} ph${b.phase.toFixed(2)} A${b.amp.toFixed(2)} L ${F(b.feet.L)} R ${F(b.feet.R)}`); }
    for (const s of 'LR') {
      const ft = b.feet[s], toe = b.boneWorld('toe' + s, V()), ank = b.boneWorld('foot' + s, V()); const on = !ft.air && !(ft.st > 0.7); if (on && ft.age > 0.05 && P['toe' + s]) { const d = Math.hypot(toe.x - P['toe' + s].x, toe.z - P['toe' + s].z) / DT; put('slide', d * 100, t); sl += d * DT; } put('sink', Math.max(0, 0.012 - toe.y) * 1000, t); if (on) put('stretch', ank.distanceTo(ft.ankle) * 1000, t); if (P['foot' + s]) { const v = ank.clone().sub(P['foot' + s]).divideScalar(DT); if (Q['foot' + s]) put('foot', v.clone().sub(Q['foot' + s]).length() / DT, t); Q['foot' + s] = v; } P['toe' + s] = toe; P['foot' + s] = ank;
      for (const [k, j] of [['knee', 'shin'], ['elbow', 'farm']]) { const a = 2 * Math.acos(Math.min(1, Math.abs(b.b[j + s].quaternion.w))) * 57.3, w = ang[j + s] === undefined ? 0 : (a - ang[j + s]) / DT; if (rate[j + s] !== undefined) put(k, Math.abs(w - rate[j + s]) / DT, t); rate[j + s] = w; ang[j + s] = a; }
    }
    for (const [k, j] of [['head', 'head'], ['hip', 'hips']]) { const p = b.boneWorld(j, V()); if (P[j]) { const v = p.clone().sub(P[j]).divideScalar(DT); if (Q[j]) put(k, v.clone().sub(Q[j]).length() / DT, t); Q[j] = v; } P[j] = p; }
  }
  const lim = { slide: 12, sink: 6, stretch: 6, knee: 26000, elbow: 20000, head: 30, hip: 30, foot: 260 }, unit = { slide: 'cm/s', sink: 'mm', stretch: 'mm', knee: '°/s²', elbow: '°/s²', head: 'm/s²', hip: 'm/s²', foot: 'm/s²' };
  console.log(n.padEnd(11), Object.entries(W).map(([k, [v, t]]) => { const o = v > lim[k]; if (o) bad++; return `${o ? '!' : ' '}${k} ${v.toFixed(v < 100 ? 1 : 0)}${unit[k]}@${t.toFixed(1)}`; }).join('  '));
}
console.log(bad ? `${bad} over the limit` : 'all within limits');
