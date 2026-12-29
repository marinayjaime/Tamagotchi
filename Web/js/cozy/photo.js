// Las fotos de Momentos: un trozo de la lámina de verdad con la ilustración de verdad puesta en su sitio, a su tamaño y con su sombra. El motor dice cuál, dónde y a qué hora.
import { h } from '../ui.js';

const WIDE = 4.7, ASPECT = 4 / 3, SIZE = 1.1;
const LIGHT = { dawn: 'rgb(255 236 214)', day: null, dusk: 'rgb(255 214 180)', night: 'rgb(178 176 222)' };
let poses = null; const spec = () => poses ??= fetch('../Art/paper/poses.json').then(r => r.json()).catch(error => { poses = null; throw error; });
const load = src => new Promise((ok, no) => { const image = new Image(); image.decoding = 'async'; image.onload = () => ok(image); image.onerror = () => no(new Error('no llega ' + src)); image.src = src; });
const phase = at => { const hour = new Date(at).getHours(); return hour < 6 || hour >= 21 ? 'night' : hour < 9 ? 'dawn' : hour < 18 ? 'day' : 'dusk'; };

async function paint(canvas, { who, at, photo: { plate, unit, x, y, pose } }) {
  const one = (await spec())[who]?.[pose]; if (!one) return; const [back, person] = await Promise.all([load(`../Art/paper/${plate}.webp`), load(`../Art/paper/pose_${who}_${pose}.webp`)]);
  const w = canvas.width = 720, tall = canvas.height = Math.round(w / ASPECT), wide = Math.min(WIDE * unit, back.naturalWidth), high = wide / ASPECT, k = w / wide, g = canvas.getContext('2d');
  const left = Math.max(0, Math.min(back.naturalWidth - wide, x - wide / 2)), top = Math.max(0, Math.min(back.naturalHeight - high, y - high * .84)); g.imageSmoothingQuality = 'high'; g.drawImage(back, left, top, wide, high, 0, 0, w, tall);
  const px = (x - left) * k, py = (y - top) * k, m = unit * SIZE * k, height = one.tall * m, width = height * one.size[0] / one.size[1];
  // La sombra cae bajo cada punto en el que se apoya, como en la escena.
  for (const [sx, , rx, rz] of one.soles) { const cx = px + sx * m; for (const [grow, dark] of [[1.45, .16], [1.05, .26]]) { g.fillStyle = `rgb(58 38 40 / ${dark})`; g.beginPath(); g.ellipse(cx, py + rz * m * .2, rx * m * grow, Math.max(rz, rx * .3) * m * grow * .8, 0, 0, 7); g.fill(); } }
  g.drawImage(person, px - one.mid * width, py - one.foot * height, width, height);
  const light = LIGHT[phase(at)]; if (light) { g.globalCompositeOperation = 'multiply'; g.fillStyle = light; g.fillRect(0, 0, w, tall); g.globalCompositeOperation = 'source-over'; }
  canvas.classList.add('ready');
}
/** Se pinta cuando va a verse, y de una en una: son láminas grandes. */
let queue = Promise.resolve(); const watch = 'IntersectionObserver' in window ? new IntersectionObserver(list => { for (const { target, isIntersecting } of list) if (isIntersecting) { watch.unobserve(target); start(target); } }, { rootMargin: '240px' }) : null;
const start = canvas => { queue = queue.then(() => canvas.isConnected ? paint(canvas, canvas.moment) : null).catch(error => console.warn(error.message)); };
export function photo(moment, label) { const canvas = h('canvas', { class: 'photo', role: 'img', 'aria-label': label }); canvas.moment = moment; watch ? watch.observe(canvas) : setTimeout(() => start(canvas)); return canvas; }
