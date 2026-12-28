// El suelo: lo que une cada dibujo con el sitio donde está. Sombra proyectada con su silueta, roce al pie según el terreno y qué queda delante de qué.
// La luz, los terrenos y las medidas de repuesto salen de `Render25D/src/profiles.js`; los pies de cada dibujo, de `Art/paper/apoyos.json`; las capas de las láminas, de `Art/paper/capa_*.webp`.
//
// Cómo se usa, en cualquier escena (la parcela, un juego, el interior de una tienda):
//   const suelo = new Ground(scene, kit, () => ({ biome, phase, weather, snow }));
//   suelo.floor('tienda', { material: 'wood', level: 0 }); suelo.show('tienda');
//   const pie = suelo.anchor(dibujo, { x, z, h, material, kind, feet, level, lift, cast, contact, strength });  …  suelo.release(pie);
// No hay que llamar a nada más: se pone al día solo cada vez que se dibuja la escena.
import * as THREE from '../vendor/three.module.min.js';
import { paint, underfoot, SHADE } from './paint.js';
import { PITCH, plateOf } from './paper.js';
import { blob, outside } from './cards.js';

const SIN = Math.sin(PITCH), COS = Math.cos(PITCH), MOST = 320, WEATHERS = { rainbow: 'sunny', breeze: 'wind', storm: 'rain', mist: 'fog' };
/** Láminas que son la de otro hogar vista del revés: su capa es la misma. */
const HOMES = { mistwood: ['mistwood', 0], amberwood: ['mistwood', 1], pearlcove: ['pearlcove', 0], crystaloasis: ['pearlcove', 0], cloudisles: ['pearlcove', 1], starlitgrove: ['starlitgrove', 0], snowlantern: ['starlitgrove', 0], dewmeadow: ['starlitgrove', 1] };
/** Cuánto tapa cada terreno el pie de lo que hay encima: metros, ondas por metro y punta (1, briznas; 0, redondo). */
const ROOTS = { grass: [.026, 19, .4], leaf: [.028, 11, .3], sand: [.024, 7, 0], snow: [.036, 6, 0], none: [.03, 5, 0] };
/** Lo que no toca el suelo o ya flota en el agua: no deja sombra. */
const ALOFT = /_(bees|swim)_/;

// ---------- Lo que se comparte entre escenas ----------
/** Trae una vez las medidas y prepara la hoja donde se pintan las sombras. Si algo falla, `ok` se queda en falso y cada cosa vuelve a su mancha de antes. */
export class GroundKit {
  constructor() { this.ok = null; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.rt.texture.colorSpace = THREE.NoColorSpace; this.scale = .8; this.maps = new Map(); this.grounds = new Set(); }
  open() {
    return this.task ??= Promise.all([import('../../Render25D/src/profiles.js'), fetch('../Art/paper/apoyos.json').then(r => { if (!r.ok) throw new Error('faltan los apoyos'); return r.json(); }), fetch('../Art/paper/capas.json').then(r => { if (!r.ok) throw new Error('faltan las capas'); return r.json(); })])
      .then(([look, feet, layers]) => { if (this.ok === false) return false; Object.assign(this, { look, feet, layers, ok: true }); return true; }).catch(error => { this.fail(error); return false; });
  }
  /** Se deja de usar el motor y se vuelve al dibujo de antes. */
  fail(error) { if (this.ok === false) return; console.error(error); this.ok = false; for (const ground of this.grounds) ground.retreat(); }
  /** Una capa: en gris y sin suavizar, que cada valor es una distancia. */
  layer(name) {
    if (!this.maps.has(name)) this.maps.set(name, new THREE.TextureLoader().loadAsync(`../Art/paper/${name}.webp`).then(map => { map.format = THREE.RedFormat; map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.NearestFilter; map.unpackAlignment = 1; map.needsUpdate = true; return map; }).catch(error => { this.maps.delete(name); throw error; }));
    return this.maps.get(name);
  }
  forget(keep) { for (const [name, task] of this.maps) if (!keep.includes(name)) { this.maps.delete(name); task.then(map => map.dispose()).catch(() => {}); } }
}

