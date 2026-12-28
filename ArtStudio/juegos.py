"""Los tres juegos con sitio propio: el estanque de cada hogar (pesca y coro de ranas), su cocina de cerca (cazuela) y las piezas sueltas que se mueven.
`python3 juegos.py [bioma…]` escribe `Art/play/pond_*.glb.gz`, `cook_*.glb.gz` y `play.glb.gz`. Mismas piezas y colores que la parcela."""
import json, os, sys
from kit import *
from themes import T
from glb import GLB
from ligero import slim, compact
from furniture import B, O, L, tb, ring, soft, two
from house import oval, flatpoly, face, WHITE, INK
from deco import carve
from world import World, OUT, SPAN
from estilo import dark, SNOW, GLOW, cone, on
PLAY = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build', 'mallas', 'play')
RX, RZ, CZ_ = 2.35, 2.95, .35                                                       # el agua: óvalo centrado en (0, CZ_)
def shore(x, z): a = np.arctan2(x, z-CZ_); e = 1+.035*np.sin(a*3+.8)+.025*np.sin(a*5+2); return np.hypot(x/RX, (z-CZ_)/RZ)/e

class Pond(World):
    def build(s): s.taken = []; s.place()
    def height(s, x, z): return np.zeros(np.shape(x))
    def place(s):
        t = s.t; k = list(T).index(s.name); g = np.random.default_rng(70+k); f = t['fabric']; w = t['wood']; far = t['far']
        # Suelo: prado, arena de orilla, fondo que se hunde y una loma suave al final
        a = np.linspace(0, 2*pi, 121); q = np.concatenate([np.linspace(0, .9, 8), np.linspace(.93, 1.3, 14), np.linspace(1.4, 4.6, 22)]); A, Q = np.meshgrid(a, q); e = 1+(.035*np.sin(A*3+.8)+.025*np.sin(A*5+2))*np.clip(2.4-Q, 0, 1)
        x, z = (np.sin(A)*Q*RX*e).ravel(), (CZ_+np.cos(A)*Q*RZ*e).ravel(); r = Q.ravel(); c = s.ground_color(x*1.3, z*1.3); sand = C(t['path']); edge = mix(sand, C(t['edge']), .3); deep = mix(C(t['water']), C('#1d5a78'), .42)
        c = np.where((r < 1.17)[:, None], edge, c); c = np.where((r < 1.13)[:, None], sand, c); c = np.where((r < .985)[:, None], mix(sand, C(t['water']), .55), c); c = np.where((r < .8)[:, None], mix(deep, C(t['water']), .45), c); c = np.where((r < .55)[:, None], deep, c)
        way = np.where(z < -2.6, np.abs(x+.22*np.sin(z*.9)), 9.); c = np.where((way < .5)[:, None], edge, c); c = np.where((way < .42)[:, None], sand, c)
        y = np.where(r < 1.02, -.12-.42*np.clip(1.0-r, 0, 1)**.7, .02*np.sin(x*1.7)*np.sin(z*1.3)*np.clip(r-1.3, 0, 1))+np.clip(-z-6.5, 0, 9)**1.4*.05
        v = np.stack([x, y, z], 1); fc = quads(len(q), 121); m = np.cross(v[fc[900, 1]]-v[fc[900, 0]], v[fc[900, 2]]-v[fc[900, 0]]); fc = fc if m[1] > 0 else fc[:, ::-1]; s.put(Part(v, normals(v, fc), fc, v[:, [0, 2]], c, 'none'))
        # Muelle: tablones, pilotes con cuerda y farol
        for i in range(9): z0 = -4.35+i*.27; s.put(B(1.5+.05*((i*7) % 3-1), .07, .24, mix(C(w), C(t['dark']), .12*(i % 3)), .03, 'wood'), .02*((i*5) % 3-1), .17, z0)
        for q_ in two: s.put(B(.09, .1, 2.4, dark(w, .3), .03, 'wood'), q_*.55, .1, -3.27)
        for q_ in two:
            for z0 in (-2.2, -4.2): s.put(L([(.1, -.6), (.1, .5), (.11, .53), (.06, .6), (0, .6)], t['trim'], 14, layer='wood'), q_*.8, 0, z0); s.put(ring(.108, .025, WHITE, .36, 14), q_*.8, 0, z0)
            s.put(tb([(q_*.8, .4, -2.2), (q_*.82, .22, -3.2), (q_*.8, .4, -4.2)], .022, '#f1dcb0', 7, 4))
        s.put(join(getattr(s, 'post_'+s.name)()).size(.95), 1.35, 0, -3.35); s.lamps.append((1.35, 1.0, -3.1, .9))
        s.put(s.basket(.2, 'spabasket', f[0], f[2]), -.52, .21, -3.75)
        # La casita y el bosque del fondo
        p, light = getattr(s, 'cot_'+s.name)(); s.put(join(p).size(1.5), -.35, 0, -7.1); s.lamps.append((-.3, light*1.3, -5.6, .9))
        tr = t['tree']; big = .95 if tr in ('pine', 'cactus') else .85
        for i, (x0, z0, k0) in enumerate(((-3.0, -4.6, 1.), (2.9, -5.6, 1.05), (-4.6, -7.6, 1.2), (4.9, -8.0, 1.2), (1.9, -9.4, 1.1), (-2.2, -10.2, 1.2), (-4.4, -1.6, .9), (4.5, -2.4, .95))): s.tree(x0, z0, big*k0, i*3+1)
        for i, (x0, z0) in enumerate(((2.5, -4.1), (-3.7, -3.2), (3.7, -4.0), (-1.9, -5.4), (-5.3, -5.0), (5.4, -5.5))): s.put(s.second(i).size(.8+.12*(i % 3)), x0, 0, z0)
        for (h, *_), x0, z0, k0 in zip(s.corners(), (-3.55, 3.5), (.6, 1.5), (.9, .85)): s.put(h.copy().size(k0), x0, 0, z0)
        # Orilla: piedras, juncos, matas y flores; el hueco del muelle queda libre
        for i in range(30):
            b = i*2*pi/30+.07*g.random(); r0 = 1.07+.05*g.random(); x0, z0 = sin(b)*RX*r0, CZ_+cos(b)*RZ*r0
            if abs(x0) < 1.0 and z0 < 0: continue
            if i % 3 == 0: s.put(s.rock(.13+.1*g.random(), 80+i, i % 2 == 0), x0, -.03, z0)
            elif i % 3 == 1 and z0 < 2.4: s.reeds(x0*1.0, z0, 3+i % 3, g)
            else: s.put(s.tall(i, .26+.12*(i % 3)), x0*1.08, 0, CZ_+(z0-CZ_)*1.07)
        for i in range(34):
            b, r0 = g.uniform(0, 2*pi), g.uniform(1.32, 2.1); x0, z0 = sin(b)*RX*r0, CZ_+cos(b)*RZ*r0
            if abs(x0) < 1.0 and z0 < 0 or np.hypot(x0+3.55, z0-.6) < 1.3 or np.hypot(x0-3.5, z0-1.5) < 1.2 or z0 > 4.6 or np.hypot(x0-1.35, z0+3.35) < .5 or z0 < -4.4 and abs(x0+.35) < 2.: continue
            s.put(s.bush(.24+.14*g.random(), i) if i % 3 == 0 else s.tall(i, .34+.14*(i % 3)) if i % 3 == 1 else s.fern(.2, i), x0, 0, z0)
        for i, (x0, z0) in enumerate(((-1.95, 3.75), (1.9, 3.95), (-1.0, 4.35), (.95, 4.45), (0, 4.6))): s.put(s.bush(.3+.05*(i % 2), i+2) if i % 2 else s.tall(i+3, .46), x0, 0, z0)
        # Nenúfares de adorno, pegados a la orilla: los peces y las ranas necesitan el centro
        for i, (b, r0, k0) in enumerate(((.95, .84, .3), (1.32, .87, .22), (-1.0, .85, .27), (-1.45, .86, .21), (2.2, .84, .24), (-2.25, .84, .26))): x0, z0 = sin(b)*RX*r0, CZ_+cos(b)*RZ*r0; s.put(lily(k0, t, i).turn(y=i*1.7), x0, -.052, z0)
        if far == 'cloud':
            for i in range(9): b = -1.9+i*.48; s.put(s.cloud(.8+.2*(i % 3), i, 16, 10), sin(b)*10, -.1, -4-cos(b)*7)
        a = np.linspace(0, 2*pi, 73); R_ = np.linspace(0, 1.03, 14); B_, Q = np.meshgrid(a, R_); e = 1+.035*np.sin(B_*3+.8)+.025*np.sin(B_*5+2); v = np.stack([np.sin(B_)*Q*RX*e, np.full(Q.shape, -.075), CZ_+np.cos(B_)*Q*RZ*e], -1).reshape(-1, 3); fc = quads(14, 73); m = np.cross(v[fc[200, 1]]-v[fc[200, 0]], v[fc[200, 2]]-v[fc[200, 0]]); fc = fc if m[1] > 0 else fc[:, ::-1]
        s.water.append((v, np.tile([0, 1, 0], (len(v), 1)), fc, v[:, [0, 2]], np.stack([np.clip((Q.ravel()-.9)/.1, 0, 1)*.8, np.zeros(Q.size)], 1)))
        s.anchor('stand', 0, .21, -2.55); s.anchor('shelf', 0, -.075, CZ_)
    def reeds(s, x, z, n, g):
        t = s.t
        for i in range(n):
            h = .55+.35*g.random(); dx, dz = g.uniform(-.14, .14), g.uniform(-.1, .1); q = tb([(0, -.1, 0), (dx*.4, h*.5, 0), (dx, h, dz)], [.016, .013, .009], '#7aa552', 6, 2).sway(.5, 0, h); s.put(q, x+dx, 0, z+dz)
            if i % 2 == 0: s.put(O(.036, .1, .036, c=t['fabric'][0] if s.name in ('cloudisles', 'starlitgrove') else '#9a6238', nu=10, nv=8).sway(.5, -h, h), x+dx*2, h+.02, z+dz*2)
        s.put(join([s.leaf(.55+.12*i, .05, t['leaf'][i % 3], .5, 5).turn(y=i*1.9) for i in range(4)]), x, -.02, z)

