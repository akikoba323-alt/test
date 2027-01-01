// Stands people anywhere and photographs the place, many pictures from one start of the page.
//   node tools/game/place.mjs OUT.png "h=x,z,yaw m=x,z,yaw at=x,y,z,X,Y,Z,fov" "game h=x,z,yaw" ...
// x is measured from the middle of the gallery, yaw in degrees (0 looks towards larger z). Every picture keeps what it is not told.
//   h, m  Jonah and Marcus (h=- hides him)   low=1  both stoop    at  a camera of its own   game  the player's own view (pitch=)
//   fan=0..1  the fan, at once    adv=seconds  let it run first   js=expression  (G is the game, A the air plant)   say=text for the log
// env: Q quality, W H size, STILL pictures laid over one another, C columns of the sheet, FILE page
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, ...shots] = process.argv.slice(2), E = process.env, srv = await serve(0), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +(E.W || 800), height: +(E.H || 450) } });
p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || t.startsWith('>')) console.log(t.slice(0, 1500)); }); p.on('pageerror', (e) => console.log('pageerror', (e.stack || e.message).slice(0, 900)));
const t0 = Date.now(); await p.goto(`http://127.0.0.1:${srv.address().port}/${E.FILE || 'game-dev.html'}?auto=1&q=${E.Q || 'high'}&from=racks`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 240000 }); console.log('ready', ((Date.now() - t0) / 1000).toFixed(0) + 's');
await p.evaluate((still) => {
  const g = window.G, s = g.story; window.A = g.stage.air; g.post.sync = true; s.run = (function* () { for (;;) yield 1; })(); s.queue.length = 0; s.timers.length = 0; s.fade = s.black = 0; s.shot = s.lookAt = null; s.mode = null; for (const q of Object.values(g.people)) q.b.group.visible = false; g.ground.zMin = g.ground.zTop = undefined; g.hero.wear(0); g.mate.wear(0); g.hero.locked = false; g.hero.pose = null; g.mate.pose = null; window.LOW = false; window.H = [0, -89, 0]; window.M = [0.8, -88, 0];
  const R = Math.PI / 180, put = () => { const [x, z, y] = window.H, [a, c, d] = window.M; g.hero.b.place(x + CX_(z), 0, z, y * R); g.mate.b.place(a + CX_(c), 0, c, d * R); g.mate.goal = { z: c, off: a, yaw: d * R, stay: true }; g.hero.b.group.visible = !window.noH; g.mate.b.group.visible = !window.noM; g.cam.yaw = y * R; g.cam.pitch = window.PITCH ?? 0.06; g.cam.first = true; };
  window.RUN = (n) => { for (let i = 0; i < n; i++) { g.hero.crouch = window.LOW; if (window.LOW) g.mate.b.crouchT = 1; g.step(1 / 30, { ...NONE }); } };
  window.SHOOT = (a) => {
    const o = {}; for (const t of a) { const i = t.indexOf('='); o[i < 0 ? t : t.slice(0, i)] = i < 0 ? true : t.slice(i + 1); } const V = (q) => q.split(',').map(Number); let moved = false;
    if (o.h !== undefined) { window.noH = o.h === '-'; if (!window.noH) window.H = V(o.h); moved = true; } if (o.m !== undefined) { window.noM = o.m === '-'; if (!window.noM) window.M = V(o.m); moved = true; } if (o.low !== undefined) { window.LOW = o.low === '1'; moved = true; } if (o.pitch) window.PITCH = +o.pitch; if (o.fan !== undefined) window.A?.set(+o.fan); let r; if (o.js) r = (0, eval)(o.js);
    if (moved || !window.was) { put(); window.was = true; RUN(45); if (o.game) { g.cam.yaw = window.H[2] * R; g.cam.pitch = window.PITCH ?? 0.06; g.cam.first = true; RUN(8); } } if (o.adv) RUN(Math.round(+o.adv * 30));
    const c = g.camera, old = [c.position.clone(), c.quaternion.clone(), c.fov]; if (o.at) { const [x, y, z, X, Y, Z, f] = V(o.at); c.position.set(x + CX_(z), y, z); c.fov = f || 46; c.updateProjectionMatrix(); c.lookAt(X + CX_(Z), Y, Z); c.updateMatrixWorld(true); } g.stage.update(0, c); LAMPU.uNear.value = 0; g.cut = true; g.post.still = false; for (let i = 0; i < 3; i++) g.stage.shadows(c); g.draw(); g.cut = false; g.post.still = true; for (let i = 0; i < still; i++) g.draw(); g.post.still = false; const u = g.canvas.toDataURL('image/jpeg', 0.93), info = `${(g.r.info.render.triangles / 1e3).toFixed(0)}k ${g.r.info.render.calls}calls`; c.position.copy(old[0]); c.quaternion.copy(old[1]); c.fov = old[2]; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return [u, info + (r !== undefined ? ' ' + JSON.stringify(r) : '') + ` cam ${c.position.x.toFixed(2)},${c.position.y.toFixed(2)},${c.position.z.toFixed(2)}`];
  };
}, +(E.STILL || 7));
const files = []; for (const [i, s] of shots.entries()) { const t = Date.now(), [u, info] = await p.evaluate((a) => window.SHOOT(a), s.match(/js=\S.*$|[^\s]+/g)), f = `${out}.${i}.jpg`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f); console.log(i, s.slice(0, 90), '|', info, `| ${((Date.now() - t) / 1000).toFixed(1)}s`); }
await b.close(); srv.close(); execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, E.C || '2', out, ...files]);
