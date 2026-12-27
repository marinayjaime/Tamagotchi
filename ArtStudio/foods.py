"""Los alimentos, esculpidos. Cada función devuelve las piezas; las de `HOT` salen con vapor. Y arriba, el plato apoyado en y = 0."""
from sculpt import *
G = np.random.default_rng
CREAMC, LEAFS, HONEY = '#fff6e0', ('#5fae3f', '#7cc653', '#4d9a3c'), '#f2a52c'
def polar(p): return np.hypot(p[:, 0], p[:, 2]), np.arctan2(p[:, 2], p[:, 0])
def ringed(n, r, o=0.): return [(cos(o+i*2*pi/n)*r, sin(o+i*2*pi/n)*r, o+i*2*pi/n) for i in range(n)]
def pile(n, r, seed=1, top=.5):
    """Puntos de un montoncito: abajo llenan, arriba coronan."""
    g = G(seed); out = [(r*np.sqrt((i+.5)/n)*cos(i*2.4), top*(1-((i+.5)/n))**.9, r*np.sqrt((i+.5)/n)*sin(i*2.4), g.random()) for i in range(n)]; return out
def baked(light='#f7d08c', mid='#d98a3a', dark='#96501f', up=.1, f=6.):
    """Horneado: claro abajo, dorado arriba y tostado a manchas."""
    return lambda p: mix(mix(light, mid, ss(-up, up*1.3, p[:, 1]+up*.35*fbm(p, f))), dark, ss(.35, 1.05, fbm(p, f*1.3, 3, 4.)*.9+ss(0, up*2, p[:, 1])*.55)*.8)

# ---------- Vajilla ----------
def bowl(col, stripe=None, r=.34, dots=None, wave=0.):
    k = r/.34; prof = [(0, 0), (.13, 0), (.145, .025), (.24, .065), (.315, .16), (.342, .27), (.335, .287), (.314, .28), (.285, .17), (.2, .1), (0, .085)]
    def c(p):
        y = p[:, 1]+.1435; q, a = polar(p); o = np.broadcast_to(C(col), (len(p), 3))
        if wave: o = mix(o, stripe, ss(.004, -.004, np.abs(y-.165-wave*sin(a*14))-.014))
        elif stripe: o = mix(o, stripe, np.maximum(ss(.004, -.002, np.abs(y-.235)-.011), ss(.003, -.002, np.abs(y-.205)-.005)))
        if dots: o = mix(o, dots, ss(.003, -.003, np.hypot(((a*10/pi+.0) % 1-.5)*pi/10*q, y-.225)-.012))
        return mix(mix(o, '#ffffff', .5*ss(.27, .283, y)), mix(col, CREAMC, .72), ss(.004, -.008, q-np.interp(y, [.085, .1, .17, .28], [.02, .2, .288, .318])))
    return lathe(prof, c, e=.008, gloss=.75, soft=.25, grain=.03).big(k)
def broth(col, hi, y=.2, r=.312, swirl=None, f=6.):
    s = disk(r, .05, .02, lambda p: mix(col, hi, ss(-.3, .6, fbm(p, f, 3))*.75), gloss=.75, soft=.7, grain=.03).bump(lambda p: .004*sin(polar(p)[0]*60)).at(0, y, 0)
    return Many([s, curve([(cos(a)*.0165*a, y+.056, sin(a)*.0165*a) for a in np.linspace(.6, 12, 26)], [.006, .017, .011], swirl, n=60, gloss=.45, soft=.5)], .012) if swirl else s
def plate(col='#fffaf0', rim='#7fb7d8', r=.4, petal=0):
    def c(p): q, a = polar(p); return mix(mix(col, rim, ss(.006, -.004, np.abs(q-r*.93)-.014)), rim, .65*ss(.004, -.004, np.abs(q-r*.68)-.003))
    return lathe([(0, 0), (r*.45, 0), (r*.62, .02), (r*.99, .062), (r, .075), (r*.96, .076), (r*.62, .04), (0, .032)], c, e=.007, wave=.02 if petal else 0, n=petal, gloss=.75, soft=.2, grain=.02)
def board(w=.8, d=.46): return box(w, .06, d, .03, lambda p: mix(mix('#d9a066', '#b97a42', ss(-.2, .7, noise(p*A(1.2, 9, 14), 2)+.4*sin(p[:, 2]*70+3*noise(p, 4)))), '#8a5530', ss(.6, .95, fbm(p*A(1, 4, 6), 4))*.5), gloss=.25).at(0, .03, 0)
def jar(fill, chunky, lid, y=.3, r=.2):
    glass = lathe([(0, 0), (r*.92, 0), (r, .03), (r*1.02, y*.75), (r*.86, y*.93), (r*.8, y), (0, y)], '#f2fbff', e=.012, glass=True)
    jam = lathe([(0, .02), (r*.86, .02), (r*.93, .05), (r*.95, y*.7), (r*.82, y*.84), (0, y*.84)], fill, gloss=.4, soft=.9, e=.004).bump(chunky)
    return [glass, jam]+lid
def cloth_lid(a, b, y=.3, r=.2, ribbon='#e8574f', check=True):
    def c(p): u, v = np.sin(p[:, 0]*70) > 0, np.sin(p[:, 2]*70) > 0; return np.where((u & v)[:, None], C(a), np.where((u | v)[:, None], mix(a, b, .5), C(b))) if check else mix(b, a, ss(.018, .012, cells(p, 11)[0]/11))
    fr = lambda p: .012*sin(np.arctan2(p[:, 2], p[:, 0])*15)*ss(.05, -.05, p[:, 1])
    top = lathe([(0, .075), (r*.72, .07), (r*.88, .045), (r*.86, .012), (r*1.18, -.045), (r*1.13, -.055), (r*.8, .0), (0, .0)], c, e=.008, gloss=.08, soft=.5).bump(fr, .02).at(0, y, 0)
    return [top, ring(r*.88, .013, ribbon, gloss=.4).at(0, y+.018, 0)]+[Many([egg(.036, .022, .012, ribbon, gloss=.4).turn(z=.45*k).at(k*.036, .003, 0) for k in (-1, 1)]+[ball(.014, ribbon), leaf(.08, .026, ribbon, up=0, cup=0).turn(x=1.35, z=.35).at(0, 0, 0), leaf(.08, .026, ribbon, up=0, cup=0).turn(x=1.35, z=-.35)], .008).at(.02, y+.012, r*.88+.012)]
def tag(y, z, pic, w=.17, h=.11, c='#fffaf0'): return [box(w, h, .008, .003, lambda p: mix(c, '#e2b27a', ss(.0, .004, np.maximum(np.abs(p[:, 0])-w/2+.014, np.abs(p[:, 1])-h/2+.014))*ss(.006, .002, np.maximum(np.abs(p[:, 0])-w/2+.012, np.abs(p[:, 1])-h/2+.012)))).bump(lambda p: 0*p[:, 0]).at(0, y, z)]+pic
def cup(col, y=.24, r=.2, dots=None):
    c = lambda p: mix(mix(col, col if dots is None else dots, ss(.02, .012, cells(p, 9)[0]/9)), '#ffffff', .6*ss(y*.93, y*.96, p[:, 1]+y/2))
    return Many([lathe([(0, 0), (r*.55, 0), (r*.6, .02), (r*.92, y*.45), (r*1.04, y), (r*.95, y), (r*.82, y*.45), (r*.5, .05), (0, .045)], c, e=.008, gloss=.8, soft=.35, grain=.02), curve([(r*.98, y*.8, 0), (r*1.55, y*.82, 0), (r*1.6, y*.4, 0), (r*.88, y*.3, 0)], [.024, .021, .021, .022], col, gloss=.8)], .02)

# ---------- Ingredientes ----------
def sprig(k=1., x=0, y=0, z=0, a=0, n=2): return [leaf(.14*k, .085*k, LEAFS[i % 3], up=.28-.05*i).turn(y=a+(i-(n-1)/2)*1.25).at(x, y, z) for i in range(n)]
def strawberry(r=.2, cap=True):
    prof = [(0, -1.0), (.3, -.86), (.66, -.4), (.86, .12), (.8, .5), (.5, .7), (0, .72)]; b = lathe([(x*r, y*r) for x, y in prof], e=r*.12); my = float(b.t[1]); seeds = []
    for j, y in enumerate(np.linspace(-.7, .42, 5)):
        k = int(4+6*np.interp(y, [-.9, .1, .6], [0, 1, .7])); seeds += [(2*pi*(i+.5*(j % 2))/k, y) for i in range(k)]
    def pit(p, e=1.):
        q, a = polar(p); y = (p[:, 1]+my)/r; best = np.full(len(p), 9., F)
        for t, h in seeds: best = np.minimum(best, np.hypot(((a-t+pi) % (2*pi)-pi)*np.maximum(q/r, .2)*1.25, (y-h)*.85))
        return best
    f = b.f; body = S(lambda p: f(p)+r*.05*ss(.17, .02, pit(p)), b.r, lambda p: mix(mix(mix('#ff4a50', '#d5173a', ss(.2, -.95, (p[:, 1]+my)/r)), '#ffe0c4', ss(.52, .8, (p[:, 1]+my)/r)*.7), '#ffd873', ss(.075, .05, pit(p))), gloss=.85, soft=.8, grain=.04).at(0, my, 0)
    if not cap: return body
    return Many([body]+[leaf(r*.9, r*.4, LEAFS[i % 2], up=.1, cup=.3, wavy=.25).turn(x=.12).turn(y=i*2*pi/7+.2).at(0, r*.8, 0) for i in range(7)]+[curve([(0, r*.78, 0), (r*.06, r*1.05, 0), (r*.2, r*1.22, 0)], [r*.07, r*.05, r*.065], '#9ccf62')])
