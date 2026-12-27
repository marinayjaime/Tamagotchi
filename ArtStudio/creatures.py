"""Criaturas de NIDO: volúmenes blandos fundidos (SDF), pelo por capas, cara expresiva y 23 clips con peso y elasticidad."""
import json, sys, os
from math import pi, sin, cos
import numpy as np
from skimage.measure import marching_cubes
from glb import GLB, srgb, linear, mix, quat

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
FORMS = json.load(open(ROOT + '/Packages/GameCore/Sources/GameCore/Resources/forms.json'))['forms']
OUT = ROOT + '/Art/creatures'
V = lambda *a: np.array(a, float)

# ---------- Volúmenes ----------
def rot(p, rx=0, ry=0, rz=0):
    """Gira los puntos al sistema de una pieza inclinada (inversa de la rotación)."""
    if rz: c, s = cos(rz), sin(rz); p = np.stack([c*p[:,0]+s*p[:,1], -s*p[:,0]+c*p[:,1], p[:,2]], 1)
    if ry: c, s = cos(ry), sin(ry); p = np.stack([c*p[:,0]-s*p[:,2], p[:,1], s*p[:,0]+c*p[:,2]], 1)
    if rx: c, s = cos(rx), sin(rx); p = np.stack([p[:,0], c*p[:,1]+s*p[:,2], -s*p[:,1]+c*p[:,2]], 1)
    return p
def ell(p, c, r, **turn):
    q = rot(p - c, **turn); r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(p, a, b, ra, rb):
    ab = b - a; h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

TIER = {'neonatal': 0, 'infantile': 1, 'juvenile': 2, 'adult': 3, 'special': 3}

