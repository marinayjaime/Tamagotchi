"""La lámina de cada hogar, entera: el dibujo de Codex sin recortar y, alrededor, su paisaje continuado con trozos de las láminas que Codex hizo para ese mismo bioma.

    python hogares.py [bioma…]    → Art/paper/home_<bioma>.webp

Antes la casa se recortaba por su silueta y se pegaba sobre un campo: se perdían el tejado, el arco y el cielo, y quedaba resaltada sobre el fondo."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.color import rgb2hsv, hsv2rgb
from coser import Quilt, fill, under
import laminas as lam

ROOT = lam.ROOT; ART = os.environ.get('SALIDA', ROOT + '/Art/paper') + '/'; CODEX = ROOT + '/ArtDirectionV4/assets/'; LOCAL = ROOT + '/ArtDirectionComercios/assets/'
W, H = 1122, 1402
# Cuánto sigue el paisaje: izquierda, arriba, derecha, abajo.
PAD = (463, 160, 463, 998); FULL = (PAD[1] + H + PAD[3], PAD[0] + W + PAD[2])

# De cada lámina, por debajo de qué línea ya no hay casa, y por dónde pasa el camino al salir por abajo.
FEET = {
    'bazaar': ([(0, 1060), (230, 1120), (268, 1200), (385, 1200), (400, 1150), (740, 1150), (750, 1200), (890, 1200), (900, 1100), (1122, 1060)], 545),
    'astra': ([(0, 1000), (190, 1120), (240, 1290), (600, 1290), (900, 1230), (1122, 1120)], 390),
    'tinta': ([(0, 1210), (260, 1200), (330, 1262), (640, 1262), (740, 1240), (830, 1190), (1122, 1150)], 600),
    'brote': ([(0, 1100), (250, 1180), (370, 1232), (765, 1232), (880, 1180), (1122, 1120)], 560),
    'kiwi': ([(0, 1090), (300, 1120), (370, 1168), (800, 1168), (850, 1120), (1122, 1060)], 570),
    'nursery': ([(0, 1090), (240, 1120), (350, 1215), (760, 1215), (860, 1110), (1122, 1080)], 560),
    'trufa': ([(0, 1080), (200, 1130), (340, 1150), (740, 1150), (780, 1260), (1000, 1230), (1122, 1200)], 560),
    'nispero': ([(0, 1170), (230, 1180), (320, 1372), (780, 1372), (800, 1190), (1122, 1160)], 560),
    'moka': ([(0, 1080), (250, 1130), (290, 1190), (850, 1190), (900, 1100), (1122, 1080)], 430),
    'hojarasca': ([(0, 1080), (300, 1190), (380, 1155), (720, 1155), (770, 1190), (900, 1160), (1122, 1060)], 570),
    'cafe': ([(0, 1060), (200, 1120), (370, 1195), (730, 1195), (900, 1110), (1122, 1080)], 600),
    'copo': ([(0, 1140), (160, 1190), (240, 1300), (480, 1310), (540, 1320), (780, 1320), (900, 1210), (1122, 1090)], 300),
    'escarcha': ([(0, 1130), (330, 1190), (380, 1255), (720, 1255), (780, 1190), (1122, 1140)], 560),
    'workshop': ([(0, 1100), (300, 1190), (350, 1258), (790, 1258), (850, 1180), (1122, 1100)], 560),
    'zafiro': ([(0, 1190), (230, 1200), (370, 1244), (760, 1244), (830, 1190), (1122, 1130)], 560),
    'general': ([(0, 1060), (300, 1110), (480, 1120), (600, 1140), (700, 1160), (900, 1140), (1122, 1110)], 700),
    'coral': ([(0, 1190), (260, 1230), (450, 1310), (580, 1345), (900, 1375), (940, 1300), (1122, 1240)], 700),
    'ola': ([(0, 1200), (250, 1200), (430, 1300), (640, 1300), (760, 1210), (1122, 1170)], 560),
    'perla': ([(0, 1190), (200, 1250), (270, 1300), (530, 1300), (700, 1230), (1122, 1160)], 400),
    'brisa': ([(0, 1420), (520, 1340), (560, 1170), (780, 1160), (900, 1200), (1000, 1230), (1122, 1270)], 880),
    'starlitgrove*': ([(0, 1420), (240, 1410), (255, 1235), (850, 1225), (865, 1335), (1005, 1335), (1015, 1180), (1122, 1150)], 330),
    'mistwood*': ([(0, 1160), (250, 1200), (430, 1225), (560, 1195), (780, 1195), (900, 1190), (1122, 1190)], 730),
    'pearlcove*': ([(0, 1235), (330, 1190), (400, 1290), (690, 1290), (740, 1190), (1122, 1190)], 560),
}
_book = {}
def plate(name):
    if name not in _book:
        path = f'{CODEX}full/scenes/{name[:-1]}-garden.webp' if name.endswith('*') else next(p for p in (f'{LOCAL}{d}/{name}{e}.webp' for d in ('shops', 'homes') for e in ('', '-home')) if os.path.exists(p))
        _book[name] = np.asarray(Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS), np.float32) / 255
    return _book[name]

def strips(q, rows, tint, **kw):
    """Tramos del camino que baja de la puerta, de detrás adelante: [lámina, del revés, dónde sale el camino, fila donde empieza]."""
    ox, oy = PAD[0], PAD[1]
    for name, flip, path, top in rows:
        line, out = FEET[name]; im = tint(name); ok = under((H, W), line) & (np.abs(np.arange(W) - out)[None] < {'escarcha': 300, 'workshop': 300, 'general': 420, 'zafiro': 420}.get(name, 235) + 30 * np.sin(np.arange(H) / 41)[:, None]); first = min(y for _, y in line)
        if flip: im, ok, out = im[:, ::-1], ok[:, ::-1], W - out
        q.put(im[first:], ok[first:], oy + top, ox + path - out, **kw)
AWAY = {'copo': (50, 1130, 180, 1270), 'escarcha': (890, 1170, 1050, 1370), 'coral': (0, 1190, 420, 1402)}      # faroles y charcos que, repetidos, cansan
def foot(name, flip, tint, path=200):
    """El suelo de una lámina sin su camino, listo para rellenar."""
    line, out = FEET[name]; ok = under((H, W), line) & (np.abs(np.arange(W) - out)[None] > path); im = tint(name)
    if name in AWAY: x0, y0, x1, y1 = AWAY[name]; ok[y0:y1, x0:x1] = False
    return (im[:, ::-1], ok[:, ::-1]) if flip else (im, ok)
def zone(y0, y1, x0=0, x1=FULL[1]): m = np.zeros(FULL, bool); m[max(0, y0):y1, max(0, x0):x1] = True; return m
HOUSE = {      # la silueta de la casa en cada lámina de Codex; lo demás es paisaje
    'mistwood': [(0, 0), (1122, 0), (1122, 1060), (1040, 1040), (1000, 1080), (900, 1110), (850, 1190), (770, 1190), (740, 1120), (370, 1120), (360, 1190), (300, 1190), (290, 1100), (200, 1070), (90, 1030), (0, 960)],
    'pearlcove': [(385, 0), (1122, 0), (1122, 940), (1050, 940), (1010, 920), (940, 960), (900, 1120), (850, 1140), (780, 1190), (700, 1215), (600, 1200), (540, 1250), (430, 1220), (330, 1170), (210, 1130), (170, 1070), (80, 980), (0, 880), (0, 345), (22, 306), (58, 274), (104, 246), (150, 222), (186, 184), (212, 152), (236, 112), (262, 78), (300, 45), (330, 32)],
    'starlitgrove': [(0, 520), (0, 430), (60, 350), (200, 262), (290, 190), (400, 122), (480, 92), (560, 78), (700, 82), (765, 108), (842, 190), (905, 292), (948, 392), (1000, 420), (1122, 505), (1122, 870), (1090, 900), (1100, 1000), (1060, 1130), (960, 1290), (800, 1330), (560, 1330), (430, 1270), (380, 1180), (240, 1110), (235, 1060), (100, 960), (0, 870)],
}

# ---------- El color de cada bioma ----------
smooth, tone, poly = lam.smooth, lam.tone, lam.poly
def cream(im):      # Islas nube: piedra marfil y rosa, y el mar, un mar de nubes
    return tone(im, [((-.02, .13), .06, .035, .44, 1.06, .04), (lam.GREEN, .2, .30, .62, 1.10, .03), ((.38, .62), .06, .80, .42, 1.16, .08)])
def clay(im):       # Oasis: arcilla y agua verde
    return tone(im, [((-.02, .13), .1, .040, 1.18, .97, .0), (lam.GREEN, .2, .27, .95, .95, 0), ((.4, .62), .1, .47, 1.05, 1.03, 0)])
def dawn(im, name='starlitgrove'):
    """El mismo cielo de Codex, de día: el azul se aclara, las estrellas se borran, las nubes se quedan blancas y los montes verdes."""
    sky = np.maximum.reduce([poly((H, W), p) for p in lam.SKY[name]]); hs = rgb2hsv(im); h, sat, v = hs[..., 0], hs[..., 1], hs[..., 2]; yy = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32); xx = np.arange(W, dtype=np.float32)[None] * np.ones((H, 1), np.float32)
    soft = lam.sky_of(name); near = nd.gaussian_filter(nd.binary_dilation(soft > .3, iterations=5).astype(np.float32), 1.2) * (nd.binary_dilation(sky > .5, iterations=5)); violet = smooth(.50, .56, h) * (1 - smooth(.96, 1., h)) * smooth(.12, .26, sat); a = np.maximum(soft * sky, near * violet)
    arch = nd.binary_dilation(poly((H, W), lam.SKY[name][1]) > .5, iterations=9); pane = (xx > 640) & (xx < 930) & arch; yard = (xx > 930) & (yy > 392 + (xx - 940) * .62); glass = nd.gaussian_filter((nd.binary_closing(violet > .4, iterations=3) & (sky > .5)).astype(np.float32), .8); a = np.where(arch, np.maximum(glass, violet * near), a) * ~yard
    calm = np.dstack([nd.grey_opening(im[..., i], (7, 7)) for i in range(3)]); calm = np.where((yy < 330)[..., None], calm, im); l = calm.mean(2); wide = nd.gaussian_filter(l, 26); warm = smooth(-.02, .16, calm[..., 0] - calm[..., 2]) * smooth(.40, .62, calm[..., 0]); pink = np.maximum(warm, smooth(.42, .62, calm[..., 0]))
    window = (xx < 340) & (yy > 370) & (yy < 580); far = np.where(window, 492, np.where(pane, 999, 214)) + 6 * np.sin(xx / 37); deep = smooth(-5, 5, yy - far)
    fall = np.clip(np.where(window, (yy - 380) / 120, yy / np.where(pane, 400, 230)), 0, 1)[..., None]; day = np.array([.47, .73, .84], np.float32) * (1 - fall) + np.array([.83, .90, .84], np.float32) * fall; day = day + ((l - wide) * .55)[..., None]
    cloud = np.array([1., .965, .90], np.float32) * (.80 + .26 * smooth(.45, .80, l))[..., None]; up = day + (cloud - day) * (pink * .9)[..., None]
    g = calm.mean(2); hill = np.array([.60, .74, .42], np.float32) * (.52 + 1.35 * g)[..., None]; mist = smooth(170, 0, yy - far)[..., None] * .55; hill = hill * (1 - mist) + np.array([.74, .84, .74], np.float32) * mist * (.72 + g)[..., None]; river = smooth(.42, .62, calm[..., 0])[..., None]; hill = hill + (np.array([.72, .88, .90], np.float32) - hill) * river
    new = up + (hill - up) * deep[..., None]; ink = smooth(.02, .16, im.max(2)); new = new * (.35 + .65 * ink)[..., None]; return np.clip(im + (new - im) * np.clip(a, 0, 1)[..., None], 0, 1)
def snowfall(im, amount=1.):
    """Nieve en la cara de arriba de las hojas: las de sombra siguen siendo hojas."""
    g = lam.greens(im); l = im.mean(2); lit = smooth(.26, .44, l); cold = np.array([.88, .93, .99], np.float32) * (.62 + .62 * smooth(.2, .7, l))[..., None]; im = tone(im, [(lam.GREEN, .2, .36, .55, .86, 0)]); return np.clip(im + (np.clip(cold, 0, 1) - im) * (g * lit * .92 * amount)[..., None], 0, 1)
def skin(biome):
    """La lámina de Codex con el color del bioma, entera."""
    im = lam.src(lam.SPEC[biome]['src']).copy(); yy = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
    if biome == 'amberwood':
        n = lam.noise(H, W, 60, 4) * .5 + .5; g = lam.greens(im); hs = rgb2hsv(im); turf = smooth(1090, 1140, yy); leaf = hs.copy(); leaf[..., 0] = np.where(turf > .5, hs[..., 0] - .015, .035 + .075 * n); leaf[..., 1] = np.clip(hs[..., 1] * 1.04 + .02, 0, 1); leaf[..., 2] = np.clip(hs[..., 2] * 1.06 + .03, 0, 1); return np.clip(im + (hsv2rgb(leaf).astype(np.float32) - im) * g[..., None], 0, 1)
    if biome == 'dewmeadow':
        a = dawn(im); keep = np.abs(a - im).sum(2) > .02; b = tone(a, [((.60, .9), .2, .945, .74, 1.14, .06), (lam.GREEN, .2, .225, 1.0, 1.18, .05), ((-.02, .12), .25, .083, .84, 1.09, .03)]); a = np.where(keep[..., None], a, b); lift = smooth(900, 1100, yy) * .55; return np.clip(a + (np.clip(a, 0, 1) ** .70 - a) * lift[..., None], 0, 1)
    if biome == 'snowlantern': return snowfall(tone(im, [((-.02, .13), .25, .060, .78, .96, .01), ((.70, .98), .1, .62, .70, 1.04, .02)]))
    if biome == 'cloudisles': return cream(im)
    if biome == 'crystaloasis': return clay(im)
    return im
PLAN = {      # `tint`: qué hay que repintar de las láminas de alrededor; `path`: el camino; `ground`: de dónde sale el suelo; `wild`: la parte de la lámina de Codex que también se queda
    'mistwood': dict(path=[('trufa', 0, 400, 1290), ('nursery', 0, 330, 1480), ('trufa', 1, 380, 1660), ('nursery', 1, 300, 1820)], ground=['trufa', 'nursery', 'kiwi', 'nispero']),
    'amberwood': dict(path=[('cafe', 0, 400, 1290), ('hojarasca', 0, 330, 1480), ('moka', 1, 380, 1660), ('cafe', 1, 300, 1820)], ground=['moka', 'hojarasca', 'cafe']),
    'starlitgrove': dict(path=[('bazaar', 0, 300, 1180), ('starlitgrove*', 0, 330, 1330), ('bazaar', 1, 380, 1480), ('astra', 0, 330, 1620), ('bazaar', 0, 250, 1760)], ground=['bazaar', 'tinta', 'astra', 'starlitgrove*']),
    'dewmeadow': dict(path=[('kiwi', 0, 300, 1290), ('brote', 0, 330, 1420), ('kiwi', 1, 380, 1600), ('brote', 1, 300, 1780)], ground=['kiwi', 'brote', 'nursery']),
    'snowlantern': dict(path=[('escarcha', 0, 290, 1270), ('workshop', 0, 340, 1440), ('escarcha', 1, 380, 1600), ('workshop', 1, 300, 1780)], ground=['copo', 'escarcha', 'workshop'], bare=True),
    'pearlcove': dict(path=[('general', 0, 760, 1300), ('general', 1, 700, 1480), ('general', 0, 760, 1660), ('general', 1, 700, 1840)], ground=['general', 'coral', 'ola', 'perla']),
    'cloudisles': dict(tint=cream, path=[('general', 0, 760, 1300), ('general', 1, 700, 1480), ('general', 0, 760, 1660), ('general', 1, 700, 1840)], ground=['general', 'coral', 'ola', 'perla']),
    'crystaloasis': dict(tint=clay, path=[('zafiro', 0, 760, 1300), ('zafiro', 1, 700, 1450), ('general', 0, 760, 1620), ('zafiro', 1, 700, 1800)], ground=['zafiro', 'general', 'zafiro', 'perla']),
}
def paving(q, biome, plan):
    """Las losas del camino no las tapa ni las corta ningún trozo del jardín."""
    if biome in ('snowlantern', 'pearlcove', 'cloudisles', 'crystaloasis'): return
    top = PAD[1] + 1200; mid = np.interp(np.arange(top, FULL[0]), [PAD[1] + p[3] for p in plan['path']], [PAD[0] + p[2] for p in plan['path']]); im = q.im[top:]; hs = rgb2hsv(im); near = np.abs(np.arange(FULL[1])[None] - mid[:, None]) < 250
    stone = q.known[top:] & near & (lam.greens(im) < .45) & (hs[..., 1] < .56) & (hs[..., 2] > .34); stone = nd.binary_fill_holes(nd.binary_closing(nd.binary_opening(stone, iterations=4), iterations=4)); ids, n = nd.label(stone); size = nd.sum(stone, ids, np.arange(n + 1)); q.lock[top:] |= nd.binary_dilation((size > 1500)[ids], iterations=9) & q.known[top:]
LEAVES = [(127, 98, 26), (232, 88, 26), (462, 60, 24), (255, 22, 24), (322, 84, 22), (380, 14, 22), (95, 30, 24), (543, 16, 24)]; BLOOMS = [(305, 47, 33), (350, 91, 22), (158, 57, 35), (482, 42, 19), (508, 24, 23), (75, 83, 22), (382, 41, 19), (38, 62, 36)]
def canopy(out, im, seed=4):
    """La copa del árbol florido, que la lámina corta por arriba y por la izquierda: se termina con sus mismas hojas y flores, una a una."""
    rnd = np.random.default_rng(seed); oy, ox = PAD[1], PAD[0]; raw = lam.src('starlitgrove'); petal = nd.binary_fill_holes(nd.binary_closing((raw.min(2) > .50) & (raw[..., 0] > raw[..., 2] - .02), iterations=3)); petal = nd.binary_dilation(nd.binary_opening(petal, iterations=3), iterations=3); solid = np.maximum(1 - lam.sky_of('starlitgrove'), nd.gaussian_filter(petal.astype(np.float32), .7)); y, x = np.mgrid[-46:47, -46:47].astype(np.float32)
    edge = [(-14, 318), (-26, 262), (-30, 190), (-34, 110), (-14, 34), (60, -18), (150, -30), (250, -14), (340, -22), (430, -6), (520, 2), (600, 4), (668, 8)]; tall = [44, 66, 74, 78, 80, 68, 58, 52, 44, 36, 26, 20, 12]
    at = np.cumsum([0] + [np.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(edge, edge[1:])])
    soft = nd.gaussian_filter(petal.astype(np.float32), .7)
    def stamp(one, cx, cy, turn, size, flip, form):
        sx, sy, r = one; c, s_ = np.cos(turn) / size, np.sin(turn) / size; u, v = (c * x + s_ * y) * (-1 if flip else 1), -s_ * x + c * y; a = nd.map_coordinates(form, [sy + v, sx + u], order=1, mode='constant') * smooth(r + 1, r - 1.5, np.hypot(u, v)); a *= (sy + v > 3) & (sx + u > 2)
        patch = np.dstack([nd.map_coordinates(im[..., i], [sy + v, sx + u], order=1, mode='nearest') for i in range(3)]); py, px = int(round(cy)) + oy, int(round(cx)) + ox; y0, x0 = max(0, py - 46), max(0, px - 46); cut = (slice(y0 - py + 46, 93), slice(x0 - px + 46, 93)); spot = out[y0:py + 47, x0:px + 47]; spot += (patch[cut] - spot) * a[cut][..., None]
    for kind, step, reach in ((LEAVES, 6, 1.05), (LEAVES, 8, .95), (BLOOMS, 40, .8), (LEAVES, 26, .9), (BLOOMS, 58, .6)):
        for d in np.arange(0, at[-1], step):
            d += rnd.uniform(-6, 6); cx, cy = np.interp(d, at, [p[0] for p in edge]), np.interp(d, at, [p[1] for p in edge]); t = np.interp(d, at, tall) * reach
            if kind is BLOOMS and t < 20: continue
            one = kind[rnd.integers(len(kind))]
            stamp(one, cx + rnd.uniform(-t, t) * .6, cy + rnd.uniform(-t, t) * .55, rnd.uniform(-1.1, 1.1) if kind is LEAVES else rnd.uniform(0, 6.28), rnd.uniform(.85, 1.1), rnd.random() < .5, solid if kind is LEAVES else soft)
def build(biome):
    spec, plan = lam.SPEC[biome], PLAN[biome]; base = spec['src']; im = skin(biome); yy, xx = np.mgrid[0:H, 0:W]; made = {}
    def tint(name):
        if name not in made: made[name] = plate(name) if 'tint' not in plan or name == 'zafiro' else plan['tint'](plate(name))
        return made[name]
    q = Quilt(*FULL); house = poly((H, W), HOUSE[base]) > .5; wild = ~house; oy, ox = PAD[1], PAD[0]
    keep = (yy > 14) & (yy < 1300) & (xx > 26) & (xx < W - 26)
    if plan.get('bare'): steps = poly((H, W), [(150, 1200), (225, 1110), (370, 1120), (400, 1180), (345, 1270), (330, 1300), (130, 1300)]) > .5; free = (yy > 900) & wild & ~steps; keep &= ~free
    q.base(im, oy, ox, keep)
    if plan.get('bare'): q.known[oy:oy + H, ox:ox + W] = ~(free & (nd.distance_transform_edt(free) > 46)); q.im[~q.known] = 0
    strips(q, plan['path'], tint, match=plan.get('match', .8)); G = [foot(n, f, tint) for n in plan['ground'] for f in (0, 1)]
    paving(q, biome, plan)
    fill(q, zone(oy + 1040, FULL[0]), G, seed=2)
    up = yy < 560; tree = poly((H, W), [(0, 0), (712, 0), (690, 60), (470, 100), (380, 140), (320, 200), (190, 240), (120, 262), (60, 340), (0, 430)]) > .5
    if base == 'mistwood':      # la copa del árbol sigue alrededor
        leaf = (yy < 235) & ((xx < 330 - yy * 1.1) | (xx > 830 + yy * .75)) | (yy < 95) & ((xx < 420) | (xx > 540)); far = zone(0, oy + 700); fill(q, far, [(im[:, ::f], leaf[:, ::f]) for f in (1, -1)], seed=3, most=140)
    else:
        sea = base == 'pearlcove'; side = wild & up & ~(tree if not sea else xx > 600); src = [(im[:, ::f], side[:, ::f], 26, oy) for f in (1, -1)]
        if sea: rock = poly((H, W), [(640, 0), (1122, 0), (1122, 330), (1060, 330), (1010, 230), (930, 130), (860, 60), (700, 50)]) > .5; src += [(im[:, ::f], rock[:, ::f]) for f in (1, -1)]
        else: q.put(im[:, ::-1], side[:, ::-1], oy, ox + W - 3)
        roof = im[:330][::-1]; ok = wild[:330][::-1] & ~tree[:330][::-1]
        if not sea: q.put(roof, ok, oy - 327, ox)
        fill(q, zone(0, oy + (330 if not sea else 420)), src, seed=3)
        if not sea: lofty = side & (yy < 110); fill(q, zone(0, oy + 60), [(im[:, ::f], lofty[:, ::f]) for f in (1, -1)], seed=6)
    fill(q, zone(0, FULL[0]), G, seed=5); q.close(); q.melt(); out = q.im
    if base == 'starlitgrove':  # en la costura de arriba las estrellas saldrían dos veces: se borran las de esa franja
        band = slice(oy - 26, oy + 27); clean = np.dstack([nd.grey_opening(out[band][..., i], (9, 9)) for i in range(3)]); sky = nd.gaussian_filter((nd.uniform_filter(out[band][..., 2] - out[band][..., 0], 31) > .06).astype(np.float32), 3) * np.clip(1.6 - np.abs(np.arange(-26, 27)) / 20, 0, 1)[:, None]; out[band] += (clean - out[band]) * sky[..., None]
        canopy(out, im)
    return out[:, ::-1] if spec['flip'] else out

# ---------- Las cinco casas con lámina propia ----------
HOMES = ROOT + '/ArtDirectionHomes/plates/'
def ember(im):      # Bosque ámbar: la copa del árbol, del naranja de los arces de Codex
    n = lam.noise(H, W, 60, 4) * .5 + .5; hs = rgb2hsv(im); hs[..., 0] = .040 + .055 * n; hs[..., 1] = np.clip(hs[..., 1] * 1.18 + .06, 0, 1); hs[..., 2] = np.clip(hs[..., 2] * 1.04 + .02, 0, 1); return hsv2rgb(hs).astype(np.float32)
OWN = {      # `land`: por debajo de qué línea la lámina es ya suelo de fuera; `path`: el camino desde el último escalón; `ground`: de dónde sale el jardín
    'amberwood': dict(land=[(0, 1190), (240, 1260), (820, 1260), (880, 1215), (1122, 1150)], path=[('cafe', 0, 640, 1330), ('hojarasca', 0, 560, 1500), ('moka', 1, 620, 1680), ('cafe', 1, 540, 1840)], ground=['moka', 'hojarasca', 'cafe']),
    # La de la Pradera del Rocío ya no sale de aquí: la hace `rocio.py` con la lámina V6. Queda para poder comparar.
    'dewmeadow': dict(match=.25, land=[(0, 1290), (240, 1340), (700, 1345), (760, 1370), (1122, 1290)], path=[('kiwi', 0, 830, 1360), ('brote', 0, 760, 1520), ('kiwi', 1, 830, 1690), ('brote', 1, 740, 1850)], ground=['kiwi', 'brote', 'nursery']),
    'snowlantern': dict(land=[(0, 1300), (370, 1330), (560, 1350), (900, 1350), (1122, 1290)], path=[('escarcha', 0, 260, 1350), ('workshop', 0, 330, 1520), ('escarcha', 1, 280, 1690), ('workshop', 1, 340, 1850)], ground=['copo', 'escarcha', 'workshop']),
    'cloudisles': dict(land=[(0, 1330), (300, 1330), (460, 1310), (1122, 1200)], path=[], ground=[]),
    'crystaloasis': dict(tint=clay, land=[(0, 1220), (300, 1290), (640, 1300), (840, 1340), (1122, 1380)], path=[('zafiro', 0, 920, 1370), ('general', 0, 840, 1540), ('zafiro', 1, 900, 1700), ('general', 1, 830, 1860)], ground=['zafiro', 'general', 'perla']),
}
def raw(biome): return np.asarray(Image.open(f'{HOMES}home_{biome}.webp').convert('RGBA'), np.float32) / 255
def drawn(name):
    """El dibujo de una casa sin su paisaje."""
    return raw(name)[..., :3] if name in OWN else lam.src(name)
def silhouette(name):
    """Dónde hay casa en la lámina: lo demás es paisaje."""
    return (raw(name)[..., 3] > .6) & ~under((H, W), OWN[name]['land']) if name in OWN else poly((H, W), HOUSE[name]) > .5
def own(biome):
    """La casa de Codex tal cual viene, con su transparencia, sobre el paisaje de su bioma."""
    plan = OWN[biome]; oy, ox = PAD[1], PAD[0]; yy, xx = np.mgrid[0:H, 0:W]; art = raw(biome); im, a = art[..., :3], art[..., 3]; made = {}
    def tint(name):
        if name not in made: made[name] = plate(name) if 'tint' not in plan or name == 'zafiro' else plan['tint'](plate(name))
        return made[name]
    q = Quilt(*FULL); below = under((H, W), plan['land']); land = below & nd.binary_erosion(a > .97, iterations=6, border_value=0); at = (slice(oy, oy + H), slice(ox, ox + W))
    q.im[at][land] = im[land]; q.known[at] = land; q.lock[at] = land & (nd.distance_transform_edt(~below | land) > 46) | land & nd.binary_dilation(~below, iterations=8)      # por el resto se busca el mejor corte: fundirlo dejaba un cerco claro
    if biome == 'cloudisles': return heaven(q, plan, im, a, below)
    strips(q, plan['path'], tint, match=plan.get('match', .8)); G = [foot(n, f, tint) for n in plan['ground'] for f in (0, 1)]; paving(q, biome, plan)
    far = lam.SPEC[biome]['src']; back = ember(lam.src(far)) if biome == 'amberwood' else skin(biome); sky(q, biome, far, back, yy, xx, 44)
    edge = oy + (560 if biome in ('dewmeadow', 'snowlantern') else 640); fill(q, zone(edge, FULL[0]), G, seed=2, most=140, lap=44, curvy=True); fill(q, zone(0, FULL[0]), G, seed=5, lap=44, curvy=True); fill(q, zone(0, FULL[0]), G, seed=7, curvy=True); q.close(); q.melt(); out = q.im
    part = out[at]; part += (im - part) * (a * nd.gaussian_filter((~below).astype(np.float32), 2))[..., None]; return out
PUFFS = [      # dos nubes de la propia lámina, por su contorno
    [(545, 1322), (565, 1290), (590, 1265), (615, 1250), (650, 1245), (675, 1255), (690, 1235), (725, 1230), (765, 1235), (795, 1255), (810, 1275), (840, 1250), (875, 1228), (915, 1230), (945, 1250), (970, 1265), (975, 1295), (960, 1322)],
    [(846, 1222), (866, 1190), (900, 1174), (935, 1170), (962, 1184), (985, 1200), (1012, 1204), (1024, 1222), (1030, 1250), (980, 1262), (930, 1254), (880, 1240)],
]
def heaven(q, plan, im, a, below):
    """Islas nube: el cielo de día de Codex, en lila, y un mar de nubes hecho con las nubes que hay al pie de la casa, de lejos a cerca."""
    oy, ox = PAD[1], PAD[0]; FH, FW = FULL; rnd = np.random.default_rng(11); yy, xx = np.mgrid[0:H, 0:W]; Y = np.arange(FH, dtype=np.float32)[:, None]
    mist = np.array([.915, .90, .955], np.float32); blue = im[250:300, 470:610].reshape(-1, 3).mean(0); grain = lam.noise(FH, FW, 90, 4)[..., None] * .016 + rnd.normal(0, .010, (FH, FW, 1)).astype(np.float32)
    out = (blue + (mist - blue) * smooth(oy - 160, oy + 330, Y)[..., None]) * np.ones((FH, FW, 1), np.float32) + grain      # el azul es el de sus ventanas
    forms = []
    for p in PUFFS:
        shape = nd.gaussian_filter(nd.binary_erosion(poly((H, W), p) > .5, iterations=5).astype(np.float32), 1.8); x0, x1, y0, y1 = min(q_[0] for q_ in p) - 6, max(q_[0] for q_ in p) + 6, min(q_[1] for q_ in p) - 6, max(q_[1] for q_ in p); cut = im[y0:y1, x0:x1]; k = np.arange(y1 - y0)[:, None] / (y1 - y0); forms.append((cut, shape[y0:y1, x0:x1] * smooth(1., .52, k)))
    y, t = oy - 30., 0
    while y < FH + 160:
        size = .34 + 1.35 * min(1, max(0, y - oy) / 2100); y += 40 * size; t += 1
        for x in np.arange(-260 + (t % 2) * 105 * size, FW + 260, 210 * size):
            if y < oy + 170 and rnd.random() > .10 + .9 * max(0, y - oy + 30) / 200: continue
            cx, cy = x + rnd.uniform(-60, 60) * size, y + rnd.uniform(-14, 14) * size; form, shape = forms[rnd.integers(2)]; s_ = size * rnd.uniform(.85, 1.25); w, h = int(form.shape[1] * s_), int(form.shape[0] * s_)
            c = np.asarray(Image.fromarray((form * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float32) / 255; b = np.asarray(Image.fromarray((np.clip(shape, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float32) / 255
            if rnd.random() < .5: c, b = c[:, ::-1], b[:, ::-1]
            y0, x0 = int(cy - h), int(cx - w / 2); Y0, X0, Y1, X1 = max(0, y0), max(0, x0), min(FH, y0 + h), min(FW, x0 + w)
            if Y1 <= Y0 or X1 <= X0: continue
            spot = out[Y0:Y1, X0:X1]; part = (slice(Y0 - y0, Y1 - y0), slice(X0 - x0, X1 - x0)); hue = np.array([[1., .985, 1.0], [.965, .965, 1.01], [1., .965, .985], [.98, .975, 1.0]][rnd.integers(4)], np.float32); spot += (c[part] * hue - spot) * b[part][..., None]
    at = (slice(oy, oy + H), slice(ox, ox + W)); edge = np.minimum(1, nd.distance_transform_edt(np.pad(a > .9, ((0, 0), (1, 1))))[:, 1:-1] / 60); fade = np.where(below, a * edge, a); out[at] += (im - out[at]) * fade[..., None]; return np.clip(out, 0, 1)
def sky(q, biome, base, im, yy, xx, lap=0):
    oy, ox = PAD[1], PAD[0]; wild = poly((H, W), HOUSE[base]) < .5
    if lap: wild = nd.binary_erosion(wild, iterations=22, border_value=1)      # que no se cuele un pico del tejado
    if base == 'mistwood':
        leaf = (yy < 235) & ((xx < 330 - yy * 1.1) | (xx > 830 + yy * .75)) | (yy < 95) & ((xx < 420) | (xx > 540))
        for f, y, x in ((1, oy, ox), (-1, oy + 40, ox - 760), (-1, oy + 20, ox + 760), (1, oy - 150, ox - 380), (-1, oy - 150, ox + 380)): q.put(im[:, ::f], leaf[:, ::f], y, x)
        fill(q, zone(0, oy + 700), [(im[:, ::f], leaf[:, ::f]) for f in (1, -1)], seed=3, most=200, lap=lap, curvy=lap > 0); return
    sea = base == 'pearlcove'; tree = poly((H, W), [(0, 0), (712, 0), (690, 60), (470, 100), (380, 140), (320, 200), (190, 240), (120, 262), (60, 340), (0, 430)]) > .5; side = wild & (yy < 560) & ~(tree if not sea else xx > 600)
    for f, x in ((1, ox), (-1, ox), (1, ox - 560), (-1, ox + 560)): q.put(im[:, ::f], side[:, ::f], oy, x)
    fill(q, zone(oy - 20, oy + (330 if not sea else 460)), [(im[:, ::f], side[:, ::f], 26, oy) for f in (1, -1)], seed=3, most=140, lap=lap, curvy=lap > 0)
    lofty = side & (yy < 150); fill(q, zone(0, oy + 60), [(im[:, ::f], lofty[:, ::f]) for f in (1, -1)], seed=6, most=140, lap=lap, curvy=lap > 0)

if __name__ == '__main__':
    for b in sys.argv[1:] or [b for b in lam.SPEC if b != 'dewmeadow']: out = (own if b in OWN else build)(b); lam.save(out, f'{ART}home_{b}.webp', q=86); print(b, os.path.getsize(f'{ART}home_{b}.webp') // 1024, 'KB', flush=True)
