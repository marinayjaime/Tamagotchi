"""Las capas vivas de Dewmeadow: saca de las láminas de NIDOV6 todo lo que se mueve por su cuenta, repone el fondo que había detrás y lo junta en un atlas.

    python vivo.py   → Art/paper/home_, prado_, vivo_, vida_ y capa_prado_dewmeadow.webp, scene_dewmeadow_plaza.webp y vivo.json (con SALIDA=carpeta, allí)

Lo que la hoja de la casa cortaba por el canto (el roble, el olmo, los setos) se termina aquí con sus mismos racimos. Ninguna ilustración se deforma: cada racimo, flor o junco es una pieza rígida o clavada por la raíz."""
import hashlib, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from paisaje import GREY, poly, blur, smooth
from recortes import HOJAS, TALLOS, FLORES, NENUFARES, PIEDRAS, RAMOS, OLMO, NUBES, trim, blades, disc
import rocio_terreno as land

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); ART = os.environ.get('SALIDA', ROOT + '/Art/paper') + '/'; load = lambda n: np.asarray(Image.open(f'{ROOT}/NIDOV6/assets/world/{n}.webp').convert('RGB'), np.float32) / 255
HINGE, BEND, FLOAT, DRIFT = 0, 1, 2, 3      # gira de su rama · se inclina desde la raíz · flota · va con el cielo
NAMES = {'home': 'home', 'town': 'plaza'}

class Shop:
    """Los recortes de las dos láminas. `art[nombre]`: imagen con su silueta, dónde estaba, de dónde cuelga y cómo se mueve."""
    def __init__(self):
        self.src = {'home': load('dew-home'), 'town': load('dew-village')}; self.art = {}; self.own = {'home': [], 'town': []}
        for which, im in self.src.items():
            shape = im.shape[:2]; soft = nd.median_filter(im[::4, ::4], (13, 13, 1)); soft = np.dstack([nd.zoom(soft[..., i], 4, order=1) for i in range(3)])
            for name, points in TALLOS[which].items(): m = poly(points, shape); xs, ys = zip(*points); self.add(which, name, blades(im, m, np.broadcast_to(np.median(im[nd.binary_dilation(m, iterations=9) & ~m], 0), im.shape)), (np.mean([min(xs), max(xs)]), max(ys)), BEND, name)
            for name, points in NUBES[which].items(): m = trim(im, poly(points, shape), 5); xs, ys = zip(*points); self.add(which, name, np.clip(nd.gaussian_filter((nd.binary_opening(m & (blur(im, 1.) @ GREY > .70) & (im[..., 0] > im[..., 1] - .05), iterations=2)).astype(np.float32), 1.5) * 1.1, 0, 1), (np.mean(xs), max(ys)), DRIFT, name)
            for name, points in NENUFARES.get(which, {}).items(): m = trim(im, poly(points, shape), 4); xs, ys = zip(*points); self.add(which, name, self.edge(m), (np.mean(xs), np.mean(ys)), FLOAT, name)
            for name, (points, pivot, group) in HOJAS[which].items(): self.add(which, name, self.edge(trim(im, poly(points, shape))), pivot, HINGE, group)
            for i, (cx, cy, rx, ry) in enumerate(FLORES[which]): self.add(which, f'flor_{which}_{i}', self.edge(trim(im, disc(cx, cy, rx, ry, shape), 3)), (cx, cy + ry * 1.2 + 16), HINGE, 'flor')
        # Racimos sin cachitos de cielo entre las hojas.
        for one in self.art.values():
            if one['kind'] == HINGE and one['group'] != 'flor': p = blur(one['im'], .8); sky = nd.binary_dilation((p[..., 2] > p[..., 1] - .10) & (p @ GREY > .5), iterations=1); one['a'] *= 1 - nd.gaussian_filter(sky.astype(np.float32), .6)
        for one in self.art.values(): one['im'] = self.clean(one['im'], one['a'])
        self.plain = {which: self.bare(which) for which in self.src}; self.fixed = {}
        for which in self.src:
            for name, points in {**PIEDRAS[which], **RAMOS[which]}.items():
                a = self.edge(trim(self.src[which], poly(points, self.src[which].shape[:2]), 5)); ys, xs = np.nonzero(a > .02); box = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; art, a = self.plain[which][box], a[box]
                if not name.startswith('roca'):     # fuera el césped que asoma por el borde
                    p = blur(art, 1.); lawn = np.median(self.plain[which][nd.binary_dilation(poly(points, self.src[which].shape[:2]), iterations=9) & ~poly(points, self.src[which].shape[:2])], 0); like = np.pad((np.abs(p - lawn).max(2) < .1) | (a < .1), 1, constant_values=True); lab, _ = nd.label(like); a = a * (1 - nd.gaussian_filter(nd.binary_dilation(lab == lab[0, 0])[1:-1, 1:-1].astype(np.float32), .6))
                self.fixed[name] = dict(im=self.clean(art, a), a=a, at=(xs.min(), ys.min()), which=which)
        for name in [n for n in self.fixed if n.startswith('roca')]: one = self.fixed[name]; h, w = one['a'].shape; self.art[name] = dict(one, pivot=(one['at'][0] + w / 2, one['at'][1] + h), kind=HINGE, group='piedra')
    @staticmethod
    def clean(im, a):
        """El canto coge el color de dentro: no arrastra el cielo ni la hierba que tenía detrás."""
        solid = a > .93
        if not solid.any(): return im
        near = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); return np.where(solid[..., None], im, im[tuple(near)])
    @staticmethod
    def edge(m): return np.clip(nd.gaussian_filter(m.astype(np.float32), .7) * 1.15, 0, 1)
    def add(self, which, name, a, pivot, kind, group):
        ys, xs = np.nonzero(a > .02); y0, y1, x0, x1 = max(0, ys.min() - 2), ys.max() + 3, max(0, xs.min() - 2), xs.max() + 3; self.art[name] = dict(im=self.src[which][y0:y1, x0:x1], a=a[y0:y1, x0:x1], at=(x0, y0), pivot=pivot, kind=kind, group=group, which=which); self.own[which].append((name, a))
    def bare(self, which):
        """La lámina sin lo que se mueve: detrás de cada pieza sigue el dibujo de al lado."""
        import cv2
        im = self.src[which].copy(); clouds = [a for name, a in self.own[which] if name.startswith('nube')]
        if clouds:      # detrás de las nubes, el azul de su misma altura
            hole = nd.binary_dilation(np.max(clouds, 0) > .02, iterations=6); hole &= (im @ GREY > .66) & (im[..., 1] < im[..., 2] + .09) | nd.binary_erosion(hole, iterations=6); open_ = sky_of(im, 90) & ~nd.binary_dilation(hole, iterations=4) & (im[..., 2] > im[..., 0] + .06); rows = np.array([np.median(im[y][open_[y]], 0) if open_[y].sum() > 20 else [np.nan] * 3 for y in range(90)]); ok = ~np.isnan(rows[:, 0]); rows = np.dstack([nd.gaussian_filter1d(np.interp(np.arange(90), np.nonzero(ok)[0], rows[ok, i]), 3) for i in range(3)])[0]; ys, xs = np.nonzero(hole[:90]); soft = nd.gaussian_filter(hole.astype(np.float32), 1.5)[ys, xs, None]; im[ys, xs] = im[ys, xs] * (1 - soft.clip(0, 1) ** .3) + rows[ys] * soft.clip(0, 1) ** .3
        m = np.max([a for name, a in self.own[which] if not name.startswith('nube')], 0) > .04; m = nd.binary_dilation(m, iterations=1); out = cv2.inpaint((im * 255).astype(np.uint8), m.astype(np.uint8), 4, cv2.INPAINT_TELEA).astype(np.float32) / 255; grain = np.random.default_rng(1).normal(0, .018, im.shape[:2]); k = m[..., None]; return np.where(k, np.clip(out + nd.gaussian_filter(grain, .7)[..., None], 0, 1), im)
    def stamp(self, out, name, x, y, size=1., flip=False, dark=1., off=(0, 0)):
        """Deja una pieza fija en la lámina, con su centro en (x, y)."""
        one = self.art[name]; f = Image.fromarray((np.dstack([np.clip(one['im'] * dark, 0, 1), one['a']]) * 255).astype(np.uint8)); f = f.transpose(Image.FLIP_LEFT_RIGHT) if flip else f; f = f.resize((round(f.width * size), round(f.height * size)), Image.LANCZOS); paste(out, np.asarray(f, np.float32) / 255, x - f.width / 2 + off[0], y - f.height / 2 + off[1])
