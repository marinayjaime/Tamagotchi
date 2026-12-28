// El papel: las láminas ilustradas de cada hogar, puestas detrás de lo que se mueve.
// La cámara mira siempre desde la misma altura y casi sin perspectiva, así que un punto del mundo cae siempre en el mismo punto del dibujo.
import * as THREE from '../vendor/three.module.min.js';
import { paint, underfoot } from './paint.js';

/** La única mirada de la app: en esquina y desde media altura, la de las láminas. */
export const YAW = Math.PI / 4, PITCH = .60;
/** Cómo se apoya el plano de la casa en cada lámina (las mismas medidas que `SPEC` en ArtStudio/paper/laminas.py). `door`: píxel donde cae la puerta (0, 0, 1.2);
 *  `unit`: píxeles por metro con la casa de partida; `side`: hacia dónde queda el jardín (1, abajo a la izquierda; -1, abajo a la derecha). */
export const PLATES = {
  mistwood: { door: [310, 935], unit: 92, side: 1 }, pearlcove: { door: [800, 965], unit: 97, side: -1 }, starlitgrove: { door: [330, 990], unit: 92, side: 1 }, dewmeadow: { door: [792, 990], unit: 92, side: -1 },
  cloudisles: { door: [322, 965], unit: 97, side: 1 }, amberwood: { door: [812, 935], unit: 92, side: -1 }, snowlantern: { door: [330, 990], unit: 92, side: 1 }, crystaloasis: { door: [800, 965], unit: 97, side: -1 },
};
export const plateOf = biome => PLATES[biome] ? biome : 'mistwood';
const START = 7.8 + 6.6, FIELD = 92 * 2048 / 2355;

