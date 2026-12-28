// El cine de la presentación: un valle de islas sobre las nubes, una luz que lo recorre y la entrada, sin cortes, en el hogar elegido.
// Todo es la misma escena 3D del juego. Aquí se decide por dónde va la cámara; qué hogar, linaje o nombre se elige lo guarda el motor.
import * as THREE from '../vendor/three.module.min.js';
import { fetchModel } from './models.js';
import { dressValley, worldUniforms } from './world.js';
import { Sprites } from './fx.js';
import { paint, FOV, HALF as SLIM } from './paint.js';
import { edgeTone } from './screen.js';

const RING = 9, STEP = Math.PI / 4, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, smooth = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, rand = (a, b) => a + Math.random() * (b - a);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** El nido del centro del valle, algo más alto que las islas. */
const NEST = V(0, 1.7, -RING), EGG = V(0, 1.99, -RING);

// Las cuatro horas del valle: horizonte, cielo alto, luz, sombra, farolillos, brillo y de dónde viene el sol.
const HOURS = [
  { low: '#ffdcc0', high: '#f4a6b4', light: '#fff0dc', shade: '#d6b3c4', lamp: .35, glow: .6, sun: [-9, 7, 8], star: 0 },
  { low: '#e4f6f2', high: '#86cdec', light: '#fffaf0', shade: '#cfc3d6', lamp: .04, glow: .3, sun: [-6, 13, 8], star: 0 },
  { low: '#ffb48c', high: '#9a72b4', light: '#ffd2ac', shade: '#b688a8', lamp: .85, glow: 1.1, sun: [9, 7, 8], star: .15 },
  { low: '#5c66ac', high: '#1f2862', light: '#a9abe2', shade: '#6f73b8', lamp: 1.5, glow: 1.5, sun: [6, 12, 8], star: 1 },
].map(h => ({ ...h, low: new THREE.Color(h.low), high: new THREE.Color(h.high), light: new THREE.Color(h.light), shade: new THREE.Color(h.shade), sun: V(...h.sun) }));
/** A qué hora luce más cada hogar en el valle. */
const BEST = { mistwood: 1, dewmeadow: 1, pearlcove: 1, starlitgrove: 2.75, cloudisles: 4.35, amberwood: 1.55, snowlantern: 1, crystaloasis: 1.2 };

