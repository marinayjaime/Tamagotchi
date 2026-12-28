// Salir de casa: el bosque, la playa y el mercado. Escena ancha que se recorre arrastrando; la criatura pasea sola y va a lo que se le propone.
// Lo que cambia con cada historia son piezas de la propia escena (`from` y `to`); lo que toca hoy lo dice el motor.
import * as THREE from '../vendor/three.module.min.js';
import { fetchModel } from './models.js';
import { dressScene, Turning, Wheel } from './scene.js';
import { card, openCards } from './cards.js';
import { Playset, HALF } from './playset.js';
import { paint } from './paint.js';
import { GRIP } from './yard.js';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Cómo se hace cada cosa: gesto, herramienta, segundos y lo que salta. */
export const DOING = {
  look: { clip: 'Curious', time: 2.2, sound: 'tap' }, pick: { clip: 'Pick', hold: 'basket', time: 2.4, bits: ['leaf', '#8fc653'], sound: 'rustle' }, dig: { clip: 'Dig', hold: 'shovel', time: 2.8, bits: ['dust', '#c79a68'], sound: 'dig' },
  shake: { clip: 'Jump', time: 2.2, bits: ['leaf', '#a5cf6a'], sound: 'rustle', high: true }, give: { clip: 'Pick', time: 1.8, sound: 'soft' }, build: { clip: 'Hammer', hold: 'hammer', time: 3.4, bits: ['dust', '#e0c08a'], sound: 'knock' },
  light: { clip: 'Wave', time: 2, bits: ['sparkle', '#ffe58a'], sound: 'sparkle' }, feed: { clip: 'Pick', time: 2.2, bits: ['heart', '#ff8a9d'], sound: 'chirp' }, follow: { clip: 'Happy', time: 1.6, bits: ['heart', '#ff8a9d'], sound: 'chirp' },
  clean: { clip: 'Sweep', hold: 'broom', time: 3, bits: ['bubble', '#ffffff'], sound: 'brush' }, sweep: { clip: 'Sweep', hold: 'broom', time: 3, bits: ['dust', '#e8d6b4'], sound: 'brush' }, plant: { clip: 'Dig', hold: 'shovel', time: 2.8, bits: ['leaf', '#8fc653'], sound: 'sow' },
  play: { clip: 'Strum', hold: 'lute', time: 4.5, bits: ['note', '#ffd24a'], sound: 'note' }, paint: { clip: 'Paint', hold: 'brush', time: 3.4, bits: ['glow', '#ffcf45'], sound: 'brush' }, ride: { clip: 'Happy', time: 7, sound: 'chime' },
};

/** Quien necesita ayuda no aparece hasta que se le puede ayudar. */
const WAITS = new Set(['turtle']);

