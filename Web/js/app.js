// Interfaz de NIDO. Las reglas viven en el motor Swift: aquí se envían comandos y se representa su respuesta.
import { loadEngine } from './core.js';
import * as vault from './vault.js';
import { loadArt } from './art.js';
import { Stage, portraits } from './stage.js';
import { Sound, haptic } from './sound.js';
import { Prologue } from './prologue.js';
import { MemoryBoard } from './memory.js';
import { GardenBoard } from './garden.js';
import { PulseBoard } from './pulse.js';
import { Active, ACTIVE } from './active.js';
import { fillScreen, tall } from './screen.js';
import { t, h, icon, drawing, pic, usePictures, setTexts, duration, clock, minutesOf, formName } from './ui.js';
import { Chores } from './chores.js';
import { Decor } from './decor.js';
import { Meter } from './meter.js';
import { Groom } from './groom.js';
import { Profile } from './profile.js';
import { LifeSheet, lifeToast, lifeLines, foodPic, learnCrops, LIFE_JOURNAL, NEED_ART, DOING_ART, skyArt } from './life.js';
import { Menus } from './menus.js';
import { Village } from './village.js';
import { Outing, PLACE_BIOME } from './outing.js';
import { Finds, findArt, giftList } from './finds.js';

fillScreen();
const DEBUG = new URLSearchParams(location.search).has('debug');
const $ = id => document.getElementById(id);
// Acciones que la interfaz ofrece de verdad; el motor de diálogo solo puede sugerir estas.
const ACTIONS = ['feed', 'water', 'caress', 'play', 'bath', 'toilet', 'sleep', 'rest', 'clean', 'journal'];
const STAGES = ['egg', 'newborn', 'baby', 'child', 'juvenile', 'teen', 'youngAdult', 'adult', 'veteran'];

let engine, stage, art, worlds, ambience;
let state = null, onboarding = null, biome = null;
let texts = {}, language = 'es', gameMinStage = 'baby', gameList = [];
/** Lo que está desplegado sobre la casa: `care` las acciones, `menu` todo lo demás. En reposo, nada. */
let drawerName = null;
let sheetName = null, trayName = null, overlayName = null, bubble = null, nextSpontaneous = Infinity;
let received = 0;
const sound = new Sound();

// ---------- Comunicación con el motor ----------

function toast(text, art = null) {
  const node = $('toast');
  node.replaceChildren(...(art ? [pic(art, 38)] : []), text);
  node.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('on'), 2600);
}

function errorText(error) {
  const [a, b] = error.args || [];
  if (error.code === 'stageTooYoung') return t('error.stageTooYoung', t('stage.' + a));
  if (error.code === 'outOfSeason') return t('error.outOfSeason', t('season.in.' + a));
  const key = 'error.' + error.code;
  if (texts[language][key + '.' + a]) return t(key + '.' + a);
  return texts[language][key] ? t(key, a, b) : t('error.generic');
}

const EVENT_SOUNDS = {
  // Comer, beber, bañarse y jugar suenan cuando la criatura lo hace de verdad (`CUES`), no al pulsar.
  outingGot: 'pop', storyStep: 'sparkle', stallDeal: 'coin', outingStarted: 'chirp', caressed: 'purr', accident: 'sad', roomCleaned: 'sparkle', messScooped: 'pop', messWiped: 'soft', flushed: 'flush', toiletPraised: 'sparkle', urge: 'chirp',
  fellAsleep: 'sleep', wokeUp: 'chirp', lampChanged: 'tap', bought: 'coin', miniGameRewarded: 'coin', leveledUp: 'levelUp', bondTierReached: 'sparkle',
  evolved: 'levelUp', hatched: 'hatch', eggWarmed: 'soft', eggCreated: 'sparkle', refusedFood: 'sad', refusedWater: 'sad', needBecameCritical: 'sad',
  fellIll: 'sad', becameGrave: 'sad', died: 'sad', pulledThrough: 'levelUp', examined: 'tap', treated: 'soft', recovered: 'sparkle', brushed: 'splash', caredAtClinic: 'sparkle',
  found: 'sparkle', findGroupDone: 'levelUp', harvested: 'sparkle', sown: 'sow', cooked: 'sparkle', painted: 'sparkle', projectDone: 'levelUp', projectWanted: 'tap', craftLevel: 'levelUp', growthTask: 'sparkle', habitLearned: 'sparkle', didHabit: 'soft', scene: 'chirp', questCompleted: 'sparkle', questClaimed: 'coin', medalEarned: 'levelUp', skillLevel: 'sparkle', talentChosen: 'sparkle', guestArrived: 'knock', guestLeft: 'soft', errandPosted: 'page', errandDone: 'coin', tripStarted: 'soft', tripEnded: 'soft',
};

/** Lo que suena mientras la escena ocurre: pasos, mordiscos, agua, pompas. */
const CUES = { 'shower:on': () => sound.water(1), 'shower:off': () => sound.water(0) };
const cue = (name, force) => { if (active?.on) return; if (name === 'birth' && acting) acting = performance.now() + 3800; if (CUES[name]) CUES[name](); else if (force !== undefined) sound.play(name, sound.settings.effectsVolume * Math.min(1, .25 + force * .75)); else sound.play(name); };

/** Cuidados que se ven hacer. Lo que diga sobre ellos espera a que termine y dé las gracias. */
const BIG = new Set(['hatched', 'evolved']);
const DEEDS = new Set(['ate', 'drank', 'played', 'bathed', 'usedToilet']);
let owed = null, acting = 0;       // mientras actúa, las tarjetas de nivel y premios esperan
function thank(signals) {
  for (const name of signals) groom?.signal(name);
  if (acting && signals.some(name => name.startsWith('swap:'))) acting = performance.now() + 4200;
  if (!signals.some(name => name.startsWith('thanks:'))) return;
  if (acting) acting = performance.now() + 2600;
  if (!owed) return;
  const say = owed.say; owed = null;
  speak(say);
}

function send(op, args = {}, { silent = false } = {}) {
  const reply = engine.call(op, args);
  accept(reply);
  // Lo que hace por su cuenta se cuenta en una línea. Lo ocurrido durante una ausencia ya sale en su resumen.
  for (const event of reply.events || []) {
    if (decor?.on) continue;
    if (event.t === 'scene') toast(t('scene.did.' + event.id, event.seeds));
    else if (event.t === 'urge' && op !== 'resume') toast(t('toilet.urge', pet().name));
    else if (event.t === 'toiletPraised') toast(t('toilet.praised'));
    else if (event.t === 'didHabit' && op !== 'resume') toast(t('habit.did.' + event.v0));
    else if (event.t === 'questCompleted' && !sheetName) { const quest = quests().find(item => item.id === event.id); if (quest) toast(t('goals.done', goalText(quest.metric, quest.target))); }
    else if (event.t === 'skillLevel') toast(t('skills.up', t('skill.' + event.skill), event.level));
    else if (event.t === 'growthTask') { if (!sheetName) toast(t('growth.task', goalText(event.metric, state.goals?.growth?.tasks.find(item => item.metric === event.metric)?.target ?? 1), event.done, event.need)); }
    else if (finds.toast(event)) { if (op !== 'resume') { const { text, art } = finds.toast(event); toast(text, art); } }
    else if (chores?.on && ['tended', 'sown', 'harvested', 'seedsFound'].includes(event.t)) continue;
    else if (op !== 'resume' && lifeToast(event, op !== 'cmd')) toast(lifeToast(event, op !== 'cmd'));
    else if (op !== 'resume' && outing.toast(event)) toast(...outing.toast(event));
    else if (op !== 'resume' && (op === 'cmd' || !sheetName)) { const text = village.toast(event); if (text) toast(text); }
    else if (event.t === 'medalEarned') toast(t('medal.earned', t('medal.' + event.id)));
  }
  if (!reply.ok && !silent) toast(errorText(reply.error));
  return reply;
}

function command(name, args = {}, options = {}) {
  const reply = send('cmd', { name, ...args }, options);
  if (reply.ok) haptic(state.save.settings.hapticsEnabled);
  else if (sheetName) {
    // El motor no aceptó el cambio: el control vuelve a mostrar lo que de verdad está guardado.
    const field = document.activeElement;
    if (field?.type === 'time') field.blur();
    if (field?.type !== 'text') { const body = $('sheet').querySelector('.body'); if (body) body.dataset.key = ''; renderSheet(); }
  }
  return reply;
}

function accept(reply) {
  if (reply.state) { state = reply.state; received = performance.now(); }
  onboarding = reply.onboarding ?? null;
  biome = reply.biome ?? null;
  if (reply.stage) stage.applyStage(reply.stage);
  stage.away = sheltered() || dead();
  if (stage.away) hideBubble();
  let voiced = false;
  for (const event of reply.events || []) {
    const name = EVENT_SOUNDS[event.t];
    if (name && !voiced) { sound.play(name); voiced = true; }
    outing.event(event);
    if (event.t === 'eggWarmed') stage.playEgg('Warm');
    if (event.t === 'ate') stage.fx.serve(event.foodID);
    if (event.t === 'friendAct' && event.act === 'snack') stage.guest.food = event.what;
    if (event.t === 'tended' && !chores?.on) sound.play({ till: 'dig', water: 'splash', weed: 'rustle', compost: 'dig', harvest: 'pop' }[event.action]);
  }
  if (engine.saveError && !accept.warned) { accept.warned = true; toast(t('app.saveFailed')); }
  if (!engine.saveError) accept.warned = false;
  if (place() !== aimed) { aimed = place(); enterHome(); }
  else if (lot && lot === aimed && !village.away && reply.state?.home) stage.raiseHouse(false, reply.state.home.plan);
  restock();
  const deed = (reply.events || []).some(event => DEEDS.has(event.t)) && lot && !document.hidden;
  const big = (reply.events || []).some(event => BIG.has(event.t));
  if ((deed || big && !document.hidden) && !stage.covered && !stage.cine) acting = performance.now() + 30000;
  render();
  if (reply.say) { if (deed) owed = { say: reply.say, until: performance.now() + 30000 }; else speak(reply.say); }
}

const pet = () => state?.save.pet;
const hatched = () => !!pet() && pet().stage !== 'egg';
const sheltered = () => pet()?.status === 'sheltered';
const dead = () => pet()?.status === 'dead';
const grave = () => !!state?.vital?.grave && !dead();
const asleep = () => !!pet()?.sleep.isAsleep;

// ---------- Escena ----------

function atmosphere() {
  const where = outing.on ? PLACE_BIOME[outing.now.place] : village.away ? village.here.biome : biome || prologue?.biome || (stage.cine ? 'cloudisles' : null), look = ambience.biomes[where] || null;
  document.documentElement.style.setProperty('--accent', look?.accent || '');
  if (!look) document.documentElement.style.removeProperty('--accent');
  stage.setTint(look?.tint, look?.accent);
  stage.setMood(state.snapshot?.mood);
  stage.setSky(state.sky, where);
  stage.setMotes(look?.motes);
  stage.setLighting(state.phase, state.save.home.lampOn);
  sound.setSky(stage.world ? state.sky : null);
  sound.setBiome(look, state.phase === 'night' || state.phase === 'dusk', where);
}

let placing = Promise.resolve(), lot = null, aimed = null;
/** Dónde está la criatura: en su hogar o en casa de alguien. */
const place = () => village.away ? village.here.biome + ':' + village.here.who : biome && biome + ':';
/** Carga el escenario de donde esté. Es uno solo: dentro, la criatura va y viene cuando quiere. */
function enterHome() {
  placing = placing.then(async () => {
    const want = place(), moving = lot !== null;
    // Recién elegido: es el sitio que ya se está viendo, así que no hay telón.
    if (want && stage.trial && want === stage.trial + ':') { stage.trial = null; const reply = await stage.setHome(biome, true).catch(error => { console.error(error); return null; }); lot = want; if (reply) accept(reply); return; }
    if (want) stage.trial = null;
    if (!want || lot === want) return;
    hideBubble(); $('stage').classList.add('away');
    // De un sitio a otro se cambia con el telón echado.
    if (moving) await new Promise(done => setTimeout(done, 300));
    try { const reply = await stage.setHome(want.split(':')[0], moving); lot = want; if (reply) accept(reply); }
    catch (error) { console.error(error); toast(t('app.modelFailed')); }
    $('stage').classList.remove('away');
  });
  return placing;
}

/** Mirar una zona mueve la cámara, nunca a la criatura. Al rato vuelve con ella. */
function look(zone) { stage.look(zone); render(); }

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
  bath: () => bathe(), toilet: () => command('useToilet'), sleep: () => command('startSleep'), rest: () => command('startSleep'),
  clean: () => tidy(), clinic: () => openSheet('clinic'), journal: () => { menus.album = 'diary'; openSheet('album'); },
};
const suggestionLabel = { feed: 'action.feed', water: 'action.water', caress: 'action.caress', play: 'action.play', bath: 'action.bath', toilet: 'action.toilet',
  sleep: 'action.sleep', rest: 'action.sleep', clean: 'action.clean', clinic: 'clinic.title', journal: 'journal.title' };

