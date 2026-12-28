"""Los cuarenta y ocho hallazgos de la colección (`find_*`)."""
from things import *
def find(name, **v): return thing('find_'+name, **v)
def up(a, b, lo=-.2, hi=.2): return lambda p: mix(a, b, ss(lo, hi, p[:, 1]))
def pearl_(p, c='#fff6ee'): return mix(mix(c, '#ffc9dc', ss(-.1, .9, sin(p[:, 0]*9+p[:, 1]*5))*.55), '#b9e4ff', ss(.2, .95, sin(p[:, 1]*11-p[:, 0]*4))*.45)
def crystal(h, r, c, hi='#ffffff', n=6):
    """Prisma de seis caras con punta."""
    a = np.arange(n)*2*pi/n; k = np.stack([cos(a), a*0, sin(a)], 1).astype(F)
    def d(p):
        s = (p@k.T).max(1)-r; q = p.copy(); tip = ((q@k.T).max(1)*.62+(q[:, 1]-h)*.78); return np.maximum(np.maximum(s, tip), -q[:, 1]-.02)-.006
    return S(d, h+r, lambda p: mix(mix(c, hi, ss(-.05, h, p[:, 1])*.75), hi, ss(.5, .95, sin(np.arctan2(p[:, 2], p[:, 0])*3+.6))*.35), gloss=1.1, soft=1)
def rock(r, c, dark, seed=0, b=.16): return egg(r*1.12, r*.82, r, lambda p: mix(dark, c, ss(-r*.6, r*.7, p[:, 1]+.05*fbm(p, 12, 3, seed))), gloss=.12).bump(lambda p: r*b*fbm(p, 7, 3, seed), r*b)
def wing(l, w, c, spots=(), edge='#7a3d2a'):
    def col(p):
        q = np.hypot(p[:, 0]/(l*.5), p[:, 1]/(w*.5)); k = mix(mix(mix(c, '#ffffff', .55), c, ss(.05, .7, q)), edge, ss(.8, .92, q))
        for x, y, r, s in spots: k = mix(k, s, ss(r, r*.75, np.hypot(p[:, 0]+l*.5-x, p[:, 1]-y)))
        return k
    return egg(l*.5, w*.5, .022, col, gloss=.45, soft=.9).at(l*.5, 0, 0)
def butterfly(c, c2, edge, dot, big=1.):
    q = [w.turn(z=t if s > 0 else pi-t).turn(y=-.22*s).at(s*.02, y, 0) for s in (-1, 1) for w, t, y in ((wing(.42*big, .3*big, c, ((.32*big, .03*s, .036, dot), (.25*big, .085*s, .02, dot), (.24*big, -.07*s, .018, dot)), edge), .6, .05), (wing(.31*big, .25*big, c2, ((.2*big, 0, .045, dot),), edge), -.62, -.02))]
    body = Many([egg(.036, .15, .036, up('#5a3a2c', '#9a6a48', -.15, .15), gloss=.5), ball(.052, '#8a5a3e', gloss=.5).at(0, .17, .01)], .02)
    return [z.turn(z=.12) for z in q+[body, *[curve([(s*.02, .2, .01), (s*.06, .29, .02), (s*.12, .33, .02)], .009, '#5a3a2c') for s in (-1, 1)], *[ball(.018, '#5a3a2c').at(s*.12, .335, .02) for s in (-1, 1)]]+face(body, .172, .02, .62)]
def feather(c, tip, bar=None, l=.74, w=.21, down='#fffaf0'):
    def col(p):
        k = mix(mix(down, c, ss(-l*.34, -l*.12, p[:, 1])), tip, ss(l*.16, l*.36, p[:, 1])); k = mix(k, mix(k, '#5a3a2c', .5), ss(.86, 1, sin((p[:, 1]-np.abs(p[:, 0])*.9)*70))*.35)
        if bar: k = mix(k, bar, ss(.25, .5, sin((p[:, 1]-np.abs(p[:, 0])*.7)*30))*ss(-l*.2, -l*.05, p[:, 1]))
        return k
    def d(p):
        x, y = p[:, 0]-.12*(p[:, 1]**2), p[:, 1]; t = np.clip((y+l*.36)/(l*.84), 0, 1); half = w*.5*np.clip(sin(pi*t**.62), 0, 1)**.6; half = half*(1-.16*ss(.75, 1, sin((y-np.abs(x)*.8)*38)))
        return np.maximum(np.maximum(np.abs(x)-half, np.abs(p[:, 2]+x*x*1.6)-.016), np.maximum(-l*.36-y, y-l*.48))*.6
    return [z.turn(z=-.55) for z in [S(d, l*.55, col, gloss=.2, soft=.8), curve([(.02, -l*.6, .012), (.0, -l*.2, .02), (.015, l*.2, .018), (.05, l*.42, .01)], [.013, .012, .008, .004], '#fff1d8', n=20)]]
def book(petals):
    """Flor prensada: cartulina con cinta y su flor encima."""
    paper = box(.52, .66, .03, .013, lambda p: mix(mix('#fff6e2', '#f2dcb4', ss(.3, .9, fbm(p, 6, 3))), '#d9b27c', ss(.022, .014, np.abs(np.minimum(.26-np.abs(p[:, 0]), .33-np.abs(p[:, 1]))-.035))*.8), gloss=.1)
    tape = [box(.17, .06, .012, .003, lambda p, c=c: mix(c, '#ffffff', ss(.2, .5, sin(p[:, 0]*70))*.35), gloss=.2).turn(z=a).at(x, y, .022) for x, y, a, c in ((-.2, .29, .7, '#ff9f8a'), (.2, .29, -.7, '#7cc6a0'))]
    return [z.turn(z=.1) for z in [paper, *tape, *petals]]
