import { W, H, rnd, pick, reseed, sky, glow, mist, hill, leaf, foliage, limb, grass, fern, flower, mushroom, lantern, home, conifer, water, cloud, crystal, rock, frame, rays, motes, paper } from './brush.js';
const TAU = Math.PI * 2, BARK = ['#3a2415', '#6b4427', '#b98350'], MOSS = ['#3d4a1f', '#6f7f35', '#aab75c'];
const path = (c, pts, colors) => { for (let i = 0; i < 90; i++) { const t = Math.pow(i / 90, .8), x = pts[0][0] + (pts[1][0] - pts[0][0]) * t + Math.sin(t * 5) * pts[2], y = pts[0][1] + (pts[1][1] - pts[0][1]) * t; c.save(); c.globalAlpha = .85; c.fillStyle = pick(colors); c.beginPath(); c.ellipse(x + rnd(-1, 1) * (8 + t * 70), y, 9 + t * 42, 4 + t * 13, 0, 0, TAU); c.fill(); c.restore(); } };
const tree = (c, x, y, h, r, d, m, l) => { limb(c, [[x, y], [x + rnd(-10, 10), y - h * .5], [x + rnd(-14, 14), y - h]], r * .34, r * .16, ...BARK); foliage(c, x, y - h, r, d, m, l, { n: Math.round(r * 2), size: r * .2 }); };

