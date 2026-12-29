// Los sitios de papel: bosque, playa, mercado, estanques y cocinas. Cada uno es una lámina que pinta `ArtStudio/paper/escenas.py`.
// Su relieve no se ve: solo dice qué queda delante de qué, para que la criatura pase por detrás de un árbol pintado. Cada punto del relieve lleva encima el píxel que le toca.
import * as THREE from '../vendor/three.module.min.js';
import { Plate, FRAGMENT, sheet, glows } from './paper.js';
import { card, known, materialOf, sheetOf } from './cards.js';

const VERTEX = `uniform vec4 uFit; uniform vec2 uTilt; uniform vec2 uSize; uniform float uSpan; varying vec2 vAt; varying vec2 vReal; varying float vUp;
  void main() { vUp = normal.y; vec3 p = position * uSpan; vec2 px = vec2(uFit.x + p.x * uFit.z, uFit.y - (p.y * uTilt.x - p.z * uTilt.y) * uFit.z); vAt = vec2(px.x / uSize.x, 1. - px.y / uSize.y); vReal = vAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
/** Monta el sitio: lámina de fondo, relieve y piezas. Devuelve el grupo, con lo que el sitio sabe de sí mismo en `userData`. */
export async function dressScene(gltf, id, uniforms, inside = false) {
  const root = gltf.scene.children[0], info = root.userData, { unit, pitch, box: [x0, , , y1], size } = info.plate, map = await sheet(`../Art/paper/scene_${id}.webp`), place = new THREE.Group(); place.userData = info; place.sheet = { map, size: new THREE.Vector2(...size), fit: new THREE.Vector4(-x0 * unit, y1 * unit, unit, 0) };
  const tilt = place.sheet.tilt = new THREE.Vector2(Math.cos(pitch), Math.sin(pitch)), back = new Plate(-20, uniforms, { inside }); back.show(map); back.pin([-x0 * unit, y1 * unit], new THREE.Vector3(), unit, 0, false, pitch); place.add(back.mesh);
  const land = new THREE.ShaderMaterial({ defines: { SCENE: 1 }, uniforms: { ...back.material.uniforms, uFit: { value: new THREE.Vector4(-x0 * unit, y1 * unit, unit, 0) }, uTilt: { value: tilt }, uSpan: { value: 1 }, uSize: { value: new THREE.Vector2(...size) } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, toneMapped: false });
  for (const node of [...root.children]) {
    root.remove(node); const { name } = node; place.add(node); if (!node.isMesh) continue; node.frustumCulled = false; node.receiveShadow = node.castShadow = false; node.material.dispose(); if (land.uniforms.uSpan.value === 1) land.uniforms.uSpan.value = node.scale.x;
    if (name === 'land' || name === 'water') { node.material = land; node.renderOrder = name === 'land' ? -6 : -7; continue; }
    const from = name.startsWith('base_') ? `wheel_${name.slice(5)}_base` : name, item = known(from); if (!item) { console.error('falta el dibujo ' + from); node.visible = false; continue; }
    const [w, h] = sheetOf(item.s); node.material = new THREE.ShaderMaterial({ defines: { PIECE: 1, SCENE: 1 }, uniforms: { ...back.material.uniforms, uMap: materialOf(item.s).uniforms.uMap, uFit: { value: new THREE.Vector4(item.r[0] + item.o[0], item.r[1] + item.o[1], item.u, 0) }, uTilt: { value: tilt }, uSpan: { value: node.scale.x }, uSize: { value: new THREE.Vector2(w, h) } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); node.renderOrder = -5;
  }
  const lit = info.glow?.length ? glows(info.glow, uniforms) : null; if (lit) place.add(lit);
  place.dispose = () => { back.mesh.geometry.dispose(); back.material.dispose(); land.dispose(); for (const node of place.children) if (node.isMesh && node !== back.mesh) { node.geometry.dispose(); node.material.dispose(); } }; return place;
}

/** Los sitios que son una sola lámina de Codex, sin piezas: todo está pintado y quien está se pone donde nada lo tapa. Los puntos van en píxeles de la lámina.
    `posts`: puestos (`me`, la criatura; `by`, quien está a su lado). `things`: donde aparece lo que se recoge. */
export const SHEETS = {
  market: {
    name: 'dewmeadow_plaza', unit: 104, pitch: .37, pin: [512, 800], sky: '#a9cde2', crowns: [[205, 40, 250, 130], [60, 770, 120, 130], [768, 215, 92, 72], [950, 1120, 100, 100], [935, 130, 120, 75]],
    lamps: [[267, 384, 1.1], [868, 472, .95]],
    posts: [{ me: [395, 800], by: [560, 760] }, { me: [250, 545], by: [395, 760] }, { me: [712, 985], by: [545, 830] }], things: [[250, 800], [690, 735], [650, 1180], [560, 1330]]
  }
};
export async function dressSheet({ name, unit, pitch, pin, sky, crowns, lamps }, uniforms) {
  const [map, life] = await Promise.all([sheet(`../Art/paper/scene_${name}.webp`), sheet(`../Art/paper/vida_${name}.webp`)]), { width, height } = map.image, place = new THREE.Group(), back = new Plate(-20, uniforms, { alive: true }), box = [-pin[0] / unit, (width - pin[0]) / unit, (pin[1] - height) / unit, pin[1] / unit];
  back.show(map); back.pin(pin, new THREE.Vector3(), unit, 0, false, pitch); back.enliven(life, crowns); place.add(back.mesh); place.back = back;
  place.userData = { plate: { unit, pitch, box, size: [width, height] }, sky, wide: width / unit, anchors: {}, sites: {}, lamps: [] }; place.sheet = { map, size: new THREE.Vector2(width, height), fit: new THREE.Vector4(...pin, unit, 0), tilt: new THREE.Vector2(Math.cos(pitch), Math.sin(pitch)) };
  const lit = glows(lamps.map(([x, y, r]) => [x - pin[0], pin[1] - y, 0, r * unit]), uniforms); lit.material.uniforms.uK.value = 1.5; lit.scale.setScalar(1 / unit); lit.rotation.copy(back.mesh.rotation); lit.renderOrder = -6; place.add(lit);
  place.dispose = () => { back.mesh.geometry.dispose(); back.material.dispose(); lit.geometry.dispose(); lit.material.dispose(); }; return place;
}
/** El punto del suelo que cae en ese píxel de una lámina suelta. */
const onSheet = ({ unit, pitch, pin }, [px, py]) => [(px - pin[0]) / unit, (py - pin[1]) / unit / Math.sin(pitch)];
for (const one of Object.values(SHEETS)) { one.things = one.things.map(p => onSheet(one, p)); one.posts = one.posts.map(({ me, by }) => ({ me: onSheet(one, me), by: onSheet(one, by), eye: ((me[0] + by[0]) / 2 - one.pin[0]) / one.unit })); }

/** Un animalito de papel: cinco dibujos, de frente a espaldas, y sus espejos. */
export class Turning extends THREE.Group {
  constructor(name, size = 1) { super(); this.views = [0, 1, 2, 3, 4].map(k => card(`${name}_${k}`, { size })).filter(Boolean); this.add(...this.views); this.face(0); }
  get tall() { return this.views[0]?.tall ?? .3; }
  /** `yaw`: hacia dónde mira, en radianes; 0 es hacia nosotros. */
  face(yaw) { const a = Math.atan2(Math.sin(yaw), Math.cos(yaw)), k = Math.min(this.views.length - 1, Math.round(Math.abs(a) / (Math.PI / 4))); this.views.forEach((one, i) => { one.visible = i === k; one.scale.x = a < 0 ? -1 : 1; }); }
}

/** El tiovivo: techo con seis posturas y seis caballitos que dan la vuelta, cada uno con ocho. */
export class Wheel extends THREE.Group {
  constructor(tag) {
    super(); this.roofs = [0, 1, 2, 3, 4, 5].map(k => card(`wheel_${tag}_roof_${k}`)).filter(Boolean); this.horses = [0, 1, 2, 3, 4, 5].map(i => { const root = new THREE.Group(); root.views = [0, 1, 2, 3, 4, 5, 6, 7].map(k => card(`wheel_${tag}_horse_${i}_${k}`)).filter(Boolean); root.add(...root.views); return root; }); this.add(...this.roofs, ...this.horses); this.roofs.forEach(one => one.traverse(m => { m.renderOrder = 2; })); this.turn(0);
  }
  turn(a) {
    const step = Math.PI / 18, k = ((Math.round(a / step) % 6) + 6) % 6; this.roofs.forEach((one, i) => { one.visible = i === k; });
    this.horses.forEach((one, i) => { const b = a + i * Math.PI / 3, q = ((Math.round(b / (Math.PI / 4)) % 8) + 8) % 8; one.position.set(Math.sin(b) * .78, 0, Math.cos(b) * .78); one.views.forEach((v, j) => { v.visible = j === q; }); });
  }
}
