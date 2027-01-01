// 第7貯蔵槽. Axis +Z, walkway deck at y = 0, pit floor at y = -14, vault crown at y = +13.
//   z -27..-20 ready room, -20..0 corridor, 0 blast door, 0..98 suspended walkway, 98..107 platform
import * as THREE from 'three';
import { Geo, MAT } from './geo.js';
import { setMaterial, openMaterial, signMaterial } from './mats.js';
import { makeSigns, SignSet } from './signs.js';
import { PIT, lampU } from '../render/lamps.js';
import { buildRooms, roomWalk, roomSolid, roomView, CAR, SHIFT, M as RM, SEATS } from './rooms.js';
import { makeOfficeSigns, glowMaterial, GLOW } from './officesigns.js';
import { buildHall, LEN, carrier, turret, sentry, searchlight, posts } from './hall.js';
export { LEN };
import { noise3 } from '../../core/rng.js';

export const DECK = 1.05, END = 98, GAP = [70.2, 73.4];
const hsh = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
export const pile = (x, z) => 6.9 * Math.exp(-(((x - 3.6) / 4.2) ** 2 + ((z - 72) / 6.4) ** 2)) + 3.1 * Math.exp(-(((x + 11.5) / 4) ** 2 + ((z - 34) / 8) ** 2)) + 3.4 * Math.exp(-(((x - 12) / 3.6) ** 2 + ((z - 54) / 8) ** 2)) + 3.0 * Math.exp(-(((x + 12) / 4) ** 2 + ((z - 112) / 9) ** 2)); // bodies climbing on bodies

