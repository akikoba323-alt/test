// Bundles the game.
//   node tools/game/build.mjs          release: dist/page/ (index.html, game.js, pack*.json), to be served together
//   node tools/game/build.mjs --dev    everything in one file with the preview and capture harness, dist/game-dev.html
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { squeeze, further } from './squeeze.mjs';

// Lines here are long, and a // comment dropped into the middle of one silently switches off everything after it.
{ const { readdirSync, readFileSync } = await import('node:fs'), bad = [], walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const q = d + '/' + f.name; if (f.isDirectory()) walk(q); else if (f.name.endsWith('.js')) readFileSync(q, 'utf8').split('\n').forEach((l, n) => { const m = l.match(/[;{}]\s*\/\/ (.*)$/); if (m && /(;\s*(const|let|yield|if|for|return|this\.|st\.|g\.|\})|\belse (this|st|g)\.|\byield\*? |\bconst \w+ =)/.test(m[1])) bad.push(`${q}:${n + 1}  // ${m[1].slice(0, 90)}`); }); } }; walk(new URL('../../src/game', import.meta.url).pathname); if (bad.length) { console.error('code hidden behind a // comment:\n' + bad.join('\n')); process.exit(1); } }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dev = process.argv.includes('--dev');
// the models go out packed (squeeze.mjs); what has been packed once is kept
const pack = (f) => { const b = fs.readFileSync(f); if (!/^(jonah0?|marcus0?|woman|man|soldier|zombie|soldier_lod1|zombie_lod1|deadarm)\.bin$/.test(path.basename(f))) return b; const c = path.join(os.tmpdir(), 'squeezed-5-' + createHash('sha1').update(b).digest('hex')); if (!fs.existsSync(c)) fs.writeFileSync(c, squeeze(/(soldier|zombie|deadarm)\.bin$/.test(f) ? b : further(b, /_lod1/.test(f)))); return fs.readFileSync(c); };
const inside = { name: 'inside', setup(b) { b.onLoad({ filter: /\.bin$/ }, (a) => ({ contents: pack(a.path), loader: 'binary' })); } };
const used = new Set(), beside = { name: 'beside', setup(b) { b.onLoad({ filter: /\.bin$/ }, (a) => { used.add(a.path); return { contents: `export default self.__A[${JSON.stringify(path.basename(a.path))}];`, loader: 'js' }; }); } };
const r = await esbuild.build({
  entryPoints: [path.join(root, 'src/game/main.js')], bundle: true, format: 'esm', target: 'es2022', minify: !dev, write: false, legalComments: 'none',
  plugins: [dev ? inside : beside], define: { __DEV__: String(dev) }, logLevel: 'warning',
});
const page = fs.readFileSync(path.join(root, 'src/game/page.html'), 'utf8'), wrap = (body) => { const split = body.indexOf('</style>') + 8; return `<!DOCTYPE html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${body.slice(0, split)}\n</head>\n<body>${body.slice(split)}</body>\n</html>\n`; };
fs.mkdirSync(path.join(root, 'dist'), { recursive: true }); const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
if (dev) { const html = wrap(page.replace('/*__APP__*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))), out = path.join(root, 'dist/game-dev.html'); fs.writeFileSync(out, html); console.log('dist/game-dev.html', mb(html.length)); }
else { // the released page: index.html with a small loader, the program, and the models and surfaces beside it
  const dir = path.join(root, 'dist/page'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'game.js'), r.outputFiles[0].text);
  const bins = [...used].map((f) => ({ n: path.basename(f), b: pack(f).toString('base64') })).sort((a, b) => b.b.length - a.b.length), N = 4, packs = Array.from({ length: N }, () => ({ size: 0, d: {} })); for (const { n, b } of bins) { const p = packs.reduce((a, q) => q.size < a.size ? q : a); p.d[n] = b; p.size += b.length; }
  const sizes = packs.map((p, i) => { const t = JSON.stringify(p.d); fs.writeFileSync(path.join(dir, `pack${i}.json`), t); return t.length; });
  const load = `const go = document.getElementById('go'), S = ${JSON.stringify(sizes)}, sum = S.reduce((a, b) => a + b, 0), got = S.map(() => 0), A = self.__A = {};
const one = async (i) => { for (let k = 0; ; k++) try { got[i] = 0; const r = await fetch('pack' + i + '.json'); if (!r.ok) throw new Error(r.status); const rd = r.body.getReader(), c = []; for (;;) { const { done, value } = await rd.read(); if (done) break; c.push(value); got[i] += value.length; go.textContent = '読み込み中　' + Math.min(99, Math.round(got.reduce((a, b) => a + b, 0) / sum * 100)) + '%'; } const d = JSON.parse(await new Blob(c).text()); for (const n in d) { const t = atob(d[n]), b = new Uint8Array(t.length); for (let j = 0; j < b.length; j++) b[j] = t.charCodeAt(j); A[n] = b; } return; } catch (e) { if (k > 2) throw e; await new Promise((q) => setTimeout(q, 800 * (k + 1))); } };
Promise.all(S.map((_, i) => one(i))).then(() => import('./game.js')).catch((e) => { console.error(e); self.__failed = true; go.textContent = '読み込めませんでした。もう一度押す'; go.disabled = false; go.onclick = () => location.reload(); });`;
  const html = wrap(page.replace('/*__APP__*/', () => load)); fs.writeFileSync(path.join(dir, 'index.html'), html); console.log('dist/page', 'index', mb(html.length), 'game.js', mb(r.outputFiles[0].text.length), 'packs', sizes.map(mb).join(' '));
}
