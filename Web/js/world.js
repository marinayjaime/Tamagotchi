// Dibuja la parcela: materiales mates con textura de madera, lana o piedra, agua en movimiento, hierba y luz de farolillos.
import * as THREE from '../vendor/three.module.min.js';
import { flat, outline } from './paint.js';

// ---------- Texturas de detalle, generadas en el dispositivo ----------
let detail = null;
function detailMaps() {
  if (detail) return detail;
  const S = 256, seed = 97, hash = (x, y) => { let n = (x * 374761393 + y * 668265263 + seed * 1274126177) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const noise = (x, y, px, py) => {      // ruido suave que se repite cada (px, py)
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a, n) => ((a % n) + n) % n;
    const a = hash(m(xi, px), m(yi, py)), b = hash(m(xi + 1, px), m(yi, py)), c = hash(m(xi, px), m(yi + 1, py)), d = hash(m(xi + 1, px), m(yi + 1, py));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (u, v, px, py) => noise(u * px, v * py, px, py) * .55 + noise(u * px * 2, v * py * 2, px * 2, py * 2) * .3 + noise(u * px * 4, v * py * 4, px * 4, py * 4) * .15;
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const make = f => { const data = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = f(x / S, y / S); data.set([c[0] * 255, c[1] * 255, c[2] * 255, 255].map(q => Math.max(0, Math.min(255, q))), (y * S + x) * 4); }
    const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const a = make((u, v) => {
    const ring = Math.sin((v * 9 + fbm(u, v, 2, 6) * 1.6) * Math.PI * 2), wood = .5 + ring * .16 + (fbm(u, v, 3, 40) - .5) * .5;
    const kx = u * 14, ky = v * 14, fx = kx % 1 - .5, knit = .28 + .85 * (1 - Math.min(1, Math.abs(((ky + Math.abs(fx) * 1.1) % 1) - .5) * 2)) * (1 - Math.abs(Math.abs(fx) - .25) * 2.2) + (hash(Math.floor(kx), Math.floor(ky)) - .5) * .1;
    return [wood, knit, .5 + (fbm(u, v, 5, 5) - .5) * .75 + (fbm(u, v, 24, 6) - .5) * .3];
  });
  const b = make((u, v) => {
    const soil = .5 + (fbm(u, v, 7, 7) - .5) * .9 + (hash(u * S | 0, v * S | 0) - .5) * .16, stone = .5 + (fbm(u, v, 4, 4) - .5) * .8 - .3 * step(.04, 0, Math.abs(fbm(u, v, 3, 3) - .5));
    const tx = Math.abs((u * 4) % 1 - .5), ty = Math.abs((v * 4) % 1 - .5), edge = Math.max(tx, ty), tile = .56 - .42 * step(.455, .485, edge) + .12 * step(.40, .45, edge) + (hash(Math.floor(u * 4), Math.floor(v * 4)) - .5) * .14;
    return [soil, stone, tile];
  });
  return detail = { a, b };
}

const HAZE = `gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, smoothstep(11.2, 18.5, length(vPlace.xz - vec2(0., -.8))) * .97);`;
const VARY = 'varying vec3 vPlace;';

function patch(material, key, shared, vertexHead, vertexBody, fragmentHead, colour, light, look = {}) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VARY}\n${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    if (!vertexBody.includes('vPlace =')) shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uSky; uniform float uTime; ${VARY}\n${fragmentHead}`)
      .replace('#include <color_fragment>', colour).replace('#include <aomap_fragment>', light).replace('#include <fog_fragment>', HAZE);
    flat(shader, look);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

export function worldUniforms() {
  const { a, b } = detailMaps();
  return { uSky: { value: new THREE.Color() }, uTime: { value: 0 }, uLamp: { value: 0 }, uGlow: { value: .3 }, uPane: { value: new THREE.Color('#cfe9f5') }, uPaneLow: { value: new THREE.Color('#fff3d6') }, uWind: { value: 1 }, uPress: { value: new THREE.Vector4(0, 0, .6, 0) }, uGust: { value: new THREE.Vector4(0, 0, 1.5, 0) }, uFineA: { value: a }, uFineB: { value: b } };
}

/** `loose`: piezas sueltas que se mueven; no llevan luz grabada, así que la calculan al vuelo. */
function toyMaterial(shared, loose = false, nook = false) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }), nook ? 'nook' : loose ? 'loose' : 'toy', shared,
    'attribute vec4 _detail; uniform float uTime; uniform float uWind; uniform vec4 uPress; uniform vec4 uGust; varying vec4 vDetail; varying float vAO; varying vec3 vFine; varying vec3 vFace;',
    `vec3 spot = position * 24.; vDetail = _detail; vAO = color.a; vFine = spot; vFace = normal;
     { float w = _detail.y * uWind; float g = sin(uTime * .9 + spot.x * .6 + spot.z * .5) * .5 + .5; transformed.x += w * (.05 * sin(uTime * 1.9 + spot.x * 2.3 + spot.y * 1.7) + .06 * g) / 24.; transformed.z += w * .045 * sin(uTime * 1.6 + spot.z * 2.1 + spot.y) / 24.;
       if (w > 0.) { vec2 way = spot.xz - uPress.xy; float d = length(way); vec2 push = way / max(d, .04) * (1. - smoothstep(uPress.z * .35, uPress.z, d)) * uPress.w; vec2 off = spot.xz - uGust.xy; float e = length(off); push += off / max(e, .3) * (1. - smoothstep(.2, uGust.z, e)) * uGust.w; transformed.xz += push * w * .55 / 24.; } }`,
    `${nook ? 'uniform sampler2D uNook;' : ''} uniform float uLamp; uniform float uGlow; uniform vec3 uPane; uniform vec3 uPaneLow; uniform sampler2D uFineA; uniform sampler2D uFineB; varying vec4 vDetail; varying float vAO; varying vec3 vFine; varying vec3 vFace;`,
    `vec3 tone = pow(vColor.rgb, vec3(2.2)); int code = int(vDetail.x * 32. + .5), kind = code / 3, axis = code - kind * 3; float fine = .5, force = 0.;
     vec3 face = abs(vFace); vec2 q = face.y > .62 ? vFine.xz : face.x > face.z ? vFine.zy : vFine.xy;
     if (kind == 1) q = axis == 0 ? vec2(vFine.x, vFine.y + vFine.z) : axis == 1 ? vec2(vFine.y, vFine.x + vFine.z) : vec2(vFine.z, vFine.x + vFine.y);
     if (kind == 1) { fine = texture2D(uFineA, q * vec2(.55, 1.35)).r; force = .20; }
     else if (kind == 2) { fine = texture2D(uFineA, q * 2.1).g; force = .22; }
     else if (kind == 3) { fine = texture2D(uFineA, q * .55).b; force = .10; }
     else if (kind == 4) { fine = texture2D(uFineB, q * .42).r; force = .16; }
     else if (kind == 5) { fine = texture2D(uFineB, q * .8).g; force = .14; }
     else if (kind == 6) { fine = texture2D(uFineB, q * 1.25).b; force = .22; }
     float pane = kind == 7 ? 1. : 0.;
     tone *= 1. + (fine - .5) * force;
     diffuseColor.rgb = tone * (1. - pane); diffuseColor.a = 1.;`,
    `totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .34) * vDetail.w * uLamp;
     totalEmissiveRadiance += tone * vec3(1., .86, .62) * vDetail.z * uGlow;
     if (pane > .5) { float s = step(.45, fract(vFine.y * .5 + .1)); vec3 view = mix(uPaneLow, uPane, s); view += .14 * step(abs(fract((vFine.x + vFine.z + vFine.y) * .7) - .5), .07); totalEmissiveRadiance += view * view; }`, { soft: .05, occ: 'smoothstep(.12, .62, vAO)' + (nook ? ' * (1. - .5 * texture2D(uNook, (vPlace.xz - vec2(-7., -10.4)) / vec2(14., 12.8)).r * (1. - smoothstep(.05, .7, vPlace.y)))' : ''), lamps: loose });
}

/** `nook`: además se oscurece junto a paredes y muebles, según el plano de la casa. */
export const looseMaterial = (shared, nook = false) => toyMaterial(shared, true, nook);

export function waterMaterial(shared) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true }), 'water', shared,
    'attribute vec4 _detail; uniform float uTime; varying vec4 vDetail; varying vec2 vFlow;',
    `vDetail = _detail; vFlow = uv; if (_detail.y < .9) transformed.y += .012 * sin(uTime * 2.1 + position.x * 5.) + .010 * sin(uTime * 1.7 + position.z * 6.3); else transformed.z += .025 * sin(uTime * 7. + position.y * 9. + position.x * 14.);`,
    `varying vec4 vDetail; varying vec2 vFlow; uniform float uLamp;
     uniform sampler2D uFineA;
     float ripple(vec2 p) { float a = texture2D(uFineA, p * .34 + vec2(uTime * .018, uTime * .011)).b, b = texture2D(uFineA, p.yx * .41 - vec2(uTime * .015, uTime * .021)).b; return 1. - smoothstep(.0, .055, abs(a - b)); }`,
    `vec3 tone = pow(vColor.rgb, vec3(2.2)); float speed = vDetail.y;
     vec2 q = vFlow; q.y -= uTime * (speed > .9 ? 1.9 : speed * 1.3);
     float lines = speed > .9 ? smoothstep(.35, 1.1, sin(q.x * 52. + sin(q.y * 2.3 + q.x * 6.) * 1.1) * .35 + sin(q.x * 23. + 1.) * .25 + .45 + .22 * sin(q.y * 6. + q.x * 17.)) : ripple(q) * .75;
     float wave = sin(vDetail.x * 16. - uTime * 2.4 + sin(vPlace.x * 7.) + sin(vPlace.z * 6.)) * .5 + .5;
     float foam = smoothstep(.55, .62, vDetail.x * (.72 + .5 * wave)) ;
     tone = mix(tone * vec3(.78, .92, 1.02), mix(tone, vec3(1.), .62), lines * (speed > .9 ? .75 : .6)); tone = mix(tone, vec3(.96, 1., 1.), foam * .92);
     diffuseColor.rgb = tone; diffuseColor.a = mix(.84, .97, max(foam, step(.9, speed)));`,
    `totalEmissiveRadiance += diffuseColor.rgb * (.10 + .22 * lines) * (1. - uLamp * .55);`);
}

// Manojos: cada punto del modelo es una mata; aquí se repite una mata tipo.
function blades(count, height, width) {
  const v = [], h = [], index = [];
  for (let i = 0; i < count; i++) {
    const a = i / count * 6.283 + .4, lean = .35 + .3 * ((i * 7) % 5) / 5, k = height * (.7 + .3 * ((i * 3) % 4) / 3), c = Math.cos(a), s = Math.sin(a), r = .02 + .03 * (i % 3), base = v.length / 3;
    for (const [t, w] of [[0, 1], [.5, .8], [1, 0]]) { const out = r + lean * k * t * t; for (const side of w ? [-1, 1] : [0]) v.push(c * out - s * side * w * width, k * t, s * out + c * side * w * width), h.push(t); }
    index.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  return shape(v, h, index);
}
function bloom() {
  const v = [], h = [], index = [], y = .15;
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, base = v.length / 3; for (const [r, d, up] of [[0, 0, .012], [.034, -.55, .02], [.062, 0, .008], [.034, .55, .02]]) v.push(Math.cos(a + d) * r, y + up, Math.sin(a + d) * r), h.push(1); index.push(base, base + 2, base + 1, base, base + 3, base + 2); }
  const base = v.length / 3; for (const [x, k] of [[-.006, 0], [.006, 0], [0, y]]) v.push(x, k, 0), h.push(.0); index.push(base, base + 1, base + 2);
  const core = v.length / 3; for (let i = 0; i < 5; i++) v.push(Math.cos(i * 1.2566) * .017, y + .024, Math.sin(i * 1.2566) * .017), h.push(2); index.push(core, core + 2, core + 1, core, core + 3, core + 2, core, core + 4, core + 3);
  return shape(v, h, index);
}
function shape(v, h, index) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('level', new THREE.Float32BufferAttribute(h, 1)); g.setIndex(index); return g; }
function scatterMaterial(shared) {
  return patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'scatter', shared,
    'attribute float level; uniform float uTime; uniform float uWind; uniform vec4 uPress; uniform vec4 uGust; varying float vLevel;',
    `vLevel = level; { vec3 root = instanceMatrix[3].xyz; float g = sin(uTime * .9 + root.x * .6 + root.z * .5) * .5 + .5; transformed.x += position.y * uWind * (.16 * sin(uTime * 2.1 + root.x * 3. + root.z * 2.) + .30 * g); vPlace = root;
       { vec2 way = root.xz - uPress.xy; float d = length(way); vec2 push = way / max(d, .04) * (1. - smoothstep(uPress.z * .35, uPress.z, d)) * uPress.w; vec2 off = root.xz - uGust.xy; float e = length(off); push += off / max(e, .3) * (1. - smoothstep(.2, uGust.z, e)) * uGust.w; transformed.xz += push * position.y * 1.1; transformed.y *= 1. - .35 * min(1., length(push)); } }`,
    'varying float vLevel;',
    `diffuseColor.rgb = pow(vColor, vec3(2.2)); diffuseColor.rgb = vLevel > 1.5 ? vec3(1., .72, .12) : vLevel < .01 ? diffuseColor.rgb * .55 : mix(diffuseColor.rgb * .72, diffuseColor.rgb * 1.22, vLevel);`, '', { soft: .6 });
}

export function dressWorld(gltf, uniforms) {
  const root = gltf.scene, info = root.getObjectByName('world').userData, toy = toyMaterial(uniforms), loose = toyMaterial(uniforms, true), water = waterMaterial(uniforms), scatter = scatterMaterial(uniforms), solid = [], points = [], inks = [], ink = outline(.011);
  root.traverse(node => { if (node.isMesh) points.push(node); });
  for (const node of points) {
    if (node.name.startsWith('scatter_')) {
      const p = node.geometry.attributes.position, q = node.geometry.attributes.uv, c = node.geometry.attributes.color, flower = node.name.endsWith('bloom');
      const many = new THREE.InstancedMesh(flower ? bloom() : blades(5, .17, .026), scatter, p.count), m = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), colour = new THREE.Color();
      for (let i = 0; i < p.count; i++) { many.setMatrixAt(i, m.compose(at.fromBufferAttribute(p, i), turn.setFromAxisAngle(up, q.getX(i)), size.setScalar(q.getY(i)))); many.setColorAt(i, colour.setRGB(c.getX(i), c.getY(i), c.getZ(i))); }
      many.receiveShadow = true; many.frustumCulled = false; many.name = node.name; node.parent.add(many); node.parent.remove(node); node.geometry.dispose();
    } else if (node.name.startsWith('water')) { node.material = water; node.receiveShadow = true; node.renderOrder = 1; }
    else { const free = /^(mover|site|fill)_/.test(node.name); node.material = free ? loose : toy; if (!/zone_2\d/.test(node.name)) inks.push(node); node.castShadow = !/zone_2\d/.test(node.name); node.receiveShadow = true; solid.push(node); }
  }
  for (const node of inks) { const line = new THREE.Mesh(node.geometry, ink); line.position.copy(node.position); line.quaternion.copy(node.quaternion); line.scale.copy(node.scale); line.name = 'ink'; node.parent.add(line); if (/^(mover|site|fill)_/.test(node.name)) { node.add(line); line.position.set(0, 0, 0); line.quaternion.identity(); line.scale.setScalar(1); } }
  uniforms.uSky.value.set(info.sky);
  return { root, info, solid, materials: [toy, loose, water, scatter, ink] };
}
