// Lo que vive en una lámina de NIDO V6: racimos de hojas, flores, juncos, nenúfares, nubes, mariposas y luciérnagas, cada cosa por su cuenta.
// Las piezas y sus sitios los prepara ArtStudio/paper/vivo.py. Todo se dibuja de una vez y el movimiento lo hace la tarjeta gráfica: aquí solo se dice qué hora es, cuánto viento hay y dónde se ha tocado.
// Ninguna pieza se deforma: un racimo gira entero de su rama; un junco se dobla desde la raíz.
import * as THREE from '../vendor/three.module.min.js';

const HOLD = '../Art/paper/', TOUCHES = 3; let book = null, atlas = null;
/** El atlas y las cuentas, una sola vez. */
export function openVivo() {
  return book ??= (async () => {
    const r = await fetch(HOLD + 'vivo.json'); if (!r.ok) throw new Error('falta vivo.json'); const data = await r.json(), t = await new THREE.TextureLoader().loadAsync(HOLD + 'vivo_dewmeadow.webp?v=' + data.v);
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; atlas = t; return data;
  })().catch(error => { book = null; throw error; });
}

/** `seat`: de dónde cuelga (x, y, en puntos de la lámina), modo y fase. `way`: cuánto se mueve, grupo, altura sobre la raíz y si va por delante de la casa. */
const VERTEX = `attribute vec4 seat; attribute vec4 way; uniform vec2 uSize; uniform float uTime; uniform float uWind; uniform float uNight; uniform float uRain; uniform float uSnow; uniform vec4 uHit[${TOUCHES}]; uniform vec2 uFlow;
  varying vec2 vAt; varying vec2 vPx; varying float vUp; varying float vFree; varying float vKind; varying float vGlow;
  // El viento cruza la lámina en rachas: primero se mueve lo de la izquierda y luego lo demás.
  float gust(vec2 p) { return .30 + .42 * smoothstep(-.4, 1.2, sin(uTime * .46 - p.x * .0027 - p.y * .0012) + .55 * sin(uTime * .21 - p.x * .0011 + 2.1)); }
  mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  void main() {
    vAt = uv; vUp = 2.; vFree = way.w; vKind = seat.z; vGlow = 0.; vec2 p = position.xy, root = seat.xy; float ph = seat.w, amp = way.x, k = min(uWind, 2.2);
    if (seat.z < 1.5) {
      float g = gust(root), a = amp * k * (g * (.75 + .5 * sin(uTime * (1.5 + .5 * fract(ph * 1.7)) + ph)) + .22 * sin(uTime * (2.6 + fract(ph * 3.1)) + ph * 2.) - .28);
      // Un toque: la sacudida sale del dedo, llega antes a lo que está cerca y se apaga sola.
      for (int i = 0; i < ${TOUCHES}; i++) { vec4 h = uHit[i]; if (h.z > 5.) continue; float far = distance(root, h.xy), own = step(.5, h.w) * step(abs(h.w - way.y), .5), near = max(own, .7 * smoothstep(150., 25., far)), t = h.z - far * .0009; if (t > 0. && near > .01) a += amp * near * mix(3.4, 2.4, smoothstep(.03, .09, amp)) * exp(-1.75 * t) * sin(t * (8.6 + 1.6 * fract(ph * 2.3))) * sin(min(1., t * 5.) * 1.571); }
      if (seat.z < .5) p = root + turn(a) * (p - root);
      else { float h = way.z; p.x += sin(a) * h * min(1., h / 90.); p.y += .5 * a * a * h; }
    } else if (seat.z < 2.5) { p = root + turn(.02 * sin(uTime * .7 + ph)) * (p - root) + vec2(1.8 * sin(uTime * .55 + ph), 1.2 * sin(uTime * .95 + ph * 2.)); }
    else if (seat.z < 3.5) { float wide = uSize.x + 420.; p.x += mod(root.x + uTime * way.x * 3.2, wide) - 210. - root.x; }
    else if (seat.z < 4.5) {
      // Una mariposa: va de flor en flor a tirones, se para un momento y pliega las alas.
      float t = uTime * .8 + ph * 7., rest = smoothstep(.55, .95, sin(t * .37 + ph)), s = t - rest * .5; vec2 c = root + vec2(sin(s * .43) * 70. + sin(s * 1.1 + ph) * 22., sin(s * .61 + ph) * 40. - 18. + sin(s * 2.7) * 7. * (1. - rest));
      vec2 q = position.xy; float beat = mix(sin(uTime * 17. + ph * 5.), sin(uTime * 2.2 + ph), rest), open = .30 + .70 * abs(beat); q.x *= open; float lean = .35 * sin(s * .43 + 1.57) + .12 * sin(s * 1.3); q = turn(lean) * q; float out_ = (1. - smoothstep(.15, .45, uNight)) * (1. - smoothstep(.05, .25, uRain)) * (1. - smoothstep(.4, .7, uSnow)) * step(.001, uWind); p = c + q * out_;
    } else if (seat.z < 5.5) {
      // Una hoja que baja con la corriente, gira despacio y se pierde de vista.
      float s = fract(uTime * .018 + ph * .159), side = sin(s * 9. + ph) * 14.; vec2 c = root + uFlow * way.z * s + vec2(-uFlow.y, uFlow.x) * side; p = c + turn(uTime * .16 + ph + sin(s * 14.) * .5) * (position.xy * vec2(1., .62)); vGlow = smoothstep(0., .08, s) * smoothstep(1., .92, s);
    } else { vec2 c = root + vec2(sin(uTime * .31 + ph * 3.) * 46. + sin(uTime * .83 + ph) * 12., cos(uTime * .27 + ph * 5.) * 34. - 20.); p = c + position.xy; float blink = sin(uTime * (.9 + .5 * fract(ph * 1.3)) + ph * 4.); vGlow = smoothstep(.35, .75, uNight) * smoothstep(-.35, .7, blink) * (1. - smoothstep(.1, .4, uRain)) * (1. - smoothstep(.4, .7, uSnow)); if (vGlow < .01) p = vec2(-999.); }
    vPx = vec2(p.x, uSize.y - p.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x / uSize.x, -p.y / uSize.y, 0., 1.);
  }`;

