// Las cosas de papel: herramientas, matas, obras, platos y piezas de los juegos. Cada una es un dibujo de pie, siempre de cara a quien mira.
// Los dibujos los pinta `ArtStudio/paper/mallas.py`; aquí solo se colocan. Quien los usa los mueve, gira y encoge como cualquier objeto de la escena.
import * as THREE from '../vendor/three.module.min.js';
import { paint, underfoot, SHADE, CUTOUT } from './paint.js';
import { sheet } from './paper.js';
import { openSprites, art, source, atlas, faceOf } from './sprites.js';

let list = null; const about = () => list ??= fetch('../Art/paper/cosas.json').then(r => r.json()).then(j => book = j);
let book = null; const materials = new Map(), geometries = new Map(), clock = { value: 0 };

/** Lo que está al aire libre pisa el mismo suelo y pasa el mismo tiempo que la lámina: la hierba, la nieve o la arena le tapan el borde de abajo, la nieve cuaja por arriba y la lluvia y la niebla lo alcanzan igual.
 *  `uRoot`: cuánto lo tapa el suelo en metros, cuántas ondas por metro y si acaban en punta (briznas) o en redondo. Los rellenan `Stage` y `Ground`. */
export const outside = { uRoot: { value: new THREE.Vector3() }, uSnow: { value: 0 }, uWet: { value: 0 }, uMist: { value: 0 }, uHaze: { value: new THREE.Color() } };
const WEATHER = `uniform vec3 uRoot; uniform float uSnow; uniform float uWet; uniform float uMist; uniform vec3 uHaze; varying vec2 vEdge;
  float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); } float wave(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  float solid(float up, float k, float bias) { float y = vQ.y + up; return y < vEdge.x || y > vEdge.y ? 0. : texture2D(uMap, vAt + vec2(0., up * k), bias).a; }`;
const VERTEX = `attribute vec2 corner; attribute vec2 sway; uniform float uTime; varying vec2 vAt; varying vec2 vQ; ${SHADE}
  #ifdef OUT
  attribute vec2 edge; varying vec2 vEdge;
  #endif
  void main() { vAt = uv; vQ = corner;
    #ifdef OUT
    vEdge = edge;
    #endif
    vec3 a = modelMatrix[0].xyz, b = modelMatrix[1].xyz, right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    float sx = length(a), sy = length(b), turn = atan(a.y / max(sx, 1e-5), b.y / max(sy, 1e-5)), c = cos(turn), s = sin(turn); vec2 q = corner * vec2(sx, sy); q.x += sin(uTime * 1.6 + sway.y) * sway.x * sx; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    if (determinant(mat3(modelMatrix)) < 0.) q.x = -q.x; vec3 p = (modelMatrix * vec4(position, 1.)).xyz + right * q.x; float tall = viewMatrix[1][1], deep = max(viewMatrix[1][2], .05);
    // Lo que baja del apoyo se tiende en el suelo hacia quien mira; lo demás sube de pie. En pantalla mide lo mismo.
    // Aplastado a lo hondo (escala z casi cero), cuelga: es lo que lleva en la mano quien está dentro de un mueble.
    p += q.y < 0. && length(modelMatrix[2].xyz) > .02 ? normalize(vec3(viewMatrix[0][2], 0., viewMatrix[2][2])) * (-q.y / deep) : vec3(0., q.y / tall, 0.);
    #ifdef SHADE
    gl_Position = settle(p);
    #else
    vec4 e = viewMatrix * vec4(p, 1.); e.z += .05; gl_Position = projectionMatrix * e;
    #endif
  }`;
