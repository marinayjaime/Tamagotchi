// La casa, sobre el plano que manda el motor. La arquitectura es la lámina del hogar; suelos, papeles, medianeras y los 150 muebles
// son las ilustraciones de Paperwood V5: hojas de papel de cara a quien mira, cada una con su sitio en el suelo para que lo de delante tape a lo de detrás.
import * as THREE from '../vendor/three.module.min.js';
import { Sprites, Leaves, art, faceOf, openSprites, paperMaterial, glowMaterial } from './sprites.js';
import { YAW, PITCH } from './paper.js';
import { underfoot } from './paint.js';
import { display, wanted } from './room.js';

const U = .3, COLS = 19, ROWS = 17, TALL = 2.5, LOW = .8, HEDGE = .62, STEP = .1, OX = -7, OZ = -10.4, GW = 140, GH = 128, A = 'a'.charCodeAt(0);
/** Del dibujo de Codex a la escena: sus ejes miden cos 30° en horizontal y los nuestros cos 45°. */
const SCALE = Math.SQRT1_2 / Math.cos(Math.PI / 6);
/** El suelo que ya trae pintado la lámina de cada hogar. */
/** Cuánto sube lo que se cuelga para caer en la pared pintada de cada lámina, que está más atrás que la cuadrícula. */
const HANG = { mistwood: .75, amberwood: .75, starlitgrove: .3, snowlantern: .3, pearlcove: .95, cloudisles: .95, crystaloasis: .95 };
const OWN_FLOOR = 'planks', OWN_PAPER = 'motif', BLANK = new THREE.MeshBasicMaterial({ visible: false });
/** Maderas de Codex: remate, canto, línea y paso de puerta. */
const hex = value => { const c = new THREE.Color(value).convertLinearToSRGB(); return [c.r, c.g, c.b, 1]; }, CAP = hex('#b48a60'), EDGE = hex('#8d6849'), LINE = hex('#71543c'), DOOR = hex('#ae875d'), RAIL = hex('#98704a');
const letter = (text, c, r) => text.charCodeAt(r * COLS + c) - A, V = (x, y, z) => new THREE.Vector3(x, y, z);
const spin = (x, z, turn) => [[x, z], [z, -x], [-x, -z], [-z, x]][((turn % 4) + 4) % 4];

