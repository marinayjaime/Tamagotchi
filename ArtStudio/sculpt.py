"""Escultura por distancias: las piezas se funden, se abollan, se hornean y se glasean en vez de apilarse como bloques.
   `render` hace el retrato de los menús y `mesh` la misma pieza en triángulos para la casa."""
import numpy as np
from numpy import sin, cos, pi
F = np.float32
def A(*v): return np.array(v, F)
def C(c):
    if isinstance(c, str): c = c.lstrip('#'); return np.array([int(c[i:i+2], 16)/255 for i in (0, 2, 4)], F)
    return np.asarray(c, F)
def mix(a, b, t): t = np.asarray(t, F); a, b = C(a), C(b); return a+(b-a)*(t[..., None] if t.ndim else t)
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def length(v): return np.sqrt(np.einsum('ij,ij->i', v, v))
def rot(x=0., y=0., z=0.):
    a, b, c = cos(x), cos(y), cos(z); d, e, f = sin(x), sin(y), sin(z)
    return (np.array([[c, -f, 0], [f, c, 0], [0, 0, 1]])@np.array([[b, 0, e], [0, 1, 0], [-e, 0, b]])@np.array([[1, 0, 0], [0, a, -d], [0, d, a]])).astype(F)

# ---------- Ruido ----------
_t = np.random.default_rng(3).random((32, 32, 32)).astype(F)
def noise(p, f=1., o=0.):
    q = p*f+o; i = np.floor(q).astype(np.int32); w = q-i; w = w*w*(3-2*w); i &= 31; j = (i+1) & 31
    x, y, z = w[:, 0], w[:, 1], w[:, 2]; a, b, c, d, e, g = i[:, 0], i[:, 1], i[:, 2], j[:, 0], j[:, 1], j[:, 2]
    l = lambda m, n, t: m+(n-m)*t
    return l(l(l(_t[a, b, c], _t[d, b, c], x), l(_t[a, e, c], _t[d, e, c], x), y), l(l(_t[a, b, g], _t[d, b, g], x), l(_t[a, e, g], _t[d, e, g], x), y), z)*2-1
def fbm(p, f=1., n=3, o=0.): return sum(noise(p, f*2**i, o+i*7.3)*.5**i for i in range(n))/1.6
def cells(p, f, o=0.):
    """Distancia a la semilla más cercana y su número: poros, granos, burbujas."""
    q = p*f+o; i = np.floor(q); best = np.full(len(p), 9., F); who = np.zeros(len(p), F)
    for d in np.ndindex(3, 3, 3):
        c = i+np.array(d)-1; k = c.astype(np.int32) & 31; s = np.stack([_t[k[:, 0], k[:, 1], k[:, 2]], _t[k[:, 1], k[:, 2], k[:, 0]], _t[k[:, 2], k[:, 0], k[:, 1]]], 1)
        r = length(c+s-q); m = r < best; best = np.where(m, r, best); who = np.where(m, s[:, 0], who)
    return best, who

