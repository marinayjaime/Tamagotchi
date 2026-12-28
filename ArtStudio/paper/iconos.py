"""Lámina de los menús (`Art/icons/atlas.webp`, 192 px por dibujo) con los dibujos de Paperwood: los de `objetos.py` y, para obras, peces, rana y olla,
las piezas que ya pinta `mallas.py` para el jardín y los minijuegos. El orden de los nombres es el de `ArtStudio/iconos.json`. Uso: python iconos.py"""
import json, os
from PIL import Image
LAB = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); BOX = LAB + '/build/papel/'; SIZE = 192
def source(name):
    if os.path.exists(f'{BOX}{name}.png'): return f'{BOX}{name}.png'
    alias = {'ui_frog': 'frog_0', 'ui_pot': 'pot'}.get(name) or (name[3:] if name.startswith('ui_fish') else None) or name.replace('project_', 'site_') + '_3'
    return f'{BOX}cosas/{alias}.png'
def whole_mill():
    """El molino con sus aspas, que en el jardín son otra pieza porque giran."""
    (a, p), (b, q) = [(Image.open(f'{BOX}cosas/{n}.png').convert('RGBA'), json.load(open(f'{BOX}cosas/{n}.json'))) for n in ('site_windmill_3', 'site_windmill_spin_0')]
    b = b.resize((round(b.width * p['u'] / q['u']), round(b.height * p['u'] / q['u'])), Image.LANCZOS); out = Image.new('RGBA', (max(a.width, b.width), a.height + b.height // 2)); at = b.height // 2
    out.alpha_composite(a, ((out.width - a.width) // 2, at)); out.alpha_composite(b, ((out.width - b.width) // 2, at + round(a.height * .24) - b.height // 2)); return out
def icon(name):
    im = whole_mill() if name == 'project_windmill' else Image.open(source(name)).convert('RGBA'); im = im.crop(im.split()[3].point(lambda a: 255 if a > 12 else 0).getbbox()); room = SIZE - 12; k = room / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS); out = Image.new('RGBA', (SIZE, SIZE)); out.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2)); return out
if __name__ == '__main__':
    info = json.load(open(LAB + '/iconos.json')); cols, rows = info['cols'], info['rows']; sheet = Image.new('RGBA', (cols * SIZE, rows * SIZE))
    for i, n in enumerate(info['names']): sheet.paste(icon(n), (i % cols * SIZE, i // cols * SIZE))
    out = LAB + '/../Art/icons/atlas.webp'; sheet.save(out, quality=76, method=6, alpha_quality=90); print(len(info['names']), 'dibujos', os.path.getsize(out) // 1024, 'KB')
