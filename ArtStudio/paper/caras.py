"""Las doce criaturas de Codex, listas para moverse: copia de cada lámina y una hoja con sus ojos y bocas en ocho gestos.
Uso: python caras.py   Deja en Art/paper: pet_<forma>.webp, cara_<forma>.webp y criaturas.json"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); SRC = ROOT + '/ArtDirectionV4/assets/creatures/'; OUT = ROOT + '/Art/paper/'
# Centro de cada ojo y de la boca en la lámina original: (ojo del fondo, ojo de delante, boca).
FACES = {'brumin': ((33, 131), (93.5, 136.5), (58, 148)), 'hojuelo': ((73, 108), (125, 112.5), (94, 124.5)), 'helechin': ((62, 115), (116, 121), (83, 133)), 'brumel': ((62, 93), (109.5, 97), (80.5, 108)),
         'nacarin': ((56, 79), (119, 84), (83, 96)), 'burbujel': ((60.5, 81), (119.5, 86), (85, 98)), 'espumela': ((64, 81), (119, 86), (86, 98)), 'nacaro': ((73.5, 85.5), (126.5, 89), (95, 101)),
         'lucin': ((47, 102), (101, 106), (70, 118)), 'chispin': ((56, 98), (106.5, 101.5), (76, 113)), 'cometin': ((120, 100), (166, 105), (137, 114)), 'luminza': ((129.5, 107), (175, 110), (147.5, 122))}
FOOT = {'chispin': .80, 'cometin': .80, 'luminza': .80}
EYES = ['open', 'closed', 'happy', 'sad', 'sparkle', 'half', 'wide', 'dizzy']; MOUTHS = ['smile', 'open', 'chew', 'small', 'sad', 'wavy', 'flat', 'yawn']
CELL, K, SS = 80, 2, 4       # lado de cada casilla, aumento sobre la lámina y sobremuestreo del trazo
INK, WINE, TONGUE = (74, 44, 36, 255), (140, 62, 58, 255), (232, 140, 128, 255)

def crop(a, cx, cy, h):
    """Recorte cuadrado de lado 2h alrededor de un punto, a CELL píxeles."""
    im = Image.fromarray(a); return im.transform((CELL, CELL), Image.AFFINE, (2 * h / CELL, 0, cx - h, 0, 2 * h / CELL, cy - h), Image.BICUBIC)
def draw(fn):
    im = Image.new('RGBA', (CELL * SS, CELL * SS), (0, 0, 0, 0)); fn(ImageDraw.Draw(im)); return im.resize((CELL, CELL), Image.LANCZOS)
P = lambda pts: [((x + 1) / 2 * CELL * SS, (y + 1) / 2 * CELL * SS) for x, y in pts]
def stroke(d, pts, w, color=INK):
    q = P(pts); r = w * CELL * SS / 4; d.line(q, fill=color, width=int(r * 2), joint='curve')
    for x, y in (q[0], q[-1]): d.ellipse((x - r, y - r, x + r, y + r), fill=color)
arc = lambda y, bend, wide: [(wide * math.sin(t / 12 * math.pi - math.pi / 2), y + bend * math.cos(t / 12 * math.pi - math.pi / 2) ** 1) for t in range(13)]

def eyes(orig, bare, ex, ey, way):
    """`ex`, `ey`: lo que ocupa el ojo dentro de la casilla (de 0 a 1)."""
    out = []
    lid = lambda cut, tilt=0.: draw(lambda d: stroke(d, [(x * ex * 1.25, cut + tilt * x - .16 * ey * math.cos(x * 1.5)) for x in np.linspace(-1, 1, 9)], .09))
    def half(cut, tilt=0.):      # el párpado baja: por encima, piel; debajo, el ojo
        m = Image.new('L', (CELL, CELL), 0); ImageDraw.Draw(m).polygon([(0, 0), (CELL, 0)] + [((x + 1) / 2 * CELL, (cut + tilt * x / max(ex, .1) - .16 * ey * math.cos(x / ex * 1.4) + 1) / 2 * CELL) if abs(x) <= ex * 1.3 else ((x + 1) / 2 * CELL, (cut + 1) / 2 * CELL) for x in np.linspace(1, -1, 25)], fill=255); im = orig.copy(); im.paste(bare, (0, 0), m); im.alpha_composite(lid(cut, tilt)); return im
    def scaled(k):
        im = bare.copy(); s = int(CELL * k); big = orig.resize((s, s), Image.BICUBIC); m = Image.new('L', (s, s), 0); q = s / 2; ImageDraw.Draw(m).ellipse((q - ex * s / 2 * 1.12, q - ey * s / 2 * 1.10, q + ex * s / 2 * 1.12, q + ey * s / 2 * 1.10), fill=255); im.paste(big, (CELL // 2 - s // 2, CELL // 2 - s // 2), m); return im
    add = lambda fn, base=None: (lambda im: (im.alpha_composite(draw(fn)), im)[1])((base or bare).copy())
    def star(d, x, y, r): d.polygon(P([(x + math.sin(i * math.pi / 4) * (r * .34 if i % 2 else r), y - math.cos(i * math.pi / 4) * (r * .34 if i % 2 else r)) for i in range(8)]), fill=(255, 250, 235, 255))
    out.append(orig); out.append(add(lambda d: stroke(d, arc(.05 * ey, .42 * ey, ex * 1.15), .125))); out.append(add(lambda d: stroke(d, arc(.32 * ey, -.72 * ey, ex * 1.15), .135)))
    sad = half(-.40 * ey, .26 * way); sad.alpha_composite(draw(lambda d: (d.ellipse((*P([(-ex * .62, ey * .42)])[0], *P([(ex * .62, ey * .92)])[0]), fill=(190, 222, 232, 205))))); out.append(sad)
    out.append(add(lambda d: (star(d, ex * .34, ey * .28, .30 * ey), star(d, -ex * .34, ey * .58, .17 * ey)), orig)); out.append(half(-.02)); out.append(scaled(1.12))
    out.append(add(lambda d: stroke(d, [(math.cos(a) * a * .075 * ey / .5 * .5, math.sin(a) * a * .075 * ey / .5 * .5) for a in np.arange(0, 13, .3)], .085)))
    return out
def mouths(orig, bare):
    out = []; add = lambda fn: (lambda im: (im.alpha_composite(draw(fn)), im)[1])(bare.copy())
    def lip(d, w, h, y=-.12):
        pts = [(w * math.cos(a), y + (h * math.sin(a) if math.sin(a) > 0 else h * .10 * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 40)]; q = P(pts); d.polygon(q, fill=WINE); c = P([(-w * .62, y + h * .52), (w * .62, y + h * 1.25)]); mask = Image.new('L', (CELL * SS, CELL * SS), 0); ImageDraw.Draw(mask).polygon(q, fill=255)
        t = Image.new('RGBA', mask.size, (0, 0, 0, 0)); ImageDraw.Draw(t).ellipse((*c[0], *c[1]), fill=TONGUE); d._image.paste(t, (0, 0), Image.composite(t.getchannel('A'), Image.new('L', mask.size, 0), mask)); stroke(d, pts, .085)
    out.append(orig); out.append(add(lambda d: lip(d, .36, .50))); out.append(add(lambda d: lip(d, .22, .20, -.02))); out.append(add(lambda d: lip(d, .12, .18, -.04)))
    out.append(add(lambda d: stroke(d, arc(.20, -.34, .34), .085))); out.append(add(lambda d: stroke(d, [(x, .04 + .09 * math.sin(x * 13)) for x in np.linspace(-.42, .42, 24)], .08))); out.append(add(lambda d: stroke(d, [(-.24, .04), (.24, .04)], .085))); out.append(add(lambda d: lip(d, .28, .62, -.22)))
    return out

if __name__ == '__main__':
    meta = {}
    for name, spots in FACES.items():
        im = Image.open(SRC + name + '.webp').convert('RGBA'); a = np.asarray(im).copy(); H, W = a.shape[:2]; rgb = a[..., :3].astype(np.float32) / 255; yy, xx = np.mgrid[0:H, 0:W]
        dark = (rgb.max(2) < .52); lab, _ = nd.label(dark); sizes = []; hole = np.zeros((H, W), bool); eyesbox = []
        for i, (cx, cy) in enumerate(spots):
            rx, ry = (15, 17) if i < 2 else (17, 9); near = (np.abs(xx - cx) < rx) & (np.abs(yy - cy) < ry); ids = np.unique(lab[near & (np.hypot((xx - cx) / (.55 if i < 2 else 1), (yy - cy)) < 9)]); ids = ids[ids > 0]; m = np.isin(lab, ids) & near; m = nd.binary_fill_holes(m)
            ys, xs = np.nonzero(m); c = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2); eyesbox.append((c, (xs.max() - xs.min()) / 2 + 1, (ys.max() - ys.min()) / 2 + 1)); hole |= nd.binary_dilation(m, iterations=3)
        bare = a.copy(); y0, y1, x0, x1 = [int(v) for v in (min(q[0][1] for q in eyesbox) - 26, max(q[0][1] for q in eyesbox) + 22, max(0, min(q[0][0] for q in eyesbox) - 24), max(q[0][0] for q in eyesbox) + 26)]; y0 = max(0, y0)
        r = rgb[y0:y1, x0:x1]; skin = (r.min(2) > .60) & ~hole[y0:y1, x0:x1]; soft_ = nd.gaussian_filter(skin.astype(np.float32), 6) + 1e-4; fill = np.where(hole[y0:y1, x0:x1, None], np.dstack([nd.gaussian_filter(r[..., q] * skin, 6) / soft_ for q in range(3)]), r); grain = nd.gaussian_filter(np.random.default_rng(3).normal(size=(y1 - y0, x1 - x0)), .8) * .035; fill = np.clip(fill + grain[..., None] * hole[y0:y1, x0:x1, None], 0, 1); bare[y0:y1, x0:x1, :3] = (fill * 255).astype(np.uint8)
        he = max(eyesbox[0][2], eyesbox[1][2]) * 1.45; hm = 15 * eyesbox[1][2] / 12.5; sheet = Image.new('RGBA', (CELL * 8, CELL * 3)); boxes = []
        for row, ((c, rx, ry), h) in enumerate(zip(eyesbox, (he, he, hm))):
            o, b = crop(a, *c, h), crop(bare, *c, h); faces = eyes(o, b, rx / h, ry / h, -1 if row == 0 else 1) if row < 2 else mouths(o, b); m = Image.new('L', (CELL * 4, CELL * 4), 0); ImageDraw.Draw(m).ellipse((10, 10, CELL * 4 - 11, CELL * 4 - 11), fill=255); soft = np.asarray(m.resize((CELL, CELL), Image.LANCZOS), np.float32) / 255; soft = nd.gaussian_filter(soft, 2.2)
            for k, f in enumerate(faces): q = np.asarray(f).copy(); q[..., 3] = (np.minimum(q[..., 3] / 255, soft) * 255).astype(np.uint8); sheet.paste(Image.fromarray(q), (CELL * k, CELL * row))
            boxes.append([round(v, 4) for v in (c[0] / W, 1 - c[1] / H, h / W, h / H)])
        im.save(f'{OUT}pet_{name}.webp', 'WEBP', quality=94, method=6, exact=True); sheet.save(f'{OUT}cara_{name}.webp', 'WEBP', quality=90, method=6, exact=True)
        al = a[..., 3] > 128; ys, xs = np.nonzero(al); low = ys.max(); feet = xs[ys > low - H * .06]; meta[name] = dict(size=[W, H], face=boxes, foot=FOOT.get(name, round((low + 1) / H, 4)), mid=round(float(np.median(xs[ys > H * .55])) / W, 4))
    json.dump(meta, open(OUT + 'criaturas.json', 'w'), separators=(',', ':'))
    o = Image.new('RGB', (CELL * 16, CELL * 18), (244, 231, 199))
    for i, n in enumerate(FACES): q = Image.open(f'{OUT}cara_{n}.webp'); o.paste(q, (CELL * 8 * (i % 2), CELL * 3 * (i // 2)), q)
    if os.environ.get('HOJA'): o.save(os.environ['HOJA'])