def blueberry(r=.07, c='#4a62b8', hi='#8ea6ea'):
    f = lambda p: mix(mix(c, hi, ss(.2, .75, fbm(p/r, 1.1, 3)+.25)*.8), '#26315f', ss(.5*r, .28*r, np.hypot(p[:, 0], p[:, 2]))*(p[:, 1] > .5*r))
    cr = lambda p: (lambda q, a: r*.13*ss(.17, .02, np.abs(q/r-.42-.09*cos(a*5)))*(p[:, 1] > 0)*-1+r*.22*ss(.36, .1, q/r)*(p[:, 1] > 0))(*polar(p))
    return ball(r, f, gloss=.45, soft=.5).bump(cr, r*.14)
def raspberry(r=.075, c='#e23c5e'): return Many([ball(r*.36, lambda p, c=c: mix(c, '#ff8fa0', ss(.0, r*.36, p[:, 1])*.6), gloss=.8, soft=.9).at(cos(i*2.4)*r*.72*sin(t), r*.95*cos(t), sin(i*2.4)*r*.72*sin(t)) for i in range(24) for t in [np.arccos(1-1.72*(i+.5)/24)]], r*.08)
def mush(r=.1, c='#c98a5a'):
    return Many([egg(r, r*.72, r, lambda p: mix(mix(c, '#a5653a', ss(-.1, .6, fbm(p/r, 2, 3))), '#fff1d6', ss(-.12*r, -.35*r, p[:, 1])), gloss=.35).bump(lambda p: 0*p[:, 0]).at(0, r*.75, 0), lathe([(0, 0), (r*.42, 0), (r*.3, r*.3), (r*.34, r*.8), (0, r*.8)], '#fff1d6', e=r*.05)], r*.05)
def tomato(r=.16, c='#f0402f'):
    b = egg(r, r*.84, r, lambda p: mix(mix(c, '#ff7a45', ss(.2, .95, p[:, 1]/r)*.7), '#c9201f', ss(-.1, -.9, p[:, 1]/r)*.7), gloss=.95, soft=.75, grain=.025).bump(lambda p: r*.055*(.5+.5*cos(np.arctan2(p[:, 2], p[:, 0])*6))*ss(-.2, .8, p[:, 1]/r)-0*p[:, 0]+r*.16*ss(.45, 0, np.hypot(p[:, 0], p[:, 2])/r)*(p[:, 1] > 0))
    return Many([b]+[leaf(r*.85, r*.24, LEAFS[i % 2], up=.14, cup=.1).turn(x=.1).turn(y=i*2*pi/6+.3).at(0, r*.72, 0) for i in range(6)]+[curve([(0, r*.7, 0), (r*.04, r*.95, 0), (r*.16, r*1.12, 0)], [r*.07, r*.055, r*.075], '#6fae45')])
def slice_tomato(r=.1):
    def c(p): q, a = polar(p); s = np.abs(sin(a*2.5)); return mix(mix('#e8382d', '#ff8a5c', ss(.28, .2, s)*ss(r*.95, r*.8, q)), '#ffd36a', ss(.02, .012, np.hypot(((a*5/2/pi) % 1-.5)*2*pi/5*q, q-r*.55))*.9)
    return disk(r, .03, .012, c, gloss=.9, soft=.7)
def cuke(r=.085): return disk(r, .026, .01, lambda p: (lambda q, a: mix(mix(mix('#e6f6b4', '#c3e58a', ss(r*.3, r*.7, q)), '#f7fbd0', ss(.013, .006, np.hypot(((a*7/2/pi) % 1-.5)*2*pi/7*q, q-r*.42))), '#4d9a3c', ss(r*.86, r*.93, q)))(*polar(p)), gloss=.7, soft=.6)
def radish_slice(r=.07): return disk(r, .016, .006, lambda p: (lambda q, a: mix(mix('#ffffff', '#ffe6ee', .5+.5*sin(a*9)), '#ea3f72', ss(r*.84, r*.92, q)))(*polar(p)), gloss=.7)
def carrot(l=.52, r=.09):
    b = lathe([(0, 0), (r*.2, l*.05), (r*.62, l*.45), (r*.95, l*.82), (r*.9, l*.94), (r*.45, l), (0, l*.985)], lambda p: mix(mix('#ff8b2b', '#ffb04a', ss(-.2, .7, fbm(p*A(1, 4, 1), 6))), '#d9611a', ss(.55, .8, .5+.5*sin(p[:, 1]*58+3*noise(p, 9)))*.55), e=r*.1, gloss=.45, soft=.7).bump(lambda p: .0045*ss(.75, .98, .5+.5*sin(p[:, 1]*58+3*noise(p, 9))))
    top = []
    for i in range(6):
        a = i*1.05; x, z = cos(a)*.1, sin(a)*.05; P = [(0, l*.96, 0), (x*.6, l*1.18, z*.6), (x*1.5, l*1.42, z)]; top.append(curve(P, [.012, .009, .005], '#7cc653', n=7))
        for j, u in enumerate((.45, .65, .85, 1.)): q = np.array(P[1])*(1-(u-.4)/.6)+np.array(P[2])*((u-.4)/.6); top += [leaf(.085-.012*j, .034, LEAFS[(i+j) % 3], up=.1, cup=.1).turn(x=-1.0, y=0).turn(z=k*.9-x*2).at(*q) for k in (-1, 1)]
    return Many([b]+top)
def cookie_dough(p, r=.15): return mix(mix('#eab36c', '#c67f3b', ss(-.1, .8, fbm(p, 14, 3)+ss(r*.7, r, np.hypot(p[:, 0], p[:, 1]))*.7)), '#8f5424', ss(r*.9, r*1.02, np.hypot(p[:, 0], p[:, 2]))*.4)
def popcorn(seed, r=.075):
    g = G(seed); n = 6; q = [ball(r*(.5+.22*g.random()), lambda p: mix('#fffcee', '#ffe08a', ss(-.1, .75, fbm(p/r, 1.3, 2))), gloss=.2, soft=.6).at(*(r*.62*(lambda v: v/np.linalg.norm(v))(g.normal(size=3)))) for _ in range(n)]; return Many(q+[ball(r*.36, '#e7a640')], r*.22).bump(lambda p: r*.05*noise(p/r, 5))
def cream(r=.1, c='#fffaf0', n=6): return Many([lathe([(0, 0), (r, 0), (r*1.05, r*.35), (r*.72, r*.8), (r*.78, r*1.0), (r*.42, r*1.35), (0, r*1.8)], c, e=r*.05, gloss=.35, soft=.6, grain=.01).warp(lambda p: p@rot(y=0) if False else np.stack([p[:, 0]*cos(p[:, 1]/r*1.3)-p[:, 2]*sin(p[:, 1]/r*1.3), p[:, 1], p[:, 0]*sin(p[:, 1]/r*1.3)+p[:, 2]*cos(p[:, 1]/r*1.3)], 1), 1.1).bump(lambda p: r*.09*cos(np.arctan2(p[:, 2], p[:, 0])*n+p[:, 1]/r*2.6)*ss(1.6, .6, p[:, 1]/r))])
def flower(c='#ff9ab5', heart_='#ffd35c', r=.07, n=5): return Many([egg(r*.42, r*.13, r*.62, lambda p, c=c: mix(mix(c, '#ffffff', .45), c, ss(-r*.5, r*.4, p[:, 2])), soft=.7, gloss=.15).turn(x=-.25).at(0, r*.08, r*.62).turn(y=i*2*pi/n) for i in range(n)]+[ball(r*.3, lambda p: mix(heart_, '#e8942c', ss(.2, .7, fbm(p/r, 6)))).at(0, r*.12, 0)], r*.03)
def star_(r=.1, h=.05, c='#ffd84a', sharp=1.1, **m): return slab(rosette(5, r*.5, r, sharp), h, min(h*.45, r*.18), c, **m)
def drops(n, r, y, c, size=.02, seed=2, k=(1, .45, 1), gloss=.6): g = G(seed); return [egg(size*k[0], size*k[1], size*k[2], c if isinstance(c, str) else c[i % len(c)], gloss=gloss, line=0).turn(y=g.random()*6).at(cos(i*2.4+seed)*r*np.sqrt((i+.5)/n), y, sin(i*2.4+seed)*r*np.sqrt((i+.5)/n)) for i in range(n)]
def crouton(s=.07): return box(s, s*.85, s, s*.2, lambda p: mix('#f7cd80', '#b5662a', ss(.25, .75, np.abs(fbm(p, 16, 3))+ss(s*.3, s*.5, np.abs(p).max(1))*.6)), gloss=.08).bump(lambda p: s*.07*fbm(p, 30, 2))
def drip(r, top, low, c, n=9, seed=1, thick=.02, **m):
    """Glaseado que resbala por los lados desde y=top hasta gotas de largo distinto."""
    g = G(seed); L_ = g.random(n)*.75+.25
    def f(p):
        q, a = polar(p); u = (a/(2*pi) % 1)*n; i = np.floor(u).astype(int) % n; w = np.abs(u % 1-.5)*2; edge = -low*L_[i]*np.sqrt(np.clip(1-(w*1.02)**2.6, 0, 1))-low*.12; y = p[:, 1]
        return (np.maximum(np.maximum(q-r, y-thick), edge-y)-.0)*.55
    return S(f, float(np.hypot(r, low+thick))+.02, c, gloss=.85, soft=.6, grain=.015, **m).at(0, top, 0)

