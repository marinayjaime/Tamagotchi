// El huerto que crece, las obras del prado y lo que la criatura lleva en la mano mientras trabaja.
// Qué hay plantado, qué fase tiene cada obra y qué está haciendo lo decide el motor; aquí solo se pone en escena, con dibujos de papel.
import * as THREE from '../vendor/three.module.min.js';
import { openCards, card, bunch, picture } from './cards.js';
import { paintArt } from './atelier.js';

const rand = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];
const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const ROWS = { 1: [.02], 2: [-.3, .32], 3: [-.3, .02, .34] };
/** Cuántas matas de cada cultivo caben en un bancal: columnas y filas. */
const GRIDS = { radish: [4, 3], lettuce: [3, 2], carrot: [4, 3], strawberry: [4, 2], pea: [3, 2], tomato: [3, 2], sunflower: [3, 2], corn: [4, 2], blueberry: [3, 2], pumpkin: [2, 1], melon: [2, 1], starfruit: [2, 1], artichoke: [2, 2], pepper: [3, 2], mushroom: [3, 2], romanesco: [2, 2] };
/** Lo que se mueve en una obra terminada: [dibujo, clase, turno, x, y, z] respecto a su pie. */
const MOVING = { windmill: [['site_windmill_spin_0', 'spin', 0, 0, 1.22, .43]], ducks: [0, 1, 2, 3].map(i => ['site_ducks_swim_' + i, 'swim', i, 0, 0, 0]), beehive: [0, 1, 2, 3].map(i => ['site_beehive_bees_0', 'bees', i, 0, .55, .1]) };
/** Lo que se ve al soltar cada golpe: [instante del ciclo de 0 a 1, qué]. */
const BEATS = { Dig: [.56, 'dirt'], Hammer: [.6, 'knock'], Pick: [.25, 'rustle'], Sweep: [.5, 'brush'], Swing: [.4, 'swish'], Jump: [.7, 'land'] };
/** Tamaño en la mano: tienen manitas cortas y lo que llevan debe leerse de lejos. */
export const GRIP = { brush: 1.8, quill: 1.8, needles: 1.7, spoon: 1.7, wand: 1.6, cup: 1.7, pouch: 1.6, broom: 1.3, rod: 1.15, lute: 1.05, kite: 2 };
/** Cuadros de la galería (mismas medidas que en ArtStudio/life.py). */
const FRAMES = [[0, .6, .27, .36], [-.285, .59, .22, .3], [.285, .59, .22, .3]];

/** Sitios libres del prado para lo que se saca del baúl, contados desde el arco. */
/** El muñeco de nieve levanta como la criatura, no como la casa. */
const SNOWMAN = .62;
const SPOTS = [[1.25, 1.45], [-3.6, 5.75], [-1.0, 7.35], [-4.45, 2.35], [1.3, 7.05], [3.9, 3.35], [-3.4, -.6], [3.5, 7.1]];

/** Un bancal pintado: cuatro esquinas en el suelo. Dentro se mide como siempre, con x entre -.56 y .56 y z entre -.34 y .34. */
class Bed {
  constructor(quad, index) {
    this.quad = quad; this.index = index; this.at = this.point(0, 0); const [a, b, c, d] = quad, long = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); this.wide = (long(a, b) + long(d, c)) / 2; this.deep = (long(a, d) + long(b, c)) / 2; this.k = Math.min(1.12, Math.max(.8, this.wide / 1.3)); this.plants = null;
  }
  spread(u, v) { const [a, b, c, d] = this.quad, f = i => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v; return [f(0), f(1)]; }
  point(x, z, y = 0, to = new THREE.Vector3()) { const [px, pz] = this.spread(.5 + x / 1.42, .5 + (z - .02) / .98); return to.set(px, y, pz); }
  /** Al revés: de un punto del suelo a las medidas del bancal. */
  local(px, pz) { let u = .5, v = .5; for (let i = 0; i < 7; i++) { const [x, z] = this.spread(u, v), [xu, zu] = this.spread(u + .01, v), [xv, zv] = this.spread(u, v + .01), a = (xu - x) * 100, b = (xv - x) * 100, c = (zu - z) * 100, d = (zv - z) * 100, det = a * d - b * c || 1e-6, ex = px - x, ez = pz - z; u += (d * ex - b * ez) / det; v += (a * ez - c * ex) / det; } return { x: (u - .5) * 1.42, z: (v - .5) * .98 + .02 }; }
  /** Mancha sobre la tierra, con el borde deshecho: la tierra mojada o la hierba de un bancal cerrado. */
  patch(color, inset = .04) {
    const N = 12, M = 8, at = [], tone = [], index = [], c = new THREE.Color(color); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const [x, z] = this.spread(inset + (1 - 2 * inset) * i / N, inset + (1 - 2 * inset) * j / M), edge = Math.min(i, N - i, (j) * 1.3, (M - j) * 1.3) / 1.6; at.push(x, .004, z); tone.push(c.r, c.g, c.b, Math.max(0, Math.min(1, edge - .25 * seeded(i * 7 + j * 31 + this.index)))); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 4)); g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); mesh.renderOrder = -9; mesh.visible = false; return mesh;
  }
}

