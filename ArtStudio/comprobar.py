"""Comprueba el paquete Art/ sin instalar nada: que cada archivo exista, coincida con su huella y traiga lo que el motor exige."""
import gzip, hashlib, json, pathlib, struct, sys
root = pathlib.Path(__file__).resolve().parent.parent/'Art'; m = json.loads((root/'manifest.json').read_text()); bad = []; total = 0
CLIPS = 'Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject'.split()
SPOTS = 'photo exit bridge fountain garden_bed_1 garden_bed_2 garden_bed_3 bench cottage chest meadow'.split()
for kind in ('creatures', 'worlds', 'homes', 'props'):
    for item in m[kind]:
        path = root/item['file']; name = item['file']
        if not path.exists(): bad.append(name+': falta'); continue
        raw = path.read_bytes(); total += len(raw)
        if hashlib.sha256(raw).hexdigest() != item['sha256']: bad.append(name+': la huella no coincide')
        data = gzip.decompress(raw); size = struct.unpack('<I', data[12:16])[0]; gltf = json.loads(data[20:20+size])
        if kind == 'creatures': bad += [f'{name}: falta el clip {c}' for c in CLIPS if c not in {a['name'] for a in gltf['animations']}]
        if kind == 'worlds': bad += [f'{name}: falta anchor_{s}' for s in SPOTS if 'anchor_'+s not in {n.get('name') for n in gltf['nodes']}]
icons = m.get('icons'); raw = (root/icons['file']).read_bytes() if icons and (root/icons['file']).exists() else b''
if hashlib.sha256(raw).hexdigest() != (icons or {}).get('sha256'): bad.append('la lámina de iconos no coincide')
if (len(m['creatures']), len(m['worlds']), len(m['homes'])) != (33, 8, 8): bad.append('no hay 33 criaturas, 8 parcelas y 8 casas')
print('\n'.join(bad) or f'{len(m["creatures"])} criaturas, {len(m["worlds"])} parcelas, {len(m["homes"])} casas y {len(m["props"])} objeto correctos ({total/1e6:.0f} MB)'); sys.exit(bool(bad))
