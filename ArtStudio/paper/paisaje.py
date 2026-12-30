"""Terreno continuo con la mano de Codex: hierba sin costuras, caminos que siguen un trazo y recortes que se ponen donde hacen falta.

Nada se dibuja aquí: la hierba, la tierra y su borde deshilachado se toman de las láminas de NIDOV6 y se extienden. Lo usa rocio.py."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

GREY = np.array([.32, .56, .12], np.float32)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def poly(points, shape): m = Image.new('L', shape[::-1]); ImageDraw.Draw(m).polygon([tuple(p) for p in points], fill=255); return np.asarray(m) > 127
def blur(im, r): return np.dstack([nd.gaussian_filter(im[..., i], r) for i in range(im.shape[2])]) if im.ndim == 3 else nd.gaussian_filter(im, r)

def weave(shape, sources, seed=1, size=112):
    """Textura sin costuras: trozos al azar con el canto fundido, sin que el fundido la apague. `sources`: trozos limpios, ya sin su color de fondo (media 1)."""
    H, W = shape; rnd = np.random.default_rng(seed); out = np.zeros((H + size, W + size, 3), np.float32); mass = np.zeros((H + size, W + size), np.float32); w = np.sin((np.arange(size) + .5) / size * np.pi); w = np.outer(w, w).astype(np.float32); step = size // 2
    for y in range(0, H + step, step):
        for x in range(0, W + step, step):
            s = sources[rnd.integers(len(sources))]; a, b = rnd.integers(0, s.shape[0] - size + 1), rnd.integers(0, s.shape[1] - size + 1); p = s[a:a + size, b:b + size] - 1
            if rnd.random() < .5: p = p[:, ::-1]
            out[y:y + size, x:x + size][:p.shape[0]] += (p * w[..., None])[:out.shape[0] - y, :out.shape[1] - x]; mass[y:y + size, x:x + size] += (w * w)[:out.shape[0] - y, :out.shape[1] - x]
    return 1 + (out / np.sqrt(np.maximum(mass, 1e-4))[..., None])[:H, :W]
def flat(im, box, r=22): x0, y0, x1, y1 = box; p = im[y0:y1, x0:x1]; return p / blur(im[max(0, y0 - 60):y1 + 60, max(0, x0 - 60):x1 + 60], r)[min(60, y0):min(60, y0) + y1 - y0, min(60, x0):min(60, x0) + x1 - x0]

def spread(im, known, rounds=(9, 26, 80, 240)):
    """El color de fondo de lo conocido, extendido con suavidad a lo que falta."""
    f = 4; H, W = known.shape; h, w = -(-H // f), -(-W // f); pad = ((0, h * f - H), (0, w * f - W)); K = np.pad(known, pad).reshape(h, f, w, f).astype(np.float32).mean((1, 3)); C = np.pad(im * known[..., None], (*pad, (0, 0))).reshape(h, f, w, f, 3).mean((1, 3)); full = known.sum(); mean = (im * known[..., None]).sum((0, 1)) / full; out = np.zeros((h, w, 3), np.float32); miss = np.ones((h, w), np.float32)
    for r in rounds: m = nd.gaussian_filter(K, r / f); c = blur(C, r / f) / np.maximum(m, 1e-5)[..., None]; good = smooth(.02, .30, m); out += c * (miss * good)[..., None]; miss = miss * (1 - good)
    out += mean * miss[..., None]; return np.dstack([nd.zoom(out[..., i], f, order=1, grid_mode=True, mode='nearest')[:H, :W] for i in range(3)])

# ---------- Caminos ----------
def curve(points, step=1.5):
    """Una curva que pasa por todos los puntos (x, y, medio ancho), medida en pasos iguales."""
    P = np.array(points, np.float64); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]; t = np.linspace(0, 1, 60, endpoint=False)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    q = np.vstack(out + [P[-2:-1]]); L = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]; s = np.arange(0, L[-1], step); return np.array([np.interp(s, L, q[:, k]) for k in range(q.shape[1])]).T, s
def along(line, s, shape, reach=2.4):
    """Para cada punto cercano: a qué altura del camino está, a qué lado (1, el canto) y si le toca."""
    from scipy.spatial import cKDTree
    H, W = shape; big = line[:, 2].max() * reach + 4; x0, y0 = np.maximum(0, (line[:, :2].min(0) - big).astype(int)); x1, y1 = np.minimum([W, H], (line[:, :2].max(0) + big).astype(int)); yy, xx = np.mgrid[y0:y1, x0:x1]; d, i = cKDTree(line[:, :2]).query(np.c_[xx.ravel(), yy.ravel()], distance_upper_bound=big); i = np.minimum(i, len(line) - 1)
    go = np.gradient(line[:, :2], axis=0); go /= np.linalg.norm(go, axis=1, keepdims=True) + 1e-9; go = np.c_[nd.gaussian_filter1d(go[:, 0], 3), nd.gaussian_filter1d(go[:, 1], 3)]; q = np.c_[xx.ravel(), yy.ravel()] - line[i, :2]; side = go[i, 0] * q[:, 1] - go[i, 1] * q[:, 0]; ahead = (go[i] * q).sum(1)
    side = np.sign(side) * np.where(np.isfinite(d), d, 1e3); t = side / line[i, 2]; ends = ((i == 0) & (ahead < -1)) | ((i == len(line) - 1) & (ahead > 1)); t = np.where(ends, np.sign(t) * 99, t); return (slice(y0, y1), slice(x0, x1)), (s[i] + np.clip(ahead, -1, 1)).reshape(xx.shape), t.reshape(xx.shape), line[i, 2].reshape(xx.shape)
class Trail:
    """El camino de Codex, estirado: tramos de sus láminas puestos en recto, con el borde de hierba en su sitio."""
    REACH = 2.1; ROWS = 160
    def __init__(self, picks):
        self.strips = []
        for im, points in picks:
            line, s = curve(points, 1.); go = np.gradient(line[:, :2], axis=0); go /= np.linalg.norm(go, axis=1, keepdims=True) + 1e-9; t = np.linspace(-self.REACH, self.REACH, self.ROWS); n = np.c_[-go[:, 1], go[:, 0]]; xs = line[:, 0] + np.outer(t, line[:, 2] * n[:, 0]); ys = line[:, 1] + np.outer(t, line[:, 2] * n[:, 1])
            p = np.dstack([nd.map_coordinates(im[..., k], [ys, xs], order=1, mode='nearest') for k in range(3)]).astype(np.float32); dirt = p[..., 0] - p[..., 1] > .085; mid = self.ROWS // 2; half = self.ROWS / 2 / self.REACH
            # El canto de verdad, a media altura del diente: se lleva a ±1 para que casen unos tramos con otros.
            up = np.array([mid - (np.nonzero(~dirt[:mid, x])[0][-1] if (~dirt[:mid, x]).any() else 0) for x in range(p.shape[1])]) / half; low = np.array([(np.nonzero(~dirt[mid:, x])[0][0] if (~dirt[mid:, x]).any() else mid) for x in range(p.shape[1])]) / half; up, low = nd.gaussian_filter1d(nd.median_filter(up, 21), 14), nd.gaussian_filter1d(nd.median_filter(low, 21), 14)
            tt = t[:, None] * np.where(t[:, None] < 0, up, low); p = np.dstack([nd.map_coordinates(p[..., k], [(tt / self.REACH + 1) / 2 * (self.ROWS - 1), np.broadcast_to(np.arange(p.shape[1]), tt.shape)], order=1, mode='nearest') for k in range(3)])
            for q in (p, p[:, ::-1], p[::-1], p[::-1, ::-1]): self.strips.append((q, line[:, 2].mean()))
    def lay(self, out, lines, field, earth, seed=2):
        """Pinta en `out` la red de caminos `lines`. `field`: el color de la hierba en cada punto; `earth`: la tierra, ya tejida. El borde va siempre al tamaño en que está pintado; por dentro, tierra. Devuelve a qué distancia del camino queda cada punto (1, el canto)."""
        H, W = out.shape[:2]; rnd = np.random.default_rng(seed); best = np.full((H, W), 99., np.float32); image = np.zeros((H, W, 3), np.float32)
        for points in lines:
            line, s = curve(points); box, along_, t, half = along(line, s, (H, W), 3.4); lay = np.zeros(t.shape + (3,), np.float32); mass = np.zeros(t.shape, np.float32); at = 0.; own = np.mean([w for _, w in self.strips]); near = np.where(np.abs(t) < 90, 1 + (np.abs(t) - 1) * half / own, 99.); u = np.sign(t) * np.maximum(near, 0)
            while at < s[-1]:
                p, _ = self.strips[rnd.integers(len(self.strips))]; n = p.shape[1]; lap = 24.; w = np.clip(np.minimum((along_ - at + lap) / lap, (at + n - lap - along_) / lap), 0, 1); on = (w > 0) & (np.abs(u) < self.REACH)
                if on.any(): row = (u[on] / self.REACH + 1) / 2 * (self.ROWS - 1); col = np.clip((along_ - at + lap)[on], 0, n - 1); lay[on] += np.stack([nd.map_coordinates(p[..., c], [row, col], order=1) for c in range(3)], 1) * w[on][:, None]; mass[on] += w[on]
                at += n - lap
            lay /= np.maximum(mass, 1e-4)[..., None]; near = np.where((mass > 0) & (np.abs(t) < 90), near, 99.); win = near < best[box]; best[box][win] = near[win]; image[box][win] = lay[win]
        # La hierba del borde toma el color de la que la rodea, y la tierra de dentro, la del borde.
        grass = np.median(np.vstack([p[:14].reshape(-1, 3) for p, _ in self.strips]), 0); green = smooth(.10, .02, image[..., 0] - image[..., 1]); image *= 1 + (field / grass - 1) * green[..., None]; k = smooth(.72, .40, best)[..., None]; image += (earth - image) * k; k = smooth(self.REACH * .95, 1.35, best)[..., None]; out += (image - out) * k; return best