const VERTEX = 'uniform float uFlip; varying vec2 vAt; varying vec2 vReal; varying float vUp; void main() { vUp = 2.; vAt = uFlip > .5 ? vec2(1. - uv.x, uv.y) : uv; vReal = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/** El tiempo sobre la lámina: las hojas se mecen, el mar ondula, los verdes cambian con la estación y la nieve cuaja en lo que no es cielo ni agua. */
export const FRAGMENT = `uniform sampler2D uMap; uniform vec3 uLight; uniform float uLampOn; uniform float uInside; uniform float uVeil; uniform float uTime; uniform float uSnow; uniform float uWet; uniform float uCloud; uniform float uMist; uniform vec4 uTurn; uniform vec3 uHaze; uniform vec2 uSize; uniform float uShow; uniform float uFirm; varying vec2 vAt; varying vec2 vReal; varying float vUp;
  #ifdef PIECE
  vec4 look(vec2 at) { vec4 c = texture2D(uMap, at); return vec4(pow(min(c.rgb / max(c.a, .004), 1.), vec3(2.2)), c.a); }
  #else
  vec4 look(vec2 at) { return texture2D(uMap, at); }
  #endif
  #ifdef CUT
  uniform sampler2D uMask; uniform vec4 uBox;
  #endif
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  float veil(vec2 p) { vec2 q = vec2(.8 * p.x - .6 * p.y, .6 * p.x + .8 * p.y); return cloud(q) * .55 + cloud(vec2(q.y, -q.x) * 1.9 + 7.3) * .29 + cloud(q * 4.1 + 2.7) * .16; }
  float leafy(vec3 s) { return smoothstep(.0, .10, s.g - max(s.r * .93, s.b * 1.05)); }
  float bluish(vec3 s) { return smoothstep(.02, .12, s.b - s.r); }
  void main() {
    vec4 c = look(vAt); vec2 px = vAt * uSize; vec3 s = pow(c.rgb, vec3(1. / 2.2)); float leaf = leafy(s), blue = bluish(s) * (1. - uInside);
    #ifdef PIECE
    if (c.a < .35) discard; c.a = 1.;
    #else
    vec2 sway = vec2(sin(uTime * 1.3 + px.x * .021 + px.y * .013), sin(uTime * 1.1 + px.y * .019)) * vec2(1.5, .8) * leaf + vec2(sin(uTime * .8 + px.y * .06), cos(uTime * .7 + px.x * .04)) * vec2(2.2, 1.4) * blue;
    vec4 d = look(vAt + sway / uSize); if (d.a > c.a - .1) c = d;
    #endif
    #ifdef CUT
    if (texture2D(uMask, (vAt - uBox.xy) / (uBox.zw - uBox.xy)).a < .5) discard;
    #endif
    if (c.a < .01) discard; s = pow(c.rgb, vec3(1. / 2.2)); leaf = leafy(s); vec3 base = s;
    float l = dot(s, vec3(.32, .56, .12)), spot = cloud(px * .011) * .6 + cloud(px * .034) * .4, fine = cloud(px * .16);
    vec3 fall = mix(vec3(.86, .52, .20), vec3(.80, .66, .28), smoothstep(.40, .62, spot)) * (.42 + l * 1.05), cold = mix(vec3(l), vec3(.62, .62, .52) * (.4 + l), .6);
    s += leaf * ((s * vec3(1.05, 1.03, .95) - s) * uTurn.x + (fall - s) * uTurn.z * mix(.45, .85, uInside) + (cold - s) * uTurn.w * .55);
    float flat_ = step(1.5, vUp), moss = smoothstep(-.07, .02, base.g - max(base.r * .93, base.b * 1.05)) * smoothstep(.14, .28, base.g - base.b * 1.05);
    float cover = (1. - blue) * mix(mix(1., max(moss, smoothstep(.55, .74, l)) * .74 + .26, flat_), moss, uInside) * smoothstep(.30, .72, vUp) * smoothstep(1.02 - uSnow * mix(.80, .54, flat_), 1.10 - uSnow * mix(.56, .30, flat_), l * .95 + (cloud(px * .0065) - .5) * .34 + fine * .06 + .16);
#ifdef SCENE
    cover *= 1. - .6 * (1. - moss) * smoothstep(.16, .36, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)));
#else
    cover *= 1. - uFirm * (1. - moss * .45) * smoothstep(.06, .24, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)));
#endif
    // La nieve toma la luz de lo que tapa: así se siguen viendo la hierba, las piedras y el trazo.
    s = mix(s, mix(mix(vec3(.66, .73, .85), vec3(.62, .69, .80), flat_), vec3(.985, .982, .97), smoothstep(.16, .78, l + (fine - .5) * .16)), cover * mix(.86, .74, flat_) * step(.01, uSnow)); s *= mix(vec3(1.), vec3(.70, .76, .78), cover * step(.01, uSnow) * (1. - uInside * .4) * smoothstep(.8, 1.4, uLampOn));
    s *= 1. - uWet * .16 * (1. - uInside) * (1. - uSnow); s *= 1. - uCloud * .13 * (1. - uInside) * smoothstep(.40, .72, veil(px * .0024 + vec2(uTime * .012, uTime * .004)));
    vec2 mid = (vAt - vec2(.5, .47)) * vec2(1.5, 1.35); vec3 light = mix(uLight, vec3(1.03, .91, .76), min(.7, uLampOn * .55) * uInside * smoothstep(1.02, .30, length(mid)));
    vec3 tone = pow(s, vec3(2.2)) * light; float mist = uMist * uVeil * (1. - uInside) * (.04 + .19 * smoothstep(.35, .75, cloud(px * vec2(.0022, .006) + uTime * .03))); tone = mix(tone, uHaze, clamp(mist, 0., .6));
    // Por arriba la lámina acaba en hojas sueltas, no en un corte recto.
    c.a *= mix(1., smoothstep(.0, .012, 1. - vReal.y - .034 * cloud(px * .030) - .018 * cloud(px * .10)), uInside);
    gl_FragColor = vec4(tone, c.a * uShow);\n#include <colorspace_fragment>\n }`;

/** Una lámina plana, de cara a la cámara. */
export class Plate {
  constructor(order = -20, shared = {}, inside = 0) {
    const one = (name, value) => shared[name] || { value };
    this.material = new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uFlip: { value: 0 }, uShow: { value: 1 }, uFirm: { value: .7 }, uSize: { value: new THREE.Vector2(1, 1) }, uInside: { value: inside }, uVeil: { value: 1 }, uLight: paint.uLight, uLampOn: paint.uLampOn, uTime: one('uTime', 0), uSnow: one('uSnow', 0), uWet: one('uWet', 0), uCloud: one('uCloud', 0), uMist: one('uMist', 0), uTurn: one('uTurn', new THREE.Vector4()), uHaze: one('uSky', new THREE.Color()) }, vertexShader: VERTEX, fragmentShader: FRAGMENT });
    const plane = new THREE.PlaneGeometry(1, 1).translate(.5, -.5, 0); if (!inside) { const p = plane.attributes.position, q = plane.attributes.uv; for (let i = 0; i < 4; i++) { const x = q.getX(i) * 1.5 - .25, y = q.getY(i) * 1.5 - .25; q.setXY(i, x, y); p.setXY(i, x, y - 1); } }
    this.mesh = new THREE.Mesh(plane, this.material); this.mesh.renderOrder = order; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  show(texture) { const u = this.material.uniforms; if (texture && !u.uInside.value && texture.wrapS !== THREE.MirroredRepeatWrapping) { texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping; texture.needsUpdate = true; } u.uMap.value = texture; if (texture) u.uSize.value.set(texture.image.width, texture.image.height); this.mesh.visible = !!texture; }
  /** Pone el píxel `at` de la lámina sobre el punto `world`, a `unit` píxeles por metro, mirando hacia `yaw`. Con `flip`, se ve del revés. */
  pin(at, world, unit, yaw, flip = false, pitch = PITCH) {
    const image = this.material.uniforms.uMap.value?.image; if (!image) return; this.material.uniforms.uFlip.value = flip ? 1 : 0; const x = flip ? image.width - at[0] : at[0];
    const m = this.mesh; m.rotation.set(-pitch, yaw, 0, 'YXZ'); m.scale.set(image.width / unit, image.height / unit, 1); m.updateMatrix();
    const off = new THREE.Vector3(x / image.width, -at[1] / image.height, 0).applyMatrix4(m.matrix.clone().setPosition(0, 0, 0)); m.position.copy(world).sub(off);
  }
}