export class Yard {
  constructor(scene, uniforms, fx) {
    this.scene = scene; this.fx = fx; this.uniforms = uniforms; this.group = new THREE.Group(); scene.add(this.group); this.plots = new THREE.Group(); this.meadow = new THREE.Group(); this.group.add(this.plots, this.meadow);
    this.kit = null; this.beds = []; this.sites = {}; this.decorations = []; this.life = null; this.job = null; this.held = null; this.prop = null; this.balls = [];
    this.out = {}; this.clock = 0; this.owed = {}; this.last = 0; this.skin = null; this.showing = {};
  }
  /** Herramientas, cultivos, obras y platos: las hojas de dibujos, las mismas para todos los hogares. */
  async load() {
    await openCards('huerto', 'obras', 'platos'); this.kit = { kit_mound: true }; this.fx.dishes = true; this.keys = {}; this.furnish(); this.refresh();
  }
  piece(name) { return card(name); }
  /** Lo que se queda al aire libre: la hierba le tapa el pie y le nieva encima. */
  rooted(name) { return card(name, { wild: true }); }
  /** Cada sitio enseña lo suyo: los bancales en el jardín, las obras en el prado. */
  show(place) { this.plots.visible = place === 'garden'; this.meadow.visible = place === 'meadow'; }

  setWorld(root) {
    const info = root.getObjectByName('world').userData; this.info = info; this.clearBeds(); this.clearSites(); this.clearOut(); this.keys = {}; this.setJob(null);
    this.beds = info.garden.beds.map((quad, i) => { const bed = new Bed(quad, i); bed.damp = bed.patch('#2c150d'); bed.wild = bed.patch(info.lawn, .0); this.plots.add(bed.damp, bed.wild); return bed; });
    this.furnish(); this.refresh(); this.arrange();
  }
  /** Hacia dónde mirar para ver los bancales que ya son suyos. */
  get middle() { const own = this.beds.slice(0, Math.max(1, this.life?.plots.length ?? 1)); return own.length ? own.reduce((sum, bed) => sum + bed.at.x, 0) / own.length : 0; }
  clearBeds() { for (const bed of this.beds) { for (const m of [bed.damp, bed.wild]) { this.plots.remove(m); m.geometry.dispose(); m.material.dispose(); } this.uproot(bed); } this.beds = []; }
  uproot(bed) { if (!bed.plants) return; this.ground?.release(bed.foot); bed.foot = null; this.plots.remove(bed.plants); bed.plants.geometry.dispose(); bed.plants = null; }
  clearSites() { for (const site of Object.values(this.sites)) { this.ground?.release(site.foot); this.meadow.remove(site.root); site.root.traverse(n => { if (n.isMesh && !n.userData.shared && n.material.map) n.material.map.dispose(); }); } this.sites = {}; for (const m of this.decorations) { this.ground?.release(m.foot); m.removeFromParent(); m.drop?.(); } this.decorations = []; this.lot = null; }
  /** Las obras en su sitio del prado, todas sus fases a la vez y ninguna a la vista. */
  furnish() {
    if (!this.kit || !this.info || Object.keys(this.sites).length) return; const { works, set } = this.info.meadow;
    for (const [id, { s = 1 }] of Object.entries(works)) {
      const at = this.fx.anchor[`site_${id}_look`]; if (!at) continue; const root = new THREE.Group(), site = this.sites[id] = { root, at: at.clone().setY(0), size: s, phases: {}, moving: [], k: 1 }; root.position.copy(site.at); root.scale.setScalar(s); root.visible = false; this.meadow.add(root);
      for (const n of [1, 2, 3]) { const node = id === 'ducks' || id === 'deck' ? card(`site_${id}_${n}`) : this.rooted(`site_${id}_${n}`); if (!node) continue; node.visible = false; site.phases[n] = node; root.add(node); }
      if (site.phases[3] && id !== 'ducks') { site.foot = this.ground?.anchor(root, { phases: () => site.phases, blob: [Math.min(1, site.phases[3].wide * .46), undefined, .30] }); }
      for (const [name, kind, seed, x, y, z] of MOVING[id] || []) { const node = kind === 'spin' ? this.rooted(name) : card(name); if (!node) continue; node.position.set(x, y, z); node.home = node.position.clone(); node.visible = false; root.add(node); site.moving.push({ node, kind, seed }); }
    }
    // Lo que el prado trae puesto: la tienda, la tumbona y el carrito de flores de Codex.
    const lot = this.lot = {}; for (const [kind, x, z] of set) picture(kind, { tent: 1.5, deck_chair: .95, flower_cart: 1.1 }[kind] ?? 1).then(mesh => { if (!mesh || this.lot !== lot) return mesh?.drop(); mesh.position.set(x, 0, z); this.meadow.add(mesh); mesh.foot = this.ground?.anchor(mesh, { blob: [{ tent: .74, deck_chair: .4, flower_cart: .5 }[kind] ?? .5, undefined, .30] }); this.decorations.push(mesh); }).catch(error => console.error(error));
  }

