"""El mundo de cada hogar: una parcela entera en corte, con dormitorio, cocina, baño y jardín a la vista."""
import sys, os, json
from kit import *
from themes import T
from glb import GLB, linear
import embreex.rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = ROOT + '/Art/worlds'
X0, Z0 = -5.2, -5.2            # esquina del fondo de la casa
BX, BZ, KX, KZ, AX, AZ = -.9, -.9, 3.1, -1.5, -1.5, 2.9     # dormitorio, cocina y baño (hasta dónde llegan)
H = 2.7

def stream(z): return 4.35 + .35*np.sin(z*.75+.4) + .05*z      # eje del arroyo
SW = .62                                                         # semiancho

SPAN = 24.
class World:
    def mover(s, name, p, x, y, z): s.movers.append((name, p, (x, y, z)))       # pieza suelta que se mueve sola
    def __init__(s, name):
        s.name, s.t = name, T[name]; s.parts, s.water, s.anchors, s.lamps, s.scatter, s.movers = [], [], {}, [], {}, []; s.build()
    def put(s, p, x=0, y=0, z=0, yaw=0): s.parts.append((p if not yaw else p.turn(yaw)).at(x, y, z)); return s.parts[-1]
    def anchor(s, name, x, y, z): s.anchors[name] = (x, y, z)
    def wood(s, w, h, d, k=0, **a): a.setdefault('jitter', .05); return box(w, h, d, a.pop('r', .035), mix(C(s.t['wood']), C(s.t['dark']), k), 'wood', **a)

    # ---------- Casa ----------
    def shell(s):
        t = s.t; X = lambda a, b: (a+b)/2
        # Suelos: tablas una a una en el dormitorio, losetas en cocina y baño
        g = np.random.default_rng(3); z = Z0
        while z < BZ-.02:
            x = X0 - g.random()*1.2
            while x < BX-.02:
                l = 1.1+g.random()*.9; a, b = max(x, X0), min(x+l, BX); 
                if b-a > .08: s.put(box(b-a-.012, .1, .295, .014, t['floor'][g.integers(3)], 'wood', sub=.3, jitter=.05), X(a, b), -.05, z+.15)
                x += l
            z += .307
        def tiles(x0, x1, z0, z1, cols, n):
            a = (x1-x0)/round((x1-x0)/n); b = (z1-z0)/round((z1-z0)/n)
            for i in range(round((x1-x0)/a)):
                for j in range(round((z1-z0)/b)): s.put(box(a-.014, .1, b-.014, .014, cols[(i+j) % 2], 'stone', jitter=.025, sub=.25), x0+a*(i+.5), -.05, z0+b*(j+.5))
        tiles(BX, KX, Z0, KZ, [mix(C(t['kitchenTop']), C(t['kitchen']), .30), t['kitchenTop']], .5); tiles(X0, AX, BZ, AZ, t['tile'], .42)
        s.put(box(BX-X0, .08, BZ-Z0, .01, mix(C(t['dark']), [0, 0, 0], .35)), X(X0, BX), -.075, X(Z0, BZ)); s.put(box(KX-BX, .08, KZ-Z0, .01, mix(C(t['tile'][0]), [.4, .35, .3], .4)), X(BX, KX), -.075, X(Z0, KZ)); s.put(box(AX-X0, .08, AZ-BZ, .01, mix(C(t['tile'][0]), [.4, .4, .4], .35)), X(X0, AX), -.075, X(BZ, AZ))
        # Paredes: papel con motivos en el dormitorio, alicatado en baño y cocina
        def wall(axis, a0, a1, kind):
            n = max(2, round((a1-a0)/.2)); m = 13; dy = H/m; da = (a1-a0)/n; w1, w2 = C(t['wall']), C(t['wall2'])
            for i in range(n):
                for part, (y0, y1) in (('low', (0, .95)), ('up', (.95, H))):
                    k = round((y1-y0)/.2); ys = np.linspace(y0, y1, k+1); u = np.array([a0+da*i, a0+da*(i+1)]); U, Y = np.meshgrid(u, ys); O = np.zeros_like(U)
                    if part == 'low' and kind == 'paper': c = mix(C(t['wood']), w1, .25)*(1 if i % 2 else .965); layer = 'wood'
                    elif kind == 'tile' and part == 'low' or kind == 'tile' and y0 < 1: c = C(t['tileW']); layer = 'tile'
                    else: c = (w1 if (i//1) % 2 else w2) if kind != 'tile' else mix(C(t['tileW']), w1, .7); layer = 'brush'
                    if kind == 'kitchen' and part == 'low': c, layer = C(t['tileW']), 'tile'
                    v = np.stack([U, Y, O+Z0], -1) if axis == 'x' else np.stack([O+X0, Y, U], -1); v = v.reshape(-1, 3); f = quads(k+1, 2); nn = V(0, 0, 1) if axis == 'x' else V(1, 0, 0)
                    if axis == 'z': f = f[:, ::-1]
                    s.parts.append(Part(v, np.tile(nn, (len(v), 1)), f, np.stack([U.ravel(), Y.ravel()], 1), c, layer))
            L = a1-a0; mid = (a0+a1)/2
            def rail(y, h, d, col, r=.02): p = box(L, h, d, r, col, 'wood', sub=.4); s.put(p, mid, y, Z0+d/2) if axis == 'x' else s.put(p.turn(pi/2), X0+d/2, y, mid)
            rail(.09, .18, .05, t['trim']); rail(.98, .07, .06, t['trim'])
            if kind == 'paper':
                for i in range(int(L/.4)):
                    for j in range(4):
                        p = s.motif(.062); a, y = a0+.2+i*.4, 1.25+j*.4+(i % 2)*.2
                        if y < H-.1: s.put(p, a, y, Z0+.004) if axis == 'x' else s.put(p.turn(-pi/2) if False else p.turn(pi/2), X0+.004, y, a)
        wall('x', X0, BX, 'paper'); wall('x', BX, KX, 'kitchen'); wall('z', Z0, BZ, 'paper'); wall('z', BZ, AZ, 'tile')
        # Grosor de los muros con remate de madera, y tabiques escalonados que dejan ver dentro
        w = C(mix(C(t['wall']), C(t['wall2']), .5)); th = .2
        s.put(box(KX-X0+th*2, H+.02, th, .03, w, 'brush', sub=.5), X(X0, KX), H/2, Z0-th/2-.004); s.put(box(th, H+.02, AZ-Z0+th, .03, w, 'brush', sub=.5), X0-th/2-.004, H/2, X(Z0, AZ)+th/2-.1)
        s.put(s.wood(KX-X0+th*2+.12, .11, th+.12, .25, sub=.5), X(X0, KX), H+.05, Z0-th/2); s.put(s.wood(th+.12, .11, AZ-Z0+th+.1, .25, sub=.5), X0-th/2, H+.05, X(Z0, AZ)+.02)
        for x, z in ((KX+.1, Z0-.1), (X0-.1, AZ+.1), (X0-.1, Z0-.1)): s.put(tube([(0, 0, 0), (0, H+.12, 0)], [.13, .115], t['trim'], sides=10), x, 0, z); s.put(ball(.15, .12, c=t['trim'], layer='wood'), x, H+.17, z)
        def low(axis, a, b0, b1, col, layer):       # tabique: alto junto al muro y bajo hacia la cámara
            for q0, q1, h in ((b0, b0+.32, 1.75), (b0+.32, b0+.62, 1.15), (b0+.62, b1, .62)):
                p, m = box(.13, h, q1-q0, .03, col, layer, sub=.35), (q0+q1)/2; c = s.wood(.19, .06, q1-q0+.03, .2)
                if axis == 'z': s.put(p, a, h/2, m); s.put(c, a, h+.02, m)
                else: s.put(p.turn(pi/2), m, h/2, a); s.put(c.turn(pi/2), m, h+.02, a)
        low('z', BX, Z0, -2.75, t['wall2'], 'brush'); low('x', BZ, X0, -2.75, t['wall2'], 'brush')
        for x, z in ((BX, -2.7), (-2.7, BZ), (KX, KZ), (AX, AZ), (BX, BZ)): s.put(tube([(0, 0, 0), (0, .8, 0)], .075, t['trim'], sides=9), x, 0, z); s.put(ball(.1, .09, c=mix(C(t['trim']), [1, 1, 1], .2), layer='wood', nu=10, nv=6), x, .84, z)
        # Borde exterior: zócalo de madera y jardineras bajas que marcan la casa sin taparla
        for x, z, l, a in ((X(BX, KX)+.55, KZ, KX-BX-1.15, 0), (AX, X(BZ, AZ)+.55, AZ-BZ-1.15, 1)): 
            p = s.planter(l); s.put(p, x, 0, z+.16) if not a else s.put(p.turn(-pi/2), x+.16, 0, z)
        for a, b, c, d in ((BX, KZ+.02, BX, BZ), (AX+.0, BZ, BX, BZ)): s.put(box(max(.1, abs(c-a)+.1), .09, max(.1, abs(d-b)+.1), .03, t['trim'], 'wood', solid=False), X(a, c), 0, X(b, d))
    def planter(s, l):
        t = s.t; p = [s.wood(l, .3, .27, .1, sub=.4).at(0, .15), s.wood(l+.06, .05, .32, .3).at(0, .3)]; n = int(l/.2)
        for i in range(n): x = -l/2+.12+i*(l-.2)/max(1, n-1); p.append(puff((x, .38, 0), (.14, .13, .13), 26, t['leaf'][i % 3], .085, seed=i)); p.append(flower(t['flowers'][i % 3], r=.055, seed=i).at(x, .5, .06+.05*(i % 2)))
        q = join(p); return q
    def motif(s, r):
        t = s.t; m = t['motif']; c = mix(C(t['wall']), C(t['fabric'][2]), .42); c2 = mix(C(t['wall']), C(t['fabric'][0]), .4); fl = dict(layer='none', solid=False); d = .003
        disc = lambda x, y, a, b, col=c: ball(a, b, d, c=col, nu=8, nv=4, **fl).at(x, y)
        if m in ('leaf', 'maple'): return join([disc(0, 0, r*.45, r, c if m == 'leaf' else c2), disc(-r*.7, -r*.4, r*.55, r*.3), disc(r*.7, -r*.2, r*.55, r*.3)])
        if m == 'flower': return join([disc(cos(a)*r*.6, sin(a)*r*.6, r*.42, r*.42, c2) for a in np.arange(5)*2*pi/5]+[disc(0, 0, r*.3, r*.3, t['fabric'][3])])
        if m == 'heart': return join([disc(-r*.38, r*.2, r*.5, r*.5, c2), disc(r*.38, r*.2, r*.5, r*.5, c2), disc(0, -r*.25, r*.5, r*.55, c2)])
        if m == 'shell': return join([disc(cos(a)*r*.5, sin(a)*r*.5, r*.33, r*.6, c2).turn() for a in (.5, 1.1, 1.57, 2.1, 2.7)]+[disc(0, -r*.2, r*.4, r*.4, c2)])
        if m == 'snow': return join([ball(r, r*.16, d, c=mix(C(t['wall']), [.55, .7, .85], .5), nu=6, nv=4, **fl).turn(z=a) for a in (0, pi/3, 2*pi/3)])
        if m == 'sun': return join([disc(0, 0, r*.5, r*.5, t['fabric'][3])]+[disc(cos(a)*r*.95, sin(a)*r*.95, r*.17, r*.17, t['fabric'][3]) for a in np.arange(7)*2*pi/7])
        q = star(r, mix(C(t['wall']), C(t['fabric'][2]), .7), .05); q.d[:, 0] = 0; return q
    def window(s, w=1.15, h=1.15, round_=True, seed=0):
        """Ventana con marco, cuarterones, repisa con flores y visillos."""
        t = s.t; p = []
        if round_:
            a = np.linspace(0, 2*pi, 33); ring = [(cos(k)*w/2, sin(k)*w/2, .05) for k in a]; p.append(tube(ring, .065, t['trim'], sides=8, seg=1, caps=False)); d = ball(w/2, w/2, .012, c='#ffffff', nu=28, nv=8, layer='pane').at(0, 0, .03); p.append(d); p += [box(w, .045, .05, .015, t['trim']).at(0, 0, .05), box(.045, w, .05, .015, t['trim']).at(0, 0, .05)]
        else:
            p += [box(w, h, .03, .01, '#ffffff', 'pane').at(0, 0, .02)] + [box(w+.14, .09, .1, .03, t['trim']).at(0, k*h/2, .05) for k in (1, -1)] + [box(.09, h, .1, .03, t['trim']).at(k*w/2, 0, .05) for k in (1, -1)] + [box(.045, h, .06, .015, t['trim']).at(0, 0, .05), box(w, .045, .06, .015, t['trim']).at(0, .1, .05)]
        p.append(box(w+.34, .06, .22, .025, t['trim']).at(0, -h/2-.08, .1)); q = w/2+.16
        for k in (1, -1):    # visillos plegados
            u, y = np.linspace(0, 1, 25), np.linspace(0, 1, 8); U, Y = np.meshgrid(u, y); wd = .30-.08*np.sin(Y*pi*.8); P = np.stack([k*(q-U*wd), h/2+.2-Y*(h+.34), .13+.028*np.sin(U*pi*7)*(.6+.4*Y)], -1); cc = np.array([mix(C(t['curtain']), [1, 1, 1], .35 if np.sin(a*pi*7) > .2 else .08) for a in U.ravel()]); sh = sheet(P, cc, 'knit', solid=False, sway=.0); p.append(sh); p.append(tube([(k*q, -h*.12, .17), (k*(q-.16), -h*.16, .19), (k*(q-.27), -h*.12, .15)], .02, t['fabric'][3], sides=6, layer='knit'))
        p.append(tube([(-q-.12, h/2+.22, .13), (q+.12, h/2+.22, .13)], .025, t['dark'], sides=7, seg=1)); p += [ball(.045, c=t['dark'], nu=8, nv=5, layer='wood').at(k*(q+.14), h/2+.22, .13) for k in (1, -1)]
        p += [s.pot(.075, seed+i).at((i-.5)*.5*w, -h/2-.05, .12) for i in range(2)]; return join(p).soft()
    def pot(s, r, seed=0, plant=None):
        t = s.t; c = t['fabric'][seed % 4]; p = [lathe([(r*.7, 0), (r*.95, r*.5), (r, r*1.4), (r*1.1, r*1.5), (r*1.1, r*1.75), (r*.85, r*1.7), (0, r*1.55)], c, 14, 'brush')]; k = seed % 3
        if k == 0: p.append(puff((0, r*2.5, 0), r*1.15, 34, t['leaf'][seed % 3], r*.8, seed=seed)); p += [flower(t['flowers'][seed % 3], r=r*.6).at(cos(a)*r*.8, r*3.2, sin(a)*r*.8) for a in (.6, 2.6, 4.7)]
        elif k == 1: p += [s.frond(r*3.2, r*.7, t['leaf'][(seed+i) % 3]).turn(y=i*2*pi/7+.3).at(0, r*1.6) for i in range(7)]
        else: p += [ball(r*.75, r*1.05, c=t['leaf'][1], lump=.05, nu=12, nv=8, layer='none').at(0, r*2.4)] + [flower(t['flowers'][0], r=r*.6).at(0, r*3.4)]
        return join(p)
    def frond(s, l, w, c, droop=.9, n=8):
        u = np.linspace(-1, 1, 5); y = np.linspace(0, 1, n); U, Y = np.meshgrid(u, y); a = Y*droop*1.6+.25; W = w*np.sin(pi*np.clip(Y*.95+.03, 0, 1)**.7); P = np.stack([np.sin(a)*Y*l*.85, np.cos(a)*Y*l*.8+.2*l*Y-np.abs(U)*W*.25, U*W], -1); cc = np.array([mix(C(c), [1, 1, .7], .30*np.exp(-(k/.25)**2)+.12*j) for k, j in zip(U.ravel(), Y.ravel())]); return sheet(P, cc, 'none', solid=False, sway=.25)
    def lampshade(s, r, c, glow=1.): return lathe([(r*.62, r*1.05), (r*.98, 0), (r, -.004), (r*.94, 0), (r*.58, r*1.02)], c, 18, 'knit', glow=glow*.55)
    def cushion(s, w, h, d, c, seed=0): return ball(w/2, h/2, d/2, c=c, p=3.4, nu=20, nv=10, layer='knit', lump=.012, seed=seed)

    def bedroom(s):
        t = s.t; f = t['fabric']; A = s.anchor
        # Cama mullida con cabecero, colcha de retales, almohadas y peluche
        bx, bz = -4.12, -4.2; p = [s.wood(2.05, .24, 1.45, .1).at(0, .2), s.wood(.12, 1.0, 1.55, .2, r=.06).at(-1.03, .5), s.wood(.12, .56, 1.55, .2, r=.06).at(1.03, .28)]
        for k in (-1, 1):
            for x, h in ((-1.03, 1.12), (1.03, .66)): p.append(tube([(x, 0, k*.76), (x, h, k*.76)], .075, t['dark'], sides=9)); p.append(ball(.105, c=t['trim'], layer='wood', nu=12, nv=8).at(x, h+.06, k*.76))
        p.append(ball(.34, .34, .05, c=mix(C(t['wood']), [1, 1, 1], .15), layer='wood', nu=18).turn(y=pi/2).at(-1.0, 1.0)); p.append(s.motif(.17).turn(y=pi/2).at(-.94, 1.02))
        p.append(box(1.9, .24, 1.36, .1, '#fffaf0', 'knit', sub=.25, seg=2).at(0, .42))
        nx, nz = 7, 8; q = grid(1.36, 1.66, .2, lambda x, z: np.array([mix(C(f[(int((a+.68)/.2)*2+int((b+.83)/.2)*3) % 4]), [1, 1, 1], .12) for a, b in zip(x, z)]), 'knit', crisp=True)     # retales
        X, Zz = q.v[:, 0].copy(), q.v[:, 2].copy(); over = np.maximum(np.abs(Zz)-.67, 0); q.v[:, 1] = .585+.022*np.cos((X+.68)*pi/.1)*0+.018*np.sin(X*5+Zz*3)-over*1.35-np.maximum(X-.55, 0)*.05; q.v[:, 2] = np.sign(Zz)*np.minimum(np.abs(Zz), .67+over*.35); q.n = normals(q.v, q.f); q = q.at(.30)
        pf = q.v[q.f].mean(1); puffy = q.copy(); p.append(q)
        p.append(tube([(-.40, .60, -.80), (-.40, .635, -.6), (-.40, .635, 0), (-.40, .635, .6), (-.40, .60, .80)], .055, '#fff8ea', layer='knit', sides=8))
        p += [s.cushion(.42, .2, .56, '#fffaf0', 1).turn(z=-.25).at(-.76, .62, -.33), s.cushion(.42, .2, .56, '#fffaf0', 2).turn(z=-.25).at(-.76, .62, .33), s.cushion(.26, .16, .36, f[0], 3).turn(z=-.5).at(-.6, .70, .08)]
        s.put(join(p), bx, 0, bz); A('bed', bx+.12, .60, bz); A('bed_approach', bx+.35, 0, bz+1.42)
        # Mesilla con lámpara y libro
        s.put(s.wood(.5, .05, .46, .05).at(0, .5) + s.wood(.42, .42, .38, .15).at(0, .27) + s.wood(.34, .15, .02, 0).at(0, .36, .2) + ball(.022, c=f[3], nu=8, nv=5).at(0, .36, .22) + s.wood(.34, .15, .02, 0).at(0, .18, .2) + ball(.022, c=f[3], nu=8, nv=5).at(0, .18, .22)
              + lathe([(.09, 0), (.1, .03), (.03, .07), (.035, .2), (.02, .24)], f[1], 14).at(-.05, .52) + s.lampshade(.16, mix(C(f[3]), [1, 1, .9], .5)).at(-.05, .72) + box(.2, .04, .14, .01, f[0]).turn(.4).at(.13, .545, .08), -4.85, 0, -3.12, pi/2*.0); s.lamps.append((-4.88, .86, -3.1, 1.0))
        # Pared del fondo: ventana redonda, repisa con libros y peluches, cuadros, banderines
        s.put(s.window(1.15, 1.15, True, 1), -3.55, 1.82, Z0+.02); s.put(s.window(1.05, 1.1, False, 4).turn(pi/2), X0+.02, 1.75, -2.35)
        s.put(s.shelf(1.05, 5), -1.55, 1.55, Z0+.13); s.put(s.frame(.34, .42, 0), -2.48, 1.95, Z0+.03); s.put(s.frame(.26, .26, 1), -2.14, 2.28, Z0+.03)
        s.bunting((X0+.1, 2.52, -4.9), (X0+.1, 2.5, -.95), 9); s.put(s.frame(.3, .36, 2).turn(pi/2), X0+.03, 1.75, -4.3); s.put(s.frame(.24, .24, 3).turn(pi/2), X0+.03, 1.75, -1.28)
        # Armario con puertas talladas, cómoda-juguetero y tocadiscos
        w = [s.wood(1.05, 1.62, .5, .05, sub=.4).at(0, .87), s.wood(1.17, .09, .58, .25).at(0, 1.7), s.wood(1.12, .1, .54, .25).at(0, .06)]
        for k in (-1, 1): w += [s.wood(.45, 1.36, .035, -.0, r=.02).at(k*.25, .9, .26), box(.32, .5, .02, .012, mix(C(t['wood']), [1, 1, 1], .3)).at(k*.25, 1.22, .285), box(.32, .5, .02, .012, mix(C(t['wood']), [1, 1, 1], .3)).at(k*.25, .6, .285), ball(.028, c=f[3], nu=8, nv=5).at(k*.05, .92, .3), s.motif(.085).at(k*.25, 1.22, .3)]
        w += [box(.36, .13, .3, .05, f[0], 'knit').at(-.22, 1.81), box(.3, .1, .27, .05, f[2], 'knit').at(-.22, 1.92), lathe([(.13, 0), (.17, .12), (.15, .22)], t['wood'], 16, 'knit').at(.26, 1.75)]; s.put(join(w), -2.45, 0, Z0+.32)
        c = [s.wood(.86, .52, .4, .1).at(0, .3), s.wood(.94, .06, .46, .3).at(0, .58)]
        for i in range(3): c += [box(.25, .36, .02, .012, mix(C(f[(i*2) % 4]), [1, 1, 1], .15)).at((i-1)*.28, .3, .205), ball(.022, c='#fff6e0', nu=8, nv=5).at((i-1)*.28, .42, .22)]
        c += [box(.42, .1, .34, .03, f[0]).at(-.17, .66), lathe([(.15, 0), (.15, .012), (0, .014)], '#3a2d33', 22).at(-.19, .712), lathe([(.05, 0), (.05, .016), (0, .018)], f[3], 14).at(-.19, .713), tube([(.0, .74, -.1), (-.02, .75, .03), (-.1, .73, .06)], .01, '#f3ead8', sides=6), s.plush(.15, f[1]).at(.27, .61)]; s.put(join(c), -1.5, 0, Z0+.27)
        # Sillón con cojines, alfombra, cesta de lanas, juguetes
        so = t['sofa']; q = [box(.82, .26, 1.3, .1, so, 'knit', seg=2, sub=.3).at(0, .24), box(.24, .66, 1.36, .11, mix(C(so), [1, 1, 1], .06), 'knit', seg=2, sub=.3).at(-.32, .5)] + [box(.76, .42, .2, .1, mix(C(so), [1, 1, 1], .1), 'knit', seg=2).at(.02, .37, k*.62) for k in (-1, 1)] + [s.cushion(.58, .2, .52, mix(C(so), [1, 1, 1], .22), 5+k).at(.08, .42, k*.27) for k in (-1, 1)] + [s.cushion(.16, .34, .36, f[3], 8).turn(z=.35).at(-.12, .62, .33), s.cushion(.16, .32, .34, f[1], 9).turn(z=.3).at(-.12, .61, -.32)] + [tube([(a, 0, b), (a, .12, b)], .045, t['dark'], sides=8) for a in (-.3, .3) for b in (-.5, .5)]
        s.put(join(q), -4.66, 0, -1.72); s.rug(-2.75, -2.55, 1.12); s.put(s.basket(.24, f), -1.3, 0, -3.95)
        s.put(ball(.17, c=f[0], layer='knit', nu=20, nv=14).shade(lambda v, c: np.where((np.sin(np.arctan2(v[:, 0], v[:, 2])*3) > 0)[:, None], C(f[0]), C(f[1]))).turn(z=.4), -1.55, .17, -2.75); s.movers.append(('ball', s.parts.pop().at(1.55, -.17, 2.75), (-1.55, .17, -2.75))); s.put(join([box(.17, .17, .17, .03, f[i % 4], 'wood').turn(i*.5).at(*q) for i, q in enumerate(((0, .085, 0), (.2, .085, .05), (.1, .26, .03)))]), -1.42, 0, -3.25)
        s.put(s.pot(.17, 4), -4.85, 0, -.98-.35)
        A('spawn', -2.75, .0, -2.45); A('play', -2.1, 0, -2.5); A('play_look', -1.55, 0, -2.75); A('petting', -2.9, 0, -1.7); A('kitchen', .2, 0, -2.6); A('stove', 1.05, 0, -4.05); A('stove_look', 1.12, 0, -5); A('shelf', -1.75, 0, -4.15); A('shelf_look', -1.5, 0, -5)
        s.lamp_hang(-2.8, 2.35, -3.0)
    def lamp_hang(s, x, y, z):    # farolillo de pared que ilumina el cuarto
        t = s.t; s.put(join([lathe([(.1, 0), (.17, .1), (.17, .2), (.1, .3)], '#fff1cf', 16, 'none', glow=.8), lathe([(.11, .28), (.13, .3), (.03, .4)], t['dark'], 12, 'wood'), lathe([(.03, -.04), (.11, 0), (.1, .03)], t['dark'], 12, 'wood')]).at(0, -.15) + tube([(0, .25, 0), (0, .4, -.05), (0, .34, -.16)], .016, t['dark'], sides=6), -4.35+1.55, 2.2, Z0+.2).soft(); s.lamps.append((-2.8, 2.1, Z0+.75, 1.9))
    def frame(s, w, h, k):
        t = s.t; f = t['fabric']; bg = mix(C([f[1], f[3], f[2], f[0]][k % 4]), [1, 1, 1], .45); return join([box(w, h, .035, .015, t['trim'] if k % 2 else t['wood']).at(0, 0, .0), box(w-.08, h-.08, .02, .005, bg, 'brush').at(0, 0, .016), s.motif(min(w, h)*.26).at(0, 0, .03)]).soft()
    def plush(s, r, c):
        w = mix(C(c), [1, 1, 1], .5); return join([ball(r*.62, r*.6, r*.55, c=c, layer='knit', nu=14, nv=9).at(0, r*.55), ball(r*.6, r*.55, r*.55, c=c, layer='knit', nu=16, nv=10).at(0, r*1.45, r*.05), ball(r*.25, r*.18, r*.15, c=w, nu=10, nv=6).at(0, r*1.32, r*.55)] + [ball(r*.2, c=c, layer='knit', nu=10, nv=6).at(k*r*.45, r*1.95) for k in (-1, 1)] + [ball(r*.05, c='#2a1a18', nu=6, nv=4).at(k*r*.2, r*1.5, r*.56) for k in (-1, 1)] + [ball(r*.2, r*.3, r*.2, c=c, layer='knit', nu=10, nv=6).turn(z=k*.7).at(k*r*.6, r*.75, r*.15) for k in (-1, 1)] + [ball(r*.22, r*.18, r*.3, c=w, nu=10, nv=6).at(k*r*.35, r*.15, r*.4) for k in (-1, 1)]).soft()
    def shelf(s, l, seed):
        t = s.t; f = t['fabric']; g = np.random.default_rng(seed); p = [s.wood(l, .05, .24, .2)] + [s.wood(.05, .16, .18, .2).at(k*l*.36, -.1, -.02) for k in (-1, 1)]; x = -l/2+.07
        while x < l*.12: w = .035+g.random()*.03; h = .2+g.random()*.1; p.append(box(w, h, .16, .008, f[g.integers(4)], 'none', jitter=.1).at(x+w/2, .025+h/2)); x += w+.004
        p += [s.plush(.11, f[seed % 4]).at(l*.24, .02), s.pot(.05, 1).at(l*.42, .02)]; return join(p).soft()
    def bunting(s, a, b, n):
        a, b = V(*a), V(*b); f = s.t['fabric']; pts = [a+(b-a)*k+V(.03, -.3*4*k*(1-k), 0) for k in np.linspace(0, 1, 13)]; s.put(tube(pts, .009, '#fff4de', sides=5, seg=1, layer='knit', solid=False)); d = (b-a)/np.linalg.norm(b-a)
        for i in range(n):
            k = (i+.5)/n; c = a+(b-a)*k+V(.04, -.3*4*k*(1-k), 0); y = np.linspace(0, 1, 5); U, Y = np.meshgrid(np.linspace(-1, 1, 5), y); P = c+d*(U*(1-Y)*.12)[..., None]-V(0, 1, 0)*(Y*.24)[..., None]+V(1, 0, 0)*(.02*np.sin(Y*3))[..., None]; s.put(sheet(P, f[i % 4], 'knit', solid=False, sway=.12))
    def rug(s, x, z, r):
        """Alfombra redonda de ganchillo, con anillos y borde de ondas."""
        f = s.t['fabric']; a = np.linspace(0, 2*pi, 73); rr = np.linspace(0, 1, 23); A, R = np.meshgrid(a, rr); W = R*r*(1+.03*np.cos(A*18)*(R > .93)); band = (R*11).astype(int); cols = [C(f[0]), C(f[1]), C(f[2]), C(f[1]), C(f[3]), C(f[1])]; c = np.array([mix(cols[b % 6], cols[(b+1) % 6], .85 if (np.sin(q*12) > .55 and b % 3 == 1) else 0) for b, q in zip(band.ravel(), A.ravel())])
        v = np.stack([W*np.cos(A), .022+.014*np.abs(np.sin(R*11*pi))*(R < .99)-.02*(R > .99), W*np.sin(A)], -1).reshape(-1, 3); fc = quads(23, 73); n = normals(v, fc); n = mix(n, V(0, 1, 0), .4); s.put(Part(v, n, fc, np.stack([A.ravel()*2.2, R.ravel()*2.2], 1), c, 'knit', solid=False), x, 0, z)
    def basket(s, r, cols):
        p = [lathe([(r*.75, 0), (r*.95, r*.5), (r, r*1.05), (r*1.08, r*1.12), (r*.95, r*1.1), (r*.8, r*.5), (0, r*.45)], mix(C(s.t['wood']), [1, .95, .8], .35), 22, 'knit', wave=.025, waves=11)]; return join(p+[ball(r*.42, c=cols[i], layer='knit', nu=14, nv=9).at(cos(a)*r*.42, r*(1.0+.25*(i == 3)), sin(a)*r*.42) for i, a in enumerate((.4, 2.4, 4.4, 0))])

    # ---------- Cocina ----------
    def kitchen(s):
        t = s.t; f = t['fabric']; k, top = t['kitchen'], t['kitchenTop']; z = Z0+.31; A = s.anchor
        def unit(x, w, doors=1, knob=True):
            p = [box(w-.02, .72, .54, .025, k, 'wood', sub=.4).at(0, .42), box(w-.02, .1, .48, .01, mix(C(k), [0, 0, 0], .35)).at(0, .05)]
            for i in range(doors): dw = (w-.06)/doors; q = (i-(doors-1)/2)*dw; p += [box(dw-.05, .56, .03, .015, mix(C(k), [1, 1, 1], .14), 'wood').at(q, .44, .275), box(dw-.17, .4, .02, .01, mix(C(k), [1, 1, 1], .28), 'wood').at(q, .42, .29), tube([(q-.05, .68, .3), (q-.05, .68, .325), (q+.05, .68, .325), (q+.05, .68, .3)], .011, f[3], sides=6, seg=2, layer='none')]
            s.put(join(p), x, 0, z)
        unit(.42, .8, 2); unit(1.75, .62, 1); unit(2.55, .98, 2); s.put(box(.84, .07, .62, .03, top, 'stone', sub=.3), .42, .82, z+.02); s.put(box(1.62, .07, .62, .03, top, 'stone', sub=.3), 2.25, .82, z+.02)
        # Nevera redondeada
        fr = mix(C(k), [1, 1, 1], .5); s.put(join([box(.74, 1.6, .6, .13, fr, 'none', seg=2, sub=.4).at(0, .85), box(.68, .5, .05, .05, mix(fr, [1, 1, 1], .4), 'none', seg=2).at(0, 1.3, .3), box(.68, .86, .05, .05, mix(fr, [1, 1, 1], .4), 'none', seg=2).at(0, .56, .3), tube([(-.26, 1.14, .34), (-.26, 1.16, .37), (-.26, 1.3, .37), (-.26, 1.32, .34)], .016, f[3], sides=6, layer='none'), tube([(-.26, .7, .34), (-.26, .72, .37), (-.26, .9, .37), (-.26, .92, .34)], .016, f[3], sides=6, layer='none'), s.motif(.07).at(.12, 1.36, .33), star(.04, f[0]).at(.2, .8, .34), star(.035, f[3]).at(.05, .66, .34), s.pot(.09, 3).at(.12, 1.65), s.basket(.13, f).at(-.18, 1.65)]), -.42, 0, z+.02)
        # Fogón con campana, horno que brilla y olla
        s.put(join([box(.62, .78, .56, .04, '#fbf3e4', 'none', sub=.3).at(0, .42), box(.46, .34, .03, .04, '#4a3b3a', 'none').at(0, .36, .29), box(.36, .22, .02, .03, '#ffc476', 'none', glow=.55).at(0, .36, .302), box(.5, .035, .04, .015, f[3]).at(0, .58, .31), box(.64, .05, .58, .02, '#5b4a48', 'none').at(0, .83)] + [ball(.03, .03, .02, c=f[0], nu=8, nv=5).at(i*.13-.2, .7, .29) for i in range(4)] + [lathe([(.09, 0), (.11, .01), (.09, .02), (0, .02)], '#3f3331', 14).at(a, .855, b) for a in (-.15, .15) for b in (-.12, .14)]
              + [lathe([(.13, 0), (.15, .03), (.15, .15), (.16, .16), (.13, .165), (0, .15)], f[0], 18).at(.15, .87, -.12), lathe([(.155, .16), (.1, .2), (.02, .22)], mix(C(f[0]), [1, 1, 1], .2), 18).at(.15, .87, -.12), ball(.025, c=top, nu=8, nv=5).at(.15, 1.1, -.12), lathe([(.07, 0), (.1, .05), (.075, .13), (.03, .15)], f[2], 14).at(-.15, .87, .14), tube([(-.08, .95, .14), (-.03, .99, .14), (-.01, 1.02, .14)], .014, f[2], sides=6)]), 1.12, 0, z)
        s.put(join([lathe([(.4, 0), (.38, .05), (.2, .3), (.15, .42), (.15, .95)], mix(C(k), [1, 1, 1], .35), 4, 'none').turn(pi/4).size(1, 1, .8), box(.62, .05, .5, .02, t['trim']).at(0, .0)]), 1.12, 1.62, Z0+.27).soft()
        # Fregadero, tarros, tabla con pan, ventana y estante colgante
        s.put(join([box(.44, .04, .34, .02, '#dfe9ec', 'none').at(0, .86), box(.36, .02, .26, .02, '#9fc3cf', 'none').at(0, .885), tube([(0, .86, -.17), (0, 1.12, -.17), (0, 1.17, -.1), (0, 1.1, -.03)], .018, '#d9c08a', sides=8, layer='none')]), 2.35, 0, z).soft()
        s.put(join([lathe([(.055, 0), (.065, .02), (.065, .13), (.05, .15)], mix(C(f[i]), [1, 1, 1], .3), 12).at(i*.14) + lathe([(.055, .14), (.055, .17), (0, .175)], t['wood'], 12, 'wood').at(i*.14) for i in range(3)]), .2, .855, Z0+.17).soft(); s.put(join([s.wood(.34, .03, .2, 0), ball(.12, .07, .07, c='#dfa25c', nu=14, nv=8, lump=.05).at(0, .07), box(.1, .015, .09, .01, '#f6dfb0').at(.16, .03, .06)]), .58, .87, z+.12, .3).soft()
        s.put(join([lathe([(.15, .03), (.17, .07), (.13, .02), (0, .01)], '#fff6e6', 18), ball(.055, c='#e8574f', nu=12, nv=8).at(-.05, .09, .02), ball(.05, c='#f5a13c', nu=12, nv=8).at(.05, .085, .03), ball(.05, .06, .05, c='#9fc75a', nu=12, nv=8).at(.01, .09, -.05)]), 2.85, .855, z+.05).soft()
        s.put(s.window(.95, .85, False, 7), 2.3, 1.78, Z0+.02); s.put(s.shelf(.9, 8), .25, 1.5, Z0+.13)
        s.put(join([tube([(-.42, 0, 0), (.42, 0, 0)], .014, t['dark'], sides=6)] + [tube([(x, 0, 0), (x, -.12, .01), (x, -.2, .02)], .01, f[3], sides=5) + (ball(.07, .055, .03, c=f[i], nu=10, nv=6).at(x, -.24, .02) if i % 2 else lathe([(.07, 0), (.075, .05), (.06, .055)], f[i], 12, 'none').turn(x=pi/2).at(x, -.24, .0)) for i, x in enumerate((-.32, -.12, .1, .3))]), .25, 1.4, Z0+.1).soft()
        # Mesa redonda con mantel, taburetes, plato de comida y bebedero
        tx, tz = 1.75, -3.05; cl = lathe([(.615, .27), (.6, .36), (.57, .45), (.5, .47), (.0, .47)], f[1], 48, 'knit', wave=.035, waves=12); cl.v[:, 0] *= 1; cl.shade(lambda v, c: np.where(((v[:, 1] < .315) | ((np.hypot(v[:, 0], v[:, 2]) > .36) & (np.hypot(v[:, 0], v[:, 2]) < .43)))[:, None], C(f[0]), c)); s.put(cl+lathe([(.24, 0), (.2, .05), (.07, .1), (.07, .44)], t['dark'], 14, 'wood'), tx, 0, tz)
        s.put(join([lathe([(.1, 0), (.15, .012), (.18, .03), (.15, .02), (0, .015)], '#ffffff', 20, 'none'), lathe([(.06, 0), (.1, .05), (.105, .085), (.09, .08), (0, .05)], f[2], 16, 'none').at(.0, .02)]), tx-.22, .475, tz+.18).soft(); s.put(join([lathe([(.05, 0), (.06, .06), (.055, .12), (.045, .12), (0, .1)], f[0], 14, 'none'), tube([(.05, .1, 0), (.095, .08, 0), (.055, .035, 0)], .012, f[0], sides=6, layer='none')]), tx+.12, .475, tz+.28).soft(); s.put(join([lathe([(.05, 0), (.075, .07), (.045, .14), (.055, .17)], f[3], 14, 'none')] + [flower(t['flowers'][i % 3], r=.05, stem=.13).turn(z=(i-1)*.35).at((i-1)*.02, .15) for i in range(3)]), tx+.12, .475, tz-.12).soft()
        for a, b, c in ((tx+.95, tz+.1, 0), (tx-.1, tz-.95+.02, 2)): s.put(join([lathe([(.0, .34), (.19, .34), (.2, .3), (.17, .28), (0, .28)], t['wood'], 16, 'wood'), s.cushion(.38, .12, .38, f[c], c).at(0, .38)] + [tube([(cos(q)*.17, 0, sin(q)*.17), (cos(q)*.11, .3, sin(q)*.11)], .026, t['dark'], sides=7, seg=1) for q in np.arange(4)*pi/2+.6]), a, 0, b)
        A('food', tx-.72, 0, tz-.66); A('food_look', tx-.1, .5, tz-.04); A('plate', tx-.28, .58, tz-.24)
        wx, wz = 1.12, -1.84; s.put(join([lathe([(.2, 0), (.22, .03), (.19, .12), (.24, .2), (.27, .22), (.22, .2), (.0, .17)], f[2], 22, 'stone'), s.motif(.05).at(0, .11, .215)]), wx, 0, wz); s.disc_water(wx, .195, wz, .215); A('water', wx-.3, 0, wz-.46); A('water_look', wx, 0, wz)
        s.runner(.35, -2.35, 1.1, .62); s.lamps.append((1.5, 2.1, Z0+.9, 1.5)); s.put(join([tube([(0, .75, 0), (0, .2, 0)], .012, t['dark'], sides=5), s.lampshade(.24, mix(C(f[3]), [1, 1, .9], .45), 1.2)]), 1.95, 1.95, Z0+.5).soft()
        s.put(s.pot(.2, 1), 2.86, 0, -4.35)
    def disc_water(s, x, y, z, r, foam=0): 
        a = np.linspace(0, 2*pi, 25); R, A = np.meshgrid(np.linspace(0, 1, 5), a, indexing='ij'); v = np.stack([x+np.cos(A)*R*r, np.full(A.shape, y), z+np.sin(A)*R*r], -1).reshape(-1, 3); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(5, 25), v[:, [0, 2]], np.stack([R.ravel()**6*.75, np.zeros(R.size)], 1)))
    def runner(s, x, z, w, d):
        f = s.t['fabric']; q = grid(w, d, .1, lambda a, b: np.array([C(f[0]) if abs(i) > w/2-.1 else C(f[1]) if (int((i+9)/.1)+int((j+9)/.1)) % 2 else mix(C(f[2]), [1, 1, 1], .2) for i, j in zip(a, b)]), 'knit', y=.024, crisp=True, solid=False); fr = join([box(.05, .015, .02, .006, f[1], 'knit', solid=False).at(k*(w/2+.02), .015, b) for k in (-1, 1) for b in np.linspace(-d/2+.03, d/2-.03, 10)]); s.put(q+fr, x, 0, z)

    # ---------- Baño ----------
    def bathroom(s):
        t = s.t; f = t['fabric']; A = s.anchor; bx, bz = -3.95, .42; w = '#fffdf8'
        # Bañera ovalada con patas, espuma y ducha
        n = 40; a = np.linspace(0, 2*pi, n+1); prof = [(.72, .1), (.86, .2), (.97, .42), (1.03, .56), (1.08, .6), (1.05, .635), (.97, .615), (.91, .52), (.80, .24), (.55, .19), (0, .18)]
        tub = lathe(prof, w, n, 'none').size(1.0, 1, .62); tub.shade(lambda v, c: np.where(((v[:, 1] < .5) & (np.hypot(v[:, 0], v[:, 2]/.62) > .6) & (v[:, 1] > .06) & (np.hypot(v[:, 0], v[:, 2]/.62) > .80+.1*(v[:, 1] < .3)))[:, None], mix(C(t['tile'][0]), [1, 1, 1], .35), c)); s.put(tub, bx, 0, bz)
        for i in (-1, 1):
            for j in (-1, 1): s.put(ball(.09, .11, .08, c=f[3], layer='none', nu=10, nv=7), bx+i*.66, .08, bz+j*.4)
        R, B = np.meshgrid(np.linspace(0, 1, 8), a, indexing='ij'); v = np.stack([bx+np.cos(B)*R*.89, np.full(B.shape, .47), bz+np.sin(B)*R*.55], -1).reshape(-1, 3); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(8, n+1), v[:, [0, 2]], np.stack([R.ravel()**5*.9, np.zeros(R.size)], 1)))
        s.put(join([tube([(0, .7, 0), (0, 2.0, 0), (.05, 2.12, 0), (.32, 2.16, 0), (.42, 2.1, 0)], .025, f[3], sides=8, layer='none'), lathe([(.03, .09), (.06, .06), (.15, .0), (.14, -.02), (0, -.02)], f[3], 18, 'none').at(.45, 2.02), ball(.05, .05, .03, c=f[0], nu=10, nv=6).at(.05, 1.02, .14), ball(.05, .05, .03, c='#7fc3e0', nu=10, nv=6).at(.05, 1.02, -.14), tube([(.02, 1.02, -.12), (.02, 1.02, .12)], .02, f[3], sides=7, layer='none'), tube([(.0, .8, 0), (.12, .82, 0), (.17, .76, 0)], .032, f[3], sides=8, layer='none')]), X0+.04, 0, bz).soft(); A('shower', X0+.5, 1.98, bz); A('bath', bx+.12, .28, bz); A('bath_approach', bx+1.62, 0, bz+.12)
        s.put(join([ball(.09, .075, .07, c='#ffd24f', nu=14, nv=9, layer='none').at(0, .05), ball(.055, c='#ffd24f', nu=12, nv=8, layer='none').at(.05, .13), ball(.03, .012, .022, c='#ff9340', nu=8, nv=5, layer='none').at(.11, .125)] + [ball(.009, c='#2a1a18', nu=5, nv=4).at(.085, .145, k*.035) for k in (-1, 1)]), bx+.55, .47, bz+.22, .6).soft(); s.movers.append(('duck', s.parts.pop().at(-bx-.55, -.47, -bz-.22), (bx+.55, .47, bz+.22)))
        # Alfombrilla, toallas, espejo y lavabo
        q = ball(.5, .03, .34, c=mix(C(f[0]), [1, 1, 1], .45), p=3.2, nu=26, nv=8, layer='knit', solid=False); s.put(q, bx+1.55, .012, bz+.1); s.anchor('mat', bx+1.7, 0, bz+.1); A('mirror', X0+1.25, 0, 1.52); A('mirror_look', X0, 1, 1.52)
        lz = 1.52; s.put(join([lathe([(.13, 0), (.1, .05), (.075, .3), (.11, .55)], w, 16, 'none'), lathe([(.1, .5), (.25, .6), (.31, .7), (.3, .73), (.25, .71), (.18, .63), (0, .61)], w, 24, 'none'), tube([(-.2, .72, 0), (-.2, .9, 0), (-.12, .94, 0), (-.05, .88, 0)], .02, f[3], sides=8, layer='none'), ball(.045, .03, .06, c=f[0], nu=10, nv=6).at(-.05, .75, .24)]), X0+.36, 0, lz); s.put(join([ball(.36, .42, .02, c='#dff1f6', layer='pane', nu=26, nv=12).at(0, 0, .02), tube([(cos(k)*.36, sin(k)*.42, .02) for k in np.linspace(0, 2*pi, 29)], .04, t['trim'], sides=8, seg=1, caps=False), s.motif(.07).at(0, .5, .04)]).turn(pi/2), X0+.03, 1.5, lz).soft()
        # Váter mullido
        z2 = 2.35; s.put(join([lathe([(.17, 0), (.15, .06), (.13, .16), (.2, .3), (.25, .38), (.25, .42), (.2, .43)], w, 24, 'none').size(1.12, 1, .92).at(.1), ball(.29, .035, .235, c=f[0], nu=24, nv=8, layer='knit', p=2.4).at(.1, .44), box(.22, .46, .5, .07, w, 'none', seg=2).at(-.3, .62), box(.26, .06, .54, .03, mix(C(f[0]), [1, 1, 1], .2), 'none', seg=2).at(-.3, .87), ball(.03, .015, .03, c=f[3], nu=8, nv=5).at(-.3, .91), box(.05, .42, .42, .05, mix(C(f[0]), [1, 1, 1], .25), 'none', seg=2).turn(z=.12).at(-.16, .66)]), -4.62, 0, z2); A('toilet', -4.5, .46, z2); A('toilet_approach', -3.72, 0, z2)
        s.put(join([tube([(0, 0, -.09), (0, 0, .09)], .012, f[3], sides=6), lathe([(.055, -.06), (.055, .06), (.02, .06)], '#ffffff', 14, 'knit').turn(x=pi/2)]), X0+.12, .8, z2-.5).soft()
        s.put(s.towel(f[0]).turn(pi/2), X0+.05, 1.55, -.55); s.put(s.shelf_bath().turn(pi/2), X0+.14, 1.72, 2.35)
        s.put(join([s.wood(.05, .75, .05).at(-.28, .37), s.wood(.05, .75, .05).at(.28, .37), s.wood(.6, .05, .05).at(0, .72), s.wood(.6, .05, .05).at(0, .4), box(.44, .4, .06, .03, f[2], 'knit', seg=2).at(0, .55, .02), box(.36, .36, .06, .03, f[1], 'knit', seg=2).at(.03, .24, .02)]), -2.35, 0, -.62)
        s.put(s.basket(.2, [f[1], f[2], '#ffffff', f[1]]), -1.86, 0, 2.55); s.put(s.pot(.16, 7), -4.9, 0, -.62); s.lamps.append((X0+.8, 2.0, 1.5, 1.3)); s.put(join([ball(.1, c='#fff3d4', nu=14, nv=9, layer='none', glow=.9), lathe([(.04, .08), (.06, .1), (.02, .15)], f[3], 10, 'none')]), X0+.16, 2.18, lz).soft()
    def towel(s, c):
        u, y = np.linspace(-1, 1, 9), np.linspace(0, 1, 9); U, Y = np.meshgrid(u, y); P = np.stack([U*.2, -Y*.5, .05+.02*np.cos(U*4)+.02*Y], -1); cc = np.array([C(c) if abs(k-.8) > .06 else C('#ffffff') for k in Y.ravel()]); return (sheet(P, cc, 'knit', solid=False)+tube([(-.28, 0, .05), (.28, 0, .05)], .016, s.t['fabric'][3], sides=7, layer='none')).soft()
    def shelf_bath(s):
        f = s.t['fabric']; return join([s.wood(.7, .045, .2, .1)] + [lathe([(.04, 0), (.045, .02), (.045, .12), (.02, .15), (.02, .18)], f[i % 4], 12, 'none').at(-.26+i*.11, .02) for i in range(3)] + [box(.2, .06, .15, .03, f[1], 'knit').at(.2, .055), box(.18, .06, .14, .03, f[0], 'knit').at(.2, .115)]).soft()

    # ---------- Jardín ----------
    def ground_color(s, x, z):
        t = s.t; g = [C(c) for c in t['ground']]; n = np.sin(x*1.1+z*.7)*.5+np.sin(x*.43-z*1.27+2)*.5; m = np.sin(x*3.1+1)*np.sin(z*2.7); k = np.clip(.5+.5*n, 0, 1)[:, None]; c = mix(g[0], g[1], k); return np.where((m > .35)[:, None], mix(c, g[2], .5), c)
    def path_dist(s, x, z):
        d = np.full(len(x), 9.); segs = [((.2, .2), (1.5, 1.6)), ((1.5, 1.6), (2.9, 1.35)), ((2.9, 1.35), (5.9, 1.35)), ((1.5, 1.6), (.4, 3.4)), ((.4, 3.4), (.6, 6.6)), ((.6, 6.6), (.0, 12)), ((3.1, 1.35), (3.35, -1.2)), ((.4, 3.4), (-1.9, 4.2))]
        for a, b in segs: a, b = np.array(a), np.array(b); ab = b-a; p = np.stack([x, z], 1)-a; h = np.clip(p@ab/(ab@ab), 0, 1); d = np.minimum(d, np.linalg.norm(p-h[:, None]*ab, axis=1))
        return d
    def garden(s):
        t = s.t; f = t['fabric']; A = s.anchor; sx = lambda z: float(stream(np.array(z)))
        # Terreno: parcela fina y alrededores que se pierden en la bruma
        def height(x, z):
            r = np.hypot(x-.6, z-.6); st = np.abs(x-stream(z)); on = (z > -2.4); bed = -.34*np.clip(1.25-st/SW, 0, 1)**.6*on; pool = -.36*np.clip(1.3-np.hypot((x-4.55)/1.15, (z+1.75)/.95), 0, 1)**.6
            if t['far'] in ('sea', 'cloud'): return np.minimum(bed, pool)-.03-np.clip((r-(9.6 if t['far'] == 'cloud' else 9.0)+.5*np.sin(np.arctan2(z, x)*5))/1.6, 0, 3)**1.3*(.35 if t['far'] == 'sea' else 1.2)
            hill = np.clip((r-8.6)/7, 0, 1)**1.6*(1.5+1.1*np.sin(x*.5+1)*np.sin(z*.45)+.4*np.sin(x*1.1)) * np.clip(1-(x+z-4)/10, .12, 1); return np.minimum(bed, pool)+hill-.03
        def land(x0, x1, z0, z1, h, skip=None):
            nx, nz = round((x1-x0)/h), round((z1-z0)/h); X, Zz = np.meshgrid(np.linspace(x0, x1, nx+1), np.linspace(z0, z1, nz+1)); x, z = X.ravel(), Zz.ravel(); y = height(x, z); c = s.ground_color(x, z); p = s.path_dist(x, z)+.05*np.sin(x*7)*np.sin(z*6); k = np.clip((.50-p)/.12, 0, 1)[:, None]; pc = C(t['path'])*(1+.07*np.sin(x*9)*np.sin(z*8.3))[:, None]; c = mix(c, pc, k)
            st = np.minimum(np.abs(x-stream(z))/SW+9*(z < -2.4), np.hypot((x-4.55)/1.15, (z+1.75)/.95)); b = np.clip((1.45-st)/.25, 0, 1)[:, None]; c = mix(c, mix(C(t['path']), C(t['edge']), .3), b*.9)
            v = np.stack([x, y, z], 1); fc = quads(nz+1, nx+1)[:, ::-1]; m = v[fc].mean(1)
            if skip: fc = fc[~skip(m[:, 0], m[:, 2])]
            n = normals(v, quads(nz+1, nx+1)[:, ::-1]); return Part(v, n, fc, v[:, [0, 2]], c, 'soil')
        house = lambda x, z: ((x > X0-.05) & (z > Z0-.05) & (((x < BX) & (z < BZ)) | ((x < KX) & (z < KZ)) | ((x < AX) & (z < AZ))))
        s.put(land(-7, 8, -7, 8, .2, house)); s.put(land(-22, 23, -22, 23, 1.0, lambda x, z: (x > -7) & (x < 8) & (z > -7) & (z < 8)))
        # Losas del camino
        g = np.random.default_rng(5); 
        for k in range(900):
            x, z = g.uniform(-2, 7), g.uniform(-1.4, 8)
            if s.path_dist(np.array([x]), np.array([z]))[0] > .30 or house(x, z) or abs(x-sx(z)) < SW+.42 or any(np.hypot(x-a, z-b) < .37 for a, b in getattr(s, 'slabs', [])): continue
            s.slabs = getattr(s, 'slabs', [])+[(x, z)]; s.put(ball(.19+.05*g.random(), .045, .15+.05*g.random(), c=mix(C(t['path']), C(t['rock']), .35+.3*g.random()), nu=9, nv=6, lump=.10, seed=k, layer='stone', p=2.6, solid=False), x, -.012, z, g.random()*3)
        s.waterfall(); s.bridge(sx(1.35), 1.35); A('bridge', sx(1.35), 0, 1.35); A('bridge_look', sx(4), 0, 4)
        # Terraza con macetas y farolillos
        for i in range(5): s.put(s.wood(1.55, .05, .3, .0, solid=False, jitter=.05), -.12, .0, -.72+i*.315)
        # Bancales de cultivo
        for i, (x, z) in enumerate(((2.35, 3.55), (2.35, 5.05), (.6-2.35, 5.65))): s.bed(x, z, i); A(f'garden_bed_{i+1}', x-(1.05 if i < 2 else -1.1), 0, z); A(f'garden_bed_{i+1}_look', x, 0, z)
        # Rincón de merienda: manta, cesta y té
        x, z = 1.75, 1.95; q = grid(1.5, 1.2, .15, lambda a, b: np.array([mix(C(f[0]), [1, 1, 1], .5*(((int((i+3)/.15) % 2)+(int((j+3)/.15) % 2))/2)) if True else 0 for i, j in zip(a, b)]), 'knit', y=.03, crisp=True, solid=False); q.v[:, 1] += .012*np.sin(q.v[:, 0]*6)*np.sin(q.v[:, 2]*5); s.put(q, x+.15, 0, z+.35, .5); s.put(s.basket(.17, ['#e8574f', '#f5c04a', '#9fc75a', '#ffffff']), x+.78, 0, z+.55)
        A('photo', 1.35, 0, 1.75); A('exit', .2, 0, .15); A('fountain', 3.25, 0, -.55); A('fountain_look', 4.5, 0, -1.7)
        # Árbol grande con banco, columpio y farol
        s.tree(-5.7, 5.9, 1.35, 0); s.bench(-2.35, 4.15, -.25-pi*0); A('bench', -2.15, 0, 3.35); A('bench_seat', -2.32, .43, 4.08); A('bench_seat_look', -2, 0, 3); s.post(-.85, 3.05); s.post(3.35, 2.45); s.post(5.75, 4.4)
        s.home_small(6.75, -.45); A('cottage', 6.35, 0, .75); A('cottage_look', 6.75, 0, -.45); s.chest(6.55, 2.35); A('chest', 5.85, 0, 1.75); A('chest_look', 6.55, 0, 2.35); s.sign(-.35, 6.25); s.mailbox(1.75, 6.45)
        # Valla con huecos, setos y matas de flores
        for a, b in (((-6.2, 3.6), (-6.2, 6.6)), ((-6.2, 6.6), (-.75, 7.1)), ((1.75, 7.1), (3.75, 7.0)), ((5.9, 6.9), (7.4, 6.4)), ((7.4, 6.4), (7.4, 3.2))): s.fence(a, b)
        for i in range(190):
            x, z = g.uniform(-6.4, 7.6), g.uniform(-6.8, 7.4)
            if house(x, z) or (x < KX+.35 and z < KZ+.55) or (x < AX+.5 and z < AZ+.35) or not s.clear(x, z, .34): continue
            s.taken.append((x, z, .3)); front = x+z > 7; r = .15+.1*g.random(); s.put(puff((0, r*.6, 0), (r*1.15, r*.85, r*1.1), int(260*r), [t['bush'], *t['leaf']][i % 4], .10, seed=i), x, 0, z)
            if i % 2: [s.put(flower(t['flowers'][(i//2) % 3], r=.06, seed=i), x+cos(a)*r*.7, r*1.25+.02*j, z+sin(a)*r*.7) for j, a in enumerate(g.random(5)*6.28)]
        s.special(); s.around(); s.sow(house)
    taken = []
    def clear(s, x, z, r):
        if s.path_dist(np.array([x]), np.array([z]))[0] < r+.28 or abs(x-float(stream(np.array(z)))) < SW+r*.7 and z > -2.6 or np.hypot((x-4.55)/1.15, (z+1.75)/.95) < 1.5: return False
        keep = [(2.35, 3.55, .95), (2.35, 5.05, .95), (-1.75, 5.65, .95), (1.75, 2.2, 1.25), (-2.35, 4.0, 1.0), (-3.7, 5.35, .6), (6.75, -.45, 1.0), (6.55, 2.35, .6), (5.95, 1.9, .5), (5.6, -3.9, 2.1), (.1, 0, 1.3), (1.35, 1.75, .8), (3.25, -.55, .7), (-.35, 6.25, .4), (1.75, 6.45, .4)]; return all(np.hypot(x-a, z-b) > r+q for a, b, q in keep+s.taken)
    def rock(s, r, seed, moss=True, c=None):
        t = s.t; p = ball(r, r*.82, r*.9, c=c or t['rock'], nu=16, nv=11, lump=.13, seed=seed, freq=3.2, layer='stone', p=2.7); m = C(t['moss']); return p.shade(lambda v, c0: mix(c0*(1+.1*np.sin(v[:, 1:2]*14/r*.4)), m, (np.clip((p.n[:, 1:2]-.45)*3, 0, 1)*(.85 if moss else 0))))
    def waterfall(s):
        t = s.t; g = np.random.default_rng(8)
        # Peñasco escalonado: cueva a la izquierda y salto de agua a la derecha
        for i, (x, y, z, r) in enumerate(((5.0, .5, -4.6, 1.15), (6.2, .55, -4.0, 1.05), (3.95, .3, -4.95, .8), (5.6, 1.25, -5.0, 1.0), (4.55, 1.15, -5.1, .82), (6.7, .3, -2.9, .7), (6.35, 1.3, -4.7, .75), (5.15, 1.9, -5.35, .72), (3.55, .15, -4.1, .42), (6.85, .2, -2.05, .42), (5.75, .15, -2.55, .36), (3.5, .1, -2.6, .33), (3.35, .1, -1.75, .26), (5.85, .1, -1.55, .27), (4.0, 1.75, -5.6, .6))): s.put(s.rock(r, i), x, y, z)
        zf = -3.35; xs = np.linspace(-.5, .5, 9); prof = [(-4.6, 2.05), (-4.1, 2.03), (-3.75, 1.95), (-3.5, 1.65), (-3.38, 1.2), (-3.32, .7), (-3.28, .2), (-3.26, -.12)]; P = np.array(prof); T_ = np.linspace(0, 7, 29); zz, yy = np.interp(T_, range(8), P[:, 0]), np.interp(T_, range(8), P[:, 1]); X, K = np.meshgrid(xs, np.arange(29)); v = np.stack([4.75+X*(1+.25*K/28), yy[K]+.03*np.cos(X*9), zz[K]+.05*np.cos(X*7)], -1).reshape(-1, 3); fl = np.concatenate([[0], np.cumsum(np.hypot(np.diff(zz), np.diff(yy)))]); fo = np.clip(np.abs(X)/.5, 0, 1)**4*.55+.35*(yy[K] < .2)+.25*(yy[K] < 1.9); s.water.append((v, normals(v, quads(29, 9)[:, ::-1]), quads(29, 9)[:, ::-1], np.stack([X.ravel(), -fl[K].ravel()], 1), np.stack([np.clip(fo, 0, 1).ravel(), np.ones(X.size)], 1)))
        for i, (x, y, z, r) in enumerate(((4.12, .85, -3.85, .52), (5.38, .85, -3.85, .5), (4.1, 1.55, -4.2, .42), (5.42, 1.6, -4.25, .42), (3.98, .3, -3.3, .5), (5.6, .3, -3.3, .5), (4.0, 1.05, -3.6, .44), (5.55, 1.05, -3.62, .44), (4.12, 1.75, -4.0, .36), (5.42, 1.78, -4.05, .36), (4.45, .0, -3.0, .2), (5.1, -.02, -2.95, .22))): s.put(s.rock(r, 30+i), x, y, z)
        # Poza y arroyo
        a = np.linspace(0, 2*pi, 33); R, B = np.meshgrid(np.linspace(0, 1, 9), a, indexing='ij'); v = np.stack([4.55+np.cos(B)*R*1.42, np.full(B.shape, -.1), -1.75+np.sin(B)*R*1.2-.25*(np.sin(B) < 0)*R], -1).reshape(-1, 3); near = np.exp(-(((v[:, 0]-4.75)/.55)**2+((v[:, 2]+2.95)/.4)**2)); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(9, 33), v[:, [0, 2]], np.stack([np.clip(R.ravel()**7*.6+near, 0, 1), np.zeros(R.size)], 1))); s.anchor('splash', 4.75, .02, -3.1)
        zs = np.linspace(-1.35, 22, 110); u = np.linspace(-1, 1, 7); U, Q = np.meshgrid(u, zs); v = np.stack([stream(Q)+U*(SW*.98), np.full(Q.shape, -.115), Q], -1).reshape(-1, 3); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(110, 7)[:, ::-1], np.stack([U.ravel()*SW, Q.ravel()], 1), np.stack([np.abs(U).ravel()**5*.7, np.full(U.size, .45)], 1)))
        for i in range(46):
            z = -1.2+i*.2+g.random()*.1; k = 1 if i % 2 else -1
            if abs(z-1.35) < .62: continue
            r = .09+.09*g.random(); s.put(s.rock(r, 50+i, moss=g.random() > .5), float(stream(np.array(z)))+k*(SW+.1+.08*g.random()), -.02, z)
        # Cueva con luz dentro
        cx, cz = 6.3, -2.75; arch = [(cos(q)*.55, sin(q)*.72, 0) for q in np.linspace(-.1, pi+.1, 11)]
        for i, (a, b, _) in enumerate(arch): s.put(s.rock(.2+.05*(i % 3), 90+i), 5.95+a*.9+.35, .18+b*1.15, -3.02+.06*(i % 2))
        s.put(ball(.52, .82, .12, c='#2b2430', nu=18, nv=12, layer='none'), 6.3, .32, -3.12); s.put(join([star(.07, '#ffe9a0', glow=.9).at(cos(i*2.1)*.24, .3+.13*i, .02) for i in range(4)]), 6.3, 0, -2.99).soft()
    def bridge(s, x, z):
        t = s.t; n = 11
        for i in range(n): k = (i-(n-1)/2)/((n-1)/2); s.put(s.wood(.165, .055, .95, .05+.1*(i % 2), jitter=.06, solid=False).turn(z=-k*.10), x+k*.92, .035+.055*(1-k*k), z)
        for q in (-1, 1):
            P = [(x+k*1.02, .52+.09*(1-k*k)-.02*np.cos(k*9), z+q*.5) for k in np.linspace(-1, 1, 9)]; s.put(tube(P, .024, '#e9d7ae', sides=7, layer='knit'))
            for k in (-1, -.34, .34, 1): s.put(tube([(0, -.12, 0), (0, .62, 0)], .05, t['dark'], sides=8, seg=1), x+k*1.02, .04*(1-k*k), z+q*.5); s.put(ball(.065, .05, c=t['trim'], nu=9, nv=6, layer='wood'), x+k*1.02, .64+.04*(1-k*k), z+q*.5)
        s.bridge_at = (x, z)
    def bed(s, x, z, i):
        t = s.t; p = [s.wood(1.5, .26, .09, .12, sub=.4).at(0, .12, k*.52) for k in (-1, 1)] + [s.wood(.09, .26, 1.05, .12).at(k*.72, .12) for k in (-1, 1)] + [tube([(a, 0, b), (a, .32, b)], .05, t['dark'], sides=7, seg=1) for a in (-.72, .72) for b in (-.52, .52)]
        so = grid(1.4, 1.0, .1, lambda a, b: np.array([mix(C('#7a5238'), C('#a5744d'), .5+.5*np.cos(q*2*pi/.33)) for q in b]), 'soil', y=.17); so.v[:, 1] += .03*np.cos(so.v[:, 2]*2*pi/.33); p.append(so)
        for a in range(4):
            for b in range(3):
                X, Q = -.51+a*.34, -.33+b*.33
                if i == 0: p += [ball(.07, .1, .07, c='#ff8b3d', nu=10, nv=7, layer='none').at(X, .2, Q)] + [s.frond(.2, .045, t['leaf'][k % 3], .5, 5).turn(y=k*1.26).at(X, .28, Q) for k in range(5)]
                elif i == 1: p += [s.frond(.2, .10, mix(C('#a9d86f'), [1, 1, .8], .15*(k % 2)), .9, 5).turn(y=k*.9+a).at(X, .19, Q) for k in range(7)] + [ball(.07, .06, c='#d5efa0', nu=9, nv=6, layer='none').at(X, .24, Q)]
                else: p += [tube([(X, .15, Q), (X+.01, .45, Q)], .012, '#6d9a4c', sides=5, layer='none'), puff((X, .36, Q), (.1, .14, .1), 20, t['leaf'][1], .08, seed=a*3+b)] + [ball(.042, c=['#e8433f', '#ff7a5c', '#e8433f'][k], nu=9, nv=6, layer='none').at(X+cos(k*2.1)*.1, .33+.06*k, Q+sin(k*2.1)*.1) for k in range(3)]
        q = join(p); s.put(q, x, 0, z)
    def trunk(s, h, r, c=None, bend=.15, roots=True):
        t = s.t; c = c or t['dark']; p = [tube([(0, -.1, 0), (bend*.4, h*.35, 0), (bend, h*.7, bend*.3), (bend*.8, h, 0)], [r*1.35, r*.95, r*.8, r*.6], c, sides=12)]
        if roots: p += [tube([(cos(a)*r*.6, .25*r/.2, sin(a)*r*.6), (cos(a)*r*1.5, .07, sin(a)*r*1.5), (cos(a)*r*2.3, -.06, sin(a)*r*2.3)], [r*.5, r*.36, r*.12], c, sides=7) for a in np.arange(5)*1.256+.3]
        return join(p)
    def tree(s, x, z, k=1., seed=0, small=False):
        t = s.t; kind = t['tree']; L = t['leaf']; p = []; q = (.42 if small else 2); N = lambda n: int(n*q); tops = [(0, 2.35, 0, .85), (.62, 2.0, .25, .62), (-.6, 1.98, .2, .66), (.12, 2.0, -.6, .66), (-.15, 2.75, .05, .58), (.2, 1.85, .62, .55)]
        if kind in ('oak', 'maple', 'blossom', 'cotton', 'star'):
            p = [s.trunk(1.9, .17, {'star': '#5d5288', 'cotton': '#d9a9a0'}.get(kind))]; 
            if not small: p += [tube([(.08, 1.1, 0), (.4, 1.5, .2), (.62, 1.9, .25)], [.08, .06, .04], t['dark'], sides=7), tube([(.06, 1.2, 0), (-.3, 1.6, .15), (-.55, 1.9, .2)], [.08, .06, .04], t['dark'], sides=7)]
            for i, (a, y, b, r) in enumerate(tops if not small else tops[:4]): p.append(puff((a, y, b), (r, r*.82, r), N(330*r/.6), L[(i+seed) % 3], .15 if not small else .25, seed=seed*9+i, sway=.5))
            g = np.random.default_rng(seed); n = 0 if small else 34
            for i in range(n):
                a, y, b, r = tops[i % 6]; d = g.normal(size=3); d[1] = abs(d[1])*.6; d /= np.linalg.norm(d); o = V(a, y, b)+d*V(r, r*.82, r)*1.02
                if kind == 'blossom': p.append(flower(['#ffc3d4', '#ffffff', '#ff9fbc'][i % 3], r=.10).turn(x=d[2], z=-d[0]).at(*o))
                elif kind == 'star' and i % 2: p.append(star(.075, '#ffe89a', glow=.8).turn(y=g.random()*3).at(*o))
                elif kind == 'oak' and i % 3 == 0: p.append(ball(.05, .065, c='#e9b04f', nu=8, nv=5, layer='none').at(*o))
        elif kind == 'palm':
            p = [tube([(0, -.1, 0), (.1, .7, 0), (.32, 1.5, 0), (.62, 2.25, 0)], [.17, .13, .115, .1], '#c79a68', sides=10)] + [lathe([(.15, 0), (.17, .05), (.12, .08)], '#b5875a', 10, 'wood').at(.1*(i/3)**1.4*.9, .2+i*.2) for i in range(9)]
            p += [s.frond(1.45, .22, L[i % 3], .95, 9).turn(y=i*2*pi/9+.2).at(.62, 2.2) for i in range(9)] + [s.frond(1.0, .17, L[(i+1) % 3], .55, 7).turn(y=i*2*pi/6+.5).at(.62, 2.28) for i in range(6)] + [ball(.12, c='#a9713f', nu=10, nv=7, layer='wood').at(.62+cos(a)*.15, 2.1, sin(a)*.15) for a in (0, 2.1, 4.2)]
        elif kind == 'pine':
            p = [s.trunk(.8, .13, bend=.02)]
            for i, (y, r) in enumerate(((.75, .95), (1.25, .78), (1.72, .6), (2.15, .42), (2.52, .24))):
                p.append(lathe([(r*.95, 0), (r*1.0, .06), (r*.55, .34), (.03, .72)], L[i % 3], 16 if not small else 9, 'none', wave=.0).at(0, y)); p.append(leaves((0, y+.18, 0), (r*.95, .24, r*.95), N(230*r), L[i % 3], .17, seed=i+seed, tip='#ffffff', sway=.25)); p.append(lathe([(r*.72, .23), (r*.6, .36), (.05, .74), (0, .76)], '#fbfdff', 16 if not small else 9, 'none', wave=.12, waves=6).at(0, y+.02))
            if not small: p += [ball(.055, c=['#e8475a', '#f7c65c', '#ffffff'][i % 3], nu=8, nv=6, layer='none', glow=.5*(i % 3 == 1)).at(cos(i*2.4)*(.92-.17*(i//4)), .85+.42*(i//4), sin(i*2.4)*(.92-.17*(i//4))) for i in range(18)] + [star(.17, '#ffe28a', glow=.9).turn(y=pi/4).at(0, 3.3)]
        elif kind == 'cactus':
            rib = lambda r, h, c: lathe([(r*.85, 0), (r, h*.2), (r, h*.75), (r*.75, h*.93), (0, h)], c, 40 if not small else 20, 'none', wave=.0).shade(lambda v, c0: c0*(1+.13*np.cos(np.arctan2(v[:, 2], v[:, 0])*10))[:, None]); p = [rib(.36, 2.1, L[0])]
            for a, y, h, k2 in ((1, .75, 1.0, .2), (-1, 1.05, .75, -.1)): p += [tube([(0, y, 0), (a*.45, y+.02, k2), (a*.62, y+.2, k2)], [.17, .18, .19], L[0], sides=12, layer='none'), rib(.2, h, L[1]).at(a*.62, y+.15, k2)]
            p += [flower('#ff7f9b', r=.13).at(0, 2.08), flower('#ffd36a', r=.10).at(.62, .75+.15+.98, .2), flower('#ff7f9b', r=.09).at(-.62, 1.05+.15+.73, -.1)]
        o = join(p).size(k); r = .3*k; o.solid[:] = False; s.put(o, x, 0, z)
        if not small: s.put(tube([(0, 0, 0), (0, .5, 0)], .28*k, t['dark'], sides=8, seg=1), x, 0, z); s.put(join([lathe([(.09, 0), (.13, .08), (.13, .17), (.07, .26)], '#fff1cf', 12, 'none', glow=.85), lathe([(.08, .24), (.1, .26), (.02, .33)], t['trim'], 10, 'wood'), tube([(0, .32, 0), (0, .75, 0)], .01, t['trim'], sides=5)]).soft(), x+.85*k, 1.15*k, z-.35); s.lamps.append((x+.85*k, 1.2*k, z-.35, .9))
    def bench(s, x, z, yaw):
        t = s.t; p = [s.wood(1.25, .06, .14, .0, r=.03).at(0, .38, -.14+i*.155) for i in range(3)] + [s.wood(1.25, .13, .05, .0, r=.025).turn(x=.18).at(0, .62+i*.18, -.27-.03*i) for i in range(2)] + [tube([(k*.52, 0, .18), (k*.52, .36, .16), (k*.52, .37, -.2), (k*.52, .9, -.34)], .04, t['dark'], sides=8) for k in (-1, 1)] + [tube([(k*.52, 0, -.22), (k*.52, .37, -.2)], .04, t['dark'], sides=8, seg=1) for k in (-1, 1)] + [s.cushion(.36, .32, .14, t['fabric'][0], 1).turn(x=.2).at(-.36, .58, -.17), s.cushion(.34, .3, .14, t['fabric'][3], 2).turn(x=.2).at(.02, .57, -.16)]; s.put(join(p).turn(yaw+.35), x, 0, z)
    def post(s, x, z):
        t = s.t; g = '#fff0c4'; s.put(join([tube([(0, -.05, 0), (0, 1.25, 0), (.04, 1.45, .0), (.2, 1.5, 0), (.28, 1.42, 0)], [.055, .042, .035, .03, .025], t['dark'], sides=8), lathe([(.13, -.05), (.1, .02), (.05, .06)], t['rock'], 12, 'stone'), lathe([(.07, 0), (.115, .06), (.115, .19), (.06, .25)], g, 12, 'none', glow=.95).at(.28, 1.1), lathe([(.14, .22), (.13, .25), (.03, .36)], t['trim'], 12, 'wood').at(.28, 1.1), lathe([(.05, -.03), (.1, 0), (.08, .02)], t['trim'], 12, 'wood').at(.28, 1.1)]).turn(-.8), x, 0, z); s.lamps.append((x+.2, 1.2, z+.2, .95))
    def fence(s, a, b):
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b-a); n = max(1, round(L/.3)); d = (b-a)/L; yaw = -np.arctan2(d[1], d[0]); t = s.t; c = mix(C(t['wood']), [1, 1, .95], .55); p = []
        for i in range(n+1): h = .5+.05*np.sin(i*1.9); p.append(box(.15, h, .045, .03, c, 'wood', jitter=.04).at(-L/2+i*L/n, h/2)); p.append(ball(.075, .07, .022, c=c, nu=8, nv=5, layer='wood').at(-L/2+i*L/n, h))
        p += [box(L, .06, .035, .012, c*.95, 'wood', sub=.6).at(0, y, -.035) for y in (.16, .36)]; m = (a+b)/2; s.put(join(p).turn(yaw), m[0], 0, m[1])
    def home_small(s, x, z):
        """Casita de seta (o su equivalente en cada hogar)."""
        t = s.t; cap = {'mistwood': '#e0533f', 'dewmeadow': '#ffb84d', 'pearlcove': '#ff9d8c', 'starlitgrove': '#7a6bd0', 'cloudisles': '#ffb3c7', 'amberwood': '#c9562f', 'snowlantern': '#c9404c', 'crystaloasis': '#3fa9a4'}[s.name]; w = mix(C(t['wall']), [1, .97, .9], .4)
        body = lathe([(.52, -.05), (.5, .2), (.43, .6), (.40, .95), (.46, 1.12)], w, 24, 'brush'); cp = lathe([(.40, 1.0), (.8, .98), (1.02, 1.02), (1.06, 1.12), (.95, 1.42), (.66, 1.75), (.3, 1.93), (0, 1.97)], cap, 30, 'none'); p = [body, cp]; g = np.random.default_rng(4)
        for i in range(13): a, h = i*2.4, .12+.8*(i/13); r = np.interp(h, [0, .35, .7, 1], [1.03, .9, .6, .1]); y = np.interp(h, [0, .35, .7, 1], [1.16, 1.48, 1.8, 1.96]); q = ball(.12-.04*h, .035, .11-.04*h, c='#fffaf0', nu=12, nv=6, layer='none'); q.turn(z=-(1-h)*1.05).turn(y=-a); p.append(q.at(cos(a)*r, y+.01, sin(a)*r))
        dz = .47; door = [box(.34, .56, .06, .06, t['trim'], 'wood', seg=2).at(0, .27, dz), ball(.17, .15, .03, c=t['trim'], nu=16, nv=8, layer='wood').at(0, .55, dz), ball(.022, c=t['fabric'][3], nu=7, nv=5).at(.1, .28, dz+.04), box(.46, .08, .3, .03, t['rock'], 'stone').at(0, .02, dz+.17), ball(.11, .11, .02, c='#ffe3a0', nu=16, nv=8, layer='none', glow=.9).at(.0, .84, .43), tube([(cos(k)*.12, .84+sin(k)*.12, .445) for k in np.linspace(0, 2*pi, 17)], .02, t['trim'], sides=6, seg=1, caps=False)]
        p.append(join(door).turn(-.62)); p.append(join([lathe([(.09, 0), (.08, .35), (.11, .36), (.1, .42)], t['rock'], 12, 'stone').at(-.45, 1.6, -.2)])); q = join(p).size(.88).turn(.55); s.put(q, x, 0, z); s.lamps.append((x-.1, .9, z+.8, .7))
    def chest(s, x, z):
        t = s.t; g = '#f0c05a'; p = [s.wood(.62, .3, .4, .1, sub=.3).at(0, .15)] + [box(.05, .32, .42, .015, g, 'none').at(k*.22, .16) for k in (-1, 1)] + [box(.12, .12, .03, .02, g, 'none').at(0, .26, .21)]
        lid = lathe([(.0, -.31), (.21, -.31), (.21, .31), (0, .31)], mix(C(t['wood']), C(t['dark']), .1), 20, 'wood').turn(z=pi/2); lid = lid.size(1, .85, 1); lid.v[:, 1] = np.maximum(lid.v[:, 1], -.02); p.append(lid.turn(x=-.95).at(0, .40, -.24)); r = np.random.default_rng(2)
        p += [ball(.045, .016, .045, c='#ffd65c', nu=9, nv=5, layer='none').turn(x=r.random(), z=r.random()).at(r.uniform(-.23, .23), .31+.05*r.random(), r.uniform(-.13, .13)) for _ in range(26)] + [ball(.05, .06, c=c, nu=6, nv=4, layer='none', glow=.12).at(a, .37, b) for c, a, b in (('#6fd2f0', -.1, .05), ('#c08cf0', .12, .02), ('#ff8fa8', .02, -.06))]; s.put(join(p).turn(.7), x, 0, z)
    def sign(s, x, z):
        t = s.t; s.put(join([tube([(0, -.05, 0), (.01, .8, 0)], .045, t['dark'], sides=8, seg=2), s.wood(.62, .2, .05, -.1, r=.03).turn(z=.06).at(.08, .68, .04), s.wood(.52, .17, .05, 0, r=.03).turn(z=-.07).at(-.06, .44, .04), s.motif(.06).at(.2, .69, .075), s.motif(.05).at(-.16, .44, .075)]).turn(.75), x, 0, z)
    def mailbox(s, x, z):
        t = s.t; c = t['fabric'][0]; s.put(join([tube([(0, -.05, 0), (0, .55, 0)], .04, t['dark'], sides=8, seg=1), box(.24, .2, .36, .09, c, 'none', seg=2).at(0, .66), box(.02, .16, .05, .01, t['fabric'][3], 'none').at(.13, .72, .02), star(.045, '#fff3cf').at(0, .67, .185)]).turn(.75), x, 0, z)
    def special(s):
        """Lo que solo tiene este hogar."""
        t = s.t; n = s.name; g = np.random.default_rng(21); free = lambda r: next(((x, z) for x, z in ((g.uniform(-6, 7.2), g.uniform(-1, 7)) for _ in range(400)) if s.clear(x, z, r) and not (x < AX+.6 and z < AZ+.5)), None)
        def spread(k, r, make):
            for i in range(k):
                q = free(r)
                if q: s.taken.append((*q, r)); s.put(make(i), q[0], 0, q[1])
        shroom = lambda c, h, gl=0: join([lathe([(h*.16, 0), (h*.12, h*.5), (h*.14, h*.8)], '#fff3e0', 10, 'none'), lathe([(h*.12, h*.72), (h*.42, h*.70), (h*.45, h*.78), (h*.3, h*1.02), (0, h*1.12)], c, 16, 'none', glow=gl)])
        if n in ('mistwood', 'starlitgrove', 'amberwood'): spread(9, .2, lambda i: join([shroom([t['fabric'][0], '#8fe0d0', '#f3d28a'][i % 3] if n != 'amberwood' else ['#c9562f', '#e8a24a'][i % 2], .2+.12*(i % 3), .55 if (n != 'amberwood' and i % 3 == 1) else 0), shroom(t['fabric'][3], .13).at(.14, 0, .07)]))
        if n == 'pearlcove': spread(8, .22, lambda i: s.coral(['#ff8f86', '#ffb58a', '#f7a3c4'][i % 3], .34+.1*(i % 2), i)); spread(7, .16, lambda i: s.seashell(['#ffd9c9', '#ffe9b8', '#d9ecff'][i % 3], .13)); spread(5, .14, lambda i: star(.13, ['#ff9d6e', '#ffcf6e'][i % 2], .22).turn(x=-pi/2).turn(y=i).at(0, .03))
        if n == 'starlitgrove': spread(8, .22, lambda i: s.crystal(['#a9b8ff', '#d6a9ff', '#9fe6ff'][i % 3], .34, i, .35))
        if n == 'crystaloasis': spread(10, .24, lambda i: s.crystal(['#7fe0d8', '#ffa9bd', '#ffd58a'][i % 3], .36+.1*(i % 2), i, .22)); spread(5, .2, lambda i: join([ball(.15, .14, c=t['leaf'][i % 3], nu=20, nv=10, layer='none').shade(lambda v, c: c*(1+.14*np.cos(np.arctan2(v[:, 2], v[:, 0])*9))[:, None]).at(0, .12), flower(t['flowers'][i % 3], r=.07).at(0, .25)]))
        if n == 'cloudisles': spread(9, .3, lambda i: s.cloud(.24+.06*(i % 3), i).soft())
        if n == 'amberwood': spread(6, .22, lambda i: s.pumpkin(.15+.05*(i % 3)))
        if n == 'dewmeadow': spread(5, .22, lambda i: join([flower('#ffcf3f', '#7a4b2a', r=.2, petals=11, stem=.75+.12*(i % 3)).at(0, 0), s.frond(.3, .1, t['leaf'][0]).at(0, .25), s.frond(.3, .1, t['leaf'][1]).turn(y=3).at(0, .4)]))
        if n == 'snowlantern': spread(6, .22, lambda i: s.gift(t['fabric'][(i*2) % 4], t['fabric'][1] if i % 2 else t['fabric'][3], .2+.05*(i % 2))); q = (3.05, .75); s.put(s.snowman(), -3.1, 0, 3.55); 
    def coral(s, c, h, seed):
        g = np.random.default_rng(seed); p = []
        for i in range(7): a = i*.9; l = h*(.6+.5*g.random()); p.append(tube([(0, -.02, 0), (cos(a)*l*.2, l*.5, sin(a)*l*.2), (cos(a)*l*.5, l, sin(a)*l*.5)], [.05, .042, .035], C(c)*(.95+.1*g.random()), sides=8, layer='none')); p.append(tube([(cos(a)*l*.25, l*.55, sin(a)*l*.25), (cos(a+.9)*l*.55, l*.85, sin(a+.9)*l*.55)], [.036, .03], mix(C(c), [1, 1, 1], .2), sides=7, layer='none'))
        return join(p)
    def seashell(s, c, r): p = ball(r, r*.55, r*.95, c=c, nu=28, nv=9, layer='none', half=True); return p.shade(lambda v, k: k*(1-.13*(np.cos(np.arctan2(v[:, 0], v[:, 2]+r)*16) > .2))[:, None]).soft()
    def crystal(s, c, h, seed, glow):
        g = np.random.default_rng(seed); p = []
        for i in range(5):
            l, r, a = h*(1.15 if i == 0 else .5+.35*g.random()), .075 if i == 0 else .05, i*1.3; q = lathe([(r*.7, -.03), (r, l*.25), (r*.95, l*.7), (0, l)], c, 6, 'none', glow=glow); v = q.v; b = Part(v[q.f].reshape(-1, 3), np.repeat(np.cross(v[q.f[:, 1]]-v[q.f[:, 0]], v[q.f[:, 2]]-v[q.f[:, 0]])+1e-9, 3, 0), np.arange(len(q.f)*3).reshape(-1, 3), np.zeros((len(q.f)*3, 2)), np.repeat(C(c)*(1+.18*(g.random((len(q.f), 1))-.3)), 3, 0), 'none', glow=glow); b.n /= np.maximum(np.linalg.norm(b.n, axis=1, keepdims=True), 1e-9); b.c = np.clip(b.c, 0, 1); p.append(b.turn(z=0 if i == 0 else .45).turn(y=a))
        return join(p)
    def cloud(s, r, seed): g = np.random.default_rng(seed); return join([ball(r*q, r*q*.8, r*q, c='#ffffff', nu=16, nv=10, layer='none').at(a*r, r*q*.62, b*r) for a, b, q in ((0, 0, 1), (.85, .1, .7), (-.85, .05, .72), (.35, .45, .6), (-.4, -.4, .65))]).shade(lambda v, c: mix(C(s.t['ground'][2]), c, np.clip(v[:, 1:2]/r*.8+.35, 0, 1)))
    def pumpkin(s, r): p = ball(r, r*.78, c='#ef8a3a', nu=32, nv=10, layer='none').shade(lambda v, c: c*(1+.13*np.cos(np.arctan2(v[:, 2], v[:, 0])*9))[:, None]).at(0, r*.7); return p+tube([(0, r*1.35, 0), (.02, r*1.75, 0), (r*.3, r*1.9, 0)], r*.11, '#7a8a3f', sides=6, layer='none')
    def gift(s, c, rib, h): return join([box(h*1.2, h, h*1.2, .03, c, 'brush').at(0, h/2), box(h*1.24, h*1.02, h*.2, .02, rib, 'none').at(0, h/2), box(h*.2, h*1.02, h*1.24, .02, rib, 'none').at(0, h/2)] + [ball(h*.24, h*.1, h*.12, c=rib, nu=10, nv=6, layer='none').turn(z=k*.5).at(k*h*.2, h*1.12) for k in (-1, 1)])
    def snowman(s): f = s.t['fabric']; return join([ball(.36, .33, c='#ffffff', nu=20, nv=13, layer='none').at(0, .28), ball(.26, .25, c='#ffffff', nu=20, nv=13, layer='none').at(0, .74), tube([(cos(a)*.21, .56+.01*sin(3*a), sin(a)*.21) for a in np.linspace(0, 2*pi, 15)], .055, f[0], sides=8, seg=1, layer='knit', caps=False), tube([(.1, .55, .2), (.16, .4, .3), (.17, .28, .33)], .045, f[0], sides=7, layer='knit'), lathe([(.02, .16), (.035, 0)], '#ff9340', 8, 'none').turn(x=pi/2).at(0, .74, .25), lathe([(.26, 0), (.27, .03), (.17, .04), (.16, .22), (0, .23)], '#4a3f4f', 18, 'none').at(0, .92)] + [ball(.028, c='#2a1a18', nu=8, nv=5).at(k*.09, .8, .23) for k in (-1, 1)] + [ball(.026, c='#2a1a18', nu=8, nv=5).at(0, .22+i*.13, .355-.02*i*i) for i in range(3)]).turn(.75)
    def around(s):
        """Alrededores: arboleda, dunas, nubes o mar que se funden con el horizonte."""
        t = s.t; g = np.random.default_rng(17); far = t['far']; n = 0; placed = []
        if far == 'sea':
            X, Zz = np.meshgrid(np.linspace(-24, 26, 51), np.linspace(-24, 26, 51)); v = np.stack([X.ravel(), np.full(X.size, -.2), Zz.ravel()], 1); fc = quads(51, 51)[:, ::-1]; m = v[fc].mean(1); r = np.hypot(v[:, 0]-.6, v[:, 2]-.6); fc = fc[np.hypot(m[:, 0]-.6, m[:, 2]-.6) > 7.2]; edge = r-9.0+.5*np.sin(np.arctan2(v[:, 2], v[:, 0])*5); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), fc, v[:, [0, 2]], np.stack([np.clip(1-np.abs(edge-.5)/1.3, 0, 1)*.95, np.zeros(len(v))], 1)))
        for i in range(900 if far != 'cloud' else 0): pass
        if far == 'cloud':
            for i in range(46): a = i*2.4; r = 10.2+.14*i; s.put(s.cloud(.95+.7*g.random(), i).soft(), .6+cos(a)*r, -1.3+.02*i*(cos(a)+sin(a) < .3), .6+sin(a)*r)
        for i in range(900):
            a, r = g.uniform(0, 2*pi), g.uniform(8.6, 15.5 if far not in ('sea', 'cloud') else 9.0); x, z = .6+cos(a)*r, .6+sin(a)*r
            if x+z > 6.5 or n >= 26 or abs(x-float(stream(np.array(z)))) < 1.7 and z > 0 or any(np.hypot(x-p, z-q) < 1.75 for p, q in placed) or (x > -7.4 and x < 8.2 and z > -7.6 and z < 8): continue
            placed.append((x, z)); n += 1; k = .85+.5*g.random(); y = float(np.clip((r-8.6)/7, 0, 1)**1.6*1.2); 
            if far == 'cloud' and i % 3: s.put(s.cloud(.7+.4*g.random(), i).soft(), x, y-.1, z)
            elif far == 'sea' and i % 3: s.put(s.rock(.4+.3*g.random(), i, False), x, y-.1, z)
            elif far == 'dune' and i % 3: s.put(s.rock(.5+.4*g.random(), i, False), x, y-.2, z)
            else: s.tree(x, z, k, i % 7, small=True); s.parts[-1].at(0, y-.05, 0)
    def sow(s, house):
        """Hierba y florecillas: el navegador repite un manojo modelo miles de veces."""
        t = s.t; g = np.random.default_rng(9); pts = []; keep = [(2.35, 3.55, .85, .62), (2.35, 5.05, .85, .62), (-1.75, 5.65, .85, .62)]
        dens = {'pearlcove': 700, 'cloudisles': 900, 'snowlantern': 260, 'crystaloasis': 600}.get(s.name, 3600)
        while len(pts) < dens:
            x, z = g.uniform(-9, 10), g.uniform(-9, 10); st = min(abs(x-float(stream(np.array(z)))) if z > -2.4 else 9, np.hypot((x-4.55)/1.15, (z+1.75)/.95)*SW)
            if house(x, z) or st < SW+.13 or s.path_dist(np.array([x]), np.array([z]))[0] < .44 or any(abs(x-a) < w and abs(z-b) < d for a, b, w, d in keep) or (-1.05 < x < .75 and -1 < z < .75) or (abs(x-1.9) < .75 and abs(z-2.3) < .65) or (X0-.25 < x < KX+.2 and Z0-.25 < z < KZ+.35) or (X0-.25 < x < AX+.35 and Z0-.25 < z < AZ+.2): continue
            pts.append((x, z))
        p = np.array(pts); c = s.ground_color(p[:, 0], p[:, 1]); c = mix(c, C(t['leaf'][1]), .35)*(1+.2*(g.random((len(p), 1))-.4)); s.scatter['tuft'] = (np.stack([p[:, 0], np.full(len(p), -.03), p[:, 1]], 1), np.stack([g.random(len(p))*6.28, .7+.7*g.random(len(p))], 1), np.clip(c, 0, 1))
        k = g.permutation(len(p))[:260 if dens > 2000 else 150]; q = p[k]+.05; s.scatter['bloom'] = (np.stack([q[:, 0], np.full(len(q), -.03), q[:, 1]], 1), np.stack([g.random(len(q))*6.28, .7+.6*g.random(len(q))], 1), np.array([C(t['flowers'][i % 3]) for i in range(len(q))]))

    # ---------- Cierre ----------
    def build(s): s.taken = []; s.shell(); s.bedroom(); s.kitchen(); s.bathroom(); s.garden()
    def bake(s, m):
        """Sombra de rincón y luz de los farolillos, calculadas con rayos y guardadas en los vértices."""
        N = len(m.v); sc = rs.EmbreeScene(); TriangleMesh(sc, m.v[m.f].astype('f4')); g = np.random.default_rng(1); near = (np.abs(m.v[:, 0]) < 9) & (np.abs(m.v[:, 2]) < 9.5); ao = np.zeros(N); K = 40; o = (m.v+m.n*.012)
        for i in range(K):
            d = g.normal(size=(N, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d = d+m.n*1.02; d /= np.linalg.norm(d, axis=1, keepdims=True); h = sc.run(o.astype('f4'), d.astype('f4'), query='DISTANCE', dists=np.full(N, 1.7, 'f4')); ao += np.where(h < 1.69, np.clip(h/1.7, 0, 1)**.7*.75, 1)
        ao = ao/K; lamp = np.zeros(N)
        for x, y, z, k in s.lamps:
            for j in range(5):
                q = V(x, y, z)+g.normal(size=3)*.09; e = q-o; r = np.linalg.norm(e, axis=1); e /= r[:, None]; c = np.clip((m.n*e).sum(1)*.75+.25, 0, 1)*k/(.55+r*r)*np.clip(1-r/6.5, 0, 1); i = np.where((c > .004) & near)[0]
                h = sc.run(o[i].astype('f4'), e[i].astype('f4'), query='DISTANCE', dists=(r[i]-.22).clip(.01).astype('f4')); lamp[i] += np.where(h < r[i]-.24, 0, c[i])/5
        m.d[:, 3] = np.clip(lamp*.8, 0, 1); return np.clip(ao, 0, 1)
    def walk(s, m):
        cell = .1; x0, z0, cols, rows = -6.4, -5.6, 140, 130; bad = np.zeros((rows, cols), bool); f = m.f[m.solid]; v = m.v; lo, hi = v[f][:, :, 1].min(1), v[f][:, :, 1].max(1); t = v[f[(hi > .13) & (lo < 1.25)]]; a = t[:, 1]-t[:, 0]; b = t[:, 2]-t[:, 0]; n = np.clip((np.linalg.norm(np.cross(a, b), axis=1)*220).astype(int)+3, 3, 4000); i = np.repeat(np.arange(len(t)), n); u = rng.random((len(i), 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1-u, u); p = t[i, 0]+a[i]*u[:, :1]+b[i]*u[:, 1:]; p = p[(p[:, 1] > .13) & (p[:, 1] < 1.25)]
        c, r = ((p[:, 0]-x0)/cell).astype(int), ((p[:, 2]-z0)/cell).astype(int); k = (c >= 0) & (c < cols) & (r >= 0) & (r < rows); bad[r[k], c[k]] = True; X, Z = np.meshgrid(x0+cell*(np.arange(cols)+.5), z0+cell*(np.arange(rows)+.5)); wet = (np.abs(X-stream(Z)) < SW+.12) & (Z > -2.6) | (np.hypot((X-4.55)/1.15, (Z+1.75)/.95) < 1.28); bx, bz = s.bridge_at; wet &= ~((np.abs(Z-bz) < .47) & (np.abs(X-bx) < 1.4)); free = ~bad & ~wet & (X > X0+.05) & (Z > Z0+.05) & (X < 7.3) & (Z < 6.9); free[:, :1] = free[:, -1:] = False; return {'x0': x0, 'z0': z0, 'cell': cell, 'cols': cols, 'free': ''.join('1' if q else '0' for q in free.ravel())}
    def export(s):
        m = join(s.parts); ao = s.bake(m); g = GLB(); top = g.node('world', extras={'ground': s.walk(m), 'sky': s.t['sky'], 'lamps': [[round(float(q), 3) for q in l] for l in s.lamps], 'foam': s.t['water'], 'bridge': [round(float(q), 3) for q in s.bridge_at], 'far': s.t['far']}); 
        # Se trocea en zonas para que el navegador no dibuje lo que no se ve.
        axis = np.argmax(np.abs(m.g), 1); lay = np.round(m.d[:, 0]*8); m.d[:, 0] = (lay*3+axis)/32
        key = np.column_stack([np.round(m.v*2500), np.round(m.n*24), np.round(m.c*255), np.round(m.d*[32, 63, 31, 0])]).astype(np.int32); key = np.ascontiguousarray(key).view(np.dtype((np.void, key.shape[1]*4))).ravel(); _, one, inv = np.unique(key, return_index=True, return_inverse=True); f0 = one[inv.ravel()][m.f]
        ce = m.v[m.f].mean(1); far = (np.abs(ce[:, 0]-.5) > 7.6) | (np.abs(ce[:, 2]-.5) > 7.6); zone = np.where(far, np.where(ce[:, 0] > ce[:, 2], 21, 20), np.clip((ce[:, 0]+5.4)//4.4, 0, 2)+np.clip((ce[:, 2]+5.4)//4.4, 0, 2)*3).astype(int); tri = nv = 0
        def cut(f):      # como mucho 65 535 vértices por malla: índices de 16 bits
            u = np.unique(f); 
            if len(u) < 65535: return [f]
            c = m.v[f].mean(1); h = c[:, 0]+c[:, 2]; k = h < np.median(h); return cut(f[k])+cut(f[~k])
        for q in np.unique(zone):
            for i, f in enumerate(cut(f0[zone == q])):
                u, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; tri += len(f); nv += len(u); g.node(f'zone_{q}_{i}', top, s=[SPAN]*3, mesh=g.mesh(f'zone_{q}_{i}', 'Toy', m.v[u], m.n[u], f, color=np.column_stack([m.c[u], ao[u]]), detail=m.d[u], span=SPAN))
        w = [np.concatenate([x[i] for x in s.water]) for i in (0, 1, 3, 4)]; k = 0; F = []
        for x in s.water: F.append(x[2]+k); k += len(x[0])
        g.node('water', top, mesh=g.mesh('water', 'Water', w[0], w[1], np.concatenate(F), color=np.column_stack([np.tile(C(s.t['water']), (len(w[0]), 1)), np.ones(len(w[0]))]), uv=w[2], detail=np.column_stack([w[3], np.zeros((len(w[0]), 2))])))
        for name, (p, q, c) in s.scatter.items(): g.node('scatter_'+name, top, mesh=g.mesh('scatter_'+name, 'Scatter', p, np.tile([0, 1, 0], (len(p), 1)), np.arange(len(p)//3*3).reshape(-1, 3), color=np.column_stack([c, np.ones(len(c))]), uv=q))
        meal = join([ball(.085, .06, .08, c='#e9a24f', nu=14, nv=8, lump=.12, layer='none').at(-.02, .03), ball(.04, c='#e8574f', nu=10, nv=7, layer='none').at(.05, .06, .03), ball(.035, c='#9fc75a', nu=10, nv=7, layer='none').at(.02, .08, -.04), ball(.03, c='#ffe08a', nu=10, nv=7, layer='none').at(-.05, .08, .04)]); s.mover('meal', meal, *s.anchors['plate'])
        for name, p, at in s.movers: g.node('mover_'+name, top, t=at, s=[SPAN]*3, mesh=g.mesh('mover_'+name, 'Toy', p.v, p.n, p.f, color=np.column_stack([p.c, np.ones(len(p.v))]), detail=np.column_stack([(np.round(p.d[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32, p.d[:, 1:]]), span=SPAN))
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
