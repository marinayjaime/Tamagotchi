"""Las ilustraciones fijas de Codex (`ArtDirectionPoses/`): 64 de los vecinos y 48 de la criatura. Los dibujos se copian byte a byte, sin tocarlos.
Uso: python poses.py   Deja en Art/paper: pose_<quién>_<pose>.webp y poses.json
  tall: alto en metros de la imagen entera · mid, foot: el punto de apoyo (fracción de la imagen, desde arriba a la izquierda) · top: alto de lo dibujado sobre el apoyo, en metros, y su x · soles: por dónde pisa"""
import json, os, shutil
import numpy as np
from PIL import Image
from caras import OUT
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); SRC = ROOT + '/ArtDirectionPoses/'
# El `heightFactor` de la entrega es aproximado: sentados, unos quedaban con la cabeza más pequeña que de pie y otros más grande. Se iguala la cabeza con una escala uniforme,
# la misma para sus poses en el suelo; la segunda de cada cual es la de pie y no se toca.
FIT = {'moka': 1.13, 'trufa': 1.1, 'nispero': 1.1, 'astra': .92, 'copo': 1.1, 'perla': 1.12, 'tinta': 1.07, 'zafiro': 1.12, 'lira': .93, 'coral': 1.02, 'brisa': 1.06, 'hojarasca': 1.06, 'brote': 1.05}
# Las formas de la criatura, por la distancia entre los ojos; las grandes no del todo, que tumbadas se harían diminutas.
FORM = {'brumin': 1.12, 'hojuelo': 1.02, 'helechin': .91, 'brumel': .92, 'nacarin': 1.12, 'espumela': .87, 'nacaro': .85, 'lucin': 1.14, 'chispin': .88, 'cometin': .78, 'luminza': .82}

def measure(file, ground, height, content):
    """`height`: lo que mide en metros el dibujo sin su margen; `content`: ese alto en píxeles."""
    im = Image.open(file).convert('RGBA'); w, h = im.size; a = np.asarray(im)[..., 3] > 128; unit = height / content; gx, gy = ground
    ys, xs = np.nonzero(a); crown = xs[ys < ys.min() + (ys.max() - ys.min()) * .12]
    # Lo que toca el suelo: los tramos pintados en la franja de justo encima del apoyo.
    low = a[max(0, int(gy) - max(6, round(h * .05))):int(gy) + 1].any(0); runs = []; x = 0
    while x < w:
        if low[x]:
            e = x
            while e < w and low[e]: e += 1
            if e - x > w * .03: runs.append((x, e))
            x = e
        else: x += 1
    soles = [[round(((x + e) / 2 - gx) * unit, 4), .03, round((e - x) / 2 * unit, 4), round(max(.05, (e - x) * unit * .18), 4)] for x, e in runs] or [[0, .03, round(w * unit * .22, 4), round(w * unit * .1, 4)]]
    return {'size': [w, h], 'tall': round(h * unit, 4), 'mid': round(gx / w, 5), 'foot': round(gy / h, 5), 'top': [round((float(crown.mean()) - gx) * unit, 4), round((gy - float(ys.min())) * unit, 4)], 'soles': soles}

def main():
    mates = json.load(open(OUT + 'vecinos.json')); out = {}
    for who, one in json.load(open(SRC + 'poses.json'))['characters'].items():
        out[who] = {}
        for i, pose in enumerate(one['poses']):
            name = f"pose_{who}_{pose['id']}.webp"; h = pose['size'][1] - 30; out[who][pose['id']] = measure(SRC + pose['file'], pose['ground'], mates[who]['tall'] * pose['heightFactor'] * (1 if i == 1 else FIT.get(who, 1)), h); shutil.copyfile(SRC + pose['file'], OUT + name)
    for form, one in json.load(open(SRC + 'player-poses.json'))['forms'].items():
        out[form] = {}
        for pose in one['poses']:
            name = f"pose_{form}_{pose['id']}.webp"; out[form][pose['id']] = measure(SRC + pose['file'], pose['ground'], one['engineBaseHeight'] * pose['heightFactor'] * FORM.get(form, 1), pose['contentBounds'][3]); shutil.copyfile(SRC + pose['file'], OUT + name)
    json.dump(out, open(OUT + 'poses.json', 'w'), separators=(',', ':')); print(sum(map(len, out.values())), 'ilustraciones')
if __name__ == '__main__': main()
