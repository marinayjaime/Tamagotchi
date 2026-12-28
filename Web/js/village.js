// Los vecinos en pantalla: la barra de la visita (en casa o en la suya) y la hoja «Vecinos», con quién es amigo, qué ha dejado y qué pide.
// Quién viene, qué le gusta, qué cambia en su casa y cuánto vale cada gesto lo decide el motor (`state.village`); aquí se dibuja y se manda la orden.
import { t, h, pic, drawing, duration, icon } from './ui.js';
import { foodPic, cropFood } from './life.js';

const percent = part => Math.round(Math.min(1, Math.max(0, part)) * 100);
const bar = (part, kind = '') => h('div', { class: 'meter ' + kind }, h('i', { style: `width:${percent(part)}%` }));
const ACT_ART = { greet: 'ui_hand', snack: 'ui_snack', play: 'ui_play', gift: 'ui_gift', help: 'ui_pour' };
const HEAT = ['cold', 'cool', 'warm', 'found'];
const MAX_HEARTS = 10;

export class Village {
  /** `app`: lo que sabe hacer la pantalla principal (órdenes, retratos, hojas, avisos). */
  constructor(node, app) { this.node = node; this.app = app; this.open = false; this.mode = 'acts'; this.friend = null; this.heat = null; }
  get state() { return this.app.state(); }
  get info() { return this.state?.village ?? null; }
  get here() { return this.info?.here ?? null; }
  /** De visita en casa de alguien. */
  get away() { return !!this.here?.away; }
  one(id) { return this.info?.friends.find(item => item.id === id); }
  name(id) { return this.one(id)?.name || ''; }

  // ---------- Piezas que se repiten ----------
  hearts(count, part = 0, size = 18) {
    return h('span', { class: 'hearts tiny', role: 'img', 'aria-label': t('village.hearts', count, MAX_HEARTS) }, Array.from({ length: MAX_HEARTS }, (_, i) => h('span', { style: `--f:${i < count ? 100 : i === count ? percent(part) : 0}%` }, pic('ui_care', size), pic('ui_care', size))));
  }
  face(one, size = '') { return h('span', { class: 'face ' + size + (one.met ? '' : ' unknown') }, one.met ? this.app.portrait(one.form) : '?'); }
  goods({ kind, what, amount }, size = 40) {
    const art = { food: () => foodPic({ id: what }, size, 'meal'), packet: () => pic('packet_' + what, size), material: () => pic('mat_' + what, size), piece: () => this.app.thing(what), seeds: () => drawing('goldSeed', size) }[kind]();
    return art;
  }
  goodsName({ kind, what, amount }) {
    const name = { food: () => t('food.' + what), packet: () => t('packet.of', t('crop.' + what).toLowerCase()), material: () => t('material.' + what), piece: () => t('thing.' + what), seeds: () => t('house.seeds') }[kind]();
    return amount > 1 ? `${name} ×${amount}` : name;
  }
  wants(job) {
    const { kind, what, amount } = job;
    switch (kind) {
      case 'crop': return { art: pic('food_' + cropFood(what), 46), text: `${t('crop.' + what)} ×${amount}`, how: t('village.want.crop'), go: () => this.app.life('garden') };
      case 'dish': return { art: foodPic({ id: what }, 46, 'meal'), text: `${t('food.' + what)} ×${amount}`, how: t('village.want.dish'), go: () => this.app.life('kitchen') };
      case 'material': return { art: pic('mat_' + what, 46), text: `${t('material.' + what)} ×${amount}`, how: t('village.want.material'), go: () => this.app.life('works') };
      case 'art': return { art: pic('set_easel', 46), text: t('village.want.art', t('subject.' + what).toLowerCase()) + (amount > 1 ? ' ×' + amount : ''), how: t('village.want.art.how'), go: () => this.app.life('art') };
      case 'room': return { art: drawing('home', 46), text: t('village.want.room', t('room.' + what), amount), how: t('village.want.room.how'), go: () => this.app.sheet('house') };
      default: return { art: pic('tool_hammer', 46), text: t('village.want.craft', t('craft.' + what), amount), how: t('village.want.craft.how'), go: () => this.app.skills() };
    }
  }

  // ---------- La barra de la visita ----------
  show() { if (!this.here) return; this.open = true; this.mode = 'acts'; this.app.tapSound(); this.app.render(); }
  hide() { this.open = false; this.mode = 'acts'; this.app.render(); }
  get shown() { return !!this.here && (this.away || this.open); }

