// Has the samples made while the title is up. A worker built from the text of make.js does it; where the page
// is not allowed one, the same list is worked through here, one sample at a time with a breath between them.
import { makers } from './make.js';
import { plant } from './plant.js';
import { still } from './still.js';

// what the first minutes at the desk need; the rest may still be on its way when he sits down
const FIRST = ['office', 'pink', 'brown', 'pen', 'glasses', 'keys', 'shoe', 'paper', 'lid', 'crawl', 'creak', 'cloth', 'wood', 'nin', 'nout', 'table', 'deep', 'answer'];
const rest = () => new Promise((r) => setTimeout(r, 3));
export class Bank {
  constructor() {
    this.got = {}; this.n = 0; this.ms = 0; this.wants = []; this.t0 = performance.now(); this.M = makers(plant, still); this.jobs = this.M.list.flatMap(([n, k]) => { this.got[n] = []; return Array.from({ length: k }, (_, i) => [n, i]); }); this.total = this.jobs.length; this.first = this.jobs.filter(([n]) => FIRST.includes(n)).length;
    try {
      const url = URL.createObjectURL(new Blob([`const M = (${makers.toString()})(${plant.toString()}, ${still.toString()}); onmessage = (e) => { for (const [n, i] of e.data) { const c = M.make(n, i); postMessage([n, i, c.rate || M.rate, [...c]], c.map((o) => o.buffer)); } };`], { type: 'text/javascript' })), w = this.w = new Worker(url);
      w.onmessage = (e) => { this.alive = true; if (this.w) this.take(...e.data); if (this.n >= this.total) this.close(url); }; w.onerror = (e) => { e.preventDefault?.(); this.alive = false; this.close(url); this.here(); }; w.postMessage(this.jobs);
      // a worker that is refused does not always say so. But on a slow machine its first answer may only be waiting behind
      // the loading of the game: so it is never sent away, and the work here stops as soon as it is heard from
      this.watch = setTimeout(() => { if (!this.alive) this.here(); }, 6000);
    } catch { this.here(); }
  }
  close(url) { clearTimeout(this.watch); this.w?.terminate(); this.w = null; if (url) URL.revokeObjectURL(url); }
  // in slices. Where a picture takes long, a slice may be longer too, or it would never be done; and while he is waiting for it, longer still
  async here() {
    if (this.busy) return; this.busy = true; let t = performance.now(), gap = 16; const pause = async () => { const a = performance.now(); if (a - t < Math.max(8, Math.min(90, gap * 0.3)) * (this.hurry ? 3 : 1)) return; await rest(); t = performance.now(); gap += (t - a - gap) * 0.3; };
    for (const [n, i] of this.jobs) { if (this.alive) break; if (this.got[n][i]) continue; const g = this.M.steps(n, i); let q = g.next(); while (!q.done) { await pause(); q = g.next(); } const c = q.value; this.take(n, i, c.rate || this.M.rate, [...c]); await pause(); } this.busy = false;
  }
  take(n, i, rate, ch) { if (this.got[n][i]) return; this.got[n][i] = { rate, ch }; this.n++; if (this.n >= this.total) this.ms = performance.now() - this.t0; this.wants = this.wants.filter(([k, f]) => this.n < k || (f(), false)); this.onput?.(n, i); }
  // 0..1 of what is needed before the door opens: everything, or only the first rooms
  share(all) { return Math.min(1, this.n / (all ? this.total : this.first)); }
  until(all) { const k = all ? this.total : this.first; return this.n >= k ? Promise.resolve() : new Promise((r) => this.wants.push([k, r])); }
}