export class Grove {
  /** `plate`: la lámina de debajo, de la que toma la luz, la estación y la nieve. `id`: 'home' o 'plaza'. */
  constructor(plate, data, id, fragment) {
    const about = this.about = data[id], [aw, ah] = data.atlas, at = [], uv = [], seat = [], way = [], index = [], rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const quad = (box, corners, rows, sit, move) => {      // `corners`: izquierda, arriba, derecha, abajo
      const n = at.length / 3, [x, y, w, h] = box, [l, t, r, b] = corners; for (let i = 0; i <= rows; i++) for (const s of [0, 1]) { const v = i / rows; at.push(l + (r - l) * s, t + (b - t) * v, 0); uv.push((x + w * s) / aw, 1 - (y + h * v) / ah); seat.push(...sit); way.push(move[0], move[1], move[2] === null ? Math.max(0, sit[1] - (t + (b - t) * v)) : move[2], move[3]); }
      for (let i = 0; i < rows; i++) { const a = n + i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    };
    for (const [ax, ay, w, h, x, y, k, flip, px, py, kind, group, amp, free] of about.pieces) quad(flip ? [ax + w, ay, -w, h] : [ax, ay, w, h], [x, y, x + w * k, y + h * k], kind === 1 ? 6 : 1, [px, py, kind, rand() * 6.283], [amp, group, kind === 1 ? null : 0, free]);
    const { small } = data, wings = [small.ala_rosa, small.ala_limon, small.ala_crema], leaves = [small.hoja_verde, small.hoja_oro];
    for (const [x, y, kind, long] of about.air.leaves) { const p = rand() * 6.283, s = 17; quad(leaves[kind], [-s, -s / 2, s, s / 2], 1, [x, y, 5, p], [1, 0, long, 1]); }
    for (const [x, y, tone] of about.air.butterflies) { const p = rand() * 6.283, s = 19; for (const side of [1, -1]) quad(side > 0 ? wings[tone] : [wings[tone][0] + wings[tone][2], wings[tone][1], -wings[tone][2], wings[tone][3]], side > 0 ? [0, -s * .55, s, s * .45] : [-s, -s * .55, 0, s * .45], 1, [x, y, 4, p], [1, 0, 0, 1]); }
    for (const [x, y] of about.air.fireflies) quad([0, 0, aw, ah], [-15, -15, 15, 15], 1, [x, y, 6, rand() * 6.283], [1, 0, 0, 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('seat', new THREE.Float32BufferAttribute(seat, 4)); g.setAttribute('way', new THREE.Float32BufferAttribute(way, 4)); g.setIndex(index);
    const own = plate.material.uniforms; this.hits = Array.from({ length: TOUCHES }, () => new THREE.Vector4(0, 0, 99, 0)); this.next = 0;
    this.material = new THREE.ShaderMaterial({ defines: { SPRIG: 1, SCENE: 1 }, uniforms: { ...own, uMap: { value: atlas }, uInside: { value: 0 }, uHit: { value: this.hits }, uFlow: { value: new THREE.Vector2(about.flow[0], about.flow[1]) } }, vertexShader: VERTEX, fragmentShader: fragment, side: THREE.DoubleSide, toneMapped: false, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = plate.mesh.renderOrder + .5; plate.mesh.add(this.mesh);
  }
  /** Se toca el punto (x, y) de la lámina. Mueve lo que haya y dice qué es: 'tree', 'plant' o nada. */
  touch(x, y) {
    let group = null, plant = false; const { pieces, trunks } = this.about;
    for (const [, , w, h, px, py, k, , , , kind, g] of pieces) { if (kind > 1) continue; const u = (x - px) / (w * k) * 2 - 1, v = (y - py) / (h * k) * 2 - 1; if (u * u + v * v > (g ? 1.1 : 2.4)) continue; if (g) group = g; else plant = true; }
    if (group === null) for (const [l, t, r, b, g] of trunks) if (x > l && x < r && y > t && y < b) group = g;
    if (group === null && !plant) return null; this.hits[this.next = (this.next + 1) % TOUCHES].set(x, y, 0, group ?? 0); return group === null ? 'plant' : /^(mata|seto|hortensia|tronco)/.test(this.about.groups[group]) ? 'plant' : 'tree';
  }
  tick(dt) { for (const h of this.hits) if (h.z < 9) h.z += dt; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); }
}