/** Baño con el dedo; si ahora no puede ser así, el de siempre. */
const bathe = () => groom?.start('bath') || command('bath');
/** Limpia la casa: la cámara va de una cosa a otra, recoge o frota, y al final pasa el polvo. */
let tidying = false;
async function tidy() {
  if (tidying) return;
  tidying = true;
  const wait = ms => new Promise(done => setTimeout(done, document.body.classList.contains('still') ? 60 : ms));
  try {
    for (let turn = 0; turn < 24; turn++) {
      // Si salta una tarjeta o se abre un menú, espera; no se deja la casa a medias.
      for (let i = 0; i < 400 && (sheetName || overlayName); i++) await wait(300);
      if (sheetName || overlayName) break;
      const mess = [...stage.fx.messes.items.values()][0];
      if (!mess) break;
      stage.lookAt(mess.x, mess.z, 2.5); await wait(420);
      for (let i = 0; i < 6 && !stage.fx.messes.rub(mess.id, .25); i++) await wait(170);
      await wait(380);
    }
    if (state.save.home.toiletFull) command('flushToilet', {}, { silent: true });
    if (!state.save.home.messes?.length && (state.snapshot?.roomDirt ?? 0) > 5) command('cleanRoom', { room: pet().room });
  } finally { tidying = false; render(); }
}

function speak(say) {
  const node = $('bubble');
  const replies = [];
  // Con un malestar, descansar no es la respuesta: se propone la clínica.
  if (say.suggestion === 'rest' && state.snapshot?.suggestion === 'clinic') say = { ...say, suggestion: 'clinic' };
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
  if (say.nonverbal || Math.random() < .5) sound.play(['sad', 'sick'].includes(say.mood) ? 'sad' : 'chirp');
  scheduleTalk();
}

/** En la clínica la escena sube para que se vea a la criatura por encima de la hoja. */
function liftCreature() {
  const panel = $('sheet').querySelector('.panel'), anchor = stage.bubbleAnchor();
  if (!panel || !anchor || innerWidth > tall()) { stage.sinkGoal = 0; return; }
  const top = $('hud').getBoundingClientRect().bottom, room = panel.getBoundingClientRect().top - top;
  stage.sinkGoal = Math.max(-tall() * .4, Math.min(0, stage.sink + top + room * .16 - anchor.y));
}

function hideBubble() { bubble = null; $('bubble').hidden = true; }
function scheduleTalk() { nextSpontaneous = performance.now() + 30000 + Math.random() * 30000; }

function placeBubble() {
  const node = $('bubble');
  if (sheetName === 'clinic') { liftCreature(); return; }
  if (!bubble || node.hidden) { stage.sinkGoal = 0; return; }
  // Mirando el jardín mientras está en casa, lo que diga espera a que se vuelva a mirarla.
  node.classList.toggle('apart', stage.apart); if (stage.apart) { stage.sinkGoal = 0; return; }
  const anchor = stage.bubbleAnchor() || { x: innerWidth / 2, y: tall() * .45 };
  // Los menús de la derecha siempre quedan libres: el bocadillo se estrecha si hace falta.
  const side = document.querySelector('.side')?.getBoundingClientRect(), upright = innerWidth <= tall(), edge = upright && side?.width ? side.left - 8 : innerWidth - 16;
  node.style.maxWidth = upright ? Math.min(320, edge - 16) + 'px' : '';
  const width = node.offsetWidth, height = node.offsetHeight;
  // En pantallas bajas no cabe encima de la criatura: va a su lado.
  const top = Math.max($('open-needs')?.getBoundingClientRect().bottom ?? 0, $('gauges').getBoundingClientRect().bottom) + 8, beside = innerWidth > tall() && (tall() < 560 || anchor.y - top < height + 14);
  const x = Math.max(16, Math.min(edge - width, beside ? (anchor.x + 50 + width > edge && anchor.x - 50 - width > 16 ? anchor.x - 50 - width : anchor.x + 50) : anchor.x - width / 2));
  // Entre la cabecera y las acciones, nunca encima de ellas.
  const talking = !!node.querySelector('button'), floor = $('dock').hidden ? tall() - 16 : (!talking && !$('guide').hidden ? $('guide') : $('dock')).getBoundingClientRect().top - 14;
  const y = Math.max(top, Math.min(floor - height, anchor.y - height - 14));
  // Si el bocadillo es alto, la escena baja un poco para que se siga viendo a quien habla.
  stage.sinkGoal = beside ? 0 : Math.max(0, Math.min(tall() * .2, stage.sink + top + height + 14 - anchor.y));
  node.style.transform = `translate(${x}px, ${y}px)`;
  node.style.setProperty('--tail', Math.max(26, Math.min(width - 26, anchor.x - x)) + 'px');
  node.classList.toggle('below', beside || y > anchor.y - height - 8);
}

// ---------- Pantalla principal ----------

/** Preferencias del aparato. En modos privados el almacenamiento puede negarse: entonces no se recuerdan. */
const pref = {
  get(key) { try { return localStorage.getItem('nido:' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('nido:' + key, value); } catch { /* sin almacenamiento */ } },
};

let pressed = null, postponed = false;
function setChildren(node, key, build) {
  if (node.dataset.key === key) return;
  // Un control no se sustituye mientras hay un dedo encima: el toque se perdería. Se repinta al soltar.
  if (node.dataset.key && pressed && node.contains(pressed)) { postponed = true; return; }
  const focused = node.contains(document.activeElement) ? document.activeElement.id : '';
  node.dataset.key = key;
  node.replaceChildren(...build().filter(Boolean));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}
function released() {
  pressed = null;
  if (postponed) setTimeout(() => { if (!pressed) { postponed = false; render(); } }, 60);
}

/** Pregunta antes de algo que no se puede deshacer. */
function ask(title, detail, label, action) {
  const node = $('ask'), before = document.activeElement;
  const close = () => { node.hidden = true; node.replaceChildren(); shield(); before?.focus?.({ preventScroll: true }); };
  node.replaceChildren(h('div', { class: 'moment center' }, h('div', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), h('p', {}, detail),
    h('div', { class: 'answers' }, h('button', { class: 'quiet', id: 'ask-no', onclick: close }, t('common.cancel')), h('button', { class: 'primary danger', id: 'ask-yes', onclick: () => { close(); action(); } }, label)))));
  node.hidden = false;
  shield();
  $('ask-no').focus({ preventScroll: true });
}

/** Lo que queda detrás de una ventana no se puede tocar ni enfocar. */
function shield() {
  const asking = !$('ask').hidden, sheet = sheetName !== null, over = overlayName !== null;
  for (const id of ['hud', 'dock', 'egg', 'scene', 'bubble', 'marks', 'guide']) $(id).inert = asking || sheet || over;
  $('sheet').inert = asking || over;
  $('overlay').inert = asking;
}

function render() {
  if (!state) return;
  stage.yard.sync(village.away && state.life ? { ...state.life, plots: state.village.plots, projects: state.life.projects.map(item => ({ ...item, phase: state.village.works.includes(item.id) ? 3 : 0 })), artworks: [] } : state.life); stage.yard.songs = state.active?.songs; chores?.sync(); decor?.sync();
  if (document.body.classList.contains('still') !== state.save.settings.reduceMotion) { document.body.classList.toggle('still', state.save.settings.reduceMotion); stage.applyMotes(); }
  sound.apply(state.save.settings);
  atmosphere();
  if (state.save.settings.language !== language && texts[state.save.settings.language]) {
    language = state.save.settings.language;
    setTexts(texts[language]);
    hideBubble();
    document.documentElement.lang = language;
    for (const id of ['hud', 'dock', 'egg']) $(id).dataset.key = '';
  }
  const inGame = !!pet() && state.session !== 'corrupted';
  $('hud').hidden = !inGame;
  layers();
  if (inGame) { renderHud(); renderBottom(); }
  $('scene').setAttribute('aria-label', !inGame ? 'NIDO' : hatched() ? t('scene.pet', pet().name, moodText()) : t('scene.egg'));
  if (sheetName) renderSheet();
  renderOverlay();
  $('stats').hidden = pref.get('stats') !== '1';
  shield();
}

/** Abajo hay una sola cosa a la vez: las acciones, el huevo o el aviso del refugio. */
function layers() {
  const free = !!pet() && state.session !== 'corrupted' && overlayName === null, acting = hatched() && !sheltered() && !dead(), out = outing.sync(), visit = village.sync(free && acting && !trayName && !sheetName && !out);
  $('dock').hidden = !free || !acting || visit || village.away || out;
  $('egg').hidden = !free || acting || dead();
  if ($('dock').hidden && drawerName === 'care' || !free) drawerName = null;
  for (const name of ['care', 'menu']) document.body.classList.toggle('drawer-' + name, drawerName === name || name === 'care' && !!trayName);
  // La tarjeta de guía acompaña el primer día. Después, el siguiente paso espera en el menú.
  $('guide').hidden = $('dock').hidden || !!drawerName || !!trayName || !state.guide || !!state.save.pause || pet().stage !== 'newborn' || !!menus.step()?.calm;
  if (!$('guide').hidden) menus.card($('guide'));
}
function renderBottom() {
  renderWish();
  if (dead()) return;
  if (sheltered()) renderShelter(); else if (hatched()) renderDock(); else renderEgg();
}
function renderShelter() {
  setChildren($('egg'), 'shelter' + language, () => [
    h('h2', {}, t('shelter.title')), h('p', {}, t('shelter.body')),
    h('button', { class: 'primary', id: 'leave-shelter', onclick: () => { sound.play('soft'); command('leaveShelter'); } }, t('settings.leaveShelter')),
  ]);
}

const moodText = () => state.save.pause ? t('settings.pause') : sheltered() ? t('shelter.title') : state.snapshot ? t('mood.' + state.snapshot.mood) : t('egg.title');

const skillNews = () => state.skills?.openSlots > 0;

/** Los cuatro menús, siempre con su nombre. El punto avisa de que hay algo que recoger. */
const MENU = [['path', 'leaf', () => state.goals?.claimable ? t('goals.pending') : ''], ['home', 'home', () => state.life?.plots.some(plot => plot.stage === 'ripe') ? t('plot.ripe') : state.home?.next?.ready ? t('house.ready') : ''], ['village', 'social', () => state.village.news ? t('village.pending') : state.village.here && !state.village.here.away ? t('village.now') : ''], ['out', 'map', () => state.outings?.places.some(place => !place.why && outing.pending(outing.current(place.id))) ? t('outing.go') : ''], ['album', 'book'], ['settings', 'gear']];
function side(id, art, news) {
  const inside = hatched() && !sheltered() && !dead(), alert = inside ? news?.() : '';
  if (id === 'path' && !(inside && state.guide) || id === 'home' && !inside || id === 'out' && !(inside && state.outings) || id === 'village' && !(inside && state.village?.friends.some(item => item.met))) return null;
  return h('button', { class: alert ? 'news' : '', id: 'open-' + id, 'aria-label': alert ? `${t('menu.' + id)}. ${alert}` : null, onclick: () => { sound.play('tap'); if (id === 'album') menus.album = null; if (id === 'village') village.friend = null; openSheet(id); } }, drawing(art, 30), h('span', {}, t('menu.' + id)));
}
/** El tiempo que hace, de un vistazo. Tocarlo lleva al huerto, que es a lo que más le importa. */
function skyBadge() {
  const { kind, season } = state.sky, look = skyArt(kind, state.phase === 'night'), open = !sheltered() && !village.away && !!state.life;
  return h('button', { class: 'sky-badge ' + season, id: 'open-sky', disabled: !open, 'aria-label': t('sky.now', t('sky.' + look), t('season.' + season)), onclick: () => { sound.play('tap'); openLife('garden'); } }, pic('sky_' + look, 38), pic('season_' + season, 20));
}
const menuStep = () => hatched() && !sheltered() && !dead() && state.guide && !state.save.pause ? menus.step() : null;
/** Lo siguiente que conviene hacer, en una línea dentro del menú. */
function menuNow() {
  const s = menuStep(); if (!s || s.calm) return null;
  return h('button', { class: 'now', id: 'menu-step', onclick: () => { sound.play('tap'); closeTray(); s.go(); } }, s.art, h('span', {}, h('small', {}, s.label), h('b', {}, s.text)));
}
function renderHud() {
  const s = state.snapshot, worst = s?.wish ? s.bands[s.wish] : '', ripe = !!state.life?.plots.some(plot => plot.stage === 'ripe');
  setChildren($('hud'), [language, pet().name, moodText(), worst, hatched(), asleep(), sheltered(), dead(), !!state.goals, !!state.goals?.claimable, skillNews(), !!state.guide, pet().formID, ripe, village.away, state.village?.news > 0, state.village?.here?.who, state.village?.friends.some(item => item.met), !!state.home?.next?.ready, state.outings?.places.map(place => place.why ?? '').join(), state.outings?.stories.map(story => story.state).join(), state.sky?.kind, state.sky?.season, state.phase === 'night', $('dock').hidden, lifeSheet.chipKey(), drawerName === 'menu' && menuStep()?.text].join('|'), () => [
    h('button', { class: 'tag' + (skillNews() ? ' news' : ''), id: 'open-needs', 'aria-label': skillNews() ? `${pet().name}, ${moodText()}. ${t('skills.pending')}` : null, onclick: () => { if (hatched()) openProfile(); } },
      state.guide ? h('span', { class: 'ring small', id: 'stage-ring' }, h('span', {}, portrait(pet().formID))) : h('span', { class: 'dot ' + worst }), h('span', {}, h('b', {}, pet().name), h('small', {}, moodText()))),
    !village.away && h('button', { class: 'fab' + (MENU.some(([id, , news]) => side(id, 'leaf', news)?.classList.contains('news')) ? ' news' : ''), id: 'fab-menu', 'aria-label': t('hud.menu'), 'aria-expanded': String(drawerName === 'menu'), onclick: () => { sound.play('tap'); openDrawer('menu'); } }, icon('menu')),
    !village.away && h('nav', { class: 'side', 'aria-label': t('hud.menu') }, menuNow(), h('div', { class: 'places' }, MENU.map(([id, art, news]) => side(id, art, news)).filter(Boolean)), state.sky && hatched() && !dead() && skyBadge(),
      hatched() && !dead() && !sheltered() && !asleep() && lifeSheet.chip(() => openLife({ cook: 'kitchen', paint: 'art', build: 'works', gather: 'works' }[state.life.doing?.id] ?? (state.life.doing?.plot != null ? 'garden' : 'crafts')))),
    !$('dock').hidden && h('button', { class: 'fab', id: 'fab-care', 'aria-expanded': String(drawerName === 'care'), onclick: () => { sound.play('tap'); openDrawer('care'); } }, drawing('care', 32), h('span', {}, t('dock.care'))),
  ].filter(Boolean));
  lifeSheet.chipBar($('hud'));
}