def paste(out, p, x, y):
    x, y = round(x), round(y); h, w = p.shape[:2]; X0, Y0, X1, Y1 = max(0, x), max(0, y), min(out.shape[1], x + w), min(out.shape[0], y + h)
    if X1 > X0 and Y1 > Y0: q = p[Y0 - y:Y1 - y, X0 - x:X1 - x]; spot = out[Y0:Y1, X0:X1]; spot += (q[..., :3] - spot) * q[..., 3:]

def beyond(out, im, mask, edge, wide, squeeze=.8, lean=0., foot=None, off=(512, 160)):
    """Termina un dibujo que la hoja corta por un lado: su otra mitad, más estrecha y a otra altura, para que no parezca un espejo. `edge`: 'left' o 'right'."""
    H, W = mask.shape; n = np.arange(1, wide + 1); X = -n if edge == 'left' else W - 1 + n; u = (n / squeeze) if edge == 'left' else W - 1 - n / squeeze; ys = np.arange(H)[:, None]; v = ys - lean * n[None]; u = np.broadcast_to(u[None], v.shape); inside = (u >= 0) & (u <= W - 1)
    v = foot - (foot - ys) / np.sqrt(np.maximum(1 - (n[None] / (wide + 1)) ** 2, 1e-3)) - lean * n[None] if foot else v; a = nd.map_coordinates(nd.gaussian_filter(mask.astype(np.float32), .6), [v, u], order=1) * inside; c = np.dstack([nd.map_coordinates(im[..., i], [v, u], order=1, mode='nearest') for i in range(3)]); x = X + off[0]; ok = (x >= 0) & (x < out.shape[1]); spot = out[off[1]:off[1] + H][:, x[ok]]; out[off[1]:off[1] + H, x[ok]] = spot + (c[:, ok] - spot) * a[:, ok, None]

