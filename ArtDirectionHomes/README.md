# NIDO · Paperwood V5 · Cinco casas de bioma originales

Paquete artístico aislado para las cinco casas que antes reutilizaban una lámina de otra región. No cambia el motor ni sustituye los archivos actuales.

| Bioma | Arquitectura | `door` | `unit` | `side` |
|---|---|---|---:|---:|
| amberwood | Cabaña del arce, madera tallada y vidriera otoñal | [812,916] | 85 | -1 |
| cloudisles | Pabellón sobre las nubes, arcos y molduras celestes | [322,965] | 94 | 1 |
| crystaloasis | Geoda de arenisca con arcos, cristales y oasis | [788,958] | 91 | -1 |
| dewmeadow | Casita de pradera, cubierta vegetal e invernadero | [792,984] | 86 | -1 |
| snowlantern | Chalet alpino, vigas, nieve y faroles | [330,975] | 80 | 1 |

## Archivos

- `plates/home_<biome>.webp`: cinco ilustraciones RGBA de 1122 × 1402, sin muebles ni personajes. Desvanecimiento suave de alfa al final del suelo exterior; Amberwood llega al borde superior.
- `masks/capa_home_<biome>.webp`: cinco mapas RGB en escala de grises, lossless, del formato de capas existente. 0 = sin recepción de sombras ni profundidad; 255 = suelo/plano de fondo que recibe sombras; 1–254 = primer plano con profundidad codificada desde su punto de apoyo. La orientación de la lámina está incorporada en la máscara.
- `masks/floor_*.png`, `plan_*.png`, `walls_*.png`: guías de revisión; no son texturas obligatorias del motor. El suelo pintado se ha trazado manualmente; las paredes son la proyección del plano del motor, no una segmentación de la pintura.
- `geometry.json`: anclas, escalas, orientación, polígonos, proyecciones y máscaras por bioma. Las coordenadas de la lámina están en píxeles desde la esquina superior izquierda.
- `build-masks.cjs`: regeneración de las máscaras desde la geometría y los WebP, con Node y sharp.
- `VALIDATION.json`: comprobación rasterizada del plano inicial.
- `review/houses.webp` y `review/alignment.webp`: láminas y revisión de alineación; contorno turquesa = plano inicial, punto turquesa = ancla lógica, naranja = umbral visible.

## Integración propuesta para Claude

1. Copiar las cinco láminas y sus cinco mapas `capa_home_*.webp` a `Art/paper/` de la rama de integración. Mantener las demás láminas, los jardines y `capas.json` (incluido `de`) intactos.
2. En `Web/js/paper.js`, actualizar solamente las cinco entradas `PLATES` de estas casas con `homes[id].plate` de `geometry.json`. Conservar el resto de sus campos y la lógica de cámara. El `door` sigue representando la proyección del punto local (0,0,1.2), **no** el escalón pintado. `visualThreshold` y `visualThresholdWorld` sirven de guía si hace falta ajustar la interacción de entrada.
3. En `Web/js/ground.js`, sustituir únicamente las cinco referencias reutilizadas de `HOMES` por `[id,0]` donde id es el bioma correspondiente. No aplicar el antiguo espejo adicional: la orientación de la máscara coincide con su lámina; el giro de cámara sigue correspondiendo a uFlip.
4. Mantener todas las funciones del editor. Comprobar que muebles y personaje permanecen dentro del suelo, las sombras no alcanzan alfa transparente, las barandillas ocultan correctamente las partes traseras de los objetos y los revestimientos editables no cubren vigas ni ventanas de forma incorrecta. Comprobar el acceso, las dos orientaciones de cámara, móviles, el plano inicial y las ampliaciones de vivienda.
5. Conservar las viñetas estáticas del jugador y los vecinos. El arte no contiene figuras ni fondos de personajes; no introducir desplazamientos ni ciclos de caminar para mostrar actividades.

## Validación y límites

Las cinco láminas tienen dimensiones idénticas a las originales; el plano inicial proyectado queda entre 99,96 % y 100 % dentro del área de suelo anotada; no cae en píxeles transparentes y el solape máximo con primer plano es 0,01 %. Los valores y polígonos son calibraciones manuales con comprobación rasterizada; quedan pendientes la verificación visual en el motor, la adaptación de papel pintado/revestimientos y las ampliaciones. Si una pared proyectada no coincide con su superficie dibujada, ajustar la geometría local o los recortes de revestimiento antes de publicar; no deformar toda la lámina.

Este paquete cubre las cinco casas, no crea jardines adicionales. Las 112 poses de personajes se entregan por separado en `../ArtDirectionPoses/`.
