"""El ritmo de las criaturas: cuánto dura cada gesto. Sin dibujo: lo lee el motor (que solo mira duraciones) y la marioneta de Web/js/pet.js.
Uso: python ritmo.py   Deja Art/paper/ritmo.glb.gz y apunta a él todas las formas en Art/manifest.json."""
import gzip, hashlib, json, os, struct
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = ROOT + '/Art/paper/ritmo.glb.gz'
CLIPS = dict(Bathe=4.6, Birth=3.0, Blink=.2, Curious=2.0, Dance=.95, Dig=1.35, Drink=1.2, Eat=1.2, Evolve=3.2, Fish=4.2, Gaze=4.0, Hammer=.85, Happy=1.5, Idle=2.6, Jump=.85, LookAround=2.6, Paint=3.2, Pet=2.0, Pick=1.5, Read=4.2, Reject=1.4, Run=.42, Sad=2.4, Sick=3.0, Sip=3.4, Sit=4.5, Sleep=3.4, Stir=1.3, Strum=1.6, Sweep=1.3, Swing=1.3, Talk=1.8, Tinker=1.6, Wake=2.2, Walk=.62, Water=1.8, Wave=1.8)
SOCKETS = dict(head=[0, .9, 0], mouth=[0, .55, .3], hand_L=[.2, .3, .2], hand_R=[-.2, .3, .2], back=[0, .5, -.3], neck=[0, .5, 0])

def build(clips):
    data, views, access, anims = b'', [], [], []
    def put(values, kind):
        nonlocal data; raw = struct.pack(f'<{len(values)}f', *values); views.append({'buffer': 0, 'byteOffset': len(data), 'byteLength': len(raw)}); n = {'SCALAR': 1, 'VEC3': 3}[kind]; item = {'bufferView': len(views) - 1, 'componentType': 5126, 'count': len(values) // n, 'type': kind}
        if kind == 'SCALAR': item.update(min=[min(values)], max=[max(values)])
        access.append(item); data += raw; return len(access) - 1
    still = put([0.] * 6, 'VEC3')
    for name, long in clips.items(): anims.append({'name': name, 'channels': [{'sampler': 0, 'target': {'node': 1, 'path': 'translation'}}], 'samplers': [{'input': put([0., long], 'SCALAR'), 'output': still, 'interpolation': 'LINEAR'}]})
    nodes = [{'name': 'ritmo', 'children': [1]}, {'name': 'root', 'children': list(range(2, 2 + len(SOCKETS)))}] + [{'name': 'socket_' + k, 'translation': v} for k, v in SOCKETS.items()]
    head = json.dumps({'asset': {'version': '2.0', 'generator': 'NIDO ArtStudio'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'animations': anims, 'accessors': access, 'bufferViews': views, 'buffers': [{'byteLength': len(data)}]}, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4); data += b'\0' * (-len(data) % 4)
    return struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(data)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(data), 0x004E4942) + data

if __name__ == '__main__':
    for path in ('Art/manifest.json', 'ArtStudio/creatures.json'):
        if not os.path.exists(f'{ROOT}/{path}'): continue
        whole = json.load(open(f'{ROOT}/{path}')); items = whole['creatures'] if isinstance(whole, dict) else whole; old = items[0]['animations']
        clips = {name: info['durationSeconds'] for name, info in old.items()}; assert set(clips) <= set(CLIPS), set(clips) - set(CLIPS); assert all(abs(CLIPS[k] - v) < 1e-3 for k, v in clips.items()), {k: v for k, v in clips.items() if abs(CLIPS[k] - v) > 1e-3}
        raw = gzip.compress(build(CLIPS), 9, mtime=0); open(OUT, 'wb').write(raw)
        for item in items:
            for key in ('vertices', 'triangles', 'meshCount', 'look'): item.pop(key, None)
            item.update(file='paper/ritmo.glb.gz', bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest(), animations={k: {'durationSeconds': v, 'loop': old[k]['loop']} for k, v in clips.items()})
        json.dump(whole, open(f'{ROOT}/{path}', 'w'), ensure_ascii=False, **({'separators': (',', ':')} if path[0] == 'A' and 'Studio' in path else {}))
