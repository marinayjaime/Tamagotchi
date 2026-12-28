// La criatura sobre fondo transparente, para la llegada: anda, mira y espera mientras detrás pasa la lámina.
import * as THREE from '../../vendor/three.module.min.js';
import { paint } from '../paint.js';

export class Actor {
  constructor(stage, canvas) {
    this.stage = stage; this.canvas = canvas; this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true }); this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setSize(360, 360, false); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(20, 1, .1, 40); this.light = new THREE.Color('#ffffff'); this.shade = new THREE.Color('#d8cbb8'); this.clip = 'Idle'; this.time = 0;
    this.who = { petHolder: new THREE.Group(), gaze: { yaw: 0, pitch: 0, at: null, until: 0 }, spring: { x: 0, vx: 0, z: 0, vz: 0, lastY: 0, lastYaw: 0, lastV: 0 }, mood: ['sparkle', 'open'] };
  }
  async raise(form) {
    const record = this.record = await this.stage.raise(form); if (this.gone) return record.dress.dispose(); this.who.petHolder.add(record.root); this.scene.add(this.who.petHolder);
    const tall = record.height * .66, far = tall / Math.tan(THREE.MathUtils.degToRad(10)); this.camera.position.set(0, record.height * .47 + far * .1, far); this.camera.lookAt(0, record.height * .47, 0);
  }
  play(clip) { if (this.clip !== clip) { this.clip = clip; this.time = 0; } }
  /** `night`: 0 de día, 1 bajo el farol. `side`: hacia dónde va (−1 izquierda, 1 derecha, 0 de frente). */
  draw(dt, night, side = 0) {
    const { record, who } = this; if (!record) return; this.time += dt; const clip = record.actions.has(this.clip) ? this.clip : 'Idle', turn = side * 1.05;
    who.petHolder.rotation.y = turn; record.face_(Math.sin(turn)); record.stand(0, turn); this.stage.follow(record, clip, this.time, true, this.time % 4.1 < .12, dt, who);
    // La luz de aquí no es la de la casa: se pone, se pinta y se deja como estaba.
    const keep = [paint.uLight.value.clone(), paint.uShade.value.clone(), paint.uLampOn.value], dim = 1 - night;
    paint.uLight.value.copy(this.light).setRGB(1 * dim + .98 * night, .98 * dim + .80 * night, .94 * dim + .60 * night); paint.uShade.value.copy(this.shade).multiplyScalar(1 - night * .35); paint.uLampOn.value = 0;
    this.renderer.render(this.scene, this.camera); paint.uLight.value.copy(keep[0]); paint.uShade.value.copy(keep[1]); paint.uLampOn.value = keep[2];
  }
  close() { this.gone = true; this.record?.dress.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