/** Cómo está de un vistazo: seis medidores que se vacían y cambian de color, y el aviso si está grave. */
const GAUGES = [['satiety', 'food', 'feed'], ['hydration', 'water', 'water'], ['energy', 'sleep', 'sleep'], ['happiness', 'care', 'caress'], ['stimulation', 'yarn', 'play'], ['hygiene', 'bath', 'bath'], ['bathroom', 'toilet', 'toilet']];
function renderGauges() {
  $('stage-ring')?.style.setProperty('--p', Math.round((state.guide?.whole ?? 0) * 100));
  const node = $('gauges'), show = hatched() && !sheltered() && !dead() && overlayName === null && !village.away;
  node.hidden = !show;
  if (!show) return;
  const needs = pet().needs, bands = state.snapshot.bands, vital = state.vital;
  node.style.setProperty('--tag', Math.round($('open-needs').getBoundingClientRect().right) + 'px');
  const short = GAUGES.filter(([kind]) => ['low', 'critical'].includes(bands[kind]));
  // Solo sale lo que falta. Si está bien, aquí no hay nada.
  setChildren(node, language + grave() + short.map(item => item[0]), () => [
    short.length ? h('button', { class: 'gauges', id: 'open-gauges', 'aria-label': t('hud.needs'), onclick: () => openProfile() }, short.map(([kind, art]) => h('span', { class: 'gauge', 'data-need': kind }, drawing(art, 22)))) : null,
    grave() ? h('button', { class: 'alarm', id: 'open-grave', onclick: () => openSheet('clinic') }, drawing('clinic', 26), h('span', {}, h('b', {}, t('vital.title')), h('small', { id: 'grave-left' }))) : null,
  ].filter(Boolean));
  for (const gauge of node.querySelectorAll('.gauge')) {
    const kind = gauge.dataset.need;
    gauge.style.setProperty('--p', Math.round(needs[kind]));
    gauge.className = 'gauge ' + bands[kind];
  }
  if (grave()) $('grave-left').textContent = vital.secondsLeft == null ? t('vital.stable') : t('vital.left', duration(vital.secondsLeft));
}

function eggSeconds() { return Math.max(0, (state.eggRemaining ?? 0) - (performance.now() - received) / 1000); }

function renderEgg() {
  setChildren($('egg'), 'egg' + language, () => [
    h('h2', {}, t('egg.title')), h('p', { id: 'egg-left' }), h('div', { class: 'meter' }, h('i', { id: 'egg-bar' })),
    h('button', { class: 'primary', id: 'warm', onclick: () => command('warmEgg') }, t('egg.warm')),
  ]);
  $('egg-left').textContent = t('egg.remaining', duration(eggSeconds()));
  // Cuando falta poco, se mueve solo de vez en cuando.
  if (eggSeconds() < 30 && Math.floor(eggSeconds()) % 6 === 0) stage.playEgg('Wiggle');
  $('egg-bar').style.width = Math.round((state.eggProgress ?? 0) * 100) + '%';
}

