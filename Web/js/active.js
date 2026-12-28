// Pesca, coro y cocina: lo que rodea a la escena de `playset.js`. Portada con el cuaderno, avisos, barras, sonidos y resultado.
import { Playset } from './playset.js';
import { t, h, icon, drawing, pic } from './ui.js';

export const ACTIVE = { estanque: { kind: 'fish', art: 'fish_rayado', text: 'pond' }, coro_estanque: { kind: 'choir', art: 'frog', text: 'choir' }, a_la_cazuela: { kind: 'cook', art: 'pot', text: 'cook' } };
const SOUNDS = { cast: 'swish', scared: 'dart', nibble: 'peck', bite: 'bite', early: 'soft', late: 'soft', hooked: 'splash', snapped: 'snap', loose: 'soft', wrong: 'croak', missedNote: 'croak', again: 'soft', sliced: 'pop', splash: 'splash', tempo: 'chime', tooHot: 'sizzle', tooCold: 'soft', round: 'tap', finale: 'chime' };
const stars = (n, size = 34) => h('div', { class: 'grades', role: 'img', 'aria-label': t('game.stars', n) }, [0, 1, 2].map(i => h('i', { class: i < n ? 'on' : '', style: `--i:${i}` }, drawing('star', size))));
const centimetres = v => v.toFixed(1).replace('.', t('number.decimal'));

export class Active {
  /** `app`: { stage, engine, sound, buzz, report, biome, state, close, errorText }. */
  constructor(app) { this.app = app; this.game = null; }
  get on() { return !!this.game; }
  start(id) {
    const { app } = this, look = ACTIVE[id], hint = h('p', { class: 'hint', role: 'status' }), score = h('span', { class: 'tally' }), left = h('span', { class: 'clock' }), field = h('div', { class: 'field', id: 'game-field' });
    const gauge = h('div', { class: 'strain', hidden: true }, h('b', { class: 'band' }), h('b', { class: 'fill' }), h('i', { class: 'needle' })), root = h('div', { class: 'game active ' + look.kind }, field, h('header', {}, score, left, h('button', { class: 'close', id: 'game-close', 'aria-label': t('common.close'), onclick: () => this.stop() }, icon('close'))), h('div', { class: 'cue' }, gauge, hint));
    const game = this.game = { id, look, root, field, hint, score, left, gauge, started: false, down: false, angle: null, view: null, clock: 0 };
    game.set = new Playset(app.stage, look.kind, app.biome()); game.set.onCue = name => app.sound.play(name); app.stage.play = game.set;
    root.classList.add('loading'); game.set.load().then(() => { if (this.game === game) { root.classList.remove('loading'); this.cover(); } }).catch(error => { console.error(error); if (this.game === game) this.stop(); });
    this.wire(game); return root;
  }
  stop() { const { game } = this; if (!game) return; this.game = null; game.set.close(); this.app.close(); }

