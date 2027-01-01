// The changing room. What hangs there is what people walk about in: the same cut of suit, the same helmets and
// boots, taken off the same bodies and left without anyone inside.
import * as THREE from 'three';
import { makeRig } from '../sculpt/rig.js';
import { qdeg } from '../sculpt/rig.js';
import { skinMaterial, TABLES } from '../render/skin.js';
import { cx, yawAt } from '../mine/line.js';

const fr = (v) => v - Math.floor(v), h1 = (n) => fr(Math.sin(n * 12.9898) * 43758.5453);
// some of the triangles of a body, by what they are made of. open: where the inside can be seen as well
function part(geo, test, open = null) {
  const A = geo.attributes.aMatA, B = geo.attributes.aMatB, P = geo.attributes.position, I = geo.index.array, out = [], w = (v) => [A.getX(v), A.getY(v), A.getZ(v), A.getW(v), B.getX(v), B.getY(v), B.getZ(v), B.getW(v)];
  const ok = new Map(), is = (v) => { let r = ok.get(v); if (r === undefined) ok.set(v, r = test(w(v), P.getX(v), P.getY(v), P.getZ(v))); return r; }; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; if (!is(a) || !is(b) || !is(c)) continue; out.push(a, b, c); if (open && open(P.getX(a), P.getY(a))) out.push(a, c, b); }
  const g = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new THREE.BufferAttribute(new (I.constructor)(out), 1)); for (const i of out) box.expandByPoint(v.fromBufferAttribute(P, i)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return g;
}
const still = (pose) => { const r = makeRig(), s = new THREE.Skeleton(r.bones); if (pose) { for (const b of r.bones) b.quaternion.identity(); pose(r.by); } r.bones[0].updateMatrixWorld(true); return s; };
const kit = (suit, hat, no) => { const t = TABLES.jonah.slice(); t.who = { ...TABLES.jonah.who, suit, hat, no }; return t; };

export function hangSuits(root, geo, noise) {
  const far = geo.userData.far || geo, cloth = part(far, (w, x, y) => w[1] + w[3] > 0.55 && y < 1.585, (x, y) => y > 1.34 || y < 0.34 || Math.abs(x) > 0.46), hats = part(geo, (w, x, y) => w[5] > 0.5 && y > 1.6), boots = part(far, (w, x, y) => w[2] > 0.5 && y < 0.42, (x, y) => y > 0.24);
  const poses = [0, 1, 2].map((k) => still((b) => { const q = (n, x, y, z) => qdeg(x, y, z, b[n].quaternion); q('sp1', 2, (k - 1) * 4, 0); q('chest', 3, (k - 1) * 5, (k - 1) * 2); q('clavL', 0, 0, -13 - k * 2); q('clavR', 0, 0, 12 + k * 3); q('uarmL', -3 - k * 2, 0, 19 - k); q('uarmR', 2 + k * 2, 0, -18 - k * 2); q('farmL', -9 - k * 3, 10, 0); q('farmR', -6 - k * 4, -12, 0); q('thighL', -2, 4, 1.5); q('thighR', 1 + k, -3, -1); q('shinL', 5, 0, 0); q('shinR', 2, 0, 0); q('footL', 30, 0, 0); q('footR', 30, 0, 0); })), rest = still();
  const mats = [kit([0.086, 0.118, 0.122], [0.50, 0.49, 0.45], '12'), kit([0.120, 0.128, 0.086], [0.46, 0.30, 0.040], '27'), kit([0.098, 0.112, 0.108], [0.42, 0.135, 0.030], '44')].map((t, i) => skinMaterial(t, noise, { live: 1, seed: 11 + i * 5 }));
  const put = (g, m, sk, M) => { const o = new THREE.SkinnedMesh(g, m); o.bindMode = 'detached'; o.bind(sk, new THREE.Matrix4()); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.matrix.copy(M); o.userData.noBake = true; root.add(o); o.updateMatrixWorld(true); return o; }, V = (x, y, z) => new THREE.Vector3(x, y, z), E = new THREE.Euler(), Q = new THREE.Quaternion(), T = (p, x, y, z, s) => new THREE.Matrix4().compose(p, Q.setFromEuler(E.set(x, y, z, 'YXZ')), s), all = [];
  const suits = [0, 1, 2, 3, 4, 5, 6].map((k) => { const q = -1.95 + k * 0.62 + h1(k) * 0.08, z = -45.6 + q; return put(cloth, mats[k % 3], poses[(k * 2) % 3], T(V(cx(z) + 2.13, 0.245 + (k % 3) * 0.012, z), 0, yawAt(z) - Math.PI / 2 + (h1(k + 9) - 0.5) * 0.62, (h1(k + 20) - 0.5) * 0.05, V(0.93, 0.92 - (k % 3) * 0.008, 0.66))); });
  const low = hats.boundingBox.min.y, mid = hats.boundingBox.getCenter(V()); for (let k = 0; k < 7; k++) { const q = -1.9 + k * 0.62, z = -45.6 + q, a = yawAt(z) - Math.PI / 2 + (h1(k + 31) - 0.5) * 1.1, M = T(V(cx(z) + 2.19, 1.878, z), 0, a, 0, V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -low, -mid.z)); all.push(put(hats, mats[(k * 2 + 1) % 3], rest, M)); }
  const sole = boots.boundingBox.min.y; for (let k = 0; k < 9; k++) { const q = -2.05 + k * 0.5 + h1(k + 50) * 0.06, z = -45.6 + q; all.push(put(boots, mats[k % 3], rest, T(V(cx(z) + 2.14, 0.177, z), 0, yawAt(z) - Math.PI / 2 + (h1(k + 60) - 0.5) * 0.22, 0, V(0.86, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -sole, -0.03)))); }
  return { suits, all: [...suits, ...all] };
}