# ---------- Piezas ----------
class S:
    """Una pieza: `f` da la distancia en su propio espacio, `r` el radio que la envuelve y `c` el color (fijo o según el punto)."""
    def __init__(s, f, r, c='#ffffff', gloss=.25, soft=.35, glow=0., grain=.05, glass=False, line=1.): s.f, s.r, s.c, s.m = f, r, c, (gloss, soft, glow, grain, line); s.glass = glass; s.R, s.t, s.k = np.eye(3, dtype=F), np.zeros(3, F), 1.
    def copy(s): o = object.__new__(type(s)); o.__dict__.update(s.__dict__); return o
    def at(s, x=0., y=0., z=0.): o = s.copy(); o.t = s.t+A(x, y, z); return o
    def turn(s, x=0., y=0., z=0.): o = s.copy(); m = rot(x, y, z); o.R, o.t = m@s.R, m@s.t; return o
    def big(s, k): o = s.copy(); o.k, o.t = s.k*k, s.t*k; return o
    def paint(s, c=None, gloss=None, soft=None, glow=None, grain=None, line=None): o = s.copy(); o.c = s.c if c is None else c; o.m = tuple(b if a is None else a for a, b in zip((gloss, soft, glow, grain, line), s.m)); return o
    def into(s, p): return ((p-s.t)@s.R)/s.k
    def d(s, p):
        q = s.into(p); far = length(q)-s.r; m = far < s.r*.25+.03; out = far+.02
        if m.any(): out[m] = s.f(q[m])
        return out*s.k
    def look(s, p):
        """Color y acabado en cada punto."""
        q = s.into(p); c = s.c(q) if callable(s.c) else np.broadcast_to(C(s.c), (len(p), 3)); return np.asarray(c, F), np.broadcast_to(np.array(s.m, F), (len(p), 5))
    # Modificadores
    def bump(s, g, grow=0.): f = s.f; o = s.copy(); o.f = lambda p: f(p)+g(p); o.r = s.r+grow; return o
    def warp(s, g, grow=1.): f = s.f; o = s.copy(); o.f = lambda p: f(g(p))*.8; o.r = s.r*grow; return o
    def hollow(s, w): f = s.f; o = s.copy(); o.f = lambda p: np.abs(f(p))-w; return o
class Many(S):
    """Varias piezas en una. Con `k` se funden como la masa; sin él, solo se juntan."""
    def __init__(s, parts, k=0.):
        s.parts = [q for q in flat(parts)]; s.blend = k; s.R, s.t, s.k = np.eye(3, dtype=F), np.zeros(3, F), 1.; s.glass = False
        s.r = max(float(np.linalg.norm(q.t))+q.r*q.k for q in s.parts)+k
    def f(s, p):
        out = None
        for q in s.parts:
            d = q.d(p)
            if out is None: out = d
            elif s.blend: h = np.maximum(s.blend-np.abs(out-d), 0)/s.blend; out = np.minimum(out, d)-h*h*s.blend*.25
            else: out = np.minimum(out, d)
        return out
    def look(s, p):
        q = s.into(p); D = np.stack([a.d(q) for a in s.parts]); c = np.zeros((len(p), 3), F); m = np.zeros((len(p), 5), F)
        if s.blend: W = np.exp(-(D-D.min(0))/(s.blend*.22)); W /= W.sum(0)
        else: W = (np.arange(len(D))[:, None] == D.argmin(0)).astype(F)
        for a, w in zip(s.parts, W):
            on = w > .02
            if on.any(): x, y = a.look(q[on]); c[on] += x*w[on, None]; m[on] += y*w[on, None]
        t = np.maximum(sum(np.where(w > .02, w, 0) for w in W), 1e-3)[:, None]; return c/t, m/t
    def paint(s, *a, **k): o = s.copy(); o.parts = [q.paint(*a, **k) for q in s.parts]; return o
class Cut(S):
    """`a` con un mordisco de `b`; el corte lleva el acabado de `b`."""
    def __init__(s, a, b, k=.01): s.a, s.b, s.e = a, b, k; s.R, s.t, s.k = np.eye(3, dtype=F), np.zeros(3, F), 1.; s.r = float(np.linalg.norm(a.t))+a.r*a.k; s.glass = False
    def f(s, p): x, y = s.a.d(p), -s.b.d(p); h = np.maximum(s.e-np.abs(x-y), 0)/s.e; return np.maximum(x, y)+h*h*s.e*.25
    def look(s, p): q = s.into(p); c, m = s.a.look(q); u, v = s.b.look(q); w = (-s.b.d(q) > s.a.d(q))[:, None]; return np.where(w, u, c), np.where(w, v, m)
def flat(x):
    for q in x if isinstance(x, (list, tuple)) else [x]:
        if isinstance(q, (list, tuple)): yield from flat(q)
        elif q is not None: yield q

