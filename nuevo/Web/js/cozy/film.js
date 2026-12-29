// La llegada. Primero, una película corta con las láminas: lluvia, un farol, un nombre en una etiqueta y tres luces encendidas.
// Después, lo mismo de siempre: la casa vacía, quien llama a la puerta, el huerto, la tienda y la primera cosa. Nada de instrucciones: alguien lo cuenta.
import { t, h, drawing } from '../ui.js';
import { Actor } from './actor.js';

const wait = ms => new Promise(done => setTimeout(done, ms)), ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const HOMES = ['mistwood', 'dewmeadow', 'pearlcove'], LINEAGES = { brumal: 'brumin', nacar: 'nacarin', lucero: 'lucin' };
/** En cada lámina de jardín: la casa entera, la puerta y las ventanas que se encienden (en partes de la lámina). */
const HOUSE = { mistwood: { door: [0.668, 0.199], lights: [[0.363, 0.166, 0.049], [0.668, 0.207, 0.033], [0.500, 0.336, 0.055]] }, dewmeadow: { door: [0.395, 0.191], lights: [[0.395, 0.180, 0.044], [0.308, 0.426, 0.027], [0.648, 0.247, 0.027], [0.500, 0.316, 0.066]] }, pearlcove: { door: [0.539, 0.160], lights: [[0.534, 0.160, 0.038], [0.329, 0.292, 0.022], [0.253, 0.356, 0.022], [0.465, 0.113, 0.027], [0.529, 0.375, 0.066]] } };
/** El bosque: qué trozo de la lámina se ve y a qué altura está el suelo. */
const PATH = { url: 'scene_out_forest', from: 420, to: 1330, top: 330, tall: 1130, ground: .612, lamp: [628 * 1.993, 455 * 1.993] };

/** Tres estampas del bosque. En cada una la criatura está ya en su sitio: `k`, a qué altura del claro; `x`, dónde cae en la pantalla; `zoom`, lo cerca que se mira. */
const SHOTS = [{ k: .2, x: .42, zoom: 1.02, side: .7 }, { k: .52, x: .5, zoom: 1.42, side: .15 }, { k: .84, x: .4, zoom: 1.14, side: .8 }];

export class Film {
  /** `begin(args)`: crea la partida de verdad con la casa y el nombre elegidos. */
  constructor(app, { form, forms, begin }) { Object.assign(this, { app, moka: form, forms, begin }); this.on = false; this.waits = new Map(); this.root = document.getElementById('film'); this.words = () => app.texts().intro; }
  signal(name) { const done = this.waits.get(name); this.waits.delete(name); done?.(); }
  until(name) { return new Promise(done => this.waits.set(name, done)); }
  /** Durante la llegada, qué se deja tocar en la barra de abajo. */
  lets(step) { return step === 'place'; }
  tap(target) {
    if (!this.waits.has('harvest')) return false; if (target?.startsWith('plot:')) this.app.reap(); return true;
  }

