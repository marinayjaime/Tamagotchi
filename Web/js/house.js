// La casa, levantada sobre el plano que manda el motor: suelos, papeles, muros, tejado y muebles.
// En juego todo lo quieto va en unas pocas mallas; decorando, cada mueble es una pieza suelta que se puede coger.
import * as THREE from '../vendor/three.module.min.js';
import { looseMaterial, waterMaterial } from './world.js';
import { outline, paint, smoothInk } from './paint.js';

const SPAN = 24, U = .3, COLS = 19, ROWS = 17, TALL = 2.5, LOW = .92, LEAN = 0, HEDGE = .5, STEP = .1, OX = -7, OZ = -10.4, GW = 140, GH = 128;
const A = 'a'.charCodeAt(0);
const letter = (text, c, r) => text.charCodeAt(r * COLS + c) - A;
/** Alto de los muros laterales a cada profundidad; la misma curva que usa el motor. */
export const sideHeight = () => TALL;
const spin = (x, z, turn) => [[x, z], [z, -x], [-x, -z], [-z, x]][((turn % 4) + 4) % 4];

/** Va juntando piezas en una sola malla. */
class Bag {
  constructor() { this.size = 0; this.count = 0; this.room(4096); this.index = new Uint32Array(12288); }
  room(n) {
    const grow = (old, T, k) => { const a = new T(n * k); if (old) a.set(old.subarray(0, this.size * k)); return a; };
    this.p = grow(this.p, Float32Array, 3); this.n = grow(this.n, Int8Array, 3); this.c = grow(this.c, Uint8Array, 4); this.d = grow(this.d, Uint8Array, 4); this.max = n;
  }
  vertex(px, py, pz, nx, ny, nz, c, ci, d, di, axis) {
    if (this.size >= this.max) this.room(this.max * 2);
    const i = this.size++;
    this.p[i * 3] = px / SPAN; this.p[i * 3 + 1] = py / SPAN; this.p[i * 3 + 2] = pz / SPAN;
    this.n[i * 3] = nx * 127; this.n[i * 3 + 1] = ny * 127; this.n[i * 3 + 2] = nz * 127;
    for (let k = 0; k < 4; k++) { this.c[i * 4 + k] = c[ci + k]; this.d[i * 4 + k] = d[di + k]; }
    if (axis) this.d[i * 4] = axis(this.d[i * 4]);
    return i;
  }
  face(a, b, c) {
    if (this.count + 3 > this.index.length) { const q = new Uint32Array(this.index.length * 2); q.set(this.index); this.index = q; }
    this.index[this.count++] = a; this.index[this.count++] = b; this.index[this.count++] = c;
  }
  /** `move(x, y, z)` coloca cada punto; `cut` = [a, b, c] deja lo que cumple a·x + b·y ≤ c en medidas de la pieza. */
  add(piece, turn, move, cut) {
    const { p, n, c, d, index } = piece, odd = turn & 1, axis = odd && piece.grain ? v => { const code = Math.round(v / 255 * 32), kind = Math.floor(code / 3), way = code - kind * 3; return way === 1 ? v : Math.round((kind * 3 + 2 - way) / 32 * 255); } : null;
    const put = (x, y, z, nx, ny, nz, C, ci, D, di) => { const [mx, mz] = spin(nx, nz, turn), at = move(x, y, z); return this.vertex(at[0], at[1], at[2], mx, ny, mz, C, ci, D, di, axis); };
    const map = new Int32Array(p.length / 3).fill(-1), take = i => map[i] >= 0 ? map[i] : (map[i] = put(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2], c, i * 4, d, i * 4));
    if (!cut) { for (let i = 0; i < index.length; i += 3) this.face(take(index[i]), take(index[i + 1]), take(index[i + 2])); return; }
    const over = i => cut[0] * p[i * 3] + cut[1] * p[i * 3 + 1] - cut[2], between = (i, j) => {
      const a = over(i), b = over(j), t = a / (a - b), mix = (L, k, s) => L[i * s + k] + (L[j * s + k] - L[i * s + k]) * t;
      return put(mix(p, 0, 3), mix(p, 1, 3), mix(p, 2, 3), mix(n, 0, 3), mix(n, 1, 3), mix(n, 2, 3), [0, 1, 2, 3].map(k => mix(c, k, 4)), 0, [d[i * 4], mix(d, 1, 4), mix(d, 2, 4), mix(d, 3, 4)], 0);
    };
    for (let i = 0; i < index.length; i += 3) {
      const t = [index[i], index[i + 1], index[i + 2]], o = t.map(over), poly = [];
      if (o.every(v => v <= 1e-5)) { this.face(take(t[0]), take(t[1]), take(t[2])); continue; }
      if (o.every(v => v >= -1e-5)) continue;
      for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if (o[k] <= 0) poly.push(take(t[k])); if ((o[k] < 0 && o[j] > 0) || (o[k] > 0 && o[j] < 0)) poly.push(between(t[k], t[j])); }
      for (let k = 2; k < poly.length; k++) this.face(poly[0], poly[k - 1], poly[k]);
    }
  }
  /** Cuatro esquinas en metros, de un color. */
  quad(corners, normal, color, code = 0) { const d = [code, 0, 0, 0], v = corners.map(q => this.vertex(...q, ...normal, color, 0, d, 0)); this.face(v[0], v[1], v[2]); this.face(v[0], v[2], v[3]); }
  /** Listón redondo que sigue una línea. */
  tube(line, r, color, code, sides = 10, caps = true) {
    const rings = [], V = THREE.Vector3, pts = line.map(q => new V(...q)), d = [code, 0, 0, 0];
    pts.forEach((q, i) => {
      const way = new V().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)]).normalize(), u = new V().crossVectors(Math.abs(way.y) > .9 ? new V(1, 0, 0) : new V(0, 1, 0), way).normalize(), v = new V().crossVectors(way, u);
      rings.push(Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.2832, m = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); return this.vertex(q.x + m.x * r, q.y + m.y * r, q.z + m.z * r, m.x, m.y, m.z, color, 0, d, 0); }));
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides, a = rings[i - 1], b = rings[i]; this.face(a[k], a[j], b[j]); this.face(a[k], b[j], b[k]); }
    if (caps) for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]]) for (let k = 2; k < sides; k++) flip ? this.face(ring[0], ring[k], ring[k - 1]) : this.face(ring[0], ring[k - 1], ring[k]);
  }
  mesh(material, ink) {
    if (!this.count) return null;
    const g = new THREE.BufferGeometry(), take = (a, k) => a.slice(0, this.size * k);
    g.setAttribute('position', new THREE.BufferAttribute(take(this.p, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(this.n, 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(take(this.c, 4), 4, true)); g.setAttribute('_detail', new THREE.BufferAttribute(take(this.d, 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.size < 65535 ? Uint16Array.from(this.index.subarray(0, this.count)) : this.index.slice(0, this.count), 1));
    const mesh = new THREE.Mesh(g, material); mesh.scale.setScalar(SPAN); mesh.receiveShadow = true;
    if (ink) { const line = new THREE.Mesh(smoothInk(g, SPAN), ink); line.name = 'ink'; mesh.add(line); }
    return mesh;
  }
}

/** Una pieza del paquete, en metros y lista para copiar. */
function readPiece(node) {
  const g = node.geometry, k = node.scale.x, at = g.attributes, n = at.position.count, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Uint8Array(n * 4), d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { p[i * 3] = at.position.getX(i) * k; p[i * 3 + 1] = at.position.getY(i) * k; p[i * 3 + 2] = at.position.getZ(i) * k; nn[i * 3] = at.normal.getX(i); nn[i * 3 + 1] = at.normal.getY(i); nn[i * 3 + 2] = at.normal.getZ(i); for (let j = 0; j < 4; j++) { c[i * 4 + j] = Math.round(at.color.getComponent(i, j) * 255); d[i * 4 + j] = Math.round(at._detail.getComponent(i, j) * 255); } }
  g.computeBoundingBox(); const box = g.boundingBox.clone(); box.min.multiplyScalar(k); box.max.multiplyScalar(k);
  let grain = false; for (let i = 0; i < n && !grain; i++) grain = Math.floor(Math.round(d[i * 4] / 255 * 32) / 3) === 1;
  return { p, n: nn, c, d, index: g.index.array, grain, box };
}

export class House {
  constructor(uniforms) {
    this.uniforms = { ...uniforms, uNook: { value: null } };
    this.root = new THREE.Group(); this.root.name = 'house';
    this.solid = looseMaterial(this.uniforms, true); this.loose = looseMaterial(uniforms); this.water = waterMaterial(uniforms); this.ink = outline(.011);
    this.nook = new Uint8Array(GW * GH); const map = new THREE.DataTexture(this.nook, GW, GH, THREE.RedFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; this.uniforms.uNook.value = map;
    Object.assign(this, { theme: null, nodes: {}, pieces: {}, info: {}, floors: [], papers: [], plan: null, anchors: {}, movers: {}, lamps: [], items: new Map(), editing: false, floor: [], width: 3.9, back: -5.4 });
  }
  /** `rules`: las medidas de `home.json`, las mismas que lee el motor. */
  setRules(rules) { this.info = Object.fromEntries(rules.items.map(item => [item.id, item])); this.floors = rules.floors.map(f => f.id); this.papers = rules.papers.map(f => f.id); }

  setKit(gltf, theme) {
    const top = gltf.scene.getObjectByName('home');
    this.nodes = Object.fromEntries(top.children.map(node => [node.name, node])); this.pieces = {}; this.parts = {}; this.theme = theme; this.shots = {};
    for (const name of Object.keys(this.nodes)) if (name.includes('__')) (this.parts[name.split('__')[0]] ??= []).push(name);
    this.plan = null;
  }
  piece(name) { return this.pieces[name] ??= this.nodes[name] ? readPiece(this.nodes[name]) : null; }
  variants(name) { let n = 0; while (this.nodes[`${name}_${n}`]) n++; return n; }

  // ---------- Dónde va cada mueble ----------
  rect(item) { const i = this.info[item.kind], odd = item.turn % 2; return { x: item.x, z: item.z, w: odd ? i.d : i.w, d: odd ? i.w : i.d }; }
  /** Posición, giro y si cuelga de un muro inclinado. */
  spot(item, plan = this.plan) {
    const info = this.info[item.kind];
    if (info.slot === 'top') {
      const host = plan.items.find(o => o.id === item.host); if (!host) return null;
      const base = this.spot(host, plan), t = this.info[host.kind].tops[item.spot], [x, z] = spin(t[0], t[2], host.turn); return { x: base.x + x, y: base.y + t[1], z: base.z + z, turn: (host.turn + item.turn) % 4, lean: 0 };
    }
    const q = this.rect(item), at = { x: (q.x + q.w / 2) * U, y: (item.lift || 0) * .1, z: (q.z + q.d / 2) * U, turn: item.turn, lean: 0 };
    if (info.slot === 'wall' || info.slot === 'window') { const [bx, bz] = spin(0, -.15, item.turn); at.x += bx; at.z += bz; at.lean = item.turn === 1 ? -1 : item.turn === 3 ? 1 : 0; }
    return at;
  }
  matrix(at) {
    const m = new THREE.Matrix4(), c = [1, 0, -1, 0][at.turn], s = [0, 1, 0, -1][at.turn], l = at.lean * LEAN;
    return m.set(c, l, s, at.x + l * at.y, 0, 1, 0, at.y, -s, 0, c, at.z, 0, 0, 0, 1);
  }
  mover(at) { const c = [1, 0, -1, 0][at.turn], s = [0, 1, 0, -1][at.turn], l = at.lean * LEAN; return (x, y, z) => [at.x + c * x + s * z + l * (y + at.y), at.y + y, at.z - s * x + c * z]; }

  // ---------- Levantar la casa ----------
  /** Rehace lo que haga falta. `edit`: muebles sueltos. */
  build(plan, anchors, edit = false) {
    const shell = JSON.stringify([plan.cols, plan.rows, plan.floor, plan.paper, plan.across, plan.along]);
    this.plan = plan; if (anchors) this.anchors = anchors;
    if (!this.shell || this.shellKey !== shell || this.shellTheme !== this.theme) { this.clear(this.shell); this.shell = new THREE.Group(); this.root.add(this.shell); this.raise(this.shell); this.shellKey = shell; this.shellTheme = this.theme; }
    this.furnish(edit); this.shade(); this.light();
  }
  clear(group) { if (!group) return; this.root.remove(group); group.traverse(node => { if (node.isMesh && node.userData.own) node.geometry.dispose(); }); }

  raise(group) {
    const { plan } = this, W = plan.cols * U, back = 1.2 - plan.rows * .6, first = (COLS - plan.cols) / 2, last = first + plan.cols - 1, floor = new Bag(), wall = new Bag(), trim = new Bag();
    this.width = W; this.back = back;
    const trimCode = Math.round(3 / 32 * 255), tone = name => { const p = this.piece(name); return [p.c[0], p.c[1], p.c[2], 255]; }, wood = tone('trim_rail'), plain = tone('trim_core'), hash = (c, r) => (c * 7 + r * 13 + (c * r) % 5) & 1023;
    const across = (c, r) => c < first || c >= last || r < 0 || r >= plan.rows ? '.' : plan.across[r * (COLS - 1) + c], along = (c, r) => c < first || c > last || r < 0 || r + 1 >= plan.rows ? '.' : plan.along[r * COLS + c];
    const paper = (c, r, k) => { const id = 'paper_' + this.papers[letter(plan.paper, c, r)]; return this.piece(`${id}_${k % this.variants(id)}`); };
    for (let r = 0; r < plan.rows; r++) for (let c = first; c <= last; c++) { const id = 'floor_' + this.floors[letter(plan.floor, c, r)], x = (2 * c - 18) * U, z = (3 - 2 * r) * U; floor.add(this.piece(`${id}_${hash(c, r) % this.variants(id)}`), 0, (a, b, d) => [a + x, b, d + z]); }
    // Fondo: el papel sigue hasta donde se abren los muros laterales.
    for (let c = first - 2; c <= last + 2; c++) {
      const x = (2 * c - 19) * U, near = Math.max(first, Math.min(last, c)), cut = c < first ? [-1, -LEAN, W + x] : c > last ? [1, -LEAN, W - x] : null;
      wall.add(paper(near, plan.rows - 1, c + 40), 0, (a, b, d) => [a + x, b, d + back], cut);
    }
    const wide = W + LEAN * TALL + .2; wall.quad([[wide, 0, back - .2], [-wide, 0, back - .2], [-wide, TALL, back - .2], [wide, TALL, back - .2]], [0, 0, -1], plain);
    // Cada muro lateral va aparte: se esconde el que quede entre la cámara y la casa.
    const flank = { [-1]: [new Bag(), new Bag()], 1: [new Bag(), new Bag()] };
    for (const side of [-1, 1]) {
      const [wall, trim] = flank[side], turn = side > 0 ? 3 : 1, lean = (x, y, z) => [x + side * LEAN * y, y, z];
      for (let r = 0; r < plan.rows; r++) {
        const z0 = (2 - 2 * r) * U, z1 = z0 + .6, h0 = sideHeight(z0), h1 = sideHeight(z1), [ha, hb] = side > 0 ? [h0, h1] : [h1, h0];
        // De un lado a otro del paño el alto cambia en línea recta.
        wall.add(paper(side > 0 ? last : first, r, r), turn, (a, b, d) => { const [x, z] = spin(a, d, turn); return lean(side * W + x, b, (side > 0 ? z0 : z1) + z); }, [-(hb - ha) / .6, 1, ha]);
        const o = side * (W + .2), f = [[o, 0, z0], [o, 0, z1], [o, h1, z1], [o, h0, z0]].map(q => lean(...q)); wall.quad(side > 0 ? f.slice().reverse() : f, [side, 0, 0], plain);
      }
      const line = Array.from({ length: 41 }, (_, i) => back + (1.2 - back) * i / 40); trim.tube(line.map(z => lean(side * (W + .1), sideHeight(z) + .02, z)), .12, wood, trimCode);
      this.post(trim, side * (W + .1), 1.2, TALL - .06, 1.1, side); this.skin(wall, side, W, plain);
    }
    // Remate de madera sobre el muro del fondo y zócalo bajo alrededor: la casa está cortada, como una maqueta.
    trim.tube([[-W - .1, TALL + .02, back - .1], [W + .1, TALL + .02, back - .1]], .12, wood, trimCode); this.chimney = null;
    for (const side of [-1, 1]) trim.tube([[side * (W + .1), .02, back - .1], [side * (W + .1), .02, 1.2]], .1, wood, trimCode);
    // Delante: umbral y felpudo
    for (const side of [-1, 1]) {
      const from = .85, to = W + .1, m = Math.max(1, Math.round((to - from) / .6)); for (let i = 0; i < m; i++) { const x = side * (from + (i + .5) * (to - from) / m); trim.add(this.piece('trim_sill'), 0, (a, b, d) => [a * (to - from) / m / .6 + x, b, d + 1.25]); }
    }
    trim.add(this.piece('trim_mat'), 0, (a, b, d) => [a, b, d + 1.62]);
    this.inner(wall, trim, { across, along, paper, first, last, back, wood, trimCode, plain });
    const deck = floor.mesh(this.solid), walls = wall.mesh(this.solid), trims = trim.mesh(this.solid, this.ink);
    for (const [name, mesh] of [['deck', deck], ['walls', walls], ['trims', trims]]) { mesh.name = name; mesh.userData.own = true; mesh.castShadow = name !== 'deck'; group.add(mesh); }
    this.flanks = {}; for (const side of [-1, 1]) { const one = this.flanks[side] = new THREE.Group(); for (const [bag, ink] of [[flank[side][0], null], [flank[side][1], this.ink]]) { const mesh = bag.mesh(this.solid, ink); if (mesh) { mesh.userData.own = true; one.add(mesh); } } group.add(one); }
    this.deck = deck;
  }
  post(bag, x, z, tall, thick = 1, side = 0) {
    const l = (a, b) => a + side * LEAN * b, post = this.piece('trim_post');
    bag.add(post, 0, (a, b, d) => [l(a * thick + x, b * tall), b * tall, d * thick + z]);
  }
  /** Canto de delante de cada muro lateral, que si no se vería hueco. */
  skin(bag, side, W, color) { const h = sideHeight(1.2), l = (x, y) => [x + side * LEAN * y, y, 1.2], q = [l(side * W, 0), l(side * (W + .2), 0), l(side * (W + .2), h), l(side * W, h)]; bag.quad(side > 0 ? q : q.reverse(), [0, 0, 1], color); }

  /** Medianeras. Las que van hacia el fondo son altas atrás y bajan enseguida; las que cruzan son siempre bajas, para que se vea lo de detrás. */
  inner(wall, trim, { across, along, paper, first, last, back, wood, trimCode, plain }) {
    const { plan } = this, prof = [[0, TALL - .02], [.7, TALL - .12], [1.3, TALL - .55], [1.75, 1.1], [2.4, HEDGE], [99, HEDGE]], tallAt = d => { let i = 1; while (d > prof[i][0]) i++; const [a, ha] = prof[i - 1], [b, hb] = prof[i]; return ha + (hb - ha) * (d - a) / (b - a); };
    const X = c => (2 * c - 17) * U, Z = r => (2 - 2 * r) * U, joints = new Map(), touch = (x, z, h, way) => { const k = Math.round(x / U) + ',' + Math.round(z / U), j = joints.get(k) || { x, z, h: 0, ways: '' }; j.h = Math.max(j.h, h); j.ways += way; joints.set(k, j); };
    // Hacia el fondo
    for (let c = first; c < last; c++) {
      let top = plan.rows - 1, joined = true;
      for (let r = plan.rows - 1; r >= 0; r--) {
        const kind = across(c, r); if (kind !== 'w') joined = false;
        if (kind === '.') continue;
        const x = X(c), z0 = Z(r), z1 = z0 + .6, h = z => joined ? tallAt(z - back) : HEDGE;
        if (kind === 'd') { trim.quad([[x - .12, .012, z1], [x + .12, .012, z1], [x + .12, .012, z0], [x - .12, .012, z0]], [0, 1, 0], wood, trimCode); touch(x, z0, HEDGE, ''); touch(x, z1, HEDGE, ''); continue; }
        if (kind === 'w') {
          for (const side of [-1, 1]) { const turn = side > 0 ? 1 : 3, start = side > 0 ? z1 : z0, [ha, hb] = side > 0 ? [h(z1), h(z0)] : [h(z0), h(z1)]; wall.add(paper(side > 0 ? c + 1 : c, r, r), turn, (a, b, d) => { const [ox, oz] = spin(a, d * .4, turn); return [x + side * .076 + ox, b, start + oz]; }, [-(hb - ha) / .6, 1, ha]); }
          trim.tube([0, 1, 2, 3, 4].map(i => { const z = z0 - .02 + .64 * i / 4; return [x, h(Math.max(back, z)), z]; }), .115, wood, trimCode, 10, true);
        } else this.fence(trim, [x, z0], [x, z1], kind, wood, trimCode);
        touch(x, z0, z0 <= back + .01 ? 0 : h(z0), 'v'); touch(x, z1, h(z1), 'v');
      }
    }
    // De lado a lado
    for (let r = 0; r + 1 < plan.rows; r++) for (let c = first; c <= last; c++) {
      const kind = along(c, r); if (kind === '.') continue;
      const z = Z(r), x0 = (2 * c - 19) * U, x1 = x0 + .6, ends = () => { for (const x of [x0, x1]) if (Math.abs(x) < this.width - .01) touch(x, z, HEDGE, kind === 'd' ? '' : 'h'); };
      if (kind === 'd') { trim.quad([[x0, .012, z + .12], [x1, .012, z + .12], [x1, .012, z - .12], [x0, .012, z - .12]], [0, 1, 0], wood, trimCode); ends(); continue; }
      if (kind === 'w') {
        wall.add(paper(c, r, c), 0, (a, b, d) => [a + x0, b, z + .076 + d * .4], [0, 1, HEDGE - .03]); wall.add(paper(c, r + 1, c), 2, (a, b, d) => [x1 - a, b, z - .076 - d * .4], [0, 1, HEDGE - .03]);
        trim.add(this.piece('trim_cap'), 0, (a, b, d) => [a + x0 + .3, b + HEDGE - .01, d + z]);
      } else this.fence(trim, [x0, z], [x1, z], kind, wood, trimCode);
      ends();
    }
    for (const { x, z, h, ways } of joints.values()) { const straight = ways === 'vv' || ways === 'hh'; if (h < 1.6 && !straight && ways) this.post(trim, x, z, h + .05, 1); }
  }
  /** Barandilla de palos o celosía de listones cruzados. */
  fence(bag, [ax, az], [bx, bz], kind, wood, code) {
    const at = t => [ax + (bx - ax) * t, az + (bz - az) * t], tall = kind === 'g' ? 1.02 : .66, bar = (t0, y0, t1, y1, r) => bag.tube([[at(t0)[0], y0, at(t0)[1]], [at(t1)[0], y1, at(t1)[1]]], r, wood, code, 7);
    bar(-.03, tall, 1.03, tall, .05); bar(-.03, .1, 1.03, .1, .035);
    if (kind === 'r') for (const t of [.17, .5, .83]) bar(t, .02, t, tall, .035);
    else for (const [a, b] of [[0, 1], [1, 0]]) for (const y of [.1, .56]) bar(a, y, b, y + .46, .024);
  }

  /** Desde qué lado se mira: el muro de ese lado, con lo que cuelga de él, se quita de en medio. */
  open(turn) {
    const near = turn > .25 ? 1 : turn < -.25 ? -1 : 0; if (near) paint.uSide.value = near; for (const side of [-1, 1]) { if (this.flanks?.[side]) this.flanks[side].visible = side !== near; const hung = this.rooms?.children.find(node => node.name === 'side' + side); if (hung) hung.visible = side !== near; }
    if (this.editing) for (const item of this.plan.items) { const node = this.items.get(item.id); if (node && ['wall', 'window'].includes(this.info[item.kind].slot) && item.turn % 2) node.visible = (item.turn === 1 ? -1 : 1) !== near; }
  }
  // ---------- Muebles ----------
  furnish(edit) {
    this.clear(this.rooms); const group = this.rooms = new THREE.Group(); this.root.add(group); if (edit && this.flat) { group.scale.y = .1; group.position.y = .03; }
    this.items = new Map(); this.movers = {}; this.editing = edit; const bags = {}, toys = [], names = {};
    for (const item of this.plan.items) {
      const info = this.info[item.kind], at = this.spot(item); if (!at || edit && this.flat && ['wall', 'window', 'top'].includes(info.slot)) continue;
      if (info.slot === 'toy') { toys.push([item, at]); if (edit) this.loosen(item, at, group); continue; }
      if (edit) this.loosen(item, at, group);
      else { const key = info.slot === 'rug' ? 'rugs' : ['wall', 'window'].includes(info.slot) && at.turn % 2 ? 'side' + (at.turn === 1 ? -1 : 1) : (at.x < 0 ? 'l' : 'r') + (at.z < -2.2 ? 'b' : 'f'); (bags[key] ??= new Bag()).add(this.piece(item.kind), at.turn, this.mover(at)); }
      const m = this.matrix(at);
      for (const name of this.parts[item.kind] || []) {
        const node = this.nodes[name], part = name.split('__')[1];
        if (edit && !part.startsWith('water')) { const p = node.userData.at, mesh = this.part(name); mesh.position.set(...p); this.items.get(item.id).add(mesh); continue; }
        if (part.startsWith('water')) { const mesh = new THREE.Mesh(node.geometry, this.water); mesh.receiveShadow = true; mesh.renderOrder = 1; if (edit) this.items.get(item.id).add(mesh); else { mesh.applyMatrix4(m); group.add(mesh); } continue; }
        const p = new THREE.Vector3(...node.userData.at).applyMatrix4(m), mesh = this.part(name); mesh.position.copy(p); mesh.rotation.y = at.turn * Math.PI / 2; group.add(mesh);
        const id = names[part] = (names[part] || 0) + 1; this.movers[id > 1 ? `${part}_${id}` : part] = mesh;
      }
    }
    for (const [name, bag] of Object.entries(bags)) { const mesh = bag.mesh(this.solid, name === 'rugs' ? null : this.ink); if (!mesh) continue; mesh.name = name; mesh.userData.own = true; mesh.castShadow = name !== 'rugs'; group.add(mesh); }
    // Juguetes: van sueltos por el suelo y se pueden coger.
    if (!edit) {
      for (const [item, at] of toys) { const part = item.kind.slice(4), id = names[part] = (names[part] || 0) + 1; this.toy(item.kind, id > 1 ? `${part}_${id}` : part, at.x, at.z, group); }
      if (!this.movers.ball) { const p = this.anchors.play_look || [0, 0, 0]; this.toy('toy_ball', 'ball', p[0], p[2], group).userData.ghost = true; }
      const dish = new THREE.Mesh(this.nodes.trim_meal.geometry, this.loose), plate = this.anchors.food_plate; dish.scale.setScalar(SPAN); dish.add(new THREE.Mesh(dish.geometry, this.ink)); if (plate) { dish.position.set(...plate); group.add(dish); this.movers.meal = dish; }
    }
    this.floor = [this.deck, ...group.children.filter(node => node.name === 'rugs')];
  }
  part(name) { const node = this.nodes[name], mesh = new THREE.Mesh(node.geometry, this.loose); mesh.scale.setScalar(SPAN); mesh.castShadow = mesh.receiveShadow = true; mesh.add(new THREE.Mesh(node.geometry, this.ink)); return mesh; }
  /** Un juguete con el centro en su sitio, para que gire bien. */
  toy(kind, name, x, z, group) {
    const node = this.nodes[kind], box = this.piece(kind).box, mid = box.getCenter(new THREE.Vector3());
    if (!node.userData.centred) { node.geometry = node.geometry.clone(); const p = node.geometry.attributes.position, q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { q[i * 3] = p.getX(i) - mid.x / SPAN; q[i * 3 + 1] = p.getY(i) - mid.y / SPAN; q[i * 3 + 2] = p.getZ(i) - mid.z / SPAN; } node.userData.centred = node.geometry; node.geometry.setAttribute('position', new THREE.BufferAttribute(q, 3)); node.userData.offset = mid.toArray(); }
    const mesh = this.part(kind); mesh.position.set(x, mid.y - box.min.y, z); mesh.userData.item = kind; group.add(mesh); this.movers[name] = mesh; return mesh;
  }
  /** Mueble suelto, para decorar. */
  loosen(item, at, group) {
    const holder = new THREE.Group(), node = this.nodes[item.kind], mesh = new THREE.Mesh(node.geometry, this.loose), off = node.userData.offset; mesh.scale.setScalar(SPAN); if (off) mesh.position.set(...off); mesh.castShadow = this.info[item.kind].slot !== 'rug'; mesh.receiveShadow = true; const line = new THREE.Mesh(node.geometry, this.ink); mesh.add(line);
    holder.add(mesh); holder.matrixAutoUpdate = false; holder.matrix.copy(this.matrix(at)); holder.userData.item = item.id; group.add(holder); this.items.set(item.id, holder); return holder;
  }

  /** Una muestra para el catálogo: el mueble entero, cuatro baldosas o cuatro tiras de papel. */
  sample(name) {
    const group = new THREE.Group(), add = (node, x = 0, z = 0) => { const mesh = new THREE.Mesh(node.geometry, this.loose); mesh.scale.setScalar(SPAN); mesh.position.set(x, 0, z); const o = node.userData.offset; if (o) mesh.position.add(new THREE.Vector3(...o)); group.add(mesh); return mesh; };
    if (/^(floor|paper)_/.test(name)) { const n = this.variants(name); if (!n) return null; for (let i = 0; i < 4; i++) name[0] === 'f' ? add(this.nodes[`${name}_${i % n}`], (i % 2) * .6, Math.floor(i / 2) * .6) : add(this.nodes[`${name}_${i % n}`], i * .6); return group; }
    if (!this.nodes[name]) return null;
    add(this.nodes[name]).add(new THREE.Mesh(this.nodes[name].geometry, this.ink));
    for (const part of this.parts[name] || []) { const node = this.nodes[part], mesh = part.includes('__water') ? new THREE.Mesh(node.geometry, this.water) : this.part(part); if (!part.includes('__water')) mesh.position.set(...node.userData.at); group.add(mesh); }
    return group;
  }

  // ---------- Luz ----------
  /** Rincones en penumbra: lo que hay pegado a paredes y muebles se oscurece un poco. */
  shade() {
    const solid = new Float32Array(GW * GH), { plan } = this, fill = (x, z, w, d) => { for (let r = Math.max(0, Math.round((z - OZ) / STEP)); r < Math.min(GH, Math.round((z + d - OZ) / STEP)); r++) for (let c = Math.max(0, Math.round((x - OX) / STEP)); c < Math.min(GW, Math.round((x + w - OX) / STEP)); c++) solid[r * GW + c] = 1; };
    const W = this.width; fill(-W - .6, this.back - .5, 2 * W + 1.2, .5); fill(-W - .6, this.back, .6, 1.2 - this.back); fill(W, this.back, .6, 1.2 - this.back);
    for (let r = 0; r < plan.rows; r++) for (let c = 0; c < COLS; c++) { if (c < COLS - 1 && plan.across[r * (COLS - 1) + c] === 'w') fill((2 * c - 17) * U - .1, (2 - 2 * r) * U, .2, .6); if (r + 1 < plan.rows && plan.along[r * COLS + c] === 'w') fill((2 * c - 19) * U, (2 - 2 * r) * U - .1, .6, .2); }
    for (const item of plan.items) if (this.info[item.kind].slot === 'floor' && item.id !== this.lifted) { const q = this.rect(item); fill(q.x * U + .06, q.z * U + .06, q.w * U - .12, q.d * U - .12); }
    const pass = (a, dx, dz) => { const b = new Float32Array(a.length), R = 4; for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) { let sum = 0, w = 0; for (let k = -R; k <= R; k++) { const x = c + dx * k, z = r + dz * k; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; const g = 5 - Math.abs(k); sum += a[z * GW + x] * g; w += g; } b[r * GW + c] = sum / w; } return b; };
    const soft = pass(pass(solid, 1, 0), 0, 1); for (let i = 0; i < soft.length; i++) this.nook[i] = Math.min(255, soft[i] * 255);
    this.uniforms.uNook.value.needsUpdate = true;
  }
  /** Las luces encendidas de la casa: [x, y, z, fuerza]. */
  light() {
    this.lamps = [];
    for (const item of this.plan.items) { const l = this.info[item.kind].lamp, at = l && this.spot(item); if (at) { const p = this.mover(at)(l[0], l[1], l[2]); this.lamps.push([...p, l[3]]); } }
    this.lamps.sort((a, b) => b[3] - a[3]);
  }

  // ---------- Decorar ----------
  /** Coloca un mueble sin rehacer nada más. */
  place(item, float = 0) { const node = this.items.get(item.id), at = this.spot(item); if (!node || !at) return; at.y += float; node.matrix.copy(this.matrix(at)); node.matrixWorldNeedsUpdate = true; for (const o of this.plan.items) if (o.host === item.id) this.place(o, float); }
  /** Mueble bajo el dedo: el más cercano a la cámara cuya caja toque el rayo. */
  /** Dónde está un mueble: el que se decora tiene su nodo; los demás van fundidos en una sola malla y se calcula. */
  placed(item) { const node = this.items.get(item.id); if (node) return node.matrix; const at = this.spot(item); return at && this.matrix(at); }
  hit(ray, only) {
    let best = null; const inverse = new THREE.Matrix4(), own = new THREE.Ray(), at = new THREE.Vector3();
    for (const item of this.plan.items) {
      const id = item.id, info = this.info[item.kind]; if (!info || (only && !only(info, item))) continue;
      const matrix = this.placed(item); if (!matrix) continue;
      own.copy(ray).applyMatrix4(inverse.copy(matrix).invert()); const box = this.piece(item.kind).box; if (!own.intersectBox(box, at)) continue;
      const far = at.applyMatrix4(matrix).distanceTo(ray.origin) + (info.slot === 'rug' ? .6 : 0); if (!best || far < best.far) best = { id, far };
    }
    return best;
  }
}
