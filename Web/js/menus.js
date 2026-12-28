// Los tres menús de la casa: Camino (cómo crece y qué hacer hoy), Casa (qué hay en marcha) y Álbum (lo que queda guardado).
// Qué conviene hacer y qué puede hacerse ya lo decide el motor (`state.guide`); aquí se dibuja y se abre la pantalla que toca.
import { t, h, has, drawing, duration, pic, icon } from './ui.js';
import { doingText, NEED_ART } from './life.js';

const CARE = { feed: 'food', water: 'water', caress: 'hand', play: 'yarn', bath: 'bath', toilet: 'toilet', sleep: 'sleep', rest: 'sleep', clean: 'clean', clinic: 'clinic' };
const ZONES = [['home', 'sleep'], ['kitchen', 'meal'], ['care', 'bath'], ['garden', 'garden']];
const percent = part => Math.round(Math.min(1, Math.max(0, part)) * 100);
const bar = (part, kind = '') => h('div', { class: 'meter ' + kind }, h('i', { style: `width:${percent(part)}%` }));

export class Menus {
  /** `app`: lo que sabe hacer la pantalla principal (órdenes, abrir hojas, retratos, nombres de las tareas). */
  constructor(app) { this.app = app; this.all = { grow: false, week: false }; this.album = null; }
  get state() { return this.app.state(); }

  // ---------- La tarjeta «qué hacer ahora» ----------

  /** Texto, dibujo y acción del paso que propone el motor. */
  step() {
    const guide = this.state.guide, s = guide?.step; if (!s) return null;
    const crop = s.crop ? t('crop.' + s.crop).toLowerCase() : '', left = s.secondsLeft == null ? '' : duration(s.secondsLeft), count = s.target > 1 && s.progress != null ? `${s.progress}/${s.target}` : '';
    switch (s.kind) {
      case 'need': return { tone: s.urgent ? 'urgent' : 'need', label: t(s.urgent ? 'guide.urgent' : 'guide.need'), text: t('guide.need.' + s.care), art: drawing(CARE[s.care], 42), go: () => this.app.care(s.care) };
      case 'claim': return { tone: 'prize', label: t('guide.prize'), text: this.app.goalText(s.metric, s.target), art: this.app.goalArt(s.metric, 42), button: t('goals.claim'), go: () => this.app.command('claimQuest', { id: s.quest }) };
      case 'plot': return { tone: 'garden', label: t('life.tab.garden'), text: t('guide.plot.' + s.chore, crop), art: pic(NEED_ART[s.chore], 42), go: () => this.app.plot(s.plot) };
      case 'task': return { tone: 'grow', label: t('guide.grow'), text: this.app.goalText(s.metric, s.target), count, art: this.app.goalArt(s.metric, 42), go: () => this.app.act(s.metric) };
      case 'quest': return { tone: 'today', label: t('guide.today'), text: this.app.goalText(s.metric, s.target), count, art: this.app.goalArt(s.metric, 42), go: () => this.app.act(s.metric) };
      case 'waitCrop': return { calm: true, label: t('guide.calm'), text: t('guide.crop', crop, left), art: pic('ui_garden', 42) };
      case 'waitGrow': return { calm: true, label: t('guide.calm'), text: t('guide.grows', left), art: drawing('leaf', 42) };
      case 'asleep': return { calm: true, label: t('guide.calm'), text: t('guide.asleep'), art: drawing('sleep', 42) };
      default: return { calm: true, label: t('guide.calm'), text: t('guide.free'), art: drawing('care', 42) };
    }
  }

  card(node) {
    const s = this.step(); if (!s) { node.hidden = true; return; }
    const key = [s.label, s.text, s.count, s.tone, !!s.calm, document.documentElement.lang].join('|');
    if (node.dataset.key === key) return;
    node.dataset.key = key; node.className = 'guide to-' + (s.calm ? 'rest' : s.tone);
    node.replaceChildren(h('button', { id: 'guide-go', onclick: () => { this.app.tapSound(); s.calm ? this.app.open('path') : s.go(); } }, s.art,
      h('span', { class: 'grow' }, h('small', {}, s.label, s.count && h('em', {}, s.count)), h('b', {}, s.text)), s.calm ? h('span', { class: 'more' }, icon('right')) : h('span', { class: 'go' }, s.button ?? t('guide.do'))));
  }

