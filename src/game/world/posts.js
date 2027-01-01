// Men who stand guard for hours. The clips give them a job for the hands; this is what goes on underneath: the weight goes
// from one leg to the other, the chest rises, the rifle gets heavy and is taken up again, and whoever walks past is looked at.
// It lies over the pose that crowd.js has put together, so it does not matter which clip he is in.
import { noise2 } from '../../core/rng.js';
import { clamp, damp, smooth } from '../actor/ik.js';
import { Ramp } from '../actor/alive.js';
import { BONE_NAMES, BONE_INDEX, makeRig } from '../sculpt/rig.js';

const R = Math.random, J = makeRig().J, pick = (re) => BONE_NAMES.map((n, i) => (re.test(n) ? i : -1)).filter((i) => i >= 0), LEG = { L: pick(/^(thigh|shin)L$/), R: pick(/^(thigh|shin)R$/) }, TOP = pick(/^(?!root|thigh|shin|foot|toe)/), BACK = pick(/^(?!root|hips|thigh|shin|foot|toe)/), ARMS = pick(/^(clav|uarm|farm|ftw|hand|f\d|th[ab])/), SKULL = pick(/^(neck|head|jaw)$/), HAND = BONE_INDEX.handR * 12;
// how much of it each clip lets through: 0 low ready, 1 muzzle down, 5 at the shoulder, 6 directing, 9 against the wall, 10 at the bars
const FREE = { 0: 1, 1: 1, 5: 0.30, 6: 0.9, 9: 0.22, 10: 0.55 };
const joint = (out, o, n, v) => { const q = o + BONE_INDEX[n] * 12, b = J[n]; for (let r = 0; r < 3; r++) v[r] = out[q + r * 4] * b.x + out[q + r * 4 + 1] * b.y + out[q + r * 4 + 2] * b.z + out[q + r * 4 + 3]; return v; };
// small angles about a place: x nods forward, y turns left, z leans to his right
function turn(out, o, set, p, x, y, z) {
  for (const n of set) { const s = o + n * 12; for (let j = 0; j < 4; j++) { const t = j === 3 ? 1 : 0, X = out[s + j] - t * p[0], Y = out[s + 4 + j] - t * p[1], Z = out[s + 8 + j] - t * p[2]; out[s + j] = X + y * Z - z * Y + t * p[0]; out[s + 4 + j] = Y + z * X - x * Z + t * p[1]; out[s + 8 + j] = Z + x * Y - y * X + t * p[2]; } }
}
const a = [0, 0, 0], b = [0, 0, 0];

