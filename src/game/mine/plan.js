// Fixed lamps of the deep level, used by the light baker and by the haze.
import { ROOMS, LEN, BAYS, BAY, WALL, LOW, HIGH } from './salt.js';
const hs = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
export const LAMPS = [], FIX = []; // FIX: what the lamp looks like {p, kind, s}
const lamp = (p, c, range, aim, cos, glow, kind, s = 1) => { const l = Math.hypot(...aim); LAMPS.push({ p, c, range, d: aim.map((v) => v / l), cos, glow }); FIX.push({ p, kind, s }); };
// every box of the arena glows from within: work light below, colder light above, a few dead
ROOMS.forEach((r, n) => { if (hs(n * 7.3) < 0.14) return; const warm = r.tier === 0 ? hs(n * 3.1) < 0.7 : hs(n * 3.1) < 0.25, k = 0.75 + hs(n) * 0.5, c = (warm ? [25, 14.5, 6.0] : [11, 14.5, 16]).map((v) => v * k); for (const dz of [-3.4, 3.4]) if (hs(n * 5 + dz) > 0.2) lamp([r.s * (WALL + 3.2), r.y + r.h - 0.55, r.z + dz], c, 20, [-r.s * 0.35, -1, 0], -0.1, 0.35, warm ? 'warm' : 'cold', r.s); });
// floods on the pillar heads, thrown across the pit, and a wash up into the roof
for (let i = 0; i < BAYS; i++) for (const s of [-1, 1]) { const z = Math.min(LEN - 3, i * BAY + 0.1 + (i ? 0 : 3)); if (hs(i * 3 + s) > 0.1) lamp([s * (WALL - 1.6), 11.6, z], [58, 70, 74], 54, [-s * 0.72, -1, (hs(i + s) - 0.5) * 0.5], 0.50, 1, 'flood', s); if (i % 2 === (s > 0 ? 0 : 1)) lamp([s * (WALL - 1.5), 4.9, z], [20, 24, 26], 30, [-s * 0.45, 1, 0], 0.1, 0.3, 'up', s); }
// pit lights: bolted under the lip every 8 m, raking down and across the heads
for (let i = 0; i * 8 + 5 < LEN; i++) for (const s of [-1, 1]) if (hs(i * 13 + s * 4) > 0.32) lamp([s * 15.0, -4.7, i * 8 + 5], i % 5 === 2 ? [19, 11, 4.6] : [11.5, 14.5, 14.5], 20, [-s * 1, -0.42, 0], -0.05, 0.3, 'pit', s);
void LOW; void HIGH;
