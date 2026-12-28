"""El valle de los nidos: los ocho mundos en miniatura, cada uno en su isla sobre las nubes. Es lo que se ve al empezar una historia para elegir hogar.
Las piezas son las mismas de cada parcela (`estilo.py`, `garden.py`), así que la miniatura promete justo lo que luego hay. `python3 valley.py` escribe `Art/props/valley.glb.gz`."""
import json, sys
from kit import *
from themes import T
from glb import GLB
from ligero import slim, compact
from furniture import O, L, tb, soft
from world import World, OUT, SPAN
from estilo import dark, SNOW
R = 3.0                                                                              # radio de cada isla
EDGE = lambda a, k=0: 1+.045*np.sin(a*3+k)+.03*np.sin(a*5+1.3*k)
def rill(z): return .95+.22*np.sin(z*1.5+.4)                                         # el arroyo baja por la derecha y cae por el borde

class Isle(World):
    def build(s): s.taken = []; s.isle()
    def height(s, x, z): return np.zeros(np.shape(x))
    def isle(s):
        t = s.t; k = list(T).index(s.name); g = np.random.default_rng(40+k); far = t['far']; f = t['fabric']
        # Suelo con camino y orilla del arroyo
        a = np.linspace(0, 2*pi, 97); q = np.concatenate([np.linspace(0, .94, 34), [.98, 1.0]]); A, Q = np.meshgrid(a, q); e = EDGE(A, k)*R; x, z = (np.sin(A)*Q*e).ravel(), (np.cos(A)*Q*e*.92).ravel(); c = s.ground_color(x*2.1, z*2.1)
        way = np.abs(x+.16*np.sin(z*1.7))+(z < .15)*9; c = np.where((way < .37)[:, None], mix(C(t['path']), C(t['edge']), .28), c); c = np.where((way < .30)[:, None], C(t['path']), c)
        wet = np.abs(x-rill(z))+(z < .1)*(.1-z)*1.2; c = np.where((wet < .36)[:, None], mix(C(t['path']), C(t['edge']), .2), c); y = np.where(Q.ravel() > .97, -.05, 0)-.13*np.clip(1-(wet/.27)**2, 0, 1); v = np.stack([x, y, z], 1); fc = quads(len(q), 97); m = np.cross(v[fc[0, 1]]-v[fc[0, 0]], v[fc[0, 2]]-v[fc[0, 0]]); fc = fc if m[1] > 0 else fc[:, ::-1]
        s.put(Part(v, normals(v, fc), fc, v[:, [0, 2]], c, 'none'))
        # Por debajo: césped que cuelga, capas de tierra o de nube y raíces
        prof = [(1.0, -.05), (1.03, -.13), (1.0, -.26), (.95, -.34), (.93, -.52), (.8, -.95), (.82, -1.05), (.58, -1.55), (.6, -1.62), (.3, -2.2), (.08, -2.65)]
        base = C(t['rock']); lip = C(t['ground'][2]); tones = [lip, lip, dark(t['ground'][2], .12), dark(t['wood'], .15), dark(t['wood'], .1), dark(t['wood'], .3), mix(base, C(t['wood']), .25), dark(base, .12), dark(base, .05), dark(base, .25), dark(base, .4)]
        if far == 'cloud': tones = [C(SNOW)]*3+[C('#ffe9f1')]*3+[C('#ffd9e6')]*5
        P = []; K = []
        for i, (r, h) in enumerate(prof): w = 1+(i > 3)*.07*np.sin(a*7+i*1.9)+(i in (1, 2))*.012*np.sin(a*31); P.append(np.stack([np.sin(a)*r*R*EDGE(a, k)*w, np.full(97, h)-(i == 2)*.06*np.abs(np.sin(a*15)), np.cos(a)*r*R*EDGE(a, k)*w*.92], 1)); K.append(np.tile(tones[i], (97, 1)))
        v = np.concatenate(P); fc = quads(len(prof), 97); o = np.cross(v[fc[200, 1]]-v[fc[200, 0]], v[fc[200, 2]]-v[fc[200, 0]]); fc = fc if o@(v[fc[200, 0]]*[1, 0, 1]) > 0 else fc[:, ::-1]; s.put(Part(v, normals(v, fc), fc, v[:, :2], np.concatenate(K), 'none'))
        if far == 'cloud':
            for i in range(13): b = i*2*pi/13+.2; s.put(s.cloud(.5+.16*(i % 3), i, 14, 9), sin(b)*R*.93, -.95-.1*(i % 2), cos(b)*R*.86)
        elif far != 'sea':
            for i in range(9): b = i*2*pi/9+.4; s.put(tb([(sin(b)*R*.84, -.45, cos(b)*R*.78), (sin(b)*R*.86, -.95, cos(b)*R*.8), (sin(b+.1)*R*.74, -1.35-.3*(i % 3), cos(b+.1)*R*.69)], [.05, .04, .012], dark(t['wood'], .25), 7, 3))
        if t['tree'] == 'pine':
            for i in range(26): b = i*2*pi/26+.1; h = .22+.2*((i*7) % 5)/4; r = R*float(EDGE(b, k)); s.put(L([(.0, -h), (.05, 0), (0, .02)], '#dff2fd', 7), sin(b)*r*.99, -.27, cos(b)*r*.91)
        # La casita, sus árboles y lo que hace único el sitio
        p, light = getattr(s, 'cot_'+s.name)(); s.put(join(p).size(1.12), -.05, 0, -.75); s.lamps.append((0, light, .5, .8))
        tr = t['tree']; s.tree(-1.95, -.95, .82 if tr in ('pine', 'cactus') else .74, 1); s.put(s.second(0).size(.82), 1.72, 0, -1.28); s.tree(-.95, -2.05, .5, 4); s.put(s.second(1).size(.55), 2.35, 0, -.35)
        for (h, *_), x, z, w in zip(s.corners(), (-1.62, 2.02), (1.02, 1.02), (.62, .5)): s.put(h.copy().size(w), x, 0, z)
        s.put(join(getattr(s, 'post_'+s.name)()).size(.72), -.52, 0, .95); s.lamps.append((-.5, .8, 1.1, .6)); s.put(join(getattr(s, 'post_'+s.name)()).size(.6), .5, 0, 2.05); s.lamps.append((.5, .65, 2.2, .5))
        for i in range(16):
            b, r = g.uniform(0, 2*pi), R*g.uniform(.55, .9); x, z = sin(b)*r, cos(b)*r*.9
            if abs(x) < .55 and z > 0 or abs(x-rill(z)) < .5 and z > -.2 or np.hypot(x+1.62, z-1.02) < .85 or np.hypot(x-2.02, z-1.02) < .65 or np.hypot(x, z+.75) < 1.35 or np.hypot(x+1.95, z+.95) < .4: continue
            s.put(s.bush(.17+.08*g.random(), i) if i % 3 == 0 else s.tall(i, .3+.12*(i % 3)), x, 0, z)
        for i in range(7): z = .5+i*.33; j = 1 if i % 2 else -1; s.put(s.rock(.07+.03*(i % 3), 60+i, i % 2 == 0), float(rill(z))+j*.31, 0, z)
        # Agua: arroyo y salto
        zs = np.concatenate([np.linspace(.2, 2.52, 20), [2.62, 2.72, 2.78, 2.8]]); ys = np.concatenate([np.full(20, -.055), [-.07, -.16, -.4, -.8]]); extra = np.linspace(-1.0, -2.0, 9); zs = np.append(zs, np.full(9, 2.82)+np.linspace(.02, .12, 9)); ys = np.append(ys, extra); n = len(zs)
        w = np.where(np.arange(n) < 20, .24*np.clip(.35+np.arange(n)/6, 0, 1), .22+.02*np.clip(np.arange(n)-22, 0, 9)); U, I = np.meshgrid(np.linspace(-1, 1, 7), np.arange(n)); xc = rill(np.minimum(zs, 2.7)); v = np.stack([xc[I]+U*w[I], ys[I], zs[I]], -1).reshape(-1, 3); fc = quads(n, 7); m = np.cross(v[fc[5, 1]]-v[fc[5, 0]], v[fc[5, 2]]-v[fc[5, 0]]); fc = fc if m[1] > 0 else fc[:, ::-1]
        run = np.append(0, np.cumsum(np.hypot(np.diff(zs), np.diff(ys)))); foam = np.clip(np.abs(U)**5*.7+np.where(I > 20, .35, 0), 0, 1)*np.clip((ys[I]+2.0)/.8, 0, 1)**.3
        s.water.append((v, normals(v, fc), fc, np.stack([U.ravel()*.5, run[I].ravel()], 1), np.stack([foam.ravel(), (I > 20).ravel()*1.], 1)))

