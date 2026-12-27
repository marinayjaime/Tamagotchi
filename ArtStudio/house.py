"""La casa de muñecas, vista de frente: dormitorio y baño al fondo, salón y cocina delante. Muebles gordos, redondos y con personalidad."""
from kit import *
X0, X1, Z0, ZM, Z1, XB, H, LEAN = -3.9, 3.9, -5.4, -2.1, 1.2, .72, 2.5, .26      # los muros laterales se abren hacia fuera
ZD = -3.52                                                                           # hasta aquí llega el tabique del baño; después, el paso
OPEN = (-2.15, -.55)                                                                 # paso entre el dormitorio y el salón
WHITE, INK, BLUSH = '#fffaf0', '#4a2f2a', '#ff9d92'

def flatpoly(pts, c, z=0, **k):
    """Figura plana mirando a +Z."""
    p = np.array(pts, float); n = len(p); v = np.column_stack([np.vstack([p.mean(0), p]), np.full(n+1, z)]); i = np.arange(n)
    return Part(v, np.tile([0, 0, 1], (n+1, 1)), np.column_stack([np.zeros(n, int), i+1, (i+1) % n+1]), v[:, :2], c, 'none', solid=False, **k)
def oval(x, y, rx, ry, c, z=0, a=0, n=14, **k):
    t = np.linspace(0, 2*pi, n, endpoint=False); p = np.stack([rx*np.cos(t), ry*np.sin(t)], 1); return flatpoly(p@np.array([[cos(a), sin(a)], [-sin(a), cos(a)]])+[x, y], c, z, **k)
def face(k=1., sleepy=False, z=0):
    """Carita bordada: ojos, mofletes y sonrisa."""
    p = [oval(q*.62*k, -.12*k, .15*k, .10*k, BLUSH, z) for q in (-1, 1)]
    for q in (-1, 1):
        if sleepy: a = np.linspace(pi*1.1, pi*1.9, 7); p.append(tube([(q*.36*k+cos(t)*.13*k, .1*k+sin(t)*.1*k, z) for t in a], .022*k, INK, sides=5, seg=1, layer='none', solid=False))
        else: p += [oval(q*.34*k, .05*k, .075*k, .11*k, INK, z), oval(q*.34*k-.02*k, .09*k, .025*k, .03*k, '#ffffff', z+.002, n=8)]
    a = np.linspace(pi*1.15, pi*1.85, 7); p.append(tube([(cos(t)*.13*k, .02*k+sin(t)*.12*k, z) for t in a], .02*k, INK, sides=5, seg=1, layer='none', solid=False)); return join(p)
def lean(p, side): p.v[:, 0] += side*LEAN*p.v[:, 1]; return p