  act(name) {
    if (name === 'snack' || name === 'gift') { this.mode = this.mode === name ? 'acts' : name; this.app.tapSound(); return this.app.render(); }
    this.app.command('visitAct', { act: name });
  }
  give(name, what) { this.mode = 'acts'; if (!this.app.command('visitAct', { act: name, what }).ok) this.app.render(); }

  /** Repinta la barra si algo ha cambiado. Devuelve si está a la vista. */
  sync(free) {
    const here = this.here, node = this.node;
    if (!here) { this.open = false; this.mode = 'acts'; this.heat = null; }
    node.hidden = !free || !this.shown; document.body.classList.toggle('visiting', !node.hidden); document.body.classList.toggle('abroad', this.away); this.app.frame(!node.hidden);
    if (node.hidden) return false;
    const one = this.one(here.who), left = duration(Math.ceil(here.secondsLeft / 60) * 60), foods = this.mode === 'snack' ? this.state.foods : null, stock = this.mode === 'gift' ? this.state.home?.stock : null;
    if (!here.acts.includes(this.mode)) this.mode = 'acts';
    this.app.children(node, JSON.stringify([here.who, here.away, here.acts, here.wish, here.tries, here.found, left, one.hearts, percent(one.part), this.mode, this.heat, foods?.map(f => [f.id, f.owned]), stock, one.loves, one.hates, document.documentElement.lang]), () => [
      h('div', { class: 'visit-top' }, h('button', { class: 'plain', id: 'visit-who', 'aria-label': t('village.see', one.name), onclick: () => this.openFriend(one.id) }, this.face(one)),
        h('div', { class: 'grow' }, h('b', {}, here.away ? t('village.at', one.name) : one.name), this.hearts(one.hearts, one.part, 17), h('small', {}, t(here.away ? 'village.left.away' : 'village.left', left))),
        here.away ? h('button', { class: 'price claim', id: 'visit-home', onclick: () => this.app.command('comeHome') }, t('village.home')) : h('button', { class: 'close', id: 'visit-close', 'aria-label': t('common.close'), onclick: () => this.hide() }, icon('close'))),
      this.mode === 'snack' ? this.pantry(one) : this.mode === 'gift' ? this.trunk() : this.acts(here),
      here.away && this.mode === 'acts' && here.tries != null && this.hunt(here),
    ].filter(Boolean));
    return true;
  }
  acts(here) {
    const all = ['greet', 'snack', 'play', 'gift', ...(here.away ? ['help'] : [])];
    return h('div', { class: 'acts' }, all.map(id => { const open = here.acts.includes(id); return h('button', { id: 'visit-' + id, class: here.wish === id ? 'wish' : '', disabled: !open, onclick: () => this.act(id) }, pic(ACT_ART[id], 40), h('span', {}, t('village.act.' + id)), !open && h('i', { class: 'done' }, '✓')); }));
  }
  /** Buscar lo escondido: frío, templado, caliente. */
  hunt(here) {
    const heat = here.found ? 'found' : this.heat;
    return h('div', { class: 'hunt ' + (heat ?? '') }, pic('ui_magnifier', 34), h('div', { class: 'grow' }, h('b', {}, here.found ? t('village.hunt.found') : heat && here.tries ? t('village.hunt.' + heat) : here.tries ? t('village.hunt') : t('village.hunt.over')),
      !here.found && here.tries > 0 && h('small', {}, t('village.hunt.left', here.tries))), !here.found && h('span', { class: 'tries', 'aria-hidden': 'true' }, Array.from({ length: here.tries }, () => h('i'))));
  }
  back(label) { return h('div', { class: 'line' }, h('b', {}, label), h('button', { class: 'plain', id: 'visit-back', onclick: () => { this.mode = 'acts'; this.app.tapSound(); this.app.render(); } }, t('common.back'))); }
  pantry(one) {
    return h('div', { class: 'offer' }, this.back(t('village.snack.pick')), h('div', { class: 'rail' }, this.state.foods.map(food => h('button', { id: 'offer-' + food.id, onclick: () => this.give('snack', food.id) }, foodPic(food, 52, 'meal'), h('span', {}, t('food.' + food.id)),
      food.owned != null && h('i', {}, '×' + food.owned), one.loves.includes(food.id) ? h('em', { class: 'love' }, pic('ui_care', 20)) : one.hates.includes(food.id) ? h('em', { class: 'hate' }, '✕') : null))));
  }
  trunk() {
    const stock = Object.entries(this.state.home?.stock ?? {}).filter(([, n]) => n > 0);
    return h('div', { class: 'offer' }, this.back(t('village.gift.pick')), stock.length ? h('div', { class: 'rail' }, stock.map(([kind, n]) => h('button', { id: 'offer-' + kind, onclick: () => this.give('gift', kind) }, this.app.thing(kind), h('span', {}, t('thing.' + kind)), n > 1 && h('i', {}, '×' + n)))) : h('p', { class: 'note' }, t('village.gift.none')));
  }

