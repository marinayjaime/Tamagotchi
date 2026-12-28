// Dibuja la parcela: materiales mates con textura de madera, lana o piedra, agua en movimiento, hierba y luz de farolillos.
import * as THREE from '../vendor/three.module.min.js';
import { flat, outline, smoothInk } from './paint.js';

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
  const make = f => { const data = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = f(x / S, y / S); data.set([c[0] * 255, c[1] * 255, c[2] * 255, (c[3] ?? 1) * 255].map(q => Math.max(0, Math.min(255, q))), (y * S + x) * 4); }
    const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const a = make((u, v) => {
    const ring = Math.sin((v * 9 + fbm(u, v, 2, 6) * 1.6) * Math.PI * 2), wood = .5 + ring * .16 + (fbm(u, v, 3, 40) - .5) * .5;
    // Vetas a tinta: pocas, largas y con cortes, como trazadas a mano.
    const vein = Math.abs((v * 4 + fbm(u, v, 2, 3) * 1.5) % 1 - .5), stroke = 1 - step(.055, .03, vein) * step(.44, .54, fbm(u, (v * 4 | 0) / 4 + .1, 5, 2));
    const kx = u * 14, ky = v * 14, fx = kx % 1 - .5, knit = .28 + .85 * (1 - Math.min(1, Math.abs(((ky + Math.abs(fx) * 1.1) % 1) - .5) * 2)) * (1 - Math.abs(Math.abs(fx) - .25) * 2.2) + (hash(Math.floor(kx), Math.floor(ky)) - .5) * .1;
    return [wood, knit, .5 + (fbm(u, v, 5, 5) - .5) * .75 + (fbm(u, v, 24, 6) - .5) * .3, stroke];
  });
  const b = make((u, v) => {
    const soil = .5 + (fbm(u, v, 7, 7) - .5) * .9 + (hash(u * S | 0, v * S | 0) - .5) * .16, stone = .5 + (fbm(u, v, 4, 4) - .5) * .8 - .3 * step(.04, 0, Math.abs(fbm(u, v, 3, 3) - .5));
    const tx = Math.abs((u * 4) % 1 - .5), ty = Math.abs((v * 4) % 1 - .5), edge = Math.max(tx, ty), tile = .56 - .42 * step(.455, .485, edge) + .12 * step(.40, .45, edge) + (hash(Math.floor(u * 4), Math.floor(v * 4)) - .5) * .14;
    return [soil, stone, tile];
  });
  return detail = { a, b };
}

