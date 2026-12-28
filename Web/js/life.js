// «Su vida»: huerto, obras, cocina, cuadros y oficios. Todo sale del informe del motor (`state.life`); aquí se dibuja y se mandan órdenes.
import { t, h, has, icon, drawing, duration, pic } from './ui.js';
import { paintArt } from './atelier.js';

export const CRAFT_ART = { garden: 'ui_garden', build: 'tool_hammer', cook: 'tool_spoon', art: 'set_easel', music: 'tool_lute', letters: 'tool_quill', nature: 'tool_net', home: 'tool_broom' };
export const DOING_ART = { water: 'ui_pour', till: 'ui_till', sow: 'ui_sow', weed: 'ui_weed', harvest: 'ui_harvest', compost: 'mat_compost', gather: 'tool_basket', build: 'tool_hammer', cook: 'tool_spoon', paint: 'tool_brush', sweep: 'tool_broom', read: 'tool_book', music: 'tool_lute',
  fish: 'tool_rod', knit: 'tool_needles', write: 'tool_quill', blocks: 'set_blocks', bubbles: 'tool_wand', butterflies: 'tool_net', tea: 'tool_cup', stars: 'tool_spyglass', flowers: 'tool_flowers', dust: 'tool_duster', birds: 'tool_pouch', juggle: 'bit_ball', puddles: 'sky_rain', snowman: 'set_snowman', flakes: 'sky_snow', kite: 'tool_kite', leafpile: 'set_leaves', picnic: 'set_picnic', rainbow: 'sky_rainbow', gym: 'skill_athletics' };
const MATERIALS = ['wood', 'stone', 'fibre', 'clay'];
/** Orden en el resumen de una ausencia: primero lo que deja algo hecho. */
const FIRST = ['build', 'harvest', 'cook', 'paint', 'gather', 'sow', 'water', 'weed', 'till', 'compost'];

/** Dibujo del tiempo: de noche, sin nubes, no hay sol que enseñar. */
export const skyArt = (kind, night) => night && kind === 'sunny' ? 'night' : kind;

// ---------- Fotos ----------

export const foodPic = (food, size, spare) => pic('food_' + food.id, size, spare);

// ---------- Nombres ----------

/** Qué alimento da cada cultivo. */
let foodOf = {};
export const cropFood = crop => foodOf[crop];
export function learnCrops(crops) { foodOf = Object.fromEntries((crops ?? []).map(crop => [crop.id, crop.food])); }

/** Material o sobre, por su nombre. */
export const goodName = what => what === 'seed' ? t('packets.any') : what.startsWith('seed.') ? t('packet.of', t('crop.' + what.slice(5)).toLowerCase()) : t('material.' + what).toLowerCase();
const named = (id, what) => id === 'gather' ? goodName(what) : id === 'build' ? t('project.' + what) : id === 'cook' ? t('food.' + what) : id === 'paint' ? t('subject.' + what).toLowerCase() : t('crops.' + (what && has('crops.' + what) ? what : 'any'));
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
    const text = t('did.' + g.id, g.id === 'harvest' ? t('crops.' + g.what) : g.id === 'gather' ? goodName(g.what) : named(g.id, g.what), g.amount);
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
    case 'seedsFound': return t('seeds.found', t('crop.' + event.crop), event.quantity);
    case 'askedFor': return event.what ? t('ask.done', goodName(event.what)) : t('ask.free');
    case 'cooked': return t('kitchen.cooked', t('food.' + event.food));
    case 'painted': return t('art.painted', t('subject.' + event.subject).toLowerCase());
    case 'projectDone': return t('works.finished', t('project.' + event.id));
    case 'projectWanted': return t('works.wanted', t('project.' + event.id));
    case 'homeGrown': return t('house.grown', event.level);
    case 'roomStar': return t('house.star', t('room.' + event.room), event.stars);
    case 'craftLevel': return t('craft.up', t('craft.' + event.craft).toLowerCase(), event.level);
    default: return null;
  }
}

