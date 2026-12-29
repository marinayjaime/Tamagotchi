// Señales sobre la escena: cada una sigue a su sitio en el mundo y nunca se tapa con otra.
import { h } from '../ui.js';

export class Marks {
  constructor(root) { this.root = root; this.items = new Map(); }
  /** `list`: [{ id, key, cls, label, body: () => nodos, at: () => {x, y} | null, tap, pin }]. Con `pin`, si su sitio no cabe en pantalla se queda en el borde. */
  sync(list) {
    const want = new Map(list.map(item => [item.id, item]));
    for (const [id, one] of this.items) if (!want.has(id)) { one.node.remove(); this.items.delete(id); }
    for (const item of list) {
      let one = this.items.get(item.id);
      if (!one) { one = { node: h('button', { id: 'mark-' + item.id }), key: null }; this.items.set(item.id, one); this.root.append(one.node); }
      if (one.key !== item.key) { one.key = item.key; one.node.className = 'mark ' + (item.cls ?? ''); one.node.setAttribute('aria-label', item.label); one.node.replaceChildren(...[item.body()].flat().filter(Boolean)); }
      // Las estrellas de la tienda eligen sitio primero.
      one.still = /star/.test(item.cls ?? '') ? 1 : 0; one.pin = item.pin; one.at = item.at; one.node.onclick = event => item.tap(event);
    }
  }
  /** Las pestañas de los lados y el cartel del sitio también ocupan sitio. Medirlas cuesta, y casi no cambian. */
  tabs() {
    const now = performance.now(); if (this.edges && now - this.seen < 250) return this.edges; this.seen = now;
    return this.edges = [...document.querySelectorAll('.edge, #hud .where')].map(node => node.getBoundingClientRect()).filter(r => r.width).map(r => ({ x: r.x, y: r.y, w: r.width, tall: r.height }));
  }
  /** `keep`: lo que no se puede tapar, [{ x, y, w, tall }]. */
  place(free, top, low, keep = []) {
    this.root.hidden = !free; if (!free) return; const put = [...keep, ...this.tabs()];
    for (const { node, at, pin } of [...this.items.values()].sort((a, b) => b.still - a.still)) {
      const p = at(); node.hidden = !p || !pin && (p.x < -20 || p.x > innerWidth + 20 || p.y < top - 30 || p.y > low + 40); if (node.hidden) continue;
      const w = node.offsetWidth || 44, tall = node.offsetHeight || 44; let x = Math.max(6, Math.min(innerWidth - w - 6, p.x - w / 2)), y = Math.max(top, Math.min(low - tall, p.y - tall));
      // Si el sitio está cogido, el hueco libre más cercano: a los lados o por encima y por debajo de lo que ya hay.
      const over = (a, b) => put.some(o => a < o.x + o.w + 3 && o.x < a + w + 3 && b < o.y + o.tall + 3 && o.y < b + tall + 3);
      if (over(x, y)) {
        let best = Infinity, spot = null; const xs = [x, ...put.flatMap(o => [o.x - w - 3, o.x + o.w + 3])], ys = [y, ...put.flatMap(o => [o.y - tall - 3, o.y + o.tall + 3])];
        for (const a of xs) for (const b of ys) { if (a < 6 || a > innerWidth - w - 6 || b < top || b > low - tall) continue; const far = Math.hypot(a - x, (b - y) * 1.2); if (far < best && !over(a, b)) { best = far; spot = [a, b]; } }
        if (spot) [x, y] = spot;
      }
      put.push({ x, y, w, tall }); node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }
}
