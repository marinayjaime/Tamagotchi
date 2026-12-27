// Escena 3D. Dibuja los GLB de ArtDirection con el lector glTF estándar (texturas, pieles y morphs incluidos)
// y sigue, fotograma a fotograma, lo que decide el director de escena en Swift: posición, giro, clip y tiempo.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { fetchModel } from './models.js';

const CAMERA_OFFSET = new THREE.Vector3(2.6, 3.0, 5.6);
// Luz cálida de tarde, como en la referencia Cozy V2.
const LIGHTS = {
  dawn: { key: [1.0, 0.8, 0.58], keyPower: 2.3, sky: [1.0, 0.86, 0.72], ground: [0.55, 0.4, 0.28], fill: 0.5, env: 0.28 },
  day: { key: [1.0, 0.86, 0.64], keyPower: 2.5, sky: [1.0, 0.93, 0.8], ground: [0.6, 0.45, 0.3], fill: 0.55, env: 0.3 },
  dusk: { key: [1.0, 0.66, 0.38], keyPower: 2.2, sky: [0.98, 0.72, 0.6], ground: [0.5, 0.33, 0.25], fill: 0.5, env: 0.26 },
  night: { key: [0.62, 0.68, 1.0], keyPower: 0.6, sky: [0.42, 0.45, 0.75], ground: [0.18, 0.16, 0.24], fill: 0.42, env: 0.14 },
  nightLit: { key: [1.0, 0.76, 0.47], keyPower: 1.8, sky: [0.78, 0.6, 0.52], ground: [0.42, 0.28, 0.2], fill: 0.5, env: 0.2 },
};

function roleOf(name) {
  const cut = (name || '').indexOf('_');
  return cut < 0 ? name : name.slice(cut + 1);
}

function softDot(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Cielo en 3D: una cúpula con degradado y, de noche, estrellas. Se ve por la ventana y rodea el jardín. */
function buildSky() {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(45, 32, 72), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false }));
  dome.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dome.geometry.attributes.position.count * 3), 3));
  const points = new Float32Array(220 * 3);
  for (let i = 0; i < 220; i++) {
    // Reparto fijo por la mitad superior: siempre es el mismo cielo.
    const y = .03 + .9 * ((i * .7548777) % 1) ** 2, a = i * 2.39996, r = Math.sqrt(1 - y * y);
    points.set([Math.cos(a) * r * 43, y * 43, Math.sin(a) * r * 43], i * 3);
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(points, 3)),
    new THREE.PointsMaterial({ color: 0xfff1cf, size: 3, sizeAttenuation: false, transparent: true, opacity: .8, depthWrite: false, toneMapped: false, fog: false }));
  dome.renderOrder = -2; stars.renderOrder = -1;
  dome.frustumCulled = stars.frustumCulled = false;
  const sky = new THREE.Group();
  sky.add(dome, stars);
  return { sky, dome, stars };
}
// Cuánto se acerca el color del cielo del bioma a cada tono, en lo alto y en el horizonte.
const SKIES = {
  dawn: { top: ['#8fa9cc', .8], low: ['#ffcf9e', .7] }, day: { top: ['#6fb0d6', .85], low: ['#cfe6ea', .55] },
  dusk: { top: ['#6d66a0', .85], low: ['#f39a62', .75] }, night: { top: ['#0f1530', 1], low: ['#2b3463', .985] },
};

function dispose(root) {
  root.traverse(node => {
    if (!node.isMesh) return;
    node.geometry.dispose();
    for (const material of [].concat(node.material)) {
      for (const value of Object.values(material)) if (value && value.isTexture) value.dispose();
      material.dispose();
    }
  });
}