  // ---------- Camino ----------

  path() {
    const { goals, guide, snapshot } = this.state, g = goals.growth, all = this.all;
    const left = snapshot.nextStage ? duration(guide.secondsLeft ?? 0) : '', soon = duration(goals.secondsToNextDay), next = snapshot.nextStage && t('stage.' + snapshot.nextStage).toLowerCase();
    return { title: t('path.title'), key: JSON.stringify([snapshot.level, percent(snapshot.levelProgress), g, guide.stage, guide.when, percent(guide.lived), percent(guide.aged), left, soon, goals.starter, goals.daily, goals.weekly, all]), body: () => {
      const tasks = [...(g?.tasks ?? [])].sort((a, b) => a.done - b.done || (guide.when[b.metric] === 'now') - (guide.when[a.metric] === 'now') || b.progress / b.target - a.progress / a.target);
      const ready = tasks.filter(item => !item.done && guide.when[item.metric] === 'now' && this.app.leads(item.metric)).slice(0, 3), shown = all.grow ? tasks : ready, enough = g && g.done >= g.need;
      const starter = goals.starter.filter(item => !item.claimed), claim = item => item.completed && !item.claimed;
      const today = [...starter, ...goals.daily, ...goals.weekly.filter(item => claim(item) && !all.week)].sort((a, b) => claim(b) - claim(a) || a.claimed - b.claimed);
      const more = (id, key, count) => h('button', { class: 'more-row', id: 'more-' + id, 'aria-expanded': String(all[id]), onclick: () => { all[id] = !all[id]; this.app.refresh(); } }, all[id] ? t('path.less') : t(key, count));
      return [
        this.stages(guide),
        !g ? h('p', { class: 'note' }, t('growth.last')) : h('section', { class: 'block' }, h('h3', {}, t('growth.title', next)),
          h('div', { class: 'way' }, drawing('care', 34), h('div', { class: 'grow' }, h('div', { class: 'line' }, h('b', {}, t('path.lived')), h('span', { id: 'growth-count' }, enough ? t('path.full') : t('path.lived.count', g.done, g.need))), bar(enough ? 1 : guide.lived))),
          h('div', { class: 'way' }, drawing('wake', 34), h('div', { class: 'grow' }, h('div', { class: 'line' }, h('b', {}, t('path.time')), h('span', {}, guide.aged >= 1 ? t('path.full') : t('path.time.left', left))), bar(guide.aged, 'gold'))),
          h('p', { class: 'note' }, t('path.how'))),
        this.levels(),
        g && !enough && h('section', { class: 'block' }, h('h3', {}, t('path.now')), ...shown.map(item => this.task(item)), !shown.length && h('p', { class: 'note' }, t('path.now.none')), more('grow', 'path.all', tasks.length)),
        g && enough && h('section', { class: 'block' }, h('p', { class: 'note' }, t('path.enough')), all.grow && tasks.map(item => this.task(item)), more('grow', 'path.all', tasks.length)),
        h('section', { class: 'block' }, h('div', { class: 'line' }, h('h3', {}, t('path.today')), h('small', {}, t('path.today.new', soon))), h('p', { class: 'note' }, t('path.today.how')), ...today.map(item => this.quest(item)),
          all.week && h('h3', {}, t('goals.weekly')), ...(all.week ? goals.weekly.map(item => this.quest(item)) : []), more('week', 'path.week', goals.weekly.length)),
      ];
    } };
  }

  stages(guide) {
    const at = guide.stages.indexOf(guide.stage);
    return h('ol', { class: 'stages', 'aria-label': t('path.stages', t('stage.' + guide.stage), at + 1, guide.stages.length) }, guide.stages.map((id, i) => h('li', { class: i < at ? 'past' : i === at ? 'here' : '', 'aria-current': i === at ? 'step' : null },
      h('span', { class: 'bead', style: i === at ? `--p:${percent(guide.whole)}` : null }, i === at ? h('span', {}, this.app.portrait()) : i < at ? '✓' : ''), h('small', {}, i === at || i === at + 1 ? t('stage.' + id) : ''))));
  }