def lily(r, t, i=0, bloom=True):
    """Hoja de nenúfar con su muesca y sus nervios; a veces, flor."""
    a = np.linspace(.22, 2*pi-.22, 27); q = np.linspace(0, 1, 6); A, Q = np.meshgrid(a, q); y = .012+.03*Q**6; v = np.stack([np.sin(A)*Q*r, y, np.cos(A)*Q*r], -1).reshape(-1, 3); fc = quads(6, 27); m = np.cross(v[fc[60, 1]]-v[fc[60, 0]], v[fc[60, 2]]-v[fc[60, 0]]); fc = fc if m[1] > 0 else fc[:, ::-1]
    base = mix(C(t['leaf'][i % 3]), C('#58b46a'), .4); c = np.where((np.abs(np.sin(A.ravel()*4.5)) < .12)[:, None], mix(base, [1, 1, .8], .35), base); c = np.where((Q.ravel() > .9)[:, None], mix(base, [1, 1, .85], .3), c); p = [Part(v, normals(v, fc), fc, v[:, [0, 2]], c, 'none')]
    if bloom and i % 2 == 0: h = t['flowers'][i % 3]; p += [O(r*.3, r*.09, r*.13, c=h if j < 6 else soft(h, .5), nu=9, nv=5).turn(z=.55 if j < 6 else 1.0).at(r*(.2 if j < 6 else .1), .05+.02*(j > 5)).turn(y=j*2*pi/6+(j > 5)*.5) for j in range(11)]+[O(r*.1, c='#ffd24a', nu=9, nv=6).at(0, .09)]; p = [p[0]]+[q_.at(r*.25, 0, -r*.2) for q_ in p[1:]]
    return join(p)

