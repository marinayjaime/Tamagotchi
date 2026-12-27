// Pinceles para las ilustraciones de la interfaz (prólogo y biomas). Todo se pinta por código sobre un lienzo;
// la paleta y la luz siguen ArtDirectionV2/Concepts/Brumin_Mistwood.png.
export const W = 1100, H = 1100;
let seed = 1;
export const reseed = n => { seed = n; };
export const rnd = (a = 1, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const r = seed / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
export const pick = list => list[Math.floor(rnd(list.length))];
const TAU = Math.PI * 2;

export function sky(c, stops) {
  const g = c.createLinearGradient(0, 0, 0, H);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
export function glow(c, x, y, r, color, alpha = 1, mode = 'screen') {
  c.save(); c.globalCompositeOperation = mode; c.globalAlpha = alpha;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(.35, color + '88'); g.addColorStop(1, color + '00');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
}
export function mist(c, y, h, color, alpha, n = 16) {
  c.save(); c.filter = 'blur(26px)'; c.fillStyle = color;
  for (let i = 0; i < n; i++) { c.globalAlpha = alpha * rnd(.4, 1); c.beginPath(); c.ellipse(rnd(W), y + rnd(-h, h) / 2, rnd(140, 340), rnd(.15, .4) * h, 0, 0, TAU); c.fill(); }
  c.restore();
}
/** Colina con textura de pinceladas que siguen su contorno. */
export function hill(c, base, amp, colors, { freq = 2, phase = 0, tufts = 700, size = 15, light = null } = {}) {
  const at = x => base - Math.sin(x / W * Math.PI * freq + phase) * amp - Math.sin(x / W * 9 + phase * 2) * amp * .18;
  c.save(); c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) c.lineTo(x, at(x));
  c.lineTo(W, H); c.closePath();
  const g = c.createLinearGradient(0, base - amp, 0, H);
  g.addColorStop(0, colors[0]); g.addColorStop(1, colors[colors.length - 1]);
  c.fillStyle = g; c.fill(); c.clip();
  for (let i = 0; i < tufts; i++) {
    const x = rnd(W), d = Math.pow(rnd(), 1.5) * (H - at(x)), y = at(x) + d;
    c.globalAlpha = rnd(.12, .4); c.strokeStyle = light && d < 40 && rnd() < .6 ? light : pick(colors); c.lineWidth = rnd(2, 6); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + rnd(-6, 6), y - size * .6, x + rnd(-size, size) * .7, y - size * rnd(.6, 1.3)); c.stroke();
  }
  c.restore();
  return at;
}
export function leaf(c, x, y, len, angle, color, vein = null) {
  c.save(); c.translate(x, y); c.rotate(angle); c.fillStyle = color;
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * .25, -len * .42, len * .75, -len * .32, len, 0); c.bezierCurveTo(len * .75, len * .32, len * .25, len * .42, 0, 0); c.fill();
  if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(1, len * .035); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * .5, -len * .05, len * .9, 0); c.stroke();
    c.lineWidth *= .6; for (const t of [.3, .5, .7]) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(len * t, 0); c.lineTo(len * (t + .13), s * len * .17); c.stroke(); } }
  c.restore();
}
/** Copa de hojas iluminada desde arriba a la izquierda. */
export function foliage(c, x, y, r, dark, mid, light, { n = 260, size = 20, squash = .85 } = {}) {
  c.save();
  for (const [color, shift, spread, count] of [[dark, .12, 1, n], [mid, -.03, .88, n], [light, -.22, .62, n * .55]]) for (let i = 0; i < count; i++) {
    const a = rnd(TAU), d = Math.sqrt(rnd()) * r * spread;
    c.globalAlpha = rnd(.65, 1);
    leaf(c, x + Math.cos(a) * d + shift * r * .7, y + Math.sin(a) * d * squash + shift * r, size * rnd(.6, 1.25), rnd(TAU), Array.isArray(color) ? pick(color) : color);
  }
  c.restore();
}
/** Tronco o raíz: cinta de grosor variable con vetas. */
export function limb(c, points, w0, w1, dark, mid, light) {
  const steps = 60, spine = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps * (points.length - 1), k = Math.min(points.length - 2, Math.floor(t)), f = t - k;
    const p = j => points[Math.max(0, Math.min(points.length - 1, j))];
    const cr = a => { const [p0, p1, p2, p3] = [p(k - 1)[a], p(k)[a], p(k + 1)[a], p(k + 2)[a]];
      return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); };
    spine.push([cr(0), cr(1)]);
  }
  const side = (i, o) => { const a = spine[Math.max(0, i - 1)], b = spine[Math.min(steps, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (w0 + (w1 - w0) * i / steps) / 2 * o; return [spine[i][0] - (b[1] - a[1]) / l * w, spine[i][1] + (b[0] - a[0]) / l * w]; };
  c.save(); c.beginPath();
  for (let i = 0; i <= steps; i++) c.lineTo(...side(i, 1));
  for (let i = steps; i >= 0; i--) c.lineTo(...side(i, -1));
  c.closePath(); c.fillStyle = mid; c.fill(); c.clip(); c.lineCap = 'round';
  for (let v = 0; v < Math.max(8, w0 * .6); v++) {
    const o = rnd(-1, 1), from = Math.floor(rnd(steps * .7)), to = Math.min(steps, from + Math.floor(rnd(8, 32)));
    c.strokeStyle = o > .25 ? light : o < -.2 ? dark : pick([dark, mid, light]); c.globalAlpha = rnd(.25, .7); c.lineWidth = rnd(1.5, Math.max(2.5, w0 * .06));
    c.beginPath(); for (let i = from; i <= to; i++) c.lineTo(...side(i, o + Math.sin(i * .5 + v) * .04)); c.stroke();
  }
  c.restore();
}
export function grass(c, x0, x1, y, h, colors, n = 160) {
  c.save(); c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = rnd(x0, x1), t = h * rnd(.5, 1.2), b = rnd(-.4, .4) * t; c.strokeStyle = pick(colors); c.lineWidth = rnd(2, 5); c.globalAlpha = rnd(.7, 1);
    c.beginPath(); c.moveTo(x, y + rnd(0, 14)); c.quadraticCurveTo(x + b * .2, y - t * .6, x + b, y - t); c.stroke(); }
  c.restore();
}
export function fern(c, x, y, len, angle, color, light) {
  c.save(); c.translate(x, y); c.rotate(angle);
  for (let i = 1; i < 18; i++) { const t = i / 18, px = len * t, py = -Math.sin(t * 1.6) * len * .16, s = len * .24 * (1 - t) + 5;
    leaf(c, px, py, s, -1.15 + t * .3, i % 3 ? color : light); leaf(c, px, py, s, 1.15 - t * .3, color); }
  c.restore();
}
export function flower(c, x, y, r, petal, heart, n = 5, shade = null) {
  c.save(); c.translate(x, y); c.rotate(rnd(TAU));
  for (let i = 0; i < n; i++) { c.rotate(TAU / n); c.fillStyle = petal; c.beginPath(); c.ellipse(r * .55, 0, r * .55, r * .4, 0, 0, TAU); c.fill();
    if (shade) { c.fillStyle = shade; c.globalAlpha = .4; c.beginPath(); c.ellipse(r * .32, 0, r * .28, r * .14, 0, 0, TAU); c.fill(); c.globalAlpha = 1; } }
  c.fillStyle = heart; c.beginPath(); c.arc(0, 0, r * .26, 0, TAU); c.fill(); c.restore();
}
export function mushroom(c, x, y, s, cap, spot, lit = null) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const g = c.createLinearGradient(-8, 0, 10, 0); g.addColorStop(0, '#f8ead0'); g.addColorStop(1, '#cfae85'); c.fillStyle = g;
  c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(-4, -20, -6, -36); c.lineTo(6, -36); c.quadraticCurveTo(4, -20, 9, 0); c.closePath(); c.fill();
  const k = c.createLinearGradient(-20, -60, 20, -28); k.addColorStop(0, spot); k.addColorStop(.3, cap); k.addColorStop(1, '#5b3420');
  c.fillStyle = lit || k; c.beginPath(); c.moveTo(-27, -32); c.bezierCurveTo(-26, -68, 26, -68, 27, -32); c.quadraticCurveTo(0, -24, -27, -32); c.fill();
  c.fillStyle = spot; for (const [a, b, r] of [[-12, -46, 4], [4, -52, 5], [15, -41, 3]]) { c.beginPath(); c.ellipse(a, b, r, r * .75, 0, 0, TAU); c.fill(); }
  c.restore(); if (lit) glow(c, x, y - 45 * s, 110 * s, lit, .55);
}
/** Farol de bellota, como los de la referencia. */
export function lantern(c, x, y, s, rope = 90) {
  glow(c, x, y + 30 * s, 210 * s, '#ffb347', .75);
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = '#4b2f1c'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -rope); c.lineTo(0, -8); c.stroke();
  const g = c.createRadialGradient(0, 30, 4, 0, 28, 38); g.addColorStop(0, '#fff6cf'); g.addColorStop(.45, '#ffcf6b'); g.addColorStop(1, '#d97e2a');
  c.fillStyle = g; c.beginPath(); c.moveTo(-28, 8); c.bezierCurveTo(-36, 40, -18, 62, 0, 68); c.bezierCurveTo(18, 62, 36, 40, 28, 8); c.fill();
  c.strokeStyle = '#6b4123'; c.lineWidth = 3; for (const k of [-14, 0, 14]) { c.beginPath(); c.moveTo(k * 1.3, 8); c.quadraticCurveTo(k * 1.8, 40, k * .3, 66); c.stroke(); }
  c.fillStyle = '#5a361f'; c.beginPath(); c.moveTo(-38, 12); c.bezierCurveTo(-34, -20, 34, -20, 38, 12); c.quadraticCurveTo(0, 22, -38, 12); c.fill();
  c.fillStyle = '#8a5a33'; c.beginPath(); c.ellipse(-10, -4, 16, 6, -.3, 0, TAU); c.fill(); c.restore();
}
/** Casita con ventana redonda encendida: el motivo que une todos los hogares. */
export function home(c, x, y, s, { wall = '#8a5b35', wallDark = '#5a3820', roof = '#6d7d38', roofLight = '#a5b155', roofDark = '#3f4d22', kind = 'leaf' } = {}) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const g = c.createLinearGradient(-90, 0, 90, 0); g.addColorStop(0, wall); g.addColorStop(1, wallDark); c.fillStyle = g;
  c.beginPath(); c.moveTo(-84, 0); c.bezierCurveTo(-104, -70, -84, -120, -60, -140); c.lineTo(60, -140); c.bezierCurveTo(84, -120, 104, -70, 84, 0); c.quadraticCurveTo(0, 14, -84, 0); c.fill();
  c.save(); c.clip(); for (let i = 0; i < 70; i++) { c.globalAlpha = rnd(.12, .35); c.strokeStyle = pick([wallDark, '#d9a566', wall]); c.lineWidth = rnd(1.5, 4); const px = rnd(-95, 95); c.beginPath(); c.moveTo(px, -140); c.quadraticCurveTo(px + rnd(-8, 8) + px * .14, -70, px, 6); c.stroke(); } c.restore();
  // Puerta y ventana
  c.fillStyle = '#3c2413'; c.beginPath(); c.moveTo(-58, 4); c.lineTo(-58, -50); c.bezierCurveTo(-58, -86, -10, -86, -10, -50); c.lineTo(-10, 6); c.fill();
  c.fillStyle = '#a9693a'; c.beginPath(); c.moveTo(-53, 4); c.lineTo(-53, -50); c.bezierCurveTo(-53, -79, -15, -79, -15, -50); c.lineTo(-15, 6); c.fill();
  c.strokeStyle = '#7d4926'; c.lineWidth = 2.5; for (const k of [-43, -34, -25]) { c.beginPath(); c.moveTo(k, 4); c.lineTo(k, -68); c.stroke(); }
  c.fillStyle = '#f3c969'; c.beginPath(); c.arc(-22, -30, 3.5, 0, TAU); c.fill();
  const l = c.createRadialGradient(38, -62, 3, 38, -62, 30); l.addColorStop(0, '#fff8d8'); l.addColorStop(.6, '#ffd27a'); l.addColorStop(1, '#ee9c43');
  c.fillStyle = '#4a2d18'; c.beginPath(); c.arc(38, -62, 33, 0, TAU); c.fill(); c.fillStyle = l; c.beginPath(); c.arc(38, -62, 26, 0, TAU); c.fill();
  c.strokeStyle = '#5b3a20'; c.lineWidth = 5; c.beginPath(); c.moveTo(38, -88); c.lineTo(38, -36); c.moveTo(12, -62); c.lineTo(64, -62); c.stroke();
  c.restore();
  // Tejado
  if (kind === 'leaf') foliage(c, x, y - 165 * s, 125 * s, roofDark, roof, roofLight, { n: 230, size: 30 * s, squash: .5 });
  else {
    c.save(); c.translate(x, y); c.scale(s, s); const r = c.createLinearGradient(-90, -230, 90, -110); r.addColorStop(0, roofLight); r.addColorStop(.45, roof); r.addColorStop(1, roofDark); c.fillStyle = r;
    c.beginPath(); if (kind === 'shell') { c.moveTo(-108, -120); c.bezierCurveTo(-120, -250, 120, -250, 108, -120); c.quadraticCurveTo(0, -90, -108, -120); }
    else if (kind === 'dome') { c.moveTo(-100, -124); c.bezierCurveTo(-90, -260, 90, -260, 100, -124); c.quadraticCurveTo(0, -100, -100, -124); }
    else { c.moveTo(-122, -112); c.quadraticCurveTo(-40, -190, 4, -268); c.quadraticCurveTo(50, -186, 122, -112); c.quadraticCurveTo(0, -90, -122, -112); }
    c.fill(); c.clip(); c.lineWidth = 4;
    if (kind === 'shell') for (let i = -5; i <= 5; i++) { c.strokeStyle = i % 2 ? roofLight : roofDark; c.globalAlpha = .55; c.beginPath(); c.moveTo(0, -238); c.quadraticCurveTo(i * 17, -180, i * 23, -100); c.stroke(); }
    else for (let j = 0; j < 9; j++) for (let i = -8; i < 9; i++) { c.globalAlpha = rnd(.25, .6); c.strokeStyle = pick([roofLight, roofDark]); c.beginPath(); c.arc(i * 18 + (j % 2) * 9, -262 + j * 19, 10, .1, Math.PI - .1); c.stroke(); }
    c.restore();
  }
  glow(c, x + 38 * s, y - 62 * s, 150 * s, '#ffc062', .8);
}
export function conifer(c, x, y, h, dark, mid, light, snow = null) {
  limb(c, [[x, y], [x, y - h * .3]], h * .08, h * .05, '#3d2817', '#5d3d24', '#8a5f3a');
  c.save(); for (let layer = 0; layer < 7; layer++) { const t = layer / 7, w = h * .3 * (1 - t * .85), ly = y - h * .13 - t * h * .8;
    for (let i = 0; i < 46; i++) { const k = rnd(-1, 1); c.strokeStyle = rnd() < .5 ? dark : k < -.1 && rnd() < .6 ? light : mid; c.globalAlpha = rnd(.7, 1); c.lineWidth = rnd(3, h * .02 + 2); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + k * w * .25, ly - h * .13); c.quadraticCurveTo(x + k * w * .7, ly - h * .05, x + k * w, ly + rnd(-6, 8)); c.stroke(); }
    if (snow) { c.globalAlpha = .95; c.fillStyle = snow; for (let i = 0; i < 9; i++) { const k = rnd(-.85, .75); c.beginPath(); c.ellipse(x + k * w * .85, ly - (1 - Math.abs(k)) * h * .09 - 3, w * .17, h * .013 + 2, k * .7, 0, TAU); c.fill(); } } }
  c.restore();
}
export function water(c, x, y, rx, ry, colors, shine = '#ffffff') {
  c.save(); const g = c.createLinearGradient(0, y - ry, 0, y + ry); colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k)); c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); c.clip();
  for (let i = 0; i < 90; i++) { c.globalAlpha = rnd(.1, .5); c.strokeStyle = rnd() < .5 ? shine : pick(colors); c.lineWidth = rnd(1.5, 4); const px = x + rnd(-rx, rx), py = y + rnd(-ry, ry), l = rnd(14, 90) * (py - y + ry) / ry * .6 + 8; c.beginPath(); c.moveTo(px - l, py); c.quadraticCurveTo(px, py + rnd(-4, 4), px + l, py); c.stroke(); }
  c.restore();
}
export function cloud(c, x, y, s, top, low) {
  c.save(); for (const [dy, color, k] of [[16, low, 1], [0, top, .92]]) { c.fillStyle = color; c.beginPath();
    for (const [a, b, r] of [[-95, 14, 40], [-52, -14, 54], [4, -34, 66], [62, -8, 52], [104, 18, 36], [0, 20, 60], [50, 24, 48], [-48, 26, 46]]) { c.moveTo(x + (a + r) * s, y + (b + dy) * s); c.arc(x + a * s, y + (b + dy) * s, r * s * k, 0, TAU); } c.fill(); }
  c.restore();
}
export function crystal(c, x, y, h, a, light, mid, dark) {
  c.save(); c.translate(x, y); c.rotate(a); const w = h * .2;
  for (const [pts, k] of [[[[-w, 0], [-w * .9, -h * .72], [0, -h], [-w * .15, 0]], light], [[[-w * .15, 0], [0, -h], [w * .5, -h * .7], [w * .5, 0]], mid], [[[w * .5, 0], [w * .5, -h * .7], [0, -h], [w, -h * .66], [w, 0]], dark]]) { c.fillStyle = k; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); }
  c.restore(); glow(c, x, y - h * .5, h * .8, mid, .35);
}
export function rock(c, x, y, w, h, light, mid, dark) {
  c.save(); c.translate(x, y); const g = c.createLinearGradient(-w * .4, -h, w * .5, 0); g.addColorStop(0, light); g.addColorStop(.5, mid); g.addColorStop(1, dark); c.fillStyle = g;
  c.beginPath(); c.moveTo(-w / 2, 0); c.bezierCurveTo(-w * .6, -h * .7, -w * .2, -h * 1.1, w * .1, -h); c.bezierCurveTo(w * .45, -h * .9, w * .62, -h * .3, w / 2, 0); c.quadraticCurveTo(0, h * .12, -w / 2, 0); c.fill(); c.restore();
}
/** Marco de hojas en primer plano y viñeta cálida, como en la referencia. */
export function frame(c, leaves, { blossoms = null, corners = [[-10, -10], [W + 10, -10], [-10, H + 10], [W + 10, H + 10]], n = 26, size = 100, shade = '#2c1a0d' } = {}) {
  c.save(); c.filter = 'blur(2.500px)';
  for (const [x, y] of corners) { const toward = Math.atan2(H / 2 - y, W / 2 - x);
    for (let i = 0; i < n; i++) { const a = toward + rnd(-1.1, 1.1), d = rnd(0, 175); leaf(c, x + Math.cos(a) * d, y + Math.sin(a) * d, size * rnd(.6, 1.25), a + rnd(-.8, .8), pick(leaves), 'rgba(255,240,190,.28)'); }
    if (blossoms) for (let i = 0; i < 5; i++) { const a = toward + rnd(-.8, .8), d = rnd(110, 250); flower(c, x + Math.cos(a) * d, y + Math.sin(a) * d, rnd(20, 34), blossoms[0], blossoms[1], 5, blossoms[2]); } }
  c.restore();
  c.save(); const g = c.createRadialGradient(W / 2, H * .48, H * .34, W / 2, H / 2, H * .8); g.addColorStop(0, shade + '00'); g.addColorStop(1, shade + 'aa'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
}
export function rays(c, x, y, color, alpha = .2, n = 9) {
  c.save(); c.globalCompositeOperation = 'screen'; c.filter = 'blur(14px)'; 
  for (let i = 0; i < n; i++) { const a = .55 + i * .11 + rnd(-.03, .03), w = rnd(.015, .05); const g = c.createRadialGradient(x, y, 0, x, y, 1100); g.addColorStop(0, color); g.addColorStop(1, color + '00'); c.fillStyle = g; c.globalAlpha = alpha * rnd(.5, 1);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - w) * 1300, y + Math.sin(a - w) * 1300); c.lineTo(x + Math.cos(a + w) * 1300, y + Math.sin(a + w) * 1300); c.fill(); }
  c.restore();
}
export function motes(c, n, color, y0 = 0, y1 = H, r = 5) { for (let i = 0; i < n; i++) { const x = rnd(W), y = rnd(y0, y1), s = rnd(.5, 1.2) * r; glow(c, x, y, s * 6, color, .7); c.save(); c.fillStyle = '#fffbe4'; c.beginPath(); c.arc(x, y, s * .6, 0, TAU); c.fill(); c.restore(); } }
/** Grano de papel: quita el aspecto digital. */
export function paper(c) {
  const img = c.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const g = (rnd() + rnd() - 1) * 13; d[i] += g; d[i + 1] += g; d[i + 2] += g * .8; }
  c.putImageData(img, 0, 0);
}
