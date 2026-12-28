"""El jardín de cada hogar: la lámina de Codex y, encima, por dónde se anda y dónde está cada cosa.

Tres jardines son los de Codex tal cual (`ArtDirectionV4`); los otros cinco salen de ellos cambiando color, estación y cielo.
Más allá del jardín está el prado, donde se levantan las obras. Todo se mide en píxeles de la lámina y aquí se pasa a metros.

    python jardines.py laminas   # Art/paper/garden_<bioma>.webp
    python jardines.py sitios    # Art/worlds/lot_<bioma>.glb.gz, solo datos: suelo, bancales y sitios
"""
import sys, os, math, json, gzip, hashlib
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from laminas import ROOT, OUT, SRC, GREEN, WOOD, ALL, DAY, src, tone, smooth, noise, greens, snowy, shards, leaves, clouds, hills, weave_night, rgb2hsv, hsv2rgb, save
from glb import GLB

U = 200; TILT = math.sin(.60); V = U * TILT      # píxeles por metro a lo ancho y a lo hondo
FROM = {'mistwood': 'mistwood', 'dewmeadow': 'mistwood', 'amberwood': 'mistwood', 'pearlcove': 'pearlcove', 'crystaloasis': 'pearlcove', 'cloudisles': 'pearlcove', 'starlitgrove': 'starlitgrove', 'snowlantern': 'starlitgrove'}

# ---------- Las láminas ----------
def sky_mask(im, base):
    """Dónde hay cielo o mar: lo azul que se toca con el borde de arriba."""
    from scipy import ndimage as nd
    hs = rgb2hsv(np.clip(im, 0, 1)); H, W = im.shape[:2]; yy = np.arange(H)[:, None] * np.ones((1, W))
    if base == 'pearlcove': m = (hs[..., 0] > .42) & (hs[..., 0] < .64) & (hs[..., 1] > .13) & (yy < 520) | (yy < 330) & (hs[..., 1] < .16) & (hs[..., 2] > .82); limit = yy < 520
    else: m = (hs[..., 0] > .58) & (hs[..., 0] < .86) & (hs[..., 1] > .20) & (yy < 330); limit = yy < 330
    m = nd.binary_closing(m, iterations=5) & limit; lab, n = nd.label(m); sizes = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i in range(n) if sizes[i] > 2500]); m = nd.binary_fill_holes(m) & limit
    return nd.gaussian_filter(m.astype(np.float32), 1.2)
def garden(biome):
    base = FROM[biome]; im = np.asarray(Image.open(f'{SRC}full/scenes/{base}-garden.webp').convert('RGB'), np.float32) / 255
    H, W = im.shape[:2]; yy = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32); hs = rgb2hsv(im); red = (smooth(.55, .72, hs[..., 1]) * smooth(.55, .68, hs[..., 2]) * (1 - smooth(.095, .115, hs[..., 0]))).astype(np.float32)
    if biome == 'dewmeadow':
        im = tone(im, [((-.03, .115), .5, .94, .50, 1.12, .06)], red); im = tone(im, [(GREEN, .2, .23, 1.06, 1.12, .04)]); im = np.clip(im, 0, 1) ** .93
    if biome == 'amberwood':
        n = noise(H, W, 60, 4) * .5 + .5; g = greens(im); leaf = hs.copy(); leaf[..., 0] = .045 + .075 * n; leaf[..., 1] = np.clip(hs[..., 1] * 1.05 + .06, 0, 1); leaf[..., 2] = np.clip(hs[..., 2] * 1.08 + .04, 0, 1)
        im = im + (hsv2rgb(leaf) - im) * (g * .92)[..., None]; im = leaves(im, 130, 8, (yy > 560) & (hs[..., 2] > .5))
    if biome == 'crystaloasis':
        im = tone(im, [((-.02, .13), .1, .038, 1.18, .97, 0), (GREEN, .2, .32, .95, .95, 0), ((.4, .62), .1, .47, 1.1, 1.05, 0)]); im = shards(im, [(70, 1150, 110), (1050, 1190, 120), (1075, 560, 66), (60, 520, 60), (985, 1330, 80), (250, 1360, 58)], 3)
    if biome == 'cloudisles':
        sky = sky_mask(im, base); im = tone(im, [((-.02, .13), .06, .93, .34, 1.05, .05), (GREEN, .2, .36, .55, 1.12, .05)], 1 - sky); day = clouds(H, W, (.60, .74, .90), (.98, .88, .87), (1., .98, .97), (.85, .82, .92), 11, 26); im = im + (day - im) * sky[..., None]
    if biome == 'snowlantern':
        sky = sky_mask(im, base); h, c, v = hs[..., 0], hs[..., 1], hs[..., 2]
        # La nieve cuaja en la hierba, las matas, el tejado y lo alto de las piedras; ni en la tierra, ni en la madera, ni en lo que alumbra.
        grass = smooth(.085, .12, h) * (1 - smooth(.42, .50, h)) * smooth(.12, .22, c) * (1 - smooth(.62, .75, v)); rock = smooth(.70, .76, h) * (1 - smooth(.97, .99, h)) * smooth(.06, .12, c) * (1 - smooth(.42, .55, c)) * smooth(.24, .34, v) * (1 - smooth(.70, .80, v)); n = noise(H, W, 26, 3) * .5 + .5
        cover = np.clip(grass * (.55 + .6 * n) + rock * smooth(.42, .66, n) * .8, 0, 1) * (1 - sky) * smooth(90, 200, yy)
        im = tone(im, [((-.02, .13), .25, .062, .84, 1.02, .03), ((.62, .9), .2, .62, .5, 1.12, .06)], 1 - sky); im = snowy(im, cover.astype(np.float32)); north = weave_night(H, W, 7); im = im + (north - im) * (sky * .9)[..., None]
    return np.clip(im, 0, 1)

