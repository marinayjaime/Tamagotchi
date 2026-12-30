"""El paisaje de Dewmeadow alrededor de la lámina de Codex: prado, caminos en red, arroyo y horizonte, sin espejos ni cortes. Todo en píxeles de `dew-home` (la hoja empieza en 0, 0)."""
import numpy as np
from scipy import ndimage as nd
from coser import Quilt
from paisaje import GREY, smooth, poly, blur, weave, flat, spread, Trail

W, H = 1024, 1536; PAD = (512, 160, 512, 400); FULL = (PAD[1] + H + PAD[3], PAD[0] + W + PAD[2])
at = lambda points: [(p[0] + PAD[0], p[1] + PAD[1], *p[2:]) for p in points]
# La red: el tercer número es el medio ancho. Los tres salen de donde los deja la lámina y se juntan entre sí.
PATHS = [
    [(975, 342, 21), (1024, 368, 22), (1088, 398, 23), (1146, 450, 24), (1172, 530, 25), (1150, 612, 26), (1118, 690, 27), (1132, 772, 28), (1118, 850, 29), (1078, 920, 29), (1024, 971, 28), (960, 1000, 29)],
    [(1150, 462, 24), (1218, 512, 24), (1300, 520, 24), (1386, 484, 24), (1470, 470, 24), (1560, 492, 24)],
    [(930, 1222, 34), (985, 1254, 36), (1050, 1300, 38), (1112, 1372, 40), (1138, 1460, 42), (1112, 1560, 44), (1030, 1648, 46), (930, 1716, 48), (856, 1800, 50), (826, 1890, 52), (836, 1960, 54)],
    [(1136, 1440, 40), (1204, 1490, 40), (1290, 1500, 40), (1376, 1466, 40), (1462, 1452, 40), (1560, 1476, 40)],
]
NW = [(0, 1215), (60, 1200), (112, 1192), (118, 1150), (128, 1080), (150, 1058), (235, 1040), (300, 1016), (428, 985), (428, 1110), (330, 1150), (300, 1230), (200, 1290), (100, 1360), (0, 1420)]
SE = [(400, 1130), (470, 1100), (575, 1090), (610, 1130), (560, 1185), (475, 1225), (440, 1330), (452, 1470), (430, 1536), (0, 1536), (0, 1370), (100, 1330), (200, 1290), (290, 1235), (350, 1170)]
WATER = [(20, 1360), (330, 1480), (420, 1530), (380, 1570), (290, 1650), (210, 1720), (120, 1800), (40, 1850), (-40, 1940), (-236, 1940), (-330, 1868), (-430, 1822), (-520, 1806), (-520, 1690), (-425, 1640), (-300, 1560), (-180, 1480), (-60, 1370)]