def egg(a, b=None, d=None, c='#fff', **m):
    r = A(a, a if b is None else b, a if d is None else d)
    def f(p): q = p/r; k = length(q); g = length(q/r); return np.where(k < 1e-3, -r.min(), k*(k-1)/np.maximum(g, 1e-4))
    return S(f, float(r.max()), c, **m)
def ball(r, c='#fff', **m): return S(lambda p: length(p)-r, r, c, **m)
def box(w, h, d, e=.02, c='#fff', **m):
    b = A(w, h, d)/2-e
    def f(p): q = np.abs(p)-b; return length(np.maximum(q, 0))+np.minimum(q.max(1), 0)-e
    return S(f, float(np.linalg.norm(b))+e*1.8, c, **m)
def disk(r, h, e=.02, c='#fff', wave=0., n=0, **m):
    """Cilindro de cantos blandos, de y=0 a y=h."""
    def f(p):
        k = np.hypot(p[:, 0], p[:, 2])
        if n: k = k+wave*cos(np.arctan2(p[:, 2], p[:, 0])*n)
        a, b = k-r+e, np.abs(p[:, 1]-h/2)-h/2+e; return np.minimum(np.maximum(a, b), 0)+np.hypot(np.maximum(a, 0), np.maximum(b, 0))-e
    return S(f, float(np.hypot(r+abs(wave), h))+e, c, **m)
def ring(r, w, c='#fff', h=None, **m):
    h = h or w
    def f(p): return np.hypot(np.hypot(p[:, 0], p[:, 2])-r, p[:, 1]*w/h)-w
    return S(lambda p: f(p)*min(1, h/w), r+w, c, **m)
def tube(pts, r, c='#fff', k=0., **m):
    """Trazo que sigue unos puntos, con grosor propio en cada uno."""
    P = np.array(pts, F); R = np.broadcast_to(np.asarray(r, F), (len(P),)).copy(); mid = (P.max(0)+P.min(0))/2; P = P-mid
    def f(p):
        out = np.full(len(p), 9., F)
        for a, b, u, v in zip(P[:-1], P[1:], R[:-1], R[1:]):
            e = b-a; t = np.clip(((p-a)@e)/max(float(e@e), 1e-9), 0, 1); d = length(p-a-t[:, None]*e)-(u+(v-u)*t); out = np.minimum(out, d)
        return out
    return S(f, float(np.linalg.norm(P, axis=1).max()+R.max()), c, **m).at(*mid)
def curve(pts, r, c='#fff', n=14, **m):
    """Trazo suave por unos pocos puntos."""
    P = np.array(pts, float); u = np.linspace(0, len(P)-1, n); G = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for t in u:
        i = min(int(t), len(P)-2); w = t-i; a, b, d, e = G[i:i+4]; out.append(.5*(2*b+(d-a)*w+(2*a-5*b+4*d-e)*w*w+(3*b-a-3*d+e)*w**3))
    return tube(out, np.interp(u, np.linspace(0, len(P)-1, np.size(r)), np.atleast_1d(r)), c, **m)
def lathe(prof, c='#fff', e=.0, wave=0., n=0, **m):
    """Perfil (radio, altura) girado; `n` ondas alrededor."""
    Q = np.array(prof, F); mid = (Q[:, 1].max()+Q[:, 1].min())/2; Q = Q-A(0, mid)
    def f(p):
        k = np.hypot(p[:, 0], p[:, 2])
        if n: k = k*(1+wave*cos(np.arctan2(p[:, 2], p[:, 0])*n))
        q = np.stack([k, p[:, 1]], 1); best = np.full(len(q), 9., F); inside = np.zeros(len(q), bool)
        for a, b in zip(Q, np.roll(Q, -1, 0)):
            g = b-a; w = q-a; t = np.clip((w@g)/max(float(g@g), 1e-9), 0, 1); z = w-t[:, None]*g; best = np.minimum(best, z[:, 0]**2+z[:, 1]**2)
            if a[1] != b[1]: inside ^= ((a[1] > q[:, 1]) != (b[1] > q[:, 1])) & (q[:, 0] < (b[0]-a[0])*(q[:, 1]-a[1])/(b[1]-a[1])+a[0])
        return np.where(inside, -1, 1)*np.sqrt(best)-e
    return S(f, float(np.linalg.norm(Q, axis=1).max()*(1+abs(wave))+e), c, **m).at(0, mid)
