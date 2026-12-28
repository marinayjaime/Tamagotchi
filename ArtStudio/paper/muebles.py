"""Trae a Art/paper/v5 las ilustraciones de Paperwood V5 (sin tocarlas) y apunta cómo se usa cada mueble en el juego.

    python ArtStudio/paper/muebles.py

Los dibujos son de ArtDirectionV4/assets/full, copiados byte a byte. Aquí solo se mide:
  r     recuadro dentro de su atlas, tal como lo publica Codex
  base  qué parte del ancho apoya en el suelo (1, un armario; .3, el pie de una lámpara)
  seat  dónde se apoya la criatura cuando lo usa        (u desde la izquierda, v desde abajo, de 0 a 1)
  rim   lo que queda por delante de ella: el borde de la bañera, la manta de la cama…
  tops  dónde se posan los objetos pequeños, en el orden de `tops` en home.json
  glow  de dónde sale la luz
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
    for scene in manifest['scenes']: shutil.copyfile(FROM.parent.parent / scene['file'], TO / f"escena_{scene['id'].replace('-', '_')}.webp")
    rules = {i['id']: i for i in RULES['items']}; assert set(rules) == set(items), 'faltan dibujos: ' + ', '.join(set(rules) ^ set(items))
    for kind, one in items.items(): assert len(one.get('tops', [])) == len(rules[kind].get('tops', [])), 'apoyos de ' + kind
    out = dict(sheets=sheets, items=items, surfaces={k: v['rect'] for k, v in manifest['surfaces']['items'].items()})
    (TO / 'muebles.json').write_text(json.dumps(out, separators=(',', ':'))); print(len(items), 'muebles,', len(out['surfaces']), 'suelos y papeles,', len(manifest['scenes']), 'escenas')


if __name__ == '__main__': main()