class Creature:
    def __init__(self, form):
        self.form, L = form, form['look']; self.L = L; t = self.tier = TIER[form['tier']]
        self.line = form['lineage']; kind = L['body']
        # Proporciones: cuanto más joven, más cabeza. (ancho, alto, fondo) de cabeza y cuerpo.
        head = [(.47,.40,.42), (.46,.395,.41), (.445,.385,.40), (.44,.385,.395)][t]
        body = [(.27,.19,.25), (.285,.225,.265), (.29,.27,.27), (.31,.31,.29)][t]
        gap = [.33, .37, .43, .47][t]
        hw = 1 + (L['headSize'] - 1) * .35
        if kind == 'round': head = (head[0]*1.04, head[1]*1.0, head[2]*1.03); body = (body[0]*1.12, body[1]*.98, body[2]*1.1)
        if kind == 'drop': head = (head[0]*.98, head[1]*1.0, head[2]); body = (body[0]*.95, body[1], body[2]*.98)
        if kind == 'pear': head = (head[0]*.96, head[1]*.98, head[2]*.98); body = (body[0]*1.22, body[1]*1.02, body[2]*1.16)
        if kind == 'bean': head = (head[0]*.97, head[1]*1.02, head[2]*.98); body = (body[0]*1.06, body[1]*1.08, body[2]*1.02); gap *= 1.03
        if kind == 'tall': head = (head[0]*.94, head[1]*.97, head[2]*.95); body = (body[0]*.92, body[1]*1.2, body[2]*.95); gap *= 1.16
        self.kind = kind
        self.hr = np.array(head) * hw; self.br = np.array(body) * V(.6 + .4*L['bodyWidth'], 1, .6 + .4*L['bodyWidth'])
        self.bc = V(0, .07 + self.br[1], 0); self.hc = V(0, self.bc[1] + gap, .035)
        self.build()

    # Cada pieza peluda: (hueso, función de distancia, fusión)
    def pieces(self):
        L, hc, hr, bc, br, t = self.L, self.hc, self.hr, self.bc, self.br, self.tier; P = []
        P.append(('body', lambda p: ell(p, bc, br), 0))
        P.append(('body', lambda p: ell(p, bc + V(0, -.05, .05), br * V(.96, .82, .98)), .08))    # barriguita
        P.append(('head', lambda p: ell(p, hc, hr), .1))
        for s in (-1, 1):   # mofletes, bajos y anchos
            P.append(('head', lambda p, s=s: ell(p, hc + V(s*hr[0]*.52, -hr[1]*.26, hr[2]*.40), hr * V(.46, .42, .5)), .12))
        P.append(('head', lambda p: ell(p, hc + V(0, -hr[1]*.08, hr[2]*.84), hr * V(.3, .2, .22)), .1))    # hociquito
        if self.kind == 'drop': P.append(('head', lambda p: cap(p, hc + V(0, hr[1]*.7, -.03), hc + V(0, hr[1]*1.42, -.12), .16, .035), .16))
        # patas
        fx, fr = br[0]*.55, (.098, .078, .135)
        self.leg = V(fx, .16, .04)
        for s, b in ((-1, 'legR'), (1, 'legL')):
            P.append((b, lambda p, s=s: smin(ell(p, V(s*fx, .068, .115), fr), cap(p, V(s*fx, .19, .02), V(s*fx, .08, .08), .10, .085), .05), .045))
        # brazos
        sh = V(br[0]*.86, bc[1] + br[1]*.42, .08); self.arm = sh
        ln = [.10, .13, .17, .2][t]; kind = L['arms']
        for s, b in ((-1, 'armR'), (1, 'armL')):
            a, e = sh * V(s, 1, 1), V(s*(sh[0] + ln*.62), sh[1] - ln*.72, sh[2] + .07)
            if kind == 'fin': P.append((b, lambda p, a=a, e=e, s=s: smin(cap(p, a, e, .062, .05), ell(p, e + V(s*.02, -.02, -.01), (.05, .1, .085), rz=s*.6), .05), .05))
            else: P.append((b, lambda p, a=a, e=e: smin(cap(p, a, e, .072, .064), ell(p, e, (.076, .074, .08)), .04), .05))
        # orejas y colas peludas
        e, k = L['ears'], L['earSize']; self.ear = V(hr[0]*.56, hc[1] + hr[1]*.74, -.02)
        if e == 'tuft':
            for s, b in ((-1, 'earR'), (1, 'earL')):
                c = V(s*hr[0]*.66, hc[1] + hr[1]*.82, 0)
                P.append((b, lambda p, c=c, s=s: ell(p, c, V(.135, .15, .085)*(.75+.3*k), rz=-s*.42), .05))
        if e in ('antenna', 'antennaCurl', 'plume') :
            for s, b in ((-1, 'earR'), (1, 'earL')):      # orejitas de polilla, muy blandas
                c = V(s*hr[0]*.8, hc[1] + hr[1]*.62, -.03)
                P.append((b, lambda p, c=c, s=s: ell(p, c, V(.10, .185, .06)*(.75+.3*k), rz=-s*.95), .05))
        if e == 'finEar':    # branquias de ajolote, como tres plumeros a cada lado
            for s, b in ((-1, 'earR'), (1, 'earL')):
                for i, a in enumerate((.95, .32, -.28)):
                    r0 = V(s*hr[0]*.86, hc[1]+hr[1]*(.34-.3*i), -.04); d = V(s*cos(a), sin(a)+.1, -.2); d /= np.linalg.norm(d); l = (.15, .185, .14)[i]*(.7+.35*k)
                    P.append((b, lambda p, r0=r0, d=d, l=l: smin(cap(p, r0, r0+d*l, .034, .03), ell(p, r0+d*l*1.05, V(.048, .046, .042)), .03), .025))
        ta = V(0, bc[1] - br[1]*.25, -br[2]*.86); self.tail = ta; kt = L['tail']
        if kt == 'puff': P.append(('tail2', lambda p: ell(p, ta + V(0, .05, -.1), (.135, .13, .125)), .05))
        if kt in ('leaf', 'fan'): P.append(('tail', lambda p: cap(p, ta, ta + V(0, .05, -.09), .065, .045), .05))
        if kt == 'curl':
            pts = [ta + V(0, .02 + .17*sin(a*.5)*1.1, -.08 - .16*sin(a)) + V(0, .04*a, 0) for a in np.linspace(0, 2.6, 7)]
            for i in range(6): P.append(('tail' if i < 3 else 'tail2', lambda p, i=i: cap(p, pts[i], pts[i+1], .075 - i*.004, .071 - i*.004), .04))
        if kt == 'comet':
            pts = [ta + V(0, .02 + .055*i, -.07 - .075*i + .006*i*i) for i in range(6)]
            for i in range(5): r = [.06, .085, .105, .095, .06, .02]; P.append(('tail' if i < 2 else 'tail2', lambda p, i=i, r=r: cap(p, pts[i], pts[i+1], r[i], r[i+1]), .04))
            self.tip = pts[-1]
        if kt == 'ribbon':
            pts = [ta + V(0, .01 + .035*i, -.05 - .062*i) for i in range(5)]
            for i in range(4): P.append(('tail' if i < 2 else 'tail2', lambda p, i=i: cap(p, pts[i], pts[i+1], .062 - i*.009, .053 - i*.009), .04))
            self.tip = pts[-1]
        if 'mane' in L['extras']: P.append(('body', lambda p: ell(p, V(0, bc[1] + br[1]*.72, .02), (br[0]*1.12, .14, br[2]*1.16)), .07))
        if 'cheekFluff' in L['extras']:
            for s in (-1, 1): P.append(('head', lambda p, s=s: ell(p, hc + V(s*hr[0]*.92, -hr[1]*.38, .06), (.115, .085, .1), rz=s*.5), .06))
        return P

    def field(self, p):
        d = None
        for _, f, k in self.P: v = f(p); d = v if d is None else (smin(d, v, k) if k else np.minimum(d, v))
        return d
    def grad(self, p, e=.004):
        g = np.stack([self.field(p + V(*(e*np.eye(3)[i]))) - self.field(p - V(*(e*np.eye(3)[i]))) for i in range(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def project(self, xy, z0=1.0):
        """Lleva puntos (x, y) a la superficie frontal de la cara."""
        p = np.column_stack([xy, np.full(len(xy), z0)])
        for _ in range(60): p[:, 2] -= self.field(p) * .8
        return p

    def seen(self, center, xy, a=.42, lean=0.):
        """Como `project`, pero la forma se dibuja en el plano de quien mira desde `a` radianes por encima:
        un círculo se ve círculo y no una almendra enfadada."""
        q = np.tile(np.asarray(center, float), (len(xy), 1)); up = lambda p: p[:, 1]*cos(a) - p[:, 2]*sin(a); o = up(self.project(q[:1]))[0]
        q = q + xy
        for _ in range(14): p = self.project(q); q[:, 1] += np.clip((o + xy[:, 1] - up(p)) * .75, -.03, .03)
        return self.project(q)

    def build(self):
        L, hc, hr, bc, br = self.L, self.hc, self.hr, self.bc, self.br; self.P = self.pieces()
        h = .0205 if self.tier else .0195; lo = V(-.95, -.02, -.8); n = np.ceil((V(.95, 1.75, .72) - lo) / h).astype(int)
        gx, gy, gz = [lo[i] + h*np.arange(n[i]) for i in range(3)]; g = np.stack(np.meshgrid(gx, gy, gz, indexing='ij'), -1).reshape(-1, 3)
        d = self.field(g).reshape(n); d = np.maximum(d, (.012 - g[:, 1]).reshape(n))
        v, f, _, _ = marching_cubes(d, 0, spacing=(h,)*3); v = v + lo; f = f[:, ::-1]
        nr = self.grad(v); low = v[:, 1] < .02; nr[low] = V(0, -1, 0)
        if ((np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]]) * nr[f[:,0]]).sum(1) < 0).mean() > .5: f = f[:, ::-1]
        self.v, self.f, self.n = v, f, nr
        # Pesos: cada vértice sigue a las piezas más cercanas.
        names = BONES; D = np.full((len(v), len(names)), 9.)
        for b, fn, _ in self.P: i = names.index(b); D[:, i] = np.minimum(D[:, i], fn(v))
        w = np.exp(-np.maximum(D - D.min(1, keepdims=True), 0) / .03); o = np.argsort(-w, 1)[:, :4]
        ww = np.take_along_axis(w, o, 1); ww[ww < .03] = 0; self.j, self.w = o, ww / ww.sum(1, keepdims=True); self.D = D
        self.features(); self.paint()

    def features(self):
        """Ojos grandes y separados; hocico diminuto. La cara va alta porque la cámara la mira desde arriba."""
        hc, hr, L = self.hc, self.hr, self.L
        big = [.128, .122, .112, .106][self.tier] * (.72 + .28*L['eyeSize']); self.er = V(big * (1.0 if L['eyes'] != 'almond' else 1.04), big * (1.1 if L['eyes'] != 'almond' else 1.02))
        ex, ey = hr[0]*.45, hc[1] + hr[1]*.10
        self.eyes = [V(s*ex, ey) for s in (1, -1)]; self.nose = V(0, hc[1] - hr[1]*.05); self.mouth = V(0, hc[1] - hr[1]*.21)
    
    def paint(self):
        L, v, n, hc, hr, bc, br = self.L, self.v, self.n, self.hc, self.hr, self.bc, self.br
        base, belly, accent, detail = [srgb(L[k]) for k in ('base', 'belly', 'accent', 'detail')]; belly = mix(belly, [1, .985, .955], .4)
        N = len(v); c = np.tile(base, (N, 1)); q = v - hc; dom = np.argmin(self.D, 1); is_ = lambda *b: np.isin(dom, [BONES.index(x) for x in b])
        head = smooth(-.03, .03, v[:, 1] - (hc[1] - hr[1]*.78)) * smooth(-.6, -.55, v[:, 2])
        put = lambda c, col, a: c * (1 - a[:, None]) + np.asarray(col) * a[:, None]
        # Lomo algo más profundo y cabeza más clara: volumen sin sombras pintadas.
        c = put(c, mix(base, detail, .55), smooth(-.05, -.34, v[:, 2]) * .45); c = put(c, mix(base, [1, 1, 1], .35), smooth(.2, -.5, v[:, 1] - hc[1]) * .22)
        pat = np.zeros(N); rng = np.random.default_rng(sum(map(ord, self.form['id'])))
        mark = mix(accent, base, .25); back = smooth(.12, -.02, v[:, 2])
        kind = L['pattern']
        if kind in ('spots', 'freckles', 'stars'):
            up = np.where((v[:, 2] < .02) & ~is_('legL', 'legR'))[0]; cnt, r = {'spots': (15, .072), 'freckles': (30, .034), 'stars': (18, .05)}[kind]; chosen = []
            for i in rng.permutation(up):
                if all(np.linalg.norm(v[i]-v[k]) > r*2.7 for k in chosen): chosen.append(i)
                if len(chosen) == cnt: break
            for i in chosen:
                d = v - v[i]; rr = r * (.75 + .5*rng.random())
                if kind == 'stars':
                    a = np.cross(n[i], [0, 1, .1]); a /= np.linalg.norm(a); b = np.cross(n[i], a); an = np.arctan2(d@b, d@a); rr = rr * (.75 + .38*np.cos(5*an))
                pat = np.maximum(pat, smooth(1.12, .82, np.linalg.norm(d, axis=1) / rr))
            if kind != 'spots': mark = mix(belly, accent, .35)
        if kind in ('stripes', 'bands'):
            y = v[:, 1]*1 + .5*np.abs(v[:, 0]) * (kind == 'stripes'); s = np.sin(y * (30 if kind == 'stripes' else 21) + np.sin(v[:, 0]*9)*.5)
            pat = smooth(.35, .75, s) * smooth(.05, -.12, v[:, 2])
            if kind == 'stripes': pat = np.maximum(pat, smooth(.03, .015, np.abs(np.abs(v[:, 0]) - .075) * (1 + 2*np.maximum(0, .12 - np.abs(v[:, 1] - hc[1] - hr[1]*.72)))) * 0)
        if kind == 'scales': s = np.abs(np.sin(v[:, 1]*34)) * np.abs(np.sin(np.arctan2(v[:, 0], -v[:, 2])*9 + np.floor(v[:, 1]*34/pi)*pi/2)); pat = smooth(.45, .8, s) * back * .6; mark = mix(belly, accent, .4)
        c = put(c, mark, pat * .85)
        # Tripa clara
        b = 1 - ((v[:, 0]/(br[0]*.72))**2 + ((v[:, 1]-bc[1]+.02)/(br[1]*.98))**2); c = put(c, belly, smooth(-.12, .22, b) * smooth(.0, .09, v[:, 2]) * (1-head))
        # Cara clara y redonda: rodea los ojos y baja por los mofletes, sin pico entre ellos que parezca un ceño
        x, y = q[:, 0]/hr[0], q[:, 1]/hr[1]; m = np.maximum.reduce([1 - ((x-s*.42)/.52)**2 - ((y+.04)/.52)**2 for s in (-1, 1)] + [1 - (x/.6)**2 - ((y+.08)/.56)**2])
        face = smooth(-.10, .24, m) * smooth(.08, .2, q[:, 2]) * head; c = put(c, belly, face)
        # Mechón claro en la frente y rubor
        c = put(c, belly, smooth(1.25, .55, np.hypot(x/(.10*(1.25-(y-.5))), (y-.72)/.15)) * smooth(.05, .15, q[:, 2]) * head * .85)
        blush = mix(srgb('#ff8f86'), accent, .12)
        for s in (-1, 1): c = put(c, blush, np.exp(-(((x-s*.66)/.17)**2 + ((y+.24)/.125)**2)) * smooth(.05, .15, q[:, 2]) * .85)
        feet = is_('legL', 'legR') & (v[:, 1] < .14); c = put(c, belly, smooth(.135, .1, v[:, 1]) * is_('legL', 'legR')); 
        hand = np.linalg.norm(v - V(1, 1, 1) * 0, axis=1) * 0; tip = smooth(self.arm[1] - .05, self.arm[1] - .13, v[:, 1]) * is_('armL', 'armR'); c = put(c, belly, tip * .9)
        if L['ears'] in ('tuft', 'antenna', 'antennaCurl', 'plume'): c = put(c, mix(blush, belly, .45), is_('earL', 'earR') * smooth(.35, .7, n[:, 2]) * .85)
        if L['ears'] == 'finEar': g = is_('earL', 'earR')*1.; c = put(c, mix(accent, srgb('#ff9db0'), .35), g); c = put(c, mix(accent, [1, 1, 1], .55), g*smooth(hr[0]*.98, hr[0]*1.3, np.abs(v[:, 0]))*.8)
        if L['tail'] in ('puff', 'comet', 'curl', 'ribbon'): c = put(c, belly if L['tail'] != 'comet' else mix(accent, belly, .4), is_('tail2') * (.85 if L['tail'] != 'curl' else .5))
        if 'mane' in L['extras']: c = put(c, mix(belly, accent, .22), smooth(.03, .0, ell(v, V(0, bc[1]+br[1]*.72, .02), (br[0]*1.12, .14, br[2]*1.16))) * is_('body') )
        # Largo del pelo: corto en la cara, largo en mofletes, cresta, cola y melena
        ln = np.full(N, .62 if self.line != 'nacar' else .4)
        ln = ln + .25*smooth(.1, -.3, v[:, 2]) + .3*np.exp(-((np.abs(x)-.95)/.2)**2 - ((y+.4)/.35)**2)*head + .25*np.exp(-(x/.35)**2 - ((y-1)/.25)**2)
        ln = np.where(is_('tail2'), ln + .3, ln); ln = np.where(is_('earL', 'earR'), ln*.75 if L['ears'] != 'finEar' else .95, ln); ln = np.where(is_('legL', 'legR', 'armL', 'armR'), ln*.62, ln)
        if 'mane' in L['extras']: ln = ln + .35*is_('body')*smooth(-.1, .0, v[:, 1]-(bc[1]+br[1]*.6))
        front = smooth(.1, .2, q[:, 2]) * head; ln = ln * (1 - front * .55 * smooth(-.25, .3, m))
        for e in self.eyes: d = np.hypot((v[:, 0]-e[0])/self.er[0], (v[:, 1]-e[1])/self.er[1]); ln = np.where(v[:, 2] > 0, ln * smooth(.95, 1.5, d), ln)
        d = np.hypot((v[:, 0])/.085, (v[:, 1]-(self.mouth[1]+.02))/.075); ln = np.where(v[:, 2] > 0, ln * smooth(.7, 1.6, d), ln)
        ln = np.where(v[:, 1] < .03, 0, ln)
        self.c = np.clip(c, 0, 1); self.len = np.clip(ln, 0, 1); self.belly, self.base, self.accent, self.detail = belly, base, accent, detail

    # ---------- Piezas lisas: hojas, aletas, antenas, collares ----------
    def extras(self):
        L, hc, hr, bc, br = self.L, self.hc, self.hr, self.bc, self.br; A = Assembly(self); col, acc, det, bel = self.base, self.accent, self.detail, self.belly
        top = lambda x, z=0: V(x, hc[1] + hr[1]*np.sqrt(max(.02, 1-(x/hr[0])**2-(z/hr[2])**2)), hc[2]+z)
        k = L['earSize']; e = L['ears']; leaf = mix(det, srgb('#a5d86e'), .68); leaf2 = mix(leaf, [1, 1, .75], .45)
        if e == 'leaf':      # gorrito de hojas con rabito, como un brote
            for i, (a, ln) in enumerate(((.0, .30), (1.35, .27), (-1.35, .27), (2.5, .22), (-2.5, .22))):
                A.leaf(top(0) + V(0, -.015, 0), a, ln*(.8+.35*k), .13, leaf, leaf2, lift=.18, droop=1.0, bone='earL' if a > 0 else 'earR' if a < 0 else 'head')
            A.tube([top(0)+V(0, -.02, 0), top(0)+V(.0, .1, -.01), top(0)+V(.03, .19, -.02), top(0)+V(.09, .22, -.02), top(0)+V(.105, .17, -.02), top(0)+V(.07, .165, -.02)], [.022, .017, .015, .013, .011, .008], mix(leaf, det, .35), 'head')
        if e == 'leafLong':
            for s, b in ((1, 'earL'), (-1, 'earR')): A.blade(self.ear*V(s, 1, 1) + V(0, -.04, 0), V(s*.42, 1, -.12), .44*(.75+.3*k), .115, leaf, leaf2, bone=b, curl=.55, face=V(s*.25, 0, 1))
            A.blade(top(0)+V(0, -.02, .02), V(.12, 1, .25), .17, .06, leaf2, leaf2, bone='head', curl=.6)
        if e == 'plume':
            for i, x in enumerate((-.09, 0, .09)): A.blade(top(x*.6)+V(0, -.03, 0), V(x*3.4, 1, -.3 + .1*(i == 1)), .27 + .08*(i == 1), .06, acc, mix(acc, [1, 1, 1], .45), bone='head', curl=.75)
        if e == 'crest':     # corona de conchas
            for i, x in enumerate((-.2, -.105, 0, .105, .2)): A.shell(top(x, -.02)+V(0, -.025, 0), V(x*2.4, 1, -.18), (.12, .16, .2, .16, .12)[i]*(.8+.25*k), mix(acc, bel, .35), mix(bel, acc, .08), 'head')
        if e in ('antenna', 'antennaCurl'):
            for s, b in ((1, 'antL'), (-1, 'antR')):
                r = top(s*.12, .1)
                if e == 'antenna': pts = [r+V(0, -.02, 0), r+V(s*.03, .1, .01), r+V(s*.075, .19, .03), r+V(s*.135, .25, .06)]
                else: pts = [r+V(0, -.02, 0), r+V(s*.03, .12, 0), r+V(s*.09, .2, .02), r+V(s*.16, .19, .04), r+V(s*.165, .125, .05), r+V(s*.115, .115, .05)]
                A.tube(pts, np.linspace(.017, .011, len(pts)), mix(det, col, .3), 'head'); A.star(pts[-1], .062, mix(acc, [1, 1, .85], .25), 'head', glow=1)
        ta = self.tail; t = L['tail']
        if t == 'leaf':
            for a, l in ((0, .3), (.75, .22), (-.75, .22)): A.blade(ta+V(0, .05, -.08), V(sin(a), .75, -.75), l, .085, leaf, leaf2, bone='tail2', curl=.4, face=V(0, .8, 1))
        if t == 'fan':
            for a in (-.9, -.45, 0, .45, .9): A.shell(ta+V(0, .05, -.09), V(sin(a), cos(a), -.55), .23, mix(acc, bel, .3), bel, 'tail2')
        if t == 'ribbon':
            for a in (.55, -.55): A.blade(self.tip+V(0, 0, .02), V(sin(a), .35, -1), .27, .1, acc, mix(acc, bel, .6), bone='tail2', curl=.5, face=V(0, 1, .2))
        if t == 'comet': A.star(self.tip+V(0, .02, -.01), .075, mix(acc, [1, 1, .85], .3), 'tail2', glow=1)
        X = L['extras']
        if L['arms'] == 'wing':
            for s in (1, -1):
                for a, l in ((.75, .30), (.2, .25), (-.3, .19)): A.blade(V(s*br[0]*.5, bc[1]+br[1]*.6, -br[2]*.75), V(s*cos(a), sin(a)+.1, -.35), l*(.8 + .1*self.tier), .085, mix(bel, acc, .12), mix(bel, [1, 1, 1], .5), bone='wingL' if s > 0 else 'wingR', curl=.35, face=V(0, .1, -1))
        if L['arms'] == 'leaf' and self.tier >= 2:
            for s, b in ((1, 'armL'), (-1, 'armR')): A.blade(self.arm*V(s, 1, 1)+V(s*.02, .03, -.02), V(s*.9, .35, -.35), .17, .065, leaf, leaf2, bone=b, curl=.7, face=V(0, 1, .3))
        if L['arms'] == 'leaf' and self.tier == 1: A.leaf(top(0)+V(0, -.01, 0), 0, .0001, .001, leaf, leaf2, bone='head')
        if 'collar' in X:
            y, R = bc[1]+br[1]*.8, br[0]*.98
            for a in np.linspace(-pi, pi, 14)[:-1]:
                p = V(sin(a)*R, y - .012*cos(a), cos(a)*br[2]*1.0+.02)
                (A.flower if self.line in ('brumal', 'any') else A.pearl)(p, V(sin(a), .3, cos(a)), .042 if self.line in ('brumal', 'any') else .03, bel if self.line != 'nacar' else mix(bel, acc, .15), acc)
        if 'chestStar' in X: p = self.project(np.array([[0, bc[1]+br[1]*.42]]))[0]; A.star(p+V(0, 0, .035), .068, mix(acc, [1, 1, .8], .3), 'body', glow=1, flat=True)
        if 'backFin' in X:
            for i, (z, h) in enumerate(((-.62, .2), (-.86, .17), (-.98, .12))): a = -.35-i*.62; A.blade(hc+V(0, hr[1]*cos(a)*.95, hr[2]*sin(a)*.95), V(0, cos(a), sin(a)-.4), h, .075, acc, mix(acc, bel, .5), bone='head', curl=.3, face=V(1, 0, 0))
        if 'whiskers' in X:
            for s in (1, -1):
                for d in (.03, -.02): a = self.project(np.array([[s*hr[0]*.52, self.mouth[1]+d+.02]]))[0]; A.tube([a, a+V(s*.09, .02+d*.6, .03), a+V(s*.18, .0+d*1.8, .0)], [.006, .005, .003], mix(bel, det, .25), 'head')
        if 'browTufts' in X:
            for s in (1, -1): a = self.project(np.array([[s*hr[0]*.44, hc[1]+hr[1]*.27]]))[0]; A.blade(a+V(0, 0, -.01), V(s*.9, .5, .25), .1, .028, bel, bel, bone='head', curl=.5)
        if 'glowTips' in X and e == 'plume': A.star(top(0)+V(0, .3, -.12), .05, mix(acc, [1, 1, .85], .3), 'head', glow=1)
        # Hocico y almohadillas
        p = self.project(self.nose[None])[0]; A.blob(p+V(0, .004, .012), (.031, .021, .018), mix(det, [.25, .12, .12], .7), 'head')
        return A

