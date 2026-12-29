// El mapa del valle: una lámina que se va pintando. Lo que no se conoce está a lápiz; al descubrirlo aparece en color.
// Se toca un rincón y dice qué hay: la tienda con su horario, la casa de quien vive allí, la plaza, el bosque o la playa.
import { t, h, pic, duration } from '../ui.js';
import { OUT_BIOME } from './walk.js';
import { hours } from './shop.js';

/** Dónde va cada rincón en el papel (en partes de cien, centro) y qué trozo de la lámina le toca. */
export const VALLEY = { snowlantern: [27, 11], cloudisles: [73, 18], starlitgrove: [26, 32], mistwood: [73, 39.5], amberwood: [27, 54], dewmeadow: [73, 61], crystaloasis: [27, 76], pearlcove: [72, 84] };
const ORDER = ['mistwood', 'dewmeadow', 'pearlcove', 'starlitgrove', 'cloudisles', 'amberwood', 'snowlantern', 'crystaloasis'];
const ROAD = 'M27 15C34 22 60 8 72 18S40 26 27 32s30 2 45 8-30 8-45 14 28 2 45 7-32 9-45 15 26 4 44 8';

export class ValleyMap {
  constructor(app) { this.app = app; this.at = null; this.near = false; }
  enter() { this.at = this.app.biome; this.near = false; }
  /** Los rincones que ya tienen plano propio, y dónde cae cada sitio en él (en partes de cien). */
  static PLANS = { dewmeadow: { home: [29, 78], plaza: [71, 38] } };
  spots(biome) {
    const { app } = this, { cozy, village } = app.state(), list = [];
    if (biome === app.biome) list.push('home');
    for (const [place, at] of Object.entries(OUT_BIOME)) if (at === biome && cozy.places.includes(place)) list.push(place);
    for (const shop of cozy.shops) if (shop.biome === biome && shop.known) list.push('shop.' + shop.id);
    for (const one of village?.friends ?? []) if (one.biome === biome && one.met) list.push('home.' + one.id);
    return list;
  }
  waits(place) { return this.app.waiting(place).length > 0 || place === 'home' && this.app.waiting('garden').length > 0; }
  page() {
    const { app } = this, { cozy, village } = app.state(), known = new Set([...cozy.biomes, app.biome]), at = known.has(this.at) ? this.at : app.biome;
    const plan = ValleyMap.PLANS[at], tabs = plan && h('div', { class: 'tabs', role: 'tablist' }, [false, true].map(near => h('button', { role: 'tab', id: near ? 'map-near' : 'map-valley', 'aria-selected': String(this.near === near), onclick: () => { app.sound.play('page'); this.near = near; app.refresh(); } }, near ? t('c.biome.' + at) : t('c.map'))));
    return { tabs, tab: plan && this.near ? at : '', key: JSON.stringify([at, this.near, app.view, [...known], cozy.places, cozy.scenes.map(item => item.id), cozy.away, cozy.shops.map(item => [item.known, item.open]), village?.friends.map(item => [item.met, item.hearts, item.visit])]), title: t('c.phone.map'), body: () => {
      if (plan && this.near) return [this.plan(at, plan)];
      const paper = h('div', { class: 'valley' }); paper.innerHTML = `<svg viewBox="0 0 100 95" preserveAspectRatio="none" aria-hidden="true"><path d="${ROAD}"/></svg>`;
      for (const biome of ORDER) {
        const [x, y] = VALLEY[biome], seen = known.has(biome), n = ORDER.indexOf(biome), here = this.spots(biome), away = cozy.away && (OUT_BIOME[cozy.away] ?? cozy.shops.find(item => 'shop.' + item.id === cozy.away)?.biome ?? village.friends.find(item => 'home.' + item.id === cozy.away)?.biome);
        paper.append(h('button', { class: 'land' + (seen ? '' : ' unseen') + (biome === at ? ' on' : ''), id: 'land-' + biome, style: `left:${x}%;top:${y}%`, 'aria-label': seen ? t('c.biome.' + biome) : t('c.map.unseen'), 'aria-pressed': String(biome === at), onclick: () => { app.sound.play(seen ? 'page' : 'soft'); if (!seen) return app.toast(t('c.map.unseen.how')); this.at = biome; app.refresh(); } },
          h('i', { class: 'sketch', style: `background-position:${seen ? 0 : 100}% ${n / 7 * 100}%` }), seen && h('span', {}, t('c.biome.' + biome)), here.some(place => this.waits(place)) && h('b', { class: 'dot', 'aria-label': t('c.map.waits') }, '…'),
          (away ?? app.biome) === biome && h('span', { class: 'face mini who' }, app.portrait(app.pet().formID))));
      }
      return [paper];
    }, foot: h('div', { class: 'going' }, this.spots(at).map(place => this.spot(place))) };
  }
  /** El plano de un rincón: cada sitio que se conoce, con su letrero. */
  plan(biome, marks) {
    const { app } = this, open = this.spots(biome);
    return h('div', { class: 'plan', style: `background-image:url(../Art/paper/mapa_${biome}.webp)` }, Object.entries(marks).filter(([place]) => open.includes(place)).map(([place, [x, y]]) => {
      const here = place === app.view || place === 'home' && ['garden', 'meadow'].includes(app.view), mine = (app.cozy().away ?? 'home') === place;
      return h('button', { class: 'pin' + (here ? ' here' : ''), id: 'pin-' + place, disabled: here, style: `left:${x}%;top:${y}%`, onclick: () => { app.sound.play('tap'); app.close(); app.go(place); } }, mine && h('span', { class: 'face mini' }, app.portrait(app.pet().formID)), h('b', {}, app.placeName(place)), this.waits(place) && h('i', { class: 'dot' }, '…'));
    }));
  }
  spot(place) {
    const { app } = this, { cozy, village } = app.state(), shop = place.startsWith('shop.') && cozy.shops.find(item => 'shop.' + item.id === place), one = place.startsWith('home.') && village.friends.find(item => 'home.' + item.id === place), here = place === app.view || place === 'home' && ['garden', 'meadow'].includes(app.view);
    const shut = shop ? !shop.open : one ? one.visit === 'heart' || one.visit === 'season' : false, note = shop ? t(shop.open ? 'c.map.open' : 'c.map.shut', hours(shop)) : one ? t(one.visit === 'heart' ? 'c.map.heart' : one.visit === 'season' ? 'c.map.season' : 'c.map.friend') : t('c.map.' + place);
    return h('button', { class: 'spot' + (shut ? ' shut' : ''), id: 'go-' + place.replace('.', '-'), disabled: shut || here, onclick: () => { app.sound.play('tap'); app.close(); app.go(place); } }, one ? h('span', { class: 'face' }, app.face(one.id)) : shop ? h('span', { class: 'face' }, app.face(shop.keeper)) : pic({ home: 'ui_home', plaza: 'ui_social', forest: 'ui_leaf', beach: 'ui_shell' }[place], 44, 'ui_map'),
      h('span', { class: 'grow' }, h('b', {}, app.placeName(place)), h('small', {}, here ? t('c.map.here') : note)), this.waits(place) && h('i', { class: 'dot' }, '…'), shop?.order?.left <= 0 && pic('ui_gift', 26));
  }
}
export { duration };
