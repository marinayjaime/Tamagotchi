// NIDO, la pantalla: una casa, un jardín y los sitios del valle. Las reglas viven en el motor Swift; aquí se mandan órdenes y se enseña lo que responde.
// Lo que se abre encima está en módulos cortos: conversaciones (`talker`), llegada (`film`), tiendas (`shop`), móvil (`phone`, con el mapa en `map` y las páginas en `book`), mochila y ajustes (`book`) y huerto (`farm`).
import { loadEngine } from '../core.js';
import * as vault from '../vault.js';
import { loadArt } from '../art.js';
import { Stage, portraits } from '../stage.js';
import { Sound, haptic } from '../sound.js';
import { fillScreen, tall } from '../screen.js';
import { t, h, has, icon, drawing, pic, usePictures, setTexts, formName } from '../ui.js';
import { Talker, Letters } from './talker.js';
import { Marks } from './marks.js';
import { Walk, OUT, OUT_BIOME } from './walk.js';
import { THINGS } from '../outdoors.js';
import { Arrange } from './arrange.js';
import { Film } from './film.js';
import { Shop } from './shop.js';
import { ValleyMap } from './map.js';
import { Book, Trunk, Settings } from './book.js';
import { Farm } from './farm.js';
import { Phone, tool } from './phone.js';

fillScreen();
const DEBUG = new URLSearchParams(location.search).has('debug');
const $ = id => document.getElementById(id), wait = ms => new Promise(done => setTimeout(done, ms));
const HERE = ['home', 'garden', 'meadow'];

let engine, stage, art, ambience, texts = {}, tales = {}, language = 'es', halted = false;
let state = null, biome = null;
/** Qué se está mirando: `home`, `garden`, `meadow`, `shop.x`, `home.x`, `plaza`, `forest` o `beach`. */
let view = 'home', offers = {}, travelling = false, sheetName = null, bubble = null, quietUntil = 0, busy = false;
const sound = new Sound();

/** Preferencias del aparato. En modos privados el almacenamiento puede negarse: entonces no se recuerdan. */
const pref = {
  get(key) { try { return localStorage.getItem('nido:' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('nido:' + key, value); } catch { /* sin almacenamiento */ } },
};

// ---------- Lo que comparten las piezas de la pantalla ----------

export const app = {
  DEBUG, pref, sound, texts: () => tales, get stage() { return stage; }, get engine() { return engine; }, get art() { return art; }, get view() { return view; }, get offers() { return offers; }, get biome() { return biome; },
  state: () => state, cozy: () => state?.cozy, seeds: () => state?.save.wallet.seeds ?? 0, pet: () => state?.save.pet, name: () => state?.save.pet?.name ?? '',
  haptic: () => haptic(state?.save.settings.hapticsEnabled), still: () => document.body.classList.contains('still'),
  send, command, cozyDo, toast, errorText, ask, open: openSheet, close: closeSheet, refresh: () => renderSheet(true), render, go, view_, portrait, piece, face, friend, who, scene, letter, waiting, placeName, stop: stopped, gifts, asleep: () => asleep(), fly, vault, startOver, importBackup, earlier, talker: () => talker, above: id => { const p = stage.overItem(Number(id)); return p ? project(p.x, p.y, p.z) : null; },
};

function friend(id) { return state?.village?.friends.find(item => item.id === id); }
const NAMES = {};
function who(id) { return friend(id)?.name || NAMES[id] || formName(id); }
/** El dibujo de quien habla. */
const FORM = {};
function face(id) { return portrait(id === 'yo' ? app.pet()?.formID : FORM[id]); }
function placeName(place) { return place.startsWith('home.') ? t('c.place.friend', who(place.slice(5))) : t('c.place.' + place); }

const faces = {};
let faceQueue = null;
/** Las caras que se piden a la vez se retratan en la misma tanda; cada una sale en cuanto está, y se guardan ya hechas. */
function needFace(form) {
  if (faces[form]) return faces[form];
  faceQueue ??= { forms: [], out: {}, done: Promise.resolve().then(() => { const { forms, out } = faceQueue; faceQueue = null; return portraits(art, forms, 260, undefined, (one, src) => out[one](src)); }) };
  const { forms, out, done } = faceQueue; forms.push(form); return faces[form] = new Promise((ok, no) => { out[form] = ok; done.catch(no); });
}
function portrait(form) {
  const image = h('img', { alt: '', hidden: true });
  if (form) needFace(form).then(src => { if (src) { image.src = src; image.hidden = false; } }).catch(() => { delete faces[form]; });
  return image;
}
/** Dibujo de un mueble, un suelo (`floor_…`) o un papel (`paper_…`). */
function piece(kind, cls = '') { const canvas = document.createElement('canvas'); stage.snap([[kind, canvas]]); return h('span', { class: 'shot ' + cls, 'aria-hidden': 'true' }, canvas); }

// ---------- Motor ----------

function toast(text, picture = null) {
  const node = $('toast'); node.replaceChildren(...(picture ? [picture] : []), text); node.classList.add('on');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('on'), Math.min(5200, 1900 + text.length * 34));
}
function errorText(error) {
  const [a, b] = error.args || [];
  if (error.code === 'outOfSeason') return t('error.outOfSeason', t('season.in.' + a));
  if (error.code === 'insufficientSeeds') return t('c.poor', Number(a) - Number(b));
  const key = 'error.' + error.code; return has(key + '.' + a) ? t(key + '.' + a) : has(key) ? t(key, a, b) : t('error.generic');
}
function send(op, args = {}, { silent = false } = {}) { const reply = engine.call(op, args); accept(reply, op); if (!reply.ok && !silent) toast(errorText(reply.error)); return reply; }
function command(name, args = {}, options = {}) { const reply = send('cmd', { name, ...args }, options); if (reply.ok) app.haptic(); return reply; }
/** Órdenes del juego tranquilo. */
function cozyDo(what, args = {}, options = {}) { return command('cozy', { do: what, ...args }, options); }

