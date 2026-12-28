"""Foto rápida de piezas sueltas, sin abrir el juego: dos tonos, sombra arrojada y contorno, con el ángulo de la cámara.
Uso: python3 maqueta.py salida.png hogar pieza[,pieza…] [--mueble]   (las piezas son métodos de `World` o de `Kit` que devuelven una `Part`)"""
import sys
from kit import *
import embreex.rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from PIL import Image

def shot(p, w=420, h=420, pitch=.62, yaw=.25, pad=1.08, bg='#a8d070', ground=True, zoom=None):
    f = p.f; lo, hi = p.v[np.unique(f)].min(0), p.v[np.unique(f)].max(0); mid = (lo+hi)/2; sc = rs.EmbreeScene(); TriangleMesh(sc, p.v[f].astype('f4'))
    d = -V(sin(yaw)*cos(pitch), sin(pitch), cos(yaw)*cos(pitch)); right = np.cross(d, [0, 1, 0]); right /= np.linalg.norm(right); up = np.cross(right, d); q = p.v[np.unique(f)]-mid; half = max(np.abs(q@right).max(), np.abs(q@up).max()*w/h)*pad if zoom is None else zoom; S = 2
    X, Y = np.meshgrid((np.arange(w*S)+.5)/(w*S)*2-1, 1-(np.arange(h*S)+.5)/(h*S)*2); o = mid+X[..., None]*half*right+Y[..., None]*half*h/w*up-d*40; o = o.reshape(-1, 3); D = np.tile(d, (len(o), 1)); r = sc.run(o.astype('f4'), D.astype('f4'), output=1); hit = r['primID'] >= 0; i = r['primID'][hit]; u, v = r['u'][hit][:, None], r['v'][hit][:, None]; t = f[i]
    mixv = lambda a: a[t[:, 0]]*(1-u-v)+a[t[:, 1]]*u+a[t[:, 2]]*v
    pos = np.zeros((len(o), 3)); n = np.tile(V(0, 1, 0), (len(o), 1)).astype(float); c = np.tile(C(bg), (len(o), 1)); glow = np.zeros(len(o)); pos[hit] = mixv(p.v); n[hit] = mixv(p.n); c[hit] = mixv(p.c); glow[hit] = mixv(p.d[:, 2:3])[:, 0]; g = ~hit; k = (o[:, 1]-(lo[1] if ground else -99))/-D[:, 1]; pos[g] = o[g]+D[g]*k[g][:, None]; n[hit] *= -np.sign((n[hit]*D[hit]).sum(1, keepdims=True)+1e-9)
    L = V(-.45, .78, .44); L /= np.linalg.norm(L); sh = sc.run((pos+n*.012).astype('f4'), np.tile(L, (len(o), 1)).astype('f4'), query='OCCLUDED') >= 0; nl = (n@L); lit = np.clip((nl-.05)/.12, 0, 1)*~sh; lit = np.maximum(lit, glow); col = c*(mix(np.array([.66, .62, .74]), np.array([1.04, 1.02, .97]), lit[:, None]))
    dep = np.where(hit, ((pos-o)*D).sum(1), 60).reshape(h*S, w*S); nn = n.reshape(h*S, w*S, 3); e = np.zeros((h*S, w*S), bool)
    for ax in (0, 1): a = np.abs(np.diff(dep, axis=ax)) > .05*half; a = np.pad(a, [(0, 1), (0, 0)] if ax == 0 else [(0, 0), (0, 1)]); e |= a
    col = col.reshape(h*S, w*S, 3); col[e] = col[e]*.45; col = np.clip(col, 0, 1); return Image.fromarray((col*255).astype('uint8')).resize((w, h), Image.LANCZOS)
def sheet_of(ims, cols, out):
    w, h = ims[0].size; a = Image.new('RGB', (w*cols, h*-(-len(ims)//cols)))
    for i, m in enumerate(ims): a.paste(m, (i % cols*w, i//cols*h))
    a.save(out)

if __name__ == '__main__':
    import sys
    out, name, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
    if '--mueble' in sys.argv: from homekit import Kit as Make
    else: from world import World as Make
    s = Make(name); part = lambda n: s.make(n) if '--mueble' in sys.argv else getattr(s, n)()
    sheet_of([shot(part(n), 420, 420, .5, .25, bg='#d9b98c') for n in names], min(4, len(names)), out)