const HAZE = `{ float out_ = outdoors(vPlace); if (uMist > .02) { float drift = texture2D(uFineA, vPlace.xz * .05 + vec2(uTime * .006, 0.)).b, low = 1. - smoothstep(0., 1.9, vPlace.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, clamp(uMist * out_ * (.16 + low * (.18 + .55 * smoothstep(.35, .7, drift))) * smoothstep(1., 5., length(vPlace.xz - vec2(0., 1.))), 0., .85)); }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, max(smoothstep(17. - 6. * uMist, 23. - 8. * uMist, length(vPlace.xz - vec2(0., -.8))), smoothstep(16., 22., vPlace.z))); }`;
// En el valle cada isla lleva su propio dibujo de nieve y hojas: el sitio se mide en la isla y la bruma, en el mundo.
const AFAR = HAZE.replace('smoothstep(17. - 6. * uMist, 23. - 8. * uMist,', 'smoothstep(11.2 - 3.4 * uMist, 18.5 - 5.5 * uMist,').replace('smoothstep(16., 22., vPlace.z)', '0.').replaceAll('vPlace.xz - vec2(0., -.8)', 'vReal.xz - vec2(0., -.8)');
const VARY = 'varying vec3 vPlace;';
/** El tiempo sobre las cosas: nieve en lo que mira al cielo, tierra mojada, gotas, sombras de nubes y el color de la estación. Dentro de casa no entra nada. */
const WEATHER = `uniform float uSnow; uniform float uWet; uniform float uRain; uniform float uCloud; uniform float uMist; uniform vec4 uHome; uniform vec4 uTurn; uniform sampler2D uFineA; uniform sampler2D uFineB;
  float outdoors(vec3 p) { return 1. - step(abs(p.x), uHome.x + .26 * max(0., p.y) - .01) * step(uHome.y, p.z) * step(p.z, uHome.z + .02) * step(p.y, uHome.w); }
  float ripples(vec2 p, float pace) { vec2 g = floor(p), f = fract(p) - .5; float h = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5453), t = fract(uTime * pace + h * 7.), d = length(f - (vec2(h, fract(h * 17.3)) - .5) * .5); return smoothstep(.07, .02, abs(d - t * .4)) * (1. - t) * step(fract(h * 5.1), uRain); }
  vec2 lot(vec2 g) { return fract(sin(vec2(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)))) * 43758.5453); }
  // Charcos: manchas redondeadas sueltas, siempre en los mismos sitios.
  float puddles(vec2 p) { vec2 q = p / 1.9 + .18 * vec2(sin(p.y * 2.1), sin(p.x * 1.8 + 1.)), g = floor(q), f = fract(q) - .5; vec2 h = lot(g); float r = (.17 + .17 * h.y) * step(h.x, .42) * uWet, d = length((f - (h.yx - .5) * .3) * vec2(1., 1.25)); return smoothstep(r, r - .05, d) * step(.05, r); }
  vec3 season(vec3 tone, vec3 p, float leaf) {
    float green = smoothstep(.0, .07, tone.g - max(tone.r * .92, tone.b)), odd = 1. - green;
    float bright = dot(tone, vec3(.3, .6, .1)), patch_ = texture2D(uFineA, p.xz * .11 + p.y * .03).b;
    vec3 cube = floor(p * 5.2), in_ = fract(p * 5.2) - .5; vec2 bud = lot(cube.xy + cube.z * 17.3); float speck = step(bud.x, .34) * smoothstep(.46, .36, length(in_ - vec3(bud.yx - .5, bud.y - .5) * .25));
    vec3 fall = mix(mix(vec3(.93, .33, .06), vec3(.98, .62, .10), smoothstep(.42, .56, patch_)), vec3(.78, .16, .08), smoothstep(.60, .70, patch_)) * (.35 + bright * 1.9), dry = vec3(.80, .62, .24) * (.25 + bright * 1.9);
    vec3 autumn = mix(tone, mix(dry, fall, leaf), mix(.34, .86, leaf)), winter = mix(tone, mix(vec3(bright), vec3(.62, .60, .44) * (.3 + bright * 1.6), .5), mix(.5, .55, leaf));
    vec3 spring = mix(tone * vec3(1.04, 1.08, .92), vec3(1., .66, .74) * (.7 + bright), leaf * smoothstep(1.1, 1.8, p.y) * speck * .9), summer = tone * vec3(1.05, 1.03, .88);
    // Hojas caídas en la hierba; pétalos donde no la hay verde.
    float fallen = 0.; if (uTurn.z + uTurn.x * odd > .3 && leaf < .5 && p.y < .3) { vec2 q = p.xz * 3.4, g = floor(q), f = fract(q) - .5, h = lot(g); float a = h.x * 6.28; f -= (h.yx - .5) * .5; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; fallen = step(h.x, .30) * smoothstep(.22, .19, length(f * vec2(1., 1.9))) * .9; autumn = mix(autumn, h.y < .5 ? vec3(.86, .36, .08) : vec3(.95, .62, .14), fallen); }
    return tone + ((spring - tone) * uTurn.x + (summer - tone) * uTurn.y + (autumn - tone) * uTurn.z + (winter - tone) * uTurn.w) * green
      // Copas moradas, celestes o ya naranjas: conservan su color y les salen flores, hojas de otoño o reflejos de sol.
      + odd * ((vec3(1., .74, .82) * (.75 + bright * .5) - tone) * uTurn.x * max(fallen * .8, leaf * smoothstep(1.3, 1.9, p.y) * speck * .85)
        + (fall - tone) * uTurn.z * max(fallen, leaf * smoothstep(1.3, 1.9, p.y) * smoothstep(.40, .52, patch_) * .8)
        + tone * vec3(.12, .08, -.06) * uTurn.y);
  }
  vec3 weather(vec3 tone, vec3 p, float up, float occ, float thin) {
    float out_ = outdoors(p); if (out_ < .5) return tone;
    if (uCloud > .01) tone *= 1. - uCloud * .2 * smoothstep(.46, .60, texture2D(uFineA, p.xz * .036 + vec2(uTime * .0052, uTime * .0021)).b);
    if (uWet > .01) { float flat_ = smoothstep(.4, .95, up), pool = flat_ * step(.6, up) * smoothstep(.12, .05, p.y) * puddles(p.xz) * (1. - uSnow); tone *= 1. - uWet * (.10 + .20 * flat_) * (1. - uSnow * .7);
      vec3 sheen = mix(tone * .62, uSky * uSky, .5); tone = mix(tone, sheen, pool); if (uRain > .01) tone += (ripples(p.xz * 3.1, .95) * (.035 + .5 * pool) + ripples(p.xz * 2.3 + 7.7, .7) * (.02 + .4 * pool)) * flat_ * uRain; }
    if (uSnow > .01) { float drift = texture2D(uFineA, p.xz * .09 + .21).b, fine = texture2D(uFineB, p.xz * .55).g, edge = 1.28 - uSnow * 1.02 * thin, cover = smoothstep(edge - .05, edge + .05, up * smoothstep(.02, .42, occ) + (drift - .5) * .55 + (fine - .5) * .12);
      vec3 white = mix(vec3(.79, .87, .975), vec3(.965, .98, 1.), smoothstep(.30, .56, texture2D(uFineA, p.xz * .21 + p.y * .1).b * .7 + fine * .3)) * mix(.86, 1., smoothstep(edge - .02, edge + .30, up + (drift - .5) * .55)); tone = mix(tone, white, cover * .96); float glint = step(.985, fract(sin(dot(floor(p.xz * 26.), vec2(12.9898, 78.233))) * 43758.5453)); tone += glint * cover * .10 * (.5 + .5 * sin(uTime * 2. + p.x * 40.)); }
    return tone;
  }`;

