// Small physical effects: blood, sparks, floating dust, tracers.
import * as THREE from 'three';
import { LAMP_GLSL, lampU } from '../render/lamps.js';

export class Fx {
  constructor(scene, floorAt) {
    const N = this.N = 420; this.floorAt = floorAt; this.i = 0;
    this.p = new Float32Array(N * 3).fill(-999); this.v = new Float32Array(N * 3); this.a = new Float32Array(N * 4); this.k = new Uint8Array(N);  // a: size, life, kind, max
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 720 } }, vertexShader: 'attribute vec4 a; varying vec4 vA; uniform float uH; void main() { vA = a; vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(a.x * uH * projectionMatrix[1][1] / max(-p.z, 0.05), 1.0, 120.0); }',
      fragmentShader: 'varying vec4 vA; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; float l = clamp(vA.y / vA.w, 0.0, 1.0); if (vA.z < 0.5) gl_FragColor = vec4(vec3(0.085, 0.006, 0.004) * (0.35 + 0.65 * (1.0 - r)), smoothstep(1.0, 0.55, r) * min(1.0, l * 3.0)); else if (vA.z < 1.5) gl_FragColor = vec4(vec3(9.0, 4.2, 1.1) * l * l * (1.0 - r), 1.0 - r); else gl_FragColor = vec4(vec3(0.10, 0.012, 0.010), (1.0 - r) * 0.32 * l); }' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
    // dust that hangs in the lamplight around the viewer
    const M = 520, d = new Float32Array(M * 3); for (let i = 0; i < d.length; i++) d[i] = Math.random();
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(d, 3));
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...lampU, uC: { value: new THREE.Vector3() }, uH: { value: 720 }, uL: { value: new THREE.Vector4() }, uLD: { value: new THREE.Vector4(0, 0, 1, 0.9) } },
      vertexShader: `#define SPOTS 4\n${LAMP_GLSL}\nuniform vec3 uC; uniform float uH; uniform vec4 uL, uLD; varying vec3 vC; void main() { vec3 s = vec3(9.0, 5.0, 9.0), o = position * s; o += vec3(sin(uTime * 0.21 + position.y * 40.0), -uTime * 0.05 + sin(uTime * 0.13 + position.x * 30.0) * 0.4, cos(uTime * 0.17 + position.x * 50.0)) * 0.5; vec3 w = uC + mod(o - uC, s) - s * 0.5; vec3 d, sp; hallLight(w, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0), 1.0, d, sp); vec3 q = w - uL.xyz; float r = length(q); d += vec3(1.0, 0.95, 0.85) * uL.w * smoothstep(uLD.w, 1.0, dot(q / r, uLD.xyz)) / (1.0 + r * r * 0.12); vec4 p = viewMatrix * vec4(w, 1.0); vC = d * 0.16 * smoothstep(0.3, 1.0, -p.z) * smoothstep(5.0, 3.0, -p.z); gl_Position = projectionMatrix * p; gl_PointSize = clamp((0.0022 + 0.003 * fract(position.x * 77.0)) * uH * projectionMatrix[1][1] / max(-p.z, 0.1), 1.0, 9.0); }`,
      fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; gl_FragColor = vec4(vC * max(0.0, 1.0 - dot(q, q)), 1.0); }' }));
    this.dust.frustumCulled = false; this.dust.renderOrder = 5; scene.add(this.dust);
    this.tr = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 9, 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.tr.visible = false; this.tr.frustumCulled = false; scene.add(this.tr); this.trT = 0;
  }
  emit(kind, x, y, z, vx, vy, vz, size, life) { const i = this.i = (this.i + 1) % this.N; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.a.set([size, life, kind, life], i * 4); }
  blood(p, dir, n = 60, k = 1) { const R = () => Math.random() - 0.5; for (let i = 0; i < n; i++) { const s = (1.2 + Math.random() * 4.6) * k; this.emit(0, p.x, p.y, p.z, dir.x * s + R() * 2.2 * k, dir.y * s + R() * 2 * k + 0.9, dir.z * s + R() * 2.2 * k, 0.006 + Math.random() ** 3 * 0.026, 1.1 + Math.random()); } for (let i = 0; i < n / 6; i++) this.emit(2, p.x + R() * 0.1, p.y + R() * 0.1, p.z + R() * 0.1, dir.x * 1.6 + R(), dir.y + R() * 0.6 + 0.2, dir.z * 1.6 + R(), 0.12 + Math.random() * 0.2, 0.45); }
  sparks(p, n = 20) { for (let i = 0; i < n; i++) this.emit(1, p.x, p.y, p.z, (Math.random() - 0.5) * 5, Math.random() * 3.5, (Math.random() - 0.5) * 5, 0.006 + Math.random() * 0.007, 0.3 + Math.random() * 0.6); }
  tracer(a, b) { this.tr.position.copy(a).add(b).multiplyScalar(0.5); this.tr.scale.z = a.distanceTo(b); this.tr.lookAt(b); this.tr.visible = true; this.trT = 0.055; }
  update(dt, cam, H, lamp) {
    for (let i = 0; i < this.N; i++) { if (this.a[i * 4 + 1] <= 0) continue; const o = i * 3, k = this.a[i * 4 + 2]; this.a[i * 4 + 1] -= dt; if (this.a[i * 4 + 1] <= 0) { this.p[o + 1] = -999; continue; } if (k < 1.5) this.v[o + 1] -= 9.8 * dt; else { this.v[o] *= 1 - dt * 5; this.v[o + 1] *= 1 - dt * 5; this.v[o + 2] *= 1 - dt * 5; this.a[i * 4] += dt * 0.5; } for (let j = 0; j < 3; j++) this.p[o + j] += this.v[o + j] * dt; const f = this.floorAt(this.p[o], this.p[o + 1], this.p[o + 2]); if (k < 1.5 && this.p[o + 1] < f + 0.004) { this.p[o + 1] = f + 0.004; if (k < 0.5) this.v.fill(0, o, o + 3); else { this.v[o + 1] *= -0.35; } } }
    this.g.attributes.position.needsUpdate = this.g.attributes.a.needsUpdate = true; this.pts.material.uniforms.uH.value = this.dust.material.uniforms.uH.value = H * 0.5; this.dust.material.uniforms.uC.value.copy(cam.position); this.dust.material.uniforms.uL.value.set(lamp.p.x, lamp.p.y, lamp.p.z, lamp.on * 14); this.dust.material.uniforms.uLD.value.set(lamp.d.x, lamp.d.y, lamp.d.z, 0.9);
    if (this.trT > 0) { this.trT -= dt; this.tr.material.opacity = Math.max(0, this.trT / 0.055); if (this.trT <= 0) this.tr.visible = false; }
  }
}
