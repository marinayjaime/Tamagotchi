"""Los dieciséis vecinos de Codex (`ArtDirectionVecinos/`), listos para moverse. El dibujo no se toca: solo se guarda más ligero.
Uso: python vecinos.py   Deja en Art/paper: pet_<id>.webp (la lámina sin cara), cara_<id>.webp (ojos y bocas en ocho gestos) y vecinos.json

Los puntos salen de `vecinos.json` de la entrega. La cara va aparte: cada casilla trae solo el trazo, y debajo queda la piel que pintó Codex."""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from caras import CELL, OUT, ROOT, crop, eyes, mouths

SRC = ROOT + '/ArtDirectionVecinos/'
BRUMEL = 1.44      # lo que mide Brumel en el mundo (TALL en Web/js/pet.js): las alturas de la entrega son respecto a él

def tall(a): ys = np.nonzero(a[..., 3] > 128)[0]; return ys.max() - ys.min() + 1

def only(cell, bare):
    """Deja en la casilla solo lo que cambia sobre la piel, con un borde suave."""
    f, b = np.asarray(cell).astype(np.float32), np.asarray(bare).astype(np.float32); far = np.abs(f[..., :3] - b[..., :3]).max(2) > 10
    far = nd.binary_dilation(nd.binary_opening(far) | (nd.uniform_filter(far.astype(np.float32), 3) > .5), iterations=1); a = np.clip(nd.gaussian_filter(far.astype(np.float32), .8) * 1.35, 0, 1)
    y, x = np.mgrid[0:CELL, 0:CELL]; a *= np.clip((CELL / 2 - 1 - np.hypot(x - CELL / 2 + .5, y - CELL / 2 + .5)) / 3, 0, 1); return np.dstack([f[..., :3], a * 255]).astype(np.uint8)

if __name__ == '__main__':
    told = json.load(open(SRC + 'vecinos.json'))['vecinos']; brumel = np.asarray(Image.open(ROOT + '/ArtDirectionV4/assets/creatures/brumel.webp').convert('RGBA')); meta = {}
    for one in told:
        name = one['id']; full, bare = (np.asarray(Image.open(f'{SRC}{name}{end}.webp').convert('RGBA')).copy() for end in ('', '_sin_cara')); H, W = full.shape[:2]
        assert (W, H) == (one['ancho'], one['alto']) and (full[..., 3] == bare[..., 3]).all(), name
        spots = [one['ojos']['izquierdo'], one['ojos']['derecho'], one['boca']]; parts, n = nd.label(nd.binary_dilation(np.abs(full[..., :3].astype(int) - bare[..., :3]).max(2) * (full[..., 3] > 20) > 14, iterations=2)); boxes = []; alone = []
        for x, y in spots:      # lo que mide cada rasgo, medido en el dibujo alrededor del punto que da la entrega
            near = np.unique(parts[max(0, y - 9):y + 10, max(0, x - 9):x + 10]); near = near[near > 0]; assert len(near), (name, x, y); m = np.isin(parts, near); ys, xs = np.nonzero(m); boxes.append(((xs.max() - xs.min()) / 2 - 1, (ys.max() - ys.min()) / 2 - 1)); im = bare.copy(); im[m] = full[m]; alone.append((im, ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)))
        he = max(boxes[0][1], boxes[1][1]) * 1.45; hm = max(boxes[2][0] * 1.7, boxes[1][1] * 1.15); sheet = Image.new('RGBA', (CELL * 8, CELL * 3)); face = []
        for row, ((im, c), (rx, ry), h) in enumerate(zip(alone, boxes, (he, he, hm))):
            assert np.hypot(c[0] - spots[row][0], c[1] - spots[row][1]) < 7, (name, row, c, spots[row]); o, b = crop(im, *c, h), crop(bare, *c, h)
            for k, f in enumerate(eyes(o, b, rx / h, ry / h, -1 if row == 0 else 1) if row < 2 else mouths(o, b)): sheet.paste(Image.fromarray(only(f, b)), (CELL * k, CELL * row))
            face.append([round(v, 5) for v in (c[0] / W, 1 - c[1] / H, h / W, h / H)])
        solid = full[..., 3] > 128; line = one['lineaPies']; row = solid[line - 34:line - 6].any(0); runs, k = nd.label(row); feet = [(s[0].start, s[0].stop) for s in nd.find_objects(runs) if s[0].stop - s[0].start > 12]
        gap = max(((b[0] - a[1], (a[1] + b[0]) / 2) for a, b in zip(feet, feet[1:])), default=(0, W / 2)) if len(feet) > 1 else (0, sum(feet[0]) / 2)
        first = [f for f in feet][:2]; mid = (first[0][0] + first[-1][1]) / 2; split = (first[0][1] + first[1][0]) / 2 if len(first) > 1 else mid
        eye, lip = (spots[0][1] + spots[1][1]) / 2, spots[2][1]; top = int(np.nonzero(solid)[0].min()); low = lip + (lip - eye) * .9 + he; near = solid[top:int(low)]; xs = np.nonzero(near[:, max(0, int(spots[0][0] - he * 5)):int(spots[1][0] + he * 5)])[1] + max(0, int(spots[0][0] - he * 5))
        half = min(max(low - top, (xs.max() - xs.min())) / 2 * 1.06, he * 5.2); cy = max(low - half, 0) if low - top < half * 2 else low - half; cx = (np.percentile(xs, 2) + np.percentile(xs, 98)) / 2
        meta[name] = dict(size=[W, H], tall=round(BRUMEL * tall(brumel) / brumel.shape[0] * one['altura'] * H / tall(full), 4), face=face, foot=round((line + 1) / H, 4), mid=round(mid / W, 4), split=round(split / W, 4), neck=round(1 - low / H, 4),
                          hands=[[round(x / W, 4), round(1 - y / H, 4)] for x, y in (one['manos']['izquierda'], one['manos']['derecha'])], bust=[round(cx / W, 4), round(1 - cy / H, 4), round(half / H, 4)])
        Image.fromarray(bare, 'RGBA').save(f'{OUT}pet_{name}.webp', 'WEBP', quality=93, method=6, exact=True); sheet.save(f'{OUT}cara_{name}.webp', 'WEBP', quality=92, method=6, exact=True)
        print(name, meta[name]['tall'], 'pies', feet, os.path.getsize(f'{OUT}pet_{name}.webp') // 1024, 'KB', [tuple(round(v) for v in b) for b in boxes], flush=True)
    json.dump(meta, open(OUT + 'vecinos.json', 'w'), separators=(',', ':'))
