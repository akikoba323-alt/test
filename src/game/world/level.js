// 第7貯蔵槽. Axis +Z, walkway deck at y = 0, pit floor at y = -14, vault crown at y = +13.
//   z -27..-20 ready room, -20..0 corridor, 0 blast door, 0..98 suspended walkway, 98..107 platform
import * as THREE from 'three';
import { Geo, MAT } from './geo.js';
import { setMaterial, openMaterial, signMaterial } from './mats.js';
import { makeSigns, SignSet } from './signs.js';
import { PIT } from '../render/lamps.js';
import { noise3 } from '../../core/rng.js';

export const LEN = 236, DECK = 1.05, END = 98, GAP = [70.2, 73.4];
const hsh = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
export const pile = (x, z) => 6.5 * Math.exp(-(((x - 3.6) / 3.4) ** 2 + ((z - 72) / 5.2) ** 2)) + 2.4 * Math.exp(-(((x + 6) / 4) ** 2 + ((z - 38) / 6) ** 2)) + 2.6 * Math.exp(-(((x - 5) / 4) ** 2 + ((z - 112) / 7) ** 2)); // bodies climbing on bodies

export function buildLevel(noise) {
  const root = new THREE.Group(), mat = setMaterial(noise), M = MAT, g = new Geo(24), gc = new Geo(24); // gc casts shadows
  const atlas = makeSigns(), signs = new SignSet(atlas);

  // ---- vault: shotcrete over rock, swept horseshoe
  {
    const prof = [];
    for (let i = 0; i <= 7; i++) prof.push([11.4, PIT - 0.4 + i / 7 * (1.4 - PIT)]);
    for (let i = 1; i <= 26; i++) { const a = i / 26 * Math.PI; prof.push([Math.cos(a) * 11.4, 1 + Math.sin(a) * 12.2]); }
    for (let i = 1; i <= 7; i++) prof.push([-11.4, 1 - i / 7 * (1.4 - PIT)]);
    const nz = 200, np = prof.length, p = [], c = [], s = [], id = [];
    for (let k = 0; k <= nz; k++) for (let i = 0; i < np; i++) {
      const z = k / nz * LEN, [x, y] = prof[i], l = Math.hypot(x, y - 1) || 1;
      const d = noise3(x * 0.16, y * 0.16, z * 0.16) * 0.75 + noise3(x * 0.5, y * 0.5, z * 0.5) * 0.28;
      p.push(x + (x / l) * d, y + ((y > 1 ? (y - 1) / l : 0)) * d, z);
      c.push(0.150, 0.142, 0.128); s.push(0.86, 0, 5, 1);
    }
    for (let k = 0; k < nz; k++) for (let i = 0; i < np - 1; i++) { const a = k * np + i; id.push(a, a + 1, a + np + 1, a, a + np + 1, a + np); }
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('aCol', new THREE.Float32BufferAttribute(c, 3)); e.setAttribute('aSurf', new THREE.Float32BufferAttribute(s, 4)); e.setIndex(id); e.computeVertexNormals();
    const m = new THREE.Mesh(e, mat); m.receiveShadow = true; root.add(m);
    if (e.attributes.normal.getX(2) > 0) { const ix = e.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } e.computeVertexNormals(); }
  }
  // steel ribs every 12 m, bolts between them, end walls, pit floor
  for (let z = 6; z < LEN; z += 12) {
    const pts = []; pts.push([11.15, PIT, z], [11.15, 1, z]);
    for (let i = 1; i <= 18; i++) { const a = i / 18 * Math.PI; pts.push([Math.cos(a) * 11.15, 1 + Math.sin(a) * 11.95, z]); }
    pts.push([-11.15, PIT, z]);
    for (let i = 0; i < pts.length - 1; i++) {
      const A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1]), d = B.clone().sub(A), L = d.length(), mid = A.clone().add(B).multiplyScalar(0.5);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      g.box(mid.x, mid.y, mid.z - 0.12, 0.3, L + 0.06, 0.03, M.steelD, { q, r: 0.004 }); g.box(mid.x, mid.y, mid.z + 0.12, 0.3, L + 0.06, 0.03, M.steelD, { q, r: 0.004 }); g.box(mid.x, mid.y, mid.z, 0.03, L + 0.06, 0.24, M.steelD, { q, r: 0.004 });
    }
    for (let i = 2; i < 17; i++) for (const dz of [-3, 3]) { const a = i / 18 * Math.PI, x = Math.cos(a), y = Math.sin(a); g.box(x * 11.25, 1 + y * 12.05, z + 6 + dz, 0.26, 0.26, 0.26, M.steelD, { rot: [0, 0, a], r: 0.02 }); }
  }
  g.quad([-13, PIT, 0], [-13, PIT, LEN], [13, PIT, LEN], [13, PIT, 0], { c: [0.022, 0.018, 0.013], r: 0.5, m: 0, k: 0, w: 1 }, 100);
  g.quad([-13, PIT, LEN], [-13, 15, LEN], [13, 15, LEN], [13, PIT, LEN], M.concreteD, LEN - 1);
  // portal wall around the blast door
  for (const [x0, x1, y0, y1] of [[-13, -1.75, PIT, 15], [1.75, 13, PIT, 15], [-1.75, 1.75, 2.75, 15], [-1.75, 1.75, PIT, -0.12]]) g.box((x0 + x1) / 2, (y0 + y1) / 2, -0.25, x1 - x0, y1 - y0, 0.6, M.concrete, { r: 0.02, bz: 1 });

  // ---- partitions across the pit with fences on top: the older part of the structure
  for (const z of [44, 88, 132, 176, 220]) {
    g.box(0, PIT + 1.5, z, 22.6, 3.0, 0.6, M.concreteD, { r: 0.04 });
    for (let x = -10.5; x <= 10.5; x += 1.75) g.tube([x, PIT + 3.0, z], [x, PIT + 4.9, z], 0.04, M.steel, 6);
    for (const y of [3.1, 4.0, 4.86]) g.tube([-11, PIT + y, z], [11, PIT + y, z], 0.032, M.steel, 6);
  }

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
    for (let z = 4.5; z < END; z += 9) g.tube([s * (D + 0.12), -0.1, z], [s * (D + 0.12), 12.4, z], 0.022, M.steelD, 6);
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

  // ---- platform at the far end with the inspection hut
  gc.box(0, -0.14, 102.5, 7.2, 0.2, 9, M.steelD, { r: 0.02 });
  for (const s of [-1, 1]) { for (let z = 98; z <= 107; z += 1.5) gc.tube([s * 3.55, 0, z], [s * 3.55, 1.08, z], 0.021, M.yellow, 8); for (const y of [0.56, 1.08]) gc.tube([s * 3.55, y, 98], [s * 3.55, y, 107], 0.021, M.yellow, 8); for (const y of [0.56, 1.08]) gc.tube([s * 1.3, y, 98], [s * 3.55, y, 98], 0.021, M.yellow, 8); }
  gc.box(0, 1.5, 107.3, 7.4, 3.2, 0.4, M.concrete, { r: 0.02 }); gc.box(0, 1.15, 107.02, 1.8, 2.3, 0.12, M.grey, { r: 0.02 }); gc.box(0, 1.15, 106.94, 1.5, 0.08, 0.04, M.steel);
  gc.box(-2.5, 1.0, 104.6, 1.7, 2.1, 2.2, M.green, { r: 0.03 }); gc.box(-1.63, 1.35, 104.6, 0.03, 0.8, 1.3, M.black);
  for (const [x, z, h, m] of [[2.7, 105.6, 0.5, M.green], [2.7, 105.6, 1.0, M.green], [2.1, 106.2, 0.5, M.canvas], [2.9, 104.3, 0.45, M.green], [1.5, 106.3, 0.4, M.yellow]]) gc.box(x, h - 0.25, z, 0.95, 0.46, 0.6, m, { r: 0.02, rot: [0, hsh(x + z + h) * 0.5 - 0.25, 0] });

  // ---- truck road along the left wall, gallery along the right wall
  g.box(8.7, -4.25, LEN / 2, 5.2, 0.5, LEN, M.concrete, { r: 0.05, bz: 40 });
  for (let z = 6; z < LEN; z += 6) { g.box(9.2, -5.4, z, 4.2, 1.8, 0.35, M.concreteD, { r: 0.05, rot: [0, 0, 0] }); g.box(6.2, -3.55, z + 3, 0.22, 0.85, 5.6, M.concrete, { r: 0.05 }); }
  for (let z = 7; z < LEN; z += 14) { g.tube([10.9, -1.1, z], [10.4, -1.1, z], 0.04, M.steelD, 6); g.box(10.35, -1.2, z, 0.34, 0.12, 0.5, M.lampS); g.box(6.02, -4.66, z, 0.22, 0.1, 0.9, M.grey); g.box(6.0, -4.74, z, 0.16, 0.05, 0.8, M.lampF); g.box(-8.5, -3.0, z, 0.22, 0.1, 0.9, M.grey); g.box(-8.5, -3.08, z, 0.16, 0.05, 0.8, M.lampW); g.tube([-8.5, -2.2, z], [-8.5, -3, z], 0.02, M.steelD, 5); }
  for (let z = 0; z < LEN; z += 12) { g.box(-9.9, -2.1, z + 6, 2.6, 0.12, 12, M.steelD, { r: 0.01 }); for (const y of [-1.55, -1.05]) g.tube([-8.65, y, z], [-8.65, y, z + 12], 0.022, M.yellow, 6); for (let k = 0; k < 8; k++) g.tube([-8.65, -2.1, z + k * 1.5], [-8.65, -1.05, z + k * 1.5], 0.02, M.yellow, 6); g.tube([-8.8, -2.2, z + 3], [-11, -4.6, z + 3], 0.06, M.steelD, 6); }
  // chutes from the road into the pit
  for (const z of [30, 60, 118, 150]) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.95)); g.box(4.7, -6.0, z, 4.2, 0.08, 1.9, M.steel, { q, r: 0.01 }); for (const dz of [-0.95, 0.95]) g.box(4.7, -5.75, z + dz, 4.2, 0.6, 0.06, M.yellow, { q, r: 0.01 }); }

  // ---- overhead: flood housings, ventilation duct, cable trays, crane rails
  for (let i = 0; i * 24 + 12 < LEN; i++) for (const s of [-1, 1]) { const z = i * 24 + 12; g.box(s * 6.2, 10.9, z, 1.0, 0.35, 0.7, M.grey, { r: 0.04 }); g.box(s * 6.2, 10.7, z, 0.84, 0.05, 0.54, M.lampF); g.tube([s * 6.2, 11, z], [s * 6.2, 12.2, z], 0.03, M.steelD, 6); }
  for (let z = 0; z < LEN; z += 2.4) { g.tube([-3.6, 9.7 + Math.sin(z) * 0.03, z], [-3.6, 9.7 + Math.sin(z + 2.4) * 0.03, z + 2.4], 0.78, M.duct, 14, { caps: false }); g.tube([-3.6, 9.7, z], [-3.6, 9.7, z + 0.07], 0.82, M.steelD, 14); if ((z / 2.4) % 3 === 0) g.tube([-3.6, 10.4, z], [-3.6, 12.6, z], 0.014, M.steelD, 4); }
  for (let z = 0; z < LEN; z += 8) { g.box(3.4, 10.6, z + 4, 0.6, 0.06, 8, M.steel, { r: 0.004 }); for (let k = 0; k < 4; k++) g.tube([3.2 + k * 0.13, 10.67, z], [3.2 + k * 0.13, 10.67 + Math.sin(k + z) * 0.02, z + 8], 0.045, M.black, 6, { caps: false }); }
  for (const s of [-1, 1]) for (let z = 0; z < LEN; z += 12) { g.box(s * 10.3, 5.2, z + 6, 0.28, 0.5, 12, M.yellow, { r: 0.01 }); g.box(s * 10.75, 4.8, z + 6, 0.9, 0.3, 0.3, M.steelD, { r: 0.02 }); }

  // ---- corridor and ready room
  const wall = (x, z0, z1, h = 3.2) => { const s = Math.sign(x), cz = (z0 + z1) / 2, L = z1 - z0; g.box(x + s * 0.15, 0.62, cz, 0.3, 1.24, L, M.wallpaint, { r: 0.004 }); g.box(x + s * 0.155, 1.24 + (h - 1.24) / 2, cz, 0.3, h - 1.24, L, M.wallTop, { r: 0.004 }); g.box(x - s * 0.004, 1.245, cz, 0.012, 0.05, L, M.red, { r: 0.002 }); g.box(x - s * 0.02, 0.06, cz, 0.05, 0.12, L, M.concreteD, { r: 0.005 }); };
  wall(1.8, -20, -10); wall(1.8, -10, -0.55); wall(-1.8, -20, -10); wall(-1.8, -10, -0.55); wall(2.9, -27, -20); wall(-2.9, -27, -20);
  for (const s of [-1, 1]) g.box(s * 2.45, 1.6, -19.9, 1.3, 3.2, 0.25, M.wallTop, { r: 0.01 });
  g.box(0, 1.6, -27.15, 6.2, 3.2, 0.3, M.wallTop); gc.box(0, 1.1, -26.97, 1.05, 2.2, 0.07, M.grey, { r: 0.015 }); gc.box(0.4, 1.05, -26.9, 0.12, 0.03, 0.06, M.steel);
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
  const S = (...a) => signs.add(...a);
  S('big7', 11.0, 5.0, 26, -1, 0, 0, 6.5); S('big7', -11.0, 5.0, 40, 1, 0, 0, 6.5); S('big7', 11.0, 5.0, 122, -1, 0, 0, 6.5);
  for (const z of [18, 58, 100, 148]) { S('big97', -11.05, -4.4, z, 1, 0, 0, 7); }
  S('board', -2.862, 1.72, -23.2, 1, 0, 0, 1.5); S('rule', -1.79, 1.85, -17.2, 1, 0, 0, 1.05); S('note', 1.79, 1.7, -16.4, -1, 0, 0, 0.42); S('draw', 2.362, 1.5, -23.3, -1, 0, 0, 0.26);
  S('quiet', 1.79, 1.95, -6.5, -1, 0, 0, 0.8); S('keep', -1.79, 1.9, -4.4, 1, 0, 0, 0.95); S('door', 0, 3.0, 0.07, 0, 0, 1, 2.2); S('exit', 0, 2.62, 107.0, 0, 0, -1, 0.9);
  for (const z of [9, 27, 45.2, 63, 90]) S('keep', -D - 0.09, 0.82, z, 1, 0, 0, 0.62); for (const z of [18, 36, 54, 85.5]) S('quiet', D + 0.09, 0.82, z, -1, 0, 0, 0.55);
  S('stripe', 0, 0.022, -1.25, 0, 1, 0, 3.4, { up: [0, 0, 1] }); S('stripe', 0, 0.03, 98.3, 0, 1, 0, 2.4, { up: [0, 0, 1] });
  const sm = new THREE.Mesh(signs.geometry(), signMaterial(atlas.tex)); sm.renderOrder = 2; root.add(sm);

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
  for (const z of [44, 88, 132]) { const pg = new THREE.PlaneGeometry(22, 1.9); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 22, uv.getY(i) * 1.9); const m = new THREE.Mesh(pg, mesh); m.position.set(0, PIT + 3.95, z); m.renderOrder = 1; root.add(m); }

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
  const crane = { bridge: dyn((k) => { k.box(0, 5.85, 0, 21, 0.75, 0.5, M.yellow, { r: 0.03 }); k.box(0, 5.85, 1.2, 21, 0.75, 0.5, M.yellow, { r: 0.03 }); for (let x = -9; x <= 9; x += 3) k.box(x, 6.0, 0.6, 0.12, 0.2, 1.2, M.steelD); for (const s of [-1, 1]) k.box(s * 10.2, 5.7, 0.6, 0.6, 0.5, 2.6, M.steelD, { r: 0.03 }); }, false),
    trolley: dyn((k) => { k.box(0, 6.45, 0.6, 1.6, 0.6, 1.9, M.grey, { r: 0.04 }); k.tube([-0.6, 6.7, 0.6], [0.6, 6.7, 0.6], 0.3, M.steelD, 14); k.box(0, 6.05, 0.6, 0.3, 0.1, 0.3, M.lampF); }, false),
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
  for (let i = 0; i < 9; i++) { const t = truckGeo.build(mat, { dynamic: true }); t.position.set(8.9, -4, 14 + i * 24); t.rotation.y = Math.PI; root.add(t); trucks.push(t); }
  const truckSign = trucks.map((t) => { const s = new SignSet(atlas); s.add('truck', -1.245, 2.6, -3.9, -1, 0, 0, 3.2); const m = new THREE.Mesh(s.geometry(), sm.material); t.add(m); return m; });

  // ---- collision: walkable rectangles and view blockers
  const walk = [[-2.35, 2.05, -26.8, -20.0], [-1.72, 1.72, -20.8, 0.6], [-DECK + 0.02, DECK - 0.02, -0.2, END + 0.7], [-3.4, 3.4, END, 106.8]];
  const solid = [[0.95, 1.75, -25.6, -23.0], [-1.72, -0.98, -15.0, -13.75], [-3.4, -1.55, 103.4, 105.8], [1.5, 3.4, 105.2, 106.8], [2.3, 3.4, 103.9, 105.0]];
  const view = [[-9, -1.8, -1, 4, -19.8, -0.05], [1.8, 9, -1, 4, -19.8, -0.05], [-9, -2.9, -1, 4, -28, -19.8], [2.36, 9, -1, 4, -27, -19.8], [-9, 9, -1, 4, -30, -27], [-9, 9, 3.15, 9, -28, -0.05], [-9, 9, -3, 0.02, -28, 0], [1.8, 2.9, -1, 4, -20.05, -19.75], [-2.9, -1.8, -1, 4, -20.05, -19.75], [-13, -1.6, -14, 15, -0.75, 0.06], [1.6, 13, -14, 15, -0.75, 0.06], [-13, 13, 2.7, 15, -0.75, 0.06], [-3.4, -1.6, -0.2, 2.1, 103.4, 105.8], [-4, 4, -1, 3.2, 107, 108]];
  return { gate,  root, mat, noise, door, wheel, beacons, crane, trucks, walk, solid, view, doorBlock: true };
}