  // ---------- Portada ----------
  card(...body) { this.game.card?.remove(); this.game.card = h('div', { class: 'moment play ' + (this.game.started ? 'end' : 'start') }, h('div', {}, body)); this.game.root.append(this.game.card); }
  cover() {
    const { game } = this, { look } = game, report = this.app.state().active, main = (label, pick, id = 'game-main') => h('button', { class: 'primary', id, onclick: () => this.begin(pick) }, label);
    const head = [h('h2', {}, t(`game.${look.text}.title`)), h('p', {}, t(`game.${look.text}.how`))];
    if (look.kind === 'fish') this.card(...head, this.book(report), main(t('game.start')));
    else if (look.kind === 'choir') {
      const songs = [...report.songs].reverse();
      this.card(...head, songs.length > 0 && h('div', { class: 'songs' }, songs.map((song, i) => h('button', { class: 'song', id: 'song-' + i, onclick: () => this.begin(song.seed), 'aria-label': t('game.choir.song', report.songs.length - i) + ', ' + t('game.stars', song.stars) }, this.score(song), stars(song.stars, 15)))), main(t('game.choir.new')));
    } else {
      const dishes = [...report.dishes].sort((a, b) => b.ready - a.ready || a.level - b.level);
      this.card(...head, h('div', { class: 'recipes' }, dishes.map(dish => h('button', { class: 'recipe', id: 'dish-' + dish.food, disabled: !dish.ready, onclick: () => this.begin(dish.food) }, pic('food_' + dish.food, 46), h('span', { class: 'grow' }, t('food.' + dish.food), h('small', {}, Object.entries(dish.uses).map(([food, n]) => h('em', { class: (this.app.state().save.inventory[food] ?? 0) >= n ? 'have' : 'lack', 'aria-label': `${t('food.' + food)} ${this.app.state().save.inventory[food] ?? 0}/${n}` }, pic('food_' + food, 20), `${Math.min(99, this.app.state().save.inventory[food] ?? 0)}/${n}`))))))),
        h('p', { class: 'note' }, t('game.cook.spend')), h('button', { class: 'quiet', id: 'game-main', onclick: () => this.begin(null) }, t('game.cook.free')));
    }
  }
  /** Las doce especies: en silueta hasta que se pescan, con una pista de cuándo salen. */
  book(report) {
    const got = report.fish.filter(f => f.count).length;
    return h('div', { class: 'book' }, h('p', { class: 'note' }, t('game.pond.book', got, report.fish.length)), h('div', { class: 'species' }, report.fish.map(f => {
      const when = [...f.seasons.map(s => ['season_' + s, t('season.' + s)]), ...f.skies.slice(0, 1).map(s => ['sky_' + s, t('sky.' + s)]), ...(f.night === true ? [['sky_night', t('game.pond.night')]] : f.night === false && !f.seasons.includes('summer') ? [['sky_sunny', t('game.pond.day')]] : [])];
      return h('div', { class: 'fish' + (f.count ? ' got' : '') + (f.here ? ' here' : ''), role: 'img', 'aria-label': (f.count ? t('fish.' + f.id) + ', ' + t('game.pond.size', centimetres(f.best)) : t('game.pond.unknown')) + (when.length ? '. ' + when.map(w => w[1]).join(', ') : '') }, pic('ui_fish_' + f.id, 50), h('small', {}, f.count ? centimetres(f.best) + ' cm' : when.length ? when.map(([art]) => pic(art, 18)) : '?'));
    })));
  }
  /** Una canción guardada, como cinta de papel perforado. */
  score(song) { const end = Math.max(...song.notes.map(n => n[1])) || 1; return h('span', { class: 'roll', 'aria-hidden': 'true' }, song.notes.map(([frog, time]) => h('i', { style: `left:${4 + 92 * time / end}%;bottom:${10 + frog * 18}%` }))); }
  begin(pick) {
    const { game } = this, reply = this.app.engine.call('gameStart', { id: game.id, ...(pick ? { pick } : {}) }); if (!reply.ok) return this.app.sound.play('soft');
    game.view = game.set.view = reply.extra; game.card.remove(); game.card = null; game.started = true; game.picked = pick; this.app.sound.play('tap'); this.tell(game.view); if (game.look.kind === 'choir') this.lanes(game);
  }