export const LIFE_JOURNAL = {
  firstHarvest: p => [t('journal.firstHarvest', t('crop.' + p.crop)), 'food_' + foodOf[p.crop]], project: p => [t('journal.project', t('project.' + p.project)), 'project_' + p.project],
  firstDish: p => [t('journal.firstDish', t('food.' + p.food)), 'food_' + p.food], craft: p => [t('journal.craft', t('craft.' + p.craft).toLowerCase(), p.level), CRAFT_ART[p.craft]],
  find: p => [t('journal.find', t('find.' + p.find)), 'find_' + p.find], findGroup: p => [t('finds.group', t('finds.' + p.group)), 'find_tiny_crown'],
  homeLevel: p => [t('house.grown', p.level), 'mat_wood'],
  outing: p => [t('journal.outing', t('place.' + p.place)), 'ui_map'], storyStart: p => [t('journal.storyStart', t('story.' + p.story)), 'ui_map'], storyEnd: p => [t('journal.storyEnd', t('story.' + p.story)), 'ui_gift'],
  friend: p => [t('journal.friend', p.name), 'ui_social'], heart: p => [t('journal.heart', p.name, p.heart), 'ui_care'], chapter: p => [t('journal.chapter', p.name, p.chapter), 'ui_letter'],
};

// ---------- La hoja ----------

const bar = (part, kind = '') => h('div', { class: 'meter ' + kind }, h('i', { style: `width:${Math.round(Math.min(1, Math.max(0, part)) * 100)}%` }));
/** Señal que flota sobre un bancal cuando pide algo. */
export const NEED_ART = { harvest: 'ui_harvest', till: 'ui_till', weed: 'ui_weed', water: 'ui_pour', sow: 'ui_sow' };

export class LifeSheet {
  /** `app`: { state(), command(name, args), tend(event, plot, action, extra), photo(plot, canvas), tabs(items, current, choose), refresh() } */
  constructor(app) { this.app = app; this.tab = 'garden'; this.choosing = null; }
  get life() { return this.app.state().life; }
  /** Con `plot`, solo ese bancal: tocar la tierra abre lo que se puede hacer con ella y nada más. */
  open(tab, plot = null) { this.tab = tab; this.only = plot; this.choosing = plot; }

  page() {
    const life = this.life, body = { garden: () => this.garden(), works: () => this.works(), kitchen: () => this.kitchen(), art: () => this.art() }[this.tab], one = this.tab === 'garden' && this.only != null;
    const near = value => Math.round(value * 40), left = value => value == null ? null : duration(value);
    const key = { garden: () => [life.plots.map(p => [p.crop, p.stage, near(p.progress), near(p.moisture), p.weeds, p.fed, p.stars, p.chore, left(p.secondsLeft)]), life.crops, this.skyKey(), life.materials, life.asked, life.compost, this.choosing, this.only, this.app.state().save.wallet.seeds],
      works: () => [life.projects, life.materials, life.asked], kitchen: () => [life.recipes, this.app.state().foods.map(f => f.owned)], art: () => life.artworks.map(a => a.number) }[this.tab]();
    return { title: one ? t('plot.title', this.only + 1) : t('life.tab.' + this.tab), back: () => this.app.back(this.tab === 'art' ? 'album' : 'home'), key: this.tab + JSON.stringify([key, life.doing?.id, life.doing?.what, this.tab === 'art' || one ? 0 : left(life.secondsLeft)]), body };
  }

  now() {
    const { doing, secondsLeft } = this.life;
    return h('div', { class: 'now' }, pic(doing ? DOING_ART[doing.id] : 'tool_cup', 52, 'leaf'), h('div', {}, h('small', {}, t('life.now')), h('b', {}, doing ? doingText(doing) : t('life.idle')), doing && h('small', {}, t('life.left', duration(secondsLeft ?? 0)))));
  }

  garden() {
    const life = this.life, wallet = this.app.state().save.wallet.seeds;
    if (this.only != null) return [this.plot(life.plots[this.only]), h('button', { class: 'more-row', id: 'all-plots', onclick: () => { this.only = this.choosing = null; this.app.refresh(); } }, t('garden.all'))];
    return [this.weather(), ...life.plots.map(plot => this.plot(plot)), h('p', { class: 'note' }, t('garden.how')), ...this.errands(),
      h('div', { class: 'line' }, h('h3', { id: 'packets' }, t('seeds.title')), h('span', { class: 'purse', 'aria-label': t('hud.seeds', wallet) }, drawing('goldSeed', 24), String(wallet))),
      h('div', { class: 'shelf' }, ...[...life.crops].sort((a, b) => (b.season && b.open ? 1 : 0) - (a.season && a.open ? 1 : 0)).map(crop => h('div', { class: 'good' + (crop.known && crop.open ? '' : ' shut') }, crop.brisk && h('i', { class: 'season-tag' }, pic('season_' + this.sky.season, 22)), pic('packet_' + crop.id, 70, 'leaf'), h('b', {}, t('crop.' + crop.id)),
        h('small', {}, !crop.open ? t('seeds.season', t('season.in.' + crop.season)) : crop.known ? t('seeds.stock', crop.stock, duration(crop.hours * 3600)) : t('seeds.locked', crop.level)),
        crop.known && crop.open && h('button', { class: 'price' + (crop.price > wallet ? ' poor' : ''), id: 'seed-' + crop.id, 'aria-label': t('seeds.buy', t('crop.' + crop.id), crop.price), onclick: () => this.app.command('buySeeds', { crop: crop.id, quantity: 1 }) }, drawing('goldSeed', 20), String(crop.price)))))];
  }

