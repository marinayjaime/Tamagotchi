"""Objetos de la casa y del jardín, esculpidos con los colores de cada hogar. `carve('plush', color, size=.4)` devuelve una pieza de `kit.py`
   ya en triángulos; se guarda en `build/deco/` y solo se vuelve a esculpir si cambia el código."""
import hashlib, os, pickle
from things import *
from sculpt import mesh
HERE = os.path.dirname(os.path.abspath(__file__)); BOX = HERE+'/build/deco'
DECO = {}
def deco(tris=1200):
    def add(f): DECO[f.__name__] = (f, tris); return f
    return add
_code = hashlib.sha256(b''.join(open(f'{HERE}/{n}.py', 'rb').read() for n in ('sculpt', 'foods', 'things', 'deco'))).hexdigest()[:12]
def carve(name, *args, tris=None, glow=0., sway=0.):
    from kit import Part
    f, n = DECO[name]; n = tris or n; args = tuple(tuple(round(float(x), 4) for x in C(a)) if isinstance(a, (str, np.ndarray)) and (not isinstance(a, str) or a.startswith('#')) else a for a in args)
    path = f'{BOX}/{name}-{hashlib.sha256(repr((_code, args, n)).encode()).hexdigest()[:16]}.pkl'
    if os.path.exists(path): v, N, fc, c, g = pickle.load(open(path, 'rb'))
    else:
        v, fc, N, c, m = mesh(f(*[C(a) if isinstance(a, tuple) else a for a in args]), n); a = np.cross(v[fc[:, 1]]-v[fc[:, 0]], v[fc[:, 2]]-v[fc[:, 0]]); g = m[:, 2]
        if (np.einsum('ij,ij->i', a, N[fc].mean(1)) < 0).mean() > .5: fc = fc[:, ::-1]
        os.makedirs(BOX, exist_ok=True); tmp = f'{path}.{os.getpid()}'; pickle.dump((v, N, fc, c, g), open(tmp, 'wb')); os.replace(tmp, path)
    p = Part(v, N, fc, np.zeros((len(v), 2)), c).soft(); p.d[:, 2] = np.maximum(g, glow)
    if sway: h = v[:, 1].max(); p.d[:, 1] = np.clip(v[:, 1]/h, 0, 1)**2*sway
    return p
def fur(c, hi=None, f=22): hi = mix(c, '#ffffff', .28) if hi is None else hi; return lambda p: mix(c, hi, ss(-.2, .8, fbm(p, f, 2)))
def lighter(c, k=.4): return mix(c, '#ffffff', k)
def darker(c, k=.3): return mix(c, '#5a2a18', k)