/** Lo que le hace falta, dibujado sobre su cabeza: tocarlo es atenderlo. */
const WISH_ART = { feed: 'food', water: 'water', play: 'yarn', caress: 'hand', bath: 'bath', toilet: 'toilet', clean: 'clean', clinic: 'clinic', sleep: 'sleep', rest: 'sleep' };
function renderWish() {
  const s = state.snapshot, need = !outing.on && hatched() && !asleep() && !sheltered() && !state.save.pause && !village.shown && WISH_ART[s?.suggestion] ? s.suggestion : null, node = $('wish');
  node.dataset.need = need || '';
  if (need) { setChildren(node, need + language, () => [drawing(WISH_ART[need], 30)]); node.rail = $('fab-menu')?.getBoundingClientRect() ?? null; }
  node.setAttribute('aria-label', need ? t(suggestionLabel[need]) : '');
}
function placeWish() {
  const node = $('wish'), at = node.dataset.need && $('bubble').hidden && !acting && !overlayName && !sheetName && !trayName ? stage.bubbleAnchor() : null;
  node.hidden = !at || at.y < 90 || at.x < 0 || at.x > innerWidth;
  if (!node.hidden) {
    // Nunca encima de un botón fijo: se aparta de la columna de la derecha y no baja hasta el banco.
    const rail = node.rail, low = innerHeight - (state.guide ? 262 : 176), y = Math.min(at.y - 62, low), x = rail && y < rail.bottom + 6 && y + 54 > rail.top - 6 ? Math.min(at.x - 26, rail.left - 60) : at.x - 26;
    node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  // La visita también lo dice con un dibujo: tocarlo la atiende.
  const guest = $('wish-guest'), here = village.here, above = here && !here.away && !outing.on && !village.open && hatched() && !asleep() && !overlayName && !sheetName && !trayName && !chores?.on && !decor?.on ? stage.bubbleAnchor(stage.fx.guest) : null;
  guest.hidden = !above; if (!above) return;
  // Fuera de cuadro no se pierde: se queda en el borde con su cara, y al tocarla la cámara va a buscarla.
  const side = above.x < 20 ? -1 : above.x > innerWidth - 20 ? 1 : 0, far = side || above.y < 150 || above.y > innerHeight - 190, name = here.wish ?? 'more', key = (far ? here.who : '') + name + language;
  if (guest.dataset.need !== key) {
    guest.dataset.need = key; guest.setAttribute('aria-label', t('village.attend') + ': ' + village.name(here.who));
    const art = size => pic({ greet: 'ui_hand', snack: 'ui_snack', play: 'ui_play', more: 'ui_care' }[name], size); guest.replaceChildren(...far ? [village.face(village.one(here.who)), h('i', {}, art(22))] : [art(30)]); guest.className = far ? 'far' : '';
  }
  // Lo que dice y sus respuestas van delante: si la señal cae encima, se pone a su lado.
  const talk_ = $('bubble').hidden ? null : $('bubble').getBoundingClientRect(), put = (x, y) => {
    if (talk_ && x + 60 > talk_.left && x < talk_.right + 6 && y + 66 > talk_.top && y < talk_.bottom + 14) { const left = talk_.left - 62, right = talk_.right + 8, roomy = [left, right].filter(v => v >= 4 && v <= innerWidth - 58); if (roomy.length) x = roomy.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; else y = talk_.bottom + 16; }
    guest.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  if (far) { const right = above.x > innerWidth / 2, x = side ? right ? innerWidth - 64 : 10 : Math.max(10, Math.min(innerWidth - 64, above.x - 27)), low = innerHeight - (state.guide ? 262 : 176); put(x, Math.max(right ? Math.min(336, low - 60) : 192, Math.min(low, above.y))); return; }
  // Si las dos señales chocan, la de la visita se aparta.
  const crowd = !node.hidden && Math.hypot(at.x - above.x, at.y - above.y) < 56 ? (above.x >= at.x ? 1 : -1) * (58 - Math.abs(above.x - at.x)) : 0;
  put(Math.max(4, Math.min(innerWidth - 58, above.x - 26 + crowd)), above.y - 62);
}

/** Sobre cada bancal que pide algo, el dibujo de lo que pide: tocarlo es hacerlo. */
function placeMarks() {
  const free = state?.life && !outing.on && !village.away && !village.shown && hatched() && !asleep() && !acting && !overlayName && !sheetName && !trayName && !chores?.on && !decor?.on && !dead() && !sheltered() && ($('bubble').hidden || stage.apart || !$('bubble').querySelector('button')), node = $('marks');
  node.hidden = !free;
  if (!free) return;
  const placed = [];
  state.life.plots.forEach((plot, i) => {
    const mark = node.children[i] ?? node.appendChild(h('button', { class: 'mark', onclick: event => tapPlot(i, event) })), busy = state.life.doing?.plot === i;
    const need = busy ? null : plot.chore, at = need && stage.overBed(i);
    // El bancal que cae fuera del encuadre deja su señal en el borde: tocarla lleva hasta él.
    if (at) at.x = Math.max(34, Math.min(innerWidth - 34, at.x));
    // Si allí ya hay otra, se pone debajo.
    if (at) for (const other of placed) if (Math.abs(other.x - at.x) < 56 && Math.abs(other.y - at.y) < 58) at.y = other.y + 58;
    mark.hidden = !at || at.y < Math.min(170, innerHeight * .3) || at.y > innerHeight - Math.min(130, innerHeight * .24);
    if (mark.hidden) return;
    placed.push(at);
    if (mark.dataset.need !== need + language) { mark.dataset.need = need + language; mark.className = 'mark ' + need; mark.setAttribute('aria-label', t('tend.' + need) + ': ' + t('plot.title', i + 1)); mark.replaceChildren(pic(NEED_ART[need], 42)); }
    mark.style.transform = `translate(${Math.round(at.x - 27)}px, ${Math.round(at.y - 54)}px)`;
  });
}

const WISH = { feed: 'food', water: 'water', play: 'play', caress: 'care', bath: 'care', toilet: 'care', clean: 'care', clinic: 'care', sleep: 'sleep', rest: 'sleep' };

function renderDock() {
  const wish = asleep() ? null : WISH[state.snapshot?.suggestion];
  const canPlay = STAGES.indexOf(pet().stage) >= STAGES.indexOf(gameMinStage);
  const dirty = (state.snapshot?.roomDirt ?? 0) > 5 || !!state.save.home.messes?.length || !!state.save.home.toiletFull;
  setChildren($('dock'), [language, wish, asleep(), trayName, canPlay, !!state.save.pause, dirty, state.save.home.lampOn, state.snapshot?.suggestion === 'clinic'].join('|'), () => {
    const item = (id, label, action, tray) => h('button', { id: 'dock-' + id, class: wish === id ? 'wish' : '', 'aria-expanded': tray ? String(trayName === tray) : null,
      onclick: () => { sound.play('tap'); action(); } }, drawing(id === 'sleep' && asleep() ? 'wake' : id, 34), h('span', {}, label));
    const pick = (id, iconName, label, action, extra = {}) => h('button', { id, ...extra, onclick: () => { closeTray(); action(); } }, drawing(iconName, 34), h('span', {}, label, extra.hint ? h('small', {}, extra.hint) : null));
    const trays = {
      play: () => [
        pick('do-toy', 'yarn', t('dock.toy'), () => command('playWithToy', { toyID: state.basicToy })),
        pick('do-game', 'cards', t('game.list'), () => openSheet('games'), !canPlay ? { disabled: true, hint: t('dock.game.locked', t('stage.' + gameMinStage)) } : asleep() ? { disabled: true, hint: t('mood.asleep') } : state.save.pause ? { disabled: true, hint: t('settings.pause') } : {}),
      ],
      care: () => [
        pick('do-caress', 'hand', t('action.caress'), () => command('caress')), pick('do-bath', 'bath', t('action.bath'), () => bathe()),
        pick('do-toilet', 'toilet', t('action.toilet'), () => command('useToilet')),
        pick('do-clinic', 'clinic', t('clinic.title'), () => openSheet('clinic'), { class: state.snapshot?.suggestion === 'clinic' ? 'wish' : '' }),
        pick('do-lamp', 'lamp', t('action.lamp'), () => command('setLamp', { on: !state.save.home.lampOn })),
        dirty && pick('do-clean', 'clean', t('action.clean'), () => tidy()),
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
function openTray(name) { trayName = name; $('marks').hidden = true; render(); }
function closeTray() { trayName = drawerName = null; render(); }
function openDrawer(name) { drawerName = drawerName === name ? null : name; trayName = null; render(); }

// ---------- Hojas ----------

function openSheet(name) { sheetName = name; trayName = drawerName = null; $('bubble').hidden = true; $('sheet').dataset.key = ''; render(); }
function closeSheet() { sheetName = null; stage.hidePreview(); $('sheet').hidden = true; if (bubble) $('bubble').hidden = false; render(); }

/** A dónde lleva cada tarea: la acción si es una sola cosa; si no, la pantalla donde se hace. */
const LEADS = {
  meals: () => openSheet('food'), foods: () => openSheet('food'), purchases: () => openSheet('food'), drinks: () => command('giveWater'), caresses: () => command('caress'), plays: () => command('playWithToy', { toyID: state.basicToy }),
  baths: () => bathe(), tidies: () => tidy(), sleeps: () => command('startSleep'), games: () => openSheet('games'), ...Object.fromEntries(['fishRecord', 'fishKinds', 'cookRecord', 'choirRecord', 'songs', 'perfectSongs'].map(id => [id, () => openSheet('games')])), handCares: () => bathe(), checkups: () => openSheet('clinic'), brushings: () => openSheet('clinic'),
  tending: () => openLife('garden'), harvests: () => openLife('garden'), crops: () => openLife('garden'), dishes: () => openLife('kitchen'), recipes: () => openLife('kitchen'),
  artworks: () => openLife('art'), projects: () => openLife('works'), craft: () => openSkills(), mastery: () => openSkills(), skill: () => openSkills(), habits: () => openSkills(),
  friendActs: () => village.here ? village.show() : openVillage(), errands: () => openVillage(), trips: () => openVillage(), outings: () => openSheet('out'), storyChapters: () => openSheet('out'), storiesDone: () => openSheet('out'), finds: () => openVillage(), friends: () => openVillage(), hearts: () => openVillage(), chapters: () => openVillage(),
  homeLevel: () => openSheet('house'), homeStars: () => openSheet('house'), collected: () => openFinds(), findGroups: () => openFinds(),
};
const profile = new Profile({ state: () => state, command: (...args) => command(...args), portrait: () => portrait(pet().formID), mood: () => moodText(), refresh: () => renderSheet(), tapSound: () => sound.play('tap'), date: at => date(at),
  care: id => { closeSheet(); SUGGESTIONS[id]?.(); }, open: name => openSheet(name) });
function openProfile(tab) { profile.reset(tab); openSheet('needs'); }
const openFinds = () => { menus.album = 'finds'; openSheet('album'); };
const openSkills = () => openProfile('skills');
const menus = new Menus({
  state: () => state, command: (...args) => command(...args), goalArt: (...args) => goalArt(...args), goalText: (...args) => goalText(...args), portrait: () => portrait(pet().formID), doingArt: id => DOING_ART[id],
  care: id => { closeSheet(); (id === 'play' ? LEADS.plays : SUGGESTIONS[id])?.(); }, plot: index => tapPlot(index), leads: metric => !!LEADS[metric], act: metric => { closeSheet(); LEADS[metric]?.(); },
  open: name => openSheet(name), decorate: () => { closeSheet(); hideBubble(); decor.open(); render(); }, snap: list => stage.snap(list), life: tab => openLife(tab), look: zone => { closeSheet(); look(zone); }, refresh: () => renderSheet(), tapSound: () => sound.play('tap'), medals: () => medalsPage(), diary: () => diaryPage(), finds: () => ({ key: finds.key(), body: () => finds.body() }), goods: (...args) => village.goods(...args), goodsName: gift => village.goodsName(gift),
});
const finds = new Finds({ state: () => state, tapSound: () => sound.play('tap'), reveal: (...args) => reveal(...args), thing: kind => menus.thing(kind), date: at => date(at) });

/** Salir de casa: sitios, historias y puesto. */
const outing = new Outing($('outing'), { get stage() { return stage; }, sound, state: () => state, command: (...args) => command(...args), time: () => Date.now() + (state.clockOffset || 0) * 1000, children: (...args) => setChildren(...args), sheet: name => openSheet(name), closeSheet: () => closeSheet(),
  toast: (...args) => toast(...args), haptic: () => haptic(state.save.settings.hapticsEnabled), thing: kind => menus.thing(kind), life: tab => openLife(tab), goods: (...args) => village.goods(...args), goodsName: gift => village.goodsName(gift), reveal: (...args) => reveal(...args), render: () => render(), refresh: () => renderSheet() });

/** Vecinos: la barra de la visita y su hoja. */
const village = new Village($('visit'), { frame: on => { stage.company = on; stage.abroad = village.away && !!village.here.tries && !village.here.found; }, state: () => state, command: (...args) => command(...args), portrait: form => portrait(form), children: (...args) => setChildren(...args), render: () => render(), refresh: () => renderSheet(), sheet: name => openSheet(name), closeSheet: () => closeSheet(),
  tapSound: () => sound.play('tap'), thing: kind => menus.thing(kind), life: tab => openLife(tab), skills: () => openSkills(), ask: (...args) => ask(...args), reveal: (...args) => reveal(...args), biome: id => biomeName(id) });
function openVillage(friend = null) { village.friend = friend; openSheet('village'); }
/** Lo que había dentro de un paquete. */
function reveal(title, name, art, detail = null, tone = '') {
  const node = $('ask'), close = () => { node.hidden = true; node.replaceChildren(); shield(); };
  node.replaceChildren(h('div', { class: 'moment center scrim' }, h('div', { class: 'reveal ' + tone, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('p', {}, title), h('span', { class: 'prize-art' }, art), h('h2', {}, name), detail && h('small', {}, detail), h('button', { class: 'primary', id: 'ask-no', onclick: close }, t('common.ok')))));
  node.hidden = false; shield(); sound.play('sparkle'); $('ask-no').focus({ preventScroll: true });
}

/** Huerto, obras, cocina, cuadros y oficios. */
const lifeSheet = new LifeSheet({ state: () => state, command: (...args) => command(...args), tend, photo: (i, canvas) => shoot(i, canvas), tabs: (...args) => tabs(...args), refresh: () => renderSheet(), date: at => date(at), skin: () => stage.yard.skin, back: name => { sound.play('tap'); openSheet(name); } });
function openLife(tab = lifeSheet.tab, plot = null) { lifeSheet.open(tab, plot); sound.play('tap'); openSheet('life'); }

const FOOD_ART = { basic: 'food', soup: 'meal', cooked: 'meal', vegetable: 'garden', snack: 'snack', dessert: 'sweet', drink: 'drink', fruit: 'fruit' };
const JOURNAL_ART = { born: 'home', evolved: 'sow', stage: 'sow', level: 'wake', bondTier: 'care', favoriteFood: 'fruit', recovered: 'clinic', habit: 'wake', skill: 'magnifier', gift: 'goldSeed', renamed: 'book', find: 'magnifier', findGroup: 'magnifier' };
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
    case 'recovered': return t('journal.recovered', t('ailment.' + p.ailment));
    case 'habit': return t('journal.habit', t('habit.' + p.habit));
    case 'gift': return t('journal.gift', p.seeds);
    case 'skill': return t('journal.skill', t('skill.' + p.skill), p.level);
    case 'renamed': return t('journal.renamed', p.from, p.to);
    default: return LIFE_JOURNAL[entry.kind]?.({ ...p, name: village.name(p.who) })[0] ?? t('journal.' + entry.kind);
  }
}

const SHEETS = {
  out: () => outing.page(),
  stall: () => outing.stall(),
  life: () => lifeSheet.page(),
  needs: () => profile.page(),
  food: () => ({ title: t('food.title'), key: JSON.stringify([state.foods, state.market, state.save.wallet.seeds]), body: () => [
    ...state.foods.map(food => h('button', { class: 'row', id: 'food-' + food.id, onclick: () => { closeSheet(); command('feed', { foodID: food.id }); } }, foodPic(food, 50, FOOD_ART[food.category]),
      h('span', { class: 'grow' }, t('food.' + food.id), h('small', {}, t('food.category.' + food.category) + (/^(huerto|casero)_/.test(food.id) ? ' · ' + t('food.homemade') : ''))), h('span', { class: 'value' }, food.owned == null ? t('food.free') : '×' + food.owned))),
    h('h3', {}, t('food.market')), h('p', { class: 'note' }, t('hud.seeds', state.save.wallet.seeds)),
    ...state.market.map(food => h('div', { class: 'row' }, foodPic(food, 50, FOOD_ART[food.category]), h('span', { class: 'grow' }, t('food.' + food.id), h('small', {}, t('food.owned', food.owned))),
      h('button', { class: 'price', id: 'buy-' + food.id, 'aria-label': t('food.buy', t('food.' + food.id), food.price), onclick: () => command('buy', { itemID: food.id, quantity: 1 }) }, icon('seed'), String(food.price)))),
  ] }),
  games: () => ({ title: t('game.list'), key: JSON.stringify([state.save.miniGames, pet().stage, asleep(), !!state.save.pause, Math.round(state.gamePrize * 100)]), body: () => [state.gamePrize < 1 && h('p', { class: 'note', id: 'game-prize' }, t('game.prize', Math.round(state.gamePrize * 100))), ...gameList.map(item => {
    const look = GAMES[item.id], best = state.save.miniGames[item.id]?.bestScore, young = STAGES.indexOf(pet().stage) < STAGES.indexOf(item.minStage);
    return h('button', { class: 'row', id: 'game-' + item.id, disabled: young || asleep() || !!state.save.pause, onclick: () => { closeSheet(); startGame(item.id); } }, drawing(look.art, 44),
      h('span', { class: 'grow' }, t(`game.${look.text}.title`), h('small', {}, young ? t('dock.game.locked', t('stage.' + item.minStage)) : asleep() ? t('mood.asleep') : state.save.pause ? t('settings.pause') : best ? t('game.best', best) : t(`game.${look.text}.how`))));
  })] }),
  clinic: () => ({ title: t('clinic.title'), key: JSON.stringify([state.vital && { ...state.vital, health: Math.round(state.vital.health), secondsLeft: state.vital.secondsLeft && duration(state.vital.secondsLeft), secondsToDose: duration(state.vital.secondsToDose) }, { ...state.clinic, secondsLeft: duration(state.clinic.secondsLeft ?? 0) }, asleep()]), body: clinicBody }),
  village: () => village.page(), path: () => menus.path(), home: () => menus.home(), house: () => menus.house(), album: () => menus.albumPage(),
  settings: () => ({ title: t('settings.title'), key: JSON.stringify([state.save.settings, !!state.save.pause, pet().status, pet().name, pantry]), body: settingsBody }),
  meter: () => ({ title: t('meter.title'), back: () => openSheet('settings'), key: language + meter.key(), body: () => meter.body() }),
  gallery: () => ({ title: 'Galería', key: 'gallery' + gallery.form + gallery.clip + gallery.info, body: galleryBody }),
};

const tabs = (items, current, choose) => h('div', { class: 'tabs', role: 'tablist' }, items.map(([id, label, news]) =>
  h('button', { role: 'tab', id: 'tab-' + id, class: news ? 'news' : '', 'aria-selected': String(current === id), onclick: () => { choose(id); sound.play('tap'); renderSheet(); $('sheet').querySelector('.body').scrollTop = 0; } }, t(label))));

const quests = () => state.goals ? [...state.goals.starter, ...state.goals.daily, ...state.goals.weekly] : [];
const GOAL_ART = { fishRecord: 'fish_rayado', fishKinds: 'fish_luna', cookRecord: 'pot', choirRecord: 'frog', songs: 'frog', perfectSongs: 'frog', handCares: 'bath', meals: 'food', drinks: 'water', caresses: 'hand', plays: 'yarn', baths: 'bath', tidies: 'clean', sleeps: 'sleep', games: 'cards', checkups: 'stethoscope', brushings: 'brush', purchases: 'fruit', gifts: 'flower', friendActs: 'hand', errands: 'letter', trips: 'bag', outings: 'map', storyChapters: 'map', storiesDone: 'map', finds: 'magnifier', friends: 'social', hearts: 'care', chapters: 'letter', homeLevel: 'home', homeStars: 'home', collected: '*find_shell_fan', findGroups: '*find_tiny_crown',
  evolutions: 'sow', quests: 'book', foods: 'meal', habits: 'toilet', skill: 'magnifier', level: 'wake', bond: 'care', stage: 'leaf', days: 'home', rainRecord: 'rain', memoryRecord: 'mushroom', gardenRecord: 'goldSeed', pulseRecord: 'lamp',
  tending: '*tool_can', harvests: '*tool_basket', crops: '*food_huerto_zanahoria', dishes: '*food_casero_crema_zanahoria', recipes: '*tool_book', artworks: '*set_easel', projects: '*tool_hammer', craft: '*tool_brush', mastery: '*project_statue' };
const goalArt = (metric, size) => GOAL_ART[metric]?.[0] === '*' ? pic(GOAL_ART[metric].slice(1), size, 'leaf') : drawing(GOAL_ART[metric], size);
const goalText = (metric, target) => metric === 'bond' ? t('goal.bond', t('bond.' + BONDS[target])) : metric === 'stage' ? t('goal.stage', t('stage.' + STAGES[target])) : texts[language][`goal.${metric}.one`] && target === 1 ? t(`goal.${metric}.one`) : t('goal.' + metric, target);
const BONDS = ['strangers', 'firstTrust', 'companions', 'greatFriends', 'deepBond'];

function medalsPage() {
  const list = state.goals.medals, earned = list.reduce((sum, item) => sum + item.tier, 0), all = list.reduce((sum, item) => sum + item.tiers, 0);
  return { key: JSON.stringify(list), body: () => [h('p', { class: 'note', id: 'medal-count' }, t('medal.count', earned, all)), ...list.map(item => {
    const full = item.tier === item.tiers, plain = ['bond', 'stage'].includes(item.metric), grade = item.tier ? Math.min(3, item.tier + 3 - Math.min(3, item.tiers)) : 0;
    return h('div', { class: 'row', id: 'medal-' + item.id }, h('span', { class: 'medal g' + grade }, item.hidden ? drawing('book', 28) : goalArt(item.metric, 30)),
      h('span', { class: 'grow' }, t(item.hidden ? 'medal.hidden' : 'medal.' + item.id), h('small', {}, item.hidden ? t('medal.hidden.detail') : full ? t('medal.full') + ' · ' + date(item.earnedAt) : goalText(item.metric, item.target)),
        !full && !item.hidden && !plain && item.target > 1 && h('div', { class: 'meter' }, h('i', { style: `width:${Math.min(100, Math.round(item.value / item.target * 100))}%` }))),
      !item.hidden && h('span', { class: 'value' }, `${item.tier}/${item.tiers}`));
  })] };
}

const memorials = () => (state.save.memorials || []).length ? [h('h3', {}, t('memorial.title')), ...[...state.save.memorials].reverse().map(item => h('div', { class: 'row memorial' }, h('span', { class: 'locket' }, portrait(item.formID)), h('span', { class: 'grow' }, item.name, h('small', {}, t('memorial.line', formName(item.formID), item.level, duration((item.diedAt - item.bornAt) / 1000))))))] : [];
const diaryPage = () => ({ key: JSON.stringify([state.save.journal.map(e => [e.id, e.isFavorite]), state.save.memorials?.length]), body: () => state.save.journal.length
    ? [...memorials(), ...(state.save.memorials?.length ? [h('h3', {}, t('journal.title'))] : []), ...[...state.save.journal].reverse().map(entry => h('div', { class: 'row' }, LIFE_JOURNAL[entry.kind] ? pic(LIFE_JOURNAL[entry.kind](entry.params)[1], 38, 'leaf') : entry.kind === 'favoriteFood' ? pic('food_' + entry.params.food, 38, 'fruit') : drawing(JOURNAL_ART[entry.kind] || 'book', 34), h('span', { class: 'grow' }, journalText(entry), h('small', {}, date(entry.at))),
      h('button', { class: 'star', 'aria-pressed': String(entry.isFavorite), 'aria-label': t('journal.favorite'),
        onclick: () => command('setJournalFavorite', { id: entry.id, favorite: !entry.isFavorite }) }, icon('star'))))]
    : [h('p', { class: 'note' }, t('journal.empty'))] });

const WATCH_ART = { tired: 'sleep', mistCold: 'bath', tummy: 'sweet', teeth: 'brush', overwhelm: 'yarn', dust: 'clean' };
const REMEDY_ART = { rest: 'sleep' };

function clinicBody() {
  const c = state.clinic, resting = asleep();
  if (c.status === 'tooYoung') return [notice('clinic', t('clinic.healthy'), t('clinic.tooYoung', t('stage.baby')))];
  const ailment = c.ailment && t('ailment.' + c.ailment);
  let head = {
    healthy: () => notice('clinic', t('clinic.healthy'), t(c.checkedToday ? 'clinic.checked' : 'clinic.healthy.detail')),
    unwell: () => notice('clinic', t('clinic.unwell'), t('clinic.unwell.detail')),
    diagnosed: () => notice('clinic', ailment, t('ailment.' + c.ailment + '.cause') + ' ' + t('clinic.diagnosed.detail')),
    recovering: () => notice('clinic', t('clinic.recovering'), t('clinic.recovering.detail', ailment, duration(c.secondsLeft))),
  }[c.status]();
  const tile = (id, art, label, detail, disabled, action) => h('button', { class: 'tile' + (detail ? ' seen' : ''), id, disabled, onclick: action }, drawing(art, 44), h('span', {}, label), detail && h('small', {}, detail));
  const past = c.history.map(item => h('div', { class: 'row' }, drawing(WATCH_ART[item.ailment] || 'clinic', 34),
    h('span', { class: 'grow' }, t('ailment.' + item.ailment), h('small', {}, t('ailment.' + item.ailment + '.cause')), h('small', {}, date(item.endedAt) + ' · ' + t(item.treated ? 'clinic.history.treated' : 'clinic.history.alone')))));
  if (grave()) head = notice('clinic', t('vital.title'), state.vital.cause ? t('vital.detail', t('lack.' + state.vital.cause)) : t('vital.detail.plain'));
  return [
    head,
    ...(grave() ? graveCare(resting) : []),
    resting && h('p', { class: 'note' }, t('error.asleep')),
    c.status === 'diagnosed' && h('h3', {}, t('clinic.remedies')),
    c.status === 'diagnosed' && h('div', { class: 'tiles', id: 'remedies' }, c.remedies.map(item => tile('remedy-' + item.id, REMEDY_ART[item.id] || item.id, t('remedy.' + item.id), item.tried && t('clinic.tried'), resting || item.tried, () => command('treat', { remedy: item.id })))),
    c.status !== 'recovering' && h('h3', {}, t('clinic.tools')),
    c.status !== 'recovering' && h('div', { class: 'tiles', id: 'tools' }, c.tools.map(item => tile('tool-' + item.id, item.id, t('tool.' + item.id), item.clue && t('clue.' + item.clue), resting || c.status === 'diagnosed', () => command('examine', { tool: item.id })))),
    c.watch.length > 0 && h('h3', {}, t('clinic.watch')),
    ...c.watch.map(id => h('div', { class: 'row' }, drawing(WATCH_ART[id] || 'clinic', 34), h('span', { class: 'grow' }, t('ailment.' + id), h('small', {}, t('ailment.' + id + '.cause'))))),
    h('h3', {}, t('clinic.prevention')),
    h('button', { class: 'row', id: 'brush', disabled: resting || !c.canBrush, onclick: () => { closeSheet(); if (!groom.start('teeth')) command('brushTeeth'); } }, drawing('brush', 38), h('span', { class: 'grow' }, t(c.canBrush ? 'clinic.brush' : 'clinic.brush.done'))),
    c.canCare && h('button', { class: 'row', id: 'clinic-care', disabled: resting, onclick: () => command('clinicCare') }, drawing('care', 38), h('span', { class: 'grow' }, t('clinic.care'), h('small', {}, t('clinic.care.detail')))),
    past.length > 0 && h('h3', {}, t('clinic.history')), ...past,
  ];
}
function graveCare(resting) {
  const v = state.vital, wait = v.secondsToDose > 0;
  return [
    h('div', { class: 'need' }, h('div', {}, h('span', {}, t('need.health')), h('small', {}, v.secondsLeft == null ? t('vital.stable') : t('vital.left', duration(v.secondsLeft)))),
      h('div', { class: 'meter critical goal', style: `--goal:${v.goal}%` }, h('i', { style: `width:${Math.max(2, Math.round(v.health))}%` }))),
    h('button', { class: 'primary wide', id: 'grave-dose', disabled: resting || wait || !!v.blockedBy, onclick: () => command('intensiveCare') }, t('vital.dose')),
    h('p', { class: 'note center' }, v.blockedBy ? t('vital.dose.first', t('lack.' + v.blockedBy)) : wait ? t('vital.dose.wait', duration(v.secondsToDose)) : t('vital.doses', v.doses)),
  ];
}
const notice = (art, title, detail) => h('div', { class: 'notice' }, drawing(art, 58), h('div', {}, h('b', {}, title), h('p', {}, detail)));

function updateSettings(change) { command('updateSettings', { settings: { ...state.save.settings, ...change } }); }

function settingsBody() {
  const s = state.save.settings;
  const toggle = (label, value, change, id) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'checkbox', id, checked: value, onchange: e => change(e.target.checked) }));
  const range = (label, key) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]), onchange: e => updateSettings({ [key]: Number(e.target.value) }) }));
  const choose = (label, value, options, change) => h('label', { class: 'row' }, h('span', {}, label), h('select', { onchange: e => { e.target.blur(); change(e.target.value); } }, options.map(([id, text]) => h('option', { value: id, selected: id === value }, text))));
  const time = (label, key, other) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'time', value: clock(s[key]), onchange: e => {
    if (e.target.value) command('setSleepSchedule', { [key]: minutesOf(e.target.value), [other]: state.save.settings[other] }); } }));
  const rename = h('input', { type: 'text', value: pet().name, maxlength: '24', 'aria-label': t('settings.rename'), autocomplete: 'off' });
  return [
    h('h3', {}, t('settings.game')),
    choose(t('settings.language'), s.language, [['es', 'Español'], ['en', 'English']], value => updateSettings({ language: value })),
    s.language !== 'es' && h('p', { class: 'note' }, t('settings.dialogue.es')),
    choose(t('onboarding.mode'), s.careMode, ['serene', 'standard', 'challenge'].map(id => [id, t('mode.' + id)]), value => command('setCareMode', { careMode: value })),
    h('p', { class: 'note' }, t('mode.' + s.careMode + '.detail')),
    time(t('intro.bedtime'), 'bedtimeMinutes', 'wakeMinutes'), time(t('intro.wake'), 'wakeMinutes', 'bedtimeMinutes'),
    choose(t('settings.seasons'), s.seasons || 'north', ['north', 'south', 'brisk'].map(id => [id, t('settings.seasons.' + id)]), value => updateSettings({ seasons: value })), h('p', { class: 'note' }, t('settings.seasons.how')),
    toggle(t('settings.pause'), !!state.save.pause, on => command(on ? 'startPause' : 'endPause')),
    h('div', { class: 'row' }, rename, h('button', { class: 'price', onclick: () => command('renamePet', { petName: rename.value.normalize('NFC') }) }, t('settings.rename'))),
    h('h3', {}, t('settings.sound')),
    toggle(t('settings.soundEnabled'), s.soundEnabled, on => updateSettings({ soundEnabled: on })),
    range(t('settings.volume.ambience'), 'ambienceVolume'), range(t('settings.volume.effects'), 'effectsVolume'), range(t('settings.volume.voice'), 'voiceVolume'),
    toggle(t('settings.haptics'), s.hapticsEnabled, on => updateSettings({ hapticsEnabled: on })),
    toggle(t('settings.reduceMotion'), s.reduceMotion, on => updateSettings({ reduceMotion: on })),
    h('h3', {}, t('settings.data')), h('p', { class: 'note' }, t('settings.storage')),
    h('button', { class: 'row', id: 'export', onclick: exportBackup }, t('settings.export')),
    h('button', { class: 'row', onclick: importBackup }, t('settings.import')),
    h('button', { class: 'row', id: 'earlier', onclick: earlier }, t('recovery.earlier')),
    'serviceWorker' in navigator && window.top === window && h('button', { class: 'row', id: 'save-offline', disabled: pantry.busy, onclick: saveEverything }, h('span', { class: 'grow' }, t('settings.offline')),
      h('span', { class: 'value' }, pantry.busy ? t('settings.offline.progress', pantry.done, pantry.total) : t('settings.offline.size', Math.round(art.all().reduce((sum, item) => sum + (item.bytes || 0), 0) / 1e6)))),
    h('button', { class: 'row', id: 'start-over', onclick: () => ask(t('settings.reset'), t('settings.reset.confirm'), t('recovery.startOver'), () => { closeSheet(); startOver(); }) }, t('settings.reset')),
    h('button', { class: 'row', id: 'open-meter', onclick: () => openSheet('meter') }, t('meter.title')),
    toggle(t('settings.stats'), pref.get('stats') === '1', on => { pref.set('stats', on ? '1' : '0'); render(); }, 'show-stats'),
    DEBUG && h('h3', {}, 'Depuración'),
    DEBUG && h('button', { class: 'row', id: 'open-gallery', onclick: () => { openSheet('gallery'); showGallery(); } }, 'Galería'),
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
  setChildren(node, sheetName + language + sheet.title + !!sheet.back, () => [h('section', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': sheet.title, style: fresh ? null : 'animation:none' },
    h('header', {}, sheet.back && h('button', { class: 'close', id: 'sheet-back', 'aria-label': t('common.back'), onclick: () => { SHEETS[sheetName]().back(); } }, icon('left')), h('h2', {}, sheet.title), h('button', { class: 'close', id: 'sheet-close', 'aria-label': t('common.close'), onclick: closeSheet }, icon('close'))),
    h('div', { class: 'body' }))]);
  // La cabecera permanece; solo cambia el contenido.
  const body = node.querySelector('.body');
  setChildren(body, sheet.key, () => sheet.body().filter(Boolean));
  if (!fresh) body.scrollTop = scroll;
  node.dataset.name = sheetName;
  node.className = ['clinic', 'gallery'].includes(sheetName) ? 'low' : '';
}