# ---------- Lo que hay en cada una ----------
# `beds`: los cuatro picos de la tierra (arriba izquierda, arriba derecha, abajo derecha, abajo izquierda). `stand`: dónde se pone la criatura a trabajarlo.
# `ways`: por dónde pisan los pies; `fields`: claros enteros. `glow`: farolillos [x, y, radio]. `front`: lo que queda delante, de pie sobre la línea `base`.
SPOTS = {
    'mistwood': dict(door=(905, 478), gate=(790, 1402),
        beds=[[(148, 616), (372, 580), (412, 650), (180, 690)], [(422, 566), (618, 550), (672, 628), (478, 654)], [(196, 736), (438, 696), (490, 768), (228, 812)], [(502, 692), (708, 658), (778, 732), (560, 770)], [(252, 860), (524, 818), (582, 902), (296, 958)], [(586, 812), (816, 776), (896, 868), (654, 906)]],
        stand=[(275, 588), (520, 548), (318, 704), (602, 664), (392, 828), (704, 782)],
        ways=[[(905, 620), (770, 588), (660, 552), (600, 545), (400, 562), (165, 602)], [(655, 555), (715, 640), (772, 692), (832, 768), (925, 880)], [(410, 566), (455, 664), (488, 690), (520, 774), (560, 800), (592, 888), (620, 935)], [(172, 712), (440, 676), (482, 670), (718, 642)], [(222, 834), (520, 797), (560, 790), (802, 757)], [(292, 976), (600, 932), (680, 926), (922, 890)], [(680, 926), (680, 1210), (760, 1300), (790, 1402)]],
        fields=[[(800, 612), (960, 625), (1060, 690), (1060, 800), (1015, 800), (900, 665), (790, 612)], [(640, 1215), (740, 1210), (900, 1295), (960, 1402), (610, 1402), (600, 1260)]],
        glow=[(690, 992, 90), (867, 305, 80), (771, 309, 60), (971, 354, 46)], front='arco', exit=(800, 625), photo=(1000, 760)),
    'pearlcove': dict(door=(425, 466), gate=(520, 1402),
        beds=[[(302, 606), (548, 606), (524, 684), (272, 684)], [(672, 606), (936, 606), (958, 684), (682, 684)], [(240, 758), (530, 758), (508, 852), (212, 852)], [(676, 758), (964, 758), (996, 852), (682, 852)], [(198, 932), (520, 932), (494, 1044), (166, 1044)], [(680, 932), (1012, 932), (1052, 1044), (702, 1044)]],
        stand=[(430, 582), (800, 582), (384, 737), (822, 737), (346, 908), (846, 908)],
        ways=[[(200, 590), (425, 574), (600, 576), (930, 580)], [(600, 576), (600, 1110), (520, 1170), (515, 1402)], [(250, 735), (960, 735)], [(215, 906), (1010, 906)], [(200, 1112), (600, 1122), (860, 1112)]],
        fields=[[(440, 1180), (600, 1180), (600, 1402), (440, 1402)]], glow=[(518, 305, 70), (1002, 369, 80), (117, 752, 90), (199, 409, 60)], front=None, exit=(500, 578), photo=(560, 1140)),
    'starlitgrove': dict(door=(968, 548), gate=(200, 1402),
        beds=[[(332, 636), (584, 648), (538, 736), (282, 716)], [(712, 660), (962, 676), (952, 760), (672, 742)], [(236, 800), (512, 816), (466, 914), (176, 892)], [(654, 812), (946, 834), (932, 938), (618, 920)], [(146, 976), (446, 998), (392, 1108), (76, 1086)], [(610, 996), (914, 1022), (892, 1142), (552, 1118)]],
        stand=[(450, 620), (836, 640), (372, 782), (802, 800), (292, 956), (756, 982)],
        ways=[[(310, 616), (600, 620), (940, 650)], [(645, 624), (606, 770), (585, 800), (535, 945), (525, 985), (470, 1165)], [(196, 764), (560, 788), (640, 792), (985, 814)], [(100, 940), (480, 966), (590, 972), (965, 1000)], [(60, 1140), (410, 1172), (530, 1196), (850, 1206)], [(960, 650), (1012, 720), (1008, 900), (980, 1010), (950, 1100)], [(440, 1190), (330, 1270), (230, 1340), (200, 1402)]],
        fields=[[(300, 1240), (470, 1200), (420, 1290), (320, 1402), (150, 1402), (270, 1300)]], glow=[(300, 542, 80), (109, 749, 84), (1064, 777, 84), (175, 1173, 96), (922, 1180, 96), (1051, 401, 70), (502, 450, 70), (780, 436, 70), (902, 213, 50), (412, 317, 50)], front=None, exit=(840, 640), photo=(700, 1200)),
}
# El prado: la lámina ancha del bioma. Las obras se reparten por el claro; `s`, escala; `side`, a qué lado se trabaja; `r`, lo que ocupa en el suelo.
FU = 190; FV = FU * TILT; FIELD = (2048, 2560); TOP = (1024, 660)
CLEAR = [(930, 640), (1120, 640), (1400, 700), (1640, 770), (1800, 860), (1860, 1000), (1860, 1180), (1800, 1330), (1600, 1430), (1250, 1470), (900, 1470), (560, 1440), (330, 1350), (190, 1210), (190, 1020), (250, 880), (420, 760), (700, 690)]
WORKS = {'arch': dict(at=(980, 720), side=-1, r=0), 'lanterns': dict(at=(1430, 775), side=-1, r=0, s=.62), 'windmill': dict(at=(430, 860), side=1, r=.36), 'greenhouse': dict(at=(1680, 900), side=-1, r=.42, s=.9), 'birdhouse': dict(at=(700, 750), side=1, r=.12), 'beehive': dict(at=(740, 965), side=-1, r=.2),
    'gallery': dict(at=(1330, 1085), side=-1, r=.38), 'statue': dict(at=(1024, 945), side=1, r=.24), 'well': dict(at=(600, 1150), side=1, r=.38), 'scarecrow': dict(at=(835, 1195), side=1, r=.14), 'mushrooms': dict(at=(630, 1375), side=1, r=.32), 'ducks': dict(at=(1490, 1265), side=-1, r=0), 'deck': dict(at=(1332, 1311), side=-1, r=0, s=.8)}
