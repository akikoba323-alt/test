// Somebody who is coming down with it and has not said so. What shows is what shows in any fever: he is cold, he walks with
// shorter and wider steps and lets the arms hang, the neck is stiff so that the shoulders turn with the head, now and then he
// is a moment late, and two fingers of the hurt arm draw in by themselves until he notices.
//   sick(b, dt, k)   every frame, after the pose and before b.update(dt). k: 0.2 not well, 0.6 bad. 0 lets go of it again
import { smooth, sat, clamp, wrap } from './ik.js';
import { noise2 } from '../../core/rng.js';

const yawOf = (o) => Math.atan2(o.matrixWorld.elements[8], o.matrixWorld.elements[10]), HURT = 'R', DEG = 180 / Math.PI;
export function sick(b, dt, k) {
  const S = b.ails ||= { k: 0, t: 0, J: {}, base: { stride: b.style.stride, arms: b.style.arms, gap: b.style.gap, lift: b.style.lift, sway: b.style.sway }, cold: 3, c: 0, yaw: 0, late: 0, calm: 5, look: null, draw: 5, d: 0, off: { L: [0, 0, 0, 0], R: [0, 0, 0, 0] } };
  if (k <= 0 && S.k < 0.005) { if (S.on) { for (const n in S.J) S.J[n].fill(0); Object.assign(b.style, S.base); if (b.nerves?.more === S.J) b.nerves.more = null; S.on = false; } return; }
  S.on = true; S.k += clamp(k - S.k, -0.35 * dt, 0.35 * dt); S.t += dt; const q = S.k, f = sat(q / 0.6), t = S.t, R = b.rnd, J = S.J, put = (n, x = 0, y = 0, z = 0) => { const o = J[n] ||= [0, 0, 0]; o[0] = x; o[1] = y; o[2] = z; }, n = (w, s) => noise2(t * w, s + b.seed);

  // ---- cold. Muscles that shiver do it six to eight times a second, a little all the time and then in a wave of some seconds, six of them a minute at the worst
  if ((S.cold -= dt) < 0) { S.cold = (8 + 9 * R()) / (0.5 + f); S.w = [0.9 + 0.5 * R(), 1.2 + 1.6 * R(), 1.4 + 0.8 * R()]; S.wt = 0; S.wk = 0.55 + 0.45 * R(); }
  let wave = 0; if (S.w) { const [u, h, d] = S.w; S.wt += dt; wave = S.wk * (S.wt < u ? smooth(0, u, S.wt) : 1 - smooth(u + h, u + h + d, S.wt)); if (S.wt > u + h + d) S.w = null; }
  const amp = 0.42 * f * (0.15 + 0.85 * wave), sh = (i) => amp * (Math.sin(t * 40.2 + i * 1.9 + 2.2 * n(0.9, i)) * 0.65 + Math.sin(t * 52.1 + i * 2.7 + 2.0 * n(1.1, i + 9)) * 0.45), up = f * (4.0 + 2.5 * wave);   // and he draws the shoulders up against it

  // ---- the neck does not want to turn: part of what the head has to do is done by the back
  { const a = wrap(yawOf(b.b.head) - yawOf(b.b.chest)) * DEG; S.yaw += (clamp(a, -70, 70) - S.yaw) * (1 - Math.exp(-dt * 5)); }
  const y = S.yaw * f, pitch = f * (4.5 + 1.2 * n(0.13, 3));
  put('sp2', 1.5 * f, 0.16 * y, 0.25 * sh(1)); put('chest', 2.0 * f + 0.30 * sh(2), 0.24 * y, 0); put('neck', 0.75 * pitch, -0.30 * y, 0.5 * f + 0.30 * sh(3)); put('head', 0.25 * pitch + 0.35 * sh(4), -0.06 * y, 0.35 * sh(5));
  put('clavL', 0, -2.5 * f, up + 0.8 * sh(6)); put('clavR', 0, 2.5 * f, -up - 0.8 * sh(7));
  for (const [s, m] of [['L', 1], ['R', -1]]) { put('uarm' + s, 0.5 * sh(8 + m), 0, -2.0 * m * f + 0.35 * sh(10 + m)); put('farm' + s, -3.0 * f + 1.0 * sh(12 + m), 0, 0); put('hand' + s, 1.1 * sh(14 + m), 0, 0);
    const h = b.hand[s], o = S.off[s], p = h.p; if (Math.abs(p.y - o[3]) < 1e-9) { p.x -= o[0]; p.y -= o[1]; p.z -= o[2]; } o[0] = 0.0016 * sh(16 + m); o[1] = 0.0020 * sh(18 + m); o[2] = 0.0016 * sh(20 + m); p.x += o[0]; p.y += o[1]; p.z += o[2]; o[3] = p.y; }   // a hand that holds on to something shakes where it holds

  // ---- two fingers draw in, the last ones first, tighten once more, and are stretched again when he becomes aware of it
  if ((S.draw -= dt) < 0) { S.draw = (9 + 11 * R()) / (0.6 + 0.7 * f); S.dt = 0; S.dh = 0.7 + 1.3 * R(); S.dk = (0.45 + 0.55 * R()) * (0.45 + 0.55 * f); }
  for (let i = 1; i <= 4; i++) { let c = 0; if (S.dt !== undefined) { const T = S.dt - (4 - i) * 0.13, h = S.dh; c = S.dk * [0, 0.16, 0.45, 0.9, 1][i] * (smooth(0, 0.55, T) * (0.78 + 0.22 * smooth(h * 0.55, h * 0.55 + 0.12, T)) * (1 - smooth(h + 0.55, h + 0.95, T)) - 0.10 * smooth(h + 0.75, h + 1.0, T) * (1 - smooth(h + 1.2, h + 1.9, T))); } put(`f${i}${HURT}`, c); put(`f${i}${HURT === 'R' ? 'L' : 'R'}`, 0); }
  if (S.dt !== undefined && (S.dt += dt) > S.dh + 2.6) S.dt = undefined;

  // ---- late: something moves and for a beat he goes on looking where he was looking
  { const L = b.look, l = S.look ||= [L.yaw, L.pitch]; S.calm -= dt; if (S.late <= 0 && S.calm < 0 && Math.hypot(L.yaw - l[0], L.pitch - l[1]) > 0.30) { if (R() < 0.35 + 0.45 * f) S.late = 0.35 + 0.35 * R(); S.calm = 5 + 9 * R(); } if (S.late > 0) { S.late -= dt; L.yaw = l[0]; L.pitch = l[1]; } else { l[0] = L.yaw; l[1] = L.pitch; } }

  // ---- the walk: shorter, flatter and wider steps, arms that hardly go along
  { const B = S.base, y2 = b.style; y2.stride = B.stride * (1 - 0.14 * f); y2.gap = B.gap + 0.018 * f; y2.arms = B.arms * (1 - 0.40 * f); y2.lift = B.lift * (1 - 0.22 * f); y2.sway = B.sway * (1 + 0.25 * f); }
  if (b.nerves) { if (b.jolt === J) b.jolt = {}; b.nerves.more = J; } else b.jolt = J;
}
