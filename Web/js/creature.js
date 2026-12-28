// Da vida a una criatura del paquete «Art»: pelaje pintado con trazo de tinta, ojos y boca expresivos y tinte propio de cada individuo.
import * as THREE from '../vendor/three.module.min.js';
import { flat, outline } from './paint.js';

const noise = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

/** Mapa de mechones: cada píxel guarda hasta qué altura llega el pelo que pasa por ahí. */
let strands = null;
function strandMap() {
  if (strands) return strands;
  const size = 256, cells = 40, cell = size / cells, data = new Uint8Array(size * size * 4);
  const seeds = Array.from({ length: cells * cells }, () => [noise(), noise(), .45 + noise() * .55]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let best = 0;
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const s = seeds[((cy + j + cells) % cells) * cells + (cx + i + cells) % cells];
      const d = Math.hypot(x - (cx + i + .15 + s[0] * .7) * cell, y - (cy + j + .15 + s[1] * .7) * cell) / (cell * .78);
      best = Math.max(best, s[2] * (1 - d * d));
    }
    data.set([best * 255, best * 255, best * 255, 255], (y * size + x) * 4);
  }
  strands = new THREE.DataTexture(data, size, size);
  strands.wrapS = strands.wrapT = THREE.RepeatWrapping;
  strands.magFilter = THREE.LinearFilter; strands.minFilter = THREE.LinearMipmapLinearFilter; strands.generateMipmaps = true; strands.anisotropy = 4;
  strands.needsUpdate = true;
  return strands;
}

const TINT = `
  vec3 toHSV(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-5)),d/(q.x+1e-5),q.x); }
  vec3 toRGB(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
  vec3 individual(vec3 c, float shift){ vec3 h=toHSV(c); h.x=fract(h.x+shift*smoothstep(.08,.3,h.y)); return toRGB(h); }
  vec3 lively(vec3 c){ vec3 h=toHSV(c); h.y=min(1.,h.y*1.12+.02*step(.05,h.y)); h.z=min(1.,h.z*1.08+.02); return toRGB(h); }`;
/** Bulto del pelaje: la malla se engorda lo que medía el pelo. */
const GROWN = '{ vec3 n = normalize(objectNormal); transformed += n * uLength * color.a * .55; }';

