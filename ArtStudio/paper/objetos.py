"""Pintor de Paperwood: lo que Codex no ha dibujado (comida, herramientas, cultivos, obras, signos) se pinta aquí con su misma mano:
tinta marrón de grosor irregular, color apagado de gouache, sombra a lápiz y ni un brillo.
Cada cosa sale de su forma (`things.py`, `foods.py`, `finds.py` o una malla) convertida en color, luz, profundidad y piezas; `ink_wash` hace el dibujo."""
import os, sys
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE)); ROOT = os.path.abspath(HERE + '/../..')
import sculpt
sculpt.face = lambda *a, **k: []      # Paperwood no pone caras a las cosas
F = np.float32; INK = np.array([.36, .225, .135], F)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def brush(n, seed, u=None):
    """Grano de gouache sobre papel: motas menudas y vetas cortas."""
    r = np.random.default_rng(seed); u = u or n / 512; a = nd.gaussian_filter(r.normal(size=(n, n)).astype(F), 1.3 * u); b = nd.gaussian_filter(r.normal(size=(n, n)).astype(F), (3.2 * u, 1.0 * u)); c = nd.gaussian_filter(r.normal(size=(n, n)).astype(F), 7 * u); return a / a.std() * .10 + b / b.std() * .08 + c / c.std() * .07
def noise(n, scale, seed): r = np.random.default_rng(seed); m = max(2, int(n / scale) + 3); return nd.zoom(r.random((m, m)).astype(F), scale, order=3)[:n, :n] * 2 - 1

def palette(c):
    """Del color de juguete al de gouache: rojos a teja, rosas a salmón, azules a salvia; más cálido y sin blancos ni negros puros."""
    from skimage.color import rgb2hsv, hsv2rgb
    q = rgb2hsv(np.clip(c, 0, 1)).astype(F); h, sat, v = q[..., 0], q[..., 1], q[..., 2]; at = [0, .03, .08, .13, .20, .30, .42, .52, .60, .72, .85, .93, 1]
    h2 = np.interp(h, at, [.035, .045, .078, .118, .175, .235, .36, .44, .53, .72, .92, 1.0, 1.035]) % 1; k = np.interp(h, at, [.80, .80, .86, .84, .70, .68, .50, .40, .46, .46, .50, .62, .80]); top = np.interp(h, at, [.74, .76, .84, .88, .86, .74, .72, .74, .74, .78, .86, .86, .74])
    s2 = sat * k; v2 = v * (1 - sat) + np.minimum(v, top) * sat; o = hsv2rgb(np.stack([h2, s2, v2], -1)).astype(F); return np.clip(o * np.array([.975, .925, .83], F) + np.array([.018, .012, .0], F), .07, .95)

