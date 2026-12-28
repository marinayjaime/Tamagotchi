// El cine de la presentación: un álbum con las láminas de los ocho hogares, una luz que lo recorre y la entrada, sin cortes, en el elegido.
// Dentro del hogar es la misma escena del juego. Aquí se decide por dónde va la cámara; qué hogar, linaje o nombre se elige lo guarda el motor.
import * as THREE from '../vendor/three.module.min.js';
import { worldUniforms } from './world.js';
import { Plate, sheet, glows, PITCH, YAW } from './paper.js';
import { openCards, card, blob } from './cards.js';
import { Sprites } from './fx.js';
import { paint, FOV, HALF as SLIM } from './paint.js';
import { edgeTone } from './screen.js';

const STEP = Math.PI / 4, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, smooth = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, rand = (a, b) => a + Math.random() * (b - a);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Dónde queda el huevo en su lámina, en alturas de media pantalla. */
const EGG = V(0, -.12, 0);

// Las cuatro horas del valle: horizonte, cielo alto, luz, sombra, farolillos, brillo y de dónde viene el sol.
const HOURS = [
  { low: '#ffdcc0', high: '#f4a6b4', light: '#fff0dc', shade: '#d6b3c4', lamp: .35, glow: .6, sun: [-9, 7, 8], star: 0 },
  { low: '#e4f6f2', high: '#86cdec', light: '#fffaf0', shade: '#cfc3d6', lamp: .04, glow: .3, sun: [-6, 13, 8], star: 0 },
  { low: '#ffb48c', high: '#9a72b4', light: '#ffd2ac', shade: '#b688a8', lamp: .85, glow: 1.1, sun: [9, 7, 8], star: .15 },
  { low: '#5c66ac', high: '#1f2862', light: '#a9abe2', shade: '#6f73b8', lamp: 1.5, glow: 1.5, sun: [6, 12, 8], star: 1 },
].map(h => ({ ...h, low: new THREE.Color(h.low), high: new THREE.Color(h.high), light: new THREE.Color(h.light), shade: new THREE.Color(h.shade), sun: V(...h.sun) }));
/** A qué hora luce más cada hogar en el valle. */
const BEST = { mistwood: 1, dewmeadow: 1, pearlcove: 1, starlitgrove: 2.75, cloudisles: 4.35, amberwood: 1.55, snowlantern: 1, crystaloasis: 1.2 };

// ---------- Luz y telón ----------
/** La luz que recorre el valle: un núcleo claro y dos halos. */
function buildSpark() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128; const x = canvas.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, tone] of [[0, 'rgba(255,255,255,1)'], [.10, 'rgba(255,250,222,1)'], [.17, 'rgba(255,226,140,.62)'], [.45, 'rgba(255,196,96,.18)'], [1, 'rgba(255,180,80,0)']]) g.addColorStop(at, tone);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); sprite.renderOrder = 9; sprite.visible = false; return sprite;
}

