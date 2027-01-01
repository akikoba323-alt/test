// Keyboard + mouse, gamepad and touch, folded into one per-frame intent.
const D = Math.PI / 180;
const MAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'crouch', KeyF: 'light', KeyE: 'act', Space: 'act', KeyQ: 'swap' };

export class Input {
  constructor(el, opt) {
    this.el = el; this.opt = opt; this.k = {}; this.edge = {}; this.mx = this.my = 0;
    this.locked = false; this.drag = false; this.device = 'kb'; this.pad = {}; this.boost = 0;
    this.touch = { mv: null, lk: null, x: 0, y: 0, full: false }; this.on = false;
    addEventListener('keydown', (e) => {
      const n = MAP[e.code]; if (!n || !this.on) return;
      e.preventDefault(); this.device = 'kb';
      this.k[n] = true; if (!e.repeat) this.edge[n] = true;   // a key still down after the window was away works again at its next repeat
    });
    addEventListener('keyup', (e) => { const n = MAP[e.code]; if (n) this.k[n] = false; });
    addEventListener('blur', () => this.reset());
    el.addEventListener('mousedown', (e) => {
      if (!this.on || this.fake()) return;
      this.device = 'kb';
      if (e.button === 2) this.k.focus = true;
      if (e.button === 0) { this.drag = true; if (this.locked) this.edge.act = true; this.lock(); }
    });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.k.focus = false; if (e.button === 0) this.drag = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.on || this.fake() || !(this.locked || this.drag || this.noLock)) return;
      // some browsers report one wild jump: a sudden big step waits for the next event to agree with it, a real flick goes through whole
      const x = e.movementX, y = e.movementY, m = Math.hypot(x, y), P = this.odd; this.odd = null;
      if (P) { if (x * P.x + y * P.y > 0 && m > P.m * 0.12) { this.mx += P.x; this.my += P.y; } } else if (m > 260 && m > 8 * (this.lm || 0) + 60) { this.odd = { x, y, m }; this.lm = m; return; }
      this.lm = m; this.mx += x; this.my += y;
    });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) this.noLock = false; if (this.locked && !was) this.onLock?.(); if (was && !this.locked) this.onUnlock?.(); });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
  }
  // taking the controls or giving them back starts from nothing held
  get on() { return !!this.live; }
  set on(v) { if (!!v === !!this.live) return; this.live = !!v; this.edge = {}; this.reset(); const g = this.gamepad(); if (g) g.buttons.forEach((b, i) => { this.pad[i] = b.pressed; }); }
  // the pad somebody has hands on; some systems list things first that are none
  gamepad() {
    const L = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected); if (L.length > 1) for (const p of L) if (p.index !== this.gp && (p.buttons.some((b) => b.pressed) || p.axes.slice(0, 4).some((v) => Math.abs(v) > 0.5 && Math.abs(v) < 0.999))) { this.gp = p.index; break; }
    return L.find((p) => p.index === this.gp) || L.find((p) => p.mapping === 'standard') || L[0];
  }
  // everything held is let go: the window went away, the game paused, a finger's end was never told
  reset() { this.k = {}; this.drag = false; this.touchHold = false; this.mx = this.my = this.tx = this.ty = 0; this.odd = null; this.boost = 0; this.ry = 0; const T = this.touch; T.mv = T.lk = null; T.x = T.y = 0; T.full = false; this.stick?.classList.remove('on'); if (this.nub) this.nub.style.transform = ''; }
  // the mouse events a browser makes up after a tap
  fake() { return performance.now() - (this.tapped ?? -1e9) < 900; }
  lock() {
    if (this.locked || this.device !== 'kb' || !this.el.requestPointerLock) return;
    // refused (too soon after Esc, no fresh click, a frame that may not): the mouse turns the view without the lock, and the next click asks again
    const no = () => { this.noLock = true; }, plain = () => { try { this.el.requestPointerLock()?.catch?.(no); } catch { no(); } };
    try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.((e) => (e.name === 'NotSupportedError' ? plain() : no())); } catch { plain(); }
  }
  unlock() { if (this.locked) document.exitPointerLock(); }
  bindTouch(root) {
    const T = this.touch, stick = root.querySelector('#stick'), nub = root.querySelector('#nub'); this.stick = stick; this.nub = nub;
    this.el.addEventListener('touchstart', (e) => {
      if (!this.on) return;
      this.device = 'touch'; this.tapped = performance.now(); document.body.classList.add('touch');
      { const ids = new Set([...(e.touches || e.changedTouches)].map((t) => t.identifier)); if (T.mv && !ids.has(T.mv.id)) { T.mv = null; T.x = T.y = 0; T.full = false; } if (T.lk && !ids.has(T.lk.id)) T.lk = null; }   // a finger the browser no longer knows is not holding anything
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.42 && !T.mv) { const x = Math.max(62, t.clientX), y = Math.min(innerHeight - 62, t.clientY); T.mv = { id: t.identifier, x, y }; stick.style.left = x + 'px'; stick.style.top = y + 'px'; stick.classList.add('on'); } else if (!T.lk) T.lk = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    this.el.addEventListener('touchmove', (e) => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) {
        if (T.mv?.id === t.identifier) {
          let dx = (t.clientX - T.mv.x) / 52, dy = (t.clientY - T.mv.y) / 52, l = Math.hypot(dx, dy);
          if (l > 1.65) { const q = 1 - 1.65 / l; T.mv.x += dx * 52 * q; T.mv.y += dy * 52 * q; dx *= 1 - q; dy *= 1 - q; l = 1.65; stick.style.left = T.mv.x + 'px'; stick.style.top = T.mv.y + 'px'; }   // the base comes along, so turning back answers at once
          const k = l > 1e-3 ? Math.min(1, Math.max(0, (l - 0.10) / 0.86)) / l : 0;
          T.x = dx * k; T.y = dy * k; T.full = l > (T.full ? 1.2 : 1.45); nub.style.transform = `translate(${T.x * 40}px,${T.y * 40}px)`; nub.classList.toggle('run', T.full);
        } else if (T.lk?.id === t.identifier) { if (this.on) { this.tx = (this.tx || 0) + (t.clientX - T.lk.x); this.ty = (this.ty || 0) + (t.clientY - T.lk.y); } T.lk.x = t.clientX; T.lk.y = t.clientY; }
      }
    }, { passive: false });
    const end = (e) => { this.tapped = performance.now(); if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) { if (T.mv?.id === t.identifier) { T.mv = null; T.x = T.y = 0; T.full = false; stick.classList.remove('on'); nub.style.transform = ''; } if (T.lk?.id === t.identifier) T.lk = null; } };
    this.el.addEventListener('touchend', end, { passive: false }); this.el.addEventListener('touchcancel', end);
    for (const b of root.querySelectorAll('[data-b]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.edge[b.dataset.b] = true; });
  }
  read(dt) {
    const k = this.k, o = this.opt, r = { x: (k.r ? 1 : 0) - (k.l ? 1 : 0), y: (k.f ? 1 : 0) - (k.b ? 1 : 0), run: !!k.run, focus: !!k.focus, yaw: 0, pitch: 0 };
    const l = Math.hypot(r.x, r.y); if (l > 1) { r.x /= l; r.y /= l; }
    const s = 0.066 * D * o.sens, st = 0.30 * D * o.sens, inv = o.invert ? -1 : 1;
    r.yaw = -this.mx * s - (this.tx || 0) * st; r.pitch = (this.my * s + (this.ty || 0) * st * 0.88) * inv; this.mx = this.my = this.tx = this.ty = 0;
    const T = this.touch; if (T.mv) { r.x = T.x; r.y = -T.y; r.run = T.full; }
    const g = this.gamepad();
    if (g) {
      const dz = (i) => { const x = g.axes[i] || 0, y = g.axes[i + 1] || 0, m = Math.hypot(x, y), t = Math.min(1, Math.max(0, (m - 0.14) / 0.82)); return m > 0 ? [x / m * t, y / m * t] : [0, 0]; };
      const [lx, ly] = dz(0), [rx, ry] = dz(2), c = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.9);
      if (Math.hypot(lx, ly) + Math.hypot(rx, ry) > 0.05) this.device = 'pad';
      if (Math.hypot(lx, ly) > 0.02) { r.x = lx; r.y = -ly; }
      this.boost = Math.min(1, Math.max(0, this.boost + (Math.hypot(rx, ry) > 0.96 && Math.abs(this.ry || 0) > 1 ? dt * 0.85 : -dt * 6)));   // full deflection accelerates
      { const w = c(rx) * (1.45 + this.boost * 1.35), f = Math.abs(w) > Math.abs(this.ry || 0) && w * (this.ry || 0) >= 0 ? 8 : 17; this.ry = (this.ry || 0) + (w - (this.ry || 0)) * (1 - Math.exp(-f * dt)); } r.yaw -= this.ry * dt * o.sens; r.pitch += c(ry) * 1.7 * dt * o.sens * (o.invert ? -1 : 1);
      const B = (i) => !!g.buttons[i]?.pressed, on = (n, i) => { if (B(i) && !this.pad[i]) { this.edge[n] = true; this.device = 'pad'; } this.pad[i] = B(i); };
      on('act', 2); on('act', 3); on('crouch', 1); on('light', 5); on('swap', 11); on('pause', 9);
      r.run ||= B(4) || B(10) || B(7); r.focus ||= B(6);
    }
    if (o.dash && !T.mv) {   // one press starts him running, the next or standing still ends it
      if (r.run && !this.ran) this.dash = !this.dash; this.ran = r.run; this.stood = Math.hypot(r.x, r.y) < 0.3 ? (this.stood || 0) + dt : 0; if (this.stood > 0.25 && !r.run) this.dash = false; r.run = !!this.dash;
    }
    r.hold = !!k.act || !!this.touchHold || !!g?.buttons[2]?.pressed; for (const n of ['crouch', 'light', 'act', 'swap', 'pause']) r[n] = !!this.edge[n];
    this.edge = {};
    return r;
  }
  rumble(strong, weak, ms) {
    if (this.device !== 'pad') return;
    const g = this.gamepad();
    g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
  }
}
