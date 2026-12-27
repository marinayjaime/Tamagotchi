// «Su vida»: huerto, obras, cocina, cuadros y oficios. Todo sale del informe del motor (`state.life`); aquí se dibuja y se mandan órdenes.
import { t, h, has, icon, drawing, duration, pic } from './ui.js';
import { paintArt } from './atelier.js';

const CRAFT_ART = { garden: 'tool_can', build: 'tool_hammer', cook: 'tool_spoon', art: 'set_easel', music: 'tool_lute', letters: 'tool_quill', nature: 'tool_net', home: 'tool_broom' };
export const DOING_ART = { water: 'tool_can', till: 'tool_hoe', sow: 'tool_pouch', weed: 'bit_weed', harvest: 'tool_basket', compost: 'tool_shovel', gather: 'tool_basket', build: 'tool_hammer', cook: 'tool_spoon', paint: 'tool_brush', sweep: 'tool_broom', read: 'tool_book', music: 'tool_lute',
  fish: 'tool_rod', knit: 'tool_needles', write: 'tool_quill', blocks: 'set_blocks', bubbles: 'tool_wand', butterflies: 'tool_net', tea: 'tool_cup', stars: 'tool_spyglass', flowers: 'tool_flowers', dust: 'tool_duster', birds: 'tool_pouch', juggle: 'bit_ball' };
const MATERIALS = ['wood', 'stone', 'fibre', 'clay'];
/** Orden en el resumen de una ausencia: primero lo que deja algo hecho. */
const FIRST = ['build', 'harvest', 'cook', 'paint', 'gather', 'sow', 'water', 'weed', 'till', 'compost'];

// ---------- Fotos ----------

export const foodPic = (food, size, spare) => pic('food_' + food.id, size, spare);

// ---------- Nombres ----------

/** Qué alimento da cada cultivo. */
let foodOf = {};
export function learnCrops(crops) { foodOf = Object.fromEntries((crops ?? []).map(crop => [crop.id, crop.food])); }

const named = (id, what) => id === 'gather' ? t('material.' + what).toLowerCase() : id === 'build' ? t('project.' + what) : id === 'cook' ? t('food.' + what) : id === 'paint' ? t('subject.' + what).toLowerCase() : t('crops.' + (what && has('crops.' + what) ? what : 'any'));
export const doingText = doing => t('doing.' + doing.id, named(doing.id, doing.what ?? ''));

/** Resume lo hecho durante una ausencia: junta lo repetido y pone delante lo que ha dejado algo. */
export function lifeLines(items, most = 5) {
  const groups = new Map();
  for (const { kind, params } of items) {
    const id = kind.slice(5), key = id + '|' + (FIRST.includes(id) ? params.what : ''), group = groups.get(key) ?? { id, what: params.what, times: 0, amount: 0 };
    group.times += 1; group.amount += Number(params.amount) || 0; groups.set(key, group);
  }
  const rank = id => FIRST.includes(id) ? FIRST.indexOf(id) : 99, all = [...groups.values()].filter(g => !['harvest', 'gather'].includes(g.id) || g.amount > 0).sort((a, b) => rank(a.id) - rank(b.id) || b.times - a.times);
  const lines = all.slice(0, most).map(g => {
    const text = t('did.' + g.id, g.id === 'harvest' ? t('crops.' + g.what) : g.id === 'gather' ? t('material.' + g.what).toLowerCase() : named(g.id, g.what), g.amount);
    return { art: DOING_ART[g.id], text: g.times > 1 && !['harvest', 'gather'].includes(g.id) ? t('did.times', text, g.times) : text };
  });
  const rest = all.length - lines.length;
  if (rest > 0) lines.push({ art: null, text: rest === 1 ? t('did.oneMore') : t('did.more', rest) });
  return lines;
}

/** Avisos de una línea para lo que pasa con la casa abierta. */
export function lifeToast(event, away) {
  switch (event.t) {
    case 'harvested': return event.crop && t(event.alone ? 'harvest.alone' : 'harvest.got', t('crop.' + event.crop), event.amount);
    case 'tended': return event.action === 'harvest' ? null : t('tend.done.' + event.action);
    case 'sown': return away ? null : t('seeds.sown', t('crop.' + event.crop));
    case 'cooked': return t('kitchen.cooked', t('food.' + event.food));
    case 'painted': return t('art.painted', t('subject.' + event.subject).toLowerCase());
    case 'projectDone': return t('works.finished', t('project.' + event.id));
    case 'projectWanted': return t('works.wanted', t('project.' + event.id));
    case 'craftLevel': return t('craft.up', t('craft.' + event.craft).toLowerCase(), event.level);
    default: return null;
  }
}