async function exportBackup() {
  const reply = send('export');
  if (!reply.ok) return;
  const file = new File([reply.extra.text], 'nido-copia.json', { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (error) { if (error.name === 'AbortError') return; }
  if (window.top !== window) {
    // Dentro de un marco las descargas directas están prohibidas: se pide permiso al visor y, si no lo da, va al portapapeles.
    const downloads = await Promise.race([Promise.resolve(window.claude?.use?.('downloads')).catch(() => null), new Promise(done => setTimeout(done, 2500, null))]);
    if (downloads) { try { await downloads.save({ filename: file.name, data: file }); return; } catch (error) { if (error.code === 'declined') return; } }
    try { await navigator.clipboard.writeText(reply.extra.text); toast(t('settings.export.copied')); } catch { toast(t('error.generic')); }
    return;
  }
  const link = h('a', { href: URL.createObjectURL(file), download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

function importBackup() {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    if (!input.files[0]) return;
    vault.shelve();
    const reply = send('import', { text: await input.files[0].text() }, { silent: true });
    toast(t(reply.ok ? 'settings.import.done' : 'settings.import.failed'));
    if (reply.ok) { sheetName = null; $('sheet').hidden = true; hideBubble(); creation = []; needModel.failed = null; enterHome(); render(); }
  });
  input.click();
}

// ---------- Prólogo, momentos y recuperación ----------

const draft = { biome: null, lineage: null, careMode: 'standard', bedtime: 22 * 60, wake: 450 };

/** Partidas anteriores que se guardan en el dispositivo. */
async function earlier() {
  const list = await vault.history().catch(() => []), node = $('ask'), before = document.activeElement;
  const close = () => { node.hidden = true; node.replaceChildren(); shield(); before?.focus?.({ preventScroll: true }); };
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  node.replaceChildren(h('div', { class: 'moment center' }, h('div', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': t('recovery.earlier') }, h('h2', {}, t('recovery.earlier')),
    list.length ? h('div', { class: 'answers tall' }, list.map(item => h('button', { class: 'quiet', onclick: async () => {
      halted = true;
      try { await vault.adopt(item); } finally { location.reload(); }
    } }, `${item.pet === true ? '' : item.pet + ' · '}${date.format(item.at)}`))) : h('p', {}, t('recovery.none')),
    h('div', { class: 'answers' }, h('button', { class: 'primary', id: 'ask-no', onclick: close }, t('common.close'))))));
  node.hidden = false;
  shield();
}

function startOver() {
  hideBubble();
  creation = [];
  vault.shelve(); engine.fresh = true;
  const reply = send('startOver');
  if (reply.ok) { Object.assign(draft, { biome: null, lineage: null, careMode: 'standard', bedtime: 22 * 60, wake: 450 }); enterHome(); }
}

const step = (action, args = {}) => { sound.play('soft'); return send('onboarding', { action, ...args }); };
function createEgg() {
  const reply = send('onboardingCreate', { careMode: draft.careMode, bedtimeMinutes: draft.bedtime, wakeMinutes: draft.wake }); if (reply.ok) draft.pet = null;
  if (!reply.ok) return;
  Object.assign(draft, { biome: null, lineage: null });
  // Texto de creación del paquete narrativo.
  creation = [...worlds.creation];
  render();
}
let creation = [];

const HABIT_ART = { drink: 'water', eat: 'food', tidy: 'clean', brush: 'brush', toilet: 'toilet' };
function momentText(moment) {
  const p = moment.params;
  switch (moment.kind) {
    case 'hatched': return t('moment.hatched', pet().name);
    case 'evolved': return t('moment.evolved', formName(p.to || p.form));
    case 'stage': case 'stageGrew': return t('moment.stageGrew', t('stage.' + p.stage));
    case 'level': case 'levelUp': return t('moment.levelUp', p.level);
    case 'bondTier': return t('moment.bondTier', t('bond.' + p.tier));
    case 'habit': return t('moment.habit', t('habit.' + p.habit));
    case 'homeLevel': return t('house.grown', p.level);
    case 'friend': return t('moment.friend', village.name(p.who));
    case 'heart': return t(Number(p.heart) === state.village?.tripHeart ? 'moment.heart.trip' : 'moment.heart', village.name(p.who), p.heart);
    case 'find': return t('finds.new.big', t('rarity.' + p.rarity).toLowerCase(), t('find.' + p.find));
    case 'findGroup': return t('finds.group', t('finds.' + p.group));
    case 'storyEnd': return t('moment.storyEnd', t('story.' + p.story));
    case 'chapter': return t('moment.chapter', village.name(p.who), t('thing.' + p.piece));
    default: return '';
  }
}

/** Lo que llega con un nivel o al completar una serie. */
function giftNodes(moment) {
  const list = moment.kind === 'levelUp' ? giftList(moment.params.gifts) : moment.kind === 'findGroup' ? [{ kind: 'piece', what: moment.params.piece, amount: 1 }] : moment.kind === 'storyEnd' ? [{ kind: 'piece', what: moment.params.piece, amount: 1 }, { kind: 'seeds', what: 'story', amount: Number(moment.params.seeds) }] : [];
  return list.length ? h('div', { class: 'gifts' }, list.map(gift => h('figure', {}, village.goods(gift, 58), h('figcaption', {}, village.goodsName(gift))))) : null;
}

function awayText(item) {
  const p = item.params;
  if (item.kind === 'evolved') return t('away.evolved', '', formName(p.to));
  if (item.kind === 'stage') return t('away.stage', '', t('stage.' + p.stage));
  if (item.kind === 'find') return t('finds.away', t('find.' + p.find));
  if (item.kind === 'guest') return t('away.guest', village.name(p.who));
  if (item.kind === 'critical') return t('away.critical', '', t('need.' + p.need).toLowerCase());
  return t('away.' + item.kind);
}

function card(key, title, lines, action, label = t('common.ok'), art = null) {
  setChildren($('overlay'), key, () => [h('div', { class: lines ? 'moment center scrim' : 'moment' }, h('div', { role: 'dialog', 'aria-label': title }, art && (typeof art === 'string' ? drawing(art, 64) : art), h('h2', {}, title),
    lines instanceof Node ? lines : lines?.length ? h('ul', {}, lines.map(line => h('li', {}, line))) : null, h('button', { class: 'primary', id: 'moment-ok', onclick: action }, label)))]);
}

/** Al volver: lo que ha pasado y cuánto ha bajado cada cosa, con la barra vaciándose desde donde estaba. */
function homecoming(report) {
  const needs = pet().needs, bands = state.snapshot?.bands ?? {}, before = report.before ?? {};
  const changed = GAUGES.filter(([kind]) => before[kind] - needs[kind] >= 5).sort((a, b) => needs[a[0]] - needs[b[0]]).slice(0, 4);
  // Lo que hizo por su cuenta va resumido; lo que le pasó, línea a línea.
  const own = report.items.filter(item => item.kind.startsWith('life.')), rest = report.items.filter(item => !item.kind.startsWith('life.')).slice(-6).map(item => ({ text: awayText(item), art: item.kind === 'find' ? 'find_' + item.params.find : null }));
  const lines = [...rest, ...lifeLines(own, Math.max(3, 6 - rest.length))];
  setChildren($('overlay'), 'away' + report.to, () => [h('div', { class: 'moment center scrim' }, h('div', { class: 'homecoming', role: 'dialog', 'aria-label': t('away.title', '') },
    h('h2', {}, t('away.title', duration((report.to - report.from) / 1000))),
    lines.length ? h('ul', { class: 'lived' }, lines.map(line => h('li', {}, line.art ? pic(line.art, 28, 'play') : h('span', { class: 'pip' }), line.text))) : null,
    changed.length ? h('div', { class: 'changes' }, h('small', {}, t('away.needs')), changed.map(([kind, art]) => h('div', { class: 'change' }, drawing(art, 26), h('span', {}, t('need.' + kind)),
      h('div', { class: 'meter ' + (bands[kind] ?? '') }, h('i', { class: 'drain', style: `--from:${Math.round(before[kind])}%;width:${Math.round(needs[kind])}%` }))))) : null,
    h('button', { class: 'primary', id: 'moment-ok', onclick: () => command('dismissAwayReport', {}, { silent: true }) }, t('common.ok'))))]);
}

/** Despedida. No tiene prisa: solo se cierra cuando la persona quiere. */
function farewell() {
  const p = pet(), v = p.vital, lived = duration((v.diedAt - p.bornAt) / 1000);
  setChildren($('overlay'), 'farewell' + language, () => [h('div', { class: 'moment center night' }, h('div', { class: 'farewell', role: 'dialog', 'aria-label': t('farewell.title', p.name) },
    h('div', { class: 'keepsake' }, portrait(p.formID, true)), h('h2', {}, t('farewell.title', p.name)),
    h('p', { class: 'lived' }, t('farewell.lived', lived) + ' · ' + t('hud.level', state.snapshot.level) + ' · ' + t('bond.' + state.snapshot.bondTier)),
    v.cause && h('p', {}, t('farewell.cause', t('lack.' + v.cause))), h('p', { class: 'note' }, t('farewell.keep')),
    h('button', { class: 'primary wide', id: 'farewell-go', onclick: () => command('sayGoodbye') }, t('farewell.go'))))]);
}
const faces = {};
let faceQueue = null;
/** Las caras que se piden a la vez se retratan en la misma tanda. */
const needPortrait = (form, resting) => faces[form + !!resting] ??= resting ? portraits(stage.art, [form], 300, ['closed', 'closed']).then(images => images[form])
  : (faceQueue ??= { forms: [], done: Promise.resolve().then(() => { const { forms } = faceQueue; faceQueue = null; return portraits(stage.art, forms, 300); }) }, faceQueue.forms.push(form), faceQueue.done.then(images => images[form]));
/** Retrato de una forma, dibujado con su propio modelo. */
function portrait(form, resting = false) {
  const image = h('img', { alt: formName(form), hidden: true });
  needPortrait(form, resting).then(src => { if (src) { image.src = src; image.hidden = false; } }).catch(() => {});
  return image;
}

function renderOverlay() {
  const before = overlayName;
  const moment = state.save.pendingMoments?.[0], report = state.save.awayReport;
  if (game) overlayName = 'game';
  else if (state.session === 'corrupted') {
    overlayName = 'recovery';
    setChildren($('overlay'), 'recovery', () => [h('div', { class: 'moment center scrim' }, h('div', { role: 'dialog', 'aria-label': t('recovery.title') }, h('h2', {}, t('recovery.title')), h('p', {}, t('recovery.body')),
      h('div', { class: 'answers tall' }, h('button', { class: 'primary', id: 'recovery-retry', onclick: () => location.reload() }, t('app.retry')), h('button', { class: 'quiet', id: 'recovery-earlier', onclick: earlier }, t('recovery.earlier')),
        h('button', { class: 'quiet', onclick: importBackup }, t('settings.import')), h('button', { class: 'quiet', id: 'recovery-over', onclick: () => ask(t('settings.reset'), t('settings.reset.confirm'), t('recovery.startOver'), startOver) }, t('recovery.startOver')))))]);
  } else if (dead()) { overlayName = 'farewell'; farewell(); }
  else if (!pet() && onboarding) { overlayName = 'prologue'; prologue.render(onboarding, language); }
  else if (creation.length) { overlayName = 'creation'; prologue.tale(creation[0], creation.length, biome, () => { creation.shift(); render(); }); }
  else if (report && (report.items.length || report.before)) { overlayName = 'away'; homecoming(report); } else if (moment && (acting || chores?.on || decor?.on || village.shown || outing.set?.busy)) overlayName = null;
  else if (moment && momentText(moment)) { overlayName = 'moment'; card(moment.id, momentText(moment), giftNodes(moment), () => command('acknowledgeMoment', { id: moment.id }, { silent: true }), t('common.ok'), moment.kind === 'find' ? h('span', { class: 'prize-art r' + moment.params.rarity }, findArt(moment.params.find, 116)) : moment.params.who ? village.face(village.one(moment.params.who), 'huge') : { hatched: 'home', evolved: 'sow', stageGrew: 'sow', levelUp: 'wake', homeLevel: 'home', bondTier: 'care', habit: HABIT_ART[moment.params.habit] }[moment.kind]); }
  else { if (moment) queueMicrotask(() => command('acknowledgeMoment', { id: moment.id }, { silent: true })); overlayName = null; }
  $('overlay').hidden = overlayName === null;
  if (overlayName !== null) $('hud').hidden = $('hud').hidden || ['prologue', 'creation', 'game', 'recovery'].includes(overlayName);
  // Con una pantalla opaca encima no se dibuja la escena 3D: ahorra batería.
  stage.covered = overlayName === 'game';
  if (!['prologue', 'creation'].includes(overlayName) && prologue.root.isConnected) prologue.close();
  if (overlayName === null) $('overlay').dataset.key = '';
  renderGauges();
  if (before !== overlayName) {
    $('bubble').hidden = overlayName !== null || !bubble || sheetName !== null;
    const inGame = !!pet() && state.session !== 'corrupted';
    $('hud').hidden = !inGame || ['prologue', 'creation', 'game'].includes(overlayName);
    layers();
    if (inGame) renderBottom();
  }
}

// ---------- Minijuego ----------

let game = null, prologue = null, active = null;
// Dibujo y textos de cada juego del catálogo. Los que no estén aquí no se ofrecen.
const GAMES = {
  rocio_veloz: { art: 'rain', text: 'rain' },
  bosque_memoria: { art: 'cards', text: 'memory', board: act => new MemoryBoard(card => act('gameTap', { card })), status: view => t('game.level', view.level, view.levels) + ' · ' + Math.ceil(view.remaining) + ' s' },
  jardin_colores: { art: 'flower', text: 'garden', board: act => new GardenBoard((kind, cell) => act('gameTouch', { kind, cell })), status: view => t('game.moves', view.moves) },
  ...ACTIVE,
  latidos_luz: { art: 'lamp', text: 'pulse', board: act => new PulseBoard(lane => act('gameTap', { lane })), status: view => t('game.level', view.level, view.levels) + ' · ' + Math.ceil(view.remaining) + ' s' },
};
function startGame(id) {
  hideBubble();
  if (ACTIVE[id]) {
    game = { active: true }; const root = active.start(id);
    $('overlay').dataset.key = 'game'; $('overlay').replaceChildren(root); return render();
  }
  game = { id, view: engine.call('gameStart', { id }).extra, started: false, bowl: .5 };
  const canvas = h('canvas'), score = h('span', {}, '0'), left = h('span', {}, '');
  const root = h('div', { class: 'game', style: `background-image:url("../Art/paper/garden_${biome || 'mistwood'}.webp")` }, canvas, h('header', {}, score, left, h('button', { class: 'close', id: 'game-close', 'aria-label': t('common.close'), onclick: endGame }, icon('close'))));
  Object.assign(game, { canvas, score, left, root });
  if (GAMES[id].board) {
    const current = game;
    game.board = GAMES[id].board((op, args) => { if (game === current && current.started && !current.view.finished) { current.view = engine.call(op, args).extra; gameEvents(); current.board.render(current.view); } });
    canvas.replaceWith(game.board.root);
  }
  const move = event => { game.bowl = event.clientX / innerWidth; };
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointermove', move);
  $('overlay').dataset.key = 'game';
  $('overlay').replaceChildren(root);
  render();
  gameCard(t(`game.${GAMES[id].text}.title`), t(`game.${GAMES[id].text}.how`), t('game.start'), () => { game.started = true; game.card.remove(); });
}
function gameCard(title, detail, label, action) {
  game.card = h('div', { class: 'moment' }, h('div', {}, h('h2', {}, title), h('p', {}, detail), h('button', { class: 'primary', id: 'game-main', onclick: action }, label)));
  game.root.append(game.card);
}
function endGame() { game = null; $('overlay').dataset.key = ''; $('overlay').replaceChildren(); render(); }

const GAME_SOUNDS = { flipped: 'tap', matched: 'pop', missed: 'soft', cleared: 'sparkle', linked: 'tap', harvested: 'pop', seedGrown: 'chirp', orderDone: 'sparkle', shuffled: 'soft', beat: 'beat', stray: 'soft', level: 'chime' };
function gameEvents() {
  for (const event of game.view.events) {
    if (event.t === 'caught') { sound.play(event.kind === 'golden' ? 'sparkle' : event.kind === 'mud' ? 'soft' : 'pop'); if (event.kind !== 'clean') haptic(state.save.settings.hapticsEnabled); }
    else if (event.t === 'combo') sound.play('coin');
    else if (event.t === 'hit') { sound.play('note' + event.lane); haptic(state.save.settings.hapticsEnabled); }
    else if (game.board && GAME_SOUNDS[event.t]) sound.play(GAME_SOUNDS[event.t]);
    if (event.t === 'matched' || event.t === 'harvested') haptic(state.save.settings.hapticsEnabled);
  }
}

function stepGame(dt) {
  if (!game) return;
  if (game.active) return active.step(dt);
  if (game.started && !game.view.finished) {
    game.view = engine.call('gameStep', { dt, bowl: game.bowl }).extra;
    gameEvents();
    if (game.view.finished) {
      const current = game, reply = send('gameReport', {}, { silent: true });
      const prize = (reply.events || []).find(event => event.t === 'miniGameRewarded');
      if (game === current) gameCard((game.view.won ? t('game.garden.won') + ' ' : '') + t('game.score', game.view.score), !reply.ok ? errorText(reply.error) : prize && (prize.seeds || prize.xp)
        ? t('game.reward', prize.seeds, prize.xp) + (prize.newRecord ? ' · ' + t('game.record') : '') : t('game.noReward'), t('common.ok'), endGame);
    }
  }
  if (!game) return;
  game.score.textContent = game.view.score;
  game.left.textContent = game.board ? GAMES[game.id].status(game.view) : Math.ceil(game.view.remaining) + ' s';
  // Antes de empezar no se enseñan las cartas: el tiempo para mirarlas empieza al pulsar «Jugar».
  if (game.board) { if (game.started) game.board.render(game.view); return; }
  const { canvas, view } = game, ratio = Math.min(2, devicePixelRatio || 1), w = innerWidth, height = tall();
  if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(height * ratio); }
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, height);
  for (const [x, y, kind] of view.drops) {
    const r = kind === 1 ? 15 : 12, cx = x * w, cy = y * height;
    const [base, light] = [['#3f8f97', '#b9e4e0'], ['#d9922e', '#ffeaa8'], ['#5f3f28', '#a07a56']][kind];
    const fill = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    fill.addColorStop(0, light); fill.addColorStop(.55, base); fill.addColorStop(1, base);
    c.shadowColor = kind === 1 ? '#ffd56e' : 'rgba(40,24,10,.35)'; c.shadowBlur = (kind === 1 ? 18 : 6) * ratio;
    c.fillStyle = fill;
    c.beginPath(); c.moveTo(cx, cy - r * 1.8); c.bezierCurveTo(cx + r * 1.3, cy - r * .2, cx + r, cy + r, cx, cy + r); c.bezierCurveTo(cx - r, cy + r, cx - r * 1.3, cy - r * .2, cx, cy - r * 1.8); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(cx - r * .32, cy - r * .1, r * .16, r * .34, .4, 0, 7); c.fill();
  }
  // Cuenco de madera
  const half = view.bowlHalf * w, bx = view.bowl * w, by = view.bowlY * height, wood = c.createLinearGradient(bx - half, by, bx + half, by + 40);
  wood.addColorStop(0, '#cf9a60'); wood.addColorStop(.5, '#a06a3a'); wood.addColorStop(1, '#6b4123');
  c.shadowColor = 'rgba(40,24,10,.45)'; c.shadowBlur = 14 * ratio; c.shadowOffsetY = 6 * ratio;
  c.fillStyle = wood;
  c.beginPath(); c.moveTo(bx - half, by); c.bezierCurveTo(bx - half * .92, by + 52, bx + half * .92, by + 52, bx + half, by); c.fill();
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.fillStyle = '#5a3820'; c.beginPath(); c.ellipse(bx, by, half, 9, 0, 0, 7); c.fill();
  c.fillStyle = '#7fc0bd'; c.beginPath(); c.ellipse(bx, by + 2, half * .84, 5.5, 0, 0, 7); c.fill();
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
  pref.set('offset', String(state.clockOffset));
}

// ---------- Gestos sobre la escena ----------

function bindGestures() {
  const node = $('scene'), pointers = new Map();
  let drag = null, pinch = 0, twist = 0;
  // Solo responde la criatura: tocarla es llamar su atención; acariciarla, pasar el dedo. El resto de la casa no da órdenes.
  const tap = (target, x, y) => {
    if (trayName || drawerName) return closeTray();
    if (!pet() || overlayName || sheltered()) return;
    if (target === 'guest') return village.away ? command('visitAct', { act: 'greet' }, { silent: true }) : village.show();
    if (village.away) return search(target, x, y);
    if (village.open && !target) return village.hide();
    if (target === 'egg') command('warmEgg');
    else if (target?.startsWith('mess:')) stage.fx.messes.rub(target.slice(5), .34);
    else if (target?.startsWith('plot:')) tapPlot(Number(target.slice(5)));
    else if (target?.startsWith('site:')) openLife(target === 'site:gallery' ? 'art' : 'works');
    else if (target === 'flush') command('flushToilet');
    else if (target === 'pet' && hatched() && (asleep() || !talk('tap'))) command('caress', {}, { silent: true });
  };
  node.addEventListener('pointerdown', event => {
    node.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 1) { drag = { x: event.clientX, y: event.clientY, target: pet() && !dead() ? stage.pick(event.clientX, event.clientY) : null, moved: 0, stroke: 0 }; if (drag.target?.startsWith('toy:')) stage.fx.physics.grab(drag.target.slice(4)); }
    else { if (drag?.target?.startsWith('toy:')) stage.fx.physics.release(false); drag = null; const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); twist = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  });
  node.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch > 0 && distance > 0) stage.setZoom(pinch / distance);
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), turned = Math.atan2(Math.sin(angle - twist), Math.cos(angle - twist));
      stage.setOrbit(turned);
      pinch = distance; twist = angle;
    } else if (drag) {
      const dx = event.clientX - last[0];
      // Con la pantalla lenta el navegador junta varios movimientos en uno: se suma el recorrido real del dedo.
      let length = 0, from = last; for (const step of event.getCoalescedEvents?.() ?? []) { length += Math.hypot(step.clientX - from[0], step.clientY - from[1]); from = [step.clientX, step.clientY]; }
      length ||= Math.hypot(dx, event.clientY - last[1]);
      drag.moved += length;
      if (drag.target === 'pet') {
        drag.stroke += length;
        stage.attend(event.clientX, event.clientY, drag.moved > 14);
        if (drag.stroke > 90) { drag.stroke = 0; command('caress', {}, { silent: true }); }
      } else if (drag.target?.startsWith('mess:')) {
        // Frotar: una caca ya se recogió al tocarla, así que esto es para charcos y manchas.
        if (drag.moved > 10 && stage.fx.messes.rub(drag.target.slice(5), length / 300, stage.ray(event.clientX, event.clientY))) drag = null;
      } else if (drag.target?.startsWith('toy:')) {
        const ray = stage.ray(event.clientX, event.clientY); stage.fx.physics.carry(ray); if (stage.fx.physics.held) stage.watch(stage.fx.physics.held.p);
      } else if (drag.moved > 8) { if (event.buttons === 2 || event.shiftKey) stage.setOrbit(-dx * .006); else stage.drag(dx, event.clientY - last[1]); }
    }
  });
  node.addEventListener('wheel', event => { event.preventDefault(); stage.setZoom(Math.exp(event.deltaY * .0012)); }, { passive: false });
  node.addEventListener('contextmenu', event => event.preventDefault());
  const end = event => {
    pointers.delete(event.pointerId);
    if (drag?.target?.startsWith('toy:')) stage.fx.physics.release(drag.moved < 8);
    if (event.type === 'pointerup' && drag && drag.moved < 8) tap(drag.target, event.clientX, event.clientY);
    if (!pointers.size) drag = null;
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tap(hatched() ? 'pet' : 'egg'); } });
  $('sheet').addEventListener('click', event => { if (event.target === $('sheet')) closeSheet(); });
  $('wish-guest').addEventListener('click', () => village.show());
  $('wish').addEventListener('click', () => { sound.play('tap'); SUGGESTIONS[$('wish').dataset.need]?.(); });
  $('bubble').addEventListener('click', event => { if (!event.target.closest('button')) hideBubble(); });
  addEventListener('pointerdown', event => { pressed = event.target; sound.unlock(); }, { capture: true });
  addEventListener('pointerup', () => { sound.unlock(); released(); }, { capture: true });
  addEventListener('pointercancel', released, { capture: true });
  addEventListener('keydown', event => { if (event.key === 'Escape') { if (chores?.on) chores.stop(); else if (decor?.on && $('ask').hidden) decor.leave(); else if (!$('ask').hidden) $('ask-no').click(); else if (game) endGame(); else if (sheetName) closeSheet(); else if (trayName) closeTray(); } });
}