export function buildLevel(noise) {
  const root = new THREE.Group(), mat = setMaterial(noise), M = MAT, g = new Geo(24), gc = new Geo(24); // gc casts shadows
  const atlas = makeSigns(), signs = new SignSet(atlas);

  const off = makeOfficeSigns(), offS = new SignSet(off), glowS = new SignSet(off), S = (n, ...a) => { if (!off.R[n] || (n === 'draw' && a[2] > -60)) return signs.add(n, ...a); if (GLOW[n]) { const o = a[7] || {}; return glowS.add(n, ...a.slice(0, 7), { ...o, e: GLOW[n] }); } return offS.add(n, ...a); };
  buildHall({ root, mat, g, gc, S }); buildRooms({ g, gc, S });

  // ---- walkway: channels, cross beams, rails, toe boards, hangers
  const D = DECK;
  for (let z = 0; z < END; z += 6) for (const s of [-1, 1]) {
    gc.box(s * (D + 0.06), -0.13, z + 3, 0.09, 0.24, 6, M.yellow, { r: 0.01 });
    g.box(s * (D - 0.02), 0.055, z + 3, 0.012, 0.12, 6, M.yellow, { r: 0.002 });
  }
  for (let z = 0.75; z < END; z += 1.5) g.box(0, -0.1, z, D * 2, 0.1, 0.07, M.steelD, { r: 0.006 });
  const inGap = (z, s) => s > 0 && z > GAP[0] && z < GAP[1];
  for (const s of [-1, 1]) {
    for (let z = 0; z <= END; z += 1.5) if (!inGap(z, s)) gc.tube([s * (D + 0.03), -0.1, z], [s * (D + 0.03), 1.08, z], 0.021, M.yellow, 8);
    for (const y of [1.08, 0.56]) for (let z = 0; z < END; z += 6) {
      const a = z, b = Math.min(END, z + 6);
      if (s > 0 && a < GAP[1] && b > GAP[0]) { if (GAP[0] > a) gc.tube([s * (D + 0.03), y, a], [s * (D + 0.03), y, GAP[0]], 0.021, M.yellow, 8); if (b > GAP[1]) gc.tube([s * (D + 0.03), y, GAP[1]], [s * (D + 0.03), y, b], 0.021, M.yellow, 8); } else gc.tube([s * (D + 0.03), y, a], [s * (D + 0.03), y, b], 0.021, M.yellow, 8);
    }
    for (let z = 4.5; z < END; z += 9) g.tube([s * (D + 0.12), -0.1, z], [s * (D + 0.12), 17.0, z], 0.022, M.steelD, 6);
  }
  // torn rail ends, bent out over the pit
  gc.path([[D + 0.03, 1.08, GAP[0]], [D + 0.16, 1.04, GAP[0] + 0.25], [D + 0.42, 0.86, GAP[0] + 0.42], [D + 0.62, 0.5, GAP[0] + 0.5]], 0.021, M.yellow, 8);
  gc.path([[D + 0.03, 0.56, GAP[1]], [D + 0.2, 0.5, GAP[1] - 0.22], [D + 0.5, 0.3, GAP[1] - 0.3]], 0.021, M.yellow, 8);
  // sodium lamps on posts, every other one on the other side; conduit between them
  for (let i = 0; i * 9 + 4.5 < END; i++) {
    const z = i * 9 + 4.5, s = i % 2 ? 1 : -1, dead = z > 66 && z < 82;
    gc.tube([s * (D + 0.12), 1.0, z], [s * (D + 0.12), 2.72, z], 0.028, M.grey, 8);
    gc.box(s * (D + 0.12), 2.74, z, 0.2, 0.06, 0.2, M.grey, { r: 0.012 });
    g.tube([s * (D + 0.12), 2.70, z], [s * (D + 0.12), 2.52, z], 0.062, dead ? M.black : M.lampS, 10, { r2: 0.05 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.tube([s * (D + 0.12) + Math.cos(a) * 0.088, 2.71, z + Math.sin(a) * 0.088], [s * (D + 0.12) + Math.cos(a) * 0.066, 2.48, z + Math.sin(a) * 0.066], 0.005, M.steelD, 4, { caps: false }); }
    if (dead) g.path([[s * (D + 0.12), 2.5, z], [s * (D + 0.06), 2.2, z + 0.1], [s * (D - 0.05), 2.05, z + 0.05]], 0.008, M.black, 5);
  }
  for (const s of [-1, 1]) for (let z = 0; z < END - 1; z += 1.5) g.tube([s * (D + 0.075), 0.92 - 0.0, z], [s * (D + 0.075), 0.92, z + 1.5], 0.016, M.black, 6, { caps: false });
  for (let z = 0.4; z < END - 2; z += 3) g.path([[-D - 0.1, 0.72, z], [-D - 0.11, 0.66, z + 0.75], [-D - 0.11, 0.64, z + 1.5], [-D - 0.11, 0.66, z + 2.25], [-D - 0.1, 0.72, z + 3]], 0.02, M.duct, 6);
  // welded reinforcement: plates and struts added later, no two alike
  for (let i = 0; i < 26; i++) {
    const z = 12 + hsh(i) * 80, s = hsh(i + 50) > 0.5 ? 1 : -1; if (inGap(z, s) || inGap(z + 1, s)) continue;
    gc.box(s * (D + 0.052), 0.35 + hsh(i + 9) * 0.5, z, 0.008, 0.16 + hsh(i + 3) * 0.3, 0.3 + hsh(i + 7) * 0.6, i % 3 ? M.steelD : M.steel, { rot: [(hsh(i + 1) - 0.5) * 0.3, 0, 0], r: 0.002 });
    if (i % 2) gc.tube([s * (D + 0.06), 0.0, z], [s * (D + 0.06), 1.05, z + 0.9], 0.016, M.steel, 6);
  }

  // ---- corridor and ready room
  const wall = (x, z0, z1, h = 3.2) => { const s = Math.sign(x), cz = (z0 + z1) / 2, L = z1 - z0; g.box(x + s * 0.15, 0.62, cz, 0.3, 1.24, L, M.wallpaint, { r: 0.004 }); g.box(x + s * 0.155, 1.24 + (h - 1.24) / 2, cz, 0.3, h - 1.24, L, M.wallTop, { r: 0.004 }); g.box(x - s * 0.004, 1.245, cz, 0.012, 0.05, L, M.red, { r: 0.002 }); g.box(x - s * 0.02, 0.06, cz, 0.05, 0.12, L, M.concreteD, { r: 0.005 }); };
  wall(1.8, -20, -10); wall(1.8, -10, -0.55); wall(-1.8, -20, -10); wall(-1.8, -10, -0.55); wall(2.9, -27, -20); wall(-2.9, -27, -20);
  for (const s of [-1, 1]) g.box(s * 2.45, 1.6, -19.9, 1.3, 3.2, 0.25, M.wallTop, { r: 0.01 });
  for (const s of [-1, 1]) { g.box(s * 2.02, 1.6, -27.15, 2.1, 3.2, 0.3, M.wallTop); gc.box(s * 0.99, 1.12, -27.13, 0.08, 2.24, 0.42, M.grey, { r: 0.01 }); } g.box(0, 2.72, -27.15, 2.0, 0.96, 0.3, M.wallTop); gc.box(0, 2.26, -27.13, 2.06, 0.08, 0.42, M.grey, { r: 0.01 });
  g.box(0, -0.1, -13.5, 6.4, 0.2, 27.4, M.concreteD, { r: 0.004, bz: -10 }); g.box(0, 3.3, -13.5, 6.4, 0.2, 27.4, M.concrete, { r: 0.004, bz: -10 });
  for (const [x, y, r, m] of [[1.45, 3.0, 0.075, M.grey], [1.22, 3.03, 0.05, M.red], [1.62, 2.8, 0.035, M.steel], [-1.5, 2.98, 0.11, M.duct], [-1.2, 3.05, 0.03, M.steel]]) { for (let z = -19.6; z < -1; z += 4.7) g.tube([x, y, z], [x, y, Math.min(-0.6, z + 4.7)], r, m, 10, { caps: false }); for (let z = -19; z < -1; z += 2.35) g.tube([x, y, z], [x, y, z + 0.05], r * 1.22, M.steelD, 10); }
  for (let z = -22.5; z < 0; z += 5) { gc.box(0, 3.12, z, 0.16, 0.08, 1.3, M.grey, { r: 0.01 }); g.box(0, 3.06, z, 0.075, 0.05, 1.18, M.lampW, { r: 0.01 }); for (let k = 0; k < 5; k++) g.tube([-0.07, 3.08, z - 0.5 + k * 0.25], [0.07, 3.08, z - 0.5 + k * 0.25], 0.004, M.steelD, 4); }
  // lockers, bench, boots, notice boards, extinguisher, a mop bucket
  for (let k = 0; k < 8; k++) { const z = -26.4 + k * 0.62; gc.box(2.62, 0.98, z, 0.5, 1.9, 0.6, k === 5 ? M.blue : M.grey, { r: 0.008 }); g.box(2.365, 1.05, z - 0.2, 0.012, 0.12, 0.02, M.steel); for (let j = 0; j < 3; j++) g.box(2.366, 1.6 + j * 0.05, z, 0.006, 0.012, 0.3, M.black, { r: 0.001 }); }
  gc.box(1.35, 0.44, -24.3, 0.36, 0.05, 2.4, M.wallpaint, { r: 0.01 }); for (const z of [-25.2, -23.4]) for (const x of [1.22, 1.48]) gc.box(x, 0.21, z, 0.04, 0.42, 0.04, M.steelD);
  for (let k = 0; k < 4; k++) { gc.tube([-2.6, 0, -25.6 + k * 0.42], [-2.6, 0.3, -25.6 + k * 0.42], 0.065, M.black, 10, { r2: 0.075 }); gc.box(-2.52, 0.05, -25.6 + k * 0.42, 0.26, 0.09, 0.11, M.black, { r: 0.03 }); }
  g.box(-2.88, 1.7, -23.2, 0.03, 1.0, 1.7, M.white, { r: 0.005 });
  gc.tube([1.62, 0.18, -12.2], [1.62, 0.68, -12.2], 0.075, M.red, 12); gc.tube([1.62, 0.68, -12.2], [1.62, 0.78, -12.2], 0.025, M.black, 8);
  for (const [x, z, s, m, a] of [[-1.35, -14.6, 0.55, M.green, 0.1], [-1.32, -14.0, 0.42, M.canvas, -0.2], [-1.36, -14.55, 0.4, M.canvas, 0.35]]) gc.box(x, (m === M.canvas && s === 0.4 ? 0.55 : 0) + s / 2, z, s * 1.1, s, s, m, { rot: [0, a, 0], r: 0.02 });
  // door frame, hazard striping, warning beacon bodies
  for (const s of [-1, 1]) gc.box(s * 1.72, 1.4, -0.35, 0.3, 2.9, 0.8, M.steelD, { r: 0.02 }); gc.box(0, 2.86, -0.35, 3.7, 0.3, 0.8, M.steelD, { r: 0.02 }); g.box(0, 0.006, -0.3, 3.4, 0.03, 0.9, M.steel, { r: 0.004 });
  for (const s of [-1, 1]) { gc.box(s * 1.5, 2.6, -0.85, 0.16, 0.05, 0.16, M.black); }

  // ---- lettering
  S('board', -2.862, 1.72, -23.2, 1, 0, 0, 1.5); S('rule', -1.79, 1.85, -17.2, 1, 0, 0, 1.05); S('note', 1.79, 1.7, -16.4, -1, 0, 0, 0.42); S('draw', 2.362, 1.5, -23.3, -1, 0, 0, 0.26);
  S('quiet', 1.79, 1.95, -6.5, -1, 0, 0, 0.8); S('keep', -1.79, 1.9, -4.4, 1, 0, 0, 0.95); S('door', 0, 3.0, 0.07, 0, 0, 1, 2.2); S('exit', 0, 2.62, 106.2, 0, 0, -1, 0.9);
  for (const z of [9, 27, 45.2, 63, 90]) S('keep', -D - 0.09, 0.82, z, 1, 0, 0, 0.62); for (const z of [18, 36, 54, 85.5]) S('quiet', D + 0.09, 0.82, z, -1, 0, 0, 0.55);
  S('stripe', 0, 0.022, -1.25, 0, 1, 0, 3.4, { up: [0, 0, 1] }); S('stripe', 0, 0.03, 98.3, 0, 1, 0, 2.4, { up: [0, 0, 1] });
  const sm = new THREE.Mesh(signs.geometry(), signMaterial(atlas.tex)); sm.renderOrder = 2; root.add(sm); const om = new THREE.Mesh(offS.geometry(), signMaterial(off.tex)), gm = new THREE.Mesh(glowS.geometry(), glowMaterial(off.tex, lampU)); om.renderOrder = 2; gm.userData.noBake = true; om.userData.noBake = true; root.add(om, gm);

  root.add(g.build(mat), gc.build(mat, { cast: true }));

  // ---- see-through steel
  const grate = openMaterial(noise, 'grate'), mesh = openMaterial(noise, 'mesh');
  for (let z = 0; z < END; z += 12) {
    const L = Math.min(12, END - z), pg = new THREE.PlaneGeometry(D * 2, L); pg.rotateX(-Math.PI / 2);
    const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * D * 2, uv.getY(i) * L);
    const m = new THREE.Mesh(pg, grate); m.position.set(0, 0, z + L / 2); m.receiveShadow = true; m.renderOrder = 1; root.add(m);
  }
  const fence = (x, z0, z1, y0, y1, bulge = 0) => {
    const L = z1 - z0, h = y1 - y0, pg = new THREE.PlaneGeometry(L, h, Math.ceil(L * 2), 5), p = pg.attributes.position, uv = pg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), u = (a / L + 0.5), v = b / h + 0.5; uv.setXY(i, u * L, v * h); p.setZ(i, Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * bulge * (0.7 + 0.6 * noise3(a, b, z0))); }
    pg.computeVertexNormals(); const m = new THREE.Mesh(pg, mesh); m.rotation.y = Math.PI / 2; m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); m.renderOrder = 3; root.add(m); return m;
  };
  const fr = new Geo(24);
  // mesh screens bolted onto the rail after the first accident; several are pushed in from outside
  for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
    const z0 = 14 + i * 3, z1 = z0 + 2.94; if (z1 > END - 4) continue; if (s > 0 && z1 > GAP[0] - 0.1 && z0 < GAP[1] + 0.1) continue; if (z0 < 40 || hsh(i * 2 + (s > 0 ? 1 : 0)) < 0.35) continue;
    fence(s * (D + 0.085), z0, z1, 1.1, 2.15, (hsh(i * 7 + s) > 0.66 ? -s * 0.2 : -s * 0.03));
    for (const z of [z0, z1]) fr.tube([s * (D + 0.085), 1.0, z], [s * (D + 0.085), 2.18, z], 0.015, M.steel, 6);
    fr.tube([s * (D + 0.085), 2.17, z0], [s * (D + 0.085), 2.17, z1], 0.015, M.steel, 6);
  }
  root.add(fr.build(mat, { cast: true }));
  for (const z of [44, 88, 132]) { const pg = new THREE.PlaneGeometry(32, 2.0); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 32, uv.getY(i) * 2.0); const m = new THREE.Mesh(pg, mesh); m.position.set(0, PIT + 4.2, z); m.renderOrder = 1; root.add(m); }

  // ---- moving parts
  const dyn = (f, cast = true) => { const k = new Geo(1000); f(k); const o = k.build(mat, { cast, dynamic: true }); root.add(o); return o; };
  // crossing barrier: the walkway is closed while a load passes overhead
  const gate = dyn((k) => { for (let i = 0; i < 9; i++) k.box(-0.12 - i * 0.24, 0, 0, 0.24, 0.075, 0.035, i % 2 ? M.black : M.yellow, { r: 0.003, bz: 0 }); k.box(0.12, 0, 0, 0.34, 0.16, 0.10, M.steelD, { r: 0.01, bz: 0 }); k.box(-1.1, 0.075, 0, 0.07, 0.07, 0.06, M.lampR, { r: 0.012, bz: 0 }); }); gate.position.set(D + 0.02, 1.0, 41.8);
  { const k = new Geo(1000); k.box(D + 0.1, 0.62, 41.8, 0.16, 1.24, 0.16, M.yellow, { r: 0.012 }); k.box(D + 0.1, 1.34, 41.8, 0.2, 0.26, 0.2, M.black, { r: 0.02 }); k.box(-D - 0.08, 0.92, 41.8, 0.08, 0.2, 0.08, M.steelD, { r: 0.008 }); root.add(k.build(mat, { cast: true })); }
  const door = dyn((k) => {
    k.box(0, 1.36, -0.35, 3.3, 2.74, 0.26, M.grey, { r: 0.03 });
    for (const y of [0.45, 1.36, 2.27]) k.box(0, y, -0.52, 3.2, 0.16, 0.1, M.steelD, { r: 0.015 }); for (const x of [-1.2, 0, 1.2]) k.box(x, 1.36, -0.53, 0.14, 2.6, 0.1, M.steelD, { r: 0.015 });
    for (let i = 0; i < 14; i++) k.tube([-1.55 + i * 0.238, 2.6, -0.49], [-1.55 + i * 0.238, 2.6, -0.53], 0.022, M.steel, 6);
    k.box(-0.6, 1.36, -0.6, 0.5, 0.7, 0.1, M.yellow, { r: 0.02 }); k.tube([-0.6, 1.36, -0.62], [-0.6, 1.36, -0.72], 0.045, M.steel, 10);
  });
  const wheel = dyn((k) => {
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1) / 20 * 6.2832; k.tube([Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0], [Math.cos(b) * 0.23, Math.sin(b) * 0.23, 0], 0.0145, M.red, 8, { caps: false }); }
    for (let i = 0; i < 4; i++) { const a = i * 1.5708; k.tube([0, 0, 0], [Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0], 0.011, M.red, 6); }
    k.tube([0, 0, -0.03], [0, 0, 0.1], 0.03, M.steel, 10);
  }); wheel.position.set(-0.6, 1.36, -0.74);
  const beacons = [-1.5, 1.5].map((x) => { const o = dyn((k) => { k.tube([0, 0, 0], [0, -0.11, 0], 0.05, M.lampR, 12, { r2: 0.04 }); }, false); o.position.set(x, 2.575, -0.85); o.visible = false; return o; });
  const crane = { bridge: dyn((k) => { for (const z of [0, 1.6]) { k.box(0, 15.7, z, 39.6, 1.3, 0.55, M.yellow, { r: 0.03 }); for (let x = -18; x <= 18; x += 2) k.box(x, 15.7, z, 0.05, 1.2, 0.66, M.yellow, { r: 0.004 }); } for (let x = -18; x <= 18; x += 3) k.box(x, 16.2, 0.8, 0.12, 0.2, 1.6, M.steelD); for (const s of [-1, 1]) { k.box(s * 19.6, 15.35, 0.8, 0.8, 0.7, 4.2, M.steelD, { r: 0.04 }); k.box(s * 12, 14.9, 0.8, 2.2, 1.6, 1.7, M.grey, { r: 0.05 }); } }, false),
    trolley: dyn((k) => { k.box(0, 16.7, 0.8, 2.4, 0.8, 2.6, M.grey, { r: 0.05 }); k.tube([-0.9, 17.2, 0.8], [0.9, 17.2, 0.8], 0.42, M.steelD, 18); k.box(0, 16.1, 0.8, 0.5, 0.1, 0.5, M.lampF); }, false),
    cable: dyn((k) => { for (const [x, z] of [[-0.35, 0.3], [0.35, 0.3], [-0.35, 0.9], [0.35, 0.9]]) k.tube([x, 0, z], [x, 1, z], 0.018, M.steelD, 5); }, false),
    cage: dyn((k) => {
      for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) k.box(x, 0, z, 0.12, 2.5, 0.12, M.red, { r: 0.01 });
      for (const y of [-1.25, 1.25]) { for (const z of [-1.1, 1.1]) k.box(0, y, z, 3.1, 0.12, 0.12, M.red, { r: 0.01 }); for (const x of [-1.5, 1.5]) k.box(x, y, 0, 0.12, 0.12, 2.3, M.red, { r: 0.01 }); }
      for (let i = 1; i < 15; i++) for (const z of [-1.1, 1.1]) k.tube([-1.5 + i * 0.2, -1.2, z], [-1.5 + i * 0.2, 1.2, z], 0.014, M.steel, 5, { caps: false });
      for (let i = 1; i < 11; i++) for (const x of [-1.5, 1.5]) k.tube([x, -1.2, -1.1 + i * 0.2], [x, 1.2, -1.1 + i * 0.2], 0.014, M.steel, 5, { caps: false });
      for (const [x, z] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) k.tube([x, 1.25, z], [Math.sign(x) * 0.35, 2.4, z * 0.3], 0.018, M.steelD, 5);
      k.box(0, 2.45, 0, 1.0, 0.14, 0.9, M.yellow, { r: 0.02 }); k.box(0, 1.27, 0, 3, 0.04, 2.2, M.steelD);
    }),
    flapA: dyn((k) => k.box(0.75, 0, 0, 1.5, 0.05, 2.2, M.steelD, { r: 0.005 }), false), flapB: dyn((k) => k.box(-0.75, 0, 0, 1.5, 0.05, 2.2, M.steelD, { r: 0.005 }), false) };
  const trucks = [];
  const truckGeo = new Geo(1000); {
    const k = truckGeo; k.box(0, 1.0, -2.9, 2.3, 0.3, 8.6, M.steelD, { r: 0.03 }); k.box(0, 1.95, 0.6, 2.35, 1.5, 1.9, M.green, { r: 0.12 }); k.box(0, 2.35, 1.42, 2.1, 0.62, 0.34, M.black, { r: 0.05 }); k.box(0, 1.35, 1.75, 2.3, 0.75, 0.7, M.green, { r: 0.08 });
    k.box(0, 2.35, -3.9, 2.45, 2.4, 6.4, M.green, { r: 0.06 }); for (let i = 0; i < 6; i++) k.box(0, 2.35, -1.1 - i * 1.13, 2.52, 2.44, 0.07, M.steelD, { r: 0.01 });
    for (const s of [-1, 1]) { for (const z of [1.1, -3.6, -5.2, -6.4]) k.tube([s * 1.18, 0.55, z], [s * 0.8, 0.55, z], 0.55, M.black, 16); k.box(s * 0.85, 1.35, 2.12, 0.3, 0.22, 0.05, M.lampF, { r: 0.01 }); k.box(s * 1.0, 1.15, -7.15, 0.18, 0.12, 0.04, M.lampR); }
  }
  for (let i = 0; i < 4; i++) { const t = truckGeo.build(mat, { dynamic: true }); t.position.set(23.9, -3.8, 14 + i * 24); t.rotation.y = Math.PI; root.add(t); trucks.push(t); }
  const truckSign = trucks.map((t) => { const s = new SignSet(atlas); s.add('truck', -1.245, 2.6, -3.9, -1, 0, 0, 3.2); const m = new THREE.Mesh(s.geometry(), sm.material); t.add(m); return m; });

  // ---- armour and guns that move: one mesh each, shared geometry
  const share = (f) => { const k = new Geo(1e5); f(k); const o = k.build(mat, { dynamic: true }); return () => { const n = new THREE.Group(); o.children.forEach((c) => n.add(new THREE.Mesh(c.geometry, mat))); root.add(n); return n; }; };
  const mkBody = share((k) => carrier(k)), mkTur = share(turret), mkSen = share(sentry), mkSea = share(searchlight), cs = new SignSet(atlas); for (const s of [-1, 1]) cs.add('truck', s * 1.27, 1.78, 0.75, s, 0.28, 0, 1.5); cs.add('truck', 0, 1.52, 2.72, 0, 0.3, 1, 1.1); const csg = cs.geometry();
  const carriers = posts.carriers.map(([x, y, z, yaw]) => { const o = mkBody(), t = mkTur(); o.position.set(x, y, z); o.rotation.y = yaw; o.add(new THREE.Mesh(csg, sm.material)); t.position.set(x + Math.sin(yaw) * -0.35, y + 2.24, z + Math.cos(yaw) * -0.35); return { o, t, x, z, yaw: Math.atan2(-x, 0.001) }; });
  const sentries = posts.sentry.map(([x, y, z]) => { const o = mkSen(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; return { o, x, y, z }; }), lampsHeads = posts.search.map(([x, y, z]) => { const o = mkSea(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; return { o, x, y, z }; });

  // ---- the lift: two cars share one pair of door leaves each, landings have their own; z faces: [landing up, far up, near low, out low]
  const leaf = () => dyn((k) => { k.box(0, 1.07, 0, 0.99, 2.13, 0.034, RM.steelP, { r: 0.004, bz: 0 }); k.box(0, 1.25, 0.018, 0.16, 0.5, 0.004, RM.glass, { r: 0.002, bz: 0 }); }, true);
  const lift = [[CAR.z0 - 0.06, 'upIn'], [CAR.z0 - 0.16, 'upL'], [CAR.z1 + SHIFT + 0.06, 'dnOut'], [CAR.z1 + SHIFT + 0.16, 'dnL'], [CAR.z1 + 0.06, 'shut'], [CAR.z0 + SHIFT - 0.06, 'shut']].map(([z, n]) => ({ z, n, k: 0, a: leaf(), b: leaf() })); for (const d of lift) { d.a.position.set(-0.5, 0, d.z); d.b.position.set(0.5, 0, d.z); }
  const chairN = dyn((k) => buildRooms.chair(k, 0, 0, 0)); { const s = SEATS.find((q) => q.who === 'nagi'); chairN.position.set(s.x, 0, s.z); chairN.rotation.y = s.yaw; }

  // ---- collision: walkable rectangles and view blockers
  const walk = [...roomWalk, [-2.35, 2.05, -26.8, -20.0], [-1.72, 1.72, -20.8, 0.6], [-DECK + 0.02, DECK - 0.02, -0.2, END + 0.7], [-4.9, 4.9, END, 106.0]];
  const solid = [...roomSolid, [0.95, 1.75, -25.6, -23.0], [-1.72, -0.98, -15.0, -13.75], [-4.6, -1.9, 97.5, 100.6], [1.9, 4.6, 97.5, 100.6]];
  const view = [...roomView, [-9, -1.8, -1, 4, -19.8, -0.05], [1.8, 9, -1, 4, -19.8, -0.05], [-9, -2.9, -1, 4, -28, -19.8], [2.36, 9, -1, 4, -27, -19.8], [-9, 9, 3.15, 9, -28, -0.05], [-9, 9, -3, 0.02, -28, 0], [1.8, 2.9, -1, 4, -20.05, -19.75], [-2.9, -1.8, -1, 4, -20.05, -19.75], [-28, -1.6, -14, 26, -0.75, 0.06], [1.6, 28, -14, 26, -0.75, 0.06], [-28, 28, 2.7, 26, -0.75, 0.06], [-3.4, -1.6, -0.2, 2.1, 103.4, 105.8], [-4, 4, -1, 3.2, 107, 108]];
  return { lift, chairN, signMat: sm.material, carriers, sentries, lampsHeads, posts, gate,  root, mat, noise, door, wheel, beacons, crane, trucks, walk, solid, view, doorBlock: true };
}
