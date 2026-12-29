"""Trae a Art/paper/v5 las ilustraciones de Paperwood V5 (sin tocarlas) y apunta cómo se usa cada mueble en el juego.

    python ArtStudio/paper/muebles.py

Los dibujos son de ArtDirectionV4/assets/full, copiados byte a byte. Aquí solo se mide:
  r     recuadro dentro de su atlas, tal como lo publica Codex
  base  qué parte del ancho apoya en el suelo (1, un armario; .3, el pie de una lámpara)
  seat  dónde se apoya la criatura cuando lo usa        (u desde la izquierda, v desde abajo, de 0 a 1)
  rim   lo que queda por delante de ella: el borde de la bañera, la manta de la cama…
  tops  dónde se posan los objetos pequeños, en el orden de `tops` en home.json
  glow  de dónde sale la luz
Las piezas de NIDO V6 traen vistas rectas y van en su propia hoja (`caras/<mueble>.webp`), con el nombre de la pieza y la cara: `dresser@0` de frente, `@1` con el frente a la
derecha, `@2` por detrás, `@3` con el frente a la izquierda, `@i` la miniatura (o la única vista, si es redonda) y `@0f` lo que queda por delante de la criatura.
  tall    metros de alto     ground  el apoyo en el suelo, en partes del dibujo     front  tiene capa delantera
Para añadir una tanda: traer `NIDOV6/furniture`, ejecutar esto, `apoyos.py` y `manifiesto.py`. Si avisa de un asiento a ojo, se apunta en `caras.json`. El motor no se toca.
"""
import json, re, shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]; FROM = ROOT / 'ArtDirectionV4/assets/full'; TO = ROOT / 'Art/paper/v5'
RULES = json.loads((ROOT / 'Packages/GameCore/Sources/GameCore/Resources/home.json').read_text())

SEAT = dict(bed_bear=(.56, .34), bed_cloud=(.62, .40), bed_nest=(.5, .33), bed_canopy=(.62, .33), tent=(.42, .20), hammock=(.5, .36), sofa_cloud=(.5, .27), armchair=(.47, .29), rocker=(.48, .37), pouf=(.5, .64), egg_chair=(.42, .29),
            deck_chair=(.36, .38), stool=(.5, .80), chair=(.48, .45), bench=(.5, .62), toilet=(.36, .49), tub_sunflower=(.5, .27), tub_barrel=(.5, .32), table_round=(.27, .56), table_long=(.25, .60))
FLOOR = [(1, 0), (0, 0)]
RIM = dict(bed_bear=[[(.02, .50), (.12, .45), (.2, .58), (.5, .56), (.74, .5), (.92, .45), (1, .45)] + FLOOR], bed_cloud=[[(0, .42), (.12, .40), (.3, .59), (.46, .60), (.78, .52), (.86, .45), (1, .45)] + FLOOR],
           bed_nest=[[(.05, .44), (.2, .32), (.5, .24), (.8, .31), (.95, .44)] + FLOOR], bed_canopy=[[(.17, .36), (.40, .42), (.64, .40), (.9, .33)] + FLOOR, [(.56, .86), (.70, .86), (.70, 0), (.56, 0)]],
           tent=[[(0, 1), (.30, 1), (.36, .72), (.22, .42), (.26, .2), (.22, .06), (0, 0)], [(.5, .72), (1, 1), (1, 0), (.57, .06), (.55, .2), (.60, .42)]], hammock=[[(.14, .62), (.3, .50), (.5, .46), (.7, .50), (.86, .62), (.86, 0), (.14, 0)]],
           egg_chair=[[(0, .4), (.1, .36), (.4, .28), (.62, .22), (1, .2)] + FLOOR], tub_sunflower=[[(0, .57), (.17, .57), (.25, .50), (.5, .445), (.75, .50), (.83, .57), (1, .57)] + FLOOR],
           tub_barrel=[[(0, .62), (.09, .62), (.2, .56), (.5, .515), (.8, .55), (.94, .64), (1, .64)] + FLOOR])
