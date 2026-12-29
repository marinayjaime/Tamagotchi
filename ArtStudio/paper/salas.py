"""Lo que la casa pintada tiene por dentro: qué es sala, qué es pared y qué es suelo.

Las láminas del hogar son una sola hoja con su paisaje (hogares.py). Al lado va otra a la mitad de tamaño que dice de cada punto:
rojo, si está bajo techo (ahí no llueve ni nieva y manda la luz de casa) · verde, pared que se puede empapelar · azul, suelo que se puede cambiar.
El contorno del suelo y de los muros es el mismo con el que el motor coloca los muebles: se lee de HomeShell.swift, no se copia.

    python salas.py   → Art/paper/sala_<lámina>.webp y Art/paper/salas.json
"""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import laminas as lam
from hogares import PAD, FULL, H, W, OWN, drawn, silhouette
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('SALIDA', os.path.join(HERE, '../../Art/paper')) + '/'

def shells():
    """Puerta, suelo y muros de cada lámina, del motor."""
    text = open(os.path.join(HERE, '../../Packages/GameCore/Sources/GameCore/Home/HomeShell.swift'), encoding='utf8').read(); out = {}
    for name, body in re.findall(r'"(\w+)": Plate\((.*?)\]\]\)', text, re.S):
        door = tuple(map(float, re.search(r'door: \(([\d.]+), ([\d.]+)\)', body).groups())); panes = [tuple(map(int, p)) for p in re.findall(r'\((\d+), (\d+), (\d+), (\d+)\)', body.split('floor:')[0])]; floor, walls = body.split('walls:')
        pts = lambda s, n: [tuple(map(float, re.split(r',\s*', p))) for p in re.findall(r'\(([\d., ]+)\)', s) if len(p.split(',')) == n]
        out[name] = dict(door=door, floor=pts(floor.split('floor:')[1], 2), panes=panes, walls=[pts(w, 3) for w in re.findall(r'\[((?:\s*\([^()]*\),?)+)\]', walls + ']]')])
    return out

# Alféizares del mismo color que la pared.
SILLS = {'dewmeadow': [[(537, 518), (703, 522), (705, 552), (535, 547)], [(825, 565), (997, 607), (997, 629), (823, 587)]]}
# Las hornacinas del oasis, por su arco: el fondo es del mismo color que las molduras.
NICHES = [[(206, 532), (207, 398), (216, 345), (236, 292), (262, 252), (297, 222), (330, 250), (358, 292), (384, 340), (396, 372), (401, 484)], [(846, 484), (846, 372), (858, 330), (880, 285), (905, 252), (934, 228), (960, 258), (978, 300), (990, 350), (996, 400), (996, 540)], [(104, 652), (112, 560), (108, 470), (124, 400), (140, 345), (152, 372), (160, 420), (162, 632)]]
def bays(name, im, shell, area, h, s, v):
    """Los paños de pared de las casas nuevas, entre viga y viga."""
    import cv2
    floor = lam.poly((H, W), shell['floor']) > .5; near = nd.binary_dilation(area, iterations=210) & silhouette(name) & ~floor; glass = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in shell['panes']: glass[y0:y1, x0:x1] = True
    if name == 'crystaloasis': return np.logical_or.reduce([lam.poly((H, W), p) > .5 for p in NICHES]) & ~glass
    if name == 'cloudisles':        # el paño azul de detrás de los arcos; el azul de los cristales queda entero dentro de la ventana
        m = nd.binary_opening(near & (h > .56) & (h < .72) & (s > .065), iterations=2); lab, n = nd.label(m); size = np.bincount(lab.ravel()); out = np.bincount(lab.ravel(), ~glass.ravel()); keep = (size > 700) & (out / np.maximum(size, 1) > .3); keep[0] = False; return nd.gaussian_filter(keep[lab].astype(np.float32), 2) > .5
    ban = ~near
    for p in SILLS.get(name, ()): ban |= lam.poly((H, W), p) > .5
    sure = (h > .06) & (h < .15) & (v > {'amberwood': .84}.get(name, .74)) & (s < {'amberwood': .58}.get(name, .42)); sure = nd.binary_opening(sure & ~ban, iterations=3)
    g = np.full((H, W), cv2.GC_PR_BGD, np.uint8); g[nd.binary_dilation(sure, iterations=5)] = cv2.GC_PR_FGD; g[nd.binary_erosion(sure, iterations=2)] = cv2.GC_FGD; g[ban] = cv2.GC_BGD
    cv2.grabCut(cv2.cvtColor((im * 255).astype(np.uint8), cv2.COLOR_RGB2BGR), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); m = nd.binary_opening((g & 1) == 1, iterations=2)
    lab, n = nd.label(m); size = np.bincount(lab.ravel()); out = np.bincount(lab.ravel(), ~glass.ravel()); keep = (size > 1100) & (out / np.maximum(size, 1) > .25); keep[0] = False; m = keep[lab]; holes, n = nd.label(~m); size = np.bincount(holes.ravel()); return nd.gaussian_filter((m | (size[holes] < 500)).astype(np.float32), 1.5) > .5
