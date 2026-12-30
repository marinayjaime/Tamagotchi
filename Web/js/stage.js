// Escena 3D. Una sola parcela por hogar, vista en corte como una casa de muñecas: dormitorio, cocina, baño y jardín a la vez.
// Sigue, fotograma a fotograma, lo que decide el director de escena en Swift: posición, giro, clip y tiempo.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { fetchModel } from './models.js';
import { raisePet, raiseEgg, tilt, stretched, plainly } from './pet.js';
import { dressWorld, worldUniforms } from './world.js';
import { Effects } from './fx.js';
import { Yard } from './yard.js';
import { House } from './house.js';
import { RoomPlate } from './room.js';
import { portray, useFaces } from './sprites.js';
import { Sky } from './sky.js';
import { paint, washed, FOV, HALF } from './paint.js';
import { edgeTone, tall } from './screen.js';
import { Paper, Page, YAW, PITCH, shadeFloor, air } from './paper.js';
import { tickCards, card, outside } from './cards.js';
import { Ground, GroundKit } from './ground.js';

/** Vista de esquina: la casa se ve girada 45 grados, como una maqueta isométrica. */
const NEAR = 3.4, FAR = 12.4, HOME_SPAN = 12.3, CLOSE = 7.4, WIDE = .8, CHORE = 2.8;
// La criatura es la protagonista: se dibuja algo más grande que los muebles, y más aún de pequeña.
// Tamaño en el mundo: lo manda lo que ocupa a lo ancho, que crece con la edad y siempre cabe por los pasos de la casa.
/** Fuera se la ve al tamaño de la puerta y de los bancales, no al de la habitación. */
/** Salas con suelo de losa; las demás son de madera. */
const TILED = new Set(['shop_general', 'shop_nursery', ...['brote', 'coral', 'kiwi', 'nispero', 'ola', 'perla', 'tinta', 'zafiro'].map(who => 'home_' + who)].map(name => 'local_' + name));
const OUTSIDE = { home: 1, garden: .6, meadow: .9 };
const PRESENCE = (height, girth) => Math.min(1.45, (.4 + .08 * Math.max(0, Math.min(1, (height - .7) / .65))) / girth);
const CENTER = new THREE.Vector3(0, .3, .1);
/** Dónde mira la cámara al pedir una zona. */
const VIEWS = { home: 'bed', kitchen: 'food', care: 'bath', garden: [0, .3, 4] };
// Luz por momento del día. `sun`: de dónde viene; por la mañana entra por la izquierda, por la tarde por la derecha y de noche es la luna. `haze` tiñe el cielo del bioma; `lamp` y `glow` encienden farolillos y objetos con luz propia.
export const LIGHTS = {
  dawn: { sun: [-11, 9.5, 8], light: '#fff0dc', shade: '#d9bcc2', cosy: '#fff0dc', haze: ['#ffd4b0', .42], lamp: .25, glow: .5, pane: '#ffe3c8', low: '#ffc49a' },
  day: { sun: [-6.5, 15, 7.5], light: '#fffaf0', shade: '#b7a79c', cosy: '#fff5e2', haze: ['#ffffff', 0], lamp: .04, glow: .3, pane: '#bfe6f7', low: '#fff3d6' },
  dusk: { sun: [11, 9.5, 8], light: '#ffd2ac', shade: '#b98fa6', cosy: '#dcb692', haze: ['#e08a78', .7], lamp: .75, glow: 1.0, pane: '#9a86c2', low: '#ffad78' },
  night: { sun: [6, 14, 8], light: '#9498d4', shade: '#7377b8', cosy: '#a87f5c', haze: ['#2a3266', .96], lamp: 1.5, glow: 1.5, pane: '#27306a', low: '#5a5fa0' },
};
/** El cielo de las láminas que lo tienen aparte: arriba, en el horizonte, cuánto tapa al pintado y cuánto es de noche. De día manda el que pintó Codex. */
const SKIES = { dawn: ['#8fadd6', '#ffd3b2', .78, .10], day: ['#8fb8d6', '#dcecf2', 0, 0], dusk: ['#7078b6', '#ffb18a', .86, .24], night: ['#141b42', '#4c5793', .97, 1] };
/** La luz no cambia de golpe: va de un momento al siguiente con el reloj (minutos desde medianoche). Los momentos son los del motor (`DayPhase`). */
const CLOCK = [[0, 'night'], [335, 'night'], [385, 'dawn'], [455, 'dawn'], [545, 'day'], [1075, 'day'], [1160, 'dusk'], [1235, 'dusk'], [1320, 'night'], [1440, 'night']];
const momentOf = m => m >= 360 && m < 510 ? 'dawn' : m >= 510 && m < 1140 ? 'day' : m >= 1140 && m < 1290 ? 'dusk' : 'night';
/** Entre qué dos momentos se está y cuánto se ha pasado al segundo. */
const between = (minutes, phase) => { if (minutes === null || momentOf(minutes) !== phase) return [phase, phase, 0]; const i = Math.max(1, CLOCK.findIndex(([at]) => at > minutes)), [a, from] = CLOCK[i - 1], [b, to] = CLOCK[i]; const k = (minutes - a) / (b - a); return [from, to, k * k * (3 - 2 * k)]; };
const CARING = new Set(['Eat', 'Drink', 'Bathe', 'Birth', 'Evolve']);
const MOODS = { hungry: ['sad', 'small'], thirsty: ['sad', 'small'], exhausted: ['half', 'small'], dirty: ['open', 'wavy'], needsToilet: ['wide', 'wavy'], sad: ['sad', 'sad'], lonely: ['sad', 'small'], bored: ['half', 'flat'], uncomfortable: ['sad', 'flat'], happy: ['open', 'open'], radiant: ['sparkle', 'open'] };

/** Resumen de un plano, para saber si ha cambiado. */
export const planKey = plan => JSON.stringify([plan.cols, plan.rows, plan.floor, plan.paper, plan.across, plan.along, plan.items.map(i => [i.id, i.kind, i.x, i.z, i.turn, i.lift, i.host, i.spot])]);
function dispose(root) {
  root.traverse(node => {
    if (!node.isMesh) return;
    node.geometry.dispose();
    for (const material of [].concat(node.material)) { for (const value of Object.values(material)) if (value && value.isTexture) value.dispose(); material.dispose(); }
  });
}
const hue = ([r, g, b]) => { const hsl = {}; new THREE.Color(r, g, b).getHSL(hsl); return hsl; };

const raiseCreature = async (buffer, form) => { const record = await raisePet(buffer, form); record.radius = record.girth * PRESENCE(record.height, record.girth); return record; };

