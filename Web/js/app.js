// Interfaz de NIDO. Las reglas viven en el motor Swift: aquí se envían comandos y se representa su respuesta.
import { loadEngine, readSlots } from './core.js';
import { loadArt } from './art.js';
import { Stage } from './stage.js';
import { Sound, haptic } from './sound.js';
import { t, h, icon, setTexts, duration, clock, minutesOf, formName } from './ui.js';

const DEBUG = new URLSearchParams(location.search).has('debug');
const $ = id => document.getElementById(id);
// Acciones que la interfaz ofrece de verdad; el motor de diálogo solo puede sugerir estas.
const ACTIONS = ['feed', 'water', 'caress', 'play', 'bath', 'toilet', 'sleep', 'rest', 'clean', 'journal'];
const STAGES = ['egg', 'newborn', 'baby', 'child', 'juvenile', 'teen', 'youngAdult', 'adult', 'veteran'];

let engine, stage, art, worlds, ambience;
let state = null, onboarding = null, biome = null, place = 'home';
let texts = {}, language = 'es', gameMinStage = 'baby';
let sheetName = null, trayName = null, overlayName = null, bubble = null, nextSpontaneous = Infinity;
let received = 0;
const sound = new Sound();

// ---------- Comunicación con el motor ----------

function toast(text) {
  const node = $('toast');
  node.textContent = text;
  node.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('on'), 2600);
}

function errorText(error) {
  const [a, b] = error.args || [];
  if (error.code === 'stageTooYoung') return t('error.stageTooYoung', t('stage.' + a));
  const key = 'error.' + error.code;
  return texts[language][key] ? t(key, a, b) : t('error.generic');
}

const EVENT_SOUNDS = {
  ate: 'munch', drank: 'gulp', caressed: 'chirp', played: 'chirp', bathed: 'splash', usedToilet: 'soft', accident: 'sad', roomCleaned: 'sparkle',
  fellAsleep: 'sleep', wokeUp: 'chirp', lampChanged: 'tap', bought: 'coin', miniGameRewarded: 'coin', leveledUp: 'levelUp', bondTierReached: 'sparkle',
  evolved: 'levelUp', hatched: 'hatch', eggWarmed: 'soft', eggCreated: 'sparkle', refusedFood: 'sad', refusedWater: 'sad', needBecameCritical: 'sad',
};

function send(op, args = {}, { silent = false } = {}) {
  const reply = engine.call(op, args);
  accept(reply);
  if (!reply.ok && !silent) toast(errorText(reply.error));
  return reply;
}

function command(name, args = {}, options = {}) {
  const reply = send('cmd', { name, ...args }, options);
  if (reply.ok) haptic(state.save.settings.hapticsEnabled);
  return reply;
}

function accept(reply) {
  if (reply.state) { state = reply.state; received = performance.now(); }
  onboarding = reply.onboarding ?? null;
  const previousBiome = biome;
  biome = reply.biome ?? null;
  if (reply.stage) stage.applyStage(reply.stage);
  let voiced = false;
  for (const event of reply.events || []) {
    const name = EVENT_SOUNDS[event.t];
    if (name && !voiced) { sound.play(name); voiced = true; }
  }
  if (reply.say) speak(reply.say);
  if (engine.saveError && !accept.warned) { accept.warned = true; toast(t('app.saveFailed')); }
  if (!engine.saveError) accept.warned = false;
  if (biome !== previousBiome) enterPlace(place);
  render();
}

const pet = () => state?.save.pet;
const hatched = () => !!pet() && pet().stage !== 'egg';
const asleep = () => !!pet()?.sleep.isAsleep;

// ---------- Escena ----------

function atmosphere() {
  const look = ambience.biomes[biome] || null;
  document.documentElement.style.setProperty('--accent', look?.accent || '');
  if (!look) document.documentElement.style.removeProperty('--accent');
  stage.setTint(look?.tint);
  stage.setLighting(state.phase, state.save.home.lampOn);
  sound.setBiome(look, state.phase === 'night' || state.phase === 'dusk');
}

let placing = Promise.resolve();
function enterPlace(next) {
  place = next;
  hideBubble();
  placing = placing.then(async () => {
    try { const reply = await stage.setPlace(next, biome); if (reply) accept(reply); }
    catch (error) { console.error(error); toast(t('app.modelFailed')); }
  });
  return placing;
}

async function needModel(form) {
  try { const reply = await stage.ensureCreature(form); if (reply) accept(reply); }
  catch (error) { console.error(error); if (needModel.failed !== form) toast(t('app.modelFailed')); needModel.failed = form; }
}

// ---------- Conversación ----------

function talk(kind, extra = {}) {
  const reply = engine.call('talk', { kind, ...extra });
  if (reply.stage) stage.applyStage(reply.stage);
  if (reply.say) speak(reply.say);
  return !!reply.say;
}

const SUGGESTIONS = {
  feed: () => openSheet('food'), water: () => command('giveWater'), caress: () => command('caress'), play: () => openTray('play'),
  bath: () => command('bath'), toilet: () => command('useToilet'), sleep: () => command('startSleep'), rest: () => command('startSleep'),
  clean: () => command('cleanRoom', { room: pet().room }), journal: () => openSheet('journal'),
};
const suggestionLabel = { feed: 'action.feed', water: 'action.water', caress: 'action.caress', play: 'action.play', bath: 'action.bath', toilet: 'action.toilet',
  sleep: 'action.sleep', rest: 'action.sleep', clean: 'action.clean', journal: 'journal.title' };

