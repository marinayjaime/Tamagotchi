// Salir de casa: el bosque, la playa y el mercado. Una escena ancha que se mira arrastrando; quien está en ella ocupa un sitio fijo, el que diga el motor, y nunca anda.
// Lo que cambia con cada historia son piezas de la propia escena (`from` y `to`); lo que toca hoy lo dice el motor.
import * as THREE from '../vendor/three.module.min.js';
import { fetchModel } from './models.js';
import { dressScene, Turning, Wheel } from './scene.js';
import { card, openCards } from './cards.js';
import { Playset, HALF } from './playset.js';
import { paint } from './paint.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Quien necesita ayuda no aparece hasta que se le puede ayudar. */
const WAITS = new Set(['turtle']);

export class Outdoors extends Playset {
  constructor(stage, id) { super(stage, 'out', id); this.id = id; this.pan = V(0, 0, 0); this.span = null; this.steps = {}; this.states = []; this.movers = {}; this.turn = 0; this.lift = 0; this.spin = 0; this.owed = {}; this.beat = 0; this.vignette = null; }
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
    this.survey(); this.stand = this.post(this.vignette?.spot ?? 0); this.lay(); this.settle(); for (const [key, one] of Object.entries(this.movers)) if (one.skin.views) this.ground.anchor(one.node, { phases: () => one.skin.views }); else if (key !== 'boat' && !key.startsWith('wheel')) this.ground.anchor(one.node, { kind: one.skin.name }); this.seat(); this.pan.set(0, 0, 0); this.sync(true); this.ready = true;
  }
  /** El suelo y las tablas del muelle. */
  levels() { return [0, ...new Set((this.info.decks ?? []).map(deck => deck[4]))]; }
  close() { this.stage.yard.drop(); if (this.mine) this.stage.yard.drop(this.mine); super.close(); this.stage.relight(); }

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
    const t = this.clock, { movers, steps } = this, still = (key, sway, bob = 0) => { const one = movers[key]; if (!one?.node.visible) return; one.free = true; this.put(one, one.home.x, one.home.y + bob, one.home.z, sway); };
    // Los animales de cada sitio respiran y se balancean donde los pone la lámina.
    still('chick', .35 * Math.sin(t * .8), Math.abs(Math.sin(t * 2.6)) * .02); still('turtle', .12 * Math.sin(t * 1.3)); still('turtle_back', .1 * Math.sin(t * .9), .03 * Math.sin(t * 1.6)); for (let i = 0; i < 5; i++) still('baby_' + i, .4 * Math.sin(t * 1.4 + i * 2));
    for (const [i, key] of ['bird_0', 'bird_1'].entries()) { const one = movers[key]; if (!one?.node.visible) continue; one.free = true; const a = t * (.62 + .1 * i) + i * 2.6, r = 1.5 + .7 * i; this.put(one, -1.6 + Math.cos(a) * r * 1.7, 2.25 + .25 * Math.sin(t * 1.7 + i) + .08 * Math.abs(Math.sin(t * 11)), -1.5 + Math.sin(a) * r * .55, Math.atan2(-Math.sin(a) * 1.7, Math.cos(a) * .55), 1, .16 * Math.sin(t * 11)); }
    if (movers.boat?.node.visible) { const one = movers.boat; one.free = true; this.put(one, one.home.x, one.home.y + .05 * Math.sin(t * 1.2), one.home.z, .1 * Math.sin(t * .5), 1, .05 * Math.sin(t * 1.1)); }
    const goal = (steps.carousel ?? 0) >= 5 ? .42 : 0; this.speed = (this.speed ?? 0) + (goal - (this.speed ?? 0)) * ease(dt, 1.2); this.spin += this.speed * dt; for (const key of ['wheel', 'wheel_lit', 'wheel_old']) { const one = movers[key]; if (one?.node.visible) { one.free = true; this.put(one, one.home.x, one.home.y, one.home.z, this.spin); } }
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

  // ---------- Suelo ----------
  cell(x, z) { const { x0, z0, cell } = this.info.ground; return [Math.floor((x - x0) / cell), Math.floor((z - z0) / cell)]; }
  open(c, r) { const { cols, rows } = this.info.ground; return r >= 0 && r < rows.length && c >= 0 && c < cols && this.land[r * cols + c] === 1; }
  /** Suelo despejado: los huecos sueltos entre cosas no cuentan. */
  survey() {
    const { cols, rows } = this.info.ground, seen = new Uint8Array(cols * rows.length), group = new Int16Array(cols * rows.length); let best = 0, most = 0, id = 0;
    for (let i = 0; i < group.length; i++) if (!group[i] && rows[Math.floor(i / cols)][i % cols] === '.') { const todo = [i]; let n = 0; group[i] = ++id; while (todo.length) { const at = todo.pop(), c = at % cols, r = Math.floor(at / cols); n++; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + dc, z = r + dr, k = z * cols + x; if (x >= 0 && x < cols && z >= 0 && z < rows.length && !group[k] && rows[z][x] === '.') { group[k] = id; todo.push(k); } } } if (n > most) { most = n; best = id; } }
    group.forEach((g, i) => { seen[i] = g === best ? 1 : 0; }); this.land = seen;
  }
  centre(c, r) { const { x0, z0, cell } = this.info.ground; return V(x0 + (c + .5) * cell, 0, z0 + (r + .5) * cell); }
  /** Un sitio donde ponerse sin quedar encima de nada: hueco a los lados y por delante. */
  roomy(x, z) {
    const [c0, r0] = this.cell(x, z), { cell } = this.info.ground, side = Math.round(.75 / cell), fore = Math.round(.5 / cell), reach = Math.round(2.2 / cell); let best = null, far = 1e9;
    for (let r = r0 - reach; r <= r0 + reach; r++) for (let c = c0 - reach; c <= c0 + reach; c++) { const d = (c - c0) ** 2 + (r - r0) ** 2; if (d >= far) continue; let ok = true; for (let i = -side; i <= side && ok; i++) for (let j = -2; j <= fore && ok; j++) ok = this.open(c + i, r + j); if (ok) { far = d; best = [c, r]; } }
    return best ? this.centre(...best) : this.nearest(x, z);
  }
  nearest(x, z) { const [c0, r0] = this.cell(x, z); let best = null, far = 1e9; for (let r = r0 - 9; r <= r0 + 9; r++) for (let c = c0 - 9; c <= c0 + 9; c++) if (this.open(c, r)) { const d = (c - c0) ** 2 + (r - r0) ** 2; if (d < far) { far = d; best = [c, r]; } } return best ? this.centre(...best) : V(x, 0, z); }
  /** Los sitios fijos de esta escena, siempre los mismos y a la vista: cada rato del día toca uno. */
  get posts() {
    if (this.posts_) return this.posts_; const out = [this.roomy(0, 2.9)];
    for (const { stand: [x, , z] } of Object.values(this.sites)) { const at = this.roomy(x, z + .2); if (Math.abs(at.x) < this.info.wide / 2 - 1.4 && out.every(p => p.distanceTo(at) > 1.6)) out.push(at); }
    return this.posts_ = out;
  }
  post(n) { return this.posts[n % this.posts.length].clone(); }
  /** Sobre las tablas del muelle se está más alto. */
  lay() { const deck = this.info.decks?.find(([a, b, c, d]) => this.stand.x > a - .15 && this.stand.x < c + .15 && this.stand.z > b && this.stand.z < d - .45); this.stand.y = deck?.[4] ?? 0; }
  /** En qué está la criatura aquí, según el motor. `apply` lo coloca: con la escena a la vista, solo al pasar la hoja. */
  put_(vignette) { this.vignette = vignette; if (!this.ready) return; this.stand = this.post(vignette?.spot ?? 0); this.lay(); this.beat = 0; this.left = 0; this.pan.set(0, 0, 0); this.settled = false; }
  flip(apply) { const { stage } = this; if (!this.ready || stage.veiled || stage.fx.still || stage.page.busy) return apply(); stage.onCue?.('page'); stage.page.turn(apply); }
  /** Repite su secuencia en el sitio, con lo que lleve en la mano. */
  live(dt, who, scene, act) {
    const { beats } = scene; who.left = (who.left ?? 0) - dt; if (who.left > 0 || !beats?.length) return;
    let beat = beats[who.beat++ % beats.length]; if (beat === 'cam') beat = beats[who.beat++ % beats.length]; const [clip, seconds] = beat.split(':'), length = act(clip, seconds > 0); who.left = Number(seconds) || length || 1;
  }
  play(dt) {
    // El tiempo de fuera es el mismo que el de casa y cambia a la vez.
    this.stage.sky.update(dt, this.stage.fx.still, this.stage.lighting.phase);
    for (const name of ['uSnow', 'uWet', 'uRain', 'uCloud', 'uMist', 'uWind']) this.uniforms[name].value = this.stage.uniforms[name].value;
    if (this.vignette) { this.live(dt, this, this.vignette, (clip, keep) => { this.act(clip, keep ? null : 'Idle', true); return this.stage.shown?.actions.get(clip)?.getClip().duration; }); this.stage.yard.grip(this.mine ??= {}, this.vignette.hold, this.stage.shown?.hand, dt); }
    this.face(.25 * Math.sin(this.clock * .3), dt, 1.6);
    this.animate(dt); for (const one of this.states) if (one.on ? one.k < 1 : one.k > 0) { one.k = clamp(one.k + dt * (one.on ? 2 : -3)); this.size_(one); }
  }
  face(yaw, dt, rate) { let d = yaw - this.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); this.turn += d * ease(dt, rate); }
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
    const wide = Math.min(this.span ?? this.best(), this.info.wide), edge = Math.max(0, this.info.wide / 2 - wide / 2);
    const x = clamp(this.stand.x + this.pan.x, -edge, edge), z = clamp(this.stand.z * .5 - .35 + this.pan.z, -2.2, 1.6); this.pan.x = x - this.stand.x + (Math.abs(this.stand.x + this.pan.x) > edge ? 0 : 0); if (this.clock - (this.hold ?? -9) > 6) this.pan.multiplyScalar(.985);
    return { at: [x, .75, z], wide, tall: .1, pace: this.clock - (this.hold ?? -9) < .4 ? 14 : 2.6 };
  }
  /** Dónde cae en pantalla el aire sobre un sitio, o sobre la criatura. */
  above(site) { const at = site ? V(...this.sites[site].at) : V(this.stand.x, this.stage.fx.pet.height + .2 + this.lift, this.stand.z); return this.screen(at); }
}
export { HALF };