/** De visita: tocar un mueble es mirar si hay algo escondido; tocar el huerto, echar una mano. */
function search(target, x, y) {
  const here = village.here;
  if (target === 'pet') return command('caress', {}, { silent: true });
  if (target?.startsWith('plot:')) { if (here.acts.includes('help')) command('visitAct', { act: 'help' }); return; }
  if (target || !here.tries || here.found) return;
  const item = stage.furniture(x, y); if (item == null) return;
  const reply = command('searchHome', { item }), heat = reply.events?.find(event => event.t === 'searched')?.heat; if (heat == null) return;
  const at = stage.overItem(item), tones = [['#8fc7f2', '#d8efff'], ['#9ad6c4', '#e2fff4'], ['#ff9a5c', '#ffd08a'], ['#ffd65c', '#fff0b0']][heat]; if (at) stage.fx.sparkles(at.x, at.y + .15, at.z, 9 + heat * 7, .35, tones);
  sound.play(['soft', 'tap', 'chirp', 'sparkle'][heat]);
}

/** Tocar un bancal hace lo que le toca; si no le hace falta nada, abre el huerto. */
function tapPlot(index, event) {
  const plot = state.life?.plots[index]; if (!plot) return;
  const action = asleep() ? null : plot.chore;
  if (action && action !== 'sow') tend(event, index, action); else openLife('garden', index);
}

