// How people move, point by point. Their coarse doubles (4,000 triangles, the ones that also cast the shadows) are
// drawn once more into a small picture that says, for every point, how far it has come since the last frame. The
// frame builder (post.js) needs that to find an arm again where it was before; without it whatever swings or turns
// is laid over the wrong place, and the cloth and hair of everybody who moves go soft.
import * as THREE from 'three';
const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform sampler2D tOld; varying vec4 vMv;
mat4 oldBone(const in float i) { int w = textureSize(tOld, 0).x, j = int(i) * 4, x = j % w, y = j / w; return mat4(texelFetch(tOld, ivec2(x, y), 0), texelFetch(tOld, ivec2(x + 1, y), 0), texelFetch(tOld, ivec2(x + 2, y), 0), texelFetch(tOld, ivec2(x + 3, y), 0)); }
void main() {
  // a little fatter than they are, so that sleeves, hair and straps lie inside
  vec4 p = bindMatrix * vec4(position + normal * 0.011, 1.0), a = vec4(0.0), b = vec4(0.0);
  for (int k = 0; k < 4; k++) { float w = skinWeight[k]; if (w <= 0.0) continue; a += getBoneMatrix(skinIndex[k]) * p * w; b += oldBone(skinIndex[k]) * p * w; }
  vec4 v = viewMatrix * vec4(a.xyz, 1.0); vMv = vec4(a.xyz - b.xyz, -v.z); gl_Position = projectionMatrix * v;
}`;
// things that are moved as one piece: doors, the gate of the cage, what somebody carries. Their depth is written below zero to tell them from people
const RIGID = 'uniform mat4 uOld; varying vec4 vMv; void main() { vec4 a = modelMatrix * vec4(position, 1.0), v = viewMatrix * a; vMv = vec4(a.xyz - (uOld * vec4(position, 1.0)).xyz, v.z); gl_Position = projectionMatrix * v; }', OUT = 'varying vec4 vMv; void main() { gl_FragColor = vMv; }';
export class Motion {
  constructor(r) {
    this.r = r; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mat = new THREE.ShaderMaterial({ uniforms: { tOld: { value: null } }, vertexShader: VERT, fragmentShader: OUT, blending: THREE.NoBlending }); this.solid = new THREE.ShaderMaterial({ uniforms: { uOld: { value: new THREE.Matrix4() } }, vertexShader: RIGID, fragmentShader: OUT, blending: THREE.NoBlending }); this.at = new Map();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.old = new Map();
  }
  size(w, h) { this.rt.setSize(w, h); }
  // where the bones of this skeleton were in the last frame
  was(sk) {
    let o = this.old.get(sk); if (!o) { const n = sk.boneTexture ? sk.boneTexture.image.width : 0; if (!n) return null; const d = new Float32Array(sk.boneMatrices.length); d.set(sk.boneMatrices); o = { d, t: new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.FloatType), x: 0, y: 0, z: 0, seen: -9 }; this.old.set(sk, o); } return o;
  }
  // those of the things that have moved since the last frame
  moved(things, n, cut) {
    const L = this.mv ||= []; L.length = 0; for (const m of things) { let v = m.visible; for (let q = m.parent; q && v; q = q.parent) v = q.visible; if (!v) continue; let o = this.at.get(m); if (!o) { this.at.set(m, o = { m: new THREE.Matrix4(), n: -9 }); m.onBeforeRender = (r, s, c, g, mat) => { if (mat === this.solid) { mat.uniforms.uOld.value.copy(o.m); mat.uniformsNeedUpdate = true; } }; }
      const a = o.m.elements, b = m.matrixWorld.elements; if (!cut && o.n === n - 1 && Math.abs(a[12] - b[12]) + Math.abs(a[13] - b[13]) + Math.abs(a[14] - b[14]) < 0.8 && !o.m.equals(m.matrixWorld)) L.push(m); else o.m.copy(m.matrixWorld); o.n = n; } return L;
  }
  // meshes: everybody's coarse doubles; things: whatever else may be moving; n: number of this frame
  draw(meshes, things, cam, n, cut) {
    const S = this.scene.children, C = cam.matrixWorld.elements, todo = []; S.length = 0;
    for (const m of meshes) {
      const sk = m.skeleton, e = sk.bones[0].matrixWorld.elements, dx = e[12] - C[12], dy = e[13] - C[13], dz = e[14] - C[14], f = -(dx * C[8] + dy * C[9] + dz * C[10]); if (f < -1.2 || dx * dx + dz * dz > 120) continue; const o = this.was(sk); if (!o) continue;
      // somebody who was not there a moment ago, or has been put somewhere else, has not moved
      if (cut || o.seen !== n - 1 || Math.abs(e[12] - o.x) + Math.abs(e[13] - o.y) + Math.abs(e[14] - o.z) > 0.8) { sk.update(); o.d.set(sk.boneMatrices); } o.t.needsUpdate = true; o.x = e[12]; o.y = e[13]; o.z = e[14]; o.seen = n;
      if (!m.userData.mv) { m.userData.mv = true; m.onBeforeRender = (r, s, c, g, mat) => { if (mat === this.mat) { mat.uniforms.tOld.value = this.old.get(sk).t; mat.uniformsNeedUpdate = true; } }; } S.push(m); todo.push(sk, o);
    }
    const r = this.r, t = r.getRenderTarget(), a = r.autoClear; r.setRenderTarget(this.rt); r.autoClear = false; const ca = r.getClearAlpha(); r.setClearAlpha(0); r.clear(); r.setClearAlpha(ca); if (S.length) { this.scene.overrideMaterial = this.mat; r.render(this.scene, cam); S.length = 0; }
    const L = this.moved(things, n, cut); if (L.length) { S.push(...L); this.scene.overrideMaterial = this.solid; r.render(this.scene, cam); S.length = 0; for (const m of L) this.at.get(m).m.copy(m.matrixWorld); } r.autoClear = a; r.setRenderTarget(t);
    for (let i = 0; i < todo.length; i += 2) todo[i + 1].d.set(todo[i].boneMatrices); return this.rt.texture;
  }
}
