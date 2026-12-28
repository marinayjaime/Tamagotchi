// Bañarla y cepillarle los dientes con el dedo. La cámara se acerca a donde está, en la bañera o ante el espejo:
// primero se frota cada mancha hasta sacar espuma y luego se aclara. Cuánto limpia cada pasada lo decide el motor.
// Si se deja a medias, termina por su cuenta como siempre: nunca cuesta nada.
import * as THREE from '../vendor/three.module.min.js';
import { openCards, card, doodle, above, Suds } from './cards.js';
import { t, h, pic, icon } from './ui.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Manchas en el cuerpo y dientes en la boca: los mismos que cuenta el motor. */
const SPOTS = 12, ROW = 5;
const PUFFS = 6;

export class Groom {
  /** `app`: { stage, engine, sound, haptic(), root, send(name), closed() }. */
  constructor(app) { this.app = app; this.on = null; this.bind(); }
  bind() {
    const node = this.app.root, at = e => { const box = this.app.stage.canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
    node.addEventListener('pointerdown', e => { if (e.target.closest('button') || !this.on || this.on.finger) return; e.preventDefault(); node.setPointerCapture?.(e.pointerId); const [x, y] = at(e); this.on.finger = { id: e.pointerId, x, y }; this.on.last = null; });
    node.addEventListener('pointermove', e => { const f = this.on?.finger; if (!f || f.id !== e.pointerId) return; for (const s of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { [f.x, f.y] = at(s); this.drag(); } });
    const up = e => { if (this.on?.finger?.id !== e.pointerId) return; this.on.finger = null; this.on.last = null; this.app.sound.water(0); }; for (const name of ['pointerup', 'pointercancel']) node.addEventListener(name, up);
  }
  /** Falso si ahora no puede ser a mano: entonces vale el cuidado de siempre. */
  start(kind) {
    const { stage, engine } = this.app; if (this.on || !stage.shown || document.body.classList.contains('still')) return false;
    const reply = engine.call('careStart', { kind }); if (!reply.ok) return false;
    this.on = { kind, view: reply.extra, arrived: false, cells: [], rub: new Map(), clock: 0, clip: 'Idle', time: 0, joy: 0, spin: V(), waited: 0 };
    stage.groom = this.on; stage.fx.byHand = true; document.body.classList.add('choring'); this.panel(); this.load(); return true;
  }
  async load() {
    const { stage } = this.app, on = this.on;
    try { await openCards('aseo'); this.bits ??= { sponge: above(card('groom_sponge', { own: true }), 14), shower: above(card('groom_shower', { own: true }), 14), brush: above(card('groom_brush', { own: true }), 14), cup: above(card('groom_cup', { own: true }), 14) }; } catch (error) { console.error(error); this.bits = null; if (this.on === on) this.stop(); }
  }
  /** Avisos del director: ya está en su sitio. */
  signal(name) { const on = this.on; if (on && !on.arrived && name === on.kind + ':on') { on.arrived = true; this.app.sound.water(0); } }

  // ---------- Montaje ----------
  panel() {
    const on = this.on, { root } = this.app, v = on.view, rinse = v.phase === 'rinse', key = `groom.${on.kind}.${on.ready ? rinse ? 'rinse' : 'rub' : 'wait'}`;
    root.replaceChildren(h('div', { class: 'how' }, pic(on.kind === 'bath' ? 'ui_bath' : 'ui_brush', 46), h('div', {}, h('b', {}, t(on.kind === 'bath' ? 'action.bath' : 'clinic.brush')), h('small', { role: 'status' }, t(key))), h('button', { class: 'round', id: 'groom-close', 'aria-label': t('groom.leave'), onclick: () => this.stop() }, icon('close'))),
      this.bar = h('div', { class: 'strain plain groom', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, hidden: !on.ready }, h('b', { class: 'fill' })), h('button', { class: 'quiet leave', id: 'groom-leave', onclick: () => this.stop() }, t('groom.leave')));
    root.hidden = false; this.bar.style.setProperty('--n', 2);
  }
  /** Los sitios se buscan en la silueta de verdad, así que valen para cualquier forma; luego van pegados a la cabeza. */
  settle() {
    const { stage } = this.app, on = this.on, pet = stage.shown, top = pet.crown.getWorldPosition(V()), H = stage.fx.pet.height, eye = stage.camera, R = V().setFromMatrixColumn(eye.matrixWorld, 0), U = V().setFromMatrixColumn(eye.matrixWorld, 1), out = V().setFromMatrixColumn(eye.matrixWorld, 2);
    Object.assign(on, { H, R, U, out }); on.group = new THREE.Group(); on.group.matrixAutoUpdate = false; on.back = pet.crown.matrixWorld.clone().invert(); stage.scene.add(on.group);
    if (on.kind === 'bath') { for (const p of this.places(pet, .74)) on.cells.push(this.cell(p, .085 * H)); on.reach = .2 * H; on.base = top.clone(); }
    else { const p = pet.mouth.getWorldPosition(V()); this.mouth(p, H); on.reach = .042 * H; on.base = p.clone(); }
    on.base.addScaledVector(out, .3 * H);
    on.foam = new Suds(on.cells.length * PUFFS, { ink: (on.kind === 'bath' ? .008 : .003) * H, order: 13 }); for (const m of [on.foam, on.foam.ink]) { m.material.transparent = true; m.material.alphaToCoverage = false; m.material.blending = THREE.NormalBlending; m.material.depthTest = on.kind === 'bath'; } if (on.kind !== 'bath') { on.foam.material.depthWrite = on.foam.ink.material.depthWrite = false; } on.group.add(on.foam);
    on.puffs = on.cells.flatMap(c => Array.from({ length: PUFFS }, (_, i) => { const a = i * 2.4, r = i ? c.size * rand(.45, .95) : 0, at = c.p.clone().addScaledVector(R, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r * .8).addScaledVector(out, .05 * H + rand(0, .02)); return { cell: c, at, size: c.size * rand(.42, .72), late: i / PUFFS * .6 }; }));
    const { bits } = this, scale = on.kind === 'bath' ? .62 * H : .3 * H; on.tools = on.kind === 'bath' ? { rub: bits.sponge, rinse: bits.shower } : { rub: bits.brush, rinse: bits.cup };
    for (const tool of Object.values(on.tools)) { tool.visible = false; tool.scale.setScalar(scale * (tool === bits.shower ? .95 : tool === bits.cup ? 1.1 : 1)); stage.scene.add(tool); } on.at = on.base.clone().addScaledVector(R, .55 * H);
    on.ready = true; this.panel(); this.app.sound.play('pop');
  }
  /** Sitios repartidos por lo que asoma del agua, lejos de los ojos y de la boca. */
  places(pet, low) {
    const free = [], v = V(); for (let level = low; free.length < SPOTS * 2 && level > -1; level -= .12) { free.length = 0; for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) { const a = i / 30, b = j / 30, k = .03; if (![[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]].every(([x, y]) => pet.solid(a + x, b + y)) || pet.eyes.some(e => Math.abs(a - e[0]) < e[2] * 1.25 + .02 && Math.abs(b - e[1]) < e[3] * 1.25 + .02)) continue; pet.point(a, b, v); if (v.y > level) free.push(v.clone()); } }
    const kept = [free.reduce((a, b) => b.y > a.y ? b : a, free[0] ?? pet.crown.getWorldPosition(V()))]; while (kept.length < SPOTS) { let best = null, far = -1; for (const q of free) { const d = Math.min(...kept.map(k => k.distanceToSquared(q))); if (d > far) { far = d; best = q; } } kept.push((best ?? kept[0]).clone()); } return kept;
  }
  /** Una salpicadura de barro con sus gotas, pegada al dibujo. */
  cell(p, size) { const on = this.on, spot = doodle('mud', 2.3, '#94694a'); spot.position.copy(p).addScaledVector(on.out, .03); spot.rotation.z = rand(0, 6); on.group.add(spot); return { p: p.clone(), size, spot, pop: 0 }; }
  /** La boca abierta, en grande pero de su tamaño: diez dientes en dos filas, cada uno con su sarro. */
  mouth(p, H) {
    const on = this.on, { R, U } = on, W = .255 * H, k = W / 128, at = (x, y) => p.clone().addScaledVector(R, (x - 64) * k).addScaledVector(U, (42 - y) * k), put = (kind, wide, tone, x, y, order) => { const d = above(doodle(kind, wide * k, tone), order); d.position.copy(at(x, y)); on.group.add(d); return d; };
    put('grin', 128, '#ffffff', 64, 64, 8); const tooth = (x, y, wide, tall) => { const one = put('tooth', wide * 1.5, '#fffaea', x, y, 9), bits = [[-.20, .12], [.18, -.16]].map(([a, b]) => put('dab', wide * .40, '#8f9a55', x + a * wide, y - b * tall, 10)); one.scale.y = tall / wide; on.cells.push({ p: at(x, y), size: wide * .60 * k, tooth: one, tall: tall / wide, bits, pop: 0 }); };
    for (let i = 0; i < ROW; i++) { const x = (i - 2) * 18.4; tooth(64 + x, 52.5 - (x / 52) ** 2 * 9, 18, 19 - Math.abs(i - 2) * 1.5); } for (let i = 0; i < ROW; i++) { const x = (i - 2) * 14.2; tooth(64 + x, 99 - (x / 40) ** 2 * 17, 14, 13.5); }
  }

  // ---------- Dedo ----------
  /** El dedo, llevado al plano que pasa por delante de ella, de cara a quien mira. */
  under() { const on = this.on, { stage } = this.app, f = on.finger, box = stage.canvas.getBoundingClientRect(), ray = stage.ray(f.x + box.left, f.y + box.top), k = (on.base.clone().sub(ray.origin).dot(on.out)) / ray.direction.dot(on.out); return ray.origin.clone().addScaledVector(ray.direction, k); }
  drag() {
    const on = this.on; if (!on?.ready || on.closing) return; const p = this.under(), far = on.last ? p.distanceTo(on.last) / on.H * (on.kind === 'teeth' ? 3 : 1) : 0; on.last = p; on.goal = p; if (!far) return; const f = on.finger;
    on.moved = (on.moved ?? 0) + far; if (on.view.phase !== 'rub') return;
    for (const [i, c] of on.cells.entries()) { const d = Math.hypot(c.at.x - f.x, c.at.y - f.y) / (on.reach * on.scale); if (d < 1) on.rub.set(i, (on.rub.get(i) ?? 0) + far * (1 - d * .45)); }
  }

  // ---------- Marcha ----------
  update(dt) {
    const on = this.on; if (!on) return; const { stage, engine, sound } = this.app, pet = stage.shown; on.clock += dt; on.time += dt; if (!pet?.crown) return this.stop();
    if (!on.arrived) { on.waited += dt; if (on.waited > 25) this.stop(); return; }
    // La cámara se acerca; al llegar se buscan los sitios.
    if (!stage.close) { const H = stage.fx.pet.height, top = pet.crown.getWorldPosition(V()); on.soak = 0; const spot = on.kind === 'teeth' ? (pet.root.getObjectByName('socket_mouth') ?? pet.crown).getWorldPosition(V()) : V(top.x, (top.y + .5) / 2 + .06, top.z); stage.pan.set(0, 0, 0); stage.looking = null; stage.close = Object.assign(spot, { keep: true, span: on.kind === 'teeth' ? .54 * H : 1.5 * H, tilt: on.kind === 'teeth' ? .1 : .3, clear: on.kind === 'teeth' ? 1.1 : 1.5 }); on.near = 0; on.posed = true; }
    on.near += dt; if (!on.ready) { if (on.near > 1.6 && this.bits) this.settle(); else return; }
    const m = pet.crown.matrixWorld.clone().multiply(on.back); on.group.matrix.copy(m); on.group.updateMatrixWorld(true); const { width, height } = stage.size, seen = V(), px = p => { seen.copy(p).project(stage.camera); return { x: (seen.x * .5 + .5) * width, y: (.5 - seen.y * .5) * height }; };
    // Se compara en pantalla, que es donde está el dedo.
    for (const c of on.cells) { c.live = c.p.clone().applyMatrix4(m); c.at = px(c.live); } { const a = on.cells[0].live, b = px(a.clone().addScaledVector(on.R, .1)); on.scale = Math.max(1, Math.abs(b.x - on.cells[0].at.x) * 10); }
    const v = on.view, rinse = v.phase === 'rinse', down = !!on.finger && !on.closing;
    if (on.closing) { on.closing -= dt; if (on.closing <= 0) return this.finish(); }
    else {
      const p = down ? on.goal ?? (on.goal = this.under()) : null, wet = rinse && p ? on.cells.flatMap((c, i) => { const r = on.reach * on.scale, x = Math.abs(c.at.x - on.finger.x), y = c.at.y - on.finger.y; return x < r * 1.25 && y > -r * 1.1 && y < r * 2.6 ? [i] : []; }) : [];
      const reply = engine.call('careDo', { dt, rub: [...on.rub].map(([i, k]) => [i, k]), ...(wet.length ? { rinse: wet } : {}) }); on.rub.clear(); if (!reply.ok) return this.stop(); on.view = reply.extra; for (const e of on.view.events) this.event(e);
      if (rinse && p) this.pour(dt, p); if (rinse) sound.water(down ? .7 : 0);
    }
    this.draw(dt, down);
  }
  event(e) {
    const on = this.on, { sound, stage } = this.app, c = on.cells[e.cell];
    if (e.t === 'clean' || e.t === 'rinsed') { c.pop = 1; on.done = (on.done ?? 0) + 1; sound.play('rise' + Math.min(11, on.done - 1)); this.app.haptic(); stage.fx.sparkles(c.live.x, c.live.y, c.live.z + .06, 5, on.kind === 'bath' ? .16 : .05, ['#ffffff', '#d6f4ff', '#fff6c2']); }
    if (e.t === 'phase' && e.phase === 'rinse') { on.done = 0; on.joy = 1; sound.play('sparkle'); this.panel(); }
    if (e.t === 'finished') { const line = this.app.root.querySelector('small'); if (line) line.textContent = t('groom.done'); on.closing = 1.5; on.joy = 2; sound.water(0); sound.play('finish'); this.app.haptic(); const top = stage.fx.pet.top; stage.fx.sparkles(top.x, top.y - .2 * on.H, top.z + .3, 26, .4 * on.H, ['#ffffff', '#c6efff', '#fff0b0']); }
  }
  pour(dt, p) { const on = this.on, { fx } = this.app.stage, bath = on.kind === 'bath', k = bath ? 1 : .3; on.owed = (on.owed ?? 0) + dt * (bath ? 95 : 60); while (on.owed > 1) { on.owed--; const side = rand(-.13, .13) * k * on.H; fx.sprites.add('drop', p.x + on.R.x * side, p.y + (bath ? .3 : .06) * on.H, p.z + on.R.z * side, { vy: rand(-1.8, -1) * k, vx: rand(-.12, .12) * k, gravity: 6 * k, life: .7, size: rand(.03, .06) * (bath ? 1 : .4), alpha: .85, color: Math.random() < .5 ? '#d9efe8' : '#8fc7c3', floor: bath ? .48 : -9 }); } }
  draw(dt, down) {
    const on = this.on, { stage, sound } = this.app, v = on.view, rubbing = down && v.phase === 'rub', moved = on.moved ?? 0; on.moved = 0; on.speed = (on.speed ?? 0) + (moved / Math.max(dt, .01) - (on.speed ?? 0)) * ease(dt, 9);
    // Manchas y espuma.
    on.cells.forEach((c, i) => {
      const dirt = v.dirt[i] ?? 0; c.pop = Math.max(0, c.pop - dt * 2.4); if (c.spot) { c.spot.visible = dirt > .01; c.spot.scale.setScalar(c.size * (.45 + .75 * dirt) * (1 + c.pop * .2)); c.spot.mesh.material.uniforms.uTint.value.w = .55 + .42 * Math.min(1, dirt); }
      if (c.tooth) { c.tooth.tint((this.tone ??= new THREE.Color()).set('#fffaea').lerp(this.tan ??= new THREE.Color('#e3c67c'), Math.min(1, dirt * 1.1))); const big = 1 + Math.sin(c.pop * Math.PI) * .16; c.tooth.scale.set(big, big * c.tall, 1); for (const b of c.bits) { b.visible = dirt > .04; b.scale.setScalar(Math.min(1.1, .3 + dirt)); } }
    });
    const m = this.matrix ??= new THREE.Matrix4(); on.puffs.forEach((q, i) => { const k = clamp(((v.foam[on.cells.indexOf(q.cell)] ?? 0) - q.late) / .4), s = q.size * k * (1 + .06 * Math.sin(on.clock * 4 + i)) + 1e-5, c = q.at; m.makeScale(s, s, s); m.setPosition(c.x, c.y, c.z); on.foam.setMatrixAt(i, m); }); on.foam.instanceMatrix.needsUpdate = true;
    // El utensilio sigue el dedo con algo de inercia; sin dedo, espera a un lado.
    const which = v.phase === 'rinse' ? 'rinse' : 'rub', bath = on.kind === 'bath', move = (p, x, y) => p.addScaledVector(on.R, x * on.H).addScaledVector(on.U, y * on.H), goal = down && on.goal ? on.goal.clone() : move(on.base.clone(), bath ? .5 : .26, bath ? .1 : -.16);
    if (which === 'rinse' && down) move(goal, 0, bath ? .3 : .08); const before = on.at.dot(on.R); on.at.lerp(goal, ease(dt, 20)); const lean = clamp((on.at.dot(on.R) - before) / Math.max(dt, .01) * .3, -.5, .5); on.lean = (on.lean ?? 0) + (lean - (on.lean ?? 0)) * ease(dt, 10);
    for (const [name, tool] of Object.entries(on.tools)) { tool.visible = name === which && !on.closing; if (!tool.visible) continue; tool.position.copy(on.at); if (name === 'rub' && bath) tool.rotation.z = -on.lean + Math.sin(on.clock * 2) * .04; else if (name === 'rub') { tool.rotation.z = .75 - on.lean * .3; move(tool.position, .054, -.032); } else if (bath) tool.rotation.z = -on.lean * .6; else { tool.rotation.z = down ? 1.25 : .1; if (down) move(tool.position, .07, 0); } }
    if (rubbing && on.speed > .25) { on.tick = (on.tick ?? 0) + dt * Math.min(2.2, on.speed); if (on.tick > .2) { on.tick = 0; sound.play(bath ? 'scrub' : 'brush', .4); if (on.goal && Math.random() < .7) stage.fx.sprites.add('bubble', on.goal.x + rand(-.1, .1) * on.H, on.goal.y + .05 * on.H, on.goal.z, { vy: rand(.15, .4) * (bath ? 1 : .3), vx: rand(-.2, .2) * (bath ? 1 : .2), life: 1.7, size: rand(.05, .11) * (bath ? 1 : .35), sway: bath ? .2 : .04, color: '#ffffff' }); } }
    // Cara de gusto, y risa si se frota deprisa.
    on.joy = Math.max(0, on.joy - dt); const clip = on.joy > 0 && !(on.kind === 'teeth') ? 'Happy' : rubbing && on.speed > .2 && bath ? 'Pet' : 'Idle'; if (clip !== on.clip) { on.clip = clip; on.time = 0; }
    const left = v[v.phase === 'rub' ? 'dirt' : 'foam'].reduce((a, b) => a + b, 0); if (on.stage !== v.phase) { on.stage = v.phase; on.whole = Math.max(left, .01); }
    const full = Math.round((v.phase === 'rub' ? 0 : 50) + clamp(1 - left / on.whole) * 50), bar = this.bar; bar.firstChild.style.width = (v.finished ? 100 : full) + '%'; bar.setAttribute('aria-valuenow', v.finished ? 100 : full);
  }

  // ---------- Fin ----------
  clear() { const on = this.on, { stage, root, sound } = this.app; this.on = null; stage.groom = null; stage.fx.byHand = false; sound.water(0); if (on.group) { on.group.removeFromParent(); on.group.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); on.foam?.dispose(); } for (const tool of Object.values(on.tools ?? {})) tool.removeFromParent(); stage.close = null; root.hidden = true; root.replaceChildren(); document.body.classList.remove('choring'); }
  finish() { this.clear(); this.app.send('careEnd'); this.app.closed?.(); }
  /** Dejarlo a medias: termina por su cuenta. */
  stop() { if (this.on) this.finish(); }
}
