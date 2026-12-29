// El móvil: mapa, sellos, momentos, colecciones, enciclopedia y correo. Cada aplicación es una hoja dentro de la misma carcasa; volver lleva a la pantalla de inicio.
import { t, h, has, pic, drawing } from '../ui.js';
import { photo } from './photo.js';

const APPS = [['map', 'ui_map'], ['stamps', 'ui_gift'], ['moments', 'ui_social'], ['album', 'charm'], ['guide', 'notebook'], ['mail', 'ui_letter']];
const long = at => new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(at), hour = at => new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(new Date(at));
/** Los dibujos de Codex que no están en la lámina de signos. */
export const tool = (name, size) => h('img', { class: 'tool-pic', src: `../Art/paper/util_${name}.webp`, width: size, height: size, alt: '', draggable: 'false' });

export class Phone {
  constructor(app, { map, book, farm }) { this.app = app; this.look = 'page phone-look'; this.valley = map; this.book = book; this.farm = farm; this.at = null; this.tabs = { moments: 'folk', guide: 'people' }; this.who = null; }
  enter(args) { this.go(args?.app ?? null, args?.tab, false); }
  go(id, tab, sound = true) { if (sound) this.app.sound.play(id ? 'tap' : 'page'); this.at = id; this.who = null; this.book.set = null; if (tab) this.tabs[id] = tab; if (id === 'map') this.valley.enter(); if (id === 'moments') this.peek(); if (sound) this.app.refresh(); }
  /** Lo que tiene algo nuevo. Nunca caduca ni mete prisa: solo un punto. */
  news(id) {
    const { app } = this, { cozy } = app.state();
    switch (id) {
      case 'map': return cozy.scenes.some(one => !['home', 'garden', 'meadow'].includes(one.at));
      case 'stamps': return cozy.intro === 'done' && !cozy.stamps.today;
      case 'moments': return (cozy.moments[0]?.at ?? 0) > +(app.pref.get('momento') ?? 0);
      case 'mail': return cozy.letters.some(one => !one.read) || !!cozy.errand && cozy.errand.have >= cozy.errand.need;
      default: return false;
    }
  }
  get waiting() { return ['map', 'stamps', 'mail'].some(id => this.news(id)); }
  peek() { const last = this.app.cozy().moments[0]?.at; if (last) this.app.pref.set('momento', last); }
  page() {
    const one = this.at ? this[this.at]() : this.home();
    return { ...one, key: this.at + '|' + this.who + '|' + one.key, tab: (this.at ?? 'home') + (one.tab ?? '') + (this.who ?? ''), look: 'app-' + (this.at ?? 'home'), back: one.back ?? (this.at ? () => this.go(null) : null) };
  }
  choose(app, ids) { const tab = this.tabs[app]; return h('div', { class: 'tabs', role: 'tablist' }, ids.map(id => h('button', { role: 'tab', id: 'tab-' + id, 'aria-selected': String(tab === id), onclick: () => { this.app.sound.play('page'); this.tabs[app] = id; this.book.set = null; this.app.refresh(); } }, t('c.phone.' + id)))); }

  // ---------- Inicio ----------
  home() {
    const { app } = this, { cozy } = app.state(), pet = app.pet(), dots = APPS.map(([id]) => this.news(id)), where = app.asleep() ? t('c.where.asleep') : cozy.away ? t('c.where.away', app.placeName(cozy.away)) : t('c.where.home');
    return { key: JSON.stringify([dots, cozy.away, app.asleep(), new Date().getDate()]), title: t('c.phone'), body: () => [
      h('div', { class: 'hello' }, h('span', { class: 'face big' }, app.portrait(pet.formID)), h('span', { class: 'grow' }, h('b', {}, app.name()), h('small', {}, where), h('small', {}, long(new Date())))),
      h('div', { class: 'apps' }, APPS.map(([id, art], i) => h('button', { class: 'gadget', id: 'app-' + id, 'aria-label': dots[i] ? t('c.news', t('c.phone.' + id)) : null, onclick: () => this.go(id) }, h('i', { class: 'tile' + (dots[i] ? ' news' : '') }, art.startsWith('ui_') ? pic(art, 62) : tool(art, 62)), h('span', {}, t('c.phone.' + id)))))] };
  }
  map() { return this.valley.page(); }

  // ---------- Recompensas ----------
  stamps() {
    const { app } = this, { stamps, intro } = app.cozy(), next = stamps.today ? -1 : stamps.filled, ready = intro === 'done' && !stamps.today;
    return { key: JSON.stringify([stamps, ready]), title: t('c.phone.stamps'), body: () => [h('p', { class: 'small lead' }, t('c.stamps.how')),
      h('div', { class: 'stamps' }, stamps.days.map((seeds, i) => h('span', { class: 'mark-day' + (i < stamps.filled ? ' done' : '') + (i === next ? ' next' : '') + (seeds ? '' : ' prize') }, h('b', {}, String(i + 1)), seeds ? drawing('goldSeed', 40) : pic('ui_gift', 58), h('small', {}, seeds ? String(seeds) : t('c.stamps.prize')), i < stamps.filled && h('i', { class: 'ink' }, pic('ui_hand', seeds ? 54 : 66))))),
      h('button', { class: 'primary wide', id: 'stamp', disabled: !ready, onclick: () => this.stamp() }, t(ready ? 'c.stamps.take' : 'c.stamps.done'))] };
  }
  stamp() { const { app } = this, reply = app.cozyDo('stamp'); if (!reply.ok) return; app.sound.play('sparkle'); app.refresh(); app.gifts(reply.events); }