/** Con el dedo se trabaja de verdad (`chores.js`). Con teclado, con lector de pantalla o con la escena en calma, la orden va directa. */
let chores = null, decor = null, groom = null, meter = null;
function tend(event, plot, action, extra = {}) {
  const byHand = !event || event.detail > 0;
  if (byHand && !asleep()) { if (sheetName) closeSheet(); hideBubble(); if (chores.start(plot, action, extra)) return render(); }
  return action === 'sow' ? command('sowPlot', { plot, crop: extra.crop }) : command('tend', { plot, action });
}
/** Fotos de los bancales para el menú: se hacen juntas y una sola vez por cambio. */
const album = [];
function shoot(i, canvas) { album.push([i, canvas]); if (album.length === 1) queueMicrotask(() => stage.photograph(album.splice(0))); }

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
    }).catch(error => {
      // Solo «AbortError» significa que otra pestaña ha tomado la partida; en un marco aislado el bloqueo no existe y se sigue sin él.
      if (error.name !== 'AbortError') return resolve(true);
      halted = true;
      stopped(t('app.elsewhere'), '', t('app.useHere'), () => { location.hash = 'aqui'; location.reload(); });
    });
  });
}
let halted = false;

async function main() {
  const bar = $('loader').querySelector('i');
  const core = '../Packages/GameCore/Sources/GameCore/Resources/', narrative = '../DialogueSystem/Sources/NidoDialogue/Resources/';
  const build = JSON.parse(await text('engine/build.json'));
  const [loaded, balance, catalog, forms, home, dialogue, worldsText, es, en, catalogArt, biomes] = await Promise.all([
    loadEngine('engine/nido.wasm.gz?v=' + build.engine, p => { bar.style.width = p * 80 + '%'; }, build.bytes),
    text(core + 'balance.json'), text(core + 'catalog.json'), text(core + 'forms.json'), text(core + 'home.json'),
    text(narrative + 'catalog.es.json'), text(narrative + 'worlds.es.json'), text('i18n/es.json'), text('i18n/en.json'),
    loadArt('data/art.json'), text('data/biomes.json'),
  ]);
  learnCrops(JSON.parse(balance).life.crops); engine = loaded; art = catalogArt; usePictures(art.pictures());
  engine.onCrash = () => stopped(t('app.crashed'), t('app.crashed.detail'), t('app.retry'), () => location.reload());
  worlds = JSON.parse(worldsText); ambience = JSON.parse(biomes);
  texts = { es: JSON.parse(es), en: JSON.parse(en) };
  setTexts(texts.es);
  const mine = new URLSearchParams(location.hash.slice(1)).has('aqui') ? await claim(true) : await claim();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (!mine) return stopped(t('app.elsewhere'), '', t('app.useHere'), () => { location.hash = 'aqui'; location.reload(); });
  gameList = JSON.parse(catalog).miniGames.filter(item => GAMES[item.id]);
  gameMinStage = gameList.map(item => item.minStage).sort((a, b) => STAGES.indexOf(a) - STAGES.indexOf(b))[0] || 'baby';
  const foodNames = Object.fromEntries(Object.entries(texts.es).filter(([key]) => /^food\.[a-z]+_/.test(key)).map(([key, value]) => [key.slice(5), value]));
  // Se prueban las copias de mejor a peor: solo se da por ilegible si no se puede leer ninguna.
  await vault.premiere();
  const copies = await vault.candidates();
  let reply;
  for (const copy of copies.length ? copies : [{ slots: {} }]) {
    engine.fresh = !!copy.fresh;
    reply = engine.call('boot', { balance, catalog, forms, home, dialogue, worlds: worldsText, saves: copy.slots, debug: DEBUG, clockOffset: Number(pref.get('offset')) || 0,
      foodNames, actions: ACTIONS, renderedBiomes: worlds.biomes.map(item => item.id).filter(id => art.hasBiome(id)) });
    if (!reply.ok || reply.state.session !== 'corrupted') break;
  }
  if (!reply.ok) throw new Error(reply.error.code + ' ' + (reply.error.args || []).join('; '));
  stage = new Stage($('stage'), engine, art, reply.extra.clips);
  stage.house.setRules(JSON.parse(home)); stage.onMissing = needModel;
  stage.onSignals = thank;
  stage.onCue = cue;
  active = new Active({ stage, engine, sound, biome: () => biome || 'mistwood', state: () => state, buzz: () => haptic(state.save.settings.hapticsEnabled), report: () => send('gameReport', {}, { silent: true }), errorText, close: () => endGame() });
  chores = new Chores({ stage, sound, root: $('chore'), haptic: () => haptic(state.save.settings.hapticsEnabled), command: (...args) => command(...args), closed: () => render() });
  groom = new Groom({ stage, engine, sound, root: $('groom'), haptic: () => haptic(state.save.settings.hapticsEnabled), send: name => send(name), closed: () => render() });
  meter = stage.meter = new Meter({ stage, sound, toast, refresh: () => renderSheet(), where: () => stage.cine || !pet() ? null : stage.play ? (stage.play === outing.set ? stage.play.id : stage.play.pond ? 'pond' : 'kitchen') : decor.on ? 'decor' : village.away ? 'village' : 'home' });
  const houseRules = JSON.parse(home);
  decor = new Decor({ tale: kind => { const story = state.outings?.stories.find(item => item.prize === kind); return story ? t('story.' + story.id) : ''; }, stage, sound, root: $('decor'), haptic: () => haptic(state.save.settings.hapticsEnabled), state: () => state, command: (...args) => command(...args), ask, toast, closed: () => render(),
    check: plan => engine.call('homeCheck', { plan }).extra, spot: (plan, kind, x, z) => engine.call('homeSpot', { plan, kind, x, z }).extra, covers: tab => houseRules[tab === 'floor' ? 'floors' : 'papers'] });
  stage.onWork = dt => { groom.update(dt); chores.update(dt); decor.tick(dt); };
  await dress();
  prologue = new Prologue($('overlay'), { stage, cue: name => sound.play(name), worlds, ambience, art, draft, step, createEgg, importBackup, earlier, toast, neonatal: Object.fromEntries(JSON.parse(forms).forms.filter(form => form.tier === 'neonatal').map(form => [form.lineage, form.id])),
    preview: id => sound.setBiome(ambience.biomes[id], id === 'starlitgrove', id) });
  biome = reply.biome ?? null;
  accept(reply);
  // Sin hogar elegido aún no hay escenario que cargar.
  if (pet()) await enterHome();
  bar.style.width = '92%';
  if (hatched()) await needModel(pet().formID);
  stage.fx.messes.onDone = id => command('cleanMess', { id });
  bindGestures();
  $('loader').classList.add('out');
  if (pet()) send('resume', {}, { silent: true });
  scheduleTalk();
  document.body.dataset.ready = '1';

  let last = performance.now(), nextTick = 0, nextSave = last + 20000;
  const loop = now => {
    if (halted || engine.crashed) return;
    requestAnimationFrame(loop);
    stepGame(Math.min(.1, (now - last) / 1000)); outing.step();
    last = now;
    placeBubble();
    placeWish();
    placeMarks();
    if (bubble && now > bubble.until && !$('bubble').hidden) hideBubble();
    if (acting && now > acting) { acting = 0; render(); }
    if (owed && now > owed.until) { const say = owed.say; owed = null; speak(say); }
    if (now > nextTick && pet() && !game) {
      nextTick = now + (hatched() ? 3000 : 1000);
      send('tick', {}, { silent: true });
      if (!$('stats').hidden) $('stats').textContent = `${stage.stats.fps} FPS\n${stage.stats.calls} llamadas\n${stage.stats.triangles} triángulos\nescenario ${Math.round(stage.stats.loadMs)} ms`;
    }
    if (now > nextSave && pet()) { nextSave = now + 20000; engine.call('persist'); }
    if (now > nextSpontaneous) { scheduleTalk(); if (hatched() && !sheltered() && !overlayName && !sheetName && !trayName && !bubble && !decor.on && !village.away && !outing.on) talk('spontaneous'); }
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
  if ('serviceWorker' in navigator && !DEBUG && window.top === window) {
    await navigator.serviceWorker.register('sw.js').catch(error => console.warn(error));
    navigator.serviceWorker.ready.then(() => { stock.ready = true; restock(); });
  }
}

/** Hoja de estilo de la interfaz (Cozy V2). Si falta, se sigue con la básica. */
async function dress() {
  if (!art.ui.style) return;
  document.documentElement.dataset.art = 'cozy-v2';
  const sheet = h('link', { rel: 'stylesheet', href: art.ui.style });
  await new Promise(done => { sheet.onload = sheet.onerror = done; document.head.append(sheet); });
}

/** Copia local de lo que usa esta partida: su hogar, su forma y las siguientes. El resto solo si se pide en Ajustes. */
const stock = { ready: false, of: null, timer: 0 };
function restock() {
  const need = [biome, pet()?.formID].join('|');
  if (!stock.ready || stock.of === need) return;
  stock.of = need;
  clearTimeout(stock.timer);
  // Primero la partida: la copia espera a que la escena esté tranquila.
  stock.timer = setTimeout(async () => { if (!await warmCache() && stock.of === need) stock.of = null; }, 6000);
}
async function warmCache() {
  if (navigator.connection?.saveData) return true;
  // La primera visita carga antes de que el modo sin conexión esté activo: se repasa todo lo ya usado.
  const seen = performance.getEntriesByType('resource').map(item => item.name).filter(url => url.startsWith(location.origin));
  for (const url of new Set([location.href.split('?')[0], ...seen, ...(pet() ? art.nearby(biome, pet().formID).map(item => new URL(item.url, location.href).href) : [])])) {
    try { if (!await caches.match(url)) await (await fetch(url)).arrayBuffer(); } catch { return false; }
  }
  // El arte que este paquete ha sustituido deja de ocupar sitio en el teléfono.
  const keep = new Set(art.all().map(item => new URL(item.url, location.href).pathname));
  for (const name of await caches.keys()) { const box = await caches.open(name); for (const old of await box.keys()) if (/\/Art\/|\/illustrations\//.test(old.url) && !/manifest\.json|illustrations\/out_/.test(old.url) && !keep.has(new URL(old.url).pathname)) await box.delete(old); }
  document.body.dataset.offline = stock.of;
  return true;
}

/** Todo el arte guardado en el teléfono. Se pide a mano. */
const pantry = { total: 0, done: 0, busy: false };
async function saveEverything() {
  if (pantry.busy) return;
  const items = art.all(), missing = [];
  for (const item of items) if (!await caches.match(new URL(item.url, location.href).href)) missing.push(item);
  const bytes = missing.reduce((sum, item) => sum + (item.bytes || 0), 0), room = await navigator.storage?.estimate?.().catch(() => null);
  if (room?.quota && room.quota - room.usage < bytes * 1.1) return toast(t('settings.offline.space'));
  Object.assign(pantry, { busy: true, total: items.length, done: items.length - missing.length });
  try { for (const item of missing) { renderSheet(); const response = await fetch(item.url); if (!response.ok) throw new Error(item.file); await response.arrayBuffer(); pantry.done += 1; } toast(t('settings.offline.done')); }
  catch { toast(t('settings.offline.failed')); }
  pantry.busy = false;
  renderSheet();
}

if (DEBUG) window.nido = { get decor() { return decor; }, get meter() { return meter; }, openSheet: name => openSheet(name), get state() { return state; }, get waiting() { return acting > 0; }, get stage() { return stage; }, get chores() { return chores; }, get active() { return active; }, get groom() { return groom; }, get outing() { return outing; }, startGame: id => startGame(id), send: (...args) => send(...args), command: (...args) => command(...args), travel, speak, rehearse: scene => send('rehearse', scene) };

main().catch(error => {
  console.error(error);
  const loader = $('loader');
  loader.querySelector('small').textContent = 'No se pudo cargar NIDO. ' + error.message;
  loader.append(h('button', { class: 'primary', onclick: () => location.reload() }, 'Reintentar'));
});
