"""Copia lo que el navegador necesita, y nada más, a una carpeta: la app publicada.

    python3 scripts/publicar.py <carpeta>

La carpeta tiene la misma forma que el repositorio (Web/, Art/, …), así que las rutas de la app no cambian.

Dentro del repositorio solo se admite `nuevo`: la dirección /nuevo/, que sirve el mismo juego a quien la añadió a su pantalla de inicio."""
import pathlib, shutil, sys
root = pathlib.Path(__file__).resolve().parent.parent; dest = pathlib.Path(sys.argv[1]).resolve()
if dest != root/'nuevo' and (root == dest or root in dest.parents): sys.exit('la carpeta tiene que estar fuera del repositorio')
PARTS = ['Web', 'Art', 'Render25D/src', 'Packages/GameCore/Sources/GameCore/Resources', 'DialogueSystem/Sources/NidoDialogue/Resources']
if dest.exists() and any(dest.iterdir()) and not (dest/'Web'/'cozy.css').exists(): sys.exit(f'{dest} no está vacía y no es una copia de NIDO')
total = 0
for part in PARTS:
    if (dest/part).exists(): shutil.rmtree(dest/part)
    shutil.copytree(root/part, dest/part, ignore=shutil.ignore_patterns('.DS_Store', '__pycache__', '*_fuente.webp', 'cook_*', 'pond_*', 'scene_cook_*', 'scene_pond_*', '*out_market*', 'cosas_market*')); total += sum(f.stat().st_size for f in (dest/part).rglob('*') if f.is_file())
shutil.copy(root/'index.html', dest/'index.html')
print(f'{dest}: {total / 1e6:.1f} MB')