def stalk(pts, r=.011, c='#6fa046'): return curve([(x, y, .026) for x, y in pts], r, c, n=16)
def flat_leaf(x, y, a, l=.14, w=.065, c='#7fb356'): return leaf(l, w, c, up=.02, cup=.1).turn(x=pi/2, z=a).at(x, y, .03)
def jar_(inside, lid='#d9a05c'): return [S(lambda p: np.hypot(np.maximum(np.hypot(p[:, 0], p[:, 2])-.17, 0), np.maximum(np.abs(p[:, 1])-.17, 0))-.045, .3, '#d8f1ff', glass=True), *inside, disk(.15, .09, .02, wood(lid), gloss=.3).at(0, .255, 0), ring(.165, .016, '#ef6a5c', gloss=.5).at(0, .2, 0)]

# ---------- La orilla ----------
@find('shell_fan', pitch=.2)
def _():
    a = lambda p: np.arctan2(p[:, 0], p[:, 1]+.26); r = lambda p: np.hypot(p[:, 0], p[:, 1]+.26)
    f = S(lambda p: np.maximum(np.maximum(r(p)-.5-.022*np.abs(cos(a(p)*8)), np.abs(a(p))*r(p)-.98*r(p)*.98), np.abs(p[:, 2]-.12*ss(0, .5, r(p))*(1-(a(p)/1.1)**2)-.02*cos(a(p)*16)*ss(.05, .3, r(p)))-.03)*.6, .5, lambda p: mix(mix('#ff9c86', '#ffe1cf', ss(.1, .5, r(p))), '#f47a72', ss(.5, .95, sin(r(p)*42))*.4), gloss=.8, soft=.8)
    return [f, *[egg(.09, .05, .04, '#ffb29c', gloss=.8).turn(z=s*.4).at(s*.09, -.25, .02) for s in (-1, 1)]]+face(f, -.04, .08, 1.4)
@find('shell_spiral', pitch=.2)
def _():
    c = lambda p: mix(mix('#f7c88c', '#fff3dc', ss(-.1, .12, p[:, 1])), '#d9854e', ss(.4, .9, sin(p[:, 0]*46+p[:, 1]*8))*.55); T = np.linspace(0, 1, 15)
    parts = [ball(.2*(1-t)**1.05+.012, c, gloss=.9, soft=.8).at(-.17+.52*t, .02+.09*cos(t*24)*(1-t)*.5, .09*sin(t*24)*(1-t)*.5) for t in T]
    b = Cut(Many(parts, .035), egg(.075, .14, .1, '#ff9f8a', gloss=.9).turn(z=.35).at(-.2, -.06, .17), .03); return [b.turn(z=.55)]
@find('starfish', pitch=.55)
def _():
    b = star_(.38, .15, lambda p: mix(mix('#ff7a4f', '#ffbf7a', ss(.28, .0, np.hypot(p[:, 0], p[:, 1]))), '#ffe6b8', ss(.014, .009, np.hypot((p[:, 0]*15 % 1-.5)/15, (p[:, 1]*15 % 1-.5)/15))*.9), 1.5, gloss=.4, soft=.9); return [z.turn(z=.15) for z in [b]+face(b, .0, .08, 1.5, 'happy')]
@find('seaglass', pitch=.3)
def _(): return [egg(a, b, d, lambda p, c=c: mix(c, '#ffffff', ss(-.1, .14, p[:, 1])*.55), gloss=.35, soft=1).bump(lambda p: .014*fbm(p, 8, 2, 4), .014).turn(z=z).at(x, y, w) for a, b, d, c, z, x, y, w in ((.19, .13, .12, '#4fc3a8', .3, -.13, .12, 0), (.15, .12, .1, '#5fb0ea', -.4, .16, .1, .06), (.12, .09, .08, '#a8dc7a', .1, .03, .26, -.03), (.08, .06, .06, '#ffb07c', .5, -.02, .05, .16))]
@find('seahorse', pitch=.08)
def _():
    c = lambda p: mix(mix('#ff9a4a', '#ffd98a', ss(.02, .09, p[:, 0]+.12*sin(p[:, 1]*3))), '#ee7a35', ss(.5, .9, sin(p[:, 1]*62))*.45)
    b = Many([curve([(-.02, .24, 0), (-.05, .1, 0), (.03, -.06, 0), (.0, -.22, 0), (-.09, -.33, 0), (-.18, -.27, 0), (-.13, -.2, 0), (-.095, -.26, 0)], [.09, .115, .125, .085, .05, .036, .026, .016], c, n=40, gloss=.6, soft=.8), ball(.115, c, gloss=.6, soft=.8).at(.02, .3, 0), tube([(.1, .28, 0), (.25, .235, 0)], .038, c, gloss=.6)], .05)
    return [b, *[ball(.026, '#ffd35c', gloss=.6).at(.02+x, .42+y, 0) for x, y in ((-.06, 0), (0, .025), (.055, .0))], *[ball(.02, '#ffd35c').at(-.15-.02*sin(i), .2-.09*i, 0) for i in range(4)], egg(.07, .1, .02, '#ffc46a', gloss=.4, soft=1).at(-.15, .02, 0), ball(.028, '#4a2a22', gloss=1.4).at(.055, .325, .1), ball(.009, '#ffffff', glow=1).at(.047, .337, .128), egg(.03, .02, .01, '#ff8f7a').at(.02, .27, .108)]