  /** Una tarea y, a la derecha, lo que se puede hacer con ella: ir, esperar o mirar. */
  task(item) {
    const when = this.state.guide.when[item.metric], hint = item.done ? null : when === 'now' && item.metric !== 'quests' ? null : t(has('when.' + item.metric) ? 'when.' + item.metric : 'when.later');
    return h('div', { class: 'row quest' + (item.done ? ' claimed' : ''), id: 'growth-' + item.metric }, this.app.goalArt(item.metric, 40), h('span', { class: 'grow' }, this.app.goalText(item.metric, item.target), hint && h('small', {}, hint),
      !item.done && item.target > 1 && h('div', { class: 'with' }, bar(item.progress / item.target), h('small', {}, `${item.progress}/${item.target}`))), item.done ? h('b', { class: 'tick', 'aria-label': t('growth.enough') }, '✓') : this.goButton(item, when));
  }

  quest(item) {
    const when = this.state.guide.when[item.metric];
    return h('div', { class: 'row quest' + (item.claimed ? ' claimed' : ''), id: 'quest-' + item.id.replaceAll('.', '-') }, this.app.goalArt(item.metric, 40),
      h('span', { class: 'grow' }, this.app.goalText(item.metric, item.target), !item.claimed && h('small', { class: 'prize' }, t('goals.reward', item.seeds, item.xp)), !item.completed && when !== 'now' && h('small', {}, t(has('when.' + item.metric) ? 'when.' + item.metric : 'when.later')),
        !item.completed && item.target > 1 && h('div', { class: 'with' }, bar(item.progress / item.target), h('small', {}, `${item.progress}/${item.target}`))),
      item.claimed ? h('b', { class: 'tick', 'aria-label': t('goals.claimed') }, '✓') : item.completed ? h('button', { class: 'price claim', onclick: () => this.app.command('claimQuest', { id: item.id }) }, t('goals.claim')) : this.goButton(item, when));
  }

  goButton(item, when) {
    if (when === 'later' || !this.app.leads(item.metric)) return null;
    return h('button', { class: 'price ' + (when === 'now' ? 'claim' : ''), 'aria-label': t(when === 'now' ? 'guide.do' : 'guide.see') + ': ' + this.app.goalText(item.metric, item.target), onclick: () => this.app.act(item.metric) }, t(when === 'now' ? 'guide.do' : 'guide.see'));
  }

  // ---------- Casa ----------

  home() {
    const { life } = this.state, doing = life?.doing, ripe = life?.plots.filter(plot => plot.stage === 'ripe').length ?? 0, waiting = life?.plots.filter(plot => plot.stage !== 'ripe' && plot.chore).length ?? 0;
    const first = life?.plots.filter(plot => plot.crop && plot.secondsLeft != null && plot.stage !== 'ripe').sort((a, b) => a.secondsLeft - b.secondsLeft)[0], work = life?.projects.find(item => item.current), cooked = life?.recipes.filter(item => item.times).length ?? 0;
    const garden = ripe ? t('home.ripe', ripe) : waiting ? t('home.waiting', waiting) : first ? t('home.next', t('crop.' + first.crop), duration(first.secondsLeft)) : t('home.empty');
    const site = !work ? t('home.works.all') : work.phase ? t('home.works.now', t('project.' + work.id), work.done, work.sessions) : t('home.works.want', t('project.' + work.id));
    const house = this.state.home, building = house?.workLevel;
    return { title: t('home.title'), key: JSON.stringify([garden, site, cooked, doing?.id, doing?.what, house && [house.level, house.charm, house.stars, building, house.next?.ready, building && duration(house.workLeft)]]), body: () => [
      house && h('section', { class: 'dwell' }, h('button', { class: 'dwell-level', id: 'tile-house', onclick: () => { this.app.tapSound(); this.app.open('house'); } }, h('span', { class: 'lv big' }, String(house.level)),
        h('span', { class: 'grow' }, h('b', {}, t('house.level', house.level)), h('small', {}, building ? t('house.building.left', duration(house.workLeft)) : house.next?.ready ? t('house.ready') : t('house.summary', house.charm, house.stars)), building ? bar(1 - house.workLeft / house.workTotal, 'gold') : house.next && bar(house.charm / house.next.charm)), icon('right')),
        h('button', { class: 'primary', id: 'decorate', onclick: () => this.app.decorate() }, t('house.decorate'))),
      doing && h('div', { class: 'now' }, h('span', {}, pic(this.app.doingArt(doing.id), 52, 'leaf')), h('div', {}, h('small', {}, t('life.now')), h('b', {}, doingText(doing)))),
      life && h('div', { class: 'hub' }, this.tile('garden', pic(ripe ? 'ui_harvest' : 'ui_garden', 80), t('life.tab.garden'), garden, () => this.app.life('garden'), ripe || waiting),
        this.tile('works', pic('tool_hammer', 74), t('life.tab.works'), site, () => this.app.life('works')),
        this.tile('kitchen', pic('tool_spoon', 74), t('life.tab.kitchen'), t('home.dishes', cooked, life.recipes.length), () => this.app.life('kitchen')),
        this.tile('pantry', drawing('meal', 74), t('home.pantry'), t('home.pantry.detail', this.state.foods.length), () => this.app.open('food'))),
      h('h3', {}, t('home.look')), h('div', { class: 'zones' }, ZONES.map(([id, art]) => h('button', { id: 'go-' + id, onclick: () => this.app.look(id) }, drawing(art, 38), h('span', {}, t('place.' + id))))),
    ] };
  }

