"""Lámina de los menús: `Art/icons/atlas.webp`, 192 px por dibujo.
   Comidas (`foods.py`), objetos y signos (`things.py`) y hallazgos (`finds.py`) se esculpen y se retratan aquí; las obras del jardín son fotos de la escena
   (`node scripts/navegador/iconos.js`, que las deja en `build/obras/`). `python3 iconos.py` lo rehace todo; con nombres, solo esos."""
import os, sys, json, hashlib
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'Art'); SIZE = 192; BOX = HERE+'/build/iconos'
def listing():
    if not (os.path.exists(OUT+'/icons/atlas.webp') and os.path.exists(HERE+'/iconos.json')): return None
    raw = open(OUT+'/icons/atlas.webp', 'rb').read(); info = json.load(open(HERE+'/iconos.json'))
    return {'file': 'icons/atlas.webp', 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest(), **{k: info[k] for k in ('cols', 'rows', 'names')}}
def one(name):
    from seasons import THING, FOOD, HOT, VIEW
    from sculpt import render
    from PIL import Image
    k = name[5:] if name.startswith('food_') else name; Image.fromarray(render((FOOD if name.startswith('food_') else THING)[k](), SIZE, 3, steam=HOT.get(k), **VIEW.get(k, {}))).save(f'{BOX}/{name}.png'); return name
def main(only):
    from multiprocessing import Pool
    from PIL import Image
    from seasons import THING, FOOD
    os.makedirs(BOX, exist_ok=True); names = ['food_'+k for k in FOOD]+[k for k in THING if not k.startswith('kit_')]; todo = [n for n in names if not only or any(k in n for k in only)]
    with Pool(4) as p: [print('.', end='', flush=True) for _ in p.imap_unordered(one, todo)]
    works = HERE+'/build/obras'; pics = [(n, f'{BOX}/{n}.png') for n in names]+[(f[:-4], f'{works}/{f}') for f in sorted(os.listdir(works))]
    cols = 11; rows = -(-len(pics)//cols); a = Image.new('RGBA', (cols*SIZE, rows*SIZE))
    for i, (n, f) in enumerate(pics): a.paste(Image.open(f).convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS), (i % cols*SIZE, i//cols*SIZE))
    os.makedirs(OUT+'/icons', exist_ok=True); a.save(OUT+'/icons/atlas.webp', quality=88, method=6, alpha_quality=92, exact=False); json.dump({'cols': cols, 'rows': rows, 'size': SIZE, 'names': [n for n, _ in pics]}, open(HERE+'/iconos.json', 'w'))
    print('\n', len(pics), 'dibujos', os.path.getsize(OUT+'/icons/atlas.webp')//1024, 'KB')
if __name__ == '__main__': main(sys.argv[1:])