@find('pearl', pitch=.35)
def _():
    sh = lambda k: Cut(egg(.36, .1, .29, lambda p: mix(mix('#7f8fd0', '#c8b8f0', ss(-.1, .1, p[:, 1]*k)), '#5b66ae', ss(.4, .9, sin(np.hypot(p[:, 0], p[:, 2]+.3)*50))*.5), gloss=.5), egg(.32, .085, .25, lambda p: pearl_(p, '#ffe9f2'), gloss=1).at(0, .075, .0), .02)
    pr = ball(.125, pearl_, gloss=1.3, soft=1).at(0, .1, .05); return [sh(1), egg(.35, .28, .06, lambda p: mix(pearl_(p, '#ffe3ee'), '#8a92d6', ss(.86, .97, np.hypot(p[:, 0]/.35, p[:, 1]/.28))), gloss=1).turn(x=-.25).at(0, .27, -.24), egg(.24, .05, .17, '#ff9fb4', gloss=.7).at(0, .04, .02), pr]+face(pr, .095, .045, 1.05, 'sleep')+[star_(.045, .02, '#fff6c8', soft=.9).at(.24, .32, .1)]
# ---------- Alas ----------
find('butterfly_lemon', pitch=.05)(lambda: butterfly('#ffd23f', '#ffb52e', '#e07b2a', '#fff6d8'))
find('butterfly_blue', pitch=.05)(lambda: butterfly('#4fa8f0', '#7f8cf5', '#2f3f8f', '#dff4ff', 1.05))
@find('ladybird', pitch=.42)
def _():
    sp = ((-.14, .13), (.14, .13), (-.2, -.06), (.2, -.06), (-.09, -.16), (.09, -.16)); b = Cut(egg(.32, .22, .28, lambda p: (lambda k: k)(np.where((np.min([np.hypot(p[:, 0]-x, p[:, 2]+z) for x, z in sp], 0) < .055)[:, None], C('#4a2a2a'), mix(mix('#e23a35', '#ff8a6a', ss(0, .22, p[:, 1])), '#4a2a2a', ss(.012, .006, np.abs(p[:, 0]))))), gloss=1.1, soft=.6), box(2, .4, 2, .0, '#5a3a34').at(0, -.2, 0), .02)
    h = egg(.17, .13, .13, '#5a3a3a', gloss=.6).at(0, .08, .27); return [z.turn(y=-.4) for z in [b, h, *[curve([(s*.05, .18, .3), (s*.09, .28, .34), (s*.15, .3, .36)], .012, '#5a3a3a') for s in (-1, 1)], *[ball(.024, '#5a3a3a').at(s*.15, .3, .36) for s in (-1, 1)], *[egg(.05, .02, .03, '#5a3a3a').at(s*.27, .0, z) for s in (-1, 1) for z in (-.1, .1)]]+face(h, .09, .055, 1.05, 'happy', ink='#fff6e8')]
@find('bee', pitch=.16)
def _():
    b = egg(.26, .21, .2, lambda p: mix(mix('#ffb52e', '#ffe07a', ss(-.1, .2, p[:, 1])), '#5a3a2c', ss(-.2, .25, sin(p[:, 0]*24+1.2))*(p[:, 0] < .12)), gloss=.4, soft=.8)
    w = [egg(.1, .17, .02, lambda p: mix('#cfeeff', '#ffffff', ss(-.1, .1, p[:, 1])), gloss=1, soft=1).turn(z=a, y=.2).at(x, .27, z) for a, x, z in ((.45, -.12, .02), (-.15, .02, -.05))]; return [z.turn(y=-.35, z=.1) for z in [b, *w, slab([(-.03, -.03), (.0, .07), (.03, -.03)], .04, .01, '#5a3a2c').turn(z=1.55).at(-.28, 0, 0), *[curve([(x, .17, .06), (x+.05, .28, .08), (x+.11, .3, .09)], .01, '#5a3a2c') for x in (.12, .19)]]+face(b, .02, .06, 1.35, 'happy', x=.14)]
@find('dragonfly', pitch=.1)
def _():
    b = Many([curve([(0, .12, 0), (.0, -.1, 0), (.03, -.36, 0)], [.05, .034, .022], lambda p: mix('#2fa89a', '#8fe8c8', ss(.1, .9, sin(p[:, 1]*52))), gloss=1), egg(.075, .09, .07, '#3fbfae', gloss=1).at(0, .15, 0), ball(.09, '#5fd6c0', gloss=1).at(0, .28, .01)], .03)
    W = [egg(.2, .055, .012, lambda p, k=k: mix(mix('#bfeaff', '#ffffff', ss(.1, .9, noise(p, 24))), '#6fc0e0', ss(.8, .95, np.hypot(p[:, 0]/.2, p[:, 1]/.055))), gloss=1.2, soft=1).turn(z=s*a).at(s*.23, y, -.01) for k, (s, a, y) in enumerate((s, a, y) for s in (-1, 1) for a, y in ((.3, .22), (-.16, .09)))]
    return [z.turn(z=.35) for z in [b, *W, *[ball(.045, '#ff7a6a', gloss=1.3).at(s*.065, .315, .05) for s in (-1, 1)]]+face(b, .265, .02, .7)]
@find('moth_moon', pitch=.05)
def _():
    q = butterfly('#c9f0d8', '#a8e0d0', '#7f6fc8', '#ffe08a', 1.08); tail = [curve([(s*.12, -.16, 0), (s*.17, -.33, 0), (s*.1, -.44, .01)], [.04, .026, .012], '#a8e0d0', soft=1, n=18) for s in (-1, 1)]
    return tail+q+[slab([(.09*cos(a), .09*sin(a)) for a in np.linspace(.9, 2*pi-.9, 18)]+[(.055*cos(a)+.035, .055*sin(a)) for a in np.linspace(2*pi-1.2, 1.2, 14)], .03, .01, '#fff0b0', soft=1, glow=.5).at(.33, .3, .03), star_(.035, .02, '#fff6c8', glow=.5).at(-.35, .28, .02)]
