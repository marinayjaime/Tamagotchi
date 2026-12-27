# ArtStudio

Genera todo el arte 3D de `Art/`. Necesita Python 3 con `numpy`, `Pillow` y `trimesh` con Embree. Desde esta carpeta:

    python3 creatures.py    # 33 criaturas
    python3 world.py        # 8 parcelas (con luz de rincón calculada: tarda alrededor de un minuto)
    python3 egg.py          # huevo y manifest.json: siempre el último
    python3 solapes.py      # nada puede atravesar nada: tiene que dar 0 en los ocho hogares
    python3 comprobar.py    # huellas, clips y anclas; no necesita instalar nada

`themes.py` tiene los colores de cada bioma, `house.py` la casa, `garden.py` el jardín, `kit.py` las piezas y `glb.py` la escritura. `visor.html` y `parcela.html` sirven para mirar un modelo suelto.