def leaf(l=.2, w=.1, c='#6fae4a', up=.25, cup=.35, thick=.007, vein=None, wavy=0., **m):
    """Hoja a lo largo de +Z desde el origen: nervio, curva y borde vivo."""
    base = C(c); vein = C(vein) if vein is not None else mix(base, '#f7ffd0', .45)
    def bent(p): z = np.clip(p[:, 2]/l, -.3, 1.3); y = p[:, 1]-up*l*np.sin(z*1.9)-cup*np.abs(p[:, 0])*(1-.4*z); return z, (y+wavy*w*sin(z*16+np.sign(p[:, 0])*1.5)*np.abs(p[:, 0])/w if wavy else y)
    def f(p): z, y = bent(p); t = np.clip(z, 0, 1); half = w/2*(np.maximum(np.sin(pi*t**.78), 0)**.8)+.002; a = np.abs(p[:, 0])-half; b = np.abs(y)-thick; g = np.maximum(-p[:, 2], p[:, 2]-l); return (np.hypot(np.maximum(a, 0), np.maximum(np.maximum(b, 0), 0))+np.minimum(np.maximum(a, b), 0)+np.maximum(g, 0)*.5)*.62
    def col(p): x = np.abs(p[:, 0])/w*2; z = np.clip(p[:, 2]/l, 0, 1); side = ss(.1, .02, np.abs((z*7-x*1.6) % 1-.5)); v = np.maximum(ss(.16, .05, x), side*.4*ss(1, .5, x)); return mix(mix(base*.8, mix(base, '#e9ff9a', .25), ss(0, .9, z)), vein, v*.75)
    m.setdefault('gloss', .35); return S(f, float(np.hypot(l*1.1, w)*.62+abs(up)*l*.5), col, **m).at(0, 0, -l/2)._mid(l/2) if False else S(f, float(np.hypot(l*1.05, abs(up)*l+w*.6)), col, **m)
def slab(poly, h, e=.01, c='#fff', **m):
    """Silueta (x, y) con grosor en z y cantos blandos."""
    Q = np.array(poly, F)
    def f(p):
        q = p[:, :2]; best = np.full(len(q), 9., F); inside = np.zeros(len(q), bool)
        for a, b in zip(Q, np.roll(Q, -1, 0)):
            g = b-a; w = q-a; t = np.clip((w@g)/max(float(g@g), 1e-9), 0, 1); z = w-t[:, None]*g; best = np.minimum(best, z[:, 0]**2+z[:, 1]**2)
            if a[1] != b[1]: inside ^= ((a[1] > q[:, 1]) != (b[1] > q[:, 1])) & (q[:, 0] < (b[0]-a[0])*(q[:, 1]-a[1])/(b[1]-a[1])+a[0])
        a, b = np.where(inside, -1, 1)*np.sqrt(best), np.abs(p[:, 2])-h/2+e; return np.minimum(np.maximum(a, b), 0)+np.hypot(np.maximum(a, 0), np.maximum(b, 0))-e
    return S(f, float(np.hypot(np.linalg.norm(Q, axis=1).max()+e, h/2)), c, **m)
def rosette(n, r0, r1, sharp=1.): return [(cos(a)*r, sin(a)*r) for a, r in ((pi/2+i*pi/n/6, r0+(r1-r0)*(.5+.5*cos(i*pi/6))**sharp) for i in range(12*n))]
def heart(r): return [(r*.062*16*sin(t)**3, r*.062*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))+r*.1) for t in np.linspace(0, 2*pi, 48, endpoint=False)]