  get sky() { return this.app.state().sky; }
  skyKey() { const sky = this.sky; return sky && [sky.kind, sky.season, sky.daysLeft, this.app.state().phase === 'night', sky.next.map(n => [n.kind, Math.round(n.hours)])]; }
  /** El tiempo que hace, lo que le hace al huerto y lo que viene. */
  weather() {
    const { sky } = this; if (!sky) return null;
    const night = this.app.state().phase === 'night', look = skyArt(sky.kind, night);
    return h('section', { class: 'weather ' + sky.season, id: 'weather' }, pic('sky_' + look, 64), h('div', { class: 'grow' }, h('b', {}, t('sky.' + look)), h('small', {}, t('sky.how.' + look))),
      h('div', { class: 'season' }, pic('season_' + sky.season, 34), h('b', {}, t('season.' + sky.season)), h('small', {}, sky.daysLeft <= 1 ? t('season.left.one') : t('season.left', sky.daysLeft))),
      sky.next.length > 0 && h('ol', { class: 'ahead', 'aria-label': t('sky.next') }, sky.next.map(one => h('li', { 'aria-label': t('sky.' + one.kind) }, pic('sky_' + one.kind, 32), h('small', {}, Math.max(1, Math.round(one.hours)) + ' h')))));
  }

  /** Lo que hay guardado y lo que se le ha encargado buscar: tocar una casilla es pedírsela. */
  errands() {
    const life = this.life, ask = (id, art, count) => { const on = life.asked === id, name = id === 'seed' ? t('ask.seed') : t('material.' + id); return h('button', { id: 'ask-' + id, 'aria-pressed': String(on), 'aria-label': `${name}: ${count}`, onclick: () => this.app.command('askFor', on ? {} : { what: id }) }, pic(art, 44), h('b', {}, String(count)), h('small', {}, name)); };
    return [h('h3', {}, t('ask.title')), h('div', { class: 'stock ask' }, ...MATERIALS.map(id => ask(id, 'mat_' + id, life.materials[id] ?? 0)), ask('seed', 'ui_seeds', life.crops.reduce((sum, crop) => sum + crop.stock, 0))), h('p', { class: 'note' }, t('ask.how') + ' ' + t('materials.how', life.materialMax))];
  }