function patch(material, key, shared, vertexHead, vertexBody, fragmentHead, colour, light, look = {}) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VARY}\n${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    if (look.afar) shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vReal;').replace('#include <fog_vertex>', `#include <fog_vertex>\nvPlace = transformed * ${look.afar.toFixed(1)}; vReal = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    else if (!vertexBody.includes('vPlace =')) shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uSky; uniform float uTime; ${VARY}${look.afar ? ' varying vec3 vReal;' : ''}\n${WEATHER}\n${fragmentHead}`)
      .replace('#include <color_fragment>', colour).replace('#include <aomap_fragment>', light).replace('#include <fog_fragment>', look.afar ? AFAR : HAZE);
    flat(shader, look);
  };
  material.customProgramCacheKey = () => key + (look.afar || '');
  return material;
}

export function worldUniforms() {
  const { a, b } = detailMaps();
  return { uSky: { value: new THREE.Color() }, uTime: { value: 0 }, uLamp: { value: 0 }, uGlow: { value: .3 }, uPane: { value: new THREE.Color('#cfe9f5') }, uPaneLow: { value: new THREE.Color('#fff3d6') }, uWind: { value: 1 }, uPress: { value: new THREE.Vector4(0, 0, .6, 0) }, uGust: { value: new THREE.Vector4(0, 0, 1.5, 0) }, uFineA: { value: a }, uFineB: { value: b },
    // El tiempo: nieve, suelo mojado, lluvia, nubes y niebla de 0 a 1; la casa (medio ancho, fondo, frente, alto) y cuánto pesa cada estación.
    uSnow: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uCloud: { value: 0 }, uMist: { value: 0 }, uHome: { value: new THREE.Vector4(3.9, -5.4, 1.2, 2.44) }, uTurn: { value: new THREE.Vector4() } };
}

