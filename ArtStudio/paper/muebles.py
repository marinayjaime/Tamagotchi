"""Trae a Art/paper/v5 las ilustraciones de Paperwood V5 (sin tocarlas) y apunta cómo se usa cada mueble en el juego.

    python ArtStudio/paper/muebles.py

Los dibujos son de ArtDirectionV4/assets/full, copiados byte a byte. Aquí solo se mide:
  r     recuadro dentro de su atlas, tal como lo publica Codex
  base  qué parte del ancho apoya en el suelo (1, un armario; .3, el pie de una lámpara)
  seat  dónde se apoya la criatura cuando lo usa        (u desde la izquierda, v desde abajo, de 0 a 1)
  rim   lo que queda por delante de ella: el borde de la bañera, la manta de la cama…
  tops  dónde se posan los objetos pequeños, en el orden de `tops` en home.json
  glow  de dónde sale la luz
Las piezas de NIDO V6 traen cuatro caras de verdad y van en su propia hoja, con el nombre de la pieza y la cara: `dresser@0` de frente, `@1` lado derecho,
`@2` por detrás, `@3` lado izquierdo y `@i` la miniatura. `tall`: metros de alto, los mismos en las cuatro caras. Solo se usan donde la casa es de esa entrega.
"""
import json, shutil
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


# ---------- NIDO V6: cuatro caras ----------
SIX = ROOT / 'NIDOV6/assets/objects'
# Pieza del juego: [dibujo de Codex, cuánto ocupa de su hueco a lo ancho]. En las que tienen respaldo, sus caras 1 y 3 lo llevan al lado contrario que las demás.
FACES = dict(dresser=('dresser', 1), bed_bear=('bed', .86), sofa_cloud=('sofa', .96), bookcase=('bookcase', 1.08), coffee_table=('tea-table', 1.18), chest=('chest', 1.2), bench=('bench', 1), rug_long=('rug', 1))
SWAP = {'bed_bear', 'sofa_cloud', 'bench'}
ALL = [[(0, 1), (1, 1)] + FLOOR]
mirror = lambda shapes: [[(round(1 - u, 3), v) for u, v in s][::-1] for s in shapes]
_bed, _sofa, _bench = [[(0, .60), (.12, .60), (.13, .50), (1, .50)] + FLOOR], [[(0, .64), (.72, .64), (.76, .5), (.76, 0), (0, 0)]], [[(0, .62), (.72, .62), (.72, .50), (.25, .50), (.25, 0), (0, 0)]]
# Caras 0 a 3 tal como las dibuja Codex (el respaldo de la 1, a la derecha).
SIT = dict(bed_bear=[(.5, .42), (.50, .50), (.5, .42), (.50, .50)], sofa_cloud=[(.5, .30), (.42, .36), (.5, .36), (.58, .36)], bench=[(.5, .35), (.40, .38), (.5, .36), (.60, .38)])
OVER = dict(bed_bear=[[[(0, .48), (.13, .48), (.17, .33), (.3, .385), (.5, .41), (.7, .385), (.83, .33), (.87, .48), (1, .48)] + FLOOR], _bed, ALL, mirror(_bed)], sofa_cloud=[None, _sofa, ALL, mirror(_sofa)], bench=[None, _bench, ALL, mirror(_bench)])
SET = dict(dresser=[[(.2, .95), (.5, .95), (.8, .95)], [(.24, .95), (.5, .95), (.76, .95)], [(.8, .95), (.5, .95), (.2, .95)], [(.76, .95), (.5, .95), (.24, .95)]], coffee_table=[[(.10, .47), (.91, .47)], [(.14, .46), (.88, .46)], [(.91, .47), (.08, .47)], [(.88, .46), (.12, .46)]], chest=[[(.5, .86)]] * 4)


def six(sheets, items, rules):
    """La hoja con las cuatro caras, una al lado de otra, sin tocar los dibujos."""
    tiles = []
    for kind, (name, wide) in FACES.items():
        front = Image.open(SIX / f'{name}-0.webp').width; metre = rules[kind]['w'] * .3 * wide / front
        for face in range(4):
            n = 4 - face if kind in SWAP and face % 2 else face; im = Image.open(SIX / f'{name}-{n}.webp').convert('RGBA'); one = dict(tall=round(im.height * metre, 3), foot=1)
            if name == 'rug': one = dict(flat=1)
            if kind in SIT: one['seat'] = SIT[kind][n]
            if kind in OVER and OVER[kind][n]: one['rim'] = OVER[kind][n]
            if kind in SET: one['tops'] = SET[kind][n]
            if name != 'rug' or face == 1: tiles.append((f'{kind}@{face}', im, one))
        tiles.append((f'{kind}@i', Image.open(next(f for f in (SIX / f'{name}.webp', SIX / f'{name}-0.webp') if f.exists() and name != 'rug' or f.stem == 'rug-0')).convert('RGBA'), {}))
    side = 1536; x = y = 4; row = 0; spots = []; tiles.sort(key=lambda t: -t[1].height)
    for name, im, one in tiles:
        if x + im.width + 4 > side: x = 4; y += row + 8; row = 0
        spots.append((name, im, one, x, y)); x += im.width + 8; row = max(row, im.height)
    sheet = Image.new('RGBA', (side, y + row + 4))
    for name, im, one, x, y in spots: sheet.paste(im, (x, y)); wide, mid = base(im); items[name] = dict(a=len(sheets), r=[x, y, im.width, im.height], base=wide, mid=mid, **one)
    sheet.save(TO / 'caras_v6.webp', quality=92, alpha_quality=100, method=6); sheets.append('caras_v6.webp')


def base(sprite):
    """Ancho del pie frente al ancho entero: se mira el tercio de abajo."""
    a = np.asarray(sprite)[..., 3] > 90; h = a.shape[0]; low = np.flatnonzero(a[int(h * .72):].any(0)); full = np.flatnonzero(a.any(0))
    return round(float((low[-1] - low[0] + 1) / (full[-1] - full[0] + 1)), 3), round(float((low[0] + low[-1] + 1) / 2 / a.shape[1]), 3)


def main():
    TO.mkdir(parents=True, exist_ok=True); manifest = json.loads((FROM / 'manifest.json').read_text()); sheets, items = [], {}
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
