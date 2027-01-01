 // Quality presets and the per-frame list of visible lamp glows handed to the haze pass.
export const QUALITY = {
  ultra: { name: '最高', scale: 1, msaa: 4, ao: true, lens: true, blur: true, bloom: 6, shadow: 2048, crowdGap: 0.68, crowdNear: 90, dpr: 1.5, tex: 1024, crowdMid: 1300, troopNear: 40 },
  high: { name: '高', scale: 1, msaa: 2, ao: true, lens: true, blur: true, bloom: 6, shadow: 1024, crowdGap: 0.72, crowdNear: 40, dpr: 1.25, tex: 1024, crowdMid: 480, troopNear: 26 },
  medium: { name: '中', scale: 0.85, msaa: 0, ao: true, lens: true, blur: true, bloom: 5, shadow: 1024, crowdGap: 0.86, crowdNear: 24, dpr: 1, tex: 512, crowdMid: 240, troopNear: 12 },
  low: { name: '低', scale: 0.62, msaa: 0, ao: false, lens: false, blur: false, bloom: 5, shadow: 512, crowdGap: 1.02, crowdNear: 10, dpr: 1, tex: 512, crowdMid: 180, troopNear: 5 },
};
import { LAMPS } from '../mine/drift.js';
const hash1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export function frameLights(cam, U, extra = []) {
  const L = [...extra], cz = cam.position.z, dz = -cam.matrixWorld.elements[10], T = U.uTime.value, al = U.uAlarm.value;
  if (cz > -14 || dz > 0) {
    const deck = [], i0 = Math.floor((cz - (dz > 0 ? 6 : 60)) / 9);
    for (let i = Math.max(0, i0); i < Math.max(0, i0) + 8; i++) { const z = i * 9 + 4.5; if (z > 98) break; const dead = z > U.uDark.value.x && z < U.uDark.value.y; const p = 0.35 + 0.65 * Math.max(0, Math.sin(T * 5.5 - z * 0.12)); if (dead && al < 0.1) continue; const k = 0.085 * U.uDeckI.value; deck.push({ x: i % 2 ? 1.17 : -1.17, y: 2.55, z, s: 0.012, c: al > 0.5 ? [k * 1.2 * p, 0.05 * k, 0.03 * k] : [k, 0.5 * k, 0.17 * k] }); }
    L.push(...deck);
    const E = cam.matrixWorld.elements, px = cam.position.x, py = cam.position.y, cand = [];
    for (const l of LAMPS) { const dx = l.p[0] - px, dy = l.p[1] - py, dzz = l.p[2] - cz, d = Math.hypot(dx, dy, dzz), f = -(dx * E[8] + dy * E[9] + dzz * E[10]); if (f < -6 || d > 95) continue; cand.push([l.glow * l.c[1] / (60 + d * d * 0.35) * (f < 0 ? 0.5 : 1), l, d]); }
    cand.sort((a, b) => b[0] - a[0]); for (const [, l, d] of cand) { if (L.length >= 16) break; const k = 0.0065 * l.glow * U.uFloodI.value * Math.min(1, (95 - d) / 25); L.push({ x: l.p[0], y: l.p[1] - 0.2, z: l.p[2], s: 0.25, c: l.c.map((v) => v * k) }); }
  }
  if (cz < 0) for (let j = -5; j <= -1; j++) { if (L.length >= 16) break; L.push({ x: 0, y: 2.95, z: j * 5 + 2.5, s: 0.05, c: al > 0.5 ? [0.05, 0.003, 0.002] : [0.012, 0.015, 0.014] }); }
  return { lamps: L.slice(0, 16), spotP: U.uSpotP.value, spotD: U.uSpotD.value, spotC: U.uSpotC.value };
}
