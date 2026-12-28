// Los cuadros que pinta la criatura. Salen de la semilla y del nivel de arte que guarda el motor: el mismo cuadro se ve igual en el caballete, en la galería y en el Cuaderno.
const PALETTES = [['#ff7a6b', '#ffc94d', '#5bb7e8', '#7cc46a', '#b48be0'], ['#f2668b', '#ffb35c', '#4fc3c0', '#8ccf5e', '#6f8fe0'], ['#e9604f', '#f7d154', '#4a90d9', '#5fae57', '#f29ac0'], ['#ff9e5e', '#ffe07a', '#7ccbe8', '#9ad07a', '#d18ae0']];
const INK = '#4a3630';

function dice(seed) { let s = (seed >>> 0) || 7; return (a = 1, b) => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223 >>> 0; const v = ((s ^ (s >>> 13)) >>> 0) / 4294967296; return b === undefined ? v * a : a + v * (b - a); }; }

/** Lista de trazos en orden. Con más nivel hay más fondo, más detalle y menos temblor. */
function strokes(art, skin) {
  const roll = dice(art.seed * 31 + art.number * 977), skill = Math.min(1, (art.skill || 0) / 10), tones = PALETTES[Math.floor(roll(PALETTES.length))], pick = () => tones[Math.floor(roll(tones.length))], shaky = .028 * (1 - skill * .75), ops = [];
  const jit = () => roll(-shaky, shaky);
  const blob = (x, y, rx, ry, fill, line = INK) => ops.push(c => { c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, w = 1 + Math.sin(a * 3 + x * 9) * shaky * 2.4; c.lineTo(x + Math.cos(a) * rx * w, y + Math.sin(a) * ry * w); } c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.stroke(); } });
  const poly = (points, fill, line = INK) => { const p = points.map(([x, y]) => [x + jit(), y + jit()]); ops.push(c => { c.beginPath(); p.forEach(q => c.lineTo(...q)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.stroke(); } }); };
  const line = (points, tone = INK, wide = 1) => { const p = points.map(([x, y]) => [x + jit(), y + jit()]); ops.push(c => { c.beginPath(); p.forEach(q => c.lineTo(...q)); c.strokeStyle = tone; const w = c.lineWidth; c.lineWidth = w * wide; c.stroke(); c.lineWidth = w; }); };
  const wash = (y0, y1, tone) => { const rows = 5; for (let i = 0; i < rows; i++) { const y = y0 + (y1 - y0) * (i + .5) / rows, w = (y1 - y0) / rows; ops.push(c => { c.beginPath(); c.moveTo(-.02, y); c.quadraticCurveTo(.5, y + (i % 2 ? .02 : -.02), 1.02, y); c.strokeStyle = tone; const k = c.lineWidth; c.lineWidth = w * 1.35; c.stroke(); c.lineWidth = k; }); } };
  const star = (x, y, r, fill, line = INK) => poly(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), fill, line);
  const heart = (x, y, r, fill) => ops.push(c => { c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.5, y, x - r, y - r * 1.05, x, y - r * .35); c.bezierCurveTo(x + r, y - r * 1.05, x + r * 1.5, y, x, y + r); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.stroke(); });
  const flower = (x, y, r, tone) => { line([[x, y], [x + jit() * 2, .92]], '#5b9a4a', 1.4); for (let i = 0; i < 5; i++) { const a = i * 1.257 + roll(.4); blob(x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7, r * .5, r * .5, tone, null); } blob(x, y, r * .38, r * .38, '#ffd65c'); };
  const face = (x, y, r) => { for (const k of [-1, 1]) { blob(x + k * r * .38, y - r * .05, r * .1, r * .14, INK, null); blob(x + k * r * .62, y + r * .25, r * .14, r * .09, '#ff9d92', null); } line([[x - r * .16, y + r * .24], [x, y + r * .36], [x + r * .16, y + r * .24]]); };
  const body = (x, y, r, tone) => { for (const k of [-1, 1]) blob(x + k * r * .62, y - r * .95, r * .26, r * .42, tone); blob(x, y + r * 1.15, r * .72, r * .68, tone); blob(x, y, r, r * .9, tone); if (skill > .25) blob(x, y + r * 1.25, r * .4, r * .4, '#fff3d9', null); face(x, y, r); };
  const sun = () => { const x = roll() < .5 ? .14 : .86; blob(x, .14, .1, .1, '#ffd65c'); if (skill > .15) for (let i = 0; i < 8; i++) { const a = i * .785; line([[x + Math.cos(a) * .13, .14 + Math.sin(a) * .13], [x + Math.cos(a) * .18, .14 + Math.sin(a) * .18]], '#f2a93b'); } };
  const cloud = (x, y) => { for (const [a, b, r] of [[-.07, .01, .05], [0, -.02, .07], [.07, .01, .05]]) blob(x + a, y + b, r, r * .8, '#ffffff', null); };
  const day = ['self', 'home', 'garden', 'food', 'rainbow', 'friend', 'tree', 'flower'].includes(art.subject), grass = () => wash(.8, 1.02, '#9ed07a');
  if (skill > .1) wash(0, day ? .8 : 1.02, art.subject === 'moon' || art.subject === 'star' ? '#5a66b0' : art.subject === 'fish' ? '#9fdcf0' : art.subject === 'heart' ? '#ffe3e0' : '#d6f0fb');
  if (day) { grass(); if (art.subject !== 'rainbow') sun(); if (skill > .35) { cloud(roll(.3, .5), .16); } }
  switch (art.subject) {
    case 'self': body(.5, .46, .2, skin || pick()); break;
    case 'friend': body(.31, .5, .15, skin || pick()); body(.7, .52, .14, pick()); heart(.5, .24, .06, '#ff6f7d'); break;
    case 'home': poly([[.24, .48], [.76, .48], [.76, .86], [.24, .86]], '#fff0cf'); poly([[.17, .5], [.5, .2], [.83, .5]], pick()); poly([[.43, .62], [.57, .62], [.57, .86], [.43, .86]], pick()); blob(.33, .6, .055, .055, '#9fdcf0'); blob(.67, .6, .055, .055, '#9fdcf0'); if (skill > .3) { for (let i = 0; i < 3; i++) blob(.68 + i * .03, .2 - i * .06, .03 + i * .01, .025 + i * .008, '#ffffff', null); } break;
    case 'garden': for (let i = 0; i < 4 + Math.round(skill * 4); i++) flower(.12 + i * .76 / (3 + Math.round(skill * 4)), roll(.48, .66), roll(.06, .09), pick()); break;
    case 'flower': flower(.5, .42, .2, pick()); for (const k of [-1, 1]) blob(.5 + k * .1, .76, .09, .04, '#7cc46a'); break;
    case 'heart': heart(.5, .48, .27, '#ff6f7d'); for (let i = 0; i < 3 + skill * 6; i++) heart(roll(.1, .9), roll() < .5 ? roll(.08, .18) : roll(.82, .92), roll(.03, .055), pick()); break;
    case 'moon': ops.push(c => { c.beginPath(); c.arc(.5, .46, .26, .9, 5.4); c.bezierCurveTo(.5, .34, .5, .58, .5 + Math.cos(.9) * .26, .46 + Math.sin(.9) * .26); c.fillStyle = '#ffe08a'; c.fill(); c.strokeStyle = INK; c.stroke(); }); for (let i = 0; i < 5 + skill * 6; i++) star(roll(.62, .94), roll(.08, .9), roll(.025, .05), '#fff2c2', null); break;
    case 'star': star(.5, .5, .32, '#ffd65c'); face(.5, .5, .17); for (let i = 0; i < 4 + skill * 6; i++) star(roll(.06, .94), roll() < .5 ? roll(.05, .16) : roll(.86, .95), roll(.02, .045), pick(), null); break;
    case 'fish': { const tone = pick(); poly([[.7, .5], [.9, .34], [.9, .66]], tone); blob(.48, .5, .26, .18, tone); blob(.34, .45, .035, .04, INK, null); for (let i = 0; i < 3; i++) line([[.46 + i * .08, .4], [.5 + i * .08, .5], [.46 + i * .08, .6]], '#ffffff'); for (let i = 0; i < 3 + skill * 4; i++) blob(roll(.08, .24), roll(.1, .6), .022, .022, '#ffffff'); if (skill > .3) for (const x of [.15, .82]) line([[x, 1], [x + .04, .88], [x - .02, .78]], '#4fae7a', 2.2); break; }
    case 'food': blob(.5, .76, .32, .07, '#ffffff'); poly([[.28, .72], [.72, .72], [.66, .48], [.34, .48]], pick()); blob(.5, .46, .2, .1, '#fff3d9'); blob(.5, .34, .06, .06, '#ff5f5f'); break;
    case 'rainbow': ['#ff7a6b', '#ffb35c', '#ffe07a', '#8ccf5e', '#6fb7ea', '#b48be0'].forEach((tone, i) => ops.push(c => { c.beginPath(); c.arc(.5, .82, .44 - i * .045, Math.PI, 0); c.strokeStyle = tone; const w = c.lineWidth; c.lineWidth = .048; c.stroke(); c.lineWidth = w; })); cloud(.1, .8); cloud(.9, .8); break;
    default: poly([[.45, .56], [.55, .56], [.58, .88], [.42, .88]], '#a8714a'); for (const [x, y, r] of [[.36, .46, .15], [.64, .46, .15], [.5, .32, .19]]) blob(x, y, r, r * .9, '#7cc46a'); for (let i = 0; i < 5; i++) blob(roll(.3, .7), roll(.24, .52), .026, .026, '#ff6b5a', null);
  }
  ops.push(c => { c.fillStyle = INK; c.font = 'bold .055px sans-serif'; });
  return ops;
}

/** Dibuja el cuadro. `part`: cuánto lleva pintado, de 0 a 1. */
export function paintArt(canvas, art, { size = 192, part = 1, skin } = {}) {
  const tall = Math.round(size * 1.15); if (canvas.width !== size) { canvas.width = size; canvas.height = tall; }
  const c = canvas.getContext('2d'), ops = canvas.ops?.key === art.number + art.subject ? canvas.ops.list : (canvas.ops = { key: art.number + art.subject, list: strokes(art, skin) }).list;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, size, tall); c.setTransform(size, 0, 0, tall, 0, 0); c.lineWidth = .016; c.lineCap = c.lineJoin = 'round';
  const n = Math.ceil(ops.length * part); for (let i = 0; i < n; i++) ops[i](c);
  return n;
}
