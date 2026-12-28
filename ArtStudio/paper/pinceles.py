"""Pinceles y piezas sueltas de papel a partir de las láminas de Codex.
Uso: python pinceles.py   Deja en Art/paper: pincel_a.webp y pincel_b.webp (texturas que visten muebles y objetos) y huevo.webp."""
import math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from laminas import ROOT, OUT, INK, src, box, noise, smooth, cloth
from tejer import weave
N = 512; FUR = ROOT + '/ArtDirectionV4/assets/furniture/'

def art(name): im = np.asarray(Image.open(FUR + name + '.webp').convert('RGBA'), np.float32) / 255; return im[..., :3], im[..., 3] > .98
def tile(im, m=44):
    """Cierra el paño sobre sí mismo: los bordes que sobran se funden con los de enfrente."""
    k = smooth(0, m, np.arange(m, dtype=np.float32)); out = im[:N, :N].copy(); w = k[None, :, None]; out[:, :m] = im[:N, :m] * w + im[:N, N:N + m] * (1 - w); full = im[:N + m, :N].copy(); full[:, :m] = im[:N + m, :m] * w + im[:N + m, N:N + m] * (1 - w); w = k[:, None, None]; out[:m] = full[:m] * w + full[N:N + m] * (1 - w); return out
def grey(im, spread=.17, flat=60):
    """Solo la pincelada: sin color ni manchas grandes, con el gris medio en .5."""
    l = im @ np.array([.32, .56, .12], np.float32); l = l - nd.gaussian_filter(l, flat, mode='wrap'); return np.clip(.5 + l / (l.std() + 1e-5) * spread, 0, 1)