class Nest(Isle):
    """El nido del centro: una isla mínima con ramitas trenzadas, plumón y flores. El huevo es el del juego y va aparte."""
    def build(s):
        s.taken = []; t = s.t; f = t['fabric']; a = np.linspace(0, 2*pi, 49); g = np.random.default_rng(7); r = 1.45; w = t['wood']
        q = np.linspace(0, 1, 12); A, Q = np.meshgrid(a, q); e = EDGE(A, 2)*r; x, z = (np.sin(A)*Q*e).ravel(), (np.cos(A)*Q*e).ravel(); v = np.stack([x, .16*np.cos(np.clip(Q.ravel(), 0, 1)*pi/2)-.04, z], 1); fc = quads(12, 49); m = np.cross(v[fc[0, 1]]-v[fc[0, 0]], v[fc[0, 2]]-v[fc[0, 0]]); fc = fc if m[1] > 0 else fc[:, ::-1]
        s.put(Part(v, normals(v, fc), fc, v[:, [0, 2]], s.ground_color(x*2.1, z*2.1), 'none')); prof = [(1.0, -.04), (1.04, -.1), (1.0, -.2), (.9, -.28), (.78, -.6), (.55, -.95), (.34, -1.3), (.06, -1.7)]; tone = [t['ground'][2]]*3+[dark(w, .15), dark(w, .1), dark(w, .3), dark(t['rock'], .1), dark(t['rock'], .3)]
        P = np.concatenate([np.stack([np.sin(a)*R_*r*EDGE(a, 2), np.full(49, h), np.cos(a)*R_*r*EDGE(a, 2)], 1) for R_, h in prof]); fc = quads(8, 49); o = np.cross(P[fc[100, 1]]-P[fc[100, 0]], P[fc[100, 2]]-P[fc[100, 0]]); fc = fc if o@(P[fc[100, 0]]*[1, 0, 1]) > 0 else fc[:, ::-1]; s.put(Part(P, normals(P, fc), fc, P[:, :2], np.repeat(np.array([C(c) for c in tone]), 49, 0), 'none'))
        for i in range(46):         # ramitas trenzadas en tres vueltas
            b = i*2.39996; y = .12+.24*((i*7) % 11)/11; R_ = .47+.24*y+.035*((i*5) % 4-1.5); c = np.linspace(b-.62, b+.62, 7); s.put(tb([(np.sin(k)*R_*(1+.05*np.sin(j*1.7+i)), y+.07*np.sin(j*.9+i*1.3), np.cos(k)*R_*(1+.05*np.sin(j*1.7+i))) for j, k in enumerate(c)], .028+.012*(i % 3 == 0), [w, dark(w, .18), mix(C(w), [1, .95, .8], .3)][i % 3], 6, 2, layer='wood'))
        for i in range(15): b = i*2.39996; k = np.sqrt((i+.5)/15)*.44; s.put(O(.15, .09, .15, c=['#fff6e6', '#ffe9d2', '#fffdf6'][i % 3], nu=10, nv=6), sin(b)*k, .13+.16*(k/.44)**3, cos(b)*k)
        for i in range(7): b = i*2*pi/7+.3; s.put(s.leaf(.3, .1, t['leaf'][i % 3]).turn(y=b), sin(b)*.62, .3, cos(b)*.62)
        for i in range(17):
            b = i*2*pi/17+.12; k = 1.02+.2*((i*5) % 3)/2; s.put(s.bloom(t['flowers'][i % 3], .11+.03*(i % 2)) if i % 3 else s.fern(.16, i), sin(b)*k, .06, cos(b)*k)
        s.put(s.mushlamp(.42, .19, f[0]), -.92, .03, .38); s.put(s.mushlamp(.28, .13, f[3]), -.72, .03, .72); s.lamps.append((-.9, .5, .6, .8)); s.put(s.rock(.17, 5, True), .98, .02, .32)
        for i in range(5): b = i*2*pi/5+.4; s.put(tb([(sin(b)*1.2, -.3, cos(b)*1.2), (sin(b)*1.2, -.62, cos(b)*1.2), (sin(b+.15)*1.02, -.85-.12*(i % 3), cos(b+.15)*1.02)], [.032, .026, .008], dark(w, .25), 6, 3))
    water = ()

