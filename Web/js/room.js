// Los sitios ajenos: las cinco tiendas y las casas de los vecinos. Cada uno es una lámina de Codex con el suelo, los muebles y las luces ya pintados;
// aquí se pone detrás de lo que se mueve y se colocan sobre su suelo las piezas que hoy se venden. Por dónde se anda y qué hueco toca a cada cosa lo dice el motor.
import * as THREE from '../vendor/three.module.min.js';
import { Plate, PITCH } from './paper.js';
import { paint } from './paint.js';
import { art, faceOf } from './sprites.js';

const SIN = Math.sin(PITCH), V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Cuánto de la lámina se ve siempre: el ancho y el alto mínimos, en partes de la lámina. En un móvil de pie entra la sala entera y casi toda la lámina. */
const WIDE = .67, TALL = .72;

/** La misma luz que llevan las criaturas y los muebles: así nada parece pegado encima. Donde la lámina no llega sigue del revés: nítida arriba y abajo (en un móvil alto falta un poco) y cada vez más borrosa a los lados (con el móvil tumbado, para que no parezca otra sala). */
const FRAGMENT = `uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 uCosy; uniform vec4 uFires[6]; uniform float uLampOn; uniform vec2 uSize; varying vec2 vAt;
  void main() { vec2 out_ = max(max(-vAt, vAt - 1.), 0.) * uSize; vec3 c = texture2D(uMap, vAt).rgb;
    if (out_.x > 0.) { float soft = min(1., out_.x / 90.); vec2 r = vec2(26. * soft) / uSize; vec3 sum = vec3(0.); for (int i = 0; i < 12; i++) { float a = float(i) * 2.4, d = sqrt((float(i) + .5) / 12.); sum += textureLod(uMap, vAt + vec2(cos(a), sin(a)) * d * r, 3.4 * soft).rgb; } c = sum / 12.; }
    float near_ = 0.; for (int i = 0; i < 6; i++) { vec2 d = (vAt - uFires[i].xy) * vec2(1., uSize.y / uSize.x) / uFires[i].z; near_ += uFires[i].w * exp(-dot(d, d)); }
    vec2 mid = (vAt - vec2(.5, .52)) * vec2(1.25, 1.2); float lamp = min(.7, uLampOn * .55) * .94 * smoothstep(1.05, .55, length(mid));
    gl_FragColor = vec4(c * mix(mix(uLight, uCosy, lamp), vec3(1.02, .88, .70), min(1., near_) * smoothstep(.3, 1.4, uLampOn)) * mix(1., .80, smoothstep(0., 260., out_.x)), 1.);\n#include <colorspace_fragment>\n }`;

const loader = new THREE.TextureLoader(), kept = new Map();
/** Dónde hay faroles en cada lámina. Si no llega, la sala se ve igual, solo que sin rincones alumbrados. */
let lamps = null; const openLamps = () => lamps ??= fetch('../Art/paper/faroles.json').then(r => r.ok ? r.json() : {}).catch(() => (lamps = null, {}));
/** La lámina de un sitio. Solo se guardan dos: la que se ve y la anterior. */
export function roomSheet(name) {
  let task = kept.get(name); if (task) { kept.delete(name); kept.set(name, task); return task; }
  task = loader.loadAsync(`../Art/paper/${name}.webp`).then(map => { map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4; return map; }).catch(error => { kept.delete(name); throw error; });
  kept.set(name, task); for (const [old, one] of kept) { if (kept.size <= 2) break; kept.delete(old); one.then(map => map.dispose()).catch(() => {}); } return task;
}

