"""Lo que trae cada estación: verduras y platos, veinticuatro hallazgos, el muñeco de nieve y compañía, y los signos del tiempo."""
from finds import *
def rad(r): return lambda p: np.hypot(p[:, 0], p[:, 1])/r
def snowy(p, f=9): return mix('#ffffff', '#cfe0f6', ss(.05, -.2, p[:, 1]+.03*fbm(p, f)))
def flake(r, w=.02, c='#ffffff', d=.03, **m):
    """Copo de seis brazos con ramitas."""
    p = []
    for i in range(6):
        a = i*pi/3+pi/6; u, v = A(cos(a), sin(a), 0), A(-sin(a), cos(a), 0); p.append(tube([u*0, u*r], w, c, **m))
        for t, l in ((.45, .26), (.72, .2)): p += [tube([u*r*t, u*r*(t+l*.7)+v*r*l*s], w*.82, c, **m) for s in (-1, 1)]
    return Many(p+[disk(r*.2, w*1.6, w*.6, c, **m).turn(x=pi/2).at(0, 0, w*.8)], .012)
def cloud_(k=1., a='#ffffff', b='#b9d4f7'): return Many([egg(r*k, r*.85*k, r*k, lambda p: mix(a, b, ss(.05*k, -.09*k, p[:, 1])), gloss=.3, soft=.6).at(x*k, y*k, 0) for x, y, r in ((0, .06, .16), (-.17, 0, .12), (.17, 0, .125), (.08, .1, .12))], .06*k)

# ---------- Verduras de temporada ----------
@food('huerto_alcachofa')
def _():
    def one(k):
        out = [egg(.12*k, .14*k, .12*k, '#7fae5a').at(0, .16*k, 0), pole((0, -.14*k, 0), (0, .06*k, 0), .034*k, lambda p: mix('#9cc56e', '#6f9a48', ss(-.2, .6, fbm(p, 20)))) ]
        for j, (n, r, y, t) in enumerate(((8, .118, .07, .52), (8, .112, .13, .3), (7, .09, .19, .1), (6, .06, .245, -.12), (4, .03, .285, -.35))):
            for i in range(n):
                c = lambda p: mix(mix('#6fa552', '#a9d081', ss(-.05*k, .07*k, p[:, 1])), '#a274b4', ss(.03*k, .085*k, p[:, 1])*.75)
                out.append(Many([egg(.062*k, .088*k, .02*k, c, gloss=.35, soft=.6), egg(.012*k, .02*k, .012*k, '#8a5a9c').at(0, .088*k, 0)], .02*k).turn(x=t).at(0, y*k, r*k).turn(y=(i+.5*(j % 2))*2*pi/n))
        return Many(out)
    return [one(1.25).turn(z=-.18).at(-.1, .13, 0), one(.92).turn(z=.95, y=.3).at(.27, .13, .13), leaf(.3, .13, '#8fbb62', up=.2, wavy=.3).turn(y=1.9).at(.05, .03, .1)]
@food('huerto_pimiento')
def _():
    def one(c, hi, k=1.):
        q = lambda p: np.arctan2(p[:, 2], p[:, 0]); b = egg(.2*k, .23*k, .2*k, lambda p: mix(mix(c, hi, ss(-.05, .2, p[:, 1]+.05*cos(q(p)*4))*.6), mix(c, '#7a1a1a', .45), ss(-.7, -1, cos(q(p)*4))*.35), gloss=1.15, soft=.6).bump(lambda p: .026*k*(1-np.abs(cos(q(p)*2)))-.05*k*np.exp(-(p[:, 0]**2+p[:, 2]**2)/(.0022*k))*(p[:, 1] > 0)*-1, .04)
        return Many([b.at(0, .23*k, 0), disk(.07*k, .03*k, .01, '#6ab441', wave=.012*k, n=5, gloss=.4).at(0, .43*k, 0), curve([(0, .44*k, 0), (.015*k, .5*k, 0), (.06*k, .56*k, 0)], [.028*k, .024*k, .03*k], '#7cc653', gloss=.4)])
    return [one('#ef3f33', '#ff8a5a').turn(z=.1).at(-.16, 0, 0), one('#ffc12e', '#ffe98a', .86).turn(z=-.28, x=.1).at(.19, .02, .1), one('#74b944', '#b8e57c', .6).turn(z=1.35, y=.5).at(.02, .12, .3)]
@food('huerto_seta')
def _():
    def one(r, h, a, x, z, y=0.):
        cap = lathe(smooth([(0, .62), (.45, .56), (.86, .3), (1, .02), (.9, -.06), (.5, .04), (0, .06)]), lambda p: mix(mix('#c9834c', '#efb981', ss(-.1, .5, p[:, 1]+.25*fbm(p, 3, 3))), '#fff0d8', ss(-.18, -.3, p[:, 1])), e=.03, gloss=.55, soft=.6).big(r)
        gill = disk(r*.84, r*.1, .01, lambda p: mix('#f6e2c4', '#c79a6c', .5+.5*sin(np.arctan2(p[:, 2], p[:, 0])*34))).at(0, -r*.03, 0)
        return Many([cap.at(0, h, 0), gill.at(0, h-r*.02, 0), lathe(smooth([(0, 0), (r*.34, .0), (r*.38, h*.2), (r*.25, h*.6), (r*.28, h*1.02), (0, h*1.02)]), lambda p: mix('#fff6e4', '#e2c7a0', ss(.0, .9, fbm(p*A(4, .8, 4), 7))), e=.006, gloss=.2, soft=.6)]).turn(z=a).at(x, y, z)
    return [one(.24, .27, .1, -.13, -.02), one(.17, .2, -.22, .18, .08), one(.11, .13, .3, .03, .25), one(.075, .09, -.2, .3, .24), *sprig(.8, -.3, .01, .2, -.8, 2)]
@food('huerto_romanesco')
def _():
    def cone(r, h, seed, n, c=('#a6d95a', '#dff5a0')):
        out = [lathe([(0, 0), (r*.8, 0), (0, h*.92)], c[0], e=.01)]
        for i in range(n):
            t = i/n; q = r*(1-t)**.8; a = i*2.39996+seed; s = r*.33*(1-t*.72); out.append(lathe(smooth([(0, -.6), (.95, -.4), (.72, .35), (.3, 1.05), (0, 1.35)], 10), lambda p: mix(c[0], c[1], ss(-.5, 1., p[:, 1])), e=.03, gloss=.3, soft=.7).big(s).turn(x=.95*(1-t)).turn(y=pi/2-a).at(cos(a)*q, h*t**.95, sin(a)*q))
        return Many(out)
    return [cone(.27, .43, .3, 62).at(0, .13, 0)]+[leaf(.42, .26, ['#6fae4a', '#8cc65f'][i % 2], up=.42, cup=.3, wavy=.22, vein='#d9f0b0').turn(y=i*2*pi/8+.2).at(cos(pi/2-i*2*pi/8-.2)*.06, .05, sin(pi/2-i*2*pi/8-.2)*.06) for i in range(8)]+[disk(.1, .1, .02, '#dcedb4').at(0, 0, 0)]