// ---------- Sombras ----------
const SHADOW = `uniform sampler2D uMap; uniform vec4 uFall; uniform float uSoft; varying vec2 vAt; varying float vHigh;
  #ifdef CELL
  uniform float uCell;
  #endif
  void main() { vec2 at = vAt;
    #ifdef CELL
    at = vec2((clamp(at.x, .004, .996) + uCell) / 6., at.y);
    #endif
    float a = texture2D(uMap, at, .6 + min(3.2, uSoft * vHigh * 1.5)).a; if (a < .02) discard; gl_FragColor = vec4(smoothstep(.12, .88, a) * uFall.w * mix(1., .62, min(1., vHigh * .4)), 0., 0., 1.); }`;
const MAX = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false };
/** La sombra de un dibujo es el mismo dibujo, con la misma pose, tumbado en el suelo hacia donde manda la luz. */
function shadeOf(from, soft) {
  const uniforms = { ...from.uniforms, uFall: { value: new THREE.Vector4(0, 0, 0, 1) }, uSoft: soft };
  return new THREE.ShaderMaterial({ uniforms, defines: { ...from.defines, SHADE: 1, ...(from.uniforms.uCell ? { CELL: 1 } : {}) }, vertexShader: from.vertexShader, fragmentShader: SHADOW, ...MAX });
}
const castable = m => m.isMesh && !m.isInstancedMesh && m.material.isShaderMaterial && m.material.vertexShader.includes('SHADE') && m.material.uniforms.uMap;

/** Roce al pie: una mancha por apoyo. `aLook`: penumbra ancha, núcleo oscuro, tierra que asoma y sombra de la pata. */
const RUB_VERTEX = 'attribute vec4 aLook; varying vec2 vQ; varying vec4 vLook; void main() { vQ = position.xz; vLook = aLook; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }';
const RUB = 'varying vec2 vQ; varying vec4 vLook; void main() { float r = length(vQ); if (r > 1.) discard; gl_FragColor = vec4(0., 1. - (1. - vLook.x * smoothstep(1., .35, r)) * (1. - vLook.y * smoothstep(.70, .18, r)) * (1. - vLook.w * smoothstep(1., .30, r)), vLook.z * smoothstep(1., .45, r), 1.); }';

// ---------- Sobre la lámina ----------
const NOISE = 'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }';
/** Pinta de una vez todas las sombras. Donde la capa dice cielo, agua o algo de pie, no cae ninguna. */
const LAY = `uniform sampler2D uShadows; uniform vec4 uPort; uniform vec3 uTone; uniform vec3 uSoil; uniform vec3 uLight; uniform vec2 uDeep; uniform float uGrain; varying vec3 vSpot; varying vec2 vAt; ${NOISE}
  #ifdef PLATE
  uniform sampler2D uLayer; uniform float uMirror; uniform vec4 uHouse;
  #endif
  #ifdef SCENE
  uniform sampler2D uMap;
  #endif
  void main() { vec3 s = texture2D(uShadows, (gl_FragCoord.xy - uPort.xy) / uPort.zw).rgb; if (max(s.r, max(s.g, s.b)) < .01) discard; float on = 1.;
    #ifdef PLATE
    bool room = uHouse.w > .5 && vSpot.z > uHouse.y && vSpot.z < 1.2 && abs(vSpot.x) < uHouse.x;
    if (!room) { if (uHouse.w > .5 && (vSpot.z < uHouse.y || vSpot.x * uHouse.z < -uHouse.x)) discard; float v = texture2D(uLayer, vec2(uMirror > .5 ? 1. - vAt.x : vAt.x, vAt.y)).r; if (v < .998) discard; }
    #endif
    #ifdef SCENE
    vec3 c = pow(texture2D(uMap, vAt).rgb, vec3(1. / 2.2)); on = 1. - smoothstep(.02, .12, c.b - c.r);
    #endif
    float fine = soft(vSpot.xz * vec2(38., 15.)), dark = 1. - (1. - s.r * uDeep.x) * (1. - s.g * uDeep.y * mix(1., .72 + .56 * fine, uGrain)), soil = s.b * mix(1., smoothstep(.30, .62, fine + s.b * 1.2), uGrain); dark *= on; soil *= on;
    float a = 1. - (1. - dark) * (1. - soil); if (a < .004) discard; vec3 lit = pow(uLight, vec3(1. / 2.2)); gl_FragColor = vec4((uSoil * soil * (1. - dark) + uTone * dark) * lit, a); }`;