const EVENT_SOUND = { harvest: 'basket', planted: 'sow', crop: 'sparkle', plot: 'dig', basket: 'sparkle', ordered: 'coin', work: 'knock', piece: 'sparkle', met: 'chirp', garden: 'soft', seeds: 'coin' };
function accept(reply, op) {
  if (reply.state) state = reply.state;
  if (reply.state) biome = state.save.biome ?? null;
  if (reply.stage) stage.applyStage(reply.stage);
  if (engine.saveError && !accept.warned) { accept.warned = true; toast(t('app.saveFailed')); }
  if (!engine.saveError) accept.warned = false;
  let voiced = false; const news = [];
  for (const event of reply.events || []) {
    const name = event.t === 'cozy' ? EVENT_SOUND[event.what] : { bought: 'coin', findGroupDone: 'levelUp', errandDone: 'coin', projectDone: 'levelUp', caressed: 'purr', guestArrived: 'knock', homeGrown: 'levelUp' }[event.t];
    if (name && !voiced) { sound.play(name); voiced = true; }
    if (op !== 'resume') { const text = tell(event); if (text) news.push(text); }
  }
  if (news.length && !busy) toast(news[0]);
  // Lo que se construye o se coloca desde fuera de esta pantalla se ve en cuanto pasa.
  if (state?.home && HERE.includes(view) && stage.world && biome && stage.worldKey === stage.art.lot(biome)?.id) stage.raiseHouse(false, state.home.plan);
  render();
  if (reply.say && !talker.on && !busy) speak(reply.say);
}
/** Lo que se cuenta en una línea mientras se está mirando. */
function tell(event) {
  switch (event.t) {
    case 'cozy': switch (event.what) {
      case 'met': return t('c.news.met', who(event.who));
      case 'place': return t('c.news.place', placeName(event.place));
      case 'order': return t('c.news.order', t('thing.' + event.piece));
      case 'left': return t('c.news.left', app.name(), placeName(event.place));
      case 'back': return t('c.news.back', app.name());
      case 'firstUse': return t('c.news.firstUse', app.name(), t('thing.' + event.piece));
      case 'piece': return t('c.news.piece', t('thing.' + event.piece));
      default: return null;
    }
    case 'errandDone': return t('c.news.errand', event.seeds, who(event.who));
    case 'projectDone': return t('c.news.work', t('project.' + event.id));
    case 'homeGrown': return t('c.news.grown');
    case 'findGroupDone': return t('c.news.group');
    default: return null;
  }
}

// ---------- Escena ----------

const arriving = () => !!state?.cozy && state.cozy.intro !== 'done';
const asleep = () => !!app.pet()?.sleep.isAsleep;
/** La criatura no está donde se mira. */
const gone = () => { const { cozy } = state, place = HERE.includes(view) ? null : view; return OUT[view] ? asleep() || !!cozy.away && cozy.away !== place : state.alone || HERE.includes(view) && !!cozy?.away; };
const biomeOf = place => OUT_BIOME[place] ?? (place.startsWith('shop.') ? state.cozy.shops.find(item => item.id === place.slice(5))?.biome : place.startsWith('home.') ? friend(place.slice(5))?.biome : biome);

function atmosphere() {
  if (film?.on && !biome) return;
  const where = biomeOf(view) ?? 'mistwood', look = ambience.biomes[where] || null; if (!look) return;
  document.documentElement.style.setProperty('--accent', look.accent || '');
  // La llegada ocurre al amanecer, sea la hora que sea fuera.
  const phase = arriving() ? (['home', 'welcome'].includes(state.cozy.intro) ? 'dawn' : 'day') : state.phase;
  stage.setTint(look.tint, look.accent); stage.setMood(state.snapshot?.mood); stage.setSky(arriving() ? { ...state.sky, kind: 'clear' } : state.sky, where); stage.setMotes(look.motes);
  document.documentElement.dataset.sky = phase; const now = new Date(Date.now() + (state.clockOffset || 0) * 1000); stage.setHour(now.getHours() * 60 + now.getMinutes());
  stage.setLighting(phase, state.save.home.lampOn || !HERE.includes(view)); sound.setSky(stage.world && !arriving() ? state.sky : null); sound.setBiome(look, phase === 'night' || phase === 'dusk', where);
}

let curtain = Promise.resolve();
/** Dos fotogramas: lo recién colocado ya está pintado antes de levantar el telón. */
const frames = () => Promise.race([new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))), wait(200)]);
/** Cambia de sitio con el telón echado. Casa, jardín y prado son el mismo escenario: ahí solo se vuelve la hoja. */
function go(place) { curtain = curtain.then(() => travel(place)).catch(error => { console.error(error); toast(t('app.modelFailed')); }).finally(async () => { if (stage) { await frames(); stage.veiled = false; } travelling = false; $('stage').classList.remove('away'); render(); }); return curtain; }
async function travel(place) {
  const from = view; if (place === from && !travel.first) return; travelling = true; travel.first = false; hideBubble(); closeSheet(); shop.close(); marks.sync([]);
  if (HERE.includes(place) && HERE.includes(from)) { view = place; stage.kept = { place, until: Infinity }; sound.play('page'); render(); await wait(document.body.classList.contains('still') ? 60 : 460); return; }
  $('stage').classList.add('away'); render(); await wait(280); stage.veiled = true;
  if (walk) { stage.play = null; walk.close(); walk = null; }
  if (OUT[place]) {
    await Walk.preload(stage, place); if (!enter(place)) return back(from); stage.leaveRoom();
    const next = walk = new Walk(stage, place, []); next.onCue = name => sound.play(name); stage.play = next; await next.load(); await hosts(); hosts(); await Promise.race([next.sketch, wait(6000)]);
  } else {
    // Primero se carga el sitio; si no llega, se sigue donde se estaba.
    const reply = enter(HERE.includes(place) ? 'home' : place); if (!reply) return back(from); if (HERE.includes(place)) view = place; offers = reply.extra?.offers ?? {};
    stage.kept = { place: HERE.includes(place) ? place : 'home', until: Infinity }; stage.place = null;
    if (reply.extra?.room) { try { await stage.setRoom(reply.extra); } catch (error) { console.error(error); toast(t('app.modelFailed')); travel.first = true; return travel('home'); } } else { const ready = await stage.setHome(biomeOf(place), true); if (ready) accept(ready, 'world'); stage.enter(stage.kept.place); }
    // Detrás del telón cada cual ocupa ya su sitio: al levantarlo se ve una escena entera.
    hosts(); await stage.leaf(); stage.settle();
    if (place.startsWith('shop.')) await Promise.race([shop.open(place.slice(5)), wait(2500)]);
  }
}
/** Un sitio que no abre: se vuelve a casa si ya se había salido de donde se estaba. */
function back(from) { if (HERE.includes(from)) return; travel.first = true; return travel('home'); }
function enter(place) { hosts.who = null; const reply = engine.call('go', { place }); if (!reply.ok) { toast(errorText(reply.error)); return null; } view = place; accept(reply, 'go'); return reply; }
/** Volver a casa mirando una parte concreta. */
function view_(place) { return go(place); }

let walk = null;
/** Quien espera en casa, en la plaza, el bosque o la playa. */
function hosts() {
  // Quien viene a contar algo está ya dentro, al lado de la criatura.
  if (view === 'home' && !busy && (!travelling || stage.veiled) && !arriving() && !arrange?.on) { const who = asleep() || gone() ? null : waiting('home')[0]?.who ?? null; if (who !== hosts.who) { hosts.who = who; accept(engine.call('cast', { who, at: 'home' }), 'cast'); } }
  if (!walk || talker.on) return; const here = waiting(view)[0], coming = here?.who ? walk.host(FORM[here.who], here.vignette) : null; walk.show(gone() ? null : state.cozy.outside[view], walk.friend ? here?.vignette ?? null : null); return coming;
}

