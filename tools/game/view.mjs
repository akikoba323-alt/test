// node tools/game/view.mjs OUT.png "x,y,z,tx,ty,tz,fov,open" ...
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, ...v] = process.argv.slice(2);
const srv = await serve(0), port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('console', (m) => { const t = m.text(); if (!/GL Driver/.test(t)) console.log(t.slice(0, 1800)); });
p.on('pageerror', (e) => console.log('pageerror', e.message, e.stack.split('\n').slice(0, 3).join('|')));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?${process.env.SCENE || "scene"}=1&${process.env.Q || ""}&w=${process.env.W || 960}&h=${process.env.H || 540}`);
await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 80000 });
const files = [];
for (const [i, s] of v.entries()) { const u = await p.evaluate((a) => window.__view(...a), s.split(',').map(Number)); const f = `${out}.${i}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f); }
console.log(await p.evaluate(() => window.__info()));
await b.close(); srv.close();
execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, '2', out, ...files]);
