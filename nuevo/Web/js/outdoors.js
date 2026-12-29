// Salir de casa: el bosque, la playa y el mercado. Una escena ancha que se mira arrastrando; quien está en ella ocupa un sitio fijo, el que diga el motor, y nunca anda.
// Lo que cambia con cada historia son piezas de la propia escena (`from` y `to`); lo que toca hoy lo dice el motor.
import * as THREE from '../vendor/three.module.min.js';
import { fetchModel } from './models.js';
import { dressScene, dressSheet, SHEETS, Turning, Wheel } from './scene.js';
import { card, openCards } from './cards.js';
import { Playset, HALF } from './playset.js';
import { paint } from './paint.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Quien necesita ayuda no aparece hasta que se le puede ayudar. */
const WAITS = new Set(['turtle']);

/** Puestos elegidos sobre cada lámina, donde nada tapa a quien se pone ni queda tapado: `me`, la criatura; `by`, quien está a su lado; `eye`, hacia dónde se mira para que quepan los dos. */
export const POSTS = {
  market: SHEETS.market.posts,
  forest: [{ me: [.4, 2.7], by: [-2.3, 3.8], eye: -.95 }, { me: [-2.3, 3.8], by: [.4, 2.7], eye: -.95 }, { me: [-4, .55], by: [-2.3, 3.8], eye: -3.1 }],
  beach: [{ me: [.2, 3.6], by: [-1.9, 3], eye: -.85 }, { me: [2.3, .3], by: [.2, 3.6], eye: 1.25 }, { me: [-3.2, .6], by: [-1.6, 3.2], eye: -2.4 }, { me: [-1.9, 3], by: [.2, 3.6], eye: -.85 }]
};
/** Dónde queda lo que se puede recoger: suelo a la vista, lejos de los puestos. */
export const THINGS = { market: SHEETS.market.things, forest: [[1.9, 2.3], [2, -.6], [-.9, .4], [-4.9, 2.6]], beach: [[3.6, 3], [-.3, -1.4], [-3, 3.9], [3.7, -.4]] };

export class Outdoors extends Playset {
  constructor(stage, id) { super(stage, 'out', id); this.id = id; this.pan = V(0, 0, 0); this.span = null; this.steps = {}; this.states = []; this.movers = {}; this.turn = 0; this.lift = 0; this.spin = 0; this.owed = {}; this.beat = 0; this.vignette = null; }
  async load() {
    const { art, loader } = this.stage, sheet = SHEETS[this.id], entry = !sheet && art.prop('out_' + this.id); if (!sheet && !entry) throw new Error('falta out_' + this.id);
    const [gltf] = await Promise.all([entry && fetchModel(entry).then(buffer => loader.parseAsync(buffer, '')), openCards(...(sheet ? [] : [this.id]), 'juego'), this.stage.loadKit()]), dressed = await (sheet ? dressSheet(sheet, this.uniforms) : dressScene(gltf, 'out_' + this.id, this.uniforms)); if (this.over) return dressed.dispose();
    this.place = dressed; this.pitch = dressed.userData.plate.pitch; this.scene.add(this.place); const info = this.info = this.place.userData; this.sites = info.sites; this.scene.background.set(info.sky);
    for (const node of [...this.place.children]) if (node.userData.story) {
      const { name } = node, one = { node, ...node.userData, home: node.position.clone(), scale: node.scale.x, k: 0 }; node.visible = false; this.states.push(one); if (!name.startsWith('act_')) continue;
      // Lo que se mueve es de papel: se gira como una hoja y cambia de dibujo según hacia dónde mira.
      const key = name.slice(4), skin = one.skin = key.startsWith('wheel') ? new Wheel(key.endsWith('old') ? 'old' : 'new') : key === 'boat' ? card(name) : new Turning({ turtle_back: 'act_turtle' }[key] ?? name.replace(/_[1-9]$/, '_0')); one.scale = 1; node.add(skin); this.movers[key] = one;
      const base = this.place.children.find(other => other.name === `base_${key.endsWith('old') ? 'old' : 'new'}`); if (key.startsWith('wheel') && base) (one.base = base).visible = false;
    }
    paint.uLamps.value.forEach((lamp, i) => lamp.set(...(info.lamps[i] || [0, -50, 0, 0])));
    this.stand = this.post(this.vignette?.spot ?? 0); this.lay(); this.settle(); for (const [key, one] of Object.entries(this.movers)) if (one.skin.views) this.ground.anchor(one.node, { phases: () => one.skin.views }); else if (key !== 'boat' && !key.startsWith('wheel')) this.ground.anchor(one.node, { kind: one.skin.name }); this.seat(); this.pan.set(0, 0, 0); this.sync(true); this.ready = true;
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

  // ---------- Puestos ----------
  /** Los sitios fijos de esta escena: cada rato del día toca uno. */
  get posts() { return this.posts_ ??= POSTS[this.id].map(({ me: [x, z] }) => V(x, 0, z)); }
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
    this.place.back?.tick(dt); this.animate(dt); for (const one of this.states) if (one.on ? one.k < 1 : one.k > 0) { one.k = clamp(one.k + dt * (one.on ? 2 : -3)); this.size_(one); }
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
  /** Se toca el paisaje: 'tree' o 'water' si la lámina responde. */
  stir(x, y) {
    if (!this.ready || !this.place.back) return null; const { width, height } = this.stage.size; this.ray.setFromCamera(new THREE.Vector2(x / width * 2 - 1, 1 - y / height * 2), this.camera); const { back } = this.place, what = back.touch(this.ray.ray);
    if (what === 'tree' && !this.stage.fx.still) for (let i = 0; i < 6; i++) this.sprites.add('leaf', back.felt.x + rand(-.7, .7), back.felt.y + rand(-.25, .3), back.felt.z, { vx: rand(-.15, .15), vy: rand(-.55, -.3), drag: .1, size: rand(.10, .16), life: rand(1.8, 2.8), age: -i * .09, sway: .5, turn: rand(-1.5, 1.5), color: ['#8fa653', '#a9b85f', '#6f8a45'][i % 3] });
    return what;
  }
  drag(dx, dy) { const { width, height } = this.stage.size, wide = this.at?.wide ?? 6; this.pan.x -= dx / width * wide; this.pan.z -= dy / height * wide * .8; this.hold = this.clock; }
  zoom(k) { this.span = clamp((this.span ?? this.best()) * k, 3.6, this.info.wide); }
  best() { const { width, height } = this.stage.size; if (this.place.back) return this.info.wide; return width > height ? 9 : 5.6; }
  get eye() { return POSTS[this.id][(this.vignette?.spot ?? 0) % this.posts.length].eye; }
  shot() {
    const wide = Math.min(this.span ?? this.best(), this.info.wide), edge = Math.max(0, this.info.wide / 2 - wide / 2);
    const x = clamp(this.eye + this.pan.x, -edge, edge), z = clamp(this.stand.z * .5 - .35 + this.pan.z, -2.2, 1.6); this.pan.x = x - this.eye; if (this.clock - (this.hold ?? -9) > 6) this.pan.multiplyScalar(.985);
    return { at: [x, .75, z], wide, tall: .1, pace: this.clock - (this.hold ?? -9) < .4 ? 14 : 2.6 };
  }
  /** Dónde cae en pantalla el aire sobre un sitio, o sobre la criatura. */
  above(site) { const at = site ? V(...this.sites[site].at) : V(this.stand.x, this.stage.fx.pet.height + .2 + this.lift, this.stand.z); return this.screen(at); }
}
export { HALF };