async function needModel(form) {
  try { const reply = await stage.ensureCreature(form); if (reply) accept(reply); }
  catch (error) { console.error(error); if (needModel.failed !== form) toast(t('app.modelFailed')); needModel.failed = form; }
}

// ---------- Historias ----------

/** Escenas que esperan en un sitio. */
function waiting(place) { return (state?.cozy?.scenes ?? []).filter(item => item.at === place); }
const talker = new Talker({ root: $('talk'), face, name: who, pet: () => app.name(), sound, still: () => app.still(), look: id => gesture(id) });
const letters = new Letters({ root: $('overlay'), sound, face, name: who, pet: () => app.name() });
/** Quien habla, gesticula. */
function gesture(id) { if (id && id !== 'yo') (walk?.friend ?? stage.guest).talk = 2.4; }

/** Cuenta una escena que esperaba. Lo que deja se anuncia al final. */
async function scene(id) {
  const one = state.cozy.scenes.find(item => item.id === id), text = tales.stories[id]; if (!one || !text || talker.on) return;
  busy = true; hideBubble(); closeSheet(); if (one.who && HERE.includes(view) && hosts.who !== one.who) { hosts.who = one.who; await app.cast(one.who); }
  await talker.play(text.l); const reply = cozyDo('story', { id }, { silent: true }); busy = false;
  if (one.who && HERE.includes(view)) { hosts.who = null; accept(engine.call('cast', { who: null }), 'cast'); }
  gifts(reply.events); hosts(); render();
}
async function letter(id) {
  const one = state.cozy.letters.find(item => item.id === id), text = tales.stories[id]; if (!one || !text) return;
  busy = true; closeSheet(); await letters.open(one, text, null); let reply = null; if (!one.read) reply = cozyDo('story', { id }, { silent: true }); busy = false; gifts(reply?.events); render();
}
/** Lo que ha dejado una carta o una visita, uno detrás de otro. */
async function gifts(events = []) {
  for (const event of events || []) {
    const line = event.t !== 'cozy' ? null : event.what === 'seeds' ? [t('c.got.seeds', event.amount), drawing('goldSeed', 34)] : event.what === 'piece' ? [t('c.got.piece', t('thing.' + event.piece)), piece(event.piece, 'mini')]
      : event.what === 'place' ? [t('c.news.place', placeName(event.place)), pic('ui_map', 34)] : event.what === 'met' ? [t('c.news.met', who(event.who)), h('span', { class: 'face mini' }, face(event.who))] : event.what === 'biome' ? [t('c.news.biome', t('c.biome.' + event.biome)), pic('ui_map', 34)] : null;
    if (line) { toast(...line); await wait(2100); }
  }
}
/** Se ha ido a visitar a alguien que duerme. */
const sleeping = () => view.startsWith('home.') && stage.guest.asleep;
/** Hablar con quien está delante: si tiene algo que contar, eso; si no, su charla de hoy. */
async function meet(id) {
  const one = waiting(view).find(item => item.who === id); if (one) return scene(one.id); if (talker.on) return;
  if (sleeping()) return toast(t('c.shh', who(id)));
  const lines = tales.chats?.[id] ?? [], day = state.cozy.day; busy = true; hideBubble();
  await talker.play([[id, lines.length ? lines[(day + id.length) % lines.length] : '…']]); busy = false;
  if (!state.cozy.chatted.includes(id)) cozyDo('chat', { id }, { silent: true }); render();
}

// ---------- Lo que dice la criatura ----------

function talk(kind, extra = {}) { const reply = engine.call('talk', { kind, ...extra }); if (reply.stage) stage.applyStage(reply.stage); if (reply.say) speak(reply.say); return !!reply.say; }
function speak(say) {
  const node = $('bubble'), choices = (say.choices || []).map(choice => h('button', { onclick: () => { hideBubble(); talk('choice', { id: choice.id }); } }, choice.label));
  node.className = say.nonverbal ? 'nonverbal' : ''; node.replaceChildren(h('p', {}, say.text), choices.length ? h('div', { class: 'replies' }, choices) : ''); node.hidden = false;
  bubble = { until: performance.now() + (choices.length ? 60000 : Math.min(11000, 3200 + say.text.length * 60)) }; if (say.nonverbal || Math.random() < .5) sound.play('chirp'); calm();
}
function hideBubble() { bubble = null; $('bubble').hidden = true; }
function calm() { quietUntil = performance.now() + 45000 + Math.random() * 45000; }
function placeBubble(top, low) {
  const node = $('bubble'); if (!bubble) return; if (performance.now() > bubble.until) return hideBubble();
  const anchor = gone() || OUT[view] ? null : stage.bubbleAnchor(); node.classList.toggle('apart', !anchor || stage.apart || !!sheetName || talker.on || arrange?.on); if (!anchor) return;
  const w = node.offsetWidth, tall_ = node.offsetHeight, x = Math.max(14, Math.min(innerWidth - w - 14, anchor.x - w / 2)), y = Math.max(top, Math.min(low - tall_, anchor.y - tall_ - 14));
  node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; node.style.setProperty('--tail', Math.max(26, Math.min(w - 26, anchor.x - x)) + 'px'); node.classList.toggle('below', y > anchor.y - tall_ - 8);
}

// ---------- Pantalla ----------

let pressed = null, postponed = false;
export function children(node, key, build) {
  if (node.dataset.key === key) return;
  // Un control no se sustituye con el dedo encima: el toque se perdería. Se repinta al soltar.
  if (node.dataset.key && pressed && node.contains(pressed)) { postponed = true; return; }
  const focused = node.contains(document.activeElement) ? document.activeElement.id : ''; node.dataset.key = key; node.replaceChildren(...build().flat().filter(Boolean));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}
app.children = children;
function released() { pressed = null; if (postponed) setTimeout(() => { if (!pressed) { postponed = false; render(); } }, 60); }

