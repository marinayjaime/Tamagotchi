"""Piezas de modelado blando: todo sale con cantos redondeados, normales suaves, color por vértice y capa de textura."""
import numpy as np
from math import pi, sin, cos
from glb import srgb, mix
V = lambda *a: np.array(a, float)
LAYER = {'none': 0, 'wood': 1, 'knit': 2, 'brush': 3, 'soil': 4, 'stone': 5, 'tile': 6, 'pane': 7}
rng = np.random.default_rng(11)
C = lambda c: srgb(c) if isinstance(c, str) else np.asarray(c, float)

class Part:
    def __init__(s, v, n, f, uv, c, layer='none', sway=0., glow=0., solid=True):
        N = len(v); s.v, s.n, s.f, s.uv = np.asarray(v, float), np.asarray(n, float), np.asarray(f, int), np.asarray(uv, float)
        s.c = np.array(np.broadcast_to(C(c), (N, 3)), float); s.d = np.zeros((N, 4)); s.d[:, 0] = LAYER[layer]/8; s.d[:, 1] = sway; s.d[:, 2] = glow; s.solid = np.full(len(s.f), solid); s.g = np.tile(V(0, 1, 0), (N, 1))
    def at(s, x=0, y=0, z=0): s.v = s.v + V(x, y, z); return s
    def turn(s, y=0, x=0, z=0):
        for a, i, j in ((x, 1, 2), (z, 0, 1), (y, 2, 0)):
            if a:
                c, k = cos(a), sin(a)
                for m in (s.v, s.n, s.g): p, q = m[:, i].copy(), m[:, j].copy(); m[:, i], m[:, j] = c*p - k*q, k*p + c*q
        return s
    def size(s, x, y=None, z=None):
        k = V(x, x if y is None else y, x if z is None else z); s.v = s.v*k; s.n = s.n/k; s.n /= np.maximum(np.linalg.norm(s.n, axis=1, keepdims=True), 1e-9); return s
    def soft(s): s.solid[:] = False; return s
    def shade(s, fn): s.c = np.clip(fn(s.v, s.c), 0, 1); return s
    def sway(s, a, y0=0, h=1): s.d[:, 1] = np.clip((s.v[:, 1]-y0)/h, 0, 1)*a; return s
    def __add__(s, o): return join([s, o])
    def copy(s): o = object.__new__(Part); o.__dict__ = {k: a.copy() for k, a in s.__dict__.items()}; return o

def join(parts):
    parts = [p for p in parts if p is not None]; o = object.__new__(Part); k = 0; F = []
    for p in parts: F.append(p.f+k); k += len(p.v)
    o.f = np.concatenate(F)
    for a in ('v', 'n', 'uv', 'c', 'd', 'g', 'solid'): setattr(o, a, np.concatenate([getattr(p, a) for p in parts]))
    return o
def normals(v, f):
    n = np.zeros_like(v); k = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], k)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def quads(ny, nx, wrap=False):
    i = np.arange(ny*nx).reshape(ny, nx); r = np.concatenate([i, i[:, :1]], 1) if wrap else i
    a, b, c, d = r[:-1, :-1].ravel(), r[:-1, 1:].ravel(), r[1:, 1:].ravel(), r[1:, :-1].ravel(); return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])