/** `loose`: piezas sueltas que se mueven; no llevan luz grabada, así que la calculan al vuelo. */
function toyMaterial(shared, loose = false, nook = false, wild = false, clear = false, afar = 0) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }), (nook ? 'nook' : loose ? 'loose' : 'toy') + wild + clear, shared,
    'attribute vec4 _detail; uniform float uTime; uniform float uWind; uniform vec4 uPress; uniform vec4 uGust; varying vec4 vDetail; varying float vAO; varying vec3 vFine; varying vec3 vFace;',
    `vec3 spot = position * 24.; vDetail = _detail; vAO = color.a; vFine = spot; vFace = normal;
     { float w = _detail.y * uWind; float g = sin(uTime * .9 + spot.x * .6 + spot.z * .5) * .5 + .5; transformed.x += w * (.05 * sin(uTime * 1.9 + spot.x * 2.3 + spot.y * 1.7) + .06 * g) / 24.; transformed.z += w * .045 * sin(uTime * 1.6 + spot.z * 2.1 + spot.y) / 24.;
       if (w > 0.) { vec2 way = spot.xz - uPress.xy; float d = length(way); vec2 push = way / max(d, .04) * (1. - smoothstep(uPress.z * .35, uPress.z, d)) * uPress.w; vec2 off = spot.xz - uGust.xy; float e = length(off); push += off / max(e, .3) * (1. - smoothstep(.2, uGust.z, e)) * uGust.w; transformed.xz += push * w * .55 / 24.; } }`,
    `${nook ? 'uniform sampler2D uNook;' : ''} uniform float uLamp; uniform float uGlow; uniform vec3 uPane; uniform vec3 uPaneLow; varying vec4 vDetail; varying float vAO; varying vec3 vFine; varying vec3 vFace;`,
    `vec3 tone = pow(vColor.rgb, vec3(2.2)); int code = int(vDetail.x * 32. + .5), kind = code / 3, axis = code - kind * 3; float fine = .5, force = 0.;
     vec3 face = abs(vFace); vec2 q = face.y > .62 ? vFine.xz : face.x > face.z ? vFine.zy : vFine.xy;
     if (kind == 1) q = axis == 0 ? vec2(vFine.x, vFine.y + vFine.z) : axis == 1 ? vec2(vFine.y, vFine.x + vFine.z) : vec2(vFine.z, vFine.x + vFine.y);
     if (kind == 1) { vec4 grain = texture2D(uFineA, q * vec2(.42, .9)); fine = grain.r; force = .12; tone *= mix(vec3(.50, .42, .40), vec3(1.), grain.a); }
     else if (kind == 2) { fine = texture2D(uFineA, q * 2.1).g; force = .22; }
     else if (kind == 3) { fine = texture2D(uFineA, q * .55).b; force = .10; }
     else if (kind == 4) { fine = texture2D(uFineB, q * .42).r; force = .16; }
     else if (kind == 5) { fine = texture2D(uFineB, q * .8).g; force = .14; }
     else if (kind == 6) { fine = texture2D(uFineB, q * 1.25).b; force = .22; }
     float pane = kind == 7 ? 1. : 0.;
     tone *= 1. + (fine - .5) * force * .45;${wild ? ' tone = season(tone, vPlace, smoothstep(.01, .06, vDetail.y));' : ''}
     ${clear ? 'if (false)' : 'if (pane < .5)'} tone = weather(tone, vPlace, vFace.y, vAO, kind == 4 ? .40 : (kind == 1 || kind == 5 || kind == 6) && vPlace.y < .2 ? .33 : 1.);
     diffuseColor.rgb = tone * (1. - pane); diffuseColor.a = 1.;`,
    `totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .34) * vDetail.w * uLamp;
     totalEmissiveRadiance += tone * vec3(1., .86, .62) * vDetail.z * uGlow;
     if (pane > .5) { float s = step(.45, fract(vFine.y * .5 + .1)); vec3 view = mix(uPaneLow, uPane, s); view += .14 * step(abs(fract((vFine.x + vFine.z + vFine.y) * .7) - .5), .07); totalEmissiveRadiance += view * view; }`, { afar, soft: .05, occ: 'smoothstep(.12, .62, vAO)' + (nook ? ' * (1. - .5 * texture2D(uNook, (vPlace.xz - vec2(-7., -10.4)) / vec2(14., 12.8)).r * (1. - smoothstep(.05, .7, vPlace.y)))' : ''), lamps: loose });
}