def terrain(home, town, full=None):
    FH, FW = FULL; ox, oy = PAD[:2]; X = np.arange(FW) - ox; Y = np.arange(FH) - oy; q = Quilt(FH, FW)
    # La hierba: el dibujo de las hojitas de la lámina sobre un color que sigue al de sus bordes.
    big = np.zeros((FH, FW, 3), np.float32); big[oy:oy + H, ox:ox + W] = home; soft = blur(home, 3); mid = np.median(home[1120:1230, 420:680].reshape(-1, 3), 0); lawn = (np.abs(soft - mid).max(2) < .085) & (np.arange(H)[:, None] > 150); lawn = nd.binary_opening(lawn, iterations=6); lawn[330:1040, 62:948] = False; rim = np.zeros((H, W), bool); rim[380:1130, :46] = rim[200:1130, 986:] = True; dull = (np.abs(soft / soft.mean(2, keepdims=True) - mid / mid.mean()).max(2) < .16) & (soft @ GREY > .46) & (soft @ GREY < .74); lawn |= rim & nd.binary_opening(dull, iterations=3)
    known = np.zeros((FH, FW), bool); known[oy:oy + H, ox:ox + W] = lawn; field = np.clip(spread(big, known), 0, 1)
    turf = weave((FH, FW), [flat(home, b) for b in ((420, 1112, 700, 1228), (440, 1250, 690, 1400), (560, 1330, 790, 1450))], 5, 104); out = field * turf
    # El agua del arroyo.
    pool = poly(at(WATER), (FH, FW)); wet = np.zeros((FH, FW), bool); seas = np.zeros((FH, FW, 3), np.float32)
    for im, shape, dx, dy in ((home, [(0, 1360), (330, 1480), (420, 1536), (0, 1536)], 0, 0), (town, NW, -412, 288), (town, SE, -60, 400)):
        m = poly(shape, (H, W)); p = blur(im, 2.5); m &= (p[..., 2] > p[..., 0] + .035) & (p[..., 1] > p[..., 0] + .035) & (p @ GREY < .66) & (p @ GREY > .42); m = nd.binary_erosion(m, iterations=3); ys, xs = np.nonzero(m); Y0, X0 = ys + oy + dy, xs + ox + dx; k = (Y0 < FH) & (X0 >= 0) & (X0 < FW); wet[Y0[k], X0[k]] = True; seas[Y0[k], X0[k]] = im[ys[k], xs[k]]
    # Trazos sueltos y claros, como los que lleva pintados: lo demás lo pone la corriente al dibujarse.
    rnd = np.random.default_rng(12); tide = lambda a, b: (lambda n: n / n.std())(nd.gaussian_filter(rnd.normal(0, 1, (FH, FW)).astype(np.float32), (a, b))); water = spread(seas, wet) * (1 + tide(7, 34) * .022 + tide(2.2, 15) * .012)[..., None]; line_ = smooth(1.75, 2.3, tide(1.5, 16) + tide(9, 60) * .5); water += line_[..., None] * .085; k = nd.gaussian_filter(pool.astype(np.float32), 3)[..., None]; out += (water - out) * k
    # El horizonte: los montes de la plaza, una vez del derecho y otra del revés, a la misma altura que los de la casa.
    ridge = np.interp(np.arange(W), [420, 460, 500, 560, 600, 650, 700, 760, 800, 850, 900, 940, 1000], [76, 80, 85, 94, 103, 95, 78, 68, 56, 60, 72, 82, 88]); wide = np.arange(-60, 640); src = 420 + np.where(wide < 0, -wide, np.where(wide > 455, 910 - wide, wide)); band = town[40:158][:, src]; line = ridge[src]
    a = smooth(line - 1.2, line + .8, np.arange(40, 158)[:, None]) * smooth(158, 128, np.arange(40, 158)[:, None])
    sky = spread(big, np.pad((home[..., 2] > home[..., 0] + .06) & (np.arange(H)[:, None] < 95) & (home.min(2) > .5), ((oy, PAD[3]), (ox, PAD[2]))), (6, 20, 60, 200)); rows = Y[:, None]; seen = np.median(home[2:9, 600:735].reshape(-1, 3), 0); low = np.median(home[72:88, 352:374].reshape(-1, 3), 0); ramp = smooth(-20, 95, rows)[..., None]; sky = seen * (1 - ramp) + low * ramp; sky = sky * (1 - smooth(0, -170, rows)[..., None] * .07); grain = nd.gaussian_filter(np.random.default_rng(3).normal(0, 1, (FH, FW)), 1.1) * .016
    s = smooth(150, 132, rows)[..., None]; out += (sky + grain[..., None] - out) * s
    for x0, dy, flip in ((960, 22, False), (20, 22, True)):
        im, m = (band[:, ::-1], a[:, ::-1]) if flip else (band, a); left = (x0 - 640 if flip else x0 - 60) + ox; top = 40 + dy + oy; w = im.shape[1]; x1 = max(0, left); x2 = min(FW, left + w); part = out[top:top + im.shape[0], x1:x2]; part += (im[:, x1 - left:x2 - left] - part) * m[:, x1 - left:x2 - left, None]
    # Los caminos, con la tierra y el borde pintados.
    trail = Trail([(home, [(885, 1052, 36), (930, 1022, 34), (985, 992, 29), (1016, 976, 27)]), (home, [(850, 1183, 32), (900, 1207, 32), (950, 1232, 36)]), ])
    dust = np.median(home[1150:1165, 770:800].reshape(-1, 3), 0); earth = dust * weave((FH, FW), [flat(town, b) for b in ((180, 745, 520, 860), (300, 700, 640, 830))], 6, 104); best = trail.lay(out, [at(p) for p in PATHS], field, earth)
    q.im[:] = out; q.known[:] = True
    # El arroyo de la plaza sigue por las dos orillas del estanque.
    for shape, dx, dy in ((NW, -412, 288), (SE, -60, 400)):
        ok = poly(shape, (H, W)); core = nd.binary_erosion(np.pad(ok, 1)[1:-1, 1:-1], iterations=16, border_value=1); Y0, X0 = oy + dy, ox + dx; ys, xs = np.nonzero(core); keep = (ys + Y0 < FH) & (xs + X0 >= 0) & (xs + X0 < FW); q.known[ys[keep] + Y0, xs[keep] + X0] = False; q.put(town, ok, Y0, X0, match=.25, curvy=True)
    # Y la lámina, entera: solo se cede donde hierba toca hierba.
    yy, xx = np.mgrid[0:H, 0:W]; lie = lawn | nd.binary_dilation(home[..., 0] - home[..., 1] > .1, iterations=2); near = lambda lo, hi: np.interp(yy, *zip(*lo)) if lo else 0
    side = np.minimum(np.minimum(xx, W - 1 - xx), H - 1 - yy); give = lie & (side < 44) & ~((xx < 60) & (yy < 880)); give = nd.binary_opening(give, iterations=2); q.known[oy:oy + H, ox:ox + W] = give; q.put(home, np.ones((H, W), bool), oy, ox, match=0, curvy=True); 
    # El agua de la hoja se funde con la de más abajo, y la de la izquierda con la que viene.
    im = q.im; b = blur(im, 2); sea = (b[..., 2] > b[..., 0] + .03) & (b @ GREY < .68) & pool; near = np.minimum(np.abs(rows - H + 8), 60).astype(np.float32); near = np.where((X > -8) & (X < 440), near, 60); side_ = np.where((Y[:, None] > 1350) & (Y[:, None] < H), np.minimum(np.abs(X[None] - 4), 60), 60); k = smooth(34, 6, np.minimum(near, side_)) * nd.gaussian_filter(nd.binary_erosion(sea, iterations=2).astype(np.float32), 1.5); im += (water - im) * k[..., None]
    return np.clip(im, 0, 1), field, best, pool
