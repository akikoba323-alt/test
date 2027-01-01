// The menu by gamepad: up and down go from entry to entry, left and right change one, the lower button presses it.
export class PadMenu {
  constructor(input, root, press) { this.input = input; this.root = root; this.press = press; this.was = {}; this.held = 0; this.next = 0; }
  items() { return [...this.root.querySelectorAll('button, select, input')].filter((e) => !e.disabled && e.offsetParent); }
  // now in ms; main: the button that starts or goes on
  step(now, main) {
    const g = this.input.gamepad(); if (!g) return; const B = (i) => !!g.buttons[i]?.pressed, hit = (i) => { const h = B(i) && !this.was[i]; this.was[i] = B(i); return h; }, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
    const ok = hit(0), start = hit(9), y = B(13) || ay > 0.6 ? 1 : B(12) || ay < -0.6 ? -1 : 0, x = y ? 0 : B(15) || ax > 0.6 ? 1 : B(14) || ax < -0.6 ? -1 : 0, way = y * 2 + x;
    let go = false; if (way !== this.held) { this.held = way; go = way !== 0; this.next = now + 380; } else if (way && now > this.next) { go = true; this.next = now + 110; }
    if (!ok && !start && !go) return; this.input.device = 'pad'; document.body.classList.add('pad');
    if (start) { if (!main.disabled) this.press(main); return; }
    const L = this.items(); if (!L.length) return; let at = L.indexOf(document.activeElement); if (at < 0) { at = L.indexOf(main); if (at < 0) at = 0; L[at].focus(); if (!ok) return; }
    const e = L[at]; if (y) { const n = L[Math.max(0, Math.min(L.length - 1, at + y))]; n.focus(); n.scrollIntoView({ block: 'nearest' }); } else if (x) { if (e.type === 'range') { x > 0 ? e.stepUp() : e.stepDown(); this.tell(e); } else if (e.tagName === 'SELECT') this.pick(e, x); else if (e.type === 'checkbox') e.click(); else if (L[at + x]?.tagName === 'BUTTON') L[at + x].focus(); } else if (ok) { if (e.tagName === 'SELECT') this.pick(e, 1); else if (e.type === 'checkbox') e.click(); else if (e.tagName === 'BUTTON') this.press(e); }
  }
  pick(e, d) { e.selectedIndex = (e.selectedIndex + d + e.options.length) % e.options.length; this.tell(e); e.dispatchEvent(new Event('change', { bubbles: true })); }
  tell(e) { e.dispatchEvent(new Event('input', { bubbles: true })); }
  // what is pressed now has been seen: the press that opened the menu does not also choose in it
  settle() { const g = this.input.gamepad(); this.was = {}; if (g) g.buttons.forEach((b, i) => { this.was[i] = b.pressed; }); this.held = 0; }
}
