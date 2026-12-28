// Colección: lo que trae de sus paseos y tareas. El motor dice qué hay y qué falta; de lo no visto solo se sabe lo raro que es y dónde aparece.
import { t, h, pic } from './ui.js';
import { DOING_ART } from './life.js';

const ART = { hunt: 'ui_social', forest: 'ui_acorn', beach: 'ui_shell', market: 'ui_bag' };
export const findArt = (id, size) => pic('find_' + id, size);
/** Regalos guardados en un aviso: «clase cosa cantidad», separados por comas. */
export const giftList = text => (text ? text.split(',') : []).map(part => { const [kind, what, amount] = part.split(' '); return { kind, what, amount: Number(amount) }; });

export class Finds {
  /** `app`: { state(), refresh(), tapSound(), reveal(title, name, art, detail), thing(kind), date(at) } */
  constructor(app) { this.app = app; this.shown = null; }
  get finds() { return this.app.state().finds; }

  key() { return JSON.stringify([this.finds, this.shown]); }
  body() {
    const all = this.finds;
    return [h('div', { class: 'album-top' }, h('b', {}, t('finds.count', all.got, all.total)), h('div', { class: 'meter gold' }, h('i', { style: `width:${all.got / all.total * 100}%` })), h('p', { class: 'note' }, t('finds.how'))),
      ...all.groups.map(group => this.group(group))];
  }
  group(group) {
    return h('section', { class: 'block finds' + (group.done ? ' done' : '') + (group.season && !group.open ? ' away' : ''), id: 'finds-' + group.id }, h('div', { class: 'line' }, group.season && pic('season_' + group.season, 30), h('h3', { class: 'grow' }, t('finds.' + group.id)), group.season && !group.done && h('small', { class: 'when' }, group.open ? t('finds.season.open') : t('finds.season.closed', t('season.in.' + group.season))), h('span', { class: 'tally' }, `${group.got}/${group.items.length}`)),
      h('div', { class: 'cases' }, group.items.map(item => this.item(group, item))),
      h('div', { class: 'where' }, group.from.map(id => pic(ART[id] ?? DOING_ART[id], 26)), h('small', { class: 'grow' }, t(`finds.${group.id}.from`))),
      h('div', { class: 'where goal' }, this.app.thing(group.prize), h('small', { class: 'grow' }, group.done ? t('finds.done', t('craft.' + group.craft).toLowerCase(), Math.round(this.finds.masteryBonus * 100)) : t('finds.prize', t('thing.' + group.prize), t('craft.' + group.craft).toLowerCase(), Math.round(this.finds.masteryBonus * 100)))));
  }
  item(group, item) {
    const rare = t('rarity.' + item.rarity);
    if (!item.id) return h('span', { class: 'case r' + item.rarity, role: 'img', 'aria-label': t('finds.unknown', rare) }, h('i', {}, '?'), h('small', {}, rare));
    const name = t('find.' + item.id);
    return h('button', { class: 'case got r' + item.rarity, id: 'find-' + item.id, 'aria-label': `${name}. ${rare}`, onclick: () => { this.app.tapSound(); this.app.reveal(rare, name, findArt(item.id, 132), [t('finds.first', this.app.date(item.at)), item.count > 1 && t('finds.times', item.count)].filter(Boolean).join(' · '), 'r' + item.rarity); } },
      findArt(item.id, 62), h('small', {}, name), item.count > 1 && h('em', {}, '×' + item.count));
  }

  toast(event) {
    if (event.t === 'found') return { text: t(event.first ? 'finds.new' : 'finds.again', t('find.' + event.id), event.seeds), art: 'find_' + event.id };
    if (event.t === 'findGroupDone') return { text: t('finds.group', t('finds.' + event.id)) };
    return null;
  }
}
