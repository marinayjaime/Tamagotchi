"""El prado de Dewmeadow con las piezas de NIDO V6: la misma hierba, los mismos montes, caminos, olmos y flores que rodean la casa. Medidas en puntos de la lámina (2048 × 2560), que son las de `jardines.py`: el claro y la charca no se mueven de sitio."""
import numpy as np
from scipy import ndimage as nd
from paisaje import GREY, smooth, poly, blur, weave, flat, Trail
from vivo import tools
W, H = 2048, 2560; SHORE = 404      # dónde acaban los montes y empieza el prado
# La red: baja del horizonte, cruza el claro y sale por los dos lados y por delante. El tercer número es el medio ancho.
PATHS = [[(1186, 398, 8), (1150, 432, 15), (1040, 480, 21), (1000, 540, 24), (980, 620, 28), (990, 720, 32), (1080, 820, 36), (1146, 920, 39), (1150, 1040, 42), (1130, 1170, 45), (1140, 1290, 47), (1110, 1430, 50), (990, 1570, 54), (900, 1720, 57), (960, 1890, 60), (1090, 2040, 63), (1120, 2210, 66), (1020, 2380, 69), (960, 2620, 72)],
    [(1140, 1010, 36), (1010, 1050, 36), (860, 1050, 36), (700, 1010, 36), (560, 985, 36), (420, 985, 36), (260, 1030, 36), (120, 1040, 36), (-60, 1000, 36)], [(1110, 850, 32), (1260, 850, 32), (1400, 900, 33), (1560, 960, 34), (1760, 930, 35), (1900, 960, 36), (2110, 1010, 36)],
    [(1000, 1960, 58), (820, 2060, 56), (600, 2070, 55), (400, 1990, 54), (200, 2000, 54), (-60, 2080, 54)]]
POOL = [(1500 + 236 * np.cos(a) * (1 + .05 * np.sin(3 * a + 1)), 1280 + 108 * np.sin(a) * (1 + .07 * np.sin(2 * a + 2))) for a in np.linspace(0, 6.283, 60)[:-1]]
ELMS = [(130, 640, 1.35, 0), (430, 520, 1.1, 1), (650, 456, .85, 0), (800, 430, .62, 1), (1395, 440, .8, 1), (1630, 510, 1.1, 0), (1910, 640, 1.35, 1), (80, 1440, 1.4, 1), (1960, 1560, 1.4, 0), (330, 1860, 1.4, 0), (1720, 1930, 1.4, 1), (1370, 2460, 1.4, 0), (250, 2500, 1.4, 1)]
BUSHES = [(372, 640, 160, 90, .8, 3), (600, 578, 120, 74, .7, 4), (1440, 540, 120, 74, .7, 5), (1950, 800, 170, 96, .9, 6), (70, 1122, 170, 96, .9, 7), (1980, 1200, 150, 90, .9, 8), (640, 1700, 200, 112, 1., 9), (1380, 1710, 210, 112, 1., 10), (1930, 2150, 210, 112, 1., 11), (90, 2210, 210, 112, 1., 12), (700, 2360, 210, 112, 1., 13), (1700, 2420, 210, 112, 1., 14)]
ROCKS = [(330, 1210, 'roca_e', 1., 0), (720, 1850, 'roca_a', 1.1, 0), (1490, 2060, 'roca_a', 1.1, 1), (500, 2420, 'roca_e', 1.1, 1), (1240, 1500, 'roca_a', .8, 1), (1940, 1700, 'roca_a', 1., 1)]
FLOWERS = [(720, 590, 'ramo_d', 1., 1), (1290, 560, 'ramo_a', .9, 1), (1690, 650, 'ramo_b', 1.05, 0), (170, 880, 'ramo_b', 1.05, 1), (1700, 1130, 'ramo_a', 1.05, 1), (300, 1350, 'ramo_a', 1.1, 0), (330, 1560, 'ramo_b', 1.1, 1), (500, 1540, 'ramo_d', 1.2, 1), (780, 1580, 'ramo_a', 1.1, 0), (1330, 1580, 'ramo_d', 1.2, 0), (1540, 1570, 'ramo_b', 1.1, 0), (1740, 1590, 'ramo_a', 1.1, 1), (570, 1900, 'ramo_b', 1.1, 1), (1140, 1790, 'ramo_a', 1.1, 1), (1500, 1880, 'ramo_c', 1.1, 0), (1290, 2060, 'ramo_b', 1.15, 1), (150, 1880, 'ramo_c', 1.1, 0), (460, 2230, 'ramo_c', 1.15, 1), (860, 2190, 'ramo_a', 1.15, 0), (1490, 2320, 'ramo_d', 1.2, 1), (1700, 2200, 'ramo_a', 1.1, 0), (1880, 2380, 'ramo_b', 1.15, 0), (540, 2540, 'ramo_b', 1.15, 0), (800, 2510, 'ramo_a', 1.15, 1), (1330, 2200, 'ramo_a', 1.1, 0), (1600, 2540, 'ramo_a', 1.15, 0), (2000, 1840, 'ramo_b', 1.1, 1), (1900, 2520, 'ramo_c', 1.1, 0), (330, 2190, 'ramo_d', 1.2, 0)]
AIR = {'butterflies': [(330, 660, 0), (760, 1530, 1), (1500, 1560, 2), (1760, 660, 1), (1140, 1760, 0), (240, 1290, 2), (1300, 2020, 1), (640, 1910, 0), (1860, 1080, 2)], 'leaves': [(1640, 1262, 0, 220), (1610, 1300, 1, 190)], 'fireflies': [(210, 760), (420, 900), (700, 720), (900, 1330), (1240, 960), (1330, 1210), (1640, 1180), (1740, 1330), (1900, 900), (560, 1420), (320, 1620), (800, 1640), (1180, 1680), (1560, 1660), (1840, 1500), (520, 2100), (1240, 2160), (1640, 2100)]}