# ---------- Mundo de piezas ----------
class Scene:
    def __init__(s, parts): s.all = list(flat(parts)); s.parts = [q for q in s.all if not q.glass]; s.panes = [q for q in s.all if q.glass]
    def d(s, p, parts=None): return np.minimum.reduce([q.d(p) for q in (parts or s.parts)])
    def normal(s, p, parts=None, e=.0022): k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F); n = sum(v*s.d(p+v*e, parts)[:, None] for v in k); return n/np.maximum(length(n), 1e-6)[:, None]
    def march(s, o, v, far=6., parts=None, steps=110, eps=.0012):
        """Lanza rayos y devuelve la distancia, o -1 si no toca nada."""
        t = np.zeros(len(o), F); hit = np.zeros(len(o), bool); live = np.arange(len(o))
        for _ in range(steps):
            if not len(live): break
            h = s.d(o[live]+v[live]*t[live, None], parts); done = h < eps; hit[live[done]] = True; t[live] += np.maximum(h, eps*.5)*.86; live = live[~done & (t[live] < far)]
        return np.where(hit, t, -1)
    def look(s, p, parts=None):
        parts = parts or s.parts; D = np.stack([q.d(p) for q in parts]); w = D.argmin(0); c, m = np.zeros((len(p), 3), F), np.zeros((len(p), 5), F)
        for i, q in enumerate(parts):
            on = w == i
            if on.any(): c[on], m[on] = q.look(p[on])
        return c, m, w
def onto(part, x, y, front=1.):
    """Dónde toca a la pieza un rayo que entra de frente por (x, y): para pegarle una cara."""
    s = Scene([part]); o, v = np.array([[x, y, front]], F), np.array([[0, 0, -1]], F); t = s.march(o, v); p = o+v*t; return p[0], s.normal(p)[0]
def face(part, y=.1, w=.1, k=1., mood='smile', x=0., blush='#ff8f8f', ink='#4a2a22'):
    """Carita pegada a la superficie: ojos con brillo, mofletes y boca."""
    out = []
    def stick(q, u, v, lift=0.): p, n = onto(part, u, v); a, b = np.arctan2(n[0], n[2]), -np.arcsin(np.clip(n[1], -1, 1)); return q.turn(x=b).turn(y=a).at(*(p+n*lift))
    e = .021*k
    for sx in (-1, 1):
        if mood == 'sleep': out.append(stick(curve([(-e*1.1, .3*e, 0), (0, -.55*e, 0), (e*1.1, .3*e, 0)], .0062*k, ink, gloss=0, line=0), x+sx*w, y))
        elif mood == 'happy': out.append(stick(curve([(-e*1.1, -.4*e, 0), (0, .7*e, 0), (e*1.1, -.4*e, 0)], .0066*k, ink, gloss=0, line=0), x+sx*w, y))
        else: out += [stick(egg(e, e*1.25, .008*k, ink, gloss=0, line=0), x+sx*w, y), stick(egg(e*.38, e*.42, .006*k, '#ffffff', glow=1, line=0), x+sx*w-e*.3, y+e*.45, .006*k), stick(egg(e*.18, e*.18, .006*k, '#ffffff', glow=1, line=0), x+sx*w+e*.35, y-e*.4, .006*k)]
        out.append(stick(egg(e*1.35, e*.8, .004*k, blush, gloss=0, line=0, glow=.35), x+sx*w*1.52, y-e*1.5))
    if mood == 'open': out += [stick(egg(e*.75, e*.85, .006*k, '#a83c3c', gloss=0, line=0), x, y-e*1.35), stick(egg(e*.5, e*.4, .006*k, '#ff8a8a', gloss=0, line=0), x, y-e*1.75, .003*k)]
    else: out.append(stick(curve([(-e*1.1, .4*e, 0), (-e*.55, -.35*e, 0), (0, .3*e, 0), (e*.55, -.35*e, 0), (e*1.1, .4*e, 0)], .0055*k, ink, gloss=0, line=0), x, y-e*1.05))
    return out

