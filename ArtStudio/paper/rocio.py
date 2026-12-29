"""Dewmeadow con el arte de NIDO V6: la casa de dos plantas entera y su paisaje continuado con trozos de las dos láminas que Codex hizo para ese bioma.

    python rocio.py [casa] [capas] [plaza]   → Art/paper/home_dewmeadow.webp, sala_, capa_home_, vida_dewmeadow.webp …

Las láminas de NIDOV6 no se tocan. En un móvil de pie se ve la lámina de Codex tal cual; lo añadido son los márgenes de arriba, de abajo y de los lados."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coser import Quilt, fill

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); V6 = ROOT + '/NIDOV6/assets/'; ART = os.environ.get('SALIDA', ROOT + '/Art/paper') + '/'
W, H = 1024, 1536; PAD = (512, 160, 512, 400); FULL = (PAD[1] + H + PAD[3], PAD[0] + W + PAD[2])
load = lambda name: np.asarray(Image.open(f'{V6}world/{name}.webp').convert('RGB'), np.float32) / 255

def poly(points, shape=(H, W), big=1):
    m = Image.new('L', shape[::-1]); ImageDraw.Draw(m).polygon([tuple(p) for p in points], fill=255); return np.asarray(m) > 127
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# Lo que es casa (con su barandilla, su zócalo de piedra y sus flores) en la lámina.
HOUSE = [(40, 480), (60, 420), (150, 330), (190, 200), (290, 130), (360, 80), (470, 50), (600, 25), (690, 40), (760, 85), (815, 150), (815, 215), (900, 260), (950, 350), (975, 440), (960, 640), (965, 840), (1000, 900), (960, 960), (860, 1010), (850, 1060), (780, 1100), (640, 1100), (480, 1095), (270, 1095), (100, 1040), (20, 960), (10, 860), (55, 760)]
POND = [(0, 1334), (58, 1363), (118, 1413), (201, 1440), (237, 1477), (322, 1515), (340, 1536), (0, 1536)]
STREAM = [(0, 1320), (90, 1270), (250, 1130), (330, 1100), (430, 1050), (560, 1010), (600, 1080), (480, 1130), (390, 1170), (330, 1240), (200, 1310), (130, 1420), (0, 1420)]

def house():
    home, town = load('dew-home'), load('dew-village'); oy, ox = PAD[1], PAD[0]; FH, FW = FULL; q = Quilt(FH, FW); yy, xx = np.mgrid[0:H, 0:W]
    q.im[oy:oy + H, ox:ox + W] = home; q.known[oy:oy + H, ox:ox + W] = True; q.lock[oy:oy + H - 110, ox:ox + W] = True
    lie = lambda im, ok: [(im, ok), (im[:, ::-1], ok[:, ::-1])]
    # Los lados, como si la hoja se doblara por el canto: así el monte, el árbol y el estanque siguen.
    free = ~nd.binary_dilation(poly(HOUSE), iterations=26)
    for flip_x in (ox - W, ox + W):
        q.put(home[:, ::-1], free[:, ::-1], oy, flip_x, match=0, curvy=True)
    # En las esquinas de arriba, los montes de la plaza.
    hills = poly([(432, 0), (1024, 0), (1024, 150), (930, 150), (830, 190), (720, 150), (640, 190), (560, 240), (470, 240), (440, 170), (400, 100)], big=1)
    q.put(town[:, ::-1], hills[:, ::-1], oy - 8, ox - 560, match=.5, curvy=True); q.put(town, hills, oy - 8, ox + W - 470, match=.5, curvy=True); q.put(town, hills, oy - 8, ox - 1130, match=.5, curvy=True); q.put(town[:, ::-1], hills[:, ::-1], oy - 8, ox + W + 100, match=.5, curvy=True)
    zone = lambda y0, y1, x0=0, x1=FW: np.s_[max(0, oy + y0):oy + y1, max(0, ox + x0):ox + x1]
    def where(*boxes):
        m = np.zeros((FH, FW), bool)
        for b in boxes: m[zone(*b)] = True
        return m
    # Matas y hierba de las dos láminas para lo que tapaba la casa.
    bush = poly([(0, 380), (150, 380), (70, 480), (60, 760), (20, 800), (0, 800)]) | poly([(975, 380), (1024, 380), (1024, 960), (1000, 860), (965, 800), (975, 600)]) | poly([(770, 1500), (800, 1370), (900, 1290), (1024, 1300), (1024, 1536), (770, 1536)])
    meadow = (yy > 1130) & ~nd.binary_dilation(poly(POND), iterations=70) & free
    grass = (yy > 1040) & poly([(300, 1130), (720, 1100), (560, 1230), (560, 1420), (640, 1536), (330, 1536), (330, 1380)])
    fill(q, where((130, 1140, -512, 1536)), [*lie(home, meadow & (xx < 960)), *lie(home, bush), *lie(town, grass)], seed=4, most=160, lap=40, match=.3, curvy=True)
    # Abajo: el estanque sigue y el prado también.
    water = nd.binary_erosion(poly(POND), iterations=16) & (xx < 330); stream = nd.binary_erosion(poly(STREAM), iterations=12)
    shore = (yy > 960) & (xx < 780)
    q.put(town, shore, oy + H - 1130, ox - 90, match=.5, curvy=True); q.put(town[:, ::-1], shore[:, ::-1], oy + H - 1130, ox - 90 - W + 40, match=.5, curvy=True)
    fill(q, where((H - 108, H + PAD[3], -512, 1536)), [*lie(home, meadow), *lie(town, grass), *lie(home, bush)], seed=9, most=160, lap=40, match=.3, curvy=True)
    # Arriba: cielo de la propia lámina, y la copa del árbol terminada con sus mismos racimos de hojas.
    q.known[:oy] = True; q.close(); q.melt(); blue = np.median(home[1:9, 600:740].reshape(-1, 3), 0); rnd = np.random.default_rng(3); grain = nd.gaussian_filter(rnd.normal(0, 1, (FH, FW)), 1.1) * .02
    top = np.zeros((FH, FW), bool); top[:oy] = True; deep = smooth(oy, 0, np.arange(FH))[:, None, None]; sky = blue * (1 - deep * .05) + grain[..., None]; q.im[top] = sky[top]
    seam = np.array([nd.gaussian_filter1d(q.im[oy + 1:oy + 7, :, i].mean(0), 30) for i in range(3)]).T; near = (np.abs(seam - blue).sum(1) < .2)[None, :, None]; k = smooth(oy - 70, oy, np.arange(FH))[:, None, None]; q.im[:oy] += ((seam - blue)[None] * near * k)[:oy]
    out = np.clip(q.im, 0, 1); crown(out, home, town); clouds(out, home); return np.clip(out, 0, 1)

def cutout(im, points, grow=0):
    """Un racimo o una nube, recortado por su contorno."""
    m = poly(points, im.shape[:2]); xs, ys = zip(*points); box = np.s_[max(0, min(ys) - 4):max(ys) + 5, max(0, min(xs) - 4):max(xs) + 5]; return im[box], nd.gaussian_filter(m.astype(np.float32), .8)[box]
def stamp(out, piece, cx, cy, flip=False, size=1., turn=0.):
    im, a = piece; form = Image.fromarray((np.dstack([im, a]) * 255).astype(np.uint8))
    if flip: form = form.transpose(Image.FLIP_LEFT_RIGHT)
    if size != 1: form = form.resize((int(form.width * size), int(form.height * size)), Image.LANCZOS)
    if turn: form = form.rotate(turn, Image.BICUBIC, expand=True)
    p = np.asarray(form, np.float32) / 255; h, w = p.shape[:2]; y0, x0 = int(cy - h / 2), int(cx - w / 2); Y0, X0, Y1, X1 = max(0, y0), max(0, x0), min(out.shape[0], y0 + h), min(out.shape[1], x0 + w)
    if Y1 <= Y0 or X1 <= X0: return
    p = p[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; spot = out[Y0:Y1, X0:X1]; spot += (p[..., :3] - spot) * p[..., 3:]
TUFT = [(97, 75), (107, 55), (105, 40), (132, 25), (155, 22), (170, 10), (205, 10), (240, 15), (265, 22), (282, 45), (290, 62), (275, 75), (272, 95), (240, 100), (220, 108), (190, 113), (170, 110), (140, 103), (125, 100), (120, 90)]
def crown(out, home, town):
    """La copa del árbol grande, que la hoja corta por arriba: se cierra con sus mismos racimos, los de atrás más en sombra."""
    from capas import tidy
    m = tidy((home * 255).astype(np.uint8), poly(TUFT), 7); ys, xs = np.nonzero(m); box = np.s_[ys.min() - 3:ys.max() + 4, xs.min() - 3:xs.max() + 4]; leaf = (home[box], nd.gaussian_filter(m.astype(np.float32), .7)[box]); dark = (np.clip(leaf[0] * np.array([.80, .84, .80], np.float32), 0, 1), leaf[1]); rnd = np.random.default_rng(6); oy, ox = PAD[1], PAD[0]
    dome = lambda x: 118 * max(0, 1 - (x / 400) ** 2) ** .7
    for row, (piece, step) in enumerate(((dark, 88), (leaf, 104), (dark, 120), (leaf, 112), (leaf, 128))):
        rise = [1., .82, .52, .40, .06][row]
        for x in np.arange(-350 + row % 2 * 50, 361, step):
            x += rnd.uniform(-16, 16); stamp(out, piece, ox + x, oy - dome(x) * rise + 14 + rnd.uniform(-6, 6), rnd.random() < .5, rnd.uniform(.72, .98), rnd.uniform(-14, 14))
def clouds(out, home):
    """Dos nubes de la propia lámina en el cielo de arriba."""
    from capas import tidy
    for pts, at in (([(738, 62), (770, 38), (790, 30), (815, 10), (850, 12), (880, 40), (886, 56), (880, 63), (745, 66)], ((640, 70, .8, 0), (1300, 50, 1., 1), (-420, 60, 1.1, 0))),):
        m = tidy((home * 255).astype(np.uint8), poly(pts), 5); ys, xs = np.nonzero(m); box = np.s_[ys.min() - 3:ys.max() + 4, xs.min() - 3:xs.max() + 4]; one = (home[box], nd.gaussian_filter(m.astype(np.float32), 1.6)[box])
        for x, y, size, flip in at: stamp(out, one, PAD[0] + x, y, flip, size)

# ---------- Qué es cada cosa dentro de la lámina ----------
bar = lambda x, y0, y1, w=5: [(x - w, y0), (x + w, y0), (x + w, y1), (x - w, y1)]
EDGE = [(175, 765), (285, 801), (567, 727), (580, 727)]      # el canto del altillo, visto en el suelo de abajo
LOFT = [[(176, 455), (188, 455), (266, 491), (266, 503), (176, 468)], bar(181, 460, 513), bar(206, 470, 523), bar(227, 478, 532), [(170, 509), (266, 543), (266, 578), (240, 562), (200, 546), (168, 537)], bar(276, 486, 577, 12), [(285, 491), (564, 419), (566, 433), (286, 505)],
        *(bar(x, y - 22, y + 24) for x, y in ((321, 513), (360, 503), (396, 494), (433, 485), (468, 476), (502, 468), (534, 460))), [(272, 541), (569, 468), (569, 501), (540, 509), (272, 578)], bar(568, 410, 476, 11)]
STAIR = [[(572, 423), (582, 423), (640, 488), (663, 560), (647, 562), (632, 505), (580, 441)], bar(597, 455, 500), bar(619, 482, 542), bar(633, 512, 568), [(567, 474), (580, 470), (640, 552), (640, 705), (620, 703), (622, 614), (568, 498)], [(636, 562), (664, 562), (664, 720), (636, 718)]]
FENCES = [([(65, 745), (84, 748), (104, 779), (128, 782), (128, 852), (112, 848), (100, 838), (80, 822), (66, 800)], [(65, 795), (100, 835), (128, 855)]),
          ([(68, 826), (82, 823), (98, 828), (100, 842), (110, 852), (118, 845), (132, 843), (140, 850), (152, 850), (165, 862), (180, 866), (190, 878), (185, 888), (200, 896), (202, 905), (220, 898), (240, 906), (242, 920), (300, 935), (345, 938), (355, 930), (370, 925), (380, 917), (398, 914), (412, 920), (420, 915), (435, 922), (446, 940), (500, 932), (560, 918), (605, 900), (606, 890), (628, 882), (647, 892), (647, 994), (628, 996), (560, 1015), (480, 1028), (380, 1030), (280, 1015), (200, 990), (130, 950), (90, 900), (82, 920), (68, 915)], [(68, 905), (130, 965), (200, 995), (300, 1020), (420, 1032), (560, 1018), (647, 996)]),
          ([(741, 866), (760, 858), (772, 861), (800, 845), (840, 818), (870, 790), (900, 752), (910, 740), (916, 726), (930, 722), (948, 730), (948, 835), (938, 836), (930, 822), (900, 870), (850, 915), (782, 952), (782, 960), (775, 958), (765, 945), (742, 928)], [(741, 960), (782, 960), (850, 920), (910, 870), (948, 836)])]
FLOORS = [[(100, 767), (200, 721), (300, 690), (440, 645), (458, 640), (560, 665), (605, 677), (622, 703), (640, 720), (668, 720), (758, 698), (905, 752), (925, 775), (905, 808), (850, 855), (775, 908), (760, 930), (735, 934), (660, 955), (630, 962), (560, 980), (425, 990), (300, 980), (215, 958), (150, 928), (105, 885), (100, 850), (115, 840), (118, 800)], [(187, 447), (437, 392), (457, 388), (560, 416), (568, 430), (567, 474), (285, 548), (175, 512)]]
INSIDE = [(78, 500), (95, 470), (165, 425), (178, 430), (188, 330), (215, 260), (262, 215), (320, 188), (400, 176), (460, 182), (540, 206), (640, 262), (700, 300), (800, 345), (880, 395), (938, 440), (940, 700), (948, 730), (948, 835), (900, 870), (850, 915), (782, 952), (700, 955), (646, 994), (480, 1028), (380, 1030), (200, 990), (90, 900), (66, 915), (66, 745), (74, 740)]
GLASS = [[(190, 432), (190, 320), (215, 262), (262, 222), (312, 214), (370, 224), (415, 262), (438, 318), (438, 372)], [(97, 742), (97, 612), (140, 572), (190, 548), (238, 556), (264, 612), (264, 672)], [(548, 358), (550, 306), (566, 284), (592, 278), (616, 288), (630, 318), (630, 372)], [(803, 586), (803, 528), (816, 506), (840, 499), (866, 508), (882, 536), (882, 606)]]
PLAIN = [[(522, 360), (640, 376), (642, 404), (522, 386)], [(768, 592), (896, 624), (896, 648), (768, 616)], [(466, 268), (516, 268), (516, 336), (466, 336)], [(722, 482), (772, 482), (772, 550), (722, 550)], [(560, 405), (700, 405), (765, 560), (765, 710), (625, 710), (625, 560)]]
ROOF = [(48, 520), (48, 470), (90, 430), (150, 390), (180, 330), (215, 230), (290, 145), (370, 110), (400, 80), (480, 62), (570, 50), (640, 60), (720, 80), (780, 110), (808, 160), (815, 215), (880, 270), (930, 340), (965, 420), (955, 455), (948, 465), (948, 960), (780, 1000), (640, 1100), (270, 1095), (60, 960), (60, 520)]
def tell():
    """`sala_`: dentro, pared y suelo · `capa_home_`: qué va por delante de qué · `vida_`: hojas que se mueven, agua y madera que no."""
    import laminas as lam
    from capas import code
    im = load('dew-home'); ox, oy = PAD[0], PAD[1]; FH, FW = FULL; hs = lam.rgb2hsv(im); h, s, v = hs[..., 0], hs[..., 1], hs[..., 2]
    glass = np.logical_or.reduce([poly(p) for p in GLASS]); inside = poly(INSIDE); floors = np.logical_or.reduce([poly(p) for p in FLOORS]); front = np.logical_or.reduce([poly(p) for p in (*LOFT, *STAIR)] + [poly(p) for p, _ in FENCES]); plain = np.logical_or.reduce([poly(p) for p in PLAIN])
    plaster = inside & ~glass & ~floors & ~front & ~plain & (h > .03) & (h < .135) & (s < .43) & (v > .66); plaster = nd.binary_closing(nd.binary_opening(nd.binary_closing(plaster, iterations=1), iterations=2), iterations=4) & ~plain & ~front; lab, n = nd.label(plaster); size = np.bincount(lab.ravel()); size[0] = 0; plaster = size[lab] > 900; wall = nd.binary_fill_holes(plaster) & ~plain; wall[770:] = False
    olive = nd.binary_opening((h > .14) & (s > .3), iterations=1); floor = floors & ~front & ~nd.binary_dilation(olive, iterations=2)
    at = np.s_[oy:oy + H, ox:ox + W]; full = np.zeros((FH, FW, 3), np.float32)
    for i, (m, soft) in enumerate(((inside & ~glass, 3), (wall, 1.4), (floor, 1.))): full[at + (i,)] = np.clip(nd.gaussian_filter(m.astype(np.float32), soft), 0, 1)
    save = lambda name, a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((FW // 2, FH // 2), Image.BOX).save(f'{ART}{name}.webp', lossless=True, method=6)
    save('sala_dewmeadow', full); l = im @ np.array([.32, .56, .12]); path = f'{ART}salas.json'
    book = json.load(open(path)) if os.path.exists(path) else {}; book['dewmeadow'] = {'floor': round(float(l[floor].mean()), 3), 'wall': round(float(l[wall].mean()), 3)}; json.dump(book, open(path, 'w')); print(book['dewmeadow'])
    # Las capas, en puntos de la lámina con sus márgenes.
    whole = np.asarray(Image.open(f'{ART}home_dewmeadow.webp').convert('RGB'), np.float32) / 255; out = np.full((FH, FW), 255, np.uint8); part = out[at]; part[poly(ROOF) & ~floors] = 0; out[:oy + 250][:, :] = np.where(out[:oy + 250] == 255, 0, out[:oy + 250]); part[floors] = 255
    x = np.arange(W); put = lambda shape, foot: part.__setitem__(poly(shape), np.broadcast_to(code(np.interp(x, *zip(*foot)) + oy, FH), (H, W))[poly(shape)])
    for p in LOFT: put(p, EDGE)
    for p in STAIR: put(p, [(0, 722), (W, 722)])
    for p, foot in FENCES: put(p, foot)
    blue = (nd.gaussian_filter(whole[..., 1] - whole[..., 0], 1.5) > .028) & (nd.gaussian_filter(whole[..., 2] - whole[..., 0], 1.5) > -.05); blue[:oy + 1290] = False; blue = nd.binary_opening(nd.binary_closing(blue, iterations=3), iterations=4); lab, n = nd.label(blue); size = np.bincount(lab.ravel()); size[0] = 0; water = size[lab] > 5000; out[water] = 0
    Image.fromarray(out[1::2, 1::2]).convert('RGB').save(f'{ART}capa_home_dewmeadow.webp', lossless=True, quality=100, method=6)
    # Lo que tiene vida: copas y matas, agua, y lo que es casa.
    g = whole; leaf = nd.binary_closing((g[..., 1] - np.maximum(g[..., 0] * .93, g[..., 2] * 1.05) > -.01) & (g[..., 1] > g[..., 2] + .06), iterations=3); tree = np.zeros((FH, FW), bool)
    Y, X = np.ogrid[0:FH, 0:FW]
    for cx, cy, rx, ry in CROWNS: tree |= ((X - ox - cx) / rx) ** 2 + ((Y - oy - cy) / ry) ** 2 < 1
    firm = np.zeros((FH, FW), bool); firm[at] = poly(ROOF); life = np.dstack([nd.gaussian_filter((tree & leaf & ~firm).astype(np.float32), 5), nd.gaussian_filter(water.astype(np.float32), 2), nd.gaussian_filter(firm.astype(np.float32), 2)]); save('vida_dewmeadow', life)
CROWNS = [(0, 30, 445, 185), (944, 80, 86, 82), (1080, 80, 86, 82), (905, 1430, 145, 145), (1140, 1430, 145, 145), (30, 440, 62, 60), (1000, 480, 60, 95)]      # centro y radios de cada copa: las mismas que en paper.js

# ---------- La plaza ----------
TOWN_WATER = [[(0, 1316), (85, 1263), (145, 1205), (215, 1174), (268, 1144), (322, 1110), (375, 1077), (400, 1040), (440, 1000), (530, 1000), (585, 1060), (600, 1095), (540, 1115), (445, 1140), (400, 1175), (350, 1225), (300, 1290), (216, 1300), (138, 1350), (120, 1420), (0, 1440)], [(1024, 715), (945, 725), (960, 770), (940, 800), (900, 830), (850, 850), (790, 880), (760, 900), (800, 935), (826, 965), (878, 963), (946, 928), (1024, 871)]]
TOWN_CROWNS = [(205, 40, 250, 130), (60, 770, 120, 130), (768, 215, 92, 72), (950, 1120, 100, 100), (935, 130, 120, 75)]      # las mismas que en scene.js
TOWN_FIRM = [[(0, 400), (60, 300), (80, 230), (150, 195), (300, 200), (320, 160), (370, 150), (440, 160), (465, 220), (540, 290), (575, 360), (560, 500), (560, 590), (520, 670), (60, 690), (60, 560), (0, 520)], [(690, 420), (740, 360), (760, 290), (820, 270), (890, 280), (960, 350), (1024, 400), (1024, 560), (940, 610), (730, 590)], [(385, 890), (430, 910), (560, 930), (545, 840), (600, 845), (720, 860), (830, 930), (830, 1025), (660, 1095), (610, 1080), (540, 1020), (420, 1010), (385, 1000)]]
def plaza():
    """La lámina de Codex sin tocar y su capa de vida: hojas, agua y obra."""
    town = load('dew-village'); g = town; Y, X = np.ogrid[0:H, 0:W]; leaf = nd.binary_closing((g[..., 1] - np.maximum(g[..., 0] * .93, g[..., 2] * 1.05) > -.01) & (g[..., 1] > g[..., 2] + .06), iterations=3)
    bloom = (g.min(2) > .72) & (((X - 768) / 92) ** 2 + ((Y - 215) / 72) ** 2 < 1.2); tree = np.zeros((H, W), bool)
    for cx, cy, rx, ry in TOWN_CROWNS: tree |= ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 < 1
    blue = (nd.gaussian_filter(g[..., 1] - g[..., 0], 1.5) > .03) & (nd.gaussian_filter(g[..., 2] - g[..., 0], 1.5) > -.03); water = nd.binary_opening(nd.binary_closing(blue & np.logical_or.reduce([poly(p) for p in TOWN_WATER]), iterations=3), iterations=3); lab, _ = nd.label(water); size = np.bincount(lab.ravel()); size[0] = 0; water = size[lab] > 1500
    firm = np.logical_or.reduce([poly(p) for p in TOWN_FIRM]); life = np.dstack([nd.gaussian_filter(m.astype(np.float32), r) for m, r in ((tree & (leaf | bloom) & ~firm, 4), (water, 2), (firm & ~(tree & leaf & (Y < 200)), 2))])
    Image.fromarray((np.clip(life, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.BOX).save(f'{ART}vida_dewmeadow_plaza.webp', lossless=True, method=6)
    Image.fromarray((town * 255).astype(np.uint8)).save(f'{ART}scene_dewmeadow_plaza.webp', quality=88, method=6); print(os.path.getsize(f'{ART}scene_dewmeadow_plaza.webp') // 1024, 'KB')

# ---------- Lo que se lleva encima ----------
def utiles():
    """La mochila, el martillo, el móvil, el cuaderno y el amuleto, tal cual, al tamaño de la pantalla; y el plano de la pradera."""
    at = ROOT + '/NIDOV6/assets/'
    for name, to in dict(satchel='satchel', mallet='mallet', pocket='pocket', notebook='notebook', **{'wood-charm': 'charm'}).items():
        im = Image.open(f'{at}objects/{name}.webp').convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 12)).getbbox()); side = max(im.size); out = Image.new('RGBA', (side, side)); out.paste(im, ((side - im.width) // 2, (side - im.height) // 2)); out.resize((216, 216), Image.LANCZOS).save(f'{ART}util_{to}.webp', quality=90, method=6)
    Image.open(at + 'world/dew-map.webp').convert('RGB').resize((815, 1086), Image.LANCZOS).save(f'{ART}mapa_dewmeadow.webp', quality=86, method=6)

if __name__ == '__main__':
    import laminas as lam
    want = sys.argv[1:] or ['casa']
    if 'capas' in want and 'casa' not in want: tell()
    if 'casa' in want: lam.save(house(), f'{ART}home_dewmeadow.webp', q=88); print(os.path.getsize(f'{ART}home_dewmeadow.webp') // 1024, 'KB'); tell()
    if 'plaza' in want: plaza()
    if 'utiles' in want: utiles()