ROBLE = [(0, 0), (375, 0), (375, 45), (345, 66), (310, 62), (288, 50), (292, 75), (304, 85), (300, 112), (305, 122), (288, 130), (278, 146), (250, 142), (240, 158), (222, 162), (200, 155), (190, 140), (175, 145), (150, 165), (130, 172), (120, 200), (85, 235), (60, 290), (52, 375), (0, 380)]
GAPS = [[(62, 150), (78, 155), (90, 166), (104, 164), (108, 152), (98, 176), (76, 198), (64, 206)], [(0, 170), (18, 165), (20, 200), (15, 238), (0, 222)], [(140, 134), (150, 130), (160, 138), (150, 150), (142, 160), (134, 168)]]
# Cada cosa que corta la hoja: contorno, hasta dónde sigue fuera, cuánto se estrecha, cuánto baja y dónde pisa.
POND = [(0, 1334), (58, 1363), (118, 1413), (201, 1440), (237, 1477), (322, 1515), (340, 1536), (0, 1536)]
RIGHT = [([(952, 505), (957, 490), (968, 485), (968, 465), (985, 460), (985, 450), (998, 448), (998, 432), (1012, 425), (1024, 420), (1024, 545), (985, 540), (960, 525)], 62, .8, .1, 545), ([(985, 325), (978, 310), (988, 300), (1000, 280), (1024, 276), (1024, 330)], 34, .8, .05, 328), ([(982, 244), (990, 228), (1005, 224), (1024, 226), (1024, 250), (1000, 250)], 26, .7, 0., 250), ([(944, 645), (985, 635), (1010, 645), (1024, 668), (1024, 716), (944, 716)], 16, .5, 0., 712)]

def tools(shop, out, ox, oy, extra, lobes_, trunks, solid=None):
    """Con qué se planta una lámina: `put`, una pieza viva; `fix`, una piedra o un ramo; `elm`, un olmo; `bush`, un seto. (`ox`, `oy`): dónde cae el origen de las medidas. `solid`: aquí se apunta lo que tapa, [(x, y, silueta, pie)]."""
    solid = [] if solid is None else solid
    size_of = lambda name: shop.art[name]['a'].shape
    def put(name, x, y, size=1., flip=False, group=''): h, w = size_of(name); extra.append((name, x - w * size / 2, y - h * size / 2, size, bool(flip), group))
    def fix(name, x, y, size=1., flip=False):
        """Una piedra o un ramo, con el pie en `y`; las flores del ramo van aparte."""
        one = shop.fixed[name]; h, w = one['a'].shape; f = Image.fromarray((np.dstack([one['im'], one['a']]) * 255).astype(np.uint8)); f = f.transpose(Image.FLIP_LEFT_RIGHT) if flip else f; f = f.resize((round(w * size), round(h * size)), Image.LANCZOS); left, top = x - w * size / 2, y - h * size; shade = np.zeros((round(f.height * 1.12) + 6, f.width + 16, 4), np.float32); yy, xx = np.ogrid[:shade.shape[0], :f.width + 16]; shade[..., 3] = (.10 if name.startswith('lejos') else .22) * smooth(1, .4, ((xx - f.width / 2 - 8) / (f.width / 2 + 8)) ** 2 + ((yy - f.height * .90) / (f.height * .14 + 3)) ** 2); shade[..., :3] = (.27, .33, .10); paste(out, shade, ox + left - 8, oy + top + 3); paste(out, np.asarray(f, np.float32) / 255, ox + left, oy + top); solid.append((ox + left, oy + top, np.asarray(f)[..., 3] > 127, oy + y))
        for n, _ in shop.own[one['which']]:
            a = shop.art[n]; h2, w2 = a['a'].shape; dx, dy = a['at'][0] - one['at'][0], a['at'][1] - one['at'][1]
            if n.startswith('flor') and dx > -4 and dy > -4 and dx + w2 < w + 4 and dy + h2 < h + 4: extra.append((n, left + ((w - dx - w2) if flip else dx) * size, top + dy * size, size, bool(flip), ''))
    def elm(x, y, size, flip, group):
        """Un olmo con el pie del tronco en (x, y)."""
        whole, lobes = shop.olmo
        f = Image.fromarray((whole * 255).astype(np.uint8)); f = f.transpose(Image.FLIP_LEFT_RIGHT) if flip else f; f = f.resize((round(214 * size), round(230 * size)), Image.LANCZOS); left, top = x - (109 if flip else 105) * size, y - 213 * size; ground = np.zeros((round(40 * size), round(190 * size), 4), np.float32); yy, xx = np.ogrid[:ground.shape[0], :ground.shape[1]]; ground[..., 3] = .26 * smooth(1, .3, ((xx / ground.shape[1] - .5) * 2) ** 2 + ((yy / ground.shape[0] - .5) * 2) ** 2); ground[..., :3] = (.27, .33, .10); paste(out, ground, ox + x - 95 * size, oy + y - 18 * size); paste(out, np.asarray(f, np.float32) / 255, ox + left, oy + top); solid.append((ox + left, oy + top, np.asarray(f)[..., 3] > 127, oy + y))
        for name, *_ in [('olmo_a',), ('olmo_b',), ('olmo_c',), ('olmo_d',)]: h, w = size_of(name); lx, ly = shop.art[name]['at']; lobes_.append((name, left + ((214 - (lx - 860) - w) if flip else lx - 860) * size, top + ly * size, size, bool(flip), group)); trunks.append((group, ox + x - 18 * size, oy + y - 90 * size, ox + x + 18 * size, oy + y)) if name == 'olmo_a' else None
        for name, cx, cy, k, f in lobes: h, w = size_of(name); cx -= 860; lobes_.append((name, left + ((214 - cx) if flip else cx) * size - w * k * size / 2, top + cy * size - h * k * size / 2, k * size, bool(f) != bool(flip), group))
    def bush(x, y, wide, tall, size, seed, group):
        """Un seto redondo con el pie en `y`: racimos en sombra detrás y los que se mueven delante."""
        rnd = np.random.default_rng(seed); names = ['mata_a', 'mata_b']; ground = np.zeros((round(tall * .3), round(wide * 1.25), 4), np.float32); yy, xx = np.ogrid[:ground.shape[0], :ground.shape[1]]; ground[..., 3] = .3 * smooth(1, .3, ((xx / ground.shape[1] - .5) * 2) ** 2 + ((yy / ground.shape[0] - .5) * 2) ** 2); ground[..., :3] = (.27, .33, .10); paste(out, ground, ox + x - wide * .625, oy + y - tall * .18)
        for row in range(3):
            up = (2 - row) / 2; span = wide * (.5 - .2 * up ** 2); n = max(2, round(span * 2 / (62 * size)))
            for i in range(n): px, py = x + (2 * i / (n - 1) - 1) * (span - 30 * size), y - tall * (.16 + .62 * up) + rnd.uniform(-4, 4); shop.stamp(out, names[rnd.integers(2)], ox + px, oy + py, size, rnd.random() < .5, .74)
        for row in range(2):
            up = 1 - row; span = wide * (.42 - .16 * up); n = max(1, round(span * 2 / (86 * size)))
            for i in range(n): put(names[rnd.integers(2)], x + ((2 * i / (n - 1) - 1) if n > 1 else 0) * (span - 34 * size) + rnd.uniform(-5, 5), y - tall * (.3 + .4 * up) + rnd.uniform(-4, 4), size, rnd.random() < .5, group)
    return put, fix, elm, bush

