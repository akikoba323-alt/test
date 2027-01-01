// Watches one person while the game plays itself: node tools/game/look.mjs OUT.png FROM T0 STEP COUNT WHO VIEW
// WHO: jonah marcus irena holt man1 man2 woman1 z0..z3   VIEW: face body side back hand low, or game (the player's own camera)
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, from, t0, step, count, who = 'irena', view = 'face'] = process.argv.slice(2), E = process.env, srv = await serve(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +(E.W || 360), height: +(E.H || 360) }, deviceScaleFactor: +(E.DPR || 1) });
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('pageerror', (e.stack || e.message).slice(0, 600)));
await p.goto(`http://127.0.0.1:${srv.address().port}/game-dev.html?auto=1&q=${E.Q || 'medium'}&from=${from === 'start' ? '' : from}`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 80000 });
await p.evaluate(({ who, view, still, az, zoom, js }) => {
  const g = window.G; g.post.sync = true; window.B = { t: 0, log: [] }; const say = g.ui.say.bind(g.ui); g.ui.say = (w, t, s) => { B.log.push(`${B.t.toFixed(1)}s ${w}「${t}」`); say(w, t, s); }; if (js) (0, eval)(js);
  window.BODY = () => who === 'jonah' ? g.hero.b : who === 'marcus' ? g.mate.b : who[0] === 'z' && who.length === 2 ? g.attack.z[+who[1]]?.b : g.people[who]?.b;
  window.ADV = (sec) => { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { const h = g.hero, s = g.story, z = h.pos.z; let tx, tz; const tgt = s.aimAt && !(z < 0 && s.aimAt.z < z + 0.8 && Math.hypot(s.aimAt.x - h.pos.x, s.aimAt.z - z) > 2) ? s.aimAt : null; if (tgt) { tx = tgt.x; tz = tgt.z; } else { tz = z + (z < 0 ? 1.2 : 1.2); tx = z < 0 ? (window.WAY ? WAY(z) : CX_(tz)) : LANE_ ? LANE_(tz) : CX_(tz); }
    const dx = tx - h.pos.x, dz = tz - z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), e = Math.atan2(Math.sin(a - g.cam.yaw), Math.cos(a - g.cam.yaw)), go = d > 0.15 && !h.locked && !s.ride; g.step(1 / 30, { ...window.NONE, yaw: go ? Math.max(-0.05, Math.min(0.05, e * 0.12)) : 0, x: go ? -Math.sin(e) : 0, y: go ? Math.cos(e) : 0, act: (!!s.pr && !(i % 20)) || (s.clinch && !(i % 5)), crouch: !!s.duck && !h.crouch, run: !!g.mate.goal?.hurry }); B.t += 1 / 30; } };
  window.SHOT = () => { const c = g.camera, B_ = window.BODY(), q = B_ && B_.b.head.matrixWorld.elements, old = [c.position.clone(), c.quaternion.clone(), c.fov]; if (view !== 'game' && B_) { const V = { face: [1.5, 0.07, 0.065, 12.6, 22], body: [3.0, -0.62, -0.72, 38, 30], side: [3.0, -0.62, -0.72, 38, 90], back: [3.0, -0.5, -0.72, 38, 205], low: [1.5, -1.2, -1.45, 40, 60], hand: [0.9, 0.1, 0, 34, 40] }[view], yaw = B_.yaw + (view === 'face' ? (B_.lookS?.[0].x || 0) : 0) + (az ?? V[4]) * Math.PI / 180, D = V[0] / zoom; let hx = q[12], hy = q[13], hz = q[14]; if (view === 'hand') { const e = B_.b.handR.matrixWorld.elements; hx = e[12]; hy = e[13]; hz = e[14]; }
      c.position.set(hx + Math.sin(yaw) * D, hy + V[1], hz + Math.cos(yaw) * D); c.fov = V[3]; c.updateProjectionMatrix(); c.lookAt(hx, hy + V[2], hz); c.updateMatrixWorld(true); B_.mesh.visible = true; }
    LAMPU.uNear.value = 0; g.cut = true; g.post.still = false; g.draw(); g.cut = false; g.post.still = true; for (let i = 0; i < still; i++) g.draw(); g.post.still = false; const u = g.canvas.toDataURL('image/jpeg', 0.92); c.position.copy(old[0]); c.quaternion.copy(old[1]); c.fov = old[2]; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return u; };
}, { who, view, still: +(E.STILL || 4), az: E.AZ ? +E.AZ : null, zoom: +(E.ZOOM || 1), js: E.JS || '' });
const files = [], w0 = Date.now(); for (let t = 0; t < +t0; t += 5) await p.evaluate((s) => window.ADV(s), Math.min(5, +t0 - t));
for (let i = 0; i < +count; i++) { const f = `${out}.${i}.jpg`; fs.writeFileSync(f, Buffer.from((await p.evaluate(() => window.SHOT())).split(',')[1], 'base64')); files.push(f); await p.evaluate((s) => window.ADV(s), +step); }
console.log((await p.evaluate(() => B.log.slice(-4))).join(' / '), `| ${((Date.now() - w0) / 1000).toFixed(0)}s`); await b.close(); srv.close();
execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, E.C || '4', out, ...files]);