BONES = ['root', 'body', 'head', 'armL', 'armR', 'legL', 'legR', 'earL', 'earR', 'tail', 'tail2', 'wingL', 'wingR']
PARENT = {'body': 'root', 'head': 'body', 'armL': 'body', 'armR': 'body', 'legL': 'root', 'legR': 'root', 'earL': 'head', 'earR': 'head', 'tail': 'body', 'tail2': 'tail', 'wingL': 'body', 'wingR': 'body'}

class Assembly:
    """Piezas lisas con normales suaves. Detalle: x = brillo propio (luz), y = blandura al moverse."""
    def __init__(self, owner): self.o = owner; self.V, self.N, self.C, self.F, self.B, self.G = [], [], [], [], [], []; self.count = 0
    def add(self, v, n, c, f, bone, glow=0):
        c = np.broadcast_to(np.asarray(c, float), (len(v), 3)); self.V.append(v); self.N.append(n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)); self.C.append(c); self.F.append(f + self.count)
        self.B.append(np.full(len(v), BONES.index(bone))); self.G.append(np.full(len(v), float(glow))); self.count += len(v)
    def sheet(self, P, C, bone, thick=.012, glow=0):
        """Lámina curva (rejilla ny×nx) con grosor: dos caras y borde redondeado por las normales."""
        ny, nx = P.shape[:2]; du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); n = np.cross(du, dv); l = np.linalg.norm(n, axis=2, keepdims=True); n = n/np.maximum(l, 1e-9)
        for r in (0, -1):
            if (l[r] < 1e-7).any(): n[r] = n[1 if r == 0 else -2]
        u = np.linspace(-1, 1, nx)[None, :, None]; w = np.linspace(0, 1, ny)[:, None, None]; edge = np.sqrt(np.clip(1 - np.abs(u)**3, 0, 1)) * np.sqrt(np.clip(1 - w**6, 0, 1)); th = thick*edge
        i = np.arange(ny*nx).reshape(ny, nx); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); f = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        side = du/np.maximum(np.linalg.norm(du, axis=2, keepdims=True), 1e-9)*u*np.abs(u)*.8
        v = np.concatenate([(P+n*th).reshape(-1, 3), (P-n*th).reshape(-1, 3)]); m = np.concatenate([(n+side).reshape(-1, 3), (-n+side).reshape(-1, 3)])
        self.add(v, m, np.concatenate([C.reshape(-1, 3)]*2), np.concatenate([f, f[:, ::-1] + ny*nx]), bone, glow)
    def blade(self, root, d, ln, wide, c0, c1, bone='head', curl=.4, face=None, seg=9, glow=0):
        """Hoja u oreja vegetal: nervio marcado, punta que se curva y canto claro."""
        d = d/np.linalg.norm(d); face = V(0, .15, 1) if face is None else face; side = np.cross(d, face); side /= np.linalg.norm(side); up = np.cross(side, d)
        t = np.linspace(0, 1, seg)[:, None]; u = np.linspace(-1, 1, 7)[None, :]; w = wide*np.sin(pi*np.clip(t*.93+.05, 0, 1)**.72)**.85
        a = t*curl*1.7; cx = np.where(curl > .01, np.sin(a)/(curl*1.7+1e-9), t); cy = (1-np.cos(a))/(curl*1.7+1e-9)
        P = root + (d[None, None]*(cx[..., None]) - np.sign(up[1]+.01)*0*up + up[None, None]*(cy[..., None]))*ln + side[None, None]*(w*u)[..., None] + up[None, None]*(np.abs(u)**1.4*w*.32)[..., None]
        rib = np.exp(-(u/.13)**2)*.4 + np.abs(u)**4*.35 + np.exp(-(np.sin((t*7-np.abs(u)*1.6)*pi)/.35)**2)*.14; C = mix(c0, c1, np.clip(rib+t*.25, 0, 1)[..., None]*np.ones((seg, 7, 1)))
        self.sheet(P, C, bone, .009, glow)
    def leaf(self, root, yaw, ln, wide, c0, c1, bone='head', lift=.2, droop=1.):
        out = V(sin(yaw), lift*1.6, cos(yaw)); t = np.linspace(0, 1, 11)[:, None]; u = np.linspace(-1, 1, 9)[None, :]
        w = wide*np.sin(pi*np.clip(t*.94+.03, 0, 1)**.8)**.8; fl = V(sin(yaw), 0, cos(yaw)); sd = V(cos(yaw), 0, -sin(yaw)); hr = self.o.hr
        r = ln*t; y = lift*ln*np.sin(t*pi*.8)*.7 - droop*hr[1]*(1-np.sqrt(np.clip(1-(r/hr[0]*.92)**2, 0, 1))) - .06*t**3
        P = root + fl*r[..., None] + sd*(w*u)[..., None] + V(0, 1, 0)*(y - np.abs(u)**1.6*w*.3 + .02)[..., None]
        rib = np.exp(-(u/.1)**2)*.5 + np.abs(u)**5*.5 + np.exp(-(np.sin((t*6-np.abs(u)*1.8)*pi)/.3)**2)*.18; C = mix(c0, c1, np.clip(rib, 0, 1)[..., None]*np.ones((11, 9, 1)))
        self.sheet(P, C, bone, .01)
    def shell(self, root, d, ln, c0, c1, bone):
        """Conchita acanalada con el borde ondulado."""
        d = d/np.linalg.norm(d); side = np.cross(d, V(0, .1, 1)); side /= np.linalg.norm(side); up = np.cross(side, d); t = np.linspace(.04, 1, 8)[:, None]; u = np.linspace(-1, 1, 15)[None, :]
        a = u*.62; r = ln*t*(1+.045*np.cos(u*pi*4.5)*t); rid = np.cos(u*pi*4.5)
        P = root + d*(np.cos(a)*r)[..., None] + side*(np.sin(a)*r)[..., None] + up*((.18*t**2 + .035*rid*t)*ln)[..., None]; C = mix(c0, c1, np.clip(.45*rid+.3+t*.35, 0, 1)[..., None]); self.sheet(P, C, bone, .008)
    def tube(self, pts, rad, col, bone, glow=0, sides=8, seg=4):
        pts = np.array(pts); n = len(pts); T = np.linspace(0, n-1, (n-1)*seg+1); i = np.clip(T.astype(int), 0, n-2); f = (T-i)[:, None]; g = lambda k: pts[np.clip(k, 0, n-1)]
        p = .5*((2*g(i)) + (-g(i-1)+g(i+1))*f + (2*g(i-1)-5*g(i)+4*g(i+1)-g(i+2))*f**2 + (-g(i-1)+3*g(i)-3*g(i+1)+g(i+2))*f**3); r = np.interp(T, np.arange(n), rad)
        tan = np.gradient(p, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True); ref = np.cross(tan[0], [.3, .2, 1]); ref /= np.linalg.norm(ref); v, m = [], []
        for k in range(len(p)):
            ref = ref - tan[k]*(ref@tan[k]); ref /= np.linalg.norm(ref); b = np.cross(tan[k], ref)
            for a in np.linspace(0, 2*pi, sides, endpoint=False): o = ref*cos(a)+b*sin(a); v.append(p[k]+o*r[k]); m.append(o)
        q = np.arange(len(p)*sides).reshape(len(p), sides); a, b, c, d = q[:-1], np.roll(q[:-1], -1, 1), np.roll(q[1:], -1, 1), q[1:]; F = np.concatenate([np.stack([a.ravel(), b.ravel(), c.ravel()], 1), np.stack([a.ravel(), c.ravel(), d.ravel()], 1)])
        self.add(np.array(v), np.array(m), col, F, bone, glow); self.blob(p[-1], [r[-1]*1.02]*3, col, bone, glow)
    def ball(self, nu=12, nv=8):
        a = np.linspace(0, 2*pi, nu, endpoint=False); b = np.linspace(0, pi, nv+1); p = np.stack([np.outer(np.sin(b), np.cos(a)), np.outer(np.cos(b), np.ones(nu)), np.outer(np.sin(b), np.sin(a))], -1).reshape(-1, 3)
        q = np.arange((nv+1)*nu).reshape(nv+1, nu); A, B, C, D = q[:-1], np.roll(q[:-1], -1, 1), np.roll(q[1:], -1, 1), q[1:]; return p, np.concatenate([np.stack([A.ravel(), B.ravel(), C.ravel()], 1), np.stack([A.ravel(), C.ravel(), D.ravel()], 1)])
    def blob(self, c, r, col, bone, glow=0): p, f = self.ball(); r = np.asarray(r, float); self.add(c+p*r, p/r, col, f, bone, glow)
    def star(self, c, r, col, bone, glow=0, flat=False):
        """Estrella gordita, con luz propia."""
        p, f = self.ball(30, 12); an = np.arctan2(p[:, 1], p[:, 0]); k = (.80+.26*np.cos(5*(an-pi/2))); q = p*np.column_stack([k, k, np.full(len(p), .42)]); n = p*V(1, 1, 2.2); self.add(c+q*r, n, mix(col, [1, 1, 1], np.clip(p[:, 2:3]*.4, 0, 1)), f, bone, glow)
    def pearl(self, p, d, r, col, _): self.blob(p + d*.02, [r]*3, col, 'body')
    def flower(self, p, d, r, col, acc):
        d = d/np.linalg.norm(d); a = np.cross(d, V(0, 1, .01)); a /= np.linalg.norm(a); b = np.cross(d, a)
        for i in range(5): t = i*2*pi/5; q, f = self.ball(6, 4); o = a*cos(t)+b*sin(t); s = np.cross(d, o); self.add(p+d*.03+o*r*.62+(q[:, :1]*o*.62+q[:, 1:2]*d*.22+q[:, 2:]*s*.42)*r, q[:, :1]*o+q[:, 1:2]*d*2+q[:, 2:]*s, col, f, 'body')
        self.blob(p+d*.036, [r*.34]*3, mix(acc, [1, .85, .3], .5), 'body')