# ---------- Platos de temporada ----------
@food('casero_alcachofas_doradas', ST2)
def _():
    out = [plate('#fff6e2', '#e8a640', .42)]; g = G(6)
    def half(k):
        c = lambda p: mix(mix('#f3dc8a', '#d98e34', ss(.1, .8, fbm(p, 16, 3)+ss(.05, .13, np.hypot(p[:, 0], p[:, 1]))*.6)), '#8a5a2a', ss(.7, 1.1, fbm(p, 20, 3)+ss(.08, .14, np.hypot(p[:, 0], p[:, 1])))*.7)
        ring_ = [Cut(egg(.05, .085, .03, c, gloss=.45, soft=.5).at(0, .1, 0), box(.3, .5, .1, .002, c).at(0, .1, -.05), .004).turn(z=a) for a in np.linspace(-1.35, 1.35, 8)]
        return Many([egg(.1, .1, .035, c, gloss=.5, soft=.6)]+ring_+[egg(.045, .05, .02, '#fbeeb4', gloss=.5).at(0, -.01, .025), tube([(0, -.05, 0), (0, -.18, 0)], .032, c, gloss=.45)], .02).big(k)
    for i, (x, z, a) in enumerate(((-.17, .05, .5), (.14, .1, -.4), (-.02, -.15, 2.6), (.22, -.13, -2.2))): out.append(half(1.05).turn(x=-1.1).turn(y=a).at(x, .12, z))
    return out+[egg(.02, .008, .013, '#fff3c8', gloss=.2, line=0).turn(y=g.random()*6).at(g.uniform(-.24, .24), .18, g.uniform(-.18, .2)) for _ in range(14)]+[egg(.05, .02, .05, '#e2b04a', gloss=1.3, soft=1).at(.0, .06, .27), egg(.03, .015, .03, '#e2b04a', gloss=1.3, soft=1).at(-.28, .06, -.12), *sprig(.75, .0, .17, .0, .4, 3)]+[Cut(disk(.1, .05, .012, lambda p: mix(mix('#fff6b0', '#ffd83a', ss(.04, .075, polar(p)[0])), '#fffbe0', ss(.008, .003, np.abs(((polar(p)[1]*8/2/pi) % 1-.5)*polar(p)[0]))*(polar(p)[0] < .075)), gloss=.9, soft=.8), box(.3, .3, .3, .001, '#fff0a0').at(0, 0, -.15), .004).turn(x=-.5).at(.29, .09, .12)]
@food('casero_pimientos_rellenos', ST2)
def _():
    def pep(c, hi, k):
        q = lambda p: np.arctan2(p[:, 2], p[:, 0]); sh = Cut(egg(.17, .19, .17, lambda p: mix(mix(c, hi, ss(-.1, .15, p[:, 1])*.5), '#6a2a1a', ss(.55, 1., fbm(p, 12, 3))*.4), gloss=.9, soft=.6).bump(lambda p: .02*(1-np.abs(cos(q(p)*2))), .03), box(.6, .3, .6, .002, hi).at(0, .22, 0), .01)
        rice = [egg(.022, .012, .012, ['#fff6dc', '#f8d980', '#fff0c0'][i % 3], gloss=.5, line=0).turn(y=i*1.7, z=.4*sin(i)).at(x, .1+.055*y, z) for i, (x, y, z, _) in enumerate(pile(40, .115, 3, 1.))]
        top = [ball(.02, ['#74b944', '#ffc12e', '#ef5a3a'][i % 3], gloss=.8).at(cos(i*2.1)*.07, .155, sin(i*2.1)*.07) for i in range(6)]; melt = egg(.125, .05, .125, lambda p: mix('#ffdf7a', '#e39a35', ss(.2, .9, fbm(p, 14, 3))), gloss=.7, soft=.7).bump(lambda p: .012*fbm(p, 12, 2), .02).at(0, .1, 0)
        return Many([sh, melt, *rice, *top]).big(k)
    dish = lathe([(0, 0), (.34, 0), (.4, .05), (.43, .17), (.41, .175), (.37, .07), (0, .045)], lambda p: mix('#4d8fc4', '#8fc6e8', ss(-.05, .08, p[:, 1])), e=.012, gloss=.85, wave=.03, n=2)
    return [dish, disk(.36, .05, .02, lambda p: mix('#e2502c', '#ff9a5a', ss(-.3, .7, fbm(p, 8, 3))), gloss=.8, soft=.7).at(0, .05, 0), pep('#ef3f33', '#ff8a5a', 1.05).at(-.18, .24, .02), pep('#ffc12e', '#ffe98a', .95).turn(z=-.1).at(.17, .23, .07), pep('#74b944', '#b8e57c', .85).at(.03, .24, -.2), *sprig(.8, -.17, .4, .06, .3, 2), *sprig(.7, .18, .39, .1, -.6, 2)]
@food('casero_crema_setas', ST2)
def _():
    b = bowl('#8a6a4c', '#f3dfba', wave=.012)
    sl = lambda k: Many([slab([(cos(a)*.1, sin(a)*.08) for a in np.linspace(0, pi, 14)], .022, .008, lambda p: mix('#fff3da', '#c98a52', ss(.052, .07, np.hypot(p[:, 0]*.8, p[:, 1]))), gloss=.5, soft=.6), box(.05, .09, .022, .008, '#fff3da', gloss=.4).at(0, -.035, 0)], .01).big(k)
    return [b, broth('#d9b98c', '#f3e0bd', swirl='#fffaf0'), sl(1.1).turn(x=-1.2, z=.3).at(-.12, .275, .06), sl(.95).turn(x=-1.2, z=-.5).at(.08, .275, .11), sl(.85).turn(x=-1.2, z=1.4).at(.02, .275, -.07), *[crouton(.065).turn(y=i*1.3, x=.3).at(x, .285, z) for i, (x, z) in enumerate(((.17, -.03), (.13, -.11), (.2, .05)))], *drops(12, .22, .262, '#5fae3f', .014, 5, (1, .3, .6)), *sprig(.6, -.06, .28, -.1, -.6, 2)]+face(b, .15, .075, 1.25, 'sleep')
