// node tools/game/gait.mjs OUT.png '[["worker","b.vel.z=1.4",[1,1.1,...],90], ...]'
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serve } from '../serve.mjs';
const [out, spec] = process.argv.slice(2);
const srv = await serve(0), port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 300, height: 420 } });
p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1200)); });
p.on('pageerror', (e) => console.log('pageerror', e.message, e.stack.split('\n').slice(0, 3).join('|')));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?gait=1`);
await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 60000 });
const files = []; let n = 0, cols = 8;
for (const a of JSON.parse(spec)) {
  const x = await p.evaluate((q) => window.__strip(...q), a);
  console.log(a[0], a[1].slice(0, 60), 'slip/frame', x.slip.toFixed(4), 'ankle error', x.ankleErr.toFixed(4));
  cols = x.out.length;
  for (const u of x.out) { const f = `${out}.${n++}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f); }
}
await b.close(); srv.close();
execFileSync('python3', [new URL('../sheet.py', import.meta.url).pathname, String(cols), out, ...files]);
