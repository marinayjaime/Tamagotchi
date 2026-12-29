// El huerto: qué crece, cuánto falta y cuánto cabe en la cesta. Nada se estropea ni pide nada.
import { t, h, pic, duration } from '../ui.js';
import { price } from './shop.js';

const PICTURE = { radish: 'rabano', lettuce: 'lechuga', carrot: 'zanahoria', strawberry: 'fresa', tomato: 'tomate', corn: 'maiz', pumpkin: 'calabaza', melon: 'melon', starfruit: 'estrella' };
const crop = (id, size = 46) => pic('food_huerto_' + PICTURE[id], size);
export class Farm {
  constructor(app) { this.app = app; }
  page() {
    const { app } = this, { farm, places } = app.cozy(), known = places.includes('shop.nursery'), seeds = app.seeds(), now = farm.crops.find(item => item.id === farm.crop); if (!now) return null;
    return { key: JSON.stringify([known, { ...farm, next: Math.ceil(farm.next / 20), part: Math.round(farm.part * 40), full: 0 }, seeds]), title: t('c.farm'), body: () => [
      h('div', { class: 'growing' + (farm.ready ? ' ripe' : '') }, crop(now.id, 74), h('div', { class: 'grow' }, h('b', {}, t('crop.' + now.id)), h('div', { class: 'thread', role: 'img', 'aria-label': t('c.farm.next', duration(farm.next)) }, h('i', { style: `width:${Math.round((farm.ready >= farm.harvests ? 1 : farm.part) * 100)}%` })),
        h('small', {}, farm.ready >= farm.harvests ? t('c.farm.full') : t('c.farm.next', duration(farm.next)))), farm.ready > 0 && h('button', { class: 'primary', id: 'reap', onclick: event => { const at = event.currentTarget.getBoundingClientRect(); app.close(); app.reap(at); } }, t('c.farm.take'), price(farm.seeds))),
      h('div', { class: 'basket', role: 'img', 'aria-label': t('c.farm.kept', farm.ready, farm.harvests) }, Array.from({ length: farm.harvests }, (_, i) => h('i', { class: i < farm.ready ? 'on' : '' }, pic('tool_basket', 30)))), h('p', { class: 'small lead' }, t('c.farm.keeps', farm.harvests, farm.harvests * farm.perHarvest)),
      h('h3', {}, t('c.farm.plant')), h('div', { class: 'crops' }, farm.crops.filter(one => known || one.owned).map((one, i, all) => {
        const poor = seeds < one.price, on = one.id === farm.crop, shut = !one.owned && i > 0 && !all[i - 1].owned;
        return h('button', { class: 'crop' + (on ? ' on' : '') + (one.owned ? '' : ' shut'), id: 'crop-' + one.id, 'aria-pressed': String(on), disabled: shut, onclick: () => this.choose(one) }, crop(one.id), h('b', {}, shut ? '?' : t('crop.' + one.id)), h('small', {}, t('c.farm.gives', one.seeds * farm.plots, duration(one.minutes * 60))), !one.owned && !shut && price(one.price, poor));
      })),
      known && (farm.plots < farm.maxPlots || farm.basketPrice != null) && h('h3', {}, t('c.farm.more')), known && h('div', { class: 'rows' },
        farm.plots < farm.maxPlots && this.better('plot', pic('tool_shovel', 44, 'ui_garden'), t('c.farm.plot'), t('c.farm.plot.how', farm.plots + 1), farm.plotPrice, 'buyPlot'), farm.basketPrice != null && this.better('basket', pic('tool_basket', 44), t('c.farm.basket'), t('c.farm.basket.how', farm.nextHarvests), farm.basketPrice, 'buyBasket'))] };
  }
  better(id, art, name, how, cost, what) { const { app } = this, poor = app.seeds() < cost; return h('div', { class: 'row' }, art, h('span', { class: 'grow' }, h('b', {}, name), h('small', {}, how)), h('button', { class: 'pay' + (poor ? ' off' : ''), id: 'buy-' + id, onclick: () => app.cozyDo(what) }, price(cost, poor))); }
  choose(one) {
    const { app } = this; if (one.id === app.cozy().farm.crop) return;
    if (!one.owned) return app.ask(t('crop.' + one.id), t('c.farm.unlock', one.price), t('c.shop.buy'), () => { if (app.cozyDo('unlockCrop', { id: one.id }).ok) this.plant(one); });
    this.plant(one);
  }
  /** La página de la enciclopedia: lo que se ha sembrado alguna vez, y la sombra de lo demás. */
  guide() { return [h('div', { class: 'folk' }, this.app.cozy().farm.crops.map(one => h('div', { class: 'card' + (one.owned ? '' : ' unmet') }, crop(one.id, 74), h('b', {}, one.owned ? t('crop.' + one.id) : '· · ·'), one.owned && h('small', {}, t('c.farm.gives', one.seeds * this.app.cozy().farm.plots, duration(one.minutes * 60))))))]; }
  plant(one) { if (this.app.cozyDo('plant', { id: one.id }, { silent: true }).ok) this.app.toast(t('c.farm.planted', t('crop.' + one.id)), crop(one.id, 34)); }
}