@food('casero_estofado_invierno', ST2)
def _():
    pot_ = Many([lathe([(0, 0), (.27, 0), (.33, .05), (.35, .24), (.36, .255), (.33, .265), (.3, .24), (.29, .08), (0, .05)], lambda p: mix('#d84a3a', '#ff8a6a', ss(-.1, .14, p[:, 1])), e=.012, gloss=1.)]+[curve([(k*.33, .2, -.05), (k*.44, .21, -.04), (k*.44, .21, .04), (k*.33, .2, .05)], .025, '#d84a3a', gloss=1.) for k in (-1, 1)], .02); g = G(4)
    rom = lambda k: Many([lathe([(0, 0), (.055, 0), (0, .1)], '#a6d95a', e=.01)]+[ball(.022*(1-i/26), lambda p: mix('#9ed052', '#e4f7a8', ss(-.01, .02, p[:, 1])), gloss=.3).at(cos(i*2.4)*.06*(1-i/20)**.8, .1*i/18, sin(i*2.4)*.06*(1-i/20)**.8) for i in range(19)]).big(k)
    coin = lambda r: disk(r, .035, .01, lambda p: mix('#ff8a26', '#ffc26a', ss(r*.6, r*.2, polar(p)[0])), gloss=.8, soft=.8); pat = lambda s: box(s, s*.8, s, s*.25, lambda p: mix('#ffe08a', '#e3b04a', ss(.3, .9, fbm(p, 12))), gloss=.5, soft=.6)
    bits = [(rom(1.1), -.1, .1, 0), (rom(.95), .14, -.06, .6), (rom(.85), -.03, -.17, 2), (coin(.06).turn(x=-.6), .08, .15, .3), (coin(.055).turn(x=-.4), -.2, -.05, 1.4), (coin(.05).turn(x=.3), .21, .08, 2.), (pat(.09), .02, .02, .5), (pat(.08), -.15, .2, 1.2), (pat(.075), .11, -.19, .2)]
    return [pot_, broth('#a85a2c', '#d98a4a', .19, .3)]+[q.turn(y=a).at(x, .245, z) for q, x, z, a in bits]+[ball(.024, '#7cc653', gloss=.9).at(cos(i*2.4)*.23*np.sqrt((i+1)/9), .255, sin(i*2.4)*.23*np.sqrt((i+1)/9)) for i in range(8)]+[curve([(.2, .24, -.14), (.24, .38, -.2), (.25, .46, -.23)], [.008, .007, .005], '#6f9a48'), *[leaf(.05, .022, LEAFS[i % 3], up=.2).turn(y=i*2.2).at(.21+.006*i, .28+.03*i, -.155-.012*i) for i in range(6)]]+face(pot_, .13, .08, 1.35, 'happy')

# ---------- Primavera ----------
@find('blossom_twig', pitch=.1)
def _():
    br = lambda p: mix('#8a5a44', '#b98568', ss(-.2, .6, fbm(p*A(3, 1, 3), 8)))
    f = lambda x, y, z, k, a=0.: flower(['#ffc2d6', '#ffdbe6'][int(k*100) % 2], '#ff8fb0', .1*k).turn(x=pi/2-.25, y=a).at(x, y, z)
    return [curve([(-.34, -.32, 0), (-.12, -.1, .02), (.06, .1, 0), (.3, .3, .02)], [.035, .03, .024, .013], br, n=22), curve([(-.1, -.08, .02), (-.22, .1, .02), (-.24, .26, 0)], [.022, .017, .01], br), curve([(.06, .1, 0), (.24, .06, .03), (.34, -.04, .03)], [.02, .015, .009], br), f(-.23, .27, .05, 1.25), f(-.14, .04, .06, 1.01, .3), f(.06, .15, .06, 1.35), f(.28, .33, .04, 1.15), f(.33, .0, .06, 1.1, -.3), f(.16, .02, .07, .85), *[egg(.03, .042, .03, '#ff8fb0', gloss=.4).at(x, y, .03) for x, y in ((-.3, .13), (.18, .24), (.22, .14))], *[leaf(.13, .055, '#a5d86a', up=.15).turn(x=-.6, y=a).at(x, y, .02) for x, y, a in ((-.02, .0, 2.3), (.2, .25, -.9))]]
@find('snail', pitch=.2)
def _():
    sh = lambda p: mix(mix('#ffb25e', '#ffe2a8', ss(-.15, .2, p[:, 1])), '#d2703a', ss(.4, .85, sin(np.hypot(p[:, 0], p[:, 1])*58-np.arctan2(p[:, 1], p[:, 0]))))
    b = lambda p: mix('#f7dcae', '#fff3d6', ss(-.05, .1, p[:, 1])); body = Many([tube([(-.36, -.2, 0), (-.1, -.17, 0), (.2, -.18, 0)], [.03, .09, .1], b, gloss=.6, soft=.8), curve([(.18, -.18, 0), (.29, -.05, 0), (.3, .08, 0)], [.1, .085, .1], b, gloss=.6, soft=.8), *[tube([(.3, .12, s*.05), (.33+.02*s, .3, s*.09)], .017, b) for s in (-1, 1)]], .05)
    return [z.turn(y=-.35) for z in [body, *[ball(.03, '#fff3d6').at(.33+.02*s, .31, s*.09) for s in (-1, 1)], egg(.23, .22, .13, sh, gloss=.9, soft=.7).at(-.08, .05, 0), *[ball(.018, '#4a2a22', gloss=1.3).at(.385, .1, s*.045) for s in (-1, 1)], egg(.02, .013, .02, '#ff9f8a').at(.37, .055, .078)]]+[leaf(.3, .16, '#8cc65f', up=.05).turn(y=1.3).at(-.3, -.29, .05), *[egg(.02, .022, .02, '#bfe8ff', gloss=1.4, soft=1).at(x, -.245, z) for x, z in ((-.2, .12), (-.1, .16))]]
@find('tadpole', pitch=.14)
def _():
    w = S(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2])-.235-.02*sin((p[:, 1]+.2)*9), np.abs(p[:, 1]+.05)-.2)-.01, .36, lambda p: mix('#5cc3ea', '#c9f0ff', ss(-.2, .14, p[:, 1])), gloss=1, soft=1)
    t = lambda x, y, a, k: Many([egg(.075*k, .06*k, .055*k, '#3d4a5c', gloss=.9), curve([(-.05*k, 0, 0), (-.13*k, .03*k, 0), (-.2*k, -.02*k, 0), (-.26*k, .02*k, 0)], [.035*k, .025*k, .016*k, .006*k], '#4f6076', n=12), ball(.018*k, '#ffffff').at(.035*k, .02*k, .045*k), ball(.01*k, '#1f2433').at(.04*k, .02*k, .06*k)], .012).turn(z=a).at(x, y, .22)
    g = lathe([(0, -.3), (.24, -.3), (.27, -.26), (.25, .1), (.27, .2), (.255, .2), (0, .2)], '#eafaff', e=.012, glass=True)
    return [w, t(.05, .03, .15, 1.15), t(-.03, -.13, -.25, .9), t(.13, -.2, .5, .65), ring(.265, .017, '#eafaff', gloss=1).at(0, .2, 0), curve([(-.26, .2, 0), (-.22, .42, 0), (0, .5, 0), (.22, .42, 0), (.26, .2, 0)], .011, '#c98a52', n=22), egg(.09, .014, .07, '#7cc653', gloss=.5).at(-.08, .115, .08), egg(.05, .012, .045, '#94d468', gloss=.5).at(.1, .115, .03), flower('#ffe1ee', r=.05).at(-.08, .13, .09)]
@find('nest', pitch=.4)
def _():
    g = G(8); tw = [curve([(cos(a+t)*r*(1+.05*sin(t*5+i)), y+.03*sin(t*4+i), sin(a+t)*r*(1+.05*cos(t*4+i))) for t in np.linspace(0, 1.7, 6)], .014, ['#a87848', '#8a5c36', '#c79a5e', '#d9b57a'][i % 4], n=12) for i in range(46) for a, r, y in ((g.uniform(0, 6.3), .3+g.uniform(-.035, .05), g.uniform(-.12, .09)),)]
    eg = lambda x, z, a: egg(.085, .11, .085, lambda p: mix(mix('#9fe0ea', '#d8f7f8', ss(-.05, .1, p[:, 1])), '#5f8fa8', ss(.42, .6, fbm(p, 26, 2))), gloss=.7, soft=.6).turn(x=1.1, y=a).at(x, .04, z)
    return [lathe([(0, -.14), (.24, -.14), (.32, .0), (.31, .07), (.22, -.02), (0, -.06)], '#8a5c36', e=.02).bump(lambda p: .014*fbm(p*A(1, 4, 1), 10, 2), .02), *tw, eg(-.09, .06, .4), eg(.1, .07, -.4), eg(.0, -.09, 1.6), feather('#ffffff', '#ffe2b0', l=.3, w=.09)[0].at(.24, .16, .06), leaf(.16, .07, LEAFS[1], up=.2).turn(y=-1.).at(-.26, .06, .14)]