class Kitchen(World):
    """La encimera vista de cerca: tabla a la izquierda, fogón a la derecha y, detrás, quien cocina delante de su pared de siempre."""
    def build(s): s.taken = []; s.place()
    def place(s):
        t = s.t; f = t['fabric']; w = t['wood']; top = t['kitchenTop']; base = t['kitchen']; W = 5.2
        for i in range(2): s.put(s.panel(W/2+1, 3.6, 'kitchen'), -W/2-1+i*(W/2+1), -1.0, -2.05)
        s.put(B(W+2, .12, 2.6, t['floor'][0], .02, 'wood'), 0, -1.06, -1.2)
        for i in range(7): s.put(B(W+3, .08, .37, mix(C(t['floor'][0]), [1, .97, .9], .1*(i % 3)), .02, 'wood', sub=.5), 0, -1.78, .95+i*.38)
        s.put(O(1.5, .035, .62, c=f[1], nu=36, nv=6), 0, -1.735, 1.75); s.put(O(1.24, .036, .46, c=soft(f[1], .4), nu=36, nv=6), 0, -1.73, 1.75)
        # Encimera con canto de madera y puertas
        s.put(B(W+1.4, .11, 1.62, top, .045, 'none', sub=.4), 0, -.055, .02); s.put(B(W+1.4, .035, 1.6, dark(top, .12), .015), 0, -.125, .0); s.put(B(W+1.3, 1.6, 1.44, base, .04, 'none', sub=.4), 0, -.93, .0); s.put(B(W+1.3, .16, 1.36, dark(base, .3), .02), 0, -1.72, .0)
        for i in range(6):
            x0 = -2.75+i*1.1; s.put(B(.96, .3, .06, soft(base, .22), .05), x0, -.36, .74); s.put(B(.96, .98, .06, soft(base, .22), .05), x0, -1.06, .74); s.put(B(.74, .76, .05, soft(base, .06), .05), x0, -1.06, .765); s.put(O(.045, c=f[3], nu=12, nv=8), x0, -.36, .8); s.put(O(.045, c=f[3], nu=12, nv=8), x0+(.36 if i % 2 == 0 else -.36), -.72, .8)
        # Tabla de cortar, con su mango
        s.put(B(1.44, .07, .92, mix(C(w), [1, .95, .75], .35), .03, 'wood', sub=.3), -1.0, .035, .16); s.put(tb([(cos(a)*.1, .035, sin(a)*.1) for a in np.linspace(0, 2*pi, 17)], .03, w, 8, layer='wood'), -1.82, 0, .16); s.put(B(1.3, .012, .035, dark(w, .1), .005), -1.0, .071, .55)
        # Fogón encastrado con sus mandos
        s.put(B(1.2, .035, 1.05, '#5b5560', .06), 1.0, .012, .05); s.put(B(1.12, .02, .97, '#6d6674', .05), 1.0, .03, .05); s.put(ring(.37, .03, '#3e3944', .06, 24), 1.0, 0, .02)
        for i in range(8): b = i*pi/4; s.put(B(.16, .035, .035, '#3e3944', .012).turn(y=-b), 1.0+cos(b)*.4, .065, .02+sin(b)*.4)
        # Detrás: estante con tarros, cazos colgados, ventana y guirnalda
        s.put(s.window(1.15, .95, seed=2), -1.25, 1.05, -2.02); s.put(B(2.2, .08, .32, w, .035, 'wood'), 1.3, .98, -1.88)
        for q in two: s.put(B(.07, .16, .22, t['trim'], .03, 'wood'), 1.3+q*.85, .87, -1.9)
        jars = ['#ff9a6b', '#ffd66b', '#a9d76f', '#e58fb0', '#fff1d2']
        for i in range(5): h = .22+.05*(i % 3); x0 = .45+i*.42; s.put(L([(.1, 0), (.115, .03), (.115, h), (.085, h+.03)], mix(C(jars[i]), [1, 1, 1], .15), 18), x0, 1.02, -1.87); s.put(L([(.1, 0), (.1, .05), (.03, .07), (0, .07)], w, 16, layer='wood'), x0, 1.05+h, -1.87); s.put(B(.12, .09, .01, WHITE, .004), x0, 1.02+h*.5, -1.752)
        s.put(tb([(.45, .62, -1.9), (2.15, .62, -1.9)], .022, f[3], 8))
        for i in range(4): x0 = .6+i*.46; s.put(tb([(0, 0, 0), (0, -.26, .01)], .016, t['trim'], 7), x0, .62, -1.87); s.put([O(.1, .12, .025, c='#e0a35c', nu=16, nv=9), O(.11, .11, .05, c=f[0], nu=16, nv=9), O(.075, .13, .03, c='#cfd6de', nu=14, nv=9), O(.12, .1, .05, c=f[2], nu=16, nv=9)][i], x0, .27, -1.86)
        s.bunting((-2.6, 1.98, -1.95), (2.9, 1.98, -1.95), 11, .1); s.lights((-2.6, 1.75, -1.7), (2.9, 1.75, -1.7), 10, .09)
        # Encimera viva: fruta, planta, aceite y paño; todo fuera de donde se toca
        s.put(s.basket(.24), -2.05, .0, -.42); s.put(s.pot(.13, 1), -1.42, 0, -.55); s.put(L([(.08, 0), (.095, .04), (.095, .2), (.035, .3), (.03, .4), (.045, .42), (0, .42)], '#d9b23c', 16), 1.98, 0, -.42); s.put(L([(.08, 0), (.09, .04), (.07, .22), (.03, .27), (0, .28)], f[0], 16), 2.2, 0, -.3)
        s.put(join([B(.5, .02, .34, f[1], .01), B(.5, .022, .05, f[0], .01).at(0, .001, .1), B(.5, .022, .05, f[0], .01).at(0, .001, -.1)]).turn(y=.25), 2.02, .012, .42)
        s.lamps.append((-.2, 1.5, -.9, .8)); s.lamps.append((1.8, 1.6, -1.2, .6)); s.anchor('stand', 0, -.4, -1.28); s.anchor('board', -1.0, .072, .14); s.anchor('pot', 1.0, .075, .02)

def puff(pts, c, t=.034):
    """Aleta: contorno redondeado y algo mullida, igual por las dos caras y más oscura en el borde."""
    p = np.array(pts, float); p = p[::-1] if (p[:, 0]*np.roll(p[:, 1], -1)-np.roll(p[:, 0], -1)*p[:, 1]).sum() < 0 else p
    for _ in range(3): q = np.roll(p, -1, 0); p = np.stack([p*.78+q*.22, p*.22+q*.78], 1).reshape(-1, 2)
    m = p.mean(0); n = len(p); rings = [(k, z*t*np.sqrt(1-k*k)) for z in (1, -1) for k in ((.45, .8) if z > 0 else (.8, .45))]; order = [rings[0], rings[1], (1., 0.), rings[2], rings[3]]
    v = np.concatenate([[[*m, t]]]+[np.column_stack([m+(p-m)*k, np.full(n, z)]) for k, z in order]+[[[*m, -t]]]); i = np.arange(n); j = (i+1) % n; f = [np.column_stack([np.zeros(n, int), 1+i, 1+j])]
    for r in range(len(order)-1): a, b = 1+r*n, 1+(r+1)*n; f += [np.column_stack([a+i, b+i, b+j]), np.column_stack([a+i, b+j, a+j])]
    z = 1+(len(order)-1)*n; f.append(np.column_stack([np.full(n, len(v)-1), z+j, z+i])); f = np.concatenate(f); edge = np.concatenate([[0], *[np.full(n, k) for k, _ in order], [0]]); q = Part(v, normals(v, f), f, v[:, :2], c, 'none', solid=False); d = dark(c, .2)
    return q.shade(lambda _, k: k+(np.asarray(d)-k)*np.clip((edge-.55)/.45, 0, 1)[:, None]*.7)
