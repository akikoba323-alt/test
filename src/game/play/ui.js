// Heads-up elements. Quiet by default: words only when someone speaks, prompts only within reach.
const $ = (id) => document.getElementById(id);
const LABEL = { kb: { act: 'E', light: 'F', crouch: 'C' }, pad: { act: 'X', light: 'RB', crouch: 'B' }, touch: { act: '押', light: '押', crouch: '伏' } };
export class Ui {
  constructor(g) { this.g = g; this.subT = 0; this.hintT = 0; this.cardT = 0; this.goalT = 0; this.pressT = 0; }
  key(n) { return LABEL[this.g.input.device]?.[n] ?? 'E'; }
  clear() { for (const i of ['sub', 'goal', 'prompt', 'fight', 'card']) $(i).classList.remove('on'); this.goalText = null; this.pr = null; }
  say(who, text, sec) { const e = $('sub'); e.textContent = ''; if (who) { const b = document.createElement('b'); b.textContent = who; e.append(b); } e.append(text); e.className = 'on ' + (who === '放送' ? 'pa' : who === '兵士' ? 'sol' : ''); this.subT = sec + 0.1; }
  hint(text, sec) { $('goal').textContent = text; $('goal').classList.add('on'); this.goalT = sec; }
  goal(text) { this.goalText = text; if (!text) { this.goalT = 0; $('goal').classList.remove('on'); return; } this.hint(text, 6); }
  prompt(act, text) { const k = act ? act + text + this.g.input.device : null; if (k === this.pr) return; this.pr = k; $('prompt').classList.toggle('on', !!act); if (act) { $('pk').textContent = this.key(act); $('pt').textContent = text; } }
  struggle(k) { const e = $('fight'); if (k === null) { e.classList.remove('on'); return; } e.classList.add('on'); e.classList.toggle('low', k < 0.26); e.style.setProperty('--k', Math.max(0, Math.min(1, k)).toFixed(3)); $('fk').textContent = this.key('act'); $('ft').textContent = this.g.opt.hold ? '長押しで押し返す' : '連打して押し返す'; }
  pressed() { this.pressT = 0.07; }
  card(text, sec) { $('card').textContent = text; $('card').classList.add('on'); this.cardT = sec; }
  end() { this.g.finish(); }
  update(dt) { const g = this.g, dot = !!g.opt.dot && !(g.story.shot && g.cam.stage > 0.2); if (dot !== this.dot) { this.dot = dot; $('dot').classList.toggle('on', dot); } const t = (k, id) => { if (this[k] > 0) { this[k] -= dt; if (this[k] <= 0) $(id).classList.remove('on'); } }; t('subT', 'sub'); t('goalT', 'goal'); t('cardT', 'card'); this.pressT -= dt; $('fight').firstElementChild.classList.toggle('hit', this.pressT > 0); }
}