FOOD, HOT = {}, {}
def food(id, steam=None):
    def add(f): FOOD[id] = f; HOT[id] = steam; return f
    return add
ST2 = [(.42, .30, .24, .02), (.56, .26, .22, .022)]

@food('papilla_valle', ST2)
def _():
    b = bowl('#e79a63', '#fff3d9', dots='#ffd97a'); por = disk(.312, .06, .025, lambda p: mix('#fff0cc', '#efcf96', ss(-.1, .7, fbm(p, 14, 3))), gloss=.3, soft=.6).bump(lambda p: .008*fbm(p, 12, 3)+.006*sin(polar(p)[0]*50), .02).at(0, .2, 0)
    ban = [disk(.062, .028, .01, lambda p: (lambda q, a: mix(mix('#fff6d0', '#f7e29a', ss(.2, .9, q/.06)), '#8a5a33', ss(.008, .003, np.hypot(((a*3/2/pi) % 1-.5)*2*pi/3*q, q-.016))))(*polar(p)), gloss=.4, soft=.6).turn(x=.2*i, z=.12).at(*q) for i, q in enumerate(((-.13, .27, .03), (-.05, .275, .11), (-.15, .272, -.07)))]
    hon = curve([(.02, .272, -.14), (.1, .275, -.05), (.03, .276, .02), (.12, .275, .08), (.2, .272, .02)], [.012, .02, .013, .02, .01], HONEY, n=24, gloss=1, soft=1)
    return [b, por, *ban, hon, blueberry(.045).turn(x=.4).at(.13, .3, .07), blueberry(.042).turn(z=-.5).at(.19, .295, .01), raspberry(.05).at(.09, .305, -.03), *sprig(.75, .12, .31, .0, -1.1)]+face(b, .15, .075, 1.3)
@food('bayas_silvestres')
def _():
    wv = lambda p: (lambda q, a: .011*np.sign(sin(a*13))*sin(p[:, 1]*105))(*polar(p)); wc = lambda p: mix('#e0a968', '#a56a35', ss(-.2, 1, -(lambda q, a: np.sign(sin(a*13))*sin(p[:, 1]*105))(*polar(p)))*.75)
    b = [lathe([(0, 0), (.2, 0), (.29, .2), (.265, .2), (.18, .03), (0, .03)], wc, e=.012, gloss=.2).bump(wv, .015), ring(.285, .024, lambda p: mix('#e8b676', '#9a6030', .5+.5*sin(np.arctan2(p[:, 2], p[:, 0])*34+p[:, 1]*60)), gloss=.2).bump(lambda p: .005*sin(np.arctan2(p[:, 2], p[:, 0])*34+p[:, 1]*60)).at(0, .21, 0)]
    out = [leaf(.17, .12, LEAFS[i % 3], up=-.05).turn(y=a).at(cos(pi/2-a)*.19, .225, sin(pi/2-a)*.19) for i, a in enumerate((.2, 1.5, 2.7, 4., 5.2))]; k = [lambda: strawberry(.1).turn(x=1.9), lambda: blueberry(.066), lambda: raspberry(.075), lambda: blueberry(.06, '#7a4fb5', '#c1a0ee')]
    for i, (x, y, z, a) in enumerate(pile(15, .2, 3, .15)): out.append(k[[0, 2, 1, 3, 2, 1, 0, 2, 3, 1, 2, 0, 1, 2, 3][i]]().turn(x=a*.9-.2, z=.8*(a-.5)).turn(y=a*6).at(x, .23+y, z))
    return b+out
@food('sopa_nube', ST2)
def _():
    b = bowl('#7fc0ea', '#ffffff', dots='#ffe58a'); cl = Many([egg(r, r*.8, r, lambda p: mix('#ffffff', '#dbeaff', ss(.02, -.06, p[:, 1])), gloss=.15, soft=.7, grain=.01).at(x, y, z) for x, y, z, r in ((0, .03, 0, .13), (-.12, .0, .01, .09), (.12, .0, 0, .095), (.05, .08, -.03, .09), (-.06, .07, -.03, .08))], .05).at(0, .26, -.01)
    return [b, broth('#cfeaff', '#f4fcff', swirl=None), cl]+face(cl, .285, .05, .95, 'sleep')+[star_(.036, .02, c, soft=.5).turn(x=-1.35, y=i).at(*q) for i, (q, c) in enumerate((((-.21, .262, .1), '#ffd84a'), ((.2, .262, .12), '#ffb3cf'), ((-.05, .262, .21), '#ffd84a'), ((.22, .262, -.09), '#a6e3c4')))]+face(b, .15, .075, 1.2, 'happy')
@food('tostada_semilla_dorada')
def _():
    out = [(-.24, -.2), (.24, -.2), (.25, .02), (.3, .1), (.28, .2), (.17, .25), (0, .235), (-.17, .25), (-.28, .2), (-.3, .1), (-.25, .02)]; Q = np.array(out, F)
    def edge(p): return slab(out, 1., .01).f(p*A(1, 1, 0))
    t = slab(out, .11, .03, lambda p: mix(mix('#ffe6ae', '#f3bd6a', ss(-.1, .7, fbm(p, 9, 3))), '#a8602a', ss(-.035, -.012, edge(p))), gloss=.12).bump(lambda p: .006*fbm(p, 26, 3)+.012*ss(.35, .1, cells(p, 16)[0])*(np.abs(p[:, 2]) > .04))
    hon = S(Many([box(.42, .24, .035, .017).at(0, .06, 0), *[tube([(x, 0, 0), (x, y, 0)], r) for x, y, r in ((-.15, -.09, .036), (-.05, -.05, .04), (.03, -.15, .036), (.12, -.07, .042), (.18, -.02, .03))]], .05).warp(lambda p: p).f, .3, lambda p: mix('#ffb21f', '#ffd35a', ss(-.1, .7, fbm(p, 9))), gloss=1, soft=1, grain=.02).bump(lambda p: np.maximum(np.abs(p[:, 2])-.018, 0)*1.5).at(0, 0, .062)
    but = box(.13, .1, .05, .016, '#fff0a0', gloss=.7, soft=.9).turn(z=.25).at(-.02, .07, .1); g = G(2); sd = [egg(.013, .021, .009, ['#fff3cf', '#f7c84c', '#8a5a33'][i % 3], gloss=.4, line=0).turn(z=g.random()*3).at(*q, .083) for i, q in enumerate([(-.14, .1), (.13, .11), (.16, .02), (-.15, .0), (-.08, .13), (.09, -.02), (.03, -.08), (-.1, -.05), (.07, .15), (.0, -.02), (-.04, -.12), (.15, -.07)])]
    m = Many([Many([t, hon], .012), but]+sd); return [plate(rim='#f0a14c'), m.turn(x=-.95).turn(y=.18).at(0, .15, 0)]
@food('perlas_rocio')
def _():
    lf = Many([egg(.15, .035, .24, lambda p: mix('#f3c1da', '#fff1f7', ss(-.1, .2, p[:, 2])), soft=.8, gloss=.3).turn(x=-.75).at(0, .09, .2).turn(y=i*2*pi/8) for i in range(8)]+[disk(.17, .05, .02, '#f3c1da')], .02)
    pl = lambda r, c: ball(r, lambda p, c=c, r=r: mix(c, '#ffffff', ss(-.3*r, 1.2*r, p[:, 1]-p[:, 0]*.5)*.55), gloss=1.2, soft=1)
    return [lf]+[pl(.062+.012*(i % 3), ['#38b8f0', '#7fe0ff', '#7a9cff', '#7fe8cc'][i % 4]).at(x, .12+y, z) for i, (x, y, z, a) in enumerate(pile(14, .17, 5, .15))]+[egg(.05, .066, .05, '#c9f4ff', gloss=1.3, soft=1).at(0, .335, 0)]+sprig(.8, .15, .22, .12, .7)
@food('crema_calabaza', ST2)
def _():
    b = bowl('#3f8f86', '#ffe2a0', wave=.012); return [b, broth('#ff9a32', '#ffc25e', swirl='#fff2d2'), *[crouton().turn(x=.3*i, y=i*1.3, z=.2).at(*q) for i, q in enumerate(((.12, .275, .05), (.19, .27, -.02), (.12, .285, -.05)))], *[egg(.018, .008, .028, '#8fbf4a', gloss=.5).turn(y=i*1.7).at(*q) for i, q in enumerate(((-.17, .262, .06), (-.13, .262, .13), (-.2, .262, -.03), (-.04, .262, .18)))], *sprig(.95, -.01, .275, .04, -1.4)]+face(b, .15, .075, 1.25)