def brushes():
    m, p, s = src('mistwood'), src('pearlcove'), src('starlitgrove'); M = N + 44; bed, ok = art('bed'); trunk, ok2 = art('sideboard')
    turned = np.asarray(Image.fromarray((m[640:1120, 180:940] * 255).astype(np.uint8)).rotate(-29.4, Image.BICUBIC), np.float32) / 255; h, w = turned.shape[:2]
    wood = weave(turned, box(turned, (w // 2 - 190, h // 2 - 110, w // 2 + 190, h // 2 + 110)), M, M, 80, 28, seed=4); plain = weave(s, box(s, (400, 330, 560, 560)), M, M, 60, 22, seed=6)
    yy, xx = np.mgrid[0:M, 0:M].astype(np.float32); bend = noise(M, M, 60, 3) * 2.2; knit = weave(s, box(s, (400, 330, 560, 560)), M, M, 34, 12, seed=15) * (1 + .055 * np.sin((yy + bend + 3 * np.abs((xx / 16) % 1 - .5) * 8) * math.pi / 8) + .03 * np.sin(xx * math.pi / 8))[..., None]
    sand = box(p, (440, 1290, 640, 1390)); lp = p @ np.array([.32, .56, .12], np.float32); calm = lambda a: a & (nd.maximum_filter(np.abs(lp - nd.median_filter(lp, 25)), 5) < .16)
    soil = weave(p, calm(sand | box(p, (430, 1255, 640, 1300))), M, M, 34, 12, seed=7); rock = weave(p, calm(box(p, (380, 1090, 560, 1220), (120, 30, 300, 100), (640, 560, 760, 640))), M, M, 34, 12, seed=8); slab = weave(p, box(p, (330, 640, 640, 860)), M, M, 90, 30, seed=9)
    a = np.dstack([grey(tile(wood), .20), grey(tile(knit), .20), grey(tile(plain), .17)]); b = np.dstack([grey(tile(soil), .20), grey(tile(rock), .20), grey(tile(slab), .19)])
    for name, im in (('a', a), ('b', b)): Image.fromarray((im * 255).astype(np.uint8)).save(f'{OUT}pincel_{name}.webp', 'WEBP', quality=88, method=6)

def egg():
    """Seis casillas de 256×320: entero, tres grietas, y la cáscara partida (arriba y abajo)."""
    W, H, K = 256, 320, 3; s = src('starlitgrove'); base = weave(s, box(s, (400, 330, 560, 560)), H * K // 2, W * K // 2, 60, 22, seed=11); base = np.asarray(Image.fromarray((base * 255).astype(np.uint8)).resize((W * K, H * K), Image.LANCZOS), np.float32) / 255
    base = .5 + (base - base.mean((0, 1))) * 1.2; yy, xx = np.mgrid[0:H * K, 0:W * K].astype(np.float32); x, y = (xx - W * K / 2) / (96 * K), (yy - 176 * K) / (128 * K); r = np.hypot(x * (1 + .20 * np.clip(-y, 0, 1)), y); wob = noise(H * K, W * K, 90, 3) * .012; solid = smooth(1.0 + .012, 1.0 - .012, r + wob)
    col = np.array([.955, .885, .745], np.float32) * (1 + (base - .5) * .55); shade = smooth(-.35, .95, x * .62 + y * .70 + noise(H * K, W * K, 60, 5) * .06); col = col * (1 - shade[..., None] * np.array([.18, .27, .34], np.float32)); col = col + np.array([.035, .035, .03], np.float32) * smooth(.62, .1, np.hypot(x + .32, y + .42))[..., None]
    g = np.random.default_rng(8); cloths = [(.61, .66, .40), (.86, .62, .48), (.52, .66, .66)]
    for i, (a, b, q) in enumerate([(-.42, -.30, .20), (.30, -.48, .15), (.10, .02, .25), (-.58, .28, .17), (.55, .20, .20), (-.12, .58, .21), (.38, .66, .13), (-.20, -.72, .12), (.66, -.16, .09), (-.72, -.02, .08), (-.36, .02, .07), (.02, -.28, .07)]):
        t = np.arctan2(y - b, x - a); d = np.hypot((x - a) / max(.4, math.sqrt(max(.05, 1 - a * a))), y - b) / (q * (1 + .06 * np.sin(t * 3 + i) + .035 * np.sin(t * 5 + i * 2))); k = smooth(1.03, .95, d); ink = np.exp(-((d - 1) / .07) ** 2) * .5; c = np.array(cloths[i % 3], np.float32) * (1 + (base - .5) * .8) * (1 - shade[..., None] * .26); col = col + (c - col) * (k * .93)[..., None]; col = col + (INK - col) * ink[..., None]
    edge = np.exp(-((r + wob - .985) / .017) ** 2); col = col + (INK - col) * np.clip(edge * 1.1, 0, .92)[..., None]
    line = lambda n: [(-.95 + 1.9 * i / 13, -.02 + (-.11 if i % 2 else .10) * (1 + .3 * math.sin(i * 7))) for i in range(14)][7 - n:7 + n]
    def crack(n):
        im = Image.new('L', (W * K, H * K), 0); d = ImageDraw.Draw(im); q = [((a * 96 + W / 2) * K, (b * 128 + 176) * K) for a, b in line(n)]; d.line(q, fill=255, width=3 * K, joint='curve'); 
        for a, b in q[1::3]: d.line([(a, b), (a + 10 * K, b + (16 if n % 2 else -14) * K)], fill=255, width=2 * K)
        return np.asarray(im, np.float32) / 255 * solid
    cells = []; put = lambda c, a: cells.append(np.dstack([np.clip(c, 0, 1), np.clip(a, 0, 1)]))
    put(col, solid)
    for n in (2, 4, 7): c = col.copy(); m = nd.gaussian_filter(crack(n), 1.2); put(c + (INK * .7 - c) * np.clip(m * 1.3, 0, 1)[..., None], solid)
    top = Image.new('L', (W * K, H * K), 0); pts = [((a * 96 + W / 2) * K, (b * 128 + 176) * K) for a, b in line(7)]; ImageDraw.Draw(top).polygon([(0, 0), (W * K, 0), (W * K, pts[-1][1])] + pts[::-1] + [(0, pts[0][1])], fill=255); top = np.asarray(top, np.float32) / 255; rim = nd.gaussian_filter(crack(7), 1.5)
    inside = solid * smooth(-.30, -.12, y) * (1 - top) * 0; c = col + (INK - col) * np.clip(rim * 1.6, 0, 1)[..., None]; put(c, solid * np.clip(top + rim, 0, 1)); put(c, solid * np.clip(1 - top + rim, 0, 1) + inside)
    sheet = Image.new('RGBA', (W * 6, H))
    for i, c in enumerate(cells): sheet.paste(Image.fromarray((c * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), (W * i, 0))
    sheet.save(OUT + 'huevo.webp', 'WEBP', quality=92, method=6, exact=True)

if __name__ == '__main__':
    for name in sys.argv[1:] or ['brushes', 'egg']: globals()[name](); print(name)