/** `nook`: además se oscurece junto a paredes y muebles, según el plano de la casa. */
export const looseMaterial = (shared, nook = false) => toyMaterial(shared, true, nook);
/** Lo que lleva en la mano o acaba de sacar: ni le nieva encima ni se moja. */
export const heldMaterial = shared => toyMaterial(shared, true, false, false, true);

/** Contorno suelto, para piezas que se montan fuera de aquí. */
export const inkMaterial = width => outline(width);

export function waterMaterial(shared, afar = 0) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true }), 'water', shared,
    'attribute vec4 _detail; uniform float uTime; varying vec4 vDetail; varying vec2 vFlow;',
    `vDetail = _detail; vFlow = uv; if (_detail.y < .9) transformed.y += .012 * sin(uTime * 2.1 + position.x * 5.) + .010 * sin(uTime * 1.7 + position.z * 6.3); else transformed.z += .025 * sin(uTime * 7. + position.y * 9. + position.x * 14.);`,
    `varying vec4 vDetail; varying vec2 vFlow; uniform float uLamp;
     float ripple(vec2 p) { float a = texture2D(uFineA, p * .34 + vec2(uTime * .018, uTime * .011)).b, b = texture2D(uFineA, p.yx * .41 - vec2(uTime * .015, uTime * .021)).b; return 1. - smoothstep(.0, .055, abs(a - b)); }`,
    `vec3 tone = pow(vColor.rgb, vec3(2.2)); float speed = vDetail.y;
     vec2 q = vFlow; q.y -= uTime * (speed > .9 ? 1.9 : speed * 1.3);
     float lines = speed > .9 ? smoothstep(.35, 1.1, sin(q.x * 52. + sin(q.y * 2.3 + q.x * 6.) * 1.1) * .35 + sin(q.x * 23. + 1.) * .25 + .45 + .22 * sin(q.y * 6. + q.x * 17.)) : ripple(q) * .75;
     float wave = sin(vDetail.x * 16. - uTime * 2.4 + sin(vPlace.x * 7.) + sin(vPlace.z * 6.)) * .5 + .5;
     float foam = smoothstep(.55, .62, vDetail.x * (.72 + .5 * wave)) ;
     tone = mix(tone * vec3(.78, .92, 1.02), mix(tone, vec3(1.), .62), lines * (speed > .9 ? .75 : .6)); tone = mix(tone, vec3(.96, 1., 1.), foam * .92);
     { float out_ = outdoors(vPlace); if (out_ > .5 && speed < .9) { if (uRain > .01) tone += (ripples(vPlace.xz * 4.3, 1.1) + ripples(vPlace.xz * 3.1 + 3.3, .85)) * .34 * uRain; float ice = uSnow * smoothstep(.25, .62, vDetail.x + (texture2D(uFineA, vPlace.xz * .3).b - .5) * .5 + uSnow * .25); tone = mix(tone, vec3(.80, .90, .97), ice * .8); } }
     diffuseColor.rgb = tone; diffuseColor.a = mix(.84, .97, max(foam, step(.9, speed)));`,
    `totalEmissiveRadiance += diffuseColor.rgb * (.10 + .22 * lines) * (1. - uLamp * .55);`, { afar });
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
    `diffuseColor.rgb = pow(vColor, vec3(2.2)); diffuseColor.rgb = vLevel > 1.5 ? vec3(1., .72, .12) : vLevel < .01 ? diffuseColor.rgb * .55 : mix(diffuseColor.rgb * .72, diffuseColor.rgb * 1.22, vLevel); if (vLevel <= 1.5) diffuseColor.rgb = season(diffuseColor.rgb, vPlace, .25); diffuseColor.rgb = weather(diffuseColor.rgb, vec3(vPlace.x, .2, vPlace.z), .72 + .3 * vLevel, 1., 1.);`, '', { soft: .6, crease: .54 });
}

