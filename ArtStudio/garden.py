"""El jardín, delante y alrededor de la casa (que la levanta el juego sobre el plano): manantial con cascada, arroyo con puente, huerto, merienda, columpio y casita. Copas y matas redondas, de color plano."""
from kit import *
from deco import carve
from house import oval, flatpoly, face, WHITE, INK, X0, X1, Z0, Z1
SW = .5                                                                              # semiancho del arroyo
PX, PZ, FX, FZ = 3.75, 4.15, 3.85, 3.0                                                # poza y cascada
def stream(z): z = np.asarray(z, float); return 2.25+1.45*np.exp(-np.clip(z-4.1, 0, None)**2/3.2)+.12*np.sin(z*1.1)
def inhouse(x, z): return (np.abs(x) < X1+.62) & (z > Z0-.45) & (z < Z1+.12)
MX, MZ = 5.7, -9.                                                                    # lo que llega a ocupar la casa ampliada del todo
CZ = -1.                                                                             # centro del claro
def pond(x, z): return np.hypot((x-PX)/1.12, (z-PZ)/.78)

class Garden:
    # ---------- Hojas y piedras ----------
    def clump(s, r, c, n=16, seed=0, ry=.86, tip=None):
        """Copa redonda de color plano con pinceladas de hoja más claras."""
        g = np.random.default_rng(seed); c = C(c); p = [ball(r, r*ry, r, c=c, nu=14, nv=9, lump=.05, seed=seed, layer='none', sway=.25)]; tip = C(tip) if tip is not None else mix(c, [1, 1, .72], .28)
        for i in range(n):
            a, h = i*2.4+g.random()*.4, .05+.9*((i+.5)/n); d = V(cos(a)*np.sqrt(1-h*h), h, sin(a)*np.sqrt(1-h*h)); t = np.cross(d, [0, 1, .01]); t /= np.linalg.norm(t); b = np.cross(d, t); q = oval(0, 0, r*.13, r*.075, tip if i % 3 else mix(c, [0, .05, .1], .16), n=8, a=g.random()*3); q.v = q.v[:, :1]*t+q.v[:, 1:2]*b+d*V(r, r*ry, r)*1.045; q.n[:] = d; q.d[:, 1] = .25; p.append(q)
        return join(p)
    def bush(s, r, i=0, bloom=True):
        t = s.t; c = [t['bush'], *t['leaf']][i % 4]; p = [s.clump(r, c, 12, i).at(0, r*.62), s.clump(r*.72, c, 8, i+1).at(-r*.85, r*.46, .06), s.clump(r*.66, c, 8, i+2).at(r*.86, r*.42, .04)]
        if bloom: p += [s.bloom(t['flowers'][(i+j) % 3], r*.30).at(cos(a)*r*q, r*(1.0+.32*h), sin(a)*r*.5+r*.35) for j, (a, q, h) in enumerate(((.2, .9, .2), (1.7, .2, 1.3), (2.9, .95, .2), (1.2, .6, -.9), (4.5, .5, 1.2)))]
        return join(p)
    def rock(s, r, seed, moss=True, c=None):
        t = s.t; p = ball(r, r*.82, r*.92, c=c or t['rock'], nu=16, nv=11, lump=.09, seed=seed, freq=2.6, layer='none', p=2.7); m = C(t['moss']); base = C(c or t['rock']); return p.shade(lambda v, c0: np.where((p.n[:, 1:2] > .55+.12*np.sin(v[:, :1]*9/r*.4)) & moss, m, np.where(p.n[:, 1:2] < -.05, base*.86, base)))
    def tuft(s, h, c): return join([s.leaf(h*(.8+.2*(i % 2)), h*.16, c, .8, 5).turn(y=i*1.256+.4) for i in range(5)])
    def tall(s, i, h=.62):
        """Flor grande de tallo: girasol, margarita o tulipán gordo."""
        t = s.t; c = t['flowers'][i % 3]; return join([tube([(0, 0, 0), (.02, h*.5, 0), (0, h, 0)], .022, t['leaf'][2], sides=6, layer='none', solid=False), s.leaf(.22, .07, t['leaf'][0]).at(0, .08), s.leaf(.2, .06, t['leaf'][1]).turn(y=2.8).at(0, .12), s.bloom(c, .17).at(0, h, .02)]).sway(.5, 0, h)

    # ---------- Terreno ----------
    def ground_color(s, x, z):
        g = [C(c) for c in s.t['ground']]; n = np.sin(x*1.1+z*.7)*.5+np.sin(x*.43-z*1.27+2)*.5; m = np.sin(x*1.9+1)*np.sin(z*1.6+x*.4); return np.where((m > .45)[:, None], g[2], np.where((n > .1)[:, None], g[1], g[0]))
    PATH = [((0, 1.2), (0, 3.9)), ((0, 3.9), (-.1, 6.3)), ((-.1, 6.3), (2.4, 6.55)), ((2.4, 6.55), (4.5, 7.25)), ((-.1, 6.3), (-2.9, 6.95)), ((-.1, 6.3), (.1, 14)), ((0, 4.35), (2.3, 4.7))]
    def path_dist(s, x, z):
        d = np.full(len(x), 9.)
        for a, b in s.PATH: a, b = np.array(a, float), np.array(b, float); ab = b-a; p = np.stack([x, z], 1)-a; h = np.clip(p@ab/(ab@ab), 0, 1); d = np.minimum(d, np.linalg.norm(p-h[:, None]*ab, axis=1))
        return np.minimum(d, np.maximum(np.hypot(x, z-4.0)-.62, 0))
    def wet(s, x, z): return np.minimum(np.where(z > 4.2, np.abs(x-stream(z))/SW, 9.), pond(x, z))
    def height(s, x, z):
        r = np.hypot(x, z-CZ); far = s.t['far']; bed = -.32*np.clip(1.28-s.wet(x, z), 0, 1)**.6
        if far in ('sea', 'cloud'): return bed-.03-np.clip((r-(12.4 if far == 'cloud' else 11.8)+.5*np.sin(np.arctan2(z, x)*5))/1.6, 0, 3)**1.3*(.35 if far == 'sea' else 1.2)
        back = np.clip((-z-10.)/7, 0, 1); side = np.clip((np.abs(x)-7.2)/7, 0, 1); return bed-.03+(back**1.4*3.2+side**1.5*1.6)*(1+.35*np.sin(x*.55+1))
    def garden(s):
        t = s.t; f = t['fabric']; A = s.anchor; g = np.random.default_rng(5); sx = lambda z: float(stream(z))
        def land(x0, x1, z0, z1, h, skip=None):
            nx, nz = round((x1-x0)/h), round((z1-z0)/h); X, Zz = np.meshgrid(np.linspace(x0, x1, nx+1), np.linspace(z0, z1, nz+1)); x, z = X.ravel(), Zz.ravel(); y = s.height(x, z); c = s.ground_color(x, z)
            if h < .5:
                p = s.path_dist(x, z)+.05*np.sin(x*5)*np.sin(z*4); w = s.wet(x, z); c = np.where((p < .56)[:, None], mix(C(t['path']), C(t['edge']), .28), c); c = np.where((p < .47)[:, None], C(t['path']), c); c = np.where((w < 1.42)[:, None], mix(C(t['path']), C(t['edge']), .22), c)
            v = np.stack([x, y, z], 1); fc = quads(nz+1, nx+1)[:, ::-1]; m = v[fc].mean(1)
            if skip: fc = fc[~skip(m[:, 0], m[:, 2])]
            return Part(v, normals(v, quads(nz+1, nx+1)[:, ::-1]), fc, v[:, [0, 2]], c, 'none')
        s.put(land(-7, 7, MZ-1, 13, .11, lambda x, z: (np.abs(x) < X1+.05) & (z > Z0) & (z < Z1))); s.put(land(-24, 24, MZ-14, 25, 1., lambda x, z: (x > -7) & (x < 7) & (z > MZ-1) & (z < 13)))
        slabs = []
        for k in range(700):
            x, z = g.uniform(-3.2, 5), g.uniform(1.9, 12.5)
            if s.path_dist(np.array([x]), np.array([z]))[0] > .27 or s.wet(np.array([x]), np.array([z]))[0] < 1.9 or any(np.hypot(x-a, z-b) < .46 for a, b in slabs): continue
            slabs.append((x, z)); s.put(ball(.22+.05*g.random(), .035, .17+.05*g.random(), c=mix(C(t['path']), [mix(C(t['edge']), [1, 1, 1], .35), C(t['rock']), C(WHITE)][k % 3], .45), nu=12, nv=6, lump=.06, seed=k, layer='none', p=2.6, solid=False), x, -.016, z, g.random()*3)
        s.waterfall(g); s.bridge(sx(6.55), 6.55); A('bridge', sx(6.55), 0, 6.55); A('bridge_look', sx(8), 0, 8.4); A('fountain', 2.2, 0, 4.7); A('fountain_look', PX, 0, PZ-.3)
        for i, (x, z) in enumerate(((-1.95, 3.36), (-3.8, 3.36), (-1.95, 5.32))): s.bed(x, z, i); A(f'garden_bed_{i+1}', x+(-.2, .2, 1.27)[i], 0, z+(-1.16, -1.16, 0)[i]); A(f'garden_bed_{i+1}_look', x, 0, z)
        s.works(); s.taken += [(x, z, (r or .3)+.12) for n, (x, z, r, _) in s.SITES.items() if n not in ('ducks', 'arch', 'lanterns')]+[(*at, .42) for *_, at in s.SITES.values()]+[(-2.2, 6.12, .42), (-1.55, 6.35, .4)]
        # Merienda
        x, z = 1.38, 3.05; q = grid(1.5, 1.05, .15, lambda a, b: np.array([mix(C(f[0]), [1, 1, 1], .48*((int((i+3)/.15) % 2)+(int((j+3)/.15) % 2))) for i, j in zip(a, b)]), 'none', y=.02, crisp=True, solid=False); s.put(q, x, 0, z, .12); s.put(carve('hamper').size(.78), x+.48, 0, z-.2, -.3); s.put(carve('cupcake').size(.95), x-.08, .022, z+.12)
        A('photo', 0, 0, 4.05); A('exit', 0, 0, 1.9)
        s.tree(-6.65, 2.5, 1.2, 0); pine = t['tree'] == 'pine'; s.tree(6.7, 2.45, .85 if pine else 1.1, 3); s.tree(-5.2 if pine else -5.6, 7.3, .8 if pine else .85, 5); s.swing(-3.55, 6.7); A('bench', -3.3, 0, 7.66); A('bench_seat', -3.55, .47, 6.78); A('bench_seat_look', -3.4, 0, 9)
        for x, z in ((-.8, 3.3), (.95, 5.35), (3.45, 8.2), (-1.72, 8.25)): s.post(x, z)
        s.home_small(4.95, 5.45); A('cottage', 4.3, 0, 6.85); A('cottage_look', 4.95, 0, 5.45); s.chest(-4.9, 5.75) if False else s.chest(1.05, 7.85); A('chest', .62, 0, 7.3); A('chest_look', 1.05, 0, 7.85); s.sign(-.78, 7.9); s.mailbox(.86, 2.3); A('meadow', -1.35, 0, 6.6); A('meadow_look', -1.2, 0, 9)
        for a, b in (((-5.9, 8.7), (-.75, 8.9)), ((.75, 8.9), (1.65, 8.9)), ((3.05, 8.9), (5.9, 8.7)), ((-6.1, 4.4), (-6.1, 8.6)), ((6.1, 4.4), (6.1, 8.6))): s.fence(a, b)
        for i, (x, z, r) in enumerate(((-4.95, 2.3, .34), (-5.2, 3.3, .3), (5.8, 2.05, .2), (5.86, 3.3, .2), (5.6, 4.4, .26), (-5.5, 5.4, .3), (-4.9, 8.2, .32), (2.2, 2.02, .22))):
            if t['tree'] in ('pine', 'cactus') and (x, z) == (-4.9, 8.2): continue
            if r > .01: s.taken.append((x, z, r*1.5)); s.put(s.bush(r, i), x, 0, z)
        for i in range(34):
            x, z = g.uniform(-5.7, 5.7), g.uniform(1.9, 8.5)
            if s.clear(x, z, .16): s.taken.append((x, z, .3)); s.put(s.tall(i, .42+.2*(i % 3)*.6), x, 0, z).soft()
        s.hedge(g)
        for i in range(26):
            x, z = g.uniform(-6.6, 6.6), g.uniform(9.5, 12.6)
            if s.path_dist(np.array([x]), np.array([z]))[0] > .95 and s.wet(np.array([x]), np.array([z]))[0] > 2.1 and all(np.hypot(x-a, z-b) > .85 for a, b, _ in s.taken): s.taken.append((x, z, .4)); s.put(s.bush(.26+.12*g.random(), i), x, 0, z)
        s.special(); s.fill(); s.around(); s.sow()
    def hedge(s, g):
        for i in range(13): s.put(s.bush(.5+.2*g.random(), i, i % 3 == 0), -6.6+i*1.1, float(s.height(np.array([-6.6+i*1.1]), np.array([MZ-1.2]))[0]), MZ-1.1-.3*(i % 2))
    def fill(s):
        """Lo que hay donde la casa todavía no llega. Va en piezas sueltas: al ampliar, el navegador quita las que estorban."""
        t = s.t; k = 'pine' if t['tree'] == 'pine' else t['tree']; w = t['wood']; f = t['fabric']; big = 1.05 if k in ('pine', 'cactus') else .95
        def tree(q, seed): n = len(s.parts); s.tree(0, 0, q, seed); p = join(s.parts[n:]); del s.parts[n:]; return p
        log = lambda l, r=.13: join([tube([(-l/2, 0, 0), (l/2, 0, 0)], r, t['dark'], sides=12, seg=1, layer='wood')]+[oval(0, 0, r*.86, r*.86, mix(C(w), [1, 1, 1], .35), .002).turn(y=q*pi/2).at(q*l/2, 0, 0) for q in (-1, 1)])
        logs = join([log(1.0-.05*(i % 2)).at(.04*(i % 2), .13+.22*j, -.28+.28*i+.14*j) for j in range(3) for i in range(3-j)])
        barrow = join([box(.8, .3, .52, .09, f[0], 'none', seg=2).at(0, .42), ball(.36, .16, .22, c='#8d5a3c', nu=18, nv=9, layer='none').at(0, .56), ball(.17, .17, .05, c=t['dark'], nu=18, nv=11, layer='none').at(-.52, .17)]+[tube([(-.5, .2, z), (.1, .36, z), (.72, .5, z)], .028, w, sides=7, layer='wood') for z in (-.2, .2)]+[tube([(.28, .3, z), (.3, 0, z)], .028, w, sides=7, seg=1, layer='wood') for z in (-.2, .2)]+[s.bloom(t['flowers'][i % 3], .1).at(-.16+.16*i, .74, .05*(i % 2)) for i in range(3)])
        line = join([tube([(q*1.05, -.03, 0), (q*1.0, 1.35, 0)], .045, w, sides=9, seg=1, layer='wood') for q in (-1, 1)]+[tube([(-1, 1.28, 0), (0, 1.17, 0), (1, 1.28, 0)], .012, WHITE, sides=5, layer='none')]+[box(l, h, .025, .012, c, 'knit', sub=.2).at(x, 1.19-h/2, 0) for x, l, h, c in ((-.62, .42, .52, f[0]), (-.12, .3, .34, WHITE), (.3, .3, .4, f[3]), (.7, .22, .3, f[2]))]).sway(.12, .7, 1.2)
        barrel = join([lathe([(.24, 0), (.3, .22), (.3, .42), (.25, .64), (.2, .65), (.2, .6), (0, .6)], w, 22, 'wood'), *[tube([(cos(a)*r, y, sin(a)*r) for a in np.linspace(0, 2*pi, 23)], .016, t['dark'], sides=6, seg=1, layer='none', caps=False) for y, r in ((.14, .285), (.5, .285))], ball(.2, .02, .2, c=t['water'], nu=18, nv=6, layer='none').at(0, .6), s.bloom(t['flowers'][1], .09).at(.05, .63, .04)])
        things = [(tree(big, 4), -5.75, -3.4, 1.05), (tree(big*.9, 6), 5.7, -4.3, 1.), (tree(big*.8, 2), -2.4, -7.7, .9), (tree(big*.9, 5), 2.9, -7.9, 1.), (logs, 5.35, .1, .6), (barrow, -5.35, .35, .7), (line, .2, -7.3, 1.1), (barrel, 4.95, -1.5, .32), (s.bush(.42, 1), -4.95, -1.3, .6), (s.bush(.34, 2), 5.1, -2.7, .5), (s.bush(.38, 3), -4.7, -5.2, .55), (s.bush(.36, 0), 5.0, -6.0, .5), (s.rock(.3, 7), -6.2, -.7, .35), (s.rock(.24, 8), -.95, -8.5, .3)]+[(join([s.tall(i+j, .4+.1*j).at(.2*j-.2, 0, .12*(j % 2)) for j in range(3)]), x, z, .35) for i, (x, z) in enumerate(((-4.7, -2.4), (4.85, -.55), (-5.4, -6.6), (1.3, -6.6), (-1.2, -6.5), (6.2, -1.9)))]
        s.fills = [(p, x, float(s.height(np.array([x]), np.array([z]))[0]) if abs(z) > 9 else -.03, z, r) for p, x, z, r in things]
    def clear(s, x, z, r):
        o = np.array([x]), np.array([z])
        if s.path_dist(*o)[0] < r+.42 or s.wet(*o)[0] < 1.75+r*1.6 or inhouse(x, z-r-.5): return False
        keep = [(-1.95, 3.36, 1.05), (-3.8, 3.36, 1.05), (-1.95, 5.32, 1.05), (-2.15, 2.2, .6), (-3.6, 2.2, .6), (-2.9, 2.2, .6), (-1.3, 2.2, .7), (-2.2, 6.42, .5), (-1.5, 6.62, .4), (-4.5, 5.2, .45), (1.38, 3.05, 1.0), (0, 4.0, 1.1), (-3.55, 6.7, 1.1), (4.95, 5.45, 1.1), (5.05, 3.35, .36), (5.05, 4.1, .3), (2.62, 3.3, .34), (2.5, 3.95, .25), (1.05, 7.85, .55), (-.78, 7.9, .4), (.86, 2.3, .4), (3.85, 2.6, 1.5), (2.35, 4.55, .4), (-6.65, 2.5, .7), (6.7, 2.45, .7), (-5.6, 7.3, .5), (-1.35, 6.6, .4), (4.3, 6.85, .5), (-3.7, 4.1, .5), (-1.72, 8.25, .32), (3.9, 6.9, .6), (-2.3, 7.5, .5), (.95, 5.35, .32), (3.45, 8.2, .32), (-.82, 2.35, .32), (-3.3, 7.65, .6), (-2.6, 7.6, .72), *((a, b, .34) for a in (1.67, 2.57, 3.47) for b in (5.93, 7.17)), (-.9, 3.2, .4), (-.77, 5.05, .4), (-2.4, 3.95, .6), (.62, 7.3, .5), (-2.85, 7.25, .5), (2.2, 4.7, .4)]; return all(np.hypot(x-a, z-b) > r+q for a, b, q in keep+s.taken)
    def waterfall(s, g):
        """Peñasco con cascada y cueva encendida, mirando a quien juega."""
        for i, (x, y, z, r) in enumerate(((3.0, .3, 2.62, .62), (4.72, .32, 2.62, .66), (3.35, .85, 2.35, .52), (4.4, .85, 2.35, .52), (3.85, .9, 2.25, .6), (2.62, .1, 3.3, .3), (5.05, .1, 3.35, .32), (2.5, .05, 3.95, .2), (5.05, .06, 4.1, .22), (4.78, .04, 4.56, .16), (3.2, 1.3, 2.3, .3), (4.5, 1.3, 2.3, .3))): s.put(s.rock(r, i), x, y, z)
        xs = np.linspace(-.42, .42, 9); prof = np.array([(2.1, 1.42), (2.5, 1.41), (2.72, 1.34), (2.86, 1.05), (2.94, .6), (3.0, .15), (3.04, -.12)]); T_ = np.linspace(0, 6, 25); zz, yy = np.interp(T_, range(7), prof[:, 0]), np.interp(T_, range(7), prof[:, 1]); X, K = np.meshgrid(xs, np.arange(25)); v = np.stack([FX+X*(1+.3*K/24), yy[K]+.02*np.cos(X*9), zz[K]+.05*np.cos(X*7)], -1).reshape(-1, 3); fl = np.concatenate([[0], np.cumsum(np.hypot(np.diff(zz), np.diff(yy)))]); fo = np.clip(np.abs(X)/.42, 0, 1)**4*.6+.4*(yy[K] < .2); s.water.append((v, normals(v, quads(25, 9)[:, ::-1]), quads(25, 9)[:, ::-1], np.stack([X.ravel(), -fl[K].ravel()], 1), np.stack([np.clip(fo, 0, 1).ravel(), np.ones(X.size)], 1)))
        a = np.linspace(0, 2*pi, 41); R, B = np.meshgrid(np.linspace(0, 1, 9), a, indexing='ij'); v = np.stack([PX+np.cos(B)*R*1.3, np.full(B.shape, -.1), PZ+np.sin(B)*R*.92], -1).reshape(-1, 3); near = np.exp(-(((v[:, 0]-FX)/.5)**2+((v[:, 2]-3.3)/.22)**2)); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(9, 41), v[:, [0, 2]], np.stack([np.clip(R.ravel()**7*.5+near, 0, 1), np.zeros(R.size)], 1))); s.anchor('splash', FX, .02, 3.2)
        zs = np.linspace(4.85, 24, 110); U, Q = np.meshgrid(np.linspace(-1, 1, 7), zs); v = np.stack([stream(Q)+U*SW*1.0, np.full(Q.shape, -.115), Q], -1).reshape(-1, 3); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(110, 7)[:, ::-1], np.stack([U.ravel()*SW, Q.ravel()], 1), np.stack([np.abs(U).ravel()**5*.7*np.clip((Q.ravel()-5.0)/.4, 0, 1), np.full(U.size, .45)], 1)))
        for i in range(30):
            z = 5.0+i*.17; k = 1 if i % 2 else -1
            if abs(z-6.55) < .85 or i % 5 == 0: continue
            r = .09+.08*g.random(); s.put(s.rock(r, 50+i, i % 3 == 0), float(stream(z))+k*(SW+.12+.06*g.random()), -.02, z)
        for i, (x, z) in enumerate(((3.05, 4.25), (4.45, 4.3), (3.4, 4.6))): s.put(join([ball(.17-.02*i, .015, .15, c=s.t['leaf'][i % 3], nu=16, nv=5, layer='none', solid=False), s.bloom(s.t['flowers'][(i+1) % 3], .085).at(.02, .04)]), x, -.075, z)
        for i, (x, z) in enumerate(((5.0, 3.75), (3.2, 5.35))): s.put(s.tuft(.5, s.t['leaf'][i % 3]), x, 0, z).soft()
    def bridge(s, x, z):
        t = s.t; n = 10
        for i in range(n): k = (i-(n-1)/2)/((n-1)/2); s.put(box(.165, .07, 1.2, .03, mix(C(t['wood']), [1, 1, 1], .12*(i % 2)), 'wood', solid=False).turn(z=-k*.10), x+k*.82, .035+.055*(1-k*k), z)
        for q in (-1, 1):
            s.put(tube([(x+k*.9, .42+.09*(1-k*k), z+q*.62) for k in np.linspace(-1, 1, 7)], .04, t['fabric'][1], sides=8, layer='none'))
            for k in (-1, 0, 1): s.put(tube([(0, -.12, 0), (0, .5, 0)], .06, t['trim'], sides=9, seg=1), x+k*.9, .04*(1-k*k), z+q*.62); s.put(ball(.09, .08, c=t['fabric'][3 if k else 0], nu=12, nv=8, layer='none'), x+k*.9, .54+.04*(1-k*k), z+q*.62)
        s.bridge_at = (x, z)
    def bed(s, x, z, i):
        t = s.t; p = [box(1.56, .28, .14, .06, t['wood'], 'wood', sub=.5, seg=2).at(0, .12, k*.52) for k in (-1, 1)] + [box(.14, .28, 1.05, .06, t['wood'], 'wood', seg=2).at(k*.72, .12) for k in (-1, 1)] + [ball(.1, .1, .1, c=t['trim'], nu=12, nv=8).at(a, .28, b) for a in (-.72, .72) for b in (-.52, .52)]
        p.append(box(1.4, .1, 1.0, .03, '#8d5a3c', 'none', sub=.4).at(0, .15)); p += [ball(.66, .05, .10, c='#a86f4a', p=2.6, nu=22, nv=7, layer='none').at(0, .2, b) for b in (-.3, .02, .34)]
        s.put(join(p), x, 0, z)       # lo plantado lo pone el navegador: crece de verdad
    # ---------- Árboles ----------
    def tree(s, x, z, k=1., seed=0, small=False):
        t = s.t; kind = t['tree']; L = t['leaf']; p = []; tops = [(0, 1.95, 0, .78), (.62, 1.72, .22, .52), (-.6, 1.7, .2, .54), (-.05, 2.5, 0, .55), (.1, 1.5, .5, .42)]
        if kind in ('oak', 'maple', 'blossom', 'cotton', 'star'):
            tc = {'star': '#6a5aa6', 'cotton': '#e6b09e', 'blossom': '#a8714a'}.get(kind, t['dark']); p = [lathe([(.34, -.08), (.2, .12), (.15, .6), (.2, 1.25)], tc, 14, 'wood')]; g = np.random.default_rng(seed)
            for i, (a, y, b, r) in enumerate(tops if not small else tops[:4]): p.append(s.clump(r, L[(i+seed) % 3], 20 if not small else 6, seed*9+i, .9).at(a, y, b))
            if not small:
                p += [oval(0, .62, .085, .11, mix(C(tc), [0, 0, 0], .4), .175)]
                for i in range(20):
                    a, y, b, r = tops[i % 5]; q = i*2.4; h = .1+.7*((i*7) % 10)/10; o = V(a, y, b)+V(cos(q)*np.sqrt(1-h*h), h*.9, abs(sin(q))*np.sqrt(1-h*h))*r*1.03
                    if kind in ('blossom', 'cotton'): p.append(s.bloom(['#ffffff', '#ff9ab8', '#ffd3e0'][i % 3], .11).at(*o))
                    elif kind == 'star' and i % 2: p.append(star(.10, '#ffe07a', glow=.6).at(*o))
                    elif kind == 'oak' and i % 2: p.append(ball(.075, c='#f0503f', nu=11, nv=8, layer='none').at(*o))
        elif kind == 'palm':
            p = [tube([(0, -.1, 0), (.1, .7, 0), (.32, 1.4, 0), (.55, 2.0, 0)], [.2, .15, .13, .12], '#d9a56c', sides=12, layer='none')] + [tube([(cos(a)*q, 0, sin(a)*q) for a in np.linspace(0, 2*pi, 13)], .025, '#b9804c', sides=5, seg=1, caps=False, layer='none').at(.02+.5*(i/6)**1.5, .25+i*.27) for i, q in enumerate((.17, .155, .15, .14, .135, .13, .125))] + [s.leaf(1.35, .24, L[i % 3], .95, 8).turn(y=i*2*pi/8+.2).at(.55, 1.95) for i in range(8)] + [ball(.14, c='#a9713f', nu=12, nv=8, layer='none').at(.55+cos(a)*.17, 1.88, sin(a)*.17) for a in (.6, 2.1, 4.2)]
        elif kind == 'pine':
            p = [lathe([(.2, -.08), (.15, .1), (.14, .6)], t['dark'], 12, 'wood')]
            for i, (y, r) in enumerate(((.5, .92), (.98, .74), (1.42, .56), (1.82, .38))): p.append(lathe([(r*.6, .02), (r*.98, 0), (r*1.0, .08), (r*.6, .38), (.05, .72), (0, .74)], L[i % 3], 24, 'none', wave=.0).at(0, y)); p.append(lathe([(r*.80, .245), (r*.62, .40), (.06, .75), (0, .77)], '#ffffff', 24, 'none', wave=.10, waves=6).at(0, y+.02))
            if not small: p += [ball(.075, c=['#f04c5e', '#ffc954', '#ffffff'][i % 3], nu=11, nv=8, layer='none', glow=.4*(i % 3 == 1)).at(cos(i*2.4)*(.90-.18*(i//4)), .6+.44*(i//4), sin(i*2.4)*(.90-.18*(i//4))) for i in range(16)] + [star(.2, '#ffd75e', glow=.6).at(0, 2.66)]
        elif kind == 'cactus':
            def rib(r, h, c): q = lathe([(r*.85, 0), (r, h*.2), (r, h*.75), (r*.75, h*.93), (0, h)], c, 24, 'none'); return join([q]+[oval(cos(a)*0, 0, .015, .05, WHITE) for a in ()]+[ball(.018, .05, .018, c=mix(C(c), [1, 1, .8], .6), nu=6, nv=5, layer='none').at(cos(a)*r*1.0, h*y, sin(a)*r*1.0) for a in np.arange(7)*.9 for y in (.25, .45, .65)])
            p = [rib(.36, 1.9, L[0])]
            for a, y, h, k2 in ((1, .65, .9, .1), (-1, .9, .7, -.05)): p += [tube([(0, y, 0), (a*.45, y+.02, k2), (a*.62, y+.2, k2)], [.17, .18, .19], L[0], sides=12, layer='none'), rib(.2, h, L[1]).at(a*.62, y+.15, k2)]
            p += [s.bloom('#ff7796', .2).at(0, 1.92), s.bloom('#ffd45a', .14).at(.62, 1.7, .1), s.bloom('#ff7796', .13).at(-.62, 1.76)]
        o = join(p).size(k).soft(); s.put(o, x, 0, z)
        if not small: s.put(tube([(0, 0, 0), (0, .5, 0)], .2*k, t['dark'], sides=8, seg=1), x, 0, z)
    def swing(s, x, z):
        """Balancín con toldo de rayas."""
        t = s.t; f = t['fabric']; w = t['wood']; p = [tube([(k*.78, -.02, q*.42), (k*.68, 1.42, 0)], .05, w, sides=9, seg=1) for k in (-1, 1) for q in (-1, 1)] + [tube([(-.78, 1.42, 0), (.78, 1.42, 0)], .055, w, sides=9, seg=1)]
        for i in range(8): p.append(box(.2, .05, .86, .02, f[0] if i % 2 else f[1], 'none', sub=.4).turn(x=.18).at(-.7+i*.2, 1.52, .02)); p.append(oval(-.7+i*.2, 1.42, .1, .09, f[0] if i % 2 else f[1], .46))
        s.put(join(p).turn(.12), x, 0, z)
        p = [tube([(k*.5, 1.37, 0), (k*.5, .5, .02)], .018, WHITE, sides=6, seg=1, layer='none') for k in (-1, 1)] + [box(1.16, .1, .46, .045, w, 'wood', seg=2).at(0, .36, .05), box(1.1, .12, .42, .055, f[2], 'none', seg=2).at(0, .43, .06), box(1.16, .42, .1, .045, w, 'wood', seg=2).at(0, .62, -.18), s.cushion(.36, .32, .16, f[3]).turn(x=-.25).at(-.33, .62, -.05), s.cushion(.34, .3, .16, f[0]).turn(x=-.25, z=.1).at(.35, .61, -.05)]; seat = join(p).turn(.12); s.ghosts.append(seat.copy().at(x, 0, z)); s.mover('swing', seat.at(0, -1.42), x, 1.42, z)       # cuelga de la barra y se balancea
    def post(s, x, z):
        t = s.t; s.put(join([tube([(0, -.05, 0), (0, .82, 0)], [.06, .05], t['trim'], sides=9, seg=1), box(.34, .05, .34, .02, t['trim'], 'wood').at(0, .84), ball(.17, .2, .17, c='#ffe6a3', nu=16, nv=11, layer='none', glow=.75, p=2.6).at(0, 1.05), lathe([(.25, 0), (.25, .04), (.05, .18), (0, .19)], t['roof'], 16, 'none').at(0, 1.2), ball(.05, c=t['fabric'][3], nu=9, nv=7, layer='none').at(0, 1.42)]), x, 0, z); s.lamps.append((x, 1.05, z+.25, .9))
    def fence(s, a, b):
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b-a); n = max(1, round(L/.36)); d = (b-a)/L; yaw = -np.arctan2(d[1], d[0]); c = mix(C(s.t['wood']), [1, 1, .95], .7); p = [box(L, .08, .05, .025, c*.94, 'none', sub=.8).at(0, y, -.04) for y in (.18, .38)]
        for i in range(n+1): p.append(box(.2, .48, .07, .035, c, 'none').at(-L/2+i*L/n, .24)); p.append(ball(.1, .09, .035, c=c, nu=10, nv=7, layer='none').at(-L/2+i*L/n, .48))
        m = (a+b)/2; s.put(join(p).turn(yaw), m[0], 0, m[1])
    def home_small(s, x, z):
        """Casita de seta."""
        t = s.t; cap = C(t['roof']); f = t['fabric']; p = [lathe([(.6, -.05), (.62, .2), (.52, .6), (.46, .95), (.5, 1.1)], '#fff3d9', 28, 'none'), lathe([(.45, .98), (.92, .94), (1.08, 1.0), (1.1, 1.14), (.98, 1.44), (.68, 1.76), (.3, 1.93), (0, 1.97)], cap, 34, 'none')]
        for a, h, r in ((1.2, .3, .2), (2.1, .34, .16), (.35, .32, .17), (1.65, .7, .17), (2.9, .3, .18), (4.4, .4, .2), (5.4, .35, .18), (.7, .75, .13), (3.4, .75, .14)): e = np.interp(h, [0, .3, .7, 1], [1.12, 1.0, .72, .1]); y = np.interp(h, [0, .3, .7, 1], [1.12, 1.42, 1.72, 1.97]); q = ball(r, .035, r, c=WHITE, nu=16, nv=7, layer='none'); q.turn(z=-(1-h)*1.15).turn(y=-a); p.append(q.at(cos(a)*e, y, sin(a)*e))
        dz = .56; p += [box(.4, .5, .08, .06, t['trim'], 'wood', seg=2).at(0, .25, dz), ball(.2, .17, .04, c=t['trim'], nu=18, nv=9).at(0, .5, dz), box(.28, .42, .05, .05, f[2], 'none', seg=2).at(0, .25, dz+.03), ball(.14, .12, .03, c=f[2], nu=16, nv=8, layer='none').at(0, .48, dz+.025), ball(.03, c=f[3], nu=8, nv=6, layer='none').at(.08, .28, dz+.07)] + [q for k in (-1, 1) for q in (ball(.11, .11, .03, c='#ffe08a', nu=16, nv=9, layer='none', glow=.7).turn(k*.62).at(k*.34, .66, .42), tube([(cos(a)*.115, sin(a)*.115, .02) for a in np.linspace(0, 2*pi, 17)], .025, t['trim'], sides=6, seg=1, caps=False).turn(k*.62).at(k*.34, .66, .42))] + [lathe([(.1, 0), (.1, .32), (.13, .33), (.12, .4), (0, .4)], '#d98d68', 12, 'none').at(-.5, 1.6, -.2), ball(.3, .05, .22, c=t['rock'], nu=16, nv=7, layer='none', p=2.6).at(0, .02, dz+.25)]
        s.put(join(p), x, 0, z, -.18); s.lamps.append((x-.1, .7, z+.95, .7)); s.put(s.bush(.2, 1), x+.8, 0, z+.55)
    def chest(s, x, z):
        t = s.t; g = '#ffc84a'; p = [box(.66, .34, .44, .07, t['wood'], 'wood', seg=2).at(0, .17)] + [box(.08, .36, .46, .03, g, 'none').at(k*.24, .18) for k in (-1, 1)] + [ball(.07, .08, .03, c=g, nu=12, nv=8, layer='none').at(0, .27, .22), box(.68, .3, .1, .05, t['wood'], 'wood', seg=2).turn(x=-.3).at(0, .48, -.24)]; r = np.random.default_rng(2)
        p += [ball(.06, .02, .06, c='#ffd65c', nu=11, nv=5, layer='none').turn(x=r.random(), z=r.random()).at(r.uniform(-.23, .23), .35+.05*r.random(), r.uniform(-.14, .14)) for _ in range(16)] + [ball(.065, .075, c=c, nu=8, nv=6, layer='none').at(a, .42, b) for c, a, b in (('#6fd2f0', -.12, .06), ('#c08cf0', .12, .03), ('#ff8fa8', .0, -.05))]; s.put(join(p).turn(.2), x, 0, z)
    def sign(s, x, z): t = s.t; s.put(join([tube([(0, -.05, 0), (.01, .74, 0)], .05, t['trim'], sides=9, seg=1), box(.62, .26, .07, .05, t['wood'], 'wood', seg=2).turn(z=.05).at(0, .62, .04), s.motif(.09).at(-.17, .61, .085), s.motif(.09).at(.17, .63, .085)]), x, 0, z)
    def mailbox(s, x, z): t = s.t; c = t['fabric'][0]; s.put(join([tube([(0, -.05, 0), (0, .5, 0)], .05, t['trim'], sides=9, seg=1), box(.32, .28, .34, .12, c, 'none', seg=2).at(0, .62), box(.2, .03, .02, .008, INK, 'none').at(0, .68, .172), face(.13, False, .176).at(0, .59), box(.03, .16, .07, .012, t['fabric'][3], 'none').at(.18, .74)]), x, 0, z)
    # ---------- Lo propio de cada hogar ----------
    def special(s):
        t = s.t; n = s.name; g = np.random.default_rng(21); free = lambda r: next(((x, z) for x, z in ((g.uniform(-5.5, 5.5), g.uniform(1.9, 8.2)) for _ in range(500)) if s.clear(x, z, r)), None)
        def spread(k, r, make):
            for i in range(k):
                q = free(r)
                if q: s.taken.append((*q, r)); s.put(make(i), q[0], 0, q[1])
        if n in ('mistwood', 'starlitgrove', 'amberwood'): spread(9, .3, lambda i: join([s.mushlamp(.34+.1*(i % 3), .2, [t['fabric'][0], t['fabric'][3], '#8fe0d0' if n != 'amberwood' else '#e8a24a'][i % 3]), s.mushlamp(.2, .12, t['fabric'][3]).at(.2, 0, .08)]).soft())
        if n == 'pearlcove': spread(8, .34, lambda i: s.coral(['#ff8f86', '#ffb58a', '#f7a3c4'][i % 3], .36+.1*(i % 2), i)); spread(7, .14, lambda i: s.seashell(['#ffc9b5', '#ffe39b', '#c4e6ff'][i % 3], .17)); spread(5, .14, lambda i: star(.17, ['#ff9d6e', '#ffcf6e'][i % 2], .22).turn(x=-pi/2).turn(y=i).at(0, .03))
        if n == 'starlitgrove': spread(7, .3, lambda i: s.crystal(['#a9c4ff', '#dcaaff', '#9fe9ff'][i % 3], .42, i, .3))
        if n == 'crystaloasis': spread(9, .36, lambda i: s.crystal(['#6fe0d6', '#ff9db6', '#ffcf73'][i % 3], .42+.1*(i % 2), i, .15)); spread(6, .18, lambda i: join([ball(.18, .17, c=t['leaf'][i % 3], nu=16, nv=10, layer='none').at(0, .14), face(.14, i % 2, .18).at(0, .14), s.bloom(t['flowers'][i % 3], .12).at(0, .31)]))
        if n == 'cloudisles': spread(7, .44, lambda i: s.cloud(.24+.06*(i % 3), i).soft())
        if n == 'amberwood': spread(6, .34, lambda i: s.pumpkin(.2+.05*(i % 3), i))
        if n == 'dewmeadow': spread(6, .18, lambda i: s.tall(1, .85).sway(.3, 0, 1))
        if n == 'snowlantern':
            q = next((q for q in (free(.3) for _ in range(60)) if q and q[0] > -4.2), (-3.3, 8.8)); s.taken.append((*q, .3)); s.put(s.snowman().size(.8), q[0], 0, q[1])
            spread(6, .2, lambda i: s.gift(t['fabric'][(i*2) % 4], t['fabric'][1] if i % 2 else t['fabric'][3], .24+.05*(i % 2)))
    def coral(s, c, h, seed):
        g = np.random.default_rng(seed); p = []
        for i in range(6): a = i*1.05; l = h*(.7+.4*g.random()); p.append(tube([(0, -.02, 0), (cos(a)*l*.25, l*.5, sin(a)*l*.2), (cos(a)*l*.5, l, sin(a)*l*.4)], [.07, .06, .055], C(c), sides=9, layer='none')); p.append(ball(.04, c=mix(C(c), [1, 1, 1], .5), nu=8, nv=6, layer='none').at(cos(a)*l*.5, l+.02, sin(a)*l*.4))
        return join(p)
    def seashell(s, c, r): p = ball(r, r*.55, r*.95, c=c, nu=28, nv=9, layer='none', half=True); return p.shade(lambda v, k: k*(1-.16*(np.cos(np.arctan2(v[:, 0], v[:, 2]+r)*16) > .2))[:, None]).soft()
    def crystal(s, c, h, seed, glow):
        g = np.random.default_rng(seed); p = []
        for i in range(4): l, r, a = h*(1.15 if i == 0 else .5+.35*g.random()), .11 if i == 0 else .075, i*2.0; p.append(join([lathe([(r*.7, -.03), (r, l*.25), (r*.95, l*.7), (0, l)], c, 8, 'none', glow=glow), oval(-r*.3, l*.5, r*.16, l*.16, WHITE, r*.95)]).turn(z=0 if i == 0 else .5).turn(y=a))
        return join(p)
    def cloud(s, r, seed): return join([ball(r*q, r*q*.8, r*q, c='#ffffff', nu=16, nv=10, layer='none').at(a*r, r*q*.62, b*r) for a, b, q in ((0, 0, 1), (.85, .1, .7), (-.85, .05, .72), (.35, .45, .6), (-.4, -.4, .65))]+([face(r*.8, seed % 2, r*1.0).at(0, r*.6)] if seed % 3 == 0 else []))
    def pumpkin(s, r, i=0): return carve('pumpkin', i % 4).size(r*1.13/.32)
    def gift(s, c, rib, h): return carve('gift', c, rib).size(h/.31)
    def snowman(s): f = s.t['fabric']; b = lambda r, y: ball(r, r*.92, r, c='#ffffff', nu=20, nv=13, layer='none').at(0, y); return join([b(.36, .28), b(.27, .76), tube([(cos(a)*.22, .57+.01*sin(3*a), sin(a)*.22) for a in np.linspace(0, 2*pi, 15)], .065, f[0], sides=9, seg=1, layer='none', caps=False), tube([(.1, .55, .22), (.16, .4, .33), (.17, .26, .37)], .055, f[0], sides=8, layer='none'), lathe([(.035, 0), (.02, .1), (0, .2)], '#ff9340', 9, 'none').turn(x=pi/2).at(0, .75, .25), face(.26, False, .265).at(0, .76), lathe([(.27, 0), (.28, .03), (.17, .04), (.16, .22), (0, .23)], f[2], 18, 'none').at(0, .96)] + [ball(.032, c=INK, nu=9, nv=6, layer='none').at(0, .2+i*.13, .355-.02*i*i) for i in range(2)])
    def around(s):
        """Fondo: arboleda, dunas, nubes o mar que se funden con el horizonte."""
        t = s.t; g = np.random.default_rng(17); far = t['far']; n = 0; placed = []
        if far == 'sea':
            X, Zz = np.meshgrid(np.linspace(-25, 25, 51), np.linspace(-24, 26, 51)); v = np.stack([X.ravel(), np.full(X.size, -.2), Zz.ravel()], 1); fc = quads(51, 51)[:, ::-1]; m = v[fc].mean(1); r = np.hypot(v[:, 0], v[:, 2]-CZ); fc = fc[np.hypot(m[:, 0], m[:, 2]-CZ) > 10]; edge = r-11.8+.5*np.sin(np.arctan2(v[:, 2], v[:, 0])*5); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), fc, v[:, [0, 2]], np.stack([np.clip(1-np.abs(edge-.5)/1.3, 0, 1)*.95, np.zeros(len(v))], 1)))
        if far == 'cloud':
            for i in range(44): a = i*2.4; r = 12.7+.14*i; s.put(s.cloud(.95+.7*g.random(), i*3+1).soft(), cos(a)*r, -1.3, CZ+sin(a)*r)
        for i in range(900):
            x, z = g.uniform(-13, 13), g.uniform(-18, 9)
            if n >= 34 or (z > (-12.6 if far == 'cloud' else -11.3) and abs(x) < 7.6) or any(np.hypot(x-p, z-q) < 1.7 for p, q in placed) or (far in ('sea', 'cloud') and np.hypot(x, z-CZ) > 11.3): continue
            placed.append((x, z)); n += 1; k = .95+.5*g.random(); y = float(s.height(np.array([x]), np.array([z]))[0])
            if far == 'cloud' and i % 3: s.put(s.cloud(.7+.4*g.random(), i).soft(), x, y, z)
            elif far == 'sea' and i % 3: s.put(s.rock(.4+.3*g.random(), i, False), x, y, z)
            elif far == 'dune' and i % 3: s.put(s.rock(.5+.4*g.random(), i, False), x, y-.1, z)
            else: s.tree(x, z, k, i % 7, small=True); s.parts[-1].at(0, y, 0)
    def sow(s):
        """Matas de hierba y florecillas: el navegador repite un manojo modelo."""
        t = s.t; g = np.random.default_rng(9); pts = []; dens = {'pearlcove': 170, 'cloudisles': 260, 'snowlantern': 90, 'crystaloasis': 190}.get(s.name, 860); keep = [(-1.95, 3.0, .95, .75), (-3.8, 3.0, .95, .75), (-1.95, 5.05, .95, .75), (1.38, 3.05, .95, .7), (1.98, 4.8, .62, .5)]+[(x, z, (r or 0)+.08, (r or 0)+.08) for x, z, r, _ in s.SITES.values()]
        while len(pts) < dens:
            x, z = g.uniform(-8.5, 8.5), g.uniform(-10.4, 12.8); o = np.array([x]), np.array([z])
            if inhouse(x, z) or s.wet(*o)[0] < 1.5 or s.path_dist(*o)[0] < .62 or any(abs(x-a) < w and abs(z-b) < d for a, b, w, d in keep): continue
            pts.append((x, z))
        p = np.array(pts); y = s.height(p[:, 0], p[:, 1]); c = mix(s.ground_color(p[:, 0], p[:, 1]), C(t['leaf'][0]), .45); s.scatter['tuft'] = (np.stack([p[:, 0], y, p[:, 1]], 1), np.stack([g.random(len(p))*6.28, .8+.6*g.random(len(p))], 1), np.clip(c, 0, 1))
        k = g.permutation(len(p))[:min(170, len(p))]; q = p[k]+.09; s.scatter['bloom'] = (np.stack([q[:, 0], s.height(q[:, 0], q[:, 1]), q[:, 1]], 1), np.stack([g.random(len(q))*6.28, 1.2+.6*g.random(len(q))], 1), np.array([C(t['flowers'][i % 3]) for i in range(len(q))]))
