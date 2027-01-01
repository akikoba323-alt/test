// Plays the game without a person and photographs it: node tools/game/play.mjs OUT.png [q=low] [until=seconds]
// The bot walks from room to room, presses the action key at every prompt, and reports what was said.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, q = 'low', until = '400', from = '0', every = '6'] = process.argv.slice(2), srv = await serve(0), port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +(process.env.W || 640), height: +(process.env.H || 360) }, deviceScaleFactor: +(process.env.DPR || 1) });
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 600)); }); p.on('pageerror', (e) => console.log('pageerror', (e.stack || e.message).slice(0, 600)));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?auto=1&q=${q}&from=${process.env.FROM || ''}`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 70000 });
await p.evaluate((n) => { window.G.post.sync = true; window.STILL = n; }, +(process.env.STILL || 9)); const files = [], t0 = Date.now(); let sim = 0, last = -99, done = false;
await p.evaluate(() => { window.B = { log: [], stuck: 0, lx: 0, lz: 0, t: 0 }; const g = window.G, say = g.ui.say.bind(g.ui); g.ui.say = (w, t, s) => { B.log.push(`${B.t.toFixed(1)}s z${g.hero.pos.z.toFixed(1)} ${w}「${t}」`); say(w, t, s); }; g.ui.end = () => { B.end = true; }; });
while (!done && sim < +until && Date.now() - t0 < +(process.env.MS || 75000)) {
  const r = await p.evaluate((n) => {
    const g = window.G, h = g.hero, s = g.story, C = window.CELLS_, out = { bad: null };
    for (let i = 0; i < n; i++) {
      // aim for the room that is waiting, else onward behind Marcus
      let tx, tz; const c = s.next, z = h.pos.z, L = window.LANE_; const tgt = z < 0 && s.aimAt && s.aimAt.z < z + 0.8 && Math.hypot(s.aimAt.x - h.pos.x, s.aimAt.z - z) > 2.0 ? null : s.aimAt; if (tgt) { tx = tgt.x; tz = tgt.z; } else if (z < 0) { const U = [[-4, 1.35], [-5.6, 1.35], [-8.6, 0.95], [-10.1, 0.9], [-10.6, 0], [-11.3, -1.25], [-22.6, -1.4], [-23.4, -0.6], [-24, 0.5], [-30.4, 0.3], [-31.5, 0.02], [-33.2, 0.4], [-34.4, 0.4], [-36.4, -0.1], [-37.6, -0.35], [-39.5, -0.3], [-41.5, 0.15], [-43, 0.5], [-45.9, 1.2], [-47.6, 0.7], [-49.5, -0.25], [-55, 0], [-57, 0], [-60, -0.3]]; tz = Math.max(z - 0.45, -58.7); let i = 0; while (i < U.length - 2 && tz < U[i + 1][0]) i++; const [a0, b0] = U[i], [a1, b1] = U[i + 1]; tx = window.CX_(tz) + b0 + (b1 - b0) * Math.max(0, Math.min(1, (tz - a0) / (a1 - a0))); } else { { const back = s.cp === 'run' || s.cp === 'walk'; tz = back ? Math.max(z - 0.8, 1.6) : Math.min(z + 0.8, c ? c.z + 0.5 : 99); } tx = window.CX_(tz) + L(tz); } if (tgt && z > 0 && Math.abs(tz - z) > 1.2) { tz = z + Math.sign(tz - z) * 0.8; tx = window.CX_(tz) + L(tz); }
      const dx = tx - h.pos.x, dz = tz - h.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), e = Math.atan2(Math.sin(a - g.cam.yaw), Math.cos(a - g.cam.yaw)), go = d > 0.15 && !h.locked && !s.ride;
      const inp = { ...window.NONE, yaw: go ? Math.max(-0.05, Math.min(0.05, e * 0.12)) : 0, x: go ? -Math.sin(e) : 0, y: go ? Math.cos(e) : 0, act: (!!s.pr && !(i % 20)) || (s.clinch && !(i % 5)), crouch: !!s.duck && !h.crouch, run: !!g.mate.goal?.hurry };
      g.step(1 / 30, inp); B.t += 1 / 30; if (![h.pos.x, h.pos.z, h.b.hipY, g.camera.position.x].every(Number.isFinite)) { out.bad = 'NaN'; break; } if (B.skip && h.pos.z < B.skip) { /* fast-forward */ }
      const m = Math.hypot(h.pos.x - B.lx, h.pos.z - B.lz); if (go && m < 0.004) B.stuck++; else B.stuck = Math.max(0, B.stuck - 2); B.lx = h.pos.x; B.lz = h.pos.z; if (B.stuck > 240) { out.bad = `stuck at x${(h.pos.x - window.CX_(h.pos.z)).toFixed(2)} z${h.pos.z.toFixed(2)}`; B.stuck = 0; } if (B.end) break;
    }
    return { ...out, t: B.t, z: h.pos.z, end: B.end, log: B.log.splice(0), pr: s.pr, mz: g.mate.pos.z, who: g.attack.z.map((z) => `${z.st}@${z.pos.z.toFixed(1)}`).join(' ') + (s.clinch ? ' clinch ' + s.clinch.k.toFixed(2) : '') + (h.locked ? ' locked' : '') };
  }, 15); sim = r.t; for (const l of r.log) console.log(l); if (r.bad) console.log('!!', r.bad, r.who, 'mate z', r.mz.toFixed(2)); done = r.end;
  if (process.env.AT ? process.env.AT.split(',').some((t) => sim >= +t && last < +t) : sim >= +from && sim - last >= +every) { last = sim; const u = await p.evaluate(() => { G.post.still = false; for (let i = 0; i < 2; i++) { G.step(1 / 60, window.NONE); G.draw(); } G.post.still = true; for (let i = 0; i < (STILL || 9); i++) G.draw(); G.post.still = false; return G.canvas.toDataURL('image/jpeg', 0.92); }), f = `${out}.${files.length}.jpg`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f); }
}
console.log(done ? 'reached the end' : 'stopped', `game ${sim.toFixed(0)}s, wall ${((Date.now() - t0) / 1000).toFixed(0)}s, ${await p.evaluate(() => JSON.stringify(G.r.info.render))}`); await b.close(); srv.close();
if (files.length) execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, '4', out, ...files]);
