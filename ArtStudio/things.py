"""Objetos esculpidos: materiales, herramientas, juguetes y los signos de la interfaz (`ui_*`)."""
from foods import *
THING, VIEW = {}, {}
def thing(id, **view):
    def add(f): THING[id] = f; VIEW[id] = view; return f
    return add
WOODC, DARKW, STEELC, REDC = '#cf8f52', '#8f5a34', '#c3d0dc', '#ef5f52'
def wood(a=WOODC, b=None, f=6., ax=(9, 1.2, 9)): b = b if b is not None else mix(a, '#6b3a1e', .55); return lambda p: mix(mix(a, '#ffdfa8', ss(.1, .9, fbm(p*A(*ax), f/3, 2))*.35), b, ss(.55, .95, .5+.5*sin(noise(p*A(*ax), f/4)*9+p[:, 0]*60))*.55)
def smooth(P, n=26):
    from scipy.interpolate import PchipInterpolator as I
    P = np.array(P, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; u = np.linspace(0, t[-1], n); return list(zip(I(t, P[:, 0])(u), I(t, P[:, 1])(u)))
def dropform(k=1.): return smooth([(0, 0), (.09, .012), (.165, .06), (.205, .14), (.2, .235), (.15, .34), (.085, .44), (.035, .53), (.008, .6), (0, .605)], 40) if k == 1 else [(x*k, y*k) for x, y in dropform()]
def pole(a, b, r=.026, c=None): return tube([a, b], r, c or wood(), gloss=.3)
def metal(c=STEELC): return lambda p: mix(mix(c, '#ffffff', ss(-.1, .12, p[:, 1])*.5), '#8494a8', ss(.3, .9, fbm(p, 7))*.35)
def wrap(y0, y1, r, c, n=4): return [ring(r, .009, c, gloss=.4).at(0, y0+(y1-y0)*i/(n-1), 0) for i in range(n)]
def bow(c, k=1.): return Many([egg(.05*k, .032*k, .018*k, c, gloss=.4).turn(z=.5*s).at(s*.05*k, .012*k, 0) for s in (-1, 1)]+[egg(.02*k, .02*k, .02*k, mix(c, '#ffffff', .2), gloss=.4)]+[leaf(.12*k, .04*k, c, up=0, cup=0, vein=c).turn(x=1.3, z=.4*s) for s in (-1, 1)], .01*k)
def grid2(p, n): return (np.sin(p[:, 0]*n) > 0) ^ (np.sin(p[:, 1]*n) > 0)

# ---------- Materiales ----------
@thing('mat_wood')
def _():
    def log(l, r, s): 
        end = lambda p: mix(mix('#f7d9a2', '#c98a4c', .5+.5*sin(np.hypot(p[:, 0], p[:, 2])*180+2*noise(p, 9))), '#8f5a34', ss(r*.86, r*.95, np.hypot(p[:, 0], p[:, 2])))
        return disk(r, l, .018, lambda p: np.where((np.abs(p[:, 1]-0) > 0)[:, None], mix(end(p), mix('#a56b3c', '#6f4324', ss(-.1, .7, fbm(p*A(3, .8, 3), 5, 3, s))), ss(l*.5-.02, l*.5-.034, np.abs(p[:, 1]-l/2))), end(p)), gloss=.12).bump(lambda p: .012*fbm(p*A(3, .6, 3), 6, 3, s)*ss(l*.5-.01, l*.5-.04, np.abs(p[:, 1]-l/2)), .02).at(0, -l/2, 0).turn(x=pi/2)
    return [log(.7, .125, 1).turn(y=.5).at(-.14, .125, .03), log(.7, .13, 4).turn(y=.5).at(.16, .13, -.03), log(.66, .12, 8).turn(y=.5).at(.0, .34, .0), *sprig(.9, .12, .44, .2, .4), mush(.05).turn(x=.8, y=.4).at(-.13, .4, .26)]
@thing('mat_stone')
def _():
    def st(a, b, d, c, s):
        n = G(s).normal(size=(11, 3)); n /= np.linalg.norm(n, axis=1)[:, None]; k = G(s+1).uniform(.72, .9, 11); R_ = A(a, b, d)
        f = lambda p: np.maximum(length(p/R_)-1, ((p/R_)@n.T-k).max(1))*min(a, b, d)*.8; sp = lambda p: ss(.45, .7, fbm(p, 34, 2, s))
        return S(f, max(a, b, d), lambda p: mix(mix(mix(c, '#f1f4fa', ss(-.3, .9, (p[:, 1]/b)+.7*fbm(p, 7, 3, s))*.55), '#5f6a84', ss(.0, .08, .05-np.abs(fbm(p, 4.5, 2, s+9)))*.55), '#ffffff', sp(p)*.35), gloss=.08, soft=.25).bump(lambda p: .008*fbm(p, 13, 3, s)-.01*ss(.05, .0, np.abs(fbm(p, 4.5, 2, s+9))), .03)
    moss = lambda a, x, y, z: egg(a, a*.4, a*.8, lambda p: mix('#6fae45', '#a5dc6d', ss(-.2, .7, fbm(p, 24, 2))), gloss=.05).bump(lambda p: .014*fbm(p, 24, 2)+.01*fbm(p, 9), .03).at(x, y, z)
    return [st(.25, .2, .2, '#9aa6bd', 1).at(-.12, .17, -.05), st(.18, .14, .16, '#b9b2b4', 6).at(.2, .12, .05), st(.12, .09, .11, '#8492b2', 12).at(.0, .08, .23), Many([moss(.1, -.17, .325, -.02), moss(.06, -.07, .33, .01), moss(.05, -.26, .28, .03)], .03), moss(.05, .22, .235, .06), *[leaf(.13, .035, LEAFS[i % 3], up=.4).turn(y=.9+.5*i, x=-.5).at(.29, .02, .14) for i in range(4)], flower('#ffffff', r=.04).turn(x=.7).at(.3, .11, .2)]
@thing('mat_fibre')
def _():
    g = G(2); st = [curve([(x*.75, -.02, z*.8), (x*.25, .28, z*.2), (x*1.5, .62+.05*h, z*1.4)], [.017, .015, .008], ['#f0d27a', '#ddb456', '#fae49c', '#cfe07a'][i % 4], n=8, gloss=.25) for i, (x, z, h) in enumerate(((g.uniform(-.15, .15), g.uniform(-.1, .12), g.random()) for _ in range(26)))]
    return st+[ring(.072, .024, REDC, gloss=.4, h=.034).at(0, .27, .0), bow(REDC, 1.1).at(0, .27, .1)]+[egg(.018, .045, .018, '#f7dc7a').bump(lambda p: .004*sin(p[:, 1]*160)).turn(z=-x).at(x, y, z) for x, y, z in ((-.2, .66, .05), (.19, .68, .06), (.02, .7, .08))]
@thing('mat_clay')
def _():
    c = lambda s: lambda p: mix(mix('#cf7f58', '#e8a37a', ss(-.2, .7, fbm(p, 5, 3, s))), '#a35534', ss(.35, .9, fbm(p, 16, 3, s))*.5); wire = lambda p: .006*sin(p[:, 1]*95+2*noise(p, 6))*(p[:, 2] > .1)
    b = box(.46, .3, .32, .05, c(1), gloss=.12, soft=.45).bump(lambda p: .012*fbm(p, 6, 3)+wire(p)+.05*np.exp(-((p[:, 0]-.1)**2+(p[:, 2]-.02)**2)/.004)*(p[:, 1] > .08), .06)
    return [Cut(b, box(.3, .2, .5, .02, '#dd9168', gloss=.12).turn(z=.5).at(-.27, .2, 0), .02).turn(y=.3).at(0, .15, -.04), Many([lathe(smooth([(0, 0), (.05, 0), (.1, .06), (.095, .13), (.055, .17), (.075, .21), (.06, .205), (0, .15)]), c(5), e=.006, gloss=.15, soft=.45).bump(lambda p: .003*sin(p[:, 1]*120))]).at(.27, .0, .19), egg(.06, .045, .055, c(7), gloss=.12, soft=.45).bump(lambda p: .012*fbm(p, 9, 2)).at(-.22, .045, .23), egg(.035, .03, .035, c(8), gloss=.12, soft=.45).at(-.1, .03, .27), Many([tube([(-.02, .31, .05), (-.16, .46, .1)], .016, wood('#e2b678')), ring(.035, .006, metal(), gloss=.9).turn(x=1.2, z=-.4).at(.005, .29, .04)])]
@thing('mat_compost')
def _():
    pail = lambda p: mix('#5fb0d8', '#8fd3f0', ss(-.1, .15, p[:, 1])); b = lathe([(0, 0), (.17, 0), (.22, .28), (.205, .28), (0, .24)], pail, e=.01, gloss=.7); soil = egg(.2, .1, .2, lambda p: mix('#6b4326', '#4a2c18', ss(-.2, .6, fbm(p, 16, 3))), gloss=.05).bump(lambda p: .025*fbm(p, 16, 3), .03).at(0, .27, 0)
    return [b, ring(.222, .016, '#eaf7ff', gloss=.7).at(0, .275, 0), soil, curve([(-.22, .27, 0), (-.2, .43, -.02), (0, .54, -.03), (.2, .43, -.02), (.22, .27, 0)], .013, metal(), n=22, gloss=.8), egg(.04, .028, .03, REDC, gloss=.5).at(0, .54, -.03), leaf(.13, .08, '#e8a33c', up=.2).turn(y=-.8).at(.05, .355, .05), curve([(-.04, .33, .06), (-.05, .4, .07), (-.04, .45, .07)], .01, '#8fce5e'), leaf(.1, .06, LEAFS[1], up=.35).turn(y=-1.3).at(-.04, .44, .07), leaf(.1, .06, LEAFS[1], up=.35).turn(y=1.3).at(-.04, .44, .07), curve([(.1, .345, .1), (.13, .375, .1), (.16, .35, .12)], .013, '#ff9fae')]+face(b, .15, .065, 1.2)
def sack(c='#e8c08a', pic=None):
    b = Many([egg(.2, .2, .17, lambda p: mix(mix(c, '#b98a52', ss(.0, .8, fbm(p, 7))*.6), '#fff0cf', ss(.8, 1, .5+.5*sin(p[:, 0]*190)*sin(p[:, 1]*190))*.25), gloss=.05).at(0, .19, 0), lathe([(.05, 0), (.07, .02), (.12, .1), (.1, .1), (0, .06)], c, e=.01, wave=.06, n=8, gloss=.05).at(0, .37, 0)], .05).bump(lambda p: .006*sin(np.arctan2(p[:, 2], p[:, 0])*14)*ss(.2, .36, p[:, 1]))
    return [b, ring(.066, .018, REDC, gloss=.4).at(0, .385, 0), bow(REDC, .9).at(.0, .385, .09)]
@thing('seed_bag')
def _():
    s = sack(); g = G(3); return s+[leaf(.12, .075, LEAFS[1], up=0, cup=.1).turn(x=-1.5, z=.7).at(0, .18, .168), leaf(.12, .075, LEAFS[0], up=0, cup=.1).turn(x=-1.5, z=-.7).at(0, .18, .168), curve([(0, .11, .172), (0, .19, .175)], .01, '#7cc653')]+[egg(.028, .019, .036, ['#c98a45', '#f0c05a', '#8a5a33'][i % 3], gloss=.6).turn(y=i*1.3).at(*q) for i, q in enumerate(((.22, .02, .13), (.28, .02, .06), (.19, .02, .2), (.27, .045, .12), (-.2, .02, .17), (-.25, .02, .1)))]
@thing('tool_pouch')
def _(): s = sack('#d99a5c'); return s+[star_(.075, .03, '#ffd84a', gloss=.6).at(0, .19, .168)]+[egg(.022, .015, .03, '#f0c05a', gloss=.6).turn(y=i).at(*q) for i, q in enumerate(((.23, .015, .12), (.18, .015, .19), (-.22, .015, .14)))]

# ---------- Herramientas ----------
@thing('tool_can')
def _():
    sk = lambda p: mix('#3fb2e0', '#8fe0ff', ss(-.14, .16, p[:, 1])); b = Many([lathe([(0, 0), (.17, 0), (.185, .03), (.165, .24), (.14, .25), (0, .25)], sk, e=.012, gloss=.85), curve([(-.13, .07, 0), (-.25, .13, 0), (-.34, .29, 0)], [.05, .034, .026], '#3fb2e0', gloss=.85)], .03)
    return [b, lathe([(0, 0), (.03, 0), (.075, .05), (.07, .065), (0, .075)], '#ffd24a', gloss=.7).turn(z=.75).at(-.335, .275, 0), curve([(.12, .24, 0), (.27, .3, 0), (.31, .16, 0), (.17, .06, 0)], .021, '#ff7a6b', gloss=.7, n=18), curve([(-.1, .25, 0), (-.02, .36, 0), (.1, .25, 0)], .018, '#ff7a6b', gloss=.7), flower('#ffffff', r=.07).turn(x=1.4).at(.02, .15, .175)]+[egg(.017, .026, .017, '#8fe0ff', gloss=1.2, soft=1).at(*q) for q in ((-.42, .2, .02), (-.39, .12, .03), (-.46, .11, .0))]
@thing('tool_shovel', pitch=.25)
def _(): return [Many([pole((0, .25, 0), (0, .8, 0), .026), curve([(-.09, .84, 0), (0, .8, 0), (.09, .84, 0)], .02, wood()), pole((-.095, .87, 0), (.095, .87, 0), .026, REDC)], .02).turn(z=-.6), slab([(-.12, .27), (.12, .27), (.12, .08), (.07, -.04), (0, -.09), (-.07, -.04), (-.12, .08)], .03, .012, metal(), gloss=.9).bump(lambda p: .01*np.exp(-(p[:, 0]/.012)**2)).turn(z=-.6), tube([(0, .2, .01), (0, .33, 0)], [.035, .032], metal('#9fb0c2'), gloss=.8).turn(z=-.6), egg(.08, .035, .06, '#6b4326').bump(lambda p: .015*fbm(p, 14, 3)).at(-.05, -.09, .05), leaf(.1, .055, LEAFS[1], up=.4).turn(y=1).at(.0, -.07, .06)]
@thing('tool_hoe', pitch=.25)
def _(): return [Many([pole((0, 0, 0), (0, .88, 0), .025)]).turn(z=-.6), Many([slab([(-.15, .02), (.0, .05), (.02, -.02), (-.13, -.16), (-.2, -.13)], .13, .012, metal(), gloss=.9), tube([(0, -.02, 0), (0, .1, 0)], .036, metal('#9fb0c2'), gloss=.8)], .015).at(0, .84, 0).turn(z=-.6)]+[ring(.027, .009, REDC).at(0, y, 0).turn(z=-.6) for y in (.1, .14, .18)]
@thing('tool_hammer', pitch=.25)
def _():
    q = [lathe(smooth([(0, 0), (.034, .0), (.041, .04), (.03, .18), (.024, .34), (.03, .56), (0, .57)]), wood(), e=.004, gloss=.35), box(.12, .1, .1, .02, metal('#a9b8c8'), gloss=.9).at(0, .56, 0), disk(.05, .1, .012, metal('#a9b8c8'), gloss=.9).turn(z=pi/2).at(-.05, .56, 0), disk(.072, .06, .014, metal(), gloss=1).turn(z=pi/2).at(-.135, .56, 0)]
    cl = lambda k: curve([(.04, .575, k*.02), (.13, .58, k*.03), (.2, .54, k*.036), (.235, .47, k*.038)], [.04, .032, .022, .01], metal('#a9b8c8'), gloss=.95); q += [Many([cl(1), cl(-1)], .008)]
    return [z.turn(z=-.55) for z in q+[ring(.038, .011, REDC).at(0, y, 0) for y in (.07, .1, .13)]]+[Many([disk(.024, .008, .003, metal(), gloss=1).at(0, .09, 0), lathe([(0, 0), (.008, .02), (.008, .09), (0, .09)], metal(), e=.002, gloss=1)]).turn(z=a, x=.4).at(x, y, .1) for a, x, y in ((-.9, .3, .05), (1.2, .24, .0))]
@thing('tool_spoon', pitch=.35)
def _(): return [Many([lathe([(0, 0), (.028, 0), (.018, .2), (.022, .5), (0, .5)], wood('#dca066'), e=.006, gloss=.3), Cut(egg(.1, .14, .05, wood('#dca066'), gloss=.3), egg(.078, .115, .045, '#c08040').at(0, 0, .035), .01).at(0, .6, 0)], .03).turn(z=-.7), slab(heart(.03), .02, .008, REDC).turn(z=-.7).at(.022, .02, .03), disk(.1, .03, .014, '#ff9f3d', gloss=1, soft=1).turn(x=1.3).big(.55).at(.38, .465, .035)]
@thing('tool_broom', pitch=.25)
def _():
    br = lathe([(0, 0), (.16, 0), (.15, .04), (.06, .26), (.03, .3), (0, .3)], lambda p: mix('#ffd97a', '#d99a3a', ss(-.3, .8, sin(np.arctan2(p[:, 2], p[:, 0])*22))), e=.008, gloss=.12).bump(lambda p: .011*sin(np.arctan2(p[:, 2], p[:, 0])*22)+.02*ss(-.1, -.15, p[:, 1])*noise(p, 24), .02)
    return [q.turn(z=.55) for q in [br, pole((0, .26, 0), (0, .85, 0), .024), ring(.092, .013, REDC, gloss=.4).at(0, .17, 0), ring(.072, .013, REDC, gloss=.4).at(0, .215, 0), ball(.034, REDC).at(0, .87, 0)]]+[egg(.03, .024, .03, '#f1ddc0', soft=.7).at(*q) for q in ((.12, -.03, .1), (.2, -.0, .05))]
@thing('tool_duster', pitch=.25)
def _():
    k = [ball(.085-.005*i, lambda p: mix('#ff7f9a', '#ffd0dc', ss(-.2, .7, fbm(p, 12, 3))), gloss=.05, soft=.8).at(cos(i*2.4)*.045, .42+i*.032, sin(i*2.4)*.045) for i in range(9)]; return [Many(k, .03).bump(lambda p: .022*fbm(p, 16, 3)+.01*sin(p[:, 1]*50+np.arctan2(p[:, 2], p[:, 0])*4), .03).turn(z=-.6), Many([lathe([(0, 0), (.03, 0), (.02, .1), (.024, .36), (0, .37)], wood('#8fd3f0', '#4aa3cf'), e=.006, gloss=.6)]).turn(z=-.6), ring(.034, .012, '#ffd24a').at(0, .36, 0).turn(z=-.6)]
@thing('tool_brush', pitch=.25)
def _():
    def tip(p): return mix('#ff6b5e', '#f6dfb8', ss(.03, -.01, p[:, 1]+.012*sin(np.arctan2(p[:, 2], p[:, 0])*5)))
    return [q.turn(z=-.65) for q in [lathe([(0, 0), (.02, .01), (.036, .2), (.024, .44), (0, .44)], lambda p: mix('#5b8fe0', '#8fc0ff', ss(-.1, .2, p[:, 1])), e=.006, gloss=.85), lathe([(.026, 0), (.034, .03), (.04, .13), (0, .13)], metal('#e3c26a'), e=.004, gloss=1).at(0, .43, 0), lathe([(0, 0), (.04, 0), (.055, .06), (.03, .16), (.002, .22), (0, .22)], tip, e=.004, gloss=.6, soft=.8).bump(lambda p: .003*sin(np.arctan2(p[:, 2], p[:, 0])*18)).at(0, .55, 0)]]+[egg(.09, .02, .06, '#ff6b5e', gloss=1, soft=.8).bump(lambda p: .02*noise(p, 9)).at(.42, .36, .06), egg(.04, .014, .035, '#ffd24a', gloss=1).at(.12, .0, .12), egg(.035, .014, .03, '#5fc3e8', gloss=1).at(.2, .02, .14)]
@thing('tool_basket')
def _():
    wv = lambda p: .012*np.sign(sin(np.arctan2(p[:, 2], p[:, 0])*13))*sin(p[:, 1]*105); wc = lambda p: mix('#e8b272', '#a56a35', ss(-.2, 1, -np.sign(sin(np.arctan2(p[:, 2], p[:, 0])*13))*sin(p[:, 1]*105))*.75); tw = lambda p: mix('#eebd7c', '#9a6030', .5+.5*sin(np.arctan2(p[:, 2], p[:, 0])*34+p[:, 1]*60))
    b = [lathe([(0, 0), (.21, 0), (.28, .2), (.255, .2), (.19, .03), (0, .03)], wc, e=.012, gloss=.2).bump(wv, .015), ring(.275, .025, tw, gloss=.2).at(0, .21, 0), curve([(-.27, .2, 0), (-.25, .42, 0), (0, .55, 0), (.25, .42, 0), (.27, .2, 0)], .022, lambda p: mix('#eebd7c', '#9a6030', .5+.5*sin(p[:, 0]*70+p[:, 1]*70)), n=26, gloss=.2)]
    return b+[tomato(.1).at(-.1, .27, .06), carrot(.34, .055).turn(z=1.1, x=-.4).at(.2, .24, -.05), mush(.075).turn(x=.3).at(.06, .25, .14), blueberry(.05).turn(x=.6).at(.16, .27, .12), leaf(.16, .1, LEAFS[0], up=.1).turn(y=-.6).at(-.12, .25, .16), bow(REDC, .9).at(-.2, .47, .03)]
@thing('tool_book', pitch=.6)
def _():
    def page(p): y = p[:, 2]; x = np.abs(p[:, 0]); return mix('#fff8e6', '#b79a78', ss(.006, .003, np.abs(((y*15) % 1)-.5)/15)*ss(.045, .055, x)*ss(.27, .25, x)*ss(.17, .15, np.abs(y))*.75)
    f = lambda t, e: S(lambda p: (lambda x, h: np.maximum(np.maximum(np.abs(p[:, 1]-h)-t, x-.3-e), np.abs(p[:, 2])-.21-e)*.7)(np.abs(p[:, 0]), .055*sin(np.clip(np.abs(p[:, 0])/.3, 0, 1)*pi)*1.0+.02), .42, None)
    c, pg = f(.012, .022), f(.026, 0.); c.c = '#e2574c'; pg.c = page; c.m = (.4, .3, 0, .05, 1); return [c, pg.at(0, .03, 0), box(.03, .012, .2, .004, '#ffd24a').turn(x=.5).at(.0, .045, .27), slab(heart(.05), .02, .008, '#ff8fa0', gloss=.4).turn(x=-pi/2).at(.15, .12, -.12), leaf(.13, .07, LEAFS[1], up=.05).turn(y=2.5).at(-.12, .115, .02)]
@thing('tool_lute', pitch=.2)
def _():
    b = Many([egg(.19, .23, .075, wood('#e09a4c', '#a55c28', ax=(9, 1, 3)), gloss=.85), egg(.12, .16, .06, '#e09a4c').at(0, .16, 0)], .08); q = [b, disk(.058, .02, .006, '#5a3018').turn(x=pi/2).at(0, .05, .066), ring(.066, .009, '#ffe0a0').turn(x=pi/2).at(0, .05, .075), box(.06, .42, .04, .014, wood(DARKW), gloss=.5).at(0, .47, .03), box(.095, .14, .035, .015, wood(DARKW), gloss=.5).turn(x=-.35).at(0, .73, .01), box(.13, .025, .03, .008, DARKW).at(0, -.12, .075)]
    q += [tube([(x, -.12, .094), (x*.8, .68, .056)], .0028, '#fff6e0', line=0) for x in (-.02, -.007, .007, .02)]+[ball(.018, '#ffd24a', gloss=.8).at(s*.068, y, .01) for s in (-1, 1) for y in (.7, .76)]+[box(.058, .007, .012, .002, '#ffe0a0').at(0, y, .052) for y in (.36, .43, .5, .57)]+[flower('#ff9ab5', r=.055).turn(x=1.5).at(-.1, -.08, .075)]
    return [z.turn(z=-.6) for z in q]
@thing('tool_rod', pitch=.25)
def _(): return [curve([(-.3, 0, 0), (0, .4, 0), (.34, .66, 0)], [.024, .015, .006], wood('#d9a05c'), gloss=.4), tube([(-.32, -.03, 0), (-.23, .09, 0)], .034, REDC, gloss=.4), Many([disk(.05, .05, .012, metal(), gloss=.9).turn(x=pi/2).at(-.16, .15, .05), curve([(-.16, .15, .08), (-.12, .1, .09)], .01, DARKW), ball(.017, REDC).at(-.12, .1, .095)]), curve([(.34, .66, 0), (.36, .45, .02), (.33, .24, .03)], .0045, '#fff6e0', n=12), Many([egg(.045, .045, .045, lambda p: mix('#ffffff', '#ef4a4a', ss(-.003, .003, p[:, 1])), gloss=.9), tube([(0, .04, 0), (0, .07, 0)], .008, '#fff6e0')]).at(.33, .18, .03), egg(.1, .055, .04, lambda p: mix('#ffb45a', '#ff7f4a', ss(-.03, .05, p[:, 1])), gloss=.9, soft=.7).at(.22, .0, .08), leaf(.08, .1, '#ff7f4a', up=.1).turn(y=1.57).at(.3, .0, .08), egg(.014, .017, .008, '#4a2a22', gloss=1).at(.15, .015, .118), egg(.02, .012, .006, '#ff8f8f', line=0).at(.18, -.012, .118)]
@thing('tool_needles', pitch=.35)
def _(): return [yarn_(.17, ('#ff8a7a', '#ffb3a4', '#e8604f')).at(.17, .17, .02), slab([(-.17, -.13), (.17, -.13), (.17, .13), (-.17, .13)], .06, .025, lambda p: mix('#8fd3f0', '#ffffff', ss(.0, .01, .008-np.abs(np.abs(p[:, 1])-.06))), gloss=.05).bump(lambda p: .012*np.abs(sin(p[:, 0]*70))*np.abs(sin(p[:, 1]*60+np.abs(sin(p[:, 0]*70))*1.6)), .02).turn(x=-.7).at(-.14, .12, .13), Many([tube([(-.38, .4, .0), (.02, .1, .12)], [.012, .009], '#ffd24a', gloss=.8), ball(.03, REDC, gloss=.7).at(-.39, .41, 0)]), Many([tube([(.1, .42, .0), (-.26, .12, .12)], [.012, .009], '#ffd24a', gloss=.8), ball(.03, REDC, gloss=.7).at(.11, .43, 0)])]
def yarn_(r, c):
    def strand(p):
        q = p/r; o = np.zeros(len(p), F); 
        for i, (x, y, z) in enumerate(((1, .2, .1), (.1, 1, .3), (.3, -.2, 1), (.7, .7, -.3))): n = A(x, y, z)/np.linalg.norm([x, y, z]); m = noise(q, 1.1, i*5.) > .12*i-.1; o = np.where(m, sin((q@n)*24), o)
        return o
    return Many([ball(r, lambda p: mix(mix(c[2], c[0], ss(-.9, .1, strand(p))), c[1], ss(.2, 1, strand(p))), gloss=.05, soft=.5).bump(lambda p: -r*.045*strand(p), r*.05), curve([(r*.6, -r*.75, r*.4), (r*1.3, -r*.93, r*.7), (r*1.7, -r*.93, r*.1), (r*2.2, -r*.93, r*.4)], r*.075, c[0], n=20)])
@thing('tool_quill')
def _(): return [slab([(-.24, -.18), (.22, -.2), (.25, .17), (-.21, .2)], .02, .008, lambda p: mix('#fff4d8', '#9a7a5a', ss(.008, .004, np.abs(((p[:, 1]*13+.05*sin(p[:, 0]*40)) % 1)-.5)/13)*ss(.17, .15, np.abs(p[:, 0]))*ss(.15, .13, np.abs(p[:, 1]))*.8), gloss=.1).warp(lambda p: p+np.stack([0*p[:, 0], 0*p[:, 0], .05*sin(p[:, 0]*7)], 1), 1.2).turn(x=-pi/2).at(0, .05, .05), Many([leaf(.5, .17, '#5fb8ec', up=.15, cup=.2, vein='#e8f8ff', wavy=.06).turn(x=-1.0, y=.6).at(.06, .12, .06), tube([(-.02, .06, .11), (.08, .15, .05)], [.005, .012], '#fff6e0')]), lathe([(0, 0), (.08, 0), (.095, .05), (.05, .1), (.055, .13), (0, .13)], '#4a4f9e', e=.01, gloss=1).at(.29, .03, -.08), disk(.04, .02, .006, '#20244f').at(.29, .15, -.08)]
@thing('tool_wand')
def _():
    b = lambda r: S(lambda p: length(p)-r, r, lambda p: mix(mix('#bdeeff', '#ffd3ee', ss(-r, r, p[:, 0]+p[:, 1])), '#fff6b8', ss(.2*r, r, p[:, 1])*.5), glass=True); return [q.turn(z=-.6) for q in [Many([ring(.11, .02, '#ffd24a', gloss=.8).turn(x=pi/2).at(0, .5, 0), tube([(0, 0, 0), (0, .39, 0)], [.028, .02], lambda p: mix('#ff7a6b', '#ffffff', ss(-.1, .1, sin(p[:, 1]*60))), gloss=.7)], .015), star_(.05, .03, '#ff9fc0').at(0, .385, .02)]]+[b(.12).at(.1, .62, .05), b(.07).at(.42, .62, .05), b(.05).at(.5, .36, .05), b(.035).at(.0, .42, .08)]
@thing('tool_net', pitch=.12)
def _():
    k = lambda p: np.maximum(ss(.30, .4, np.abs((p[:, 0]*22+p[:, 1]*22) % 1-.5)), ss(.30, .4, np.abs((p[:, 0]*22-p[:, 1]*22) % 1-.5)))
    bag = S(lambda p: np.maximum((np.abs(length(p*A(1, .72, 1))-.165)-.004)*.7, p[:, 1]-.0), .26, lambda p: mix('#eaf7ff', '#5f9fd0', k(p)), gloss=.1, soft=.6)
    wg = lambda k_, c, d: [egg(.062, .055, .007, lambda p: mix(d, c, ss(-.03, .05, p[:, 1])), gloss=.4).turn(y=k_*.2, z=k_*.55).at(k_*.066, .04, 0), egg(.042, .036, .007, d).turn(y=k_*.2, z=-k_*.6).at(k_*.046, -.035, 0), egg(.015, .013, .008, '#fff3dc').turn(z=k_*.55).at(k_*.08, .05, .004)]
    fly = lambda c, d: Many([egg(.011, .055, .013, '#5a3018'), *wg(1, c, d), *wg(-1, c, d), *[curve([(0, .05, 0), (q*.02, .085, .01), (q*.04, .095, .01)], .004, '#5a3018', n=8) for q in (-1, 1)]])
    return [bag.turn(z=1.0).at(.2, .2, 0), ring(.165, .017, REDC, gloss=.7).turn(z=1.0).at(.2, .2, 0), pole((.11, .06, 0), (-.2, -.42, .02), .024), *[tube([(-.2+.31*u, -.42+.48*u, .017), (-.19+.31*u, -.405+.48*u, .017)], .031, '#ffd24a') for u in (.08, .18)], fly('#ff9f2e', '#ffd24a').turn(z=.35).big(1.15).at(-.17, .2, .1), fly('#5fb8f0', '#b9ecff').turn(z=-.4).big(.8).at(.03, -.17, .12)]
@thing('tool_cup')
def _(): c = cup('#fff6e6', .25, .19, '#ff9f8a'); return [disk(.3, .025, .01, lambda p: mix('#ffd9b0', '#ef8a6a', ss(.006, -.002, np.abs(polar(p)[0]-.26)-.008)), gloss=.7), c.at(0, .025, 0), disk(.178, .03, .012, lambda p: mix('#b5652c', '#e8a660', ss(-.2, .6, fbm(p, 9))), gloss=1).at(0, .225, 0), slab(heart(.055), .014, .006, '#fff0d8').turn(x=-pi/2).at(0, .26, .02), Many([box(.08, .05, .08, .014, '#ffffff').turn(y=.4).at(-.22, .05, .16)])]+face(c.at(0, .025, 0), .15, .06, 1.15, 'happy')
HOT['tool_cup'] = ST2
@thing('tool_spyglass', pitch=.25)
def _():
    br = metal('#f2c04a'); q = [tube([(0, 0, 0), (0, .2, 0)], .055, wood('#5b78c8', '#34509a'), gloss=.7), tube([(0, .2, 0), (0, .4, 0)], .068, wood('#5b78c8', '#34509a'), gloss=.7), tube([(0, .4, 0), (0, .58, 0)], .083, wood('#5b78c8', '#34509a'), gloss=.7)]
    q = [disk(.055, .2, .012, '#4a6ac0', gloss=.7), disk(.07, .2, .012, '#5b80d8', gloss=.7).at(0, .19, 0), disk(.088, .2, .012, '#4a6ac0', gloss=.7).at(0, .38, 0)]+[ring(r, .016, br, gloss=1).at(0, y, 0) for y, r in ((.0, .055), (.19, .064), (.38, .08), (.58, .088))]+[disk(.074, .02, .008, '#bfeaff', gloss=1.3, soft=1).at(0, .575, 0), star_(.04, .02, '#ffe58a').at(0, .48, .09)]
    return [z.turn(z=-.75, x=.35) for z in q]+[star_(.07, .03, '#ffd84a', gloss=.6, soft=.8).turn(z=.2).at(.18, .58, .1), star_(.045, .02, '#ffe58a', soft=.8).turn(z=-.2).at(.05, .47, .16)]
def bloom_on(x, y, c, k=1., z=0): return [curve([(x*.15, -.28, 0), (x*.5, y*.35-.1, z*.5), (x, y, z)], .011, '#6ab441', n=10), flower(c, r=.1*k).turn(x=1.0, z=-x*.8).at(x, y, z)]
@thing('tool_flowers', pitch=.2)
def _(): return [q for i, (x, y, c, k, z) in enumerate(((-.17, .16, '#ff8f7a', 1.05, .0), (.17, .15, '#ffd24a', 1., .0), (0, .24, '#ffffff', 1.1, -.03), (-.09, .05, '#ff9fc6', 1.05, .09), (.09, .04, '#8fd3f7', 1.05, .09))) for q in bloom_on(x, y, c, k, z)]+[leaf(.2, .08, LEAFS[i % 3], up=.2).turn(x=-.7).turn(y=a).at(0, -.1, .02) for i, a in enumerate((-1.4, 1.4, -.7, .75))]+[lathe([(0, -.3), (.05, -.3), (.07, -.16), (.15, -.02), (.13, -.02), (0, -.1)], lambda p: mix('#fff0f4', '#ffb3c8', ss(.02, .012, cells(p, 13)[0]/13)), e=.006, wave=.05, n=9), bow('#ff7a8f', 1.1).at(0, -.17, .09)]

# ---------- Juguetes ----------
@thing('set_blocks')
def _():
    def bl(c, pic, s=.2): return [box(s, s, s, .028, lambda p: mix(c, mix(c, '#ffffff', .45), ss(.066, .072, np.abs(p[:, :2]).max(1))*(np.abs(p[:, 2]) > .08)), gloss=.55, soft=.4), pic.at(0, 0, s/2)]
    return [Many(bl(c, p)).turn(y=a).at(x, y, z) for c, p, a, x, y, z in (('#f0594d', star_(.055, .02, '#ffe58a'), .25, -.17, .1, .05), ('#3fb2e0', slab(heart(.052), .02, .007, '#ffffff'), -.2, .1, .1, .02), ('#7cc653', disk(.045, .02, .006, '#fff6d8').turn(x=pi/2), .1, -.05, .3, .0))]+[slab([(-.1, 0), (.1, 0), (0, .15)], .2, .02, '#ffc93c', gloss=.55).turn(y=.2).at(-.04, .41, 0), slab([(-.1, 0), (.1, 0), (0, .15)], .2, .02, '#c58af0', gloss=.55).turn(y=-.7).at(.33, .01, .13)]
@thing('set_easel', pitch=.2)
def _():
    def pic(p): x, y = p[:, 0], p[:, 1]; c = mix('#bfe8ff', '#fff3c0', ss(.1, -.05, y)); c = mix(c, '#8fd05a', ss(.005, -.005, y+.06-.03*sin(x*14))); c = mix(c, '#5fa63a', ss(.005, -.005, y+.1-.03*sin(x*11+2))); c = mix(c, '#ffc93c', ss(.05, .043, np.hypot(x-.08, y-.09))); return mix('#fffaf0', c, ss(.0, .006, .185-np.abs(x))*ss(0, .006, .145-np.abs(y)))
    return [pole((-.2, 0, .08), (-.03, .78, -.02), .022), pole((.2, 0, .08), (.03, .78, -.02), .022), pole((0, 0, -.22), (0, .74, -.03), .022), box(.46, .035, .08, .012, wood(DARKW)).at(0, .25, .08), box(.44, .36, .03, .01, pic, gloss=.1).turn(x=-.12).at(0, .45, .075), box(.1, .03, .05, .01, wood(DARKW)).at(0, .65, .06), Many([egg(.12, .016, .09, wood('#e8b678')), *[ball(.022, c, gloss=.9).at(cos(a)*.07, .016, sin(a)*.05) for a, c in ((0, REDC), (1.1, '#ffd24a'), (2.2, '#5fc3e8'), (3.4, '#7cc653'))]]).turn(x=.25).at(.27, .03, .16)]
@thing('bit_ball')
def _(): return [ball(.2, lambda p: (lambda k: mix(np.array([C('#ff6f5e'), C('#fff6e6'), C('#ffc93c'), C('#fff6e6'), C('#4fb8e8'), C('#fff6e6')], F)[k], '#ffffff', ss(.03, .025, np.hypot(p[:, 0], p[:, 2]))))((np.floor((np.arctan2(p[:, 2], p[:, 0])/(2*pi)) % 1*6)).astype(int) % 6), gloss=1, soft=.4).bump(lambda p: .003*ss(.06, .0, np.abs(((np.arctan2(p[:, 2], p[:, 0])/(2*pi)*6) % 1)-.5)*-1+.5)).turn(z=-.5, x=.35).at(0, .2, 0)]

# ---------- Interfaz ----------
def T_(name, f, **v): thing('ui_'+name, **v)(f)
T_('food', FOOD['papilla_valle']); T_('meal', FOOD['casero_guiso_calabaza']); T_('fruit', FOOD['bayas_silvestres']); T_('snack', FOOD['galletas_hojarasca']); T_('sweet', FOOD['casero_tarta_fresa']); T_('drink', FOOD['nectar_flor_papel']); T_('berry', FOOD['huerto_arandano'])
@thing('ui_water', pitch=.1)
def _(): b = lathe(dropform(), lambda p: mix(mix('#2496dc', '#7fdcff', ss(-.2, .22, -p[:, 1]*.4+p[:, 0]*.5+.05*noise(p, 5))), '#d8f8ff', ss(.17, .22, polar(p)[0]-p[:, 0]*.2)*.6), e=.004, gloss=1.2, soft=.9); return [b]+face(b, .17, .075, 1.5)
@thing('ui_care', pitch=.08)
def _(): b = slab(heart(.27), .22, .1, lambda p: mix('#ff4f6a', '#ff96a0', ss(-.1, .3, p[:, 1])), gloss=1.1, soft=.9); return [b, slab(heart(.085), .06, .028, '#ffb3bd', gloss=.9).turn(z=-.3).at(.29, .21, .02)]+face(b, .03, .08, 1.5, 'happy', blush='#ffd0d0')
@thing('ui_sleep', pitch=.08)
def _():
    m = Cut(disk(.29, .15, .07, lambda p: mix('#ffd95a', '#fff2ae', ss(-.2, .3, p[:, 0]*-1+.1*fbm(p, 6))), gloss=.7, soft=.8).turn(x=pi/2).at(0, 0, -.075), ball(.25, '#f7c23e', gloss=.7).at(.19, .1, 0), .03); return [m, star_(.09, .05, '#ffffff', gloss=.6, soft=.8).turn(z=.2).at(.14, .13, 0), star_(.05, .03, '#bcd0ff', soft=.8).turn(z=-.2).at(.26, -.02, .02)]+face(m, -.09, .05, 1.2, 'sleep', x=-.1)
@thing('ui_wake', pitch=.08)
def _(): b = ball(.2, lambda p: mix('#ffb52e', '#ffe36a', ss(-.15, .2, p[:, 1])), gloss=.7, soft=1); return [b]+[egg(.045, .085, .04, ['#ffc93c', '#ff9f3d'][i % 2], gloss=.6, soft=.8).at(0, .3, 0).turn(z=i*2*pi/10) for i in range(10)]+face(b, .01, .07, 1.4, 'smile')
@thing('ui_yarn')
def _(): return [yarn_(.2, ('#8fc653', '#c5ea8c', '#5f9a35')).at(0, .2, 0), Many([tube([(-.27, .42, .05), (.07, .15, .16)], [.013, .009], '#ffd24a', gloss=.8), ball(.032, REDC, gloss=.7).at(-.28, .43, .05)])]
@thing('ui_play')
def _(): return THING['bit_ball']()+[star_(.075, .04, '#ffd84a', gloss=.6).turn(z=.2).at(.25, .1, .1)]
@thing('ui_rain', pitch=.12)
def _(): c = Many([egg(r, r*.85, r, lambda p: mix('#ffffff', '#b9d4f7', ss(.05, -.09, p[:, 1])), gloss=.3, soft=.6).at(x, y, 0) for x, y, r in ((0, .06, .16), (-.17, 0, .12), (.17, 0, .125), (.08, .1, .12))], .06); return [c]+[lathe(dropform(.23), '#4fb8f0', e=.001, gloss=1.2, soft=.9).turn(z=-.15).at(x, y, .02) for x, y in ((-.17, -.27), (0, -.31), (.17, -.26))]+face(c, .02, .06, 1.2, 'happy')
@thing('ui_hand', pitch=.1)
def _():
    pw = lambda p: mix('#ffd9b5', '#f2b482', ss(.1, -.15, p[:, 1])); b = Many([egg(.17, .15, .09, pw, soft=.8), *[egg(.055, .08, .055, pw, soft=.8).turn(z=-x*1.6).at(x, y, .01) for x, y in ((-.16, .13), (-.06, .2), (.06, .2), (.16, .13))]], .045); return [b, slab(heart(.085), .05, .024, '#ff7f92', gloss=.6, soft=.8).at(0, -.02, .085)]+[egg(.032, .042, .02, '#ff9fae', gloss=.4).turn(z=-x*1.6).at(x, y+.012, .058) for x, y in ((-.16, .13), (-.06, .2), (.06, .2), (.16, .13))]
@thing('ui_bath')
def _():
    b = lathe([(0, 0), (.2, 0), (.3, .1), (.33, .24), (.31, .245), (.28, .12), (0, .06)], lambda p: mix('#ffffff', '#7fd0f0', ss(.05, -.02, p[:, 1])), e=.015, gloss=1).warp(lambda p: p*A(1, 1, 1.25), 1.0); g = G(5); fo = Many([ball(.05+.04*g.random(), lambda p: mix('#ffffff', '#cfeaff', ss(.03, -.04, p[:, 1])), gloss=.6, soft=.7).at(x*1.25, .25+y, z) for x, y, z, a in pile(18, .21, 3, .07)], .02)
    duck = Many([egg(.09, .065, .075, '#ffd42e', gloss=.7, soft=.7), egg(.06, .058, .056, '#ffd42e', gloss=.7, soft=.7).at(-.05, .09, 0), egg(.035, .016, .03, '#ff8a2e', gloss=.6).at(-.115, .08, .01), egg(.011, .014, .008, '#4a2a22', gloss=1).at(-.075, .105, .05)], .015)
    return [b, fo, duck.turn(y=.5).at(.02, .36, .06)]+[egg(.04, .05, .04, '#ffc93c', gloss=.8).at(x, .0, z) for x, z in ((-.2, .1), (.2, .1))]+[S(lambda p: length(p)-.05, .05, '#d8f4ff', glass=True).at(.2, .47, .05), S(lambda p: length(p)-.032, .032, '#ffd9f0', glass=True).at(-.16, .47, .05)]+face(b, .14, .08, 1.35, 'happy')
@thing('ui_toilet')
def _(): wh = lambda p: mix('#ffffff', '#dfe8fa', ss(.02, -.15, p[:, 1])); b = Many([lathe([(0, 0), (.12, 0), (.1, .06), (.13, .14), (.19, .22), (0, .23)], wh, e=.014, gloss=1)], .02); return [b, Many([box(.36, .28, .14, .035, wh, gloss=1)]).at(0, .37, -.17), box(.39, .05, .17, .02, '#ff9f8a', gloss=.7).at(0, .52, -.17), ring(.155, .034, '#ff9f8a', gloss=.8, h=.02).at(0, .245, .02), disk(.13, .02, .008, '#7fd0f0', gloss=1.2).at(0, .225, .02), ball(.026, '#ffd24a', gloss=1).at(.1, .43, -.09), Many([disk(.05, .07, .01, '#fffaf0').turn(z=pi/2).at(.03, 0, 0)]).at(.27, .05, .12)]+face(b, .15, .055, 1.1)
@thing('ui_clean')
def _(): return THING['tool_broom']()
VIEW['ui_clean'] = dict(pitch=.25)
@thing('ui_lamp', pitch=.15)
def _(): return [mush_lamp(), *[star_(.035, .02, '#ffe58a', soft=.8).at(x, y, .1) for x, y in ((-.27, .1), (.28, .16))]]
def mush_lamp():
    sp = [(a, h) for h, k, o in ((.3, 6, 0), (.74, 4, .43)) for a in np.arange(k)*2*pi/k+o+.35]+[(0, 1.)]; near = lambda p: np.minimum.reduce([length(p/A(.27, .2, .27)-A(sin(a)*np.sqrt(1-h*h), h, cos(a)*np.sqrt(1-h*h))) for a, h in sp]); cap = egg(.27, .2, .27, lambda p: mix(mix('#ff5a4e', '#ff8f66', ss(-.05, .2, p[:, 1])), '#fff8ea', ss(.24, .205, near(p))), gloss=.9, soft=.8).bump(lambda p: -.007*ss(.24, .19, near(p)), .01); cp = Cut(cap, box(.7, .3, .7, .02, '#ffe9b8', soft=1, glow=.4).at(0, -.17, 0), .02).at(0, .27, 0); st = lathe([(0, 0), (.13, 0), (.1, .1), (.11, .27), (0, .27)], lambda p: mix('#fff3d8', '#ffdf9a', ss(.0, .12, p[:, 1])), e=.012, soft=.9)
    return Many([cp, st]+face(st, .13, .045, 1.05, 'sleep'))
@thing('ui_garden')
def _(): po = lathe([(0, 0), (.13, 0), (.18, .2), (.2, .2), (.2, .26), (.17, .26), (0, .22)], lambda p: mix('#e8804f', '#f7a87a', ss(-.05, .12, p[:, 1])), e=.012, gloss=.4); return [po, egg(.165, .05, .165, '#6b4326').bump(lambda p: .015*fbm(p, 16, 3)).at(0, .245, 0), curve([(0, .25, 0), (.01, .36, 0), (0, .46, 0)], .018, '#7cc653'), leaf(.24, .15, LEAFS[1], up=.3).turn(y=1.45).at(0, .43, 0), leaf(.24, .15, LEAFS[0], up=.3).turn(y=-1.45).at(0, .43, 0), leaf(.12, .07, '#a5dc6d', up=.5).turn(x=-.7).at(0, .45, .0)]+face(po, .12, .065, 1.25)
@thing('ui_home', pitch=.2)
def _():
    w = box(.4, .3, .34, .025, lambda p: mix('#ffe9bd', '#f3cf90', ss(.0, -.15, p[:, 1])), gloss=.15).at(0, .15, 0); sh = lambda p: mix('#f0604f', '#ff9478', .5+.5*sin(p[:, 0]*50)); rf = Many([slab([(-.3, .0), (.3, .0), (0, .27)], .44, .03, lambda p: mix(mix('#ef5f4e', '#ff8a6e', ss(-.2, .8, fbm(p, 6))), '#b83c34', ss(.4, .48, np.abs(((p[:, 1]*17) % 1)-.5))*.6), gloss=.35)]).at(0, .29, 0)
    return [w, rf, box(.1, .19, .03, .012, '#6fb944', gloss=.5).at(-.08, .1, .175), disk(.048, .03, .012, '#6fb944').turn(x=pi/2).at(-.08, .195, .16), ball(.012, '#ffd24a', gloss=1).at(-.05, .1, .195), box(.12, .11, .02, .01, '#ffffff').at(.1, .17, .172), box(.1, .09, .02, .006, lambda p: mix('#8fdcff', '#fff0a8', ss(-.03, .04, p[:, 1])), gloss=1).at(.1, .17, .176), box(.11, .012, .02, .003, '#ffffff').at(.1, .17, .181), box(.012, .1, .02, .003, '#ffffff').at(.1, .17, .181), box(.09, .16, .09, .015, '#d98a5a').at(.15, .47, -.05), box(.11, .035, .11, .012, '#fff0d8').at(.15, .55, -.05), slab(heart(.055), .03, .012, '#ffe9bd').at(0, .39, .215)]+[egg(.05, .045, .045, LEAFS[i % 3]).bump(lambda p: .015*fbm(p, 16, 3)).at(x, .04, .19) for i, x in enumerate((-.2, .03, .1, .19))]+[flower(c, r=.035).turn(x=.9).at(x, .08, .22) for x, c in ((.06, '#ff9ab5'), (.16, '#ffffff'), (-.19, '#ffd24a'))]
@thing('ui_book', pitch=.3)
def _():
    b = Many([box(.4, .5, .1, .03, lambda p: mix('#e8604f', '#ff8d74', ss(-.2, .3, p[:, 1]+.2*fbm(p, 4))), gloss=.45), box(.05, .5, .11, .02, '#b8433a').at(-.18, 0, 0)]); return [q.turn(y=.35, z=-.08) for q in [Cut(b, box(.4, .44, .066, .01, '#fff6df').at(.06, 0, 0), .006), box(.37, .45, .07, .006, lambda p: mix('#fff8e6', '#dcc49a', ss(.2, .5, np.abs(((p[:, 2]*110) % 1)-.5)))), leaf(.2, .12, LEAFS[1], up=0, cup=.12).turn(x=-1.57, z=.55).at(.03, -.07, .06), leaf(.2, .12, LEAFS[0], up=0, cup=.12).turn(x=-1.57, z=-.5).at(.03, -.07, .06), ring(.13, .01, '#ffd24a', gloss=1).turn(x=pi/2).at(.03, .02, .054), box(.045, .2, .012, .003, '#ffd24a').at(.12, -.26, .0), *[Many([ball(.016, '#ffd24a', gloss=1)]).at(x, y, .054) for x in (.17, -.12) for y in (.21, -.21)]]]
@thing('ui_gear', pitch=.12)
def _():
    n = 9; f = lambda p: mix('#ffc93c', '#ffe58a', ss(-.2, .25, p[:, 1])); pts = [(cos(a)*r, sin(a)*r) for i in range(n) for a, r in ((i*2*pi/n-.2, .2), (i*2*pi/n-.13, .265), (i*2*pi/n+.13, .265), (i*2*pi/n+.2, .2))]; g_ = Cut(slab(pts, .12, .03, f, gloss=.8, soft=.6), disk(.085, .4, .01, '#e09a2c').turn(x=pi/2).at(0, 0, -.2), .015); return [g_, ring(.125, .018, '#f2a52c', gloss=.7).turn(x=pi/2).at(0, 0, .06), Many([disk(.07, .06, .015, '#6fc0ea', gloss=.9).turn(x=pi/2).at(0, 0, -.03)]), flower('#ffffff', r=.05).turn(x=1.57).at(0, 0, .03)]
@thing('ui_clinic', pitch=.25)
def _(): b = box(.48, .34, .2, .06, lambda p: mix('#fffaf2', '#ffd9d3', ss(.0, -.18, p[:, 1])), gloss=.5); return [b.at(0, .17, 0), curve([(-.11, .33, 0), (-.1, .43, 0), (.1, .43, 0), (.11, .33, 0)], .024, '#ef6a5c', gloss=.6, n=20), box(.5, .05, .21, .02, '#ef6a5c', gloss=.5).at(0, .285, 0), Many([box(.13, .045, .03, .014, '#ef4a55'), box(.045, .13, .03, .014, '#ef4a55')], .005).at(.0, .2, .11), *[ball(.02, '#ffd24a', gloss=1).at(x, .285, .11) for x in (-.16, .16)]]+face(b.at(0, .17, 0), .1, .06, 1.1)
@thing('ui_stethoscope', pitch=.15)
def _(): return [curve([(-.15, .5, 0), (-.17, .3, 0), (-.05, .14, .02), (.07, .3, 0), (.05, .5, 0)], .018, '#4fb08a', n=34, gloss=.7), curve([(-.05, .14, .02), (-.02, -.02, .03), (.14, -.04, .03), (.25, .1, .03), (.23, .24, .03)], .018, '#4fb08a', n=34, gloss=.7), *[ball(.03, '#fff6e6', gloss=.6).at(x, .53, 0) for x in (-.15, .05)], Many([disk(.085, .04, .014, metal(), gloss=1), disk(.062, .05, .012, '#ff9f8a', gloss=.8)]).turn(x=pi/2).at(.23, .3, .02), slab(heart(.032), .016, .006, '#ffffff').at(.23, .3, .076)]
@thing('ui_magnifier', pitch=.12)
def _(): return [q.turn(z=.6) for q in [ring(.18, .03, metal('#f2c04a'), gloss=1).turn(x=pi/2).at(0, .2, 0), disk(.17, .02, .008, '#d8f4ff', glass=True).turn(x=pi/2).at(0, .2, 0), lathe([(0, -.36), (.035, -.35), (.045, -.2), (.03, -.03), (0, -.03)], wood(), e=.01, gloss=.6), ring(.036, .014, metal('#f2c04a'), gloss=1).at(0, -.04, 0)]]+[leaf(.18, .1, LEAFS[1], up=.1).turn(x=-1.2, z=.5).at(-.15, .1, -.06)]
@thing('ui_thermometer', pitch=.1)
def _(): return [q.turn(z=-.5) for q in [Many([tube([(0, 0, 0), (0, .5, 0)], .06, '#fffaf0', gloss=1), ball(.095, '#fffaf0', gloss=1).at(0, -.03, 0)], .03), Many([tube([(0, 0, .035), (0, .3, .035)], .032, '#ef4a55', gloss=1), ball(.075, '#ef4a55', gloss=1).at(0, -.03, .035)], .02), *[box(.045, .01, .02, .004, '#c98f6a').at(.028, y, .055) for y in (.18, .26, .34, .42)]]]
@thing('ui_warmth', pitch=.5)
def _(): qk = lambda p: (lambda i: mix(np.array([C('#ef6a5c'), C('#ffd27a'), C('#7cc6a0'), C('#fff3dc')], F)[i], '#ffffff', ss(.42, .47, np.maximum(np.abs((p[:, 0]*8) % 1-.5), np.abs((p[:, 2]*8) % 1-.5)))*.6))((np.floor(p[:, 0]*8)+2*np.floor(p[:, 2]*8)).astype(int) % 4); b = Many([box(.5, .09, .4, .04, qk, gloss=.05, soft=.6).at(0, y, 0) for y in (.05, .14)]+[box(.48, .1, .38, .045, qk, gloss=.05, soft=.6).at(0, .23, 0)]).bump(lambda p: .008*fbm(p, 9)); return [b, slab(heart(.09), .05, .022, '#ff7f92', gloss=.5, soft=.8).turn(x=-1.1).at(0, .3, .05)]
@thing('ui_brush', pitch=.25)
def _(): return [q.turn(z=-.75) for q in [Many([box(.075, .5, .05, .024, '#5fc3e8', gloss=.8).at(0, 0, 0), box(.09, .2, .05, .024, '#5fc3e8', gloss=.8).at(0, .33, 0)], .04), *[box(.026, .036, .07, .01, ['#ffffff', '#ff9fc0'][(i+j) % 2], gloss=.2).at(-.026+.026*j, .26+.038*i, .055) for i in range(5) for j in range(3)], Many([egg(.04, .05, .03, '#ffffff', gloss=.9), egg(.03, .04, .03, '#8fe8d0', gloss=.9).at(.02, .05, .01), egg(.025, .035, .025, '#ffffff', gloss=.9).at(0, .1, .01)], .02).at(0, .28, .11)]]+[star_(.05, .03, '#ffffff', soft=.7).at(.0, .32, .1)]
@thing('ui_calm', pitch=.15)
def _(): b = Many([egg(.07, .16, .05, lambda p, c=c: mix(c, '#ffffff', ss(-.02, .14, p[:, 1])*.55), gloss=.5, soft=.9).at(0, .16, 0).turn(x=x_).turn(z=z) for x_, z, c in ((0, 0, '#ff9fc6'), (0, .55, '#ff8fb8'), (0, -.55, '#ff8fb8'), (.35, 1.0, '#ff7fae'), (.35, -1.0, '#ff7fae'), (.6, .4, '#ffb3d2'), (.6, -.4, '#ffb3d2'), (.75, 0, '#ffc4dc'))]); return [b, egg(.33, .03, .2, lambda p: mix('#5fae3f', '#8fce5e', ss(-.2, .7, fbm(p, 6))), gloss=.6).at(0, -.01, .02), ball(.04, '#ffd24a').at(0, .07, .12)]
@thing('ui_air', pitch=.1)
def _(): c = lambda p: mix('#6fd0ea', '#ffffff', ss(-.2, .25, p[:, 0])); w = lambda P, r=.034: curve(P, [.006, r, r, r*.8, .012], c, n=40, gloss=.8, soft=.8); return [w([(-.32, .08, 0), (.05, .1, 0), (.22, .2, 0), (.12, .3, 0), (.04, .22, 0)]), w([(-.28, 0, .02), (.1, 0, .02), (.34, .04, .02), (.32, .16, .02), (.24, .1, .02)]), w([(-.2, -.09, 0), (.05, -.09, 0), (.18, -.15, 0), (.1, -.24, 0), (.03, -.18, 0)], .028), leaf(.13, .08, LEAFS[1], up=.2).turn(x=-1.1, z=.6).at(-.2, .2, .03), leaf(.1, .06, '#ffb84a', up=.2).turn(x=-1.1, z=-.7).at(-.12, -.22, .03)]
@thing('ui_leaf', pitch=.12)
def _(): return [leaf(.52, .3, '#6fc043', up=.12, cup=.22, thick=.014, vein='#e6ffb8', gloss=.6, soft=.8).turn(x=-1.5, z=-.62).at(-.16, -.2, 0), curve([(-.27, -.34, .02), (-.2, -.25, .01), (-.13, -.16, 0)], [.017, .013, .009], '#4d9a3c'), egg(.03, .036, .026, '#c9f4ff', gloss=1.3, soft=1).at(.05, .02, .05), egg(.018, .022, .016, '#c9f4ff', gloss=1.3, soft=1).at(-.04, -.03, .05)]
def card(c, pic): return [box(.32, .46, .03, .013, lambda p: mix('#fffaf0', c, ss(.0, .006, np.minimum(.128-np.abs(p[:, 0]), .198-np.abs(p[:, 1])))), gloss=.4), pic.at(0, 0, .025)]
@thing('ui_cards', pitch=.12)
def _(): return [Many(card('#7fd0f0', star_(.09, .03, '#ffe58a', gloss=.6))).turn(z=.3).at(-.13, .0, -.05), Many(card('#ff9f8a', slab(heart(.09), .03, .012, '#ffffff', gloss=.6))).turn(z=-.14).at(.11, .0, .02)]
@thing('ui_goldSeed', pitch=.15)
def _(): b = egg(.15, .2, .12, lambda p: mix(mix('#ffbe2e', '#fff0a0', ss(-.1, .2, p[:, 1]-p[:, 0])), '#e08a1e', ss(.4, .48, np.abs(((p[:, 0]*13) % 1)-.5))*.35), gloss=1.2, soft=.8); return [b, leaf(.2, .12, LEAFS[1], up=.2).turn(x=-.6, y=1.1).at(0, .18, 0), leaf(.17, .1, LEAFS[0], up=.2).turn(x=-.6, y=-1.2).at(0, .18, 0), curve([(0, .16, 0), (0, .23, 0)], .013, '#7cc653')]+face(b, .0, .055, 1.2)
@thing('ui_mushroom', pitch=.15)
def _(): return [mush_lamp()]
@thing('ui_acorn', pitch=.15)
def _(): b = lathe([(0, -.22), (.03, -.2), (.13, -.08), (.16, .06), (0, .07)], lambda p: mix('#d98a3a', '#f7bd6e', ss(-.05, .12, -p[:, 0])), e=.01, gloss=1, soft=.6); c = Cut(egg(.19, .15, .19, lambda p: mix('#9a6030', '#c98a4c', ss(.35, .05, cells(p, 17)[0])), gloss=.2).bump(lambda p: .02*cells(p, 17)[0]), box(.6, .2, .6, .01, '#7a4a24').at(0, -.1, 0), .01).at(0, .04, 0); return [b, c, curve([(0, .18, 0), (.02, .25, 0), (.06, .28, 0)], [.024, .018, .022], '#8a5a33'), leaf(.2, .12, '#f0a03c', up=.1, wavy=.2).turn(y=1.3).at(.04, .2, 0)]+face(b, -.05, .055, 1.2)
@thing('ui_flower', pitch=.12)
def _(): return [flower('#ff8fb0', r=.26).turn(x=1.45)]+[leaf(.2, .1, LEAFS[1], up=.1).turn(x=-1.3, z=a).at(0, -.17, -.08) for a in (2.2, -2.2)]+face(ball(.085, '#ffd35c'), .0, .03, .8, 'happy') if False else [flower('#ff8fb0', r=.26).turn(x=1.45), leaf(.24, .11, LEAFS[1], up=.1).turn(x=-1.3, z=2.4).at(-.02, -.13, -.1), leaf(.24, .11, LEAFS[0], up=.1).turn(x=-1.3, z=-2.4).at(.02, -.13, -.1)]
@thing('ui_shell', pitch=.12)
def _():
    fan = [curve([(0, -.2, 0), (sin(a)*.13, -.2+cos(a)*.16, .05), (sin(a)*.27, -.2+cos(a)*.38, 0)], [.02, .045, .062], lambda p: mix('#ff9f8a', '#ffe0cf', ss(-.05, .16, p[:, 1])), gloss=.8, soft=.8, n=10) for a in np.linspace(-1.0, 1.0, 8)]; return [Many(fan+[egg(.11, .045, .05, '#ff8a78', gloss=.8).at(0, -.21, 0)], .02), ball(.05, '#fff6ee', gloss=1.3, soft=1).at(.17, -.2, .1)]

# ---------- Faenas del huerto ----------
# Se ven a 30 px sobre la tierra: pocas formas, gordas y con cara.
EARTH = lambda p: mix(mix('#8a5631', '#5b3319', ss(-.3, .6, fbm(p, 9, 3))), '#c08a52', ss(.42, .7, fbm(p, 23, 2))*.6)
def mound(a=.3, b=.12, d=.22): return egg(a, b, d, EARTH, gloss=.06, soft=.5).bump(lambda p: .02*fbm(p, 13, 3), .03)
def clod(r, *at): return egg(r, r*.8, r, EARTH, gloss=.06).bump(lambda p: r*.2*fbm(p, 20, 2), r*.2).at(*at)
def pebble_seed(r, c='#ffcf4a'): return egg(r*.72, r, r*.6, lambda p: mix(c, '#fff3b4', ss(-r*.4, r*.8, p[:, 1]-p[:, 0]*.6)), gloss=1.1, soft=.8)
def pip(r, a='#fff0cf', b='#6b4430'): return S(lambda p: (np.hypot(np.hypot(p[:, 0], p[:, 2]*1.5), 0)-r*.62*np.sqrt(np.clip(1-(p[:, 1]/r)**2, 0, 1))*np.clip(.42+.58*ss(1., -.35, p[:, 1]/r), 0, 1))*.55, r*1.05, lambda p: mix(a, b, ss(-.1, .25, sin(p[:, 0]/r*13+pi/2))), gloss=.8, soft=.5)
@thing('ui_till', pitch=.16)
def _():
    blade = slab(smooth([(0, -.36), (.12, -.24), (.17, -.08), (.165, .06), (.09, .13), (0, .14)], 16)+[(-x, y) for x, y in smooth([(0, -.36), (.12, -.24), (.17, -.08), (.165, .06), (.09, .13), (0, .14)], 16)[::-1]], .05, .024, lambda p: mix('#9fb4ca', '#f4fbff', ss(.0, .012, p[:, 0]+.02*sin(p[:, 1]*9))), gloss=1.1)
    tool = [blade, lathe([(0, .1), (.045, .1), (.04, .2), (0, .2)], metal('#8ea2b8'), e=.01, gloss=.9), lathe(smooth([(0, .18), (.062, .19), (.052, .28), (.066, .38), (.056, .47), (0, .5)], 24), lambda p: mix('#e8483f', '#ff9a83', ss(-.05, .05, -p[:, 0]+.2*p[:, 1])), e=.012, gloss=1), ring(.058, .015, '#ffd24a', gloss=.8).at(0, .2, 0)]
    return [q.turn(z=-.5).at(.02, .24, .0) for q in tool]+[mound(.33, .13, .23).at(-.08, .0, .06), clod(.075, -.3, .19, .08), clod(.05, .2, .17, .14), clod(.04, -.37, .33, .02), curve([(-.19, .1, .2), (-.12, .16, .24), (-.06, .1, .27), (.0, .14, .26)], [.018, .024, .024, .018], '#ff9db0', gloss=.7, soft=.8)]
def sprout_seed(k=1.):
    b = pebble_seed(.21); return [b]+face(b, .0, .085, 1.6, blush='#ff9f6a')+[curve([(0, .19, 0), (.012, .27, 0), (0, .33, 0)], [.03, .024, .02], '#8fd05a', gloss=.6, soft=.8), leaf(.36, .24, '#7fd052', up=.05, cup=.12, thick=.03, vein='#e6ffb8', gloss=.8, soft=.8).turn(x=-1.25).turn(z=-.95).at(.0, .3, .0), leaf(.32, .21, '#5fb643', up=.05, cup=.12, thick=.03, vein='#d4f79a', gloss=.8, soft=.8).turn(x=-1.25).turn(z=1.0).at(-.0, .3, .0)]
@thing('ui_sow', pitch=.1)
def _(): return [q.at(0, .2, 0) for q in sprout_seed()]+[mound(.34, .12, .24).at(0, -.0, .0), clod(.06, -.27, .08, .16), clod(.05, .25, .07, .18)]
@thing('ui_pour', pitch=.12)
def _():
    sk = lambda p: mix('#2f9fdc', '#9be6ff', ss(-.16, .2, p[:, 1]-p[:, 0]*.4)); b = lathe(smooth([(0, 0), (.19, .0), (.235, .08), (.215, .24), (.13, .33), (0, .335)], 30), sk, e=.014, gloss=1.1, soft=.6)
    can = [Many([b, curve([(-.18, .1, 0), (-.29, .16, 0), (-.36, .3, 0)], [.062, .046, .038], sk, gloss=1.1)], .03)]+face(b, .17, .085, 1.6, blush='#ff9fb8')+[lathe([(0, 0), (.04, 0), (.1, .06), (.092, .08), (0, .09)], '#ffd24a', gloss=.9).turn(z=.7).at(-.35, .29, 0), curve([(.1, .3, 0), (.3, .36, 0), (.36, .2, 0), (.2, .08, 0)], .032, '#ff7a6b', gloss=.9, n=18)]
    return [q.turn(z=.36).at(.1, .2, 0) for q in can]+[lathe(dropform(.27*k), lambda p: mix('#38aef0', '#c9f3ff', ss(-.03, .05, -p[:, 0])), e=.002, gloss=1.2, soft=.9).at(x, y, .05) for x, y, k in ((-.42, .12, 1.), (-.3, -.02, 1.15), (-.47, -.08, .85))]
@thing('ui_weed', pitch=.1)
def _():
    c = lambda p: mix('#7a5aa8', '#b58ee0', ss(-.1, .2, p[:, 1])); b = egg(.19, .2, .17, c, gloss=.5, soft=.7)
    return [b.at(0, .23, 0)]+[q.at(0, .23, 0) for q in face(b, -.01, .075, 1.5, 'grumpy', blush='#ff8fc0')]+[curve([(cos(a)*.15, .23+sin(a)*.17, 0), (cos(a)*.25, .23+sin(a)*.27, .0), (cos(a+.25)*.34, .23+sin(a+.25)*.36, .0)], [.05, .034, .008], lambda p: mix('#5f9a3c', '#a6dd62', ss(-.06, .08, p[:, 1])), n=10, gloss=.45) for a in np.linspace(.12, pi-.12, 6)]+[mound(.29, .1, .2), clod(.05, -.27, .07, .14)]
@thing('ui_harvest', pitch=.34)
def _():
    wv = lambda p: sin(np.arctan2(p[:, 2], p[:, 0])*9)*sin(p[:, 1]*62); b = lathe([(0, 0), (.23, 0), (.33, .22), (.3, .22), (.2, .04), (0, .04)], lambda p: mix('#f0bd78', '#a9672f', ss(-.3, .8, -wv(p))*.8), e=.014, gloss=.25).bump(lambda p: .014*wv(p), .02)
    return [b, ring(.32, .034, '#e0a05c', gloss=.3).at(0, .23, 0), strawberry(.17).turn(z=.35, x=.25).at(-.15, .33, .13), carrot(.42, .1).turn(z=-.3).at(.0, .1, -.06), tomato(.16).at(.14, .31, .13), Many([egg(.13, .13, .13, '#ee4a80', gloss=.8, soft=.8)]).at(-.05, .36, -.1)]
@thing('ui_garden', pitch=.42)
def _():
    pl = wood('#c98a4e', '#8f5a34', ax=(1.2, 9, 9)); bx = [box(.84, .17, .06, .022, pl, gloss=.2).at(0, .085, .25), box(.84, .17, .06, .022, pl, gloss=.2).at(0, .085, -.25), box(.06, .17, .5, .022, pl, gloss=.2).at(-.4, .085, 0), box(.06, .17, .5, .022, pl, gloss=.2).at(.4, .085, 0)]+[box(.09, .23, .09, .03, wood('#a86c3c'), gloss=.2).at(x, .115, z) for x in (-.4, .4) for z in (-.25, .25)]
    ld = egg(.37, .07, .22, EARTH, gloss=.05).bump(lambda p: .015*fbm(p, 14, 3)+.012*sin(p[:, 0]*30)).at(0, .15, 0)
    top = lambda x, z, k: [leaf(.2*k, .07*k, LEAFS[i % 3], up=.35, cup=.2, thick=.012).turn(x=-1.05+.1*(i % 2)).turn(y=i*2*pi/6).at(x, .22, z) for i in range(6)]
    return bx+[ld]+[carrot(.3, .075).at(-.25, .05, .06)]+top(-.25, .06, 1.05)+[tomato(.115).at(.03, .3, .1), tomato(.095).at(.13, .42, -.04), curve([(.06, .18, -.04), (.05, .38, -.06), (.1, .55, -.06)], [.022, .018, .012], '#6fae45')]+[leaf(.2, .12, LEAFS[1], up=.2, cup=.2, thick=.012).turn(y=a).at(.06, y, -.06) for a, y in ((1.2, .5), (-1.4, .42), (2.6, .36))]+[strawberry(.09).turn(z=.3).at(.27, .29, .1)]+[leaf(.17, .12, LEAFS[0], up=.2, cup=.2, thick=.012).turn(y=a).at(.28, .24, .0) for a in (.6, -1., 2.4)]
@thing('ui_seeds', pitch=.14)
def _(): return [pip(.23).turn(z=.45).at(-.17, .2, .05), pip(.2, '#ffcf6a', '#b5652c').turn(z=-.6).at(.17, .16, .0), pip(.18, '#d8f0a4', '#5f8f3a').turn(z=-.05).at(.04, .46, -.03)]
PACKET = {'radish': ('#ff8fa9', 'huerto_rabano'), 'lettuce': ('#a7d861', 'huerto_lechuga'), 'carrot': ('#ffb159', 'huerto_zanahoria'), 'strawberry': ('#ff7d78', 'huerto_fresa'), 'pea': ('#86cf6b', 'huerto_guisante'), 'tomato': ('#ff9076', 'huerto_tomate'),
          'sunflower': ('#ffd257', 'huerto_girasol'), 'corn': ('#f7d765', 'huerto_maiz'), 'blueberry': ('#8fa6ec', 'huerto_arandano'), 'pumpkin': ('#f7a24a', 'huerto_calabaza'), 'melon': ('#8fdcae', 'huerto_melon'), 'starfruit': ('#ffe06a', 'huerto_estrella')}
def packet(c, food):
    """Sobre de papel, gordo y con dientes arriba; en la etiqueta, lo que sale."""
    w, h = .25, .33; f = lambda p: np.maximum(np.maximum(np.abs(p[:, 0])-w, np.abs(p[:, 1])-h-.014*np.abs(sin(p[:, 0]*38))), np.abs(p[:, 2])-.018-.075*np.maximum(0, 1-(p[:, 0]/w)**2)*np.maximum(0, 1-(p[:, 1]/h)**2)**.6)*.7
    def col(p): e = ((p[:, 0]/.185)**2+((p[:, 1]+.045)/.195)**2); o = mix(c, mix(c, '#ffffff', .5), ss(-.25, .3, p[:, 1]-p[:, 0]*.5)); o = mix(o, mix(c, '#5a2c1c', .35), ss(.25, .262, p[:, 1])*.5); o = mix(o, '#ffffff', ss(1.22, 1.17, e)*(p[:, 2] > 0)); return mix(o, '#fffbee', ss(1.03, .99, e)*(p[:, 2] > 0))
    body = S(f, .45, col, gloss=.35, soft=.45); P = Many(food); big = .4/max(.2, P.r)
    return [q.turn(z=-.1) for q in [body, P.big(big).turn(x=.12).at(0, -.19, .15)]]
for k_, (c_, f_) in PACKET.items(): thing('packet_'+k_, pitch=.08)(lambda c=c_, f=f_: packet(c, FOOD[f]()))

# ---------- Piezas sueltas del huerto para la escena (no salen en la lámina) ----------
@thing('bit_weed')
def _(): w = list(THING['ui_weed']()); return [q.turn(x=-.6).at(0, -.02, .1) for q in w[:-2]]
@thing('kit_trowel')
def _(): return [q.turn(z=.5).at(0, .36, 0) for q in [p.at(-.02, -.24, 0).turn(z=.5) for p in THING['ui_till']()[:4]]]
@thing('kit_can')
def _(): return [q.at(.42, -.42, 0) for q in THING['ui_pour']()[:-3]]
@thing('kit_basket')
def _(): return THING['ui_harvest']()[:2]
@thing('kit_mound')
def _(): return [egg(.15, .085, .115, lambda p: mix('#7a4a2b', '#b37a49', ss(-.01, .075, p[:, 1]+.012*fbm(p, 14, 2))), gloss=.05, soft=.5).bump(lambda p: .008*fbm(p, 16, 2), .012)]
@thing('kit_crust')
def _():
    dry = lambda p: mix(mix('#d9b98a', '#b98f60', ss(-.3, .5, fbm(p, 11, 3))), '#8f6844', ss(.035, .008, np.abs(sin(p[:, 0]*15+3*fbm(p, 5, 2))+.7*sin(p[:, 2]*17+2.5*fbm(p, 6, 2)))*.1))
    return [box(.265, .075, .3, .034, dry, gloss=.03).bump(lambda p: .009*fbm(p, 13, 2), .014), egg(.035, .025, .03, dry).at(.07, .04, .08)]
@thing('kit_chunk')
def _(): return [egg(.07, .05, .06, lambda p: mix('#d9b98a', '#9c7349', ss(.02, -.03, p[:, 1]))).bump(lambda p: .014*fbm(p, 20, 2), .014)]
@thing('kit_clod')
def _(): return [clod(.07)]
@thing('kit_seed')
def _(): return [pip(.09)]
@thing('kit_sack')
def _():
    b = lathe(smooth([(0, 0), (.15, .0), (.185, .09), (.165, .22), (.13, .27), (.16, .33), (0, .31)], 28), lambda p: mix('#e9c58c', '#b98548', ss(-.1, .14, -p[:, 1]+.05*fbm(p, 9, 2))), e=.012, gloss=.1, wave=.05, n=9)
    return [b, ring(.14, .02, '#ef7f6b', gloss=.5).at(0, .27, 0), egg(.125, .03, .125, EARTH).at(0, .325, 0)]

# ---------- La ficha: cómo está, qué sabe y cómo es ----------
def cloud_(c, k=1.): return lambda p: mix(c, '#ffffff', ss(-.05*k, .2*k, p[:, 1]))
def blob(c, belly, r=.16):
    """Criaturita redonda con orejas."""
    b = Many([egg(r, r*1.05, r*.9, cloud_(c)), *[egg(r*.2, r*.36, r*.16, cloud_(c)).turn(z=-.35*s).at(s*r*.5, r*.95, 0) for s in (-1, 1)]], .03); return b
@thing('ui_comfort', pitch=.12)
def _():
    q = lambda p: mix(mix('#b79cf0', '#dccbff', ss(-.2, .22, p[:, 1])), '#8f74d0', ss(.05, .012, np.minimum(np.abs(((p[:, 0]+p[:, 1])*6) % 1-.5), np.abs(((p[:, 0]-p[:, 1])*6) % 1-.5)))*.0)
    b = Many([egg(.36, .24, .16, q, gloss=.15, soft=.8)]+[egg(.09, .07, .06, q, gloss=.15, soft=.8).turn(z=s*t*.7).at(s*.29, t*.18, 0) for s in (-1, 1) for t in (-1, 1)], .09)
    return [z.turn(z=.1) for z in [b, *[Many([star_(.045, .02, '#ffe58a'), ball(.018, '#fff6c8')]).at(s*.36, t*.225, .02) for s in (-1, 1) for t in (-1, 1)]]+face(b, .02, .085, 1.6, 'sleep')]
@thing('ui_social', pitch=.1)
def _():
    a, b = blob('#ffa3ba', '#fff', .19).turn(z=-.14).at(-.16, 0, 0), blob('#7fd3b4', '#fff', .17).turn(z=.16).at(.17, -.02, .03)
    return [a, b, slab(heart(.1), .06, .025, '#f0445c', gloss=.9, soft=.8).turn(z=.12).at(.0, .3, .04)]+face(a, .02, .055, 1.25, 'happy', x=-.15)+face(b, .0, .05, 1.2, 'happy', x=.17)
@thing('ui_health', pitch=.08)
def _():
    h = slab(heart(.3), .2, .085, lambda p: mix('#e8384f', '#ff8a8f', ss(-.2, .3, p[:, 1])), gloss=.7, soft=.7)
    pl = lambda a: box(.3, .1, .03, .014, lambda p: mix(mix('#ffe2b8', '#fff3dc', ss(.03, .05, np.abs(p[:, 0]))), '#e0a56c', ss(.009, .006, np.hypot((np.abs(p[:, 0])*28 % 1-.5)/28, (np.abs(p[:, 1])*28 % 1-.5)/28))*(np.abs(p[:, 0]) > .06)), gloss=.2).turn(z=a)
    return [h, Many([pl(.75), pl(-.75)], .004).at(.13, .1, .1)]+face(h, -.02, .075, 1.4, x=-.05)
@thing('ui_lock', pitch=.1)
def _():
    b = box(.4, .32, .2, .08, lambda p: mix('#e9a63c', '#ffe07f', ss(-.16, .16, p[:, 1])), gloss=.9, soft=.7); return [curve([(-.12, .1, 0), (-.125, .27, 0), (0, .37, 0), (.125, .27, 0), (.12, .1, 0)], .036, metal('#aebccb'), n=26, gloss=1), b]+face(b, .0, .08, 1.5, 'sleep')
# ---------- Vecinos: regalo, encargo, hatillo de viaje ----------
@thing('ui_gift', pitch=.3)
def _():
    pa = lambda p: mix(mix('#ff8f7a', '#ffc2a4', ss(-.16, .16, p[:, 1])), '#fff3dc', ss(.052, .044, np.hypot(((p[:, 0]+p[:, 2])*9 % 1-.5)/9, (p[:, 1]*9 % 1-.5)/9)*1.9)); rb = '#5fb79a'
    bow = [Many([S(lambda p, s=s: np.hypot(np.hypot((p[:, 0]-s*.095)/1.25, p[:, 1]-.05)-.052, p[:, 2]*.55)-.024, .2, rb, gloss=.8, soft=.8) for s in (-1, 1)], .01).at(0, .4, 0), ball(.036, '#8fdcc0', gloss=.9).at(0, .43, .02), *[tube([(0, .42, .03), (s*.1, .4, .12), (s*.15, .33, .19)], [.022, .022, .014], rb, gloss=.7) for s in (-1, 1)]]
    return [q.turn(y=.5) for q in [box(.4, .27, .36, .025, pa, gloss=.25).at(0, .135, 0), box(.44, .1, .4, .026, lambda p: mix('#ff7d6b', '#ffab91', ss(-.05, .05, p[:, 1])), gloss=.4).at(0, .31, 0), box(.075, .29, .374, .012, rb, gloss=.7).at(0, .14, 0), box(.414, .28, .07, .012, rb, gloss=.7).at(0, .14, 0), box(.08, .108, .412, .014, rb, gloss=.7).at(0, .312, 0), box(.452, .108, .075, .014, rb, gloss=.7).at(0, .312, 0)]]+bow
@thing('ui_letter', pitch=.16)
def _():
    pc = lambda p: mix('#fffaf0', '#f3dcb4', ss(.02, -.17, p[:, 1]+.03*fbm(p, 7)))
    e = [box(.5, .34, .05, .024, pc, gloss=.2), tube([(-.23, .15, .03), (0, -.02, .042), (.23, .15, .03)], .008, '#ecd3a8', k=.01), tube([(-.23, -.14, .028), (-.06, .02, .032)], .005, '#efdab4'), tube([(.23, -.14, .028), (.06, .02, .032)], .005, '#efdab4'), slab(heart(.085), .05, .022, '#ef5a6b', gloss=1, soft=.8).at(0, -.005, .05), leaf(.17, .1, LEAFS[1], up=.1).turn(x=-1.3, z=-.9).at(.2, .13, .03), leaf(.14, .08, LEAFS[0], up=.1).turn(x=-1.3, z=-.2).at(.2, .13, .03)]
    return [q.turn(z=.12) for q in e]
@thing('ui_map', pitch=.1)
def _():
    paper = lambda p: mix('#fff3d0', '#f0d9a0', ss(-.02, .02, np.sin(p[:, 0]*17))); m = [box(.2, .34, .03, .012, paper, gloss=.1, soft=.6).turn(y=(-1)**i*.35).at((i-1)*.2, 0, 0) for i in range(3)]
    return m+[egg(.1, .075, .02, '#9fd07a', gloss=.1, soft=.6).at(-.2, .06, .035), egg(.09, .06, .02, '#8fd3ea', gloss=.1, soft=.6).at(.2, -.07, .04), tube([(-.24, -.09, .045), (-.1, -.03, .035), (.0, -.09, .035), (.12, .02, .04)], [.012]*4, '#e8915a', gloss=.1), lathe([(0, 0), (.02, .03), (.075, .15), (.07, .21), (0, .25)], '#f0503f', e=.012, gloss=.7).at(.17, .04, .07), ball(.028, '#ffffff', gloss=.5).at(.17, .2, .14)]
@thing('ui_steps', pitch=.12)
def _():
    paw = lambda k: [egg(.105*k, .09*k, .04, '#c9804a', gloss=.4, soft=.8)]+[egg(.042*k, .052*k, .03, '#c9804a', gloss=.4, soft=.8).at(x*k, y*k, 0) for x, y in ((-.12, .09), (-.045, .145), (.045, .145), (.12, .09))]+[egg(.05*k, .04*k, .02, '#ffc9a0', gloss=.3).at(0, -.005, .035)]
    return [q.turn(z=.25).at(-.15, -.13, 0) for q in paw(1.05)]+[q.turn(z=-.2).at(.15, .12, .02) for q in paw(1.05)]
@thing('ui_bag', pitch=.12)
def _():
    cl = lambda p: mix(mix('#e8604f', '#ff9278', ss(-.18, .16, p[:, 1])), '#fff3dc', ss(.03, .024, np.hypot((p[:, 0]*8+.5) % 1-.5, (p[:, 1]*8) % 1-.5)/4.4))
    b = Many([egg(.2, .185, .18, cl, gloss=.15, soft=.6), egg(.075, .1, .07, cl, gloss=.15).at(0, .19, 0)], .07).bump(lambda p: .008*fbm(p, 9))
    ears = [leaf(.16, .13, '#ff8a70', up=.5, cup=.3, thick=.012).turn(z=.5*s, y=1.4*s).at(s*.03, .27, .01) for s in (-1, 1)]
    return [q.at(.1, -.12, .05) for q in [b, *ears]]+[curve([(-.38, -.02, -.05), (-.1, .12, -.02), (.14, .165, .05), (.33, .3, .02)], .026, wood(), gloss=.4), leaf(.13, .08, LEAFS[1], up=.2).turn(x=-1., z=-.7).at(.33, .3, .03)]+face(b.at(.1, -.12, .05), -.1, .06, 1.35, 'smile', x=.1)
@thing('skill_athletics', pitch=.14)
def _():
    k = lambda p: mix('#e9483f', '#ff8d70', ss(-.05, .2, p[:, 1])); up = Cut(Many([egg(.21, .11, .12, k).at(.14, .06, 0), egg(.17, .15, .12, k).at(-.12, .1, 0), egg(.115, .16, .1, k).at(-.16, .21, 0)], .1), egg(.09, .1, .075, '#fff1d8').at(-.15, .37, 0), .02)
    return [z.turn(z=.2) for z in [up, Many([egg(.24, .05, .135, '#fffaf0', gloss=.4).at(.12, -.035, 0), egg(.19, .055, .13, '#fffaf0', gloss=.4).at(-.13, -.035, 0)], .05), box(.56, .024, .2, .011, '#4fb0dd').at(-.0, -.07, 0), egg(.085, .06, .09, '#fffaf0', gloss=.5).at(.3, .03, .0),
        *[tube([(x, y, .05), (x+.055, y+.02, .11)], .015, '#ffffff', gloss=.3) for x, y in ((-.02, .19), (.035, .155), (.09, .13))], Many([egg(l, .05, .035, '#ffffff', gloss=.3, soft=.8).at(-l, 0, 0).turn(z=-a).at(-.1, .1, .13) for l, a in ((.18, .8), (.16, .42), (.12, .05))], .012)]]
@thing('skill_logic', pitch=.1)
def _():
    c = lambda p: mix('#3f9fe0', '#9fdcff', ss(-.24, .26, p[:, 1]-.4*p[:, 0])); d = lambda x, y, r=.085: disk(r, .15, .04, c, gloss=.9, soft=.7).turn(x=pi/2).at(x, y, -.075)
    b = Many([box(.42, .42, .15, .045, c, gloss=.9, soft=.7), d(.0, .255), d(.255, .0)], .02)
    for x, y in ((-.2, 0), (0, -.2)): b = Cut(b, disk(.08, .4, .03, '#2f7fc4', gloss=.6).turn(x=pi/2).at(x, y, -.2), .02)
    return [z.turn(z=.18) for z in [b]+face(b, .06, .07, 1.35, x=.03)]+[star_(.06, .03, '#ffd84a', gloss=.7).turn(z=.2).at(-.27, .27, .03)]
@thing('skill_selfCare', pitch=.16)
def _():
    y = lambda p: mix('#ffc22e', '#fff08f', ss(-.12, .2, p[:, 1])); hd = ball(.145, y, gloss=.9, soft=.8).at(.1, .24, 0); b = Many([egg(.27, .17, .2, y, gloss=.9, soft=.8), hd, egg(.1, .08, .09, y, gloss=.9, soft=.8).turn(z=.8).at(-.25, .1, 0)], .07)
    q = [b, Many([egg(.075, .028, .06, '#ff8a34', gloss=.8).at(0, .018, 0), egg(.06, .02, .05, '#f0702a', gloss=.8).at(0, -.014, 0)]).at(.235, .215, .03), egg(.12, .075, .04, y, gloss=.8, soft=.8).turn(z=-.25).at(-.05, .02, .185)]+face(hd, .27, .05, 1.2, x=.12)
    bb = lambda r: S(lambda p: length(p)-r, r, lambda p: mix('#bdeeff', '#ffffff', ss(-r, r, p[:, 1])), glass=True); return [z.turn(y=-.35) for z in q]+[egg(.36, .055, .24, lambda p: mix('#7fd3f0', '#e6faff', ss(.0, .8, fbm(p, 7))), gloss=1.).at(0, -.13, 0), *[ball(r, '#ffffff', gloss=.6).at(x, -.08, z) for x, z, r in ((-.28, .1, .05), (-.2, .17, .06), (-.09, .2, .05), (.25, .13, .055), (.17, .18, .04))], bb(.05).at(-.2, .4, .05), bb(.034).at(-.09, .47, .05)]
@thing('skill_order', pitch=.32)
def _():
    w = wood('#d99a5a'); b = box(.5, .26, .32, .03, w, gloss=.3).at(0, .13, 0); m = '#ffcf4a'
    return [b, *[box(.055, .28, .335, .014, m, gloss=.9).at(x, .13, 0) for x in (-.2, .2)], box(.52, .28, .05, .024, w, gloss=.3).turn(x=-.3).at(0, .38, -.2), *[box(.055, .29, .056, .014, m, gloss=.9).turn(x=-.3).at(x, .38, -.198) for x in (-.2, .2)], ball(.085, lambda p: mix('#4fb0e0', '#ffffff', ss(.0, .008, np.abs(p[:, 0]+.02)-.02)*.0+.15), gloss=.9).at(-.13, .3, .02), star_(.095, .05, '#ffd84a', gloss=.8).turn(x=-.2, z=.2).at(.03, .33, .06), box(.12, .12, .12, .02, '#ef6a5c', gloss=.5).turn(y=.4, z=.15).at(.16, .3, .0), slab(heart(.052), .04, .015, '#fff3dc', gloss=.6).at(0, .15, .17)]
@thing('trait_sociability', pitch=.08)
def _():
    d = lambda c, s: Many([egg(.22, .16, .06, c, gloss=.8, soft=.7), slab([(-.07, 0), (.05, 0), (-.08*s-.02, -.2)], .06, .02, c, gloss=.8).at(-.02, -.06, 0)], .03); a = d(cloud_('#ff8f7a'), 1); b = d(cloud_('#5fc6a8'), -1).at(.13, -.12, .1)
    return [a.at(-.1, .13, 0), b, slab(heart(.075), .03, .012, '#ffffff', gloss=.5).at(-.13, .15, .065)]+face(b, -.1, .06, 1.2, 'happy', x=.13)
@thing('trait_vigor', pitch=.08)
def _():
    b = slab([(.06, .38), (-.2, -.03), (-.03, -.03), (-.11, -.38), (.21, .08), (.04, .08), (.18, .38)], .16, .055, lambda p: mix('#ffb21e', '#fff07a', ss(-.3, .3, p[:, 1])), gloss=1., soft=.8); return [b]+face(b, .02, .055, 1.15, x=.01)
@thing('trait_creativity', pitch=.5)
def _():
    pal = Cut(egg(.34, .05, .26, wood('#e2ab6c'), gloss=.35), egg(.07, .3, .055, '#a5683a').at(.17, 0, .1), .015); return [pal, *[egg(.062, .035, .052, c, gloss=1.1, soft=.8).bump(lambda p: .005*fbm(p, 16, 2), .01).at(x, .055, z) for c, x, z in (('#f0504a', -.22, .03), ('#ffc93c', -.15, -.11), ('#6cc24a', .0, -.16), ('#4aa8e8', .16, -.11), ('#a878e0', -.12, .13))], *[z.turn(z=-.95, y=.5).at(-.02, .13, .06) for z in (pole((0, 0, 0), (0, .4, 0), .02, wood('#c8553f')), tube([(0, .4, 0), (0, .46, 0)], .026, metal(), gloss=1), lathe([(0, .45), (.03, .46), (.034, .5), (0, .59)], lambda p: mix('#5a3a28', '#f0504a', ss(-.01, .03, p[:, 1])), e=.004))]]
@thing('trait_patience', pitch=.14)
def _():
    body = Many([egg(.3, .06, .1, cloud_('#ffcf8a')).at(.02, -.13, 0), egg(.09, .15, .085, cloud_('#ffcf8a')).turn(z=-.3).at(.23, .0, 0), ball(.095, cloud_('#ffcf8a')).at(.27, .11, 0)], .07)
    sp = lambda p: mix(mix('#e8705a', '#ffb08a', ss(-.2, .2, p[:, 1])), '#a8402f', ss(.3, .46, np.abs(((np.hypot(p[:, 0], p[:, 1])*11-np.arctan2(p[:, 1], p[:, 0])/2/pi) % 1)-.5))*.8)
    return [z.turn(y=-.3) for z in [body, egg(.21, .2, .12, sp, gloss=.8, soft=.6).at(-.07, .05, 0), *[Many([tube([(0, 0, 0), (.02, .1, 0)], .012, '#ffcf8a'), ball(.024, '#ff9f8a')]).at(x, .19, z) for x, z in ((.25, .03), (.31, -.03))], *[ball(.026, '#ff9f8a').at(x+.02, .3, z) for x, z in ((.25, .03), (.31, -.03))]]+face(body, .11, .045, 1.05, 'sleep', x=.28)]
@thing('trait_courage', pitch=.08)
def _():
    P = [(-.27, .27), (0, .33), (.27, .27), (.27, 0), (.17, -.2), (0, -.34), (-.17, -.2), (-.27, 0)]; k = lambda s: [(x*s, y*s) for x, y in P]
    f = slab(k(.8), .16, .05, lambda p: np.where((p[:, 0]*p[:, 1] > 0)[:, None], mix('#3f8fe0', '#7fc4ff', ss(-.2, .25, p[:, 1])), mix('#ef5a4e', '#ff9a86', ss(-.2, .25, p[:, 1]))), gloss=.8, soft=.6); return [slab(k(1), .12, .05, metal('#f2c04a'), gloss=1), f, star_(.12, .06, '#fff3c0', gloss=.8, soft=.7).at(0, .03, .09)]
@thing('trait_independence', pitch=.16)
def _():
    h = Cut(egg(.33, .2, .17, wood('#c9803f'), gloss=.4), box(.9, .3, .6, .01, '#e9b77c').at(0, .17, 0), .02); sail = lambda P, c: slab(P, .03, .012, c, gloss=.2, soft=.6)
    st = lambda p: mix('#fffaf0', '#ff8f7a', ss(-.25, .25, sin(p[:, 1]*48))); return [z.turn(y=-.3, z=.07) for z in [h, pole((0, -.05, 0), (0, .46, 0), .018), sail([(.03, .05), (.27, .07), (.03, .42)], st), sail([(-.03, .08), (-.2, .09), (-.03, .35)], '#fff3dc'), slab([(0, 0), (.12, .035), (0, .07)], .02, .008, '#ffc93c').at(0, .42, 0)] if z is not None]+[egg(.4, .05, .26, lambda p: mix('#4fb0e0', '#d6f4ff', ss(.1, .8, fbm(p, 7))), gloss=1.).at(0, -.15, 0)]
@thing('trait_sensitivity', pitch=.08)
def _(): return [z.turn(z=-.5) for z in [leaf(.66, .26, '#ffb3d0', up=.0, cup=.12, thick=.016, vein='#ffffff', soft=.8).turn(x=-pi/2).at(0, -.24, 0), curve([(0, -.42, .02), (0, -.2, .02), (0, .34, .02)], [.016, .014, .006], '#fff6ea', gloss=.4)]]+[egg(.05, .066, .045, '#bfeaff', gloss=1.4, soft=1).at(-.17, .17, .05), star_(.04, .02, '#ffe58a', soft=.8).at(.24, -.15, .05)]
@thing('trait_perseverance', pitch=.14)
def _():
    mt = lambda r, h, s: lathe([(0, 0), (r, 0), (r*.62, h*.4), (r*.3, h*.78), (.02, h), (0, h)], lambda p: mix(mix('#7f8fc0', '#a9b8e4', ss(-.2, .3, -p[:, 0]+.2*fbm(p, 6))), '#ffffff', ss(.0, .012, p[:, 1]-h*.12-.03*sin(np.arctan2(p[:, 2], p[:, 0])*7+s))), e=.012, gloss=.2).bump(lambda p: .014*fbm(p, 9, 2, s), .02)
    return [mt(.29, .5, 0).at(.04, -.2, 0), mt(.19, .3, 2).at(-.24, -.2, .06), pole((.04, .28, 0), (.04, .5, 0), .012, '#8f5a34'), slab([(0, 0), (.17, .055), (0, .11)], .025, .01, REDC, gloss=.5).at(.05, .39, 0), egg(.4, .05, .26, lambda p: mix('#6fb944', '#b2e07a', ss(-.2, .7, fbm(p, 9))), gloss=.1).at(-.03, -.2, .03)]
@thing('trait_empathy', pitch=.08)
def _():
    a = slab(heart(.25), .16, .07, lambda p: mix('#e8405a', '#ff8f9c', ss(-.2, .24, p[:, 1])), gloss=.7, soft=.7).turn(z=.16).at(-.1, .05, 0); b = slab(heart(.17), .14, .06, lambda p: mix('#ff9a3c', '#ffd48a', ss(-.14, .17, p[:, 1])), gloss=.7, soft=.7).turn(z=-.2).at(.18, -.1, .1); return [a, b]+face(a, .08, .06, 1.25, 'happy', x=-.12)+face(b, -.08, .045, 1.05, 'happy', x=.18)
@thing('trait_humor', pitch=.1)
def _():
    b = ball(.2, lambda p: mix('#ffc62e', '#fff08f', ss(-.15, .2, p[:, 1])), gloss=.7, soft=.7).at(0, -.05, 0); hat = [curve([(0, .08, 0), (s*.13, .28, 0), (s*.29, .22, .02)], [.09, .06, .02], c, gloss=.4, n=16) for s, c in ((-1, '#e8504a'), (1, '#4aa8e0'))]
    return [b, Many(hat+[curve([(0, .08, -.02), (0, .3, -.02), (.02, .4, .0)], [.09, .06, .02], '#7cc653', n=12)], .02), *[ball(.034, '#ffd24a', gloss=1.1).at(x, y, .02) for x, y in ((-.3, .2), (.3, .2), (.02, .42))], ring(.165, .03, '#fff3dc', gloss=.3).at(0, .08, 0)]+face(b, -.02, .07, 1.5, 'open')
@thing('trait_exploration', pitch=.42)
def _():
    g_ = metal('#f2c04a'); return [z.turn(x=.5) for z in [disk(.29, .1, .035, g_, gloss=1), disk(.24, .11, .01, lambda p: mix('#fffaf0', '#e8cfa0', ss(.19, .23, np.hypot(p[:, 0], p[:, 2]))), gloss=.3), *[box(.02, .012, .05, .004, '#8f5a34').at(sin(a)*.19, .115, cos(a)*.19) for a in np.arange(4)*pi/2], *[slab([(-.045, 0), (.045, 0), (0, .16*s)], .03, .012, c, gloss=.7).turn(x=-pi/2).turn(y=-.6).at(0, .135, 0) for s, c in ((1, '#ef4a45'), (-1, '#4a86c8'))], ball(.026, '#ffd24a', gloss=1).at(0, .15, 0), ring(.05, .015, g_, gloss=1).at(0, .05, -.34)]]
