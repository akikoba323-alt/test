// Keyboard + mouse, gamepad and touch, folded into one per-frame intent.
const D = Math.PI / 180;
const MAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'crouch', ControlLeft: 'crouch', KeyF: 'light', KeyE: 'act', Space: 'act', KeyQ: 'swap' };

export class Input {
  constructor(el, opt) {
    this.el = el; this.opt = opt; this.k = {}; this.edge = {}; this.mx = this.my = 0;
    this.locked = false; this.drag = false; this.device = 'kb'; this.pad = {}; this.boost = 0;
    this.touch = { mv: null, lk: null, x: 0, y: 0, full: false }; this.on = false;
    addEventListener('keydown', (e) => {
      const n = MAP[e.code]; if (!n || !this.on) return;
      e.preventDefault(); this.device = 'kb';
      if (!e.repeat) { this.k[n] = true; this.edge[n] = true; }
    });
    addEventListener('keyup', (e) => { const n = MAP[e.code]; if (n) this.k[n] = false; });
    addEventListener('blur', () => { this.k = {}; });
    el.addEventListener('mousedown', (e) => {
      if (!this.on) return;
      this.device = 'kb';
      if (e.button === 2) this.k.focus = true;
      if (e.button === 0) { this.drag = true; if (this.locked) this.edge.act = true; this.lock(); }
    });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.k.focus = false; if (e.button === 0) this.drag = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.on || !(this.locked || this.drag || this.noLock)) return;
      const c = (v) => Math.max(-140, Math.min(140, v));   // some browsers report a jump on re-entry
      this.mx += c(e.movementX); this.my += c(e.movementY);
    });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked) this.onUnlock?.(); });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
  }
  lock() {
    if (this.locked || this.noLock || this.device === 'touch' || !this.el.requestPointerLock) return;
    const plain = () => { try { this.el.requestPointerLock()?.catch?.(() => { this.noLock = true; }); } catch { this.noLock = true; } };
    try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.((e) => (e.name === 'NotSupportedError' ? plain() : (this.noLock = true))); } catch { plain(); }
  }
  unlock() { if (this.locked) document.exitPointerLock(); }
  bindTouch(root) {
    const T = this.touch, stick = root.querySelector('#stick'), nub = root.querySelector('#nub');
    this.el.addEventListener('touchstart', (e) => {
      if (!this.on) return;
      this.device = 'touch'; document.body.classList.add('touch');
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.42 && !T.mv) { T.mv = { id: t.identifier, x: t.clientX, y: t.clientY }; stick.style.left = t.clientX + 'px'; stick.style.top = t.clientY + 'px'; stick.classList.add('on'); } else if (!T.lk) T.lk = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    this.el.addEventListener('touchmove', (e) => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) {
        if (T.mv?.id === t.identifier) {
          const dx = (t.clientX - T.mv.x) / 52, dy = (t.clientY - T.mv.y) / 52, l = Math.hypot(dx, dy), k = l > 1 ? 1 / l : 1;
          T.x = dx * k; T.y = dy * k; T.full = l > 1.4; nub.style.transform = `translate(${T.x * 40}px,${T.y * 40}px)`; nub.classList.toggle('run', T.full);
        } else if (T.lk?.id === t.identifier) { this.mx += (t.clientX - T.lk.x) * 2.5; this.my += (t.clientY - T.lk.y) * 2.2; T.lk.x = t.clientX; T.lk.y = t.clientY; }
      }
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (T.mv?.id === t.identifier) { T.mv = null; T.x = T.y = 0; T.full = false; stick.classList.remove('on'); nub.style.transform = ''; } if (T.lk?.id === t.identifier) T.lk = null; } };
    this.el.addEventListener('touchend', end); this.el.addEventListener('touchcancel', end);
    for (const b of root.querySelectorAll('[data-b]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.edge[b.dataset.b] = true; });
  }
  read(dt) {
    const k = this.k, o = this.opt, r = { x: (k.r ? 1 : 0) - (k.l ? 1 : 0), y: (k.f ? 1 : 0) - (k.b ? 1 : 0), run: !!k.run, focus: !!k.focus, yaw: 0, pitch: 0 };
    const l = Math.hypot(r.x, r.y); if (l > 1) { r.x /= l; r.y /= l; }
    const s = 0.12 * D * o.sens;
    r.yaw = -this.mx * s; r.pitch = this.my * s * (o.invert ? -1 : 1); this.mx = this.my = 0;
    const T = this.touch; if (T.mv) { r.x = T.x; r.y = -T.y; r.run = T.full; }
    const g = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (g) {
      const dz = (i) => { const x = g.axes[i] || 0, y = g.axes[i + 1] || 0, m = Math.hypot(x, y), t = Math.min(1, Math.max(0, (m - 0.14) / 0.82)); return m > 0 ? [x / m * t, y / m * t] : [0, 0]; };
      const [lx, ly] = dz(0), [rx, ry] = dz(2), c = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.9);
      if (Math.hypot(lx, ly) + Math.hypot(rx, ry) > 0.05) this.device = 'pad';
      if (Math.hypot(lx, ly) > 0.02) { r.x = lx; r.y = -ly; }
      this.boost = Math.min(1, Math.max(0, this.boost + (Math.hypot(rx, ry) > 0.96 ? dt * 2.6 : -dt * 6)));   // full deflection accelerates
      r.yaw -= c(rx) * (2.5 + this.boost * 1.5) * dt * o.sens; r.pitch += c(ry) * 1.7 * dt * o.sens * (o.invert ? -1 : 1);
      const B = (i) => !!g.buttons[i]?.pressed, on = (n, i) => { if (B(i) && !this.pad[i]) { this.edge[n] = true; this.device = 'pad'; } this.pad[i] = B(i); };
      on('act', 2); on('act', 3); on('crouch', 1); on('light', 5); on('swap', 11); on('pause', 9);
      r.run ||= B(4) || B(10) || B(7); r.focus ||= B(6);
    }
    r.hold = !!k.act || !!this.touchHold || !!g?.buttons[2]?.pressed; for (const n of ['crouch', 'light', 'act', 'swap', 'pause']) r[n] = !!this.edge[n];
    this.edge = {};
    return r;
  }
  rumble(strong, weak, ms) {
    if (this.device !== 'pad') return;
    const g = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
  }
}