/** El roce de lo que hay encima de una mesa: se pinta sobre el tablero y el propio objeto lo tapa. */
const restMaterial = () => underfoot(new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vAt; void main() { float a = smoothstep(1., .25, length(vAt - .5) * 2.) * .30; if (a < .01) discard; gl_FragColor = vec4(.17, .10, .07, a); }' }));

export class House {
  constructor(uniforms) {
    this.uniforms = { ...uniforms, uNook: { value: null } }; this.root = new THREE.Group(); this.root.name = 'house';
    this.nook = new Uint8Array(GW * GH); const map = new THREE.DataTexture(this.nook, GW, GH, THREE.RedFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; this.uniforms.uNook.value = map;
    this.sprites = new Sprites(); this.floorPaper = paperMaterial(this.sprites.map, uniforms, { cut: false }); this.paper = paperMaterial(this.sprites.map, uniforms); this.shine = glowMaterial(uniforms); this.toyPaper = paperMaterial(this.sprites.map, uniforms);
    Object.assign(this, { theme: null, info: {}, floors: [], papers: [], plan: null, anchors: {}, movers: {}, lamps: [], items: new Map(), editing: false, floor: [], width: 3.9, back: -5.4, corner: 1, lifts: new Map(), held: null, seats: [], boxes: new Map(), room: null, shell: null, view: { yaw: YAW, pitch: PITCH } });
    const deck = this.deck = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), BLANK); deck.name = 'ground'; this.root.add(deck); this.look();
  }
  /** `rules`: las medidas de `home.json`, las mismas que lee el motor. */
  setRules(rules) { this.info = Object.fromEntries(rules.items.map(item => [item.id, item])); this.floors = rules.floors.map(f => f.id); this.papers = rules.papers.map(f => f.id); }
  async setTheme(biome) { await openSprites(); this.theme = biome || 'mistwood'; this.plan = null; }
  /** El hueco que ocupa un mueble, sin girar. */
  piece(kind) { const i = this.info[kind]; return i && { box: new THREE.Box3(V(-i.w * U / 2, i.y0 || 0, -i.d * U / 2), V(i.w * U / 2, Math.max(i.y1, .05), i.d * U / 2)) }; }

  // ---------- Hacia dónde se mira ----------
  /** Ejes de la vista: derecha, arriba y hacia quien mira. */
  look() { const { yaw, pitch } = this.room ? { yaw: 0, pitch: PITCH } : this.view, s = Math.sin(yaw), c = Math.cos(yaw), S = Math.sin(pitch), C = Math.cos(pitch); this.right = V(c, 0, -s); this.up = V(-s * S, C, -c * S); this.near = V(s * C, S, c * C); this.fore = V(s, 0, c); for (const m of [this.paper, this.floorPaper, this.toyPaper]) m.uniforms.uRight.value.copy(this.right); }
  /** El punto del mundo que se ve `a` a la derecha y `b` más arriba que `at`, sobre un plano vertical. */
  onto(at, a, b, plane) { const q = at.clone().addScaledVector(this.right, a).addScaledVector(this.up, b), t = (plane.at.clone().sub(q)).dot(plane.way) / this.near.dot(plane.way); return q.addScaledVector(this.near, t); }
  depth(x, z) { return x * this.fore.x + z * this.fore.z; }

  // ---------- Dónde va cada mueble ----------
  rect(item) { const i = this.info[item.kind], odd = item.turn % 2; return { x: item.x, z: item.z, w: odd ? i.d : i.w, d: odd ? i.w : i.d }; }
  /** Posición, giro y si cuelga de un muro. */
  spot(item, plan = this.plan) {
    const info = this.info[item.kind];
    if (info.slot === 'top') {
      const host = plan.items.find(o => o.id === item.host); if (!host) return null;
      const base = this.spot(host, plan), t = this.info[host.kind].tops[item.spot], [x, z] = spin(t[0], t[2], host.turn); return { x: base.x + x, y: base.y + t[1], z: base.z + z, turn: (host.turn + item.turn) % 4, lean: 0 };
    }
    const q = this.rect(item), up = this.rise(item), [nx, nz] = this.nudge(item, info), at = { x: (q.x + q.w / 2) * U + nx, y: up + (item.lift || 0) * .1, z: (q.z + q.d / 2) * U + nz, turn: item.turn, lean: 0 };
    if (this.shell && (info.slot === 'wall' || info.slot === 'window')) { const on = this.along(item.z, (item.x + (this.cells(item.z, info) ?? info.w) / 2) * U); if (on) return { x: on.x, y: at.y, z: on.z, turn: 0, lean: 0, dir: [on.dx, on.dz] }; }
    if (info.slot === 'wall' || info.slot === 'window') { const [bx, bz] = spin(0, -.15, item.turn); at.x += bx; at.z += bz; at.lean = item.turn === 1 ? -1 : item.turn === 3 ? 1 : 0; }
    return at;
  }
  /** En qué planta está y a qué altura queda su suelo. */
  story(item) { const info = this.info[item.kind], { shell } = this; if (!shell?.stories) return 0; if (info?.slot === 'wall' || info?.slot === 'window') return shell.stories[item.z] ?? 0; return item.level || 0; }
  rise(item) { return this.shell?.rises?.[this.story(item)] ?? 0; }
  /** El recuadro del suelo de una planta. */
  boxOf(level) { const line = level && this.shell?.floors?.[level]; if (!line) return this.box; const xs = line.map(p => p[0]), zs = line.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; }
  /** Lo que se arrima un mueble al muro que tiene detrás. La misma cuenta que `HomePlan.nudge`. */
  nudge(item, info) {
    const { shell } = this; if (info.slot !== 'floor' || !shell?.snug) return [0, 0]; const [bx, bz] = spin(0, -1, item.turn), [rx, rz] = spin(1, 0, item.turn), q = this.rect(item), x = (q.x + q.w / 2) * U, z = (q.z + q.d / 2) * U, half = info.w * U / 2 - .08, deep = info.d * U / 2 - .15;
    const line = shell.floors[item.level || 0], reach = (px, pz) => { let best = Infinity, j = line.length - 1; for (let i = 0; i < line.length; i++) { const a = line[j], ex = line[i][0] - a[0], ez = line[i][1] - a[1], det = ex * bz - ez * bx; j = i; if (Math.abs(det) < 1e-9) continue; const t = (ex * (a[1] - pz) - ez * (a[0] - px)) / det, k = (bx * (a[1] - pz) - bz * (a[0] - px)) / det; if (k >= 0 && k <= 1 && t > -.13 && t < best) best = t; } return best; };
    const far = Math.min(...[-half, 0, half].map(s => reach(x + rx * s + bx * deep, z + rz * s + bz * deep) - .15)); return far > -.13 && far < .45 ? [bx * Math.min(far, .28), bz * Math.min(far, .28)] : [0, 0];
  }
  /** Con qué dibujo se ve: el de la cara que mira hacia aquí, si la pieza tiene cuatro. */
  drawn(item, at = item) { const { kind } = item; if (!this.shell?.snug || this.room) return kind; return faceOf(kind, this.info[kind].slot === 'rug' ? 1 : (at.turn + 1) % 4); }
  /** Casillas de una pieza en un muro pintado: la guirnalda que no cabe entera se recoge. La misma cuenta que `HomeShell.cells`. */
  cells(wall, info) {
    const line = this.shell.walls[wall]; if (!line) return null; const long = line.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0, 0), room = Math.min(info.w, Math.floor(long / U + .02));
    return room >= info.w * (info.w >= 9 ? .45 : .6) ? room : null;
  }
  /** El punto del muro pintado número `wall` a `s` metros de su principio. */
  along(wall, s) {
    const line = this.shell.walls[wall]; if (!line) return null;
    for (let i = 0; i + 1 < line.length; i++) { const [x0, z0, t0] = line[i], [x1, z1, t1] = line[i + 1], long = Math.hypot(x1 - x0, z1 - z0); if (s <= long || i === line.length - 2) { const k = s / long; return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, dx: (x1 - x0) / long, dz: (z1 - z0) / long, top: t0 + (t1 - t0) * k }; } s -= long; } return null;
  }
  matrix(at) { const m = new THREE.Matrix4(), c = [1, 0, -1, 0][at.turn], s = [0, 1, 0, -1][at.turn]; return m.set(c, 0, s, at.x, 0, 1, 0, at.y, -s, 0, c, at.z, 0, 0, 0, 1); }
  mover(at) { if (at.dir) { const [dx, dz] = at.dir; return (x, y, z) => [at.x + dx * x - dz * z, at.y + y, at.z + dz * x + dx * z]; } const c = [1, 0, -1, 0][at.turn], s = [0, 1, 0, -1][at.turn]; return (x, y, z) => [at.x + c * x + s * z, at.y + y, at.z - s * x + c * z]; }
  placed(item) { const at = this.spot(item); return at && this.matrix(at); }
  /** Lo que mide el dibujo en la vista. Las proporciones son las de Codex (`house-plan2d.js`). */
  measure(kind, name = kind) {
    const info = this.info[kind], one = art(name), ratio = one.r[2] / one.r[3], I = Math.cos(Math.PI / 6); let w = (info.w + info.d) * U * I * .9, h = w / ratio; if (one.tall) return [one.tall * ratio, one.tall];
    if (info.slot === 'top' || info.slot === 'toy') { h = Math.max(.22, info.y1); w = h * ratio; } else if (info.slot !== 'rug') { h = Math.min(h * 1.35, Math.max((info.y1 || .4) * .92, h * .72)); w = h * ratio; }
    return [w * SCALE, h * SCALE];
  }
  /** El mismo dibujo vale para las cuatro vueltas: se da la vuelta como una hoja cuando mira al otro lado. */
  flipped(turn) { return this.corner > 0 ? turn === 1 || turn === 2 : turn === 0 || turn === 1; }

  // ---------- Un sitio pintado ----------
  /** Una tienda o la casa de un vecino: los muebles son los de su lámina; aquí solo va lo que se vende. */
  furnish(room, anchors) {
    const items = (room.wares ?? []).map(ware => ({ id: ware.id, kind: ware.kind, turn: 0, ware })), plan = { cols: 19, rows: 17, items }, xs = room.area.map(p => p[0]), zs = room.area.map(p => p[1]); this.room = room; this.plan = plan; this.anchors = anchors; this.editing = false; this.held = null; this.lifts.clear();
    this.width = Math.max(...xs.map(Math.abs)); this.back = Math.min(...zs); this.deck.scale.set(this.width * 2, 1, 1.2 - this.back); this.deck.position.set(0, 0, (1.2 + this.back) / 2); this.deck.updateMatrixWorld(true); this.floor = [this.deck];
    this.ready = this.sprites.need(wanted(this)).then(fresh => { if (this.plan === plan) { this.draw(); if (this.dirtyToys) this.dressToys(); } return fresh; }).catch(error => console.error(error)); this.draw(); this.loosen(false); this.lamps = [];
  }

  // ---------- Levantar la casa ----------
  /** Rehace lo que haga falta. `edit`: se está decorando. */
  build(plan, anchors, edit = false) {
    this.room = null; this.plan = plan; if (anchors) this.anchors = anchors; this.editing = edit; this.width = plan.cols * U; this.back = 1.2 - plan.rows * .6;
    const { shell } = this, xs = shell?.floor.map(p => p[0]) ?? [-this.width, this.width], zs = shell?.floor.map(p => p[1]) ?? [this.back, 1.2], x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); this.box = { x0, x1, z0, z1 };
    this.deck.scale.set(x1 - x0, 1, z1 - z0); this.deck.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); this.deck.updateMatrixWorld(true); this.floor = [this.deck];
    // Qué dibujos hacen falta y a qué tamaño: 260 puntos por metro es lo más cerca que se llega a ver.
    const want = {}; for (const item of plan.items) if (art(item.kind)) { const name = this.drawn(item); want[name] = Math.max(48, Math.round((art(name).tall ?? this.measure(item.kind)[1]) * 290)); if (art(name).front) want[name + 'f'] = want[name]; } want.toy_ball ??= 110;
    // En la casa pintada, el suelo y el papel elegidos los pone la propia lámina.
    if (shell) { const c = (COLS - plan.cols) / 2, f = this.floors[letter(plan.floor, c, 0)], p = this.papers[letter(plan.paper, c, 0)]; this.onDress?.(f === OWN_FLOOR ? null : f, p === OWN_PAPER ? null : p); }
    else for (let r = 0; r < plan.rows; r++) for (let c = 0; c < COLS; c++) { const f = this.floors[letter(plan.floor, c, r)], p = this.papers[letter(plan.paper, c, r)]; if (f) want['floor_' + f] = 256; if (p) want['paper_' + p] = 256; }
    this.ready = this.sprites.need(want).then(fresh => { if (this.plan === plan) { this.draw(); if (!this.editing && this.dirtyToys) this.dressToys(); } return fresh; }).catch(error => console.error(error));
    this.draw(); this.loosen(edit); this.shade(); this.light();
  }

  /** Vuelve a colocar todas las hojas. Son unas decenas de cuadriláteros: se rehacen enteros cada vez que algo se mueve. */
  draw() {
    const { plan } = this; if (!plan) return; this.look(); this.boxes.clear(); this.seats = [];
    const ground = new Leaves(), stand = new Leaves(), glow = new Leaves(), fall = this.falls = new Leaves(), rest = this.rests = new Leaves(); this.soles = []; this.bodies = []; const loft = this.loft_ = { falls: new Leaves(), soles: [], bodies: [] }, first = (COLS - plan.cols) / 2, last = first + plan.cols - 1; this.white = { u0: .001, v0: .001, u1: .002, v1: .002 };
    if (this.room) display(this, { ground, stand, glow }); else {
    if (this.shell) this.bare = false; else { this.lay(ground, first, last); this.walls(stand, ground, first, last); }
    const list = this.pieces(), under = new Map(list.map(o => [o.item.id, o]));
    // Lo que va encima de un mueble, justo después de él: necesita saber dónde ha quedado.
    const order = o => { const host = o.info.slot === 'top' && under.get(o.item.host); return host ? order(host) + 1e-6 : o.info.slot === 'rug' ? -1e3 : this.depth(o.at.x, o.at.z); };
    list.sort((a, b) => order(a) - order(b)); for (const one of list) this.leaf(one, ground, stand, glow); }
    // Lo que se tiene cogido se adivina también detrás de lo demás.
    const veil = new Leaves(), held = this.editing && this.pieces().find(one => one.item.id === this.held?.id && one.info.slot !== 'rug'); if (held) this.leaf(held, veil, veil, new Leaves(), .55);
    if (!this.through) { this.through = this.paper.clone(); this.through.uniforms = this.paper.uniforms; this.through.depthTest = false; this.through.depthWrite = false; this.through.transparent = true; }
    const put = (key, leaves, material, rank) => { this[key] = leaves.mesh(material, this[key]); if (!this[key].parent) { this[key].renderOrder = rank; this[key].name = key; this.root.add(this[key]); } };
    this.rest_ ??= restMaterial(); put('fall', fall, this.paper, 0); this.fall.layers.set(5); put('rest', rest, this.rest_, 1.5); if (this.soil && !this.foot) this.foot = this.soil.anchor(this.fall, { body: false, soil: 0 }); if (this.foot) Object.assign(this.foot, { feet: this.soles, bodies: this.bodies, known: null, kind: 'casa' });
    // Lo del altillo echa la sombra en su propio suelo.
    put('fallUp', loft.falls, this.paper, 0); this.fallUp.layers.set(5); if (this.soil && !this.footUp) this.footUp = this.soil.anchor(this.fallUp, { body: false, soil: 0, level: () => this.shell?.rises?.[1] ?? 0, spot: out => out.set(0, this.shell?.rises?.[1] ?? 0, 0) }); if (this.footUp) Object.assign(this.footUp, { feet: loft.soles, bodies: loft.bodies, known: null, kind: 'casa', off: !loft.falls.i.length });
    put('ground', ground, this.floorPaper, -9); put('stand', stand, this.paper, 1); put('glow', glow, this.shine, 14); put('veil', veil, this.through, 12); this.veil.visible = !!held;
  }
  pieces() { return this.plan.items.map(item => { const at = this.spot(item); return { item, at, info: this.info[item.kind], name: at && this.drawn(item, at) }; }).filter(o => o.at && art(o.name) && this.sprites.at(o.name)); }
  flatQuad(bag, corners, color, alpha = 1) { bag.quad(corners.map(q => V(...q)), this.white, { tint: [color[0], color[1], color[2], alpha] }); }
  /** Suelos elegidos: la loseta de Codex en cada casilla, y un listón fino donde cambia. */
  lay(bag, first, last) {
    const { plan } = this, at = (c, r) => c < first || c > last || r < 0 || r >= plan.rows ? OWN_FLOOR : this.floors[letter(plan.floor, c, r)] || OWN_FLOOR, strips = [];
    for (let r = plan.rows - 1; r >= 0; r--) for (let c = first; c <= last; c++) {
      const kind = at(c, r), tile = this.sprites.at('floor_' + kind); if (kind === OWN_FLOOR || !tile) continue; const x0 = (2 * c - 19) * U, x1 = x0 + 2 * U, z0 = (2 - 2 * r) * U, z1 = z0 + 2 * U, y = .004, e = .002;
      bag.quad([V(x0 - e, y, z0 - e), V(x1 + e, y, z0 - e), V(x1 + e, y, z1 + e), V(x0 - e, y, z1 + e)], tile); const w = .028;
      if (at(c - 1, r) !== kind) strips.push([[x0 - w, y, z0], [x0 + w, y, z0], [x0 + w, y, z1], [x0 - w, y, z1]]); if (at(c + 1, r) !== kind) strips.push([[x1 - w, y, z0], [x1 + w, y, z0], [x1 + w, y, z1], [x1 - w, y, z1]]);
      if (at(c, r - 1) !== kind) strips.push([[x0, y, z1 - w], [x1, y, z1 - w], [x1, y, z1 + w], [x0, y, z1 + w]]); if (at(c, r + 1) !== kind) strips.push([[x0, y, z0 - w], [x1, y, z0 - w], [x1, y, z0 + w], [x0, y, z0 + w]]);
    }
    for (const strip of strips) this.flatQuad(bag, strip, DOOR);
  }
  /** Papel elegido, en friso sobre el muro de la lámina, y las medianeras con su papel por los dos lados. */
  walls(stand, ground, first, last) {
    const { plan, back, width: W, corner } = this, tile = (c, r) => this.sprites.at('paper_' + this.papers[letter(plan.paper, c, r)]) || this.white, own = (c, r) => (this.papers[letter(plan.paper, c, r)] || OWN_PAPER) === OWN_PAPER; this.bare = own(first, plan.rows - 1);
    // El papel de serie es el muro de la propia lámina: no se tapa con nada.
    // Muros del fondo con su papel, a la altura de Codex: el de atrás entero y el lateral bajando hacia delante para poder mirar dentro.
    const sideAt = z => LOW + (TALL - LOW) * Math.min(1, Math.max(0, (.9 - z) / 3)), slope = (a, b, ha, hb, q, shade) => { const top = Math.max(ha, hb); for (let k = 0; k * .6 < top - .01; k++) { const y0 = k * .6, ya = Math.min(ha, y0 + .6), yb = Math.min(hb, y0 + .6); if (ya <= y0 && yb <= y0) continue; const n = (y, u, x) => stand.point(V(x[0], y, x[1]), u, q.v1 + (q.v0 - q.v1) * (Math.max(y, y0) - y0) / .6, [shade, shade * .985, shade * .97, 1]), i = [n(Math.max(y0, ya), q.u0, a), n(Math.max(y0, yb), q.u1, b), n(y0, q.u1, b), n(y0, q.u0, a)]; stand.i.push(i[0], i[2], i[1], i[0], i[3], i[2]); } };
    const beam = (a, b, ha, hb, n) => { const w = .09, t = .07; this.flatQuad(stand, [[a[0], ha + t, a[1]], [b[0], hb + t, b[1]], [b[0] + n[0] * w, hb + t, b[1] + n[1] * w], [a[0] + n[0] * w, ha + t, a[1] + n[1] * w]], CAP); this.flatQuad(stand, [[a[0] + n[0] * w, ha + t, a[1] + n[1] * w], [b[0] + n[0] * w, hb + t, b[1] + n[1] * w], [b[0] + n[0] * w, hb - .03, b[1] + n[1] * w], [a[0] + n[0] * w, ha - .03, a[1] + n[1] * w]], EDGE); const s = .02; this.flatQuad(stand, [[a[0] + n[0] * s, .16, a[1] + n[1] * s], [b[0] + n[0] * s, .16, b[1] + n[1] * s], [b[0] + n[0] * s, 0, b[1] + n[1] * s], [a[0] + n[0] * s, 0, a[1] + n[1] * s]], CAP); this.flatQuad(stand, [[a[0] + n[0] * s * 1.2, .185, a[1] + n[1] * s], [b[0] + n[0] * s * 1.2, .185, b[1] + n[1] * s], [b[0] + n[0] * s * 1.2, .155, b[1] + n[1] * s], [a[0] + n[0] * s * 1.2, .155, a[1] + n[1] * s]], EDGE); };
    for (let c = first; c <= last; c++) { if (own(c, plan.rows - 1)) continue; const x = (2 * c - 19) * U, a = [x, back + .005], b = [x + .6, back + .005]; slope(a, b, TALL, TALL, tile(c, plan.rows - 1), 1); beam(a, b, TALL, TALL, [0, 1]); }
    const side = -corner, edge = side > 0 ? last : first; for (let r = 0; r < plan.rows; r++) { if (own(edge, r)) continue; const z = (2 - 2 * r) * U, x = side * (W - .005), a = side < 0 ? [x, z + .6] : [x, z], b = side < 0 ? [x, z] : [x, z + .6], ha = sideAt(a[1]), hb = sideAt(b[1]); slope(a, b, ha, hb, tile(edge, r), .93); beam(a, b, ha, hb, [-side, 0]); }
    { const x = side * W, h = sideAt(1.2); if (!own(edge, 0)) this.flatQuad(stand, [[x - .06, h + .07, 1.2], [x + .06, h + .07, 1.2], [x + .06, 0, 1.2], [x - .06, 0, 1.2]], EDGE); const z = back; if (!own(edge === last ? first : last, plan.rows - 1)) this.flatQuad(stand, corner > 0 ? [[W, TALL + .07, z + .07], [W, TALL + .07, z - .05], [W, 0, z - .05], [W, 0, z + .07]] : [[-W, TALL + .07, z - .05], [-W, TALL + .07, z + .07], [-W, 0, z + .07], [-W, 0, z - .05]], EDGE); }
    // Medianeras: a media altura para que se vea lo de detrás, y más altas donde nacen del muro del fondo.
    const T = .05, tallAt = (r, joined) => joined && r === plan.rows - 1 ? 1.8 : HEDGE, wall = (a, b, along, cs, ha, hb) => {
      // `along`: corre de lado a lado; si no, hacia el fondo. Se dibujan la cara que se ve, el remate y el canto.
      const n = along ? [0, 1] : [corner, 0], q = cs, p0 = [a[0] + n[0] * T, a[1] + n[1] * T], p1 = [b[0] + n[0] * T, b[1] + n[1] * T], m0 = [a[0] - n[0] * T, a[1] - n[1] * T], m1 = [b[0] - n[0] * T, b[1] - n[1] * T], shade = along ? 1 : .93;
      slope(p0, p1, ha, hb, q, shade);
      this.flatQuad(stand, [[m0[0], ha + .03, m0[1]], [m1[0], hb + .03, m1[1]], [p1[0], hb + .03, p1[1]], [p0[0], ha + .03, p0[1]]], CAP); this.flatQuad(stand, [[p0[0], ha + .03, p0[1]], [p1[0], hb + .03, p1[1]], [p1[0], hb - .03, p1[1]], [p0[0], ha - .03, p0[1]]], EDGE);
      for (const [c0, c1, y] of [[m0, p0, ha], [m1, p1, hb]]) this.flatQuad(stand, [[c0[0], y + .03, c0[1]], [c1[0], y + .03, c1[1]], [c1[0], 0, c1[1]], [c0[0], 0, c0[1]]], EDGE);
    };
    const bar = (a, b, w) => { const d = this.up.clone().multiplyScalar(w / 2), dir = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = new THREE.Vector3().crossVectors(dir, this.near).normalize().multiplyScalar(w / 2), p = V(...a), q = V(...b); stand.quad([p.clone().add(n), q.clone().add(n), q.clone().sub(n), p.clone().sub(n)], this.white, { tint: LINE }); const m = n.clone().multiplyScalar(.62), f = this.near.clone().multiplyScalar(.004); stand.quad([p.clone().add(m).add(f), q.clone().add(m).add(f), q.clone().sub(m).add(f), p.clone().sub(m).add(f)], this.white, { tint: RAIL }); void d; };
    const fence = (a, b, kind) => { const tall = kind === 'g' ? 1.02 : .66, at = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]; if (kind === 'g') { bar(at(0, .1), at(1, tall), .035); bar(at(1, .1), at(0, tall), .035); } for (let t = 0; t <= 1; t += .25) bar(at(t, 0), at(t, tall), .042); bar(at(0, .1), at(1, .1), .045); bar(at(0, tall), at(1, tall), .075); };
    const door = (a, b, along) => { const w = .11; this.flatQuad(ground, along ? [[a[0], .005, a[1] - w], [b[0], .005, b[1] - w], [b[0], .005, b[1] + w], [a[0], .005, a[1] + w]] : [[a[0] - w, .005, a[1]], [a[0] + w, .005, a[1]], [b[0] + w, .005, b[1]], [b[0] - w, .005, b[1]]], DOOR); };
    for (let c = first; c < last; c++) { let joined = true; for (let r = plan.rows - 1; r >= 0; r--) { const kind = plan.across[r * (COLS - 1) + c]; if (kind !== 'w') joined = false; if (kind === '.') continue; const x = (2 * c - 17) * U, z = (2 - 2 * r) * U, a = [x, z], b = [x, z + .6]; if (kind === 'd') door(a, b, false); else if (kind === 'w') { const high = joined && r === plan.rows - 1; wall(a, b, false, tile(corner > 0 ? c + 1 : c, r), high ? tallAt(r, true) : HEDGE, HEDGE); } else fence(a, b, kind); } }
    for (let r = 0; r + 1 < plan.rows; r++) for (let c = first; c <= last; c++) { const kind = plan.along[r * COLS + c]; if (kind === '.') continue; const z = (2 - 2 * r) * U, x = (2 * c - 19) * U, a = [x, z], b = [x + .6, z]; if (kind === 'd') door(a, b, true); else if (kind === 'w') wall(a, b, true, tile(c, r), HEDGE, HEDGE); else fence(a, b, kind); }
  }

  /** Una pieza: su hoja, su brillo, su sitio para sentarse y el recuadro donde se toca. */
  leaf({ item, at, info, name = item.kind }, ground, stand, glow, see = 1) {
    const { kind } = item, one = art(name), q = this.sprites.at(name), faced = name !== kind, up = this.rise(item), lift = this.lifts.get(item.id) || 0, seed = item.id * 2.4 % 6.28, picked = this.held?.id === item.id, tint = picked ? this.held.bad ? [1, .62, .55, see] : [1.06, 1.05, 1, see] : [1, 1, 1, 1], sketch = this.editing && this.flat;
    if (info.slot === 'toy' && !this.editing) return;
    if (info.slot === 'wall' || info.slot === 'window') {
      if (sketch || item.turn % 2 && (item.turn === 1 ? -1 : 1) === this.corner) return; const [ax, az] = at.dir ?? spin(1, 0, at.turn), [nx, nz] = at.dir ? [-az, ax] : spin(0, 1, at.turn), room = (at.dir && this.cells(item.z, info) || info.w) * U; let h = Math.max(.2, info.y1 - info.y0), w = h * q.ratio * SCALE / Math.SQRT1_2, n = 1;
      if (info.w >= 9) { n = 2; w = room / n; h = w / q.ratio * .92; } else if (w > room) { h *= room / w; w = room; }
      const y = at.y + lift + (this.bare ? HANG[this.theme] ?? 0 : 0) + (info.w >= 9 ? info.y1 - h : (info.y0 + info.y1) / 2 - h / 2), out = .02 + (picked ? .05 : 0), p = (u, v) => V(at.x + ax * u + nx * out, y + v * h, at.z + az * u + nz * out);
      // El muro lateral se ve más en sombra que el del fondo.
      const dim = at.turn % 2 || at.dir && nx * this.fore.x + nz * this.fore.z < .9 ? .95 : 1; for (let k = 0; k < n; k++) { const l = -w * n / 2 + k * w; stand.quad([p(l, 1), p(l + w, 1), p(l + w, 0), p(l, 0)], q, { tint: [tint[0] * dim, tint[1] * dim, tint[2] * dim, 1], sway: one.sway || 0, phase: seed + k }); if (one.glow) this.gleam(glow, p(l + w * one.glow[0], one.glow[1]), info.lamp?.[3] || 1); }
      const c = [p(-w * n / 2, 1), p(w * n / 2, 1), p(w * n / 2, 0), p(-w * n / 2, 0)], as = c.map(v => v.dot(this.right)), bs = c.map(v => v.dot(this.up)); this.boxes.set(item.id, { l: Math.min(...as), r: Math.max(...as), b: Math.min(...bs), t: Math.max(...bs), depth: this.depth(at.x, at.z) - .3, plane: V(at.x, y, at.z), top: p(0, 1), rect: true }); return;
    }
    const [w, h] = this.measure(kind, name);
    if (info.slot === 'rug') {
      const flip = one.turned ? !this.flipped(at.turn) : this.flipped(at.turn), y = up + .008 + lift; let c;
      if (one.flat) { const [ax, az] = spin(1, 0, at.turn % 2), W = info.w * U / 2, D = info.d * U / 2; const p = (a, b) => V(at.x + ax * a - az * b, y, at.z + az * a + ax * b); c = [p(-W, -D), p(W, -D), p(W, D), p(-W, D)]; }
      else { const long = Math.abs(info.w - info.d) > 3, k = long ? .62 : .5, W = w * (long ? .60 : .52), D = h * (long ? .62 : .5) * .55 / this.near.y, f = this.fore, r = this.right, p = (a, b) => V(at.x + r.x * a - f.x * b, y, at.z + r.z * a - f.z * b); void k; c = [p(-W, D), p(W, D), p(W, -D), p(-W, -D)]; }
      ground.quad(c, q, { flip, tint: sketch ? [1, 1, 1, .55] : tint }); this.boxes.set(item.id, { rug: this.rect(item), y: up, depth: -1e3 + up, top: V(at.x, up + .05, at.z) }); return;
    }
    let P = V(at.x, at.y + lift, at.z), plane, tilt = 0, flip = !faced && this.flipped(at.turn), b0; const [gu, gv] = one.ground ?? [.5, 0];
    if (info.slot === 'top') {
      if (sketch) return; const host = this.plan.items.find(o => o.id === item.host), base = host && this.boxes.get(host.id), spot = art(base?.name)?.tops?.[item.spot]; if (!base?.where || !spot) return;
      P = base.where(base.flip ? 1 - spot[0] : spot[0], spot[1]).addScaledVector(this.near, .12 + (1 - spot[1]) * .1); plane = { at: P, way: base.way ?? this.fore } /* paralela a la del mueble: si no, el tablero le tapaba un trozo */; b0 = -h * .07 + (this.lifts.get(item.id) || 0);
    } else {
      const g = this.rect(item), W = g.w * U / 2, D = g.d * U / 2, front = V((this.corner > 0 ? W : -W), 0, D), edge = V((this.corner > 0 ? -W : W), 0, D), line = edge.clone().sub(V(-edge.x, 0, -D)).normalize(), way = V(-line.z, 0, line.x); if (way.dot(this.fore) < 0) way.negate();
      // La hoja va en la diagonal del hueco: así lo que está delante la tapa y lo que está detrás queda detrás, píxel a píxel.
      plane = { at: P.clone().addScaledVector(this.fore, -.12), way }; b0 = front.dot(this.up) * (faced ? .8 : (one.foot ?? .9) * Math.min(1, w / ((info.w + info.d) * U * .636) + .1));
      if (faced && !one.level) {
        // La cara que se ve es la que mira a la izquierda de la casa: su pie sigue esa dirección del suelo, como el muro de detrás. El dibujo no cambia, solo se inclina.
        const along = this.foot_(item, info, at); tilt = along.dot(this.up) / along.dot(this.right); plane = { at: P.clone(), way: V(-along.z, 0, along.x).normalize() }; if (plane.way.dot(this.fore) < 0) plane.way.negate(); b0 = 0;
      }
      // El apoyo que mide Codex es el que cae en el sitio, no el centro del recorte.
      P.addScaledVector(this.right, (.5 - gu) * w); b0 -= gv * h;
    }
    const p = (a, b) => this.onto(P, a, b + a * tilt, plane), corners = [p(-w / 2, b0 + h), p(w / 2, b0 + h), p(w / 2, b0), p(-w / 2, b0)], where = (u, v) => p((u - .5) * w, b0 + v * h);
    (sketch ? ground : stand).quad(corners, q, { flip, tint: sketch ? [1, 1, 1, .42] : tint, sway: one.sway || 0, phase: seed });
    if (!sketch) this.ground_(item, info, { P, w, h, b0, q, flip, seed, tilt, sway: one.sway || 0, p, picked, base: name, up });
    const a0 = P.dot(this.right), bb = P.dot(this.up) + b0; this.boxes.set(item.id, { l: a0 - w / 2, r: a0 + w / 2, b: bb, t: bb + h, tilt, depth: this.depth(P.x, P.z), plane: P, way: plane.way, flip, where, name, top: where(.5, 1) });
    if (one.glow && !sketch) this.gleam(glow, where(flip ? 1 - one.glow[0] : one.glow[0], one.glow[1]), info.lamp?.[3] || 1);
    // Dónde se apoya quien lo usa y lo que le queda por delante.
    const use = info.uses?.find(u => u.seat); if (one.seat && use && !sketch) {
      const seat = V(...this.mover(at)(...use.seat)), to = where(flip ? 1 - one.seat[0] : one.seat[0], one.seat[1]), d = to.clone().sub(seat), shift = this.right.clone().multiplyScalar(d.dot(this.right)).addScaledVector(this.up, d.dot(this.up)); this.seats.push({ at: seat, shift, id: item.id, kind, role: use.role });
      const near = one.front && this.sprites.at(name + 'f'), front = { at: seat.clone().addScaledVector(this.fore, .8), way: this.fore }, ahead = (u, v) => this.onto(P, (u - .5) * w, b0 + v * h + (u - .5) * w * tilt, front);
      // Lo que Codex dibuja por delante de quien lo usa; si no hay capa, el trozo del propio dibujo.
      if (near) stand.quad([ahead(0, 1), ahead(1, 1), ahead(1, 0), ahead(0, 0)], near, { tint }); else for (const shape of one.rim ?? []) stand.piece(shape, q, ahead, { flip, tint });
    }
  }
  /** Hacia dónde corre el pie de la cara que se ve. */
  foot_() { return V(0, 0, 1); }
  /** Lo que un mueble deja en el suelo: su silueta para la sombra y una mancha por pata. Lo que va encima de otro la deja en su tablero. */
  ground_(item, info, { P, w, h, b0, q, flip, seed, tilt = 0, sway, p, picked, base = item.kind, up = 0 }) {
    const to = up > .5 ? this.loft_ : this;
    if (info.slot === 'top') { const c = p(0, h * .07 + b0).addScaledVector(this.near, -.045), rx = w * .46, ry = Math.max(.02, w * .13); const e = (a, b) => c.clone().addScaledVector(this.right, a * rx).addScaledVector(this.up, b * ry); this.rests.quad([e(-1, 1), e(1, 1), e(1, -1), e(-1, -1)], { u0: 0, u1: 1, v0: 1, v1: 0 }); return; }
    if (picked || (this.lifts.get(item.id) || 0) > .02) return; const prints = this.soil?.kit.feet?.muebles[base] ?? [[.5, .05, .34]], floor = (a, b) => { const t = p(a, b); return t.addScaledVector(this.near, (up - t.y) / this.near.y); };
    let low = 0, sum = 0, l = Infinity, r = -Infinity, back = Infinity, front = -Infinity; for (const [u, v, half] of prints) { const at = floor(((flip ? 1 - u : u) - .5) * w, b0 + v * h), x = at.dot(this.right), z = this.depth(at.x, at.z), a = Math.max(.03, half * w); to.soles.push([x, z, a, Math.max(.03, Math.min(.16, a * .5))]); low += v * half; sum += half; l = Math.min(l, x - a); r = Math.max(r, x + a); back = Math.min(back, z); front = Math.max(front, z); }
    const D = Math.min(info.w, info.d) * U, deep = Math.max(D * .42, (front - back) / 2 + .06); to.bodies.push([(l + r) / 2, front - deep * .86, (r - l) / 2 + .05, deep]);
    // La silueta se pone de pie sobre la línea de las patas; lo que baja de ahí queda ya en el suelo.
    const v0 = Math.min(.4, low / sum), line = floor(0, b0 + v0 * h), y = b => (b - v0) * h / this.up.y, at = (a, b) => (tilt ? floor(a * w, b0 + v0 * h) : line.clone().addScaledVector(this.right, a * w)).setY(up + y(b)), cut = { ...q, v1: q.v1 + (q.v0 - q.v1) * v0 };
    to.falls.quad([at(-.5, 1), at(.5, 1), at(.5, v0), at(-.5, v0)], cut, { flip, sway, phase: seed });
  }
  gleam(bag, at, power) { const r = .55 + .42 * power, a = this.right.clone().multiplyScalar(r), b = this.up.clone().multiplyScalar(r); bag.quad([at.clone().sub(a).add(b), at.clone().add(a).add(b), at.clone().add(a).sub(b), at.clone().sub(a).sub(b)], { u0: 0, u1: 1, v0: 1, v1: 0 }, { tint: [1, 1, 1, .16 + .10 * power] }); }
  /** Quien se sube a un mueble se dibuja donde está pintado el asiento. Devuelve cuánto se desplaza su hoja. */
  perch(x, y, z, out = new THREE.Vector3()) {
    out.set(0, 0, 0); let best = 0; for (const s of this.seats) { const d = Math.hypot(x - s.at.x, (y - s.at.y) * 1.3, z - s.at.z); if (d > .5) continue; const k = 1 - Math.min(1, Math.max(0, (d - .06) / .44)), w = k * k * (3 - 2 * k); if (w > best) { best = w; out.copy(s.shift).multiplyScalar(w).addScaledVector(this.fore, .42 * w); this.sat = s; } } if (!best) this.sat = null; return best;
  }

  /** Desde qué esquina se mira. */
  open(view) { if (this.room || view.yaw === this.view.yaw && view.pitch === this.view.pitch) return; this.view = view; this.corner = view.yaw < 0 ? -1 : 1; this.draw(); if (this.plan) this.shade(); }

  // ---------- Lo que se mueve ----------
  loosen(edit) {
    for (const node of Object.values(this.movers)) { this.soil?.release(node.foot); node.removeFromParent(); } this.movers = {}; if (edit) return; const names = {}, { plan } = this;
    if (!this.room) for (const item of plan.items) if (this.info[item.kind]?.slot === 'toy') { const at = this.spot(item), part = item.kind.slice(4), id = names[part] = (names[part] || 0) + 1; this.toy(item.kind, id > 1 ? `${part}_${id}` : part, at.x, at.z); }
    if (!this.movers.ball) { const p = this.anchors.play_look || [0, 0, 0]; this.toy('toy_ball', 'ball', p[0], p[2]).userData.ghost = true; }
    // El fuego: sin dibujo propio (ya está en la chimenea), pero de ahí salen las pavesas.
    const fire = plan.items.find(o => o.kind === 'fireplace'), box = fire && this.boxes.get(fire.id); if (fire) { const flame = new THREE.Object3D(), at = this.spot(fire), lit = art(this.drawn(fire))?.glow; flame.userData.hidden = !lit; box?.where ? flame.position.copy(box.where(...(lit ?? [.5, .36]))) : flame.position.set(at.x, .5, at.z + .3); this.movers.flame = flame; this.root.add(flame); }
    const plate = this.anchors.food_plate; if (plate) { const meal = new THREE.Object3D(); meal.position.set(...plate); const seat = this.seats.find(s => s.role === 'food'); if (seat) meal.position.copy(seat.at).add(seat.shift).addScaledVector(this.near, .4); this.movers.meal = meal; this.root.add(meal); }
  }
  toy(kind, name, x, z) {
    const [w, h] = this.measure(kind), r = { toy_ball: .2, toy_yarn: .13, toy_plush: .2 }[kind] || .14, size = Math.max(h, r * 2 * .9), geometry = new THREE.PlaneGeometry(size * w / h, size), mesh = new THREE.Mesh(geometry, this.toyPaper); this.cover(mesh, kind); mesh.position.set(x, r, z); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.item = kind; mesh.userData.paper = true; mesh.userData.low = size / 2 - r; mesh.userData.rolls = kind === 'toy_ball' || kind === 'toy_yarn'; this.root.add(mesh); this.movers[name] = mesh; mesh.foot = this.soil?.anchor(mesh, { feet: [[0, .02, r * .72, r * .34]], soil: 0, spot: out => { out.setFromMatrixPosition(mesh.matrixWorld); out.y = Math.max(0, out.y - r); } }); return mesh;
  }
  cover(mesh, kind) { const q = this.sprites.at(kind), g = mesh.geometry, uv = g.attributes.uv, n = uv.count; if (!g.attributes.tint) { g.setAttribute('tint', new THREE.Float32BufferAttribute(new Array(n * 4).fill(1), 4)); g.setAttribute('sway', new THREE.Float32BufferAttribute(new Array(n * 2).fill(0), 2)); } if (!q) { this.dirtyToys = true; mesh.visible = false; return; } mesh.visible = true; [[q.u0, q.v0], [q.u1, q.v0], [q.u0, q.v1], [q.u1, q.v1]].forEach(([u, v], i) => uv.setXY(i, u, v)); uv.needsUpdate = true; }
  dressToys() { this.dirtyToys = false; for (const node of Object.values(this.movers)) if (node.userData.item) this.cover(node, node.userData.item); }

  // ---------- Luz ----------
  /** Rincones en penumbra: lo que hay pegado a paredes y muebles se oscurece un poco. */
  shade() {
    if (this.room) return; if (this.shell) { this.nook.fill(0); this.uniforms.uNook.value.needsUpdate = true; this.shaded = true; return; }
    const solid = new Float32Array(GW * GH), { plan } = this, fill = (x, z, w, d) => { for (let r = Math.max(0, Math.round((z - OZ) / STEP)); r < Math.min(GH, Math.round((z + d - OZ) / STEP)); r++) for (let c = Math.max(0, Math.round((x - OX) / STEP)); c < Math.min(GW, Math.round((x + w - OX) / STEP)); c++) solid[r * GW + c] = 1; };
    const W = this.width; fill(-W - .6, this.back - .5, 2 * W + 1.2, .5); fill(this.corner > 0 ? -W - .6 : W, this.back, .6, 1.2 - this.back);
    for (let r = 0; r < plan.rows; r++) for (let c = 0; c < COLS; c++) { if (c < COLS - 1 && plan.across[r * (COLS - 1) + c] === 'w') fill((2 * c - 17) * U - .1, (2 - 2 * r) * U, .2, .6); if (r + 1 < plan.rows && plan.along[r * COLS + c] === 'w') fill((2 * c - 19) * U, (2 - 2 * r) * U - .1, .6, .2); }
    // Los muebles echan ya su propia sombra; solo sin ella se oscurece el suelo de alrededor.
    if (this.soil?.kit.ok === false) for (const item of plan.items) if (this.info[item.kind].slot === 'floor') { const q = this.rect(item); fill(q.x * U + .06, q.z * U + .06, q.w * U - .12, q.d * U - .12); }
    const pass = (a, dx, dz) => { const b = new Float32Array(a.length), R = 4; for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) { let sum = 0, w = 0; for (let k = -R; k <= R; k++) { const x = c + dx * k, z = r + dz * k; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; const g = 5 - Math.abs(k); sum += a[z * GW + x] * g; w += g; } b[r * GW + c] = sum / w; } return b; };
    const soft = pass(pass(solid, 1, 0), 0, 1); for (let i = 0; i < soft.length; i++) this.nook[i] = Math.min(255, soft[i] * 255);
    this.uniforms.uNook.value.needsUpdate = true; this.shaded = this.soil?.ok;
  }
  /** Las luces encendidas de la casa: [x, y, z, fuerza]. */
  light() {
    this.lamps = []; if (this.room) return;
    for (const item of this.plan.items) { const l = this.info[item.kind].lamp, at = l && this.spot(item); if (at) { const p = this.mover(at)(l[0], l[1], l[2]); this.lamps.push([...p, l[3]]); } }
    this.lamps.sort((a, b) => b[3] - a[3]);
  }

  // ---------- Decorar ----------
  /** Coloca un mueble sin rehacer nada más. `float`: lo que se levanta mientras se lleva. */
  place(item, float = 0) { if (float) this.lifts.set(item.id, float); else this.lifts.delete(item.id); this.draw(); }
  /** Señala el que se tiene cogido. */
  hold(id, bad = false) { if (this.held?.id === id && this.held?.bad === bad || !this.held && id == null) return; this.held = id == null ? null : { id, bad }; this.lifts.clear(); this.draw(); }
  /** Mueble bajo el dedo: el dibujo de más adelante que esté pintado en ese punto. */
  /** Qué pieza hay bajo el dedo. `finger`: el ancho de un dedo, en metros; con él vale también tocar cerca de una pieza pequeña o en un hueco de su dibujo. */
  hit(ray, only, finger = 0) {
    let best = null; const at = V(0, 0, 0);
    for (const item of this.plan.items) {
      const info = this.info[item.kind], box = this.boxes.get(item.id); if (!info || !box || only && !only(info, item)) continue; let on = false;
      if (box.rug) { const k = ((box.y || 0) - ray.origin.y) / ray.direction.y, x = ray.origin.x + ray.direction.x * k, z = ray.origin.z + ray.direction.z * k, q = box.rug; on = x > q.x * U && x < (q.x + q.w) * U && z > q.z * U && z < (q.z + q.d) * U; }
      else {
        at.copy(ray.origin).addScaledVector(ray.direction, (box.plane.clone().sub(ray.origin)).dot(this.near) / ray.direction.dot(this.near)); const a = at.dot(this.right), b = at.dot(this.up) - (box.tilt || 0) * (at.dot(this.right) - (box.l + box.r) / 2), pad = info.slot === 'top' ? .10 : .03, wide = Math.max(pad, (finger - box.r + box.l) / 2), tall = Math.max(pad, (finger - box.t + box.b) / 2); if (a < box.l - wide || a > box.r + wide || b < box.b - tall || b > box.t + tall) continue;
        const u = (a - box.l) / (box.r - box.l), v = (b - box.b) / (box.t - box.b); on = finger > 0 || box.rect || info.slot === 'top' || this.sprites.solid(box.name, box.flip ? 1 - u : u, v);
      }
      const near = box.depth + (info.slot === 'top' ? .4 : 0); if (on && (!best || near > best.near)) best = { id: item.id, near };
    }
    return best;
  }
  /** El punto de arriba de un mueble, para poner algo encima. */
  above(id) { return this.boxes.get(id)?.top?.clone() || null; }
}
