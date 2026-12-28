#!/usr/bin/env python3
"""Las estaciones y el tiempo: escribe `sky` en `balance.json` y lo que cada época añade al huerto, la cocina, lo que hace por su cuenta, los hallazgos y los vecinos.
Se puede repetir; va después de `vecinos.py` y `hallazgos.py`, que rehacen sus partes enteras."""
import json, pathlib
D = pathlib.Path(__file__).resolve().parent.parent/'Packages/GameCore/Sources/GameCore/Resources'
def read(name): raw = (D/name).read_text(encoding='utf-8'); return raw, json.loads(raw)
def write(name, raw, d): (D/name).write_text(json.dumps(d, indent=2, ensure_ascii=False)+('\n' if raw.endswith('\n') else ''), encoding='utf-8')
raw, d = read('balance.json')
# Peso de cada tiempo en cada estación y lo que lo cambia el bioma.
d['sky'] = dict(blockHours=4, persist=.35,
 weights=dict(spring=dict(sunny=34, cloudy=20, rain=24, fog=6, wind=16), summer=dict(sunny=58, cloudy=14, rain=12, fog=2, wind=14), autumn=dict(sunny=26, cloudy=22, rain=24, fog=12, wind=16), winter=dict(sunny=24, cloudy=20, rain=8, fog=10, wind=8, snow=30)),
 biomes=dict(mistwood=dict(fog=2.4, rain=1.2), dewmeadow=dict(rain=1.2, sunny=1.1), pearlcove=dict(wind=1.5, snow=.6), starlitgrove=dict(fog=1.3, sunny=1.1), cloudisles=dict(wind=1.7, cloudy=.7, fog=.5), amberwood=dict(wind=1.2, rain=1.1), snowlantern=dict(snow=1.8, rain=.6), crystaloasis=dict(rain=.45, snow=.4, sunny=1.4, fog=.4)),
 fogDawn=2.5, fogDay=.35, rainbow=.6, rainbowMinutes=50, soakMinutes=12, snowHours=3, meltHours=dict(spring=8, summer=3, autumn=8, winter=34), rainMeltHours=4, puddleHours=3,
 inSeason=1.25, outside=dict(rain=.22, snow=.6, fog=.8), outdoors=['plot', 'site', 'meadow', 'bridge', 'photo', 'fountain', 'chest', 'cottage', 'garden_bed_2', 'bench'], seasonSeed=.45)
