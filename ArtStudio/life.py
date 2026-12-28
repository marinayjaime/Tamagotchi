"""Lo que la criatura hace por su cuenta: herramientas, cultivos por fases y las trece obras del jardín con el estilo de cada hogar."""
import os, json
from kit import *
from house import oval, flatpoly, face, WHITE, INK
from glb import GLB
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE) + '/Art'
SPAN = 24.
WOOD, DARK, STEEL, CREAM, CORAL, SUN, SKY, LEAF = '#c98f58', '#8f5d3a', '#b9c6d2', '#fff3d9', '#f0705a', '#ffc94d', '#7cc8ec', '#74b84e'
ring = lambda n, r, o=0.: [(cos(a)*r, sin(a)*r, a) for a in np.arange(n)*2*pi/n+o]
B = lambda r, *k, c='#ffffff', nu=14, nv=9, **a: ball(r, *k, c=c, nu=nu, nv=nv, layer='none', **a)

class Works:
    """Obras del jardín. Cada una tiene sitio fijo, punto desde el que se trabaja y tres fases: acopio, a medias y terminada."""
    SITES = {  # id: (x, z, radio que ocupa o None si se puede pisar, dónde se pone)
        'scarecrow': (-3.85, 5.0, .22, (-4.35, 4.6)), 'birdhouse': (.6, 5.86, .16, (.1, 5.5)), 'mushrooms': (-2.4, 7.98, .42, (-2.35, 7.2)), 'ducks': (3.75, 4.15, None, (2.2, 4.7)),
        'statue': (1.26, 5.62, .3, (1.2, 6.35)), 'lanterns': (-3.3, 8.5, None, (-3.9, 8.05)), 'beehive': (1.72, 4.0, .28, (1.1, 3.65)), 'gallery': (3.82, 7.72, .42, (4.1, 8.3)),
        'arch': (0, 8.62, None, (0, 7.9)), 'well': (-4.85, 6.12, .46, (-4.5, 5.2)), 'deck': (1.98, 4.8, None, (1.15, 4.75)), 'windmill': (-5.28, 4.42, .42, (-4.62, 4.25)), 'greenhouse': (5.16, 7.68, .6, (4.7, 6.92)),
    }
    def works(s):
        s.yard, s.cuts = {}, {}
        for name, (x, z, r, at) in s.SITES.items():
            s.anchor('site_'+name, at[0], 0, at[1]); s.anchor(f'site_{name}_look', x, 0, z)
            if r: s.anchor(f'site_{name}_edge', x+r, 0, z)
            done, spin = getattr(s, 'w_'+name)(); w = max(r or .4, .26)
            s.yard[name] = {1: s.started(name, w), 2: s.halfway(done, w, name), 3: done}
            if spin: s.yard[name]['spin'] = spin
        s.anchor('easel', -2.2, 0, 6.42); s.anchor('easel_look', -1.5, 0, 6.62);
    # ---------- Fases ----------
    def pile(s, r):
        """Tablones, piedras y un cubo: lo que ha ido juntando."""
        t = s.t; return [box(r*1.1, .055, .11, .02, mix(C(t['wood']), [1, 1, 1], .1*(i % 2)), 'wood').turn(y=.12*(i-1)).at(-.02, .03+.056*(i//2), r*.1+.12*(i % 2)) for i in range(5)] + [s.rock(.07+.012*(i % 2), i, False).at(r*.5+.09*(i % 2), .04+.07*(i == 2), -r*.3+.1*(i//2)) for i in range(3)]
    def started(s, name, r):
        t = s.t; q = r*.92
        if name == 'ducks': return join([box(.52, .05, .1, .02, mix(C(t['wood']), [1, 1, 1], .1*(i % 2)), 'wood', solid=False).at(0, -.07, -.2+i*.1) for i in range(5)]).soft()
        p = [B(r*1.0, .02, r*.95, c=mix(C(t['path']), C(t['edge']), .35), nu=22, nv=5, solid=False)] + s.pile(r)
        for x, z in ((-q, -q*.8), (q, -q*.8), (q, q*.8), (-q, q*.8)): p += [tube([(x, -.02, z), (x, .24, z)], .022, t['trim'], sides=7, seg=1), B(.032, c=t['fabric'][3], nu=9, nv=6).at(x, .25, z)]
        c = [(-q, .2, -q*.8), (q, .2, -q*.8), (q, .2, q*.8), (-q, .2, q*.8)]
        for i in range(4): a, b = np.array(c[i]), np.array(c[(i+1) % 4]); p.append(tube([a, (a+b)/2-V(0, .025, 0), b], .009, t['fabric'][0], sides=5, layer='none', solid=False))
        return join(p).soft()
    def halfway(s, p, r, name):
        """Andamio y escalera. La obra a medias es la terminada cortada por `cuts` (eje, tope): el navegador la recorta y así no se guarda dos veces."""
        t = s.t; q = p.copy(); hi = q.v[:, 1].max(); lo = max(0, q.v[:, 1].min())
        if name in ('deck', 'ducks'): s.cuts[name] = [0, .05]; return s.pile(.2) and join(s.pile(.22)).at(.3 if name == 'deck' else 0, 0 if name == 'deck' else -.04, 0).soft()
        cut = lo+(hi-lo)*(.56 if name in ('scarecrow', 'arch', 'lanterns') else .5); k = q.v[q.f][:, :, 1].mean(1) < cut; q.f = q.f[k]; q.solid = q.solid[k]; h = min(1.0, cut+.12); x = q.v[np.unique(q.f)][:, 0].max()+.09 if len(q.f) else r; x = min(x, r+.1)
        poles = [tube([(k*x, -.02, z), (k*x, h, z)], .022, t['wood'], sides=7, seg=1) for k in (-1, 1) for z in (-r*.5, r*.5)] + [box(x*2+.14, .04, .11, .015, mix(C(t['wood']), [1, 1, 1], .22), 'wood').at(0, h*.72, r*.5+.05)] + [tube([(k*x, h*.72-.03, -r*.5), (k*x, h*.72-.03, r*.5)], .018, t['wood'], sides=6, seg=1) for k in (-1, 1)]
        ladder = [tube([(k*.075, 0, 0), (k*.06, h*.86, 0)], .016, t['trim'], sides=6, seg=1) for k in (-1, 1)] + [tube([(-.07, h*.86*(i+.7)/5, 0), (.07, h*.86*(i+.7)/5, 0)], .012, t['trim'], sides=5, seg=1) for i in range(4)]
        s.cuts[name] = [1, float(cut)]; return join(poles+[join(ladder).turn(x=-.22).at(x*.45, 0, r*.5+.3)]).soft()
    # ---------- Terminadas ----------
    def w_scarecrow(s):
        t = s.t; f = t['fabric']; hay = '#f1cf6a'; tuft = lambda n, l: join([tube([(0, 0, 0), (cos(i*2.4)*.03, -l*(.8+.2*(i % 2)), sin(i*2.4)*.03)], .011, hay, sides=4, seg=1, layer='none') for i in range(n)])
        p = [tube([(0, -.02, 0), (0, .8, 0)], .04, t['wood'], sides=8, seg=1), tube([(-.42, .64, 0), (.42, .64, 0)], .032, t['wood'], sides=8, seg=1), lathe([(.25, .26), (.19, .5), (.12, .7), (0, .74)], f[2], 18, 'none', wave=.04)]
        for k in (-1, 1): p += [B(.17, .075, .085, c=f[2], p=2.6).at(k*.2, .64), join([tuft(6, .13)]).turn(z=k*1.5).at(k*.38, .64), oval(k*.09, .42, .055, .055, f[3], .205), B(.02, c=INK, nu=7, nv=5).at(0, .42+.11*k, .2)]
        p += [tuft(9, .12).at(0, .3), B(.205, .185, .185, c='#f6d9a2', nu=20, nv=13).at(0, .9), face(.2, False, .195).at(0, .89), lathe([(.33, 0), (.34, .03), (.17, .05), (.15, .2), (.06, .26), (0, .27)], '#e8b04e', 22, 'none', wave=.03, waves=7).turn(z=.12).at(0, 1.02), tube([(cos(a)*.17, 1.09, sin(a)*.17) for a in np.linspace(0, 2*pi, 17)], .03, f[0], sides=6, seg=1, caps=False, layer='none'), s.bloom(t['flowers'][1], .09).at(.13, 1.13, .13)]
        bird = [B(.075, .07, .09, c='#5a6fae').at(0, .06), B(.05, c='#5a6fae').at(0, .13, .05), tube([(0, .13, .09), (0, .125, .13)], [.018, .004], SUN, sides=6, seg=1, layer='none'), *[B(.011, c=INK, nu=6, nv=5).at(k*.03, .145, .09) for k in (-1, 1)]]; p.append(join(bird).turn(y=.6).at(-.34, .68)); return join(p), None
    def w_birdhouse(s):
        t = s.t; f = t['fabric']; p = [tube([(0, -.03, 0), (0, .86, 0)], [.05, .04], t['trim'], sides=9, seg=1), box(.36, .05, .32, .02, t['trim']).at(0, .87), box(.3, .3, .26, .05, f[1], 'none', seg=2).at(0, 1.04), oval(0, 1.06, .062, .062, INK, .134), tube([(cos(a)*.07, 1.06+sin(a)*.07, .134) for a in np.linspace(0, 2*pi, 17)], .015, f[3], sides=6, seg=1, caps=False, layer='none'), tube([(0, .95, .12), (0, .95, .22)], .013, t['trim'], sides=6, seg=1)]
        for k in (-1, 1): p += [box(.3, .045, .38, .02, t['roof'], 'wood', seg=2).turn(z=-k*.72).at(k*.11, 1.27), oval(k*.09, .97, .03, .02, BL, .133)]
        p += [flatpoly([(-.13, 1.17), (.13, 1.17), (0, 1.31)], f[1], .12), B(.035, c=f[3], nu=9, nv=7).at(0, 1.36, .17)] + [s.leaf(.2, .05, t['leaf'][i % 3], .7, 5).turn(y=i*1.1).at(.02, 0) for i in range(5)] + [s.bloom(t['flowers'][i % 3], .07).at(x, .16+.05*(i % 2), z) for i, (x, z) in enumerate(((.12, .06), (-.1, .1), (.02, .14)))]
        b = [B(.06, .055, .075, c=f[0]).at(0, .05), B(.045, c=f[0]).at(0, .11, .04), B(.035, .03, .05, c=f[1]).at(0, .04, .035), tube([(0, .11, .08), (0, .105, .11)], [.014, .003], SUN, sides=6, seg=1, layer='none'), *[B(.009, c=INK, nu=6, nv=5).at(k*.024, .125, .07) for k in (-1, 1)], B(.02, .012, .05, c=f[0]).turn(x=.5).at(0, .07, -.08)]; p.append(join(b).turn(y=-.5).at(.13, 1.24, .03)); return join(p), None
    def w_mushrooms(s):
        t = s.t; f = t['fabric']; p = [B(.44, .025, .42, c=mix(C(t['ground'][0]), C(t['leaf'][2]), .5), nu=26, nv=5)]
        for i, (x, z, a) in enumerate(ring(7, .33, .3)): p.append(s.mushlamp(.26+.13*((i*3) % 4)/3, .13+.03*(i % 3), [f[0], f[3], f[2]][i % 3]).turn(y=i).at(x, 0, z*.92))
        p += [lathe([(.15, 0), (.135, .05), (.13, .14), (.12, .16)], t['dark'], 18, 'wood'), lathe([(.125, .155), (.12, .168), (0, .17)], '#f3d7a4', 18, 'none')] + [tube([(cos(a)*q, .172, sin(a)*q) for a in np.linspace(0, 2*pi, 15)], .005, DARK, sides=4, seg=1, caps=False, layer='none') for q in (.045, .085)]
        s.lamps.append((s.SITES['mushrooms'][0], .35, s.SITES['mushrooms'][1], 0)); return join(p), None
    def w_ducks(s):
        t = s.t; f = t['fabric']; raft = [box(.5, .05, .1, .02, mix(C(t['wood']), [1, 1, 1], .1*(i % 2)), 'wood').at(0, -.07, -.2+i*.1) for i in range(5)] + [box(.3, .2, .28, .05, f[1], 'none', seg=2).at(0, .05), oval(0, .03, .07, .085, INK, .146)] + [box(.24, .035, .36, .015, t['roof'], 'wood', seg=2).turn(z=-k*.62).at(k*.09, .2) for k in (-1, 1)]
        def duck(k, c): return join([B(.12, .085, .15, c=c, nu=16, nv=10).at(0, .03), B(.05, .045, .06, c=c).turn(x=-.6).at(0, .08, -.13), B(.08, c=c, nu=15, nv=10).at(0, .16, .09), B(.045, .018, .04, c='#ff9a3d', nu=10, nv=6).at(0, .145, .17), *[B(.013, c=INK, nu=7, nv=5).at(q*.045, .18, .15) for q in (-1, 1)], *[B(.03, .05, .09, c=mix(C(c), [1, .8, .4], .3)).at(q*.115, .05, -.01) for q in (-1, 1)]]).size(k)
        flock = [duck(k, c).turn(y=pi/2-a).at(cos(a)*q*1.18, -.07, sin(a)*q*.86) for a, q, k, c in ((0, .56, 1.15, '#ffffff'), (-.62, .54, .7, '#ffd84a'), (-1.08, .54, .62, '#ffd84a'), (-1.5, .54, .62, '#ffe27a'))]
        return join(raft).soft(), {'part': [d.soft() for d in flock], 'kind': 'swim', 'at': (0, 0, 0)}
    def w_statue(s):
        t = s.t; g, l = '#f4c04a', '#ffdc83'; st = mix(C(t['rock']), [1, 1, 1], .35); p = [box(.5, .1, .5, .04, st, 'stone', seg=2).at(0, .05), box(.38, .24, .38, .05, mix(C(st), [1, 1, 1], .3), 'stone', seg=2).at(0, .21), box(.44, .06, .44, .025, st, 'stone', seg=2).at(0, .35), oval(0, .2, .07, .07, g, .195), s.motif(.05).at(0, .2, .2)]
        p += [B(.14, .15, .13, c=g, nu=18, nv=12).at(0, .5), B(.17, .15, .15, c=g, nu=20, nv=13).at(0, .73), face(.17, True, .155).at(0, .71)] + [q for k in (-1, 1) for q in (B(.05, .085, .035, c=g).turn(z=-k*.35).at(k*.1, .88), B(.026, .05, .02, c=l).turn(z=-k*.35).at(k*.1, .885, .025), B(.055, .035, .07, c=g).at(k*.08, .39, .07), B(.035, .075, .035, c=g).turn(z=k*2.45).at(k*.13, .6, .03))]
        p += [star(.085, l, glow=.35).at(0, 1.0, .02), B(.018, c=l).at(0, .91)] + [s.bloom(t['flowers'][i % 3], .075).at(x, .06, .3) for i, x in enumerate((-.2, .02, .21))]; return join(p), None
    def w_lanterns(s):
        t = s.t; f = t['fabric']; X = [-2.15, 0, 2.15]; p = []; zz = lambda x: .1*x/2.6
        for x in X: p += [tube([(x, -.05, zz(x)), (x, .98, zz(x))], .036, t['trim'], sides=9, seg=1), B(.055, c=f[3], nu=11, nv=8).at(x, 1.0, zz(x)), s.bloom(t['flowers'][1], .08).at(x, .04, zz(x)+.08)]
        for a, b in ((0, 1), (1, 2)):
            pts = [(X[a]+(X[b]-X[a])*u, .95-.24*sin(pi*u), zz(X[a]+(X[b]-X[a])*u)) for u in np.linspace(0, 1, 9)]; p.append(tube(pts, .011, INK, sides=5, layer='none', solid=False, sway=.12))
            for i, u in enumerate((.14, .32, .5, .68, .86)): x = X[a]+(X[b]-X[a])*u; y = .95-.24*sin(pi*u); p.append(join([B(.085, .095, .085, c=[f[0], f[3], f[2], f[1]][(i+a*2) % 4], nu=14, nv=10, glow=.62, p=2.5).at(0, -.12), lathe([(.045, -.035), (.045, -.02), (0, -.015)], t['trim'], 12, 'none'), lathe([(.04, -.225), (.04, -.21), (0, -.205)], t['trim'], 12, 'none'), tube([(0, -.22, 0), (0, -.29, 0)], .01, f[3], sides=5, seg=1, layer='none')]).at(x, y, zz(x)))
        o = join(p); o.d[:, 1] = np.where(o.v[:, 1] > .4, np.maximum(o.d[:, 1], .10), 0); return o.soft(), None
    def w_beehive(s):
        t = s.t; hay = '#efb851'; p = [box(.5, .05, .42, .02, t['wood'], seg=2).at(0, .3)] + [tube([(x, -.02, z), (x*.9, .29, z*.9)], .026, t['wood'], sides=7, seg=1) for x in (-.2, .2) for z in (-.15, .15)]
        for i, (y, r) in enumerate(((.36, .2), (.43, .205), (.5, .195), (.57, .17), (.635, .125), (.69, .07))): p.append(B(r, .045, r, c=mix(C(hay), [1, .95, .7], .28*(i % 2)), nu=24, nv=8, p=2.4).at(0, y))
        p += [oval(0, .4, .045, .05, INK, .212), tube([(cos(a)*.055, .4+sin(a)*.06, .208) for a in np.linspace(0, 2*pi, 15)], .013, DARK, sides=5, seg=1, caps=False, layer='none'), lathe([(.045, .0), (.055, .03), (.05, .075), (.04, .085)], '#f7a823', 14, 'none').at(.19, .325, .1), lathe([(.045, .085), (.045, .105), (0, .108)], t['fabric'][0], 14, 'none').at(.19, .325, .1)] + [s.bloom(t['flowers'][i % 3], .075).at(x, .07, z) for i, (x, z) in enumerate(((-.24, .2), (.22, .22), (0, .25)))]
        def bee(k): return join([B(.032, .03, .045, c=SUN, nu=11, nv=8), B(.0335, .0315, .012, c=INK, nu=11, nv=6).at(0, 0, .004), B(.031, .029, .01, c=INK, nu=11, nv=6).at(0, 0, -.022)]+[B(.03, .008, .02, c='#ffffff', nu=8, nv=5).turn(z=q*.5).at(q*.032, .034, 0) for q in (-1, 1)])
        return join(p), {'part': [bee(i).soft() for i in range(4)], 'kind': 'bees', 'at': (0, .55, .1)}
    def w_gallery(s):
        t = s.t; f = t['fabric']; p = [tube([(k*.46, -.03, 0), (k*.46, 1.02, 0)], .036, t['wood'], sides=8, seg=1) for k in (-1, 1)] + [box(1.0, .06, .05, .02, t['wood'], seg=2).at(0, y) for y in (.24, .93)] + [box(.9, .64, .025, .01, mix(C(t['wall']), [1, 1, 1], .2), 'none').at(0, .585, -.01)] + [box(1.2, .045, .24, .02, t['roof'], seg=2).turn(x=k*.6).at(0, 1.06, k*.095) for k in (-1, 1)]
        for i, (x, y, w, h) in enumerate(s.FRAMES): p += [box(w+.05, h+.05, .03, .012, [f[0], f[3], t['trim']][i], 'none').at(x, y, .015), box(w, h, .012, .003, CREAM, 'none').at(x, y, .028)]
        p += [s.bloom(t['flowers'][i % 3], .08).at(x, .05, .12) for i, x in enumerate((-.4, -.28, .33))]; return join(p), None
    FRAMES = ((-.285, .59, .22, .3), (0, .6, .27, .36), (.285, .59, .22, .3))
    def w_arch(s):
        t = s.t; w = .6; H = 1.12; pts = [(-w, -.03, 0), (-w, .55, 0), (-w, .95, 0)]+[(-cos(a)*w, H+sin(a)*.5, 0) for a in np.linspace(.12, pi-.12, 9)]+[(w, .95, 0), (w, .55, 0), (w, -.03, 0)]
        p = [tube([(x, y, z+q*.13) for x, y, z in pts], .028, mix(C(t['wood']), [1, 1, 1], .45), sides=7, seg=2, layer='none') for q in (-1, 1)] + [tube([(k*w, y, -.13), (k*w, y, .13)], .02, t['wood'], sides=6, seg=1) for k in (-1, 1) for y in (.2, .45, .7, .95)]
        P = np.array(pts, float); T_ = np.linspace(1.2, len(P)-2.2, 17); g = np.random.default_rng(3)
        for i, u in enumerate(T_):
            a = int(u); q = P[a]*(1-u+a)+P[a+1]*(u-a); p.append(s.clump(.13+.035*(i % 3), t['leaf'][i % 3], 5, i).at(*q)); d = q-V(0, .9, 0); d = d/np.linalg.norm(d)
            if i % 2 == 0: p.append(s.bloom(t['flowers'][(i//2) % 3], .11).at(*(q+V(d[0]*.05, d[1]*.05+.02, .15))))
            else: p.append(s.bloom(t['flowers'][(i//2+1) % 3], .075).at(*(q+V(-d[0]*.02, -d[1]*.03, .16))))
        p += [join([box(.4, .15, .03, .03, t['wood'], 'wood', seg=2), s.motif(.045).at(0, 0, .02)]+[tube([(k*.13, .06, 0), (k*.13, .17, 0)], .008, INK, sides=5, seg=1, layer='none') for k in (-1, 1)]).at(0, 1.3, .06)]; o = join(p); o.d[:, 1] = np.where(o.v[:, 1] > .7, .06, 0); return o.soft(), None
    def w_well(s):
        t = s.t; f = t['fabric']; p = []; g = np.random.default_rng(4)
        for k in range(3):
            for i, (x, z, a) in enumerate(ring(11, .33, k*.28)): p.append(B(.105, .075, .075, c=mix(C(t['rock']), [1, 1, 1], .32*g.random()), nu=11, nv=8, p=2.8).turn(y=pi/2-a).at(x, .06+k*.125, z))
        p += [lathe([(.36, .37), (.4, .4), (.4, .44), (.25, .45), (.24, .4)], mix(C(t['rock']), [1, 1, 1], .5), 26, 'stone'), lathe([(.27, .3), (.0, .3)], t['water'], 20, 'none'), lathe([(.26, .27), (.26, .42)], mix(C(t['rock']), [0, 0, 0], .35), 20, 'none')]
        p += [tube([(k*.33, .4, 0), (k*.33, 1.12, 0)], .034, t['wood'], sides=8, seg=1) for k in (-1, 1)] + [tube([(-.37, .92, 0), (.41, .92, 0)], .026, t['trim'], sides=8, seg=1), tube([(.41, .92, 0), (.43, .82, 0), (.5, .82, 0)], .016, INK, sides=6, seg=1, layer='none'), tube([(-.02, .92, 0), (-.02, .66, 0)], .012, CREAM, sides=6, seg=1, layer='none'), B(.05, .045, .05, c=CREAM, nu=12, nv=7).at(-.02, .92)]
        p += [join([lathe([(.06, 0), (.085, .13), (.08, .135), (.055, .03), (0, .03)], t['wood'], 16, 'wood'), tube([(cos(a)*.082, .1, sin(a)*.082) for a in np.linspace(0, 2*pi, 15)], .009, INK, sides=5, seg=1, caps=False, layer='none'), tube([(-.08, .13, 0), (0, .2, 0), (.08, .13, 0)], .008, INK, sides=5, layer='none')]).at(-.02, .47)] + [box(.9, .045, .36, .02, mix(C(t['roof']), [1, 1, 1], .0), 'wood', seg=2).turn(x=k*.62).at(0, 1.2, k*.14) for k in (-1, 1)] + [B(.045, c=f[3], nu=10, nv=7).at(k*.44, 1.31) for k in (-1, 1)]
        return join(p + [s.bloom(t['flowers'][i % 3], .085).at(x, .05, z) for i, (x, z) in enumerate(((-.36, .3), (.34, .32), (-.18, .42)))]), None
    def w_deck(s):
        t = s.t; f = t['fabric']; p = [box(.16, .05, .78, .02, mix(C(t['wood']), [1, 1, 1], .16*(i % 2)), 'wood', seg=1).at(-.44+i*.172, .045) for i in range(6)] + [box(1.08, .05, .09, .02, t['trim'], 'wood').at(0, .035, k*.4) for k in (-1, 1)]
        p += [oval(0, 0, .2, .2, f[0], .0, n=24).turn(x=-pi/2).at(-.28, .076, .16), oval(0, 0, .13, .13, f[1], .0, n=22).turn(x=-pi/2).at(-.28, .08, .16)] + [tube([(cos(a)*q, .085+.0*a, sin(a)*q) for a in np.linspace(0, 2*pi, 15)], .015, CREAM, sides=6, seg=1, caps=False, layer='none').at(-.38, 0, -.26) for q in (.035, .07)]; return join(p).soft(), None
    def w_windmill(s):
        t = s.t; f = t['fabric']; p = [lathe([(.4, -.03), (.4, .06), (.35, .1), (.29, .7), (.25, 1.12), (.27, 1.16)], mix(C(t['wall']), [1, 1, 1], .35), 26, 'none'), lathe([(.41, -.02), (.42, .1), (.37, .13)], mix(C(t['rock']), [1, 1, 1], .2), 26, 'stone'), lathe([(.33, 1.13), (.34, 1.18), (.24, 1.36), (.09, 1.5), (0, 1.53)], t['roof'], 24, 'none'), B(.045, c=f[3], nu=10, nv=8).at(0, 1.55)]
        p += [box(.2, .3, .05, .05, t['trim'], seg=2).at(0, .24, .34), box(.14, .25, .05, .04, f[2], 'none', seg=2).at(0, .23, .355), B(.015, c=f[3], nu=7, nv=5).at(.04, .23, .385), oval(0, .7, .085, .085, f[1], .297, n=20), oval(0, .7, .06, .06, '#ffe08a', .3, n=18, glow=.5), box(.12, .012, .012, .004, t['trim']).at(0, .7, .303), box(.012, .12, .012, .004, t['trim']).at(0, .7, .303)] + [oval(0, 0, .035, .05, f[0], .0).turn(y=a).at(sin(a)*.305, .5, cos(a)*.305) for a in (-.8, .8, -1.3, 1.3)]
        p += [tube([(0, 1.22, .2), (0, 1.22, .42)], .03, t['trim'], sides=8, seg=1)] + [s.bloom(t['flowers'][i % 3], .085).at(x, .05, .42) for i, x in enumerate((-.3, .26, .36))]; b = []
        for i in range(4): b.append(join([box(.035, .56, .02, .008, t['trim']).at(0, .3), box(.15, .4, .016, .02, f[0] if i % 2 else f[1], 'none', seg=2).at(.075, .36, -.004)]+[box(.16, .014, .024, .004, t['trim']).at(.07, y) for y in (.2, .36, .52)]).turn(z=i*pi/2))
        return join(p), {'part': [join(b+[B(.055, .055, .04, c=f[3], nu=12, nv=8)]).soft()], 'kind': 'spin', 'at': (0, 1.22, .43)}
    def w_greenhouse(s):
        t = s.t; f = t['fabric']; W, D, H = .54, .36, .66; fr = mix(C(t['wood']), [1, 1, 1], .55); gl = mix(C(t['water']), [1, 1, 1], .72); p = [box(W*2+.1, .1, D*2+.08, .03, mix(C(t['rock']), [1, 1, 1], .25), 'stone', seg=2).at(0, .05)]
        bar = lambda a, b, r=.024: tube([a, b], r, fr, sides=7, seg=1, layer='none')
        p += [bar((x, .08, z), (x, H, z)) for x in (-W, 0, W) for z in (-D, D) if not (x == 0 and z > 0)] + [bar((-W, y, z), (W, y, z)) for y in (H,) for z in (-D, D)] + [bar((-W-.02, H+.34, 0), (W+.02, H+.34, 0), .03)] + [bar((x, H, z), (x, H+.34, 0)) for x in (-W, -W/2, 0, W/2, W) for z in (-D, D)] + [bar((k*W, y, -D), (k*W, y, D)) for k in (-1, 1) for y in (.38, H)]
        p += [box(W*2-.02, H-.1, .014, .004, gl, 'none').at(0, H/2+.05, -D), *[box(.014, H-.1, D*2-.02, .004, gl, 'none').at(k*W, H/2+.05) for k in (-1, 1)]] + [box(W*2-.02, .012, np.hypot(D, .34), .004, gl, 'none').turn(x=.757).at(0, H+.165, D/2)]*0 + [box(W*2-.02, .012, float(np.hypot(D, .34))-.02, .004, gl, 'none').turn(x=-.757).at(0, H+.165, -D/2)]
        p += [box(W*2-.1, .035, .2, .012, t['wood'], seg=2).at(0, .36, -.22)] + [s.pot(.075, i, i).at(x, .1 if z > -.1 else .375, z) for i, (x, z) in enumerate(((-.38, -.22), (-.13, -.22), (.13, -.22), (.38, -.22), (-.34, .12), (.36, .1)))] + [s.bloom(t['flowers'][i % 3], .1).at(x, H+.3, .1) for i, x in enumerate((-.4, .4))] + [star(.07, f[3], glow=.5).at(0, H+.42)]; return join(p), None
BL = '#ff9d92'

# ---------- Piezas comunes ----------
def made():
    """Herramientas, caballete, bloques, pelota y mala hierba: esculpidos (`props.py`)."""
    from props import sculpted
    out = {k: p for k, p in sculpted().items() if not k.startswith('food_') and k != 'kit_snack'}; w = out['bit_weed']; w.d[:, 1] = np.clip(w.v[:, 1]/.3, 0, 1)*.3; return out
def dishes():
    """`Art/props/food.glb.gz`: cada comida tal como sale en la mesa."""
    from props import sculpted
    g = GLB(); top = g.node('food'); F = {k: p for k, p in sculpted().items() if k.startswith('food_')}
    for k, p in F.items(): put(g, top, k, p)
    out = g.save(OUT+'/props/food.glb.gz'); return {'id': 'food', 'file': 'props/food.glb.gz', **out, 'triangles': sum(len(p.f) for p in F.values()), 'vertices': sum(len(p.v) for p in F.values()), 'meshCount': len(F), 'attachments': [], 'animations': {}}

CROPS = ('radish', 'lettuce', 'carrot', 'strawberry', 'pea', 'tomato', 'sunflower', 'corn', 'blueberry', 'pumpkin', 'melon', 'starfruit', 'artichoke', 'pepper', 'mushroom', 'romanesco')
GRID = {'radish': (4, 3), 'lettuce': (3, 2), 'carrot': (4, 3), 'strawberry': (4, 2), 'pea': (3, 2), 'tomato': (3, 2), 'sunflower': (3, 2), 'corn': (4, 2), 'blueberry': (3, 2), 'pumpkin': (2, 1), 'melon': (2, 1), 'starfruit': (2, 1), 'artichoke': (2, 2), 'pepper': (3, 2), 'mushroom': (3, 2), 'romanesco': (2, 2)}
def blade(l, w, c, up=.7, bend=.5, n=5):
    """Hoja que sale del suelo: `up` cuánto se levanta, `bend` cuánto cae la punta."""
    y = np.linspace(0, 1, n); a = up*1.5-y*bend*1.6; x, h = np.concatenate([[0], np.cumsum(np.cos(a[:-1])*l/(n-1))]), np.concatenate([[0], np.cumsum(np.sin(a[:-1])*l/(n-1))]); W = w*np.sin(pi*np.clip(y*.9+.06, 0, 1)**.8); P = np.stack([np.stack([x, h-abs(q)*W*.15, q*W], -1) for q in (-1, 0, 1)], 1); cc = np.array([mix(C(c), [1, 1, .7], .3 if j == 1 else 0) for _ in y for j in range(3)]); return sheet(P, cc, 'none', solid=False)
def whorl(n, *a, o=0., **k): return [blade(*a, **k).turn(y=i*2*pi/n+o+(i % 3)*.12) for i in range(n)]
def crop(id, stage):
    """Una planta. Fases: young (2), grown (3), ripe (4). El suelo está en y = 0."""
    k = {'young': .55, 'grown': .88, 'ripe': 1.}[stage]; ripe = stage == 'ripe'; g = ['#7dbb4c', '#92cb5b', '#5fa347']; p = []
    stem = lambda h, r=.014, c='#6fa648', x=0, z=0: tube([(x, -.02, z), (x*1.1, h*.5, z), (x, h, z)], r, c, sides=6, layer='none')
    if id == 'radish': p = whorl(5, .2*k, .05*k, g[0], up=.85, bend=.45) + ([B(.06, .055, .06, c='#ec4f7d').at(0, .015), B(.03, .02, .03, c='#ffd7e4', nu=9, nv=6).at(0, .066)] if ripe else [])
    elif id == 'carrot': p = [q for i in range(6) for q in (blade(.24*k, .022*k, g[i % 3], up=.95, bend=.25+.05*(i % 2)).turn(y=i*1.05), blade(.15*k, .03*k, g[(i+1) % 3], up=.6, bend=.3).turn(y=i*1.05+.5))] + ([B(.05, .045, .05, c='#ff8a33').at(0, .015), B(.022, .012, .022, c='#d96a1c', nu=9, nv=6).at(0, .055)] if stage != 'young' else [])
    elif id == 'lettuce': p = [B(.17*k, .07*k, .17*k, c=g[0], nu=16, nv=8, lump=.09, seed=1, solid=False).at(0, .05*k), B(.13*k, .1*k, .13*k, c='#a9d96c', nu=16, nv=9, lump=.11, seed=2, solid=False).at(0, .09*k)] + ([B(.08, .08, .08, c='#d5f09b', nu=13, nv=9, lump=.12, seed=3, solid=False).at(0, .14)] if ripe else []) + whorl(6, .18*k, .085*k, '#8fce5e', up=.5, bend=.1)
    elif id == 'strawberry': p = whorl(6, .16*k, .065*k, g[2], up=.75, bend=.55) + whorl(4, .11*k, .05*k, g[0], o=.4, up=1.0, bend=.3) + ([flower('#ffffff', SUN, .035).turn(x=.5).at(x, .13, z) for x, z in ((.08, .07), (-.07, .08))] if stage == 'grown' else []) + ([q for x, y, z in ((.1, .06, .08), (-.09, .055, .09), (0, .045, .12), (.13, .05, -.03)) for q in (B(.038, .046, .038, c='#f0383f', nu=11, nv=8).at(x, y, z), B(.03, .01, .03, c=g[1], nu=8, nv=5).at(x, y+.042, z))] if ripe else [])
    elif id == 'pea':
        H = .52*k; p = [tube([(.0, -.02, -.03), (0, H+.04, -.03)], .012, WOOD, sides=6, seg=1), tube([(cos(u*9)*.035, u*H, sin(u*9)*.035) for u in np.linspace(0, 1, 9)], .011, g[1], sides=5, seg=2, layer='none')] + [blade(.09, .05, g[i % 3], up=.4, bend=.3).turn(y=i*2.1).at(0, .06+i*H*.105, 0) for i in range(8)] + ([flower('#ffffff', '#f5b8d8', .03).turn(x=.9).at(cos(i*2)*.05, .2+.1*i, .05) for i in range(3)] if stage == 'grown' else []) + ([B(.018, .062, .018, c='#a6dd62', nu=9, nv=8).turn(z=.3*(-1)**i).at(cos(i*1.9)*.065, .15+.075*i, .045+.02*(i % 2)) for i in range(5)] if ripe else [])
    elif id == 'tomato':
        H = .5*k; p = [tube([(0, -.02, -.03), (0, H+.06, -.03)], .013, WOOD, sides=6, seg=1), stem(H*.95)] + [q for i in range(5) for q in (B(.085*k, .05*k, .075*k, c=g[i % 3], nu=11, nv=7, lump=.1, seed=i, solid=False).at(cos(i*2.4)*.075*k, .1+i*H*.19, sin(i*2.4)*.07*k),)] + [q for i, (x, y, z) in enumerate(((.08, .15, .09), (-.08, .24, .08), (.05, .33, .085), (-.04, .11, .1), (.0, .43, .06))) if stage != 'young' for q in (B(.042 if ripe else .028, .038 if ripe else .026, c='#ee3f35' if ripe and i != 3 else '#ffa23c' if ripe else '#b5d866', nu=11, nv=8).at(x*k, y*k, z*k), B(.02, .007, .02, c=g[2], nu=7, nv=4).at(x*k, (y+.037)*k, z*k))]
    elif id == 'sunflower':
        H = .62*k; p = [stem(H, .018)] + [blade(.17*k, .07*k, g[i % 3], up=.45, bend=.45).turn(y=i*2.4).at(0, .1+.1*i*k) for i in range(4)]
        if stage == 'young': p.append(B(.045, .05, .045, c=g[1], nu=10, nv=8).at(0, H+.02))
        else: r = .15 if ripe else .09; p.append(join([B(r*.32, r*.13, r*.2, c='#ffc62e' if j else '#ffb01f', nu=8, nv=5, solid=False).at(r*(.72-.08*(1-j))).turn(y=i*2*pi/11+j*.28).at(0, -.008*(1-j)) for j in (0, 1) for i in range(11)]+[B(r*.5, r*.16, r*.5, c='#7a4a2a', nu=16, nv=7).at(0, .012), B(r*.3, r*.17, r*.3, c='#96602f', nu=12, nv=6).at(0, .016)]).turn(x=1.15).at(0, H+.02, .03))
    elif id == 'corn':
        H = .66*k; p = [stem(H, .02, g[1])] + [blade(.3*k, .035*k, g[i % 3], up=.8, bend=.6, n=6).turn(y=i*pi+.4*(i % 3)).at(0, .05+.09*i*k) for i in range(6)] + ([tube([(0, H, 0), (cos(i*1.6)*.05, H+.1, sin(i*1.6)*.05)], .007, '#efd07a', sides=4, seg=1, layer='none') for i in range(5)] if stage != 'young' else []) + ([q for s_, y in ((1, .26), (-1, .38)) for q in (B(.035, .095, .035, c='#ffd23e', nu=11, nv=9).turn(z=-s_*.4).at(s_*.065, y, .03), blade(.15, .045, g[1], up=.95, bend=.1).turn(y=0 if s_ > 0 else pi).at(s_*.02, y-.09, .02))] if ripe else [])
    elif id == 'blueberry': p = [B(.15*k, .13*k, .14*k, c=g[2], nu=14, nv=9, lump=.08, seed=5, solid=False).at(0, .15*k), B(.1*k, .09*k, .1*k, c=g[0], nu=12, nv=8, lump=.1, seed=6, solid=False).at(.09*k, .2*k, .03), B(.095*k, .09*k, .09*k, c=g[1], nu=12, nv=8, lump=.1, seed=7, solid=False).at(-.09*k, .19*k, .04), stem(.1, .02, DARK)] + ([B(.024, c=['#4f63c9', '#6377dd', '#3f50ac'][i % 3] if ripe else '#d9e7a8', nu=9, nv=7).at(cos(i*2.4)*.13*k, (.12+.02*i % .2)*k+.02, abs(sin(i*2.4))*.1*k+.06) for i in range(11)] if stage != 'young' else [])
    elif id in ('pumpkin', 'melon'):
        r = {'young': 0, 'grown': .09, 'ripe': .19}[stage]; a, b = ('#f28b2e', '#ffa447') if id == 'pumpkin' else ('#6fb64f', '#a9d873'); p = [tube([(-.24*k, .01, .1), (-.1, .05, .14), (.08, .02, .1), (.26*k, .01, -.06)], .013, g[2], sides=5, layer='none')] + [blade(.17*k, .1*k, g[i % 3], up=.55, bend=.5).turn(y=i*1.05+.3).at(cos(i*1.05)*.14*k, .02, sin(i*1.05)*.13*k) for i in range(6)]
        if stage == 'young': p.append(flower('#ffd24a', '#ff9f2e', .05).turn(x=.6).at(.05, .1, .1))
        elif id == 'pumpkin': p += [B(r*.56, r*.72, r*.56, c=[a, b][i % 2], nu=11, nv=9).at(cos(i*pi/4)*r*.52, r*.66, sin(i*pi/4)*r*.52) for i in range(8)] + [tube([(0, r*1.2, 0), (.015, r*1.55, 0), (r*.25, r*1.65, 0)], r*.11, g[2], sides=6, layer='none')]
        else: m = B(r*.95, r*.86, r*.95, c=a, nu=26, nv=14).at(0, r*.8); m.shade(lambda v, c: np.where((np.sin(np.arctan2(v[:, 0], v[:, 2])*8+np.sin(v[:, 1]*40)*.5) > .25)[:, None], C(b), C(a))); p += [m, tube([(0, r*1.6, 0), (.02, r*1.85, 0)], r*.09, g[2], sides=6, seg=1, layer='none')]
    elif id == 'starfruit':
        H = .5*k; p = [stem(H*.7, .03, '#a57ac9')] + [B(.15*k-.02*i, .11*k, .14*k-.02*i, c=['#8f7be0', '#a892f0', '#7c69cf'][i % 3], nu=13, nv=8, lump=.09, seed=i, solid=False).at((-.1, .11, 0)[i]*k, (.62, .66, .88)[i]*H, (.02, 0, 0)[i]) for i in range(3)] + ([star(.06 if ripe else .035, '#ffe05a' if ripe else '#d9e58a', .4, glow=.55 if ripe else 0).turn(z=i*.4).at(x*k, y*H, .13*k) for i, (x, y) in enumerate(((-.13, .5), (.13, .55), (0, .75), (-.04, .42), (.06, .98)))] if stage != 'young' else [])
    elif id == 'artichoke':
        H = .34*k; p = [q for i in range(8) for q in [blade(.34*k, .11*k, ['#8fb87a', '#a9cc92', '#7da468'][i % 3], up=.95, bend=.6, n=6).turn(y=i*pi/4+.1*(i % 2))]]+[stem(H*(1 if stage != 'young' else .3), .022)]
        if stage != 'young': r = .05 if stage == 'grown' else .095; p += [join([B(r, r*1.1, r, c='#7fae5a', nu=12, nv=9)]+[B(r*.42, r*.62, r*.16, c=mix(C('#8cbf68'), C('#a274b4'), .15+.28*j), nu=8, nv=6).turn(x=.5-.32*j).at(0, r*(-.25+.5*j), r*(.86-.24*j)).turn(y=(i+.5*(j % 2))*2*pi/(7-j)) for j in range(3) for i in range(7-j)]).at(0, H+r*.6)]
    elif id == 'pepper':
        H = .42*k; p = [stem(H, .016)]+[B(.095*k, .055*k, .085*k, c=g[i % 3], nu=11, nv=7, lump=.1, seed=i+20, solid=False).at(cos(i*2.4)*.08*k, .14+i*H*.17, sin(i*2.4)*.075*k) for i in range(5)]+[blade(.12*k, .055*k, g[i % 3], up=.4, bend=.5).turn(y=i*1.9).at(0, H*(.4+.12*i)) for i in range(5)]
        pep = lambda c, x, y, z, q=1.: join([B(.034*q, .052*q, .034*q, c=c, nu=9, nv=8).at(cos(a)*.017*q, 0, sin(a)*.017*q) for a in np.arange(3)*2*pi/3]+[tube([(0, .045*q, 0), (.006, .075*q, 0)], .008*q, g[2], sides=5, seg=1, layer='none')]).at(x, y, z)
        if stage == 'grown': p += [flower('#ffffff', SUN, .03).turn(x=.6).at(x, y, z) for x, y, z in ((.07, .2, .1), (-.08, .25, .08))]
        if ripe: p += [pep(c, *q) for c, q in (('#ef3f33', (.095, .15, .085, 1.15)), ('#ffc12e', (-.09, .19, .085, 1.1)), ('#ef3f33', (.0, .1, .12, 1.)), ('#ff8a3a', (.03, .28, .075, .95)))]
    elif id == 'mushroom':
        cap = lambda q, x, z, h, a=0.: join([tube([(0, -.02, 0), (0, h, 0)], q*.3, '#fff0d8', sides=8, seg=1, layer='none'), B(q, q*.58, q, c='#d08a50', nu=15, nv=9, half=True).shade(lambda v, c: np.where((v[:, 1] < q*.06)[:, None], C('#ffe9c8'), c)).at(0, h*.92, 0), B(q*.3, q*.1, q*.26, c='#eebf8a', nu=8, nv=5).turn(z=.5, y=.6).at(-q*.4, h*.92+q*.42, q*.35)]).turn(z=a).at(x, 0, z)
        lay = {'young': ((.035, .0, .0, .04, 0), (.026, .08, .04, .03, .2)), 'grown': ((.075, -.02, .0, .1, .08), (.05, .11, .05, .07, -.15), (.035, -.11, .07, .05, .2)), 'ripe': ((.13, -.03, -.02, .17, .08), (.09, .14, .05, .12, -.18), (.065, -.15, .1, .08, .2), (.045, .03, .15, .06, 0))}[stage]
        p = [B(.17*k, .035, .14*k, c='#8a5a3a', nu=13, nv=6, lump=.12, seed=3)]+[cap(q, x, z, h, a) for q, x, z, h, a in lay]+whorl(4, .1*k, .03*k, g[1], o=.5, up=.7, bend=.4)
    elif id == 'romanesco':
        p = whorl(8, .27*k, .14*k, '#7fb35a', up=.8, bend=.62)+whorl(6, .2*k, .11*k, '#9bcb70', o=.4, up=1.05, bend=.4)
        if stage != 'young':
            r, n = (.06, 20) if stage == 'grown' else (.12, 40); h = r*1.7; p += [lathe([(0, 0), (r*.9, .01), (0, h)], '#a6d95a', 12, 'none').at(0, .05)]+[lathe([(q_*.9, 0), (q_*.8, q_*.5), (0, q_*1.5)], mix(C('#a6d95a'), C('#e6f7a8'), i/n), 7, 'none').turn(x=.95*(1-t)).turn(y=pi/2-a).at(cos(a)*q, .05+h*t**.95, sin(a)*q) for i in range(n) for t, a in ((i/n, i*2.39996),) for q, q_ in ((r*(1-t)**.8, r*.34*(1-t*.65)),)]
    o = join(p).soft(); o.d[:, 1] = np.clip(o.v[:, 1]/.6, 0, 1)*.35; return o
def seasonal():
    """Lo que se saca a jugar con el tiempo: charco, montón de hojas y cometa (la mano, en el origen; el hilo sube y tira hacia delante)."""
    a = np.linspace(0, 2*pi, 41); w = 1+.09*np.sin(a*3+.6)+.05*np.sin(a*5); disc = lambda r, y, c: Part(np.concatenate([[[0, y, 0]], np.stack([np.cos(a)*r*w, np.full(41, y), np.sin(a)*r*.72*w], 1)]), np.tile([0, 1, 0], (42, 1)), np.array([[0, i+2, i+1] for i in range(40)]), np.zeros((42, 2)), c, 'none', solid=False, glow=.25)
    puddle = join([disc(.62, .006, '#5f93b8'), disc(.585, .009, '#86c8ea'), disc(.4, .012, '#a5dcf5')]+[tube([(cos(t)*r+x, .017, sin(t)*r*.7+z) for t in np.linspace(q, q+l, 9)], .008, '#ffffff', sides=5, seg=1, layer='none', glow=.4) for r, x, z, q, l in ((.2, .1, .05, 3.4, 1.5), (.12, -.22, -.1, .2, 1.8), (.42, 0, 0, 3.5, .7))]).soft()
    r = np.random.default_rng(12); cs = ['#ff8f3f', '#ef5a42', '#ffc94f', '#ffb04a', '#e8713a', '#f6d765']; h = lambda q: .24*np.sqrt(max(0, 1-q*q)); lv = [B(.44, .2, .36, c='#d9752f', nu=20, nv=10, lump=.1, seed=2, half=True)]
    for i in range(130): q = np.sqrt((i+.5)/130)*1.06; t = i*2.4; lv.append(blade(r.uniform(.12, .19), r.uniform(.09, .13), cs[i % 6], up=.2, bend=r.uniform(-.1, .35)).turn(y=r.uniform(0, 6.3)).turn(x=sin(t)*q*.55, z=-cos(t)*q*.55).at(cos(t)*q*.43, h(min(q, 1))*.86+.02, sin(t)*q*.36))
    d = [(0, .3), (.21, .06), (0, -.32), (-.21, .06)]; tri = lambda i, c: Part(np.array([(0, .06, 0), (*d[i], 0), (*d[(i+1) % 4], 0)]*2, float), np.repeat([[0, 0, 1], [0, 0, -1]], 3, 0), [[0, 2, 1], [3, 4, 5]], np.zeros((6, 2)), c, 'none', glow=.1); bar = lambda p, q: tube([(*p, .004), (*q, .004)], .009, '#a8703a', sides=5, seg=1)
    kite = join([tri(0, '#ff8a5a'), tri(1, '#ffd24a'), tri(2, '#5fc3e8'), tri(3, '#fff3dc'), bar(d[0], d[2]), bar(d[1], d[3]), tube([(0, -.32, 0), (.07, -.45, .02), (-.05, -.58, 0), (.05, -.72, -.03), (-.02, -.86, 0)], .008, '#fff3e0', sides=5, seg=3)]+[B(.045, .02, .012, c=c, nu=8, nv=5).turn(z=q*.5).at(x+q*.035, y, 0) for c, x, y in (('#ef5a5f', .06, -.45), ('#7cc653', -.05, -.58), ('#5fc3e8', .045, -.72)) for q in (-1, 1)]).size(.62).turn(x=-.35, z=-.22); at = V(.5, 2.9, .75)
    string = tube([(0, 0, 0), at*.35-V(0, .2, 0), at*.7-V(0, .16, 0), at], .0055, '#fffaf0', sides=4, seg=4, layer='none'); grip = tube([(-.05, 0, 0), (.05, 0, 0)], .022, '#ef5a5f', sides=8, seg=1); k = join([grip, string, kite.at(*at)]); k.d[:, 1] = np.clip(k.v[:, 1]/2, 0, 1)**1.5*.9
    from props import sculpted
    cloth = grid(1.08, .8, .09, lambda a, b: np.array([[C('#fff8ee'), C('#ffa9a0'), C('#ef5a5f')][(int((i+9)/.18) % 2)+(int((j+9)/.18) % 2)] for i, j in zip(a, b)]), 'none', y=.02, crisp=True); cloth.v[:, 1] += .007*np.sin(cloth.v[:, 0]*11)*np.cos(cloth.v[:, 2]*9)
    return {'set_picnic': join([cloth, sculpted()['kit_snack']]).turn(y=.12).soft(), 'set_puddle': puddle, 'set_leaves': join(lv).soft(), 'tool_kite': k.turn(x=1.15).soft()}
def common():
    sprout = join([tube([(0, -.01, 0), (0, .05, 0)], .009, '#8fce5e', sides=5, seg=1, layer='none')]+[blade(.07, .035, '#9bd866', up=.45, bend=.2).turn(y=k*pi+.3).at(0, .045) for k in (0, 1)]).soft()
    return {'sprout': sprout, 'bubble': B(.06, c='#dff6ff', nu=14, nv=10).soft()}

def put(g, top, name, p, at=(0, 0, 0), extras=None):
    q = p.d.copy(); q[:, 0] = (np.round(q[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32
    return g.node(name, top, t=at, s=[SPAN]*3, extras=extras, mesh=g.mesh(name, 'Toy', p.v, p.n, p.f, color=np.column_stack([p.c, np.ones(len(p.v))]), detail=q, span=SPAN))
def build():
    g = GLB(); top = g.node('life'); tri = ver = n = 0
    def add(name, p, extras=None):
        nonlocal tri, ver, n; put(g, top, name, p, extras=extras); tri += len(p.f); ver += len(p.v); n += 1
    for name, p in made().items(): add(name, p)
    for name, p in common().items(): add('bit_'+name, p)
    for name, p in seasonal().items(): add(name, p)
    for id in CROPS:
        for stage in ('young', 'grown', 'ripe'): add(f'crop_{id}_{stage}', crop(id, stage), {'grid': GRID[id]})
    os.makedirs(OUT+'/props', exist_ok=True); out = g.save(OUT+'/props/life.glb.gz'); return {'id': 'life', 'file': 'props/life.glb.gz', **out, 'triangles': tri, 'vertices': ver, 'meshCount': n, 'attachments': [], 'animations': {}}
if __name__ == '__main__': print(build())