# ---------- Retrato ----------
SUN = A(-.55, .72, .62)/np.linalg.norm([-.55, .72, .62])
def render(parts, size=256, over=2, yaw=0., pitch=.46, pad=.06, steam=None, shine=None):
    """Retrato con luz de merienda: sombra cálida, luz que atraviesa, brillo de glaseado y trazo de tinta."""
    sc = Scene(parts); R = rot(y=yaw)@rot(x=-pitch); right, up, back = R[:, 0], R[:, 1], R[:, 2]
    def grid(n, c, half): u = (np.arange(n)+.5)/n*2-1; X, Y = np.meshgrid(u, -u); return (c+(X.ravel()[:, None]*right+Y.ravel()[:, None]*up)*half+back*3).astype(F), np.broadcast_to(-back, (n*n, 3)).astype(F)
    # Encuadre: primero en pequeño.
    c, half = np.zeros(3, F), max(float(np.linalg.norm(q.t))+q.r*q.k for q in sc.all)*1.05; o, v = grid(72, c, half); t = sc.march(o, v, eps=.004, steps=70)
    if sc.panes: t = np.maximum(t, sc.march(o, v, parts=sc.panes, eps=.004, steps=70))
    ys, xs = np.nonzero((t > 0).reshape(72, 72)); x0, x1, y0, y1 = [k/36-1 for k in (xs.min()-.6, xs.max()+1.6, ys.min()-.6, ys.max()+1.6)]
    c = c+(right*(x0+x1)/2-up*(y0+y1)/2)*half; half = half*max(x1-x0, y1-y0)/2*(1+pad*2); n = size*over; o, v = grid(n, c, half)
    t = sc.march(o, v); on = np.nonzero(t > 0)[0]; p = o[on]+v[on]*t[on, None]; N = sc.normal(p); col, m, who = sc.look(p); gloss, soft, glow, grain, line = m.T
    rgb = shade(sc, p, N, -v[on], col, m)
    img = np.zeros((n*n, 3), F); alpha = np.zeros(n*n, F); img[on] = rgb; alpha[on] = 1
    # Trazo interior: donde cambia la pieza o se rompe la profundidad.
    depth = np.full(n*n, 9., F); depth[on] = t[on]; ident = np.full(n*n, -1); ident[on] = np.where(line > .5, who, -2); ident = ident.reshape(n, n); depth = depth.reshape(n, n); e = np.zeros((n, n), F); px = 2*half/n
    for a in (0, 1):
        for d in (1, 2):
            q = np.roll(depth, d, a); w = np.roll(ident, d, a); near = depth <= q; jump = np.abs(depth-q); far = (ident != w) & (ident >= 0) & (w >= 0); k = np.maximum(ss(px*5, px*16, jump), far*ss(px*.5, px*4, jump)*.8)*(1 if d == 1 else .6)
            k[(depth > 8) | (q > 8)] = 0; e = np.maximum(e, np.where(near, k, 0)); e = np.maximum(e, np.roll(np.where(near, 0, k), -d, a))
    img = img.reshape(n, n, 3); alpha = alpha.reshape(n, n); g = e[..., None]*.72; img = img*(1-g)+(img*A(.42, .26, .26)+A(.07, .02, .02))*g
    if sc.panes: img, alpha = pane(sc, img, alpha, depth, o, v, n)
    return finish(img, alpha, size, over, steam, shine)