def fish(id):
    """Un pez de largo 1 mirando a +X. Cada especie se reconoce por la silueta."""
    F = puff
    def body(c, belly, l=.36, h=.2, d=.13, x=.06): q = O(l, h, d, c=c, nu=26, nv=16).at(x); q.v[:, 1:] *= (1-.45*np.clip((x-q.v[:, 0])/l, 0, 1)**1.5)[:, None]; q.n = normals(q.v, q.f); b = C(belly); return q.shade(lambda v, k: np.where((v[:, 1] < -.2*h)[:, None], b, k))
    def eyes(x, y, z, r=.05): return [q for k in two for q in (O(r, c='#ffffff', nu=12, nv=8).at(x, y, k*z), O(r*.72, c=INK, nu=10, nv=8).at(x+r*.32, y, k*(z+r*.42)), O(r*.25, c='#ffffff', nu=7, nv=5).at(x+r*.62, y+r*.34, k*(z+r*.95)))]
    def tail(c, w=.2, h=.2, x=-.28, cut=.08): return F([(x+.06, .035), (x-w, h), (x-w+cut, 0), (x-w, -h), (x+.06, -.035)], c)
    def fin(c, x=.04, y=.17, w=.2, h=.13): return F([(x+w*.5, y-.03), (x+w*.2, y+h), (x-w*.6, y+h*.55), (x-w*.5, y-.05)], c)
    side = lambda c, x=.12, k=1: [O(.1*k, .012, .055*k, c=c, nu=11, nv=6).turn(z=-.5, y=q*.9).at(x, -.05, q*.13) for q in two]; blush = lambda x=.3, z=.09, y=-.05: [O(.035, .022, .012, c='#ff9d9d', nu=9, nv=6).at(x, y, k*z) for k in two]
    stripes = lambda c, xs, h, d, x0, l: [tb([(x, h*q*cos(a), d*q*sin(a)) for a in np.linspace(0, 2*pi, 19)], .016, c, 6) for x in xs for q in (np.sqrt(max(.05, 1-((x-x0)/l)**2))*(1-.45*np.clip((x0-x)/l, 0, 1)**1.5)*1.0,)]
    if id == 'gota': p = [body('#58c4ec', '#d8f5ff', .33, .22, .16), tail('#2f9fd8', .18, .17), fin('#2f9fd8', .02, .2, .16, .1)]+side('#2f9fd8')+eyes(.27, .05, .115)+blush(.3, .11)
    elif id == 'almendra': p = [body('#c98a4e', '#f6dcab', .4, .15, .11), tail('#9c6432', .17, .15), fin('#9c6432', .02, .13, .26, .09)]+side('#9c6432')+eyes(.34, .035, .075, .042)+[O(.05, .018, .03, c='#a86d38', nu=9, nv=6).at(x, .1, z) for x, z in ((.2, .05), (.05, -.05), (-.1, .04))]
    elif id == 'rayado': p = [body('#ffc940', '#fff3c4', .32, .24, .11), tail('#ff8a4a', .18, .18), fin('#ff8a4a', .0, .2, .28, .16)]+stripes('#3f5d8f', (-.08, .06, .2), .24, .115, .06, .32)+side('#ff8a4a')+eyes(.29, .05, .08)
    elif id == 'globo': g = [tb([(x*.27, y*.27, z*.27), (x*.37, y*.37, z*.37)], [.018, .003], '#e88a5c', 6) for i in range(26) for th in (i*2.39996,) for y in (1-2*(i+.5)/26,) for r in (np.sqrt(1-y*y),) for x, z in ((cos(th)*r, sin(th)*r),) if x < .6]; p = [O(.3, .29, .28, c='#ffb27a', nu=26, nv=17).at(.02).shade(lambda v, k: np.where((v[:, 1] < -.05)[:, None], C('#fff1dc'), k)), tail('#e88a5c', .14, .12, -.26, .05)]+g+side('#e88a5c', .02, .9)+eyes(.22, .09, .17, .06)+blush(.25, .19, -.02)
    elif id == 'luna': p = [body('#f4eccb', '#fffdf0', .3, .27, .1), tail('#ffd86a', .2, .25, -.2, .1), fin('#ffd86a', .02, .24, .2, .1)]+[O(.05, .05, .012, c='#ffe58a', glow=.8, nu=11, nv=7).at(x, y, k*z) for k in two for x, y, z in ((.05, .09, .095), (-.08, -.03, .085), (.12, -.09, .09))]+side('#ffd86a')+eyes(.26, .04, .07)
    elif id == 'farolillo': p = [body('#4a4f9c', '#8f93dd', .28, .23, .18), tail('#6e74cf', .16, .15), tb([(.24, .2, 0), (.32, .38, 0), (.46, .36, 0)], .014, '#6e74cf', 7, 4), O(.065, c='#fff0a0', nu=14, nv=9, glow=1.).at(.48, .33)]+side('#6e74cf')+eyes(.25, .06, .125, .06)+[O(.022, c='#bff3ff', nu=8, nv=6, glow=.9).at(x, -.02, k*.17) for k in two for x in (-.02, .08)]
    elif id == 'paraguas': p = [body('#7fa6e8', '#e4eeff', .33, .16, .12, .04), tail('#5a7fd0', .15, .13)]+[O(.24, .16, .2, c='#ff8f8f', nu=24, nv=9, half=True).at(.02, .1), O(.028, c='#ffd24a', nu=9, nv=6).at(.02, .27)]+[O(.075, .035, .07, c='#fff3dc', nu=10, nv=6).at(.02+cos(b)*.19, .1, sin(b)*.16) for b in np.arange(8)*pi/4]+side('#5a7fd0', .1)+eyes(.28, .02, .085)
    elif id == 'petalo': p = [body('#ffb3cc', '#fff0f5', .32, .19, .12)]+[O(.13, .075, .02, c=['#ff8fb4', '#ffd0df'][i % 2], nu=13, nv=8).turn(z=q).at(-.34-.03*abs(q), .1*q, 0) for i, q in enumerate((-1.1, -.5, 0, .5, 1.1))]+[O(.055, .03, .03, c='#ff8fb4', nu=10, nv=6).turn(z=.7+j*.5).at(.0+.05*j, .19, 0) for j in range(-1, 2)]+side('#ff8fb4')+eyes(.28, .04, .085)+blush(.31, .085)
    elif id == 'sol': p = [body('#ff9d3c', '#ffe9a8', .36, .22, .13), tail('#ff6f3c', .2, .22)]+[flatpoly([(-.035, 0), (.035, 0), (0, .12)], '#ffd23f', .0).turn(z=-q).at(.04+sin(q)*.24, cos(q)*.19, z_) for q in (-.9, -.45, 0, .45, .9) for z_ in (.008,)]+[flatpoly([(-.035, 0), (.035, 0), (0, .12)], '#ffd23f', .0).turn(y=pi).turn(z=-q).at(.04+sin(q)*.24, cos(q)*.19, -.008) for q in (-.9, -.45, 0, .45, .9)]+side('#ff6f3c')+eyes(.31, .05, .085)
    elif id == 'hoja': p = [body('#d9773a', '#ffd9a0', .33, .18, .07), F([(-.2, .02), (-.34, .2), (-.4, .1), (-.52, .12), (-.44, 0), (-.52, -.12), (-.4, -.1), (-.34, -.2), (-.2, -.02)], '#b4482e'), fin('#e8a13c', .02, .15, .34, .13), tb([(-.2, 0, .066), (.16, .0, .074)], .008, '#a4512a', 5), tb([(-.2, 0, -.066), (.16, .0, -.074)], .008, '#a4512a', 5)]+side('#e8a13c')+eyes(.29, .035, .055, .042)
    elif id == 'copo': p = [body('#dff3ff', '#ffffff', .3, .19, .13), tail('#8fc8ee', .19, .2)]+[flatpoly([(-.03, 0), (.03, 0), (0, .15)], '#8fc8ee', z_).at(x, .15-abs(x)*.12, 0) for x in (-.1, 0, .1) for z_ in (.0,)]+[flatpoly([(-.03, 0), (.03, 0), (0, .15)], '#8fc8ee').turn(y=pi).at(x, .15-abs(x)*.12, -.002) for x in (-.1, 0, .1)]+[tb([(-cos(b)*.055, -sin(b)*.055, k*.13), (cos(b)*.055, sin(b)*.055, k*.13)], .008, '#6fb4e2', 5) for k in two for b in (0, pi/3, 2*pi/3)]+side('#8fc8ee')+eyes(.26, .045, .09)+blush(.29, .09)
    else:       # la abuela del estanque: larga, bigotuda y con manchas
        p = [body('#fff4e2', '#ffffff', .44, .17, .13, .0), tail('#ff7a4a', .2, .2, -.34, .1), fin('#ff7a4a', -.02, .14, .34, .1)]+[O(a_, .03, b_, c='#ff7a4a', nu=13, nv=6).at(x, y, z) for x, y, z, a_, b_ in ((.12, .145, 0, .13, .08), (-.14, .13, .02, .1, .06))]+[tb([(.41, -.04, k*.05), (.5, -.1, k*.12), (.52, -.17, k*.13)], .009, '#e0a35c', 6, 3) for k in two]+side('#ffb08a', .16, 1.2)+eyes(.34, .045, .085, .042)+blush(.37, .085)+[tb([(.29, .1, k*.09), (.36, .115, k*.085)], .009, '#c9b8a4', 5) for k in two]
    return join(p).soft()