def pack(s):
    """Una isla lista: piezas unidas, sombra y luz al horno, y solo los triángulos que se notan de lejos."""
    m = join(s.parts); ao = s.bake(m); axis = np.argmax(np.abs(m.g), 1); m.d[:, 0] = (np.round(m.d[:, 0]*8)*3+axis)/32
    key = np.ascontiguousarray(np.column_stack([np.round(m.v*2500), np.round(m.n*20), np.round(m.c*255), np.round(m.d*[32, 63, 31, 0])]).astype(np.int32)); key = key.view(np.dtype((np.void, key.shape[1]*4))).ravel(); _, one, inv = np.unique(key, return_index=True, return_inverse=True); f = one[inv.ravel()][m.f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    f = slim(m.v, m.n, m.c, f, np.column_stack([ao, m.d[:, 1:4]]), .016, .04); return m, ao, f

def one(name):
    s = Nest('mistwood') if name == 'nest' else Isle(name); m, ao, f = pack(s); u, f = compact(f); return name, m.v[u], m.n[u], f, np.column_stack([m.c[u], ao[u]]), m.d[u], s.water[0] if s.water else None, s.t

if __name__ == '__main__':
    from multiprocessing import Pool
    names = [*T, 'nest']
    with Pool(4) as p: made = p.map(one, names, 1)
    g = GLB(); top = g.node('valley'); tri = ver = 0
    for name, v, n, f, c, d, w, t in made:
        tri += len(f); ver += len(v); isle = g.node('isle_'+name, top, extras={'sky': t['sky'], 'water': t['water']}); parts = [f]
        while max(len(np.unique(q)) for q in parts) >= 65535: parts = [r for q in parts for r in np.array_split(q, 2)]
        for i, q in enumerate(parts): u, q = compact(q); g.node(f'land_{name}_{i}', isle, s=[SPAN]*3, mesh=g.mesh(f'land_{name}_{i}', 'Toy', v[u], n[u], q, color=c[u], detail=d[u], span=SPAN))
        if w: g.node('water_'+name, isle, mesh=g.mesh('water_'+name, 'Water', w[0], w[1], w[2], color=np.column_stack([np.tile(C(t['water']), (len(w[0]), 1)), np.ones(len(w[0]))]), uv=w[3], detail=np.column_stack([w[4], np.zeros((len(w[0]), 2))])))
        print(name, len(f), len(v))
    out = g.save(OUT+'/../props/valley.glb.gz'); json.dump({'id': 'valley', 'file': 'props/valley.glb.gz', **out, 'triangles': int(tri), 'vertices': int(ver), 'meshCount': len(names)*2-1, 'attachments': [], 'animations': {}}, open('valley.json', 'w')); print(out, tri)
