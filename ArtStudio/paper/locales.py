"""Las tiendas y las casas de los vecinos: publica las láminas de Codex tal cual y pasa sus medidas a metros.
Lee `ArtDirectionComercios/localizaciones.json` y deja las láminas en Art/paper/local_*.webp y las medidas en Resources/rooms.json,
que es lo que lee el motor. Uso: python locales.py"""
import hashlib, json, math, os, shutil
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); FROM = ROOT + '/ArtDirectionComercios/'; ART = ROOT + '/Art/paper/'
OUT = ROOT + '/Packages/GameCore/Sources/GameCore/Resources/rooms.json'
# Brumel de adulto mide 1,963 m en la escena; en la lámina, 0,143 de su alto. De ahí salen los puntos por metro.
BRUMEL, PITCH = 1.963, .60
# Las cinco piezas del día, la estrella la primera. Son los huecos de Codex; al café, que trae cuatro, se le añade uno a la derecha, dentro de su suelo.
SHOPS = {'general': [1, 0, 2, 4, 5], 'cafe': [0, 1, 2, 3, (.341, .689)], 'nursery': [1, 0, 2, 3, 4], 'workshop': [1, 0, 2, 4, 5], 'bazaar': [1, 0, 2, 3, 4]}
WIDE, TALL, LEAST = .165, .150, .115

def caps(slots):
    """Cuánto puede medir lo que se pone en cada hueco (en partes de la lámina) sin tapar a lo de al lado ni a lo de detrás."""
    out = []
    for i, (x, y) in enumerate(slots):
        w, h = WIDE, TALL
        for j, (a, b) in enumerate(slots):
            if i == j: continue
            dx, dy = abs(x - a), y - b
            if dx >= LEAST and abs(dy) < TALL: w = min(w, dx)
            elif dy > 0: h = min(h, dy)
        out.append((w, h))
    return out

def main():
    plates = json.load(open(FROM + 'localizaciones.json')); rooms = {}
    for key, one in plates['scenes'].items():
        kind, who = key.split('.'); raw = open(FROM + one['background'], 'rb').read(); assert hashlib.sha256(raw).hexdigest() == one['sha256'], key
        name = f'local_{kind}_{who}'; shutil.copyfile(FROM + one['background'], ART + name + '.webp')
        W, H = one['width'], one['height']; unit = one['actorScale']['brumelHeightFraction'] * H / BRUMEL; pin = (.5 * W, .8 * H)
        at = lambda p: [round((p[0] * W - pin[0]) / unit, 3), round((p[1] * H - pin[1]) / unit / math.sin(PITCH), 3)]
        slots = [one['stockSlots'][n]['position'] if isinstance(n, int) else n for n in SHOPS[who]] if kind == 'shop' else []
        rooms[key] = {'plate': name, 'unit': round(unit, 3), 'pin': [pin[0], round(pin[1], 1)], 'size': [W, H], 'walk': [at(p) for p in one['walkable']], 'host': at(one['anchors']['host']), 'entry': at(one['anchors']['entry']),
                      'slots': [at(p) + [round(w * W / unit, 3), round(h * H / unit, 3)] for p, (w, h) in zip(slots, caps(slots))]}
    with open(OUT, 'w') as f: f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in rooms.items()) + '\n}\n')
    print(len(rooms), 'sitios'); [print(k, v['slots']) for k, v in rooms.items() if v['slots']]

if __name__ == '__main__': main()
