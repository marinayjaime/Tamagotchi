"""Rehace Art/manifest.json con lo que hay de verdad en Art: siempre lo último. Uso: python manifiesto.py"""
import hashlib, json, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); ART = ROOT + '/Art/'; LAB = ROOT + '/ArtStudio/'
old = json.load(open(ART + 'manifest.json')); load = lambda n: json.load(open(LAB + n))
def stamp(path): raw = open(ART + path, 'rb').read(); return {'file': path, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()}
gone = {'egg', 'valley'}
props = [{**p, **stamp(p['file'])} for p in old['props'] if p['id'] not in gone and os.path.exists(ART + p['file'])]
paper = [{'id': os.path.splitext(n)[0], **stamp('paper/' + n)} for n in sorted(os.listdir(ART + 'paper')) if n.endswith(('.webp', '.json'))]
pack = {**{k: old[k] for k in ('schemaVersion', 'generator', 'coordinateSystem')}, 'creatures': [{**c, **stamp(c['file'])} for c in load('creatures.json')], 'worlds': [{**w, **stamp(w['file'])} for w in load('worlds.json')], 'homes': [{**h, **stamp(h['file'])} for h in load('homes.json')], 'props': props, 'icons': {**old['icons'], **stamp(old['icons']['file'])} if 'file' in old['icons'] else old['icons'], 'paper': paper}
json.dump(pack, open(ART + 'manifest.json', 'w'), ensure_ascii=False, separators=(',', ':')); print({k: len(v) for k, v in pack.items() if isinstance(v, list)})