export class Outdoors extends Playset {
  constructor(stage, id) { super(stage, 'out', id); this.id = id; this.pan = V(0, 0, 0); this.span = null; this.path = []; this.walked = 0; this.rest = 1.5; this.steps = {}; this.states = []; this.movers = {}; this.turn = 0; this.lift = 0; this.spin = 0; this.owed = {}; this.task = null; }
  async load() {
    const { art, loader } = this.stage, entry = art.prop('out_' + this.id); if (!entry) throw new Error('falta out_' + this.id);
    const [gltf] = await Promise.all([fetchModel(entry).then(buffer => loader.parseAsync(buffer, '')), openCards(this.id, 'juego'), this.stage.loadKit()]), dressed = await dressScene(gltf, 'out_' + this.id, this.uniforms); if (this.over) return dressed.dispose();
    this.place = dressed; this.pitch = dressed.userData.plate.pitch; this.scene.add(this.place); const info = this.info = this.place.userData; this.sites = info.sites; this.scene.background.set(info.sky);
    for (const node of [...this.place.children]) if (node.userData.story) {
      const { name } = node, one = { node, ...node.userData, home: node.position.clone(), scale: node.scale.x, k: 0 }; node.visible = false; this.states.push(one); if (!name.startsWith('act_')) continue;
      // Lo que se mueve es de papel: se gira como una hoja y cambia de dibujo según hacia dónde mira.
      const key = name.slice(4), skin = one.skin = key.startsWith('wheel') ? new Wheel(key.endsWith('old') ? 'old' : 'new') : key === 'boat' ? card(name) : new Turning({ turtle_back: 'act_turtle' }[key] ?? name.replace(/_[1-9]$/, '_0')); one.scale = 1; node.add(skin); this.movers[key] = one;
      const base = this.place.children.find(other => other.name === `base_${key.endsWith('old') ? 'old' : 'new'}`); if (key.startsWith('wheel') && base) (one.base = base).visible = false;
    }
    paint.uLamps.value.forEach((lamp, i) => lamp.set(...(info.lamps[i] || [0, -50, 0, 0])));
    this.survey(); this.stand = this.roomy(0, 2.9); this.settle(); for (const [key, one] of Object.entries(this.movers)) if (one.skin.views) this.ground.anchor(one.node, { phases: () => one.skin.views }); else if (key !== 'boat' && !key.startsWith('wheel')) this.ground.anchor(one.node, { kind: one.skin.name }); this.seat(); this.pan.set(0, 0, 0); this.sync(true); this.ready = true;
  }
  /** El suelo y las tablas del muelle. */
  levels() { return [0, ...new Set((this.info.decks ?? []).map(deck => deck[4]))]; }
  close() { this.stage.yard.drop(); super.close(); this.stage.relight(); }

