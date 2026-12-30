// El tiempo puesto en escena: lluvia, nieve, niebla, viento, arcoíris y el color de cada estación.
// Qué tiempo hace, con qué fuerza y cuánta nieve hay lo dice el motor; aquí solo se dibuja.
import * as THREE from '../vendor/three.module.min.js';

const rand = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];

/** Lo que cada bioma cambia de color con la estación: un pinar otoñea; una playa o un oasis, apenas. */
const TURN = { mistwood: .8, dewmeadow: 1, pearlcove: .45, starlitgrove: .6, cloudisles: .85, amberwood: 1, snowlantern: .7, crystaloasis: .4 };
/** Luz de cada tiempo. `light` y `haze`: color hacia el que va y cuánto; `flat`: lo que se borra la sombra; `lamp`: farolillos encendidos de día. */
const AIRS = {
  sunny: { light: ['#fff6e0', .25], haze: ['#ffffff', 0], flat: 0, lamp: 0, cloud: .35, mist: 0, wind: 1 },
  cloudy: { light: ['#dfe3ea', .5], haze: ['#cfd6dc', .4], flat: .35, lamp: .12, cloud: 1, mist: .05, wind: 1.1 },
  rain: { light: ['#c3cede', .68], haze: ['#a3b2c2', .62], flat: .55, lamp: .5, cloud: .6, mist: .16, wind: 1.25 },
  fog: { light: ['#e6e8ea', .6], haze: ['#dde3e4', .75], flat: .7, lamp: .55, cloud: 0, mist: 1, wind: .5 },
  wind: { light: ['#fff4dc', .3], haze: ['#f3ecd8', .22], flat: .1, lamp: 0, cloud: 1, mist: 0, wind: 2.3 },
  snow: { light: ['#e3e9f6', .55], haze: ['#cfdae6', .6], flat: .4, lamp: .45, cloud: 0, mist: .22, wind: .8 },
  rainbow: { light: ['#fff3dc', .4], haze: ['#d9ecf6', .35], flat: .05, lamp: 0, cloud: .5, mist: .04, wind: 1 },
};
/** Aire de cada estación cuando no llueve ni nieva. */
const MOTES = { spring: 'petals', autumn: 'leaves' };

