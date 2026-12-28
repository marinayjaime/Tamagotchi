"""El huevo de papel a partir de las láminas de Codex.
Uso: python pinceles.py   Deja en Art/paper: huevo.webp."""
import math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from laminas import ROOT, OUT, INK, src, box, noise, smooth, cloth
from tejer import weave
N = 512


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
    for name in sys.argv[1:] or ['egg']: globals()[name](); print(name)