  // ---------- La película ----------
  plate(name) { return this.app.art.image ? this.app.art.image(name) : new Promise((done, fail) => { const image = new Image(); image.onload = () => done(image); image.onerror = fail; image.src = `../Art/paper/${name}.webp`; }); }
  async start(old) {
    this.on = true; document.body.classList.add('filming'); const { root } = this; root.hidden = false; this.canvas = h('canvas', { 'aria-hidden': 'true' }); this.cast = h('div', { class: 'cast', 'aria-hidden': 'true' }); this.box = h('div', { class: 'lines' }); this.veil = h('div', { class: 'veil' }); root.replaceChildren(this.canvas, this.cast, this.veil, this.box);
    this.lineage = Object.keys(LINEAGES)[Math.floor(Math.random() * 3)]; const [forest] = await Promise.all([this.plate(PATH.url), this.resting(old)]); this.images = { forest };
    const actor = h('canvas', {}); this.lantern = h('img', { class: 'lantern', src: '../Art/paper/farol.webp', alt: '' }); this.cast.append(actor, this.lantern); this.actor = new Actor(this.app.stage, actor); this.actor.raise(LINEAGES[this.lineage]).catch(error => console.error(error));
    this.scene = 'road'; this.shot = 0; this.at = 0; this.rain = 1; this.clock = 0; this.last = performance.now(); this.running = true; requestAnimationFrame(now => this.frame(now)); for (const name of HOMES) this.plate('garden_' + name).then(image => { this.images[name] = image; });
    this.story().catch(error => { console.error(error); });
  }
  /** Si hay una criatura de antes, puede venirse. La otra partida no se toca. */
  async resting(old) {
    if (!old) return; const { app } = this; let name = ''; for (const text of Object.values(old.slots)) { const found = /"petName"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(text); if (found) { try { name = JSON.parse(found[1]); } catch { name = ''; } break; } }
    this.old = { ...old, name };
    void app;
  }
  say(lines, last = null) {
    return new Promise(done => {
      let i = 0; const show = () => {
        if (i >= lines.length) { this.box.replaceChildren(); this.step = null; return done(); }
        const end = i === lines.length - 1 && last; this.box.replaceChildren(h('p', { class: 'tale', role: 'status' }, lines[i]), end || h('i', { class: 'more on', 'aria-hidden': 'true' })); i += 1; this.app.sound.play('page', .16);
      };
      this.step = () => show(); this.root.onclick = event => { if (!event.target.closest('button, input') && this.step) this.step(); }; show();
    });
  }
  async story() {
    const words = this.words(), { app, box } = this; await wait(app.still() ? 0 : 900);
    if (this.old && await this.offer()) return;
    await this.say(words.lluvia); await this.cut(1); await this.say(words.etiqueta); await this.naming(); await this.cut(2); await this.say(words.luces); await this.fade(() => { this.scene = 'hill'; this.actor.play('Idle'); });
    this.biome = await this.choosing(); await this.fade(() => { this.scene = 'dawn'; this.at = 0; this.rain = 0; });
    await this.say(words.amanece[this.biome]); this.scene = 'door'; this.at = 0; await this.say(words.puerta); box.replaceChildren(); await this.fade(async () => {
      const reply = await this.begin({ lineage: this.lineage, biome: this.biome, name: this.name }); if (!reply.ok) throw new Error('no se pudo empezar'); this.close();
    });
    this.play('home');
  }
  /** Traer a la criatura de la versión anterior o empezar con otra. */
  offer() {
    return new Promise(done => {
      const { app, box } = this, name = this.old.name || t('c.old.someone');
      box.replaceChildren(h('div', { class: 'tagged' }, h('p', { class: 'tale' }, t('c.old', name)), h('div', { class: 'answers' }, h('button', { class: 'primary', id: 'old-bring', onclick: async () => { app.sound.play('sparkle'); let failed = null; await this.fade(async () => { try { await this.bring(this.old); this.close(); } catch (error) { failed = error; } }); if (!failed) return done(true); console.error(failed); app.toast(t('c.old.failed')); box.replaceChildren(); done(false); } }, t('c.old.bring', name)), h('button', { class: 'quiet', id: 'old-new', onclick: () => { app.sound.play('tap'); box.replaceChildren(); done(false); } }, t('c.old.new'))), h('small', {}, t('c.old.note'))));
    });
  }
  naming() {
    return new Promise(done => {
      const { app, box } = this, field = h('input', { type: 'text', id: 'pet-name', maxlength: 16, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', placeholder: '. . . . . .', 'aria-label': t('c.name') }), go = () => { const name = field.value.trim(); if (!name) { field.focus(); return app.sound.play('soft'); } this.name = name; field.blur(); app.sound.play('sparkle'); this.actor?.play('Happy'); box.replaceChildren(); setTimeout(() => { scrollTo(0, 0); done(); }, app.still() ? 0 : 900); };
      field.addEventListener('keydown', event => { if (event.key === 'Enter') go(); });
      box.replaceChildren(h('div', { class: 'label' }, h('i', { class: 'hole' }), h('small', {}, t('c.name')), field), h('button', { class: 'primary', id: 'name-ok', onclick: go }, t('c.name.ok')));
    });
  }
  /** Tres luces en la colina. Se toca una y se mira de cerca. */
  choosing() {
    return new Promise(done => {
      const { app, box } = this, words = this.words(), pick = name => {
        app.sound.play('soft'); this.near = name; const [title, text] = words.casas[name];
        box.replaceChildren(h('p', { class: 'tale ask' }, words.elegir), windows(), h('div', { class: 'tagged' }, h('b', {}, title), h('p', {}, text), h('button', { class: 'primary', id: 'home-ok', onclick: () => { app.sound.play('chirp'); box.replaceChildren(); this.near = null; done(name); } }, t('c.home.ok'))));
      }, windows = () => h('div', { class: 'windows' }, HOMES.map(name => h('button', { class: 'window' + (this.near === name ? ' on' : ''), id: 'home-' + name, 'aria-pressed': String(this.near === name), 'aria-label': words.casas[name][0], onclick: () => pick(name) }, h('i', { style: `background-image:url(../Art/paper/garden_${name}.webp)`, class: name }))));
      box.replaceChildren(h('p', { class: 'tale ask' }, words.elegir), windows());
    });
  }
  async fade(change) { this.veil.classList.add('on'); await wait(this.app.still() ? 60 : 700); await change(); await wait(80); this.veil.classList.remove('on'); }

  /** De una estampa a la siguiente, con el telón echado: nadie va de un sitio a otro a la vista. */
  cut(n) { return this.fade(() => { this.box.replaceChildren(); this.shot = n; this.at = 0; this.actor?.play('Idle'); }); }

  // ---------- Lo que se pinta detrás ----------
  frame(now) {
    if (!this.running) return; requestAnimationFrame(next => this.frame(next)); const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.clock += dt; const still = this.app.still();
    const { canvas } = this, k = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, tall = canvas.clientHeight; if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(tall * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(tall * k); }
    const g = canvas.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = 'source-over'; this[this.scene](g, w, tall, dt, still); this.drops(g, w, tall, still);
  }
  /** El bosque de noche, bajo la lluvia: una estampa con vida. Solo se acerca la mirada, muy despacio; la criatura está clavada a la lámina. */
  road(g, w, tall, dt, still) {
    const { forest } = this.images, shot = SHOTS[this.shot], { actor } = this; this.at = Math.min(1, this.at + dt / 18); if (actor && actor.time > { Idle: 5, LookAround: 4, Happy: 1.6 }[actor.clip]) actor.play(actor.clip === 'Idle' ? 'LookAround' : 'Idle');
    const zoom = shot.zoom * (1 + (still ? 0 : .07) * ease(this.at)), s = tall / PATH.tall * zoom, wide = w / s, high = tall / s, x = mix(PATH.from, PATH.to, shot.k), y = PATH.top + PATH.ground * PATH.tall, left = Math.max(0, Math.min(forest.width - wide, x - wide * shot.x)), top = Math.max(0, Math.min(forest.height - high, y - high * PATH.ground)), foot = (x - left) * s, ground = (y - top) * s; g.drawImage(forest, left, top, wide, high, 0, 0, w, tall);
    this.night(g, w, tall, .9); const flick = .94 + .06 * Math.sin(this.clock * 7) * Math.sin(this.clock * 3.1), hand = [foot + 50 * zoom, ground - (44 - Math.sin(this.clock * 1.6)) * zoom], post = [(PATH.lamp[0] - left) * s, (PATH.lamp[1] - top) * s];
    g.globalCompositeOperation = 'soft-light'; this.glow(g, post[0], post[1] + 30, 190, .8); g.globalCompositeOperation = 'overlay'; this.glow(g, hand[0], hand[1], 240 * flick, .95); g.globalCompositeOperation = 'lighter'; this.glow(g, hand[0], hand[1], 150 * flick, .34); this.glow(g, post[0], post[1], 60, .5);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgb(20 14 30 / .34)'; g.beginPath(); g.ellipse(foot - 4, ground + 2, 40 * zoom, 9 * zoom, 0, 0, 7); g.fill(); this.place(foot, ground, 172 * zoom, dt, 1, shot.side);
    this.lantern.style.transform = `translate(${hand[0] - 15}px, ${hand[1] - 24}px) scale(${zoom}) rotate(${Math.sin(this.clock * 1.3) * 3}deg)`;
  }
  place(x, y, size, dt, night, side) { const { canvas } = this.actor; if (canvas.style.width !== size + 'px') canvas.style.width = canvas.style.height = size + 'px'; canvas.style.transform = `translate(${x - size / 2}px, ${y - size * .865}px)`; this.actor.draw(dt, night, side); this.cast.hidden = false; }
  /** La colina: detrás de las ventanas, el mismo bosque muy lejos y muy oscuro. */
  hill(g, w, tall) {
    this.cast.hidden = true; const { forest } = this.images, s = tall / 760, wide = w / s; g.drawImage(forest, 700 + Math.sin(this.clock * .08) * 40, 0, wide, 760, 0, 0, w, tall); this.night(g, w, tall, .97);
    if (this.near) { g.globalCompositeOperation = 'lighter'; this.glow(g, w / 2, tall * .42, 260, .16); g.globalCompositeOperation = 'source-over'; }
  }
  /** Amanece sobre la casa elegida: de la noche a la luz, sin prisa. */
  dawn(g, w, tall, dt) {
    this.at = Math.min(1, this.at + dt / 9); this.view(g, w, tall, [.5, .5], 1); const k = ease(this.at); this.night(g, w, tall, .82 * (1 - k)); g.globalCompositeOperation = 'soft-light'; const sun = g.createLinearGradient(0, 0, 0, tall); sun.addColorStop(0, `rgb(255 196 130 / ${.75 * Math.sin(k * Math.PI)})`); sun.addColorStop(1, 'rgb(255 220 180 / 0)'); g.fillStyle = sun; g.fillRect(0, 0, w, tall); this.windows(g, 1 - k); g.globalCompositeOperation = 'source-over';
  }
  door(g, w, tall, dt) { this.at = Math.min(1, this.at + dt / 7); const k = ease(this.at); this.view(g, w, tall, HOUSE[this.biome].door, mix(1, 2.5, k), k); }
  /** Encuadra la lámina de la casa. `zoom` 1: la lámina llena la pantalla. */
  view(g, w, tall, [u, v], zoom, k = 0) {
    const image = this.images[this.biome]; if (!image) return; const s = Math.max(w / image.width, tall / image.height) * zoom, a = [mix(HOUSE[this.biome].door[0], u, k), mix(.5, v, k)], x = Math.min(0, Math.max(w - image.width * s, w / 2 - a[0] * image.width * s)), y = Math.min(0, Math.max(tall - image.height * s, tall / 2 - a[1] * image.height * s));
    g.drawImage(image, x, y, image.width * s, image.height * s); this.frameOf = [x, y, image.width * s, image.height * s];
  }
  windows(g, k) { const [x, y, w, tall] = this.frameOf ?? []; if (!w || k <= 0) return; g.globalCompositeOperation = 'lighter'; for (const [u, v, r] of HOUSE[this.biome].lights) this.glow(g, x + u * w, y + v * tall, r * w * 1.9, .5 * k); }
  night(g, w, tall, k) { if (k <= 0) return; g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${Math.round(mix(255, 52, k))} ${Math.round(mix(255, 66, k))} ${Math.round(mix(255, 118, k))})`; g.fillRect(0, 0, w, tall); g.globalCompositeOperation = 'source-over'; }
  glow(g, x, y, r, k) { const light = g.createRadialGradient(x, y, 0, x, y, r); light.addColorStop(0, `rgb(255 206 128 / ${k})`); light.addColorStop(.45, `rgb(250 170 90 / ${k * .42})`); light.addColorStop(1, 'rgb(240 150 80 / 0)'); g.fillStyle = light; g.fillRect(x - r, y - r, r * 2, r * 2); }
  drops(g, w, tall, still) {
    if (!this.rain || still) return; g.strokeStyle = 'rgb(214 226 240 / .34)'; g.lineWidth = 1.1; g.beginPath();
    for (let i = 0; i < 110; i++) { const a = (i * 97.13) % 1000 / 1000, b = (i * 53.77) % 1000 / 1000, far = .5 + (i % 5) * .14, y = ((b + this.clock * (.95 + far * .5)) % 1.1 - .05) * tall, x = ((a + b * .1 - y / tall * .05) * 1.12 - .04) * w; g.moveTo(x, y); g.lineTo(x - 2.4 * far, y + 17 * far); }
    g.stroke(); g.strokeStyle = 'rgb(214 226 240 / .26)'; g.beginPath();
    for (let i = 0; i < 22; i++) { const life = (this.clock * 1.6 + i * .37) % 1, n = Math.floor(this.clock * 1.6 + i * .37), x = ((n * 71.3 + i * 37.7) % 100) / 100 * w, y = (.56 + ((n * 29.1 + i * 13.3) % 42) / 100) * tall; g.moveTo(x + 2 + life * 7, y); g.ellipse(x, y, 2 + life * 7, 1 + life * 2.4, 0, 0, 7); }
    g.stroke();
  }
  close() { this.running = false; this.on = false; this.actor?.close(); this.actor = null; this.images = {}; this.root.hidden = true; this.root.replaceChildren(); document.body.classList.remove('filming'); }

  // ---------- Ya en casa ----------
  /** Se sigue por donde iba, aunque se haya cerrado a medias. */
  resume(step) { this.play(step); }
  async play(step) {
    const { app } = this, words = this.words(), talk = lines => app.talker().play(lines), tell = texts => app.talker().tell(texts), intro = id => app.cozyDo('intro', { id }, { silent: true }), order = ['home', 'welcome', 'farm', 'shop', 'place'], from = order.indexOf(step), cast = who => app.cast(who);
    if (from <= 0) { await wait(app.still() ? 200 : 1500); await tell(words.vacia); intro('welcome'); }
    if (from <= 1) { app.sound.play('knock'); await cast('moka'); await talk(words.moka); app.sound.play('coin'); await this.gift(words.saquito); intro('farm'); }
    if (from <= 2) {
      await cast(null); await app.go('garden'); await cast('moka'); await talk(words.huerto);
      if (app.cozy().intro === 'farm') { this.picking = true; app.render(); await this.until('harvest'); this.picking = false; await wait(app.still() ? 100 : 1500); }
      await talk(words.cosecha); await cast(null);
    }
    if (from <= 3) { await app.go('shop.general'); if (app.cozy().intro === 'shop') { await wait(app.still() ? 100 : 900); await talk(words.coral); app.render(); await this.until('bought'); await wait(app.still() ? 100 : 900); } }
    if (from <= 3) { await talk(words.comprada); await tell(words.colocar); }
    if (app.view !== 'home') await app.go('home');
    if (app.cozy().intro === 'place') { app.render(); app.decorate(this.first ?? null); while (app.cozy().intro !== 'done') await this.until('arranged'); }
    await wait(app.still() ? 100 : 1600); await tell(words.final); app.render();
  }
  /** El saquito, en la mano. */
  gift([text]) {
    const { app } = this, root = document.getElementById('overlay');
    return new Promise(done => { root.replaceChildren(h('div', { class: 'note pouch', role: 'dialog', 'aria-label': text }, drawing('seeds', 96), h('p', {}, text), h('b', { class: 'price' }, drawing('goldSeed', 26), String(app.rules_.start)), h('button', { class: 'primary', id: 'pouch-ok', onclick: () => { root.hidden = true; root.replaceChildren(); app.sound.play('coin'); done(); } }, t('c.pouch')))); root.hidden = false; document.getElementById('pouch-ok').focus({ preventScroll: true }); });
  }
}