/** Fuera de casa, el tiempo cae alrededor de lo que se mira: x, z y si se está fuera. */
const OUT = { value: new THREE.Vector3() };
/** La casa se ve abierta: lo que pasa por delante de ella, tal como se mira, no se dibuja. */
const BEFORE = `float before(vec3 p) { if (uOut.z > .5) return 1.; vec3 d = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float k = 1.; for (int i = 0; i < 3; i++) { vec3 g = p + d * ((float(i) * 1.25 - p.y) / max(d.y, .1)); k *= 1. - step(abs(g.x), uHome.x + .35) * step(uHome.y - .35, g.z) * step(g.z, uHome.z + .35); } return k; }`;
/** Lo que cae: `count` piezas repartidas por el jardín, que se saltan la casa para que no llueva dentro. */
function falling(count, uniforms, own, vertex, fragment, order = 7) {
  const g = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(count * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < count; i++) seeds.set([(i * .7548777 + .13) % 1, (i * .5698403 + .41) % 1, (i * .6180340) % 1, (i * .3819660 + .27) % 1], i * 4);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uHome: uniforms.uHome, uOn: { value: 0 }, uSlant: { value: 0 }, uShine: { value: new THREE.Color(1, 1, 1) }, uOut: OUT, ...own }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec4 uHome; uniform float uOn; uniform float uSlant; uniform vec3 uOut; varying vec2 vQ; varying float vK; varying float vS;
      float open(vec2 p) { return uOut.z > .5 ? 1. : 1. - step(abs(p.x), uHome.x + .5) * step(uHome.y - .3, p.y) * step(p.y, uHome.z + .1); }
      ${BEFORE}
      void main() { vQ = position.xy; vS = seed.w; ${vertex} }`,
    fragmentShader: `varying vec2 vQ; varying float vK; varying float vS; uniform vec3 uShine; ${fragment}` }));
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; mesh.count_ = count;
  return mesh;
}
const buildRain = uniforms => falling(1100, uniforms, {}, `
  vec3 land = uOut.z > .5 ? vec3(uOut.x + mix(-5., 5., seed.x), 0., uOut.y + mix(-6., 8., seed.y)) : vec3(mix(-10., 10., seed.x), 0., mix(uHome.y - 3., 8.6, seed.y));
  float speed = .95 + .35 * seed.w, t = fract(seed.z + uTime * speed), high = 6.2;
  vec3 way = vec3(uSlant, -1., .06); vec3 a = land - way * high * (1. - t), b = a - way * (.30 + .22 * seed.w);
  vec4 A = viewMatrix * vec4(a, 1.), B = viewMatrix * vec4(b, 1.); vec2 dir = normalize(A.xy - B.xy + vec2(1e-5)); vec4 p = mix(A, B, position.y * .5 + .5);
  p.xy += vec2(-dir.y, dir.x) * position.x * (.0085 + .007 * seed.w); vK = step(seed.w * .97 + .03 * seed.z, uOn) * open(land.xz) * before(b) * smoothstep(0., .08, t);
  gl_Position = vK > 0. ? projectionMatrix * p : vec4(2., 2., 2., 1.);`,
  `void main() { float a = (1. - abs(vQ.x)) * smoothstep(1., -.6, vQ.y) * .8 * vK; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.72, .84, .96), vec3(1.), .4) * uShine, a); }`);
const buildSnow = uniforms => falling(720, uniforms, {}, `
  vec3 land = uOut.z > .5 ? vec3(uOut.x + mix(-5., 5., seed.x), .04, uOut.y + mix(-6., 8., seed.y)) : vec3(mix(-10., 10., seed.x), .04, mix(uHome.y - 3., 8.6, seed.y)); float t = fract(seed.z + uTime * (.085 + .06 * seed.w)), k = 1. - t, high = 6.4, ph = seed.w * 40.;
  vec3 p = land + vec3(-uSlant * high * k, high * k, 0.); p.x += sin(uTime * .8 + ph) * .28 * k + sin(uTime * 1.9 + ph * 2.) * .07 * k; p.z += cos(uTime * .7 + ph * 1.3) * .24 * k;
  vec4 v = viewMatrix * vec4(p, 1.); float turn = uTime * (seed.w - .5) * 1.6 + ph; vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy; v.xy += q * mix(.028, .075, seed.w * seed.w); vK = step(fract(seed.w * 7.3), uOn) * open(land.xz) * before(p) * smoothstep(0., .08, t) * smoothstep(1., .96, t);
  gl_Position = vK > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.);`,
  `void main() { float d = length(vQ), a; if (vS > .72) { float s = abs(sin(atan(vQ.y, vQ.x) * 3.)); a = max(smoothstep(.30, .16, d), smoothstep(.34, .12, s * d * 2.2) * smoothstep(1., .8, d)); } else a = smoothstep(1., .45, d); a *= vK * .95; if (a < .02) discard; gl_FragColor = vec4(uShine, a); }`);
/** Jirones de niebla a ras de suelo, siempre fuera de la casa. */
const buildMist = uniforms => falling(16, uniforms, {}, `
  float side = seed.x < .5 ? -1. : 1.; vec3 p = seed.y < .55 ? vec3(mix(-8., 8., fract(seed.x + uTime * .006 * (.6 + seed.w))), .35 + .3 * seed.w, mix(uHome.z + 1.6, 8.2, seed.z)) : vec3(side * mix(uHome.x + 2.6, uHome.x + 5., seed.z), .5, mix(uHome.y - 1., 4., fract(seed.w + uTime * .004))); if (uOut.z > .5) p = vec3(uOut.x + mix(-5., 5., fract(seed.x + uTime * .008 * (.6 + seed.w))), .4 + .3 * seed.w, uOut.y + mix(-5., 6., seed.z));
  vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * vec2(2.5 + seed.w, .85 + .4 * seed.z); v.z += .4; vK = uOn * (.7 + .3 * sin(uTime * .3 + seed.w * 20.)); gl_Position = projectionMatrix * v;`,
  `void main() { float a = smoothstep(1., .0, length(vQ)); a = a * a * .30 * vK; if (a < .004) discard; gl_FragColor = vec4(uShine, a); }`, 8);

/** Rachas: cintas de aire que cruzan el jardín y a veces se rizan. */
function buildGusts(uniforms) {
  const steps = 48, count = 6, g = new THREE.InstancedBufferGeometry(), v = [], index = [];
  for (let i = 0; i <= steps; i++) for (const s of [-1, 1]) v.push(i / steps, s, 0);
  for (let i = 0; i < steps; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(index);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => [(i * .618) % 1, (i * .755) % 1, (i * .381 + .2) % 1, (i * .57) % 1]).flat()), 4)); g.instanceCount = count;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uHome: uniforms.uHome, uOut: OUT, uOn: { value: 0 }, uShine: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec4 uHome; uniform vec3 uOut; varying vec2 vQ; varying float vT; varying float vK; ${BEFORE}
      vec3 path(float u) { float k = u * 9. - 4.5, y = 1.1 + 1.5 * seed.y + .18 * sin(k * 1.1 + seed.x * 9.), z = mix(uHome.z + .7, 6.8, seed.z) + .4 * sin(k * .5 + seed.w * 6.); if (uOut.z > .5) z = uOut.y + mix(-3.5, 4., seed.z); vec3 p = vec3(uOut.x * uOut.z + k + (seed.x - .5) * 5., y, z);
        float c = smoothstep(.52, .60, u) * smoothstep(.86, .78, u), a = (u - .52) / .34 * 6.283; if (u > .52 && u < .86) { p.x += -(u - .52) * 9. * .8 + sin(a) * mix(.36, .2, uOut.z); p.y += (1. - cos(a)) * mix(.36, .2, uOut.z); } else if (u >= .86) p.x -= .34 * 9. * .8; return p; }
      void main() { float u = position.x; vec4 a = viewMatrix * vec4(path(u), 1.), b = viewMatrix * vec4(path(u + .01), 1.); vec2 d = normalize(b.xy - a.xy + vec2(1e-5)); vQ = position.xy; vK = before(path(u)); float cycle = 5.5 + 2. * seed.w; vT = fract(uTime / cycle + seed.x) * 2.4 - .3;
        a.xy += vec2(-d.y, d.x) * position.y * mix(.012, .007, uOut.z); gl_Position = projectionMatrix * a; }`,
    fragmentShader: `varying vec2 vQ; varying float vT; varying float vK; uniform float uOn; uniform vec3 uShine; void main() { float a = smoothstep(vT - .34, vT - .1, vQ.x) * smoothstep(vT + .02, vT - .03, vQ.x) * (1. - vQ.y * vQ.y) * .42 * uOn * vK; if (a < .01) discard; gl_FragColor = vec4(vec3(1., .99, .95) * uShine, a * uShine.r); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; return mesh;
}
/** Arco de siete tonos pastel que nace detrás de la casa. */
function buildBow(uniforms) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(.78, 1, 72, 1, 0, Math.PI), new THREE.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uOn: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uOn; uniform float uTime; void main() { float r = (length(vP) - .78) / .22, i = clamp(floor(r * 7.), 0., 6.), e = fract(r * 7.);
      vec3 c = i < .5 ? vec3(.77, .70, .96) : i < 1.5 ? vec3(.62, .74, .98) : i < 2.5 ? vec3(.62, .88, .92) : i < 3.5 ? vec3(.70, .92, .66) : i < 4.5 ? vec3(1., .93, .60) : i < 5.5 ? vec3(1., .78, .56) : vec3(1., .64, .64);
      float along = atan(vP.y, vP.x) / 3.14159, a = smoothstep(0., .08, r) * smoothstep(1., .92, r) * smoothstep(.0, .16, min(along, 1. - along)); a *= smoothstep(along - .06, along + .02, uOn * 1.1) * uOn * (.62 + .05 * sin(uTime * .8 + along * 9.)); if (a < .01) discard; gl_FragColor = vec4(c, a); }` }));
  mesh.renderOrder = 2; mesh.visible = false; mesh.frustumCulled = false; return mesh;
}

