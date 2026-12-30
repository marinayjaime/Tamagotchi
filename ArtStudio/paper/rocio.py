"""Dewmeadow con el arte de NIDO V6: la casa de dos plantas entera y su paisaje continuado con lo que Codex pintó para ese bioma.

    python rocio.py [casa] [capas] [utiles]   → Art/paper/home_dewmeadow.webp, scene_dewmeadow_plaza.webp, vivo_, vida_, sala_, capa_home_ …

El terreno lo hace `rocio_terreno.py`; lo que se mueve, `vivo.py`. `capas`: solo qué va por delante de qué.
Las láminas de NIDOV6 no se tocan. En un móvil de pie se ve la lámina de Codex tal cual; lo añadido son los márgenes de arriba, de abajo y de los lados."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); V6 = ROOT + '/NIDOV6/assets/'; ART = os.environ.get('SALIDA', ROOT + '/Art/paper') + '/'
W, H = 1024, 1536; PAD = (512, 160, 512, 400); FULL = (PAD[1] + H + PAD[3], PAD[0] + W + PAD[2])
load = lambda name: np.asarray(Image.open(f'{V6}world/{name}.webp').convert('RGB'), np.float32) / 255

def poly(points, shape=(H, W), big=1):
    m = Image.new('L', (shape[1] * big, shape[0] * big)); ImageDraw.Draw(m).polygon([(x * big, y * big) for x, y in points], fill=255); m = m if big == 1 else m.resize(shape[::-1], Image.BOX); return np.asarray(m) > 127
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------- Qué es cada cosa dentro de la lámina ----------
bar = lambda x, y0, y1, w=5: [(x - w, y0), (x + w, y0), (x + w, y1), (x - w, y1)]
EDGE = [(175, 765), (285, 801), (567, 727), (580, 727)]      # el canto del altillo, visto en el suelo de abajo
# Medido sobre la lámina, listón a listón: con un punto de más, el mueble de detrás enseña un reborde de suelo.
post = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
LOFT = [[(178.5, 456.5), (266, 491.5), (266, 502.5), (178.5, 467.5)], post(179, 186, 460, 515), post(208, 215.5, 472, 527), post(228.5, 236.5, 480, 535), [(174, 510), (266, 546), (266, 576), (240, 562), (200, 546), (174, 536)], post(265.5, 286, 487, 577), [(286, 489), (559, 420), (559, 433), (286, 502)],
        *(post(x0, x1, y - 22, y + 24) for x0, x1, y in ((317, 325, 513), (356, 364.5, 503), (393, 400.5, 494), (429.5, 437.5, 485), (465, 472.5, 476), (498.5, 506, 468), (531.5, 538.5, 460))), [(286, 545), (569, 474), (569, 501), (540, 509), (286, 575)], post(558, 579, 410, 476)]
STAIR = [[(574, 425), (600, 447), (630, 485), (650, 525), (661, 565), (647.5, 565), (640, 535), (620, 495), (595, 462), (574, 437.5)], post(593, 601, 455, 502), post(616.5, 624.5, 487, 545), post(630, 637.5, 512, 568), [(569, 474), (592, 490), (607, 512), (630, 550), (638, 566), (638, 706), (621, 706), (621, 600), (612, 570), (590, 530), (569, 500)], post(636.5, 664, 564, 719)]
FENCES = [([(65, 745), (84, 748), (104, 779), (128, 782), (128, 852), (112, 848), (100, 838), (80, 822), (66, 800)], [(65, 795), (100, 835), (128, 855)]),
          ([(68, 826), (82, 823), (98, 828), (100, 842), (110, 852), (118, 845), (132, 843), (140, 850), (152, 850), (165, 862), (180, 866), (190, 878), (185, 888), (200, 896), (202, 905), (220, 898), (240, 906), (242, 920), (300, 935), (345, 938), (355, 930), (370, 925), (380, 917), (398, 914), (412, 920), (420, 915), (435, 922), (446, 940), (500, 932), (560, 918), (605, 900), (606, 890), (628, 882), (647, 892), (647, 994), (628, 996), (560, 1015), (480, 1028), (380, 1030), (280, 1015), (200, 990), (130, 950), (90, 900), (82, 920), (68, 915)], [(68, 905), (130, 965), (200, 995), (300, 1020), (420, 1032), (560, 1018), (647, 996)]),
          ([(741, 866), (760, 858), (772, 861), (800, 845), (840, 818), (870, 790), (900, 752), (910, 740), (916, 726), (930, 722), (948, 730), (948, 835), (938, 836), (930, 822), (900, 870), (850, 915), (782, 952), (782, 960), (775, 958), (765, 945), (742, 928)], [(741, 960), (782, 960), (850, 920), (910, 870), (948, 836)])]
FLOORS = [[(100, 767), (200, 721), (300, 690), (440, 645), (458, 640), (560, 665), (605, 677), (622, 703), (640, 720), (668, 720), (758, 698), (905, 752), (925, 775), (905, 808), (850, 855), (775, 908), (760, 930), (735, 934), (660, 955), (630, 962), (560, 980), (425, 990), (300, 980), (215, 958), (150, 928), (105, 885), (100, 850), (115, 840), (118, 800)], [(187, 447), (437, 392), (457, 388), (560, 416), (568, 430), (567, 474), (285, 548), (175, 512)]]
INSIDE = [(78, 500), (95, 470), (165, 425), (178, 430), (188, 330), (215, 260), (262, 215), (320, 188), (400, 176), (460, 182), (540, 206), (640, 262), (700, 300), (800, 345), (880, 395), (938, 440), (940, 700), (948, 730), (948, 835), (900, 870), (850, 915), (782, 952), (700, 955), (646, 994), (480, 1028), (380, 1030), (200, 990), (90, 900), (66, 915), (66, 745), (74, 740)]
GLASS = [[(190, 432), (190, 320), (215, 262), (262, 222), (312, 214), (370, 224), (415, 262), (438, 318), (438, 372)], [(97, 742), (97, 612), (140, 572), (190, 548), (238, 556), (264, 612), (264, 672)], [(548, 358), (550, 306), (566, 284), (592, 278), (616, 288), (630, 318), (630, 372)], [(803, 586), (803, 528), (816, 506), (840, 499), (866, 508), (882, 536), (882, 606)]]
PLAIN = [[(522, 360), (640, 376), (642, 404), (522, 386)], [(768, 592), (896, 624), (896, 648), (768, 616)], [(466, 268), (516, 268), (516, 336), (466, 336)], [(722, 482), (772, 482), (772, 550), (722, 550)], [(560, 405), (700, 405), (765, 560), (765, 710), (625, 710), (625, 560)]]
ROOF = [(48, 520), (48, 470), (90, 430), (150, 390), (180, 330), (215, 230), (290, 145), (370, 110), (400, 80), (480, 62), (570, 50), (640, 60), (720, 80), (780, 110), (808, 160), (815, 215), (880, 270), (930, 340), (965, 420), (955, 455), (948, 465), (948, 960), (780, 1000), (640, 1100), (270, 1095), (60, 960), (60, 520)]

LEVEL = 251      # del suelo del altillo al de abajo, en vertical sobre la lámina

def tell():
    """`sala_`: dentro, pared y suelo · `capa_home_`: qué va por delante de qué."""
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
    x = np.arange(W); put = lambda shape, foot: (lambda m: part.__setitem__(m, np.broadcast_to(code(np.interp(x, *zip(*foot)) + oy, FH), (H, W))[m]))(poly(shape, big=4))
    for p in LOFT: put(p, EDGE)
    for p in STAIR: put(p, [(0, 722), (W, 722)])
    for p, foot in FENCES: put(p, foot)
    blue = (nd.gaussian_filter(whole[..., 1] - whole[..., 0], 1.5) > .028) & (nd.gaussian_filter(whole[..., 2] - whole[..., 0], 1.5) > -.05); blue[:oy + 1290] = False; blue = nd.binary_opening(nd.binary_closing(blue, iterations=3), iterations=4); lab, n = nd.label(blue); size = np.bincount(lab.ravel()); size[0] = 0; water = size[lab] > 5000; out[water] = 0
    # El suelo del altillo tapa lo que haya debajo, pero recibe sombra: su distancia va en el verde y el rojo sigue diciendo «suelo».
    hide = out.copy(); up = np.zeros((FH, FW), bool); up[at] = poly(FLOORS[1], big=4); up &= out == 255; hide[up] = np.broadcast_to(code(np.arange(FH)[:, None] + LEVEL - 12., FH), (FH, FW))[up]
    Image.fromarray(np.dstack([out, hide, out])).save(f'{ART}capa_home_dewmeadow.webp', lossless=True, quality=100, method=6)

# ---------- La plaza ----------
TOWN_WATER = [[(0, 1316), (85, 1263), (145, 1205), (215, 1174), (268, 1144), (322, 1110), (375, 1077), (400, 1040), (440, 1000), (530, 1000), (585, 1060), (600, 1095), (540, 1115), (445, 1140), (400, 1175), (350, 1225), (300, 1290), (216, 1300), (138, 1350), (120, 1420), (0, 1440)], [(1024, 715), (945, 725), (960, 770), (940, 800), (900, 830), (850, 850), (790, 880), (760, 900), (800, 935), (826, 965), (878, 963), (946, 928), (1024, 871)]]
TOWN_FIRM = [[(0, 400), (60, 300), (80, 230), (150, 195), (300, 200), (320, 160), (370, 150), (440, 160), (465, 220), (540, 290), (575, 360), (560, 500), (560, 590), (520, 670), (60, 690), (60, 560), (0, 520)], [(690, 420), (740, 360), (760, 290), (820, 270), (890, 280), (960, 350), (1024, 400), (1024, 560), (940, 610), (730, 590)], [(385, 890), (430, 910), (560, 930), (545, 840), (600, 845), (720, 860), (830, 930), (830, 1025), (660, 1095), (610, 1080), (540, 1020), (420, 1010), (385, 1000)]]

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
    if 'casa' in want: import vivo; vivo.main()
    if 'casa' in want or 'capas' in want: tell()
    if 'utiles' in want: utiles()