const FRAGMENT = `uniform sampler2D uMap; uniform vec3 uLight; uniform vec4 uTint; uniform vec4 uCut; uniform vec4 uPulp; varying vec2 vAt; varying vec2 vQ;
  #ifdef OUT
  ${WEATHER}
  #endif
  void main() { if (vQ.x < uCut.x || vQ.x > uCut.y || vQ.y < uCut.z) discard; vec4 c = texture2D(uMap, vAt); float a = clamp((c.a - .5) / max(fwidth(c.a), .02) + .5, 0., 1.) * uTint.a; if (a < .02) discard; vec3 s = c.rgb / max(c.a, .004); s = mix(s, uPulp.rgb, uPulp.a * step(min(vQ.x - uCut.x, uCut.y - vQ.x), uCut.w));
    #ifdef OUT
    float k = fwidth(vAt.y) / max(fwidth(vQ.y), 1e-6), x = vQ.x * uRoot.y + 7.3, tip = 1. - abs(fract(x) * 2. - 1.), high = uRoot.x * mix(.35 + .65 * wave(x), tip * (.35 + .65 * hash(floor(x))), uRoot.z) * smoothstep(.11, .03, vQ.y);
    if (vQ.y < .10 && high > .002) { if (solid(-high, k, 0.) < .5) discard; s *= 1. - .30 * (1. - smoothstep(.1, .8, solid(-high - .05, k, 2.5))) * smoothstep(.10, .02, vQ.y); }
    if (uSnow > .3) { float much = smoothstep(.3, .8, uSnow), cap = min(1., vEdge.y * vEdge.y * 2.2) * (.012 + .07 * wave(vQ.x * 8. + vQ.y * 5.)) * smoothstep(.95 - much, 1.15 - much, wave(vQ.x * 3.1 + vQ.y * 2.3 + 4.) * .8 + .2), top = cap < .012 ? 0. : 1. - smoothstep(.35, .6, solid(cap, k, 1.)); s = mix(s, mix(vec3(.91, .93, .93), vec3(.99, .98, .94), smoothstep(.0, .5, 1. - solid(cap * .5, k, 1.))), top * .92 * smoothstep(.3, .5, uSnow)); }
    s *= 1. - uWet * .16 * (1. - uSnow);
    #endif
    vec3 tone = pow(min(s, 1.), vec3(2.2)) * uLight * uTint.rgb;
    #ifdef OUT
    tone = mix(tone, uHaze, min(.5, uMist * .19));
    #endif
    gl_FragColor = vec4(tone, a);\n#include <colorspace_fragment>\n }`;
const flat = map => new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uLight: paint.uLight, uTint: { value: new THREE.Vector4(1, 1, 1, 1) }, uCut: { value: new THREE.Vector4(-99, 99, -99, 0) }, uPulp: { value: new THREE.Vector4() }, uTime: clock }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, toneMapped: false, ...CUTOUT });

/** Trae las hojas de dibujos de esos grupos. Se piden una sola vez. */
export async function openCards(...groups) {
  const all = await about();
  await Promise.all(Object.entries(all.sheets).filter(([, s]) => groups.includes(s.group)).map(async ([name]) => { if (materials.has(name)) return; const map = await sheet(`../Art/paper/${name}.webp`); if (materials.has(name)) return; map.colorSpace = THREE.NoColorSpace; map.premultiplyAlpha = true; map.needsUpdate = true; materials.set(name, flat(map)); }));
}
export const known = name => { const item = book?.items[name]; return item && materials.has(item.s) ? item : null; };
/** El mismo dibujo, para lo que vive al aire libre. */
const weathered = new Map(), out = name => { if (!weathered.has(name)) weathered.set(name, open_(flat(materials.get(name).uniforms.uMap.value))); return weathered.get(name); }, open_ = m => { m.defines = { OUT: 1 }; Object.assign(m.uniforms, outside); return m; };
export const materialOf = name => materials.get(name), sheetOf = name => book.sheets[name].size;
export const tickCards = time => { clock.value = time; };

