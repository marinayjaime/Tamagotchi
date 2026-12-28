"""Huevo de NIDO: cáscara mate con motas, que late, se calienta, tiembla y se abre. Reúne además `Art/manifest.json`."""
import json, os
import numpy as np
from glb import GLB, mix, srgb, quat
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'Art'); pi = np.pi
R, H = .185, .47

def profile(t):      # t: 0 abajo, 1 arriba
    a = t*pi; return R*np.sin(a)*(1 - .13*np.cos(pi - a)), H*(.5 - .5*np.cos(a))
def spots(p):
    g = np.random.default_rng(5); c = np.tile(srgb('#fbf0dc'), (len(p), 1)); c = mix(c, srgb('#f4d3b4'), np.clip(1 - p[:, 1:2]/H*1.6, 0, 1)*.7)
    for i in range(34):
        r, y = profile(g.uniform(.12, .92)); a = g.uniform(0, 2*pi); q = np.array([np.cos(a)*r, y, np.sin(a)*r]); s = g.uniform(.014, .044); d = np.linalg.norm(p - q, axis=1)
        c = mix(c, srgb(['#f2a48c', '#9ccbb0', '#f0c46c', '#b9a3d8'][i % 4]), (np.clip((s - d)/.006, 0, 1)*.85)[:, None])
    return c
def shell(top, nu=84, nv=34):
    u = np.arange(nu)/nu*2*pi; saw = .57 + .036*(np.abs((u*7/(2*pi)) % 1 - .5)*4 - 1) + .012*np.sin(u*3+1); k = np.linspace(0, 1, nv)[:, None]; t = saw + (1 - saw)*k if top else saw*k
    r, y = profile(t); P = np.stack([np.cos(u)*r, y, np.sin(u)*r], -1); d = 1e-3; r1, y1 = profile(np.clip(t+d, 0, 1)); r0, y0 = profile(np.clip(t-d, 0, 1)); dr, dy = r1-r0, y1-y0; l = np.hypot(dr, dy)+1e-9
    N = np.stack([np.cos(u)*dy/l, -dr/l, np.sin(u)*dy/l], -1).reshape(-1, 3); P = P.reshape(-1, 3); i = np.arange(nv*nu).reshape(nv, nu); a, b, c, e = i[:-1], np.roll(i[:-1], -1, 1), np.roll(i[1:], -1, 1), i[1:]
    F = np.concatenate([np.stack([a.ravel(), e.ravel(), c.ravel()], 1), np.stack([a.ravel(), c.ravel(), b.ravel()], 1)]); n = len(P)
    inner = P - N*.011      # cara de dentro, con grosor
    ed = i[0] if top else i[-1]; q = np.roll(ed, -1); rim = np.concatenate([np.stack([ed, q, q+n], 1), np.stack([ed, q+n, ed+n], 1)]); rim = rim if top else rim[:, ::-1]
    return np.concatenate([P, inner]), np.concatenate([N, -N]), np.concatenate([F, F[:, ::-1]+n, rim]), np.concatenate([spots(P), np.tile(srgb('#fff3e0'), (n, 1))])

def build():
    g = GLB(); root = g.node('egg'); body = g.node('egg_body', root); pivot = np.array([0, H*.57, -R*.9]); tri = ver = 0; ids = []
    for name, top in (('shell_low', False), ('shell_top', True)):
        v, n, f, c = shell(top); o = pivot if top else np.zeros(3); tri += len(f); ver += len(v); ids.append(g.node(name, body, t=o, mesh=g.mesh(name, 'Trim', v-o, n, f, color=np.column_stack([c, np.ones(len(c))]))))
    def clip(name, dur, fn, lid=None):
        ts = np.linspace(0, dur, int(dur*24)+1); a = np.array([fn(t/dur) for t in ts]); ch = [(body, 'rotation', np.array([quat(x, 0, z) for x, z, *_ in a])), (body, 'scale', np.column_stack([1-a[:, 2]*.5, 1+a[:, 2], 1-a[:, 2]*.5])), (body, 'translation', np.column_stack([a[:, 1]*-.12, a[:, 3], a[:, 0]*.12]))]
        if lid: b = np.array([lid(t/dur) for t in ts]); ch += [(ids[1], 'rotation', np.array([quat(x) for x in b[:, 0]])), (ids[1], 'translation', pivot + b[:, 1:4]), (ids[1], 'scale', np.repeat(b[:, 4:5], 3, 1)), (ids[0], 'scale', np.repeat(b[:, 5:6], 3, 1))]
        g.animation(name, ts, ch); return {'durationSeconds': dur, 'channels': len(ch), 'movingChannels': len(ch), 'loop': name == 'Idle'}
    ease = lambda t, a, b: (lambda k: k*k*(3-2*k))(float(np.clip((t-a)/(b-a), 0, 1))); hump = lambda t: np.sin(pi*t)
    def knock(t): return sum(np.sin((t-a)*70)*np.exp(-(t-a)*16) if t > a else 0 for a in (.02, .36, .66))
    clips = {'Idle': clip('Idle', 3.0, lambda t: (0, .035*np.sin(2*pi*t), .022*np.sin(4*pi*t), 0)),
             'Warm': clip('Warm', 1.8, lambda t: (.05*np.sin(6*pi*t)*hump(t), .16*np.sin(4*pi*t)*hump(t), .07*hump(t)*np.sin(8*pi*t), .02*hump(t))),
             'Wiggle': clip('Wiggle', 1.6, lambda t: (.05*knock(t), .2*knock(t), .06*knock(t), .03*abs(knock(t)))),
             'Hatch': clip('Hatch', 3.2, lambda t: (0, .16*np.sin(t*95)*(1-ease(t, .42, .5))*min(1, t*4), .1*np.sin(t*60)*(1-ease(t, .45, .55))*min(1, t*3), .02*abs(np.sin(t*50))*(1-ease(t, .4, .5))),
                           lambda t: (-1.9*ease(t, .44, .62), 0, .18*np.sin(pi*ease(t, .44, .7))-.2*ease(t, .55, .74), -.22*ease(t, .46, .7), 1-.999*ease(t, .84, 1), 1-.999*ease(t, .86, 1)))}
    os.makedirs(OUT+'/props', exist_ok=True); out = g.save(OUT+'/props/egg.glb.gz')
    return {'id': 'egg', 'file': 'props/egg.glb.gz', **out, 'triangles': tri, 'vertices': ver, 'meshCount': 2, 'attachments': [], 'animations': clips}

if __name__ == '__main__':
    load = lambda n: json.load(open(os.path.join(HERE, n)))
    import life
    pack = {'schemaVersion': 1, 'generator': 'NIDO ArtStudio (ArtStudio/*.py)', 'coordinateSystem': 'glTF right-handed +Y up, creature faces +Z; root at feet', 'creatures': load('creatures.json'), 'worlds': load('worlds.json'), 'homes': load('homes.json'), 'props': [build(), life.build(), life.dishes(), load('valley.json'), *load('juegos.json')]}
    import iconos
    pack['icons'] = iconos.listing()
    json.dump(pack, open(OUT+'/manifest.json', 'w'), ensure_ascii=False, separators=(',', ':')); print({k: len(v) for k, v in pack.items() if isinstance(v, list)}, pack['props'][0]['bytes'])