@find('tulip_bell', pitch=.16)
def _():
    pt = [egg(.13, .24, .035, lambda p: mix(mix('#ffd24a', '#ffef9a', ss(-.2, -.02, -p[:, 1])), '#ff6f5e', ss(-.16, .06, p[:, 1])), gloss=.8, soft=.9).turn(x=-.12).at(0, .14, .13).turn(y=i*pi/3) for i in range(6)]
    return [z.turn(z=-.14) for z in [Many(pt, .012), egg(.13, .1, .13, '#ffd24a').at(0, .0, 0), pole((0, -.42, 0), (0, -.05, 0), .024, '#7cc653'), leaf(.5, .12, '#6ab441', up=1.2, cup=.5).turn(y=1.35).at(0, -.42, 0), leaf(.42, .11, '#8fd05a', up=1.2, cup=.5).turn(y=-1.5).at(0, -.42, 0), ball(.055, metal('#ffd76a'), gloss=1.2).at(.0, -.13, .17), curve([(0, -.02, .15), (.0, -.08, .17)], .008, '#ffe9a8')]]+[star_(.04, .015, '#fff6c8').at(.3, .3, .1), star_(.025, .012, '#fff6c8').at(-.3, .22, .1)]
@find('rainbow_drop', pitch=.1)
def _():
    def c(p): k = ((p[:, 1]+.28)+.12*p[:, 0]+.035*sin(p[:, 0]*12))/.62; h = np.stack([np.clip(np.abs(((k*.86+o) % 1)*6-3)-1, 0, 1) for o in (0, 2/3, 1/3)], 1); return mix(h.astype(F), '#ffffff', np.full(len(p), .36))
    b = lathe([(x*1.25, y*1.12-.3) for x, y in dropform()], c, e=.004, gloss=1.4, soft=1); return [b]+face(b, -.08, .075, 1.35, 'happy')+[star_(.05, .02, '#ffffff', glow=.5).at(.27, .2, .1), star_(.035, .015, '#ffffff', glow=.5).at(-.28, .05, .1), star_(.028, .015, '#ffffff', glow=.5).at(-.18, .3, .05)]
# ---------- Verano ----------
@find('cicada', pitch=.55)
def _():
    b = Many([egg(.13, .11, .24, up('#5a7a3a', '#a8cf5e', -.1, .1), gloss=.8).bump(lambda p: .008*sin(p[:, 2]*60)*(p[:, 2] < .05)), egg(.15, .1, .1, '#7fae4a', gloss=.8).at(0, .01, .21)], .03); w = lambda s: egg(.12, .014, .3, lambda p: mix('#e9fbff', '#7aa8b8', ss(.4, .9, np.abs(sin(p[:, 2]*24+np.abs(p[:, 0])*20)))*.7), gloss=1.2, soft=1).turn(y=s*.42, z=-s*.2).at(s*.15, .08, -.14)
    return [z.turn(y=pi*.06, x=0) for z in [b, w(1), w(-1), *[ball(.05, '#e8533f', gloss=1.3).at(s*.135, .05, .25) for s in (-1, 1)], *[ball(.016, '#ffffff', glow=1).at(s*.13, .092, .275) for s in (-1, 1)], *[curve([(s*.1, -.04, z), (s*.24, .0, z+.03), (s*.29, -.1, z+.05)], .013, '#5a7a3a') for s in (-1, 1) for z in (.2, .08, -.03)], egg(.022, .012, .012, '#ff9f8a').at(0, .03, .31)]]
@find('sand_bottle', pitch=.12)
def _():
    lay = lambda p: (lambda k: np.array([C('#ffd98a'), C('#ff9f7a'), C('#ffe9c0'), C('#5fc3c0'), C('#ffc95c'), C('#f28f9a'), C('#fff3d6')], F)[k])(np.clip(((p[:, 1]+.2+.022*sin(p[:, 0]*17+p[:, 2]*9))/.052).astype(int), 0, 6))
    return [z.turn(z=-.1) for z in [disk(.2, .34, .04, lay, gloss=.1).at(0, -.35, 0), lathe([(0, -.38), (.21, -.38), (.235, -.33), (.235, .02), (.18, .12), (.09, .17), (.09, .27), (.0, .27)], '#eafaff', e=.012, glass=True), lathe([(0, 0), (.075, 0), (.09, .12), (0, .13)], wood('#c98f55'), e=.008).at(0, .23, 0), ring(.1, .014, '#4fb0c8', gloss=.4).at(0, .19, 0), star_(.07, .03, '#ff8a5a', 1.4, gloss=.4).at(.02, .02, .17), egg(.05, .03, .04, '#fff3ea', gloss=.8).at(-.09, .0, .12)]]
@find('straw_hat', pitch=.42)
def _():
    we = lambda p: mix(mix('#f3cf7a', '#d9a648', ss(-.2, .9, sin(np.hypot(p[:, 0], p[:, 2])*170)*.6+sin(np.arctan2(p[:, 2], p[:, 0])*46)*.4)), '#fff0b8', ss(.1, .3, p[:, 1])*.4)
    h = lathe(smooth([(0, .24), (.12, .235), (.19, .17), (.21, .03), (.27, -.02), (.42, -.03), (.44, -.05), (.42, -.06), (.2, -.04), (0, -.04)], 40), we, e=.008, gloss=.12, soft=.5).warp(lambda p: p-np.stack([p[:, 0]*0, .05*(p[:, 0]/.42)**2*np.sign(p[:, 0]*0+1), p[:, 0]*0], 1)*ss(.18, .4, np.hypot(p[:, 0], p[:, 2]))[:, None], 1.1)
    return [z.turn(z=.12, y=.2) for z in [h, ring(.215, .03, '#ef5a5f', h=.045, gloss=.3).at(0, .03, 0), flower('#ffffff', r=.1).turn(x=1.1).at(.1, .05, .225), flower('#ffb3c6', r=.075).turn(x=1.1, y=.5).at(.0, .05, .24), leaf(.12, .05, LEAFS[1], up=.1).turn(y=1.8, x=-.3).at(.15, .04, .2)]]
