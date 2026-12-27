// Las faenas del huerto con el dedo: cavar, sembrar, regar, arrancar, abonar y cosechar.
// La cámara baja al bancal y cada golpe responde: se estira, salta, suena una nota más alta que la anterior.
// Aquí no se decide nada: al terminar se manda la orden de siempre y el motor dice qué ha salido. Dejarlo a medias no cuesta nada.
import * as THREE from '../vendor/three.module.min.js';
import { t, h, pic, icon } from './ui.js';

const rand = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const EARTH = ['#8d5a3c', '#a86f4a', '#6f4430', '#c08a52'], GREEN = ['#8fce5e', '#6fa648', '#c9e58a'], TOP = .245;
const ART = { till: 'ui_till', sow: 'ui_sow', water: 'ui_pour', weed: 'ui_weed', harvest: 'ui_harvest', seed: 'ui_seeds', compost: 'mat_compost' };
const TOOL = { till: 'kit_trowel', water: 'kit_can', compost: 'kit_sack' };
/** Muelle amortiguado: cada mata y cada terrón tienen el suyo. */
const spring = (s, goal, dt, k = 190, c = 11) => { s.v += ((goal - s.x) * k - s.v * c) * dt; s.x += s.v * dt; };

export class Chores {
  /** `app`: { stage, sound, haptic(), command(name, args), crop(id), root } */
  constructor(app) { this.app = app; this.on = null; this.group = new THREE.Group(); this.bind(); }