def box(w, h, d, r=.04, c='#ffffff', layer='wood', sub=0, seg=1, bottom=False, jitter=0., **k):
    """Caja de cantos redondos. `sub`: tamaño máximo de cuadrícula (para que recoja bien la sombra)."""
    H = V(w, h, d)/2; r = min(r*.55, *(H*.98)); V_, N_, U_, F_ = [], [], [], []; m = 0
    def line(a):
        e = [-a, -a+r] if seg == 1 else [-a, -a+r*.42, -a+r]; inner = np.linspace(-a+r, a-r, (max(1, int(np.ceil(2*(a-r)/sub))) if sub else 1)+1)[1:-1]; return np.array(e + list(inner) + [-x for x in e[::-1]])
    long = np.argsort(-H); off = rng.random(2)*3
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; lu, lv = line(H[u]), line(H[v])
        for s in (1, -1):
            if ax == 1 and s < 0 and not bottom: continue
            U, W = np.meshgrid(lu, lv); P = np.zeros((U.size, 3)); P[:, ax] = s*H[ax]; P[:, u] = U.ravel(); P[:, v] = W.ravel()
            q = np.clip(P, -(H-r), H-r); n = P-q; n /= np.linalg.norm(n, axis=1, keepdims=True); f = quads(len(lv), len(lu)); f = f if s > 0 else f[:, ::-1]
            a, b = (u, v) if H[u] >= H[v] else (v, u); V_.append(q+n*r); N_.append(n); U_.append(np.stack([P[:, a], P[:, b]], 1)+off); F_.append(f+m); m += len(P)
    col = C(c); 
    if jitter: col = np.clip(col*(1+jitter*(rng.random()-.5)*2), 0, 1)
    o = Part(np.concatenate(V_), np.concatenate(N_), np.concatenate(F_), np.concatenate(U_), col, layer, **k); o.g[:] = np.eye(3)[np.argmax(H)]; return o

def ball(rx, ry=None, rz=None, c='#ffffff', nu=16, nv=10, lump=0, seed=0, freq=3, layer='brush', half=False, p=2., **k):
    ry = ry or rx; rz = rz or rx; a = np.linspace(0, 2*pi, nu+1); b = np.linspace(0, pi*(.5 if half else 1), nv+1); g = lambda x: np.sign(x)*np.abs(x)**(2/p)
    A, B = np.meshgrid(a, b); q = np.stack([g(np.sin(B)*np.cos(A)), g(np.cos(B)), g(np.sin(B)*np.sin(A))], -1).reshape(-1, 3)
    if lump: s = np.random.default_rng(seed).random((5, 4))*6; q = q*(1+lump*sum(np.sin(q@(s[i, :3]-3)*freq*.5+s[i, 3]*2) for i in range(5))/2.4)[:, None]; q[::nu+1] = q[nu::nu+1]
    v = q*V(rx, ry, rz); f = quads(nv+1, nu+1)
    if lump or p != 2:
        n = normals(v, f); n = n.reshape(nv+1, nu+1, 3); n[:, 0] = n[:, -1] = n[:, 0]+n[:, -1]; n[0] = [0, 1, 0]; n[-1] = n[-1] if half else [0, -1, 0]; n = n.reshape(-1, 3); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    else: n = q/V(rx, ry, rz); n /= np.linalg.norm(n, axis=1, keepdims=True)
    return Part(v, n, f, np.stack([A.ravel()*rx, B.ravel()*ry], 1), c, layer, **k)

def lathe(prof, c='#ffffff', sides=20, layer='brush', wave=0, waves=8, **k):
    """Torno: perfil [(radio, altura)] de abajo arriba, suavizado."""
    P = np.array(prof, float); T = np.linspace(0, len(P)-1, (len(P)-1)*2+1); i = np.clip(T.astype(int), 0, len(P)-2); fr = (T-i)[:, None]; g = lambda j: P[np.clip(j, 0, len(P)-1)]
    p = .5*(2*g(i)+(-g(i-1)+g(i+1))*fr+(2*g(i-1)-5*g(i)+4*g(i+1)-g(i+2))*fr**2+(-g(i-1)+3*g(i)-3*g(i+1)+g(i+2))*fr**3); p[:, 0] = np.maximum(p[:, 0], 0)
    a = np.linspace(0, 2*pi, sides+1); R = p[:, :1]*(1+wave*np.cos(a*waves)[None]*np.linspace(0, 1, len(p))[:, None]); v = np.stack([R*np.cos(a), np.repeat(p[:, 1:], sides+1, 1), R*np.sin(a)], -1).reshape(-1, 3)
    t = np.gradient(p, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); n = np.stack([t[:, 1:]*np.cos(a), np.repeat(-t[:, :1], sides+1, 1), t[:, 1:]*np.sin(a)], -1).reshape(-1, 3)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); r = max(P[:, 0].max(), .02); return Part(v, n, quads(len(p), sides+1)[:, ::-1], np.stack([np.tile(a*r, len(p)), np.repeat(s, sides+1)], 1), c, layer, **k)

