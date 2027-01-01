// Hands that come through the slit of a shut door and force it open as far as an arm is thick. They want one person, and go
// round another as if he were a post: he has been bitten, and whatever they go by, he no longer has it.
//   stage.reachers.on      0 nobody there and the door shut, 0.5 finger tips and a few hands that feel about, 1 all of them out
//   stage.reachers.want    where the one is they want (Vector3; a place on the floor will do)
//   stage.reachers.ignore  the Body they make room for. If he stands close before the slit, back to it or face to it, they come
//                          out over his shoulders and past his sides
//   stage.reachers.touch   a place on the arm beside his left hand, every frame: where he may lay the back of it
//                          (stage.reachers.lay(b, k) puts it there)
//   stage.reachers.stand   where his feet belong for that (Vector3): with his back almost against the bars, or they do not get past him
import * as THREE from 'three';
import { makeRig, qdeg, BONE_INDEX, BONE_NAMES } from '../sculpt/rig.js';
import { twoBone, setWorldQuat, worldQuat, clamp, sat, smooth, mixf, Spring } from '../actor/ik.js';
import { noise2 } from '../../core/rng.js';
import { loadGeometry } from '../assets.js';
import { skinMaterial, TABLES } from '../render/skin.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = Math.random, FORE = 0.255, UPPER = 0.285;
// each of them: which arm, how high the slit holds it, whose skin and sleeve (render/dead.js), how much life is in it, and how
// it gets past somebody who stands before the door: over his shoulder or beside him, on his left (1) or right (-1), how high
// (and how far behind him his hand stays: on the side he is turned to nobody gets further than round his back)
const ARMS = [['L', 1.665, 2.2813, 1.0, { over: 1 }], ['R', 1.535, 1.1719, 0.9, { over: -1 }], ['L', 1.375, 0.1563, 0.85, { by: 1, y: 1.225, back: -0.02, wide: 0.05, far: 0.03 }], ['R', 1.045, 3.1406, 0.95, { by: -1, y: 1.03, back: 0.15, off: 0.20, wide: -0.12, turn: -0.45, far: -0.075 }], ['L', 0.845, 3.7344, 0.8, { by: 1, y: 0.90, back: 0.05 }],
  // and those of whom there is no more to see than the fingers
  ['R', 1.93, 2.4844, 0.6], ['L', 1.80, 3.7344, 0.7]];
const BARS = [0.62, 1.22, 2.18], BAR = 0.13;           // flat steel across the slit, this far in front of it
const FING = ['f1', 'f2', 'f3', 'f4'];

// the other arm is this one in a mirror
function mirror(g) {
  const o = new THREE.BufferGeometry(), n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Uint8Array(n * 4), I = g.index.array, J = new I.constructor(I.length), swap = BONE_NAMES.map((b) => BONE_INDEX[b.replace(/L$/, 'R')] ?? 0);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const m = k ? 1 : -1; P[i * 3 + k] = g.attributes.position.getComponent(i, k) * m; N[i * 3 + k] = g.attributes.normal.getComponent(i, k) * m; } for (let k = 0; k < 4; k++) S[i * 4 + k] = swap[g.attributes.skinIndex.getComponent(i, k)]; }
  const turn = (a, b) => { for (let t = 0; t < a.length; t += 3) { b[t] = a[t]; b[t + 1] = a[t + 2]; b[t + 2] = a[t + 1]; } return b; }; turn(I, J);
  for (const k of ['skinWeight', 'aMatA', 'aMatB', 'aEx', 'aAO']) o.setAttribute(k, g.attributes[k]); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); o.setIndex(new THREE.BufferAttribute(J, 1)); if (g.userData.shade) o.userData.shade = turn(g.userData.shade, new g.userData.shade.constructor(g.userData.shade.length)); return o;
}