  // ---------- Historias ----------
  /** En qué punto está cada historia: capítulos cerrados y, detrás del punto, lo hecho del de hoy. */
  tell(stories) { for (const s of stories) this.steps[s.id] = s.state === 'locked' && WAITS.has(s.id) ? -1 : s.state === 'done' ? 90 : s.chapter + s.tasks.filter(item => item.done).length / 10; if (this.ready) this.sync(); }
  sync(first = false) {
    for (const one of this.states) {
      const step = this.steps[one.story] ?? 0, on = step >= one.from - 1e-6 && step < one.to - 1e-6; if (on === !!one.on) continue; one.on = on; if (first) { one.k = +on; this.size_(one); continue; }
      const at = this.middle(one); for (let i = 0; i < 12; i++) this.sprites.add(on ? 'sparkle' : 'dust', at.x + rand(-.4, .4), at.y + rand(-.2, .5), at.z + rand(-.2, .4), { vy: rand(.2, .7), life: rand(.6, 1.1), size: rand(.08, .16), color: on ? '#fff0a8' : '#efe0c0' });
    }
  }
  middle({ node, home }) { const g = node.geometry; if (!g) return home.clone().setY(home.y + .3); g.boundingSphere || g.computeBoundingSphere(); return node.localToWorld(g.boundingSphere.center.clone()); }
  size_(one) {
    const { node } = one, k = one.k; node.visible = k > .01; if (one.base && node.visible) one.base.visible = true; else if (one.base && !Object.values(this.movers).some(other => other.base === one.base && other.node.visible)) one.base.visible = false; if (!node.visible) return;
    // Lo que nace o se va, crece o encoge desde su propio sitio.
    const c = one.centre ??= (() => { const g = node.geometry; if (!g) return V(0, 0, 0); g.computeBoundingBox(); const b = g.boundingBox; return V((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2).multiplyScalar(one.scale); })(), pop = one.on && k < 1 ? k * (1 + .22 * Math.sin(k * Math.PI)) : k;
    if (!one.free) { node.scale.setScalar(one.scale * pop); node.position.copy(one.home).addScaledVector(c, 1 - pop); }
  }
  /** Mueve una pieza suelta: sitio, giro y tamaño respecto a su casa. */
  put({ node, skin, k: born, scale }, x, y, z, yaw = 0, k = 1, roll = 0) { node.position.set(x, y, z); node.rotation.set(0, 0, skin?.turn ? 0 : roll); node.scale.setScalar(scale * k * Math.max(.01, born)); if (skin?.turn) skin.turn(yaw); else skin?.face?.(yaw); }
  /** Lo que se mueve solo en cada historia. */
  animate(dt) {
    const t = this.clock, { movers, sites, steps } = this, go = (key, x, y, z, speed = 1.1, hop = .12) => { const one = movers[key]; if (!one?.node.visible) return; one.free = true; const p = one.p ??= V(one.home.x, one.home.y, one.home.z), dx = x - p.x, dz = z - p.z, far = Math.hypot(dx, dz), move = Math.min(far, dt * speed); if (far > .02) { p.x += dx / far * move; p.z += dz / far * move; one.yaw = Math.atan2(dx, dz); } else one.yaw = (one.yaw ?? 0) * (1 - ease(dt, 2)); p.y += (y - p.y) * ease(dt, 4); this.put(one, p.x, p.y + (far > .02 ? Math.abs(Math.sin(t * 9)) * hop : 0), p.z, one.yaw ?? 0); return far; };
    if (movers.chick) {
      const step = steps.nest ?? 0, one = movers.chick, task = Math.round((step % 1) * 10); if (step >= 4 && step < 5) { const at = sites[['log', 'rocks', 'pond', 'oak'][task]] ?? sites.oak; if (at === sites.oak) go('chick', one.home.x, one.home.y, one.home.z, 2.2, .3); else go('chick', at.stand[0] + .48, at.stand[1], at.stand[2] - .05, 1.8, .22); }
      else { one.p = null; one.free = true; this.put(one, one.home.x, one.home.y + Math.abs(Math.sin(t * 2.6)) * .035, one.home.z, .35 * Math.sin(t * .8)); }
    }
    for (const [i, key] of ['bird_0', 'bird_1'].entries()) { const one = movers[key]; if (!one?.node.visible) continue; one.free = true; const a = t * (.62 + .1 * i) + i * 2.6, r = 1.5 + .7 * i; this.put(one, -1.6 + Math.cos(a) * r * 1.7, 2.25 + .25 * Math.sin(t * 1.7 + i) + .08 * Math.abs(Math.sin(t * 11)), -1.5 + Math.sin(a) * r * .55, Math.atan2(-Math.sin(a) * 1.7, Math.cos(a) * .55), 1, .16 * Math.sin(t * 11)); }
    if (movers.turtle?.node.visible) { if ((steps.turtle ?? 0) >= .2 - 1e-6) go('turtle', sites.shore1.at[0], 0, sites.shore1.stand[2] - .35, .45, .02); else { const one = movers.turtle; one.free = true; this.put(one, one.home.x, one.home.y, one.home.z, .12 * Math.sin(t * 5) * (Math.sin(t * .9) > .4 ? 1 : .15)); } }
    if (movers.turtle_back?.node.visible) { const one = movers.turtle_back; one.free = true; const a = t * .22; this.put(one, one.home.x + Math.sin(a) * 1.1, one.home.y + .03 * Math.sin(t * 1.6), one.home.z - .5 + Math.cos(a) * .3, Math.atan2(Math.cos(a), -Math.sin(a) * .3), 1, .05 * Math.sin(t * 1.3)); }
    { const step = steps.turtle ?? 0, task = Math.round((step % 1) * 10), aim = step >= 3 && step < 4 ? [null, 'shore2', 'shore1', 'pier'][task] : null; for (let i = 0; i < 5; i++) { const one = movers['baby_' + i]; if (!one?.node.visible) continue; const at = aim && sites[aim].stand; if (at) go('baby_' + i, at[0] + .3 + (i % 3) * .25, .01, at[2] - .5 - Math.floor(i / 3) * .28 - (aim === 'pier' ? -.35 : 0), .5 + .05 * i, .05); else { one.free = true; this.put(one, one.home.x, one.home.y, one.home.z, .4 * Math.sin(t * 1.4 + i * 2)); } } }
    if (movers.boat?.node.visible) { const one = movers.boat; one.free = true; this.put(one, one.home.x, one.home.y + .05 * Math.sin(t * 1.2), one.home.z, .1 * Math.sin(t * .5), 1, .05 * Math.sin(t * 1.1)); }
    const goal = this.riding ? 1.1 : (steps.carousel ?? 0) >= 5 ? .42 : this.whirl > 0 ? .7 : 0; this.whirl = Math.max(0, (this.whirl ?? 0) - dt); this.speed = (this.speed ?? 0) + (goal - (this.speed ?? 0)) * ease(dt, 1.2); this.spin += this.speed * dt; for (const key of ['wheel', 'wheel_lit', 'wheel_old']) { const one = movers[key]; if (one?.node.visible) { one.free = true; this.put(one, one.home.x, one.home.y, one.home.z, this.spin); } }
    this.beam(dt);
  }
  /** El haz del faro: luz que da la vuelta, solo cuando ya está encendido y cae la tarde. */
  beam(dt) {
    const at = this.info.anchors.lantern, lit = at && (this.steps.lighthouse ?? 0) >= 4.1 - 1e-6 ? clamp(this.uniforms.uGlow.value * 1.2 - .2) : 0; if (!lit && !this.ray_) return;
    if (!this.ray_) {
      const g = new THREE.BufferGeometry(), v = [], a = []; for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; for (const [x0, w0, x1, w1, a0, a1] of [[.2, .1, 7.5, 1.05, .34, 0]]) for (const [x, w, k] of [[x0, w0, a0], [x1, w1, a1], [x1, -w1, a1], [x0, w0, a0], [x1, -w1, a1], [x0, -w0, a0]]) { v.push(x * s, w, 0); a.push(1, .93, .62, k); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 4)); this.ray_ = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); this.ray_.position.set(...at); this.ray_.renderOrder = 5; this.scene.add(this.ray_);
    }
    this.ray_.visible = lit > .02; this.ray_.material.opacity = lit; this.ray_.rotation.y = this.clock * .5;
  }

  // ---------- Andar ----------
  cell(x, z) { const { x0, z0, cell } = this.info.ground; return [Math.floor((x - x0) / cell), Math.floor((z - z0) / cell)]; }
  open(c, r) { const { cols, rows } = this.info.ground; return r >= 0 && r < rows.length && c >= 0 && c < cols && this.land[r * cols + c] === 1; }
  /** Suelo por el que se puede ir y volver: los huecos sin salida entre cosas no cuentan. */
  survey() {
    const { cols, rows } = this.info.ground, seen = new Uint8Array(cols * rows.length), group = new Int16Array(cols * rows.length); let best = 0, most = 0, id = 0;
    for (let i = 0; i < group.length; i++) if (!group[i] && rows[Math.floor(i / cols)][i % cols] === '.') { const todo = [i]; let n = 0; group[i] = ++id; while (todo.length) { const at = todo.pop(), c = at % cols, r = Math.floor(at / cols); n++; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + dc, z = r + dr, k = z * cols + x; if (x >= 0 && x < cols && z >= 0 && z < rows.length && !group[k] && rows[z][x] === '.') { group[k] = id; todo.push(k); } } } if (n > most) { most = n; best = id; } }
    group.forEach((g, i) => { seen[i] = g === best ? 1 : 0; }); this.land = seen;
  }
  centre(c, r) { const { x0, z0, cell } = this.info.ground; return V(x0 + (c + .5) * cell, 0, z0 + (r + .5) * cell); }
  /** Un sitio donde pararse sin quedar encima de nada: hueco a los lados y por delante. */
  roomy(x, z) {
    const [c0, r0] = this.cell(x, z), { cell } = this.info.ground, side = Math.round(.75 / cell), fore = Math.round(.5 / cell), reach = Math.round(2.2 / cell); let best = null, far = 1e9;
    for (let r = r0 - reach; r <= r0 + reach; r++) for (let c = c0 - reach; c <= c0 + reach; c++) { const d = (c - c0) ** 2 + (r - r0) ** 2; if (d >= far) continue; let ok = true; for (let i = -side; i <= side && ok; i++) for (let j = -2; j <= fore && ok; j++) ok = this.open(c + i, r + j); if (ok) { far = d; best = [c, r]; } }
    return best ? this.centre(...best) : this.nearest(x, z);
  }
  nearest(x, z) { const [c0, r0] = this.cell(x, z); let best = null, far = 1e9; for (let r = r0 - 9; r <= r0 + 9; r++) for (let c = c0 - 9; c <= c0 + 9; c++) if (this.open(c, r)) { const d = (c - c0) ** 2 + (r - r0) ** 2; if (d < far) { far = d; best = [c, r]; } } return best ? this.centre(...best) : V(x, 0, z); }
  /** Se ve de un punto al otro sin pisar nada. */
  clear(a, b) { const n = Math.ceil(a.distanceTo(b) / .07); for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); if (!this.open(...this.cell(p.x, p.z))) return false; } return true; }
  route(x, z) {
    const from = this.nearest(this.stand.x, this.stand.z), to = this.nearest(x, z), { cols, rows } = this.info.ground, id = p => { const [c, r] = this.cell(p.x, p.z); return r * cols + c; }, start = id(from), end = id(to), came = new Map([[start, -1]]), cost = new Map([[start, 0]]), open = [[0, start]], [ce, re] = [end % cols, Math.floor(end / cols)];
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [, at] = open.splice(k, 1)[0]; if (at === end) break; const c = at % cols, r = Math.floor(at / cols), base = cost.get(at);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc || !this.open(c + dc, r + dr) || dr && dc && (!this.open(c + dc, r) || !this.open(c, r + dr))) continue; const next = (r + dr) * cols + c + dc, g = base + (dr && dc ? 1.41 : 1); if (g < (cost.get(next) ?? 1e9)) { cost.set(next, g); came.set(next, at); open.push([g + Math.hypot(c + dc - ce, r + dr - re), next]); } }
    }
    if (!came.has(end)) return null; const way = []; for (let at = end; at >= 0; at = came.get(at)) way.unshift(this.centre(at % cols, Math.floor(at / cols)));
    const out = []; let a = this.stand.clone().setY(0), i = 0; while (i < way.length - 1) { let k = way.length - 1; while (k > i + 1 && !this.clear(a, way[k])) k--; out.push(a = way[k]); i = k; } return out.length ? out : [to];
  }
  /** Va a hacer algo a un sitio. `during`: cuando está a medias; `after`: al acabar. */
  go(site, act, during, after) {
    const spot = this.sites[site]; if (!spot || this.busy) return false; const way = this.route(spot.stand[0], spot.stand[2]); if (!way) return false;
    this.path = way; this.task = { site, act, look: DOING[act] ?? DOING.look, during, after, t: -1, told: false }; this.pan.set(0, 0, 0); return true;
  }
  get busy() { return !!this.task; }
  play(dt) {
    const { task } = this;
    // El tiempo de fuera es el mismo que el de casa y cambia a la vez.
    this.stage.sky.update(dt, this.stage.fx.still, this.stage.lighting.phase);
    for (const name of ['uSnow', 'uWet', 'uRain', 'uCloud', 'uMist', 'uWind']) this.uniforms[name].value = this.stage.uniforms[name].value;
    if (this.path.length) {
      const goal = this.path[0], dx = goal.x - this.stand.x, dz = goal.z - this.stand.z, far = Math.hypot(dx, dz), left = far + this.path.slice(1).reduce((sum, p, i) => sum + p.distanceTo(this.path[i]), 0), run = !!task && left > 2.2, move = Math.min(far, dt * (run ? 2.5 : 1.15));
      if (far > .001) { this.stand.x += dx / far * move; this.stand.z += dz / far * move; this.face(Math.atan2(dx, dz), dt, 9); } this.act(run ? 'Run' : 'Walk'); if (far - move < .02) this.path.shift(); this.trail(dt, run);
      if (!this.path.length) this.act('Idle');
    } else if (task) this.perform(dt, task); else this.idle(dt);
    // Sobre las tablas del muelle se anda más alto.
    const deck = this.info.decks?.find(([a, b, c, d]) => this.stand.x > a - .15 && this.stand.x < c + .15 && this.stand.z > b && this.stand.z < d - .45); this.stand.y += ((deck?.[4] ?? 0) - this.stand.y) * ease(dt, 10);
    this.animate(dt); for (const one of this.states) if (one.on ? one.k < 1 : one.k > 0) { one.k = clamp(one.k + dt * (one.on ? 2 : -3)); this.size_(one); }
  }
  face(yaw, dt, rate) { let d = yaw - this.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); this.turn += d * ease(dt, rate); }
  trail(dt, run) { this.owed.step = (this.owed.step ?? 0) + dt * (run ? 5.4 : 3); if (this.owed.step > 1) { this.owed.step = 0; this.cue('step'); if (run) this.sprites.add('dust', this.stand.x, .05, this.stand.z, { vy: .25, life: .5, size: .12, color: '#f0dfbe' }); } }
  perform(dt, task) {
    const { look } = task, spot = this.sites[task.site], hand = this.stage.shown?.hand, wheel = task.act === 'ride' && this.info.anchors.wheel; if (task.t < 0) { task.t = 0; this.act(look.clip, null, true); this.cue(look.sound); if (wheel) { this.riding = true; this.whirl = 1; } }
    task.t += dt; const part = task.t / look.time;
    if (wheel) { const a = this.spin + Math.PI / 6 + .9, on = clamp(Math.min(task.t * 2, (look.time - task.t) * 2)), x = wheel[0] + Math.sin(a) * .8, z = wheel[2] + Math.cos(a) * .8, s = spot.stand; this.stand.set(s[0] + (x - s[0]) * on, 0, s[2] + (z - s[2]) * on); this.lift = (.42 + .1 * Math.sin(this.clock * 3)) * on + Math.sin(on * Math.PI) * .3; this.turn = on > .5 ? a + Math.PI / 2 : this.turn; if (this.often('ride', 2.5, dt)) this.cue('note' + Math.floor(rand(0, 5))); }
    else this.face(Math.atan2(spot.at[0] - this.stand.x, spot.at[2] - this.stand.z) * .72, dt, 7);
    this.watch = V(...spot.at);
    if (look.hold && hand) { this.stage.yard.hold(look.hold, hand); const held = this.stage.yard.held; if (held) held.scale.setScalar(held.scale.x + ((GRIP[look.hold] || 1.4) - held.scale.x) * ease(dt, 9)); }
    if (look.bits && part > .12 && part < .92 && this.often('bits', 13, dt)) { const [kind, color] = look.bits, y = look.high ? spot.at[1] + .5 : Math.max(.12, spot.at[1] * .55); this.sprites.add(kind, spot.at[0] + rand(-.45, .45), y + rand(0, .3), spot.at[2] + rand(.1, .4), { vy: look.high ? -.2 : rand(.5, 1.2), vx: rand(-.5, .5), gravity: look.high ? .6 : kind === 'dust' || kind === 'leaf' ? 2.6 : -.2, life: rand(.7, 1.3), size: rand(.08, .16), spin: rand(-3, 3), color }); }
    if (task.t > .7 && this.often('beat', { Hammer: 2.2, Dig: 1.2, Sweep: 1.6, Strum: 2.4, Paint: 1.4 }[look.clip] ?? 0, dt)) this.cue(look.clip === 'Strum' ? 'note' + Math.floor(rand(0, 5)) : look.sound);
    if (task.site === 'carousel' && ['shake', 'play'].includes(task.act)) this.whirl = 3;
    if (part > .62 && !task.told) { task.told = true; task.during?.(); }
    if (part >= 1) { this.stage.yard.drop(); this.watch = null; this.task = null; this.lift = 0; if (wheel) { this.riding = false; this.stand.set(spot.stand[0], 0, spot.stand[2]); } this.rest = rand(2.5, 4); this.act('Happy', 'Idle', true); task.after?.(); }
  }
  /** Sin nada que hacer pasea, mira y se para donde quiere. */
  idle(dt) {
    this.rest -= dt; this.face(.25 * Math.sin(this.clock * .3), dt, 1.6); if (this.rest > 0) return; this.rest = rand(3.5, 7);
    if (Math.random() < .55) { const site = this.sites[any(Object.keys(this.sites))].stand, goal = this.roomy(site[0] + rand(-.8, .8), site[2] + rand(0, .7)), way = this.route(goal.x, goal.z); if (way) this.path = way; } else this.act(any(['LookAround', 'Curious', 'Happy', 'Gaze']), 'Idle', true);
  }
  often(key, rate, dt) { this.owed[key] = (this.owed[key] ?? 0) + rate * dt; if (this.owed[key] < 1) return false; this.owed[key] %= 1; return true; }

  // ---------- Encuadre ----------
  /** Cada sitio tiene su cielo, con la luz que haya a esa hora. */
  backdrop() { const day = this.dayTone ??= new THREE.Color(this.info.sky), { r, g, b } = paint.uLight.value, top = Math.max(1, r, g, b); this.scene.background.setRGB(day.r * r / top, day.g * g / top, day.b * b / top).lerp(this.stage.scene.background, .75 * clamp(this.uniforms.uGlow.value)); }
  weather(dt) {
    const { uRain, uSnow, uGlow } = this.uniforms, x = this.at?.p.x ?? 0; if (uRain.value > .2 && this.often('rain', 60 * uRain.value, dt)) this.sprites.add('drop', x + rand(-4, 4), 5, rand(-4, 4), { vy: -9, life: .6, size: .07, alpha: .7, color: '#cfeaff', pop: 0 });
    if (this.stage.sky?.report?.kind === 'snow' && uSnow.value > .05 && this.often('snow', 18, dt)) this.sprites.add('flake', x + rand(-4, 4), 4.4, rand(-4, 4), { vy: -.9, life: 4.6, size: .09, sway: .4, spin: .6 });
    if (this.often('air', 1.6, dt)) { const night = uGlow.value > .6; this.sprites.add('glow', x + rand(-3.5, 3.5), rand(.3, 1.8), rand(-3, 3.4), { vy: .07, life: 3, size: night ? .09 : .05, alpha: night ? .95 : .5, sway: .25, color: night ? '#fff08a' : '#fff6cf' }); }
  }
  drag(dx, dy) { const { width, height } = this.stage.size, wide = this.at?.wide ?? 6; this.pan.x -= dx / width * wide; this.pan.z -= dy / height * wide * .8; this.hold = this.clock; }
  zoom(k) { this.span = clamp((this.span ?? this.best()) * k, 3.6, this.info.wide); }
  best() { const { width, height } = this.stage.size; return width > height ? 9 : 5.6; }
  shot() {
    const wide = Math.min(this.span ?? this.best(), this.info.wide), edge = Math.max(0, this.info.wide / 2 - wide / 2); if (this.busy) this.pan.multiplyScalar(.9);
    const x = clamp(this.stand.x + this.pan.x, -edge, edge), z = clamp(this.stand.z * .5 - .35 + this.pan.z, -2.2, 1.6); this.pan.x = x - this.stand.x + (Math.abs(this.stand.x + this.pan.x) > edge ? 0 : 0); if (!this.busy && this.clock - (this.hold ?? -9) > 6) this.pan.multiplyScalar(.985);
    // El faro se mira entero cuando se trabaja en él.
    const lamp = this.info.anchors.lantern; if (lamp && this.task?.site === 'lighthouse' && !this.path.length) return { at: [clamp(lamp[0] + .9, -edge, edge), 1.7, -1.2], wide, tall: 5.6, pace: 1.7 };
    return { at: [x, .75, z], wide, tall: .1, pace: this.clock - (this.hold ?? -9) < .4 ? 14 : 2.6 };
  }
  /** Dónde cae en pantalla el aire sobre un sitio, o sobre la criatura. */
  above(site) { const at = site ? V(...this.sites[site].at) : V(this.stand.x, this.stage.fx.pet.height + .2 + this.lift, this.stand.z); return this.screen(at); }
}
export { HALF };
