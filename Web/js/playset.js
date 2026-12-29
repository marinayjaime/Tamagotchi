// Los juegos con sitio propio: la orilla del estanque (pesca y coro de ranas) y la encimera (a la cazuela).
// Escena y cámara aparte, con la criatura de verdad. Qué pasa lo decide el motor; aquí se ve, se toca y se oye.
import * as THREE from '../vendor/three.module.min.js';
import { fetchModel } from './models.js';
import { worldUniforms } from './world.js';
import { dressScene } from './scene.js';
import { card, doodle, above, Ribbon, openCards, tickCards, sizeOf } from './cards.js';
import { Sprites } from './fx.js';
import { PITCH } from './paper.js';
import { Ground } from './ground.js';
import { paint, FOV, HALF } from './paint.js';
export { HALF };
import { edgeTone } from './screen.js';

export const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, rand = (a, b) => a + Math.random() * (b - a), ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const WATER = -.06;
/** Del estanque del motor (x de −1 a 1, y de la otra orilla a la nuestra) al de la escena. */
const poolX = x => x * 1.85, poolZ = y => -1.95 + y * 4.75;
/** Dónde canta cada rana. */
const PADS = [[-1.28, -.35], [-.78, .95], [0, 1.72], [.8, .98], [1.28, -.3]];
const BOARD = V(-1, .072, .14), POT = V(1, .078, .02);
const ITEM = .56;

/** Un aro dibujado, tendido en el agua. */
function hoop(tone) { const g = new THREE.PlaneGeometry(2.36, 2.36).rotateX(-Math.PI / 2), from = doodle('ring', 1).mesh.material.uniforms.uMap.value, m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: from, color: tone, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true })); m.renderOrder = 3; return m; }

export class Playset {
  constructor(stage, kind, biome) {
    Object.assign(this, { stage, kind, biome, pond: kind !== 'cook', view: null, clock: 0, clip: 'Idle', clipTime: 0, then: null, ready: false, over: false, shake: 0, zoom: 0, moods: null });
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#dfe6cf'); this.uniforms = worldUniforms();
    const u = this.uniforms, from = stage.uniforms; u.uHome.value.set(-99, 0, 0, 0); if (this.pond) for (const name of ['uSnow', 'uWet', 'uRain', 'uCloud', 'uMist', 'uWind']) u[name].value = from[name].value; u.uTurn.value.copy(from.uTurn.value);
    this.sprites = new Sprites(this.scene, 300); this.ground = new Ground(this.scene, stage.soil, () => stage.sense(biome));
    this.camera = new THREE.PerspectiveCamera(FOV, 1, .3, 90); this.at = null; this.ray = new THREE.Raycaster(); this.finger = { down: false, x: 0, y: 0 };
  }
  async load() {
    const { art, loader } = this.stage, get = id => { const entry = art.prop(id); if (!entry) throw new Error('falta ' + id); return fetchModel(entry).then(buffer => loader.parseAsync(buffer, '')); };
    const id = (this.pond ? 'pond_' : 'cook_') + this.biome, [place] = await Promise.all([get(id), openCards('juego'), this.stage.loadKit()]), dressed = await dressScene(place, id, this.uniforms, !this.pond);
    if (this.over) return dressed.dispose();
    this.place = dressed; this.pitch = dressed.userData.plate.pitch; this.scene.add(this.place); this.stand = V(...this.place.userData.anchors.stand);
    this.scene.background.set(this.place.userData.sky); this.goalBack = this.stage.goal?.back;
    this.seat(); const pet = this.stage.shown;
    // En la cocina se sube a un taburete: la barbilla queda siempre a la altura de la encimera.
    const tall = (pet?.height ?? 1) * this.size * this.grown; if (!this.pond) this.stand.y = Math.min(-.12, .62 - tall); this.tall = tall; this.settle();
    this[this.kind === 'fish' ? 'setPond' : this.kind === 'choir' ? 'setChoir' : 'setKitchen'](); this.ready = true;
  }
  /** El suelo de este sitio: las sombras caen donde la lámina no es agua. */
  settle() { this.ground.floor('aqui', { scene: this.place.sheet, inside: !this.pond, levels: this.levels?.() ?? [this.stand.y] }); this.ground.show('aqui'); this.stage.stepIn(this.ground, this.stage.petHolder, { level: () => this.stand.y, ...(this.kind === 'cook' ? { cast: false } : { blob: [.3, undefined, .32] }) }); }
  /** La criatura cambia de casa mientras dura esto. */
  seat() {
    const { petHolder } = this.stage; this.home = petHolder.parent; this.scene.add(petHolder); const pet = this.stage.shown; this.size = pet ? this.stage.presence(pet) : 1; this.grown = this.stage.fx.pet.grown || 1;
  }
  /** Devuelve la criatura a su casa y suelta la memoria. */
  close() {
    this.over = true; this.ground.drop(); this.tool?.removeFromParent(); if (this.home) { this.home.add(this.stage.petHolder); this.stage.petHolder.rotation.set(0, 0, 0); }
    this.place?.removeFromParent(); this.place?.dispose(); this.scene.traverse(node => { if (!node.isMesh && !node.isPoints || node.userData.shared) return; node.geometry.dispose(); for (const m of [].concat(node.material)) m.dispose(); });
    if (this.stage.play === this) this.stage.play = null;
    this.stage.lastAt = null; edgeTone('#' + this.stage.scene.background.getHexString());
  }
  /** Una animación y qué hace después. */
  act(clip, then = null, again = false) { const pet = this.stage.shown; if (!pet?.actions.has(clip)) clip = 'Idle'; if (this.clip === clip && !again) { this.then = then; return; } this.clip = clip; this.clipTime = 0; this.then = then; }
  cue(name) { this.onCue?.(name); }

