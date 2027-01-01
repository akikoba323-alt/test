// 第七貯蔵槽 itself: a blasted cavern 55 m wide with a concrete tank down its middle, armed terraces on
// both sides, upper galleries on giant piers, a command bridge overhead and a blast gate at the end.
import * as THREE from 'three';
import { Geo, MAT as M } from './geo.js';
import { bags, heavyGun, wire, searchlight, sentry, carrier, turret } from './arms.js';
import { PIT } from '../render/lamps.js';
import { noise3 } from '../../core/rng.js';

export const LEN = 190, HW = 27.5, POOL = 16, TER = -3.8, UP = 4.6, BRIDGE = [55, 62], HUB = [98, 109];
const hs = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
const S2 = [-1, 1];

// every fixed lamp: position, colour*power, range, aim, cos of half angle  (used by the baker and the haze)
export const LAMPS = [];
const lamp = (p, c, range, aim, cos, glow = 1) => LAMPS.push({ p, c, range, d: new THREE.Vector3(...aim).normalize().toArray(), cos, glow });
for (let i = 0; i < 8; i++) for (const s of S2) if (hs(i * 3 + s) > 0.12) lamp([s * 17.6, 12.6, 12 + i * 24], [34, 43, 46], 46, [-s * 0.62, -1, (hs(i + s * 5) - 0.5) * 0.5], 0.52, 1);
for (let i = 0; i < 23; i++) for (const s of S2) if (hs(i * 5 + s * 2) > 0.10) lamp([s * 26.3, 1.7, 5 + i * 8.2], s > 0 ? [44, 27, 12] : [36, 31, 21], 19, [-s * 0.75, -0.8, 0], -0.05, 0.45);
// uplights on the pier heads: they give the cavern its height; and a wash along both firing lines
for (let i = 0; i < 8; i++) for (const s of S2) lamp([s * 22.4, 8.6, 12 + i * 24], [30, 44, 50], 34, [-s * 0.25, 1, 0], 0.15, 0.25);
for (let i = 0; i < 16; i++) for (const s of S2) if (hs(i * 11 + s) > 0.2) lamp([s * 21.3, 4.1, 6 + i * 12], [20, 21, 19], 13, [-s * 0.75, -1, 0], 0.35, 0.3);
for (let i = 0; i < 15; i++) for (const s of S2) if (hs(i * 7 + s * 3) > 0.16) lamp([s * 15.45, -4.75, 7 + i * 12.4], s > 0 ? [25, 19, 10] : [15, 23, 21], 21, [-s * 1, -0.75, 0], 0.05, 0.35);
for (const x of [-6, 0, 6]) for (const z of [56.5, 60.5]) lamp([x, 8.2, z], [16, 21, 23], 34, [x * 0.12, -1, (z - 58.5) * 0.2], 0.55, 0.6);
lamp([0, 10.4, 58.5], [16, 11, 5.5], 13, [0, -0.2, 0], -1, 0.5);
for (const s of S2) { lamp([s * 4.6, 3.4, 99], [30, 27, 20], 34, [s * 0.4, -0.7, -1], 0.4, 1); lamp([s * 4.0, 3.2, 107], [16, 11, 5], 13, [0, -1, -0.3], 0.1, 0.4); }
for (const x of [-11, 0, 11]) lamp([x, 15.5, 184], [34, 42, 44], 44, [0, -1, -0.55], 0.45, 1);
lamp([0, 9.5, 3.2], [22, 27, 28], 24, [0, -1, 0.35], 0.4, 0.8);
export const posts = { rifles: [], mg: [], sentry: [], carriers: [], search: [], officers: [], squads: [] };

