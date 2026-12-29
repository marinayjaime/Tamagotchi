# NIDO · Paperwood V5 · poses estáticas (tandas 1 y 2)

**Estado:** 32 ilustraciones nuevas para ocho de los 16 vecinos: Moka, Coral, Trufa, Níspero, Astra, Copo, Kiwi y Perla. No es todavía la ampliación completa de los 28 personajes ni las cinco casas del jugador.

## Archivos

- `poses/`: WebP RGBA individuales, recortados de láminas originales de cada vecino, a resolución nativa; sin suelo ni sombra.
- `poses.json`: catálogo de actividades y apoyo por personaje.
- `movil_90px.webp`: hoja de revisión a escala aproximada de móvil. Incluye la pose base para comparar identidad.

No se sustituyen las láminas actuales. Se añaden cuatro estados visuales por vecino.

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

## Pendiente

Quedan ocho vecinos (Brisa, Tinta, Zafiro, Lira, Brote, Ola, Hojarasca y Escarcha) y las 12 formas del jugador; después crear láminas independientes de Amberwood, Cloudisles, Crystaloasis, Dewmeadow y Snowlantern, conservando el sistema de máscaras editables y proyectando el suelo/puerta de cada casa a la geometría real de la escena.

Esta carpeta está aislada; no modifica Web, Art, Packages, ni las otras carpetas de dirección artística.
