// Wanders at random and never helps: node tools/game/fuzz.mjs FROM[,FROM...] SECONDS. Looks for bodies or the camera
// inside walls, numbers that stop being numbers, and a failed struggle that does not come back.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { serve } from '../serve.mjs';
const [list = 'racks', secs = '120'] = process.argv.slice(2), parts = list.split(','), from = parts[0], srv = await serve(0), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 400)); }); p.on('pageerror', (e) => console.log('pageerror', (e.stack || e.message).slice(0, 500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/game-dev.html?auto=1&q=low&from=${from}`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 70000 });
for (const from of parts) { if (from !== parts[0]) await p.evaluate((n) => { window.G.story.tries = 0; window.G.story.reset(n); }, from);
const r = await p.evaluate(({ secs }) => {
  const g = window.G, h = g.hero, o = { camIn: 0, bodyIn: 0, nan: 0, deaths: 0, z0: 99, z1: -99, n: 0, where: [] }; let yaw = 0, x = 0, y = 1, run = false, act = false, t0 = g.story.tries, T = performance.now();
  for (let i = 0; i < secs * 30; i++) {
    if (i % 40 === 0) { yaw = (Math.random() - 0.5) * 0.09; const a = Math.random() * 6.28; x = Math.sin(a); y = Math.cos(a) * 0.7 + 0.5; run = Math.random() < 0.5; act = Math.random() < 0.3; }
    g.step(1 / 30, { ...window.NONE, yaw, pitch: Math.sin(i * 0.02) * 0.012, x, y, run, act: act && !(i % 25) }); o.n++; const P = h.pos, C = g.camera.position; if (![P.x, P.z, C.x, C.y, C.z].every(Number.isFinite)) { o.nan++; break; }
    o.z0 = Math.min(o.z0, P.z); o.z1 = Math.max(o.z1, P.z); if (!h.locked && g.ground.solidAt(P.x, g.ground.lift + 1.0, P.z, 0)) { o.bodyIn++; if (o.where.length < 4) o.where.push(`body ${(P.x - window.CX_(P.z)).toFixed(2)},${P.z.toFixed(2)}`); } if (!h.locked && g.cam.stage < 0.02 && g.ground.solidAt(C.x, C.y, C.z, 0)) { o.camIn++; if (o.where.length < 8) o.where.push(`cam ${(C.x - window.CX_(C.z)).toFixed(2)},${C.y.toFixed(2)},${C.z.toFixed(2)}`); }
  }
  o.deaths = g.story.tries - t0; o.cp = g.story.cp; o.ms = ((performance.now() - T) / o.n).toFixed(2); return o;
}, { secs: +secs }); console.log(from, JSON.stringify(r)); }
await b.close(); srv.close();