export class Stage {
  constructor(canvas, engine, art, clipNames) {
    this.engine = engine;
    this.art = art;               // catálogo de art.js
    this.clipNames = clipNames;
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.buildEnvironment();
    // iOS puede retirar el contexto gráfico con la app en segundo plano: al volver se rehace el entorno de luz.
    canvas.addEventListener('webglcontextrestored', () => this.buildEnvironment());
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    this.key = new THREE.DirectionalLight(0xffffff, 2.5);
    this.key.position.set(-4.5, 8, 5.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 });
    this.key.shadow.bias = -0.0015;
    this.key.shadow.normalBias = 0.03;
    this.fill = new THREE.HemisphereLight(0xffffff, 0x888888, 0.8);
    this.scene.add(this.key, this.key.target, this.fill);
    Object.assign(this, buildSky());
    this.lantern = new THREE.PointLight(0xffb45e, 0, 7, 1.6);
    this.scene.add(this.lantern);
    this.scene.add(this.sky);
    this.skyColor = '#dfe6cf';
    this.worldHolder = new THREE.Group();
    this.petHolder = new THREE.Group();
    this.petHolder.visible = false;
    this.scene.add(this.worldHolder, this.petHolder);
    this.ember = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot([[0, 'rgba(255,226,150,1)'], [.3, 'rgba(255,180,84,.55)'], [1, 'rgba(255,150,50,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
    this.ember.visible = false;
    this.scene.add(this.ember);
    this.loader = new GLTFLoader();
    this.creatures = new Map();    // forma → registro
    this.loading = new Map();
    this.shown = null;
    this.world = null;
    this.worldKey = null;
    this.preview = null;
    this.focus = new THREE.Vector3(0, 0.5, 0.6);
    this.offset = CAMERA_OFFSET;
    this.tint = [1, 1, 1];
    this.orbit = 0;
    // Píxeles que baja la escena para dejar sitio al bocadillo.
    this.sink = 0; this.sinkGoal = 0;
    // Giro propio de la cámara para que ningún mueble tape a la criatura.
    this.swing = 0; this.swingGoal = 0; this.swingCheck = 0;
    this.zoom = .86;
    this.paused = false;
    this.covered = false;
    this.lighting = { phase: 'day', lampOn: true };
    this.stats = { fps: 0, calls: 0, triangles: 0, loadMs: 0 };
    this.onSignals = null;
    this.onMissing = null;
    this.signalCount = 0;
    this.revision = -1;
    this.last = null;
    this.frames = 0;
    this.fpsFrom = performance.now();
    this.raycaster = new THREE.Raycaster();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(time => this.tick(time));
  }

  buildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    pmrem.dispose();
  }

  resize() {
    const width = this.canvas.clientWidth || innerWidth, height = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(width, height, false);
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    // En vertical se abre el campo de visión para que la habitación siga cabiendo a lo ancho.
    const horizontal = THREE.MathUtils.degToRad(30);
    const vertical = 2 * Math.atan(Math.tan(horizontal / 2) / Math.min(aspect, 0.9));
    this.camera.fov = aspect < 0.9 ? Math.min(60, THREE.MathUtils.radToDeg(vertical)) : 34;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Acabado táctil. A los materiales lisos sin textura se les quita el brillo de plástico y se les da un borde
   * suave de fieltro; los que ya traen texturas (Cozy V2) se respetan tal cual vienen del GLB.
   */
  finish(material, creature, crafted) {
    if (crafted) return material;
    const textured = material.map || material.normalMap || material.roughnessMap;
    if (!material.isMeshStandardMaterial || material.isMeshPhysicalMaterial || textured) return material;
    if (material.transparent || material.metalness > .3 || material.roughness < .35) return material;
    if (material.emissive.r + material.emissive.g + material.emissive.b > 0) return material;
    material.roughness = Math.max(.86, material.roughness);
    if (!creature || !['Skin', 'Soft', 'Inner', 'Marking', 'Accent'].includes(roleOf(material.name))) return material;
    const felt = new THREE.MeshPhysicalMaterial({ name: material.name, color: material.color, roughness: .92, metalness: 0, side: material.side,
      sheen: .7, sheenRoughness: .5, sheenColor: new THREE.Color(.55, .52, .4) });
    material.dispose();
    return felt;
  }

  prepare(root, { shadows = true, receive = false, creature = false, crafted = false } = {}) {
    const materials = [], done = new Map();
    root.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = shadows;
      node.receiveShadow = receive;
      node.frustumCulled = !node.isSkinnedMesh;
      const finished = [].concat(node.material).map(material => {
        if (!done.has(material)) done.set(material, this.finish(material, creature, crafted));
        return done.get(material);
      });
      node.material = Array.isArray(node.material) ? finished : finished[0];
      for (const material of finished) if (!materials.includes(material)) materials.push(material);
    });
    return materials;
  }