/** Telón de nubes: tapa los cambios de lugar y la carga, y se abre desde el centro. */
class Veil {
  constructor() {
    this.open = 0; this.goal = 0; this.pace = 1; this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uOpen: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uLow: { value: new THREE.Color('#ffdcc0') } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform float uOpen; uniform float uTime; uniform float uAspect; uniform vec3 uLow;
        vec2 lot(vec2 g) { return fract(sin(vec2(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)))) * 43758.5453); }
        float puff(vec2 p) { vec2 g = floor(p), f = fract(p); float m = 1.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = vec2(float(i), float(j)), o = lot(g + c); m = min(m, length(c + .15 + o * .7 - f) / (.74 + .34 * o.x)); } return m; }
        void main() { vec2 p = (vUv - .5) * vec2(uAspect, 1.) * 2.; float r = length(p); vec4 c = vec4(0.);
          for (int k = 0; k < 3; k++) { float n = float(k), b = puff(p * (2.3 - .25 * n) * (1. - .35 * uOpen) + vec2(n * 3.7 + uTime * .05 * (n - 1.), n * 1.9)); float e = r + .42 * (.62 - b) - uOpen * 2.5 - n * .17 * smoothstep(0., .1, uOpen) + .5 * (1. - smoothstep(0., .08, uOpen)), w = fwidth(e) + .002;
            vec3 tone = mix(mix(uLow, vec3(1.), .30), vec3(1., .995, .98), n * .5); tone = mix(tone, mix(uLow, vec3(1.), .55), smoothstep(.45, .95, b) * .55); c = mix(c, vec4(tone, 1.), smoothstep(-w, w, e)); }
          if (c.a < .004) discard; gl_FragColor = c; }` }));
    this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  /** Lo mueve hasta `goal` en `seconds`. */
  to(goal, seconds) { this.goal = goal; this.pace = 1 / Math.max(.01, seconds); return new Promise(done => { this.done?.(); this.done = done; if (this.open === goal) { this.done = null; done(); } }); }
  draw(renderer, dt, size, low) {
    if (this.open !== this.goal) { const way = Math.sign(this.goal - this.open); this.open = way > 0 ? Math.min(this.goal, this.open + dt * this.pace) : Math.max(this.goal, this.open - dt * this.pace); if (this.open === this.goal) { const { done } = this; this.done = null; done?.(); } }
    if (this.open >= 1) return;
    const u = this.mesh.material.uniforms, k = this.open; u.uOpen.value = this.goal > .5 ? k * k * (1.6 - .6 * k) : 1 - (1 - k) ** 1.5; u.uTime.value += dt; u.uAspect.value = size.width / size.height; u.uLow.value.copy(low);
    renderer.autoClear = false; renderer.render(this.scene, this.camera); renderer.autoClear = true;
  }
}

const NAMES = ['mistwood', 'dewmeadow', 'pearlcove', 'starlitgrove', 'cloudisles', 'amberwood', 'snowlantern', 'crystaloasis'];
/** El álbum: las láminas de los ocho hogares, a pantalla completa. Pasan solas, se eligen con el dedo o se entra en una por su puerta. */
class Album {
  constructor(stage) {
    this.stage = stage; this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 40); this.camera.position.z = 20; this.uniforms = worldUniforms(); this.uniforms.uHome.value.set(-99, 0, 0, 0); this.uniforms.uCloud.value = .25;
    this.spark = buildSpark(); this.sprites = new Sprites(this.scene, 260); this.scene.add(this.spark); this.ring = NAMES.map(name => ({ name })); this.pages = []; this.egg = null; this.hour = .9; this.low = new THREE.Color(HOURS[0].low); this.high = new THREE.Color(HOURS[0].high); this.phi = 0; this.aspect = .5; this.t = 0; this.first = 0;
    for (let i = 0; i < 3; i++) { const plate = new Plate(-20 + i, this.uniforms); this.scene.add(plate.mesh); this.pages.push({ plate, name: null, used: 0, glow: null }); }
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uK: { value: 0 }, uAspect: { value: .5 } }, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vAt; uniform float uK; uniform float uAspect; void main() { float r = length((vAt + vec2(0., .12)) * vec2(uAspect, 1.)); gl_FragColor = vec4(.10, .07, .16, uK * smoothstep(.30, 1.15, r)); }' })); this.dim.frustumCulled = false; this.dim.renderOrder = -10; this.scene.add(this.dim);
    this.nest = new THREE.Group(); this.nest.visible = false; this.scene.add(this.nest);
  }
  async load() {
    [this.book] = await Promise.all([fetch('../Art/paper/album.json').then(r => r.json()), openCards('valle'), this.want('mistwood')]);
    const nest = card('nest'), flat = Math.cos(PITCH); if (nest) { nest.scale.set(1, flat, 1); nest.position.set(0, 0, 0); this.nest.add(nest); this.nest.wide = nest.wide; }
    this.egg = await this.stage.buildEgg().catch(error => { console.error(error); return null; }); if (this.egg) { this.egg.stand(0); this.egg.root.scale.set(1.2, 1.2 * flat, 1); this.egg.root.position.set(0, .22, .5); this.nest.add(this.egg.root); }
  }
  /** Pide una lámina con tiempo; al entrar ya está. */
  want(name) { return (this.sheets ??= new Map()).get(name) ?? (this.sheets.set(name, sheet(`../Art/paper/garden_${name}.webp`).then(map => (this.ready ??= new Map()).set(name, map) && map)), this.sheets.get(name)); }
  /** Una hoja libre con esa lámina, o nada si aún no ha llegado. */
  page(name) {
    let page = this.pages.find(p => p.name === name); if (!page) { const map = this.ready?.get(name); if (!map) { this.want(name); return null; } page = this.pages.reduce((a, b) => a.used <= b.used ? a : b); if (page.glow) { page.glow.removeFromParent(); page.glow.geometry.dispose(); page.glow.material.dispose(); page.glow = null; }
      page.name = name; page.plate.show(map); const info = this.book?.[name]; if (info?.glow.length) { const { width, height } = map.image; page.glow = glows(info.glow.map(([x, y, r]) => [x / height, -y / height, r / height, 1]), this.uniforms, true); page.glow.renderOrder = page.plate.mesh.renderOrder; page.size = [width, height]; this.scene.add(page.glow); } page.size = [map.image.width, map.image.height]; }
    page.used = ++this.first; return page;
  }
  /** Coloca una hoja: el punto `u, v` de la lámina (de 0 a 1) en el centro de lo que dejan libre los textos, a `zoom` veces lo justo para llenar la pantalla. `x`: corrida de lado, en pantallas. */
  put(page, u, v, zoom, show, x = 0, order = 0) {
    const [w, h] = page.size, a = this.aspect, H = Math.max(2, 2 * a * h / w) * zoom, W = H * w / h, { x: rx, y: ry } = this.room, cx = (rx - .5) * 2 * a, cy = (.5 - ry) * 2;
    let left = cx - u * W, top = cy + v * H; left = Math.min(-a, Math.max(a - W, left)); top = Math.max(1, Math.min(H - 1, top)); left += x * (2 * a + .05);
    const m = page.plate.mesh; m.visible = show > .003; m.rotation.set(0, 0, 0); m.position.set(left, top, 0); m.scale.set(W, H, 1); m.renderOrder = -20 + order; page.plate.material.uniforms.uShow.value = show; page.on = true;
    if (page.glow) { page.glow.visible = show > .5; page.glow.position.set(left, top, .1); page.glow.scale.setScalar(H); page.glow.renderOrder = -19.5 + order; page.glow.material.uniforms.uK.value = show; }
  }
  /** Las horas solo corren hacia delante, salvo un paso corto. */
  clockTo(goal, dt, rate) { let d = ((goal - this.hour) % 4 + 4) % 4; if (d > 3.3) d -= 4; this.hour = (this.hour + clamp(d, -rate * dt, rate * dt) + 4) % 4; }
  update(dt, time, order) {
    const { uniforms: u, stage } = this, size = stage.size, a = this.aspect = size.width / size.height; this.camera.left = -a; this.camera.right = a; this.camera.updateProjectionMatrix(); u.uTime.value = time; u.uWind.value = 1.1; this.dim.material.uniforms.uAspect.value = a;
    this.clockTo(order.hour, dt, order.pace ?? .9); const i = Math.floor(this.hour) % 4, k = smooth(this.hour - Math.floor(this.hour)), from = HOURS[i], to = HOURS[(i + 1) % 4], at = name => mix(from[name], to[name], k);
    paint.uLight.value.copy(from.light).lerp(to.light, k); paint.uShade.value.copy(from.shade).lerp(to.shade, k); this.low.copy(from.low).lerp(to.low, k); this.high.copy(from.high).lerp(to.high, k); u.uSky.value.copy(this.low).convertLinearToSRGB(); u.uLamp.value = paint.uLampOn.value = at('lamp'); edgeTone('#' + this.low.getHexString());
    ['x', 'y', 'z', 'w'].forEach((axis, n) => { u.uTurn.value[axis] += ((order.turn?.[n] ?? 0) - u.uTurn.value[axis]) * Math.min(1, dt * 2.4); }); u.uSnow.value += ((order.turn?.[3] ?? 0) * .8 - u.uSnow.value) * Math.min(1, dt * 1.6);
    for (const page of this.pages) page.on = false; const d = this.dim.material.uniforms.uK; d.value += ((order.nest ? .82 : 0) - d.value) * Math.min(1, dt * 2.5); this.nest.visible = !!order.nest;
    if (order.isle !== undefined) this.browse(order); else this.leaf(dt, time, order);
    for (const page of this.pages) if (!page.on) { page.plate.mesh.visible = false; if (page.glow) page.glow.visible = false; }
    if (this.nest.visible) { const s = Math.min(1.25 * a, .8) / (this.nest.wide || 1.6); this.nest.scale.set(s, s, 1); this.nest.position.set((this.room.x - .5) * 2 * a, EGG.y + (.5 - this.room.y) * 2 + .008 * Math.sin(time * .9), 1); }
    this.sprites.uniforms.uScale.value = 10 * size.height * stage.renderer.getPixelRatio(); this.sprites.update(dt); const falls = order.turn;
    if (Math.random() < dt * 6) this.sprites.add(falls?.[3] > .5 ? 'flake' : falls?.[2] > .5 ? 'leaf' : falls?.[0] > .5 ? 'petal' : 'sparkle', rand(-a, a), rand(-.6, 1.05), 2, { vx: rand(.02, .10), vy: falls ? rand(-.22, -.10) : rand(-.02, .04), size: rand(.018, .04), life: rand(2.4, 4.6), sway: .12, spin: rand(-1, 1), alpha: .9, color: falls?.[3] > .5 ? '#ffffff' : falls?.[2] > .5 ? ['#f0a043', '#d9632c', '#e8c04a'][Math.floor(rand(0, 3))] : falls?.[0] > .5 ? '#ffc3d3' : '#fff3c4', pop: .4 });
    if (this.egg) { this.egg.mixer.update(dt); this.egg.warmth = Math.max(order.lit ? .55 + .25 * Math.sin(time * 2.2) : 0, (this.egg.warmth || 0) - dt * .5); this.egg.material.emissiveIntensity += (.03 + this.egg.warmth * .55 - this.egg.material.emissiveIntensity) * Math.min(1, dt * 4); }
  }
  /** Las láminas pasan solas: cada una se acerca despacio y se funde con la siguiente. */
  leaf(dt, time, order) {
    const { tour, every = 8 } = order; this.at ??= 0; const same = this.tour === tour; if (!same) { this.tour = tour; const now = tour.indexOf(this.now); this.at = now < 0 ? -1 : now; if (now < 0) this.t = every; }
    const next = tour[(this.at + 1 + tour.length) % tour.length]; this.want(next); if (this.t >= every && (tour.length > 1 || this.at < 0) && this.ready?.has(next)) { this.before = this.now && this.now !== next ? { name: this.now, t: this.t } : null; this.at = (this.at + 1) % tour.length; this.now = next; this.t = 0; }
    this.t += dt; const show = this.before ? smooth(this.t / 1.5) : 1, pose = (name, t) => { const n = NAMES.indexOf(name), k = Math.min(1, t / (every + 1.5)), side = n % 2 ? 1 : -1; return order.nest ? [.5, .8, 1.5 + .1 * k] : [.5 + side * mix(.16, -.10, k), mix(.42, .56, k), 1.04 + .16 * (n % 3 ? k : 1 - k)]; };
    if (this.before && show < 1) { const old = this.page(this.before.name); if (old) this.put(old, ...pose(this.before.name, this.before.t += dt), 1, 0, 0); } else this.before = null;
    const page = this.now && this.page(this.now); if (page) this.put(page, ...pose(this.now, this.t), show, 0, 1);
  }
  /** Las láminas en fila, para elegir: la de delante y las que asoman a los lados. */
  browse(order) {
    const { dive = 0 } = order, near = -this.phi / STEP, n0 = Math.round(near); this.now = NAMES[((n0 % 8) + 8) % 8]; this.t = 0; this.before = null; this.tour = null;
    for (const n of [n0, n0 + (near > n0 ? 1 : -1)]) { const name = NAMES[((n % 8) + 8) % 8], x = n - near; this.want(name); if (Math.abs(x) >= 1 && n !== n0) continue; const page = this.page(name); if (!page) continue; const door = this.book?.[name].door ?? [561, 500], k = n === n0 ? smooth(dive) : 0; this.put(page, mix(.5, door[0] / page.size[0], k), mix(.47, (door[1] - 90) / page.size[1], k), mix(1, 5.5, k ** 1.6), 1, x, n === n0 ? 1 : 0); }
    this.want(NAMES[(((n0 + 1) % 8) + 8) % 8]); this.want(NAMES[(((n0 - 1) % 8) + 8) % 8]);
  }
  warm() { const action = this.egg?.actions.Warm; if (!action) return; action.reset().setEffectiveWeight(1).fadeIn(.15).play(); const p = this.nest.position; for (let i = 0; i < 26; i++) this.sprites.add(i % 3 ? 'sparkle' : 'heart', p.x + rand(-.14, .14), p.y + rand(.1, .4), 3, { vx: rand(-.12, .12), vy: rand(.06, .26), size: rand(.03, .06), life: rand(.9, 1.8), age: -Math.random() * .5, color: ['#ffe9a8', '#fff6dc', '#ffc9b8'][i % 3], pop: .25, fade: .6 }); }
  drop() {
    for (const { plate, glow } of this.pages) { plate.mesh.geometry.dispose(); plate.material.dispose(); if (glow) { glow.geometry.dispose(); glow.material.dispose(); } } this.sheets?.clear(); this.egg?.dispose?.(); this.spark.material.map.dispose(); this.spark.material.dispose(); this.sprites.uniforms.uAtlas.value.dispose?.();
  }
}

/** Una cría en el jardín, con su mirada, su parpadeo y su inercia de siempre. */
class Actor {
  constructor(stage, record, spot, delay) {
    this.stage = stage; this.record = record; this.home = spot.clone(); this.at = spot.clone(); this.goal = spot.clone(); this.grown = 0; this.size = 1; this.want = 1; this.delay = delay; this.time = Math.random() * 2; this.blink = rand(1, 4); this.clip = 'Idle'; this.loops = true; this.yaw = 0;
    this.who = { petHolder: new THREE.Group(), gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 }, mood: ['open', 'smile'] };
    this.who.petHolder.add(record.root); stage.scene.add(this.who.petHolder); this.base = stage.presence(record);
  }
  play(clip, loops = false) { if (!this.record.actions.has(clip)) return; this.clip = clip; this.loops = loops; this.time = 0; this.record.actions.get(clip).reset(); this.record.current = this.record.current === this.record.actions.get(clip) ? null : this.record.current; }
  get done() { return this.gone && this.grown <= .001; }
  update(dt) {
    if ((this.delay -= dt) > 0) { this.who.petHolder.visible = false; return; }
    const holder = this.who.petHolder, still = this.stage.fx.still; holder.visible = true;
    this.grown = clamp(this.grown + dt * (this.gone ? -2.6 : 2.2)); const pop = this.gone ? this.grown : this.grown * (1 + .3 * Math.sin(this.grown * Math.PI)); this.size += (this.want - this.size) * Math.min(1, dt * 5);
    const away = this.at.distanceTo(this.goal), length = this.record.actions.get(this.clip)?.getClip().duration ?? 1;
    if (away > .03 && this.record.actions.has('Walk')) { if (this.clip !== 'Walk') { this.after = this.after || (this.loops ? null : this.clip); this.play('Walk', true); } this.at.add(V(0, 0, 0).copy(this.goal).sub(this.at).setLength(Math.min(away, dt * 1.1))); this.yaw = Math.atan2(this.goal.x - this.at.x, this.goal.z - this.at.z) * (away > .12 ? 1 : 0); }
    else { if (this.clip === 'Walk') { this.play(this.after || 'Idle', !this.after); this.after = null; } this.yaw = this.face || 0; }
    this.time += dt; if (!this.loops && this.time > length) this.play('Idle', true);
    let d = wrap(this.yaw - holder.rotation.y); holder.rotation.y += d * Math.min(1, dt * 7);
    const q = clamp(this.who.spring.q || 0, -.12, .12), s = this.base * this.size * Math.max(.002, pop); holder.position.copy(this.at); holder.scale.set(s * (1 + q * .5), s * (1 - q), s * (1 + q * .5));
    this.blink -= dt; if (this.blink < -.13) this.blink = rand(2, 5);
    this.stage.follow(this.record, this.clip, this.time, this.loops, this.blink < 0 && !still, dt, this.who);
    holder.updateMatrixWorld(true); (this.top ??= V(0, 0, 0)).set(this.at.x, this.at.y + this.record.height * s, this.at.z);
    const dark = this.record.dress.shared.uDark; dark.value += ((this.stage.lighting.phase === 'night' ? 1 : 0) - dark.value) * Math.min(1, dt * 2);
  }
  remove() { this.who.petHolder.removeFromParent(); this.record.dress.dispose(); this.stage.discard(this.record.root); }
}

// ---------- Planos ----------
// Cada plano dice, en cada instante, qué mira la cámara (`at`), desde dónde (`yaw`, `pitch`) y cuánto tiene que caber a lo ancho y a lo alto.
// Las del álbum no llevan cámara. En el hogar se mira siempre como en el juego: de frente en el jardín y a escuadra en la casa.
const SHOTS = {
  cast: (t, c) => { const k = 1 - Math.exp(-t * 1.1), p = c.spot; return { at: [p.x, mix(1.2, .42, k), p.z + mix(-2.4, .1, k)], span: mix(9, 3.1, k), tall: mix(9, 1.7, k) }; },
  name: (t, c) => { const p = c.lead?.at || c.spot; return { at: [p.x, .42, p.z], span: 1.9, tall: 1.35 }; },
  dusk: (t, c) => { const m = c.stage.heart; return { at: [m.x, m.y, m.z], yaw: c.stage.corner * YAW, span: c.stage.far * .98, tall: 5 }; },
  egg: (t, c) => { const p = c.bed, k = smooth((t - .4) / 3), m = c.stage.heart; return { at: [mix(m.x, p.x, k), mix(m.y, p.y + .22, k), mix(m.z, p.z, k)], yaw: c.stage.corner * YAW, span: mix(c.stage.far * .98, 2.9, k) - .3 * smooth((t - 4) / 6), tall: mix(5, 1.9, k) }; },
};
const LOT = new Set(['cast', 'name', 'dusk', 'egg']), PHASE = { cast: 'day', name: 'day', dusk: 'dusk', egg: 'dusk' }, PLACE = { cast: 'garden', name: 'garden', dusk: 'home', egg: 'home' };
/** Por dónde pasea el álbum en cada parte del relato. */
const TOURS = { cover: ['mistwood', 'pearlcove', 'starlitgrove', 'dewmeadow', 'snowlantern', 'crystaloasis', 'amberwood', 'cloudisles'], valley: ['dewmeadow', 'mistwood', 'amberwood', 'snowlantern'], nest: ['starlitgrove'], above: ['pearlcove', 'mistwood', 'crystaloasis', 'cloudisles', 'snowlantern', 'amberwood', 'dewmeadow', 'starlitgrove'] };

export class Cine {
  constructor(stage) {
    this.stage = stage; this.veil = new Veil(); this.valley = null; this.set = null; this.shot = 'cover'; this.since = 0; this.clock = 0; this.mixing = 1; this.takes = 2.2; this.cam = null; this.old = null; this.room = { x: .5, y: .5, w: 1, h: 1 }; this.roomNow = { ...this.room };
    this.sparkAt = V(0, 2, 0); this.index = 0; this.phiGoal = null; this.spin = 0; this.biome = null; this.actors = []; this.lead = null; this.spot = V(0, 0, 4.2); this.yaw = 0; this.bed = V(-2.8, .4, -3); this.trail = 0; this.busy = Promise.resolve(); this.low = new THREE.Color('#ffdcc0').convertLinearToSRGB(); this.failed = false;
  }
  get still() { return document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /** Pasa a un plano. Se resuelve cuando la cámara ya está donde toca; si hay que cambiar de lugar, se tapa con nubes y se carga mientras. */
  show(shot, { biome = null, forms = null, lead = null, takes = 2.4 } = {}) {
    if (this.shot === shot && this.asked === shot + biome) return this.busy;
    this.asked = shot + biome; const token = this.token = {}; this.wanted = shot;
    return this.busy = (async () => {
      const lot = LOT.has(shot), fast = this.still;
      if (lot && (this.set !== 'lot' || this.stage.trial !== biome && biome)) {
        if (this.set === 'valley' && !fast) { this.dove = true; this.cut('dive', .35); this.onCue?.('rise'); }
        await this.veil.to(0, this.set ? fast ? .01 : 1.0 : .01); if (this.token !== token) return;
        this.empty(); try { await this.stage.premiere(biome); this.biome = biome; this.failed = false; } catch (error) { console.error(error); this.failed = true; }
        if (this.token !== token) return;
        this.set = this.failed ? this.set || 'valley' : 'lot'; if (this.set === 'lot') { this.stage.enter(PLACE[shot]); this.findSpot(); this.stage.applyLighting(true); this.cam = null; }
      } else if (!lot && this.set !== 'valley') {
        await this.veil.to(0, this.set ? fast ? .01 : .8 : .01); if (this.token !== token) return;
        if (!this.valley) { const valley = this.valley = new Album(this.stage); try { await valley.load(); } catch (error) { console.error(error); this.failed = true; } if (this.token !== token && this.over) return; }
        this.empty(); this.set = 'valley'; this.cam = null;
      }
      else if (lot && this.stage.place !== PLACE[shot]) { await new Promise(done => { const go = () => { this.stage.enter(PLACE[shot]); this.cam = null; this.mixing = 1; done(); }; if (fast || this.stage.page.busy) go(); else { this.onCue?.('page'); this.stage.page.turn(go, .45); } }); }
      if (this.token !== token) return;
      if (lead) this.picked = lead; if (forms) this.cast(forms); if (lead) this.choose(lead, shot === 'cast');
      this.cut(shot, fast ? .01 : takes); if (lot) this.stage.setLighting(PHASE[shot], true, true);
      if (shot === 'nest') this.landing = 0; if (shot === 'dusk') this.lead?.play('Sit', true); if (shot === 'egg') this.toEgg();
      if (this.veil.goal < 1) this.veil.to(1, fast ? .01 : 1.7);
    })();
  }
  cut(shot, takes) { this.old = this.cam ? { ...this.cam } : null; this.mixing = this.old ? 0 : 1; this.takes = takes; this.shot = shot; this.since = 0; }

  // ---------- Elegir hogar ----------
  face(index, now = false) { this.index = index; const goal = -index * STEP; if (this.valley) { this.phiGoal = this.valley.phi + wrap(goal - this.valley.phi); if (now) this.valley.phi = this.phiGoal; } else this.phiGoal = goal; }
  drag(dx) { if (!this.valley || this.shot !== 'isle') return; const by = dx / this.stage.size.width * STEP; this.valley.phi += by; this.spin = mix(this.spin, by, .5); this.phiGoal = null; }
  /** Suelta el valle: se para en la isla más cercana, contando el impulso. */
  release() { if (this.phiGoal !== null || !this.valley) return this.index; const n = Math.round(-(this.valley.phi + this.spin * 9) / STEP), before = this.index; this.spin = 0; this.index = ((n % 8) + 8) % 8; this.phiGoal = -n * STEP; if (Math.abs(this.phiGoal - this.valley.phi) > STEP * 1.4 && this.index === before) this.phiGoal = this.valley.phi + wrap(this.phiGoal - this.valley.phi); return this.index; }

  // ---------- Las crías ----------
  /** Un claro del jardín donde quepan las tres, delante de la puerta. */
  findSpot() {
    const g = this.stage.world?.info.ground, anchor = this.stage.fx.anchor, door = anchor.exit || V(0, 0, 2.5), near = V(door.x, 0, door.z + .5), open = (x, z) => { const c = Math.floor((x - g.x0) / g.cell), r = Math.floor((z - g.z0) / g.cell); return c >= 0 && c < g.cols && g.free[r * g.cols + c] === '1'; }; let best = null;
    for (let z = near.z - .6; z <= near.z + 1.6; z += .1) for (let x = near.x - 1.4; x <= near.x + 1.41; x += .1) { let far = Math.abs(x - near.x) * .6 + Math.abs(z - near.z) * .5; for (let u = -1.1; u <= 1.11; u += .2) for (const v of [-.1, .15, .4]) if (!open(x + u, z + v)) far += .22; if (!best || far < best.far) best = { x, z, far }; }
    this.spot.set(best.x, .02, best.z); this.yaw = 0; this.bed.copy(anchor.bed || this.bed);
  }
  cast(forms) {
    const alone = this.wanted !== 'cast', need = forms.map((f, i) => ({ ...f, i })).filter(f => (!alone || f.id === this.picked) && !this.actors.some(actor => actor.id === f.id)), { stage } = this, token = this.castToken ??= {};
    if (!alone) for (const actor of this.actors) actor.gone = false;
    this.casting = Promise.all(need.map(async ({ id, form, i }) => {
      const record = await stage.raise(form); if (this.castToken !== token || this.actors.some(actor => actor.id === id)) { record.dress.dispose(); stage.discard(record.root); return; }
      const actor = new Actor(stage, record, V(this.spot.x + (i - 1) * .86 * Math.cos(this.yaw), this.spot.y, this.spot.z - (i - 1) * .86 * Math.sin(this.yaw)), .35 + i * .28); actor.id = id; actor.face = this.yaw + (1 - i) * .16; this.actors.push(actor); actor.play(['Wave', 'Jump', 'Happy'][i]); if (this.picked === id) this.choose(id);
    })).then(() => this.onCast?.()).catch(error => console.error(error));
  }
  /** La elegida da un paso al frente y las otras la miran. Con `alone`, se despiden. */
  choose(id, greet = false) {
    const changed = this.picked !== id || greet; this.picked = id; const alone = this.wanted !== 'cast';
    for (const actor of this.actors) { const mine = actor.id === id; if (mine) this.lead = actor; actor.want = mine ? 1.12 : .92; actor.goal.copy(alone && mine ? this.spot : actor.home).add(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(alone ? 0 : mine ? .42 : -.12)); if (alone && !mine) actor.gone = true; if (!alone) actor.gone = false; if (mine && changed) { actor.after = this.next = this.next === 'Happy' ? 'Dance' : this.next === 'Dance' ? 'Wave' : 'Happy'; if (actor.at.distanceTo(actor.goal) < .05) actor.play(actor.after), actor.after = null; if (actor.top) { this.stage.fx.hearts(actor.at.x, .7, actor.at.z, 5, .3); this.stage.fx.sparkles(actor.at.x, .4, actor.at.z, 10, .4); } } }
    if (this.lead) for (const actor of this.actors) if (actor !== this.lead) actor.watch = this.lead;
  }
  /** Al escribir su nombre, responde. */
  react(filled) { const actor = this.lead; if (!actor || this.clock - (this.reacted || 0) < .55) return; this.reacted = this.clock; actor.play(filled ? ['Jump', 'Happy', 'Wave', 'Curious'][this.times = ((this.times ?? -1) + 1) % 4] : 'Curious'); if (filled) this.stage.fx.notes(actor.at.x, .75, actor.at.z, 1); }
  /** La cría vuelve a ser luz, entra en casa y se posa en el huevo. */
  toEgg() { this.flight = { t: 0, from: V(0, .5, 1.1), sent: false }; if (this.lead) { this.lead.play('Happy'); this.lead.leaving = 1.0; } }
  empty() { this.picked = null; this.castToken = null; for (const actor of this.actors) actor.remove(); this.actors = []; this.lead = null; }
  /** Dónde queda en pantalla cada cría: ahí van sus nombres. */
  marks() { const { width, height } = this.stage.size; return this.actors.map(actor => { const p = V(actor.at.x, actor.at.y - .06, actor.at.z + .1).project(this.stage.camera); return { id: actor.id, x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height, shown: actor.grown > .6 && !actor.gone && this.set === 'lot' && this.veil.open > .6 }; }); }
  /** Qué cría hay bajo el dedo. */
  hit(x, y) { const { width, height } = this.stage.size; let best = null; for (const actor of this.actors) { if (!actor.top || actor.gone) continue; const p = V(actor.at.x, (actor.at.y + actor.top.y) / 2, actor.at.z).project(this.stage.camera), d = Math.hypot((p.x + 1) / 2 * width - x, (1 - p.y) / 2 * height - y); if (d < 90 && (!best || d < best.d)) best = { d, id: actor.id }; } return best?.id ?? null; }

  // ---------- Fotograma ----------
  order() {
    const t = this.since, isle = this.valley?.ring?.[this.index], tour = TOURS[this.shot];
    switch (this.shot === 'dive' ? 'isle' : this.shot) {
      case 'valley': { const s = t / 6.5, w = [0, 1, 2, 3].map(i => +(Math.floor(s) % 4 === i)); return { tour, every: 6.5, hour: [.9, 1.1, 1.7, 1.2][Math.floor(s) % 4], pace: 1.2, turn: [w[0], w[1], w[2], w[3]], spark: true }; }
      case 'nest': return { tour, hour: 2.85, pace: 1.3, nest: true, spark: this.landing < 1, lit: this.landing >= 1 };
      case 'above': return { tour, every: 4.2, hour: .9, pace: 1.0 };
      case 'isle': return { isle: this.index, dive: this.shot === 'dive' ? clamp(t / 1.05) : 0, hour: BEST[isle?.name] ?? 1, pace: 1.6 };
      default: return { tour: tour ?? TOURS.cover, every: 9, hour: .95, pace: .5, spark: true };
    }
  }
  sparkle(dt, time, on, scene, sprites) {
    const spark = this.valley?.spark || (this.ownSpark ??= buildSpark()); if (spark.parent !== scene) scene.add(spark);
    spark.visible = on; if (!on) return; spark.position.copy(this.sparkAt); const flat = scene === this.valley?.scene, s = flat ? .24 : 1; spark.scale.setScalar(s * (1.15 + .14 * Math.sin(time * 7)));
    this.trail += dt * 34; while (this.trail > 1) { this.trail -= 1; const p = this.sparkAt; sprites.add('sparkle', p.x + rand(-.1, .1) * s, p.y + rand(-.1, .1) * s, p.z + rand(-.1, .1), { vx: rand(-.12, .12) * s, vy: rand(-.28, .06) * s, size: rand(.05, .15) * (flat ? .34 : 1), life: rand(.6, 1.6), color: ['#ffe08a', '#fff3c9', '#ffd0a0'][Math.floor(rand(0, 3))], pop: .1, fade: .8, spin: rand(-2, 2) }); }
  }
  tick(dt, time) {
    const { stage } = this, { renderer, camera, size } = stage; this.clock += dt; this.since += dt; const t = this.still ? 6 : this.since;
    stage.petHolder.visible = stage.guest.petHolder.visible = false; this.onFrame?.(dt);
    if (this.set !== 'lot') {
      const r = this.roomNow, quick = this.still ? 1 : Math.min(1, dt * 3.2); for (const key in r) r[key] += (this.room[key] - r[key]) * quick;
      if (this.set === 'valley') this.playValley(dt, t); if (this.set === 'valley' && (this.veil.open > 0 || this.veil.goal > 0)) renderer.render(this.valley.scene, this.valley.camera); else renderer.clear();
      this.veil.draw(renderer, dt, size, this.low); stage.measure(time); return;
    }
    this.playLot(dt, time);
    // Encuadre: lo que mira queda en el centro de lo que dejan libre los textos.
    const goal = { yaw: 0, pitch: PITCH, ...SHOTS[LOT.has(this.shot) ? this.shot : 'cast'](t, this) }; goal.at = V(...goal.at); goal.room = this.room;
    if (this.mixing < 1) this.mixing = Math.min(1, this.mixing + dt / this.takes); const k = smooth(this.mixing), o = this.old, now = this.cam = o && k < 1 ? { at: o.at.clone().lerp(goal.at, k), yaw: mix(o.yaw, goal.yaw, k), pitch: mix(o.pitch, goal.pitch, k), span: Math.exp(mix(Math.log(o.span), Math.log(goal.span), k)), tall: Math.exp(mix(Math.log(o.tall), Math.log(goal.tall), k)) } : goal;
    const r = this.roomNow, quick = this.still ? 1 : Math.min(1, dt * 3.2); for (const key in r) r[key] += (this.room[key] - r[key]) * quick;
    camera.fov = FOV; const HALF = this.half = SLIM, place = stage.place, out = place !== 'home', tallest = out ? stage.paper.room(place, camera.aspect) / 2 / HALF : 1e9;
    const distance = Math.min(tallest, Math.max(now.span / (2 * HALF * camera.aspect * r.w), now.tall / (2 * HALF * r.h))), flat = Math.cos(now.pitch) * distance; this.offset = { x: size.width * (.5 - r.x), y: size.height * (.5 - r.y) };
    if (out) { const tall = distance * 2 * HALF, ox = this.offset.x / size.height * tall; now.at.x += ox; stage.paper.leash(place, now.at, tall * camera.aspect, tall, this.offset.y / size.height * tall, distance); now.at.x -= ox; stage.sky.goOut(now.at); }
    camera.position.set(now.at.x + Math.sin(now.yaw) * flat, now.at.y + Math.sin(now.pitch) * distance, now.at.z + Math.cos(now.yaw) * flat);
    camera.near = distance * .4; camera.far = distance + 110; camera.lookAt(now.at); camera.setViewOffset(size.width, size.height, this.offset.x, this.offset.y, size.width, size.height); camera.updateMatrixWorld(true); this.distance = distance;
    if (this.veil.open > 0 || this.veil.goal > 0) { if (!out) stage.house.open(now.yaw); renderer.render(stage.scene, camera); stage.page.draw(renderer, dt, camera.aspect); } else renderer.clear();
    this.veil.draw(renderer, dt, size, this.low); stage.measure(time);
  }
  playValley(dt, t) {
    const { valley } = this, order = this.order(); valley.time = (valley.time || 0) + (this.still ? 0 : dt); valley.room = this.roomNow;
    if ((this.shot === 'isle' || this.shot === 'dive') && this.phiGoal !== null) valley.phi += (this.phiGoal - valley.phi) * (this.still ? 1 : Math.min(1, dt * 7));
    // Por dónde va la luz: de lado a lado de la lámina y, al final, al huevo.
    const time = valley.time, p = this.sparkAt, a = valley.aspect; let at;
    if (this.shot === 'nest') { this.landing = Math.min(1, (this.landing || 0) + dt / 3.4); const k = smooth(this.landing), turn = this.clock * 2.6, wide = (1 - k) * .6 * a, n = valley.nest.position; at = V(n.x + Math.sin(turn) * wide, n.y + .3 + (1 - k) * .5 + .1 * Math.cos(turn) * (1 - k), 4); if (this.landing >= 1 && !this.landed) { this.landed = true; valley.warm(); this.onCue?.('sparkle'); } }
    else { this.landed = false; at = V(Math.sin(time * .62) * .72 * a, .15 + .42 * Math.sin(time * .53 + 1) + .10 * Math.sin(time * 1.13), 4); }
    p.lerp(at, Math.min(1, dt * (this.shot === 'nest' ? 5 : 2.4)));
    valley.update(dt, time, order); this.sparkle(dt, time, !!order.spark, valley.scene, valley.sprites); this.low.copy(valley.uniforms.uSky.value);
  }
  playLot(dt, time) {
    const { stage } = this, dark = stage.lighting.phase !== 'day'; if (stage.egg) stage.tickEgg(dt, time);
    for (const actor of [...this.actors]) {
      if (actor.leaving !== undefined && (actor.leaving -= dt) < 0 && !actor.gone) { actor.gone = true; stage.fx.sparkles(actor.at.x, .5, actor.at.z, 34, .5); this.onCue?.('rise'); }
      if (actor.watch && Math.sin(this.clock * .8 + actor.home.x) > -.3 && actor.watch.top) { (actor.who.gaze.at ??= V(0, 0, 0)).copy(actor.watch.top); actor.who.gaze.until = stage.clock + .2; }
      actor.update(dt); if (stage.place === 'home') actor.who.petHolder.visible = false; if (actor.done) { this.actors.splice(this.actors.indexOf(actor), 1); actor.remove(); if (this.lead === actor) this.lead = { at: actor.at, home: actor.home, play() {} }; }
    }
    const f = this.flight; let on = false;
    if (f) { f.t += dt; const k = smooth((f.t - 1.1) / 2.5), to = this.bed; on = f.t > 1.05 && k < 1; if (on) { const side = Math.sin(k * Math.PI); this.sparkAt.set(mix(f.from.x, to.x, k) + side * .5 * Math.sin(f.t * 3), mix(f.from.y, to.y + .35, k) + side * .75, mix(f.from.z, to.z, k)); } else if (k >= 1 && !f.sent && stage.egg) { f.sent = true; stage.playEgg('Warm'); this.onCue?.('sparkle'); } }
    this.sparkle(dt, time / 1000, on, stage.scene, stage.fx.sprites);
    stage.yard.update(dt, { clip: null, time: 0, working: false, pet: stage.fx.pet, night: dark, still: stage.fx.still }); stage.fx.pet.visible = false; stage.fx.update(dt, null, 0, dark);
    stage.uniforms.uTime.value = stage.clock; stage.sky.update(dt, stage.fx.still, stage.lighting.phase); stage.glide(Math.min(1, dt * 1.5)); this.low.copy(stage.scene.background).convertLinearToSRGB();
  }

  /** Acaba el cine: la cámara del juego sigue justo donde estaba la de aquí. */
  finish() {
    const { stage, cam } = this, seamless = this.set === 'lot' && cam && !this.failed; this.over = true; this.token = null; this.empty(); this.ownSpark?.removeFromParent(); this.valley?.spark.removeFromParent(); this.valley?.drop(); this.valley = null; stage.cine = null;
    if (seamless) { const { size } = stage; stage.focus.copy(cam.at); stage.span = this.distance * 2 * this.half * Math.min(size.width / size.height, .8); stage.settled = true; stage.orbit = 0; stage.near = 1; stage.careUntil = stage.clock + 2.5; stage.sink = size.height * .03 - this.offset.y; }
    if (stage.asked) stage.setLighting(...stage.asked); else stage.applyLighting(); stage.applyMotes();
  }
}
