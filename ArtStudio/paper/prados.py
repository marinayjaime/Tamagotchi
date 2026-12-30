"""Viste el prado de cada hogar: sus árboles, piedras, setas, faroles y un rincón propio, siempre fuera de donde se pisa.
Las formas son las del taller (`garden.py`, `estilo.py`); las pinta `escenas.paint`, igual que el bosque de las salidas.
Uso: python prados.py [bioma…] [--hojas] [--solo-lamina]   Parte del campo de `laminas.py` y deja Art/paper/prado_<bioma>.webp. `--hojas`: repinta también cada pieza; `--solo-lamina`: solo la lámina, con las piezas ya pintadas."""
import escenas, laminas
from escenas import *
from laminas import field, save
from jardines import FU, FV, TOP, FIELD, POND
from world import World, Parts
BOXES = os.path.dirname(HERE) + '/build/papel/prado/'; PITCH = .60
# Verdes del taller llevados a los de las láminas de Codex: [hojas], mata.
GREENS = {'mistwood': (['#85a03a', '#a0b446', '#688630'], '#8da43c'), 'dewmeadow': (['#94ba4c', '#aeca5c', '#7aa240'], '#98bc50'), 'pearlcove': (['#6fae74', '#93c07c', '#5a9a68'], '#86b878'),
    'starlitgrove': (['#5f9a6c', '#7bb07a', '#4a8262'], '#6ba270'), 'cloudisles': (['#9ccf98', '#b6deaa', '#84bc8a'], '#a4d49c'),
    'snowlantern': (['#5c8a6c', '#76a07c', '#4a765c'], '#7ba080'), 'amberwood': (['#d08038', '#e0a044', '#b85c34'], '#cc9040'), 'crystaloasis': (['#72ac72', '#92bf80', '#5c9864'], '#8cb878')}

def yard(name):
    w = World.__new__(World); w.name, w.t = name, dict(__import__('themes').T[name]); w.t.update(zip(('leaf', 'bush'), GREENS.get(name, (w.t['leaf'], w.t['bush'])))); w.parts, w.water, w.anchors, w.lamps, w.scatter, w.movers, w.ghosts, w.fills, w.taken = Parts(), [], {}, [], {}, [], [], [], []; return w
def solid(p, fir=False):
    """Una pieza del taller como la entiende el pintor. `fir`: lo verde se pinta rama a rama."""
    lay = np.round(p.d[:, 0] * 8); sway = np.where(p.c[:, 1] > np.maximum(p.c[:, 0], p.c[:, 2]) + .035, .25, p.d[:, 1]) if fir else p.d[:, 1]; d = np.column_stack([np.where(lay == 0, .03, lay * 3 / 32 + .03), sway]); return dict(v=p.v, n=p.n, f=p.f, c=p.c, glow=p.d[:, 2], d=d)
def put(w, make): n = len(w.parts); make(); from_ = w.parts[n:]; del w.parts[n:]; return __import__('kit').join(from_)