TOPS = dict(nightstand=[(.5, .83)], dresser=[(.2, .91), (.5, .91), (.8, .91)], fireplace=[(.15, .67), (.47, .66), (.80, .66)], coffee_table=[(.30, .46), (.70, .52)], bookcase_low=[(.22, .75), (.60, .75)], chest=[(.5, .80)], desk=[(.35, .55)],
            counter=[(.28, .66), (.62, .64)], island=[(.15, .61), (.46, .59), (.80, .61)], table_long=[(.72, .65)], washer=[(.33, .85)])
GLOW = dict(fireplace=(.5, .37), lamp_mushroom=(.5, .72), lamp_moon=(.66, .70), lamp_crystal=(.40, .75), stove=(.4, .3), oven_clay=(.5, .37), little_lighthouse=(.5, .84), fairy_ring=(.5, .8), music_carousel=(.5, .55), lights=(.5, .45), star_lamp=(.42, .35), cloud_lamp=(.42, .35),
            lamp_table=(.5, .72), candle=(.36, .88), fireflies=(.5, .4), bed_nest=(.52, .68))
# Lo que ya viene dibujado de frente se pega al muro o se tiende en el suelo; lo demás es una hoja de cara a quien mira.
FLAT = {'rug_big', 'bath_mat'}
# De planta redonda: su punto más bajo no llega a la esquina del hueco.
ROUND = set('bed_nest pouf coffee_table drums globe potter oven_clay table_round stool bowl fountain tub_sunflower tub_barrel hamper trampoline ball_pit fairy_ring little_lighthouse turtle_pool music_carousel lamp_moon lamp_crystal lamp_mushroom coat_rack statue_snail'.split())
# Se mecen: lo que tiene hojas o cuelga. Cuánto se mueve la punta, en metros.
SWAY = dict.fromkeys('plant_bloom plant_leaf plant_big tree_indoor blossom_tree plant_stand flower_cart sprouts'.split(), .022) | dict.fromkeys('hanging_plant kite'.split(), -.03) | dict.fromkeys('lights bunting garland towels tapestry'.split(), -.012) | dict(rocker=.004, vase=.008, lamp_moon=.004)
# La alfombra de pasillo va dibujada en la otra diagonal que el resto.
TURNED = {'runner'}


# ---------- NIDO V6: vistas rectas ----------
SIX, MORE = ROOT / 'NIDOV6/assets/objects', ROOT / 'NIDOV6/furniture'
# La primera entrega no traía escala: [dibujo de Codex, cuánto ocupa de su hueco a lo ancho].
FIRST = dict(dresser=('dresser', 1), bed_bear=('bed', .86), sofa_cloud=('sofa', .96), bookcase=('bookcase', 1.08), coffee_table=('tea-table', 1.18), chest=('chest', 1.2), bench=('bench', 1), rug_long=('rug', 1))
# En estas tres venían cambiadas la 1 y la 3. Aquí se ponen en su sitio; de la entrega siguiente en adelante ya vienen bien.
SWAP = {'bed_bear', 'sofa_cloud', 'bench'}
WHOLE = [[(0, 1), (1, 1)] + FLOOR]


def views(rules):
    """Todas las piezas con vistas rectas: {mueble: {cara: (archivo, píxeles por metro, apoyo)}}. Las tandas nuevas de `NIDOV6/furniture` entran solas por su index.json."""
    out, old, new = {}, json.loads((SIX / 'index.json').read_text()), json.loads((MORE / 'index.json').read_text())
    for kind, (name, wide) in FIRST.items():
        scale = old[f'{name}-0']['size'][0] / (rules[kind]['w'] * .3 * wide)
        for face in range(4): one = f'{name}-{4 - face if kind in SWAP and face % 2 else face}'; out.setdefault(kind, {})[str(face)] = (SIX / f'{one}.webp', scale, old[one]['ground'])
        out[kind]['i'] = (SIX / (f'{name}.webp' if name not in ('dresser', 'rug') else f'{name}-0.webp'), scale, None)
    for file, one in new.items():
        got = re.fullmatch(r'(.+?)(?:-([0-3]))?(-front)?\.webp', file); kind, face, front = got[1], got[2] or 'i', got[3]
        assert kind in rules, f'{file}: no hay ningún mueble que se llame {kind}'
        out.setdefault(kind, {})[face + ('f' if front else '')] = (MORE / file, one['pxPerMeter'], one['ground'])
    for kind, faces in out.items():
        turned = [f for f in '0123' if f in faces]; assert len(turned) in (0, 4), f'{kind}: faltan caras, solo están {turned}'
        for face, (_, scale, _) in faces.items(): assert face == 'i' or not turned or abs(scale - faces['0'][1]) < .01, f'{kind}: la cara {face} va a otra escala'
        for face in faces: assert not face.endswith('f') or Image.open(faces[face][0]).size == Image.open(faces[face[0]][0]).size, f'{kind}: la capa delantera {face} no mide lo mismo que su vista'
    return out