export class RoomPlate extends Plate {
  constructor() {
    super(-19, {}, 1); const g = this.mesh.geometry, p = g.attributes.position, q = g.attributes.uv; for (let i = 0; i < 4; i++) { const x = q.getX(i) * 3 - 1, y = q.getY(i) * 3 - 1; q.setXY(i, x, y); p.setXY(i, x, y - 1); }
    this.material = new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uFlip: { value: 0 }, uInside: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uLight: paint.uLight, uLampOn: paint.uLampOn, uCosy: paint.uCosy, uFires: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) } }, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, toneMapped: false });
    this.mesh.material = this.material; this.room = null;
  }
  async open(room) { const [map, lit] = await Promise.all([roomSheet(room.plate), openLamps()]); this.show(map); this.fires(lit[room.plate]); this.material.uniforms.uSize.value.set(...room.size); this.room = room; this.pin(room.pin, V(0, 0, 0), room.unit, 0); }
  /** Los faroles y fuegos pintados en la lámina (`Art/paper/faroles.json`): de noche cada uno alumbra su rincón. */
  fires(spots = []) { this.material.uniforms.uFires.value.forEach((v, i) => { const o = spots[i]; if (o) v.set(o[0], o[1], o[2], .95); else v.set(0, 0, 1, 0); }); }
  hide() { this.room = null; this.mesh.visible = false; }
  /** Metros que caben a lo alto de la pantalla para que se vea la sala entera. */
  tall(aspect) { const { size: [w, h], unit } = this.room; return Math.max(WIDE * w / unit / aspect, TALL * h / unit); }
  /** El punto del suelo al que se mira: el centro de la lámina, corrido lo que diga el dedo sin salirse de ella. `tall`: metros de alto que se ven. */
  aim(goal, pan, tall, aspect, low) {
    const { size: [w, h], unit, pin } = this.room, within = (v, half, all) => half * 2 >= all ? all / 2 : Math.max(half, Math.min(all - half, v)), W = w / unit, H = h / unit;
    const x = within(W / 2 + pan.x, tall * aspect / 2, W), y = within(H * .545 + pan.z * SIN, tall / 2, H) - low; return goal.set(x - pin[0] / unit, 0, (y - pin[1] / unit) / SIN);
  }
}

