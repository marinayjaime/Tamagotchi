// Prólogo ilustrado: portada, relato, elección de hogar, linaje, nombres y repaso.
// El texto narrativo es el del paquete de diálogos (worlds.es.json); aquí solo se compone y se dibuja.
import { portraits } from './stage.js';
import { t, h, icon, clock, minutesOf } from './ui.js';

const PICTURES = new URL('../illustrations/', import.meta.url).href;
const picture = name => PICTURES + name + '.webp';

// Partículas de cada lugar: [color, tamaño, caída, vaivén, forma, cuántas]
const AIR = {
  mistwood: ['#ffe08a', 3, -9, 14, 'light', 24], dewmeadow: ['#ffd9dc', 6, 16, 26, 'petal', 16], pearlcove: ['#ffffff', 4, -14, 10, 'bubble', 16],
  starlitgrove: ['#ffe07a', 4, -6, 22, 'light', 32], cloudisles: ['#ffe9ea', 7, 13, 40, 'petal', 20], amberwood: ['#f0a043', 8, 34, 34, 'petal', 22],
  snowlantern: ['#ffffff', 4, 30, 16, 'bubble', 44], crystaloasis: ['#fff0c4', 3, -10, 18, 'light', 20], tale: ['#ffe08a', 3, -8, 14, 'light', 26],
};

export class Prologue {
  constructor(host, context) {
    this.host = host;
    this.context = context;
    this.root = h('div', { class: 'story' });
    this.scene = h('div', { class: 'scene' });
    this.page = h('div', { class: 'page' });
    this.canvas = h('canvas', { 'aria-hidden': 'true' });
    this.view = null;
    this.opened = false;      // la portada se enseña una vez por visita
    this.pictures = {};
  }

  open() {
    if (this.root.isConnected) return;
    this.host.dataset.key = 'prologue';
    this.host.replaceChildren(this.root);
    this.view = null;
    this.animate();
  }

  close() { cancelAnimationFrame(this.frame); this.root.remove(); this.view = null; this.opened = false; }

  /** Cambia la ilustración con un fundido. */
  paint(name, air = name) {
    this.air = AIR[air] || AIR.tale;
    if (this.painted !== name || !this.scene.querySelector(':scope > img:not(.gone)')) {
      this.painted = name;
      const old = [...this.scene.querySelectorAll(':scope > img')];
      const image = h('img', { src: picture(name), alt: '', class: old.length ? 'gone' : '' });
      this.scene.prepend(image);
      image.decode().catch(() => {}).then(() => {
        image.classList.remove('gone');
        old.forEach(item => { item.style.zIndex = 0; item.classList.add('gone'); setTimeout(() => item.remove(), 950); });
      });
    }
  }

  /** Compone una vista. Si la clave no cambia, se conserva lo que haya en pantalla (texto a medio escribir, desplazamiento…). */
  compose(key, { name, air, extra = [], body, back, next, nextLabel, accent }) {
    this.open();
    if (this.view === key) return;
    this.view = key;
    this.root.style.setProperty('--accent', accent || '');
    if (!accent) this.root.style.removeProperty('--accent');
    if (name) this.paint(name, air); else { this.painted = null; this.scene.querySelectorAll(':scope > img').forEach(item => item.remove()); this.air = AIR[air]; }
    this.scene.querySelectorAll(':scope > :not(img)').forEach(item => item.remove());
    this.scene.append(...extra, this.canvas);
    this.page.replaceChildren(h('div', { class: 'scroll turn' }, body), h('footer', {},
      back ? h('button', { class: 'quiet', id: 'intro-back', onclick: back }, t('intro.back')) : h('span'),
      h('button', { class: 'primary', id: 'intro-next', onclick: next }, nextLabel || t('intro.next'))));
    this.root.replaceChildren(this.scene, this.page);
  }

  tale(text, index, biome, next) {
    this.compose('creation' + index, { name: 'prologue2', air: 'tale', next, body: [h('p', { class: 'tale' }, text)], accent: this.context.ambience.biomes[biome]?.accent });
  }

