# Contrato de arte

Qué necesita la app para usar un recurso sin tocar código. Vale para Cozy V2 y para cualquier paquete posterior.

## Entrega
Carpeta `ArtDirectionV2/` con `manifest.json` y, cuando esté terminada, `READY.json` con `{"status":"ready"}`. Se puede entregar por partes: lo que falte se toma de `ArtDirection/` (v1). **El primer paquete que tenga un recurso gana.**

    {
      "creatures": [{ "formID": "brumin", "file": "models/brumin.glb", "sha256": "…" }],
      "worlds":    [{ "id": "home_mistwood", "file": "world/home_mistwood.glb", "sha256": "…" }],
      "props":     [{ "id": "egg", "file": "props/egg.glb", "sha256": "…" }]
    }

`sha256` renueva la copia guardada en el teléfono: sin él, un modelo cambiado con el mismo nombre puede tardar en verse.

## Formato
- GLB (glTF 2.0), Y hacia arriba, la criatura mira a +Z, 1 unidad = 1 metro, pies en y = 0.
- Texturas PNG, JPEG o WebP dentro del GLB. Pieles y *morph targets* admitidos.
- **No usar Draco, Meshopt ni KTX2**: el lector de la app no los incluye. Si hacen falta por tamaño, avisar antes.
- Un material con textura se dibuja tal cual. A los lisos se les da un acabado mate.

## Criaturas
`formID`: exactamente los 33 de `forms.json`.

19 clips obligatorios, con estos nombres: `Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject`.

- `Idle`, `Walk`, `Run`, `Sleep` se repiten: el último fotograma debe enlazar con el primero.
- `Walk` y `Run` sin desplazamiento propio: el avance lo pone el motor.
- `Blink` se superpone a los demás clips. La app usa solo las pistas de nodos cuyo nombre empieza por `eye_`. Si V2 parpadea con *morphs* o huesos, indicar cuáles.
- Color genético: se tiñen los materiales cuyo nombre acaba en `_Skin`, `_Soft`, `_Inner`, `_Marking` o `_Accent`. Con textura, el tinte multiplica: pintarla clara o indicar que no se tiña.

## Escenarios
Identificadores: `home`, `garden`, `home_<hogar>`, `garden_<hogar>`, con `<hogar>` = `mistwood dewmeadow pearlcove starlitgrove cloudisles amberwood snowlantern crystaloasis`. Al aparecer `home_<hogar>`, la app lo dibuja, quita el aviso de «entorno en preparación» y activa sus frases.

Anclas (nodos vacíos):

| Ancla | Casa | Jardín |
| --- | --- | --- |
| `anchor_spawn` | obligatoria | obligatoria |
| `anchor_bed` | obligatoria | |
| `anchor_food`, `anchor_water`, `anchor_play`, `anchor_petting`, `anchor_exit` | sí | |
| `anchor_photo` | sí | sí |
| `anchor_bench`, `anchor_fountain`, `anchor_garden_bed_1` a `_3` | | sí |
| `anchor_camera` | opcional: posición de la cámara mirando a `anchor_spawn` | opcional |

- El suelo está a la altura de `anchor_spawn`. **Lo que quede entre 0,1 y 1,5 m por encima se trata como obstáculo**, medido sobre la geometría real: no hace falta malla de colisión.
- Dejar un pasillo de al menos 1,1 m entre las anclas para que quepan las criaturas grandes.
- `AmbientLoop`: movimiento de fondo en bucle. Lo que se desplaza en ese clip (mariposas, polen) no cuenta como obstáculo.
- Las piezas entre la cámara y la criatura la tapan. La cámara se aparta si puede, pero es mejor dejar libre ese lado.

## Tamaño orientativo
Es una estimación prudente; falta medir en un iPhone real.

| | v1 | Máximo propuesto |
| --- | --- | --- |
| Criatura | 0,56 MB, 26.000 triángulos, 57 mallas | 1,5 MB, 30.000 triángulos, 15 mallas |
| Casa | 0,85 MB, 63.000 triángulos, 213 mallas | 4 MB, 80.000 triángulos, 80 mallas |
| Jardín | 108.000 triángulos, 331 mallas | 4 MB, 80.000 triángulos, 80 mallas |

**El número de mallas importa más que el de triángulos**: cada una es una orden de dibujo. Unir las piezas que comparten material y no se mueven. Texturas de 1024 px como máximo en criaturas y 2048 px en escenarios.

## Lo que hace falta, por orden
1. Brumin y `home_mistwood`, para validar el estilo en un teléfono antes de producir el resto.
2. `egg`: ahora el huevo es solo una luz.
3. Bañera, orinal, cuencos y plato de comida: esas acciones se representan solo con el gesto de la criatura.
4. Icono de la app, 1024 × 1024, sin transparencia.
5. Las demás criaturas y los otros siete hogares, con sus jardines.
6. Gotas y cuenco del minijuego.