export const SCENES = {
  mistwood(c) {
    sky(c, [[0, '#e9e0b0'], [.45, '#d9d8a8'], [1, '#8d9a5c']]); glow(c, 360, 300, 560, '#fff0b8', .9);
    c.save(); c.globalAlpha = .4; for (let i = 0; i < 13; i++) { const x = i * 92 + rnd(-30, 30); limb(c, [[x, 800], [x + rnd(-20, 20), 0]], rnd(18, 40), 14, '#9ba377', '#a9b083', '#c3c89a'); } c.restore();
    mist(c, 520, 280, '#f7f2d2', .6); rays(c, 120, -80, '#fff2b8', .5);
    hill(c, 720, 40, ['#a3ad5f', '#75863c', '#4c5b28'], { tufts: 900, light: '#d3d88a' });
    for (const [x, w] of [[60, 120], [1010, 150]]) limb(c, [[x, 1000], [x + 20, 500], [x - 20, -40]], w, w * .7, ...BARK);
    home(c, 610, 800, 1.55, { roof: MOSS[1], roofDark: MOSS[0], roofLight: MOSS[2] });
    limb(c, [[1020, 760], [860, 850], [780, 960], [600, 1010]], 80, 18, ...BARK); limb(c, [[60, 830], [190, 890], [290, 990]], 90, 14, ...BARK);
    path(c, [[545, 815], [430, 1130], 45], ['#b98f5a', '#cda56e', '#9c7443']);
    for (const [x, y, s] of [[250, 850, 1.3], [292, 872, .9], [860, 880, 1.500], [915, 905, 1], [735, 930, .8]]) mushroom(c, x, y, s, '#c8704f', '#f7e3bd');
    for (const [x, y, s] of [[180, 940, 1.1], [955, 960, .9]]) mushroom(c, x, y, s, '#e8d9a0', '#fff', '#ffe08a');
    for (let i = 0; i < 9; i++) fern(c, pick([rnd(0, 260), rnd(850, 1100)]), rnd(900, 1010), rnd(110, 190), -Math.PI / 2 + rnd(-.8, .8), '#56692c', '#8fa04a');
    lantern(c, 238, 330, 1.25, 340); lantern(c, 905, 250, 1, 260); foliage(c, 120, 60, 260, MOSS[0], MOSS[1], MOSS[2], { n: 330, size: 46 }); foliage(c, 960, 20, 270, MOSS[0], MOSS[1], MOSS[2], { n: 330, size: 46 });
    mist(c, 790, 90, '#fbf6da', .2, 7); motes(c, 26, '#ffd980', 350, 1000); frame(c, ['#2f3b17', '#465524', '#5e6e2e'], { blossoms: ['#fdeee4', '#e8b04a', '#eab7a6'], corners: [[-10, H + 10], [W + 10, H + 10]] });
  },
  dewmeadow(c) {
    sky(c, [[0, '#bfe0e2'], [.4, '#f4efc6'], [1, '#d6d67e']]); glow(c, 800, 210, 480, '#fff3b0', 1); cloud(c, 230, 190, .9, '#fffdf2', '#f3dfc7'); cloud(c, 610, 120, .55, '#fffdf2', '#f3dfc7');
    hill(c, 520, 60, ['#c3cf86', '#a3b563'], { freq: 3, phase: 1 }); for (const [x, y, r] of [[90, 560, 60], [170, 545, 80], [960, 545, 85], [1040, 560, 60]]) tree(c, x, y, r * 1.4, r, '#6f8637', '#9aae4c', '#cdd77c');
    hill(c, 640, 50, ['#b3c25a', '#86993a', '#5f7328'], { tufts: 1200, light: '#e2e48e' });
    home(c, 400, 720, 1.250, { wall: '#d9b27c', wallDark: '#9a6d40', roof: '#d98a78', roofLight: '#f4bba6', roofDark: '#9d4f41', kind: 'cone' });
    water(c, 780, 860, 250, 82, ['#cfe7d9', '#8fc0b5', '#5d9691']); for (const [x, y] of [[700, 850], [850, 890], [790, 830]]) { c.fillStyle = '#7b9a45'; c.beginPath(); c.ellipse(x, y, 34, 12, 0, .3, TAU); c.fill(); flower(c, x + 6, y - 9, 17, '#fbdbe0', '#f0b64e', 7); }
    path(c, [[345, 735], [230, 1130], 30], ['#e6cc92', '#d8b877', '#f0dcab']);
    const pet = ['#f7d3d4', '#fff4dc', '#f2b45c', '#e58a78', '#dcc0e6']; for (let i = 0; i < 210; i++) { const y = rnd(740, 1080), s = (y - 640) / 440; const x = rnd(W); if (Math.hypot((x - 780) / 265, (y - 860) / 95) < 1) continue; grass(c, x - 4, x + 4, y + 20 * s, 48 * s, ['#6f8a33', '#8fa643'], 2); flower(c, x, y - 28 * s, 24 * s, pick(pet), '#e9a53c', 5, '#e79a86'); }
    for (const [x, y, k] of [[560, 420, '#f3a65a'], [680, 510, '#e88f9a'], [880, 610, '#fff0c0']]) for (const s of [-1, 1]) { leaf(c, x, y, 34, s > 0 ? -.8 : -2.3, k); leaf(c, x, y, 24, s > 0 ? .5 : 2.6, k); }
    motes(c, 18, '#fff2a8', 500, 1000, 4); frame(c, ['#5b7128', '#7d933a', '#9db04e'], { blossoms: ['#fde6e2', '#eeb04a', '#eea493'], n: 22, shade: '#4a3512' });
  },
  pearlcove(c) {
    sky(c, [[0, '#a9d6d8'], [.38, '#fbe6cf'], [.5, '#f6d5bd'], [1, '#e8cfa4']]); glow(c, 260, 380, 430, '#fff0c4', 1); cloud(c, 800, 170, .9, '#fffaf0', '#f0cfc0');
    const g = c.createLinearGradient(0, 480, 0, 780); g.addColorStop(0, '#b6dcd5'); g.addColorStop(1, '#5fa7a6'); c.fillStyle = g; c.fillRect(0, 480, W, 330);
    for (let i = 0; i < 180; i++) { const y = rnd(485, 800), l = (y - 470) / 330 * 90 + 6, x = rnd(W); c.globalAlpha = rnd(.2, .7); c.strokeStyle = pick(['#fff8e4', '#8fcac5', '#4c9296', '#ffe7bd']); c.lineWidth = rnd(1.5, 4); c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - 5, x + l, y); c.stroke(); } c.globalAlpha = 1;
    rock(c, 960, 640, 260, 230, '#e9d6bd', '#b69a86', '#77635c'); rock(c, 1070, 650, 200, 330, '#e2ccb2', '#a98d7b', '#6b5752'); foliage(c, 1010, 390, 90, '#5d7a4d', '#86a066', '#bccb88', { n: 140, size: 22 });
    hill(c, 775, 34, ['#f8e6c2', '#eacb98', '#d2a873'], { freq: 1.4, phase: .5, tufts: 260, size: 5 });
    c.save(); c.strokeStyle = '#fffdf3'; c.lineWidth = 13; c.globalAlpha = .85; c.beginPath(); for (let x = 0; x <= W; x += 14) c.lineTo(x, 772 - Math.sin(x / W * Math.PI * 1.4 + .5) * 34 + Math.sin(x * .04) * 7); c.stroke(); c.restore();
    home(c, 640, 890, 1.500, { wall: '#f0d9bb', wallDark: '#b58d6d', roof: '#e3a596', roofLight: '#fbdccb', roofDark: '#b06f66', kind: 'shell' });
    const shell = (x, y, s, k) => { c.save(); c.translate(x, y); c.rotate(rnd(-.5, .5)); for (let i = -4; i <= 4; i++) { c.fillStyle = i % 2 ? k : '#fff3e2'; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(i * .28 - .15) * s, -Math.cos(i * .28 - .15) * s); c.lineTo(Math.sin(i * .28 + .15) * s, -Math.cos(i * .28 + .15) * s); c.fill(); } c.restore(); };
    for (const [x, y, s, k] of [[190, 960, 66, '#eeb1a0'], [300, 1010, 44, '#f2cf94'], [860, 985, 58, '#d9a7b4'], [930, 940, 36, '#f1c9a0'], [450, 1000, 36, '#e7a090']]) shell(x, y, s, k);
    for (const [x, n] of [[110, 13], [985, 13]]) grass(c, x - 60, x + 60, 910, 130, ['#7e9a62', '#a5b87a', '#5d7d55'], n * 4);
    for (const [x, y, r] of [[380, 940, 15], [780, 1000, 19], [560, 985, 11]]) { const k = c.createRadialGradient(x - r * .4, y - r * .4, 1, x, y, r); k.addColorStop(0, '#fff'); k.addColorStop(.5, '#f7ebe6'); k.addColorStop(1, '#c4b1b6'); c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.strokeStyle = '#6d5c58'; c.lineWidth = 5; c.lineCap = 'round'; for (const [x, y, s] of [[430, 250, 26], [510, 300, 18], [350, 310, 15]]) { c.beginPath(); c.moveTo(x - s, y - s * .4); c.quadraticCurveTo(x - s * .4, y - s * .7, x, y); c.quadraticCurveTo(x + s * .4, y - s * .7, x + s, y - s * .4); c.stroke(); }
    lantern(c, 860, 740, .8, 60); motes(c, 14, '#fff3cf', 500, 950, 4); frame(c, ['#5b7a55', '#7e9b68', '#a4b87f'], { blossoms: ['#fbe0d4', '#e9ad5a', '#e79f8c'], corners: [[-10, -10], [W + 10, -10]], n: 20, shade: '#5a3a26' });
  },
  starlitgrove(c) {
    sky(c, [[0, '#1f2350'], [.4, '#4b4684'], [.62, '#b3749a'], [.75, '#eeb088'], [1, '#4b3a5c']]); for (let i = 0; i < 190; i++) { c.globalAlpha = rnd(.3, 1); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(rnd(W), rnd(0, 520), rnd(1, 3.4), 0, TAU); c.fill(); } c.globalAlpha = 1;
    glow(c, 780, 210, 300, '#fff0c0', .7); c.fillStyle = '#fff3cd'; c.beginPath(); c.arc(780, 210, 72, 0, TAU); c.fill(); c.fillStyle = '#45427f'; c.beginPath(); c.arc(812, 190, 66, 0, TAU); c.fill();
    c.strokeStyle = '#ffe9b0'; c.globalAlpha = .55; c.lineWidth = 2; c.beginPath(); [[210, 160], [280, 110], [350, 170], [330, 260], [250, 270], [210, 160]].forEach(p => c.lineTo(...p)); c.stroke(); c.globalAlpha = 1; for (const [x, y] of [[210, 160], [280, 110], [350, 170], [330, 260], [250, 270]]) glow(c, x, y, 26, '#fff2c0', 1);
    hill(c, 620, 70, ['#5a5180', '#3c3862'], { freq: 3, tufts: 300 }); hill(c, 720, 46, ['#4d5a5c', '#33474a', '#223238'], { phase: 1, light: '#8a9a7c', tufts: 1100 });
    for (const [x, h, r] of [[95, 330, 170], [1010, 370, 190]]) tree(c, x, 800, h, r, '#27343f', '#3d5355', '#7e936f');
    home(c, 470, 830, 1.35, { wall: '#7c5a5a', wallDark: '#3f2d42', roof: '#4f5f86', roofLight: '#8c95bd', roofDark: '#2c3357', kind: 'cone' });
    water(c, 790, 950, 260, 74, ['#7a6d9b', '#474a7d', '#2a2f58'], '#ffdfa0'); path(c, [[410, 840], [270, 1130], 34], ['#7d6a72', '#947b77', '#675863']);
    for (let i = 0; i < 26; i++) { const x = pick([rnd(20, 330), rnd(560, 1080)]), y = rnd(870, 1070); grass(c, x - 14, x + 14, y, 60, ['#4d6a5c', '#6e8a6a'], 6); flower(c, x, y - 55, 21, pick(['#c9b8f0', '#f0c9e0', '#b8d3f2']), '#ffe39a', 5); glow(c, x, y - 55, 48, '#c8b4ff', .4); }
    for (const [x, y, r, s] of [[205, 420, 250, 1.1], [905, 400, 220, 1.1], [690, 640, 60, .7]]) lantern(c, x, y, s, r); if (true) { c.strokeStyle = '#3a2a2a'; c.lineWidth = 9; c.beginPath(); c.moveTo(690, 860); c.lineTo(690, 600); c.quadraticCurveTo(690, 585, 712, 585); c.stroke(); }
    motes(c, 60, '#ffe07a', 480, 1050, 5); frame(c, ['#1b2436', '#27364a', '#34495a'], { blossoms: ['#d9c8f5', '#ffe08a', '#a88fd8'], shade: '#120f2a' });
  },
  cloudisles(c) {
    sky(c, [[0, '#a7c7e6'], [.35, '#f7cfd6'], [.65, '#fde0c0'], [1, '#f3b9b0']]); glow(c, 850, 480, 520, '#fff0c6', .95);
    for (const [x, y, s] of [[160, 210, 1], [900, 160, 1.1], [520, 100, .6], [1010, 420, .7]]) cloud(c, x, y, s, '#fffaf3', '#f3c9cb');
    const isle = (x, y, w, h, top) => { c.save(); const g = c.createLinearGradient(x - w / 2, y, x + w / 2, y + h); g.addColorStop(0, '#d8a37b'); g.addColorStop(.5, '#a86f5c'); g.addColorStop(1, '#774a4e'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w / 2, y); c.bezierCurveTo(x - w * .4, y + h * .4, x - w * .12, y + h * .6, x - w * .03, y + h); c.bezierCurveTo(x + w * .1, y + h * .7, x + w * .4, y + h * .4, x + w / 2, y); c.closePath(); c.fill(); c.clip(); for (let i = 0; i < 60; i++) { c.globalAlpha = rnd(.15, .4); c.strokeStyle = pick(['#f0c49a', '#6d4348']); c.lineWidth = rnd(3, 8); const px = x + rnd(-w / 2, w / 2); c.beginPath(); c.moveTo(px, y + rnd(h * .6)); c.lineTo(px + (x - px) * .3, y + rnd(h * .3, h)); c.stroke(); } c.restore();
      for (let i = 0; i < w * .8; i++) { const k = rnd(-1, 1); c.strokeStyle = pick(['#8fae67', '#b5c97e', '#6d9058', '#dbe3a0']); c.lineWidth = rnd(3, 6); c.lineCap = 'round'; const px = x + k * w / 2, py = y + rnd(-14, 16) - (1 - k * k) * top; c.beginPath(); c.moveTo(px, py + 14); c.lineTo(px + rnd(-8, 8), py - rnd(6, 20)); c.stroke(); } 
      c.save(); c.fillStyle = '#9dba70'; c.beginPath(); c.ellipse(x, y, w / 2, 20, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y - top * 2, x + w / 2, y); c.fill(); c.restore(); for (let i = 0; i < w; i++) { const k = rnd(-.98, .98); c.strokeStyle = pick(['#8fae67', '#b5c97e', '#7b9c5c', '#dbe3a0']); c.globalAlpha = .8; c.lineWidth = rnd(3, 6); const px = x + k * w / 2, py = y + 12 - rnd() * (1 - k * k) * top; c.beginPath(); c.moveTo(px, py + 8); c.lineTo(px + rnd(-7, 7), py - rnd(6, 16)); c.stroke(); } c.globalAlpha = 1; };
    isle(190, 500, 250, 180, 24); tree(c, 170, 485, 80, 58, '#c17f8d', '#eba9ae', '#fdd9d2'); isle(930, 610, 260, 190, 24); 
    limb(c, [[960, 600], [955, 430]], 34, 22, '#8c6250', '#d7ad86', '#f7dfbd'); for (let i = 0; i < 4; i++) { c.save(); c.translate(955, 440); c.rotate(i * Math.PI / 2 + .5); c.fillStyle = '#fff3de'; c.strokeStyle = '#a4705a'; c.lineWidth = 5; c.beginPath(); c.rect(10, -4, 118, 34); c.fill(); c.stroke(); c.restore(); }
    cloud(c, 250, 720, 1.200, '#fffaf3', '#f2c5c8'); cloud(c, 930, 850, 1.3, '#fffaf3', '#f2c5c8'); isle(545, 850, 640, 270, 54); tree(c, 330, 830, 150, 92, '#bf7a8b', '#ea a6ad'.replace(' ', ''), '#fddcd4');
    home(c, 610, 815, 1.250, { wall: '#eccfa9', wallDark: '#ad7f68', roof: '#9cb6d6', roofLight: '#dbe8f3', roofDark: '#667fa6', kind: 'dome' });
    c.strokeStyle = '#8a5d4c'; c.lineWidth = 5; for (const dy of [0, 34]) { c.beginPath(); c.moveTo(232, 838 - 330 - dy + 0); c.quadraticCurveTo(230, 740 - dy, 292, 838 - dy); c.stroke(); }
    const kite = (x, y, s, a, k) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = k[0]; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .7, 0); c.lineTo(0, s * 1.2); c.closePath(); c.fill(); c.fillStyle = k[1]; c.beginPath(); c.moveTo(0, -s); c.lineTo(-s * .7, 0); c.lineTo(0, s * 1.2); c.closePath(); c.fill(); c.strokeStyle = '#8a5d4c'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, s * 1.2); c.bezierCurveTo(40, s * 2, -40, s * 2.7, 10, s * 3.5); c.stroke(); for (const t of [1.9, 2.5, 3.1]) { leaf(c, 2, s * t, 20, .4, k[0]); leaf(c, 2, s * t, 20, 2.7, k[1]); } c.restore(); };
    kite(440, 330, 62, .35, ['#e07f6c', '#f5b98a']); kite(700, 260, 44, -.3, ['#7fa3c7', '#cfe0ee']); for (let i = 0; i < 34; i++) leaf(c, rnd(W), rnd(250, 1000), rnd(12, 24), rnd(TAU), pick(['#f6b9bf', '#fbd6d2', '#fff0e4']));
    cloud(c, 90, 1040, 1.500, '#fffaf5', '#f5cfcf'); cloud(c, 560, 1090, 1.6, '#fffaf5', '#f5cfcf'); cloud(c, 1010, 1060, 1.5, '#fffaf5', '#f5cfcf'); frame(c, ['#d98f9b', '#eeb0b4', '#f8cfcb'], { blossoms: ['#fff0ea', '#f2b45c', '#f0a9a6'], corners: [[-10, -10], [W + 10, -10]], n: 16, size: 60, shade: '#6b3c47' });
  },
  amberwood(c) {
    sky(c, [[0, '#f3c27a'], [.45, '#fbe0a6'], [1, '#c98a45']]); glow(c, 640, 390, 560, '#fff2be', 1); rays(c, 980, -80, '#ffe6a0', .0, 1);
    c.save(); c.globalAlpha = .45; for (let i = 0; i < 12; i++) { const x = i * 100 + rnd(-30, 30); limb(c, [[x, 760], [x + rnd(-14, 14), 60]], rnd(16, 34), 12, '#c08a55', '#cf9c65', '#e4b981'); foliage(c, x, rnd(120, 300), 110, '#d99a4a', '#e8b264', '#f6d08a', { n: 60, size: 30 }); } c.restore(); mist(c, 560, 200, '#ffeec2', .5);
    hill(c, 730, 44, ['#d9a04c', '#b87434', '#7c4a24'], { tufts: 1000, light: '#f6cf7e' });
    for (const [x, w] of [[120, 130], [985, 140]]) limb(c, [[x, 960], [x + 14, 520], [x - 24, 90]], w, w * .55, ...BARK);
    foliage(c, 150, 150, 260, ['#a8481f', '#94401d'], ['#d9772e', '#cf6a2a'], ['#f3b04a', '#f7c765'], { n: 420, size: 46 }); foliage(c, 960, 130, 270, ['#9c451f', '#b0571f'], ['#dd8a35', '#c9662a'], ['#f8c35f', '#ffd983'], { n: 420, size: 46 });
    home(c, 545, 830, 1.500, { wall: '#9a6236', wallDark: '#5b351c', roof: '#c8703a', roofLight: '#efab5c', roofDark: '#7c3a1c' }); path(c, [[470, 845], [560, 1130], -40], ['#e3b56f', '#cf985a', '#f0cc88']);
    const basket = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#9b6a38'; c.beginPath(); c.moveTo(-50, -50); c.lineTo(50, -50); c.quadraticCurveTo(48, 0, 34, 8); c.lineTo(-34, 8); c.quadraticCurveTo(-48, 0, -50, -50); c.fill(); for (let j = 0; j < 5; j++) for (let i = -5; i < 5; i++) { c.strokeStyle = (i + j) % 2 ? '#d5a765' : '#75491f'; c.lineWidth = 5; c.beginPath(); c.moveTo(i * 9.500, -44 + j * 11); c.lineTo(i * 9.500 + 8, -44 + j * 11); c.stroke(); } c.restore(); for (let i = 0; i < 12; i++) { const px = x + rnd(-44, 44) * s, py = y - rnd(52, 82) * s; c.fillStyle = '#6e3b1d'; c.beginPath(); c.ellipse(px, py, 13 * s, 15 * s, 0, 0, TAU); c.fill(); c.fillStyle = '#b9783e'; c.beginPath(); c.ellipse(px - 3 * s, py - 4 * s, 5 * s, 6 * s, 0, 0, TAU); c.fill(); } };
    basket(800, 925, 1.25); basket(245, 950, .95); for (const [x, y, s] of [[330, 905, 1.1], [905, 950, .9], [365, 925, .7]]) mushroom(c, x, y, s, '#b4532c', '#fbe3b4');
    for (let i = 0; i < 190; i++) leaf(c, rnd(W), 780 + Math.pow(rnd(), .7) * 330, rnd(18, 38), rnd(TAU), pick(['#c95f28', '#e8923c', '#f3b94f', '#9c451f', '#dd7a34']), 'rgba(110,50,20,.4)'); for (let i = 0; i < 22; i++) leaf(c, rnd(W), rnd(260, 760), rnd(20, 34), rnd(TAU), pick(['#e8923c', '#f3b94f', '#d9692c']));
    lantern(c, 300, 400, 1.15, 220); lantern(c, 850, 380, 1.1, 200); motes(c, 18, '#ffe09a', 400, 950); frame(c, ['#7a3517', '#9c4a1e', '#c26a2a'], { blossoms: null, corners: [[-10, H + 10], [W + 10, H + 10]], n: 22, shade: '#3a1a08' });
  },
  snowlantern(c) {
    sky(c, [[0, '#51699a'], [.38, '#a7b6d2'], [.6, '#f3d3c3'], [1, '#dfe8f2']]); for (let i = 0; i < 70; i++) { c.globalAlpha = rnd(.2, .8); c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(rnd(W), rnd(0, 340), rnd(1, 3), 0, TAU); c.fill(); } c.globalAlpha = 1;
    const peak = (x, y, w, h) => { c.fillStyle = '#8ea1c4'; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - h); c.lineTo(x + w, y); c.fill(); c.fillStyle = '#7288b0'; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y); c.lineTo(x + w * .12, y); c.lineTo(x + w * .2, y - h * .45); c.fill(); c.fillStyle = '#f8f6f4'; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w * .36, y - h * .64); c.lineTo(x + w * .17, y - h * .7); c.lineTo(x + w * .03, y - h * .52); c.lineTo(x - w * .13, y - h * .69); c.lineTo(x - w * .32, y - h * .68); c.fill(); }; peak(270, 620, 360, 400); peak(850, 630, 400, 470); peak(560, 640, 260, 260); mist(c, 610, 130, '#fbeee8', .7);
    hill(c, 700, 50, ['#f4f6fa', '#d5dfee', '#a9bbd6'], { freq: 2.500, tufts: 260, size: 5 }); for (const [x, y, h] of [[70, 790, 420], [205, 770, 290], [930, 770, 330], [1050, 800, 470], [830, 740, 190]]) conifer(c, x, y, h, '#2c4a4b', '#446664', '#7c9a8b', '#f8fafc');
    hill(c, 830, 36, ['#ffffff', '#e2e9f4', '#b4c4dc'], { phase: 2, tufts: 200, size: 5 }); home(c, 530, 880, 1.500, { wall: '#9b6a45', wallDark: '#5d3d2b', roof: '#eff3f8', roofLight: '#ffffff', roofDark: '#b3c1d8', kind: 'cone' });
    path(c, [[455, 895], [330, 1130], 40], ['#c9d5e8', '#dbe4f1', '#b9c8df']); glow(c, 560, 940, 250, '#ffcf86', .5);
    for (const [x, y] of [[300, 900], [735, 930], [235, 1010]]) { c.strokeStyle = '#4b3527'; c.lineWidth = 10; c.beginPath(); c.moveTo(x, y + 90); c.lineTo(x, y - 60); c.stroke(); lantern(c, x, y - 60, .85, 10); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y - 76, 34, 12, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x, y + 92, 52, 18, 0, 0, TAU); c.fill(); }
    for (const [x, y, h, a] of [[880, 1000, 110, -.2], [925, 1010, 150, .1], [970, 1005, 90, .35]]) crystal(c, x, y, h, a, '#eef8ff', '#b7d5ee', '#83a8cf'); for (let i = 0; i < 170; i++) { c.globalAlpha = rnd(.5, 1); c.fillStyle = '#fff'; c.beginPath(); c.arc(rnd(W), rnd(H), rnd(2, 7), 0, TAU); c.fill(); } c.globalAlpha = 1;
    frame(c, ['#2b4a4a', '#3d6059', '#5a7d6d'], { blossoms: ['#c94f3f', '#7d2a22', '#e27a64'], corners: [[-10, -10], [W + 10, -10]], n: 26, size: 80, shade: '#1f2a4a' });
  },
  crystaloasis(c) {
    sky(c, [[0, '#8fc3cf'], [.36, '#fbdcc0'], [.6, '#f6b79a'], [1, '#e3a07c']]); glow(c, 760, 330, 430, '#fff2c4', 1); c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(760, 330, 58, 0, TAU); c.fill();
    hill(c, 560, 70, ['#f0b497', '#d98f78'], { freq: 2.500, phase: .6, tufts: 120, size: 4 }); hill(c, 660, 54, ['#f7c9a6', '#e5a384', '#c97f68'], { freq: 2, phase: 2.4, tufts: 160, size: 4 });
    const palm = (x, y, h, lean) => { limb(c, [[x, y], [x + lean * .3, y - h * .55], [x + lean, y - h]], h * .1, h * .055, '#7c4a33', '#b2774f', '#e2b07c'); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .52; for (let t = 0; t < 1; t += .045) { const l = h * .5, px = x + lean + Math.cos(a) * l * t, py = y - h + Math.sin(a) * l * t * .7 + t * t * l * .62, s = 44 * (1 - t * .6) * h / 420; leaf(c, px, py, s, a + 1 + t * .5, pick(['#5d8a5a', '#7ea868'])); leaf(c, px, py, s, a - .8 + t * .9, pick(['#8fb673', '#bcd18b'])); } } };
    palm(180, 820, 470, 70); palm(75, 850, 330, -40); palm(990, 800, 420, -70);
    for (const [x, y, h, a] of [[880, 790, 170, -.25], [930, 800, 250, 0], [985, 800, 180, .28], [300, 800, 110, -.2], [335, 805, 150, .12]]) crystal(c, x, y, h, a, '#fbe3ee', '#dba6cc', '#a06fa8');
    hill(c, 780, 26, ['#fbd9b4', '#eeb78e', '#cf8f6c'], { phase: 1, tufts: 180, size: 4 }); home(c, 560, 830, 1.35, { wall: '#f1c79c', wallDark: '#b97d5a', roof: '#6fb0ab', roofLight: '#bfe2d6', roofDark: '#3d7a7d', kind: 'dome' });
    water(c, 590, 965, 400, 92, ['#d8f1e4', '#7cc7c0', '#3f9299'], '#fffbe0'); glow(c, 590, 960, 330, '#a6f0e2', .35);
    const cactus = (x, y, s) => { c.lineCap = 'round'; for (const [k, w] of [['#4c7a58', 46], ['#79a672', 32], ['#a9c98d', 9]]) { c.strokeStyle = k; c.lineWidth = w * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 120 * s); c.moveTo(x, y - 45 * s); c.quadraticCurveTo(x + 48 * s, y - 45 * s, x + 48 * s, y - 88 * s); c.moveTo(x, y - 28 * s); c.quadraticCurveTo(x - 44 * s, y - 28 * s, x - 44 * s, y - 66 * s); c.stroke(); } flower(c, x, y - 146 * s, 24 * s, '#f58f8c', '#ffd884', 6); flower(c, x + 48 * s, y - 112 * s, 17 * s, '#fbc0a8', '#ffd884', 6); }; cactus(180, 1000, 1.15); cactus(1000, 985, .95);
    for (const [x, y, w, h] of [[300, 1030, 90, 46], [860, 1045, 110, 54], [930, 1060, 60, 34]]) rock(c, x, y, w, h, '#fbdcc0', '#d99d80', '#96614f'); c.strokeStyle = '#8a5a45'; c.lineWidth = 4; c.beginPath(); c.moveTo(640, 655); c.quadraticCurveTo(760, 720, 900, 640); c.stroke(); ['#e5806c', '#f6d08c', '#7fb8b0', '#e5a0b0', '#f6d08c'].forEach((k, i) => { const t = .12 + i * .18, x = 640 + 260 * t, y = 655 * (1 - t) ** 2 + 2 * 720 * t * (1 - t) + 640 * t * t; c.fillStyle = k; c.beginPath(); c.moveTo(x - 17, y - 2); c.lineTo(x + 17, y); c.lineTo(x + 2, y + 42); c.fill(); });
    motes(c, 22, '#ffe9ba', 450, 1000, 4); frame(c, ['#4c7a58', '#6b9665', '#93b57a'], { blossoms: ['#f9b7a4', '#ffd884', '#e07f76'], corners: [[-10, -10], [W + 10, -10]], n: 18, shade: '#5c2c22' });
  },
};
export function paint(name, canvas) {
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  reseed(name.length * 7919 + 17); SCENES[name](c); paper(c);
}
