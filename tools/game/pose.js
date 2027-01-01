// Can a body be like this? Joint angles are read from the bones' own rotations (the rest pose is all zero, see sculpt/rig.js),
// places from their matrices. Shared by bugs.mjs and by anything that runs bodies without a picture; it uses nothing from outside.
// LIMITS: degrees a healthy grown-up gets to, with the ends of what is measured on people and a little for clothes and for bones that are simpler than ours.
// poseFaults(b, dt, full, put): put(kind, side, how far past the limit). full: false looks at knees and elbows only (the infected)
export function poseFaults(b, dt, full, put) {
  const B = b.b, D = 57.29578, S = b.poseS ||= { off: { L: 0, R: 0 }, tip: { L: 0, R: 0 }, still: 0 }, asin = (v) => Math.asin(Math.max(-1, Math.min(1, v))) * D;
  // where a bone that hangs down at rest points to, in its parent's frame, and how far it is turned about itself
  const hang = (q) => [2 * (q.w * q.z - q.x * q.y), 2 * (q.x * q.x + q.z * q.z) - 1, -2 * (q.y * q.z + q.w * q.x)], turn = (q) => { let a = 2 * Math.atan2(q.y, q.w) * D; return a > 180 ? a - 360 : a < -180 ? a + 360 : a; };
  // a wrist: how far to the palm (+) or the back, to the thumb (+) or the little finger, and how far the forearm is turned to bring the hand there. The
  // axes of the wrist go round with the forearm, so it is asked where the forearm is as the hand sees it
  const wrist = (q, m) => { const d = [-2 * (q.x * q.y + q.w * q.z), 2 * (q.x * q.x + q.z * q.z) - 1, -2 * (q.y * q.z - q.w * q.x)], k = Math.sqrt(Math.max(1e-6, (1 - d[1]) / 2)), sx = d[2] / (2 * k), sz = -d[0] / (2 * k), y = q.y * k + q.x * sz - q.z * sx, w = q.w * k + q.x * sx + q.z * sz; let t = 2 * Math.atan2(y, w) * D; if (t > 180) t -= 360; else if (t < -180) t += 360; return [Math.atan2(d[0] * m, -d[1]) * D, asin(-d[2]), t * m]; };
  const out = (kind, s, v, lo, hi) => { if (v < lo) put(kind, s, lo - v); else if (v > hi) put(kind, s, v - hi); };
  for (const s of ['L', 'R']) {
    const k = hang(B['shin' + s].quaternion), e = hang(B['farm' + s].quaternion); out('knee', s, Math.atan2(-k[2], -k[1]) * D, -3, 155); out('elbow', s, Math.atan2(e[2], -e[1]) * D, -6, 152);
    if (!full) continue;
    const m = s === 'L' ? 1 : -1, h = hang(B['thigh' + s].quaternion), f = B['foot' + s].quaternion, w = wrist(B['hand' + s].quaternion, m), U = B['uarm' + s].quaternion, u = hang(U), r = -turn(U) * m;
    out('knee sideways', s, asin(k[0]), -12, 12); out('elbow sideways', s, asin(e[0]), -18, 18);
    out('hip back/forward', s, Math.atan2(h[2], -h[1]) * D, -38, 132); out('hip in/out', s, asin(h[0]) * m, -36, 55); if (h[1] < -0.3) out('thigh turned', s, turn(B['thigh' + s].quaternion) * m, -48, 55);
    { const z = [2 * (f.x * f.z + f.w * f.y), 2 * (f.y * f.z - f.w * f.x), 1 - 2 * (f.x * f.x + f.y * f.y)], x = 2 * (f.x * f.y + f.w * f.z); out('ankle', s, Math.atan2(-z[1], Math.hypot(z[0], z[2])) * D, -46, 68); out('foot turned', s, Math.atan2(z[0], z[2]) * D * m, -45, 55); out('foot on edge', s, asin(x), -38, 38); }   // toes up .. toes down; the knee's own turning is in the second
    out('wrist to palm/back', s, w[0], -80, 84); out('wrist to thumb/little finger', s, w[1], -44, 30); out('forearm turned', s, w[2], -106, 102);
    out('upper arm turned', s, r, u[2] > 0.8 ? -50 : -86, 116);
    out('shoulder back', s, u[1] < 0.5 ? Math.atan2(u[2], Math.hypot(u[0], u[1])) * D : 0, -66, 999);
    for (let i = 1; i <= 4; i++) for (const [p, hi] of [['a', 98], ['b', 122]]) { const q = hang(B[`f${i}${p}${s}`].quaternion); out('finger', s, Math.atan2(-q[0] * m, -q[1]) * D, -24, hi); if (p === 'a') out('finger sideways', s, asin(q[2]), -26, 26); }
  }
  if (!full) return;
  const mul = (a, c) => ({ w: a.w * c.w - a.x * c.x - a.y * c.y - a.z * c.z, x: a.w * c.x + a.x * c.w + a.y * c.z - a.z * c.y, y: a.w * c.y - a.x * c.z + a.y * c.w + a.z * c.x, z: a.w * c.z + a.x * c.y - a.y * c.x + a.z * c.w });
  // a column of bones: bent forward, sideways, turned (the long axis first, the rest is the turn)
  const bend = (q) => { const y = [2 * (q.x * q.y - q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z + q.w * q.x)], c = Math.acos(Math.max(-1, Math.min(1, y[1]))) * D, l = Math.hypot(y[0], y[2]) || 1, t = turn(q); return [c * y[2] / l, c * y[0] / l, t]; };
  for (const [kind, q, lim] of [['back', mul(mul(B.sp1.quaternion, B.sp2.quaternion), B.chest.quaternion), [-32, 88, 42, 52]], ['neck', mul(B.neck.quaternion, B.head.quaternion), [-72, 64, 48, 84]], ['back at one place', B.sp2.quaternion, [-20, 42, 24, 30]]]) { const a = bend(q); out(kind + ' forward/back', '', a[0], lim[0], lim[1]); out(kind + ' sideways', '', a[1], -lim[2], lim[2]); out(kind + ' turned', '', a[2], -lim[3], lim[3]); }

  // ---- through oneself. The trunk is the body the clothes are made on: [bone, centre, half sizes]
  const at = (n, x = 0, y = 0, z = 0) => { const e = B[n].matrixWorld.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }, mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
  const deep = (p, n, c, r) => { const e = B[n].matrixWorld.elements, sc = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], x = p[0] - e[12], y = p[1] - e[13], z = p[2] - e[14], a = ((e[0] * x + e[1] * y + e[2] * z) / sc - c[0]) / r[0], g = ((e[4] * x + e[5] * y + e[6] * z) / sc - c[1]) / r[1], h = ((e[8] * x + e[9] * y + e[10] * z) / sc - c[2]) / r[2], k0 = Math.hypot(a, g, h); return k0 > 1.6 ? -1 : k0 * (1 - k0) / (Math.hypot(a / r[0], g / r[1], h / r[2]) || 1); };   // metres under the skin
  const TRUNK = [['hips', [0, -0.005, 0], [0.150, 0.100, 0.105]], ['sp1', [0, 0.03, 0.012], [0.135, 0.120, 0.100]], ['sp2', [0, 0.05, 0.008], [0.142, 0.120, 0.104]], ['chest', [0, 0.035, 0], [0.152, 0.170, 0.113]]], HEAD = ['head', [0, 0.085, 0.015], [0.072, 0.108, 0.092]], under = (p) => { let d = -1; for (const [n, c, r] of TRUNK) d = Math.max(d, deep(p, n, c, r)); return d; };
  // how near two bars come to each other
  const gap = (p, q, a, c) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], dot = (i, j) => i[0] * j[0] + i[1] * j[1] + i[2] * j[2], A = dot(u, u), E = dot(v, v), F = dot(v, w), C = dot(u, w), H = dot(u, v), cl = (x) => Math.max(0, Math.min(1, x)), den = A * E - H * H; let s1 = den > 1e-9 ? cl((H * F - C * E) / den) : 0, t = (H * s1 + F) / E; if (t < 0) { t = 0; s1 = cl(-C / A); } else if (t > 1) { t = 1; s1 = cl((H - C) / A); } return Math.hypot(w[0] + u[0] * s1 - v[0] * t, w[1] + u[1] * s1 - v[1] * t, w[2] + u[2] * s1 - v[2] * t); };
  const P = {}; for (const s of ['L', 'R']) P[s] = { sh: at('uarm' + s), el: at('farm' + s), wr: at('hand' + s), pa: at('hand' + s, 0, -0.055, 0), ti: at('f2b' + s, 0, -0.030, 0), li: at('f4b' + s, 0, -0.026, 0), th: at('thigh' + s), kn: at('shin' + s), an: at('foot' + s), he: at('foot' + s, 0, -0.085, -0.062), ba: at('toe' + s, 0, -0.018, 0), to: at('toe' + s, 0, -0.018, 0.075) };
  for (const s of ['L', 'R']) {
    const q = P[s], o = P[s === 'L' ? 'R' : 'L']; let d = -1; for (const t of [0.55, 0.78, 1]) d = Math.max(d, under(mix(q.sh, q.el, t))); put('upper arm in the trunk cm', s, (d + 0.012) * 100); d = -1; for (const t of [0.3, 0.65, 1]) d = Math.max(d, under(mix(q.el, q.wr, t))); put('forearm in the trunk cm', s, (d + 0.008) * 100);
    d = -1; for (const n of ['pa', 'ti', 'li']) d = Math.max(d, under(q[n])); put('hand in the trunk cm', s, (d - 0.012) * 100); d = -1; for (const n of ['wr', 'pa', 'ti', 'li']) d = Math.max(d, deep(q[n], ...HEAD)); put('hand in the head cm', s, (d - 0.014) * 100);
    for (const g of [q, o]) { const r = 0.066 - gap(q.pa, q.ti, mix(g.th, g.kn, 0.12), g.kn); put('hand in the thigh cm', s, (r - 0.016) * 100); }
  }
  const { L, R } = P; put('forearms through each other cm', '', (0.045 - gap(L.el, L.wr, R.el, R.wr)) * 100); put('shins through each other cm', '', (0.062 - gap(L.kn, mix(L.kn, L.an, 0.92), R.kn, mix(R.kn, R.an, 0.92))) * 100); put('feet through each other cm', '', (0.058 - gap(L.he, L.to, R.he, R.to)) * 100);

  // ---- feet and the floor
  S.still = Math.hypot(b.vel.x, b.vel.z) < 0.04 ? S.still + dt : 0; const up = at('hips')[1] - b.floor > 0.78;
  for (const s of ['L', 'R']) {
    const q = P[s], he = q.he[1] - b.floor, ba = q.ba[1] - b.floor, to = q.to[1] - b.floor, low = Math.min(he, ba, to); put('foot in the floor cm', s, (-0.015 - low) * 100);
    S.off[s] = up && S.still > 0.5 && low > 0.014 ? S.off[s] + dt : 0; if (S.off[s] > 0.7) put('stands with a foot in the air cm', s, low * 100); S.tip[s] = up && S.still > 0.5 && he - Math.min(ba, to) > 0.045 ? S.tip[s] + dt : 0; if (S.tip[s] > 1.2) put('stands on his toes cm', s, (he - ba) * 100);
  }
}