def tube(pts, rad, c='#ffffff', sides=8, seg=3, layer='wood', caps=True, **k):
    P = np.array(pts, float); n = len(P); T = np.linspace(0, n-1, (n-1)*seg+1); i = np.clip(T.astype(int), 0, n-2); f = (T-i)[:, None]; g = lambda j: P[np.clip(j, 0, n-1)]
    p = .5*(2*g(i)+(-g(i-1)+g(i+1))*f+(2*g(i-1)-5*g(i)+4*g(i+1)-g(i+2))*f**2+(-g(i-1)+3*g(i)-3*g(i+1)+g(i+2))*f**3); r = np.interp(T, np.linspace(0, n-1, np.size(rad)) if np.size(rad) > 1 else [0], np.atleast_1d(rad))
    t = np.gradient(p, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); ref = np.cross(t[0], [.31, .2, 1]); 
    if np.linalg.norm(ref) < .1: ref = np.cross(t[0], [1, .2, 0])
    a = np.linspace(0, 2*pi, sides+1); v, m = [], []; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    for j in range(len(p)): ref = ref-t[j]*(ref@t[j]); ref /= np.linalg.norm(ref); b = np.cross(t[j], ref); o = np.outer(np.cos(a), ref)+np.outer(np.sin(a), b); v.append(p[j]+o*r[j]); m.append(o)
    out = Part(np.concatenate(v), np.concatenate(m), quads(len(p), sides+1), np.stack([np.repeat(s, sides+1), np.tile(a*np.mean(r), len(p))], 1), c, layer, **k); out.g = np.repeat(t, sides+1, 0)
    if caps: out = join([out] + [ball(r[j]*1.0, c=c, nu=sides, nv=4, layer=layer, **k).at(*p[j]) for j in (0, -1) if r[j] > .004])
    return out

def sheet(P, c, layer='brush', **k):
    """Lámina de una rejilla ny×nx×3 con doble cara."""
    ny, nx = P.shape[:2]; v = P.reshape(-1, 3); f = quads(ny, nx); n = normals(v, f); L = lambda a: np.concatenate([a, a]); uv = np.stack([np.tile(np.linspace(0, 1, nx), ny), np.repeat(np.linspace(0, 1, ny), nx)], 1)
    cc = np.array(np.broadcast_to(C(c) if not isinstance(c, np.ndarray) else c.reshape(-1, c.shape[-1]), (len(v), 3))); return Part(L(v), np.concatenate([n, -n]), np.concatenate([f, f[:, ::-1]+len(v)]), L(uv), L(cc), layer, **k)

def grid(w, d, cell, cf, layer='none', y=0, crisp=False, **k):
    """Superficie horizontal con color por función. `crisp`: cada celda de un solo color (baldosas, cuadros)."""
    nx, nz = max(1, round(w/cell)), max(1, round(d/cell)); xs, zs = np.linspace(-w/2, w/2, nx+1), np.linspace(-d/2, d/2, nz+1)
    if not crisp: X, Z = np.meshgrid(xs, zs); v = np.stack([X.ravel(), np.full(X.size, y), Z.ravel()], 1); f = quads(nz+1, nx+1)[:, ::-1]; c = cf(v[:, 0], v[:, 2])
    else:
        X, Z = np.meshgrid(np.arange(nx), np.arange(nz)); X, Z = X.ravel(), Z.ravel(); q = np.stack([np.stack([xs[X+a], np.full(len(X), y), zs[Z+b]], 1) for a, b in ((0, 0), (0, 1), (1, 1), (1, 0))], 1); v = q.reshape(-1, 3); i = np.arange(len(X))[:, None]*4
        f = np.concatenate([i+[0, 1, 2], i+[0, 2, 3]]); m = q.mean(1); c = np.repeat(cf(m[:, 0], m[:, 2]), 4, 0)
    return Part(v, np.tile([0, 1, 0], (len(v), 1)), f, v[:, [0, 2]], c, layer, **k)