const a = V(), b = V(), c = V(), d = V(), u = V(), w = V(), n = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), X = V(), Y = V(), Z = V();
class Arm {
  constructor(geo, mat, side, y, life, i, past) {
    this.past = past || null; this.tip = !past; this.near = this.push = this.held = 0; this.H = V(-1); this.Fd = V(-1);
    this.s = side; this.m = side === 'L' ? 1 : -1; this.i = i; this.y0 = y; this.life = life; this.rig = makeRig(); this.B = this.rig.by; this.seed = 17.3 * (i + 1);
    const g = this.group = new THREE.Group(); this.mesh = new THREE.SkinnedMesh(geo, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; g.add(this.rig.bones[0], this.mesh); g.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.rig.bones); this.mesh.bind(this.skeleton, new THREE.Matrix4());
    this.P = [0, 1, 2].map(() => new Spring(1.9 + 0.5 * life, 0.72)); this.W = V(); this.G = V(); this.t = 0; this.go = 1 + i; this.r = 0; this.pull = 0; this.y = y; this.dy = new Spring(0.7, 0.9, y); this.roll = new Spring(1.6, 0.8); this.bend = [new Spring(2.0, 0.75), new Spring(2.0, 0.75)];
    this.F = [0, 1, 2, 3, 4].map(() => ({ c: new Spring(4.2, 0.62, 0.3), tw: 0, next: 1 + 3 * R() })); this.soft = 0; this.first = true;
  }
  n(f, k) { return noise2(this.t * f + this.seed, k); }
  // man: what is known of the one who stands there (Guard, below), body: whether he is there now
  step(dt, slit, on, want, man, body, others) {
    this.t += dt; const L = this.life, { x, z } = slit, p = this.past, near = want ? smooth(3.4, 1.25, Math.hypot(want.x - x, want.z - z)) : 0, hot = on * (0.25 + 0.75 * near) * L, open = slit.open ?? 1;
    this.near += ((man && p ? man.near : 0) - this.near) * (1 - Math.exp(-dt * 3)); const held = this.held = man && p?.by === 1 ? man.held : 0;
    // throwing itself forward: out in a quarter of a second, straining there, and back slowly
    this.go -= dt * (0.3 + hot) * (1 - held); if (this.go < 0) { this.go = 0.9 + 2.6 * R(); this.la = 0; this.lt = [0.24 + 0.12 * R(), 0.30 + 0.8 * R(), 0.5 + 0.4 * R()]; this.lk = (0.5 + 0.5 * R()) * hot; this.onlunge?.(this, this.lk); }
    let lunge = 0, claw = 0; if (this.lt) { const [p0, h, r] = this.lt, t = this.la += dt; lunge = this.lk * (t < p0 ? smooth(0, p0, t) : 1 - smooth(p0 + h, p0 + h + r, t)); claw = this.lk * smooth(p0 * 0.7, p0 + 0.18, t) * (1 - smooth(p0 + h * 0.8, p0 + h + 0.3, t)); if (t > p0 + h + r) this.lt = null; } this.push = lunge;
    // now and then one is drawn back in and comes out again somewhere else. Not while he stands among them: then they have a way out and keep to it
    this.away = (this.away ?? 6 + 9 * R()) - dt * (1 - this.near); if (this.away < 0 && !this.lt) { this.gone = 1.1; this.away = 9 + 12 * R(); } if (this.gone > 0) { this.gone -= dt; if (this.gone < 0.6 && !this.moved) { this.moved = true; this.y = this.y0 + (R() - 0.5) * 0.09; } } else this.moved = false;
    const G = a.set(x, this.dy.step(mixf(this.y, this.y0, this.near) + 0.012 * this.n(0.25, 3), dt), z + 0.010 * this.m), still = this.gone > 0 ? 0 : 1, calm = 1 - 0.6 * this.soft * (1 - 0.6 * this.near);
    let reach = this.tip ? still * smooth(0.03, 0.5, on) * (0.075 + 0.03 * this.n(0.21, 5) + 0.035 * lunge) - 0.10
      : still * (smooth(0.03, 0.5, on) * (0.10 + 0.07 * this.n(0.21, 5)) + hot * (0.27 + 0.10 * this.n(0.33, 7) * (1 - 0.6 * this.near)) + 0.20 * this.near * on + lunge * 0.20 * calm) - 0.10 * (1 - smooth(0.01, 0.25, on * still));
    if (man && p?.over) reach -= 0.27 * this.near * smooth(0.30, 0.70, man.face * p.over);   // he turns his face to that side: it draws back to behind his ear
    reach = this.out = (this.out ?? reach) + clamp(clamp(reach, -0.10, 0.66) - (this.out ?? reach), -0.75 * dt, 1.5 * dt);
    // where to
    if (want) { b.set(want.x, want.y < 0.6 ? want.y + 1.22 : want.y, want.z).sub(G); } else b.set(-1, -0.2, 0); const far = Math.max(0.3, b.length()); b.divideScalar(far); b.y += 0.10 * this.n(0.27, 9) - 0.05; b.z += 0.16 * this.n(0.23, 11) * (1 - 0.5 * hot); const hz = Math.atan2(b.z, -b.x), side = mixf(0.24, 0.95, smooth(0.20, 0.42, reach)) * (this.tip ? 0.3 : 1), hl = clamp(hz, -side, side), hy = clamp(b.y / Math.hypot(b.x, b.z), -0.55, 0.45); b.set(-Math.cos(hl), hy, Math.sin(hl)).normalize();
    const aim = w.copy(G).addScaledVector(b, Math.min(reach, 0.53)); aim.y -= 0.035 * (1 - hot) * sat(reach / 0.2);
    // past him: first to the place beside him where there is room, and from there on toward the one behind his back
    if (this.near > 0.01) { const Q = man.gate(p, d), l = n.copy(Q).sub(G).length(), on1 = reach - l; n.multiplyScalar(Math.max(0, Math.min(reach, l)) / l).add(G); this.past1 = on1; if (on1 > 0) n.addScaledVector(man.to, on1); n.y += 0.010 * this.n(0.4, 17); n.addScaledVector(man.side, (p.over || p.by) * (0.012 + 0.012 * this.n(0.3, 18)) * (1 - held)); aim.lerp(n, this.near); }
    for (let k = 0; k < 3; k++) this.P[k].step(aim.getComponent(k), dt); const T = c.set(this.P[0].x, this.P[1].x, this.P[2].x); if (this.first) { for (let k = 0; k < 3; k++) { this.P[k].x = aim.getComponent(k); this.P[k].v = 0; } T.copy(aim); }
    // he is in the way: they give, and go by on the side that is nearer to the one they want
    let soft = 0; if (body) for (let pass = 0; pass < 2; pass++) man.limbs.forEach(([A0, A1, rr], j) => { for (const [k, lim] of [[0.085, 0.052], [0.165, 0.030], [-0.02, 0.036], [-0.13, 0.044]]) {
      if (k < -0.1 && !(this.near > 0.3)) continue; const mine = held > 0 && j === man.hand, by = p?.by === 1 && man.up && j === man.hand - 1 ? 0.3 : 1; u.copy(T).sub(G); const l = u.length() || 1; u.divideScalar(l); d.copy(T).addScaledVector(k > 0 && this.near > 0.3 ? this.H : k < -0.1 ? this.Fd : u, k); const t = clamp(n.copy(d).sub(A0).dot(w.copy(A1).sub(A0)) / Math.max(1e-6, w.lengthSq()), 0, 1); n.copy(d).sub(w.multiplyScalar(t).add(A0)); const e = n.length(), gap = e - (mine ? 0.012 : rr * by) - (mine ? 0.022 : lim * by); if (!mine) soft = Math.max(soft, smooth(0.10, 0.015, gap)); if (gap > (mine ? 0 : 0.012)) continue;
      n.divideScalar(e || 1); const back = n.dot(u); n.addScaledVector(u, -back); if (this.near > 0.3) { w.copy(p.over ? UP : man.side).multiplyScalar(p.over ? 1 : p.by).addScaledVector(u, -u.dot(p.over ? UP : man.side) * (p.by || 1)); n.lerp(w, j > 2 && j < 7 ? this.near : 0.5 * this.near); } if (n.lengthSq() < 0.02) n.set(0, 1, -0.35).addScaledVector(u, -u.y); n.normalize(); const s = Math.min(0.10, 0.012 - gap); T.addScaledVector(n, s * 0.8).addScaledVector(u, -s * (this.near > 0.3 ? 0.1 : 0.45));
    } });
    // they lie over and under each other, not through
    for (const o of others) if (o !== this && o.out > 0.02) { const up = this.y0 > o.y0 ? 1 : -1; u.copy(T).sub(G); const l = u.length() || 1; u.divideScalar(l); for (const k of [-0.10, 0.02, 0.10]) { d.copy(T).addScaledVector(u, k); const g0 = o.G; w.copy(o.W).sub(g0); const ll = w.lengthSq(), t = clamp(n.copy(d).sub(g0).dot(w) / Math.max(1e-5, ll), 0, 1 + 0.12 / Math.sqrt(Math.max(1e-4, ll))); n.copy(g0).addScaledVector(w, t); if (Math.hypot(d.x - n.x, d.z - n.z) < 0.07) T.y += up * 0.5 * clamp(0.072 - (d.y - n.y) * up, 0, 0.06); } }
    // the flat bars: above them or below them, as the slit holds the arm
    u.copy(T).sub(G); if (u.lengthSq() > 1e-6) { u.normalize(); for (const yb of BARS) { const up = this.y0 > yb ? 1 : -1; let o = 0; for (const k of [0, 0.05, 0.10, 0.15]) { const X0 = T.x + u.x * k, e = (T.y + u.y * k - yb) * up, g = smooth(0.085, 0.045, Math.abs(X0 - x + BAR)); if (Math.abs(T.y - yb) < 0.3) o = Math.max(o, g * (0.088 - e)); } T.y += up * o; } }
    // ---- the arm through the slit. Up to the elbow it lies on a line through it, as slantwise as the width of the slit allows; past the elbow the forearm is free to turn
    const most = UPPER - 0.025 + (p?.far || 0) * this.near, slant = clamp(0.25 + ((slit.half?.(G.y) ?? 0.03) - 0.03) * 3.4, 0.25, 0.40), line = () => { u.copy(T).sub(G); let r = u.length(); if (r < 1e-4) { u.set(-1, 0, 0); r = 1e-4; } else u.divideScalar(r); if (T.x > x - 0.02) u.lerp(d.set(-1, 0, 0), smooth(x - 0.05, x + 0.02, T.x)).normalize();
      const h = Math.atan2(u.z, -u.x), k = clamp(h, -slant, slant), f = Math.hypot(u.x, u.z); d.set(-Math.cos(k) * f, u.y, Math.sin(k) * f); let o = 0.0; for (const yb of BARS) { const at = G.y + d.y / Math.max(0.3, -d.x) * BAR, e = at - yb; if (Math.abs(e) < 0.092) o = (e > 0 ? 0.092 : -0.092) - e; } d.y += o / BAR * Math.max(0.3, -d.x); d.normalize();   // and not through the flat bars in front
      w.copy(T).sub(G); const wu = w.dot(d); let D2 = FORE * FORE - (w.lengthSq() - wu * wu); if (D2 < 0) { w.addScaledVector(d, -wu).setLength(FORE); T.copy(G).addScaledVector(d, wu).add(w); D2 = 0; } return T.x > x ? -FORE : wu - Math.sqrt(D2); };
    let e = line(); for (let k = 0; k < 4 && e > most; k++) { const o = most - e, on1 = this.near > 0.5 ? Math.min(-o, Math.max(0, this.past1)) : 0; if (on1 > 0) { T.addScaledVector(man.to, -on1); this.past1 -= on1; } T.addScaledVector(u, o + on1); e = line(); } e = Math.min(e, most);
    this.soft += (soft - this.soft) * (1 - Math.exp(-dt * (soft > this.soft ? 9 : 2.5))); for (let k = 0; k < 3; k++) { const o = T.getComponent(k), v = this.P[k]; if (Math.abs(o - v.x) > 1e-5) { v.v += clamp(o - v.x, -0.05, 0.05) * 2; v.x = mixf(v.x, o, 1 - Math.exp(-dt * 12)); } } T.set(this.P[0].x, this.P[1].x, this.P[2].x); e = Math.min(line(), most); this.W.copy(T); this.G.copy(G); this.e = e;
    if (this.lt) { const k = lunge * 0.0016; T.y += k * Math.sin(this.t * 47 + this.i); T.z += k * Math.sin(this.t * 55 + this.i * 2); }
    const E0 = b.copy(G).addScaledVector(d, e), S = n.copy(E0).addScaledVector(d, -UPPER);
    const B = this.B, s = this.s, J = this.rig.J['uarm' + s], ro = this.rig.bones[0]; ro.quaternion.setFromAxisAngle(UP, -Math.PI / 2); ro.position.copy(S).sub(w.copy(J).applyQuaternion(ro.quaternion)); this.group.updateMatrixWorld(true);
    u.copy(T).sub(S).normalize(); w.copy(E0).sub(S); w.addScaledVector(u, -w.dot(u)); w.y -= 0.02; twoBone(B['uarm' + s], B['farm' + s], B['hand' + s], T, w, false);
    // ---- the hand: edgewise through the slit, turned over outside, and bent after the one it wants
    const f = u.setFromMatrixPosition(B['hand' + s].matrixWorld).sub(w.setFromMatrixPosition(B['farm' + s].matrixWorld)).normalize(), out = smooth(0.05, 0.20, x - T.x); this.Fd.copy(f); if (want) { w.set(want.x, want.y < 0.6 ? want.y + 1.22 : want.y, want.z).sub(T).normalize(); } else w.set(-0.6, -0.8, 0); w.y += -0.45 * (1 - hot) + 0.30 * this.n(0.4, 13) * (1 - 0.6 * this.near) - 0.35 * claw; w.normalize(); const bd = out * (0.55 + (0.3 + (p?.turn || 0)) * this.near - 0.2 * lunge); const ax = d.crossVectors(f, w), ang = Math.asin(clamp(ax.length(), 0, 1)); ax.normalize(); const al = this.bend[0].step(clamp((f.dot(w) < 0 ? 1.2 : ang) * bd, -0.9, 0.9), dt); Y.copy(f).applyAxisAngle(ax, al); this.H.copy(Y);
    const pr = this.roll.step(out * clamp(0.55 + 0.55 * this.n(0.31, 15) * (1 - 0.7 * held) + 0.3 * claw, 0, 1.15) * (1 - (p?.by === 1 ? 0.55 : 0) * this.near) * (1 - 0.5 * held), dt); X.set(0, 0, -this.m).lerp(w.set(0.25, -1, 0), clamp(pr, 0, 1)); X.addScaledVector(Y, -X.dot(Y)).normalize().multiplyScalar(-this.m); Y.negate(); Z.crossVectors(X, Y); setWorldQuat(B['hand' + s], q.setFromRotationMatrix(m.makeBasis(X, Y, Z)));
    { const h = B['hand' + s].quaternion, t = 2 * Math.atan2(h.y, h.w), k = t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t; B['ftw' + s].quaternion.setFromAxisAngle(UP, clamp(k, -2, 2) * 0.6); B['ftw' + s].updateMatrixWorld(true); }
    this.fingers(dt, hot, lunge, claw, out); this.r = Math.max(0, x - T.x); this.first = false;
  }
  // every finger for itself: a slow feeling about, a start of its own now and then, and when the arm is at its end the
  // claw closes from the little finger to the first
  fingers(dt, hot, lunge, claw, out) {
    const B = this.B, s = this.s, M = this.m, calm = (1 - 0.75 * this.soft) * (1 - 0.8 * this.held), hook = this.tip ? 0.16 : 0; this.F.forEach((f, i) => {
      f.next -= dt * (0.5 + hot); if (f.next < 0) { f.next = 0.8 + 3.5 * R(); f.tw = (R() - 0.35) * 0.7 * calm; } f.tw *= Math.exp(-dt * 6);
      const late = i === 4 ? 0.10 : 0.06 * (3 - i); f.cl = (f.cl ?? 0) + (claw - (f.cl ?? 0)) * (1 - Math.exp(-dt / (0.05 + late))); const o = lunge * (1 - f.cl) * 0.34;
      const k = f.k = f.c.step(mixf(0.16, 0.30, out) + hook + 0.15 * this.n(0.35 + 0.13 * i, 20 + i) * (0.6 + hot) + f.tw - o + 0.62 * f.cl * calm - 0.10 * this.soft, dt);
      if (i < 4) { const sp = (1.5 - i) * 7 * (1 - sat(k * 1.3)) * (0.35 + 0.65 * out) + 3 * this.n(0.4, 30 + i); qdeg(-sp, 0, M * -clamp(-14 + k * 88, -26, 86), B[FING[i] + 'a' + s].quaternion); qdeg(0, 0, M * -clamp(10 + k * 98 + 16 * f.cl, 2, 108), B[FING[i] + 'b' + s].quaternion); }
      else { qdeg(-16 - 14 * k, M * (-8 - 34 * k) * out, M * (-4 - 26 * k), B['tha' + s].quaternion); qdeg(-5 - 12 * k, 0, M * -(4 + 46 * k), B['thb' + s].quaternion); } });
    B['hand' + s].updateMatrixWorld(true);
  }
}
// the one they do not want, as sticks with a thickness
const pool = Array.from({ length: 8 }, () => [V(), V(), 0]);
function limbs(b0) { const g = (o, bone) => o.setFromMatrixPosition(b0.b[bone].matrixWorld); let i = 0; const put = (p, e, r) => { const o = pool[i++]; g(o[0], p); g(o[1], e); o[2] = r; return o; }; put('hips', 'chest', 0.155); put('chest', 'neck', 0.15); { const o = put('neck', 'head', 0.105); o[1].y += 0.10; } for (const s of ['L', 'R']) { put('uarm' + s, 'farm' + s, 0.058); const o = put('farm' + s, 'hand' + s, 0.046); d.copy(o[1]).sub(o[0]).normalize(); o[1].addScaledVector(d, 0.13); } { const o = put('head', 'head', 0.078); o[0].y += 0.045; d.set(0, 0, 1).transformDirection(b0.b.head.matrixWorld); o[1].copy(o[0]).addScaledVector(d, 0.10); } pool.length = 8; return pool.slice(0, i); }
// and how there is a way past him: where his shoulders and sides are, seen from the door
const STAND = 0.36;                                    // his feet, this far before the door
class Guard {
  constructor() { this.near = this.held = this.face = 0; this.to = V(-1); this.side = V(0, 0, 1); this.mid = V(); this.neck = V(); this.sh = [V(), V()]; this.hand = 4; this.limbs = null; }
  read(body, slit, want, touch, dt) {
    this.dt = dt; this.door = slit.x;
    const at = (o, n0) => o.setFromMatrixPosition(body.b[n0].matrixWorld); this.limbs = limbs(body); at(this.neck, 'neck'); at(this.mid, 'hips'); at(this.sh[0], 'uarmL'); at(this.sh[1], 'uarmR'); at(this.side, 'thighL').sub(at(u, 'thighR')).setY(0).normalize(); this.back = this.side.z > 0 ? 1 : -1; this.side.multiplyScalar(this.back); if (this.back < 0) [this.sh[0], this.sh[1]] = [this.sh[1], this.sh[0]];
    const dx = slit.x - this.mid.x, dz = this.mid.z - slit.z; this.near = smooth(0.80, 0.58, dx) * smooth(0.10, 0.25, dx) * smooth(0.34, 0.18, Math.abs(dz)) * smooth(0.5, 0.8, Math.abs(this.side.z));
    this.face = u.set(0, 0, 1).transformDirection(body.b.head.matrixWorld).dot(this.side);
    this.up = this.limbs[this.hand][1].y > 0.98;   // while his own hand is on its way to one of them, that one stays where it is
    if (want) { u.set(want.x - this.mid.x, 0, want.z - this.mid.z).normalize(); u.x = Math.min(u.x, -0.6); u.normalize(); this.to.lerp(u, 1 - Math.exp(-dt * 4)).normalize(); }
    const h = this.limbs[this.hand][1], k = this.back > 0 ? smooth(0.16, 0.07, Math.min(h.distanceTo(touch), u.setFromMatrixPosition(body.b.handL.matrixWorld).distanceTo(touch))) * this.near : 0; this.held += (k - this.held) * (1 - Math.exp(-dt * 6)); return this;
  }
  // he is gone: what is known of him serves the arms that are still on their way back from where he was
  leave(dt) { this.dt = dt; this.near = 0; this.held *= Math.exp(-dt * 6); return this.limbs ? this : null; }
  // the place beside him where an arm finds room
  gate(p, o) { o = this.way(p, o); o.x = Math.min(o.x, this.door - (p.off || 0.28)); return o; }
  way(p, o) {
    const s = p.over || p.by, S = this.sh[s > 0 ? 0 : 1]; if (p.over) return o.copy(this.neck).lerp(S, 1.12).setY(Math.max(this.neck.y - 0.02, S.y) + 0.118);
    o.copy(this.mid).setY(p.y); let l = 0.30; for (let j = 3; j < 7; j++) { const [A0, A1, rr] = this.limbs[j]; if (j === this.hand && s * this.back > 0 && A1.y > 0.98) continue; for (let k = 0; k <= 4; k++) { n.copy(A0).lerp(A1, k / 4); if (Math.abs(n.y - p.y) > 0.13) continue; const q0 = n.sub(this.mid).dot(this.side) * s; if (q0 > 0) l = Math.max(l, q0 + rr + 0.010); } } l = Math.min(l, 0.36) + 0.052 + (p.wide || 0); if (!(s * this.back > 0 && this.up)) this['l' + s] = mixf(this['l' + s] ?? l, l, 1 - Math.exp(-3 * this.dt)); else this['l' + s] ??= l; return o.addScaledVector(this.side, s * this['l' + s]).addScaledVector(this.to, -(p.back || 0));
  }
}

