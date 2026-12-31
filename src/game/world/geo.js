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
  lampW: { c: [0.86, 1, 0.95], r: 1, m: 0, k: 4, w: 9 }, lampS: { c: [1, 0.5, 0.15], r: 1, m: 0, k: 4, w: 13 }, lampR: { c: [1, 0.05, 0.03], r: 1, m: 0, k: 4, w: 6 }, lampF: { c: [0.8, 0.96, 1], r: 1, m: 0, k: 4, w: 14 },
};

export class Geo {
  constructor(chunk = 24) { this.chunk = chunk; this.map = new Map(); }
  bucket(z) {
    const k = Math.floor(z / this.chunk);
    if (!this.map.has(k)) this.map.set(k, { p: [], n: [], c: [], s: [], i: [] });
    return this.map.get(k);
  }
  push(b, x, y, z, nx, ny, nz, m) { b.p.push(x, y, z); b.n.push(nx, ny, nz); b.c.push(m.c[0], m.c[1], m.c[2]); b.s.push(m.r, m.m, m.k, m.w); return b.p.length / 3 - 1; }
  // chamfered box; rot = Euler radians or quaternion
  box(cx, cy, cz, sx, sy, sz, m, o = {}) {
    const b = this.bucket(o.bz ?? cz), hx = sx / 2, hy = sy / 2, hz = sz / 2, r = Math.min(o.r ?? 0.008, hx * 0.8, hy * 0.8, hz * 0.8);
    if (o.q) Q.copy(o.q); else if (o.rot) Q.setFromEuler(new THREE.Euler(o.rot[0], o.rot[1], o.rot[2])); else Q.identity();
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
  tube(a, b2, r, m, seg = 8, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b2), d = B.clone().sub(A), L = d.length(); d.divideScalar(L);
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
  path(pts, r, m, seg = 8, o = {}) { for (let i = 0; i < pts.length - 1; i++) this.tube(pts[i], pts[i + 1], r, m, seg, { caps: false, ...o }); return this; }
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
