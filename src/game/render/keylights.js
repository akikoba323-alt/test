// Direct light with real cast shadows. Every fixture in the set is a lamp with its own shadow map; the
// eight that matter to the view live in one depth atlas that every shader (set, people, infected)
// samples. The baked volume keeps only what has bounced.
import * as THREE from 'three';
import { lampU, quadTest } from './lamps.js';
const ONE = { x: 1, y: 1, z: 1 }, _p = new THREE.Vector3(), COLS = 4, ROWS = 2, N = COLS * ROWS, FOV = 140;
export class KeyLights {
  constructor(renderer, lamps, size = 1024) {
    quadTest(renderer); this.r = renderer; this.size = size; const d = new THREE.DepthTexture(size * COLS, size * ROWS, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size * COLS, size * ROWS, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rt.scissorTest = true; { const e = new THREE.DepthTexture(size * COLS, size * ROWS, THREE.UnsignedIntType); this.rs = new THREE.WebGLRenderTarget(size * COLS, size * ROWS, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: e, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rs.scissorTest = true; } lampU.tKey.value = d; lampU.uKTex.value = 1 / size;
    this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 }); this.solid = []; this.crowd = []; this.actors = []; this.skin = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 }); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.turn = 0;
    this.lamps = lamps.map((l) => this.make(l));
    this.slots = new Array(N).fill(null);
  }
  make(l) {
    const c = new THREE.PerspectiveCamera(l.fov ?? FOV, 1, 0.16, l.range), p = new THREE.Vector3(...l.p), a = new THREE.Vector3(...l.d); p.y -= 0.03; c.position.copy(p); c.up.set(Math.abs(a.y) > 0.95 ? 1 : 0, Math.abs(a.y) > 0.95 ? 0 : 1, 0); c.lookAt(p.clone().add(a)); c.layers.enableAll(); c.updateMatrixWorld(); return { l, p, c, slot: -1, kept: -1, lum: l.c[0] * 0.3 + l.c[1] * 0.6 + l.c[2] * 0.1, m: new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse) };
  }
  // a lamp that hangs in something that travels (root; at: where in it). Only what travels with it throws its shadows, so
  // its map stays good while everything rides along
  carry(root, l) { const k = this.make({ ...l, p: [0, 0, 0], d: [0, -1, 0] }); k.root = root; k.at = new THREE.Vector3(...l.at); k.own = []; root.traverse((o) => { if (o.isMesh && !o.material.transparent) k.own.push(o); }); k.on = 0; this.lamps.push(k); this.follow(k); return k; }
  follow(k) { const { c, p } = k; p.copy(k.at).applyMatrix4(k.root.matrixWorld); k.l.p[0] = p.x; k.l.p[1] = p.y; k.l.p[2] = p.z; c.position.copy(p); c.updateMatrixWorld(); k.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); }
  // a lamp that swings (k.spare; whoever moves it sets k.p). Everything around it has to be drawn again to follow, so that is
  // done every second frame (third on phones, fourth on the lowest level) and only when it has gone three millimetres; in between, its map and the place the map
  // was drawn from stay together, or the shadows would tremble
  sway(k) { const c = k.c, t = this.turn; if (c.position.distanceToSquared(k.p) < 9e-6 || (k.drawn && t - k.drawn < Math.max(2, 8 - lampU.uKN.value))) return false; k.drawn = t; c.position.copy(k.p); c.far = k.l.range * 0.8; c.updateProjectionMatrix(); c.updateMatrixWorld(); k.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (k.slot >= 0) lampU.uKM.value[k.slot].copy(k.m); k.kept = -1; return true; }
  // a lamp that somebody pulls to another place
  place(k, p, d) { k.p.copy(p); k.p.y -= 0.03; k.l.p[0] = p.x; k.l.p[1] = p.y; k.l.p[2] = p.z; k.l.d[0] = d.x; k.l.d[1] = d.y; k.l.d[2] = d.z; const c = k.c; c.position.copy(k.p); c.up.set(Math.abs(d.y) > 0.95 ? 1 : 0, Math.abs(d.y) > 0.95 ? 0 : 1, 0); c.lookAt(_p.copy(k.p).add(d)); c.updateMatrixWorld(); k.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); k.kept = -1; }
  // root: set pieces drawn with the set material; crowds: Horde instances
  cast(root, mat, crowds = []) { this.solid = []; root.updateMatrixWorld(true); root.traverse((o) => { if (o.isMesh && o.material === mat && !o.userData.noCast) this.solid.push(o); }); this.crowd = crowds; this.still = this.solid.map((o) => ({ o, s: this.sign(o) })); this.moving = []; }
  // where a piece stands and whether it is there at all; a piece that ever changes stops being part of the still set
  sign(o) { const e = o.matrixWorld.elements; let v = o.visible; for (let q = o.parent; q && v; q = q.parent) v = q.visible; return [v ? 1 : 0, e[0], e[2], e[5], e[12], e[13], e[14], o.userData.form ? o.userData.form() : o.userData.ver || 0]; }   /* ver: counted up by whoever changes the shape of a piece; form: asks it for its shape, coarsely */
  // whether a piece that moves can throw a shadow in the light of this lamp at all
  near(o, k) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return _p.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceTo(k.p) < k.l.range + g.boundingSphere.radius * 1.5 + 0.5; }
  // whole floors and rooms are shown and hidden now and then, all through the story: that is not moving. Only what blinks
  // (again and again within a second) is. And what has been put down and left alone for three seconds belongs to the still set
  // again, or after an hour every box somebody has touched would be drawn into every lamp, every time
  sift() {
    const T = this.turn, ch = []; for (let i = this.still.length - 1; i >= 0; i--) { const q = this.still[i], n = this.sign(q.o), see = n[0] !== q.s[0]; if (see) q.n = T - (q.at ?? -999) < 40 ? q.n + 1 : 1; if (n.some((v, k) => k && Math.abs(v - q.s[k]) > 1e-5) || (see && q.n > 5)) { q.s = n; q.t = T; this.moving.push(q.o); (this.was ||= new Map()).set(q.o, q); this.still.splice(i, 1); ch.push(q.o); } else if (see) { q.s = n; q.at = T; ch.push(q.o); } }
    if (this.was && T % 30 === 0) for (let i = this.moving.length - 1; i >= 0; i--) { const o = this.moving[i], q = this.was.get(o); if (!q || q.back > 5 || (o.morphTargetInfluences?.length && !o.userData.form)) continue; const n = this.sign(o); if (n.some((v, k) => Math.abs(v - q.s[k]) > 1e-5)) { q.s = n; q.t = T; } else if (T - q.t > 180 && n[0]) { q.back = (q.back || 0) + 1; q.n = 0; this.moving.splice(i, 1); this.still.push(q); ch.push(o); } }
    // only the lamps that reach a piece have to look at it again
    for (const o of ch) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); _p.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); const r = g.boundingSphere.radius * 1.5; for (const k of this.lamps) if (k.kept >= 0 && _p.distanceTo(k.p) < k.l.range + r) k.kept = -1; }
  }
  put(rt, x, y) { rt.viewport.set(x, y, this.size, this.size); rt.scissor.set(x, y, this.size, this.size); this.r.setRenderTarget(rt); }
  proxy(a) { // the coarse caster that wears the same skeleton
    let p = a.userData.shade; if (p === undefined) { const t = a.geometry.userData.shade; p = null; if (t) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, a.geometry.attributes[k]); g.setIndex(new THREE.BufferAttribute(t, 1)); p = new THREE.SkinnedMesh(g, this.skin); p.skeleton = a.skeleton; p.bindMatrix.copy(a.bindMatrix); p.bindMatrixInverse.copy(a.bindMatrixInverse); p.frustumCulled = false; p.matrixAutoUpdate = false; } a.userData.shade = p; }
    if (p) { p.matrixWorld.copy(a.matrixWorld); return p; } return a;
  }
  pick(cam) {
    const e = cam.matrixWorld.elements, P = cam.position; for (const k of this.lamps) if (k.root) this.follow(k); const all = this.lamps.filter((k) => !(k.root || k.spare) || k.on > 0.01).map((k) => { const dx = k.p.x - P.x, dy = k.p.y - P.y, dz = k.p.z - P.z, d = Math.hypot(dx, dy, dz), f = -(dx * e[8] + dy * e[9] + dz * e[10]); return [d + ((k.p.z > 0) !== (P.z > 0.2) ? 400 : 0) + (f < -k.l.range * 0.8 ? 40 : 0) - Math.min(4, k.lum), k, d]; }).sort((a, b) => a[0] - b[0]).slice(0, N), want = new Set(all.map((a) => a[1]));
    const fresh = []; this.slots.forEach((k, i) => { if (k && !want.has(k)) { k.slot = -1; this.slots[i] = null; } }); for (const [, k] of all) if (k.slot < 0) { const i = this.slots.indexOf(null); this.slots[i] = k; k.slot = i; fresh.push(k); }
    this.slots.forEach((k, i) => { if (!k) { lampU.uKC.value[i].w = 0; return; } const d = k.p.distanceTo(P); lampU.uKP.value[i].set(k.p.x, k.p.y, k.p.z, k.l.range); lampU.uKD.value[i].set(...k.l.d, k.l.cos); { const t = k.p.z > 0.2 && !k.src ? lampU.uTone.value : ONE, c = k.l.c; lampU.uKC.value[i].set(c[0] * t.x, c[1] * t.y, c[2] * t.z, THREE.MathUtils.smoothstep(46 - d, 0, 10) * (k.on ?? 1)); } lampU.uKM.value[i].copy(k.m); if (k.l.wall) lampU.uKW.value[i].set(...k.l.wall); else lampU.uKW.value[i].set(0, 0, 0, 1); });
    return [fresh, all.map((a) => a[1])];
  }
  draw(k) {
    const { r, rt, rs, size } = this, x = (k.slot % COLS) * size, y = Math.floor(k.slot / COLS) * size, S = this.scene, gl = r.getContext();
    // a lamp that hangs in the cage travels with the cage: seen from it the cage stands still, until a gate is moved
    if (k.root) { const R = k.root.matrixWorld.elements; let h = 0; for (let i = 0; i < k.own.length; i++) { const q = this.sign(k.own[i]); h = (h * 31 + q[0] * 7 + Math.round((q[4] - R[12]) * 400) * 3 + Math.round((q[5] - R[13]) * 400) * 5 + Math.round((q[6] - R[14]) * 400) * 11 + Math.round(q[1] * 400) * 13 + Math.round(q[2] * 400) * 17) | 0; } if (h !== k.seal) { k.seal = h; k.kept = -1; } }
    // the set does not move, so its depth is drawn once per lamp and copied
    if (k.kept !== k.slot) { this.put(rs, x, y); r.clear(true, true, false); S.children.length = 0; if (k.root) { for (const o of k.own) if (this.sign(o)[0]) S.children.push(o); } else for (const q of this.still) if (q.s[0]) S.children.push(q.o); S.overrideMaterial = this.mat; r.render(S, k.c); S.overrideMaterial = null; for (const q of this.lamps) if (q !== k && q.kept === k.slot) q.kept = -1; k.kept = k.slot; }
    this.put(rt, x, y); const F = (t) => r.properties.get(t).__webglFramebuffer; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F(rs)); gl.blitFramebuffer(x, y, x + size, y + size, x, y, x + size, y + size, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F(rt));
    if (k.root) { this.people(k); return; } S.children.length = 0; for (const o of this.moving) if (this.sign(o)[0] && this.near(o, k)) S.children.push(o); if (S.children.length) { S.overrideMaterial = this.mat; r.render(S, k.c); S.overrideMaterial = null; }
    this.people(k);
    for (const h of this.crowd) { h.depth(true); S.children.push(h.group); } if (this.crowd.length) r.render(S, k.c); for (const h of this.crowd) h.depth(false); S.children.length = 0;
  }
  people(k) { const S = this.scene, r = this.r; S.children.length = 0; for (const a of this.actors) { let v = a.visible || a.userData.ghost; for (let o = a.parent; o; o = o.parent) if (!o.visible) v = false; if (v && a.skeleton.bones[0].position.distanceTo(k.p) < k.l.range) S.children.push(this.proxy(a)); } if (S.children.length) { S.overrideMaterial = this.skin; r.render(S, k.c); S.overrideMaterial = null; } S.children.length = 0; }
  update(cam, every = false) {
    this.sift();
    const [fresh, near] = this.pick(cam), r = this.r, t = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; const todo = new Set(every ? near : fresh); if (!every) { const n = near.length, t = this.turn++; todo.add(near[0]); todo.add(near[1 + t % Math.min(3, n - 1)]); if (n > 4) todo.add(near[4 + t % (n - 4)]); for (const k of near) if (k.spare && this.sway(k)) todo.add(k); }
    // a lamp that comes into reach needs the whole set drawn once. Going round a corner that can be three or four of them:
    // the nearest goes first, the others are dark for the picture or two until it is their turn. After a cut all are done at once
    const held = this.held ||= []; if (!every && fresh.length < 5) { let n = 0; for (const k of near) if (!k.root && !k.spare && k.kept !== k.slot) { if (!n++) todo.add(k); else { todo.delete(k); if (held[k.slot] !== k) lampU.uKC.value[k.slot].w = 0; } } }
    for (const k of todo) if (k) { this.draw(k); held[k.slot] = k; } r.autoClear = ac; r.setRenderTarget(t);
  }
}