export class Sky {
  constructor(scene, uniforms, fx) {
    this.uniforms = uniforms; this.fx = fx; this.report = null; this.level = { rain: 0, snow: 0, mist: 0, gust: 0, bow: 0, cloud: 0, wind: 1 }; this.owed = 0; this.quality = 0; this.force = 0;
    this.rain = buildRain(uniforms); this.snow = buildSnow(uniforms); this.mist = buildMist(uniforms); this.gusts = buildGusts(uniforms); this.bow = buildBow(uniforms);
    scene.add(this.rain, this.snow, this.mist, this.gusts, this.bow);
  }
  get kind() { return this.report?.kind || 'sunny'; }
  get look() { return AIRS[this.kind] || AIRS.sunny; }

  /** Lo que dice el motor. Devuelve si ha cambiado algo que toque la luz. La primera vez, o al cambiar de casa, aparece ya puesto. */
  set(report, biome) {
    const first = !this.report || this.biome !== biome, changed = first || !report || this.report.kind !== report.kind || this.report.season !== report.season || Math.abs(this.report.strength - report.strength) > .04;
    this.report = report || null; this.biome = biome; if (first) this.now = true; return changed;
  }
  /** Las partículas del aire: de la estación si las tiene; si cae algo del cielo, ninguna. */
  motes(own) {
    const { kind } = this, season = this.report?.season; if (!this.report) return own;
    if (['rain', 'snow'].includes(kind)) return 'clear';
    if (MOTES[season] && (TURN[this.biome] ?? 1) > .5) return MOTES[season];
    return own === 'snow' && season !== 'winter' ? 'pollen' : own === 'leaves' && season !== 'autumn' ? 'pollen' : own === 'petals' && season === 'winter' ? 'clear' : own;
  }
  /** Tiñe la luz que tocaría por la hora. */
  shine(goal, phase) {
    if (!this.report) return goal;
    const { look } = this, k = .45 + .55 * this.report.strength, dark = phase === 'night' ? .3 : phase === 'day' ? 1 : .6, mix = (color, [to, much], by) => color.lerp(new THREE.Color(to), much * by * k);
    mix(goal.light, look.light, dark); mix(goal.back, look.haze, phase === 'night' ? .22 : dark);
    goal.light.lerp(goal.shade, look.flat * .5 * k); goal.shade.lerp(goal.light, look.flat * .35 * k);
    if (phase === 'day' || phase === 'dawn') { goal.lamp = Math.max(goal.lamp, goal.lamp + look.lamp * k); goal.glow = Math.max(goal.glow, look.lamp * k * 1.2); }
    if (this.report.season === 'winter') goal.light.lerp(new THREE.Color('#eef2ff'), .22 * dark); if (this.report.season === 'autumn') goal.light.lerp(new THREE.Color('#ffe9c8'), .3 * dark);
    return goal;
  }
  /** `at`: lo que se mira fuera de casa; nada, si se está dentro. */
  goOut(at) { OUT.value.set(at?.x ?? 0, at?.z ?? 0, at ? 1 : 0); }
  setHouse(width, back) { this.uniforms.uHome.value.set(width, back, 1.2, 2.44); const r = Math.max(6.4, width + 2.6); this.bow.scale.set(r, r * .86, 1); this.bow.position.set(.6, -.4, back - 3.4); this.bow.rotation.x = -.34; }

