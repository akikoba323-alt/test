import * as THREE from 'three';
import { Geo, MAT as M } from '../world/geo.js';
import { setMaterial } from '../world/mats.js';
import { cavern, sheet, warp, ROOMS, SALT, SALTF, LEN, ROOF, PITW, WALL, LOW, HIGH, FLOOR, BAY } from './salt.js';
import { bridge, gabion, truck, hoist, OLIVE } from './kit.js';
import { carrier, turret, bags, heavyGun, sentry, searchlight, wire } from '../world/arms.js';
import { FIX } from './plan.js';
export { LEN };
export const DECK = 1.05, END = 98, GAP = [70.2, 73.4];
export const pile = (x, z) => 6.9 * Math.exp(-(((x - 3.6) / 4.2) ** 2 + ((z - 72) / 6.4) ** 2)) + 3.1 * Math.exp(-(((x + 11.5) / 4) ** 2 + ((z - 34) / 8) ** 2)) + 3.4 * Math.exp(-(((x - 12) / 3.6) ** 2 + ((z - 54) / 8) ** 2)) + 3.0 * Math.exp(-(((x + 12) / 4) ** 2 + ((z - 112) / 9) ** 2));
const i2 = (z) => Math.round((z - 5) / 8) % 5 === 2;
export function buildLevel(noise) {
  const root = new THREE.Group(), mat = setMaterial(noise), g = new Geo(24), gc = new Geo(24); cavern(g);
  for (const { p: [x, y, z], kind, s } of FIX) { const lit = kind === 'warm' ? M.lampG : M.lampF;
    if (kind === 'warm' || kind === 'cold') { gc.box(x, y + 0.10, z, 0.34, 0.12, 1.3, M.grey, { r: 0.02 }); g.box(x, y + 0.03, z, 0.24, 0.04, 1.2, lit, { r: 0.01 }); for (const q of [-0.5, 0.5]) g.tube([x, y + 0.15, z + q], [x, y + 1.1, z + q], 0.008, M.steelD, 4); }
    else if (kind === 'pit') { gc.box(x + s * 0.55, y + 0.12, z, 0.9, 0.08, 0.08, M.steelD, { r: 0.01 }); gc.box(x + s * 0.05, y + 0.02, z, 0.2, 0.24, 0.62, M.grey, { r: 0.02, rot: [0, 0, s * 0.4] }); g.box(x - s * 0.07, y - 0.03, z, 0.02, 0.18, 0.54, i2(z) ? M.lampG : M.lampF, { r: 0.004, rot: [0, 0, s * 0.4] }); g.path([[x + s * 0.9, y + 0.1, z], [x + s * 0.95, y + 0.9, z + 0.1]], 0.014, M.black, 5); }
    else { const u = kind === 'up' ? 1 : -1; gc.box(x + s * 0.9, y, z, 1.9, 0.14, 0.14, M.steelD, { r: 0.01 }); for (const q of [-0.62, 0, 0.62]) { gc.box(x, y + u * 0.06, z + q, 0.34, 0.30, 0.54, M.grey, { r: 0.03, rot: [0, 0, s * u * 0.55] }); g.box(x - s * 0.10, y + u * 0.20, z + q, 0.27, 0.03, 0.46, lit, { r: 0.006, rot: [0, 0, s * u * 0.55] }); } } }
  // roof support: bolt plates on steel straps, sagging mesh seams, two great ventilation ducts on hangers, cable trays
  const hs = (n) => { const q = Math.sin(n * 91.7) * 43758.5; return q - Math.floor(q); };
  for (let z = 3; z < LEN; z += 3) { for (const x of [-15, -5, 5, 15]) g.box(x, ROOF - 0.42, z, 9.4, 0.03, 0.26, M.steelD, { rot: [0, (hs(z + x) - 0.5) * 0.03, 0], r: 0.004 }); for (let x = -18; x <= 18; x += 3) { const y = ROOF - 0.44; g.box(x, y - 0.02, z, 0.30, 0.03, 0.30, M.steel, { rot: [0, hs(x * 3 + z), 0], r: 0.004 }); g.tube([x, y - 0.02, z], [x, y - 0.20, z], 0.022, M.steel, 6); } }
  for (const [x, y, r] of [[-11.5, 15.6, 1.25], [9.2, 16.2, 0.95]]) for (let z = 0; z < LEN; z += 3) { const sag = (t) => y - Math.sin((((t % 6) + 6) % 6) / 6 * Math.PI) * 0.16; g.tube([x, sag(z), z], [x, sag(z + 1.5), z + 1.5], r, M.duct, 20, { caps: false }); g.tube([x, sag(z + 1.5), z + 1.5], [x, sag(z + 3), z + 3], r, M.duct, 20, { caps: false }); g.tube([x, sag(z), z - 0.05], [x, sag(z), z + 0.05], r + 0.05, M.steelD, 20); for (const q of [-0.7, 0.7]) g.tube([x + q * r, y + r * 0.7, z], [x + q * r, ROOF, z], 0.012, M.steel, 4); }
  for (const x of [-4.6, 4.2]) { for (let z = 1.5; z < LEN; z += 3) { g.box(x, ROOF - 1.25, z, 0.7, 0.06, 3.0, M.steelD, { r: 0.01 }); for (let k = 0; k < 5; k++) g.tube([x - 0.24 + k * 0.12, ROOF - 1.18, z - 1.5], [x - 0.24 + k * 0.12, ROOF - 1.18 - hs(k + z) * 0.03, z + 1.5], 0.035, k % 3 ? M.black : M.red, 6, { caps: false }); for (const q of [-0.33, 0.33]) g.tube([x + q, ROOF - 1.25, z], [x + q, ROOF, z], 0.01, M.steel, 4); } }
  bridge(g, gc, END, DECK, GAP, ROOF);
  // ---- the garrison's works
  const posts = { rifles: [], mg: [], sentry: [], carriers: [], search: [], officers: [], squads: [] };
  for (const s of [-1, 1]) {
    for (let z = 1.2, n = 0; z < LEN - 1; z += 1.22, n++) { if (Math.abs(((z + 12) % BAY) - 12) < 1.6 && z > 4) continue; gabion(g, s * (PITW + 1.05), LOW, z, 0.95, n % 5 === 2 ? 0.72 : 1.08, 1.18, n + s * 50); if (n % 2 === 0 && n % 5 !== 2) posts.rifles.push([s * (PITW + 1.98), LOW, z + (hs(n) - 0.5) * 0.3, -s * Math.PI / 2 + (hs(n * 5 + s) - 0.5) * 0.35, n % 5 === 2 ? 3 : hs(n * 11 + s) < 0.75 ? 1 : 0]); } wire(g, s * (PITW + 0.95), LOW + 1.10, 2, 74, 0.21);
    for (let z = BAY; z < LEN - 4; z += BAY) { bags(g, [[s * (PITW + 0.7), LOW, z - 1.7], [s * (PITW + 0.7), LOW, z + 1.7]], 3); bags(g, [[s * (PITW + 0.7), LOW, z - 1.8], [s * (PITW + 3.0), LOW, z - 1.9]], 6); bags(g, [[s * (PITW + 0.7), LOW, z + 1.8], [s * (PITW + 3.0), LOW, z + 1.9]], 6); g.at(s * (PITW + 1.75), LOW, z, -s * Math.PI / 2); heavyGun(g); g.at(); posts.mg.push([s * (PITW + 2.55), LOW, z, -s * Math.PI / 2]); posts.search.push([s * (WALL - 1.5), 8.2, z]); gc.box(s * (WALL - 0.7), 7.3, z, 1.7, 0.12, 0.9, M.steelD, { r: 0.01 }); }
    for (let z = 15; z < LEN - 6; z += 31) { const x = s * 9.5; posts.sentry.push([x, ROOF - 2.6, z]); g.tube([x, ROOF - 2.2, z], [x, ROOF, z], 0.09, M.steelD, 10); g.box(x, ROOF - 0.5, z, 0.9, 0.1, 0.9, M.steelD, { r: 0.01 }); }
    for (const z of [8, 30, 52, 76, 100, 150]) posts.officers.push([s * (PITW + 4.0 + hs(z + s) * 1.2), LOW, z, -s * Math.PI / 2 + (hs(z + 3) - 0.5) * 1.6]);
  }
  posts.squads.push([-21.6, LOW, 12, 1], [-22.6, LOW, 92, -1], [-21.6, LOW, 140, 1]);
  ROOMS.forEach((r, n) => { const { s, z, y, tier } = r;
    if (tier) { for (let k = 0; k < 11; k++) gabion(g, s * (WALL + 0.9), y, z - 6.1 + k * 1.22, 0.9, k % 4 === 1 ? 0.7 : 1.05, 1.18, n * 20 + k); for (const dz of [-5.2, -2.9, -0.4, 2.2, 5.0]) if (hs(n * 9 + dz) > 0.1) posts.rifles.push([s * (WALL + 1.85), y, z + dz, -s * Math.PI / 2 + (hs(n + dz) - 0.5) * 0.4, hs(n * 3 + dz) < 0.72 ? 1 : 0]); for (let k = 0; k < 6; k++) gc.box(s * (WALL + 6 + (k % 3) * 0.9), y + 0.3 + (k > 2 ? 0.55 : 0), z - 4 + (k % 2) * 0.9, 0.82, 0.5, 0.8, k % 2 ? OLIVE : M.grey, { r: 0.015, rot: [0, hs(k + n) * 0.2, 0] }); if (n % 3 === 0) posts.officers.push([s * (WALL + 3.4), y, z + 3.4, -s * Math.PI / 2]); return; }
    const kind = (r.i * 2 + (s > 0 ? 1 : 0)) % 4; if (kind < 2) posts.carriers.push([s * (WALL + 3.6), y, z, -s * Math.PI / 2, z]);
    else if (kind === 2) { for (let k = 0; k < 14; k++) { const X = s * (WALL + 3 + (k % 4) * 1.35), Y = y + 0.3 + Math.floor(k / 8) * 0.58; gc.box(X, Y, z - 4.6 + Math.floor((k % 8) / 4) * 1.1, 1.2, 0.54, 0.9, k % 3 ? OLIVE : M.grey, { r: 0.015 }); } for (let k = 0; k < 6; k++) gc.tube([s * (WALL + 4 + (k % 3) * 0.72), y, z + 3.6 + Math.floor(k / 3) * 0.7], [s * (WALL + 4 + (k % 3) * 0.72), y + 0.92, z + 3.6 + Math.floor(k / 3) * 0.7], 0.3, k % 2 ? M.red : OLIVE, 16); }
    else { gc.box(s * (WALL + 6.5), y + 1.15, z, 3.2, 2.3, 6.0, { ...M.canvas }, { r: 0.15 }); gc.box(s * (WALL + 4.84), y + 1.0, z, 0.06, 1.9, 1.3, M.lampG.c ? { ...M.lampG, w: 0.55 } : M.black, { r: 0.01 }); for (let k = 0; k < 3; k++) g.tube([s * (WALL + 6), y + 2.3, z - 2 + k * 2], [s * (WALL + 6.1), y + 5.2, z - 2 + k * 2], 0.018, M.black, 5); }
    for (const dz of [-5, 5]) if (hs(n + dz) > 0.4) posts.officers.push([s * (WALL + 0.8), y, z + dz, -s * Math.PI / 2 + hs(dz + n) - 0.5]); });
  // the stub of salt the cutters left standing: the bridge ends on it
  for (const [ax, sg] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) sheet(g, (u, v) => { const a = (u * 2 - 1) * 5.6, y = FLOOR - 0.4 + v * (0 - FLOOR + 0.3), b = 5.6 + (1 - v) * 0.9; return ax === 'x' ? warp(sg * b, y, 103.6 + a * (b / 5.6), 0.5, v > 0.94 ? 0 : 0.4) : warp(a * (b / 5.6), y, 103.6 + sg * b, 0.5, v > 0.94 ? 0 : 0.4); }, 16, 14, SALT, 103.6, ax === 'x' ? [sg * 20, -4, 103.6] : [0, -4, 103.6 + sg * 20]); sheet(g, (u, v) => [(u * 2 - 1) * 5.9, -0.06 + hs(u * 31 + v * 17) * 0.02, 103.6 + (v * 2 - 1) * 5.9], 12, 12, SALTF, 103.6, [0, 5, 103.6]);
  for (const s of [-1, 1]) { gc.box(s * 3.6, 1.3, 106.2, 2.9, 2.6, 4.6, OLIVE, { r: 0.04 }); for (let k = 0; k < 9; k++) g.box(s * 3.6 + (k - 4) * 0.32, 1.3, 103.88, 0.08, 2.4, 0.03, OLIVE, { r: 0.005 }); g.box(s * 2.12, 1.6, 106, 0.04, 0.7, 2.2, M.lampG.c ? { ...M.lampG, w: 0.9 } : M.black, { r: 0.01 }); bags(g, [[s * 1.8, -0.03, 98.9], [s * 4.6, -0.03, 98.9]], 6); g.at(s * 3.1, 0, 99.9, Math.PI); heavyGun(g); g.at(); posts.mg.push([s * 3.1, 0, 100.7, Math.PI]); posts.search.push([s * 4.4, 3.6, 104.4]); }
  root.add(g.build(mat), gc.build(mat, { cast: true }));
  const dyn = (f, cast = true) => { const k = new Geo(1e5); f(k); const o = k.build(mat, { cast, dynamic: true }); root.add(o); return o; }, share = (f) => { const k = new Geo(1e5); f(k); const o = k.build(mat, { dynamic: true }); return () => { const q = new THREE.Group(); o.children.forEach((c) => q.add(new THREE.Mesh(c.geometry, mat))); root.add(q); return q; }; };
  const mkBody = share((k) => carrier(k)), mkTur = share(turret), mkSen = share(sentry), mkSea = share(searchlight), mkTruck = share(truck);
  const carriers = posts.carriers.map(([x, y, z, yaw]) => { const o = mkBody(), t = mkTur(); o.position.set(x, y, z); o.rotation.y = yaw; t.position.set(x - Math.sin(yaw) * 0.35, y + 2.24, z - Math.cos(yaw) * 0.35); return { o, t, x, z, yaw }; });
  const hang = (mk, list) => list.map(([x, y, z]) => { const o = mk(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; return { o, x, y, z }; }), sentries = hang(mkSen, posts.sentry), lampsHeads = hang(mkSea, posts.search);
  const trucks = [0, 1, 2, 3].map((i) => { const o = mkTruck(); o.position.set(21.7, LOW, 14 + i * 27); o.rotation.y = Math.PI; return o; });
  const crane = { bridge: dyn(hoist.bridge, false), trolley: dyn(hoist.trolley, false), cable: dyn(hoist.cable, false), cage: dyn(hoist.cage), flapA: dyn((k) => k.box(0.75, 0, 0, 1.5, 0.05, 2.2, M.steelD, { r: 0.005, bz: 0 }), false), flapB: dyn((k) => k.box(-0.75, 0, 0, 1.5, 0.05, 2.2, M.steelD, { r: 0.005, bz: 0 }), false) };
  return { root, mat, noise, posts, carriers, sentries, lampsHeads, trucks, crane };
}
