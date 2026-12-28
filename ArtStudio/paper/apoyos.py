"""Dónde toca el suelo cada dibujo: patas, postes y bases, medidos en el propio recorte. Con eso la escena pone la sombra de contacto de cada cosa en su sitio.

Uso: python apoyos.py   Deja Art/paper/apoyos.json: `cosas` en metros desde el apoyo [x, z, medio ancho, medio fondo] y `muebles` en partes del recorte [u, v, medio ancho]."""
import json, math, os
import numpy as np
from PIL import Image
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../Art/paper/'); SIN = math.sin(.60)

def runs(alpha, reach, least=2, jump=5):
    """Tramos de columnas que llegan hasta abajo: [columna inicial, columna final, filas donde acaban]."""
    h, w = alpha.shape; on = alpha > 110; low = np.where(on.any(0), h - 1 - on[::-1].argmax(0), -1); most = low.max(); good = low >= most - reach; out = []; start = None
    for x in range(w + 1):
        ok = x < w and good[x]
        if ok and start is not None and abs(int(low[x]) - int(low[x - 1])) > jump: out.append((start, x)); start = x
        elif ok and start is None: start = x
        elif not ok and start is not None: out.append((start, x)); start = None
    return [(a, b, low[a:b]) for a, b in out if b - a >= least]

def feet(alpha, ox, oy, unit):
    """[x, z, rx, rz] en metros: lo que cae por debajo del apoyo está tendido hacia quien mira."""
    h = alpha.shape[0]; out = []
    for a, b, low in runs(alpha, max(4, min(.34 * unit, .22 * h)), max(2, .02 * unit), max(4, .035 * unit)):
        wide = (b - a) / unit; z = (low - oy) / unit / SIN; front = float(np.percentile(z, 92)); ends = float((z[:max(1, len(z) // 12)].mean() + z[-max(1, len(z) // 12):].mean()) / 2)
        # Una base ancha es redonda: sus lados quedan a media altura. Un poste es un punto.
        deep = max(front - ends, .20 * wide, .05) if wide > .22 else max(.05, wide * .42); out.append([((a + b) / 2 - ox) / unit, front - deep, wide / 2, deep])
    # Lo que casi se toca es una sola cosa.
    out.sort(key=lambda f: f[0]); one = []
    for f in out:
        p = one[-1] if one else None
        if p and f[0] - f[2] - (p[0] + p[2]) < .035 and abs(f[1] - p[1]) < .16: l, r = p[0] - p[2], f[0] + f[2]; one[-1] = [(l + r) / 2, (p[1] * p[2] + f[1] * f[2]) / (p[2] + f[2]), (r - l) / 2, max(p[3], f[3])]
        else: one.append(f)
    return [[round(float(v), 3) for v in f] for f in one if f[2] > .012][:8]

def tune(name, prints):
    """Lo que no se puede medir en el recorte y hay que saber mirando el dibujo."""
    if not prints: return prints
    big = max(p[2] for p in prints); prints = [p for p in prints if p[2] > big / 8]
    # El espantapájaros se clava por el palo: el bajo del vestido queda en el aire.
    if name.startswith('site_scarecrow'): front = max(p[1] for p in prints); prints = [p for p in prints if p[1] > front - .12]
    # Pozo y molino son redondos aunque unas flores aplanen el borde.
    if name.startswith(('site_well', 'site_windmill')) and 'spin' not in name: prints = [[x, round(z + d - max(d, a * .62), 3), a, round(max(d, a * .62), 3)] if a > .2 else [x, z, a, d] for x, z, a, d in prints]
    return prints

def main():
    book = json.load(open(ART + 'cosas.json')); sheets = {}; things = {}
    for name, it in book['items'].items():
        if it['s'] not in sheets: sheets[it['s']] = np.asarray(Image.open(f"{ART}{it['s']}.webp").convert('RGBA'))[..., 3]
        x, y, w, h = (round(v) for v in it['r']); things[name] = tune(name, feet(sheets[it['s']][y:y + h, x:x + w], it['o'][0], it['o'][1], it['u']))
    home = json.load(open(ART + 'v5/muebles.json')); atlas = {}; pieces = {}
    for name, it in home['items'].items():
        file = home['sheets'][it['a']]
        if file not in atlas: atlas[file] = np.asarray(Image.open(f'{ART}v5/{file}').convert('RGBA'))[..., 3]
        x, y, w, h = (round(v) for v in it['r']); a = atlas[file][y:y + h, x:x + w]
        pieces[name] = [[round((p + q) / 2 / w, 3), round(1 - float(np.percentile(low, 80)) / h, 3), round((q - p) / 2 / w, 3)] for p, q, low in runs(a, .20 * h, max(2, .02 * w), .03 * h)][:8]
    json.dump({'cosas': things, 'muebles': pieces}, open(ART + 'apoyos.json', 'w'), separators=(',', ':')); print(len(things), 'cosas', len(pieces), 'muebles', os.path.getsize(ART + 'apoyos.json') // 1024, 'KB')
if __name__ == '__main__': main()
