"""Comprueba el paquete Art/ sin instalar nada: que cada archivo exista, coincida con su huella y traiga lo que el motor y la escena exigen."""
import gzip, hashlib, json, pathlib, re, struct, sys
root = pathlib.Path(__file__).resolve().parent.parent/'Art'; m = json.loads((root/'manifest.json').read_text()); bad = []; total = 0; listed = {'manifest.json'}
CLIPS = 'Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject'.split()
SPOTS = 'photo exit bridge fountain garden_bed_1 garden_bed_2 garden_bed_3 bench cottage chest meadow'.split()
for kind in ('creatures', 'worlds', 'props', 'paper', 'icons'):
    for item in [m['icons']] if kind == 'icons' else m[kind]:
        path = root/item['file']; name = item['file']; listed.add(name)
        if not path.exists(): bad.append(name+': falta'); continue
        raw = path.read_bytes(); total += len(raw)
        if hashlib.sha256(raw).hexdigest() != item['sha256']: bad.append(name+': la huella no coincide')
        if not name.endswith('.glb.gz'): continue
        data = gzip.decompress(raw); size = struct.unpack('<I', data[12:16])[0]; gltf = json.loads(data[20:20+size])
        if kind == 'creatures': bad += [f'{name}: falta el clip {c}' for c in CLIPS if c not in {a['name'] for a in gltf['animations']}]
        if kind == 'worlds': bad += [f'{name}: falta anchor_{s}' for s in SPOTS if 'anchor_'+s not in {n.get('name') for n in gltf['nodes']}]
if (len(m['creatures']), len(m['worlds'])) != (33, 8): bad.append('no hay 33 criaturas y 8 parcelas')
bad += [f'{p.relative_to(root)}: nadie lo cita' for p in root.rglob('*') if p.is_file() and str(p.relative_to(root)) not in listed and p.name != 'suelos_fuente.webp']
paper = {i['id'] for i in m['paper']}; biomes = [w['id'][4:] for w in m['worlds']]
bad += [f'falta la lámina {k}_{b}' for b in biomes for k in ('home', 'field', 'garden', 'scene_pond', 'scene_cook') if f'{k}_{b}' not in paper]
folk = {n['id'] for n in json.loads((root.parent/'Packages/GameCore/Sources/GameCore/Resources/balance.json').read_text())['village']['neighbours']}; told = json.loads((root/'paper/vecinos.json').read_text())
if not folk == set(told) == {n['formID'] for n in m['neighbours']}: bad.append('los vecinos del juego y los dibujados no son los mismos')
bad += [f'falta la lámina {k}_{n}' for n in folk for k in ('pet', 'cara') if f'{k}_{n}' not in paper]
rules = {i['id'] for i in json.loads((root.parent/'Packages/GameCore/Sources/GameCore/Resources/home.json').read_text())['items']}; drawn = set(json.loads((root/'paper/v5/muebles.json').read_text())['items'])
bad += [f'mueble sin dibujo: {i}' for i in rules - drawn]
print('\n'.join(bad) or f'{len(listed)} archivos correctos: {len(m["creatures"])} criaturas, {len(folk)} vecinos, {len(biomes)} hogares, {len(drawn)} muebles dibujados y {len(paper)} láminas ({total/1e6:.0f} MB)'); sys.exit(bool(bad))