# ---------- Juguetes ----------
@deco(1500)
def plush(c, kind='bear'):
    """Peluche cosido: barriga clara, parche, costuras y lazo. Sentado en y = 0, mide 1 de alto."""
    w = lighter(c, .62); f, fw = fur(c), fur(w); st = darker(c, .45); r = .4
    ears = {'bear': [egg(.1, .1, .06, f, gloss=.05).at(k*.2, .9, 0) for k in (-1, 1)]+[egg(.06, .06, .03, fw, gloss=.05).at(k*.2, .9, .045) for k in (-1, 1)], 'bunny': [egg(.075, .24, .05, f, gloss=.05).turn(z=-k*.2).at(k*.13, 1.02, 0) for k in (-1, 1)]+[egg(.042, .17, .03, '#ffc2cc', gloss=.05).turn(z=-k*.2).at(k*.13, 1.02, .035) for k in (-1, 1)]}[kind]
    head = egg(.27, .235, .23, f, gloss=.05).at(0, .7, .02); body = egg(.25, .25, .22, f, gloss=.05).at(0, .27, 0); out = [Many([head, body]+ears+[egg(.085, .15, .08, f, gloss=.05).turn(z=k*.75).at(k*.25, .36, .06) for k in (-1, 1)]+[egg(.105, .09, .15, f, gloss=.05).at(k*.17, .1, .17) for k in (-1, 1)], .02)]
    out += [egg(.15, .16, .05, fw, gloss=.05).at(0, .27, .19), egg(.105, .075, .07, fw, gloss=.05).at(0, .635, .215), egg(.034, .024, .02, '#5a3026', gloss=.8).at(0, .675, .28), curve([(-.04, .615, .276), (-.018, .6, .284), (0, .628, .286), (.018, .6, .284), (.04, .615, .276)], .007, '#5a3026')]
    out += [egg(.028, .034, .018, '#3a221c', gloss=1).at(k*.105, .735, .222) for k in (-1, 1)]+[egg(.009, .01, .006, '#ffffff', glow=1).at(k*.105-.009, .748, .238) for k in (-1, 1)]+[egg(.042, .025, .01, '#ff9d9d', glow=.2).at(k*.18, .665, .19) for k in (-1, 1)]
    out += [egg(.055, .055, .02, fw, gloss=.05).at(k*.17, .1, .31) for k in (-1, 1)]+[box(.09, .085, .02, .01, '#ffd66b', gloss=.05).turn(z=.3).at(.13, .17, .205)]+[tube([(.13+a, .17+b, .214), (.13+a*1.6, .17+b*1.6, .206)], .005, st) for a, b in ((.03, .015), (-.03, -.015), (-.012, .034), (.012, -.034))]
    return out+[bow(REDC if np.abs(C(c)-C(REDC)).sum() > .5 else '#5fb8e8', 1.15).at(0, .5, .2)]
@deco(900)
def yarn(c): return [yarn_(.2, (c, lighter(c, .4), darker(c, .3))).parts[0]]
@deco(700)
def ball_(a, b, c, d):
    k = np.array([C(a), C(b), C(c), C(b), C(d), C(b)], F); return [ball(.2, lambda p: mix(k[(np.floor((np.arctan2(p[:, 2], p[:, 0])/(2*pi)) % 1*6)).astype(int) % 6], '#ffffff', ss(.045, .036, np.hypot(p[:, 0], p[:, 2]))), gloss=1, soft=.4).turn(z=-.5, x=.35)]
@deco(420)
def block(c, k=0):
    pic = [star_(.055, .02, '#ffe58a'), slab(heart(.05), .02, .007, '#ffffff'), leaf(.13, .08, '#ffffff', up=0, cup=0).turn(x=-1.57).at(0, -.065, 0)][k % 3]; s = .22
    b = box(s, s, s, .034, lambda p: mix(mix(c, '#ffffff', .08+.1*fbm(p*A(2, 14, 2), 5, 2)), lighter(c, .55), ss(.07, .078, np.sort(np.abs(p), 1)[:, 1])*ss(.105, .1, np.sort(np.abs(p), 1)[:, 1])), gloss=.4, soft=.4)
    return [b]+[pic.at(0, 0, s/2)]
@deco(1000)
def duck():
    y = lambda p: mix('#ffc91f', '#ffe56a', ss(-.08, .12, p[:, 1])); return [Many([egg(.125, .085, .1, y, gloss=.9, soft=.8).at(0, .06, 0), egg(.05, .06, .05, y, gloss=.9).turn(z=.9).at(-.11, .105, 0), ball(.083, y, gloss=.9, soft=.8).at(.06, .195, 0)], .035), egg(.06, .04, .02, '#ffb71a', gloss=.8).turn(z=-.2).at(-.02, .075, .092), egg(.06, .04, .02, '#ffb71a', gloss=.8).turn(z=-.2).at(-.02, .075, -.092), Many([egg(.045, .014, .036, '#ff8a2e', gloss=.7).turn(z=.18).at(.145, .19, 0), egg(.036, .01, .03, '#e8701c', gloss=.7).turn(z=-.1).at(.138, .172, 0)], .005)]+[q for k in (-1, 1) for q in (egg(.014, .018, .012, '#3a221c', gloss=1).at(.108, .22, k*.054), egg(.02, .012, .008, '#ff9d7a', glow=.2).at(.112, .188, k*.062))]+[curve([(.05, .27, 0), (.04, .305, 0), (.07, .315, 0)], [.012, .009, .004], '#ffd84a')]

