// «Jardín de colores»: solo dibuja y dice por qué casilla pasa el dedo. Qué cadena vale lo decide el motor.
import { t, h, drawing } from './ui.js';

const ART = { leaf: 'leaf', mushroom: 'mushroom', flower: 'flower', berry: 'berry', acorn: 'acorn', seed: 'goldSeed' };

export class GardenBoard {
  /** `act(kind, cell)` pasa el gesto al motor: begin, extend, release o pick. */
  constructor(act) {
    this.nodes = new Map();
    this.orders = h('div', { class: 'orders' });
    this.line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.line.setAttribute('aria-hidden', 'true');
    this.trail = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    this.line.append(this.trail);
    this.grid = h('div', { class: 'plants' }, this.line);
    this.root = h('div', { class: 'garden' }, this.orders, this.grid);
    let finger = null, last = -1;
    const cell = (event, reach) => {
      const box = this.grid.getBoundingClientRect(), size = box.width / this.columns, x = (event.clientX - box.left) / size, y = (event.clientY - box.top) / size;
      if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) return -1;
      // Cerca de la esquina no cuenta: así se puede ir en diagonal sin tocar la de al lado.
      return Math.hypot(x % 1 - .5, y % 1 - .5) > reach ? -1 : Math.floor(y) * this.columns + Math.floor(x);
    };
    this.grid.addEventListener('pointerdown', event => {
      if (finger !== null) return;
      const index = cell(event, 1);
      if (index < 0) return;
      finger = event.pointerId; last = index;
      this.grid.setPointerCapture(finger);
      act('begin', index);
    });
    this.grid.addEventListener('pointermove', event => {
      if (event.pointerId !== finger) return;
      // Con un gesto rápido el navegador agrupa puntos: se repasan todos para no saltarse casillas.
      for (const point of event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event]) {
        const index = cell(point, .44);
        if (index >= 0 && index !== last) { last = index; act('extend', index); }
      }
    });
    const end = event => { if (event.pointerId === finger) { finger = null; act(event.type === 'pointerup' ? 'release' : 'cancel', -1); } };
    this.grid.addEventListener('pointerup', end);
    this.grid.addEventListener('pointercancel', end);
    // Teclado y lector de pantalla: el clic llega sin puntero.
    this.grid.addEventListener('click', event => { const node = event.target.closest('.plant'); if (node && event.detail === 0) act('pick', +node.dataset.cell); });
  }

  render(view) {
    this.columns = view.columns; this.rows = view.rows;
    this.grid.style.setProperty('--columns', view.columns);
    this.grid.style.setProperty('--rows', view.rows);
    const orders = JSON.stringify(view.orders);
    if (orders !== this.ordersKey) {
      this.ordersKey = orders;
      this.orders.replaceChildren(...view.orders.map(order => h('div', { class: 'order' + (order.left ? '' : ' done'), role: 'img', 'aria-label': `${t('symbol.' + order.plant)}: ${order.target - order.left}/${order.target}` }, drawing(ART[order.plant], 30), h('b', {}, order.left ? String(order.left) : '✓'))));
    }
    const picked = new Set(view.path), alive = new Set();
    view.cells.forEach(([id, plant], index) => {
      alive.add(id);
      const column = index % view.columns, row = Math.floor(index / view.columns);
      let node = this.nodes.get(id);
      if (!node) {
        node = h('button', { class: 'plant' }, drawing(ART[plant], 40));
        node.dataset.plant = plant;
        // Las nuevas entran desde arriba; al abrir el tablero aparecen en su sitio.
        node.style.setProperty('--x', column); node.style.setProperty('--y', this.started && plant !== 'seed' ? row - view.rows : row);
        this.nodes.set(id, node);
        this.grid.append(node);
        if (this.started) node.getBoundingClientRect();
      }
      node.style.setProperty('--x', column); node.style.setProperty('--y', row);
      if (node.dataset.cell !== String(index)) {
        node.dataset.cell = index;
        node.setAttribute('aria-label', t('game.garden.cell', t('symbol.' + plant), row + 1, column + 1));
      }
      node.setAttribute('aria-pressed', String(picked.has(index)));
    });
    for (const [id, node] of this.nodes) if (!alive.has(id)) { this.nodes.delete(id); node.classList.add('gone'); node.disabled = true; setTimeout(() => node.remove(), 260); }
    this.started = true;
    this.line.setAttribute('viewBox', `0 0 ${view.columns} ${view.rows}`);
    this.trail.setAttribute('points', view.path.map(index => `${index % view.columns + .5},${Math.floor(index / view.columns) + .5}`).join(' '));
    this.line.classList.toggle('ready', view.path.length >= view.minChain);
  }
}