def frog(i):
    """Ranas del coro, de la grave a la aguda. La garganta y la boca van aparte porque se mueven."""
    c = ['#5fa85a', '#7cc25c', '#58b99c', '#a7cf52', '#ffb45e'][i]; belly = mix(C(c), [1, 1, .85], .62); k = [1.22, 1.08, .98, .88, .76][i]; d = dark(c, .16)
    p = [O(.27, .21, .24, c=c, nu=26, nv=17, p=2.2).at(0, .2).shade(lambda v, q: np.where(((v[:, 2] > .07) & (v[:, 1] < .19))[:, None], belly, q))]+[O(.1, c=c, nu=16, nv=11).at(q*.13, .4, .06) for q in two]+[O(.075, c='#ffffff', nu=14, nv=10).at(q*.135, .415, .1) for q in two]+[O(.05, c=INK, nu=12, nv=9).at(q*.13, .418, .142) for q in two]+[O(.016, c='#ffffff', nu=7, nv=5).at(q*.13+.018, .438, .185) for q in two]
    p += [tb([(q*.2, .1, -.02), (q*.33, .13, .05), (q*.25, .02, .17)], [.075, .06, .035], d, 10, 3) for q in two]+[O(.028, .014, .045, c=d, nu=8, nv=5).turn(y=a).at(q*.26+sin(a)*.05, .012, .2+cos(a)*.03) for q in two for a in (-.6, 0, .6)]+[tb([(q*.14, .13, .17), (q*.13, .02, .25)], [.034, .026], c, 8, 2) for q in two]+[O(.03, .016, .012, c='#ff9d9d', nu=9, nv=6).at(q*.2, .29, .165) for q in two]+[tb([(-.09, .275, .222), (0, .25, .236), (.09, .275, .222)], .009, dark(c, .5), 6, 4)]
    t = [[L([(.2, 0), (.19, .03), (.12, .05), (.11, .19), (0, .2)], '#5d4a7a', 20).at(0, .45, .0), ring(.122, .018, '#ffd24a', .52, 16)],                                                       # chistera del bajo
         [L([(.15, 0), (.1, .13), (.045, .25), (0, .3)], '#e8604f', 20).turn(z=.12).at(0, .44, .0), ring(.15, .024, '#ffffff', .455, 16), O(.05, c='#ffffff', nu=11, nv=8).at(-.035, .755)]+[O(.026, .026, .012, c='#ffd24a', nu=9, nv=6).at(x, y, z) for x, y, z in ((.03, .56, .095), (-.055, .5, .12), (.075, .49, .11))],   # gorro de fiesta
         [q for j in range(7) for a in (j*2*pi/7,) for q in (O(.045, .03, .045, c=['#ff8fb4', '#ffffff', '#ffd24a'][j % 3], nu=10, nv=6).at(cos(a)*.13, .5, sin(a)*.1+.02),)],                    # corona de flores
         [O(.13, .05, .13, c='#6bb2e8', nu=18, nv=8).at(0, .49, 0), O(.1, .07, .1, c='#6bb2e8', nu=16, nv=9).at(0, .52, 0), O(.03, c='#ffffff', nu=9, nv=6).at(0, .6, 0)],                              # boina
         [O(.07, .05, .025, c='#ff7a9a', nu=12, nv=8).turn(z=q*.4).at(q*.06, .51, .03) for q in two]+[O(.026, c='#ffffff', nu=9, nv=6).at(0, .505, .045)]][i]                                          # lazo
    return join(p+t).size(k).soft(), O(.13, .1, .1, c=mix(C(belly), [1, 1, 1], .35), nu=18, nv=12).size(k).soft(), join([O(.075, .05, .02, c='#8a2f3c', nu=14, nv=9), O(.045, .02, .014, c='#ff8f94', nu=10, nv=6).at(0, -.022, .012)]).size(k).soft(), k

