// La ficha: se abre al tocar su nombre. Cómo está (y qué le hará falta), qué sabe hacer y cómo es.
// Los números, las previsiones y el carácter los calcula el motor (`state.profile`, `state.skills`, `state.habits`); aquí se dibujan.
import { t, h, pic, duration } from './ui.js';
import { CRAFT_ART, DOING_ART } from './life.js';

const NEEDS = { satiety: 'ui_food', hydration: 'ui_water', energy: 'ui_sleep', bathroom: 'ui_toilet', hygiene: 'ui_bath', health: 'ui_health', happiness: 'ui_care', social: 'ui_social', stimulation: 'ui_yarn', comfort: 'ui_comfort' };
const GROUPS = [['body', ['satiety', 'hydration', 'energy', 'bathroom', 'hygiene', 'health']], ['mind', ['happiness', 'social', 'stimulation', 'comfort']]];
const SKILLS = { athletics: 'skill_athletics', logic: 'skill_logic', sociability: 'ui_hand', selfCare: 'skill_selfCare', order: 'skill_order' };
const HABITS = { drink: 'ui_water', eat: 'ui_food', tidy: 'ui_clean', brush: 'ui_brush', toilet: 'ui_toilet' };
const TRAITS = { sociability: 'trait_sociability', curiosity: 'ui_magnifier', vigor: 'trait_vigor', creativity: 'trait_creativity', patience: 'trait_patience', courage: 'trait_courage', independence: 'trait_independence', order: 'skill_order',
  sensitivity: 'trait_sensitivity', perseverance: 'trait_perseverance', empathy: 'trait_empathy', humor: 'trait_humor', exploration: 'trait_exploration', nature: 'ui_leaf' };
const SOULS = { curious: 'curiosity', calm: 'patience', joker: 'humor', protector: 'courage', artist: 'creativity', adventurer: 'courage', dreamer: 'sensitivity', active: 'vigor', methodical: 'order', sociable: 'sociability', shy: 'sensitivity', explorer: 'exploration', tender: 'empathy', tenacious: 'perseverance' };
/** Qué ejercita cada habilidad: dibujo y a dónde lleva. */
const PRACTICE = { play: ['ui_play', app => app.care('play')], rainGame: ['ui_rain', app => app.open('games')], rhythm: ['ui_lamp', app => app.open('games')], fishing: ['ui_fish_rayado', app => app.open('games')], cooking: ['ui_pot', app => app.open('games')], choir: ['ui_frog', app => app.open('games')], puzzle: ['ui_cards', app => app.open('games')], caress: ['ui_hand', app => app.care('caress')], bath: ['ui_bath', app => app.care('bath')],
  brush: ['ui_brush', app => app.open('clinic')], checkup: ['ui_stethoscope', app => app.open('clinic')], treatment: ['ui_clinic', app => app.open('clinic')], clean: ['ui_clean', app => app.care('clean')], toilet: ['ui_toilet', app => app.care('toilet')], bedtime: ['ui_sleep', app => app.care('sleep')] };
const STORY = [['meals', 'ui_food'], ['caresses', 'ui_hand'], ['plays', 'ui_play'], ['baths', 'ui_bath'], ['games', 'ui_cards'], ['harvests', 'ui_harvest']];
const TABS = [['state', 'ui_health'], ['skills', 'skill_logic'], ['self', 'trait_sociability']];
const percent = part => Math.round(Math.min(1, Math.max(0, part)) * 100);
const bar = (part, kind = '') => h('div', { class: 'meter ' + kind }, h('i', { style: `width:${percent(part)}%` }));