# ---------- Cocina ----------
@deco(1700)
def fruit():
    return FOOD['bayas_silvestres']()[:2]+[ball(.135, lambda p: mix('#e5342a', '#ff8a5a', ss(-.05, .13, p[:, 1]+.05*fbm(p, 9))), gloss=.9, soft=.7).bump(lambda p: .05*ss(.07, 0, polar(p)[0])*(p[:, 1] > 0)).at(-.12, .31, .06), curve([(-.12, .39, .06), (-.115, .45, .06), (-.09, .48, .06)], .012, '#8a5a33'), leaf(.1, .055, LEAFS[1], up=.3).turn(y=1.2).at(-.115, .43, .06), ball(.12, lambda p: mix('#ff9a1f', '#ffc04a', ss(-.05, .12, p[:, 1])), gloss=.7, soft=.8).bump(lambda p: .004*cells(p, 34)[0]).at(.12, .3, .09), *[curve([(-.05+.05*i, .3, -.16+.02*i), (.06+.05*i, .43, -.1), (.2+.02*i, .4+.02*i, -.03)], [.02, .045, .018], lambda p: mix('#ffd52e', '#fff08a', ss(-.02, .04, p[:, 1])), gloss=.5) for i in range(2)], egg(.1, .13, .1, lambda p: mix('#9fd052', '#d8ec8a', ss(-.1, .1, p[:, 1])), gloss=.7).at(.0, .33, -.03), *[ball(.042, '#8a56c4', gloss=.9).at(x, y, z) for x, y, z in ((.0, .27, .17), (.05, .24, .2), (-.04, .24, .2), (.01, .2, .22), (.045, .3, .15))]]
@deco(1100)
def yarnbasket(a, b, c):
    return FOOD['bayas_silvestres']()[:2]+[Many([yarn_(.13, (k, lighter(k), darker(k)))]).at(*x) for k, x in ((a, (-.12, .3, .05)), (b, (.13, .3, .07)), (c, (.0, .33, -.1)))]+[Many([tube([(-.2, .62, .0), (.06, .3, .06)], [.014, .01], '#ffd24a', gloss=.8), ball(.032, REDC, gloss=.7).at(-.21, .635, 0)]), Many([tube([(.22, .6, .02), (-.02, .3, .08)], [.014, .01], '#ffd24a', gloss=.8), ball(.032, REDC, gloss=.7).at(.23, .615, .02)])]
@deco(1100)
def spabasket(a, b):
    roll = lambda c: Many([disk(.1, .26, .03, lambda p: mix(mix(c, '#ffffff', .5+.5*np.sign(sin(np.hypot(p[:, 0], p[:, 2])*170))*.5), c, ss(.12, .11, np.abs(p[:, 1]))), gloss=.05).bump(lambda p: .006*fbm(p, 20, 2)).at(0, -.13, 0).turn(x=pi/2)])
    return FOOD['bayas_silvestres']()[:2]+[roll(a).turn(x=-.35).at(-.1, .3, .03), roll(b).turn(x=-.35).at(.12, .3, .03), roll(lighter(b, .6)).turn(x=-.35).at(.0, .42, -.03), lathe(smooth([(0, 0), (.05, 0), (.06, .03), (.055, .14), (.025, .18), (.025, .22), (0, .22)]), '#8fd3f0', e=.004, gloss=1).at(-.04, .27, -.14), egg(.07, .035, .05, '#ffb3c8', gloss=.9).at(.03, .28, .19)]