def garden(shop):
    """La casa con su paisaje: el terreno, lo que la hoja cortaba y las piezas vivas de más. Devuelve la lámina y dónde va cada pieza."""
    im, full, ox, oy = shop.plain['home'], shop.src['home'], *land.PAD[:2]; shape = im.shape[:2]; extra = []; back = []; here = [(name, *shop.art[name]['at'], 1., False, '') for name, _ in shop.own['home']]; trunks = [('roble', ox - 150, oy + 130, ox + 140, oy + 372), ('roble', ox + 60, oy + 60, ox + 262, oy + 165), ('olmo', ox + 945, oy + 130, ox + 988, oy + 218)]
    size_of = lambda name: shop.art[name]['a'].shape; lobes_ = []; out, field, path, pool = land.terrain(im, shop.plain['town']); put, fix, elm, bush = tools(shop, out, ox, oy, extra, lobes_, trunks)
    # Los juncos, los lirios y las flores de los trozos de arroyo.
    for points, dx, dy in ((land.NW, -412, 288), (land.SE, -60, 400)):
        m = poly(points, shape)
        for n, _ in shop.own['town']:
            a = shop.art[n]; h, w = a['a'].shape; cx, cy = int(a['at'][0] + w / 2), int(a['at'][1] + h * .6)
            if m[cy, cx] and a['at'][1] + dy < land.H + land.PAD[3]: extra.append((n, a['at'][0] + dx, a['at'][1] + dy, 1., False, ''))
    # El roble: la hoja se queda con media copa.
    tree = poly(ROBLE, shape); tree[np.logical_or.reduce([poly(g, shape) for g in GAPS])] = False; tree = nd.binary_dilation(tree, iterations=2); rnd = np.random.default_rng(4); dome = lambda x: 122 * max(0, 1 - (x / 385) ** 2) ** .62
    for x in np.arange(-330, 345, 62): shop.stamp(out, 'copa_a', ox + x, oy - dome(x) * .92 + 26, .62, rnd.random() < .5, .66)
    for x in np.arange(-300, 330, 66): shop.stamp(out, 'copa_a', ox + x, oy - dome(x) * .45 + 26, .7, rnd.random() < .5, .60)
    src = full.copy(); src[250:400, :160] = im[250:400, :160]; beyond(out, src, tree, 'left', 372, .97, .07)
    for x, y, k, f, d in ((-330, 40, .7, 1, .66), (-250, 24, .8, 0, .62), (-160, 8, .8, 1, .6), (-60, 0, .8, 0, .6), (40, -4, .8, 1, .6), (150, -4, .8, 0, .6), (250, 0, .8, 1, .62), (320, 6, .6, 0, .66)): shop.stamp(out, 'copa_a', ox + x, oy + y, k, bool(f), d)
    out[oy + 30:oy + 420, ox:ox + 380] = im[30:420, :380]; lap = smooth(8, 34, np.arange(34))[:, None, None]; out[oy:oy + 34, ox:ox + 384] += (im[:34, :384] - out[oy:oy + 34, ox:ox + 384]) * lap * tree[:34, :384, None]
    for x, y, name, k, f in ((-300, -18, 'copa_a', .78, 1), (-205, -62, 'copa_a', .86, 0), (-95, -92, 'copa_a', .9, 1), (20, -100, 'copa_a', .92, 0), (130, -88, 'copa_a', .9, 1), (232, -58, 'copa_a', .84, 0), (312, -12, 'copa_a', .66, 1), (-262, 40, 'copa_a', .82, 0), (-150, -18, 'copa_a', .92, 1), (-40, -38, 'copa_a', .9, 0), (80, -40, 'copa_a', .9, 1), (190, -34, 'copa_a', .8, 0), (270, -26, 'copa_b', .9, 1),
            (-345, 44, 'copa_d', .95, 1), (-330, 92, 'copa_d', .9, 0), (-186, 78, 'copa_a', .9, 1), (-70, 62, 'copa_b', 1.05, 1), (-20, 24, 'copa_b', .9, 0), (24, 6, 'copa_b', .95, 1), (318, 2, 'copa_b', .7, 0)): put(name, x, y, k, f, 'roble')
    # El olmo, entero: sirve también para poner otros a lo lejos.
    crown = poly(OLMO['copa'], shape); half = np.zeros((shape[0], 60, 4), np.float32); u = np.clip(2 * 965 - (1024 + np.arange(60)), 0, 1023); half[..., :3] = im[:, u]; half[..., 3] = nd.gaussian_filter(crown.astype(np.float32), .7)[:, u]; paste(out, half, ox + 1024, oy); lobes = [('olmo_b', 1018, 78, 1., 1), ('olmo_d', 1029, 118, 1., 1), ('olmo_a', 1024, 46, .55, 1)]
    for name, x, y, k, f in lobes: put(name, x, y, k, f, 'olmo')
    form = crown | poly(OLMO['tronco'], shape); whole = np.zeros((230, 214, 4), np.float32); area = np.s_[oy:oy + 230, ox + 860:ox + 1074]; whole[..., :3] = out[area]; a = np.zeros((230, 1100), bool); a[:, :1024] = form[:230]; mirror = a[:, np.clip(2 * 965 - np.arange(1100), 0, 1099)]; a = a | mirror
    for g in OLMO['huecos']: a[poly(g, a.shape)] = False
    p = blur(whole[..., :3], 1.); wood = np.zeros((230, 1100), bool); wood[:, :1024] = poly(OLMO['tronco'], shape)[:230]; wood = wood[:, 860:1074]; wood[:140] = False; a[:, 860:1074] &= ~nd.binary_dilation((p[..., 2] > p[..., 1] - .12) & (p @ GREY > .52), iterations=1) & (wood | ~((p[..., 2] > p[..., 1] - .17) & (p @ GREY > .48))); a &= nd.binary_opening(a, iterations=2)
    whole[..., 3] = np.clip(nd.gaussian_filter(a[:, 860:1074].astype(np.float32), .7) * 1.1, 0, 1)
    whole[..., :3] = shop.clean(whole[..., :3], whole[..., 3]); shop.olmo = whole, lobes
    for i, one in enumerate(((1408, 336, 1., 1), (-452, 392, 1.05, 0), (1262, 262, .72, 0), (1452, 1240, 1.3, 0), (-330, 1030, 1.3, 1))): elm(*one, f'olmo_{i}')
    # Setos y piedras de los cantos.
    for points, wide, squeeze, lean, foot in RIGHT: beyond(out, full, poly(points, shape), 'right', wide, squeeze, lean, foot)
    for i, one in enumerate(((-72, 432, 86, 74, .5, 12), (-34, 484, 140, 84, .62, 3), (-16, 606, 110, 78, .58, 5), (-20, 768, 124, 100, .66, 8), (1034, 646, 74, 58, .5, 2), (1040, 1540, 176, 200, .98, 6))): bush(*one, 'mata' if i == 5 else f'seto_{i}')
    for x in range(740, 1010, 44): shop.stamp(out, 'mata_a', ox + x, oy + 1530, .62, x % 88 == 0, .72)
    for x, y, name, k, f in ((1046, 186, 'lejos_a', 1.15, 0), (1112, 192, 'lejos_a', .95, 1), (-452, 190, 'lejos_a', 1., 1), (1300, 190, 'lejos_a', .9, 0)): fix(name, x, y, k, f)
    k = .92; h, w = size_of('junco_a'); extra.append(('junco_a', 3 - w * k, 1252 - h * k, k, True, '')); h, w = size_of('junco_b'); extra.append(('junco_b', 3 - w, 1538 - h, 1., True, '')); h, w = size_of('junco_b'); extra.append(('junco_b', -52 - w * .95, 1942 - h * .95, .95, True, '')); put('mata_b', 1030, 1348, .85, True, 'mata')
    for x, y, name, k, f in ((-100, 1548, 'roca_a', .78, 1), (100, 1548, 'roca_e', .62, 1), (44, 1556, 'roca_a', .7, 0), (-34, 1560, 'roca_b', .74, 0)): put(name, x, y - size_of(name)[0] * k / 2 + 14, k, f)
    for x, y, name, k, f in ((-436, 1622, 'roca_e', .9, 1), (4, 1294, 'roca_a', .8, 0), (-6, 1342, 'roca_b', .8, 1), (8, 1372, 'roca_a', .62, 1), (468, 1566, 'roca_e', 1.05, 0), (540, 1558, 'roca_a', .7, 1), (-446, 1664, 'roca_a', 1.1, 0), (-500, 1712, 'roca_d', .6, 1), (-486, 1842, 'roca_a', 1., 0), (-404, 1862, 'roca_e', 1., 1), (-320, 1902, 'roca_b', .9, 0), (-250, 1952, 'roca_a', 1., 1), (1200, 640, 'roca_a', .8, 0), (1300, 1660, 'roca_b', .9, 1),
            (740, 1572, 'ramo_a', .95, 1), (842, 1590, 'ramo_b', 1.05, 0), (946, 1588, 'ramo_c', 1., 0), (1034, 1586, 'ramo_a', 1., 0), (-18, 858, 'ramo_a', .7, 1), (-14, 1008, 'ramo_d', .9, 1), (1040, 346, 'ramo_a', .5, 0), (1066, 352, 'ramo_d', .6, 0), (380, 1735, 'ramo_a', .9, 1), (712, 1550, 'ramo_d', .9, 1), (-418, 1574, 'roca_b', .8, 1), (880, 1594, 'ramo_a', .9, 0), (1034, 845, 'ramo_a', .55, 0), (1036, 1158, 'ramo_d', .8, 0), (620, 1700, 'ramo_d', 1.2, 0), (560, 1880, 'ramo_b', 1., 1), (1210, 760, 'ramo_a', .85, 0), (1420, 640, 'ramo_b', .85, 1), (1244, 1090, 'ramo_d', 1.1, 0), (1300, 1320, 'ramo_b', 1., 0), (1180, 1700, 'ramo_c', 1.1, 1), (1440, 1700, 'ramo_a', 1.1, 0), (1110, 1880, 'ramo_b', 1.1, 1), (-190, 600, 'ramo_a', .85, 1), (-360, 720, 'ramo_b', .85, 0), (-130, 900, 'ramo_d', 1., 1), (-420, 1180, 'ramo_b', 1., 1), (-180, 1210, 'ramo_a', 1., 0), (1210, 400, 'ramo_d', .8, 1)): fix(name, x, y, k, f)
    clouds = [one for one in here if one[0].startswith('nube')] + [('nube_a', -380, -110, .8, True, ''), ('nube_b', 1180, -70, 1.15, True, '')]; here = clouds + lobes_ + [one for one in here if not one[0].startswith('nube')]
    return np.clip(out, 0, 1), here, extra, trunks, pool | poly([(x + ox, y + oy) for x, y in POND], out.shape[:2])

