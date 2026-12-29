// La criatura de papel: una lámina de Codex que respira, camina, salta y pone caras. No hay volumen: se dobla el dibujo.
import * as THREE from '../vendor/three.module.min.js';
import { paint, SHADE, CUTOUT } from './paint.js';
import { sheet, letGo, PITCH } from './paper.js';

/** De pie sobre el suelo pero dibujada de cara a la cámara: se estira lo que la vista desde arriba la acorta. */
const STRETCH = 1 / Math.cos(PITCH), stretch = { value: STRETCH };
/** Cada lámina se mira desde su altura: quien está de pie en ella se estira lo justo para verse entero. */
export const tilt = pitch => { stretch.value = 1 / Math.cos(pitch); }, stretched = () => stretch.value / STRETCH;
/** Dibuja con la medida de siempre, mire como mire la cámara del sitio donde se está: los retratos salen iguales en todas partes. */
export function plainly(draw) { const keep = stretch.value; stretch.value = STRETCH; try { draw(); } finally { stretch.value = keep; } }

const { sin, cos, abs, max, min, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const EYES = ['open', 'closed', 'happy', 'sad', 'sparkle', 'half', 'wide', 'dizzy'], MOUTHS = ['smile', 'open', 'chew', 'small', 'sad', 'wavy', 'flat', 'yawn'];
/** Las doce láminas y lo que mide cada una en el mundo. Los vecinos traen su altura en `Art/paper/vecinos.json`. */
const TALL = { brumin: .98, hojuelo: 1.16, helechin: 1.34, brumel: 1.44, nacarin: .84, burbujel: 1.02, espumela: 1.16, nacaro: 1.32, lucin: .92, chispin: 1.24, cometin: 1.38, luminza: 1.5 };
/** Formas sin lámina propia: usan la de su edad y familia con otro tinte. [lámina, giro de tono, saturación, brillo] */
const KIN = {
  musguito: ['hojuelo', .035, 1.1, .94], zarzal: ['helechin', -.05, 1.05, .96], cortezo: ['helechin', -.10, .9, .9], raizel: ['brumel', -.085, 1.0, .88], topazu: ['brumel', -.055, 1.25, 1.06], orelia: ['brumel', .06, .85, 1.08],
  perlina: ['burbujel', .10, .5, 1.1], marejin: ['espumela', .05, 1.25, .95], lagunel: ['espumela', -.07, 1.1, .98], ondel: ['nacaro', .04, 1.3, .96], lluviaz: ['nacaro', .06, .75, .9], coralin: ['nacaro', .42, 1.05, 1.02],
  velin: ['chispin', .08, .8, 1.08], brisel: ['cometin', -.13, .8, 1.06], nocturel: ['cometin', -.06, 1.2, .8], nubel: ['luminza', -.10, .5, 1.14], alisca: ['luminza', .12, 1.0, 1.02], sidera: ['luminza', -.05, 1.35, .88],
};
const LAST = { brumal: 'brumel', nacar: 'nacaro', lucero: 'luminza' }, RARE = { aurorel: [.0, .75, 1.16], umbrio: [.0, .55, .66], floran: [.0, 1.3, 1.08] };
/** Familia de la partida: las tres formas raras toman la lámina adulta de la suya. */
export const family = { lineage: 'brumal' };
export function sheetOf(form) { if (TALL[form]) return [form, 0, 1, 1]; if (KIN[form]) return KIN[form]; if (RARE[form]) return [LAST[family.lineage] || 'brumel', ...RARE[form]]; return null; }

/** Qué cara pone en cada clip: [ojos, boca, segunda boca con la que alterna, veces por segundo]. */
const FACES = {
  Idle: ['open', 'smile'], Happy: ['happy', 'open'], Sad: ['sad', 'sad'], Sleep: ['closed', 'small'], Eat: ['happy', 'chew', 'open', 3.4],
  Drink: ['closed', 'small'], Pet: ['happy', 'smile'], Sick: ['dizzy', 'wavy'], Wave: ['sparkle', 'open'], Jump: ['wide', 'open'], Dance: ['happy', 'open'], Bathe: ['happy', 'open', 'smile', 1.2],
  Curious: ['wide', 'small'], Evolve: ['closed', 'smile'], Wake: ['closed', 'yawn'], Reject: ['closed', 'flat'], Birth: ['sparkle', 'open'], Talk: ['open', 'open', 'smile', 5], Sit: ['open', 'smile'], LookAround: ['wide', 'smile'],
  Water: ['open', 'smile'], Dig: ['open', 'flat', 'small', 1.5], Pick: ['open', 'smile'], Hammer: ['open', 'flat', 'smile', 1.2], Stir: ['happy', 'smile', 'open', .6], Paint: ['sparkle', 'small', 'smile', .5], Sweep: ['happy', 'smile'], Read: ['half', 'smile', 'small', .5], Strum: ['happy', 'open', 'smile', 2.4],
  Fish: ['open', 'flat', 'small', .4], Tinker: ['open', 'small', 'smile', .4], Sip: ['happy', 'small'], Swing: ['wide', 'open'], Gaze: ['sparkle', 'small', 'open', .3],
};

/** Golpe seco en `at` (0 a 1 del ciclo): sube despacio, cae deprisa y vuelve. */
const strike = (u, at) => u < at ? ease(u / at * .9) : -ease(min(1, (u - at) / .1)) * (1 - ease((u - at - .1) / max(.01, .9 - at)));
/** Postura de cada clip. `t`: segundos; `u`: 0 a 1 del clip. Siempre con los pies en su sitio. Devuelve solo lo que cambia:
 *  hop se estira hacia arriba · rot giro sobre los pies · lean inclinación · sx, sy estiramiento · hx, hy cabeza · tail cola · arm ángulo de lo que lleva en la mano. */
const POSES = {
  Idle: t => ({ sy: 1 + .016 * sin(t * 2.3), sx: 1 - .008 * sin(t * 2.3), tail: .5 * sin(t * 1.7) }),
  Happy: t => ({ hop: .13 * abs(sin(t * 6)), rot: .06 * sin(t * 6), sy: 1 + .05 * sin(t * 12), tail: 2 * sin(t * 9) }),
  Sad: t => ({ sy: .965 + .01 * sin(t * 1.4), hy: -.045 + .008 * sin(t * 1.4), hx: -.01, tail: -.8 }),
  Sleep: t => ({ sy: .985 + .008 * sin(t * 1.5), hy: -.02, tail: -.4 }),
  Eat: t => ({ hy: -.05 * abs(sin(t * 5.4)), hx: -.012, lean: -.03, sy: 1 - .02 * abs(sin(t * 5.4)), tail: sin(t * 5), arm: .5 }),
  Drink: t => ({ lean: -.06, hy: -.045 + .010 * sin(t * 8), hx: -.02, tail: .6 * sin(t * 3), arm: .5 }), Sip: (t, u) => ({ hy: .02 * sin(u * PI), hx: -.01, arm: .3 + .6 * sin(u * PI), tail: .5 * sin(t * 2) }),
  Pet: t => ({ rot: -.05 + .02 * sin(t * 3), sy: .97 + .02 * sin(t * 4), hx: -.012 * sin(t * 3), hy: -.01, tail: 1.6 * sin(t * 6) }),
  Sick: t => ({ rot: .035 * sin(t * 1.5), sy: .94, hy: -.03, hx: .014 * sin(t * 1.5) }), Wave: t => ({ rot: .05 * sin(t * 9), hop: .03 * abs(sin(t * 9)), hx: -.012, tail: 1.8 * sin(t * 10), arm: .8 * sin(t * 9) }),
  Jump: (t, u) => { const c = ease(u / .22) * (1 - ease((u - .22) / .06)), f = clamp((u - .25) / .45); return { hop: .42 * 4 * f * (1 - f), sy: 1 - .16 * c + .08 * sin(f * PI) - .10 * ease((u - .70) / .05) * (1 - ease((u - .78) / .2)), sx: 1 + .10 * c, tail: 2 * sin(f * PI) }; },
  Dance: t => ({ rot: .10 * sin(t * 5), hop: .06 * abs(sin(t * 5)), hx: .02 * sin(t * 5 + 1), sx: 1 + .03 * sin(t * 10), tail: 2 * sin(t * 5) }),
  Bathe: t => ({ rot: .04 * sin(t * 4), hop: .02 * abs(sin(t * 4)), hx: .014 * sin(t * 4), tail: 1.5 * sin(t * 5) }), Curious: t => ({ lean: -.07, hx: -.025, hy: .012 * sin(t * 2), tail: sin(t * 3) }),
  Evolve: (t, u) => ({ hop: .12 * sin(u * PI), sx: 1 + .06 * sin(t * 18) * u, sy: 1 + .10 * sin(u * PI), tail: 2 * sin(t * 12) }), Birth: (t, u) => { const k = min(1, u * 3); return { sx: ease(k) * (1 + .16 * sin(k * PI)), sy: ease(k) * (1 + .22 * sin(k * PI)), hop: .10 * abs(sin(u * PI * 3)) * (1 - u) }; },
  Wake: (t, u) => ({ sy: .86 + .26 * sin(min(1, u * 1.15) * PI * .62), sx: 1.05 - .1 * sin(u * PI), hy: .03 * sin(u * PI), tail: 1.2 * sin(u * PI) }), Reject: t => ({ hx: .03 * sin(t * 11), rot: .02 * sin(t * 11), lean: .04 }),
  Talk: t => ({ hy: .012 * abs(sin(t * 7)), hx: .008 * sin(t * 3), sy: 1 + .012 * sin(t * 7), tail: sin(t * 3) }), Sit: t => ({ sy: .95 + .014 * sin(t * 2), sx: 1.02, tail: .7 * sin(t * 1.6) }), LookAround: t => ({ hx: .03 * sin(t * 1.6), hy: .012, rot: .012 * sin(t * 1.6), tail: .6 * sin(t * 2) }),
  Water: t => ({ lean: -.05 + .02 * sin(t * 2.4), hy: -.015, tail: .7 * sin(t * 3), arm: .5 + .16 * sin(t * 2.4) }), Dig: (t, u) => { const k = strike(u, .56); return { lean: -.05 + .06 * k, hop: .04 * max(0, k), sy: 1 + .04 * k, arm: 1.1 * k, tail: k }; }, Pick: (t, u) => ({ lean: -.09 * sin(u * PI), hy: -.05 * sin(u * PI), hx: -.02, arm: sin(u * PI), tail: sin(t * 4) }),
  Hammer: (t, u) => { const k = strike(u, .6); return { rot: .07 * k, sy: 1 + .03 * k, hy: .01 * k, arm: 1.5 * k, tail: k }; }, Stir: t => ({ rot: .02 * sin(t * 3), hx: .010 * cos(t * 3), arm: .5 * sin(t * 3), swing: .06 * cos(t * 3), tail: sin(t * 3) }), Paint: t => ({ lean: -.02, hx: -.012 + .010 * sin(t * 1.7), arm: .6 * sin(t * 2.6), swing: .05 * cos(t * 1.9), tail: sin(t * 2) }),
  Sweep: t => ({ rot: .045 * sin(t * 4), hx: .014 * sin(t * 4), arm: .55 * sin(t * 4), tail: sin(t * 4) }), Read: t => ({ hy: -.022, hx: .006 * sin(t * 1.1), sy: 1 + .012 * sin(t * 1.9), arm: .1 }), Strum: t => ({ rot: .035 * sin(t * 2.4), hy: .012 * abs(sin(t * 4.8)), arm: .18 * sin(t * 9.6), tail: 1.4 * sin(t * 4.8) }),
  Fish: t => ({ lean: .03 + .01 * sin(t * 1.3), arm: .12 * sin(t * 1.3), tail: .6 * sin(t * 1.5) }), Tinker: t => ({ lean: -.05, hy: -.03, hx: -.012, arm: .35 * sin(t * 6), tail: .6 * sin(t * 2) }), Swing: (t, u) => { const k = strike(u, .4); return { rot: .10 * k, hop: .03 * abs(k), arm: 1.6 * k, tail: 2 * k }; }, Gaze: t => ({ hy: .028, hx: .006 * sin(t * .8), rot: -.02, sy: 1 + .012 * sin(t * 1.7), tail: .6 * sin(t * 1.2) }),
};

/** Nadie despega los pies: lo que sería un salto se queda en un estirón. */
function planted(pose) { const { hop = 0 } = pose; if (hop) { const k = min(.15, hop * .8); pose.sy = (pose.sy ?? 1) + k; pose.sx = (pose.sx ?? 1) - k * .4; } return pose; }

const VERTEX = `uniform float uStretch; uniform vec4 uBody; uniform vec4 uHead; uniform vec4 uMove; uniform vec4 uSize; uniform vec4 uGait; varying vec2 vAt; ${SHADE}
  void main() { vAt = uv; vec2 q = vec2(uv.x - uSize.z, uv.y - uSize.w) * uSize.xy; float t = clamp((uv.y - uSize.w) / (1. - uSize.w), 0., 1.), h = uSize.y;
    // uGait: los vecinos van a dos patas [1, por dónde se separan, cuello, 0]. La cabeza se mueve entera desde el cuello y las patas, de una en una.
    bool two = uGait.x > .5; float head = two ? smoothstep(uGait.z - .10, uGait.z + .06, uv.y) : smoothstep(.30, .72, t) * (1. - smoothstep(.55, .92, uv.x)); q += head * uHead.xy * h;
    float crest = smoothstep(.72, 1., t); q.x += crest * uMove.y * h; q.y -= crest * abs(uMove.y) * .3 * h;
    float back = smoothstep(.60, 1., uv.x); q.y += back * back * uMove.x * h; q.x += back * uMove.x * .35 * h * (t - .3);
    q *= uBody.xy; q.x += uBody.z * q.y; float c = cos(uBody.w), s = sin(uBody.w); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); q.y *= uStretch;
    // Lo que baja de los pies se tiende en el suelo hacia quien mira: en pantalla cae igual y nada del suelo lo tapa.
    vec3 at = q.y < 0. && viewMatrix[1][2] > .2 ? vec3(q.x, 0., -q.y * viewMatrix[1][1] / viewMatrix[1][2]) : vec3(q, 0.);
    #ifdef SHADE
    gl_Position = settle((modelMatrix * vec4(at, 1.)).xyz);
    #else
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.);
    #endif
  }`;
const FRAGMENT = `uniform sampler2D uMap; uniform sampler2D uFace; uniform vec4 uBox[3]; uniform vec4 uShow; uniform vec3 uLight; uniform vec3 uCosy; uniform vec4 uKind; uniform float uShift; uniform float uWet; uniform float uFade; uniform float uLampOn; uniform float uIndoor; varying vec2 vAt;
  vec3 toHSV(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-5)),d/(q.x+1e-5),q.x); }
  vec3 toRGB(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
  void main() { vec4 c = texture2D(uMap, vAt, -.7); float a = clamp((c.a - .5) / max(fwidth(c.a), .02) + .5, 0., 1.); if (a < .02) discard; vec3 s = pow(c.rgb, vec3(1. / 2.2));
    // En pequeño, el trazo fino se diluye en el pelo: se le devuelve lo que se pierde al reducir la lámina.
    vec4 far = texture2D(uMap, vAt, 1.6); s = clamp(s + (s - pow(far.rgb / max(far.a, .3), vec3(1. / 2.2))) * uKind.w * smoothstep(.7, 1., far.a), 0., 1.);
    { vec3 h = toHSV(s); float coat = smoothstep(.10, .24, h.y) * smoothstep(.30, .42, h.z) * (1. - smoothstep(.0, .015, h.x) * (1. - smoothstep(.105, .135, h.x))); vec3 k = vec3(fract(h.x + uKind.x + uShift), clamp(h.y * uKind.y, 0., 1.), min(1., h.z * uKind.z)); s = mix(s, toRGB(k), coat); }
    for (int i = 0; i < 3; i++) { vec2 q = (vAt - uBox[i].xy) / uBox[i].zw; if (max(abs(q.x), abs(q.y)) < .97) { float n = i < 2 ? uShow.x : uShow.y; vec4 f = texture2D(uFace, vec2((n + .5 + q.x * .5) / 8., 1. - (float(i) + .5 - q.y * .5) / 3.), -.9); s = mix(s, pow(f.rgb, vec3(1. / 2.2)), f.a); } }
    s *= mix(1., .86, uWet); gl_FragColor = vec4(pow(s, vec3(2.2)) * mix(uLight, uCosy, min(.7, uLampOn * .55) * uIndoor), a * uFade);\n#include <colorspace_fragment>\n }`;

let info = null; const about = () => info ??= Promise.all(['criaturas', 'vecinos'].map(name => fetch(`../Art/paper/${name}.json`).then(r => r.json()))).then(all => Object.assign({}, ...all)).catch(error => { info = null; throw error; });
/** Las ilustraciones fijas de Codex: cada una es una lámina entera, con su cara y lo que lleva en la mano ya pintados. */
let still = null; const stills = () => still ??= fetch('../Art/paper/poses.json').then(r => r.json()).catch(error => { still = null; throw error; });
const AWAY = new THREE.Vector4(-9, -9, 1, 1);
/** Lo que dura cada clip, leído del archivo de ritmo que comparte con el motor. */
function lengths(buffer) {
  const view = new DataView(buffer), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, view.getUint32(12, true)))), out = {};
  for (const clip of json.animations || []) out[clip.name] = max(...clip.samplers.map(s => json.accessors[s.input].max[0])); return out;
}
class Beat {
  constructor(name, duration) { Object.assign(this, { name, duration, time: 0, timeScale: 1, on: false }); this.clip = { name, duration }; }
  getClip() { return this.clip; } reset() { this.time = 0; return this; } play() { this.on = true; return this; } stop() { this.on = false; return this; } fadeIn() { return this; } fadeOut() { return this; } setEffectiveWeight() { return this; } setLoop() { return this; } isRunning() { return this.on; }
}

