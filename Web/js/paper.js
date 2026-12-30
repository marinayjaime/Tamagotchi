// El papel: las láminas ilustradas de cada hogar, puestas detrás de lo que se mueve.
// La cámara mira siempre desde la misma altura y casi sin perspectiva, así que un punto del mundo cae siempre en el mismo punto del dibujo.
import * as THREE from '../vendor/three.module.min.js';
import { paint, underfoot } from './paint.js';
import { openSprites, source, atlas } from './sprites.js';
import { openVivo, Grove } from './vivo.js';

/** La mirada de siempre: en esquina y desde media altura, la de las láminas de V5. */
export const YAW = Math.PI / 4, PITCH = .60;
/** Cómo se apoya el plano de la casa en cada lámina (las mismas medidas que `HomeShell.swift`, con el paisaje que añade ArtStudio/paper/hogares.py). `door`: píxel donde cae la puerta (0, 0, 1.2);
 *  `unit`: píxeles por metro con la casa de partida; `side`: hacia dónde queda el jardín (1, abajo a la izquierda; -1, abajo a la derecha); `base`: la lámina de Codex de la que sale, y si va del revés.
 *  Las de NIDO V6 traen además su propia mirada (`yaw`, `pitch`), su tamaño (`size`), a dónde se mira (`heart`), cuántos píxeles de ancho se ven (`wide`), cuánto crece el dibujo con cada ampliación (`grow`; 1, lo mismo que la casa),
 *  lo que tiene vida propia (`alive`: su nombre en vivo.json; `vida_*.webp` dice qué es cielo, agua y casa) y sus lámparas pintadas (`lamps`). Lo prepara ArtStudio/paper/rocio.py. */
export const PLATES = {
  mistwood: { door: [838, 1222], unit: 92, side: 1, base: 'mistwood' }, pearlcove: { door: [1298, 1145], unit: 97, side: -1, base: 'pearlcove' }, starlitgrove: { door: [788, 1240], unit: 92, side: 1, base: 'starlitgrove' },
  amberwood: { door: [1385, 1247], unit: 85, side: -1, base: 'amberwood' }, cloudisles: { door: [611, 1314], unit: 94, side: 1, base: 'cloudisles' }, crystaloasis: { door: [1420, 1253], unit: 91, side: -1, base: 'crystaloasis' },
  dewmeadow: { door: [1252, 1125], unit: 85, side: -1, base: 'dewmeadow', yaw: .738, pitch: Math.asin(.269), size: [2048, 2096], heart: [1024, 760], wide: 935, grow: .6, lamps: [[1001, 474, .95], [1256, 700, .95]], alive: 'home' }, snowlantern: { door: [771, 1330], unit: 80, side: 1, base: 'snowlantern' },
};
const CLASSIC = { yaw: YAW, pitch: PITCH, size: [2048, 2560], heart: [1024, 800], grow: 1 };
export const plateOf = biome => PLATES[biome] ? biome : 'mistwood';
const START = 7.8 + 6.6, RIM = 34;
/** Lo claros que son el suelo y la pared pintados: lo que se ponga encima toma sus mismas sombras (ArtStudio/paper/salas.py). */
const TONE = { mistwood: [0.63, 0.48], pearlcove: [0.746, 0.631], starlitgrove: [0.53, 0.691], amberwood: [0.582, 0.703], cloudisles: [0.886, 0.672], crystaloasis: [0.736, 0.624], dewmeadow: [0.642, 0.776], snowlantern: [0.602, 0.771] };