export const LIFE_JOURNAL = {
  firstHarvest: p => [t('journal.firstHarvest', t('crop.' + p.crop)), 'food_' + foodOf[p.crop]], project: p => [t('journal.project', t('project.' + p.project)), 'project_' + p.project],
  firstDish: p => [t('journal.firstDish', t('food.' + p.food)), 'food_' + p.food], craft: p => [t('journal.craft', t('craft.' + p.craft).toLowerCase(), p.level), CRAFT_ART[p.craft]],
};

// ---------- La hoja ----------

const bar = (part, kind = '') => h('div', { class: 'meter ' + kind }, h('i', { style: `width:${Math.round(Math.min(1, Math.max(0, part)) * 100)}%` }));
/** Lo que toca hacer en un bancal, por orden de prisa. */
export const chore = plot => plot.stage === 'ripe' ? 'harvest' : plot.stage === 'bare' ? 'till' : plot.weeds ? 'weed' : plot.crop && plot.moisture <= 0 ? 'water' : null;

/** Señal que flota sobre un bancal cuando pide algo. */
export const NEED_ART = { harvest: 'tool_basket', till: 'tool_hoe', weed: 'bit_weed', water: 'tool_can', sow: 'seed_bag' };

export class LifeSheet {
  /** `app`: { state(), command(name, args), tabs(items, current, choose), refresh() } */
  constructor(app) { this.app = app; this.tab = 'garden'; this.choosing = null; }
  get life() { return this.app.state().life; }
  /** Con `plot`, solo ese bancal: tocar la tierra abre lo que se puede hacer con ella y nada más. */
  open(tab, plot = null) { this.tab = tab; this.only = plot; this.choosing = plot; }

  page() {
    const life = this.life, body = { garden: () => this.garden(), works: () => this.works(), kitchen: () => this.kitchen(), art: () => this.art() }[this.tab], one = this.tab === 'garden' && this.only != null;
    const near = value => Math.round(value * 40), left = value => value == null ? null : duration(value);
    const key = { garden: () => [life.plots.map(p => [p.crop, p.stage, near(p.progress), near(p.moisture), p.weeds, p.fed, left(p.secondsLeft)]), life.crops, life.compost, this.choosing, this.only, this.app.state().save.wallet.seeds],
      works: () => [life.projects, life.materials], kitchen: () => [life.recipes, this.app.state().foods.map(f => f.owned)], art: () => life.artworks.map(a => a.number) }[this.tab]();
    return { title: one ? t('plot.title', this.only + 1) : t('life.tab.' + this.tab), back: () => this.app.back(this.tab === 'art' ? 'album' : 'home'), key: this.tab + JSON.stringify([key, life.doing?.id, life.doing?.what, this.tab === 'art' || one ? 0 : left(life.secondsLeft)]), body };
  }

  now() {
    const { doing, secondsLeft } = this.life;
    return h('div', { class: 'now' }, pic(doing ? DOING_ART[doing.id] : 'tool_cup', 52, 'leaf'), h('div', {}, h('small', {}, t('life.now')), h('b', {}, doing ? doingText(doing) : t('life.idle')), doing && h('small', {}, t('life.left', duration(secondsLeft ?? 0)))));
  }

  garden() {
    const life = this.life;
    if (this.only != null) return [this.plot(life.plots[this.only]), h('button', { class: 'more-row', id: 'all-plots', onclick: () => { this.only = this.choosing = null; this.app.refresh(); } }, t('garden.all'))];
    return [h('p', { class: 'note' }, t('garden.how')), ...life.plots.map(plot => this.plot(plot)),
      h('div', { class: 'row' }, pic('mat_compost', 44), h('span', { class: 'grow' }, t('material.compost'), h('small', {}, t('compost.how'))), h('span', { class: 'value' }, '×' + life.compost)),
      h('h3', {}, t('seeds.title')), h('p', { class: 'note' }, t('hud.seeds', this.app.state().save.wallet.seeds)),
      h('div', { class: 'shelf' }, ...life.crops.map(crop => h('div', { class: 'good' + (crop.known ? '' : ' shut') }, pic('food_' + crop.food, 58), h('b', {}, t('crop.' + crop.id)),
        h('small', {}, crop.known ? t('seeds.stock', crop.stock, duration(crop.hours * 3600)) : t('seeds.locked', crop.level)),
        crop.known && h('button', { class: 'price', id: 'seed-' + crop.id, 'aria-label': t('seeds.buy', t('crop.' + crop.id), crop.price), onclick: () => this.app.command('buySeeds', { crop: crop.id, quantity: 1 }) }, icon('seed'), String(crop.price)))))];
  }