@food('bayas_lunares')
def _():
    b = bowl('#3d4a94', '#ffd766', dots='#ffe58a'); k = ['#b9c4ff', '#dccbff', '#9fb0ff']
    moon = Cut(disk(.15, .05, .02, lambda p: mix('#ffeaa0', '#f4b944', ss(-.2, .8, fbm(p, 9, 3))), soft=.8, gloss=.4).turn(x=pi/2), ball(.13, '#f4c55a').at(.085, .05, -.02), .02)
    return [b, disk(.3, .05, .02, '#2c3570').at(0, .19, 0)]+[blueberry(.066, k[i % 3], '#ffffff').turn(x=.3+a*.6, z=a-.5).at(x, .24+y, z) for i, (x, y, z, a) in enumerate(pile(14, .22, 4, .12))]+[moon.turn(z=.35, x=-.2).at(.02, .43, -.06), *[star_(.03, .016, '#ffe58a', soft=.6).turn(x=-.9).at(*q) for q in ((-.17, .31, .12), (.17, .3, .13))]]+face(b, .15, .075, 1.25, 'sleep', blush='#c98ad0', ink='#1c2350')
@food('galletas_hojarasca')
def _():
    def lf(c0, c1, seed):
        l, w = .4, .3; g = [(x*w/2, (z-.5)*l) for z, x in ((0, .0), (.04, .35), (.2, .85), (.3, .7), (.42, 1.), (.56, .72), (.66, .8), (.84, .32), (1.02, 0))]; out = g+[(-x, z) for x, z in g[-2:0:-1]]; b = slab(out, .06, .022).turn(x=-pi/2); e = slab(out, 2., .001)
        vein = lambda p: np.maximum(ss(.012, .005, np.abs(p[:, 0])), ss(.010, .004, np.abs(((np.abs(p[:, 0])*.8-p[:, 1])/.085+.35) % 1-.5)*.085)*ss(.13, .08, np.abs(p[:, 0])))
        def c(p): return mix(mix(mix(c0, c1, ss(-.1, .8, fbm(p, 9, 3, seed))), '#a35a22', ss(-.035, -.004, e.f(p*A(1, 1, 0)))*.8), '#fff3dc', vein(p)*(p[:, 2] > .01))
        k = slab(out, .06, .022, c, gloss=.25, soft=.5).bump(lambda p: -.006*vein(p)*(p[:, 2] > 0)+.003*fbm(p, 20, 2)); return k.turn(x=-pi/2)
    chip = lambda: [egg(.02, .014, .02, '#6b3a1c', gloss=.7).at(x, .03, z) for x, z in ((.07, .06), (-.075, .03), (.06, -.07), (-.05, -.09))]
    return [plate(rim='#d9773f'), Cut(Many([lf('#ffc873', '#f0a548', 3)]+chip()), Many([ball(.055, '#ffe6ae').at(x, 0, z) for x, z in ((.17, .07), (.12, .15), (.2, -.02))]), .01).turn(y=-.5, x=.12).at(.12, .1, .1), Many([lf('#f08a4a', '#d9642c', 5)]+chip()).turn(x=.3, y=.7).at(-.14, .13, .06), Many([lf('#ffdc82', '#f7b84a', 8)]+chip()).turn(x=.65).turn(y=.15).at(.02, .2, -.12)]
@food('infusion_petalo', ST2)
def _():
    c = cup('#fff0f4', dots='#ffb3c8'); return [lathe([(0, 0), (.18, 0), (.33, .045), (.32, .055), (.16, .02), (0, .02)], lambda p: mix('#ffd3e0', '#ff9fbb', ss(.004, -.003, np.abs(polar(p)[0]-.3)-.008)), e=.007, wave=.025, n=12, gloss=.7), c.at(0, .02, 0), disk(.187, .03, .012, lambda p: mix('#f58ba6', '#ffc0c4', ss(-.3, .6, fbm(p, 9))), gloss=.9, soft=.8).at(0, .215, 0), flower('#ff9ab5', r=.075).turn(x=.1).at(-.04, .25, .03), *[egg(.026, .007, .018, '#ffc9d8', soft=.7).turn(y=i).at(*q) for i, q in enumerate(((.08, .25, .06), (.07, .25, -.07), (-.09, .25, -.08)))], *sprig(.5, .03, .25, .06, .8), Many([egg(.05, .035, .05, '#f7c98a', gloss=.3).at(.24, .09, .14), egg(.045, .03, .045, '#e9a85c', gloss=.3).at(.17, .085, .2)])]+face(c.at(0, .02, 0), .13, .06, 1.15, 'smile')
@food('brochetas_bosque', [(.4, .34, .2, .018), (.6, .32, .2, .02)])
def _():
    gr = lambda c, d='#5a3018': lambda p: mix(c, d, ss(.008, .002, np.abs(((p[:, 0]*.6+p[:, 1]) % .062)-.031)-.007)*.75)
    def sk(o): 
        K = [lambda: tomato(.066).turn(x=.0), lambda: mush(.08).turn(z=-pi/2).at(-.04, 0, 0), lambda: disk(.066, .045, .014, lambda p: mix(mix('#e7f3ae', '#d2e58a', ss(.02, .05, polar(p)[0])), '#4d8f38', ss(.055, .06, polar(p)[0])), gloss=.6).turn(z=pi/2).at(.02, 0, 0), lambda: box(.085, .11, .11, .02, gr('#ffb83d'), gloss=.7, soft=.6), lambda: box(.07, .11, .11, .02, gr('#e8503c'), gloss=.7, soft=.6)]
        return Many([tube([(-.42, 0, 0), (.4, 0, 0)], [.012, .006], '#e2b678')]+[K[(i+o) % 5]().at(-.27+i*.108, 0, 0) for i in range(6)])
    return [board(.86, .42), sk(0).turn(y=.12).at(0, .13, .09), sk(3).turn(y=.12, x=.0).at(.02, .13, -.09), *sprig(.9, -.3, .07, .17, .2, 3)]
@food('compota_brumosa')
def _(): return jar(lambda p: mix('#8a4fb0', '#c184dc', ss(-.2, .7, fbm(p, 9, 3))), lambda p: .008*fbm(p, 14, 2), cloth_lid('#b58ae0', '#f6ecff', check=False, ribbon='#7a57c4'))+tag(.13, .213, [egg(.028, .028, .006, '#8a5ac0', gloss=.5).at(-.015, .127, .22), egg(.024, .024, .006, '#b07ae0', gloss=.5).at(.022, .137, .221), leaf(.05, .026, LEAFS[0], up=0, cup=0).turn(x=-1.5, z=-.5).at(0, .15, .222)])+[blueberry(.062, '#7a4fb5', '#c1a0ee').turn(x=.3).at(.26, .06, .13), blueberry(.052, '#5b56bd', '#a9a5f0').turn(x=.7).at(.33, .05, .02), leaf(.13, .08, LEAFS[1], up=.2).turn(y=1.2).at(.25, .03, .02)]
@food('ensalada_trebol')
def _():
    b = bowl('#f3cf94', '#e98a5c', wave=.011)
    def clover(s, i): return Many([slab(heart(.05*s), .012, .005, lambda p, i=i: mix(mix(LEAFS[i % 3], '#d6f0a0', ss(.012, .004, np.abs(np.hypot(p[:, 0], p[:, 1]-.0)-.03*s))*.8), '#ffffff', 0*p[:, 0]), gloss=.4, soft=.6).at(0, .052*s, 0).turn(z=k*2*pi/3) for k in range(3)]+[ball(.01*s, '#cfe88f')]).turn(x=-1.1)
    return [b, egg(.29, .09, .29, lambda p: mix('#4d9a3c', '#8fce5e', ss(-.3, .6, fbm(p, 12, 3))), gloss=.3).bump(lambda p: .03*fbm(p, 9, 3), .04).at(0, .22, 0)]+[clover(1.25+.25*(i % 2), i).turn(x=.25*(a-.3)).turn(y=a*6).at(x, .285+y, z) for i, (x, y, z, a) in enumerate(pile(12, .23, 8, .07))]+[radish_slice().turn(x=.5).at(-.12, .34, .12), radish_slice(.06).turn(x=.7, z=.3).at(.14, .34, .1), flower('#ffffff', r=.075).turn(x=.5).at(.03, .37, .1), flower('#ffd35c', '#f08c2c', .05).turn(x=.6).at(-.04, .33, .2)]+face(b, .15, .075, 1.25, 'happy')