  /** Niveles de la casa: qué falta para la siguiente obra, qué trae y qué tal está cada estancia. */
  house() {
    const house = this.state.home, next = house.next, wallet = this.state.save.wallet.seeds, stuff = this.state.life?.materials ?? {}, building = house.workLevel, back = () => { this.app.tapSound(); this.app.open('home'); };
    const need = (id, art, label, have, want) => h('div', { class: 'ask-row' + (have >= want ? ' met' : ''), id: 'house-need-' + id }, art, h('span', { class: 'grow' }, h('span', { class: 'line' }, h('b', {}, label), h('span', {}, have >= want ? '✓' : `${Math.min(have, want)}/${want}`)), bar(have / want, have >= want ? '' : 'gold')));
    const star = n => h('span', { class: 'stars5', 'aria-label': t('house.stars', n) }, ...Array.from({ length: 5 }, (_, i) => h('i', { class: i < n ? 'on' : '' }, '★')));
    return { title: t('house.title'), back, key: JSON.stringify([house.level, house.charm, house.rooms, wallet, stuff, building, building && duration(house.workLeft), document.documentElement.lang]), body: () => [
      h('div', { class: 'house-top' }, h('span', { class: 'lv big' }, String(house.level)), h('div', { class: 'grow' }, h('b', {}, t('house.level.of', house.level, house.levels)), h('small', {}, t('house.size', house.plan.cols, house.plan.rows, house.pieces, house.maxPieces))), h('button', { class: 'primary', id: 'decorate', onclick: () => this.app.decorate() }, t('house.decorate'))),
      building && h('section', { class: 'block work now' }, pic('tool_hammer', 56), h('div', { class: 'grow' }, h('b', {}, t('house.building', building)), h('small', {}, t('house.building.left', duration(house.workLeft))), bar(1 - house.workLeft / house.workTotal, 'gold'))),
      next && !building && h('section', { class: 'block' }, h('h3', {}, t('house.next', next.level)), h('p', { class: 'note' }, t('house.next.how')),
        need('charm', drawing('flower', 36), t('house.charm'), house.charm, next.charm), need('stars', h('span', { class: 'bigstar' }, '★'), t('house.roomStars'), house.stars, next.stars), need('seeds', drawing('goldSeed', 36), t('house.seeds'), wallet, next.seeds),
        ...Object.entries(next.materials).map(([id, n]) => need(id, pic('mat_' + id, 36), t('material.' + id), stuff[id] ?? 0, n)),
        h('button', { class: 'primary wide', id: 'house-grow', disabled: !next.ready, onclick: () => { this.app.command('growHome'); } }, t('house.grow', duration(next.hours * 3600)))),
      next && h('section', { class: 'block' }, h('h3', {}, t('house.brings')), h('p', { class: 'note' }, next.cols * next.rows > house.plan.cols * house.plan.rows ? t('house.brings.size', next.cols, next.rows, next.pieces) : t('house.brings.pieces', next.pieces)),
        next.unlocks.length > 0 && h('div', { class: 'gifts' }, next.unlocks.map(id => h('figure', {}, this.thing(id.replace(/^(floor|paper)\./, '$1_')), h('figcaption', {}, t(/^(floor|paper)\./.test(id) ? id : 'thing.' + id)))))),
      !next && h('p', { class: 'note' }, t('house.top')),
      h('section', { class: 'block' }, h('h3', {}, t('house.rooms')), h('p', { class: 'note' }, t('house.rooms.how')), ...house.rooms.map(room => h('details', { class: 'room', id: 'room-' + room.id, name: 'room' }, h('summary', {}, h('b', { class: 'grow' }, t('room.' + room.id)), star(room.stars)), h('div', {},
        room.charm > 0 && room.next && bar(room.charm / room.next), h('small', {}, room.charm ? (room.next ? t('house.room.next', Math.round(room.charm), Math.round(room.next)) : t('house.room.max')) + (room.shared ? ' ' + t('house.room.shared') : '') : t('room.' + room.id + '.need')), room.stars > 0 && h('small', { class: 'gives' }, t('room.' + room.id + '.gives', Math.round(room.stars * house.perStar * 100))))))),
    ] };
  }
  /** Foto de una pieza de la casa. */
  thing(name) { const canvas = h('canvas', { class: 'thing' }); (this.queue ??= []).push([name, canvas]); if (this.queue.length === 1) setTimeout(() => this.app.snap(this.queue.splice(0)), 30); return canvas; }