const PLATE_VERTEX = 'uniform float uFlip; varying vec2 vAt; varying vec3 vSpot; void main() { vAt = vec2(uFlip > .5 ? 1. - uv.x : uv.x, uv.y); vec3 p = (modelMatrix * vec4(position, 1.)).xyz, near = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vSpot = p - near * (p.y / near.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const LEVEL_VERTEX = 'uniform vec4 uFit; uniform vec2 uTilt; uniform vec2 uSize; varying vec2 vAt; varying vec3 vSpot; void main() { vec3 p = (modelMatrix * vec4(position, 1.)).xyz; vSpot = p; vAt = vec2((uFit.x + p.x * uFit.z) / uSize.x, 1. - (uFit.y - (p.y * uTilt.x - p.z * uTilt.y) * uFit.z) / uSize.y); vec4 e = viewMatrix * vec4(p, 1.); e.z += .03; gl_Position = projectionMatrix * e; }';
/** Lo pintado de pie en la lámina, puesto a su distancia. No se ve: solo tapa lo que tiene detrás. */
const DEPTH_VERTEX = 'uniform float uFlip; varying vec2 vAt; varying vec3 vEye; void main() { vAt = vec2(uFlip > .5 ? 1. - uv.x : uv.x, uv.y); vEye = (modelViewMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * vec4(vEye, 1.); }';
const DEPTH = `uniform sampler2D uLayer; uniform float uMirror; uniform vec4 uPin; uniform vec2 uTilt; uniform mat4 projectionMatrix; varying vec2 vAt; varying vec3 vEye;
  void main() { if (min(vAt.x, vAt.y) < 0. || max(vAt.x, vAt.y) > 1.) discard; float v = floor(texture2D(uLayer, vec2(uMirror > .5 ? 1. - vAt.x : vAt.x, vAt.y)).r * 255. + .5); if (v < .5 || v > 254.5) discard;
    float foot = (v - 1.) / 253. * uPin.w * uPin.y, y = (1. - vAt.y) * uPin.y, deep = (foot - uPin.x) / uPin.z / uTilt.y * uTilt.x + max(0., foot - y) / uPin.z / uTilt.x * uTilt.y;
    vec4 p = projectionMatrix * vec4(vEye.xy, vEye.z + deep, 1.); gl_FragDepth = clamp(p.z / p.w * .5 + .5, 0., 1.); gl_FragColor = vec4(0.); }`;
/** Las matas y los árboles pintados en el prado también echan sombra. */
const PIECE_VERTEX = `attribute float aId; varying vec2 vAt; varying float vId; ${SHADE} void main() { vAt = uv; vId = aId; gl_Position = settle(position); }`;
const PIECE = `uniform sampler2D uLayer; uniform vec2 uTexel; uniform float uSoft; varying vec2 vAt; varying float vId; varying float vHigh; float on(vec2 at) { return step(abs(texture2D(uLayer, at).r * 255. - vId), .5); }
  void main() { vec2 r = uTexel * (2. + uSoft * vHigh * 7.); float a = (on(vAt) * 2. + on(vAt + r * vec2(1., .4)) + on(vAt - r * vec2(1., .4)) + on(vAt + r * vec2(-.4, 1.)) + on(vAt - r * vec2(-.4, 1.))) / 6.; if (a < .02) discard; gl_FragColor = vec4(a * mix(1., .62, min(1., vHigh * .4)), 0., 0., 1.); }`;

const v3 = new THREE.Vector3(), scale3 = new THREE.Vector3(), disc = () => new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
/** Si se ve: la cadena entera encendida y colgada de la escena. Lo que ya no cuelga de ella devuelve `null`. */
const shown = (node, scene) => { let on = true, o = node; for (; o; o = o.parent) { if (!o.visible) on = false; if (o === scene) return on; } return null; };

