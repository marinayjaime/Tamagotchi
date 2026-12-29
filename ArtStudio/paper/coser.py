"""Une trozos de láminas de Codex en un solo paisaje: cada trozo se pone encima y se corta por la línea donde el dibujo de los dos coincide mejor (corte mínimo)."""
import numpy as np
import maxflow
from scipy import ndimage as nd
from numba import njit, prange

INF = 1e6
class Quilt:
    """Un lienzo que se va llenando. `lock`: lo que ya no se toca."""
    def __init__(self, H, W):
        self.im = np.zeros((H, W, 3), np.float32); self.known = np.zeros((H, W), bool); self.lock = np.zeros((H, W), bool); self.who = np.zeros((H, W), np.int16); self.n = 0; self.used = {}
    def base(self, im, y, x, keep):
        """La lámina de partida. `keep`: lo que no puede tapar nadie."""
        h, w = im.shape[:2]; self.im[y:y + h, x:x + w] = im; self.known[y:y + h, x:x + w] = True; self.lock[y:y + h, x:x + w] = keep; self.home = (y, x, h, w)
    def put(self, im, ok, y, x, match=.8, reach=150, curvy=False):
        """Pone `im` (y lo que vale de él, `ok`) con su esquina en (y, x). `match`: cuánto se acerca su color al de alrededor. `curvy`: el corte sigue las formas del dibujo."""
        H, W = self.known.shape; h, w = ok.shape; y0, x0, y1, x1 = max(0, y), max(0, x), min(H, y + h), min(W, x + w)
        if y1 - y0 < 8 or x1 - x0 < 8: return
        ys, xs = np.nonzero(ok[y0 - y:y1 - y, x0 - x:x1 - x])
        if not len(ys): return
        y0, y1, x0, x1 = y0 + ys.min(), y0 + ys.max() + 1, x0 + xs.min(), x0 + xs.max() + 1
        new, ok = im[y0 - y:y1 - y, x0 - x:x1 - x].astype(np.float32).copy(), ok[y0 - y:y1 - y, x0 - x:x1 - x].copy(); at = (slice(y0, y1), slice(x0, x1)); old, known, lock = self.im[at], self.known[at], self.lock[at]
        both = ok & known
        if both.any() and match:      # el color se ajusta junto a la costura y se deja ir hacia dentro
            m = both.astype(np.float32); s = 34; n = nd.gaussian_filter(m, s) + 1e-4; far = nd.distance_transform_edt(~both); k = match * np.exp(-far / reach)
            for i in range(3): d = nd.gaussian_filter((old[..., i] - new[..., i]) * m, s) / n; new[..., i] += np.clip(d, -.16, .16) * k
            new = np.clip(new, 0, 1)
        if not both.any(): take = ok & ~known
        else:
            diff = nd.gaussian_filter(np.sqrt(((old - new) ** 2).sum(2)), 1.2); line = nd.gaussian_filter(np.hypot(nd.sobel(diff, 0), nd.sobel(diff, 1)), 1)
            # Cortar por donde no coinciden sale mucho más caro que dar un rodeo, y ningún rodeo cuesta lo mismo que otro: si no, el corte sale recto.
            wave = nd.zoom(np.random.default_rng(self.n).random((both.shape[0] // 14 + 3, both.shape[1] // 14 + 3)), 14, order=1)[:both.shape[0], :both.shape[1]]; c = ((diff + .35 * line) ** 2 * 12 + .004) * (.45 + 1.1 * wave) if curvy else diff + .012; c = np.where(both, c, INF * .001)
            g = maxflow.Graph[float](); ids = g.add_grid_nodes(both.shape); near = ((0, 1), (1, 0), (1, 1), (1, -1)) if curvy else ((0, 1), (1, 0))
            for dy, dx in near: way = np.zeros((3, 3)); way[1 + dy, 1 + dx] = 1; g.add_grid_edges(ids, weights=(c + np.roll(c, (-dy, -dx), (0, 1))) / np.hypot(dy, dx), structure=way, symmetric=True)
            # Lo viejo manda donde está fijo y en el borde de lo que vale; lo nuevo, donde aún no había nada.
            must_old = known & (~ok | lock); must_new = ok & ~known; frame = np.pad(ok, 1); frame[0] = y0 == 0; frame[-1] = y1 == H; frame[:, 0] = x0 == 0; frame[:, -1] = x1 == W      # el borde del trozo es borde, salvo donde se acaba el lienzo
            rim = both & ~nd.binary_erosion(frame, iterations=3, border_value=1)[1:-1, 1:-1]; must_old |= rim
            g.add_grid_tedges(ids, np.where(must_new, INF, 0), np.where(must_old, INF, 0)); g.maxflow(); take = ~g.get_grid_segments(ids) & ok & ~must_old
        self.n += 1; self.im[at] = np.where(take[..., None], new, old); self.known[at] = known | take; self.who[at] = np.where(take, self.n, self.who[at])
    def melt(self, hold=90, most=.10):
        """Funde los colores de una costura a otra sin tocar el dibujo de partida (`hold`: a cuántos píxeles vuelve cada trozo a su color)."""
        soft = lambda j: most * np.tanh(j / most); seam_x = (self.who[:, 1:] != self.who[:, :-1]); seam_y = (self.who[1:] != self.who[:-1]); fixed = self.who == 0
        for i in range(3):
            c = self.im[..., i]; d = np.zeros_like(c); jx = np.where(seam_x, soft(c[:, 1:] - c[:, :-1]), 0); jy = np.where(seam_y, soft(c[1:] - c[:-1]), 0)
            d[:, :-1] += jx; d[:, 1:] -= jx; d[:-1] += jy; d[1:] -= jy; self.im[..., i] = np.clip(c + soft(solve(d, fixed, 1 / hold ** 2)), 0, 1)
    def holes(self): return ~self.known

    def close(self):
        """Los agujeritos que nadie llena se tapan con lo que tienen al lado."""
        import cv2
        gap = ~self.known
        if gap.any(): self.im = cv2.inpaint((np.clip(self.im, 0, 1) * 255).astype(np.uint8), gap.astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32) / 255; self.who[gap] = self.who[tuple(nd.distance_transform_edt(gap, return_indices=True, return_distances=False)[:, gap])]; self.known[:] = True

def under(shape, line):
    """Lo que queda por debajo de una línea de puntos (x, y)."""
    xs, ys = zip(*line); y = np.interp(np.arange(shape[1]), xs, ys)[None, :]; return np.arange(shape[0])[:, None] >= y

def fill(q, where, sources, seed=1, tries=260, near=70, most=90, lap=0, **kw):
    """Llena lo que queda vacío en `where`: en cada hueco prueba muchos trozos y se queda con el que mejor continúa lo de alrededor.
    `sources`: [(imagen, máscara, libre)], donde `libre` dice cuánto puede correrse en vertical respecto al lienzo (None, lo que sea; un número, eso arriba y abajo de su sitio) y, si trae un cuarto valor, su sitio.
    `lap`: cuánto debe montar cada trozo sobre lo que ya hay. Si solo lo roza, no hay por dónde cortar y se ve el borde recto."""
    r = np.random.default_rng(seed); H, W = q.known.shape; pool = []
    for im, ok, *rest in sources:
        ys, xs = np.nonzero(ok[::4, ::4] & (nd.distance_transform_edt(np.pad(ok, 1))[1:-1, 1:-1][::4, ::4] > 24)); pool.append((im, ok, ys * 4, xs * 4, rest[0] if rest else None, rest[1] if len(rest) > 1 else 0))
    thumb = [(p[0][::4, ::4].astype(np.float32), p[1][::4, ::4]) for p in pool]; sizes = np.array([len(p[2]) for p in pool], float); sizes /= sizes.sum()
    deep = [nd.binary_erosion(m, iterations=lap // 4) for _, m in thumb] if lap else None      # lo que queda lejos del borde del trozo
    r8 = where[::4, ::4]
    for step in range(most):
        small, kn = q.im[::4, ::4], q.known[::4, ::4]; gap = r8 & ~kn
        if gap.sum() < 3: break
        out = nd.distance_transform_edt(~kn); rim = kn & (nd.distance_transform_edt(kn) < near / 4); close = np.argwhere(gap & (out < 8))
        if not len(close): close = np.argwhere(gap)
        front = gap & (out < 2); cy, cx = close[r.integers(len(close))] * 4; best = (1e9, None)
        for _ in range(tries):
            k = r.choice(len(pool), p=sizes); im, ok, ys, xs, free, home = pool[k]; n = r.integers(len(ys)); y, x = int(cy - ys[n]) // 4, int(cx - xs[n]) // 4
            if free is not None and abs(y * 4 - home) > free: continue
            a, m = thumb[k]; h, w = m.shape; y0, x0, y1, x1 = max(0, y), max(0, x), min(kn.shape[0], y + h), min(kn.shape[1], x + w); at = (slice(y0, y1), slice(x0, x1)); part = (slice(y0 - y, y1 - y), slice(x0 - x, x1 - x)); m = m[part]; edge = m & rim[at]; count = edge.sum()
            if count < (30 if step < most * .6 else 6): continue
            new = (m & gap[at]).sum(); d = np.sqrt(((small[at][edge] - a[part][edge]) ** 2).sum(1)).mean(); score = d * (1 + 12 / np.sqrt(count)) - .16 * min(1, new / 9000) + sum(.10 for a, b in q.used.get(id(im), ()) if abs(a - y * 4) + abs(b - x * 4) < 700)
            if lap: meet = m & front[at]; score += .5 * (meet & ~deep[k][part]).sum() / max(1, meet.sum())
            if score < best[0]: best = (score, (k, y * 4, x * 4))
        if best[1] is None: continue
        k, y, x = best[1]; q.used.setdefault(id(pool[k][0]), []).append((y, x)); q.put(pool[k][0], pool[k][1], y, x, **kw)

@njit(parallel=True, cache=True)
def _sweep(u, b, fixed, k, times):
    H, W = u.shape
    for t in range(times * 2):
        for y in prange(H):
            for x in range((y + t) % 2, W, 2):
                if fixed[y, x]: u[y, x] = 0; continue
                s = 0.; n = 0
                if y > 0: s += u[y - 1, x]; n += 1
                if y < H - 1: s += u[y + 1, x]; n += 1
                if x > 0: s += u[y, x - 1]; n += 1
                if x < W - 1: s += u[y, x + 1]; n += 1
                u[y, x] = (s + b[y, x]) / (n + k)
def solve(b, fixed, k):
    """∇²u − k·u = −b, con u = 0 donde `fixed`: por niveles, de lo grueso a lo fino."""
    H, W = b.shape; b = b.astype(np.float32); u = np.zeros_like(b)
    if min(H, W) > 24:
        h, w = (H + 1) // 2 * 2, (W + 1) // 2 * 2; pad = ((0, h - H), (0, w - W)); fold = lambda a: np.pad(a, pad).reshape(h // 2, 2, w // 2, 2)
        c = solve(fold(b).sum((1, 3)), fold(fixed.astype(np.float32)).mean((1, 3)) > .5, k * 4); u = nd.zoom(c, 2, order=1)[:H, :W].astype(np.float32)
    _sweep(u, b, fixed, np.float32(k), 30); return u
