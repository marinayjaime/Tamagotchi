// Salir de casa: la hoja de «Salir» (sitios e historias), lo que rodea a la escena de `outdoors.js` y el puesto del mercado.
// A dónde se puede ir, qué toca hoy y qué se gana lo dice el motor (`state.outings`); aquí se enseña y se toca.
import { Outdoors } from './outdoors.js';
import { t, h, icon, drawing, pic, duration } from './ui.js';
import { fetchModel } from './models.js';

const ACT_ART = { look: 'ui_magnifier', pick: 'tool_basket', dig: 'tool_shovel', shake: 'ui_leaf', give: 'ui_gift', build: 'tool_hammer', light: 'ui_lamp', feed: 'ui_snack', follow: 'ui_steps', clean: 'ui_clean', sweep: 'ui_clean', plant: 'ui_sow', play: 'tool_lute', paint: 'tool_brush', ride: 'ui_play' };
/** Dónde se consigue lo que se pide. */
const FROM = { crop: 'garden', dish: 'kitchen', wood: 'works', stone: 'works', fibre: 'works', clay: 'works' };
const BRING = { crop: 'ui_harvest', dish: 'ui_meal' };
export const PLACE_BIOME = { forest: 'mistwood', beach: 'pearlcove', market: 'dewmeadow' };

export class Outing {
  /** `app`: lo que sabe hacer la pantalla principal. */
  constructor(root, app) { this.root = root; this.app = app; this.set = null; this.at = null; this.marks = new Map(); this.wire(); }
  get info() { return this.app.state()?.outings ?? null; }
  get now() { return this.info?.now ?? null; }
  /** Está fuera, o de camino. */
  get on() { return !!this.now; }
  place(id) { return this.info?.places.find(item => item.id === id); }
  stories(place) { return this.info?.stories.filter(item => item.place === place) ?? []; }
  /** La historia que toca en un sitio: la que está en marcha o la primera por empezar. */
  current(place) { const list = this.stories(place); return list.find(item => item.state !== 'done' && item.state !== 'locked') ?? list.find(item => item.state !== 'done') ?? null; }
  pending(story) { return story?.state === 'open' ? story.tasks.find(item => !item.done) : null; }