# ---------- Plumas ----------
find('feather_sparrow', pitch=.1)(lambda: feather('#c99a68', '#7f5236'))
find('feather_robin', pitch=.1)(lambda: feather('#ff8a5a', '#d9482f'))
find('feather_jay', pitch=.1)(lambda: feather('#5fb0f5', '#2f5fbf', '#27428f'))
find('feather_owl', pitch=.1)(lambda: feather('#f3e2c4', '#a8764a', '#a06a44', .8, .27))
@find('feather_gold', pitch=.1)
def _(): return feather('#ffcf3f', '#ff9a2e', None, .8, .25, '#fff3b8')+[star_(r, .02, '#fff6c8', glow=.6).at(x, y, .08) for x, y, r in ((-.24, .24, .05), (.28, -.16, .04), (-.02, .38, .032))]
@find('eggshell', pitch=.3)
def _():
    c = lambda p: mix(mix('#8fd6e0', '#d8f6f4', ss(-.15, .15, p[:, 1])), '#8a6a52', ss(.35, .5, noise(p, 22))*ss(.1, .5, noise(p, 9)+.3)); z_ = lambda p: .035*np.abs((np.arctan2(p[:, 2], p[:, 0])*2.4) % 1-.5)*2
    sh = lambda top: S(lambda p: np.maximum(np.abs(length(p*A(1, .82, 1))-.2)-.014, ((p[:, 1]-.03-z_(p)) if not top else (.05+z_(p)-p[:, 1])))*.7, .27, c, gloss=.4, soft=.8); return [sh(False).at(-.06, .16, 0), sh(True).turn(z=-1.9).at(.27, .18, .06), egg(.12, .05, .12, '#fff3dc').at(-.06, .02, 0)]
# ---------- Piedras ----------
@find('stone_heart', pitch=.2)
def _(): b = slab(heart(.3), .22, .09, lambda p: mix(mix('#8f93a8', '#d3d6e4', ss(-.2, .3, p[:, 1]+.06*fbm(p, 8))), '#f7f3ee', ss(.02, .008, np.abs(p[:, 0]*.6+p[:, 1]-.12+.03*sin(p[:, 0]*14)))), gloss=.25).bump(lambda p: .012*fbm(p, 9, 3), .012); return [b]+face(b, -.0, .08, 1.45, 'sleep')
@find('fossil', pitch=.25)
def _():
    T = np.linspace(0, 1, 46); a = -T*4.6*pi+.5; r = .235*(1-T)**.8+.012; c = lambda p: mix(mix('#b9764a', '#f0c48c', ss(.06, .16, p[:, 2])), '#7a4a30', ss(.55, .95, sin(np.arctan2(p[:, 1], p[:, 0])*20))*.55)
    b = egg(.37, .34, .1, up('#a99a94', '#e2d8cc', -.3, .3), gloss=.12).bump(lambda p: .016*fbm(p, 7, 3, 3), .016); return [z.turn(z=.2, y=.2) for z in [b, curve(list(zip(r*cos(a), r*sin(a), T*.03+.085)), list(.058*(1-T)**.7+.012), c, n=90, gloss=.4, soft=.5)]]
@find('shard', pitch=.2)
def _():
    P = [(-.33, .2), (-.36, -.02), (-.24, -.08), (-.17, -.24), (-.03, -.2), (.08, -.32), (.2, -.17), (.31, -.13), (.35, .2), (.17, .27), (0, .29), (-.17, .27)]; rim = lambda p: p[:, 1]+.45*p[:, 0]**2
    b = slab(P, .075, .014, lambda p: mix(mix('#fff8ec', '#ffe2c0', ss(.1, -.3, p[:, 1])), '#3f7fcf', np.clip(ss(.03, .022, np.abs(rim(p)-.235))+ss(.012, .006, np.abs(rim(p)-.175)), 0, 1)), gloss=1)
    return [z.turn(z=-.1, y=.22) for z in [b, *[egg(.038, .062, .012, '#3f7fcf', gloss=.9).at(0, .055, 0).turn(z=i*2*pi/5).at(0, 0, .04) for i in range(5)], ball(.03, '#ffb52e', gloss=.9).at(0, 0, .048), *[leaf(.15, .06, '#5f9fe0', up=0, cup=0).turn(x=pi/2, z=a).at(x, y, .038) for x, y, a in ((.09, .02, -1.3), (-.09, .02, 1.3))]]]
@find('quartz', pitch=.2)
def _(): return [rock(.22, '#b8a6b8', '#7a6a80', 1).at(0, .02, 0)]+[crystal(h, r, '#ff9fc4').turn(z=a, x=b).at(x, .06, z) for h, r, a, b, x, z in ((.42, .1, .05, 0, 0, -.02), (.3, .075, .55, .1, -.11, .03), (.32, .07, -.5, .1, .12, .02), (.18, .055, .25, .5, -.04, .13), (.16, .05, -.35, .5, .08, .13))]
@find('amber', pitch=.22)
def _():
    bug = Many([egg(.06, .04, .035, '#6b3a1e'), ball(.034, '#6b3a1e').at(.075, .02, 0), *[tube([(x, -.0, .02), (x+.02*s, -.07*1, .04)], .008, '#6b3a1e') for x in (-.03, .0, .03) for s in (-1, 1)]], .01); g = egg(.3, .25, .19, lambda p: mix('#ff9a1e', '#ffdc6a', ss(-.2, .24, p[:, 1]+p[:, 0]*.2)), gloss=1.3, soft=1).bump(lambda p: .02*fbm(p, 5, 2, 2), .02)
    return [g, bug.turn(z=.3).at(.0, .0, .185), *[ball(r, '#fff0b8', soft=1).at(x, y, z) for x, y, z, r in ((-.14, .08, .165, .018), (.15, .06, .155, .013), (.1, -.1, .16, .016))]]