def veg(id):
    """Lo que se corta en la tabla: una pieza tumbada a lo largo de X, de -.5 a .5, apoyada en y = 0."""
    X = lambda pts, c, n=30: L(pts, c, n).turn(z=-pi/2)
    def rib(p, k, a, axis=0):       # gajos alrededor de un eje
        i, j = [(1, 2), (0, 2)][axis]; t = np.arctan2(p.v[:, j], p.v[:, i]); e = 1-a*np.abs(np.sin(t*k/2))**.6*(-1)+0*t-a; p.v[:, i] *= e; p.v[:, j] *= e; p.n = normals(p.v, p.f); return p
    leaves = lambda x, c, n=4, r=.2, y=0, z=0: [O(r, .035, .08, c=mix(C(c), [1, 1, .7], (i % 2)*.18), nu=13, nv=7).at(-r*.8).turn(z=.25*cos(i*2.4), y=(i-(n-1)/2)*.45).at(x, y+.02*i, z) for i in range(n)]
    green = '#5f9e46'
    if id == 'zanahoria': p = [X([(0, -.5), (.12, -.49), (.165, -.4), (.16, -.2), (.125, .1), (.07, .38), (.025, .49), (0, .5)], '#ff8f33')]+[tb([(x, r*cos(a), r*sin(a)) for a in np.linspace(.3, 2.2+k, 9)], .008, '#df6f1c', 5) for x, r, k in ((-.33, .163, 1), (-.12, .152, .5), (.06, .13, 1.2), (.25, .098, .6))]+leaves(-.47, green, 5, .19)
    elif id == 'rabano': p = [X([(0, -.42), (.2, -.38), (.31, -.2), (.31, -.02), (.2, .18), (.07, .32), (.025, .46), (0, .5)], '#ee5f8c').shade(lambda v, c: c+(np.array([1, 1, 1])-c)*np.clip((v[:, 0]-.12)/.16, 0, 1)[:, None])]+leaves(-.38, green, 5, .24)
    elif id == 'lechuga': p = [O(.44, .3, .36, c='#c5e58c', nu=26, nv=17)]+[O(.24, .05, .2, c=['#8fce5c', '#a8da70', '#77ba4c'][i % 3], nu=16, nv=8).turn(x=.9, z=0).turn(y=i*2.4).at(.3*cos(-i*2.4+pi/2), -.16+.022*i, .25*sin(-i*2.4+pi/2)) for i in range(17)]
    elif id == 'fresa': p = [X([(0, -.42), (.18, -.41), (.31, -.28), (.31, -.1), (.22, .2), (.1, .42), (0, .48)], '#f2465a')]+[O(.018, .012, .012, c='#ffe08a', nu=7, nv=5).at(x, r*cos(a), r*sin(a)) for x, r in ((-.24, .315), (-.06, .3), (.12, .25), (.28, .185)) for a in np.arange(7)*2*pi/7+x*5]+[O(.04, .06, .14, c=green, nu=11, nv=6).at(0, 0, .13).turn(x=a).at(-.42) for a in np.arange(6)*pi/3]+[tb([(-.42, 0, 0), (-.54, .03, 0)], .025, green, 7)]
    elif id == 'guisante': p = [O(.5, .13, .11, c='#7cc24c', nu=30, nv=12)]+[O(.105, .11, .1, c='#a6dd68', nu=15, nv=10).at(x, .06) for x in (-.3, -.1, .1, .3)]+[tb([(-.48, 0, 0), (-.58, .05, 0)], .022, green, 7)]
    elif id == 'tomate': p = [rib(O(.4, .33, .4, c='#f0503c', nu=40, nv=20), 5, .08, 1)]+[O(.13, .018, .035, c=green, nu=11, nv=6).at(.11).turn(z=.12, y=a).at(0, .3) for a in np.arange(5)*2*pi/5]+[tb([(0, .28, 0), (.02, .4, 0)], .022, green, 7)]
    elif id == 'girasol': p = [O(.2, .045, .075, c=['#ffc928', '#ffdd55'][i % 2], nu=13, nv=7).at(.34).turn(y=a).at(0, .005*(i % 2)) for i, a in enumerate(np.arange(16)*pi/8)]+[O(.27, .1, .27, c='#7a4a2c', nu=26, nv=10)]+[O(.02, .012, .02, c='#a9713f', nu=7, nv=4).at(cos(i*2.4)*.052*np.sqrt(i), .1*np.sqrt(max(.05, 1-(.052**2*i)/.073)), sin(i*2.4)*.052*np.sqrt(i)) for i in range(1, 22)]
    elif id == 'maiz': p = [X([(0, -.42), (.13, -.4), (.165, -.2), (.155, .15), (.09, .42), (0, .5)], '#f4bd2f')]+[O(.036, .03, .034, c=['#ffd84f', '#ffe582'][(i+j) % 2], nu=8, nv=5).at(0, 0, 0).turn(x=0).at(x, r*cos(a), r*sin(a)) for i, x in enumerate(np.linspace(-.34, .4, 12)) for r in (np.interp(x, [-.4, -.2, .15, .42], [.13, .165, .155, .09]),) for j, a in enumerate(np.arange(11)*2*pi/11+(i % 2)*.28)]+[O(.27, .02, .1, c=['#8fc85c', '#6fae44'][k % 2], nu=16, nv=6).at(0, .15, 0).turn(x=k*pi/3+.4).at(-.36) for k in range(6)]
    elif id == 'arandano': p = [O(.17, .165, .17, c='#5a6fd0', nu=22, nv=14).at(x, 0, z) for x, z in ((-.33, .02), (0, -.03), (.33, .03))]+[O(.03, .014, .012, c='#36459a', nu=8, nv=5).at(.045).turn(y=a).at(x, .16, z) for x, z in ((-.33, .02), (0, -.03), (.33, .03)) for a in np.arange(5)*2*pi/5]
    elif id == 'calabaza': p = [rib(O(.46, .32, .44, c='#ff9a3a', nu=56, nv=20), 9, .13, 1)]+[tb([(.41*cos(b)*cos(a), .325*sin(b), .392*cos(b)*sin(a)) for b in np.linspace(-1.3, 1.35, 13)], .011, '#dd7420', 5) for a in np.arange(9)*2*pi/9]+[tb([(0, .22, 0), (.02, .36, 0), (.09, .43, 0)], [.06, .04, .045], '#7f9a4a', 9, 3)]
    elif id == 'melon': p = [O(.48, .36, .38, c='#b9dc84', nu=34, nv=20)]+[tb([(.485*sin(b), .365*cos(b)*cos(a), .385*cos(b)*sin(a)) for b in np.linspace(-1.45, 1.45, 15)], .012, '#7fb24e', 5) for a in np.arange(10)*pi/5]+[tb([(-.47, .02, 0), (-.58, .08, 0)], .025, green, 7)]
    elif id == 'estrella': q = X([(0, -.5), (.12, -.44), (.27, -.2), (.3, 0), (.27, .2), (.12, .44), (0, .5)], '#ffd23f', 60); t = np.arctan2(q.v[:, 2], q.v[:, 1]); e = .52+.6*np.abs(np.cos(t*2.5))**1.6; q.v[:, 1] *= e; q.v[:, 2] *= e; q.n = normals(q.v, q.f); p = [q, O(.04, .04, .04, c=green, nu=9, nv=6).at(-.48)]
    elif id == 'alcachofa': p = [O(.36, .28, .28, c='#7fa860', nu=22, nv=14)]+[O(.15, .028, .12, c=mix(C('#8fbf68'), C('#a87fb8'), .12*k), nu=13, nv=7).at(.04).turn(z=.32).at(-.26+k*.16, [.24, .28, .25, .17][k]).turn(x=a+k*.5) for k in range(4) for a in np.arange(7)*2*pi/7]+[tb([(-.3, 0, 0), (-.52, 0, 0)], .05, '#7fa860', 9)]
    elif id == 'pimiento': p = [rib(X([(0, -.36), (.2, -.4), (.3, -.28), (.3, -.05), (.24, .25), (.13, .44), (0, .46)], '#e8432f', 48), 4, .12, 0), tb([(-.36, 0, 0), (-.46, .02, 0), (-.54, .07, 0)], [.045, .03, .035], green, 9, 3)]
    elif id == 'seta': p = [X([(0, -.46), (.16, -.42), (.33, -.24), (.39, -.02), (.36, .04), (.1, .02), (0, .02)], '#d9593f'), X([(0, 0), (.13, .02), (.115, .25), (.15, .44), (0, .5)], '#fff3dc')]+[O(.05, .02, .05, c='#fff6e6', nu=11, nv=6).turn(z=1.0).at(x, r*cos(a), r*sin(a)).turn(x=0) for x, r in ((-.3, .28), (-.12, .37)) for a in np.arange(5)*2*pi/5+x*4]
    else: p = [O(.4, .26, .36, c='#8fc24c', nu=24, nv=14)]+[cone(.085-.0018*i, .15, '#b4dc62' if i % 2 else '#a2d054', 9).at(0, .0).turn(x=0).turn(z=-1.15*np.sqrt(i/34)).turn(y=i*2.4).at(cos(-i*2.4)*.38*np.sqrt(i/34), .24*np.sqrt(1-.9*i/34)-.03, sin(-i*2.4)*.33*np.sqrt(i/34)) for i in range(34)]
    q = join(p).soft(); q.v[:, 1] -= q.v[:, 1].min(); return q
