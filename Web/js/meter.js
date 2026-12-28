// Cómo va el juego en este móvil: fluidez de cada sitio, avisos de la página y qué sonidos no convencen.
// Todo se queda en el aparato. Se lee en Ajustes y solo sale de aquí si alguien lo copia o hace una captura.
import { t, h, pic } from './ui.js';

const KEY = 'nido-medida';
/** Sitios que conviene probar, con su dibujo. */
const PLACES = { home: 'ui_home', decor: 'tool_brush', forest: 'ui_acorn', beach: 'ui_shell', market: 'ui_bag', pond: 'tool_rod', kitchen: 'tool_spoon', village: 'ui_social' };
/** Sonidos que más se repiten. */
export const TRIALS = ['tap', 'step', 'chirp', 'munch', 'gulp', 'splash', 'flush', 'dig', 'sow', 'seeds', 'rustle', 'brush', 'knock', 'sparkle', 'coin', 'croak', 'reel', 'sizzle'];

export class Meter {
  /** `app`: { stage, sound, where(), toast(text), refresh() } */
  constructor(app) {
    this.app = app; this.places = {}; this.faults = []; this.lost = 0; this.ears = {}; this.since = Date.now(); this.from = null;
    try { const old = JSON.parse(localStorage.getItem(KEY)); if (old?.v === 1) Object.assign(this, { places: old.places, faults: old.faults, lost: old.lost, ears: old.ears, since: old.since }); } catch { /* sin medida anterior */ }
    addEventListener('error', event => this.fault(event.message + (event.filename ? ' · ' + event.filename.split('/').pop() + ':' + event.lineno : ''))); addEventListener('unhandledrejection', event => this.fault(String(event.reason?.message ?? event.reason)));
    app.stage.canvas.addEventListener('webglcontextlost', () => { this.lost += 1; this.store(); });
    document.addEventListener('visibilitychange', () => { this.from = null; if (document.hidden) this.store(); }); setInterval(() => this.store(), 15000);
  }
  fault(text) { text = String(text).slice(0, 140); if (this.faults.at(-1) !== text) { this.faults.push(text); this.faults = this.faults.slice(-5); } }
  store() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, places: this.places, faults: this.faults, lost: this.lost, ears: this.ears, since: this.since })); } catch { /* sin sitio */ } }
  /** Un fotograma. Las pausas largas (otra app, una carga) no cuentan como tirón. */
  frame(time) {
    const gap = time - (this.from ?? time), place = this.app.where(); this.from = time; if (document.hidden || !place || gap <= 0 || gap > 700) return; if (place !== this.place) { this.place = place; this.skip = 45; } if (this.skip-- > 0) return;
    const one = this.places[place] ??= { n: 0, ms: 0, slow: 0, bins: Array(12).fill(0), early: [0, 0], late: [0, 0], tri: 0, low: 0 }; one.n += 1; one.ms += gap; if (gap > 50) one.slow += 1; one.bins[Math.min(11, Math.floor(gap / 8.4))] += 1;
    // Si se calienta, los minutos de después van peor que el primero.
    const part = one.ms < 60000 ? one.early : one.late; part[0] += 1; part[1] += gap; if (part === one.late && part[1] > 60000) { part[0] /= 2; part[1] /= 2; }
    one.tri = Math.max(one.tri, this.app.stage.stats.triangles); one.low = Math.max(one.low, this.app.stage.quality);
  }
  read(one) { const fps = one.n * 1000 / one.ms, rate = part => part[1] > 8000 ? part[0] * 1000 / part[1] : null, early = rate(one.early), late = rate(one.late); return { fps, slow: one.slow / one.n * 100, drop: early && late ? early - late : 0, kind: one.slow / one.n > .06 || fps < 26 ? 'bad' : one.slow / one.n > .015 || fps < 28 ? 'fair' : 'good' }; }
  get device() {
    const gl = this.app.stage.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), os = /OS (\d+[_\d]*) like Mac/.exec(navigator.userAgent)?.[1]?.replaceAll('_', '.') ?? /(Android [\d.]+|Mac OS X [\d_.]+|Windows NT [\d.]+|Linux)/.exec(navigator.userAgent)?.[1] ?? '?';
    return `${screen.width}×${screen.height} @${devicePixelRatio} · ${/like Mac/.test(navigator.userAgent) ? 'iOS ' : ''}${os} · ${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'GPU'} · ${navigator.hardwareConcurrency ?? '?'} n${navigator.standalone || matchMedia('(display-mode: standalone)').matches ? ' · app' : ''}`;
  }
  get text() {
    const rows = Object.entries(this.places).filter(([, one]) => one.ms > 3000).map(([id, one]) => { const r = this.read(one); return `${id}: ${r.fps.toFixed(0)} fps, tirones ${r.slow.toFixed(1)} %, ${Math.round(one.ms / 1000)} s, calidad ${one.low}, ${Math.round(one.tri / 1000)}k${r.drop > 4 ? `, cae ${r.drop.toFixed(0)}` : ''}`; }), bad = Object.keys(this.ears).filter(id => this.ears[id] < 0), good = Object.keys(this.ears).filter(id => this.ears[id] > 0);
    return ['NIDO', this.device, `sonido: ${this.app.sound.context?.state ?? 'sin abrir'}`, ...rows, bad.length && 'suenan mal: ' + bad.join(', '), good.length && 'suenan bien: ' + good.join(', '), this.lost && `gráficos perdidos: ${this.lost}`, ...this.faults.map(text => 'aviso: ' + text)].filter(Boolean).join('\n');
  }
  forget() { Object.assign(this, { places: {}, faults: [], lost: 0, ears: {}, since: Date.now() }); this.store(); }

  // ---------- Pantalla ----------
  key() { return JSON.stringify([Object.entries(this.places).map(([id, one]) => [id, Math.floor(one.ms / 3000)]), this.ears, this.lost, this.faults]); }
  body() {
    const seen = id => (this.places[id]?.ms ?? 0) > 3000;
    return [h('p', { class: 'note' }, t('meter.how')),
      h('section', { class: 'block', id: 'meter-places' }, Object.entries(PLACES).map(([id, art]) => { const one = this.places[id], r = seen(id) && this.read(one); return h('div', { class: 'meter-row' + (r ? ' ' + r.kind : ''), id: 'meter-' + id }, pic(art, 34), h('span', { class: 'grow' }, h('b', {}, t('meter.place.' + id)), h('small', {}, r ? t('meter.numbers', Math.round(r.fps), r.slow.toFixed(1).replace('.', ',')) : t('meter.unseen'))), r && h('span', { class: 'verdict' }, t('meter.' + r.kind))); }), h('small', { class: 'device' }, this.device, this.lost || this.faults.length ? h('i', {}, (this.lost ? t('meter.lost', this.lost) + ' ' : '') + this.faults.join(' · ')) : null)),
      h('button', { class: 'primary wide', id: 'meter-copy', onclick: async () => { try { await navigator.clipboard.writeText(this.text); this.app.toast(t('meter.copied')); } catch { this.app.toast(t('error.generic')); } } }, t('meter.copy')),
      h('section', { class: 'block', id: 'meter-ears' }, h('h3', {}, t('meter.ears')), h('p', { class: 'note' }, t('meter.ears.how')), TRIALS.map(id => { const say = value => () => { this.ears[id] = this.ears[id] === value ? 0 : value; this.store(); this.app.refresh(); }; return h('div', { class: 'ear' }, h('button', { class: 'grow', id: 'ear-' + id, onclick: () => this.app.sound.play(id) }, h('span', { class: 'go', 'aria-hidden': 'true' }), t('meter.sound.' + id)), h('button', { class: 'say yes', 'aria-label': t('meter.good.sound'), 'aria-pressed': String(this.ears[id] > 0), onclick: say(1) }, '✓'), h('button', { class: 'say no', id: 'ear-bad-' + id, 'aria-label': t('meter.bad.sound'), 'aria-pressed': String(this.ears[id] < 0), onclick: say(-1) }, '✕')); })),
      h('button', { class: 'quiet', id: 'meter-forget', onclick: () => { this.forget(); this.app.refresh(); } }, t('meter.forget'))];
  }
}