  bind() {
    const node = this.app.root;
    node.addEventListener('pointerdown', e => { if (e.target.closest('button') || !this.on) return; e.preventDefault(); node.setPointerCapture(e.pointerId); if (this.finger) return; this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, fresh: true }; this.touch(e.clientX, e.clientY, 0); });
    node.addEventListener('pointermove', e => { const f = this.finger; if (!f || f.id !== e.pointerId || !this.on) return; for (const s of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const far = Math.hypot(s.clientX - f.x, s.clientY - f.y); f.x = s.clientX; f.y = s.clientY; this.touch(f.x, f.y, far); } });
    const up = e => { if (this.finger?.id !== e.pointerId) return; this.finger = null; if (this.on?.grip) { this.on.grip.held = false; this.on.grip = null; } };
    node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  }

  // ---------- Empezar y terminar ----------

  /** Devuelve falso si no puede hacerse con el dedo (la escena no está lista o se prefiere calma). */
  start(index, action, extra = {}) {
    const { stage } = this.app, bed = stage.yard.beds[index], plot = stage.yard.life?.plots[index];
    const fits = { till: plot?.stage === 'bare', sow: plot?.stage === 'tilled', harvest: plot?.stage === 'ripe', seed: plot?.stage === 'ripe', weed: plot?.weeds }[action] ?? !!plot?.crop;
    if (this.on || !fits || !bed || !plot || !stage.yard.kit?.kit_mound || !stage.shown || document.body.classList.contains('still')) return false;
    this.on = { index, action, bed, plot, extra, cells: [], bits: [], done: 0, clock: 0, idle: 0, closing: 0, at: new THREE.Vector3(bed.at.x, TOP, bed.at.z), aim: null };
    stage.yard.group.add(this.group); stage.focusBed(bed.at); stage.yard.working = index; if (bed.plants) bed.plants.visible = false;
    this.layout(); this.tool(); this.panel(); document.body.classList.add('choring');
    return true;
  }
  /** Huecos del bancal. Lo que ya crece allí pasa a ser una pieza suelta por mata. */
  layout() {
    const on = this.on, { yard } = this.app.stage, { action, plot, bed } = on, crop = action === 'sow' ? on.extra.crop : plot.crop;
    const plants = yard.parts(plot), rooted = plants.filter(p => !p[0].endsWith('weed')), weeds = plants.filter(p => p[0].endsWith('weed'));
    const make = ([name, x, y, z, turn, size]) => { const node = yard.piece(name); node.position.set(bed.at.x + x, y, bed.at.z + z); node.rotation.y = turn; node.scale.setScalar(size); this.group.add(node); return { node, x, z, y, size, s: { x: 1, v: 0 }, lean: { x: 0, v: 0 }, pull: 0 }; };
    const spots = action === 'till' ? grid(4, 3) : crop ? yard.spots(crop) : grid(3, 2);
    const plantsAt = rooted.map(make), weedsAt = weeds.map(make);
    if (action === 'weed') { on.cells = weedsAt; on.still = plantsAt; }
    else if (action === 'harvest' || action === 'seed') { on.cells = plantsAt; on.still = weedsAt; }
    else { on.cells = spots.map(([x, z], i) => ({ x, z, need: 0, ...(plantsAt[i] ?? {}) })); on.still = action === 'till' ? [] : weedsAt; on.loose = action === 'till' ? weedsAt : []; }
    // Al sembrar, un hoyo por mata, que se tapa con su montoncito.
    if (action === 'sow') for (const cell of on.cells) { const m = yard.piece('kit_mound'); m.position.set(bed.at.x + cell.x, .215, bed.at.z + cell.z); m.rotation.y = rand(-.3, .3); m.scale.setScalar(.01); this.group.add(m); cell.mound = m; cell.rise = { x: 0, v: 0 }; cell.goal = 0;
      { const hole = new THREE.Mesh(this.disc ??= new THREE.CircleGeometry(1, 22), this.dark ??= new THREE.MeshBasicMaterial({ color: '#371b10', transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -60 })); hole.rotation.x = -Math.PI / 2; hole.position.set(bed.at.x + cell.x, TOP + .012, bed.at.z + cell.z); hole.scale.set(.085, .06, 1); hole.renderOrder = 2; this.group.add(hole); cell.hole = hole; } }
    on.total = on.cells.length;
  }
  tool() {
    const on = this.on, { yard } = this.app.stage, name = TOOL[on.action];
    if (name) { on.tool = yard.piece(name); on.tool.position.copy(on.at).add(new THREE.Vector3(.5, .9, .2)); on.tool.scale.setScalar(.01); this.group.add(on.tool); on.tilt = { x: 0, v: 0 }; on.grow = { x: 0, v: 0 }; }
    if (on.action === 'harvest' || on.action === 'seed') { on.basket = yard.piece('kit_basket'); on.basket.position.set(on.at.x + .42, .02, on.at.z + 1.02); this.group.add(on.basket); on.bounce = { x: .4, v: 0 }; }
  }
  panel() {
    const on = this.on, { root } = this.app, harvest = on.action === 'harvest' || on.action === 'seed', p = on.plot;
    const choice = (id, art, text, count) => h('button', { id: 'pick-' + id, 'aria-pressed': String(on.action === id), onclick: () => { if (on.closing || on.done) return; on.action = id; this.app.sound.play('tap'); this.panel(); } }, pic(art, 38), h('span', {}, text, h('small', {}, count)));
    const range = (a, b) => a === b ? '×' + a : `×${a}-${b}`;
    root.replaceChildren(
      h('div', { class: 'how' }, on.action === 'sow' ? pic('packet_' + on.extra.crop, 46) : pic(ART[on.action], 46), h('div', {}, h('b', {}, on.action === 'sow' ? t('chore.sow.title', t('crop.' + on.extra.crop)) : t('tend.' + on.action, '')), h('small', {}, t('chore.' + on.action))),
        h('button', { class: 'round', id: 'chore-close', 'aria-label': t('chore.leave'), onclick: () => this.stop() }, icon('close'))),
      h('div', { class: 'count', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': on.total, 'aria-valuenow': on.done }, ...on.cells.map((c, i) => h('i', { class: i < on.done ? 'full' : '' }))),
      ...(harvest ? [h('div', { class: 'choice' }, choice('harvest', 'food_' + p.food, t('chore.eat'), range(p.yieldMin, p.yieldMax)), choice('seed', 'packet_' + p.crop, t('chore.keep'), range(Math.max(1, Math.floor(p.yieldMin / 2)), Math.max(1, Math.floor(p.yieldMax / 2))) + ' + ' + t(p.stars >= 3 ? 'chore.packets' : 'chore.packet', 2)))] : []));
    root.hidden = false;
  }
  /** Si entretanto la criatura ha hecho la faena, no hay nada que terminar. */
  sync() { const on = this.on, now = on && this.app.stage.yard.life?.plots[on.index]; if (on && !on.closing && (now?.crop !== on.plot.crop || (now.stage === 'ripe') !== (on.plot.stage === 'ripe') || (now.stage === 'bare') !== (on.plot.stage === 'bare') || on.action === 'weed' && !now.weeds)) this.stop(); }
  /** Cierra y devuelve el bancal a como lo tiene el motor. */
  stop() {
    const on = this.on; if (!on) return;
    const { stage, root } = this.app; this.on = null; this.finger = null; this.group.clear(); this.group.removeFromParent();
    stage.focusBed(null); stage.yard.working = null; stage.yard.replant(on.index); root.hidden = true; root.replaceChildren(); document.body.classList.remove('choring'); this.app.closed?.();
  }

  // ---------- El dedo ----------

  /** Punto de la tierra bajo el dedo, en medidas del bancal. */
  under(x, y) { const on = this.on, ray = this.app.stage.ray(x, y), k = (TOP - ray.origin.y) / ray.direction.y; return { x: ray.origin.x + ray.direction.x * k - on.at.x, z: ray.origin.z + ray.direction.z * k - on.at.z }; }
  touch(x, y, far) {
    const on = this.on; if (!on || on.closing) return;
    const p = this.under(x, y), step = on.aim ? Math.hypot(p.x - on.aim.x, p.z - on.aim.z) : 0; on.aim = p; on.idle = 0;
    const near = r => on.cells.filter(c => !c.done && Math.hypot(c.x - p.x, (c.z - p.z) * .9) < r).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    switch (on.action) {
      case 'till': for (const c of near(.2)) { c.need += far ? step * 3.2 : .34; this.chip(c, step); if (c.need >= 1) this.dig(c); } break;
      case 'sow': { const c = near(.2)[0]; if (c) this.drop(c); break; }
      case 'weed': case 'harvest': case 'seed': {
        if (!on.grip) { const c = near(on.total <= 2 ? .36 : .2)[0]; if (c && !c.done) { on.grip = c; c.held = true; c.from = [x, y]; c.s.v += 2.5; this.app.sound.play('pull'); } }
        const c = on.grip; if (c) { const dx = x - c.from[0], dy = y - c.from[1]; c.pull = clamp(Math.hypot(dx, dy) / (on.total <= 2 ? 90 : 46)); c.side = clamp(dx / 90, -1, 1); if (c.pull >= 1) { on.grip = null; c.held = false; this.pluck(c); } }
      }
    }
  }
  /** Regar y abonar no dependen de moverse: caen mientras el dedo esté encima. */
  pour(dt) {
    const on = this.on, p = on.aim, wet = on.action === 'water', { fx } = this.app.stage; if (!p) return;
    const [tx, ty, tz] = [on.at.x + p.x, .62, on.at.z + p.z]; on.owed = (on.owed || 0) + dt * (wet ? 60 : 38);
    while (on.owed > 1) { on.owed--; fx.sprites.add(wet ? 'drop' : 'crumb', tx + rand(-.09, .09), ty + rand(-.03, .03), tz + rand(-.06, .06), { vx: rand(-.16, .16), vz: rand(-.12, .12), vy: rand(-.6, -.2), gravity: 6, size: wet ? rand(.04, .075) : rand(.03, .06), life: .9, floor: TOP, spin: wet ? 0 : rand(-6, 6), color: any(wet ? ['#7fd0f5', '#c9efff', '#4fb4ea'] : EARTH), land: q => { if (Math.random() < (wet ? .4 : .1)) fx.rings.add(q.x, TOP + .02, q.z, rand(.05, .12), .4); } }); }
    if (wet) { on.bed.splash = Math.min(1, (on.bed.splash || 0) + dt * .5); }
    on.tick = (on.tick || 0) + dt; if (on.tick > .2) { on.tick = 0; this.app.sound.play(wet ? 'trickle' : 'seeds'); }
    for (const c of on.cells) if (!c.done && Math.hypot(c.x - p.x, (c.z - p.z) * .9) < .27) { c.need += dt * 2.6; if (c.s) c.s.v += dt * 9; if (c.need >= 1) { fx.sparkles(on.at.x + c.x, TOP + .2, on.at.z + c.z, 4, .12, wet ? ['#d6f4ff', '#ffffff'] : ['#d6f29a', '#fff6c2']); if (c.s) c.s.v += 5; this.score(c); } }
  }

  // ---------- Lo que pasa en cada hueco ----------

  score(cell) {
    const on = this.on; cell.done = true; on.done += 1;
    this.app.sound.play('rise' + Math.min(11, on.total > 12 ? Math.floor((on.done - 1) / on.total * 12) : on.done - 1 + (12 - on.total >> 1))); this.app.haptic();
    const dots = this.app.root.querySelectorAll('.count i'); dots[on.done - 1]?.classList.add('full'); this.app.root.querySelector('.count')?.setAttribute('aria-valuenow', on.done);
    if (on.done >= on.total) this.finish();
  }
  crumbs(x, z, n, up = 2) { const { fx } = this.app.stage, on = this.on; for (let i = 0; i < n; i++) fx.sprites.add('crumb', on.at.x + x + rand(-.09, .09), TOP, on.at.z + z + rand(-.07, .07), { vx: rand(-.9, .9), vz: rand(-.5, .9), vy: rand(.8, up), gravity: 7, size: rand(.03, .085), life: 1.1, floor: TOP - .01, spin: rand(-7, 7), color: any(EARTH) }); }
  chip(cell, step) { cell.s.v += step * 14; cell.lean.v += (Math.random() - .5) * step * 40; this.owed = (this.owed || 0) + step * 26 + .4; while (this.owed > 1) { this.owed--; this.crumbs(cell.x, cell.z, 1, 1.4); } const now = performance.now(); if (now - (this.heard || 0) > 130) { this.heard = now; this.app.sound.play('dig', .5); } }
  dig(cell) {
    const on = this.on, { yard, fx } = this.app.stage; cell.gone = 1; this.crumbs(cell.x, cell.z, 12, 2.4); fx.dust(on.at.x + cell.x, TOP, on.at.z + cell.z, 2, '#d8b48c');
    for (let i = 0; i < 4; i++) this.fling(yard.piece(i ? 'kit_chunk' : 'kit_clod', i > 1), cell, rand(.6, 1.25));
    for (const w of on.loose) if (!w.done && Math.hypot(w.x - cell.x, w.z - cell.z) < .24) { w.done = true; this.fly(w); this.app.sound.play('pop'); }
    this.score(cell);
  }
  drop(cell) {
    const on = this.on, node = this.app.stage.yard.piece('kit_seed'); cell.done = true; node.scale.setScalar(.01); this.group.add(node);
    on.bits.push({ node, t: 0, from: new THREE.Vector3(on.at.x + cell.x + rand(-.1, .1), 1.15, on.at.z + cell.z + .45), to: new THREE.Vector3(on.at.x + cell.x, TOP, on.at.z + cell.z), arc: .22, time: .34, spin: rand(5, 9), size: .8, land: () => { cell.goal = 1; cell.rise.v = 8; this.crumbs(cell.x, cell.z, 7, 1.5); this.app.sound.play('plop', .22); cell.done = false; this.score(cell); } });
  }
  pluck(cell) {
    const on = this.on, { fx, yard } = this.app.stage; this.crumbs(cell.x, cell.z, 12, 2.4); fx.dust(on.at.x + cell.x, TOP, on.at.z + cell.z, 2, '#d8b48c');
    this.app.sound.play('pluckout');
    if (on.action === 'weed') { this.fly(cell); this.score(cell); return; }
    for (let i = 0; i < 4; i++) fx.sprites.add('leaf', on.at.x + cell.x, TOP + .2, on.at.z + cell.z, { vx: rand(-.7, .7), vz: rand(-.3, .7), vy: rand(.6, 1.6), gravity: 2.6, drag: 1, size: rand(.06, .1), life: 1, spin: rand(-5, 5), color: any(GREEN) });
    // La mata se queda sin fruto y lo recogido salta a la cesta.
    cell.gone = 1; const dish = fx.dishes?.['food_' + on.plot.food], b = on.basket.position, n = on.done; let node;
    if (dish) { node = new THREE.Group(); const mesh = new THREE.Mesh(dish.geometry, yard.material); mesh.scale.setScalar(24); mesh.castShadow = true; mesh.add(new THREE.Mesh(dish.geometry, yard.ink)); node.add(mesh); } else node = yard.piece('kit_seed');
    this.group.add(node); const a = n * 2.4, r = .17 * Math.sqrt((n % 7) / 7);
    on.bits.push({ node, t: 0, from: new THREE.Vector3(on.at.x + cell.x, TOP + .1, on.at.z + cell.z), to: new THREE.Vector3(b.x + Math.cos(a) * r, .24 + .035 * Math.min(6, n), b.z + Math.sin(a) * r), arc: 1.05, time: .5, spin: 7, size: on.total <= 2 ? 1 : .62, stay: true, land: () => { on.bounce.v += 3.5; this.app.sound.play('basket'); fx.sparkles(b.x, .5, b.z, 3, .15); } });
    this.score(cell);
  }
  /** Sale volando dando vueltas y cae fuera del bancal. */
  fly(cell) { cell.held = false; cell.loose = { vx: rand(-1.4, 1.4) + (cell.side || 0) * 2, vy: rand(3, 4), vz: rand(.5, 1.6), spin: rand(-9, 9) }; }
  fling(node, cell, up) { const on = this.on; node.position.set(on.at.x + cell.x, TOP, on.at.z + cell.z); this.group.add(node); on.bits.push({ node, loose: { vx: rand(-1, 1), vy: up * 2.4, vz: rand(-.3, 1.2), spin: rand(-9, 9) }, size: rand(.4, .9), t: 0 }); }

  finish() {
    const on = this.on, { stage, sound, root } = this.app; on.closing = 1; on.aim = null;
    setTimeout(() => {
      if (this.on !== on) return;
      sound.play('finish'); stage.fx.confetti(on.at.x, .5, on.at.z, 26); stage.fx.sparkles(on.at.x, .5, on.at.z, 18, .6);
      for (const c of [...on.cells, ...on.still]) if (c.s) c.s.v += 6;
      const reply = on.action === 'sow' ? this.app.command('sowPlot', { plot: on.index, crop: on.extra.crop }) : this.app.command('tend', { plot: on.index, action: on.action });
      const events = reply?.events ?? [], got = events.find(e => e.t === 'harvested'), seed = events.find(e => e.t === 'seedsFound');
      root.querySelector('.choice')?.remove();
      if (got || seed) root.append(h('div', { class: 'gain' }, got && h('div', {}, pic('food_' + on.plot.food, 92), h('b', {}, '×' + got.amount)), seed && h('div', {}, pic('packet_' + seed.crop, 82), h('b', {}, '×' + seed.quantity))));
      else if (reply?.ok) root.append(h('div', { class: 'gain small' }, pic(ART[on.action], 84)));
      setTimeout(() => { if (this.on === on) this.stop(); }, reply?.ok === false ? 0 : got || seed ? 1700 : 1000);
    }, 420);
  }

  // ---------- Fotograma ----------

  update(dt) {
    const on = this.on; if (!on || !dt) return; on.clock += dt; on.idle += dt; dt = Math.min(dt, .033);
    const pouring = this.finger && !on.closing && (on.action === 'water' || on.action === 'compost'); if (pouring) this.pour(dt); if (this.on !== on) return;
    const hint = on.idle > 2.2 && !on.closing ? on.cells.find(c => !c.done) : null;
    for (const c of [...on.cells, ...on.still, ...(on.loose ?? [])]) {
      if (c.rise) { spring(c.rise, c.goal, dt); const k = Math.max(.01, c.rise.x); c.mound.scale.set(k, k * (1 + c.rise.v * .03), k); if (c.hole) c.hole.visible = c.rise.x < .5; }
      if (!c.node) continue;
      if (c.loose) { const l = c.loose; l.vy -= 9 * dt; c.node.position.x += l.vx * dt; c.node.position.y += l.vy * dt; c.node.position.z += l.vz * dt; c.node.rotation.z += l.spin * dt; if (c.node.position.y < -.2) { c.node.visible = false; c.loose = null; c.node.position.y = 9; } continue; }
      if (c.gone) { c.gone = Math.max(0, c.gone - dt * 5); c.node.scale.setScalar(Math.max(.01, c.size * c.gone)); if (!c.gone) { c.node.visible = false; c.gone = undefined; c.node = null; } continue; }
      // Se estira hacia el dedo, tiembla cuando está a punto de salir y vuelve a su sitio si se suelta.
      if (!c.held) c.pull += (0 - c.pull) * Math.min(1, dt * 14);
      spring(c.s, 1 + c.pull * .75 + (c === hint ? .1 * Math.sin(on.clock * 7) : 0), dt); spring(c.lean, c.held ? (c.side || 0) * .8 + (c.pull > .55 ? Math.sin(on.clock * 60) * .06 : 0) : 0, dt, 160, 9);
      const thin = 1 / Math.sqrt(Math.max(.4, c.s.x)); c.node.scale.set(c.size * thin, c.size * c.s.x, c.size * thin); c.node.rotation.z = -c.lean.x; c.node.position.y = c.y + c.pull * .07;
    }
    on.bits = on.bits.filter(b => {
      b.t += dt;
      if (b.loose) { const l = b.loose; l.vy -= 9 * dt; b.node.position.x += l.vx * dt; b.node.position.y += l.vy * dt; b.node.position.z += l.vz * dt; b.node.rotation.x += l.spin * dt; b.node.scale.setScalar(b.size); if (b.node.position.y > -.1) return true; this.group.remove(b.node); return false; }
      const k = clamp(b.t / b.time); b.node.position.lerpVectors(b.from, b.to, k); b.node.position.y += b.arc * 4 * k * (1 - k); b.node.rotation.z = b.spin * (1 - k) * .5; b.node.rotation.x = b.stay ? b.spin * (1 - k) : 0; b.node.scale.setScalar(b.size * Math.min(1, k * 5 + .01));
      if (k < 1) return true; b.land?.(); if (!b.stay) this.group.remove(b.node); return false;
    });
    if (on.basket) { spring(on.bounce, 0, dt, 220, 12); on.basket.scale.set(1 + on.bounce.x * .5, 1 - on.bounce.x, 1 + on.bounce.x * .5); }
    if (on.tool) this.wield(dt, pouring);
    if (hint && !hint.node && on.idle % 1.1 < dt) this.app.stage.fx.rings.add(on.at.x + hint.x, TOP + .02, on.at.z + hint.z, .2, .8);
  }
  /** La herramienta sigue al dedo por encima, para que no lo tape. */
  wield(dt, pouring) {
    const on = this.on, held = this.finger && on.aim && !on.closing, p = on.aim ?? { x: 0, z: 0 }, q = this.want ??= new THREE.Vector3(), node = on.tool;
    spring(on.grow, on.closing ? 0 : 1, dt, 160, 14); node.scale.setScalar(Math.max(.01, on.grow.x));
    if (on.action === 'till') { q.set(on.at.x + p.x + .02, held ? TOP - .02 + .09 * Math.abs(Math.sin(on.clock * 16)) : .55 + .04 * Math.sin(on.clock * 3), on.at.z + p.z + .02); spring(on.tilt, held ? -.5 + .3 * Math.sin(on.clock * 16) : -.35, dt); }
    else if (on.action === 'water') { q.set(on.at.x + p.x, held ? .74 : .95 + .04 * Math.sin(on.clock * 3), on.at.z + p.z); spring(on.tilt, pouring ? .42 : 0, dt, 120, 12); }
    else { q.set(on.at.x + p.x + .14, held ? .62 : .8 + .04 * Math.sin(on.clock * 3), on.at.z + p.z); spring(on.tilt, pouring ? 1.9 + .18 * Math.sin(on.clock * 22) : 0, dt, 120, 12); }
    node.position.lerp(q, 1 - Math.exp(-dt * (held ? 26 : 7))); node.rotation.z = on.tilt.x;
  }
}
const grid = (cols, rows) => { const z = { 1: [.02], 2: [-.3, .32], 3: [-.3, .02, .34] }[rows], out = []; for (let b = 0; b < rows; b++) for (let a = 0; a < cols; a++) out.push([-.56 + 1.12 * (a + .5) / cols, z[b]]); return out; };
