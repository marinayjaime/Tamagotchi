// Escena 3D. Una sola parcela por hogar, vista en corte como una casa de muñecas: dormitorio, cocina, baño y jardín a la vez.
// Sigue, fotograma a fotograma, lo que decide el director de escena en Swift: posición, giro, clip y tiempo.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { fetchModel } from './models.js';
import { dressCreature, trimMaterial } from './creature.js';
import { dressWorld, worldUniforms } from './world.js';
import { Effects } from './fx.js';
import { Yard } from './yard.js';
import { House } from './house.js';
import { Sky } from './sky.js';
import { Drawing } from './drawing.js';
import { paint, washed, FOV, HALF } from './paint.js';
import { edgeTone, tall } from './screen.js';

/** Vista de esquina: la casa se ve girada 45 grados, como una maqueta isométrica. */
const YAW = Math.PI / 4, PITCH = .60;
const NEAR = 2.8, FAR = 9.4, HOME_SPAN = 10.4, CLOSE = 6.4, WIDE = .8, CHORE = 2.02;
// La criatura es la protagonista: se dibuja algo más grande que los muebles, y más aún de pequeña.
// Tamaño en el mundo: lo manda lo que ocupa a lo ancho, que crece con la edad y siempre cabe por los pasos de la casa.
const PRESENCE = (height, girth) => Math.min(1.45, (.4 + .08 * Math.max(0, Math.min(1, (height - .7) / .65))) / girth);
const CENTER = new THREE.Vector3(0, .3, .1);
/** Dónde mira la cámara al pedir una zona. */
const VIEWS = { home: 'bed', kitchen: 'food', care: 'bath', garden: [0, .3, 4.6] };
// Luz por momento del día. `sun`: de dónde viene; por la mañana entra por la izquierda, por la tarde por la derecha y de noche es la luna. `haze` tiñe el cielo del bioma; `lamp` y `glow` encienden farolillos y objetos con luz propia.
export const LIGHTS = {
  dawn: { sun: [-11, 9.5, 8], light: '#fff0dc', shade: '#d9bcc2', haze: ['#ffd4b0', .42], lamp: .25, glow: .5, pane: '#ffe3c8', low: '#ffc49a' },
  day: { sun: [-6.5, 15, 7.5], light: '#fffaf0', shade: '#b7a79c', haze: ['#ffffff', 0], lamp: .04, glow: .3, pane: '#bfe6f7', low: '#fff3d6' },
  dusk: { sun: [11, 9.5, 8], light: '#ffd2ac', shade: '#b98fa6', haze: ['#e08a78', .7], lamp: .75, glow: 1.0, pane: '#9a86c2', low: '#ffad78' },
  night: { sun: [6, 14, 8], light: '#a3a6dc', shade: '#7377b8', haze: ['#2a3266', .96], lamp: 1.5, glow: 1.5, pane: '#27306a', low: '#5a5fa0' },
};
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

/** Prepara un modelo de criatura: pelo, cara, animaciones y las piezas que se mueven por inercia. */
async function raiseCreature(loader, buffer, form) {
  const gltf = await loader.parseAsync(buffer, ''), dress = dressCreature(gltf);
  if (!dress) throw new Error('modelo sin pelo: ' + form);
  const mixer = new THREE.AnimationMixer(gltf.scene), actions = new Map(), bones = {};
  for (const clip of gltf.animations) { const action = mixer.clipAction(clip); action.timeScale = 0; actions.set(clip.name, action); }
  for (const name of ['head', 'earL', 'earR', 'tail', 'tail2']) { const bone = gltf.scene.getObjectByName(name); if (bone) bones[name] = { bone, rest: bone.quaternion.clone() }; }
  gltf.scene.updateMatrixWorld(true);
  // Alto real: del suelo a la punta de lo que lleve en la cabeza.
  const body = gltf.scene.getObjectByName('fur'), trim = gltf.scene.getObjectByName('trim'), height = Math.max(...[body, trim].map(mesh => { mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox.max.y; })) * gltf.scene.children[0].scale.y;
  // Lo que ocupa a lo ancho a la altura de la barriga: con esto no atraviesa muebles.
  const p = body.geometry.attributes.position, wide = []; for (let i = 0; i < p.count; i++) if (p.getY(i) < body.geometry.boundingBox.max.y * .45) wide.push(Math.abs(p.getX(i)));
  const girth = wide.sort((a, b) => a - b)[Math.floor(wide.length * .97)] * gltf.scene.children[0].scale.x;
  return { form, root: gltf.scene, dress, mixer, actions, bones, clips: gltf.animations, height, crown: gltf.scene.getObjectByName('socket_head'), hand: gltf.scene.getObjectByName('socket_hand_R'), girth, radius: girth * PRESENCE(height, girth), current: null, tintRevision: -1 };
}

