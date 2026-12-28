// Modo decorar: mover y girar muebles, levantar paredes y cambiar suelos y papeles sobre la propia casa.
// Aquí solo hay un borrador. Si algo cabe, cuánto cuesta la obra y qué encanto queda lo dice el motor (`homeCheck`) en cada paso.
import * as THREE from '../vendor/three.module.min.js';
import { t, h, icon, drawing, has } from './ui.js';

/** Nivel de las piezas que solo se ganan al terminar una historia fuera de casa. */
const SOUVENIR = 99;
const U = .3, COLS = 19, ROWS = 17, LEAN = .26, A = 97;
const TABS = ['things', 'walls', 'floor', 'paper'], CATS = ['mine', 'sleep', 'living', 'kitchen', 'bath', 'study', 'play', 'plants', 'rugs', 'wall', 'small'];
const WALLS = ['w', 'r', 'g', 'd', '.'], WALL_NAME = { w: 'wall', r: 'rail', g: 'lattice', d: 'door', '.': 'erase' };
/** Lo que impide dejar una pieza donde está. Lo demás se puede arreglar después, antes de guardar. */
const HERE = new Set(['outside', 'overlap', 'wall', 'noWall', 'tooHigh', 'doorstep', 'lost', 'broken']);
const copy = plan => JSON.parse(JSON.stringify(plan)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const put = (text, i, letter) => text.slice(0, i) + letter + text.slice(i + 1);

/** Signos de las herramientas de pared y de los botones, con un trazo cada uno. */
const SIGN = {
  w: 'M3 6h18v12H3Zm0 4h18M3 14h18M9 6v4m6-4v4M6 10v4m6-4v4m6-4v4M9 14v4m6-4v4', r: 'M3 8h18M3 18h18M6 8v10m4-10v10m4-10v10m4-10v10', g: 'M4 5h16v14H4Zm0 14L20 5M4 5l16 14M12 5l8 7-8 7-8-7Z',
  d: 'M4 20V5h5m11 15V5h-5M9 20h6M9 5v15m6-15v15', '.': 'm8 19-4-4L14 5l6 6-8 8Zm0 0h12M10 9l6 6', turn: 'M19 12a7 7 0 1 1-2.300-5.200M19 3.500V8h-4.500', store: 'M4 8h16v12H4ZM3 4h18v4H3Zm9 7v6m-2.500-2.500L12 17l2.500-2.500', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9', redo: 'm16 5 4 4-4 4m4-4H10a5.500 5.500 0 0 0 0 11h5', room: 'M4 4h16v16H4Zm3 3h10v10H7Z', tile: 'M4 4h16v16H4Zm8 0v16m-8-8h16',
};
const sign = (name, size = 26) => { const svg = icon('close'); svg.firstChild.setAttribute('d', SIGN[name]); svg.style.width = svg.style.height = size + 'px'; return svg; };

export class Decor {
  /** `app`: { root, stage, sound, haptic(), state(), check(plan), spot(plan, kind, x, z), command(name, args), ask(title, detail, label, action), toast(text), closed() } */
  constructor(app) {
    this.app = app; this.on = false; this.shots = new Map(); this.fingers = new Map();
    this.marks = new THREE.Group(); this.marks.visible = false;
    const glass = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glass('#7fbf4d', .42)); this.foot.renderOrder = 20;
    this.shell = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glass('#fff3c4', .2)); this.shell.renderOrder = 21; this.shell.matrixAutoUpdate = false;
    this.line = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glass('#7fbf4d', .55)); this.line.renderOrder = 21;
    this.net = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#5a3a22', transparent: true, opacity: .3, depthTest: false })); this.net.renderOrder = 19;
    this.marks.add(this.foot, this.shell, this.line, this.net); app.stage.scene.add(this.marks);
    this.bind();
  }
  get info() { return this.app.stage.house.info; }
  get home() { return this.app.state().home; }
  item(id = this.held) { return this.plan?.items.find(item => item.id === id); }

  // ---------- Entrar y salir ----------
  open() {
    if (this.on || !this.home) return;
    Object.assign(this, { on: true, base: copy(this.home.plan), plan: copy(this.home.plan), undo: [], redo: [], held: null, tab: 'things', cat: 'mine', tool: 'w', style: null, whole: true, sure: null, drag: null, size: this.home.level });
    document.body.classList.add('decorating'); this.app.root.hidden = false; this.app.stage.decorate(this.plan); this.marks.visible = true; this.grid(); this.mark(); this.verdict(); this.draw(true);
  }
  close() {
    if (!this.on) return;
    this.on = false; this.held = null; this.fingers.clear(); document.body.classList.remove('decorating'); this.app.root.hidden = true; this.app.root.replaceChildren(); this.marks.visible = false;
    this.app.stage.decorate(null); this.app.closed();
  }
  get dirty() { return JSON.stringify(this.plan) !== JSON.stringify(this.base); }
  leave() { if (!this.dirty) return this.close(); this.app.ask(t('decor.leave.title'), t('decor.leave.detail'), t('decor.leave.yes'), () => this.close()); }
  save() {
    if (!this.dirty) return this.close();
    const wrong = this.wrong(); if (wrong) return this.nope(wrong);
    const reply = this.app.command('arrangeHome', { plan: this.plan }); if (!reply.ok) return;
    this.app.sound.play('sparkle'); this.close();
  }
  /** Si entretanto la obra ha terminado, el borrador ya no encaja en la casa nueva. */
  sync() { if (!this.on) return; if (this.home.level !== this.size) { this.app.toast(t('decor.grown')); return this.close(); } this.head(); }

  // ---------- Borrador ----------
  /** Aplica un cambio; `false` si el motor dice que ahí no puede ser. */
  change(edit, { keep = false } = {}) {
    const before = JSON.stringify(this.plan), next = copy(this.plan); edit(next);
    if (JSON.stringify(next) === before) return true;
    const verdict = this.app.check(next), bad = verdict.problems.find(p => HERE.has(p.code) || p.code === 'crowded' || p.code === 'notOwned');
    if (bad) { this.nope(bad); return false; }
    if (!keep) { this.undo.push(before); if (this.undo.length > 60) this.undo.shift(); this.redo = []; }
    this.plan = next; this.report = verdict; this.refresh(); return true;
  }
  step(from, to) { if (!from.length) return; to.push(JSON.stringify(this.plan)); this.plan = JSON.parse(from.pop()); if (!this.item()) this.held = null; this.app.sound.play('tap'); this.verdict(); this.refresh(); }
  refresh() { this.app.stage.house.build(this.plan, null, true); this.app.stage.relight(); this.app.stage.renderer.shadowMap.needsUpdate = true; this.mark(); this.draw(); }
  verdict() { this.report = this.app.check(this.plan); }
  wrong() { return this.report.problems[0]; }
  why(p) { const key = `decor.no.${p.code}`; return p.what && has(`${key}.${p.what}`) ? t(`${key}.${p.what}`) : p.code === 'crowded' ? t(key, p.what) : t(has(key) ? key : 'decor.no.broken'); }
  nope(p) { this.app.toast(this.why(p)); this.app.sound.play('sad'); }
  /** Piezas de esta clase que quedan en el trastero según el borrador. */
  left(kind) { const count = plan => plan.items.filter(item => item.kind === kind).length; return (this.home.stock[kind] || 0) + count(this.base) - count(this.plan); }
  owns(prefix, cover) { return cover.price === 0 || this.home.styles.includes(prefix + cover.id); }

  // ---------- Muebles ----------
  hold(id) { this.held = id; this.sure = null; this.mark(); this.draw(); if (id != null) { this.pop = 1; this.app.sound.play('tap'); } }
  add(kind) {
    const at = this.app.stage.decor.at, item = this.app.spot(this.plan, kind, at.x, at.z);
    if (!item) { this.app.toast(t('decor.full')); this.app.sound.play('sad'); return; }
    if (!this.change(plan => plan.items.push(item))) return;
    this.held = item.id; const spot = this.app.stage.house.spot(this.item()); at.set(spot.x, .3, spot.z); this.app.stage.leash(); this.pop = 1; this.mark(); this.draw(); this.app.sound.play('pop'); this.app.haptic();
  }
  buy(kind, price, then) {
    if (this.sure !== kind) { this.sure = kind; return this.strip(); }
    this.sure = null;
    if (this.app.command('buyFurniture', { id: kind }).ok) then(); else this.strip();
  }
  sell(kind) { this.app.ask(t('decor.sell.title', this.name(kind)), t('decor.sell.detail', Math.floor(this.info[kind].price * this.home.sellShare)), t('decor.sell'), () => { this.app.command('sellFurniture', { id: kind }); this.draw(); }); }
  store() {
    const id = this.held; if (id == null) return; this.held = null;
    this.change(plan => { plan.items = plan.items.filter(item => item.id !== id && item.host !== id); }); this.app.sound.play('soft');
  }
  /** Un cuarto de vuelta. Si no cabe justo ahí, prueba un poco más allá y luego la vuelta siguiente. */
  rotate() {
    const item = this.item(), info = this.info[item.kind];
    if (info.slot === 'top') return void (this.change(plan => { const o = plan.items.find(i => i.id === item.id); o.turn = (o.turn + 1) % 4; }) && this.app.sound.play('tap'));
    for (let k = 1; k < 4; k++) {
      const turn = (item.turn + k) % 4, q = this.app.stage.house.rect(item), [w, d] = turn % 2 ? [info.d, info.w] : [info.w, info.d], x = Math.round(q.x + (q.w - w) / 2), z = Math.round(q.z + (q.d - d) / 2);
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const next = copy(this.plan), o = next.items.find(i => i.id === item.id); Object.assign(o, { turn, x: x + dx, z: z + dz });
        if (this.app.check(next).problems.some(p => HERE.has(p.code))) continue;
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
    if (info.slot === 'wall' || info.slot === 'window') {
      // Los tres muros: gana el que toca el rayo de verdad; si no toca ninguno, el del fondo.
      const { width: W, back } = house, { origin: o, direction: d } = ray, mid = (info.y0 + info.y1) / 2, tries = [];
      const kb = (back + .15 - o.z) / d.z, hit = k => [o.x + d.x * k, o.y + d.y * k, o.z + d.z * k]; { const [x, y] = hit(kb); tries.push({ turn: 0, along: x, y, out: Math.max(0, Math.abs(x) - W) + Math.max(0, -y) + Math.max(0, y - 2.6) }); }
      for (const side of [-1, 1]) { const k = (side * W - o.x + side * LEAN * o.y) / (d.x - side * LEAN * d.y); if (k <= 0) continue; const [, y, z] = hit(k); tries.push({ turn: side < 0 ? 1 : 3, along: z, y, out: Math.max(0, back - z) + Math.max(0, z - 1.2) + Math.max(0, -y) + Math.max(0, y - 2.6) }); }
      const best = tries.sort((a, b) => a.out - b.out)[0], n = Math.round((best.along - (best.turn === this.drag.turn ? grab.along : 0)) / U - info.w / 2), lift = Math.round((best.y - grab.y - mid) * 10) || null, cols = Math.round(W / U), deep = Math.round(back / U);
      const at = best.turn === 0 ? { x: clamp(n, -cols, cols - info.w), z: deep } : { x: best.turn === 1 ? -cols : cols - info.d, z: clamp(n, deep, 4 - info.w) };
      const lo = Math.ceil((.93 - info.y0) * 10 - .01); return { ...at, turn: best.turn, lift: lift == null ? null : Math.max(lo, lift) || null };
    }
    const k = -ray.origin.y / ray.direction.y, x = ray.origin.x + ray.direction.x * k - grab.x, z = ray.origin.z + ray.direction.z * k - grab.z, c = this.plan.cols, r = this.plan.rows;
    return { x: clamp(Math.round(x / U - q.w / 2), -c, c - q.w), z: clamp(Math.round(z / U - q.d / 2), 4 - 2 * r, 4 - q.d) };
  }
  carry(event) {
    const ray = this.app.stage.ray(event.clientX, event.clientY), to = this.aim(ray, event), item = this.item(); if (!to) return;
    if (Object.entries(to).every(([k, v]) => (item[k] ?? null) === v)) return;
    for (const [k, v] of Object.entries(to)) if (v === null) delete item[k]; else item[k] = v;
    const verdict = this.app.check(this.plan); this.drag.bad = verdict.problems.find(p => HERE.has(p.code) && (p.item === item.id || p.other === item.id)) || null; if (!this.drag.bad) this.report = verdict;
    this.app.stage.house.place(item, .1); this.mark(); this.app.sound.play('tap', .22);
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
  build(list) {
    if (!list.length) return; const tool = this.tool;
    if (this.change(plan => { for (const { up, c, r } of list) if (up) plan.across = put(plan.across, r * (COLS - 1) + c, tool); else plan.along = put(plan.along, r * COLS + c, tool); })) { this.app.sound.play(tool === '.' ? 'pop' : 'knock'); this.app.haptic(); }
  }
  sketch(list) {
    this.line.visible = !!list?.length; if (!this.line.visible) return;
    let box = new THREE.Box3(); for (const e of list) { const [x0, z0, x1, z1] = this.span(e); box.expandByPoint(new THREE.Vector3(x0, 0, z0)); box.expandByPoint(new THREE.Vector3(x1, 0, z1)); }
    const tall = this.tool === 'd' || this.tool === '.' ? .08 : this.tool === 'r' ? .7 : .98; this.line.position.set((box.min.x + box.max.x) / 2, tall / 2, (box.min.z + box.max.z) / 2); this.line.scale.set(box.max.x - box.min.x + .2, tall, box.max.z - box.min.z + .2);
    this.line.material.color.set(this.tool === '.' ? '#d9604a' : '#7fbf4d');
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
  paint(tiles) {
    const covers = this.covers(), n = covers.findIndex(c => c.id === this.style); if (n < 0) return this.app.toast(t('decor.pick.' + this.tab));
    const key = this.tab, letter = String.fromCharCode(A + n);
    if (this.change(plan => { const list = plan[key].split(''); for (const k of tiles) list[k] = letter; plan[key] = list.join(''); }, { keep: this.drag?.painted })) { if (this.drag) this.drag.painted = true; this.app.sound.play('soft', .5); }
  }
  covers() { return this.app.covers(this.tab); }

  // ---------- Dedos ----------
  bind() {
    const node = this.app.root;
    node.addEventListener('pointerdown', event => {
      if (!this.on || event.target !== node) return; event.preventDefault(); node.setPointerCapture(event.pointerId); this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      if (this.fingers.size === 2) { this.cancel(); const [a, b] = [...this.fingers.values()]; this.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
      if (this.fingers.size > 2) return;
      const { stage } = this.app, ray = stage.ray(event.clientX, event.clientY).clone(); this.drag = { x: event.clientX, y: event.clientY, moved: 0, mode: 'pan' };
      if (this.tab === 'things') {
        const item = this.item(), info = item && this.info[item.kind], own = item && stage.house.hit(ray, (_, o) => o.id === item.id || o.host === item.id && item.id === o.id), any = stage.house.hit(ray); this.drag.hit = any?.id ?? null;
        if (own) {
          const at = stage.house.spot(item), mural = info.slot === 'wall' || info.slot === 'window'; Object.assign(this.drag, { mode: 'carry', from: JSON.stringify(this.plan), turn: item.turn, grab: { x: 0, z: 0, along: 0, y: 0 } });
          const first = this.aim(ray, event);
          if (mural) { const q = stage.house.rect(first ? { ...item, ...first } : item), p = stage.house.rect(item); this.drag.grab = first?.turn === item.turn ? { along: (item.turn === 0 ? q.x - p.x : q.z - p.z) * U, y: ((first.lift || 0) - (item.lift || 0)) * .1 } : { along: 0, y: 0 }; }
          else if (info.slot !== 'top') { const k = -ray.origin.y / ray.direction.y; this.drag.grab = { x: ray.origin.x + ray.direction.x * k - at.x, z: ray.origin.z + ray.direction.z * k - at.z }; }
        }
      } else if (this.tab === 'walls') this.drag = { ...this.drag, mode: 'wall', a: this.corner(ray), edge: this.edge(ray) };
      else if (!this.whole) { this.drag.mode = 'tiles'; const q = this.tileAt(ray); this.paint([q.r * COLS + q.c]); }
    });
    node.addEventListener('pointermove', event => {
      const last = this.fingers.get(event.pointerId); if (!last || !this.on) return; this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      const { stage } = this.app, dx = event.clientX - last[0], dy = event.clientY - last[1];
      if (this.fingers.size === 2) { const [a, b] = [...this.fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.pinch > 0 && far > 0) stage.setZoom(this.pinch / far); this.pinch = far; stage.drag(dx / 2, dy / 2); return; }
      const d = this.drag; if (!d) return; d.moved += Math.hypot(dx, dy); if (d.moved < 7) return;
      if (d.mode === 'pan') return stage.drag(dx, dy);
      if (d.mode === 'carry') return this.carry(event);
      const ray = stage.ray(event.clientX, event.clientY);
      if (d.mode === 'wall') { d.list = this.run(d.a, this.corner(ray)); return this.sketch(d.list); }
      if (d.mode === 'tiles') { const q = this.tileAt(ray); this.paint([q.r * COLS + q.c]); }
    });
    const up = event => {
      if (!this.fingers.delete(event.pointerId)) return; const d = this.drag; if (this.fingers.size || !d) return; this.drag = null; this.sketch(null);
      if (event.type === 'pointercancel') { if (d.from && d.moved >= 7) { this.plan = JSON.parse(d.from); this.verdict(); this.refresh(); } return; }
      const tap = d.moved < 7;
      if (d.mode === 'carry' && !tap) {
        if (d.bad) { this.plan = JSON.parse(d.from); this.verdict(); this.nope(d.bad); this.refresh(); return; }
        if (JSON.stringify(this.plan) !== d.from) { this.undo.push(d.from); this.redo = []; this.app.sound.play('soft'); this.app.haptic(); this.pop = .6; }
        this.verdict(); return this.refresh();
      }
      if (d.mode === 'wall') return tap ? d.edge && this.build([d.edge]) : this.build(d.list || []);
      if (!tap) return;
      if (this.tab === 'things') return this.hold(d.hit === this.held ? null : d.hit);
      if (this.whole) this.paint(this.roomOf(this.tileAt(this.app.stage.ray(event.clientX, event.clientY))));
    };
    node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    node.addEventListener('wheel', event => { if (event.target === node) { event.preventDefault(); this.app.stage.setZoom(Math.exp(event.deltaY * .0012)); } }, { passive: false });
  }
  /** Un segundo dedo es mover la vista: lo que se llevaba a medias vuelve a su sitio. */
  cancel() { const d = this.drag; this.drag = null; this.sketch(null); if (d?.from && d.moved >= 7) { this.plan = JSON.parse(d.from); this.verdict(); this.refresh(); } }

  // ---------- Señales sobre la casa ----------
  grid() {
    const p = [], f = (COLS - this.plan.cols) / 2, l = f + this.plan.cols, x = i => (2 * i - 19) * U, z = j => (4 - 2 * j) * U;
    for (let i = f; i <= l; i++) p.push(x(i), .03, z(0), x(i), .03, z(this.plan.rows)); for (let j = 0; j <= this.plan.rows; j++) p.push(x(f), .03, z(j), x(l), .03, z(j));
    this.net.geometry.dispose(); this.net.geometry = new THREE.BufferGeometry(); this.net.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  }
  mark() {
    const item = this.item(), { house } = this.app.stage, bad = !!this.drag?.bad, info = item && this.info[item.kind]; this.net.visible = this.tab === 'walls' || !this.whole && this.tab !== 'things' || !!this.drag?.from; this.line.visible = false;
    this.foot.visible = this.shell.visible = !!item && this.tab === 'things'; if (!this.foot.visible) return;
    const at = house.spot(item), box = house.piece(item.kind).box, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), tone = bad ? '#e0533d' : '#7fbf4d';
    this.shell.matrix.copy(house.matrix(at)).multiply(new THREE.Matrix4().makeTranslation(mid.x, mid.y, mid.z)).scale(size.addScalar(.05)); this.shell.material.color.set(bad ? '#e0533d' : '#fff3c4'); this.shell.material.opacity = bad ? .38 : .16; this.shell.matrixWorldNeedsUpdate = true;
    const flat = info.slot === 'wall' || info.slot === 'window' || info.slot === 'top'; this.foot.visible = !flat; if (flat) return;
    const q = house.rect(item); this.foot.position.set((q.x + q.w / 2) * U, .035, (q.z + q.d / 2) * U); this.foot.scale.set(q.w * U, 1, q.d * U); this.foot.material.color.set(tone);
  }
  /** Cada fotograma: el rebote al soltar y la barra que sigue a la pieza. */
  tick(dt) {
    if (!this.on) return; const { stage } = this.app, item = this.item(); this.shoot();
    if (this.pop > 0 && item && !this.drag?.from) { this.pop = Math.max(0, this.pop - dt * 2.6); stage.house.place(item, Math.abs(Math.sin(this.pop * 7.5)) * this.pop * .13); }
    const bar = this.bar; if (!bar) return; bar.hidden = !item || this.tab !== 'things' || !!this.drag?.from && this.drag.moved >= 7; if (bar.hidden) return;
    const at = stage.house.spot(item), box = stage.house.piece(item.kind).box, p = new THREE.Vector3(at.x, at.y + box.max.y + .12, at.z).project(stage.camera), x = (p.x * .5 + .5) * stage.size.width, y = (-p.y * .5 + .5) * stage.size.height, w = bar.offsetWidth, tall = bar.offsetHeight, top = this.top.getBoundingClientRect().bottom + 6, low = this.panel.getBoundingClientRect().top - 8;
    bar.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, stage.size.width - w - 8))}px, ${Math.round(clamp(y - tall - 6, top, low - tall))}px)`;
  }

  // ---------- Pantalla ----------
  name(kind) { return t('thing.' + kind); }
  draw(first = false) {
    const { root } = this.app;
    if (first) { this.top = h('div', { class: 'dtop' }); this.panel = h('div', { class: 'dpanel' }); this.bar = h('div', { class: 'dbar', hidden: true }); root.replaceChildren(this.top, this.bar, this.panel); this.key = null; }
    this.head();
    const item = this.item(), key = this.held + '|' + item?.kind; if (this.bar.dataset.key !== key) { this.bar.dataset.key = key; const wall = item && ['wall', 'window'].includes(this.info[item.kind].slot); this.bar.replaceChildren(...(item ? [h('b', {}, this.name(item.kind)), !wall && h('button', { id: 'decor-turn', 'aria-label': t('decor.turn'), onclick: () => this.rotate() }, sign('turn')), h('button', { id: 'decor-store', 'aria-label': t('decor.store'), onclick: () => this.store() }, sign('store')), h('button', { id: 'decor-drop', class: 'ok', 'aria-label': t('common.ok'), onclick: () => this.hold(null) }, '✓')].filter(Boolean) : [])); }
    if (this.key !== this.tab) {
      this.key = this.tab;
      this.panel.replaceChildren(h('div', { class: 'tabs', role: 'tablist' }, TABS.map(id => h('button', { role: 'tab', id: 'decor-' + id, 'aria-selected': String(this.tab === id), onclick: () => { this.tab = id; this.held = null; this.sure = null; this.style = null; this.app.sound.play('tap'); this.mark(); this.draw(); } }, t('decor.tab.' + id)))),
        this.shelf = h('div', { class: 'dshelf' }), this.rail = h('div', { class: 'drail' })); this.rail.scrollLeft = 0;
    }
    this.strip(); this.app.stage.sinkGoal = innerWidth > innerHeight ? 0 : (this.panel.offsetHeight - this.top.offsetHeight) / 2;
  }
  head() {
    const { report } = this, wrong = this.wrong(), cost = report.cost, worth = report.worth, stars = worth ? worth.rooms.reduce((n, r) => n + r.stars, 0) : 0, gain = (worth?.charm ?? 0) - this.home.charm;
    const key = [wrong && this.why(wrong), cost, worth?.charm, stars, gain, this.undo.length > 0, this.redo.length > 0, this.dirty, this.app.state().save.wallet.seeds].join('|'); if (this.top.dataset.key === key) return; this.top.dataset.key = key;
    this.top.replaceChildren(h('div', { class: 'dline' }, h('button', { class: 'round', id: 'decor-close', 'aria-label': t('common.close'), onclick: () => this.leave() }, icon('close')),
      h('button', { class: 'round', id: 'decor-undo', disabled: !this.undo.length, 'aria-label': t('decor.undo'), onclick: () => this.step(this.undo, this.redo) }, sign('undo')), h('button', { class: 'round', id: 'decor-redo', disabled: !this.redo.length, 'aria-label': t('decor.redo'), onclick: () => this.step(this.redo, this.undo) }, sign('redo')), h('span', { class: 'grow' }),
      h('button', { class: 'primary' + (wrong ? ' off' : ''), id: 'decor-save', onclick: () => this.save() }, t(this.dirty ? 'decor.save' : 'decor.done'), cost > 0 && h('span', { class: 'cost' }, drawing('goldSeed', 20), String(cost)))),
      h('div', { class: 'dstat' + (wrong ? ' bad' : '') }, wrong ? h('span', { id: 'decor-wrong' }, this.why(wrong)) : [h('span', {}, drawing('goldSeed', 22), String(this.app.state().save.wallet.seeds)), h('span', { id: 'decor-charm' }, drawing('flower', 22), t('decor.charm', worth?.charm ?? 0), gain ? h('em', { class: gain > 0 ? 'up' : 'down' }, (gain > 0 ? '+' : '−') + Math.abs(gain)) : null), h('span', {}, '★ ' + stars)]));
  }
  strip() {
    const same = this.stripOf === this.tab + this.cat, was = same ? this.rail.scrollLeft : 0; this.stripOf = this.tab + this.cat;
    if (this.tab === 'things') {
      const kinds = Object.keys(this.info), mine = kinds.filter(k => this.left(k) > 0);
      const cats = h('div', { class: 'dcats' }, CATS.map(id => h('button', { id: 'cat-' + id, 'aria-pressed': String(this.cat === id), onclick: () => { this.cat = id; this.sure = null; this.app.sound.play('tap'); this.strip(); } }, t('decor.cat.' + id), id === 'mine' && mine.length ? h('i', {}, String(mine.length)) : null))), old = this.shelf.firstChild?.scrollLeft; this.shelf.replaceChildren(cats); cats.scrollLeft = old || 0;
      const list = this.cat === 'mine' ? mine : kinds.filter(k => this.info[k].cat === this.cat).sort((a, b) => this.info[a].level - this.info[b].level || this.info[a].price - this.info[b].price);
      this.rail.replaceChildren(...(list.length ? list.map(kind => this.card(kind)) : [h('p', { class: 'note' }, t('decor.mine.none'))]));
    } else if (this.tab === 'walls') {
      this.shelf.replaceChildren(h('p', { class: 'note' }, t('decor.how.' + WALL_NAME[this.tool]), this.tool !== '.' && this.tool !== 'd' && ' ' + t('decor.how.price', this.home.wallPrice)));
      this.rail.replaceChildren(...WALLS.map(id => h('button', { class: 'dcard tool', id: 'tool-' + WALL_NAME[id], 'aria-pressed': String(this.tool === id), onclick: () => { this.tool = id; this.app.sound.play('tap'); this.strip(); } }, h('span', { class: 'shot' }, sign(id, 44)), h('b', {}, t('decor.tool.' + WALL_NAME[id])))));
    } else {
      this.shelf.replaceChildren(h('div', { class: 'dcats' }, [[true, 'room'], [false, 'tile']].map(([whole, id]) => h('button', { id: 'brush-' + id, 'aria-pressed': String(this.whole === whole), onclick: () => { this.whole = whole; this.app.sound.play('tap'); this.mark(); this.strip(); } }, sign(id, 20), t('decor.brush.' + id)))));
      const prefix = this.tab + '.'; this.rail.replaceChildren(...this.covers().map(cover => {
        const mine = this.owns(prefix, cover), locked = cover.level > this.home.level, id = prefix + cover.id;
        return h('button', { class: 'dcard' + (locked ? ' locked' : ''), id: 'cover-' + cover.id, 'aria-pressed': String(this.style === cover.id), onclick: () => { if (locked) return this.app.toast(t('decor.locked', cover.level)); if (mine) { this.style = cover.id; this.app.sound.play('tap'); this.app.toast(t(this.whole ? 'decor.paint.room' : 'decor.paint.tile')); return this.strip(); } this.buy(id, cover.price, () => { this.style = cover.id; this.draw(); }); } },
          this.shot(this.tab + '_' + cover.id), h('b', {}, t(id)), this.tag(id, mine ? null : cover.price, locked && cover.level, 0));
      }));
    }
    this.rail.scrollLeft = was;
  }
  card(kind) {
    const info = this.info[kind], left = this.left(kind), tale = info.level >= SOUVENIR && this.app.tale(kind), locked = info.level > this.home.level && !left, spare = this.home.stock[kind] > 0 && left > 0 && !tale;
    const main = h('button', { class: 'dcard' + (locked ? ' locked' : ''), id: 'thing-' + kind, onclick: () => { if (locked) return this.app.toast(tale ? t('decor.souvenir', tale) : t('decor.locked', info.level)); left > 0 ? this.add(kind) : this.buy(kind, info.price, () => this.add(kind)); } }, this.shot(kind), h('b', {}, this.name(kind)), locked && tale ? h('span', { class: 'dtag' }, drawing('lock', 18), t('decor.tale')) : this.tag(kind, left > 0 ? null : info.price, locked && info.level, left));
    return this.cat === 'mine' && spare ? h('div', { class: 'dpair' }, main, h('button', { class: 'dsell', id: 'sell-' + kind, 'aria-label': t('decor.sell.title', this.name(kind)), onclick: () => this.sell(kind) }, drawing('goldSeed', 18), '+' + Math.floor(info.price * this.home.sellShare))) : main;
  }
  tag(id, price, level, left) {
    if (level) return h('span', { class: 'dtag' }, drawing('lock', 18), t('decor.level', level));
    if (price == null) return h('span', { class: 'dtag have' }, left ? t('decor.put', left) : t('decor.use'));
    const poor = this.app.state().save.wallet.seeds < price; return this.sure === id ? h('span', { class: 'dtag sure' }, t('decor.sure', price)) : h('span', { class: 'dtag' + (poor ? ' poor' : '') }, drawing('goldSeed', 18), String(price));
  }

  // ---------- Fotos del catálogo ----------
  shot(name) { const box = h('span', { class: 'shot' }), theme = this.app.stage.house.theme; if (this.shotsOf !== theme) { this.shots.clear(); this.shotsOf = theme; } let canvas = this.shots.get(name); if (canvas) box.append(canvas); else box.dataset.want = name; return box; }
  /** Unas pocas por fotograma, y solo las que se ven. */
  shoot() {
    const wide = innerWidth + 120, list = [...this.app.root.querySelectorAll('.shot[data-want]')].filter(node => { const q = node.getBoundingClientRect(); return q.right > -120 && q.left < wide; }).slice(0, 4); if (!list.length) return;
    const made = list.map(node => [node.dataset.want, document.createElement('canvas')]); if (!this.app.stage.snap(made)) return;
    made.forEach(([name, canvas], i) => { this.shots.set(name, canvas); delete list[i].dataset.want; list[i].append(canvas); });
  }
}