  // ---------- Entrar y volver ----------
  /** Primero se trae el sitio y luego se sale: sin conexión no se gasta el paseo del día. */
  async leave(id) {
    if (this.leaving) return; this.leaving = id; this.app.refresh();
    let here = true; try { await fetchModel(this.app.stage.art.prop('out_' + id)); } catch { here = false; }
    this.leaving = null; if (!here) this.app.toast(t('outing.nonet')); else if (this.app.command('goOut', { place: id }).ok) return this.app.closeSheet();
    this.app.refresh();
  }
  /** Se llama en cada repintado: abre o cierra la escena según diga el motor. */
  sync() {
    const { now, set } = this, id = now?.place ?? null;
    if (id !== this.at) {
      this.at = id; set?.close(); this.set = null; this.marks.clear(); this.done = null;
      if (id) {
        const next = this.set = new Outdoors(this.app.stage, id); next.onCue = name => this.app.sound.play(name); next.tell(this.info.stories); this.app.stage.play = next; this.root.dataset.key = ''; this.root.classList.add('loading');
        next.load().then(() => { if (this.set === next) { this.root.classList.remove('loading'); this.paint(); } }).catch(error => { console.error(error); if (this.set === next) this.app.command('endOuting', {}, { silent: true }); });
      }
      document.body.classList.toggle('outing', !!id); this.root.hidden = !id; if (!id) { this.root.replaceChildren(); this.root.dataset.key = ''; }
    }
    if (!id) return false;
    this.set.tell(this.info.stories); this.paint(); return true;
  }
  /** Cuántas cosas quedan y cuánto tiempo. */
  left() { return Math.max(0, (this.now.until - this.app.time()) / 1000); }
  paint() {
    const { now } = this; if (!now) return; const story = this.current(now.place), minutes = duration(Math.ceil(this.left() / 60) * 60), busy = !!this.set?.busy;
    this.app.children(this.root, JSON.stringify([now.place, now.steps, minutes, story, busy, document.documentElement.lang]), () => [
      this.field(), this.layer(),
      h('header', { class: 'outing-top' }, pic('ui_map', 40), h('div', { class: 'grow' }, h('b', {}, t('place.' + now.place)), h('small', {}, t('village.left.away', minutes))),
        h('span', { class: 'steps', role: 'img', 'aria-label': t('outing.steps', now.steps) }, pic('ui_steps', 28), h('b', {}, String(now.steps))),
        h('button', { class: 'price claim', id: 'outing-home', disabled: busy, onclick: () => this.app.command('endOuting') }, t('village.home'))),
      story && this.card(story),
    ]);
    this.marksUp();
  }
  field() { return this.canvas ??= h('div', { class: 'outing-field', id: 'outing-field' }); }
  layer() { return this.over ??= h('div', { class: 'outing-marks' }); }
  /** Lo de hoy en la historia de este sitio. */
  card(story) {
    const task = this.pending(story), key = `story.${story.id}`, done = story.state === 'done';
    return h('section', { class: 'outing-card ' + story.state, 'aria-label': t(key) },
      h('div', { class: 'line' }, h('small', {}, t(key)), this.chapters(story)),
      h('b', {}, story.state === 'open' ? t(`${key}.${story.chapter + 1}`) : done ? t('story.done') : this.wait(story)),
      story.state === 'open' && h('div', { class: 'line tasks' }, h('span', { class: 'todo', role: 'img', 'aria-label': t('outing.tasks', story.tasks.filter(item => item.done).length, story.tasks.length) }, story.tasks.map(item => h('i', { class: item.done ? 'done' : item === task ? 'cur' : '' }, item.done ? '✓' : pic(ACT_ART[item.act], 24)))), task && this.bring(task)));
  }
  wait(story) { return story.state === 'locked' ? this.lock(story) : t('story.' + story.state); }
  lock(story) { const before = this.stories(story.place), i = before.indexOf(story); return i > 0 && before[i - 1].state !== 'done' ? t('story.after', t('story.' + before[i - 1].id)) : t('outing.level', story.level); }
  chapters(story) { return h('span', { class: 'chapters', role: 'img', 'aria-label': t('story.chapter', Math.min(story.chapter + 1, story.total), story.total) }, Array.from({ length: story.total }, (_, i) => h('i', { class: i < story.chapter ? 'done' : i === story.chapter && story.state !== 'locked' ? 'cur' : '' }))); }
  /** Lo que pide el siguiente paso, con lo que hay en casa. */
  bring(task) {
    const goods = Object.entries(task.bring ?? {}); if (!goods.length && !task.song) return null;
    return h('span', { class: 'bring' }, goods.map(([id, n]) => { const have = task.have?.[id] ?? 0; return h('em', { class: have >= n ? 'have' : 'lack', role: 'img', 'aria-label': `${this.good(id)} ${have}/${n}` }, pic(BRING[id] ?? 'mat_' + id, 28), `${Math.min(have, 99)}/${n}`); }), task.song && h('em', { class: task.ready ? 'have' : 'lack', role: 'img', 'aria-label': t('outing.song') }, pic('tool_lute', 28), task.ready ? '✓' : '✕'));
  }
  good(id) { return BRING[id] ? t('outing.' + id) : t('material.' + id); }