export class Stage {
  constructor(canvas, engine, art, clipNames) {
    Object.assign(this, { canvas, engine, art, clipNames });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dfe6cf');
    this.camera = new THREE.PerspectiveCamera(FOV, 1, .5, 140);
    this.uniforms = worldUniforms();
    this.key = new THREE.DirectionalLight(0xffedd0, 2.7);
    this.key.position.set(-6.5, 15, 7.5);
    this.worldHolder = new THREE.Group();
    this.petHolder = new THREE.Group();
    this.petHolder.visible = false;
    // La visita, o quien recibe en su casa: otra criatura con su mirada y su inercia.
    this.guest = { petHolder: new THREE.Group(), gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 }, mood: ['sparkle', 'open'], record: null, spare: null, loading: null, task: null, job: null };
    this.guest.petHolder.visible = false;
    this.scene.add(this.key, this.key.target, this.worldHolder, this.petHolder, this.guest.petHolder);
    Object.assign(outside, { uSnow: this.uniforms.uSnow, uWet: this.uniforms.uWet, uMist: this.uniforms.uMist, uHaze: this.uniforms.uSky });
    this.fx = new Effects(this.scene, this.uniforms);
    this.fx.onCue = name => this.onCue?.(name);
    this.yard = new Yard(this.scene, this.uniforms, this.fx);
    this.sky = new Sky(this.scene, this.uniforms, this.fx);
    this.house = new House(this.uniforms); this.scene.add(this.house.root); this.fx.physics.view = this.house; this.paper = new Paper(this.scene, this.uniforms); this.paper.warm = plate => { const { uMap, uLife } = plate.material.uniforms; for (const map of [uMap.value, uLife?.value]) if (map) this.renderer.initTexture(map); this.renderer.compileAsync(plate.mesh, this.camera, this.scene).catch(() => {}); };      // con tiempo, para que pasar la hoja no dé un tirón
    this.house.onDress = (floor, paper) => this.paper.dress(floor, paper).catch(error => console.error(error)); this.local = new RoomPlate(); this.scene.add(this.local.mesh); this.shadow = shadeFloor(this.house.uniforms.uNook.value); this.scene.add(this.shadow);
    // El suelo: una sola luz para las sombras de todo, y lo que queda delante de qué.
    this.soil = new GroundKit(); this.ground = this.yard.ground = this.house.soil = new Ground(this.scene, this.soil, () => this.sense()); this.ground.house = this.house; this.ground.onRetreat = () => { this.paper.layered = this.fx.grounded = false; if (this.house.plan) this.house.shade(); }; this.stepIn(this.ground, this.petHolder, {}); this.stepIn(this.ground, this.guest.petHolder, { feet: () => this.guest.record?.soles, kind: () => this.guest.record?.look, strength: 1 }); this.renderer.debug.onShaderError = (gl, program, vertex, fragment) => { console.error('sombreador', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)); this.soil.fail(new Error('un dibujo no se ha podido preparar')); };
    this.loader = new GLTFLoader();
    // Dónde se está mirando: dentro de casa, en el jardín o en el prado. Cada sitio es una lámina.
    this.page = new Page(); this.place = 'home'; this.kept = null; this.outZoom = 1;
    this.creatures = new Map();
    this.loading = new Map();
    Object.assign(this, { shown: null, world: null, worldKey: null, looking: null, preview: null, egg: null, mood: null, moteKinds: null, tint: [1, 1, 1], accent: '#ffcf6b' });
    // Encuadre: a qué distancia se mira, desde dónde y cuánto lo ha movido el dedo.
    Object.assign(this, { span: FAR, far: FAR, zoom: HOME_SPAN, orbit: 0, corner: 1, lean: .5, facing: YAW, close: null, pan: new THREE.Vector3(), focus: new THREE.Vector3(-1.5, .35, -1), near: 0, sink: 0, sinkGoal: 0, touched: -1e9 });
    // Hacia dónde mira la cabeza y qué inercia llevan orejas y cola.
    Object.assign(this, { gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 } });
    Object.assign(this, { paused: false, covered: false, away: false, onSignals: null, onMissing: null, onCue: null, signalCount: 0, revision: -1, last: null, clock: 0, careUntil: 0 });
    this.lighting = { phase: 'day', lampOn: true };
    this.light = null;
    // Mientras hay cine manda su cámara; `trial` es el hogar que se enseña antes de que haya partida.
    this.cine = null; this.trial = null; this.play = null;
    this.stale = null; this.veiled = false; this.stats = { fps: 0, calls: 0, triangles: 0, loadMs: 0 };
    this.frames = 0; this.fpsFrom = performance.now(); this.slow = 0;
    const asked = new URLSearchParams(location.search).get('calidad');
    this.locked = asked !== null; this.quality = 0;
    this.raycaster = new THREE.Raycaster();
    this.setQuality(Number(asked) || 0);
    addEventListener('resize', () => this.resize());
    this.applyLighting(true);
    this.renderer.setAnimationLoop(time => this.tick(time));
  }

  /** Tres calidades: si el teléfono no llega, primero baja la resolución y luego el pelo y las sombras. */
  setQuality(level) {
    this.quality = level; if (this.sky) this.sky.quality = level; this.soil.scale = [.9, .75, .5][level];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1.6, 1.25][level]));
    this.resize();
  }

  resize() {
    const width = this.canvas.clientWidth || innerWidth, height = this.canvas.clientHeight || tall();
    this.renderer.setSize(width, height, false);
    this.size = { width, height };
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.fx.sprites.uniforms.uScale.value = height * this.renderer.getPixelRatio() / (2 * HALF);
  }

  /** Carga la parcela de un hogar: la propia o, de visita, la de un vecino. `again` la prepara de nuevo aunque sea del mismo bioma. */
  async setHome(biome, again = false) {
    const entry = this.art.lot(biome);
    if (!entry) throw new Error('no hay escenario para ' + biome);
    this.pan.set(0, 0, 0); this.leaveRoom();
    if (this.worldKey === entry.id) {
      if (!again) return null;
      this.yard.forget(); const reply = this.engine.call('ground', this.walkable()); this.raiseHouse(true);
      this.span = document.body.classList.contains('still') ? this.zoom : this.far; return reply;
    }
    const started = performance.now(), [buffer] = await Promise.all([fetchModel(entry), this.house.setTheme(biome)]), reply = this.engine.call('world', {}, buffer);
    if (!reply.ok) throw new Error('escenario no válido: ' + (reply.error?.args?.[0] || reply.error?.code));
    const world = dressWorld(await this.loader.parseAsync(buffer, ''), this.uniforms);
    if (this.world) { this.worldHolder.remove(this.world.root); dispose(this.world.root); }
    this.world = world;
    this.worldHolder.add(world.root);
    world.root.updateMatrixWorld(true);
    this.fx.setWorld(world.root);
    this.yard.setWorld(world.root); this.loadKit();
    await this.paper.setHome(biome || 'mistwood', world.info); this.corner = this.paper.side; useFaces(this.paper.spec.lamps); this.house.open(this.paper.look); this.enter('home'); this.ground.lay(this.paper, biome || 'mistwood', world.info).then(() => { this.paper.layered = this.fx.grounded = this.ground.ok; if (this.house.plan) this.house.draw(); });
    this.worldKey = entry.id;
    const ready = this.engine.call('ground', this.walkable());
    this.raiseHouse(true); await this.house.ready;
    this.stats.loadMs = performance.now() - started;
    // Se entra viendo la parcela entera y la cámara baja hacia la criatura.
    this.span = document.body.classList.contains('still') ? this.zoom : this.far;
    this.applyLighting(true);
    this.applyMotes();
    return ready.ok ? ready : reply;
  }

  // ---------- Sitios ajenos ----------
  /** Lleva a una tienda o a casa de un vecino. `extra`: lo que cuenta el motor de ese sitio. La casa y el jardín propios esperan detrás tal como estaban. */
  async setRoom({ room, anchors, ground, biome }) {
    await this.house.setTheme(this.house.theme); await this.local.open(room); this.pan.set(0, 0, 0); this.outZoom = 1; this.ground.floor('room', { level: 0, material: TILED.has(room.plate) ? 'tile' : 'wood', inside: true });
    this.local.biome = biome; this.furnish(room, anchors, ground); this.enter('home'); await this.house.ready; this.applyLighting(true);
  }
  furnish(room, anchors, ground) { this.houseKey = null; this.houseGround = ground; this.house.furnish(room, anchors); this.fx.setHouse(this.house, anchors, ground); this.relight(); }
  leaveRoom() { if (!this.local.room) return; this.local.hide(); this.house.room = null; this.houseKey = null; this.outZoom = 1; this.sky.inside = false; this.sky.now = true; this.ground.sweep('room'); }

  // ---------- Sitios ----------
  /** El centro de la casa, a donde mira la cámara de lejos. */
  get heart() { return CENTER.clone(); }
  /** En qué sitio cae un punto de la parcela, según lo lejos que esté de la puerta. Con holgura, para no ir y venir. */
  placeOf(z) { if (this.local.room) return 'home'; const gate = this.world?.info.garden?.gate ?? 1e9, { place } = this; return z < (place === 'home' ? 1.62 : 1.34) ? 'home' : z < gate + (place === 'meadow' ? -.15 : .15) ? 'garden' : 'meadow'; }
  /** Si lo que hay en ese punto está a la vista. */
  here(z) { return this.placeOf(z) === this.place; }
  /** Se va a ese sitio sin más. La lámina, lo que hay en él y la cámara cambian a la vez. */
  enter(place) {
    this.place = place; const home = place === 'home'; const away = !!this.local.room; this.paper.enter(place); this.paper.group.visible = !away; this.sky.now ||= !!this.sky.inside !== away; this.sky.inside = away; this.facing = home && !away ? this.paper.look.yaw : 0; this.house.root.visible = home; this.shadow.visible = home && !away; this.yard.group.visible = !home; this.yard.show(place); this.ground.show(away ? 'room' : place); this.fx.setPlace(place, this.world?.info, z => this.here(z)); this.sky.goOut(home ? null : this.focus);
    if (home) { this.near = 0; this.careUntil = 0; this.span = this.zoom; } this.settled = false; this.looking = null; this.pan.set(0, 0, 0); this.onPlace?.(place);
  }
  /** Lo que decide la luz de las sombras: el hogar, la hora, el tiempo y la nieve. */
  sense(biome = this.local.room ? this.local.biome : this.world ? this.paper.biome : 'mistwood') { return { biome, phase: this.lighting?.phase ?? 'day', weather: this.sky?.kind ?? 'sunny', snow: this.uniforms.uSnow.value }; }
  /** Quien está de pie: pisa con sus pies, y al subirse a un mueble la sombra se suelta. */
  stepIn(ground, holder, options) { return ground.anchor(holder, { feet: () => this.shown?.soles, kind: () => this.shown?.look, strength: () => this.perched && ground === this.ground ? 0 : 1, ...options }); }
  /** Lo pide el dedo: se queda ahí un rato aunque la criatura esté en otro lado. */
  visit(place) { this.looking = null; this.kept = { place, until: this.clock + 40 }; }
  /** A dónde hay que mirar ahora: a donde se ha pedido o, si no, a donde esté la criatura. */
  wantedPlace(f) {
    if (this.decor || this.egg || this.trial && !this.shown) return 'home'; if (this.preview) return this.placeOf(this.preview.target.z); if (this.close) return this.placeOf(this.close.z);
    if (this.looking) { const at = this.looking.at ?? VIEWS[this.looking.zone]; return typeof at === 'string' ? 'home' : this.placeOf(at[2]); }
    if (this.kept && this.kept.until > this.clock) return this.kept.place; this.kept = null;
    // En casa ajena se ve primero el jardín, donde reciben, y luego la casa, que es donde hay algo escondido.
    if (this.abroad) { this.landed ??= this.clock; if (this.clock - this.landed > 8) return 'home'; } else this.landed = null;
    const pet = f[1] > 0, guest = this.company && f[20] > 0; return pet ? this.placeOf(f[4]) : guest ? this.placeOf(f[23]) : this.place;
  }
  follow_(f) {
    // Con un menú encima no se dibuja nada: la hoja no se quedaría a medias, se cambia ya.
    if (this.covered) this.page.stop();
    const want = this.wantedPlace(f); if (want === this.place || this.page.busy || !this.world) return;
    if (this.first || this.fx.still || this.covered || this.veiled) { this.first = false; return this.enter(want); } this.page.turn(() => { this.settle(); this.enter(this.wantedPlace(this.lastFrame ?? f)); }, .40); this.onCue?.('page');
  }

  /** Levanta la casa sobre el plano que tenga el motor. Si no ha cambiado, no hace nada. */
  raiseHouse(force = false, wanted = null) {
    if (!this.world || !this.house.theme || (this.house.editing && !force) || (wanted && !force && planKey(wanted) === this.houseKey)) return false;
    const { plan, room, anchors, ground, shell } = (this.trial ? this.engine.call('premiere', { biome: this.trial }) : this.engine.call('house')).extra || {}; if (room && this.local.room) { this.furnish(room, anchors, ground); return true; } if (!plan || this.local.room) return false;
    this.houseKey = planKey(plan); this.house.shell = shell; this.house.build(plan, anchors); this.houseGround = ground;
    this.fx.setHouse(this.house, anchors, ground);
    this.fitHouse(); this.syncThings(); this.placeEgg();
    return true;
  }
  /** Enseña un hogar con la casa con la que se empezaría en él, sin que haya partida. Con partida no hace nada: el hogar ya es el suyo. */
  async premiere(biome) { if (this.trial === biome || !this.engine.call('premiere', { biome }).ok) return; this.trial = biome; try { if (await this.setHome(biome) === null) this.raiseHouse(true); } catch (error) { this.trial = null; throw error; } }
  /** Un modelo de criatura suelto, fuera de la familia. */
  async raise(form) { return raiseCreature(await fetchModel(this.art.creature(form)), form); }
  discard(root) { dispose(root); }
  presence(record) { return PRESENCE(record.height, record.girth); }
  /** Modo decorar: los muebles sueltos, vista desde más arriba y nadie dentro. Sin plano, vuelve a la casa de siempre. */
  decorate(plan) {
    this.leaving = false; if (plan) {
      const { x, z } = this.paper.heart; this.house.hold(null); this.decor ??= { at: new THREE.Vector3(x, .3, z), span: this.zoom }; this.looking = null;
      this.house.build(plan, null, true); this.fx.physics.setWorld(this.houseGround, this.fx.yardMovers); this.fx.movers = this.fx.yardMovers;
    } else if (this.decor) { this.decor = null; this.sinkGoal = 0; this.house.editing = false; this.house.hold(null); this.raiseHouse(true); }
    this.fx.messes.hide(!!plan);
  }
  /** Se acaba de decorar: quien vive aquí vuelve a su sitio al pasar la hoja, no de golpe. */
  decorated() { if (this.fx.still || this.page.busy) return this.decorate(null); this.leaving = true; this.onCue?.('page'); this.page.turn(() => { if (this.leaving) this.decorate(null); }); }
  /** Las lámparas donde estén ahora. */
  relight() { this.house.light(); const lamps = [...[], ...this.house.lamps].slice(0, 16); paint.uLamps.value.forEach((lamp, i) => lamp.set(...(lamps[i] || [0, -50, 0, 0]))); }

  /** Lo que depende de lo grande que sea la casa: relleno del jardín, luces, sombra y encuadre. */
  fitHouse() {
    const { width, back } = this.house, lamps = [...[], ...this.house.lamps].slice(0, 16);
    paint.uLamps.value.forEach((lamp, i) => lamp.set(...(lamps[i] || [0, -50, 0, 0])));
    this.paper.fit(width, back); const { box } = this.house; this.sky.setHouse(Math.max(-box.x0, box.x1), box.z0); { const { x, z } = this.paper.heart; CENTER.set(x, .3, z); }
    // La sala ocupa siempre casi todo el ancho, mida lo que mida la casa. Si ha crecido, se vuelve a encuadrar.
    const { wide } = this.paper.spec, size = wide ? wide / this.paper.unit / HOME_SPAN : (width * 2 + 1.2 - back) / 14.4; if (size !== this.sized) { this.sized = size; this.zoom = HOME_SPAN * size; }
    this.far = (wide ? HOME_SPAN : FAR) * size; this.shadow.material.uniforms.uHouse.value.set(width, back);
  }

  /** Herramientas y cultivos. Si no llegan, la criatura sigue con sus gestos y se vuelve a intentar al cambiar de hogar. */
  loadKit() {
    if (this.yard.kit || this.kitting) return this.kitting; return this.kitting = this.yard.load().catch(error => console.error(error)).finally(() => { this.kitting = null; });
  }

  /** Suelo libre en celdas de 10 cm. Viene calculado con el escenario. */
  walkable() { return this.world.info.ground; }

  /** El suelo despejado más cercano a un punto: `room` a la redonda, sin bancales, y lejos de cada punto de `away` ({ x, z, far }). `thumb`: píxeles de un dibujo que se pone ahí y que no debe tapar ningún mueble. */
  clearing(x, z, room = .3, away = [], thumb = 0) {
    const map = this.place === 'home' ? this.houseGround : this.world?.info.ground; if (!map) return { x, z };
    const { x0, z0, cell, cols, free } = map, rows = free.length / cols, n = Math.ceil(room / cell), reach = Math.ceil((thumb ? 9 : 4) / cell), on = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows && free[r * cols + c] === '1';
    const c0 = Math.floor((x - x0) / cell), r0 = Math.floor((z - z0) / cell), out = this.place === 'garden', beds = out ? this.yard.beds : [], tall = out ? this.world.info.garden.front || [] : []; let best = null, least = Infinity;
    const { right, up } = this.house, half = thumb * this.span / this.size.width / 2, boxes = half && this.place === 'home' ? [...this.house.boxes.values()].filter(box => !box.rug) : [], hides = p => { const a = p.x * right.x + p.z * right.z, b = p.x * up.x + .2 * up.y + p.z * up.z; return boxes.some(box => a + half > box.l && a - half < box.r && b + half * 2 > box.b && b - half < box.t); };
    for (let r = r0 - reach; r <= r0 + reach; r++) for (let c = c0 - reach; c <= c0 + reach; c++) {
      const far = (c - c0) ** 2 + (r - r0) ** 2; if (far >= least || !on(c, r)) continue; let ok = true; for (let i = -n; i <= n && ok; i++) for (let j = -n; j <= n && ok; j++) ok = i * i + j * j > n * n || on(c + i, r + j);
      const p = { x: x0 + (c + .5) * cell, z: z0 + (r + .5) * cell }; if (!ok || (out ? p.z < 2.4 || tall.some(one => p.x > one.x[0] - .4 && p.x < one.x[1] + .4 && p.z > one.z - 3.7 && p.z < one.z + .2) : p.z > 1.5) || beds.some(({ quad }) => p.x > Math.min(quad[0][0], quad[3][0]) - room - .1 && p.x < Math.max(quad[1][0], quad[2][0]) + room + .1 && p.z > Math.min(quad[0][1], quad[1][1]) - room && p.z < Math.max(quad[2][1], quad[3][1]) + room + .45) || away.some(one => Math.hypot(p.x - one.x, p.z - one.z) < one.far) || hides(p)) continue;
      least = far; best = p;
    }
    return best ?? (thumb ? this.clearing(x, z, room, away) : { x, z });
  }

  /** Descarga un modelo de criatura, se lo enseña al director y lo deja listo para dibujar. */
  ensureCreature(form, immediate = false) {
    if (this.creatures.has(form)) return Promise.resolve(null);
    if (this.loading.has(form)) return this.loading.get(form);
    const task = (async () => {
      const entry = this.art.creature(form);
      if (!entry) throw new Error('no hay modelo para ' + form);
      const buffer = await fetchModel(entry), record = await raiseCreature(buffer, form);
      this.creatures.set(form, record);
      const reply = this.engine.call('creature', { form, immediate, radius: record.radius }, buffer);
      if (!reply.ok) { this.creatures.delete(form); throw new Error('modelo no válido (' + form + '): ' + (reply.error?.args?.[0] || reply.error?.code)); }
      return reply;
    })().finally(() => this.loading.delete(form));
    this.loading.set(form, task);
    return task;
  }

  /** Trae el dibujo de quien va a acompañar. Espera guardado hasta que se pasa la hoja. */
  seatGuest(form) {
    const guest = this.guest; if (guest.loading === form) return guest.task; guest.loading = form;
    return guest.task = (async () => {
      const buffer = await fetchModel(this.art.creature(form)), record = [guest.record, guest.spare].find(one => one?.form === form) ?? await raiseCreature(buffer, form);
      if (guest.loading !== form) { if (record !== guest.record && record !== guest.spare) this.scrap(record); return; }
      if (record !== guest.record && record !== guest.spare) { this.scrap(guest.spare); guest.spare = record; } guest.loading = null; await record.prepare(this.stageInfo?.coming?.[1]);
      const reply = this.engine.call('companion', { form, radius: record.radius }, buffer);
      if (!reply.ok) throw new Error('visita no válida (' + form + '): ' + reply.error?.code);
      this.applyStage(reply.stage);
    })().catch(error => console.error(error)).finally(() => { if (guest.loading === form) guest.loading = null; });
  }
  scrap(record) { if (!record) return; record.root.removeFromParent(); record.dress.dispose(); dispose(record.root); }
  /** Pone el dibujo de quien se ve ahora; el que deja de verse se guarda por si vuelve. */
  showGuest(form) {
    const guest = this.guest; if ((guest.record?.form ?? null) === form) return;
    guest.dish?.removeFromParent(); guest.dish = null; this.yard.drop(guest); const was = guest.record, next = guest.spare?.form === form ? guest.spare : null; if (was) guest.petHolder.remove(was.root); if (was) { if (guest.spare !== next) this.scrap(guest.spare); guest.spare = was; } else if (next) guest.spare = null;
    guest.record = next; if (next) guest.petHolder.add(next.root); else if (form) this.seatGuest(form);
  }

  // ---------- Pasar la hoja ----------
  /** Nadie camina: si hay una viñeta nueva, se ve al pasar una hoja de papel. Aquí se coloca, ya tapada. */
  settle() { if (!this.stale) return; this.stale = null; const reply = this.engine.call('turn'); if (reply.ok) { this.applyStage(reply.stage); this.settled = false; this.onTurn?.(reply); } }
  /** Pasa la hoja y espera a que se vea lo nuevo. */
  async leaf() {
    const pause = ms => new Promise(done => setTimeout(done, ms)); await Promise.race([(async () => { await this.guest.task; await this.sketch; })(), pause(9000)]); if (!this.stale) return;
    if (this.unseen) return this.settle(); for (let i = 0; i < 30 && this.page.busy; i++) await pause(60);
    this.onCue?.('page'); await Promise.race([new Promise(done => this.page.turn(() => { this.settle(); setTimeout(done, 480); })), pause(2500)]); this.settle();
  }
  /** La escena está tapada o no se mira: se puede cambiar sin más. */
  get unseen() { return this.covered || this.veiled || this.paused || !!this.decor || !!this.cine || !!this.play || this.fx.still; }
  /** Una viñeta nueva espera a que no se esté hablando ni eligiendo nada. */
  turnPage() {
    if (!this.stale || this.drawing || this.page.busy || this.hold?.()) return; if (this.unseen || !this.stale.some(z => this.here(z))) return this.settle();
    this.onCue?.('page'); this.page.turn(() => this.settle());
  }

  /** Lo que le dan de merendar, en la mano. */
  servedGuest(on) {
    const guest = this.guest, hand = guest.record?.hand; guest.dish?.removeFromParent(); guest.dish = null; if (!on || !hand) return;
    const dish = card('food_' + guest.food); if (!dish) return; hand.updateWorldMatrix(true, false); dish.scale.setScalar(.8 / new THREE.Vector3().setFromMatrixScale(hand.matrixWorld).x); hand.add(dish); guest.dish = dish; guest.dishUntil = this.clock + 2.6;
  }

  /** Ajusta lo que se ve al estado que publica el director (forma mostrada, tinte, tamaño). */
  applyStage(stage) {
    if (!stage) return;
    this.stageInfo = stage; this.yard.setJob(stage.job); this.yard.snowSpot = stage.snowman;
    this.syncThings();
    if (stage.missing) this.onMissing?.(stage.missing);
    this.guest.job = stage.guestJob; this.stale = stage.turn ?? null; this.showGuest(stage.guest ?? null); if (stage.guestMissing) this.seatGuest(stage.guestMissing);
    const record = stage.form ? this.creatures.get(stage.form) : null;
    if (stage.form && !record && stage.missing !== stage.form) this.onMissing?.(stage.form);
    this.petExpected = !!record;
    // Las ilustraciones de ahora se ponen; las que vienen se traen antes de pasar la hoja.
    this.pose(stage); { const { coming = [] } = stage, key = JSON.stringify([stage.form, stage.guest, stage.pose, stage.guestPose, coming]); if (this.sketchKey !== key) { this.sketchKey = key; this.drawing = true; const mine = this.sketch = Promise.all([record?.prepare(stage.pose), record?.prepare(coming[0]), this.guest.record?.prepare(stage.guestPose), ...[this.guest.record, this.guest.spare].filter(one => one && one.form === coming[2]).map(one => one.prepare(coming[1]))]).then(() => { if (this.sketch === mine) this.drawing = false; }); } }
    this.showEgg(!!stage.egg);
    if (this.shown !== record) {
      if (this.shown) this.petHolder.remove(this.shown.root);
      this.shown = record || null;
      if (record) this.petHolder.add(record.root);
      // Solo se conservan el modelo visible y el que está por llegar.
      for (const [form, other] of this.creatures) if (other !== record && form !== stage.pending && form !== stage.missing) { other.dress.dispose(); dispose(other.root); this.creatures.delete(form); }
    }
    if (record && record.tintRevision !== stage.revision) {
      record.tintRevision = stage.revision; { const c = new THREE.Color(...(stage.tint.Skin || stage.reference.Skin || [1, .8, .6])); this.yard.skin = '#' + c.getHexString(); }
      // Cada individuo tiene su matiz: se gira el tono del pelo lo mismo que su genoma lo aparta del color de su especie.
      const mine = stage.tint.Skin, kind = stage.reference.Skin;
      let shift = mine && kind && hue(kind).s > .06 ? hue(mine).h - hue(kind).h : 0;
      if (shift > .5) shift -= 1; if (shift < -.5) shift += 1;
      record.dress.shared.uShift.value = Math.max(-.12, Math.min(.12, shift));
    }
  }

  /** Cada cual, en la ilustración que le toca. Al nacer y al crecer se ve la lámina de siempre. */
  pose(stage = this.stageInfo, clip = null) { this.guest.record?.strike(stage?.guestPose ?? null); if (stage?.form && !this.play) this.creatures.get(stage.form)?.strike(clip === 'Evolve' || clip === 'Birth' ? null : stage.pose ?? null); }

  /** Lo que hay por el suelo y el váter, como los tenga el motor. */
  syncThings() { const info = this.stageInfo; if (info && this.world) { this.fx.messes.sync(info.messes || [], info.toiletFull, this.fx.anchor.toilet); for (const item of this.fx.messes.items.values()) if (item.kind === 'poop') item.pie ??= this.ground.anchor(item.group, { kind: 'poop_firm', loose: true }); } }

  // ---------- Huevo ----------
  /** Se dibuja en la cama. Al nacer, se abre antes de irse. */
  async showEgg(on) {
    if (this.eggOn === on) return;
    this.eggOn = on;
    if (!on) {
      if (this.egg?.actions.Hatch && this.shown === null && this.petExpected) { this.playEgg('Hatch'); this.egg.until = 3.2; this.egg.opening = 1.7; this.egg.hatching = true; }
      else this.dropEgg();
      return;
    }
    this.dropEgg();
    try {
      const egg = await this.buildEgg();
      if (!this.eggOn) return dispose(egg.root);
      this.egg = egg; this.scene.add(egg.root); this.placeEgg();
    } catch (error) { console.error(error); }
  }
  async buildEgg() { const egg = await raiseEgg(); egg.stand(this.facing); return egg; }
  /** `Warm` al darle calor, `Wiggle` cuando falta poco y `Hatch` una sola vez, al nacer. */
  playEgg(name) {
    const egg = this.egg, action = egg?.actions[name];
    if (!action || egg.until < Infinity || action.isRunning()) return;
    action.reset().setEffectiveWeight(1).fadeIn(.15).play();
    const p = egg.root.position;
    if (name === 'Warm') { egg.warmth = 1; this.fx.hearts(p.x, p.y + .5, p.z, 5, .2); this.fx.sparkles(p.x, p.y + .3, p.z, 10, .35); }
    if (name === 'Wiggle') { this.fx.sparkles(p.x, p.y + .3, p.z, 4, .3); this.onCue?.('knock'); }
    if (name === 'Hatch') this.onCue?.('crack');
  }
  dropEgg() { if (!this.egg) return; this.scene.remove(this.egg.root); dispose(this.egg.root); this.egg = null; }
  placeEgg() { const bed = this.fx.anchor.bed; if (this.egg && bed) { this.egg.root.position.copy(bed); this.egg.root.scale.setScalar(1); } }

  // ---------- Luz y ambiente ----------
  setMotes(motes) { this.moteKinds = motes || {}; this.applyMotes(); }
  /** El tiempo que hace, tal como lo cuenta el motor. */
  setSky(report, biome) { this.yard.setSnowman(!!report?.snowman); if (this.sky.set(report, biome)) { this.applyLighting(this.sky.now); this.applyMotes(); } }
  /** Partículas del aire: las del bioma, las de la estación o ninguna si cae algo del cielo. */
  applyMotes() {
    const still = document.body.classList.contains('still'), dark = this.lighting.phase === 'night' || this.lighting.phase === 'dusk';
    this.fx.still = still;
    const rough = ['rain', 'snow', 'wind'].includes(this.sky.kind) || this.sky.report?.season === 'winter' || this.uniforms.uSnow.value > .2;
    this.fx.setAir(this.sky.motes(this.moteKinds?.[dark ? 'night' : 'day']), rough ? null : [this.accent, '#fff3c4']);
  }
  setMood(mood) { this.mood = MOODS[mood] || null; }
  /** `own`: lo pide el cine. Lo que pida el juego mientras tanto se guarda para después. */
  setLighting(phase, lampOn, own = false) { if (this.cine && !own) { this.asked = [phase, lampOn]; return; } if (!own) this.asked = null; if (this.lighting.phase === phase && this.lighting.lampOn === lampOn) return; this.lighting = { phase, lampOn }; this.applyLighting(); this.applyMotes(); }
  /** Qué hora es, en minutos desde medianoche: la luz va cambiando con ella. */
  setHour(minutes) { const m = Math.round(minutes); if (m === this.minutes) return; this.minutes = m; this.applyLighting(); }
  /** Tinte de luz del bioma (data/biomes.json). */
  setTint(tint, accent) { this.tint = tint || [1, 1, 1]; this.accent = accent || this.accent; this.applyLighting(); }

  /** Calcula la luz que toca; `glide` va hacia ella poco a poco, salvo la primera vez. */
  applyLighting(now = false) {
    const { phase, lampOn } = this.lighting, [from, to, k] = between(this.minutes ?? null, LIGHTS[phase] ? phase : 'day'), a = LIGHTS[from], b = LIGHTS[to], num = key => a[key] + (b[key] - a[key]) * k, color = key => new THREE.Color(a[key]).lerp(new THREE.Color(b[key]), k), tint = c => { c.r *= this.tint[0]; c.g *= this.tint[1]; c.b *= this.tint[2]; return c; };
    this.goal = { light: tint(color('light')), shade: tint(color('shade')), back: washed(tint(new THREE.Color(this.world?.info.lawn || '#93c15a')), color('light')),
      sun: new THREE.Vector3(...a.sun).lerp(new THREE.Vector3(...b.sun), k), cosy: color('cosy'), lamp: num('lamp') * (lampOn ? 1 : .18), glow: num('glow') * (lampOn ? 1 : .45), pane: color('pane'), low: color('low') };
    this.sky.shine(this.goal, phase); edgeTone('#' + this.goal.back.getHexString());
    // El cielo aparte: el de la hora, cubierto si hace malo.
    const [p, q] = [SKIES[from], SKIES[to]], sky = i => new THREE.Color(p[i]).lerp(new THREE.Color(q[i]), k), night = p[3] + (q[3] - p[3]) * k, grey = this.sky.report ? this.sky.look.haze[1] * (.45 + .55 * this.sky.report.strength) : 0, haze = new THREE.Color(this.sky.look.haze[0]).multiplyScalar(1 - .82 * night);
    Object.assign(this.goal, { skyTop: sky(0).lerp(haze, grey * .8), skyLow: sky(1).lerp(haze, grey), skyMix: Math.max(p[2] + (q[2] - p[2]) * k, grey), night });
    if (now) this.glide(1);
  }
  glide(k) {
    const g = this.goal, u = this.uniforms, near = (object, key, value) => { object[key] += (value - object[key]) * k; };
    paint.uLight.value.lerp(g.light, k); paint.uShade.value.lerp(g.shade, k); paint.uCosy.value.lerp(g.cosy, k);
    this.scene.background.lerp((this.far_ ??= new THREE.Color()).copy(g.back).lerp(washed((this.white ??= new THREE.Color()).set('#eef3f8'), g.light), u.uSnow.value * .96), k); u.uSky.value.copy(this.scene.background).convertLinearToSRGB();
    if (this.key.position.distanceToSquared(g.sun) > .0004) this.key.position.lerp(g.sun, k);
    air.uSkyTop.value.lerp(g.skyTop, k); air.uSkyLow.value.lerp(g.skyLow, k); near(air.uSkyMix, 'value', g.skyMix); near(air.uNight, 'value', g.night); near(paint.uLampOn, 'value', g.lamp); near(u.uLamp, 'value', g.lamp); near(u.uGlow, 'value', g.glow); u.uPane.value.lerp(g.pane, k); u.uPaneLow.value.lerp(g.low, k);
  }

  // ---------- Fotograma ----------
  tick(time) {
    const dt = this.paused ? 0 : Math.min(.05, Math.max(0, (time - (this.last ?? time)) / 1000));
    this.last = time; this.clock += dt;
    const f = this.engine.frame(dt);
    if (!f) return;
    if (f[0] !== this.revision || f[14] > 0 !== this.missingFlag) { this.revision = f[0]; this.missingFlag = f[14] > 0; this.applyStage(this.engine.call('poll').stage); }
    if (f[12] !== this.signalCount) { this.signalCount = f[12]; const stage = this.engine.call('poll').stage, { signals } = stage; this.applyStage(stage); for (const name of signals) { this.fx.signal(name); if (name === 'friend:snack') this.servedGuest(true); if (name.startsWith('thanks') && !this.looking) this.careUntil = this.clock + 2.4; } if (signals.length) this.onSignals?.(signals); }
    // Un juego con sitio propio (estanque o cocina) dibuja su escena con esta misma criatura.
    this.turnPage(); if (this.play) { this.shown?.strike(this.play.pose ?? null); return this.play.tick(dt, time); }
    if (this.cine) return this.cine.tick(dt, time);
    if (this.covered) return;
    const pet = this.shown, clip = this.clipNames[f[7]], visible = f[1] > 0 && !!pet && !this.decor && !this.preview && !this.away && !(this.egg?.opening > 0);
    this.pose(this.stageInfo, clip); this.lastFrame = f; this.follow_(f); tickCards(this.clock); if (this.egg) this.tickEgg(dt, time);
    // Trabajando un bancal, si la criatura queda entre la cámara y la tierra se aparta de la vista.
    this.petHolder.visible = visible && this.here(f[4]) && !(this.close && !this.close.keep && Math.abs(f[2] - this.close.x) < 1.25 && f[4] > this.close.z - .55 && f[4] < this.close.z + 2.6);
    if (pet && f[1] > 0) {
      this.petHolder.position.set(f[2], f[3], f[4]);
      this.petHolder.rotation.order = 'XYZ'; this.petHolder.rotation.y = f[5];
      const size = f[6] * PRESENCE(pet.height, pet.girth) * (OUTSIDE[this.place] ?? 1);
      // Se aplasta un poco al caer y al frenar y vuelve a su forma como un muelle.
      const q = pet.posed ? 0 : Math.max(-.12, Math.min(.12, this.spring.q || 0)); this.petHolder.scale.set(size * (1 + q * .5), size * (1 - q), size * (1 + q * .5));
      // En la bañera se sienta a la altura que deja la cara y los brazos fuera del agua.
      const tub = this.fx.anchor.bath, soak = tub && Math.hypot(f[2] - tub.x, f[4] - tub.z) < .1 && f[3] > .2 ? Math.max(0, .5 - .3 * pet.height * size - f[3]) : 0;
      this.soak = (this.soak || 0) + (soak - (this.soak || 0)) * Math.min(1, dt * 8);
      this.petHolder.position.y += this.soak; this.perched = this.house.perch(f[2], f[3], f[4], this.perchAt ??= new THREE.Vector3()); if (this.perched) this.petHolder.position.add(this.perchAt);
      const own = this.groom?.posed ? this.groom : null; pet.face_(Math.sin(f[5] - this.facing)); pet.stand(this.facing, f[5]); this.follow(pet, own ? own.clip : clip, own ? own.time : f[8], own ? true : f[15] > 0, this.clipNames[f[10]] === 'Blink', dt);
      const at = this.fx.pet; Object.assign(at, { grown: f[6], x: f[2], y: f[3] + this.soak, z: f[4], yaw: f[5], visible, seen: this.petHolder.visible, height: pet.stature * size * stretched(), girth: pet.girth * size });
      this.petHolder.updateMatrixWorld(true);
      if (pet.crown) pet.crown.getWorldPosition(at.top); else at.top.set(f[2], f[3] + at.height, f[4]);
      if (visible && CARING.has(clip) && !(this.looking && f[19] > 0)) this.careUntil = Math.max(this.careUntil, this.clock + .8);
    }
    this.tickGuest(f, dt);
    this.yard.update(dt, { clip: visible ? clip : null, time: f[8], length: pet?.actions.get(clip)?.getClip().duration, working: f[19] > 0 && visible, hand: pet?.hand, pet: this.fx.pet, night: this.lighting.phase === 'night' || this.lighting.phase === 'dusk', still: this.fx.still });
    // Dentro de un mueble, lo que lleva en la mano queda detrás del borde, no por delante.
    if (this.perched && this.yard.held) this.yard.held.scale.z = .001;
    this.onWork?.(dt);
    (this.fx.eye ??= new THREE.Vector3()).setFromMatrixColumn(this.camera.matrixWorld, 2); this.fx.update(dt, visible && !this.groom ? clip : null, f[8], this.lighting.phase === 'night' || this.lighting.phase === 'dusk');
    if (pet) { const s = pet.dress.shared; s.uWet.value = this.fx.level.wet; s.uIndoor.value = this.place === 'home' && f[4] < 1.5 ? .94 : 0; s.uDark.value += ((this.lighting.phase === 'night' ? 1 : 0) - s.uDark.value) * Math.min(1, dt * 2); }
    this.uniforms.uTime.value = this.clock; this.sky.update(dt, this.fx.still, this.lighting.phase);
    this.glide(Math.min(1, dt * 1.8)); this.paper.tick(dt);
    if (this.preview) { this.preview.mixer.update(dt); this.preview.dress.face(this.preview.clip, dt, false, null); }
    this.frame(dt, f);
    this.beat = (this.beat || 0) + 1;
    this.renderer.render(this.scene, this.camera); this.page.draw(this.renderer, dt || .016, this.camera.aspect);
    this.measure(time);
  }

  /** La otra criatura: mismo cuerpo, misma inercia. Las dos se miran cuando están cerca. */
  tickGuest(f, dt) {
    const guest = this.guest, record = guest.record, here = f[20] > 0 && !!record, seen = here && !this.decor && !this.preview && this.here(f[23]), at = this.fx.guest, holder = guest.petHolder;
    holder.visible = seen; at.visible = seen;
    if (!here) return;
    if (guest.dish && this.clock > guest.dishUntil) this.servedGuest(false);
    const own = this.clipNames[f[25]], says = (guest.talk = Math.max(0, (guest.talk ?? 0) - dt)) > 0 && own !== 'Sleep' && record.actions.has('Talk'), clip = says ? 'Talk' : own; guest.asleep = own === 'Sleep'; this.yard.grip(guest, guest.job?.hold && clip !== 'Sleep' ? guest.job.hold : null, record.hand, dt);
    const size = PRESENCE(record.height, record.girth) * (OUTSIDE[this.place] ?? 1), q = record.posed ? 0 : Math.max(-.12, Math.min(.12, guest.spring.q || 0));
    holder.position.set(f[21], f[22], f[23]); if (this.house.perch(f[21], f[22], f[23], this.perchTo ??= new THREE.Vector3())) { holder.position.add(this.perchTo); if (guest.tool) guest.tool.scale.z = .001; } holder.rotation.y = f[24]; holder.scale.set(size * (1 + q * .5), size * (1 - q), size * (1 + q * .5));
    const pet = this.fx.pet, near = pet.visible && Math.hypot(pet.x - at.x, pet.z - at.z) < 2.6, glance = Math.sin(this.clock * .7) > -.45;
    if (near && glance) { (guest.gaze.at ??= new THREE.Vector3()).copy(pet.top); guest.gaze.until = this.clock + .2; if (this.gaze.until < this.clock + .2) { (this.gaze.at ??= new THREE.Vector3()).copy(at.top); this.gaze.until = this.clock + .2; } }
    record.face_(Math.sin(f[24] - this.facing)); record.stand(this.facing, f[24]); this.follow(record, clip, says ? this.clock : f[26], says || f[27] > 0, this.clipNames[f[28]] === 'Blink', dt, guest);
    Object.assign(at, { x: f[21], y: f[22], z: f[23], height: record.stature * size * stretched(), girth: record.girth * size });
    holder.updateMatrixWorld(true);
    if (record.crown) record.crown.getWorldPosition(at.top); else at.top.set(at.x, at.y + at.height, at.z);
    const s = record.dress.shared; s.uIndoor.value = this.place === 'home' && f[23] < 1.5 ? .94 : 0; s.uDark.value += ((this.lighting.phase === 'night' ? 1 : 0) - s.uDark.value) * Math.min(1, dt * 2);
  }

  tickEgg(dt, time) {
    const egg = this.egg;
    egg.stand(this.facing); egg.mixer.update(dt);
    egg.opening -= dt; egg.until -= dt; egg.warmth = Math.max(0, egg.warmth - dt * .5);
    // Late: la luz de dentro sube y baja, y más al darle calor.
    egg.material.emissiveIntensity = .05 + .05 * Math.sin(time / 620) + egg.warmth * .3;
    if (egg.hatching && egg.opening < .25) { egg.hatching = false; const p = egg.root.position; this.fx.sparkles(p.x, p.y + .4, p.z, 26, .5); }
    if (egg.until <= 0) this.dropEgg();
  }

  /** Cámara: sigue a la criatura sin perder la casa de vista, se acerca en los cuidados y vuelve sola si se ha movido. */
  frame(dt, f) {
    const k = rate => 1 - Math.exp(-dt * rate), egg = this.preview ? null : this.egg, big = ['Birth', 'Evolve'].includes(this.clipNames[f[7]]) && f[1] > 0;
    if (egg || big) this.careUntil = Math.max(this.careUntil, this.clock + 2.5);
    const caring = this.clock < this.careUntil && !this.preview && !this.decor;
    this.near += ((caring ? 1 : 0) - this.near) * k(1.6);
    if (this.local.room) return this.frameRoom(k);
    const out = this.place !== 'home' && !this.decor, aspect = this.size.width / this.size.height, narrow_ = Math.min(aspect, WIDE), whole = this.paper.most(aspect) * narrow_, room = out ? this.paper.room(this.place, aspect) : 0;
    const base = Math.min(this.zoom, whole), wanted = this.decor ? Math.min(this.decor.span, whole) : this.preview ? 3 : base + (Math.min(base, egg || big ? 5.2 : CLOSE) - base) * this.near;
    const work = this.close && !this.preview, narrow = Math.min(1, this.size.width / this.size.height / WIDE);
    if (out) { const most = room * narrow_, goal = this.preview ? 3 : work ? Math.min(most, (this.close.span ?? 2.3) * Math.max(1, narrow_ / .55)) : Math.max(1.6, most * this.outZoom * (1 - .2 * this.near)); this.span = this.settled ? Math.min(most, this.span + (goal - this.span) * k(work ? 4.5 : 3.2)) : Math.min(most, goal); }
    else if (!this.settled) this.span = this.decor ? wanted : Math.min(this.span < 5 ? this.zoom : this.span, this.far, whole); else this.span += ((work ? (this.close.span ?? CHORE) * (narrow < 1 ? 1 : .86) : wanted) - this.span) * k(work ? 4.5 : this.span > wanted + 4 ? 1.5 : 3.2);
    if (performance.now() - this.touched > 9000 || caring) { this.pan.multiplyScalar(1 - k(1.4)); }
    if (this.looking && (caring || performance.now() > this.looking.until)) this.looking = null;
    // Lejos se encuadra la parcela entera; cerca manda la criatura.
    const pull = this.preview ? 1 : Math.max(this.near, Math.min(1, Math.max(0, (this.far - this.span) / 4.5))), goal = this.goalFocus ??= new THREE.Vector3();
    if (this.preview) goal.copy(this.preview.target); else if (this.looking) { const at = this.looking.at || VIEWS[this.looking.zone], p = typeof at === 'string' ? this.fx.anchor[at] : null; p ? goal.set(p.x, .3, p.z + .5) : goal.set(...(Array.isArray(at) ? at : VIEWS.garden)); if (this.looking.zone === 'garden') goal.x = this.yard.middle; } else (egg ? goal.copy(egg.root.position) : this.fx.pet.visible && (!out || this.placeOf(this.fx.pet.z) === this.place) ? goal.set(f[16], f[17], f[18]) : this.place === 'garden' ? goal.set(this.yard.middle, .3, 4) : this.place === 'meadow' ? goal.set(0, .3, this.world.info.garden.gate + 4.5) : goal.copy(CENTER)).lerp((this.middle ??= new THREE.Vector3()).copy(CENTER), out ? 0 : 1 - pull * .9);
    // Con visita, la cámara mira a las dos; si están lejos, a quien ha venido.
    const guest = (out || this.company) && this.fx.guest.visible && !this.preview && !this.decor && !this.looking ? this.fx.guest : null;
    if (guest) { const pet = this.fx.pet, w = pet.visible && Math.hypot(pet.x - guest.x, pet.z - guest.z) < 4.2 ? .5 : 0; goal.set(guest.x + (pet.x - guest.x) * w, .3, guest.z + (pet.z - guest.z) * w + 1); }
    // En el prado manda el claro, no el seto de delante.
    if (this.place === 'meadow' && !this.looking && !work) goal.z -= 1.1;
    goal.y = Math.max(.3, goal.y); goal.add(this.pan);
    this.sink += (this.sinkGoal - this.sink) * k(5); const low = (.03 - this.sink / this.size.height) * this.span / narrow_;
    if (out) { if (work) goal.copy(this.close); const tall_ = this.span / narrow_, leash = at => this.paper.leash(this.place, at, tall_ * aspect, tall_, low, tall_ / 2 / HALF); leash(goal); if (!this.settled) this.focus.copy(goal); leash(this.focus.lerp(goal, k(work ? 4.5 : 2.6))); }
    else {
    const inner = this.fx.physics.room ??= {}, tall_ = this.span / narrow_; inner.wide = this.house.width; inner.back = this.house.back; inner.line = this.house.shell?.floor;
    if (work) goal.copy(this.close); if (this.decor) goal.copy(this.decor.at); this.paper.keep(goal, tall_ * aspect, tall_, low);
    // También por el camino: ni a medio acercarse se ve lo que hay más allá de la lámina.
    if (!this.settled) this.focus.copy(goal); this.paper.keep(this.focus.lerp(goal, k(this.decor ? this.decor.rate ?? 14 : work ? 4.5 : 2.6)), tall_ * aspect, tall_, low); }
    this.settled = true; if (out) this.sky.goOut(this.focus);
    const { width, height } = this.size, look = out ? { yaw: 0, pitch: PITCH } : this.paper.look, yaw = this.facing = look.yaw, distance = this.span / 2 / HALF / Math.min(width / height, WIDE), flat = Math.cos(look.pitch) * distance;
    this.camera.position.set(this.focus.x + Math.sin(yaw) * flat, this.focus.y + Math.sin(look.pitch) * distance, this.focus.z + Math.cos(yaw) * flat);
    if (!out) this.house.open(look); tilt(look.pitch); this.reach = distance;
    this.camera.fov = FOV; this.camera.lookAt(this.focus);
    this.camera.near = Math.max(.5, distance - 40); this.camera.far = distance + 60;
    this.aside = (this.aside || 0) + ((this.decor?.aside || 0) - (this.aside || 0)) * k(5);
    this.camera.setViewOffset(width, height, this.aside, height * .03 - this.sink, width, height);
    this.camera.updateMatrixWorld(true);
  }

  /** Un sitio ajeno se mira de frente y quieto, con la sala entera a la vista; el dedo la corre y la acerca. */
  frameRoom(k) {
    const { width, height } = this.size, aspect = width / height, most = this.local.tall(aspect), goal = this.goalFocus ??= new THREE.Vector3(), narrow = Math.min(aspect, WIDE);
    if (performance.now() - this.touched > 9000) this.pan.multiplyScalar(1 - k(1.4));
    const tall_ = this.tallNow = this.settled && this.tallNow ? this.tallNow + (most * this.outZoom - this.tallNow) * k(3.2) : most * this.outZoom; this.span = tall_ * narrow;
    this.local.aim(goal, this.pan, tall_, aspect, .03 * tall_ - this.sink / height * tall_); if (!this.settled) this.focus.copy(goal); this.focus.lerp(goal, k(5)); this.settled = true; this.facing = 0; tilt(PITCH);
    const distance = this.reach = tall_ / 2 / HALF; this.camera.position.set(this.focus.x, this.focus.y + Math.sin(PITCH) * distance, this.focus.z + Math.cos(PITCH) * distance); this.camera.fov = FOV; this.camera.lookAt(this.focus); this.camera.near = Math.max(.5, distance - 40); this.camera.far = distance + 60;
    this.sink += (this.sinkGoal - this.sink) * k(5); this.aside = 0; this.camera.setViewOffset(width, height, 0, height * .03 - this.sink, width, height); this.camera.updateMatrixWorld(true);
    const inner = this.fx.physics.room ??= {}; inner.wide = this.house.width; inner.back = this.house.back; inner.line = null;
  }

  measure(time) {
    const gap = time - (this.drawn ?? time); this.drawn = time; this.meter?.frame(time);
    // Al volver de otra app o tras una carga se empieza a contar de nuevo.
    if (gap > 700) { this.frames = 0; this.thirty = 0; this.fpsFrom = time; return; }
    this.frames += 1; if (gap > 31 && gap < 36) this.thirty = (this.thirty || 0) + 1;
    if (time - this.fpsFrom < 1000) return;
    const paced = this.thirty > this.frames * .8, fps = this.stats.fps = Math.round(this.frames * 1000 / (time - this.fpsFrom));
    this.stats.calls = this.renderer.info.render.calls + (this.play?.ground ?? this.ground).calls; this.stats.ground = (this.play?.ground ?? this.ground).calls; this.stats.triangles = this.renderer.info.render.triangles;
    this.frames = 0; this.thirty = 0; this.fpsFrom = time; if (!this.locked && !document.hidden) this.govern(fps, paced);
  }
  /** Calidad según lo que aguanta el móvil: baja si va lento de verdad y vuelve a subir cuando sobra. */
  govern(fps, paced) {
    if (this.capped && fps > 45) this.capped = false;
    // En ahorro de batería Safari fija 30 por segundo: bajar la nitidez no lo arregla.
    const low = this.capped ? 25 : 40; this.slow = fps < low ? this.slow + 1 : 0; this.easy = fps >= 56 ? (this.easy || 0) + 1 : 0;
    if (this.slow >= 3) {
      this.slow = 0; if (this.quality < 2) { if (this.quality === (this.raised ?? -1)) this.patience = (this.patience || 30) * 2; return this.setQuality(this.quality + 1); }
      if (paced && !this.capped) { this.capped = true; this.setQuality(0); }
    } else if (this.quality > 0 && this.easy >= (this.patience || 30)) { this.easy = 0; this.raised = this.quality - 1; this.setQuality(this.quality - 1); }
  }

  /** Reproduce exactamente el clip y el instante que marca el director, y añade lo que no viene grabado: la mirada y la inercia. */
  follow(record, clip, time, loops, blink, dt, who = this) {
    const action = record.actions.get(clip);
    if (action && record.current !== action) {
      action.reset(); action.timeScale = 0; action.setEffectiveWeight(1); action.play();
      if (record.current) { record.current.fadeOut(.22); action.fadeIn(.22); }
      record.current = action;
    }
    if (record.current) { const length = record.current.getClip().duration; record.current.time = loops ? time % Math.max(length, 1e-3) : Math.min(time, Math.max(0, length - 1e-3)); }
    record.mixer.update(dt);
    record.dress.face(clip, dt, blink, who.gaze.fond > this.clock && clip !== 'Sleep' ? ['happy', 'smile'] : who.mood);
    if (dt <= 0) return;
    const p = who.petHolder.position, turn = who.petHolder.rotation.y, s = who.spring, gaze = who.gaze;
    // Una mirada a un punto que aún no existe no puede dejar rota la cabeza para siempre.
    if (gaze.at && !Number.isFinite(gaze.at.x + gaze.at.y + gaze.at.z)) gaze.at = null; if (!Number.isFinite(gaze.yaw + gaze.pitch)) gaze.yaw = gaze.pitch = 0;
    // Mirada: hacia el dedo; si no hay, hacia quien la mira.
    const free = { Idle: 1, Sit: .9, LookAround: .5, Walk: .5, Curious: .5, Talk: .9, Wave: .8, Happy: .7, Dance: .6, Pet: .6, Sad: .4, Eat: 0 }[clip] ?? 0, near = gaze.until > this.clock && gaze.at, eye = near ? gaze.at : this.camera.position;
    let yaw = Math.atan2(eye.x - p.x, eye.z - p.z) - turn; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const drift = near ? 0 : .22 * Math.sin(this.clock * .43) * Math.sin(this.clock * .17 + 1), reach = Math.hypot(eye.x - p.x, eye.z - p.z), rise = near ? Math.atan2(eye.y - p.y - record.height * .8, reach) : .6;
    const k = Math.min(1, dt * (near ? 9 : 3.5)), away = Math.abs(yaw) > 2 ? 0 : 1;
    if (!(who === this && this.groom?.posed)) { gaze.yaw += (Math.max(-.72, Math.min(.72, (yaw + drift) * away)) * free - gaze.yaw) * k; gaze.pitch += (-Math.max(-.35, Math.min(.6, rise)) * free * away - gaze.pitch) * k; }
    // Mientras se la asea, de frente y quieta.
    if (who === this && this.groom?.posed) { gaze.yaw *= Math.exp(-dt * 6); gaze.pitch *= Math.exp(-dt * 6); }
    // Muelle de orejas y cola: se retrasan al arrancar, frenar, saltar y girar.
    const lift = (p.y - s.lastY) / dt; let spin = turn - s.lastYaw; spin = Math.atan2(Math.sin(spin), Math.cos(spin)) / dt;
    const speed = s.at ? Math.hypot(p.x - s.at.x, p.z - s.at.z) / dt : 0; (s.at ??= new THREE.Vector3()).copy(p); s.lastY = p.y; s.lastYaw = turn;
    const jerk = Math.max(-40, Math.min(40, (lift - s.lastV) / dt)), rush = speed - (s.speed || 0); s.lastV = lift; s.speed = speed;
    s.q = s.q || 0; s.vq = (s.vq || 0) + (-s.q * 210 - (s.vq || 0) * 13 + Math.max(-30, Math.min(30, (lift - (s.liftWas || 0)) / dt)) * .28 - rush * 3) * dt; s.q += s.vq * dt; s.liftWas = lift;
    s.vx += (-s.x * 150 - s.vx * 9 - jerk * .35 - rush * 60) * dt; s.vz += (-s.z * 130 - s.vz * 8 + Math.max(-8, Math.min(8, spin)) * 3.2) * dt; s.x += s.vx * dt; s.z += s.vz * dt;
    const bend = Math.max(-.6, Math.min(.6, s.x)), side = Math.max(-.6, Math.min(.6, s.z)), way = Math.sin(turn - this.facing + gaze.yaw);
    record.sway(bend, side, way * record.facing * -1.2, -gaze.pitch * 1.4);
  }

  // ---------- Dedos ----------
  ray(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    return this.raycaster.ray;
  }
  /** Qué hay bajo el dedo: la criatura, el huevo, algo que limpiar (`mess:`), el váter sin vaciar o un juguete (`toy:`). Gana lo que está delante. */
  pick(clientX, clientY) {
    const ray = this.ray(clientX, clientY), pet = this.fx.pet, at = new THREE.Vector3();
    if (this.egg) return ray.intersectsSphere(new THREE.Sphere(this.egg.root.position.clone().setY(this.egg.root.position.y + .4), .75)) ? 'egg' : null;
    const home = this.place === 'home', found = [this.fx.messes.hit(ray), home && this.fx.physics.hit(ray), !home && this.yard.hit(ray)].filter(Boolean);
    // Con algo que recoger debajo, la criatura solo gana si el dedo cae en el cuerpo o la cabeza: por los pies se limpia.
    if (this.petHolder.visible && ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(pet.x, pet.y + pet.height * (found[0] ? .64 : .5), pet.z), found[0] ? pet.height * .36 : Math.max(.4, pet.height * .6)), at)) found.push({ far: at.distanceTo(ray.origin), target: 'pet' });
    const guest = this.fx.guest; if (guest.visible && ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(guest.x, guest.y + guest.height * .5, guest.z), Math.max(.4, guest.height * .55)), at)) found.push({ far: at.distanceTo(ray.origin), target: 'guest' });
    return found.sort((a, b) => a.far - b.far)[0]?.target ?? null;
  }
  /** De lo que está a la venta (`ids`), lo que se toca. Quien tenga delante a alguien cede el toque; a lo pequeño se le perdonan unos puntos. */
  ware(clientX, clientY, ids) {
    if (this.place !== 'home') return null; const rect = this.canvas.getBoundingClientRect(), x = clientX - rect.left, y = clientY - rect.top;
    const look = (dx, dy) => this.house.hit(this.ray(clientX + dx, clientY + dy), (info, item) => ids.has(String(item.id)));
    const front = [this.fx.guest, this.fx.pet].filter(one => { const top = this.bubbleAnchor(one); if (!top) return false; const foot = new THREE.Vector3(one.x, one.y, one.z).project(this.camera), tall = (-foot.y * .5 + .5) * this.size.height - top.y; return Math.abs(x - top.x) < tall * .24 && y > top.y && y < top.y + tall; }).map(one => this.house.depth(one.x, one.z));
    // Los juguetes ruedan: están donde los haya dejado la pelota, no en el plano.
    const toy = this.fx.physics.hit(this.ray(clientX, clientY))?.target.replace('toy:', 'toy_'), rolling = toy && this.house.plan.items.find(item => item.kind === toy && ids.has(String(item.id))); if (rolling) return rolling.id;
    const here = look(0, 0); if (here) return front.some(depth => depth > here.near) ? null : here.id; if (front.length) return null;
    for (const far of [10, 20]) for (let i = 0; i < 8; i++) { const near = look(Math.cos(i * Math.PI / 4) * far, Math.sin(i * Math.PI / 4) * far); if (near) return near.id; }
    return null;
  }
  /** Se toca el paisaje: si es un árbol o agua de la lámina, responde. Devuelve qué era. */
  stir(clientX, clientY) {
    if (this.place === 'garden' || this.local.room || this.decor) return null; const ray = this.ray(clientX, clientY).clone(), what = this.paper.touch(ray); if (!what) return null;
    if (what === 'tree' && !this.fx.still) this.fx.shed(this.paper.felt, this.house.right); return what;
  }
  /** Dónde está un mueble, para dibujar algo encima. */
  overItem(id) { return this.place === 'home' ? this.house.above(id) : null; }
  /** La cámara va a un punto del suelo, para ver lo que se limpia. */
  lookAt(x, z, seconds = 3) { this.pan.set(0, 0, 0); this.looking = { at: [x, .3, z], until: performance.now() + seconds * 1000 }; }
  /** La criatura sigue con los ojos algo que se mueve. */
  watch(point) { (this.gaze.at ??= new THREE.Vector3()).copy(point); this.gaze.until = this.clock + .7; }
  /** La cámara baja a un bancal para trabajarlo con el dedo; sin punto, vuelve. */
  focusBed(at, span = 2.3) { this.close = at ? new THREE.Vector3(at.x, .3, at.z + .2) : null; if (at) this.close.span = span; this.pan.set(0, 0, 0); this.looking = null; }
  /** Mirar un rato una zona de la casa. */
  look(zone) { this.pan.set(0, 0, 0); this.careUntil = 0; this.looking = { zone, until: performance.now() + 14000 }; }
  /** Sigue el dedo con la mirada; al acariciarla, entorna los ojos y salen corazones. */
  attend(clientX, clientY, stroking) {
    const pet = this.fx.pet, ray = this.ray(clientX, clientY), at = this.gaze.at ??= new THREE.Vector3();
    ray.at(Math.max(1, this.camera.position.distanceTo(this.petHolder.position) - 1.1), at);
    this.gaze.until = this.clock + 1.6;
    if (stroking && pet.visible) { this.gaze.fond = this.clock + 1.1; if (Math.random() < .5) this.fx.hearts(pet.top.x, pet.top.y, pet.top.z, 1, .22); }
  }
  /** Se está mirando otro sitio: la criatura existe, pero no aquí. */
  get apart() { const f = this.lastFrame; return !!f && !this.egg && !!this.shown && f[1] > 0 && !this.here(f[4]); }
  /** Punto de la pantalla sobre la cabeza de la criatura, para colocar el bocadillo. */
  bubbleAnchor(who = this.fx.pet) {
    if (this.egg) { const e = this.egg.root.position, q = new THREE.Vector3(e.x, e.y + .85, e.z).project(this.camera); return { x: (q.x + 1) / 2 * this.size.width, y: (1 - q.y) / 2 * this.size.height }; }
    if (who === this.fx.guest ? !who.visible : !this.petHolder.visible || !this.shown) return null;
    const pet = who, top = new THREE.Vector3(pet.x, pet.y + pet.height + .16, pet.z).project(this.camera), rect = this.canvas.getBoundingClientRect();
    return { x: (top.x * .5 + .5) * rect.width, y: (-top.y * .5 + .5) * rect.height };
  }
  /** Lo que ocupa el vecino en pantalla, para que ningún letrero ni paquete lo tape. Solo cambia cuando se para. */
  petBox() { const { pet } = this.fx; if (!pet.visible || !this.petHolder.visible) return null; const top = this.bubbleAnchor(), foot = new THREE.Vector3(pet.x, pet.y ?? 0, pet.z).project(this.camera), tall = (-foot.y * .5 + .5) * this.size.height - top.y; return tall > 0 ? { x: top.x - tall * .4, y: top.y, w: tall * .8, tall } : null; }
  guestBox() {
    const at = this.fx.guest; if (!at.visible) { this.faceBox = null; return null; }
    const old = this.faceBox, still = this.facePaused ??= { x: 0, z: 0, since: 0 }; if (Math.hypot(at.x - still.x, at.z - still.z) > .02) Object.assign(still, { x: at.x, z: at.z, since: this.clock }); if (old && this.clock - still.since < .5) return old;
    const top = this.bubbleAnchor(at), foot = new THREE.Vector3(at.x, at.y, at.z).project(this.camera), tall = (-foot.y * .5 + .5) * this.size.height - top.y;
    return this.faceBox = { x: top.x - tall * .24, y: top.y, w: tall * .48, tall: tall * .98 };
  }
  /** Dónde cae en pantalla el aire sobre un bancal. */
  overBed(i) {
    const bed = this.yard.beds[i]; if (!bed || !this.shown || this.place !== 'garden') return null;
    const top = new THREE.Vector3(bed.at.x, this.yard.life?.plots[i]?.crop ? .62 : .25, bed.at.z).project(this.camera);
    return { x: (top.x * .5 + .5) * this.size.width, y: (-top.y * .5 + .5) * this.size.height };
  }
  /** Retrata bancales tal como están y deja la pantalla como estaba. */
  photograph(list) {
    if (!this.yard.beds.length || !this.world) return;
    const eye = this.portrait ??= new THREE.PerspectiveCamera(FOV, 1.2, .5, 140), { width, height } = this.size, was = this.petHolder.visible, place = this.place, ratio = this.renderer.getPixelRatio(), wide = Math.min(width, 300), tall_ = wide / 1.2, other = this.guest.petHolder.visible; this.petHolder.visible = this.guest.petHolder.visible = false;
    this.paper.enter('garden'); this.house.root.visible = this.shadow.visible = false; this.yard.group.visible = true; this.yard.show('garden'); this.ground.show('garden'); this.renderer.setScissorTest(true);
    for (const [i, canvas] of list) {
      const bed = this.yard.beds[i]; if (!bed || !canvas) continue; const far = (bed.wide * 1.22 / 1.2) / 2 / HALF;
      eye.position.set(bed.at.x, .14 + Math.sin(PITCH) * far, bed.at.z + Math.cos(PITCH) * far); eye.near = far * .5; eye.far = far + 40; eye.updateProjectionMatrix(); eye.lookAt(bed.at.x, .14, bed.at.z); eye.updateMatrixWorld();
      this.renderer.setViewport(0, 0, wide, tall_); this.renderer.setScissor(0, 0, wide, tall_); this.renderer.render(this.scene, eye);
      canvas.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - tall_ * ratio, wide * ratio, tall_ * ratio, 0, 0, canvas.width, canvas.height);
    }
    this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, width, height); this.petHolder.visible = was; this.guest.petHolder.visible = other; this.paper.enter(place); const home = place === 'home'; this.house.root.visible = this.shadow.visible = home; this.yard.group.visible = !home; this.yard.show(place); this.ground.show(place); this.renderer.render(this.scene, this.camera);
  }
  /** Pinta piezas de la casa (muebles, `floor_…` y `paper_…`) para el catálogo: [nombre, lienzo]. */
  snap(list) { for (const [name, canvas] of list) portray(name, canvas).catch(error => console.error(error)); return true; }
  /** Un dedo arrastra la vista por la parcela. */
  drag(dx, dy) {
    const sin = Math.sin(this.place === 'home' && !this.local.room ? this.paper.look.pitch : PITCH);
    if (this.decor) { const unit = this.span * Math.max(1, this.size.width / this.size.height / WIDE) / this.size.width, at = this.decor.at, yaw = this.facing, c = Math.cos(yaw), s = Math.sin(yaw), deep = dy / sin; at.x -= (dx * c + deep * s) * unit; at.z -= (-dx * s + deep * c) * unit; this.leash(); return; }
    const unit = this.span * Math.max(1, this.size.width / this.size.height / WIDE) / this.size.width, yaw = this.facing, c = Math.cos(yaw), s = Math.sin(yaw), deep = dy / sin;
    this.pan.x -= (dx * c + deep * s) * unit; this.pan.z -= (-dx * s + deep * c) * unit;
    this.pan.clampLength(0, 5.1 / sin);
    this.touched = performance.now();
  }
  /** Al decorar no se pierde la casa de vista. */
  leash() { const { at, span } = this.decor, aspect = this.size.width / this.size.height, tall = span / Math.min(aspect, WIDE); this.paper.keep(at, tall * aspect, tall, (.03 - this.sink / this.size.height) * tall); }
  setZoom(factor) {
    if (this.decor) { this.decor.span = Math.max(3, Math.min(this.zoom, this.decor.span * factor)); return; }
    if (this.place !== 'home' || this.local.room) { this.outZoom = Math.max(.42, Math.min(1, this.outZoom * factor)); this.touched = performance.now(); return; }
    this.zoom = Math.max(NEAR, Math.min(this.far, this.zoom * factor)); this.touched = performance.now(); }

  // ---------- Galería de depuración ----------
  async showPreview(form, clip) {
    if (!this.preview || this.preview.form !== form) {
      const started = performance.now(), record = await raiseCreature(await fetchModel(this.art.creature(form)), form);
      this.hidePreview();
      record.loadMs = performance.now() - started;
      const spot = this.fx.anchor.photo || new THREE.Vector3(1.3, 0, 1.7);
      record.root.position.copy(spot); record.root.rotation.y = 0;
      record.target = spot.clone().setY(.5);
      this.scene.add(record.root);
      this.preview = record;
    }
    this.preview.clip = clip;
    for (const action of this.preview.actions.values()) action.stop();
    const action = this.preview.actions.get(clip);
    if (action) { action.reset(); action.timeScale = 1; action.setEffectiveWeight(1); action.play(); }
    let triangles = 0;
    this.preview.root.traverse(node => { if (node.isMesh) triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3 * (node.geometry.instanceCount || 1); });
    return { clips: this.preview.clips.map(item => item.name), triangles: Number.isFinite(triangles) ? Math.round(triangles) : 0, loadMs: this.preview.loadMs };
  }
  hidePreview() { if (!this.preview) return; this.scene.remove(this.preview.root); this.preview.dress.dispose(); dispose(this.preview.root); this.preview = null; }
}

