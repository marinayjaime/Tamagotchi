// «Bosque de memoria»: solo dibuja. Qué hay en cada carta, los puntos y el tiempo los decide el motor.
import { t, h, drawing } from './ui.js';

const ART = { leaf: 'leaf', mushroom: 'mushroom', acorn: 'acorn', flower: 'flower', berry: 'berry', shell: 'shell', moon: 'sleep', drop: 'water' };

export class MemoryBoard {
  constructor(tap) {
    this.tap = tap;
    this.level = 0;
    this.root = h('div', { class: 'board' });
  }

  render(view) {
    if (view.level !== this.level) {
      this.level = view.level;
      this.root.style.setProperty('--wide', view.cards.length / 2);
      this.cards = view.cards.map((_, index) => h('button', { class: 'card', onclick: () => this.tap(index) }, h('span', { class: 'back' }, drawing('garden', 30)), h('span', { class: 'face' })));
      this.root.replaceChildren(...this.cards);
    }
    view.cards.forEach((card, index) => {
      const node = this.cards[index], shown = card.symbol || '';
      // La cara se conserva mientras la carta se gira, para que no se vacíe a medio giro.
      if (shown && node.dataset.symbol !== shown) node.lastChild.replaceChildren(drawing(ART[shown], 46));
      if (shown) node.dataset.symbol = shown;
      else delete node.dataset.symbol;
      node.classList.toggle('up', !!shown);
      node.classList.toggle('matched', card.matched);
      const label = t('game.memory.card', index + 1, t(shown ? 'symbol.' + shown : 'game.memory.hidden'));
      if (node.getAttribute('aria-label') !== label) node.setAttribute('aria-label', label);
    });
  }
}