POND = dict(at=(1500, 1280), r=(1.12, .86))
# Lo que el prado ya trae, con dibujos de Codex: [mueble, dónde, metros de radio].
SET = [('tent', (330, 1130), .5), ('deck_chair', (1075, 1185), .3), ('flower_cart', (985, 1395), .38)]

def lot(biome, out):
    base = FROM[biome]; s = SPOTS[base]; dx, dy = s['door']; place = lambda p: ((p[0] - dx) / U, 1.2 + (p[1] - dy) / V)
    gx, gz = place(s['gate']); mz = gz + 1.6; mead = lambda p: (gx + (p[0] - TOP[0]) / FU, mz + (p[1] - TOP[1]) / FV); r3 = lambda p: [round(float(v), 3) for v in p]
    # Suelo: lo que pisan los pies, ensanchado con el cuerpo de la más grande.
    from scipy import ndimage as nd; from skimage.draw import polygon
    cell = .1; x0 = -6.4; x1 = max(6.4, gx + 6); x0 = min(x0, math.floor((gx - 6) * 10) / 10); z0 = .7; cols, rows = int(round((x1 - x0) / cell)), int(round((mz + 9 - z0) / cell)); feet = np.zeros((rows, cols), bool); at = lambda p: ((p[1] - z0) / cell, (p[0] - x0) / cell)
    def line(pts):
        for a, b in zip(pts, pts[1:]):
            for t in np.linspace(0, 1, 160): r, c = at((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)); feet[int(np.clip(r, 0, rows - 1)), int(np.clip(c, 0, cols - 1))] = True
    def fill(pts): q = np.array([at(p) for p in pts]); r, c = polygon(q[:, 0], q[:, 1], feet.shape); feet[r, c] = True
    for w in s['ways']: line([place(p) for p in w])
    for f in s['fields']: fill([place(p) for p in f])
    line([(0, 1.0), (0, 1.9), place(s['exit'])]); line([(gx, gz), (gx, mz + .1)]); fill([mead(p) for p in CLEAR])
    R, C = np.mgrid[0:rows, 0:cols]; X, Z = x0 + (C + .5) * cell, z0 + (R + .5) * cell; px, pz = mead(POND['at']); feet &= ((X - px) / (POND['r'][0] + .16)) ** 2 + ((Z - pz) / (POND['r'][1] + .16)) ** 2 > 1
    for _, p, r in SET: q = mead(p); feet &= np.hypot(X - q[0], Z - q[1]) > r + .2
    free = nd.distance_transform_edt(~feet) * cell <= .52
    A = {}; put = lambda name, stand, look=None, edge=None: (A.__setitem__(name, [*stand, 0]), look and A.__setitem__(name + '_look', [*look, 0]), edge and A.__setitem__(name + '_edge', [*edge, 0]))
    beds = []
    for i, (quad, stand) in enumerate(zip(s['beds'], s['stand'])): q = [place(p) for p in quad]; mid = (sum(p[0] for p in q) / 4, sum(p[1] for p in q) / 4); beds.append([r3(p) for p in q]); put(f'garden_bed_{i + 1}', place(stand), mid)
    works = {}
    for name, w in WORKS.items():
        q = mead(w['at']); reach = max(w['r'], .3) + .42; stand = (q[0] + w['side'] * reach, q[1] + .28); works[name] = {'s': w.get('s', 1)}
        if name == 'ducks': stand = (px - POND['r'][0] - .42, pz - .3)
        if name == 'deck': stand = (q[0] - .75, q[1] + .1)
        if name == 'arch': stand = (q[0] - .25, q[1] + .5)
        put('site_' + name, stand, q, (q[0] + w['r'], q[1]) if w['r'] else None)
    put('exit', place(s['exit'])); put('photo', place(s['photo'])); put('fountain', (px - POND['r'][0] - .4, pz + .1), (px, pz)); put('bridge', (px, pz + POND['r'][1] + .36), (px, pz))
    spot = {k: mead(p) for k, p, _ in SET}; chair = spot['deck_chair']; put('bench', (chair[0], chair[1] + .62)); A['bench_seat'] = [chair[0], chair[1] + .02, .34]; A['bench_seat_look'] = [chair[0], chair[1] + 3, 0]
    tent = spot['tent']; put('cottage', (tent[0] + .5, tent[1] + .75), tent); cart = spot['flower_cart']; put('chest', (cart[0] - .85, cart[1] + .1), cart); put('easel', mead((1190, 1290)), mead((1270, 1320))); put('meadow', mead((800, 1430)), mead((860, 1700)))
    view = lambda f, w, h, u, v: r3([f((0, 0))[0], f((w, h))[0], f((0, 0))[1], f((w, h))[1]])
    info = {'ground': {'x0': round(x0, 2), 'z0': z0, 'cell': cell, 'cols': cols, 'free': ''.join('1' if v else '0' for v in free.ravel())}, 'lamps': [], 'far': 'none', 'lawn': LAWN[biome], 'sky': SKY[biome],
        'garden': {'plate': f'garden_{biome}', 'door': list(s['door']), 'unit': U, 'view': view(place, 1122, 1402, U, V), 'beds': beds, 'glow': [[*r3(place(g[:2])), round(g[2] / U, 2)] for g in s['glow']], 'front': front(s, biome), 'gate': round(gz + .8, 3)},
        'meadow': {'plate': f'field_{biome}', 'pin': list(TOP), 'at': r3((gx, mz)), 'unit': FU, 'view': view(mead, *FIELD, FU, FV), 'clear': r3([*mead((130, 330)), *mead((1918, 1640))]), 'works': works, 'pond': [*r3((px, pz)), *POND['r']], 'set': [[k, *r3(mead(p))] for k, p, _ in SET]}}
    g = GLB(); top = g.node('world', extras=info)
    for name, (x, z, y) in A.items(): g.node('anchor_' + name, top, (round(x, 3), y, round(z, 3)))
    d = g.node('breeze', top); g.animation('AmbientLoop', [0, 4, 8], [(d, 'translation', [[0, 0, 0], [0, .01, 0], [0, 0, 0]])]); made = g.save(f'{out}/lot_{biome}.glb.gz')
    check(biome, free, feet, A, x0, z0, cell); return {'id': 'lot_' + biome, 'file': f'worlds/lot_{biome}.glb.gz', **made, 'triangles': 0, 'vertices': 0, 'meshCount': 0, 'animations': {'AmbientLoop': {'durationSeconds': 8, 'loop': True}}, 'attachments': sorted('anchor_' + a for a in A)}
