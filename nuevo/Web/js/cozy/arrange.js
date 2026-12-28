// Decorar la casa: lo que hay guardado, abajo; la casa, arriba. Se arrastra, se gira, se guarda y ya está.
// Es el editor de siempre (`decor.js`) con lo justo: aquí no se compra nada; los suelos y los papeles los da el taller cuando se conoce.
import { Decor } from '../decor.js';
import { t, h, icon, drawing, pic } from '../ui.js';

export class Arrange extends Decor {
  /** `kind`: pieza que se coloca nada más entrar. */
  open(kind = null) { super.open(); if (this.on && kind && this.left(kind) > 0) this.add(kind); }
  /** No hay catálogo: «volver a la lista» es la casa. */
  go(mode) { super.go(mode === 'shop' ? 'home' : mode); }
  leave() { if (this.mode !== 'home') return this.go('home'); super.leave(); }
  head() {
    const { mode, trial } = this, home = mode === 'home', wrong = this.wrong(), cost = this.report.cost, key = [mode, !!trial, wrong && this.why(wrong), cost, this.undo.length > 0, this.dirty].join('|'); if (this.top.dataset.key === key) return; this.top.dataset.key = key;
    const round = (id, label, body, action) => h('button', { class: 'coin', id: 'decor-' + id, 'aria-label': label, onclick: action }, body);
    this.top.replaceChildren(...[h('div', { class: 'dline' }, home && this.dirty && round('close', t('decor.leave.title'), icon('close'), () => this.leave()), !trial && this.undo.length > 0 && round('undo', t('decor.undo'), icon('undo'), () => this.step(this.undo, this.redo)), h('span', { class: 'grow' }),
      mode !== 'walls' && round('flip', t('decor.flip'), icon('flip'), () => { this.app.sound.play('tap'); this.app.stage.flip(); }),
      home && h('button', { class: 'primary' + (wrong ? ' off' : ''), id: 'decor-save', onclick: () => this.save() }, t('decor.done'), cost > 0 && h('span', { class: 'cost' }, drawing('goldSeed', 20), String(cost)))),
      wrong ? h('div', { class: 'dstat bad' }, h('span', { id: 'decor-wrong' }, this.why(wrong))) : null].filter(Boolean));
  }
  show_home() {
    const mine = Object.keys(this.info).filter(kind => this.left(kind) > 0), works = this.app.works();
    return [works && h('div', { class: 'drow' }, h('button', { class: 'dpill', id: 'decor-paint', onclick: () => this.go('paint') }, pic('tool_brush', 30), t('decor.go.paint')), h('button', { class: 'dpill', id: 'decor-walls', onclick: () => this.go('walls') }, pic('tool_hammer', 30), t('decor.go.walls'))),
      mine.length ? h('div', { class: 'drail' }, mine.map(kind => h('button', { class: 'dcard', id: 'piece-' + kind, onclick: () => this.add(kind) }, this.shot(kind), h('b', {}, this.name(kind)), this.left(kind) > 1 && h('i', { class: 'count' }, '×' + this.left(kind)))))
        : h('p', { class: 'dhint' }, t(this.plan.items.length ? 'c.decor.none' : 'c.decor.empty'))];
  }
}