@food('pudin_niebla')
def _():
    b = lathe([(0, 0), (.235, 0), (.225, .05), (.165, .22), (.12, .245), (0, .245)], lambda p: mix('#b9c6f2', '#eef2ff', ss(-.1, .12, p[:, 1])), e=.012, wave=.02, n=12, gloss=1, soft=1, grain=.015).at(0, .045, 0)
    return [plate(rim='#8fa5dc', petal=16), b, drip(.186, .275, .14, lambda p: mix('#6f6cc9', '#9a94ea', ss(-.1, .03, p[:, 1])), 8, 4), cream(.075).at(0, .285, 0), blueberry(.045).turn(x=.5).at(0, .435, .01), blueberry(.045).turn(x=.5).at(.27, .1, .17), blueberry(.04).turn(z=.7).at(.33, .1, .08), *sprig(.6, -.27, .07, .16, .2)]+face(b, .115, .075, 1.35, 'sleep')
@food('arroz_lenteja_nube', ST2)
def _():
    b = bowl('#e2725a', '#fff3d9', dots='#fff3d9'); g = G(5)
    rice = Many([egg(r, r*.85, r, lambda p: mix('#fffdf5', '#f1e6cf', ss(.45, .1, cells(p*A(1, 1.6, 1), 26)[0])), gloss=.25, soft=.5).at(x, y, z) for x, y, z, r in ((0, .05, 0, .16), (-.14, .0, .02, .1), (.14, .0, .02, .1), (.04, .13, -.03, .1))], .05).bump(lambda p: .012*cells(p*A(1, 1.6, 1), 26)[0]).at(0, .25, -.02)
    return [b, disk(.31, .05, .02, '#c47a3e', gloss=.7).at(0, .2, 0), rice]+[egg(.026, .013, .026, ['#d98a4a', '#b5652c', '#e8a660'][i % 3], gloss=.5).turn(x=g.random()*.5, z=g.random()*.5).at(cos(a)*r, .262, sin(a)*r) for i, (a, r) in enumerate([(i*.42+.2, .24+.035*(i % 2)) for i in range(15)])]+face(rice, .31, .06, 1.05)+sprig(.7, .04, .43, -.02, .4)
@food('nectar_flor_papel')
def _():
    gl = lathe([(0, 0), (.13, 0), (.14, .02), (.17, .4), (.155, .4), (.13, .04), (0, .035)], '#f2fbff', e=.008, glass=True); liq = lathe([(0, .04), (.122, .045), (.146, .33), (0, .33)], lambda p: mix('#ff9a2e', '#ffd65a', ss(-.14, .14, p[:, 1])), gloss=.5, soft=1, e=.004)
    cit = disk(.095, .02, .007, lambda p: (lambda q, a: mix(mix('#ffd24a', '#fff3b0', ss(.93, .99, np.abs(cos(a*4)))*ss(.012, .02, q)), '#ff9a2e', ss(.078, .084, q)))(*polar(p)), gloss=.7, soft=.9).turn(x=1.35, y=.5).at(.15, .4, .06)
    return [gl, liq, box(.05, .05, .05, .012, '#ffe9b0', gloss=1, soft=1).turn(y=.5, x=.3).at(-.04, .34, .05), curve([(-.02, .1, 0), (.03, .5, -.02), (.1, .56, -.02)], .017, lambda p: mix('#ffffff', '#ef5a6b', ss(-.2, .2, sin((p[:, 1]+p[:, 0])*90))), gloss=.5), cit, flower('#ff8fb0', r=.1).turn(x=1.0, y=-.4).at(-.13, .42, .09), flower('#ffffff', r=.06).turn(x=1.1).at(-.05, .38, .15), *sprig(.6, -.17, .41, .06, -1.4)]+face(liq, .17, .055, 1.15)
@food('rollito_alga_dulce')
def _():
    def roll(c, m, k): 
        b = disk(.115, .17, .016, lambda p: mix(mix('#2c5a45', '#3f7a58', ss(-.2, .7, noise(p*A(30, 3, 30), 1.6))), '#fffdf4', ss(.007, -.002, polar(p)[0]-.098)*(p[:, 1] > .0)), gloss=.35).bump(lambda p: .005*cells(p, 34)[0]*(p[:, 1] > .07)*(polar(p)[0] < .1))
        return [Many([b, disk(.05, .03, .012, c, gloss=.6, soft=.7).at(.012, .152, 0), disk(.03, .036, .01, '#8fce5e', gloss=.6).at(-.035, .15, .012)]+[egg(.007, .01, .004, '#fff1c4', line=0).at(cos(i*2.4)*.082, .172, sin(i*2.4)*.082) for i in range(7)])], face(b, .085, .045, 1., m, ink='#fff3dc', blush='#ff8f8f')
    out = [board(.8, .44)]
    for c, m, x, z in (('#ff8a6b', 'smile', -.2, .06), ('#ffd24a', 'sleep', .19, .08), ('#ff9fc0', 'happy', 0, -.1)): a, b = roll(c, m, 1); out.append(Many(a+b).at(x, .06, z))
    return out+sprig(.8, .3, .065, -.1, .4, 3)
@food('huerto_rabano')
def _():
    def rad(r, a): 
        b = egg(r, r*1.02, r, lambda p: mix(mix('#ee3f78', '#ff7fa8', ss(-.1, .8, fbm(p/r, 1.2))), '#fff3f6', ss(-.45, -.85, p[:, 1]/r)), gloss=.9, soft=.7)
        return Many([Many([b, curve([(0, -r*.9, 0), (r*.05, -r*1.4, 0), (r*.3, -r*1.85, 0)], [r*.18, r*.06, r*.015], '#ffeaf0')], r*.2)]+[leaf(.32, .13, LEAFS[i % 3], up=.05, cup=.25, wavy=.22, vein='#ffd9e4').turn(x=-1.15+.1*(i % 2)).turn(z=(i-2)*.34).at(0, r*.9, (i % 2)*.02) for i in range(5)])
    return [rad(.17, 0).turn(z=.32).at(-.17, .2, .02), rad(.15, 1).turn(z=-.42).at(.19, .16, .1)]
@food('huerto_lechuga')
def _():
    out = [egg(.17, .17, .17, lambda p: mix('#d9f2a0', '#a4d765', ss(-.2, .6, fbm(p, 8, 3))), gloss=.3, soft=.7).bump(lambda p: .02*fbm(p, 9, 3), .03).at(0, .2, 0)]
    for j, (n, r, t, c, l) in enumerate(((5, .06, .15, ('#cdee95', '#b6e07a'), .28), (7, .1, .5, ('#9ad65f', '#86c94e'), .32), (8, .13, .95, ('#6fb944', '#5aa638'), .32))):
        for i in range(n): out.append(leaf(l, l*1.0, c[i % 2], up=.3, cup=-.45, thick=.008, wavy=.3, vein='#f2ffd0', soft=.7).turn(x=-pi/2+t).turn(y=i*2*pi/n+j*.5).at(cos(pi/2-i*2*pi/n-j*.5)*r, .05, sin(pi/2-i*2*pi/n-j*.5)*r))
    return out
@food('huerto_zanahoria')
def _(): return [carrot(.56, .1).turn(z=.38).at(.06, 0, .06), carrot(.5, .085).turn(z=-.3, y=.4).at(-.05, .03, -.08)]
@food('huerto_fresa')
def _(): return [strawberry(.21).turn(z=.32).at(-.15, .22, 0), strawberry(.17).turn(z=-.5, x=.15).at(.2, .15, .1)]
@food('huerto_guisante')
def _():
    def pod(n, seed, l=.62):
        x = np.linspace(-1, 1, 15); P = [(u*l/2, .1*u*u, 0) for u in x]; R = [.012+.075*max(0, 1-u*u)**.55 for u in x]; sh = Cut(curve(P, R, lambda p: mix('#86cf4e', '#4f9e35', ss(.02, -.06, p[:, 1]+.4*0)), n=22, gloss=.6, soft=.6), curve([(a, b+.052, c+.035) for a, b, c in P[1:-1]], [r*.92 for r in R[1:-1]], '#c9ef8c', n=20), .008)
        peas = [ball(.062-.008*abs(u)*1.4, lambda p: mix('#7ccc3c', '#c2f07a', ss(-.05, .06, p[:, 1])), gloss=.95, soft=.7).at(u*l*.4, .012+.064*u*u, .012) for u in np.linspace(-.82, .82, n)]; f = [q for i, q_ in enumerate(peas) for q in face(q_, q_.t[1]+.004, .021, .62, ['smile', 'happy', 'open', 'sleep', 'smile'][(i+seed) % 5], x=q_.t[0])]
        return Many([sh]+peas+f+[curve([(l/2-.01, .1, 0), (l/2+.05, .13, 0), (l/2+.09, .2, 0)], [.014, .011, .014], '#5fa63a'), leaf(.09, .05, LEAFS[0], up=.2).turn(y=1.2).at(l/2, .1, 0), curve([(l/2+.02, .12, .01), (l/2+.12, .1, .02), (l/2+.12, .02, .03), (l/2+.06, .04, .03)], .005, '#8fce5e', n=16)])
    return [pod(5, 0).turn(z=.22, x=-.1).at(-.02, .3, -.08), pod(4, 2, .54).turn(z=-.16, x=-.1).at(.03, .07, .1)]