def by_face(table, face, turn):
    """El dato de una cara. Si falta la 3 vale la 1 en espejo, y si falta la 2, la 0."""
    if not table: return None
    if str(face) in table: return table[str(face)]
    other = {3: '1', 1: '3', 2: '0'}.get(face); return turn(table[other]) if other in table else None


def six(sheets, items, rules):
    """Una hoja por mueble con sus vistas, sin tocar los dibujos: la casa solo pide las de lo que tiene puesto."""
    more = json.loads((Path(__file__).parent / 'caras.json').read_text()); (TO / 'caras').mkdir(exist_ok=True); guessed, saves = [], []
    spot = lambda p: [round(1 - p[0], 3), p[1]]; spots = lambda list_: [spot(p) for p in list_]; shapes = lambda list_: list_ if list_ == 'todo' else [spots(q)[::-1] for q in list_]
    for kind, faces in views(rules).items():
        info, hand, tiles, x = rules[kind], more.get(kind, {}), [], 4; sits, stands = any(u.get('seat') for u in info.get('uses', [])), info.get('tops', [])
        for face, (file, scale, ground) in sorted(faces.items()):
            im = Image.open(file).convert('RGBA'); one = dict(tall=round(im.height / scale, 3), foot=1)
            if ground: one['ground'] = [round(ground[0] / im.width, 4), round(1 - (ground[1] + 1) / im.height, 4)]
            if info['slot'] == 'rug':
                # Una alfombra se tiende en el suelo: basta un dibujo visto desde arriba.
                if 'i' not in faces or '0' in faces:
                    if face not in '1i': continue
                one = dict(flat=1)
            elif face in '0123':
                n = int(face); alpha = np.asarray(im)[..., 3] > 90
                if sits:
                    at = by_face(hand.get('seat'), n, spot)
                    if not at: at = [.5, round(min(.5, next(u for u in info['uses'] if u.get('seat'))['seat'][1] / one['tall']), 3)]; guessed.append(f'{kind}@{n}')
                    one['seat'] = at; rim = by_face(hand.get('rim'), n, shapes)
                    if face + 'f' in faces: one['front'] = 1
                    elif rim or n == 2 and 'rim' not in hand: one['rim'] = WHOLE if rim in ('todo', None) else rim
                if stands:
                    one['tops'] = by_face(hand.get('tops'), n, spots) or surface(alpha, stands, info, n, im.width / scale); assert len(one['tops']) == len(stands), f'apoyos de {kind}@{n}'
                glow = by_face(hand.get('glow'), n, spot) if n != 2 or '2' in hand.get('glow', {}) else None
                if glow: one['glow'] = glow
            elif face == 'i' and '0' not in faces:
                for key in ('seat', 'tops', 'glow'):
                    if hand.get(key): one[key] = hand[key]['0']
                if stands and 'tops' not in one: one['tops'] = surface(np.asarray(im)[..., 3] > 90, stands, info, 0, im.width / scale)
                if sits and 'seat' not in one: one['seat'] = [.5, .5]; guessed.append(kind)
            if kind in SWAY: one['sway'] = SWAY[kind]
            tiles.append((f'{kind}@{face}', im, one, x)); x += im.width + 8
        sheet = Image.new('RGBA', (x - 4, max(t[1].height for t in tiles) + 8))
        for name, im, one, left in tiles: sheet.paste(im, (left, 4)); wide, mid = base(im); items[name] = dict(a=len(sheets), r=[left, 4, im.width, im.height], base=wide, mid=mid, **one)
        sheets.append(f'caras/{kind}.webp'); saves.append((sheet, TO / 'caras' / f'{kind}.webp'))
    with ThreadPoolExecutor(4) as crew: list(crew.map(lambda one: one[0].save(one[1], quality=92, alpha_quality=100, method=6), saves))
    if guessed: print('OJO, asiento a ojo (apúntalo en caras.json):', ', '.join(guessed))