L = d['life']; L['crops'] = [c for c in L['crops'] if 'season' not in c]
LIKES = dict(spring='radish lettuce pea strawberry', summer='tomato sunflower corn melon', autumn='carrot pumpkin blueberry corn', winter='carrot pea starfruit')
for c in L['crops']: c['likes'] = [s for s, ids in LIKES.items() if c['id'] in ids.split()]
# De temporada: cultivo, lo que da, estación, horas y cosecha
SEASONAL = [('artichoke', 'huerto_alcachofa', 'spring', 28, 2, 4), ('pepper', 'huerto_pimiento', 'summer', 24, 3, 5), ('mushroom', 'huerto_seta', 'autumn', 22, 3, 6), ('romanesco', 'huerto_romanesco', 'winter', 32, 1, 3)]
L['crops'] += [dict(id=i, food=f, hours=h, yieldMin=a, yieldMax=b, level=1, price=38, likes=[s], season=s) for i, f, s, h, a, b in SEASONAL]
DISHES = [('casero_alcachofas_doradas', dict(artichoke=2), 1), ('casero_pimientos_rellenos', dict(pepper=2, corn=1), 3), ('casero_crema_setas', dict(mushroom=3), 1), ('casero_estofado_invierno', dict(romanesco=1, carrot=2), 2)]
L['recipes'] = [r for r in L['recipes'] if r['food'] not in [f for f, _, _ in DISHES]]+[dict(food=f, uses=u, level=n) for f, u, n in DISHES]
# Lo que solo se hace con cierto tiempo.
PLAY = dict(stimulation=9, happiness=9, energy=-3, hygiene=-7)
A = [dict(id='puddles', craft='nature', job='none', at=['meadow', 'photo'], weight=5, minStage='newborn', traits=['humor', 'vigor'], cooldownHours=1.5, needs=PLAY, clip='Jump', set='puddle', beats=['cam', 'Jump', 'Happy', 'side', 'Jump', 'Jump', 'LookAround'], wet=.3),
 dict(id='snowman', craft='build', job='none', at=['photo'], weight=7, minStage='baby', traits=['creativity', 'perseverance'], cooldownHours=20, needs=dict(stimulation=10, happiness=10, energy=-3, hygiene=-2), clip='Pick', set='snowman', beats=['Pick:2.6', 'side', 'Pick:2.6', 'Hammer:2.2', 'cam', 'Happy'], snow=.45),
 dict(id='flakes', craft='nature', job='none', at=['meadow', 'bridge'], weight=3.5, minStage='newborn', traits=['curiosity', 'sensitivity'], cooldownHours=1.5, needs=dict(stimulation=7, happiness=7), clip='Gaze', beats=['cam', 'Gaze:4', 'Jump', 'LookAround', 'cam', 'Gaze:3.4', 'Happy'], sky=['snow']),
 dict(id='kite', craft='nature', job='none', at=['meadow'], weight=4, minStage='baby', traits=['vigor', 'exploration'], cooldownHours=2, needs=dict(stimulation=10, happiness=8, energy=-2), clip='Fish', hold='kite', beats=['Fish:6', 'Jump', 'Fish:5', 'cam', 'Happy'], sky=['wind']),
 dict(id='leafpile', craft='nature', job='none', at=['photo', 'meadow'], weight=3.4, minStage='newborn', traits=['humor', 'vigor'], cooldownHours=2.5, needs=dict(stimulation=9, happiness=9, energy=-2, hygiene=-4), clip='Jump', set='leaves', beats=['Jump', 'Happy', 'side', 'Pick:2.4', 'Jump', 'cam', 'LookAround'], seasons=['autumn'], sky=['sunny', 'cloudy', 'wind', 'fog']),
 dict(id='picnic', craft='home', job='none', at=['photo'], weight=2.6, minStage='baby', traits=['sociability', 'patience'], cooldownHours=4, needs=dict(stimulation=6, happiness=7, comfort=5), clip='Sip', hold='cup', set='picnic', beats=['cam', 'Sip:3', 'LookAround', 'Sip:3', 'Happy'], seasons=['spring', 'summer'], sky=['sunny', 'rainbow']),
 dict(id='rainbow', craft='nature', job='none', at=['meadow', 'bridge', 'window'], weight=8, minStage='newborn', traits=['sensitivity', 'curiosity'], cooldownHours=3, needs=dict(stimulation=8, happiness=12), clip='Gaze', beats=['Gaze:4', 'Happy', 'cam', 'Jump', 'Gaze:4'], sky=['rainbow'])]
L['activities'] = [a for a in L['activities'] if a['id'] not in [b['id'] for b in A]]+A
F = [('spring', ['gather', 'flowers', 'puddles', 'picnic', 'sow'], 'blossom_tree', 'blossom_twig snail tadpole nest tulip_bell rainbow_drop'), ('summer', ['gather', 'butterflies', 'picnic', 'fish', 'harvest'], 'deck_chair', 'cicada sand_bottle straw_hat lemonade sundial sun_piece'),
 ('autumn', ['gather', 'leafpile', 'kite', 'harvest', 'sweep'], 'harvest_cart', 'chestnut maple_key corn_doll mini_pumpkin fox_scarf harvest_moon'), ('winter', ['gather', 'snowman', 'flakes', 'birds', 'stars'], 'winter_fir', 'snowflake icicle mitten snow_globe ice_flower aurora_jar')]
