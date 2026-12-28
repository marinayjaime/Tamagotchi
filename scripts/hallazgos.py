#!/usr/bin/env python3
"""La colección y los regalos de nivel. Escribe `finds` y `levelGifts` en `balance.json`, con sus encargos, medallas y tareas de crecer."""
import json, pathlib
p = pathlib.Path(__file__).resolve().parent.parent/'Packages/GameCore/Sources/GameCore/Resources/balance.json'; raw = p.read_text(encoding='utf-8'); d = json.loads(raw)
# id, oficio, de dónde sale, premio y seis cosas: tres corrientes, una poco común, una rara y una extraordinaria
G = [('shore', 'nature', ['fish'], 'aquarium', 'shell_fan shell_spiral starfish seaglass seahorse pearl'),
 ('wings', 'nature', ['butterflies', 'bubbles'], 'fireflies', 'butterfly_lemon ladybird bee butterfly_blue dragonfly moth_moon'),
 ('feathers', 'nature', ['birds'], 'cuckoo', 'feather_sparrow eggshell feather_robin feather_jay feather_owl feather_gold'),
 ('stones', 'garden', ['till', 'weed', 'compost', 'harvest', 'sow'], 'crystal_ball', 'stone_heart fossil shard quartz amber geode'),
 ('forest', 'nature', ['gather'], 'tree_indoor', 'acorn pinecone leaf_autumn clover mushroom_blue mushroom_glow'),
 ('sky', 'nature', ['stars'], 'telescope', 'star_chip meteorite cloud_jar moonstone comet_jar planet'),
 ('flowers', 'home', ['flowers', 'water'], 'plant_stand', 'press_daisy press_poppy press_lavender press_cornflower press_orchid press_moon'),
 ('lost', 'home', ['hunt', 'sweep', 'dust'], 'music_box', 'button marble thimble old_key pocketwatch tiny_crown')]
d['finds'] = dict(shares=[.62, .27, .09, .02], pity=9, chance=.09, perCraft=.004, hunt=.4, seeds=[3, 8, 25, 80], again=[1, 2, 6, 20], xp=[6, 15, 40, 120], masteryBonus=.15,
 groups=[dict(id=i, craft=c, **{'from': f}, prize=z, items=[dict(id=x, rarity=r) for x, r in zip(names.split(), (0, 0, 0, 1, 2, 3))]) for i, c, f, z, names in G])
d['levelGifts'] = dict(seeds=8, perLevel=.6, packetEvery=2, pieceEvery=5, pieceBudget=22)
NEW = {'collected', 'findGroups'}; g = d['goals']
g['medals'] = [x for x in g['medals'] if x['metric'] not in NEW]
at = next((i for i, x in enumerate(g['medals']) if x.get('secret')), len(g['medals']))
g['medals'][at:at] = [dict(id=m, metric=m, tiers=t, secret=False) for m, t in dict(collected=[3, 12, 24, 36, 48], findGroups=[1, 3, 5, 8]).items()]
MUST = dict(child=19, juvenile=22, teen=24, youngAdult=27, adult=30); NEED = dict(child=2, juvenile=8, teen=16, youngAdult=24, adult=40)
for step in g['growth']:
    if step['stage'] in NEED: step['tasks']['collected'] = NEED[step['stage']]; step['need'] = MUST[step['stage']]
p.write_text(json.dumps(d, indent=2, ensure_ascii=False)+('\n' if raw.endswith('\n') else ''), encoding='utf-8')