def ink_wash(col, key, ao, depth, ident, alpha, glow, over, seed=0, line=1., pale=0., scale=None, inner=.45):
    """`scale`: a qué tamaño de dibujo (en partes de 256) corresponde el trazo; para una escena entera, el de sus cosas y no el del lienzo. Todas las capas llegan a `over` veces el tamaño final. Devuelve RGBA de 8 bits."""
    thick = inner; n = alpha.shape[0]; size = n // over; scale = scale or size / 256; u = scale * over / 2; solid = alpha > .5; w = max(1.3, scale * 2.5) * over * line
    base = palette(col); b1, b2 = brush(n, seed, u), noise(n, 90 * u + 8, seed + 1)
    # Tres aguadas con el borde movido por el pincel: luz, media tinta y rincón.
    k = key + b1 * .30 + b2 * .05; mid = ss(.30, .72, k)[..., None]; low = ss(.04, .34, k)[..., None]; warm = base * np.array([.84, .755, .69], F) + np.array([.025, .012, .0], F); deep = base * np.array([.70, .585, .52], F) + np.array([.02, .008, 0], F)
    out = deep + (warm - deep) * low; out = out + (base * 1.03 - out) * mid
    out *= (1 - .42 * np.clip(1 - ao, 0, 1))[..., None] * np.array([1, 1, 1], F) + (.10 * np.clip(1 - ao, 0, 1))[..., None] * np.array([1, .5, .2], F)
    out *= (1 + b1 * .24 + noise(n, 5 * u + 2, seed + 2) * .022)[..., None]
    # Lápiz: trazos cortos en diagonal, solo en la sombra.
    yy, xx = np.mgrid[0:n, 0:n].astype(F); f = 2.35 * over * max(1, scale); h = np.sin((xx * .55 + yy) / f * 3.14159 + noise(n, 40 * u + 6, seed + 3) * 3.2); dash = ss(.45, .95, h) * ss(-.2, .5, noise(n, 14 * u + 4, seed + 4)); out *= (1 - .12 * dash * (1 - ss(.30, .66, k)))[..., None]
    if glow is not None: out = out * (1 - glow[..., None] * .8) + np.clip(base * 1.12 + .05, 0, 1) * glow[..., None] * .8
    # Tinta de dentro: donde cambia la pieza o se rompe la profundidad.
    e = np.zeros((n, n), F)
    for a in (0, 1):
        q, z = np.roll(depth, 1, a), np.roll(ident, 1, a); jump = np.abs(depth - q); far = (ident != z) & (ident >= 0) & (z >= 0); k2 = np.maximum(ss(.010, .035, jump), far * .85); k2[(depth > 8) | (q > 8)] = 0; e = np.maximum(e, k2)
    d = nd.distance_transform_edt(e < .5); wide = w * (.30 + .14 * noise(n, 26 * u + 5, seed + 5)); line_in = np.clip(wide - d + .8, 0, 1) * np.clip(.62 + .5 * noise(n, 34 * u + 5, seed + 6), .25, 1) if (e >= .5).any() else 0 * d
    out = out + (INK * .82 + out * .22 - out) * (line_in * .74)[..., None]
    # Tinta de fuera: más gorda abajo y a la derecha, como a mano.
    grow = w * (.92 + .26 * noise(n, 30 * u + 5, seed + 7)); sm = nd.gaussian_filter(solid.astype(F), over * .9) > .5; dist, idx = nd.distance_transform_edt(~sm, return_indices=True); near = out[idx[0], idx[1]]
    inner = nd.distance_transform_edt(sm); edge = np.where(sm, np.clip(grow * thick - inner + .8, 0, 1), np.clip(grow * .62 - dist + .8, 0, 1)); tone = INK * (1 - pale) + near * .30 * pale + INK * .3 * pale; rgb = np.where(sm[..., None], out, near); rgb = rgb + (tone + near * .12 - rgb) * edge[..., None]; a = np.maximum(sm.astype(F), np.where(sm, 0, edge))
    # El pulso: todo el dibujo tiembla un poco.
    s = over * .8 * max(1, scale); at = [yy + noise(n, 38 * u + 6, seed + 8) * s, xx + noise(n, 38 * u + 6, seed + 9) * s]; pm = np.dstack([np.clip(rgb, 0, 1) * a[..., None], a]); pm = np.dstack([nd.map_coordinates(pm[..., i], at, order=1, mode='constant') for i in range(4)])
    r = pm.reshape(size, over, size, over, 4).mean((1, 3)); al = r[..., 3:]; return (np.clip(np.dstack([r[..., :3] / np.maximum(al, 1e-4), al]), 0, 1) * 255 + .5).astype(np.uint8)

