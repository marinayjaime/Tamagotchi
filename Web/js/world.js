// Lo que comparten todos los dibujos: hora, luz y tiempo. Y la parcela, que solo trae sitios: lo que se ve es la lámina.
import * as THREE from '../vendor/three.module.min.js';

export function worldUniforms() {
  return { uSky: { value: new THREE.Color() }, uTime: { value: 0 }, uLamp: { value: 0 }, uGlow: { value: .3 }, uPane: { value: new THREE.Color('#cfe9f5') }, uPaneLow: { value: new THREE.Color('#fff3d6') }, uWind: { value: 1 },
    // El tiempo: nieve, suelo mojado, lluvia, nubes y niebla de 0 a 1; la casa (medio ancho, fondo, frente, alto) y cuánto pesa cada estación.
    uSnow: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uCloud: { value: 0 }, uMist: { value: 0 }, uHome: { value: new THREE.Vector4(3.9, -5.4, 1.2, 2.44) }, uTurn: { value: new THREE.Vector4() } };
}

/** La parcela de un bioma: sus anclas y sus medidas. */
export function dressWorld(gltf, uniforms) {
  const root = gltf.scene, info = root.getObjectByName('world').userData; uniforms.uSky.value.set(info.sky);
  return { root, info };
}