  plot(plot) {
    const life = this.life, tend = (action, label = t('tend.' + action), art = null, main = false) => h('button', { class: 'chip' + (main ? ' main' : ''), id: `tend-${plot.index}-${action}`, onclick: () => this.app.command('tend', { plot: plot.index, action }) }, art && pic(art, 26), label);
    const seeds = life.crops.filter(crop => crop.known && crop.stock > 0), ready = plot.stage === 'ripe';
    const state = plot.crop ? (ready ? t('plot.ripe') : plot.secondsLeft != null ? t('plot.left', t('plot.' + plot.stage), duration(plot.secondsLeft)) : t('plot.' + plot.stage)) : t('plot.' + plot.stage);
    return h('div', { class: 'plot' + (ready ? ' ready' : ''), id: 'plot-' + plot.index },
      h('div', { class: 'bed ' + plot.stage + (plot.moisture > 0 ? ' wet' : '') }, plot.crop && h('span', { style: `transform:scale(${ready ? 1 : .42 + plot.progress * .5})` }, pic('food_' + plot.food, 62))),
      h('div', { class: 'grow' }, h('b', {}, plot.crop ? t('crop.' + plot.crop) : t('plot.title', plot.index + 1)), h('small', {}, state),
        plot.crop && !ready && bar(plot.progress), plot.crop && !ready && h('div', { class: 'water' }, pic('tool_can', 20), bar(plot.moisture, 'blue')),
        plot.crop && h('div', { class: 'marks' }, !ready && plot.moisture <= 0 && h('i', { class: 'bad' }, t('plot.dry')), plot.weeds && h('i', { class: 'bad' }, t('plot.weeds')), plot.fed && h('i', {}, t('plot.fed'))),
        h('div', { class: 'chips' }, ready ? tend('harvest', undefined, 'tool_basket', true) : plot.stage === 'bare' ? tend('till', undefined, 'tool_hoe', true) : !plot.crop
          ? h('button', { class: 'chip main', id: 'sow-' + plot.index, 'aria-expanded': String(this.choosing === plot.index), onclick: () => { this.choosing = this.choosing === plot.index ? null : plot.index; this.app.refresh(); } }, pic('seed_bag', 26), t('tend.sow'))
          : [plot.moisture < .9 && tend('water', undefined, 'tool_can', plot.moisture <= 0), plot.weeds && tend('weed', undefined, 'bit_weed', true), !plot.fed && life.compost > 0 && tend('compost', t('tend.compost', life.compost), 'mat_compost')])),
      this.choosing === plot.index && plot.stage === 'tilled' && h('div', { class: 'seeds' }, seeds.length ? seeds.map(crop => h('button', { class: 'seed', id: `sow-${plot.index}-${crop.id}`, 'aria-label': t('tend.sow') + ': ' + t('crop.' + crop.id), onclick: () => { this.choosing = null; this.app.command('sowPlot', { plot: plot.index, crop: crop.id }); } },
        pic('food_' + crop.food, 40), h('small', {}, '×' + crop.stock))) : h('small', {}, t('seeds.none'))));
  }

  works() {
    const life = this.life, done = life.projects.filter(p => p.phase === 3).length, order = [...life.projects].sort((a, b) => (b.current - a.current) || ((a.phase === 3) - (b.phase === 3)) || a.level - b.level);
    const known = order.filter(p => p.known), later = order.filter(p => !p.known);
    return [h('p', { class: 'note' }, t('works.detail') + ' ' + t('works.count', done, life.projects.length) + '.'),
      h('div', { class: 'stock' }, MATERIALS.map(id => h('div', { 'aria-label': `${t('material.' + id)}: ${life.materials[id] ?? 0}` }, pic('mat_' + id, 46), h('b', {}, String(life.materials[id] ?? 0)), h('small', {}, t('material.' + id))))),
      h('p', { class: 'note' }, t('materials.how', life.materialMax)),
      ...[...known, ...later.slice(0, 2)].map(p => h('div', { class: 'work' + (p.current ? ' now' : '') + (p.known ? '' : ' shut') + (p.phase === 3 ? ' done' : ''), id: 'work-' + p.id }, pic('project_' + p.id, 76, 'home'),
        h('div', { class: 'grow' }, h('b', {}, t('project.' + p.id)), h('small', {}, !p.known ? t('works.locked', p.level) : p.phase === 3 ? t('works.done') : t('works.progress', p.done, p.sessions)),
          p.known && p.phase < 3 && p.done > 0 && bar(p.done / p.sessions),
          p.known && p.done === 0 && h('div', { class: 'costs' }, MATERIALS.filter(id => p.materials[id]).map(id => h('span', { class: (life.materials[id] ?? 0) >= p.materials[id] ? 'have' : '', 'aria-label': `${t('material.' + id)}: ${life.materials[id] ?? 0}/${p.materials[id]}` }, pic('mat_' + id, 24), `${Math.min(life.materials[id] ?? 0, p.materials[id])}/${p.materials[id]}`)))),
        p.known && p.phase < 3 && (p.current ? h('span', { class: 'badge' }, t('works.next')) : h('button', { class: 'price', id: 'want-' + p.id, onclick: () => this.app.command('wantProject', { id: p.id }) }, t('works.ask'))))), this.rest(later)];
  }

