// El papel: las láminas ilustradas de cada hogar, puestas detrás de lo que se mueve.
// La cámara mira siempre desde la misma altura y casi sin perspectiva, así que un punto del mundo cae siempre en el mismo punto del dibujo.
import * as THREE from '../vendor/three.module.min.js';
import { paint } from './paint.js';

/** La única mirada de la app: en esquina y desde media altura, la de las láminas. */
export const YAW = Math.PI / 4, PITCH = .60;
/** Cómo se apoya el plano de la casa en cada lámina (las mismas medidas que `SPEC` en ArtStudio/paper/laminas.py). `door`: píxel donde cae la puerta (0, 0, 1.2);
 *  `unit`: píxeles por metro con la casa de partida; `side`: hacia dónde queda el jardín (1, abajo a la izquierda; -1, abajo a la derecha). */
export const PLATES = {
  mistwood: { door: [310, 935], unit: 92, side: 1 }, pearlcove: { door: [800, 1010], unit: 88, side: -1 }, starlitgrove: { door: [330, 990], unit: 92, side: 1 }, dewmeadow: { door: [792, 990], unit: 92, side: -1 },
  cloudisles: { door: [322, 1010], unit: 88, side: 1 }, amberwood: { door: [812, 935], unit: 92, side: -1 }, snowlantern: { door: [330, 990], unit: 92, side: 1 }, crystaloasis: { door: [800, 1010], unit: 88, side: -1 },
};
export const plateOf = biome => PLATES[biome] ? biome : 'mistwood';
const START = 7.8 + 6.6, FIELD = 92 * 2048 / 2355;

const VERTEX = 'uniform float uFlip; varying vec2 vAt; varying vec2 vReal; void main() { vAt = uFlip > .5 ? vec2(1. - uv.x, uv.y) : uv; vReal = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/** El tiempo sobre la lámina: las hojas se mecen, el mar ondula, los verdes cambian con la estación y la nieve cuaja en lo que no es cielo ni agua. */
const FRAGMENT = `uniform sampler2D uMap; uniform vec3 uLight; uniform float uLampOn; uniform float uInside; uniform float uTime; uniform float uSnow; uniform float uWet; uniform float uCloud; uniform float uMist; uniform vec4 uTurn; uniform vec3 uHaze; uniform vec2 uSize; uniform float uShow; varying vec2 vAt; varying vec2 vReal;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  float leafy(vec3 s) { return smoothstep(.0, .10, s.g - max(s.r * .93, s.b * 1.05)); }
  float bluish(vec3 s) { return smoothstep(.02, .12, s.b - s.r); }
  void main() {
    vec4 c = texture2D(uMap, vAt); vec2 px = vAt * uSize; vec3 s = pow(c.rgb, vec3(1. / 2.2)); float leaf = leafy(s), blue = bluish(s) * (1. - uInside);
    vec2 sway = vec2(sin(uTime * 1.3 + px.x * .021 + px.y * .013), sin(uTime * 1.1 + px.y * .019)) * vec2(1.5, .8) * leaf + vec2(sin(uTime * .8 + px.y * .06), cos(uTime * .7 + px.x * .04)) * vec2(2.2, 1.4) * blue;
    vec4 d = texture2D(uMap, vAt + sway / uSize); if (d.a > c.a - .1) c = d; if (c.a < .01) discard; s = pow(c.rgb, vec3(1. / 2.2)); leaf = leafy(s);
    float l = dot(s, vec3(.32, .56, .12)), spot = cloud(px * .011) * .6 + cloud(px * .034) * .4, fine = cloud(px * .16);
    vec3 fall = mix(vec3(.86, .52, .20), vec3(.80, .66, .28), smoothstep(.40, .62, spot)) * (.42 + l * 1.05), cold = mix(vec3(l), vec3(.62, .62, .52) * (.4 + l), .6);
    s += leaf * ((s * vec3(1.05, 1.03, .95) - s) * uTurn.x + (fall - s) * uTurn.z * mix(.45, .85, uInside) + (cold - s) * uTurn.w * .55);
    float cover = (1. - blue) * mix(1., leaf, uInside) * smoothstep(1.02 - uSnow * .98, 1.10 - uSnow * .80, l * .95 + (cloud(px * .0065) - .5) * .34 + fine * .06 + .16); s = mix(s, mix(vec3(.80, .85, .92), vec3(.975, .975, .96), smoothstep(.12, .62, l + (fine - .5) * .16)), cover * .90 * step(.01, uSnow));
    s *= 1. - uWet * .16 * (1. - uInside) * (1. - uSnow); s *= 1. - uCloud * .13 * (1. - uInside) * smoothstep(.45, .65, cloud(px * .0024 + vec2(uTime * .012, uTime * .004)));
    vec2 mid = (vAt - vec2(.5, .47)) * vec2(1.5, 1.35); vec3 light = mix(uLight, vec3(1.02, .84, .63), min(.86, uLampOn * .62) * uInside * smoothstep(1.02, .30, length(mid)));
    vec3 tone = pow(s, vec3(2.2)) * light; float mist = uMist * (1. - uInside) * (.25 + .6 * smoothstep(.35, .75, cloud(px * vec2(.0022, .006) + uTime * .03))); tone = mix(tone, uHaze, clamp(mist, 0., .8));
    gl_FragColor = vec4(tone, c.a * uShow);\n#include <colorspace_fragment>\n }`;

