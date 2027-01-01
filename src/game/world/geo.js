// Mesh accumulator for the set: chamfered boxes, tubes, bars and swept profiles with per-vertex
// colour and surface parameters, merged into chunks along the tunnel so they can be culled.
import * as THREE from 'three';

const Q = new THREE.Quaternion(), M = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), UPv = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1, 1, 1);
export const rgb = (r, g, b) => [Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2)];
// surface kinds: 0 concrete, 1 painted steel, 2 bare/galvanised steel, 3 rubber/fabric, 4 lamp (emissive), 5 rock
export const MAT = {
  concrete: { c: rgb(118, 117, 112), r: 0.9, m: 0, k: 0, w: 0.5 }, concreteD: { c: rgb(84, 84, 80), r: 0.92, m: 0, k: 0, w: 0.7 },
  wallpaint: { c: rgb(104, 122, 112), r: 0.62, m: 0, k: 0, w: 0.6 }, wallTop: { c: rgb(166, 165, 152), r: 0.75, m: 0, k: 0, w: 0.5 },
  steel: { c: rgb(120, 124, 126), r: 0.42, m: 0.85, k: 2, w: 0.4 }, steelD: { c: rgb(70, 72, 73), r: 0.5, m: 0.8, k: 2, w: 0.55 },
  yellow: { c: rgb(196, 148, 30), r: 0.48, m: 0.1, k: 1, w: 0.55 }, red: { c: rgb(150, 34, 24), r: 0.5, m: 0.1, k: 1, w: 0.45 }, grey: { c: rgb(92, 97, 98), r: 0.55, m: 0.15, k: 1, w: 0.5 },
  green: { c: rgb(62, 74, 58), r: 0.62, m: 0.1, k: 1, w: 0.5 }, white: { c: rgb(190, 188, 178), r: 0.55, m: 0, k: 1, w: 0.4 }, black: { c: rgb(24, 24, 25), r: 0.7, m: 0, k: 3, w: 0.3 },
  duct: { c: rgb(172, 128, 40), r: 0.72, m: 0, k: 3, w: 0.6 }, canvas: { c: rgb(76, 80, 62), r: 0.95, m: 0, k: 3, w: 0.6 }, blue: { c: rgb(40, 74, 104), r: 0.5, m: 0.1, k: 1, w: 0.4 },
  rock: { c: [0.118, 0.110, 0.100], r: 0.9, m: 0, k: 5, w: 1 }, floor: { c: rgb(98, 95, 88), r: 0.7, m: 0, k: 6, w: 0.7 }, plaster: { c: rgb(190, 188, 178), r: 0.8, m: 0, k: 7, w: 0.4 }, mud: { c: [0.050, 0.041, 0.030], r: 0.7, m: 0, k: 8, w: 1 }, tread: { c: rgb(118, 120, 120), r: 0.45, m: 0.75, k: 9, w: 0.7 }, shot: { c: rgb(112, 110, 104), r: 0.9, m: 0, k: 11, w: 0.8 },
  armour: { c: rgb(58, 62, 52), r: 0.62, m: 0.15, k: 1, w: 0.5 }, gun: { c: rgb(34, 35, 36), r: 0.42, m: 0.6, k: 2, w: 0.15 }, sand: { c: rgb(116, 106, 82), r: 0.95, m: 0, k: 3, w: 0.7 }, tyre: { c: rgb(22, 22, 22), r: 0.85, m: 0, k: 3, w: 0.6 }, optic: { c: [0.012, 0.018, 0.022], r: 0.06, m: 0, k: 10, w: 0.2 }, lampB: { c: [0.55, 0.8, 1], r: 1, m: 0, k: 4, w: 3 }, lampG: { c: [1, 0.78, 0.46], r: 1, m: 0, k: 4, w: 5 },
  lampW: { c: [0.86, 1, 0.95], r: 1, m: 0, k: 4, w: 9 }, lampS: { c: [1, 0.5, 0.15], r: 1, m: 0, k: 4, w: 13 }, lampR: { c: [1, 0.05, 0.03], r: 1, m: 0, k: 4, w: 6 }, lampF: { c: [0.8, 0.96, 1], r: 1, m: 0, k: 4, w: 14 },
};