LAWN = {'mistwood': '#94b062', 'dewmeadow': '#a8c66a', 'pearlcove': '#efc894', 'starlitgrove': '#4f6b4e', 'cloudisles': '#cfe0d6', 'amberwood': '#c98f4a', 'snowlantern': '#e6edf6', 'crystaloasis': '#e39a72'}
SKY = {'mistwood': '#d2dcb2', 'dewmeadow': '#cfe6ea', 'pearlcove': '#bfe3e6', 'starlitgrove': '#4b4b86', 'cloudisles': '#cfdcf0', 'amberwood': '#ecd2a4', 'snowlantern': '#9db8d6', 'crystaloasis': '#bfe6dc'}
def front(s, biome):
    if s['front'] != 'arco': return []
    dx, dy = s['door']; X = lambda x: round((x - dx) / U, 3); return [{'box': [490, 890, 830, 1215], 'x': [X(490), X(830)], 'z': round(1.2 + (1196 - dy) / V, 3), 'foot': 1196}]
def check(biome, free, feet, A, x0, z0, cell):
    """Todo a lo que hay que llegar tiene que poder pisarse, y de una sola pieza."""
    from scipy import ndimage as nd
    clear = nd.distance_transform_edt(np.pad(free, 1))[1:-1, 1:-1] * cell >= .40; lab, n = nd.label(clear, np.ones((3, 3))); home = lab[int((1.9 - z0) / cell), int((0 - x0) / cell)]; bad = []
    for name, (x, z, y) in A.items():
        if name.endswith(('_look', '_edge', '_seat')): continue
        if lab[int((z - z0) / cell), int((x - x0) / cell)] != home or not home: bad.append(name)
    print(biome, 'suelo', free.shape, 'inalcanzables:', bad or 'ninguno')

if __name__ == '__main__':
    what = sys.argv[1]; names = sys.argv[2:] or list(FROM)
    if what == 'laminas':
        import shutil
        for b in names:      # los tres de Codex se copian byte a byte
            if FROM[b] == b: shutil.copyfile(f'{SRC}full/scenes/{b}-garden.webp', f'{OUT}garden_{b}.webp')
            else: save(garden(b), f'{OUT}garden_{b}.webp', q=88)
            print(b, flush=True)
    else:
        made = [lot(b, os.environ.get('LOTS', ROOT + '/Art/worlds')) for b in names]; json.dump(made, open(ROOT + '/ArtStudio/build/lotes.json', 'w'))
        # Para el álbum de la presentación: la puerta y los faroles de cada lámina, en píxeles.
        json.dump({b: {'door': list(SPOTS[FROM[b]]['door']), 'glow': [list(g) for g in SPOTS[FROM[b]]['glow']]} for b in FROM}, open(OUT + 'album.json', 'w'), separators=(',', ':'))