def loose():
    """Piezas sueltas: aparejos, utensilios y lo que se corta."""
    t = T['mistwood']; f = t['fabric']; wood = '#c98a53'; q = {}
    for id in ('gota', 'almendra', 'rayado', 'globo', 'luna', 'farolillo', 'paraguas', 'petalo', 'sol', 'hoja', 'copo', 'abuela'): q['fish_'+id] = fish(id)
    for i in range(5):
        b, th, m, k = frog(i); q[f'frog_{i}'] = b; q[f'throat_{i}'] = th; q[f'mouth_{i}'] = m
    for i in range(5): q[f'pad_{i}'] = lily(.52, T[['mistwood', 'dewmeadow', 'pearlcove', 'mistwood', 'dewmeadow'][i]], i*2+1, False)
    q['bobber'] = join([O(.085, .085, .085, c='#ff5f52', nu=18, nv=12).at(0, .03).shade(lambda v, k: np.where((v[:, 1] < .02)[:, None], C('#ffffff'), k)), tb([(0, .1, 0), (0, .22, 0)], [.02, .012], '#ffd24a', 8), O(.026, c='#ffd24a', nu=9, nv=6).at(0, .23)]).soft()
    q['pail'] = join([L([(.15, 0), (.19, .22), (.2, .24), (.185, .24), (.15, .05), (0, .05)], '#7fc0d8', 22), ring(.195, .014, '#ffffff', .235, 20), tb([(cos(a)*.19, .24+sin(a)*.17, 0) for a in np.linspace(0, pi, 13)], .011, '#8a6a4a', 6), O(.15, .012, .15, c='#57c1dd', nu=18, nv=5).at(0, .17)]).soft()
    a = np.linspace(0, 2*pi, 33); cop = '#e98a5a'
    q['pot'] = join([L([(.0, .0), (.4, .0), (.47, .04), (.5, .14), (.5, .42), (.53, .45), (.52, .475), (.485, .47), (.465, .42), (.455, .1), (.36, .05), (0, .05)], cop, 40), ring(.505, .02, soft(cop, .35), .3, 36)]+[tb([(k*.49, .36, -.1), (k*.62, .37, -.07), (k*.62, .37, .07), (k*.49, .36, .1)], .035, '#6b4a3a', 9, 3) for k in two]+[face(.32, False, .0).at(0, .2, .507)]).soft()
    for id in ('zanahoria', 'rabano', 'lechuga', 'fresa', 'guisante', 'tomate', 'girasol', 'maiz', 'arandano', 'calabaza', 'melon', 'estrella', 'alcachofa', 'pimiento', 'seta', 'romanesco'): q['cut_huerto_'+id] = veg(id)
    q['toque'] = join([L([(0, 0), (.3, 0), (.31, .02), (.3, .2), (.29, .22), (0, .22)], '#ffffff', 32), ring(.306, .018, f[0], .05, 30)]+[O(.19, .16, .19, c='#fffdf6', nu=18, nv=12).at(cos(a)*.2, .33, sin(a)*.2) for a in np.arange(7)*2*pi/7]+[O(.25, .17, .25, c='#ffffff', nu=20, nv=12).at(0, .41)]).soft()
    q['spoon'] = join([tb([(0, 0, 0), (0, .5, 0), (0, 1.02, 0)], [.03, .026, .034], wood, 10, 2, layer='wood'), O(.11, .15, .05, c=wood, nu=18, nv=11, layer='wood').at(0, -.09), O(.08, .11, .02, c=dark(wood, .2), nu=16, nv=8).at(0, -.09, .037)]).soft()
    q['knife'] = join([flatpoly([(-.3, 0), (.26, 0), (.36, .1), (.34, .2), (-.3, .2)], '#e9f0f6', .008), flatpoly([(-.3, 0), (.26, 0), (.36, .1), (.34, .2), (-.3, .2)], '#cfdbe6', .008).turn(y=pi).size(-1, 1, 1), B(.62, .03, .02, '#ffffff', .006).at(-.0, .012), B(.34, .1, .07, f[0], .035).at(-.46, .15), O(.016, .016, .04, c='#ffd24a', nu=8, nv=6).at(-.4, .15), O(.016, .016, .04, c='#ffd24a', nu=8, nv=6).at(-.52, .15)]).soft()
    q['knife'].f = np.concatenate([q['knife'].f, q['knife'].f[:, ::-1]]); q['knife'].solid = np.concatenate([q['knife'].solid]*2)
    q['shaker'] = join([L([(.0, 0), (.1, 0), (.115, .04), (.1, .24), (.11, .26)], '#ffffff', 22), O(.112, .08, .112, c=f[3], nu=22, nv=10).at(0, .28)]+[O(.013, .008, .013, c='#6b4a3a', nu=7, nv=5).at(cos(b)*.05, .352, sin(b)*.05) for b in np.arange(5)*2*pi/5]+[face(.1, False, 0).at(0, .14, .112)]).soft()
    q['brush'] = join([tb([(0, -.95, .03), (0, -.45, 0), (0, 0, 0), (0, .12, 0)], [.05, .045, .036, .05], f[2], 12, 3), B(.13, .3, .07, f[2], .035).at(0, .22)]+[tb([(x, y, .03), (x, y, .13)], .02, ['#ffffff', '#bfe6ff'][(i+j) % 2], 6) for i, x in enumerate((-.04, 0, .04)) for j, y in enumerate(np.linspace(.1, .34, 7))]).soft()
    q['sponge'] = join([B(.44, .17, .3, '#ffd65e', .07, seg=2)]+[O(.028, .012, .028, c='#eeb63a', nu=9, nv=5).at(x, .086, z) for x, z in ((-.13, .06), (.02, -.07), (.14, .05), (-.05, .09), (.1, -.09), (-.15, -.06))]+[O(.022, .022, .01, c='#eeb63a', nu=8, nv=5).at(x, y, .15) for x, y in ((-.12, .02), (.04, -.03), (.14, .03))]).soft()
    q['cup'] = join([L([(0, 0), (.13, 0), (.17, .36), (.15, .36), (.12, .03), (0, .03)], '#8fd3ea', 26), ring(.163, .014, '#ffffff', .35, 24), O(.145, .01, .145, c='#dff6ff', nu=20, nv=5).at(0, .29), face(.13, False, 0).at(0, .17, .155)]).soft()
    q['shower'] = join([L([(.045, .1), (.09, .06), (.21, .0), (.2, -.035), (0, -.035)], '#cfd8e2', 24), L([(.17, -.036), (.17, -.045), (0, -.046)], '#8fa3b8', 22), tb([(0, .09, 0), (0, .2, -.02), (0, .34, -.12), (0, .4, -.4)], [.04, .045, .05, .05], '#ff9f8a', 11, 3)]).soft()
    return q

