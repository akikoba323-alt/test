// Finished garments are kept in node_modules/.cache, named after the code that made them, so models can be baked
// again without hanging every piece of cloth again.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { keepIn } from '../../src/game/sculpt/cloth.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), src = ['cloth', 'drape', 'forms', 'rig'].map((n) => fs.readFileSync(path.join(root, 'src/game/sculpt', n + '.js'))), key = crypto.createHash('sha1').update(Buffer.concat(src)).digest('hex').slice(0, 12), dir = path.join(root, 'node_modules/.cache/cloth-' + key); fs.mkdirSync(dir, { recursive: true });
keepIn({
  get(n) { const f = path.join(dir, n + '.bin'); if (!fs.existsSync(f)) return null; const b = fs.readFileSync(f), h = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + 32)), N = h[0] * h[1], d = new Float32Array(b.buffer.slice(b.byteOffset + 32)); return { nt: h[0], na: h[1], y0: h[2], y1: h[3], M: d.slice(0, N), F: d.slice(N, N * 2) }; },
  put(n, d) { const f = path.join(dir, n + '.bin'), t = f + '.' + process.pid; fs.writeFileSync(t, Buffer.concat([Buffer.from(new Float64Array([d.nt, d.na, d.y0, d.y1]).buffer), Buffer.from(Float32Array.from(d.M).buffer), Buffer.from(Float32Array.from(d.F).buffer)])); fs.renameSync(t, f); },
});