def shade(sc, p, N, V, col, m, light=True):
    gloss, soft, glow, grain, _ = m.T; L = SUN; nl = N@L
    if light: s = shadow(sc, p+N*.006, L); ao = np.clip(1-sum((h-sc.d(p+N*h))*k for h, k in ((.015, 9), (.045, 5), (.11, 2.4), (.22, .8))), .25, 1)
    else: s = ao = np.ones(len(p), F)
    key = ss(-.22, .5, nl)*(.18+.82*s); key = key*(1-soft*.25)+soft*.25*ss(-.8, .6, nl)
    col = np.clip(col*(1+grain[:, None]*(fbm(p, 9, 3)[:, None]*1.3+noise(p, 60)[:, None]*.35)), 0, 1); gray = col@A(.3, .59, .11); rich = np.clip(gray[:, None]+(col-gray[:, None])*1.28, 0, 1)
    pale = ss(.72, .97, gray)[:, None]; dark = rich*(A(.72, .55, .58)*(1-pale)+A(.86, .74, .76)*pale)+A(.035, .0, .02); lit = np.clip(col*A(1.07, 1.035, .97)+.015, 0, 1.1); out = dark+(lit-dark)*key[:, None]
    out += rich*(np.exp(-((nl-.08)/.24)**2)*soft*.30*(.4+.6*s))[:, None]*A(1, .55, .35)                        # luz que atraviesa
    out *= (.52+.48*ao)[:, None]*A(1, 1, 1)+((1-ao)*.10)[:, None]*A(1, .35, .2)
    out += rich*(np.clip(-N[:, 1], 0, 1)*.16+np.clip(N[:, 1], 0, 1)*.05)[:, None]*A(1, .82, .62)
    nv = np.clip((N*V).sum(1), 0, 1); out += (((1-nv)**3)*ss(-.1, .5, N@A(-.6, .7, .1))*(.18+.35*gloss))[:, None]*A(1, .95, .82)
    H = L+V; H /= length(H)[:, None]; nh = np.clip((N*H).sum(1), 0, 1); sp = ss(.962, .986, nh)*gloss*.95+nh**26*gloss*.33; B = A(.55, .35, .75)/1.0; R2 = 2*(N*V).sum(1)[:, None]*N-V; sp += ss(.9, .97, R2@(B/np.linalg.norm(B)))*gloss*.22
    out += (sp*(.35+.65*s))[:, None]*A(1, .98, .92); return np.where(glow[:, None] > 0, out*(1-glow[:, None])+col*glow[:, None], out)
def shadow(sc, p, L):
    t = np.full(len(p), .012, F); s = np.ones(len(p), F); live = np.arange(len(p))
    for _ in range(26):
        if not len(live): break
        h = sc.d(p[live]+L*t[live, None]); s[live] = np.minimum(s[live], np.clip(.5+9*h/t[live], 0, 1)); t[live] += np.clip(h, .012, .12); live = live[(s[live] > .02) & (t[live] < 1.3)]
    return s*s*(3-2*s)
def pane(sc, img, alpha, depth, o, v, n):
    """Cristal: se ve lo de dentro, con canto claro y reflejos."""
    t = sc.march(o, v, parts=sc.panes); on = np.nonzero((t > 0) & (t < depth.ravel()+.002))[0]; p = o[on]+v[on]*t[on, None]; N = sc.normal(p, sc.panes); col, m, _ = sc.look(p, sc.panes); V = -v[on]; nv = np.clip((N*V).sum(1), 0, 1)
    H = SUN+V; H /= length(H)[:, None]; sp = ss(.955, .982, (N*H).sum(1)); R2 = 2*(N*V).sum(1)[:, None]*N-V; b = A(.6, .3, .7); sp2 = ss(.86, .95, R2@(b/np.linalg.norm(b)))*.5
    a = np.clip(.16+.62*(1-nv)**2.2+sp+sp2, 0, 1); shadeC = col*(.72+.35*ss(-.3, .7, N@SUN))[:, None]; c = shadeC*(1-np.clip(sp+sp2, 0, 1))[:, None]+np.clip(sp+sp2, 0, 1)[:, None]
    I, K = img.reshape(-1, 3), alpha.ravel(); k = K[on]; na = a+k*(1-a); I[on] = (c*a[:, None]+I[on]*(k*(1-a))[:, None])/np.maximum(na, 1e-3)[:, None]; K[on] = np.maximum(na, .55); return I.reshape(n, n, 3), K.reshape(n, n)