const button = (id, art_, label, action, news = false) => h('button', { id, 'aria-label': news ? t('c.news', label) : null, onclick: () => { sound.play('tap'); action(); } }, h('i', { class: news ? 'news' : '' }, art_.startsWith('ui_') ? pic(art_, 46) : tool(art_, 50)), h('span', {}, label));
function render() {
  if (!state || !stage) return; const { save, cozy } = state;
  if (document.body.classList.contains('still') !== save.settings.reduceMotion) { document.body.classList.toggle('still', save.settings.reduceMotion); stage.applyMotes(); }
  sound.apply(save.settings); atmosphere();
  const playing = !!cozy && !!app.pet(), film_ = film?.on, free = playing && !film_ && !talker.on && !arrange?.on && !travelling;
  document.body.classList.toggle('arriving', playing && arriving());
  stage.yard.sync(state.life ? yardView() : state.cozy && app.pet() ? { plots: HERE.includes(view) ? beds() : [], projects: [], artworks: [] } : null); stage.yard.putOut(state.cozy && HERE.includes(view) ? state.cozy.garden : {}, app.item); arrange?.sync();
  $('hud').hidden = !free; $('nav').hidden = !free || arriving() && !film?.lets(cozy.intro);
  if (playing) { top(); bottom(); }
  if (playing) hosts();
  if (sheetName) renderSheet();
  $('scene').setAttribute('aria-label', playing ? t('c.scene', app.name(), placeName(view)) : 'NIDO');
  $('scene').inert = !!sheetName || !$('overlay').hidden || !$('ask').hidden; if (playing) pins();
}
/** El jardín que se ve: el propio, o las parcelas de quien se visita. */
function yardView() { const { life, village } = state; return view.startsWith('home.') && village.plots ? { ...life, plots: village.plots, projects: life.projects.map(item => ({ ...item, phase: village.works?.includes(item.id) ? 3 : 0 })), artworks: [] } : view.startsWith('shop.') ? { ...life, plots: [], projects: life.projects.map(item => ({ ...item, phase: 0 })), artworks: [] } : { ...life, plots: beds() }; }
/** Los bancales propios: todos llevan lo mismo y van a una, como el huerto. */
function beds() { const { farm } = state.cozy, ripe = farm.ready > 0; return Array.from({ length: farm.plots }, (_, index) => ({ index, crop: farm.crop, stage: ripe ? 'ripe' : farm.part < .12 ? 'sprout' : farm.part < .5 ? 'young' : 'grown', progress: ripe ? 1 : farm.part, moisture: .7, weeds: 0, fed: false })); }

function top() {
  const seeds = app.seeds(), full = view === 'home' || view === 'garden' || view === 'meadow';
  children($('hud'), JSON.stringify([seeds, language, view]), () => [
    h('div', { class: 'purse', id: 'purse', role: 'status', 'aria-label': t('c.seeds', seeds) }, drawing('goldSeed', 30), h('b', {}, seeds.toLocaleString('es'))),
    !full && h('b', { class: 'where' }, placeName(view)),
    h('div', { class: 'corner' }, h('button', { class: 'coin', id: 'open-settings', 'aria-label': t('settings.title'), onclick: () => { sound.play('tap'); openSheet('settings'); } }, drawing('gear', 30)))]);
}
function bottom() {
  const { cozy } = state, at = HERE.indexOf(view), kept = Object.values(state.home.stock).reduce((a, b) => a + b, 0), away = gone(), here = cozy.away, roam = at >= 0 && !away && stage.world ? stage.placeOf(stage.fx.pet.z) : view;
  const news = phone.waiting, handset = () => button('open-phone', 'pocket', t('c.nav.phone'), () => openSheet('phone'), news);
  children($('nav'), JSON.stringify([view, language, kept > 0, away, here, roam, news, cozy.intro, state.village?.parcels.length, asleep()]), () => {
    if (arriving() && cozy.intro !== 'place') return [];
    const chip = !arriving() && roam !== view ? h('button', { class: 'chip', id: 'find-pet', onclick: () => { sound.play('tap'); go(roam); } }, h('span', { class: 'face mini' }, portrait(app.pet().formID)), h('span', {}, t('c.where.away', t('c.place.' + roam)))) : away && !arriving() && h('button', { class: 'chip', id: 'find-pet', onclick: () => { sound.play('tap'); if (here && !asleep()) go(here); else if (!HERE.includes(view)) go('home'); } }, h('span', { class: 'face mini' }, portrait(app.pet().formID)), h('span', {}, asleep() ? t('c.where.asleep') : here ? t('c.where.away', placeName(here)) : t('c.where.home')));
    if (at < 0) return [chip, h('div', { class: 'bar' }, button('go-home', 'ui_home', t('c.nav.home'), () => go('home')), view.startsWith('shop.') && button('open-shelf', 'ui_bag', t('c.nav.shelf'), () => openSheet('shelf')), handset())];
    const side = (to, way) => HERE[to] && h('button', { class: 'edge ' + way, id: 'edge-' + way, 'aria-label': t('c.place.' + HERE[to]), onclick: () => go(HERE[to]) }, icon(way), h('span', {}, t('c.place.' + HERE[to])));
    return [arriving() ? null : side(at - 1, 'left'), arriving() ? null : side(at + 1, 'right'), chip, h('div', { class: 'bar' },
      !arriving() && button('open-trunk', 'satchel', t('c.nav.trunk'), () => openSheet('trunk')),
      view === 'home' ? button('open-decor', 'mallet', t('c.nav.decor'), () => decorate(), arriving()) : button('open-farm', 'ui_garden', t('c.nav.farm'), () => openSheet('farm')), !arriving() && handset())];
  });
}

// ---------- Señales sobre la escena ----------