@find('geode', pitch=.3)
def _():
    r = lambda p: np.hypot(p[:, 0], p[:, 1]*1.12); sh = Cut(rock(.33, '#b39b8c', '#6f5a52', 5, .1).turn(x=.0), egg(.27, .24, .26, lambda p: mix('#5a36a8', '#b98af5', ss(.05, .25, r(p))), gloss=1).at(0, 0, .2), .01)
    g = G(4); cr = [crystal(.09+.07*g.random(), .03+.012*g.random(), ('#8a4ae8', '#b56af5', '#6a78f5')[i % 3], '#ead0ff').turn(x=1.25-.5*sin(i*2.4)*.8, z=-.8*cos(i*2.4)*(.4+.6*(i % 3)/2)).at(cos(i*2.4)*.055*(1+i % 4), sin(i*2.4)*.05*(1+i % 4), .02) for i in range(17)]
    return [sh, S(lambda p: np.maximum(np.abs(r(p)-.275)-.016, np.abs(p[:, 2]-.13)-.03), .32, lambda p: mix('#fff6ff', '#ffd2f0', ss(.2, .8, noise(p, 14))), gloss=1), *cr, star_(.05, .02, '#ffffff', glow=.7).at(.2, .26, .24)]
# ---------- El bosque ----------
@find('acorn', pitch=.14)
def _():
    n = lathe(smooth([(0, -.27), (.05, -.25), (.15, -.14), (.18, .0), (.17, .1), (0, .12)]), up('#c97a35', '#f0b566', -.25, .1), gloss=.9, soft=.7); cap = Many([egg(.215, .12, .215, lambda p: mix('#7a5230', '#b08250', ss(-.2, .8, sin(np.arctan2(p[:, 2], p[:, 0])*15)*sin(p[:, 1]*75)))).at(0, .13, 0), curve([(0, .22, 0), (.01, .29, 0), (.05, .34, 0)], .024, wood())], .02).bump(lambda p: .008*sin(np.arctan2(p[:, 2], p[:, 0])*15)*sin(p[:, 1]*75), .008)
    return [z.turn(z=.28) for z in [n, cap]+face(n, -.06, .06, 1.3)]+[leaf(.24, .13, '#8fc653', up=.1).turn(x=-1.2, z=-1.3).at(.14, .32, -.03)]
@find('pinecone', pitch=.16)
def _():
    q = [egg(.12, .27, .12, '#7a4a2c')]
    for j in range(8):
        y = -.23+j*.065; R = .2*sin(pi*(.24+.68*j/8))**.8
        for i in range(8): a = i*pi/4+j*pi/8; q.append(egg(.066, .02, .062, lambda p: mix('#9a5f35', '#e6b57c', ss(-.02, .06, p[:, 2])), gloss=.2).turn(x=-.55).at(0, 0, R).turn(y=a).at(0, y, 0))
    return [z.turn(z=.25) for z in [Many(q)]]+[leaf(.2, .035, LEAFS[i % 3], up=.1).turn(x=-1.2, z=a).at(-.08, .3, .02) for i, a in enumerate((-1.6, -.9, .9, 1.5))]
@find('leaf_autumn', pitch=.1)
def _():
    P = [(0, -.2), (.16, -.24), (.13, -.12), (.33, -.06), (.24, .03), (.34, .17), (.17, .14), (.12, .22), (0, .4)]; P = P+[(-x, y) for x, y in P[1:-1][::-1]]
    b = slab(P, .045, .018, lambda p: mix(mix(mix('#ffb52e', '#ff7a3a', ss(.05, .3, np.hypot(p[:, 0], p[:, 1]))), '#e0482f', ss(.3, .8, fbm(p, 6, 2))*.8), '#ffe39a', np.max([ss(.013, .005, np.abs(p[:, 0]*cos(a)-(p[:, 1]+.18)*sin(a)))*((p[:, 1]+.18)*cos(a)+p[:, 0]*sin(a) > 0) for a in (0, .75, -.75, 1.4, -1.4)], 0)*.8), gloss=.3, soft=1).bump(lambda p: .016*sin(p[:, 0]*9), .016)
    return [z.turn(z=-.25) for z in [b, curve([(0, -.18, 0), (.01, -.32, 0), (.05, -.42, .01)], .014, '#a8522c')]]