  /** Avisos de lo que pasa con los vecinos. */
  toast(event) {
    switch (event.t) {
      case 'guestArrived': return t(event.first ? 'village.toast.first' : 'village.toast.arrived', this.name(event.who));
      case 'guestLeft': return t('village.toast.left', this.name(event.who));
      case 'friendAct': return event.act === 'snack' ? t('village.toast.snack.' + event.mood, this.name(event.who)) : event.act === 'gift' ? t('village.toast.gift.' + event.mood, this.name(event.who)) : null;
      case 'parcelOpened': return t('village.toast.parcel', this.goodsName(event.gift));
      case 'errandPosted': return t('village.toast.errand', this.name(event.who));
      case 'errandDone': return event.chapter ? null : t('village.toast.done', event.seeds);
      case 'tripStarted': return event.changed ? t('village.toast.changed', this.name(event.who)) : null;
      case 'searched': this.heat = HEAT[event.heat]; return event.gift ? t('village.toast.treasure', this.goodsName(event.gift)) : null;
      default: return null;
    }
  }

  // ---------- La hoja ----------
  openFriend(id) { this.friend = id; this.app.tapSound(); this.app.sheet('village'); const body = document.querySelector('#sheet .body'); if (body) body.scrollTop = 0; }
  page() {
    const info = this.info, one = this.friend && this.one(this.friend);
    if (one?.met) return { title: one.name, back: () => { this.friend = null; this.app.tapSound(); this.app.refresh(); }, key: 'friend' + JSON.stringify([one, info.jobs.filter(job => job.who === one.id), info.here?.who]), body: () => this.friendPage(one) };
    const met = info.friends.filter(item => item.met), rest = info.friends.length - met.length, here = info.here && !info.here.away ? info.here : null, favours = info.jobs.filter(job => !job.chapter), plans = info.jobs.filter(job => job.chapter);
    return { title: t('menu.village'), key: JSON.stringify([info.friends, info.jobs, info.parcels, here?.who, here?.acts.length, document.documentElement.lang]), body: () => [
      here && h('button', { class: 'now guest', id: 'village-guest', onclick: () => { this.app.closeSheet(); this.show(); } }, this.face(this.one(here.who)), h('span', { class: 'grow' }, h('small', {}, t('village.now')), h('b', {}, this.name(here.who))), h('span', { class: 'price claim' }, t('village.attend'))),
      info.parcels.length > 0 && h('section', { class: 'block' }, h('h3', {}, t('village.parcels')), ...info.parcels.map(item => h('div', { class: 'row', id: 'parcel-' + item.id }, pic('ui_gift', 48), h('span', { class: 'grow' }, t('village.parcel', this.name(item.who)), h('small', {}, t('village.parcel.how'))),
        h('button', { class: 'price claim', onclick: () => this.unwrap(item) }, t('village.parcel.open'))))),
      met.length > 0 && h('section', { class: 'block' }, h('h3', {}, t('village.favours')), h('p', { class: 'note' }, t('village.favours.how')), ...favours.map(job => this.job(job)), !favours.length && h('p', { class: 'note' }, t('village.favours.none'))),
      plans.length > 0 && h('section', { class: 'block' }, h('h3', {}, t('village.plans')), h('p', { class: 'note' }, t('village.plans.how')), ...plans.map(job => this.job(job))),
      h('h3', {}, t('village.friends')), !met.length && h('p', { class: 'note' }, t('village.none')),
      h('div', { class: 'folk' }, [...met].sort((a, b) => b.hearts - a.hearts || b.part - a.part).map(item => h('button', { id: 'friend-' + item.id, class: item.changed ? 'news' : '', onclick: () => this.openFriend(item.id) }, this.face(item, 'big'), item.season && h('i', { class: 'season-tag' }, pic('season_' + item.season, 22)), h('b', {}, item.name), h('span', { class: 'count' }, pic('ui_care', 20), String(item.hearts)),
        h('small', {}, item.changed ? t('village.changed') : this.app.biome(item.biome)))), rest > 0 && h('div', { class: 'more' }, h('span', { class: 'face big unknown' }, '+' + rest), h('small', {}, t('village.unknown', rest)))),
    ] };
  }
  job(job) {
    const want = this.wants(job), id = job.who + (job.chapter ? '-plan' : '');
    return h('div', { class: 'row job' + (job.ready ? ' ready' : ''), id: 'job-' + id }, want.art, h('span', { class: 'grow' }, h('small', {}, job.chapter ? t('village.chapter', this.name(job.who), job.chapter) : this.name(job.who)), h('b', {}, want.text),
      h('span', { class: 'with' }, bar(job.have / job.amount), h('small', {}, `${Math.min(job.have, job.amount)}/${job.amount}`)), h('small', { class: 'prize' }, `+${job.seeds} `, drawing('goldSeed', 18), ' · ', pic('ui_care', 18))),
      h('div', { class: 'ends' }, job.ready ? h('button', { class: 'price claim', id: 'deliver-' + id, onclick: () => { this.app.command('deliver', { who: job.who, chapter: !!job.chapter }); } }, t('village.deliver')) : h('button', { class: 'price', id: 'seek-' + id, 'aria-label': want.how, onclick: want.go }, t('guide.see')),
        !job.chapter && h('button', { class: 'plain', id: 'drop-' + id, onclick: () => this.app.ask(t('village.drop.title'), t('village.drop.detail'), t('village.drop'), () => this.app.command('dropErrand', { who: job.who })) }, t('village.drop'))));
  }
  /** Abrir un paquete: se ve qué había dentro. */
  unwrap(item) { if (this.app.command('openParcel', { id: item.id }).ok) this.app.reveal(t('village.parcel', this.name(item.who)), this.goodsName(item.gift), this.goods(item.gift, 96)); }