  /** Lo que aún no sabe hacer: se enseñan los dos siguientes y del resto solo cuántos son. */
  rest(later) { return later.length > 2 ? h('p', { class: 'note center' }, t('later.more', later.length - 2)) : null; }

  kitchen() {
    const life = this.life, owned = Object.fromEntries(this.app.state().foods.map(f => [f.id, f.owned ?? 0])), food = Object.fromEntries(life.crops.map(c => [c.id, c.food]));
    const known = life.recipes.filter(r => r.known), later = life.recipes.filter(r => !r.known);
    return [h('p', { class: 'note' }, t('kitchen.count', life.recipes.filter(r => r.times > 0).length, life.recipes.length) + '. ' + t('kitchen.detail')),
      ...[...known, ...later.slice(0, 2)].map(r => h('div', { class: 'work' + (r.known ? '' : ' shut') + (r.times ? ' done' : ''), id: 'recipe-' + r.food }, pic('food_' + r.food, 72, 'meal'),
        h('div', { class: 'grow' }, h('b', {}, t('food.' + r.food)), h('small', {}, !r.known ? t('kitchen.locked', r.level) : r.times === 1 ? t('kitchen.once') : r.times ? t('kitchen.times', r.times) : t('kitchen.never')),
          r.known && h('div', { class: 'costs' }, Object.entries(r.uses).sort().map(([crop, n]) => h('span', { class: (owned[food[crop]] ?? 0) >= n ? 'have' : '', 'aria-label': `${t('crop.' + crop)}: ${owned[food[crop]] ?? 0}/${n}` }, pic('food_' + food[crop], 24), `${Math.min(owned[food[crop]] ?? 0, n)}/${n}`)))))), this.rest(later)];
  }

  art() {
    const list = [...this.life.artworks].reverse(), skin = this.app.skin();
    if (!list.length) return [h('p', { class: 'note' }, t('art.empty'))];
    const total = list[0].number;
    return [h('p', { class: 'note' }, (total === 1 ? t('art.count.one') : t('art.count', total)) + '. ' + t('art.detail')), h('div', { class: 'canvases' }, list.map(item => {
      const canvas = h('canvas', { width: 220, height: 220, role: 'img', 'aria-label': t('subject.' + item.subject) }); paintArt(canvas, item, { size: 220, skin });
      return h('figure', {}, canvas, h('figcaption', {}, t('subject.' + item.subject), h('small', {}, this.app.date(item.at))));
    }))];
  }

  crafts() {
    const life = this.life;
    return [h('p', { class: 'note' }, t('crafts.detail')), ...[...life.crafts].sort((a, b) => b.level - a.level || b.into / (b.needed || 1) - a.into / (a.needed || 1)).map(c => h('div', { class: 'row craft', id: 'craft-' + c.id }, pic(CRAFT_ART[c.id], 48),
      h('span', { class: 'grow' }, t('craft.' + c.id), h('small', {}, t(`craft.${c.id}.how`)), c.needed > 0 && bar(c.into / c.needed)), h('span', { class: 'value', 'aria-label': t('hud.level', c.level) }, h('b', { class: 'level' }, String(c.level))))),
      life.likes.length ? h('h3', {}, t('life.likes')) : null, h('div', { class: 'likes' }, life.likes.map(id => h('span', {}, pic(DOING_ART[id], 40, 'play'), t('doing.' + id, t('crops.any')))))];
  }

  // ---------- En la pantalla de juego ----------

  /** Lo que está haciendo ahora, bajo los medidores. */
  chip(open) {
    const doing = this.life?.doing; if (!doing) return null;
    return h('button', { class: 'doing', id: 'open-doing', onclick: open }, pic(DOING_ART[doing.id], 30, 'play'), h('span', {}, doingText(doing), h('i', {}, h('u', {}))));
  }
  chipKey() { const doing = this.life?.doing; return doing ? doing.id + doing.what : ''; }
  chipBar(node) { const { doing, secondsLeft } = this.life ?? {}, line = node.querySelector('.doing u'); if (line && doing) line.style.width = Math.round((1 - (secondsLeft ?? 0) / Math.max(1, (doing.endsAt - doing.startedAt) / 1000)) * 100) + '%'; }
}
