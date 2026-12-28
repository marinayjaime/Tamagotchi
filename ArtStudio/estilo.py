"""Lo que hace distinto a cada hogar por fuera: casita, valla, farolillos, puente, camino, seto, rincones del prado y lo que asoma en el horizonte.
Cada función mira `s.name`; las medidas y los sitios son los mismos en los ocho, así que el motor no nota la diferencia."""
from kit import *
from furniture import B, O, L, tb, ring, soft, two
from house import oval, flatpoly, face, WHITE, INK
from deco import carve
GOLD, SNOW, GLOW = '#ffc84a', '#ffffff', '#ffe08a'
def on(p, a, r, y=0): return p.turn(a).at(sin(a)*r, y, cos(a)*r)
def dark(c, k=.25): return mix(C(c), C('#4a2a2a'), k)
def ribbed(p, n, k): a = np.arctan2(p.v[:, 0], p.v[:, 2]); q = 1+k*np.cos(a*n); p.v[:, 0] *= q; p.v[:, 2] *= q; p.n = normals(p.v, p.f); u = np.round(p.v*1e4).astype(int); _, i = np.unique(u, axis=0, return_inverse=True); i = i.ravel(); m = np.zeros((i.max()+1, 3)); np.add.at(m, i, p.n); m = m[i]; p.n = m/np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9); return p
def cone(r, h, c, n=20, **k): return L([(r*.9, 0), (r, .015), (r*.98, h*.06), (r*.5, h*.52), (r*.06, h*.97), (0, h)], c, n, **k)
def arch(w, h, c, d=.05, n=11): a = np.linspace(0, pi, n); q = h-w/2; pts = [(-w/2, 0), (w/2, 0)]+[(cos(t)*w/2, q+sin(t)*w/2) for t in a]; return flatpoly(pts, c, d)
def hoop(w, h, r, c, z=0., n=11): a = np.linspace(0, pi, n); q = h-w/2; return tb([(w/2, 0, z)]+[(cos(t)*w/2, q+sin(t)*w/2, z) for t in a]+[(-w/2, 0, z)], r, c, 7, caps=False)
def flame(k=1.): return join([O(.12*k, .2*k, .12*k, c='#ff8a3c', nu=11, nv=8, glow=1.).at(0, .18*k), O(.075*k, .13*k, .1*k, c='#ffd04f', nu=9, nv=7, glow=1.).at(0, .14*k, .05*k)])

