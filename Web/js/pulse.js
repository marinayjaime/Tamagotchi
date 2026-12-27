// «Latidos de luz»: tres faroles con anillos que se cierran. Dibuja y avisa del toque; si ha sido a tiempo lo decide el motor.
import { t, h, drawing } from './ui.js';

export class PulseBoard {
  /** `tap(lane)` pasa el toque al motor. */
  constructor(tap) {
    this.tap = tap;
    this.rings = new Map();
    this.combo = h('p', { class: 'streak' });
    this.row = h('div', { class: 'lanterns' });
    this.root = h('div', { class: 'pulse' }, this.combo, this.row);
  }

  build(lanes) {
    this.lanes = Array.from({ length: lanes }, (_, lane) => {
      const node = h('button', { class: 'lantern', id: 'lane-' + lane, 'aria-label': t('game.pulse.lane', lane + 1) }, h('span', { class: 'light' }, drawing('lamp', 58)), h('b', { 'aria-hidden': 'true' }));
      // Cuenta al apoyar el dedo, no al levantarlo. El clic sin puntero es el del teclado o el lector de pantalla.
      node.addEventListener('pointerdown', event => { event.preventDefault(); this.tap(lane); });
      node.addEventListener('click', event => { if (event.detail === 0) this.tap(lane); });
      return node;
    });
    this.row.replaceChildren(...this.lanes);
  }

  render(view) {
    if (!this.lanes) this.build(view.lanes);
    const alive = new Set();
    for (const [id, lane, progress] of view.rings) {
      alive.add(id);
      let ring = this.rings.get(id);
      if (!ring) { ring = h('i', { class: 'ring', 'aria-hidden': 'true' }); this.rings.set(id, ring); this.lanes[lane].append(ring); }
      ring.style.transform = `scale(${Math.max(.8, 1 + progress * 1.5)})`;
      ring.style.opacity = Math.min(1, 1.25 - progress);
    }
    for (const [id, ring] of this.rings) if (!alive.has(id)) { this.rings.delete(id); ring.remove(); }
    for (const event of view.events) if (event.t === 'hit' || event.t === 'missed' || event.t === 'stray') this.flash(event);
    this.combo.textContent = view.combo > 2 ? t('game.pulse.combo', view.combo) : '';
    // Los sucesos se representan una vez aunque se vuelva a dibujar el mismo estado.
    view.events = [];
  }

  flash({ t: kind, lane, grade }) {
    const node = this.lanes[lane];
    if (!node) return;
    node.classList.remove('hit', 'missed', 'stray');
    void node.offsetWidth;
    node.classList.add(kind);
    node.querySelector('b').textContent = kind === 'hit' ? t('game.pulse.' + grade) : '';
  }
}
