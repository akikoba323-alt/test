// node tools/game/probe.mjs "<query>" "<js expression>"  -> prints the result of evaluating in the dev page
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { serve } from '../serve.mjs';
const [qs, ...ex] = process.argv.slice(2); const srv = await serve(0), port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
p.on('console', (m) => { const t = m.text(); if (!/GL Driver/.test(t)) console.log(t.slice(0, 1500)); }); p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(`http://127.0.0.1:${port}/game-dev.html?${qs}`); await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 80000 });
for (const e of ex) console.log(JSON.stringify(await p.evaluate(e)));
await b.close(); srv.close();
