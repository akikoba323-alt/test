// Numbers, stripes and marks laid on surfaces from an atlas. No words in the world: meaning is carried by what people say.
import * as THREE from 'three';

export class SignSet {
  constructor(atlas) { this.R = atlas.R; this.p = []; this.n = []; this.u = []; this.i = []; this.c = []; }
  // centre, facing direction (unit, horizontal or vertical), up vector, width in metres
  add(name, x, y, z, fx, fy, fz, w, o = {}) {
    const r = this.R[name], h = o.h ?? w / r.a, F1 = new THREE.Vector3(fx, fy, fz).normalize(), U = new THREE.Vector3(...(o.up || [0, 1, 0]));
    const X = new THREE.Vector3().crossVectors(U, F1).normalize(); U.crossVectors(F1, X); const b = this.p.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.p.push(x + X.x * sx * w / 2 + U.x * sy * h / 2, y + X.y * sx * w / 2 + U.y * sy * h / 2, z + X.z * sx * w / 2 + U.z * sy * h / 2); this.n.push(F1.x, F1.y, F1.z); this.c.push(o.e ?? 1, o.e ?? 1, o.e ?? 1);
      this.u.push(sx < 0 ? r.u0 : r.u1, sy < 0 ? r.v0 : r.v1);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (this.c[0] !== undefined) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
