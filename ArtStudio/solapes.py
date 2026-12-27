"""Nada atraviesa nada: busca piezas del mundo que se meten unas dentro de otras y dice cuánto. Uso: solapes.py [hogar…] [--todo]"""
import sys
from world import *
from world import rs, TriangleMesh
FLOOR = .07                     # lo que no levanta de esto es suelo, camino o alfombra
ONE = ('shell', 'waterfall', 'bridge', 'tree', 'hedge', 'around')      # piezas que juntas forman una sola cosa
DEEP = .045                     # apoyarse o encajar un pelo no cuenta

def inside(P, scene, tries=((.03, 1, .02), (.9, .25, .3), (-.8, .3, .5), (.2, .35, -.9), (-.3, .8, -.4))):
    """Profundidad de cada punto dentro de una malla (0 si está fuera)."""
    votes = np.zeros(len(P)); near = np.full(len(P), 9.)
    for d in tries:
        d = np.array(d)/np.linalg.norm(d); D = np.tile(d, (len(P), 1)).astype('f4'); r = scene.run(P.astype('f4'), D, output=1)
        hit = r['primID'] >= 0; n = np.stack([r['Ng'][:, i] for i in range(3)], 1) if r['Ng'].ndim == 2 else r['Ng']; back = hit & ((n*D).sum(1) > 0); votes += back
    k = votes == len(tries)
    if k.any():
        g = np.random.default_rng(0)
        for _ in range(26):
            d = g.normal(size=3); d /= np.linalg.norm(d); near[k] = np.minimum(near[k], scene.run(P[k].astype('f4'), np.tile(d, (k.sum(), 1)).astype('f4'), query='DISTANCE', dists=np.full(k.sum(), 9, 'f4')))
    return np.where(k, near, 0)

def points(p):
    t = p.v[p.f]; a = np.linalg.norm(np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]), axis=1); g = np.random.default_rng(1); n = min(5000, int(a.sum()*500)+300); i = g.choice(len(t), n, p=a/a.sum()); r1, r2 = np.sqrt(g.random(n))[:, None], g.random(n)[:, None]
    return np.concatenate([p.v[np.unique(p.f)], (1-r1)*t[i, 0]+r1*(1-r2)*t[i, 1]+r1*r2*t[i, 2]])

def audit(name, every=False):
    w = World(name); L = []
    for n, p, at in w.movers: p.at(*at).tag = ('suelta', n, 0)
    for n, ph in w.yard.items(): ph[3].at(w.SITES[n][0], 0, w.SITES[n][1]).tag = ('obra', n, 0); w.parts.insert(0, ph[3])
    for p, x, y, z, _ in w.fills: p.at(x, y, z).tag = ('relleno', round(x, 1), 0); w.parts.append(p); p.tag = ('relleno', round(x, 1), 0)
    for p in list(w.parts)+[p for n, p, _ in w.movers if n not in ('flame', 'meal')]:
        if not len(p.f): continue
        q = p.v[np.unique(p.f)]; lo, hi = q.min(0), q.max(0)
        if hi[1] < FLOOR or abs(q.mean(0)[0]) > 7 or not -11 < q.mean(0)[2] < 9.4 or hi[0]-lo[0] > 12: continue
        L.append((p, lo, hi))
    S, Q, out = {}, {}, []
    def scene(i):
        if i not in S: S[i] = rs.EmbreeScene(); TriangleMesh(S[i], L[i][0].v[L[i][0].f].astype('f4'))
        return S[i]
    for i in range(len(L)):
        for j in range(i+1, len(L)):
            a, b = L[i], L[j]; lo, hi = np.maximum(a[1], b[1]), np.minimum(a[2], b[2])
            if (hi-lo < DEEP).any() or not every and a[0].tag[0] == b[0].tag[0] in ONE: continue
            best = (0, None)
            for x, y in ((i, j), (j, i)):
                if x not in Q: Q[x] = points(L[x][0])
                P = Q[x]; P = P[((P > lo-.01) & (P < hi+.01)).all(1)]
                if len(P): d = inside(P, scene(y)); k = d.argmax(); best = max(best, (float(d[k]), tuple(P[k].round(2).tolist())), key=lambda o: o[0])
            if best[0] > DEEP: out.append((round(best[0], 2), a[0].tag, b[0].tag, best[1]))
    return sorted(out, key=lambda o: -o[0])

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    want = [a for a in sys.argv[1:] if a[0] != '-'] or list(T); bad = 0
    with ProcessPoolExecutor(4) as ex:
        for n, r in zip(want, ex.map(audit, want)):
            print(n, len(r), 'solapes'); bad += len(r)
            for d, a, b, p in r: print(f'   {d:.2f}  {a[0]}:{a[1]} × {b[0]}:{b[1]}  en {p}')
    sys.exit(bool(bad))