export function dressWorld(gltf, uniforms) {
  const root = gltf.scene, info = root.getObjectByName('world').userData, toy = toyMaterial(uniforms, false, false, true), loose = toyMaterial(uniforms, true, false, true), water = waterMaterial(uniforms), scatter = scatterMaterial(uniforms), solid = [], points = [], inks = [], ink = outline(.011);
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
  for (const node of inks) { const line = new THREE.Mesh(smoothInk(node.geometry, node.scale.x), ink); line.position.copy(node.position); line.quaternion.copy(node.quaternion); line.scale.copy(node.scale); line.name = 'ink'; node.parent.add(line); if (/^(mover|site|fill)_/.test(node.name)) { node.add(line); line.position.set(0, 0, 0); line.quaternion.identity(); line.scale.setScalar(1); } }
  uniforms.uSky.value.set(info.sky);
  return { root, info, solid, materials: [toy, loose, water, scatter, ink] };
}

/** Las islas del valle: cada una con su grupo, su contorno y su cielo. */
export function dressValley(gltf, uniforms) {
  const toy = toyMaterial(uniforms, false, false, true, false, 24), water = waterMaterial(uniforms, 1), ink = outline(.013), out = [];
  for (const root of [...gltf.scene.getObjectByName('valley').children]) {
    const inks = []; for (const node of [...root.children]) {
      if (node.name.startsWith('water')) { node.material = water; node.renderOrder = 1; continue; }
      node.material = toy; node.castShadow = node.receiveShadow = true; const line = new THREE.Mesh(smoothInk(node.geometry, node.scale.x), ink); line.scale.copy(node.scale); line.name = 'ink'; root.add(line); inks.push(line);
    }
    out.push({ name: root.name.slice(5), root, inks, sky: root.userData.sky });
  }
  return out;
}

/** Estanque o cocina de cerca: lo quieto se pinta una vez, con su contorno. `indoors`: ni llueve ni nieva dentro. */
export function dressPlay(gltf, uniforms, indoors) {
  const root = gltf.scene.children[0], toy = toyMaterial(uniforms, false, false, !indoors, indoors), water = waterMaterial(uniforms), ink = outline(.011);
  for (const node of [...root.children]) {
    if (node.name.startsWith('water')) { node.material = water; node.renderOrder = 1; root.userData.water = node; continue; }
    node.material = toy; node.castShadow = node.receiveShadow = true; const line = new THREE.Mesh(smoothInk(node.geometry, node.scale.x), ink); line.scale.copy(node.scale); line.name = 'ink'; root.add(line);
  }
  return root;
}
/** Piezas sueltas de los juegos: { nombre: grupo }, cada una con su contorno. */
export function dressPieces(gltf, uniforms) {
  const toy = toyMaterial(uniforms, true, false, false, true), ink = outline(.009), out = {};
  for (const node of [...gltf.scene.children[0].children]) {
    const group = new THREE.Group(), line = new THREE.Mesh(smoothInk(node.geometry, node.scale.x), ink); node.material = toy; node.castShadow = node.receiveShadow = true; line.scale.copy(node.scale); line.name = 'ink';
    Object.assign(group.userData, node.userData); group.name = node.name; group.add(node, line); out[node.name] = group;
  }
  return out;
}
