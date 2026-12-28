// Cacas, charcos y manchas. Dónde están, qué son y cuándo se quitan lo decide el motor; aquí se dibujan y se limpian con el dedo.
import * as THREE from '../vendor/three.module.min.js';
import { flat, outline } from './paint.js';

const TONES = { firm: ['#8a5a3a', '#a9744c'], soft: ['#a0713c', '#c08f52'], hard: ['#6b4530', '#8a5d42'] };
const hash = text => { let n = 7; for (const c of text) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };

function shape(points, faces, colors) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(faces); g.computeVertexNormals();
  return g;
}
const tint = value => { const c = new THREE.Color(value).convertLinearToSRGB(); return [c.r, c.g, c.b]; };

/** Rosca que se va cerrando hacia la punta, con el extremo doblado. */
function swirl([dark, light], flatness = 1) {
  const v = [], f = [], c = [], N = 72, S = 10, a = tint(dark), b = tint(light);
  for (let i = 0; i <= N; i++) {
    const t = i / N, turn = t * 2.55 * Math.PI * 2, out = .115 * (1 - t) ** .85, thick = (.062 * (1 - t) ** .55 + .006) * (i ? 1 : .4), x = Math.cos(turn) * out + .018 * t * t, z = Math.sin(turn) * out, y = (.05 + .19 * t ** 1.05) * flatness, nx = Math.cos(turn), nz = Math.sin(turn);
    for (let j = 0; j <= S; j++) { const q = j / S * Math.PI * 2, r = Math.cos(q) * thick, h = Math.sin(q) * thick * (flatness < 1 ? .8 : 1); v.push(x + nx * r, Math.max(.002, y + h), z + nz * r); const k = Math.max(0, Math.sin(q)) * .8 + t * .2; c.push(...a.map((m, n) => m + (b[n] - m) * k)); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const p = i * (S + 1) + j; f.push(p, p + 1, p + S + 1, p + 1, p + S + 2, p + S + 1); }
  return shape(v, f, c);
}
/** Bolitas sueltas: ha bebido poco. */
function pellets([dark, light]) {
  const v = [], f = [], c = [], a = tint(dark), b = tint(light);
  for (const [x, z, r, y] of [[-.075, .01, .06, 0], [.055, .045, .055, 0], [.03, -.07, .05, 0], [-.005, 0, .048, .075]]) {
    const ball = new THREE.SphereGeometry(r, 14, 10), base = v.length / 3, p = ball.attributes.position;
    for (let i = 0; i < p.count; i++) { v.push(p.getX(i) + x, p.getY(i) * .86 + y + r * .86, p.getZ(i) + z); const k = Math.max(0, p.getY(i) / r); c.push(...a.map((m, n) => m + (b[n] - m) * k)); }
    f.push(...[...ball.index.array].map(i => i + base));
  }
  return shape(v, f, c);
}
/** Mancha plana de borde irregular. */
function blot(seed, radius) {
  const v = [0, 0, 0], f = [], N = 40;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = radius * (1 + .13 * Math.sin(a * 3 + seed) + .09 * Math.sin(a * 5 + seed * 2.3)); v.push(Math.cos(a) * r, 0, Math.sin(a) * r * .82); f.push(0, 1 + (i + 1) % N, 1 + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(f);
  return g;
}

export class Messes {
  constructor(scene, fx) {
    this.scene = scene; this.fx = fx; this.items = new Map(); this.leaving = []; this.onDone = null; this.owed = {}; this.full = false;
    this.solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.solid.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = pow(vColor, vec3(2.2));'); flat(shader, { soft: .05, lamps: true }); };
    this.solid.customProgramCacheKey = () => 'mess';
    this.ink = outline(.008);
    this.shapes = { firm: swirl(TONES.firm), soft: swirl(TONES.soft, .5), hard: pellets(TONES.hard) };
    // Esponja que sigue al dedo mientras frota y bolsa donde acaba la caca.
    this.sponge = new THREE.Mesh(new THREE.BoxGeometry(.2, .09, .14, 1, 1, 1), this.plain('#ffd35c')); this.sponge.visible = false; this.sponge.castShadow = true; scene.add(this.sponge);
    // Moscas alrededor de lo que lleva mucho.
    this.flies = new THREE.InstancedMesh(new THREE.SphereGeometry(.012, 6, 5), new THREE.MeshBasicMaterial({ color: '#3a2a26' }), 24); this.flies.frustumCulled = false; this.flies.count = 0; scene.add(this.flies);
    this.bowl = new THREE.Group(); this.bowl.visible = false; scene.add(this.bowl);
    const water = new THREE.Mesh(new THREE.CircleGeometry(.17, 28).rotateX(-Math.PI / 2), this.plain('#a9c9a0')), left = new THREE.Mesh(this.shapes.firm, this.solid); left.scale.setScalar(.62); left.position.y = .004; this.bowl.add(water, left);
    this.clock = 0;
  }
  plain(color) {
    const material = new THREE.MeshLambertMaterial({ color });
    material.onBeforeCompile = shader => flat(shader, { soft: .05, lamps: true }); material.customProgramCacheKey = () => 'plain-thing';
    return material;
  }
  /** Lo que se extiende por el suelo: translúcido, un poco más claro por dentro. */
  wet(color, alpha) {
    const material = this.plain(color); material.transparent = true; material.opacity = alpha; material.depthWrite = false; material.polygonOffset = true; material.polygonOffsetFactor = -3; material.polygonOffsetUnits = -1400;
    return material;
  }

  /** Pone la escena de acuerdo con el motor. */
  sync(list, full, toilet) {
    this.full = !!full; this.bowl.at = toilet; this.bowl.visible = this.full && !!toilet;
    if (toilet) this.bowl.position.set(toilet.x, toilet.y + .03, toilet.z - .02);
    const seen = new Set();
    for (const mess of list) {
      seen.add(mess.id);
      let item = this.items.get(mess.id);
      if (item && item.kind !== mess.kind) { this.drop(item); item = null; }
      if (!item) this.items.set(mess.id, item = this.raise(mess));
      Object.assign(item, { at: mess.at });
    }
    for (const [id, item] of this.items) if (!seen.has(id)) { this.items.delete(id); this.drop(item); }
    if (this.hidden) this.hide(true);
  }
  drop(item) { item.gone = 0; this.leaving.push(item); }
  raise(mess) {
    const seed = hash(mess.id), group = new THREE.Group(), [x, , z] = mess.place, y = this.floorAt(...mess.place), born = Date.now() - mess.at < 60000 && mess.kind !== 'stain';
    let under = null;
    if (mess.kind === 'poop') {
      const body = new THREE.Mesh(this.shapes[mess.stool] || this.shapes.firm, this.solid), line = new THREE.Mesh(body.geometry, this.ink); body.castShadow = body.receiveShadow = true;
      if (mess.stool === 'soft') { under = new THREE.Mesh(blot(seed, .17), this.wet('#a87d48', .85)); under.position.y = .006; group.add(under); }
      group.add(body, line);
    } else {
      // Borde más oscuro que el centro: se lee sobre cualquier suelo o alfombra.
      const pee = mess.kind === 'puddle', r = pee ? .28 : .18;
      for (const [k, color, alpha] of pee ? [[1, '#c98f1e', .95], [.9, '#ffe14d', .95]] : [[1, '#6d4a2c', .55], [.8, '#8d6438', .6]]) { under = new THREE.Mesh(blot(seed, r * k), this.wet(color, alpha)); under.receiveShadow = true; under.position.y = k < 1 ? .003 : 0; under.renderOrder = k < 1 ? 1 : 0; group.add(under); }
    }
    if (mess.kind === 'puddle') { const shine = new THREE.Mesh(blot(seed + 2, .07), this.wet('#fffbe0', .8)); shine.position.set(-.1, .006, -.08); shine.renderOrder = 2; group.add(shine); }
    group.position.set(x, y + (mess.kind === 'poop' ? .003 : .007), z);
    group.rotation.y = seed % 628 / 100; this.scene.add(group);
    if (born) this.fx.cue('plop');
    return { id: mess.id, kind: mess.kind, stool: mess.stool, group, x, y, z, seed, size: mess.size, at: mess.at, rub: 0, squash: born ? 1 : 0, v: 0, grow: born ? 0 : 1, height: mess.kind === 'poop' ? .13 : .02 };
  }

  /** Altura real del suelo en ese punto: baldosa, alfombra, felpudo o hierba. */
  floorAt(x, y, z) {
    const ray = this.caster ??= new THREE.Raycaster(); let best = y;
    ray.set(new THREE.Vector3(x, y + .3, z), new THREE.Vector3(0, -1, 0)); ray.far = .5;
    const hit = ray.intersectObjects(this.floor || [], false)[0]; if (hit) best = hit.point.y;
    return best;
  }

  /** Círculos que pisan el suelo: para sombras y choques. */
  discs() { return [...this.items.values()].filter(item => item.kind === 'poop').map(item => ({ x: item.x, y: item.y, z: item.z, r: .15 * item.size })); }

  /** Lo que hay bajo el dedo. Devuelve también a qué distancia, para que gane lo que está delante. */
  hit(ray) {
    let best = null;
    const sphere = new THREE.Sphere(), at = new THREE.Vector3();
    for (const item of this.items.values()) { if (!item.group.visible) continue; sphere.set(new THREE.Vector3(item.x, item.y + item.height * .6, item.z), item.kind === 'poop' ? .26 : .32); if (ray.intersectSphere(sphere, at)) { const far = at.distanceTo(ray.origin); if (!best || far < best.far) best = { far, target: 'mess:' + item.id }; } }
    if (this.bowl.visible) { sphere.set(this.bowl.position, .36); if (ray.intersectSphere(sphere, at)) { const far = at.distanceTo(ray.origin); if (!best || far < best.far) best = { far, target: 'flush' }; } }
    return best;
  }
  /** Frota: `amount` de 0 a 1. Una caca se recoge de un toque; un charco o una mancha hay que frotarlos. */
  rub(id, amount, ray) {
    const item = this.items.get(id);
    if (!item || item.busy) return false;
    if (item.kind === 'poop') { item.busy = true; this.onDone?.(id); return true; }
    item.rub = Math.min(1, item.rub + amount);
    const at = new THREE.Vector3(item.x, item.y, item.z);
    if (ray) { const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -item.y), new THREE.Vector3()); if (hit) at.set(item.x + Math.max(-.3, Math.min(.3, hit.x - item.x)), item.y, item.z + Math.max(-.3, Math.min(.3, hit.z - item.z))); }
    this.sponge.visible = true; this.sponge.position.set(at.x, at.y + .085, at.z); this.sponge.rotation.set(0, Math.sin(this.clock * 9) * .5, 0); this.sponge.until = this.clock + .5;
    for (let i = 0; i < 2; i++) this.fx.bubble(at.x, at.y + .06, at.z, .45);
    if (this.clock - (item.heard || 0) > .22) { item.heard = this.clock; this.fx.cue('rub'); }
    if (item.rub >= 1) { item.busy = true; this.onDone?.(id); }
    return item.rub >= 1;
  }

  often(key, rate, dt) { const v = (this.owed[key] || 0) + rate * dt, n = Math.floor(v); this.owed[key] = v - n; return n; }
  update(dt) {
    this.clock += dt;
    if (this.sponge.visible && this.clock > this.sponge.until) this.sponge.visible = false;
    let fly = 0;
    const m = new THREE.Matrix4(), now = Date.now();
    for (const item of this.items.values()) {
      item.group.visible = !this.hidden && (this.fx.here?.(item.z) ?? true);
      // Al caer se aplasta y rebota; un charco se extiende.
      item.v += (-item.squash * 190 - item.v * 11) * dt; item.squash += item.v * dt; item.grow = Math.min(1, item.grow + dt * (item.kind === 'poop' ? 5 : 1.3));
      const s = item.size * (.25 + .75 * item.grow), q = Math.max(-.4, Math.min(.5, item.squash * .5)), thin = 1 - item.rub * .55;
      item.group.scale.set(s * (1 + q * .5) * thin, s * (1 - q), s * (1 + q * .5) * thin);
      for (const mesh of item.group.children) if (mesh.material.transparent) { mesh.userData.alpha ??= mesh.material.opacity; mesh.material.opacity = mesh.userData.alpha * (1 - item.rub * .8); }
      const hours = (now - item.at) / 3.6e6;
      if (item.kind === 'poop') {
        if (this.often(item.id, hours > 1 ? 1.1 : .45, dt)) this.fx.sprites.add('swirl', item.x + (Math.random() - .5) * .16, item.y + .28, item.z, { vy: .17, size: .1, spin: 1.2, sway: .12, life: 1.7, alpha: .55, color: hours > 1 ? '#93a653' : '#b9b48a', pop: .3 });
        const n = hours > 3 ? 4 : hours > .75 ? 2 : 0;
        for (let i = 0; i < n && fly < 24; i++) { const a = this.clock * (2.3 + i * .6) + item.seed + i * 2.1, r = .15 + .06 * Math.sin(this.clock * 3.1 + i); m.makeTranslation(item.x + Math.cos(a) * r, item.y + .27 + .07 * Math.sin(this.clock * 5.3 + i * 1.7), item.z + Math.sin(a) * r); this.flies.setMatrixAt(fly++, m); }
      }
    }
    this.flies.count = fly; if (fly) this.flies.instanceMatrix.needsUpdate = true;
    if (this.bowl.visible && this.often('bowl', .7, dt)) this.fx.sprites.add('swirl', this.bowl.position.x, this.bowl.position.y + .2, this.bowl.position.z, { vy: .16, size: .1, spin: 1, sway: .1, life: 1.5, alpha: .5, color: '#93a653', pop: .3 });
    for (const item of this.leaving) {
      item.gone += dt; const g = item.group, k = Math.min(1, item.gone / .5);
      if (item.kind === 'poop') { g.position.y = item.y + Math.sin(k * Math.PI) * .7 + k * .5; g.rotation.y += dt * 9; g.scale.setScalar(item.size * (1 - k * k * k)); } else g.scale.multiplyScalar(Math.max(.01, 1 - dt * 7));
      if (k >= 1) { this.fx.sparkles(item.x, item.y + (item.kind === 'poop' ? .5 : .08), item.z, 7, .2, ['#ffffff', '#c6efff', '#fff0b0']); this.scene.remove(g); for (const mesh of g.children) if (mesh.material.transparent) { mesh.geometry.dispose(); mesh.material.dispose(); } }
    }
    this.leaving = this.leaving.filter(item => item.gone < .5);
  }
  /** Mientras se decora no estorban. */
  hide(on) { this.hidden = on; for (const item of [...this.items.values(), ...this.leaving]) item.group.visible = !on; this.flies.visible = !on; this.bowl.visible = !on && this.full; }
  clear() { for (const item of [...this.items.values(), ...this.leaving]) this.scene.remove(item.group); this.items.clear(); this.leaving = []; this.bowl.visible = false; }
}
