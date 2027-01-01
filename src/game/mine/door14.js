// The one door down here whose two halves are not part of the rock: pushed from inside they give at the hinges, lean away
// from each other and leave a slit as wide as an arm between them. Shut, it is the same door as the others.
import * as THREE from 'three';
import { Geo } from '../world/geo.js';
import { SignSet } from '../world/signs.js';

const HALF = 1.53;                                  // from the middle of the door to its hinges
// how far each half slides aside, and leans, when it is fully forced (metres, radians at the floor)
const GIVE = [{ z: -0.015, x: -0.003, lean: -0.0090, turn: -0.0045 }, { z: 0.013, x: -0.006, lean: 0.0120, turn: 0.0060 }];
export function leaves(x, z, atlas) {
  const pin = [-1, 1].map((q) => new THREE.Vector3(x, 0, z + q * HALF)), geo = pin.map((p) => new Geo(1e5).at(-p.x, 0, -p.z)), root = pin.map((p) => { const o = new THREE.Group(); o.position.copy(p); return o; }), marks = [new SignSet(atlas), new SignSet(atlas)], o = { x, z, geo, root, pin, open: 0, k: -1 };
  // the number and the plate hang on the near half
  o.signs = { add(name, X, Y, Z, ...rest) { const i = Z < z ? 0 : 1; marks[i].add(name, X - pin[i].x, Y, Z - pin[i].z, ...rest); } };
  o.build = (mat, sign) => { geo.forEach((g, i) => { root[i].add(g.build(mat, { cast: true })); if (marks[i].i.length) { const m = new THREE.Mesh(marks[i].geometry(), sign); m.renderOrder = 2; m.userData.noBake = true; root[i].add(m); } }); return root; };
  // k: 0 shut .. 1 forced; a: how hard it is being shaken at this moment, signed
  o.set = (k, a = 0) => { if (Math.abs(k - o.k) < 1e-5 && a === 0 && !o.a) return; o.k = k; o.a = a; o.open = k; root.forEach((r, i) => { const G = GIVE[i], s = i ? 1 : -1; r.position.set(pin[i].x + G.x * k - 0.004 * k * Math.max(0, a * s), 0, pin[i].z + G.z * k); r.rotation.set(G.lean * k + s * 0.0022 * k * a, G.turn * k - s * 0.0020 * k * a, 0); r.updateMatrixWorld(true); }); };
  // half the width of the slit at a height
  o.half = (y) => 0.030 + o.open * ((GIVE[1].z - GIVE[0].z) + (GIVE[1].lean - GIVE[0].lean) * y) / 2;
  return o;
}
