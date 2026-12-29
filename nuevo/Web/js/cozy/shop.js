// Las tiendas por dentro. Lo que se vende está colocado en la sala, sin letreros: el precio solo sale al tocar la pieza.
// Qué hay hoy, a cuánto y cuánto dura lo dice el motor: recargar no cambia nada.
import { t, h, has, drawing, pic, duration } from '../ui.js';

const RARE = { common: 0, uncommon: 1, rare: 2, seasonal: 3 };
/** Lo que falta, contado en minutos enteros: una hoja abierta no se rehace a cada segundo, que parpadearía. */
const calm = value => JSON.stringify(value, (key, one) => (key === 'left' || key === 'renew' || key === 'workLeft') && one != null ? Math.ceil(one / 60) : one);
export const hours = one => `${one.from}–${one.to} h`;
/** Lo que cuesta algo, en semillas. */
export const price = (amount, poor = false) => h('span', { class: 'price' + (poor ? ' poor' : '') }, drawing('goldSeed', 20), h('b', {}, Number(amount).toLocaleString('es')));

export class Shop {
  constructor(app) { this.app = app; this.id = null; this.look = 'page'; this.card = { page: kind => this.piece(kind) }; }
  get one() { return this.app.cozy().shops.find(item => item.id === (this.id ?? this.app.view.slice(5))); }
  get workshop() { return this.app.view === 'shop.workshop'; }
  open(id) { this.id = id; return Promise.resolve(); }
  close() { this.id = null; }

  /** La pieza estrella lleva una estrella encima; las demás, nada. */
  star() {
    const { app } = this, one = this.one, best = one?.offers.find(item => item.star && !item.sold), id = best && Object.keys(app.offers).find(key => app.offers[key] === best.piece); if (!id) return [];
    return [{ id: 'star', key: best.piece, cls: 'star', label: t('c.shop.star') + ': ' + t('thing.' + best.piece), body: () => pic('find_star_chip', 30), at: () => app.above(id), tap: () => this.show(best.piece) }];
  }
  show(kind) { this.app.sound.play('tap'); this.app.open('piece', kind); }

  // ---------- Una pieza de cerca ----------
  piece(kind) {
    const { app } = this, shop = this.one, offer = shop?.offers.find(item => item.piece === kind); if (!offer) return null; const seeds = app.seeds(), poor = seeds < offer.price, order = app.cozy().shops.find(item => item.order)?.order, special = Math.ceil(offer.price * (1 + app.cozy().orderExtra));
    return { key: calm([{ ...offer, left: offer.sold ? offer.left : 0 }, seeds, order?.piece]), title: t('thing.' + kind), body: () => [h('div', { class: 'show' }, app.piece(kind, 'big'), offer.sold && h('i', { class: 'stamp' }, t('c.shop.sold'))),
      this.about(kind, offer.rarity, offer.star), offer.owned > 0 && h('p', { class: 'small' }, t(offer.owned === 1 ? 'c.owned.one' : 'c.owned', offer.owned)),
      offer.sold ? h('p', { class: 'small' }, t('c.shop.back', duration(offer.left))) : h('button', { class: 'primary buy' + (poor ? ' off' : ''), id: 'buy', onclick: () => this.buy(kind) }, t('c.shop.buy'), price(offer.price)),
      !offer.sold && poor && h('p', { class: 'small' }, t('c.shop.short', offer.price - seeds)),
      offer.sold && !order && h('button', { class: 'quiet buy', id: 'order', onclick: () => this.order(kind, special) }, t('c.shop.order'), price(special, seeds < special))] };
  }
  about(kind, rarity, star = false) { const { app } = this, text = app.texts().pieces?.[kind]; return h('div', { class: 'about' }, star && h('span', { class: 'best' }, pic('find_star_chip', 22), t('c.shop.star')), h('span', { class: 'rare r' + RARE[rarity] }, t('c.rare.' + rarity)), h('span', { class: 'set' }, t('set.' + app.item[kind].set)), text && h('p', {}, text)); }
  buy(kind) {
    const { app } = this, reply = app.cozyDo('buy', { id: this.one.id, piece: kind }); if (!reply.ok) return; app.close(); app.stage.raiseHouse(true); app.toast(t('c.shop.bought', t('thing.' + kind)), app.piece(kind, 'mini')); app.arrived?.('bought', kind);
  }
  order(kind, cost) { const { app } = this; app.ask(t('c.shop.order.title', t('thing.' + kind)), t('c.shop.order.how', cost), t('c.shop.order'), () => { if (app.cozyDo('order', { id: this.one.id, piece: kind }).ok) app.toast(t('c.shop.ordered', app.who(this.one.keeper))); }); }