  tile(id, art, title, detail, open, news = false) { return h('button', { class: 'tile-card' + (news ? ' news' : ''), id: 'tile-' + id, onclick: () => { this.app.tapSound(); open(); } }, art, h('b', {}, title), h('small', {}, detail)); }

  /** Lo que llega con el siguiente nivel y cuánto falta. */
  levels() {
    const { snapshot, nextLevelGifts } = this.state; if (!nextLevelGifts?.length) return null;
    return h('section', { class: 'block levels' }, h('div', { class: 'line' }, h('h3', {}, t('level.next', snapshot.level + 1)), h('span', { class: 'tally' }, `${snapshot.xpIntoLevel}/${snapshot.xpNeeded} XP`)), bar(snapshot.levelProgress, 'gold'),
      h('div', { class: 'gifts' }, nextLevelGifts.map(gift => h('figure', {}, this.app.goods(gift, 52), h('figcaption', {}, this.app.goodsName(gift))))));
  }

  // ---------- Álbum ----------

  albumPage() {
    const { goals, life, save } = this.state, page = goals ? this.album : 'diary', back = goals ? () => { this.app.tapSound(); this.album = null; this.app.refresh(); } : null;
    if (page) { const inside = { medals: this.app.medals, diary: this.app.diary, finds: this.app.finds }[page](); return { title: t({ medals: 'goals.medals', diary: 'journal.title', finds: 'finds.title' }[page]), back, key: page + inside.key, body: inside.body }; }
    const earned = goals.medals.reduce((sum, item) => sum + item.tier, 0), total = goals.medals.reduce((sum, item) => sum + item.tiers, 0), art = life?.artworks.length ?? 0, painted = art ? life.artworks.at(-1).number : 0;
    return { title: t('album.title'), key: JSON.stringify([earned, painted, save.journal.length, this.state.finds?.got]), body: () => [h('p', { class: 'note' }, t('album.how')), h('div', { class: 'hub' },
      this.state.finds && this.tile('finds', pic('find_shell_fan', 74), t('finds.title'), t('album.medals', this.state.finds.got, this.state.finds.total), () => { this.album = 'finds'; this.app.refresh(); }),
      this.tile('medals', h('span', { class: 'medal g3' }, drawing('care', 40)), t('goals.medals'), t('album.medals', earned, total), () => { this.album = 'medals'; this.app.refresh(); }),
      life && this.tile('art', pic('set_easel', 74), t('life.tab.art'), t('album.art', painted), () => this.app.life('art')),
      this.tile('diary', drawing('book', 74), t('journal.title'), t('album.diary', save.journal.length), () => { this.album = 'diary'; this.app.refresh(); }))] };
  }
}