const t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
export class Geo {
  constructor(chunk = 24) { this.chunk = chunk; this.map = new Map(); }
  bucket(z) { if (this.bz != null) z = this.bz;
    const k = Math.floor(z / this.chunk);
    if (!this.map.has(k)) this.map.set(k, { p: [], n: [], c: [], s: [], i: [] });
    return this.map.get(k);
  }
  // everything built until the next call is placed by this transform
  at(x = 0, y = 0, z = 0, yaw = 0, pitch = 0) { this.T = arguments.length ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')).setPosition(x, y, z) : null; this.bz = arguments.length ? z : null; return this; }
  // any eight-cornered block (corner bits x, y, z) with bevelled edges
  hex(P, m, o = {}) {
    const b = this.bucket(o.bz ?? P.reduce((a, q) => a + q[2], 0) / 8), r = o.r ?? 0.012, C = P.map((q) => new THREE.Vector3(...q)), mid = C.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(8), id = {};
    for (let a = 0; a < 3; a++) { const o1 = 1 << ((a + 1) % 3), o2 = 1 << ((a + 2) % 3); for (const sd of [0, 1 << a]) { const A = C[sd], B = C[sd | o1], D = C[sd | o2], E = C[sd | o1 | o2], N = new THREE.Vector3().crossVectors(E.clone().sub(A), D.clone().sub(B)).normalize(), fc = A.clone().add(B).add(D).add(E).multiplyScalar(0.25); if (N.dot(fc.sub(mid)) < 0) N.negate(); for (const c of [sd, sd | o1, sd | o2, sd | o1 | o2]) { const q = C[c].clone(); for (const n2 of [o1, o2]) { const d = C[c ^ n2].clone().sub(C[c]), l = d.length(); if (l > 1e-6) q.addScaledVector(d, Math.min(r / l, 0.45)); } id[a * 8 + c] = this.push(b, q.x, q.y, q.z, N.x, N.y, N.z, m); } } }
    this.weld(b, id); return this;
  }
  weld(b, id) {
    const quad = (p, q, s, t, f) => { if (f) b.i.push(p, s, q, p, t, s); else b.i.push(p, q, s, p, s, t); }, X = (a, c) => id[a * 8 + c];
    quad(X(0, 0), X(0, 4), X(0, 6), X(0, 2)); quad(X(0, 1), X(0, 3), X(0, 7), X(0, 5)); quad(X(1, 0), X(1, 1), X(1, 5), X(1, 4)); quad(X(1, 2), X(1, 6), X(1, 7), X(1, 3)); quad(X(2, 0), X(2, 2), X(2, 3), X(2, 1)); quad(X(2, 4), X(2, 5), X(2, 7), X(2, 6));
    for (const [a1, a2, bit, s1, s2] of [[1, 2, 1, 2, 4], [0, 2, 2, 1, 4], [0, 1, 4, 1, 2]]) for (const i of [0, 1]) for (const j of [0, 1]) { const e = i * s1 + j * s2; quad(X(a1, e), X(a1, e + bit), X(a2, e + bit), X(a2, e), ((i ^ j) === 0) !== (bit === 2)); }
    for (let c = 0; c < 8; c++) { const f = ((c & 1) ^ ((c >> 1) & 1) ^ ((c >> 2) & 1)) === 0; if (f) b.i.push(X(0, c), X(1, c), X(2, c)); else b.i.push(X(0, c), X(2, c), X(1, c)); }
  }
  // loft between two sections across z: [z, yBottom, yTop, halfBottom, halfTop], optional centre x
  loft(a, b, m, o = {}) { const x = o.x ?? 0, P = []; for (let c = 0; c < 8; c++) { const s = c & 4 ? b : a, sx = c & 1 ? 1 : -1, top = c & 2; P.push([x + sx * (top ? s[4] : s[3]), top ? s[2] : s[1], s[0]]); } return this.hex(P, m, o); }
  push(b, x, y, z, nx, ny, nz, m) { if (this.T) { t1.set(x, y, z).applyMatrix4(this.T); t2.set(nx, ny, nz).transformDirection(this.T); x = t1.x; y = t1.y; z = t1.z; nx = t2.x; ny = t2.y; nz = t2.z; } b.p.push(x, y, z); b.n.push(nx, ny, nz); b.c.push(m.c[0], m.c[1], m.c[2]); b.s.push(m.r, m.m, m.k, m.w); return b.p.length / 3 - 1; }
  // chamfered box; rot = Euler radians or quaternion
  box(cx, cy, cz, sx, sy, sz, m, o = {}) {
    const b = this.bucket(o.bz ?? cz), hx = sx / 2, hy = sy / 2, hz = sz / 2, r = Math.min(o.r ?? 0.008, hx * 0.8, hy * 0.8, hz * 0.8);
    if (o.q) Q.copy(o.q); else if (o.rot) Q.setFromEuler(new THREE.Euler(o.rot[0], o.rot[1], o.rot[2])); else Q.identity();
    if (m.k === 13) { const l = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2; m = this.grain(m, n.set(l === 0 ? 1 : 0, l === 1 ? 1 : 0, l === 2 ? 1 : 0).applyQuaternion(Q)); }
    const id = {};
    for (let a = 0; a < 3; a++) for (let c = 0; c < 8; c++) {
      const g = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1], h = [hx, hy, hz];
      v.set(...g.map((s, k) => s * (h[k] - (k === a ? 0 : r)))).applyQuaternion(Q);
      n.set(a === 0 ? g[0] : 0, a === 1 ? g[1] : 0, a === 2 ? g[2] : 0).applyQuaternion(Q);
      id[a * 8 + c] = this.push(b, cx + v.x, cy + v.y, cz + v.z, n.x, n.y, n.z, m);
    }
    const quad = (p, q, s, t, f) => { if (f) b.i.push(p, s, q, p, t, s); else b.i.push(p, q, s, p, s, t); };
    const X = (a, c) => id[a * 8 + c];
    quad(X(0, 0), X(0, 4), X(0, 6), X(0, 2)); quad(X(0, 1), X(0, 3), X(0, 7), X(0, 5));
    quad(X(1, 0), X(1, 1), X(1, 5), X(1, 4)); quad(X(1, 2), X(1, 6), X(1, 7), X(1, 3));
    quad(X(2, 0), X(2, 2), X(2, 3), X(2, 1)); quad(X(2, 4), X(2, 5), X(2, 7), X(2, 6));
    // chamfers along x, y, z edges
    for (const [a1, a2, bit, s1, s2] of [[1, 2, 1, 2, 4], [0, 2, 2, 1, 4], [0, 1, 4, 1, 2]]) for (const i of [0, 1]) for (const j of [0, 1]) {
      const e = i * s1 + j * s2;
      quad(X(a1, e), X(a1, e + bit), X(a2, e + bit), X(a2, e), ((i ^ j) === 0) !== (bit === 2));
    }
    for (let c = 0; c < 8; c++) { const f = ((c & 1) ^ ((c >> 1) & 1) ^ ((c >> 2) & 1)) === 0; if (f) b.i.push(X(0, c), X(1, c), X(2, c)); else b.i.push(X(0, c), X(2, c), X(1, c)); }
    return this;
  }
  // cylinder / cone between two points
  // which way wood grows: along the longest side. 13 x, 15 y, 16 z
  grain(m, d) { if (this.T) d.transformDirection(this.T); const x = Math.abs(d.x), y = Math.abs(d.y), z = Math.abs(d.z); return y > x && y > z ? { ...m, k: 15 } : z > x ? { ...m, k: 16 } : m; }
  tube(a, b2, r, m, seg = 8, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b2), d = B.clone().sub(A), L = d.length(); d.divideScalar(L); if (m.k === 13) m = this.grain(m, n.copy(d));
    const b = this.bucket(o.bz ?? (A.z + B.z) / 2), r2 = o.r2 ?? r;
    const u = Math.abs(d.y) < 0.95 ? new THREE.Vector3().crossVectors(d, UPv).normalize() : new THREE.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), w = new THREE.Vector3().crossVectors(d, u);
    const base = [];
    for (let e = 0; e < 2; e++) for (let i = 0; i <= seg; i++) {
      const t = i / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), R = e ? r2 : r, P = e ? B : A;
      n.copy(u).multiplyScalar(c).addScaledVector(w, s);
      base.push(this.push(b, P.x + n.x * R, P.y + n.y * R, P.z + n.z * R, n.x, n.y, n.z, m));
    }
    const k = seg + 1;
    for (let i = 0; i < seg; i++) b.i.push(base[i], base[i + 1], base[i + k + 1], base[i], base[i + k + 1], base[i + k]);
    if (o.caps !== false) for (let e = 0; e < 2; e++) {
      const P = e ? B : A, R = e ? r2 : r, sgn = e ? 1 : -1, c0 = this.push(b, P.x, P.y, P.z, d.x * sgn, d.y * sgn, d.z * sgn, m), ring = [];
      for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2; n.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); ring.push(this.push(b, P.x + n.x * R, P.y + n.y * R, P.z + n.z * R, d.x * sgn, d.y * sgn, d.z * sgn, m)); }
      for (let i = 0; i < seg; i++) if (e) b.i.push(c0, ring[i], ring[i + 1]); else b.i.push(c0, ring[i + 1], ring[i]);
    }
    return this;
  }
  // one unbroken sweep along a line: the rings are shared, so nothing opens at the bends
  path(pts, r, m, seg = 8, o = {}) {
    const Q = pts.map((p) => new THREE.Vector3(...p)).filter((p, i, a) => !i || p.distanceToSquared(a[i - 1]) > 1e-12), N = Q.length; if (N < 2) return this; const loop = N > 3 && Q[0].distanceToSquared(Q[N - 1]) < 1e-10, D = []; for (let i = 0; i + 1 < N; i++) D.push(Q[i + 1].clone().sub(Q[i]).normalize());
    if (m.k === 13) m = this.grain(m, n.copy(D[0])); const d0 = D[0], u = Math.abs(d0.y) < 0.95 ? new THREE.Vector3().crossVectors(d0, UPv).normalize() : new THREE.Vector3(1, 0, 0).addScaledVector(d0, -d0.x).normalize(), w = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Vector3(); let prev = null, pb = null;
    for (let i = 0; i < N; i++) {
      const a = D[i ? i - 1 : loop ? N - 2 : 0], c = D[i < N - 1 ? i : loop ? 0 : N - 2]; t.copy(a).add(c); if (t.lengthSq() < 1e-6) t.copy(c); t.normalize(); u.addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u); const k = Math.max(0.5, Math.sqrt((1 + a.dot(c)) / 2)), side = q.copy(c).sub(a), sl = side.length(); if (sl > 1e-4) side.divideScalar(sl);
      const ring = (b) => { const id = []; for (let j = 0; j <= seg; j++) { const g = j / seg * Math.PI * 2; n.copy(u).multiplyScalar(Math.cos(g)).addScaledVector(w, Math.sin(g)); const e = sl > 1e-4 ? r * n.dot(side) * (1 / k - 1) : 0; id.push(this.push(b, Q[i].x + n.x * r + side.x * e, Q[i].y + n.y * r + side.y * e, Q[i].z + n.z * r + side.z * e, n.x, n.y, n.z, m)); } return id; }, link = (b, A, B) => { for (let j = 0; j < seg; j++) b.i.push(A[j], A[j + 1], B[j + 1], A[j], B[j + 1], B[j]); };
      const b = this.bucket(o.bz ?? Q[Math.min(i, N - 2)].z * 0.5 + Q[Math.min(i + 1, N - 1)].z * 0.5); if (prev) { const end = ring(pb); link(pb, prev, end); prev = b === pb ? end : ring(b); } else prev = ring(b); pb = b;
    }
    return this;
  }
  quad(a, b1, c, d, m, bz) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b1), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
    n.crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(); const N = n.clone(), b = this.bucket(bz ?? (A.z + C.z) / 2);
    const i = [A, B, C, D].map((p) => this.push(b, p.x, p.y, p.z, N.x, N.y, N.z, m));
    b.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this;
  }
  build(material, o = {}) {
    const g = new THREE.Group();
    for (const b of this.map.values()) {
      const e = new THREE.BufferGeometry();
      e.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      e.setAttribute('aCol', new THREE.Float32BufferAttribute(b.c, 3)); e.setAttribute('aSurf', new THREE.Float32BufferAttribute(b.s, 4));
      e.setIndex(b.i); e.computeBoundingSphere();
      const mesh = new THREE.Mesh(e, material); mesh.receiveShadow = true; mesh.castShadow = !!o.cast; mesh.matrixAutoUpdate = !!o.dynamic;
      g.add(mesh);
    }
    return g;
  }
}