  // ---------- Señales sobre los sitios ----------
  marksUp() {
    const { now } = this, want = new Map(), story = this.current(now.place), task = this.pending(story);
    if (task) want.set(task.at, { act: task.act, story, task });
    if (now.steps > 0) for (const spot of now.spots) if (!spot.done && !want.has(spot.id)) want.set(spot.id, { act: spot.act });
    if (now.stall) want.set('shop', { shop: true });
    for (const [id, node] of this.marks) if (!want.has(id)) { node.remove(); this.marks.delete(id); }
    for (const [id, item] of want) {
      const key = [item.act, !!item.story, item.task?.ready, document.documentElement.lang].join(); let node = this.marks.get(id); if (!node) { this.marks.set(id, node = h('button', { id: 'spot-' + id })); this.layer().append(node); }
      if (node.dataset.key !== key) { node.dataset.key = key; node.className = 'mark spot' + (item.story ? ' saga' + (item.task.ready ? '' : ' lack') : item.shop ? ' shop' : ''); node.replaceChildren(pic(item.shop ? 'ui_bag' : ACT_ART[item.act], 40)); node.setAttribute('aria-label', item.shop ? t('stall.title') : t('spot.' + id) + ': ' + t('act.' + item.act)); }
      node.onclick = () => this.tap(id, item);
    }
  }
  tap(id, item) {
    const { set, app } = this; if (!set?.ready || set.busy) return; app.sound.play('tap');
    if (item.shop) return set.go('shop', 'look', null, () => { if (this.set === set) app.sheet('stall'); }), this.paint();
    if (item.story) {
      if (!item.task.ready) return app.toast(this.need(item.task));
      set.go(id, item.act, () => app.command('outingTask', { story: item.story.id }), () => this.told());
    } else set.go(id, item.act, () => app.command('outingSpot', { id }), () => this.paint());
    app.haptic(); this.paint();
  }
  need(task) { const [id, n] = Object.entries(task.bring ?? {}).find(([id, n]) => (task.have?.[id] ?? 0) < n) ?? []; return id ? t('outing.lack', this.good(id), `${task.have?.[id] ?? 0}/${n}`) : t('outing.lack.song'); }
  /** Al cerrar un capítulo se dice qué queda para otro día. */
  told() {
    const { done } = this; this.done = null; this.app.render(); if (!done || !this.now || done.last) return;
    this.app.reveal(t('story.chapter', done.chapter, done.total), t('story.chapter.done'), pic('ui_map', 96), t('story.tomorrow'));
  }
  /** Lo que ocurre fuera, contado encima de la escena. */
  event(event) {
    const { set } = this; if (!set?.ready) return;
    if (event.t === 'outingGot') this.float(event.spot, event.gift);
    if (event.t === 'storyStep') { const story = this.info.stories.find(item => item.id === event.story), spot = set.sites[set.task?.site]; if (event.closed) this.done = { last: event.last, total: story.total, chapter: event.last ? story.total : story.chapter }; if (spot) set.confetti({ x: spot.at[0], y: spot.at[1] + .2, z: spot.at[2] }, event.closed ? 34 : 12); }
  }
  float(site, gift) { const at = this.set.above(site), node = h('div', { class: 'loot', style: `left:${at.x}px;top:${at.y}px` }, this.app.goods(gift, 54), h('b', {}, '+' + gift.amount)); this.layer().append(node); setTimeout(() => node.remove(), 1900); }
  /** Las señales siguen a su sitio en cada fotograma. */
  step() {
    const { set } = this; if (!set?.ready || !this.now) return; const { innerWidth: w, innerHeight: tall } = window, card = this.root.querySelector('.outing-card')?.getBoundingClientRect(), top = (this.root.querySelector('.outing-top')?.getBoundingClientRect().bottom ?? 70) + 6, wide = w > tall && tall < 560;
    if (set.busy !== this.was) { this.was = set.busy; this.root.classList.toggle('busy', set.busy); this.paint(); }
    // Dos señales nunca se tapan: la que llega después se aparta lo justo.
    const put = [], order = [...this.marks].sort(([, a], [, b]) => b.classList.contains('saga') - a.classList.contains('saga'));
    for (const [id, node] of order) {
      const p = set.above(id), tale = node.classList.contains('saga') || node.classList.contains('shop'), low = (wide ? tall : card?.top ?? tall) - 60, out = p.x < -46 || p.x > w + 46; node.hidden = set.busy || out && !tale; if (node.hidden) continue;
      // La de la historia nunca se pierde: si queda fuera, espera en el borde.
      let x = Math.max(8, Math.min(w - 62, p.x - 27)), y = Math.max(top, Math.min(low, p.y - 62)); for (let turn = 0, q; turn < 6 && (q = put.find(one => Math.abs(one.x - x) < 56 && Math.abs(one.y - y) < 56)); turn += 1) { const side = x < q.x || q.x > w - 124 ? -1 : 1; if (q.x + side * 58 >= 8 && q.x + side * 58 <= w - 62) x = q.x + side * 58; else y = q.y + 58 <= low ? q.y + 58 : Math.max(top, q.y - 58); } put.push({ x, y }); node.classList.toggle('edge', out); node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }
  wire() {
    const field = this.field(), points = new Map(); let pinch = 0;
    field.addEventListener('pointerdown', event => { field.setPointerCapture?.(event.pointerId); points.set(event.pointerId, [event.clientX, event.clientY]); if (points.size === 2) { const [a, b] = [...points.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    field.addEventListener('pointermove', event => {
      const last = points.get(event.pointerId); if (!last || !this.set?.ready) return; points.set(event.pointerId, [event.clientX, event.clientY]);
      if (points.size === 2) { const [a, b] = [...points.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0 && now > 0) this.set.zoom(pinch / now); pinch = now; } else this.set.drag(event.clientX - last[0], event.clientY - last[1]);
    });
    const up = event => { points.delete(event.pointerId); pinch = 0; }; for (const name of ['pointerup', 'pointercancel']) field.addEventListener(name, up);
    field.addEventListener('wheel', event => { event.preventDefault(); this.set?.zoom(Math.exp(event.deltaY * .001)); }, { passive: false });
  }

  // ---------- La hoja ----------
  page() {
    const { places } = this.info;
    return { title: t('menu.out'), key: JSON.stringify([this.info.places, this.info.stories, this.leaving, document.documentElement.lang]), body: () => [h('p', { class: 'note' }, t('outing.how')), ...places.map(item => this.placeCard(item))] };
  }
  placeCard(place) {
    const { id, why } = place, stories = this.stories(id), shut = why === 'level' || why === 'stage', live = this.current(id);
    return h('section', { class: 'outing-place' + (shut ? ' shut' : ''), id: 'place-' + id },
      h('div', { class: 'view', style: `background-image:url("illustrations/out_${id}.webp")` }, h('h3', {}, t('place.' + id)), shut && h('span', { class: 'lock' }, drawing('lock', 30), h('b', {}, why === 'stage' ? t('error.stageTooYoung', t('stage.' + place.stage)) : t('outing.level', place.level)))),
      !shut && h('div', { class: 'sagas' }, stories.map(story => this.tale(story, story === live))),
      !shut && h('div', { class: 'line go' }, h('small', {}, why ? t('outing.why.' + why) : t(id === 'market' ? 'outing.what.market' : 'outing.what')), h('button', { class: 'primary', id: 'go-' + id, disabled: !!why || !!this.leaving, onclick: () => this.leave(id) }, t(this.leaving === id ? 'outing.leaving' : 'outing.go'))));
  }
  tale(story, live) {
    const { state } = story, key = 'story.' + story.id, wants = live && state !== 'locked' ? story.tasks.filter(item => !item.done && (item.bring || item.song)) : [];
    return h('div', { class: 'saga ' + state, id: 'tale-' + story.id }, h('span', { class: 'prize' }, this.app.thing(story.prize)), h('div', { class: 'grow' }, h('div', { class: 'line' }, h('b', {}, t(key)), this.chapters(story)),
      h('small', {}, state === 'done' ? t('story.done') : state === 'locked' ? this.lock(story) : t(`${key}.${story.chapter + 1}`)), (state === 'tomorrow' || state === 'night') && h('small', { class: 'when' }, pic(state === 'night' ? 'sky_night' : 'ui_wake', 20), t('story.' + state)),
      wants.length > 0 && h('div', { class: 'needs' }, h('small', {}, t('outing.bring')), ...wants.map(item => this.bring(item)), wants.some(item => item.song && !item.ready) && h('button', { class: 'plain', onclick: () => this.app.sheet('games') }, t('outing.get')), ...[...new Set(wants.flatMap(item => Object.keys(item.bring ?? {}).filter(id => (item.have?.[id] ?? 0) < item.bring[id]).map(id => FROM[id])))].map(tab => h('button', { class: 'plain', onclick: () => this.app.life(tab) }, t('outing.get'))))));
  }

  // ---------- El puesto ----------
  stall() {
    const { now } = this, stall = now?.stall; if (!stall) return { title: t('stall.title'), key: 'none', body: () => [h('p', { class: 'note' }, t('stall.shut'))] };
    const seeds = this.app.state().save.wallet.seeds, price = n => [drawing('goldSeed', 20), String(n)];
    return { title: t('stall.title'), key: JSON.stringify([stall, now.have, seeds, document.documentElement.lang]), body: () => [
      h('div', { class: 'line' }, h('p', { class: 'note' }, t('stall.how')), h('span', { class: 'purse' }, ...price(seeds))),
      h('section', { class: 'block' }, h('h3', {}, t('stall.wants')), !stall.wants.length && h('p', { class: 'note' }, t('stall.wants.none')), ...stall.wants.map((want, i) => { const have = now.have?.[want.food] ?? 0, gift = { kind: 'food', what: want.food, amount: want.amount };
        return h('div', { class: 'row deal' + (want.done ? ' done' : '') }, this.app.goods(gift, 46), h('span', { class: 'grow' }, h('b', {}, this.app.goodsName(gift)), h('small', {}, t('stall.have', have))), h('button', { class: 'price' + (!want.done && have >= want.amount ? ' claim' : ''), id: 'stall-sell-' + i, 'aria-label': t('stall.sell', want.seeds), disabled: want.done || have < want.amount, onclick: () => this.app.command('stallSell', { index: i }) }, ...(want.done ? ['✓'] : ['+', ...price(want.seeds)]))); })),
      h('section', { class: 'block' }, h('h3', {}, t('stall.offers')), ...stall.offers.map((offer, i) => h('div', { class: 'row deal' + (offer.left ? '' : ' done') }, this.app.goods(offer.gift, 46), h('span', { class: 'grow' }, h('b', {}, this.app.goodsName(offer.gift)), h('small', {}, offer.left ? t('stall.left', offer.left) : t('stall.gone'))), h('button', { class: 'price', id: 'stall-buy-' + i, 'aria-label': t('stall.buy', offer.price), disabled: !offer.left || seeds < offer.price, onclick: () => this.app.command('stallBuy', { index: i }) }, ...price(offer.price))))),
    ] };
  }
  /** Avisos que caben en una línea. */
  toast(event) {
    switch (event.t) {
      case 'outingEnded': return [t('outing.back', t('place.' + event.place)), 'ui_home'];
      case 'outingGot': return this.set?.ready ? null : [this.app.goodsName(event.gift), 'ui_bag'];
      case 'stallDeal': return event.sold ? [t('stall.sold', event.seeds), 'ui_goldSeed'] : [this.app.goodsName(event.gift), 'ui_bag'];
      default: return null;
    }
  }
}
