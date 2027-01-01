// Direct light with real cast shadows. Every fixture in the set is a lamp with its own shadow map; the
// eight that matter to the view live in one depth atlas that every shader (set, people, infected)
// samples. The baked volume keeps only what has bounced.
import * as THREE from 'three';
import { lampU } from './lamps.js';
const COLS = 4, ROWS = 2, N = COLS * ROWS, FOV = 140;
export class KeyLights {
  constructor(renderer, lamps, size = 1024) {
    this.r = renderer; this.size = size; const d = new THREE.DepthTexture(size * COLS, size * ROWS, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size * COLS, size * ROWS, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rt.scissorTest = true; lampU.tKey.value = d; lampU.uKTex.value = 1 / size;
    this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 }); this.solid = []; this.crowd = []; this.actors = []; this.extra = []; this.skin = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 }); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.turn = 0;
    this.lamps = lamps.map((l) => { const c = new THREE.PerspectiveCamera(FOV, 1, 0.16, l.range), p = new THREE.Vector3(...l.p), a = new THREE.Vector3(...l.d); p.y -= 0.03; c.position.copy(p); c.up.set(Math.abs(a.y) > 0.95 ? 1 : 0, Math.abs(a.y) > 0.95 ? 0 : 1, 0); c.lookAt(p.clone().add(a)); c.updateMatrixWorld(); return { l, p, c, slot: -1, lum: l.c[0] * 0.3 + l.c[1] * 0.6 + l.c[2] * 0.1, m: new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse) }; });
    this.slots = new Array(N).fill(null);
  }
  // root: set pieces drawn with the set material; crowds: Horde instances
  cast(root, mat, crowds = []) { this.solid = []; root.updateMatrixWorld(true); root.traverse((o) => { if (o.isMesh && o.material === mat) this.solid.push(o); }); this.crowd = crowds; }
  pick(cam) {
    const e = cam.matrixWorld.elements, P = cam.position, all = this.lamps.map((k) => { const dx = k.p.x - P.x, dy = k.p.y - P.y, dz = k.p.z - P.z, d = Math.hypot(dx, dy, dz), f = -(dx * e[8] + dy * e[9] + dz * e[10]); return [d + ((k.p.z > 0) !== (P.z > 0.2) ? 400 : 0) + (f < -k.l.range * 0.8 ? 40 : 0) - Math.min(4, k.lum), k, d]; }).sort((a, b) => a[0] - b[0]).slice(0, N), want = new Set(all.map((a) => a[1]));
    const fresh = []; this.slots.forEach((k, i) => { if (k && !want.has(k)) { k.slot = -1; this.slots[i] = null; } }); for (const [, k] of all) if (k.slot < 0) { const i = this.slots.indexOf(null); this.slots[i] = k; k.slot = i; fresh.push(k); }
    this.slots.forEach((k, i) => { if (!k) { lampU.uKC.value[i].w = 0; return; } const d = k.p.distanceTo(P); lampU.uKP.value[i].set(k.p.x, k.p.y, k.p.z, k.l.range); lampU.uKD.value[i].set(...k.l.d, k.l.cos); lampU.uKC.value[i].set(...k.l.c, THREE.MathUtils.smoothstep(46 - d, 0, 10) * (k.on ?? 1)); lampU.uKM.value[i].copy(k.m); });
    return [fresh, all.map((a) => a[1])];
  }
  draw(k) {
    const { r, rt, size } = this, x = (k.slot % COLS) * size, y = Math.floor(k.slot / COLS) * size; rt.viewport.set(x, y, size, size); rt.scissor.set(x, y, size, size); r.setRenderTarget(rt); r.clear(true, true, false);
    const S = this.scene, keep = this.solid.map((o) => o.parent); S.children.length = 0; for (const o of this.solid) S.children.push(o); for (const o of this.extra) S.children.push(o); S.overrideMaterial = this.mat; r.render(S, k.c); S.overrideMaterial = null; S.children.length = 0; void keep;
    { S.children.length = 0; for (const a of this.actors) { let v = a.visible || a.userData.ghost; for (let o = a.parent; o; o = o.parent) if (!o.visible) v = false; if (v && a.skeleton.bones[0].position.distanceTo(k.p) < k.l.range) S.children.push(a); } if (S.children.length) { S.overrideMaterial = this.skin; r.render(S, k.c); S.overrideMaterial = null; } S.children.length = 0; }
    for (const h of this.crowd) { h.depth(true); S.children.push(h.group); } if (this.crowd.length) r.render(S, k.c); for (const h of this.crowd) h.depth(false); S.children.length = 0;
  }
  update(cam, every = false) {
    const [fresh, near] = this.pick(cam), r = this.r, t = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; const todo = new Set(every ? near : fresh); if (!every) { todo.add(near[0]); todo.add(near[1 + (this.turn++ % Math.min(3, near.length - 1))]); }
    for (const k of todo) if (k) this.draw(k); r.autoClear = ac; r.setRenderTarget(t);
  }
}