const marks = new Marks($('marks'));
const V = () => new stage.camera.position.constructor();
const project = (x, y, z) => { const p = V().set(x, y, z).project(stage.camera), { width, height } = stage.size; return { x: (p.x * .5 + .5) * width, y: (.5 - p.y * .5) * height }; };
/** Puntos del jardín y del campo donde aparecen las cosas sueltas. */
const LOOSE = { garden: [[-2.7, 3.2], [2.9, 3.5], [-1.3, 5.6], [1.9, 5.8], [-3.1, 5.1], [3.2, 4.7], [.4, 4.4], [-.4, 6.2]] };
function pins() {
  const { cozy, village } = state, list = []; if (travelling || talker.on || arrange?.on || film?.on && !arriving()) return marks.sync([]);
  const story = waiting(view)[0];
  if (HERE.includes(view)) {
    if (story && !arriving()) { const door = () => view === 'home' ? stage.fx.guest.visible ? stage.bubbleAnchor(stage.fx.guest) : null : project(-1.6, 1.3, 2.6), own = !story.who; if (!own || !gone() && !asleep()) list.push({ id: 'story', key: story.id, cls: 'talk', label: own ? t('c.look') : t('c.knock', who(story.who)), body: () => own || view === 'home' ? h('b', {}, '…') : h('span', { class: 'face' }, face(story.who)), at: () => own ? stage.bubbleAnchor() : door(), tap: () => scene(story.id) }); }
    if (state.cozy.farm.ready && view === 'garden' && (!arriving() || film.picking)) list.push({ id: 'harvest', pin: true, key: String(cozy.farm.seeds), cls: 'ripe', label: t('c.farm.reap', cozy.farm.seeds), body: () => [pic('ui_harvest', 34), h('b', {}, '+' + cozy.farm.seeds)], at: () => { const p = stage.overBed(Math.floor(cozy.farm.plots / 2)) ?? stage.overBed(0); return p; }, tap: () => reap() });
    if (view === 'home') village?.parcels.slice(0, 2).forEach((box, i) => list.push({ id: 'parcel' + box.id, key: 'p', cls: 'gift', label: t('c.parcel', who(box.who)), body: () => pic('ui_gift', 40), at: () => { const p = boxSpot(i); return project(p.x, .2, p.z); }, tap: () => unwrap(box) }));
    const guest = village?.here; if (guest && !guest.away && !story && !arriving() && stage.fx.guest.visible) list.push({ id: 'guest', key: guest.who + state.cozy.chatted.includes(guest.who), cls: 'small', label: t('c.talk', who(guest.who)), body: () => h('b', {}, state.cozy.chatted.includes(guest.who) ? '·' : '…'), at: () => stage.bubbleAnchor(stage.fx.guest), tap: () => meet(guest.who) });
  } else if (OUT[view]) { if (story) list.push({ id: 'story', key: story.id, cls: 'talk', label: story.who ? t('c.talk', who(story.who)) : t('c.look'), body: () => story.who ? h('span', { class: 'face' }, face(story.who)) : h('b', {}, '…'), at: () => story.who ? walk?.overFriend() : walk?.above(null), tap: () => scene(story.id) }); }
  else {
    const host = view.startsWith('shop.') ? cozy.shops.find(item => 'shop.' + item.id === view)?.keeper : view.slice(5);
    if (host && !arriving() && !sleeping()) list.push({ id: 'story', key: (story?.id ?? '') + cozy.chatted.includes(host), cls: story ? 'talk' : 'small', label: t('c.talk', who(host)), body: () => h('b', {}, story || !cozy.chatted.includes(host) ? '…' : '·'), at: () => stage.fx.guest.visible ? stage.bubbleAnchor(stage.fx.guest) : null, tap: () => story ? scene(story.id) : meet(host) });
    list.push(...shop.star());
  }
  // Cosas sueltas que se recogen con un toque.
  for (const one of cozy.wild.filter(item => item.place === view)) list.push({ id: 'wild' + one.id, key: one.find, cls: 'wild', label: t('c.pick'), body: () => pic('find_' + one.find, 34), at: () => loose(one), tap: event => pick(one, event) });
  marks.sync(list);
}
/** Un sitio elegido no baila: se queda mientras no cambien la casa, el lugar o el bioma. */
const spots_ = new Map();
function still(id, find) { const key = stage.place + stage.worldKey + (stage.place === 'home' ? stage.houseKey : '') + (id.startsWith('box') ? [stage.fx.pet, stage.fx.guest].map(one => one.visible ? one.x.toFixed(1) + one.z.toFixed(1) : '') : ''), had = spots_.get(id); if (had?.key === key) return had.at; const at = find(); spots_.set(id, { key, at }); return at; }
/** Los paquetes se dejan en la esquina de delante, en suelo libre (donde hay barandilla, más adentro) y cada uno en su sitio. */
function boxSpot(i) { const snug = stage.house.shell?.snug; return still('box' + i + !!snug, () => stage.clearing(stage.corner * ((snug ? 1.3 : 2.7) - i * .9), snug ? -1.1 : 1.2, .3, [...[stage.fx.pet, stage.fx.guest].filter(one => one.visible).map(({ x, z }) => ({ x, z, far: 1.1 })), ...(i ? [{ ...boxSpot(0), far: .8 }] : [])], 46)); }
function loose(one) {
  if (walk?.ready) { const list = THINGS[walk.id], [x, z] = list[one.id % list.length]; return walk.screen(V().set(x, .15, z)); }
  const [x, z] = LOOSE.garden[one.id % LOOSE.garden.length], p = still('wild' + one.id, () => stage.clearing(x, z, .12)), at = project(p.x, .06, p.z); at.y += 18; return at;
}
function pick(one, event) {
  const from = event?.currentTarget?.getBoundingClientRect(), before = app.seeds(), reply = cozyDo('pick', { n: one.id }); if (!reply.ok) return; sound.play('pluckout');
  const got = app.seeds() - before; if (from) fly(from, Math.min(5, Math.max(1, Math.round(got / 8))));
  const found = reply.events?.find(item => item.t === 'found'); toast(t(found?.first ? 'c.found.new' : 'c.found', t('find.' + one.find), got), pic('find_' + one.find, 34));
}
function reap(from = null) {
  const at = from ?? document.getElementById('mark-harvest')?.getBoundingClientRect() ?? { x: innerWidth / 2, y: innerHeight / 2, width: 0, height: 0 }, seeds = state.cozy.farm.seeds;
  const reply = cozyDo('harvest'); if (!reply.ok) return null; fly(at, 10); toast(t('c.farm.got', seeds), drawing('goldSeed', 30)); film?.signal('harvest'); return reply;
}
app.reap = reap;
function unwrap(box) {
  const reply = command('openParcel', { id: box.id }); if (!reply.ok) return; sound.play('sparkle'); const { gift } = box;
  toast(gift.kind === 'piece' ? t('c.parcel.piece', who(box.who), t('thing.' + gift.id)) : t('c.parcel.seeds', who(box.who), gift.amount), gift.kind === 'piece' ? piece(gift.id, 'mini') : drawing('goldSeed', 30));
}
/** Semillas que vuelan hasta el saquito. */
function fly(from, count) {
  const to = $('purse')?.getBoundingClientRect(); if (!to || app.still()) return;
  for (let i = 0; i < count; i++) {
    const seed = h('i', { class: 'flying', 'aria-hidden': 'true' }, drawing('goldSeed', 26)); document.body.append(seed); const x = from.x + from.width / 2 + (Math.random() - .5) * 90, y = from.y + from.height / 2 + (Math.random() - .5) * 50;
    seed.animate([{ transform: `translate(${from.x + from.width / 2}px, ${from.y + from.height / 2}px) scale(.3)` }, { transform: `translate(${x}px, ${y - 40}px) scale(1.1)`, offset: .35, easing: 'ease-in' }, { transform: `translate(${to.x + 8}px, ${to.y + 6}px) scale(.6)` }], { duration: 720 + i * 60, delay: i * 45, easing: 'ease-out', fill: 'both' }).onfinish = () => { seed.remove(); if (i % 3 === 0) sound.play('coin', .12); };
  }
}

// ---------- Hojas ----------

