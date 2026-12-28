"""Los sitios fuera de casa: bosque, playa y mercado, con las piezas de sus historias en cada fase.
`python3 salidas.py [forest beach market]` escribe `Art/play/out_*.glb.gz`. Una pieza con `from`/`to` solo se ve entre esos pasos de su historia
(capítulos cerrados + tareas hechas / 10); las que se llaman `act_*` las mueve el navegador."""
import json, os, sys
from kit import *
from themes import T
from glb import GLB
from furniture import B, O, L, tb, ring, soft, two
from house import oval, flatpoly, face, WHITE, INK
from deco import carve
from world import World, SPAN
from estilo import dark, SNOW, GLOW, GOLD, cone, on, flame, arch, hoop
from juegos import lily, PLAY, bake_pack
from ligero import compact, slim

NEVER = 99
def flip(v, fc, k=None): k = len(fc)//2 if k is None else k; m = np.cross(v[fc[k, 1]]-v[fc[k, 0]], v[fc[k, 2]]-v[fc[k, 0]]); return fc if m[1] > 0 else fc[:, ::-1]
def plank(l, w, c, i=0, h=.06): return B(l, h, w, mix(C(c), [1, .95, .8], .1*(i % 3)), .025, 'wood')
def shell(c, r=.12): return join([O(r, r*.32, r*.8, c=c, nu=14, nv=7).at(0, r*.2)]+[tb([(0, r*.42, r*.55), (sin(a)*r*.5, r*.5, 0), (sin(a)*r*.85, r*.24, -r*.62*cos(a))], r*.05, soft(c, .5), 5, 2) for a in (-.9, -.45, 0, .45, .9)])
def starfish(c, r=.13): return star(r, c, .3).turn(x=-pi/2).at(0, r*.12)
def lamp_post(c, h=1.3): return join([L([(.13, 0), (.12, .05), (.04, .12), (.035, h)], c, 12), tb([(0, h, 0), (0, h+.12, .02), (.16, h+.16, .06), (.24, h+.04, .06)], .025, c, 7), O(.1, .13, .1, c='#ffe7a0', nu=14, nv=9, glow=.8).at(.24, h-.1, .06), cone(.12, .08, c, 14).at(.24, h, .06)])

class Place(World):
    """Un sitio ancho: se recorre de lado a lado. `at` guarda dónde se toca cada cosa y dónde se pone la criatura."""
    W = 11.
    def __init__(s, theme, **changes):
        s.name, s.t = theme, {**T[theme], **changes}; s.parts, s.water, s.anchors, s.lamps, s.scatter, s.movers, s.ghosts, s.fills = [], [], {}, [], {}, [], [], []; s.taken = []; s.posts = []; s.decks = []; s.states = []; s.sites = {}
    def height(s, x, z): return np.zeros(np.shape(x))
    def lift(s, x, z): return float(s.height(np.array([float(x)]), np.array([float(z)]))[0])
    def land(s, p, x, z, yaw=0, y=0): return s.put(p, x, s.lift(x, z)+y, z, yaw)
    def spot(s, id, x, z, top=.8, dx=0, dz=.75, look=None): s.sites[id] = dict(at=[round(x, 2), round(top+s.lift(x, z), 2), round(z, 2)], stand=[round(x+dx, 2), round(s.lift(x+dx, z+dz), 2), round(z+dz, 2)])
    def state(s, story, a, b, p, x=0, z=0, y=0, yaw=0, name=None, loose=False):
        """Pieza de una historia, visible de `a` a `b`. `loose`: la mueve el navegador desde su sitio."""
        p = join(p) if isinstance(p, list) else p; p = p.turn(yaw) if yaw else p; s.states.append((name or f'{"act" if loose else "st"}_{story}_{len(s.states)}', p if loose else p.at(x, y, z), (x, y, z) if loose else (0, 0, 0), dict(story=story, **{'from': a, 'to': b})))
    def ground(s, color, deep=8., back=-15., wide=13., cell=.09):
        ax = lambda a, b, lo, hi: np.concatenate([np.arange(a, lo, .5), np.arange(lo, hi, cell), np.arange(hi, b+.5, .5)]); X, Z = np.meshgrid(ax(-wide, wide, -7, 7), ax(back, deep, -5, 4.6)); nz, nx = X.shape[0]-1, X.shape[1]-1; x, z = X.ravel(), Z.ravel(); v = np.stack([x, s.height(x, z), z], 1); fc = flip(v, quads(nz+1, nx+1)); s.put(Part(v, normals(v, fc), fc, v[:, [0, 2]], color(x, z), 'none'))
    def puddle(s, cx, cz, rx, rz, y=-.05, foam=.8, wob=.05, n=61):
        a = np.linspace(0, 2*pi, n); A, Q = np.meshgrid(a, np.linspace(0, 1.05, 12)); e = 1+wob*np.sin(A*3+.8)+wob*.6*np.sin(A*5+2); v = np.stack([cx+np.sin(A)*Q*rx*e, np.full(Q.shape, y), cz+np.cos(A)*Q*rz*e], -1).reshape(-1, 3); fc = flip(v, quads(12, n), 200); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), fc, v[:, [0, 2]], np.stack([np.clip((Q.ravel()-.88)/.12, 0, 1)*foam, np.zeros(Q.size)], 1)))
    def blank(s, name): return Place(name)
    def free(s, x, z, r=.5):
        """¿Se puede plantar aquí un adorno? Ni encima de algo que se toca ni en su camino."""
        for q in s.sites.values():
            (a, _, b), (c, _, d) = q['at'], q['stand']
            if np.hypot(x-a, z-b) < r+.62 or np.hypot(x-c, z-d) < r+.42: return False
        if np.hypot(x, z-2.9) < r+.85: return False   # por donde se entra
        return all(np.hypot(x-a, z-b) > r+q for a, b, q in s.taken)
    def flora(s, seed, n, zs, make, xs=(-6.6, 6.6), r=.3):
        g = np.random.default_rng(seed); i = 0
        for _ in range(n*6):
            x, z = g.uniform(*xs), g.uniform(*zs)
            if i >= n: break
            if s.free(x, z, r): s.land(make(i, g), x, z); s.taken.append((x, z, r)); s.posts += [(x, z, r*.8)] if r > .2 else []; i += 1