@food('huerto_tomate')
def _():
    def c(p): q, a = polar(p); return mix(mix(mix('#e5342a', '#ff9a6a', ss(.3, .16, np.abs(sin(a*2)))*ss(.13, .1, q)), '#ffca5c', ss(.02, .011, np.hypot(((a*8/2/pi) % 1-.5)*2*pi/8*q, (q-.075)*.8))), '#c9201f', ss(.132, .142, q))
    return [tomato(.23).turn(z=.08).at(-.13, .2, -.03), Many([Cut(egg(.15, .13, .15, '#e5342a', gloss=.9, soft=.7), box(.5, .3, .5, .01, c, gloss=.95, soft=.8).at(0, .15, 0), .008)]).turn(x=1.0, z=-.25).at(.22, .1, .13)]
@food('huerto_girasol')
def _():
    def seeds(p): d, w = cells(p*A(1, .3, 1), 24); return d, w
    h = egg(.17, .075, .17, lambda p: mix(mix('#5f3418', '#a8692f', ss(.35, .1, seeds(p)[0])), '#e8a640', ss(.13, .165, polar(p)[0])*.6), gloss=.3).bump(lambda p: .014*seeds(p)[0]).at(0, .01, 0)
    pet = [leaf(.19, .1, ['#ffc21f', '#ffd84a', '#f7a81c'][(i+j) % 3], up=.16-.12*j, cup=.35, vein='#e88a14', soft=.7).turn(y=(i+.5*j)*2*pi/14).at(cos(pi/2-(i+.5*j)*2*pi/14)*.135, -.01-.015*j, sin(pi/2-(i+.5*j)*2*pi/14)*.135) for j in (0, 1) for i in range(14)]
    fl = Many([h]+pet).turn(x=.62).at(-.04, .27, -.05); g = G(4)
    pip = lambda: egg(.026, .012, .042, lambda p: mix('#3b2a22', '#fff3dc', ss(.35, .55, np.abs(((p[:, 0]*55) % 1)-.5)*2*.9)), gloss=.5)
    return [fl]+[pip().turn(x=g.random()*.5, y=g.random()*6).at(x, .02+y, z) for x, y, z in ((-.27, 0, .27), (-.17, 0, .33), (-.06, 0, .31), (.05, 0, .35), (.15, 0, .29), (.25, 0, .3), (-.12, .025, .31), (.0, .025, .34), (.1, .025, .32), (.19, .02, .34), (.02, .05, .32))]
@food('huerto_maiz')
def _():
    def k(p): a = np.arctan2(p[:, 2], p[:, 0]); y = p[:, 1]/.042; r = np.floor(y); u = (a/(2*pi)*15+.5*(r % 2)) % 1-.5; v = y % 1-.5; return np.sqrt((u*1.02)**2+(v*1.05)**2), _t_(r, np.floor(a/(2*pi)*15+.5*(r % 2)))
    def _t_(a, b): return (np.sin(a*12.9+b*78.2)*43758.5) % 1
    cob = lathe([(0, 0), (.06, .02), (.115, .12), (.12, .34), (.08, .53), (.03, .6), (0, .605)], lambda p: mix(mix('#ffd426', '#fff08e', k(p)[1]), '#f7b52a', ss(.42, .62, k(p)[0])), e=.01, gloss=.85, soft=.7).bump(lambda p: .013*ss(.3, .62, k(p)[0]))
    husk = [leaf(.52, .24, ['#8ccf55', '#6ab441', '#a5dc6d'][i % 3], up=.12, cup=.5 if i < 4 else .3, thick=.009, vein='#d8f3a6').turn(x=-pi/2+t).turn(y=a).at(cos(pi/2-a)*.05, .0, sin(pi/2-a)*.05) for i, (a, t) in enumerate(((1.75, .34), (-1.75, .34), (2.7, .2), (-2.7, .2), (1.0, .75), (-.95, .85)))]
    silk = [curve([(0, .58, 0), (x*.5, .66, z), (x, .7+.02*i % 3*.02, z*2)], [.006, .004], '#f7d98a', n=8) for i, (x, z) in enumerate(((-.08, .02), (-.04, .03), (0, .04), (.05, .02), (.09, 0)))]
    return [Many([cob]+husk+silk+[egg(.05, .05, .05, '#5fa63a').at(0, -.01, 0)]+face(cob, .33, .042, .95)).turn(z=-.3)]
@food('huerto_arandano')
def _(): return [blueberry(r).turn(x=a, z=b).at(x, y, z) for x, y, z, r, a, b in ((-.17, .13, .06, .13, .5, .3), (.12, .12, .13, .125, .75, -.35), (0, .13, -.12, .125, .1, 0), (.27, .11, -.05, .105, .3, -.6), (-.03, .32, .0, .13, .55, .1), (-.29, .1, -.09, .095, .2, .6))]+[leaf(.24, .13, LEAFS[0], up=.25).turn(y=-1.9).at(-.08, .33, -.1), leaf(.22, .12, LEAFS[1], up=.3).turn(y=1.6).at(.08, .32, -.1), curve([(0, .3, -.1), (.02, .43, -.12), (.1, .5, -.12)], [.014, .011, .015], '#8a5a33')]
@food('huerto_calabaza')
def _(): b = gourd(); return [Many([b]+gourd_top())]+face(b, .2, .1, 1.7)
def gourd(r=.32, c=('#f58a24', '#ffb145', '#d9651a')):
    rib = lambda p: np.abs(sin(np.arctan2(p[:, 2], p[:, 0])*4.5))
    return egg(r, r*.78, r, lambda p: mix(mix(c[0], c[1], ss(.35, 1, rib(p))*ss(-.8, .6, p[:, 1]/r)), c[2], np.maximum(ss(.28, .02, rib(p))*.8, ss(-.2, -.75, p[:, 1]/r)*.5)), gloss=.5, soft=.6).bump(lambda p: r*.13*(1-rib(p)**.7)*ss(r*.02, r*.3, polar(p)[0])+r*.3*ss(r*.55, 0, polar(p)[0])*(p[:, 1] > 0)+.003*fbm(p, 14)).at(0, r*.7, 0)
def gourd_top(r=.32, y=None): y = y or r*1.18; return [curve([(0, y, 0), (.01, y+.1, 0), (.06, y+.17, .01), (.12, y+.18, .02)], [.055, .034, .032, .042], lambda p: mix('#6f9a3f', '#a8c55c', ss(-.3, .5, sin(np.arctan2(p[:, 2], p[:, 0])*7))), gloss=.3), leaf(.24, .2, LEAFS[1], up=.1, cup=.2, wavy=.2).turn(y=-1.0).at(-.02, y+.015, .02), leaf(.17, .13, LEAFS[0], up=.1, wavy=.2).turn(y=1.3).at(.03, y+.015, .02), curve([(.02, y+.02, .03), (.12, y+.05, .1), (.2, y-.01, .1), (.17, y-.06, .15), (.23, y-.1, .17)], .008, '#8fce5e', n=22)]
def rind(p, r): a = np.arctan2(p[:, 2], p[:, 0]); s = np.abs(sin(a*5+.55*fbm(p, 9, 2)*1.6)); return mix(mix('#8fd05a', '#c0e98a', ss(.6, 1, s)), '#2f7d3a', ss(.52, .28, s+.18*fbm(p, 16, 2)))
@food('huerto_melon')
def _():
    m = egg(.28, .265, .28, lambda p: rind(p, .28), gloss=.75, soft=.4).at(-.07, .26, -.1); t = lambda p: np.hypot(p[:, 0], p[:, 1])
    sd = [(cos(a)*r, sin(a)*r) for a, r in ((-.45, .13), (-1.0, .16), (-1.57, .12), (-2.1, .16), (-2.7, .13), (-1.25, .07), (-1.95, .07))]
    pits = lambda p: np.minimum.reduce([np.hypot((p[:, 0]-x), (p[:, 1]-y)*.7) for x, y in sd])
    w = Cut(disk(.25, .1, .012, '#2f8d45').turn(x=pi/2).at(0, 0, -.05), box(.7, .4, .4, .01, '#ff5a5f', gloss=.7, soft=.8).at(0, .2, 0), .008); w.f0 = w.f
    q = S(w.f, .3, lambda p: mix(mix(mix(mix('#ff4f58', '#ff8a7a', ss(-.2, .7, fbm(p, 14, 3))), '#f4ffd8', ss(.2, .213, t(p))), '#2f8d45', ss(.226, .234, t(p))), '#3a1c1a', ss(.013, .009, pits(p))), gloss=.85, soft=.8)
    return [m, curve([(-.07, .5, -.1), (-.06, .57, -.1), (.0, .6, -.09)], [.016, .012, .017], '#6f9a3f'), q.turn(z=.18, x=-.22).at(.15, .27, .24)]