const shapes = new Map();
/** Silueta de una lámina, en pequeño: para saber dónde hay cuerpo. */
async function outline(name, image) {
  if (!shapes.has(name)) { const N = 72, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data; shapes.set(name, (u, v) => { const x = Math.floor(u * N), y = Math.floor((1 - v) * N); return x >= 0 && y >= 0 && x < N && y < N && d[(y * N + x) * 4 + 3] > 200; }); }
  return shapes.get(name);
}
/** Dónde pisa: los tramos pintados justo por encima de la línea de los pies, [x, z, medio ancho, medio fondo] en metros. */
function footing(solid, spec, w) {
  const out = [], N = 72, v = 1 - spec.foot + .03; let from = null; for (let i = 0; i <= N; i++) { const on = i < N && solid((i + .5) / N, v); if (on && from === null) from = i; if (!on && from !== null) { if (i - from > 2) out.push([((from + i) / 2 / N - spec.mid) * w, .03, (i - from) / 2 / N * w, Math.max(.05, (i - from) / N * w * .22)]); from = null; } }
  return out.length ? out : [[0, .03, w * .22, w * .1]];
}
/** Una criatura lista para la escena. `buffer`: su archivo de ritmo. */
export async function raisePet(buffer, form) {
  const all = await about(), kin = all[form]?.tall ? [form, 0, 1, 1] : sheetOf(form); if (!kin) throw new Error('sin lámina para ' + form);
  const [name, turn, rich, glow] = kin, spec = all[name], [map, face] = await Promise.all([sheet(`../Art/paper/pet_${name}.webp`), sheet(`../Art/paper/cara_${name}.webp`)]), two = !!spec.tall, tall = spec.tall ?? TALL[name], height = tall * STRETCH, w = tall * spec.size[0] / spec.size[1];
  const u = { uMap: { value: map }, uFace: { value: face }, uBox: { value: spec.face.map(b => new THREE.Vector4(...b)) }, uShow: { value: new THREE.Vector4() }, uLight: paint.uLight, uKind: { value: new THREE.Vector4(turn, rich, glow, two ? .45 : .12) }, uShift: { value: 0 }, uWet: { value: 0 }, uFade: { value: 1 }, uLampOn: paint.uLampOn, uCosy: paint.uCosy, uIndoor: { value: 0 },
    uStretch: stretch, uBody: { value: new THREE.Vector4(1, 1, 0, 0) }, uHead: { value: new THREE.Vector4() }, uMove: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector4(w, tall, spec.mid, 1 - spec.foot) }, uGait: { value: two ? new THREE.Vector4(1, spec.split, spec.neck, 0) : new THREE.Vector4() } };
  const material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, toneMapped: false, ...CUTOUT });
  // La malla en reposo también sirve para saber qué se toca con el dedo.
  const geometry = new THREE.PlaneGeometry(1, 1, 16, 14), at = geometry.attributes.position; for (let i = 0; i < at.count; i++) at.setXY(i, (at.getX(i) + .5 - spec.mid) * w, (at.getY(i) + .5 - 1 + spec.foot) * height);
  const lay = (mid, foot, w, height) => { for (let i = 0; i < at.count; i++) at.setXY(i, (geometry.attributes.uv.getX(i) - mid) * w, (geometry.attributes.uv.getY(i) - 1 + foot) * height); at.needsUpdate = true; geometry.boundingBox = geometry.boundingSphere = null; };
  const root = new THREE.Group(), card = new THREE.Group(), body = new THREE.Mesh(geometry, material), crown = new THREE.Object3D(), hand = new THREE.Object3D(), mouth = new THREE.Object3D(); body.name = 'body'; body.frustumCulled = false; body.renderOrder = 2; crown.name = 'socket_head'; hand.name = 'socket_hand_R'; mouth.name = 'socket_mouth';
  root.add(card); card.add(body, crown, hand, mouth); const place = (b, y = 0) => [(b[0] - spec.mid) * w, (b[1] - 1 + spec.foot) * height + y];
  const solid = await outline(name, map.image), eyes = place([(spec.face[0][0] + spec.face[1][0]) / 2, (spec.face[0][1] + spec.face[1][1]) / 2]), lips = place(spec.face[2]), top = spec.foot * height, grip = two ? place(spec.hands[0]) : [lips[0] - .10 * w, height * .27], clips = lengths(buffer);
  const shared = { uTime: { value: 0 }, uShift: u.uShift, uWet: u.uWet, uIndoor: u.uIndoor, uDark: { value: 0 } }, actions = new Map(Object.entries(clips).map(([n, d]) => [n, new Beat(n, d)])), now = { rot: 0, lean: 0, sx: 1, sy: 1, hx: 0, hy: 0, tail: 0, arm: 0, swing: 0 }, extra = { bend: 0, side: 0, gx: 0, gy: 0 };
  // La ilustración que lleva puesta (`worn`), la que ha de llevar (`wish`) y las que están a mano. Con una puesta no lleva nada en la mano: lo que use ya va dibujado.
  let worn = null, wish = null, gone = false; const kept = new Map(), print = id => `../Art/paper/pose_${name}_${id}.webp`, rest = { boxes: u.uBox.value, size: u.uSize.value.clone(), gait: u.uGait.value.clone(), soles: footing(solid, spec, w) };
  const wear = one => {
    if (worn === one) return; worn = one; hand.visible = !one; const s = one?.spec, wide = s && s.tall * s.size[0] / s.size[1]; u.uMap.value = one ? one.map : map; u.uBox.value = one ? [AWAY, AWAY, AWAY] : rest.boxes; one ? u.uSize.value.set(wide, s.tall, s.mid, 1 - s.foot) : u.uSize.value.copy(rest.size); one ? u.uGait.value.set(0, 0, 0, 0) : u.uGait.value.copy(rest.gait);
    one ? lay(s.mid, s.foot, wide, s.tall * STRETCH) : lay(spec.mid, spec.foot, w, height); record.soles = one ? s.soles : rest.soles; record.stature = one ? s.top[1] * STRETCH : height; record.look = form + (one ? ':' + one.id : '');
  };
  const record = {
    form, sheet: name, look: form, stature: height, soles: rest.soles,
    get posed() { return worn?.id ?? null; },
    /** Trae una ilustración para que esté lista cuando haga falta. `null` si no la hay. */
    async prepare(id) {
      if (!id || gone) return null; if (!kept.has(id)) kept.set(id, (async () => { const spec = (await stills())[name]?.[id]; if (!spec) return null; const map = await sheet(print(id)); return { id, spec, map, solid: await outline(name + ':' + id, map.image) }; })().catch(error => { kept.delete(id); console.error(error); return null; }));
      // En la mano, la puesta, la pedida y esta: las demás se sueltan.
      for (const other of kept.keys()) if (kept.size > 3 && other !== id && other !== wish && other !== worn?.id) { kept.delete(other); letGo(print(other)); }
      return kept.get(id);
    },
    /** Se pone una ilustración entera, o vuelve a su lámina de siempre (`null`). */
    strike(id) { if (wish === (id ??= null)) return; wish = id; if (!id) return wear(null); this.prepare(id).then(one => { if (!gone && wish === id) wear(one); }); }, root, card, body, height, crown, hand, mouth, girth: .43, radius: .43, bones: {}, actions, current: null, tintRevision: -1, clips: Object.entries(clips).map(([n, duration]) => ({ name: n, duration })), side: 1, facing: 1,
    /** Hacia dónde mira en la lámina: 1, a la izquierda; -1, a la derecha. Se gira como una hoja. */
    face_(way) { if (abs(way) > .12) this.facing = way < 0 ? 1 : -1; },
    /** Pone la lámina de cara a la cámara. `yaw`: hacia dónde mira la cámara; `turn`: lo girado que está quien la lleva. */
    stand(yaw, turn = 0) { card.rotation.set(0, yaw - turn, 0); },
    /** Punto de la escena que corresponde a un sitio de su lámina, y si ahí hay cuerpo. */
    point(u, v, out = new THREE.Vector3()) { const s = worn?.spec; return card.localToWorld(s ? out.set((u - s.mid) * s.tall * s.size[0] / s.size[1], (v - 1 + s.foot) * s.tall * stretch.value, .02) : out.set((u - spec.mid) * w, (v - 1 + spec.foot) * tall * stretch.value, .02)); },
    solid(u, v) { return (worn?.solid ?? solid)(u, v); }, eyes: spec.face.map(b => [b[0], b[1], b[2], b[3]]),
    /** Cabeza y hombros, para los retratos pequeños: [x, y, medio lado]. */
    bust: two ? [...place(spec.bust), spec.bust[2] * height] : null,
    sway(bend, side, gx, gy) { Object.assign(extra, { bend, side, gx, gy }); },
    mixer: { update(dt) {
      const beat = record.current || [...actions.values()].find(a => a.on); if (!beat) return; if (beat.timeScale && !record.current) beat.time = (beat.time + dt * beat.timeScale) % beat.duration;
      const next = planted((POSES[beat.name] || POSES.Idle)(beat.time, clamp(beat.time / max(.001, beat.duration)))), k = beat.name === record.was ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * 12); if (beat.name !== record.was) { record.wasAt = (record.wasAt || 0) + dt; if (record.wasAt > .22 || dt <= 0) { record.was = beat.name; record.wasAt = 0; } }
      for (const key in now) { const goal = next[key] ?? (key === 'sx' || key === 'sy' ? 1 : 0); now[key] += (goal - now[key]) * (dt > 0 ? k : 1); }
      record.side += (record.facing - record.side) * (dt > 0 ? 1 - Math.exp(-dt * 16) : 1); const thin = abs(record.side) < .12 ? .12 * (record.side < 0 ? -1 : 1) : record.side;
      u.uBody.value.set(now.sx, now.sy, now.lean + extra.bend * .10, now.rot); u.uHead.value.set(now.hx + extra.gx * .02, now.hy + extra.gy * .02, 0, 0); u.uMove.value.set(now.tail * .022 + extra.side * .10, extra.bend * .10 + .006 * sin(shared.uTime.value * 1.9), 0, 0);
      card.scale.x = thin;
      // Una ilustración entera no se dobla: solo respira, sin despegarse de donde apoya.
      if (worn) { const [x, y] = worn.spec.top; u.uBody.value.set(1, 1 + .004 * sin(shared.uTime.value * (worn.id === 'doze' || worn.id === 'sleep' ? 1.3 : 1.9)), 0, 0); u.uHead.value.set(0, 0, 0, 0); u.uMove.value.set(0, 0, 0, 0); crown.position.set(x, y * stretch.value, .02); mouth.position.set(x, y * stretch.value * .6, .03); return; }
      const put = (o, x, y, z) => { y *= now.sy * stretch.value / STRETCH; o.position.set(x * now.sx + now.lean * y - now.rot * y, y + now.rot * x, z); };
      put(crown, eyes[0] + (now.hx) * height, top + now.hy * height, .02); put(mouth, lips[0] + now.hx * height, lips[1] + now.hy * height, .03); put(hand, grip[0] + now.swing * height, grip[1] + abs(now.arm) * .05 * height, .10); hand.rotation.set(0, 0, now.arm * .8 + now.rot);
    }, stopAllAction() {} },
  };
  let clock = 0;
  record.dress = { shared, materials: [material], showing: ['open', 'smile'], info: {},
    face(clip, dt, blink, mood) {
      clock += dt; const [look, first, second, rate] = (mood && ['Idle', 'Sit', 'LookAround'].includes(clip) && mood) || FACES[clip] || FACES.Idle; this.showing = [blink ? 'closed' : look, second && Math.floor(clock * rate) % 2 ? second : first];
      u.uShow.value.set(max(0, EYES.indexOf(this.showing[0])), max(0, MOUTHS.indexOf(this.showing[1])), 0, 0); shared.uTime.value = clock;
    }, dispose() { gone = true; for (const id of kept.keys()) letGo(print(id)); material.dispose(); geometry.dispose(); } };
  return record;
}