/** Retratos de criaturas con los modelos reales, sobre fondo transparente. Un único contexto WebGL que se libera al acabar. */
let posing = Promise.resolve();
/** De uno en uno: cada tanda abre un lienzo 3D y Safari solo permite unos pocos a la vez. */
export function portraits(...args) { const turn = posing.then(() => pose(...args)); posing = turn.catch(() => {}); return turn; }
async function pose(art, forms, size = 420, eyes = ['sparkle', 'open'], ready = null) {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, .1, 40), key = new THREE.DirectionalLight(0xffedd0, 2.5);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const out = {};
  try {
    for (const form of forms) {
      const pet = await raiseCreature(await fetchModel(art.creature(form)), form);
      const idle = pet.actions.get('Idle'); idle.play(); idle.time = .5; pet.mixer.update(0); pet.dress.face('Idle', .01, false, eyes);
      pet.root.rotation.y = .3;
      scene.add(pet.root); pet.root.updateMatrixWorld(true);
      const height = pet.height, distance = height * .60 / Math.tan(THREE.MathUtils.degToRad(10));
      camera.position.set(0, height * .5 + distance * .13, distance); camera.lookAt(0, height * .5, 0);
      // De los vecinos, la cara: de cuerpo entero no se les reconoce en un círculo pequeño.
      if (pet.bust) { const [x, y, half] = pet.bust; pet.root.rotation.y = 0; camera.position.set(x, y, half / Math.tan(THREE.MathUtils.degToRad(10))); camera.lookAt(x, y, 0); }
      // Siempre con luz de día, sea la hora que sea: el retrato se guarda.
      const keep = [paint.uLight.value.clone(), paint.uShade.value.clone(), paint.uLampOn.value], day = LIGHTS.day; paint.uLight.value.set(day.light); paint.uShade.value.set(day.shade); paint.uLampOn.value = 0;
      plainly(() => renderer.render(scene, camera));
      paint.uLight.value.copy(keep[0]); paint.uShade.value.copy(keep[1]); paint.uLampOn.value = keep[2];
      out[form] = canvas.toDataURL('image/png'); ready?.(form, out[form]);
      scene.remove(pet.root); pet.dress.dispose(); dispose(pet.root);
    }
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
  return out;
}