@food('huerto_estrella')
def _():
    fr = slab(rosette(5, .1, .185, 1.), .46, .03, '#ffd22e'); f = fr.f; b = S(lambda p: f(np.column_stack([p[:, :2]/np.maximum(np.sqrt(np.clip(1-(p[:, 2]/.245)**2, .02, 1))[:, None], .16), p[:, 2]]))*.55, .3, lambda p: mix(mix('#ffd62e', '#fff08a', ss(.07, .17, np.hypot(p[:, 0], p[:, 1]))*.7), '#b9cf3a', ss(.16, .24, np.abs(p[:, 2]))*.7), gloss=.95, soft=.9)
    sl = star_(.17, .045, lambda p: mix(mix('#fff3a0', '#ffe04a', ss(.05, .13, np.hypot(p[:, 0], p[:, 1]))), '#8a6a24', ss(.014, .008, np.abs(np.hypot(((np.arctan2(p[:, 1], p[:, 0])*5/2/pi-.25) % 1-.5)*2*pi/5*np.hypot(p[:, 0], p[:, 1]), np.hypot(p[:, 0], p[:, 1])-.05)))), .9, gloss=.95, soft=1)
    return [b.turn(y=.95, x=.15).at(-.1, .2, -.06), sl.turn(x=-.35, z=.15).at(.17, .15, .18), sl.big(.8).turn(x=-1.25, z=.6).at(-.08, .02, .29), *sprig(.9, -.3, .22, -.14, -2.)]
@food('casero_ensalada_huerta')
def _():
    b = bowl('#d9a066', '#fff3d9', wave=.01); out = [b, egg(.29, .09, .29, '#7cc653').bump(lambda p: .03*fbm(p, 9, 3), .04).at(0, .21, 0)]
    out += [leaf(.24, .2, ['#8fd05a', '#b6e57c', '#6ab441'][i % 3], up=.12, cup=.3, wavy=.32, vein='#eaffc4').turn(x=-.35).turn(y=i*2*pi/9).at(cos(pi/2-i*2*pi/9)*.14, .25, sin(pi/2-i*2*pi/9)*.14) for i in range(9)]
    out += [tomato(.075).turn(x=.5).at(-.12, .35, .12), tomato(.07).turn(z=-.4).at(.0, .4, -.02), slice_tomato(.085).turn(x=.75, z=.2).at(.13, .34, .14), cuke().turn(x=.9, z=-.3).at(.02, .35, .17), cuke(.075).turn(x=.5, z=.5).at(-.19, .34, .0), radish_slice().turn(x=.6, z=-.4).at(.17, .36, -.01), radish_slice(.055).turn(x=.8).at(-.05, .39, .1), *drops(9, .17, .4, '#ffd23c', .018, 6, (1, 1, 1)), flower('#ffb84a', '#e8742c', .055).turn(x=.6).at(.08, .42, .04)]
    return out+face(b, .15, .075, 1.25, 'open')
@food('casero_crema_zanahoria', ST2)
def _():
    b = Many([bowl('#7fb95a', '#fff3d9', dots='#fff3d9')]+[curve([(k*.32, .24, 0), (k*.44, .25, 0), (k*.43, .15, 0), (k*.29, .14, 0)], .022, '#7fb95a', gloss=.7) for k in (-1, 1)], .015); h = slab(heart(.085), .02, .009, '#fff6e0', gloss=.4, soft=.5).turn(x=-pi/2).at(-.05, .255, .05)
    coin = lambda r: disk(r, .024, .009, lambda p: (lambda q, a: mix(mix('#ffb14a', '#ff8a26', ss(r*.3, r*.6, q)), '#ffcf7a', ss(.6, .95, np.abs(cos(a*6)))*ss(r*.5, r*.2, q)))(*polar(p)), gloss=.7, soft=.8, wave=.004, n=8)
    return [b, broth('#ff8726', '#ffae4c'), h, coin(.055).turn(x=.4).at(.13, .28, .05), coin(.05).turn(x=.3, z=.4).at(.19, .28, -.03), coin(.05).turn(x=.5, z=-.3).at(.11, .285, -.05), *[leaf(.09, .03, LEAFS[i % 3], up=.25).turn(y=i*1.1-2).at(.05, .27, -.1) for i in range(4)]]+face(b, .15, .075, 1.25)
@food('casero_mermelada_fresa')
def _():
    p1 = strawberry(.036).at(0, .13, .226); return jar(lambda p: mix(mix('#d9203c', '#ff5f62', ss(-.2, .7, fbm(p, 10, 3))), '#ffd873', ss(.0045, .0025, cells(p, 15)[0]/15*1.)), lambda p: .008*fbm(p, 14, 2), cloth_lid('#ef5a5f', '#fff6ec', ribbon='#4d9a3c'))+tag(.13, .213, [p1])+[strawberry(.1).turn(z=-1.1, y=-.3).at(.29, .09, .1), strawberry(.075).turn(z=1.0, y=.4).at(-.27, .07, .15)]
@food('casero_sopa_guisantes', ST2)
def _():
    b = bowl('#ffc94a', '#ffffff', wave=.011); pe = lambda r: ball(r, lambda p: mix('#6fc035', '#c2f07a', ss(-.04, .05, p[:, 1])), gloss=.95, soft=.7)
    return [b, broth('#8ccb4f', '#b5e578'), *[egg(r, .012, r*.85, '#fff6e0', gloss=.4).at(x, .257, z) for x, z, r in ((-.15, .06, .045), (-.08, .13, .03), (-.2, -.02, .025), (-.02, .18, .02))], *[pe(.04+.004*(i % 2)).at(x, .275, z) for i, (x, z) in enumerate(((.1, .05), (.17, .0), (.12, -.05), (.05, -.02), (.18, .08)))], pe(.04).at(.115, .325, .0), *sprig(1., -.0, .28, -.07, -.2, 3)]+face(b, .15, .075, 1.25, 'happy')
@food('casero_tarta_fresa')
def _():
    """Una porción de frente: bizcocho, nata y fresas."""
    a = .42; R_ = .52; H = .3
    def wedge(p): q = p[:, 0], p[:, 2]+.3; n = np.abs(q[0])*cos(a)-q[1]*sin(a)*1.0; return np.maximum(n, np.hypot(*q)-R_)
    def f(p): d, h = wedge(p)+.012, np.abs(p[:, 1])-H/2+.012; return (np.minimum(np.maximum(d, h), 0)+np.hypot(np.maximum(d, 0), np.maximum(h, 0))-.012)*.9
    def c(p):
        y = p[:, 1]+H/2+.006*noise(p, 14); lay = np.maximum(ss(.012, -.004, np.abs(y-.1)-.018), ss(.012, -.004, np.abs(y-.2)-.018)); sp = mix('#ffd98c', '#f0b45c', ss(.0, .7, fbm(p, 24, 3)))
        side = mix(sp, '#fff6ea', lay); side = mix(side, '#ef4a55', ss(.03, .018, np.hypot(((p[:, 0]*9+.5) % 1-.5)/9, y-.1))*.9+0); return mix(side, '#ffd3dc', np.maximum(ss(.262, .272, y), ss(-.03, -.012, np.hypot(p[:, 0], p[:, 2]+.3)-R_)))
    cake = S(f, .6, c, gloss=.2, soft=.6).bump(lambda p: .006*ss(-.01, -.03, wedge(p))*0+.004*fbm(p, 22, 2)*(np.abs(p[:, 1]) < .1)); s = cake.at(0, .15, .0)
    top = Many([cream(.062).at(x, .3, z) for x, z in ((-.14, .1), (0, .15), (.14, .1))]); m = Many([s, top, strawberry(.115).at(0, .4, -.0).at(0, .0, -.02), strawberry(.05, False).at(0, .0, 0).at(-.07, .34, -.1)]); return [plate('#fffaf0', '#ff9fb5', .46, 18), Many([m]).turn(y=pi-.75).at(0, .04, 0), *sprig(.6, .06, .5, .02, .5)]
@food('casero_pisto_jardin', ST2)
def _():
    pan = Many([lathe([(0, 0), (.27, 0), (.33, .04), (.345, .16), (.33, .165), (.3, .05), (0, .04)], lambda p: mix('#c95a34', '#7a3018', ss(-.2, .8, fbm(p, 7, 3))*.5), e=.012, gloss=.6)]+[egg(.07, .028, .05, '#c95a34', gloss=.6).at(k*.38, .14, 0) for k in (-1, 1)], .03); g = G(9); cols = ['#ef4a35', '#ffc43a', '#74b944', '#8a4a9e', '#f2803a', '#e9f0a8']
    cub = [box(.085, .075, .085, .02, (lambda p, c=cols[i % 6]: mix(c, mix(c, '#5a2a18', .5), ss(.4, .9, fbm(p, 12)))), gloss=.8, soft=.7).turn(x=g.random(), y=g.random()*3, z=g.random()).at(x, .13+y*.5, z) for i, (x, y, z, a) in enumerate(pile(30, .29, 9, .1))]
    egg_ = Many([egg(.14, .022, .12, lambda p: mix('#ffffff', '#f3c98a', ss(.1, .135, polar(p)[0])*.7), gloss=.5, soft=.5).bump(lambda p: .014*fbm(p, 7, 2)*-1, .02), ball(.055, lambda p: mix('#ffa41f', '#ffcf4a', ss(0, .05, p[:, 1])), gloss=1, soft=1).at(.01, .02, .01)], .02).turn(x=.12).at(0, .235, .02)
    return [pan, disk(.31, .05, .02, '#d9502c', gloss=.8).at(0, .08, 0)]+cub+[egg_]+sprig(.75, .14, .26, .1, .8)+face(pan, .075, .075, 1.25)