export function buildHall({ root, mat, g, gc, S }) {
  const T = TER, rock = new Geo(24);
  { // ---- blasted rock: chunky facets displaced along the section
    const prof = [[HW, T - 0.6], [HW + 0.3, 0], [HW + 0.2, 4], [HW, 7]]; for (let i = 1; i < 44; i++) { const a = i / 44 * Math.PI; prof.push([Math.cos(a) * HW, 7 + Math.sin(a) * 17.5]); } prof.push([-HW, 7], [-HW - 0.2, 4], [-HW - 0.3, 0], [-HW, T - 0.6]);
    const fine = []; for (let i = 0; i < prof.length - 1; i++) { const [a, b] = [prof[i], prof[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.15)); for (let k = 0; k < n; k++) fine.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } fine.push(prof.at(-1));
    const nz = Math.round(LEN / 1.15), np = fine.length, p = [], c = [], s = [], id = [];
    const facet = (x, y, z, f, sd) => { let m = 9, h = 0; const X = Math.floor(x * f), Y = Math.floor(y * f), Z = Math.floor(z * f); for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = X + i, b = Y + j, e = Z + k, q = hs(a * 12.9 + b * 78.2 + e * 37.7 + sd), r = hs(a * 39.3 + b * 11.1 + e * 83.1 + sd), t = hs(a * 73.1 + b * 52.7 + e * 9.1 + sd), dx = a + q - x * f, dy = b + r - y * f, dz = e + t - z * f, d = dx * dx + dy * dy + dz * dz; if (d < m) { m = d; h = q + (dx * (r - 0.5) + dy * (t - 0.5) + dz * (q - 0.5)) * 1.3; } } return h; };
    for (let k = 0; k <= nz; k++) for (let i = 0; i < np; i++) { const z = k / nz * LEN, [x, y] = fine[i], l = Math.hypot(x, y - 3) || 1, d = (facet(x, y, z, 0.17, 1) - 0.5) * 2.6 + (facet(x, y, z, 0.42, 7) - 0.5) * 1.05 + noise3(x * 0.07, y * 0.07, z * 0.07) * 1.6; p.push(x + x / l * d, y + (y > 4 ? (y - 3) / l : 0.1) * d, z); c.push(...M.rock.c); s.push(0.9, 0, 5, 1); }
    for (let k = 0; k < nz; k++) for (let i = 0; i < np - 1; i++) { const a = k * np + i; if ((i + k) % 2) id.push(a, a + np + 1, a + 1, a, a + np, a + np + 1); else id.push(a, a + np, a + 1, a + 1, a + np, a + np + 1); }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('aCol', new THREE.Float32BufferAttribute(c, 3)); e.setAttribute('aSurf', new THREE.Float32BufferAttribute(s, 4)); e.setIndex(id); e.computeVertexNormals();
    if (e.attributes.normal.getX(np * 4 + 2) > 0) { const ix = e.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } e.computeVertexNormals(); }
    const m = new THREE.Mesh(e, mat); m.receiveShadow = true; root.add(m);
  }
  // ---- arch ribs: paired I-sections with lacing, bolts and plates between
  for (let z = 6; z < LEN; z += 12) { const pts = [[25.6, T, z], [25.6, 6.5, z]]; for (let i = 1; i < 22; i++) { const a = i / 22 * Math.PI; pts.push([Math.cos(a) * 25.6, 6.5 + Math.sin(a) * 16.4, z]); } pts.push([-25.6, 6.5, z], [-25.6, T, z]);
    for (let i = 0; i < pts.length - 1; i++) { const A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1]), d = B.clone().sub(A), L = d.length(), mid = A.clone().add(B).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); for (const dz of [-0.24, 0.24]) g.box(mid.x, mid.y, mid.z + dz, 0.42, L + 0.1, 0.05, M.steelD, { q, r: 0.006 }); g.box(mid.x, mid.y, mid.z, 0.05, L + 0.1, 0.46, M.steelD, { q, r: 0.006 }); }
    for (let i = 1; i < 22; i++) for (const dz of [3, 6, 9]) { const a = (i + (dz === 6 ? 0.5 : 0)) / 22 * Math.PI; g.box(Math.cos(a) * 25.9, 7 + Math.sin(a) * 16.6, z + dz, 0.30, 0.30, 0.10, M.steelD, { rot: [0, Math.PI / 2, a], r: 0.02 }); } }
  // ---- the tank
  g.quad([-POOL, PIT, 0], [-POOL, PIT, LEN], [POOL, PIT, LEN], [POOL, PIT, 0], M.mud, 90);
  for (const s of S2) {
    for (let z = 0; z < LEN; z += 6) { // retaining wall in cast lifts, buttress, drain, coping
      g.box(s * (POOL + 0.6), (PIT + T) / 2, z + 3, 1.2, T - PIT, 5.98, M.concrete, { r: 0.03 }); g.loft([z + 0.05, PIT, T - 0.35, 0.95, 0.30], [z + 0.75, PIT, T - 0.35, 0.95, 0.30], M.concrete, { x: s * (POOL - 0.02), r: 0.03 }); g.box(s * (POOL + 0.35), T + 0.02, z + 3, 1.0, 0.22, 6, M.concrete, { r: 0.03 });
      if (hs(z + s) > 0.5) { g.tube([s * POOL, T - 1.5, z + 3.6], [s * (POOL - 0.4), T - 1.6, z + 3.6], 0.16, M.steelD, 12); }
      // armoured parapet with firing slots, posts
      g.box(s * (POOL + 0.42), T + 0.62, z + 1.2, 0.09, 1.0, 1.9, M.armour, { r: 0.012 }); g.box(s * (POOL + 0.42), T + 0.62, z + 4.4, 0.09, 1.0, 1.9, M.armour, { r: 0.012 }); g.box(s * (POOL + 0.42), T + 0.42, z + 2.8, 0.09, 0.6, 1.3, M.armour, { r: 0.012 }); for (const dz of [0.2, 2.2, 3.4, 5.4]) g.box(s * (POOL + 0.52), T + 0.62, z + dz, 0.12, 1.14, 0.10, M.steelD, { r: 0.01 }); g.box(s * (POOL + 0.44), T + 1.16, z + 1.2, 0.16, 0.07, 1.96, M.yellow, { r: 0.012 }); g.box(s * (POOL + 0.44), T + 1.16, z + 4.4, 0.16, 0.07, 1.96, M.yellow, { r: 0.012 });
      // flame line along the wall
      g.tube([s * (POOL - 0.18), T - 0.75, z], [s * (POOL - 0.18), T - 0.75, z + 6], 0.075, M.red, 10, { caps: false }); if (z % 12 === 6) { g.tube([s * (POOL - 0.18), T - 0.75, z + 3], [s * (POOL - 0.62), T - 0.95, z + 3], 0.05, M.gun, 9); g.tube([s * (POOL - 0.55), T - 0.92, z + 3], [s * (POOL - 0.82), T - 1.05, z + 3], 0.095, M.gun, 12, { r2: 0.12 }); }
      // terrace slab, kerb, wall lining
      g.box(s * (POOL + 6.3), T - 0.3, z + 3, 11.8, 0.6, 6, s > 0 ? M.floor : M.floor, { r: 0.004 }); g.box(s * 26.7, T + 1.2, z + 3, 1.0, 2.8, 5.96, M.shot, { r: 0.05 });
    }
    wire(g, s * (POOL + 0.42), T + 1.17, 1, 104, 0.27);
    // ---- piers, brackets, crane beam, upper gallery
    for (let z = 0; z <= LEN; z += 24) {
      const zz = Math.max(1.6, z), x = s * 20.6; gc.box(x, (T + 13.6) / 2, zz, 1.9, 13.6 - T, 2.6, M.concrete, { r: 0.09 }); g.box(x, T + 0.7, zz, 2.3, 1.4, 3.0, M.concrete, { r: 0.08 }); g.loft([zz - 1.3, 10.8, 13.7, 0.95, 2.2], [zz + 1.3, 10.8, 13.7, 0.95, 2.2], M.concrete, { x, r: 0.05 }); for (const sx of S2) for (const sz of S2) g.box(x + sx * 0.94, T + 1.6, zz + sz * 1.29, 0.10, 3.2, 0.10, M.yellow, { r: 0.01 });
      for (let k = 0; k < 5; k++) g.box(x - s * 0.99, T + 2.4 + k * 1.9, zz, 0.10, 0.06, 0.7, M.steelD, { r: 0.004 }); g.path([[x - s * 1.0, T, zz + 0.9], [x - s * 1.0, 11, zz + 0.9]], 0.06, M.grey, 8); g.box(x - s * 1.05, T + 3.1, zz - 0.4, 0.22, 0.9, 0.6, M.grey, { r: 0.02 });
    }
    for (let z = 0; z < LEN; z += 12) { for (const y of [13.75, 14.85]) g.box(s * 19.6, y, z + 6, 0.62, 0.07, 12, M.yellow, { r: 0.008 }); g.box(s * 19.6, 14.3, z + 6, 0.06, 1.06, 12, M.yellow, { r: 0.004 }); for (let k = 0; k < 6; k++) g.box(s * 19.6, 14.3, z + 1 + k * 2, 0.5, 1.03, 0.04, M.yellow, { r: 0.003 }); g.box(s * 19.6, 14.95, z + 6, 0.12, 0.12, 12, M.steel, { r: 0.01 }); }
    for (let z = 0; z < LEN; z += 6) { // gallery: channels, plate, knee braces, rail with kick plate
      g.box(s * 23.4, UP - 0.05, z + 3, 4.0, 0.07, 6, M.tread, { r: 0.004 }); for (const x of [21.4, 25.4]) g.box(s * x, UP - 0.22, z + 3, 0.12, 0.30, 6, M.steelD, { r: 0.008 }); g.box(s * 23.4, UP - 0.22, z, 4.0, 0.24, 0.14, M.steelD, { r: 0.008 }); g.tube([s * 25.6, UP - 3.0, z], [s * 21.6, UP - 0.25, z], 0.07, M.steelD, 7); g.tube([s * 21.5, UP - 0.2, z], [s * 21.5, 12.8, z], 0.035, M.steelD, 6);
      for (const y of [0.56, 1.1]) g.tube([s * 21.42, UP + y, z], [s * 21.42, UP + y, z + 6], 0.024, M.yellow, 7, { caps: false }); for (let k = 0; k < 4; k++) g.tube([s * 21.42, UP - 0.05, z + k * 1.5], [s * 21.42, UP + 1.1, z + k * 1.5], 0.024, M.yellow, 7); g.box(s * 21.42, UP + 0.08, z + 3, 0.012, 0.16, 6, M.yellow, { r: 0.002 }); if (hs(z * 3 + s) > 0.45) g.box(s * 21.36, UP + 0.6, z + 3, 0.05, 0.95, 2.6, M.armour, { r: 0.01 });
    }
    // services on the rock: ducts, trays, pipes
    for (let z = 0; z < LEN; z += 4) { g.tube([s * 25.2, 9.6, z], [s * 25.2, 9.6, z + 4], 0.62, M.duct, 18, { caps: false }); g.tube([s * 25.2, 9.6, z], [s * 25.2, 9.6, z + 0.09], 0.66, M.steelD, 18); g.box(s * 26.0, 3.5, z + 2, 0.16, 0.08, 4, M.steel, { r: 0.004 }); for (let k = 0; k < 4; k++) g.tube([s * 25.95, 3.58 + k * 0.10, z], [s * 25.95, 3.58 + k * 0.10, z + 4], 0.042, k % 2 ? M.black : M.red, 6, { caps: false }); if (z % 8 === 0) { g.box(s * 26.3, 1.78, z + 5, 0.36, 0.14, 0.6, M.grey, { r: 0.02 }); } }
  }
  for (const l of LAMPS) { // a housing for each lamp
    const [x, y, z] = l.p; if (Math.abs(x) === 17.6) { gc.box(x + Math.sign(x) * 0.15, y + 0.28, z, 1.1, 0.5, 1.3, M.grey, { r: 0.05, rot: [0, 0, Math.sign(x) * -0.5] }); g.box(x, y + 0.02, z, 0.86, 0.04, 1.06, M.lampF, { rot: [0, 0, Math.sign(x) * -0.5] }); g.tube([x + Math.sign(x) * 0.3, y + 0.5, z], [x + Math.sign(x) * 2.0, 13.9, z], 0.05, M.steelD, 7); } else if (Math.abs(x) === 26.3) g.box(x - Math.sign(x) * 0.02, y + 0.0, z, 0.26, 0.05, 0.5, M.lampG); else if (Math.abs(x) === 21.3) { g.box(x, y + 0.08, z, 0.22, 0.10, 0.9, M.lampF); } else if (Math.abs(x) === 22.4) { gc.box(x, y - 0.3, z, 0.7, 0.5, 0.9, M.grey, { r: 0.04 }); g.box(x, y - 0.03, z, 0.6, 0.05, 0.8, M.lampF); g.box(x - Math.sign(x) * 0.9, y - 0.5, z, 1.8, 0.12, 0.2, M.steelD, { r: 0.01 }); } else if (Math.abs(x) === 15.45) { g.box(x + Math.sign(x) * 0.25, y + 0.1, z, 0.34, 0.16, 1.3, M.grey, { r: 0.02 }); g.box(x + Math.sign(x) * 0.12, y + 0.02, z, 0.18, 0.05, 1.15, x > 0 ? M.lampG : M.lampF); } else if (y === 8.2) g.box(x, y + 0.12, z, 0.9, 0.06, 0.5, M.lampF); else if (z > 180) { g.box(x, y + 0.3, z, 1.6, 0.5, 0.9, M.grey, { r: 0.04 }); g.box(x, y + 0.04, z - 0.1, 1.3, 0.05, 0.7, M.lampF); } else if (z > 95) g.box(x, y + 0.02, z, 0.6, 0.12, 0.2, M.lampF); else if (z === 3.2) { g.box(x, y + 0.25, z, 2.2, 0.4, 0.8, M.grey, { r: 0.03 }); g.box(x, y + 0.02, z, 2.0, 0.05, 0.6, M.lampF); }
  }
  // ---- partitions across the tank
  for (const z of [44, 88, 132, 176]) { g.box(0, PIT + 1.6, z, POOL * 2, 3.2, 0.9, M.concrete, { r: 0.05 }); for (let x = -15.5; x <= 15.5; x += 1.94) g.box(x, PIT + 4.2, z, 0.12, 2.0, 0.12, M.steelD, { r: 0.01 }); for (const y of [3.7, 4.5, 5.16]) g.tube([-POOL, PIT + y, z], [POOL, PIT + y, z], 0.045, M.steelD, 6); wire(g, 0, 0, 0, 0); }
  // ---- portal wall behind the blast door
  for (const [x0, x1, y0, y1] of [[-28, -1.75, PIT, 26], [1.75, 28, PIT, 26], [-1.75, 1.75, 2.75, 26], [-1.75, 1.75, PIT, -0.12]]) g.box((x0 + x1) / 2, (y0 + y1) / 2, -0.25, x1 - x0, y1 - y0, 0.6, M.concrete, { r: 0.02, bz: 1 });
  for (const s of S2) { g.loft([0, PIT, 22, 1.3, 0.7], [1.9, PIT, 21, 1.0, 0.5], M.concrete, { x: s * 9, r: 0.06 }); g.box(s * 1.98, 1.4, 0.25, 0.36, 3.1, 0.5, M.steelD, { r: 0.03 }); } g.box(0, 3.05, 0.3, 4.4, 0.5, 0.6, M.steelD, { r: 0.03 }); g.box(0, 6.4, 0.6, 9.2, 0.22, 1.9, M.concrete, { r: 0.04 });
  // ---- command bridge: truss box with a lit, glazed control room
  { const [z0, z1] = BRIDGE, y0 = 8.5, y1 = 12.6, zc = (z0 + z1) / 2; for (const z of [z0, z1]) for (const y of [y0, y1]) g.box(0, y, z, 53, 0.42, 0.42, M.steelD, { r: 0.02, bz: zc }); for (let k = -13; k < 13; k++) for (const z of [z0, z1]) { const x = k * 2; g.box(x, (y0 + y1) / 2, z, 0.2, y1 - y0, 0.2, M.steelD, { r: 0.01, bz: zc }); if (Math.abs(x + 1) > 8.5) { const u = k % 2 ? [y0, y1] : [y1, y0]; g.tube([x, u[0], z], [x + 2, u[1], z], 0.075, M.steelD, 7, { bz: zc }); } } g.box(0, y0 - 0.06, zc, 53, 0.12, z1 - z0, M.tread, { r: 0.004, bz: zc }); g.box(0, y1 + 0.1, zc, 53, 0.12, z1 - z0 + 0.6, M.grey, { r: 0.01, bz: zc });
    g.box(0, 9.0, z0 + 0.1, 17, 1.0, 0.16, M.armour, { r: 0.02 }); g.box(0, 9.0, z1 - 0.1, 17, 1.0, 0.16, M.armour, { r: 0.02 }); g.box(0, 12.15, z0 + 0.1, 17, 0.9, 0.16, M.armour, { r: 0.02 }); for (const s of S2) g.box(s * 8.5, 10.5, zc, 0.16, 4.0, z1 - z0, M.armour, { r: 0.02, bz: zc }); for (let k = -4; k <= 4; k++) g.box(k * 2.12, 10.6, z0 + 0.1, 0.12, 2.3, 0.14, M.steelD, { r: 0.01 });
    g.box(0, 10.6, z1 - 0.35, 16.4, 2.2, 0.06, { ...M.lampG, w: 0.55 }, { bz: zc }); for (let k = 0; k < 14; k++) g.box(-7.5 + k * 1.15, 10.7 + (k % 3) * 0.28, z1 - 0.42, 0.85, 0.5, 0.05, { ...M.lampB, w: 1.1 + (k % 4) * 0.7 }, { bz: zc }); for (let k = 0; k < 6; k++) g.box(-6.5 + k * 2.6, 9.6, z0 + 1.1, 1.9, 0.12, 0.8, M.grey, { r: 0.02 });
    for (const x of [-22, -13, 13, 22]) posts.sentry.push([x, 7.9, z0 + 0.4]); for (const s of S2) posts.search.push([s * 10.2, 8.0, z0 - 0.1]); }
  // ---- inspection tower at the end of the walkway, with bridges to both terraces
  { const [z0, z1] = HUB, zc = (z0 + z1) / 2; g.box(0, (PIT - 0.2) / 2, zc, 10, -0.2 - PIT, z1 - z0, M.concrete, { r: 0.12 }); g.box(0, -0.12, zc, 11, 0.24, z1 - z0 + 1, M.floor, { r: 0.03 }); for (const s of S2) { for (let k = 0; k < 4; k++) gc.box(s * 5.2, 0.6, z0 + 1.4 + k * 2.7, 0.12, 1.1, 2.5, M.armour, { r: 0.015 }); g.box(s * 3.4, 0.6, z0 - 0.35, 3.8, 1.1, 0.12, M.armour, { r: 0.015 }); g.box(s * 10.6, -0.1, zc, 10.6, 0.12, 1.9, M.tread, { r: 0.006 }); for (const dz of S2) { g.box(s * 10.6, -0.26, zc + dz * 0.95, 10.8, 0.34, 0.14, M.steelD, { r: 0.01 }); for (const y of [0.55, 1.1]) g.tube([s * 5.3, y, zc + dz * 0.98], [s * 16, y, zc + dz * 0.98], 0.024, M.yellow, 7); for (let k = 0; k < 8; k++) g.tube([s * (5.6 + k * 1.45), -0.1, zc + dz * 0.98], [s * (5.6 + k * 1.45), 1.1, zc + dz * 0.98], 0.022, M.yellow, 6); } for (let k = 0; k < 13; k++) g.box(s * (16.3 + k * 0.30), -0.25 - k * 0.28, zc, 0.32, 0.05, 1.8, M.tread, { r: 0.004 }); }
    g.box(0, 1.65, z1 - 1.4, 7.4, 3.3, 2.6, M.shot, { r: 0.05 }); g.box(0, 1.15, z1 - 2.74, 1.8, 2.3, 0.12, M.grey, { r: 0.02 }); g.box(0, 3.4, z1 - 1.7, 8.2, 0.24, 3.6, M.concrete, { r: 0.03 }); for (const s of S2) { g.box(s * 2.4, 1.75, z1 - 2.72, 1.5, 0.8, 0.05, { ...M.lampG, w: 0.7 }); g.box(s * 2.4, 1.75, z1 - 2.76, 1.6, 0.06, 0.08, M.steelD); }
    for (const s of S2) { g.at(); bags(g, [[s * 2.1, 0, z0 + 0.5], [s * 4.4, 0, z0 + 0.5]], 6); g.at(s * 3.3, 0, z0 + 1.35, Math.PI); heavyGun(g); g.at(); posts.mg.push([s * 3.3, 0, z0 + 2.2, Math.PI]); posts.search.push([s * 4.9, 3.9, z1 - 2.6]); } }
  // ---- the gate at the far end
  { const z = LEN - 1.2; g.box(0, 7, LEN, 58, 36, 1.6, M.concrete, { r: 0.05, bz: LEN - 2 }); for (const s of S2) { g.box(s * 7.2, 5, z, 14.2, 28.5, 0.9, M.armour, { r: 0.06 }); for (let k = 0; k < 6; k++) g.box(s * 7.2, -6.5 + k * 4.6, z - 0.62, 13.8, 0.55, 0.45, M.steelD, { r: 0.03 }); for (const x of [2.2, 7.2, 12.2]) g.box(s * x, 5, z - 0.58, 0.5, 28, 0.4, M.steelD, { r: 0.03 }); g.box(s * 15.2, 5, z - 0.4, 1.8, 30, 2.4, M.concrete, { r: 0.08 }); g.box(s * 0.35, 5, z - 0.75, 0.5, 28.4, 0.12, M.yellow, { r: 0.01 }); } g.box(0, 20.2, z - 0.4, 33, 2.4, 2.6, M.concrete, { r: 0.08 }); }
  // ---- crane rails cross-ties, cable trays overhead, hanging duct
  for (let z = 0; z < LEN; z += 4) { g.tube([-7.4, 17.6, z], [-7.4, 17.6, z + 4], 0.95, M.duct, 20, { caps: false }); g.tube([-7.4, 17.6, z], [-7.4, 17.6, z + 0.1], 1.0, M.steelD, 20); if (z % 8 === 0) for (const dx of S2) g.tube([-7.4 + dx * 0.95, 17.6, z], [-7.4 + dx * 0.95, 23.4, z], 0.022, M.steelD, 4); }
  for (let z = 0; z < LEN; z += 8) { g.box(6.5, 18.4, z + 4, 0.9, 0.06, 8, M.steel, { r: 0.004 }); for (let k = 0; k < 6; k++) g.tube([6.12 + k * 0.15, 18.5, z], [6.12 + k * 0.15, 18.5, z + 8], 0.055, M.black, 6, { caps: false }); }
  // ---- positions: rifles along both parapets and galleries, gun nests, carriers, searchlights
  for (const s of S2) {
    let n = 0; for (let z = 3.4; z < 104; z += 2.35) { n++; if (hs(n * 3.3 + s) < 0.10) continue; const slot = Math.abs(((z - 2.8) % 6)); posts.rifles.push([s * (POOL + 1.02 + hs(n + s) * 0.12), T, z + (hs(n * 7) - 0.5) * 0.5, -s * Math.PI / 2 + (hs(n * 5 + s) - 0.5) * 0.35, slot < 0.8 ? 3 : hs(n * 11 + s) < 0.72 ? 1 : 0]); }
    for (let z = 110; z < LEN - 6; z += 4.4) posts.rifles.push([s * (POOL + 1.05), T, z, -s * Math.PI / 2, 1]);
    for (let z = 4; z < LEN - 6; z += 5.4) { n++; if (hs(n * 9.1) < 0.2) continue; posts.rifles.push([s * 21.75, UP, z + hs(n) * 2, -s * Math.PI / 2 + (hs(n * 2) - 0.5) * 0.4, hs(n * 6) < 0.75 ? 1 : 0]); }
    for (let z = 15; z < LEN - 8; z += 24) { const x = s * (POOL + 1.9); bags(g, [[s * (POOL + 0.75), T, z - 1.5], [x + s * 1.2, T, z - 1.6]], 7); bags(g, [[s * (POOL + 0.75), T, z + 1.5], [x + s * 1.2, T, z + 1.6]], 7); g.box(s * (POOL + 1.55), T + 0.14, z, 1.4, 0.28, 2.4, M.tread, { r: 0.01 }); g.at(s * (POOL + 1.35), T + 0.28, z, -s * Math.PI / 2); heavyGun(g); g.at(); posts.mg.push([s * (POOL + 2.15), T + 0.28, z, -s * Math.PI / 2]); for (let k = 0; k < 4; k++) g.box(s * (POOL + 2.9), T + 0.16 + (k > 1 ? 0.27 : 0), z - 0.6 + (k % 2) * 0.62, 0.32, 0.25, 0.55, M.armour, { r: 0.012, rot: [0, hs(k + z) * 0.3, 0] }); }
    for (let z = 21; z < LEN - 6; z += 48) posts.search.push([s * 21.7, UP + 2.0, z + (s > 0 ? 0 : 24)]);
    for (let z = 33; z < LEN - 6; z += 48) posts.sentry.push([s * 21.2, UP - 1.0, z + (s > 0 ? 6 : 24)]);
    // stores on the terraces: containers, pallets, drums, generators, barriers
    for (let i = 0; i < 26; i++) { const z = 8 + i * 6.9 + hs(i + s) * 3, x = s * (25.1 - hs(i * 3 + s) * 0.5), k = hs(i * 7 + s * 3); if (k < 0.26) { g.box(x, T + 0.62, z, 1.1, 1.24, 1.5, [M.green, M.armour, M.grey][i % 3], { r: 0.03, rot: [0, (hs(i) - 0.5) * 0.2, 0] }); g.box(x, T + 1.45, z, 0.95, 0.42, 1.2, M.canvas, { r: 0.08 }); } else if (k < 0.5) for (let d = 0; d < 5; d++) g.tube([x - s * (d % 3) * 0.62, T, z + Math.floor(d / 3) * 0.64], [x - s * (d % 3) * 0.62, T + 0.88, z + Math.floor(d / 3) * 0.64], 0.29, [M.red, M.grey, M.green][(i + d) % 3], 16); else if (k < 0.72) { for (let d = 0; d < 6; d++) g.box(x - s * (d % 2) * 0.55, T + 0.17 + Math.floor(d / 2) * 0.30, z, 0.5, 0.28, 0.95, M.armour, { r: 0.012, rot: [0, (hs(d + i) - 0.5) * 0.12, 0] }); } else if (k < 0.86) { g.box(x, T + 0.8, z, 1.0, 1.5, 2.3, M.yellow, { r: 0.04 }); g.box(x - s * 0.52, T + 0.9, z, 0.04, 0.9, 1.6, M.black, { r: 0.004 }); g.tube([x, T + 1.5, z + 0.8], [x, T + 2.3, z + 0.8], 0.06, M.steelD, 8); } }
    for (const z of s > 0 ? [23.5, 41, 66.5, 84, 128, 152] : [31, 57, 76.5, 118, 142]) posts.carriers.push([s * 21.9, T, z, -s * (0.95 + hs(z) * 0.35) + (s < 0 ? 0 : 0), z]);
    posts.squads.push([s * 24.4, T, 12, 1], [s * 24.4, T, 74, -1], [s * 23.6, UP, 40, 1]);
  }
  for (const s of S2) for (const z of [9, 33, 51, 78, 96]) posts.officers.push([s * (POOL + 3.3 + hs(z) * 0.8), T, z, -s * Math.PI / 2 + (hs(z + 3) - 0.5) * 1.6]);
  for (let k = 0; k < 7; k++) posts.officers.push([-6.6 + k * 2.2, 8.5, BRIDGE[0] + 1.9 + (k % 2) * 0.8, Math.PI]);
  // ---- lettering
  S('big7', 26.0, 10.5, 30, -1, 0, 0, 9); S('big7', -26.0, 10.5, 54, 1, 0, 0, 9); S('big7', 26.0, 10.5, 126, -1, 0, 0, 9); S('big7', 0, 11, LEN - 2.05, 0, 0, -1, 11); for (const s of S2) for (let z = 18; z < LEN; z += 36) S('big97', s * (POOL - 0.03), T - 2.4, z, -s, 0, 0, 7);
  void rock;
}
export { carrier, turret, sentry, searchlight };