const VERTEX = 'uniform float uFlip; varying vec2 vAt; varying vec2 vReal; varying float vUp; void main() { vUp = 2.; vAt = uFlip > .5 ? vec2(1. - uv.x, uv.y) : uv; vReal = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/** Ruido suave, hecho una vez y repetido: calcularlo en cada punto era lo más caro de toda la escena. */
const noise = (() => {
  const N = 64, K = 4, side = N * K, seed = new Float32Array(N * N), data = new Uint8Array(side * side); let s = 20261; for (let i = 0; i < seed.length; i++) { s = (s * 48271) % 2147483647; seed[i] = s / 2147483647; }
  const at = (x, y) => seed[(y % N) * N + x % N], ease = f => f * f * (3 - 2 * f), mix = (a, b, k) => a + (b - a) * k;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const i = Math.floor(x / K), j = Math.floor(y / K), u = ease((x % K + .5) / K), v = ease((y % K + .5) / K); data[y * side + x] = Math.round(255 * mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)); }
  const map = new THREE.DataTexture(data, side, side, THREE.RedFormat); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.unpackAlignment = 1; map.needsUpdate = true; return map;
})();
/** El cielo de cada momento, para las láminas que lo tienen aparte: colores de arriba y del horizonte, cuánto tapan al pintado y cuánto es de noche. Los mueve `Stage` con la hora. */
export const air = { uSkyTop: { value: new THREE.Color('#8fb8d6') }, uSkyLow: { value: new THREE.Color('#dcecf2') }, uSkyMix: { value: 0 }, uNight: { value: 0 } };
/** El tiempo sobre la lámina: las hojas se mecen, el mar ondula, los verdes cambian con la estación y la nieve cuaja en lo que no es cielo ni agua. */
export const FRAGMENT = `uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 uCosy; uniform float uLampOn; uniform float uVeil; uniform float uTime; uniform float uSnow; uniform float uWet; uniform float uCloud; uniform float uMist; uniform vec4 uTurn; uniform vec3 uHaze; uniform vec2 uSize; uniform float uShow; uniform float uFirm; varying vec2 vAt; varying vec2 vReal; varying float vUp;
  #ifndef HOUSE
  uniform float uInside;
  #endif
  #ifdef PIECE
  vec4 look(vec2 at) { vec4 c = texture2D(uMap, at); return vec4(pow(min(c.rgb / max(c.a, .004), 1.), vec3(2.2)), c.a); }
  #else
  vec4 look(vec2 at) { return texture2D(uMap, at); }
  #endif
  #ifdef CUT
  uniform sampler2D uMask; uniform vec4 uBox;
  #endif
  uniform sampler2D uNoise; float cloud(vec2 p) { return texture2D(uNoise, p / 64.).r; }
  float veil(vec2 p) { vec2 q = vec2(.8 * p.x - .6 * p.y, .6 * p.x + .8 * p.y); return cloud(q) * .55 + cloud(vec2(q.y, -q.x) * 1.9 + 7.3) * .29 + cloud(q * 4.1 + 2.7) * .16; }
  float leafy(vec3 s) { return smoothstep(.0, .10, s.g - max(s.r * .93, s.b * 1.05)); }
  float bluish(vec3 s) { return smoothstep(.02, .12, s.b - s.r); }
  #ifdef SPRIG
  varying vec2 vPx; varying float vFree; varying float vKind; varying float vGlow;
  #define ALIVE 1
  #endif
  #ifdef ALIVE
  uniform sampler2D uLife; uniform float uAlive; uniform vec3 uRing; uniform vec2 uFlow; uniform float uHorizon; uniform vec3 uSkyTop; uniform vec3 uSkyLow; uniform float uSkyMix; uniform float uNight; uniform float uRain;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 heaven(float y) { return mix(uSkyLow, uSkyTop, smoothstep(0., 1., clamp((y - uSize.y + uHorizon) / uHorizon, 0., 1.))); }
  #endif
  #ifdef HOUSE
  uniform sampler2D uRoom; uniform sampler2D uTiles; uniform sampler2D uPaper; uniform float uMirror; uniform vec2 uCover; uniform vec2 uTone; uniform vec4 uPin; uniform vec3 uLook;
  vec3 room() { return texture2D(uRoom, vec2(uMirror > .5 ? 1. - vAt.x : vAt.x, vAt.y)).rgb; }
  // El suelo y el papel elegidos van debajo de las sombras de la propia lámina: el dibujo se aclara y se oscurece igual.
  vec3 dress(vec3 s, vec3 at) {
    vec3 soft = pow(texture2D(uMap, vAt, 4.5).rgb, vec3(1. / 2.2)); float l = dot(soft, vec3(.32, .56, .12)), ink = clamp(dot(s, vec3(.32, .56, .12)) / max(l, .05), .35, 1.);
    vec2 q = vec2(vAt.x * uSize.x, (1. - vAt.y) * uSize.y) - uPin.xy; vec2 w = vec2(q.x, q.y / uLook.z) / uPin.z, g = vec2(w.x * uLook.y + w.y * uLook.x, w.y * uLook.y - w.x * uLook.x);
    if (uCover.x * at.b > .01) s = mix(s, pow(texture2D(uTiles, g / .6).rgb, vec3(1. / 2.2)) * clamp(l / uTone.x, .55, 1.12), uCover.x * at.b);
    if (uCover.y * at.g > .01) s = mix(s, pow(texture2D(uPaper, vec2(q.x, -q.y) / uPin.z / .62).rgb, vec3(1. / 2.2)) * clamp(l / uTone.y, .55, 1.12) * mix(1., ink, .55), uCover.y * at.g);
    return s;
  }
  #endif
  void main() {
    #ifdef HOUSE
    vec3 at = room(); float uInside = at.r;
    #endif
    #ifdef SPRIG
    vec2 px = vPx;
    if (vKind > 5.5) { float g = pow(max(0., 1. - length(vAt * 2. - 1.)), 2.2) * vGlow; if (g < .01) discard; gl_FragColor = vec4(mix(vec3(.95, .62, .12), vec3(1., .93, .55), g), min(1., g * 1.25)); \n#include <colorspace_fragment>\n return; }
    #else
    vec2 px = vAt * uSize;
    #endif
    vec4 c = look(vAt); vec3 s = pow(c.rgb, vec3(1. / 2.2)); float leaf = leafy(s), blue = bluish(s) * (1. - uInside);
    #ifdef ALIVE
    // La capa de vida: g, agua · b, casa · r, cielo o, en el agua, lo lejos que está la orilla.
    vec3 life = texture2D(uLife, px / uSize).rgb * uAlive; float water = life.g, sky = life.r * (1. - smoothstep(.0, .04, water)), shore = life.r;
    #endif
    #ifdef SPRIG
    if (life.b > .5 && vFree < .5) discard; if (vKind > 2.5 && vKind < 3.5) c.a *= sky * mix(1., .55, uNight); if (vKind > 4.5) c.a *= smoothstep(.5, .9, water) * vGlow; if (c.a < .01) discard; water = 0.; sky = 0.; blue = 0.;
    #else
    #ifdef PIECE
    if (c.a < .35) discard; c.a = 1.;
    #else
    #ifdef ALIVE
    float wave = 0.; vec2 flow = uFlow, f = vec2(0.);
    if (uAlive > .5) {
      if (water > .01) {
        // El dibujo del agua baja con la corriente en dos pasadas que se relevan, y al llegar a la orilla se frena: las piedras no se mueven.
        vec2 y = px; float free = water * smoothstep(.10, .75, shore), t = uTime * .11 + cloud(px * .012) * .6, a = fract(t), b = fract(t + .5), ring = length((y - uRing.xy) * vec2(1., 2.3)), age = uRing.z;
        if (age < 4.) wave = water * exp(-age * 1.1) * (smoothstep(15., 3., abs(ring - 14. - age * 105.)) + .7 * smoothstep(12., 2., abs(ring - age * 62.)));
        vec2 wob = (vec2(cloud(px * .035 + vec2(uTime * .33, -uTime * .21)), cloud(px * .035 + vec2(17.3 - uTime * .27, uTime * .31))) - .5) * 5. * water * smoothstep(.0, .3, shore) + vec2(1., .5) * sin((ring - age * 120.) * .28) * wave * 6.;
        vec4 one = look(vAt + (wob - flow * (a - .5) * 30. * free) / uSize), two = look(vAt + (wob - flow * (b - .5) * 30. * free) / uSize); c = mix(one, two, abs(a * 2. - 1.));
      }
    } else
    #endif
    { vec2 sway = vec2(sin(uTime * 1.3 + px.x * .021 + px.y * .013), sin(uTime * 1.1 + px.y * .019)) * vec2(1.5, .8) * leaf + vec2(sin(uTime * .8 + px.y * .06), cos(uTime * .7 + px.x * .04)) * vec2(2.2, 1.4) * blue; vec4 d = look(vAt + sway / uSize); if (d.a > c.a - .1) c = d; }
    #endif
    #endif
    #ifdef CUT
    if (texture2D(uMask, (vAt - uBox.xy) / (uBox.zw - uBox.xy)).a < .5) discard;
    #endif
    if (c.a < .01) discard; s = pow(c.rgb, vec3(1. / 2.2)); leaf = leafy(s);
    #ifdef HOUSE
    s = dress(s, at); leaf *= 1. - max(at.b * uCover.x, at.g * uCover.y);
    #endif
    #ifdef ALIVE
    if (uAlive > .5) { leaf *= 1. - life.b; blue = max(blue * (1. - life.b) * (1. - water) * step(.5, sky), water); }
    #ifndef SPRIG
    if (water > .01) {
      // Vetas que bajan con la corriente, reflejos que se encienden y se apagan, y el agua que lame la orilla.
      vec2 q = vec2(dot(px, uFlow), dot(px, vec2(-uFlow.y, uFlow.x))); float deep = smoothstep(.10, .5, shore), slow = cloud(q * .012 + vec2(-uTime * .05, uTime * .03));
      float vein = smoothstep(.66, .78, cloud(vec2(q.x * .021 - uTime * .42, q.y * .13 + slow * 3.))) * (.4 + .8 * slow), glint = smoothstep(.74, .90, cloud(vec2(q.x * .055 - uTime * .7, q.y * .24 + uTime * .06))) * smoothstep(.45, .75, cloud(q * .017 + uTime * .13));
      float lap = .13 + .07 * sin(uTime * .85 + cloud(px * .02) * 9.), foam = smoothstep(.055, .0, abs(shore - lap)) * (.35 + .65 * cloud(px * .06 + uTime * .1));
      s *= 1. + (slow - .5) * .14 * deep; s = mix(s, mix(vec3(.93, .97, .95), vec3(.80, .86, 1.), uNight), water * min(.85, deep * (vein * .20 + glint * .42) + foam * .34 + wave * .9));
    }
    #endif
    #endif
    vec3 base = s;
    float l = dot(s, vec3(.32, .56, .12));
    if (leaf > .01 && uTurn.x + uTurn.z + uTurn.w > .01) {
    float spot = cloud(px * .011) * .6 + cloud(px * .034) * .4;
    vec3 fall = mix(vec3(.86, .52, .20), vec3(.80, .66, .28), smoothstep(.40, .62, spot)) * (.42 + l * 1.05), cold = mix(vec3(l), vec3(.62, .62, .52) * (.4 + l), .6);
    s += leaf * ((s * vec3(1.05, 1.03, .95) - s) * uTurn.x + (fall - s) * uTurn.z * mix(.45, .85, uInside) + (cold - s) * uTurn.w * .55); }
    #ifdef ALIVE
    // En invierno los caminos y la madera de fuera también pierden color.
    if (uTurn.w > .01) s = mix(s, vec3(l * 1.08 + .05) * vec3(1.03, 1., .95), uTurn.w * .5 * uAlive * (1. - life.b) * (1. - leaf) * (1. - water) * (1. - sky) * (1. - uInside));
    #endif
    if (uSnow > .005) { float fine = cloud(px * .16);
    float flat_ = step(1.5, vUp), moss = smoothstep(-.07, .02, base.g - max(base.r * .93, base.b * 1.05)) * smoothstep(.14, .28, base.g - base.b * 1.05);
    float cover = (1. - blue) * mix(mix(1., max(moss, smoothstep(.55, .74, l)) * .74 + .26, flat_), moss, uInside) * smoothstep(.30, .72, vUp) * smoothstep(1.02 - uSnow * mix(.80, .54, flat_), 1.10 - uSnow * mix(.56, .30, flat_), l * .95 + (cloud(px * .0065) - .5) * .34 + fine * .06 + .16);
#ifdef SCENE
    cover *= 1. - .6 * (1. - moss) * smoothstep(.16, .36, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)));
#else
    cover *= 1. - uFirm * (1. - moss * .45) * smoothstep(.06, .24, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)));
#endif
#ifdef ALIVE
    // Aquí la primera helada cuaja poco a poco y no a corros.
    cover *= mix(1., smoothstep(.05, .45, uSnow), uAlive);
#endif
#ifdef HOUSE
    // Lo que ya es blanco de por sí (las nubes, la nieve pintada) se queda como está dibujado.
    cover *= 1. - .92 * smoothstep(.74, .86, dot(pow(texture2D(uMap, vAt, 4.5).rgb, vec3(1. / 2.2)), vec3(.32, .56, .12)));
#endif
    // La nieve toma la luz de lo que tapa: así se siguen viendo la hierba, las piedras y el trazo.
    s = mix(s, mix(mix(vec3(.66, .73, .85), vec3(.62, .69, .80), flat_), vec3(.985, .982, .97), smoothstep(.16, .78, l + (fine - .5) * .16)), cover * mix(.86, .74, flat_) * step(.01, uSnow)); s *= mix(vec3(1.), vec3(.70, .76, .78), cover * step(.01, uSnow) * (1. - uInside * .4) * smoothstep(.8, 1.4, uLampOn)); }
    s *= 1. - uWet * .16 * (1. - uInside) * (1. - uSnow); if (uCloud > .005) s *= 1. - uCloud * mix(vec3(.13), vec3(.13, .11, .04), smoothstep(.62, .84, l)) * (1. - uInside) * smoothstep(.40, .72, veil(px * .0024 + vec2(uTime * .012, uTime * .004)));
    #ifdef HOUSE
    vec2 mid = (vAt - vec2(.5, .68)) * vec2(2.74, 2.46);
    #else
    vec2 mid = (vAt - vec2(.5, .47)) * vec2(1.5, 1.35);
    #endif
    vec3 light = mix(uLight, uCosy, min(.7, uLampOn * .55) * uInside * smoothstep(1.02, .30, length(mid)));
    vec3 tone = pow(s, vec3(2.2)) * light;
    #ifdef ALIVE
    if (uAlive > .5) {
      // De noche el campo se apaga y el cielo es otro, con estrellas; el agua recoge su color.
      tone *= 1. - .24 * uNight * (1. - uInside) * (1. - sky); float up = px.y;
      if (water > .01) tone = mix(tone, heaven(uSize.y - uHorizon * .7) * .8, water * uSkyMix * .30);
      if (sky > .01) { vec3 high = heaven(up); if (uNight > .3) { vec2 g = px / 34., i = floor(g), o = vec2(hash(i), hash(i + 41.7)) * .7 + .15; float k = hash(i + 9.1); high += vec3(.95, .93, .80) * step(.55, k) * smoothstep(.055 + .05 * fract(k * 7.), .0, length(fract(g) - o)) * (.55 + .45 * sin(uTime * (.6 + k) + k * 40.)) * smoothstep(.3, .9, uNight) * (1. - uCloud) * smoothstep(uSize.y - uHorizon, uSize.y - uHorizon * .55, up); } tone = mix(tone, high, sky * uSkyMix * step(vUp, 3.)); }
    }
    #endif
    if (uMist > .005) { float mist = uMist * uVeil * (1. - uInside) * (.04 + .19 * smoothstep(.35, .75, cloud(px * vec2(.0022, .006) + uTime * .03))); tone = mix(tone, uHaze, clamp(mist, 0., .6)); }
    gl_FragColor = vec4(tone, c.a * uShow);\n#include <colorspace_fragment>\n }`;