function speak(say) {
  const node = $('bubble');
  const replies = [];
  if (say.suggestion && SUGGESTIONS[say.suggestion]) {
    replies.push(h('button', { class: 'main', onclick: () => { hideBubble(); SUGGESTIONS[say.suggestion](); } }, t(suggestionLabel[say.suggestion])));
  }
  for (const choice of say.choices || []) {
    replies.push(h('button', { onclick: () => {
      hideBubble();
      if (choice.id === 'play') { talk('choice', { id: choice.id }); openTray('play'); } else talk('choice', { id: choice.id });
    } }, choice.label));
  }
  node.className = say.nonverbal ? 'nonverbal' : '';
  node.replaceChildren(h('p', {}, say.text), replies.length ? h('div', { class: 'replies' }, replies) : '');
  node.hidden = overlayName !== null || sheetName !== null;
  bubble = { until: performance.now() + (replies.length ? 90000 : Math.min(11000, 3200 + say.text.length * 60)) };
  if (say.nonverbal || Math.random() < .5) sound.play(['sad', 'sick'].includes(say.mood) ? 'sad' : 'chirp', .3);
  scheduleTalk();
}

function hideBubble() { bubble = null; $('bubble').hidden = true; }
function scheduleTalk() { nextSpontaneous = performance.now() + 30000 + Math.random() * 30000; }

function placeBubble() {
  const node = $('bubble');
  if (!bubble || node.hidden) return;
  const anchor = stage.bubbleAnchor() || { x: innerWidth / 2, y: innerHeight * .45 };
  const width = node.offsetWidth, height = node.offsetHeight;
  const x = Math.max(16, Math.min(innerWidth - width - 16, anchor.x - width / 2));
  const top = $('hud').getBoundingClientRect().bottom + 8;
  const y = Math.max(top, anchor.y - height - 14);
  node.style.transform = `translate(${x}px, ${y}px)`;
  node.style.setProperty('--tail', Math.max(26, Math.min(width - 26, anchor.x - x)) + 'px');
  node.classList.toggle('below', y > anchor.y - height - 8);
}

// ---------- Pantalla principal ----------

function setChildren(node, key, build) {
  if (node.dataset.key === key) return;
  node.dataset.key = key;
  node.replaceChildren(...build());
}

function render() {
  if (!state) return;
  document.body.classList.toggle('still', state.save.settings.reduceMotion);
  sound.apply(state.save.settings);
  atmosphere();
  if (state.save.settings.language !== language && texts[state.save.settings.language]) {
    language = state.save.settings.language;
    setTexts(texts[language]);
    document.documentElement.lang = language;
    for (const id of ['hud', 'dock', 'egg']) $(id).dataset.key = '';
  }
  const inGame = !!pet() && state.session !== 'corrupted';
  $('hud').hidden = !inGame;
  $('dock').hidden = !inGame || !hatched() || overlayName !== null;
  $('egg').hidden = !inGame || hatched() || overlayName !== null;
  if (inGame) { renderHud(); if (hatched()) renderDock(); else renderEgg(); }
  $('scene').setAttribute('aria-label', !inGame ? 'NIDO' : hatched() ? t('scene.pet', pet().name, moodText(), t('place.' + place)) : t('scene.egg'));
  if (sheetName) renderSheet();
  renderOverlay();
  $('stats').hidden = localStorage.getItem('nido:stats') !== '1';
}

const moodText = () => state.save.pause ? t('settings.pause') : pet().status === 'sheltered' ? t('away.sheltered') : state.snapshot ? t('mood.' + state.snapshot.mood) : t('egg.title');

function renderHud() {
  const s = state.snapshot, worst = s?.wish ? s.bands[s.wish] : '';
  setChildren($('hud'), [language, pet().name, moodText(), worst, place, hatched()].join('|'), () => [
    h('button', { class: 'tag', id: 'open-needs', onclick: () => hatched() && openSheet('needs') },
      h('span', { class: 'dot ' + worst }), h('span', {}, h('b', {}, pet().name), h('small', {}, moodText()))),
    h('div', { class: 'group' },
      hatched() && h('button', { class: 'round', id: 'go-place', 'aria-label': t(place === 'home' ? 'dock.goGarden' : 'dock.goHome'),
        onclick: () => { sound.play('soft'); enterPlace(place === 'home' ? 'garden' : 'home').then(render); render(); } }, icon(place === 'home' ? 'garden' : 'home')),
      h('button', { class: 'round', id: 'open-journal', 'aria-label': t('journal.title'), onclick: () => openSheet('journal') }, icon('book')),
      h('button', { class: 'round', id: 'open-settings', 'aria-label': t('settings.title'), onclick: () => openSheet('settings') }, icon('gear'))),
  ]);
}

function eggSeconds() { return Math.max(0, (state.eggRemaining ?? 0) - (performance.now() - received) / 1000); }

function renderEgg() {
  setChildren($('egg'), language, () => [
    h('h2', {}, t('egg.title')), h('p', { id: 'egg-left' }), h('div', { class: 'meter' }, h('i', { id: 'egg-bar' })),
    h('button', { class: 'primary', id: 'warm', onclick: () => command('warmEgg') }, t('egg.warm')),
  ]);
  $('egg-left').textContent = t('egg.remaining', duration(eggSeconds()));
  $('egg-bar').style.width = Math.round((state.eggProgress ?? 0) * 100) + '%';
}

const WISH = { feed: 'food', water: 'water', play: 'play', caress: 'care', bath: 'care', toilet: 'care', clean: 'care', sleep: 'sleep', rest: 'sleep' };

