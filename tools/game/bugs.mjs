// Plays a stretch of the game without pictures and looks for everything that would look wrong:
// node tools/game/bugs.mjs FROM[,FROM...] SECONDS. Several sections share one browser. Each kind of fault is listed with who, when and how bad.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { serve } from '../serve.mjs';
import { BOT } from './bot.js';
import { poseFaults } from './pose.js';
const [list = 'start', secs = '60', fps = '60'] = process.argv.slice(2), parts = list.split(','), from = parts[0], srv = await serve(0), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 200, height: 120 } }), t0 = Date.now();
p.on('pageerror', (e) => console.log('pageerror', (e.stack || e.message).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)); });
await p.goto(`http://127.0.0.1:${srv.address().port}/game-dev.html?auto=1&q=low&from=${from === 'start' ? '' : from}`, { timeout: 200000 }); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 200000 }); await p.evaluate(BOT); await p.evaluate('window.POSE = ' + poseFaults);
await p.evaluate(() => {
  const g = window.G, F = window.F = { t: 0, hits: new Map(), prev: new Map(), log: '' }, say = g.ui.say.bind(g.ui); g.ui.say = (w, t, s) => { F.log = t; say(w, t, s); }; g.ui.end = () => { F.end = true; };
  const put = (kind, who, v, lim) => { if (!(v > lim)) return; const k = kind + ' ' + who, h = F.hits.get(k) || { n: 0, max: 0, at: 0, log: '', first: F.t }; h.n++; if (v > h.max) { h.max = v; h.at = F.t; h.log = F.log; h.z = g.hero.pos.z; } F.hits.set(k, h); };
  const W = (b, n) => { const e = b.b[n].matrixWorld.elements; return [e[12], e[13], e[14]]; }, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), sub = (a, b) => a.map((v, i) => v - b[i]);
  window.CHECK = (dt, yaw = 0) => {
    F.hand = Math.abs(yaw - (F.yaw ?? yaw)) > 0.012 ? 0.15 : Math.max(0, (F.hand || 0) - dt); F.yaw = yaw; const steady = !(F.hand > 0);
    if ((g.story.black ?? 0) > 0.93) { F.prev.clear(); F.cy = g.stage.cage.root.position.y; return; }   // nothing can be seen
    const cp = g.camera.position, cf = g.camera.matrixWorld.elements, cam = { p: [cp.x, cp.y, cp.z], f: [-cf[8], -cf[9], -cf[10]] }, L = F.prev.get('cam'), ride = Math.abs(g.stage.cage.root.position.y - (F.cy ?? 0)) > 1e-4; F.cy = g.stage.cage.root.position.y;
    if (![...cam.p, ...cam.f].every(Number.isFinite)) put('NaN', 'camera', 1, 0); if (L && !ride) { const v = D(cam.p, L.p) / dt; put(g.cam.cutNow ? 'camera cut' : 'camera jump m/s', '', v, 9); const a = Math.acos(Math.max(-1, Math.min(1, cam.f[0] * L.f[0] + cam.f[1] * L.f[1] + cam.f[2] * L.f[2]))) * 57.3 / dt; put('camera whip deg/s', '', a, 260); if (L.v !== undefined && steady) put('camera jerk m/s2', '', Math.abs(v - L.v) / dt, 60); cam.v = v; } F.prev.set('cam', cam);
    if (g.ground.solidAt?.(cp.x, cp.y, cp.z, 0.02)) put('camera in wall', '', 1, 0); if ((g.cam.stage ?? 0) < 0.3) { const hd = W(g.hero.b, 'head'); let bl = 0; for (let i = 1; i < 10; i++) { const t = i / 10; if (g.ground.solidAt(cp.x + (hd[0] - cp.x) * t, cp.y + (hd[1] + 0.05 - cp.y) * t, cp.z + (hd[2] - cp.z) * t, 0.01)) { bl = 1; break; } } F.bl = bl ? (F.bl || 0) + dt : 0; put('hero hidden s', '', F.bl, 0.35); }
    const all = [['jonah', g.hero.b], ['marcus', g.mate.b], ...Object.entries(g.people).map(([n, q]) => [n, q.b]), ...g.attack.z.filter((z) => z.st !== 'off' && z.st !== 'dead').map((z, i) => ['dead' + i, z.b])].filter(([, b]) => b && b.group.visible && b.mesh.visible !== undefined);
    for (const [n, b] of all) {
      const hip = W(b, 'hips'), head = W(b, 'head'), q = { hip, head, toe: [W(b, 'toeL'), W(b, 'toeR')], hand: [W(b, 'handL'), W(b, 'handR')] }, P = F.prev.get(n), dead = n.startsWith('dead'); if (![...hip, ...head].every(Number.isFinite)) { put('NaN', n, 1, 0); continue; }
      const near = D(hip, cam.p) < 12; if (P && near && !ride && D(hip, P.hip) < 0.5) {
        const v = sub(head, P.head).map((x) => x / dt), hv = sub(hip, P.hip).map((x) => x / dt); if (P.v) { put('head shake m/s2', n, Math.hypot(...sub(v, P.v)) / dt, dead ? 220 : 70); put('hip snap m/s2', n, Math.hypot(...sub(hv, P.hv)) / dt, dead ? 220 : 70); } q.v = v; q.hv = hv;
        b.feet && ['L', 'R'].forEach((s, i) => { const f = b.feet[s]; if (!f.air && !(f.st > 0.65) && f.age > 0.06) put('foot slide cm/s', n, Math.hypot(q.toe[i][0] - P.toe[i][0], q.toe[i][2] - P.toe[i][2]) / dt * 100, dead ? 60 : 30); });
        ['L', 'R'].forEach((s, i) => { const h = b.hand?.[s]; const hvv = sub(q.hand[i], P.hand[i]).map((x) => x / dt); if (P.hvv?.[i]) put('hand snap m/s2', n + ' ' + s, Math.hypot(...sub(hvv, P.hvv[i])) / dt, dead ? 600 : 260); (q.hvv ||= [])[i] = hvv; if (h && h.w > 0.95 && !dead) { const E = b.handE?.[s]; if (!E || E.w < 0.97 || h.lent > 0 || h.on) return; const o = h.o || [0, 0, 0], t = [h.p.x + o[0], h.p.y + o[1], h.p.z + o[2]]; if (h.q) { const y = h.p.clone().set(0, 0.075, 0).applyQuaternion(h.q); t[0] += y.x; t[1] += y.y; t[2] += y.z; } { const a = b.ride ? h.ride || h.free || 0 : 0; if (a) { t[0] += b.ride.x * Math.cos(b.yaw) * a; t[1] += b.ride.y * a; t[2] -= b.ride.x * Math.sin(b.yaw) * a; } } put('hand misses cm', n + ' ' + s, D(t, q.hand[i]) * 100, 5); } });
      }
      if (near && !dead && b.feet && !(b.crouch > 0.05) && b.hipOff.y > -0.02) put('sunk hips cm', n, (0.86 - (hip[1] - b.floor)) * 100, 0); F.prev.set(n, q);
      if (near) for (const [m, c] of all) if (m > n && !dead && !m.startsWith('dead')) { const h2 = W(c, 'hips'); if (Math.abs(h2[1] - hip[1]) < 0.6) put('bodies overlap cm', n + '+' + m, (0.30 - Math.hypot(h2[0] - hip[0], h2[2] - hip[2])) * 100, 0); }
    }
    // is the pose possible at all? Every other step, and who is nearer than 12 m
    if ((F.n = (F.n || 0) + 1) % 2) for (const [n, b] of all) { const h = W(b, 'hips'); if (D(h, cam.p) < 12 && Number.isFinite(h[1])) window.POSE(b, dt * 2, !n.startsWith('dead'), (k, s, v) => put(k, s ? n + ' ' + s : n, v, 0)); }
    const h = g.hero.pos, M = F.stuck ||= { x: 0, z: 0, n: 0 }; if (F.go && Math.hypot(h.x - M.x, h.z - M.z) < 0.15 * dt) M.n += dt; else M.n = Math.max(0, M.n - dt * 2); put('stuck s', '', M.n, 9); M.x = h.x; M.z = h.z;
  };
});
for (const from of parts) {
  if (from !== parts[0]) await p.evaluate((n) => { const g = window.G; F.t = 0; F.hits.clear(); F.prev.clear(); F.log = ''; F.end = F.stuck = F.yaw = F.cy = undefined; F.i = F.hand = F.bl = 0; g.story.tries = 0; g.story.reset(n); }, from);
  let t = 0, end = false; const w0 = parts.length > 1 ? Date.now() : t0; while (t < +secs && !end && Date.now() - w0 < 85000) [t, end] = await p.evaluate((fps) => { const g = window.G; for (let i = 0; i < fps * 2 && !F.end; i++) { F.i = (F.i || 0) + 1; const [inp, go] = window.BOTIN(Math.floor(F.i * 30 / fps)); F.go = go; g.step(1 / fps, inp); F.t += 1 / fps; window.CHECK(1 / fps, inp.yaw); } return [F.t, !!F.end]; }, +fps);
  const r = await p.evaluate(() => [...F.hits].map(([k, h]) => [k, h])); console.log(`== ${from}: ${t.toFixed(0)}s${end ? ' reached the end' : ''}, ${r.length} kinds of fault`); for (const [k, h] of r.sort((a, c) => c[1].n - a[1].n)) console.log(`  ${k.padEnd(44)} x${String(h.n).padEnd(5)} worst ${h.max.toFixed(1).padStart(7)} at ${h.at.toFixed(1)}s z${(h.z ?? 0).toFixed(1)} 「${h.log.slice(0, 18)}」`);
}
await b.close(); srv.close();
