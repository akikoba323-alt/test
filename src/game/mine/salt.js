// The deep level of an old salt mine. Rooms cut square into banded rock salt stand in two tiers around
// a long open pit, like the boxes of an arena. Everything is swept sheets pushed through one shared
// warp field, so neighbouring pieces stay closed however rough the cutting looks.
import * as THREE from 'three';
import { noise3 } from '../../core/rng.js';

export const BAY = 24, BAYS = 8, LEN = BAY * BAYS, PITW = 16, WALL = 24, BACK = 37, FLOOR = -9.5, LOW = -3.8, HIGH = 4.6, MID = 3.6, TOP = 13.2, ROOF = 18.4;
export const SALT = { c: [0.46, 0.435, 0.40], r: 0.62, m: 0, k: 12, w: 0.5 }, SALTF = { c: [0.34, 0.32, 0.29], r: 0.8, m: 0, k: 12, w: 1 }, SLUSH = { c: [0.038, 0.031, 0.025], r: 0.5, m: 0, k: 8, w: 1 };
const n3 = (x, y, z, s) => noise3(x + s * 17.3, y - s * 9.1, z + s * 5.7);
export function warp(x, y, z, k = 1, ky = 0.55) {
  const a = (s) => n3(x * 0.085, y * 0.10, z * 0.085, s) * 0.42 + n3(x * 0.55, y * 0.75, z * 0.55, s + 3) * 0.13;
  return [x + a(0) * k, y + a(1) * k * ky, z + a(2) * k];
}
// a grid of points f(u, v), smooth normals turned toward `see`
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
export function sheet(g, f, nu, nv, m, bz, see, skip) {
  const b = g.bucket(bz), P = [], id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
  const at = (i, j) => P[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))], c = at(nu >> 1, nv >> 1); let flip = 0;
  const nrm = (i, j) => { const e = 0.004, u = i / nu, v = j / nv, p = f(Math.max(0, u - e), v), q = f(Math.min(1, u + e), v), r = f(u, Math.max(0, v - e)), s = f(u, Math.min(1, v + e)); A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); B.set(s[0] - r[0], s[1] - r[1], s[2] - r[2]); N.crossVectors(A, B); const l = N.length(); return l > 1e-9 ? N.divideScalar(l) : N.set(0, 1, 0); };
  nrm(nu >> 1, nv >> 1); flip = N.x * (see[0] - c[0]) + N.y * (see[1] - c[1]) + N.z * (see[2] - c[2]) < 0 ? -1 : 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j); nrm(i, j).multiplyScalar(flip); id.push(g.push(b, p[0], p[1], p[2], N.x, N.y, N.z, m)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (skip) { const p = at(i, j), t = at(i + 1, j + 1); if (skip((p[0] + t[0]) / 2, (p[1] + t[1]) / 2, (p[2] + t[2]) / 2)) continue; } const a = id[j * (nu + 1) + i], q = id[j * (nu + 1) + i + 1], r = id[(j + 1) * (nu + 1) + i + 1], s = id[(j + 1) * (nu + 1) + i]; if (flip > 0) b.i.push(a, q, r, a, r, s); else b.i.push(a, r, q, a, s, r); }
}
const sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
export const ROOMS = []; // {s, z, tier, y, h}
for (let i = 0; i < BAYS; i++) for (const s of [-1, 1]) for (const tier of [0, 1]) ROOMS.push({ s, i, z: BAY * (i + 0.5), tier, y: tier ? HIGH : LOW, h: tier ? 6.8 : 6.0, hw: 7.3 });

export function cavern(g) {
  for (const r of ROOMS) {
    const { s, z, tier } = r, y0 = tier ? MID : LOW, y1 = tier ? TOP : MID, cy = r.y + r.h / 2, see = [0, cy + 1, z];
    const out = (t) => { const a = t * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [cy + sp(q, 0.20) * r.h / 2, z + sp(c, 0.20) * r.hw]; };
    const rim = (t) => { const a = t * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(q)); return [(y0 + y1) / 2 + q * k * (y1 - y0) / 2, z + c * k * BAY / 2]; };
    const flat = (y) => (Math.abs(y - r.y) < 0.35 ? 0.12 : 1); // floors stay level enough to stand on
    sheet(g, (u, v) => { const a = out(u), b = rim(u), y = a[0] + (b[0] - a[0]) * v, Z = a[1] + (b[1] - a[1]) * v; return warp(s * WALL, y, Z, 1, 0.55 * flat(y)); }, 64, 7, SALT, z, see); const inr = [s * (WALL + 6), cy, z];
    sheet(g, (u, v) => { const a = out(u), t = 1 - Math.sin(v * 3.14) * 0.03; return warp(s * (WALL + (BACK - WALL) * v), a[0] * t + cy * (1 - t), a[1], 1, 0.55 * flat(a[0])); }, 64, 12, SALT, z, inr);
    sheet(g, (u, v) => { const a = out(u); return warp(s * BACK, cy + (a[0] - cy) * v, z + (a[1] - z) * v, 1, 0.55); }, 64, 6, SALT, z, inr);
  }
  for (let i = 0; i < BAYS; i++) {
    const z0 = i * BAY, zc = z0 + BAY / 2;
    sheet(g, (u, v) => { const x = (u * 2 - 1) * WALL; return warp(x, TOP + (ROOF - TOP) * (1 - Math.abs(x / WALL) ** 9), z0 + v * BAY, 1); }, 44, 22, SALT, zc, [0, 0, zc]);
    sheet(g, (u, v) => { const x = (u * 2 - 1) * (PITW + 0.6), z = z0 + v * BAY; return [x, FLOOR + n3(x * 0.3, 1, z * 0.3, 7) * 0.22, z]; }, 30, 22, SLUSH, zc, [0, 9, zc]);
    for (const s of [-1, 1]) {
      sheet(g, (u, v) => { const z = z0 + v * BAY, y = FLOOR - 0.3 + u * (LOW - FLOOR + 0.3), step = Math.floor((y - FLOOR) / 1.42) * 0.16; return warp(s * (PITW + step), y, z, 0.62, u > 0.96 ? 0.04 : 0.4); }, 20, 24, SALT, zc, [0, -4, zc]);
      sheet(g, (u, v) => { const z = z0 + v * BAY, x = PITW + 0.5 + u * (WALL - PITW); return [s * x + n3(x * 0.1, 2, z * 0.1, 1) * (u < 0.05 ? 0.5 : 0), LOW + n3(x * 0.5, 3, z * 0.5, 9) * 0.05, z]; }, 12, 24, SALTF, zc, [s * 20, 9, zc]);
    }
  }
  for (const [z, e] of [[0, 1], [LEN, -1]]) sheet(g, (u, v) => { const x = (u * 2 - 1) * (WALL + 2); return warp(x, FLOOR - 0.5 + v * (ROOF - FLOOR + 2), z, 0.9); }, 44, 30, SALT, z + e * 0.5, [0, 0, z + e * 20]);
}