function corners(item, scale = 1) { const [, , w, h] = item.r, [ox, oy] = item.o, u = item.u / scale, [W, H] = book.sheets[item.s].size, [x, y] = item.r; return { l: -ox / u, r: (w - ox) / u, t: oy / u, b: (oy - h) / u, u0: x / W, u1: (x + w) / W, v0: 1 - y / H, v1: 1 - (y + h) / H }; }
/** Varias cosas en una sola malla: [nombre, x, y, z, giro (se ignora), tamaño, vaivén]. Todas de la misma hoja. */
export function bunch(parts, wild = false) {
  const at = [], edge = [], corner = [], uv = [], sway = [], index = []; let map = null;
  for (const [name, x, y, z, turn = 0, size = 1, wave = 0] of parts) {
    const item = known(name); if (!item) continue; map = item.s; const q = corners(item, size), n = at.length / 3, flip = Math.sin(turn * 7.3) < 0 && wave > 0; const [l, r] = flip ? [q.u1, q.u0] : [q.u0, q.u1];
    for (const [cx, cy, u, v] of [[flip ? -q.r : q.l, q.t, l, q.v0], [flip ? -q.l : q.r, q.t, r, q.v0], [flip ? -q.l : q.r, q.b, r, q.v1], [flip ? -q.r : q.l, q.b, l, q.v1]]) { at.push(x, y, z); corner.push(cx, cy); uv.push(u, v); edge.push(q.b, q.t); sway.push(cy > 0 ? wave * cy : 0, turn); }
    index.push(n, n + 2, n + 1, n, n + 3, n + 2);
  }
  if (!map) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 2)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, wild ? out(map) : materials.get(map)); mesh.frustumCulled = false; return mesh;
}
/** Una cosa suelta, apoyada donde se ponga. Se puede mover, girar (`rotation.z`), encoger y colgar de otra. */
export function card(name, { size = 1, own = false, wild = false } = {}) {
  const item = known(name); if (!item) return null; const key = name + '|' + size; if (!geometries.has(key)) geometries.set(key, bunch([[name, 0, 0, 0, 0, size]]).geometry);
  const material = wild ? out(item.s) : own ? materials.get(item.s).clone() : materials.get(item.s); if (own && !wild) { material.uniforms.uMap.value = materials.get(item.s).uniforms.uMap.value; material.uniforms.uLight = paint.uLight; material.uniforms.uTime = clock; }
  const mesh = new THREE.Mesh(geometries.get(key), material), holder = new THREE.Group(); mesh.frustumCulled = false; mesh.userData.shared = true; holder.add(mesh); holder.mesh = mesh; holder.item = item; holder.name = name; holder.tall = item.o[1] / item.u * size; holder.wide = item.r[2] / item.u * size; return holder;
}
/** Medidas del dibujo en metros: ancho, alto desde el apoyo y proporción. */
export const sizeOf = name => { const item = known(name); return item && { wide: item.r[2] / item.u, tall: item.o[1] / item.u, deep: (item.r[3] - item.o[1]) / item.u }; };
/** Lo dibuja en un lienzo, para los menús. */
export async function sketch(name, canvas, side = 224) {
  const all = await about(), item = all.items[name]; if (!item) return false; const map = await sheet(`../Art/paper/${item.s}.webp`), [x, y, w, h] = item.r, k = Math.min((side - 12) / w, (side - 12) / h); canvas.width = canvas.height = side; canvas.getContext('2d').drawImage(map.image, x, y, w, h, (side - w * k) / 2, (side - h * k) / 2, w * k, h * k); return true;
}

