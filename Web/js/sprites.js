// Las ilustraciones de Paperwood V5, listas para la escena. De los atlas de Codex se copia a una sola hoja lo que hay ahora en la casa:
// así la casa entera se dibuja de una vez y en la memoria del móvil no hay diez láminas, hay una.
import * as THREE from '../vendor/three.module.min.js';
import { paint, underfoot, SHADE, CUTOUT } from './paint.js';

const HOME = '../Art/paper/v5/', SIDE = 2048, GAP = 4;
let data = null, about = null; const images = new Map();
/** Qué hay en cada atlas y cómo se usa cada mueble. */
export function openSprites() { return about ??= fetch(HOME + 'muebles.json').then(r => { if (!r.ok) throw new Error('faltan las ilustraciones'); return r.json(); }).then(d => data = d).catch(error => { about = null; throw error; }); }
export const art = kind => data?.items[kind];
/** En los hogares de NIDO V6 las piezas se ven rectas: `dresser@0` de frente, `@1` con el frente a la derecha, `@2` por detrás, `@3` con el frente a la izquierda, `@i` la miniatura o la única vista de lo que es redondo.
 *  Lo que aún no tiene vistas rectas, y todo fuera de ahí, va con el dibujo de siempre. Qué hay lo dice muebles.json. */
const faces = { on: false }; export const useFaces = on => { faces.on = !!on; };
export const faceOf = (kind, face = 'i') => faces.on && data ? [`${kind}@${face}`, `${kind}@${face === 'i' ? 0 : 'i'}`].find(name => data.items[name]) ?? kind : kind;
/** Un atlas, recién pedido o de los últimos que se han usado. */
export function atlas(file) {
  let one = images.get(file); if (one) { images.delete(file); images.set(file, one); return one.task; }
  one = { image: null }; one.task = new Promise((done, fail) => { const image = new Image(); image.onload = () => { one.image = image; done(image); }; image.onerror = () => { images.delete(file); fail(new Error('falta ' + file)); }; image.src = HOME + file; }); images.set(file, one);
  // Se guardan los últimos que quepan en lo que ocupan cuatro atlas grandes; las hojas de un solo mueble son pequeñas.
  let room = 16e6; for (const key of [...images.keys()].reverse()) { const { image } = images.get(key); if (!image) continue; room -= image.width * image.height; if (room < 0 && key !== file) images.delete(key); }
  return one.task;
}
/** De dónde sale un dibujo: [archivo, x, y, ancho, alto]. `floor_x` y `paper_x`: suelos y papeles. */
export function source(name) { const tile = data.surfaces[name.replace(/^(floor|paper)_/, '$1:')]; if (tile && /^(floor|paper)_/.test(name)) return ['suelos.webp', ...tile]; const one = data.items[name]; return one ? [data.sheets[one.a], ...one.r] : null; }