export class Stage {
  constructor(canvas, engine, art, clipNames) {
    Object.assign(this, { canvas, engine, art, clipNames });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping; this.drawing = new Drawing(this.renderer);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dfe6cf');
    this.camera = new THREE.PerspectiveCamera(FOV, 1, .5, 140);
    this.uniforms = worldUniforms();
    this.key = new THREE.DirectionalLight(0xffedd0, 2.7);
    this.key.position.set(-6.5, 15, 7.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 10, bottom: -10, near: 1, far: 40 });
    Object.assign(this.key.shadow, { bias: -.0006, normalBias: .05, radius: 4 });
    this.worldHolder = new THREE.Group();
    this.petHolder = new THREE.Group();
    this.petHolder.visible = false;
    // La visita, o quien recibe en su casa: otra criatura con su mirada y su inercia.
    this.guest = { petHolder: new THREE.Group(), gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 }, mood: ['sparkle', 'open'], record: null, loading: null, grown: 0 };
    this.guest.petHolder.visible = false;
    this.scene.add(this.key, this.key.target, this.worldHolder, this.petHolder, this.guest.petHolder);
    this.fx = new Effects(this.scene, this.uniforms);
    this.fx.onCue = name => this.onCue?.(name);
    this.yard = new Yard(this.scene, this.uniforms, this.fx);
    this.sky = new Sky(this.scene, this.uniforms, this.fx);
    this.house = new House(this.uniforms); this.scene.add(this.house.root);
    this.loader = new GLTFLoader();
    this.creatures = new Map();
    this.loading = new Map();
    Object.assign(this, { shown: null, world: null, worldKey: null, looking: null, preview: null, egg: null, mood: null, moteKinds: null, tint: [1, 1, 1], accent: '#ffcf6b' });
    // Encuadre: a qué distancia se mira, desde dónde y cuánto lo ha movido el dedo.
    Object.assign(this, { span: FAR, far: FAR, zoom: HOME_SPAN, orbit: 0, turn: 0, corner: 1, facing: YAW, tilt: PITCH, close: null, pan: new THREE.Vector3(), focus: new THREE.Vector3(-1.5, .35, -1), near: 0, sink: 0, sinkGoal: 0, touched: -1e9 });
    // Hacia dónde mira la cabeza y qué inercia llevan orejas y cola.
    Object.assign(this, { gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 } });
    Object.assign(this, { paused: false, covered: false, away: false, onSignals: null, onMissing: null, onCue: null, signalCount: 0, revision: -1, last: null, clock: 0, careUntil: 0 });
    this.lighting = { phase: 'day', lampOn: true };
    this.light = null;
    // Mientras hay cine manda su cámara; `trial` es el hogar que se enseña antes de que haya partida.
    this.cine = null; this.trial = null; this.play = null;
    this.stats = { fps: 0, calls: 0, triangles: 0, loadMs: 0 };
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
    this.quality = level; if (this.sky) this.sky.quality = level;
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
    const entry = this.art.lot(biome), pieces = this.art.home(biome);
    if (!entry || !pieces) throw new Error('no hay escenario para ' + biome);
    this.pan.set(0, 0, 0);
    if (this.worldKey === entry.id) {
      if (!again) return null;
      this.yard.forget(); const reply = this.engine.call('ground', this.walkable()); this.raiseHouse(true);
      this.span = document.body.classList.contains('still') ? this.zoom : this.far; return reply;
    }
    const started = performance.now(), [buffer, kit] = await Promise.all([fetchModel(entry), fetchModel(pieces)]), reply = this.engine.call('world', {}, buffer);
    if (!reply.ok) throw new Error('escenario no válido: ' + (reply.error?.args?.[0] || reply.error?.code));
    const world = dressWorld(await this.loader.parseAsync(buffer, ''), this.uniforms);
    if (this.world) { this.worldHolder.remove(this.world.root); dispose(this.world.root); }
    this.world = world;
    this.worldHolder.add(world.root);
    world.root.updateMatrixWorld(true);
    this.fx.setWorld(world.root, world.info, world.solid);
    this.yard.setWorld(world.root); this.loadKit();
    this.house.setKit(await this.loader.parseAsync(kit, ''), biome);
    this.worldKey = entry.id;
    const ready = this.engine.call('ground', this.walkable());
    this.raiseHouse(true);
    this.stats.loadMs = performance.now() - started;
    // Se entra viendo la parcela entera y la cámara baja hacia la criatura.
    this.span = document.body.classList.contains('still') ? this.zoom : this.far;
    this.applyLighting(true);
    this.applyMotes();
    this.renderer.shadowMap.needsUpdate = true;
    return ready.ok ? ready : reply;
  }

  /** Levanta la casa sobre el plano que tenga el motor. Si no ha cambiado, no hace nada. */
  raiseHouse(force = false, wanted = null) {
    if (!this.world || !this.house.theme || (this.house.editing && !force) || (wanted && !force && planKey(wanted) === this.houseKey)) return false;
    const { plan, anchors, ground } = (this.trial ? this.engine.call('premiere', { biome: this.trial }) : this.engine.call('house')).extra || {}; if (!plan) return false;
    this.houseKey = planKey(plan); this.house.build(plan, anchors); this.houseGround = ground;
    this.fx.setHouse(this.house, anchors, ground);
    this.fitHouse(); this.syncThings(); this.placeEgg();
    this.renderer.shadowMap.needsUpdate = true;
    return true;
  }
  /** Enseña un hogar con la casa con la que se empezaría en él, sin que haya partida. Con partida no hace nada: el hogar ya es el suyo. */
  async premiere(biome) { if (this.trial === biome || !this.engine.call('premiere', { biome }).ok) return; this.trial = biome; try { if (await this.setHome(biome) === null) this.raiseHouse(true); } catch (error) { this.trial = null; throw error; } }
  /** Un modelo de criatura suelto, fuera de la familia. */
  async raise(form) { return raiseCreature(this.loader, await fetchModel(this.art.creature(form)), form); }
  discard(root) { dispose(root); }
  presence(record) { return PRESENCE(record.height, record.girth); }
  /** Modo decorar: los muebles sueltos, vista desde más arriba y nadie dentro. Sin plano, vuelve a la casa de siempre. */
  decorate(plan) {
    if (plan) {
      const { width, back } = this.house;
      this.decor ??= { at: new THREE.Vector3(0, .3, (back + 1.2) / 2 + .2), span: Math.max(width * 2 + 1.1, 7) }; this.looking = null; this.orbit = 0;
      this.house.build(plan, null, true); this.fx.physics.setWorld(this.houseGround, this.fx.yardMovers); this.fx.movers = this.fx.yardMovers;
    } else if (this.decor) { this.decor = null; this.sinkGoal = 0; this.house.editing = false; this.raiseHouse(true); }
    this.fx.messes.hide(!!plan); this.renderer.shadowMap.needsUpdate = true;
  }
  /** Las lámparas donde estén ahora. */
  relight() { this.house.light(); const lamps = [...this.world.info.lamps.filter(l => l[3] > 0), ...this.house.lamps].slice(0, 16); paint.uLamps.value.forEach((lamp, i) => lamp.set(...(lamps[i] || [0, -50, 0, 0]))); }

  /** Lo que depende de lo grande que sea la casa: relleno del jardín, luces, sombra y encuadre. */
  fitHouse() {
    const { width, back } = this.house, lamps = [...this.world.info.lamps.filter(l => l[3] > 0), ...this.house.lamps].slice(0, 16);
    paint.uLamps.value.forEach((lamp, i) => lamp.set(...(lamps[i] || [0, -50, 0, 0])));
    const inside = (x, z, r) => Math.abs(x) < width + r + .75 && z > back - r - .5 && z < 1.2 + r;
    this.world.root.traverse(node => {
      if (node.name.startsWith('fill_')) node.visible = !inside(node.position.x, node.position.z, node.userData.r || .3);
      if (node.isInstancedMesh) { const all = node.userData.all ??= node.instanceMatrix.array.slice(), m = node.instanceMatrix.array; let n = 0; for (let i = 0; i < all.length; i += 16) if (!inside(all[i + 12], all[i + 14], 0)) { m.set(all.subarray(i, i + 16), n * 16); if (node.instanceColor) { const c = node.userData.tones ??= node.instanceColor.array.slice(); node.instanceColor.array.set(c.subarray(i / 16 * 3, i / 16 * 3 + 3), n * 3); } n++; } node.count = n; node.instanceMatrix.needsUpdate = true; if (node.instanceColor) node.instanceColor.needsUpdate = true; }
    });
    this.sky.setHouse(width, back);
    const grown = Math.max(0, -5.4 - back), cam = this.key.shadow.camera, reach = 9 + Math.max(grown * .8, width - 3.9);
    Object.assign(cam, { left: -reach, right: reach, top: 10 + grown, bottom: -10 }); cam.updateProjectionMatrix();
    this.far = Math.max(FAR, width * 2 + 1.8); CENTER.z = .1 - grown * .42;
  }

  /** Herramientas y cultivos. Si no llegan, la criatura sigue con sus gestos y se vuelve a intentar al cambiar de hogar. */
  loadKit() {
    const entry = !this.yard.kit && !this.kitting && this.art.prop('life'); if (!entry) return;
    const food = this.art.prop('food');
    this.kitting = fetchModel(entry).then(buffer => this.yard.load(this.loader, buffer)).then(() => food && fetchModel(food)).then(buffer => buffer && this.yard.loadDishes(this.loader, buffer)).catch(error => console.error(error)).finally(() => { this.kitting = null; });
  }

  /** Suelo libre en celdas de 10 cm. Viene calculado con el escenario. */
  walkable() { return this.world.info.ground; }

  /** Descarga un modelo de criatura, se lo enseña al director y lo deja listo para dibujar. */
  ensureCreature(form, immediate = false) {
    if (this.creatures.has(form)) return Promise.resolve(null);
    if (this.loading.has(form)) return this.loading.get(form);
    const task = (async () => {
      const entry = this.art.creature(form);
      if (!entry) throw new Error('no hay modelo para ' + form);
      const buffer = await fetchModel(entry), record = await raiseCreature(this.loader, buffer, form);
      this.creatures.set(form, record);
      const reply = this.engine.call('creature', { form, immediate, radius: record.radius }, buffer);
      if (!reply.ok) { this.creatures.delete(form); throw new Error('modelo no válido (' + form + '): ' + (reply.error?.args?.[0] || reply.error?.code)); }
      return reply;
    })().finally(() => this.loading.delete(form));
    this.loading.set(form, task);
    return task;
  }

  /** Trae a la visita. Su modelo va aparte: no se guarda con los de la familia. */
  async seatGuest(form) {
    const guest = this.guest; if (guest.loading === form || guest.record?.form === form) return;
    guest.loading = form;
    try {
      const buffer = await fetchModel(this.art.creature(form)), record = await raiseCreature(this.loader, buffer, form);
      if (guest.loading !== form) { record.dress.dispose(); dispose(record.root); return; }
      this.dropGuest(); guest.record = record; guest.grown = 0; guest.petHolder.add(record.root);
      const reply = this.engine.call('companion', { form, radius: record.radius }, buffer);
      if (!reply.ok) throw new Error('visita no válida (' + form + '): ' + reply.error?.code);
      this.applyStage(reply.stage);
    } catch (error) { console.error(error); } finally { if (guest.loading === form) guest.loading = null; }
  }
  dropGuest() { const { record, petHolder } = this.guest; this.guest.dish?.removeFromParent(); this.guest.dish = null; if (!record) return; petHolder.remove(record.root); record.dress.dispose(); dispose(record.root); this.guest.record = null; }
  /** Lo que le dan de merendar, en la mano. */
  servedGuest(on) {
    const guest = this.guest, dish = on && this.fx.dishes?.['food_' + guest.food], hand = guest.record?.hand; guest.dish?.removeFromParent(); guest.dish = null;
    if (!dish || !hand) return;
    const mesh = new THREE.Mesh(dish.geometry, this.yard.material); mesh.castShadow = true; mesh.add(new THREE.Mesh(dish.geometry, this.yard.ink)); mesh.frustumCulled = false;
    hand.updateWorldMatrix(true, false); const size = new THREE.Vector3().setFromMatrixScale(hand.matrixWorld).x; mesh.scale.setScalar(24 * .55 / size); hand.add(mesh); guest.dish = mesh; guest.dishUntil = this.clock + 2.6;
  }

  /** Ajusta lo que se ve al estado que publica el director (forma mostrada, tinte, tamaño). */
  applyStage(stage) {
    if (!stage) return;
    this.stageInfo = stage; this.yard.setJob(stage.job);
    this.syncThings();
    if (stage.missing) this.onMissing?.(stage.missing);
    // El motor recuerda el último modelo; aquí se suelta cuando nadie acompaña, así que puede tocar cargarlo otra vez.
    this.guest.want = stage.guest ?? null; if (stage.guest && this.guest.record?.form !== stage.guest) this.seatGuest(stage.guest);
    const record = stage.form ? this.creatures.get(stage.form) : null;
    if (stage.form && !record && stage.missing !== stage.form) this.onMissing?.(stage.form);
    this.petExpected = !!record;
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

  /** Lo que hay por el suelo y el váter, como los tenga el motor. */
  syncThings() { const info = this.stageInfo; if (info && this.world) this.fx.messes.sync(info.messes || [], info.toiletFull, this.fx.anchor.toilet); }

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
    if (!this.art.prop('egg')) return;
    try {
      const egg = await this.buildEgg();
      if (!this.eggOn) return dispose(egg.root);
      this.egg = egg; this.scene.add(egg.root); this.placeEgg();
    } catch (error) { console.error(error); }
  }
  async buildEgg() {
    const gltf = await this.loader.parseAsync(await fetchModel(this.art.prop('egg')), '');
    const shared = { uShift: { value: 0 }, uTime: this.uniforms.uTime, uDark: { value: 0 } }, material = trimMaterial(shared);
    material.emissive.set('#ffb066'); material.emissiveIntensity = 0;
    gltf.scene.traverse(node => { if (node.isMesh) { node.material = material; node.castShadow = node.receiveShadow = true; node.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(gltf.scene), actions = {};
    for (const clip of gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip);
      if (clip.name !== 'Idle') { actions[clip.name].setLoop(THREE.LoopOnce); actions[clip.name].clampWhenFinished = clip.name === 'Hatch'; }
    }
    mixer.addEventListener('finished', ({ action }) => { if (action !== actions.Hatch) actions.Idle?.reset().fadeIn(.2).play(); });
    actions.Idle?.play();
    return { root: gltf.scene, mixer, actions, material, until: Infinity, opening: 0, warmth: 0 };
  }
  /** `Warm` al darle calor, `Wiggle` cuando falta poco y `Hatch` una sola vez, al nacer. */
  playEgg(name) {
    const egg = this.egg, action = egg?.actions[name];
    if (!action || egg.until < Infinity || action.isRunning()) return;
    for (const other of Object.values(egg.actions)) if (other !== action) other.fadeOut(.15);
    action.reset().setEffectiveWeight(1).fadeIn(.15).play();
    const p = egg.root.position;
    if (name === 'Warm') { egg.warmth = 1; this.fx.hearts(p.x, p.y + .5, p.z, 5, .2); this.fx.sparkles(p.x, p.y + .3, p.z, 10, .35); }
    if (name === 'Wiggle') { this.fx.sparkles(p.x, p.y + .3, p.z, 4, .3); this.onCue?.('knock'); }
    if (name === 'Hatch') this.onCue?.('crack');
  }
  dropEgg() { if (!this.egg) return; this.scene.remove(this.egg.root); dispose(this.egg.root); this.egg = null; }
  placeEgg() { const bed = this.fx.anchor.bed; if (this.egg && bed) { this.egg.root.position.copy(bed); this.egg.root.scale.setScalar(1.5); } }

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
  /** Tinte de luz del bioma (data/biomes.json). */
  setTint(tint, accent) { this.tint = tint || [1, 1, 1]; this.accent = accent || this.accent; this.applyLighting(); }

  /** Calcula la luz que toca; `glide` va hacia ella poco a poco, salvo la primera vez. */
  applyLighting(now = false) {
    const { phase, lampOn } = this.lighting, look = LIGHTS[phase] || LIGHTS.day, color = value => new THREE.Color(value), tint = c => { c.r *= this.tint[0]; c.g *= this.tint[1]; c.b *= this.tint[2]; return c; };
    this.goal = { light: tint(color(look.light)), shade: tint(color(look.shade)), back: washed(tint(color(this.world?.info.lawn || '#93c15a')), color(look.light)),
      sun: new THREE.Vector3(...look.sun), lamp: look.lamp * (lampOn ? 1 : .18), glow: look.glow * (lampOn ? 1 : .45), pane: color(look.pane), low: color(look.low) };
    this.sky.shine(this.goal, phase); edgeTone('#' + this.goal.back.getHexString());
    if (now) this.glide(1);
  }
  glide(k) {
    const g = this.goal, u = this.uniforms, near = (object, key, value) => { object[key] += (value - object[key]) * k; };
    paint.uLight.value.lerp(g.light, k); paint.uShade.value.lerp(g.shade, k);
    this.scene.background.lerp((this.far_ ??= new THREE.Color()).copy(g.back).lerp(washed((this.white ??= new THREE.Color()).set('#eef3f8'), g.light), u.uSnow.value * .96), k); u.uSky.value.copy(this.scene.background).convertLinearToSRGB();
    if (this.key.position.distanceToSquared(g.sun) > .0004) this.key.position.lerp(g.sun, k);
    near(paint.uLampOn, 'value', g.lamp); near(u.uLamp, 'value', g.lamp); near(u.uGlow, 'value', g.glow); u.uPane.value.lerp(g.pane, k); u.uPaneLow.value.lerp(g.low, k);
  }

  // ---------- Fotograma ----------
  tick(time) {
    const dt = this.paused ? 0 : Math.min(.05, Math.max(0, (time - (this.last ?? time)) / 1000));
    this.last = time; this.clock += dt;
    const f = this.engine.frame(dt);
    if (!f) return;
    if (f[0] !== this.revision || f[14] > 0 !== this.missingFlag) { this.revision = f[0]; this.missingFlag = f[14] > 0; this.applyStage(this.engine.call('poll').stage); }
    if (f[12] !== this.signalCount) { this.signalCount = f[12]; const stage = this.engine.call('poll').stage, { signals } = stage; this.applyStage(stage); for (const name of signals) { this.fx.signal(name); if (name === 'friend:snack') this.servedGuest(true); if (name.startsWith('thanks')) this.careUntil = this.clock + 2.4; } if (signals.length) this.onSignals?.(signals); }
    // Un juego con sitio propio (estanque o cocina) dibuja su escena con esta misma criatura.
    if (this.play) return this.play.tick(dt, time);
    if (this.cine) return this.cine.tick(dt, time);
    if (this.covered) return;
    const pet = this.shown, clip = this.clipNames[f[7]], visible = f[1] > 0 && !!pet && !this.decor && !this.preview && !this.away && !(this.egg?.opening > 0);
    if (this.egg) this.tickEgg(dt, time);
    // Trabajando un bancal, si la criatura queda entre la cámara y la tierra se aparta de la vista.
    this.petHolder.visible = visible && !(this.close && !this.close.keep && Math.abs(f[2] - this.close.x) < 1.25 && f[4] > this.close.z - .55 && f[4] < this.close.z + 2.6);
    if (pet && f[1] > 0) {
      this.petHolder.position.set(f[2], f[3], f[4]);
      this.petHolder.rotation.order = 'XYZ'; this.petHolder.rotation.y = f[5];
      const size = f[6] * PRESENCE(pet.height, pet.girth);
      // Se aplasta un poco al caer y al frenar y vuelve a su forma como un muelle.
      const q = Math.max(-.12, Math.min(.12, this.spring.q || 0)); this.petHolder.scale.set(size * (1 + q * .5), size * (1 - q), size * (1 + q * .5));
      // En la bañera se sienta a la altura que deja la cara y los brazos fuera del agua.
      const tub = this.fx.anchor.bath, soak = tub && Math.hypot(f[2] - tub.x, f[4] - tub.z) < .1 && f[3] > .2 ? Math.max(0, .5 - .3 * pet.height * size - f[3]) : 0;
      this.soak = (this.soak || 0) + (soak - (this.soak || 0)) * Math.min(1, dt * 8);
      this.petHolder.position.y += this.soak;
      // Sentada en el columpio, va con él.
      const swing = this.fx.swing, seat = this.fx.anchor.bench_seat, on = seat && f[3] > .3 && Math.hypot(f[2] - seat.x, f[4] - seat.z) < .12; if (swing) { swing.busy = !!on; this.sway = (this.sway || 0) + ((on ? 1 : 0) - (this.sway || 0)) * Math.min(1, dt * 5); }
      if (swing && this.sway > .01) { this.petHolder.position.z -= Math.sin(swing.a) * swing.long * this.sway; this.petHolder.position.y += (1 - Math.cos(swing.a)) * swing.long * this.sway; this.petHolder.rotation.x = swing.a * this.sway; } else this.petHolder.rotation.x = 0;
      const own = this.groom?.posed ? this.groom : null; this.follow(pet, own ? own.clip : clip, own ? own.time : f[8], own ? true : f[15] > 0, this.clipNames[f[10]] === 'Blink', dt);
      const at = this.fx.pet; Object.assign(at, { x: f[2], y: f[3] + this.soak, z: f[4], yaw: f[5], visible, height: pet.height * size, girth: pet.girth * size });
      this.petHolder.updateMatrixWorld(true);
      if (pet.crown) pet.crown.getWorldPosition(at.top); else at.top.set(f[2], f[3] + at.height, f[4]);
      if (visible && CARING.has(clip)) this.careUntil = Math.max(this.careUntil, this.clock + .8);
    }
    this.tickGuest(f, dt);
    this.yard.update(dt, { clip: visible ? clip : null, time: f[8], length: pet?.actions.get(clip)?.getClip().duration, working: f[19] > 0 && visible, hand: pet?.hand, pet: this.fx.pet, night: this.lighting.phase === 'night' || this.lighting.phase === 'dusk', still: this.fx.still });
    this.onWork?.(dt);
    this.fx.update(dt, visible && !this.groom ? clip : null, f[8], this.lighting.phase === 'night' || this.lighting.phase === 'dusk');
    if (pet) { const s = pet.dress.shared; s.uWet.value = this.fx.level.wet; s.uDark.value += ((this.lighting.phase === 'night' ? 1 : 0) - s.uDark.value) * Math.min(1, dt * 2); }
    this.uniforms.uTime.value = this.clock; this.sky.update(dt, this.fx.still, this.lighting.phase);
    this.glide(Math.min(1, dt * 1.8));
    if (this.preview) { this.preview.mixer.update(dt); this.preview.dress.face(this.preview.clip, dt, false, null); }
    this.frame(dt, f);
    this.beat = (this.beat || 0) + 1;
    if (this.beat % [2, 3, 4][this.quality] === 0) this.renderer.shadowMap.needsUpdate = true;
    this.drawing.render(this.scene, this.camera, this.reach);
    this.measure(time);
  }

  /** La otra criatura: mismo cuerpo, misma inercia. Al llegar crece desde el suelo y las dos se miran cuando están cerca. */
  tickGuest(f, dt) {
    const guest = this.guest, record = guest.record, here = f[20] > 0 && !!record, seen = here && !this.decor && !this.preview, at = this.fx.guest, holder = guest.petHolder;
    holder.visible = seen; at.visible = seen;
    if (!here) { if (record && !guest.loading && !guest.want) this.dropGuest(); return; }
    if (guest.dish && this.clock > guest.dishUntil) this.servedGuest(false);
    const clip = this.clipNames[f[25]], grow = guest.grown = Math.min(1, guest.grown + dt * 2.4), pop = grow < 1 ? grow * (1 + .3 * Math.sin(grow * Math.PI)) : 1;
    const size = PRESENCE(record.height, record.girth) * Math.max(.02, pop), q = Math.max(-.12, Math.min(.12, guest.spring.q || 0));
    holder.position.set(f[21], f[22], f[23]); holder.rotation.y = f[24]; holder.scale.set(size * (1 + q * .5), size * (1 - q), size * (1 + q * .5));
    const pet = this.fx.pet, near = pet.visible && Math.hypot(pet.x - at.x, pet.z - at.z) < 2.6, glance = Math.sin(this.clock * .7) > -.45;
    if (near && glance) { (guest.gaze.at ??= new THREE.Vector3()).copy(pet.top); guest.gaze.until = this.clock + .2; if (this.gaze.until < this.clock + .2) { (this.gaze.at ??= new THREE.Vector3()).copy(at.top); this.gaze.until = this.clock + .2; } }
    this.follow(record, clip, f[26], f[27] > 0, this.clipNames[f[28]] === 'Blink', dt, guest);
    Object.assign(at, { x: f[21], y: f[22], z: f[23], height: record.height * size, girth: record.girth * size });
    holder.updateMatrixWorld(true);
    if (record.crown) record.crown.getWorldPosition(at.top); else at.top.set(at.x, at.y + at.height, at.z);
    const s = record.dress.shared; s.uDark.value += ((this.lighting.phase === 'night' ? 1 : 0) - s.uDark.value) * Math.min(1, dt * 2);
  }

  tickEgg(dt, time) {
    const egg = this.egg;
    egg.mixer.update(dt);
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
    const wanted = this.decor ? this.decor.span : this.preview ? 2.3 : this.zoom + (Math.min(this.zoom, egg || big ? 3.1 : CLOSE) - this.zoom) * this.near;
    const work = this.close && !this.preview, narrow = Math.min(1, this.size.width / this.size.height / WIDE);
    this.span += ((work ? (this.close.span ?? CHORE) * (narrow < 1 ? 1 : .86) : wanted) - this.span) * k(work || this.tilt > PITCH + .02 ? 4.5 : this.span > wanted + 4 ? 1.5 : 3.2);
    this.tilt += ((work ? this.close.tilt ?? 1.02 : this.decor ? this.decor.tilt ?? .72 : PITCH) - this.tilt) * k(4.5); if (work) this.orbit *= 1 - k(5);
    if (performance.now() - this.touched > 9000 || caring) { this.pan.multiplyScalar(1 - k(1.4)); this.orbit *= 1 - k(1.4); }
    if (this.looking && (caring || performance.now() > this.looking.until)) this.looking = null;
    // Lejos se encuadra la parcela entera; cerca manda la criatura.
    const pull = this.preview ? 1 : Math.max(this.near, Math.min(1, Math.max(0, (this.far - this.span) / 3))), goal = this.goalFocus ??= new THREE.Vector3();
    if (this.preview) goal.copy(this.preview.target); else if (this.looking) { const at = this.looking.at || VIEWS[this.looking.zone], p = typeof at === 'string' ? this.fx.anchor[at] : null; p ? goal.set(p.x, .3, p.z + .5) : goal.set(...(Array.isArray(at) ? at : VIEWS.garden)); } else (egg ? goal.copy(egg.root.position) : goal.set(f[16], f[17], f[18])).lerp(CENTER, 1 - pull * .9);
    // Con visita, la cámara mira a las dos; si están lejos, a quien ha venido.
    const guest = this.company && this.fx.guest.visible && !this.preview && !this.decor && !this.looking ? this.fx.guest : null;
    if (guest) { const pet = this.fx.pet, w = pet.visible && Math.hypot(pet.x - guest.x, pet.z - guest.z) < 4.2 ? .5 : 0; goal.set(guest.x + (pet.x - guest.x) * w, .3, guest.z + (pet.z - guest.z) * w + 1); }
    goal.y = Math.max(.3, goal.y); goal.add(this.pan);
    const side = Math.max(0, 5.2 - this.span / 2 + this.house.width - 3.9); goal.x = Math.max(-side, Math.min(side, goal.x)); goal.z = Math.max(this.house.back + 1.4, Math.min(6.8, goal.z));
    if (work) goal.copy(this.close); if (this.decor) goal.copy(this.decor.at);
    this.focus.lerp(goal, k(this.decor ? this.decor.rate ?? 14 : work || this.tilt > PITCH + .02 ? 4.5 : 2.6));
    this.turn += (this.orbit - this.turn) * k(7);
    // De cerca y pintando el plano se mira de frente; el resto del tiempo, desde una de las dos esquinas.
    this.facing += ((work || this.decor?.tilt || this.preview ? 0 : this.corner * YAW) - this.facing) * k(work ? 4.5 : 5);
    const { width, height } = this.size, yaw = this.facing + this.turn, distance = this.span / 2 / HALF / Math.min(width / height, WIDE), flat = Math.cos(this.tilt) * distance;
    this.camera.position.set(this.focus.x + Math.sin(yaw) * flat, this.focus.y + Math.sin(this.tilt) * distance, this.focus.z + Math.cos(yaw) * flat);
    this.house.open(yaw); this.reach = distance;
    this.camera.fov = FOV; this.camera.lookAt(this.focus);
    // De muy cerca y casi de frente, lo que quede entre la cámara y ella no se dibuja.
    this.camera.near = work && this.close.clear ? Math.max(.5, distance - this.close.clear - Math.max(0, this.span - this.close.span) * 2) : Math.max(.5, distance * .4); this.camera.far = distance + 90;
    this.sink += (this.sinkGoal - this.sink) * k(5);
    this.aside = (this.aside || 0) + ((this.decor?.aside || 0) - (this.aside || 0)) * k(5);
    this.camera.setViewOffset(width, height, this.aside, height * .03 - this.sink, width, height);
    this.camera.updateMatrixWorld(true);
  }

  measure(time) {
    const gap = time - (this.drawn ?? time); this.drawn = time; this.meter?.frame(time);
    // Al volver de otra app o tras una carga se empieza a contar de nuevo.
    if (gap > 700) { this.frames = 0; this.thirty = 0; this.fpsFrom = time; return; }
    this.frames += 1; if (gap > 31 && gap < 36) this.thirty = (this.thirty || 0) + 1;
    if (time - this.fpsFrom < 1000) return;
    const paced = this.thirty > this.frames * .8, fps = this.stats.fps = Math.round(this.frames * 1000 / (time - this.fpsFrom));
    this.stats.calls = this.renderer.info.render.calls; this.stats.triangles = this.renderer.info.render.triangles;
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
    // El mezclador solo reescribe lo que cambia: antes se deja cada hueso como él lo dejó.
    for (const item of Object.values(record.bones)) item.bone.quaternion.copy(item.rest);
    record.mixer.update(dt);
    for (const item of Object.values(record.bones)) item.rest.copy(item.bone.quaternion);
    record.dress.face(clip, dt, blink, who.gaze.fond > this.clock && clip !== 'Sleep' ? ['happy', 'smile'] : who.mood);
    if (dt <= 0) { record.bones.head?.bone.rotateY(who.gaze.yaw).rotateX(who.gaze.pitch); return; }
    const p = who.petHolder.position, turn = who.petHolder.rotation.y, s = who.spring, gaze = who.gaze;
    // Mirada: hacia el dedo; si no hay, hacia quien la mira.
    const free = { Idle: 1, Sit: .9, LookAround: .5, Walk: .5, Curious: .5, Talk: .9, Wave: .8, Happy: .7, Dance: .6, Pet: .6, Sad: .4, Eat: 0 }[clip] ?? 0, near = gaze.until > this.clock && gaze.at, eye = near ? gaze.at : this.camera.position;
    let yaw = Math.atan2(eye.x - p.x, eye.z - p.z) - turn; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const drift = near ? 0 : .22 * Math.sin(this.clock * .43) * Math.sin(this.clock * .17 + 1), reach = Math.hypot(eye.x - p.x, eye.z - p.z), rise = near ? Math.atan2(eye.y - p.y - record.height * .8, reach) : .6;
    const k = Math.min(1, dt * (near ? 9 : 3.5)), away = Math.abs(yaw) > 2 ? 0 : 1;
    if (!(who === this && this.groom?.posed)) { gaze.yaw += (Math.max(-.72, Math.min(.72, (yaw + drift) * away)) * free - gaze.yaw) * k; gaze.pitch += (-Math.max(-.35, Math.min(.6, rise)) * free * away - gaze.pitch) * k; }
    // Mientras se la asea, de frente y quieta.
    if (who === this && this.groom?.posed) { gaze.yaw *= Math.exp(-dt * 6); gaze.pitch *= Math.exp(-dt * 6); }
    record.bones.head?.bone.rotateY(gaze.yaw).rotateX(gaze.pitch);
    // Muelle de orejas y cola: se retrasan al arrancar, frenar, saltar y girar.
    const lift = (p.y - s.lastY) / dt; let spin = turn - s.lastYaw; spin = Math.atan2(Math.sin(spin), Math.cos(spin)) / dt;
    const speed = s.at ? Math.hypot(p.x - s.at.x, p.z - s.at.z) / dt : 0; (s.at ??= new THREE.Vector3()).copy(p); s.lastY = p.y; s.lastYaw = turn;
    const jerk = Math.max(-40, Math.min(40, (lift - s.lastV) / dt)), rush = speed - (s.speed || 0); s.lastV = lift; s.speed = speed;
    s.q = s.q || 0; s.vq = (s.vq || 0) + (-s.q * 210 - (s.vq || 0) * 13 + Math.max(-30, Math.min(30, (lift - (s.liftWas || 0)) / dt)) * .28 - rush * 3) * dt; s.q += s.vq * dt; s.liftWas = lift;
    s.vx += (-s.x * 150 - s.vx * 9 - jerk * .35 - rush * 60) * dt; s.vz += (-s.z * 130 - s.vz * 8 + Math.max(-8, Math.min(8, spin)) * 3.2) * dt; s.x += s.vx * dt; s.z += s.vz * dt;
    const bend = Math.max(-.6, Math.min(.6, s.x)), side = Math.max(-.6, Math.min(.6, s.z)), b = record.bones;
    for (const name of ['earL', 'earR']) b[name]?.bone.rotateX(bend).rotateZ(side);
    b.tail?.bone.rotateX(-bend * .8).rotateY(-side); b.tail2?.bone.rotateX(-bend).rotateY(-side * 1.2);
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
    const found = [this.fx.messes.hit(ray), this.fx.physics.hit(ray), this.yard.hit(ray)].filter(Boolean);
    // Con algo que recoger debajo, la criatura solo gana si el dedo cae en el cuerpo o la cabeza: por los pies se limpia.
    if (this.petHolder.visible && ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(pet.x, pet.y + pet.height * (found[0] ? .64 : .5), pet.z), found[0] ? pet.height * .36 : Math.max(.4, pet.height * .6)), at)) found.push({ far: at.distanceTo(ray.origin), target: 'pet' });
    const guest = this.fx.guest; if (guest.visible && ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(guest.x, guest.y + guest.height * .5, guest.z), Math.max(.4, guest.height * .55)), at)) found.push({ far: at.distanceTo(ray.origin), target: 'guest' });
    return found.sort((a, b) => a.far - b.far)[0]?.target ?? null;
  }
  /** Mueble bajo el dedo donde se puede buscar algo escondido. */
  furniture(clientX, clientY) { return this.house.hit(this.ray(clientX, clientY), info => ['floor', 'top'].includes(info.slot))?.id ?? null; }
  /** Dónde está un mueble, para dibujar algo encima. */
  overItem(id) { const item = this.house.plan?.items.find(o => o.id === id), matrix = item && this.house.placed(item); return matrix ? new THREE.Vector3(0, this.house.piece(item.kind).box.max.y, 0).applyMatrix4(matrix) : null; }
  /** La cámara va a un punto del suelo, para ver lo que se limpia. */
  lookAt(x, z, seconds = 3) { this.pan.set(0, 0, 0); this.looking = { at: [x, .3, z], until: performance.now() + seconds * 1000 }; }
  /** La criatura sigue con los ojos algo que se mueve. */
  watch(point) { (this.gaze.at ??= new THREE.Vector3()).copy(point); this.gaze.until = this.clock + .7; }
  /** La cámara baja a un bancal para trabajarlo con el dedo; sin punto, vuelve. */
  focusBed(at) { this.close = at ? new THREE.Vector3(at.x, .3, at.z + .2) : null; this.pan.set(0, 0, 0); this.looking = null; }
  /** Mirar un rato una zona de la casa. */
  look(zone) { this.pan.set(0, 0, 0); this.looking = { zone, until: performance.now() + 14000 }; }
  /** Sigue el dedo con la mirada; al acariciarla, entorna los ojos y salen corazones. */
  attend(clientX, clientY, stroking) {
    const pet = this.fx.pet, ray = this.ray(clientX, clientY), at = this.gaze.at ??= new THREE.Vector3();
    ray.at(Math.max(1, this.camera.position.distanceTo(this.petHolder.position) - 1.1), at);
    this.gaze.until = this.clock + 1.6;
    if (stroking && pet.visible) { this.gaze.fond = this.clock + 1.1; if (Math.random() < .5) this.fx.hearts(pet.top.x, pet.top.y, pet.top.z, 1, .22); }
  }
  /** Punto de la pantalla sobre la cabeza de la criatura, para colocar el bocadillo. */
  bubbleAnchor(who = this.fx.pet) {
    if (this.egg) { const e = this.egg.root.position, q = new THREE.Vector3(e.x, e.y + .85, e.z).project(this.camera); return { x: (q.x + 1) / 2 * this.size.width, y: (1 - q.y) / 2 * this.size.height }; }
    if (who === this.fx.guest ? !who.visible : !this.petHolder.visible || !this.shown) return null;
    const pet = who, top = new THREE.Vector3(pet.x, pet.y + pet.height + .16, pet.z).project(this.camera), rect = this.canvas.getBoundingClientRect();
    return { x: (top.x * .5 + .5) * rect.width, y: (-top.y * .5 + .5) * rect.height };
  }
  /** Dónde cae en pantalla el aire sobre un bancal. */
  overBed(i) {
    const bed = this.yard.beds[i]; if (!bed || !this.shown) return null;
    const top = new THREE.Vector3(bed.at.x, bed.at.y + (this.yard.life?.plots[i]?.crop ? .72 : .3), bed.at.z).project(this.camera);
    return { x: (top.x * .5 + .5) * this.size.width, y: (-top.y * .5 + .5) * this.size.height };
  }
  /** Retrata bancales tal como están y deja la pantalla como estaba. */
  photograph(list) {
    if (!this.yard.beds.length || !this.world) return;
    const eye = this.portrait ??= new THREE.PerspectiveCamera(25, 1.2, .5, 60), { width, height } = this.size, was = this.petHolder.visible, ratio = this.renderer.getPixelRatio(), wide = Math.min(width, 300), tall_ = wide / 1.2; this.petHolder.visible = false;
    this.renderer.setScissorTest(true);
    for (const [i, canvas] of list) {
      const bed = this.yard.beds[i]; if (!bed || !canvas) continue;
      eye.position.set(bed.at.x + .5, 2.75, bed.at.z + 2.75); eye.lookAt(bed.at.x, .24, bed.at.z); eye.updateMatrixWorld();
      this.renderer.setViewport(0, 0, wide, tall_); this.renderer.setScissor(0, 0, wide, tall_); this.drawing.render(this.scene, eye, 3.9, [wide, tall_]);
      canvas.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - tall_ * ratio, wide * ratio, tall_ * ratio, 0, 0, canvas.width, canvas.height);
    }
    this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, width, height); this.petHolder.visible = was; this.drawing.render(this.scene, this.camera, this.reach);
  }
  /** Retrata piezas de la casa (muebles, `floor_…` y `paper_…`) para el catálogo: [nombre, lienzo]. */
  snap(list) {
    if (!this.house.theme || !this.world) return false;
    const { width, height } = this.size, ratio = this.renderer.getPixelRatio(), side = 112, keep = [paint.uLight.value.clone(), paint.uShade.value.clone(), paint.uLampOn.value], day = LIGHTS.day;
    const shop = this.shop ??= (() => { const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffedd0, 2.7); sun.position.set(-4, 9, 6); scene.add(sun); scene.background = new THREE.Color('#f6ead0'); return { scene, eye: new THREE.PerspectiveCamera(24, 1, .1, 60) }; })();
    paint.uLight.value.set(day.light); paint.uShade.value.set(day.shade); paint.uLampOn.value = 0;
    this.renderer.setScissorTest(true); this.renderer.setViewport(0, 0, side, side); this.renderer.setScissor(0, 0, side, side);
    for (const [name, canvas] of list) {
      const group = this.house.sample(name); if (!group) continue;
      shop.scene.add(group); const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), flat = name.startsWith('floor_'), front = name.startsWith('paper_');
      const r = front ? 1.15 : flat ? 1.05 : Math.max(size.x, size.y, size.z * .85, size.length() * .74, .16) * 1.08, way = front ? [0, 0, 1] : flat ? [.5, 1, .5] : [.62, .52, .62], far = r / 2 / Math.tan(THREE.MathUtils.degToRad(12)) * 1.12; if (front) mid.y = .75;
      shop.eye.position.set(...way).normalize().multiplyScalar(far).add(mid); shop.eye.lookAt(mid); shop.eye.updateMatrixWorld();
      this.drawing.render(shop.scene, shop.eye, far, [side, side]); shop.scene.remove(group);
      canvas.width = canvas.height = side * 2; canvas.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - side * ratio, side * ratio, side * ratio, 0, 0, side * 2, side * 2);
    }
    paint.uLight.value.copy(keep[0]); paint.uShade.value.copy(keep[1]); paint.uLampOn.value = keep[2];
    this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, width, height); this.drawing.render(this.scene, this.camera, this.reach);
    return true;
  }
  /** Un dedo arrastra la vista por la parcela. */
  drag(dx, dy) {
    if (this.decor) { const unit = this.span * Math.max(1, this.size.width / this.size.height / WIDE) / this.size.width, at = this.decor.at, yaw = this.facing + this.turn, c = Math.cos(yaw), s = Math.sin(yaw), deep = dy / Math.sin(this.tilt); at.x -= (dx * c + deep * s) * unit; at.z -= (-dx * s + deep * c) * unit; this.leash(); return; }
    const unit = this.span * Math.max(1, this.size.width / this.size.height / WIDE) / this.size.width, yaw = this.facing + this.turn, c = Math.cos(yaw), s = Math.sin(yaw), deep = dy / Math.sin(PITCH);
    this.pan.x -= (dx * c + deep * s) * unit; this.pan.z -= (-dx * s + deep * c) * unit;
    this.pan.clampLength(0, 9);
    this.touched = performance.now();
  }
  /** Girando con dos dedos se asoma un poco; si se insiste, la casa se da la vuelta y se ve desde la otra esquina. */
  setOrbit(delta) {
    const next = this.orbit + delta; this.touched = performance.now();
    if (next * this.corner < -.42 && !(this.turned > performance.now() - 700)) { this.flip(); return; } this.orbit = Math.max(-.42, Math.min(.42, next));
  }
  /** Se mira desde la otra esquina: aparece el muro que estaba escondido. */
  flip() { this.corner *= -1; this.orbit = 0; this.turned = this.touched = performance.now(); }
  /** Al decorar no se pierde la casa de vista. */
  leash() { const { at } = this.decor, { width, back } = this.house; at.x = Math.max(-width, Math.min(width, at.x)); at.z = Math.max(back, Math.min(1.6, at.z)); }
  setZoom(factor) {
    if (this.decor) { this.decor.span = Math.max(3, Math.min(this.house.width * 2 + 2.4, this.decor.span * factor)); return; }
    this.zoom = Math.max(NEAR, Math.min(this.far, this.zoom * factor)); this.touched = performance.now(); }

  // ---------- Galería de depuración ----------
  async showPreview(form, clip) {
    if (!this.preview || this.preview.form !== form) {
      const started = performance.now(), record = await raiseCreature(this.loader, await fetchModel(this.art.creature(form)), form);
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
async function pose(art, forms, size = 420, eyes = ['sparkle', 'open']) {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }), loader = new GLTFLoader();
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, .1, 40), key = new THREE.DirectionalLight(0xffedd0, 2.5);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const out = {};
  try {
    for (const form of forms) {
      const pet = await raiseCreature(loader, await fetchModel(art.creature(form)), form);
      const idle = pet.actions.get('Idle'); idle.play(); idle.time = .5; pet.mixer.update(0); pet.dress.face('Idle', .01, false, eyes);
      pet.root.rotation.y = .3;
      scene.add(pet.root); pet.root.updateMatrixWorld(true);
      const height = pet.height, distance = height * .60 / Math.tan(THREE.MathUtils.degToRad(10));
      camera.position.set(0, height * .5 + distance * .13, distance); camera.lookAt(0, height * .5, 0);
      // Siempre con luz de día, sea la hora que sea: el retrato se guarda.
      const keep = [paint.uLight.value.clone(), paint.uShade.value.clone(), paint.uLampOn.value], day = LIGHTS.day; paint.uLight.value.set(day.light); paint.uShade.value.set(day.shade); paint.uLampOn.value = 0;
      renderer.render(scene, camera);
      paint.uLight.value.copy(keep[0]); paint.uShade.value.copy(keep[1]); paint.uLampOn.value = keep[2];
      out[form] = canvas.toDataURL('image/png');
      scene.remove(pet.root); pet.dress.dispose(); dispose(pet.root);
    }
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
  return out;
}
