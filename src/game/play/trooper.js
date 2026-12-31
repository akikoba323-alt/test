// A trooper close enough to need a real body: walks a line, keeps the muzzle where he looks.
import * as THREE from 'three';
import { Body, HUMAN_STYLE } from '../actor/body.js';
import { holdRifle, RIFLE, rifleParts } from '../actor/moves.js';
import { Geo, MAT } from '../world/geo.js';
import { drive } from './hero.js';
import { damp, wrap, clamp } from '../actor/ik.js';

export function rifleMesh(mat) { const g = new Geo(1e4), ms = [MAT.black, MAT.grey]; let i = 0; rifleParts((x, y, z, sx, sy, sz, rx) => g.box(x, y, z, sx, sy, sz, i++ % 3 === 1 ? { ...ms[1], c: MAT.steelD.c } : ms[0], { rot: [rx, 0, 0], r: 0.004 })); const o = g.build(mat, { cast: true, dynamic: true }); return o; }
export class Trooper {
  constructor(geo, mat, setMat, seed) { this.b = new Body(geo, mat, { ...HUMAN_STYLE, armOut: 14 }, seed); this.rifle = rifleMesh(setMat); this.b.b.handR.add(this.rifle); this.rifle.rotation.x = Math.PI / 2; this.rifle.position.set(0.025, -0.075, 0); this.k = 0; this.goal = null; this.aim = null; this.radius = 0.28; this.b.group.visible = false; this.pose = { o: [...RIFLE.low.o], r: [...RIFLE.low.r] }; this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(40, 42, 44) })); this.lens.position.set(0, 0.035, 0.60); this.rifle.add(this.lens); this.muzzle = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); }
  get pos() { return this.b.pos; }
  update(dt) {
    const b = this.b; if (!b.group.visible) return; let wx = 0, wz = 0, face = null; const g = this.goal;
    if (g) { const dx = g.x - b.pos.x, dz = g.z - b.pos.z, d = Math.hypot(dx, dz); if (d > 0.1) { const k = Math.min(g.v ?? 1.7, d * 2); wx = dx / d * k; wz = dz / d * k; } }
    const up = this.aim ? 1 : 0; this.k = damp(this.k, up, 5, dt); const T = this.aim; let yaw = b.yaw, pit = 0; if (T) { yaw = Math.atan2(T.x - b.pos.x, T.z - b.pos.z); pit = -Math.atan2(T.y - 1.42, Math.hypot(T.x - b.pos.x, T.z - b.pos.z)); }
    face = T ? yaw : Math.hypot(wx, wz) > 0.2 ? Math.atan2(wx, wz) : null; drive(b, wx, wz, face, dt, { turn: 5, accel: 3.5 }); b.pos.addScaledVector(b.vel, dt);
    const f = T ? RIFLE.aim : RIFLE.low; for (let i = 0; i < 3; i++) { this.pose.o[i] = damp(this.pose.o[i], f.o[i], 6, dt); this.pose.r[i] = damp(this.pose.r[i], f.r[i], 6, dt); }
    b.look.yaw = T ? clamp(wrap(yaw - b.yaw), -1, 1) : 0; b.look.pitch = T ? pit : 0.1; b.add.head = [0, 0, -7 * this.k]; b.add.sp2 = [5 * this.k, 0, 0]; b.crouchT = 0.12 * this.k;
    b.group.updateMatrixWorld(true); holdRifle(b, this.pose, T ? clamp(wrap(yaw - b.yaw), -0.6, 0.6) : 0, pit * this.k); b.update(dt); this.rifle.updateMatrixWorld(true); this.muzzle.set(0, 0.035, 0.62).applyMatrix4(this.rifle.matrixWorld); this.dir.set(0, 0, 1).transformDirection(this.rifle.matrixWorld);
  }
}