class House:
    def print_(s, r, i=0):
        """Dibujo del papel pintado, propio de cada hogar."""
        a, b, c = s.t['print']; m = s.t['motif']; a = [a, b][i % 2]; e = [b, a, c][i % 3]; ring = lambda n, d, rx, ry, col, o=pi/2: [oval(cos(q)*d*r, sin(q)*d*r, rx*r, ry*r, col, a=q) for q in np.arange(n)*2*pi/n+o]
        if m == 'leaf': return join([tube([(0, -r*1.3, 0), (r*.12, 0, 0), (0, r*1.1, 0)], r*.06, s.t['print'][0], sides=4, seg=2, layer='none', solid=False)] + [oval(q*r*.42, y*r, r*.42, r*.2, s.t['print'][0], a=q*.6) for y, q in ((-.7, 1), (-.25, -1), (.2, 1), (.6, -1))] + ([oval(0, r*1.2, r*.34, r*.34, s.t['print'][1], .002), oval(0, r*1.2, r*.13, r*.13, s.t['print'][2], .004)] if i % 2 else [oval(0, r*1.15, r*.16, r*.36, s.t['print'][0])]))
        if m == 'flower': return join(ring(7, .62, .42, .27, s.t['print'][0]) + [oval(0, 0, r*.34, r*.34, s.t['print'][1], .003)] + [oval(q*r*.8, -r*1.15, r*.36, r*.16, s.t['print'][2], a=q*.5) for q in (-1, 1)])
        if m == 'heart': t = np.linspace(0, 2*pi, 22, endpoint=False); return flatpoly(np.stack([16*np.sin(t)**3, 13*np.cos(t)-5*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t)+2], 1)/17*r, a)
        if m == 'shell': return join([oval(sin(q)*r*.5, cos(q)*r*.42, r*.62, r*.24, a, a=pi/2-q) for q in (-.95, -.48, 0, .48, .95)] + [oval(0, -r*.35, r*.42, r*.22, e, .002)])
        if m == 'snow': return join([oval(0, 0, r, r*.1, s.t['print'][0], a=q) for q in (pi/2, pi/6, 5*pi/6)] + ring(6, .72, .1, .24, s.t['print'][0]) + [oval(0, 0, r*.2, r*.2, s.t['print'][1], .002)])
        if m == 'sun': return join([oval(0, 0, r*.52, r*.52, s.t['print'][2], .002)] + ring(9, .84, .25, .11, a))
        if m == 'maple': q = np.linspace(0, 2*pi, 20, endpoint=False); k = np.where(np.arange(20) % 4 == 0, 1.05, np.where(np.arange(20) % 2 == 0, .55, .72)); return join([flatpoly(np.stack([np.sin(q)*k, np.cos(q)*k], 1)*r, a), tube([(0, -r*.4, .002), (r*.1, -r*1.35, .002)], r*.06, s.t['trim'], sides=4, seg=1, layer='none', solid=False)])
        q = np.arange(10)*pi/5; k = np.where(np.arange(10) % 2 == 0, 1, .5); return flatpoly(np.stack([np.sin(q)*k, np.cos(q)*k], 1)*r*(1 if i % 2 else .7), s.t['print'][i % 3])
    def motif(s, r): return s.print_(r*.9, 1)

    # ---------- Paredes y suelos ----------
    def panel(s, w, h, kind):
        """Paño de pared mirando a +Z, con el origen en la esquina de abajo a la izquierda: zócalo, papel a rayas con dibujos y molduras de madera."""
        t = s.t; p = []; low = min(h, .92)
        def plank(x0, x1, y0, y1, c, layer='none'): nx, ny = max(1, round((x1-x0)/.45)), max(1, round((y1-y0)/.45)); X, Y = np.meshgrid(np.linspace(x0, x1, nx+1), np.linspace(y0, y1, ny+1)); v = np.stack([X.ravel(), Y.ravel(), np.zeros(X.size)], 1); p.append(Part(v, np.tile([0, 0, 1], (len(v), 1)), quads(ny+1, nx+1), v[:, :2], c, layer))
        if kind == 'bath':
            c1, c2 = C(t['tileW']), mix(C(t['tileW']), [1, 1, 1], .45); n = round(w/.23); a = w/n
            for i in range(n):
                for j in range(4): plank(i*a+.008, (i+1)*a-.008, j*.23+.004, j*.23+.226, c1 if (i+j) % 2 else c2)
            plank(0, w, 0, .92, mix(c1, [1, 1, 1], .75)); p[-1].v[:, 2] -= .004
        else:
            n = max(1, round(w/.24)); a = w/n
            for i in range(n): plank(i*a, (i+1)*a, 0, low, mix(C(t['wains']), [1, 1, 1], .10*(i % 2)))
        if h > .95:
            base, alt = (C(t['wall']), C(t['wall2'])) if kind != 'bath' else (C(t['bathWall']), mix(C(t['bathWall']), [1, 1, 1], .25)); n = max(2, round(w/.42)); a = w/n
            for i in range(n):
                plank(i*a, (i+1)*a, .92, h, base if i % 2 else alt); x = (i+.5)*a
                for j, y in enumerate(np.arange(1.22+.24*(i % 2), h-.12, .48)):
                    if kind == 'bath': p.append(oval(x, y, .07, .07, mix(base, [1, 1, 1], .7), .004)); p.append(oval(x+.09, y+.11, .035, .035, mix(base, [1, 1, 1], .7), .004))
                    else: p.append(s.print_(.105, i+j).at(x, y, .004))
            p.append(box(w, .09, .1, .035, t['trim'], 'wood', sub=.6).at(w/2, h-.03, .04))
        p.append(box(w, .075, .075, .03, t['trim'], 'wood', sub=.6).at(w/2, low, .03)); p.append(box(w, .15, .06, .025, t['trim'], 'wood', sub=.6).at(w/2, .07, .025)); return join(p)
    def shell(s):
        t = s.t; g = np.random.default_rng(3); X = lambda a, b: (a+b)/2
        def floor(x0, x1, z0, z1, c): s.put(box(x1-x0, .1, z1-z0, .01, c, 'none', sub=.5), X(x0, x1), -.056, X(z0, z1))
        # Tarima ancha en el dormitorio, rombos en el salón y la cocina, baldosa en el baño
        z = Z0
        while z < ZM-.01:
            d = .33; x = X0-g.random()*1.4
            while x < XB:
                l = 1.5+g.random()*.9; a, b = max(x, X0), min(x+l, XB)
                if b-a > .05: s.put(box(b-a-.015, .1, d-.015, .02, t['floor'][g.integers(3)], 'wood', sub=.5), X(a, b), -.05, z+d/2)
                x += l
            z += d
        floor(X0, XB, Z0, ZM, C(t['dark']))
        def diamonds(x0, x1, z0, z1, cols, q):
            floor(x0, x1, z0, z1, cols[0]); nx, nz = round((x1-x0)/q), round((z1-z0)/q); a, b = (x1-x0)/nx, (z1-z0)/nz
            for i in range(nx+1):
                for j in range(nz+1):
                    if (i+j) % 2: continue
                    cx, cz = x0+i*a, z0+j*b; v = np.array([(cx+dx*a*.97, -.0045, cz+dz*b*.97) for dx, dz in ((0, -1), (-1, 0), (0, 1), (1, 0))]); v[:, 0] = v[:, 0].clip(x0, x1); v[:, 2] = v[:, 2].clip(z0, z1); s.parts.append(Part(v, np.tile([0, 1, 0], (4, 1)), [[0, 1, 2], [0, 2, 3]], v[:, [0, 2]], cols[1] if i % 2 else cols[2], 'none'))
        diamonds(X0, X1, ZM, Z1, [mix(C(t['check'][1]), C(t['dark']), .18), t['check'][1], mix(C(t['check'][0]), C(t['check'][1]), .25)], .39)
        floor(XB, X1, Z0, ZM, mix(C(t['tile'][0]), [1, 1, 1], .6)); n, m = round((X1-XB)/.4), round((ZM-Z0)/.4); a, b = (X1-XB)/n, (ZM-Z0)/m
        for i in range(n):
            for j in range(m): s.put(box(a-.014, .1, b-.014, .02, t['tile'][(i+j) % 2], 'none', sub=.4), XB+a*(i+.5), -.05, Z0+b*(j+.5))
        # Fondo y laterales
        th = .2; back = mix(C(t['wains']), C(t['trim']), .25)
        s.put(s.panel(XB-X0, H, 'paper'), X0, 0, Z0); s.put(s.panel(X1-XB, H, 'bath'), XB, 0, Z0)
        for side in (-1, 1):
            # Alta al fondo; hacia quien mira baja en una curva suave
            slope = lambda z: 1.06+(H-1.06)*(.5+.5*np.cos(pi*np.clip((z+2.3)/2.7, 0, 1)))
            for z0, z1, kind in ((Z0, ZM, 'bath' if side > 0 else 'paper'), (ZM, Z1, 'paper')):
                q = s.panel(z1-z0, H, kind).turn(-side*pi/2).at(0, 0, z0 if side > 0 else z1); top = slope(q.v[:, 2]); over = q.v[:, 1] > top+.001; keep = ~over[q.f].all(1); q.f, q.solid = q.f[keep], q.solid[keep]; q.v[:, 1] = np.minimum(q.v[:, 1], top); s.parts.append(lean(q, side).at(side*X1))
            zs = np.linspace(Z0, Z1, 34)
            for a, b in zip(zs[:-1], zs[1:]): h = float(slope((a+b)/2)); s.parts.append(lean(box(th, h, b-a+.004, .004, back, 'none', sub=.8).at(side*(th/2+.03), h/2, X(a, b)), side).at(side*X1))
            s.parts.append(lean(tube([(side*(th/2), float(slope(z))+.02, z) for z in zs], .15, t['trim'], sides=10, seg=1, layer='wood'), side).at(side*X1))
            s.parts.append(lean(join([tube([(0, -.05, 0), (0, 1.2, 0)], [.15, .13], t['trim'], sides=12), ball(.19, .17, c=t['fabric'][3], nu=16, nv=11).at(0, 1.33)]), side).at(side*(X1+.1), 0, Z1))
        s.put(box(X1-X0+.4+2*LEAN*H, H+.02, th, .03, back, 'none', sub=.6), 0, H/2, Z0-th/2-.006)
        # Alero de tejas y chimenea: se nota que es una casita
        L = X1-X0+2*LEAN*H+.5; s.put(box(L, .14, .34, .06, t['trim'], 'wood', sub=.6), 0, H+.05, Z0-.12); k = int(L/.36)
        for r in range(2):
            for i in range(k+r): s.put(ball(.205, .075, .25, c=mix(C(t['roof']), [1, .95, .8], .16*((i+r) % 2)), nu=14, nv=8, layer='none').turn(x=.45), (i-(k+r-1)/2)*L/k, H+.17+.13*r, Z0-.16-.23*r)
        s.put(join([box(.62, .95, .5, .06, '#d98d68', 'none').at(0, .42), box(.78, .16, .64, .06, t['trim'], 'wood').at(0, .93), lathe([(.17, 0), (.2, .12), (.15, .2), (0, .19)], '#b8694a', 14, 'none').at(0, 1.0)] + [box(.2, .1, .02, .01, ['#c9744f', '#eaa886'][i % 2], 'none').at(-.18+.2*(i % 3), .16+.17*(i//2), .255) for i in range(8)]), -2.9, H+.1, Z0-.42); s.anchor('chimney', -2.9, H+1.35, Z0-.42)
        # Tabiques: alto al fondo y bajando en curva hacia quien mira
        prof = [(Z0, H-.02), (Z0+.7, H-.12), (Z0+1.3, H-.55), (Z0+1.75, 1.3), (ZD, .98)]; q = np.linspace(Z0, ZD, 19); hh = np.interp(q, [a for a, _ in prof], [b for _, b in prof])
        for side, kind in ((-1, 'paper'), (1, 'bath')):
            # Caras planas, sin cajas: el contorno de tinta solo debe dibujar cosas, no las juntas de la pared
            for i in range(18):
                a, b = q[i], q[i+1]; c = C(t['tileW']) if side > 0 else C(t['wains']); c2 = C(t['bathWall']) if side > 0 else C(t['wall2'] if i//3 % 2 else t['wall']); lo = lambda y: min(y, .92)
                for y0, y1, k in ((lambda y: 0, lo, c), (lo, lambda y: y, c2)): v = np.array([(XB+side*.076, y0(hh[i]), a), (XB+side*.076, y0(hh[i+1]), b), (XB+side*.076, y1(hh[i+1]), b), (XB+side*.076, y1(hh[i]), a)]); s.parts.append(Part(v, np.tile([side, 0, 0], (4, 1)), [[0, 2, 1], [0, 3, 2]] if side > 0 else [[0, 1, 2], [0, 2, 3]], v[:, [2, 1]], k, 'none'))
        s.put(tube([(XB, h, z) for z, h in zip(q, hh)], .115, t['trim'], sides=10, seg=1, layer='wood')); s.put(tube([(0, -.02, 0), (0, .98, 0)], .13, t['trim'], sides=12), XB, 0, ZM); s.put(ball(.17, .15, c=t['fabric'][3], nu=16, nv=10), XB, 1.08, ZM); s.put(tube([(0, -.02, 0), (0, 1.0, 0)], .12, t['trim'], sides=12), XB, 0, ZD); s.put(ball(.16, .14, c=t['fabric'][3], nu=16, nv=10), XB, 1.1, ZD); s.put(box(.24, .03, ZM-ZD, .012, t['trim'], 'wood', solid=False), XB, 0, X(ZD, ZM))
        for a, b in ((X0, OPEN[0]), (OPEN[1], X1)):
            p = s.panel(b-a, .92, 'paper'); s.put(p, a, 0, ZM+.075); s.put(box(b-a, .92, .15, .03, back, 'none', sub=.5), X(a, b), .46, ZM); s.put(box(b-a+.1, .1, .3, .045, t['trim'], 'wood', sub=.5), X(a, b), .96, ZM+.02)
        for x in OPEN: s.put(tube([(0, -.02, 0), (0, 1.0, 0)], .115, t['trim'], sides=12), x, 0, ZM); s.put(ball(.16, .14, c=t['fabric'][3], nu=16, nv=10), x, 1.1, ZM)
        s.put(box(OPEN[1]-OPEN[0], .03, .26, .012, t['trim'], 'wood', solid=False), X(*OPEN), 0, ZM)
        # Umbral, escalón y jardineras que cierran la casa por delante
        for a, b in ((X0-.1, -.85), (.85, X1+.1)): s.put(box(b-a, .16, .22, .06, t['trim'], 'wood', sub=.6), X(a, b), .0, Z1+.05)
        s.put(join([ball(.98, .07, .42, c=t['rock'], p=3, nu=30, nv=8, layer='none', solid=False), ball(.62, .045, .25, c=t['fabric'][0], p=3.4, nu=26, nv=8, layer='knit', solid=False).at(0, .05, -.02)] + [tube([(-.5, .1, -.14), (.5, .1, -.14)], .02, t['fabric'][1], sides=6, seg=1, layer='none', solid=False), tube([(-.5, .1, .1), (.5, .1, .1)], .02, t['fabric'][1], sides=6, seg=1, layer='none', solid=False)]), 0, .0, Z1+.42)
        for x, l in ((-2.55, 2.5), (2.55, 2.5)): s.put(s.planter(l), x, 0, Z1+.34)
    def planter(s, l):
        t = s.t; p = [box(l, .3, .34, .08, t['wood'], 'wood', sub=.5, seg=2).at(0, .15), box(l+.08, .08, .42, .035, t['trim'], 'wood', sub=.5).at(0, .3)]; n = int(l/.3)
        for i in range(n): x = -l/2+.17+i*(l-.34)/max(1, n-1); p.append(ball(.18, .15, .17, c=t['leaf'][i % 3], nu=12, nv=8, layer='none').at(x, .4)); p.append(s.bloom(t['flowers'][i % 3], .11).at(x, .56, .07))
        return join(p)
    def bloom(s, c, r, core='#ffc23d'):
        """Flor gorda de cinco pétalos redondos, inclinada hacia quien mira."""
        return join([ball(r*.5, r*.2, r*.5, c=c, nu=10, nv=6, layer='none', solid=False).at(cos(a)*r*.56, 0, sin(a)*r*.56) for a in np.arange(5)*2*pi/5+.3] + [ball(r*.34, r*.24, c=core, nu=10, nv=6, layer='none', solid=False).at(0, r*.1)]).turn(x=.55)

    # ---------- Piezas sueltas ----------
    def window(s, w=1.2, h=1.1, round_=False, seed=0):
        t = s.t; p = []; tr = mix(C(t['trim']), [1, 1, 1], .0)
        if round_: a = np.linspace(0, 2*pi, 33); p += [oval(0, 0, w/2, w/2, '#ffffff', .02, n=30), tube([(cos(k)*w/2, sin(k)*w/2, .06) for k in a], .09, tr, sides=9, seg=1, caps=False), box(w, .06, .06, .02, tr).at(0, 0, .05), box(.06, w, .06, .02, tr).at(0, 0, .05)]; p[0].d[:, 0] = LAYER['pane']/8; h = w
        else: p += [box(w, h, .03, .01, '#ffffff', 'pane').at(0, 0, .02)] + [box(w+.24, .13, .13, .05, tr).at(0, k*h/2, .06) for k in (1, -1)] + [box(.13, h, .13, .05, tr).at(k*w/2, 0, .06) for k in (1, -1)] + [box(.06, h, .07, .02, tr).at(0, 0, .05), box(w, .06, .07, .02, tr).at(0, .08, .05)]
        q = w/2+.2; top = h/2+.22; p.append(tube([(-q-.12, top, .17), (q+.12, top, .17)], .035, t['dark'], sides=8, seg=1)); p += [ball(.07, c=t['fabric'][3], nu=10, nv=7).at(k*(q+.16), top, .17) for k in (1, -1)]
        for k in (1, -1):    # cortinas gordas recogidas
            y = np.linspace(0, 1, 9); u = np.linspace(0, 1, 17); U, Y = np.meshgrid(u, y); wd = .46-.24*np.exp(-((Y-.66)/.2)**2); P = np.stack([k*(q-U*wd), top-Y*(h+.36), .16+.035*np.sin(U*pi*5)], -1); cc = np.array([mix(C(t['curtain']), [1, 1, 1], .22 if (int(a*5) % 2) else 0) for a in U.ravel()]); c_ = sheet(P if k < 0 else P[:, ::-1], cc, 'none', solid=False); c_.d[:, 1] = np.clip(((top-c_.v[:, 1])/(h+.36)-.66)/.34, 0, 1)*.7; p.append(c_); p.append(tube([(k*q, top-(h+.36)*.66, .2), (k*(q-.13), top-(h+.36)*.68, .24), (k*(q-.25), top-(h+.36)*.66, .19)], .035, t['fabric'][3], sides=7, layer='none'))
        p.append(box(w+.3, .08, .26, .035, tr).at(0, -h/2-.1, .13)); p += [s.pot(.1, seed+i).at((i-.5)*.52*w, -h/2-.06, .15) for i in range(2)]; return join(p).soft()
    def pot(s, r, seed=0, plant=None):
        """Maceta con carita."""
        t = s.t; c = [t['fabric'][3], t['fabric'][0], t['fabric'][1], t['fabric'][2]][seed % 4]; p = [ball(r*1.05, r*.98, r*1.05, c=c, nu=18, nv=12, layer='none', p=2.6).at(0, r*.95), lathe([(r*.95, r*1.55), (r*1.1, r*1.65), (r*1.1, r*1.9), (r*.8, r*1.92), (0, r*1.8)], mix(C(c), [1, 1, 1], .25), 18, 'none'), face(r*.95, seed % 2, r*1.09).at(0, r*.95)]; k = seed % 3
        if k == 0: p += [ball(r*.85, r*.8, r*.85, c=t['leaf'][seed % 3], nu=14, nv=9, layer='none', solid=False).at(0, r*2.4)] + [s.bloom(t['flowers'][(seed+i) % 3], r*.75).at(cos(a)*r*.75, r*3.0, sin(a)*r*.6) for i, a in enumerate((.4, 1.6, 2.8, 4.6))]
        elif k == 1: p += [s.leaf(r*3., r*.62, t['leaf'][(seed+i) % 3]).turn(y=i*2*pi/7+.3).at(0, r*1.7) for i in range(7)]
        else: p += [ball(r*.8, r*1.15, r*.8, c=t['leaf'][1], nu=14, nv=10, layer='none', solid=False).at(0, r*2.7), ball(r*.42, r*.55, r*.42, c=t['leaf'][1], nu=12, nv=8, layer='none', solid=False).at(r*.85, r*2.8), s.bloom(t['flowers'][1], r*.7).at(0, r*3.85)]
        return join(p)
    def leaf(s, l, w, c, droop=.9, n=7):
        """Hoja ancha y redonda, de un color, con el nervio claro."""
        u = np.linspace(-1, 1, 5); y = np.linspace(0, 1, n); U, Y = np.meshgrid(u, y); a = Y*droop*1.6+.25; W = w*np.sin(pi*np.clip(Y*.92+.05, 0, 1)**.75); P = np.stack([np.sin(a)*Y*l*.85, np.cos(a)*Y*l*.8+.2*l*Y-np.abs(U)*W*.2, U*W], -1); cc = np.array([mix(C(c), [1, 1, .75], .32 if abs(k) < .2 else 0) for k in U.ravel()]); return sheet(P, cc, 'none', solid=False, sway=.2)
    def cushion(s, w, h, d, c, seed=0): return ball(w/2, h/2, d/2, c=c, p=3., nu=20, nv=11, layer='none')
    def frame(s, w, h, k):
        t = s.t; bg = [t['fabric'][1], mix(C(t['fabric'][3]), [1, 1, 1], .35), mix(C(t['water']), [1, 1, 1], .4)][k % 3]; return join([box(w, h, .06, .03, [t['trim'], t['fabric'][0], t['wood']][k % 3], 'wood').at(0, 0, .03), box(w-.11, h-.11, .02, .005, bg, 'none').at(0, 0, .058), face(min(w, h)*.42, z=.072) if k % 3 == 1 else s.print_(min(w, h)*.24, k+1).at(0, 0, .072)]).soft()
    def plush(s, r, c):
        """Peluche de oso, gordito."""
        w = mix(C(c), [1, 1, 1], .55); b = lambda *a, **k: ball(*a, nu=14, nv=10, layer='none', **k); return join([b(r*.68, r*.64, r*.6, c=c).at(0, r*.55), b(r*.72, r*.62, r*.62, c=c).at(0, r*1.5, r*.05), b(r*.3, r*.2, r*.16, c=w).at(0, r*1.36, r*.62), oval(0, r*1.42, r*.09, r*.06, INK, r*.79, n=8), b(r*.36, r*.36, r*.1, c=w).at(0, r*.55, r*.55)] + [b(r*.24, c=c).at(k*r*.52, r*2.0) for k in (-1, 1)] + [oval(k*r*.27, r*1.6, r*.07, r*.09, INK, r*.665, n=8) for k in (-1, 1)] + [b(r*.22, r*.34, r*.22, c=c).turn(z=k*.7).at(k*r*.68, r*.75, r*.15) for k in (-1, 1)] + [b(r*.26, r*.22, r*.32, c=w).at(k*r*.4, r*.17, r*.42) for k in (-1, 1)]).soft()
    def yarn(s, r, c):
        """Ovillo: bola con vueltas de hilo."""
        g = np.random.default_rng(4); p = [ball(r*.94, c=c, nu=16, nv=11, layer='none')]
        for i in range(9): q = tube([(cos(a)*r*.96, 0, sin(a)*r*.96) for a in np.linspace(0, 2*pi, 19)], r*.09, mix(C(c), [1, 1, 1], .1+.25*(i % 3)), sides=5, seg=1, caps=False, layer='none'); p.append(q.turn(y=g.random()*3, x=g.random()*3, z=g.random()*3))
        return join(p)
    def books(s, l, seed, h=.24):
        g = np.random.default_rng(seed); f = s.t['fabric']; x, p = 0, []
        while x < l-.05: w = .055+g.random()*.05; k = h*(.75+.35*g.random()); c = f[g.integers(4)]; p += [box(w, k, .17, .015, c, 'none').at(x+w/2, k/2), box(w+.002, .025, .172, .004, mix(C(c), [1, 1, 1], .6), 'none').at(x+w/2, k*.72)]; x += w+.006
        return join(p)
    def shelf(s, l, seed, d=.26): t = s.t; return join([box(l, .08, d, .035, t['wood'], 'wood')] + [box(.07, .15, d*.7, .03, t['trim'], 'wood').at(k*l*.36, -.09, -.02) for k in (-1, 1)] + [s.books(l*.42, seed).at(-l/2+.07, .04), s.plush(.13, t['fabric'][seed % 4]).at(l*.16, .04), s.pot(.075, seed+1).at(l*.39, .04)]).soft()
    def bunting(s, a, b, n, dip=.28):
        a, b = V(*a), V(*b); f = s.t['fabric']; at = lambda k: a+(b-a)*k-V(0, dip*4*k*(1-k), 0); s.put(tube([at(k) for k in np.linspace(0, 1, 13)], .014, WHITE, sides=5, seg=1, layer='none', solid=False))
        for i in range(n): k = (i+.5)/n; s.put(flatpoly([(-.12, 0), (-.1, -.14), (0, -.25), (.1, -.14), (.12, 0)], f[i % 4], sway=.12), *(at(k)+V(0, 0, .012)))
    def lights(s, a, b, n, dip=.2):
        """Guirnalda de bombillas."""
        a, b = V(*a), V(*b); at = lambda k: a+(b-a)*k-V(0, dip*4*k*(1-k), 0); s.put(tube([at(k) for k in np.linspace(0, 1, 13)], .012, s.t['dark'], sides=5, seg=1, layer='none', solid=False))
        for i in range(n): q = at((i+.5)/n); s.put(ball(.05, .065, .05, c=['#ffe08a', '#ffb98a', '#fff3c4'][i % 3], nu=10, nv=8, layer='none', glow=.9, solid=False), q[0], q[1]-.07, q[2])
    def rug(s, x, z, r):
        """Alfombra mullida con la figura del hogar en el centro y borde de ondas."""
        f = s.t['fabric']; a = np.linspace(0, 2*pi, 97); rr = np.array([0, .3, .62, .625, .78, .785, .93, .935, 1]); cols = [f[1], f[1], f[1], f[3], f[3], f[0], f[0], f[1], f[1]]; A, R = np.meshgrid(a, rr); W = r*R*(1+.045*np.cos(A*16)*(R > .9)); v = np.stack([W*np.cos(A), np.where(R > .99, .004, .03), W*np.sin(A)], -1).reshape(-1, 3); fc = quads(len(rr), 97)
        s.put(Part(v, np.tile([0, 1, 0], (len(v), 1)), fc, v[:, [0, 2]], np.repeat([C(c) for c in cols], 97, 0), 'none', solid=False), x, 0, z); s.put(s.print_(r*.42, 1).turn(x=-pi/2), x, .034, z)
    def runner(s, x, z, w, d, yaw=0):
        f = s.t['fabric']; q = grid(w, d, .13, lambda a, b: np.array([C(f[0]) if abs(j) > d/2-.13 or abs(i) > w/2-.13 else C(f[1]) if (int((i+9)/.13)+int((j+9)/.13)) % 2 else C(f[3]) for i, j in zip(a, b)]), 'none', y=.024, crisp=True, solid=False); s.put(q, x, 0, z, yaw)
    def basket(s, r, cols):
        c = mix(C(s.t['wood']), [1, .95, .75], .3); return join([lathe([(r*.8, 0), (r, r*.4), (r*1.02, r*.9), (r*.9, r*.95), (0, r*.7)], c, 24, 'none'), tube([(cos(a)*r*1.0, r*.92, sin(a)*r*1.0) for a in np.linspace(0, 2*pi, 21)], r*.13, s.t['trim'], sides=7, seg=1, caps=False), tube([(cos(a)*r*1.0, r*.45, sin(a)*r*1.0) for a in np.linspace(0, 2*pi, 21)], r*.07, s.t['trim'], sides=6, seg=1, caps=False)] + [ball(r*.46, c=cols[i], layer='none', nu=14, nv=10).at(cos(a)*r*.42, r*(1.05+.3*(i == 3)), sin(a)*r*.42) for i, a in enumerate((.4, 2.4, 4.4, 0))])
    def mushlamp(s, h, r, c, dots=True):
        """Lámpara de seta encendida."""
        p = [lathe([(r*.62, 0), (r*.5, .04), (r*.26, h*.4), (r*.3, h*.72)], WHITE, 16, 'none'), lathe([(r*.3, h*.62), (r*.96, h*.6), (r*1.05, h*.68), (r*.85, h*.88), (r*.42, h), (0, h*1.03)], c, 22, 'none', glow=.5)]; g = [(.4, .8, .72), (1.7, .76, .76), (2.9, .8, .7), (4.6, .78, .7), (1.1, .93, .42), (3.9, .95, .4)]
        return join(p + ([ball(r*.15, r*.1, r*.15, c=WHITE, nu=8, nv=6, layer='none', glow=.4).at(cos(a)*r*k*1.02, h*y+.01, sin(a)*r*k*1.02) for a, y, k in g] if dots else []))

    # ---------- Dormitorio ----------
    def bedroom(s):
        t = s.t; f = t['fabric']; A = s.anchor; bx, bz = -2.62, -4.32
        # Cama-oso: cabecero con orejas y cara dormida, edredón gordo de retales
        hc = mix(C(t['wood']), [1, 1, 1], .12); p = [box(1.86, 1.12, .22, .11, hc, 'none', seg=2).at(0, .72, -.9)] + [ball(.27, .27, .12, c=hc, nu=18, nv=12, layer='none').at(k*.66, 1.33, -.9) for k in (-1, 1)] + [ball(.15, .15, .05, c=BLUSH, nu=14, nv=9, layer='none').at(k*.66, 1.33, -.79) for k in (-1, 1)] + [face(.5, True, -.785).at(0, 1.03)]
        p += [box(1.84, .34, 1.95, .1, t['wood'], 'wood', sub=.5, seg=2).at(0, .24), box(1.86, .5, .2, .1, hc, 'none', seg=2).at(0, .3, .95)] + [ball(.13, .1, .13, c=t['trim'], nu=12, nv=8).at(k*.8, .05, q*.9) for k in (-1, 1) for q in (-1, 1)] + [box(1.68, .24, 1.8, .11, WHITE, 'none', sub=.4, seg=2).at(0, .5)]
        nx, nz = 6, 4; sz = 1.86/nx                                                                    # retales mullidos
        for i in range(nx):
            for j in range(nz): x, z = (i-(nx-1)/2)*sz, -.22+j*.30; edge = max(0, abs(x)-.62); p.append(ball(sz*.53, .085, .165, c=[f[0], f[1], f[2], f[3]][(i+j*2+(j//2)) % 4], p=3.4, nu=14, nv=8, layer='none').turn(z=-np.sign(x)*edge*3.2).at(x*.96, .655-edge*.42, z))
        p.append(ball(.96, .1, .13, c=WHITE, p=3, nu=26, nv=9, layer='none').at(0, .67, -.42)); p += [s.cushion(.78, .26, .5, WHITE).turn(x=.35).at(k*.43, .74, -.66) for k in (-1, 1)] + [s.cushion(.42, .2, .34, f[3]).turn(x=.7).at(0, .86, -.52)]
        s.put(join(p), bx, 0, bz); A('bed', bx, .72, bz+.12); A('bed_approach', bx+1.35, 0, bz+.75)
        # Mesilla-tronco con seta encendida y cuento
        s.put(join([lathe([(.25, 0), (.27, .1), (.25, .4), (.3, .48), (.28, .52), (0, .52)], t['wood'], 20, 'wood'), oval(0, 0, .2, .2, mix(C(t['wood']), [1, 1, .8], .5)).turn(x=-pi/2).at(0, .523), s.mushlamp(.46, .2, f[0]).at(-.02, .52, -.04), box(.2, .06, .15, .02, f[2], 'none').turn(.4).at(.14, .55, .13)]), -1.34, 0, -5.0); s.lamps.append((-1.34, 1.0, -4.75, 1.1))
        # Armario-casita
        w = [box(1.02, 1.42, .56, .08, t['wall2'], 'none', sub=.5, seg=2).at(0, .8), box(1.1, .16, .62, .06, t['trim'], 'wood').at(0, .1)]; rf = C(t['roof'])
        for k in (-1, 1): w.append(box(.86, .15, .74, .06, rf, 'none', seg=2).turn(z=-k*.72).at(k*.3, 1.74)); w += [box(.4, .98, .05, .05, mix(C(t['fabric'][2]), [1, 1, 1], .12), 'none', seg=2).at(k*.215, .72, .29), ball(.04, c=f[3], nu=10, nv=7, layer='none').at(k*.06, .72, .335)]
        w += [flatpoly([(-.44, 0), (.44, 0), (0, .39)], t['wall2'], .285).at(0, 1.48), ball(.13, .13, .03, c='#ffe7a0', nu=16, nv=9, layer='none', glow=.5).at(0, 1.62, .29), tube([(cos(a)*.13, 1.62+sin(a)*.13, .3) for a in np.linspace(0, 2*pi, 17)], .025, t['trim'], sides=6, seg=1, caps=False), s.print_(.11, 1).at(-.215, 1.0, .32), s.print_(.11, 1).at(.215, 1.0, .32), box(.15, .3, .15, .03, '#d98d68', 'none').at(.3, 1.95, -.05)]; s.put(join(w).size(.86, .92, .9), .01, 0, Z0+.36)
        s.put(s.window(.74, 1, True, 1), -1.1, 1.72, Z0+.07); A('window', -.75, 0, -4.3); A('window_look', -1.06, 0, Z0)
        # Pared izquierda: repisas; por arriba, banderines y bombillas
        for y, z, k in ((1.42, -4.35, 5), (1.98, -4.0, 9)): s.parts.append(lean(s.shelf(1.15, k).turn(pi/2).at(.21, y, z), -1).at(X0))
        s.parts.append(lean(s.frame(.42, .5, 1).turn(pi/2).at(.03, 1.6, -3.05), -1).at(X0)); s.bunting((X0-.45, 2.32, Z0+.1), (XB, 2.36, Z0+.1), 15, .16)
        s.put(s.frame(.36, .36, 1), -3.55, 1.95, Z0+.02); s.put(s.pot(.2, 3), -3.42, 0, -2.6); s.put(s.basket(.27, f), -.05, 0, -3.95)
        s.rug(-1.35, -3.25, .72); s.toy('plush', s.plush(.22, f[3]).at(0, -.2), -2.95, .2, -2.88); s.toy('yarn', s.yarn(.13, f[0]), .28, .13, -3.42); A('petting', -1.35, 0, -3.3); s.lamps.append((-1.4, 2.1, -4.3, 1.4))

    # ---------- Salón ----------
    def living(s):
        t = s.t; f = t['fabric']; A = s.anchor
        # Chimenea de ladrillo con repisa
        fx, fz = -3.1, -1.58; br = ['#d6805a', '#e39a73', '#c96f4b']; p = [box(1.36, 1.02, .5, .05, '#f0c39c', 'none', sub=.4).at(0, .51)]
        for j in range(6):
            for i in range(6):
                x = -.57+i*.23+(.11 if j % 2 else 0); y = .1+j*.165
                if abs(x) > .64 or (abs(x) < .38 and y < .66): continue
                p.append(box(.2, .135, .06, .025, br[(i*2+j) % 3], 'none').at(x, y, .25))
        a = np.linspace(0, pi, 13); p += [flatpoly([(-.36, 0), (.36, 0)]+[(cos(q)*.36, .36+sin(q)*.3) for q in a], '#5b2f2b', .262), tube([(-.38, 0, .28), (-.38, .36, .28)]+[(cos(pi-q)*.38, .36+sin(q)*.32, .28) for q in a[1:-1]]+[(.38, .36, .28), (.38, 0, .28)], .055, '#f7dcb4', sides=8, seg=1, layer='none')]
        p += [tube([(-.24, .08, .34), (.24, .1, .38)], .065, t['dark'], sides=9, seg=1), tube([(-.2, .1, .4), (.22, .08, .33)], .06, t['wood'], sides=9, seg=1), box(1.5, .13, .66, .055, t['trim'], 'wood', seg=2).at(0, 1.07), box(1.5, .1, .5, .04, t['rock'], 'none').at(0, .03, .38)]
        p += [ball(.16, .16, .09, c=f[3], nu=18, nv=11, layer='none').at(0, 1.31), oval(0, 1.31, .12, .12, WHITE, .092), tube([(0, 1.31, .1), (0, 1.39, .1)], .012, INK, sides=5, seg=1, layer='none'), tube([(0, 1.31, .1), (.05, 1.29, .1)], .012, INK, sides=5, seg=1, layer='none'), s.pot(.11, 3).at(-.55, 1.13, .02), s.pot(.1, 1).at(.56, 1.13, .02), lathe([(.05, 0), (.05, .2), (0, .22)], WHITE, 10, 'none').at(.3, 1.13), ball(.03, .05, .03, c='#ffc24d', nu=8, nv=6, layer='none', glow=1.).at(.3, 1.38), lathe([(.05, 0), (.05, .14), (0, .16)], WHITE, 10, 'none').at(-.28, 1.13), ball(.03, .05, .03, c='#ffc24d', nu=8, nv=6, layer='none', glow=1.).at(-.28, 1.32)]
        for i, c in enumerate((f[0], f[2])): x = -.36+.72*i; p.append(join([box(.14, .24, .06, .03, c, 'none', seg=2).at(0, -.12), ball(.11, .07, .05, c=c, nu=12, nv=8, layer='none').at(.05, -.25), box(.17, .07, .08, .03, WHITE, 'none').at(0, -.01)]).sway(-.35, 0, 1).sway(.35, -.05, -.3).at(x, .98, .36))
        s.put(join(p), fx, 0, fz); s.lamps.append((fx, .45, fz+.8, 2.2)); A('flame', fx, .12, fz+.32); A('fire', -2.1, 0, -.82); A('fire_look', fx, .4, fz)
        s.movers.append(('flame', join([ball(.17, .27, .06, c='#ff8a3c', nu=14, nv=10, layer='none', glow=1.).shade(lambda v, c: c).at(0, .2), ball(.11, .19, .06, c='#ffd04f', nu=12, nv=9, layer='none', glow=1.).at(0, .15, .03), ball(.1, .16, .05, c='#ff8a3c', nu=12, nv=8, layer='none', glow=1.).at(-.16, .12), ball(.1, .18, .05, c='#ff8a3c', nu=12, nv=8, layer='none', glow=1.).at(.16, .13)]).soft(), (fx, .1, fz+.34)))
        # Sofá-nube, de lado para que se vea entero
        so = C(t['sofa']); lt = mix(so, [1, 1, 1], .2); q = [box(1.62, .34, .86, .15, so, 'none', seg=2, sub=.5).at(0, .27)] + [ball(.42, .36, .2, c=so, nu=20, nv=12, layer='none').at(x, .74+.08*(x == 0), -.34) for x in (-.5, 0, .5)] + [box(1.6, .5, .24, .11, so, 'none', seg=2).at(0, .5, -.35)] + [ball(.2, .3, .44, c=lt, nu=16, nv=12, layer='none', p=2.6).at(k*.8, .42, .02) for k in (-1, 1)] + [s.cushion(.72, .22, .66, lt).at(k*.36, .47, .07) for k in (-1, 1)] + [s.cushion(.38, .36, .16, f[3]).turn(x=-.25, z=.15).at(-.44, .73, -.1), s.cushion(.36, .34, .16, f[1]).turn(x=-.25, z=-.1).at(.46, .72, -.1), s.print_(.09, 1).turn(x=-.25).at(.46, .72, -.005)] + [ball(.08, .09, .08, c=t['trim'], nu=10, nv=8).at(a, .06, b) for a in (-.6, .6) for b in (-.28, .28)]
        q.append(sheet(np.stack(np.meshgrid(np.linspace(.62, 1.0, 5), np.linspace(-.3, .42, 9)), -1)[..., [0, 0, 1]]*np.array([1, 0, 1])+np.array([0, .74, 0]), np.array([C(f[2]) if (i//5) % 2 else C(f[1]) for i in range(45)]), 'none', solid=False)); sx, sz, sy = -3.0, .28, .95; s.put(join(q).turn(sy), sx, 0, sz); A('sofa', -1.86, 0, .32); A('sofa_seat', sx+.1, .58, sz+.08); A('sofa_look', 0, 0, 2)
        s.rug(-1.3, -.32, .98); s.anchor('spawn', -1.2, 0, -.2); A('spawn_look', -1.2, 0, 2)
        # Seta de pie, planta grande, puf con la merienda
        s.put(s.mushlamp(1.35, .34, f[0]), -3.66, 0, -.6).solid[:] = True; s.lamps.append((-3.5, 1.05, -.4, 1.5))
        s.put(join([s.cushion(.58, .34, .58, f[2]).at(0, .17), lathe([(.2, 0), (.24, .015), (.23, .04), (0, .03)], t['wood'], 20, 'wood').at(0, .34), ball(.1, .085, .1, c=WHITE, nu=14, nv=9, layer='none').at(-.06, .45), tube([(.02, .45, 0), (.1, .5, 0)], .02, WHITE, sides=6, seg=1, layer='none'), ball(.022, c=f[0], nu=7, nv=5, layer='none').at(-.06, .54), lathe([(.035, 0), (.05, .06), (.04, .06), (0, .03)], f[0], 12, 'none').at(.12, .37, .05)]), -2.2, 0, .82)
        # Tocadiscos sobre un mueble bajo, con bocina de flor
        c = [box(.98, .5, .46, .09, t['wood'], 'wood', seg=2).at(0, .33)] + [box(.42, .34, .04, .05, mix(C(f[i*2]), [1, 1, 1], .1), 'none', seg=2).at((i-.5)*.45, .33, .23) for i in (0, 1)] + [ball(.028, c=f[3], nu=8, nv=6, layer='none').at((i-.5)*.45, .43, .265) for i in (0, 1)] + [ball(.06, .08, .06, c=t['trim'], nu=9, nv=7).at(a, .06, b) for a in (-.38, .38) for b in (-.14, .14)] + [box(.48, .12, .36, .05, f[0], 'none', seg=2).at(-.18, .64), lathe([(.16, 0), (.16, .02), (0, .022)], INK, 24, 'none').at(-.2, .70), lathe([(.055, 0), (.055, .024), (0, .026)], f[3], 14, 'none').at(-.2, .702), tube([(-.02, .7, -.1), (0, .92, -.13), (.08, 1.02, -.08)], .022, f[3], sides=7, layer='none'), lathe([(.02, 0), (.05, .08), (.13, .17), (.22, .21), (.2, .2), (.05, .1), (0, .06)], f[3], 18, 'none', wave=.08, waves=6).turn(z=-.5, x=.75).at(.05, .98, -.08), s.plush(.15, f[1]).at(.34, .58)]
        s.put(join(c), .02, 0, ZM+.36); A('radio', .0, 0, -1.02); A('radio_look', -.1, 0, ZM); s.put(s.pot(.21, 7), -.28-.36, 0, ZM+.33) if False else None
        # Cubos, pelota y libros por el suelo
        s.movers.append(('ball', ball(.2, c=f[0], layer='none', nu=24, nv=14).shade(lambda v, c: np.where((np.sin(np.arctan2(v[:, 0], v[:, 2])*3) > 0)[:, None], C(f[0]), C(f[1]))).turn(z=.4), (-.32, .2, .42))); A('play', -.85, 0, .45); A('play_look', -.3, 0, .45)
        [s.toy(f'block_{i+1}', join([box(.22, .22, .22, .04, f[i], 'none', seg=2, bottom=True), s.print_(.07, 1).at(0, 0, .112)]).turn(i*.5), x, .11, z) for i, (x, z) in enumerate(((-2.72, -2.52), (-2.4, -2.62), (-2.5, -2.95)))]; s.put(s.books(.3, 8, .2).turn(z=pi/2).at(.1, 0), -3.45, 0, .96) if False else None
        A('shelf', -.62, 0, -1.35); A('shelf_look', .1, 0, ZM); s.parts.append(lean(s.window(.9, .82, False, 2).turn(pi/2).at(.02, 1.42, -1.5), -1).at(X0)) if False else None
        s.parts.append(lean(join([s.frame(.44, .36, 0).at(0, 0), s.frame(.3, .3, 1).at(.42, .06)]).turn(pi/2).at(.03, 1.32, -.72), -1).at(X0))
    # ---------- Cocina ----------
    def kitchen(s):
        t = s.t; f = t['fabric']; k, top = C(t['kitchen']), t['kitchenTop']; z = ZM+.47; A = s.anchor
        def unit(x, w, doors):
            p = [box(w-.01, .68, .54, .06, k, 'none', sub=.4, seg=2).at(0, .42), box(w-.06, .1, .46, .01, mix(k, C(INK), .5), 'none').at(0, .05)]
            for i in range(doors): dw = (w-.06)/doors; q = (i-(doors-1)/2)*dw; p += [box(dw-.06, .5, .045, .05, mix(k, [1, 1, 1], .28), 'none', seg=2).at(q, .42, .27), tube([(q-.07, .6, .3), (q-.06, .6, .335), (q+.06, .6, .335), (q+.07, .6, .3)], .018, f[3], sides=7, seg=2, layer='none')]
            s.put(join(p), x, 0, z)
        unit(1.25, .72, 1); unit(2.71, .72, 2); s.put(box(.76, .1, .64, .045, top, 'none', seg=2), 1.25, .81, z+.02); s.put(box(.76, .1, .64, .045, top, 'none', seg=2), 2.71, .81, z+.02)
        # Cocina de leña esmaltada con olla y tetera
        st = [box(.68, .74, .58, .08, WHITE, 'none', seg=2).at(0, .42), box(.7, .1, .62, .04, f[0], 'none', seg=2).at(0, .82), box(.48, .34, .04, .06, f[0], 'none', seg=2).at(0, .36, .28), box(.34, .2, .03, .05, '#ffd07a', 'none', glow=.6).at(0, .36, .3), tube([(-.18, .58, .29), (-.17, .58, .34), (.17, .58, .34), (.18, .58, .29)], .02, f[3], sides=7, seg=2, layer='none')] + [ball(.035, .035, .025, c=f[3], nu=9, nv=6, layer='none').at(i*.14-.21, .7, .3) for i in range(4)]
        st += [lathe([(.15, 0), (.19, .04), (.19, .2), (.2, .21), (.16, .2), (0, .17)], f[2], 20, 'none').at(.15, .87, -.06), tube([(-.05, 1.03, -.06), (-.09, 1.04, -.06)], .03, f[2], sides=7, seg=1, layer='none'), ball(.14, .05, .14, c='#f7b04a', nu=14, nv=7, layer='none').at(.15, 1.06, -.06), ball(.13, .12, .13, c=f[3], nu=16, nv=11, layer='none').at(-.17, .97, .06), tube([(-.29, .98, .06), (-.37, 1.05, .06)], .03, f[3], sides=7, seg=1, layer='none'), ball(.03, c=f[0], nu=8, nv=6, layer='none').at(-.17, 1.1, .06), face(.11, False, .195).at(-.17, .97)]; s.put(join(st), 1.98, 0, z); A('stove', 1.9, 0, -.86); A('stove_look', 1.98, 0, z); s.anchor('pot', 2.13, 1.15, z-.06)
        # Fregadero, pan, tarros y especias en la repisa del muro
        s.put(join([box(.46, .05, .36, .03, '#dff1f4', 'none').at(0, .85), oval(0, 0, .17, .12, '#93cfdf').turn(x=-pi/2).at(0, .878, .01), tube([(0, .86, -.2), (0, 1.13, -.2), (0, 1.17, -.12), (0, 1.09, -.05)], .028, f[3], sides=8, layer='none')]), 1.25, 0, z).soft()
        s.put(join([box(.44, .04, .26, .02, t['wood'], 'wood'), ball(.17, .1, .1, c='#e8a554', nu=16, nv=10, layer='none').at(-.02, .1)] + [tube([(-.1+i*.09, .17, -.05), (-.07+i*.09, .19, .03)], .014, '#fbdc9c', sides=5, seg=1, layer='none') for i in range(3)]), 2.7, .88, z+.06, .2).soft()
        for i, x in enumerate((1.02, 1.2, 1.38, 2.72, 2.92)): s.put(join([lathe([(.075, 0), (.085, .03), (.085, .16), (.07, .18)], mix(C(f[i % 4]), [1, 1, 1], .15), 14, 'none'), lathe([(.075, .18), (.075, .215), (0, .22)], t['wood'], 14, 'wood'), oval(0, .1, .045, .045, WHITE, .087)]), x, 1.01, ZM+.03).soft()
        s.put(s.pot(.105, 0), 2.36, 1.01, ZM+.03).soft(); s.put(s.pot(.1, 1), 1.76, 1.01, ZM+.03).soft()
        # Nevera con carita
        fr = mix(C(t['water']), [1, 1, 1], .42); s.put(join([box(.8, 1.42, .62, .17, fr, 'none', seg=2, sub=.5).at(0, .8), box(.74, .04, .03, .01, mix(fr, C(INK), .25), 'none').at(0, .92, .325), face(.36, False, .338).at(0, 1.18), tube([(-.32, .55, .33), (-.32, .57, .38), (-.32, .78, .38), (-.32, .8, .33)], .025, f[3], sides=7, layer='none'), star(.06, f[0]).at(.12, .66, .35), star(.05, f[3]).at(.25, .5, .35), box(.16, .2, .015, .01, WHITE, 'none').turn(z=.12).at(.02, .42, .34)] + [ball(.09, .08, .09, c=t['trim'], nu=10, nv=8).at(k*.3, .06, q*.2) for k in (-1, 1) for q in (-1, 1)] + [s.pot(.12, 2).at(.18, 1.5), s.basket(.15, ['#f0584d', '#ffc64a', '#9fd060', '#ff9d42']).at(-.18, 1.5)]), 3.49, 0, z+.05); A('fridge', 3.15, 0, -.8); A('fridge_look', 3.49, 0, z)
        # Mesa con mantel y banquetas-seta
        tx, tz = 2.77, .38; cl = lathe([(.6, .3), (.59, .42), (.555, .53), (.49, .555), (0, .555)], f[1], 60, 'none', wave=.05, waves=12); cl.shade(lambda v, c: np.where((v[:, 1] < .37)[:, None], C(f[0]), np.where(((np.hypot(v[:, 0], v[:, 2]) > .37) & (np.hypot(v[:, 0], v[:, 2]) < .5))[:, None], C(f[3]), c))); s.put(cl+lathe([(.27, 0), (.24, .06), (.1, .12), (.1, .5)], t['trim'], 16, 'wood'), tx, 0, tz)
        s.put(join([lathe([(.17, 0), (.22, .02), (.24, .05), (.2, .035), (0, .03)], WHITE, 24, 'none'), oval(0, 0, .14, .14, mix(C(t['water']), [1, 1, 1], .4)).turn(x=-pi/2).at(0, .037)]), tx-.25, .555, tz+.12).soft(); s.put(join([lathe([(.06, 0), (.085, .08), (.06, .16), (.07, .19)], t['water'], 14, 'none')] + [join([tube([(0, 0, 0), (0, .16, 0)], .014, t['leaf'][0], sides=5, seg=1, layer='none'), s.bloom(t['flowers'][i % 3], .1).at(0, .18)]).turn(z=(i-1)*.45).at(0, .16) for i in range(3)]), tx+.12, .555, tz-.18).soft(); s.put(join([lathe([(.06, 0), (.07, .07), (.065, .13), (.05, .125), (0, .1)], f[0], 14, 'none'), tube([(.06, .11, 0), (.115, .08, 0), (.065, .035, 0)], .016, f[0], sides=6, layer='none')]), tx+.24, .555, tz+.18).soft()
        def stool(c): return join([lathe([(.17, 0), (.13, .1), (.12, .26)], WHITE, 16, 'none'), lathe([(.12, .24), (.27, .23), (.3, .29), (.24, .38), (.1, .43), (0, .435)], c, 22, 'none')] + [ball(.045, .02, .045, c=WHITE, nu=9, nv=5, layer='none').at(cos(a)*.17, .405, sin(a)*.17) for a in np.arange(5)*1.256])
        s.put(stool(f[0]).size(.9), 3.58, 0, .82); s.put(stool(f[2]).size(.9), 1.95, 0, .85); A('stool', 1.2, 0, .55); A('stool_seat', 1.95, .39, .85); A('stool_look', 1.95, 0, 3)
        A('food', tx-1.1, 0, tz-.22); A('food_look', tx-.2, .5, tz+.1); A('plate', tx-.25, .61, tz+.12); A('kitchen', 1.25, 0, -.86)
        wx, wz = .5, .84; s.put(join([lathe([(.26, 0), (.3, .04), (.27, .13), (.3, .2), (.27, .21), (.24, .17), (0, .15)], f[2], 26, 'none'), face(.15, False, .30).at(0, .1)]).size(.9), wx, 0, wz); s.disc_water(wx, .162, wz, .225); A('water', wx+.02, 0, wz-.72); A('water_look', wx, 0, wz)
        s.runner(1.97, -.95, 1.55, .52); s.lamps.append((2.1, 1.7, -.4, 1.4))
        # Pared derecha: ventana, cazos y ajos
        s.parts.append(lean(s.shelf(.8, 7).turn(-pi/2).at(-.15, 1.28, -1.1), 1).at(X1)); s.parts.append(lean(join([s.frame(.36, .36, 2)]).turn(-pi/2).at(-.03, 1.52, -1.86), 1).at(X1))
    def disc_water(s, x, y, z, r, foam=0):
        a = np.linspace(0, 2*pi, 25); R, A = np.meshgrid(np.linspace(0, 1, 5), a, indexing='ij'); v = np.stack([x+np.cos(A)*R*r, np.full(A.shape, y), z+np.sin(A)*R*r], -1).reshape(-1, 3); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(5, 25), v[:, [0, 2]], np.stack([R.ravel()**6*.75, np.zeros(R.size)], 1)))

    # ---------- Baño ----------
    def bathroom(s):
        t = s.t; f = t['fabric']; A = s.anchor; bx, bz = 2.36, -4.52; n = 44; a = np.linspace(0, 2*pi, n+1); zk = .6; rx = .88
        prof = [(.66, .1), (.82, .16), (.94, .36), (.97, .56), (1.04, .6), (1.05, .66), (.97, .68), (.90, .6), (.80, .26), (.55, .2), (0, .19)]
        tub = lathe([(q*rx, y) for q, y in prof], WHITE, n, 'none').size(1, 1, zk); r = np.hypot(tub.v[:, 0], tub.v[:, 2]/zk); tub.c[:] = np.where(((tub.v[:, 1] < .575) & (r > .62) & ~((r < .885*rx) & (tub.v[:, 1] > .2)))[:, None], C(f[0]), C(WHITE)); s.put(tub, bx, 0, bz)
        for i in (-1, 1):
            for j in (-1, 1): s.put(ball(.11, .12, .1, c=f[3], layer='none', nu=12, nv=8), bx+i*.56, .09, bz+j*.33)
        s.put(join([s.print_(.12, 1)]), bx, .36, bz+rx*zk*.955); R, B = np.meshgrid(np.linspace(0, 1, 8), a, indexing='ij'); v = np.stack([bx+np.cos(B)*R*rx*.885, np.full(B.shape, .52), bz+np.sin(B)*R*rx*.885*zk], -1).reshape(-1, 3); s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), quads(8, n+1), v[:, [0, 2]], np.stack([R.ravel()**5*.9, np.zeros(R.size)], 1)))
        # Ducha de girasol en la pared del fondo
        s.put(join([tube([(0, .9, 0), (0, 2.02, 0), (0, 2.14, .08), (0, 2.14, .4), (0, 2.08, .5)], .035, f[3], sides=9, layer='none'), lathe([(.04, .1), (.08, .06), (.2, .0), (.19, -.03), (0, -.03)], f[3], 22, 'none').at(0, 2.02, .54)] + [ball(.065, c=c, nu=12, nv=8, layer='none').at(k*.17, 1.05, .05) for k, c in ((-1, f[0]), (1, t['water']))] + [tube([(-.15, 1.05, .04), (.15, 1.05, .04)], .028, f[3], sides=8, seg=1, layer='none')]), bx-.52, 0, Z0+.05).soft(); A('shower', bx-.52, 1.95, bz+.0); A('bath', bx+.05, .32, bz+.02); A('bath_approach', bx+.1, 0, bz+1.1)
        dk = join([ball(.12, .1, .1, c='#ffd23f', nu=16, nv=10, layer='none').at(0, .06), ball(.08, c='#ffd23f', nu=14, nv=10, layer='none').at(.06, .19), ball(.045, .02, .035, c='#ff8f35', nu=9, nv=6, layer='none').at(.14, .18), ball(.013, c=INK, nu=6, nv=5, layer='none').at(.115, .215, .045)]).soft(); s.movers.append(('duck', dk, (bx+.48, .53, bz+.2)))
        s.put(s.window(.64, .7, True, 3), bx+.2, 1.7, Z0+.07)
        # Váter de ganchillo
        ox, oz = 1.13, -4.86; s.put(join([lathe([(.2, 0), (.18, .07), (.16, .17), (.24, .32), (.28, .4), (.28, .45), (.2, .46)], WHITE, 26, 'none').at(0, 0, .08), ball(.33, .05, .33, c=f[2], nu=28, nv=8, layer='none', p=2.4).at(0, .47, .08), box(.56, .52, .24, .09, WHITE, 'none', seg=2).at(0, .7, -.3), box(.62, .09, .3, .04, f[2], 'none', seg=2).at(0, .97, -.3), s.pot(.08, 1).at(.14, 1.01, -.3), face(.2, True, -.178).at(0, .74)]), ox, 0, oz); A('toilet', ox, .5, oz+.1); A('toilet_approach', 1.34, 0, -3.72)
        s.put(join([lathe([(.07, -.08), (.07, .08), (.025, .08)], WHITE, 14, 'none').turn(z=pi/2), tube([(-.13, 0, 0), (.13, 0, 0)], .018, f[3], sides=6, seg=1, layer='none')]), ox, 1.5, Z0+.13).soft()
        # Lavabo y espejo de flor
        lx, lz = 3.52, -5.03; s.put(join([lathe([(.16, 0), (.11, .06), (.09, .32), (.13, .56)], WHITE, 18, 'none'), lathe([(.12, .5), (.29, .6), (.34, .72), (.33, .76), (.27, .74), (.18, .64), (0, .62)], WHITE, 28, 'none'), tube([(0, .74, -.22), (0, .95, -.22), (0, .98, -.12), (0, .9, -.04)], .028, f[3], sides=8, layer='none'), ball(.06, .04, .08, c=f[0], nu=12, nv=7, layer='none').at(.2, .78, .06)]), lx, 0, lz); s.put(join([oval(0, 0, .28, .28, '#ffffff', .03, n=26)]+[ball(.12, .12, .05, c=f[3], nu=12, nv=8, layer='none').at(cos(q)*.33, sin(q)*.33, .02) for q in np.arange(10)*2*pi/10]).soft(), lx, 1.55, Z0+.02).d[:27, 0] = LAYER['pane']/8; A('mirror', lx-.08, 0, -3.95); A('mirror_look', lx, 1, lz)
        s.put(ball(.62, .035, .36, c=f[3], p=2.6, nu=30, nv=8, layer='none', solid=False), bx, .015, bz+1.02); s.put(s.print_(.16, 1).turn(x=-pi/2), bx, .053, bz+1.02); s.anchor('mat', bx+.6, 0, bz+1.12); A('mat_look', bx, 0, bz)
        s.put(s.basket(.24, [f[1], f[2], WHITE, f[0]]), 3.52, 0, -2.52); s.put(s.pot(.16, 5), 3.62, 0, -3.02); s.parts.append(lean(s.towels().turn(-pi/2).at(-.05, 1.6, -3.65), 1).at(X1)); s.parts.append(lean(s.shelf_bath().turn(-pi/2).at(-.14, 1.95, -4.35), 1).at(X1)); s.lamps.append((2.4, 2.0, -4.3, 1.2)); s.lights((XB, 2.35, Z0+.1), (X1+.5, 2.35, Z0+.1), 11, .12)
    def towels(s):
        f = s.t['fabric']; p = [tube([(-.45, 0, .06), (.45, 0, .06)], .025, f[3], sides=8, seg=1, layer='none')]
        for k, c in ((-1, f[0]), (1, f[1])): p += [box(.34, .56, .06, .03, c, 'none', seg=2).at(k*.21, -.26, .07), box(.345, .07, .065, .01, f[3] if k > 0 else WHITE, 'none').at(k*.21, -.42, .07)]
        p[1:] = [q.sway(.45, 0, -.56) for q in p[1:]]
        return join(p).soft()
    def shelf_bath(s): f = s.t['fabric']; return join([box(.8, .07, .24, .03, s.t['wood'], 'wood')] + [lathe([(.055, 0), (.06, .03), (.06, .16), (.025, .2), (.025, .24)], f[i % 4], 14, 'none').at(-.28+i*.14, .035) for i in range(3)] + [box(.26, .08, .18, .035, f[1], 'none', seg=2).at(.22, .075), box(.24, .08, .17, .035, f[0], 'none', seg=2).at(.22, .15)]).soft()
