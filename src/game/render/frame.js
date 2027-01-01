 // Quality presets and the per-frame list of visible lamp glows handed to the haze pass.
export const QUALITY = {
  // out: most pixels sent to the screen (millions), scale: how much of that is really drawn each frame, near: steps of the short shadows,
  // fine: how large a thing is in drawn pixels compared with the highest level; from it follows how soon people are drawn with fewer triangles (near3: the same for the closest ones)
  ultra: { aniso: 8, fine: 1.0, near3: 1.0, air: 10, name: '最高', out: 3.7, dpr: 2, scale: 0.80, ao: true, lens: true, blur: true, bloom: 6, shadow: 1536, deadNear: 10, troopNear: 2, tex: 1024, taps: 7, hair: 16, near: 14 },
  high: { aniso: 6, fine: 0.72, near3: 0.9, air: 8, name: '高', out: 2.1, dpr: 2, scale: 0.70, ao: true, lens: true, blur: true, bloom: 6, shadow: 1024, deadNear: 7, troopNear: 1, tex: 1024, taps: 6, hair: 13, near: 12 },
  medium: { aniso: 4, fine: 0.52, near3: 0.7, air: 6, name: '中', out: 1.5, dpr: 2, scale: 0.60, ao: true, lens: true, blur: true, bloom: 6, shadow: 1024, deadNear: 4, troopNear: 1, tex: 1024, taps: 5, hair: 10, near: 8 },
  low: { aniso: 2, fine: 0.4, near3: 0.56, air: 4, name: '低', out: 1.0, dpr: 2, scale: 0.52, ao: true, lens: false, blur: false, bloom: 5, shadow: 768, deadNear: 3, troopNear: 0, tex: 512, taps: 4, hair: 7, near: 6 },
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
  if (cz < -50) for (let j = -5; j <= -1; j++) { if (L.length >= 16) break; L.push({ x: 0, y: 2.95, z: j * 5 + 2.5, s: 0.05, c: al > 0.5 ? [0.05, 0.003, 0.002] : [0.012, 0.015, 0.014] }); }
  return { lamps: L.slice(0, 16), spotP: U.uSpotP.value, spotD: U.uSpotD.value, spotC: U.uSpotC.value };
}
