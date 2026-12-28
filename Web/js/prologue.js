// La presentación: portada, relato, elección de hogar, linaje, nombre y repaso, sobre la escena 3D que mueve `cine.js`.
// El texto narrativo es el del paquete de diálogos (worlds.es.json); aquí solo se coloca sobre la imagen.
import { Cine } from './cine.js';
import { t, h, icon, clock, minutesOf } from './ui.js';

/** Un texto que se escribe palabra a palabra. */
const spoken = (text, wait = .5) => text.split(' ').flatMap((word, i) => [h('span', { class: 'word', style: `--i:${(wait + i * .055).toFixed(2)}s` }, word), ' ']);

export class Prologue {
  constructor(host, context) {
    this.host = host; this.context = context; this.root = h('div', { class: 'story' });
    this.scene = h('div', { class: 'scene' }); this.page = h('div', { class: 'page' });
    this.view = null; this.opened = false;      // la portada se enseña una vez por visita
    this.bindFinger(); this.watcher = new ResizeObserver(() => this.measure());
  }

  open() {
    if (this.root.isConnected) return;
    this.host.dataset.key = 'prologue'; this.host.replaceChildren(this.root); this.view = null;
    const { stage, cue } = this.context, cine = this.cine = stage.cine = new Cine(stage);
    cine.onCue = cue; cine.onFrame = () => this.follow(); cine.onCast = () => { this.scene.querySelector('.cast')?.setAttribute('data-ready', ''); };
    this.watcher.observe(this.root); this.watcher.observe(this.page);
  }
  close() { this.watcher.disconnect(); this.cine?.finish(); this.cine = null; this.root.remove(); this.view = null; this.opened = false; }
  /** El hogar que se está viendo: su música, su color y su tiempo. */
  get biome() { return this.root.isConnected ? this.place || null : null; }

  /** Lo que los textos dejan libre: ahí se centra la imagen. */
  measure() {
    if (!this.cine) return; const W = this.root.clientWidth, H = this.root.clientHeight; if (!W) return;
    // Medidas del sitio donde acaban las cosas, no de donde estén a media animación.
    const doors = this.scene.querySelector('.doors');
    if (doors) {
      const cover = doors.parentNode, title = cover.querySelector('h1'), side = cover.offsetLeft > 0, lid = side ? 0 : (title.offsetTop + title.offsetHeight) / H * .8, foot = side ? 1 : doors.offsetTop / H, w = side ? cover.offsetLeft / W : 1;
      this.cine.room = { x: w / 2, y: (lid + foot) / 2, w, h: Math.max(.2, foot - lid) }; return;
    }
    const { page } = this, there = page.isConnected, film = page.classList.contains('film'), wide = there && page.offsetWidth < W * .8 && page.offsetHeight > H * .8;
    const w = wide ? Math.max(.3, page.offsetLeft / W) : 1, bottom = there && !wide ? Math.max(.3, (page.offsetTop + (film ? 60 : 12)) / H) : 1, sign = this.scene.querySelector('.sign'), top = sign ? (sign.offsetTop + sign.offsetHeight) / H : 0;
    this.cine.room = { x: w / 2, y: (top + bottom) / 2, w, h: Math.max(.2, bottom - top) };
  }

  /** Compone una vista. Si la clave no cambia, se conserva lo que haya en pantalla (texto a medio escribir, desplazamiento…). */
  compose(key, { extra = [], body, back, next, nextLabel, accent, look = '' }) {
    if (this.view === key) return;
    this.view = key; this.root.style.setProperty('--accent', accent || ''); if (!accent) this.root.style.removeProperty('--accent');
    this.scene.replaceChildren(...extra); this.page.className = 'page ' + look;
    this.page.replaceChildren(h('div', { class: 'scroll turn' }, body), h('footer', {},
      back ? h('button', { class: 'quiet', id: 'intro-back', onclick: back }, t('intro.back')) : h('span'),
      h('button', { class: 'primary', id: 'intro-next', onclick: next }, nextLabel || t('intro.next'))));
    this.root.replaceChildren(this.scene, this.page); this.measure();
  }

  /** Relato mientras se prepara el nido: la cría se vuelve luz, entra en casa y se posa en el huevo. */
  tale(text, index, biome, next) {
    this.open(); this.place = biome;
    this.compose('creation' + index, { look: 'film', next, body: [h('p', { class: 'tale' }, spoken(text, 1.2))], accent: this.context.ambience.biomes[biome]?.accent });
    this.cine.show('egg', { biome, takes: 2.6 });
  }

