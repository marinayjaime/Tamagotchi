// La plaza, el bosque y la playa: la escena ancha de `outdoors.js`, con las historias antiguas ya cerradas (el tiovivo gira, el faro alumbra),
// lo que hay por recoger y quien espera para hablar.
import * as THREE from '../../vendor/three.module.min.js';
import { Outdoors } from '../outdoors.js';
import { fetchModel } from '../models.js';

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
    const holder = new THREE.Group(), at = this.nearest(near ? near[0] : this.stand.x + 1.7, near ? near[2] : this.stand.z - .1); holder.add(record.root); holder.position.copy(at); this.scene.add(holder);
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
  /** Punto de la pantalla sobre quien espera. */
  overFriend() { const f = this.friend; return f ? this.screen(new THREE.Vector3(f.petHolder.position.x, f.record.height * f.petHolder.scale.y + .2, f.petHolder.position.z)) : null; }
  /** Va hasta quien espera. */
  meet() { const p = this.friend?.petHolder.position; if (!p) return; const way = this.route(p.x + (this.stand.x < p.x ? -1.5 : 1.5), p.z + .15); if (way) { this.path = way; this.pan.set(0, 0, 0); } }
  close() { const f = this.friend; this.calling = null; if (f) { f.petHolder.removeFromParent(); f.record.dress.dispose(); this.friend = null; } super.close(); }
}
