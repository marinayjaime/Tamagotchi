"""Piezas del editor de la casa. Escribe `home.json` (huellas, usos y precios: lo lee el motor) y un paquete por hogar en `Art/home/`:
paredes, suelos y remates de 60 cm, y los muebles de `furniture.py` con su sombra de rincón. Uso: python3 homekit.py [hogar…]"""
import json, os, sys
from estilo import arch, hoop
from furniture import *
from estilo_muebles import Furnished
from kit import *
from house import H as WALL
import embreex.rtcore_scene as rs
from ligero import slim
from embreex.mesh_construction import TriangleMesh
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE+'/../Art/home'; RULES = HERE+'/../Packages/GameCore/Sources/GameCore/Resources/home.json'
SPAN, U = 24, .3
FRONT, AROUND = 'front', 'around'
# id: (familia, sitio, nivel, precio, encanto, usos). Un uso es (nombre, lado por el que se llega, asiento o plato).
R = lambda role, side=FRONT, seat=None: dict(role=role, side=side, **({'seat': seat} if seat else {}))
SHELF, SIT = [R('shelf')], lambda y, z=.05: [R('sofa', FRONT, [0, y, z])]
TABLE = {
 'bed_bear': ('sleep', 'floor', 1, 120, 9, [R('bed', AROUND, [0, .72, .12])]), 'bed_cloud': ('sleep', 'floor', 4, 340, 16, [R('bed', AROUND, [0, .72, .12])]), 'bed_nest': ('sleep', 'floor', 8, 620, 24, [R('bed', AROUND, [0, .5, .1])]), 'bed_canopy': ('sleep', 'floor', 13, 1400, 40, [R('bed', AROUND, [0, .72, .1])]),
 'nightstand': ('sleep', 'floor', 1, 30, 3, []), 'wardrobe': ('sleep', 'floor', 1, 90, 7, SHELF), 'dresser': ('sleep', 'floor', 2, 80, 6, SHELF), 'vanity': ('sleep', 'floor', 5, 190, 11, [R('mirror')]), 'screen': ('sleep', 'floor', 6, 150, 9, []), 'mirror_tall': ('sleep', 'floor', 3, 90, 6, [R('mirror')]), 'coat_rack': ('sleep', 'floor', 2, 45, 4, []), 'tent': ('sleep', 'floor', 9, 520, 22, [R('sofa', FRONT, [0, .06, .1])]),
 'sofa_cloud': ('living', 'floor', 1, 130, 9, SIT(.58)), 'armchair': ('living', 'floor', 2, 90, 7, SIT(.5)), 'rocker': ('living', 'floor', 4, 140, 9, SIT(.56)), 'pouf': ('living', 'floor', 1, 35, 3, SIT(.36, 0)), 'egg_chair': ('living', 'floor', 7, 380, 18, SIT(.62)), 'hammock': ('living', 'floor', 6, 260, 14, SIT(.5, 0)),
 'fireplace': ('living', 'floor', 1, 160, 12, [R('fire')]), 'coffee_table': ('living', 'floor', 1, 55, 4, []), 'gramophone': ('living', 'floor', 1, 110, 8, [R('radio')]), 'piano': ('living', 'floor', 10, 900, 30, [R('radio')]), 'guitar': ('living', 'floor', 5, 160, 9, [R('radio')]), 'drums': ('living', 'floor', 8, 420, 18, [R('radio')]),
 'lamp_mushroom': ('living', 'floor', 1, 60, 5, []), 'lamp_moon': ('living', 'floor', 4, 150, 9, []), 'lamp_crystal': ('living', 'floor', 7, 240, 13, []), 'bookcase': ('study', 'floor', 2, 140, 9, SHELF), 'bookcase_low': ('study', 'floor', 1, 80, 6, SHELF), 'clock_tall': ('living', 'floor', 6, 300, 15, SHELF), 'aquarium': ('living', 'floor', 9, 560, 24, SHELF), 'screen_photo': ('living', 'floor', 5, 170, 9, SHELF), 'statue_snail': ('living', 'floor', 11, 650, 25, []), 'chest': ('living', 'floor', 3, 100, 6, SHELF),
 'desk': ('study', 'floor', 3, 150, 8, SHELF), 'globe': ('study', 'floor', 4, 130, 8, SHELF), 'telescope': ('study', 'floor', 7, 460, 20, [R('window')]), 'easel': ('study', 'floor', 5, 160, 9, SHELF), 'workbench': ('study', 'floor', 6, 280, 13, SHELF), 'sewing': ('study', 'floor', 8, 390, 17, SHELF), 'loom': ('study', 'floor', 10, 640, 25, SHELF), 'potter': ('study', 'floor', 9, 480, 20, SHELF),
 'counter': ('kitchen', 'floor', 1, 45, 3, []), 'sink': ('kitchen', 'floor', 1, 80, 5, []), 'stove': ('kitchen', 'floor', 1, 110, 7, [R('stove')]), 'fridge': ('kitchen', 'floor', 1, 120, 7, [R('fridge')]), 'pantry': ('kitchen', 'floor', 3, 180, 10, [R('fridge')]), 'island': ('kitchen', 'floor', 6, 320, 14, []), 'oven_clay': ('kitchen', 'floor', 10, 720, 27, [R('stove')]), 'tea_cart': ('kitchen', 'floor', 5, 190, 11, []),
 'table_round': ('kitchen', 'floor', 1, 90, 7, [R('food', AROUND, [.27, .605, 0])]), 'table_long': ('kitchen', 'floor', 6, 260, 14, [R('food', 'left', [.55, .65, .12])]), 'stool': ('kitchen', 'floor', 1, 25, 2, [R('stool', AROUND, [0, .39, 0])]), 'chair': ('kitchen', 'floor', 2, 40, 3, [R('stool', FRONT, [0, .45, .04])]), 'bench': ('kitchen', 'floor', 3, 60, 4, [R('stool', FRONT, [0, .46, 0])]),
 'bowl': ('kitchen', 'floor', 1, 25, 3, [R('water', AROUND)]), 'fountain': ('kitchen', 'floor', 12, 980, 34, [R('water', AROUND)]),
 'tub_sunflower': ('bath', 'floor', 1, 170, 11, [R('bath', FRONT, [.05, .32, .02])]), 'tub_barrel': ('bath', 'floor', 7, 520, 22, [R('bath', FRONT, [0, .32, .02])]), 'toilet': ('bath', 'floor', 1, 90, 5, [R('toilet', FRONT, [0, .5, .1])]), 'basin': ('bath', 'floor', 1, 70, 5, [R('mirror')]), 'hamper': ('bath', 'floor', 2, 45, 4, []), 'washer': ('bath', 'floor', 5, 260, 12, []), 'drying_rack': ('bath', 'floor', 4, 70, 5, []),
 'toy_box': ('play', 'floor', 2, 90, 7, SHELF), 'rocking_horse': ('play', 'floor', 5, 210, 12, []), 'dollhouse': ('play', 'floor', 8, 440, 19, SHELF), 'trampoline': ('play', 'floor', 9, 520, 21, []), 'train': ('play', 'floor', 11, 780, 29, []), 'ball_pit': ('play', 'floor', 14, 1300, 38, []),
 # Recuerdos: no se compran, se traen al terminar una historia de fuera (nivel 99).
 'nest_perch': ('plants', 'floor', 99, 400, 26, []), 'fairy_ring': ('plants', 'floor', 99, 480, 30, []), 'flower_cart': ('plants', 'floor', 99, 420, 28, []), 'little_lighthouse': ('living', 'floor', 99, 440, 28, []), 'turtle_pool': ('plants', 'floor', 99, 500, 32, []), 'music_carousel': ('play', 'floor', 99, 560, 36, []),
 'blossom_tree': ('plants', 'floor', 9, 880, 30, []), 'winter_fir': ('plants', 'floor', 9, 880, 30, []), 'harvest_cart': ('plants', 'floor', 9, 820, 28, []), 'deck_chair': ('living', 'floor', 9, 820, 28, SIT(.44, .1)),
 'plant_bloom': ('plants', 'floor', 1, 30, 4, []), 'plant_leaf': ('plants', 'floor', 1, 35, 4, []), 'plant_topiary': ('plants', 'floor', 3, 70, 6, []), 'cactus': ('plants', 'floor', 4, 80, 6, []), 'plant_big': ('plants', 'floor', 5, 120, 8, []), 'plant_stand': ('plants', 'floor', 7, 260, 14, SHELF), 'tree_indoor': ('plants', 'floor', 12, 800, 28, []), 'sprouts': ('plants', 'floor', 6, 180, 10, SHELF),
 'rug_round': ('rugs', 'rug', 1, 60, 5, []), 'rug_small': ('rugs', 'rug', 1, 40, 3, []), 'rug_flower': ('rugs', 'rug', 4, 110, 8, []), 'runner': ('rugs', 'rug', 1, 35, 3, []), 'rug_long': ('rugs', 'rug', 3, 80, 6, []), 'rug_big': ('rugs', 'rug', 6, 220, 12, []), 'rug_star': ('rugs', 'rug', 5, 140, 9, []), 'rug_bear': ('rugs', 'rug', 9, 380, 16, []), 'bath_mat': ('rugs', 'rug', 1, 25, 2, []),
 'window_round': ('wall', 'window', 1, 80, 6, [R('window')]), 'window_square': ('wall', 'window', 1, 90, 6, [R('window')]), 'window_big': ('wall', 'window', 6, 260, 13, [R('window')]), 'shelf': ('wall', 'wall', 1, 45, 4, []), 'shelf_bath': ('wall', 'wall', 2, 40, 3, []), 'shelf_spice': ('wall', 'wall', 3, 60, 5, []),
 'frame_face': ('wall', 'wall', 1, 20, 2, []), 'frame_print': ('wall', 'wall', 1, 20, 2, []), 'frames_trio': ('wall', 'wall', 2, 55, 5, []), 'painting': ('wall', 'wall', 4, 130, 8, []), 'map': ('wall', 'wall', 5, 140, 8, []), 'clock_wall': ('wall', 'wall', 1, 40, 3, []), 'cuckoo': ('wall', 'wall', 7, 320, 15, []), 'mirror_flower': ('wall', 'wall', 1, 60, 5, [R('mirror')]),
 'lights': ('wall', 'wall', 2, 70, 6, []), 'bunting': ('wall', 'wall', 1, 35, 4, []), 'garland': ('wall', 'wall', 3, 90, 7, []), 'towels': ('wall', 'wall', 1, 25, 2, []), 'paper_roll': ('wall', 'wall', 1, 10, 1, []), 'pans': ('wall', 'wall', 2, 45, 4, []), 'hanging_plant': ('wall', 'wall', 3, 60, 5, []), 'star_lamp': ('wall', 'wall', 4, 110, 7, []), 'cloud_lamp': ('wall', 'wall', 6, 190, 11, []), 'kite': ('wall', 'wall', 5, 90, 6, []), 'tapestry': ('wall', 'wall', 8, 340, 15, []),
 'lamp_table': ('small', 'top', 1, 35, 3, []), 'vase': ('small', 'top', 1, 25, 3, []), 'books': ('small', 'top', 1, 20, 2, []), 'teapot': ('small', 'top', 1, 30, 3, []), 'bread': ('small', 'top', 1, 20, 2, []), 'fruit': ('small', 'top', 1, 30, 3, []), 'spices': ('small', 'top', 1, 30, 3, []), 'mug': ('small', 'top', 1, 15, 1, []), 'cupcake': ('small', 'top', 3, 45, 4, []), 'plush': ('small', 'top', 1, 30, 3, []), 'snack': ('small', 'top', 2, 35, 3, []), 'photo': ('small', 'top', 1, 20, 2, []), 'candle': ('small', 'top', 2, 30, 3, []), 'candy': ('small', 'top', 3, 45, 4, []), 'radio': ('small', 'top', 4, 120, 7, []), 'cake': ('small', 'top', 5, 90, 6, []),
 'terrarium': ('small', 'top', 6, 150, 9, []), 'fireflies': ('small', 'top', 7, 170, 10, []), 'crystal_ball': ('small', 'top', 9, 260, 13, []), 'microscope': ('small', 'top', 8, 240, 12, []), 'music_box': ('small', 'top', 10, 320, 15, []), 'giftbox': ('small', 'top', 2, 40, 3, []),
 'toy_ball': ('play', 'toy', 1, 20, 2, []), 'toy_yarn': ('play', 'toy', 1, 15, 2, []), 'toy_plush': ('play', 'toy', 1, 30, 3, []), 'toy_block_1': ('play', 'toy', 1, 12, 1, []), 'toy_block_2': ('play', 'toy', 1, 12, 1, []), 'toy_block_3': ('play', 'toy', 1, 12, 1, []),
}
# Dónde se puede apoyar algo encima: (x, z) en el mueble; la altura se mide.
TOPS = {'nightstand': [(0, 0)], 'dresser': [(-.36, 0), (0, 0), (.36, 0)], 'coffee_table': [(-.3, 0), (.1, .08)], 'counter': [(-.2, 0), (.22, 0)], 'island': [(-.45, 0), (0, 0), (.45, 0)], 'bookcase_low': [(-.32, 0), (.32, 0)], 'chest': [(0, 0)], 'aquarium': [], 'wardrobe': [], 'fireplace': [(-.45, -.08), (0, -.08), (.45, -.08)], 'desk': [(-.36, -.05)], 'table_long': [(.2, .0)], 'sprouts': [], 'washer': [(0, 0)]}
LAMPS = {'fairy_ring': (0, .5, .1, 1.1), 'little_lighthouse': (0, 1.3, .1, 1.5), 'music_carousel': (0, .9, .5, .9), 'fireplace': (0, .45, .8, 2.2), 'lamp_mushroom': (0, 1.0, .3, 1.5), 'lamp_moon': (0, 1.2, .3, 1.4), 'lamp_crystal': (0, .8, .3, 1.4), 'lamp_table': (0, .35, .1, 1.0), 'star_lamp': (0, 1.7, .4, 1.2), 'cloud_lamp': (0, 1.7, .4, 1.4), 'lights': (0, 2.0, .7, 1.6), 'fireflies': (0, .15, .1, .7), 'candle': (0, .3, .1, .7), 'stove': (0, 1.5, .5, 1.1), 'tub_sunflower': (0, 1.9, .4, 1.1), 'tub_barrel': (0, 1.9, .4, 1.1)}
SHOWER = {'tub_sunflower': (-.52, 1.95, 0), 'tub_barrel': (0, 1.95, -.3)}
FLOORS = {'planks': (1, 0), 'checks': (1, 0), 'tiles': (1, 0), 'boards': (2, 60), 'hex': (3, 90), 'parquet': (4, 120), 'carpet': (5, 150), 'stone': (7, 180), 'petals': (9, 240), 'cloud': (12, 320)}
PAPERS = {'motif': (1, 0), 'bath': (1, 0), 'stripes': (2, 60), 'plain': (2, 40), 'gingham': (4, 110), 'panel': (5, 140), 'dots': (6, 160), 'brick': (8, 220), 'scallop': (10, 280), 'night': (13, 360)}

