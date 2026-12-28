// Todo lo que se mueve alrededor de la criatura: ducha, espuma, vapor, gotas, corazones, migas, mariposas.
// Es puro dibujo: reacciona al clip y a los avisos que manda el director de escena, nunca decide nada del juego.
import * as THREE from '../vendor/three.module.min.js';
import { CORNER } from './paint.js';
import { Suds } from './cards.js';
import { Messes } from './mess.js';
import { Physics } from './physics.js';

const CELLS = ['heart', 'sparkle', 'note', 'bubble', 'drop', 'puff', 'zed', 'leaf', 'star', 'ring', 'crumb', 'flake', 'petal', 'glow', 'swirl', 'note2'];
const cell = name => CELLS.indexOf(name);
const PINKS = ['#ff7d93', '#ff9aa8', '#ffb3a7', '#f76f86'], GOLDS = ['#ffd65c', '#fff0b0', '#ffbf69', '#ffffff'], PASTELS = ['#ff9aa8', '#ffd65c', '#9fd8b4', '#9cc9f0', '#c9b0ec'];
const any = list => list[Math.floor(Math.random() * list.length)], rand = (a, b) => a + Math.random() * (b - a);

function atlas() {
  const S = 128, canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  canvas.width = canvas.height = S * 4;
  const at = (name, draw) => { const i = cell(name); x.save(); x.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); x.scale(S * .46, S * .46); x.lineCap = x.lineJoin = 'round'; draw(); x.restore(); };
  const fill = (style, path) => { x.beginPath(); path(); x.fillStyle = style; x.fill(); }, dot = (cx, cy, rx, ry = rx, turn = 0) => () => x.ellipse(cx, cy, rx, ry, turn, 0, 7);
  const soft = (a, r = 1) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); for (const [k, v] of a) g.addColorStop(k, `rgba(255,255,255,${v})`); return g; };
  at('heart', () => { fill('#fff', () => { x.moveTo(0, .82); x.bezierCurveTo(-1.25, -.05, -.82, -.92, -.38, -.82); x.quadraticCurveTo(-.1, -.76, 0, -.42); x.quadraticCurveTo(.1, -.76, .38, -.82); x.bezierCurveTo(.82, -.92, 1.25, -.05, 0, .82); }); fill('rgba(0,0,0,.10)', () => { x.moveTo(0, .82); x.bezierCurveTo(1.25, -.05, .82, -.92, .6, -.8); x.bezierCurveTo(.9, -.1, .3, .4, -.3, .55); }); fill('rgba(255,255,255,1)', dot(-.42, -.42, .16, .22, .6)); });
  const spark = (n, r, k) => () => { for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r * k : r; x.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } };
  at('sparkle', () => { fill(soft([[0, .55], [1, 0]]), dot(0, 0, 1)); fill('#fff', () => { x.moveTo(0, -.95); x.quadraticCurveTo(.1, -.1, .95, 0); x.quadraticCurveTo(.1, .1, 0, .95); x.quadraticCurveTo(-.1, .1, -.95, 0); x.quadraticCurveTo(-.1, -.1, 0, -.95); }); });
  at('star', () => { x.lineWidth = .22; x.strokeStyle = '#fff'; x.beginPath(); spark(5, .72, .5)(); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.stroke(); });
  at('note', () => { x.lineWidth = .14; x.strokeStyle = '#fff'; fill('#fff', dot(-.28, .52, .3, .23, -.35)); x.beginPath(); x.moveTo(-.02, .46); x.lineTo(-.02, -.72); x.quadraticCurveTo(.2, -.35, .52, -.28); x.stroke(); });
  at('note2', () => { x.lineWidth = .14; x.strokeStyle = '#fff'; fill('#fff', dot(-.5, .55, .24, .19, -.35)); fill('#fff', dot(.42, .4, .24, .19, -.35)); x.beginPath(); x.moveTo(-.29, .5); x.lineTo(-.29, -.5); x.lineTo(.63, -.66); x.lineTo(.63, .34); x.stroke(); x.lineWidth = .24; x.beginPath(); x.moveTo(-.29, -.46); x.lineTo(.63, -.62); x.stroke(); });
  at('bubble', () => {      // pompa irisada
    const g = x.createRadialGradient(0, 0, .45, 0, 0, .95); g.addColorStop(0, 'rgba(255,255,255,.04)'); g.addColorStop(.72, 'rgba(210,240,255,.22)'); g.addColorStop(.9, 'rgba(255,205,235,.62)'); g.addColorStop(.97, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    fill(g, dot(0, 0, .96)); fill('rgba(255,255,255,.95)', dot(-.42, -.46, .2, .12, -.7)); fill('rgba(255,255,255,.8)', dot(.48, .46, .1, .07, -.7)); });
  at('drop', () => { const g = x.createLinearGradient(0, -.9, 0, .9); g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(1, '#fff'); fill(g, () => { x.moveTo(0, -.92); x.bezierCurveTo(.2, -.4, .62, -.05, .62, .32); x.bezierCurveTo(.62, 1.1, -.62, 1.1, -.62, .32); x.bezierCurveTo(-.62, -.05, -.2, -.4, 0, -.92); }); fill('#fff', dot(-.22, .32, .11, .2, .2)); });
  at('puff', () => fill(soft([[0, .75], [.35, .5], [.7, .16], [1, 0]]), dot(0, 0, 1))); at('glow', () => fill(soft([[0, 1], [.18, .9], [.32, .35], [1, 0]]), dot(0, 0, 1)));
  at('zed', () => { x.lineWidth = .26; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(-.5, -.5); x.lineTo(.48, -.5); x.lineTo(-.5, .5); x.lineTo(.52, .5); x.stroke(); });
  at('leaf', () => { fill('#fff', () => { x.moveTo(0, .85); x.bezierCurveTo(-.85, .2, -.5, -.6, 0, -.9); x.bezierCurveTo(.5, -.6, .85, .2, 0, .85); }); x.lineWidth = .06; x.strokeStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.moveTo(0, .8); x.lineTo(0, -.6); x.stroke(); });
  at('petal', () => { fill('#fff', () => { x.moveTo(0, .7); x.bezierCurveTo(-.8, .2, -.55, -.75, -.12, -.72); x.lineTo(0, -.52); x.lineTo(.12, -.72); x.bezierCurveTo(.55, -.75, .8, .2, 0, .7); }); });
  at('ring', () => { x.lineWidth = .14; x.strokeStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(0, 0, .8, .8, 0, 0, 7); x.stroke(); });
  at('crumb', () => fill('#fff', () => { x.moveTo(-.5, .3); x.quadraticCurveTo(-.7, -.4, -.1, -.6); x.quadraticCurveTo(.6, -.6, .6, .1); x.quadraticCurveTo(.5, .7, -.5, .3); }));
  at('flake', () => { x.lineWidth = .1; x.strokeStyle = '#fff'; for (let i = 0; i < 3; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, -.75); x.lineTo(0, .75); x.moveTo(-.2, -.6); x.lineTo(0, -.4); x.lineTo(.2, -.6); x.moveTo(-.2, .6); x.lineTo(0, .4); x.lineTo(.2, .6); x.stroke(); } });
  at('swirl', () => { x.lineWidth = .14; x.strokeStyle = '#fff'; x.beginPath(); for (let a = 0; a < 11; a += .2) x.lineTo(Math.cos(a) * a * .075, Math.sin(a) * a * .075); x.stroke(); });
  const texture = new THREE.CanvasTexture(canvas); texture.flipY = false; texture.anisotropy = 4;
  return texture;
}