@deco(1500)
def bread():
    crust = lambda p: mix(mix('#e8a24a', '#b8682a', ss(-.1, .75, fbm(p, 7, 3)+p[:, 1]*4)), '#fbe0ac', ss(.012, .004, np.abs(((p[:, 0]*8+p[:, 2]*2.5) % 1)-.5)/8)*ss(.02, .06, p[:, 1]))
    loaf = Cut(egg(.22, .13, .13, crust, gloss=.25).bump(lambda p: .006*fbm(p, 12, 3)-.012*ss(.02, .0, np.abs(((p[:, 0]*8+p[:, 2]*2.5) % 1)-.5)/8)*(p[:, 1] > .03), .02), box(.3, .6, .6, .005, '#ffe9bd').at(.26, 0, 0), .006).at(-.06, .15, 0)
    sl = lambda: Many([disk(.115, .035, .012, lambda p: mix(mix('#ffeec4', '#f7d696', ss(0, .7, fbm(p, 24, 2))), '#b8682a', ss(.098, .106, polar(p)[0])), gloss=.1)]); return [board(.62, .36), loaf, sl().turn(z=1.35).at(.175, .15, .0), sl().turn(z=.35, x=.12).at(.22, .085, .06), *[egg(.01, .007, .01, '#e8b060').at(x, .064, z) for x, z in ((.08, .13), (-.12, .15), (.02, .15), (.28, -.08))]]
@deco(1500)
def pot(c):
    b = lathe(smooth([(0, 0), (.15, .0), (.19, .03), (.2, .12), (.19, .2)], 14)+[(.205, .21), (.2, .225), (.175, .215), (.165, .06), (0, .05)], lambda p: mix(c, lighter(c, .35), ss(-.08, .1, p[:, 1])), e=.004, gloss=1); g = G(3)
    return [b, disk(.175, .04, .015, lambda p: mix('#f7a23a', '#ffc666', ss(-.3, .6, fbm(p, 12))), gloss=.9, soft=.7).at(0, .155, 0), *[egg(.05, .022, .035, darker(c, .15), gloss=.8).at(k*.215, .165, 0) for k in (-1, 1)], *[q.at(*x) for q, x in ((carrot_coin(.036), (.06, .19, .04)), (ball(.028, '#8fd04a', gloss=.9), (-.05, .2, .06)), (ball(.024, '#8fd04a', gloss=.9), (-.08, .2, .0)), (carrot_coin(.03).turn(x=.5), (-.01, .195, -.06)), (ball(.024, '#8fd04a', gloss=.9), (.09, .2, -.04)))], Many([tube([(.03, .19, -.02), (.16, .42, -.1)], [.012, .016], '#d9a05c'), ball(.022, REDC).at(.163, .43, -.102)])]+face(b, .1, .055, 1.05, 'happy')
@deco(1300)
def kettle(c):
    b = Many([egg(.15, .13, .15, lambda p: mix(c, lighter(c, .4), ss(-.07, .1, p[:, 1])), gloss=1).at(0, .13, 0), curve([(-.11, .1, 0), (-.2, .15, 0), (-.24, .22, 0)], [.045, .03, .024], c, gloss=1)], .02); return [b, disk(.08, .03, .012, lighter(c, .3), gloss=1).at(0, .24, 0), ball(.026, REDC, gloss=.8).at(0, .285, 0), curve([(-.1, .22, 0), (-.08, .36, 0), (.08, .36, 0), (.1, .22, 0)], .018, '#a5653a', n=18)]+face(b, .13, .055, 1.05, 'smile')
@deco(620)
def spice(c, k=0):
    b = lathe(smooth([(0, 0), (.07, 0), (.085, .03), (.085, .13), (.065, .17), (.065, .185)], 12)+[(0, .185)], lambda p: mix(c, lighter(c, .4), ss(-.06, .08, p[:, 1])), e=.004, gloss=.9); return [b, Many([disk(.072, .035, .012, '#d9a05c', gloss=.2).at(0, .185, 0), ball(.02, '#b87a42').at(0, .23, 0)], .006), egg(.045, .04, .01, '#fff6e6', gloss=.3).at(0, .09, .082), [egg(.018, .022, .006, REDC), egg(.02, .014, .006, '#6fb944').turn(z=.6), egg(.02, .02, .006, '#ffc23a'), egg(.014, .024, .006, '#8a5a33')][k % 4].at(0, .09, .09)]
