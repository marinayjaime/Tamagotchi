# ArtStudio

Genera todo el arte 3D de `Art/`. Necesita Python 3 con `numpy`, `Pillow` y `trimesh` con Embree. Desde esta carpeta:

    python3 creatures.py    # 33 criaturas
    python3 world.py        # 8 parcelas (con luz de rincón calculada: tarda alrededor de un minuto)
    python3 homekit.py      # muebles, suelos, papeles y paredes sueltas de los 8 hogares, y su catálogo
    python3 valley.py       # valle de la presentación: una isla por hogar y el nido
    python3 egg.py          # huevo y manifest.json: siempre el último
    python3 solapes.py      # nada puede atravesar nada: tiene que dar 0 en los ocho hogares
    python3 comprobar.py    # huellas, clips y anclas; no necesita instalar nada

Comida y objetos se esculpen aparte (hace falta además `scipy`, `scikit-image`, `fast-simplification` y `numba`), solo si cambia alguno:

    python3 props.py                               # piezas para la escena, en build/esculpido.pkl
    node ../scripts/navegador/iconos.js            # fotografía las 13 obras del jardín (con el servidor encendido)
    python3 iconos.py [nombre…]                    # dibujos de los menús: Art/icons/atlas.webp
    python3 egg.py                                 # otra vez, para apuntar la huella

`juegos.py [hogar… play]` hace el estanque y la cocina de cada hogar, los doce peces, las ranas, los alimentos que se cortan y los utensilios del aseo (`Art/play/`). Los dibujos de peces, rana y cazuela salen de fotos: `node scripts/navegador/iconos.js juegos` y luego `iconos.py zzz`.

`salidas.py [forest beach market]` hace los tres sitios a los que se sale (`Art/play/out_*.glb.gz`): el paisaje, por dónde se puede andar, dónde está cada cosa y las piezas de cada historia, con el capítulo en que aparecen y se van. `salidas.py foto <sitio> salida.png [historia=paso…]` los enseña sin abrir el juego. Después, siempre `egg.py`.

`furniture.py` tiene los 140 muebles y `homes.json` los colores con los que cada hogar los pinta. `homekit.py` los adelgaza con `ligero.py`, que necesita `meshoptimizer`.

`sculpt.py` es el taller: formas que se funden, relieve, color por punto, y de ahí un dibujo (`render`) o triángulos (`mesh`). `foods.py` tiene los 40 alimentos, `things.py` las herramientas, los materiales y los dibujos de los botones, y `deco.py` lo que hay suelto por la casa y el jardín, con los colores de cada hogar.

`estilo.py` tiene lo que hace distinto cada hogar por fuera (casita, valla, puente, rincones, horizonte) y `estilo_muebles.py` por dentro. Un modelo nuevo de un mueble de partida tiene que caber en la huella y respetar la altura del asiento, el colchón o la repisa. Para mirarlos sin montar nada: `python3 maqueta.py salida.png hogar pieza,pieza --mueble`.

`themes.py` tiene los colores de cada bioma, `house.py` la casa, `garden.py` el jardín, `kit.py` las piezas y `glb.py` la escritura. `visor.html` y `parcela.html` sirven para mirar un modelo suelto.