d['finds']['groups'] = [g for g in d['finds']['groups'] if 'season' not in g]+[dict(id=i, craft='nature', **{'from': f}, prize=z, items=[dict(id=x, rarity=r) for x, r in zip(names.split(), (0, 0, 0, 1, 2, 3))], season=i) for i, f, z, names in F]
# Viajeros: pasan su estación en el valle y vuelven al año siguiente.
N = [('brote', 'Brote', 'helechin', 'dewmeadow', 'spring', 1444, 'casero_alcachofas_doradas ensalada_trebol huerto_lechuga', 'casero_palomitas', 'plants small', 'petals checks', 'motif scallop', 'fibre', 'artichoke', 'plant_bloom plant_stand blossom_tree fountain', [('crop', 'artichoke', 3), ('dish', 'casero_alcachofas_doradas', 2), ('art', 'flower', 2), ('crop', 'artichoke', 12)]),
 ('ola', 'Ola', 'ondel', 'pearlcove', 'summer', 1481, 'casero_pimientos_rellenos casero_sorbete_melon huerto_melon', 'sopa_nube', 'living bath', 'tiles planks', 'stripes bath', 'clay', 'pepper', 'hammock aquarium deck_chair ball_pit', [('crop', 'pepper', 4), ('dish', 'casero_sorbete_melon', 2), ('dish', 'casero_pimientos_rellenos', 3), ('crop', 'pepper', 16)]),
 ('hojarasca', 'Hojarasca', 'cortezo', 'amberwood', 'autumn', 1518, 'casero_crema_setas galletas_hojarasca huerto_calabaza', 'nectar_flor_papel', 'kitchen study', 'planks stone', 'gingham brick', 'wood', 'mushroom', 'rocker oven_clay harvest_cart bookcase', [('crop', 'mushroom', 5), ('dish', 'casero_crema_setas', 2), ('material', 'wood', 20), ('crop', 'mushroom', 18)]),
 ('escarcha', 'Escarcha', 'nocturel', 'snowlantern', 'winter', 1555, 'casero_estofado_invierno crema_calabaza infusion_petalo', 'casero_sorbete_melon', 'sleep living', 'carpet parquet', 'panel dots', 'stone', 'romanesco', 'lamp_crystal rug_bear winter_fir fireplace', [('crop', 'romanesco', 2), ('dish', 'casero_estofado_invierno', 2), ('art', 'star', 2), ('crop', 'romanesco', 10)])]
V = d['village']
V['neighbours'] = [n for n in V['neighbours'] if 'season' not in n]+[dict(id=i, name=n, form=f, biome=b, day=2, seed=k, loves=l.split(), hates=h.split(), cats=c.split(), floors=fl.split(), papers=pa.split(), material=m, crop=cr, dream=dr.split(), chapters=[dict(kind=a, what=w, amount=q) for a, w, q in ch], season=s) for i, n, f, b, s, k, l, h, c, fl, pa, m, cr, dr, ch in N]
# Las colecciones que crecen piden un peldaño más; ninguna tarea de crecer depende de una estación.
for m in d['goals']['medals']:
    top = dict(collected=[60, 72], findGroups=[12], friends=[16], crops=[16], recipes=[16]).get(m['metric'])
    if top: m['tiers'] = [t for t in m['tiers'] if t < top[0]]+top
write('balance.json', raw, d)
raw, c = read('catalog.json')
def food(id, category, satiety, hydration, happiness, energy, comfort, price, tags, portion=.5): return dict(id=id, category=category, satiety=satiety, hydration=hydration, happiness=happiness, energy=energy, comfort=comfort, portion=portion, price=price, minStage='baby', tags=tags, basic=False, homemade=True)
like = {f['id']: f for f in c['foods']}
new = [food('huerto_alcachofa', 'vegetable', 17, 4, 3, 1, 0, 11, ['fresh', 'green']), food('huerto_pimiento', 'vegetable', 14, 8, 3, 1, 0, 10, ['fresh', 'green']), food('huerto_seta', 'vegetable', 13, 4, 3, 1, 1, 9, ['fresh', 'green']), food('huerto_romanesco', 'vegetable', 24, 4, 3, 2, 0, 15, ['fresh', 'green']),
 food('casero_alcachofas_doradas', 'cooked', 42, 2, 14, 3, 5, 19, ['warm', 'savory'], 1.0), food('casero_pimientos_rellenos', 'cooked', 48, 6, 15, 4, 5, 22, ['warm', 'savory'], 1.0), food('casero_crema_setas', 'soup', 38, 16, 12, 2, 8, 18, ['warm', 'savory'], 1.0), food('casero_estofado_invierno', 'cooked', 52, 10, 15, 4, 9, 21, ['warm', 'savory'], 1.0)]
tags = {t for f in c['foods'] for t in f['tags']}; assert all(set(f['tags']) <= tags for f in new), tags
c['foods'] = [f for f in c['foods'] if f['id'] not in {n['id'] for n in new}]+new
write('catalog.json', raw, c)