  // ---------- La estantería: todo lo de hoy en una lista ----------
  page() {
    const one = this.one; if (!one || !this.app.view.startsWith('shop.')) return null; const { app } = this, seeds = app.seeds();
    return { key: calm([one, seeds, this.workshop && [app.cozy().works, { workLeft: app.state().home.workLeft }, app.state().home.level]]), title: t('c.place.shop.' + one.id), body: () => [
      h('p', { class: 'small lead' }, t('c.shop.renew', duration(one.renew))), one.order && h('p', { class: 'pinned' }, pic('ui_letter', 26), t('c.shop.coming', t('thing.' + one.order.piece), duration(one.order.left))),
      h('div', { class: 'wares' }, [...one.offers].sort((a, b) => b.star - a.star).map(offer => h('button', { class: 'ware' + (offer.sold ? ' sold' : '') + (offer.star ? ' best' : ''), id: 'ware-' + offer.piece, onclick: () => this.show(offer.piece) }, app.piece(offer.piece), h('b', {}, t('thing.' + offer.piece)), offer.sold ? h('small', {}, t('c.shop.sold')) : offer.star && h('small', {}, t('c.shop.star')), offer.new && !offer.sold && h('i', { class: 'fresh' }, t('c.shop.new'))))),
      this.workshop && [this.growing(), h('h3', {}, t('c.works')), h('p', { class: 'small lead' }, t('c.works.how')), h('div', { class: 'rows' }, app.cozy().works.map(work => this.work(work)))]] };
  }
  /** La casa más grande. */
  growing() {
    const { app } = this, { home } = app.state(), { next } = home; if (home.workLeft != null) return [h('h3', {}, t('c.grow')), h('p', { class: 'pinned' }, pic('tool_hammer', 28), t('c.grow.left', duration(home.workLeft)))];
    if (!next) return null; const poor = app.seeds() < next.seeds;
    return [h('h3', {}, t('c.grow')), h('div', { class: 'row' }, pic('ui_home', 46), h('span', { class: 'grow' }, h('b', {}, t('c.grow.next')), h('small', {}, t('c.grow.how', next.cols, next.rows, next.pieces, duration(next.hours * 3600)))),
      h('button', { class: 'pay' + (poor ? ' off' : ''), id: 'grow-home', onclick: () => poor ? app.toast(t('c.shop.short', next.seeds - app.seeds())) : app.ask(t('c.grow.next'), t('c.grow.sure', next.seeds, duration(next.hours * 3600)), t('c.grow.yes'), () => { if (app.command('growHome').ok) app.toast(t('c.grow.on')); }) }, price(next.seeds, poor)))];
  }
  work(work) {
    const { app } = this, poor = app.seeds() < work.price, name = t('project.' + work.id), text = has('c.work.' + work.id) ? t('c.work.' + work.id) : t('c.work.time', duration(work.hours * 3600));
    return h('div', { class: 'row' + (work.state === 'done' ? ' done' : '') }, pic('project_' + work.id, 46), h('span', { class: 'grow' }, h('b', {}, name), h('small', {}, work.state === 'building' ? t('c.work.left', duration(work.left)) : work.state === 'done' ? t('c.work.done') : text)),
      work.state === 'open' && h('button', { class: 'pay' + (poor ? ' off' : ''), id: 'work-' + work.id, onclick: () => poor ? app.toast(t('c.shop.short', work.price - app.seeds())) : app.ask(name, t('c.work.sure', work.price, duration(work.hours * 3600)), t('c.work.yes'), () => { if (app.cozyDo('work', { id: work.id }).ok) app.toast(t('c.work.on')); }) }, price(work.price, poor)));
  }
}
