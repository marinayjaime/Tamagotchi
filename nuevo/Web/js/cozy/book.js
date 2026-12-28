// Lo que se guarda: el cuaderno (diario, álbum, vecinos y cartas), el baúl y los ajustes.
import { t, h, has, pic, drawing, duration } from '../ui.js';

const day = at => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(new Date(at));
const SETS = ['cottage', 'snack', 'garden', 'play', 'antique', 'bath', 'craft', 'study', 'sky', 'forest', 'coast', 'music', 'seasons'];

export class Book {
  constructor(app) { this.app = app; this.look = 'page'; this.tab = 'diary'; this.side = 'pieces'; this.set = null; }
  enter(args) { if (args?.tab) this.tab = args.tab; this.set = null; }
  page() {
    const { app } = this, { cozy, save, village, finds } = app.state(), tab = id => h('button', { role: 'tab', id: 'tab-' + id, 'aria-selected': String(this.tab === id), onclick: () => { app.sound.play('page'); this.tab = id; this.set = null; app.refresh(); } }, t('c.book.' + id));
    const part = { diary: () => [cozy.errand, save.journal.length, app.seeds()], album: () => [this.side, this.set, cozy.had.length, cozy.seen.length, finds?.got], people: () => [village.friends.map(one => [one.met, one.hearts, Math.round(one.part * 20)])], mail: () => cozy.letters }[this.tab]();
    return { key: JSON.stringify([this.tab, part]), tab: this.tab + this.side + this.set, title: t('c.book', app.name()), back: this.set ? () => { this.set = null; app.refresh(); } : null, tabs: h('div', { class: 'tabs', role: 'tablist' }, ['diary', 'album', 'people', 'mail'].map(tab)), body: () => this[this.tab]() };
  }

  // ---------- Diario ----------
  /** Dibujo y frase de una entrada; `null` si no es de esta forma de jugar. */
  line(entry) {
    const { app } = this, p = entry.params ?? {}, thing = id => t('thing.' + id);
    switch (entry.kind) {
      case 'born': if (app.state().save.journal.some(one => one.kind === 'arrived')) return null; // falls through
      case 'arrived': return [pic('ui_home', 34), t('c.diary.arrived', app.name())];
      case 'friend': return [h('span', { class: 'face mini' }, app.face(p.who)), t('c.diary.friend', app.who(p.who))];
      case 'story': return [p.who ? h('span', { class: 'face mini' }, app.face(p.who)) : pic('ui_book', 34), app.texts().titles?.[p.story] ? app.texts().titles[p.story] : p.who ? t('c.diary.story', app.who(p.who)) : t('c.diary.alone', app.name())];
      case 'project': return [pic('project_' + p.project, 34), t('c.diary.project', t('project.' + p.project))];
      case 'find': return [pic('find_' + p.find, 34), t('c.diary.find', t('find.' + p.find))];
      case 'findGroup': return [pic('ui_gift', 34), t('c.diary.group', t('finds.' + p.group), thing(p.piece))];
      case 'firstUse': return [app.piece(p.piece, 'mini'), t('c.diary.use', app.name(), thing(p.piece))];
      case 'order': return [app.piece(p.piece, 'mini'), t('c.diary.order', thing(p.piece))];
      case 'outing': return [pic('ui_steps', 34), t('c.diary.outing', app.name(), app.placeName(p.place))];
      case 'guest': return [h('span', { class: 'face mini' }, app.face(p.who)), t('c.diary.guest', app.who(p.who))];
      case 'evolved': return [pic('ui_leaf', 34), t('c.diary.grown', app.name())];
      case 'stage': return [pic('ui_leaf', 34), t('c.diary.grown', app.name())];
      case 'renamed': return [pic('tool_quill', 34), t('journal.renamed', p.from, p.to)];
      case 'homeLevel': return [pic('ui_home', 34), t('c.diary.home')];
      default: return null;
    }
  }
  /** Lo que ha pasado sin mirar: tres líneas como mucho. */
  recap(report) {
    const { app } = this, { farm } = app.cozy(), lines = (report.items ?? []).map(item => this.line({ kind: item.kind, params: item.params })).filter(Boolean), seen = new Set(), fresh = lines.filter(([, text]) => !seen.has(text) && seen.add(text)).slice(0, 2);
    if (farm.ready) fresh.push([pic('ui_harvest', 34), farm.ready >= farm.harvests ? t('c.recap.full') : t('c.recap.farm', farm.seeds)]); return fresh;
  }
  diary() {
    const { app } = this, { cozy, save } = app.state(), job = cozy.errand, texts = app.texts().stories, out = [];
    if (job) out.push(h('div', { class: 'pinned job' }, h('span', { class: 'face' }, app.face(job.who)), h('span', { class: 'grow' }, h('b', {}, app.who(job.who)), h('small', {}, job.kind === 'gather' ? t('c.errand.gather', job.need, job.have) : job.kind === 'piece' ? t('c.errand.piece', t('decor.cat.' + job.what).toLowerCase()) : t('c.errand.visit', app.placeName(job.what)))),
      job.have >= job.need ? h('button', { class: 'primary', id: 'claim', onclick: () => app.cozyDo('claimErrand') }, t('c.errand.give'), drawing('goldSeed', 20), String(job.seeds)) : h('button', { class: 'quiet', id: 'drop', onclick: () => app.cozyDo('dropErrand') }, t('c.errand.drop'))));
    let last = '';
    for (const entry of [...save.journal].reverse()) {
      const line = this.line(entry); if (!line) continue; const when = day(entry.at); if (when !== last) { out.push(h('h3', { class: 'date' }, when)); last = when; }
      const told = entry.kind === 'story' && texts[entry.params.story]?.l, body = [line[0], h('span', { class: 'grow' }, line[1])];
      out.push(told ? h('button', { class: 'entry', onclick: () => { app.close(); app.talker().play(told); } }, body, pic('ui_book', 24)) : h('div', { class: 'entry' }, body));
    }
    return out.length ? out : [h('p', { class: 'small lead' }, t('c.diary.none'))];
  }