# ---------- Animación ----------
WORKS = ('Water', 'Dig', 'Pick', 'Hammer', 'Stir', 'Paint', 'Sweep', 'Read', 'Strum', 'Fish', 'Tinker', 'Sip', 'Swing', 'Gaze')
def clips(c):
    """Cada clip devuelve pose(t en 0..1) -> {hueso: (dx,dy,dz, rx,ry,rz, sx,sy,sz)}. Con peso, anticipación y rebote."""
    S = sin; T = 2*pi; q = 1.12 if c.tier < 2 else 1.0
    def P(**k): return {a: tuple(b) + (0,)*(6-len(b)) + (1, 1, 1) if len(b) <= 6 else tuple(b) for a, b in k.items()}
    sq = lambda s: (0, 0, 0, 0, 0, 0, 1 - s*.5, 1 + s, 1 - s*.5)
    bump = lambda t, a, b: S(pi*np.clip((t-a)/(b-a), 0, 1)); ease = lambda t, a, b: float(smooth(a, b, np.float64(t)))
    flop = lambda t, f=1, a=.1, ph=0: S(T*f*t+ph)*a
    def body(**k): return P(**k)
    def idle(t): b = S(T*t); return P(root=sq(.022*b), body=(0, 0, 0, .012*b), head=(0, .008*b, 0, .025*S(T*t-.7), 0, .03*S(T*t*1-.4)), armL=(0, 0, 0, 0, 0, .06*b), armR=(0, 0, 0, 0, 0, -.06*b), earL=(0, 0, 0, .05*S(T*t-1), 0, .05*S(T*t-1.2)), earR=(0, 0, 0, .05*S(T*t-1), 0, -.05*S(T*t-1.2)), tail=(0, 0, 0, 0, .22*S(T*2*t)), tail2=(0, 0, 0, 0, .26*S(T*2*t-.8)), wingL=(0, 0, 0, 0, .12*S(T*2*t)), wingR=(0, 0, 0, 0, -.12*S(T*2*t)))
    def walk(t, k=1.):
        s, u = S(T*t), abs(S(T*t)); up = .055*k*u; return P(root=(0, up, 0, .05*k, 0, .075*s, 1-.03*k*(u-.5), 1+.06*k*(u-.5), 1-.03*k*(u-.5)), body=(0, 0, 0, 0, .1*s), head=(0, 0, 0, .06*S(2*T*t)-.04*k, -.06*s, -.07*s), legL=(0, .05*k*max(0, S(T*t+.3)), .085*k*cos(T*t), -.55*k*cos(T*t)), legR=(0, .05*k*max(0, -S(T*t+.3)), -.085*k*cos(T*t), .55*k*cos(T*t)),
            armL=(0, 0, 0, .6*k*cos(T*t), 0, .12), armR=(0, 0, 0, -.6*k*cos(T*t), 0, -.12), earL=(0, 0, 0, .16*k*S(2*T*t-1), 0, .1*k*S(2*T*t-1)), earR=(0, 0, 0, .16*k*S(2*T*t-1), 0, -.1*k*S(2*T*t-1)), tail=(0, 0, 0, .1, .35*s), tail2=(0, 0, 0, 0, .4*S(T*t-.8)), wingL=(0, 0, 0, 0, .25*S(2*T*t)), wingR=(0, 0, 0, 0, -.25*S(2*T*t)))
    def run(t): p = walk(t, 1.5); r = list(p['root']); r[1] = .12*abs(S(T*t)); r[3] = .16; p['root'] = tuple(r); h = list(p['head']); h[3] -= .12; p['head'] = tuple(h); return p
    def happy(t):       # dos brincos con los brazos arriba
        h = bump(t, .12, .42) + bump(t, .5, .8); s = -.16*bump(t, 0, .14) + .1*h - .13*bump(t, .42, .5)*1.2 - .14*bump(t, .8, .95); a = ease(t, .05, .2)*(1-ease(t, .85, 1)); w = S(T*5*t)*.25*a
        return P(root=(0, .2*h, 0, 0, .0, .06*S(T*2*t)*a, 1-s*.5, 1+s, 1-s*.5), head=(0, 0, 0, -.14*a, 0, .1*S(T*2*t)*a), armL=(0, 0, 0, -.5*a, 0, 2.1*a+w), armR=(0, 0, 0, -.5*a, 0, -2.1*a-w), legL=(0, 0, 0, -.3*h, 0, .22*h), legR=(0, 0, 0, -.3*h, 0, -.22*h), earL=(0, 0, 0, -.2*h, 0, .25*S(T*4*t)*a), earR=(0, 0, 0, -.2*h, 0, -.25*S(T*4*t)*a), tail=(0, 0, 0, .3*a, .5*S(T*4*t)*a), tail2=(0, 0, 0, .1*a, .5*S(T*4*t-.8)*a), wingL=(0, 0, 0, 0, .6*S(T*6*t)*a), wingR=(0, 0, 0, 0, -.6*S(T*6*t)*a))
    def sad(t): a = ease(t, 0, .25)*(1-ease(t, .8, 1)); b = S(T*2*t); return P(root=sq(-.07*a+.012*b*a), body=(0, 0, 0, .16*a), head=(0, -.03*a, .02*a, .32*a, .12*S(T*t)*a, .05*a), armL=(0, 0, 0, -.25*a, 0, -.12*a), armR=(0, 0, 0, -.25*a, 0, .12*a), earL=(0, -.02*a, 0, .15*a, 0, -.6*a), earR=(0, -.02*a, 0, .15*a, 0, .6*a), tail=(0, 0, 0, -.5*a), tail2=(0, 0, 0, -.35*a))
    def sleep(t): b = S(T*t); return P(root=(0, 0, 0, 0, 0, 0, 1.06+.02*b, .84+.05*b, 1.06+.02*b), body=(0, 0, 0, .06), head=(0, -.07, .05, -.10+.03*b, 0, .30+.02*b), armL=(-.02, .0, .06, -.9, 0, -.25), armR=(.02, .0, .06, -.9, 0, .25), legL=(.03, .01, .05, -.8, 0, .1), legR=(-.03, .01, .05, -.8, 0, -.1), earL=(0, -.02, 0, .1, 0, -.40+.05*b), earR=(0, -.02, 0, .1, 0, .3-.05*b), tail=(0, 0, 0, -.2, .7), tail2=(0, 0, 0, 0, .8+.06*b), wingL=(0, 0, 0, 0, .4), wingR=(0, 0, 0, 0, -.4))
    def eat(t): n = S(T*2*t); d = max(0, n); return P(root=sq(.03*n), body=(0, 0, 0, .12), head=(0, -.02-.03*d, .03, .22*d+.08, 0, .06*S(T*t)), armL=(0, 0, 0, -1.25-.15*n, 0, -.45), armR=(0, 0, 0, -1.25-.15*n, 0, .45), earL=(0, 0, 0, .12*S(T*2*t-1), 0, .08*n), earR=(0, 0, 0, .12*S(T*2*t-1), 0, -.08*n), tail=(0, 0, 0, .2, .4*S(T*3*t)), tail2=(0, 0, 0, 0, .4*S(T*3*t-.8)))
    def drink(t): n = S(T*2*t); return P(root=sq(.018*n), body=(0, 0, 0, .1), head=(0, -.05, .07, .06+.05*n), armL=(0, 0, 0, -.7, 0, .15), armR=(0, 0, 0, -.7, 0, -.15), earL=(0, 0, 0, .08*n, 0, .06*n), earR=(0, 0, 0, .08*n, 0, -.06*n), tail=(0, 0, 0, .35, .35*S(T*2*t)), tail2=(0, 0, 0, 0, .35*S(T*2*t-.8)))
    def pet(t): a = ease(t, 0, .18)*(1-ease(t, .82, 1)); s = S(T*3*t)*a; return P(root=sq(-.05*a+.02*s), body=(0, 0, 0, 0, 0, .05*s), head=(0, -.02*a, 0, -.16*a, .08*s, .2*S(T*1.5*t)*a), armL=(0, 0, 0, -.8*a, 0, -.35*a), armR=(0, 0, 0, -.8*a, 0, .35*a), earL=(0, 0, 0, .1*a, 0, -.35*a+.1*s), earR=(0, 0, 0, .1*a, 0, .35*a-.1*s), tail=(0, 0, 0, .2*a, .5*S(T*4*t)*a), tail2=(0, 0, 0, 0, .5*S(T*4*t-.8)*a))
    def sick(t): b = S(T*t); return P(root=sq(-.06+.015*b), body=(0, 0, 0, .12, 0, .05*b), head=(0, -.03, .02, .24, 0, .16+.05*b), armL=(0, 0, 0, -.6, 0, -.3), armR=(0, 0, 0, -.6, 0, .3), earL=(0, -.02, 0, .1, 0, -.5), earR=(0, -.02, 0, .1, 0, .5), tail=(0, 0, 0, -.4), tail2=(0, 0, 0, -.2))
    def wave(t): a = ease(t, .02, .2)*(1-ease(t, .82, 1)); return P(root=(0, 0, 0, 0, 0, -.07*a, 1, 1+.03*a, 1), head=(0, 0, 0, -.05*a, 0, .16*a), armL=(0, .02*a, 0, -.35*a, 0, 2.25*a+.42*S(T*4*t)*a), armR=(0, 0, 0, 0, 0, -.1*a), earL=(0, 0, 0, 0, 0, .15*S(T*4*t-1)*a), earR=(0, 0, 0, 0, 0, -.15*S(T*4*t-1)*a), tail=(0, 0, 0, .1*a, .4*S(T*3*t)*a), tail2=(0, 0, 0, 0, .4*S(T*3*t-.8)*a), wingL=(0, 0, 0, 0, .3*S(T*4*t)*a), wingR=(0, 0, 0, 0, -.3*S(T*4*t)*a))
    def jump(t): h = bump(t, .25, .75); s = -.2*bump(t, 0, .27) + .16*bump(t, .24, .5) - .2*bump(t, .73, .95); return P(root=(0, .12*h, 0, .1*S(T*t), 0, 0, 1-s*.5, 1+s, 1-s*.5), head=(0, 0, 0, -.12*h), armL=(0, 0, 0, -.6*h, 0, 1.5*h), armR=(0, 0, 0, -.6*h, 0, -1.5*h), legL=(0, .02*h, 0, .4*h), legR=(0, .02*h, 0, .4*h), earL=(0, 0, 0, -.3*S(T*t), 0, .2*h), earR=(0, 0, 0, -.3*S(T*t), 0, -.2*h), tail=(0, 0, 0, .4*h), tail2=(0, 0, 0, .2*h))
    def dance(t): s, u = S(T*t), abs(S(T*t)); return P(root=(.07*s, .06*u, 0, 0, .28*s, .13*s, 1-.05*(u-.5), 1+.1*(u-.5), 1-.05*(u-.5)), body=(0, 0, 0, 0, -.15*s, -.08*s), head=(0, 0, 0, .06*S(2*T*t), 0, -.2*s), armL=(0, 0, 0, -.9, 0, .9+.8*s), armR=(0, 0, 0, -.9, 0, -.9+.8*s), legL=(0, .06*max(0, s), 0, -.3*max(0, s)), legR=(0, .06*max(0, -s), 0, -.3*max(0, -s)), earL=(0, 0, 0, 0, 0, .25*S(T*t-1)), earR=(0, 0, 0, 0, 0, .25*S(T*t-1)), tail=(0, 0, 0, .2, .5*S(2*T*t)), tail2=(0, 0, 0, 0, .5*S(2*T*t-.8)), wingL=(0, 0, 0, 0, .5*S(3*T*t)), wingR=(0, 0, 0, 0, -.5*S(3*T*t)))
    def bathe(t):   # se frota la cabeza y la tripa, chapotea y se sacude
        r = 1-ease(t, .62, .7); k = 1-r; s = S(T*7*t); sh = S(T*14*t)*k*bump(t, .66, 1); return P(root=(0, .015*abs(s)*r, 0, 0, .35*sh, .05*S(T*3*t)*r), body=(0, 0, 0, 0, .3*sh), head=(0, 0, 0, .1*r+.05*s*r, .55*sh, .13*S(T*2*t)*r), armL=(-.02*r, .05*r, .02, -1.9*r-.3*k, 0, .75*r+.3*s*r+.5*k), armR=(.0, 0, .04*r, -1.15*r-.3*k, 0, .25*r+.35*s*r-.5*k), earL=(0, 0, 0, 0, 0, .15*s*r+.6*sh), earR=(0, 0, 0, 0, 0, -.15*s*r+.6*sh), tail=(0, 0, 0, .3, .4*S(T*4*t)), tail2=(0, 0, 0, 0, .4*S(T*4*t-.8)))
    def curious(t): a = ease(t, .05, .25)*(1-ease(t, .8, 1)); b = ease(t, .42, .55); k = 1-2*b; return P(root=sq(.05*a), body=(0, 0, 0, .1*a), head=(0, .02*a, .04*a, .05*a, .3*k*a, .3*k*a), armL=(0, 0, 0, -.5*a, 0, .05*a), armR=(0, 0, 0, -.5*a, 0, -.05*a), earL=(0, .015*a, 0, -.15*a, 0, .22*a*(1+.4*k)), earR=(0, .015*a, 0, -.15*a, 0, -.22*a*(1-.4*k)), tail=(0, 0, 0, .3*a, .25*S(T*3*t)*a), tail2=(0, 0, 0, 0, .25*S(T*3*t-.8)*a))
    def evolve(t): a = ease(t, .1, .7); f = S(T*(2*t+7*t*t)); e = bump(t, .6, 1); return P(root=(0, .28*a, 0, 0, T*2*ease(t, .15, .95), 0, 1-.12*a+.05*f*a+.25*e, 1+.12*a-.05*f*a+.25*e, 1-.12*a+.05*f*a+.25*e), head=(0, 0, 0, -.2*a), armL=(0, 0, 0, -.6*a, 0, 1.2*a), armR=(0, 0, 0, -.6*a, 0, -1.2*a), legL=(0, 0, 0, .3*a), legR=(0, 0, 0, .3*a), earL=(0, 0, 0, 0, 0, .3*f*a), earR=(0, 0, 0, 0, 0, -.3*f*a), tail=(0, 0, 0, .4*a), tail2=(0, 0, 0, .3*a), wingL=(0, 0, 0, 0, .6*a), wingR=(0, 0, 0, 0, -.6*a))
    def wake(t):    # se despereza de verdad
        z = 1-ease(t, .08, .35); st = bump(t, .3, .78); s = sleep(0); p = P(root=(0, 0, 0, -.05*st, 0, 0, 1-.07*st, 1+.14*st, 1-.07*st), body=(0, 0, 0, -.1*st), head=(0, .01*st, 0, -.3*st, 0, .1*S(T*2*t)*st), armL=(0, .02*st, 0, -.35*st, 0, 2.5*st), armR=(0, .02*st, 0, -.35*st, 0, -2.5*st), legL=(0,)*6, legR=(0,)*6, earL=(0, 0, 0, -.1*st, 0, .3*st), earR=(0, 0, 0, -.1*st, 0, -.3*st), tail=(0, 0, 0, .5*st), tail2=(0, 0, 0, .3*st), wingL=(0, 0, 0, 0, .5*st), wingR=(0, 0, 0, 0, -.5*st))
        return {b: tuple(np.array(p[b])*(1-z) + np.array(s.get(b, (0,)*6+(1,)*3))*z) for b in p}
    def blink(t): return P(head=(0, 0, 0, .001*S(pi*t)))
    def reject(t): a = ease(t, 0, .15)*(1-ease(t, .85, 1)); return P(root=(0, 0, -.03*a), body=(0, 0, 0, -.06*a), head=(0, 0, 0, -.03*a, .5*S(T*3*t)*a, 0), armL=(0, 0, 0, -1.2*a, 0, -.3*a), armR=(0, 0, 0, -1.2*a, 0, .3*a), earL=(0, 0, 0, 0, 0, -.3*a-.2*S(T*3*t-.6)*a), earR=(0, 0, 0, 0, 0, .3*a-.2*S(T*3*t-.6)*a), tail=(0, 0, 0, -.2*a))
    def birth(t): g = ease(t, .05, .4); w = S(T*3*t)*bump(t, .3, .75); s = .1*bump(t, .3, .5) - .08*bump(t, .5, .65); k = .35+.65*g; return P(root=(0, 0, 0, 0, 0, .1*w, k*(1-s*.5), k*(1+s), k*(1-s*.5)), head=(0, 0, 0, .35*(1-g)-.18*bump(t, .45, .95), .2*w, .12*w), armL=(0, 0, 0, -1.1*(1-g), 0, 1.3*bump(t, .6, .98)), armR=(0, 0, 0, -1.1*(1-g), 0, -1.3*bump(t, .6, .98)), earL=(0, 0, 0, 0, 0, -.6*(1-g)+.2*w), earR=(0, 0, 0, 0, 0, .6*(1-g)-.2*w), tail=(0, 0, 0, 0, .4*w), tail2=(0, 0, 0, 0, .4*w))
    def talk(t): a = ease(t, 0, .12)*(1-ease(t, .85, 1)); n = S(T*4*t)*a; return P(root=sq(.022*n), head=(0, .01*abs(n), 0, .07*n, .06*S(T*1.5*t)*a, .1*S(T*2*t)*a), armL=(0, 0, 0, -.7*a, 0, .35*a+.3*S(T*2*t)*a), armR=(0, 0, 0, -.45*a, 0, -.2*a-.2*S(T*2*t+1)*a), earL=(0, 0, 0, 0, 0, .1*n), earR=(0, 0, 0, 0, 0, -.1*n), tail=(0, 0, 0, .1*a, .3*S(T*3*t)*a), tail2=(0, 0, 0, 0, .3*S(T*3*t-.8)*a))
    def sit(t): a = ease(t, .04, .16)*(1-ease(t, .88, 1)); b = S(T*3*t); return P(root=(0, -.045*a, 0, -.06*a, 0, 0, 1+.05*a, 1-.08*a+.015*b*a, 1+.05*a), body=(0, 0, 0, -.08*a), head=(0, 0, 0, .1*a, .22*S(T*t)*a, .12*S(T*2*t)*a), legL=(.045*a, .03*a, .07*a, -1.15*a, 0, .1*S(T*4*t)*a), legR=(-.045*a, .03*a, .07*a, -1.15*a, 0, .1*S(T*4*t+2)*a), armL=(0, 0, 0, -.35*a, 0, .1*a), armR=(0, 0, 0, -.35*a, 0, -.1*a), tail=(0, 0, 0, .3*a, .3*S(T*3*t)*a), tail2=(0, 0, 0, 0, .3*S(T*3*t-.8)*a), earL=(0, 0, 0, 0, 0, .06*b*a), earR=(0, 0, 0, 0, 0, -.06*b*a))
    def look(t): a = bump(t, 0, 1)**.4 if 0 < t < 1 else 0; y = S(T*t); return P(root=(0, 0, 0, 0, .1*y*a), head=(0, .01*a, 0, -.12*a, .6*y*a, .08*y*a), earL=(0, 0, 0, -.1*a, 0, .15*a), earR=(0, 0, 0, -.1*a, 0, -.15*a), tail=(0, 0, 0, .15*a, .25*S(T*2*t)*a), tail2=(0, 0, 0, 0, .25*S(T*2*t-.8)*a))
    # Trabajos y aficiones: la herramienta va en la mano derecha y el brazo izquierdo acompaña.
    def seat(b=0): return dict(legL=(.045, .03, .07, -1.15, 0, .06*b), legR=(-.045, .03, .07, -1.15, 0, .06*b)), (0, -.045, 0, -.05, 0, 0, 1.05, .93, 1.05)
    ears = lambda a: dict(earL=(0, 0, 0, a, 0, .08*a), earR=(0, 0, 0, a, 0, -.08*a)); wag = lambda f, t, a=.35: dict(tail=(0, 0, 0, .15, a*S(T*f*t)), tail2=(0, 0, 0, 0, a*S(T*f*t-.8)))
    def water(t): s, d = S(T*t), S(T*2*t); return P(root=(0, 0, 0, 0, .10*s, .03*s, 1, 1+.012*d, 1), body=(0, 0, 0, .13, 0, .03*s), head=(0, -.01, .02, .16, .10*s, .08+.03*s), armR=(0, .02, .03, -1.1-.05*d, .1*s, -.12), armL=(0, 0, .02, -.85, 0, .32+.05*s), **ears(.06*S(T*2*t-1)), **wag(2, t))
    def dig(t):
        up = ease(t, .0, .42)*(1-ease(t, .46, .60)); hit = bump(t, .54, .86); return P(root=(0, .02*up, 0, .0, 0, 0, 1-.03*up+.05*hit, 1+.06*up-.10*hit, 1-.03*up+.05*hit), body=(0, 0, 0, -.10*up+.26*hit+.05), head=(0, 0, .02*hit, -.10*up+.18*hit, 0, .04), armR=(0, .03*up, .02, -.95-1.15*up+.35*hit, 0, .16), armL=(0, .03*up, .02, -.95-1.05*up+.35*hit, 0, -.30), legL=(0, 0, .03, -.12), legR=(0, 0, -.03, .16), **ears(-.2*up+.3*hit), tail=(0, 0, 0, .3*up-.1*hit, 0), tail2=(0, 0, 0, .3*up))
    def pick(t): s, d = S(T*t), S(T*2*t); a, b = max(0, s), max(0, -s); return P(root=(0, -.035, 0, .04, .05*s, .03*s, 1.04, .94+.012*d, 1.04), body=(0, 0, 0, .30, .08*s), head=(0, -.02, .05, .12, .10*s, .06*s), armR=(0, -.03*a, .05*a, -.72-.42*a, 0, .10*a), armL=(0, -.03*b, .05*b, -.72-.42*b, 0, -.10*b), legL=(.02, .02, .05, -.5), legR=(-.02, .02, .05, -.5), **ears(.12*d), **wag(2, t, .4))
    def hammer(t):
        up = ease(t, .0, .45)*(1-ease(t, .50, .62)); hit = bump(t, .58, .82); return P(root=(0, 0, 0, 0, -.08*up, .02*hit, 1, 1+.03*up-.04*hit, 1), body=(0, 0, 0, .08+.08*hit, -.10*up+.12*hit), head=(0, 0, .02, .10+.05*hit, .08*up, -.05), armR=(0, .02*up, .03*hit, -1.05-1.05*up+.12*hit, 0, .10-.25*up), armL=(0, 0, .03, -1.12, 0, -.20), **ears(-.1*up+.25*hit), tail=(0, 0, 0, .2*up, .1*hit), tail2=(0, 0, 0, .2*up))
    def stir(t): s, q_ = S(T*t), cos(T*t); return P(root=(.012*s, 0, 0, 0, .05*s, .04*s), body=(0, 0, 0, .08, .06*s), head=(0, 0, .02, .12+.03*q_, .08*s, .07*s), armR=(.02*s, .02+.012*q_, .03, -1.32+.10*q_, 0, .10+.26*s), armL=(0, 0, .02, -.75, 0, .30), **ears(.08*S(T*t-1)), **wag(1, t, .4))
    def paint(t): a, b = S(T*t), S(T*3*t); k = ease(t, .78, .84)*(1-ease(t, .94, 1)); return P(root=(0, 0, 0, 0, .04*a, .02*a), body=(0, 0, 0, -.03+.05*k, .05*a), head=(0, 0, -.01+.04*k, -.02+.10*k, .08*a*(1-k), .16*(1-k)-.10*k), armR=(0, .03, .03, (-1.42+.16*a+.05*b)*(1-k)-.8*k, 0, (.02+.24*b*(.6+.4*a))*(1-k)+.2*k), armL=(0, .01, .03, -.95, 0, .36), **ears(.06*b), **wag(2, t, .3))
    def sweep(t): s = S(T*t); return P(root=(.02*s, .012*abs(s), 0, 0, .20*s, .05*s), body=(0, 0, 0, .12, .10*s), head=(0, 0, .01, .12, -.10*s, -.04*s), armR=(.02*s, 0, .03, -.92, .30*s, .12+.18*s), armL=(.02*s, 0, .03, -.95, .30*s, -.26+.18*s), legL=(0, 0, .03*s, -.10*s), legR=(0, 0, -.03*s, .10*s), **ears(.1*S(T*t-1)), tail=(0, 0, 0, .1, -.4*s), tail2=(0, 0, 0, 0, -.4*S(T*t-.8)))
    def read(t):
        L, r = seat(S(T*2*t)); b = S(T*t); k = bump(t, .68, .86); return P(root=r, body=(0, 0, 0, .04+.01*b), head=(0, -.01, .02, .20+.02*b, .13*S(T*2*t)*(1-k), .05*b), armL=(0, .02, .05, -1.12, 0, -.30), armR=(0, .02+.03*k, .05, -1.12-.30*k, 0, .26+.34*k), **L, **ears(.05*b), **wag(1, t, .25))
    def strum(t): s, d = S(T*t), S(T*4*t); return P(root=(0, .014*abs(s), 0, 0, .06*s, .05*s, 1, 1+.02*S(T*2*t), 1), body=(0, 0, 0, -.04, .05*s), head=(0, .006*abs(s), 0, -.06+.05*S(T*2*t), .10*s, .14*s), armL=(0, .03, .04, -1.2, 0, .12+.04*s), armR=(0, .01, .04, -1.02+.05*d, 0, .26+.17*d), legL=(0, .02*max(0, s), 0, -.12*max(0, s)), **ears(.12*S(T*2*t-1)), **wag(2, t, .4))
    def fish(t): b = S(T*t); k = bump(t, .62, .74)+.7*bump(t, .76, .86); return P(root=(0, 0, 0, -.03*k, 0, .015*b), body=(0, 0, 0, .05-.10*k), head=(0, 0, .02, .10+.02*b-.05*k, .05*b, .06), armR=(0, .01, .03, -1.08-.03*b-.32*k, 0, .16), armL=(0, .01, .03, -1.02-.03*b-.30*k, 0, -.30), **ears(.05*b-.3*k), **wag(1, t, .3))
    def tinker(t):
        L, r = seat(S(T*t)); s, d = S(T*2*t), S(T*t); return P(root=r, body=(0, 0, 0, .08, 0, .02*d), head=(0, -.01, .03, .24+.02*s, .05*d, .07*d), armR=(0, .015+.012*s, .05, -1.05-.09*s, 0, .22+.07*S(T*2*t+1)), armL=(0, .015-.012*s, .05, -1.05+.09*s, 0, -.24+.05*S(T*2*t+2)), **L, **ears(.05*s), **wag(1, t, .3))
    def sip(t):
        L, r = seat(S(T*2*t)); k = ease(t, .16, .30)*(1-ease(t, .60, .74)); b = S(T*t); return P(root=r, body=(0, 0, 0, -.02-.05*k), head=(0, 0, .02*k, .06-.12*k, .10*b*(1-k), .06*b*(1-k)), armR=(.02*k, .02+.03*k, .04, -.95-.62*k, 0, .16+.26*k), armL=(0, 0, .03, -.75-.45*k, 0, .10-.35*k), **L, **ears(.05*b-.1*k), **wag(2, t, .3))
    def swing(t): a = ease(t, .10, .36)*(1-ease(t, .70, .98)); u = 1-2*a; h = bump(t, .10, .44); return P(root=(0, .07*h, 0, .03, .20*u, 0, 1-.02*h, 1+.05*h, 1-.02*h), body=(0, 0, 0, .06, .14*u), head=(0, 0, 0, -.06, -.10*u), armR=(0, .03, .03, -1.45-.35*h, .15*u, -.62*u-.10), armL=(0, 0, 0, -.45-.3*h, 0, .5+.3*h), legL=(0, .02*h, 0, .25*h), legR=(0, .02*h, 0, -.2*h), **ears(-.25*h), **wag(1, t, .5))
    def gaze(t): b = S(T*t); return P(root=(0, 0, 0, -.05, .12*b, 0), body=(0, 0, 0, -.07), head=(0, .005, 0, -.17+.03*S(T*2*t), .12*b, .04), armR=(.02, .05, .03, -1.72+.03*S(T*2*t), 0, .24), armL=(.01, .04, .03, -1.5, 0, -.20), **ears(-.1+.04*b), **wag(1, t, .3))
    return {'Water': (1.8, water), 'Dig': (1.35, dig), 'Pick': (1.5, pick), 'Hammer': (.85, hammer), 'Stir': (1.3, stir), 'Paint': (3.2, paint), 'Sweep': (1.3, sweep), 'Read': (4.2, read), 'Strum': (1.6, strum), 'Fish': (4.2, fish), 'Tinker': (1.6, tinker), 'Sip': (3.4, sip), 'Swing': (1.3, swing), 'Gaze': (4.0, gaze), 'Idle': (2.6, idle), 'Walk': (.62, walk), 'Run': (.42, run), 'Happy': (1.5, happy), 'Sad': (2.4, sad), 'Sleep': (3.4, sleep), 'Eat': (1.2, eat), 'Drink': (1.2, drink), 'Pet': (2.0, pet), 'Sick': (3.0, sick), 'Wave': (1.8, wave), 'Jump': (.85, jump), 'Dance': (.95, dance), 'Bathe': (4.6, bathe), 'Curious': (2.0, curious), 'Evolve': (3.2, evolve), 'Wake': (2.2, wake), 'Blink': (.2, blink), 'Reject': (1.4, reject), 'Birth': (3.0, birth), 'Talk': (1.8, talk), 'Sit': (4.5, sit), 'LookAround': (2.6, look)}