/** Una lámina plana, de cara a la cámara. */
export class Plate {
  constructor(order = -20, shared = {}, inside = 0) {
    const one = (name, value) => shared[name] || { value };
    this.material = new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uFlip: { value: 0 }, uShow: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uInside: { value: inside }, uLight: paint.uLight, uLampOn: paint.uLampOn, uTime: one('uTime', 0), uSnow: one('uSnow', 0), uWet: one('uWet', 0), uCloud: one('uCloud', 0), uMist: one('uMist', 0), uTurn: one('uTurn', new THREE.Vector4()), uHaze: one('uSky', new THREE.Color()) }, vertexShader: VERTEX, fragmentShader: FRAGMENT });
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

const loader = new THREE.TextureLoader(), cache = new Map();
/** Una lámina de Art/paper. Se guarda para no pedirla dos veces. */
export function sheet(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }).catch(error => { cache.delete(url); throw error; }));
  return cache.get(url);
}
/** Suelta de la memoria las láminas de los demás hogares. */
function forget(keep) { for (const [url, task] of cache) if (/(home|field)_/.test(url) && !url.includes('_' + keep + '.')) { cache.delete(url); task.then(t => t.dispose()).catch(() => {}); } }

/** La lámina del hogar y la del campo que lo rodea, y las sombras que echan las cosas sobre ellas. */
export class Paper {
  constructor(scene, uniforms = {}) {
    this.home = new Plate(-19, uniforms, 1); this.field = new Plate(-20, uniforms); this.group = new THREE.Group(); this.group.add(this.field.mesh, this.home.mesh); scene.add(this.group); this.biome = null; this.corner = 1; this.size = [3.9, -5.4];
    this.uniforms = uniforms; this.fall = null;
  }
  get side() { return PLATES[this.biome]?.side ?? 1; }
  async setHome(biome) {
    const name = plateOf(biome), [home, field] = await Promise.all([sheet(`../Art/paper/home_${name}.webp`), sheet(`../Art/paper/field_${name}.webp`)]); this.biome = name; this.spec = PLATES[name]; forget(name);
    this.home.show(home); this.field.show(field); this.corner = this.spec.side; this.fit(...this.size);
  }
  /** Se mira desde la otra esquina: la lámina se da la vuelta. */
  turn(corner) { this.corner = corner; this.fit(...this.size); }
  /** Con cada ampliación la lámina crece con el plano; la puerta no se mueve. */
  fit(width, back) {
    this.size = [width, back]; if (!this.spec) return; const flip = this.corner !== this.spec.side, yaw = this.corner * YAW;
    this.home.pin(this.spec.door, new THREE.Vector3(0, 0, 1.2), this.spec.unit * START / (width * 2 + 1.2 - back), yaw, flip); this.field.pin([1024, 1280], new THREE.Vector3(0, 0, 0), FIELD, yaw, flip);
  }
}

/** Suelo invisible que solo enseña sombras: las del sol y la penumbra al pie de los muebles. */
export function shadeFloor(nook) {
  const material = new THREE.ShadowMaterial({ color: '#3a2013', opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); material.userData.house = { value: new THREE.Vector2(3.9, -5.4) };
  material.onBeforeCompile = shader => { shader.uniforms.uNook = { value: nook }; shader.uniforms.uHouse = material.userData.house;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvSpot = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNook; uniform vec2 uHouse; varying vec3 vSpot;').replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', 'if (vSpot.z < uHouse.y || vSpot.z < 1.2 && abs(vSpot.x) > uHouse.x) discard; float deep = texture2D(uNook, (vSpot.xz - vec2(-7., -10.4)) / vec2(14., 12.8)).r * step(vSpot.z, 1.2); gl_FragColor = vec4(color, max(opacity * (1. - getShadowMask()), .34 * deep));'); };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), material); mesh.position.set(0, .004, -.5); mesh.receiveShadow = true; mesh.renderOrder = -10; mesh.name = 'shade'; return mesh;
}