  // ---------- Fotograma ----------
  tick(dt, time) {
    if (!this.ready) { this.stage.renderer.clear(); return; }
    const { stage } = this, { renderer, size } = stage, u = this.uniforms, pet = stage.shown; this.clock += dt; u.uTime.value = stage.clock;
    stage.glide(Math.min(1, dt * 1.8)); u.uSky.value.copy(this.scene.background).convertLinearToSRGB(); for (const name of ['uLamp', 'uGlow']) u[name].value = stage.uniforms[name].value; u.uPane.value.copy(stage.uniforms.uPane.value); u.uPaneLow.value.copy(stage.uniforms.uPaneLow.value);
    if (this.pond) this.backdrop(); else { paint.uLight.value.lerp(new THREE.Color('#fff4e2'), .55); paint.uLampOn.value = Math.max(.35, paint.uLampOn.value); }
    this.play(dt);
    // La criatura, con su mirada y su inercia de siempre.
    if (pet) {
      const holder = stage.petHolder, action = pet.actions.get(this.clip), length = action?.getClip().duration ?? 1, loops = !this.then; this.clipTime += dt * (this.tempo ?? 1); if (this.then && this.clipTime >= length) { const next = this.then; this.act(next, null, true); }
      const s = this.size * this.grown, q = clamp(stage.spring.q || 0, -.12, .12); holder.visible = !this.empty; holder.position.copy(this.stand); holder.position.y += this.lift ?? 0; holder.rotation.set(0, this.turn ?? 0, 0); holder.scale.set(s * (1 + q * .5), s * (1 - q) * Math.cos(PITCH) / Math.cos(this.pitch), s * (1 + q * .5)); pet.stand(0, this.turn ?? 0); pet.face_(Math.sin(this.turn ?? 0));
      if (this.watch) { (stage.gaze.at ??= V(0, 0, 0)).copy(this.watch); stage.gaze.until = stage.clock + .3; }
      this.blink = (this.blink ?? 2) - dt; if (this.blink < -.16) this.blink = rand(1.6, 4.5); const camera = stage.camera; stage.camera = this.camera; const mood = stage.mood; if (this.moods) stage.mood = this.moods; stage.follow(pet, this.clip, this.clipTime, loops, this.blink < 0, dt); stage.mood = mood; stage.camera = camera; holder.updateMatrixWorld(true);
      pet.dress.shared.uWet.value = 0;
    }
    this.afterPet?.(dt);
    if (this.pond) this.weather(dt);
    this.sprites.uniforms.uScale.value = size.height * renderer.getPixelRatio() / (2 * HALF); this.sprites.update(dt); this.frame(dt, size);
    tickCards(stage.clock);
    renderer.render(this.scene, this.camera); stage.page.draw(renderer, dt || .016, this.camera.aspect); stage.measure(time);
  }
  /** Al aire libre, el fondo es el mismo cielo que en casa. */
  backdrop() { this.scene.background.copy(this.stage.scene.background); }
  play(dt) { this[this.kind === 'fish' ? 'playPond' : this.kind === 'choir' ? 'playChoir' : 'playKitchen'](dt); }
  /** Lluvia o nieve de verdad: la misma que hay en casa. */
  weather(dt) {
    const { uRain, uSnow } = this.uniforms, falling = this.stage.sky?.report?.kind; if (uRain.value > .2 && Math.random() < dt * 40 * uRain.value) this.sprites.add('drop', rand(-3, 3), 4.5, rand(-4, 4), { vy: -9, life: .55, size: .07, alpha: .7, color: '#cfeaff', pop: 0 });
    if (falling === 'snow' && uSnow.value > .05 && Math.random() < dt * 16) this.sprites.add('flake', rand(-3, 3), 4, rand(-4, 4), { vy: -.9, life: 4.4, size: .09, sway: .4, spin: .6 });
    if (Math.random() < dt * 1.2) this.sprites.add(uRain.value > .2 ? 'ring' : 'glow', rand(-1.8, 1.8), uRain.value > .2 ? WATER + .02 : rand(.2, 1.4), rand(-2, 3), { vy: uRain.value > .2 ? 0 : .06, life: 2.6, size: .06, alpha: .6, sway: .15, color: '#fff3b8' });
  }
  /** Encuadre: `shot` dice qué se mira, cuánto mide y con qué inclinación. Lo que tapan los textos no cuenta. */
  frame(dt, size) {
    const shot = { ...this.shot(size), pitch: this.pitch }, top = 74, bottom = this.kind === 'cook' ? 150 : 88, room = Math.max(120, size.height - top - bottom), now = this.at ??= { p: V(...shot.at), wide: shot.wide, tall: shot.tall, pitch: shot.pitch }, k = this.settled ? ease(dt, shot.pace ?? 3) : 1; this.settled = true;
    now.p.lerp(V(...shot.at), k); for (const key of ['wide', 'tall', 'pitch']) now[key] += (shot[key] - now[key]) * k;
    const camera = this.camera, aspect = size.width / size.height, [x0, x1, y0, y1] = this.place.userData.plate.box, d = Math.min((x1 - x0) / (2 * HALF * aspect), (y1 - y0) / (2 * HALF), Math.max(now.wide / (2 * HALF * aspect), now.tall / (2 * HALF * (room / size.height)))); this.shake = Math.max(0, this.shake - dt * 2.4);
    // La vista nunca se asoma al borde de la lámina.
    const high = HALF * d, broad = high * aspect, off = (bottom - top) / size.height * high, sin = Math.sin(now.pitch), cos = Math.cos(now.pitch), up = now.p.y * cos - now.p.z * sin; now.p.x = clamp(now.p.x, x0 + broad, x1 - broad); now.p.z -= (clamp(up, y0 + high + off, y1 - high + off) - up) / sin;
    const wob = this.shake * .05; camera.aspect = aspect; camera.position.set(now.p.x + Math.sin(this.clock * 41) * wob, now.p.y + Math.sin(now.pitch) * d + Math.cos(this.clock * 37) * wob, now.p.z + Math.cos(now.pitch) * d); camera.lookAt(now.p); camera.setViewOffset(size.width, size.height, 0, (bottom - top) / 2, size.width, size.height); camera.near = Math.max(.1, d * .3); camera.far = d + 90; camera.updateMatrixWorld(true); this.distance = this.reach = d;
  }
  screen(p) { const q = p.clone().project(this.camera), { width, height } = this.stage.size; return { x: (q.x * .5 + .5) * width, y: (.5 - q.y * .5) * height }; }
  /** Dónde cae el dedo en un plano horizontal. */
  under(x, y, height) { const { width, height: tall } = this.stage.size; this.ray.setFromCamera(new THREE.Vector2(x / width * 2 - 1, 1 - y / tall * 2), this.camera); return this.ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -height), V(0, 0, 0)); }
  splash(x, z, n = 14, big = 1) { for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(.4, 1.3) * big; this.sprites.add('drop', x, WATER + .05, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(1.4, 3.2) * Math.sqrt(big), gravity: 8, life: 1, size: rand(.05, .1), color: '#dff6ff', floor: WATER }); } this.rings(x, z, 2, big); }
  rings(x, z, n = 1, big = 1) { for (let i = 0; i < n; i++) (this.waves ??= []).push({ x, z, age: -i * .22, big }); }
  /** Ondas planas en el agua. */
  drawRings(dt) {
    if (!this.hoops) { this.hoops = Array.from({ length: 12 }, () => { const m = hoop('#ffffff'); m.visible = false; this.scene.add(m); return m; }); }
    this.waves = (this.waves ?? []).filter(w => (w.age += dt) < 1.3).slice(-12); this.hoops.forEach((m, i) => { const w = this.waves[i]; m.visible = !!w && w.age > 0; if (!m.visible) return; const k = w.age / 1.3; m.position.set(w.x, WATER + .012, w.z); m.scale.setScalar(.06 + k * .75 * w.big); m.material.opacity = (1 - k) * .75; });
  }
  confetti(p, n = 26) { for (let i = 0; i < n; i++) this.sprites.add(i % 3 ? 'star' : 'sparkle', p.x, p.y, p.z, { vx: rand(-1.4, 1.4), vy: rand(.8, 2.8), vz: rand(-.6, 1), gravity: 3, life: rand(.8, 1.5), size: rand(.08, .17), spin: rand(-4, 4), color: ['#ffd24a', '#ff9fb8', '#9fe0ff', '#c8f08a'][i % 4] }); }

  // ---------- Pesca ----------
  setPond() {
    this.shadows = new Map(); this.watch = V(0, 0, 1); this.rodTip = V(0, 1, -1.9); this.floatAt = V(0, 1, -1.9); this.floatGo = null; this.bobber = card('bobber'); this.bobber.visible = false; const pail = card('pail'); pail.position.set(.52, .205, -2.75); this.scene.add(this.bobber, pail);
    this.line = new Ribbon(26, { ink: .02, order: 4 }); this.wood = new Ribbon(14, { tone: '#a9683a', order: 5 }); this.grip = new Ribbon(5, { tone: '#d9634c', order: 6 }); this.scene.add(this.line.mesh, this.wood.mesh, this.grip.mesh);
    // La caña va en la mano: una curva que se inclina y se dobla; la tira de tinta sigue sus puntos.
    this.tool = new THREE.Object3D(); this.scene.add(this.tool); this.bow = new THREE.CatmullRomCurve3([V(0, -.24, 0), V(0, .45, .03), V(0, 1.02, .10), V(0, 1.5, .28)]); this.rod = { a: .5, v: 0, goal: .5, yaw: 0 };
  }
  shadowOf(id, species) {
    let one = this.shadows.get(id); if (one) return one;
    // Se ve de lado, tumbada sobre el agua: así la silueta dice qué pez es.
    const { item, mesh } = card('fish_' + species), { uv, corner } = mesh.geometry.attributes, at = []; for (let i = 0; i < 4; i++) at.push(corner.getX(i), 0, -corner.getY(i)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', uv.clone()); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.dusky ??= new Map(); if (!this.dusky.has(item.s)) this.dusky.set(item.s, new THREE.ShaderMaterial({ uniforms: { uMap: mesh.material.uniforms.uMap }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uMap; varying vec2 vAt; void main() { float a = smoothstep(.2, .8, texture2D(uMap, vAt, 1.5).a) * .46; if (a < .01) discard; gl_FragColor = vec4(.05, .17, .24, a); }' }));
    const flat = new THREE.Mesh(g, this.dusky.get(item.s)), spin = new THREE.Group(); flat.renderOrder = 2; flat.frustumCulled = false; spin.add(flat); this.scene.add(spin); this.shadows.set(id, one = { spin, x: null, z: 0, a: 0, seed: Math.random() * 9, seen: 0 }); return one;
  }
  length(scale, species) { const base = { abuela: .92, sol: .74, luna: .62, almendra: .6, paraguas: .56, hoja: .54, globo: .46, petalo: .46, copo: .48, rayado: .46, farolillo: .44, gota: .38 }[species] ?? .5; return base * mix(.85, 1.2, scale); }
  playPond(dt) {
    const v = this.view; this.drawRings(dt); if (!v) return;
    for (const one of this.shadows.values()) one.seen = 0;
    for (const [id, species, , x, y, heading, mood, scale] of v.fish) {
      const one = this.shadowOf(id, species), px = poolX(x), pz = poolZ(y), out = v.phase === 'landed' && v.hooked === id; one.seen = 1; if (one.x === null) { one.x = px; one.z = pz; one.a = heading; }
      const k = ease(dt, 14); one.x += (px - one.x) * k; one.z += (pz - one.z) * k; let d = Math.atan2(Math.sin(heading - one.a), Math.cos(heading - one.a)); one.a += d * ease(dt, 7);
      const quick = mood === 'fleeing' || mood === 'hooked' ? 16 : 7, sway = Math.sin(this.clock * quick + one.seed); one.grown = Math.min(1, (one.grown ?? 0) + dt * 1.6); const long = this.length(scale, species) * one.grown;
      one.spin.visible = !out && Math.abs(px) < 2.2; one.spin.position.set(one.x, WATER + .006, one.z); one.spin.rotation.y = -one.a + sway * .13; one.spin.scale.set(long * (1 + .03 * sway), 1, long * (Math.cos(one.a) < 0 ? -1 : 1));
      if (mood === 'fleeing' && Math.random() < dt * 8) this.rings(one.x, one.z, 1, .4); if (mood === 'hooked' && Math.random() < dt * (v.pulling ? 14 : 4)) this.splash(one.x + rand(-.1, .1), one.z + rand(-.1, .1), 4, .6);
    }
    for (const [id, one] of this.shadows) if (!one.seen) { one.spin.removeFromParent(); one.spin.children[0].geometry.dispose(); this.shadows.delete(id); }
    // Flotador: vuela en arco, se posa, cabecea y se hunde.
    const b = this.bobber, goal = V(poolX(v.float[0]), WATER, poolZ(v.float[1]));
    if (v.phase === 'ready' || v.phase === 'landed') { this.floatGo = null; b.visible = false; this.floatAt.lerp(this.rodTip.clone().add(V(0, -.22, .05)), ease(dt, 9)); }
    else {
      b.visible = true; if (this.floatGo) { this.floatGo.t += dt / .5; const t = Math.min(1, this.floatGo.t); this.floatAt.lerpVectors(this.floatGo.from, goal, t); this.floatAt.y += Math.sin(t * Math.PI) * 1.1; if (t >= 1) { this.floatGo = null; this.splash(goal.x, goal.z, 7, .5); } }
      else { const dip = v.phase === 'bite' ? -.17 : v.phase === 'fight' ? -.06 : 0; this.dip = (this.dip ?? 0) + (dip - (this.dip ?? 0)) * ease(dt, 16); this.floatAt.lerp(goal.setY(WATER + this.dip + Math.sin(this.clock * 2.3) * .014 - (this.peck = Math.max(0, (this.peck ?? 0) - dt * 3)) * .09), ease(dt, 18)); }
      b.position.copy(this.floatAt); b.rotation.z = Math.sin(this.clock * 1.9) * .13 + (v.phase === 'fight' ? .5 : 0); b.scale.setScalar(1.15);
    }
    this.watch.copy(this.floatAt); this.moods = v.phase === 'bite' ? ['sparkle', 'open'] : v.phase === 'fight' ? ['open', 'open'] : null;
    // La caña es un muelle: se dobla con la tensión.
    const r = this.rod; r.goal = v.phase === 'fight' ? .28 - v.tension * .55 : v.phase === 'waiting' || v.phase === 'bite' ? .85 : .35; r.v += ((r.goal - r.a) * 120 - r.v * 13) * dt; r.a += r.v * dt; r.yaw += (Math.atan2(this.floatAt.x - this.stand.x, 4.2) * .9 - r.yaw) * ease(dt, 6);
    if (v.phase === 'fight') { this.shake = Math.max(this.shake, v.pulling ? .35 * v.tension : 0); this.turn = Math.sin(this.clock * 9) * .03 * v.tension; } else this.turn = 0;
    this.trophy(dt);
  }
  afterPet(dt) {
    if (this.kind === 'cook') return this.wearHat(); if (this.kind !== 'fish' || !this.view) return; const hand = this.stage.shown?.hand, at = hand ? hand.getWorldPosition(V(0, 0, 0)) : this.stand.clone().add(V(.2, .4, .2));
    this.tool.position.set(Math.min(at.x, this.stand.x - .3), at.y, at.z + .1); this.tool.rotation.set(this.rod.a, this.rod.yaw * .4, .42, 'YXZ'); this.tool.updateMatrixWorld(true); const held = this.view.phase !== 'landed', along = (n, from, to) => Array.from({ length: n }, (_, i) => this.bow.getPoint(from + (to - from) * i / (n - 1)).applyMatrix4(this.tool.matrixWorld)); this.rodTip.copy(this.bow.getPoint(1)).applyMatrix4(this.tool.matrixWorld);
    this.wood.mesh.visible = this.grip.mesh.visible = held; if (held) { this.wood.lay(along(14, 0, 1), t => .040 - .020 * t, this.camera); this.grip.lay(along(5, .0, .17), () => .05, this.camera); }
    // Hilo: cuelga si está flojo y se tensa al tirar. Del mismo grosor en pantalla a cualquier distancia.
    const v = this.view, a = this.rodTip, b = this.floatAt.clone().add(V(0, .2, 0)), slack = v.phase === 'fight' ? .05 * (1 - v.tension) : v.phase === 'ready' ? 0 : .32; this.line.mesh.visible = held;
    this.line.tone.set(v.phase === 'fight' ? new THREE.Color('#fffaf0').lerp(new THREE.Color('#e8503c'), clamp(v.tension * 1.5 - .5)) : '#fffaf0');
    this.line.lay(Array.from({ length: 26 }, (_, i) => { const t = i / 25, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * slack; return p; }), () => .0042 * (this.at?.wide ?? 4.5) / 2, this.camera);
  }
  /** El pez sale del agua en arco y la criatura lo enseña. */
  trophy(dt) {
    const p = this.prize; if (!p) return; p.t += dt; const k = clamp(p.t / .75), crown = this.stage.shown?.crown, top = crown ? crown.getWorldPosition(V(0, 0, 0)).y : this.stand.y + this.tall, over = V(this.stand.x, (p.top = Math.max(p.top ?? 0, top)) + .34, this.stand.z + .1); p.root.position.lerpVectors(p.from, over, k * k * (3 - 2 * k)); p.root.position.y += Math.sin(Math.sqrt(k) * Math.PI) * 1.5; p.root.rotation.z = k < 1 ? Math.sin(p.t * 22) * .5 : Math.sin(this.clock * 7) * .08;
    p.root.scale.setScalar(p.long * Math.min(1, p.t * 5) * (p.leaving ? Math.max(0, p.leaving -= dt * 3) : 1)); if (k >= 1 && !p.shown) { p.shown = true; this.confetti(over, p.fresh ? 34 : 16); this.act('Happy', 'Happy', true); this.cue('fanfare'); }
    if (p.leaving !== undefined && p.leaving <= 0 || this.view.phase !== 'landed' && p.shown && p.leaving === undefined && (p.leaving = 1) < 0) { p.root.removeFromParent(); this.prize = null; }
  }
  // ---------- Coro ----------
  setChoir() {
    this.frogs = PADS.map(([x, z], i) => { const root = new THREE.Group(), pad = card('pad_' + i, { own: true }), frog = new THREE.Group(), size = [1.25, 1.18, 1.12, 1.14, 1.2][i], k = [1.22, 1.08, .98, .88, .76][i], throat = card('throat_' + i), mouth = card('mouth_' + i);
      throat.position.set(0, .19 * k, .17 * k); mouth.position.set(0, .262 * k, .232 * k); frog.add(card('frog_' + i), throat, mouth); frog.scale.setScalar(size); root.position.set(x, WATER, z); root.add(pad, frog); pad.scale.setScalar(1.05); pad.mesh.material.depthTest = pad.mesh.material.depthWrite = false; pad.mesh.renderOrder = -4; this.scene.add(root); return { root, frog, throat, mouth, size, puff: 0, v: 0, hop: 0, sad: 0 }; });
    this.lute = this.stage.yard.piece?.('tool_lute'); this.halos = PADS.map(([x, z]) => { const m = hoop('#fff0a0'); m.position.set(x, WATER + .05, z); m.visible = false; this.scene.add(m); return m; }); this.act('Idle');
  }
  sing(i, good = 1) { const f = this.frogs?.[i]; if (!f) return; f.v = 9; f.hop = 1; f.open = .28; this.rings(f.root.position.x, f.root.position.z, 1, .9); const p = f.root.position; this.sprites.add(i % 2 ? 'note' : 'note2', p.x + rand(-.1, .1), .75, p.z, { vy: .8, vx: rand(-.2, .2), life: 1.3, size: .24 * good, sway: .4, color: ['#8fe08a', '#ffe07a', '#8fe8dc', '#c9b2ff', '#ffb0c4'][i] }); }
  playChoir(dt) {
    const v = this.view; this.drawRings(dt); if (!v) return; let look = null;
    this.frogs.forEach((f, i) => {
      f.v += (-f.puff * 190 - f.v * 13) * dt; f.puff += f.v * dt; f.open = Math.max(0, (f.open ?? 0) - dt); f.hop = Math.max(0, f.hop - dt * 3.2); f.sad = Math.max(0, f.sad - dt); const swell = Math.max(0, f.puff), breath = Math.sin(this.clock * 2.4 + i) * .02;
      f.throat.scale.setScalar(.72 + swell * 1.6 + breath); f.throat.position.z = (.15 + swell * .05) * [1.22, 1.08, .98, .88, .76][i]; f.mouth.visible = f.open > 0; f.frog.position.y = .03 + Math.sin(f.hop * Math.PI) * .13; f.frog.scale.set(f.size * (1 + swell * .16), f.size * (1 - swell * .12 + breath), f.size * (1 + swell * .16)); f.frog.rotation.z = f.sad > 0 ? Math.sin(f.sad * 26) * .1 : 0; f.root.position.y = WATER + Math.sin(this.clock * 1.5 + i * 1.3) * .012; f.root.rotation.z = Math.sin(this.clock * 1.1 + i) * .025;
    });
    // En el estribillo, cada nota llega como un aro que se cierra.
    this.halos.forEach((m, i) => { const next = v.phase === 'together' ? v.coming.find(c => c[0] === i && c[1] > -.1) : null; m.visible = !!next; if (next) { const k = clamp(next[1] / 1.4); m.scale.setScalar(.56 + k * .6); m.material.opacity = 1 - k * .8; m.material.color.set(next[1] < .16 ? '#ffffff' : '#ffe58a'); if (!look) look = i; } });
    const strum = v.phase === 'together' || v.phase === 'listen'; if (!this.then) this.act(this.cheer > 0 ? 'Happy' : strum ? 'Strum' : v.phase === 'answer' ? 'Curious' : 'Idle'); this.cheer = Math.max(0, (this.cheer ?? 0) - dt); this.watch = look !== null ? this.frogs[look].root.position : v.phase === 'answer' ? V(0, .5, 1) : null;
    if (this.lute) { const hand = this.stage.shown?.hand; if (strum && hand && this.lute.parent !== hand) hand.add(this.tool = this.lute); this.lute.visible = this.clip === 'Strum'; }
  }
  /** Dónde está cada rana en pantalla, para poner su botón encima. */
  spots() { return this.ready && this.frogs ? this.frogs.map((f, i) => { const p = this.screen(f.root.position.clone().add(V(0, .22 * f.size, 0))), q = this.screen(f.root.position.clone().add(V(.5, .22 * f.size, 0))); return { x: p.x, y: p.y, r: Math.max(27, q.x - p.x) }; }) : []; }

  // ---------- Cocina ----------
  setKitchen() {
    // Todo lo de la encimera va delante de la criatura; entre sí, por orden: llamas, cazuela, caldo, trozos, cuchara, tabla, cuchillo.
    const pot = above(card('pot', { own: true }), 5); this.spoon = above(card('spoon', { own: true }), 9); this.spoon.mesh.material.uniforms.uCut.value.z = .1; this.knife = above(card('knife', { own: true }), 12); this.shaker = above(card('shaker', { own: true }), 10); this.pot = new THREE.Group(); this.pot.position.copy(POT); this.pot.add(pot); this.scene.add(this.pot, this.spoon, this.knife, this.shaker); pot.scale.setScalar(.92);
    const slope = 1 / Math.tan(this.pitch);
    this.soup = new THREE.Mesh(new THREE.CircleGeometry(.43, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ toneMapped: false, transparent: true, depthTest: false, depthWrite: false, uniforms: { uRim: { value: .13 * slope }, uTime: { value: 0 }, uTone: { value: new THREE.Color('#ffd9a0') }, uTurn: { value: 0 }, uHeat: { value: 0 } }, vertexShader: 'varying vec2 vP; uniform float uTime; uniform float uHeat; void main() { vP = position.xz; vec3 p = position; p.y += uHeat * .02 * sin(position.x * 26. + uTime * 9.) * sin(position.z * 23. - uTime * 8.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec3 uTone; uniform float uTurn; uniform float uHeat; uniform float uRim; void main() { if (length(vP + vec2(0., uRim)) > .44) discard; float r = length(vP) / .43, a = atan(vP.y, vP.x); float s = sin(a * 3. + r * 7. - uTurn) ; vec3 c = pow(uTone, vec3(1. / 2.2)); c = mix(c, c * 1.0 + .10, smoothstep(.55, .75, s) * (1. - r * .4)); c = mix(c, c * .84, smoothstep(.86, .98, r));
        vec2 g = floor(vP * 13.), f = fract(vP * 13.) - .5; float h = fract(sin(dot(g, vec2(41.3, 289.1))) * 43758.5), life = fract(h * 7. + uTime * (.5 + h)); float bub = smoothstep(.36 * life, .36 * life - .08, length(f)) * step(1. - uHeat * .75, h) * (1. - life); c = mix(c, vec3(1., .97, .88), bub * .75); c *= .93 + .07 * smoothstep(.2, .7, fract(sin(dot(floor(vP * 60.), vec2(12.9, 78.2))) * 43758.5)); gl_FragColor = vec4(c, 1.); }` })); this.soup.renderOrder = 6; this.soup.position.y = .3; this.pot.add(this.soup);
    this.flames = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, m = above(doodle('flame', .15, i % 2 ? '#ffb13d' : '#ff7a3a'), 4); m.position.set(1 + Math.cos(a) * .5, .02, .04 + Math.sin(a) * .5); m.seed = i * 1.7; this.scene.add(m); return m; });
    this.floaters = []; this.loaves = new THREE.Group(); this.scene.add(this.loaves); this.edge = 0; this.knifeX = 0; this.chop = 0; this.angle = 0; this.watch = V(-1, 0, .2); this.marksAt = -1;
    this.markers = new THREE.Group(); this.scene.add(this.markers);
    this.hat = card('toque'); this.scene.add(this.hat);
    this.act('Curious', 'Idle');
  }
  /** El ingrediente sobre la tabla, partido por donde se ha cortado: cada trozo es una tira del mismo dibujo, con la pulpa asomando en el corte. */
  layItem(v) {
    this.loaves.clear(); const name = 'cut_' + v.items[v.item], size = sizeOf(name); this.pieces = []; this.item = null; if (!size) return;
    const wide = Math.max(size.tall + size.deep, .1), scale = Math.min(ITEM * 2 / size.wide * .92, .62 / wide), item = card(name).item; this.item = { name, scale, half: size.wide * scale / 2, high: size.tall * scale, mid: (item.r[2] / 2 - item.o[0]) / item.u, drop: 1 }; this.recut(v);
  }
  recut(v) {
    if (!this.item) return; const { name, scale, mid, half } = this.item, cuts = v.cuts[v.item].filter(c => c !== null).sort((a, b) => a - b), edges = [-1.4, ...cuts, 1.4], tone = new THREE.Color(this.pulp(v.items[v.item])).convertLinearToSRGB(); for (const p of this.pieces) p.root.mesh.material.dispose(); this.loaves.clear(); this.pieces = [];
    for (let i = 0; i + 1 < edges.length; i++) { const root = above(card(name, { own: true }), 8), u = root.mesh.material.uniforms; root.scale.setScalar(scale); u.uCut.value.set(mid + edges[i] * half / scale, mid + edges[i + 1] * half / scale, -99, .016 / scale); if (edges.length > 2) u.uPulp.value.set(tone.r, tone.g, tone.b, 1); this.pieces.push({ root, off: -mid * scale, push: (i - (edges.length - 2) / 2) * .055, now: 0 }); this.loaves.add(root); }
  }
  pulp(id) { const n = id || ''; return /zanahoria|calabaza/.test(n) ? '#ffc27a' : /tomate|fresa/.test(n) ? '#ff9a86' : /seta|patata|rabano|cebolla/.test(n) ? '#fff3dc' : /remolacha|mora|arandano/.test(n) ? '#e58fc0' : '#f7f0b8'; }
  playKitchen(dt) {
    const v = this.view, { spoon, knife, shaker } = this; if (!v) return; const chop = v.phase === 'chop', stir = v.phase === 'stir', heat = v.phase === 'heat', season = v.phase === 'season', t = this.clock;
    if (chop && v.items.length && this.marksAt !== v.item) { this.marksAt = v.item; this.layItem(v); this.layMarks(v); }
    if (!chop && this.marksAt !== -2) { this.marksAt = -2; this.loaves.clear(); this.pieces = []; this.markers.clear(); }
    // Trozos: caen a la tabla, se separan un poco y al acabar saltan a la cazuela.
    if (this.item) this.item.drop = Math.max(0, this.item.drop - dt * 3.4); const base = BOARD.y + (this.item?.drop ?? 0) ** 2 * 1.2;
    for (const p of this.pieces ?? []) { p.now += (p.push - p.now) * ease(dt, 13); p.root.position.set(BOARD.x + p.now + p.off, base, BOARD.z); }
    const hot = v.heat ?? 0; this.knifeX += ((this.aim ?? 0) - this.knifeX) * ease(dt, 26); this.chop = Math.max(0, this.chop - dt * 6); knife.visible = chop && v.items.length > 0; const down = Math.sin(clamp(this.chop) * Math.PI); knife.position.set(BOARD.x + this.knifeX * (this.item?.half ?? .45), BOARD.y + .02 + (1 - down) * ((this.item?.high ?? .3) * .8 + .08 + Math.sin(t * 3) * .015), BOARD.z + .1); knife.rotation.z = Math.PI / 2 - (1 - down) * .5; knife.scale.set(1.1, .55 + .55 * (1 - down), 1);
    // Cuchara: sigue el dedo en círculos.
    spoon.visible = stir || heat; const a = stir ? this.angle : t * .9, r = stir ? .25 : .1; spoon.position.set(POT.x + Math.cos(a) * r, .33, POT.z + Math.sin(a) * r); spoon.rotation.z = -.1 - Math.cos(a) * .3; this.swirl = (this.swirl ?? 0) + dt * ((v.speed ?? 0) * TAU * .6 + .3); const s = this.soup.material.uniforms; s.uTime.value = t; s.uTurn.value = this.swirl; s.uHeat.value += ((heat ? hot : season ? .45 : .18) - s.uHeat.value) * ease(dt, 4);
    shaker.visible = season; shaker.position.set(POT.x + (v.swing ?? 0) * .68, .92 - Math.max(0, this.shakeIt ?? 0) * .1, POT.z + .05); this.shakeIt = Math.max(0, (this.shakeIt ?? 0) - dt * 3); shaker.rotation.z = Math.PI * .82 + Math.sin((this.shakeIt ?? 0) * 26) * .22; shaker.scale.setScalar(.85);
    this.flames.forEach((m, i) => { const big = (heat ? .5 + hot * 1.5 : stir ? .8 : season ? .55 : .35) * (.8 + .35 * Math.sin(t * 11 + m.seed) * Math.sin(t * 7 + i)); m.scale.set(1, Math.max(.05, big), 1); });
    if ((heat ? hot : .25) > Math.random() * 1.1 && Math.random() < dt * 22) this.sprites.add('puff', POT.x + rand(-.25, .25), .55, POT.z + rand(-.2, .2), { vy: rand(.35, .7), life: 1.5, size: .16 + .12 * hot, grow: 2, alpha: .42, sway: .25, color: '#ffffff' });
    this.pot.rotation.z = heat && hot > v.zone + v.width / 2 ? Math.sin(t * 34) * .012 : 0; this.floatBits(dt, hot);
    // La criatura mira lo que se cuece y se alegra o se aparta.
    this.watch = chop ? V(BOARD.x + this.knifeX * .4, .1, .3) : V(POT.x, .3, .1); if (!this.then) this.act(v.phase === 'done' ? 'Happy' : 'Idle');
  }
  /** El gorro va detrás de una oreja, siguiendo la cabeza. */
  wearHat() { const pet = this.stage.shown, top = pet?.crown; if (!top) return; top.getWorldPosition(this.hat.position); this.hat.position.y -= .05 * this.tall; this.hat.position.z += .03; this.hat.rotation.z = -.12 * (pet.facing ?? 1); this.hat.scale.setScalar(.62 * this.tall); }
  layMarks(v) {
    this.markers.clear(); const half = this.item?.half ?? .45, high = this.item?.high ?? .3; this.markers.userData.list = v.marks[v.item].map(x => { const m = above(doodle('mark', high * .8 + .2), 11); m.position.set(BOARD.x + x * half, BOARD.y, BOARD.z); this.markers.add(m); return m; });
  }
  /** Los trozos que ya están en la cazuela flotan y giran con la cuchara. */
  toPot(id) { const n = this.pieces?.length ?? 0, tone = this.pulp(id); for (let i = 0; i < Math.max(3, n); i++) { const m = this.chunk(tone); this.scene.add(m); this.floaters.push({ m, t: -i * .06, from: V(BOARD.x + (i - n / 2) * .18, .25, BOARD.z), a: rand(0, TAU), r: rand(.08, .32), spin: rand(0, 3) }); } this.loaves.clear(); this.pieces = []; this.markers.clear(); }
  chunk(tone) { return above(doodle('slice', rand(.13, .17), tone), 7.5); }
  floatBits(dt) {
    for (const f of this.floaters) { f.t += dt / .55; const k = clamp(f.t); f.a += dt * (.25 + (this.view.speed ?? 0) * 2.6) * (1.2 - f.r); const goal = V(POT.x + Math.cos(f.a) * f.r, .385 + Math.sin(this.clock * 3 + f.spin) * .008, POT.z + Math.sin(f.a) * f.r); if (k < 1) { f.m.position.lerpVectors(f.from, goal, k); f.m.position.y += Math.sin(k * Math.PI) * .6; f.m.rotation.z = k * 4 + f.spin; } else { if (!f.in) { f.in = true; for (let i = 0; i < 3; i++) this.sprites.add('drop', goal.x, .42, goal.z, { vy: rand(.6, 1.3), vx: rand(-.5, .5), vz: rand(-.4, .4), gravity: 5, life: .6, size: .06, color: '#ffe2ae' }); this.cue('plop'); } f.m.position.copy(goal); f.m.rotation.z = Math.sin(f.spin + f.a) * .25; } f.m.visible = f.t > -.02; }
  }

  // ---------- Encuadres ----------
  shot(size) {
    const narrow = size.width / size.height < .8;
    if (this.kind === 'fish') { const v = this.view; if (v?.phase === 'landed' && !(this.prize?.t > 1.75)) return { at: [0, 1.05, -2.3], wide: 2.6, tall: 3.1, pitch: .42, pace: 3.4 }; const f = v?.phase === 'fight' ? .25 : 0; return { at: [this.floatAt.x * f * .4, .1, -.05], wide: mix(4.5, 3.9, f * 4), tall: narrow ? 6.2 : 5.4, pitch: .86, pace: 2.2 }; }
    if (this.kind === 'choir') return { at: [0, .25, -.25], wide: 3.75, tall: 4.9, pitch: .72, pace: 2 };
    const chop = !this.view || this.view.phase === 'chop', done = this.view?.phase === 'done'; return done ? { at: [.45, .62, -.55], wide: 2.9, tall: 2.2, pitch: .42, pace: 2 } : { at: [chop ? -.56 : .58, .62, -.3], wide: 2.3, tall: 1.9, pitch: chop ? .74 : .8, pace: 2.6 };
  }

  // ---------- Lo que cuenta el motor ----------
  event(e) {
    const v = this.view;
    switch (e.t) {
      case 'cast': this.floatGo = { from: this.floatAt.clone(), t: 0 }; this.rod.v = 9; this.act('Fish'); break;
      case 'scared': this.act('Sad', 'Idle', true); break;
      case 'nibble': this.peck = 1; this.rings(this.floatAt.x, this.floatAt.z, 1, .5); break;
      case 'bite': this.rings(this.floatAt.x, this.floatAt.z, 2, .8); this.splash(this.floatAt.x, this.floatAt.z, 6, .6); break;
      case 'hooked': this.splash(this.floatAt.x, this.floatAt.z, 16, 1); this.shake = .6; this.act('Fish', null, true); break;
      case 'pull': if (e.on) this.shake = .5; break;
      case 'early': case 'late': case 'loose': case 'snapped': this.act('Sad', 'Idle', true); if (e.t === 'snapped') { this.shake = 1; this.splash(this.floatAt.x, this.floatAt.z, 18, 1.1); } break;
      case 'caughtFish': { this.prize?.root.removeFromParent(); const root = card('fish_' + e.species, { own: true }); above(root, 7); this.scene.add(root); const id = v.fish.find(f => f[0] === v.hooked) || v.fish.find(f => f[1] === e.species); this.prize = { root, from: this.floatAt.clone(), t: 0, long: this.length(id?.[7] ?? .5, e.species) * 1.05, fresh: e.new }; this.splash(this.floatAt.x, this.floatAt.z, 26, 1.5); this.act('Jump', 'Happy', true); break; }
      case 'sing': this.sing(e.frog); break;
      case 'right': this.sing(e.frog, 1.25); if (e.grade === 'perfect') this.confetti(this.frogs[e.frog].root.position.clone().setY(.7), 5); break;
      case 'wrong': this.frogs[e.frog].sad = .5; this.frogs[e.expected].hop = 1; break;
      case 'missedNote': this.frogs[e.frog].sad = .45; break;
      case 'phraseDone': this.cheer = 1.1; if (e.clean) this.frogs.forEach((f, i) => { f.hop = 1; this.confetti(f.root.position.clone().setY(.6), 3); }); break;
      case 'cut': { this.chop = 1; this.recut(v); const g = this.markers.userData.list?.[e.mark]; g?.tint({ perfect: '#ffe04a', good: '#c8f08a', poor: '#ff9a86' }[e.grade]); const x = BOARD.x + this.knifeX * (this.item?.half ?? .4); for (let i = 0; i < 5; i++) this.sprites.add('crumb', x, .3, BOARD.z, { vx: rand(-.8, .8), vy: rand(.6, 1.6), vz: rand(-.2, .7), gravity: 6, life: .6, size: .07, color: this.pulp(v.items[e.item]) }); if (e.grade === 'perfect') this.confetti(V(x, .45, BOARD.z), 7); break; }
      case 'sliced': this.toPot(v.items[e.item]); this.act('Happy', 'Idle', true); break;
      case 'splash': for (let i = 0; i < 9; i++) this.sprites.add('drop', POT.x + rand(-.3, .3), .5, POT.z + .1, { vx: rand(-1.2, 1.2), vy: rand(1, 2.4), vz: rand(-.3, 1), gravity: 7, life: .8, size: .09, color: '#ffd08a' }); this.act('Reject', 'Idle', true); break;
      case 'tempo': this.confetti(V(POT.x, .6, POT.z), 7); break;
      case 'tooHot': this.shake = .4; this.act('Reject', 'Idle', true); break;
      case 'pinch': this.shakeIt = 1; for (let i = 0; i < 12; i++) this.sprites.add('crumb', POT.x + (v.swing ?? 0) * .68 + rand(-.06, .06), .8, POT.z, { vy: rand(-.5, -.1), vx: rand(-.15, .15), gravity: 4, life: .5, size: .04, color: i % 2 ? '#7fae4a' : '#fff3dc' }); if (e.grade === 'perfect') this.confetti(V(POT.x, .6, POT.z), 9); break;
      case 'finished': this.act('Happy', 'Happy', true); if (this.kind === 'cook') this.confetti(V(POT.x, .7, POT.z), 40); break;
    }
  }
}
