"""Las capas de cada lámina: qué está de pie (matas, árboles, vallas, faroles, rocas) y a qué distancia, y dónde puede caer una sombra.

La lámina sigue siendo una sola hoja; al lado lleva otra del mismo tamaño, en gris, que dice de cada punto a qué capa pertenece:
0, ni tapa ni recibe sombra (cielo, mar, estanque) · 255, suelo · 1 a 254, algo de pie cuyo pie está en la fila (valor - 1) / 253 · 1.12 del alto.
Con eso la escena da a cada mata su profundidad: lo que está detrás queda tapado y su silueta echa sombra con la luz de cada hora.

    python capas.py [prados] [jardines] [casas] [prado:mistwood …]   → Art/paper/capa_*.webp y Art/paper/capas.json
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jardines import SPOTS, FROM, POND, FIELD, FU, FV, sky_mask
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../Art/paper/'); REACH = 1.12; GROUND = 255
code = lambda foot, H: np.clip(np.round(np.asarray(foot, np.float32) / H / REACH * 253) + 1, 1, 254).astype(np.uint8)

def cut(shape, points):
    """Un recorte a mano: polígono o caja (x0, y0, x1, y1)."""
    from PIL import ImageDraw
    if len(points) == 4 and not hasattr(points[0], '__len__'): x0, y0, x1, y1 = points; points = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    m = Image.new('L', shape[::-1]); ImageDraw.Draw(m).polygon([tuple(p) for p in points], fill=255); return np.asarray(m) > 0
def tidy(im, mask, loose=9):
    """Ajusta el recorte a mano al borde pintado: lo de muy dentro es suyo, lo de muy fuera no, y el canto lo decide el color."""
    import cv2
    ys, xs = np.nonzero(mask); pad = 34; box = (slice(max(0, ys.min() - pad), ys.max() + pad), slice(max(0, xs.min() - pad), xs.max() + pad)); part, m = im[box], mask[box]
    core = nd.binary_erosion(m, iterations=loose); far = ~nd.binary_dilation(m, iterations=loose - 2); g = np.where(m, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8); g[far] = cv2.GC_BGD; g[core] = cv2.GC_FGD
    if core.sum() < 30: return mask
    cv2.grabCut(cv2.cvtColor(part, cv2.COLOR_RGB2BGR), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); out = np.zeros_like(mask); k = (g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD); k = nd.binary_opening(nd.binary_fill_holes(k) if core.sum() > 4000 else k); out[box] = k; return out

# ---------- Jardines ----------
def boards(base, high):
    """Los tablones de delante de cada bancal: tapan el pie de lo sembrado y no reciben su sombra."""
    return [([(d[0] - 34 * k, d[1]), (c[0] + 34 * k, c[1]), (c[0] + 34 * k, c[1] + high * k), (d[0] - 34 * k, d[1] + high * k)], max(c[1], d[1]) + high * k, 0) for a, b, c, d in SPOTS[base]['beds'] for k in [(c[1] + 700) / 1600]]
# [recorte, fila del pie (o línea de puntos), si se ajusta al borde pintado]
STANDS = {
    'mistwood': [
        ([(790, 470), (795, 405), (850, 398), (900, 412), (893, 470), (872, 528), (820, 528)], 530, 1), ((716, 448, 800, 526), 527, 1), ([(1012, 480), (1110, 478), (1112, 540), (1088, 580), (1040, 580)], 582, 1), ([(765, 535), (780, 515), (806, 515), (818, 536)], 538, 1),
        ([(724, 603), (745, 603), (747, 622), (781, 645), (781, 638), (806, 638), (806, 662), (855, 705), (855, 702), (882, 702), (884, 735), (928, 778), (928, 771), (960, 771), (962, 800), (988, 835), (988, 830), (1021, 830), (1021, 935), (990, 935), (988, 885), (962, 855), (958, 870), (927, 870), (926, 845), (884, 792), (856, 790), (853, 760), (806, 710), (782, 712), (780, 690), (745, 648), (725, 648)], [(724, 650), (792, 713), (868, 792), (942, 870), (1021, 936)], 1),
        ([(952, 903), (980, 903), (984, 925), (1000, 880), (1012, 890), (1000, 960), (982, 1000), (982, 1016), (954, 1016), (952, 990), (902, 1022), (902, 1085), (870, 1085), (868, 1050), (800, 1092), (800, 1068), (868, 1030), (868, 1012), (800, 1030), (800, 1008), (870, 975), (870, 952), (902, 952), (902, 965), (952, 940)], [(800, 1102), (885, 1087), (1000, 1014)], 1),
        ([(207, 900), (240, 900), (242, 940), (298, 990), (298, 978), (330, 978), (332, 1000), (438, 1022), (438, 1002), (471, 1002), (473, 1026), (530, 1036), (530, 1060), (473, 1052), (474, 1090), (540, 1105), (540, 1125), (474, 1112), (472, 1145), (440, 1145), (438, 1095), (330, 1068), (330, 1102), (300, 1100), (298, 1040), (242, 990), (238, 1040), (208, 1036)], [(207, 1036), (315, 1100), (455, 1146), (540, 1166)], 1),
        ([(815, 1100), (850, 1060), (905, 1050), (955, 1080), (945, 1130), (900, 1152), (850, 1152)], 1154, 1), ([(910, 1040), (960, 1005), (1020, 1040), (1012, 1080), (960, 1096), (915, 1090)], 1110, 1), ([(1000, 1000), (1030, 940), (1058, 860), (1075, 900), (1110, 930), (1105, 1050), (1060, 1085), (1010, 1080)], 1100, 1),
        ([(782, 1168), (790, 1136), (820, 1132), (848, 1150), (840, 1180), (800, 1182)], 1184, 1), ([(915, 1160), (930, 1115), (975, 1090), (1050, 1090), (1100, 1130), (1115, 1190), (1050, 1220), (960, 1222), (920, 1190)], 1226, 1), ([(835, 1160), (900, 1140), (990, 1160), (1000, 1215), (950, 1245), (890, 1245), (840, 1215)], 1250, 1), ([(985, 1245), (1010, 1190), (1050, 1200), (1090, 1240), (1060, 1292), (1010, 1290)], 1294, 1),
        ([(505, 1168), (530, 1164), (550, 1185), (548, 1208), (510, 1208)], 1210, 1), ([(345, 1240), (360, 1170), (400, 1136), (470, 1138), (510, 1170), (522, 1200), (510, 1235), (440, 1262), (390, 1290), (345, 1275)], 1280, 1), ([(412, 1290), (420, 1245), (465, 1233), (520, 1245), (540, 1285), (520, 1300), (440, 1302)], 1304, 1), ([(400, 1402), (420, 1330), (470, 1290), (530, 1320), (560, 1360), (560, 1402)], 1420, 1), ([(205, 1402), (240, 1340), (320, 1312), (400, 1330), (430, 1402)], 1440, 1)],
    'pearlcove': boards('pearlcove', 46) + [
        ([(5, 690), (40, 655), (100, 640), (145, 660), (145, 695), (166, 765), (150, 800), (85, 800), (68, 760), (98, 700), (62, 705), (55, 900), (52, 990), (8, 990)], 1000, 1), ([(0, 500), (60, 498), (110, 545), (185, 590), (165, 640), (120, 652), (40, 645), (0, 610)], 652, 1), ([(1002, 615), (1040, 595), (1090, 640), (1122, 690), (1122, 800), (1060, 810), (1025, 760), (1050, 700), (1010, 670)], 815, 1), ([(1068, 860), (1080, 820), (1122, 800), (1122, 1010), (1090, 1000), (1070, 940)], 1012, 1),
        ([(0, 940), (60, 920), (150, 970), (140, 1010), (90, 1080), (215, 1090), (130, 1130), (0, 1110)], 1112, 1), ([(0, 1125), (60, 1100), (110, 1115), (155, 1165), (150, 1220), (60, 1260), (0, 1260)], 1262, 1), ([(150, 1140), (200, 1100), (270, 1110), (330, 1170), (315, 1215), (220, 1225), (155, 1200)], 1228, 1), ([(140, 1170), (160, 1160), (190, 1170), (225, 1230), (290, 1210), (340, 1250), (345, 1340), (250, 1345), (180, 1350), (140, 1300)], 1348, 1), ([(38, 1275), (70, 1240), (130, 1245), (150, 1290), (240, 1270), (235, 1350), (160, 1345), (60, 1310)], 1352, 1), ([(0, 1290), (120, 1310), (190, 1345), (260, 1402), (0, 1402)], 1430, 1), ([(240, 1402), (270, 1350), (330, 1325), (385, 1385), (380, 1402)], 1424, 1),
        ([(349, 1172), (375, 1165), (402, 1172), (402, 1348), (350, 1348)], 1350, 1), ([(312, 1240), (345, 1205), (405, 1200), (405, 1235), (345, 1230), (322, 1252)], 1350, 1), ([(637, 1170), (665, 1164), (693, 1172), (690, 1338), (638, 1338)], 1340, 1), ([(633, 1205), (700, 1205), (740, 1235), (800, 1215), (820, 1220), (760, 1252), (700, 1235), (633, 1232)], 1340, 1),
        ([(735, 1200), (790, 1120), (850, 1115), (880, 1150), (850, 1215), (780, 1235)], 1238, 1), ([(682, 1320), (700, 1265), (760, 1240), (830, 1250), (840, 1320), (780, 1340), (700, 1345)], 1347, 1), ([(780, 1290), (815, 1160), (880, 1100), (935, 1065), (1000, 1070), (960, 1150), (900, 1200), (930, 1250), (880, 1330), (850, 1365), (790, 1350)], 1368, 1), ([(840, 1390), (900, 1290), (900, 1200), (980, 1165), (1122, 1130), (1122, 1402), (860, 1402)], 1430, 1), ([(990, 1130), (1010, 1070), (1025, 1030), (1060, 1060), (1100, 1110), (1060, 1150), (1010, 1150)], 1160, 1)],
    'starlitgrove': boards('starlitgrove', 40) + [
        ([(278, 540), (290, 505), (314, 505), (330, 560), (330, 614), (282, 614)], 616, 1), ([(150, 690), (165, 630), (190, 625), (215, 590), (245, 590), (256, 625), (215, 690), (180, 702)], 704, 1), ([(74, 775), (92, 705), (125, 705), (146, 775), (144, 845), (80, 845)], 847, 1), ([(1026, 815), (1040, 735), (1086, 735), (1097, 815), (1096, 884), (1032, 884)], 886, 1),
        ([(808, 485), (870, 470), (925, 500), (918, 545), (915, 590), (890, 606), (830, 612), (815, 580), (828, 550)], 612, 1), ([(515, 570), (540, 520), (610, 490), (665, 530), (660, 575), (610, 600), (540, 598)], 602, 1), ([(1022, 620), (1050, 575), (1110, 550), (1122, 560), (1122, 660), (1070, 670)], 672, 1), ([(0, 830), (55, 812), (95, 840), (60, 920), (30, 960), (0, 965)], 968, 1),
        ([(966, 1160), (1000, 1080), (1050, 1060), (1090, 1030), (1122, 1060), (1122, 1230), (1050, 1245), (980, 1200)], 1248, 1), ([(1042, 1000), (1060, 930), (1122, 890), (1122, 1040), (1060, 1040)], 1046, 1), ([(0, 1170), (60, 1140), (110, 1170), (100, 1230), (60, 1260), (0, 1270)], 1272, 1),
        ([(15, 1275), (32, 1260), (52, 1270), (54, 1292), (128, 1245), (128, 1225), (145, 1212), (160, 1222), (160, 1322), (132, 1322), (128, 1290), (55, 1330), (55, 1402), (18, 1402), (15, 1330), (0, 1330), (0, 1305), (15, 1300)], [(0, 1440), (35, 1415), (145, 1326)], 1), ([(142, 1165), (172, 1118), (205, 1160), (205, 1215), (228, 1235), (222, 1325), (160, 1325), (150, 1215)], 1328, 1),
        ([(868, 1230), (900, 1175), (925, 1130), (955, 1175), (958, 1230), (978, 1240), (975, 1318), (875, 1300)], 1322, 1), ([(438, 1370), (470, 1300), (560, 1260), (580, 1235), (640, 1230), (680, 1205), (755, 1250), (720, 1300), (680, 1370), (650, 1402), (450, 1402)], 1420, 1), ([(668, 1402), (700, 1330), (770, 1280), (850, 1262), (910, 1310), (930, 1402)], 1436, 1), ([(985, 1330), (1030, 1260), (1080, 1235), (1122, 1240), (1122, 1402), (990, 1402)], 1440, 1), ([(860, 1402), (900, 1320), (960, 1290), (1040, 1300), (1090, 1350), (1080, 1402)], 1446, 1)],
}
WATERS = {'mistwood': [(0, 1000), (70, 1000), (90, 1060), (140, 1080), (140, 1140), (190, 1165), (200, 1210), (260, 1240), (330, 1260), (350, 1290), (270, 1330), (200, 1402), (0, 1402)]}
def garden(base):
    im = np.asarray(Image.open(f'{ART}garden_{base}.webp').convert('RGB')); H, W = im.shape[:2]; out = np.full((H, W), GROUND, np.uint8); out[sky_mask(im.astype(np.float32) / 255, base) > .4] = 0
    if base in WATERS: out[cut((H, W), WATERS[base])] = 0
    todo = [(cut((H, W), p), foot, fit) for p, foot, fit in STANDS[base]]
    if base == 'mistwood':      # el arco ya estaba recortado
        x0, y0, x1, y1 = 490, 890, 830, 1215; a = np.zeros((H, W), bool); a[y0:y1, x0:x1] = np.asarray(Image.open(f'{ART}arco.webp').convert('RGBA'))[..., 3] > 127; todo.append((a, 1196, 0))
    lay(out, im, todo); return out
def lay(out, im, todo):
    """De atrás adelante: lo de delante manda."""
    H, W = out.shape; far = lambda foot: foot if np.isscalar(foot) else max(y for _, y in foot); x = np.arange(W)
    for m, foot, fit in sorted(todo, key=lambda t: far(t[1])):
        if fit: m = tidy(im, m, 7)
        row = np.full(W, foot, np.float32) if np.isscalar(foot) else np.interp(x, *zip(*sorted(foot))); out[m] = np.broadcast_to(code(row, H), (H, W))[m]

# ---------- Casas ----------
band = lambda x0, x1, y0, y1: (x0, y0, x1, y1)
CURVE = [(372, 1184), (500, 1218), (640, 1256), (800, 1264), (900, 1238), (1000, 1184), (1060, 1112), (1090, 1052)]
RAILS = {
    'mistwood': [([(20, 845), (355, 1022), (357, 1086), (322, 1092), (20, 905)], [(20, 960), (357, 1100)], 0), ([(812, 1018), (1060, 792), (1098, 795), (1098, 850), (870, 1062), (850, 1086), (812, 1080)], [(812, 1100), (1098, 905)], 0)],
    'pearlcove': [([(18, 740), (60, 850), (110, 932), (182, 1005), (270, 1058), (350, 1052), (470, 1104), (560, 1099), (722, 1102), (760, 1062), (830, 1003), (880, 902), (960, 842), (1050, 815), (1122, 818), (1122, 1402), (0, 1402), (0, 760)], [(0, 1180), (300, 1240), (720, 1262), (1122, 1220)], 0)],
    'starlitgrove': [(p, CURVE, 0) for p in ([(372, 1062), (375, 1050), (420, 1050), (470, 1075), (550, 1095), (600, 1105), (660, 1120), (740, 1132), (820, 1130), (900, 1105), (980, 1060), (1040, 1005), (1065, 960), (1060, 920), (1030, 890), (985, 880), (985, 873), (1040, 885), (1080, 930), (1087, 965), (1060, 1012), (1000, 1067), (940, 1107), (860, 1142), (780, 1159), (700, 1152), (600, 1124), (500, 1097), (400, 1072)],
        [(560, 1080), (600, 1050), (680, 1060), (735, 1130), (735, 1175), (650, 1120), (620, 1150), (590, 1200), (560, 1280), (500, 1270), (540, 1200)], [(388, 1100), (440, 1092), (484, 1130), (470, 1165), (400, 1180)], band(375, 408, 1060, 1186), band(427, 440, 1080, 1168), band(492, 508, 1095, 1198), band(610, 640, 1120, 1232), band(696, 711, 1140, 1232), band(772, 788, 1150, 1230), band(848, 861, 1145, 1217), band(928, 942, 1110, 1188), band(988, 1012, 1060, 1157), band(1032, 1045, 1010, 1112), band(965, 990, 878, 1052), band(922, 968, 866, 996))] }
def rails(base):
    """Lo que va por delante del suelo. En las cinco casas nuevas, el contorno que ha trazado Codex."""
    if base in RAILS: return RAILS[base]
    book = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../ArtDirectionHomes/geometry.json')))['homes'][base]; return [([tuple(p) for p in f['polygon']], [tuple(p) for p in f['foot']], 0) for f in book['foreground']]
def house(base):
    """La lámina del hogar con su paisaje (hogares.py). En las paredes no cae ninguna sombra: solo en el suelo de la sala y fuera."""
    from hogares import PAD, silhouette, OWN
    from salas import shells
    im = np.asarray(Image.open(f'{ART}home_{base}.webp').convert('RGB')); H, W = im.shape[:2]; dx, dy = PAD[0], PAD[1]; out = np.full((H, W), GROUND, np.uint8); move = lambda pts: [(x + dx, y + dy) for x, y in pts]
    room = np.zeros((H, W), bool); room[dy:dy + 1402, dx:dx + 1122] = silhouette(base); floor = cut((H, W), move(shells()[base]['floor'])); out[room & ~floor] = 0; out[:dy + 560][~room[:dy + 560]] = 0
    side = lambda p: move(p) if hasattr(p[0], '__len__') else (p[0] + dx, p[1] + dy, p[2] + dx, p[3] + dy)
    lay(out, im, [(cut((H, W), side(p)), foot + dy if np.isscalar(foot) else move(foot), fit) for p, foot, fit in rails(base)]); return out[1::2, 1::2]

# ---------- Prados ----------
def field(name):
    """Los prados están hechos de piezas sueltas: su capa sale exacta. Devuelve también las piezas, que echan sombra: [x0, y0, x1, y1, valor]."""
    from prados import pieces, SKIES
    W, H = FIELD; out = np.full((H, W), GROUND, np.uint8); base = np.asarray(Image.open(f'{ART}field_{name}.webp').convert('RGB').resize(FIELD, Image.LANCZOS), np.float32) / 255; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    if name in SKIES: out[:415] = 0
    if name in ('pearlcove', 'crystaloasis', 'cloudisles'):    # el mar y el cielo de las costas: lo azul de la propia lámina
        art = np.asarray(Image.open(f'{ART}prado_{name}.webp').convert('RGB'), np.float32) / 255; blue = (np.minimum(art[..., 2], art[..., 1]) - art[..., 0] > (.02 if name == 'cloudisles' else .10)) if name != 'cloudisles' else (art[..., 2] >= art[..., 1] - .005) & (art.mean(2) > .6); blue = nd.binary_opening(nd.binary_closing(blue, iterations=6), iterations=9); lab, n = nd.label(blue); size = np.bincount(lab.ravel()); size[0] = 0; out[size[lab] > 24000] = 0
    (cx, cy), (rx, ry) = POND['at'], POND['r']; out[np.hypot((xx - cx) / (rx * FU), (yy - cy) / (ry * FV)) < 1.03] = 0
    used, casts = {}, []
    for q, at, part, foot, _ in pieces(name):
        v = int(code(foot, H))
        while v in used and v < 250 and any(abs(v - w) == 0 and at[1].start < b[1].stop and b[1].start < at[1].stop and at[0].start < b[0].stop and b[0].start < at[0].stop for w, bs in used.items() for b in bs): v += 1
        used.setdefault(v, []).append(at); a = q['a'][part] > 127; out[at][a] = v
        if a.any(): ys, xs = np.nonzero(a); casts.append([int(at[1].start + xs.min()) // 2, int(at[0].start + ys.min()) // 2, int(at[1].start + xs.max()) // 2 + 1, int(at[0].start + ys.max()) // 2 + 1, v])
    return out[1::2, 1::2], casts

HOMES = [*RAILS, 'amberwood', 'cloudisles', 'crystaloasis', 'snowlantern']      # la de la Pradera del Rocío, en `rocio.py`
def main():
    want = sys.argv[1:] or ['prados', 'jardines', 'casas']; path = ART + 'capas.json'; book = json.load(open(path)) if os.path.exists(path) else {'reach': REACH, 'de': FROM, 'prados': {}}; done = []
    keep = lambda name, im: (Image.fromarray(im).convert('RGB').save(f'{ART}{name}.webp', lossless=True, quality=100, method=6), done.append((name, os.path.getsize(f'{ART}{name}.webp') // 1024)))
    if 'jardines' in want: [keep('capa_garden_' + b, garden(b)) for b in STANDS]
    [keep('capa_home_' + b, house(b)) for b in HOMES if 'casas' in want or 'casa:' + b in want]
    for b in FROM:
        if b != 'dewmeadow' and ('prados' in want or 'prado:' + b in want):      # el de la Pradera del Rocío, en `rocio_prado.py`
            im, casts = field(b); keep('capa_prado_' + b, im); book['prados'][b] = casts
    json.dump(book, open(path, 'w'), separators=(',', ':')); print(done)
if __name__ == '__main__': main()
