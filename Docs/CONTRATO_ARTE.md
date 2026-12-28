# Contrato de arte

Qué exige la app de los archivos de `Art/`. `python3 ArtStudio/comprobar.py` lo revisa. `Art/manifest.json` lista cada archivo con su `sha256`.

## Láminas (`paper/`)
- `home_<bioma>.webp`: el hogar visto a 45°, sin muebles, con fondo transparente. La puerta y la escala van en `PLATES` (`Web/js/paper.js`).
- `field_<bioma>.webp`: lo que rodea la casa y el prado. `garden_<bioma>.webp`: el jardín.
- `scene_pond_*`, `scene_cook_*`, `scene_out_*`: estanque, cocina y salidas. Cada una con un relieve en `play/*.glb.gz`, sin color, que dice qué queda delante de qué y dónde está cada sitio.
- Se guardan con el nombre a secas. Al cambiar una, el nombre se mantiene.

## Muebles (`paper/v5/`)
- Diez hojas y `muebles.json`: rectángulo, apoyo en el suelo, asiento, superficies, luz y si se gira. Tiene que haber un dibujo por cada pieza de `home.json`; la huella, el precio y el uso los pone el motor.
- `suelos.webp`: suelos y papeles que se repiten.

## Criaturas (33 formas, 12 dibujos)
- `pet_<forma>.webp` (cuerpo) y `cara_<forma>.webp` (ojos y boca por estados); medidas en `criaturas.json`. Las 21 formas sin dibujo propio usan el de su familia y etapa, con su color y sus adornos.
- `ritmo.glb.gz` lleva la duración de los 19 clips que exige el motor (`Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject`), los opcionales `Birth Talk Sit LookAround` y los de trabajo. El movimiento lo dibuja `Web/js/pet.js`.

## Parcelas (`worlds/lot_<bioma>.glb.gz`)
- No llevan geometría: solo anclas `anchor_*` (con `_look`, hacia dónde mira) y, en `extras`, `ground` (por dónde se anda), `garden`, `meadow`, `lamps`, `lawn` y `sky`. Si falta un ancla, el motor rechaza la parcela.

## Objetos (`paper/cosas_*.webp`)
- Hojas por grupo y `cosas.json` con el rectángulo y el tamaño real de cada uno: huerto, obras, platos, aseo, juego, valle y las tres salidas.

## Avisos del motor a la escena
`bath:on`, `bath:off`, `teeth:on`, `teeth:off`, `flush`, `ball:on`, `ball:off`, `swap:<forma>` y `thanks:<cuidado>`. Las reglas siguen en Swift: la escena solo los representa.