  cover(language) {
    const key = 'cover' + language;
    if (this.view === key) return;
    this.open();
    this.view = key;
    this.painted = null;
    this.air = AIR.tale;
    this.scene.replaceChildren(h('img', { src: picture('cover'), alt: '', style: 'object-position:50% 38%' }), this.canvas, h('div', { class: 'cover' }, h('h1', {}, 'NIDO'),
      h('button', { class: 'primary', id: 'cover-start', onclick: () => { this.opened = true; this.render(this.state, this.language); } }, t('intro.start')),
      h('button', { class: 'quiet', id: 'cover-import', onclick: this.context.importBackup }, t('intro.import'))));
    this.scene.style.marginBottom = '0';
    this.root.replaceChildren(this.scene);
    for (const name of ['prologue1', 'prologue2', 'prologue3']) new Image().src = picture(name);
    this.loadCast();
  }

  render(state, language) {
    this.state = state;
    this.language = language;
    const { worlds, ambience, draft, step } = this.context, back = () => step('back');
    if (!this.opened && state.step === 'prologue' && state.page === 0) return this.cover(language);
    this.opened = true;
    this.scene.style.marginBottom = '';
    const place = draft.biome || state.biomeID, accent = ambience.biomes[place]?.accent;
    if (state.step === 'prologue') {
      const page = worlds.intro[state.page];
      this.compose('tale' + state.page + language, { name: 'prologue' + (state.page + 1), air: 'tale', next: () => step('next'),
        back: state.page > 0 ? back : () => { this.opened = false; this.render(this.state, this.language); },
        body: [h('p', { class: 'voice' }, page.speaker), h('h1', {}, page.title), h('p', { class: 'tale' }, page.text)] });
    } else if (state.step === 'chooseBiome') this.biomes(state, language, back);
    else if (state.step === 'chooseLineage') this.lineages(state, language, back, place, accent);
    else if (state.step === 'names') this.names(state, language, back, place, accent);
    else if (state.step === 'review') this.review(state, language, back, place, accent);
  }

  // ---------- Hogar ----------