/** La hoja con todo lo que se ve. `need` la completa; lo que ya está no se vuelve a copiar. */
export class Sprites {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = SIDE; this.pen = this.canvas.getContext('2d', { willReadFrequently: false }); this.map = new THREE.CanvasTexture(this.canvas); this.map.premultiplyAlpha = true; this.map.generateMipmaps = true; this.map.minFilter = THREE.LinearMipmapLinearFilter; this.map.anisotropy = 4; this.map.flipY = false; this.masks = new Map(); this.wipe();
  }
  wipe() { this.pen.clearRect(0, 0, SIDE, SIDE); this.pen.fillStyle = '#fff'; this.pen.fillRect(0, 0, 8, 8); this.spots = new Map(); this.shelves = [{ y: 0, h: 8, x: 12 }]; this.low = 12; this.map.needsUpdate = true; }
  /** `sizes`: { nombre: píxeles de alto que hacen falta }. */
  async need(sizes) {
    await openSprites(); const names = Object.keys(sizes); if (names.every(name => this.spots.has(name))) return false;
    await Promise.all([...new Set(names.filter(name => !this.spots.has(name)).map(name => source(name)?.[0]).filter(Boolean))].map(atlas));
    // Si no caben los nuevos, se empieza la hoja otra vez solo con lo que hay ahora.
    if (!await this.fill(sizes)) { this.wipe(); if (!await this.fill(sizes) && !await (this.wipe(), this.fill(sizes, .7))) console.error('la hoja de muebles no da más de sí'); }
    this.map.needsUpdate = true; return true;
  }
  async fill(sizes, k = 1) {
    const wait = Object.keys(sizes).filter(name => !this.spots.has(name) && source(name)).map(name => { const [file, x, y, w, h] = source(name), tile = /^(floor|paper)_/.test(name), s = tile ? 1 : Math.min(1, sizes[name] / h) * k; return { name, file, x, y, w, h, W: Math.ceil(w * s), H: Math.ceil(h * s) }; }).sort((a, b) => b.H - a.H);
    for (const one of wait) {
      let shelf = this.shelves.find(s => s.h >= one.H && s.h <= one.H * 1.35 + 12 && s.x + one.W + GAP <= SIDE); if (!shelf) { if (this.low + one.H + GAP > SIDE) { shelf = this.shelves.find(s => s.h >= one.H && s.x + one.W + GAP <= SIDE); if (!shelf) return false; } else { shelf = { y: this.low, h: one.H, x: 0 }; this.low += one.H + GAP; this.shelves.push(shelf); } }
      const image = await atlas(one.file), { x } = shelf; this.pen.drawImage(image, one.x, one.y, one.w, one.h, x, shelf.y, one.W, one.H); shelf.x += one.W + GAP; const inset = /^(floor|paper)_/.test(one.name) ? 1.5 : 0;
      this.spots.set(one.name, { u0: (x + inset) / SIDE, v0: (shelf.y + inset) / SIDE, u1: (x + one.W - inset) / SIDE, v1: (shelf.y + one.H - inset) / SIDE, ratio: one.w / one.h });
      const mask = document.createElement('canvas'); mask.width = mask.height = 24; const g = mask.getContext('2d'); g.drawImage(image, one.x, one.y, one.w, one.h, 0, 0, 24, 24); this.masks.set(one.name, g.getImageData(0, 0, 24, 24).data);
    }
    return true;
  }
  at(name) { return this.spots.get(name); }
  /** Si ese punto del dibujo está pintado (u desde la izquierda, v desde abajo). */
  solid(name, u, v) { const mask = this.masks.get(name); if (!mask || u < 0 || v < 0 || u > 1 || v > 1) return false; return mask[(Math.min(23, Math.floor((1 - v) * 24)) * 24 + Math.min(23, Math.floor(u * 24))) * 4 + 3] > 40; }
}
/** Dibuja un mueble, un suelo o un papel en un lienzo del catálogo. */
export async function portray(name, canvas) {
  await openSprites(); name = faceOf(name); const from = source(name); if (!from) return false; const [file, x, y, w, h] = from, image = await atlas(file), side = canvas.width = canvas.height = 224, g = canvas.getContext('2d'), tile = /^(floor|paper)_/.test(name);
  if (tile) { g.beginPath(); g.roundRect(14, 14, side - 28, side - 28, 34); g.clip(); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.drawImage(image, x, y, w, h, 14 + i * (side - 28) / 2, 14 + j * (side - 28) / 2, (side - 28) / 2 + 1, (side - 28) / 2 + 1); return true; }
  const k = Math.min((side - 16) / w, (side - 16) / h); g.drawImage(image, x, y, w, h, (side - w * k) / 2, (side - h * k) / 2, w * k, h * k); return true;
}

const VERTEX = `attribute vec4 tint; attribute vec2 sway; uniform float uTime; uniform vec3 uRight; varying vec2 vAt; varying vec4 vTint; ${SHADE}
  void main() { vAt = uv; vTint = tint; vec3 p = position + uRight * sin(uTime * 1.25 + sway.y) * sway.x * (.7 + .3 * sin(uTime * .37 + sway.y * 2.));
    #ifdef SHADE
    gl_Position = settle((modelMatrix * vec4(p, 1.)).xyz);
    #else
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    #endif
  }`;
