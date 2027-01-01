// Verlet ragdoll: takes over a Body mid-motion with its current velocities. Fifteen particles, a braced
// torso, joint-limit distances and friction against the deck; bones are re-aimed from the particles.
import * as THREE from 'three';
import { setWorldQuat } from './ik.js';

const J = ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'chest', 'neck', 'uarmL', 'uarmR', 'farmL', 'farmR', 'handL', 'handR', 'headTop'];
const I = Object.fromEntries(J.map((n, i) => [n, i]));
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion();

export class Ragdoll {
  constructor(body, prev, dt, floorAt) {
    this.b = body; this.floorAt = floorAt; this.t = 0; this.rest = 0;
    this.p = J.map((n) => { const v = new THREE.Vector3(); if (n === 'headTop') v.set(0, 0.17, 0.01).applyMatrix4(body.b.head.matrixWorld); else v.setFromMatrixPosition(body.b[n].matrixWorld); return v; });
    this.o = this.p.map((v, i) => v.clone().sub(body.vel.clone().multiplyScalar(1 / 120)).add(prev ? a.set(0, 0, 0) : a.set(0, 0, 0)));
    this.r = J.map((n) => (/hips|chest|thigh/.test(n) ? 0.12 : /head/.test(n) ? 0.085 : /neck|uarm/.test(n) ? 0.09 : 0.055));
    this.w = J.map((n) => (/hips|chest/.test(n) ? 0.45 : /thigh|neck|uarm/.test(n) ? 0.7 : 1));
    const D = (p1, p2) => this.p[I[p1]].distanceTo(this.p[I[p2]]);
    this.rods = []; const rod = (p1, p2, s = 1) => this.rods.push([I[p1], I[p2], D(p1, p2), s]);
    for (const [p1, p2] of [['hips', 'thighL'], ['hips', 'thighR'], ['thighL', 'thighR'], ['hips', 'chest'], ['chest', 'neck'], ['chest', 'uarmL'], ['chest', 'uarmR'], ['neck', 'uarmL'], ['neck', 'uarmR'], ['uarmL', 'uarmR'], ['neck', 'headTop'], ['thighL', 'shinL'], ['thighR', 'shinR'], ['shinL', 'footL'], ['shinR', 'footR'], ['uarmL', 'farmL'], ['uarmR', 'farmR'], ['farmL', 'handL'], ['farmR', 'handR']]) rod(p1, p2);
    for (const [p1, p2] of [['thighL', 'chest'], ['thighR', 'chest'], ['thighL', 'uarmL'], ['thighR', 'uarmR'], ['thighL', 'uarmR'], ['thighR', 'uarmL'], ['hips', 'neck']]) rod(p1, p2, 0.35);
    this.min = [['thighL', 'footL', 0.42], ['thighR', 'footR', 0.42], ['uarmL', 'handL', 0.2], ['uarmR', 'handR', 0.2], ['chest', 'headTop', 0.36], ['shinL', 'shinR', 0.12], ['footL', 'footR', 0.1], ['headTop', 'hips', 0.55], ['shinL', 'chest', 0.36], ['shinR', 'chest', 0.36]].map(([p1, p2, d]) => [I[p1], I[p2], d]);
    this.acc = 0;
  }
  kick(name, v) { const i = I[name]; this.o[i].addScaledVector(v, -1 / 120); }
  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.05); const h = 1 / 120;
    while (this.acc >= h) {
      this.acc -= h; this.t += h;
      for (let i = 0; i < this.p.length; i++) { const p = this.p[i], o = this.o[i]; a.copy(p).sub(o).multiplyScalar(0.9965); o.copy(p); p.add(a); p.y -= 9.81 * h * h; }
      for (let it = 0; it < 9; it++) {
        for (const [i, j, d, s] of this.rods) { const p = this.p[i], r = this.p[j]; a.copy(r).sub(p); const l = a.length() || 1e-5, k = (l - d) / l * s / (this.w[i] + this.w[j]); p.addScaledVector(a, k * this.w[i]); r.addScaledVector(a, -k * this.w[j]); }
        for (const [i, j, d] of this.min) { const p = this.p[i], r = this.p[j]; a.copy(r).sub(p); const l = a.length() || 1e-5; if (l < d) { const k = (l - d) / l * 0.5; p.addScaledVector(a, k); r.addScaledVector(a, -k); } }
        // knees stay in front of the hip-ankle line, elbows behind the shoulder-wrist line. What the joint is given, its two
        // neighbours give back: a rule that only pushed the joint would throw the whole body about
        x.copy(this.p[I.thighL]).sub(this.p[I.thighR]).normalize(); y.copy(this.p[I.neck]).sub(this.p[I.hips]).normalize(); z.crossVectors(x, y);
        for (const s of ['L', 'R']) { const k = this.p[I['shin' + s]]; b.copy(this.p[I['thigh' + s]]).add(this.p[I['foot' + s]]).multiplyScalar(0.5); let d = a.copy(k).sub(b).dot(z); if (d < 0.015) { const u = (0.015 - d) * 0.25; k.addScaledVector(z, u); this.p[I['thigh' + s]].addScaledVector(z, -u * 0.35); this.p[I['foot' + s]].addScaledVector(z, -u * 0.5); } const e = this.p[I['farm' + s]]; b.copy(this.p[I['uarm' + s]]).add(this.p[I['hand' + s]]).multiplyScalar(0.5); d = a.copy(e).sub(b).dot(z); if (d > -0.01) { const u = (d + 0.01) * 0.2; e.addScaledVector(z, -u); this.p[I['uarm' + s]].addScaledVector(z, u * 0.35); this.p[I['hand' + s]].addScaledVector(z, u * 0.5); } }
        for (let i = 0; i < this.p.length; i++) {
          const p = this.p[i], f = this.floorAt(p.x, p.y, p.z) + this.r[i];
          if (p.y < f) { p.y = f; const o = this.o[i]; o.x += (p.x - o.x) * 0.22; o.z += (p.z - o.z) * 0.22; if (o.y < p.y) o.y = p.y - (p.y - o.y) * 0.1; }
        }
      }
    }
    this.apply();
  }
  axisFrame(bone, dirY, xAxis) { y.copy(dirY).normalize(); z.crossVectors(xAxis, y).normalize(); x.crossVectors(y, z); m.makeBasis(x, y, z); q.setFromRotationMatrix(m); setWorldQuat(bone, q); }
  apply() {
    const B = this.b.b, P = (n) => this.p[I[n]];
    const hx = new THREE.Vector3().copy(P('thighL')).sub(P('thighR')).normalize(), sx = new THREE.Vector3().copy(P('uarmL')).sub(P('uarmR')).normalize();
    B.root.position.set(0, 0, 0); B.root.quaternion.identity(); B.hips.position.copy(P('hips')); B.root.updateMatrixWorld(true);
    const up = c.copy(P('chest')).sub(P('hips')).clone(), up2 = P('neck').clone().sub(P('chest'));
    this.axisFrame(B.hips, up, hx); this.axisFrame(B.sp1, up.clone().lerp(up2, 0.3), hx.clone().lerp(sx, 0.33)); this.axisFrame(B.sp2, up.clone().lerp(up2, 0.6), hx.clone().lerp(sx, 0.66)); this.axisFrame(B.chest, up2, sx);
    const hd = P('headTop').clone().sub(P('neck')); this.axisFrame(B.neck, up2.clone().lerp(hd, 0.6), sx); this.axisFrame(B.head, hd, sx);
    for (const s of ['L', 'R']) {
      const f = new THREE.Vector3().crossVectors(hx, up).normalize();
      const limb = (bone, from, to, side) => { const d = P(to).clone().sub(P(from)).multiplyScalar(-1); this.axisFrame(B[bone + s], d, side); };
      limb('thigh', 'thigh' + s, 'shin' + s, hx); limb('shin', 'shin' + s, 'foot' + s, hx); B['foot' + s].quaternion.setFromAxisAngle(a.set(1, 0, 0), 0.45); B['foot' + s].updateMatrixWorld(true);
      limb('uarm', 'uarm' + s, 'farm' + s, sx); limb('farm', 'farm' + s, 'hand' + s, sx); B['hand' + s].quaternion.setFromAxisAngle(a.set(1, 0, 0), -0.2); B['hand' + s].updateMatrixWorld(true); void f;
    }
  }
}