def atlas(shop, lists, wide=1536):
    """Todas las piezas, con un margen de su propio color para que el canto no coja halo."""
    names = sorted({one[0] for l in lists for one in l}, key=lambda n: (-shop.art[n]['a'].shape[0], n)); x = y = tall = 0; spots = {}; gap = 6
    for n in names:
        h, w = shop.art[n]['a'].shape
        if x + w + gap > wide: x, y, tall = 0, y + tall + gap, 0
        spots[n] = (x + 3, y + 3, w, h); x += w + gap; tall = max(tall, h)
    high = -(-(y + tall + gap) // 8) * 8; sheet = np.zeros((high, wide, 4), np.float32)
    for n, (x, y, w, h) in spots.items(): sheet[y:y + h, x:x + w, :3] = shop.art[n]['im']; sheet[y:y + h, x:x + w, 3] = shop.art[n]['a']
    solid = sheet[..., 3] > .02; near = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); sheet[..., :3] = np.where(solid[..., None], sheet[..., :3], sheet[..., :3][tuple(near)]); return sheet, spots

# ---------- Lo que vuela y lo que flota ----------
def small(shop):
    """Ala de mariposa y hoja suelta, a tinta y con los colores de las propias láminas (pétalos, lirio, copa del roble)."""
    from PIL import ImageDraw
    K = 8; ink = (74, 58, 34, 255); bez = lambda *p: [tuple(sum(c * np.array(q) for c, q in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3), p))) for t in np.linspace(0, 1, 24)]
    def shape(size, parts, tone, marks=(), veins=()):
        im = Image.new('RGBA', (size[0] * K, size[1] * K)); d = ImageDraw.Draw(im); up = lambda pts: [(x * K, y * K) for x, y in pts]
        for k, pts in enumerate(parts): d.polygon(up(pts), fill=tuple(int(c * 255 * (1 - .07 * k)) for c in tone) + (255,)); d.line(up(pts + pts[:2]), fill=ink, width=int(1.7 * K), joint='curve')
        for a, b in veins: d.line(up([a, b]), fill=(*[int(c * 190) for c in tone], 255), width=int(.9 * K))
        for x, y, r, c in marks: d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=c)
        a = np.asarray(im.resize(size, Image.LANCZOS), np.float32) / 255; n = nd.gaussian_filter(np.random.default_rng(3).normal(0, 1, a.shape[:2]), .8) * .04; return shop.clean(np.clip(a[..., :3] + n[..., None], 0, 1), a[..., 3]), a[..., 3]
    petal = lambda i, k=.15: np.quantile(shop.src['home'][disc(*FLORES['home'][i], shop.src['home'].shape[:2])], 1 - k, axis=0); wing = [bez((3, 28), (10, 6), (30, 0), (45, 5)) + bez((45, 5), (50, 16), (36, 28), (3, 28)), bez((3, 28), (26, 28), (38, 36), (33, 45)) + bez((33, 45), (24, 52), (8, 44), (3, 28))]; vein = (((8, 26), (38, 9)), ((8, 27), (34, 19)), ((8, 30), (26, 42)))
    for name, tone, spot in (('ala_rosa', petal(0), (150, 78, 88, 255)), ('ala_limon', np.array([.97, .85, .47]), (168, 116, 44, 255)), ('ala_crema', np.array([.97, .94, .86]), (150, 128, 96, 255))): im, a = shape((52, 52), wing, tone, [(41, 10, 2.6, spot), (30, 43, 2.1, spot)], vein); shop.art[name] = dict(im=im, a=a, at=(0, 0), pivot=(3, 28), kind=9, group='', which='home')
    leaf = [bez((3, 10), (12, 0), (26, 0), (37, 9)) + bez((37, 9), (27, 19), (13, 20), (3, 10))]; g = np.median(shop.art['copa_a']['im'][shop.art['copa_a']['a'] > .9], 0)
    for name, tone in (('hoja_verde', g), ('hoja_oro', np.array([.86, .66, .30]))): im, a = shape((40, 20), leaf, tone, (), (((4, 10), (35, 9)),)); shop.art[name] = dict(im=im, a=a, at=(0, 0), pivot=(20, 10), kind=9, group='', which='home')
    return ['ala_rosa', 'ala_limon', 'ala_crema', 'hoja_verde', 'hoja_oro']

