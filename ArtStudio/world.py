"""El mundo de cada hogar: una parcela con su jardín y el sitio de la casa. La casa la levanta el juego con las piezas de `homekit.py`."""
import sys, os, json
from kit import *
from themes import T
from glb import GLB, linear
import embreex.rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from ligero import slim
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = HERE + '/build/mallas/worlds'
from house import House, X0, X1, Z0, Z1
from garden import Garden, SW, stream, pond
from life import Works
from estilo import Style
SPAN = 24.
class Parts(list):
    hiding = False      # lo que se ponga mientras tanto da sombra al resto pero no se guarda: ya está pintado en la lámina del hogar
    """Cada pieza recuerda qué línea la puso: así la auditoría de solapes puede señalarla."""
    def append(s, p):
        f = sys._getframe(1)
        while f.f_code.co_name in ('put', 'append', '<listcomp>', 'spread'): f = f.f_back
        p.tag = (f.f_code.co_name, f.f_lineno, len(s)); p.hide = Parts.hiding; super().append(p)
class World(Style, House, Garden, Works):
    def mover(s, name, p, x, y, z): s.movers.append((name, p, (x, y, z)))       # pieza suelta que se mueve sola
    def toy(s, name, p, x, y, z): s.mover(name, p, x, y, z)       # suelta y con física
    def __init__(s, name):
        s.name, s.t = name, T[name]; s.parts, s.water, s.anchors, s.lamps, s.scatter, s.movers, s.ghosts, s.fills = Parts(), [], {}, [], {}, [], [], []; s.build()
    def put(s, p, x=0, y=0, z=0, yaw=0): s.parts.append((p if not yaw else p.turn(yaw)).at(x, y, z)); return s.parts[-1]
    def anchor(s, name, x, y, z): s.anchors[name] = (x, y, z)
    def wood(s, w, h, d, k=0, **a): a.setdefault('jitter', .05); return box(w, h, d, a.pop('r', .035), mix(C(s.t['wood']), C(s.t['dark']), k), 'wood', **a)

    # ---------- Cierre ----------
    def build(s): s.taken = []; s.garden()
    def bake(s, m):
        """Sombra de rincón y luz de los farolillos, calculadas con rayos y guardadas en los vértices."""
        N = len(m.v); sc = rs.EmbreeScene(); TriangleMesh(sc, m.v[m.f].astype('f4')); g = np.random.default_rng(1); near = (np.abs(m.v[:, 0]) < 9) & (np.abs(m.v[:, 2]-.5) < 11); ao = np.zeros(N); K = 40; o = (m.v+m.n*.012)
        for i in range(K):
            d = g.normal(size=(N, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d = d+m.n*1.02; d /= np.linalg.norm(d, axis=1, keepdims=True); h = sc.run(o.astype('f4'), d.astype('f4'), query='DISTANCE', dists=np.full(N, 1.7, 'f4')); ao += np.where(h < 1.69, np.clip(h/1.7, 0, 1)**.7*.75, 1)
        ao = ao/K; lamp = np.zeros(N)
        for x, y, z, k in s.lamps:
            for j in range(5):
                q = V(x, y, z)+g.normal(size=3)*.09; e = q-o; r = np.linalg.norm(e, axis=1); e /= r[:, None]; c = np.clip((m.n*e).sum(1)*.75+.25, 0, 1)*k/(.55+r*r)*np.clip(1-r/6.5, 0, 1); i = np.where((c > .004) & near)[0]
                h = sc.run(o[i].astype('f4'), e[i].astype('f4'), query='DISTANCE', dists=(r[i]-.22).clip(.01).astype('f4')); lamp[i] += np.where(h < r[i]-.24, 0, c[i])/5
        m.d[:, 3] = np.clip(lamp*.8, 0, 1); return np.clip(ao, 0, 1)
    def walk(s, m):
        cell = .1; x0, z0, cols, rows = -6.4, .7, 128, 81; bad = np.zeros((rows, cols), bool); f = m.f[m.solid]; v = m.v; lo, hi = v[f][:, :, 1].min(1), v[f][:, :, 1].max(1); t = v[f[(hi > .13) & (lo < 1.25)]]; a = t[:, 1]-t[:, 0]; b = t[:, 2]-t[:, 0]; n = np.clip((np.linalg.norm(np.cross(a, b), axis=1)*220).astype(int)+3, 3, 4000); i = np.repeat(np.arange(len(t)), n); u = rng.random((len(i), 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1-u, u); p = t[i, 0]+a[i]*u[:, :1]+b[i]*u[:, 1:]; p = p[(p[:, 1] > .13) & (p[:, 1] < 1.25)]
        c, r = ((p[:, 0]-x0)/cell).astype(int), ((p[:, 2]-z0)/cell).astype(int); k = (c >= 0) & (c < cols) & (r >= 0) & (r < rows); bad[r[k], c[k]] = True; X, Z = np.meshgrid(x0+cell*(np.arange(cols)+.5), z0+cell*(np.arange(rows)+.5)); wet = (np.abs(X-stream(Z)) < SW+.12) & (Z > 4.3) | (pond(X, Z) < 1.3); bx, bz = s.bridge_at; wet &= ~((np.abs(Z-bz) < .62) & (np.abs(X-bx) < 1.4)); free = ~bad & ~wet & (np.abs(X) < 5.9) & (Z < 8.5); free[:, :1] = free[:, -1:] = False; return {'x0': x0, 'z0': z0, 'cell': cell, 'cols': cols, 'free': ''.join('1' if q else '0' for q in free.ravel())}
    def export(s):
        m = join(s.parts); ao = s.bake(m); g = GLB(); seen = np.concatenate([np.full(len(p.f), not getattr(p, 'hide', False)) for p in s.parts]); top = g.node('world', extras={'ground': s.walk(join(s.parts+s.ghosts)), 'sky': s.t['sky'], 'lawn': {'sea': s.t['water'], 'cloud': s.t['sky']}.get(s.t['far'], s.t['ground'][0]), 'lamps': [[round(float(q), 3) for q in l] for l in s.lamps], 'foam': s.t['water'], 'bridge': [round(float(q), 3) for q in s.bridge_at], 'far': s.t['far']}); 
        # Se trocea en zonas para que el navegador no dibuje lo que no se ve.
        axis = np.argmax(np.abs(m.g), 1); lay = np.round(m.d[:, 0]*8); m.d[:, 0] = (lay*3+axis)/32
        key = np.column_stack([np.round(m.v*2500), np.round(m.n*24), np.round(m.c*255), np.round(m.d*[32, 63, 31, 0])]).astype(np.int32); key = np.ascontiguousarray(key).view(np.dtype((np.void, key.shape[1]*4))).ravel(); _, one, inv = np.unique(key, return_index=True, return_inverse=True); f0 = one[inv.ravel()][m.f]; f0, m.f = f0[seen], m.f[seen]
        ce = m.v[m.f].mean(1); far = (np.abs(ce[:, 0]) > 7.) | (ce[:, 2] < -11.4) | (ce[:, 2] > 10.1); zone = np.where(far, np.where(ce[:, 0] > 0, 21, 20), np.clip((ce[:, 0]+7.)//4.7, 0, 2)+np.clip((ce[:, 2]+7.)//4.6, 0, 3)*3).astype(int); tri = nv = 0
        def cut(f):      # como mucho 65 535 vértices por malla: índices de 16 bits
            u = np.unique(f); 
            if len(u) < 65535: return [f]
            c = m.v[f].mean(1); h = c[:, 0]+c[:, 2]; k = h < np.median(h); return cut(f[k])+cut(f[~k])
        for q in np.unique(zone):
            z = f0[zone == q]; z = z[(z[:, 0] != z[:, 1]) & (z[:, 1] != z[:, 2]) & (z[:, 0] != z[:, 2])]; z = slim(m.v, m.n, m.c, z, np.column_stack([ao, m.d[:, 1:4]]), .012 if q >= 20 else .0045, .06)
            for i, f in enumerate(cut(z)):
                u, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; tri += len(f); nv += len(u); g.node(f'zone_{q}_{i}', top, s=[SPAN]*3, mesh=g.mesh(f'zone_{q}_{i}', 'Toy', m.v[u], m.n[u], f, color=np.column_stack([m.c[u], ao[u]]), detail=m.d[u], span=SPAN))
        w = [np.concatenate([x[i] for x in s.water]) for i in (0, 1, 3, 4)]; k = 0; F = []
        for x in s.water: F.append(x[2]+k); k += len(x[0])
        g.node('water', top, mesh=g.mesh('water', 'Water', w[0], w[1], np.concatenate(F), color=np.column_stack([np.tile(C(s.t['water']), (len(w[0]), 1)), np.ones(len(w[0]))]), uv=w[2], detail=np.column_stack([w[3], np.zeros((len(w[0]), 2))])))
        for name, (p, q, c) in s.scatter.items(): g.node('scatter_'+name, top, mesh=g.mesh('scatter_'+name, 'Scatter', p, np.tile([0, 1, 0], (len(p), 1)), np.arange(len(p)//3*3).reshape(-1, 3), color=np.column_stack([c, np.ones(len(c))]), uv=q))
        def site(name, p, at, extras=None):
            p = p.copy(); key = np.column_stack([np.round(p.v*2500), np.round(p.n*24), np.round(p.c*255), np.round(p.d*[8, 63, 31, 0])]).astype(np.int32); _, one, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); f = one[inv.ravel()][p.f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; f = slim(p.v, p.n, p.c, f, p.d[:, 1:3]); u, inv = np.unique(f, return_inverse=True); p.v, p.n, p.c, p.d, p.g, p.f = p.v[u], p.n[u], p.c[u], p.d[u], p.g[u], inv.reshape(-1, 3)
            return g.node(name, top, t=at, extras=extras, s=[SPAN]*3, mesh=g.mesh(name, 'Toy', p.v, p.n, p.f, color=np.column_stack([p.c, np.ones(len(p.v))]), detail=np.column_stack([(np.round(p.d[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32, p.d[:, 1:]]), span=SPAN))
        for i, (p, x, y, z, r) in enumerate(s.fills): site(f'fill_{i}', p, (x, y, z), {'r': r})
        for name, p, at in s.movers: g.node('mover_'+name, top, t=at, s=[SPAN]*3, mesh=g.mesh('mover_'+name, 'Toy', p.v, p.n, p.f, color=np.column_stack([p.c, np.ones(len(p.v))]), detail=np.column_stack([(np.round(p.d[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32, p.d[:, 1:]]), span=SPAN))
        for name, phases in s.yard.items():      # obras del jardín: el navegador enseña la fase que toque
            x, z = s.SITES[name][:2]
            for phase, p in phases.items():
                if phase == 'spin':
                    for i, q in enumerate(p['part']): site(f'site_{name}_{p["kind"]}_{i}', q, (x+p['at'][0], p['at'][1], z+p['at'][2]))
                else: site(f'site_{name}_{phase}', p, (x, 0, z), {'cut': s.cuts[name]} if phase == 2 else None)
        for name, p in s.anchors.items(): g.node('anchor_'+name, top, t=p)
        d = g.node('breeze', top); g.animation('AmbientLoop', [0, 4, 8], [(d, 'translation', [[0, 0, 0], [0, .01, 0], [0, 0, 0]])]); os.makedirs(OUT, exist_ok=True); out = g.save(f'{OUT}/lot_{s.name}.glb.gz')
        return {'id': 'lot_'+s.name, 'file': f'worlds/lot_{s.name}.glb.gz', **out, 'triangles': int(tri), 'vertices': int(nv), 'meshCount': len(np.unique(zone))+1, 'attachments': sorted('anchor_'+a for a in s.anchors), 'animations': {'AmbientLoop': {'durationSeconds': 8, 'channels': 1, 'movingChannels': 1, 'loop': True}}}

def make(n): return World(n).export()
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    want = sys.argv[1:] or list(T)
    with ProcessPoolExecutor(4) as ex: res = list(ex.map(make, want))
    for r in res: print(r['id'], r['triangles'], r['vertices'], r['bytes'])
    if len(sys.argv) < 2: json.dump(res, open(HERE+'/worlds.json', 'w'), ensure_ascii=False)
