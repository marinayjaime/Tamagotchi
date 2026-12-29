// Las conversaciones: quién habla, qué dice y qué se le puede contestar. Los textos son los de `cuentos.es.json`.
// Se lee al ritmo del dedo: un toque acaba la frase y el siguiente pasa a la próxima.
import { t, h, pic } from '../ui.js';

const REST = { '.': 260, ',': 110, '…': 320, '?': 240, '!': 200, ':': 160 };

export class Talker {
  /** `app`: { root, face(who), name(who), pet(), sound, look(who), still() } */
  constructor(app) {
    this.app = app; this.on = false; this.queue = [];
    app.root.addEventListener('click', event => { if (!event.target.closest('button.reply')) this.next(); });
    app.root.addEventListener('keydown', event => { if (event.target.closest('button.reply')) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.next(); } });
  }
  /** Cuenta unas líneas. Se cumple cuando se ha leído la última. */
  play(lines) {
    if (this.on) return Promise.resolve(); this.on = true; this.queue = [...lines]; this.app.root.hidden = false; document.body.classList.add('talking');
    return new Promise(done => { this.done = done; this.step(); this.app.root.focus({ preventScroll: true }); });
  }
  /** Una sola voz: la que narra. */
  tell(texts) { return this.play(texts.map(text => ['', text])); }
  step() {
    const line = this.queue.shift(); if (!line) return this.close();
    if (Array.isArray(line[0])) return this.choose(line);
    const [who, text] = line, { app } = this, voice = who === 'yo' ? app.pet() : who ? app.name(who) : ''; this.text = text; this.shown = 0; this.who = who; this.app.look?.(who);
    this.words = h('span', { 'aria-hidden': 'true' }); this.more = h('i', { class: 'more', 'aria-hidden': 'true' });
    app.root.replaceChildren(h('div', { class: 'says' + (who ? '' : ' narrator') + (who === 'yo' ? ' mine' : '') }, who ? h('span', { class: 'face' }, app.face(who)) : null,
      h('div', { class: 'words' }, who ? h('b', {}, voice) : null, h('p', {}, this.words, h('span', { class: 'unseen' }, text)), this.more)));
    if (who === 'yo') app.sound.play('chirp'); else if (who) app.sound.play('soft', .35);
    clearTimeout(this.timer); if (app.still()) return this.finish(); this.write();
  }
  write() {
    this.shown += 1; const { text, shown } = this; this.words.textContent = text.slice(0, shown); this.words.nextSibling.textContent = text.slice(shown);
    if (shown >= text.length) return this.finish(); this.timer = setTimeout(() => this.write(), REST[text[shown - 1]] && text[shown] === ' ' ? REST[text[shown - 1]] : 24);
  }
  finish() { clearTimeout(this.timer); this.shown = Infinity; this.words.textContent = this.text; this.words.nextSibling.textContent = ''; this.more.classList.add('on'); if (Array.isArray(this.queue[0]?.[0])) this.choose(this.queue.shift()); }
  next() { if (!this.on || this.asking) return; if (this.shown !== Infinity) return this.finish(); this.app.sound.play('tap', .3); this.step(); }
  choose(options) {
    this.asking = true; this.more?.classList.remove('on');
    const pick = lines => { this.asking = false; this.app.sound.play('pop'); this.queue.unshift(...lines); this.step(); };
    this.app.root.append(h('div', { class: 'replies' }, options.map(([label, lines], i) => h('button', { class: 'reply', id: 'reply-' + i, onclick: () => pick(lines) }, label))));
    this.app.root.querySelector('.reply').focus({ preventScroll: true });
  }
  close() { this.on = false; clearTimeout(this.timer); this.app.root.hidden = true; this.app.root.replaceChildren(); document.body.classList.remove('talking'); const { done } = this; this.done = null; done?.(); }
}

/** Una carta: el sobre, que se abre con el dedo, y el papel. */
export class Letters {
  constructor(app) { this.app = app; }
  open(letter, words, gift) {
    const { root, sound, face, name } = this.app;
    return new Promise(done => {
      const close = () => { root.hidden = true; root.replaceChildren(); done(); };
      const paper = () => {
        sound.play('page');
        root.replaceChildren(h('div', { class: 'post open' }, h('article', { class: 'letter', role: 'dialog', 'aria-label': t('c.letter.from', name(letter.who)) },
          ...words.p.map(text => h('p', {}, text)), h('p', { class: 'sign' }, words.f), gift && !letter.read ? h('div', { class: 'inside' }, gift) : null,
          h('button', { class: 'primary', id: 'letter-close', onclick: close }, t('c.letter.keep')))));
        root.querySelector('#letter-close').focus({ preventScroll: true });
      };
      root.hidden = false; sound.play('soft'); if (letter.read) return paper();
      root.replaceChildren(h('div', { class: 'post' }, h('button', { class: 'envelope', id: 'letter-open', 'aria-label': t('c.letter.open', name(letter.who)), onclick: paper }, h('span', { class: 'flap' }), h('span', { class: 'seal' }, face(letter.who)), h('b', {}, t('c.letter.for', this.app.pet())), h('small', {}, name(letter.who)))));
      root.querySelector('#letter-open').focus({ preventScroll: true });
    });
  }
}
export { pic };