export class Profile {
  /** `app`: lo que sabe hacer la pantalla principal (órdenes, abrir hojas, retrato, refrescar). */
  constructor(app) { this.app = app; this.reset(); }
  get state() { return this.app.state(); }
  reset(tab = 'state') { this.tab = tab; this.open = null; this.skill = null; this.all = false; }
  /** Abre o cierra el detalle de una ficha. */
  toggle(id) { this.app.tapSound(); this.open = this.open === id ? null : id; this.app.refresh(); if (this.open) document.querySelector('#sheet .detail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  /** Cambia de página: se empieza a leer por arriba y al volver se sigue donde se estaba. */
  turn(change) { this.app.tapSound(); const body = () => document.querySelector('#sheet .body'), from = body()?.scrollTop ?? 0, inside = this.skill; change(); this.app.refresh(); if (body()) body().scrollTop = inside && !this.skill ? this.left ?? 0 : 0; if (!inside) this.left = from; }

  page() {
    const { profile, skills } = this.state, name = this.state.save.pet.name;
    if (!profile) return { title: name, key: 'none', body: () => [] };
    const skill = this.tab === 'skills' && this.skill && skills.skills.find(item => item.id === this.skill);
    if (skill) return { title: t('skill.' + skill.id), back: () => this.turn(() => { this.skill = null; }), key: 'skill' + JSON.stringify([skill.id, skill.level, skill.points, skill.tired, percent(skill.today), skill.talents.map(item => [item.chosen, item.secondsLeft > 0 && duration(item.secondsLeft)])]), body: () => this.skillPage(skill) };
    const page = { state: () => this.now(profile), skills: () => this.knows(), self: () => this.nature(profile) }[this.tab]();
    return { title: name, key: JSON.stringify([this.tab, this.open, this.all, this.heroKey(profile), skills.openSlots, page.key]), body: () => [this.hero(profile), this.tabs(), ...page.body()] };
  }

  // ---------- Cabecera ----------

  heroKey(p) { const s = this.state.snapshot; return [s.mood, s.level, percent(s.levelProgress), p.bondStep, percent(p.bondPart), p.daysTogether, this.state.save.pet.stage, this.state.save.pet.formID]; }
  hero(p) {
    const s = this.state.snapshot, pet = this.state.save.pet;
    const hearts = [...Array(p.bondSteps).keys()].map(i => i < p.bondStep ? 1 : i === p.bondStep ? Math.max(p.bondPart, i === p.bondSteps - 1 ? 1 : 0) : 0);
    return h('section', { class: 'hero' },
      h('div', { class: 'ring gold', style: `--p:${percent(s.levelProgress)}`, role: 'img', 'aria-label': `${t('hud.level', s.level)}, ${s.xpIntoLevel}/${s.xpNeeded} XP` }, h('span', {}, this.app.portrait()), h('b', { class: 'lv' }, String(s.level))),
      h('div', { class: 'grow' }, h('small', {}, t('stage.' + pet.stage) + ' · ' + t('profile.day', p.daysTogether)), h('b', { class: 'mood' }, this.app.mood()),
        h('div', { class: 'hearts', role: 'img', 'aria-label': `${t('needs.bond')}: ${t('bond.' + s.bondTier)}` }, hearts.map(part => h('span', { style: `--f:${percent(part)}%` }, pic('ui_care', 26), pic('ui_care', 26)))),
        h('small', {}, t('bond.' + s.bondTier))));
  }
  tabs() {
    return h('div', { class: 'tabs pics', role: 'tablist' }, TABS.map(([id, art]) => h('button', { role: 'tab', id: 'tab-' + id, class: id === 'skills' && this.state.skills.openSlots ? 'news' : '', 'aria-selected': String(this.tab === id),
      onclick: () => this.turn(() => { this.tab = id; this.open = null; }) }, pic(art, 34), h('span', {}, t('profile.tab.' + id)))));
  }

  // ---------- Cómo está ----------

  /** Lo que se dice bajo cada medidor: cuánto falta, si está subiendo o si ya toca. */
  when(need) {
    if (['critical', 'low', 'attention'].includes(need.band)) return need.trend === 'up' ? t('profile.rising') : t('profile.now.' + need.band);
    return need.trend === 'up' ? t('profile.rising') : need.secondsToNeed == null ? t('profile.calm') : t('profile.in', this.soon(need.secondsToNeed));
  }
  /** Previsión redondeada: es una estimación, no una cuenta atrás. */
  soon(seconds) { return seconds < 3600 ? t('profile.minutes', Math.max(5, Math.round(seconds / 300) * 5)) : t('profile.hours', Math.round(seconds / 3600)); }
  care(id) { return id === 'health' ? this.app.open('clinic') : this.app.care(this.need(id).care); }
  need(id) { return this.state.profile.needs.find(item => item.id === id); }

  now(p) {
    const sick = this.state.snapshot.suggestion === 'clinic', pet = this.state.save.pet, asleep = pet.sleep.isAsleep;
    return { key: [sick, asleep, p.next, p.pressing, p.needs.map(item => [item.value, item.band, item.trend, this.when(item)]), pet.gut?.log?.at(-1)?.at, Math.round(pet.toiletTraining)], body: () => {
      const next = p.next && this.need(p.next);
      return [
        sick ? this.focus('urgent', 'ui_clinic', t('clinic.unwell'), t('clinic.title'), t('guide.do'), () => this.app.open('clinic'), 'needs-clinic')
          : p.pressing ? this.focus(['low', 'critical'].includes(next.band) ? 'urgent' : 'need', NEEDS[next.id], t('profile.need.' + next.id), t('profile.now.' + next.band), t(`profile.do.${next.id === 'health' ? 'clinic' : next.care}`), () => this.care(next.id), 'needs-next')
          : this.focus('fine', asleep ? 'ui_sleep' : 'ui_care', t(asleep ? 'mood.asleep' : 'profile.fine'), !asleep && next ? t('profile.next', t('profile.verb.' + next.id), this.soon(next.secondsToNeed)) : t('profile.fine.none')),
        ...GROUPS.flatMap(([group, ids]) => [h('h3', {}, t('profile.group.' + group)), h('div', { class: 'dials' }, ids.flatMap(id => {
          const need = this.need(id), open = this.open === id;
          return [h('button', { class: `dial ${need.band}${open ? ' open' : ''}${need.trend === 'up' ? ' up' : ''}`, id: 'need-' + id, 'aria-expanded': String(open), 'aria-label': `${t('need.' + id)}: ${t('band.' + need.band)}, ${need.value} %`, onclick: () => this.toggle(id) },
            h('span', { class: 'gauge', style: `--p:${need.value}` }, pic(NEEDS[id], 42)), h('b', {}, t('need.' + id)), h('small', {}, this.when(need))), open && this.needDetail(need)];
        }))]),
      ];
    } };
  }
  focus(tone, art, title, detail, label, go, id) {
    return h('section', { class: 'focus to-' + tone, id: id ?? 'needs-fine', onclick: go }, pic(art, 62), h('div', { class: 'grow' }, h('b', {}, title), h('small', {}, detail)), go && h('button', { class: 'price claim' }, label));
  }
  needDetail(need) {
    const id = need.id, pet = this.state.save.pet, log = id === 'bathroom' ? (pet.gut?.log ?? []).slice(-3).reverse() : [], goal = this.state.toiletGoal, trained = pet.toiletTraining >= goal;
    return h('div', { class: 'detail', id: 'detail-' + id }, h('div', { class: 'line' }, h('b', {}, `${t('need.' + id)}: ${t('band.' + need.band).toLowerCase()}`), h('span', {}, need.value + ' %')), h('p', {}, t('profile.how.' + id)),
      id === 'bathroom' && h('div', { class: 'learn', id: 'toilet-training' }, h('small', {}, trained ? t('toilet.learned') : t('toilet.training') + '. ' + t('toilet.how')), !trained && bar(pet.toiletTraining / goal, 'gold')),
      log.map(item => h('small', { class: 'stool' }, pic(item.inToilet ? 'ui_toilet' : 'ui_clean', 24), `${t(item.kind === 'puddle' ? 'toilet.pee' : 'toilet.' + item.stool)}, ${t(item.inToilet ? 'toilet.in' : 'toilet.out')} · ${this.app.date(item.at)}`)),
      h('button', { class: 'chip main', id: 'do-' + id, onclick: () => this.care(id) }, pic(id === 'health' ? 'ui_clinic' : NEEDS[id], 26), t(`profile.do.${id === 'health' ? 'clinic' : need.care}`)));
  }

  // ---------- Qué sabe ----------

  knows() {
    const { skills, habits, life } = this.state;
    return { key: [skills.skills.map(item => [item.level, item.points, item.tired, item.favorite, this.owed(item)]), habits, life?.crafts], body: () => {
      const owed = skills.skills.find(item => this.owed(item));
      return [
        owed && this.focus('prize', SKILLS[owed.id], t('profile.talent'), t('skill.' + owed.id), t('profile.pick'), () => this.turn(() => { this.skill = owed.id; }), 'talent-owed'),
        h('h3', {}, t('skills.title')), h('p', { class: 'note' }, t('profile.skills.how')),
        h('div', { class: 'hub' }, skills.skills.map(item => h('button', { class: 'tile-card skill' + (this.owed(item) ? ' news' : ''), id: 'skill-' + item.id, 'aria-label': `${t('skill.' + item.id)}, ${t('skills.level', item.level, item.maxLevel)}`, onclick: () => this.turn(() => { this.skill = item.id; }) },
          h('span', { class: 'emblem' }, pic(SKILLS[item.id], 72), h('b', { class: 'lv' }, String(item.level))), h('b', {}, t('skill.' + item.id)), item.level < item.maxLevel && bar(item.points / item.needed, 'gold'), h('small', {}, item.tired ? t('profile.enough') : item.favorite ? t('skills.favorite') : t('profile.points', item.points, item.needed))))),
        h('h3', {}, t('habit.title')), h('p', { class: 'note' }, t('habit.detail')),
        h('div', { class: 'habits' }, habits.map(item => {
          const locked = !item.learned && (item.needsStage || item.needsBond), steps = Math.min(10, item.steps), done = Math.round(item.practice / item.steps * steps);
          return h('div', { class: 'habit' + (item.learned ? ' learned' : locked ? ' locked' : ''), id: 'habit-' + item.id }, h('span', { class: 'emblem' }, pic(HABITS[item.id], 50), locked && h('i', {}, pic('ui_lock', 28)), item.learned && h('i', { class: 'tick' }, '✓')),
            h('div', { class: 'grow' }, h('b', {}, t('habit.' + item.id)), h('small', {}, item.learned ? t('habit.learned') : item.needsStage ? t('habit.needsStage', t('stage.' + item.needsStage)) : item.needsBond ? t('habit.needsBond', t('bond.' + item.needsBond)) : t('habit.steps', item.practice, item.steps)),
              !item.learned && !locked && h('div', { class: 'beads', 'aria-hidden': 'true' }, [...Array(steps).keys()].map(i => h('i', { class: i < done ? 'on' : '' })))));
        })),
        ...(life ? this.crafts(life) : []),
      ];
    } };
  }
  owed(item) { const levels = new Set(item.talents.filter(talent => talent.unlocked).map(talent => talent.level)); item.talents.filter(talent => talent.chosen).forEach(talent => levels.delete(talent.level)); return levels.size > 0; }
  crafts(life) {
    const open = life.crafts.find(item => 'craft-' + item.id === this.open);
    return [h('h3', {}, t('life.tab.crafts')), h('p', { class: 'note' }, t('profile.crafts.how')), h('div', { class: 'dials four' }, life.crafts.map(item => h('button', { class: 'dial craft' + (open === item ? ' open' : ''), id: 'craft-' + item.id, 'aria-expanded': String(open === item), 'aria-label': `${t('craft.' + item.id)}, ${t('hud.level', item.level)}`, onclick: () => this.toggle('craft-' + item.id) },
      h('span', { class: 'gauge', style: `--p:${item.needed > 0 ? percent(item.into / item.needed) : 100}` }, pic(CRAFT_ART[item.id], 38), h('b', { class: 'lv' }, String(item.level))), h('b', {}, t('craft.' + item.id))))),
      open && h('div', { class: 'detail' }, h('div', { class: 'line' }, h('b', {}, `${t('craft.' + open.id)} · ${t('hud.level', open.level)}`), open.needed > 0 && h('span', {}, `${Math.floor(open.into)}/${open.needed}`)), h('p', {}, t(`craft.${open.id}.how`)))];
  }

  /** Una habilidad por dentro: cómo va, con qué mejora y su camino de talentos. */
  skillPage(item) {
    const steps = [...new Set(item.talents.map(talent => talent.level))].sort((a, b) => a - b);
    return [
      h('section', { class: 'hero skill' }, h('span', { class: 'emblem' }, pic(SKILLS[item.id], 104)), h('div', { class: 'grow' }, h('small', {}, t('skills.level', item.level, item.maxLevel)), item.level < item.maxLevel ? [bar(item.points / item.needed, 'gold'), h('small', {}, t('profile.toNext', item.needed - item.points, item.level + 1))] : null, item.favorite && h('small', { class: 'fav' }, t('skills.favorite')))),
      h('h3', {}, t('profile.practice')),
      h('div', { class: 'dials' }, item.practice.map(way => h('button', { class: 'dial way-in', id: 'practice-' + way.kind, onclick: () => { this.app.tapSound(); PRACTICE[way.kind][1](this.app); } }, pic(PRACTICE[way.kind][0], 48), h('b', {}, t('practice.' + way.kind)), h('small', {}, t('profile.gain', way.points))))),
      h('div', { class: 'today' + (item.tired ? ' full' : '') }, h('div', { class: 'line' }, h('small', {}, t('profile.today')), h('small', {}, item.tired ? t('profile.enough') : percent(item.today) + ' %')), bar(item.today), item.tired && h('small', {}, t('skills.tired'))),
      h('h3', {}, t('profile.path')), h('p', { class: 'note' }, t('profile.path.how')),
      h('ol', { class: 'talent-path' }, steps.map(level => {
        const pair = item.talents.filter(talent => talent.level === level), open = level <= item.level, chosen = pair.some(talent => talent.chosen), wait = Math.max(...pair.map(talent => talent.secondsLeft));
        return h('li', { class: open ? chosen ? 'done' : 'owed' : 'locked' }, h('span', { class: 'node' }, open ? String(level) : pic('ui_lock', 34)), h('div', { class: 'grow' }, h('b', {}, open ? t(chosen ? 'profile.path.done' : 'talent.pick') : t('profile.path.locked', level)),
          h('div', { class: 'talents' }, pair.map(talent => h('button', { class: 'talent', id: 'talent-' + talent.id, 'aria-pressed': String(talent.chosen), disabled: !open || talent.chosen || talent.secondsLeft > 0, onclick: () => this.app.command('chooseTalent', { id: talent.id }) }, h('b', {}, t('talent.' + talent.id)), h('span', {}, t('effect.' + talent.effect, talent.amount)))),
            wait > 0 && h('small', {}, t('talent.wait', duration(wait))))));
      })),
    ];
  }

  // ---------- Cómo es ----------

  nature(p) {
    const { life, save } = this.state, counts = save.goals?.counts ?? {}, liked = level => Object.keys(p.foods).filter(id => p.foods[id] === level);
    return { key: [p.archetype, p.traits, p.foods, life?.likes, STORY.map(([id]) => counts[id])], body: () => {
      const shown = this.all ? p.traits : p.traits.slice(0, 6), loves = [...liked('favorite'), ...liked('liked')], hates = liked('disliked');
      return [
        h('section', { class: 'soul' }, pic(TRAITS[SOULS[p.archetype]], 96), h('div', { class: 'grow' }, h('b', {}, t('soul.' + p.archetype)), h('small', {}, t('profile.soul.how')))),
        h('h3', {}, t('profile.traits')),
        h('div', { class: 'traits' }, shown.flatMap(item => [h('button', { class: 'trait' + (this.open === 'trait-' + item.id ? ' open' : ''), id: 'trait-' + item.id, 'aria-expanded': String(this.open === 'trait-' + item.id), onclick: () => this.toggle('trait-' + item.id) }, pic(TRAITS[item.id], 44), h('span', { class: 'grow' }, h('b', {}, t('trait.' + item.id)), h('small', {}, t(item.strong ? 'profile.trait.strong' : item.weak ? 'profile.trait.weak' : 'profile.trait.mid')), bar(item.value / 100, item.strong ? 'gold' : ''))),
          this.open === 'trait-' + item.id && h('div', { class: 'detail' }, h('p', {}, t('trait.how.' + item.id)))])),
        h('button', { class: 'more-row', id: 'more-traits', 'aria-expanded': String(this.all), onclick: () => { this.app.tapSound(); this.all = !this.all; this.app.refresh(); } }, this.all ? t('path.less') : t('profile.traits.all', p.traits.length)),
        life?.likes.length ? h('h3', {}, t('life.likes')) : null, life && h('div', { class: 'likes' }, life.likes.map(id => h('span', {}, pic(DOING_ART[id], 54, 'play'), t('doing.' + id, t('crops.any'))))),
        h('h3', {}, t('profile.foods')),
        loves.length || hates.length ? h('div', { class: 'tastes' }, loves.map(id => h('span', { class: p.foods[id] === 'favorite' ? 'best' : 'good' }, pic('food_' + id, 52, 'fruit'), h('small', {}, t('food.' + id)))), hates.map(id => h('span', { class: 'bad' }, pic('food_' + id, 52, 'fruit'), h('small', {}, t('food.' + id))))) : h('p', { class: 'note' }, t('profile.foods.none')),
        h('button', { class: 'more-row', id: 'taste-more', onclick: () => this.app.open('food') }, t('profile.foods.try')),
        h('h3', {}, t('profile.story')), h('div', { class: 'dials' }, STORY.map(([id, art]) => h('div', { class: 'dial stat' }, pic(art, 42), h('b', { class: 'big' }, String(counts[id] ?? 0)), h('small', {}, t('story.' + id))))),
      ];
    } };
  }
}
