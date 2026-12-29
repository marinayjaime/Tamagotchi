// Física de las cosas sueltas: gravedad, rebote, rozamiento, rodar, chocar con muebles, con la criatura y entre ellas.
// También el viento que levanta la criatura al pasar, que dobla hierba, flores, cortinas y banderines. No afecta al juego.
import * as THREE from '../vendor/three.module.min.js';

const STEP = 1 / 120, G = 9.8;
/** Cómo se comporta cada cosa: radio, rebote, rozamiento con el suelo y si rueda. */
const KINDS = {
  ball: { r: .2, base: .2, bounce: .64, drag: .55, rolls: true, sound: 'boing' }, yarn: { r: .13, base: .13, bounce: .28, drag: 1.5, rolls: true, sound: 'pat' },
  plush: { r: .2, base: .2, bounce: .12, drag: 6, sound: 'pat' }, block: { r: .14, base: .11, bounce: .3, drag: 5, sound: 'knock' },
};

/** Lo que hay que empujar un punto para que quede `r` metros dentro de un contorno. */
function inward(line, x, z, r) {
  let best = 1e9, bx = 0, bz = 0, within = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [ax, az] = line[i], [cx, cz] = line[j], dx = cx - ax, dz = cz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / Math.max(1e-9, dx * dx + dz * dz))), ex = ax + dx * k, ez = az + dz * k, d = Math.hypot(x - ex, z - ez); if (az > z !== cz > z && x < (cx - ax) * (z - az) / (cz - az) + ax) within = !within; if (d < best) { best = d; bx = ex; bz = ez; } }
  if (within && best >= r) return [0, 0]; const k = within ? (r - best) / Math.max(1e-6, best) : -(r + best) / Math.max(1e-6, best); return [(x - bx) * k, (z - bz) * k];
}

export class Physics {
  constructor(uniforms) {
    this.uniforms = uniforms; this.bodies = []; this.grid = null; this.left = 0; this.onHit = null; this.held = null; this.owed = 0;
    this.pet = { x: 0, z: 0, vx: 0, vz: 0, seen: false };
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3(); this.s = new THREE.Vector3();
  }

  setWorld(ground, movers) {
    this.grid = ground; const was = Object.fromEntries(this.bodies.map(b => [b.name, b])); this.bodies = []; this.held = null;
    for (const [name, node] of Object.entries(movers)) {
      const kind = KINDS[name.replace(/(_\d+)+$/, '')];
      if (!kind) continue;
      node.matrixAutoUpdate = false;
      const body = { name, kind, node, home: node.home.clone(), p: node.home.clone(), v: new THREE.Vector3(), turn: node.quaternion.clone(), spin: new THREE.Vector3(), squash: 0, sv: 0, rest: kind.base, size: node.size, stuck: 0, still: 0, ruled: false };
      // Lo que no se ha tocado al decorar se queda donde estaba.
      const old = was[name]; if (old && old.home.distanceTo(body.home) < .05) { body.p.copy(old.p); body.turn.copy(old.turn); body.v.copy(old.v); }
      body.ghost = !!node.userData.ghost; body.rest = body.base = node.home.y; this.bodies.push(body); this.fence(body); this.pose(body);
    }
  }
  body(name) { return this.bodies.find(item => item.name === name); }

  solid(c, r) { const g = this.grid; return c < 0 || r < 0 || c >= g.cols || r * g.cols + c >= g.free.length || g.free[r * g.cols + c] === '0'; }
  /** Saca la cosa de paredes y muebles. Devuelve la dirección del empujón. */
  fence(body) {
    const g = this.grid, R = body.kind.r, p = body.p; let nx = 0, nz = 0;
    for (let pass = 0; pass < 3; pass++) {
      const c0 = Math.floor((p.x - R - g.x0) / g.cell), c1 = Math.floor((p.x + R - g.x0) / g.cell), r0 = Math.floor((p.z - R - g.z0) / g.cell), r1 = Math.floor((p.z + R - g.z0) / g.cell);
      let deep = 0, dx = 0, dz = 0;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (this.solid(c, r)) {
        const x = g.x0 + c * g.cell, z = g.z0 + r * g.cell, qx = Math.max(x, Math.min(x + g.cell, p.x)), qz = Math.max(z, Math.min(z + g.cell, p.z)); let ex = p.x - qx, ez = p.z - qz, d = Math.hypot(ex, ez);
        if (d < 1e-6) { ex = body.p.x - (x + g.cell / 2) || .01; ez = body.p.z - (z + g.cell / 2); d = Math.hypot(ex, ez); if (R > deep) { deep = R; dx = ex / d; dz = ez / d; } }
        else if (R - d > deep) { deep = R - d; dx = ex / d; dz = ez / d; }
      }
      if (deep < 1e-4) break;
      p.x += dx * deep; p.z += dz * deep; nx += dx * deep; nz += dz * deep;
    }
    // Los juguetes son de dentro: no salen por la puerta ni por el borde sin pared.
    const room = this.room; if (room?.line) { const [ux, uz] = inward(room.line, p.x, p.z, R); nx += ux; nz += uz; p.x += ux; p.z += uz; } else if (room) { const x = Math.max(R - room.wide, Math.min(room.wide - R, p.x)), z = Math.max(room.back + R, Math.min(1.2 - R, p.z)); nx += x - p.x; nz += z - p.z; p.x = x; p.z = z; }
    const l = Math.hypot(nx, nz);
    return l > 1e-4 ? [nx / l, nz / l] : null;
  }