export class Ground {
  /** `sense`: dice el bioma, la hora, el tiempo y cuánta nieve hay ahora mismo. */
  constructor(scene, kit, sense) {
    Object.assign(this, { scene, kit, sense, floors: {}, now: null, anchors: new Set(), calls: 0, light: null, last: 0 }); kit.grounds.add(this); kit.open();
    this.dark = new THREE.Scene(); this.dark.matrixWorldAutoUpdate = false; this.soft = { value: 1 }; this.fall = new THREE.Vector4(0, 0, 0, 1);
    const g = disc(); this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aLook', this.look); this.rub = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: RUB_VERTEX, fragmentShader: RUB, ...MAX }), MOST); this.rub.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.rub.frustumCulled = false; this.rub.renderOrder = 5; this.dark.add(this.rub);
    this.shared = { uShadows: { value: kit.rt.texture }, uPort: { value: new THREE.Vector4(0, 0, 1, 1) }, uTone: { value: new THREE.Color() }, uSoil: { value: new THREE.Color() }, uLight: paint.uLight, uDeep: { value: new THREE.Vector2(.25, 1) }, uGrain: { value: 1 } };
    const before = scene.onBeforeRender; scene.onBeforeRender = (renderer, one, camera, target) => { before?.call(scene, renderer, one, camera, target); if (renderer === this.renderer || !this.renderer) this.update(renderer, camera, target); };
  }
  get ok() { return this.kit.ok === true; }

