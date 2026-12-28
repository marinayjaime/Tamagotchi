"""Dibujos de Paperwood a partir de las mallas del taller: herramientas, cultivos, obras, peces, puestos… Cada pieza se mira con la cámara fija del juego
y la pinta `ink_wash`. Deja en Art/paper/ las hojas `cosas_N.webp` y `cosas.json`: {nombre: {a: hoja, r: [x, y, ancho, alto], o: [x, y] del punto de apoyo, u: píxeles por metro}}.
Uso: python mallas.py [parte del nombre…]   (sin nada, las que falten; con nombres, esas otra vez)"""
import gzip, json, struct, zlib
from objetos import *
import embreex.rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from PIL import Image
KINDS = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

class Model:
    """Lee un GLB del taller: `part(nombre)` da puntos, normales, caras y colores en metros."""
    def __init__(s, path):
        b = gzip.open(path).read(); n = struct.unpack('<I', b[12:16])[0]; s.j = json.loads(b[20:20 + n]); s.b = b[28 + n:]; s.nodes = {x.get('name'): x for x in s.j['nodes']}
    def get(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; t = np.dtype(KINDS[a['componentType']]); w = WIDE[a['type']]; step = v.get('byteStride') or t.itemsize * w; at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        x = np.lib.stride_tricks.as_strided(np.frombuffer(s.b, np.uint8, offset=at, count=step * (a['count'] - 1) + t.itemsize * w), (a['count'], t.itemsize * w), (step, 1)).copy().view(t).reshape(a['count'], w)
        return x.astype(np.float64) / np.iinfo(t).max if a.get('normalized') else x
    def part(s, name, place=False):
        node = s.nodes[name]; at = s.j['meshes'][node['mesh']]['primitives'][0]; k = at['attributes']; v = s.get(k['POSITION'])[:, :3] * np.array(node.get('scale', [1, 1, 1])); v = v + np.array(node.get('translation', [0, 0, 0])) if place else v
        d = s.get(k['_DETAIL']) if '_DETAIL' in k else np.zeros((len(v), 4)); return dict(v=v, n=s.get(k['NORMAL'])[:, :3], f=s.get(at['indices']).reshape(-1, 3).astype(int), c=s.get(k['COLOR_0'])[:, :3], glow=d[:, 2])
def join(*parts):
    v, n, f, c, g, base = [], [], [], [], [], 0
    for p in parts: v.append(p['v']); n.append(p['n']); f.append(p['f'] + base); c.append(p['c']); g.append(p['glow']); base += len(p['v'])
    return dict(v=np.concatenate(v), n=np.concatenate(n), f=np.concatenate(f), c=np.concatenate(c), glow=np.concatenate(g))
def turned(p, x=0, y=0, z=0, at=(0, 0, 0), k=1.): R = sculpt.rot(x, y, z).astype(float); return dict(p, v=p['v'] @ R.T * k + np.array(at), n=p['n'] @ R.T)

LIGHT = np.array([-.5, .72, .5]) / np.linalg.norm([-.5, .72, .5])
def drawing(p, unit=256, yaw=0., pitch=.60, over=3, seed=0, line=1., pale=0.):
    """Devuelve la imagen y el píxel donde cae el origen de la pieza."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    v, f = p['v'], p['f']; used = np.unique(f); back = np.array([np.sin(yaw) * np.cos(pitch), np.sin(pitch), np.cos(yaw) * np.cos(pitch)]); right = np.array([np.cos(yaw), 0, -np.sin(yaw)]); up = np.cross(back, right)
    X, Y = v[used] @ right, v[used] @ up; m = 7; x0, y1 = X.min() - m / unit, Y.max() + m / unit; w, h = int(np.ceil((X.max() - x0) * unit + m)), int(np.ceil((y1 - Y.min()) * unit + m)); size = int(np.ceil(max(w, h) / 8) * 8); n = size * over; q = 1 / unit / over
    sc = rs.EmbreeScene(); TriangleMesh(sc, v[f].astype('f4')); gx, gy = np.meshgrid(x0 + (np.arange(n) + .5) * q, y1 - (np.arange(n) + .5) * q); o = gx.reshape(-1, 1) * right + gy.reshape(-1, 1) * up + back * 30; D = np.tile(-back, (len(o), 1)); r = sc.run(o.astype('f4'), D.astype('f4'), output=1); on = np.nonzero(r['primID'] >= 0)[0]; i = r['primID'][on]; u1, v1 = r['u'][on][:, None], r['v'][on][:, None]; t = f[i]
    mixed = lambda a: a[t[:, 0]] * (1 - u1 - v1) + a[t[:, 1]] * u1 + a[t[:, 2]] * v1; pos = mixed(v); N = mixed(p['n']); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; N *= np.where((N @ back) < -.15, -1, 1)[:, None]; col = mixed(p['c']); glow = mixed(p['glow'][:, None])[:, 0]
    # Piezas: lo que está unido y es del mismo color.
    _, weld = np.unique(np.round(v * 4000).astype(int), axis=0, return_inverse=True); weld = weld.ravel(); e = weld[f]; k = connected_components(coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(weld.max() + 1,) * 2), directed=False)[1]
    tone = np.round(p['c'][f].mean(1) * 5).astype(int) @ [1, 7, 49]; ident = k[e[:, 0]] * 1000 + (tone * 0)
    span = max(size / unit, .2); rays = lambda d, far: (lambda z: (z >= 0) & True)(sc.run((pos + N * .006 * span).astype('f4'), np.tile(d, (len(pos), 1)).astype('f4'), query='OCCLUDED', dists=np.full(len(pos), far, 'f4')))
    key = ss(-.15, .85, N @ LIGHT) * (1 - .7 * rays(LIGHT, 40.)); G = np.random.default_rng(4).normal(size=(14, 3)); G /= np.linalg.norm(G, axis=1, keepdims=True); hid = np.zeros(len(pos)); tot = 0
    for g in G: c = np.clip(N @ g, 0, 1); hid += c * rays(g, span * .3); tot = tot + c
    ao = 1 - hid / np.maximum(tot, 1e-3)
    full = lambda x, fill=0.: (lambda z: (z.__setitem__(on, x), z.reshape((n, n) + z.shape[1:]))[1])(np.full((n * n,) + np.shape(x)[1:], fill, F))
    A = nd.gaussian_filter(full(ao, 1.), over * 1.2); K = full(key); im = ink_wash(full(col), nd.gaussian_filter(K, over * .8), A, full(((o[on] - pos) @ back) / span * .8, 9.), full(ident[i], -1), full(np.ones(len(on))), full(glow), over, seed, line, pale)
    return im[:h, :w], (-x0 * unit, y1 * unit)

# ---------- Qué se dibuja ----------
ART = ROOT + '/Art/'; BOX = os.path.dirname(HERE) + '/build/papel/cosas'; SIDE = 2048
_models = {}
def model(f):
    if f not in _models: _models[f] = Model(ART + f)
    return _models[f]
def mesh(f, name, **k): return lambda: drawing(model(f).part(name), seed=zlib.crc32(name.encode()) % 9999, **k)
def sculpted(name, tall, grip=(.5, 1), **k):
    """Pieza esculpida de `things.py`/`foods.py`, sin cara. `tall`: metros de lado; `grip`: punto de apoyo en partes del dibujo."""
    def go():
        from seasons import THING, FOOD
        side = int(np.clip(tall * k.pop('unit', 400), 48, 256)) // 8 * 8; make = FOOD[name[5:]] if name.startswith('food_') else THING[name]; im = drawn(make(), side, 3, seed=zlib.crc32(name.encode()) % 9999, **k)[0]
        a = im[..., 3] > 8; ys, xs = np.nonzero(a); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; im = im[y0:y1, x0:x1]; return im, ((x1 - x0) * grip[0], (y1 - y0) * grip[1]), side / tall
    return go
def works(name, phase):
    """Obra del jardín; en la fase 2, el andamio con la obra terminada cortada por donde va."""
    def go():
        m = model('worlds/lot_mistwood.glb.gz'); p = m.part(f'site_{name}_{phase}')
        if phase == 2:
            axis, limit = m.nodes[f'site_{name}_2'].get('extras', {}).get('cut', (0, 0)); q = m.part(f'site_{name}_3')
            if axis or name in ('deck', 'ducks'): mid = q['v'][q['f']][:, :, 1 if axis else 0].mean(1); p = join(p, dict(q, f=q['f'][mid < limit]))
        return drawing(p, 230, seed=zlib.crc32(name.encode()) % 9999 + phase)
    return go
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def shape(v, f, c): 
    """Malla suelta con normales por vértice."""
    v, f, c = np.array(v, float), np.array(f, int), np.array(c, float); n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], q)
    return dict(v=v, n=n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9), f=f, c=c, glow=np.zeros(len(v)))
def tuft(kind, seed):
    """Una mala hierba: hojas finas que salen del mismo sitio; con margaritas o con hoja ancha."""
    r = np.random.default_rng(seed); parts = []; broad = kind == 'broad'
    for i in range(8 if broad else 15):
        a = i * 2.4 + r.random() * .5; out = np.array([np.cos(a), 0, np.sin(a) * .8]); side = np.array([-out[2], 0, out[0]]); L = r.uniform(.11, .16) if broad else r.uniform(.12, .23); W = L * .27 if broad else .012; lean = r.uniform(.5, .95) if broad else r.uniform(.12, .6); v, c, f = [], [], []; tone = srgb(['#7d9a45', '#6c8a3a', '#93ad55', '#5c7a36'][i % 4])
        for k in range(9):
            t = k / 8; mid = out * (lean * L * t ** 1.4 + .012) + np.array([0, L * (t - .38 * lean * t * t), 0]); w = W * (np.sin(np.pi * min(1, t * .86 + .10)) if broad else 1 - t ** 2.2) + .0008
            for s_ in (-1, 0, 1): v.append(mid + side * w * s_ + np.array([0, (-.12 if s_ == 0 else 0) * w * 2, 0])); c.append(tone * (.80 + .28 * t) * (.86 if s_ == 0 and broad else 1))
        for k in range(8):
            for j in (0, 1): q = k * 3 + j; f += [[q, q + 1, q + 3], [q + 1, q + 4, q + 3]]
        parts.append(shape(v, f, c))
    if kind == 'daisy':
        for i in range(3):
            at = np.array([(i - 1) * .055 + .01, .17 + .03 * (i % 2), .03 + .02 * (i % 2)]); v, c, f = [at + np.array([0, .004, .004])], [srgb('#e8b13c')], []
            for k in range(60): a = k / 60 * 6.2832; R = .030 * (.62 + .38 * abs(np.cos(a * 3))); v += [at + np.array([np.cos(a) * .010, np.sin(a) * .008, .006]), at + np.array([np.cos(a) * .011, np.sin(a) * .009, .002]), at + np.array([np.cos(a) * R, np.sin(a) * R * .85, 0])]; c += [srgb('#e8b13c'), srgb('#f7efdc'), srgb('#fbf6ea')]
            for k in range(60): a, b = 1 + k * 3, 1 + (k + 1) % 60 * 3; f += [[0, a, b], [a, a + 1, b], [b, a + 1, b + 1], [a + 1, a + 2, b + 1], [b + 1, a + 2, b + 2]]
            parts.append(shape(v, f, c))
    return lambda: drawing(join(*parts), 400, seed=seed, line=.8)
def crust(seed):
    """Un terrón seco y agrietado, pegado al suelo."""
    def go():
        r = np.random.default_rng(seed); N, M = 34, 72; pts = r.uniform(-1, 1, (7, 2)); v, c, f = [], [], []; edge = lambda a: 1 + .07 * np.sin(a * 3 + seed) + .06 * np.sin(a * 5 + seed * 2) + .03 * np.sin(a * 11 + seed * 3)
        for i in range(N + 1):
            for j in range(M):
                a = j / M * 6.2832; t = i / N; sq = (abs(np.cos(a)) ** 5 + abs(np.sin(a)) ** 5) ** (-1 / 5); x, z = np.cos(a) * t * sq * edge(a), np.sin(a) * t * sq * edge(a); d = np.sort(np.hypot(pts[:, 0] - x + .05 * np.sin(z * 9), pts[:, 1] - z + .05 * np.sin(x * 9))); crack = np.exp(-((d[1] - d[0]) / .045) ** 2)
                v.append([x * .135, .022 * (1 - t ** 6) - .010 * crack, z * .125]); tone = srgb('#b98f63') * (.95 + .07 * np.sin(x * 5 + seed) * np.cos(z * 4)); c.append(tone * (1 - .42 * crack) * (1 - .12 * t ** 8))
        for i in range(N):
            for j in range(M): a, b = i * M + j, i * M + (j + 1) % M; f += [[a, b, a + M], [b, b + M, a + M]]
        return drawing(shape(v, [[a, c_, b] for a, b, c_ in f], c), 400, seed=seed, line=.7)
    return go
def kite():
    """La cometa con su hilo hasta la mano."""
    from PIL import ImageDraw; im, _, u = sculpted('tool_kite', .5, unit=360)(); W, H = 400, 420; o = Image.new('RGBA', (W * 3, H * 3)); d = ImageDraw.Draw(o); k = Image.fromarray(im); t = np.linspace(0, 1, 40); a, b = np.array([k.width * .55, k.height * .55]), np.array([W - 12, H - 12]); pts = [tuple((a + (b - a) * s + np.array([-34, 40]) * np.sin(s * np.pi)) * 3) for s in t]; d.line(pts, fill=(120, 84, 56, 255), width=5, joint='curve'); o = o.resize((W, H), Image.LANCZOS); o.paste(k, (0, 0), k); return np.asarray(o), (W - 12, H - 12), u

LIFE = 'props/life.glb.gz'; HALF = np.pi / 2
PROJECTS = ['scarecrow', 'birdhouse', 'mushrooms', 'ducks', 'statue', 'lanterns', 'beehive', 'gallery', 'arch', 'well', 'deck', 'windmill', 'greenhouse']
def jobs():
    """{hoja: {nombre: función}}"""
    J = {'huerto': {}, 'obras': {}, 'platos': {}}; H, W, D = J['huerto'], J['obras'], J['platos']; names = list(model(LIFE).nodes)
    for n in ('shovel', 'hoe', 'broom', 'spoon', 'brush', 'hammer', 'duster', 'rod', 'net'): H['tool_' + n] = mesh(LIFE, 'tool_' + n, unit=300, yaw=HALF, pitch=.1)
    H['tool_can'] = sculpted('kit_can', .42, (.72, .08)); H['tool_book'] = sculpted('tool_book', .40, (.5, .55)); H['tool_cup'] = sculpted('tool_cup', .24, (.6, .6)); H['tool_lute'] = sculpted('tool_lute', .60, (.55, .55)); H['tool_flowers'] = sculpted('tool_flowers', .36, (.5, .85)); H['tool_needles'] = sculpted('tool_needles', .36, (.5, .6)); H['tool_quill'] = sculpted('tool_quill', .36, (.5, .6)); H['tool_basket'] = sculpted('tool_basket', .42, (.5, .12)); H['tool_pouch'] = sculpted('tool_pouch', .26, (.5, .15)); H['tool_wand'] = sculpted('tool_wand', .36, (.3, .8)); H['tool_spyglass'] = sculpted('tool_spyglass', .36, (.8, .7)); H['tool_kite'] = kite
    for n in ('kit_basket', 'kit_can', 'kit_trowel', 'kit_sack'): H[n] = sculpted(n, float(np.ptp(model(LIFE).part(n)['v'], 0).max()), {'kit_trowel': (.5, .96), 'kit_can': (.15, .5)}.get(n, (.5, .9)))
    for n in ('kit_mound', 'kit_seed', 'kit_clod', 'kit_chunk', 'bit_sprout', 'bit_ball', 'bit_bubble'): H[n] = mesh(LIFE, n, unit=400)
    for i, k in enumerate(('blade', 'daisy', 'broad', 'blade', 'daisy')): H['bit_weed_%d' % i] = tuft(k, 11 + i)
    for i in range(3): H['kit_crust_%d' % i] = crust(5 + i)
    for n in ('set_easel', 'set_blocks', 'set_snowman', 'set_picnic', 'set_puddle', 'set_leaves'): H[n] = mesh(LIFE, n, unit=230)
    for n in names:
        if n and n.startswith('crop_'): H[n] = mesh(LIFE, n, unit=360)
    for n in PROJECTS:
        for phase in (1, 2, 3): W[f'site_{n}_{phase}'] = works(n, phase)
    L = 'worlds/lot_mistwood.glb.gz'; W['site_windmill_spin_0'] = mesh(L, 'site_windmill_spin_0', unit=230, pitch=0.); W['site_beehive_bees_0'] = mesh(L, 'site_beehive_bees_0', unit=400)
    for i in range(4): W[f'site_ducks_swim_{i}'] = mesh(L, f'site_ducks_swim_{i}', unit=230)
    from seasons import FOOD
    for k in FOOD: D['food_' + k] = sculpted('food_' + k, .46, (.5, .86), unit=360)
    J['valle'] = {'nest': mesh('props/valley.glb.gz', 'land_nest_0', unit=230)}
    return J
def bake(job):
    sheet_, name = job; path = f'{BOX}/{name}'
    if not os.path.exists(path + '.json') or any(a in name for a in sys.argv[1:]):
        got = jobs()[sheet_][name](); im, at = got[0], got[1]; unit = got[2] if len(got) > 2 else jobs()[sheet_][name].__closure__ and dict(zip(jobs()[sheet_][name].__code__.co_freevars, [c.cell_contents for c in jobs()[sheet_][name].__closure__])).get('k', {}).get('unit', 230)
        a = im[..., 3] > 4; ys, xs = np.nonzero(a); x0, x1, y0, y1 = max(0, xs.min() - 1), xs.max() + 2, max(0, ys.min() - 1), ys.max() + 2; Image.fromarray(im[y0:y1, x0:x1]).save(path + '.png'); json.dump({'o': [round(float(at[0] - x0), 1), round(float(at[1] - y0), 1)], 'u': round(float(unit), 1)}, open(path + '.json', 'w'))
    return name
def pack():
    """Junta los dibujos en hojas de 2048 como mucho y escribe la lista."""
    items = {}; sheets = {}
    for group, todo in jobs().items():
        pics = sorted(((n, Image.open(f'{BOX}/{n}.png')) for n in todo), key=lambda q: -q[1].height); page = 0; W = SIDE; x = y = row = 0; spots = []
        for n, im in pics:
            if x + im.width + 4 > W: x, y, row = 0, y + row, 0
            if y + im.height + 4 > SIDE: page += 1; x = y = row = 0
            spots.append((page, x + 2, y + 2, n, im)); x += im.width + 4; row = max(row, im.height + 4)
        for q in range(page + 1):
            mine = [s for s in spots if s[0] == q]; h = max(s[2] + s[4].height for s in mine) + 2; w = max(s[1] + s[4].width for s in mine) + 2; o = Image.new('RGBA', (-(-w // 4) * 4, -(-h // 4) * 4)); name = f'cosas_{group}' + (f'_{q}' if page else '')
            for _, x, y, n, im in mine: o.paste(im, (x, y)); items[n] = {'s': name, 'r': [x, y, im.width, im.height], **json.load(open(f'{BOX}/{n}.json'))}
            o.save(f'{ART}paper/{name}.webp', quality=90, method=5, alpha_quality=95); sheets[name] = {'group': group, 'size': list(o.size)}; print(name, o.size, os.path.getsize(f'{ART}paper/{name}.webp') // 1024, 'KB')
    j = model(LIFE).nodes
    for n in items:
        if n.startswith('crop_') and 'grid' in j[n].get('extras', {}): items[n]['grid'] = j[n]['extras']['grid']
    json.dump({'sheets': sheets, 'items': items}, open(ART + 'paper/cosas.json', 'w'), separators=(',', ':'))
if __name__ == '__main__':
    from multiprocessing import Pool
    os.makedirs(BOX, exist_ok=True); todo = [(g, n) for g, d in jobs().items() for n in d]
    if '--pack' not in sys.argv:
        with Pool(4) as p:
            for i, n in enumerate(p.imap_unordered(bake, todo)): print(i, n, flush=True)
    pack()