class Forest(Place):
    id = 'forest'
    def __init__(s): super().__init__('mistwood', ground=['#7fb356', '#92c264', '#6fa24b'], leaf=['#5fa148', '#7db956', '#4b8a45'], bush='#6cab4b', sky='#cfe6bf'); s.build_()
    def height(s, x, z): p = np.hypot((x-3.6)/1.45, (z-1.5)/.95); return np.clip(-z-4.2, 0, 9)**1.35*.13+.03*np.sin(x*1.3)*np.sin(z*1.1)*np.clip(np.abs(z-.4)-1.2, 0, 1)-.34*np.clip(1.06-p, 0, 1)**.7
    def big_tree(s, r, h, seed, k=1., crown=True):
        """Árbol viejo de tronco gordo y raíces; la copa sale del encuadre."""
        t = s.t; c = t['dark']; g = np.random.default_rng(seed); p = [L([(r*1.55, -.1), (r*1.15, h*.05), (r*.92, h*.16), (r*.82, h*.5), (r*.86, h*.8), (r*1.0, h)], c, 26, layer='wood')]
        p += [tb([(cos(a)*r*.7, .5*r+.12, sin(a)*r*.7), (cos(a)*r*1.4, .12, sin(a)*r*1.4), (cos(a+.2)*r*2.1, -.08, sin(a+.2)*r*2.1)], [r*.34, r*.26, r*.1], c, 9, 3, layer='wood') for a in np.arange(7)*2*pi/7+g.random()]
        p += [tb([(cos(a)*r*.93, h*.12, sin(a)*r*.93), (cos(a+.12)*r*.83, h*.45, sin(a+.12)*r*.83), (cos(a)*r*.87, h*.78, sin(a)*r*.87)], .018, dark(c, .35), 5, 3) for a in np.arange(9)*2*pi/9+.2]
        if crown: p += [s.clump(r*2.0*(.8+.3*g.random()), t['leaf'][i % 3], 18, seed*7+i, .8).at(cos(a)*r*1.7*q, h+r*(.5+.9*(i % 3)), sin(a)*r*1.5*q) for i, (a, q) in enumerate(zip(np.arange(8)*2.4, (0, 1, 1, 1, 1, 1.1, 1.1, 1)))]
        return join(p).size(k)
    def shroom(s, r, h, c, seed=0): return join([L([(r*.42, -.02), (r*.3, h*.4), (r*.32, h*.72)], '#fff3d9', 14), L([(r*.3, h*.66), (r*.9, h*.6), (r, h*.68), (r*.8, h*.92), (r*.4, h*1.06), (0, h*1.1)], c, 20)]+[O(r*.13, r*.05, r*.13, c=WHITE, nu=9, nv=5).at(cos(a)*r*.62, h*.93, sin(a)*r*.62) for a in np.arange(5)*2*pi/5+seed])
    def trunk(s, l, r):
        w = s.t['dark']; a = np.linspace(0, 2*pi, 25); P = np.array([[(x, cos(q)*r*k, sin(q)*r*k) for q in a] for x, k in ((l/2, .72), (l/2, 1.0), (l*.2, 1.04), (-l*.2, 1.0), (-l/2, 1.03), (-l/2, .72))]); o = sheet(P, w, 'wood'); hole = [oval(0, 0, r*.74, r*.74, '#4a2f22', 0, n=20).turn(y=q*pi/2).at(q*(l/2-.04)) for q in two]
        return join([o]+hole+[ring(r*.86, r*.15, soft(w, .45), 0, 22).turn(z=pi/2).at(q*l/2) for q in two]+[tb([(-l*.3, r*.9, r*.3), (0, r*1.02, r*.15), (l*.32, r*.9, r*.35)], .03, dark(w, .3), 6, 3), O(l*.3, .05, r*.7, c=s.t['moss'], nu=18, nv=6).at(-l*.05, r*.96), O(l*.16, .05, r*.5, c=soft(s.t['moss'], .15), nu=14, nv=6).at(l*.3, r*.98)]).at(0, r)
    def stone(s, r, h, i, clean): c = s.t['rock']; p = [O(r, h*.55, r*.62, c=soft(c, .12), p=3.2, nu=20, nv=13).at(0, h*.5)]; m = [star(r*.5, '#ffe28a', .25, glow=.35).at(0, h*.62, r*.62), ring(r*.66, .02, '#ffe9b0', 0, 24).turn(x=pi/2).at(0, h*.62, r*.6)] if clean else [O(r*.95, h*.28, r*.66, c=s.t['moss'], nu=18, nv=9, p=2.6).at(0, h*.86), O(r*.6, h*.2, r*.3, c=soft(s.t['moss'], .12), nu=14, nv=8).at(-r*.3, h*.55, r*.45), O(r*.45, h*.16, r*.25, c=s.t['moss'], nu=14, nv=8).at(r*.42, h*.36, r*.48)]; return join(p+m)
    def nest(s, r=.3): w = '#b98a55'; return join([ring(r*(.86+.08*sin(i*2.1)), r*.17, mix(C(w), C(['#8a5a34', '#e0b57a', '#a87444'][i % 3]), .55), .05+.035*i, 18) for i in range(4)]+[O(r*.82, .05, r*.82, c='#8a5a34', nu=16, nv=5).at(0, .04)]+[tb([(cos(a)*r*.8, .12, sin(a)*r*.8), (cos(a+.5)*r*1.2, .2+.05*(i % 2), sin(a+.5)*r*1.2)], .016, '#a87444', 5) for i, a in enumerate(np.arange(9)*.7)])
    def egg(s, k=.12): return join([O(k*.8, k, k*.8, c='#bfe4ec', nu=16, nv=12)]+[O(k*.13, k*.1, k*.05, c='#6fa9bb', nu=7, nv=5).at(sin(a)*k*.72, y, cos(a)*k*.72) for a, y in ((0, .03), (.6, -.02), (-.7, .05), (.2, -.05), (-.3, -.04))])
    def chick(s, c='#6fb7e8', wing='#4d93cf', k=1.):
        return join([O(.17, .17, .18, c=c, nu=20, nv=14).at(0, .19), O(.115, .12, .06, c='#fff1cf', nu=16, nv=10).at(0, .16, .135), cone(.045, .09, '#ffae3b', 10).turn(x=pi/2+.1).at(0, .22, .165)]+[O(.03, .036, .02, c=INK, nu=11, nv=8).at(k_*.07, .255, .152) for k_ in two]+[O(.011, c=WHITE, nu=7, nv=5).at(k_*.07+.01, .268, .17) for k_ in two]+[O(.03, .018, .01, c='#ff9fb0', nu=9, nv=5).at(k_*.115, .2, .135) for k_ in two]+[O(.035, .11, .1, c=wing, nu=14, nv=9).turn(z=k_*.35).at(k_*.165, .19, -.01) for k_ in two]+[O(.07, .03, .12, c=wing, nu=12, nv=7).turn(x=.5).at(0, .2, -.2)]+[tb([(k_*.06, .04, .01), (k_*.06, .0, .05)], .014, '#ffae3b', 5) for k_ in two]+[tb([(0, .35, 0), (.02*q, .42, -.03*abs(q))], [.018, .008], wing, 6) for q in (-1, 0, 1)]).size(k)
    def build_(s):
        t = s.t; w = t['wood']; f = t['fabric']; g = np.random.default_rng(5); lane = lambda x: .55+.35*np.sin(x*.55)
        # Sitios: dónde se toca y dónde se pone
        for id, x, z, top, dx, dz in (('oak', -4.3, -2.1, 1.7, .55, 1.25), ('bush1', -2.35, -2.3, .95, 0, .85), ('mushrooms', -3.35, 1.75, .55, .75, -.1), ('fern', -5.25, .75, .7, .7, .15), ('log', -1.45, -.55, .7, 0, .8), ('stump', -.75, 2.2, .6, .75, 0), ('clearing', 1.25, -2.35, .5, 0, .95), ('stone1', .1, -2.0, .8, -.15, .7), ('stone2', 2.4, -2.0, .8, .15, .7), ('stone3', 1.25, -3.35, .95, -.6, .55), ('rocks', 1.35, .95, .6, -.7, .1), ('pond', 3.6, 1.5, .3, -.9, -.75), ('bush2', 3.75, -1.55, .95, 0, .85), ('hollow', 5.35, -.55, 1.3, -.45, .85), ('tree', 5.0, -3.0, 1.7, -.6, .85)): s.spot(id, x, z, top, dx, dz)
        s.taken += [(-4.3, -2.1, 1.0), (1.25, -2.4, 1.5), (3.6, 1.5, 1.5), (1.25, -4.2, 1.2)]
        def color(x, z):
            c = s.ground_color(x, z); d = np.abs(z-lane(x)); e = .52+.07*np.sin(x*2.3); path = C(t['path'])*np.array([.93, .9, .82]); c = np.where((d < e+.09)[:, None], mix(path, C(t['edge']), .45), c); c = np.where((d < e)[:, None], path, c)
            side = np.abs(x-1.25-.15*np.sin(z*2)); c = np.where(((side < .36) & (z < .6) & (z > -1.5))[:, None], path, c); q = np.hypot(x-1.25, (z+2.4)*1.12); c = np.where((q < 1.12)[:, None], '#a9d36c' and C('#a9d36c'), c); c = np.where((q < .95)[:, None], C('#b9de7c'), c)
            p = np.hypot((x-3.6)/1.45, (z-1.5)/.95); return np.where((p < .96)[:, None], mix(C(t['water']), C('#4f7f5a'), .45), np.where((p < 1.12)[:, None], mix(path, C(t['edge']), .35), c))
        s.ground(color); s.puddle(3.6, 1.5, 1.42, .92, -.045)
        # El roble grande, con su rama baja para el nido
        s.land(s.big_tree(.62, 3.6, 3), -4.45, -2.35); s.put(tb([(-4.1, 1.45, -2.05), (-3.6, 1.62, -1.75), (-3.05, 1.6, -1.55)], [.16, .11, .07], t['dark'], 10, 3, layer='wood')); s.put(s.clump(.3, t['leaf'][1], 10, 3), -2.95, 1.75, -1.62); s.put(face(.62, True, 0), -4.42, .95, -1.76); s.put(O(.2, .13, .14, c=dark(t['dark'], .15), nu=14, nv=9), -4.42, 1.05, -1.8)
        s.land(s.fern(.62, 1), -5.25, .75); s.land(s.fern(.42, 2), -5.7, 1.05)
        s.land(s.fern(.46, 3), -4.85, .35)
        for id, x, z, c in (('b1', -2.35, -2.3, '#e8435a'), ('b2', 3.75, -1.55, '#7a5bd0')):
            q = s.bush(.46, 1, False); s.land(join([q]+[join([O(.062, c=c, nu=11, nv=8), O(.018, c=WHITE, nu=6, nv=4).at(.02, .03, .045)]).at(cos(a)*r, h, .46*sin(a)*.3+z0) for a, r, h, z0 in ((.2, .42, .3, .42), (1.4, .1, .5, .46), (2.7, .4, .36, .42), (3.4, .62, .3, .25), (.0, .66, .36, .26), (1.9, .22, .68, .36), (.9, .28, .74, .32), (2.4, .02, .26, .5))]), x, z)
        s.land(s.trunk(1.7, .36), -1.45, -.55, .16); s.land(s.shroom(.12, .2, f[0]), -.72, .02); s.land(s.shroom(.09, .15, f[3]), -.55, -.12)
        s.land(join([L([(.5, -.05), (.4, .08), (.36, .36), (.38, .4), (.34, .42), (0, .42)], t['dark'], 22, layer='wood'), oval(0, 0, .33, .33, soft(w, .35), .425, n=24).turn(x=-pi/2)]+[ring(r, .008, dark(w, .1), .43, 20) for r in (.1, .19, .27)]+[tb([(cos(a)*.3, .1, sin(a)*.3), (cos(a)*.7, -.03, sin(a)*.7)], [.12, .05], t['dark'], 8, layer='wood') for a in (.4, 2.0, 3.6, 5.1)]), -.75, 2.2)
        for i, (x, z, r, h, c) in enumerate(((-3.35, 1.75, .3, .52, t['roof']), (-3.72, 1.95, .2, .34, f[3]), (-3.02, 2.02, .22, .36, '#fff0d8'), (-3.5, 2.28, .15, .24, t['roof']), (-3.12, 1.55, .12, .2, f[3]))): s.land(s.shroom(r, h, c, i), x, z)
        for i, (x, z, r) in enumerate(((1.35, .95, .3), (1.72, 1.12, .2), (1.08, 1.15, .17), (1.5, 1.32, .13))): s.land(s.rock(r, 20+i), x, z)
        # Charca con nenúfares, juncos y piedras
        for i, (x, z, r) in enumerate(((3.1, 1.3, .24), (4.2, 1.75, .28), (3.75, 1.05, .18), (3.5, 1.95, .2))): s.put(lily(r, t, i).turn(y=i*2), x, -.03, z)
        for i in range(17):
            a = i*2*pi/17+.1; x, z = 3.6+np.sin(a)*1.53, 1.5+np.cos(a)*1.02
            if x < 3.1 and z < 1.2: continue
            s.land(s.rock(.12+.07*g.random(), 40+i, i % 2 == 0) if i % 2 else join([tb([(0, -.1, 0), (.03*k, .4, 0), (.08*k, .62+.1*k, .02)], [.018, .008], '#6f9f4e', 5, 2).at(.07*k, 0, .03*k) for k in (-1, 0, 1)]+[O(.032, .1, .032, c='#9a6238', nu=9, nv=7).at(.04, .62)]).sway(.4, 0, .6), x, z)
        # Tocón hueco con ventana encendida: vive alguien
        s.land(join([L([(.66, -.06), (.52, .1), (.44, .6), (.46, 1.1), (.4, 1.14), (.34, 1.0)], t['dark'], 24, layer='wood'), cone(.62, .55, t['roof'], 24).at(0, 1.08), *[q.at(0, 1.1) for q in s.spots(.56, .4, WHITE, 5, 6)], s.door(.3, .46, f[2], t['trim']).at(-.06, .02, .47), s.eye(.09, t['trim']).at(.14, .78, .44), tb([(cos(a)*.42, .1, sin(a)*.42) if k == 0 else (cos(a)*.86, -.03, sin(a)*.86) for k in range(2) for a in (.7,)], [.13, .05], t['dark'], 8, layer='wood')]), 5.35, -.6); s.lamps.append((5.3, .8, .35, .7))
        s.tree(5.0, -3.1, .92, 4); s.taken.append((5., -3.1, .7))
        # Claro: hierba clara, flores bajas y la loma del fondo
        s.land(O(1.35, 1.0, .9, c=t['ground'][1], nu=34, nv=14, lump=.03, seed=4), 1.25, -4.35, y=-.25)
        for i, a in enumerate(np.linspace(-1.2, 1.2, 5)): s.land(s.tall(i, .3+.1*(i % 2)), 1.25+sin(a)*1.5, -3.75-cos(a)*.25+.3)
        # Lindero: troncos altos, matorral y flores
        for i, (x, z, r, h) in enumerate(((-6.6, -3.6, .5, 4.2), (-2.6, -5.0, .55, 4.6), (-.6, -6.6, .6, 4.8), (3.2, -5.4, .55, 4.4), (6.7, -3.9, .5, 4.2), (-4.9, -6.9, .6, 5.0), (5.4, -7.2, .65, 5.0), (1.4, -8.4, .7, 5.2), (-7.6, -.6, .45, 3.8), (7.5, .2, .45, 3.8), (-2.7, -9.0, .7, 5.4), (8.4, -6.0, .6, 5.), (-8.2, -7., .6, 5.))): s.land(s.big_tree(r, h, 10+i), x, z); s.taken.append((x, z, r*2))
        for i, (x, z) in enumerate(((-6.4, 3.2), (6.4, 3.0), (-1.6, -4.0), (3.0, -3.7), (-3.4, -4.2), (4.5, -4.6), (6.1, -1.9), (-6.1, -1.0), (-.6, -4.4))): s.land(s.bush(.42+.08*(i % 3), i, i % 2 == 0), x, z); s.taken.append((x, z, .7))
        s.flora(3, 26, (-4.2, 4.6), lambda i, g: s.tall(i, .34+.12*(i % 3)) if i % 3 else s.fern(.26, i), r=.22); s.flora(9, 14, (3.0, 6.0), lambda i, g: s.bush(.3+.1*g.random(), i) if i % 2 else s.fern(.4, i), r=.4); s.flora(21, 34, (-4., 5.5), lambda i, g: s.tuft(.2+.1*g.random(), t['leaf'][i % 3]), r=.12)
        for i, x in enumerate((-5.9, 2.7)): s.land(lamp_post(t['trim'], 1.15), x, [-.35, .0][i]); s.lamps.append((x+.24, 1.0, [-.2, .15][i], .8)); s.taken.append((x, 0, .3))
        # ---- «El nido caído»
        feather = lambda c: join([O(.05, .012, .16, c=c, nu=10, nv=5), tb([(0, .01, -.16), (0, .01, .26)], .008, WHITE, 5)])
        for i, (x, z, a) in enumerate(((-4.75, .95, .5), (-2.3, 1.3, 2.), (-.35, 1.55, 4.))): s.state('nest', 0, 1, feather(['#6fb7e8', '#bfe4ec'][i % 2]), x, z, .02, a)
        s.state('nest', 0, 1.2, [s.nest(.3).turn(z=.3), s.egg().turn(z=.6).at(-.42, .1, .12)], -1.55, 2.25, .02)
        s.state('nest', 1.2, 1.3, [s.nest(.3), s.egg().at(0, .16)], -3.75, -1.2, 0)
        home = (-3.45, -1.68, 1.69); s.state('nest', 1.3, 3, [s.nest(.34), s.egg(.14).at(0, .2)], home[0], home[1], home[2])
        s.state('nest', 2.1, 3, [ring(.3, .07, f[0], .2, 20), O(.3, .05, .3, c=f[0], nu=18, nv=6).at(0, .13), s.egg(.14).at(0, .24)], home[0], home[1], home[2])
        s.state('nest', 2.2, NEVER, [tb([(0, 0, 0), (0, .2, 0)], .012, INK, 5), O(.09, .11, .09, c='#ffe08a', nu=14, nv=9, glow=.9).at(0, -.1), ring(.07, .02, t['trim'], -.01, 12)], -3.1, -1.5, 1.42)
        s.state('nest', 3, NEVER, s.nest(.34), home[0], home[1], home[2])
        s.state('nest', 3, 6, s.chick(k=1.25), home[0], home[1], home[2]+.08, name='act_chick', loose=True)
        for i, (c, w_) in enumerate((('#6fb7e8', '#4d93cf'), ('#ffb0a0', '#f08a7a'))): s.state('nest', 6, NEVER, s.chick(c, w_, 1.2), -3.4+i*2, -1.6, 2.1, name=f'act_bird_{i}', loose=True)
        s.state('nest', 6, NEVER, [s.bloom(c, .1).at(cos(a)*.36, .16, sin(a)*.36) for a, c in ((.3, '#ffffff'), (1.4, '#ffd24d'), (2.6, '#ff9fb8'), (4., '#ffffff'))], *home)
        # ---- «El claro de las luces»
        for i, (x, z, r, h) in enumerate(((.1, -2.0, .3, .74), (2.4, -2.0, .3, .74), (1.25, -3.4, .34, .92))):
            s.state('glade', 0, .2+.1*i, s.stone(r, h, i, False), x, z, s.lift(x, z)-.04); s.state('glade', .2+.1*i, NEVER, s.stone(r, h, i, True), x, z, s.lift(x, z)-.04)
            s.state('glade', 4.1+.1*i, NEVER, [star(r*.56, '#fff3a8', .3, glow=1.).at(0, h*.62, r*.64), ring(r*.7, .03, '#fff0a0', 0, 24, glow=1.).turn(x=pi/2).at(0, h*.62, r*.62)], x, z, s.lift(x, z)-.04)
        s.state('glade', 1.1, 1.2, [s.rock(.17, 3, False).at(-.2, .1), s.rock(.14, 4, False).at(.12, .08, .1), s.rock(.13, 5, False).at(-.03, .27), O(.2, .13, .17, c='#c98a62', nu=14, nv=9).at(.42, .1)], 1.05, -2.25)
        c = t['rock']; door = [hoop(.72, .98, .1, soft(c, .15), .06, 13)]+[O(.1, c=soft(c, .05+.1*(i % 2)), nu=10, nv=8, p=2.6).at(k*.4, .1+i*.2, .1) for k in two for i in range(4)]+[s.door(.6, .86, '#8a6fd0', '#5d4a9e', True), O(.5, .05, .22, c=soft(c, .2), nu=18, nv=6, p=3).at(0, .02, .22)]
        s.state('glade', 1.2, NEVER, door, 1.95, -3.45, .02, -.35)
        s.state('glade', 2.4, NEVER, [q for i in range(12) for a in (i*2*pi/12,) for q in (s.bloom(['#ffffff', '#ff9fd0', '#ffe07a', '#b9a4ff'][i % 4], .13).at(sin(a)*.98, .12, cos(a)*.84), s.shroom(.06, .13, ['#e87d5c', '#8a6fd0'][i % 2], i).at(sin(a+.26)*.98, 0, cos(a+.26)*.84))], 1.25, -2.4)
        s.state('glade', 5, NEVER, [oval(0, .45, .2, .3, '#fff3b0', .075, glow=1., n=20)], 1.95, -3.45, .02, -.35)