  hit(ray) {
    let best = null; const sphere = new THREE.Sphere(), at = new THREE.Vector3();
    for (const body of this.bodies) { if (body.ruled || body.ghost) continue; sphere.set(body.p, Math.max(.22, body.kind.r * 1.25)); if (ray.intersectSphere(sphere, at)) { const far = at.distanceTo(ray.origin); if (!best || far < best.far) best = { far, target: 'toy:' + body.name }; } }
    return best;
  }
  /** El dedo la agarra: la cosa va detrás del dedo con inercia y, al soltarla, sale con la velocidad que llevaba. */
  grab(name) { this.held = this.body(name) || null; if (this.held) { this.held.goal = this.held.p.clone(); this.held.goal.y = .75; } }
  carry(ray) { if (!this.held) return; const at = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -.75), new THREE.Vector3()); if (at) this.held.goal.set(at.x, .75, at.z); }
  release(tapped) {
    const body = this.held; this.held = null;
    if (!body) return;
    if (tapped) { const a = Math.random() * 6.28; body.v.set(Math.cos(a) * 1.1, 3.1, Math.sin(a) * 1.1); } else { body.v.clampLength(0, 5.2); body.v.y = Math.max(body.v.y, 1.4); }
    this.spinFrom(body);
  }
  spinFrom(body) { body.spin.set(body.v.z, 0, -body.v.x).multiplyScalar(body.kind.rolls ? 1 / body.kind.r : 2.2); }

  /** Agita el aire: `amount` según lo fuerte que haya sido. */

  update(dt, pet, discs = []) {
    if (!this.grid) return;
    const me = this.pet;
    if (dt > 0) { const same = me.seen && pet.visible && Math.hypot(pet.x - me.x, pet.z - me.z) < .5; me.vx = same ? (pet.x - me.x) / dt : 0; me.vz = same ? (pet.z - me.z) / dt : 0; }
    Object.assign(me, { x: pet.x, z: pet.z, y: pet.y, seen: pet.visible, r: pet.girth || .3, h: pet.height });
    this.left = Math.min(.1, this.left + dt);
    while (this.left >= STEP) { this.left -= STEP; for (const body of this.bodies) if (!body.ruled) this.advance(body, STEP, discs); this.meet(); }
    for (const body of this.bodies) this.pose(body, dt);
  }

  advance(b, dt, discs) {
    const k = b.kind, p = b.p, v = b.v, me = this.pet;
    if (b === this.held) { v.set((b.goal.x - p.x) * 11, (b.goal.y - p.y) * 11, (b.goal.z - p.z) * 11).clampLength(0, 7); this.spinFrom(b); }
    else v.y -= G * dt;
    p.addScaledVector(v, dt);
    if (p.y < b.rest) {
      p.y = b.rest;
      if (v.y < -.35) { const force = -v.y; b.sv += force * 3.2; if (force > .9) { this.onHit?.(k.sound, Math.min(1, force / 5), p); } v.y = force * k.bounce > .4 ? force * k.bounce : 0; const kept = k.rolls ? .93 : .6; v.x *= kept; v.z *= kept; }
      else v.y = 0;
    }
    if (p.y <= b.rest + .004 && b !== this.held) {
      const slow = Math.exp(-k.drag * dt), speed = Math.hypot(v.x, v.z); v.x *= slow; v.z *= slow; if (speed < .05) v.x = v.z = 0;
      if (k.rolls) b.spin.set(v.z / k.r, 0, -v.x / k.r); else b.spin.multiplyScalar(Math.exp(-14 * dt));
    }
    // Muebles y paredes
    const wall = this.fence(b);
    if (wall) { const into = v.x * wall[0] + v.z * wall[1]; if (into < 0) { v.x -= wall[0] * into * (1 + k.bounce); v.z -= wall[1] * into * (1 + k.bounce); if (into < -.8) this.onHit?.(k.sound, Math.min(1, -into / 5), p); } }
    // La criatura la aparta al andar
    if (me.seen && p.y - k.r < me.y + me.h * .8 && b !== this.held) {
      const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz) || .01, gap = me.r + k.r - d;
      if (gap > 0) {
        const nx = dx / d, nz = dz / d, speed = Math.hypot(me.vx, me.vz), toward = Math.max(0, me.vx * nx + me.vz * nz);
        p.x += nx * gap; p.z += nz * gap; const out = v.x * nx + v.z * nz, want = toward * (k.rolls ? 1.45 : 1.02) + .12; if (out < want) { v.x += nx * (want - out); v.z += nz * (want - out); }
        if (k.rolls && speed > .7 && p.y <= b.rest + .01) { v.y = 1 + speed * .5; this.onHit?.(k.sound, .3, p); }
        // Encajada entre la criatura y un mueble: salta por encima.
        if (this.fence(b)) { b.stuck += dt; if (b.stuck > .12) { b.stuck = 0; p.y = Math.max(p.y, me.y + me.h * .8 + k.r); v.set(-nx * 2.2, 2.4, -nz * 2.2); } } else b.stuck = 0;
      }
    }
    for (const o of discs) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || .01, gap = o.r + k.r - d; if (gap > 0 && p.y - k.r < o.y + .2 && b !== this.held) { const nx = dx / d, nz = dz / d, into = v.x * nx + v.z * nz; p.x += nx * gap; p.z += nz * gap; if (into < 0) { v.x -= nx * into * 1.4; v.z -= nz * into * 1.4; } } }
    // Giro
    const w = b.spin.length(); if (w > .01) b.turn.premultiply(this.q.setFromAxisAngle(this.axis.copy(b.spin).divideScalar(w), w * dt)).normalize();
    // Lo que no rueda acaba de pie.
    if (!k.rolls && p.y <= b.rest + .004 && b !== this.held) { this.axis.set(0, 1, 0).applyQuaternion(b.turn); const up = new THREE.Vector3(0, 1, 0); this.q.setFromUnitVectors(this.axis, up).multiply(b.turn); b.turn.slerp(this.q, Math.min(1, dt * 11)); }
    b.sv += (-b.squash * 520 - b.sv * 17) * dt; b.squash += b.sv * dt;
  }
  /** Choques entre cosas sueltas. */
  meet() {
    for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) {
      const a = this.bodies[i], b = this.bodies[j]; if (a.ruled || b.ruled) continue;
      const n = this.axis.subVectors(b.p, a.p), d = n.length() || .01, gap = a.kind.r + b.kind.r - d;
      if (gap <= 0) continue;
      n.divideScalar(d); if (Math.abs(n.y) < .35) n.setY(0).normalize();
      a.p.addScaledVector(n, -gap / 2); b.p.addScaledVector(n, gap / 2); const speed = (a.v.x - b.v.x) * n.x + (a.v.y - b.v.y) * n.y + (a.v.z - b.v.z) * n.z;
      if (speed > 0) { a.v.addScaledVector(n, -speed * .75); b.v.addScaledVector(n, speed * .75); if (speed > .8) this.onHit?.(a.kind.sound, Math.min(1, speed / 5), b.p); }
      for (const o of [a, b]) o.p.y = Math.max(o.p.y, o.rest);
    }
  }
  /** Un juguete de papel mira siempre a la cámara y rueda sobre sí mismo. */
  leaf(b, dt) {
    const { right, up, near } = this.view, q = Math.max(-.3, Math.min(.3, b.squash)), m = b.node.matrix, k = b.size; if (b.node.userData.rolls && dt > 0) { const go = b.was ? (b.p.x - b.was.x) * right.x + (b.p.z - b.was.z) * right.z : 0; b.roll = (b.roll || 0) - go / b.kind.r; } (b.was ??= new THREE.Vector3()).copy(b.p);
    const c = Math.cos(b.roll || 0), s = Math.sin(b.roll || 0), X = k * (1 + q * .5), Y = k * (1 - q), low = b.node.userData.low || 0; m.makeBasis(right, up, near).scale(this.s.set(X, Y, 1)).multiply(this.m.set(c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); m.setPosition(b.p.x + up.x * low, b.p.y + up.y * low - b.kind.r * Math.max(0, q) * .9, b.p.z + up.z * low); b.node.matrixWorldNeedsUpdate = true;
  }
  pose(b, dt = 0) { if (b.ghost) b.node.visible = b.ruled; if (b.node.userData.paper && this.view) return this.leaf(b, dt); const q = Math.max(-.3, Math.min(.3, b.squash)), k = b.size; this.m.compose(new THREE.Vector3(b.p.x, b.p.y - b.kind.r * Math.max(0, q) * .9, b.p.z), new THREE.Quaternion(), this.s.set(1 + q * .5, 1 - q, 1 + q * .5)); b.node.matrix.copy(this.m).multiply(new THREE.Matrix4().compose(new THREE.Vector3(), b.turn, new THREE.Vector3(k, k, k))); b.node.matrixWorldNeedsUpdate = true; }

  /** El guion la coge en brazos (`ruled`) y luego la suelta con el impulso que llevaba. */
  rule(b, on, v) { if (b.ruled === on) return; b.ruled = on; if (!on && v) { b.v.copy(v).clampLength(0, 3); this.spinFrom(b); } }
}