def plan(name):
    """[(pieza, x, z)] en metros desde la entrada del prado: detrás lo alto, a los lados el rincón propio y delante solo lo bajo."""
    w = yard(name); t = w.t; tree = lambda k, seed, small=False: put(w, lambda: w.tree(0, 0, k, seed, small)); post = lambda: put(w, lambda: w.post(0, 0)); g = np.random.default_rng(5); out = []; add = lambda p, x, z: out.append((p, x, z))
    for x, z, k, seed in ((-4.9, -.9, 1.25, 1), (-3.1, -1.5, 1.05, 2), (3.0, -1.45, 1.1, 3), (4.8, -.7, 1.3, 4), (-1.55, -2.0, .95, 5), (1.5, -2.05, .9, 6)): add(tree(k, seed, name == 'snowlantern' and seed not in (1, 4)), x, z)
    add(post(), -1.0, -.75); add(post(), 1.05, -.72)
    for i, (x, z, r) in enumerate(((-2.2, -.75, .42), (2.15, -.7, .46), (-4.0, .35, .5), (4.05, .5, .46), (-4.75, 6.2, .42), (4.5, 6.6, .4), (-2.7, 8.6, .36), (2.9, 8.7, .38))): add(w.bush(r, i), x, z)
    for i, (x, z, r) in enumerate(((-1.6, -.35, .17), (3.35, -.05, .22), (-5.1, 4.6, .34), (4.95, 4.2, .3), (-.7, 8.25, .17), (1.2, 8.5, .22), (.85, 8.75, .13), (-4.35, 5.7, .18))): add(w.rock(r, i + 2), x, z)
    for i, (x, z) in enumerate(((-3.55, .05), (-3.75, .25), (2.75, -.35), (4.45, 1.2), (-4.75, 1.4), (-1.9, 8.0), (2.1, 8.1), (-3.6, 7.6), (3.75, 7.5))): add(w.tall(i, .42 + .08 * (i % 3)), x, z)
    near = w.corners(); near = near[:2] + [q for i, q in enumerate(near[2:]) if name != 'mistwood' or i]; big = near[:2]; add(big[0][0].copy().size(.92), -5.15, 3.0); add(big[1][0].copy().size(.92), 5.05, 2.6)
    for (p, *_), (x, z) in zip(near[2:], ((-1.3, 9.3), (-5.3, 7.9), {'pearlcove': (.86, 9.0), 'crystaloasis': (.75, 9.95)}.get(name, (.25, 9.0)), (4.9, 8.4), (3.8, 9.3))): add(p.copy(), x, z)
    w.clear = lambda x, z, r: True; w.taken = []
    n = len(w.parts); w.special(); small = w.parts[n:]
    for p, (x, z) in zip(small, ((-2.65, -.2), (1.7, -.15), (-4.5, .95), (4.5, 1.75), (-4.7, 5.2), (4.3, 5.5), (-2.2, 9.1), (1.9, 9.2), (-.1, -1.5), (-3.9, 8.3), (3.3, 8.2))):
        p.v[:, [0, 2]] -= (p.v[:, [0, 2]].min(0) + p.v[:, [0, 2]].max(0)) / 2; add(p, x, z)
    (cx, cy), (rx, ry) = POND['at'], POND['r']; cx, cz = (cx - TOP[0]) / FU, (cy - TOP[1]) / FV
    for i, a in enumerate((-2.75, -2.2, -1.75, -.95, -.45, .1, .75, 1.2)): add(w.rock((.13, .10, .16, .12, .17, .11, .15, .10)[i], i + 20), cx + np.cos(a) * (rx + .10), cz + np.sin(a) * (ry + .10))
    for i, a in enumerate((-2.45, -1.35, -.7)): add(w.tuft(.34 - .04 * i, t['leaf'][i % 3]), cx + np.cos(a) * (rx + .12), cz + np.sin(a) * (ry + .12))
    return out
def one(job):
    """Pinta una pieza y dice dónde cae: imagen con transparencia y sombra que echa en el suelo."""
    name, i = job; path = f'{BOXES}{name}_{i}.npz'
    if os.path.exists(path) and '--hojas' not in sys.argv: return path
    p = solid(plan(name)[i][0], name == 'snowlantern' and i < 6); c, s = np.cos(PITCH), np.sin(PITCH); sx, sy = p['v'][:, 0], p['v'][:, 1] * c - p['v'][:, 2] * s; pad = max(.45, .3 * np.ptp(sx)); box = (sx.min() - pad, sx.max() + pad * 1.6, sy.min() - pad, sy.max() + pad * .5)
    A = 60; land = dict(v=np.array([[-A, 0, -A], [A, 0, -A], [A, 0, A], [-A, 0, A]], float), n=np.tile([0., 1, 0], (4, 1)), f=np.array([[0, 2, 1], [0, 3, 2]]), c=np.tile([.55, .66, .30], (4, 1)), glow=np.zeros(4), d=np.zeros((4, 2)))
    im, _, _ = paint(escenas.join(land, p), [], unit=FU, pitch=PITCH, box=box, over=2, seed=i * 7 + 3, thing=240, leafy='hoja', small=.4 if name == 'snowlantern' and i < 6 else .62, autumn=name == 'amberwood')
    L = layers(p, FU, PITCH, box, 2); G = layers(escenas.join(land, p), FU, PITCH, box, 1); h, w = min(im.shape[0], G['key'].shape[0], L['key'].shape[0] // 2), min(im.shape[1], G['key'].shape[1], L['key'].shape[1] // 2); im = im[:h, :w]; low = lambda a: a[:h * 2, :w * 2].reshape(h, 2, w, 2).mean((1, 3)); a = low((L['ident'] >= 0).astype(F)); a = np.clip(nd.gaussian_filter(nd.maximum_filter(a, 3), .5), 0, 1)
    k = G['key'][:h, :w] / G['key'].max(); dark = nd.gaussian_filter(np.where(a > .5, 1, 1 - k), 2.2) * .75 + nd.gaussian_filter(1 - G['ao'][:h, :w], 3) * .5
    os.makedirs(BOXES, exist_ok=True); np.savez_compressed(path, im=(im * 255).astype(np.uint8), a=(a * 255).astype(np.uint8), dark=np.clip(dark * 255, 0, 255).astype(np.uint8), at=np.array([box[0], box[3]])); return path

WATER = {'snowlantern': (.70, .84, .90), 'starlitgrove': (.36, .50, .66), 'cloudisles': (.62, .82, .92), 'amberwood': (.45, .62, .58)}
def pond(im, name):
    """El estanque: orilla de tierra, raya de tinta y agua con la pincelada del mar de Codex."""
    H, W = im.shape[:2]; (cx, cy), (rx, ry) = POND['at'], POND['r']; pad = 90; x0, x1, y0, y1 = int(cx - rx * FU) - pad, int(cx + rx * FU) + pad, int(cy - ry * FV) - pad, int(cy + ry * FV) + pad; h, w = y1 - y0, x1 - x0; yy, xx = np.mgrid[0:h, 0:w].astype(F)
    a = np.arctan2((yy + y0 - cy) / (ry * FV), (xx + x0 - cx) / (rx * FU)); q = np.hypot((xx + x0 - cx) / (rx * FU), (yy + y0 - cy) / (ry * FV)); d = (1 + .035 * np.sin(a * 3 + 1) + .03 * np.sin(a * 5 + 2) + .015 * np.sin(a * 11) - q) * ry * FV * 1.25   # píxeles hacia dentro
    step = lambda e0, e1, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - e0) / (e1 - e0), 0, 1)); part = im[y0:y1, x0:x1]
    col = np.array(WATER.get(name, (.40, .66, .62)), F); sea = cloth('mar', h, w, 11); sea = sea / sea.mean((0, 1)) * col; sea = sea * (1 - .22 * step(46, 0, d))[..., None] * (1 + .10 * step(20, 90, d))[..., None]
    bank = part.mean((0, 1)) * np.array([.62, .50, .42], F); part += (part * .5 + bank * .5 - part) * (step(-24, -4, d) * .75)[..., None]
    sea += (np.array([.97, .96, .91], F) - sea) * (np.exp(-((d - 9 - 3 * np.sin(a * 9)) / 2.2) ** 2) * .7 + np.exp(-((d - 24 - 5 * np.sin(a * 7 + 1)) / 1.6) ** 2) * .35)[..., None]
    part += (sea - part) * step(-1.2, 1.2, d)[..., None]; part += (np.array([.24, .17, .12], F) - part) * (np.exp(-(d / 1.9) ** 2) * .8)[..., None]
