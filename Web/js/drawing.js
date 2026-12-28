// La lámina: la escena se pinta primero en un lienzo aparte y encima se repasan con tinta las aristas de dentro de cada cosa
// (el canto de una mesa, la esquina de un muro), que el contorno por fuera no alcanza. Es lo que la convierte en dibujo.
import * as THREE from '../vendor/three.module.min.js';
import { paint, HALF } from './paint.js';

const SHEET = `uniform sampler2D uSheet; uniform vec2 uStep; uniform vec2 uEdge; uniform vec3 uShade; varying vec2 vAt;
  // Cada material guarda en el canal alfa hacia dónde mira; el contorno guarda un 1, así que su borde también se repasa y queda limpio.
  float turn(vec2 d) { float a = texture2D(uSheet, min(vAt + d * uStep, uEdge)).a, b = texture2D(uSheet, min(vAt - d * uStep, uEdge)).a; return abs(a - b); }
  void main() {
    vec4 c = texture2D(uSheet, vAt); float e = max(max(turn(vec2(1., 0.)), turn(vec2(0., 1.))), max(turn(vec2(.7)), turn(vec2(.7, -.7))));
    gl_FragColor = vec4(mix(c.rgb, c.rgb * .22 + vec3(.12, .085, .07) * uShade, smoothstep(.12, .22, e) * .94), 1.);
  }`;

export class Drawing {
  constructor(renderer) {
    this.renderer = renderer; this.size = new THREE.Vector2(); this.on = true;
    this.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uSheet: { value: null }, uStep: { value: new THREE.Vector2() }, uEdge: { value: new THREE.Vector2(1, 1) }, uShade: paint.uShade }, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: SHEET });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material); this.quad.frustumCulled = false; this.eye = new THREE.Camera();
  }
  /** Lo transparente (brillos, humo, agua) se mezcla en color pero no toca el canal donde están las aristas. */
  keep(scene) {
    scene.traverse(node => { for (const m of node.material ? [node.material].flat() : []) {
      if (!m.transparent || m.blending !== THREE.NormalBlending && m.blending !== THREE.AdditiveBlending) continue;
      m.blendSrc = m.premultipliedAlpha ? THREE.OneFactor : THREE.SrcAlphaFactor; m.blendDst = m.blending === THREE.AdditiveBlending ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.blending = THREE.CustomBlending;
    } });
  }
  /** `view`: solo un recuadro de abajo a la izquierda, en puntos de pantalla.
   *  `far`: a qué distancia está lo que se mira; el trazo es igual de gordo que el contorno. */
  render(scene, camera, far, view = null) {
    const { renderer } = this, { x, y } = renderer.getDrawingBufferSize(this.size);
    if (!this.on) { renderer.render(scene, camera); return; }
    if (!this.sheet) { this.sheet = new THREE.WebGLRenderTarget(x, y, { samples: 4, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      // Los colores se guardan ya listos para la pantalla, igual que si se pintara directamente en ella: así las mezclas no cambian.
      this.sheet.isXRRenderTarget = true; this.sheet.texture.internalFormat = 'RGBA8'; this.material.uniforms.uSheet.value = this.sheet.texture; }
    if (this.sheet.width !== x || this.sheet.height !== y) this.sheet.setSize(x, y);
    if (scene !== this.last || (this.beat = (this.beat || 0) + 1) % 30 === 1) { this.last = scene; this.keep(scene); }
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = Math.max(.7, Math.min(3, (view ? view[1] * renderer.getPixelRatio() : y) / (2 * half * far) * .013)); this.material.uniforms.uStep.value.set(w / x, w / y);
    const k = renderer.getPixelRatio(), box = view ? [0, 0, view[0] * k, view[1] * k] : [0, 0, x, y]; this.material.uniforms.uEdge.value.set((box[2] - 1) / x, (box[3] - 1) / y); this.sheet.viewport.set(...box); this.sheet.scissor.set(...box); this.sheet.scissorTest = !!view;
    paint.uInk.value = 1; renderer.setRenderTarget(this.sheet); renderer.render(scene, camera); renderer.setRenderTarget(null); paint.uInk.value = 0;
    const { calls, triangles } = renderer.info.render, was = view && renderer.getViewport(new THREE.Vector4()); if (view) renderer.setViewport(0, 0, x / k, y / k); renderer.render(this.quad, this.eye); if (view) renderer.setViewport(was); renderer.info.render.calls = calls; renderer.info.render.triangles = triangles;
  }
}