/** Pelaje pintado: color plano con pinceladas cortas de pelo, sin capas ni brillo. */
function furMaterial(length, shared) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, { uStrands: { value: strandMap() }, uLength: { value: length } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uLength; varying float vLen; varying vec3 vP; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLen = color.a; vP = position; vN = normal;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${GROWN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uStrands; uniform float uShift; uniform float uWet; varying float vLen; varying vec3 vP; varying vec3 vN; ${TINT}`)
      .replace('#include <color_fragment>', `
        vec3 a = abs(vN); vec2 q = a.x > a.y && a.x > a.z ? vP.zy : a.y > a.z ? vP.xz : vP.xy;
        float stroke = smoothstep(.66, .8, texture2D(uStrands, q * vec2(1.5, .55)).r) * smoothstep(.1, .5, vLen);
        vec3 tone = lively(individual(vColor.rgb, uShift));
        diffuseColor.rgb = pow(tone, vec3(2.2)) * (1. - .05 * stroke) * mix(1., .8, uWet);`);
    flat(shader, { soft: .04, crease: false, lamps: true });
  };
  material.customProgramCacheKey = () => 'fur';
  return material;
}

export function trimMaterial(shared) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = 1. - color.a;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uShift; uniform float uTime; uniform float uDark; varying float vGlow; ${TINT}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = pow(lively(individual(vColor.rgb, uShift * .6)), vec3(2.2)); diffuseColor.a = 1.;');
    flat(shader, { soft: .04, crease: false, lamps: true, after: 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * (1.1 + .2 * sin(uTime * 2.4)) * (1. + uDark * .5), vGlow);' });
  };
  material.customProgramCacheKey = () => 'trim';
  return material;
}

// ---------- Cara ----------
const EYES = ['open', 'closed', 'happy', 'sad', 'sparkle', 'half', 'wide', 'dizzy'];
const MOUTHS = ['smile', 'open', 'chew', 'small', 'sad', 'wavy', 'flat', 'yawn'];
/** Qué cara pone en cada clip: [ojos, boca, segunda boca con la que alterna, veces por segundo]. */
const FACES = {
  Idle: ['open', 'smile'], Walk: ['open', 'smile'], Run: ['open', 'open'], Happy: ['happy', 'open'], Sad: ['sad', 'sad'], Sleep: ['closed', 'small'], Eat: ['happy', 'chew', 'open', 3.4],
  Drink: ['closed', 'small'], Pet: ['happy', 'smile'], Sick: ['dizzy', 'wavy'], Wave: ['sparkle', 'open'], Jump: ['wide', 'open'], Dance: ['happy', 'open'], Bathe: ['happy', 'open', 'smile', 1.2],
  Curious: ['wide', 'small'], Evolve: ['closed', 'smile'], Wake: ['closed', 'yawn'], Reject: ['closed', 'flat'], Birth: ['sparkle', 'open'], Talk: ['open', 'open', 'smile', 5], Sit: ['open', 'smile'], LookAround: ['wide', 'smile'],
  Water: ['open', 'smile'], Dig: ['open', 'flat', 'small', 1.5], Pick: ['open', 'smile'], Hammer: ['open', 'flat', 'smile', 1.2], Stir: ['happy', 'smile', 'open', .6], Paint: ['sparkle', 'small', 'smile', .5], Sweep: ['happy', 'smile'], Read: ['half', 'smile', 'small', .5], Strum: ['happy', 'open', 'smile', 2.4],
  Fish: ['open', 'flat', 'small', .4], Tinker: ['open', 'small', 'smile', .4], Sip: ['happy', 'small'], Swing: ['wide', 'open'], Gaze: ['sparkle', 'small', 'open', .3],
};

function eyeAtlas(tint, style) {
  const canvas = document.createElement('canvas'), S = 256, x = canvas.getContext('2d');
  canvas.width = S * 4; canvas.height = S * 2;
  const iris = new THREE.Color(tint), hsl = {}; iris.getHSL(hsl);
  const glow = new THREE.Color().setHSL(hsl.h, Math.min(.75, hsl.s + .25), .52).getStyle(), mid = new THREE.Color().setHSL(hsl.h, Math.min(.6, hsl.s + .1), .3).getStyle(), ink = '#241614';
  const at = (i, draw) => { x.save(); x.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); x.scale(S / 2, S / 2); draw(); x.restore(); };
  const disc = (cx, cy, rx, ry, fill, turn = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, turn, 0, 7); x.fillStyle = fill; x.fill(); };
  const open = (size = 1, shine = 1) => {
    disc(0, 0, .93, .93, ink); x.save(); x.beginPath(); x.ellipse(0, 0, .80, .82, 0, 0, 7); x.clip(); disc(0, .58, .82, .62, mid); disc(0, .80, .62, .42, glow); disc(0, -.02, .50 * size, .54 * size, ink); x.restore();
    disc(-.26, -.36, .28 * shine, .32 * shine, '#fff', -.3); disc(.32, .26, .13 * shine, .14 * shine, '#fff');
  };
  const arc = (y, bend, width = .2) => { x.beginPath(); x.moveTo(-.72, y); x.quadraticCurveTo(0, y + bend * 2, .72, y); x.lineWidth = width; x.lineCap = 'round'; x.strokeStyle = ink; x.stroke(); };
  // Párpado relajado: siempre curvado hacia arriba, para que nunca parezca enfado.
  const lid = (cut, tilt = 0) => {
    const edge = () => { x.moveTo(-1.1, cut + .42); x.quadraticCurveTo(0, cut - .46, 1.1, cut + .42); };
    x.save(); x.rotate(tilt); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.beginPath(); edge(); x.lineTo(1.6, -1.6); x.lineTo(-1.6, -1.6); x.fill();
    x.globalCompositeOperation = 'source-over'; x.beginPath(); x.moveTo(-.84, cut + .25); x.quadraticCurveTo(0, cut - .27, .84, cut + .25); x.lineWidth = .13; x.lineCap = 'round'; x.strokeStyle = ink; x.stroke(); x.restore();
  };
  const rest = style === 'sleepy' ? () => { open(1.08, 1.05); } : style === 'almond' ? () => { open(); star(.33, -.3, .1); } : style === 'sparkle' ? () => { open(1, 1.12); star(.36, -.2, .13); } : () => open();
  const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * .36 : r; x.lineTo(cx + Math.sin(a) * k, cy - Math.cos(a) * k); } x.fillStyle = '#fff'; x.fill(); };
  at(0, rest); at(1, () => arc(.05, .3)); at(2, () => arc(.28, -.42, .22)); at(3, () => { open(1.06, 1.3); disc(0, .66, .62, .2, 'rgba(214,238,255,.9)'); disc(-.42, .5, .1, .12, 'rgba(255,255,255,.9)'); });      // llorosos y redondos: con párpado, al agachar la cabeza parecía enfado
  at(4, () => { open(.9, 1.2); star(.32, -.16, .22); star(-.02, .5, .15); }); at(5, () => { open(); lid(.1); }); at(6, () => open(.72, 1.05));
  at(7, () => { x.beginPath(); for (let a = 0; a < 15; a += .2) x.lineTo(Math.cos(a) * a * .046, Math.sin(a) * a * .046); x.lineWidth = .13; x.lineCap = 'round'; x.strokeStyle = ink; x.stroke(); });
  return texture(canvas);
}

let mouths = null;
function mouthAtlas() {
  if (mouths) return mouths;
  const canvas = document.createElement('canvas'), S = 128, x = canvas.getContext('2d'), ink = '#4a2622';
  canvas.width = S * 4; canvas.height = S * 2;
  const at = (i, draw) => { x.save(); x.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); x.scale(S / 2, S / 2); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = ink; x.lineWidth = .13; draw(); x.restore(); };
  const cat = y => { x.beginPath(); x.moveTo(-.5, y - .1); x.quadraticCurveTo(-.45, y + .28, -.12, y + .16); x.quadraticCurveTo(0, y + .1, 0, y - .06); x.quadraticCurveTo(0, y + .1, .12, y + .16); x.quadraticCurveTo(.45, y + .28, .5, y - .1); x.stroke(); };
  const mouth = (w, h, y = -.12) => { x.beginPath(); x.moveTo(-w, y); x.quadraticCurveTo(0, y + .12, w, y); x.quadraticCurveTo(w * .95, y + h, 0, y + h); x.quadraticCurveTo(-w * .95, y + h, -w, y); x.closePath(); x.fillStyle = '#8c3338'; x.fill(); x.save(); x.clip(); x.beginPath(); x.ellipse(0, y + h * 1.02, w * .7, h * .5, 0, 0, 7); x.fillStyle = '#ff9a94'; x.fill(); x.restore(); x.stroke(); };
  at(0, () => cat(-.02)); at(1, () => mouth(.44, .72)); at(2, () => { x.beginPath(); x.ellipse(0, .1, .24, .13, 0, 0, 7); x.fillStyle = '#8c3338'; x.fill(); x.stroke(); });
  at(3, () => { x.beginPath(); x.ellipse(0, .1, .13, .15, 0, 0, 7); x.fillStyle = '#8c3338'; x.fill(); x.stroke(); }); at(4, () => { x.beginPath(); x.moveTo(-.34, .24); x.quadraticCurveTo(0, -.14, .34, .24); x.stroke(); });
  at(5, () => { x.beginPath(); x.moveTo(-.46, .08); for (let i = 0; i < 4; i++) x.quadraticCurveTo(-.345 + i * .23, i % 2 ? .28 : -.12, -.23 + i * .23, .08); x.stroke(); }); at(6, () => { x.beginPath(); x.moveTo(-.28, .1); x.lineTo(.28, .1); x.stroke(); });
  at(7, () => { x.beginPath(); x.ellipse(0, .1, .34, .46, 0, 0, 7); x.fillStyle = '#8c3338'; x.fill(); x.save(); x.clip(); x.beginPath(); x.ellipse(0, .5, .28, .26, 0, 0, 7); x.fillStyle = '#ff9a94'; x.fill(); x.restore(); x.stroke(); });
  return mouths = texture(canvas);
}
function texture(canvas) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(.25, .5); t.flipY = false; return t; }

/** La criatura mira a cámara o al dedo: la pupila se desplaza por dentro del ojo sin salirse. */
function faceMaterial(map, eye) {
  const material = new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: .02, depthWrite: false, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: eye ? .42 : .12 });
  material.polygonOffset = true; material.polygonOffsetFactor = -2;
  return material;
}

export function dressCreature(gltf) {
  let fur = null, trim = null; const eyes = []; let mouth = null;
  gltf.scene.traverse(node => { if (!node.isMesh) return; if (node.name.startsWith('fur')) fur = node; else if (node.name.startsWith('trim')) trim = node; else if (node.name.startsWith('eye_')) eyes.push(node); else if (node.name.startsWith('mouth')) mouth = node; });
  if (!fur) return null;
  const info = gltf.scene.children[0].userData, shared = { uTime: { value: 0 }, uShift: { value: 0 }, uWet: { value: 0 }, uDark: { value: 0 } };
  fur.material = furMaterial(info.furLength, shared); fur.castShadow = true; fur.receiveShadow = true; fur.frustumCulled = false;
  trim.material = trimMaterial(shared); trim.castShadow = true; trim.receiveShadow = true; trim.frustumCulled = false;
  // Trazo de tinta alrededor, para que se lea sobre cualquier fondo.
  const inks = [[fur, GROWN], [trim, '']].map(([mesh, grow]) => { const line = new THREE.SkinnedMesh(mesh.geometry, outline(.015, { skinned: true, grow, tone: 'individual(vColor.rgb, uShift)', head: `uniform float uShift; ${TINT}`, uniforms: { uShift: shared.uShift, uLength: { value: info.furLength } } })); line.bind(mesh.skeleton, mesh.bindMatrix); line.name = 'ink'; line.frustumCulled = false; mesh.parent.add(line); return line.material; });
  const eyeMap = eyeAtlas(info.eye, info.eyes), mouthMap = mouthAtlas().clone(); mouthMap.needsUpdate = true;
  const eyeMaterial = faceMaterial(eyeMap, true), mouthMaterial = faceMaterial(mouthMap, false);
  for (const eye of eyes) { eye.material = eyeMaterial; eye.renderOrder = 3; eye.frustumCulled = false; }
  mouth.material = mouthMaterial; mouth.renderOrder = 2; mouth.frustumCulled = false;
  const pick = (map, list, name) => { const i = Math.max(0, list.indexOf(name)); map.offset.set((i % 4) * .25, Math.floor(i / 4) * .5); };
  let clock = 0;
  return {
    info, shared, eyes, showing: ['open', 'smile'], materials: [fur.material, ...inks, trim.material, eyeMaterial, mouthMaterial],
    face(clip, dt, blink, mood) {
      clock += dt;
      const [look, first, second, rate] = (mood && ['Idle', 'Walk', 'Sit', 'LookAround'].includes(clip) && mood) || FACES[clip] || FACES.Idle;
      this.showing = [blink ? 'closed' : look, second && Math.floor(clock * rate) % 2 ? second : first];
      pick(eyeMap, EYES, this.showing[0]); pick(mouthMap, MOUTHS, this.showing[1]);
      shared.uTime.value = clock;
    },
    dispose() { eyeMap.dispose(); mouthMap.dispose(); },
  };
}
