"""De la escultura a la escena: las mismas piezas de los menús, en triángulos, para la mesa, la mano y el suelo.
   `python3 props.py` esculpe (unos segundos por pieza, en paralelo) y guarda en `build/esculpido.pkl`; `life.py` y `egg.py` leen de ahí."""
import os, pickle, sys
import numpy as np
from numpy import pi
HERE = os.path.dirname(os.path.abspath(__file__)); FILE = HERE+'/build/esculpido.pkl'
OPEN_GLASS = {'compota_brumosa', 'casero_mermelada_fresa', 'nectar_flor_papel'}      # de cerca no se nota el cristal; dentro está lo bueno
def group(q, scale=1., at=(0, 0, 0), turns=()):
    from sculpt import Many
    m = Many(q)
    for t in turns: m = m.turn(**t) if isinstance(t, dict) else m.at(*t)
    return Many([m]).big(scale).at(*at)
def held():
    """Cada herramienta como se agarra: la mano está en el origen y el brazo la levanta `a` radianes."""
    from seasons import THING, Many, curve, ball, egg, mix, ss, REDC
    from kit import Part
    T = lambda id: list(__import__('sculpt').flat(THING['tool_'+id]())) if False else list(THING['tool_'+id]()); q = {}
    q['can'] = (group(T('can')[:5], .62, (0, -.225, .06), [dict(y=pi/2)]), 1.1)
    q['shovel'] = (group(T('shovel')[:3], .85, (0, 0, .47), [dict(z=.6), dict(x=-pi/2)]), 1.35)
    q['hoe'] = (group(T('hoe'), .8, (0, 0, -.24), [dict(z=.6), dict(y=pi/2), dict(x=pi/2)]), 1.35)
    q['hammer'] = (group(T('hammer')[:8], .62, (0, -.12, 0), [dict(z=.55), dict(y=pi/2)]), 1.2)
    q['spoon'] = (group(T('spoon')[:2], .55, (0, .12, .02), [dict(z=.7), dict(z=pi)]), 1.2)
    q['broom'] = (group(T('broom')[:5], .92, (0, -.47, .06), [dict(z=-.55), dict(x=-.18)]), .95)
    q['duster'] = (group(T('duster'), .75, (0, 0, -.1), [dict(z=.6), dict(x=pi/2)]), 1.2)
    q['brush'] = (group(T('brush')[:3], .55, (0, 0, -.14), [dict(z=.65), dict(x=pi/2)]), 1.45)
    q['basket'] = (group(T('basket'), .5, (0, -.27, .03)), .9)
    q['pouch'] = (group(T('pouch')[:4], .42, (0, -.18, .02)), .9)
    q['book'] = (group(T('book')[:3], .6, (.13, .05, .1), [dict(x=pi/2), dict(y=pi), dict(x=.6)]), 1.15)
    q['lute'] = (group(T('lute'), .66, (.13, .02, .17), [dict(z=.6), dict(z=-1.0), dict(y=-.42)]), .95)
    rod = group(T('rod')[:3], 1.05, (0, -.04, -.14), [(.3, 0, 0), dict(y=-pi/2), dict(x=.328)])
    q['rod'] = (Many([rod, curve([(0, .4, .72), (0, .1, .8), (0, -.4, .82)], .004, '#fff6e0'), ball(.034, lambda p: mix('#ffffff', '#ef4a4a', ss(-.003, .003, p[:, 1])), gloss=.9).at(0, -.42, .82)]), 1.15)
    q['needles'] = (group(T('needles'), .5, (.13, -.17, .06), [dict(x=.5)]), 1.15)
    q['quill'] = (group(T('quill')[:2], .5, (.1, -.08, .1)), 1.15)
    q['wand'] = (group(T('wand')[:2], .5, (0, -.03, 0), [dict(z=.6), dict(x=.4)]), 1.4)
    q['net'] = (group(T('net')[:5], .72, (0, -.08, -.08), [dict(z=.57), (-.058, .46, 0), dict(y=-pi/2), dict(x=pi/4)]), 1.2)
    c = T('cup'); q['cup'] = (group(c[1:4]+c[5:], .34, (0, -.05, .05)), 1.2)
    q['spyglass'] = (group(T('spyglass')[:9], .6, (0, 0, -.04), [dict(z=.75), dict(x=-.35), dict(x=pi/2)]), 1.75)
    q['flowers'] = (group(T('flowers'), .6, (0, .1, .02)), 1.)
    return q
def jobs():
    from seasons import THING, FOOD
    out = [('food_'+k, None, 3600) for k in FOOD]+[('tool_'+k, None, 1500) for k in ('can', 'shovel', 'hoe', 'hammer', 'spoon', 'broom', 'duster', 'brush', 'basket', 'pouch', 'book', 'lute', 'rod', 'needles', 'quill', 'wand', 'net', 'cup', 'spyglass', 'flowers')]
    return out+[('set_blocks', .85, 2400), ('set_easel', 1.18, 2400), ('set_snowman', .92, 3000), ('kit_snack', .95, 3000), ('bit_ball', .25, 500), ('bit_weed', .5, 900), ('kit_trowel', .62, 1100), ('kit_can', .62, 1800), ('kit_basket', .9, 1500), ('kit_mound', 1, 260), ('kit_crust', 1, 320), ('kit_chunk', .9, 90), ('kit_clod', .8, 90), ('kit_seed', .8, 220), ('kit_sack', .8, 700)]
def one(job):
    from seasons import THING, FOOD
    from sculpt import mesh, Many, flat
    id, scale, tris = job
    if id.startswith('food_'):
        P = list(flat(FOOD[id[5:]]())); P = [q for q in P if not q.glass] if id[5:] in OPEN_GLASS else P; v, f, n, c, m = mesh(P, tris); lo, hi = v.min(0), v.max(0); k = min(.44/max(hi[0]-lo[0], hi[2]-lo[2]), .4/(hi[1]-lo[1])); v = (v-[(lo[0]+hi[0])/2, lo[1], (lo[2]+hi[2])/2])*k
    elif id.startswith('tool_'): P, a = held()[id[5:]]; v, f, n, c, m = mesh([P], tris); s, t = np.sin(a), np.cos(a); R = np.array([[1, 0, 0], [0, t, -s], [0, s, t]]); v, n = v@R.T, n@R.T
    else:
        v, f, n, c, m = mesh(THING[id](), tris); v = v*scale
        if id == 'bit_ball': v = v-(v.min(0)+v.max(0))/2
    a = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]]); wrong = np.einsum('ij,ij->i', a, n[f].mean(1)) < 0
    if wrong.mean() > .5: f = f[:, ::-1]
    return id, (v.astype('f4'), n.astype('f4'), f.astype('i4'), c.astype('f4'))
def sculpted():
    """{nombre: Part de kit.py}"""
    from kit import Part
    return {k: Part(v, n, f, np.zeros((len(v), 2)), c).soft() for k, (v, n, f, c) in pickle.load(open(FILE, 'rb')).items()}
def main(only=()):
    from multiprocessing import Pool
    old = pickle.load(open(FILE, 'rb')) if only and os.path.exists(FILE) else {}
    todo = [j for j in jobs() if not only or any(k in j[0] for k in only)]
    with Pool(4) as p: old.update(p.imap_unordered(one, todo))
    os.makedirs(HERE+'/build', exist_ok=True); pickle.dump(old, open(FILE, 'wb')); print(len(old), 'piezas', sum(len(q[2]) for q in old.values()), 'triángulos')
if __name__ == '__main__': main(sys.argv[1:])