@food('casero_pan_girasol')
def _():
    pet = [egg(.1, .075, .13, baked(up=.05), gloss=.3, soft=.5).at(0, .07, .27).turn(y=i*2*pi/10) for i in range(10)]; mid = egg(.21, .12, .21, baked('#e8a658', '#b8682a', '#7a3d18', .08), gloss=.35).at(0, .1, 0); g = G(3)
    b = Many(pet+[mid], .025).bump(lambda p: .005*fbm(p, 18, 3), .01); sd = [egg(.014, .009, .024, ['#fff1c4', '#4a3226', '#f0c05a'][i % 3], gloss=.4).turn(y=g.random()*6).at(x, .115+.115*np.sqrt(max(0, 1-(x*x+z*z)/.05)), z) for i, (x, _, z, a) in enumerate(pile(34, .185, 3, .0))]
    return [board(.86, .7), b.at(0, .05, 0)]+[q.at(0, .045, 0) for q in sd]+[egg(.012, .008, .02, '#fff1c4').turn(y=i).at(*q) for i, q in enumerate(((-.33, .068, .28), (.34, .068, .26), (.28, .068, .31)))]
@food('casero_palomitas')
def _():
    st = lambda p: mix('#fff8ee', '#ef4d4d', ss(-.12, .12, sin(np.arctan2(p[:, 2], p[:, 0])*9))); b = lathe([(0, 0), (.17, 0), (.25, .34), (.232, .34), (.155, .03), (0, .03)], st, e=.006, wave=.02, n=18, gloss=.35, soft=.35)
    return [b]+[popcorn(i, .082+.012*(i % 3)).at(x, .34+y, z) for i, (x, y, z, a) in enumerate(pile(26, .23, 11, .17))]+[popcorn(40, .07).at(.32, .05, .1), popcorn(41, .06).at(-.29, .05, .15), egg(.075, .075, .01, '#fff8ee').at(0, .16, .215)][:2]+face(b, .17, .065, 1.35, 'open')
@food('casero_bizcocho_arandano')
def _():
    ln = lathe([(0, 0), (.16, 0), (.235, .2), (.22, .2), (0, .19)], lambda p: mix('#7fb0ee', '#cfe2ff', ss(-.5, .7, sin(np.arctan2(p[:, 2], p[:, 0])*26))), e=.006, gloss=.2).bump(lambda p: .007*sin(np.arctan2(p[:, 2], p[:, 0])*26), .01)
    top = Many([egg(.27, .15, .27, baked('#ffd992', '#dd9240', '#a35a24', .1), gloss=.25, soft=.5).at(0, .23, 0)]).bump(lambda p: .014*fbm(p, 8, 3), .02); icing = egg(.215, .1, .215, '#fff8f0', gloss=.9, soft=.5).warp(lambda p: p*(1+.16*sin(np.arctan2(p[:, 2], p[:, 0])*5+1)[:, None]*.6+.1*sin(np.arctan2(p[:, 2], p[:, 0])*3)[:, None]*.6), 1.2).at(0, .315, 0)
    return [ln, top, icing]+[blueberry(.058).turn(x=a, z=b).at(x, y, z) for x, y, z, a, b in ((.0, .43, .0, .5, 0), (-.1, .405, .04, .6, .5), (.095, .405, .03, .5, -.5), (.0, .395, .11, .9, 0), (-.2, .29, .16, .9, .6), (.2, .28, .15, .9, -.6))]+sprig(.75, .02, .47, -.04, -.5)+face(ln, .1, .065, 1.2)
@food('casero_guiso_calabaza', ST2)
def _():
    g_ = gourd(.34); b = Cut(g_, egg(.215, .3, .215, '#ffcf7a', soft=.8).at(0, .46, 0), .02); g = G(6); k = [lambda: carrot_coin(), lambda: box(.075, .07, .075, .02, '#fff0c0', gloss=.5), lambda: ball(.036, '#8fd04a', gloss=.9), lambda: mush(.05), lambda: box(.07, .06, .07, .02, '#c97a45', gloss=.6)]
    st = [k[i % 5]().turn(x=g.random(), z=g.random()).at(x*.85, .395+y*.5, z*.85) for i, (x, y, z, a) in enumerate(pile(17, .2, 6, .06))]; lid = Many([Cut(gourd(.2), box(.6, .4, .6, .01, '#ffcf7a').at(0, .0, 0), .01)]+gourd_top(.2, .235)[:1]).turn(z=-.75, x=.1).at(.33, .0, .13)
    return [b, disk(.2, .05, .02, '#e8702c', gloss=.8, soft=.7).at(0, .35, 0)]+st+[lid]+sprig(.75, -.02, .45, .05, .4)+face(g_, .2, .1, 1.6, x=-.05)
def carrot_coin(r=.045): return disk(r, .03, .01, lambda p: mix('#ffc05a', '#ff8a26', ss(r*.3, r*.6, polar(p)[0])), gloss=.7, soft=.8)
@food('casero_sorbete_melon')
def _():
    def scoop(c, h, r=.155): return Many([ball(r, lambda p: mix(c, h, ss(-.1, .7, fbm(p, 11, 3))), gloss=.35, soft=.8), ring(r*.9, .032, c, soft=.8).bump(lambda p: .014*noise(p, 16), .02).at(0, -r*.42, 0)], .03).bump(lambda p: .007*fbm(p, 16, 3), .01)
    gl = lathe([(0, 0), (.15, 0), (.15, .015), (.03, .035), (.028, .13), (.1, .17), (.25, .33), (.235, .335), (.09, .19), (0, .16)], '#e9f7ff', e=.008, glass=True); s = scoop('#ff8a80', '#ffc0ae')
    wf = slab([(-.055, -.2), (.055, -.2), (.055, .2), (-.055, .2)], .03, .008, lambda p: mix('#f2c078', '#b87434', np.maximum(ss(.35, .48, np.abs(((p[:, 0]+p[:, 1])*22 % 1)-.5)), ss(.35, .48, np.abs(((p[:, 0]-p[:, 1])*22 % 1)-.5)))), gloss=.1)
    w = slab([(cos(a)*.13, sin(a)*.13) for a in np.linspace(pi, 2*pi, 20)], .045, .008, lambda p: mix(mix(mix('#ff5a5f', '#ff8a7a', ss(-.2, .7, fbm(p, 14))), '#f4ffd8', ss(.098, .106, np.hypot(p[:, 0], p[:, 1]))), '#2f8d45', ss(.114, .12, np.hypot(p[:, 0], p[:, 1]))), gloss=.8, soft=.8)
    return [gl, s.at(-.105, .34, .03), scoop('#b5e07a', '#e0f5b0').at(.11, .335, .02), scoop('#fff0c8', '#fffaf0', .145).at(0, .5, -.03), wf.turn(z=-.4).at(.16, .62, -.1), w.turn(z=.5, y=.2).at(-.1, .66, .03), *sprig(.7, .02, .64, .02, .3), *[egg(.009, .013, .005, '#3a1c1a', line=0).at(x, y, z) for x, y, z in ((-.16, .39, .165), (-.09, .32, .19), (-.03, .41, .17))]]+face(s.at(-.105, .34, .03), .335, .045, 1., 'smile', x=-.105)
@food('casero_banquete_estrella')
def _():
    b = star_(.21, .15, lambda p: mix('#fffdf5', '#f1e6cf', ss(.45, .1, cells(p*A(1.5, 1, 1), 26)[0])), .8, gloss=.25, soft=.5).bump(lambda p: .009*cells(p*A(1.5, 1, 1), 26)[0]).turn(x=-.5).at(0, .24, -.05); nori = box(.13, .1, .02, .006, '#2c5a45').turn(x=-.5).at(0, .12, .075)
    ff = list(flat(face(b, .27, .06, 1.15, 'happy'))); sun_ = Many([egg(.075, .03, .065, '#ffffff', gloss=.5), ball(.035, '#ffb52e', gloss=1, soft=1).at(0, .02, 0)], .015)
    return [plate('#5a4a9c', '#ffd766', .48), disk(.36, .02, .008, lambda p: mix('#8fd05a', '#6ab441', ss(-.2, .6, fbm(p, 9, 3)))).bump(lambda p: .014*fbm(p, 9, 3)+.03*0, .03).at(0, .04, 0), b]+ff+[tomato(.07).turn(x=.4).at(-.27, .13, .13), tomato(.06).turn(z=-.4).at(-.19, .12, .23), *[carrot_star(.06, i).at(*q) for i, q in enumerate(((.17, .13, .24), (.28, .15, .12), (.05, .11, .29)))], sun_.turn(x=.5).at(-.05, .13, .27), raspberry(.05).at(.33, .13, .0), blueberry(.045).turn(x=.6).at(.3, .12, -.07), *sprig(.8, -.32, .1, .0, -1.7), curve([(.17, .3, -.12), (.2, .62, -.14)], .007, '#e2b678'), slab([(0, 0), (.15, -.045), (0, -.09)], .01, .004, '#ff6f61').at(.2, .61, -.14)]
def carrot_star(r, i): return star_(r, .03, lambda p: mix('#ffc05a', '#ff8a26', ss(r*.2, r*.6, np.hypot(p[:, 0], p[:, 1]))), .8, gloss=.7, soft=.8).turn(x=-1.0, z=i*.5)
