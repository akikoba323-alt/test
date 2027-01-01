// Where everything lies along one line. Below zero: the company, walked from -2 down to the cage at
// -58.45. Above zero: the lowest level. The last ten metres above and the first ten below share one
// shape exactly, so the cage can leave the one and arrive at the other.
export const W = 2.7, H = 3.35, LEN = 78, UP = -60, CAGE = 1.55, PIT = 36;   // PIT: how far down the cage is when the picture is at its darkest
const low = (z) => 1.9 * Math.sin(z * 0.085) + 0.5 * Math.sin(z * 0.21 + 1), E = low(11), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const cx = (z) => z > 0 ? low(z) : z < -49 ? low(z - UP) : E * sm(-22, -46, z);
export const yawAt = (z) => Math.atan(cx(z + 0.1) * 5 - cx(z - 0.1) * 5);
export const ZONES = [{ n: 'desk', z0: -9.7, z1: -1.4, w: 2.6, h: 2.95 }, { n: 'racks', z0: -22.5, z1: -9.7, w: 2.75, h: 3.1 }, { n: 'mess', z0: -31.5, z1: -22.5, w: 2.9, h: 2.9 }, { n: 'check', z0: -41.5, z1: -31.5, w: 1.85, h: 2.8 }, { n: 'suits', z0: -49.5, z1: -41.5, w: 2.35, h: 2.85 }, { n: 'land', z0: -61, z1: -49.5, w: 2.7, h: 3.35 }];
export const zone = (z) => ZONES.find((q) => z >= q.z0) || ZONES[5];
export const halfW = (z) => z > 0 ? W : zone(z).w, roof = (z) => z > 0 ? H : zone(z).h;
export const LEVELS = [{ y: -10, n: 7 }, { y: -19.5, n: 8 }, { y: -29, n: 9 }];          // what the cage passes on the way