  // ---------- Álbum ----------
  album() {
    const { app } = this, { cozy, finds } = app.state(), had = new Set(cozy.had), seen = new Set(cozy.seen), all = app.rules.items, side = (id, label) => h('button', { id: 'side-' + id, 'aria-pressed': String(this.side === id), onclick: () => { app.sound.play('tap'); this.side = id; this.set = null; app.refresh(); } }, label), out = [];
    if (this.set) return this.shelf(this.set, all.filter(item => item.set === this.set), had, seen);
    out.push(h('div', { class: 'sides' }, side('pieces', t('c.album.pieces', all.filter(item => had.has(item.id)).length, all.length)), side('finds', t('c.album.finds', finds?.got ?? 0, finds?.total ?? 0))));
    if (this.side === 'pieces') out.push(h('div', { class: 'sets' }, SETS.map(id => {
      const items = all.filter(item => item.set === id), got = items.filter(item => had.has(item.id)), face = got.at(-1) ?? items.find(item => seen.has(item.id));
      return h('button', { class: 'album-set' + (got.length === items.length ? ' whole' : ''), id: 'set-' + id, onclick: () => { app.sound.play('page'); this.set = id; app.refresh(); } }, face ? app.piece(face.id, got.length ? '' : 'shade') : h('span', { class: 'shot blank' }, '?'), h('b', {}, t('set.' + id)), h('small', {}, `${got.length} / ${items.length}`));
    })));
    else for (const group of finds?.groups ?? []) out.push(h('h3', {}, t('finds.' + group.id), h('small', {}, ` ${group.items.filter(item => item.count > 0).length} / ${group.items.length}`)), h('div', { class: 'finds' }, group.items.map(item => item.id && item.count > 0 ? h('span', { class: 'find', title: t('find.' + item.id) }, pic('find_' + item.id, 46), h('small', {}, t('find.' + item.id))) : h('span', { class: 'find blank' }, h('i', {}, '?')))));
    return out;
  }
  shelf(set, items, had, seen) {
    const { app } = this;
    return [h('h3', {}, t('set.' + set)), h('div', { class: 'wares' }, items.map(item => had.has(item.id) ? h('button', { class: 'ware', onclick: () => { const text = app.texts().pieces?.[item.id]; if (text) app.toast(text); } }, app.piece(item.id), h('b', {}, t('thing.' + item.id)), h('small', {}, t('c.rare.' + item.rarity)))
      : seen.has(item.id) ? h('div', { class: 'ware seen' }, app.piece(item.id, 'shade'), h('b', {}, t('thing.' + item.id)), h('small', {}, t('c.place.shop.' + item.shop))) : h('div', { class: 'ware unseen' }, h('span', { class: 'shot blank' }, '?'), h('b', {}, '· · ·'), h('small', {}, t('c.rare.' + item.rarity)))))];
  }

