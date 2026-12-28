"""Las escenas que Codex no ha dibujado (bosque, playa, mercado, estanques y cocinas), pintadas como láminas de Paperwood.
Las formas salen de las mallas del taller; la hierba, la arena, el agua y las hojas, de las pinceladas de sus láminas (`cloth`).
Deja en Art/paper/ la lámina `scene_<id>.webp` y en Art/play/ su relieve (`<id>.glb.gz`): solo las caras que se ven, sin color, para saber qué queda delante de qué.
Uso: python escenas.py [parte del nombre…]"""
import re, time
from laminas import cloth, smooth, noise as wide_noise, weave_night
import laminas
from mallas import *
BACK = 40.

def layers(p, unit, pitch, box, over, soft=2):
    """Color, luz, profundidad y piezas de la escena, mirada en paralelo dentro de `box` = (x0, x1, y0, y1) metros de pantalla."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    v, f = p['v'], p['f']; back = np.array([0, np.sin(pitch), np.cos(pitch)]); right = np.array([1., 0, 0]); up = np.cross(back, right); q = 1 / unit / over; x0, x1, y0, y1 = box; w, h = round((x1 - x0) / q), round((y1 - y0) / q)
    sc = rs.EmbreeScene(); TriangleMesh(sc, v[f].astype('f4')); X = x0 + (np.arange(w) + .5) * q
    _, weld = np.unique(np.round(v * 4000).astype(int), axis=0, return_inverse=True); weld = weld.ravel(); e = weld[f]; k = connected_components(coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(weld.max() + 1,) * 2), directed=False)[1]; piece = k[e[:, 0]]
    L = dict(col=np.zeros((h, w, 3), F), key=np.zeros((h, w), F), depth=np.full((h, w), 1e3, F), ident=np.full((h, w), -1, np.int32), glow=np.zeros((h, w), F), kind=np.zeros((h, w), F), sway=np.zeros((h, w), F), pos=np.zeros((h, w, 3), F), N=np.zeros((h, w, 3), F)); step = 160; seen = np.zeros(len(f), bool)
    for y in range(0, h, step):
        Y = y1 - (np.arange(y, min(h, y + step)) + .5) * q; gx, gy = np.meshgrid(X, Y); o = gx.reshape(-1, 1) * right + gy.reshape(-1, 1) * up + back * BACK; r = sc.run(o.astype('f4'), np.tile(-back, (len(o), 1)).astype('f4'), output=1); on = np.nonzero(r['primID'] >= 0)[0]; i = r['primID'][on]; seen[i] = True; u1, v1 = r['u'][on][:, None], r['v'][on][:, None]; t = f[i]
        mixed = lambda a: a[t[:, 0]] * (1 - u1 - v1) + a[t[:, 1]] * u1 + a[t[:, 2]] * v1; pos = mixed(v); N = mixed(p['n']); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; N *= np.where((N @ back) < -.15, -1, 1)[:, None]
        lit = ss(-.15, .85, N @ LIGHT) * (1 - .72 * (sc.run((pos + N * .02).astype('f4'), np.tile(LIGHT, (len(pos), 1)).astype('f4'), query='OCCLUDED', dists=np.full(len(pos), 40., 'f4')) >= 0)); at = (y + on // w, on % w)
        L['col'][at] = mixed(p['c']); L['key'][at] = lit; L['depth'][at] = (o[on] - pos) @ back; L['ident'][at] = piece[i]; L['glow'][at] = mixed(p['glow'][:, None])[:, 0]; L['kind'][at] = p['d'][t[:, 0], 0]; L['sway'][at] = p['d'][t[:, 0], 1]; L['pos'][at] = pos; L['N'][at] = N
    # El rincón oscuro cambia despacio: basta con la mitad de puntos.
    G = np.random.default_rng(4).normal(size=(14, 3)); G /= np.linalg.norm(G, axis=1, keepdims=True); s = over * soft; pos, N, on = L['pos'][::s, ::s], L['N'][::s, ::s], L['ident'][::s, ::s] >= 0; P, M = pos[on].astype(float), N[on].astype(float); hid = np.zeros(len(P)); tot = np.zeros(len(P))
    for g in G: c = np.clip(M @ g, 0, 1); hid += c * (sc.run((P + M * .02).astype('f4'), np.tile(g, (len(P), 1)).astype('f4'), query='OCCLUDED', dists=np.full(len(P), .75, 'f4')) >= 0); tot += c
    a = np.ones(on.shape, F); a[on] = 1 - hid / np.maximum(tot, 1e-3); L['ao'] = nd.zoom(nd.gaussian_filter(a, .8), (h / a.shape[0], w / a.shape[1]), order=1)[:h, :w]; L['seen'] = seen; return L

def fine(kind, H, W, seed, k):
    """El mismo campo con la pincelada `k` veces más menuda."""
    c = cloth(kind, int(H / k) + 2, int(W / k) + 2, seed); return np.clip(np.asarray(Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), F) / 255, 0, 1)
def grain(kind, H, W, seed, wide=34):
    """La pincelada de Codex sin su color: por cuánto multiplica al que haya debajo."""
    c = cloth(kind, H, W, seed); return np.clip(c / np.maximum(nd.gaussian_filter(c, (wide, wide, 0)), .05), .35, 1.9)
hue = lambda c: (c[..., 1] - np.maximum(c[..., 0] * .97, c[..., 2]))      # >0: verde

def paint(p, water, unit=150, pitch=.60, box=(-6.8, 6.8, -4, 6), over=2, seed=1, thing=230, leafy='hoja', lawn='cesped', sand='arena', bg=None, seacol=None, indoors=False, leaf=5, small=.72, autumn=False):
    t0 = time.time(); base = join(p, *water) if water else p; n0 = len(p['f']); L = layers(base, unit, pitch, box, over); print('  capas', round(time.time() - t0), flush=True)
    h, w = L['key'].shape; n = -(-max(h, w) // (8 * over)) * 8 * over; full = lambda a, fill=0.: np.pad(a, ((0, n - h), (0, n - w)) + ((0, 0),) * (a.ndim - 2), constant_values=fill); solid = L['ident'] >= 0; deep = L['depth'].copy(); deep[~solid] = 1e3
    im = ink_wash(full(L['col']), full(nd.gaussian_filter(L['key'], over * .9)), full(L['ao'], 1.), full(np.where(solid, deep / 7, 9.).astype(F), 9.), full(L['ident'], -1), full(solid.astype(F)), full(L['glow']), over, seed, 1.12, 0., thing / 256)[:h // over, :w // over]
    im = im[..., :3].astype(F) / 255 * (im[..., 3:] / 255.) + (0 if bg is None else 0); H, W = im.shape[:2]; print('  tinta', round(time.time() - t0), flush=True)
    low = lambda a: a[:H * over, :W * over].reshape(H, over, W, over, *a.shape[2:]).mean((1, 3)).astype(F); at = lambda a: a[over // 2::over, over // 2::over][:H, :W]
    flat = (np.abs(L['N'][..., 1]) > .72) & solid; first = np.bincount(L['ident'][solid].ravel()); land = np.argmax(first); isle = L['ident'] == land; green = (hue(L['col']) > .035) | (autumn & (L['col'][..., 0] - L['col'][..., 2] > .3)); leafs = (L['sway'] > .05) & green & (np.abs(L['kind'] - .03) < .03) & ~isle; big = nd.binary_opening(leafs, iterations=5 * over); leafs &= nd.binary_dilation(big, iterations=4 * over)
    wet = np.zeros((h, w), bool) if not water else (np.isin(L['ident'], [q for q in np.unique(L['ident'][solid]) if L['wet'](q)]) if 'wet' in L else (np.abs(L['kind'] - .99) < .02))
    pal, key, ao = palette(low(L['col'])), low(L['key']), low(L['ao']); shade = lambda k: (.62 + .40 * ss(.05, .75, k))[..., None] * (1 - .34 * np.clip(1 - ao, 0, 1))[..., None] * np.array([1, .985, .97], F)
    if not indoors:
        # El suelo: hierba donde es verde y arena o tierra donde no.
        g, s = low((isle & green).astype(F)), low((isle & ~green).astype(F)); tone = pal * shade(key + wide_noise(H, W, 40, seed) * .10)
        if g.max() > .5: im += (tone * grain(lawn, H, W, seed) - im) * (g * .92)[..., None]
        if s.max() > .5: im += (tone * (.45 + .55 * grain(sand, H, W, seed + 1)) - im) * (s * .85)[..., None]
        edge = nd.gaussian_filter(((g > .5) & (nd.minimum_filter(g, 3) < .5) & (nd.maximum_filter(s, 3) > .5)).astype(F), .8); im += (im * .62 - im) * (edge * .8)[..., None]
    # Troncos: la corteza de la casa del árbol.
    size = np.bincount(L['ident'][solid].ravel()); brown = solid & ~isle & (L['col'][..., 0] > L['col'][..., 2] * 1.35) & (L['col'][..., 0] < .72) ; tall = np.array([i for i in np.nonzero(size > (.55 * unit * over) ** 2)[0] if i != land and np.ptp(L['pos'][..., 1][(L['ident'] == i)][::50]) > 1.15])
    if len(tall) and not indoors: t = low((np.isin(L['ident'], tall) & brown).astype(F)); bark = cloth('corteza', H, W, seed + 9) * 1.06; im += (bark * shade(key) * (.86 + .5 * (pal.mean(2) / max(.05, pal[t > .5].mean() if (t > .5).any() else 1) - 1))[..., None] - im) * (nd.gaussian_filter(t, .7) * .86 * (1 - .8 * ss(.45, .2, im.mean(2)) * 0))[..., None]
    if wet.any():
        m = low(wet.astype(F)); sea = cloth('mar', H, W, seed + 3); sea = sea / sea.mean((0, 1)) * (np.array(seacol, F) if seacol is not None else sea.mean((0, 1))); d = nd.distance_transform_edt(m > .5); n1, n2 = wide_noise(H, W, 22, 5), wide_noise(H, W, 26, 6); foam = np.exp(-((d - 2.5 - n1 * 1.2) / 1.9) ** 2) + .55 * np.exp(-((d - 13 - n2 * 4) / 1.8) ** 2); sea = sea * (1 - .16 * np.exp(-d / 26))[..., None]
        sea = sea + (np.array([.97, .955, .90], F) - sea) * np.clip(foam, 0, 1)[..., None] * .8; im += (sea * (1 - .25 * np.clip(1 - ao, 0, 1))[..., None] - im) * m[..., None]
    print('  suelo', round(time.time() - t0), flush=True)
    if leafs.any():
        # Las copas: hoja a hoja. Cada una toma el color y la luz del punto donde nace, así el borde lo hacen las hojas.
        ink = fine(leafy, H, W, seed + 5, small); lab, c = laminas.cells(ink, leaf); m = low(leafs.astype(F)) > .5; ids = at(L['ident']); cy, cx = np.clip(c[:, 0].astype(int), 0, H - 1), np.clip(c[:, 1].astype(int), 0, W - 1)
        part = nd.mean(m, lab, np.arange(1, len(c) + 1)); keep = part > .42; who = np.r_[-1, np.where(keep, ids[cy, cx], -1)]; soft = nd.gaussian_filter(np.where(m[..., None], pal, 0), (3, 3, 0)) / np.maximum(nd.gaussian_filter(m.astype(F), 3), .05)[..., None]; kk = nd.gaussian_filter(np.where(m, key, 0), 4) / np.maximum(nd.gaussian_filter(m.astype(F), 4), .05)
        spot = soft * (.50 + .56 * ss(.02, .72, kk))[..., None] * (1 - .30 * np.clip(1 - ao, 0, 1))[..., None]; each = np.vstack([[0, 0, 0], np.stack([nd.mean(np.where(m, spot[..., i], np.nan) if False else spot[..., i], lab, np.arange(1, len(c) + 1)) for i in range(3)], 1)]).astype(F)
        mask = nd.gaussian_filter((who[lab] >= 0).astype(F), .7); ratio = np.clip(ink / np.maximum(nd.gaussian_filter(ink, (26, 26, 0)), .05), .3, 1.9); near = spot * .55 + each[lab] * .45; near = np.where((nd.maximum_filter(m, 3))[..., None], near, each[lab]); out = near * (.30 + .74 * ratio); im += (out - im) * mask[..., None]
        z = who[lab]; ring = np.zeros((H, W), F)
        for a in (0, 1):
            r = np.roll(z, 1, a); ring = np.maximum(ring, ((r != z) & ((r >= 0) | (z >= 0))).astype(F))
        ring = np.clip(nd.gaussian_filter(nd.maximum_filter(ring, 2), .8) * 1.35, 0, 1) * (.72 + .28 * wide_noise(H, W, 24, seed + 7)); im += (INK * .78 - im) * (ring * .62)[..., None]
    print('  hojas', round(time.time() - t0), flush=True); return np.clip(im, 0, 1), L['seen'][:n0], low(solid.astype(F))

def scene(f, names=('land',), pat=None):
    m = model(f); parts, water = [], []
    for name, x in m.nodes.items():
        if 'mesh' not in x or not name: continue
        if name.startswith('water'):
            q = m.part(name, place=True); q['d'] = np.tile([.99, 0], (len(q['v']), 1)); q['c'] = np.tile([.35, .75, .85], (len(q['v']), 1)); water.append(q)
        elif name.startswith('land') or pat and re.search(pat, name):
            q = m.part(name, place=True); at = m.j['meshes'][x['mesh']]['primitives'][0]['attributes']; q['d'] = m.get(at['_DETAIL'])[:, :2]; parts.append(q)
    return m, parts, water
_join = join
def join(*parts): o = _join(*parts); o['d'] = np.concatenate([q['d'] for q in parts]); return o

def lights(p, w, shot):
    """Dónde hay algo que se enciende al caer la tarde (ventanas, farolas, hongos): sitio en el mundo y radio."""
    L = layers(join(p, *w) if w else p, shot['unit'], shot['pitch'], shot['box'], 1); on = L['glow'] > .3; lab, n = nd.label(nd.binary_dilation(on, iterations=6)); out = []
    for i, box in enumerate(nd.find_objects(lab)):
        m = (lab[box] == i + 1) & on[box]; area = m.sum()
        if area >= 10: out.append([*np.round(L['pos'][box][m].mean(0), 2).tolist(), round(float(np.clip(np.sqrt(area) / shot['unit'] * 1.5, .22, 1.1)), 2)])
    return out, L

SPAN = 24.
SHOTS = {'pond': dict(unit=150, pitch=.72, box=(-5., 5., -5.4, 5.6), thing=300), 'cook': dict(unit=230, pitch=.74, box=(-2.3, 2.3, -2.4, 3.3), thing=330, indoors=True), 'out': dict(unit=130, pitch=.60, box=(-6.9, 6.9, -4.45, 7.75), thing=270, small=.8)}
COLD = {'forest': 'hoja'}
def make(id):
    """La lámina y el relieve de una escena, con lo que de ella se mueve colgado aparte."""
    from glb import GLB
    kind = id.split('_')[0]; shot = dict(SHOTS[kind]); f = f'play/{id}.glb.gz'; m, a, w = scene(f); pad = .1; x0, x1, y0, y1 = shot['box']; shot['box'] = (x0 - pad, x1 + pad, y0 - pad, y1 + pad); p = join(*a); seed = zlib.crc32(id.encode()) % 97
    lamps, L = lights(p, w, shot)
    if '--relieve' in sys.argv: seen = L['seen'][:len(p['f'])]; size = Image.open(f'{ART}paper/scene_{id}.webp').size
    else: im, seen, solid = paint(p, w, seed=seed, **shot)
    top = next(x for x in m.j['nodes'] if x.get('extras') and x['name'] == id); info = dict(top['extras']); k = round(pad * shot['unit']); 
    if '--relieve' not in sys.argv:
        im = im[k:-k, k:-k]; solid = solid[k:-k, k:-k]; size = (im.shape[1], im.shape[0])
        if solid.min() < .99: sky = np.array(srgb(info['sky']), F); im = im + sky * (1 - solid)[..., None]
        laminas.save(im, f'{ART}paper/scene_{id}.webp', q=86)
    info['glow'] = lamps; info['plate'] = {'unit': shot['unit'], 'pitch': shot['pitch'], 'box': [x0, x1, y0, y1], 'size': list(size)}
    g = GLB(); root = g.node(id, extras=info)
    def put(name, q0, fc, extras=None, t=None):
        u, i = np.unique(fc, return_inverse=True); i = i.reshape(-1, 3); q, n = q0['v'][u], q0['n'][u]; n = np.where((n @ np.array([0, np.sin(shot['pitch']), np.cos(shot['pitch'])]) < -.05)[:, None], -n, n); g.node(name, root, t=t, s=[SPAN] * 3, extras=extras, mesh=g.mesh(name, 'Paper', q, n, i, span=SPAN)); return len(i)
    tri = put('land', p, p['f'][seen])
    if w: q = _join(*w); tri += put('water', dict(q, n=np.tile([0, .01, 0], (len(q['v']), 1))), q['f'])
    for name, x in m.nodes.items():
        if not name or name[:3] not in ('st_', 'act'): continue
        if name.startswith('st_'): q = m.part(name); tri += put(name, q, q['f'], x['extras'], x.get('translation'))
        else: g.node(name, root, t=x.get('translation'), extras=x['extras'])
        if name in ('act_wheel', 'act_wheel_old'): q = m.part(name); tri += put('base_' + ('old' if name.endswith('old') else 'new'), q, np.concatenate(wheel_parts(q)[0]), t=x.get('translation'))
    out = g.save(f'{ART}play/{id}.glb.gz'); print(id, size, tri, out['bytes'] // 1024, 'KB', os.path.getsize(f'{ART}paper/scene_{id}.webp') // 1024, 'KB', flush=True)
if __name__ == '__main__':
    todo = ['out_forest', 'out_beach', 'out_market'] + [f'{k}_{b}' for k in ('pond', 'cook') for b in ('mistwood', 'dewmeadow', 'pearlcove', 'starlitgrove', 'cloudisles', 'amberwood', 'snowlantern', 'crystaloasis')]
    for id in todo:
        if not sys.argv[1:] or any(q in id for q in sys.argv[1:] if q[0] != '-') or sys.argv[1:] == ['--relieve']: make(id)