@deco(1100)
def mug(c):
    u = cup('#fffaf0', .2, .15, c); return [u, disk(.14, .025, .01, '#a85f2c', gloss=1).at(0, .165, 0), *[box(.045, .03, .045, .01, '#fff6ee').turn(y=a).at(x, .195, z) for x, z, a in ((-.03, .02, .3), (.04, -.02, 1.1))]]+face(u, .11, .05, 1.)
@deco(900)
def dish(c): return [plate('#fffaf0', c, .24, 16)]
@deco(1500)
def waterbowl(c):
    b = lathe(smooth([(0, 0), (.2, 0), (.27, .04), (.29, .1), (.28, .17)], 12)+[(.295, .185), (.285, .2), (.255, .19), (.24, .1), (0, .08)], lambda p: mix(mix(c, lighter(c, .35), ss(-.05, .1, p[:, 1])), '#fffaf0', ss(.055, .065, p[:, 1]-.004*sin(np.arctan2(p[:, 2], p[:, 0])*14))), e=.004, gloss=.95); return [b]+face(b, .09, .07, 1.25, 'happy')
@deco(1700)
def vase(c, a, b):
    v = lathe(smooth([(0, 0), (.06, 0), (.095, .06), (.08, .13), (.05, .17), (.068, .2)], 14)+[(.05, .2), (0, .17)], lambda p: mix(mix(c, lighter(c, .4), ss(-.08, .08, p[:, 1])), '#ffffff', ss(.012, .006, np.abs(p[:, 1]+.02-.012*sin(np.arctan2(p[:, 2], p[:, 0])*8)))*.9), e=.003, gloss=1)
    return [v]+[q for i, (x, y, z, k) in enumerate(((-.12, .34, .02, a), (.12, .33, .03, b), (0, .4, -.02, '#ffffff'), (-.04, .3, .1, b))) for q in (curve([(0, .17, 0), (x*.4, y*.75, z*.5), (x, y, z)], .009, '#6ab441', n=8), flower(k, r=.08).turn(x=.75, z=-x*2).at(x, y, z))]+[leaf(.13, .055, LEAFS[i % 3], up=.4).turn(y=i*2.1+.4).at(0, .19, 0) for i in range(3)]
@deco(1500)
def tray(c, w):
    return [disk(.25, .035, .014, lambda p: mix(w, lighter(w, .35), .5+.5*sin(p[:, 0]*60+3*noise(p, 6))), gloss=.4), ring(.24, .018, w).at(0, .035, 0), *[q.at(-.07, .03, 0) for q in kettle(c)[:4]], Many([cup('#fffaf0', .09, .055, c)]).at(.13, .03, .07), *[Many([egg(.045, .02, .045, lambda p: mix('#f0b45c', '#c98038', ss(-.2, .7, fbm(p, 24, 2))))]+[egg(.007, .005, .007, '#5f3218').at(cos(i*2.1)*.022, .018, sin(i*2.1)*.022) for i in range(4)]).at(*x) for x in ((.12, .045, -.08), (.16, .06, -.04))]]

# ---------- Jardín ----------
@deco(1700)
def cupcake():
    ln = lathe([(0, 0), (.1, 0), (.145, .12), (.13, .125), (0, .12)], lambda p: mix('#ff9fb5', '#ffe0e8', ss(-.5, .7, sin(np.arctan2(p[:, 2], p[:, 0])*20))), e=.004, gloss=.2).bump(lambda p: .005*sin(np.arctan2(p[:, 2], p[:, 0])*20), .01)
    return [q.at(0, .04, 0) for q in [ln, egg(.155, .06, .155, baked('#ffd992', '#dd9240', '#a35a24', .06)).at(0, .13, 0), cream(.125, '#fff3f6').at(0, .15, 0), ball(.045, '#e5283c', gloss=1.1, soft=.8).at(0, .37, 0), curve([(0, .4, 0), (.01, .45, 0), (.04, .47, 0)], .007, '#5fa63a'), *[egg(.008, .008, .02, c).turn(y=i*1.7, x=.6).at(cos(i*2.4)*.1, .21+.012*(i % 5), sin(i*2.4)*.1) for i, c in enumerate(('#ffd24a', '#5fc3e8', '#8fce5e', '#ff7f92')*2)]]]+[plate('#fffaf0', '#ff9fb5', .23, 14)]