  plot(plot) {
    const life = this.life, i = plot.index, tend = (action, main = false) => h('button', { class: 'chip' + (main ? ' main' : ''), id: `tend-${i}-${action}`, onclick: event => this.app.tend(event, i, action) }, pic(action === 'compost' ? 'mat_compost' : action === 'seed' ? 'ui_seeds' : NEED_ART[action], 32), t('tend.' + action));
    const packets = life.crops.filter(crop => crop.stock > 0 && crop.open), kind = life.crops.find(crop => crop.id === plot.crop), rain = this.sky?.kind === 'rain', ready = plot.stage === 'ripe', range = plot.yieldMin === plot.yieldMax ? plot.yieldMin : `${plot.yieldMin}-${plot.yieldMax}`;
    const state = plot.crop && !ready && plot.secondsLeft != null ? t('plot.left', t('plot.' + plot.stage), duration(plot.secondsLeft)) : t('plot.' + plot.stage);
    const costs = Object.entries(life.tillCost).sort(), short = costs.find(([id, n]) => (life.materials[id] ?? 0) < n)?.[0], view = h('canvas', { class: 'bed', width: 240, height: 200, 'aria-hidden': 'true' });
    this.app.photo(i, view);
    return h('div', { class: 'plot' + (ready ? ' ready' : ''), id: 'plot-' + i }, view,
      h('div', { class: 'grow' }, h('b', {}, plot.crop ? t('crop.' + plot.crop) : t('plot.title', i + 1)), h('small', {}, state),
        plot.crop && !ready && bar(plot.progress), plot.crop && !ready && h('div', { class: 'water' }, pic('ui_pour', 24), bar(plot.moisture, 'blue')),
        plot.crop && h('div', { class: 'care' }, h('span', { class: 'stars', role: 'img', 'aria-label': t('plot.care', plot.stars) }, [1, 2, 3].map(n => h('i', { class: n <= plot.stars ? 'on' : '' }))), h('span', {}, t('plot.yield', range))),
        plot.crop && h('div', { class: 'marks' }, !ready && rain && h('i', { class: 'rain' }, t('plot.rain')), !ready && !rain && plot.moisture <= 0 && h('i', { class: 'bad' }, t('plot.dry')), !ready && kind?.brisk && h('i', { class: 'good' }, t('plot.brisk')), plot.weeds && h('i', { class: 'bad' }, t('plot.weeds')), plot.fed && h('i', {}, t('plot.fed'))),
        plot.stage === 'bare' && h('div', { class: 'costs' }, h('small', {}, t('plot.cost')), ...costs.map(([id, n]) => h('span', { class: (life.materials[id] ?? 0) >= n ? 'have' : '', 'aria-label': `${t('material.' + id)}: ${life.materials[id] ?? 0}/${n}` }, pic('mat_' + id, 26), `${life.materials[id] ?? 0}/${n}`)))),
      h('div', { class: 'chips' }, ready ? [tend('harvest', true), tend('seed')] : plot.stage === 'bare' ? (short ? this.want(short) : tend('till', true)) : !plot.crop
        ? (packets.length ? h('button', { class: 'chip main', id: 'sow-' + i, 'aria-expanded': String(this.choosing === i), onclick: () => { this.choosing = this.choosing === i ? null : i; this.app.refresh(); } }, pic('ui_sow', 32), t('tend.sow')) : [h('p', { class: 'note' }, t('seeds.none')), h('button', { class: 'chip main', id: 'shop-' + i, onclick: () => { this.only = this.choosing = null; this.app.refresh(); document.getElementById('packets')?.scrollIntoView({ block: 'start' }); } }, drawing('goldSeed', 28), t('seeds.shop')), this.want('seed')])
        : [plot.moisture < .9 && tend('water', plot.moisture <= 0), plot.weeds && tend('weed', true), !plot.fed && life.compost > 0 && tend('compost')]),
      this.choosing === i && plot.stage === 'tilled' && packets.length > 0 && h('div', { class: 'seeds' }, packets.map(crop => h('button', { class: 'seed', id: `sow-${i}-${crop.id}`, 'aria-label': t('tend.sow') + ': ' + t('crop.' + crop.id), onclick: event => { this.choosing = null; this.app.tend(event, i, 'sow', { crop: crop.id }); } },
        pic('packet_' + crop.id, 58), h('small', {}, t('crop.' + crop.id)), h('small', {}, duration(crop.hours * 3600)), h('i', {}, '×' + crop.stock)))));
  }
  want(id) { const on = this.life.asked === id, name = goodName(id); return on ? h('span', { class: 'badge' }, t('ask.asked', name)) : h('button', { class: 'chip', id: 'want-' + id, onclick: () => this.app.command('askFor', { what: id }) }, pic(id === 'seed' ? 'ui_seeds' : 'mat_' + id, 28), t('ask.one', name)); }

  works() {
    const life = this.life, done = life.projects.filter(p => p.phase === 3).length, order = [...life.projects].sort((a, b) => (b.current - a.current) || ((a.phase === 3) - (b.phase === 3)) || a.level - b.level);
    const known = order.filter(p => p.known), later = order.filter(p => !p.known);
    return [h('p', { class: 'note' }, t('works.detail') + ' ' + t('works.count', done, life.projects.length) + '.'),
      ...this.errands(),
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

  // ---------- En la pantalla de juego ----------

  /** Lo que está haciendo ahora, bajo los medidores. */
  chip(open) {
    const doing = this.life?.doing; if (!doing) return null;
    return h('button', { class: 'doing', id: 'open-doing', onclick: open }, pic(DOING_ART[doing.id], 30, 'play'), h('span', {}, doingText(doing), h('i', {}, h('u', {}))));
  }
  chipKey() { const doing = this.life?.doing; return doing ? doing.id + doing.what : ''; }
  chipBar(node) { const { doing, secondsLeft } = this.life ?? {}, line = node.querySelector('.doing u'); if (line && doing) line.style.width = Math.round((1 - (secondsLeft ?? 0) / Math.max(1, (doing.endsAt - doing.startedAt) / 1000)) * 100) + '%'; }
}
