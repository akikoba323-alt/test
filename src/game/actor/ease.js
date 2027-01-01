// Nothing about a body changes from one frame to the next. Whatever the scene asks for (a hand there, a
// bend here) may jump when one piece of business ends and another begins; what is left of the old one is
// carried over and let go of, with the speed it had.
import * as THREE from 'three';

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), ID = new THREE.Quaternion();
// n numbers that follow what is asked exactly, except when it jumps faster than `rate` per second
export class Glide {
  constructor(n, rate, w) { this.n = n; this.rate = rate; this.w = w; this.x = new Float64Array(n); this.last = new Float64Array(n); this.v = new Float64Array(n); this.o = new Float64Array(n); this.ov = new Float64Array(n); this.on = false; }
  reset() { this.on = false; }
  step(t, dt) {
    const { n, last, v, o, ov, x, w } = this;
    if (!this.on) { for (let i = 0; i < n; i++) { last[i] = x[i] = t[i]; v[i] = o[i] = ov[i] = 0; } this.on = true; return x; }
    let d = 0; for (let i = 0; i < n; i++) d += (t[i] - last[i] - v[i] * dt) ** 2;
    if (Math.sqrt(d) > this.rate * dt) for (let i = 0; i < n; i++) { o[i] += last[i] - t[i]; ov[i] += v[i]; v[i] = 0; } else for (let i = 0; i < n; i++) v[i] = (t[i] - last[i]) / dt;
    const e = Math.exp(-w * dt); for (let i = 0; i < n; i++) { const c = ov[i] + w * o[i]; o[i] = (o[i] + c * dt) * e; ov[i] = (ov[i] - w * c * dt) * e; last[i] = t[i]; x[i] = t[i] + o[i]; }
    return x;
  }
}
// the same for a direction in space. time(degrees) -> seconds: the way over is planned as a whole, with a bell-shaped speed
export class Turn {
  constructor(rate, w, time = null) { this.rate = rate; this.w = w; this.time = time; this.o0 = new THREE.Quaternion(); this.t = 1; this.T = 1; this.x = new THREE.Quaternion(); this.last = new THREE.Quaternion(); this.o = new THREE.Quaternion(); this.k = 1; this.on = false; }
  reset() { this.on = false; }
  step(t, dt) {
    if (!this.on) { this.x.copy(t); this.last.copy(t); this.o.identity(); this.on = true; return this.x; }
    const a = this.last.angleTo(t); if (a > this.rate * dt) { this.o.multiply(q0.copy(this.last).multiply(q1.copy(t).invert())); if (this.time) { this.o0.copy(this.o); this.T = this.time(this.o.angleTo(ID) * 57.3); this.t = 0; } }
    if (this.time) { this.t += dt; const u = Math.min(1, this.t / this.T); this.o.copy(this.o0).slerp(ID, u * u * u * (10 - 15 * u + 6 * u * u)); } else this.o.slerp(ID, 1 - Math.exp(-this.w * dt)); this.last.copy(t); return this.x.copy(this.o).multiply(t);
  }
}
// a place that is pushed about (a wall, a shoulder): what shows speeds up and slows down like a body does
export class Mass {
  constructor(acc, w, max) { this.acc = acc; this.w = w; this.max = max; this.p = [0, 0]; this.v = [0, 0]; this.o = [0, 0]; this.on = false; }
  reset() { this.on = false; }
  step(x, z, dt) {
    const { p, v, o } = this; if (!this.on || Math.hypot(x - p[0], z - p[1]) > 0.6) { p[0] = x; p[1] = z; v[0] = v[1] = o[0] = o[1] = 0; this.on = true; return o; }
    const dx = x - p[0], dz = z - p[1], ex = dx / dt - v[0], ez = dz / dt - v[1], e = Math.hypot(ex, ez), k = e > this.acc * dt ? this.acc * dt / e : 1; v[0] += ex * k; v[1] += ez * k; o[0] += v[0] * dt - dx; o[1] += v[1] * dt - dz;
    const m = Math.hypot(o[0], o[1]), q = Math.exp(-this.w * dt) * (m > this.max ? this.max / m : 1); o[0] *= q; o[1] *= q; p[0] = x; p[1] = z; return o;
  }
}
