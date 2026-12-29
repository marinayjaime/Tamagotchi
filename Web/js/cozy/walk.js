// La plaza, el bosque y la playa: la escena ancha de `outdoors.js`, con las historias antiguas ya cerradas (el tiovivo gira, el faro alumbra),
// lo que hay por recoger y quien espera para hablar.
import * as THREE from '../../vendor/three.module.min.js';
import { Outdoors, POSTS } from '../outdoors.js';
import { fetchModel } from '../models.js';
import { SHEETS } from '../scene.js';
import { sheet } from '../paper.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Sitio del juego → escena. */
export const OUT = { plaza: 'market', forest: 'forest', beach: 'beach' };
export const OUT_BIOME = { plaza: 'dewmeadow', forest: 'mistwood', beach: 'pearlcove' };
const DONE = ['nest', 'glade', 'turtle', 'lighthouse', 'carousel', 'boat', 'fair', 'garden', 'well', 'stage', 'wreck'].map(id => ({ id, state: 'done', chapter: 9, tasks: [] }));

export class Walk extends Outdoors {
  constructor(stage, place, stories) { super(stage, OUT[place]); this.tell([...new Set([...DONE.map(one => one.id), ...stories])].map(id => ({ id, state: 'done', chapter: 9, tasks: [] }))); }
  static preload(stage, place) { return SHEETS[OUT[place]] ? sheet(`../Art/paper/scene_${SHEETS[OUT[place]].name}.webp`) : fetchModel(stage.art.prop('out_' + OUT[place])); }
  /** Quien espera aquí: tiene su sitio al lado de la criatura y está a lo suyo. */
  async host(form, scene = null) {
    if (this.friend?.form === form) return; if (this.calling === form) return this.coming; this.calling = form; return this.coming = this.seat_(form, scene);
  }
  async seat_(form, scene) {
    const record = await this.stage.raise(form); await record.prepare(scene?.pose); if (this.over || this.calling !== form) return;
    const holder = new THREE.Group(); holder.add(record.root); const next = { form, record, petHolder: holder, clip: 'Idle', time: 0, turn: .3, beat: 0, left: 0, scene, talk: 0, gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 }, mood: ['sparkle', 'open'] };
    const size = this.stage.presence(record); holder.scale.set(size, size, size);
    // Si ya se está mirando, llega al pasar la hoja, no de golpe.
    this.flip(() => { this.unseat(); record.strike(scene?.pose ?? null); next.foot = this.stage.stepIn(this.ground, holder, { feet: () => record.soles, kind: () => record.look, level: () => 0, strength: 1 }); holder.position.copy(this.beside()); this.scene.add(holder); this.friend = next; this.key = JSON.stringify([this.empty ? null : this.vignette, scene]); });
  }
  unseat() { const f = this.friend; if (!f) return; this.stage.yard.drop(f); this.ground.release(f.foot); f.petHolder.removeFromParent(); f.record.dress.dispose(); this.friend = null; }
  play(dt) {
    super.play(dt); const f = this.friend; if (!f) return; const { record } = f, p = f.petHolder.position;
    f.time += dt; f.talk -= dt; const act = clip => { f.clip = record.actions.has(clip) ? clip : 'Idle'; f.time = 0; return record.actions.get(f.clip)?.getClip().duration; };
    // Si está hablando, habla; si no, sigue con lo suyo.
    if (f.talk > 0) { if (f.clip !== 'Talk') act('Talk'); f.left = 0; } else this.live(dt, f, f.scene ?? { beats: ['Idle:5', 'LookAround', 'Idle:6', 'Happy'] }, act); this.stage.yard.grip(f, f.scene?.hold, record.hand, dt);
    const to = Math.atan2(this.stand.x - p.x, this.stand.z - p.z) * .6; f.turn += (to - f.turn) * Math.min(1, dt * 3); f.petHolder.rotation.y = f.turn;
    if (Math.hypot(this.stand.x - p.x, this.stand.z - p.z) < 3) { (f.gaze.at ??= new THREE.Vector3()).set(this.stand.x, .5, this.stand.z); f.gaze.until = this.stage.clock + .2; }
    record.face_(Math.sin(f.turn)); record.stand(0, f.turn); f.blink = (f.blink ?? 2) - dt; if (f.blink < -.16) f.blink = 1.6 + Math.random() * 3; this.stage.follow(record, f.clip, f.time, true, f.blink < 0, dt, f);
  }
  /** El sitio de quien está a su lado: va con el de la criatura, así nunca se tapan. */
  beside() { const [x, z] = POSTS[this.id][(this.vignette?.spot ?? 0) % this.posts.length].by; return V(x, 0, z); }
  half(one) { if (!one) return .7; const shape = one.body.geometry; shape.boundingBox ?? shape.computeBoundingBox(); return Math.max(-shape.boundingBox.min.x, shape.boundingBox.max.x) * this.stage.presence(one); }
  /** Punto de la pantalla sobre quien espera. */
  overFriend() { const f = this.friend; return f ? this.screen(new THREE.Vector3(f.petHolder.position.x, f.record.stature * f.petHolder.scale.y + .2, f.petHolder.position.z)) : null; }
  /** El hueco que ocupa en pantalla quien espera. */
  friendBox() { const f = this.friend; if (!f) return null; const p = f.petHolder.position, top = this.overFriend(), foot = this.screen(p), w = this.half(f.record) * Math.abs(this.screen(V(p.x + 1, 0, p.z)).x - foot.x) * 1.6; return { x: foot.x - w / 2, y: top.y, w, tall: foot.y - top.y }; }
  /** Lo que se encuentra aquí a esta hora: `me`, la criatura (`null` si no ha venido); `other`, quien espera. Si cambia mientras se mira, se pasa la hoja. */
  show(me, other = null) {
    const key = JSON.stringify([me, other]); if (key === this.key) return; const first = this.key === undefined; this.key = key;
    const { friend } = this, ready = this.sketch = Promise.all([this.stage.shown?.prepare(me?.pose), other && friend?.record.prepare(other.pose)]);
    const apply = () => { this.empty = !me; this.put_(me); const f = this.friend; this.stage.shown?.strike(this.pose); if (f && other) { f.scene = other; f.beat = 0; f.left = 0; f.record.strike(other.pose ?? null); } if (f) f.petHolder.position.copy(this.beside()); };
    first ? apply() : ready.then(() => { if (!this.over && this.key === key) this.flip(apply); });
  }
  /** La ilustración de la criatura aquí. */
  get pose() { return this.vignette?.pose ?? null; }
  close() { this.calling = null; this.unseat(); super.close(); }
}
