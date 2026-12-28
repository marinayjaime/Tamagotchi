"""Remata por arriba las láminas de cueva: el dibujo llega cortado al borde y aquí se cierra en arco, con su raya de tinta.

Uso: python arcos.py   (después de `laminas.py`; si la lámina ya está rematada, no la toca)
"""
import glob, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../Art/paper/')
INK = {'pearlcove': (92, 62, 44), 'cloudisles': (112, 78, 92), 'crystaloasis': (98, 50, 38)}

def arch(name):
    path = f'{ART}home_{name}.webp'; im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32); H, W = im.shape[:2]; a = im[..., 3] / 255
    if a[:40].max() < .1: return print(name, 'ya está')
    top = np.where(a[:200].max(0) > .5, (a[:400] > .5).argmax(0), 400); flat = np.where(top < 14)[0]; x0, x1 = flat.min(), flat.max(); mid, half = (x0 + x1) / 2, (x1 - x0) / 2
    x = np.arange(W, dtype=np.float32); rough = nd.gaussian_filter1d(np.random.default_rng(len(name)).normal(size=W), 26, mode='wrap'); rough = rough / rough.std() * 7
    line = 76 + 34 * np.clip(np.abs(x - mid) / half, 0, 1) ** 2 + rough + 5 * np.sin(x / 31); y = np.arange(H, dtype=np.float32)[:, None]
    inside = 1 / (1 + np.exp(-(y - line) * 1.6)); near = (np.abs(x - mid) < half * 1.6) * np.exp(-np.clip(y - line - 2.2, 0, None) ** 2 / 3.2) * (a > .5); shade = .16 * np.exp(-np.clip(y - line, 0, None) / 16) * (y > line)
    rgb = im[..., :3] * (1 - shade[..., None]); rgb += (np.array(INK[name], np.float32) - rgb) * (near * .9)[..., None]
    out = np.dstack([rgb, im[..., 3] * inside]); Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA').save(path, quality=90, method=6); print(name, x0, x1, os.path.getsize(path) // 1024, 'KB')

def motes(path):
    """Quita los restos del recorte que quedan sueltos alrededor de la casa."""
    im = np.asarray(Image.open(path).convert('RGBA')).copy(); parts, n = nd.label(im[..., 3] > 20)
    if n < 2: return
    size = nd.sum(np.ones_like(parts), parts, range(1, n + 1)); loose = np.isin(parts, [i + 1 for i in range(n) if size[i] < size.max() * .01])
    im[nd.binary_dilation(loose, iterations=2) & (parts != size.argmax() + 1)] = 0; Image.fromarray(im, 'RGBA').save(path, quality=90, method=6); print(os.path.basename(path), int(loose.sum()), 'píxeles sueltos')

if __name__ == '__main__':
    for name in INK: arch(name)
    for path in sorted(glob.glob(ART + 'home_*.webp')): motes(path)
