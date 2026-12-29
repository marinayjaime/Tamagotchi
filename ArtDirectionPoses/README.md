# NIDO · Paperwood V5 · poses estáticas (vecinos y jugador completos)

**Estado:** 112 ilustraciones nuevas en total: 64 para los 16 vecinos y comerciantes (4 por vecino), y 48 para las 12 formas básicas del jugador (4 por forma). Las cinco casas de bioma también tienen su propio paquete en `../ArtDirectionHomes/`. Queda pendiente integrar y probar ambos paquetes en el juego.

## Archivos

- `poses/`: WebP RGBA individuales, recortados de láminas originales de cada vecino, a resolución nativa; sin suelo ni sombra.
- `poses.json`: catálogo de actividades y apoyo por personaje.
- `movil_90px.webp`: hoja de revisión de vecinos a escala aproximada de móvil, con las poses originales.
- `player/`: 48 WebP RGBA individuales del jugador.
- `player-poses.json`: catálogo separado de las 12 formas del jugador.
- `player-movil.webp`: comparativa del jugador con proporciones aproximadas según las alturas relativas del motor.

No se sustituyen las láminas actuales. Se añaden cuatro estados visuales por vecino y por forma del jugador.

## Contrato de integración

La pose es una **ilustración completa fija**. No es una animación de caminar, ni un fotograma de un ciclo, ni un recorte que se pueda deformar con el rig de pie. Los ojos, la boca y los objetos que sostiene están dibujados dentro de la ilustración. La pose base del personaje conserva su rig actual y los estados de diálogo.

Cada entrada de `poses.json` incluye:
- `id`, `label`, `file`: identificador local, actividad y ruta relativa a esta carpeta.
- `size`: ancho y alto en píxeles, incluida la pequeña banda transparente.
- `ground`: punto de apoyo en píxeles desde la esquina superior izquierda de la imagen. Se alinea exactamente con el anclaje de la escena. El eje X utiliza el apoyo corporal, no el centro de la cola.
- `heightFactor`: relación aproximada de altura respecto a la lámina original de pie; 1 = altura de pie; inferior a 1 cuando está sentado o arrodillado. Sirve de punto de partida para calibrar a escala de juego, no de medición anatómica exacta.
- `posture`: stand, sit o kneel, para elegir un lugar compatible.
- `faceMode` / `props`: baked. Desactivar los recortes de cara y los props de la mano del rig mientras se muestra esta pose; no duplicar objetos.
- `direction`: left, como las originales. `canMirror`: puede voltearse horizontalmente; al invertir, usar `width - 1 - ground[0]`.

Mantener la escala relativa según la base. Si el personaje original mide H unidades en el mundo y usa una textura de altura T, para la pose aplicar H × heightFactor como altura del dibujo (excluyendo el pequeño margen transparente). La posición de los pies o asiento debe permanecer fija: no desplazar X/Z durante la respiración, el cambio de mirada o el diálogo. Si es necesario, usar un ritmo de respiración extremadamente leve alrededor del punto de apoyo, sin estirar brazos, cuello, cara o piernas. La iluminación, sombra de contacto, orden de profundidad y oclusión corresponden al motor existente.

Elegir la pose y el lugar desde la lógica de viñetas persistente de Claude. El estado debe ser estable al refrescar y no cambiar por cada tick o reapertura. Cambiar de pose/anclaje con un nuevo estado de escena o con el paso de página existente. Si la actividad no se puede mostrar en su contexto (por ejemplo, regar en una zona sin plantas), usar otra actividad compatible o la pose base. Al iniciar una conversación puede mantenerse la pose completa y mostrar bocadillo, o volver a la base con cambio de viñeta; nunca deslizar, caminar ni aplicar el rig base sobre esta ilustración.

Usar únicamente cuando el personaje esté en un lugar apropiado: de pie detrás del mostrador o al lado de un mueble; sentado/arrodillado en el suelo si hay un hueco suficiente, no encima de muebles o recortado por geometría. No incrustar las sombras de las ilustraciones originales en el WebP.

## Contrato adicional del jugador

La elección de la pose se hace mediante `player-poses.json`, por ID de forma (Brumín–Brumel, Nacarín–Nácaro y Lucín–Luminza) y evento `sleep`, `feed`, `play` o `bathe`. Son dibujos completos de posiciones estables, no nuevas animaciones ni estados de desplazamiento. Si no corresponde uno de estos eventos, conservar el dibujo base. `actionHint` indica el clip existente más próximo (el clip Happy no implica automáticamente que esté jugando).

Cada forma indica su linaje, etapa (0–3), fuente artística, archivo base del motor y altura de referencia `engineBaseHeight` de `Web/js/pet.js`. Las entradas llevan `contentBounds` [x,y,ancho,alto] del contenido visible sin el margen transparente. Escalar de forma uniforme desde la altura de referencia multiplicada por `heightFactor` y dividir por la altura de contenido; aplicar la misma escala a `ground` y a ambas dimensiones. El origen fijo de escena debe corresponder al anclaje corporal (incluidas las formas aladas con cola por debajo de las patas). `heightFactor` es estimado a partir del dibujo y debe calibrarse en el motor.

Las expresiones y los objetos están horneados en los dibujos. En comida y juego solo se usa la pose si la galleta o pelota neutra tiene sentido para la actividad; no duplicar props. La pose de baño ya contiene algunas burbujas; evitar duplicarlas con el efecto habitual. La pose Sleep no lleva objetos. No aplicar el rig que deforma el dibujo base, la superposición de ojos o boca, ni desplazamientos, saltos o vuelo. Las formas aladas descansan con las patas cerca del suelo. La personalización de color debe seguir el filtro selectivo de color de la criatura para no teñir indiscriminadamente los objetos. No se aporta una máscara de color separada para estas poses: verificar variantes cromáticas en el juego y, si un objeto se tiñe incorrectamente, usar el dibujo base con la interacción existente. Las variantes raras que reutilizan lámina base no tienen arte propio en esta entrega.

## Pendiente

El catálogo de las 16 criaturas vecinas y las 12 formas básicas del jugador está completo como paquete artístico. Falta integrar y probar dentro del motor. Las láminas independientes de Amberwood, Cloudisles, Crystaloasis, Dewmeadow y Snowlantern ya se entregan en `../ArtDirectionHomes/`, con sus mapas de capas, proyecciones de suelo y anclas de puerta. También necesitan integración y pruebas en el motor.

Esta carpeta está aislada; no modifica Web, Art, Packages, ni las otras carpetas de dirección artística.