  biomes(state, language, back) {
    const { worlds, draft, step } = this.context, list = worlds.biomes;
    draft.biome ??= state.biomeID ?? list[0].id;
    const index = () => list.findIndex(item => item.id === draft.biome);
    const go = to => slides.scrollTo({ left: slides.clientWidth * to, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const slides = h('div', { class: 'slides', tabindex: '0', 'aria-label': t('intro.biome') }, list.map((item, i) => h('div', {}, h('img', { src: picture(item.id), alt: item.name, loading: Math.abs(i - index()) < 2 ? 'eager' : 'lazy' }))));
    const left = h('button', { class: 'arrow left', id: 'biome-previous', 'aria-label': t('intro.previous'), onclick: () => go(index() - 1) }, icon('left'));
    const right = h('button', { class: 'arrow right', id: 'biome-next', 'aria-label': t('intro.following'), onclick: () => go(index() + 1) }, icon('right'));
    const text = h('div', { 'aria-live': 'polite' }), dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, list.map(() => h('i')));
    const show = () => {
      const i = index(), item = list[i], look = this.context.ambience.biomes[item.id];
      this.root.style.setProperty('--accent', look.accent);
      this.air = AIR[item.id];
      this.particles = null;
      [...dots.children].forEach((dot, k) => dot.classList.toggle('on', k === i));
      left.disabled = i === 0; right.disabled = i === list.length - 1;
      const scroll = text.closest('.scroll');
      if (scroll) scroll.scrollTop = 0;
      text.replaceChildren(h('h1', {}, item.name), h('p', { class: 'tagline' }, item.tagline), h('p', {}, item.description),
        h('p', {}, h('strong', {}, t('intro.climate') + ': '), item.climate), h('p', {}, h('strong', {}, t('intro.features') + ': '), item.features.join(', ').toLowerCase() + '.'),
        !this.context.art.hasBiome(item.id) && h('p', { class: 'note' }, t('intro.biome.pending')) || '');
      for (const near of [list[i + 1], list[i - 1]]) if (near) new Image().src = picture(near.id);
    };
    this.compose('biomes' + language, { air: draft.biome, extra: [slides, left, right], back, nextLabel: t('intro.biome.choose'), next: () => step('selectBiome', { id: draft.biome }), body: [dots, text] });
    if (dots.isConnected) {
      show();
      slides.scrollLeft = slides.clientWidth * index();
      slides.addEventListener('scroll', () => {
        const i = Math.max(0, Math.min(list.length - 1, Math.round(slides.scrollLeft / slides.clientWidth)));
        if (list[i].id !== draft.biome) { draft.biome = list[i].id; show(); this.context.preview(draft.biome); }
      }, { passive: true });
      new ResizeObserver((_, observer) => { if (!slides.isConnected) observer.disconnect(); else if (this.width !== slides.clientWidth) { this.width = slides.clientWidth; slides.scrollLeft = slides.clientWidth * index(); } }).observe(slides);
    }
  }

  // ---------- Linaje: las tres crías, con sus modelos reales ----------

  loadCast() {
    this.cast ??= portraits(this.context.art, Object.values(this.context.neonatal)).then(images => { this.pictures = images; this.placeCast(); }).catch(error => { console.error(error); this.cast = null; });
  }
  placeCast() { this.scene.querySelectorAll('img[data-form]').forEach(image => { const src = this.pictures[image.dataset.form]; if (src) { image.src = src; image.hidden = false; } }); }

  lineages(state, language, back, place, accent) {
    const { worlds, draft, step, neonatal } = this.context;
    draft.lineage ??= state.lineageID ?? worlds.lineages[0].id;
    const text = h('div', { 'aria-live': 'polite' });
    const buttons = worlds.lineages.map(item => h('button', { id: 'lineage-' + item.id, onclick: () => { draft.lineage = item.id; show(); } },
      h('img', { 'data-form': neonatal[item.id], alt: '', hidden: true }), h('span', {}, item.name)));
    const show = () => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(worlds.lineages[i].id === draft.lineage)));
      const item = worlds.lineages.find(entry => entry.id === draft.lineage);
      text.replaceChildren(h('h1', {}, t('intro.lineage')), h('p', { class: 'tale' }, h('strong', {}, item.name + '. '), item.description));
    };
    show();
    this.compose('lineages' + language, { name: place, extra: [h('div', { class: 'cast' }, buttons)], accent, back, next: () => step('selectLineage', { id: draft.lineage }), body: [text] });
    this.loadCast();
    this.placeCast();
  }

  names(state, language, back, place, accent) {
    const { draft, step, toast } = this.context;
    const sign = h('div', { class: 'sign', hidden: !state.petName }, state.petName);
    const fit = () => sign.classList.toggle('long', sign.textContent.length > 11);
    fit();
    const petName = h('input', { type: 'text', id: 'pet-name', maxlength: '24', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next', oninput: () => { sign.textContent = petName.value; fit(); sign.hidden = !petName.value.trim(); } });
    petName.value = state.petName;
    const caretaker = h('input', { type: 'text', id: 'caretaker-name', maxlength: '40', autocomplete: 'off', autocapitalize: 'words' });
    caretaker.value = state.caretakerName;
    this.compose('names' + language, { name: place, extra: [sign], accent, back, next: () => {
      const reply = step('names', { pet: petName.value.normalize('NFC').trim(), caretaker: caretaker.value.normalize('NFC').trim() });
      if (!reply.ok) { toast(t('error.invalidName')); petName.focus(); }
    }, body: [h('h1', {}, t('intro.names')),
      h('label', { class: 'field' }, h('span', {}, t('onboarding.name.placeholder')), petName),
      h('label', { class: 'field' }, h('span', {}, t('intro.pronouns')), h('select', { id: 'pronouns', onchange: event => { draft.pronouns = event.target.value; } },
        [['', 'none'], ['she', 'she'], ['he', 'he'], ['they', 'they']].map(([id, name]) => h('option', { value: id, selected: draft.pronouns === id }, t('intro.pronouns.' + name))))),
      h('label', { class: 'field' }, h('span', {}, t('intro.caretaker')), caretaker)] });
  }

  review(state, language, back, place, accent) {
    const { worlds, draft, createEgg } = this.context;
    const row = (label, value) => h('div', { class: 'row' }, h('span', {}, label), h('span', { class: 'value' }, value));
    const modes = ['serene', 'standard', 'challenge'].map(id => h('button', { class: 'choice', id: 'mode-' + id, onclick: () => { draft.careMode = id; mark(); } }, h('b', {}, t('mode.' + id)), h('span', {}, t('mode.' + id + '.detail'))));
    const mark = () => modes.forEach(button => button.setAttribute('aria-pressed', String(button.id === 'mode-' + draft.careMode)));
    mark();
    const time = (key, label) => h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'time', id: 'time-' + key, value: clock(draft[key]), onchange: event => { if (event.target.value) draft[key] = minutesOf(event.target.value); } }));
    this.compose('review' + language, { name: place, extra: [h('div', { class: 'sign' + (state.petName.length > 11 ? ' long' : '') }, state.petName)], accent, back, nextLabel: t('onboarding.start'), next: createEgg, body: [
      h('h1', {}, t('intro.review')), row(t('intro.home'), worlds.biomes.find(item => item.id === state.biomeID)?.name), row(t('onboarding.lineage'), worlds.lineages.find(item => item.id === state.lineageID)?.name),
      h('h3', {}, t('onboarding.mode')), ...modes, h('div', { class: 'pair', style: 'margin-top:16px' }, time('bedtime', t('intro.bedtime')), time('wake', t('intro.wake')))] });
  }

  // ---------- Aire: luces, pétalos, burbujas o nieve ----------

  animate() {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let last = performance.now();
    const loop = now => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      const width = this.canvas.clientWidth, height = this.canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
      if (!width || !height || still.matches || !this.air) return;
      if (this.canvas.width !== Math.round(width * ratio) || this.canvas.height !== Math.round(height * ratio)) { this.canvas.width = Math.round(width * ratio); this.canvas.height = Math.round(height * ratio); this.particles = null; }
      const [color, size, fall, sway, shape, count] = this.air;
      if (this.particles?.air !== this.air) { this.particles = Array.from({ length: count }, () => ({ x: Math.random() * width, y: Math.random() * height, p: Math.random() * 6.28, s: .5 + Math.random() * .8 })); this.particles.air = this.air; }
      const c = this.canvas.getContext('2d');
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, height);
      c.fillStyle = color;
      for (const item of this.particles) {
        item.p += dt * (.6 + item.s * .5);
        item.y += fall * item.s * dt;
        if (item.y > height + 12) { item.y = -10; item.x = Math.random() * width; }
        if (item.y < -12) { item.y = height + 10; item.x = Math.random() * width; }
        const x = item.x + Math.sin(item.p) * sway, r = size * item.s;
        if (shape === 'light') {
          const a = .45 + .45 * Math.sin(item.p * 2.3);
          c.globalAlpha = a * .22; c.beginPath(); c.arc(x, item.y, r * 3.6, 0, 6.3); c.fill();
          c.globalAlpha = a; c.beginPath(); c.arc(x, item.y, r, 0, 6.3); c.fill();
        } else if (shape === 'petal') {
          c.globalAlpha = .9; c.beginPath(); c.ellipse(x, item.y, r, r * (.35 + .3 * Math.abs(Math.sin(item.p * 1.4))), item.p, 0, 6.3); c.fill();
        } else { c.globalAlpha = .75; c.beginPath(); c.arc(x, item.y, r * .7, 0, 6.3); c.fill(); }
      }
      c.globalAlpha = 1;
    };
    this.frame = requestAnimationFrame(loop);
  }
}