def ring(put, size_of, rnd):
    """Las piedras de la charca, de atrás adelante."""
    names = ['roca_a', 'roca_b', 'roca_e', 'roca_a', 'roca_d', 'roca_b', 'roca_e']; spots = sorted(((1500 + 238 * np.cos(a), 1282 + 108 * np.sin(a)) for a in np.linspace(0, 6.283, 23)[:-1]), key=lambda p: p[1])
    for i, (x, y) in enumerate(spots): name = names[i % 7]; k = rnd.uniform(58, 86) / size_of(name)[1]; put(name, x, y - size_of(name)[0] * k * .3, k, rnd.random() < .5)

def layer(solid, pool):
    """`capa_prado_`: a qué altura pisa lo que tapa; el cielo y el agua, cero."""
    from capas import code, GROUND; out = np.full((H, W), GROUND, np.uint8); out[:SHORE] = 0; out[pool] = 0
    for x, y, m, foot in sorted(solid, key=lambda one: one[3]): x, y = round(x), round(y); h, w = m.shape; x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h); out[y0:y1, x0:x1][m[y0 - y:y1 - y, x0 - x:x1 - x]] = code(foot, H)
    return out[1::2, 1::2]

def meadow(shop):
    """El prado y dónde va cada pieza viva: lámina, piezas, troncos y el agua."""
    home, town = shop.plain['home'], shop.plain['town']; extra, lobes, trunks = [], [], []; rnd = np.random.default_rng(8); yy = np.arange(H)[:, None]
    mid = np.median(home[1120:1230, 420:680].reshape(-1, 3), 0); far = np.median(town[118:150, 470:700].reshape(-1, 3), 0); slow = nd.zoom(nd.gaussian_filter(rnd.normal(0, 1, (80, 64)), 5), 32, order=1); slow = np.clip(slow / slow.std(), -2, 2)[..., None]; field = np.broadcast_to(mid, (H, W, 3)) * (1 + .022 * slow); field = field + (far - field) * (smooth(620, SHORE - 20, yy)[..., None] * .45)
    out = (field * weave((H, W), [flat(home, b) for b in ((420, 1112, 700, 1228), (440, 1250, 690, 1400), (560, 1330, 790, 1450))], 5, 104)).astype(np.float32); field = field.astype(np.float32)
    # El cielo y los montes de la plaza, uno tras otro.
    seen, low = np.median(home[2:9, 600:735].reshape(-1, 3), 0), np.median(home[72:88, 352:374].reshape(-1, 3), 0); ramp = smooth(60, SHORE - 60, yy)[..., None]; sky = (seen * (1 - ramp) + low * ramp) * (1 - smooth(200, 0, yy)[..., None] * .05) + nd.gaussian_filter(rnd.normal(0, 1, (H, W)), 1.1)[..., None] * .016; out += (sky - out) * smooth(SHORE - 4, SHORE - 22, yy)[..., None]
    ridge = np.interp(np.arange(1024), [420, 460, 500, 560, 600, 650, 700, 760, 800, 850, 900, 940, 1000], [76, 80, 85, 94, 103, 95, 78, 68, 56, 60, 72, 82, 88]); n = 420 + np.abs((np.arange(W) / 1.25 + 120) % 910 - 455); src = n; k = 1.25; rows = np.arange(0, 118, 1 / k); line = ridge[src.astype(int)] - 40
    hills = np.dstack([nd.map_coordinates(town[40:160, :, c], [np.broadcast_to(rows[:, None], (len(rows), W)), np.broadcast_to(src, (len(rows), W))], order=1) for c in range(3)]); a = smooth(line - 1.2, line + .8, rows[:, None]) * smooth(118, 86, rows[:, None]); top = SHORE + 34 - len(rows); out[top:top + len(rows)] += (hills - out[top:top + len(rows)]) * a[..., None]
    # Los caminos, con la tierra y el borde de la lámina de la casa.
    trail = Trail([(home, [(885, 1052, 36), (930, 1022, 34), (985, 992, 29), (1016, 976, 27)]), (home, [(850, 1183, 32), (900, 1207, 32), (950, 1232, 36)])]); dust = np.median(home[1150:1165, 770:800].reshape(-1, 3), 0); trail.lay(out, PATHS, field, dust * weave((H, W), [flat(town, b) for b in ((180, 745, 520, 860), (300, 700, 640, 830))], 6, 104))
    # La charca: el agua de la casa, más honda hacia el medio.
    pool = poly(POOL, (H, W)); sea = blur(home[1380:1536, 20:330], 2.5).reshape(-1, 3); sea = np.median(sea[(sea[:, 2] > sea[:, 0] + .035) & (sea[:, 1] > sea[:, 0] + .035) & (sea @ GREY > .42) & (sea @ GREY < .66)], 0); deep = np.clip(nd.distance_transform_edt(pool) / 60, 0, 1)[..., None]; tide = lambda a_, b: (lambda n_: n_ / n_.std())(nd.gaussian_filter(rnd.normal(0, 1, (H, W)).astype(np.float32), (a_, b))); box = np.s_[1100:1460, 1200:1800]; calm = np.zeros((H, W), np.float32); calm[box] = smooth(1.75, 2.3, tide(1.5, 16) + tide(9, 60) * .5)[box]; water = sea * (1.06 - .10 * deep) + calm[..., None] * .085; out += (water - out) * nd.gaussian_filter(pool.astype(np.float32), 1.6)[..., None]
    solid = []; put, fix, elm, bush = tools(shop, out, 0, 0, extra, lobes, trunks, solid); size_of = lambda name: shop.art[name]['a'].shape
    taken = [(1230, 1130, 1770, 1420)]; way = np.abs(blur(out, 2)[..., 0] - blur(out, 2)[..., 1]) > .10
    def free(x, y, wide, tall, name):
        """Nada se monta en nada, ni pisa el camino: lo que no cabe, no se pone y se dice."""
        box = (x - wide / 2, y - tall, x + wide / 2, y); foot = way[max(0, int(y - tall * .3)):int(y), max(0, int(box[0])):max(0, int(box[2]))]
        if any(box[0] < b[2] and box[2] > b[0] and box[1] < b[3] and box[3] > b[1] for b in taken) or (foot.size and foot.mean() > .06): print('no cabe', name, x, y); return False
        taken.append(box); return True
    ring(put, size_of, rnd)
    for i, (x, y, k, f) in enumerate(ELMS): free(x, y, 190 * k, 205 * k, 'olmo') and elm(x, y, k, f, f'olmo_{i}')
    for i, b in enumerate(BUSHES): free(b[0], b[1], b[2] * .96, b[3], 'seto') and bush(*b, f'seto_{i}')
    for x, y, name, k, f in ROCKS: h, w = size_of(name); free(x, y, w * k, h * k, name) and put(name, x, y - h * k / 2, k, f)
    for x, y, name, k, f in FLOWERS: h, w = shop.fixed[name]['a'].shape; free(x, y, w * k * .94, h * k * .94, name) and fix(name, x, y, k, f)
    for x, y, name, k, f in ((1300, 1258, 'junco_a', .8, 0), (1690, 1376, 'junco_a', .7, 1)): h, w = size_of(name); extra.append((name, x - w * k / 2, y - h * k, k, bool(f), ''))
    lily = [n for n, _ in shop.own['home'] if shop.art[n]['kind'] == 2][:2]
    for (x, y, f), name in zip(((1400, 1318, 0), (1600, 1244, 1)), lily * 2): put(name, x, y, .9, f)
    here = [('nube_a', 180, 60, 1.5, False, ''), ('nube_b', 1120, 110, 1.3, False, ''), ('nube_a', 1650, 40, 1.2, True, '')] + lobes; return np.clip(out, 0, 1), here, extra, trunks, pool, layer(solid, pool)