@deco(2000)
def hamper():
    """Cesta de pícnic abierta: pan, manzana, botella y mantel."""
    b = FOOD['bayas_silvestres']()[:2]; cl = egg(.27, .05, .27, lambda p: np.where((np.sin(p[:, 0]*60) > 0)[:, None] ^ (np.sin(p[:, 2]*60) > 0)[:, None], C('#ffffff'), C('#ef5a5f')), gloss=.05).bump(lambda p: .015*fbm(p, 10, 2), .02).at(0, .225, 0)
    return b+[cl, curve([(-.27, .21, 0), (-.24, .44, 0), (0, .56, 0), (.24, .44, 0), (.27, .21, 0)], .02, '#c98a53', n=20), curve([(-.13, .27, -.08), (-.17, .55, -.12)], [.05, .042], lambda p: mix('#e8a24a', '#b8682a', ss(-.1, .7, fbm(p, 9, 2)+np.sin(p[:, 1]*50)*.4)), n=4), Many([lathe(smooth([(0, 0), (.05, 0), (.055, .12), (.02, .19), (.022, .24), (0, .24)], 14), '#5fae6a', e=.003, gloss=1.1, soft=.8), disk(.02, .04, .006, '#c98a53').at(0, .235, 0), egg(.03, .03, .01, '#fff3d9').at(0, .08, .05)]).turn(z=-.3).at(.1, .24, -.08), ball(.08, lambda p: mix('#e5342a', '#ff8a5a', ss(-.03, .08, p[:, 1])), gloss=.9, soft=.7).bump(lambda p: .03*ss(.04, 0, polar(p)[0])*(p[:, 1] > 0)).at(-.05, .3, .11), slab([(-.09, -.05), (.09, -.05), (.07, .06)], .06, .012, lambda p: mix('#ffd23a', '#e8a51e', ss(.35, .1, cells(p, 14)[0])), gloss=.4).turn(x=-.4).at(.12, .3, .1)]
@deco(1500)
def pumpkin(k=0): b = gourd(.32); return [Many([b]+gourd_top())]+face(b, .2, .1, 1.7, ['smile', 'happy', 'sleep', 'open'][k % 4])
@deco(1000)
def gift(c, r):
    dots = lambda p: mix(mix(c, lighter(c, .18), ss(-.1, .1, p[:, 1])), lighter(c, .6), ss(.017, .013, np.minimum.reduce([np.hypot((p[:, i] % .1)-.05, (p[:, j] % .1)-.05) for i, j in ((0, 1), (2, 1), (0, 2))]))); b = box(.36, .3, .36, .03, dots, gloss=.3).at(0, .15, 0); l = box(.4, .08, .4, .025, c, gloss=.35).at(0, .31, 0)
    return [b, l, box(.075, .31, .37, .012, r, gloss=.5).at(0, .155, 0), box(.37, .31, .075, .012, r, gloss=.5).at(0, .155, 0), box(.08, .085, .41, .014, r, gloss=.5).at(0, .312, 0), box(.41, .085, .08, .014, r, gloss=.5).at(0, .312, 0), Many([q for a in (0, 1.57) for k in (-1, 1) for q in [egg(.09, .055, .035, r, gloss=.5).turn(z=.45*k).at(k*.085, .055, 0).turn(y=a+.4)]]+[ball(.04, lighter(r, .3)).at(0, .04, 0)], .012).at(0, .35, 0)]