function renderDock() {
  const wish = WISH[state.snapshot?.suggestion];
  const canPlay = STAGES.indexOf(pet().stage) >= STAGES.indexOf(gameMinStage);
  const dirty = (state.snapshot?.roomDirt ?? 0) > 5;
  setChildren($('dock'), [language, wish, asleep(), trayName, canPlay, dirty, state.save.home.lampOn].join('|'), () => {
    const item = (id, label, action, tray) => h('button', { id: 'dock-' + id, class: wish === id ? 'wish' : '', 'aria-expanded': tray ? String(trayName === tray) : null,
      onclick: () => { sound.play('tap'); action(); } }, icon(id === 'sleep' && asleep() ? 'wake' : id), h('span', {}, label));
    const pick = (id, iconName, label, action, extra = {}) => h('button', { id, ...extra, onclick: () => { closeTray(); action(); } }, icon(iconName), h('span', {}, label, extra.hint ? h('small', {}, extra.hint) : null));
    const trays = {
      play: () => [
        pick('do-toy', 'play', t('dock.toy'), () => command('playWithToy', { toyID: state.basicToy })),
        pick('do-game', 'water', t('game.rain.title'), startGame, canPlay ? {} : { disabled: true, hint: t('dock.game.locked', t('stage.' + gameMinStage)) }),
      ],
      care: () => [
        pick('do-caress', 'hand', t('action.caress'), () => command('caress')), pick('do-bath', 'bath', t('action.bath'), () => command('bath')),
        pick('do-toilet', 'toilet', t('action.toilet'), () => command('useToilet')),
        pick('do-lamp', 'lamp', t('action.lamp'), () => command('setLamp', { on: !state.save.home.lampOn })),
        dirty && pick('do-clean', 'clean', t('action.clean'), () => command('cleanRoom', { room: pet().room })),
      ].filter(Boolean),
    };
    return [
      trayName && h('div', { class: 'tray' }, trays[trayName]()),
      item('food', t('dock.food'), () => { closeTray(); openSheet('food'); }),
      item('water', t('dock.water'), () => { closeTray(); command('giveWater'); }),
      item('play', t('dock.play'), () => trayName === 'play' ? closeTray() : openTray('play'), 'play'),
      item('care', t('dock.care'), () => trayName === 'care' ? closeTray() : openTray('care'), 'care'),
      item('sleep', t(asleep() ? 'action.wake' : 'action.sleep'), () => { closeTray(); command(asleep() ? 'wake' : 'startSleep'); }),
    ].filter(Boolean);
  });
}
function openTray(name) { trayName = name; render(); }
function closeTray() { trayName = null; render(); }

// ---------- Hojas ----------

function openSheet(name) { sheetName = name; trayName = null; $('bubble').hidden = true; $('sheet').dataset.key = ''; render(); }
function closeSheet() { sheetName = null; stage.hidePreview(); $('sheet').hidden = true; if (bubble) $('bubble').hidden = false; render(); }

const row = (label, value, hint) => h('div', { class: 'row' }, h('span', {}, label, hint && h('small', {}, hint)), h('span', { class: 'value' }, value));
const date = ms => new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
const biomeName = id => worlds.biomes.find(item => item.id === id)?.name || '';

function journalText(entry) {
  const p = entry.params;
  switch (entry.kind) {
    case 'born': return t('journal.born', p.name || '', formName(p.form));
    case 'evolved': return t('journal.evolved', formName(p.to));
    case 'stage': return t('journal.stage', t('stage.' + p.stage));
    case 'level': return t('journal.level', p.level);
    case 'bondTier': return t('journal.bondTier', t('bond.' + p.tier));
    case 'favoriteFood': return t('journal.favoriteFood', t('food.' + p.food));
    case 'renamed': return t('journal.renamed', p.from, p.to);
    default: return t('journal.' + entry.kind);
  }
}

const SHEETS = {
  needs: () => ({ title: pet().name, key: JSON.stringify([state.snapshot, pet().needs, state.save.settings.careMode]), body: () => {
    const s = state.snapshot;
    return [
      ...Object.keys(s.bands).sort((a, b) => pet().needs[a] - pet().needs[b]).map(kind => h('div', { class: 'need' },
        h('div', {}, h('span', {}, t('need.' + kind)), h('small', {}, t('band.' + s.bands[kind]))),
        h('div', { class: 'meter ' + s.bands[kind] }, h('i', { style: `width:${Math.round(pet().needs[kind])}%` })))),
      h('h3', {}, t('needs.stage')),
      row(t('stage.' + pet().stage), s.nextStage ? t('stage.' + s.nextStage) + ' · ' + duration(s.secondsToNextStage) : ''),
      row(t('hud.level', s.level), `${s.xpIntoLevel}/${s.xpNeeded} XP`), row(t('needs.bond'), t('bond.' + s.bondTier)),
      biome && row(t('needs.biome'), biomeName(biome)), row(t('needs.mode'), t('mode.' + state.save.settings.careMode)),
    ];
  } }),
  food: () => ({ title: t('food.title'), key: JSON.stringify([state.foods, state.market, state.save.wallet.seeds]), body: () => [
    ...state.foods.map(food => h('button', { class: 'row', id: 'food-' + food.id, onclick: () => { closeSheet(); command('feed', { foodID: food.id }); } },
      h('span', {}, t('food.' + food.id), h('small', {}, t('food.category.' + food.category))), h('span', { class: 'value' }, food.owned == null ? t('food.free') : '×' + food.owned))),
    h('h3', {}, t('food.market')), h('p', { class: 'note' }, t('hud.seeds', state.save.wallet.seeds)),
    ...state.market.map(food => h('div', { class: 'row' }, h('span', {}, t('food.' + food.id), h('small', {}, t('food.owned', food.owned))),
      h('button', { class: 'price', id: 'buy-' + food.id, 'aria-label': t('food.buy', t('food.' + food.id), food.price), onclick: () => command('buy', { itemID: food.id, quantity: 1 }) }, icon('seed'), String(food.price)))),
  ] }),
  journal: () => ({ title: t('journal.title'), key: JSON.stringify(state.save.journal.map(e => [e.id, e.isFavorite])), body: () => state.save.journal.length
    ? [...state.save.journal].reverse().map(entry => h('div', { class: 'row' }, h('span', {}, journalText(entry), h('small', {}, date(entry.at))),
      h('button', { class: 'star', 'aria-pressed': String(entry.isFavorite), 'aria-label': t('journal.favorite'),
        onclick: () => command('setJournalFavorite', { id: entry.id, favorite: !entry.isFavorite }) }, icon('star'))))
    : [h('p', { class: 'note' }, t('journal.empty'))] }),
  settings: () => ({ title: t('settings.title'), key: JSON.stringify([state.save.settings, !!state.save.pause, pet().status, pet().name]), body: settingsBody }),
  gallery: () => ({ title: 'Galería 3D', key: 'gallery' + gallery.form + gallery.clip + gallery.info, body: galleryBody }),
};