SWING = {'roble': .020, 'olmo': .026, 'haya': .024, 'flor': .085, 'hortensia': .03, 'tronco': .03}
# El árbol en flor de la plaza, para el dedo: la copa y el tronco. Sus racimos se sacuden juntos.
FLORAL = [(676, 146, 860, 268), (735, 268, 800, 318)]
def within(one, box): h, w = one['a'].shape; x, y = one['at'][0] + w / 2, one['at'][1] + h / 2; return box[0] < x < box[2] and box[1] < y < box[3]
def book(shop, list_, off, spots, firm):
    """Lo que lee `Web/js/vivo.js`, pieza a pieza: sitio en el atlas (x, y, ancho, alto), sitio en la lámina (x, y), tamaño, del revés, de dónde cuelga (x, y), modo, grupo, cuánto se mueve, y si va por delante de la casa."""
    groups = ['']; out = []; rnd = np.random.default_rng(2)
    for name, x, y, k, flip, group in list_:
        one = shop.art[name]; h, w = one['a'].shape; px, py = (one['pivot'][0] - one['at'][0]) * k, (one['pivot'][1] - one['at'][1]) * k; px = w * k - px if flip else px; own = one['group']; group = group or (own if one['kind'] == HINGE and own != 'flor' else ''); group = '' if group == 'piedra' else group
        if group and group not in groups: groups.append(group)
        X, Y = x + off[0], y + off[1]; cy, cx = int(np.clip(Y + h * k / 2, 0, firm.shape[0] - 1)), int(np.clip(X + w * k / 2, 0, firm.shape[1] - 1)); swing = 0 if own == 'piedra' else {HINGE: SWING.get(own, .032), BEND: .10, FLOAT: 1., DRIFT: 1.}[one['kind']]
        out.append([*spots[name], round(X, 1), round(Y, 1), round(k, 3), int(flip), round(X + px, 1), round(Y + py, 1), one['kind'], groups.index(group), round(swing * float(rnd.uniform(.85, 1.15)), 4), int(firm[cy, cx] > .5)])
    return out, groups

