# ArtStudio

Prepara lo que hay en `Art/` a partir de **Paperwood V5** (`ArtDirectionV4/`, de Codex, que no se toca). Necesita Python 3 con `numpy`, `Pillow`, `scipy`, `scikit-image`, `numba`, `opencv` y `embreex`. Las órdenes se lanzan desde `ArtStudio/paper/`.

## Lo que viene de Codex tal cual

    python3 muebles.py      # las 150 piezas, los 20 suelos y papeles: solo se empaquetan en hojas (Art/paper/v5). También las de cuatro caras de `NIDOV6/`: ver «Una tanda nueva»
    python3 caras.py        # las 12 formas: se separan ojos y boca para que parpadeen y hablen
    python3 vecinos.py      # los 16 vecinos: la lámina «sin cara» de `ArtDirectionVecinos/` tal cual, sus gestos y dónde van según `vecinos.json`
    python3 locales.py      # las 21 láminas de `ArtDirectionComercios/` sin tocar, y en `rooms.json` su suelo, huecos y anclajes en metros
    python3 poses.py        # las 112 ilustraciones de `ArtDirectionPoses/`, con su escala y su apoyo en `poses.json`
    python3 hogares.py      # los ocho hogares: la lámina de Codex entera y, alrededor, su paisaje continuado con trozos de sus láminas (necesita `pymaxflow`)
    python3 rocio.py casa utiles            # la Pradera del Rocío con las láminas de `NIDOV6/`: la casa, la plaza y el prado, los objetos de la barra y el plano. El terreno, `rocio_terreno.py`; el prado, `rocio_prado.py`; las piezas que se mueven, `vivo.py`, con los contornos de `recortes.py`. `hogares.py`, `salas.py` y `capas.py` se la saltan
    python3 salas.py        # dentro de cada hogar, qué es sala, pared y suelo; lee las medidas de HomeShell.swift
    python3 laminas.py      # los prados
    python3 capas.py        # qué está de pie y a qué distancia, para sombras y para tapar
    python3 jardines.py     # los jardines: tres de Codex y cinco repintados. También deja las anclas de cada parcela (Art/worlds)

## Lo que Codex no entregó y se pinta aquí con sus texturas

Cultivos, comida, herramientas, obras del jardín, utensilios, estanque, cocina, bosque, playa y mercado. La forma sale de los guiones de esta carpeta (`things.py`, `foods.py`, `seasons.py`, `finds.py`, `life.py`, `juegos.py`, `salidas.py`, `world.py`…) y la pinta `paper/`, con papel, tinta y colores sacados de las láminas. El resultado es siempre un dibujo plano.

    python3 objetos.py      # comida, herramientas y hallazgos
    python3 mallas.py       # cultivos, obras y piezas de los juegos
    python3 escenas.py      # estanque, cocina y salidas: lámina y relieve (qué tapa a qué)
    python3 iconos.py       # Art/icons/atlas.webp
    python3 pinceles.py     # el huevo
    python3 valle.py        # el mapa del valle y el farol de la llegada, desde las láminas de jardín
    python3 ritmo.py        # la duración de cada gesto, que es lo que el motor lee de una criatura

`tejer.py` alarga una textura sin que se note la repetición.

## Siempre al final

    python3 manifiesto.py                 # huellas y tamaños de todo Art/
    python3 ../comprobar.py               # que no falte ni sobre nada

Las medidas de la lámina de cada hogar (dónde está la puerta y cuánto es un metro) están en `SPEC` de `laminas.py` y repetidas en `PLATES` de `Web/js/paper.js`: se cambian en los dos sitios.
Cuando Codex entregue uno de los dibujos que ahora se pintan aquí, sustituye al nuestro con el mismo nombre en `Art/paper/`.

## Una tanda nueva de muebles de cuatro caras

1. Traer la carpeta de Codex a `NIDOV6/` sin editarla.
2. `python3 muebles.py`: lee cada `index.json` (vistas, capas `-front`, `size`, `ground`, `pxPerMeter`) y avisa de lo que haya tenido que suponer, por ejemplo la altura del asiento.
3. Corregir esos avisos en `caras.json`. Es lo único que se escribe a mano.
4. `python3 apoyos.py`, `python3 manifiesto.py` y `python3 ../comprobar.py`.

No hay que tocar ni Swift ni JavaScript. `faroles.py` hace lo mismo con los faroles pintados en las tiendas y casas ajenas.