/** Una ilustración de Codex (tienda, tumbona, carrito…) puesta de pie en el prado. `radius`: lo que ocupa. */
export async function picture(kind, wide) {
  await openSprites(); kind = faceOf(kind); const it = art(kind), from = source(kind); if (!it || !from) return null; const canvas = document.createElement('canvas'), [file, x, y, w, h] = from, image = await atlas(file); canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(image, x, y, w, h, 0, 0, w, h);
  const map = new THREE.CanvasTexture(canvas); map.premultiplyAlpha = true; map.anisotropy = 4; const unit = w / wide, foot = h * (1 - (it.mid ?? .3) * .5), r = wide / 2, up = foot / unit, low = (h - foot) / unit, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute([-r, up, r, up, r, -low, -r, -low], 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(new Float32Array(8), 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute([-low, up, -low, up, -low, up, -low, up], 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const mesh = new THREE.Mesh(g, open_(flat(map))); mesh.frustumCulled = false; mesh.name = kind; mesh.userData.frame = { wide, up, low }; mesh.drop = () => { map.dispose(); mesh.material.dispose(); g.dispose(); }; return mesh;
}

const papers = new Map();
/** Dibujitos sencillos hechos a pluma aquí mismo, en claro para poder teñirlos: marcas, rodajas, llamas y aros. `wide`: metros de lado. */
const DOODLES = {
  mark: g => { g.lineWidth = 4; g.beginPath(); g.moveTo(47, 14); g.quadraticCurveTo(64, 9, 81, 14); g.quadraticCurveTo(76, 32, 64, 42); g.quadraticCurveTo(52, 32, 47, 14); g.fill(); g.stroke(); for (const y of [58, 76, 94, 112]) { g.beginPath(); g.roundRect(60.5, y - 6, 7, 12, 3.5); g.lineWidth = 3; g.stroke(); g.fill(); } },
  slice: g => { g.beginPath(); g.ellipse(64, 66, 52, 38, 0, 0, 7); g.fill(); g.stroke(); g.globalAlpha = .28; g.fillStyle = '#5a3420'; g.beginPath(); g.ellipse(64, 72, 45, 30, 0, .15, 2.99); g.quadraticCurveTo(62, 84, 108, 74); g.fill(); g.globalAlpha = .5; g.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 9); g.lineTo(64 + Math.cos(a) * 34, 64 + Math.sin(a) * 23); g.stroke(); } },
  flame: g => { g.beginPath(); g.moveTo(66, 6); g.bezierCurveTo(74, 44, 104, 56, 100, 90); g.bezierCurveTo(96, 122, 34, 124, 28, 92); g.bezierCurveTo(24, 62, 56, 50, 66, 6); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.moveTo(64, 56); g.bezierCurveTo(68, 78, 84, 84, 80, 100); g.bezierCurveTo(76, 114, 50, 114, 48, 98); g.bezierCurveTo(46, 84, 60, 76, 64, 56); g.fill(); },
  mud: g => { g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, r = 38 + Math.sin(a * 5 + .6) * 2.6 + Math.sin(a * 3 + 2) * 3.4; g.lineTo(60 + Math.cos(a) * r, 62 + Math.sin(a) * r * .9); } g.closePath(); g.fill(); g.stroke(); g.lineWidth = 4; for (const [x, y, r] of [[108, 34, 8], [114, 84, 5], [20, 108, 7]]) { g.beginPath(); g.ellipse(x, y, r, r * .85, 0, 0, 7); g.fill(); g.stroke(); } g.globalAlpha = .20; g.fillStyle = '#3a2010'; g.beginPath(); g.ellipse(64, 74, 27, 17, .1, 0, 7); g.fill(); g.globalAlpha = .55; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(46, 46, 11, 6, -.5, 0, 7); g.fill(); },
  grin: g => { g.lineWidth = 4; const lips = () => { g.beginPath(); g.moveTo(12, 34); g.quadraticCurveTo(64, 52, 116, 34); g.bezierCurveTo(116, 84, 92, 112, 64, 112); g.bezierCurveTo(36, 112, 12, 84, 12, 34); g.closePath(); }; lips(); g.fillStyle = '#8d4038'; g.fill(); g.save(); g.clip(); g.fillStyle = '#d98274'; g.beginPath(); g.ellipse(64, 108, 34, 20, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(50,16,12,.22)'; g.fillRect(0, 30, 128, 16); g.restore(); lips(); g.stroke(); g.lineWidth = 3.5; for (const [x, d] of [[12, -1], [116, 1]]) { g.beginPath(); g.moveTo(x - 1 * d, 28); g.quadraticCurveTo(x + 5 * d, 33, x + 1 * d, 41); g.stroke(); } },
  tooth: g => { g.lineWidth = 7; g.beginPath(); g.moveTo(26, 22); g.quadraticCurveTo(64, 12, 102, 22); g.quadraticCurveTo(110, 66, 96, 100); g.quadraticCurveTo(64, 118, 32, 100); g.quadraticCurveTo(18, 66, 26, 22); g.fill(); g.stroke(); g.globalAlpha = .14; g.fillStyle = '#7a5230'; g.beginPath(); g.moveTo(84, 26); g.quadraticCurveTo(96, 66, 84, 98); g.quadraticCurveTo(100, 96, 97, 92); g.quadraticCurveTo(106, 60, 98, 26); g.fill(); },
  dab: g => { g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, r = 46 + Math.sin(a * 4 + 1) * 6; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * .9); } g.closePath(); g.fill(); g.globalAlpha = .6; g.stroke(); },
  ring: g => { g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, r = 54 + Math.sin(a * 5 + 1) * 1.4; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.stroke(); },
};
export function doodle(kind, wide = .2, tone = '#ffffff') {
  if (!papers.has(kind)) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#4a2c1c'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; DOODLES[kind](g); const map = new THREE.CanvasTexture(c); map.premultiplyAlpha = true; map.anisotropy = 4; papers.set(kind, map); }
  const r = wide / 2, g = new THREE.BufferGeometry(), low = { flame: .06, slice: .5, mark: .04 }[kind] ?? .5, m = flat(papers.get(kind)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute([-r, wide * (1 - low), r, wide * (1 - low), r, -wide * low, -r, -wide * low], 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(new Float32Array(8), 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const holder = new THREE.Group(); holder.add(mesh); holder.mesh = mesh; holder.tint = (tone, a = 1) => { const c = new THREE.Color(tone); m.uniforms.uTint.value.set(c.r, c.g, c.b, a); return holder; }; return holder.tint(tone);
}
/** Lo pone siempre por encima de lo pintado antes, sin mirar profundidades. */
export function above(node, order) { node.traverse(m => { if (!m.isMesh) return; m.renderOrder = order; m.material.depthTest = false; m.material.depthWrite = false; m.material.transparent = true; m.material.alphaToCoverage = false; m.material.blending = THREE.NormalBlending; }); return node; }
/** Una tira dibujada a pluma por una lista de puntos (la caña, el hilo): cuerpo de color con su línea de tinta. */
export class Ribbon {
  constructor(count, { tone = '#ffffff', ink = .3, order = 4 } = {}) {
    const g = this.geometry = new THREE.BufferGeometry(), index = [], uv = []; this.count = count; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < count; i++) { uv.push(0, i / (count - 1), 1, i / (count - 1)); if (i < count - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    this.tone = new THREE.Color(tone); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTone: { value: this.tone }, uInk: { value: ink }, uLight: paint.uLight }, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vAt; uniform vec3 uTone; uniform float uInk; uniform vec3 uLight; void main() { float d = 1. - abs(vAt.x - .5) * 2., w = fwidth(d); vec3 c = mix(vec3(.07, .026, .012), uTone * (.86 + .2 * smoothstep(.2, .8, 1. - vAt.x)), smoothstep(uInk - w, uInk + w, d)); gl_FragColor = vec4(c * uLight, smoothstep(0., w * 1.4, d));\n#include <colorspace_fragment>\n }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** `points`: tantos como `count`; `wide(t)`: medio grosor en metros. */
  lay(points, wide, camera) { const at = this.geometry.attributes.position, way = new THREE.Vector3(), side = new THREE.Vector3(), eye = new THREE.Vector3(); camera.getWorldDirection(eye); points.forEach((p, i) => { way.copy(points[Math.min(i + 1, this.count - 1)]).sub(points[Math.max(0, i - 1)]); side.crossVectors(way, eye).setLength(wide(i / (this.count - 1))); at.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z); at.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z); }); at.needsUpdate = true; }
}
let soft = null;
/** Sombra blanda al pie: una mancha en el suelo, igual para todo. */
export function blob(rx = .4, rz = rx * .62, dark = .26) {
  soft ??= new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(soft, underfoot(new THREE.ShaderMaterial({ uniforms: { uDark: { value: dark } }, toneMapped: false, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vQ; uniform float uDark; void main() { float a = smoothstep(1., .25, length(vQ)) * uDark; if (a < .004) discard; gl_FragColor = vec4(.16, .09, .05, a); }' })));
  mesh.scale.set(rx, 1, rz); mesh.position.y = .006; mesh.renderOrder = -8; mesh.frustumCulled = false; return mesh;
}

/** Montón de espuma dibujada: copos de papel con una sola línea de tinta alrededor de todo el montón. Se colocan como en un `InstancedMesh`. */
export class Suds extends THREE.InstancedMesh {
  constructor(count, { ink = .008, order = 3 } = {}) {
    const skin = (edge, body) => new THREE.ShaderMaterial({ uniforms: { uLight: paint.uLight, uEdge: { value: edge } }, toneMapped: false, ...CUTOUT,
      vertexShader: `uniform float uEdge; varying vec2 vQ; varying float vN; void main() { mat4 all = modelMatrix * instanceMatrix; float s = length(all[0].xyz); vQ = position.xy; vN = fract(all[3].x * 7.31 + all[3].y * 13.7); vec4 e = viewMatrix * vec4(all[3].xyz, 1.); e.xy += position.xy * (s + (s > .002 ? uEdge : 0.)); e.z += ${edge ? '-.02' : '.02'}; gl_Position = projectionMatrix * e; }`,
      fragmentShader: `uniform vec3 uLight; varying vec2 vQ; varying float vN; void main() { float d = length(vQ), a = clamp((1. - d) / max(fwidth(d), .002), 0., 1.); if (a < .02) discard; ${body} gl_FragColor = vec4(c * uLight, a);\n#include <colorspace_fragment>\n }` });
    super(new THREE.PlaneGeometry(2, 2), skin(0, 'float low = smoothstep(.15, .95, length(vQ - vec2(-.22, .34))); vec3 c = mix(vec3(1., .985, .935), vec3(.72, .84, .81), low * .46); c = mix(c, vec3(1., .995, .97), smoothstep(.30, .16, length((vQ - vec2(-.34, .42)) * vec2(1., 1.4)))); c *= .97 + .05 * vN;'), count);
    this.ink = new THREE.InstancedMesh(this.geometry, skin(ink, 'vec3 c = vec3(.20, .13, .085);'), count); this.ink.instanceMatrix = this.instanceMatrix; this.add(this.ink); this.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.frustumCulled = this.ink.frustumCulled = false; this.renderOrder = order; this.ink.renderOrder = order - .1;
  }
  /** La tinta, más fina o más gruesa, en metros. */
  set line(v) { this.ink.material.uniforms.uEdge.value = v; }
  drop() { this.material.dispose(); this.ink.material.dispose(); this.geometry.dispose(); this.dispose(); }
}
