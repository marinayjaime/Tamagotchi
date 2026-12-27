// Luz de cuento: cada cosa se ve de su color, plana y mate. Solo hay dos tonos, luz y sombra, con un paso corto entre ambos;
// sin brillos ni degradados, que es lo que hacía que todo pareciera de cerámica.
import * as THREE from '../vendor/three.module.min.js';

/** Colores de luz compartidos por toda la escena; los mueve `Stage` según la hora. */
export const paint = { uLight: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(.82, .76, .84) }, uGrain: { value: 1 },
  // Farolillos de la parcela (posición y fuerza): alumbran lo que se mueve igual que la luz grabada en las paredes.
  uLamps: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uLampOn: { value: 0 } };

/** Sombra de contacto: el mismo tono que la sombra de rincón grabada en la parcela. */
export const CORNER = [.74, .64, .68];
const LAMPLIGHT = `uniform vec4 uLamps[12]; varying float vLampLit;
  float lampAt(vec3 p, vec3 n) { float sum = 0.; for (int i = 0; i < 12; i++) { vec3 e = uLamps[i].xyz - p; float r = length(e); sum += max(0., dot(n, e / max(r, .05)) * .75 + .25) * uLamps[i].w / (.55 + r * r) * clamp(1. - r / 6.5, 0., 1.); } return min(1., sum * .8); }`;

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
export function flat(shader, { soft = .08, occ = '1.', after = '', lamps = false } = {}) {
  Object.assign(shader.uniforms, paint);
  if (lamps) {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LAMPLIGHT}`).replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 here = vec4(transformed, 1.); vec3 way = objectNormal;\n#ifdef USE_INSTANCING\nhere = instanceMatrix * here;\n#endif\nvLampLit = lampAt((modelMatrix * here).xyz, normalize(mat3(modelMatrix) * way)); }');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLampOn; varying float vLampLit;');
    after = 'outgoingLight += diffuseColor.rgb * vec3(1., .66, .34) * vLampLit * uLampOn;' + after;
  }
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