  // ---------- Vecinos ----------
  people() {
    const { app } = this, { village } = app.state(), met = village.friends.filter(one => one.met), rest = village.friends.length - met.length;
    return [h('div', { class: 'rows' }, met.map(one => h('div', { class: 'row friend' }, h('span', { class: 'face big' }, app.face(one.id)), h('span', { class: 'grow' }, h('b', {}, one.name), h('small', {}, has('c.who.' + one.id) ? t('c.who.' + one.id) : t('c.biome.' + one.biome)), h('span', { class: 'hearts', role: 'img', 'aria-label': t('c.hearts', one.hearts) }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < one.hearts ? 'on' : '' }))))))), rest > 0 && h('p', { class: 'small lead' }, t('c.people.rest', rest))];
  }

  // ---------- Cartas ----------
  mail() {
    const { app } = this, { letters } = app.cozy();
    return letters.length ? [h('div', { class: 'rows' }, [...letters].reverse().map(one => h('button', { class: 'row mail' + (one.read ? '' : ' new'), id: 'mail-' + one.id, onclick: () => app.letter(one.id) }, h('span', { class: 'face' }, app.face(one.who)), h('span', { class: 'grow' }, h('b', {}, app.who(one.who)), h('small', {}, day(one.at))), !one.read && pic('ui_letter', 30))))] : [h('p', { class: 'small lead' }, t('c.mail.none'))];
  }
}

/** El baúl: lo que no está puesto. De aquí sale a la casa o al jardín, o se vende. */
export class Trunk {
  constructor(app) { this.app = app; this.look = 'page'; this.tab = 'home'; this.spot = null; }
  enter(args) { this.tab = args?.tab ?? 'home'; this.spot = null; }
  page() {
    const { app } = this, { home, cozy } = app.state(), tab = id => h('button', { role: 'tab', id: 'trunk-' + id, 'aria-selected': String(this.tab === id), onclick: () => { app.sound.play('tap'); this.tab = id; this.spot = null; app.refresh(); } }, t('c.trunk.' + id));
    return { key: JSON.stringify([this.tab, this.spot, home.stock, cozy.garden]), tab: this.tab, title: t('c.nav.trunk'), tabs: h('div', { class: 'tabs', role: 'tablist' }, tab('home'), tab('garden')), body: () => this[this.tab]() };
  }
  get kept() { const { stock } = this.app.state().home; return this.app.rules.items.filter(item => stock[item.id] > 0); }
  home() {
    const { app } = this, { home } = app.state(), list = this.kept;
    return list.length ? [h('div', { class: 'wares' }, list.map(item => h('div', { class: 'ware' }, h('button', { class: 'pick', id: 'use-' + item.id, 'aria-label': t('c.trunk.put', t('thing.' + item.id)), onclick: () => app.decorate(item.id) }, app.piece(item.id), h('b', {}, t('thing.' + item.id)), home.stock[item.id] > 1 && h('i', { class: 'count' }, '×' + home.stock[item.id])), item.price > 0 && item.level < 99 && h('button', { class: 'sell', id: 'sell-' + item.id, onclick: () => this.sell(item) }, t('decor.sell'), drawing('goldSeed', 18), String(Math.floor(item.price * home.sellShare))))))] : [h('p', { class: 'small lead' }, t('c.trunk.none'))];
  }
  sell(item) { const { app } = this, seeds = Math.floor(item.price * app.state().home.sellShare); app.ask(t('decor.sell.title', t('thing.' + item.id)), t('decor.sell.detail', seeds), t('decor.sell'), () => { if (app.command('sellFurniture', { id: item.id }).ok) app.sound.play('coin'); }); }
  garden() {
    const { app } = this, { cozy } = app.state(), spots = Array.from({ length: cozy.spots }, (_, i) => cozy.garden[i] ?? null), list = this.kept.filter(item => item.outdoor), at = this.spot ?? Math.max(0, spots.indexOf(null));
    const put = (n, piece) => { const reply = app.cozyDo('putOut', piece ? { n, piece } : { n }); if (reply.ok) { app.sound.play('soft'); if (piece) { this.spot = null; app.close(); app.go('meadow'); } } };
    return [h('p', { class: 'small lead' }, t('c.trunk.garden.how')), h('div', { class: 'plots' }, spots.map((kind, n) => h('button', { class: 'place' + (n === at ? ' on' : ''), id: 'spot-' + n, 'aria-pressed': String(n === at), 'aria-label': kind ? t('thing.' + kind) : t('c.trunk.free'), onclick: () => { app.sound.play('tap'); this.spot = n; app.refresh(); } }, kind ? app.piece(kind) : h('i', {}, String(n + 1))))),
      spots[at] && h('button', { class: 'quiet wide', id: 'bring-in', onclick: () => put(at, null) }, t('c.trunk.in', t('thing.' + spots[at]))),
      list.length ? h('div', { class: 'wares' }, list.map(item => h('button', { class: 'ware', id: 'out-' + item.id, onclick: () => put(at, item.id) }, app.piece(item.id), h('b', {}, t('thing.' + item.id))))) : h('p', { class: 'small lead' }, t('c.trunk.garden.none'))];
  }
}

