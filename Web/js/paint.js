// Luz de cuento: cada cosa se ve de su color, plana y mate. Solo hay dos tonos, luz y sombra, con un paso corto entre ambos;
// sin brillos ni degradados, que es lo que hacía que todo pareciera de cerámica.
import * as THREE from '../vendor/three.module.min.js';

/** Colores de luz compartidos por toda la escena; los mueve `Stage` según la hora. */
export const paint = { uLight: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(.82, .76, .84) }, uGrain: { value: 1 } };

const PARS = `uniform vec3 uLight; uniform vec3 uShade;
  vec3 painted(vec3 tone, vec3 n, float soft, float occ) {
    float lit = 1.;
    #if NUM_DIR_LIGHTS > 0
      lit = smoothstep(-.12 - soft, .16 + soft, dot(n, directionalLights[0].direction));
    #endif
    #if NUM_DIR_LIGHT_SHADOWS > 0
      lit *= mix(1., getShadowMask(), .92);
    #endif
    return tone * mix(uShade, uLight, lit) * mix(vec3(.74, .64, .68), vec3(1.), occ);
  }`;

/** Cambia la luz de un material Lambert por la de cuento. `soft`: lo ancho del paso a la sombra; `occ`: expresión GLSL con la sombra de rincón. */
export function flat(shader, { soft = .08, occ = '1.', after = '' } = {}) {
  Object.assign(shader.uniforms, paint);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n${PARS}`)
    .replace('#include <opaque_fragment>', `outgoingLight = painted(diffuseColor.rgb, normalize(normal), ${soft.toFixed(3)}, ${occ}) + totalEmissiveRadiance;
      ${after}
      #include <opaque_fragment>`);
}

/** Contorno: la misma malla del revés, algo más gorda y del color de la pieza pero más oscuro. Es lo que la convierte en dibujo. */
export function outline(thickness, { skinned = false, tone = 'vColor.rgb', head = '', grow = '', uniforms = {} } = {}) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, paint, uniforms, { uThick: { value: thickness } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uThick; varying float vFar;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec3 out_ = ${skinned ? 'objectNormal' : 'normal'}; vec3 n = normalize(normalMatrix * out_); float w = uThick * clamp(-mvPosition.z / 14., .55, 1.7); mvPosition.xyz += n * w; gl_Position = projectionMatrix * mvPosition; vFar = -mvPosition.z; }`);
    if (grow) shader.vertexShader = shader.vertexShader.replace('uniform float uThick;', 'uniform float uThick; uniform float uLength;').replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${grow}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uShade; varying float vFar; ${head}`)
      .replace('#include <color_fragment>', `vec3 ink = pow(${tone}, vec3(2.2)); diffuseColor.rgb = ink * ink * .55 * uShade + ink * .12 * uShade;`);
  };
  material.customProgramCacheKey = () => 'ink' + skinned + tone.length + grow.length;
  return material;
}
