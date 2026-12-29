"""Lo que la casa pintada tiene por dentro: qué es sala, qué es pared y qué es suelo.

Las láminas del hogar son una sola hoja con su paisaje (hogares.py). Al lado va otra a la mitad de tamaño que dice de cada punto:
rojo, si está bajo techo (ahí no llueve ni nieva y manda la luz de casa) · verde, pared que se puede empapelar · azul, suelo que se puede cambiar.
El contorno del suelo y de los muros es el mismo con el que el motor coloca los muebles: se lee de HomeShell.swift, no se copia.

    python salas.py   → Art/paper/sala_{mistwood,pearlcove,starlitgrove}.webp y Art/paper/salas.json
"""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import laminas as lam
from hogares import HOUSE, PAD, FULL, H, W
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('SALIDA', os.path.join(HERE, '../../Art/paper')) + '/'

def shells():
    """Puerta, suelo y muros de cada lámina, del motor."""
    text = open(os.path.join(HERE, '../../Packages/GameCore/Sources/GameCore/Home/HomeShell.swift'), encoding='utf8').read(); out = {}
    for name, body in re.findall(r'"(\w+)": Plate\((.*?)\]\]\)', text, re.S):
        door = tuple(map(float, re.search(r'door: \(([\d.]+), ([\d.]+)\)', body).groups())); floor, walls = body.split('walls:')
        pts = lambda s, n: [tuple(map(float, re.split(r',\s*', p))) for p in re.findall(r'\(([\d., ]+)\)', s) if len(p.split(',')) == n]
        out[name] = dict(door=door, floor=pts(floor.split('floor:')[1], 2), walls=[pts(w, 3) for w in re.findall(r'\[((?:\s*\([^()]*\),?)+)\]', walls + ']]')])
    return out

def wall(name, im, shell):
    """La pared: del zócalo a lo más alto que llega, sin ventanas, hojas, cortinas ni maderas."""
    area = np.zeros((H, W), bool)
    for line in shell['walls']: area |= lam.poly((H, W), [(x, y - 3) for x, y, _ in line] + [(x, t) for x, _, t in line[::-1]]) > .5
    hs = lam.rgb2hsv(im); h, s, v = hs[..., 0], hs[..., 1], hs[..., 2]; calm = nd.uniform_filter(v, 5)
    if name == 'starlitgrove':      # solo el enlucido claro, entre viga y viga
        plaster = (h > .05) & (h < .15) & (v > .72) & (s < .62); reach = nd.binary_dilation(area, iterations=70) & (lam.poly((H, W), HOUSE[name]) > .5) & ~(lam.poly((H, W), shell['floor']) > .5)
        m = nd.binary_opening(nd.binary_closing(plaster & reach, iterations=3), iterations=4); lab, n = nd.label(m); size = np.bincount(lab.ravel()); size[0] = 0; m = size[lab] > 2500
        return nd.binary_fill_holes(m) & ~((lam.greens(im) > .3) | (h > .5) & (s > .15))
    leaf = nd.binary_dilation(lam.greens(im) > .3, iterations=3); pale = (s < .34) & (v > .6) if name == 'mistwood' else np.zeros_like(area)
    m = area & ~leaf & ~nd.binary_dilation(nd.binary_opening(pale, iterations=3), iterations=4) & (h < .16); m = nd.binary_closing(m, iterations=4) & area & ~leaf; lab, n = nd.label(nd.binary_opening(m, iterations=3)); size = np.bincount(lab.ravel()); size[0] = 0; return size[lab] > 4000

def main():
    from capas import house
    book = {}
    for name, shell in shells().items():
        im = lam.src(name); floor = lam.poly((H, W), shell['floor']); walls = wall(name, im, shell).astype(np.float32); walls *= 1 - np.clip(floor, 0, 1)
        rails = np.repeat(np.repeat(house(name), 2, 0), 2, 1)[PAD[1]:PAD[1] + H, PAD[0]:PAD[0] + W]; floor = floor * (rails == 255)     # la barandilla y el farol van por delante
        full = np.zeros((*FULL, 3), np.float32); at = (slice(PAD[1], PAD[1] + H), slice(PAD[0], PAD[0] + W))
        for i, (m, soft) in enumerate(((lam.poly((H, W), HOUSE[name]), 5), (walls, 1.4), (floor, 1.2))): full[at + (i,)] = np.clip(nd.gaussian_filter(m.astype(np.float32), soft), 0, 1)
        Image.fromarray((full * 255).astype(np.uint8)).resize((FULL[1] // 2, FULL[0] // 2), Image.BOX).save(f'{OUT}sala_{name}.webp', lossless=True, method=6)
        l = im @ np.array([.32, .56, .12]); book[name] = {'floor': round(float(l[floor > .5].mean()), 3), 'wall': round(float(l[walls > .5].mean()), 3)}
    json.dump(book, open(f'{OUT}salas.json', 'w')); print(book)
if __name__ == '__main__': main()