export class Settings {
  constructor(app) { this.app = app; }
  page() {
    const { app } = this, { save } = app.state(), s = save.settings, pet = app.pet(), change = patch => app.command('updateSettings', { settings: { ...s, ...patch } }, { silent: true });
    const flip = (id, key) => h('button', { class: 'row flip', id, role: 'switch', 'aria-checked': String(!!s[key]), onclick: () => change({ [key]: !s[key] }) }, h('span', { class: 'grow' }, t('settings.' + (key === 'hapticsEnabled' ? 'haptics' : key))), h('i', {}));
    const level = (key, name) => h('label', { class: 'row' }, h('span', { class: 'grow' }, t('settings.volume.' + name)), h('input', { type: 'range', min: 0, max: 100, value: Math.round(s[key] * 100), id: 'volume-' + name, onchange: event => change({ [key]: event.target.value / 100 }) }));
    const row = (id, text, action) => h('button', { class: 'row', id, onclick: action }, h('span', { class: 'grow' }, text));
    return { key: JSON.stringify([s, pet?.name, app.DEBUG]), title: t('settings.title'), body: () => [h('div', { class: 'rows' }, flip('sound', 'soundEnabled'), s.soundEnabled && [level('ambienceVolume', 'ambience'), level('effectsVolume', 'effects'), level('voiceVolume', 'voice')], flip('haptics', 'hapticsEnabled'), flip('motion', 'reduceMotion')),
      h('h3', {}, t('settings.game')), h('div', { class: 'rows' }, row('rename', t('settings.rename'), () => this.rename()), row('export', t('settings.export'), () => this.backup()), row('import', t('settings.import'), app.importBackup), row('earlier', t('recovery.earlier'), app.earlier), row('start-over', t('settings.reset'), () => app.ask(t('settings.reset'), t('settings.reset.confirm'), t('recovery.startOver'), app.startOver))),
      app.DEBUG && h('div', { class: 'rows' }, [['+1 h', 3600], ['+8 h', 28800], ['+1 día', 86400]].map(([label, seconds]) => row('t' + seconds, label, () => window.nido.travel(seconds))), row('rich', '+1000', () => app.command('debugGrantSeeds', { amount: 1000 }))),
      h('p', { class: 'small lead' }, t('settings.storage')), h('p', { class: 'small lead' }, t('c.about'))] };
  }
  rename() {
    const { app } = this, field = h('input', { type: 'text', maxlength: 24, value: app.name(), id: 'new-name', autocomplete: 'off', 'aria-label': t('settings.rename') }), root = document.getElementById('ask'), close = () => { root.hidden = true; root.replaceChildren(); };
    root.replaceChildren(h('div', { class: 'note', role: 'dialog', 'aria-label': t('settings.rename') }, h('h2', {}, t('settings.rename')), field, h('div', { class: 'answers' }, h('button', { class: 'quiet', onclick: close }, t('common.cancel')), h('button', { class: 'primary', id: 'rename-ok', onclick: () => { if (app.command('renamePet', { petName: field.value }).ok) close(); } }, t('common.ok'))))); root.hidden = false; field.focus();
  }
  async backup() {
    const { app } = this, reply = app.engine.call('export'); if (!reply.ok) return; const file = new File([reply.extra.text], 'nido-copia.json', { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (error) { if (error.name === 'AbortError') return; }
    const link = h('a', { href: URL.createObjectURL(file), download: file.name }); link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10000); app.toast(t('settings.export.done'));
  }
}
export { duration };
