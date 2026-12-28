"""Las ocho láminas de NIDO a partir de las tres de Codex (ArtDirectionV4): cada hogar y el campo que lo rodea.
Uso: python laminas.py [bioma…]   Deja en Art/paper: home_<bioma>.webp y field_<bioma>.webp"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.color import rgb2hsv, hsv2rgb
from tejer import weave

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); SRC = ROOT + '/ArtDirectionV4/assets/'; OUT = ROOT + '/Art/paper/'
U = 92; TILT = math.sin(.60); INK = np.array([.29, .20, .15], np.float32)
load = lambda name: np.asarray(Image.open(SRC + name + ('.webp' if '/' in name else '-empty.webp')).convert('RGB'), np.float32) / 255
_src = {}
def src(name):
    if name not in _src: _src[name] = load(name)
    return _src[name]
def box(im, *boxes):
    k = np.zeros(im.shape[:2], bool)
    for x0, y0, x1, y1 in boxes: k[y0:y1, x0:x1] = True
    return k
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(H, W, scale, seed):
    r = np.random.default_rng(seed); n = nd.zoom(r.random((H // scale + 3, W // scale + 3)).astype(np.float32), scale, order=3)[:H, :W]; return (n - .5) * 2
def poly(shape, pts, feather=0):
    k = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(k).polygon([tuple(p) for p in pts], fill=255); a = np.asarray(k, np.float32) / 255
    return nd.gaussian_filter(a, feather) if feather else a

# ---------- Color ----------
def tone(im, rules, where=None):
    """`rules`: [(tono desde, hasta), saturación mínima, nuevo tono (None lo deja), por saturación, por brillo, suma de brillo]."""
    hsv = rgb2hsv(np.clip(im, 0, 1)).astype(np.float32); out = im.copy()
    for (a, b), low, hue, ks, kv, up in rules:
        h = hsv[..., 0]; mid, half = (a + b) / 2, (b - a) / 2; d = np.abs((h - mid + .5) % 1 - .5)
        w = (1 - smooth(half - .012, half + .012, d)) * smooth(low - .05, low + .05, hsv[..., 1])
        if where is not None: w = w * where
        n = hsv.copy(); n[..., 0] = h if hue is None else (hue + ((h - mid + .5) % 1 - .5) * .55) % 1
        n[..., 1] = np.clip(n[..., 1] * ks, 0, 1); n[..., 2] = np.clip(n[..., 2] * kv + up, 0, 1)
        out += (hsv2rgb(n).astype(np.float32) - im) * w[..., None]
    return np.clip(out, 0, 1)
GREEN, BLUE, WOOD, ALL = (.13, .40), (.55, .86), (-.02, .13), (.02, .34)

# ---------- Campos de pinceladas ----------
def cloth(kind, H, W, seed=3):
    """Un campo tejido y luego ondulado: así no se ven las filas de retales."""
    m0 = 40; im = _cloth(kind, H + m0 * 2, W + m0 * 2, seed); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); at = [yy + m0 + noise(H, W, 130, seed + 50) * 34 + noise(H, W, 47, seed + 52) * 8, xx + m0 + noise(H, W, 130, seed + 51) * 34]
    return np.dstack([nd.map_coordinates(im[..., i], at, order=1, mode='reflect') for i in range(3)]).astype(np.float32)
def _cloth(kind, H, W, seed):
    m, p, s = src('mistwood'), src('pearlcove'), src('starlitgrove')
    if kind == 'cesped':
        hs = rgb2hsv(m); ok = nd.uniform_filter(((hs[..., 0] > .125) & (hs[..., 0] < .22) & (hs[..., 1] > .42)).astype(np.float32), 9) > .72
        return weave(m, box(m, (420, 1180, 960, 1402), (330, 1190, 470, 1250)) & ok, H, W, 48, 18, seed=seed)
    if kind == 'hoja': return weave(m, box(m, (0, 0, 330, 100), (850, 0, 1122, 120)), H, W, 100, 34, seed=seed)
    if kind == 'arena': return weave(p, box(p, (420, 1262, 700, 1330), (440, 1300, 700, 1390)), H, W, 40, 14, seed=seed)
    if kind == 'mar': return weave(p, box(p, (530, 215, 640, 240), (530, 262, 735, 300)), H, W, 32, 12, seed=seed)
    if kind == 'roca': return weave(p, box(p, (380, 1090, 560, 1220), (120, 30, 300, 100)), H, W, 40, 14, seed=seed)
    if kind == 'seto': return weave(s, box(s, (0, 1220, 200, 1402), (850, 1260, 1122, 1402)), H, W, 96, 32, seed=seed)
    if kind == 'mata': return weave(s, box(s, (60, 230, 250, 330), (400, 100, 560, 170)), H, W, 64, 22, seed=seed)
    if kind == 'noche': return weave(s, box(s, (640, 0, 850, 100), (980, 20, 1122, 100)), H, W, 60, 22, seed=seed)
    if kind == 'corteza': g = src('full/scenes/mistwood-garden'); return weave(g, box(g, (895, 60, 990, 165), (1035, 165, 1112, 262), (655, 330, 712, 420), (560, 60, 640, 105)), H, W, 40, 14, seed=seed)
    raise KeyError(kind)

def cells(im, sigma=5, seed=0):
    """Hojas o flores sueltas de un campo: así el borde sigue el dibujo y no corta una hoja por la mitad."""
    from skimage.segmentation import watershed
    g = nd.gaussian_filter(im.mean(2), sigma); top = (nd.maximum_filter(g, int(sigma * 4) | 1) == g); marks, n = nd.label(top)
    ink = nd.gaussian_filter(im.mean(2), 1.2); lab = watershed(-ink, marks); c = nd.center_of_mass(np.ones_like(g), lab, np.arange(1, n + 1))
    return lab, np.array(c)
def cut(im, inside, sigma=5):
    """Máscara de `inside` siguiendo el contorno de cada hoja."""
    lab, c = cells(im, sigma); yy, xx = np.clip(c[:, 0].astype(int), 0, im.shape[0] - 1), np.clip(c[:, 1].astype(int), 0, im.shape[1] - 1)
    keep = np.concatenate([[False], inside[yy, xx]]); return nd.gaussian_filter(keep[lab].astype(np.float32), .8)
def over(base, top, mask, shadow=.45, drop=(16, -8), edge=.75):
    """Pone `top` encima con su sombra y su raya de tinta."""
    s = nd.gaussian_filter(nd.shift(mask, drop, order=1), 11); base = base * (1 - (1 - np.array([.50, .47, .56], np.float32)) * (shadow * s)[..., None] * 1.6 * (1 - mask[..., None]))
    ring = np.clip(nd.maximum_filter(mask, 5) - mask, 0, 1) * edge; base = base + (INK - base) * ring[..., None]
    return base + (top - base) * mask[..., None]

# ---------- Cielos ----------
def clouds(H, W, top, low, white, shade, seed, amount=9):
    """Cielo de acuarela con nubes redondas dibujadas a tinta suave."""
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]; im = np.array(top, np.float32) * (1 - y) + np.array(low, np.float32) * y; im = np.broadcast_to(im, (H, W, 3)).copy()
    r = np.random.default_rng(seed); grain = noise(H, W, 7, seed) * .012 + noise(H, W, 46, seed + 1) * .02; im += grain[..., None]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    for _ in range(amount):
        cx, cy, s = r.random() * W, (.1 + r.random() * .85) * H, (60 + r.random() * 95); f = np.full((H, W), 9., np.float32)
        for k in range(8):
            t = k / 7 * 2 - 1; q = s * (.62 - .34 * abs(t) + r.random() * .16); f = np.minimum(f, np.hypot(xx - cx - t * s * 1.7, (yy - cy + q * .35) * 1.12) - q)
        f = np.maximum(f, yy - cy - s * .12); a = smooth(1.5, -1.5, f); lit = smooth(s * .25, -s * .75, yy - cy + noise(H, W, 40, seed + 9) * 14)[..., None]
        body = np.array(shade, np.float32) * (1 - lit) + np.array(white, np.float32) * lit; ring = smooth(4.5, 1.5, np.abs(f)) * .34
        im += (body + grain[..., None] * 1.5 - im) * a[..., None]; im += (np.array(shade, np.float32) * .62 - im) * ring[..., None]
    return np.clip(im, 0, 1)
def hills(im, y0, colors, seed):
    H, W = im.shape[:2]; xx = np.arange(W, dtype=np.float32); r = np.random.default_rng(seed); yy = np.arange(H, dtype=np.float32)[:, None]; g = noise(H, W, 9, seed) * .022
    for i, c in enumerate(colors):
        line = y0 + i * 62 + sum(math.sqrt(1 / (k + 1)) * (34 - i * 5) * np.sin(xx / W * 6.283 * (k + 1.3) * 1.2 + r.random() * 6.28) for k in range(4)); a = smooth(-1.2, 1.2, yy - line[None, :]); ring = smooth(3.2, 1., np.abs(yy - line[None, :])) * .55
        im = im + (np.array(c, np.float32) + g[..., None] - im) * a[..., None]; im = im + (np.array(c, np.float32) * .55 - im) * ring[..., None]
    return np.clip(im, 0, 1)

# ---------- El plano en el dibujo ----------
FW, FH = 2355, 2944; CX, CY = FW * .5, FH * .5
def iso(x, z, side): return (CX + (x - z) * .70711 * U if side > 0 else CX + (x + z) * .70711 * U, CY + ((x + z) if side > 0 else (z - x)) * .70711 * TILT * U)
def ground(side):
    yy, xx = np.mgrid[0:FH, 0:FW].astype(np.float32); a = (xx - CX) / U / .70711; b = (yy - CY) / U / .70711 / TILT
    return ((a + b) / 2, (b - a) / 2) if side > 0 else ((a - b) / 2, (a + b) / 2)
def lawn(side, seed, grow=0.):
    """Distancia con signo al borde del claro: negativa dentro."""
    x, z = ground(side); q = (np.abs(x / (8.6 + grow)) ** 4 + np.abs((z - .6) / (10.6 + grow)) ** 4) ** .25 - 1; return (q * 9 + noise(FH, FW, 90, seed) * .5 + noise(FH, FW, 36, seed + 1) * .22).astype(np.float32)

SPEC = {
    'mistwood': dict(src='mistwood', flip=False, door=(310, 935), unit=92, side=1),
    'pearlcove': dict(src='pearlcove', flip=False, door=(800, 965), unit=97, side=-1),
    'starlitgrove': dict(src='starlitgrove', flip=False, door=(330, 990), unit=92, side=1),
    'dewmeadow': dict(src='starlitgrove', flip=True, door=(792, 990), unit=92, side=-1),
    'cloudisles': dict(src='pearlcove', flip=True, door=(322, 965), unit=97, side=1),
    'amberwood': dict(src='mistwood', flip=True, door=(812, 935), unit=92, side=-1),
    'snowlantern': dict(src='starlitgrove', flip=False, door=(330, 990), unit=92, side=1),
    'crystaloasis': dict(src='pearlcove', flip=False, door=(800, 965), unit=97, side=-1),
}

# ---------- Repintar las láminas ----------
SKY = {'starlitgrove': [[(395, 0), (1122, 0), (1122, 640), (1075, 600), (1000, 500), (948, 392), (905, 292), (842, 190), (765, 108), (700, 82), (560, 72), (480, 92), (400, 122), (330, 205), (200, 262), (60, 350), (0, 430), (0, 0)], [(672, 392), (668, 300), (690, 215), (740, 175), (800, 172), (862, 240), (905, 330), (918, 396)], [(257 + 62 * math.cos(a / 8 * math.pi), 473 + 88 * math.sin(a / 8 * math.pi)) for a in range(16)]],
       'pearlcove': [[(0, 0), (385, 0), (330, 32), (300, 45), (262, 78), (236, 112), (212, 152), (186, 184), (150, 222), (104, 246), (58, 274), (22, 306), (0, 330)], [(516, 322), (520, 262), (532, 214), (566, 196), (588, 156), (622, 136), (668, 130), (716, 146), (742, 168), (746, 196), (738, 236), (730, 322)]]}
def sky_of(name):
    """Lo que se ve por fuera y por las ventanas, sin ramas ni flores."""
    im = src(name); hs = rgb2hsv(im); shape = im.shape[:2]; parts = [poly(shape, q) for q in SKY[name]]; region = np.maximum.reduce(parts)
    if name == 'pearlcove':       # la ventana y el mar se cambian enteros, con rocas y todo; el borde lo marca la tinta de la cueva
        ink = nd.gaussian_filter(1 - im.mean(2), .8) > .72; near = nd.binary_dilation(region < .5, iterations=9); keep = (region > .5) & ~(near & (ink | nd.binary_dilation(ink, iterations=2)))
        return nd.gaussian_filter(nd.binary_opening(keep, iterations=2).astype(np.float32), .9)
    h, sat, v = hs[..., 0], hs[..., 1], hs[..., 2]; night = (h > .55) & (h < .95) & (sat > .22); dusk = ((h < .11) | (h > .9)) & (v > .62) & (sat > .22) & (sat < .75)
    a = nd.binary_closing(night | dusk, iterations=3) & (region > .5); lab, n = nd.label(a); size = nd.sum(a, lab, np.arange(n + 1)); a = size[lab] > 260
    holes = ~a & (region > .5); lab, n = nd.label(holes); size = nd.sum(holes, lab, np.arange(n + 1)); a |= holes & (size[lab] < 90)
    return nd.gaussian_filter(a.astype(np.float32), .9)

DAY = dict(top=(.55, .76, .80), low=(.93, .91, .78), white=(.99, .97, .91), shade=(.80, .84, .85))
def snowy(im, where, seed=5, cold=(.90, .94, .985)):
    """Nieve posada: aclara lo que ya era claro y deja la sombra azulada, con la tinta intacta."""
    l = im.mean(2); line = smooth(.16, .30, l); body = np.array(cold, np.float32) * (.70 + .34 * smooth(.2, .75, l))[..., None]; return im + (np.clip(body, 0, 1) - im) * (where * line)[..., None]
def greens(im): hs = rgb2hsv(im); return (smooth(.125, .155, hs[..., 0]) * (1 - smooth(.44, .5, hs[..., 0])) * smooth(.22, .34, hs[..., 1])).astype(np.float32)
def shards(im, spots, seed=2):
    """Racimos de cristal dibujados: caras planas, vetas y tinta."""
    r = np.random.default_rng(seed); H, W = im.shape[:2]; k = 3; top = Image.new('RGBA', (W * k, H * k), (0, 0, 0, 0)); d = ImageDraw.Draw(top); hues = [((150, 205, 206), (108, 168, 182), (205, 236, 226)), ((206, 170, 208), (164, 128, 178), (238, 214, 232)), ((238, 184, 170), (206, 142, 138), (250, 218, 200))]
    for x, y, s in spots:
        order = sorted([(-.55 + 1.1 * i / 4 + r.normal() * .05, (.55 + .45 * r.random()) * (1.25 - abs(i - 2) * .27)) for i in range(5)], key=lambda q: -q[1]); c = hues[r.integers(3)]
        for lean, tall in order:
            bx, by = x + lean * s * .75, y - abs(lean) * -s * .06; tx, ty = bx + lean * s * tall * .8, by - s * tall; w = s * .17; n = np.array([ty - by, bx - tx]); n = n / (np.hypot(*n) + 1e-6) * w; m = .74
            a, b = (bx - n[0], by - n[1]), (bx + n[0], by + n[1]); al, bl = (bx + (tx - bx) * m - n[0] * 1.1, by + (ty - by) * m - n[1] * 1.1), (bx + (tx - bx) * m + n[0] * 1.1, by + (ty - by) * m + n[1] * 1.1); mid0, mid1 = (bx + n[0] * .25, by + n[1] * .25), (bx + (tx - bx) * (m - .06) + n[0] * .25, by + (ty - by) * (m - .06) + n[1] * .25)
            K = lambda *q: [(u * k, v * k) for u, v in q]
            d.polygon(K(a, al, (tx, ty), bl, b), fill=c[0] + (255,)); d.polygon(K(mid0, mid1, bl, b), fill=c[1] + (255,)); d.polygon(K(al, (tx, ty), mid1), fill=c[2] + (255,)); d.polygon(K(mid1, (tx, ty), bl), fill=c[0] + (255,))
            d.line(K(a, al, (tx, ty), bl, b, a), fill=(86, 62, 66, 255), width=int(2.6 * k), joint='curve'); d.line(K(mid0, mid1, (tx, ty)), fill=(86, 62, 66, 150), width=int(1.3 * k)); d.line(K(al, mid1, bl), fill=(86, 62, 66, 150), width=int(1.3 * k))
    t = np.asarray(top.resize((W, H), Image.LANCZOS), np.float32) / 255; a = t[..., 3]; g = (noise(H, W, 5, seed) * .035)[..., None]
    s = nd.gaussian_filter(nd.shift(a, (7, 9), order=1), 6)[..., None] * .4; im = im * (1 - s * (1 - a[..., None])); return np.clip(im + (t[..., :3] + g - im) * a[..., None], 0, 1)
def leaves(im, amount, seed, ground):
    """Hojas caídas."""
    r = np.random.default_rng(seed); H, W = im.shape[:2]; k = 2; top = Image.new('RGBA', (W * k, H * k), (0, 0, 0, 0)); d = ImageDraw.Draw(top); tones = [(212, 128, 48), (196, 88, 46), (226, 172, 70), (170, 74, 44)]
    for _ in range(amount):
        x, y, a, s = r.random() * W, r.random() * H, r.random() * 6.28, 5 + r.random() * 5
        if not ground[int(y), int(x)]: continue
        pts = [(x + math.cos(a) * u * s + math.sin(a) * v * s, y + (math.sin(a) * u * s - math.cos(a) * v * s) * .62) for u, v in ((-1.2, 0), (-.5, .55), (.3, .5), (1.2, 0), (.3, -.5), (-.5, -.55))]; pts = [(u * k, v * k) for u, v in pts]
        d.polygon(pts, fill=tones[r.integers(4)] + (255,)); d.line(pts + pts[:1], fill=(92, 52, 34, 235), width=2); d.line([pts[0], pts[3]], fill=(92, 52, 34, 160), width=1)
    t = np.asarray(top.resize((W, H), Image.LANCZOS), np.float32) / 255; return im + (t[..., :3] - im) * t[..., 3:]

def painted(biome):
    """La lámina del hogar con el color de su bioma, todavía sin recortar."""
    spec = SPEC[biome]; im = src(spec['src']).copy(); H, W = im.shape[:2]; yy = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
    if biome == 'amberwood':
        n = noise(H, W, 60, 4) * .5 + .5; g = greens(im); hs = rgb2hsv(im); turf = smooth(1060, 1110, yy); leaf = hs.copy(); leaf[..., 0] = np.where(turf > .5, .105 + .02 * n, .035 + .085 * n); leaf[..., 1] = np.clip(hs[..., 1] * 1.02 + .02, 0, 1); leaf[..., 2] = np.clip(hs[..., 2] * 1.05 + .03, 0, 1)
        im = im + (hsv2rgb(leaf) - im) * g[..., None]; im = tone(im, [((-.02, .1), .3, .045, .88, .93, 0)], 1 - g); im = leaves(im, 260, 8, yy > 1130)
    if biome == 'dewmeadow':
        sky = sky_of('starlitgrove'); day = hills(clouds(H, W, **DAY, seed=4, amount=9), 330, [(.62, .76, .62), (.60, .72, .42), (.66, .75, .36)], 3)
        im = tone(im, [((.62, .9), .2, .945, .72, 1.12, .06), (GREEN, .2, .23, 1.0, 1.12, .05), ((-.02, .12), .25, .085, .82, 1.10, .04)]); lift = smooth(960, 1150, yy) * .5 + smooth(420, 120, yy) * .35; im = im + (np.clip(im, 0, 1) ** .72 - im) * lift[..., None]
        im = im + (day - im) * sky[..., None]
    if biome == 'snowlantern':
        sky = sky_of('starlitgrove'); g = greens(im); out = smooth(980, 1060, yy) * poly((H, W), [(0, 940), (235, 1010), (245, 1080), (372, 1140), (430, 1240), (560, 1270), (900, 1255), (1080, 1090), (1122, 960), (1122, 1402), (0, 1402)], 3)
        base = tone(im, [((-.02, .13), .25, .062, .74, .95, .02)]); base = snowy(base, np.clip(g * (1 - sky) + out * .82, 0, 1)); north = weave_night(H, W, 7); north = hills(north, 340, [(.56, .66, .80), (.68, .77, .88), (.82, .88, .95)], 6); im = base + (north - base) * sky[..., None]
    if biome == 'cloudisles':
        sky = sky_of('pearlcove'); hs = rgb2hsv(im); wet = ((hs[..., 0] > .40) & (hs[..., 0] < .62) & (hs[..., 1] > .10)).astype(np.float32); shore = poly((H, W), [(0, 1215), (120, 1228), (170, 1300), (380, 1330), (560, 1402), (0, 1402)], 5); day = clouds(H, W, (.60, .74, .90), (.98, .88, .87), (1., .98, .97), (.85, .82, .92), 11, 12)
        im = tone(im, [((-.02, .13), .06, .93, .34, 1.04, .05), (GREEN, .2, .36, .55, 1.12, .05)], 1 - sky); im = im + (day - im) * np.clip(sky + shore, 0, 1)[..., None]
    if biome == 'crystaloasis':
        im = tone(im, [((-.02, .13), .1, .038, 1.22, .97, .0), (GREEN, .2, .30, .95, .92, 0), ((.4, .62), .1, .47, 1.1, 1.05, 0)]); im = shards(im, [(60, 1180, 120), (1060, 1330, 130), (668, 1300, 84), (300, 1236, 60), (52, 690, 70), (1040, 900, 74), (1010, 130, 78)], 3)
    return np.clip(im, 0, 1)
def weave_night(H, W, seed):
    """Noche de nieve: el mismo cielo de estrellas con aurora."""
    im = cloth('noche', H, W, seed); im = tone(im, [((.55, .9), .1, .60, .85, 1.02, .02)]); xx = np.arange(W, dtype=np.float32); yy = np.arange(H, dtype=np.float32)[:, None]
    for i, c in enumerate([(.45, .88, .74), (.55, .72, .95)]):
        line = H * (.10 + .10 * i) + 26 * np.sin(xx / 150 + i * 2) + 18 * np.sin(xx / 61 + i); a = smooth(-60, 8, yy - line) * smooth(170, 0, yy - line) * (.75 + .25 * np.sin(xx / 13 + 3 * np.sin(xx / 47))); im = im + (np.array(c, np.float32) - im) * (a * .55)[..., None]
    return np.clip(im, 0, 1)

# ---------- El campo ----------
def meadow(biome, H, W, seed=3):
    """El suelo que se pisa."""
    if biome in ('pearlcove', 'crystaloasis'): im = cloth('arena', H, W, seed); return tone(im, [(WOOD, .1, .038, 1.18, .96, 0)]) if biome == 'crystaloasis' else im
    im = cloth('cesped', H, W, seed)
    if biome == 'starlitgrove': return tone(im, [(ALL, 0, .27, .62, .62, 0)])
    if biome == 'dewmeadow': return tone(im, [(ALL, 0, .20, .80, 1.02, .02)])
    if biome == 'amberwood': return leaves(tone(im, [(ALL, 0, .112, .92, 1.0, 0)]), 900, 9, np.ones((H, W), bool))
    if biome == 'snowlantern': l = im.mean(2, keepdims=True); return np.clip(np.array([.90, .94, .985], np.float32) * (.80 + .36 * smooth(.25, .62, l)), 0, 1)
    if biome == 'cloudisles': return tone(im, [(ALL, 0, .40, .34, 1.12, .07)])
    return im
def border(biome, H, W, seed=5):
    """Lo que cierra el claro."""
    if biome == 'mistwood': return cloth('hoja', H, W, seed) * .86
    if biome == 'amberwood': im = cloth('hoja', H, W, seed); n = noise(H, W, 70, 6) * .5 + .5; hs = rgb2hsv(im); hs[..., 0] = .03 + .09 * n; hs[..., 2] = np.clip(hs[..., 2] * 1.0, 0, 1); return hsv2rgb(hs).astype(np.float32)
    im = cloth('seto', H, W, seed)
    if biome == 'dewmeadow': return tone(im, [((.62, .9), .2, .945, .75, 1.15, .07), (GREEN, .2, .23, 1., 1.22, .07), (ALL, 0, None, 1, 1.12, .03)])
    if biome == 'snowlantern': return snowy(tone(im, [((.62, .9), .2, .62, .45, 1.1, .05)]), np.clip(greens(im) + .55, 0, 1))
    if biome == 'cloudisles': return tone(im, [((.62, .9), .2, .90, .5, 1.2, .1), (GREEN, .2, .40, .45, 1.3, .12), (WOOD, .05, .75, .4, 1.3, .12)])
    if biome == 'crystaloasis': return tone(im, [((.62, .9), .2, .97, .9, 1.12, .04), (GREEN, .2, .32, .9, 1.05, .02), (WOOD, .05, .04, 1.4, 1.2, .04)])
    if biome == 'pearlcove': return tone(im, [((.62, .9), .2, .02, .85, 1.18, .05), (GREEN, .2, .21, .95, 1.2, .04), (WOOD, .05, .08, .9, 1.3, .06)])
    return im
def beyond(biome, H, W):
    """Lo que se ve a lo lejos, por encima del seto."""
    if biome in ('mistwood', 'amberwood'): return None
    if biome in ('pearlcove', 'crystaloasis'): im = cloth('mar', H, W, 8); return tone(im, [((.4, .62), .1, .47, 1.1, 1.05, 0)]) if biome == 'crystaloasis' else im
    if biome == 'dewmeadow': return hills(clouds(H, W, **DAY, seed=14, amount=30), H * .315, [(.62, .76, .62), (.60, .72, .42), (.66, .75, .36)], 5)
    if biome == 'cloudisles': return clouds(H, W, (.56, .71, .89), (.98, .88, .87), (1., .98, .97), (.85, .82, .92), 15, 60)
    if biome == 'snowlantern': return hills(weave_night(H, W, 9), H * .315, [(.56, .66, .80), (.68, .77, .88), (.82, .88, .95)], 7)
    sky = cloth('noche', H, W, 9); y = np.arange(H, dtype=np.float32)[:, None, None] / H; glow = smooth(.05, .32, y); sky = sky * (1 - .55 * glow) + np.array([.66, .45, .62], np.float32) * .55 * glow; late = smooth(.22, .335, y); sky = sky * (1 - .7 * late) + np.array([.95, .66, .55], np.float32) * .7 * late
    return hills(sky, H * .315, [(.33, .33, .58), (.24, .29, .47), (.17, .24, .34)], 8)

CROWN = {'mistwood': (100, 178), 'amberwood': (100, 178)}
def crowns(im, hem, spots, sigma, dark=None):
    """Copas y arbustos: racimos redondos de hojas, de atrás adelante, cada uno con su luz, su sombra y su raya."""
    lab, c = cells(hem, sigma); H, W = im.shape[:2]; im = im.copy()
    for x, y, r in sorted(spots, key=lambda q: q[1]):
        x0, x1, y0, y1 = [int(v) for v in (max(0, x - r * 1.5), min(W, x + r * 1.5), max(0, y - r * 1.4), min(H, y + r * 1.5))]
        if x1 - x0 < 20 or y1 - y0 < 20: continue
        l = lab[y0:y1, x0:x1]; ids = np.unique(l); q = c[ids - 1]; a = np.arctan2(q[:, 0] - y, q[:, 1] - x); keep = np.hypot((q[:, 1] - x), (q[:, 0] - y) * 1.12) < r * (.86 + .13 * np.sin(a * 5 + x) + .07 * np.sin(a * 9 + y))
        table = np.zeros(ids.max() + 1, np.float32); table[ids[keep]] = 1; m = nd.gaussian_filter(table[l], .8); yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        lit = 1.04 - .34 * smooth(-.75, 1.0, ((yy - y) * .85 + (xx - x) * .35) / r) - (.0 if dark is None else dark(x, y)); im[y0:y1, x0:x1] = over(im[y0:y1, x0:x1], hem[y0:y1, x0:x1] * lit[..., None], m, .55, (r * .16, r * .05))
    return np.clip(im, 0, 1)
def spread(seed, rmin, rmax, ok, tries=2600, pack=.72):
    """Reparte copas donde `ok(x, y)` diga cuánto caben (0 a 1)."""
    r = np.random.default_rng(seed); out = []
    for _ in range(tries):
        x, y, s = r.random() * (FW + 200) - 100, r.random() * (FH + 200) - 100, rmin + (rmax - rmin) * r.random(); k = ok(x, y, s)
        if r.random() < k and all((x - a) ** 2 + ((y - b) * 1.25) ** 2 > ((s + t) * pack) ** 2 for a, b, t in out): out.append((x, y, s))
    return out

def glade(a, b, mid, seed):
    """El claro del prado, visto de frente: metros hasta su borde, negativos dentro. Medidas en puntos de la lámina ya reducida (2048 × 2560)."""
    k = FW / 2048; yy, xx = np.mgrid[0:FH, 0:FW].astype(np.float32); q = (np.abs((xx / k - 1024) / a) ** 3.2 + np.abs((yy / k - mid) / b) ** 3.2) ** (1 / 3.2) - 1
    return (q * b * k / U + noise(FH, FW, 90, seed) * .5 + noise(FH, FW, 36, seed + 1) * .22).astype(np.float32)
def field(biome, yard=False):
    """El campo que rodea la casa; con `yard`, el del prado, con el claro donde se pisa y el horizonte más atrás."""
    spec = SPEC[biome]; side = spec['side']; d = glade(960, 500, 1050, 21) if yard else lawn(side, 21); sky = CY - 5.0 * U if not yard else 415 * FW / 2048; im = meadow(biome, FH, FW); hem = border(biome, FH, FW); at = lambda e, x, y: float(e[int(min(FH - 1, max(0, y))), int(min(FW - 1, max(0, x)))]); wood = spec['src'] == 'mistwood'
    coast = biome in ('pearlcove', 'crystaloasis', 'cloudisles')
    if not coast: im = im * (1 - .16 * smooth(.2, 2.5, d))[..., None]
    if biome not in ('mistwood', 'amberwood') and not coast:      # cielo por encima del seto, con el horizonte detrás de la casa
        line = sky + noise(FH, FW, 200, 31)[:1] * 40; k = smooth(1.5, -1.5, np.arange(FH, dtype=np.float32)[:, None] - line); far = np.roll(beyond(biome, FH, FW), int(sky - CY + 5.0 * U), 0); ring = np.exp(-((np.arange(FH, dtype=np.float32)[:, None] - line) / 2.4) ** 2); im = im + (far - im) * k[..., None]; im = im + (INK - im) * (ring * .5)[..., None]
        hem_y = sky - .4 * U
        spots = spread(4, 62, 128, lambda x, y, s: 0 if at(d, x, y) < s / U * .95 or y < hem_y + s * .1 else 1 if y < hem_y + 190 else max(.10, 1 - max(0, at(d, x, y) - 2.2) * .5), pack=.66)
        im = crowns(im, hem, spots, 5)
    elif coast:
        far = beyond(biome, FH, FW); e = glade(1290, 790, 1080, 21) if yard else lawn(side, 21, 1.3); r = np.random.default_rng(6); yy, xx = np.mgrid[0:FH, 0:FW].astype(np.float32)
        for x, y, s in ((.12, .78, 120), (.86, .86, 150), (.10, .13, 130), (.62, .95, 100), (.93, .10, 110), (.40, .06, 90)): e = np.minimum(e, (np.hypot(xx - x * FW, (yy - y * FH) * 1.7) - s) / U + noise(FH, FW, 60, int(s)) * .22)
        sea = smooth(-.03, .03, e); wet = smooth(-1.0, -.1, e) * (1 - sea); n1, n2 = noise(FH, FW, 24, 5), noise(FH, FW, 24, 6); foam = np.exp(-((e - .06) / .10) ** 2) + .6 * np.exp(-((e - .55 - n1 * .16) / .05) ** 2) + .35 * np.exp(-((e - 1.15 - n2 * .2) / .045) ** 2)
        if biome != 'cloudisles': im = im * (1 - wet * .16)[..., None]; far = far * (1 - .20 * smooth(.5, 5, e))[..., None] + .05 * (1 - smooth(0, 1.6, e))[..., None]
        else: ring = np.exp(-((e - .02) / .03) ** 2)
        im = im + (far - im) * sea[..., None]; im = im + (np.array([.98, .97, .93], np.float32) - im) * np.clip(foam, 0, 1)[..., None] * (.85 if biome != 'cloudisles' else .95)
        spots = spread(4, 50, 104, lambda x, y, s: 0 if at(d, x, y) < s / U * .9 or at(e, x, y) > -.1 else .55, pack=.7); im = crowns(im, hem, spots, 5)
    else:
        spots = spread(4, *CROWN[biome], lambda x, y, s: 0 if at(d, x, y) < s / U * .9 else 1 if at(d, x, y) < 5 else .55, pack=.60); im = crowns(im, hem, spots, 6, lambda x, y: .16 * float(smooth(1.5, 6, at(d, x, y))))
    if biome == 'crystaloasis': im = shards(im, [(x, y + s * .6, s * .9) for x, y, s in spots[::4]], 5)
    return np.clip(im, 0, 1)

def home(biome):
    """La lámina recortada por la silueta de la casa, con su raya de tinta y el pie deshecho en el suelo."""
    spec = SPEC[biome]; im = painted(biome); H, W = im.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); base = spec['src']; hem = border(biome, H, W, 12); w1, w2, w3 = noise(H, W, 90, 2), noise(H, W, 34, 3), noise(H, W, 60, 7)
    foot = smooth(H - 6, H - 120, yy + w3 * 40); rim = 14 + w1 * 9 + w2 * 5; side = np.minimum(xx, W - 1 - xx); solid = smooth(-1, 1, side - rim)
    corner = lambda r, left=True, right=True: smooth(-1, 1, r + w2 * 5 - np.hypot(np.maximum(0, (r + rim - xx) if left else 0) + np.maximum(0, (xx - (W - rim - r)) if right else 0), np.maximum(0, r + 12 - yy)))
    if base == 'mistwood':
        solid *= smooth(-1, 1, yy - 10 - w2 * 6) * corner(190); low = smooth(1120, 1200, yy + w3 * 30); a = solid * (1 - low) + smooth(0, 90, side) * low * foot; ringed = solid * (1 - low)
        lab, c = cells(hem, 6); edge = (side < 40 + 90 * np.maximum(0, w1) * smooth(620, 200, yy)) & (yy < 560 + 140 * w1) | (yy < 30 + 26 * np.maximum(0, w1))
        deco = edge & (side > 14) & (yy > 12)
    elif base == 'pearlcove':
        outer = poly((H, W), SKY[base][0], 1); solid *= smooth(-1, 1, yy - 10 - w2 * 6) * (1 - outer) * corner(330, False); low = smooth(1090, 1170, yy + w3 * 30 + np.minimum(0, xx - 230) * -.4); a = solid * (1 - low) + smooth(0, 110, side) * low * foot; ringed = solid * (1 - low)
        deco = (side < 60 * np.maximum(0, w1) + 24) & (side > 10) & (xx > 600) & (yy > 60) & (yy < 980)
    else:
        outer = poly((H, W), SKY[base][0]); sky = sky_of(base) * outer; branch = poly((H, W), [(0, 0), (650, 0), (650, 60), (470, 84), (380, 120), (320, 190), (190, 230), (120, 262), (60, 330), (0, 400)], 1); out = np.clip(outer - branch * 0, 0, 1)
        gone = np.clip(outer, 0, 1); leaf = greens(src(base)) * outer * (1 - branch); solid = np.maximum(solid * (1 - gone), nd.gaussian_filter((nd.binary_opening(leaf > .5, iterations=2)).astype(np.float32), .8) * smooth(0, 10, side))
        low = smooth(1180, 1270, yy + w3 * 30 + np.where(xx > 380, -np.minimum(90, np.abs(xx - 760) * .0), 60)); a = solid * (1 - low) + smooth(0, 110, side) * low * foot; ringed = solid * (1 - low); deco = (side < 34 + 70 * np.maximum(0, w1)) & (side > 10) & (yy > 860) & (yy < 1230)
    ring = np.clip(ringed - nd.minimum_filter(ringed, 7), 0, 1) * smooth(H - 330, H - 400, yy); im = im + (INK - im) * (ring * .85)[..., None]
    m = cut(hem, deco, 6 if base == 'mistwood' else 5); im = over(im, hem, m, .3); a = np.maximum(a, m)
    if spec['flip']: im, a = im[:, ::-1], a[:, ::-1]
    return np.dstack([np.clip(im, 0, 1), np.clip(a, 0, 1)])

def save(a, path, size=None, q=84):
    os.makedirs(os.path.dirname(path), exist_ok=True); im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); im = im.resize(size, Image.LANCZOS) if size else im; im.save(path, 'WEBP', quality=q, method=5)
if __name__ == '__main__':
    for b in sys.argv[1:] or SPEC:
        save(home(b), f'{OUT}home_{b}.webp', q=88); save(field(b), f'{OUT}field_{b}.webp', (2048, 2560), 80); print(b, flush=True)