/** Un trozo de la lámina puesto de pie en su sitio, para que se pueda pasar por detrás: el arco del jardín. */
class Cutout {
  constructor(plate, { box, x, z, foot }, mask, unit) {
    const { material } = plate, { width, height } = material.uniforms.uMap.value.image, [x0, y0, x1, y1] = box, up = y => (foot - y) / unit / Math.cos(PITCH), u = [x0 / width, x1 / width], v = [1 - y0 / height, 1 - y1 / height];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x[0], up(y0), z, x[1], up(y0), z, x[1], up(y1), z, x[0], up(y1), z], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u[0], v[0], u[1], v[0], u[1], v[1], u[0], v[1]], 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { CUT: 1 }, uniforms: { ...material.uniforms, uMask: { value: mask }, uBox: { value: new THREE.Vector4(u[0], v[1], u[1], v[0]) } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, toneMapped: false })); this.mesh.frustumCulled = false;
  }
  drop() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
/** Los brillos de las ventanas y los faroles pintados: se encienden al caer la tarde. */
export function glows(spots, uniforms, flat = false) {
  const at = [], q = [], look = [], index = []; for (const spot of spots) { const [x, y, z, r] = spot.length === 4 ? spot : [spot[0], flat ? spot[1] : 0, flat ? 0 : spot[1], spot[2]]; const n = at.length / 3; for (const [u, v] of [[0, 1], [1, 1], [1, 0], [0, 0]]) { at.push(x, y, z); q.push(u, v); look.push(r * 1.5, .9); } index.push(n, n + 2, n + 1, n, n + 3, n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('look', new THREE.Float32BufferAttribute(look, 2)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uLampOn: paint.uLampOn, uK: { value: 1 }, uTime: uniforms.uTime || { value: 0 } }, vertexShader: 'attribute vec2 look; varying vec2 vAt; varying float vK; void main() { vAt = uv; vK = look.y; vec4 p = modelViewMatrix * vec4(position, 1.); p.xy += (uv - .5) * 2. * look.x * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec2 vAt; varying float vK; uniform float uLampOn; uniform float uTime; uniform float uK; void main() { float r = length(vAt - .5) * 2.; float a = uK * pow(max(0., 1. - r), 2.2) * vK * .22 * smoothstep(.35, 1.2, uLampOn) * (.94 + .06 * sin(uTime * 5.3)); if (a < .004) discard; gl_FragColor = vec4(vec3(1., .58, .22) * a, 1.);\n#include <colorspace_fragment>\n }', transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 7; return mesh;
}

/** El paso de un sitio a otro: una hoja de papel cruza la pantalla y, cuando la tapa, detrás ya es otro lugar. */
export class Page {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.k = 0; this.way = 0; this.then = null;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uFrom: { value: -1 }, uTo: { value: -1 }, uAspect: { value: 1 }, uTone: { value: new THREE.Color('#f3e6c8') } }, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vAt; uniform float uFrom; uniform float uTo; uniform float uAspect; uniform vec3 uTone;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
        void main() { vec2 p = vec2(vAt.x * uAspect, vAt.y); float d = (vAt.x + vAt.y * .35) / 1.35, tear = (soft(p * 9.) - .5) * .05 + (soft(p * 34.) - .5) * .014, a = d + tear, w = fwidth(a) + .001; float on = smoothstep(uFrom - w, uFrom + w, a) * (1. - smoothstep(uTo - w, uTo + w, a)); if (on < .01) discard;
          float edge = min(a - uFrom, uTo - a); vec3 c = pow(uTone, vec3(1. / 2.2)); c *= .965 + .05 * soft(p * 70.) + .02 * soft(p * 6.); c = mix(vec3(1., .985, .94), c, smoothstep(.004, .022, edge)); gl_FragColor = vec4(c, on); }` }));
    this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  get busy() { return this.way !== 0; }
  /** `then` se hace con la pantalla tapada. */
  turn(then, seconds = .42) { if (this.busy) return; this.k = 0; this.way = 1; this.pace = 1 / seconds; this.then = then; }
  stop() { this.way = 0; this.then = null; }
  draw(renderer, dt, aspect) {
    if (!this.way) return; const ease = x => x * x * (3 - 2 * x); this.k += dt * this.pace; const u = this.mesh.material.uniforms; u.uAspect.value = aspect;
    if (this.way === 1) { if (this.k >= 1) { this.way = 2; this.k = 0; u.uFrom.value = -.1; u.uTo.value = 2; const { then } = this; this.then = null; then?.(); } else { u.uFrom.value = -.2; u.uTo.value = -.06 + 1.2 * ease(this.k); } }
    else if (this.k >= 1.12) { this.way = 0; return; } else { u.uTo.value = 2; u.uFrom.value = -.06 + 1.2 * ease(Math.max(0, Math.min(1, this.k - .12))); }
    renderer.autoClear = false; renderer.render(this.scene, this.camera); renderer.autoClear = true;
  }
}

const loader = new THREE.TextureLoader(), cache = new Map();
/** Una lámina de Art/paper. Se guarda para no pedirla dos veces. */
export function sheet(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }).catch(error => { cache.delete(url); throw error; }));
  return cache.get(url);
}
/** Suelta de la memoria las láminas de los demás hogares. */
function forget(keep) { for (const [url, task] of cache) if (/(home|field|garden|prado)_/.test(url) && !url.includes('_' + keep + '.')) { cache.delete(url); task.then(t => t.dispose()).catch(() => {}); } }

/** La lámina del hogar y la del campo que lo rodea, y las sombras que echan las cosas sobre ellas. */
export class Paper {
  constructor(scene, uniforms = {}) {
    this.home = new Plate(-19, uniforms, 1); this.field = new Plate(-20, uniforms); this.garden = new Plate(-20, uniforms); this.meadow = new Plate(-20, uniforms); this.extra = new THREE.Group(); this.group = new THREE.Group(); this.group.add(this.field.mesh, this.home.mesh, this.garden.mesh, this.meadow.mesh, this.extra); this.place = 'home'; this.field.material.uniforms.uVeil.value = .4; this.cuts = []; scene.add(this.group); this.biome = null; this.corner = 1; this.size = [3.9, -5.4];
    this.uniforms = uniforms; this.fall = null;
  }
  get side() { return PLATES[this.biome]?.side ?? 1; }
  /** `info`: lo que cuenta la parcela de su jardín y su prado. */
  async setHome(biome, info) {
    const name = plateOf(biome), out = info?.garden, [home, field, garden, mask] = await Promise.all([sheet(`../Art/paper/home_${name}.webp`), sheet(`../Art/paper/field_${name}.webp`), out && sheet(`../Art/paper/${out.plate}.webp`), out?.front.length ? sheet('../Art/paper/arco.webp') : null]); this.biome = name; this.spec = PLATES[name]; forget(name);
    this.home.show(home); this.field.show(field); this.corner = this.spec.side; this.fit(...this.size); this.lay(info, garden, mask); this.enter(this.place);
    if (out) sheet(`../Art/paper/prado_${name}.webp`).then(dressed => { if (this.biome !== name) return; this.meadow.show(dressed); this.enter(this.place); });
  }
  /** El jardín y el prado, cada uno con su lámina, mirados de frente. */
  lay(info, sheetOf, mask) {
    for (const cut of this.cuts) cut.drop(); this.cuts = []; if (this.glow) { this.glow.removeFromParent(); this.glow.geometry.dispose(); this.glow.material.dispose(); this.glow = null; } this.spots = {}; if (!sheetOf) return; const { garden, meadow } = info, field = this.field.material.uniforms.uMap.value;
    this.garden.show(sheetOf); this.meadow.show(field); const door = new THREE.Vector3(0, 0, 1.2), at = new THREE.Vector3(meadow.at[0], 0, meadow.at[1]);
    this.garden.pin(garden.door, door, garden.unit, 0); this.meadow.pin(meadow.pin, at, meadow.unit, 0);
    const spot = (px, world, unit, { width, height }) => ({ px, world, unit, wide: width / unit, tall: height / unit }); this.spots = { garden: spot(garden.door, door, garden.unit, sheetOf.image), meadow: spot(meadow.pin, at, meadow.unit, field.image) };
    this.cuts = mask ? garden.front.map(front => new Cutout(this.garden, front, mask, garden.unit)) : []; for (const cut of this.cuts) this.extra.add(cut.mesh);
    if (garden.glow.length) { this.glow = glows(garden.glow, this.uniforms); this.extra.add(this.glow); }
  }
  /** Con las capas puestas, el arco ya tapa por sí mismo. */
  set layered(on) { for (const cut of this.cuts) cut.mesh.visible = !on; }
  /** Qué se ve: 'home', 'garden' o 'meadow'. */
  enter(place) { this.place = place; const home = place === 'home'; this.home.mesh.visible = this.field.mesh.visible = home; this.garden.mesh.visible = this.extra.visible = place === 'garden'; this.meadow.mesh.visible = place === 'meadow'; }
  /** Cuánto cabe de alto, en metros de pantalla, sin salirse del dibujo. */
  room(place, aspect) { const s = this.spots[place]; return s ? Math.min(s.tall, s.wide / aspect) * .965 : 99; }
  /** Deja `at` donde la vista, de `wide` por `tall` metros y corrida `low` hacia abajo, no se salga de la lámina. `far`: a qué distancia está la cámara, que lo de atrás encoge un poco. */
  leash(place, at, wide, tall, low = 0, far = 60) {
    const s = this.spots[place]; if (!s) return at; const within = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)), sin = Math.sin(PITCH), cos = Math.cos(PITCH), deep = far * sin / cos;
    const up = tall / 2 - low, down = tall / 2 + low, back = 1 / (1 - up / deep), above = up * back + .2, below = down / (1 + down / deep) + .05, half = wide / 2 * back + .04;
    const x = s.px[0] / s.unit + at.x - s.world.x, y = s.px[1] / s.unit + (at.z - s.world.z) * sin - at.y * cos; at.x += within(x, half, s.wide - half) - x; at.z += (within(y, above, s.tall - below) - y) / sin; return at;
  }
  /** En casa: que al acercarse no asome el canto de la lámina. `wide`: metros que caben a lo ancho. */
  keep(at, wide) {
    const image = this.home.material.uniforms.uMap.value?.image; if (!image) return; const unit = image.width / this.home.mesh.scale.x, x = this.home.material.uniforms.uFlip.value > .5 ? image.width - this.spec.door[0] : this.spec.door[0], cos = Math.cos(this.corner * YAW), sin = Math.sin(this.corner * YAW), rim = 34 / unit;
    const low = -x / unit + rim + wide / 2, high = (image.width - x) / unit - rim - wide / 2, now = at.x * cos - (at.z - 1.2) * sin, by = (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, now))) - now; at.x += by * cos; at.z -= by * sin;
  }
  /** Se mira desde la otra esquina: la lámina se da la vuelta. */
  turn(corner) { this.corner = corner; this.fit(...this.size); }
  /** Con cada ampliación la lámina crece con el plano; la puerta no se mueve. */
  fit(width, back) {
    this.size = [width, back]; if (!this.spec) return; const flip = this.corner !== this.spec.side, yaw = this.corner * YAW;
    this.home.pin(this.spec.door, new THREE.Vector3(0, 0, 1.2), this.spec.unit * START / (width * 2 + 1.2 - back), yaw, flip); this.field.pin([1024, 1280], new THREE.Vector3(0, 0, 0), FIELD, yaw, flip);
  }
}

/** La penumbra al pie de los muebles y en los rincones, pintada sobre el suelo de la casa. */
export function shadeFloor(nook) {
  const material = underfoot(new THREE.ShaderMaterial({ uniforms: { uNook: { value: nook }, uHouse: { value: new THREE.Vector2(3.9, -5.4) } }, toneMapped: false, vertexShader: 'varying vec3 vSpot; void main() { vSpot = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uNook; uniform vec2 uHouse; varying vec3 vSpot; void main() { if (vSpot.z < uHouse.y || vSpot.z > 1.2 || abs(vSpot.x) > uHouse.x) discard; float deep = texture2D(uNook, (vSpot.xz - vec2(-7., -10.4)) / vec2(14., 12.8)).r; if (deep < .01) discard; gl_FragColor = vec4(.042, .014, .006, .36 * deep); }' }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), material); mesh.position.set(0, .012, -.5); mesh.renderOrder = -8; mesh.name = 'shade'; return mesh;
}