  /** Lo que se ha sacado del baúl: cada pieza en su sitio del prado. `pieces`: sitio → pieza. */
  putOut(pieces, info) { this.outside = pieces; this.sizes = info; this.arrange(); }
  arrange() {
    const { outside, out } = this, from = this.fx.anchor.site_arch_look; if (!outside || !from || !this.info) return;
    SPOTS.forEach(([dx, dz], n) => {
      const kind = outside[n] ?? null, now = out[n]; if ((now?.kind ?? null) === kind) return; const fresh = !!this.settled;
      if (now) { this.ground?.release(now.mesh?.foot); now.mesh?.removeFromParent(); now.mesh?.drop(); delete out[n]; } this.changed = true; if (!kind) return;
      const one = out[n] = { kind, mesh: null, x: from.x + dx, z: from.z + dz }, size = this.sizes[kind]; picture(kind, size ? .155 * (size.w + size.d) : 1).then(mesh => {
        if (!mesh || out[n] !== one) return mesh?.drop(); one.mesh = mesh; mesh.position.set(one.x, 0, one.z); this.meadow.add(mesh); mesh.foot = this.ground?.anchor(mesh, { blob: [mesh.userData.frame.wide * .4, undefined, .3] });
        if (fresh) { this.fx.dust(one.x, .1, one.z, 8, '#f0e2c8'); this.fx.sparkles(one.x, .6, one.z, 12, .6); } this.changed = true;
      }).catch(error => console.error(error));
    }); this.settled = true;
  }
  clearOut() { for (const one of Object.values(this.out)) { this.ground?.release(one.mesh?.foot); one.mesh?.removeFromParent(); one.mesh?.drop(); } this.out = {}; this.settled = false; }

