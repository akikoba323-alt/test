// Plays the prologue with a bot and photographs moments.
//   node tools/game/play.mjs OUT.png '<shots json>' [q] [w] [h] [from] [pressRate]
// shots: [["name","js condition on G","delay seconds after it turns true"], ...]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, shots, q = 'low', w = '768', h = '432', from = 'start', rate = '7'] = process.argv.slice(2);
const srv = await serve(0), port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { const t = m.text(); if (!/GL Driver|parallel_shader/.test(t)) console.log('[page]', t.slice(0, 1200)); }); p.on('pageerror', (e) => console.log('pageerror', e.message, e.stack.split('\n').slice(0, 4).join(' | ')));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?auto=1&q=${q}`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 90000 });
await p.evaluate(([from, rate]) => {
  if (from !== 'start') G.story.reset(from);
  window.T = 0; window.LOG = []; let ps = 0, last = '';
  window.BOT = (dt) => {
    const i = { ...NONE }, s = G.story, h = G.hero, c = G.cam; T += dt; const go = (x, z, run) => { const dx = x - h.pos.x, dz = z - h.pos.z, d = Math.hypot(dx, dz); if (d < 0.18) return true; const y = Math.atan2(dx, dz); let e = y - c.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); i.yaw = Math.max(-2.4 * dt, Math.min(2.4 * dt, e)); i.y = Math.cos(e) * Math.min(1, d * 1.5); i.x = -Math.sin(e) * Math.min(1, d * 1.5); i.run = !!run; return false; };
    const pr = G.ui.pr; if (s.clinch) { ps += dt * rate; if (ps > 1) { ps -= 1; i.act = true; } } else if (pr && pr.startsWith('act')) i.act = true; else if (pr && pr.startsWith('light')) i.light = true; else if (!h.locked && s.black < 0.5) { const z = h.pos.z, m = G.mate; if (z < -20.2 && Math.abs(h.pos.x) > 0.4) go(-0.1, -20.6); else if (z < -1.0 && s.open < 0.5) { if (m.pos.z - z > 0.9 || z > -4) go(-0.6, -1.4); } else if (z < -0.2) go(0, 1); else if (s.mode === 'talk' || G.undead.st === 'dead') { const dx = m.pos.x - h.pos.x, dz = m.pos.z - h.pos.z; if (Math.hypot(dx, dz) > 1.4) go(m.pos.x + 0.35, m.pos.z); } else if (z < 68.2) go(-0.34, Math.min(68.2, z + 3)); }
    const t = document.getElementById('sub'); const line = t.classList.contains('on') ? t.textContent : ''; if (line !== last) { last = line; if (line) LOG.push(T.toFixed(1) + ' z' + h.pos.z.toFixed(1) + ' ' + line); } return i;
  };
  window.RUN = (cond, delay, max) => { const f = new Function('G', 'return ' + cond); let n = 0; const dt = 1 / 60; while (!f(G) && n < max * 60) { G.step(dt, BOT(dt)); n++; } const ok = n < max * 60; for (let k = 0; k < delay * 60; k++) G.step(dt, BOT(dt)); return ok; };
}, [from, +rate]);
const files = [];
for (const [name, cond, delay] of JSON.parse(shots)) {
  const t0 = Date.now(), ok = await p.evaluate(([c, d]) => RUN(c, d, 150), [cond, delay || 0]);
  await p.evaluate(() => { const c = G.camera; c.updateMatrixWorld(); const m = c.projectionMatrix.clone().multiply(c.matrixWorldInverse); G.step(1 / 60, BOT(1 / 60)); G.post.n = 1; G.post.pv.copy(m); });
  const u = await p.evaluate(() => { G.stage.dead.cull(G.camera, true); G.stage.troops.cull(G.camera, true); G.draw(); return G.canvas.toDataURL('image/png'); });
  const f = `${out}.${files.length}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f);
  console.log(files.length - 1, name, ok ? '' : '** condition never met', await p.evaluate(() => `t=${T.toFixed(1)} hero=${G.hero.pos.x.toFixed(2)},${G.hero.pos.z.toFixed(1)} mate=${G.mate.pos.x.toFixed(2)},${G.mate.pos.z.toFixed(1)} ud=${G.undead.st} tri=${(G.r.info.render.triangles / 1e6).toFixed(2)}M calls=${G.r.info.render.calls}`), `${Date.now() - t0}ms`);
}
console.log((await p.evaluate(() => LOG)).join('\n')); await b.close(); srv.close();
if (files.length) execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, files.length > 4 ? '3' : '2', out, ...files]);