function updateSettings(change) { command('updateSettings', { settings: { ...state.save.settings, ...change } }); }

function settingsBody() {
  const s = state.save.settings;
  const toggle = (label, value, change, id) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'checkbox', id, checked: value, onchange: e => change(e.target.checked) }));
  const range = (label, key) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]), onchange: e => updateSettings({ [key]: Number(e.target.value) }) }));
  const choose = (label, value, options, change) => h('label', { class: 'row' }, h('span', {}, label), h('select', { onchange: e => { e.target.blur(); change(e.target.value); } }, options.map(([id, text]) => h('option', { value: id, selected: id === value }, text))));
  const time = (label, key, other) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'time', value: clock(s[key]), onchange: e => {
    if (e.target.value) command('setSleepSchedule', { [key]: minutesOf(e.target.value), [other]: s[other] }); } }));
  const rename = h('input', { type: 'text', value: pet().name, maxlength: '24', 'aria-label': t('settings.rename'), autocomplete: 'off' });
  return [
    h('h3', {}, t('settings.game')),
    choose(t('settings.language'), s.language, [['es', 'Español'], ['en', 'English']], value => updateSettings({ language: value })),
    s.language !== 'es' && h('p', { class: 'note' }, t('settings.dialogue.es')),
    choose(t('onboarding.mode'), s.careMode, ['serene', 'standard', 'challenge'].map(id => [id, t('mode.' + id)]), value => command('setCareMode', { careMode: value })),
    h('p', { class: 'note' }, t('mode.' + s.careMode + '.detail')),
    time(t('intro.bedtime'), 'bedtimeMinutes', 'wakeMinutes'), time(t('intro.wake'), 'wakeMinutes', 'bedtimeMinutes'),
    toggle(t('settings.pause'), !!state.save.pause, on => command(on ? 'startPause' : 'endPause')),
    pet().status === 'sheltered' && h('button', { class: 'row', onclick: () => command('leaveShelter') }, t('settings.leaveShelter')),
    h('div', { class: 'row' }, rename, h('button', { class: 'price', onclick: () => command('renamePet', { petName: rename.value.normalize('NFC') }) }, t('settings.rename'))),
    h('h3', {}, t('settings.sound')),
    toggle(t('settings.soundEnabled'), s.soundEnabled, on => updateSettings({ soundEnabled: on })),
    range(t('settings.volume.ambience'), 'ambienceVolume'), range(t('settings.volume.effects'), 'effectsVolume'), range(t('settings.volume.voice'), 'voiceVolume'),
    toggle(t('settings.haptics'), s.hapticsEnabled, on => updateSettings({ hapticsEnabled: on })),
    toggle(t('settings.reduceMotion'), s.reduceMotion, on => updateSettings({ reduceMotion: on })),
    h('h3', {}, t('settings.data')), h('p', { class: 'note' }, t('settings.storage')),
    h('button', { class: 'row', id: 'export', onclick: exportBackup }, t('settings.export')),
    h('button', { class: 'row', onclick: importBackup }, t('settings.import')),
    h('button', { class: 'row', id: 'start-over', onclick: () => { if (confirm(t('settings.reset.confirm'))) { closeSheet(); startOver(); } } }, t('settings.reset')),
    toggle(t('settings.stats'), localStorage.getItem('nido:stats') === '1', on => { localStorage.setItem('nido:stats', on ? '1' : '0'); render(); }, 'show-stats'),
    DEBUG && h('h3', {}, 'Depuración'),
    DEBUG && h('button', { class: 'row', id: 'open-gallery', onclick: () => { openSheet('gallery'); showGallery(); } }, 'Galería 3D'),
    ...(DEBUG ? [['+1 hora', 3600], ['+8 horas', 28800], ['+1 día', 86400]].map(([label, seconds]) => h('button', { class: 'row', onclick: () => travel(seconds) }, label)) : []),
    DEBUG && h('button', { class: 'row', onclick: () => command('debugGrantSeeds', { amount: 100 }) }, '+100 semillas'),
    DEBUG && h('button', { class: 'row', onclick: () => command('debugGrantXP', { amount: 200 }) }, '+200 XP'),
    h('p', { class: 'note' }, t('settings.about')),
  ];
}