/** Partículas dibujadas de una sola vez: cada una es un dibujo del atlas con su color, giro y tamaño. */
export class Sprites {
  constructor(scene, max = 460) {
    this.max = max; this.list = [];
    const g = this.geometry = new THREE.BufferGeometry();
    for (const [name, n] of [['position', 3], ['look', 4], ['tone', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uAtlas: { value: atlas() }, uScale: { value: 800 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `attribute vec4 look; attribute vec3 tone; varying vec4 vLook; varying vec3 vTone; uniform float uScale;
        void main() { vLook = look; vTone = tone; vec4 p = modelViewMatrix * vec4(position, 1.); p.z += .12; gl_Position = projectionMatrix * p; gl_PointSize = max(1., look.x * uScale / -p.z); }`,
      fragmentShader: `uniform sampler2D uAtlas; varying vec4 vLook; varying vec3 vTone;
        void main() { vec2 q = gl_PointCoord - .5; float c = cos(vLook.y), s = sin(vLook.y); q = mat2(c, -s, s, c) * q; if (max(abs(q.x), abs(q.y)) > .5) discard; float i = floor(vLook.w + .5);
          vec4 t = texture2D(uAtlas, (vec2(mod(i, 4.), floor(i / 4.)) + clamp(q + .5, .02, .98)) * .25); float a = t.a * vLook.z; if (a < .01) discard; gl_FragColor = vec4(vTone * t.rgb / max(t.a, .001) * t.a + vTone * 0., a); gl_FragColor.rgb = vTone * mix(vec3(1.), t.rgb, step(.5, t.a)); }` }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    this.colors = new Map();
    scene.add(this.points);
  }
  color(value) { let c = this.colors.get(value); if (!c) { c = new THREE.Color(value).convertLinearToSRGB(); this.colors.set(value, c = [c.r, c.g, c.b]); } return c; }
  add(kind, x, y, z, o = {}) {
    if (this.list.length >= this.max) return null;
    const p = { cell: cell(kind), x, y, z, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: .1, grow: 1, gravity: 0, drag: 0, turn: 0, spin: 0, alpha: 1, sway: 0, seed: Math.random() * 9, floor: null, fade: .35, pop: .12, tone: this.color(o.color || '#ffffff'), ...o };
    this.list.push(p);
    return p;
  }
  update(dt) {
    const { position, look, tone } = this.geometry.attributes;
    let n = 0;
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) { p.end?.(p); continue; }
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.gravity * dt;
      p.x += (p.vx + p.sway * Math.sin(p.age * 2.6 + p.seed)) * dt; p.y += p.vy * dt; p.z += (p.vz + p.sway * Math.cos(p.age * 2.1 + p.seed)) * dt; p.turn += p.spin * dt;
      if (p.floor !== null && p.y < p.floor && p.vy < 0) { p.land?.(p); continue; }
      const t = p.age / p.life, born = Math.min(1, p.age / p.pop), pop = p.pop ? born * (1 + .35 * Math.sin(born * Math.PI)) : 1;
      position.setXYZ(n, p.x, p.y, p.z);
      look.setXYZW(n, p.size * pop * (1 + (p.grow - 1) * t), p.turn, p.alpha * Math.min(1, (1 - t) / p.fade), p.cell);
      tone.setXYZ(n, ...p.tone);
      this.list[n++] = p;
    }
    this.list.length = n;
    this.geometry.setDrawRange(0, n);
    this.points.visible = n > 0;
    if (n) for (const a of [position, look, tone]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}

/** Chorros de la ducha: hilos de agua que salen en curva de la alcachofa y rompen en la bañera. */
function buildShower(uniforms) {
  const g = new THREE.InstancedBufferGeometry(), count = 340, seeds = new Float32Array(count * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < count; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / count); seeds.set([Math.cos(a) * r, Math.sin(a) * r, (i * .618034) % 1, .75 + ((i * .7548) % 1) * .5], i * 4); }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count;
  const material = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uOn: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uFrom; uniform vec3 uTo; uniform float uOn; varying vec2 vQ; varying float vK;
      vec3 fall(float t) { vec3 a = uFrom + vec3(seed.x, 0., seed.y) * .13, b = uTo + vec3(seed.x * .42, 0., seed.y * .34); vec3 p = mix(a, b, t); p.y = mix(a.y, b.y, t * (.45 + .55 * t)); return p; }
      void main() { float t = fract(seed.z + uTime * 1.55 * seed.w); vec4 a = modelViewMatrix * vec4(fall(t), 1.), b = modelViewMatrix * vec4(fall(max(0., t - .10 - .05 * seed.w)), 1.);
        vec2 way = normalize(a.xy - b.xy + vec2(1e-5)); vec4 p = mix(a, b, position.y); p.xy += vec2(-way.y, way.x) * position.x * .021 * seed.w * (1. - .55 * position.y);
        vQ = position.xy; vK = step(seed.z, uOn) * smoothstep(0., .06, t); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 vQ; varying float vK; void main() { float side = 1. - abs(vQ.x), a = smoothstep(0., .5, side) * (1. - vQ.y * .8) * vK; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.34, .60, .60), vec3(.93, .97, .93), smoothstep(.30, .55, side)), a * .92); }` });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
  return mesh;
}

/** Ondas sobre el agua o el suelo. */
class Rings {
  constructor(scene, max = 22) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.when = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(-99), 4);
    g.setAttribute('at', this.at); g.setAttribute('when', this.when); this.next = 0; this.max = max; this.time = { value: 0 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNow: this.time }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 at; attribute vec4 when; uniform float uNow; varying vec2 vQ; varying float vT; varying float vWarm; void main() { vQ = position.xz; vT = (uNow - when.x) / when.y; vWarm = when.z; float r = vT > 1. || vT < 0. ? 0. : at.w; gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + position * r, 1.); }',
      fragmentShader: 'varying vec2 vQ; varying float vT; varying float vWarm; void main() { float d = length(vQ), r = sqrt(vT) * .9, a = smoothstep(.10, .0, abs(d - r)) + .5 * smoothstep(.07, .0, abs(d - r * .55)); a *= (1. - vT) * .85; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1.), vec3(1., .86, .55), vWarm), a); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
  }
  add(x, y, z, size = .3, life = 1, warm = 0) { const i = this.next++ % this.max; this.at.setXYZW(i, x, y, z, size); this.when.setXYZW(i, this.time.value, life, warm, 0); this.at.needsUpdate = this.when.needsUpdate = true; }
}

function buildButterflies(count) {
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d'); canvas.width = canvas.height = 128;
  x.strokeStyle = '#3b2115'; x.lineWidth = 7; x.lineJoin = x.lineCap = 'round';
  for (const wing of [() => { x.moveTo(8, 66); x.bezierCurveTo(20, 20, 70, 2, 112, 14); x.bezierCurveTo(124, 40, 90, 68, 8, 66); }, () => { x.moveTo(8, 66); x.bezierCurveTo(60, 66, 88, 84, 78, 108); x.bezierCurveTo(56, 124, 22, 104, 8, 66); }]) { x.fillStyle = '#fff'; x.beginPath(); wing(); x.fill(); x.stroke(); }
  x.lineWidth = 3; x.globalAlpha = .55; for (const [ax, ay] of [[92, 24], [80, 44], [62, 96]]) { x.beginPath(); x.moveTo(16, 64); x.quadraticCurveTo((16 + ax) / 2, (64 + ay) / 2 - 6, ax, ay); x.stroke(); } x.fillStyle = '#3b2115'; for (const [ax, ay, r] of [[98, 28, 6], [66, 98, 5]]) { x.beginPath(); x.ellipse(ax, ay, r, r, 0, 0, 7); x.fill(); } x.globalAlpha = 1;
  const map = new THREE.CanvasTexture(canvas), group = new THREE.Group(); group.items = [];
  for (let i = 0; i < count; i++) {
    const one = new THREE.Group(), wings = [1, -1].map(side => { const g = new THREE.PlaneGeometry(.11, .11); g.translate(.055, 0, 0); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, alphaTest: .3, toneMapped: false })); m.scale.x = side; one.add(m); return m; });
    group.add(one); group.items.push({ one, wings, seed: i * 2.1, at: new THREE.Vector3(1 + i, 1, 3), to: new THREE.Vector3(1 + i, 1, 3), wait: 0 });
  }
  return group;
}

/** Partículas propias de cada bioma, repartidas por toda la parcela. */
const AIR = {
  pollen: { cell: 'glow', color: ['#fff3c0', '#ffffff'], size: [.03, .06], fall: -.02, sway: .16, alpha: .75 }, fireflies: { cell: 'glow', color: ['#ffe27a', '#d8ff9a'], size: [.09, .15], fall: -.03, sway: .3, alpha: 1, blink: true },
  leaves: { cell: 'leaf', color: ['#d98a3d', '#c96a35', '#e6b04c'], size: [.09, .14], fall: .32, sway: .35, alpha: 1, spin: 1.6 }, snow: { cell: 'glow', color: ['#ffffff'], size: [.06, .11], fall: .34, sway: .2, alpha: .95 },
  petals: { cell: 'petal', color: ['#ffc4d0', '#ffe0e6'], size: [.07, .11], fall: .24, sway: .3, alpha: 1, spin: 1.2 },
};

/** Sombra de contacto de lo que se mueve: une al suelo a la criatura, los juguetes y lo que haya que limpiar. */
class Contacts {
  constructor(scene, max = 24) {
    const material = new THREE.ShaderMaterial({ depthWrite: false, toneMapped: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: 'attribute float force; varying vec2 vQ; varying float vF; void main() { vQ = position.xz; vF = force; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vQ; varying float vF; void main() { float a = smoothstep(1., .35, length(vQ)) * vF; gl_FragColor = vec4(mix(vec3(1.), vec3(${CORNER.join(',')}), a), 1.); }` });
    this.force = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.setAttribute('force', this.force);
    this.mesh = new THREE.InstancedMesh(g, material, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = -7; this.mesh.count = 0; this.max = max; this.m = new THREE.Matrix4(); scene.add(this.mesh);
  }
  /** `[x, suelo, z, radio, altura sobre el suelo]`: cuanto más alto, más ancha y más tenue. */
  draw(list) {
    let n = 0;
    for (const [x, y, z, r, up] of list) { if (n >= this.max) break; const k = Math.max(0, 1 - up / 1.6), s = r * (1.25 + up * .5); if (k <= 0) continue; this.m.makeScale(s, 1, s * .92).setPosition(x, y + .034, z); this.mesh.setMatrixAt(n, this.m); this.force.setX(n++, k); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.force.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene, uniforms) {
    this.scene = scene; this.uniforms = uniforms; this.sprites = new Sprites(scene); this.rings = new Rings(scene);
    this.shower = buildShower(uniforms); this.foam = new Suds(84); this.hat = new Suds(13); this.foam.visible = this.hat.visible = false;
    this.butterflies = buildButterflies(4);
    scene.add(this.shower, this.foam, this.hat, this.butterflies);
    this.physics = new Physics(uniforms); this.physics.onHit = (name, force) => { if (this.clock - (this.knocked || 0) > .07) { this.knocked = this.clock; this.onCue?.(name, force); } };
    this.messes = new Messes(scene, this); this.contacts = new Contacts(scene);
    this.flags = { bath: false, ball: false }; this.level = { shower: 0, foam: 0, hat: 0, wet: 0, meal: 0, ball: 0 };
    this.clock = 0; this.owed = {}; this.anchor = {}; this.movers = {}; this.air = null; this.still = false; this.onCue = null; this.last = null; this.step = 0; this.place = 'home'; this.area = { x: [-4.5, 7], z: [-4.5, 6.5] };
    this.pet = { x: 0, y: 0, z: 0, height: 1, yaw: .785, top: new THREE.Vector3(), visible: false };
    this.guest = { x: 0, y: 0, z: 0, height: 1, girth: .3, top: new THREE.Vector3(), visible: false };
    this.plan = Array.from({ length: 84 }, (_, i) => { const a = i * 2.39996, ring = i < 52, r = ring ? .84 + .1 * Math.sin(i * 7.3) : Math.sqrt((i - 52) / 32) * .72; return { x: Math.cos(a) * r * .44, z: Math.sin(a) * r * .44, y: ring ? .02 + .05 * ((i * .37) % 1) : 0, size: (ring ? .055 : .045) + .055 * ((i * .618) % 1), late: (i * .618034) % 1 * .7 }; });
    this.cap = Array.from({ length: 13 }, (_, i) => { const a = i * 2.39996, r = Math.sqrt(i / 13) * .2; return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: .10 - r * r * 2.2 + (i % 3) * .015, size: .062 + .045 * ((i * .618) % 1), late: i / 18 }; });
  }

  /** Puntos y piezas sueltas de la parcela recién cargada. */
  setWorld(root, info, solid) {
    this.messes.clear(); this.lawn = solid.filter(node => !/zone_2\d/.test(node.name) && !/^(mover|site|fill)_/.test(node.name));
    this.yardAnchor = this.anchor = {}; this.yardMovers = this.movers = {};
    root.traverse(node => {
      if (node.name.startsWith('anchor_')) this.anchor[node.name.slice(7)] = node.getWorldPosition(new THREE.Vector3());
      if (node.name.startsWith('mover_')) { this.movers[node.name.slice(6)] = node; node.home = node.position.clone(); node.size = node.scale.x; }
    });
    this.reset();
  }
  /** La casa: sus sitios, lo que se mueve en ella y el suelo de toda la parcela. */
  setHouse(house, anchors, ground) {
    const at = Object.fromEntries(Object.entries(anchors).map(([name, p]) => [name, new THREE.Vector3(...p)]));
    this.anchor = { ...this.yardAnchor, ...at, plate: at.food_plate, shower: at.bath_shower, chimney: house.chimney && new THREE.Vector3(...house.chimney) };
    for (const node of Object.values(house.movers)) { node.home = node.position.clone(); node.size = node.scale.x; }
    this.movers = { ...this.yardMovers, ...house.movers };
    this.messes.floor = [...this.lawn, ...house.floor];
    const { shower, bath } = this.anchor;
    if (shower && bath) { this.shower.material.uniforms.uFrom.value.copy(shower); this.shower.material.uniforms.uTo.value.set(bath.x, .47, bath.z); }
    this.physics.setWorld(ground, this.movers); this.held = null; this.reset();
  }
  /** Dónde se está: lo que ocurre en otro sitio no se ve, y el aire y las mariposas van donde se mira. */
  setPlace(place, info, here) { this.place = place; this.here = here; const v = info?.[place]?.view; this.area = place !== 'home' && v ? { x: [v[0] + .3, v[1] - .3], z: [Math.max(v[2] + 2.2, 1.6), v[3] - .6] } : { x: [-4.5, 7], z: [-4.5, 6.5] }; for (const b of this.butterflies.items) { b.wait = 0; b.at.set(rand(...this.area.x), rand(.5, 1.6), rand(...this.area.z)); } this.sprites.list.length = 0; }
  reset() { this.flags.bath = this.flags.ball = false; for (const k in this.level) this.level[k] = 0; }

  setAir(kind, tones) { this.air = AIR[kind] || null; this.butterflies.tones = tones; }

  // ---------- Ráfagas ----------
  hearts(x, y, z, n = 3, wide = .3) { for (let i = 0; i < n; i++) this.sprites.add('heart', x + rand(-wide, wide), y + rand(-.05, .15), z + rand(-wide, wide), { vx: rand(-.25, .25), vy: rand(.45, .85), vz: rand(-.25, .25), drag: .7, size: rand(.13, .25), life: rand(1.3, 2.2), age: -i * .07, sway: .25, turn: rand(-.3, .3), color: any(PINKS), pop: .3 }); }
  sparkles(x, y, z, n = 10, wide = .5, colors = GOLDS) { for (let i = 0; i < n * .4; i++) this.sprites.add('sparkle', x + rand(-wide, wide), y + rand(-wide, wide), z + rand(-wide, wide), { vy: rand(.05, .25), size: rand(.08, .2), life: rand(.6, 1.3), age: -Math.random() * .6, spin: rand(-1, 1), color: any(colors), pop: .25, fade: .6 }); }
  notes(x, y, z, n = 1) { for (let i = 0; i < n; i++) this.sprites.add(Math.random() < .5 ? 'note' : 'note2', x + rand(-.35, .35), y, z + rand(-.35, .35), { vx: rand(-.2, .2), vy: rand(.45, .7), size: rand(.16, .23), life: 1.6, sway: .4, turn: rand(-.25, .25), color: any(PASTELS), pop: .25 }); }
  drops(x, y, z, n = 8, speed = 1.6, floor = 0) {
    const land = p => { if (Math.random() < .3) this.rings.add(p.x, floor + .012, p.z, rand(.06, .12), .5); };
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = speed * rand(.35, 1); this.sprites.add('drop', x, y, z, { vx: Math.cos(a) * v * .75, vz: Math.sin(a) * v * .75, vy: speed * rand(.4, 1.1), gravity: 6.5, size: rand(.045, .1), life: 1.4, floor, land, color: any(['#bfe8fb', '#e4f7ff', '#a5daf5']), pop: 0, fade: .1 }); }
  }
  bubble(x, y, z, big = 1) { this.sprites.add('bubble', x, y, z, { vx: rand(-.12, .12), vy: rand(.16, .38), vz: rand(-.12, .12), size: rand(.07, .21) * big, life: rand(1.8, 3.8), sway: .22, spin: rand(-.3, .3), fade: .04, pop: .35, end: p => { this.sprites.add('ring', p.x, p.y, p.z, { size: p.size * .9, grow: 1.6, life: .16, pop: 0, fade: 1 }); if (Math.random() < .3) this.cue('pop'); } }); }
  steam(x, y, z, alpha = .2) { this.sprites.add('puff', x, y, z, { vx: rand(-.05, .05), vy: rand(.2, .38), size: rand(.35, .55), grow: 2.2, life: rand(1.8, 2.8), alpha, sway: .1, pop: .5, fade: .8 }); }
  dust(x, y, z, n = 3, color = '#fff6e6') { for (let i = 0; i < n; i++) this.sprites.add('puff', x + rand(-.08, .08), y + .05, z + rand(-.08, .08), { vx: rand(-.3, .3), vy: rand(.08, .25), vz: rand(-.3, .3), drag: 2.4, size: rand(.1, .18), grow: 2, life: rand(.4, .7), alpha: .5, color, pop: .1, fade: .8 }); }
  confetti(x, y, z, n = 10) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = rand(.4, 1.5); this.sprites.add(any(['star', 'heart', 'petal', 'sparkle']), x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(1.2, 2.8), gravity: 2.6, drag: .9, size: rand(.09, .18), life: rand(1.4, 2.4), spin: rand(-4, 4), color: any(PASTELS) }); } }
  cue(name, force) { this.onCue?.(name, force); }
  front(k = .4) { return [this.pet.x + Math.sin(this.pet.yaw) * k, this.pet.z + Math.cos(this.pet.yaw) * k]; }

  /** Avisos del director. */
  signal(name) {
    const { x, z, top } = this.pet, [kind, what] = name.split(':');
    if (kind === 'friend') return this.friend(what);
    if (name === 'bath:on') { this.flags.bath = true; this.level.foam = 0; if (!this.byHand) this.cue('shower:on'); this.drops(x, .5, z, 26, 2.2, 0); }
    else if (name === 'bath:off') { this.flags.bath = false; this.cue('shower:off'); this.drops(top.x, top.y - .2, top.z, 34, 2.6, 0); this.cue('shake'); }
    else if (name === 'ball:on') { this.flags.ball = true; this.cue('boing'); }
    else if (name === 'ball:off') this.flags.ball = false;
    else if (kind === 'plop') return;
    else if (name === 'flush') { const t = this.anchor.toilet; if (t) { for (let i = 0; i < 6; i++) this.sprites.add('swirl', t.x + rand(-.1, .1), .55 + i * .05, t.z + rand(-.1, .1), { vy: .3, size: rand(.14, .24), spin: 7, life: .9, age: -i * .08, color: '#a5daf5' }); this.drops(t.x, .5, t.z, 10, 1.3, 0); } this.cue('flush'); }
    else if (kind === 'thanks') {
      this.hearts(top.x, top.y, top.z, what === 'toilet' ? 4 : 9, .34); this.sparkles(x, top.y * .6, z, what === 'bath' ? 26 : 12, .55, what === 'bath' ? ['#ffffff', '#c6efff', '#fff0b0'] : GOLDS);
      if (what === 'play') this.notes(top.x, top.y, top.z, 5);
      this.cue('thanks');
    }
  }

  /** Lo que siente la visita, dibujado sobre ella. */
  friend(what) {
    const { x, y, z, top, height } = what === 'treasure' ? this.pet : this.guest;
    if (what === 'gone') { this.dust(x, y + .1, z, 12, '#fff6e6'); this.sparkles(x, y + height * .5, z, 10, .4); return this.cue('soft'); }
    if (what === 'snack') return this.cue('munch');
    if (what === 'treasure') { this.sparkles(x, height * .7, z, 34, .7); this.confetti(top.x, top.y, top.z, 26); return this.cue('finish'); }
    if (what === 'hated') { for (let i = 0; i < 5; i++) this.sprites.add('swirl', top.x + rand(-.25, .25), top.y + rand(0, .2), top.z, { vy: .28, size: rand(.12, .2), spin: 5, life: 1.2, color: '#9a86a8' }); return this.cue('sad'); }
    this.hearts(top.x, top.y, top.z, { loved: 18, liked: 9, hearts: 8 }[what] ?? 3, .32);
    if (what === 'loved') { this.sparkles(x, height * .7, z, 26, .6); this.confetti(top.x, top.y, top.z, 18); }
    if (what === 'fine') this.notes(top.x, top.y, top.z, 2);
    this.cue(what === 'loved' ? 'levelUp' : 'thanks');
  }

  /** En la mesa aparece lo que has elegido, y se va comiendo. Si su modelo aún no ha llegado, queda el plato de siempre. */
  serve(food) {
    this.level.meal = .01; const meal = this.movers.meal, dish = this.dishes?.['food_' + food]; if (!meal || !dish) return;
    meal.traverse(node => { if (node.isMesh) node.geometry = dish.geometry; });
  }
  touch(x, z) { this.rings.add(x, .02, z, .34, .7, 1); this.sparkles(x, .15, z, 3, .15); }

  /** `often(clave, por segundo, dt)`: cuántas veces toca emitir en este fotograma, sin depender de los FPS. */
  often(key, rate, dt) { const v = (this.owed[key] || 0) + rate * dt, n = Math.floor(v); this.owed[key] = v - n; return Math.min(n, 8); }

  update(dt, clip, time, night) {
    const { level, flags, pet, sprites, anchor } = this, ease = (key, goal, rate) => { level[key] += (goal - level[key]) * Math.min(1, dt * rate); if (Math.abs(goal - level[key]) < .003) level[key] = goal; };
    this.clock += dt; this.rings.time.value = this.clock;
    const { x, y, z, top } = pet, seen = pet.visible, calm = this.still ? .3 : 1;
    const started = seen && clip !== this.last; if (seen) this.last = clip;

    // ---------- Baño ----------
    const washing = seen && clip === 'Bathe', shaking = washing && time % 4.6 > 3.1;
    ease('shower', flags.bath && !this.byHand ? 1 : 0, flags.bath ? 2.2 : 4); ease('foam', flags.bath ? 1 : 0, flags.bath ? .55 : 1.1); ease('hat', washing && !shaking ? 1 : 0, washing ? .8 : 5); level.wet = flags.bath ? Math.min(1, level.wet + dt * .7) : Math.max(0, level.wet - dt / 16);
    this.shower.visible = level.shower > .01; this.shower.material.uniforms.uOn.value = level.shower;
    const tub = anchor.bath;
    if (this.shower.visible && tub) {
      for (let i = this.often('splash', 34 * level.shower, dt); i--;) this.drops(tub.x + rand(-.34, .34), .49, tub.z + rand(-.26, .26), 1, 1.1, .46);
      if (washing) for (let i = this.often('crown', 26 * level.shower, dt); i--;) this.drops(top.x + rand(-.14, .14), top.y - .06, top.z + rand(-.14, .14), 1, .9, .46);
      for (let i = this.often('wave', 9 * level.shower, dt); i--;) this.rings.add(tub.x + rand(-.5, .5), .485, tub.z + rand(-.3, .3), rand(.12, .26), .8);
      for (let i = this.often('steam', 7 * level.shower * calm, dt); i--;) this.steam(tub.x + rand(-.7, .7), .7, tub.z + rand(-.4, .4), .16);
      for (let i = this.often('suds', 8 * level.shower * calm, dt); i--;) this.bubble(tub.x + rand(-.7, .7), rand(.5, .9), tub.z + rand(-.42, .42));
    }
    if (shaking) for (let i = this.often('shake', 60, dt); i--;) this.drops(top.x + rand(-.25, .25), top.y - rand(.1, .6), top.z + rand(-.25, .25), 1, 2.6, 0);
    else if (level.wet > .1 && seen && !flags.bath) for (let i = this.often('drip', 6 * level.wet, dt); i--;) this.drops(x + rand(-.22, .22), y + rand(.2, .7), z + rand(-.22, .22), 1, .15, 0);
    this.pile(this.foam, this.plan, level.foam, tub ? [tub.x, .54, tub.z] : null);
    this.pile(this.hat, this.cap, seen ? level.hat : 0, [top.x, top.y - .1, top.z]);

    // ---------- Comer, beber, jugar ----------
    if (seen && clip === 'Eat' && anchor.plate) {
      const [fx, fz] = this.front(.3);
      for (let i = this.often('crumbs', 13, dt); i--;) sprites.add('crumb', fx, y + pet.height * .5, fz, { vx: rand(-.5, .5), vz: rand(-.5, .5), vy: rand(.4, 1.1), gravity: 5, size: rand(.025, .055), life: 1, floor: .02, spin: rand(-6, 6), color: any(['#e9a24f', '#ffd98c', '#e8574f', '#9fc75a']), pop: 0 });
      level.meal = Math.max(0, level.meal - dt * .29);
      if (this.often('bite', 1.65, dt)) this.cue('munch');
    } else if (level.meal > 0) level.meal = Math.min(1, level.meal + dt * 3);
    const meal = this.movers.meal; if (meal) { const k = level.meal >= 1 ? 1 : level.meal; meal.visible = k > .02; meal.scale.setScalar(meal.size * Math.max(.01, k) * (1 + (clip === 'Eat' ? .05 * Math.sin(this.clock * 12) : 0))); if (k >= .99 && meal.visible) for (let i = this.often('hot', 2.4 * calm, dt); i--;) this.steam(meal.home.x, meal.home.y + .12, meal.home.z, .1); }
    if (seen && clip === 'Drink' && anchor.water_look) {
      const w = anchor.water_look; for (let i = this.often('sip', 4, dt); i--;) { const [fx, fz] = this.front(.34); this.rings.add(fx, .2, fz, .2, .7); this.drops(fx, y + .28, fz, 2, .7, 0); }
      if (this.often('gulp', 1.7, dt)) this.cue('gulp'); void w;
    }
    // Jugando, la pelota sigue los toques de la criatura; al terminar cae con el impulso que llevaba y vuelve a ser cosa de la física.
    const ball = this.physics.body('ball');
    if (ball) {
      if (flags.ball && !ball.ruled && seen) { this.physics.rule(ball, true); this.toss = { from: ball.p.clone(), t: 0, last: ball.p.clone() }; }
      if (ball.ruled) {
        const toss = this.toss, beat = this.clock * 1.9 % 1, side = Math.sin(this.clock * 1.9 * Math.PI) * .28, [fx, fz] = this.front(.1), hop = pet.height * 1.02 + .75 * Math.sin(beat * Math.PI), far = Math.hypot(toss.from.x - fx, toss.from.z - fz);
        toss.t = Math.min(1, toss.t + dt / (.45 + far * .16)); const k = toss.t * toss.t * (3 - 2 * toss.t); level.ball = k;
        const to = this.v1 ??= new THREE.Vector3(); to.set(fx + side * Math.cos(pet.yaw), y + hop, fz - side * Math.sin(pet.yaw));
        toss.last.copy(ball.p); ball.p.lerpVectors(toss.from, to, k); ball.p.y += Math.sin(k * Math.PI) * (.35 + far * .3);
        ball.turn.premultiply(this.q1 ??= new THREE.Quaternion()).normalize(); this.q1.setFromAxisAngle(this.v2 ??= new THREE.Vector3(1, 0, .4).normalize(), dt * 7);
        if (k > .9 && beat < (this.beat || 0)) { this.cue('boing'); ball.sv += 9; this.physics.puff(x, z, .12); } this.beat = beat;
        ball.sv += (-ball.squash * 520 - ball.sv * 17) * Math.min(dt, .02); ball.squash += ball.sv * Math.min(dt, .02);
        if (k > .9) for (let i = this.often('tune', 2.2, dt); i--;) this.notes(top.x, top.y, top.z);
        if (!flags.ball || !seen) { const v = to.subVectors(ball.p, toss.last).divideScalar(Math.max(dt, .008)); this.physics.rule(ball, false, v); level.ball = 0; }
      }
    }
    const guest = this.guest; this.physics.update(dt, pet, guest.visible && guest.y < .4 ? [...this.messes.discs(), { x: guest.x, y: guest.y, z: guest.z, r: guest.girth }] : this.messes.discs());
    // Columpio: un péndulo de verdad. Lo empuja quien se sienta y, vacío, apenas lo mueve el aire.
    if (this.movers.swing) { const w = this.swing ??= { a: 0, v: 0, long: .95 }; const push = w.busy ? .75 * Math.sign(w.v || 1) * (Math.abs(w.a) < .16 ? 1 : 0) : .06 * Math.sin(this.clock * .7); w.v += (-w.a * 9.8 / w.long - w.v * .5 + push) * dt; w.a += w.v * dt; this.movers.swing.rotation.x = w.a; }
    this.messes.update(dt);
    const home = this.place === 'home', shade = [], high = y > .15; if (pet.seen && !flags.bath) shade.push([x, y, z, (pet.girth || .3) * (high ? .7 : 1.1), 0]); const other = this.guest; if (other.visible) shade.push([other.x, other.y, other.z, other.girth * (other.y > .15 ? .7 : 1.1), 0]);
    if (home) for (const b of this.physics.bodies) shade.push([b.p.x, b.rest - b.kind.r, b.p.z, b.kind.r * .95, b.p.y - b.rest]);
    for (const m of this.messes.discs()) if (this.here?.(m.z)) shade.push([m.x, m.y - .028, m.z, m.r, 0]);
    this.contacts.draw(shade);
    const flame = this.movers.flame; if (flame) { const c = this.clock; flame.scale.set(flame.size * (1 + .05 * Math.sin(c * 7.3)), flame.size * (1 + .12 * Math.sin(c * 9.1) * Math.sin(c * 3.7) + .04 * Math.sin(c * 17)), flame.size); for (let i = this.often('ember', 1.1 * calm, dt); i--;) this.sprites.add('puff', flame.home.x + rand(-.12, .12), flame.home.y + .35, flame.home.z + .05, { vx: rand(-.04, .04), vy: rand(.35, .6), size: rand(.03, .05), life: rand(.5, .9), color: '#ffb347', alpha: .9, fade: .5 }); }
    if (flame && anchor.chimney) for (let i = this.often('smoke', 1.3 * calm, dt); i--;) this.sprites.add('puff', anchor.chimney.x, anchor.chimney.y, anchor.chimney.z, { vx: rand(.05, .2), vy: rand(.35, .55), size: rand(.25, .4), grow: 2.6, life: rand(2.6, 3.8), alpha: .3, sway: .15, color: '#fff6ea', pop: .4, fade: .9 });
    const duck = this.movers.duck;
    if (duck) { const s = .3 + level.shower; duck.position.set(duck.home.x + .05 * Math.sin(this.clock * .7) + .1 * level.shower * Math.sin(this.clock * 1.9), duck.home.y + .012 * Math.sin(this.clock * 2.2) * (1 + level.shower * 2), duck.home.z + .03 * Math.cos(this.clock * .9)); duck.rotation.set(.07 * s * Math.sin(this.clock * 2.6), .8 * Math.sin(this.clock * .45), .09 * s * Math.sin(this.clock * 2.1)); }

    // ---------- Estados de la criatura ----------
    if (seen) {
      if (started && clip === 'Happy' && !this.quiet) this.sparkles(top.x, top.y, top.z, 6, .4);
      if (started && clip === 'Birth') { this.confetti(x, y + .5, z, 34); this.sparkles(x, y + .5, z, 24, .7); this.cue('birth'); }
      if (started && clip === 'Jump') this.cue('hop');
      if (clip === 'Evolve') { for (let i = this.often('evolve', 26, dt); i--;) { const a = this.clock * 5 + i; sprites.add(any(['sparkle', 'star']), x + Math.cos(a) * .6, y + rand(0, .3), z + Math.sin(a) * .6, { vx: -Math.sin(a) * .5, vz: Math.cos(a) * .5, vy: rand(.7, 1.3), size: rand(.1, .2), life: 1.2, spin: 2, color: any(GOLDS) }); } }
      if (clip === 'Dance' && !flags.ball) for (let i = this.often('tune', 2, dt); i--;) this.notes(top.x, top.y, top.z);
      if (clip === 'Pet') for (let i = this.often('love', 3.4, dt); i--;) this.hearts(top.x, top.y, top.z, 1, .28);
      if (clip === 'Sleep') for (let i = this.often('zed', .62, dt); i--;) sprites.add('zed', top.x + .1, top.y - .05, top.z + .1, { vx: .14, vy: .34, size: .13, grow: 1.9, life: 2.6, sway: .16, turn: -.15, color: night ? '#cfd6ff' : '#8f9ad6', fade: .5, pop: .4 });
      if (clip === 'Sick') for (let i = this.often('dizzy', .7, dt); i--;) sprites.add('swirl', top.x, top.y + .1, top.z, { vy: .15, size: .2, spin: 3, life: 1.6, color: '#a9b986' });
      if (clip === 'Sad') for (let i = this.often('tear', 1.4, dt); i--;) { const [fx, fz] = this.front(.26); this.drops(fx, y + pet.height * .62, fz, 1, .3, 0); }
      if (clip === 'Walk' || clip === 'Run') {
        const beat = Math.floor(time / (clip === 'Run' ? .21 : .31));
        if (beat !== this.step) { this.step = beat; const inside = z < 1.3; if (clip === 'Run' || !inside) this.dust(x, y, z, clip === 'Run' ? 2 : 1, inside ? '#fff6e6' : '#e9f0c8'); this.cue(inside ? 'step' : 'grass'); }
      }
    }

    // ---------- Vida del jardín ----------
    if (anchor.splash && home) { const s = anchor.splash; for (let i = this.often('mist', 2.4 * calm, dt); i--;) this.steam(s.x + rand(-.3, .3), .15, s.z + rand(-.1, .3), .13); for (let i = this.often('spray', 9 * calm, dt); i--;) this.drops(s.x + rand(-.3, .3), .06, s.z + rand(-.05, .25), 1, .9, .02); for (let i = this.often('pool', 2.5 * calm, dt); i--;) this.rings.add(s.x + rand(-.3, .3), .03, s.z + rand(0, .6), rand(.2, .4), 1.3); }
    const air = this.air;
    if (air && !this.still) for (let i = this.often('air', 1.6, dt); i--;) { const falls = air.fall > 0, ax = rand(...this.area.x), ay = falls ? rand(2.4, 4.2) : rand(.2, 2), az = rand(...this.area.z); if (home && !this.outside(ax, ay, az)) continue; sprites.add(air.cell, ax, ay, az, { vy: -air.fall * rand(.7, 1.3), size: rand(...air.size), life: falls ? 7 : 5, sway: air.sway, spin: air.spin ? rand(-air.spin, air.spin) : 0, alpha: air.alpha, color: any(air.color), floor: .03, pop: .8, fade: .3 }); }
    this.butterflies.visible = !home && !night && !this.still && !!this.butterflies.tones;
    if (this.butterflies.visible) for (const b of this.butterflies.items) {
      b.wait -= dt; if (b.wait < 0) { b.wait = rand(1.5, 4); b.to.set(rand(...this.area.x), rand(.4, 1.5), rand(...this.area.z)); }
      const p = b.at, dx = b.to.x - p.x, dz = b.to.z - p.z, far = Math.hypot(dx, dz), v = Math.min(1, far) * .75 * dt / Math.max(far, .01);
      p.x += dx * v; p.z += dz * v; p.y += (b.to.y - p.y) * dt * .8; b.one.position.set(p.x, p.y + .07 * Math.sin(this.clock * 5 + b.seed), p.z); b.one.rotation.y = Math.atan2(dx, dz) + .4 * Math.sin(this.clock + b.seed);
      const flap = Math.sin(this.clock * (far < .25 ? 5 : 19) + b.seed) * .6 + .55; b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
      const tone = this.butterflies.tones[b.seed % 2 < 1 ? 0 : 1]; for (const w of b.wings) w.material.color.set(tone);
    }
    sprites.update(dt);
  }

  /** En casa: si algo que está o cae ahí quedaría, tal como se mira, por delante de las habitaciones. */
  outside(x, y, z) { const { x: w, y: back, z: front } = this.uniforms.uHome.value, d = this.eye ??= new THREE.Vector3(.58, .56, .58); for (const at of [y, y * .5, 0]) for (const h of [0, 1.25, 2.5]) { const k = (h - at) / Math.max(.1, d.y), gx = x + d.x * k, gz = z + d.z * k; if (Math.abs(gx) < w + .35 && gz > back - .35 && gz < front + .35) return false; } return true; }
  /** Coloca un montón de espuma: crece copo a copo y al aclararse mengua igual. */
  pile(mesh, plan, level, at) {
    mesh.visible = level > .01 && !!at;
    if (!mesh.visible) return;
    const m = this.matrix ??= new THREE.Matrix4();
    plan.forEach((p, i) => { const k = Math.min(1, Math.max(0, (level - p.late) / .3)), s = p.size * k * (1 + .07 * Math.sin(this.clock * 3 + i)); m.makeScale(s, s * .92, s); m.setPosition(at[0] + p.x, at[1] + p.y + .012 * Math.sin(this.clock * 2.4 + i * 1.7), at[2] + p.z); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true;
  }
}