  // ---------- Lo que manda el motor ----------
  /** Al cambiar de parcela sin cambiar de bioma, nada de lo que aparece es nuevo: ni polvo ni destellos. */
  forget() { for (const site of Object.values(this.sites)) site.phase = undefined; for (const bed of this.beds) { this.uproot(bed); bed.key = null; bed.stage = null; } this.keys = {}; }
  /** Con el laúd toca las canciones que ha aprendido de las ranas; si aún no sabe ninguna, prueba notas. */
  melody(dt) {
    if (!this.songs?.length) { if (this.often('pluck', 2.5, dt)) this.fx.cue('pluck' + Math.floor(rand(0, 5))); return; }
    const tune = this.tune ??= { notes: any(this.songs).notes, at: -.4, next: 0 }; tune.at += dt;
    while (tune.next < tune.notes.length && tune.notes[tune.next][1] - tune.notes[0][1] <= tune.at) this.fx.cue('pluck' + tune.notes[tune.next++][0]);
    if (tune.next >= tune.notes.length && tune.at > tune.notes.at(-1)[1] - tune.notes[0][1] + 1.6) this.tune = null;
  }
  sync(life) { this.life = life || null; this.refresh(); }
  refresh() {
    const { life } = this; if (!life) { return; }
    for (const plot of life.plots) { const bed = this.beds[plot.index]; if (bed) this.plant(bed, plot); }
    for (const bed of this.beds.slice(life.plots.length)) this.overgrow(bed);
    for (const project of life.projects) this.build(project);
    const wall = this.sites.gallery, hung = life.artworks.slice(-3).reverse(), key = hung.map(a => a.number).join(), open = life.projects.find(p => p.id === 'gallery')?.phase === 3;
    if (wall && this.keys?.gallery !== key + open) { this.keys.gallery = key + open; (wall.art || []).forEach(m => { m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); }); wall.art = open ? hung.map((art, i) => this.canvas(art, FRAMES[i], wall)) : []; }
  }
  /** Lienzo con un cuadro suyo, colgado en la galería. */
  canvas(art, [x, y, w, h], wall) {
    const canvas = document.createElement('canvas'); paintArt(canvas, art, { size: 128, skin: this.skin });
    const map = new THREE.CanvasTexture(canvas), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false })); map.colorSpace = THREE.SRGBColorSpace; mesh.position.set(x, y, .05); wall.root.add(mesh); return mesh;
  }
  build(project) {
    const site = this.sites[project.id]; if (!site) return;
    const phase = project.phase, before = site.phase; if (before === phase) return;
    site.phase = phase; site.root.visible = phase > 0;
    for (const [n, node] of Object.entries(site.phases)) node.visible = Number(n) === phase;
    for (const item of site.moving) item.node.visible = phase === 3;
    if (before !== undefined && phase > before) { const { at } = site; site.pop = 1; this.fx.dust(at.x, .1, at.z, 10, '#f0e2c8'); this.fx.sparkles(at.x, .6, at.z, phase === 3 ? 30 : 10, .6); }
    this.changed = true;
  }
  plant(bed, plot) {
    const wet = plot.moisture; bed.wet = wet; bed.plot = plot; bed.shut = false; bed.wild.visible = false;
    const step = plot.stage === 'ripe' ? 9 : Math.floor((plot.progress || 0) * 24) / 24, key = [plot.crop, plot.stage, step, plot.weeds, !!this.kit, plot.fed].join();
    if (bed.key === key || !this.kit) return;
    const grew = bed.stage && bed.stage !== plot.stage && plot.crop, had = !!bed.plants; bed.key = key; bed.stage = plot.stage; this.uproot(bed);
    const parts = this.parts(plot);
    if (!parts.length) { this.changed = true; return; }
    bed.plants = this.merge(parts, bed); bed.plants.visible = this.working !== plot.index; this.plots.add(bed.plants); this.settle(bed, parts);
    if (grew || had !== !!plot.crop) { bed.pop = 1; if (grew) this.fx.sparkles(bed.at.x, .4, bed.at.z, 8, .45, ['#d6f29a', '#fff6c2']); }
    this.changed = true;
  }
  /** Un bancal que aún no se ha abierto: se lo ha comido la hierba. */
  overgrow(bed) {
    bed.plot = null; bed.wet = 0; bed.shut = true; if (bed.key === 'shut' || !this.kit) return; bed.key = 'shut'; bed.stage = null; this.uproot(bed); bed.wild.visible = true; bed.wild.material.opacity = .5;
    const parts = []; for (let i = 0; i < 16; i++) { const n = bed.index * 70 + i * 17; parts.push(['bit_weed_' + [0, 3, 1, 0, 2, 3, 0][n % 7], -.6 + 1.2 * (i % 4 + .2 + .6 * seeded(n)) / 4, 0, -.36 + .74 * (Math.floor(i / 4) + .2 + .6 * seeded(n + 1)) / 4, seeded(n + 2) * 6, .55 + .5 * seeded(n + 3)]); }
    bed.plants = this.merge(parts, bed); this.plots.add(bed.plants); this.settle(bed, parts); this.changed = true;
  }
  /** Dónde va cada mata de un cultivo, en medidas del bancal. */
  spots(crop) { const [cols, rows] = GRIDS[crop] || [3, 2], out = []; for (let b = 0; b < rows; b++) for (let a = 0; a < cols; a++) out.push([-.56 + 1.12 * (a + .5) / cols, ROWS[rows][b]]); return out; }
  /** Matas y malas hierbas de un bancal: [pieza, x, y, z, giro, tamaño]. */
  parts(plot) {
    const parts = [];
    if (plot.crop) {
      const name = plot.stage === 'sprout' ? 'bit_sprout' : `crop_${plot.crop}_${plot.stage}`, span = { sprout: [0, .12], young: [.12, .5], grown: [.5, 1] }[plot.stage], k = span ? Math.min(1, Math.max(0, (plot.progress - span[0]) / (span[1] - span[0]))) : 1, size = plot.stage === 'ripe' ? 1 : .66 + .34 * k;
      this.spots(plot.crop).forEach(([x, z], i) => { const n = plot.index * 40 + i * 7; parts.push([name, x + (seeded(n) - .5) * .03, 0, z + (seeded(n + 1) - .5) * .02, seeded(n + 2) * 6.28, size * (.9 + .2 * seeded(n + 3))]); });
    }
    // Sin cavar, la tierra es una costra seca que hay que romper.
    if (plot.stage === 'bare') for (let i = 0; i < 12; i++) { const n = plot.index * 60 + i * 13; parts.push(['kit_crust_' + n % 3, -.56 + 1.12 * (i % 4 + .5) / 4, 0, ROWS[3][Math.floor(i / 4)] + (seeded(n) - .5) * .015, 0, .80 + .06 * seeded(n + 2)]); }
    const weeds = plot.weeds ? 6 : plot.stage === 'bare' ? 3 : 0;
    for (let i = 0; i < weeds; i++) { const n = plot.index * 50 + i * 11; parts.push(['bit_weed_' + [0, 3, 1, 0, 2, 3, 0][n % 7], -.5 + 1. * ((i % 3) + .5 + (seeded(n) - .5) * .5) / 3 + (i > 2 ? .1 : -.05), 0, plot.weeds ? [-.14, .42][i > 2 ? 1 : 0] + (seeded(n + 4) - .5) * .06 : -.3 + .66 * seeded(n + 4), (seeded(n + 1) - .5) * .8, .6 + .3 * seeded(n + 2)]); }
    return parts;
  }
  /** Cada mata, apoyada en su tierra. */
  settle(bed, parts) { const p = new THREE.Vector3(); bed.foot = this.ground?.anchor(bed.plants, { body: false, soil: 0, feet: parts.filter(([name]) => !name.startsWith('kit_crust')).map(([, x, , z, , size]) => { bed.point(x, z, 0, p); return [p.x, p.z + .01, .085 * size * bed.k, .042 * size * bed.k]; }), strength: .85, cast: !parts.every(([name]) => name.startsWith('kit_crust')) }); }
  /** Vuelve a poner el bancal como lo tiene el motor, tras trabajarlo con el dedo. */
  replant(i) { const bed = this.beds[i], plot = this.life?.plots[i]; if (!bed || !plot) return; bed.key = null; this.plant(bed, plot); }
  /** Une las matas de un bancal en una sola malla. Las de delante tapan a las de detrás. */
  merge(parts, bed) { const p = new THREE.Vector3(); return bunch(parts.map(([name, x, y, z, turn, size]) => { bed.point(x, z, y, p); return [name, p.x, p.y, p.z, turn, size * bed.k, name.startsWith('kit_crust') ? 0 : .035]; }), true); }

  // ---------- Lo que tiene entre manos ----------
  setJob(job) { if (job?.id !== this.job?.id || job?.what !== this.job?.what || job?.plot !== this.job?.plot) { this.begun = this.clock; this.heard = 0; if (this.canvasArt) this.canvasArt.done = -1; } this.job = job || null; }
  /** El muñeco de nieve que ha hecho: se queda donde lo levantó hasta que se derrite. */
  setSnowman(on) { this.snowy = on; }
  keepSnowman(dt) {
    const spot = this.snowSpot, at = spot && { x: spot[0], z: spot[2] }, doing = this.job?.id === 'snowman' && this.showing.name === 'snowman', want = this.snowy && !doing && !!at && !!this.kit;
    if (want && !this.snowman) { this.snowman = this.rooted('set_snowman'); if (this.snowman) { this.snowman.position.set(at.x, 0, at.z); this.snowman.foot = this.ground?.anchor(this.snowman, { blob: [.42 * SNOWMAN, undefined, .3 * SNOWMAN] }); this.snowman.k = 0; this.plots.add(this.snowman); } }
    if (!this.snowman) return;
    this.snowman.k = Math.max(0, Math.min(1, this.snowman.k + dt * (want ? 4 : -.6))); this.snowman.scale.set(1, Math.max(.01, this.snowman.k), 1).multiplyScalar(SNOWMAN * (.6 + .4 * this.snowman.k));
    if (!want && (this.snowman.k <= 0 || doing)) { this.ground?.release(this.snowman.foot); this.plots.remove(this.snowman); this.snowman = null; }
  }
  drop(who = null) { if (who) { who.tool?.removeFromParent(); who.tool = who.holding = null; } else if (this.held) { this.held.parent?.remove(this.held); this.held = null; this.holding = null; } }
  /** Pone la herramienta en la mano derecha; los malabares van por el aire. */
  hold(name, hand) {
    const want = name && name !== 'balls' && hand ? name : null;
    if (this.holding === want && this.held?.parent === hand) return;
    this.drop(); if (!want) return;
    this.held = this.piece('tool_' + want); if (!this.held) return;
    this.holding = want; this.held.scale.setScalar(.01); hand.add(this.held);
  }
  /** Lo que lleva en la mano otra criatura: `who` guarda su herramienta. */
  grip(who, want, hand, dt) {
    if (!want || !hand || who.holding !== want || who.tool?.parent !== hand) { this.drop(who); if (!want || !hand) return; who.tool = this.piece('tool_' + want); if (!who.tool) return; who.holding = want; who.tool.scale.setScalar(.01); hand.add(who.tool); }
    const s = who.tool.scale.x; who.tool.scale.setScalar(s + ((GRIP[want] || 1.4) - s) * Math.min(1, dt * 9));
  }
  often(key, rate, dt) { const v = (this.owed[key] || 0) + rate * dt, n = Math.floor(v); this.owed[key] = v - n; return Math.min(n, 8); }

  update(dt, { clip, time, length, working, hand, pet, night, still }) {
    this.clock += dt; const { fx, job } = this, busy = working && job && pet.visible, calm = still ? .4 : 1;
    this.hold(busy ? job.hold : null, hand);
    if (this.held) { const s = this.held.scale.x; this.held.scale.setScalar(s + ((GRIP[this.holding] || 1.4) - s) * Math.min(1, dt * 9)); }
    // La cometa tira del hilo: cabecea y se ladea con la racha.
    if (this.held && this.holding === 'kite') this.held.rotation.z = (.12 * Math.sin(this.clock * 1.3) + .12 * Math.sin(this.clock * 1.9 + 1)) * calm;
    this.stand(dt, busy); this.keepSnowman(dt);
    if (busy && this.kit) this.toil(dt, clip, time, length, pet, calm, night);
    this.juggle(busy && job.hold === 'balls' && clip === 'Strum', pet);
    // Huerto: la tierra se oscurece al regar, las matas nacen con un pequeño bote y lo maduro brilla de vez en cuando.
    for (const bed of this.beds) {
      const wet = (bed.wet || 0) * .55 + (bed.splash || 0) * .3; bed.splash = Math.max(0, (bed.splash || 0) - dt * .06);
      const damp = bed.damp.material; damp.opacity += (Math.min(.62, wet) - damp.opacity) * Math.min(1, dt * 1.5); bed.damp.visible = damp.opacity > .03;
      if (bed.pop > 0 && bed.plants) { bed.pop = Math.max(0, bed.pop - dt * 1.4); bed.plants.scale.set(1, 1 + .16 * Math.sin(bed.pop * 9) * bed.pop, 1); }
      if (bed.plot?.stage === 'ripe') for (let i = this.often('ripe' + bed.plot.index, 1.1 * calm, dt); i--;) fx.sprites.add('sparkle', bed.at.x + rand(-.55, .55), rand(.12, .6), bed.at.z + rand(-.35, .35), { vy: .12, size: rand(.08, .15), life: 1, color: any(['#fff3b0', '#ffffff']), pop: .3, fade: .6 });
      if (bed.plot?.crop && bed.plot.moisture <= 0 && bed.plot.stage !== 'ripe' && this.often('dry' + bed.plot.index, .25 * calm, dt)) fx.dust(bed.at.x + rand(-.4, .4), .03, bed.at.z, 1, '#e8cfa8');
    }
    this.animate(dt, night, calm);
  }
  /** Caballete y bloques: aparecen al llegar y se recogen al irse. */
  stand(dt, busy) {
    const want = busy && this.job.set && this.job.look ? this.job.set : null;
    if (want && this.showing.name !== want) { this.ground?.release(this.prop?.foot); this.prop?.parent?.remove(this.prop); this.prop = this.rooted('set_' + want); this.showing = { name: want, k: 0 }; if (this.prop) { const { look } = this.job; this.prop.position.set(look[0], 0, look[2]); this.group.add(this.prop); if (want !== 'puddle') this.prop.foot = this.ground?.anchor(this.prop, { blob: [this.prop.wide * .42, undefined, .28] }); if (want === 'easel') this.prop.add(this.easel()); } }
    if (!this.prop) return;
    this.showing.k = Math.max(0, Math.min(1, this.showing.k + dt * (want ? 2.6 : -2.2))); const k = this.showing.k; this.prop.scale.setScalar((this.showing.name === 'snowman' ? SNOWMAN : 1) * Math.max(.01, k * (1 + .25 * Math.sin(k * Math.PI))));
    if (!want && k <= 0) { this.ground?.release(this.prop.foot); this.prop.parent?.remove(this.prop); this.prop = null; this.showing = {}; }
    if (want === 'easel' && this.canvasArt && this.job.what) { const n = this.life?.artworks.length ? this.life.artworks[this.life.artworks.length - 1].number + 1 : 1, step = Math.min(24, Math.floor((this.clock - this.begun) / 1.6) + 1); if (this.canvasArt.done !== step) { this.canvasArt.done = step; paintArt(this.canvasArt.canvas, { number: n, seed: n * 7919, subject: this.job.what, skill: this.life?.crafts.find(c => c.id === 'art')?.level || 0 }, { size: 128, part: step / 24, skin: this.skin }); this.canvasArt.map.needsUpdate = true; } }
  }
  easel() {
    if (!this.canvasArt) { const canvas = document.createElement('canvas'), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.41, .35), new THREE.MeshBasicMaterial({ map, toneMapped: false })); mesh.position.set(0, .56, .07); mesh.rotation.x = -.12; this.canvasArt = { canvas, map, mesh, done: -1 }; }
    this.canvasArt.done = -1; return this.canvasArt.mesh;
  }
  juggle(on, pet) {
    if (on && !this.balls.length && this.kit) this.balls = [0, 1, 2].map(() => { const b = this.piece('bit_ball'); this.group.add(b); return b; });
    this.balls.forEach((b, i) => { b.visible = on; if (!on) return; const t = (this.clock * .85 + i / 3) % 1, side = Math.floor(this.clock * .85 + i / 3) % 2 ? 1 : -1, x = side * (.24 - .48 * t), c = Math.cos(pet.yaw), s = Math.sin(pet.yaw), f = .52; b.position.set(pet.x + x * c + f * s, pet.y + pet.height * .55 + 1.15 * 4 * t * (1 - t) * .75, pet.z - x * s + f * c); b.rotation.x += .12; if (t < (b.t || 0)) this.fx.cue('pat', .15); b.t = t; });
  }
  /** Un sonido que se repite cansa: suena entero al empezar la faena, se va apagando y luego solo asoma de vez en cuando. */
  murmur(name, loud = 1) {
    const n = this.heard = (this.heard || 0) + 1;
    if (n > 8 && n % 4) return;
    this.fx.cue(name, loud * Math.max(0, 1 - n / 7));
  }
  /** Salpicaduras, tierra, chispas, notas…: lo que levanta cada trabajo. */
  toil(dt, clip, time, length, pet, calm, night) {
    const { fx, job } = this, look = job.look ? { x: job.look[0], z: job.look[2] } : { x: pet.x + Math.sin(pet.yaw) * .5, z: pet.z + Math.cos(pet.yaw) * .5 }, beat = BEATS[clip], phase = length ? (time % length) / length : 0;
    const hit = beat && this.last < beat[0] && phase >= beat[0]; this.last = phase;
    const near = (k, y = 0) => [pet.x + (look.x - pet.x) * k, y, pet.z + (look.z - pet.z) * k], bed = job.plot != null ? this.beds[job.plot] : null, tip = this.tip ??= new THREE.Vector3();
    const [fx_, fz_] = fx.front(.42), at = [fx_, .04, fz_];
    if (clip === 'Water') {
      if (this.held) { this.held.getWorldPosition(tip); tip.x -= .30; tip.y = Math.max(.25, tip.y - .02); tip.z += .04; } else tip.set(fx_, .7, fz_);
      for (let i = this.often('pour', 46, dt); i--;) fx.sprites.add('drop', tip.x + rand(-.04, .04), tip.y, tip.z + rand(-.04, .04), { vx: -rand(.1, .4), vz: rand(-.05, .2), vy: rand(-.2, .1), gravity: 5, size: rand(.045, .08), life: 1.2, floor: .02, color: any(['#9ad8f7', '#d2f1ff']), land: p => { if (Math.random() < .25) fx.rings.add(p.x, .02, p.z, rand(.05, .1), .4); } });
      if (bed) bed.splash = Math.min(1, (bed.splash || 0) + dt * .3); if (this.often('trickle', .9, dt)) this.murmur('drip');
    } else if (hit && beat[1] === 'dirt') { for (let i = 0; i < 12; i++) fx.sprites.add('crumb', at[0] + rand(-.12, .12), at[1], at[2] + rand(-.1, .1), { vx: rand(-.7, .7), vz: rand(-.7, .7), vy: rand(.8, 2), gravity: 6.5, size: rand(.035, .08), life: 1.1, floor: at[1] - .02, spin: rand(-6, 6), color: any(['#8d5a3c', '#a86f4a', '#6f4430']) }); fx.dust(at[0], at[1], at[2], 2, '#d8b48c'); this.murmur(job.id === 'sow' ? 'seeds' : 'dig'); }
    else if (hit && beat[1] === 'knock') { for (let i = 0; i < 5; i++) fx.sprites.add('star', at[0] + rand(-.05, .05), pet.height * .5, at[2], { vx: rand(-.8, .8), vz: rand(-.8, .8), vy: rand(.3, 1.2), gravity: 3, size: rand(.05, .1), life: .5, color: any(['#ffe48a', '#ffffff']) }); this.murmur('knock', .5); }
    else if (hit && beat[1] === 'rustle') { for (let i = 0; i < 4; i++) fx.sprites.add(job.id === 'flowers' ? 'petal' : 'leaf', at[0] + rand(-.12, .12), pet.y + at[1] + .1, at[2] + rand(-.12, .12), { vx: rand(-.4, .4), vz: rand(-.4, .4), vy: rand(.5, 1.2), gravity: 2.4, drag: 1, size: rand(.06, .1), life: 1.1, spin: rand(-4, 4), color: job.id === 'flowers' ? any(['#ffb7c8', '#ffe28a', '#ffffff']) : any(['#8fce5e', '#6fa648', '#c9e58a']) }); this.murmur('rustle'); }
    else if (hit && beat[1] === 'brush') { fx.dust(at[0], pet.y, at[2], 3, job.id === 'dust' ? '#ffffff' : '#f3e4c8'); this.murmur('brush'); }
    else if (hit && beat[1] === 'swish') { this.murmur('swish'); if (job.id === 'birds') for (let i = 0; i < 9; i++) fx.sprites.add('crumb', fx_, pet.height * .8, fz_, { vx: Math.sin(pet.yaw) * rand(.4, 1.6) + rand(-.4, .4), vz: Math.cos(pet.yaw) * rand(.4, 1.6) + rand(-.4, .4), vy: rand(.6, 1.6), gravity: 5, size: rand(.025, .045), life: 2.4, floor: .03, land: p => { p.vx = p.vy = p.vz = p.gravity = 0; p.y = .03; }, color: any(['#f0d27a', '#c99a52']) }); else fx.sparkles(fx_, pet.height, fz_, 3, .25); }
    if (clip === 'Stir') { for (let i = this.often('steam', 3.4 * calm, dt); i--;) fx.steam(look.x + rand(-.1, .1), 1.02, look.z + rand(-.05, .05), .3); if (this.often('bubbling', .8, dt)) this.murmur('simmer'); if (this.often('scent', .7 * calm, dt)) fx.sprites.add(any(['heart', 'sparkle']), look.x, 1.1, look.z, { vy: .4, size: .12, life: 1.4, sway: .2, color: '#ffc08a' }); }
    if (clip === 'Paint' && this.prop) for (let i = this.often('dab', 2.2, dt); i--;) fx.sprites.add('glow', look.x + rand(-.18, .18), rand(.5, .75), look.z + .05, { vy: -.05, size: rand(.05, .09), life: .7, color: any(['#ff7a6b', '#ffc94d', '#5bb7e8', '#7cc46a']) });
    if (clip === 'Strum' && job.hold === 'lute') { for (let i = this.often('tune', 2.1, dt); i--;) fx.notes(pet.top.x, pet.top.y, pet.top.z); this.melody(dt); } else this.tune = null;
    if (clip === 'Fish' && this.held && job.hold === 'rod') { this.held.getWorldPosition(tip); tip.x += .1; tip.y = .05; tip.z += .4; for (let i = this.often('float', 1.3, dt); i--;) fx.rings.add(tip.x, Math.max(.05, Math.min(.14, tip.y)), tip.z, rand(.12, .2), 1.2); if (phase > .62 && phase < .7 && this.often('bite', 14, dt)) fx.drops(tip.x, .14, tip.z, 4, 1.3, .1); }
    if (clip === 'Tinker' && job.id === 'write') for (let i = this.often('words', 1.1, dt); i--;) fx.sprites.add(any(['star', 'heart', 'swirl']), fx_, pet.y + pet.height * .5, fz_, { vy: .35, size: .09, life: 1.3, sway: .25, color: any(['#8fb7f0', '#ffd65c', '#ff9aa8']) });
    if (clip === 'Sip' && job.hold === 'wand' && phase > .3 && phase < .62) for (let i = this.often('blow', 9, dt); i--;) { fx.bubble(fx_ + rand(-.05, .05), pet.y + pet.height * .72, fz_, 1.1); if (Math.random() < .2) fx.cue('pop'); }
    if (clip === 'Sip' && job.hold === 'cup') { if (this.held) this.held.getWorldPosition(tip); for (let i = this.often('tea', 2.2 * calm, dt); i--;) fx.sprites.add('puff', tip.x, tip.y + .12, tip.z, { vy: .22, size: .12, grow: 1.9, life: 1.2, alpha: .35, sway: .08, pop: .3, fade: .7 }); }
    if (clip === 'Gaze' && !['flakes', 'rainbow'].includes(job.id)) for (let i = this.often('stars', night ? 1.6 : .6, dt); i--;) fx.sprites.add('star', pet.x + rand(-1.4, 1.4), pet.height + rand(.8, 2), pet.z + rand(-.6, 1.2), { size: rand(.07, .15), life: 1.6, spin: .6, color: any(['#fff2b8', '#cfe0ff']), pop: .4, fade: .6 });
    // Jugar con el tiempo: cada salto cae en el charco o en el montón de hojas.
    if (hit && beat[1] === 'land') { if (job.id === 'puddles') { fx.drops(pet.x, .06, pet.z, 26, 2.3, .02); for (let i = 0; i < 4; i++) fx.rings.add(pet.x + rand(-.15, .15), .035, pet.z + rand(-.1, .1), rand(.2, .45), rand(.6, 1)); fx.cue('splash', .5); }
      else if (job.id === 'leafpile') { for (let i = 0; i < 22; i++) fx.sprites.add('leaf', pet.x + rand(-.35, .35), rand(.1, .3), pet.z + rand(-.25, .25), { vx: rand(-1.1, 1.1), vz: rand(-.9, .9), vy: rand(1, 2.4), gravity: 2.3, drag: 1.3, size: rand(.08, .14), life: rand(1.4, 2.2), spin: rand(-5, 5), sway: .3, floor: .04, color: any(['#d98a3d', '#c9542f', '#e6b04c', '#a8502c']) }); this.murmur('rustle', 1.4); } }
    if (job.id === 'flakes' && clip === 'Jump' && this.often('catch', 3, dt)) fx.sprites.add('flake', pet.x + rand(-.4, .4), pet.height + rand(.1, .5), pet.z + .2, { vy: -.15, size: rand(.1, .16), life: 1.4, spin: 1, sway: .2, color: '#ffffff' });
    if (job.id === 'rainbow' && this.often('hue', 1.6 * calm, dt)) fx.sprites.add('glow', pet.x + rand(-1, 1), pet.height + rand(.3, 1.2), pet.z + rand(-.4, .8), { vy: .08, size: rand(.05, .1), life: 1.8, sway: .15, color: any(['#ff9aa8', '#ffd65c', '#9fd8b4', '#9cc9f0', '#c9b0ec']), pop: .4, fade: .6 });
    if (clip === 'Read' && this.often('page', .24, dt)) this.murmur('page');
  }
  /** Aspas, patos, abejas y luces de lo ya construido. */
  animate(dt, night, calm) {
    const t = this.clock;
    for (const [id, site] of Object.entries(this.sites)) {
      if (site.pop > 0) { site.pop = Math.max(0, site.pop - dt * 1.2); site.root.scale.set(site.size, site.size * (1 + .14 * Math.sin(site.pop * 10) * site.pop), site.size); }
      if (site.phase !== 3) continue;
      for (const { node, kind, seed } of site.moving) {
        const { home } = node;
        if (kind === 'spin') node.rotation.z = -t * .7 - .35 * Math.sin(t * .3);
        else if (kind === 'swim') { const a = t * .13 + seed * 1.65, [, , rx, rz] = this.info.meadow.pond, k = 1 / site.size, x = Math.sin(a) * rx * .58, z = Math.sin(a * 2 + seed) * rz * .42; node.position.set(x * k, .012 * Math.sin(t * 2.1 + seed * 1.3), z * k); const way = Math.cos(a) >= 0 ? 1 : -1; node.scale.x += (way - node.scale.x) * Math.min(1, dt * 6); if (Math.abs(node.scale.x) < .05) node.scale.x = .05 * way; if (this.often('wake' + seed, .8 * calm, dt)) this.fx.rings.add(site.at.x + x, .02, site.at.z + z, .22, 1.4); }
        else if (kind === 'bees') { const q = t * (1.1 + seed * .13) + seed * 1.9, r = .3 + .22 * Math.sin(t * .4 + seed * 2); node.visible = !night; node.position.set(home.x + Math.cos(q) * r, home.y + .12 * Math.sin(q * 1.7) + .08 * seed / 3, home.z + Math.sin(q) * r * .8); node.scale.x = Math.sin(q) > 0 ? 1 : -1; }
      }
      if (id === 'mushrooms' && night && this.often('spores', 1.3 * calm, dt)) this.fx.sprites.add('glow', site.at.x + rand(-.4, .4), rand(.2, .5), site.at.z + rand(-.3, .3), { vy: .1, size: rand(.05, .1), life: 2.4, sway: .15, color: '#ffd9a0', pop: .5, fade: .6 });
      if (id === 'lanterns' && night && this.often('lantern', 1.2 * calm, dt)) this.fx.sprites.add('glow', site.at.x + rand(-.5, .5), rand(.4, .8), site.at.z, { vy: .05, size: rand(.12, .22), life: 2.2, sway: .08, color: '#ffc46a', alpha: .7, pop: .6, fade: .6 });
    }
  }
  /** Bancal u obra bajo el dedo. */
  hit(ray) {
    const point = new THREE.Vector3(), out = [];
    this.beds.forEach((bed, i) => { const box = new THREE.Box3(new THREE.Vector3(bed.at.x - bed.wide * .56, 0, bed.at.z - bed.deep * .55), new THREE.Vector3(bed.at.x + bed.wide * .56, .4, bed.at.z + bed.deep * .55)); if (ray.intersectBox(box, point)) out.push({ far: point.distanceTo(ray.origin), target: (bed.shut ? 'shut:' : 'plot:') + i }); });
    for (const [id, site] of Object.entries(this.sites)) { const p = site.phase && site.at; if (p && ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(p.x, .5, p.z), .5), point)) out.push({ far: point.distanceTo(ray.origin), target: 'site:' + id }); }
    return out.sort((a, b) => a.far - b.far)[0] || null;
  }
}