function renderSheet() {
  const node = $('sheet');
  if (!pet()) { sheetName = null; node.hidden = true; return; }
  const sheet = SHEETS[sheetName]();
  const scroll = node.querySelector('.body')?.scrollTop ?? 0, fresh = node.hidden || node.dataset.name !== sheetName;
  node.hidden = false;
  // Mientras se escribe en un campo no se reconstruye la hoja.
  if (!fresh && node.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox' && node.dataset.key) return;
  setChildren(node, sheetName + language + sheet.key, () => [h('section', { class: 'panel', role: 'dialog', 'aria-label': sheet.title, style: fresh ? null : 'animation:none' },
    h('header', {}, h('h2', {}, sheet.title), h('button', { class: 'close', id: 'sheet-close', 'aria-label': t('common.close'), onclick: closeSheet }, icon('close'))),
    h('div', { class: 'body' }, sheet.body()))]);
  if (!fresh) node.querySelector('.body').scrollTop = scroll;
  node.dataset.name = sheetName;
}

async function exportBackup() {
  const reply = send('export');
  if (!reply.ok) return;
  const file = new File([reply.extra.text], 'nido-copia.json', { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (error) { if (error.name === 'AbortError') return; }
  const link = h('a', { href: URL.createObjectURL(file), download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

function importBackup() {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    if (!input.files[0]) return;
    const reply = send('import', { text: await input.files[0].text() }, { silent: true });
    toast(t(reply.ok ? 'settings.import.done' : 'settings.import.failed'));
    if (reply.ok) { sheetName = null; $('sheet').hidden = true; hideBubble(); creation = []; needModel.failed = null; enterPlace('home'); render(); }
  });
  input.click();
}

// ---------- Prólogo, momentos y recuperación ----------

const draft = { biome: null, lineage: null, careMode: 'serene', pronouns: '', bedtime: 22 * 60, wake: 450 };

function story({ key, sky, accent, body, back, next, nextLabel, disabled }) {
  setChildren($('overlay'), key, () => [h('div', { class: 'story', style: `--sky:${sky || '#f3e7d3'};${accent ? '--accent:' + accent : ''}` },
    h('div', { class: 'scroll' }, h('div', {}, body())),
    h('footer', {}, back ? h('button', { class: 'quiet', id: 'intro-back', onclick: back }, t('intro.back')) : h('span'),
      h('button', { class: 'primary', id: 'intro-next', disabled: !!disabled, onclick: next }, nextLabel || t('intro.next'))))]);
}

function startOver() {
  hideBubble();
  creation = [];
  const reply = send('startOver');
  if (reply.ok) { Object.assign(draft, { biome: null, lineage: null, careMode: 'serene', pronouns: '', bedtime: 22 * 60, wake: 450 }); enterPlace('home'); }
}

const step = (action, args = {}) => { sound.play('soft'); return send('onboarding', { action, ...args }); };
const back = () => step('back');

function renderPrologue() {
  const o = onboarding, look = ambience.biomes[draft.biome || o.biomeID];
  if (o.step === 'prologue') {
    const page = worlds.intro[o.page];
    return story({ key: 'p' + o.page + language, back: o.page > 0 ? back : null, next: () => step('next'), body: () => [
      h('p', { class: 'voice' }, page.speaker), h('h1', {}, page.title), h('p', { class: 'tale' }, page.text),
      o.page === 0 && h('button', { class: 'quiet', style: 'margin:26px 0 0 -16px', onclick: importBackup }, t('intro.import')) ] });
  }
  if (o.step === 'chooseBiome') {
    draft.biome ??= o.biomeID;
    return story({ key: 'b' + draft.biome + language, sky: look?.sky, accent: look?.accent, back, disabled: !draft.biome, nextLabel: t('intro.biome.choose'),
      next: () => step('selectBiome', { id: draft.biome }), body: () => [h('h1', {}, t('intro.biome')),
        ...worlds.biomes.map(item => h('button', { class: 'choice', id: 'biome-' + item.id, 'aria-pressed': String(draft.biome === item.id), onclick: event => {
          const top = $('overlay').querySelector('.scroll').scrollTop;
          draft.biome = item.id;
          sound.setBiome(ambience.biomes[item.id], item.id === 'starlitgrove');
          render();
          $('overlay').querySelector('.story').style.animation = 'none';
          $('overlay').querySelector('.scroll').scrollTop = top;
          $('biome-' + item.id).focus({ preventScroll: true });
        } }, h('b', {}, item.name), h('span', {}, item.tagline), h('div', { class: 'more' }, h('p', {}, item.description),
          h('p', {}, h('strong', {}, t('intro.climate') + ': '), item.climate), h('p', {}, h('strong', {}, t('intro.ambience') + ': '), item.ambience),
          !art.hasBiome(item.id) && h('p', { class: 'note' }, t('intro.biome.pending'))))) ] });
  }
  if (o.step === 'chooseLineage') {
    draft.lineage ??= o.lineageID;
    return story({ key: 'l' + draft.lineage + language, sky: look?.sky, accent: look?.accent, back, disabled: !draft.lineage, next: () => step('selectLineage', { id: draft.lineage }),
      body: () => [h('h1', {}, t('intro.lineage')), ...worlds.lineages.map(item => h('button', { class: 'choice', id: 'lineage-' + item.id, 'aria-pressed': String(draft.lineage === item.id),
        onclick: () => { draft.lineage = item.id; render(); $('overlay').querySelector('.story').style.animation = 'none'; } }, h('b', {}, item.name), h('span', {}, item.description)))] });
  }
  if (o.step === 'names') {
    const read = () => step('names', { pet: $('pet-name').value.normalize('NFC'), caretaker: $('caretaker-name').value.normalize('NFC') });
    return story({ key: 'n' + language, sky: look?.sky, accent: look?.accent, back, next: () => { const reply = read(); if (!reply.ok) toast(t('error.invalidName')); }, body: () => [
      h('h1', {}, t('intro.names')),
      h('label', { class: 'field' }, h('span', {}, t('onboarding.name.placeholder')), h('input', { type: 'text', id: 'pet-name', maxlength: '24', autocomplete: 'off', value: o.petName })),
      h('label', { class: 'field' }, h('span', {}, t('intro.pronouns')), h('select', { onchange: e => { draft.pronouns = e.target.value; } },
        [['', 'none'], ['she', 'she'], ['he', 'he'], ['they', 'they']].map(([id, name]) => h('option', { value: id, selected: draft.pronouns === id }, t('intro.pronouns.' + name))))),
      h('label', { class: 'field' }, h('span', {}, t('intro.caretaker')), h('input', { type: 'text', id: 'caretaker-name', maxlength: '40', autocomplete: 'off', value: o.caretakerName })) ] });
  }
  if (o.step === 'review') {
    return story({ key: 'r' + draft.careMode + language, sky: look?.sky, accent: look?.accent, back, nextLabel: t('onboarding.start'), next: createEgg, body: () => [
      h('h1', {}, o.petName), row(t('intro.home'), biomeName(o.biomeID)), row(t('onboarding.lineage'), worlds.lineages.find(item => item.id === o.lineageID)?.name),
      h('h3', { style: 'font-family:var(--story)' }, t('onboarding.mode')),
      ...['serene', 'standard', 'challenge'].map(id => h('button', { class: 'choice', 'aria-pressed': String(draft.careMode === id), onclick: () => { draft.careMode = id; render(); $('overlay').querySelector('.story').style.animation = 'none'; } },
        h('b', {}, t('mode.' + id)), h('span', {}, t('mode.' + id + '.detail')))),
      h('div', { class: 'pair', style: 'margin-top:16px' },
        h('label', { class: 'field' }, h('span', {}, t('intro.bedtime')), h('input', { type: 'time', value: clock(draft.bedtime), onchange: e => { if (e.target.value) draft.bedtime = minutesOf(e.target.value); } })),
        h('label', { class: 'field' }, h('span', {}, t('intro.wake')), h('input', { type: 'time', value: clock(draft.wake), onchange: e => { if (e.target.value) draft.wake = minutesOf(e.target.value); } }))) ] });
  }
}

function createEgg() {
  const reply = send('onboardingCreate', { careMode: draft.careMode, pronouns: draft.pronouns, bedtimeMinutes: draft.bedtime, wakeMinutes: draft.wake });
  if (!reply.ok) return;
  Object.assign(draft, { biome: null, lineage: null });
  // Texto de creación del paquete narrativo.
  creation = [...worlds.creation];
  render();
}
let creation = [];

function momentText(moment) {
  const p = moment.params;
  switch (moment.kind) {
    case 'hatched': return t('moment.hatched', pet().name);
    case 'evolved': return t('moment.evolved', formName(p.to || p.form));
    case 'stage': case 'stageGrew': return t('moment.stageGrew', t('stage.' + p.stage));
    case 'level': case 'levelUp': return t('moment.levelUp', p.level);
    case 'bondTier': return t('moment.bondTier', t('bond.' + p.tier));
    default: return '';
  }
}

function awayText(item) {
  const p = item.params;
  if (item.kind === 'evolved') return t('away.evolved', '', formName(p.to));
  if (item.kind === 'stage') return t('away.stage', '', t('stage.' + p.stage));
  if (item.kind === 'critical') return t('away.critical', '', t('need.' + p.need).toLowerCase());
  return t('away.' + item.kind);
}

function card(key, title, lines, action, label = t('common.ok')) {
  setChildren($('overlay'), key, () => [h('div', { class: 'moment' }, h('div', { role: 'dialog', 'aria-label': title }, h('h2', {}, title),
    lines?.length ? h('ul', {}, lines.map(line => h('li', {}, line))) : null, h('button', { class: 'primary', id: 'moment-ok', onclick: action }, label)))]);
}

function renderOverlay() {
  const before = overlayName;
  const moment = state.save.pendingMoments?.[0], report = state.save.awayReport;
  if (game) overlayName = 'game';
  else if (state.session === 'corrupted') {
    overlayName = 'recovery';
    card('recovery', t('recovery.title'), [t('recovery.body')], () => { if (confirm(t('settings.reset.confirm'))) startOver(); }, t('recovery.startOver'));
  } else if (!pet() && onboarding) { overlayName = 'prologue'; renderPrologue(); }
  else if (creation.length) { overlayName = 'creation'; card('c' + creation.length, creation[0], null, () => { creation.shift(); render(); }, t('intro.next')); }
  else if (report?.items.length) {
    overlayName = 'away';
    card('away' + report.to, t('away.title', duration((report.to - report.from) / 1000)), report.items.slice(-12).map(awayText), () => command('dismissAwayReport', {}, { silent: true }));
  } else if (moment && momentText(moment)) { overlayName = 'moment'; card(moment.id, momentText(moment), null, () => command('acknowledgeMoment', { id: moment.id }, { silent: true })); }
  else { if (moment) queueMicrotask(() => command('acknowledgeMoment', { id: moment.id }, { silent: true })); overlayName = null; }
  $('overlay').hidden = overlayName === null;
  if (overlayName === null) $('overlay').dataset.key = '';
  if (before !== overlayName) {
    $('bubble').hidden = overlayName !== null || !bubble || sheetName !== null;
    const inGame = !!pet() && state.session !== 'corrupted';
    $('dock').hidden = !inGame || !hatched() || overlayName !== null;
    $('egg').hidden = !inGame || hatched() || overlayName !== null;
    if (!$('dock').hidden) renderDock();
    if (!$('egg').hidden) renderEgg();
  }
}

// ---------- Minijuego ----------

let game = null;
function startGame() {
  hideBubble();
  game = { view: engine.call('gameStart').extra, started: false, bowl: .5 };
  const canvas = h('canvas'), score = h('span', {}, '0'), left = h('span', {}, '');
  const root = h('div', { class: 'game' }, canvas, h('header', {}, score, left, h('button', { class: 'close', id: 'game-close', 'aria-label': t('common.close'), onclick: endGame }, icon('close'))));
  Object.assign(game, { canvas, score, left, root });
  const move = event => { game.bowl = event.clientX / innerWidth; };
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointermove', move);
  $('overlay').dataset.key = 'game';
  $('overlay').replaceChildren(root);
  render();
  gameCard(t('game.rain.title'), t('game.rain.how'), t('game.start'), () => { game.started = true; game.card.remove(); });
}
function gameCard(title, detail, label, action) {
  game.card = h('div', { class: 'moment' }, h('div', {}, h('h2', {}, title), h('p', {}, detail), h('button', { class: 'primary', id: 'game-main', onclick: action }, label)));
  game.root.append(game.card);
}
function endGame() { game = null; $('overlay').dataset.key = ''; render(); }

function stepGame(dt) {
  if (!game) return;
  if (game.started && !game.view.finished) {
    game.view = engine.call('gameStep', { dt, bowl: game.bowl }).extra;
    for (const event of game.view.events) {
      if (event.t === 'caught') { sound.play(event.kind === 'golden' ? 'sparkle' : event.kind === 'mud' ? 'soft' : 'pop'); if (event.kind !== 'clean') haptic(state.save.settings.hapticsEnabled); }
      if (event.t === 'combo') sound.play('coin');
    }
    if (game.view.finished) {
      const current = game, reply = send('gameReport', {}, { silent: true });
      const prize = (reply.events || []).find(event => event.t === 'miniGameRewarded');
      if (game === current) gameCard(t('game.score', game.view.score), !reply.ok ? errorText(reply.error) : prize && (prize.seeds || prize.xp)
        ? t('game.reward', prize.seeds, prize.xp) + (prize.newRecord ? ' · ' + t('game.record') : '') : t('game.noReward'), t('common.ok'), endGame);
    }
  }
  const { canvas, view } = game, ratio = Math.min(2, devicePixelRatio || 1), w = innerWidth, height = innerHeight;
  if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(height * ratio); }
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, height);
  for (const [x, y, kind] of view.drops) {
    const r = kind === 1 ? 15 : 12, cx = x * w, cy = y * height;
    c.fillStyle = ['#5e9fa3', '#d99b3f', '#7a5b43'][kind];
    c.beginPath(); c.moveTo(cx, cy - r * 1.8); c.bezierCurveTo(cx + r * 1.3, cy - r * .2, cx + r, cy + r, cx, cy + r); c.bezierCurveTo(cx - r, cy + r, cx - r * 1.3, cy - r * .2, cx, cy - r * 1.8); c.fill();
  }
  const half = view.bowlHalf * w, bx = view.bowl * w, by = view.bowlY * height;
  c.fillStyle = '#c8704f';
  c.beginPath(); c.moveTo(bx - half, by); c.lineTo(bx + half, by); c.bezierCurveTo(bx + half * .9, by + 38, bx - half * .9, by + 38, bx - half, by); c.fill();
  game.score.textContent = view.score;
  game.left.textContent = Math.ceil(view.remaining) + ' s';
}

// ---------- Depuración ----------

const gallery = { form: null, clip: 'Idle', info: '' };
async function showGallery(change = {}) {
  Object.assign(gallery, change);
  gallery.form ??= art.forms[0];
  const info = await stage.showPreview(gallery.form, gallery.clip);
  gallery.info = `${art.creature(gallery.form).pack} · ${info.clips.length} clips · ${info.triangles} triángulos · ${Math.round(info.loadMs)} ms`;
  gallery.clips = info.clips;
  if (sheetName === 'gallery') renderSheet();
}
function galleryBody() {
  const pick = (value, options, change, id) => h('select', { id, onchange: e => { change(e.target.value); e.target.blur(); } }, options.map(item => h('option', { value: item, selected: item === value }, item)));
  return [h('div', { class: 'row' }, pick(gallery.form, art.forms, form => showGallery({ form }), 'gallery-form'), pick(gallery.clip, gallery.clips || ['Idle'], clip => showGallery({ clip }), 'gallery-clip')),
    h('p', { class: 'note', id: 'gallery-info' }, gallery.info)];
}
function travel(seconds) {
  send('timeTravel', { seconds });
  localStorage.setItem('nido:offset', String(state.clockOffset));
}

// ---------- Gestos sobre la escena ----------

function bindGestures() {
  const node = $('scene'), pointers = new Map();
  let drag = null, pinch = 0;
  const tap = target => {
    if (trayName) return closeTray();
    if (!pet() || overlayName) return;
    if (!hatched()) { if (target === 'bed') command('warmEgg'); return; }
    switch (target) {
      // Tocar es llamar su atención; acariciar es pasar el dedo.
      case 'pet': if (asleep() || !talk('tap')) command('caress', {}, { silent: true }); break;
      case 'bed': command(asleep() ? 'wake' : 'startSleep'); break;
      case 'food': openSheet('food'); break;
      case 'water': command('giveWater'); break;
      case 'toy': command('playWithToy', { toyID: state.basicToy }); break;
    }
  };
  node.addEventListener('pointerdown', event => {
    node.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 1) drag = { x: event.clientX, y: event.clientY, target: hatched() || pet() ? stage.pick(event.clientX, event.clientY) : 'floor', moved: 0, stroke: 0 };
    else { drag = null; const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  node.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch > 0 && distance > 0) stage.setZoom(pinch / distance);
      pinch = distance;
    } else if (drag) {
      const dx = event.clientX - last[0], length = Math.hypot(dx, event.clientY - last[1]);
      drag.moved += length;
      if (drag.target === 'pet') {
        drag.stroke += length;
        if (drag.stroke > 90) { drag.stroke = 0; command('caress', {}, { silent: true }); }
      } else if (drag.moved > 8) stage.setOrbit(-dx * .006);
    }
  });
  const end = event => {
    pointers.delete(event.pointerId);
    if (event.type === 'pointerup' && drag && drag.moved < 8) tap(drag.target);
    if (!pointers.size) drag = null;
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tap(hatched() ? 'pet' : 'bed'); } });
  $('sheet').addEventListener('click', event => { if (event.target === $('sheet')) closeSheet(); });
  $('bubble').addEventListener('click', event => { if (!event.target.closest('button')) hideBubble(); });
  addEventListener('pointerdown', () => sound.unlock(), { capture: true });
  addEventListener('pointerup', () => sound.unlock(), { capture: true });
  addEventListener('keydown', event => { if (event.key === 'Escape') { if (sheetName) closeSheet(); else if (trayName) closeTray(); } });
}