@find('lemonade', pitch=.2)
def _():
    g = lathe([(0, -.32), (.17, -.32), (.19, -.3), (.235, .22), (.22, .22), (0, .22)], '#f4fcff', e=.01, glass=True); liq = lathe([(0, -.29), (.165, -.29), (.215, .13), (0, .13)], lambda p: mix('#ffcf3a', '#fff29a', ss(-.2, .2, p[:, 1]+.08*fbm(p, 6))), e=.006, gloss=1, soft=1)
    sl = disk(.13, .03, .008, lambda p: (lambda q, a: mix(mix(mix('#fff3a0', '#ffe04a', ss(.0, .1, q)), '#fffbe0', ss(.009, .003, np.abs(((a*8/2/pi) % 1-.5)*q*.8))*ss(.1, .095, q)), '#ffc92e', ss(.108, .116, q)))(*polar(p)), gloss=.8, soft=.8)
    return [liq, g, *[box(.09, .09, .09, .015, '#eaf9ff', gloss=1.2, soft=1).turn(x=a, y=a*2).at(x, .13, z) for x, z, a in ((-.07, .08, .4), (.06, -.03, .9), (.03, .12, .2))], sl.turn(x=pi/2, y=.3).at(.22, .24, .02), pole((-.05, -.2, .02), (-.16, .46, -.05), .018, lambda p: mix('#ef5a5f', '#ffffff', ss(-.1, .1, sin(p[:, 1]*70+p[:, 0]*30)))), *[leaf(.11, .06, LEAFS[1], up=.25).turn(y=a).at(-.03, .17, .05) for a in (-.6, .6, 2.6)], *[ball(.012, '#ffffff', gloss=1.4).at(cos(a)*.21, y, sin(a)*.21) for a, y in ((1.2, -.1), (1.9, .05), (1.6, -.2), (.9, .02))]]
@find('sundial', pitch=.62)
def _():
    def c(p):
        q, a = polar(p); k = mix(mix('#e6d3b0', '#c9ab7e', ss(.0, .8, fbm(p, 9, 3))), '#8a6a4a', ss(.008, .003, np.abs(q-.3))); k = mix(k, '#7a5a3e', ss(.012, .005, np.abs(((a*12/2/pi) % 1-.5)*2*pi/12*q))*ss(.2, .21, q)*ss(.29, .285, q)); return mix(k, '#7fae5a', ss(.5, .7, fbm(p, 6, 3, 5.))*ss(.3, .36, q)*.8)
    return [disk(.4, .08, .025, c, gloss=.12).at(0, -.04, 0), disk(.44, .05, .02, '#b3956a', wave=.012, n=12).at(0, -.1, 0), slab([(-.03, 0), (.24, 0), (-.03, .25)], .03, .008, metal('#e8b64c'), gloss=1.2).turn(y=-pi/2+.3).at(0, .035, 0), flat_sun(.07).turn(x=-pi/2).at(-.13, .045, .1), *sprig(.7, .34, -.05, .2, .5, 2)]
def flat_sun(r): return Many([disk(r*.62, .02, .006, '#ffc12e', gloss=.7).turn(x=pi/2).at(0, 0, .01)]+[slab([(-r*.12, 0), (r*.12, 0), (0, r*.42)], .02, .005, '#ff9f2e', gloss=.6).at(0, r*.72, 0).turn(z=i*pi/4) for i in range(8)])
@find('sun_piece', pitch=.08)
def _():
    b = ball(.24, lambda p: mix(mix('#ffb22e', '#ffe97a', ss(-.2, .2, p[:, 1]+.12*fbm(p, 6, 3))), '#ff8a3a', ss(.4, .8, fbm(p, 9, 3, 2.))*.6), gloss=.9, soft=1, glow=.12); ry = lambda i: curve([(0, .27, 0), (.02*(-1)**i, .34, 0), (0, .4+.04*(i % 2), 0)], [.045, .032, .004], lambda p: mix('#ffc83a', '#ff8f3a', ss(-.04, .06, p[:, 1])), glow=.2, gloss=.5).turn(z=i*2*pi/11)
    return [b, *[ry(i) for i in range(11)]]+face(b, .0, .09, 1.55, 'happy')