  async setPlace(place, biome) {
    const entry = this.art.world(place, biome);
    if (!entry) throw new Error('no hay escenario para ' + place);
    if (this.worldKey === entry.id && this.place === place) return this.engine.call('state');
    const started = performance.now();
    const buffer = await fetchModel(entry);
    const reply = this.engine.call('world', { place }, buffer);
    if (!reply.ok) throw new Error('escenario no válido: ' + (reply.error?.args?.[0] || reply.error?.code));
    const gltf = await this.loader.parseAsync(buffer, '');
    if (this.world) { this.worldHolder.remove(this.world.root); dispose(this.world.root); }
    const materials = this.prepare(gltf.scene, { shadows: true, receive: true, crafted: entry.pack === 'cozy-v2' });
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const ambient = gltf.animations.find(clip => clip.name === 'AmbientLoop') || gltf.animations[0];
    if (ambient) mixer.clipAction(ambient).play();
    // Lo que viaja por el aire (mariposas, polen, nubes) no estorba ni al caminar ni a la cámara.
    const moving = new Set((ambient?.tracks || []).filter(track => track.name.endsWith('.position')).map(track => track.name.replace(/\.position$/, ''))), solid = [];
    gltf.scene.traverse(node => {
      if (!node.isMesh) return;
      for (let n = node; n && n !== gltf.scene; n = n.parent) if (moving.has(n.name)) return;
      solid.push(node);
    });
    this.world = { root: gltf.scene, mixer, solid, crafted: entry.pack === 'cozy-v2', duration: ambient ? ambient.duration : 0,
                   glow: materials.filter(m => m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0)
                     .map(m => ({ material: m, base: m.emissiveIntensity })) };
    this.worldHolder.add(gltf.scene);
    // Encuadre propio del escenario, si el arte lo trae: `anchor_camera` mirando a donde descansa.
    gltf.scene.updateMatrixWorld(true);
    // En el jardín descansa en `anchor_photo`; `anchor_spawn` es la entrada.
    const eye = gltf.scene.getObjectByName('anchor_camera'), spawn = place === 'garden' && gltf.scene.getObjectByName('anchor_photo') || gltf.scene.getObjectByName('anchor_spawn');
    this.offset = eye && spawn
      ? eye.getWorldPosition(new THREE.Vector3()).sub(spawn.getWorldPosition(new THREE.Vector3())).sub(new THREE.Vector3(0, 0.42, 0))
      : CAMERA_OFFSET;
    // Al aire libre se abre un poco el plano para que se vean el banco, la fuente y los bancales.
    if (place === 'garden' && this.world.crafted) this.offset.multiply(new THREE.Vector3(1.22, 1.02, 1.22));
    // El farol del lado de la cama, un poco hacia dentro para que bañe la pared.
    const lamp = gltf.scene.getObjectByName('right_lantern');
    this.world.lamp = lamp ? lamp.getWorldPosition(new THREE.Vector3()).multiply(new THREE.Vector3(.82, .86, .55)) : null;
    this.placeEgg();
    this.worldKey = entry.id;
    this.place = place;
    this.engine.call('ground', this.walkable(gltf, solid));
    this.stats.loadMs = performance.now() - started;
    this.applyLighting();
    this.applyMotes();
    return reply;
  }

