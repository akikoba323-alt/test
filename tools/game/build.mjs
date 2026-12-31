// Bundles the game into one page: dist/game.html (standalone; three.js and the baked characters inlined).
//   node tools/game/build.mjs          release
//   node tools/game/build.mjs --dev    adds the preview and capture harness, dist/game-dev.html
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dev = process.argv.includes('--dev');
const r = await esbuild.build({
  entryPoints: [path.join(root, 'src/game/main.js')], bundle: true, format: 'esm', target: 'es2022', minify: !dev, write: false, legalComments: 'none',
  loader: { '.bin': 'binary' }, define: { __DEV__: String(dev) }, logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const body = fs.readFileSync(path.join(root, 'src/game/page.html'), 'utf8').replace('/*__APP__*/', () => js);
const split = body.indexOf('</style>') + 8;
const html = `<!DOCTYPE html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${body.slice(0, split)}\n</head>\n<body>${body.slice(split)}</body>\n</html>\n`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', dev ? 'game-dev.html' : 'game.html');
fs.writeFileSync(out, html);
console.log(path.relative(root, out), (html.length / 1048576).toFixed(2) + ' MB');