class Kit(Furnished):
    # ---------- Recuerdos de fuera: lo mismo que se vio allí, en pequeño ----------
    def nest_perch(s):
        from salidas import Forest as F_, Place; a = Place('mistwood'); t = s.t; w = t['dark']; g = a.t
        p = [L([(.34, 0), (.36, .04), (.3, .09), (.32, .24), (.28, .26), (0, .24)], t['trim'], 26, layer='wood'), O(.27, .06, .27, c=g['ground'][0], nu=18, nv=6).at(0, .24), tb([(0, .2, 0), (.03, .6, 0), (-.03, .95, 0)], [.1, .075, .065], w, 11, 3, layer='wood'), tb([(-.02, .85, 0), (.2, 1.02, .04), (.36, 1.2, .05)], [.055, .045, .03], w, 9, 3, layer='wood'), tb([(-.02, .9, 0), (-.2, 1.08, .02), (-.3, 1.3, 0)], [.055, .045, .03], w, 9, 3, layer='wood')]
        p += [a.clump(r, g['leaf'][i % 3], 9, i, .85).at(x, y, z) for i, (x, y, z, r) in enumerate(((-.3, 1.38, -.03, .2), (.4, 1.3, -.02, .17), (.02, 1.5, -.14, .24)))]
        return join(p+[F_.nest(a, .2).at(-.02, .93, .1), F_.chick(a, k=.8).at(-.06, .97, .1), F_.chick(a, '#ffb0a0', '#f08a7a', .62).turn(y=-.5).at(.31, 1.16, .1), a.bloom('#ffffff', .07).at(.16, .32, .14), a.bloom('#ff9fb8', .06).at(-.16, .31, .16)])
    def fairy_ring(s):
        from salidas import Forest as F_, Place; a = Place('mistwood'); t = s.t; g = a.t
        p = [L([(.62, 0), (.64, .05), (.6, .16), (.55, .18), (0, .16)], t['trim'], 34, layer='wood'), O(.56, .07, .56, c=g['ground'][1], nu=26, nv=7).at(0, .16), F_.stone(a, .15, .42, 0, True).turn(y=.5).at(-.32, .18, -.12), F_.stone(a, .15, .42, 1, True).turn(y=-.5).at(.32, .18, -.12), hoop(.34, .52, .055, soft(g['rock'], .15), 0, 13).at(0, .2, -.3), arch(.3, .48, '#8a6fd0', -.01).at(0, .2, -.3), oval(0, .42, .1, .16, '#fff3b0', -.28, glow=1., n=18)]
        for i in range(9): q = -2.1+i*4.2/8; p += [F_.shroom(a, .055, .13, ['#e87d5c', '#8a6fd0', '#f5bb41'][i % 3], i).at(sin(q)*.44, .19, cos(q)*.42)] if i % 2 else [a.bloom(['#ffffff', '#ff9fd0', '#ffe07a'][i % 3], .08).at(sin(q)*.44, .26, cos(q)*.42)]
        return join(p+[O(.028, c='#fff0a0', nu=9, nv=7, glow=1.).at(x, y, z) for x, y, z in ((-.15, .5, .1), (.2, .6, .02), (.02, .75, -.1))])
    def flower_cart(s):
        from salidas import Market as M, Place; a = Place('dewmeadow'); t = s.t; w = t['wood']
        p = [B(.92, .08, .5, w, .035, 'wood').at(0, .38), B(.92, .22, .045, '#8fd0b4', .03, 'none').at(0, .5, .25), B(.92, .22, .045, '#8fd0b4', .03, 'none').at(0, .5, -.25)]+[B(.045, .22, .5, '#8fd0b4', .03, 'none').at(k*.46, .5) for k in two]+[tb([(k*.44, .4, z), (k*.44, 1.28 if z < 0 else 1.14, z)], .028, '#fff6e4', 7) for k in two for z in (-.24, .24)]
        p += [join([ring(.24, .035, t['trim'], 0, 24), O(.05, c=t['trim'], nu=10, nv=7)]+[tb([(0, 0, 0), (cos(q)*.23, 0, sin(q)*.23)], .017, t['trim'], 5) for q in np.arange(8)*2*pi/8]).turn(x=pi/2).at(-.14, .27, k*.31) for k in two]+[tb([(.36, .36, k*.18), (.36, .02, k*.18)], .03, t['trim'], 7) for k in two]
        p += [q.size(.9).at(0, .02, 0) for q in M.awning(a, 1.15, .62, '#ffcf45', '#fffaf0', 1.46, 7, .16)]+[a.heart(.065, '#ff8a9d').at(k*.28, .5, .278) for k in (-1, 0, 1)]
        for i, (x, z) in enumerate(((-.31, .08), (-.1, -.08), (.12, .08), (.32, -.06))): p.append(join([a.leaf(.2, .05, a.t['leaf'][j % 3], .8, 5).turn(y=j*1.26+i) for j in range(5)]+[a.bloom(['#ff93ad', '#ffd84f', '#ffffff', '#b9a4ff'][(i+j) % 4], .09).at(cos(j*2.1)*.08, .2+.05*j, sin(j*2.1)*.06) for j in range(3)]).at(x, .44, z))
        return join(p)
    def little_lighthouse(s):
        from salidas import Beach as P_, Place; a = Place('pearlcove'); t = s.t
        p = [L([(.42, 0), (.44, .04), (.38, .1), (0, .1)], t['trim'], 28, layer='wood')]+[a.rock(r, 60+i, False).at(x, .12, z) for i, (x, z, r) in enumerate(((-.24, .05, .14), (.22, .08, .12), (.02, -.18, .16), (.12, .24, .08)))]+[P_.light_tower(a, True).size(.34).at(0, .14), O(.07, .08, .07, c='#fff3a8', nu=14, nv=10, glow=1.).at(0, 1.29), P_.boat(a, .26).turn(y=.4).at(.25, .16, .27)]
        return join(p)
    def turtle_pool(s):
        from salidas import Beach as P_, Place, shell, starfish; a = Place('pearlcove'); t = s.t; s.pool(0, .2, 0, .5, .4, .6)
        p = [L([(.66, 0), (.7, .06), (.66, .24), (.6, .27), (.54, .24), (.5, .1), (0, .08)], '#f3cf86', 36).size(1, 1, .8)]+[a.rock(.09+.03*(i % 3), 90+i, i % 3 == 0).at(sin(q)*.6, .26, cos(q)*.48) for i, q in enumerate(np.arange(11)*2*pi/11) if i not in (0, 1, 10)]
        return join(p+[P_.turtle(a, .5).turn(y=.5).at(-.14, .17, -.02), P_.turtle(a, .3, '#8fd0a0', '#b9785a').turn(y=-.6).at(.24, .19, .14), a.coral('#ff9fb0', .3, 2).at(.3, .18, -.24), starfish('#ff8f7d', .08).at(-.2, .29, .44), shell('#ffffff', .07).at(.08, .28, .47)])
    def music_carousel(s):
        from salidas import Market as M, Place; a = Place('dewmeadow'); t = s.t
        return join([L([(.5, 0), (.52, .05), (.47, .1), (.49, .26), (.44, .28), (0, .27)], t['trim'], 34, layer='wood'), ring(.485, .02, '#ffd76a', .18, 34), M.wheel(a, True, True).size(.37).at(0, .27)]+[tb([(.48, .16, .0), (.62, .16, 0), (.62, .28, 0)], .02, '#ffd76a', 7), O(.04, c='#ff8a9d', nu=11, nv=8).at(.62, .3), face(.2, False, 0).at(0, .1, .49)])
    def toy_ball(s): f = s.f; return carve('ball_', f[0], WHITE, f[3], s.t['water']).at(0, .2)
    def toy_yarn(s): return s.yarn(.14, s.f[0]).at(0, 0)
    def toy_plush(s): return House.plush(s, .22, s.f[3], 'bunny')
    def block(s, i): return carve('block', s.f[(0, 2, 3)[i]], i).at(0, .11)
    def toy_block_1(s): return s.block(0)
    def toy_block_2(s): return s.block(1)
    def toy_block_3(s): return s.block(2)

    # ---------- Suelos: baldosas de 60 × 60 centradas; `k` alterna para que no se note la repetición ----------
    def slat(s, w, d, x, z, c):
        """Tabla lisa: solo la cara de arriba, para que la junta sea una línea y no un canto."""
        v = V([-w/2, 0, -d/2], [-w/2, 0, d/2], [w/2, 0, d/2], [w/2, 0, -d/2])+[x, 0, z]; return Part(v, np.tile([0, 1, 0], (4, 1)), [[0, 1, 2], [0, 2, 3]], v[:, [0, 2]], c, 'wood')
    def floor(s, id, k):
        t = s.t; f = s.f; q = .6; W = lambda c, a: mix(C(c), [1, 1, 1], a); slab = lambda w, d, x, z, c, r=.02, l='none': box(w, .1, d, r, c, l, sub=.3).at(x, -.05, z); under = lambda c: box(q, .06, q, .001, c, 'none', sub=.31).at(0, -.036)
        if id == 'planks': fl = [mix(C(c), C(t['dark']), .42) for c in t['floor']]; return join([under(mix(C(t['dark']), C('#2a1a14'), .6))]+[s.slat(b-a, .276, (a+b)/2, -.15+j*.3, fl[(j+k) % 3]) for j in range(2) for a, b in ([(-.3, .049), (.071, .3)] if (k+j*2) % 4 == 1 else [(-.3, .3)])])
        if id == 'boards': return join([under(t['dark'])]+[slab(.138, .59, -.225+i*.15, 0, mix(C(t['floor'][(i+k) % 3]), C(t['trim']), .25), .016, 'wood') for i in range(4)])
        if id == 'checks':
            a = mix(C(t['check'][1]), C(t['dark']), .18); b, c = C(t['check'][1]), mix(C(t['check'][0]), C(t['check'][1]), .25); p = []
            d = lambda x, z, col: Part(np.array([(x+dx*.15*.96, -.0045, z+dz*.15*.96) for dx, dz in ((0, -1), (-1, 0), (0, 1), (1, 0))]), np.tile([0, 1, 0], (4, 1)), [[0, 1, 2], [0, 2, 3]], np.zeros((4, 2)), col, 'none')
            for i in range(-1, 4):
                for j in range(-1, 4):
                    if (i+j) % 2 == 0:
                        x, z = -.225+i*.15, -.225+j*.15
                        if abs(x) < .3 and abs(z) < .3: p.append(d(x, z, [b, c][(i % 2+k) % 2]))
            for i in range(4):
                for j in range(4):
                    if (i+j) % 2: p.append(d(-.225+i*.15, -.225+j*.15, [c, b][(i % 2+k) % 2]))
            return join([under(mix(a, C(t['dark']), .6))]+[slab(.288, .288, -.15+.3*i, -.15+.3*j, [b, c][(i+j) % 2], .012) for i in range(2) for j in range(2)])
        if id == 'tiles': return join([under(mix(C(t['tile'][0]), C(t['dark']), .55))]+[slab(.286, .286, -.15+.3*i, -.15+.3*j, t['tile'][(i+j) % 2]) for i in range(2) for j in range(2)])
        if id == 'hex':
            p = [under(mix(C(t['tile'][0]), C(t['dark']), .5))]; c = [C(t['tile'][1]), W(t['tile'][0], .15), W(f[3], .35)]
            for i in range(-2, 3):
                for j in range(-2, 3):
                    x, z = i*.2, j*.2*1.0+(i % 2)*.1; pts = [(x+cos(a)*.108, z+sin(a)*.1) for a in np.arange(6)*pi/3]; pts = [(np.clip(a, -.3, .3), np.clip(b, -.3, .3)) for a, b in pts]
                    if abs(x) < .4 and abs(z) < .4: v = flatpoly([(a, -b) for a, b in pts], c[(i*2+j+k) % 3]).turn(x=-pi/2).at(0, -.003); p.append(v)
            return join(p)
        if id == 'parquet': return join([under(t['dark'])]+[slab(*((.094, .29) if (i+j+k) % 2 else (.29, .094)), -.15+.3*i+(((m-1)*.1) if (i+j+k) % 2 else 0), -.15+.3*j+(0 if (i+j+k) % 2 else (m-1)*.1), t['floor'][(m+i) % 3], .012, 'wood') for i in range(2) for j in range(2) for m in range(3)])
        if id == 'carpet': return join([box(q, .06, q, .001, W(f[0], .35), 'knit', sub=.16).at(0, -.03)]+[oval(x, z, .035, .035, W(f[1], .2), .002).turn(x=-pi/2) for x, z in ((-.15, -.15), (.15, .15))])
        if id == 'stone':
            g = np.random.default_rng(3+k); p = [under(mix(C(t['rock']), C(t['dark']), .35))]
            for i in range(2):
                for j in range(2): p.append(ball(.146, .05, .144, c=mix(C(t['rock']), [1, .97, .9], .15+.35*g.random()), nu=16, nv=7, p=4., lump=.04, seed=i+j*2+k*4, layer='stone', solid=False).at(-.15+.3*i, -.045, -.15+.3*j))
            return join(p)
        if id == 'petals':
            p = [under(W(t['tile'][1], .2))]
            for x, z in ((0, 0),): p += [oval(cos(a)*.13, sin(a)*.13, .12, .07, W(f[0], .3 if i % 2 else .5), .002, a=a) for i, a in enumerate(np.arange(8)*pi/4)]+[oval(0, 0, .06, .06, f[3], .004)]
            p += [oval(a*.3-.0*a, b*.3, .05, .05, W(t['leaf'][0], .3), .002) for a, b in ()]; return join([p[0]]+[q_.turn(x=-pi/2) for q_ in p[1:]])
        g = np.random.default_rng(k); return join([under('#cfe6f7')]+[ball(.17+.03*g.random(), .03, .16, c='#ffffff', nu=16, nv=6, layer='none', solid=False).at(-.15+.3*i, -.028, -.15+.3*j) for i in range(2) for j in range(2)])

    # ---------- Papeles: paños de 60 cm con todo el alto; en la escena se recortan a la altura de cada pared ----------
    def paper(s, id, k):
        t = s.t; w = .6; f = s.f; W = lambda c, a: mix(C(c), [1, 1, 1], a)
        if id == 'bath': return s.sheetwall(id, k)
        if id == 'motif':
            # Pared lisa: un color tierra y, muy de vez en cuando, el dibujo del hogar casi en el mismo tono
            base = mix(C(t['wall']), C(t['dark']), .42); X, Y = np.meshgrid(np.linspace(0, w, 3), np.linspace(0, WALL, 9)); v = np.stack([X.ravel(), Y.ravel(), np.zeros(X.size)], 1)
            p = [Part(v, np.tile([0, 0, 1], (len(v), 1)), quads(9, 3), v[:, [1, 0]], base, 'wood')]
            if k % 2: q = s.print_(.1, k).at(.3, 1.5 if k % 4 == 1 else 1.05, .003); q.c = mix(base, q.c, .28); p.append(q)
            return join(p+s.mould())
        p = []; low = .92
        def plank(x0, x1, y0, y1, c, z=0., layer='none'): nx, ny = max(1, round((x1-x0)/.3)), max(1, round((y1-y0)/.3)); X, Y = np.meshgrid(np.linspace(x0, x1, nx+1), np.linspace(y0, y1, ny+1)); v = np.stack([X.ravel(), Y.ravel(), np.full(X.size, z)], 1); p.append(Part(v, np.tile([0, 0, 1], (len(v), 1)), quads(ny+1, nx+1), v[:, :2], c, layer))
        if id == 'brick':
            c = [C('#d6805a'), C('#e39a73'), C('#c96f4b')]; plank(0, w, 0, WALL, '#f0cfa8')
            for j in range(int(WALL/.12)): off = .1 if j % 2 else 0; [plank(max(0, x+off+.006), min(w, x+off+.194), j*.12+.006, j*.12+.114, c[(i*2+j*3+k) % 3], .006) for i, x in enumerate(np.arange(-.2, .6, .2)) if min(w, x+off+.194)-max(0, x+off+.006) > .02]
        elif id == 'panel':
            for i in range(4): plank(i*.15+.004, i*.15+.146, 0, WALL, mix(C(t['wood']), [1, .95, .8], .15+.12*((i+k) % 2)), .004, 'wood')
            plank(0, w, 0, WALL, mix(C(t['wood']), C(t['dark']), .5))
        else:
            for i in range(2): plank(i*.3, i*.3+.3, 0, low, W(t['wains'], .10*(i % 2)))
            base = dict(stripes=t['wall'], plain=t['wall2'], gingham=W(f[1], .3), dots=W(f[0], .55), scallop=W(t['water'], .45), night='#5a5f9e')[id]
            if id == 'stripes': [plank(i*.1, i*.1+.1, low, WALL, [C(t['wall']), W(t['wall2'], .55)][i % 2]) for i in range(6)]
            else: plank(0, w, low, WALL, base)
            ys = np.arange(low+.16, WALL-.12, .2)
            if id == 'gingham': [plank(i*.1, i*.1+.1, low+j*.1, low+j*.1+.1, W(f[0], [.5, .72, 1][(i % 2)+(j % 2)] if (i % 2)+(j % 2) < 2 else 1), .002) for i in range(6) for j in range(15) if (i % 2)+(j % 2) < 2]
            if id == 'dots': p += [oval(.1+.2*i+(.1 if j % 2 else 0), y, .035, .035, WHITE, .004) for j, y in enumerate(ys) for i in range(3) if .1+.2*i+(.1 if j % 2 else 0) < .59]
            if id == 'scallop': p += [oval(.1+.2*i+(.1 if j % 2 else 0), y, .098 if .1+.2*i+(.1 if j % 2 else 0) < .5 else .0999, .098, W(t['water'], .25+.2*((i+j) % 2)), .002+.0008*(len(ys)-j)) for j, y in enumerate(ys) for i in range(3) if .1+.2*i+(.1 if j % 2 else 0) < .55]
            if id == 'plain': p += [s.print_(.06, i+k).at(.15+.3*i, low+.12, .004) for i in range(2)]
            if id == 'night': p += [star(.045 if (i+j) % 3 else .07, '#ffe58a', glow=.7).at(.1+.2*i+(.08 if j % 2 else 0), y, .004) for j, y in enumerate(ys) for i in range(3) if (i*2+j+k) % 3 == 0 and .1+.2*i+(.08 if j % 2 else 0) < .55]
        p += [box(w, .075, .075, .03, t['trim'], 'wood').at(w/2, low, .03)] if id not in ('brick', 'panel') else []
        return join(p+s.mould())
    def mould(s): w = .6; t = s.t; q = lambda y0, y1, z, c: Part(V([0, y0, z], [w, y0, z], [w, y1, z], [0, y1, z]), np.tile([0, 0, 1], (4, 1)), [[0, 1, 2], [0, 2, 3]], np.zeros((4, 2)), c, 'none'); ink = mix(C(t['dark']), C('#2a1a14'), .6); return [q(0, .13, .008, t['trim']), q(.13, .148, .008, ink), q(0, .012, .01, ink)]
    def sheetwall(s, id, k): return s.panel(.6, WALL, 'bath' if id == 'bath' else 'paper')

    # ---------- Remates ----------
    def trims(s):
        t = s.t; back = mix(C(t['wains']), C(t['trim']), .25); f = s.f; w = .6
        tile = lambda r, i: ball(.205, .075, .25, c=mix(C(t['roof']), [1, .95, .8], .16*((i+r) % 2)), nu=14, nv=8, layer='none').turn(x=.45)
        p = [box(w, .3, .34, .08, t['wood'], 'wood', sub=.3).at(0, .15), box(w, .08, .42, .035, t['trim'], 'wood', sub=.3).at(0, .3)]; pl = []
        for k in range(3): pl.append(join(p+[ball(.18, .15, .17, c=t['leaf'][(i+k) % 3], nu=12, nv=8, layer='none').at(-.15+i*.3, .4) for i in range(2)]+[s.bloom(t['flowers'][(i+k) % 3], .11).at(-.15+i*.3, .56, .07) for i in range(2)]))
        return s.style_trims({'rail': tube([(0, 0, 0), (.5, 0, 0), (1, 0, 0)], .1, t['trim'], sides=10, seg=1, layer='wood', caps=False), 'post': box(.2, 1.02, .2, .001, t['trim'], 'wood').at(0, .49), 'knob': ball(.135, .12, c=f[3], nu=16, nv=10), 'core': box(1, 1, 1, .001, back, 'none').at(0, .5),
                'cap': box(w, .1, .26, .001, t['trim'], 'wood'), 'sill': box(w, .16, .22, .001, t['trim'], 'wood'), 'step': box(w, .03, .24, .012, t['trim'], 'wood'), 'eave': box(w, .14, .34, .05, t['trim'], 'wood'), 'roof_0': join([tile(0, i).at(-.15+i*.3, 0, 0) for i in range(2)]+[tile(1, i).at(i*.3-.3, .13, -.23) for i in range(2)]),
                'planter_0': pl[0], 'planter_1': pl[1], 'planter_2': pl[2],
                'mat': join([ball(.98, .07, .42, c=t['rock'], p=3, nu=30, nv=8, layer='none'), ball(.62, .045, .25, c=f[0], p=3.4, nu=26, nv=8, layer='knit').at(0, .05, -.02)]+[tube([(-.5, .1, z), (.5, .1, z)], .02, f[1], sides=6, seg=1, layer='none') for z in (-.14, .1)]),
                'chimney': join([box(.62, .95, .5, .06, '#d98d68', 'none').at(0, .42), box(.78, .16, .64, .06, t['trim'], 'wood').at(0, .93), lathe([(.17, 0), (.2, .12), (.15, .2), (0, .19)], '#b8694a', 14, 'none').at(0, 1.0)]+[box(.2, .1, .02, .01, ['#c9744f', '#eaa886'][i % 2], 'none').at(-.18+.2*(i % 3), .16+.17*(i//2), .255) for i in range(8)]),
                'meal': carve('fruit').size(.4)})

# ---------- Medidas ----------
SIZES = {}
def size(id, slot, s):
    """Huella en medios palmos (30 cm). La marca el modelo de Claro de la Bruma: los otros siete se ajustan a ella."""
    if id not in SIZES:
        if s is None: p = Kit('mistwood').make(id); s = p.v.max(0)-p.v.min(0)
        n = lambda x: max(1, int(np.ceil(x/U*.905))); SIZES[id] = n(s[0]), 1 if slot in ('wall', 'window') else n(s[2])
    return SIZES[id]
def frame(k, id):
    """Pieza lista: ajustada a su huella para que nada se meta en lo de al lado."""
    p = k.make(id); slot = TABLE[id][1]; lo, hi = p.v.min(0), p.v.max(0); s = hi-lo; w, d = size(id, slot, s if k.name == 'mistwood' else None); q = 1.
    if slot in ('floor', 'rug', 'wall', 'window'): q = min(1, (w*U-.012)/s[0], 1 if slot in ('wall', 'window') else (d*U-.012)/s[2])
    off = V(-(lo[0]+hi[0])/2, 0, 0 if slot in ('wall', 'window') else -(lo[2]+hi[2])/2) if slot in ('floor', 'rug', 'wall', 'window') else V(0, 0, 0)
    if slot in ('top', 'toy'): w = d = 1
    fit = lambda v: (np.asarray(v, float)+off)*V(q, 1, q)
    p.v = fit(p.v); return p, w, d, fit
def shade(p, slot):
    sc = rs.EmbreeScene(); TriangleMesh(sc, p.v[p.f].astype('f4')); g = np.random.default_rng(1); N = len(p.v); ao = np.zeros(N); K = 32; o = p.v+p.n*.012
    for _ in range(K):
        d = g.normal(size=(N, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d = d+p.n*1.02; d /= np.linalg.norm(d, axis=1, keepdims=True); h = sc.run(o.astype('f4'), d.astype('f4'), query='DISTANCE', dists=np.full(N, 1.7, 'f4'))
        if slot != 'wall': h = np.minimum(h, np.where(d[:, 1] < -1e-3, np.maximum(o[:, 1], 0)/np.maximum(-d[:, 1], 1e-3), 9))      # el suelo también tapa
        else: h = np.minimum(h, np.where(d[:, 2] < -1e-3, np.maximum(o[:, 2], 0)/np.maximum(-d[:, 2], 1e-3), 9))
        ao += np.where(h < 1.69, np.clip(h/1.7, 0, 1)**.7*.75, 1)
    return np.clip(ao/K, 0, 1)
def weld(p, ao):
    key = np.column_stack([np.round(p.v*2500), np.round(p.n*24), np.round(p.c*255), np.round(p.d*[32, 63, 31, 0])]).astype(np.int32); key = np.ascontiguousarray(key).view(np.dtype((np.void, key.shape[1]*4))).ravel(); _, one, inv = np.unique(key, return_index=True, return_inverse=True); f = one[inv.ravel()][p.f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; f = slim(p.v, p.n, p.c, f, np.column_stack([ao, p.d[:, 1:3]])); u, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); return u, f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
def level(p, id):
    """Suelo de una pieza: todo mira hacia arriba, para que las juntas sean una raya y no cantos sueltos."""
    if id not in ('stone', 'cloud'): p.n[:] = [0, 1, 0]
    return p
def seen(p, deck=False):
    """Quita lo que nadie verá: los bajos de los muebles y, en las baldosas, todo lo que no mira hacia arriba."""
    t = p.v[p.f]; n = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); n = n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); keep = n[:, 1] > .2 if deck else ~((n[:, 1] < -.95) & (t[:, :, 1].max(1) < .012)); p.f = p.f[keep]; p.solid = p.solid[keep]; return p
def toy(g, name, top, p, slot='floor', at=None, extras=None, ao=True):
    if slot == 'floor' and at is None and not name.startswith(('trim', 'paper')) and '__' not in name: p = seen(p.copy(), name.startswith('floor_'))
    d = p.d.copy(); d[:, 0] = (np.round(p.d[:, 0]*8)*3+np.argmax(np.abs(p.g), 1))/32; a = shade(p, slot) if ao else np.ones(len(p.v)); q = p.copy(); q.d = d; u, f = weld(q, a); flat = max(1, np.abs(p.v).max())
    return g.node(name, top, t=at, extras=extras, s=[SPAN]*3, mesh=g.mesh(name, 'Toy', p.v[u], p.n[u], f, color=np.column_stack([p.c[u], a[u]]), detail=d[u], span=SPAN)), len(f)

def export(theme):
    from glb import GLB
    k = Kit(theme); g = GLB(); top = g.node('home', extras={'theme': theme, 'water': k.t['water']}); tri = n = 0
    for id, row in TABLE.items():
        p, w, d, fit = frame(k, id); i, t = toy(g, id, top, p, 'wall' if row[1] in ('wall', 'window') else 'floor'); tri += t; n += 1
        for name, q, at in k.moves[id]: 
            if name == 'meal': continue
            toy(g, f'{id}__{name}', top, q, ao=False, extras={'at': [round(float(x), 3) for x in fit([at])[0]]}); n += 1
        for j, x in enumerate(k.waters[id]): v = fit(x[0]); g.node(f'{id}__water_{j}', top, mesh=g.mesh(f'{id}__water_{j}', 'Water', v, x[1], x[2], color=np.column_stack([np.tile(C(k.t['water']), (len(v), 1)), np.ones(len(v))]), uv=x[3], detail=np.column_stack([x[4], np.zeros((len(v), 2))]))); n += 1
    for id in FLOORS:
        for q in range(4 if id in ('planks', 'stone', 'cloud') else 2): tri += toy(g, f'floor_{id}_{q}', top, level(k.floor(id, q), id), ao=False)[1]; n += 1
    for id in PAPERS:
        for q in range(2): tri += toy(g, f'paper_{id}_{q}', top, k.paper(id, q), ao=False)[1]; n += 1
    for id, p in k.trims().items(): tri += toy(g, 'trim_'+id, top, p, ao=id in ('chimney', 'meal', 'mat') or id[:7] == 'planter')[1]; n += 1
    os.makedirs(OUT, exist_ok=True); out = g.save(f'{OUT}/home_{theme}.glb.gz'); return {'id': 'home_'+theme, 'file': f'home/home_{theme}.glb.gz', **out, 'triangles': tri, 'vertices': 0, 'meshCount': n, 'attachments': [], 'animations': {}}

def rules():
    """Lo que el motor necesita saber de cada pieza. Las medidas salen de la geometría de un hogar: la huella es la misma en los ocho."""
    k = Kit('mistwood'); rest = [Kit(n) for n in T if n != 'mistwood']; items = []
    for id, (cat, slot, level, price, charm, uses) in TABLE.items():
        p, w, d, fit = frame(k, id); lo, hi = p.v.min(0), p.v.max(0)
        if slot not in ('toy', 'top'):
            for o in rest: v = frame(o, id)[0].v[:, 1]; lo[1], hi[1] = min(lo[1], v.min()), max(hi[1], v.max())
        one = dict(id=id, cat=cat, slot=slot, level=level, price=price, charm=charm, w=w, d=d, y0=round(float(max(0, lo[1])), 2), y1=round(float(hi[1]), 2), uses=uses)
        if id in TOPS and TOPS[id]:
            spots = []
            for x, z in TOPS[id]:
                X, _, Z = fit([[x, 0, z]])[0]; near = (np.hypot(p.v[:, 0]-X, p.v[:, 2]-Z) < .16); t = p.v[p.f]; m = t.mean(1); up = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0])[:, 1] > 0; a, b = t.min(1), t.max(1); hit = up & (a[:, 0] <= X) & (b[:, 0] >= X) & (a[:, 2] <= Z) & (b[:, 2] >= Z); y = b[hit][:, 1].max() if hit.any() else p.v[near][:, 1].max(); spots.append([round(float(X), 3), round(float(y), 3), round(float(Z), 3)])
            one['tops'] = spots
        for key, D in (('lamp', LAMPS), ('shower', SHOWER)):
            if id in D: x = D[id]; q = fit([x[:3]])[0]; one[key] = [round(float(v), 3) for v in (*q, *x[3:])]
        items.append(one)
    plan = json.load(open(RULES)) if os.path.exists(RULES) else {}
    plan.update(items=items, floors=[dict(id=i, level=a, price=b) for i, (a, b) in FLOORS.items()], papers=[dict(id=i, level=a, price=b) for i, (a, b) in PAPERS.items()]); json.dump(plan, open(RULES, 'w'), ensure_ascii=False, indent=1)
    print(len(items), 'muebles')

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    want = sys.argv[1:] or list(T); rules()
    with ProcessPoolExecutor(4) as ex: res = list(ex.map(export, want))
    for r in res: print(r['id'], r['triangles'], r['bytes'])
    if len(sys.argv) < 2: json.dump(res, open(HERE+'/homes.json', 'w'), ensure_ascii=False)