def surface(alpha, stands, info, face, wide):
    """Dónde se posa lo de encima: en su sitio a lo ancho y sobre lo más alto del dibujo en esa columna. De perfil se reparten, para que no se tapen."""
    n = len(stands); h, w = alpha.shape; out = []
    for i, (x, _, z) in enumerate(stands):
        if face % 2: u = .5 if n == 1 else .24 + .52 * i / (n - 1) if n > 2 else .3 + .4 * i; u = u if face == 1 else 1 - u
        else: u = .5 + (x if face == 0 else -x) / wide
        u = min(.9, max(.1, u)); column = np.flatnonzero(alpha[:, int(u * w)]); out.append([round(u, 3), round(1 - column[0] / h - .045, 3)])
    return out


def base(sprite):
    """Ancho del pie frente al ancho entero: se mira el tercio de abajo."""
    a = np.asarray(sprite)[..., 3] > 90; h = a.shape[0]; low = np.flatnonzero(a[int(h * .72):].any(0)); full = np.flatnonzero(a.any(0))
    return round(float((low[-1] - low[0] + 1) / (full[-1] - full[0] + 1)), 3), round(float((low[0] + low[-1] + 1) / 2 / a.shape[1]), 3)


def main():
    shutil.rmtree(TO / 'caras', ignore_errors=True); TO.mkdir(parents=True, exist_ok=True); manifest = json.loads((FROM / 'manifest.json').read_text()); sheets, items = [], {}
    for n, atlas in enumerate(manifest['catalog']):
        name = f'muebles_{n + 1:02d}.webp'; shutil.copyfile(FROM.parent.parent / atlas['file'], TO / name); sheets.append(name); image = Image.open(TO / name).convert('RGBA')
        for kind, data in atlas['items'].items():
            x, y, w, h = data['rect']; wide, mid = base(image.crop((x, y, x + w, y + h))); one = dict(a=n, r=[x, y, w, h], base=wide, mid=mid)
            for key, table in (('seat', SEAT), ('rim', RIM), ('tops', TOPS), ('glow', GLOW)):
                if kind in table: one[key] = table[kind]
            foot = .9 if wide >= .7 else .72 * wide + .05
            one['foot'] = .72 if kind in ROUND and wide >= .7 else round(foot, 3)
            if kind in SWAY: one['sway'] = SWAY[kind]
            if kind in FLAT: one['flat'] = 1
            if kind in TURNED: one['turned'] = 1
            items[kind] = one
    shutil.copyfile(FROM.parent.parent / manifest['surfaces']['file'], TO / 'suelos.webp')
    rules = {i['id']: i for i in RULES['items']}; assert set(rules) == set(items), 'faltan dibujos: ' + ', '.join(set(rules) ^ set(items))
    for kind, one in items.items(): assert len(one.get('tops', [])) == len(rules[kind].get('tops', [])), 'apoyos de ' + kind
    six(sheets, items, rules)
    out = dict(sheets=sheets, items=items, surfaces={k: v['rect'] for k, v in manifest['surfaces']['items'].items()})
    (TO / 'muebles.json').write_text(json.dumps(out, separators=(',', ':'))); print(len(items), 'muebles,', len(out['surfaces']), 'suelos y papeles,', len(manifest['scenes']), 'escenas')


if __name__ == '__main__': main()