  /**
   * Suelo libre del escenario, en celdas de 10 cm: hay piso a la altura de `anchor_spawn` y nada que estorbe por encima.
   */
  walkable(gltf, solid) {
    const cell = .1, floorY = gltf.scene.getObjectByName('anchor_spawn').getWorldPosition(new THREE.Vector3()).y;
    const bounds = new THREE.Box3().setFromObject(gltf.scene), x0 = bounds.min.x, z0 = bounds.min.z;
    const cols = Math.min(400, Math.ceil((bounds.max.x - x0) / cell)), rows = Math.min(400, Math.ceil((bounds.max.z - z0) / cell));
    const floor = new Uint8Array(cols * rows), blocked = new Uint8Array(cols * rows), v = [0, 1, 2].map(() => new THREE.Vector3());
    for (const node of solid) {
      const position = node.geometry.attributes.position, index = node.geometry.index, count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(node.matrixWorld);
        const low = Math.min(v[0].y, v[1].y, v[2].y), high = Math.max(v[0].y, v[1].y, v[2].y);
        const isFloor = low > floorY - .3 && high < floorY + .1, stops = high >= floorY + .1 && low < floorY + 1.5;
        if (!isFloor && !stops) continue;
        const minC = Math.max(0, Math.floor((Math.min(v[0].x, v[1].x, v[2].x) - x0) / cell)), maxC = Math.min(cols - 1, Math.floor((Math.max(v[0].x, v[1].x, v[2].x) - x0) / cell));
        const minR = Math.max(0, Math.floor((Math.min(v[0].z, v[1].z, v[2].z) - z0) / cell)), maxR = Math.min(rows - 1, Math.floor((Math.max(v[0].z, v[1].z, v[2].z) - z0) / cell));
        const small = maxC - minC < 2 && maxR - minR < 2, area = (v[1].x - v[0].x) * (v[2].z - v[0].z) - (v[2].x - v[0].x) * (v[1].z - v[0].z);
        const upright = Math.abs(area) < 1e-4, slack = cell * .5;
        for (let r = minR; r <= maxR; r++) for (let c = minC; c <= maxC; c++) {
          if (!small) {
            const px = x0 + (c + .5) * cell, pz = z0 + (r + .5) * cell;
            if (upright) {
              // Pared vista desde arriba: una línea. Cuenta la celda si pasa cerca de su centro.
              let near = false;
              for (let k = 0; k < 3 && !near; k++) { const a = v[k], b = v[(k + 1) % 3], dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, s = l ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l)) : 0; near = Math.hypot(px - a.x - dx * s, pz - a.z - dz * s) < cell * .75; }
              if (!near) continue;
            } else {
              const sign = Math.sign(area);
              let inside = true;
              for (let k = 0; k < 3 && inside; k++) { const a = v[k], b = v[(k + 1) % 3], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; inside = sign * ((b.x - a.x) * (pz - a.z) - (b.z - a.z) * (px - a.x)) / l >= -slack; }
              if (!inside) continue;
            }
          }
          (isFloor ? floor : blocked)[r * cols + c] = 1;
        }
      }
    }
    let free = '';
    for (let i = 0; i < floor.length; i++) free += floor[i] && !blocked[i] ? '1' : '0';
    return { x0, z0, cell, cols, free };
  }

  /** Descarga un modelo de criatura, se lo enseña al director y lo deja listo para dibujar. */
  ensureCreature(form, immediate = false) {
    if (this.creatures.has(form)) return Promise.resolve(null);
    if (this.loading.has(form)) return this.loading.get(form);
    const task = (async () => {
      const entry = this.art.creature(form);
      if (!entry) throw new Error('no hay modelo para ' + form);
      const buffer = await fetchModel(entry);
      const record = await this.buildCreature(buffer, form, entry.pack === 'cozy-v2');
      this.creatures.set(form, record);
      const reply = this.engine.call('creature', { form, immediate, radius: record.radius }, buffer);
      if (!reply.ok) {
        this.creatures.delete(form);
        throw new Error('modelo no válido (' + form + '): ' + (reply.error?.args?.[0] || reply.error?.code));
      }
      return reply;
    })().finally(() => this.loading.delete(form));
    this.loading.set(form, task);
    return task;
  }

  async buildCreature(buffer, form, crafted) {
    const gltf = await this.loader.parseAsync(buffer, '');
    const materials = this.prepare(gltf.scene, { shadows: true, receive: true, creature: true, crafted });
    const lifts = this.measureGround(gltf);
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const actions = new Map();
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip);
      action.timeScale = 0;          // el tiempo lo marca el director, no el reloj del navegador
      actions.set(clip.name, action);
    }
    let blink = null;
    const blinkClip = gltf.animations.find(clip => clip.name === 'Blink');
    if (blinkClip) {
      const tracks = blinkClip.tracks.filter(track => track.name.startsWith('eye_'));
      if (tracks.length) {
        blink = mixer.clipAction(new THREE.AnimationClip('BlinkEyes', blinkClip.duration, tracks));
        blink.timeScale = 0;
      }
    }
    const box = new THREE.Box3().setFromObject(gltf.scene);
    return { radius: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * .4, form, lifts, lift: 0, root: gltf.scene, mixer, actions, blink, materials, height: Math.max(0.3, box.max.y),
             clips: gltf.animations, current: null, tintRevision: -1 };
  }

  /**
   * Cuánto hay que subir el modelo en cada clip para que apoye en el suelo sin hundirse.
   * Al dormir se deja como viene: el cuerpo se hunde un poco en el colchón.
   */
  measureGround(gltf) {
    const lifts = {}, box = new THREE.Box3(), mixer = new THREE.AnimationMixer(gltf.scene);
    for (const clip of gltf.animations) {
      if (clip.name === 'Sleep' || clip.name === 'Blink') continue;
      const action = mixer.clipAction(clip).play();
      let lowest = 0;
      for (let i = 0; i < 4; i++) {
        mixer.setTime(clip.duration * i / 4);
        gltf.scene.updateMatrixWorld(true);
        lowest = Math.min(lowest, box.setFromObject(gltf.scene, true).min.y);
      }
      if (lowest < -.004) lifts[clip.name] = -lowest;
      action.stop();
    }
    mixer.uncacheRoot(gltf.scene);
    return lifts;
  }

  /** Ajusta lo que se ve al estado que publica el director (forma mostrada, tinte, tamaño). */
  applyStage(stage) {
    if (!stage) return;
    this.stageInfo = stage;
    this.eggVisible = !!stage.egg;
    if (stage.missing) this.onMissing?.(stage.missing);
    const record = stage.form ? this.creatures.get(stage.form) : null;
    if (stage.form && !record && stage.missing !== stage.form) this.onMissing?.(stage.form);
    this.petExpected = !!record;
    this.showEgg(!!stage.egg);
    if (this.shown !== record) {
      if (this.shown) this.petHolder.remove(this.shown.root);
      this.shown = record || null;
      if (record) this.petHolder.add(record.root);
      // Solo se conservan el modelo visible y el que está por llegar.
      for (const [form, other] of this.creatures) {
        if (other !== record && form !== stage.pending && form !== stage.missing) { dispose(other.root); this.creatures.delete(form); }
      }
    }
    if (record && record.tintRevision !== stage.revision) {
      record.tintRevision = stage.revision;
      for (const material of record.materials) {
        const role = roleOf(material.name), color = stage.tint[role];
        // El pelaje de Cozy V2 trae su degradado: se desplaza el tono sin taparlo.
        if (role.startsWith('Coat')) { const of = role === 'CoatSoft' ? 'Soft' : 'Skin'; this.tintCoat?.(THREE, material, stage.tint[of], stage.reference[of]); }
        else if (color && material.color) material.color.setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace);
      }
    }
  }

  /** Huevo: se dibuja en la cama si el paquete de arte trae el objeto `egg`. Al nacer, se abre antes de irse. */
  async showEgg(on) {
    if (this.eggOn === on) return;
    this.eggOn = on;
    if (!on) {
      if (this.egg?.actions.Hatch && this.shown === null && this.petExpected) { this.playEgg('Hatch'); this.egg.until = 3.2; this.egg.opening = 1.7; }
      else this.dropEgg();
      return;
    }
    this.dropEgg();
    const entry = this.art.prop('egg');
    if (!entry) return;
    try {
      const gltf = await this.loader.parseAsync(await fetchModel(entry), '');
      if (!this.eggOn) return dispose(gltf.scene);
      this.prepare(gltf.scene, { crafted: true });
      const mixer = new THREE.AnimationMixer(gltf.scene), actions = {};
      for (const clip of gltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
        if (clip.name !== 'Idle') { actions[clip.name].setLoop(THREE.LoopOnce); actions[clip.name].clampWhenFinished = clip.name === 'Hatch'; }
      }
      this.egg = { root: gltf.scene, mixer, actions, until: Infinity, opening: 0 };
      mixer.addEventListener('finished', ({ action }) => { if (action !== actions.Hatch) actions.Idle?.reset().fadeIn(.2).play(); });
      actions.Idle?.play();
      this.scene.add(gltf.scene);
      this.placeEgg();
    } catch (error) { console.error(error); }
  }

  /** `Warm` al darle calor, `Wiggle` cuando falta poco y `Hatch` una sola vez, al nacer. */
  playEgg(name) {
    const egg = this.egg, action = egg?.actions[name];
    if (!action || egg.until < Infinity || action.isRunning()) return;
    for (const other of Object.values(egg.actions)) if (other !== action) other.fadeOut(.15);
    action.reset().setEffectiveWeight(1).fadeIn(.15).play();
  }

  dropEgg() {
    if (!this.egg) return;
    this.scene.remove(this.egg.root);
    dispose(this.egg.root);
    this.egg = null;
  }

  placeEgg() {
    const bed = this.world?.root.getObjectByName('anchor_bed');
    if (this.egg && bed) bed.getWorldPosition(this.egg.root.position);
  }

  useCoatTint(tint) { this.tintCoat = tint; }
  useMotes(create, still) {
    const before = new Set(this.scene.children);
    this.motes = create(THREE, this.scene, { reducedMotion: still, maxParticles: 60 });
    // Motas redondas y suaves en lugar de los cuadrados que dibuja WebGL por defecto.
    for (const node of this.scene.children) if (!before.has(node) && node.isPoints) { node.material.map = softDot([[0, '#fff'], [.45, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]); node.material.needsUpdate = true; }
    this.applyMotes();
  }

  /** Partículas decorativas (polen, luciérnagas, hojas). No representan el tiempo: el juego no tiene meteorología. */
  setMotes(motes) { this.moteKinds = motes || {}; this.applyMotes(); }
  applyMotes() {
    const dark = this.lighting.phase === 'night' || this.lighting.phase === 'dusk';
    this.motes?.set(document.body.classList.contains('still') ? 'clear' : this.moteKinds?.[dark ? 'night' : 'day'] || 'clear', { indoors: this.place !== 'garden', intensity: this.place === 'garden' ? 1 : .55 });
  }

  setLighting(phase, lampOn) {
    this.lighting = { phase, lampOn };
    this.applyLighting();
  }

  /** Tinte de luz del bioma (data/biomes.json). */
  setTint(tint, sky) { this.tint = tint || [1, 1, 1]; this.skyColor = sky || this.skyColor; this.applyLighting(); }

  applyLighting() {
    const [r, g, b] = this.tint;
    const tinted = c => [c[0] * r, c[1] * g, c[2] * b];
    const { phase, lampOn } = this.lighting;
    const lit = lampOn || this.place === 'garden';
    // Cozy V2 está pintado para una luz de relleno más alta, la de su visor (`ArtDirectionV2/preview.html`). Su jardín, de noche, a la luz de la luna.
    const crafted = !!this.world?.crafted;
    const look = LIGHTS[phase === 'night' && lit && !(crafted && this.place === 'garden') ? 'nightLit' : phase] || LIGHTS.day;
    this.key.color.setRGB(...tinted(look.key));
    this.key.intensity = look.keyPower;
    this.fill.color.setRGB(...tinted(look.sky));
    this.fill.groundColor.setRGB(...look.ground);
    this.fill.intensity = look.fill * (crafted ? 2 : 1);
    this.scene.environmentIntensity = look.env * (crafted ? 1.6 : 1);
    const dark = phase === 'night' || phase === 'dusk';
    const glow = dark ? (lit ? 1.6 : 0.05) : 0.5;
    for (const item of this.world?.glow || []) item.material.emissiveIntensity = item.base * glow;
    const paint = SKIES[phase] || SKIES.day, own = new THREE.Color(this.skyColor), mix = ([color, amount]) => own.clone().lerp(new THREE.Color(color), amount);
    const top = mix(paint.top), low = mix(paint.low), at = this.dome.geometry.attributes, color = new THREE.Color();
    for (let i = 0; i < at.position.count; i++) color.copy(low).lerp(top, Math.min(1, Math.max(0, at.position.getY(i) / 45) * 4)).toArray(at.color.array, i * 3);
    at.color.needsUpdate = true;
    // Bruma ligera en el jardín: el borde del terreno se funde con el horizonte.
    this.scene.fog = this.place === 'garden' && crafted ? new THREE.Fog(low, 9.5, 17) : null;
    this.stars.visible = phase === 'night';
    // Farol: luz cálida de verdad, que sigue al interruptor. De día, con la lámpara encendida, apenas acompaña.
    const lamp = crafted && this.place !== 'garden' && this.world.lamp;
    this.lantern.intensity = !lamp || !lampOn ? 0 : dark ? 9 : 5;
    if (lamp) this.lantern.position.copy(lamp);
    this.applyMotes();
  }

  tick(time) {
    const dt = this.paused ? 0 : Math.min(0.05, Math.max(0, (time - (this.last ?? time)) / 1000));
    this.last = time;
    const f = this.engine.frame(dt);
    if (!f) return;
    const visible = f[1] > 0 && !!this.shown && !this.preview;
    // Mientras está en el refugio no se la ve en casa.
    if (this.egg) {
      this.egg.mixer.update(dt);
      this.egg.opening -= dt;
      this.egg.until -= dt;
      if (this.egg.until <= 0) this.dropEgg();
    }
    this.petHolder.visible = visible && !this.away && !(this.egg?.opening > 0);
    if (this.shown && f[1] > 0) {
      this.petHolder.position.set(f[2], f[3], f[4]);
      this.petHolder.rotation.y = f[5];
      this.petHolder.scale.setScalar(f[6]);
      this.follow(this.shown, this.clipNames[f[7]], f[8], f[15] > 0, this.clipNames[f[10]], f[11], dt);
    }
    // El huevo late bajo la manta: luz cálida en la cama hasta que nace.
    const bed = this.eggVisible && this.world?.root.getObjectByName('anchor_bed');
    this.ember.visible = !!bed;
    if (bed) {
      bed.getWorldPosition(this.ember.position);
      this.ember.position.y += .1;
      this.ember.position.z += .3;
      const beat = .5 + .5 * Math.sin(time / 620);
      this.ember.scale.setScalar(1.3 + beat * .3);
      // Con huevo de verdad la luz solo acompaña: no debe quemar la cáscara.
      this.ember.material.opacity = (this.egg ? .1 : .3) + beat * (this.egg ? .12 : .3);
    }
    this.motes?.update(dt);
    this.sky.position.copy(this.camera.position);
    if (this.world && this.world.duration > 0) this.world.mixer.setTime(f[9] % this.world.duration);
    if (f[0] !== this.revision || f[14] > 0 !== this.missingFlag) {
      this.revision = f[0];
      this.missingFlag = f[14] > 0;
      this.applyStage(this.engine.call('poll').stage);
    }
    if (f[12] !== this.signalCount) {
      this.signalCount = f[12];
      const stage = this.engine.call('poll').stage;
      if (stage.signals.length) this.onSignals?.(stage.signals);
    }
    if (this.preview) {
      this.preview.mixer.update(dt);
      this.focus.lerp(this.preview.target, Math.min(1, dt * 4));
    } else {
      this.focus.set(f[16], f[17], f[18]);
    }
    if (time > this.swingCheck) { this.swingCheck = time + 350; this.swingGoal = this.preview ? 0 : this.clearView(); }
    this.swing += (this.swingGoal - this.swing) * Math.min(1, dt * 2.2);
    const turn = this.orbit + this.swing, c = Math.cos(turn), s = Math.sin(turn), o = this.offset.clone().multiplyScalar(this.zoom);
    this.camera.position.set(this.focus.x + o.x * c + o.z * s, this.focus.y + o.y, this.focus.z - o.x * s + o.z * c);
    this.camera.lookAt(this.focus);
    this.sink += (this.sinkGoal - this.sink) * Math.min(1, dt * 5);
    if (Math.abs(this.sink) > .5) this.camera.setViewOffset(innerWidth, innerHeight, 0, -this.sink, innerWidth, innerHeight);
    else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    this.key.target.position.copy(this.focus);
    this.key.position.set(this.focus.x - 4.5, this.focus.y + 8, this.focus.z + 5.5);
    if (!this.covered) this.renderer.render(this.scene, this.camera);
    this.frames += 1;
    if (time - this.fpsFrom >= 1000) {
      this.stats.fps = Math.round(this.frames * 1000 / (time - this.fpsFrom));
      this.stats.calls = this.renderer.info.render.calls;
      this.stats.triangles = this.renderer.info.render.triangles;
      this.frames = 0;
      this.fpsFrom = time;
    }
  }

  /** Reproduce exactamente el clip y el instante que marca el director, con una transición corta entre clips. */
  follow(record, clip, time, loops, overlay, overlayTime, dt) {
    const action = record.actions.get(clip);
    if (action && record.current !== action) {
      action.reset();
      action.timeScale = 0;
      action.setEffectiveWeight(1);
      action.play();
      if (record.current) { record.current.fadeOut(0.18); action.fadeIn(0.18); }
      record.current = action;
    }
    if (record.current) {
      const duration = record.current.getClip().duration;
      record.current.time = loops ? time % Math.max(duration, 1e-3) : Math.min(time, Math.max(0, duration - 1e-3));
    }
    if (record.blink) {
      if (overlay === 'Blink') {
        // Con timeScale 0, isRunning() es siempre falso: se lleva la cuenta aparte.
        if (!record.blinking) { record.blinking = true; record.blink.reset().play(); }
        record.blink.timeScale = 0;
        record.blink.setEffectiveWeight(40);   // manda sobre los ojos del clip de fondo
        record.blink.time = overlayTime;
      } else if (record.blinking) {
        record.blinking = false;
        record.blink.stop();
      }
    }
    record.mixer.update(dt);
    record.lift += ((record.lifts[clip] || 0) - record.lift) * Math.min(1, dt * 10);
    record.root.position.y = record.lift;
  }

  /** Giro más pequeño con el que la criatura se ve entera desde la cámara. */
  clearView() {
    if (!this.world || !this.shown || !this.petHolder.visible) return 0;
    const height = this.shown.height * this.petHolder.scale.y, o = this.offset.clone().multiplyScalar(this.zoom);
    const eye = new THREE.Vector3(), target = new THREE.Vector3(), way = new THREE.Vector3();
    let best = this.swingGoal, bestCost = Infinity;
    for (const swing of [0, .25, -.25, .5, -.5, .75, -.75, 1, -1]) {
      const turn = this.orbit + swing, c = Math.cos(turn), s = Math.sin(turn);
      eye.set(this.focus.x + o.x * c + o.z * s, this.focus.y + o.y, this.focus.z - o.x * s + o.z * c);
      let cost = Math.abs(swing) * .4 + Math.abs(swing - this.swingGoal) * .25;
      if (cost >= bestCost) continue;
      for (const level of [.2, .5, .85]) {
        target.copy(this.petHolder.position);
        target.y += height * level;
        way.copy(target).sub(eye);
        const distance = way.length();
        this.raycaster.set(eye, way.divideScalar(distance));
        this.raycaster.far = distance - .35;
        if (this.raycaster.intersectObjects(this.world.solid, false).length) cost += 1;
      }
      this.raycaster.far = Infinity;
      if (cost < bestCost) { bestCost = cost; best = swing; }
    }
    return best;
  }

  /** Qué hay bajo el dedo: la criatura o un punto del escenario (que el director traduce a cama, comida…). */
  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const point = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(point, this.camera);
    if (this.petHolder.visible && this.raycaster.intersectObject(this.petHolder, true).length) return 'pet';
    let hit = this.raycaster.intersectObject(this.worldHolder, true)[0]?.point;
    if (!hit) {
      hit = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12), hit)) return 'floor';
    }
    return this.engine.call('tap', { x: hit.x, z: hit.z }).extra.tap;
  }

  /** Punto de la pantalla sobre la cabeza de la criatura, para colocar el bocadillo. */
  bubbleAnchor() {
    if (!this.petHolder.visible || !this.shown) return null;
    const top = this.petHolder.position.clone();
    top.y += this.shown.height * this.petHolder.scale.y + 0.12;
    top.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: (top.x * 0.5 + 0.5) * rect.width, y: (-top.y * 0.5 + 0.5) * rect.height };
  }

  /** Galería de depuración: enseña un modelo cualquiera con el clip elegido, sin tocar la partida. */
  async showPreview(form, clip) {
    if (!this.preview || this.preview.form !== form) {
      const entry = this.art.creature(form);
      const started = performance.now();
      const record = await this.buildCreature(await fetchModel(entry), form, entry.pack === 'cozy-v2');
      this.hidePreview();
      record.loadMs = performance.now() - started;
      record.target = new THREE.Vector3(this.focus.x, this.focus.y, this.focus.z);
      record.root.position.set(record.target.x, Math.max(0.12, record.target.y - 0.42), record.target.z);
      record.root.rotation.y = 0.32;
      this.scene.add(record.root);
      this.preview = record;
    }
    for (const action of this.preview.actions.values()) action.stop();
    const action = this.preview.actions.get(clip);
    if (action) { action.reset(); action.timeScale = 1; action.setEffectiveWeight(1); action.play(); }
    let triangles = 0;
    this.preview.root.traverse(node => { if (node.isMesh) triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3; });
    return { clips: this.preview.clips.map(item => item.name), triangles: Math.round(triangles), loadMs: this.preview.loadMs };
  }

  hidePreview() {
    if (!this.preview) return;
    this.scene.remove(this.preview.root);
    dispose(this.preview.root);
    this.preview = null;
  }

  setOrbit(delta) { this.orbit = Math.max(-0.7, Math.min(0.7, this.orbit + delta)); }
  setZoom(factor) { this.zoom = Math.max(0.55, Math.min(3.2, this.zoom * factor)); }
}