// ---------- Lo que se vende ----------
/** El lienzo del caballete, en partes de su dibujo (desde abajo a la izquierda): ahí va lo que en casa iría colgado. */
const SHOWN = 1.65, EASEL = { board: [[.273, .849], [.839, .828], [.764, .383], [.198, .404]], at: [.52, .618], w: .66, h: .56 };
/** Coloca la mercancía de `house.room` en sus huecos. Lo de mesa va en un taburete; lo de pared, en un caballete; las alfombras, extendidas en el suelo. */
export function display(house, { ground, stand, glow }) {
  const { plan, info: all, sprites } = house, near_ = house.near;
  const wares = plan.items.map(item => ({ item, info: all[item.kind], ...item.ware })).filter(o => o.info && sprites.at(faceOf(o.item.kind))).sort((a, b) => (b.info.slot === 'rug') - (a.info.slot === 'rug') || a.z - b.z);
  for (const { item, info, x, z, w: most, h: high } of wares) {
    const { kind } = item, name = faceOf(kind), one = art(name), q = sprites.at(name), P = V(x, 0, z), seed = item.id * 2.4 % 6.28;
    if (info.slot === 'rug') {
      let [w, h] = house.measure(kind, name), k = Math.min(1, most / w); w *= k * .98; const deep = (one.flat ? w * info.d / info.w : h * k / SIN) / 2, c = [V(x - w / 2, .008, z - deep), V(x + w / 2, .008, z - deep), V(x + w / 2, .008, z + deep), V(x - w / 2, .008, z + deep)];
      ground.quad(c, q); house.boxes.set(item.id, { rug: { x: (x - w / 2) / .3, z: (z - deep) / .3, w: w / .3, d: deep * 2 / .3 }, depth: -1e3, top: V(x, .05, z - deep) }); continue;
    }
    const prop = info.slot === 'top' || info.slot === 'toy' ? 'stool' : info.slot === 'wall' || info.slot === 'window' ? 'easel' : null, base = prop ?? name, plane = { at: P, way: house.fore };
    // Lo que mide cada cosa: su tamaño de siempre, encogido solo si no cabe en su hueco.
    let [w, h] = house.measure(prop ?? kind, base), mw = w, mh = h, seat = 0; const prints = house.soil?.kit.feet?.muebles[base] ?? [[.5, .05, .34]], full = prints.reduce((sum, p) => sum + p[2], 0), v0 = prints.reduce((sum, p) => sum + p[1] * p[2], 0) / full;
    if (prop === 'stool') { [mw, mh] = house.measure(kind); w *= 1.25; h *= 1.25; const s = Math.min(1.5, w * .92 / mw, 1.1 / mh); mw *= s; mh *= s; seat = h * .80; }
    if (prop === 'easel') { w *= 1.12; h *= 1.12; const s = Math.min(w * EASEL.w / q.ratio, h * EASEL.h); mh = s; mw = s * q.ratio; }
    // Lo pequeño se enseña algo más grande que en casa, para que se distinga desde el móvil.
    const total = prop === 'stool' ? seat + mh : h, k = Math.min(Math.max(1, Math.min(1.6, SHOWN / total)), most / Math.max(w, mw), high / total); w *= k; h *= k; mw *= k; mh *= k; seat *= k;
    const b0 = -v0 * h, p = (a, b) => house.onto(P, a, b, plane), where = (u, v) => p((u - .5) * w, b0 + v * h), leaf = (at, W, H, sheet, options) => stand.quad([at(-W / 2, H), at(W / 2, H), at(W / 2, 0), at(-W / 2, 0)], sheet, options), sway = one.sway || 0;
    const under = sprites.at(base); if (!under) continue; leaf((a, b) => p(a, b0 + b), w, h, under, prop ? {} : { sway, phase: seed });
    house.ground_(item, { ...all[prop ?? kind], w: all[prop ?? kind].w * k, d: all[prop ?? kind].d * k }, { P, w, h, b0, q: under, flip: false, seed, sway: prop ? 0 : sway, p, picked: false, base });
    let l = -w / 2, r = w / 2, low = b0, top = b0 + h; const lift = n => (a, b) => p(a, b).addScaledVector(near_, n);
    if (prop === 'stool') {
      const up = lift(.05), foot = b0 + seat; leaf((a, b) => up(a, foot - mh * .05 + b), mw, mh, q, { sway, phase: seed }); top = foot + mh; l = Math.min(l, -mw / 2); r = Math.max(r, mw / 2);
      // El roce de lo que hay encima, sobre el asiento.
      const c = p(0, foot + mh * .02).addScaledVector(near_, .025), rx = mw * .44, ry = Math.max(.03, mw * .12), e = (a, b) => c.clone().addScaledVector(house.right, a * rx).addScaledVector(house.up, b * ry); house.rests.quad([e(-1, 1), e(1, 1), e(1, -1), e(-1, -1)], { u0: 0, u1: 1, v0: 1, v1: 0 });
    }
    if (prop === 'easel') {
      const near = lift(.03), over = lift(.06), at = (u, v) => [(u - .5) * w, b0 + v * h], [cx, cy] = at(...EASEL.at), cloth = sprites.at('paper_plain'); if (cloth) stand.quad(EASEL.board.map(([u, v]) => near(...at(u, v))), cloth);
      leaf((a, b) => over(cx + a, cy - mh / 2 + b), mw, mh, q, { sway: 0 }); top = Math.max(top, cy + mh / 2);
    }
    const A = P.dot(house.right), B = P.dot(house.up); house.boxes.set(item.id, { l: A + l, r: A + r, b: B + low, t: B + top, depth: z, plane: P, name, rect: true, where, top: p(0, top) });
    if (one.glow) { const foot = prop === 'stool' ? b0 + seat : b0, W = prop ? mw : w, H = prop ? mh : h; if (prop !== 'easel') house.gleam(glow, p((one.glow[0] - .5) * W, foot + one.glow[1] * H), info.lamp?.[3] || 1); }
  }
}
/** Los dibujos que hacen falta y a cuántos puntos de alto. */
export function wanted(house) {
  const want = { toy_ball: 110 }; for (const { kind } of house.plan.items) { const slot = house.info[kind]?.slot; want[faceOf(kind)] = Math.max(200, Math.min(440, Math.round(house.measure(kind, faceOf(kind))[1] * 300))); if (slot === 'top' || slot === 'toy') want.stool = 200; if (slot === 'wall' || slot === 'window') { want.easel = 330; want.paper_plain = 256; want[kind] = 230; } } return want;
}