// ---------- Arranque ----------

async function text(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('falta ' + url);
  return response.text();
}

/** Pantalla que detiene la app: fallo del motor o partida abierta en otra pestaña. */
function stopped(title, detail, label, action) {
  if (stage) { stage.paused = true; stage.renderer.setAnimationLoop(null); }
  const loader = $('loader');
  loader.classList.remove('out');
  loader.replaceChildren(h('p', {}, 'NIDO'), h('strong', {}, title), detail && h('small', {}, detail) || '', h('button', { class: 'primary', onclick: action }, label));
}

/** Solo una pestaña puede llevar la partida: dos a la vez se pisarían el guardado. */
function claim(steal = false) {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise(resolve => {
    navigator.locks.request('nido' + (DEBUG ? '-debug' : ''), steal ? { steal: true } : { ifAvailable: true }, lock => {
      resolve(!!lock);
      return lock ? new Promise(() => {}) : null;
    }).catch(() => { halted = true; stopped(t('app.elsewhere'), '', t('app.useHere'), () => { location.hash = 'aqui'; location.reload(); }); });
  });
}
let halted = false;

async function main() {
  const bar = $('loader').querySelector('i');
  const core = '../Packages/GameCore/Sources/GameCore/Resources/', narrative = '../DialogueSystem/Sources/NidoDialogue/Resources/';
  const build = JSON.parse(await text('engine/build.json'));
  const [loaded, balance, catalog, forms, dialogue, worldsText, es, en, catalogArt, biomes] = await Promise.all([
    loadEngine('engine/nido.wasm.gz?v=' + build.engine, p => { bar.style.width = p * 80 + '%'; }, build.bytes),
    text(core + 'balance.json'), text(core + 'catalog.json'), text(core + 'forms.json'),
    text(narrative + 'catalog.es.json'), text(narrative + 'worlds.es.json'), text('i18n/es.json'), text('i18n/en.json'),
    loadArt('data/art.json'), text('data/biomes.json'),
  ]);
  engine = loaded; art = catalogArt;
  engine.onCrash = () => stopped(t('app.crashed'), t('app.crashed.detail'), t('app.retry'), () => location.reload());
  worlds = JSON.parse(worldsText); ambience = JSON.parse(biomes);
  texts = { es: JSON.parse(es), en: JSON.parse(en) };
  setTexts(texts.es);
  const mine = new URLSearchParams(location.hash.slice(1)).has('aqui') ? await claim(true) : await claim();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (!mine) return stopped(t('app.elsewhere'), '', t('app.useHere'), () => { location.hash = 'aqui'; location.reload(); });
  gameMinStage = JSON.parse(catalog).miniGames.find(item => item.id === 'rocio_veloz')?.minStage || 'baby';
  const foodNames = Object.fromEntries(Object.entries(texts.es).filter(([key]) => /^food\.[a-z]+_/.test(key)).map(([key, value]) => [key.slice(5), value]));
  const reply = engine.call('boot', { balance, catalog, forms, dialogue, worlds: worldsText, saves: readSlots(), debug: DEBUG, clockOffset: Number(localStorage.getItem('nido:offset')) || 0,
    foodNames, actions: ACTIONS, renderedBiomes: worlds.biomes.map(item => item.id).filter(id => art.hasBiome(id)) });
  if (!reply.ok) throw new Error(reply.error.code + ' ' + (reply.error.args || []).join('; '));
  stage = new Stage($('stage'), engine, art, reply.extra.clips);
  stage.onMissing = needModel;
  biome = reply.biome ?? null;
  accept(reply);
  await enterPlace('home');
  bar.style.width = '92%';
  if (hatched()) await needModel(pet().formID);
  bindGestures();
  $('loader').classList.add('out');
  if (pet()) send('resume', {}, { silent: true });
  scheduleTalk();
  document.body.dataset.ready = '1';

  let last = performance.now(), nextTick = 0;
  const loop = now => {
    if (halted || engine.crashed) return;
    requestAnimationFrame(loop);
    stepGame(Math.min(.1, (now - last) / 1000));
    last = now;
    placeBubble();
    if (bubble && now > bubble.until && !$('bubble').hidden) hideBubble();
    if (now > nextTick && pet() && !game) {
      nextTick = now + (hatched() ? 3000 : 1000);
      send('tick', {}, { silent: true });
      if (!$('stats').hidden) $('stats').textContent = `${stage.stats.fps} FPS\n${stage.stats.calls} llamadas\n${stage.stats.triangles} triángulos\nescenario ${Math.round(stage.stats.loadMs)} ms`;
    }
    if (now > nextSpontaneous) { scheduleTalk(); if (hatched() && !overlayName && !sheetName && !trayName && !bubble) talk('spontaneous'); }
  };
  requestAnimationFrame(loop);

  document.addEventListener('visibilitychange', () => {
    if (halted || engine.crashed) return;
    stage.paused = document.hidden;
    sound.pause(document.hidden);
    if (document.hidden) engine.call('persist');
    else if (pet()) { hideBubble(); send('resume', {}, { silent: true }); }
  });
  addEventListener('pagehide', () => { if (!halted && !engine.crashed) engine.call('persist'); });
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && !DEBUG) {
    await navigator.serviceWorker.register('sw.js').catch(error => console.warn(error));
    navigator.serviceWorker.ready.then(() => setTimeout(warmCache, 6000));
  }
}

/** Descarga con calma el resto de modelos para poder evolucionar sin conexión. */
async function warmCache() {
  if (navigator.connection?.saveData) return;
  // La primera visita carga antes de que el modo sin conexión esté activo: se repasa todo lo ya usado.
  const seen = performance.getEntriesByType('resource').map(item => item.name).filter(url => url.startsWith(location.origin));
  for (const url of new Set([location.href.split('?')[0], ...seen, ...art.urls().map(item => new URL(item, location.href).href)])) {
    try { if (!await caches.match(url)) await (await fetch(url)).arrayBuffer(); } catch { return; }
  }
  document.body.dataset.offline = '1';
}

if (DEBUG) window.nido = { get state() { return state; }, get stage() { return stage; }, send: (...args) => send(...args), command: (...args) => command(...args), travel, speak };

main().catch(error => {
  console.error(error);
  const loader = $('loader');
  loader.querySelector('small').textContent = 'No se pudo cargar NIDO. ' + error.message;
  loader.append(h('button', { class: 'primary', onclick: () => location.reload() }, 'Reintentar'));
});