  cover(language) {
    const key = 'cover' + language; this.place = null; if (this.view === key) return;
    this.view = key;
    this.scene.replaceChildren(h('div', { class: 'cover' }, h('h1', { 'aria-label': 'NIDO' }, [...'NIDO'].map((letter, i) => h('span', { 'aria-hidden': 'true', style: `--i:${.5 + i * .13}s` }, letter))),
      h('div', { class: 'doors' }, h('button', { class: 'primary', id: 'cover-start', onclick: () => { this.opened = true; this.render(this.state, this.language); } }, t('intro.start')),
        h('button', { class: 'quiet', id: 'cover-import', onclick: this.context.importBackup }, t('intro.import')), h('button', { class: 'quiet', id: 'cover-earlier', onclick: this.context.earlier }, t('recovery.earlier')))));
    this.root.replaceChildren(this.scene); this.page.remove(); this.measure(); this.cine.show('cover', { takes: 3 });
  }

  render(state, language) {
    this.state = state; this.language = language; this.open();
    const { worlds, ambience, draft, step } = this.context, back = () => step('back');
    if (!this.opened && state.step === 'prologue' && state.page === 0) return this.cover(language);
    this.opened = true;
    const place = draft.biome || state.biomeID, accent = ambience.biomes[place]?.accent;
    if (state.step === 'prologue') {
      const page = worlds.intro[state.page]; this.place = null;
      this.compose('tale' + state.page + language, { look: 'film', next: () => step('next'),
        back: state.page > 0 ? back : () => { this.opened = false; this.render(this.state, this.language); },
        body: [h('p', { class: 'voice' }, page.speaker), h('h1', {}, page.title), h('p', { class: 'tale' }, spoken(page.text))] });
      this.cine.show(['valley', 'nest', 'above'][state.page], { takes: [3.2, 3.4, 3.6][state.page] });
    } else if (state.step === 'chooseBiome') this.biomes(state, language, back);
    else if (state.step === 'chooseLineage') this.lineages(state, language, back, place, accent);
    else if (state.step === 'names') this.names(state, language, back, place, accent);
    else if (state.step === 'review') this.review(state, language, back, place, accent);
  }

  // ---------- Hogar: el valle se gira con el dedo ----------

