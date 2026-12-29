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

def inside(area, x, z):
    """Distancia al borde del suelo donde se puede poner a alguien: positiva dentro."""
    within, least = False, 1e9
    for (ax, az), (bx, bz) in zip(area, area[-1:] + area[:-1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: within = not within
        dx, dz = bx - ax, bz - az; k = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / max(1e-9, dx * dx + dz * dz)))
        least = min(least, math.hypot(x - ax - dx * k, z - az - dz * k))
    return least if within else -least

def posts(area, host, visitor):
    """Otros dos sitios fijos para quien vive en la casa: dentro del suelo de Codex, sin tapar a quien llega y lejos unos de otros."""
    out = [host]
    for _ in range(2):
        best, most = None, 0
        for i in range(-26, 27):
            for j in range(0, 70):
                x, z = i * .1, min(p[1] for p in area) + j * .15
                if inside(area, x, z) < .55: continue
                # Uno al lado del otro, sin taparse; o bien detrás, muy arriba en la lámina.
                clear = max(abs(x - visitor[0]) - 1.45, (visitor[1] - z) - 4.2)
                away = min(math.hypot(x - a, (z - b) * .7) for a, b in out)
                if clear < 0 or away < 1.1: continue
                score = min(away, 2.6) + min(inside(area, x, z), 1.2) * .5
                if score > most: best, most = [round(x, 3), round(z, 3)], score
        if best: out.append(best)
    return out

def main():
    plates = json.load(open(FROM + 'localizaciones.json')); rooms = {}
    for key, one in plates['scenes'].items():
        kind, who = key.split('.'); raw = open(FROM + one['background'], 'rb').read(); assert hashlib.sha256(raw).hexdigest() == one['sha256'], key
        name = f'local_{kind}_{who}'; shutil.copyfile(FROM + one['background'], ART + name + '.webp')
        W, H = one['width'], one['height']; unit = one['actorScale']['brumelHeightFraction'] * H / BRUMEL; pin = (.5 * W, .8 * H)
        at = lambda p: [round((p[0] * W - pin[0]) / unit, 3), round((p[1] * H - pin[1]) / unit / math.sin(PITCH), 3)]
        slots = [one['stockSlots'][n]['position'] if isinstance(n, int) else n for n in SHOPS[who]] if kind == 'shop' else []
        assert plates['actorPolicy']['locomotion'] == 'none'
        rooms[key] = {'plate': name, 'unit': round(unit, 3), 'pin': [pin[0], round(pin[1], 1)], 'size': [W, H], 'area': [at(p) for p in one['placementArea']], 'host': at(one['anchors']['host']), 'visitor': at(one['anchors']['visitor']),
                      'slots': [at(p) + [round(w * W / unit, 3), round(h * H / unit, 3)] for p, (w, h) in zip(slots, caps(slots))]}
        if kind == 'home': rooms[key]['posts'] = posts(rooms[key]['area'], rooms[key]['host'], rooms[key]['visitor'])
    with open(OUT, 'w') as f: f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in rooms.items()) + '\n}\n')
    print(len(rooms), 'sitios'); [print(k, v['slots']) for k, v in rooms.items() if v['slots']]

if __name__ == '__main__': main()