@find('clover', pitch=.12)
def _(): return [z.turn(z=.12) for z in [slab([(x, y+.18) for x, y in heart(.17)], .05, .022, lambda p: mix(mix('#3fa04a', '#9fdc6a', ss(.05, .35, np.hypot(p[:, 0], p[:, 1]))), '#eaffc8', ss(.02, .008, np.abs(np.hypot(p[:, 0], p[:, 1])-.17))*.7), gloss=.5, soft=.9).turn(z=a+pi/4).at(0, .07, .0) for a in (0, pi/2, pi, 1.5*pi)]+[curve([(0, .06, -.02), (.02, -.16, -.01), (.09, -.36, 0)], .018, '#5fae44', n=18), ball(.028, '#eaffc8', soft=1).at(0, .07, .03), ball(.03, '#e6f8ff', gloss=1.4, soft=1).at(.17, .22, .05)]]
@find('mushroom_blue', pitch=.18)
def _():
    st = lathe(smooth([(0, 0), (.12, .0), (.1, .1), (.085, .24), (0, .26)]), up('#ffe9cf', '#fffaf0', 0, .25), gloss=.3, soft=.8); cap = Cut(egg(.3, .24, .3, lambda p: mix(mix('#3f7fe0', '#8fc8ff', ss(-.05, .25, p[:, 1])), '#fff6e6', np.max([ss(.05, .04, length(p-A(*v))) for v in ((.0, .23, .08), (.16, .16, .16), (-.17, .15, .15), (.02, .1, .275), (-.26, .05, .1), (.27, .06, .06))], 0)), gloss=.8, soft=.7), box(2, .4, 2, 0, '#dfe8ff').at(0, -.22, 0), .03).at(0, .24, 0)
    return [st, cap, egg(.17, .05, .12, '#8fc653', gloss=.1).at(.0, .0, .0)]+face(st, .13, .045, 1.05)
@find('mushroom_glow', pitch=.18)
def _():
    q = []
    for x, z, k, a in ((-.03, 0, 1, .08), (.2, .06, .62, -.3), (-.23, .07, .52, .35)):
        q += [w.turn(z=a).at(x, 0, z) for w in (lathe([(px*k, py*k) for px, py in smooth([(0, 0), (.06, .0), (.045, .15), (.04, .36), (0, .37)])], '#e8fff4', soft=1, glow=.25), Cut(egg(.21*k, .2*k, .21*k, lambda p, k=k: mix('#4fe0b8', '#d8ffe8', ss(.0, .2*k, p[:, 1])), gloss=.9, soft=1, glow=.45), box(1, .4, 1, 0, '#b8fff0', glow=.6).at(0, -.23*k, 0), .02).at(0, .36*k, 0))]
    return q+[egg(.33, .07, .2, '#5a8f4a', gloss=.1).bump(lambda p: .02*fbm(p, 12, 2), .02), *[ball(r, '#f4ffd8', glow=.9).at(x, y, .15) for x, y, r in ((-.28, .42, .018), (.27, .4, .022), (.1, .62, .015), (-.14, .64, .013))]]
# ---------- El cielo ----------
@find('star_chip', pitch=.12)
def _(): b = star_(.32, .17, lambda p: mix('#ffb52e', '#fff08a', ss(-.25, .25, p[:, 1])), 1., gloss=1, soft=1); return [z.turn(z=.2) for z in [Cut(b, ball(.13, '#fff3b0').at(.3, .14, 0), .01)]+face(b, -.02, .075, 1.4, 'happy', x=-.02)]+[ball(r, '#fff6c8', glow=.5).at(x, y, .02) for x, y, r in ((.3, .22, .024), (.38, .12, .016), (.27, .32, .014))]
@find('meteorite', pitch=.1)
def _():
    b = rock(.23, '#8a7a92', '#4a3a55', 3, .08)
    for x, y, z, r in ((-.07, .08, .2, .06), (.1, -.05, .18, .045), (-.13, -.07, .15, .035)): b = Cut(b, ball(r, '#3a2a48').at(x, y, z), .03)
    fl = lambda k, c, z: Many([curve([(-.05, -.05, 0), (.1+dx*.5, .1-dx*.5, 0), (.27+dx+j, .27-dx+j, 0)], [.2*k, .15*k, .012], c, n=22, soft=1, glow=.45) for dx, j in ((-.12, -.02), (0, .1), (.12, -.02))], .05).at(0, 0, z)
    return [fl(1.08, '#ff7a3a', -.16), fl(.72, '#ffd24a', -.02), b.at(-.1, -.1, .1)]+face(b.at(-.1, -.1, .1), -.1, .06, 1.2, 'happy', x=-.05)
@find('cloud_jar', pitch=.14)
def _(): cl = Many([egg(r, r*.85, r, up('#cfe2ff', '#ffffff', -.08, .08), soft=.9).at(x, y, z) for x, y, z, r in ((-.07, -.03, .02, .085), (.06, -.04, .03, .09), (0, .04, 0, .1), (.0, -.05, .07, .07))], .04); return jar_([cl]+face(cl, -.02, .035, .95, 'sleep'))
@find('moonstone', pitch=.1)
def _():
    P = [(.3*cos(a), .3*sin(a)) for a in np.linspace(.75, 2*pi-.75, 34)]+[(.12+.215*cos(a), .215*sin(a)) for a in np.linspace(2*pi-1.32, 1.32, 26)]
    b = slab(P, .15, .07, lambda p: mix(pearl_(p, '#f2f2ff'), '#a9b2f7', ss(.05, -.28, p[:, 1])*.6), gloss=1.3, soft=1); return [z.turn(z=.35) for z in [b]+face(b, -.02, .034, 1.05, 'sleep', x=-.2)]+[star_(.07, .03, '#fff0a0', soft=1, glow=.4).at(.15, .06, .02), star_(.036, .02, '#fff0a0', soft=1, glow=.4).at(.27, .22, .02), star_(.03, .02, '#fff0a0', soft=1, glow=.4).at(.26, -.13, .02)]