// ---------- Cielo, nubes y luz ----------
function buildSky() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uStar: { value: 0 }, uTime: { value: 0 }, uSun: { value: V(0, .1, -1) }, uSunTone: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vDir; void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); vDir = transpose(mat3(viewMatrix)) * (v.xyz / v.w); gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uLow; uniform vec3 uHigh; uniform float uStar; uniform float uTime; uniform vec3 uSun; uniform vec3 uSunTone;
      void main() { vec3 d = normalize(vDir); float e = d.y; vec3 c = mix(uLow, uHigh, smoothstep(-.12, .42, e)), warm = pow(uSunTone, vec3(1. / 2.2)); float s = max(0., dot(d, normalize(uSun)));
        c = mix(c, warm, smoothstep(.90, 1., s) * .55); c = mix(c, vec3(1., .98, .9), smoothstep(.9945, .9955, s));
        if (uStar > .01) { vec2 q = vec2(atan(d.x, -d.z) * 26., e * 30.), g = floor(q), f = fract(q) - .5; float h = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5453), k = fract(h * 57.3); vec2 o = (vec2(fract(h * 13.7), fract(h * 71.9)) - .5) * .6; float r = length(f - o); c += vec3(1., .96, .82) * smoothstep(.10 + .08 * k, .02, r) * step(.70, h) * smoothstep(-.10, .12, e) * uStar * (.6 + .4 * sin(uTime * (1. + 2. * k) + h * 40.)); }
        gl_FragColor = vec4(c, 1.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = -20; return mesh;
}
/** Mar de nubes: racimos de bolas que derivan despacio y se pierden en el horizonte. */
function buildClouds(uniforms) {
  const ball = new THREE.SphereGeometry(1, 13, 9), g = new THREE.InstancedBufferGeometry(); g.index = ball.index; for (const name of ['position', 'normal']) g.setAttribute(name, ball.attributes[name]);
  const at = [], puff = []; let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cloud = (x, y, z, size, speed, n) => { for (let i = 0; i < n; i++) { const u = (i / (n - 1) - .5) * 2, big = size * (1 - .5 * Math.abs(u)) * (.75 + .4 * r()); at.push(x, y, z, speed); puff.push(u * size * 1.7 + (r() - .5) * size * .4, (r() - .3) * size * .3, (r() - .5) * size * .9, big); } };
  for (let i = 0; i < 58; i++) cloud(mix(-30, 30, (i * .618034) % 1), -4.7 - r() * .9, mix(5, -38, (i * .754878) % 1), 1.5 + r() * 1.3, .10 + r() * .08, 6);
  for (let i = 0; i < 9; i++) cloud(mix(-26, 26, (i * .618034 + .2) % 1), 3.4 + r() * 5, mix(-21, -34, r()), .9 + r() * .8, .16 + r() * .12, 5);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('puff', new THREE.InstancedBufferAttribute(new Float32Array(puff), 4)); g.instanceCount = at.length / 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ toneMapped: false, uniforms: { uTime: uniforms.uTime, uLight: paint.uLight, uShade: paint.uShade, uLow: { value: new THREE.Color() }, uSun: { value: V(0, 1, 0) } },
    vertexShader: `attribute vec4 at; attribute vec4 puff; uniform float uTime; varying vec3 vN; varying vec3 vP;
      void main() { vec3 c = at.xyz; c.x = mod(c.x + uTime * at.w + 32., 64.) - 32.; vN = normal; vP = c + puff.xyz + position * puff.w * vec3(1., .82, 1.) * (1. + .03 * sin(uTime * .6 + puff.x * 3.)); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `varying vec3 vN; varying vec3 vP; uniform vec3 uLight; uniform vec3 uShade; uniform vec3 uLow; uniform vec3 uSun;
      void main() { vec3 n = normalize(vN), sunny = pow(uLight, vec3(1. / 2.2)), dim = pow(uShade, vec3(1. / 2.2)); float lit = smoothstep(-.10, .12, dot(n, normalize(uSun))); vec3 c = mix(mix(dim, uLow, .55), mix(sunny, vec3(1.), .35) * vec3(1., .995, .985), lit); c = mix(c, uLow, smoothstep(.15, -.75, n.y) * .75);
        c = mix(c, uLow, max(smoothstep(12., 30., length(vP.xz - vec2(0., -8.))), smoothstep(-24., -40., vP.z)) * .95); gl_FragColor = vec4(c, 1.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = -1; return mesh;
}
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

/** Las ocho islas, el nido y su cielo. Escena propia: no toca la parcela. */
class Valley {
  constructor(stage) {
    this.stage = stage; this.scene = new THREE.Scene(); this.uniforms = worldUniforms(); this.uniforms.uHome.value.set(-99, 0, 0, 0); this.uniforms.uCloud.value = .5;
    this.sun = new THREE.DirectionalLight(0xffffff, 2.7); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 46 }); Object.assign(this.sun.shadow, { bias: -.0006, normalBias: .05, radius: 3 });
    this.sky = buildSky(); this.clouds = buildClouds(this.uniforms); this.spark = buildSpark(); this.sprites = new Sprites(this.scene, 260);
    this.scene.add(this.sun, this.sun.target, this.sky, this.clouds, this.spark); this.isles = []; this.egg = null; this.hour = .02; this.low = new THREE.Color(HOURS[0].low); this.high = new THREE.Color(HOURS[0].high); this.turnGoal = [0, 0, 0, 0]; this.snowGoal = 0; this.tone = null; this.toneBy = 0; this.phi = STEP / 2; this.focus = 0;
  }
  async load() {
    const { art, loader } = this.stage, entry = art.prop('valley'); if (!entry) throw new Error('falta el valle');
    const [model, egg] = await Promise.all([fetchModel(entry).then(buffer => loader.parseAsync(buffer, '')), this.stage.buildEgg().catch(error => { console.error(error); return null; })]);
    this.isles = dressValley(model, this.uniforms); this.byName = Object.fromEntries(this.isles.map(isle => [isle.name, isle])); this.ring = this.isles.filter(isle => isle.name !== 'nest'); this.nest = this.byName.nest;
    for (const isle of this.isles) this.scene.add(isle.root);
    if (egg) { this.egg = egg; egg.root.scale.setScalar(1.35); this.scene.add(egg.root); }
  }
  /** Las horas solo corren hacia delante, salvo un paso corto. */
  clockTo(goal, dt, rate) { let d = ((goal - this.hour) % 4 + 4) % 4; if (d > 3.3) d -= 4; this.hour = (this.hour + clamp(d, -rate * dt, rate * dt) + 4) % 4; }
  update(dt, time, order) {
    const { uniforms: u, stage } = this; u.uTime.value = time; u.uWind.value = 1.1;
    this.clockTo(order.hour, dt, order.pace ?? .9);
    const i = Math.floor(this.hour) % 4, k = smooth(this.hour - Math.floor(this.hour)), a = HOURS[i], b = HOURS[(i + 1) % 4], at = name => mix(a[name], b[name], k);
    paint.uLight.value.copy(a.light).lerp(b.light, k); paint.uShade.value.copy(a.shade).lerp(b.shade, k); this.sun.position.copy(a.sun).lerp(b.sun, k);
    this.toneBy += ((order.tone ? .5 : 0) - this.toneBy) * Math.min(1, dt * 2.2); if (order.tone) (this.tone ??= new THREE.Color(order.tone)).lerp(this.toneTo = new THREE.Color(order.tone), Math.min(1, dt * 3));
    this.low.copy(a.low).lerp(b.low, k); this.high.copy(a.high).lerp(b.high, k); if (this.tone) { const dark = at('star'); this.low.lerp(this.tone, this.toneBy * (1 - .6 * dark)); this.high.lerp(this.tone, this.toneBy * .3 * (1 - .6 * dark)); }
    u.uSky.value.copy(this.low).convertLinearToSRGB(); u.uLamp.value = paint.uLampOn.value = at('lamp'); u.uGlow.value = at('glow'); u.uPane.value.copy(this.high).lerp(new THREE.Color('#ffffff'), .35); u.uPaneLow.value.copy(this.low);
    const s = this.sky.material.uniforms; s.uLow.value.copy(u.uSky.value); s.uHigh.value.copy(this.high).convertLinearToSRGB(); s.uStar.value = at('star'); s.uTime.value = time; s.uSun.value.set(-this.sun.position.x * .05, .10 + .16 * Math.sin(this.hour * Math.PI / 2), -1); s.uSunTone.value.copy(paint.uLight.value);
    this.clouds.material.uniforms.uLow.value.copy(u.uSky.value); this.clouds.material.uniforms.uSun.value.copy(this.sun.position); edgeTone('#' + this.low.getHexString());
    // Estaciones.
    ['x', 'y', 'z', 'w'].forEach((axis, n) => { u.uTurn.value[axis] += ((order.turn?.[n] ?? 0) - u.uTurn.value[axis]) * Math.min(1, dt * 2.4); }); u.uSnow.value += ((order.turn?.[3] ?? 0) * .8 - u.uSnow.value) * Math.min(1, dt * 1.6);
    // El anillo.
    const lift = this.focus += ((order.focus ? 1 : 0) - this.focus) * Math.min(1, dt * 3);
    (this.ring || []).forEach((isle, n) => {
      const angle = n * STEP + this.phi, front = clamp((Math.cos(angle) - .86) / .14) * lift; isle.root.position.set(Math.sin(angle) * RING, Math.sin(time * .7 + n * 1.9) * .13 + front * .25, Math.cos(angle) * RING - RING); isle.root.rotation.set(Math.sin(time * .5 + n) * .012, angle, Math.cos(time * .43 + n * 2) * .012); isle.root.scale.setScalar(1 + front * .05);
      const ink = isle.root.position.z > -10.5; for (const line of isle.inks) line.visible = ink;
    });
    if (this.nest) { const y = Math.sin(time * .6) * .08; this.nest.root.position.copy(NEST).setY(NEST.y + y); if (this.egg) this.egg.root.position.copy(EGG).setY(EGG.y + y); }
    // La sombra sigue a lo que se mira: la isla de delante o el nido.
    const look = order.nest ? NEST : V(0, 0, 0); this.sun.target.position.lerp(look, Math.min(1, dt * 3)); this.sun.position.multiplyScalar(1.3).add(this.sun.target.position); this.sun.target.updateMatrixWorld();
    this.sprites.uniforms.uScale.value = stage.fx.sprites.uniforms.uScale.value; this.sprites.update(dt);
    if (Math.random() < dt * 5) this.sprites.add(order.turn?.[3] > .5 ? 'flake' : order.turn?.[2] > .5 ? 'leaf' : order.turn?.[0] > .5 ? 'petal' : 'sparkle', rand(-5, 5), rand(1, 5), rand(-4, 3), { vx: rand(.1, .5), vy: order.turn ? rand(-.6, -.25) : rand(-.05, .12), size: rand(.07, .14), life: rand(2, 3.6), sway: .4, spin: rand(-1, 1), alpha: .85, color: order.turn?.[3] > .5 ? '#ffffff' : order.turn?.[2] > .5 ? ['#f0a043', '#d9632c', '#e8c04a'][Math.floor(rand(0, 3))] : order.turn?.[0] > .5 ? '#ffc3d3' : '#fff3c4', pop: .4 });
    if (this.egg) { this.egg.mixer.update(dt); this.egg.warmth = Math.max(order.lit ? .55 + .25 * Math.sin(time * 2.2) : 0, (this.egg.warmth || 0) - dt * .5); this.egg.material.emissiveIntensity += (.03 + this.egg.warmth * .55 - this.egg.material.emissiveIntensity) * Math.min(1, dt * 4); }
  }
  warm() { const action = this.egg?.actions.Warm; if (!action) return; action.reset().setEffectiveWeight(1).fadeIn(.15).play(); for (let i = 0; i < 26; i++) this.sprites.add(i % 3 ? 'sparkle' : 'heart', EGG.x + rand(-.4, .4), EGG.y + rand(.1, .7), EGG.z + rand(-.2, .4), { vx: rand(-.4, .4), vy: rand(.2, .8), size: rand(.09, .2), life: rand(.9, 1.8), age: -Math.random() * .5, color: ['#ffe9a8', '#fff6dc', '#ffc9b8'][i % 3], pop: .25, fade: .6 }); }
  drop() {
    this.scene.traverse(node => { if (!node.isMesh && !node.isPoints && !node.isSprite) return; if (!node.isSprite) node.geometry.dispose(); for (const material of [].concat(node.material)) { material.map?.dispose(); material.dispose(); } });
    this.sun.shadow.map?.dispose(); this.sprites.uniforms.uAtlas.value.dispose?.(); this.sun.dispose();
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
const SHOTS = {
  cover: t => ({ at: [0, .55, -3.4], yaw: Math.sin(t * .11) * .16, pitch: .34, span: 8.9, tall: 7.2 }),
  valley: (t, c) => { const p = c.sparkAt; return { at: [p.x * .45, .9 + (p.y - 1.5) * .3, -1.1 + (p.z + 1) * .2], yaw: Math.sin(t * .23) * .22, pitch: .46 + .06 * Math.sin(t * .31), span: 7.6 - Math.min(1, t / 9) * .8, tall: 6 }; },
  nest: t => ({ at: [0, 2.16, -RING], yaw: -.34 + Math.min(1, t / 14) * .5, pitch: .50 - Math.min(1, t / 10) * .12, span: 3.0 - smooth(t / 9) * .7, tall: 2.3 }),
  above: t => ({ at: [0, 0, -7.4], yaw: Math.sin(t * .15) * .12, pitch: .74, span: 15.5, tall: 17 }),
  isle: t => ({ at: [0, .34, .1], yaw: Math.sin(t * .35) * .10, pitch: .42, span: 7.3, tall: 6.1 }),
  dive: t => ({ at: [0, .7, 0], yaw: 0, pitch: .44 + .3 * smooth(t / 1.2), span: Math.max(.9, 6.2 - 5.6 * clamp(t / 1.05) ** 2), tall: Math.max(.8, 4.8 - 4.2 * clamp(t / 1.05) ** 2) }),
  cast: (t, c) => { const k = 1 - Math.exp(-t * 1.1), p = c.spot; return { at: [p.x, mix(1.6, .40, k), p.z + mix(-3, .1, k)], yaw: c.yaw + mix(-.5, 0, k), pitch: mix(1.08, .46, k), span: mix(13, 3.25, k), tall: mix(11, 1.6, k) }; },
  name: (t, c) => { const p = c.lead?.at || c.spot; return { at: [p.x, .42, p.z], yaw: c.yaw + Math.sin(t * .4) * .10, pitch: .42, span: 1.9, tall: 1.3 }; },
  dusk: (t, c) => ({ at: [c.spot.x * .3, .4, 1.5], yaw: Math.sin(t * .17) * .2, pitch: .66, span: c.stage.house.width * 2 + 1.6, tall: 9 }),
  egg: (t, c) => { const p = c.bed, k = smooth((t - 1.1) / 2.6), from = c.lead?.home || c.spot; return { at: [mix(from.x, p.x, k), mix(.5, p.y + .22, k), mix(from.z, p.z, k)], yaw: mix(c.yaw + .12, 0, k), pitch: mix(.52, .62, k), span: mix(4.6, 2.5, k) - .35 * smooth((t - 4) / 6), tall: mix(4, 1.7, k) }; },
};
const LOT = new Set(['cast', 'name', 'dusk', 'egg']), PHASE = { cast: 'day', name: 'day', dusk: 'dusk', egg: 'dusk' };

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
        this.set = this.failed ? this.set || 'valley' : 'lot'; if (this.set === 'lot') { this.findSpot(); this.stage.applyLighting(true); this.cam = null; }
      } else if (!lot && this.set !== 'valley') {
        await this.veil.to(0, this.set ? fast ? .01 : .8 : .01); if (this.token !== token) return;
        if (!this.valley) { const valley = this.valley = new Valley(this.stage); try { await valley.load(); } catch (error) { console.error(error); this.failed = true; } if (this.token !== token && this.over) return; }
        this.empty(); this.set = 'valley'; this.cam = null;
      }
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
  drag(dx) { if (!this.valley || this.shot !== 'isle') return; const by = dx / Math.max(320, this.stage.size.width * this.room.w) * 1.05; this.valley.phi += by; this.spin = mix(this.spin, by, .5); this.phiGoal = null; }
  /** Suelta el valle: se para en la isla más cercana, contando el impulso. */
  release() { if (this.phiGoal !== null || !this.valley) return this.index; const n = Math.round(-(this.valley.phi + this.spin * 9) / STEP), before = this.index; this.spin = 0; this.index = ((n % 8) + 8) % 8; this.phiGoal = -n * STEP; if (Math.abs(this.phiGoal - this.valley.phi) > STEP * 1.4 && this.index === before) this.phiGoal = this.valley.phi + wrap(this.phiGoal - this.valley.phi); return this.index; }

  // ---------- Las crías ----------
  /** Un claro del jardín donde quepan las tres. De los mejores se elige, con rayos hacia la cámara, el sitio y el ángulo en que nada las tape. */
  findSpot() {
    const g = this.stage.houseGround || this.stage.walkable(), open = (x, z) => { const c = Math.round((x - g.x0) / g.cell), r = Math.round((z - g.z0) / g.cell); return c >= 0 && c < g.cols && g.free[r * g.cols + c] === '1'; }, list = [];
    for (const yaw of [0, -.4, .4]) for (let z = 2.4; z < 7; z += .3) for (let x = -3.6; x <= 3.61; x += .3) {
      let far = Math.abs(x) * .5 + Math.abs(z - 4) * .6 + Math.abs(yaw) * 2.5; const c = Math.cos(yaw), s = Math.sin(yaw);
      for (let u = -1.2; u <= 1.21; u += .2) for (let v = -.3; v <= .71; v += .2) if (!open(x + u * c + v * s, z - u * s + v * c)) far += Math.abs(u) < 1.05 && v < .5 ? 1.6 : .5;
      list.push({ x, z, yaw, far });
    }
    // Lo que se ve de la parcela entre el jardín y la cámara, en puntos sueltos: con eso se sabe qué quedaría delante de ellas.
    const dots = [], a = V(0, 0, 0), b = V(0, 0, 0), c3 = V(0, 0, 0), shown = node => { for (; node; node = node.parent) if (!node.visible) return false; return true; }, near = p => p.y > .15 && p.y < 3.4 && p.z > 2 && p.z < 10.5 && Math.abs(p.x) < 6;
    const edge = (p, q) => { const n = Math.min(12, Math.ceil(p.distanceTo(q) / .16)); for (let i = 0; i < n; i++) dots.push(mix(p.x, q.x, i / n), mix(p.y, q.y, i / n), mix(p.z, q.z, i / n)); };
    for (const node of this.stage.world?.solid || []) {
      if (!shown(node)) continue; const { position } = node.geometry.attributes, { index } = node.geometry; if (!index) continue; node.updateWorldMatrix(true, false);
      for (let i = 0; i < index.count; i += 3) { a.fromBufferAttribute(position, index.getX(i)).applyMatrix4(node.matrixWorld); if (!near(a)) continue; b.fromBufferAttribute(position, index.getX(i + 1)).applyMatrix4(node.matrixWorld); c3.fromBufferAttribute(position, index.getX(i + 2)).applyMatrix4(node.matrixWorld); edge(a, b); edge(b, c3); edge(c3, a); }
    }
    let best = null; const seen = new Uint8Array(13 * 5), up = Math.sin(.46), flat = Math.cos(.46);
    for (const spot of list.sort((a, b) => a.far - b.far).slice(0, 90)) {
      if (best && spot.far >= best.far) break; seen.fill(0); let hidden = 0; const c = Math.cos(spot.yaw), s = Math.sin(spot.yaw);
      for (let i = 0; i < dots.length; i += 3) { const x = dots[i] - spot.x, z = dots[i + 2] - spot.z, ahead = (x * s + z * c) / flat; if (ahead < .3 || ahead > 6) continue; const side = x * c - z * s, high = dots[i + 1] - ahead * up; if (Math.abs(side) >= 1.3 || high < .02 || high >= .92) continue; const k = Math.floor((side + 1.3) / .2) * 5 + Math.floor((high - .02) / .18); if (!seen[k]) { seen[k] = 1; hidden++; } }
      spot.far += hidden * .5; if (!best || spot.far < best.far) best = spot;
    }
    this.spot.set(best.x, .02, best.z); this.yaw = best.yaw; this.bed.copy(this.stage.fx.anchor.bed || this.bed);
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
  toEgg() { const from = this.lead?.at || this.spot; this.flight = { t: 0, from: V(from.x, .45, from.z), sent: false }; if (this.lead) { this.lead.play('Happy'); this.lead.leaving = 1.0; } }
  empty() { this.picked = null; this.castToken = null; for (const actor of this.actors) actor.remove(); this.actors = []; this.lead = null; }
  /** Dónde queda en pantalla cada cría: ahí van sus nombres. */
  marks() { const { width, height } = this.stage.size; return this.actors.map(actor => { const p = V(actor.at.x, actor.at.y - .06, actor.at.z + .1).project(this.stage.camera); return { id: actor.id, x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height, shown: actor.grown > .6 && !actor.gone && this.set === 'lot' && this.veil.open > .6 }; }); }
  /** Qué cría hay bajo el dedo. */
  hit(x, y) { const { width, height } = this.stage.size; let best = null; for (const actor of this.actors) { if (!actor.top || actor.gone) continue; const p = V(actor.at.x, (actor.at.y + actor.top.y) / 2, actor.at.z).project(this.stage.camera), d = Math.hypot((p.x + 1) / 2 * width - x, (1 - p.y) / 2 * height - y); if (d < 90 && (!best || d < best.d)) best = { d, id: actor.id }; } return best?.id ?? null; }

  // ---------- Fotograma ----------
  order() {
    const t = this.since, isle = this.valley?.ring?.[this.index];
    switch (this.shot === 'dive' ? 'isle' : this.shot) {
      case 'valley': { const s = t / 4.2 + .15, w = [0, 1, 2, 3].map(i => clamp(1.25 - Math.abs(((s - i + 6) % 4) - 2) * 1.25)); return { hour: (.55 + t * .30) % 4, pace: 1.2, turn: w, spark: true }; }
      case 'nest': return { hour: 2.85, pace: 1.3, nest: true, spark: this.landing < 1, lit: this.landing >= 1 };
      case 'above': return { hour: .7, pace: 1.0, lit: true };
      case 'isle': return { hour: BEST[isle?.name] ?? 1, pace: 1.6, focus: this.shot === 'isle', tone: isle?.sky, lit: true };
      default: return { hour: .22, pace: .5, spark: true };
    }
  }
  sparkle(dt, time, on, scene, sprites) {
    const spark = this.valley?.spark || (this.ownSpark ??= buildSpark()); if (spark.parent !== scene) scene.add(spark);
    spark.visible = on; if (!on) return; spark.position.copy(this.sparkAt); spark.scale.setScalar(1.15 + .14 * Math.sin(time * 7));
    this.trail += dt * 34; while (this.trail > 1) { this.trail -= 1; const p = this.sparkAt; sprites.add('sparkle', p.x + rand(-.1, .1), p.y + rand(-.1, .1), p.z + rand(-.1, .1), { vx: rand(-.12, .12), vy: rand(-.28, .06), size: rand(.05, .15), life: rand(.6, 1.6), color: ['#ffe08a', '#fff3c9', '#ffd0a0'][Math.floor(rand(0, 3))], pop: .1, fade: .8, spin: rand(-2, 2) }); }
  }
  tick(dt, time) {
    const { stage } = this, { renderer, camera, size } = stage; this.clock += dt; this.since += dt; const t = this.still ? 6 : this.since;
    stage.petHolder.visible = stage.guest.petHolder.visible = false; this.onFrame?.(dt);
    if (this.set === 'valley') this.playValley(dt, t); else if (this.set === 'lot') this.playLot(dt, time);
    // Encuadre: lo que mira queda en el centro de lo que dejan libre los textos.
    const goal = SHOTS[this.shot](t, this); goal.at = V(...goal.at); goal.room = this.room;
    if (this.mixing < 1) this.mixing = Math.min(1, this.mixing + dt / this.takes); const k = smooth(this.mixing), o = this.old, now = this.cam = o && k < 1 ? { at: o.at.clone().lerp(goal.at, k), yaw: mix(o.yaw, goal.yaw, k), pitch: mix(o.pitch, goal.pitch, k), span: Math.exp(mix(Math.log(o.span), Math.log(goal.span), k)), tall: Math.exp(mix(Math.log(o.tall), Math.log(goal.tall), k)) } : goal;
    const r = this.roomNow, quick = this.still ? 1 : Math.min(1, dt * 3.2); for (const key in r) r[key] += (this.room[key] - r[key]) * quick;
    // El valle es un paisaje y se mira con más ángulo; el hogar, igual que en el juego.
    camera.fov = this.set === 'lot' ? FOV : 40; const HALF = this.half = this.set === 'lot' ? SLIM : Math.tan(Math.PI / 9);
    const distance = Math.max(now.span / (2 * HALF * camera.aspect * r.w), now.tall / (2 * HALF * r.h)), flat = Math.cos(now.pitch) * distance, sway = this.still ? 0 : 1;
    camera.position.set(now.at.x + Math.sin(now.yaw) * flat + Math.sin(this.clock * .5) * .012 * distance * sway * .3, now.at.y + Math.sin(now.pitch) * distance + Math.sin(this.clock * .37) * .010 * distance * sway * .3, now.at.z + Math.cos(now.yaw) * flat);
    camera.near = this.set === 'lot' ? distance * .4 : .5; camera.far = distance + 110; camera.lookAt(now.at); this.offset = { x: size.width * (.5 - r.x), y: size.height * (.5 - r.y) }; camera.setViewOffset(size.width, size.height, this.offset.x, this.offset.y, size.width, size.height); camera.updateMatrixWorld(true); this.distance = distance;
    this.beat = (this.beat || 0) + 1; if (this.beat % [2, 3, 4][stage.quality] === 0) renderer.shadowMap.needsUpdate = true;
    if (this.veil.open > 0 || this.veil.goal > 0) { if (this.set === 'valley') stage.drawing.render(this.valley.scene, camera, this.distance); else if (this.set === 'lot') { stage.house.open(now.yaw); stage.drawing.render(stage.scene, camera, distance); } else renderer.clear(); } else renderer.clear();
    this.veil.draw(renderer, dt, size, this.low); stage.measure(time);
  }
  playValley(dt, t) {
    const { valley } = this, order = this.order(); valley.time = (valley.time || 0) + (this.still ? 0 : dt);
    // El valle gira despacio solo; al elegir, va a la isla pedida.
    if (this.shot === 'isle' || this.shot === 'dive') { if (this.phiGoal !== null) valley.phi += (this.phiGoal - valley.phi) * (this.still ? 1 : Math.min(1, dt * 4.2)); }
    else if (this.shot === 'nest') { const gap = (Math.round((valley.phi - STEP / 2) / STEP) + .5) * STEP; valley.phi += (gap - valley.phi) * Math.min(1, dt * 1.2); }
    else if (!this.still) valley.phi -= dt * (this.shot === 'valley' ? .30 : .045);
    // Por dónde va la luz: entre las islas, y al final al huevo.
    const time = valley.time, p = this.sparkAt; let at;
    if (this.shot === 'nest') { this.landing = Math.min(1, (this.landing || 0) + dt / 3.4); const k = smooth(this.landing), turn = this.clock * 2.6, wide = (1 - k) * 1.7; at = V(EGG.x + Math.sin(turn) * wide, EGG.y + .35 + (1 - k) * 1.5, EGG.z + Math.cos(turn) * wide); if (this.landing >= 1 && !this.landed) { this.landed = true; valley.warm(); this.onCue?.('sparkle'); } }
    else { this.landed = false; const deep = this.shot === 'valley' ? 1 : 1.6; at = V(Math.sin(time * .62) * 2.7 * deep, 1.75 + .55 * Math.sin(time * 1.13), .5 + Math.cos(time * .81) * 1.9 - (deep - 1) * 5); }
    p.lerp(at, Math.min(1, dt * (this.shot === 'nest' ? 5 : 2.4)));
    valley.update(dt, time, order); this.sparkle(dt, time, !!order.spark && !!valley.ring, valley.scene, valley.sprites); this.low.copy(valley.uniforms.uSky.value);
  }
  playLot(dt, time) {
    const { stage } = this, dark = stage.lighting.phase !== 'day'; if (stage.egg) stage.tickEgg(dt, time);
    for (const actor of [...this.actors]) {
      if (actor.leaving !== undefined && (actor.leaving -= dt) < 0 && !actor.gone) { actor.gone = true; stage.fx.sparkles(actor.at.x, .5, actor.at.z, 34, .5); this.onCue?.('rise'); }
      if (actor.watch && Math.sin(this.clock * .8 + actor.home.x) > -.3 && actor.watch.top) { (actor.who.gaze.at ??= V(0, 0, 0)).copy(actor.watch.top); actor.who.gaze.until = stage.clock + .2; }
      actor.update(dt); if (actor.done) { this.actors.splice(this.actors.indexOf(actor), 1); actor.remove(); if (this.lead === actor) this.lead = { at: actor.at, home: actor.home, play() {} }; }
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
    if (seamless) { const { size } = stage; stage.focus.copy(cam.at); stage.span = this.distance * 2 * this.half * Math.min(size.width / size.height, .8); stage.tilt = cam.pitch; stage.facing = cam.yaw; stage.turn = 0; stage.orbit = 0; stage.near = 1; stage.careUntil = stage.clock + 2.5; stage.sink = size.height * .03 - this.offset.y; }
    if (stage.asked) stage.setLighting(...stage.asked); else stage.applyLighting(); stage.applyMotes();
  }
}