def bake_pack(s):
    m = join(s.parts); ao = s.bake(m); axis = np.argmax(np.abs(m.g), 1); m.d[:, 0] = (np.round(m.d[:, 0]*8)*3+axis)/32
    key = np.ascontiguousarray(np.column_stack([np.round(m.v*2500), np.round(m.n*20), np.round(m.c*255), np.round(m.d*[32, 63, 31, 0])]).astype(np.int32)); key = key.view(np.dtype((np.void, key.shape[1]*4))).ravel(); _, one, inv = np.unique(key, return_index=True, return_inverse=True); f = one[inv.ravel()][m.f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    f = slim(m.v, m.n, m.c, f, np.column_stack([ao, m.d[:, 1:4]]), .008, .06); return m, ao, f

def scene(job):
    kind, name = job; s = (Pond if kind == 'pond' else Kitchen)(name); m, ao, f = bake_pack(s); id = f'{kind}_{name}'; g = GLB(); top = g.node(id, extras={'sky': s.t['sky'], 'water': s.t['water'], 'anchors': {k: list(map(float, v)) for k, v in s.anchors.items()}})
    parts = [f]
    while max(len(np.unique(q)) for q in parts) >= 65535: parts = [r for q in parts for r in np.array_split(q, 2)]
    ver = 0; color = np.column_stack([m.c, ao])
    for i, q in enumerate(parts): u, q = compact(q); ver += len(u); g.node(f'land_{i}', top, s=[SPAN]*3, mesh=g.mesh(f'land_{i}', 'Toy', m.v[u], m.n[u], q, color=color[u], detail=m.d[u], span=SPAN))
    for w in s.water: g.node('water', top, mesh=g.mesh('water', 'Water', w[0], w[1], w[2], color=np.column_stack([np.tile(C(s.t['water']), (len(w[0]), 1)), np.ones(len(w[0]))]), uv=w[3], detail=np.column_stack([w[4], np.zeros((len(w[0]), 2))])))
    out = g.save(f'{PLAY}/{id}.glb.gz'); return {'id': id, 'file': f'play/{id}.glb.gz', **out, 'triangles': int(len(f)), 'vertices': int(ver), 'meshCount': len(parts)+len(s.water), 'attachments': [], 'animations': {}}

def pieces():
    g = GLB(); top = g.node('play'); tri = ver = 0
    for name, p in loose().items():
        q = p.d.copy(); q[:, 0] = (np.round(q[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32; tri += len(p.f); ver += len(p.v)
        g.node(name, top, s=[SPAN/4]*3, extras={'low': p.v.min(0).tolist(), 'high': p.v.max(0).tolist()}, mesh=g.mesh(name, 'Toy', p.v, p.n, p.f, color=np.column_stack([p.c, np.ones(len(p.v))]), detail=q, span=SPAN/4))
    out = g.save(PLAY+'/play.glb.gz'); return {'id': 'play', 'file': 'play/play.glb.gz', **out, 'triangles': int(tri), 'vertices': int(ver), 'meshCount': len(loose()), 'attachments': [], 'animations': {}}

if __name__ == '__main__':
    from multiprocessing import Pool
    only = sys.argv[1:]; os.makedirs(PLAY, exist_ok=True); old = {q['id']: q for q in json.load(open('juegos.json'))} if os.path.exists('juegos.json') else {}
    jobs = [(k, n) for k in ('pond', 'cook') for n in T if not only or n in only or f'{k}_{n}' in only]
    with Pool(3) as p: made = p.map(scene, jobs, 1)
    if not only or 'play' in only: made.append(pieces())
    for q in made: old[q['id']] = q; print(q['id'], q['triangles'], q['bytes'])
    json.dump(list(old.values()), open('juegos.json', 'w'))