def export(form):
    c = Creature(form); g = GLB(); sc = form['look']['scale']*.88; L = form['look']; hc, hr, bc, br = c.hc, c.hr, c.bc, c.br
    pivot = {'root': V(0, 0, 0), 'body': V(0, .12, 0), 'head': V(0, bc[1]+br[1]*.62, .02), 'armL': c.arm*V(.96, 1, 1), 'armR': c.arm*V(-.96, 1, 1), 'legL': c.leg, 'legR': c.leg*V(-1, 1, 1),
             'earL': V(hr[0]*.6, hc[1]+hr[1]*.6, 0), 'earR': V(-hr[0]*.6, hc[1]+hr[1]*.6, 0), 'tail': c.tail+V(0, 0, .04), 'tail2': c.tail+V(0, .04, -.07), 'wingL': V(br[0]*.45, bc[1]+br[1]*.6, -br[2]*.7), 'wingR': V(-br[0]*.45, bc[1]+br[1]*.6, -br[2]*.7)}
    if L['ears'] == 'finEar': 
        for s, b in ((1, 'earL'), (-1, 'earR')): pivot[b] = V(s*hr[0]*.85, hc[1]+hr[1]*.05, -.05)
    if L['ears'] == 'leaf': pivot['earL'] = pivot['earR'] = V(0, hc[1]+hr[1]*.97, 0)
    A = c.extras(); eye_m = []
    ids = {}; top = g.node(form['id'], s=[sc]*3)
    for b in BONES: par = PARENT.get(b); ids[b] = g.node(b, top if par is None else ids[par], t=pivot[b] - (pivot[par] if par else 0))
    inv = np.tile(np.eye(4), (len(BONES), 1, 1))
    for i, b in enumerate(BONES): inv[i, 3, :3] = -pivot[b]
    skin = g.skin([ids[b] for b in BONES], inv)
    col = np.column_stack([c.c, c.len]); g.node('fur', top, mesh=g.mesh('fur', 'Fur', c.v, c.n, c.f, color=col, joints=c.j, weights=c.w), skin=skin)
    v, n, cc, f, bb, gg = np.concatenate(A.V), np.concatenate(A.N), np.concatenate(A.C), np.concatenate(A.F), np.concatenate(A.B), np.concatenate(A.G)
    j = np.zeros((len(v), 4)); j[:, 0] = bb; w = np.zeros((len(v), 4)); w[:, 0] = 1
    g.node('trim', top, mesh=g.mesh('trim', 'Trim', v, n, f, color=np.column_stack([np.clip(cc, 0, 1), 1-gg]), joints=j, weights=w), skin=skin)
    # Cara: ojos abombados y boca, como parches ceñidos a la superficie
    def patch(center, r, bulge, off, name, mat, nn=17):
        u = np.linspace(-1, 1, nn); X, Y = np.meshgrid(u, u); xy = np.column_stack([X.ravel(), Y.ravel()]); d = np.clip(np.hypot(X, Y).ravel(), 0, 1)
        if bulge: k = np.maximum(np.hypot(X, Y).ravel(), 1e-6); mx = np.maximum(np.abs(X), np.abs(Y)).ravel(); xy = xy * (mx/k)[:, None]; d = np.hypot(xy[:, 0], xy[:, 1])
        p = c.seen(center, xy*r) if bulge else c.project(center + xy*r); m = c.grad(p); flat = m.mean(0); flat /= np.linalg.norm(flat); m = mix(m, flat, .75 if bulge else 0); h = off + bulge*np.sqrt(np.clip(1-d**2, 0, 1)) - (.02*d**6 if bulge else 0); p = p + m*np.reshape(h, (-1, 1))
        i = np.arange(nn*nn).reshape(nn, nn); a, b, cc, dd = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); F = np.concatenate([np.stack([a, b, cc], 1), np.stack([a, cc, dd], 1)])
        nrm = m + (np.column_stack([xy*r/np.array(r).mean()*.75, np.zeros(len(xy))]) if bulge else 0); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); pv = p.mean(0) if bulge else pivot['head']
        uv = np.column_stack([xy[:, 0]*.5+.5, .5-xy[:, 1]*.5]); return g.node(name, ids['head'], t=pv-pivot['head'], mesh=g.mesh(name, mat, p-pv, nrm, F, uv=uv))
    ids['eye_L'] = patch(c.eyes[0], c.er, .03, .006, 'eye_L', 'Eye'); ids['eye_R'] = patch(c.eyes[1], c.er, .03, .006, 'eye_R', 'Eye')
    patch(c.mouth, V(.082, .075), 0, .013, 'mouth', 'Mouth', 11)
    for s, p, b in (('head', V(0, hc[1]+hr[1], 0), 'head'), ('mouth', V(0, c.mouth[1], hr[2]+.1), 'head'), ('hand_L', c.arm+V(.1, -.12, .1), 'armL'), ('hand_R', c.arm*V(-1, 1, 1)+V(-.1, -.12, .1), 'armR'), ('back', V(0, bc[1], -br[2]), 'body'), ('neck', V(0, bc[1]+br[1]*.8, br[2]), 'body')): g.node('socket_'+s, ids[b], t=p-pivot[b])
    info = {}
    for name, (dur, fn) in clips(c).items():
        k = max(3, int(round(dur*15))+1); ts = np.linspace(0, dur, k); poses = [fn(t/dur) for t in ts]; ch = []
        for b in BONES:
            a = np.array([p.get(b, (0,)*6+(1,)*3) for p in poses], float); base = pivot[b] - (pivot[PARENT[b]] if b in PARENT else 0)
            if np.abs(a[:, :3]).max() > 1e-4: ch.append((ids[b], 'translation', base + a[:, :3]))
            if np.abs(a[:, 3:6]).max() > 1e-4: ch.append((ids[b], 'rotation', np.array([quat(*r) for r in a[:, 3:6]])))
            if np.abs(a[:, 6:]-1).max() > 1e-4: ch.append((ids[b], 'scale', a[:, 6:]))
        if name == 'Blink': 
            for e in ('eye_L', 'eye_R'): ch.append((ids[e], 'scale', np.array([[1, 1, 1]]*k)))
        g.animation(name, ts, ch); info[name] = {'durationSeconds': dur, 'channels': len(ch), 'movingChannels': len(ch), 'loop': name in ('Idle', 'Walk', 'Run', 'Sleep', 'Eat', 'Drink', 'Sick', 'Dance', 'Bathe', *WORKS)}
    g.j['nodes'][top]['extras'] = {'furLength': (.085 if c.line != 'nacar' else .06), 'eye': L['eye'], 'eyes': L['eyes'], 'accent': L['accent'], 'line': c.line, 'height': float(v[:, 1].max()*sc)}
    os.makedirs(OUT, exist_ok=True); out = g.save(f"{OUT}/{form['id']}.glb.gz")
    return {'formID': form['id'], 'file': f"creatures/{form['id']}.glb.gz", **out, 'vertices': len(c.v)+len(v), 'triangles': len(c.f)+len(f), 'meshCount': 5, 'attachments': ['socket_back', 'socket_hand_L', 'socket_hand_R', 'socket_head', 'socket_mouth', 'socket_neck'], 'animations': info, 'lineage': form['lineage'], 'tier': form['tier'], 'from': form['from'], 'look': L}

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    want = sys.argv[1:]; todo = [f for f in FORMS if not want or f['id'] in want]
    with ProcessPoolExecutor(4) as ex: res = list(ex.map(export, todo))
    for r in res: print(r['formID'], r['triangles'], r['bytes'])
    if not want: json.dump(res, open(HERE + '/creatures.json', 'w'), ensure_ascii=False)
