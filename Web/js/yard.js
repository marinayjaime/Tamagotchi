// El huerto que crece, las obras del jardín y lo que la criatura lleva en la mano mientras trabaja.
// Qué hay plantado, qué fase tiene cada obra y qué está haciendo lo decide el motor; aquí solo se pone en escena.
import * as THREE from '../vendor/three.module.min.js';
import { outline } from './paint.js';
import { looseMaterial, heldMaterial } from './world.js';
import { paintArt } from './atelier.js';

const SPAN = 24, rand = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];
const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const ROWS = { 1: [.02], 2: [-.3, .32], 3: [-.3, .02, .34] };
/** Lo que se ve al soltar cada golpe: [instante del ciclo de 0 a 1, qué]. */
const BEATS = { Dig: [.56, 'dirt'], Hammer: [.6, 'knock'], Pick: [.25, 'rustle'], Sweep: [.5, 'brush'], Swing: [.4, 'swish'], Jump: [.7, 'land'] };
/** Tamaño en la mano: tienen manitas cortas y lo que llevan debe leerse de lejos. */
export const GRIP = { brush: 1.8, quill: 1.8, needles: 1.7, spoon: 1.7, wand: 1.6, cup: 1.7, pouch: 1.6, broom: 1.3, rod: 1.15, lute: 1.05, kite: 2 };
/** Cuadros de la galería (mismas medidas que en ArtStudio/life.py). */
const FRAMES = [[0, .6, .27, .36], [-.285, .59, .22, .3], [.285, .59, .22, .3]];