const shop = new Shop(app), farm = new Farm(app), map = new ValleyMap(app), book = new Book(app), trunk = new Trunk(app), settings = new Settings(app), phone = new Phone(app, { map, book, farm });
const SHEETS = { phone, trunk, settings, farm, shelf: shop, piece: shop.card };
let sheetArgs = null, returnTo = null;
/** Lo que ahora vive en el móvil se puede seguir abriendo por su nombre. */
const INSIDE = { map: 'map', stamps: 'stamps', moments: 'moments', album: 'album', guide: 'guide', mail: 'mail', book: 'moments' };
function openSheet(name, args = null) {
  if (INSIDE[name]) { args = { app: INSIDE[name], ...args }; name = 'phone'; }
  if (talker.on || travelling) return; hideBubble(); if (!sheetName) returnTo = document.activeElement; sheetName = name; sheetArgs = args; SHEETS[name].enter?.(args); $('sheet').hidden = false; $('sheet').className = 'on ' + (SHEETS[name].look ?? ''); $('sheet').dataset.key = ''; stage.covered = !!SHEETS[name].look?.startsWith('page'); renderSheet(); render();
  $('sheet').querySelector('.shut')?.focus({ preventScroll: true });
}
function closeSheet() { if (!sheetName) return; SHEETS[sheetName].leave?.(); sheetName = null; $('sheet').hidden = true; $('sheet').replaceChildren(); $('sheet').dataset.key = ''; stage.covered = false; if (returnTo?.isConnected) returnTo.focus?.({ preventScroll: true }); returnTo = null; render(); }
function renderSheet(force = false) {
  if (!sheetName) return; const node = $('sheet'), one = SHEETS[sheetName], page = one.page(sheetArgs); if (!page) return closeSheet();
  if (!force && node.dataset.key === page.key) return; if (node.dataset.key && pressed && node.contains(pressed) && !force) { postponed = true; return; }
  const body = node.querySelector('.body'), at = body?.scrollTop ?? 0, same = node.dataset.page === sheetName + (page.tab ?? ''), focused = node.contains(document.activeElement) ? document.activeElement.id : ''; node.dataset.key = page.key; node.dataset.page = sheetName + (page.tab ?? '');
  node.replaceChildren(h('section', { class: 'paper ' + sheetName + (page.look ? ' ' + page.look : '') + (same ? ' settled' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': page.title }, h('header', {}, page.back ? h('button', { class: 'coin back', id: 'sheet-back', 'aria-label': t('common.back'), onclick: page.back }, icon('left')) : null, h('h2', {}, page.title), page.side ?? null, h('button', { class: 'coin shut', id: 'sheet-close', 'aria-label': t('common.close'), onclick: () => { sound.play('tap'); closeSheet(); } }, icon('close'))),
    page.tabs ?? null, h('div', { class: 'body' }, page.body().flat().filter(Boolean)), page.foot ?? null));
  if (same) node.querySelector('.body').scrollTop = at; if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

/** Pregunta antes de algo que no se puede deshacer. */
function ask(title, detail, label, action, stay = t('common.cancel')) {
  const node = $('ask'), before = document.activeElement, close = () => { node.hidden = true; node.replaceChildren(); before?.focus?.({ preventScroll: true }); render(); };
  node.replaceChildren(h('div', { class: 'note', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), detail ? h('p', {}, detail) : null, h('div', { class: 'answers' }, h('button', { class: 'quiet', id: 'ask-no', onclick: close }, stay), h('button', { class: 'primary', id: 'ask-yes', onclick: () => { close(); action(); } }, label))));
  node.hidden = false; $('ask-no').focus({ preventScroll: true });
}

let arrange = null;
function decorate(kind = null) { closeSheet(); hideBubble(); const start = () => { if (!state.home) return; marks.sync([]); $('hud').hidden = $('nav').hidden = true; arrange.open(kind); render(); }; if (view !== 'home') go('home').then(start); else start(); }
app.decorate = decorate;
/** Alguien aparece en casa mientras se cuenta algo; `null`: ya no está. Se ve al pasar la hoja, y nadie habla antes. */
app.cast = async who => { accept(engine.call('cast', { who, at: view === 'garden' ? 'garden' : 'home' }), 'cast'); await stage.leaf(); await wait(app.still() ? 60 : 500); };
/** La primera compra de la llegada. */
app.arrived = (what, kind) => { if (film) film.first = kind; film?.signal(what); };

// ---------- Volver ----------

/** Al abrir, una nota corta con lo que ha pasado. Nunca un reproche ni una lista de tareas. */
function homecoming() {
  const report = state.save.awayReport; if (!report || arriving() || film?.on) return; const lines = book.recap(report); command('dismissAwayReport', {}, { silent: true });
  const long = (report.to - report.from) > 1800; if (!long || !lines.length) return;
  const node = $('overlay'), close = () => { node.hidden = true; node.replaceChildren(); sound.play('tap'); render(); };
  node.replaceChildren(h('div', { class: 'note meanwhile', role: 'dialog', 'aria-label': t('c.meanwhile') }, h('h2', {}, t('c.meanwhile')), ...lines.map(([art_, text]) => h('p', { class: 'line' }, art_, h('span', {}, text))), h('button', { class: 'primary', id: 'meanwhile-ok', onclick: close }, t('c.meanwhile.ok')))); node.hidden = false; render(); $('meanwhile-ok').focus({ preventScroll: true });
}

// ---------- Dedos ----------

function bind() {
  const node = $('scene'), fingers = new Map(); let drag = null, pinch = 0;
  const stirred = what => { if (what) { sound.play(what === 'water' ? 'drip' : 'rustle'); app.haptic(); } };
  const tap = (target, x, y) => {
    if (bubble && !$('bubble').querySelector('button')) hideBubble();
    if (!app.pet() || travelling || talker.on) return; if (film?.tap(target)) return;
    if (walk) return void stirred(walk.stir(x, y)); if (view.startsWith('shop.')) { const kind = offers[stage.ware(x, y, new Set(Object.keys(offers)))]; if (kind) return shop.show(kind); }
    if (target === 'guest') return arriving() ? null : meet(view.startsWith('shop.') ? state.cozy.shops.find(item => 'shop.' + item.id === view).keeper : view.startsWith('home.') ? view.slice(5) : state.village.here?.who);
    if (target === 'pet') { if (asleep()) return toast(t('c.shh', app.name())); if (!talk('tap')) command('caress', {}, { silent: true }); return; }
    if (HERE.includes(view) && target?.startsWith('plot:')) { if (state.cozy.farm.ready) return reap({ x, y, width: 0, height: 0 }); return openSheet('farm'); }
    if (HERE.includes(view) && target?.startsWith('site:')) return openSheet('trunk', { tab: 'garden' });
    // Lo que tiene vida en la propia lámina: el árbol se sacude, el agua hace un aro.
    if (!target) stirred(stage.stir(x, y));
  };
  node.addEventListener('pointerdown', event => {
    node.setPointerCapture(event.pointerId); fingers.set(event.pointerId, [event.clientX, event.clientY]);
    if (fingers.size === 1) { drag = { target: walk || !app.pet() ? null : stage.pick(event.clientX, event.clientY), moved: 0, stroke: 0 }; if (drag.target?.startsWith('toy:')) stage.fx.physics.grab(drag.target.slice(4)); }
    else { if (drag?.target?.startsWith('toy:')) stage.fx.physics.release(false); drag = null; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  node.addEventListener('pointermove', event => {
    const last = fingers.get(event.pointerId); if (!last) return; fingers.set(event.pointerId, [event.clientX, event.clientY]);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0 && far > 0) (walk ?? stage)[walk ? 'zoom' : 'setZoom'](pinch / far); pinch = far; return; }
    if (!drag) return; const dx = event.clientX - last[0], dy = event.clientY - last[1], length = Math.hypot(dx, dy); drag.moved += length;
    if (drag.target === 'pet') { drag.stroke += length; stage.attend(event.clientX, event.clientY, drag.moved > 14); if (drag.stroke > 90) { drag.stroke = 0; command('caress', {}, { silent: true }); } }
    else if (drag.target?.startsWith('toy:')) stage.fx.physics.carry(stage.ray(event.clientX, event.clientY));
    else if (drag.moved > 8) { if (walk?.ready) walk.drag(dx, dy); else stage.drag(dx, dy); }
  });
  const end = event => { fingers.delete(event.pointerId); if (drag?.target?.startsWith('toy:')) stage.fx.physics.release(drag.moved < 8); if (event.type === 'pointerup' && drag && drag.moved < 8) tap(drag.target, event.clientX, event.clientY); if (!fingers.size) drag = null; };
  node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end);
  node.addEventListener('wheel', event => { event.preventDefault(); const k = Math.exp(event.deltaY * .0012); if (walk) walk.zoom(k); else stage.setZoom(k); }, { passive: false });
  // Tras levantar el dedo el navegador manda un clic, que caería en la ficha recién abierta: la cerraría o compraría sola.
  node.addEventListener('touchend', event => event.preventDefault(), { passive: false });
  node.addEventListener('contextmenu', event => event.preventDefault());
  node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tap('pet'); } });
  $('sheet').addEventListener('click', event => { if (event.target === $('sheet') && pressed === event.target) closeSheet(); });
  $('bubble').addEventListener('click', event => { if (!event.target.closest('button')) hideBubble(); });
  addEventListener('pointerdown', event => { pressed = event.target; sound.unlock(); }, { capture: true });
  addEventListener('pointerup', () => { sound.unlock(); released(); }, { capture: true }); addEventListener('pointercancel', released, { capture: true });
  addEventListener('keydown', event => { if (event.key !== 'Escape') return; if (!$('ask').hidden) $('ask-no').click(); else if (arrange?.on) arrange.leave(); else if (sheetName) closeSheet(); });
}