SKIES = ('dewmeadow', 'starlitgrove', 'snowlantern')
def pieces(name):
    """Cada pieza en su sitio de la lámina, de atrás adelante: (npz, trozo de lámina, trozo de pieza, fila del pie, columna del centro)."""
    W, H = FIELD; todo = plan(name)
    for i in sorted(range(len(todo)), key=lambda i: todo[i][2]):
        q = np.load(f'{BOXES}{name}_{i}.npz'); _, x, z = todo[i]; h, w = q['a'].shape; x0 = round(TOP[0] + (x + q['at'][0]) * FU); y0 = round(TOP[1] + z * FV - q['at'][1] * FU); ax, ay, bx, by = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
        if bx > ax and by > ay: yield q, (slice(ay, by), slice(ax, bx)), (slice(ay - y0, by - y0), slice(ax - x0, bx - x0)), TOP[1] + z * FV, TOP[0] + x * FU
def dress(name):
    """La sombra que echan las piezas ya no va pintada: la pone la escena con la luz de cada hora. Aquí solo queda el roce al pie, que no depende de ella."""
    from apoyos import feet
    im = np.asarray(Image.fromarray((field(name, True) * 255).astype(np.uint8)).resize(FIELD, Image.LANCZOS), F) / 255; pond(im, name); todo = list(pieces(name)); yy, xx = np.mgrid[0:FIELD[1], 0:FIELD[0]].astype(F)
    for q, at, cut, foot, mid in todo:
        for x, z, rx, rz in feet(q['a'][cut], mid - at[1].start, foot - at[0].start, FU):
            cx, cy, a, b = mid + x * FU, foot + z * FV, rx * FU * 1.12 + 5, rz * FV * 1.2 + 4; box = (slice(max(0, int(cy - b)), int(cy + b) + 1), slice(max(0, int(cx - a)), int(cx + a) + 1)); d = np.hypot((xx[box] - cx) / a, (yy[box] - cy) / b); im[box] *= 1 - np.clip((1 - d) / .5, 0, 1)[..., None] * np.array([.30, .29, .25], F)
    for q, at, cut, *_ in todo: a = q['a'][cut][..., None] / 255.; dst = im[at]; dst += (q['im'][cut] / 255. - dst) * a
    return np.clip(im, 0, 1)
if __name__ == '__main__':
    from multiprocessing import Pool
    from themes import T
    names = [a for a in sys.argv[1:] if a[0] != '-'] or [b for b in T if b != 'dewmeadow']      # ese prado es de `rocio_prado.py`
    if '--solo-lamina' not in sys.argv:
        with Pool(int(os.environ.get('MANOS', 3))) as pool: [None for _ in pool.imap_unordered(one, [(n, i) for n in names for i in range(len(plan(n)))])]
    for n in names: save(dress(n), f'{ART}paper/prado_{n}.webp', (2048, 2560), 80); print(n, os.path.getsize(f'{ART}paper/prado_{n}.webp') // 1024, 'KB', flush=True)