  // ---------- Dedo ----------
  wire(game) {
    const { field } = game, at = event => { const box = field.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; }, live = () => this.game === game && game.started && !game.view.finished;
    field.addEventListener('pointerdown', event => {
      if (!live() || event.target !== field) return; event.preventDefault(); field.setPointerCapture?.(event.pointerId); game.down = true; const [x, y] = at(event), { set, view } = game;
      if (game.look.kind === 'fish') { if (view.phase === 'ready') { const p = set.under(x, y, -.06); if (p) this.act({ kind: 'cast', x: p.x / 1.85, y: (p.z + 1.95) / 4.75 }); } else this.act({ kind: 'tap' }); }
      if (game.look.kind === 'cook') { if (view.phase === 'chop') this.aim(x, y); else if (view.phase === 'stir') this.turn(x, y); else if (view.phase === 'season') this.act({ kind: 'tap' }); }
    });
    field.addEventListener('pointermove', event => { if (!live() || game.look.kind !== 'cook') return; const [x, y] = at(event); if (game.view.phase === 'chop') this.aim(x, y); else if (game.view.phase === 'stir' && game.down) this.turn(x, y); });
    const up = event => { if (!game.down) return; game.down = false; game.angle = null; if (event.type === 'pointerup' && live() && game.look.kind === 'cook' && game.view.phase === 'chop') this.act({ kind: 'cut', x: game.set.aim ?? 0 }); };
    for (const name of ['pointerup', 'pointercancel']) field.addEventListener(name, up);
  }
  aim(x, y) { const { set } = this.game, p = set.under(x, y, .22); if (p) set.aim = Math.max(-1, Math.min(1, (p.x + 1) / (set.item?.half ?? .45))); }
  turn(x, y) { const { set } = this.game, p = set.under(x, y, .38); if (!p) return; this.game.angle = Math.atan2(p.z - .02, p.x - 1); set.angle = this.game.angle; }
  /** Un botón encima de cada rana: se toca bien con el dedo y se llega con el teclado. */
  lanes(game) { game.lanes = [0, 1, 2, 3, 4].map(frog => { const button = h('button', { class: 'frog', id: 'frog-' + frog, 'aria-label': t('game.choir.frog', frog + 1), onpointerdown: event => { event.preventDefault(); this.act({ kind: 'frog', frog }); }, onkeydown: event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.act({ kind: 'frog', frog }); } } }); game.field.append(button); return button; }); }
  act(args) { const { game } = this; if (!game?.started || game.view.finished) return; const reply = this.app.engine.call('gameDo', args); if (reply.ok) this.take(reply.extra); }

  // ---------- Marcha ----------
  step(dt) {
    const { game } = this; if (!game?.set.ready) return;
    if (game.started && !game.view.finished) { const reply = this.app.engine.call('gameStep', { dt, hold: game.down, ...(game.angle === null ? {} : { angle: game.angle }) }); if (reply.ok) this.take(reply.extra); }
    if (game.view?.finished && !game.ended) { game.ended = true; this.finish(game); }
    game.lanes?.forEach((button, i) => { const spot = (game.spots ??= game.set.spots())[i]; if (spot) button.style.cssText = `left:${spot.x}px;top:${spot.y}px;width:${spot.r * 2}px;height:${spot.r * 2}px`; }); if (game.lanes) game.spots = null;
    // El carrete suena según se recoge.
    if (game.view?.phase === 'fight' && game.down && !game.view.finished) { game.reel = (game.reel ?? 0) - dt; if (game.reel <= 0) { game.reel = .11; this.app.sound.play('reel'); } }
    if (game.view?.phase === 'heat') { game.boil = (game.boil ?? 0) - dt; if (game.boil <= 0) { game.boil = .75; this.app.sound.play('simmer', .15 + .5 * game.view.heat); } }
  }
  take(view) {
    const { game, app } = this; game.view = game.set.view = view;
    for (const event of view.events) {
      game.set.event(event); if (SOUNDS[event.t]) app.sound.play(SOUNDS[event.t]);
      switch (event.t) {
        case 'sing': case 'right': app.sound.play('frog' + event.frog); if (event.t === 'right') app.buzz(); break;
        case 'bite': case 'hooked': case 'pinch': app.buzz(); break;
        case 'cut': app.sound.play('chop'); if (event.grade === 'perfect') app.sound.play('rise' + Math.min(5, game.streak = (game.streak ?? -1) + 1)); else game.streak = -1; app.buzz(); break;
        case 'pull': if (event.on) { app.sound.play('tug'); app.buzz(); } break;
        case 'phraseDone': if (event.clean) app.sound.play('sparkle'); break;
        case 'caughtFish': (game.haul ??= []).push(event); this.toast(h('div', { class: 'catch' }, event.new && h('b', { class: 'ribbon' }, t('game.pond.new')), h('strong', {}, t('fish.' + event.species)), h('span', {}, t('game.pond.size', centimetres(event.size))), event.record && !event.new && h('b', { class: 'ribbon' }, t('game.record')))); app.sound.play('splash'); break;
      }
      if (event.t === 'pinch') app.sound.play(event.grade === 'perfect' ? 'sparkle' : 'seeds');
    }
    this.tell(view);
  }
  toast(node) { const { game } = this; game.toast?.remove(); game.toast = node; game.root.append(node); setTimeout(() => node.remove(), 2600); }
  /** Qué hay que hacer ahora, en una línea, y la barra que toque. */
  tell(view) {
    const { game } = this, { look, gauge } = game, set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
    set(game.score, view.score); set(game.hint, t(`game.${look.text}.${view.phase}`)); game.root.dataset.phase = view.phase;
    set(game.left, look.kind === 'fish' ? t('game.pond.left', view.count, Math.ceil(view.remaining)) : look.kind === 'choir' ? t('game.choir.round', Math.min(view.rounds, view.round + 1), view.rounds) : t('game.cook.step', 1 + ['chop', 'stir', 'heat', 'season', 'done'].indexOf(view.phase === 'done' ? 'season' : view.phase), 4));
    const bar = look.kind === 'fish' ? (view.phase === 'fight' ? { at: view.tension, low: 0, high: .8, fill: 1 - view.line } : null) : look.kind === 'cook' ? (view.phase === 'stir' ? { at: view.speed / (view.band[1] * 1.8), low: view.band[0] / (view.band[1] * 1.8), high: 1 / 1.8, fill: view.progress } : view.phase === 'heat' ? { at: view.heat, low: view.zone - view.width / 2, high: view.zone + view.width / 2, fill: view.progress } : view.phase === 'season' ? { fill: view.pinches / view.pinchesMax } : view.phase === 'chop' && view.items.length ? { fill: (view.item + view.cuts[view.item]?.filter(c => c !== null).length / Math.max(1, view.marks[view.item]?.length)) / view.items.length } : null) : view.phase === 'answer' ? { fill: view.done / Math.max(1, view.length) } : null;
    gauge.hidden = !bar; if (!bar) return; const k = v => Math.max(0, Math.min(1, v || 0)) * 100, [band, fill, needle] = gauge.children; fill.style.width = k(bar.fill) + '%'; gauge.style.setProperty('--n', look.kind === 'choir' ? view.length : look.kind === 'cook' && view.phase === 'season' ? view.pinchesMax : 1); band.hidden = needle.hidden = bar.at === undefined; gauge.classList.toggle('plain', bar.at === undefined);
    if (bar.at !== undefined) { band.style.left = k(bar.low) + '%'; band.style.width = k(bar.high) - k(bar.low) + '%'; needle.style.left = k(bar.at) + '%'; gauge.classList.toggle('off', bar.at > bar.high + .001 || bar.at < bar.low - .001); }
  }
  finish(game) {
    const { app } = this, { view, look } = game, reply = app.report(), prize = (reply.events || []).find(e => e.t === 'miniGameRewarded'), dish = (reply.events || []).find(e => e.t === 'dishMade'), song = (reply.events || []).find(e => e.t === 'songLearned');
    setTimeout(() => {
      if (this.game !== game) return; app.sound.play('finish');
      this.card(look.kind !== 'fish' && stars(view.stars), h('h2', {}, look.kind === 'fish' ? t('game.pond.total', view.count) : t('game.score', view.score)),
        look.kind === 'fish' && game.haul && h('div', { class: 'haul' }, game.haul.map(f => h('span', { 'aria-label': t('fish.' + f.species) }, pic('ui_fish_' + f.species, 46), h('small', {}, centimetres(f.size) + ' cm')))),
        dish && h('p', { class: 'dish' }, pic('food_' + dish.food, 60), h('span', {}, t('food.' + dish.food), ' ×', dish.amount)), song && h('p', {}, t(song.new ? 'game.choir.learned' : 'game.choir.kept')),
        h('p', { class: 'note' }, !reply.ok ? app.errorText(reply.error) : prize && (prize.seeds || prize.xp) ? t('game.reward', prize.seeds, prize.xp) + (prize.newRecord ? ' · ' + t('game.record') : '') : t('game.noReward')), h('button', { class: 'primary', id: 'game-main', onclick: () => this.stop() }, t('common.ok')));
    }, look.kind === 'cook' ? 1500 : 700);
  }
}