@find('comet_jar', pitch=.14)
def _(): return jar_([star_(.085, .06, '#ffe06a', gloss=.8, soft=1, glow=.45).turn(z=.2).at(.05, .05, .03), *[curve([(.0+dx, .02, .02), (-.08, -.03+dx, .02), (-.1, -.12+dx, .02)], [.034, .02, .006], c, n=16, soft=1, glow=.5) for dx, c in ((-.02, '#7fd0ff'), (.0, '#ff9fd0'), (.02, '#ffe58a'))], *[ball(.011, '#ffffff', glow=1).at(x, y, .1) for x, y in ((.1, -.09), (-.1, .1), (.02, -.13))]], '#8a6fd0')
@find('planet', pitch=.3)
def _(): b = ball(.23, lambda p: mix(mix('#ff9a7a', '#ffd9a0', ss(-.3, .6, sin(p[:, 1]*26+fbm(p, 6, 2)*2))), '#d9607a', ss(.0, -.22, p[:, 1])*.6), gloss=.7, soft=.8); return [z.turn(z=-.35) for z in [b, S(lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2])-.345)-.055, np.abs(p[:, 1])-.012)*.8, .42, lambda p: mix('#ffe9a8', '#9f8af0', ss(.31, .38, np.hypot(p[:, 0], p[:, 2]))), gloss=.8, soft=.8)]]+face(b, .04, .07, 1.3)+[star_(.036, .02, '#fff0a0', glow=.5).at(.3, .27, 0), star_(.028, .02, '#fff0a0', glow=.5).at(-.31, -.24, .1)]
# ---------- Flores prensadas ----------
def daisy(x, y, r, c, eye='#ffc93c', n=9, e='#ffffff'): return [Many([egg(r*.2, r*.44, .012, lambda p, c=c: mix(c, e, ss(-r*.4, r*.4, p[:, 1])), soft=.9).at(0, r*.58, 0).turn(z=i*2*pi/n) for i in range(n)]).at(x, y, .03), ball(r*.26, eye, gloss=.4).at(x, y, .03)]
find('press_daisy', pitch=.05)(lambda: book([stalk([(-.02, -.24), (.0, -.05), (-.02, .06)]), stalk([(-.0, -.16), (.08, -.08), (.12, -.03)]), *daisy(-.02, .08, .16, '#fff0dc'), *daisy(.13, -.05, .085, '#fff0dc'), flat_leaf(-.01, -.15, 1.2)]))
find('press_poppy', pitch=.05)(lambda: book([stalk([(.03, -.25), (-.02, -.08), (.0, .04)]), *[egg(.1, .115, .014, lambda p: mix('#d9382f', '#ff8a6a', ss(-.1, .1, p[:, 1])), soft=1, gloss=.3).at(0, .075, .03+.004*i).turn(z=i*pi/2+.3).at(0, .08, 0) for i in range(4)], ball(.042, '#4a3038', gloss=.4).at(0, .08, .05), flat_leaf(.0, -.13, -1.1), flat_leaf(.02, -.18, 1.2)]))
find('press_lavender', pitch=.05)(lambda: book([q for x, a in ((-.1, .22), (.0, 0), (.1, -.22)) for q in [stalk([(x*.2, -.25), (x*.7, -.05), (x*1.25, .2)], .008)]+[egg(.021, .032, .016, ('#8f6fe0', '#b89af5')[(i+j) % 2], soft=.9).turn(z=a+s*.5).at(x*(.75+.09*i)+s*.021, .0+i*.042, .03) for i in range(6) for j, s in enumerate((-1, 1))]]+[box(.12, .03, .03, .01, '#ff9f8a').at(0, -.16, .03)]))
find('press_cornflower', pitch=.05)(lambda: book([stalk([(.02, -.25), (.02, -.05), (.0, .05)]), *daisy(0, .09, .19, '#2f5fd9', '#5a3fb0', 11, '#8fb8ff'), *daisy(0, .09, .1, '#5a4fd0', '#ff9fd0', 8, '#a8a0ff'), flat_leaf(.02, -.12, 1.0, .17, .04), flat_leaf(.02, -.17, -1.0, .17, .04)]))
find('press_orchid', pitch=.05)(lambda: book([stalk([(.1, -.26), (.02, -.08), (-.06, .1), (-.02, .24)]), *[q for x, y, k in ((-.05, .13, 1), (.07, -.04, .82)) for q in [*[egg(.05*k, .085*k, .013, lambda p: mix('#ff8fc8', '#ffe3f2', ss(-.02, .07, p[:, 1])), soft=1).at(0, .075*k, 0).turn(z=a).at(x, y, .03) for a in (0, 1.25, 2.5, -1.25, -2.5)], egg(.034*k, .045*k, .025, '#d0408f', soft=.8).at(x, y-.02*k, .045), ball(.015*k, '#ffd84a').at(x, y+.005, .07)]], flat_leaf(.07, -.18, 1.1, .16, .07)]))
find('press_moon', pitch=.05)(lambda: book([stalk([(.0, -.25), (.03, -.08), (.0, .05)], .011, '#6f9fb0'), *[egg(.055, .11, .013, lambda p: mix('#8f9ff5', '#f4f6ff', ss(-.06, .07, p[:, 1])), soft=1, gloss=.8, glow=.25).at(0, .1, 0).turn(z=i*pi/3).at(0, .1, .03) for i in range(6)], ball(.045, '#fff0a0', glow=.5).at(0, .1, .045), *[star_(r, .012, '#ffe58a', glow=.4).at(x, y, .03) for x, y, r in ((-.17, -.08, .03), (.17, -.12, .024), (.17, .24, .02))], flat_leaf(.02, -.14, 1.1, .15, .06, '#7fb0b8'), flat_leaf(.02, -.17, -1.1, .15, .06, '#7fb0b8')]))
# ---------- Cosas perdidas ----------
@find('button', pitch=.5)
def _():
    b = disk(.3, .1, .035, lambda p: mix(mix('#ef5f6f', '#ff9fa0', ss(-.3, .3, p[:, 0]*.3-p[:, 2])), '#d9465a', ss(.02, .012, np.abs(np.hypot(p[:, 0], p[:, 2])-.215))), gloss=.9, soft=.7)
    for x in (-1, 1):
        for z in (-1, 1): b = Cut(b, tube([(x*.065, -.2, z*.065), (x*.065, .2, z*.065)], .034, '#a82f48'), .01)
    return [b, Many([tube([(-.065*s, .055, -.065), (.065*s, .055, .065)], .015, '#fff3dc') for s in (-1, 1)]), curve([(.065, .05, .065), (.2, .06, .2), (.34, .02, .16), (.42, .03, .28)], .013, '#fff3dc', n=20)]
