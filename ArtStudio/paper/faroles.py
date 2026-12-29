"""Dónde están los faroles y los fuegos que Codex ha pintado en las tiendas y casas ajenas: de noche cada uno alumbra su rincón (`Web/js/room.js`).

    python ArtStudio/paper/faroles.py [hoja.jpg]     # con hoja, los rodea con un círculo para repasarlos a ojo

Está puesto a mano (buscarlos por color confundía papeles y cojines con llamas), en una lámina de 420 × 525. Sale en Art/paper/faroles.json:
{lámina: [[u, v, radio], …]}, con (0, 0) abajo a la izquierda y el radio en tanto por uno del ancho. Como mucho, seis por lámina.
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[2] / 'Art/paper'
LAMP, FIRE = 62, 84
SPOTS = {
    'home_astra': [(162, 112), (35, 245), (374, 332)], 'home_brisa': [(238, 72, FIRE), (369, 95), (40, 442), (173, 410)], 'home_brote': [(182, 105), (217, 108), (46, 158), (317, 354)],
    'home_copo': [(130, 132), (302, 196), (354, 212, FIRE), (405, 215), (41, 446)], 'home_coral': [(107, 80), (310, 68), (28, 175)], 'home_escarcha': [(96, 138), (234, 192), (352, 228, FIRE), (380, 348), (366, 480)],
    'home_hojarasca': [(298, 72), (190, 152, FIRE), (17, 235)], 'home_kiwi': [(213, 50, FIRE), (395, 150), (35, 185)], 'home_lira': [(140, 78), (122, 110), (272, 132), (325, 385)],
    'home_moka': [(216, 80), (370, 120), (78, 205, FIRE), (36, 315)], 'home_nispero': [(52, 227, FIRE), (396, 280), (224, 148)], 'home_ola': [(190, 98), (290, 53), (397, 255), (25, 180)],
    'home_perla': [(42, 208), (125, 122), (213, 122)], 'home_tinta': [(92, 110), (407, 208)], 'home_trufa': [(170, 88), (330, 135), (370, 130), (55, 262, FIRE)], 'home_zafiro': [(142, 130), (378, 205), (113, 425)],
    'shop_bazaar': [(50, 148), (122, 100), (383, 108), (110, 392), (313, 392)], 'shop_cafe': [(180, 68), (340, 88), (100, 138, FIRE)], 'shop_general': [(57, 102, FIRE)], 'shop_nursery': [(57, 118), (302, 75, FIRE)],
    'shop_workshop': [(133, 95), (195, 72), (328, 80), (92, 345), (330, 350)],
}


def main():
    names = sorted(p.stem[6:] for p in ART.glob('local_*.webp')); assert set(names) == set(SPOTS), set(names) ^ set(SPOTS)
    spots = {n: [(*s, LAMP)[:3] for s in SPOTS[n]] for n in names}; assert max(map(len, spots.values())) <= 6
    (ART / 'faroles.json').write_text(json.dumps({f'local_{n}': [[round(x / 420, 3), round(1 - y / 525, 3), round(r / 420, 3)] for x, y, r in spots[n]] for n in names}, separators=(',', ':')) + '\n')
    if len(sys.argv) < 2: return
    sheet = Image.new('RGB', (420 * 7, 525 * 3))
    for i, n in enumerate(names):
        im = Image.open(ART / f'local_{n}.webp').convert('RGB').resize((420, 525)); pen = ImageDraw.Draw(im)
        for x, y, r in spots[n]: pen.ellipse([x - r / 3, y - r / 3, x + r / 3, y + r / 3], outline=(0, 255, 255), width=3)
        sheet.paste(im, (i % 7 * 420, i // 7 * 525))
    sheet.save(sys.argv[1], quality=88)


if __name__ == '__main__': main()