// ---------- Huevo ----------
const SHELL = `uniform sampler2D uMap; uniform vec3 uLight; uniform float uCell; uniform float uGlow; uniform float uFade; varying vec2 vAt;
  void main() { vec4 c = texture2D(uMap, vec2((clamp(vAt.x, .004, .996) + uCell) / 6., vAt.y)); float a = clamp((c.a - .5) / max(fwidth(c.a), .02) + .5, 0., 1.); if (a < .02) discard; vec3 tone = c.rgb * uLight + vec3(1., .62, .26) * uGlow * smoothstep(.62, .0, length((vAt - vec2(.5, .42)) * vec2(1., 1.1))); gl_FragColor = vec4(tone, a * uFade);\n#include <colorspace_fragment>\n }`;
const PLAY = { Idle: 3, Warm: 1.2, Wiggle: 1, Hatch: 3 };
/** El huevo: respira en su sitio, se menea, se agrieta y se abre en dos. */
export async function raiseEgg() {
  const map = await sheet('../Art/paper/huevo.webp'), root = new THREE.Group(), card = new THREE.Group(), glow = { value: 0 }, fade = { value: 1 }, tall = .92, w = tall * .8; root.add(card);
  const half = cell => { const material = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uLight: paint.uLight, uCell: { value: cell }, uGlow: glow, uFade: fade }, vertexShader: `varying vec2 vAt; ${SHADE} void main() { vAt = uv;\n#ifdef SHADE\ngl_Position = settle((modelMatrix * vec4(position, 1.)).xyz);\n#else\ngl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);\n#endif\n}`, fragmentShader: SHELL, side: THREE.DoubleSide, toneMapped: false, ...CUTOUT });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, tall * STRETCH).translate(0, tall * STRETCH * .45, 0), material); mesh.frustumCulled = false; mesh.renderOrder = 2; card.add(mesh); return mesh; };
  const whole = half(0), top = half(4), low = half(5); top.visible = low.visible = false; let time = 0, now = null;
  class Move { constructor(name) { Object.assign(this, { name, time: 0, on: false }); } reset() { this.time = 0; return this; } play() { for (const other of Object.values(actions)) if (other !== this && this.name !== 'Idle') other.on = false; this.on = true; now = this; return this; } fadeIn() { return this; } fadeOut() { return this; } setEffectiveWeight() { return this; } isRunning() { return this.on && this.name !== 'Idle'; } getClip() { return { name: this.name, duration: PLAY[this.name] }; } }
  const actions = Object.fromEntries(Object.keys(PLAY).map(name => [name, new Move(name)]));
  const egg = { root, card, actions, until: Infinity, opening: 0, warmth: 0, material: { get emissiveIntensity() { return glow.value; }, set emissiveIntensity(v) { glow.value = v; } }, stand(yaw) { card.rotation.set(0, yaw, 0); }, dispose() { card.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); },
    mixer: { update(dt) {
      time += dt; let turn = .012 * sin(time * 1.7), sy = 1 + .010 * sin(time * 2.1), hop = 0; const u = now ? clamp((now.time += dt) / PLAY[now.name]) : 0;
      if (now?.name === 'Warm') { sy += .05 * sin(u * PI * 3) * (1 - u); turn += .05 * sin(u * PI * 4) * (1 - u); } if (now?.name === 'Wiggle') { turn += .16 * sin(u * PI * 6) * (1 - u); hop = .05 * abs(sin(u * PI * 3)) * (1 - u); }
      if (now?.name === 'Hatch') { whole.material.uniforms.uCell.value = min(3, Math.floor(u * 7.2)); const open = u > .56; whole.visible = !open; top.visible = low.visible = open; turn = open ? 0 : .10 * sin(u * 60) * (.4 + u); const k = clamp((u - .56) / .2); top.position.set(.55 * k * tall, (sin(k * PI) * .5 - k * .28) * tall, -.02); top.rotation.z = -1.5 * ease(k); fade.value = 1 - ease((u - .86) / .14); }
      else if (now && u >= 1) { now.on = false; now = null; }
      card.scale.set(2 - sy, sy, 1); card.rotation.z = 0; whole.rotation.z = turn; whole.position.y = hop;
    } } };
  return egg;
}
