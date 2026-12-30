// Modo decorar, con un paso cada vez: la casa casi entera a la vista y abajo solo lo que hace falta en ese momento.
//   casa → tocar o arrastrar un mueble · añadir → catálogo por estancias · pintar → tocar una habitación · paredes → plano desde arriba
// Aquí solo hay un borrador. Si algo cabe, cuánto cuesta la obra y qué encanto queda lo dice el motor (`homeCheck`) en cada paso.
import * as THREE from '../vendor/three.module.min.js';
import { t, h, icon, drawing, has, pic } from './ui.js';

/** Nivel de las piezas que solo se ganan al terminar una historia fuera de casa. */
const SOUVENIR = 99;
const U = .3, COLS = 19, ROWS = 17, LEAN = 0, A = 97;
const CATS = ['sleep', 'living', 'kitchen', 'bath', 'study', 'play', 'plants', 'rugs', 'wall', 'small'], FACE = { sleep: 'bed_bear', living: 'armchair', kitchen: 'stove', bath: 'tub_sunflower', study: 'bookcase', play: 'rocking_horse', plants: 'plant_bloom', rugs: 'rug_flower', wall: 'window_round', small: 'lamp_table' };
const TOOLS = ['room', 'wall', 'door', 'erase'], FENCES = ['w', 'r', 'g'], WALL_NAME = { w: 'wall', r: 'rail', g: 'lattice' }, TOOL_SIGN = { room: 'room', wall: 'w', door: 'd', erase: '.' };
/** En qué cajón del catálogo está lo que no puede faltar. */
const NEEDED = { bed: 'sleep', food: 'kitchen', water: 'kitchen', bath: 'bath', toilet: 'bath' };
/** Lo que impide dejar una pieza donde está. Lo demás se puede arreglar después, antes de guardar. */
const HERE = new Set(['outside', 'overlap', 'wall', 'noWall', 'tooHigh', 'doorstep', 'lost', 'broken']);
const copy = plan => JSON.parse(JSON.stringify(plan)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const put = (text, i, letter) => text.slice(0, i) + letter + text.slice(i + 1);

/** Signos de las herramientas de pared y de los botones, con un trazo cada uno. */
const SIGN = {
  plus: 'M12 5v14M5 12h14', back: 'm14.500 5-7 7 7 7',
  w: 'M3 6h18v12H3Zm0 4h18M3 14h18M9 6v4m6-4v4M6 10v4m6-4v4m6-4v4M9 14v4m6-4v4', r: 'M3 8h18M3 18h18M6 8v10m4-10v10m4-10v10m4-10v10', g: 'M4 5h16v14H4Zm0 14L20 5M4 5l16 14M12 5l8 7-8 7-8-7Z',
  d: 'M4 20V5h5m11 15V5h-5M9 20h6M9 5v15m6-15v15', '.': 'm8 19-4-4L14 5l6 6-8 8Zm0 0h12M10 9l6 6', turn: 'M19 12a7 7 0 1 1-2.300-5.200M19 3.500V8h-4.500', store: 'M4 8h16v12H4ZM3 4h18v4H3Zm9 7v6m-2.500-2.500L12 17l2.500-2.500', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9', redo: 'm16 5 4 4-4 4m4-4H10a5.500 5.500 0 0 0 0 11h5', room: 'M4 4h16v16H4Zm3 3h10v10H7Z', tile: 'M4 4h16v16H4Zm8 0v16m-8-8h16',
};
const sign = (name, size = 26) => { const svg = icon('close'); svg.firstChild.setAttribute('d', SIGN[name]); svg.style.width = svg.style.height = size + 'px'; return svg; };

export class Decor {
  /** `app`: { root, stage, sound, haptic(), state(), check(plan), spot(plan, kind, x, z), command(name, args), ask(title, detail, label, action), toast(text), closed() } */
  constructor(app) {
    this.app = app; this.on = false; this.shots = new Map(); this.fingers = new Map();
    this.marks = new THREE.Group(); this.marks.visible = false;
    const glass = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    this.line = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glass('#7fbf4d', .55)); this.line.renderOrder = 21;
    this.area = new THREE.Mesh(new THREE.BufferGeometry(), glass('#fff3b0', 0)); this.area.renderOrder = 18;
    this.rim = new THREE.Mesh(new THREE.BufferGeometry(), glass('#ffffff', .95)); this.rim.material.depthTest = true; this.rim.renderOrder = 19;
    this.net = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#5a3a22', transparent: true, opacity: .3, depthTest: false })); this.net.renderOrder = 19;
    this.marks.add(this.line, this.net, this.area, this.rim); app.stage.scene.add(this.marks);
    this.bind();
  }
  get info() { return this.app.stage.house.info; }
  get home() { return this.app.state().home; }
  /** La casa pintada: se coloca en todo su suelo y se cuelga de sus muros. */
  get shell() { return this.app.stage.house.shell; }
  item(id = this.held) { return this.plan?.items.find(item => item.id === id); }

  // ---------- Entrar y salir ----------
  open() {
    if (this.on || !this.home) return;
    Object.assign(this, { on: true, base: copy(this.home.plan), plan: copy(this.home.plan), undo: [], redo: [], held: null, trial: null, mode: 'home', cat: null, tool: 'room', fence: 'w', surface: 'floor', style: null, whole: true, room: null, selling: false, later: false, drag: null, view: null, size: this.home.level });
    document.body.classList.add('decorating'); this.app.root.hidden = false; this.app.stage.house.flat = false; this.app.stage.decorate(this.plan); this.marks.visible = true; this.grid(); this.mark(); this.verdict(); this.draw(true);
  }
  close() {
    if (!this.on) return;
    this.on = false; this.held = null; this.trial = null; this.fingers.clear(); document.body.classList.remove('decorating'); this.app.root.classList.remove('moving'); this.app.root.hidden = true; this.app.root.replaceChildren(); this.marks.visible = false;
    this.app.stage.house.flat = false; this.app.stage.decorated(); this.app.closed();
  }
  get dirty() { return JSON.stringify(this.plan) !== JSON.stringify(this.base); }
  leave() {
    if (this.trial) return this.refuse(); if (this.mode !== 'home') return this.go('home');
    if (!this.dirty) return this.close(); this.app.ask(t('decor.leave.title'), t('decor.leave.detail'), t('decor.leave.yes'), () => this.close());
  }
  save() {
    if (!this.dirty) return this.close();
    const wrong = this.wrong(); if (wrong) return this.nope(wrong);
    const reply = this.app.command('arrangeHome', { plan: this.plan }); if (!reply.ok) return;
    this.app.sound.play('sparkle'); this.close();
  }
  /** Si entretanto la obra ha terminado, el borrador ya no encaja en la casa nueva. */
  sync() { if (!this.on) return; if (this.home.level !== this.size) { this.app.toast(t('decor.grown')); return this.close(); } this.head(); }

  /** Pasa a otro paso. Lo que estuviera a prueba y sin comprar se retira. */
  go(mode) {
    const { house, decor } = this.app.stage, flat = mode === 'walls'; if (this.trial) this.withdraw();
    this.held = null; this.room = null; this.style = null; this.selling = false; this.cat = null; this.later = false; this.mode = mode; this.app.sound.play('tap');
    if (mode === 'paint' && this.shell) { this.whole = true; this.room = { c: (COLS - this.plan.cols) / 2, r: 0 }; }
    if (house.flat !== flat) { house.flat = flat; decor.tilt = flat ? 1.36 : undefined; decor.rate = 5; this.rebuild(); }
    if (mode !== 'shop') this.wide(); this.mark(); this.draw();
  }
  /** Acerca la vista a un sitio y recuerda la de antes. */
  look(x, z, span) { const { stage } = this.app, eye = stage.decor; this.view ??= { x: eye.at.x, z: eye.at.z, span: eye.span }; eye.at.set(x, .3, z); eye.span = Math.min(this.view.span, span); eye.rate = 5; stage.leash(); }
  /** Una pieza en la mano: en las casas dibujadas se sigue viendo la casa entera, que es donde se va a poner. Quien quiera acercarse, pellizca. */
  near_({ x, z }) { if (!this.shell) this.look(x, z, 5.6); }
  wide() { if (!this.view) return; const eye = this.app.stage.decor; eye.at.set(this.view.x, .3, this.view.z); eye.span = this.view.span; eye.rate = 5; this.view = null; }

  // ---------- Borrador ----------
  /** Lo que dice el motor; lo que está a prueba no cuenta como que falta por comprar. */
  judge(plan) { const verdict = this.app.check(plan); if (this.trial) verdict.problems = verdict.problems.filter(p => !(p.code === 'notOwned' && p.what === this.trial.what)); return verdict; }
  /** Aplica un cambio; `false` si el motor dice que ahí no puede ser. `quiet`: sin decir por qué. */
  change(edit, { keep = false, quiet = false } = {}) {
    const before = JSON.stringify(this.plan), next = copy(this.plan); edit(next);
    if (JSON.stringify(next) === before) return true;
    const verdict = this.judge(next), bad = verdict.problems.find(p => HERE.has(p.code) || p.code === 'crowded' || p.code === 'notOwned');
    if (bad) { this.bad = bad; if (!quiet) this.nope(bad); return false; }
    if (!keep && !this.trial) this.log(before);
    this.plan = next; this.report = verdict; this.refresh(); return true;
  }
  log(before) { this.undo.push(before); if (this.undo.length > 60) this.undo.shift(); this.redo = []; }
  step(from, to) { if (!from.length || this.trial) return; to.push(JSON.stringify(this.plan)); this.plan = JSON.parse(from.pop()); if (this.held != null && !this.item()) { this.held = null; this.mode = 'home'; this.wide(); } this.app.sound.play('tap'); this.verdict(); this.refresh(); }
  rebuild() { this.app.stage.house.build(this.plan, null, true); this.app.stage.relight(); }
  refresh() { this.rebuild(); this.mark(); this.draw(); }
  verdict() { this.report = this.judge(this.plan); }
  wrong() { return this.report.problems[0]; }
  why(p) { const key = `decor.no.${p.code}`; return p.what && has(`${key}.${p.what}`) ? t(`${key}.${p.what}`) : p.code === 'crowded' ? t(key, p.what) : t(has(key) ? key : 'decor.no.broken'); }
  nope(p) { this.app.toast(this.why(p)); this.app.sound.play('sad'); }
  /** Piezas de esta clase que quedan en el trastero según el borrador. */
  left(kind) { const count = plan => plan.items.filter(item => item.kind === kind).length; return (this.home.stock[kind] || 0) + count(this.base) - count(this.plan); }
  owns(id, price) { return price === 0 || this.home.styles.includes(id); }

  // ---------- Probar antes de comprar ----------
  withdraw() { const { before } = this.trial; this.trial = null; this.held = null; this.plan = JSON.parse(before); this.verdict(); this.rebuild(); }
  /** No la quiere: vuelve al cajón del catálogo de donde salió, o a los colores. */
  decline() { const piece = this.held != null; this.withdraw(); this.style = null; this.app.sound.play('soft'); if (piece) { this.mode = 'shop'; this.wide(); } this.mark(); this.draw(); }
  buy() {
    const { what, before } = this.trial; if (!this.app.command('buyFurniture', { id: what }).ok) return;
    this.trial = null; this.log(before); this.verdict(); this.app.sound.play('sparkle'); this.app.haptic(); this.mark(); this.draw();
  }
  /** Con algo a prueba, lo primero es decidir si se queda. */
  refuse() { this.app.sound.play('soft'); this.panel.classList.remove('nudge'); void this.panel.offsetWidth; this.panel.classList.add('nudge'); }

  // ---------- Muebles ----------
  hold(id) {
    this.held = id; this.mode = id == null ? 'home' : 'item'; const item = this.item();
    if (item) { const at = this.app.stage.house.spot(item); this.near_(at); this.pop = 1; this.app.sound.play('tap'); } else this.wide();
    this.mark(); this.draw();
  }
  add(kind) {
    const { stage } = this.app, at = stage.decor.at, item = this.app.spot(this.plan, kind, at.x, at.z), before = JSON.stringify(this.plan);
    if (!item) { this.app.toast(t(this.info[kind].slot === 'top' ? 'decor.notop' : 'decor.full')); this.app.sound.play('sad'); return; }
    if (this.left(kind) <= 0) this.trial = { what: kind, price: this.info[kind].price, before };
    const { held, mode } = this; this.held = item.id; this.mode = 'item'; if (!this.change(plan => plan.items.push(item))) { this.trial = null; this.held = held; this.mode = mode; return; }
    const spot = stage.house.spot(this.item()); this.near_(spot); this.pop = 1; this.mark(); this.app.sound.play('pop'); this.app.haptic();
  }
  sell(kind) { this.app.ask(t('decor.sell.title', this.name(kind)), t('decor.sell.detail', Math.floor(this.info[kind].price * this.home.sellShare)), t('decor.sell'), () => { this.app.command('sellFurniture', { id: kind }); this.draw(); }); }
  store() {
    const id = this.held; if (id == null) return; this.held = null; this.mode = 'home'; this.wide(); const name = this.name(this.plan.items.find(item => item.id === id).kind);
    this.change(plan => { plan.items = plan.items.filter(item => item.id !== id && item.host !== id); }); this.app.sound.play('soft'); if (!this.wrong()) this.app.toast(t('decor.stored', name));
  }
  /** Un cuarto de vuelta. Si no cabe justo ahí, prueba un poco más allá y luego la vuelta siguiente. */
  rotate() {
    const item = this.item(), info = this.info[item.kind];
    if (info.slot === 'top') return void (this.change(plan => { const o = plan.items.find(i => i.id === item.id); o.turn = (o.turn + 1) % 4; }) && this.app.sound.play('tap'));
    for (let k = 1; k < 4; k++) {
      const turn = (item.turn + k) % 4, q = this.app.stage.house.rect(item), [w, d] = turn % 2 ? [info.d, info.w] : [info.w, info.d], x = Math.round(q.x + (q.w - w) / 2), z = Math.round(q.z + (q.d - d) / 2);
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const next = copy(this.plan), o = next.items.find(i => i.id === item.id); Object.assign(o, { turn, x: x + dx, z: z + dz });
        if (this.judge(next).problems.some(p => HERE.has(p.code))) continue;
        this.change(plan => Object.assign(plan.items.find(i => i.id === item.id), { turn, x: x + dx, z: z + dz })); this.pop = 1; this.app.sound.play('tap'); this.app.haptic(); return;
      }
    }
    this.app.toast(t('decor.noTurn')); this.app.sound.play('sad');
  }

  /** Dónde cae la pieza agarrada con el dedo en ese punto. */
  aim(ray, event) {
    const { stage } = this.app, { house } = stage, item = this.item(), info = this.info[item.kind], grab = this.drag.grab, q = house.rect(item);
    if (info.slot === 'top') {
      let best = null; const p = new THREE.Vector3();
      for (const host of this.plan.items) for (const [spot] of (this.info[host.kind].tops || []).entries()) {
        if (this.plan.items.some(o => o.id !== item.id && o.host === host.id && o.spot === spot)) continue;
        const at = house.spot({ ...item, host: host.id, spot }); p.set(at.x, at.y + .12, at.z).project(stage.camera);
        const far = Math.hypot((p.x * .5 + .5) * stage.size.width - event.clientX, (-p.y * .5 + .5) * stage.size.height - event.clientY); if (!best || far < best.far) best = { far, host: host.id, spot };
      }
      return best && { host: best.host, spot: best.spot };
    }
    if (this.shell && (info.slot === 'wall' || info.slot === 'window')) {
      // En cada muro dibujado, tramo a tramo y a la altura que toque, el hueco libre que se vea más cerca.
      const px = event.clientX - (this.drag.grip?.x ?? 0), py = event.clientY - (this.drag.grip?.y ?? 0), mid = (info.y0 + info.y1) / 2, all = [];
      const hung = this.plan.items.filter(o => o.id !== item.id && ['wall', 'window'].includes(this.info[o.kind].slot)).map(o => { const i = this.info[o.kind], up = (o.lift || 0) * .1; return { wall: o.z, from: o.x, to: o.x + (house.cells(o.z, i) ?? i.w), low: i.y0 + up, high: i.y1 + up }; });
      this.shell.walls.forEach((line, wall) => {
        const wide = house.cells(wall, info); if (!wide || line.length < 2) return; const along = [0]; for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
        const top = v => { let i = 1; while (i < line.length - 1 && along[i] < v) i++; return line[i - 1][2] + (line[i][2] - line[i - 1][2]) * clamp((v - along[i - 1]) / (along[i] - along[i - 1] || 1), 0, 1); };
        for (let x = 0; (x + wide) * U <= along.at(-1) + .01; x++) {
          const roof = Math.min(...[.12, .5, .88].map(k => top((x + wide * k) * U))), lo = Math.max(-20, Math.ceil((.32 - info.y0) * 10 - .01)), hi = Math.min(20, Math.floor((roof + .06 - info.y1) * 10 + .01)); if (hi < lo) continue;
          const at = house.spot({ ...item, x, z: wall, turn: 0, lift: 0 }), [ax, ay] = this.shown(at.x, at.y + mid, at.z), [bx, by] = this.shown(at.x, at.y + mid + 1, at.z), rise = [(bx - ax) / 10, (by - ay) / 10], want = clamp(Math.round(((px - ax) * rise[0] + (py - ay) * rise[1]) / (rise[0] ** 2 + rise[1] ** 2)), lo, hi);
          // Si ahí ya cuelga algo, justo por encima o por debajo.
          const near = hung.filter(o => o.wall === wall && o.from < x + wide && x < o.to), clear = lift => near.every(o => info.y0 + lift * .1 >= o.high - .01 || o.low >= info.y1 + lift * .1 - .01);
          for (const lift of clear(want) ? [want] : near.flatMap(o => [Math.ceil((o.high - info.y0) * 10 - .01), Math.floor((o.low - info.y1) * 10 + .01)]).filter(v => v >= lo && v <= hi && clear(v))) all.push({ to: { x, z: wall, turn: 0, lift: lift || null }, far: Math.hypot(ax + rise[0] * lift - px, ay + rise[1] * lift - py) });
        }
      });
      all.sort((a, b) => a.far - b.far);
      return all[0]?.to ?? null;
    }
    if (info.slot === 'wall' || info.slot === 'window') {
      // Los tres muros: gana el que toca el rayo de verdad; si no toca ninguno, el del fondo.
      const { width: W, back } = house, { origin: o, direction: d } = ray, mid = (info.y0 + info.y1) / 2, tries = [];
      const kb = (back + .15 - o.z) / d.z, hit = k => [o.x + d.x * k, o.y + d.y * k, o.z + d.z * k]; { const [x, y] = hit(kb); tries.push({ turn: 0, along: x, y, out: Math.max(0, Math.abs(x) - W) + Math.max(0, -y) + Math.max(0, y - 2.6) }); }
      for (const side of [-1, 1]) { const k = (side * W - o.x + side * LEAN * o.y) / (d.x - side * LEAN * d.y); if (k <= 0) continue; const [, y, z] = hit(k); tries.push({ turn: side < 0 ? 1 : 3, along: z, y, out: Math.max(0, back - z) + Math.max(0, z - 1.2) + Math.max(0, -y) + Math.max(0, y - 2.6) }); }
      const best = tries.sort((a, b) => a.out - b.out)[0], n = Math.round((best.along - (best.turn === this.drag.turn ? grab.along : 0)) / U - info.w / 2), lift = Math.round((best.y - grab.y - mid) * 10) || null, cols = Math.round(W / U), deep = Math.round(back / U);
      const at = best.turn === 0 ? { x: clamp(n, -cols, cols - info.w), z: deep } : { x: best.turn === 1 ? -cols : cols - info.d, z: clamp(n, deep, 4 - info.w) };
      const lo = Math.ceil((.93 - info.y0) * 10 - .01); return { ...at, turn: best.turn, lift: lift == null ? null : Math.max(lo, lift) || null };
    }
    if (this.shell) {
      // Manda dónde apoya la pieza, no dónde está el dedo; fuera del suelo, el borde dibujado que se vea más cerca.
      const { level, x, z } = this.foot(event.clientX - (this.drag.grip?.x ?? 0), event.clientY - (this.drag.grip?.y ?? 0), item.level || 0); return { level: level || null, x: Math.round(x / U - q.w / 2), z: Math.round(z / U - q.d / 2) };
    }
    const k = -ray.origin.y / ray.direction.y, x = ray.origin.x + ray.direction.x * k - grab.x, z = ray.origin.z + ray.direction.z * k - grab.z, c = this.plan.cols, r = this.plan.rows;
    return { x: clamp(Math.round(x / U - q.w / 2), -c, c - q.w), z: clamp(Math.round(z / U - q.d / 2), 4 - 2 * r, 4 - q.d) };
  }
  /** Un punto del suelo, en la pantalla. */
  shown(x, y, z) { const { camera, size } = this.app.stage, p = (this.pin ??= new THREE.Vector3()).set(x, y, z).project(camera); return [(p.x * .5 + .5) * size.width, (.5 - p.y * .5) * size.height]; }
  /** El punto de suelo que se ve en ese sitio de la pantalla. El altillo tapa lo de abajo, así que gana; si no hay suelo, el borde más cercano a la vista. */
  foot(px, py, now) {
    const { shell } = this, floors = shell.floors ?? [shell.floor], rise = l => shell.rises?.[l] ?? 0; let best = null;
    for (let level = floors.length - 1; level >= 0; level--) {
      const line = floors[level].map(([x, z]) => this.shown(x, rise(level), z)); let inside = false, near = null;
      for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
        const [ax, ay] = line[i], [bx, by] = line[j]; if (ay > py !== by > py && px < (bx - ax) * (py - ay) / (by - ay) + ax) inside = !inside;
        const l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l, 0, 1) : 0, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, far = Math.hypot(px - x, py - y); if (!near || far < near.far) near = { x, y, far };
      }
      // En el canto, se queda en la planta en la que ya estaba.
      const one = inside && (level === now || level === 0 || near.far > 4) ? { level, x: px, y: py, far: -1 } : { level, ...near, far: near.far - (level === now ? 8 : 0) }; if (!best || one.far < best.far) best = one; if (one.far === -1) break;
    }
    const ray = this.app.stage.ray(best.x, best.y), k = (rise(best.level) - ray.origin.y) / ray.direction.y; return { level: best.level, x: ray.origin.x + ray.direction.x * k, z: ray.origin.z + ray.direction.z * k };
  }
  /** Coge la pieza por donde se ha tocado. */
  grip(d) {
    const { stage } = this.app, { house } = stage; this.held = d.hit; this.mode = 'item'; const item = this.item(), info = this.info[item.kind], mural = info.slot === 'wall' || info.slot === 'window', ray = d.ray /* el de cuando se apoyó el dedo: la cámara puede estar acomodándose */, at = house.spot(item);
    Object.assign(d, { mode: 'carry', from: JSON.stringify(this.plan), turn: item.turn, wall: null, grab: { x: 0, z: 0, along: 0, y: 0 }, own: false }); if (this.shell?.snug && info.slot === 'floor') { const { backs } = this.app.lean(this.plan, item.id, true); d.own = backs.length > 0 && !backs.includes(item.turn); } stage.decor.rate = 14;
    if (this.shell && ['floor', 'rug', 'toy'].includes(info.slot)) { const q = house.rect(item), [x, y] = this.shown((q.x + q.w / 2) * U, house.rise(item), (q.z + q.d / 2) * U); d.grip = { x: d.x - x, y: d.y - y }; }
    const first = mural && !this.shell ? this.aim(ray, { clientX: d.x, clientY: d.y }) : null;
    if (mural && this.shell) { const [x, y] = this.shown(at.x, at.y + (info.y0 + info.y1) / 2, at.z); d.grip = { x: d.x - x, y: d.y - y }; }
    else if (mural) { const q = house.rect(first ? { ...item, ...first } : item), p = house.rect(item); d.grab = first?.turn === item.turn ? { along: (item.turn === 0 ? q.x - p.x : q.z - p.z) * U, y: ((first.lift || 0) - (item.lift || 0)) * .1 } : { along: 0, y: 0 }; }
    else if (info.slot !== 'top') { const k = (house.rise(item) - ray.origin.y) / ray.direction.y; d.grab = { x: ray.origin.x + ray.direction.x * k - at.x, z: ray.origin.z + ray.direction.z * k - at.z }; }
    this.app.root.classList.add('moving'); this.app.haptic(); this.mark(); this.draw();
  }
  carry(event) {
    const d = this.drag, ray = this.app.stage.ray(event.clientX, event.clientY), item = this.item(); d.last = { clientX: event.clientX, clientY: event.clientY };
    const box = this.panel.getBoundingClientRect(), over = event.clientX > box.left && event.clientX < box.right && event.clientY > box.top; if (over !== !!d.over) { d.over = over; this.panel.classList.toggle('over', over); this.app.sound.play('tap', .3); }
    const to = this.aim(ray, event), want = JSON.stringify(to); if (!to || want === d.want || Object.entries(to).every(([k, v]) => (item[k] ?? null) === v)) return; d.want = want;
    const was = { x: item.x, z: item.z, turn: item.turn, level: item.level }; for (const [k, v] of Object.entries(to)) if (v === null) delete item[k]; else item[k] = v;
    if (this.shell && ['floor', 'rug', 'toy'].includes(this.info[item.kind].slot)) {
      // Contra un muro resbala y se pone de espaldas a él. Si ya estaba junto a uno mirando a otro lado, se giró a mano: se respeta hasta que se aparte.
      const { item: next, backs } = this.app.lean(this.plan, item.id, d.own); Object.assign(item, { x: next.x, z: next.z, turn: next.turn }); if (!backs.length) d.own = false;
      if (item.turn !== was.turn) { this.rebuild(); this.draw(); } else if (['x', 'z', 'level'].every(k => item[k] === was[k])) return;
    }
    const clash = v => v.problems.find(p => HERE.has(p.code) && (p.item === item.id || p.other === item.id)) || null; let verdict = this.judge(this.plan); d.bad = clash(verdict);
    // Encima de otra cosa o a medias fuera: al hueco más cercano, a la vista, para que al soltar no salte.
    if (d.bad && this.shell && ['floor', 'rug', 'toy'].includes(this.info[item.kind].slot)) { const q = this.app.stage.house.rect(item), bare = copy(this.plan); bare.items = bare.items.filter(o => o.id !== item.id && o.host !== item.id); const free = this.app.spot(bare, item.kind, (q.x + q.w / 2) * U, (q.z + q.d / 2) * U, item.level || 0, item.turn);
      if (free) { const kept = { ...item }; for (const k of ['x', 'z', 'turn', 'level']) if (free[k] == null) delete item[k]; else item[k] = free[k]; const next = this.judge(this.plan); if (clash(next)) Object.assign(item, kept); else { verdict = next; d.bad = null; if (item.turn !== kept.turn) { this.rebuild(); this.draw(); } } } }
    if (!d.bad) this.report = verdict;
    this.app.stage.house.place(item, .1); this.mark(); this.app.sound.play('tap', .22);
  }
  /** Suelta la pieza. Si justo ahí no cabe, se queda en el hueco más cercano; si no lo hay, vuelve a donde estaba. */
  release(d) {
    this.app.root.classList.remove('moving'); this.panel.classList.remove('over'); const item = this.item(), back = () => { this.plan = JSON.parse(d.from); this.verdict(); };
    if (d.over) { back(); if (this.trial) return this.decline(); return this.store(); }
    if (d.bad) {
      const at = this.app.stage.house.spot(item), bare = copy(this.plan), was = { ...item }; bare.items = bare.items.filter(o => o.id !== item.id); const near = this.app.spot(bare, item.kind, at.x, at.z, this.shell?.rises?.length > 1 ? this.app.stage.house.story(item) : null, this.shell?.snug ? item.turn : null), { bad } = d; back();
      const next = copy(this.plan), o = near && next.items.find(i => i.id === was.id); let good = false;
      if (o) { for (const k of ['x', 'z', 'lift', 'host', 'spot', 'level']) if (near[k] == null) delete o[k]; else o[k] = near[k]; o.turn = near.turn; const p = this.app.stage.house.spot(o, next); good = p && Math.hypot(p.x - at.x, p.z - at.z) < 1.6 && !this.judge(next).problems.some(q => HERE.has(q.code)); }
      if (!good) { this.nope(bad); return this.refresh(); }
      this.plan = next;
    }
    if (JSON.stringify(this.plan) !== d.from) { if (!this.trial) this.log(d.from); this.app.sound.play('soft'); this.app.haptic(); this.pop = .6; }
    this.verdict(); this.refresh();
  }

  // ---------- Paredes ----------
  /** Cruce de baldosas más cercano: [columna, fila] de la rejilla de esquinas. */
  corner(ray) { const k = -ray.origin.y / ray.direction.y, x = (ray.origin.x + ray.direction.x * k) / U, z = (ray.origin.z + ray.direction.z * k) / U, f = (COLS - this.plan.cols) / 2; return { i: clamp((x + 19) / 2, f, f + this.plan.cols), j: clamp((4 - z) / 2, 0, this.plan.rows) }; }
  /** Tramo bajo el dedo: primero el que se ve en pie; si no hay, el borde de baldosa más cercano. */
  edge(ray) {
    let best = null; const box = new THREE.Box3(), at = new THREE.Vector3();
    this.edges((e, kind) => { if (kind === '.') return; const [x0, z0, x1, z1] = this.span(e), tall = kind === 'd' ? .1 : kind === 'r' ? .75 : 1.05; box.min.set(Math.min(x0, x1) - .13, 0, Math.min(z0, z1) - .13); box.max.set(Math.max(x0, x1) + .13, tall, Math.max(z0, z1) + .13); if (ray.intersectBox(box, at)) { const far = at.distanceTo(ray.origin); if (!best || far < best.far) best = { far, e }; } });
    if (best) return best.e;
    const { i, j } = this.corner(ray), fi = Math.abs(i - Math.round(i)), fj = Math.abs(j - Math.round(j)), first = (COLS - this.plan.cols) / 2;
    const e = fi < fj ? { up: true, c: Math.round(i) - 1, r: Math.floor(Math.min(j, this.plan.rows - .01)) } : { up: false, c: Math.floor(Math.min(i, first + this.plan.cols - .01)), r: Math.round(j) - 1 };
    return this.inside(e) ? e : null;
  }
  inside({ up, c, r }) { const f = (COLS - this.plan.cols) / 2, l = f + this.plan.cols - 1; return up ? c >= f && c < l && r >= 0 && r < this.plan.rows : c >= f && c <= l && r >= 0 && r < this.plan.rows - 1; }
  edges(visit) { const f = (COLS - this.plan.cols) / 2, l = f + this.plan.cols - 1; for (let r = 0; r < this.plan.rows; r++) for (let c = f; c <= l; c++) { if (c < l) visit({ up: true, c, r }, this.plan.across[r * (COLS - 1) + c]); if (r < this.plan.rows - 1) visit({ up: false, c, r }, this.plan.along[r * COLS + c]); } }
  span({ up, c, r }) { return up ? [(2 * c - 17) * U, (4 - 2 * r) * U, (2 * c - 17) * U, (2 - 2 * r) * U] : [(2 * c - 19) * U, (2 - 2 * r) * U, (2 * c - 17) * U, (2 - 2 * r) * U]; }
  /** Tramos de una esquina a otra en línea recta. */
  run(a, b) {
    const i0 = Math.round(a.i), j0 = Math.round(a.j), wide = Math.abs(b.i - a.i) >= Math.abs(b.j - a.j), i1 = wide ? Math.round(b.i) : i0, j1 = wide ? j0 : Math.round(b.j), out = [];
    if (wide) for (let c = Math.min(i0, i1); c < Math.max(i0, i1); c++) out.push({ up: false, c, r: j0 - 1 }); else for (let r = Math.min(j0, j1); r < Math.max(j0, j1); r++) out.push({ up: true, c: i0 - 1, r });
    return out.filter(e => this.inside(e));
  }
  /** Los cuatro lados de una habitación entre dos esquinas y dónde puede ir su puerta, mejor mirando a la entrada. */
  square(a, b) {
    const i0 = Math.round(Math.min(a.i, b.i)), i1 = Math.round(Math.max(a.i, b.i)), j0 = Math.round(Math.min(a.j, b.j)), j1 = Math.round(Math.max(a.j, b.j)), sides = [[], [], [], []]; if (i1 === i0 || j1 === j0) return [];
    for (let c = i0; c < i1; c++) { sides[0].push({ up: false, c, r: j0 - 1 }); sides[3].push({ up: false, c, r: j1 - 1 }); } for (let r = j0; r < j1; r++) { sides[1].push({ up: true, c: i1 - 1, r }); sides[2].push({ up: true, c: i0 - 1, r }); }
    const real = sides.map(side => side.filter(e => this.inside(e))).filter(side => side.length), middle = side => [...side].sort((p, q) => Math.abs(side.indexOf(p) - (side.length - 1) / 2) - Math.abs(side.indexOf(q) - (side.length - 1) / 2)); if (!real.length) return [];
    return Object.assign(real.flat(), { box: [i0, j0, i1, j1], doors: real.flatMap(middle) });
  }
  get letter() { return this.tool === 'erase' ? '.' : this.tool === 'door' ? 'd' : this.fence; }
  build(list) {
    if (!list.length) return; const { letter } = this, write = (plan, e) => { const { up, c, r } = e, key = up ? 'across' : 'along', k = r * (up ? COLS - 1 : COLS) + c; plan[key] = put(plan[key], k, e === list.door ? 'd' : letter); };
    // La puerta va donde se siga llegando a todo.
    if (list.doors) { const wrong = door => { const next = copy(this.plan); list.door = door; for (const e of list) { list.fits ??= new Map(); if (!list.fits.has(e)) { const solo = copy(this.plan); write(solo, e); list.fits.set(e, !this.judge(solo).problems.some(p => HERE.has(p.code))); } if (list.fits.get(e)) write(next, e); } return this.judge(next).problems.length; }; list.door = list.doors.find(door => !wrong(door)) || list.doors[0]; }
    let done = this.change(plan => list.forEach(e => write(plan, e)), { quiet: true });
    // Donde hay un mueble no se levanta pared: se hace el resto y se dice.
    if (!done && this.bad.code === 'wall') { const fine = list.filter(e => { const next = copy(this.plan); write(next, e); return !this.judge(next).problems.some(p => HERE.has(p.code)); }); if (fine.length) done = this.change(plan => fine.forEach(e => write(plan, e)), { quiet: true }); if (done) this.app.toast(t('decor.gap')); }
    if (!done) return this.nope(this.bad); this.app.sound.play(letter === '.' ? 'pop' : 'knock'); this.app.haptic();
  }
  sketch(list) {
    this.line.visible = !!list?.length; if (!this.line.visible) return;
    const box = new THREE.Box3(), tall = this.tool === 'door' || this.tool === 'erase' ? .08 : this.fence === 'r' ? .7 : .98;
    if (list.box) { const [i0, j0, i1, j1] = list.box; box.expandByPoint(new THREE.Vector3((2 * i0 - 19) * U, 0, (4 - 2 * j1) * U)); box.expandByPoint(new THREE.Vector3((2 * i1 - 19) * U, 0, (4 - 2 * j0) * U)); }
    else for (const e of list) { const [x0, z0, x1, z1] = this.span(e); box.expandByPoint(new THREE.Vector3(x0, 0, z0)); box.expandByPoint(new THREE.Vector3(x1, 0, z1)); }
    this.line.position.set((box.min.x + box.max.x) / 2, tall / 2, (box.min.z + box.max.z) / 2); this.line.scale.set(box.max.x - box.min.x + .2, tall, box.max.z - box.min.z + .2); this.line.material.color.set(this.tool === 'erase' ? '#d9604a' : '#7fbf4d');
  }

  // ---------- Suelos y papeles ----------
  tileAt(ray) { const { i, j } = this.corner(ray), f = (COLS - this.plan.cols) / 2; return { c: Math.floor(Math.min(i, f + this.plan.cols - .01)), r: Math.floor(Math.min(j, this.plan.rows - .01)) }; }
  /** Baldosas de la misma estancia: la separan paredes, barandillas y puertas. */
  roomOf({ c, r }) {
    const f = (COLS - this.plan.cols) / 2, l = f + this.plan.cols - 1, seen = new Set([r * COLS + c]), queue = [[c, r]], { across, along, rows } = this.plan;
    const go = (x, y, wall) => { const k = y * COLS + x; if (wall === '.' && !seen.has(k)) { seen.add(k); queue.push([x, y]); } };
    while (queue.length) { const [x, y] = queue.pop(); if (x < l) go(x + 1, y, across[y * (COLS - 1) + x]); if (x > f) go(x - 1, y, across[y * (COLS - 1) + x - 1]); if (y < rows - 1) go(x, y + 1, along[y * COLS + x]); if (y > 0) go(x, y - 1, along[(y - 1) * COLS + x]); }
    return [...seen];
  }
  /** Señala una habitación: un destello y su borde, para que el color se vea limpio. */
  enter(tile) {
    if (this.trial) this.withdraw(); this.style = null; this.room = tile; const tiles = this.roomOf(tile), has = new Set(tiles), fill = [], rim = [], w = .035;
    const quad = (list, x0, z0, x1, z1, y) => list.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0); let box = [9, 9, -9, -9];
    for (const k of tiles) {
      const c = k % COLS, r = Math.floor(k / COLS), x0 = (2 * c - 19) * U, x1 = x0 + 2 * U, z1 = (4 - 2 * r) * U, z0 = z1 - 2 * U; quad(fill, x0, z0, x1, z1, .04); box = [Math.min(box[0], x0), Math.min(box[1], z0), Math.max(box[2], x1), Math.max(box[3], z1)];
      if (!has.has(k - 1) || c === 0) quad(rim, x0 + w, z0, x0 + 2 * w, z1, .05); if (!has.has(k + 1) || c === COLS - 1) quad(rim, x1 - 2 * w, z0, x1 - w, z1, .05); if (!has.has(k + COLS)) quad(rim, x0, z0 + w, x1, z0 + 2 * w, .05); if (!has.has(k - COLS)) quad(rim, x0, z1 - 2 * w, x1, z1 - w, .05);
    }
    for (const [mesh, list] of [[this.area, fill], [this.rim, rim]]) { mesh.geometry.dispose(); mesh.geometry = new THREE.BufferGeometry(); mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); }
    this.flash = 1; this.look((box[0] + box[2]) / 2, (box[1] + box[3]) / 2, Math.max(4.6, (box[2] - box[0]) * 1.35, (box[3] - box[1]) * 2.1)); this.app.sound.play('tap'); this.app.haptic(); this.mark(); this.draw();
  }
  covers() { return this.app.covers(this.surface); }
  /** El suelo o el papel que hay ahora en la habitación señalada. */
  get current() { const { c, r } = this.room; return this.covers()[this.plan[this.surface].charCodeAt(r * COLS + c) - A]?.id; }
  /** Elegir un color lo pone al momento; si no es suyo, queda a prueba hasta que lo compre. */
  pick(cover) {
    const what = this.surface + '.' + cover.id; if (cover.level > this.home.level) return this.app.toast(t('decor.locked', cover.level)); if (this.trial) this.withdraw();
    this.style = cover.id; if (!this.owns(what, cover.price)) this.trial = { what, price: cover.price, before: JSON.stringify(this.plan) };
    if (this.whole) this.paint(this.roomOf(this.room)); else this.app.toast(t('decor.paint.tile')); this.app.haptic(); this.mark(); this.draw();
  }
  paint(tiles) {
    const n = this.covers().findIndex(c => c.id === this.style); if (n < 0) return this.app.toast(t('decor.pick'));
    const key = this.surface, letter = String.fromCharCode(A + n);
    if (this.change(plan => { const list = plan[key].split(''); for (const k of tiles) list[k] = letter; plan[key] = list.join(''); }, { keep: this.drag?.painted })) { if (this.drag) this.drag.painted = true; this.app.sound.play('soft', .5); }
  }

  // ---------- Dedos ----------
  bind() {
    const node = this.app.root;
    node.addEventListener('pointerdown', event => {
      if (!this.on || event.target !== node) return; event.preventDefault(); if (this.mode === 'shop') return this.go('home'); node.setPointerCapture(event.pointerId); this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      if (this.fingers.size === 2) { this.cancel(); const [a, b] = [...this.fingers.values()]; this.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
      if (this.fingers.size > 2) return;
      const { stage } = this.app, ray = stage.ray(event.clientX, event.clientY).clone(), d = this.drag = { x: event.clientX, y: event.clientY, ray, moved: 0, mode: 'pan' };
      if (this.mode === 'home' || this.mode === 'item') {
        const held = this.item(), thumb = 44 * stage.span / stage.size.width, sure = this.trial ? null : stage.house.hit(ray), own = held && !(sure && sure.id !== held.id && this.info[this.item(sure.id).kind].slot !== 'rug') && stage.house.hit(ray, (_, o) => o.id === held.id, thumb * 1.35), any = sure ?? (this.trial ? null : stage.house.hit(ray, null, thumb)); d.hit = own ? held.id : any?.id ?? null;
        // Las alfombras ocupan media habitación: para moverlas hay que tocarlas antes.
        d.grabs = d.hit != null && (!!own || this.info[this.item(d.hit).kind].slot !== 'rug');
      } else if (this.mode === 'walls') Object.assign(d, { mode: 'wall', a: this.corner(ray), edge: this.edge(ray) });
      else if (this.room && !this.whole && this.style) { d.mode = 'tiles'; const q = this.tileAt(ray); this.paint([q.r * COLS + q.c]); }
    });
    node.addEventListener('pointermove', event => {
      const last = this.fingers.get(event.pointerId); if (!last || !this.on) return; this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      const { stage } = this.app, dx = event.clientX - last[0], dy = event.clientY - last[1]; stage.decor.rate = 14;
      if (this.fingers.size === 2) { const [a, b] = [...this.fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.pinch > 0 && far > 0) stage.setZoom(this.pinch / far); this.pinch = far; stage.drag(dx / 2, dy / 2); return; }
      const d = this.drag; if (!d) return; d.moved += Math.hypot(dx, dy); if (d.moved < 7) return;
      if (d.mode === 'pan' && d.grabs) this.grip(d);
      if (d.mode === 'pan') return stage.drag(dx, dy);
      if (d.mode === 'carry') return this.carry(event);
      const ray = stage.ray(event.clientX, event.clientY);
      if (d.mode === 'wall') { d.list = this.tool === 'room' ? this.square(d.a, this.corner(ray)) : this.run(d.a, this.corner(ray)); return this.sketch(d.list); }
      if (d.mode === 'tiles') { const q = this.tileAt(ray); this.paint([q.r * COLS + q.c]); }
    });
    const up = event => {
      if (!this.fingers.delete(event.pointerId)) return; const d = this.drag; if (this.fingers.size || !d) return; this.drag = null; this.sketch(null);
      if (event.type === 'pointercancel') return this.revert(d);
      if (d.mode === 'carry') return this.release(d);
      const tap = d.moved < 7;
      if (d.mode === 'wall') { if (!tap) return this.build(d.list || []); if (this.tool === 'room') return this.app.toast(t('decor.how.room')); return d.edge && this.build([d.edge]); }
      if (!tap || d.mode === 'tiles') return;
      if (this.mode === 'paint' && this.shell) return;
      if (this.mode === 'paint') return this.enter(this.tileAt(this.app.stage.ray(event.clientX, event.clientY)));
      if (this.trial) return d.hit == null && this.refuse();
      if (d.hit !== this.held) this.hold(d.hit);
    };
    node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    node.addEventListener('wheel', event => { if (event.target === node) { event.preventDefault(); this.app.stage.setZoom(Math.exp(event.deltaY * .0012)); } }, { passive: false });
  }
  revert(d) { this.app.root.classList.remove('moving'); this.panel.classList.remove('over'); if (d?.from) { this.plan = JSON.parse(d.from); this.verdict(); this.refresh(); } }
  /** Un segundo dedo es mover la vista: lo que se llevaba a medias vuelve a su sitio. */
  cancel() { const d = this.drag; this.drag = null; this.sketch(null); this.revert(d); }

  // ---------- Señales sobre la casa ----------
  grid() {
    const p = [], f = (COLS - this.plan.cols) / 2, l = f + this.plan.cols, x = i => (2 * i - 19) * U, z = j => (4 - 2 * j) * U;
    for (let i = f; i <= l; i++) p.push(x(i), .03, z(0), x(i), .03, z(this.plan.rows)); for (let j = 0; j <= this.plan.rows; j++) p.push(x(f), .03, z(j), x(l), .03, z(j));
    this.net.geometry.dispose(); this.net.geometry = new THREE.BufferGeometry(); this.net.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  }
  mark() {
    const item = this.item(), { house } = this.app.stage, bad = !!this.drag?.bad, info = item && this.info[item.kind]; this.net.visible = this.mode === 'walls' || this.mode === 'paint' && !!this.room && !this.whole || !!this.drag?.from && !this.shell; this.line.visible = false; this.area.visible = this.rim.visible = this.mode === 'paint' && !!this.room && !this.shell;
    // La pieza cogida se señala ella sola: se levanta un poco y se tiñe si ahí no cabe. En el suelo no se pinta nada.
    house.hold(info && this.mode === 'item' ? item.id : null, bad);
  }
  /** Cada fotograma: el rebote al soltar, el destello de la habitación y la vista que corre si se lleva algo hasta el borde. */
  tick(dt) {
    if (!this.on) return; const { stage } = this.app, item = this.item(), d = this.drag; this.shoot();
    if (this.pop > 0 && item && !d?.from) { this.pop = Math.max(0, this.pop - dt * 2.6); stage.house.place(item, Math.abs(Math.sin(this.pop * 7.5)) * this.pop * .13); }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 1.6); this.area.material.opacity = this.flash * .55; }
    if (d?.last && !d.over && (!this.shell || stage.decor.span < stage.zoom * .94)) { const { clientX: x, clientY: y } = d.last, side = x < 34 ? -1 : x > stage.size.width - 34 ? 1 : 0, deep = y < this.top.getBoundingClientRect().bottom + 10 ? -1 : 0; if (side || deep) { const at = stage.decor.at, was = at.x + at.z, step = dt * 2.4 * stage.size.width / stage.span; stage.drag(-side * step, -deep * step); if (at.x + at.z !== was) this.carry(d.last); } }
  }

  // ---------- Pantalla ----------
  name(kind) { return t('thing.' + kind); }
  draw(first = false) {
    const { root } = this.app;
    if (first) { this.top = h('div', { class: 'dtop' }); this.panel = h('div', { class: 'dpanel' }); root.replaceChildren(this.top, this.panel); this.shelfOf = null; }
    this.head(); const list = this.panel.querySelector('.dgrid, .drail'), key = [this.mode, this.cat, this.surface, this.room && this.room.c + ',' + this.room.r].join('|'), was = this.shelfOf === key && list ? [list.scrollLeft, list.scrollTop] : [0, 0], moving = !!this.drag?.from;
    this.shelfOf = key; root.dataset.mode = this.mode; this.panel.className = 'dpanel' + (moving ? ' bin' : ''); this.panel.replaceChildren(...[moving ? this.bin() : this['show_' + this.mode]()].flat().filter(Boolean));
    const now = this.panel.querySelector('.dgrid, .drail'); if (now) { now.scrollLeft = was[0]; now.scrollTop = was[1]; }
    this.app.stage.decor.aside = innerWidth > innerHeight && innerHeight <= 460 ? (this.panel.offsetWidth + 8) / 2 : 0; if (this.mode !== 'shop' && !moving) this.app.stage.sinkGoal = innerWidth > innerHeight ? 0 : (this.panel.offsetHeight - this.top.offsetHeight) / 2;
  }
  head() {
    const { report, mode, trial } = this, home = mode === 'home', wrong = this.wrong(), cost = report.cost, gain = (report.worth?.charm ?? 0) - this.home.charm, fix = wrong?.code === 'missing' && NEEDED[wrong.what];
    const key = [mode, !!trial, wrong && this.why(wrong), cost, gain, this.undo.length > 0, this.redo.length > 0, this.dirty].join('|'); if (this.top.dataset.key === key) return; this.top.dataset.key = key; if (mode === 'shop') return this.top.replaceChildren();
    this.top.replaceChildren(...[h('div', { class: 'dline' }, home && h('button', { class: 'round', id: 'decor-close', 'aria-label': t('common.close'), onclick: () => this.leave() }, icon('close')),
      !trial && this.undo.length > 0 && h('button', { class: 'round', id: 'decor-undo', 'aria-label': t('decor.undo'), onclick: () => this.step(this.undo, this.redo) }, sign('undo')), !trial && this.redo.length > 0 && h('button', { class: 'round', id: 'decor-redo', 'aria-label': t('decor.redo'), onclick: () => this.step(this.redo, this.undo) }, sign('redo')), h('span', { class: 'grow' }),
      home && this.dirty && h('button', { class: 'primary' + (wrong ? ' off' : ''), id: 'decor-save', onclick: () => this.save() }, t('decor.save'), cost > 0 && h('span', { class: 'cost' }, drawing('goldSeed', 20), String(cost)))),
      wrong ? h('div', { class: 'dstat bad' }, h('span', { id: 'decor-wrong' }, this.why(wrong)), fix && !trial && h('button', { id: 'decor-fix', onclick: () => { this.go('shop'); this.cat = fix; this.draw(); } }, t('decor.fix'))) : gain ? h('button', { class: 'dstat', id: 'decor-charm', onclick: () => this.app.toast(t('decor.charm.why')) }, drawing('flower', 22), t(gain > 0 ? 'decor.charm.up' : 'decor.charm.down', Math.abs(gain))) : null].filter(Boolean));
  }
  purse() { return h('span', { class: 'dpurse' }, drawing('goldSeed', 22), String(this.app.state().save.wallet.seeds)); }
  /** Cabecera de un paso: qué es y cómo se sale. */
  title(text, extra = null) { return h('div', { class: 'dhead' }, h('b', { class: 'grow' }, text), extra, h('button', { class: 'primary', id: 'decor-done', onclick: () => this.go('home') }, t('decor.done'))); }
  /** Lo que está a prueba: se compra o se quita. */
  offer() { const { price } = this.trial, poor = this.app.state().save.wallet.seeds < price; return h('div', { class: 'dbuy' }, h('button', { class: 'quiet', id: 'decor-no', onclick: () => this.decline() }, t('decor.decline')), h('button', { class: 'primary' + (poor ? ' off' : ''), id: 'decor-buy', onclick: () => this.buy() }, t('decor.buy'), h('span', { class: 'cost' }, drawing('goldSeed', 20), String(price)))); }
  bin() { return h('div', { class: 'dbin' }, sign('store', 30), h('b', {}, t(this.trial ? 'decor.bin.trial' : 'decor.bin'))); }

  show_home() {
    const kept = Object.keys(this.info).reduce((n, kind) => n + Math.max(0, this.left(kind)), 0), big = (id, art, mode, note) => h('button', { class: 'dbig', id: 'decor-' + id, onclick: () => this.go(mode) }, art, h('b', {}, t('decor.go.' + id)), note);
    return [h('p', { class: 'dhint' }, t('decor.hint')), h('div', { class: 'dbigs' }, big('add', this.shot('armchair'), 'shop', kept > 0 && h('i', { class: 'count', 'aria-label': t('decor.kept', kept) }, String(kept))), big('paint', h('span', { class: 'shot' }, pic('tool_brush', 58)), 'paint'), big('walls', h('span', { class: 'shot' }, pic('tool_hammer', 58)), 'walls'))];
  }
  show_item() {
    const item = this.item(), { slot } = this.info[item.kind], mural = slot === 'wall' || slot === 'window', turn = !mural && h('button', { class: 'dact', id: 'decor-turn', onclick: () => this.rotate() }, sign('turn'), t('decor.turn'));
    return [h('div', { class: 'dheld' }, this.shot(item.kind), h('div', { class: 'grow' }, h('b', {}, this.name(item.kind)), h('small', {}, this.shell?.snug && this.app.stage.house.drawn(item) !== item.kind && slot !== 'rug' ? t('decor.face.' + (item.turn + 1) % 4) : t(this.trial ? 'decor.trying' : 'decor.drag'))), this.trial && turn), this.trial ? this.offer()
      : h('div', { class: 'dacts' }, turn, h('button', { class: 'dact', id: 'decor-store', onclick: () => this.store() }, sign('store'), t('decor.store')), h('button', { class: 'dact ok', id: 'decor-drop', onclick: () => this.hold(null) }, h('span', { class: 'yes' }, '✓'), t('decor.done')))];
  }
  show_shop() {
    const kinds = Object.keys(this.info), mine = kinds.filter(kind => this.left(kind) > 0), { cat } = this, turnTo = id => { this.cat = id; this.later = this.selling = false; this.app.sound.play('tap'); this.draw(); };
    const head = h('div', { class: 'dhead' }, cat && h('button', { class: 'round', id: 'cat-back', 'aria-label': t('common.back'), onclick: () => turnTo(null) }, sign('back')), h('b', { class: 'grow' }, t(cat ? 'decor.cat.' + cat : 'decor.go.add')), this.purse(), h('button', { class: 'round', id: 'shop-close', 'aria-label': t('common.close'), onclick: () => this.go('home') }, icon('close')));
    if (!cat) return [head, h('div', { class: 'dgrid', tabindex: '-1' }, mine.length > 0 && h('button', { class: 'dmine', id: 'cat-mine', onclick: () => turnTo('mine') }, h('span', { class: 'dpile' }, mine.slice(0, 3).map(kind => this.shot(kind))), h('span', { class: 'grow' }, h('b', {}, t('decor.cat.mine')), h('small', {}, t('decor.mine.free')))), CATS.map(id => h('button', { class: 'dcat', id: 'cat-' + id, onclick: () => turnTo(id) }, this.shot(FACE[id]), h('b', {}, t('decor.cat.' + id)))))];
    const all = cat === 'mine' ? mine : kinds.filter(kind => this.info[kind].cat === cat).sort((a, b) => this.info[a].level - this.info[b].level || this.info[a].price - this.info[b].price), closed = kind => this.info[kind].level > this.home.level && this.left(kind) <= 0, wait = all.filter(closed);
    const sellable = cat === 'mine' && mine.some(kind => this.sellable(kind));
    return [head, h('div', { class: 'dgrid', tabindex: '-1' }, sellable && h('button', { class: 'dwide', id: 'decor-selling', 'aria-pressed': String(this.selling), onclick: () => { this.selling = !this.selling; this.app.sound.play('tap'); this.draw(); } }, drawing('goldSeed', 22), t(this.selling ? 'decor.selling' : 'decor.sell.some')), all.length ? all.filter(kind => !closed(kind)).map(kind => this.card(kind)) : h('p', { class: 'note' }, t('decor.mine.none')),
      wait.length > 0 && h('button', { class: 'dwide', id: 'decor-later', 'aria-expanded': String(this.later), onclick: () => { this.later = !this.later; this.app.sound.play('tap'); this.draw(); } }, drawing('lock', 22), t('decor.later', wait.length)), this.later && wait.map(kind => this.card(kind)))];
  }
  show_paint() {
    if (!this.room) return [this.title(t('decor.go.paint')), h('p', { class: 'dhint' }, t('decor.paint.room'))];
    const tab = id => h('button', { role: 'tab', id: 'decor-' + id, 'aria-selected': String(this.surface === id), onclick: () => { if (this.trial) this.withdraw(); this.surface = id; this.style = null; this.app.sound.play('tap'); this.mark(); this.draw(); } }, t('decor.tab.' + id)), { current } = this;
    return [this.trial ? null : this.title(t('decor.room')), h('div', { class: 'tabs', role: 'tablist' }, tab('floor'), tab('paper')), h('div', { class: 'drail' }, this.covers().map(cover => {
      const what = this.surface + '.' + cover.id, locked = cover.level > this.home.level, on = this.whole ? current === cover.id : this.style === cover.id;
      return h('button', { class: 'dcard' + (locked ? ' locked' : ''), id: 'cover-' + cover.id, 'aria-pressed': String(on), onclick: () => this.pick(cover) }, this.shot(this.surface + '_' + cover.id), h('b', {}, t(what)), locked ? this.tag(null, cover.level) : this.owns(what, cover.price) ? null : this.tag(cover.price));
    })), this.trial ? this.offer() : this.shell ? null : h('button', { class: 'dwide', id: 'brush-tile', 'aria-pressed': String(!this.whole), onclick: () => { this.whole = !this.whole; this.style = null; this.app.sound.play('tap'); this.mark(); this.draw(); } }, sign(this.whole ? 'tile' : 'room', 20), t(this.whole ? 'decor.brush.tile' : 'decor.brush.room'))];
  }
  show_walls() {
    const { tool } = this, cost = this.report.cost; return [this.title(t('decor.go.walls'), cost > 0 && h('span', { class: 'dpurse', id: 'wall-cost' }, drawing('goldSeed', 22), String(cost))), h('p', { class: 'dhint' }, t('decor.how.' + tool)),
      h('div', { class: 'dacts' }, TOOLS.map(id => h('button', { class: 'dact', id: 'tool-' + id, 'aria-pressed': String(tool === id), onclick: () => { this.tool = id; this.app.sound.play('tap'); this.draw(); } }, sign(TOOL_SIGN[id], 30), t('decor.tool.' + id)))),
      (tool === 'room' || tool === 'wall') && h('div', { class: 'dstyles' }, FENCES.map(id => h('button', { id: 'fence-' + WALL_NAME[id], 'aria-pressed': String(this.fence === id), onclick: () => { this.fence = id; this.app.sound.play('tap'); this.draw(); } }, t('decor.fence.' + WALL_NAME[id]))), h('small', {}, t('decor.how.price', this.home.wallPrice)))];
  }
  sellable(kind) { return this.home.stock[kind] > 0 && this.left(kind) > 0 && !(this.info[kind].level >= SOUVENIR && this.app.tale(kind)); }
  card(kind) {
    const info = this.info[kind], left = this.left(kind), tale = info.level >= SOUVENIR && this.app.tale(kind), locked = info.level > this.home.level && left <= 0, sells = this.selling && this.sellable(kind);
    return h('button', { class: 'dcard' + (locked ? ' locked' : ''), id: (sells ? 'sell-' : 'thing-') + kind, onclick: () => { if (locked) return this.app.toast(tale ? t('decor.souvenir', tale) : t('decor.locked', info.level)); sells ? this.sell(kind) : this.add(kind); } }, this.shot(kind), h('b', {}, this.name(kind)),
      sells ? h('span', { class: 'dtag sure' }, drawing('goldSeed', 18), '+' + Math.floor(info.price * this.home.sellShare)) : locked && tale ? h('span', { class: 'dtag' }, drawing('lock', 18), t('decor.tale')) : locked ? this.tag(null, info.level) : left > 0 ? h('span', { class: 'dtag have' }, left > 1 ? t('decor.have.many', left) : t('decor.have')) : this.tag(info.price));
  }
  tag(price, level) { return level ? h('span', { class: 'dtag' }, drawing('lock', 18), t('decor.level', level)) : h('span', { class: 'dtag' + (this.app.state().save.wallet.seeds < price ? ' poor' : '') }, drawing('goldSeed', 18), String(price)); }

  // ---------- Fotos del catálogo ----------
  shot(name) { const box = h('span', { class: 'shot' }), theme = this.app.stage.house.theme; if (this.shotsOf !== theme) { this.shots.clear(); this.shotsOf = theme; } let canvas = this.shots.get(name); if (canvas) { if (canvas.isConnected) { const twin = document.createElement('canvas'); twin.width = canvas.width; twin.height = canvas.height; twin.getContext('2d').drawImage(canvas, 0, 0); canvas = twin; } box.append(canvas); } else box.dataset.want = name; return box; }
  /** Unas pocas por fotograma, y solo las que se ven. */
  shoot() {
    const wide = innerWidth + 60, tall = innerHeight + 90, list = [...this.app.root.querySelectorAll('.shot[data-want]')].filter(node => { const q = node.getBoundingClientRect(); return q.right > -60 && q.left < wide && q.bottom > 0 && q.top < tall; }).slice(0, 4); if (!list.length) return;
    const made = list.map(node => [node.dataset.want, document.createElement('canvas')]); if (!this.app.stage.snap(made)) return;
    made.forEach(([name, canvas], i) => { this.shots.set(name, canvas); delete list[i].dataset.want; list[i].append(canvas); });
  }
}