  // ---------- Suelos ----------
  /** Un suelo. Con `plate` (y su capa), las sombras caen en la lámina; con `level`, en un plano a esa altura; `scene`: lo que sabe del agua la lámina de una salida. */
  floor(name, spec) {
    this.sweep(name); const floor = this.floors[name] = { ...spec, name, parts: [] }, { plate } = spec, holder = new THREE.Group(); floor.root = holder; holder.visible = false; this.scene.add(holder);
    const add = mesh => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; holder.add(mesh); floor.parts.push(mesh); return mesh; };
    if (plate) {
      const layer = { value: null }, mirror = { value: spec.mirror ? 1 : 0 }, flip = plate.material.uniforms.uFlip; floor.layer = layer; floor.house = { value: new THREE.Vector4(0, 0, 0, 0) };
      floor.sheet = add(new THREE.Mesh(plate.mesh.geometry, underfoot(new THREE.ShaderMaterial({ defines: { PLATE: 1 }, uniforms: { ...this.shared, uLayer: layer, uMirror: mirror, uFlip: flip, uHouse: floor.house }, vertexShader: PLATE_VERTEX, fragmentShader: LAY, depthTest: false, toneMapped: false })))); floor.sheet.renderOrder = -8;
      floor.peg = { value: new THREE.Vector4() }; floor.relief = add(new THREE.Mesh(plate.mesh.geometry, new THREE.ShaderMaterial({ uniforms: { uLayer: layer, uMirror: mirror, uFlip: flip, uPin: floor.peg, uTilt: { value: new THREE.Vector2(COS, SIN) } }, vertexShader: DEPTH_VERTEX, fragmentShader: DEPTH, colorWrite: false, toneMapped: false }))); floor.relief.renderOrder = -7;
      if (spec.casts?.length) floor.pieces = this.painted(floor);
    } else for (const level of spec.levels ?? [spec.level ?? 0]) {
      const at = spec.scene, uniforms = { ...this.shared }; if (at) Object.assign(uniforms, { uMap: { value: at.map }, uFit: { value: at.fit }, uTilt: { value: at.tilt }, uSize: { value: at.size } }); else Object.assign(uniforms, { uFit: { value: new THREE.Vector4(0, 0, 1, 0) }, uTilt: { value: new THREE.Vector2(COS, SIN) }, uSize: { value: new THREE.Vector2(1, 1) } });
      const mesh = add(new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), underfoot(new THREE.ShaderMaterial({ defines: at ? { SCENE: 1 } : {}, uniforms, vertexShader: LEVEL_VERTEX, fragmentShader: LAY, toneMapped: false })))); mesh.material.polygonOffset = true; mesh.material.polygonOffsetFactor = -1; mesh.material.polygonOffsetUnits = -4; mesh.position.y = level + .012; mesh.updateMatrix(); mesh.renderOrder = spec.order ?? -4;
    }
    for (const mesh of floor.parts) if (mesh !== floor.relief) Object.assign(mesh.material, underfootBlend); if (this.now === name) this.show(name); return floor;
  }
  /** Las piezas pintadas del prado: un recorte por pieza, todas en una malla. */
  painted({ casts, size: [W, H], pin, unit, at, reach, layer }) {
    const p = [], q = [], ids = [], index = []; for (const [x0, y0, x1, y1, id] of casts) { const foot = (id - 1) / 253 * reach * H, z = at[1] + (foot - pin[1]) / unit / SIN, X = x => at[0] + (x - pin[0]) / unit, Y = y => Math.max(0, foot - y) / unit / COS, Z = y => z + Math.max(0, y - foot) / unit / SIN, n = ids.length; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { p.push(X(x), Y(y), Z(y)); q.push(x / W, 1 - y / H); ids.push(id); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('aId', new THREE.Float32BufferAttribute(ids, 1)); g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uLayer: layer, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, uFall: { value: this.fall }, uSoft: this.soft }, defines: { SHADE: 1 }, vertexShader: PIECE_VERTEX, fragmentShader: PIECE, ...MAX })); mesh.frustumCulled = false; mesh.visible = false; this.dark.add(mesh); return mesh;
  }
  sweep(name) { const floor = this.floors[name]; if (!floor) return; for (const mesh of floor.parts) { if (!floor.plate) mesh.geometry.dispose(); mesh.material.dispose(); } if (floor.pieces) { floor.pieces.removeFromParent(); floor.pieces.geometry.dispose(); floor.pieces.material.dispose(); } floor.root.removeFromParent(); delete this.floors[name]; }
  show(name) { if (this.now !== name) this.light = null; this.now = name; for (const [key, floor] of Object.entries(this.floors)) { const on = key === name; floor.root.visible = on && this.ok; if (floor.pieces) floor.pieces.visible = on && this.ok && !!floor.layer.value; } }
  /** Las tres láminas de un hogar. `info`: lo que cuenta la parcela. */
  async lay(paper, biome, info) {
    if (!await this.kit.open()) return; const name = plateOf(biome), [base, mirror] = HOMES[name], out = info?.garden, field = info?.meadow, back = this.kit.layers.de, garden = out && back[name], names = ['capa_home_' + base, garden && 'capa_garden_' + garden, field && 'capa_prado_' + name]; this.kit.forget(names); const { reach } = this.kit.layers, mine = this.biome = {};
    const set = (key, spec, layer) => { const floor = this.floor(key, spec), sized = floor.peg; if (sized) sized.value.w = reach; this.kit.layer(layer).then(map => { if (this.biome !== mine || this.floors[key] !== floor) return; floor.layer.value = map; if (this.now === key) this.show(key); }).catch(error => this.kit.fail(error)); };
    set('home', { plate: paper.home, mirror, foot: () => paper.spec.door[1] }, names[0]);
    if (out) set('garden', { plate: paper.garden, foot: () => out.door[1] }, names[1]);
    if (field) set('meadow', { plate: paper.meadow, foot: () => field.pin[1], casts: this.kit.layers.prados[name], size: [1024, 1280], pin: field.pin.map(v => v / 2), unit: field.unit / 2, at: field.at, reach }, names[2]);
    this.show(this.now);
  }

  // ---------- Cosas ----------
  /** Apoya un dibujo en el suelo. Vale cualquier objeto de la escena hecho con `card`, `picture`, una criatura o una hoja de muebles; se le sigue allá donde vaya.
   *  `x`, `z`, `h`: dónde se apoya, si aún no está colocado · `kind`: con qué nombre se busca su medida · `feet`: apoyos [x, z, medio ancho, medio fondo] en metros · `level`: altura del suelo que pisa (número o función)
   *  · `lift()`: lo que está en el aire · `loose`: se suelta solo al quitarlo de la escena · `cast`, `contact`: qué sombras echa · `strength`: cuánta (número o función) · `material`: terreno, si no es el del bioma · `bodies`: manchas anchas, además de las de los pies; `body: false`, ninguna · `spot(out)`: dónde pisa, si no es su origen · `blob`: la mancha de antes [ancho, fondo, fuerza], por si el motor no carga. */
  anchor(sprite, options = {}) {
    const { x, z, h } = options; if (x !== undefined) sprite.position.set(x, h ?? sprite.position.y, z ?? sprite.position.z); const pie = { sprite, cast: true, contact: true, strength: 1, level: 0, shades: new Map(), ...options }; this.anchors.add(pie); if (this.kit.ok === false) this.patch(pie); return pie;
  }
  release(pie) { if (!pie || !this.anchors.delete(pie)) return; for (const shade of pie.shades.values()) { shade.removeFromParent(); shade.material.dispose(); } pie.shades.clear(); pie.spare?.removeFromParent(); pie.spare?.material.dispose(); }
  /** La mancha de antes. */
  patch(pie) { if (pie.spare || !pie.blob) return; pie.spare = blob(...pie.blob); pie.sprite.add(pie.spare); }
  retreat() { for (const floor of Object.values(this.floors)) { floor.root.visible = false; if (floor.pieces) floor.pieces.visible = false; } for (const pie of this.anchors) this.patch(pie); this.onRetreat?.(); }
  /** Los apoyos de un dibujo, en metros desde su pie. */
  feetOf(name, frame) {
    const { feet, look } = this.kit, one = feet.cosas[name], print = frame && feet.muebles[name]; if (print) return print.map(([u, v, half]) => { const wide = half * frame.wide, tall = frame.up + frame.low; return [(u - .5) * frame.wide, (frame.low - v * tall) / SIN, wide, Math.max(.04, wide * .42)]; }); if (one) return one.map(([x, z, a, b]) => [x, z, a, b]); const known = name && look.profileFor(name); if (!known) return [[0, 0, .22, .13]]; if (known.kind === 'water' || known.kind === 'wall') return [];
    const [w, d] = known.footprint; return known.contacts ? known.contacts.map(([u, v, a, b]) => [u * w, v * d, a * w / 2, b * d / 2]) : [[0, 0, w / 2, d / 2]];
  }
  drop() { for (const name of Object.keys(this.floors)) this.sweep(name); for (const pie of [...this.anchors]) this.release(pie); this.rub.geometry.dispose(); this.rub.material.dispose(); this.rub.dispose(); this.kit.grounds.delete(this); this.scene.onBeforeRender = () => {}; }

  // ---------- Cada vez que se dibuja ----------
  update(renderer, camera, target) {
    if (!this.ok) return; const floor = this.floors[this.now]; if (!floor) { this.calls = 0; return; } if (!floor.root.visible) this.show(this.now); this.shine(floor); this.calls = 0;
    const { rt } = this.kit, port = renderer.getCurrentViewport(this.shared.uPort.value), k = this.kit.scale / Math.max(1, renderer.getPixelRatio()), w = Math.max(8, Math.round(port.z * k)), h = Math.max(8, Math.round(port.w * k)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    if (floor.plate) this.follow(floor); const yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]), c = Math.cos(yaw), s = Math.sin(yaw), { light } = this, L = light.length;
    this.right = [c, -s]; this.fore = [s, c]; const fx = (light.x * c + light.z * s) * L, fz = (-light.x * s + light.z * c) * L; this.fall.set(fx, fz, 0, 1); this.soft.value = light.softness; let n = 0;
    for (const pie of this.anchors) {
      const seen = shown(pie.sprite, this.scene); if (seen === null && pie.loose) { this.release(pie); continue; } const on = seen && !pie.off, strength = !on ? 0 : typeof pie.strength === 'function' ? pie.strength() : pie.strength, level = typeof pie.level === 'function' ? pie.level() : pie.level;
      if (pie.cast) this.trace(pie, on && strength > .01, fx, fz, level, strength); if (on && pie.contact && strength > .01) n = this.touch(pie, n, level, strength);
    }
    this.rub.count = n; this.rub.visible = n > 0; if (n) { this.rub.instanceMatrix.needsUpdate = true; this.look.needsUpdate = true; }
    const was = renderer.getRenderTarget(), auto = renderer.info.autoReset; renderer.setRenderTarget(rt); renderer.render(this.dark, camera); this.calls = renderer.info.render.calls; renderer.setRenderTarget(target ?? was); renderer.info.autoReset = auto;
  }
  /** La luz: una sola para todo, la que tocan el bioma, la hora y el tiempo. */
  shine(floor) {
    const { look } = this.kit, { biome, phase, weather, snow = 0 } = this.sense(), step = Math.round(Math.min(1, Math.max(0, (snow - .3) / .6)) * 5) / 5, kind = look.MATERIALS[floor.material] ? floor.material : floor.inside || floor.name === 'home' ? 'wood' : look.BIOMES[biome]?.material ?? 'grass', key = [biome, phase, weather, kind, step].join(); const time = performance.now(), dt = Math.min(.1, (time - this.last) / 1000); this.last = time;
    if (this.key !== key || !this.goal) { this.key = key; const to = look.lightFor(look.BIOMES[biome] ? biome : 'mistwood', phase, WEATHERS[weather] ?? weather), ground = look.MATERIALS[kind], white = look.MATERIALS.snow, frost = kind === 'snow' || floor.inside || floor.name === 'home' ? 0 : step * .5; this.goal = { x: to.direction[0], z: to.direction[1], length: to.length, opacity: to.opacity, softness: to.softness, tone: raw(ground.shadow).lerp(raw(white.shadow), frost), soil: raw(ground.soil).lerp(raw(white.soil), frost), grain: ground.detail === 'none' ? 0 : 1, root: new THREE.Vector3(...ROOTS[ground.detail]).lerp(new THREE.Vector3(...ROOTS.snow), frost / .5) }; }
    const g = this.goal, k = this.light ? 1 - Math.exp(-dt * 1.8) : 1, l = this.light ??= { x: g.x, z: g.z, length: 0, opacity: 0, softness: 1, grain: g.grain }; for (const name of ['x', 'z', 'length', 'opacity', 'softness', 'grain']) l[name] += (g[name] - l[name]) * k;
    this.shared.uTone.value.lerp(g.tone, k); this.shared.uSoil.value.lerp(g.soil, k); this.shared.uDeep.value.set(l.opacity * 1.12, 1); this.shared.uGrain.value = l.grain; if (!floor.inside && floor.name !== 'home') outside.uRoot.value.lerp(g.root, k);
  }
  follow(floor) {
    const { mesh, material } = floor.plate, image = material.uniforms.uMap.value?.image; for (const part of floor.parts) { part.matrix.copy(mesh.matrixWorld); part.matrixWorld.copy(mesh.matrixWorld); part.visible = mesh.visible && !!floor.layer.value; } if (!image) return;
    // La lámina y su capa pueden medir distinto: todo se cuenta en puntos de la lámina.
    floor.peg.value.set(floor.foot(), image.height, image.width / mesh.scale.x, floor.peg.value.w); if (floor.name === 'home' && this.house) floor.house.value.set(this.house.width, this.house.back, this.house.corner, 1);
  }
  /** Una sombra por cada dibujo visible de la cosa. */
  trace(pie, on, fx, fz, level, strength) {
    if (!on) { for (const shade of pie.shades.values()) shade.visible = false; return; } for (const shade of pie.shades.values()) shade.used = false;
    const walk = node => {
      if (!node.visible) return; if (castable(node) && !(node.parent?.name && ALOFT.test(node.parent.name)) && !node.userData.unshaded) {
        let shade = pie.shades.get(node); if (!shade || shade.from !== node.material) { if (shade) { shade.removeFromParent(); shade.material.dispose(); } shade = new THREE.Mesh(node.geometry, shadeOf(node.material, this.soft)); shade.from = node.material; shade.matrixAutoUpdate = false; shade.frustumCulled = false; pie.shades.set(node, shade); this.dark.add(shade); }
        shade.geometry = node.geometry; shade.matrixWorld.copy(node.matrixWorld); shade.visible = shade.used = true; const u = node.material.uniforms; shade.material.uniforms.uFall.value.set(fx, fz, level, strength * (u.uFade?.value ?? 1) * (u.uTint?.value.w ?? 1));
      }
      for (const child of node.children) walk(child);
    };
    walk(pie.sprite); for (const [node, shade] of pie.shades) if (!shade.used) { shade.visible = false; if (!node.parent) { shade.removeFromParent(); shade.material.dispose(); pie.shades.delete(node); } }
  }
  /** Las manchas de sus apoyos, que se apagan al levantarse del suelo. */
  touch(pie, n, level, strength) {
    const { sprite } = pie, { right, fore } = this, m = sprite.matrixWorld; let name = (typeof pie.kind === 'function' ? pie.kind() : pie.kind) ?? sprite.name; if (pie.phases) { name = null; for (const one of Object.values(pie.phases())) if (one.visible) { ({ name } = one); break; } if (!name) return n; }
    if (pie.known !== name || !pie.soles) { pie.known = name; pie.soles = (typeof pie.feet === 'function' ? pie.feet() : pie.feet) ?? this.feetOf(name, sprite.userData.frame); const wide = pie.soles.map(f => [f[0] - f[2], f[0] + f[2]]), l = Math.min(...wide.map(f => f[0])), r = Math.max(...wide.map(f => f[1])), full = pie.soles.reduce((sum, f) => sum + f[2] * 2, 0); pie.body = pie.bodies || pie.body === false ? false : pie.soles.length > 1 && full < (r - l) * .42 ? null : pie.soles.length ? [(l + r) / 2, pie.soles.reduce((sum, f) => sum + f[1], 0) / pie.soles.length, (r - l) / 2, Math.max(...pie.soles.map(f => f[3])) * 1.05] : null; }
    if (pie.spot) pie.spot(v3); else v3.setFromMatrixPosition(m); const size = scale3.setFromMatrixScale(m).y || 1, high = Math.max(0, v3.y - level) + (pie.lift?.() ?? 0), k = Math.exp(-2.7 * high) * strength, soil = pie.soil ?? 1; if (high > .9 || k < .02) return n;
    const put = (x, z, a, b, looks) => { if (n >= MOST) return; const X = v3.x + (right[0] * x + fore[0] * z) * size, Z = v3.z + (right[1] * x + fore[1] * z) * size, e = this.rub.instanceMatrix.array, i = n * 16; a *= size * (1 + high * .5); b *= size * (1 + high * .5); e[i] = right[0] * a; e[i + 1] = 0; e[i + 2] = right[1] * a; e[i + 3] = 0; e[i + 4] = 0; e[i + 5] = 1; e[i + 6] = 0; e[i + 7] = 0; e[i + 8] = fore[0] * b; e[i + 9] = 0; e[i + 10] = fore[1] * b; e[i + 11] = 0; e[i + 12] = X; e[i + 13] = level + .006; e[i + 14] = Z; e[i + 15] = 1; this.look.array.set(looks, n * 4); n++; };
    const { body } = pie; for (const [x, z, a, b] of pie.bodies ?? []) put(x, z, a, b, [.19 * k, .22 * k, 0, 0]); if (body) put(body[0], body[1], body[2] * 1.22 + .03, body[3] * 1.35 + .03, [.19 * k, .30 * k, .34 * k * soil, 0]);
    for (const [x, z, a, b] of pie.soles) put(x, z, a * 1.14 + .025, b * 1.2 + .02, [0, 0, .22 * k * soil, .44 * k]); return n;
  }
}
const raw = hex => { const c = new THREE.Color(hex); return c.convertLinearToSRGB(); };
/** Color ya multiplicado por su fuerza: así tierra y sombra van en una sola pasada. */
const underfootBlend = { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