  biomes(state, language, back) {
    const { worlds, draft, step } = this.context, list = worlds.biomes;
    draft.biome ??= state.biomeID ?? list[0].id; this.place = draft.biome;
    const index = () => list.findIndex(item => item.id === draft.biome), text = h('div', { 'aria-live': 'polite' });
    const go = to => { draft.biome = list[(to + list.length) % list.length].id; this.cine.face(index()); show(); this.context.cue('soft'); };
    const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, list.map(() => h('i')));
    const show = () => {
      const i = index(), item = list[i], look = this.context.ambience.biomes[item.id]; this.place = item.id;
      this.root.style.setProperty('--accent', look.accent); [...dots.children].forEach((dot, k) => dot.classList.toggle('on', k === i));
      const scroll = text.closest('.scroll'); if (scroll) scroll.scrollTop = 0;
      text.replaceChildren(h('div', { class: 'place turn' }, h('h1', {}, item.name), h('p', { class: 'tagline' }, item.tagline), h('p', {}, item.description),
        h('ul', { class: 'chips', 'aria-label': t('intro.features') }, item.features.map(name => h('li', {}, name))), h('p', { class: 'small' }, h('strong', {}, t('intro.climate') + ': '), item.climate),
        !this.context.art.hasBiome(item.id) && h('p', { class: 'note' }, t('intro.biome.pending')) || ''));
      this.context.preview(item.id);
    };
    const wheel = h('div', { class: 'slides', tabindex: '0', role: 'group', 'aria-label': t('intro.biome'), onkeydown: event => { const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (way) { event.preventDefault(); go(index() + way); } } });
    const fresh = this.view !== 'biomes' + language;
    this.turned = i => { if (list[i].id === draft.biome) return; draft.biome = list[i].id; show(); this.context.cue('soft'); };
    this.compose('biomes' + language, { look: 'map', back, nextLabel: t('intro.biome.choose'), next: () => step('selectBiome', { id: draft.biome }), body: [dots, text],
      extra: [wheel, h('button', { class: 'arrow left', id: 'biome-previous', 'aria-label': t('intro.previous'), onclick: () => go(index() - 1) }, icon('left')), h('button', { class: 'arrow right', id: 'biome-next', 'aria-label': t('intro.following'), onclick: () => go(index() + 1) }, icon('right'))] });
    if (fresh) show();
    this.cine.show('isle', { takes: 2.8 }); this.cine.face(index());
  }

  /** Arrastrar gira el valle; tocar una cría la elige. */
  bindFinger() {
    let held = null;
    this.scene.addEventListener('pointerdown', event => { if (event.target.closest('button')) return; held = { x: event.clientX, from: event.clientX, y: event.clientY, id: event.pointerId }; });
    this.scene.addEventListener('pointermove', event => { if (!held || held.id !== event.pointerId) return; if (this.view?.startsWith('biomes')) this.cine?.drag(event.clientX - held.x); held.x = event.clientX; });
    const up = event => {
      if (!held || held.id !== event.pointerId) return; const still = Math.hypot(event.clientX - held.from, event.clientY - held.y) < 10; held = null; if (!this.cine) return;
      if (this.view?.startsWith('biomes')) this.turned?.(this.cine.release());
      else if (still && this.view?.startsWith('lineages')) { const id = this.cine.hit(event.clientX, event.clientY); if (id) this.pickLineage(id); }
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  // ---------- Linaje: las tres crías, en su jardín ----------

  castOf() { const { worlds, neonatal } = this.context; return worlds.lineages.map(item => ({ id: item.id, form: neonatal[item.id] })); }
  lineages(state, language, back, place, accent) {
    const { worlds, draft, step } = this.context; this.place = place; draft.lineage ??= state.lineageID ?? worlds.lineages[0].id;
    const text = h('div', { 'aria-live': 'polite' }), buttons = worlds.lineages.map(item => h('button', { id: 'lineage-' + item.id, onclick: () => this.pickLineage(item.id) }, item.name));
    const show = () => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(worlds.lineages[i].id === draft.lineage)));
      const item = worlds.lineages.find(entry => entry.id === draft.lineage); text.replaceChildren(h('h1', {}, t('intro.lineage')), h('p', { class: 'tale' }, h('strong', {}, item.name + '. '), item.description));
    };
    if (this.view !== 'lineages' + language) { show(); this.pickLineage = id => { draft.lineage = id; show(); this.cine.choose(id, true); this.context.cue('pop'); }; }
    this.compose('lineages' + language, { extra: [h('div', { class: 'cast' }, buttons)], accent, back, next: () => step('selectLineage', { id: draft.lineage }), body: [text] });
    this.cine.show('cast', { biome: place, forms: this.castOf(), lead: draft.lineage, takes: 2.2 });
  }
  /** Los nombres van bajo cada cría, esté donde esté. */
  follow() {
    const cast = this.view?.startsWith('lineages') && this.scene.querySelector('.cast'); if (!cast) return;
    const marks = this.cine.marks(), ready = marks.length > 0; cast.classList.toggle('placed', ready);
    if (ready) for (const { id, x, y, shown } of marks) { const button = cast.querySelector('#lineage-' + id); button.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 0)`; button.style.opacity = shown ? 1 : 0; }
  }

  names(state, language, back, place, accent) {
    const { step, toast, draft } = this.context; this.place = place;
    const name = draft.pet || state.petName, words = h('span', {}, name), sign = h('div', { class: 'sign' + (name ? '' : ' blank') }, words), fit = () => sign.classList.toggle('long', words.textContent.length > 11); fit();
    const petName = h('input', { type: 'text', id: 'pet-name', maxlength: '24', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', oninput: () => { draft.pet = words.textContent = petName.value; fit(); sign.classList.toggle('blank', !petName.value.trim()); this.cine?.react(!!petName.value.trim()); } });
    petName.value = name;
    this.compose('names' + language, { extra: [sign], accent, back, next: () => {
      const reply = step('names', { pet: petName.value.normalize('NFC').trim() }); if (!reply.ok) { toast(t('error.invalidName')); petName.focus(); }
    }, body: [h('h1', {}, t('intro.names')), h('label', { class: 'field' }, h('span', {}, t('onboarding.name.placeholder')), petName)] });
    this.cine.show('name', { biome: place, forms: this.castOf(), lead: draft.lineage ?? state.lineageID, takes: 1.8 });
  }

  review(state, language, back, place, accent) {
    const { worlds, draft, createEgg } = this.context; this.place = place;
    const row = (label, value) => h('div', { class: 'row' }, h('span', {}, label), h('span', { class: 'value' }, value));
    const modes = ['serene', 'standard', 'challenge'].map(id => h('button', { class: 'choice', id: 'mode-' + id, onclick: () => { draft.careMode = id; mark(); } }, h('b', {}, t('mode.' + id)), h('span', {}, t('mode.' + id + '.detail'))));
    const mark = () => modes.forEach(button => button.setAttribute('aria-pressed', String(button.id === 'mode-' + draft.careMode))); mark();
    const time = (key, label) => h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'time', id: 'time-' + key, value: clock(draft[key]), onchange: event => { if (event.target.value) draft[key] = minutesOf(event.target.value); } }));
    this.compose('review' + language, { accent, back, nextLabel: t('onboarding.start'), next: createEgg, body: [
      h('h1', {}, state.petName), row(t('intro.home'), worlds.biomes.find(item => item.id === state.biomeID)?.name), row(t('onboarding.lineage'), worlds.lineages.find(item => item.id === state.lineageID)?.name),
      h('details', { class: 'more' }, h('summary', {}, t('intro.more')), ...modes, h('div', { class: 'pair', style: 'margin-top:16px' }, time('bedtime', t('intro.bedtime')), time('wake', t('intro.wake'))))] });
    this.cine.show('dusk', { biome: place, forms: this.castOf(), lead: draft.lineage ?? state.lineageID, takes: 3 });
  }
}
