// Señales sobre la escena: cada una sigue a su sitio en el mundo y nunca se tapa con otra.
import { h } from '../ui.js';

export class Marks {
  constructor(root) { this.root = root; this.items = new Map(); }
  /** `list`: [{ id, key, cls, label, body: () => nodos, at: () => {x, y} | null, tap }] */
  sync(list) {
    const want = new Map(list.map(item => [item.id, item]));
    for (const [id, one] of this.items) if (!want.has(id)) { one.node.remove(); this.items.delete(id); }
    for (const item of list) {
      let one = this.items.get(item.id);
      if (!one) { one = { node: h('button', { id: 'mark-' + item.id }), key: null }; this.items.set(item.id, one); this.root.append(one.node); }
      if (one.key !== item.key) { one.key = item.key; one.node.className = 'mark ' + (item.cls ?? ''); one.node.setAttribute('aria-label', item.label); one.node.replaceChildren(...[item.body()].flat().filter(Boolean)); }
      one.at = item.at; one.node.onclick = event => item.tap(event);
    }
  }
  place(free, top, low) {
    this.root.hidden = !free; if (!free) return; const put = [];
    for (const { node, at } of this.items.values()) {
      const p = at(); node.hidden = !p || p.x < -20 || p.x > innerWidth + 20 || p.y < top - 30 || p.y > low + 40; if (node.hidden) continue;
      const w = node.offsetWidth || 44, tall = node.offsetHeight || 44; let x = Math.max(6, Math.min(innerWidth - w - 6, p.x - w / 2)), y = Math.max(top, Math.min(low - tall, p.y - tall));
      for (let i = 0, hit; i < 6 && (hit = put.find(o => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.tall + tall) / 2)); i++) { x = hit.x + ((x >= hit.x ? 1 : -1) * (hit.w + w)) / 2; x = Math.max(6, Math.min(innerWidth - w - 6, x)); if (Math.abs(hit.x - x) < (hit.w + w) / 2 - 1) y = hit.y + (hit.tall + tall) / 2; }
      put.push({ x, y, w, tall }); node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }
}