class Beach(Place):
    id = 'beach'
    SEA = -2.75
    def __init__(s): super().__init__('pearlcove', sky='#bfe9f2', water='#36c3d8'); s.build_()
    def tide(s, x): return s.SEA+.28*np.sin(x*.7+.6)+.12*np.sin(x*1.9)
    def height(s, x, z):
        out = s.tide(x)-z; dune = .42*np.exp(-(((x-4.35)/1.25)**2+((z-1.2)/.8)**2)); p = np.hypot((x-2.05)/.85, (z-2.1)/.55)
        return np.where(out > 0, -.05-.16*np.clip(out, 0, 4), -.05*np.clip(1-np.abs(out)/.5, 0, 1))+dune*(z > -1.2)-.26*np.clip(1.05-p, 0, 1)**.7+.03*np.sin(x*1.7+z)*np.clip(z+1.5, 0, 1)
    def turtle(s, k=1., c='#6fc79a', sh='#c98a4a'):
        head = [O(.13, .125, .13, c=c, nu=18, nv=13).at(0, .22, .38)]+[O(.024, .03, .018, c=INK, nu=10, nv=7).at(q*.06, .25, .492) for q in two]+[O(.009, c=WHITE, nu=6, nv=4).at(q*.06+.008, .262, .508) for q in two]+[O(.022, .013, .01, c='#ff9fb0', nu=8, nv=5).at(q*.09, .2, .475) for q in two]+[tb([(-.03, .19, .505), (0, .18, .512), (.03, .19, .505)], .007, INK, 5)]
        sh_ = [O(.33, .24, .36, c=sh, nu=24, nv=14).at(0, .17), O(.36, .07, .39, c=soft(sh, .4), nu=24, nv=8).at(0, .12)]+[O(.1 if i else .12, .03, .1 if i else .12, c=soft(sh, .25), nu=11, nv=6).turn(z=-a[0]*.9, x=a[1]*.9).at(a[0]*.2, .36-.1*(i > 0), a[1]*.22) for i, a in enumerate(((0, 0), (.9, .5), (-.9, .5), (.9, -.5), (-.9, -.5), (0, 1.05), (0, -1.05)))]
        return join(head+sh_+[O(.17, .035, .09, c=c, nu=14, nv=7).turn(y=q*(-.5 if z > 0 else .6), z=q*-.15).at(q*.38, .08, z) for q in two for z in (.22, -.22)]+[O(.03, .025, .07, c=c, nu=9, nv=6).at(0, .09, -.41)]).size(k)
    def rubbish(s, i): t = s.t; return join([tb([(cos(a)*.1, .02, sin(a)*.1), (cos(a)*.26, .1+.04*(j % 2), sin(a)*.24), (cos(a+.3)*.4, .02, sin(a+.3)*.36)], [.05, .04, .018], ['#5f9a5a', '#7db365', '#4f8a58'][j % 3], 7, 3) for j, a in enumerate(np.arange(7)*.9+i)]+[tb([(-.3, .07, .12), (.05, .12, .05), (.34, .06, -.1)], .04, s.t['dark'], 7, layer='wood')])
    def light_tower(s, fresh):
        """Faro: gastado o recién pintado."""
        red, white = ('#ff6f5e', '#ffffff') if fresh else ('#c9988a', '#d9d3c4'); y = [0, .62, 1.24, 1.86, 2.48, 3.0]; r = lambda h: .78-.13*h; p = [L([(r(a), a), (r(b), b)], red if i % 2 else white, 30) for i, (a, b) in enumerate(zip(y, y[1:]))]
        p += [L([(r(3)*1.35, 2.98), (r(3)*1.42, 3.04), (r(3)*1.35, 3.1), (0, 3.1)], s.t['trim'], 28)]+[tb([(cos(a)*.5, 3.08, sin(a)*.5), (cos(a)*.5, 3.32, sin(a)*.5)], .018, WHITE, 5) for a in np.arange(12)*2*pi/12]+[ring(.5, .022, WHITE, 3.33, 26), L([(.28, 3.1), (.28, 3.7)], soft(s.t['water'], .55), 20, glow=.12), cone(.42, .42, red, 24).at(0, 3.68), O(.06, c=GOLD, nu=10, nv=7).at(0, 4.14)]+[tb([(cos(a)*.285, 3.1, sin(a)*.285), (cos(a)*.285, 3.7, sin(a)*.285)], .02, s.t['trim'], 5) for a in np.arange(6)*2*pi/6+.3]
        p += [s.door(.42, .68, s.t['fabric'][2], s.t['trim']).at(0, 0, .775)]+[s.eye(.11, s.t['trim']).at(0, h, r(h)+.0) for h in (1.25, 2.1)]
        if not fresh: p += [O(.13, .1, .03, c='#8a7a6a', nu=10, nv=6).at(sin(a)*r(h)*.99, h, cos(a)*r(h)*.99) for a, h in ((.5, .8), (-.6, 1.5), (.3, 1.75), (-.3, 2.5), (.7, 2.3))]
        return join(p)
    def boat(s, k=1.):
        t = s.t; u = np.linspace(-1, 1, 19); v = np.linspace(-1, 1, 11); U, V_ = np.meshgrid(u, v); w = .42*(1-np.abs(U)**2.4*.85); P = np.stack([U*.95, .05+.34*V_**2*(.8+.2*np.abs(U))+.16*np.abs(U)**3, V_*w], -1); cc = np.array([C('#ffffff') if abs(b) > .82 else C('#ff7e6b') for b in V_.ravel()])
        return join([sheet(P, cc, 'none', solid=True), O(.62, .03, .26, c=t['wood'], nu=22, nv=5, layer='wood').at(0, .16), tb([(0, .12, 0), (0, 1.35, 0)], .035, t['trim'], 8, layer='wood'), flatpoly([(.05, .36), (.72, .42), (.05, 1.3)], '#fff6e4', .0), flatpoly([(.05, .36), (.72, .42), (.05, 1.3)], '#fff6e4', .0).turn(y=pi).size(-1, 1, 1), flatpoly([(-.05, .42), (-.05, 1.1), (-.55, .46)], '#ffcb62', .0), flatpoly([(0, 1.35), (.26, 1.43), (0, 1.52)], '#ff7e6b', .0), O(.16, .17, .16, c='#ffd9a0', nu=14, nv=10).at(-.42, .3, .05), s.gift('#8fd0ff', '#ffffff', .2).at(.42, .18, .08)]).size(k)
    def build_(s):
        t = s.t; w = t['wood']; f = t['fabric']; g = np.random.default_rng(8)
        for id, x, z, top, dx, dz in (('lighthouse', -4.35, -2.0, 1.3, 1.05, 1.15), ('hut', -4.75, 1.6, 1.3, .8, .55), ('rocks', -2.15, -1.55, .6, .1, .75), ('net', -1.55, 1.35, .6, .98, .1), ('shore1', -.75, -2.15, .35, 0, .7), ('castle', .35, 1.0, .7, -.5, -.55), ('pier', 1.15, -3.6, .7, 0, 1.0), ('shore2', 2.5, -2.05, .35, 0, .7), ('pool', 2.05, 2.1, .3, -.75, -.65), ('wreck', 4.25, -1.55, .9, -.55, .95), ('dune', 4.35, 1.2, .5, -1.15, .1), ('palm', 5.6, -.55, 1.7, -.65, .45)): s.spot(id, x, z, top, dx, dz)
        s.sites['pier']['stand'] = [1.15, .3, -2.85]; s.posts.append((-1.35, 1.75, .5)); s.decks.append((.9, -3.95, 1.4, -1.8, .3)); s.taken += [(-4.35, -2.2, 1.3), (1.15, -3.5, 1.2), (4.35, 1.2, 1.1), (2.05, 2.1, 1.0), (4.25, -1.6, .8)]
        def color(x, z):
            c = s.ground_color(x*.8, z*.8); out = s.tide(x)-z; c = np.where((out > -.55)[:, None], mix(C(t['edge']), C('#f3d596'), .45), c); c = np.where((out > .15)[:, None], C('#e9d3a0'), c); c = np.where((out > .9)[:, None], mix(C(t['water']), C('#e9d3a0'), .35), c); c = np.where((out > 2.)[:, None], mix(C(t['water']), C('#1d7aa0'), .35), c)
            p = np.hypot((x-2.05)/.85, (z-2.1)/.55); c = np.where((p < 1.12)[:, None], '#c9a274' and C('#d8b684'), c); return np.where((p < .95)[:, None], mix(C(t['water']), C('#2a8aa0'), .3), c)
        s.ground(color, back=-9); s.puddle(2.05, 2.1, .83, .53, -.05, .6)
        xs, q = np.linspace(-26, 26, 131), np.concatenate([np.linspace(-.18, .8, 9), np.linspace(1.1, 9, 12), np.linspace(11, 40, 8)]); X, Q = np.meshgrid(xs, q); v = np.stack([X, np.full(X.shape, -.065), s.tide(X)-Q], -1).reshape(-1, 3); fc = flip(v, quads(len(q), 131), 900); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), fc, v[:, [0, 2]], np.stack([np.clip(1-(Q.ravel()+.18)/.34, 0, 1)*.95, np.zeros(Q.size)], 1)))
        # Faro sobre su peñón, siempre con la escalera de entrada
        for i, (x, z, r, y) in enumerate(((-4.35, -2.45, 1.15, -.35), (-5.25, -2.1, .55, -.1), (-3.5, -2.55, .5, -.12), (-5.0, -3.2, .7, -.2), (-3.75, -3.3, .6, -.25))): s.land(s.rock(r, 60+i, i > 1), x, z, y=y)
        s.put(O(1.0, .12, .85, c=soft(t['rock'], .2), nu=30, nv=7, p=2.8), -4.35, .56, -2.45); base = (-4.35, .62, -2.55)
        # Caseta de rayas
        hut = [B(.15, 1.05, 1.0, [f[0], '#fffaf0'][i % 2], .02, 'wood').at(-.52+i*.15, .72) for i in range(8)]+[B(1.35, .1, 1.2, w, .04, 'wood').at(0, .14)]+[B(.86, .08, 1.3, t['roof'], .035, 'wood').turn(z=-k*.72).at(k*.32, 1.5) for k in two]+[flatpoly([(-.52, 1.2), (.52, 1.2), (0, 1.66)], '#fffaf0', .49), s.door(.42, .78, t['roof'], t['trim']).at(-.1, .2, .505), s.eye(.1, t['trim']).at(0, 1.38, .5)]+[tb([(k*.55, 0, z), (k*.55, .16, z)], .06, t['trim'], 8, layer='wood') for k in two for z in (-.42, .42)]+[join([O(.1, .42, .03, c=f[3], nu=16, nv=12), O(.03, .4, .034, c='#ffffff', nu=10, nv=12)]).turn(z=.12).at(.5, .55, .62), O(.12, c=f[2], nu=14, nv=10).at(.36, .13, .7)]
        s.land(join(hut), -5.05, 1.35, .3); s.taken.append((-5.05, 1.35, .9))
        # Peñas, red tendida, castillo, charca, barca varada, duna y palmera
        for i, (x, z, r) in enumerate(((-2.15, -1.6, .32), (-1.8, -1.75, .22), (-2.45, -1.85, .24), (-2.0, -1.95, .3))): s.land(s.rock(r, 70+i, i % 2 == 0), x, z)
        for x, z, c in ((-2.0, -1.3, '#ff8f7d'), (-1.72, -1.5, '#ffd05c')): s.land(starfish(c, .1), x, z, y=.02)
        s.land(join([tb([(k*.62, 0, 0), (k*.6, .95, 0)], .045, w, 8, layer='wood') for k in two]+[O(.06, c=f[0], nu=10, nv=7).at(k*.6, .98) for k in two]+[tb([(x-.6, .86-.12*(1-(x/.6-1)**2)-j*.13, .02), (x-.4, .8-.12*(1-((x+.2)/.6-1)**2)-j*.13, .02)], .012, '#fff6e4', 4) for j in range(5) for x in np.arange(6)*.2]+[tb([(x-.6, .9-.12*(1-(x/.6-1)**2), .02), (x-.6, .22, .05)], .012, '#fff6e4', 4) for x in np.arange(7)*.2]+[O(.055, c=['#ff8f7a', '#ffcb62', '#62c4c8'][i % 3], nu=10, nv=7).at(-.45+i*.3, .8-.1*(i in (1, 2)), .05) for i in range(4)]), -1.55, .95, -.1)
        sand = '#f3cf86'; tower = lambda r, h, c=None: join([L([(r*1.1, 0), (r, .04), (r*.94, h)], sand, 18)]+[B(r*.42, .06, r*.42, soft(sand, .15), .012).at(cos(a)*r*.75, h+.02, sin(a)*r*.75) for a in np.arange(6)*2*pi/6]+([tb([(0, h, 0), (0, h+.26, 0)], .012, t['trim'], 5), flatpoly([(0, h+.26), (.16, h+.21), (0, h+.15)], c, .0)] if c else []))
        s.land(join([tower(.2, .52, f[0]).at(0, 0, -.12), tower(.15, .32).at(-.34, 0, .06), tower(.15, .32, f[3]).at(.34, 0, .06), B(.68, .22, .12, sand, .03).at(0, .1, .12), arch(.18, .2, dark(sand, .35), .19), O(.62, .05, .42, c=sand, nu=24, nv=5).at(0, .01)]+[shell(c, .05).at(x, .0, .34) for x, c in ((-.2, '#ff8f7d'), (.02, '#ffffff'), (.22, '#ffd05c'))]), .35, 1.0); s.land(s.bucket(f[2]), .95, 1.25)
        for i in range(15):
            a = i*2*pi/15; x, z = 2.05+np.sin(a)*.93, 2.1+np.cos(a)*.63
            if x < 1.6 and z < 1.95: continue
            s.land(s.rock(.11+.07*g.random(), 90+i, i % 3 == 0), x, z)
        s.land(starfish('#ff8f7d', .11), 1.8, 2.2); s.land(join([shell('#ffd05c', .09), s.coral('#ff9fb0', .3, 2).at(.35, -.05, -.12) if hasattr(s, 'coral') else shell(WHITE)]), 2.3, 2.0, y=.1)
        hull = s.wreck(); s.land(hull, 4.3, -1.75, .3, -.06)
        for i, (x, z, h) in enumerate(((3.7, .85, .5), (4.05, .7, .62), (4.75, .7, .6), (5.05, 1.0, .5), (4.9, 1.55, .42), (3.85, 1.6, .4), (5.25, 1.35, .46))): s.land(join([s.leaf(h*(.8+.25*(j % 2)), .035, ['#a9c46a', '#8fb35a', '#c4d07a'][j % 3], .7, 5).turn(y=j*1.1+i) for j in range(6)]), x, z)
        s.tree(5.75, -.85, .95, 2); s.taken.append((5.75, -.85, .7)); s.tree(-6.4, .4, 1.05, 5); s.tree(6.9, 1.9, 1.0, 3); s.tree(-7.0, 4.4, .8, 4); s.taken += [(-6.4, .4, .6), (6.9, 1.9, .6), (-7.0, 4.4, .6)]
        # Muelle
        for i in range(11): s.put(plank(1.0+.05*((i*7) % 3-1), .25, w, i), 1.15+.02*((i*5) % 3-1), .26, -2.45-i*.28)
        for k in two:
            s.put(B(.08, .09, 3.1, dark(w, .25), .03, 'wood'), 1.15+k*.38, .19, -3.85)
            for z in (-2.5, -3.9, -5.3): s.put(L([(.09, -.9), (.09, .56), (.1, .6), (0, .66)], t['trim'], 14, layer='wood'), 1.15+k*.56, 0, z); s.put(ring(.1, .024, WHITE, .42, 14), 1.15+k*.56, 0, z)
        s.put(lamp_post(t['trim'], .85), .62, .3, -5.1); s.lamps.append((.86, 1.3, -5.0, .8)); s.lamps.append((-4.9, .9, 2.2, .5))
        # Mar adentro: islotes, velas y boyas
        for i, (x, z, r) in enumerate(((-7.2, -9.2, 1.3), (7.0, -9.8, 1.5))): s.put(O(r, r*.42, r*.7, c=t['ground'][0], nu=22, nv=9), x, -.15, z); s.put(s.clump(r*.55, t['leaf'][i % 3], 12, i, .7), x-.2*r, r*.42, z); s.put(s.clump(r*.4, t['leaf'][(i+1) % 3], 10, i+3, .8), x+.45*r, r*.3, z+.1)
        for x, z, c in ((-1.2, -6.2, f[0]), (4.4, -5.2, f[3]), (-6.6, -6.6, f[3])): s.put(join([O(.17, .17, .17, c=c, nu=16, nv=11), ring(.17, .03, WHITE, .02, 18), tb([(0, .14, 0), (0, .4, 0)], .02, t['trim'], 6), O(.04, c=GOLD, nu=8, nv=6).at(0, .42)]), x, -.02, z)
        s.flora(4, 24, (-1.2, 5.2), lambda i, g: shell(['#ff8f7d', '#ffffff', '#ffd05c', '#c9b6ff'][i % 4], .07+.04*g.random()).turn(y=i) if i % 3 else starfish(['#ff8f7d', '#ffb35c'][i % 2], .1).turn(y=i), r=.12); s.flora(6, 10, (3.0, 6.0), lambda i, g: s.bush(.3+.08*g.random(), i) if i % 2 else s.tall(i, .4), r=.4); s.flora(13, 16, (-.6, 5.), lambda i, g: join([s.leaf(.28, .03, ['#a9c46a', '#8fb35a'][j % 2], .6, 5).turn(y=j*1.3) for j in range(5)]), r=.18)
        # ---- «El faro apagado»
        s.state('lighthouse', 0, 1, [L([(.06, 0), (.075, .05), (.075, .2), (.03, .27), (.03, .34)], '#9fe0c8', 16), L([(.032, .33), (.032, .4), (0, .4)], '#c98a53', 10), tb([(0, .06, 0), (0, .22, 0)], .035, '#fff6e4', 8)], -.75, -2.0, .06, 0, 'st_light_bottle')
        s.states[-1] = (s.states[-1][0], s.states[-1][1].turn(z=0), *s.states[-1][2:])
        for i, (x, z) in enumerate(((2.5, -1.95), (3.25, 1.0), (3.45, -1.15))): s.state('lighthouse', 1+.1*i, 1.1+.1*i, [O(.3, .11, .26, c=sand, nu=16, nv=8), O(.11, .12, .05, c='#c8f0ff', nu=14, nv=9, glow=.25).turn(x=-.4).at(.02, .14, .02), ring(.11, .025, GOLD, 0, 16).turn(x=pi/2-.4).at(.02, .14, .02)], x, z, s.lift(x, z))
        steps = lambda k, c: join([B(.62, .12, .26, mix(C(c), [1, 1, 1], .1*(i % 2)), .04, 'wood').at(0, .06+i*.13, -i*.2) for i in range(5) if k or i in (0, 3)]+([tb([(q*.36, 0, .1), (q*.36, .42, .1), (q*.36, .98, -.8)], .03, t['trim'], 7, layer='wood') for q in two] if k else [B(.5, .06, .16, dark(c, .2), .02, 'wood').turn(y=.7, z=.2).at(.32, .1, .3)]))
        s.state('lighthouse', 0, 2.2, steps(False, dark(w, .2)), -4.35, -1.0); s.state('lighthouse', 2.1, 2.2, [B(1.0, .1, .16, w, .03, 'wood').turn(y=.2*i).at(0, .06+.1*i, .0) for i in range(4)], -3.35, -.75)
        s.state('lighthouse', 2.2, NEVER, steps(True, w), -4.35, -1.0)
        s.state('lighthouse', 0, 3.2, s.light_tower(False), *(base[0], base[2], base[1])); s.state('lighthouse', 3.2, NEVER, s.light_tower(True), *(base[0], base[2], base[1]))
        s.state('lighthouse', 4.1, NEVER, [O(.2, .22, .2, c='#fff3a8', nu=18, nv=12, glow=1.)], base[0], base[2], base[1]+3.4)
        s.anchors['lantern'] = (base[0], base[1]+3.4, base[2])
        s.state('lighthouse', 5, NEVER, s.boat(1.25), 3.1, -4.2, -.08, name='act_boat', loose=True)
        # ---- «La tortuga»
        web = lambda: [tb([(cos(a)*.5, .03, sin(a)*.5), (cos(a+.5)*.3, .34, sin(a+.5)*.3), (0, .42, 0)], .014, '#fff6e4', 5, 2) for a in np.arange(9)*2*pi/9]+[ring(r, .013, '#fff6e4', y, 18) for r, y in ((.5, .04), (.42, .18), (.26, .36))]+[O(.05, c='#ff8f7a', nu=9, nv=7).at(cos(a)*.52, .05, sin(a)*.52) for a in (.5, 2.2, 4.)]
        s.state('turtle', 0, .2, web(), -1.35, 1.75, .02); s.state('turtle', 0, .3, s.turtle(1.1), -1.35, 1.75, .02, name='act_turtle', loose=True); s.state('turtle', 4, NEVER, s.turtle(1.1), 3.2, -2.2, -.04, name='act_turtle_back', loose=True)
        s.state('turtle', 1, 3.1, [O(.3, .12, .26, c=soft(sand, .15), nu=18, nv=8)]+[O(.07, .085, .07, c='#fffaf0', nu=12, nv=9).at(x, .12, z) for x, z in ((-.1, .02), (.06, .08), (.03, -.08), (.15, -.02))], 4.35, 1.2, s.lift(4.35, 1.2)-.02)
        s.state('turtle', 1.3, NEVER, [q for i in range(11) for a in (i*2*pi/11+.28,) for q in (tb([(sin(a)*.72, -.12, cos(a)*.55), (sin(a)*.72, .3, cos(a)*.55)], .035, w, 7, layer='wood'),)]+[tb([(sin(a)*.72, .18, cos(a)*.55) for a in np.linspace(.3, 2*pi-.3, 28)], .018, '#fff6e4', 5), flatpoly([(0, .62), (.24, .54), (0, .46)], '#7fd6a8', .0).at(.72, 0, .1), tb([(.72, 0, .1), (.72, .64, .1)], .018, t['trim'], 6)], 4.35, 1.2, s.lift(4.35, 1.2)-.1)
        s.state('turtle', 1.2, 1.3, [B(.7, .07, .12, w, .03, 'wood').turn(y=.3*i).at(0, .05+.07*i, 0) for i in range(4)], 3.35, 1.6, s.lift(3.35, 1.6))
        for i, (x, z, to) in enumerate(((-.75, -1.95, 2.1), (2.5, -1.9, 2.2))): s.state('turtle', 1, to, s.rubbish(i), x, z, .0)
        s.state('turtle', 1, 2.3, [O(.24, .02, .18, c=dark(sand, .3), nu=16, nv=5), ring(.24, .05, sand, 0, 16)], -.1, .3, .01)
        for i in range(5): s.state('turtle', 3.1, 4, s.turtle(.34, ['#7fd6a8', '#8fd0a0', '#6fc79a'][i % 3], ['#c98a4a', '#b9785a'][i % 2]), 3.95+.26*(i % 3), 1.05+.3*(i//3), s.lift(3.95+.26*(i % 3), 1.05+.3*(i//3)), name=f'act_baby_{i}', loose=True)
        s.state('turtle', 5, NEVER, [q.at(x, -.02, z) for x, z, k in ((-.25, .1, .3), (.28, -.05, .26)) for q in (s.turtle(k),)], 2.05, 2.1)
    def bucket(s, c): return join([L([(.13, 0), (.17, .22), (.18, .24), (.16, .24)], c, 20), O(.16, .05, .16, c='#f3cf86', nu=14, nv=6).at(0, .22), tb([(cos(a)*.17, .24+sin(a)*.14, 0) for a in np.linspace(0, pi, 11)], .012, WHITE, 5), tb([(.05, .2, .03), (.14, .52, .06)], .018, s.t['trim'], 6), O(.05, .07, .02, c=s.t['fabric'][3], nu=10, nv=7).at(.16, .56, .06)])
    def wreck(s):
        w = dark(s.t['wood'], .15); u = np.linspace(-1, 1, 17); p = []
        for j in range(5):
            for k in two:
                a = .25+j*.27; r = lambda q: .5*(1-abs(q)**2.6*.8); pts = [(q*1.15, .5-cos(a)*.5+.12*abs(q)**2, k*sin(a)*r(q)) for q in np.linspace(-1 if (j+k) % 3 else -.55, 1 if j % 4 else .8, 9)]; p.append(tb(pts, .062, mix(C(w), [1, .95, .85], .12*((j*3+k) % 3)), 6, 2, layer='wood'))
        ribs = [tb([(x, .56, -.46*(1-abs(x)**2*.6)), (x, .1, -.2), (x, .1, .2), (x, .56, .46*(1-abs(x)**2*.6))], .035, dark(w, .3), 6, 3, layer='wood') for x in (-.7, -.2, .3, .75)]
        return join(p+ribs+[tb([(-.15, .1, 0), (-.05, 1.15, .02)], [.06, .045], w, 8, layer='wood'), flatpoly([(0, 0), (.5, .1), (.42, .26), (.5, .42), (0, .5)], '#fff1d8', 0).turn(y=.2).at(-.05, .6, .03), flatpoly([(0, 0), (.5, .1), (.42, .26), (.5, .42), (0, .5)], '#fff1d8', 0).turn(y=.2+pi).size(1, 1, 1).at(-.05, .6, .03), starfish('#ff8f7d', .1).turn(x=pi/2).at(.5, .3, .52)]).turn(x=.12)

class Market(Place):
    id = 'market'
    def __init__(s): super().__init__('dewmeadow', sky='#cfeaf5'); s.build_()
    def height(s, x, z): return np.clip(-z-4.6, 0, 9)**1.2*.05
    def crate(s, w=.56, h=.36, d=.42): c = s.t['wood']; return [B(w, .07, .03, mix(C(c), [1, .95, .8], .12*(i % 2)), .015, 'wood').at(0, .06+i*h/3.6, k*d/2) for i in range(4) for k in two]+[B(.03, .07, d, c, .015, 'wood').at(k*w/2, .06+i*h/3.6, 0) for i in range(4) for k in two]+[B(w-.03, .04, d-.03, dark(c, .2), .01, 'wood').at(0, .05, 0)]+[B(.05, h, .05, s.t['trim'], .015, 'wood').at(k*w/2, h/2, q*d/2) for k in two for q in two]
    def goods(s, kind, n, w=.44, d=.3, seed=0):
        """Montón de fruta u hortalizas."""
        g = np.random.default_rng(seed); c, r = {'manzana': ('#f0503f', .075), 'naranja': ('#ffa23c', .075), 'limon': ('#ffe04f', .065), 'berenjena': ('#8a5ad0', .07), 'lima': ('#8fce58', .07), 'ciruela': ('#d8568f', .065)}[kind]; p = []
        for i in range(n): x, z, l = ((i % 4)-1.5)*w/4.2, ((i//4) % 3-1)*d/3.2, i//12; p += [O(r, r*.95, r, c=soft(c, .12*(i % 3)), nu=12, nv=9).at(x+.03*l, .02+r*1.3*l+.02*g.random(), z), tb([(x+.03*l, r+.02+r*1.3*l, z), (x+.03*l+.015, r+.06+r*1.3*l, z)], .008, '#6b7a3a', 4)]
        return p
    def awning(s, w, d, a, b, y=1.98, n=8, drop=.26):
        p = [];
        for i in range(n):
            x = (-.5+(i+.5)/n)*w; u = np.linspace(0, 1, 7); q = w/n; P = np.array([[(x+k*q/2, y-drop*t_**1.4+.0, -d*.35+t_*d) for k in two] for t_ in u]); p += [sheet(P[:, ::-1], [a, b][i % 2], 'none', solid=True), O(q/2, .075, .02, c=[a, b][i % 2], nu=14, nv=8).at(x, y-drop-.03, d*.65)]
        return p
    def stall(s, a, b, w=1.7):
        c = s.t['wood']; t = s.t; return [B(w, .78, .62, c, .04, 'wood').at(0, .41, .12), B(w+.14, .08, .8, soft(c, .3), .035, 'wood').at(0, .84, .14)]+[B(w*.29, .54, .04, soft(c, .16), .03, 'wood').at(k*w*.32, .4, .44) for k in (-1, 0, 1)]+[tb([(k*w*.49, 0, z), (k*w*.49, 1.95 if z < 0 else 1.7, z)], .045, t['trim'], 8, layer='wood') for k in two for z in (-.3, .5)]+s.awning(w+.35, .95, a, b)
    def house(s, wall, roof, w=2., h=1.9, i=0):
        """Casa del pueblo, de frente."""
        t = s.t; tr = '#a4683d'; p = [B(w, h, 1.3, wall, .06, 'none').at(0, h/2), B(w+.1, .22, 1.4, soft(t['rock'], .1), .05).at(0, .1)]+[B(.1, h, .06, tr, .02, 'wood').at(k*(w/2-.05), h/2, .65) for k in two]+[B(w, .1, .06, tr, .02, 'wood').at(0, y, .66) for y in (h*.52, h-.05)]+[flatpoly([(-w/2-.02, h), (w/2+.02, h), (0, h+w*.52)], soft(wall, .25), .64), tb([(-w*.24, h, .66), (0, h+w*.3, .66), (w*.24, h, .66)], .035, tr, 6)]
        l = w*.76; p += [B(l, .12, 1.7, roof, .05).turn(z=-k*.81).at(k*w*.27, h+w*.24, .08) for k in two]+[O(.05, .05, .87, c=dark(roof, .15), nu=9, nv=7).at(0, h+w*.53, .08)]
        win = lambda: join([oval(0, 0, .17, .2, '#ffe9a8', .0, n=20, glow=.55), tb([(cos(a)*.175, sin(a)*.205, .01) for a in np.linspace(0, 2*pi, 21)], .03, tr, 6, caps=False), B(.34, .03, .02, tr, .004), B(.03, .4, .02, tr, .004), B(.46, .1, .14, tr, .03, 'wood').at(0, -.26, .05)]+[s.bloom(t['flowers'][j % 3], .07).at((j-1.5)*.1, -.17, .09) for j in range(4)])
        return join(p+[s.door(.46, .74, [roof, '#5aa88f', '#8a6fd0'][i % 3], tr, i % 2 == 0).at([-.45, .4, 0][i % 3]*w*.5, .1, .67), win().at([.42, -.42, .62][i % 3]*w*.5, h*.36, .67), win().at(-.28*w, h*.76, .67), win().at(.28*w, h*.76, .67), s.eye(.12, tr).at(0, h+w*.2, .66)]+[B(.24, .5, .24, '#c98a72', .03).at(w*.3, h+w*.42, -.2)])
    def horse(s, c, m, sad=False):
        """Caballito de tiovivo, sobre su barra."""
        g = GOLD if not sad else '#a89a80'; return [tb([(0, -.35, 0), (0, 1.0, 0)], .022, g, 8), O(.24, .13, .11, c=c, nu=18, nv=12).at(0, .3), O(.1, .12, .1, c=c, nu=14, nv=10).at(-.17, .29), tb([(.16, .34, 0), (.25, .5, 0), (.27, .56, 0)], [.085, .07, .07], c, 11, 3), O(.13, .075, .07, c=c, nu=15, nv=10).turn(z=-.45).at(.34, .56), O(.05, .055, .058, c=soft(c, .5), nu=11, nv=8).at(.43, .515)]+[O(.018, .022, .012, c=INK, nu=8, nv=6).at(.35, .6, k*.064) for k in two]+[cone(.026, .08, c, 9).at(.27, .62, k*.035) for k in two]+[O(.05, .055, .035, c=m, nu=10, nv=7).at(.2-.03*i, .63-.075*i, 0) for i in range(4)]+[tb([(-.25, .34, 0), (-.36, .32, 0), (-.38, .16, 0)], [.05, .045, .015], m, 8, 3)]+[tb([(x, .24, k*.06), (x+dx, .1, k*.065), (x+dx*.3, -.02, k*.065)], [.04, .03, .032], c, 8, 3) for x, dx in ((.15, .1), (-.17, -.06)) for k in two]+[O(.12, .035, .125, c=m, nu=13, nv=7).at(0, .42), O(.09, .04, .06, c=soft(m, .3), nu=11, nv=7).at(-.01, .45)]
    def wheel(s, painted, lit=False):
        """Lo que gira del tiovivo: suelo, caballitos y techo."""
        gray = lambda c: c if painted else mix(C(c), C('#a99a86'), .62); a, b = gray('#ff8a9d'), gray('#fff6e4'); p = [L([(1.14, 0), (1.18, .04), (1.16, .1), (0, .1)], gray('#ffd976'), 40), ring(1.15, .03, gray('#ffffff'), .1, 40), L([(.27, .1), (.24, .3), (.24, 1.5), (.3, 1.7)], gray('#8fd3ea'), 24)]+[oval(0, .8, .09, .3, gray('#fff6e4'), .25, n=16).turn(y=i*pi/4) for i in range(8)]
        for i in range(12):
            x = np.linspace(i, i+1, 5)*2*pi/12; q = np.linspace(0, 1, 6); A, Q = np.meshgrid(x, q); R = .05+1.22*Q; P = np.stack([np.sin(A)*R, 2.32-.62*Q**.8, np.cos(A)*R], -1); p.append(sheet(P, [a, b][i % 2], 'none', solid=True)); x0 = (i+.5)*2*pi/12; p.append(O(.17, .085, .025, c=[a, b][i % 2], nu=14, nv=8).turn(y=x0).at(sin(x0)*1.27, 1.66, cos(x0)*1.27))
        p += [ring(1.27, .035, gray(GOLD), 1.71, 40), O(.09, c=gray(GOLD), nu=14, nv=10).at(0, 2.38), flatpoly([(0, 2.72), (.22, 2.63), (0, 2.54)], gray('#ff8a9d'), .0), tb([(0, 2.4, 0), (0, 2.74, 0)], .014, gray(GOLD), 6)]
        for i, (c, m) in enumerate((('#ffffff', '#ff8aa5'), ('#ffe3b8', '#8a6fd0'), ('#d9efff', '#4d93cf'), ('#ffd3df', '#e8604f'), ('#e4f7cf', '#58a76a'), ('#f3e3ff', '#ffb52e'))): x = i*2*pi/6; p.append(join(Market.horse(s, gray(c), gray(m), not painted)).size(.95).turn(y=x).at(sin(x)*.78, .46+.1*(i % 2), cos(x)*.78))
        if lit: p += [O(.045, c=['#fff0a0', '#ffc6e6', '#c8f0ff'][i % 3], nu=10, nv=7, glow=1.).at(sin(x)*1.29, 1.77, cos(x)*1.29) for i, x in enumerate(np.arange(24)*2*pi/24)]
        return join(p)
    def build_(s):
        t = s.t; w = t['wood']; f = t['fabric']; g = np.random.default_rng(12)
        for id, x, z, top, dx, dz in (('closed', -4.25, -1.9, 1.35, .1, 1.15), ('shop', -1.75, -2.15, 1.3, 0, 1.15), ('crates', -3.0, .75, .65, .8, .0), ('sacks', -2.05, 2.2, .6, .75, -.1), ('fountain', .1, -.15, 1.05, -.95, .75), ('awning', .95, -2.4, 1.3, 0, 1.15), ('bench', 1.75, 1.75, .75, -.05, -.55), ('flowers', -4.9, 1.75, .85, .75, .1), ('well', 5.2, .55, 1.0, -.75, .45), ('cart', 3.75, 2.05, .85, -.95, -.15), ('carousel', 3.75, -2.05, 1.5, -.55, 1.65)): s.spot(id, x, z, top, dx, dz)
        s.taken += [(-4.3, -2., 1.1), (-1.75, -2.2, 1.), (.95, -2.4, 1.), (.1, -.15, .9), (3.75, -2.05, 1.5)]
        # Plaza empedrada en abanico, con el césped alrededor
        def color(x, z):
            c = s.ground_color(x, z); q = np.hypot(x*.62, (z+.1)*1.12); e = 4.1+.12*np.sin(np.arctan2(z, x)*7); sq = np.minimum(q, np.where(np.abs(z-.55) < .8, 0, 9)); stone = C(t['path'])*np.array([.98, .95, .92]); return np.where((sq < e-.12)[:, None], stone, np.where((sq < e)[:, None], mix(stone, C(t['edge']), .4), c))
        s.ground(color); k = 0
        for r in np.arange(1.25, 7.2, .42):
            n = int(2*pi*r/.62); 
            for i in range(n):
                a = (i+.5*(k % 2))*2*pi/n; x, z = .1+np.sin(a)*r, -.15+np.cos(a)*r*.92
                if np.hypot(x*.62, (z+.1)*1.12) > 3.85 and abs(z-.55) > .62 or z < -4.3 or z > 3.9 or abs(x) > 6.8 or g.random() < .42: continue
                s.put(O(.2+.05*g.random(), .02, .14+.04*g.random(), c=mix(C(t['path']), C(['#e8b98a', '#d9c7a8', '#f3cfa6'][int(g.integers(3))]), .55), nu=11, nv=4, p=2.7).turn(y=a+.15*g.random()), x, -.002, z)
            k += 1
        # Fuente
        s.put(join([L([(.86, 0), (.9, .06), (.82, .12), (.84, .34), (.92, .38), (.92, .44), (.78, .44), (.74, .2), (0, .2)], soft(t['rock'], .15), 36), L([(.16, .1), (.1, .4), (.12, .8), (.4, .92), (.44, 1.0), (.36, .98), (0, .92)], soft(t['rock'], .3), 28), O(.13, .17, .13, c=f[0], nu=16, nv=11).at(0, 1.12), face(.2, False, .125).at(0, 1.1)]+[s.bloom(t['flowers'][i % 3], .09).at(cos(a)*.95, .1, sin(a)*.95) for i, a in enumerate(np.arange(10)*2*pi/10)]), .1, 0, -.15); s.puddle(.1, -.15, .75, .75, .36, .5, 0, 41); s.puddle(.1, -.15, .36, .36, .985, .4, 0, 25)
        # Puestos: el de todos los días, el de telas
        shop = s.stall('#ff8a7a', '#fff8e4')+[join(s.crate(.5, .26, .36)+s.goods(kn, 14, .4, .28, i)[:0]).at(-.55+i*.55, .88, .2) for i, kn in enumerate(('manzana', 'naranja', 'lima'))]+[q.at(-.55+i*.55, 1.05, .2) for i, kn in enumerate(('manzana', 'naranja', 'lima')) for q in s.goods(kn, 16, .42, .3, i)]+[B(.9, .28, .05, '#fff8e4', .05, 'none').at(0, 1.62, .66)]+[O(.05, c=c, nu=11, nv=8).at(x, 1.62, .7) for x, c in ((-.28, '#f0503f'), (0, '#ffa23c'), (.28, '#8fce58'))]
        s.put(join(shop), -1.75, 0, -2.3); cloth = [tb([(-.6, 1.05, z), (.6, 1.05, z)], .02, t['trim'], 6) for z in (-.1,)]
        s.put(join(s.stall('#8fd3ea', '#fff8e4')+cloth+[O(.085, .085, .3, c=c, nu=14, nv=10).at(-.62+i*.21, .97+.0*i, .2) for i, c in enumerate((f[0], f[3], '#8a6fd0', '#62c4c8', f[2], '#ff9f5a', '#f3e3ff'))]+[O(.086, .03, .31, c=WHITE, nu=12, nv=6).at(-.62+i*.21, .97, .2) for i in (1, 4)]+[flatpoly([(-.13, 0), (.13, 0), (.11, -.34), (0, -.26), (-.11, -.34)], c, .0).at(x, 1.66, .64) for x, c in ((-.7, '#8a6fd0'), (-.35, f[3]), (0, f[0]), (.35, '#62c4c8'), (.7, f[2]))]), .95, 0, -2.55)
        # Cajas, sacos, banco, flores, pozo y carro
        s.put(join(s.crate()), -3.15, 0, .75); s.put(join([q.at(0, .3, 0) for q in s.goods('ciruela', 18, .46, .32, 3)]), -3.15, 0, .75); s.put(join(s.crate()).turn(.3), -3.1, 0, .25); s.put(join([q.at(0, .3) for q in s.goods('limon', 18, .46, .32, 4)]).turn(.3), -3.1, 0, .25); s.put(join(s.crate(.5, .34, .4)+[q.at(0, .28) for q in s.goods('berenjena', 14, .42, .3, 5)]).turn(-.2), -3.12, .4, .5)
        for i, (x, z, k_) in enumerate(((-2.05, 2.2, 1.), (-2.42, 2.05, .9), (-2.2, 2.55, .8))): s.put(join([O(.23, .25, .2, c=mix(C('#e8cf9f'), C('#c9a56a'), .3*i), nu=20, nv=13, p=2.5).at(0, .22), L([(.1, .42), (.07, .47), (.13, .56), (.1, .56)], '#e8cf9f', 14), ring(.075, .018, t['trim'], .47, 12), oval(0, .22, .1, .12, [f[0], f[3], f[2]][i], .2, n=16)]).size(k_), x, 0, z)
        s.put(join([B(1.05, .07, .16, w, .03, 'wood').at(0, .36, z) for z in (.0, .18)]+[B(1.05, .13, .06, w, .03, 'wood').at(0, y, -.12) for y in (.55, .74)]+[tb([(k_*.42, 0, .24), (k_*.42, .34, .2), (k_*.42, .34, -.06), (k_*.42, .84, -.16)], .035, '#5d7a6a', 8, 2) for k_ in two]), 1.75, 0, 1.95)
        for i, (x, z, c) in enumerate(((-4.9, 1.75, '#ff93ad'), (-5.2, 1.45, '#ffd84f'), (-5.28, 1.95, '#ffffff'), (-4.95, 2.25, '#b9a4ff'), (-5.55, 1.75, '#ff8a52'))): s.put(join([L([(.13, 0), (.17, .3), (.18, .32), (.15, .32)], '#8fb8c9', 18), ring(.165, .015, '#6f98a9', .2, 18), O(.15, .03, .15, c='#5a8f4a', nu=14, nv=5).at(0, .3)]+[join([tb([(0, .28, 0), (cos(a)*.1, .55, sin(a)*.1)], .012, '#6d9a4c', 5), s.bloom(c, .1).at(cos(a)*.12, .58+.05*(j % 2), sin(a)*.12)]) for j, a in enumerate(np.arange(6)*2*pi/6)]), x, 0, z)
        s.put(join([L([(.46, 0), (.5, .05), (.46, .1), (.46, .48), (.52, .52), (.5, .6), (.36, .6), (.34, .2), (0, .2)], soft(t['rock'], .1), 28), O(.34, .01, .34, c=t['water'], nu=20, nv=4).at(0, .4)]+[tb([(k_*.48, .5, 0), (k_*.48, 1.35, 0)], .045, w, 8, layer='wood') for k_ in two]+[tb([(-.5, 1.05, 0), (.5, 1.05, 0)], .035, t['trim'], 8, layer='wood'), tb([(0, 1.05, 0), (0, .8, 0)], .012, WHITE, 5), L([(.08, .62), (.1, .8), (.09, .8)], w, 14, layer='wood')]+[B(.78, .07, .8, t['roof'], .03).turn(z=-k_*.72).at(k_*.28, 1.5) for k_ in two]), 5.2, 0, .3)
        s.put(join([B(1.1, .1, .62, w, .04, 'wood').at(0, .4), B(1.1, .26, .05, soft(w, .15), .03, 'wood').at(0, .54, .3), B(1.1, .26, .05, soft(w, .15), .03, 'wood').at(0, .54, -.3)]+[B(.05, .26, .62, soft(w, .1), .03, 'wood').at(k_*.55, .54) for k_ in two]+[join([ring(.28, .04, t['trim'], 0, 26), O(.06, c=t['trim'], nu=10, nv=7)]+[tb([(0, 0, 0), (cos(a)*.27, 0, sin(a)*.27)], .02, t['trim'], 5) for a in np.arange(8)*2*pi/8]).turn(x=pi/2).at(.1, .3, k_*.38) for k_ in two]+[tb([(-.5, .4, k_*.24), (-1.0, .52, k_*.24)], .032, w, 7, layer='wood') for k_ in two]+[s.bush(.17, i, True).at(-.3+i*.3, .5, 0) for i in range(3)]+[s.pot(.085, i).at(-.42+i*.28, .45, .16) for i in range(4)]), 3.75, 0, 2.15)
        # Pueblo al fondo, árboles y farolas
        for i, (x, z, wall, roof, w_, h) in enumerate(((-6.3, -4.9, '#ffe3b0', '#ff8a7a', 2.2, 1.9), (-3.7, -5.4, '#bfe4ef', '#5a9fc0', 2.3, 2.2), (-1.1, -5.5, '#ffd0d8', '#c9688a', 2.1, 1.9), (1.5, -5.5, '#fff1c9', '#e8923f', 2.4, 2.3), (4.4, -5.6, '#d9efc4', '#6aa860', 2.2, 1.9), (7.0, -4.9, '#e3d6ff', '#8a6fd0', 2.2, 2.1))): s.land(s.house(wall, roof, w_, h, i), x, z); s.lamps.append((x, 1.0, z+1.3, .5))
        for x, z, k_, i in ((-7.6, -1.2, 1., 1), (7.7, -1.6, 1., 3), (-8.4, -7.5, 1.3, 2), (-2.5, -8.4, 1.35, 4), (3.0, -8.6, 1.35, 5), (8.6, -7.6, 1.3, 6), (-7.2, 3.4, .85, 7), (7.4, 3.6, .85, 8)): s.tree(x, z, k_, i); s.taken.append((x, z, .8))
        for x, z in ((-3.0, -1.0), (2.3, -.9), (-.6, 2.7), (5.9, 2.2)): s.put(lamp_post('#5d7a6a', 1.3), x, 0, z); s.lamps.append((x+.24, 1.2, z+.15, .9)); s.taken.append((x, z, .3))
        for a, b in (((-6.6, 2.55, -4.2), (-1.2, 2.65, -4.75)), ((-1.2, 2.65, -4.75), (4.4, 2.6, -4.85)), ((4.4, 2.6, -4.85), (7.2, 2.7, -4.2))): s.bunting(a, b, 13, .3)
        s.flora(5, 26, (2.9, 5.4), lambda i, g: s.tall(i, .34+.1*(i % 3)) if i % 3 else s.bush(.26, i), r=.3); s.flora(8, 10, (-4.2, 1.5), lambda i, g: s.pot(.13, i), xs=(-6.5, 6.5), r=.25)
        # ---- «El puesto cerrado»
        p0 = (-4.25, -2.05, 0); c = dark(w, .15); body = lambda c_, d: [B(1.9, .8, .66, c_, .04, 'wood').at(0, .42, .1), B(2.02, .09, .84, soft(c_, .25), .035, 'wood').at(0, .86, .12)]+[tb([(k_*.94, 0, z), (k_*.94, 2.0 if z < 0 else 1.75, z)], .05, d, 8, layer='wood') for k_ in two for z in (-.32, .5)]
        old = '#a8957a'; s.state('stall', 0, 2.2, body(old, '#7a6a56')+s.awning(1.7, .9, '#b5a898', '#cfc6b4', 2.0, 7), *p0[:2]); s.state('stall', 0, 2.1, [B(1.85, .16, .05, '#8a7760', .02, 'wood').turn(z=(-1)**i*.12).at(0, 1.05+i*.2, .5) for i in range(3)]+[B(.62, .3, .05, '#e8dcc0', .03, 'none').turn(z=.08).at(.1, 1.22, .55)]+[tb([(-.06, 1.3, .585), (.26, 1.14, .585)], .016, '#c9604f', 5), tb([(-.04, 1.14, .585), (.24, 1.3, .585)], .016, '#c9604f', 5)], *p0[:2])
        s.state('stall', 0, 1.1, [join([O(.09, .015, .05, c=['#c98a4a', '#e0a850', '#a8743a'][i % 3], nu=9, nv=4).turn(y=i*1.7).at(-.95+.21*i+.06*np.sin(i*5), .02+.02*(i % 2), .72+.2*np.sin(i*2.3)) for i in range(11)])], *p0[:2]); s.state('stall', 0, 1.2, [tb([(-.94, 1.45, .5), (-.6, 1.6, .5), (-.44, 1.7, .45)], .008, WHITE, 4)]+[tb([(-.94, 1.5-.13*j, .5), (-.8+.05*j, 1.46-.05*j, .51), (-.7+.08*j, 1.58, .5)], .007, WHITE, 4) for j in range(4)]+[O(.3, .02, .14, c='#8d8474', nu=16, nv=5).at(.3, .915, .2), O(.2, .02, .12, c='#8d8474', nu=14, nv=5).at(-.5, .915, .1)], *p0[:2])
        s.state('stall', 2.1, 2.2, [B(.9, .08, .15, w, .03, 'wood').turn(y=.25*i).at(.1*i, .05+.08*i, 0) for i in range(4)], -3.2, -.75)
        s.state('stall', 2.2, 2.3, body(w, t['trim'])+s.awning(2.2, .95, '#f3ead6', '#fffaf0', 2.03, 8), *p0[:2]); s.state('stall', 2.3, NEVER, body('#8fd0b4', '#fff6e4')+s.awning(2.2, .95, '#ffcf45', '#fffaf0', 2.03, 8)+[s.heart(.09, '#ff8a9d').at(k_*.6, .44, .45) for k_ in (-1, 0, 1)], *p0[:2])
        s.state('stall', 3.1, NEVER, [q.at(-.55, .92, .12) for q in s.crate(.56, .24, .4)]+[q.at(-.55, 1.06, .12) for q in s.goods('naranja', 16, .46, .3, 8)]+[q.at(.1, .92, .12) for q in s.crate(.5, .24, .4)]+[q.at(.1, 1.06, .12) for q in s.goods('lima', 14, .42, .3, 9)], *p0[:2])
        s.state('stall', 3.3, NEVER, [q for i, c_ in enumerate(('#e8a45a', '#ff9fb8')) for q in (O(.15, .03, .15, c=WHITE, nu=18, nv=5).at(.5+i*.26, .93, .2-.2*i), O(.1, .08, .1, c=c_, nu=14, nv=9).at(.5+i*.26, .99, .2-.2*i), O(.022, c='#f0503f', nu=7, nv=5).at(.5+i*.26, 1.075, .2-.2*i))], *p0[:2])
        s.state('stall', 3.2, NEVER, [q for k_ in two for q in (s.pot(.15, 0 if k_ > 0 else 3).at(k_*1.18, 0, .55),)], *p0[:2])
        s.state('stall', 4.1, NEVER, [tb([(x, 2.0-.18*(1-(x/1.3)**2), .62) for x in np.linspace(-1.3, 1.3, 13)], .012, WHITE, 5)]+[flatpoly([(-.09, 0), (.09, 0), (0, -.2)], f[(i) % 4] if i % 4 != 1 else '#8a6fd0', .0).at(x, 1.99-.18*(1-(x/1.3)**2), .635) for i, x in enumerate(np.linspace(-1.15, 1.15, 9))]+[tb([(k_*1.3, 0, .62), (k_*1.3, 2.05, .62)], .03, t['trim'], 7, layer='wood') for k_ in two], *p0[:2])
        s.state('stall', 4.2, NEVER, [q for x in (-.62, 0, .62) for q in (tb([(x, 1.74, .5), (x, 1.62, .5)], .01, INK, 4), O(.085, .1, .085, c='#ffd88a', nu=14, nv=10, glow=.95).at(x, 1.53, .5), ring(.05, .014, t['trim'], 1.62, 10))], *p0[:2])
        s.state('stall', 5, NEVER, [B(1.0, .3, .06, '#fffaf0', .07, 'none').at(0, 2.3, .12), s.heart(.085, '#ff8a9d').at(0, 2.3, .155)]+[s.bloom(c_, .075).at(x, 2.28, .16) for x, c_ in ((-.3, '#ffd84f'), (.3, '#8fd3ea'))], *p0[:2])
        # ---- «El tiovivo parado»
        cx, cz = 3.75, -2.05; s.anchors['wheel'] = (cx, .12, cz); s.put(join([L([(1.3, 0), (1.34, .05), (1.28, .12), (0, .12)], soft(t['rock'], .1), 40)]+[O(.05, c=GOLD, nu=9, nv=7).at(sin(x)*1.3, .08, cos(x)*1.3) for x in np.arange(18)*2*pi/18]), cx, 0, cz)
        s.state('carousel', 0, 2.3, s.wheel(False), cx, cz, .12, name='act_wheel_old', loose=True); s.state('carousel', 2.3, 4.2, s.wheel(True), cx, cz, .12, name='act_wheel', loose=True); s.state('carousel', 4.2, NEVER, s.wheel(True, True), cx, cz, .12, name='act_wheel_lit', loose=True)
        u = np.linspace(0, 1, 9); a = np.linspace(-1.5, 1.5, 33); A, Q = np.meshgrid(a, u); R = 1.33+.05*np.sin(A*14)*Q; tarp = sheet(np.stack([np.sin(A)*R, 1.72-1.2*Q, np.cos(A)*R], -1), '#a9b09a', 'none', solid=True); s.state('carousel', 0, 0.1, [tarp]+[tb([(sin(q)*1.36, 1.2, cos(q)*1.36) for q in np.linspace(-1.5, 1.5, 21)], .022, '#d8c79a', 6)], cx, cz)
        gear = lambda r, c_: join([ring(r, r*.3, c_, 0, 20), O(r*.3, r*.2, r*.3, c=c_, nu=12, nv=7)]+[tb([(-cos(q)*r, 0, -sin(q)*r), (cos(q)*r, 0, sin(q)*r)], r*.11, c_, 6) for q in (0, pi/3, 2*pi/3)]+[B(r*.36, r*.4, r*.36, c_, .01).turn(y=-q).at(cos(q)*r*1.25, 0, sin(q)*r*1.25) for q in np.arange(8)*2*pi/8])
        for i, (x, z, a_, c_) in enumerate(((-2.75, 1.25, .1, '#e0a94f'), (4.6, 1.0, .2, '#c9d3da'), (-1.65, 2.55, .3, '#e8915a'))): s.state('carousel', 0, a_ + .1, gear(.15, c_).turn(x=1.2), x, z, .16)
        s.state('carousel', 1, 1.2, [q for i, c_ in enumerate(('#e0a94f', '#c9d3da', '#e8915a')) for q in (gear(.15, c_).at(-.3+i*.32, .05+.0*i, .1*(i % 2)),)], 2.3, -.35); s.state('carousel', 1, 2.2, [O(.13, .02, .1, c='#8d8474', nu=12, nv=5).at(sin(q)*1.24, .13, cos(q)*1.24) for q in (-.9, -.3, .4, 1.1)], cx, cz)
        s.state('carousel', 4.1, NEVER, [q for i, x in enumerate(np.linspace(-1.3, 1.3, 9)) for q in (O(.05, .06, .05, c=['#fff0a0', '#ffc6e6', '#c8f0ff'][i % 3], nu=11, nv=8, glow=1.).at(x, 2.02-.2*(1-(x/1.3)**2), .66),)]+[tb([(x, 2.09-.2*(1-(x/1.3)**2), .66) for x in np.linspace(-1.3, 1.3, 13)], .01, INK, 4)], .95, -2.55)

SCENES = {'forest': Forest, 'beach': Beach, 'market': Market}
def export(id):
    s = SCENES[id](); m, ao, f = bake_pack(s); g = GLB(); solid = join(s.parts)
    info = {'sky': s.t['sky'], 'water': s.t['water'], 'anchors': {k: [round(float(q), 2) for q in v] for k, v in s.anchors.items()}, 'sites': s.sites, 'ground': walkable(s, solid), 'lamps': [[round(float(q), 2) for q in l] for l in s.lamps], 'wide': s.W, 'decks': s.decks}
    top = g.node('out_'+id, extras=info); parts = [f]; tri = len(f); ver = 0
    while max(len(np.unique(q)) for q in parts) >= 65535: parts = [r for q in parts for r in np.array_split(q, 2)]
    color = np.column_stack([m.c, ao])
    for i, q in enumerate(parts): u, q = compact(q); ver += len(u); g.node(f'land_{i}', top, s=[SPAN]*3, mesh=g.mesh(f'land_{i}', 'Toy', m.v[u], m.n[u], q, color=color[u], detail=m.d[u], span=SPAN))
    for i, w in enumerate(s.water): g.node(f'water_{i}' if i else 'water', top, mesh=g.mesh(f'water_{i}', 'Water', w[0], w[1], w[2], color=np.column_stack([np.tile(C(s.t['water']), (len(w[0]), 1)), np.ones(len(w[0]))]), uv=w[3], detail=np.column_stack([w[4], np.zeros((len(w[0]), 2))])))
    for name, p, at, extras in s.states:
        p = p.soft(); d = p.d.copy(); d[:, 0] = (np.round(d[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32; fc = slim(p.v, p.n, p.c, p.f, d[:, 1:4], .008, .06); u, fc = compact(fc); tri += len(fc); ver += len(u)
        g.node(name, top, t=at, s=[SPAN]*3, extras=extras, mesh=g.mesh(name, 'Toy', p.v[u], p.n[u], fc, color=np.column_stack([p.c[u], np.ones(len(u))]), detail=d[u], span=SPAN))
    out = g.save(f'{PLAY}/out_{id}.glb.gz'); return {'id': 'out_'+id, 'file': f'play/out_{id}.glb.gz', **out, 'triangles': int(tri), 'vertices': int(ver), 'meshCount': len(parts)+len(s.water)+len(s.states), 'attachments': [], 'animations': {}}
def walkable(s, m, cell=.15):
    """Por dónde se puede andar: casillas sin nada que estorbe a la altura de la criatura."""
    x0, z0, cols, rows = -6., -4.05, 80, 50; f = m.f[m.solid]; f = f[(m.v[f][:, :, 1].max(1) > .16) & (m.v[f][:, :, 1].min(1) < 1.1)]; t = m.v[f]; bad = np.zeros((rows, cols), bool); g = np.random.default_rng(2)
    a, b = t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]; n = np.clip((np.linalg.norm(np.cross(a, b), axis=1)*160).astype(int)+3, 3, 3000); i = np.repeat(np.arange(len(t)), n); u = g.random((len(i), 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1-u, u); p = t[i, 0]+a[i]*u[:, :1]+b[i]*u[:, 1:]; y = s.height(p[:, 0], p[:, 2]); p = p[(p[:, 1]-y > .14) & (p[:, 1]-y < 1.1)]
    c, r = ((p[:, 0]-x0)/cell).astype(int), ((p[:, 2]-z0)/cell).astype(int); k = (c >= 0) & (c < cols) & (r >= 0) & (r < rows); bad[r[k], c[k]] = True; X, Z = np.meshgrid(x0+cell*(np.arange(cols)+.5), z0+cell*(np.arange(rows)+.5)); h = s.height(X.ravel(), Z.ravel()).reshape(X.shape); bad |= h < -.09
    # Las flores y matas sueltas también se rodean: nadie las pisa.
    for a, b, q in s.posts: bad |= np.hypot(X-a, Z-b) < q
    big = bad.copy()
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)): big |= np.roll(bad, (dz, dx), (0, 1))
    for a, b, c_, d, _ in s.decks: big &= ~((X > a) & (X < c_) & (Z > b) & (Z < d))   # tablas por las que sí se anda
    return {'x0': x0, 'z0': z0, 'cell': cell, 'cols': cols, 'rows': [''.join('.' if not q else '#' for q in r) for r in big]}

if __name__ == '__main__':
    if sys.argv[1:2] == ['foto']:
        from maqueta import shot; s = SCENES[sys.argv[2]](); step = {k: float(v) for k, v in (q.split('=') for q in sys.argv[4:])}
        p = [q.copy() for q in s.parts]+[Part(w[0], w[1], w[2], w[3], s.t['water'], 'none') for w in s.water]+[q.copy().at(*at) for _, q, at, e in s.states if e['from'] <= step.get(e['story'], 0) < e['to']]
        m = join(p); c = m.v[m.f].mean(1); m.f = m.f[(np.abs(c[:, 0]) < 8.5) & (c[:, 2] > -9) & (c[:, 2] < 5.5) & (c[:, 1] < 4.4)]; shot(m, 1500, 900, .62, 0, zoom=6.4, ground=False, bg=s.t['sky']).save(sys.argv[3]); sys.exit()
    old = {q['id']: q for q in json.load(open('juegos.json'))}
    for id in sys.argv[1:] or SCENES: q = export(id); old[q['id']] = q; print(q['id'], q['triangles'], q['bytes'])
    json.dump(list(old.values()), open('juegos.json', 'w'))