export class Poise {
  constructor(mind) {
    this.mind = mind; this.folk = []; this.T = 0; this.M = Array.from({ length: mind.n }, () => ({ s: R() * 731, side: new Ramp(0), on: R() < 0.5 ? 1 : -1, next: 1 + 9 * R(), up: new Ramp(0), heave: 6 + 20 * R(), br: R() * 6.28, k: 0, see: null, rest: 4 * R() }));
    const step = mind.step.bind(mind), write = mind.write.bind(mind); mind.step = (dt, A) => { step(dt, A); this.step(dt, A); }; mind.write = (i, out, o) => { write(i, out, o); this.write(i, out, o); };
  }
  // man i looks at p for a while, as soon as he has noticed
  look(i, p, secs = 1.8, late = 0.25 + 0.4 * R()) { const m = this.mind.M[i]; if (!m || m.aim) return; m.lookAt = { x: p.x, y: p.y ?? 1.6, z: p.z, a: this.mind.T + late, b: this.mind.T + late + secs }; this.M[i].rest = 3 + 6 * R(); }
  // everybody near p turns to it, each in his own time
  all(p, reach, secs) { const A = this.A; if (A) for (let i = 0; i < this.mind.n; i++) if (Math.hypot(A[i * 4] - p.x, A[i * 4 + 2] - p.z) < reach && Math.abs(A[i * 4 + 1] - (p.floor ?? 0)) < 1) this.look(i, p, secs * (0.7 + 0.6 * R()), 0.2 + 0.9 * R()); }
  step(dt, A) {
    this.T += dt; this.A = A; for (let i = 0; i < this.M.length; i++) {
      const q = this.M[i], m = this.mind.M[i], c = m.b !== m.a ? m.b : m.a; q.k = damp(q.k, m.v > 0.05 ? 0 : FREE[c] ?? 0, 2.5, dt); if (q.k < 0.01 && !FREE[c]) continue; q.br += dt * (1.45 + 0.25 * noise2(this.T * 0.05, q.s));
      if ((q.next -= dt) < 0) { const far = R() < 0.72; if (far) q.on = -q.on; const to = q.on * (0.45 + 0.55 * R()); q.side.go(to, 0.75 + 0.55 * Math.abs(to - q.side.x) + 0.3 * R()); q.next = far ? 7 - 11 * Math.log(1 - 0.95 * R()) : 3 + 5 * R(); } q.side.step(dt);
      if ((q.heave -= dt) < 0) { const on = q.up.to < 0.5; q.up.go(on ? 1 : 0, on ? 0.5 : 0.9); q.heave = on ? 0.55 + 0.2 * R() : 11 + 22 * R(); } q.up.step(dt);
      // somebody goes by
      q.rest -= dt; if (q.see) { const p = q.see.b.head.matrixWorld.elements, l = m.lookAt; if (!l || l.who !== q.see) q.see = null; else { l.x = p[12]; l.y = p[13]; l.z = p[14]; } } else if (q.rest < 0 && !m.aim && !m.lookAt) { for (const f of this.folk) { if (!f.group.visible || Math.abs((f.floor || 0) - A[i * 4 + 1]) > 1) continue; const d = Math.hypot(f.pos.x - A[i * 4], f.pos.z - A[i * 4 + 2]), v = Math.hypot(f.vel.x, f.vel.z); if (d < 3.4 && (v > 0.35 || R() < dt * 0.10)) { this.look(i, { x: f.pos.x, y: 1.6, z: f.pos.z }, 1.1 + 1.9 * R()); m.lookAt.who = f; q.see = f; break; } } if (q.rest < 0) q.rest = 0.4; }
    }
  }
  write(i, out, o) {
    const q = this.M[i], k = q.k; if (k < 0.01) return; const T = this.T, s = q.s, held = out[o] === out[o + HAND] && out[o + 3] === out[o + HAND + 3] && out[o + 7] === out[o + HAND + 7];
    // both legs lean about their ankles, so the pelvis goes over one foot and stays level; the back makes up for it
    const w = (0.036 * q.side.x + 0.0045 * noise2(T * 0.22, s) + 0.0022 * noise2(T * 0.75, s + 9)) * k / 0.86, f = (0.006 * noise2(T * 0.17, s + 20) + 0.0025 * noise2(T * 0.6, s + 30)) * k / 0.86;
    joint(out, o, 'thighL', a); joint(out, o, 'footL', b); const hx = a[0] - b[0], hy = a[1] - b[1]; for (const S of ['L', 'R']) turn(out, o, LEG[S], joint(out, o, 'foot' + S, a), f, 0, -w); const dx = w * hy, dy = -w * hx * 0.5, dz = f * hy; for (const n of TOP) { const z = o + n * 12; out[z + 3] += dx; out[z + 7] += dy; out[z + 11] += dz; }
    const br = Math.sin(q.br) * k, up = q.up.x * k; turn(out, o, BACK, joint(out, o, 'sp1', a), -0.006 * br - f * 0.6, 0.030 * noise2(T * 0.10, s + 40) * k + 0.05 * q.side.x * k, w * 0.62); turn(out, o, SKULL, joint(out, o, 'neck', a), 0.005 * br, -0.03 * q.side.x * k, w * 0.30);
    turn(out, o, ARMS, joint(out, o, 'chest', a), -0.007 * br - 0.055 * up + 0.022 * noise2(T * 0.13, s + 50) * k, 0.020 * noise2(T * 0.11, s + 60) * k + 0.02 * up, 0);
    if (held) out.copyWithin(o, o + HAND, o + HAND + 12);
  }
}