def finish(img, alpha, size, over, steam, shine):
    from scipy import ndimage as nd
    n = size*over; solid = alpha > .3; w = max(1.6, size/256*2.3)*over
    dist, idx = nd.distance_transform_edt(~solid, return_indices=True); near = img[idx[0], idx[1]]; near = nd.gaussian_filter(near, (over*1.5, over*1.5, 0)); ink = near*A(.40, .25, .24)+A(.05, .015, .015); k = np.clip(w-dist+.5, 0, 1)*(~solid)
    a = np.maximum(alpha, k); rgb = np.where(solid[..., None], img, ink)
    inside = nd.distance_transform_edt(solid); g = np.clip(1-inside/(w*.55), 0, 1)[..., None]*.55; rgb = rgb*(1-g)+(rgb*A(.45, .3, .3))*g
    if steam:
        X, Y = np.meshgrid(np.arange(n)/n, np.arange(n)/n); q = np.zeros((n, n))
        for x, y, h, r in steam: u = np.clip((y-Y)/h, 0, 1); q = np.maximum(q, np.exp(-((X-x-.018*sin(u*7+x*20))/(r*(.5+sin(pi*u))))**2)*sin(pi*u)**.8*((Y < y) & (Y > y-h)))
        q = (q*.8*(1-.0*alpha))[..., None]; na = np.maximum(a, q[..., 0]); rgb = np.where(a[..., None] > .01, rgb*(1-q)+q*A(1, .99, .96), A(1, .99, .96)); a = na
    r = np.dstack([np.clip(rgb, 0, 1)*a[..., None], a]).reshape(size, over, size, over, 4).mean((1, 3)); al = r[..., 3:]; out = np.dstack([r[..., :3]/np.maximum(al, 1e-4), al]); return (np.clip(out, 0, 1)*255+.5).astype(np.uint8)

# ---------- Triángulos ----------
def mesh(parts, tris=2500, cell=None):
    """La misma pieza para la escena: puntos, caras, normales y color con la luz de rincón ya puesta."""
    from skimage.measure import marching_cubes
    import fast_simplification
    sc = Scene(parts); sc.parts = sc.all; r = max(float(np.linalg.norm(q.t))+q.r*q.k for q in sc.all); lo, hi = np.full(3, -r), np.full(3, r); n = 26; g = [np.linspace(a, b, n) for a, b in zip(lo, hi)]; P = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3).astype(F); D = sc.d(P); near = P[D < 2*r/n*1.8]; lo, hi = near.min(0)-r/n, near.max(0)+r/n
    h = cell or max(hi-lo)/110; k = np.ceil((hi-lo)/h).astype(int)+1; g = [a+np.arange(m)*h for a, m in zip(lo, k)]; V = np.concatenate([sc.d(np.stack(np.meshgrid([x], g[1], g[2], indexing='ij'), -1).reshape(-1, 3).astype(F)) for x in g[0]]).reshape(k)
    v, f, _, _ = marching_cubes(V, 0, spacing=(h,)*3); v = (v+lo).astype(F)
    if len(f) > tris: v, f = fast_simplification.simplify(v, f.astype(np.int32), target_count=tris, agg=3)
    v = v.astype(F); N = sc.normal(v, e=.005); c, m, _ = sc.look(v); ao = np.clip(1-sum((q-sc.d(v+N*q))*w for q, w in ((.02, 7), (.06, 4), (.14, 1.6))), .3, 1); return v, f[:, ::-1] if False else f, N, np.clip(c*(.62+.38*ao)[:, None]*A(1, .985, .97), 0, 1), m
