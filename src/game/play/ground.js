// Where bodies and the camera may be in the drift: a bending tube with things standing in it.
import { cx, yawAt, CELLS } from '../mine/drift.js';
import { halfW, roof, UP, AIR } from '../mine/line.js';
import { smooth } from '../actor/ik.js';
const OPEN = CELLS.filter((c) => c.open);
export const SQ = { z0: 30.7, z1: 38.75, lane: 1.89 };                  // the shoulder's width beside the carrier
const SLIP = [[27.5, 1.2], [29.5, 1.75], [30.3, 1.86], [36.3, 1.84], [37.1, 1.60], [38.62, 1.60], [38.98, 1.12], [39.2, 0.66], [39.8, 0.42], [42, 0.2]];   // beside the carrier, then between its tail and the screen
const WIDE = [[27.5, 1.2], [29.5, 1.75], [30.3, 1.86], [32.6, 1.80], [33.6, 1.72], [36.3, 1.78], [37.1, 1.65], [37.8, 1.63], [38.2, 1.69], [38.6, 1.78], [38.95, 1.45], [39.2, 1.0], [39.6, 0.66], [42, 0.2]];   // the same for the lens: it takes the corners wider, so that the steel does not come between
export class Ground {
  constructor(lv, up) { this.lv = lv; this.up = up; this.lift = 0; this.shut = true; this.zMax = 69.4; this.extra = []; }
  // how far the real rock stands from the middle at the height of a hand and of a head, read from the walls themselves
  measure(root) {
    const N = 352, T = this.wall = [0, 1].map(() => [0, 1].map(() => new Float32Array(N).fill(2.44))); root.updateMatrixWorld(true);
    root.traverse((o) => { const P = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position; if (!P || o.userData.noWall) return; const a = P.array, e = o.matrixWorld.elements, same = Math.abs(e[0] - 1) + Math.abs(e[12]) + Math.abs(e[13]) + Math.abs(e[14]) < 1e-6; if (!same) return; for (let i = 0; i < a.length; i += 3) { const y = a[i + 1]; if (y < 0.9 || y > 2.1) continue; const z = a[i + 2]; if (z < 3.5 || z > 70) continue; const d = a[i] - cx(z), k = Math.abs(d); if (k < 1.86 || k > 2.44) continue; const b = T[y < 1.45 ? 0 : 1][d > 0 ? 0 : 1], j = Math.round(z * 5); if (k < b[j]) b[j] = k; } });
  }
  // inner face of the rock on a side (+1: left, +x), hand or head height
  face(z, side, head = 1) { const T = this.wall; if (!T || z < 0) return 2.44; const b = T[head][side > 0 ? 0 : 1], f = Math.max(0, Math.min(350, z * 5)), j = Math.floor(f); const w = Math.min(b[j], b[j + 1]), m = this.me; if (m && Math.abs(z - m.z) < 0.6) { const o = m.x - cx(m.z); if (o * side > 0) return Math.max(w, Math.min(2.44, Math.abs(o) + 0.16)); } return w; }   // where the player can stand there is room to look from
  squeeze(z) { return smooth(SQ.z0 - 0.35, SQ.z0 + 0.25, z) * (1 - smooth(SQ.z1 - 0.25, SQ.z1 + 0.35, z)); }
  axis(z) { return yawAt(z); }
  // the line a body takes through the squeeze, metres from the middle
  slip(z, S = SLIP) { let i = 0; while (i < S.length - 2 && z > S[i + 1][0]) i++; const a = S[i], b = S[i + 1]; return cx(z) + a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); }
  // how much the gap leads the feet of somebody at p who goes `to` (+1: towards +z), and the place they are led to
  lead(p, to, out) {
    if (p.z < 29.6 || p.z > 40.6) return 0; let D = 9, zn = p.z; for (let z = p.z - 0.9; z <= p.z + 0.9; z += 0.1) { const d = Math.hypot(this.slip(z) - p.x, z - p.z); if (d < D) { D = d; zn = z; } }
    out.z = zn + to * 0.34; out.x = this.slip(out.z); return smooth(SQ.z0 - 0.3, SQ.z0 + 0.3, zn) * (1 - smooth(39.3, 39.8, zn)) * (1 - smooth(0.45, 0.85, D));
  }
  // the place L metres back on the way through, coming from the side `to` (+1: he goes towards +z)
  trail(p, L, to, out) { let x = p.x, z = p.z, l = 0; for (let i = 0; i < 90 && l < L; i++) { const z1 = z - to * 0.04, x1 = x + Math.max(-0.05, Math.min(0.05, this.slip(z1, WIDE) - x)); l += Math.hypot(x1 - x, z1 - z); x = x1; z = z1; } out.x = x; out.z = z; return out; }
  solids(z) { return z < AIR ? this.up.air.solid : z < 0 ? this.up.solid : this.lv.solid; }
  // pushes p out of everything; returns the last surface normal touched, or null
  resolve(p, r, out, mine = true) {   // mine: the unseen stops in the story hold the player only
    let hit = null; const put = (nx, nz, d) => { p.x += nx * d; p.z += nz * d; hit = out; out.x = nx; out.z = nz; };
    for (let it = 0; it < 3; it++) {
      for (const [x, z, hx, hz, yaw] of this.solids(p.z)) if (hx > 0 && Math.abs(p.z - z) < 7) this.box(p, r, x, z, hx, hz, yaw, put);
      if (p.z < 0) { const a = yawAt(p.z), d = p.x - cx(p.z), lim = halfW(p.z) - 0.34 - r; if (d > lim) put(-Math.cos(a), Math.sin(a), d - lim); else if (d < -lim) put(Math.cos(a), -Math.sin(a), -lim - d); if (p.z > -1.8) put(0, -1, p.z + 1.8); if (this.shut && p.z > AIR) { const q = UP + 2.86; if (p.z < q && p.z > UP + 2.5 - r) put(0, -1, p.z - UP - 2.5 + r); else if (p.z >= q && p.z < q + 0.16 + r) put(0, 1, q + 0.16 + r - p.z); } if (mine && this.zMin !== undefined && p.z < this.zMin) put(0, 1, this.zMin - p.z); if (mine && this.zTop !== undefined && p.z > this.zTop) put(0, -1, p.z - this.zTop); continue; }
      for (const o of this.extra) this.box(p, r, ...o, put); if (p.z < 8 && this.lv.cell.room(p, r, mine, put)) continue;
      const c = cx(p.z), a = yawAt(p.z), d = p.x - c; let lim = 2.33 - r, l2 = lim; for (const o of OPEN) { const k = 1 - smooth(1.75, 2.25, Math.abs(p.z - o.z)); if (k > 0) { if (o.s > 0) lim = Math.min(lim, 2.33 - r - k * 0.62); else l2 = Math.min(l2, 2.33 - r - k * 0.62); } }
      if (d > lim) put(-Math.cos(a), Math.sin(a), d - lim); else if (d < -l2) put(Math.cos(a), -Math.sin(a), -l2 - d);
      if (this.shut && p.z > 2.5 - r) put(0, -1, p.z - 2.5 + r); if (mine && p.z > this.zMax) put(0, -1, p.z - this.zMax); if (mine && this.zLow !== undefined && p.z < this.zLow) put(0, 1, this.zLow - p.z);
    }
    return hit;
  }
  box(p, r, x, z, hx, hz, yaw, put) {
    const s = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - x, dz = p.z - z, lx = dx * c - dz * s, lz = dx * s + dz * c, ax = Math.abs(lx) - hx, az = Math.abs(lz) - hz; if (ax >= r || az >= r) return;
    let nx, nz, d; if (ax > 0 && az > 0) { const l = Math.hypot(ax, az); if (l >= r) return; nx = Math.sign(lx) * ax / l; nz = Math.sign(lz) * az / l; d = r - l; } else if (ax > az) { nx = Math.sign(lx) || 1; nz = 0; d = r - ax; } else { nx = 0; nz = Math.sign(lz) || 1; d = r - az; }
    put(nx * c + nz * s, -nx * s + nz * c, d);
  }
  // where the story ends the way for now he is not stopped by nothing at all in full stride: he slows down to it
  upTo(b, wz) {
    const z = b.pos.z, A = z < 0, lo = A ? this.zMin : this.zLow, hi = A ? this.zTop : this.zMax, most = (d) => Math.max(0, d < 0.06 ? 0 : Math.sqrt(2 * 5 * (d - 0.06)) * smooth(0.06, 0.4, d));
    if (wz < 0 && lo !== undefined) wz = -Math.min(-wz, most(z - lo)); else if (wz > 0 && hi !== undefined) wz = Math.min(wz, most(hi - z)); return wz;
  }
  // he sees what he is about to walk into: the last steps to it are slower, whether it is a wall or somebody
  ease(b, dt, r, others) {
    const p = b.pos, slow = (nx, nz, gap, own, least) => { const d = -(b.vel.x * nx + b.vel.z * nz) - own, lim = Math.sqrt(12 * Math.max(0, gap)) + least; if (d > lim) { const k = Math.min(d - lim, 13 * dt); for (const v of b.wish ? [b.vel, b.wish] : [b.vel]) { v.x += nx * k; v.z += nz * k; } } };
    for (const o of others) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz), R = r + (o.radius ?? 0.24), v = o.b?.vel; if (d < R + 0.55 && d > 1e-4) slow(dx / d, dz / d, d - R, v ? -Math.max(0, -(v.x * dx + v.z * dz) / d) : 0, 0.10); }
    if (!b.mine || Math.hypot(b.vel.x, b.vel.z) < 0.4 || (p.z > SQ.z0 + 0.5 && this.squeeze(p.z) > 0.01)) return; const q = Q; q.x = p.x; q.z = p.z; const h = this.resolve(q, r + 0.30, N2, !!b.mine); if (h) { const e = Math.hypot(q.x - p.x, q.z - p.z), nx = (q.x - p.x) / e, nz = (q.z - p.z) / e; if (e > 1e-4 && -(b.vel.x * nx + b.vel.z * nz) > 0.75 * Math.hypot(b.vel.x, b.vel.z)) slow(nx, nz, 0.30 - e, 0, 0.30); }   // what he only brushes past does not hold him up
  }
  move(b, dt, r, others) {
    const p = b.pos, n = N; if (b.al && others.length) this.ease(b, dt, r, others); p.x += b.vel.x * dt; p.z += b.vel.z * dt; const x0 = p.x, z0 = p.z;
    for (const o of others) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz), R = r + (o.radius ?? 0.24); if (d < R && d > 1e-4) { const k = (R - d) * 0.6; p.x += dx / d * k; p.z += dz / d * k; stop(b, dx / d, dz / d, 0.85); o.shoved?.(-dx / d * (R - d), -dz / d * (R - d)); } }
    const h = this.resolve(p, r, n, !!b.mine), ex = p.x - x0, ez = p.z - z0, e = Math.hypot(ex, ez), most = (1.1 + Math.hypot(b.vel.x, b.vel.z)) * dt; if (e > most) { p.x = x0 + ex * most / e; p.z = z0 + ez * most / e; const v = Math.min(1.0, e * 5) / e; b.vel.x = ex * v; b.vel.z = ez * v; if (b.wish) { b.wish.x = b.vel.x; b.wish.z = b.vel.z; } return; }   // somebody who was put too close to a wall walks out of it
    if (h) stop(b, h.x, h.z, 1);
  }
  // what stands near here, in slices of half a metre: made once a step by the camera, which asks thousands of times
  sift(z) {
    const S = this.sl ||= { z: 0, L: null, n: -1, b: Array.from({ length: 24 }, () => []) }, L = S.L = this.solids(z); S.z = z - 6; S.n = L.length; for (const q of S.b) q.length = 0;
    for (const o of L) { const R = Math.hypot(o[2], o[3]) + 0.36, i0 = Math.max(0, Math.floor((o[1] - R - S.z) * 2)), i1 = Math.min(23, Math.floor((o[1] + R - S.z) * 2)); for (let i = i0; i <= i1; i++) S.b[i].push(o); }
  }
  near(L, z, r) { const S = this.sl; if (!S || S.L !== L || S.n !== L.length || r > 0.3) return L; const i = Math.floor((z - S.z) * 2); return i >= 0 && i < 24 ? S.b[i] : L; }
  // is a point of the given size buried in something the camera must not enter?
  solidAt(x, y, z, r) {
    if (z < AIR) { // the air plant: lower roofs, things overhead
      const A = this.up.air, top = roof(z) - (z < -91 ? 0.14 : 0.30), u = Math.abs(x - cx(z)); if (y < 0.06 + r || y > top - r || u > halfW(z) - (z < -91 ? 0.16 : 0.20) - Math.max(0, y - top + 0.5) * 0.35 - r || z > AIR - 0.3 - r) return true;
      for (const [X, Z, hx, hz, yaw, h] of this.near(A.solid, z, r)) { if (h < 1.0 || y > h + r || Math.abs(z - Z) > 6.5) continue; const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - X, dz = z - Z; if (Math.abs(dx * c - dz * s) < hx + r && Math.abs(dx * s + dz * c) < hz + r) return true; }
      for (const [X, Z, hx, hz, , y0, y1] of A.over) if (y > y0 - r && y < y1 + r && Math.abs(x - X) < hx + r && Math.abs(z - Z) < hz + r) return true; return false;
    }
    if (z < 0) { if (z < UP + 2.7) { y -= this.lift; if (z < UP + 0.5 + r) return true; } if (y < 0.06 + r || y > roof(z) - 0.34 - r || z > -1.6 - r) return true; const u = Math.abs(x - cx(z)); if (u > halfW(z) - 0.20 - Math.max(0, y - roof(z) + 0.9) * 0.35 - r) return true; if (x - cx(z) > 0.46 - r && x - cx(z) < 1.04 + r && y > roof(z) - 0.66 - r) return true; if (typeof this.hose?.torn === 'number' && Math.abs(x - cx(z) - 0.75) < 0.20 + r) { const d = roof(z) - 0.35 - y; if (d > 0 && d < 1.85) for (const q of [-1, 1]) if (Math.abs(z - this.hose.torn - q * (1.9 - d * 0.33)) < 0.18 + r) return true; } for (const [X, Z, hx, hz, yaw, h] of this.near(this.up.solid, z, r)) { if (h < 1.0 || y > h + r || Math.abs(z - Z) > 6.5) continue; const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - X, dz = z - Z; if (Math.abs(dx * c - dz * s) < hx + r && Math.abs(dx * s + dz * c) < hz + r) { if (h === 2.4) continue; return true; } } return false; }
    if (this.staged && z < 8 && this.lv.cell.within(x, y, z, r)) return false; if (z < 2.75) y -= this.lift;
    if (y < 0.06 + r || y > 2.95 - r || z < 0.5 + r || z > 69.5) return true; const d = Math.abs(x - cx(z)), lim = Math.min(2.44, y > 0.9 && y < 2.3 ? this.face(z, x - cx(z), y < 1.3 ? 0 : 1) : 2.44) - Math.max(0, y - 2.3) * 0.4; if (d > lim - r) return true;
    if (x - cx(z) > 0.42 - r && x - cx(z) < 1.08 + r && y > 2.52 - 0.24 * (z < 31 ? this.lv.stale.k : 0) - r) return true;                           // the air duct
    for (const [X, Z, hx, hz, yaw, h] of this.near(this.lv.solid, z, r)) { if (h < 1.0 || y > h + r) continue; const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - X, dz = z - Z; if (Math.abs(dx * c - dz * s) < hx + r && Math.abs(dx * s + dz * c) < hz + r) { if (hx > 0.15 && hz > 0.15) return true; } }
    return false;
  }
  // posts and props: too thin to stop the camera arm, too thick to look through
  posts(z) { const L = this.solids(z), C = this.pc ||= new Map(); let P = C.get(L); if (!P || P.n !== L.length) { P = L.filter((q) => q[5] >= 1.2 && q[2] <= 0.15 && q[3] <= 0.15 && q[2] > 0); P.n = L.length; C.set(L, P); } return P; }
  thin(x, y, z, r) { for (const [X, Z, hx, hz, , h] of this.posts(z)) if (Math.abs(z - Z) < 0.6 && Math.hypot(x - X, z - Z) < Math.max(hx, hz) + r && y < h + r) return true; return false; }
  aside(p, r) { for (const [X, Z, hx, hz, , h] of this.posts(p.z)) { const dx = p.x - X, dz = p.z - Z, d = Math.hypot(dx, dz), m = Math.max(hx, hz) + r; if (d < m && d > 1e-4 && p.y < h) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); } } }
  ray(o, d, L, r) { if (this.solidAt(o.x, o.y, o.z, 0.02)) return L * 0.3; for (let t = 0; t < L; t += 0.045) { const k = Math.min(r, 0.03 + t * 0.6); if (this.solidAt(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, k)) return Math.max(0, t - 0.045); } return L; }
}
const N = { x: 0, z: 0 }, N2 = { x: 0, z: 0 }, Q = { x: 0, z: 0 };
// nobody goes on walking on the spot against a wall or against somebody: what goes into it is taken out of his speed, and out of where he leans
function stop(b, nx, nz, k) { for (const v of b.wish ? [b.vel, b.wish] : [b.vel]) { const d = v.x * nx + v.z * nz; if (d < 0) { v.x -= nx * d * k; v.z -= nz * d * k; } } }