def leaves(center, r, n, col, size=.12, seed=0, squash=1., tip=None, inner=None, sway=.35, both=False, droop=0.):
    """Follaje mullido: cientos de hojitas sobre un volumen, con normales de esfera (luz de acuarela, sin caras duras)."""
    g = np.random.default_rng(seed); r = np.atleast_1d(r)*np.ones(3); d = g.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    if not both: d[:, 1] = np.where(d[:, 1] < -.55, -d[:, 1], d[:, 1])
    k = .80+.26*g.random(n)[:, None]; p = d*r*k; o = d/r; o /= np.linalg.norm(o, axis=1, keepdims=True); t = np.cross(o, g.normal(size=(n, 3))); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.cross(o, t)
    s = size*(.7+.6*g.random(n))[:, None]; lift = o*(.35+.5*g.random(n))[:, None]; t2 = t*.95+lift+V(0, -droop, 0)
    v = np.stack([p-t2*s*.1, p+t2*s*.5+b*s*.31*squash, p+t2*s*1.1, p+t2*s*.5-b*s*.31*squash], 1); base = C(col); tp = C(tip) if tip is not None else mix(base, [1, 1, .75], .3); lo = C(inner) if inner is not None else base*.82
    h = np.clip(.5+.5*d[:, 1:2]+.25*(g.random((n, 1))-.5), 0, 1); c = mix(lo, base, np.clip(h*2, 0, 1)); c = mix(c, tp, np.clip(h*2-1, 0, 1)*.9); c = c*(1+.14*(g.random((n, 1))-.5)); i = np.arange(n)[:, None]*4
    return Part(v.reshape(-1, 3)+np.asarray(center), np.repeat(o, 4, 0), np.concatenate([i+[0, 2, 1], i+[0, 3, 2]]), np.zeros((n*4, 2)), np.clip(np.repeat(c, 4, 0), 0, 1), 'none', sway=sway, solid=False)
def puff(center, r, n, col, size=.13, seed=0, **k):
    """Mata: volumen interior oscuro y hojas por fuera."""
    q = np.atleast_1d(r)*np.ones(3); inner = C(k.get('inner', C(col)*.80)); return ball(*(q*.86), c=inner, nu=12, nv=8, lump=.09, seed=seed, layer='none', sway=.35).at(*center) + leaves(center, r, n, col, size, seed, **k)
def flower(c, core='#f7c948', r=.07, petals=5, stem=0., stemc='#6d9a4c', cup=.25, seed=0):
    parts = []
    for i in range(petals): parts.append(ball(r*.62, r*.16, r*.42, c=c, nu=7, nv=4, layer='none', solid=False).turn(z=cup).at(r*.58).turn(y=i*2*pi/petals))
    parts.append(ball(r*.3, r*.22, c=core, nu=7, nv=4, layer='none', solid=False).at(0, r*.12)); f = join(parts)
    if stem: f = f.at(0, stem) + tube([(0, 0, 0), (r*.1, stem*.5, 0), (0, stem, 0)], .012, stemc, sides=5, seg=2, layer='none', caps=False, solid=False); f.sway(.6, 0, stem)
    return f
def star(r, c, t=.35, glow=0., k=5):
    b = ball(1, c=c, nu=k*4, nv=8, layer='none', solid=False, glow=glow); a = np.arctan2(b.v[:, 1], b.v[:, 0]); q = .78+.28*np.cos(k*(a-pi/2)); b.v = b.v*np.stack([q, q, np.full(len(q), t)], 1)*r; b.n = b.n*V(1, 1, 2); b.n /= np.linalg.norm(b.n, axis=1, keepdims=True); return b