export class Yard {
  constructor(scene, uniforms, fx) {
    this.scene = scene; this.fx = fx; this.group = new THREE.Group(); scene.add(this.group);
    this.material = looseMaterial(uniforms); this.dry = heldMaterial(uniforms); this.ink = outline(.009);
    this.kit = null; this.beds = []; this.sites = {}; this.life = null; this.job = null; this.held = null; this.prop = null; this.balls = [];
    this.soil = new THREE.MeshBasicMaterial({ color: '#3c1f14', transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
    this.clock = 0; this.owed = {}; this.last = 0; this.skin = null; this.showing = {};
  }
  /** Herramientas, cultivos y piezas sueltas: un solo archivo para todos los hogares. */
  async load(loader, buffer) {
    const gltf = await loader.parseAsync(buffer, ''), kit = {};
    gltf.scene.traverse(node => { if (node.isMesh) kit[node.name] = { geometry: node.geometry, grid: node.userData.grid }; });
    this.kit = kit; this.keys = {}; this.refresh();
  }
  /** Los platos, para la mesa. */
  async loadDishes(loader, buffer) {
    const gltf = await loader.parseAsync(buffer, ''), dishes = {}; gltf.scene.traverse(node => { if (node.isMesh) dishes[node.name] = { geometry: node.geometry }; }); this.fx.dishes = dishes;
  }
  piece(name, thick = true) {
    const item = this.kit?.[name]; if (!item) return null;
    const mesh = new THREE.Mesh(item.geometry, this.dry); mesh.scale.setScalar(SPAN * (name === 'set_snowman' ? 1.18 : 1)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    if (thick) mesh.add(new THREE.Mesh(item.geometry, this.ink));
    const holder = new THREE.Group(); holder.add(mesh); return holder;
  }

  setWorld(root) {
    this.clearBeds(); this.sites = {}; this.keys = {}; this.setJob(null);
    const nodes = {}; root.traverse(node => { if (node.isMesh && node.name.startsWith('site_')) nodes[node.name.slice(5)] = node; });
    for (const [name, node] of Object.entries(nodes)) {
      const [, id, part] = name.match(/^([a-z]+)_(.+)$/), site = this.sites[id] ??= { phases: {}, moving: [] };
      node.visible = false; node.home = node.position.clone();
      if (/^\d$/.test(part)) site.phases[part] = node; else site.moving.push({ node, kind: part.split('_')[0], seed: Number(part.split('_')[1]) });
    }
    for (const site of Object.values(this.sites)) { const cut = site.phases[2]?.userData.cut, whole = site.phases[3]; if (cut?.[1] && whole) { site.half = this.cut(whole, cut); root.add(site.half); site.half.visible = false; } }
    this.beds = [1, 2, 3].map(i => this.fx.anchor[`garden_bed_${i}_look`]).map(at => ({ at, rows: ROWS[3].map(z => { const m = new THREE.Mesh(this.mound ??= new THREE.SphereGeometry(1, 18, 8), this.soil.clone()); m.scale.set(.672, .06, .112); m.position.set(at.x, .2, at.z + z); m.visible = false; this.group.add(m); return m; }), plants: null })).filter(bed => bed.at);
    this.refresh();
  }
  /** La obra a medias: la misma malla sin lo que queda por encima del corte. */
  cut(whole, [axis, limit]) {
    const g = whole.geometry, p = g.attributes.position, index = g.index.array, keep = [], get = axis ? i => p.getY(i) : i => p.getX(i), edge = limit / whole.scale.x;
    for (let i = 0; i < index.length; i += 3) if ((get(index[i]) + get(index[i + 1]) + get(index[i + 2])) / 3 < edge) keep.push(index[i], index[i + 1], index[i + 2]);
    const half = new THREE.BufferGeometry(); for (const [name, value] of Object.entries(g.attributes)) half.setAttribute(name, value); half.setIndex(keep);
    const mesh = new THREE.Mesh(half, whole.material); mesh.position.copy(whole.position); mesh.scale.copy(whole.scale); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'half'; const line = new THREE.Mesh(half, this.ink); line.name = 'ink'; mesh.add(line); return mesh;
  }
  clearBeds() { for (const bed of this.beds) { bed.rows.forEach(m => { this.group.remove(m); m.material.dispose(); }); this.uproot(bed); } this.beds = []; }
  uproot(bed) { if (!bed.plants) return; this.group.remove(bed.plants); bed.plants.geometry.dispose(); bed.plants = null; }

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
    for (const project of life.projects) this.build(project);
    const wall = this.sites.gallery, hung = life.artworks.slice(-3).reverse(), key = hung.map(a => a.number).join(), open = life.projects.find(p => p.id === 'gallery')?.phase === 3;
    if (wall && this.keys?.gallery !== key + open) { this.keys.gallery = key + open; (wall.art || []).forEach(m => { this.group.remove(m); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); }); wall.art = open ? hung.map((art, i) => this.canvas(art, FRAMES[i], wall.phases[3].position)) : []; }
  }
  /** Lienzo con un cuadro suyo, colgado en la galería. */
  canvas(art, [x, y, w, h], at) {
    const canvas = document.createElement('canvas'); paintArt(canvas, art, { size: 128, skin: this.skin });
    const map = new THREE.CanvasTexture(canvas), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false })); map.colorSpace = THREE.SRGBColorSpace; mesh.position.set(at.x + x, at.y + y, at.z + .037); this.group.add(mesh); return mesh;
  }
  build(project) {
    const site = this.sites[project.id]; if (!site) return;
    const phase = project.phase, before = site.phase; if (before === phase) return;
    site.phase = phase;
    for (const [n, node] of Object.entries(site.phases)) node.visible = Number(n) === phase;
    if (site.half) site.half.visible = phase === 2;
    for (const item of site.moving) item.node.visible = phase === 3;
    if (before !== undefined && phase > before) { const at = site.phases[phase].position; site.pop = 1; this.fx.dust(at.x, .1, at.z, 10, '#f0e2c8'); this.fx.sparkles(at.x, .6, at.z, phase === 3 ? 30 : 10, .6); }
    this.changed = true;
  }
  plant(bed, plot) {
    const wet = plot.moisture; bed.wet = wet; bed.plot = plot;
    const step = plot.stage === 'ripe' ? 9 : Math.floor((plot.progress || 0) * 24) / 24, key = [plot.crop, plot.stage, step, plot.weeds, !!this.kit, plot.fed].join();
    if (bed.key === key || !this.kit) return;
    const grew = bed.stage && bed.stage !== plot.stage && plot.crop, had = !!bed.plants; bed.key = key; bed.stage = plot.stage; this.uproot(bed);
    const parts = this.parts(plot);
    if (!parts.length) { this.changed = true; return; }
    bed.plants = this.merge(parts, bed.at); bed.plants.visible = this.working !== plot.index; this.group.add(bed.plants);
    if (grew || had !== !!plot.crop) { bed.pop = 1; if (grew) this.fx.sparkles(bed.at.x, .55, bed.at.z, 8, .45, ['#d6f29a', '#fff6c2']); }
    this.changed = true;
  }
  /** Dónde va cada mata de un cultivo, en medidas del bancal. */
  spots(crop) { const [cols, rows] = this.kit[`crop_${crop}_ripe`].grid, out = []; for (let b = 0; b < rows; b++) for (let a = 0; a < cols; a++) out.push([-.56 + 1.12 * (a + .5) / cols, ROWS[rows][b]]); return out; }
  /** Matas y malas hierbas de un bancal: [pieza, x, y, z, giro, tamaño]. */
  parts(plot) {
    const parts = [];
    if (plot.crop) {
      const name = plot.stage === 'sprout' ? 'bit_sprout' : `crop_${plot.crop}_${plot.stage}`, span = { sprout: [0, .12], young: [.12, .5], grown: [.5, 1] }[plot.stage], k = span ? Math.min(1, Math.max(0, (plot.progress - span[0]) / (span[1] - span[0]))) : 1, size = plot.stage === 'ripe' ? 1 : .66 + .34 * k;
      this.spots(plot.crop).forEach(([x, z], i) => { const n = plot.index * 40 + i * 7; parts.push([name, x + (seeded(n) - .5) * .03, .245, z + (seeded(n + 1) - .5) * .02, seeded(n + 2) * 6.28, size * (.9 + .2 * seeded(n + 3))]); });
    }
    // Sin cavar, la tierra es una costra seca que hay que romper.
    if (plot.stage === 'bare') for (let i = 0; i < 12; i++) { const n = plot.index * 60 + i * 13; parts.push(['kit_crust', -.56 + 1.12 * (i % 4 + .5) / 4, .235, ROWS[3][Math.floor(i / 4)] + (seeded(n) - .5) * .015, (seeded(n + 1) - .5) * .12, .97 + .07 * seeded(n + 2)]); }
    const weeds = plot.weeds ? 6 : plot.stage === 'bare' ? 3 : 0;
    for (let i = 0; i < weeds; i++) { const n = plot.index * 50 + i * 11; parts.push(['bit_weed', -.5 + 1. * ((i % 3) + .5 + (seeded(n) - .5) * .5) / 3 + (i > 2 ? .1 : -.05), plot.weeds ? .2 : .25, plot.weeds ? [-.14, .42][i > 2 ? 1 : 0] + (seeded(n + 4) - .5) * .06 : -.3 + .66 * seeded(n + 4), (seeded(n + 1) - .5) * .8, .8 + .35 * seeded(n + 2)]); }
    return parts;
  }
  /** Vuelve a poner el bancal como lo tiene el motor, tras trabajarlo con el dedo. */
  replant(i) { const bed = this.beds[i], plot = this.life?.plots[i]; if (!bed || !plot) return; bed.key = null; this.plant(bed, plot); }
  /** Une las matas de un bancal en una sola malla, en coordenadas de la parcela, para que se aparten al pasar. */
  merge(parts, at) {
    let count = 0, tris = 0; for (const [name] of parts) { const g = this.kit[name].geometry; count += g.attributes.position.count; tris += g.index.count; }
    const v = new Float32Array(count * 3), n = new Float32Array(count * 3), sample = this.kit[parts[0][0]].geometry.attributes, colours = sample.color.itemSize, c = new Float32Array(count * colours), d = new Float32Array(count * 4), index = new Uint32Array(tris); let base = 0, face = 0;
    for (const [name, x, y, z, turn, size] of parts) {
      const g = this.kit[name].geometry, a = g.attributes, cos = Math.cos(turn), sin = Math.sin(turn);
      for (let i = 0; i < a.position.count; i++) {
        const j = (base + i) * 3, px = a.position.getX(i) * size, pz = a.position.getZ(i) * size, nx = a.normal.getX(i), nz = a.normal.getZ(i);
        v[j] = px * cos + pz * sin + (at.x + x) / SPAN; v[j + 1] = a.position.getY(i) * size + y / SPAN; v[j + 2] = pz * cos - px * sin + (at.z + z) / SPAN;
        n[j] = nx * cos + nz * sin; n[j + 1] = a.normal.getY(i); n[j + 2] = nz * cos - nx * sin;
        for (let k = 0; k < colours; k++) c[(base + i) * colours + k] = a.color.getComponent(i, k); for (let k = 0; k < 4; k++) d[(base + i) * 4 + k] = a._detail.getComponent(i, k);
      }
      for (let i = 0; i < g.index.count; i++) index[face++] = base + g.index.array[i];
      base += a.position.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, colours)); g.setAttribute('_detail', new THREE.BufferAttribute(d, 4)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2)); g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, this.material); mesh.scale.setScalar(SPAN); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.add(new THREE.Mesh(g, this.ink)); return mesh;
  }

  // ---------- Lo que tiene entre manos ----------
  setJob(job) { if (job?.id !== this.job?.id || job?.what !== this.job?.what || job?.plot !== this.job?.plot) { this.begun = this.clock; this.heard = 0; if (this.canvasArt) this.canvasArt.done = -1; } this.job = job || null; }
  /** El muñeco de nieve que ha hecho: se queda donde lo levantó hasta que se derrite. */
  setSnowman(on) { this.snowy = on; }
  keepSnowman(dt) {
    const photo = this.fx.anchor.photo, at = photo && { x: photo.x - .74, z: photo.z + .44 }, doing = this.job?.id === 'snowman' && this.showing.name === 'snowman', want = this.snowy && !doing && !!at && !!this.kit;
    if (want && !this.snowman) { this.snowman = this.piece('set_snowman'); if (this.snowman) { this.snowman.position.set(at.x, 0, at.z); this.snowman.rotation.y = .25; this.snowman.k = 0; this.group.add(this.snowman); } }
    if (!this.snowman) return;
    this.snowman.k = Math.max(0, Math.min(1, this.snowman.k + dt * (want ? 4 : -.6))); this.snowman.scale.set(1, Math.max(.01, this.snowman.k), 1).multiplyScalar(.6 + .4 * this.snowman.k);
    if (!want && (this.snowman.k <= 0 || doing)) { this.group.remove(this.snowman); this.snowman = null; }
  }
  drop() { if (this.held) { this.held.parent?.remove(this.held); this.held = null; this.holding = null; } }
  /** Pone la herramienta en la mano derecha; los malabares van por el aire. */
  hold(name, hand) {
    const want = name && name !== 'balls' && hand ? name : null;
    if (this.holding === want && this.held?.parent === hand) return;
    this.drop(); if (!want) return;
    this.held = this.piece('tool_' + want); if (!this.held) return;
    this.holding = want; this.held.scale.setScalar(.01); hand.add(this.held);
  }
  often(key, rate, dt) { const v = (this.owed[key] || 0) + rate * dt, n = Math.floor(v); this.owed[key] = v - n; return Math.min(n, 8); }

  update(dt, { clip, time, length, working, hand, pet, night, still }) {
    this.clock += dt; const { fx, job } = this, busy = working && job && pet.visible, calm = still ? .4 : 1;
    this.hold(busy ? job.hold : null, hand);
    if (this.held) { const s = this.held.scale.x; this.held.scale.setScalar(s + ((GRIP[this.holding] || 1.4) - s) * Math.min(1, dt * 9)); }
    // La cometa tira del hilo: cabecea y se ladea con la racha.
    if (this.held && this.holding === 'kite') this.held.rotation.set(-.5 + .14 * Math.sin(this.clock * 1.3) * calm, .3 * Math.sin(this.clock * .7) * calm, .2 * Math.sin(this.clock * 1.9 + 1) * calm);
    this.stand(dt, busy); this.keepSnowman(dt);
    if (busy && this.kit) this.toil(dt, clip, time, length, pet, calm, night);
    this.juggle(busy && job.hold === 'balls' && clip === 'Strum', pet);
    // Huerto: la tierra se oscurece al regar, las matas nacen con un pequeño bote y lo maduro brilla de vez en cuando.
    for (const bed of this.beds) {
      const wet = (bed.wet || 0) * .55 + (bed.splash || 0) * .3; bed.splash = Math.max(0, (bed.splash || 0) - dt * .06);
      for (const row of bed.rows) { row.material.opacity += (Math.min(.6, wet) - row.material.opacity) * Math.min(1, dt * 1.5); row.visible = row.material.opacity > .03; }
      if (bed.pop > 0 && bed.plants) { bed.pop = Math.max(0, bed.pop - dt * 1.4); const k = 1 + .16 * Math.sin(bed.pop * 9) * bed.pop; bed.plants.scale.set(SPAN, SPAN * k, SPAN); }
      if (bed.plot?.stage === 'ripe') for (let i = this.often('ripe' + bed.plot.index, 1.1 * calm, dt); i--;) fx.sprites.add('sparkle', bed.at.x + rand(-.55, .55), rand(.35, .8), bed.at.z + rand(-.35, .35), { vy: .12, size: rand(.08, .15), life: 1, color: any(['#fff3b0', '#ffffff']), pop: .3, fade: .6 });
      if (bed.plot?.crop && bed.plot.moisture <= 0 && bed.plot.stage !== 'ripe' && this.often('dry' + bed.plot.index, .25 * calm, dt)) fx.dust(bed.at.x + rand(-.4, .4), .25, bed.at.z, 1, '#e8cfa8');
    }
    this.animate(dt, night, calm);
  }
  /** Caballete y bloques: aparecen al llegar y se recogen al irse. */
  stand(dt, busy) {
    const want = busy && this.job.set && this.job.look ? this.job.set : null;
    if (want && this.showing.name !== want) { this.prop?.parent?.remove(this.prop); this.prop = this.piece('set_' + want); this.showing = { name: want, k: 0 }; if (this.prop) { const { look, stand } = this.job; this.prop.position.set(look[0], 0, look[2]); this.prop.rotation.y = Math.atan2(stand[0] - look[0], stand[2] - look[2]) * (want === 'easel' ? .5 : 1); this.group.add(this.prop); if (want === 'easel') this.prop.add(this.easel()); } }
    if (!this.prop) return;
    this.showing.k = Math.max(0, Math.min(1, this.showing.k + dt * (want ? 2.6 : -2.2))); const k = this.showing.k; this.prop.scale.setScalar(Math.max(.01, k * (1 + .25 * Math.sin(k * Math.PI))));
    if (!want && k <= 0) { this.prop.parent?.remove(this.prop); this.prop = null; this.showing = {}; }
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
    const [fx_, fz_] = fx.front(.42), at = bed ? [fx_, .26, fz_] : [fx_, .04, fz_];
    if (clip === 'Water') {
      if (this.held) this.held.localToWorld(tip.set(0, -.12, .38)); else tip.set(fx_, .7, fz_);
      for (let i = this.often('pour', 46, dt); i--;) fx.sprites.add('drop', tip.x + rand(-.04, .04), tip.y, tip.z + rand(-.04, .04), { vx: Math.sin(pet.yaw) * rand(.25, .55), vz: Math.cos(pet.yaw) * rand(.25, .55), vy: rand(-.2, .1), gravity: 5, size: rand(.045, .08), life: 1.2, floor: .24, color: any(['#9ad8f7', '#d2f1ff']), land: p => { if (Math.random() < .25) fx.rings.add(p.x, .27, p.z, rand(.05, .1), .4); } });
      if (bed) bed.splash = Math.min(1, (bed.splash || 0) + dt * .3); if (this.often('trickle', .9, dt)) this.murmur('drip');
    } else if (hit && beat[1] === 'dirt') { for (let i = 0; i < 12; i++) fx.sprites.add('crumb', at[0] + rand(-.12, .12), at[1], at[2] + rand(-.1, .1), { vx: rand(-.7, .7), vz: rand(-.7, .7), vy: rand(.8, 2), gravity: 6.5, size: rand(.035, .08), life: 1.1, floor: at[1] - .02, spin: rand(-6, 6), color: any(['#8d5a3c', '#a86f4a', '#6f4430']) }); fx.dust(at[0], at[1], at[2], 2, '#d8b48c'); this.murmur(job.id === 'sow' ? 'seeds' : 'dig'); }
    else if (hit && beat[1] === 'knock') { for (let i = 0; i < 5; i++) fx.sprites.add('star', at[0] + rand(-.05, .05), pet.height * .5, at[2], { vx: rand(-.8, .8), vz: rand(-.8, .8), vy: rand(.3, 1.2), gravity: 3, size: rand(.05, .1), life: .5, color: any(['#ffe48a', '#ffffff']) }); this.murmur('knock', .5); }
    else if (hit && beat[1] === 'rustle') { for (let i = 0; i < 4; i++) fx.sprites.add(job.id === 'flowers' ? 'petal' : 'leaf', at[0] + rand(-.12, .12), pet.y + at[1] + .1, at[2] + rand(-.12, .12), { vx: rand(-.4, .4), vz: rand(-.4, .4), vy: rand(.5, 1.2), gravity: 2.4, drag: 1, size: rand(.06, .1), life: 1.1, spin: rand(-4, 4), color: job.id === 'flowers' ? any(['#ffb7c8', '#ffe28a', '#ffffff']) : any(['#8fce5e', '#6fa648', '#c9e58a']) }); this.murmur('rustle'); }
    else if (hit && beat[1] === 'brush') { fx.dust(at[0], pet.y, at[2], 3, job.id === 'dust' ? '#ffffff' : '#f3e4c8'); this.murmur('brush'); }
    else if (hit && beat[1] === 'swish') { this.murmur('swish'); if (job.id === 'birds') for (let i = 0; i < 9; i++) fx.sprites.add('crumb', fx_, pet.height * .8, fz_, { vx: Math.sin(pet.yaw) * rand(.4, 1.6) + rand(-.4, .4), vz: Math.cos(pet.yaw) * rand(.4, 1.6) + rand(-.4, .4), vy: rand(.6, 1.6), gravity: 5, size: rand(.025, .045), life: 2.4, floor: .03, land: p => { p.vx = p.vy = p.vz = p.gravity = 0; p.y = .03; }, color: any(['#f0d27a', '#c99a52']) }); else fx.sparkles(fx_, pet.height, fz_, 3, .25); }
    if (clip === 'Stir') { for (let i = this.often('steam', 3.4 * calm, dt); i--;) fx.steam(look.x + rand(-.1, .1), 1.02, look.z + rand(-.05, .05), .3); if (this.often('bubbling', .8, dt)) this.murmur('simmer'); if (this.often('scent', .7 * calm, dt)) fx.sprites.add(any(['heart', 'sparkle']), look.x, 1.1, look.z, { vy: .4, size: .12, life: 1.4, sway: .2, color: '#ffc08a' }); }
    if (clip === 'Paint' && this.prop) for (let i = this.often('dab', 2.2, dt); i--;) fx.sprites.add('glow', look.x + rand(-.18, .18), rand(.5, .75), look.z + .05, { vy: -.05, size: rand(.05, .09), life: .7, color: any(['#ff7a6b', '#ffc94d', '#5bb7e8', '#7cc46a']) });
    if (clip === 'Strum' && job.hold === 'lute') { for (let i = this.often('tune', 2.1, dt); i--;) fx.notes(pet.top.x, pet.top.y, pet.top.z); this.melody(dt); } else this.tune = null;
    if (clip === 'Fish' && this.held && job.hold === 'rod') { this.held.localToWorld(tip.set(0, -.5, .8)); for (let i = this.often('float', 1.3, dt); i--;) fx.rings.add(tip.x, Math.max(.05, Math.min(.14, tip.y)), tip.z, rand(.12, .2), 1.2); if (phase > .62 && phase < .7 && this.often('bite', 14, dt)) fx.drops(tip.x, .14, tip.z, 4, 1.3, .1); }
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
    for (const [id, site] of Object.entries(this.sites)) {
      if (site.pop > 0) { site.pop = Math.max(0, site.pop - dt * 1.2); const node = site.phases[site.phase]; if (node) { node.scale.setScalar(SPAN); node.scale.y = SPAN * (1 + .14 * Math.sin(site.pop * 10) * site.pop); if (site.half) site.half.scale.copy(node.scale); } }
      if (site.phase !== 3) continue;
      for (const { node, kind, seed } of site.moving) {
        const t = this.clock, home = node.home;
        if (kind === 'spin') node.rotation.z = -t * .7 - .35 * Math.sin(t * .3);
        else if (kind === 'swim') { const a = .5 * Math.sin(t * .16) + .06 * Math.sin(t * .9 + seed); node.rotation.y = a; node.position.y = home.y + .012 * Math.sin(t * 2.1 + seed * 1.3); }
        else if (kind === 'bees') { const q = t * (1.1 + seed * .13) + seed * 1.9, r = .3 + .22 * Math.sin(t * .4 + seed * 2); node.visible = !night; node.position.set(home.x + Math.cos(q) * r, home.y + .12 * Math.sin(q * 1.7) + .08 * seed / 3, home.z + Math.sin(q) * r * .8); node.rotation.y = -q; }
      }
      if (id === 'mushrooms' && night && this.often('spores', 1.3 * calm, dt)) { const p = site.phases[3].position; this.fx.sprites.add('glow', p.x + rand(-.4, .4), rand(.2, .5), p.z + rand(-.3, .3), { vy: .1, size: rand(.05, .1), life: 2.4, sway: .15, color: '#ffd9a0', pop: .5, fade: .6 }); }
    }
  }
  /** Bancal u obra bajo el dedo. */
  hit(ray) {
    const point = new THREE.Vector3(), out = [];
    this.beds.forEach((bed, i) => { const box = new THREE.Box3(new THREE.Vector3(bed.at.x - .8, 0, bed.at.z - .6), new THREE.Vector3(bed.at.x + .8, .5, bed.at.z + .6)); if (ray.intersectBox(box, point)) out.push({ far: point.distanceTo(ray.origin), target: 'plot:' + i }); });
    for (const [id, site] of Object.entries(this.sites)) { const p = site.phase && site.phases[site.phase]?.position; if (p && ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(p.x, .5, p.z), .42), point)) out.push({ far: point.distanceTo(ray.origin), target: 'site:' + id }); }
    return out.sort((a, b) => a.far - b.far)[0] || null;
  }
}