def hem(im, town):
    """El canto de abajo de la hoja, donde el arroyo cambiaba de color de golpe y se quedaban cortadas una piedra y una mata."""
    ox, oy = PAD[:2]; Y = oy + H; out = im.copy(); x0, x1, deep = ox - 40, ox + 400, 110
    wet = lambda p: (p[..., 2] > p[..., 0] - .01) & (p[..., 1] > p[..., 0] - .005)
    # Bajo los juncos y los nenúfares quedaba una mancha verde: ahí también hay agua.
    left = 90; pond = np.s_[Y - 190:Y, ox - left:ox + 200]; shape = [(left - 34, 1398), (left + 52, 1398), (left + 96, 1432), (left + 176, 1496), (left + 186, 1580), (left - 34, 1580)]
    k = nd.gaussian_filter(poly(shape, (H + 60, W)).astype(np.float32), 9)[H - 190:H, :left + 200, None]; out[pond] += (im[Y:Y + 190, ox - left:ox + 200][::-1] - out[pond]) * k
    # Y el canto izquierdo de la hoja, por encima del parche: mismo color a los dos lados.
    b = blur(out, 2.5); rows = np.arange(Y - 200, Y); a, c = b[rows, ox - 12:ox - 4].mean(1), b[rows, ox + 5:ox + 13].mean(1); sure = (wet(a) & wet(c)).astype(np.float32); step = np.dstack([nd.gaussian_filter1d((c - a)[:, i] * sure, 5) / np.maximum(nd.gaussian_filter1d(sure, 5), .02) for i in range(3)])[0] * smooth(.05, .6, nd.gaussian_filter1d(sure, 5))[:, None]
    side = np.s_[Y - 200:Y, ox - 110:ox]; pool = nd.gaussian_filter(nd.binary_opening(wet(b[side]), iterations=2).astype(np.float32), 1.2); out[side] += step[:, None] * (pool * smooth(-110, 0, np.arange(-110, 0)))[..., None]
    band = np.s_[Y - 200:Y, ox - 8:ox + 8]; calm = nd.gaussian_filter(out, (5, 7, 0))[band]; k = nd.gaussian_filter(nd.binary_erosion(wet(blur(out, 2.5)[band]), iterations=1).astype(np.float32), 1.5) * np.sin(np.linspace(0, np.pi, 16)); out[band] += (calm - out[band]) * k[..., None]; b = blur(out, 2.5)
    # El agua: el color de arriba entra en la de abajo y se va perdiendo.
    over, under = b[Y - 14:Y - 3, x0:x1].mean(0), b[Y + 5:Y + 26, x0:x1].mean(0); sure = (wet(over) & wet(under)).astype(np.float32); step = np.dstack([nd.gaussian_filter1d((over - under)[:, i] * sure, 14) / np.maximum(nd.gaussian_filter1d(sure, 14), .02) for i in range(3)])[0] * smooth(.05, .6, nd.gaussian_filter1d(sure, 14))[:, None]
    below = np.s_[Y - 1:Y + deep, x0:x1]; pool = nd.gaussian_filter(nd.binary_opening(wet(b[below]), iterations=2).astype(np.float32), 1.2); fall = 1 - smooth(0, deep, np.arange(-1, deep)); out[below] += step[None] * (pool * fall[:, None])[..., None]
    # Las vetas y los reflejos no acaban a la vez: una franja se deshace en la otra.
    band = np.s_[Y - 9:Y + 9, x0:x1]; calm = nd.gaussian_filter(out, (5, 9, 0))[band]; grain = (im - blur(im, 2))[Y + 30:Y + 48, x0:x1]; k = nd.gaussian_filter(nd.binary_erosion(wet(b[band]), iterations=1).astype(np.float32), 1.5) * np.sin(np.linspace(0, np.pi, 18))[:, None]; out[band] += (calm + grain * .8 - out[band]) * k[..., None]
    # Donde el agua de la plaza acababa en escalones, una orilla de color que se deshace.
    for line in ([(434, 1584), (426, 1596), (416, 1606), (414, 1618), (405, 1628), (400, 1642), (394, 1656), (392, 1670)], [(842, 1692), (832, 1708), (824, 1722), (815, 1733), (800, 1744), (787, 1752), (783, 1766), (772, 1780)]):
        near = np.ones(FULL, bool)
        for (xa, ya), (xb, yb) in zip(line, line[1:]):
            for t in np.linspace(0, 1, 24): near[round(ya + (yb - ya) * t), round(xa + (xb - xa) * t)] = False
        ys, xs = zip(*[(y, x) for x, y in line]); box = np.s_[min(ys) - 40:max(ys) + 40, min(xs) - 40:max(xs) + 40]; far = nd.distance_transform_edt(near[box]); here = out[box]; sure = nd.binary_erosion(wet(blur(out, 1.5)[box]), iterations=2).astype(np.float32); soft = nd.gaussian_filter(here * sure[..., None], (8, 12, 0)) / np.maximum(nd.gaussian_filter(sure, (8, 12)), .02)[..., None]
        here += (soft - here) * (smooth(19, 5, far) * nd.gaussian_filter(sure, 1.2))[..., None]
    # Y la piedra que quedaba a medio dibujar, cambiada por una entera de la misma lámina.
    yy, xx = np.mgrid[-24:25, -46:47]; m = smooth(1, .8, np.hypot(xx / 45, yy / 23))[..., None]; src = im[1632 - 24:1632 + 25, 822 - 46:822 + 47]; to = np.s_[1580 - 24:1580 + 25, 442 - 46:442 + 47]; edge = lambda a: np.median(a[[6, 7, 41, 42]][:, 30:62].reshape(-1, 3), 0); out[to] += (src + (edge(out[to]) - edge(src)) * .7 - out[to]) * m
    # La piedra de la plaza, con el hombro que le faltaba.
    rock = [(449, 1137), (453, 1132), (458, 1128.6), (468, 1123.6), (480, 1118.4), (489.6, 1116.4), (484, 1121), (478, 1127), (474, 1132), (470, 1137)]; m = nd.gaussian_filter(poly(rock, (H, W)).astype(np.float32), .7)[1110:1137, 440:495, None]; at_ = np.s_[oy + 1510:oy + 1537, ox + 380:ox + 435]; out[at_] += (town[1110:1137, 440:495] - out[at_]) * np.clip(m * 1.3, 0, 1)
    # Una mata de hierba de la propia lámina, donde la otra acababa a cuchillo.
    tuft = im[1738:1766, 1106:1180]; base = blur(im, 9)[1738:1766, 1106:1180]; h, w = tuft.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; m = smooth(1, .72, np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)))[..., None]
    for x, y in ((1146, Y - 20), (1182, Y - 15)): spot = np.s_[y:y + h, x:x + w]; out[spot] += (blur(im, 9)[Y + 16:Y + 17, x:x + w] + (tuft - base) - out[spot]) * m
    return np.clip(out, 0, 1)
if __name__ == '__main__':
    import sys, os; from PIL import Image; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../NIDOV6/assets/world/'); load = lambda n: np.asarray(Image.open(ROOT + n + '.webp').convert('RGB'), np.float32) / 255
    im = terrain(load('dew-home'), load('dew-village'))[0]; Image.fromarray((im * 255).astype(np.uint8)).save(sys.argv[1])