# ---------- Otoño ----------
@find('chestnut', pitch=.3)
def _():
    n = lambda k: Many([Cut(egg(.17, .15, .13, lambda p: mix(mix('#7a3a1e', '#c4703a', ss(-.05, .16, p[:, 1]+.03*sin(p[:, 0]*50))), '#e8c79a', ss(-.07, -.1, p[:, 1])), gloss=1.2, soft=.5), box(.6, .2, .6, .01, '#e8c79a').at(0, -.21, 0), .02), lathe([(0, 0), (.03, 0), (0, .06)], '#e8c79a', e=.006).at(0, .14, 0)], .02).big(k)
    g = G(5); d = g.normal(size=(120, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; sp = [tube([v*.21, v*.29], [.012, .002], ['#b9c95a', '#d3dd7a', '#9aad42'][i % 3], line=0) for i, v in enumerate(d) if v[1] < .28]
    return [Cut(ball(.22, '#a8ba4c', gloss=.15), egg(.19, .2, .19, '#fff0cf').at(0, .13, 0), .01).at(-.12, .0, 0), *[s.at(-.12, .0, 0) for s in sp], n(.95).turn(z=.15).at(-.12, .1, .02), n(1.05).turn(z=-.3, y=.3).at(.24, -.08, .14)]
@find('maple_key', pitch=.12)
def _():
    w = lambda s: Many([leaf(.42, .19, lambda p: '#e8a04a', up=.0, cup=.1) if False else egg(.21, .08, .014, lambda p: mix(mix('#f3b45a', '#ffe3a4', ss(-.05, .07, p[:, 1])), '#b86a2c', ss(.6, .95, sin(p[:, 0]*50+p[:, 1]*60))*.6), gloss=.5, soft=1).at(.24, .02, 0), egg(.075, .065, .045, up('#8fae4a', '#c9d977', -.05, .05), gloss=.6)], .02).turn(z=.62).at(.03, -.08, 0)
    a = w(1); m = Many([w(1).parts[0], w(1).parts[1]], .02).turn(z=.62).at(.03, -.08, 0); return [a, m.turn(y=pi), curve([(0, -.08, 0), (0, -.2, .0), (.05, -.32, 0)], [.018, .013, .015], '#8a6a3a'), *[curve([(x, y, 0), (x+.06, y+.02, 0), (x+.09, y-.03, 0)], .008, '#ffe9b8', gloss=0, line=0) for x, y in ((-.42, -.12), (.34, -.16))]]
@find('corn_doll', pitch=.12)
def _():
    st = lambda p: mix(mix('#f2d583', '#d6a94c', .5+.5*sin(np.arctan2(p[:, 2], p[:, 0])*22)), '#fff0b8', ss(.0, .8, fbm(p, 6))*.4); hd = ball(.13, '#fbe7ae', gloss=.2, soft=.6).at(0, .2, 0)
    return [lathe(smooth([(0, -.4), (.24, -.4), (.2, -.2), (.08, .02), (.06, .1), (0, .1)]), st, e=.008, gloss=.1), hd, tube([(-.22, .02, .04), (0, .05, .0), (.22, .02, .04)], [.028, .036, .028], st), ring(.085, .02, '#ef5a5f', gloss=.3).at(0, .02, 0), bow('#ef5a5f', .8).at(0, .02, .1), Many([egg(.05, .1, .05, '#d9a04a', gloss=.2).at(s*.13, .14, .0) for s in (-1, 1)]+[egg(.14, .075, .13, '#d9a04a', gloss=.2).at(0, .27, -.02)], .04), *[flower(c, r=.045).turn(x=1.1).at(x, y, z) for c, x, y, z in (('#ff8a5a', -.08, .3, .1), ('#ffd84a', .0, .335, .09), ('#ef5a5f', .08, .3, .1))], *[box(.05, .012, .01, .003, '#c98a45').at(x, -.3, .235) for x in (-.09, 0, .09)]]+face(hd, .19, .045, .95)
@find('mini_pumpkin', pitch=.3)
def _():
    b = gourd(.27, ('#fff0d0', '#fffaf0', '#e3b878')); return [Many([b]+[q.big(.85) for q in gourd_top()])]+face(b, .16, .085, 1.5, 'open')+[leaf(.2, .13, '#e8772f', up=.05, wavy=.3).turn(y=1.2).at(.12, .0, .2), leaf(.17, .11, '#d9483b', up=.05, wavy=.3).turn(y=-1.3).at(-.13, .0, .22)]
@find('fox_scarf', pitch=.3)
def _():
    k = lambda p: mix(mix('#e8692f', '#ff9a55', ss(-.3, .8, sin(p[:, 0]*70)*sin(p[:, 1]*70)*.6+.4)), '#fff0d8', (sin(p[:, 0]*22+p[:, 1]*22) > .55)*1.); kn = lambda p: .004*sin(p[:, 0]*95)*sin(p[:, 1]*95)
    t = lambda pts, r=.075: curve(pts, r, k, n=20, gloss=.05, soft=.5).bump(kn, .01)
    return [ring(.24, .085, k, h=.095, gloss=.05, soft=.5).bump(kn, .01).turn(x=.15).at(0, .13, -.04), t([(.08, .08, .17), (.13, -.08, .22), (.1, -.27, .22)]), t([(-.02, .09, .19), (-.1, -.05, .24), (-.17, -.2, .22)], .07), egg(.075, .055, .06, '#e8692f', gloss=.05).at(.05, .1, .23), *[tube([(.1+x, -.3, .22), (.1+x*1.2, -.4, .22)], .012, '#fff0d8') for x in (-.05, -.02, .02, .05)], *[tube([(-.18+x, -.23, .22), (-.21+x*1.2, -.33, .22)], .012, '#fff0d8') for x in (-.045, -.015, .015, .045)]]
@find('harvest_moon', pitch=.05)
def _():
    cr = ((-.12, .16, .05), (.16, -.1, .06), (-.02, -.2, .04), (.17, .16, .035)); b = ball(.33, lambda p: mix(mix('#ff9f3a', '#ffd97a', ss(-.3, .3, p[:, 1]+.1*fbm(p, 5, 3))), '#e8792e', np.max([ss(r, r*.7, np.hypot(p[:, 0]-x, p[:, 1]-y)) for x, y, r in cr], 0)*(p[:, 2] > 0)*.55), gloss=.5, soft=1, glow=.08)
    return [b, *[cloud_(k, '#fff3e0', '#f0b890').at(x, y, z) for k, x, y, z in ((.62, -.24, -.24, .24), (.46, .26, -.17, .27))], *[star_(.03, .012, '#fff0b0', glow=.5).at(x, y, .1) for x, y in ((-.36, .22), (.37, .24), (.3, .35))]]+face(b, .02, .1, 1.6, 'sleep')
# ---------- Invierno ----------
@find('snowflake', pitch=.06)
def _(): f = flake(.36, .026, lambda p: mix('#8fd0ff', '#ffffff', ss(.05, .3, np.hypot(p[:, 0], p[:, 1]))), gloss=1.1, soft=1); return [f.turn(z=.1), star_(.035, .012, '#ffffff', glow=.6).at(.33, .3, .05), star_(.025, .012, '#ffffff', glow=.6).at(-.34, -.28, .05)]
@find('icicle', pitch=.08)
def _():
    ic = lambda x, l, r, z=0: lathe(smooth([(0, 0), (r*.12, .01), (r*.45, l*.4), (r, l), (0, l)]), lambda p: mix('#8fd3ff', '#f2fbff', ss(-l*.4, l*.5, p[:, 1]+.03*sin(p[:, 1]*60))), e=.003, gloss=1.4, soft=1).bump(lambda p: .006*sin(p[:, 1]*48), .01).at(x, .2-l, z)
    return [ic(-.24, .34, .065), ic(-.1, .56, .085, .03), ic(.06, .42, .075), ic(.19, .62, .08, .02), ic(.31, .28, .055), Many([egg(.13, .075, .11, snowy, gloss=.2, soft=.7).at(x, .25+.02*sin(i*2), 0) for i, x in enumerate(np.linspace(-.28, .3, 6))], .05), pole((-.42, .19, -.02), (.42, .19, -.02), .05)]
@find('mitten', pitch=.12)
def _():
    k = lambda p: .005*sin(p[:, 0]*85)*sin(p[:, 1]*85); c = lambda p: mix(mix('#ef5a5f', '#ff8f86', ss(-.2, .3, p[:, 1])), '#fff6ec', ss(.02, .008, np.abs(np.abs(p[:, 0])+np.abs(p[:, 1]-.0)-.1))*(p[:, 2] > 0))
    b = Many([egg(.18, .24, .1, c, gloss=.05, soft=.5).at(0, .1, 0), egg(.075, .13, .07, '#ef5a5f', gloss=.05, soft=.5).turn(z=-.75).at(.2, .02, 0), box(.27, .2, .17, .07, '#ef5a5f', gloss=.05).at(0, -.1, 0)], .05).bump(k, .01)
    return [z.turn(z=.16) for z in [b, Many([egg(.055, .055, .055, snowy, gloss=.05).at(cos(a)*.14, -.23, sin(a)*.09) for a in np.linspace(0, 2*pi, 13)[:-1]], .04).bump(lambda p: .012*fbm(p, 20, 2), .01), slab(heart(.055), .02, .008, '#fff6ec').at(0, .1, .1)]]
@find('snow_globe', pitch=.16)
def _():
    tr = [lathe(smooth([(0, 0), (.1*k, .0), (.04*k, .09*k), (0, .12*k)], 9), lambda p: mix('#3f8f5e', '#ffffff', ss(.0, .04, p[:, 1])), e=.004).at(0, y, 0) for k, y in ((1.1, -.09), (.9, -.02), (.65, .05))]
    hs = [box(.12, .1, .1, .01, '#ffb86a').at(.09, -.08, .05), slab([(-.085, 0), (.085, 0), (0, .08)], .13, .01, '#ffffff').at(.09, -.035, .05), box(.03, .05, .01, .003, '#8a4a2a').at(.09, -.1, .105)]
    return [disk(.235, .1, .03, wood('#a8643a'), gloss=.5).at(0, -.37, 0), ring(.215, .02, '#ffd76a', gloss=1.1).at(0, -.26, 0), Many([egg(.2, .07, .2, snowy, soft=.7).at(0, -.16, 0)]), *[q.at(-.07, 0, .02) for q in tr], *hs, ball(.27, '#e6f6ff', glass=True).at(0, .0, 0), *[ball(.012, '#ffffff', glow=.4, line=0).at(x, y, z) for x, y, z in ((-.15, .1, .1), (.05, .16, .12), (.14, .07, .1), (-.02, .06, .19), (-.12, -.02, .17), (.17, -.0, .13), (.08, .02, .2))], star_(.04, .014, '#ffd76a', gloss=1).at(0, -.32, .23)]
@find('ice_flower', pitch=.3)
def _():
    pt = lambda r, l, t, n, o: [egg(.06*r, l*.5, .02, lambda p: mix('#6fc0f5', '#f4fcff', ss(-l*.4, l*.4, p[:, 1])), gloss=1.4, soft=1).at(0, l*.5, 0).turn(x=t).turn(y=i*2*pi/n+o) for i in range(n)]
    return [z.at(0, .02, 0) for z in pt(1.5, .36, 1.05, 7, 0)+pt(1.25, .29, .6, 6, .4)+pt(.9, .2, .22, 5, .1)]+[ball(.055, '#fff3b0', glow=.5).at(0, .1, 0), pole((0, -.36, 0), (0, .02, 0), .02, '#9fd8d0'), leaf(.24, .1, '#9fe0d8', up=.4).turn(y=1.6).at(0, -.26, 0), leaf(.2, .09, '#c4f0ea', up=.4).turn(y=-1.4).at(0, -.18, 0)]
@find('aurora_jar', pitch=.14)
def _():
    au = [tube([(x*.165, -.13+.03*sin(x*5+j), .05*sin(x*4+1)+.09), (x*.165+.01, .06+.05*sin(x*6+2)-.0*j, .05*sin(x*4+1)+.09)], [.02, .006], (lambda p: mix(mix('#4ff0a8', '#58c8f8', ss(-.08, .02, p[:, 1])), '#d58af0', ss(.03, .11, p[:, 1]))), glow=.8, gloss=0, line=0) for j in (0,) for x in np.linspace(-1, 1, 19)]
    return jar_([Many(au, .012), *[star_(.018, .008, '#ffffff', glow=1).at(x, y, .12) for x, y in ((-.1, .1), (.07, .13), (.11, -.12), (-.05, -.15))]], '#7a6ad0')

# ---------- Para la escena ----------
@thing('set_snowman', pitch=.12)
def _():
    lump = lambda p: .012*fbm(p, 7, 3); head = ball(.19, snowy, gloss=.15, soft=.6).bump(lump, .02).at(0, .82, 0); sc = lambda p: mix('#ef5a5f', '#fff3e0', (sin(np.arctan2(p[:, 2], p[:, 0])*9) > .5)*1.)
    return [Many([ball(.33, snowy, gloss=.15, soft=.6).at(0, .28, 0), ball(.25, snowy, gloss=.15, soft=.6).at(0, .6, 0)], .04).bump(lump, .02), head, lathe([(0, 0), (.035, 0), (0, .2)], '#ff8a2e', e=.004, gloss=.4).turn(x=pi/2).at(0, .8, .17), *[ball(.036, '#4a3a42', gloss=.9).at(*p) for p in ((-.08, .87, .165), (.08, .87, .165), (0, .66, .24), (0, .55, .25), (0, .4, .31))], *[ball(.014, '#4a3a42').at(cos(a)*.085, .815+sin(a)*.075, .172) for a in np.linspace(pi+.45, 2*pi-.45, 6)], ring(.17, .045, sc, h=.05, gloss=.05).at(0, .7, 0), curve([(.1, .7, .16), (.15, .58, .24), (.14, .44, .27)], [.045, .045, .05], '#ef5a5f', gloss=.05), *[Many([curve([(s*.2, .62, 0), (s*.36, .7, .02), (s*.5, .8, .02)], [.018, .015, .009], '#7a5136'), curve([(s*.4, .73, .02), (s*.5, .72, .04)], [.012, .007], '#7a5136')]) for s in (-1, 1)], disk(.24, .03, .012, '#5c6fae', gloss=.3).turn(z=-.12).at(.02, .95, 0), lathe([(0, 0), (.15, 0), (.165, .19), (0, .2)], '#5c6fae', e=.012, gloss=.3).turn(z=-.12).at(.025, .97, 0), ring(.16, .022, '#ffd24a', gloss=.4).turn(z=-.12).at(.03, 1.01, 0)]
@thing('set_leaves', pitch=.3)
def _():
    g = G(12); cs = ['#ff8f3f', '#ef5a42', '#ffc94f', '#ffb04a', '#ff7a4a', '#f2d060']; out = [egg(.46, .17, .4, lambda p: mix('#f08a3a', '#ffbe55', ss(-.3, .7, fbm(p, 14, 3))), gloss=.05).bump(lambda p: .03*fbm(p, 12, 3), .03).at(0, .05, 0)]
    for i in range(88): q = np.sqrt((i+.5)/88); a = i*2.4; y = .05+.17*np.sqrt(max(0, 1-(q*.95)**2)); out.append(leaf(g.uniform(.17, .25), g.uniform(.12, .17), cs[i % 6], up=g.uniform(-.1, .25), cup=.15, wavy=.12, gloss=.15, soft=.8).turn(x=g.uniform(-.5, .2)).turn(y=g.uniform(0, 6.3)).at(cos(a)*q*.44, y, sin(a)*q*.38))
    return out
@thing('set_picnic', pitch=.5)
def _():
    cl = lambda p: np.where(((np.sin(p[:, 0]*22) > 0) & (np.sin(p[:, 2]*22) > 0))[:, None], C('#ef5a5f'), np.where(((np.sin(p[:, 0]*22) > 0) | (np.sin(p[:, 2]*22) > 0))[:, None], C('#ffa9a0'), C('#fff8ee')))
    b = THING['tool_basket'](); return [box(1.1, .022, .8, .008, cl, gloss=.05).bump(lambda p: .006*sin(p[:, 0]*13)*cos(p[:, 2]*11), .01).turn(y=.1).at(0, .012, 0)]+snack()
def snack():
    """Lo que va encima del mantel."""
    b = THING['tool_basket'](); return [Many(list(flat(b))).big(.62).at(-.3, .03, -.17), plate('#fffaf0', '#7fb7d8', .15).at(.16, .024, .08), strawberry(.07).at(.12, .1, .08), strawberry(.06).turn(z=.7).at(.22, .09, .11), Many([lathe([(0, 0), (.05, 0), (.065, .11), (0, .11)], '#ffc94a', e=.006, gloss=.7)]).at(.34, .024, -.16), box(.13, .04, .1, .012, baked(), gloss=.1).at(-.02, .055, .24), box(.13, .02, .1, .008, '#ef5a4a').at(-.02, .084, .24), box(.13, .04, .1, .012, baked(), gloss=.1).at(-.02, .11, .24)]
@thing('kit_snack')
def _(): return snack()
@thing('tool_kite', pitch=.1)
def _():
    q = [(0, .34), (.24, .08), (0, -.36), (-.24, .08)]; c = lambda p: np.where((p[:, 0]*(p[:, 1]-.08) > 0)[:, None], C('#ff8a5a'), np.where((p[:, 0] > 0)[:, None], C('#ffd24a'), C('#5fc3e8')))
    kt = Many([slab(q, .02, .006, c, gloss=.2, soft=.9), tube([(0, .34, .014), (0, -.36, .014)], .009, '#a8703a'), tube([(-.24, .08, .014), (.24, .08, .014)], .009, '#a8703a')]); tl = curve([(0, -.36, 0), (.08, -.5, 0), (-.04, -.64, 0), (.06, -.78, 0)], .008, '#fff3e0', n=18)
    return [kt, tl, *[Many([egg(.045, .02, .01, c_).at(s*.04, 0, 0) for s in (-1, 1)]).at(x, y, 0) for c_, x, y in (('#ef5a5f', .075, -.5), ('#7cc653', -.035, -.64), ('#5fc3e8', .05, -.77))]]

# ---------- Signos del tiempo y de las estaciones ----------
def sun_(r=.2, mood='happy'):
    b = ball(r, lambda p: mix('#ffb82e', '#ffe67a', ss(-r, r, p[:, 1])), gloss=.7, soft=.8); return [b, *[egg(r*.17, r*.27, r*.12, '#ffc83a', gloss=.4).at(0, r*1.5, -.02).turn(z=i*2*pi/9) for i in range(9)]]+face(b, 0, .07*r/.2, 1.25*r/.2, mood)
@thing('sky_sunny', pitch=.05)
def _(): return sun_(.24)
@thing('sky_night', pitch=.05)
def _():
    a = np.linspace(.62, 2*pi-.62, 30); b = np.linspace(2*pi-1.12, 1.12, 26); m = slab([(cos(q)*.3, sin(q)*.3) for q in a]+[(cos(q)*.225+.145, sin(q)*.225) for q in b], .17, .06, lambda p: mix('#ffc94a', '#fff3b0', ss(-.25, .3, p[:, 1])), gloss=.7, soft=.9)
    return [m.turn(z=.35)]+face(m.turn(z=.35), .02, .035, .85, 'sleep', x=-.19)+[star_(.085, .03, '#fff0a0', gloss=.6).at(.13, .06, .05), star_(.05, .02, '#fff0a0', gloss=.6).at(.27, .22, .05), star_(.035, .015, '#fff0a0', gloss=.6).at(.24, -.12, .05)]
@thing('sky_cloudy', pitch=.08)
def _(): c = cloud_(1.); return [Many([q for q in sun_(.15)[:10]]).at(.17, .17, -.2), c]+face(c, .02, .06, 1.2)
@thing('sky_rain', pitch=.12)
def _(): return THING['ui_rain']()
@thing('sky_fog', pitch=.08)
def _(): c = cloud_(.95, '#f4f7fb', '#b8c6d8').at(0, .1, 0); return [c, *[tube([(x-l, y, .05), (x+l, y, .05)], .03, lambda p: mix('#ffffff', '#c3d2e4', ss(.0, -.03, p[:, 1])), gloss=.2, soft=.8) for x, y, l in ((-.05, -.1, .26), (.06, -.2, .24), (-.07, -.3, .17))]]+face(c, .12, .06, 1.1, 'sleep')
@thing('sky_wind', pitch=.05)
def _():
    sw = lambda y, l, r, s=1: curve([(-.34, y, 0), (-.05, y, 0), (l, y, 0)]+[(l+r*sin(a), y+s*(r-r*cos(a)), 0) for a in np.linspace(.6, 4.6, 7)], [.022]+[.034]*7+[.018], lambda p: mix('#8fcbe8', '#f0fbff', ss(-.05, .05, p[:, 1])), n=44, gloss=.7, soft=.7)
    return [sw(.06, .12, .1), sw(-.06, .24, .075, -1), sw(-.17, .02, .07, -1), leaf(.17, .09, '#8cc65f', up=.2).turn(x=-.9, y=.8).at(-.22, .2, .04), leaf(.13, .07, '#ef9a4a', up=.2).turn(x=-.9, y=-.9).at(.24, .26, .04)]
@thing('sky_snow', pitch=.1)
def _(): c = cloud_(1.).at(0, .08, 0); return [c, flake(.085, .012, '#8fd0ff', gloss=.8).at(-.17, -.17, .03), flake(.1, .013, '#7cc4fa', gloss=.8).at(.03, -.25, .03), flake(.075, .011, '#8fd0ff', gloss=.8).at(.2, -.15, .03)]+face(c, .1, .06, 1.2)
@thing('sky_rainbow', pitch=.05)
def _(): return [Cut(ring(.3-.05*i, .027, c, gloss=.5, soft=.7).turn(x=pi/2), box(2, 1, 1, .001, c).at(0, -.56, 0), .004) for i, c in enumerate(('#ff6f6a', '#ffb347', '#ffe45c', '#7ed06a', '#5fb8f0'))]+[cloud_(.62).at(x, -.1, .08) for x in (-.23, .23)]
@thing('season_spring', pitch=.12)
def _(): return THING['find_blossom_twig']()
@thing('season_summer', pitch=.05)
def _(): return sun_(.23)[:-6]+[Many([curve([(k*.02, .03, .24), (k*.09, .05, .24), (k*.15, .05, .22)], .012, '#4a2a22'), egg(.06, .042, .02, '#4a2a3a', gloss=1.4).at(k*.08, .02, .235)]) for k in (-1, 1)]+[curve([(-.05, -.09, .22), (0, -.115, .225), (.05, -.09, .22)], .009, '#8a3a2a')]
@thing('season_autumn', pitch=.1)
def _():
    ang = np.linspace(0, 2*pi, 220, endpoint=False); r = .14+.15*np.maximum.reduce([np.exp(-((((ang-a+pi) % (2*pi))-pi)/w)**2)*k for a, k, w in ((pi/2, 1.15, .26), (pi/2+1.0, 1., .24), (pi/2-1.0, 1., .24), (pi/2+2.0, .72, .24), (pi/2-2.0, .72, .24))])+.012*np.abs(sin(ang*9))
    lf = slab([(cos(a)*q, sin(a)*q) for a, q in zip(ang, r)][::3], .035, .012, lambda p: mix(mix('#e8602f', '#ffb347', ss(.3, .0, np.hypot(p[:, 0], p[:, 1]+.05))), '#ffe0a0', np.max([ss(.01, .004, np.abs(p[:, 0]*sin(t)-p[:, 1]*cos(t)))*((p[:, 0]*cos(t)+p[:, 1]*sin(t)) > 0) for t in (pi/2, pi/2+1, pi/2-1, pi/2+2, pi/2-2)], 0)*.8), gloss=.4, soft=.8); return [z.turn(z=-.3) for z in [lf, curve([(0, -.1, 0), (.01, -.26, 0), (.05, -.36, 0)], [.018, .014, .018], '#a8542c')]]
@thing('season_winter', pitch=.06)
def _(): return THING['find_snowflake']()

# Sobres de los cultivos de temporada
for k_, (c_, f_) in {'artichoke': ('#9ccf8a', 'huerto_alcachofa'), 'pepper': ('#ff8a66', 'huerto_pimiento'), 'mushroom': ('#d9b08c', 'huerto_seta'), 'romanesco': ('#c3e06a', 'huerto_romanesco')}.items(): thing('packet_'+k_, pitch=.08)(lambda c=c_, f=f_: packet(c, FOOD[f]()))
