# NIDO V6 · Catálogo cardinal

## Tanda 1 — completa
20 muebles, 80 vistas y 12 capas de oclusión. Todos los WebP tienen transparencia real y 4 px de margen. Las alturas se han normalizado con escala uniforme (sin estirar ni espejar dibujos), dentro del 2 % permitido; la anchura o fondo se verifica con la tolerancia de ±10 % del encargo.

- `<id>-0.webp`: frente.
- `<id>-1.webp`: perfil izquierdo, frente hacia la derecha.
- `<id>-2.webp`: trasera.
- `<id>-3.webp`: perfil derecho, frente hacia la izquierda.
- `<id>-N-front.webp`: solo la parte que puede ocultar la criatura; coincide con la vista completa en tamaño, anclaje y escala. Disponible en las cuatro caras de `bed_nest`, `egg_chair` y `tub_sunflower`.

`index.json` está indexado por nombre de archivo. `size` es el tamaño real del WebP, `ground` el centro horizontal del apoyo y su línea inferior, medidos desde la esquina superior izquierda, y `pxPerMeter` la escala común de las cuatro vistas. Las capas delanteras tienen los mismos metadatos que su vista completa.

`review/tanda-1.jpg` muestra las cuatro orientaciones por mueble, a escala física común de 120 px/m y con la línea de apoyo alineada. Los sprites se derivan de las referencias originales de V5 y conservan la dirección artística de V6. La revisión de oclusión visual en el motor queda a cargo de la integración.

## Pendiente
- Tanda 2: 20 muebles × 4 vistas.
- Tanda 3: 17 muebles × 4 vistas.
- Tanda 4: 24 piezas de una vista y 8 alfombras cenitales.
- No se incluyen objetos de pared, ventanas, objetos de mesa ni juguetes pequeños.

No se ha modificado la aplicación ni ningún asset anterior.
