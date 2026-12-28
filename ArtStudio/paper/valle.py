#!/usr/bin/env python3
"""El mapa del valle y el farol de la llegada, sacados de las láminas de jardín de Codex.

valle.webp: ocho viñetas (filas) en color y a lápiz (columnas). Lo que no se conoce se ve a lápiz.
farol.webp: el farol del arco de `garden_mistwood`, recortado por su línea de tinta.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

ART = Path(__file__).resolve().parents[2] / 'Art' / 'paper'
# Orden de las filas (el mismo que ORDER en Web/js/cozy/map.js) y altura de la lámina que cabe en la viñeta.
LANDS = [('mistwood', (0, 0, 1122, 600)), ('dewmeadow', (300, 20, 1122, 460)), ('pearlcove', (0, 0, 1122, 600)), ('starlitgrove', (180, 60, 1122, 564)),
         ('cloudisles', (60, 0, 1080, 545)), ('amberwood', (0, 40, 860, 500)), ('snowlantern', (120, 90, 1000, 560)), ('crystaloasis', (200, 0, 1122, 493))]
W, H = 420, 300


def blob(seed):
    """Mancha irregular: un óvalo con el borde temblón, como recortado a mano."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H * 2, 0:W * 2].astype(float)
    u, v = (x - W) / (W - 18), (y - H) / (H - 18)
    a = np.arctan2(v, u)
    edge = 1 + sum(rng.uniform(.006, .022) * np.cos(k * a + rng.uniform(0, 6.28)) for k in range(3, 12)) - .045
    r = (np.abs(u) ** 2.7 + np.abs(v) ** 2.7) ** (1 / 2.7)
    return (edge - r) * 200  # píxeles hacia dentro, más o menos


def vignette(name, box, n):
    im = Image.open(ART / f'garden_{name}.webp').convert('RGB').crop(box).resize((W * 2, H * 2), Image.LANCZOS)
    c = np.asarray(im).astype(float) / 255
    if name == 'mistwood':
        # Las hojas rojas, verdes; y un poco de niebla abajo.
        red = np.clip((c[..., 0] - c[..., 1] * 1.25) * 4, 0, 1)[..., None] * np.clip((H * .62 - np.arange(H * 2)) / 60, 0, 1)[:, None, None]
        green = c[..., [1, 0, 2]] * [1.02, .82, .8]
        c = c * (1 - red) + green * red
        fog = np.clip((np.arange(H * 2) / (H * 2) - .45) * 1.1, 0, .42)[:, None, None]
        c = c * (1 - fog) + np.array([.90, .92, .84]) * fog
    inside = blob(n + 3)
    alpha = np.clip(inside + .5, 0, 1)
    ink = np.clip(1 - np.abs(inside - 5) / 4.2, 0, 1)[..., None] * .92
    rim = np.clip(1 - (inside - 9) / 9, 0, 1)[..., None] * (inside > 0)[..., None] * .6
    cream, brown = np.array([.985, .945, .85]), np.array([.29, .21, .17])
    colour = c * (1 - rim) + cream * rim
    grey = nd.gaussian_filter(c @ [.3, .59, .11], 1.1)
    lines = np.clip((nd.gaussian_filter(grey, 7) - grey) * 4.2, 0, 1) * .62
    pencil = np.array([.93, .87, .74]) * (1 - lines[..., None]) + np.array([.55, .45, .36]) * lines[..., None]
    pencil = pencil * (1 - rim) + cream * rim
    out = []
    for body, k in ((colour, 1), (pencil, .55)):
        rgb = body * (1 - ink * k) + brown * ink * k
        out.append(Image.fromarray((np.dstack([rgb, alpha]).clip(0, 1) * 255).astype('uint8'), 'RGBA').resize((W, H), Image.LANCZOS))
    return out


def valley():
    sheet = Image.new('RGBA', (W * 2, H * len(LANDS)))
    for n, (name, box) in enumerate(LANDS):
        for k, im in enumerate(vignette(name, box, n)):
            sheet.paste(im, (k * W, n * H))
    sheet.save(ART / 'valle.webp', quality=84, method=6)


def lantern():
    im = Image.open(ART / 'garden_mistwood.webp').convert('RGB').crop((664, 944, 718, 1030))
    c = np.asarray(im).astype(float) / 255
    dark = c.max(-1) < .5
    lab, _ = nd.label(nd.binary_closing(dark, iterations=1))
    size = nd.sum(dark, lab, range(1, lab.max() + 1))
    body = nd.binary_fill_holes(nd.binary_closing(lab == 1 + int(np.argmax(size)), iterations=2))
    # La madera del arco de la que cuelga, fuera.
    body[:12] = False
    body[12:22, :17] = body[12:22, 36:] = False
    alpha = nd.gaussian_filter(body.astype(float), .6)
    rgba = Image.fromarray((np.dstack([c, alpha]) * 255).astype('uint8'), 'RGBA')
    rgba = rgba.crop(rgba.getbbox()).resize([k * 2 for k in rgba.crop(rgba.getbbox()).size], Image.LANCZOS)
    rgba.save(ART / 'farol.webp', quality=90, method=6)
    print('farol', rgba.size)


if __name__ == '__main__':
    valley()
    lantern()
