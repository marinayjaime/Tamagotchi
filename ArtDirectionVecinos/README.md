# NIDO — vecinos / Paperwood V5 · Tandas 1 y 2

Dieciséis especies originales, ilustradas como papel de cuento con tinta marrón y acuarela. Se toma como referencia visual la dirección artística existente en `ArtDirectionV4/assets/creatures` (Brumel, Nacaro y Luminza). No se modifica esa carpeta ni el juego.

| ID | Especie | Rasgo de silueta | Altura relativa a Brumel |
|---|---|---|---:|
| moka | Tejón | Cuerpo ovalado, delantal y lazo | 1,04 |
| coral | Nutria marina | Figura estrecha, pañuelo, cola baja curvada | 1,13 |
| trufa | Topo | Sombrero de paja ancho, cuerpo pequeño | 0,83 |
| nispero | Castor | Cuerpo ancho y cola plana | 1,12 |
| astra | Lémur | Capa estrellada, orejas grandes y cola alta de anillos | 1,24 |
| copo | Perezoso | Cabeza baja, manta ancha y flecos | 0,93 |
| kiwi | Jerbo | Patas largas, orejas pequeñas y cola fina | 1,28 |
| perla | Oveja | Gran peinado rizado y plumas | 1,21 |
| brisa | Ardilla voladora | Membranas y cola alta | 1,03 |
| tinta | Mapache | Abrigo de pintura y cola anillada baja | 1,02 |
| zafiro | Zorro del desierto | Orejas triangulares, abrigo largo | 1,27 |
| lira | Gacela | Cuernos curvos y cuerpo estrecho | 1,47 |
| brote | Erizo | Púas redondas con brotes | 0,86 |
| ola | Rana | Flotador ancho y ojos prominentes | 0,82 |
| hojarasca | Jabalí | Hocico largo, púas y hojas en el lomo | 0,96 |
| escarcha | Armiño | Cuello fino, túnica y cola blanca con punta oscura | 1,18 |

## Entrega para integración

Cada ID tiene dos WebP lossless RGBA de 900 píxeles de alto: `<id>.webp` y `<id>_sin_cara.webp`. En el segundo se conservan la nariz, el pelo, el papel pintado y la piel; solo se omiten los ojos y la boca. No hay fondo ni sombra de suelo. Ambos archivos tienen la misma dimensión y la misma máscara alfa; no se deben recortar ni reescalar por separado.

`vecinos.json` contiene una lista en `vecinos`. Coordenadas en píxeles del archivo completo, origen arriba a la izquierda; X crece a la derecha, Y hacia abajo. `ojos.izquierdo` y `ojos.derecho` son el centro de los rasgos de izquierda/derecha **en la imagen**, al igual que `manos.izquierda` y `manos.derecha`. `boca` es el centro de la boca, `lineaPies` es la Y de apoyo sobre el suelo, `ancho` y `alto` son las dimensiones intrínsecas. `altura` es un multiplicador adimensional de altura visual, con Brumel = 1 (propuesta artística ajustable en integración).

Al invertir el sprite horizontalmente, transformar todas las coordenadas X con `ancho - 1 - x`; las Y no cambian. Aplicar a imagen y anclas la misma transformación.

## Hojas de comprobación

Catálogo completo (16 vecinos y Brumel, Nacaro, Luminza):

- [Comparativa completa en color](comparativa_todos.webp).
- [Siluetas negras completas](siluetas_todos.webp).
- [Prueba completa a 90 px](movil_90px_todos.webp).

Se conservan las hojas originales de la primera tanda aprobada:

- [Comparativa en color](comparativa.webp): los cinco junto a las tres criaturas de referencia, escala relativa por altura.
- [Siluetas negras](siluetas.webp): las mismas figuras y escala, sin detalle interior.
- [Prueba a 90 px](movil_90px.webp): los ocho sprites a 90 px exactos de alto visual (no escala relativa), para comprobar su lectura a tamaño móvil. Ver a tamaño natural.

## Validación efectuada

- 16 pares de imágenes de la misma anchura y altura (900 px).
- Máscara alfa idéntica en cada par, sin píxeles opacos en el borde y una única componente conectada de píxeles con alfa > 0.
- Diferencias de color visibles entre las dos láminas únicamente alrededor de los dos ojos y la boca.
- Todos los anclajes de ojos, boca y manos recaen en píxeles opacos; la línea de apoyo común está a 1 px o menos del último píxel visible.
- Revisión visual de la comparativa, siluetas y escala de 90 px.

La segunda tanda añade 11 vecinos. No modifica las 10 láminas ni los anclajes previamente aprobados. Se han normalizado las distintas resoluciones de los dibujos originales a 900 px. No se ha integrado el arte en el motor ni se ha probado dentro del juego.