def sky_of(im, below):
    """Lo que es cielo: lo claro y azulado que baja desde el borde de arriba."""
    p = blur(im, 1.2); ok = (p[..., 2] > p[..., 0] + .03) & (p @ GREY > .60) | (p.min(2) > .84); ok[below:] = False; ok = nd.binary_opening(ok, iterations=2); lab, _ = nd.label(ok); top = np.unique(lab[2, :]); m = np.isin(lab, top[top > 0]); return nd.binary_closing(m, iterations=3) | m
def life(im, sky, water, firm, name):
    """`vida_`: r, cielo o, en el agua, lo lejos que está la orilla · g, agua · b, casa."""
    far = np.clip(nd.distance_transform_edt(water) / 46, 0, 1); soft = lambda m, r: nd.gaussian_filter(m.astype(np.float32), r); wet = soft(water, 1.6); a = np.dstack([np.where(wet > .02, far, soft(sky, 1.)), wet, soft(firm, 2)]); h, w = im.shape[:2]; Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((w // 2, h // 2), Image.BOX).save(f'{ART}vida_{name}.webp', lossless=True, method=6)
def wet(im, area):
    g = im; m = (nd.gaussian_filter(g[..., 1] - g[..., 0], 1.5) > .026) & (nd.gaussian_filter(g[..., 2] - g[..., 0], 1.5) > .012) & area; m = nd.binary_opening(nd.binary_closing(m, iterations=3), iterations=3); lab, _ = nd.label(m); size = np.bincount(lab.ravel()); size[0] = 0; return size[lab] > 1500

# Por dónde andan los bichos, en puntos de la lámina: mariposas junto a las flores (x, y, color), hojas que bajan por el agua (x, y, tipo, largo) y luciérnagas (x, y).
AIR = {'home': {'butterflies': [(1420, 1560, 0), (900, 1420, 1), (560, 1010, 2), (1640, 800, 1), (1500, 1250, 2), (1730, 1430, 0), (250, 700, 0)], 'leaves': [(860, 1690, 0, 520), (800, 1650, 1, 430), (640, 1560, 0, 300), (720, 1760, 1, 480)], 'fireflies': [(480, 1330), (600, 1380), (820, 1480), (980, 1650), (1250, 1500), (1420, 1420), (1560, 1580), (1540, 1000), (560, 860), (470, 620), (1530, 640), (380, 1580), (700, 1880), (1060, 1800), (1650, 1240), (1450, 1150)]},
    'plaza': {'butterflies': [(560, 430, 0), (700, 520, 1), (330, 1400, 0), (880, 1060, 2), (120, 880, 1)], 'leaves': [(980, 760, 0, 200), (520, 1060, 1, 430), (560, 1090, 0, 480)], 'fireflies': [(80, 760), (140, 900), (600, 480), (680, 420), (240, 1130), (380, 1220), (560, 1180), (880, 960), (960, 900), (420, 1420), (760, 1300), (930, 1180), (620, 250), (820, 230)]}}

def main():
    from rocio import ROOF, GLASS, TOWN_WATER, TOWN_FIRM; import rocio_prado as prado
    shop = Shop(); keep = lambda im, name: Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(f'{ART}{name}.webp', quality=88, method=6); ox, oy = land.PAD[:2]; poly_all = lambda shapes, size, by=(0, 0): np.logical_or.reduce([poly([(x + by[0], y + by[1]) for x, y in q], size) for q in shapes])
    out, here, extra, trunks, pool = garden(shop); out = land.hem(out, shop.src['town']); town = shop.plain['town']; there = [(n, *shop.art[n]['at'], 1., False, 'floral' if within(shop.art[n], FLORAL[0]) else '') for n, _ in shop.own['town']]; field, near, more, stems, pond, front = prado.meadow(shop); flying = small(shop)
    sheet, spots = atlas(shop, [here, extra, there, near, more, [(n,) for n in flying]]); Image.fromarray((sheet * 255).astype(np.uint8)).save(ART + 'vivo_dewmeadow.webp', quality=92, exact=True, method=6)
    size = out.shape[:2]; firm = poly([(x + ox, y + oy) for x, y in ROOF], size); p = blur(out, 1.); pane = nd.binary_opening(poly_all(GLASS, size, (ox, oy)) & (p[..., 2] > p[..., 0] - .02) & (p @ GREY > .68), iterations=1); life(out, (sky_of(out, oy + 190) & ~firm) | pane, wet(out, nd.binary_dilation(pool, iterations=6)), firm, 'dewmeadow')
    tsize = town.shape[:2]; tfirm = poly_all(TOWN_FIRM, tsize); life(town, sky_of(town, 250) & ~tfirm, wet(town, poly_all(TOWN_WATER, tsize)), tfirm, 'dewmeadow_plaza')
    none = np.zeros(field.shape[:2], bool); life(field, sky_of(field, prado.SHORE), pond, none, 'dewmeadow_prado')
    for im, name in ((out, 'home_dewmeadow'), (town, 'scene_dewmeadow_plaza'), (field, 'prado_dewmeadow')): keep(im, name)
    Image.fromarray(front).convert('RGB').save(ART + 'capa_prado_dewmeadow.webp', lossless=True, quality=100, method=6)
    if not os.environ.get('SALIDA'): layers = json.load(open(ART + 'capas.json')); layers['prados']['dewmeadow'] = []; json.dump(layers, open(ART + 'capas.json', 'w'), separators=(',', ':'))      # su sombra va pintada
    def page(im, pieces, off, wood, trunks, **more): out_, groups = book(shop, pieces, off, spots, wood); return {'size': [im.shape[1], im.shape[0]], **more, 'groups': groups, 'trunks': [[round(v) for v in t[1:]] + [groups.index(t[0])] for t in trunks if t[0] in groups], 'pieces': out_}
    data = {'v': hashlib.md5(open(ART + 'vivo_dewmeadow.webp', 'rb').read()).hexdigest()[:10], 'atlas': [sheet.shape[1], sheet.shape[0]], 'small': {n: spots[n] for n in flying}, 'home': page(out, here + extra, (ox, oy), firm, trunks, flow=[-.80, .60], horizon=330, air=AIR['home']), 'plaza': page(town, there, (0, 0), tfirm, [('floral', *box) for box in FLORAL], flow=[-.86, .50], horizon=150, air=AIR['plaza']), 'prado': page(field, near + more, (0, 0), none, stems, flow=[-.98, .20], horizon=prado.SHORE, air=prado.AIR)}
    json.dump(data, open(ART + 'vivo.json', 'w'), separators=(',', ':'), default=lambda v: v.item()); print({k: len(data[k]['pieces']) for k in ('home', 'plaza', 'prado')}, sheet.shape, {n: os.path.getsize(ART + n) // 1024 for n in ('home_dewmeadow.webp', 'scene_dewmeadow_plaza.webp', 'prado_dewmeadow.webp', 'vivo_dewmeadow.webp', 'vivo.json')})

if __name__ == '__main__': main()