const FRAGMENT = `uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 uCosy; uniform float uLampOn; uniform float uIndoor; uniform float uCut; varying vec2 vAt; varying vec4 vTint;
  void main() { vec4 c = texture2D(uMap, vAt); float a = mix(c.a, clamp((c.a - .5) / max(fwidth(c.a), .02) + .5, 0., 1.), uCut) * vTint.a; if (a < .02) discard; vec3 s = c.rgb / max(c.a, .004) * vTint.rgb;
    vec3 light = mix(uLight, uCosy, min(.7, uLampOn * .55) * uIndoor); gl_FragColor = vec4(pow(min(s, 1.), vec3(2.2)) * light, a);\n#include <colorspace_fragment>\n }`;
/** El papel del que está hecho todo lo de la casa. `cut`: se recorta y tapa lo de detrás; si no, se funde con el suelo. */
export function paperMaterial(map, uniforms, { cut = true, indoor = .94 } = {}) {
  const material = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uLight: paint.uLight, uLampOn: paint.uLampOn, uCosy: paint.uCosy, uIndoor: { value: indoor }, uCut: { value: cut ? 1 : 0 }, uTime: uniforms.uTime || { value: 0 }, uRight: { value: new THREE.Vector3(1, 0, 0) } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, toneMapped: false, ...(cut ? CUTOUT : {}) }); return cut ? material : underfoot(material);
}
const GLOW = 'varying vec2 vAt; varying float vK; uniform float uLampOn; uniform float uTime; void main() { float r = length(vAt - .5) * 2.; float a = pow(smoothstep(1., 0., r), 3.6) * vK * min(.72, uLampOn * .7) * (.94 + .06 * sin(uTime * 5.3 + vK * 40.)); if (a < .0002) discard; gl_FragColor = vec4(vec3(1., .66, .30) * a, 1.);\n#include <colorspace_fragment>\n }';
export function glowMaterial(uniforms) { return new THREE.ShaderMaterial({ uniforms: { uLampOn: paint.uLampOn, uTime: uniforms.uTime || { value: 0 } }, vertexShader: 'attribute vec4 tint; varying vec2 vAt; varying float vK; void main() { vAt = uv; vK = tint.a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: GLOW, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }); }

/** Va juntando hojas de papel en una sola malla. */
export class Leaves {
  constructor() { this.p = []; this.t = []; this.c = []; this.s = []; this.i = []; }
  point(at, u, v, tint, sway = 0, phase = 0) { this.p.push(at.x, at.y, at.z); this.t.push(u, v); this.c.push(...tint); this.s.push(sway, phase); return this.p.length / 3 - 1; }
  /** Cuatro esquinas: arriba izquierda, arriba derecha, abajo derecha, abajo izquierda. `top`: lo que se mece arriba; negativo, lo que cuelga. */
  quad([a, b, c, d], q, { flip = false, tint = [1, 1, 1, 1], sway = 0, phase = 0 } = {}) {
    const [l, r] = flip ? [q.u1, q.u0] : [q.u0, q.u1], up = Math.max(0, sway), down = Math.max(0, -sway), n = [this.point(a, l, q.v0, tint, up, phase), this.point(b, r, q.v0, tint, up, phase), this.point(c, r, q.v1, tint, down, phase), this.point(d, l, q.v1, tint, down, phase)]; this.i.push(n[0], n[2], n[1], n[0], n[3], n[2]);
  }
  /** Un trozo del dibujo, recortado. `where(u, v)` da el punto del mundo. */
  piece(points, q, where, { flip = false, tint = [1, 1, 1, 1] } = {}) {
    const flat = points.map(([u, v]) => new THREE.Vector2(u, v)), first = this.p.length / 3; for (const { x: u, y: v } of flat) this.point(where(flip ? 1 - u : u, v), q.u0 + (q.u1 - q.u0) * u, q.v1 + (q.v0 - q.v1) * v, tint); for (const f of THREE.ShapeUtils.triangulateShape(flat, [])) this.i.push(...f.map(n => n + first));
  }
  mesh(material, old = null) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('sway', new THREE.Float32BufferAttribute(this.s, 2)); g.setIndex(this.i);
    if (old) { old.geometry.dispose(); old.geometry = g; old.visible = this.i.length > 0; return old; } const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.visible = this.i.length > 0; return mesh;
  }
}