/** Retratos de criaturas con los modelos reales, sobre fondo transparente. Un único contexto WebGL que se libera al acabar. */
export async function portraits(art, forms, size = 420) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .1, 40);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .6;
  const key = new THREE.DirectionalLight(0xffe2b8, 2.6);
  key.position.set(-3, 5, 4);
  scene.add(key, new THREE.HemisphereLight(0xfff4dc, 0x8a7a55, .8));
  const out = {};
  try {
    for (const form of forms) {
      const gltf = await new GLTFLoader().parseAsync(await fetchModel(art.creature(form)), '');
      const mixer = new THREE.AnimationMixer(gltf.scene), idle = gltf.animations.find(clip => clip.name === 'Idle');
      if (idle) { mixer.clipAction(idle).play(); mixer.update(.01); }
      gltf.scene.rotation.y = .28;
      scene.add(gltf.scene);
      const box = new THREE.Box3().setFromObject(gltf.scene), center = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
      const distance = Math.max(extent.y, extent.x) * .53 / Math.tan(THREE.MathUtils.degToRad(12)) + extent.z * .4;
      camera.position.set(center.x, center.y + distance * .16, center.z + distance);
      camera.lookAt(center);
      renderer.render(scene, camera);
      out[form] = canvas.toDataURL('image/png');
      scene.remove(gltf.scene);
      dispose(gltf.scene);
    }
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
  return out;
}
