// node tools/game/preview.mjs OUT.png "worker,20,0,0.95,1" "worker,200,0,1.5,3" ...   (name, angle, cx, cy, zoom)
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, ...shots] = process.argv.slice(2);
const srv = await serve(0), port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.env.W || 480), height: +(process.env.H || 600) } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 1500)); });
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?preview=1&w=${process.env.W || 480}&h=${process.env.H || 600}${process.env.X || ''}`);
await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 60000 });
const files = [];
for (const [i, s] of shots.entries()) {
  const [n, a, cx, cy, z] = s.split(',');
  const u = await p.evaluate((x) => window.__shot(...x), [n, +a, +cx, +cy, +z]);
  const f = `${out}.${i}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f);
}
await b.close(); srv.close();
execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, String(Math.min(4, files.length)), out, ...files]);