// ---------- Partida ----------

function stopped(title, detail, label, action) {
  if (stage) { stage.paused = true; stage.renderer.setAnimationLoop(null); }
  const loader = $('loader'); loader.classList.remove('out'); loader.replaceChildren(h('p', {}, 'NIDO'), h('strong', {}, title), detail ? h('small', {}, detail) : '', h('button', { class: 'primary', onclick: action }, label));
}
/** Solo una pestaña puede llevar la partida: dos a la vez se pisarían el guardado. */
function claim(steal = false) {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise(resolve => {
    navigator.locks.request('nido-cozy' + (DEBUG ? '-debug' : ''), steal ? { steal: true } : { ifAvailable: true }, lock => { resolve(!!lock); return lock ? new Promise(() => {}) : null; }).catch(error => {
      if (error.name !== 'AbortError') return resolve(true); halted = true; stopped(t('app.elsewhere'), '', t('app.useHere'), () => { location.hash = 'aqui'; location.reload(); });
    });
  });
}
function startOver() { vault.shelve(); engine.fresh = true; const reply = send('startOver'); if (reply.ok) vault.settled().then(() => location.reload()); }
function importBackup() {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => { if (!input.files[0]) return; vault.shelve(); const reply = engine.call('import', { text: await input.files[0].text() }); if (!reply.ok) return toast(t('settings.import.failed')); engine.call('persist'); await wait(200); await vault.settled(); location.reload(); });
  input.click();
}
/** Partidas anteriores que se guardan en el aparato. */
async function earlier() {
  const list = await vault.history().catch(() => []), node = $('ask'), close = () => { node.hidden = true; node.replaceChildren(); }, date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  node.replaceChildren(h('div', { class: 'note', role: 'alertdialog', 'aria-label': t('recovery.earlier') }, h('h2', {}, t('recovery.earlier')), list.length ? h('div', { class: 'answers tall' }, list.map(item => h('button', { class: 'quiet', onclick: async () => { halted = true; try { await vault.adopt(item); } finally { location.reload(); } } }, `${item.pet === true ? '' : item.pet + ' · '}${date.format(item.at)}`))) : h('p', {}, t('recovery.none')), h('div', { class: 'answers' }, h('button', { class: 'primary', id: 'ask-no', onclick: close }, t('common.close'))))); node.hidden = false;
}

async function text(url) { const response = await fetch(url); if (!response.ok) throw new Error('falta ' + url); return response.text(); }
let film = null;