  update(dt, still, phase) {
    // Bajo el techo de una tienda o de la casa de un vecino ni llueve ni hay niebla.
    const { uniforms: u, level, look } = this, report = this.inside ? null : this.report, kind = this.inside ? null : this.kind, k = this.now ? 1 : Math.min(1, dt * .55), near = (o, key, to, rate = 1) => { o[key] += (to - o[key]) * Math.min(1, k * rate); if (Math.abs(o[key] - to) < .002) o[key] = to; }, much = report ? .5 + .5 * report.strength : 0;
    near(level, 'rain', kind === 'rain' ? much : 0); near(level, 'snow', kind === 'snow' ? much : 0); near(level, 'mist', look.mist * much); near(level, 'gust', kind === 'wind' && !still ? much : 0); near(level, 'bow', kind === 'rainbow' ? 1 : 0, .6); near(level, 'cloud', report && phase !== 'night' ? look.cloud * much : 0); near(level, 'wind', look.wind);
    near(u.uSnow, 'value', report?.snow || 0); near(u.uWet, 'value', report?.wet || 0); u.uRain.value = still ? 0 : level.rain; u.uCloud.value = level.cloud; u.uMist.value = level.mist;
    const turn = TURN[this.biome] ?? 1, season = report?.season; ['spring', 'summer', 'autumn', 'winter'].forEach((name, i) => near(u.uTurn.value, 'xyzw'[i], season === name ? turn : 0));
    // El viento no sopla igual todo el rato: va por rachas.
    this.clock = (this.clock || 0) + dt; const puff = level.gust * (.5 + .5 * Math.sin(this.clock * .5) * Math.sin(this.clock * .23 + 1)); this.force = puff; u.uWind.value = still ? 0 : level.wind * (1 - level.gust * .35) + puff * 1.1;
    const thin = [1, .7, .42][this.quality] * (still ? .35 : 1), slant = .10 + level.gust * .3, dim = phase === 'night' ? [.62, .68, .95] : phase === 'dusk' ? [1, .88, .9] : [1, 1, 1];
    for (const [mesh, on] of [[this.rain, level.rain], [this.snow, level.snow], [this.mist, level.mist > .1 ? level.mist : 0], [this.gusts, level.gust], [this.bow, OUT.value.z ? 0 : level.bow]]) { mesh.visible = on > .01; const own = mesh.material.uniforms; own.uOn.value = on; own.uSlant && (own.uSlant.value = slant); own.uShine?.value.setRGB(...dim); if (mesh.count_) mesh.geometry.instanceCount = Math.ceil(mesh.count_ * (mesh === this.mist ? 1 : thin)); }
    this.now = false;
    if (!report || still) return;
    // Hojas y pétalos que arrastra el viento.
    this.owed += dt * (5 * puff + (season === 'autumn' ? 1.2 : 0) * level.gust); while (this.owed > 1) { this.owed -= 1; const leaf = season === 'autumn' || season === 'winter'; this.fx.sprites.add(leaf ? 'leaf' : 'petal', OUT.value.x + rand(-5.5, -3), rand(.5, 2.6), OUT.value.z ? OUT.value.y + rand(-3, 3) : rand(u.uHome.value.z + .8, 6.6), { vx: rand(1.5, 2.8), vy: rand(-.1, .15), size: rand(.07, .12), life: rand(3.5, 5), sway: .7, spin: rand(-4, 4), color: leaf ? any(['#d98a3d', '#c96a35', '#e6b04c', '#a9803e']) : any(['#ffd3dc', '#fff1c4', '#cfe8a0']), pop: .4, fade: .3 }); }
  }
}