/** Una lámina plana, de cara a la cámara. */
export class Plate {
  /** `house`: es la del hogar, con su sala, su suelo y sus paredes. `inside`: toda ella es un interior. `alive`: con su capa de vida, el árbol responde y el agua corre. */
  constructor(order = -20, shared = {}, { house = false, inside = false, alive = false } = {}) {
    const one = (name, value) => shared[name] || { value };
    this.material = new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uFlip: { value: 0 }, uShow: { value: 1 }, uFirm: { value: .7 }, uSize: { value: new THREE.Vector2(1, 1) }, uInside: { value: inside ? 1 : 0 }, uCosy: paint.uCosy, uVeil: { value: 1 }, ...(house ? { uRoom: { value: null }, uTiles: { value: null }, uPaper: { value: null }, uMirror: { value: 0 }, uCover: { value: new THREE.Vector2() }, uTone: { value: new THREE.Vector2(1, 1) }, uPin: { value: new THREE.Vector4() }, uLook: { value: new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, Math.sin(PITCH)) } } : {}), ...(house || alive ? { uLife: { value: null }, uAlive: { value: 0 }, uRing: { value: new THREE.Vector3(0, 0, 99) }, uFlow: { value: new THREE.Vector2(-.8, -.6) }, uHorizon: { value: 300 }, uWind: one('uWind', 1), uRain: one('uRain', 0), ...air } : {}), uNoise: { value: noise }, uLight: paint.uLight, uLampOn: paint.uLampOn, uTime: one('uTime', 0), uSnow: one('uSnow', 0), uWet: one('uWet', 0), uCloud: one('uCloud', 0), uMist: one('uMist', 0), uTurn: one('uTurn', new THREE.Vector4()), uHaze: one('uSky', new THREE.Color()) }, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ...(house && { HOUSE: 1 }), ...((house || alive) && { ALIVE: 1 }), ...(alive && { SCENE: 1 }) } }); this.whole = house || inside;
    const plane = new THREE.PlaneGeometry(1, 1).translate(.5, -.5, 0); if (!house && !inside) { const p = plane.attributes.position, q = plane.attributes.uv; for (let i = 0; i < 4; i++) { const x = q.getX(i) * 1.5 - .25, y = q.getY(i) * 1.5 - .25; q.setXY(i, x, y); p.setXY(i, x, y - 1); } }
    this.mesh = new THREE.Mesh(plane, this.material); this.mesh.renderOrder = order; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  show(texture) { const u = this.material.uniforms; if (texture && !this.whole && texture.wrapS !== THREE.MirroredRepeatWrapping) { texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping; texture.needsUpdate = true; } u.uMap.value = texture; if (texture) u.uSize.value.set(texture.image.width, texture.image.height); this.mesh.visible = !!texture; }
  /** Pone el píxel `at` de la lámina sobre el punto `world`, a `unit` píxeles por metro, mirando hacia `yaw`. Con `flip`, se ve del revés. */
  pin(at, world, unit, yaw, flip = false, pitch = PITCH) {
    const image = this.material.uniforms.uMap.value?.image; if (!image) return; this.material.uniforms.uFlip.value = flip ? 1 : 0; const x = flip ? image.width - at[0] : at[0];
    const m = this.mesh; m.rotation.set(-pitch, yaw, 0, 'YXZ'); m.scale.set(image.width / unit, image.height / unit, 1); m.updateMatrix();
    const off = new THREE.Vector3(x / image.width, -at[1] / image.height, 0).applyMatrix4(m.matrix.clone().setPosition(0, 0, 0)); m.position.copy(world).sub(off);
  }
  /** `life`: qué es cielo, agua y casa. `about` e `id`: las piezas que se mueven (vivo.json). Sin nada, la lámina se queda quieta. */
  enliven(life, about, id) {
    const u = this.material.uniforms; u.uAlive.value = life ? 1 : 0; this.grove?.dispose(); this.grove = null; if (life) { life.colorSpace = THREE.NoColorSpace; u.uLife.value = life; }
    this.alive = life && peek(life.image); u.uRing.value.z = 99; this.calm = 5; if (!life) return; const { flow, horizon } = about[id]; u.uFlow.value.set(flow[0], -flow[1]); u.uHorizon.value = horizon; this.grove = new Grove(this, about, id, FRAGMENT);
  }
  /** Qué hay bajo el rayo del dedo: 'tree', 'plant' o 'water', y lo mueve. */
  touch(ray) {
    if (!this.alive) return null; const { mesh, material: { uniforms: u } } = this, near = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion), k = near.dot(mesh.position.clone().sub(ray.origin)) / near.dot(ray.direction), at = mesh.worldToLocal(ray.origin.clone().addScaledVector(ray.direction, k)), { x: W, y: H } = u.uSize.value, x = at.x * W, y = -at.y * H, [, water, firm] = this.alive(at.x, -at.y); if (firm > 120) return null;
    const what = this.grove?.touch(x, y); if (what) { this.felt = ray.origin.clone().addScaledVector(ray.direction, k - .4); return what; }
    if (water > 120) { u.uRing.value.set(x, H - y, 0); this.calm = 9; return 'water'; } return null;
  }
  /** Cada fotograma: lo tocado se va parando y, de vez en cuando, algo asoma en el agua y deja un aro. */
  tick(dt) {
    if (!this.alive) return; const { uRing, uSize } = this.material.uniforms, ring = uRing.value; if (ring.z < 9) ring.z += dt; this.grove?.tick(dt);
    if ((this.calm -= dt) < 0) { this.calm = 7 + Math.random() * 9; for (let i = 0; i < 24; i++) { const u = Math.random(), v = Math.random(), [deep, water] = this.alive(u, v); if (water > 200 && deep > 150) { ring.set(u * uSize.value.x, (1 - v) * uSize.value.y, 1.1); break; } } }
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
    fragmentShader: 'varying vec2 vAt; varying float vK; uniform float uLampOn; uniform float uTime; uniform float uK; void main() { float r = length(vAt - .5) * 2.; float a = uK * pow(smoothstep(1., 0., r), 3.6) * vK * .22 * smoothstep(.35, 1.2, uLampOn) * (.94 + .06 * sin(uTime * 5.3)); if (a < .0002) discard; gl_FragColor = vec4(vec3(1., .58, .22) * a, 1.);\n#include <colorspace_fragment>\n }', transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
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
/** Suelta una lámina que ya no se ve. */
export function letGo(url) { const task = cache.get(url); if (task) { cache.delete(url); task.then(t => t.dispose()).catch(() => {}); } }
/** Suelta de la memoria las láminas de los demás hogares. */
function forget(keep) { for (const [url, task] of cache) if (/(home|garden|prado|sala|vida)_/.test(url) && !keep.some(name => url.includes('_' + name + '.') || url.includes('_' + name + '_'))) { cache.delete(url); task.then(t => t.dispose()).catch(() => {}); } }

/** Un suelo o un papel de Codex, que se repite. Los que se han visto se guardan. */
const tiles = new Map();
async function tile(name) {
  if (tiles.has(name)) return tiles.get(name); await openSprites(); const [file, x, y, w, h] = source(name), image = await atlas(file), canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; canvas.getContext('2d').drawImage(image, x + 1, y + 1, w - 2, h - 2, 0, 0, 256, 256);
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; tiles.set(name, map); return map;
}

/** Mira en pequeño una lámina de datos: `(u, v)` desde arriba a la izquierda. */
function peek(image) { const w = 256, h = Math.round(256 * image.height / image.width), canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const pen = canvas.getContext('2d', { willReadFrequently: true }); pen.drawImage(image, 0, 0, w, h); const { data } = pen.getImageData(0, 0, w, h); return (u, v) => { const i = (Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 4; return [data[i], data[i + 1], data[i + 2]]; }; }

/** Las láminas de un hogar: la casa con su paisaje, el jardín y el prado. */
export class Paper {
  constructor(scene, uniforms = {}) {
    this.home = new Plate(-19, uniforms, { house: true }); this.garden = new Plate(-20, uniforms); this.meadow = new Plate(-20, uniforms, { alive: true }); this.extra = new THREE.Group(); this.group = new THREE.Group(); this.group.add(this.home.mesh, this.garden.mesh, this.meadow.mesh, this.extra); this.place = 'home'; this.home.material.uniforms.uVeil.value = .4; this.cuts = []; scene.add(this.group); this.biome = null; this.corner = 1; this.size = [3.9, -5.4];
    this.uniforms = uniforms; this.fall = null;
  }
  get side() { return PLATES[this.biome]?.side ?? 1; }
  /** `info`: lo que cuenta la parcela de su jardín y su prado. */
  async setHome(biome, info) {
    const name = plateOf(biome), out = info?.garden, spec = { ...CLASSIC, ...PLATES[name] }, [home, room, garden, mask, life, about] = await Promise.all([sheet(`../Art/paper/home_${name}.webp`), sheet(`../Art/paper/sala_${spec.base}.webp`), out && sheet(`../Art/paper/${out.plate}.webp`), out?.front.length ? sheet('../Art/paper/arco.webp') : null, spec.alive ? sheet(`../Art/paper/vida_${spec.base}.webp`) : null, spec.alive ? openVivo() : null]); this.biome = name; this.spec = spec; forget([name, spec.base, out?.plate.replace('garden_', '')]); room.colorSpace = THREE.NoColorSpace;
    this.home.show(home); const u = this.home.material.uniforms; u.uRoom.value = room; u.uMirror.value = spec.mirror ? 1 : 0; u.uTone.value.set(...TONE[spec.base]); this.corner = spec.side; this.home.enliven(life, about, spec.alive); this.fit(...this.size); this.light(); this.lay(info, garden, mask); this.enter(this.place);
    if (out) Promise.all([sheet(`../Art/paper/prado_${name}.webp`), spec.alive ? sheet(`../Art/paper/vida_${name}_prado.webp`) : null]).then(([dressed, wild]) => { if (this.biome !== name) return; this.meadow.show(dressed); this.meadow.enliven(wild, about, 'prado'); this.far?.(); this.enter(this.place); this.warm?.(this.meadow); });
  }
  /** El jardín y el prado, cada uno con su lámina, mirados de frente. */
  lay(info, sheetOf, mask) {
    for (const cut of this.cuts) cut.drop(); this.cuts = []; if (this.glow) { this.glow.removeFromParent(); this.glow.geometry.dispose(); this.glow.material.dispose(); this.glow = null; } this.spots = {}; if (!sheetOf) return; const { garden, meadow } = info;
    this.garden.show(sheetOf); const door = new THREE.Vector3(0, 0, 1.2), at = new THREE.Vector3(meadow.at[0], 0, meadow.at[1]);
    this.garden.pin(garden.door, door, garden.unit, 0); this.far = () => this.meadow.pin(meadow.pin, at, meadow.unit, 0);
    const spot = (px, world, unit, { width, height }) => ({ px, world, unit, wide: width / unit, tall: height / unit }); this.spots = { garden: spot(garden.door, door, garden.unit, sheetOf.image), meadow: spot(meadow.pin, at, meadow.unit, { width: 2048, height: 2560 }) };
    this.cuts = mask ? garden.front.map(front => new Cutout(this.garden, front, mask, garden.unit)) : []; for (const cut of this.cuts) this.extra.add(cut.mesh);
    if (garden.glow.length) { this.glow = glows(garden.glow, this.uniforms); this.extra.add(this.glow); }
  }
  /** Con las capas puestas, el arco ya tapa por sí mismo. */
  set layered(on) { for (const cut of this.cuts) cut.mesh.visible = !on; }
  /** Qué se ve: 'home', 'garden' o 'meadow'. */
  enter(place) { this.place = place; const home = place === 'home'; this.home.mesh.visible = home; if (this.lamps) this.lamps.visible = home; this.garden.mesh.visible = this.extra.visible = place === 'garden'; this.meadow.mesh.visible = place === 'meadow'; }
  /** Cuánto cabe de alto, en metros de pantalla, sin salirse del dibujo. */
  room(place, aspect) { const s = this.spots[place]; return s ? Math.min(s.tall, s.wide / aspect) * .965 : 99; }
  /** Deja `at` donde la vista, de `wide` por `tall` metros y corrida `low` hacia abajo, no se salga de la lámina. `far`: a qué distancia está la cámara, que lo de atrás encoge un poco. */
  leash(place, at, wide, tall, low = 0, far = 60) {
    const s = this.spots[place]; if (!s) return at; const within = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)), sin = Math.sin(PITCH), cos = Math.cos(PITCH), deep = far * sin / cos;
    const up = tall / 2 - low, down = tall / 2 + low, back = 1 / (1 - up / deep), above = up * back + .2, below = down / (1 + down / deep) + .05, half = wide / 2 * back + .04;
    const x = s.px[0] / s.unit + at.x - s.world.x, y = s.px[1] / s.unit + (at.z - s.world.z) * sin - at.y * cos; at.x += within(x, half, s.wide - half) - x; at.z += (within(y, above, s.tall - below) - y) / sin; return at;
  }
  /** El suelo y el papel de la casa. Sin nombre, los que trae pintados. */
  async dress(floor, paper) {
    const key = this.worn = `${floor}|${paper}`, [a, b] = await Promise.all([floor && tile('floor_' + floor), paper && tile('paper_' + paper)]); if (this.worn !== key) return;
    const u = this.home.material.uniforms; if (a) u.uTiles.value = a; if (b) u.uPaper.value = b; u.uCover.value.set(a ? 1 : 0, b ? 1 : 0);
  }
  /** Píxeles por metro con la casa como está. */
  get unit() { return this.spec.unit / this.grown; }
  /** Cuánto ha crecido el dibujo respecto a la casa de partida. */
  get grown() { return 1 + ((this.size[0] * 2 + 1.2 - this.size[1]) / START - 1) * this.spec.grow; }
  /** Desde dónde se mira esta casa. */
  get look() { const { yaw, pitch } = this.spec ?? CLASSIC; return { yaw: this.side * yaw, pitch }; }
  /** El punto del suelo que cae en ese píxel de la lámina de la casa. */
  spot(px, py) { const { yaw, pitch } = this.look, c = Math.cos(yaw), s = Math.sin(yaw), a = (px - this.spec.door[0]) / this.unit, b = (py - this.spec.door[1]) / this.unit / Math.sin(pitch); return { x: a * c + b * s, z: b * c - a * s + 1.2 }; }
  /** El centro de la casa pintada: a donde se mira de lejos. */
  get heart() { return this.spot(...this.spec.heart); }
  /** Cuántos metros de alto caben en la vista sin salirse de la lámina de la casa. */
  most(aspect) { return this.spec ? Math.min(this.spec.size[1] - RIM * 2, (this.spec.size[0] - RIM * 2) / aspect) / this.unit : 99; }
  /** En casa: que nunca asome el canto de la lámina. `wide` y `tall`: metros que se ven; `low`: lo que la vista va corrida hacia abajo. */
  keep(at, wide, tall, low = 0) {
    if (!this.spec) return at; const { unit, spec: { door, size }, look } = this, s = Math.sin(look.yaw), c = Math.cos(look.yaw), sin = Math.sin(look.pitch), cos = Math.cos(look.pitch), rim = RIM / unit, within = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
    const a = at.x * c - s * (at.z - 1.2), b = s * at.x + (at.z - 1.2) * c, x = door[0] / unit + a, y = door[1] / unit + b * sin - at.y * cos;
    const da = within(x, rim + wide / 2, size[0] / unit - rim - wide / 2) - x, db = (within(y, rim + tall / 2 - low, size[1] / unit - rim - tall / 2 - low) - y) / sin; at.x += da * c + s * db; at.z += db * c - s * da; return at;
  }
  /** Con cada ampliación la lámina crece con el plano; la puerta no se mueve. */
  fit(width, back) { this.size = [width, back]; if (!this.spec) return; const { door } = this.spec, { yaw, pitch } = this.look, u = this.home.material.uniforms; this.home.pin(door, new THREE.Vector3(0, 0, 1.2), this.unit, yaw, false, pitch); u.uPin.value.set(...door, this.unit, 0); u.uLook.value.set(Math.sin(yaw), Math.cos(yaw), Math.sin(pitch)); if (this.lamps) { this.lamps.scale.setScalar(1 / this.unit); this.lamps.rotation.copy(this.home.mesh.rotation); } }

  // ---------- Lo que tiene vida en la lámina de la casa ----------
  /** Las lámparas pintadas, encendidas cuando cae la tarde. */
  light() {
    if (this.lamps) { this.lamps.removeFromParent(); this.lamps.geometry.dispose(); this.lamps.material.dispose(); this.lamps = null; } const { lamps, door, unit } = this.spec; if (!lamps) return;
    this.lamps = glows(lamps.map(([x, y, r]) => [x - door[0], door[1] - y, 0, r * unit]), this.uniforms); this.lamps.material.uniforms.uK.value = 1.5; this.lamps.position.set(0, 0, 1.2); this.lamps.renderOrder = -6; this.group.add(this.lamps); this.fit(...this.size); this.enter(this.place);
  }
  /** Se toca la casa por fuera: 'tree', 'plant', 'water' o nada. */
  touch(ray) { return this.wild?.touch(ray) ?? null; }
  tick(dt) { this.wild?.tick(dt); }
  /** La lámina que se está viendo, si tiene vida propia. */
  get wild() { return this.place === 'home' ? this.home : this.place === 'meadow' ? this.meadow : null; }
  /** Dónde se ha tocado el árbol. */
  get felt() { return this.wild?.felt; }
}

/** La penumbra al pie de los muebles y en los rincones, pintada sobre el suelo de la casa. */
export function shadeFloor(nook) {
  const material = underfoot(new THREE.ShaderMaterial({ uniforms: { uNook: { value: nook }, uHouse: { value: new THREE.Vector2(3.9, -5.4) } }, toneMapped: false, vertexShader: 'varying vec3 vSpot; void main() { vSpot = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uNook; uniform vec2 uHouse; varying vec3 vSpot; void main() { if (vSpot.z < uHouse.y || vSpot.z > 1.2 || abs(vSpot.x) > uHouse.x) discard; float deep = texture2D(uNook, (vSpot.xz - vec2(-7., -10.4)) / vec2(14., 12.8)).r; if (deep < .01) discard; gl_FragColor = vec4(.042, .014, .006, .36 * deep); }' }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), material); mesh.position.set(0, .012, -.5); mesh.renderOrder = -8; mesh.name = 'shade'; return mesh;
}
