// Printed and stencilled lettering, drawn once into an atlas.
import * as THREE from 'three';

const F = '"Noto Sans JP","Hiragino Sans","Yu Gothic","Noto Sans CJK JP","IPAGothic",sans-serif';
export function makeSigns() {
  const c = document.createElement('canvas'); c.width = c.height = 2048;
  const g = c.getContext('2d'), R = {};
  let x = 0, y = 0, rowH = 0;
  const cell = (name, w, h, draw) => {
    if (x + w > 2048) { x = 0; y += rowH + 8; rowH = 0; }
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
    R[name] = { u0: x / 2048, v0: 1 - (y + h) / 2048, u1: (x + w) / 2048, v1: 1 - y / 2048, a: w / h };
    x += w + 8; rowH = Math.max(rowH, h);
  };
  const T = (s, px, cx, cy, col, w = 700, al = 'center') => { g.font = `${w} ${px}px ${F}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, cx, cy); };
  const plate = (bg, bd) => (g2, w, h) => { g2.fillStyle = bg; g2.fillRect(0, 0, w, h); if (bd) { g2.strokeStyle = bd; g2.lineWidth = 8; g2.strokeRect(10, 10, w - 20, h - 20); } };
  cell('big7', 700, 700, (q, w, h) => T('07', 560, w / 2, h / 2 + 30, 'rgba(214,206,184,0.82)', 900));
  cell('big97', 900, 300, (q, w, h) => { T('収容上限線', 130, w / 2, 80, 'rgba(200,52,36,0.9)', 800); q.fillStyle = 'rgba(200,52,36,0.9)'; q.fillRect(0, 190, w, 40); });
  cell('board', 1000, 560, (q, w, h) => {
    plate('#d9d6cb', '#7a766a')(q, w, h);
    T('第7貯蔵槽　保管状況', 56, w / 2, 66, '#2a2c2c', 800);
    q.fillStyle = '#2a2c2c'; q.fillRect(40, 112, w - 80, 4);
    [['本日 搬入', '322'], ['本日 搬出', '0'], ['保管数', '12,142'], ['上限', '12,500']].forEach(([a, b], i) => { T(a, 50, 70, 170 + i * 74, '#3a3c3b', 600, 'left'); T(b, 60, w - 70, 170 + i * 74, i === 2 ? '#a3291d' : '#23262a', 800, 'right'); });
    T('97%', 92, w / 2 + 20, 486, '#a3291d', 900); T('無事故 3日', 40, 70, 492, '#3a3c3b', 600, 'left');
  });
  cell('rule', 720, 460, (q, w, h) => {
    plate('#e0ddd2', '#8d1f16')(q, w, h); T('入槽心得', 58, w / 2, 62, '#8d1f16', 900);
    ['一、必ず二名で入ること', '一、走らない　立ち止まらない', '一、数えること以外はしない', '一、数が合わない時は再計数'].forEach((s, i) => T(s, 42, 50, 150 + i * 74, '#26292a', 600, 'left'));
  });
  cell('keep', 640, 240, (q, w, h) => { plate('#c79a1c', '#1c1c1a')(q, w, h); T('保管区域', 104, w / 2, 98, '#1c1c1a', 900); T('手すりの外へ手を出すな', 40, w / 2, 188, '#1c1c1a', 700); });
  cell('quiet', 560, 240, (q, w, h) => { plate('#a92a1c', '#e8e2d2')(q, w, h); T('静粛', 128, w / 2, 100, '#efe9da', 900); T('大声・金属音 厳禁', 38, w / 2, 194, '#efe9da', 700); });
  cell('stripe', 1024, 96, (q, w, h) => { q.fillStyle = '#171716'; q.fillRect(0, 0, w, h); q.fillStyle = '#c4971d'; for (let i = -1; i < 14; i++) { q.beginPath(); q.moveTo(i * 96, h); q.lineTo(i * 96 + 48, h); q.lineTo(i * 96 + 48 + 96, 0); q.lineTo(i * 96 + 96, 0); q.fill(); } });
  cell('door', 900, 300, (q, w, h) => { T('B7F', 190, 200, 160, 'rgba(210,202,182,0.85)', 900); T('貯蔵槽 連絡口', 66, 610, 116, 'rgba(210,202,182,0.85)', 800); T('開放時 60秒', 48, 610, 212, 'rgba(196,60,40,0.9)', 700); });
  cell('note', 420, 520, (q, w, h) => { q.fillStyle = '#ded9c8'; q.fillRect(0, 0, w, h); T('計数表 7槽', 44, w / 2, 48, '#333', 700); for (let i = 0; i < 9; i++) { q.fillStyle = '#9a9587'; q.fillRect(30, 92 + i * 46, w - 60, 2); T(['11958', '12004', '12050', '12096', '12143', '12142', '', '', ''][i], 34, 300, 116 + i * 46, '#1e2f6b', 500); T(['20時', '21時', '22時', '23時', '0時', '1時', '2時', '3時', '4時'][i], 30, 90, 116 + i * 46, '#555', 500); } });
  cell('draw', 420, 420, (q, w, h) => {
    q.fillStyle = '#e4ddc6'; q.fillRect(0, 0, w, h); q.lineCap = 'round'; q.lineWidth = 9;
    q.strokeStyle = '#3a6ea8'; q.strokeRect(150, 150, 170, 150); q.beginPath(); q.moveTo(130, 155); q.lineTo(235, 70); q.lineTo(340, 155); q.stroke();
    q.strokeStyle = '#b4452e'; for (const [a, b, s] of [[70, 240, 1], [110, 270, 0.7]]) { q.beginPath(); q.arc(a, b, 20 * s, 0, 7); q.moveTo(a, b + 20 * s); q.lineTo(a, b + 80 * s); q.moveTo(a - 26 * s, b + 44 * s); q.lineTo(a + 26 * s, b + 44 * s); q.stroke(); }
    q.strokeStyle = '#d19a1c'; q.beginPath(); q.arc(350, 60, 28, 0, 7); q.stroke(); T('パパの そうこ', 40, w / 2, 372, '#3b3b3b', 600);
  });
  cell('truck', 520, 130, (q, w, h) => T('防疫 07-314', 78, w / 2, h / 2 + 4, 'rgba(206,200,182,0.8)', 800));
  cell('exit', 420, 150, (q, w, h) => { plate('#20584a', '#d6d2c4')(q, w, h); T('検査所', 86, w / 2, h / 2 + 4, '#e8e4d6', 900); });
  // age the paint
  g.globalCompositeOperation = 'destination-out';
  let s = 77; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.6})`; const r = rnd() ** 4 * 9 + 0.7; g.beginPath(); g.ellipse(rnd() * 2048, rnd() * 2048, r, r * (0.4 + rnd()), rnd() * 3, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,40,20,${rnd() * 0.10})`; g.fillRect(rnd() * 2048, rnd() * 2048, 3 + rnd() * 26, 40 + rnd() * 200); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex: t, R };
}
export class SignSet {
  constructor(atlas) { this.R = atlas.R; this.p = []; this.n = []; this.u = []; this.i = []; this.c = []; }
  // centre, facing direction (unit, horizontal or vertical), up vector, width in metres
  add(name, x, y, z, fx, fy, fz, w, o = {}) {
    const r = this.R[name], h = o.h ?? w / r.a, F1 = new THREE.Vector3(fx, fy, fz).normalize(), U = new THREE.Vector3(...(o.up || [0, 1, 0]));
    const X = new THREE.Vector3().crossVectors(U, F1).normalize(); U.crossVectors(F1, X); const b = this.p.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.p.push(x + X.x * sx * w / 2 + U.x * sy * h / 2, y + X.y * sx * w / 2 + U.y * sy * h / 2, z + X.z * sx * w / 2 + U.z * sy * h / 2); this.n.push(F1.x, F1.y, F1.z); this.c.push(o.e ?? 1, o.e ?? 1, o.e ?? 1);
      this.u.push(sx < 0 ? r.u0 : r.u1, sy < 0 ? r.v0 : r.v1);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (this.c[0] !== undefined) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