  friendPage(one) {
    const job = this.info.jobs.find(item => item.who === one.id && item.chapter), tastes = [...one.loves.map(id => [id, 'love']), ...one.hates.map(id => [id, 'hate'])], need = this.info.tripHeart;
    return [
      h('section', { class: 'hero friend' }, this.face(one, 'huge'), h('div', { class: 'grow' }, h('small', {}, this.app.biome(one.biome)), this.hearts(one.hearts, one.part, 22), h('small', {}, t('village.history', one.visits, one.trips)))),
      h('section', { class: 'block trip' }, drawing('home', 58), h('div', { class: 'grow' }, h('b', {}, t('village.house', one.level)), h('small', {}, one.visit === 'season' ? t('village.trip.season', t('season.in.' + one.season)) : one.visit === 'heart' ? t('village.trip.heart', need) : one.visit === 'today' ? t('village.trip.today') : one.changed ? t('village.trip.changed') : t('village.trip.how'))),
        h('button', { class: 'price claim', id: 'go-visit', disabled: one.visit !== 'open' || this.away, onclick: () => { if (this.app.command('goVisit', { who: one.id }).ok) this.app.closeSheet(); } }, t('village.trip'))),
      h('section', { class: 'block' }, h('h3', {}, t('village.tastes')), tastes.length > 0 && h('div', { class: 'likings' }, tastes.map(([id, kind]) => h('figure', { class: kind }, foodPic({ id }, 50, 'meal'), h('figcaption', {}, t('food.' + id)), h('em', {}, kind === 'love' ? pic('ui_care', 20) : '✕')))),
        h('p', { class: 'note' }, one.secrets ? t('village.tastes.left', one.secrets) : t('village.tastes.all'))),
      h('section', { class: 'block' }, h('h3', {}, t('village.plan')), h('ol', { class: 'dream' }, one.dream.map((piece, i) => h('li', { class: i < one.chapter ? 'done' : i === one.chapter ? 'now' : '' }, i <= one.chapter ? this.app.thing(piece) : h('span', { class: 'secret' }, '?'), h('small', {}, i < one.chapter ? '✓' : String(i + 1))))),
        job ? this.job(job) : h('p', { class: 'note' }, one.chapter >= one.chapters ? t('village.plan.done') : t('village.plan.heart', one.chapterHeart))),
    ];
  }
}