async function main() {
  const bar = $('loader').querySelector('i'), core = '../Packages/GameCore/Sources/GameCore/Resources/', narrative = '../DialogueSystem/Sources/NidoDialogue/Resources/', build = JSON.parse(await text('engine/build.json'));
  const [loaded, balance, catalog, forms, home, cozy, story, rooms, dialogue, worldsText, es, cuentos, catalogArt, biomes] = await Promise.all([
    loadEngine('engine/nido.wasm.gz?v=' + build.engine, p => { bar.style.width = p * 80 + '%'; }, build.bytes), text(core + 'balance.json'), text(core + 'catalog.json'), text(core + 'forms.json'), text(core + 'home.json'), text(core + 'cozy.json'), text(core + 'story.json'), text(core + 'rooms.json'),
    text(narrative + 'catalog.es.json'), text(narrative + 'worlds.es.json'), text('i18n/es.json'), text('i18n/cuentos.es.json'), loadArt('data/art.json'), text('data/biomes.json')]);
  engine = loaded; art = catalogArt; usePictures(art.pictures()); ambience = JSON.parse(biomes); texts = JSON.parse(es); tales = JSON.parse(cuentos); setTexts(texts); document.documentElement.dataset.art = 'cozy';
  engine.onCrash = () => stopped(t('app.crashed'), t('app.crashed.detail'), t('app.retry'), () => location.reload());
  for (const one of JSON.parse(balance).village.neighbours) { FORM[one.id] = one.form; NAMES[one.id] = one.name; }
  const mine = new URLSearchParams(location.hash.slice(1)).has('aqui') ? await claim(true) : await claim(); if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (!mine) return stopped(t('app.elsewhere'), '', t('app.useHere'), () => { location.hash = 'aqui'; location.reload(); });
  const worlds = JSON.parse(worldsText), foodNames = Object.fromEntries(Object.entries(texts).filter(([key]) => /^food\.[a-z]+_/.test(key)).map(([key, value]) => [key.slice(5), value]));
  // Se prueban las copias de mejor a peor: solo se da por ilegible si no se puede leer ninguna.
  const copies = await vault.candidates(); let reply, boot;
  for (const copy of copies.length ? copies : [{ slots: {} }]) {
    engine.fresh = !!copy.fresh; reply = engine.call('boot', boot = { balance, catalog, forms, home, cozy, story, rooms, dialogue, worlds: worldsText, saves: copy.slots, debug: DEBUG, clockOffset: DEBUG ? Number(pref.get('offset')) || 0 : 0, foodNames, actions: ['caress'], renderedBiomes: worlds.biomes.map(item => item.id).filter(id => art.hasBiome(id)) });
    if (!reply.ok || reply.state.session !== 'corrupted') break;
  }
  if (!reply.ok) throw new Error(reply.error.code + ' ' + (reply.error.args || []).join('; '));
  if (reply.state.session === 'corrupted') return stopped(t('recovery.title'), t('recovery.body'), t('recovery.earlier'), earlier);
  const rules = JSON.parse(home); app.rules = rules; app.rules_ = JSON.parse(cozy).economy; app.item = Object.fromEntries(rules.items.map(item => [item.id, item]));
  stage = new Stage($('stage'), engine, art, reply.extra.clips); stage.house.setRules(rules); stage.onMissing = needModel; stage.onCue = (name, force) => sound.play(name, force === undefined ? null : sound.settings.effectsVolume * Math.min(1, .25 + force * .75));
  arrange = new Arrange({ stage, sound, root: $('decor'), haptic: app.haptic, state: app.state, command, ask, toast, tale: () => '', check: plan => engine.call('homeCheck', { plan }).extra, spot: (plan, kind, x, z, level, turn) => engine.call('homeSpot', { plan, kind, x, z, ...(level == null ? {} : { level }), ...(turn == null ? {} : { turn }) }).extra, lean: (plan, id, own) => engine.call('homeLean', { plan, id, own }).extra, covers: tab => rules[tab === 'floor' ? 'floors' : 'papers'],
    works: () => state.cozy.places.includes('shop.workshop'), closed: () => { film?.signal('arranged'); render(); } });
  stage.onWork = dt => arrange.tick(dt);
  stage.hold = () => talker.on || !!sheetName || !!shop.open_ || !$('overlay').hidden || !$('ask').hidden; stage.onTurn = reply => accept(reply, 'turn');
  bind(); film = new Film(app, { form: FORM.moka, forms: JSON.parse(forms).forms, begin });
  accept(reply, 'boot');
  film.bring = async old => { const back = engine.call('boot', { ...boot, saves: old.slots }); if (!back.ok || !back.state.save.pet || !back.state.cozy) { engine.call('boot', boot); throw new Error('no se pudo traer: ' + (back.error?.code ?? back.state?.session)); } accept(back, 'boot'); engine.call('persist'); await inside(); };
  // Casa nueva o criatura de la versión anterior: lo decide quien juega.
  if (!app.pet()) { film.start(await vault.older().catch(() => null)); $('loader').classList.add('out'); }
  else { await inside(); if (!arriving()) { send('resume', {}, { silent: true }); await found(); } $('loader').classList.add('out'); if (arriving()) film.resume(state.cozy.intro); else homecoming(); }
  document.body.dataset.ready = '1'; calm(); loop(performance.now());
  document.addEventListener('visibilitychange', () => { if (halted || engine.crashed) return; stage.paused = document.hidden; sound.pause(document.hidden); if (document.hidden) engine.call('persist'); else if (app.pet() && !film.on && !arriving()) { hideBubble(); stage.veiled = true; send('resume', {}, { silent: true }); stage.settle(); stage.veiled = false; homecoming(); } });
  addEventListener('pagehide', () => { if (!halted && !engine.crashed) engine.call('persist'); });
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && !DEBUG && window.top === window) await navigator.serviceWorker.register('sw.js').catch(error => console.warn(error));
}
/** Carga la casa y a quien vive en ella. */
async function inside() { view = 'home'; stage.kept = { place: 'home', until: Infinity }; const ready = await stage.setHome(biome, true); if (ready) accept(ready, 'world'); stage.enter('home'); await needModel(app.pet().formID); stage.loadKit(); render(); }
/** Se abre por donde esté la criatura: en casa, en el huerto o en el campo. */
async function found() { stage.veiled = true; hosts(); await stage.leaf(); stage.settle(); if (!gone() && !asleep()) { const f = engine.frame(0); view = stage.placeOf(f[4]); stage.kept = { place: view, until: Infinity }; stage.enter(view); } stage.veiled = false; render(); }
/** La película ha terminado: empieza la partida de verdad. */
async function begin(args) { const reply = send('arrive', args); if (reply.ok) await inside(); return reply; }

let nextTick = 0, nextSave = 0;
function loop(now) {
  if (halted || engine.crashed) return; requestAnimationFrame(loop);
  const top_ = ($('hud').hidden ? 0 : $('hud').getBoundingClientRect().bottom) + 8, nav = $('nav').querySelector('.bar')?.getBoundingClientRect(), low = nav?.height ? nav.top - 10 : tall() - 20;
  placeBubble(top_, low); marks.place(!stage.page.busy && !sheetName && !talker.on && !arrange.on && !travelling && $('overlay').hidden, top_, low, [walk ? walk.friendBox() : stage.guestBox(), walk ? null : stage.petBox()].filter(Boolean));
  if (now > nextTick && app.pet() && !travelling) { nextTick = now + 3000; send('tick', {}, { silent: true }); if (!$('stats').hidden) $('stats').textContent = `${stage.stats.fps} FPS\n${stage.stats.calls} llamadas`; }
  if (now > nextSave && app.pet()) { nextSave = now + 20000; engine.call('persist'); }
  if (now > quietUntil) { calm(); if (app.pet() && HERE.includes(view) && !gone() && !asleep() && !arriving() && !sheetName && !talker.on && !arrange.on && !bubble && !busy) talk('spontaneous'); }
}

if (DEBUG) window.nido = { app, get stage() { return stage; }, get state() { return state; }, get view() { return view; }, get walk() { return walk; }, get arrange() { return arrange; }, get film() { return film; }, get talker() { return talker; }, get marks() { return marks; }, get engine() { return engine; }, vault, go, open: openSheet, close: closeSheet, command, cozy: cozyDo, send, scene, gone, travel(seconds) { const reply = send('timeTravel', { seconds }); pref.set('offset', state.clockOffset); return reply; } };

main().catch(error => {
  console.error(error); const loader = $('loader'); loader.classList.remove('out'); loader.querySelector('small')?.replaceChildren('No se pudo cargar NIDO. ' + error.message); loader.append(h('button', { class: 'primary', onclick: () => location.reload() }, 'Reintentar'));
});