class Style:
    # ---------- Puertas y ventanas ----------
    def door(s, w, h, c, trim, heart=False):
        """Puerta con arco, marco, tablas y pomo, mirando a +Z."""
        p = [arch(w, h, c, .02), hoop(w+.03, h+.015, .035, trim, .02)]+[box(.012, h*.78, .01, .003, dark(c, .22), 'none').at(x, h*.4, .025) for x in (-w*.22, w*.12)]+[O(.026, c=GOLD, nu=8, nv=6).at(w*.3, h*.42, .045)]
        return join(p+([s.heart(.05, '#fff6e0').at(0, h*.72, .03)] if heart else [oval(0, h*.72, w*.16, w*.16, GLOW, .028, glow=.6)]))
    def heart(s, r, c, **k): t = np.linspace(0, 2*pi, 22, endpoint=False); return flatpoly(np.stack([16*np.sin(t)**3, 13*np.cos(t)-5*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t)+2], 1)/17*r, c, **k)
    def eye(s, r, trim, cross=True): return join([oval(0, 0, r, r, GLOW, .015, n=18, glow=.75), tb([(cos(a)*r, sin(a)*r, .015) for a in np.linspace(0, 2*pi, 19)], r*.2, trim, 6, caps=False)]+([box(r*2, r*.16, .02, .004, trim, 'none').at(0, 0, .02), box(r*.16, r*2, .02, .004, trim, 'none').at(0, 0, .02)] if cross else []))
    def cookiepath(s, z): return join([O(.17-.02*i, .025, .13, c=soft(s.t['rock'], .25), nu=14, nv=5, p=2.6).at(.05*(-1)**i, .0, z+.3*i) for i in range(2)])

    # ---------- Casita del jardín ----------
    def home_small(s, x, z):
        p, light = getattr(s, 'cot_'+s.name)(); p = join(p).turn(-.18).size(.8); light *= .8; hi = p.v[p.v[:, 1] < .7][:, 0].max(); s.put(p, min(x, 5.9-hi), 0, z); s.lamps.append((x-.1, light, z+1.0, .7))        # la valla está en 6,1
    def spots(s, r, h, c, seed, n=9, k=1.):
        g = np.random.default_rng(seed); p = []
        for i in range(n):
            a, e = i*2.4+.4, .22+.62*((i*5) % n)/n; q = O(r*(.13+.08*g.random())*k, r*.035, r*(.13+.07*g.random())*k, c=c, nu=13, nv=6); m = cos(e*pi/2)**.75; q.turn(z=-(1-e)*1.0).turn(y=-a); p.append(q.at(cos(a)*r*m*.99, h*sin(e*pi/2)*.98, sin(a)*r*m*.99))
        return p
    def cot_mistwood(s):
        t = s.t; f = t['fabric']; big = lambda r, h, c, seed: [L([(r*.55, -.05), (r*.58, h*.12), (r*.48, h*.32), (r*.43, h*.5), (r*.46, h*.58)], '#fff3d9', 26), L([(r*.42, h*.5), (r*.86, h*.48), (r, h*.52), (r*1.01, h*.6), (r*.88, h*.77), (r*.6, h*.92), (r*.27, h*.99), (0, h)], c, 32)]+[q.at(0, h*.55) for q in s.spots(r*1.0, h*.45, WHITE, seed)]
        gill = [tb([(cos(a)*.47, 1.04, sin(a)*.47), (cos(a)*.92, .985, sin(a)*.92)], .014, '#f0d9b0', 5) for a in np.linspace(.1, pi-.1, 13)]
        side = join([L([(.17, -.03), (.15, .2), (.13, .42)], '#fff3d9', 16), L([(.12, .4), (.3, .38), (.34, .43), (.28, .56), (.12, .66), (0, .67)], f[3], 20)]+[q.at(0, .43) for q in s.spots(.32, .22, WHITE, 4, 5)]+[s.eye(.05, t['trim'], False).at(0, .2, .15)])
        return big(1.06, 1.94, t['roof'], 2)+gill+[s.door(.42, .62, f[2], t['trim']).at(0, 0, .585), s.cookiepath(.86), side.at(.8, 0, .28), L([(.09, 0), (.09, .3), (.12, .31), (.11, .38), (0, .38)], '#d98d68', 12).at(-.42, 1.62, -.25)]+[on(s.eye(.105, t['trim']), k*.72, .53, .62) for k in two]+[s.leaf(.34, .07, t['leaf'][i % 3]).turn(y=i*.9+1.7).at(-.72, 0, .32) for i in range(5)]+[box(.34, .06, .16, .02, t['wood'], 'wood').at(0, .82, .6), s.pot(.055, 0).at(-.08, .85, .62), s.pot(.05, 1).at(.09, .85, .62)], .7
    def cot_dewmeadow(s):
        t = s.t; f = t['fabric']; a, b = '#ffc93c', '#ffdb70'; rr = [.88, .95, .93, .84, .68, .45]; p = [O(r, .19, r, c=[a, b][i % 2], nu=30, nv=9, p=2.3).at(0, .15+i*.265) for i, r in enumerate(rr)]
        p += [O(.24, .1, .24, c=a, nu=18, nv=7).at(0, 1.66), s.door(.44, .66, f[0], t['trim'], True).at(0, 0, .97), O(.34, .05, .24, c=t['trim'], nu=16, nv=6, p=3).at(0, .02, 1.02)]+[on(s.eye(.1, t['trim']), k*.7, .955, .5) for k in two]+[on(s.eye(.075, t['trim'], False), .12, .86, .98)]
        p += [s.bloom(WHITE, .34).size(1, .8, 1).at(-.02, 1.76, .02), *[O(.2, .035, .1, c=WHITE, nu=11, nv=5).turn(z=.12).at(.24).turn(y=i*pi/4+.2).at(0, 1.74) for i in range(8)]]
        jar = lambda k: join([L([(.12, 0), (.15, .05), (.15, .17), (.11, .22)], '#ffb02e', 16), L([(.12, .22), (.13, .25), (0, .27)], f[1], 16), oval(0, .12, .07, .05, WHITE, .152)]).size(k)
        bee = lambda: join([O(.06, .055, .08, c='#ffd23f', nu=12, nv=8), O(.0615, .0565, .022, c=INK, nu=12, nv=6), O(.05, .008, .035, c=WHITE, nu=9, nv=5).turn(z=.4).at(.05, .055), O(.05, .008, .035, c=WHITE, nu=9, nv=5).turn(z=-.4).at(-.05, .055)])
        return p+[jar(1.).at(.72, 0, .72), jar(.8).at(.93, 0, .5), on(bee(), -.35, .98, 1.2), on(bee(), .95, 1.0, .85)]+[s.bloom(t['flowers'][i % 3], .1).at(cos(q)*1.0, .06, sin(q)*1.0) for i, q in enumerate((2.0, 2.35, 2.7, 3.4, 5.9, 6.3))], .7
    def cot_pearlcove(s):
        t = s.t; red = '#ff7e6b'; h = [0, .36, .72, 1.08, 1.44, 1.78]; r = lambda y: .62-.155*y; p = [L([(r(a), a), (r(b), b)], red if i % 2 else WHITE, 26) for i, (a, b) in enumerate(zip(h, h[1:]))]
        p += [L([(.76, -.05), (.76, .06), (.66, .12), (0, .12)], t['rock'], 24), L([(.34, 1.76), (.5, 1.78), (.5, 1.85), (.3, 1.86)], t['trim'], 24, layer='wood'), O(.24, .24, .24, c=GLOW, nu=18, nv=12, p=3, glow=.95).at(0, 2.05), L([(.38, 2.24), (.36, 2.3), (.14, 2.48), (.05, 2.56), (0, 2.6)], t['roof'], 22), O(.055, c=GOLD).at(0, 2.62)]+[tb([(cos(a)*.27, 1.86, sin(a)*.27), (cos(a)*.27, 2.26, sin(a)*.27)], .018, t['trim'], 6) for a in np.arange(6)*pi/3]+[tb([(cos(a)*.47, 1.98, sin(a)*.47) for a in np.linspace(0, 2*pi, 21)], .014, WHITE, 5, caps=False)]+[tb([(cos(a)*.47, 1.85, sin(a)*.47), (cos(a)*.47, 1.98, sin(a)*.47)], .012, WHITE, 5) for a in np.arange(10)*pi/5]
        hut = join([B(.72, .56, .62, soft(t['roof'], .35), .06).at(0, .28)]+[B(.86, .07, .5, t['trim'], .025, 'wood').turn(z=0, x=q*.62).at(0, .68, q*.2) for q in two]+[s.eye(.1, t['trim']).at(.14, .34, .315)])
        p += [s.door(.36, .58, t['fabric'][2], t['trim']).at(0, .04, .625), on(s.eye(.085, t['trim'], False), .1, .5, .92), on(s.eye(.07, t['trim'], False), -.2, .43, 1.3), hut.at(-.74, 0, .06)]
        buoy = join([tb([(cos(a)*.15, sin(a)*.15, 0) for a in np.linspace(b, b+pi/4, 4)], .05, red if i % 2 else WHITE, 8, caps=False) for i, b in enumerate(np.arange(8)*pi/4)]); coil = join([tb([(cos(a)*(.16-.03*j), .03+.045*j, sin(a)*(.16-.03*j)) for a in np.linspace(0, 2*pi, 15)], .028, '#e6c896', 6, caps=False) for j in range(3)])
        return p+[buoy.turn(x=-.25).at(.66, .2, .62), coil.at(-.36, 0, .82), s.cookiepath(.98), s.seashell('#ffc9b5', .13).at(.42, 0, .92)], .8
    def cot_starlitgrove(s):
        t = s.t; w = '#efe6ff'; p = [L([(.98, -.04), (.98, .1), (.88, .14), (.86, .8), (.96, .84), (.96, .92), (.84, .94)], w, 32)]
        dome = L([(.86, .92), (.87, 1.02), (.8, 1.32), (.6, 1.58), (.32, 1.74), (0, 1.8)], t['roof'], 34); p += [dome]
        for i in range(12): a, e = i*2.4+.9, .18+.6*((i*5) % 12)/12; d = V(sin(a)*cos(e*pi/2), sin(e*pi/2), cos(a)*cos(e*pi/2)); q = star(.07 if i % 3 else .11, GLOW, .2, glow=.8).turn(x=-e*pi/2).turn(y=a); p.append(q.at(d[0]*.875, .95+d[1]*.86, d[2]*.875))
        tel = join([tb([(0, 0, 0), (0, 0, .62)], .15, GOLD, 14), tb([(0, 0, .58), (0, 0, .7)], .185, t['trim'], 14), oval(0, 0, .15, .15, '#bfe6ff', .885, n=16, glow=.4)]); p += [B(.36, .12, .9, t['trim'], .05).turn(x=-.62).at(.1, 1.52, .38), tel.turn(x=-.75, y=.1).at(.12, 1.42, .3)]
        a = np.linspace(-1.9, 1.9, 11); moon = tube([(-cos(q)*.17, sin(q)*.17, 0) for q in a], [.01, .03, .05, .062, .068, .07, .068, .062, .05, .03, .01], GLOW, sides=8, seg=1, layer='none', glow=.8); p += [tb([(0, 1.78, -.05), (0, 1.98, -.05)], .02, GOLD, 6), moon.at(.04, 2.12, -.05)]
        return p+[s.door(.42, .64, t['kitchen'], t['trim']).at(0, 0, .88), L([(.34, 0), (.3, .05), (0, .05)], w, 20).at(0, 0, .95)]+[on(join([arch(.2, .36, GLOW, .02).shade(lambda v, c: c), hoop(.22, .37, .025, t['trim'], .02)]), k*.62, .875, .3) for k in two]+[on(join([arch(.2, .36, GLOW, .02), hoop(.22, .37, .025, t['trim'], .02)]), k*1.15, .875, .3) for k in two]+[s.crystal('#a9c4ff', .4, 2, .35).at(.92, 0, .62)], .7
    def cot_cloudisles(s):
        t = s.t; w = '#fffafc'; pk, bl = '#ff93b3', '#93cff6'
        def tower(r, h, c, cap): return join([L([(r, 0), (r*.96, h*.5), (r, h)], w, 22), L([(r, h-.1), (r*1.18, h-.06), (r*1.18, h+.02), (r, h+.03)], c, 22), cone(r*1.3, r*2.2, cap).at(0, h+.02), O(r*.16, c=GOLD).at(0, h+r*2.24)])
        flag = lambda c: join([tb([(0, 0, 0), (0, .3, 0)], .014, GOLD, 5), flatpoly([(0, .18), (.2, .23), (0, .3)], c, .006, sway=.3), flatpoly([(0, .3), (.2, .23), (0, .18)], c, -.006, sway=.3).turn(y=0)])
        p = [tower(.5, 1.18, pk, pk), tower(.27, .84, bl, bl).at(-.66, 0, .16), tower(.25, .7, bl, bl).at(.66, 0, .22), B(1.3, .5, .4, w, .08).at(0, .3, .08), flag(bl).at(0, 2.27), s.door(.4, .62, pk, GOLD, True).at(0, 0, .51)]+[on(s.eye(.09, GOLD), 0, .5, .95)]+[s.eye(.065, GOLD, False).at(-.66, .55, .43), s.eye(.06, GOLD, False).at(.66, .47, .47)]+[B(.12, .1, .1, w, .025).at(x, .6, .26) for x in (-.4, -.2, .2, .4)]
        return p+[O(r, r*.72, r, c=SNOW, nu=16, nv=10).at(x, .06, z) for x, z, r in ((-.95, .1, .26), (-.62, .5, .24), (-.3, .66, .17), (.95, .12, .27), (.6, .54, .25), (.3, .68, .16), (0, -.5, .4), (-.6, -.4, .34), (.6, -.4, .34))]+[s.cookiepath(.86)], .7
    def cot_amberwood(s):
        t = s.t; c = '#f2872e'; b = ribbed(O(1.02, .72, 1.02, c=c, nu=80, nv=16, p=2.3), 10, -.05).at(0, .66); a = np.arctan2(b.v[:, 0], b.v[:, 2]); k = .5+.5*np.cos(a*10); b.c = np.clip(mix(C('#d9661f'), C('#ffa64a'), np.clip(1-k*1.1, 0, 1)[:, None]), 0, 1)
        stem = join([L([(.3, 0), (.2, .08), (.15, .24), (.18, .38), (0, .4)], '#7d8f3c', 14), tb([(.1, .1, 0), (.42, .22, .1), (.62, .1, .2), (.55, .0, .32), (.7, .08, .42)], .028, '#7d8f3c', 6, 3)]).at(0, 1.3); hat = join([s.leaf(.55, .22, ['#8f9d4a', '#a9b45a'][i % 2], 1.15).turn(y=i*1.5+.6).at(0, 1.33) for i in range(4)])
        jack = lambda a: on(join([flatpoly([(-.13, -.09), (.13, -.09), (0, .15)], GLOW, .02, glow=.9), tb([(-.13, -.09, .02), (.13, -.09, .02), (0, .15, .02), (-.13, -.09, .02)], .022, t['trim'], 5)]), a, .985, .78)
        return [b, stem, hat, B(.62, .82, .3, dark(c, .28), .1).at(0, .38, .86), s.door(.42, .66, t['fabric'][0], t['trim']).at(0, 0, 1.01), jack(.62), jack(-.62), O(.36, .045, .2, c=t['rock'], nu=16, nv=6, p=2.6).at(0, .02, 1.12), s.pumpkin(.17, 1).at(.62, 0, .98), s.pumpkin(.12, 0).at(.86, 0, .82), carve('fruit').size(.7).at(-.62, 0, .98)]+[tb([(cos(q)*.95, .04, sin(q)*.95) for q in np.linspace(2.4, 4.6, 9)], .02, '#7d8f3c', 5)], .7
    def cot_snowlantern(s):
        t = s.t; c = '#c67c43'; w, h, d = 1.3, .78, 1.06; g = .62; p = [B(w, h, d, c, .05, sub=.4).at(0, h/2)]+[flatpoly([(-w/2, 0), (w/2, 0), (0, g)], c, z).at(0, h-.02) for z in (d/2-.004,)]+[flatpoly([(w/2, 0), (-w/2, 0), (0, g)], c, 0).at(0, h-.02, -d/2+.004)]; ang = np.arctan2(g, w/2); l = np.hypot(g, w/2)+.2
        for k in two:
            p += [B(l, .09, d+.3, '#a85f33', .04).turn(z=-k*ang).at(k*(w/4+.05), h+g/2+.02), B(l+.02, .07, d+.34, SNOW, .035).turn(z=-k*ang).at(k*(w/4+.035), h+g/2+.085)]
            p += [O(.055, .075, .05, c=SNOW, nu=10, nv=7).at(k*(.08+i*.135), h+g-.02-i*.129, d/2+.17) for i in range(6)]
            p += [O(.075, .085, .075, c=['#ff6f7f', '#6ed0a0', '#ffd25a', '#8ac6ff'][(i+(k > 0)) % 4], nu=11, nv=7).at(k*(.2+i*.2), h+g-.02-i*.19, q) for i in range(3) for q in (-.28, .22)]
            cane = tube([(0, 0, 0), (0, .62, 0), (-k*.04, .74, 0), (-k*.14, .76, 0), (-k*.2, .67, 0)], .045, SNOW, sides=9, seg=4, layer='none'); cane.shade(lambda v, c0: np.where((np.sin((v[:, 1]+v[:, 0]*.6)*42) > 0)[:, None], C('#ec4b5c'), c0)); p.append(cane.at(k*.34, 0, d/2+.12))
            p += [join([B(.2, .22, .04, GLOW, .02, glow=.8), B(.25, .03, .05, SNOW, .012).at(0, .12), B(.25, .03, .05, SNOW, .012).at(0, -.12), B(.03, .24, .05, SNOW, .01), B(.2, .025, .05, SNOW, .01)]).at(k*.46, .42, d/2+.01)]
        ice = tb([(x, h-.04+.035*np.cos(x*22), d/2+.012) for x in np.linspace(-w/2, w/2, 25)], .03, SNOW, 6); p += [ice, s.door(.38, .6, t['fabric'][0], SNOW, True).at(0, 0, d/2+.012), star(.11, GOLD, glow=.6).at(0, h+.24, d/2+.03), O(.08, c='#ff6f7f').at(0, h+g+.13, .2), O(.08, c='#6ed0a0').at(0, h+g+.13, -.15), B(.2, .4, .2, '#b8694a', .03).at(.34, h+g*.75, -.28), O(.15, .06, .15, c=SNOW, nu=12).at(.34, h+g*.75+.22, -.28)]
        return p+[O(r, r*.4, r*.8, c=SNOW, nu=14, nv=7).at(x, 0, z) for x, z, r in ((-.75, .3, .22), (.78, .1, .24), (.7, -.42, .26), (-.72, -.4, .25), (.3, -.66, .3))]+[s.cookiepath(.86)], .7
    def cot_crystaloasis(s):
        t = s.t; ad = '#f0b27c'; te = '#37aaa4'; p = [B(1.34, .86, 1.06, ad, .16, sub=.4).at(0, .42), B(.72, .5, .62, soft(ad, .12), .12).at(-.42, .98, -.12), L([(.5, .8), (.52, .88), (.48, 1.12), (.3, 1.34), (.1, 1.42), (0, 1.43)], te, 28).at(.24, 0, -.02), O(.06, c=GOLD).at(.24, 1.47, -.02), L([(.3, 1.2), (.31, 1.26), (.24, 1.4), (.08, 1.52), (0, 1.53)], te, 20).at(-.42, 0, -.12), O(.045, c=GOLD).at(-.42, 1.56, -.12)]
        tile = lambda x, i: join([B(.105, .105, .02, [te, WHITE, '#f2694f', GOLD][i % 4], .008), flatpoly([(-.03, 0), (0, -.03), (.03, 0), (0, .03)], [WHITE, te, GOLD, '#f2694f'][i % 4], .012)]).at(x, .745, .535)
        p += [tile(-.52+i*.116, i) for i in range(10)]+[tb([(x, .86, .5), (x, .86, .62)], .035, t['wood'], 7) for x in (-.55, -.3, .3, .55)]
        door = join([s.door(.4, .62, te, WHITE), hoop(.54, .72, .03, te, .01)]); p += [door.at(0, 0, .54)]+[join([arch(.2, .32, GLOW, .02), hoop(.21, .33, .025, WHITE, .02)]).at(k*.45, .3, .53) for k in two]+[join([arch(.15, .24, GLOW, .02), hoop(.16, .25, .02, WHITE, .02)]).at(-.42, .92, .185)]
        for i in range(6): p.append(B(.125, .025, .4, ['#f2694f', WHITE][i % 2], .01).turn(x=.42).at(-.31+i*.125, .8, .74))
        amph = lambda c, k: join([L([(.07, 0), (.14, .1), (.17, .22), (.12, .34), (.07, .4), (.1, .46), (0, .44)], c, 18)]+[tb([(q*.08, .42, 0), (q*.17, .4, 0), (q*.16, .28, 0)], .018, c, 5, 2) for q in two]+[ring(.172, .012, WHITE, .22, 18)]).size(k)
        return p+[tb([(k*.36, 0, .92), (k*.36, .72, .92)], .02, t['wood'], 6) for k in two]+[amph('#d9764a', 1.).at(.84, 0, .46), amph(te, .7).at(.66, 0, .78), s.cookiepath(1.04)], .7

    # ---------- Farolillos ----------
    def post(s, x, z): s.put(join(getattr(s, 'post_'+s.name)()), x, 0, z); s.lamps.append((x, 1.05, z+.25, .9))
    def post_mistwood(s):
        t = s.t; w = dark(t['wood'], .2); return [tb([(0, -.05, 0), (-.03, .5, 0), (-.02, .95, 0), (.06, 1.28, 0), (.2, 1.3, 0), (.24, 1.2, 0)], [.07, .055, .05, .045, .035, .025], w, 9, 3, layer='wood'), tb([(-.02, .7, 0), (-.16, .86, .03)], .03, w, 7), O(.09, .07, .09, c=t['leaf'][1], nu=11, nv=7).at(-.18, .9, .04), tb([(.235, 1.2, 0), (.235, 1.1, 0)], .01, INK, 5), L([(0, .98), (.16, .98), (.19, 1.02), (.12, 1.12), (0, 1.15)], t['roof'], 16).at(.235), O(.115, .14, .115, c=GLOW, nu=14, nv=10, glow=.85).at(.235, .9)]+[O(.03, .015, .03, c=WHITE, nu=8, nv=5).at(.235+cos(a)*.12, 1.09, sin(a)*.12) for a in (.8, 2.4, 4.4)]+[s.mushlamp(.16, .08, t['fabric'][3]).at(.1, 0, .08)]
    def post_dewmeadow(s):
        g = s.t['leaf'][2]; c = s.t['fabric'][0]; bell = join([L([(.03, .2), (.1, .17), (.14, .08), (.15, .0), (.2, -.07)], c, 20, wave=.12, waves=6), O(.085, .1, .085, c=GLOW, nu=12, nv=9, glow=.95).at(0, -.02), O(.07, .035, .07, c=g, nu=11, nv=6).at(0, .2)]); return [tb([(0, -.05, 0), (-.05, .5, 0), (-.04, .95, 0), (.04, 1.24, .02), (.16, 1.29, .04), (.22, 1.2, .05)], [.045, .04, .035, .032, .028, .024], g, 8, 3), bell.turn(z=-.2).at(.225, 1.0, .05), s.leaf(.42, .1, s.t['leaf'][0], .8).turn(y=2.4).at(-.03, .05), s.leaf(.36, .09, s.t['leaf'][1], .8).turn(y=-.5).at(0, .1), s.leaf(.2, .06, s.t['leaf'][1], .7).turn(y=1.2).at(-.05, .62)]
    def post_pearlcove(s):
        t = s.t; w = '#c9a27a'; return [L([(.09, -.05), (.085, .4), (.075, .82), (0, .84)], w, 12, layer='wood')]+[ring(.088, .02, '#f1dcb0', y, 14) for y in (.3, .345, .39)]+[star(.09, '#ff9d6e', .25).at(0, .6, .09), ring(.075, .018, '#f1dcb0', .84, 12), O(.16, c=mix(C(t['water']), C(GLOW), .55), nu=16, nv=11, glow=.85).at(0, 1.0)]+[tb([(cos(a)*.165*sin(q), 1.0+cos(q)*.165, sin(a)*.165*sin(q)) for q in np.linspace(.1, pi-.2, 7)], .012, '#f1dcb0', 5) for a in np.arange(6)*pi/3]+[O(.04, c='#f1dcb0', nu=8, nv=6).at(0, 1.17)]
    def post_starlitgrove(s):
        t = s.t; return [L([(.13, -.02), (.12, .05), (.04, .1), (.032, .74)], t['trim'], 12), tb([(cos(a)*.21, 1.0+sin(a)*.21, 0) for a in np.linspace(0, 2*pi, 23)], .03, GOLD, 7, caps=False), star(.17, GLOW, .3, glow=1.).at(0, 1.0), O(.05, c=GOLD).at(0, 1.25)]+[star(.05, '#cfe2ff', .3, glow=.6).at(k*.1, .74+.05*(k > 0), .02) for k in two]
    def post_cloudisles(s):
        c = '#ff93b3'; q = tube([(0, -.05, 0), (0, .82, 0)], .045, SNOW, sides=10, seg=26, layer='none'); q.shade(lambda v, k: np.where((np.sin(v[:, 1]*34+np.arctan2(v[:, 0], v[:, 2])) > 0)[:, None], C(c), k)); bal = O(.2, .23, .2, c=mix(C(c), C(GLOW), .35), nu=18, nv=12, glow=.7).at(0, 1.12); return [q, bal, cone(.045, .06, c, 9).at(0, .85), O(.05, .07, .02, c=SNOW, nu=9, nv=6, glow=.6).at(-.08, 1.2, .175)]+[O(r, r*.75, r, c=SNOW, nu=11, nv=7).at(x, .03, y) for x, y, r in ((-.09, .05, .1), (.1, .04, .09), (0, .1, .1))]
    def post_amberwood(s):
        t = s.t; b = ribbed(O(.2, .165, .2, c='#f58a2c', nu=48, nv=11, p=2.2), 8, -.06); return [tb([(0, -.05, 0), (.02, .5, 0), (0, .84, 0)], [.06, .05, .055], t['trim'], 9, layer='wood'), B(.3, .05, .3, t['trim'], .02, 'wood').at(0, .85), b.at(0, 1.03), tb([(0, 1.17, 0), (.03, 1.28, 0)], [.035, .025], '#7d8f3c', 7)]+[flatpoly([(-.035, -.03), (.035, -.03), (0, .04)], '#fff0a0', .203, glow=1.).turn(y=k*.42).at(0, 1.07) for k in two]+[flatpoly([(-.09, .02), (-.05, -.02), (-.02, 0), (.02, -.03), (.05, 0), (.09, .02), (.04, -.055), (-.04, -.055)], '#fff0a0', .208, glow=1.).at(0, .99), s.leaf(.2, .07, '#d85d2c', 1.).turn(y=.4).at(.02, 1.16), s.leaf(.16, .06, '#8f9d4a', 1.).turn(y=2.9).at(0, 1.16)]
    def post_snowlantern(s):
        t = s.t; k = '#39404f'; r = t['fabric'][0]; return [L([(.13, -.03), (.12, .04), (.04, .08), (.032, 1.3)], k, 10), tb([(0, 1.28, 0), (.05, 1.4, 0), (.17, 1.42, 0), (.23, 1.32, 0)], .024, k, 7, 3), L([(.05, -.17), (.12, -.13), (.13, .05), (.06, .11), (0, .12)], r, 8, glow=.35).at(.23, 1.12), L([(.09, -.09), (.095, .02), (.09, .05)], '#ffe6a3', 8, glow=1.).size(1.42, 1, 1.42).at(.23, 1.12), O(.13, .06, .13, c=SNOW, nu=13, nv=7).at(.23, 1.24), O(.2, .07, .17, c=SNOW, nu=13, nv=6).at(0, 0), O(.05, .035, .05, c=SNOW, nu=9, nv=6).at(.02, 1.39), tb([(.03, .9, .035), (-.07, .85, .05)], .03, r, 6), tb([(.0, .92, .035), (.09, .84, .05)], .03, r, 6), O(.035, c=GOLD, nu=8, nv=6).at(0, .92, .05)]
    def post_crystaloasis(s):
        te = '#37aaa4'; return [B(.26, .3, .26, '#f0b27c', .06).at(0, .14), B(.17, .1, .02, te, .01).at(0, .17, .13), L([(.05, .28), (.04, .5), (.055, .72), (.13, .76), (0, .77)], te, 12), L([(.09, .76), (.17, .88), (.18, 1.02), (.11, 1.16), (0, 1.17)], '#ffb84a', 8, glow=.85)]+[tb([(cos(a)*.1, .77, sin(a)*.1), (cos(a)*.182, .88, sin(a)*.182), (cos(a)*.19, 1.02, sin(a)*.19), (cos(a)*.12, 1.16, sin(a)*.12)], .014, '#a9663e', 5) for a in np.arange(8)*pi/4]+[L([(.13, 1.14), (.14, 1.18), (.05, 1.28), (.03, 1.34), (0, 1.35)], te, 14), O(.035, c=GOLD, nu=9, nv=6).at(0, 1.38)]+[O(.035, .035, .012, c='#f2694f', nu=9, nv=6).turn(y=a).at(sin(a)*.187, .95, cos(a)*.187) for a in np.arange(8)*pi/4+pi/8]

    # ---------- Valla ----------
    def fence(s, a, b):
        a, b = np.array(a, float), np.array(b, float); l = np.linalg.norm(b-a); d = (b-a)/l; yaw = -np.arctan2(d[1], d[0]); m = (a+b)/2; s.put(join(getattr(s, 'fence_'+s.name)(l)), m[0], 0, m[1], yaw)
    def every(s, l, step): n = max(1, round(l/step)); return [(-l/2+i*l/n, i) for i in range(n+1)]
    def fence_mistwood(s, l):
        t = s.t; w = [mix(C(t['wood']), C(t['dark']), k) for k in (.15, .4, .3)]; p = []; P = s.every(l, .62)
        for x, i in P: h = .5+.05*(i % 2); p += [L([(.075, -.03), (.065, h), (.0, h+.005)], w[1], 10, layer='wood').at(x), oval(0, 0, .062, .062, mix(C(t['wood']), [1, 1, 1], .4), n=10).turn(x=-pi/2).at(x, h+.008)]+([O(.05, .03, .05, c=t['fabric'][0], nu=10, nv=6).at(x+.06, .3, .06)] if i % 3 == 1 else [])
        for j in range(3): xs = np.linspace(-l/2, l/2, max(3, len(P)*2-1)); p.append(tb([(x, .12+.13*j+.012*sin(x*7+j), .062*(-1)**(k//2+j)*(k % 2 == 0)) for k, x in enumerate(xs)], .034, w[j], 6, 2, layer='wood'))
        return p
    def fence_dewmeadow(s, l):
        t = s.t; c = '#fffaf0'; p = [B(l, .06, .04, c, .02, sub=.8, seg=1).at(0, y, -.035) for y in (.16, .36)]
        for x, i in s.every(l, .235): p += [box(.13, .44, .045, .02, c, 'none').at(x, .22), L([(.066, 0), (.05, .05), (0, .1)], c, 4).turn(y=pi/4).size(1.38, 1, .5).at(x, .43)]
        for x, i in s.every(l-.3, .72): p += [O(.12, .09, .07, c=t['leaf'][i % 3], nu=11, nv=7).at(x, .3+.07*(i % 2), .04), s.bloom(t['flowers'][i % 3], .085).at(x+.03, .37+.07*(i % 2), .09), s.bloom(t['flowers'][(i+1) % 3], .06).at(x-.09, .27+.07*(i % 2), .09)]
        return p
    def fence_pearlcove(s, l):
        p = []; P = s.every(l, .85); ro = '#f1dcb0'
        for x, i in P: h = .5+.06*(i % 2); p += [L([(.085, -.03), (.075, h), (0, h+.01)], '#c9a27a', 11, layer='wood').at(x), oval(0, 0, .07, .07, '#ecd0a4', n=10).turn(x=-pi/2).at(x, h+.012), ring(.085, .018, ro, h-.12, 12).at(x)]
        for (x0, _), (x1, _) in zip(P, P[1:]):
            for y, q in ((.42, .1), (.2, .07)): p.append(tb([(x0+(x1-x0)*k, y-q*4*k*(1-k), .05) for k in np.linspace(0, 1, 6)], .02, ro, 6, 2))
            p.append(O(.055, c=['#ff8f7a', WHITE, '#62c4c8'][int(x0*3) % 3], nu=11, nv=8).at((x0+x1)/2, .33, .05))
        return p
    def fence_starlitgrove(s, l):
        t = s.t; p = [tb([(-l/2, y, 0), (l/2, y, 0)], .022, t['trim'], 7) for y in (.14, .4)]; a = np.linspace(-1.8, 1.8, 8)
        for x, i in s.every(l, .3): p += [tb([(x, -.02, 0), (x, .46 if i % 2 else .52, 0)], .024, t['trim'], 7), star(.075, GLOW, .3, glow=.5).at(x, .55) if i % 2 else tube([(x-cos(q)*.07, .61+sin(q)*.07, 0) for q in a], [.006, .016, .024, .028, .028, .024, .016, .006], '#dfe6ff', sides=6, seg=1, layer='none', glow=.35)]
        return p
    def fence_cloudisles(s, l):
        p = [tb([(-l/2, y, 0), (l/2, y, 0)], .025, GOLD, 7) for y in (.2, .4)]
        for x, i in s.every(l, .46): p += [O(.115, .1, .1, c=[SNOW, '#ffd3e0', '#cdeaff'][i % 3], nu=13, nv=9).at(x, .52), tb([(x, -.02, 0), (x, .46, 0)], .035, SNOW, 8)]+([s.heart(.06, '#ff6f9c', z=.105).at(x, .52)] if i % 3 == 0 else [])
        for x, i in s.every(l-.46, .46): p.append(O(.15, .1, .12, c=SNOW, nu=12, nv=7).at(x, .04, .02))
        return p
    def fence_amberwood(s, l):
        t = s.t; w = [t['wood'], mix(C(t['wood']), [1, .9, .7], .25), dark(t['wood'], .15)]; p = []; P = s.every(l, 1.0)
        for x, i in P: p += [tb([(x+k*.15, -.03, k*.02), (x-k*.12, .56, -k*.02)], .045, w[2], 8, layer='wood') for k in two]
        for (x0, i), (x1, _) in zip(P, P[1:]):
            p += [tb([(x0-.12, .43, .0), ((x0+x1)/2, .45, .0), (x1+.12, .43, .0)], .045, w[i % 2], 8, 2, layer='wood'), tb([(x0-.05, .19, .05), (x1+.05, .2, .05)], .04, w[(i+1) % 2], 8, layer='wood')]
            if i % 2 == 0: xm = (x0+x1)/2; p += [tb([(xm+.03*k, .02, .1), (xm+.05*k, .3, .1), (xm+.1*k, .52, .1)], .016, '#e8c15a', 5) for k in (-2, -1, 0, 1, 2)]+[O(.026, .06, .026, c='#f3d274', nu=7, nv=6).at(xm+.105*k, .56, .1) for k in (-2, -1, 0, 1, 2)]+[ring(.075, .02, t['fabric'][0], .27, 12).at(xm, 0, .1)]
        return p
    def fence_snowlantern(s, l):
        t = s.t; c = '#b9713f'; p = [B(l, .06, .04, c, .02, 'wood', sub=.8, seg=1).at(0, y, -.035) for y in (.16, .34)]; P = s.every(l, .3)
        for x, i in P:
            if i % 4 == 0: q = tube([(x, -.02, 0), (x, .62, 0)], .045, SNOW, sides=9, seg=18, layer='none'); q.shade(lambda v, k: np.where((np.sin(v[:, 1]*40+np.arctan2(v[:, 0]-x, v[:, 2])) > 0)[:, None], C('#ec4b5c'), k)); p += [q, O(.075, .055, .075, c=SNOW, nu=11, nv=7).at(x, .64)]
            else: p += [box(.16, .42, .045, .02, mix(C(c), [1, 1, 1], .12*(i % 2)), 'wood').at(x, .21), O(.1, .05, .055, c=SNOW, nu=10, nv=6).at(x, .43)]
        for (x0, i), (x1, _) in zip(P[::4], P[4::4]):
            at = lambda k: (x0+(x1-x0)*k, .56-.16*4*k*(1-k), .06); p.append(tb([at(k) for k in np.linspace(0, 1, 7)], .008, '#2f5a4a', 5)); p += [O(.032, .042, .032, c=['#ffd25a', '#ff6f7f', '#7fe0b0', '#8ac6ff'][j % 4], nu=8, nv=6, glow=.85).at(*(V(*at((j+.5)/5))-V(0, .04, 0))) for j in range(5)]
        return p
    def fence_crystaloasis(s, l):
        ad = '#efad78'; te = '#37aaa4'; p = [B(l, .34, .2, ad, .06, sub=.5).at(0, .15), B(l+.02, .06, .25, soft(ad, .35), .03, sub=.8).at(0, .34)]
        for x, i in s.every(l-.26, .52): p += [flatpoly([(-.1, 0), (0, -.1), (.1, 0), (0, .1)], [te, WHITE][i % 2], .102).at(x, .17), flatpoly([(-.05, 0), (0, -.05), (.05, 0), (0, .05)], ['#ffd45a', '#f2694f'][i % 2], .105).at(x, .17)]
        for x, i in s.every(l, max(.9, l/round(l/1.6) if l > 1.6 else l)): p += [B(.28, .46, .28, ad, .07).at(x, .2), O(.13, .1, .13, c=te, nu=14, nv=8).at(x, .45), O(.03, c=GOLD, nu=8, nv=6).at(x, .56)]
        return p

    # ---------- Puente ----------
    def bridge(s, x, z):
        t = s.t; n = 11; f = t['fabric']; name = s.name; up = lambda k: .035+.055*(1-k*k); rainbow = ['#ff9db8', '#ffc58f', '#ffe88f', '#b3e8a4', '#9ed9ff', '#cbb8ff']; col = {'cloudisles': lambda i: rainbow[i % 6], 'crystaloasis': lambda i: ['#f0b27c', '#f7c698'][i % 2], 'starlitgrove': lambda i: mix(C('#7a6bc4'), [1, 1, 1], .14*(i % 2)), 'pearlcove': lambda i: ['#e8c394', '#f4d7ae', '#d9b080'][i % 3], 'dewmeadow': lambda i: mix(C('#fff3da'), C(t['wood']), .22*(i % 2))}.get(name, lambda i: mix(C(t['wood']), [1, 1, 1], .14*(i % 2)))
        for i in range(n):
            k = (i-(n-1)/2)/((n-1)/2); q = tb([(0, 0, -.6-.03*(i % 2)), (0, 0, .6+.03*((i+1) % 2))], .075, col(i), 9, layer='wood').size(1, .62, 1).at(0, 0) if name in ('mistwood', 'amberwood') else box(.152, .07, 1.2+(.05*(i % 2) if name == 'pearlcove' else 0), .03, col(i), 'none' if name in ('cloudisles', 'crystaloasis') else 'wood'); q.solid[:] = False; s.put(q.turn(z=-k*.10), x+k*.82, up(k), z)
            if name == 'snowlantern' and i % 2 == 0: s.put(O(.07, .022, .15+.05*(i % 3), c=SNOW, nu=11, nv=5, solid=False), x+k*.82, up(k)+.035, z+(.38 if i % 4 else -.38))
        rail = {'pearlcove': '#f1dcb0', 'starlitgrove': t['trim'], 'cloudisles': GOLD, 'dewmeadow': '#fffaf0', 'crystaloasis': '#efad78', 'mistwood': dark(t['wood'], .15), 'amberwood': t['trim'], 'snowlantern': t['wood']}[name]; post = {'cloudisles': SNOW, 'dewmeadow': '#fffaf0', 'pearlcove': '#c9a27a'}.get(name, t['trim'])
        for q in two:
            if name == 'crystaloasis':
                for i in range(7): k = (i-3)/3; s.put(B(.31, .36, .15, rail, .05), x+k*.86, .12+up(k), z+q*.64); s.put(flatpoly([(-.07, 0), (0, -.07), (.07, 0), (0, .07)], ['#37aaa4', '#f2694f', WHITE][i % 3], .002), x+k*.86, .16+up(k), z+q*.64+.076)
                for k in two: s.put(O(.12, .1, .12, c='#37aaa4', nu=14, nv=8), x+k*.9, .4, z+q*.64)
                continue
            sag = .11 if name == 'pearlcove' else 0; pts = [(x+k*.9, .42+.09*(1-k*k)-(sag*abs(sin(k*pi))), z+q*.62) for k in np.linspace(-1, 1, 9)]; s.put(tube(pts, .032 if sag else .042, rail, sides=8, layer='none'))
            if name in ('starlitgrove', 'cloudisles', 'dewmeadow'): s.put(tube([(a, b-.2, c) for a, b, c in pts], .024, rail, sides=6, layer='none')); s.put(join([tb([(x+k*.9, .02, z+q*.62), (x+k*.9, .42+.09*(1-k*k), z+q*.62)], .02, rail, 6) for k in (-.75, -.5, -.25, .25, .5, .75)]))
            for k in (-1, 0, 1):
                s.put(tube([(0, -.12, 0), (0, .5, 0)], .06, post, sides=9, seg=1), x+k*.9, .04*(1-k*k), z+q*.62); y = .54+.04*(1-k*k)
                top = {'starlitgrove': lambda: star(.12, GLOW, .3, glow=.7).at(0, .05), 'cloudisles': lambda: O(.11, .1, .1, c=[f[0], f[2]][k == 0], nu=13, nv=9), 'dewmeadow': lambda: s.bloom(t['flowers'][k+1], .13).at(0, .0, .02), 'snowlantern': lambda: join([O(.1, .065, .1, c=SNOW, nu=12, nv=7)]), 'mistwood': lambda: L([(.03, -.05), (.12, -.03), (.12, .02), (.06, .08), (0, .09)], f[0] if k else f[3], 14), 'amberwood': lambda: O(.09, .085, .09, c='#c98446', nu=12, nv=8)+L([(.1, .0), (.105, .04), (.05, .08), (0, .1)], t['trim'], 12)}.get(name, lambda: O(.09, .08, .09, c=f[3 if k else 0], nu=12, nv=8)); s.put(top(), x+k*.9, y, z+q*.62)
            if name == 'snowlantern': s.put(join([O(.03, .04, .03, c=['#ffd25a', '#ff6f7f', '#7fe0b0', '#8ac6ff'][i % 4], nu=8, nv=6, glow=.85).at(x-.75+i*.25, .36+.09*(1-((i-3)/3)**2), z+q*.62+.035) for i in range(7)]))
        s.bridge_at = (x, z)

    # ---------- Camino ----------
    def slab(s, k, g):
        """Una losa del camino, de unos 45 cm y casi a ras de suelo."""
        t = s.t; n = s.name; rx, rz = .22+.05*g.random(), .17+.05*g.random(); stone = lambda c, **q: ball(rx, .035, rz, c=c, nu=12, nv=6, lump=.06, seed=k, layer='none', p=2.6, **q); base = mix(C(t['path']), [mix(C(t['edge']), [1, 1, 1], .35), C(t['rock']), C(WHITE)][k % 3], .45); disc = lambda r, c, y, m=16: oval(0, 0, r, r, c, y, n=m).turn(x=-pi/2)
        if n == 'mistwood' and k % 3: r = .2+.05*g.random(); w = mix(C(t['wood']), C('#fff0d0'), .45); return join([L([(r, -.02), (r, .012), (r*.93, .02), (0, .02)], t['dark'], 18), disc(r*.9, w, .022), disc(r*.6, mix(w, C(t['wood']), .35), .023), disc(r*.5, w, .024), disc(r*.24, mix(w, C(t['wood']), .35), .025), disc(r*.14, w, .026)])
        if n == 'starlitgrove' and k % 4 == 0: q = np.arange(10)*pi/5; m = np.where(np.arange(10) % 2 == 0, .27, .165); pts = np.stack([np.sin(q)*m, np.cos(q)*m], 1); return join([flatpoly(pts, '#ffe9a0', .012, glow=.35).turn(x=-pi/2), flatpoly(pts*1.18, '#8f7fd8', .006).turn(x=-pi/2)])
        if n == 'cloudisles': return stone(mix(C(['#ffc4d6', '#ffe3b0', '#c4e6ff', '#d3f0cf', '#e0d2ff'][k % 5]), [1, 1, 1], .35))
        if n == 'crystaloasis': c = ['#37aaa4', '#f6e6c4', '#f2694f', '#ffc45a'][k % 4]; p = [(cos(a)*.21, sin(a)*.21) for a in np.arange(6)*pi/3]; return join([flatpoly(p, soft(c, .15), .014).turn(x=-pi/2), flatpoly([(a*.62, b*.62) for a, b in p], WHITE if k % 4 != 1 else '#37aaa4', .017).turn(x=-pi/2), flatpoly([(a*.36, b*.36) for a, b in p], soft(c, .15), .02).turn(x=-pi/2), L([(.235, -.02), (.235, .008), (0, .01)], '#d99a68', 6)])
        if n == 'amberwood' and k % 5 == 0: return join([stone(base)]+[s.leaf(.16, .07, t['leaf'][(k+i) % 3], 1.5).turn(y=i*2.3+k).at(.05*i, .02, .04) for i in range(2)])
        if n == 'snowlantern': return join([stone(mix(C('#b98d66'), C(t['rock']), .5+.3*(k % 2))), O(rx*.6, .02, rz*.4, c=SNOW, nu=10, nv=5).at(-rx*.45, .022, -rz*.45)])
        return stone(base)
    def paving(s, g):
        """Losas sueltas, o pasarela de tablas en la playa."""
        if s.name == 'pearlcove':
            wood = ['#e3bd8c', '#efcfa3', '#d6ad7a', '#ead9bd']; done = []
            for j, (a, b) in enumerate(s.PATH):
                a, b = np.array(a, float), np.array(b, float); l = np.linalg.norm(b-a); d = (b-a)/l; n = int(l/.17)
                for i in range(n+1):
                    p = a+d*(i*l/n)
                    if any(np.hypot(*(p-q)) < .4 for q, r in done if r != j) or s.wet(p[:1], p[1:])[0] < 1.55 or p[1] > 12.6 or p[1] < 1.95: continue
                    done.append((p, j)); s.put(box(.145, .04, .78+.07*((i*7) % 3), .014, mix(C(wood[(i*3+j) % 4]), [1, 1, 1], .06*(i % 2)), 'wood', solid=False), p[0], .0, p[1], -np.arctan2(d[1], d[0])+.03*sin(i*2.1))
            return
        slabs = []
        for k in range(700):
            x, z = g.uniform(-3.2, 5), g.uniform(1.9, 12.5)
            if s.path_dist(np.array([x]), np.array([z]))[0] > .27 or s.wet(np.array([x]), np.array([z]))[0] < 1.9 or any(np.hypot(x-a, z-b) < .47 for a, b in slabs): continue
            slabs.append((x, z)); p = s.slab(k, g); p.solid[:] = False; s.put(p, x, -.016 if s.name not in ('mistwood', 'crystaloasis', 'starlitgrove') else .0, z, g.random()*3)

    # ---------- Árboles de acompañamiento ----------
    def second(s, i=0):
        """La otra especie de cada hogar, para que el fondo no sea un solo árbol repetido."""
        t = s.t; n = s.name; L_ = t['leaf']
        if n in ('mistwood', 'amberwood', 'dewmeadow'):       # abedul de tronco claro
            c = [L_[1], '#f7c648', '#c4e37a'][('mistwood', 'amberwood', 'dewmeadow').index(n)]; q = tb([(0, -.08, 0), (.03, .7, 0), (-.02, 1.5, 0)], [.13, .1, .07], '#f6efe2', 11, 3); p = [q]+[box(.09, .025, .02, .006, '#6b5548', 'none').turn(y=a).at(sin(a)*.1, y, cos(a)*.1) for a, y in ((.2, .3), (-.5, .52), (.5, .8), (0, 1.05))]; return join(p+[s.clump(r, c if j % 2 else mix(C(c), [1, 1, .8], .15), 7, i*7+j, 1.25).at(a, y, b) for j, (a, y, b, r) in enumerate(((0, 1.9, 0, .5), (.28, 1.55, .12, .36), (-.27, 1.6, .1, .38), (0, 2.45, 0, .34)))])
        if n == 'pearlcove': return join([s.tuft(.9, L_[j % 3]).turn(y=j).at(cos(j*2.1)*.22, 0, sin(j*2.1)*.22) for j in range(3)]+[s.bloom(t['flowers'][j % 3], .16).at(cos(j*2.1)*.3, .5, sin(j*2.1)*.3) for j in range(3)])
        if n == 'starlitgrove':     # sauce de bolas luminosas
            p = [L([(.24, -.08), (.13, .15), (.1, .9), (.14, 1.3)], '#7a68b8', 12, layer='wood'), s.clump(.75, '#58b7bd', 10, i, .8).at(0, 1.75)]; return join(p+[q for j in range(9) for a in (j*.7+i,) for q in (tb([(cos(a)*.6, 1.7, sin(a)*.6), (cos(a)*.78, 1.3, sin(a)*.78), (cos(a)*.76, .85-.1*(j % 3), sin(a)*.76)], .03, '#7fd6cf', 5, 2, sway=.3), O(.06, c=GLOW, nu=9, nv=7, glow=.8).at(cos(a)*.76, .8-.1*(j % 3), sin(a)*.76))])
        if n == 'cloudisles': c = ['#ff9fbd', '#a9dcff', '#ffe08a'][i % 3]; return join([tb([(0, -.08, 0), (0, 1.3, 0)], .07, SNOW, 10), O(.62, .62, .16, c=c, nu=24, nv=13).at(0, 1.75), ]+[tb([(cos(a)*r, 1.75+sin(a)*r, z) for a, r in zip(np.linspace(0, 4.6*pi, 34), np.linspace(.05, .55, 34))], .035, SNOW, 6) for z in (.13,)])
        if n == 'snowlantern': b = '#8a6a5a'; return join([tb([(0, -.08, 0), (.04, .8, 0), (0, 1.6, .02), (.05, 2.2, 0)], [.15, .11, .07, .03], b, 10, 3, layer='wood')]+[q for j, (a, y, l) in enumerate(((.3, .9, .7), (2.4, 1.05, .75), (4.3, 1.25, .6), (1.3, 1.5, .5), (3.4, 1.65, .5), (5.4, 1.45, .55))) for q in (tb([(0, y, 0), (cos(a)*l*.6, y+l*.35, sin(a)*l*.6), (cos(a)*l, y+l*.8, sin(a)*l)], [.05, .035, .015], b, 7, 2, layer='wood'), O(l*.22, .05, .07, c=SNOW, nu=10, nv=6).turn(z=.5).turn(y=-a).at(cos(a)*l*.6, y+l*.41, sin(a)*l*.6))])
        return join([tb([(0, -.1, 0), (.12, .8, 0), (.1, 1.7, 0)], [.17, .13, .11], '#c98a56', 11, 3)]+[ring(.15-.01*j, .018, '#a56c3e', .25+j*.28, 11).at(.03+.02*j) for j in range(5)]+[s.leaf(1.1, .2, L_[j % 3], .95, 7).turn(y=j*2*pi/8+.2).at(.1, 1.65) for j in range(8)]+[O(.08, c='#f2694f', nu=9, nv=7).at(.1+cos(a)*.15, 1.56, sin(a)*.15) for a in (.6, 1.6, 4.2)])

    # ---------- Seto del fondo ----------
    def hedge(s, g):
        n = s.name; t = s.t
        for i in range(1, 13, 3):
            x, z = -6.6+i*1.1, -10.1-.3*(i % 2); y = float(s.height(np.array([x]), np.array([-10.2]))[0]); r = .5+.2*g.random(); k = (i*5) % 3
            if n == 'pearlcove' and k == 0: p = join([s.rock(r*.8, i, False).at(0, r*.3)]+[s.coral(['#ff8f86', '#ffb58a', '#f7a3c4'][i % 3], .6, i).at(.4, 0, .3)])
            elif n == 'crystaloasis' and k == 0: p = join([s.rock(r*.95, i, False).at(0, r*.35), s.crystal(['#6fe0d6', '#ff9db6', '#ffcf73'][i % 3], .75, i, .15).at(.5, 0, .3)])
            elif n == 'starlitgrove' and k == 0: p = join([s.bush(r, i, False), s.crystal(['#a9c4ff', '#dcaaff', '#9fe9ff'][i % 3], .85, i, .35).at(.35, 0, .45)])
            elif n == 'cloudisles' and k != 1: p = s.cloud(r*1.15, i)
            elif n == 'amberwood' and k == 0: p = join([s.hay(.52).at(0, 0, .1), s.pumpkin(.22, i).at(.62, 0, .35)])
            elif n == 'snowlantern': p = join([s.bush(r, i, False)]+[O(r*a, r*.24, r*.62, c=SNOW, nu=14, nv=8).at(b*r, r*h, .02) for a, b, h in ((.78, 0, 1.3), (.5, -.85, .9), (.5, .86, .86))]+[O(.06, c='#f04c5e', nu=9, nv=7).at(cos(q)*r*.7, r*(.75+.3*sin(q*3)), r*.75) for q in (.5, 1.4, 2.4)])
            else: p = s.bush(r, i, i % 3 != 1)
            s.put(p, x, y, z)
    def hay(s, r):
        """Bala de paja redonda, tumbada."""
        c = '#eec35a'; p = [tb([(-r*.62, r, 0), (r*.62, r, 0)], r, c, 24, 1, caps=False)]+[tb([(q, r+cos(a)*r*1.01, sin(a)*r*1.01) for a in np.linspace(0, 2*pi, 23)], .022, '#c98f35', 5, caps=False) for q in (-r*.3, r*.3)]
        for q in two: p += [oval(0, r, r, r, '#f7d884', r*.62, n=24).turn(y=q*pi/2)]+[tb([(cos(a)*k, r+sin(a)*k, r*.63) for a, k in zip(np.linspace(0, 6*pi, 40), np.linspace(.04, r*.9, 40))], .014, '#d9a544', 4, caps=False).turn(y=q*pi/2)]
        return join(p)

    # ---------- Rincones del prado: uno grande a la izquierda y otro a la derecha del arroyo ----------
    def corners(s):
        """Piezas (forma, x, z, radio) para el prado de delante. Aquí la criatura no entra: es decorado con historia."""
        return getattr(s, 'corner_'+s.name)()
    def seat(s, l=.9, r=.15): w = s.t['wood']; return join([tb([(-l/2, r, 0), (l/2, r, 0)], r, dark(w, .3), 12, layer='wood')]+[oval(0, 0, r*.88, r*.88, mix(C(w), [1, 1, .9], .45), .003).turn(y=k*pi/2).at(k*l/2, r) for k in two]+[oval(0, 0, r*.5, r*.5, mix(C(w), [1, 1, .9], .15), .005).turn(y=k*pi/2).at(k*l/2, r) for k in two])
    def fern(s, r, i=0): L_ = s.t['leaf']; return join([s.leaf(r*(1.1+.2*(j % 2)), r*.2, L_[(i+j) % 3], 1.1, 6).turn(y=j*2*pi/7+i) for j in range(7)])
    def corner_mistwood(s):
        t = s.t; f = t['fabric']; w = dark(t['wood'], .2); a = np.linspace(0, 2*pi, 15)
        stump = [L([(1.0, -.05), (.78, .12), (.68, .5), (.66, .95), (.72, 1.05), (.6, 1.06), (0, 1.02)], w, 26, layer='wood'), oval(0, 0, .6, .6, mix(C(t['wood']), [1, 1, .9], .45), 1.065, n=26).turn(x=-pi/2).at(0, 0), oval(0, 0, .42, .42, mix(C(t['wood']), [1, 1, .9], .2), 1.069, n=24).turn(x=-pi/2), oval(0, 0, .36, .36, mix(C(t['wood']), [1, 1, .9], .45), 1.073, n=24).turn(x=-pi/2), oval(0, 0, .16, .16, mix(C(t['wood']), [1, 1, .9], .2), 1.077, n=18).turn(x=-pi/2), s.door(.4, .6, f[2], t['trim']).at(0, .04, .72), on(s.eye(.11, t['trim']), .85, .67, .66), on(s.eye(.09, t['trim']), -.8, .68, .55)]
        stump += [on(join([O(.2-.03*j, .05, .13, c=[f[0], f[3]][j % 2], nu=14, nv=7), O(.16-.03*j, .03, .1, c='#fff3d9', nu=12, nv=6).at(0, -.03)]), 1.5+j*.16, .72, .45+.2*j) for j in range(3)]+[tb([(cos(q)*.95, 0, sin(q)*.95), (cos(q)*1.25, -.03, sin(q)*1.25)], [.14, .05], w, 8, layer='wood') for q in (.3, 1.0, 2.2, 3.4, 4.4, 5.5)]+[s.mushlamp(.34, .2, f[0]).at(.12, 1.06, .1), s.mushlamp(.22, .13, f[3]).at(-.22, 1.06, -.05)]
        ring_ = [s.mushlamp(.2+.07*(i % 3), .11+.03*(i % 2), [f[0], f[3], '#e9b8c9'][i % 3]).at(cos(q)*.95, 0, sin(q)*.7) for i, q in enumerate(np.arange(9)*2*pi/9)]+[L([(.2, -.02), (.17, .2), (.18, .26), (0, .26)], w, 14, layer='wood'), oval(0, 0, .15, .15, mix(C(t['wood']), [1, 1, .9], .45), .263, n=16).turn(x=-pi/2), carve('mug', f[2]).size(.5).at(.05, .26, .02)]
        return [(join(stump), -3.5, 10.8, 1.25), (join(ring_), 4.7, 10.7, 1.1), (s.seat(1.3, .2), -1.75, 11.9, .7), (s.fern(.45, 1), -5.3, 10.2, .45), (s.fern(.4, 2), -2.1, 10.2, .4), (s.fern(.45, 4), 6.1, 9.9, .4), (s.fern(.4, 3), 3.4, 11.7, .4)]
    def corner_dewmeadow(s):
        t = s.t; f = t['fabric']; w = t['wood']; wheel = lambda r: join([tb([(0, r+cos(a)*r, sin(a)*r) for a in np.linspace(0, 2*pi, 21)], .035, '#fffaf0', 7, caps=False), O(.05, .06, .06, c=GOLD, nu=9, nv=7).at(0, r)]+[tb([(0, r-cos(a)*r, -sin(a)*r), (0, r+cos(a)*r, sin(a)*r)], .02, '#fffaf0', 5) for a in np.arange(4)*pi/4])
        cart = [B(1.5, .36, .84, f[0], .06, 'wood').at(0, .56), B(1.56, .07, .9, '#fffaf0', .03).at(0, .74)]+[wheel(.34).at(k*.42, 0, q*.5) for k in (-1, 1) for q in two]+[tb([(-.72, .5, q*.3), (-1.25, .28, q*.24)], .035, w, 7, layer='wood') for q in two]
        cart += [O(.24, .2, .2, c=t['leaf'][i % 3], nu=12, nv=8).at(-.55+.22*i, .82+.06*(i % 2), .16*(-1)**i) for i in range(6)]+[s.bloom(t['flowers'][i % 3], .15+.03*(i % 2)).at(-.62+.14*i, 1.02+.05*(i % 3), .24-.18*(i % 3)) for i in range(10)]+[tb([(k*.66, .74, 0), (k*.66, 1.55, 0)], .03, '#fffaf0', 7) for k in two]+[B(.2, .05, 1.0, [f[0], '#fffaf0'][i % 2], .02).turn(z=0).at(-.7+i*.2, 1.58+.09*sin((i+.5)/8*pi)) for i in range(8)]
        pole = [tb([(0, -.05, 0), (0, 2.0, 0)], .045, '#fffaf0', 9), s.bloom(f[3], .2).at(0, 2.05), O(.2, .06, .2, c=t['leaf'][1], nu=16, nv=7).at(0, 1.92)]
        for i in range(8): a = i*pi/4; c = [f[0], f[3], '#8fd3ff', '#fffaf0'][i % 4]; u = np.linspace(0, 1, 8); P = np.stack([np.stack([np.cos(a)*(.08+.95*u**1.2)-np.sin(a)*q, 1.9-1.55*u+.12*np.sin(u*pi), np.sin(a)*(.08+.95*u**1.2)+np.cos(a)*q], -1) for q in (-.05, .05)], 1); pole += [sheet(P, c, 'none', solid=False, sway=.25), tb([(cos(a)*1.03, 0, sin(a)*1.03), (cos(a)*1.03, .38, sin(a)*1.03)], .025, w, 6), O(.04, c=c, nu=8, nv=6).at(cos(a)*1.03, .4, sin(a)*1.03)]
        hive = join([L([(.3, 0), (.3, .06), (0, .06)], w, 16, layer='wood')]+[O(r, .085, r, c=['#ffc93c', '#ffdb70'][i % 2], nu=18, nv=7).at(0, .12+i*.12) for i, r in enumerate((.25, .27, .24, .18, .1))]+[oval(0, .14, .06, .06, INK, .262)])
        return [(join(cart), -3.6, 10.7, 1.15), (join(pole), 4.75, 10.75, 1.15), (s.hay(.42).turn(.5), -1.8, 11.6, .6), (hive, -5.5, 11.6, .4), (s.tall(1, 1.0), -5.35, 10.0, .3), (s.tall(1, 1.15), -5.0, 9.75, .3), (hive.copy().size(.85), 3.55, 11.9, .35)]
    def corner_pearlcove(s):
        t = s.t; f = t['fabric']; u = np.linspace(-1, 1, 17); v = np.linspace(0, pi, 11); U, V_ = np.meshgrid(u, v); W = .46*np.sqrt(np.clip(1-U**4, 0, 1)); hull = np.stack([U*1.15, .46-.44*np.sin(V_)*np.clip(1-U**6, 0, 1)+.16*U**2, np.cos(V_)*W], -1); cc = np.array([C(f[0]) if y < .27 else C(WHITE) if y < .38 else C(t['roof']) for y in hull[..., 1].ravel()])
        boat = [sheet(hull, cc, 'none')]+[tb([(a, .47+.16*a*a/1.32, q*.46*np.sqrt(max(0, 1-(a/1.15)**4))) for a in np.linspace(-1.12, 1.12, 15)], .035, t['trim'], 7) for q in two]+[B(.2, .05, .84, w_, .02, 'wood').at(x, .38) for x, w_ in ((-.45, t['wood']), (.35, t['wood']))]+[tb([(-.7, .62, .4), (.9, .52, .66)], .025, t['wood'], 6), O(.18, .025, .08, c=t['wood'], nu=11, nv=6).at(1.0, .52, .67)]
        k_ = 10; a = np.arange(k_+1)*2*pi/k_; par = [tb([(0, -.05, 0), (.16, 1.75, 0)], .03, WHITE, 8)]
        for i in range(k_):
            r_ = np.linspace(0, 1, 5); q = np.linspace(a[i], a[i+1], 4); R, Q = np.meshgrid(r_, q); par.append(sheet(np.stack([R*np.cos(Q)*.98, -.5*R**2, R*np.sin(Q)*.98], -1), [f[0], WHITE][i % 2], 'none').turn(z=-.1).at(.16, 1.78))
        par += [O(.05, c=f[3]).at(.165, 1.8), box(.62, .03, 1.3, .012, f[2], 'none').at(-.42, .02, .25), box(.63, .032, .14, .012, WHITE, 'none').at(-.42, .021, .6), box(.63, .032, .14, .012, WHITE, 'none').at(-.42, .021, -.1), s.cushion(.4, .14, .24, f[3]).at(-.42, .1, -.28)]
        castle = join([O(.42, .1, .36, c='#ecc88c', nu=16, nv=7).at(0, .02)]+[q for x, z, r, h in ((0, 0, .13, .42), (-.22, .08, .09, .28), (.22, .06, .09, .3), (.02, .22, .08, .2)) for q in (L([(r, 0), (r*.92, h)], '#f0d09a', 14), L([(r*1.12, h-.02), (r*1.12, h+.05), (0, h+.05)], '#e6bf80', 10), cone(r*.8, r*1.5, '#f0d09a', 12).at(0, h+.05))for q in (q.at(x, 0, z),)]+[tb([(0, .62, 0), (0, .85, 0)], .01, WHITE, 5), flatpoly([(0, .74), (.15, .79), (0, .85)], f[0], .004)])
        board = lambda c, k: join([O(.2, .82, .035, c=c, nu=18, nv=15, p=2.3).at(0, .75), box(.03, 1.4, .075, .01, WHITE, 'none').at(0, .75), oval(0, 1.1, .1, .1, k, .04)]).turn(x=-.12)
        return [(join(boat).turn(z=-.1), -3.6, 10.5, 1.3), (join(par), 4.6, 10.6, 1.0), (castle, -1.75, 11.4, .5), (board('#ffcb62', f[0]), 5.95, 9.95, .3), (board('#62c4c8', WHITE), 6.35, 10.35, .3), (s.coral('#ff8f86', .5, 3), -5.6, 11.4, .4), (star(.22, '#ff9d6e', .22).turn(x=-pi/2).at(0, .03), 3.5, 11.9, .3)]
    def corner_starlitgrove(s):
        a = np.linspace(-2.05, 2.05, 21); r = np.interp(np.abs(a), [0, 1, 1.6, 2.05], [.3, .26, .14, .02]); moon = [tube([(-cos(q)*.95, .98+sin(q)*.95, 0) for q in a], r, '#ffe59a', sides=14, seg=1, layer='none', glow=.45), face(.42, True, .3).at(-.93, 1.0)]+[O(.06, .06, .02, c='#f3cf74', nu=10, nv=6).at(-.8, .55, .27), O(.045, .045, .02, c='#f3cf74', nu=10, nv=6).at(-.72, 1.5, .23)]
        moon += [tb([(.32, 1.72, 0), (.32, 1.25, 0)], .008, WHITE, 5), star(.17, GLOW, .3, glow=.9).at(.32, 1.12), tb([(.02, 1.85, 0), (.02, .98, 0)], .008, WHITE, 5), star(.11, '#cfe2ff', .3, glow=.7).at(.02, .92), s.cushion(.7, .24, .46, s.t['fabric'][0]).at(.0, .13, .14), s.cushion(.4, .32, .16, s.t['fabric'][3]).turn(x=-.3).at(-.12, .32, -.02), O(1.1, .06, .55, c='#c9bcf5', nu=26, nv=6).at(-.1, 0, .05)]
        circ = [s.crystal(['#a9c4ff', '#dcaaff', '#9fe9ff'][i % 3], .5+.2*(i % 3), i, .4).at(cos(q)*.95, 0, sin(q)*.72) for i, q in enumerate(np.arange(7)*2*pi/7+.3)]+[flatpoly(np.stack([np.sin(np.arange(10)*pi/5)*np.where(np.arange(10) % 2 == 0, .6, .3), np.cos(np.arange(10)*pi/5)*np.where(np.arange(10) % 2 == 0, .6, .3)], 1), '#ffe9a0', .02, glow=.6).turn(x=-pi/2), tb([(cos(q)*.66, .015, sin(q)*.66) for q in np.linspace(0, 2*pi, 25)], .018, '#cfe2ff', 5, caps=False, glow=.5)]
        t = s.t; tel = join([tb([(0, .72, 0), (cos(q)*.3, 0, sin(q)*.3)], .025, t['trim'], 6) for q in (pi/2, pi/2+2.1, pi/2+4.2)]+[join([tb([(0, 0, -.35), (0, 0, .35)], [.07, .11], '#efe6ff', 12), tb([(0, 0, .33), (0, 0, .42)], .135, GOLD, 12), tb([(0, 0, -.36), (0, 0, -.44)], .05, GOLD, 9)]).turn(x=-.6).at(0, .84)])
        fall = join([O(.55, .07, .42, c='#6d62b5', nu=18, nv=6), O(.4, .075, .3, c='#8f84d8', nu=16, nv=6), star(.3, GLOW, .4, glow=1.).turn(x=-.5, z=.4).at(0, .3)]+[star(.07, GLOW, .3, glow=.7).at(cos(q)*.5, .08, sin(q)*.4) for q in (.4, 2.0, 3.9, 5.2)])
        return [(join(moon), -3.4, 10.7, 1.25), (join(circ), 4.7, 10.7, 1.1), (tel, -1.75, 11.5, .4), (fall, -5.5, 11.3, .6), (s.crystal('#dcaaff', .7, 5, .35), -5.4, 9.8, .35), (s.crystal('#9fe9ff', .6, 2, .35), 6.2, 9.8, .3)]
    def corner_cloudisles(s):
        f = s.t['fabric']; col = [f[0], SNOW, '#98d4fa', SNOW, '#ffd76a', SNOW]; n = 12; bal = []
        for i in range(n):
            q = np.linspace(i*2*pi/n, (i+1)*2*pi/n, 4); v = np.linspace(0, 1, 13); Q, V_ = np.meshgrid(q, v); R = .92*np.sin(np.clip(V_*pi*.93, 0, pi))**.72*(1-.16*(1-V_)); R = np.where(V_ > .97, .2, R)*(1+.03*np.abs(np.sin((Q-i*2*pi/n)*n/2))); bal.append(sheet(np.stack([np.cos(Q)*R, 2.95-V_*1.75, np.sin(Q)*R], -1), col[i % 6], 'none'))
        bal += [ring(.24, .03, GOLD, 1.2, 18), B(.5, .36, .5, '#e2a76a', .07, 'knit').at(0, .38), B(.56, .08, .56, '#c98a52', .035).at(0, .57), flame(.55).at(0, .95)]+[tb([(k*.22, .58, q*.22), (k*.18, 1.2, q*.15)], .012, WHITE, 5) for k in two for q in two]+[O(.09, .12, .09, c=f[2], nu=10, nv=8).at(k*.3, .42, .28) for k in two]+[tb([(.2, .4, 0), (.75, .02, .3)], .012, '#e2c49a', 5), O(.045, c=GOLD, nu=8, nv=6).at(.75, .03, .3)]
        pond_ = [O(1.0, .08, .72, c=SNOW, nu=26, nv=7), oval(0, 0, .82, .56, '#bfe8ff', .083, n=26).turn(x=-pi/2)]+[join([O(.15, .1, .2, c=c, nu=14, nv=9), O(.09, c=c, nu=12, nv=9).at(0, .17, .15), O(.035, .02, .05, c='#ff9f45', nu=8, nv=5).at(0, .15, .25), O(.014, c=INK, nu=6, nv=5).at(.05, .2, .215), O(.014, c=INK, nu=6, nv=5).at(-.05, .2, .215)]).turn(a).at(x, .12, z) for c, a, x, z in ((SNOW, .5, -.25, .05), ('#ffd3e0', -.7, .3, -.08))]
        candy = join([s.second(0).size(.62)]); sofa = join([s.cloud(.42, 3)])
        return [(join(bal), -3.5, 10.6, 1.05), (join(pond_), 4.7, 10.7, 1.05), (sofa, -1.75, 11.5, .6), (candy, -5.6, 10.0, .35), (s.second(1).size(.52), -5.2, 11.6, .35), (s.second(2).size(.6), 6.2, 9.9, .3)]
    def corner_amberwood(s):
        t = s.t; f = t['fabric']; fire = [O(.13, .1, .11, c=t['rock'], nu=11, nv=7, lump=.08, seed=i).at(cos(a)*.38, .04, sin(a)*.38) for i, a in enumerate(np.arange(9)*2*pi/9)]+[tb([(cos(a)*.26, .03, sin(a)*.26), (0, .34, 0)], .05, t['dark'], 7, layer='wood') for a in np.arange(5)*2*pi/5]+[flame(1.25).at(0, .08)]+[s.seat(1.0, .16).turn(y=a+pi/2).at(cos(a)*1.0, 0, sin(a)*.92) for a in (.55, pi-.55, -pi/2)]+[tb([(cos(a)*.95, .3, sin(a)*.85), (cos(a)*.3, .55, sin(a)*.3)], .012, t['wood'], 5) for a in (1.1, 2.1)]+[O(.05, .04, .045, c=WHITE, nu=9, nv=7).at(cos(a)*.32, .555, sin(a)*.32) for a in (1.1, 2.1)]+[tb([(k*.5, 0, 0), (k*.46, .95, 0)], .025, t['trim'], 6) for k in two]+[tb([(-.52, .93, 0), (.52, .93, 0)], .025, t['trim'], 6), tb([(0, .93, 0), (0, .8, 0)], .01, INK, 5), O(.13, .1, .13, c='#5b6472', nu=14, nv=9).at(0, .72), ring(.13, .016, '#7b8594', .76, 14)]
        crate = lambda c: join([B(.56, .06, .42, t['wood'], .015, 'wood').at(0, .04)]+[B(.56, .08, .03, mix(C(t['wood']), [1, 1, .9], .15*(j % 2)), .012, 'wood').at(0, .09+j*.1, q*.2) for j in range(3) for q in two]+[B(.03, .3, .42, t['trim'], .012, 'wood').at(k*.28, .17) for k in two]+[O(.08, .075, .08, c=c, nu=10, nv=8).at(-.18+.12*(i % 4), .3+.05*(i//8), -.12+.12*((i//4) % 3)) for i in range(12)])
        stack = join([crate('#d83f34'), crate('#f0b53a').turn(.15).at(.66, 0, .12), crate('#9fbe4c').turn(-.1).at(.3, .36, 0)]); hay = join([s.hay(.46), s.hay(.4).turn(.8).at(.95, 0, .25), s.pumpkin(.24, 0).at(.3, 0, .72), s.pumpkin(.17, 3).at(.72, 0, .78)])
        return [(join(fire), -3.4, 10.75, 1.25), (hay, 4.3, 10.6, 1.15), (stack, -1.95, 11.9, .6), (s.pumpkin(.3, 1), -5.6, 10.2, .4), (s.pumpkin(.2, 2), -5.2, 9.75, .3), (s.pumpkin(.16, 0), 6.3, 10.0, .3), (s.bush(.36, 2), -5.4, 11.8, .5)]
    def corner_snowlantern(s):
        t = s.t; f = t['fabric']; ice = '#dff2fd'; ig = O(1.0, .92, 1.0, c=ice, nu=34, nv=14, half=True); dome = [ig]
        for j, y in enumerate((.24, .47, .67, .82)): r = np.sqrt(1-(y/.92)**2); dome.append(ring(r*1.002, .012, '#a9cfe8', y, 30)); dome += [tb([(cos(a)*r*1.0, y, sin(a)*r*1.0), (cos(a)*r0*1.0, y0, sin(a)*r0*1.0)], .01, '#a9cfe8', 4) for y0 in ((0, .24, .47, .67)[j],) for r0 in (np.sqrt(1-(y0/.92)**2),) for a in np.arange(9)*2*pi/9+(j % 2)*.35]
        dome += [L([(.5, 0), (.5, .02)], ice, 20), tb([(cos(a)*.4, sin(a)*.5+.02, 0) for a in np.linspace(0, pi, 13)], .12, SNOW, 10, caps=False).at(0, 0, 1.12), arch(.6, .5, '#5a6f95', 1.06), oval(0, .22, .16, .16, '#ffd98a', 1.075, glow=.7), O(1.2, .06, 1.15, c=SNOW, nu=30, nv=6).at(0, 0, .1), tb([(.4, .8, -.1), (.44, 1.3, -.1)], .018, t['dark'], 6), flatpoly([(.44, 1.05), (.72, 1.15), (.45, 1.28)], f[0], -.1, sway=.3)]
        rink = [O(1.12, .05, .8, c=SNOW, nu=30, nv=6), O(.98, .056, .68, c='#a8dcf5', nu=28, nv=6)]+[tb([(cos(a)*r, .056, sin(a)*r*.6) for a in np.linspace(b, b+2.2, 9)], .007, WHITE, 4) for r, b in ((.6, 0), (.45, 2.4), (.7, 3.6), (.3, 5.0))]+[join([s.snowman().size(.62)]).at(-.7, 0, -.62)]+[O(.07, .05, .07, c=['#f04c5e', GOLD][i % 2], nu=9, nv=6, glow=.3).at(cos(a)*1.1, .06, sin(a)*.78) for i, a in enumerate(np.arange(14)*2*pi/14)]
        sled = [tb([(-.55, .06, q*.2), (.4, .06, q*.2), (.6, .16, q*.2), (.58, .3, q*.2)], .028, GOLD, 7, 3) for q in two]+[tb([(x, .06, q*.2), (x, .24, q*.2)], .02, GOLD, 6) for x in (-.4, .25) for q in two]+[B(1.0, .06, .5, f[0], .025).at(-.05, .26), s.gift(f[2], f[3], .3).at(-.3, .29), s.gift(f[3], f[0], .24).at(.08, .29, .05), s.gift(f[0], WHITE, .2).at(-.12, .58, 0)]+[tb([(.58, .3, 0), (.9, .12, .1), (1.05, .02, .15)], .012, f[0], 5, 2)]
        logs = join([s.seat(.8, .13).at(0, .26*j*.86, (-.27+.27*i+.135*j)) for j in range(3) for i in range(3-j)]+[O(.42, .07, .2, c=SNOW, nu=14, nv=7).at(0, .7, 0)])
        return [(join(dome), -3.5, 10.7, 1.3), (join(rink), 4.7, 10.75, 1.2), (join(sled).turn(-.5), -1.65, 11.5, .75), (logs, -5.75, 10.0, .55), (s.gift(f[0], WHITE, .3), -5.3, 11.7, .3)]
    def corner_crystaloasis(s):
        t = s.t; f = t['fabric']; te = '#37aaa4'; n = 12; tent = []
        for i in range(n):
            a = np.linspace(i*2*pi/n, (i+1)*2*pi/n, 3)+pi/n; prof = np.array([(0, 2.05), (.3, 1.62), (.72, 1.28), (1.12, 1.1), (1.12, .92)]); col = [f[0], '#fff5e0'][i % 2]; A, R = np.meshgrid(a, prof[:, 0]); Y = np.repeat(prof[:, 1:], 3, 1); tent.append(sheet(np.stack([np.sin(A)*R, Y, np.cos(A)*R], -1), col, 'none'))
            if i not in (0, 11, 10): A, Y = np.meshgrid(a, np.linspace(1.0, 0, 3)); tent.append(sheet(np.stack([np.sin(A)*1.06, Y, np.cos(A)*1.06], -1), [soft(f[0], .25), '#fff0d2'][i % 2], 'none'))
            tent.append(O(.045, c=GOLD, nu=8, nv=6).at(sin(a[0])*1.12, .9, cos(a[0])*1.12))
        tent += [O(.07, c=GOLD).at(0, 2.08), flatpoly([(0, 2.12), (.3, 2.22), (0, 2.34)], te, 0, sway=.3), tb([(0, 2.05, 0), (0, 2.36, 0)], .014, GOLD, 5), O(1.0, .03, 1.0, c=te, nu=28, nv=5), O(.86, .036, .86, c='#ffd98f', nu=26, nv=5), s.cushion(.44, .2, .4, f[2]).at(-.35, .13, .35), s.cushion(.44, .2, .4, f[0]).at(.2, .13, .1), s.cushion(.4, .18, .36, f[3]).at(.3, .12, .6), O(.16, c='#ffc45a', nu=12, nv=9, glow=.9).at(0, .95, 0), tb([(0, 1.5, 0), (0, 1.1, 0)], .01, INK, 5)]
        g = np.random.default_rng(4); rocks = [s.rock(.55, 3, False).at(-.55, .25, 0), s.rock(.62, 5, False).at(.6, .3, -.1), s.rock(.42, 7, False).at(-.42, .85, -.05), s.rock(.42, 8, False).at(.45, .95, -.1), O(.75, .26, .36, c=mix(C(t['rock']), [1, .9, .7], .25), nu=20, nv=10, lump=.05, seed=2).at(0, 1.35, -.08), s.crystal('#6fe0d6', .55, 1, .3).at(-.1, 0, .35), s.crystal('#ff9db6', .4, 2, .3).at(.32, 0, .5), s.crystal('#ffcf73', .4, 3, .3).at(1.05, 0, .35)]
        amph = lambda c, k: join([L([(.07, 0), (.14, .1), (.17, .22), (.12, .34), (.07, .4), (.1, .46), (0, .44)], c, 18), ring(.172, .014, WHITE, .22, 18), ring(.15, .01, WHITE, .29, 18)]).size(k)
        pots = join([amph('#d9764a', 1.5), amph(te, 1.15).at(.42, 0, .15), amph('#ffc45a', .9).at(.12, 0, .4)]); rug = join([box(1.1, .02, .7, .008, f[0], 'none').at(0, .012), box(.92, .024, .52, .008, '#fff0d2', 'none').at(0, .013), box(.74, .028, .34, .008, te, 'none').at(0, .014), s.print_(.12, 1).turn(x=-pi/2).at(0, .032), carve('kettle', te).size(.5).at(.22, .03, 0)])
        return [(join(tent), -3.5, 10.6, 1.25), (join(rocks), 4.7, 10.5, 1.2), (pots, -5.6, 11.4, .5), (rug, -1.75, 11.3, .6), (s.second(1).size(.95), -5.5, 9.9, .4), (s.second(2).size(.8), 6.3, 11.6, .4)]

    # ---------- Horizonte ----------
    def sights(s):
        """Lo que se adivina al fondo, detrás de la casa: (forma, x, z, hundido). Sale poco a poco de la bruma."""
        t = s.t; n = s.name; f = t['fabric']; hill = lambda r, h, c: O(r, h, r*.8, c=c, nu=26, nv=9, half=True); L_ = t['leaf']
        cot = lambda k=1.: join(getattr(s, 'cot_'+n)()[0]).size(k)
        if n == 'mistwood': return [(cot(1.25), -5.2, -13.6, .1), (cot(.9), 5.9, -13.0, .1), (hill(5, 2.2, t['ground'][1]), -9.5, -18.5, .3), (hill(6, 2.8, t['ground'][2]), 7.5, -19.5, .3)]
        if n == 'dewmeadow':
            m = [L([(.95, -.1), (.85, .4), (.6, 2.2), (.58, 2.3)], '#fffaf0', 24), cone(.78, .85, t['roof'], 22).at(0, 2.3), s.door(.5, .8, f[0], t['trim'], True).at(0, 0, .84), s.eye(.13, t['trim']).at(0, 1.4, .72), O(.13, c=GOLD).at(0, 2.35, .78)]
            for i in range(4): m.append(join([tb([(0, 0, 0), (0, 1.35, 0)], .035, t['trim'], 6), B(.36, .95, .03, '#fffaf0', .012).at(.16, .85), B(.03, .95, .045, t['trim'], .01).at(.34, .85), *[B(.36, .025, .045, t['trim'], .01).at(.16, .5+.24*j) for j in range(4)]]).turn(z=i*pi/2+.4).at(0, 2.35, .74))
            return [(join(m), -4.7, -13.4, .1), (cot(.95), 5.6, -13.2, .1), (hill(5.5, 2.0, t['ground'][1]), -9, -18.5, .3), (hill(6, 2.6, t['ground'][0]), 7, -19.5, .3)]
        if n == 'pearlcove':
            sail = lambda c: join([O(.75, .28, .32, c=t['wood'], nu=20, nv=8, p=2.5), B(1.3, .06, .5, WHITE, .02).at(0, .2), tb([(0, .2, 0), (0, 1.75, 0)], .03, t['trim'], 7), flatpoly([(.06, .34), (.72, .4), (.06, 1.68)], c, 0, sway=.1), flatpoly([(-.06, .42), (-.06, 1.5), (-.55, .45)], WHITE, 0, sway=.1)])
            return [(sail(f[0]), -7.4, -14.6, .1), (sail(f[3]).turn(.4), 6.8, -15.8, .1), (join([s.rock(1.1, 2, False).at(0, 0), s.rock(.8, 4, False).at(1.0, -.1, .2), cot(.9).at(.1, .75, 0)]), 2.6, -16.6, .35)]
        if n == 'starlitgrove':
            a = np.linspace(-2.05, 2.05, 21); moon = tube([(-cos(q)*1.9, sin(q)*1.9, 0) for q in a], np.interp(np.abs(a), [0, 1, 1.6, 2.05], [.62, .54, .3, .03]), '#ffe59a', sides=14, seg=1, layer='none', glow=.7); return [(moon.at(0, 3.4), 5.6, -16.5, 0), (cot(1.05), -5.3, -13.4, .1), (s.crystal('#a9c4ff', 3.0, 3, .4).size(1.5, 1, 1.5), -8.8, -15.5, .1), (s.crystal('#dcaaff', 2.6, 4, .4).size(1.5, 1, 1.5), 9.0, -14.6, .1), (hill(6, 2.4, t['ground'][2]), -1.5, -20.5, .3)]
        if n == 'cloudisles':
            arc = join([tb([(cos(a)*(5.2-.36*i), sin(a)*(5.0-.36*i), 0) for a in np.linspace(0, pi, 33)], .19, c, 7, caps=False) for i, c in enumerate(['#ff9db8', '#ffc58f', '#ffe88f', '#b3e8a4', '#9ed9ff', '#cbb8ff'])]); return [(arc, .4, -15.4, 1.2), (join([s.cloud(1.5, 1), s.cloud(1.1, 2).at(1.2, 0, .5)]), -4.8, -14.9, .5), (join([s.cloud(1.6, 1), s.cloud(1.1, 5).at(-1.2, 0, .5)]), 5.6, -14.9, .5), (cot(.95), -7.6, -11.6, .3)]
        if n == 'amberwood':
            w = '#b5422b'; barn = join([B(2.4, 1.5, 1.8, w, .05).at(0, .75), flatpoly([(-1.2, 0), (1.2, 0), (.75, .8), (0, 1.15), (-.75, .8)], w, .9).at(0, 1.48)]+[B(l, .1, 2.1, t['trim'], .04).turn(z=-k*a).at(k*x, y) for k in two for l, a, x, y in ((.95, 1.05, 1.02, 1.85), (.95, .43, .38, 2.45))]+[B(.9, 1.0, .05, WHITE, .02).at(0, .5, .9), B(.76, .86, .06, w, .02).at(0, .48, .91)]+[B(.06, 1.1, .05, WHITE, .01).turn(z=k*.7).at(0, .5, .945) for k in two]+[s.eye(.16, WHITE).at(0, 1.75, .92)]); return [(barn, -5.0, -13.6, .1), (join([s.hay(.6), s.hay(.5).at(1.3, 0, .2)]), -2.3, -12.6, .05), (cot(1.0), 5.8, -13.2, .1), (hill(6, 2.4, t['ground'][1]), -8, -19, .3), (hill(6, 2.8, t['ground'][2]), 7, -19.5, .3)]
        if n == 'snowlantern': peak = lambda r, h: join([L([(r, 0), (r*.62, h*.42), (r*.28, h*.78), (0, h)], '#9fbcd6', 9), L([(r*.44, h*.61), (r*.27, h*.80), (0, h*1.02)], SNOW, 9)]); return [(cot(1.15), -5.0, -13.2, .1), (cot(.95).turn(.3), 5.7, -13.4, .1), (peak(4.2, 4.6), -8.5, -19, .2), (peak(4.8, 5.4), 3.5, -21, .2), (peak(3.6, 3.8), 10, -18, .2)]
        pyr = lambda r, h, c: L([(r, 0), (r*.5, h*.5), (0, h)], c, 4); mesa = lambda r, h: join([L([(r, 0), (r*.8, h*.5), (r*.78, h), (0, h*1.02)], '#e88f63', 11), L([(r*.83, h*.42), (r*.81, h*.58)], '#f7bd8c', 11)]); return [(cot(1.1), -5.2, -13.3, .1), (mesa(2.4, 2.4), 7.6, -17.5, .2), (mesa(1.7, 3.2), 4.4, -19, .2), (mesa(2.8, 1.8), -9, -18.5, .2), (join([s.second(1), s.second(2).size(.8).at(1.1, 0, .3)]), 4.6, -12.9, .05)]
    def village(s):
        """Coloca horizonte y rincones."""
        for p, x, z, down in s.sights():
            y = float(s.height(np.array([x]), np.array([z]))[0]); y = -.2 if s.t['far'] == 'sea' else -1.3 if s.t['far'] == 'cloud' and z < -14 else y; s.taken.append((x, z, 1.3)); s.put(p, x, y-down, z).soft()
        for p, x, z, r in s.corners(): s.taken.append((x, z, r)); s.put(p, x, float(s.height(np.array([x]), np.array([z]))[0])+.02, z)
