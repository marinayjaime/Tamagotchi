// Bañarla y cepillarle los dientes con el dedo. La cámara se acerca a donde está, en la bañera o ante el espejo:
// primero se frota cada mancha hasta sacar espuma y luego se aclara. Cuánto limpia cada pasada lo decide el motor.
// Si se deja a medias, termina por su cuenta como siempre: nunca cuesta nada.
import * as THREE from '../vendor/three.module.min.js';
import { fetchModel } from './models.js';
import { dressPieces } from './world.js';
import { t, h, pic, icon } from './ui.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Dónde hay que frotar: a lo ancho (en medios cuerpos) y a lo alto (de lo que asoma del agua). */
const BODY = [[0, .97], [-.4, .92], [.4, .92], [-.7, .72], [.7, .72], [0, .74], [-.76, .46], [.76, .46], [-.56, .2], [.56, .2], [-.2, .06], [.2, .06]];
const PUFFS = 6, HOLD = V(0, 0, 1);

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
    try { this.bits ??= dressPieces(await stage.loader.parseAsync(await fetchModel(stage.art.prop('play')), ''), stage.uniforms); } catch (error) { console.error(error); this.bits = null; if (this.on === on) this.stop(); }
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
  /** Los puntos se buscan sobre el cuerpo de verdad, así que valen para cualquier forma; luego van pegados a la cabeza. */
  settle() {
    const { stage } = this.app, on = this.on, pet = stage.shown, top = pet.crown.getWorldPosition(V()), H = stage.fx.pet.height, from = stage.camera.position.clone(), ray = new THREE.Raycaster(), hits = [];
    pet.root.traverse(m => { if (m.isMesh && m.visible) hits.push(m); }); const cast = p => { ray.set(from, p.clone().sub(from).normalize()); return ray.intersectObjects(hits, false).find(q => q.object.material?.side !== THREE.BackSide); };
    on.H = H; on.group = new THREE.Group(); on.group.matrixAutoUpdate = false; on.back = pet.crown.matrixWorld.clone().invert(); stage.scene.add(on.group); on.out = stage.camera.position.clone().sub(top).normalize();
    if (on.kind === 'bath') {
      const low = .56, high = top.y + .04 * H; for (const [u, v] of BODY) { let hit = null, k = 1; for (; k > .05 && !hit; k *= .86) hit = cast(V(top.x + u * k * H * .5, low + (high - low) * v * (.4 + .6 * k), top.z + .2)); const p = hit ? hit.point : V(top.x + u * .3 * H, low + (high - low) * v, top.z + .3 * H); on.cells.push(this.cell(p, hit?.face ? p.clone().sub(V(top.x, (low + high) / 2, top.z)).normalize() : on.out, .1 * H)); }
      on.reach = .2 * H; on.plane = top.z + .32 * H;
    } else {
      const spot = (pet.root.getObjectByName('socket_mouth') ?? pet.crown).getWorldPosition(V()), hit = cast(spot), p = (hit?.point ?? spot).clone().addScaledVector(on.out, .035 * H); this.mouth(p, H); on.reach = .056 * H; on.plane = p.z + .03;
    }
    on.foam = new THREE.InstancedMesh(stage.fx.foam.geometry, stage.fx.foam.material, on.cells.length * PUFFS); on.foam.frustumCulled = false; on.foam.userData.shared = true; on.group.add(on.foam);
    on.puffs = on.cells.flatMap(c => Array.from({ length: PUFFS }, (_, i) => { const a = i * 2.4, r = i ? c.size * rand(.45, .95) : 0; return { cell: c, x: Math.cos(a) * r, y: Math.sin(a) * r * .8, z: rand(0, .35) * c.size, size: c.size * rand(.42, .72), late: i / PUFFS * .6 }; }));
    const { bits } = this, scale = on.kind === 'bath' ? .62 * H : .3 * H; on.tools = on.kind === 'bath' ? { rub: bits.sponge, rinse: bits.shower } : { rub: bits.brush, rinse: bits.cup };
    for (const tool of Object.values(on.tools)) { tool.visible = false; tool.scale.setScalar(scale * (tool === bits.shower ? .95 : tool === bits.cup ? 1.1 : 1)); stage.scene.add(tool); } on.at = V(top.x + H * .55, on.kind === 'bath' ? top.y : on.cells[0].p.y - .1 * H, on.plane);
    on.ready = true; this.panel(); this.app.sound.play('pop');
  }
  /** Una salpicadura de barro con sus gotas, pegada a la piel. */
  cell(p, normal, size) {
    const on = this.on, shape = new THREE.Shape(), n = 14, r = Array.from({ length: n }, () => rand(.82, 1.14)); shape.setFromPoints(Array.from({ length: n * 4 }, (_, i) => { const a = i / (n * 4) * Math.PI * 2, q = i / 4, k = Math.floor(q), f = q - k, s = f * f * (3 - 2 * f), l = r[k % n] * (1 - s) + r[(k + 1) % n] * s; return new THREE.Vector2(Math.cos(a) * l * .8, Math.sin(a) * l * .7); })); const drops = Array.from({ length: 3 }, (_, i) => { const d = new THREE.Shape(), a = rand(0, 2) + i * 2.1, q = rand(1.02, 1.2); d.absellipse(Math.cos(a) * q, Math.sin(a) * q * .85, rand(.11, .2), rand(.1, .17), a, Math.PI * 2); return d; });
    const spot = new THREE.Mesh(new THREE.ShapeGeometry([shape, ...drops]), new THREE.MeshBasicMaterial({ color: '#6e4a31', transparent: true, opacity: .8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -90000 })), look = normal.clone().lerp(on.out, .6).normalize();
    spot.position.copy(p).addScaledVector(look, .02); spot.quaternion.setFromUnitVectors(HOLD, look); spot.rotateZ(rand(0, 6)); on.group.add(spot); return { p: p.clone(), out: look, size, spot, pop: 0 };
  }
  /** Boca grande de dibujo: diez dientes en dos filas, cada uno con su sarro. */
  mouth(p, H) {
    const on = this.on, group = on.jaw = new THREE.Group(), flat = (shape, color, z, order) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 16), new THREE.MeshBasicMaterial({ color, toneMapped: false })); m.position.z = z; m.renderOrder = order; group.add(m); return m; };
    const lips = (w, up, down) => { const s = new THREE.Shape(); s.moveTo(-w, up * .55); s.bezierCurveTo(-w * .7, up * 1.05, w * .7, up * 1.05, w, up * .55); s.bezierCurveTo(w * 1.12, -down * .75, w * .55, -down * 1.05, 0, -down * 1.05); s.bezierCurveTo(-w * .55, -down * 1.05, -w * 1.12, -down * .75, -w, up * .55); return s; };
    const w = .178 * H; flat(lips(w * 1.08, w * .62, w * .72), '#5a2a33', 0, 2); flat(lips(w, w * .54, w * .64), '#8f3346', .004, 3); const tongue = new THREE.Shape(); tongue.absellipse(0, -w * .3, w * .46, w * .26, 0, Math.PI * 2); flat(tongue, '#ff8f9c', .006, 4);
    group.position.copy(p); group.quaternion.setFromUnitVectors(HOLD, on.out); on.group.add(group); group.updateMatrix();
    const tooth = (x, y, tw, th, up) => { const s = new THREE.Shape(), r = tw * .34, a = tw / 2 - .002 * H, b = th / 2; s.moveTo(-a, up ? b : -b); s.lineTo(a, up ? b : -b); const e = up ? -b : b, q = up ? r : -r; s.lineTo(a, e + q); s.quadraticCurveTo(a, e, a - r, e); s.lineTo(-a + r, e); s.quadraticCurveTo(-a, e, -a, e + q);
      const mesh = flat(s, '#fffdf4', .009, 5); mesh.position.set(x, y, .009); const bits = [[-.2, .1], [.18, -.16]].map(([dx, dy]) => { const c = new THREE.Shape(); c.absellipse(0, 0, tw * .17, tw * .14, 0, Math.PI * 2); const m = flat(c, '#86a04c', .011, 6); m.position.set(x + dx * tw, y + dy * th, .011); return m; });
      const world = V(x, y, .03).applyQuaternion(group.quaternion).add(p); on.cells.push({ p: world, out: on.out, size: tw * .62, tooth: mesh, bits, pop: 0 }); };
    for (let i = 0; i < 5; i++) { const x = (i - 2) * w * .36, bend = Math.abs(i - 2); tooth(x, w * (.3 - .035 * bend * bend), w * .345, w * (.36 - .03 * bend), true); } for (let i = 0; i < 5; i++) { const x = (i - 2) * w * .3, bend = Math.abs(i - 2); tooth(x, w * (-.42 + .05 * bend * bend), w * .285, w * .27, false); }
  }

  // ---------- Dedo ----------
  /** El dedo, llevado al plano que pasa por delante de ella. */
  under() { const on = this.on, { stage } = this.app, f = on.finger, box = stage.canvas.getBoundingClientRect(), ray = stage.ray(f.x + box.left, f.y + box.top), k = (on.plane - ray.origin.z) / ray.direction.z; return ray.origin.clone().addScaledVector(ray.direction, k); }
  drag() {
    const on = this.on; if (!on?.ready || on.closing) return; const p = this.under(), far = on.last ? Math.hypot(p.x - on.last.x, p.y - on.last.y) / on.H * (on.kind === 'teeth' ? 3 : 1) : 0; on.last = p; on.goal = p; if (!far) return; const f = on.finger;
    on.moved = (on.moved ?? 0) + far; if (on.view.phase !== 'rub') return;
    for (const [i, c] of on.cells.entries()) { const d = Math.hypot(c.at.x - f.x, c.at.y - f.y) / (on.reach * on.scale); if (d < 1) on.rub.set(i, (on.rub.get(i) ?? 0) + far * (1 - d * .45)); }
  }

  // ---------- Marcha ----------
  update(dt) {
    const on = this.on; if (!on) return; const { stage, engine, sound } = this.app, pet = stage.shown; on.clock += dt; on.time += dt; if (!pet?.crown) return this.stop();
    if (!on.arrived) { on.waited += dt; if (on.waited > 25) this.stop(); return; }
    // La cámara se acerca; al llegar se buscan los sitios.
    if (!stage.close) { const H = stage.fx.pet.height, top = pet.crown.getWorldPosition(V()); on.soak = 0; const spot = on.kind === 'teeth' ? (pet.root.getObjectByName('socket_mouth') ?? pet.crown).getWorldPosition(V()) : V(top.x, (top.y + .5) / 2 + .06, top.z); stage.pan.set(0, 0, 0); stage.looking = null; stage.close = Object.assign(spot, { keep: true, span: on.kind === 'teeth' ? .78 * H : 1.5 * H, tilt: on.kind === 'teeth' ? .1 : .3, clear: on.kind === 'teeth' ? 1.1 : 1.5 }); on.near = 0; on.posed = true; }
    on.near += dt; if (!on.ready) { if (on.near > 1.6 && this.bits) this.settle(); else return; }
    const m = pet.crown.matrixWorld.clone().multiply(on.back); on.group.matrix.copy(m); on.group.updateMatrixWorld(true); const { width, height } = stage.size, seen = V(), px = p => { seen.copy(p).project(stage.camera); return { x: (seen.x * .5 + .5) * width, y: (.5 - seen.y * .5) * height }; };
    // Se compara en pantalla, que es donde está el dedo.
    for (const c of on.cells) { c.live = c.p.clone().applyMatrix4(m); c.at = px(c.live); } { const a = on.cells[0].live, b = px(a.clone().add(V(.1))); on.scale = Math.max(1, Math.abs(b.x - on.cells[0].at.x) * 10); }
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
  pour(dt, p) { const on = this.on, { fx } = this.app.stage, bath = on.kind === 'bath', k = bath ? 1 : .3; on.owed = (on.owed ?? 0) + dt * (bath ? 95 : 60); while (on.owed > 1) { on.owed--; fx.sprites.add('drop', p.x + rand(-.13, .13) * k * on.H, p.y + (bath ? .3 : .09) * on.H, p.z + rand(-.03, .05), { vy: rand(-1.8, -1) * k, vx: rand(-.12, .12) * k, gravity: 6 * k, life: .7, size: rand(.03, .06) * (bath ? 1 : .4), alpha: .85, color: Math.random() < .5 ? '#bfeaff' : '#8fd6f7', floor: bath ? .48 : -9 }); } }
  draw(dt, down) {
    const on = this.on, { stage, sound } = this.app, v = on.view, rubbing = down && v.phase === 'rub', moved = on.moved ?? 0; on.moved = 0; on.speed = (on.speed ?? 0) + (moved / Math.max(dt, .01) - (on.speed ?? 0)) * ease(dt, 9);
    // Manchas y espuma.
    on.cells.forEach((c, i) => {
      const dirt = v.dirt[i] ?? 0; c.pop = Math.max(0, c.pop - dt * 2.4); if (c.spot) { c.spot.visible = dirt > .01; c.spot.scale.setScalar(c.size * (.45 + .75 * dirt) * (1 + c.pop * .2)); c.spot.material.opacity = .3 + .5 * Math.min(1, dirt); }
      if (c.tooth) { c.tooth.material.color.set('#fffef8').lerp(this.tan ??= new THREE.Color('#e9c766'), Math.min(1, dirt * 1.1)); c.tooth.scale.setScalar(1 + Math.sin(c.pop * Math.PI) * .16); for (const b of c.bits) { b.visible = dirt > .04; b.scale.setScalar(Math.min(1.1, .3 + dirt)); } }
    });
    const m = this.matrix ??= new THREE.Matrix4(); on.puffs.forEach((q, i) => { const k = clamp(((v.foam[on.cells.indexOf(q.cell)] ?? 0) - q.late) / .4), s = q.size * k * (1 + .06 * Math.sin(on.clock * 4 + i)) + 1e-5, c = q.cell; m.makeScale(s, s * .94, s * (on.kind === 'teeth' ? .5 : 1)); m.setPosition(c.p.x + q.x, c.p.y + q.y, c.p.z + q.z + (on.kind === 'teeth' ? .004 : 0)); on.foam.setMatrixAt(i, m); }); on.foam.instanceMatrix.needsUpdate = true;
    // El utensilio sigue el dedo con algo de inercia; sin dedo, espera a un lado.
    const which = v.phase === 'rinse' ? 'rinse' : 'rub', bath = on.kind === 'bath', side = on.cells[0].live, rest = bath ? V(side.x + .44 * on.H, side.y + .16 * on.H, on.plane) : V(side.x + .34 * on.H, side.y - .24 * on.H, on.plane), goal = down && on.goal ? on.goal.clone() : rest;
    if (which === 'rinse' && down) goal.y += (bath ? .3 : .1) * on.H; const before = on.at.x; on.at.lerp(goal, ease(dt, 20)); const lean = clamp((on.at.x - before) / Math.max(dt, .01) * .3, -.5, .5); on.lean = (on.lean ?? 0) + (lean - (on.lean ?? 0)) * ease(dt, 10);
    for (const [name, tool] of Object.entries(on.tools)) { tool.visible = name === which && !on.closing; if (!tool.visible) continue; tool.position.copy(on.at); if (name === 'rub' && bath) tool.rotation.set(1.25, 0, -on.lean + Math.sin(on.clock * 2) * .04); else if (name === 'rub') { tool.rotation.set(0, Math.PI, -.95 + on.lean * .3); tool.position.x += .054 * on.H; tool.position.y -= .038 * on.H; tool.position.z += .1 * on.H; } else if (bath) tool.rotation.set(.35, 0, -on.lean * .6); else { tool.rotation.set(.2, 0, down ? 1.25 : .1); tool.position.z += .1 * on.H; if (down) tool.position.x += .07 * on.H; } }
    if (rubbing && on.speed > .25) { on.tick = (on.tick ?? 0) + dt * Math.min(2.2, on.speed); if (on.tick > .2) { on.tick = 0; sound.play(bath ? 'scrub' : 'brush', .4); if (on.goal && Math.random() < .7) stage.fx.sprites.add('bubble', on.goal.x + rand(-.1, .1) * on.H, on.goal.y + .05 * on.H, on.goal.z + .06, { vy: rand(.15, .4) * (bath ? 1 : .3), vx: rand(-.2, .2) * (bath ? 1 : .2), life: 1.7, size: rand(.05, .11) * (bath ? 1 : .35), sway: bath ? .2 : .04, color: '#ffffff' }); } }
    // Cara de gusto, y risa si se frota deprisa.
    on.joy = Math.max(0, on.joy - dt); const clip = on.joy > 0 && !(on.kind === 'teeth') ? 'Happy' : rubbing && on.speed > .2 && bath ? 'Pet' : 'Idle'; if (clip !== on.clip) { on.clip = clip; on.time = 0; }
    const left = v[v.phase === 'rub' ? 'dirt' : 'foam'].reduce((a, b) => a + b, 0); if (on.stage !== v.phase) { on.stage = v.phase; on.whole = Math.max(left, .01); }
    const full = Math.round((v.phase === 'rub' ? 0 : 50) + clamp(1 - left / on.whole) * 50), bar = this.bar; bar.firstChild.style.width = (v.finished ? 100 : full) + '%'; bar.setAttribute('aria-valuenow', v.finished ? 100 : full);
  }

  // ---------- Fin ----------
  clear() { const on = this.on, { stage, root, sound } = this.app; this.on = null; stage.groom = null; stage.fx.byHand = false; sound.water(0); if (on.group) { on.group.removeFromParent(); on.group.traverse(m => { if (m.isMesh && !m.userData.shared) { m.geometry.dispose(); m.material.dispose(); } }); on.foam?.dispose(); } for (const tool of Object.values(on.tools ?? {})) tool.removeFromParent(); stage.close = null; root.hidden = true; root.replaceChildren(); document.body.classList.remove('choring'); }
  finish() { this.clear(); this.app.send('careEnd'); this.app.closed?.(); }
  /** Dejarlo a medias: termina por su cuenta. */
  stop() { if (this.on) this.finish(); }
}