@find('marble', pitch=.25)
def _():
    t = lambda p: ((np.arctan2(p[:, 2], p[:, 0])+p[:, 1]*9)*3/(2*pi)) % 1; k = np.array([C('#ff6f6a'), C('#ffd23f'), C('#4fb0f0')], F)
    sw = S(lambda p: (length(p)-.2+.045*(.5+.5*cos(t(p)*2*pi)))*.6, .22, lambda p: mix(k[((np.arctan2(p[:, 2], p[:, 0])+p[:, 1]*9)*3/(2*pi)//1).astype(int) % 3], '#ffffff', ss(.0, .5, np.abs(t(p)-.5))*.25), gloss=.7, soft=1)
    return [z.turn(z=.5) for z in [ball(.29, '#d8f4ff', glass=True), sw]]
@find('thimble', pitch=.22)
def _(): r = lambda p: np.arctan2(p[:, 2], p[:, 0]); return [z.turn(z=-.18) for z in [lathe(smooth([(0, .36), (.1, .355), (.155, .3), (.185, .0), (.2, -.08), (0, -.08)]), metal('#d9c0a0'), gloss=1.1).bump(lambda p: -.012*ss(.2, .8, sin(r(p)*16)*sin(p[:, 1]*62))*(p[:, 1] > .07), .012), ring(.195, .026, '#ffcf4a', gloss=1.1).at(0, -.06, 0), *[slab(heart(.035), .02, .007, '#ef5a6b', gloss=.8).at(0, 0, .19).turn(y=i*1.05) for i in range(6)]]]
@find('old_key', pitch=.12)
def _():
    m = lambda p: mix(mix('#c98a35', '#ffe08a', ss(-.15, .2, p[:, 0]+p[:, 1]*.3)), '#8a5a2c', ss(.45, .8, fbm(p, 9, 2))*.5); b = Many([slab(heart(.17), .07, .03, m, gloss=1).at(0, .22, 0), tube([(0, .14, 0), (0, -.36, 0)], .032, m, gloss=1), ball(.05, m, gloss=1).at(0, .06, 0), box(.13, .05, .045, .012, m, gloss=1).at(.075, -.31, 0), box(.1, .05, .045, .012, m, gloss=1).at(.06, -.2, 0)], .012)
    return [z.turn(z=-.6) for z in [Cut(b, slab(heart(.085), .3, .01, '#8a5a2c').at(0, .225, 0), .015), bow('#6fc6a8', 1.35).at(0, .39, 0)]]
@find('pocketwatch', pitch=.1)
def _():
    g = metal('#f2c04a'); f = disk(.215, .05, .01, lambda p: mix('#fffaf0', '#6b4a3a', np.max([ss(.018, .012, np.hypot(p[:, 0]-.165*sin(i*pi/6), p[:, 2]-.165*cos(i*pi/6))) for i in range(12)], 0)), gloss=.8).turn(x=pi/2).at(0, -.05, .085)
    return [disk(.26, .1, .045, g, gloss=1.2).turn(x=pi/2).at(0, -.05, 0), ring(.235, .03, g, gloss=1.2).turn(x=pi/2).at(0, -.05, .09), f, tube([(0, -.05, .145), (.0, .07, .145)], .013, '#6b4a3a'), tube([(0, -.05, .148), (.1, .0, .148)], .011, '#ef5a4a'), ball(.02, '#ffcf4a', gloss=1).at(0, -.05, .15), disk(.04, .07, .012, g, gloss=1).at(0, .235, 0), ring(.055, .014, g, gloss=1).turn(x=pi/2).at(0, .31, 0), *[ring(.032, .01, g, gloss=1).turn(x=pi/2 if i % 2 else .5).at(.07+.052*i, .33-.02*i-.012*i*i, 0) for i in range(6)]]
@find('tiny_crown', pitch=.3)
def _():
    a = lambda p: np.arctan2(p[:, 2], p[:, 0]); g = up('#f0a02e', '#fff08a', -.1, .3); c = S(lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2])-.235-.18*(p[:, 1]))-.02, np.maximum(-p[:, 1]-.08, p[:, 1]-.05-.2*np.abs(((a(p)*5/2/pi+.25) % 1)*2-1)))*.65, .42, g, gloss=1.3, soft=.8)
    tips = [ball(.036, '#fff6e6', gloss=1).at(.28*cos(t), .265, .28*sin(t)) for t in [(i-.25)*2*pi/5 for i in range(5)]]; return [z.turn(y=.35, z=-.1) for z in [c, ring(.225, .032, '#ffcf4a', gloss=1.3).at(0, -.07, 0), *tips, *[ball(.035, k, gloss=1.4, soft=1).at(.245*cos(t), .0, .245*sin(t)) for t, k in [((i+.25)*2*pi/5, ('#ef4a6b', '#4fb0f0', '#5fd0a0', '#ef4a6b', '#4fb0f0')[i]) for i in range(5)]], egg(.2, .09, .2, '#c04a78', gloss=.1).at(0, .0, 0)]]