  // ---------- Momentos ----------
  moments() {
    const { app } = this, tab = this.tabs.moments, { moments } = app.cozy(), diary = app.state().save.journal.length;
    return { key: JSON.stringify([tab, tab === 'folk' ? moments.map(one => [one.id, one.liked]) : diary]), tab, title: t('c.phone.moments'), tabs: this.choose('moments', ['folk', 'diary']), body: () => tab === 'diary' ? this.book.diary() : this.feed(moments, t('c.moments.none')) };
  }
  feed(list, none) { return list.length ? list.map(one => this.post(one)) : [h('p', { class: 'small lead' }, none)]; }
  line({ who, kind, about, n }) {
    const { app } = this, { acts, sky, news } = app.texts().moments, pick = list => list?.length ? list[n % list.length] : '';
    if (kind === 'act') return pick(acts[who]?.[about.pose]); if (kind === 'sky') return sky[who]?.[about.sky] ?? '';
    const what = about.project ? t('project.' + about.project) : about.group ? t('finds.' + about.group) : ''; return pick(news[kind]).replaceAll('{0}', app.name()).replaceAll('{1}', what);
  }
  when(at) { const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400e3); return t(days < 1 ? 'c.moments.today' : days < 2 ? 'c.moments.yesterday' : 'c.moments.ago', days < 2 ? hour(at) : days); }
  post(one) {
    const { app } = this, place = one.place === 'home' ? 'home.' + one.who : one.place, text = this.line(one);
    return h('article', { class: 'moment' }, h('header', {}, h('button', { class: 'face', 'aria-label': app.who(one.who), onclick: () => this.meet(one.who) }, app.face(one.who)), h('span', { class: 'grow' }, h('b', {}, app.who(one.who)), h('small', {}, app.placeName(place) + ' · ' + this.when(one.at)))),
      one.photo && photo(one, app.who(one.who) + ', ' + app.placeName(place)), h('p', {}, text),
      h('footer', {}, h('button', { class: 'heart', id: 'like-' + one.id.replace('.', '-'), 'aria-pressed': String(one.liked), 'aria-label': t('c.moments.like'), onclick: () => { if (app.cozyDo('like', { id: one.id }).ok) { app.sound.play(one.liked ? 'soft' : 'sparkle'); app.refresh(); } } }, h('i', {})), h('span', { class: 'fans' }, one.fans.map(id => h('span', { class: 'face mini', title: app.who(id) }, app.face(id))), one.liked && h('span', { class: 'face mini' }, app.portrait(app.pet().formID)))));
  }

  // ---------- Colecciones ----------
  album() { const { app } = this, { finds } = app.state(); return { key: JSON.stringify([finds?.got]), title: t('c.phone.album'), body: () => this.book.finds() }; }

  // ---------- Enciclopedia ----------
  guide() {
    const { app } = this, tab = this.tabs.guide, { cozy, village } = app.state(), { set } = this.book, one = this.who && village.friends.find(item => item.id === this.who);
    if (one) return { key: JSON.stringify([one.hearts, cozy.moments.filter(item => item.who === one.id).map(item => [item.id, item.liked])]), title: one.name, back: () => { app.sound.play('page'); this.who = null; app.refresh(); }, body: () => this.person(one) };
    const part = tab === 'people' ? village.friends.map(item => [item.met, item.hearts]) : tab === 'things' ? [set, cozy.had.length, cozy.seen.length] : cozy.farm.crops.map(item => item.owned);
    return { key: JSON.stringify([tab, part]), tab: tab + set, title: t('c.phone.guide'), back: set ? () => { app.sound.play('page'); this.book.set = null; app.refresh(); } : null, tabs: this.choose('guide', ['people', 'things', 'crops']), body: () => tab === 'people' ? this.people(village.friends) : tab === 'things' ? this.book.things() : this.farm.guide() };
  }
  meet(id) { this.app.sound.play('page'); this.at = 'guide'; this.tabs.guide = 'people'; this.who = id; this.app.refresh(); }
  people(list) { const { app } = this; return [h('div', { class: 'folk' }, list.map(one => h(one.met ? 'button' : 'div', { class: 'card' + (one.met ? '' : ' unmet'), id: 'folk-' + one.id, onclick: one.met ? () => this.meet(one.id) : null }, h('span', { class: 'face big' }, app.face(one.id)), h('b', {}, one.met ? one.name : '· · ·'), h('small', {}, t('c.biome.' + one.biome)))))]; }
  person(one) {
    const { app } = this, shop = app.cozy().shops.find(item => item.keeper === one.id && item.known), mine = app.cozy().moments.filter(item => item.who === one.id);
    return [h('div', { class: 'about-one' }, h('span', { class: 'face huge' }, app.face(one.id)), h('p', {}, has('c.who.' + one.id) ? t('c.who.' + one.id) : ''), h('span', { class: 'hearts', role: 'img', 'aria-label': t('c.hearts', one.hearts) }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < one.hearts ? 'on' : '' }))), h('small', {}, t('c.biome.' + one.biome) + (shop ? ' · ' + app.placeName('shop.' + shop.id) : ''))), ...mine.map(item => this.post(item))];
  }

  // ---------- Correo ----------
  mail() { const { cozy } = this.app.state(); return { key: JSON.stringify([cozy.errand, cozy.letters]), title: t('c.phone.mail'), body: () => [this.book.job(), ...this.book.mail()] }; }
  leave() { this.at = null; this.who = null; }
}