def drawn(parts, size=256, over=2, yaw=0., pitch=.60, pad=.05, seed=0, box=None, **_):
    """Un dibujo a partir de las piezas esculpidas. `box`: (centro, medio lado) para que varias salgan a la misma escala. Devuelve la imagen y ese encuadre."""
    from sculpt import Scene, rot, shadow, SUN
    sc = Scene(parts); R = rot(y=yaw) @ rot(x=-pitch); right, up, back = R[:, 0], R[:, 1], R[:, 2]
    def grid(n, c, half): u = (np.arange(n) + .5) / n * 2 - 1; X, Y = np.meshgrid(u, -u); return (c + (X.ravel()[:, None] * right + Y.ravel()[:, None] * up) * half + back * 3).astype(F), np.broadcast_to(-back, (n * n, 3)).astype(F)
    if box is None:
        c, half = np.zeros(3, F), max(float(np.linalg.norm(q.t)) + q.r * q.k for q in sc.all) * 1.05; o, v = grid(72, c, half); t = sc.march(o, v, eps=.004, steps=70)
        if sc.panes: t = np.maximum(t, sc.march(o, v, parts=sc.panes, eps=.004, steps=70))
        ys, xs = np.nonzero((t > 0).reshape(72, 72)); x0, x1, y0, y1 = [k / 36 - 1 for k in (xs.min() - .6, xs.max() + 1.6, ys.min() - .6, ys.max() + 1.6)]
        c = c + (right * (x0 + x1) / 2 - up * (y0 + y1) / 2) * half; half = half * max(x1 - x0, y1 - y0) / 2 * (1 + pad * 2)
    else: c, half = box
    n = size * over; o, v = grid(n, c, half); t = sc.march(o, v); on = np.nonzero(t > 0)[0]; p = o[on] + v[on] * t[on, None]; N = sc.normal(p); col, m, who = sc.look(p); gloss, soft, glow, grain, line = m.T
    full = lambda x, fill=0.: (lambda z: (z.__setitem__(on, x), z.reshape((n, n) + z.shape[1:]))[1])(np.full((n * n,) + np.shape(x)[1:], fill, F))
    ao = np.clip(1 - sum((h - sc.d(p + N * h)) * k for h, k in ((.015, 9), (.045, 5), (.11, 2.4), (.22, .8))), .1, 1); key = ss(-.15, .85, N @ SUN) * (.25 + .75 * shadow(sc, p + N * .006, SUN))
    C, K, A, D, I, G = full(col), full(key), full(ao), full(t[on] / (half * 2) * .8, 9.), full(np.where(line > .5, who, -2), -1), full(glow); al = full(np.ones(len(on), F))
    if sc.panes:      # cristal: se ve lo de dentro, con una aguada clara y dos trazos de reflejo
        t2 = sc.march(o, v, parts=sc.panes); q = np.nonzero((t2 > 0) & (t2 < np.where(t > 0, t, 99)))[0]; P = o[q] + v[q] * t2[q, None]; M = sc.normal(P, sc.panes); pc, _, w2 = sc.look(P, sc.panes); nv = np.clip((M * -v[q]).sum(1), 0, 1); k = np.clip(.26 + .5 * (1 - nv) ** 2, 0, .8)[:, None]
        X, a1 = C.reshape(-1, 3), al.ravel(); hold = a1[q][:, None]; tint = pc * .7 + .3 * np.array([.86, .92, .90], F); X[q] = np.where(hold > 0, X[q] * (1 - k) + tint * k, tint); C = X.reshape(n, n, 3); K1, A1, D1, I1 = K.ravel(), A.ravel(), D.ravel(), I.ravel(); K1[q] = np.maximum(K1[q], .8); A1[q] = np.maximum(A1[q], .9); fresh = q[a1[q] < .5]; D1[fresh] = .5; I1[fresh] = 900; a1[q] = 1; K, A, D, I, al = K1.reshape(n, n), A1.reshape(n, n), D1.reshape(n, n), I1.reshape(n, n), a1.reshape(n, n)
    return ink_wash(C, K, A, D, I, al, G, over, seed), (c, half)

# ---------- Los menús: un dibujo por cosa, en Art/icons/atlas.webp ----------
BOX = os.path.dirname(HERE) + '/build/papel'
def one(name):
    from seasons import THING, FOOD, VIEW
    k = name[5:] if name.startswith('food_') else name; path = f'{BOX}/{name}.png'
    if not os.path.exists(path) or name in sys.argv:
        from PIL import Image
        import zlib
        Image.fromarray(drawn((FOOD if name.startswith('food_') else THING)[k](), 256, 2, seed=zlib.crc32(name.encode()) % 9999, **{a: b for a, b in VIEW.get(k, {}).items() if a in ('yaw', 'pitch')})[0]).save(path)
    return name
if __name__ == '__main__':
    from multiprocessing import Pool
    from seasons import THING, FOOD
    os.makedirs(BOX, exist_ok=True); names = sys.argv[1:] or ['food_' + k for k in FOOD] + [k for k in THING if not k.startswith('kit_')]
    with Pool(3) as p: [print(n, flush=True) for n in p.imap_unordered(one, names)]
