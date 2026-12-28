// La plaza, el bosque y la playa: la escena ancha de `outdoors.js`, con las historias antiguas ya cerradas (el tiovivo gira, el faro alumbra),
// lo que hay por recoger y quien espera para hablar.
import * as THREE from '../../vendor/three.module.min.js';
import { Outdoors } from '../outdoors.js';
import { fetchModel } from '../models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Sitio del juego → escena. */
export const OUT = { plaza: 'market', forest: 'forest', beach: 'beach' };
export const OUT_BIOME = { plaza: 'dewmeadow', forest: 'mistwood', beach: 'pearlcove' };
const DONE = ['nest', 'glade', 'turtle', 'lighthouse', 'carousel', 'boat', 'fair', 'garden', 'well', 'stage', 'wreck'].map(id => ({ id, state: 'done', chapter: 9, tasks: [] }));

export class Walk extends Outdoors {
  constructor(stage, place, stories) { super(stage, OUT[place]); this.tell([...new Set([...DONE.map(one => one.id), ...stories])].map(id => ({ id, state: 'done', chapter: 9, tasks: [] }))); }
  static preload(stage, place) { return fetchModel(stage.art.prop('out_' + OUT[place])); }
  /** Quien espera aquí: se queda junto a un sitio y mira a quien llega. */
  async host(form, near) {
    if (this.friend?.form === form || this.calling === form) return; this.calling = form; const record = await this.stage.raise(form); if (this.over || this.calling !== form) return;
    const holder = new THREE.Group(), at = near ? this.roomy(near[0], near[2]) : this.beside(this.gap(record), this.half(record)); holder.add(record.root); holder.position.copy(at); this.scene.add(holder);
    this.friend = { form, record, petHolder: holder, clip: 'Wave', time: 0, turn: .3, rest: 2, gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 }, mood: ['sparkle', 'open'] };
    const size = this.stage.presence(record); holder.scale.set(size, size * Math.cos(.6) / Math.cos(this.pitch), size);
  }
  play(dt) {
    super.play(dt); const f = this.friend; if (!f) return; const { record } = f, p = f.petHolder.position;
    f.time += dt; f.rest -= dt; if (f.rest <= 0) { f.clip = f.clip === 'Idle' ? ['LookAround', 'Happy', 'Idle', 'Talk'][Math.floor(Math.random() * 4)] : 'Idle'; f.time = 0; f.rest = f.clip === 'Idle' ? 3 + Math.random() * 3 : record.actions.get(f.clip)?.getClip().duration ?? 1; }
    if (!record.actions.has(f.clip)) f.clip = 'Idle';
    const to = Math.atan2(this.stand.x - p.x, this.stand.z - p.z) * .6; f.turn += (to - f.turn) * Math.min(1, dt * 3); f.petHolder.rotation.y = f.turn;
    if (Math.hypot(this.stand.x - p.x, this.stand.z - p.z) < 3) { (f.gaze.at ??= new THREE.Vector3()).set(this.stand.x, .5, this.stand.z); f.gaze.until = this.stage.clock + .2; }
    record.face_(Math.sin(f.turn)); record.stand(0, f.turn); this.stage.follow(record, f.clip, f.time, f.clip === 'Idle', false, dt, f);
  }
  tick(dt, time) { const { petHolder } = this.stage; super.tick(dt, time); if (this.empty && petHolder.visible) petHolder.visible = false; }
  /** Un sitio a su lado, a la vista y sin pisarla: cuanto más cerca de la distancia pedida y de su misma altura, mejor. */
  beside(gap, wide) {
    const { x, z } = this.stand, [c0, r0] = this.cell(x, z), { cell } = this.info.ground, reach = Math.round((gap + .8) / cell), side = Math.round(.4 / cell), at = this.screen(V(x, 0, z)), meter = Math.abs(this.screen(V(x + 1, 0, z)).x - at.x), screen = this.stage.size.width; let best = null, most = -1e9;
    for (let r = r0 - reach; r <= r0 + reach; r++) for (let c = c0 - reach; c <= c0 + reach; c++) {
      const p = this.centre(c, r), apart = Math.abs(p.x - x), edge = this.screen(p).x, half = wide * meter, out = Math.max(0, half + 14 - edge, edge + half + 14 - screen) / meter;
      const good = -6 * Math.max(0, gap - apart) - Math.max(0, apart - gap) - 12 * out - .8 * Math.abs(p.z - z) + (p.x > x ? .15 : 0); if (good <= most) continue;
      let ok = true; for (let i = -side; i <= side && ok; i++) for (let j = -2; j <= 2 && ok; j++) ok = this.open(c + i, r + j); if (ok) { most = good; best = p; }
    }
    return best ?? this.roomy(x + gap, z - .1);
  }
  /** Lo que se separan para no pisarse: medio ancho de cada lámina, colas incluidas. */
  gap(record) { return Math.max(1.5, this.half(record) + this.half(this.stage.shown) + .1); }
  half(one) { if (!one) return .7; const shape = one.body.geometry; shape.boundingBox ?? shape.computeBoundingBox(); return Math.max(-shape.boundingBox.min.x, shape.boundingBox.max.x) * this.stage.presence(one); }
  /** Punto de la pantalla sobre quien espera. */
  overFriend() { const f = this.friend; return f ? this.screen(new THREE.Vector3(f.petHolder.position.x, f.record.height * f.petHolder.scale.y + .2, f.petHolder.position.z)) : null; }
  /** El hueco que ocupa en pantalla quien espera. */
  friendBox() { const f = this.friend; if (!f) return null; const p = f.petHolder.position, top = this.overFriend(), foot = this.screen(p), w = this.half(f.record) * Math.abs(this.screen(V(p.x + 1, 0, p.z)).x - foot.x) * 1.6; return { x: foot.x - w / 2, y: top.y, w, tall: foot.y - top.y }; }
  /** Va hasta quien espera. */
  meet() { const p = this.friend?.petHolder.position; if (!p) return; const way = this.route(p.x + this.gap(this.friend.record) * (this.stand.x < p.x ? -1 : 1), p.z + .15); if (way) { this.path = way; this.pan.set(0, 0, 0); } }
  close() { const f = this.friend; this.calling = null; if (f) { f.petHolder.removeFromParent(); f.record.dress.dispose(); this.friend = null; } super.close(); }
}
