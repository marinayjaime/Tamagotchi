// Luz de cuento: cada cosa se ve de su color, plana y mate. Solo hay dos tonos, luz y sombra, con un paso corto entre ambos;
// sin brillos ni degradados, que es lo que hacía que todo pareciera de cerámica.
import * as THREE from '../vendor/three.module.min.js';

/** Colores de luz compartidos por toda la escena; los mueve `Stage` según la hora. */
export const paint = { uLight: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(.82, .76, .84) }, uGrain: { value: 1 }, uInk: { value: 0 }, uSide: { value: 1 },
  // Farolillos de la parcela (posición y fuerza): alumbran lo que se mueve igual que la luz grabada en las paredes.
  uLamps: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uLampOn: { value: 0 },
  /** La luz de dentro de casa, según la hora: de noche, poca y cálida. */
  uCosy: { value: new THREE.Color(1, 1, 1) } };

/** Ángulo de la cámara en toda la app. Muy cerrado y desde lejos: casi no hay perspectiva, como en una ilustración, y las cosas dejan de inflarse. */
export const FOV = 1.2, HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
/** Tinta de acuarela: baja el color, levanta los oscuros y lo acerca todo a un mismo papel crema. */
export const GRADE = `vec3 grade(vec3 c) { vec3 s = pow(max(c, 0.), vec3(1. / 2.2)); float l = dot(s, vec3(.32, .56, .12)); s = mix(vec3(l), s, .90); s = .045 + s * .885; s *= vec3(1.015, .975, .885); return pow(clamp(s, 0., 1.), vec3(2.2)); }`;
/** Lo mismo que hace la lámina con un color bajo la luz del momento: para que el fondo sea el mismo prado que se pisa. */
export function washed(tone, light) { const s = [tone.r * light.r, tone.g * light.g, tone.b * light.b].map(v => Math.pow(Math.max(0, v), 1 / 2.2)), l = s[0] * .32 + s[1] * .56 + s[2] * .12, k = [1.015, .975, .885]; return tone.setRGB(...s.map((v, i) => Math.pow(Math.min(1, (.045 + (l + (v - l) * .9) * .885) * k[i]), 2.2))); }
/** Sombra de contacto: el mismo tono que la sombra de rincón grabada en la parcela. */
export const CORNER = [.72, .62, .54];
const LAMPLIGHT = `uniform vec4 uLamps[16]; varying float vLampLit;
  float lampAt(vec3 p, vec3 n) { float sum = 0.; for (int i = 0; i < 16; i++) { vec3 e = uLamps[i].xyz - p; float r = length(e); sum += max(0., dot(n, e / max(r, .05)) * .75 + .25) * uLamps[i].w / (.55 + r * r) * clamp(1. - r / 6.5, 0., 1.); } return min(1., sum * .8); }`;

const PARS = `uniform vec3 uLight; uniform vec3 uShade; uniform float uInk; uniform float uSide;
  vec3 painted(vec3 tone, vec3 n, float soft, float occ) {
    float lit = 1.;
    #if NUM_DIR_LIGHTS > 0
      vec3 w = inverseTransformDirection(n, viewMatrix); lit = w.y > 0. ? smoothstep(.40, .56, w.y) : 0.; lit = max(lit, .52 * smoothstep(-.08, .10, w.z - w.x * uSide));
    #endif
    #if NUM_DIR_LIGHT_SHADOWS > 0
      lit *= mix(1., getShadowMask(), .42 * smoothstep(.3, .7, inverseTransformDirection(n, viewMatrix).y));
    #endif
    return tone * mix(uShade, uLight, lit) * mix(vec3(.86, .78, .78), vec3(1.), occ);
  }
  ${GRADE}`;

/** Cambia la luz de un material Lambert por la de cuento. `soft`: lo ancho del paso a la sombra; `occ`: expresión GLSL con la sombra de rincón. */
/** `crease`: si sus aristas se repasan con tinta; con un número, se confunde con lo que tenga ese valor (.54, el suelo). */
export function flat(shader, { soft = .08, occ = '1.', after = '', lamps = false, crease = true } = {}) {
  Object.assign(shader.uniforms, paint);
  if (crease === true) shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 inkway; varying float vInkSize;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvInkSize = dot(inkway, inkway) > .01 ? smoothstep(.36, .62, length(inkway)) : 1.;');
  if (lamps) {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LAMPLIGHT}`).replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 here = vec4(transformed, 1.); vec3 way = objectNormal;\n#ifdef USE_INSTANCING\nhere = instanceMatrix * here;\n#endif\nvLampLit = lampAt((modelMatrix * here).xyz, normalize(mat3(modelMatrix) * way)); }');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLampOn; varying float vLampLit;');
    after = 'outgoingLight += diffuseColor.rgb * vec3(1., .66, .34) * vLampLit * uLampOn;' + after;
  }
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n${crease === true ? 'varying float vInkSize;' : ''}\n${PARS}`)
    .replace('#include <opaque_fragment>', `outgoingLight = painted(diffuseColor.rgb, normalize(normal), ${soft.toFixed(3)}, ${occ}) + totalEmissiveRadiance;
      ${after}
      outgoingLight = grade(outgoingLight);
      #include <opaque_fragment>
      #ifdef OPAQUE
      if (uInk > .5) gl_FragColor.a = ${crease === true ? '.5 + .4 * mix(.35, 1., vInkSize) * dot(inverseTransformDirection(normalize(vNormal), viewMatrix), vec3(-.75 * uSide, .10, .65))' : crease ? crease.toFixed(3) : '1.'};
      #endif`);
}

/** Para los vértices de todo lo que se dibuja de pie: con `SHADE`, el mismo dibujo se tumba en el suelo hacia donde manda la luz (`uFall`: caída en x y z por metro de alto, altura del suelo y fuerza). */
export const SHADE = `
  #ifdef SHADE
  uniform vec4 uFall; varying float vHigh; vec4 settle(vec3 p) { vHigh = max(0., p.y - uFall.z); return projectionMatrix * viewMatrix * vec4(p.x + uFall.x * vHigh, uFall.z + .006, p.z + uFall.y * vHigh, 1.); }
  #endif
  `;

/** Aguadas a ras de suelo: se funden con lo de debajo, pero se pintan antes que las hojas de pie, que así nunca quedan cortadas por el suelo. */
export const underfoot = material => Object.assign(material, { transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
/** Recortes con el borde suavizado (`alphaToCoverage`). El borde no puede dejar el lienzo a medio cubrir: el papel de la página asomaba por ahí y dibujaba un hilo claro alrededor de cada cosa. */
export const CUTOUT = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