def wall(name, im, shell):
    """La pared: del zócalo a lo más alto que llega, sin ventanas, hojas, cortinas ni maderas."""
    area = np.zeros((H, W), bool)
    for line in shell['walls']: area |= lam.poly((H, W), [(x, y - 3) for x, y, _ in line] + [(x, t) for x, _, t in line[::-1]]) > .5
    hs = lam.rgb2hsv(im); h, s, v = hs[..., 0], hs[..., 1], hs[..., 2]; calm = nd.uniform_filter(v, 5)
    if name == 'starlitgrove':      # solo el enlucido claro, entre viga y viga
        plaster = (h > .05) & (h < .15) & (v > .72) & (s < .62); reach = nd.binary_dilation(area, iterations=70) & silhouette(name) & ~(lam.poly((H, W), shell['floor']) > .5)
        m = nd.binary_opening(nd.binary_closing(plaster & reach, iterations=3), iterations=4); lab, n = nd.label(m); size = np.bincount(lab.ravel()); size[0] = 0; m = size[lab] > 2500
        return nd.binary_fill_holes(m) & ~((lam.greens(im) > .3) | (h > .5) & (s > .15))
    if name in OWN: return bays(name, im, shell, area, h, s, v)
    leaf = nd.binary_dilation(lam.greens(im) > .3, iterations=3); pale = (s < .34) & (v > .6) if name == 'mistwood' else np.zeros_like(area)
    m = area & ~leaf & ~nd.binary_dilation(nd.binary_opening(pale, iterations=3), iterations=4) & (h < .16); m = nd.binary_closing(m, iterations=4) & area & ~leaf; lab, n = nd.label(nd.binary_opening(m, iterations=3)); size = np.bincount(lab.ravel()); size[0] = 0; return size[lab] > 4000

def main():
    from capas import house
    book = json.load(open(f'{OUT}salas.json')) if os.path.exists(f'{OUT}salas.json') else {}
    for name, shell in shells().items():
        if name not in sys.argv[1:] if sys.argv[1:] else name == 'dewmeadow': continue      # esa la hace `rocio.py`
        im = drawn(name); floor = lam.poly((H, W), shell['floor']); walls = wall(name, im, shell).astype(np.float32); walls *= 1 - np.clip(floor, 0, 1)
        rails = np.repeat(np.repeat(house(name), 2, 0), 2, 1)[PAD[1]:PAD[1] + H, PAD[0]:PAD[0] + W]; floor = floor * (rails == 255)     # la barandilla y el farol van por delante
        full = np.zeros((*FULL, 3), np.float32); at = (slice(PAD[1], PAD[1] + H), slice(PAD[0], PAD[0] + W))
        for i, (m, soft) in enumerate(((silhouette(name), 5), (walls, 1.4), (floor, 1.2))): full[at + (i,)] = np.clip(nd.gaussian_filter(m.astype(np.float32), soft), 0, 1)
        Image.fromarray((full * 255).astype(np.uint8)).resize((FULL[1] // 2, FULL[0] // 2), Image.BOX).save(f'{OUT}sala_{name}.webp', lossless=True, method=6)
        l = im @ np.array([.32, .56, .12]); book[name] = {'floor': round(float(l[floor > .5].mean()), 3), 'wall': round(float(l[walls > .5].mean()), 3)}
    json.dump(book, open(f'{OUT}salas.json', 'w')); print(book)
if __name__ == '__main__': main()
