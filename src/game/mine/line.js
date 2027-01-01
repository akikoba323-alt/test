// Where everything lies along one line. Below zero: the company, walked from -2 down to the cage at
// -58.45. Above zero: the lowest level. The last ten metres above and the first ten below share one
// shape exactly, so the cage can leave the one and arrive at the other.
export const W = 2.7, H = 3.35, LEN = 78, UP = -60, CAGE = 1.55, PIT = 36;   // PIT: how far down the cage is when the picture is at its darkest
const low = (z) => 1.9 * Math.sin(z * 0.085) + 0.5 * Math.sin(z * 0.21 + 1), E = low(11), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// beyond -61 (AIR): the air plant, three rooms cut in one straight line behind the landing, and the crooked crawlway that leads into them
export const AIR = -61.3; const MID = low(-61 - UP);
export const cx = (z) => z > 0 ? low(z) : z < -61 ? MID - 0.62 * sm(-91.6, -96.2, z) + 0.10 * Math.sin((z + 91) * 1.9) * sm(-91.2, -93, z) : z < -49 ? low(z - UP) : E * sm(-22, -46, z);
export const yawAt = (z) => Math.atan(cx(z + 0.1) * 5 - cx(z - 0.1) * 5);
export const ZONES = [{ n: 'desk', z0: -9.7, z1: -1.4, w: 2.6, h: 2.95 }, { n: 'racks', z0: -22.5, z1: -9.7, w: 2.75, h: 3.1 }, { n: 'mess', z0: -31.5, z1: -22.5, w: 2.9, h: 2.9 }, { n: 'check', z0: -41.5, z1: -31.5, w: 1.85, h: 2.8 }, { n: 'suits', z0: -49.5, z1: -41.5, w: 2.35, h: 2.85 }, { n: 'land', z0: -61, z1: -49.5, w: 2.7, h: 3.35 }];
// walked the other way, towards the landing: crawlway, fan room, medical room, the passage with the door
export const ZONES_AIR = [{ n: 'back', z0: -66, z1: -61.3, w: 1.22, h: 2.3 }, { n: 'med', z0: -77.75, z1: -66, w: 2.3, h: 2.75 }, { n: 'fan', z0: -91, z1: -77.75, w: 2.5, h: 3.1 }, { n: 'crawl', z0: -97, z1: -91, w: 1.04, h: 1.75 }];
export const zone = (z) => z < AIR ? ZONES_AIR.find((q) => z >= q.z0) || ZONES_AIR[3] : ZONES.find((q) => z >= q.z0) || ZONES[5];
export const halfW = (z) => z > 0 ? W : zone(z).w, roof = (z) => z > 0 ? H : zone(z).h;
export const LEVELS = [{ y: -10, n: 7 }, { y: -19.5, n: 8 }, { y: -29, n: 9 }];          // what the cage passes on the way