export class Reachers {
  // slit: the door (mine/door14.js) with the middle of its slit at x, z; they come out toward -x
  constructor(slit, noise, keys) {
    this.slit = slit; this.on = 0; this.want = null; this.ignore = null; this.k = 0; this.keys = keys; this.noise = noise; this.group = new THREE.Group(); this.group.visible = false; this.arms = []; this.man = new Guard(); this.shake = new Spring(6.5, 0.22);
    this.stand = V(slit.x - STAND, 0, slit.z - 0.15); this.touch = V(slit.x - 0.55, 1.19, slit.z + 0.30);
  }
  async load() { const g = await loadGeometry('deadarm'), h = mirror(g); ARMS.forEach(([s, y, seed, life, past], i) => { const A = new Arm(s === 'L' ? g : h, skinMaterial(TABLES.zombie, this.noise, { dead: seed }), s, y, life, i, past); A.onlunge = (q, k) => { this.shake.v += k * 5 * q.m; this.onlunge?.(V(this.slit.x - q.r, q.P[1].x, this.slit.z), k); }; this.arms.push(A); this.group.add(A.group); }); return this; }
  // the one they do not want lays the back of his left hand on it: k 0..1 how far he has got. Goes where the pose of a person is made (mate.pose)
  lay(b, k) {
    const H = b.hand.L, sn = Math.sin(b.yaw), c = Math.cos(b.yaw), put = (o, l, y, f) => o.set(c * l + sn * f, y, -sn * l + c * f);
    put(X, 0.74, 0.66, 0.12).normalize(); put(Y, 0.12, 0.22, -1); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); (H.q ||= new THREE.Quaternion()).setFromRotationMatrix(m.makeBasis(X, Y, Z)); H.p.copy(this.touch); H.pole = put(H.pole || V(), 0.05, -0.8, -0.6); H.w = smooth(0, 1, k); H.on = H.w > 0.01; H.free = 1; H.grip = 0.30;
  }
  get meshes() { return this.arms.map((q) => q.mesh); }
  reset() { this.on = this.k = 0; this.want = this.ignore = null; this.slit.set?.(0); this.update(0); }
  update(dt) {
    this.k += clamp(this.on - this.k, -0.9 * dt, 0.7 * dt); const see = this.k > 0.01, K = this.keys; if (see !== this.group.visible) { this.group.visible = see; if (K) { const mine = new Set(this.meshes); K.actors = K.actors.filter((o) => !mine.has(o)); if (see) K.actors.push(...mine); } for (const q of this.arms) q.first = true; } if (!see) { this.slit.set?.(0); return; } if (dt <= 0) return;
    const b0 = this.ignore && this.ignore.group.visible !== false ? this.ignore : null, man = b0 ? this.man.read(b0, this.slit, this.want, this.touch, dt) : this.man.leave(dt); let push = 0; for (const q of this.arms) push += q.push * q.m; this.slit.set?.(smooth(0.02, 0.75, this.k), clamp(this.shake.step(push * 0.5, dt), -1.5, 1.5));
    for (const q of this.arms) q.step(dt, this.slit, this.k, this.want, man, !!b0, this.arms);
    // the back of the dead hand beside him, on the side where he is; a palm's half thickness away from it
    const q0 = this.arms.find((o) => o.past?.by === 1); d.copy(q0.W).addScaledVector(q0.H, 0.125); if (man) { d.addScaledVector(man.side, -0.034); d.y -= 0.030; } this.touch.lerp(d, 1 - Math.exp(-dt * 8));
  }
}
