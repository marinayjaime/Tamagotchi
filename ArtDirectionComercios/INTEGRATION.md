# Integración de los fondos Paperwood de vecinos

## 1. Selección de la localización

El manifiesto `localizaciones.json` usa las mismas claves que el flujo de navegación: `shop.general`, `shop.cafe`, `shop.nursery`, `shop.workshop`, `shop.bazaar` y `home.<id>`. No introducir una segunda economía o un segundo mapa. Mantener `cozy.shops`, `village.friends`, sus condiciones de acceso, horarios, estaciones, inventario, precios y acciones existentes como fuente de verdad.

Cargar solo la localización actual y precargar la siguiente cuando proceda. El fondo es una imagen opaca de 1122 × 1402. Mantener su relación de aspecto. Las coordenadas normalizadas se convierten sobre **el mismo rectángulo de imagen efectivamente dibujado**, no sobre toda la pantalla:

```js
const [u, v] = scene.anchors.host;
const screenX = rect.x + u * rect.width;
const screenY = rect.y + v * rect.height;
```

El origen es arriba a la izquierda; Y crece hacia abajo. `anchors.host` y `anchors.visitor` son puntos fijos de contacto para el propietario y la criatura del jugador cuando visita la localización. `anchors.entry` es un alias de compatibilidad de `anchors.visitor`, no una entrada animada. `placementArea` reemplaza a `walkable`: valida la colocación estática de actores y mercancías, no es una malla de navegación.

## Regla esencial: personajes sin locomoción

NIDO se presenta como viñetas vivas. **Ningún personaje camina nunca**, ni los 16 vecinos (incluidos los tenderos) ni la criatura del jugador, en interiores, jardines, comercios o exteriores. No hay control de desplazamiento, movimiento hacia un punto al tocar, seguimiento, pathfinding, paseo automático, animación de pasos, deslizamiento ni interpolación de la posición entre dos anclajes. El mapa cambia de escena; no representa un trayecto animado.

La actividad y el horario determinan la viñeta que se encuentra al abrir una localización: por ejemplo, Moka atiende, prepara café o descansa; la criatura del jugador lee, duerme, come, juega o contempla el entorno. Cada estado usa una pose en un anclaje fijo. Mantener el estado y anclaje durante su intervalo; no sortear otro cada vez que se abre la misma escena. Al volver más tarde, el horario/actividad puede ser distinto. Resolver los cambios fuera de pantalla al abrir la escena, o mediante una breve transición cubierta si una actividad cambia estando visible. Nunca mostrar movimiento entre puntos. Animar solo la respiración, parpadeo, expresión facial, manos, postura y objetos de la actividad, conservando el contacto con el suelo o asiento.

Los anclajes actuales son las posiciones base ya calibradas. Para nuevas actividades, Claude debe definir y comprobar puntos específicos de pies, asiento o cama según el dibujo y el mobiliario; si no existe un punto validado, mantener la posición base con una animación in situ. Este paquete no añade poses nuevas ni horarios de actividad; reutilizar el estado del motor y ajustar las rutinas sin modificar la economía.

## 2. Capas y escala

1. Fondo completo (arquitectura, suelo, mobiliario fijo y pequeñas sombras ya pintadas).
2. Alfombras dinámicas, si proceden.
3. Objetos dinámicos, vecinos y jugador, ordenados por la Y de su contacto con el suelo.
4. Carteles de precio, interacción, animaciones ambientales e interfaz.

Usar los sprites de la rama `art/nido-vecinos-v1`, con sus anclajes en `ArtDirectionVecinos/vecinos.json`. No duplicar las piezas fijas del fondo mediante los modelos de las tiendas o los hogares. La casa del jugador sigue su propio sistema editable.

Cada escena propone `actorScale.brumelHeightFraction` (0.143 de la altura efectiva del fondo, como la forma adulta de Brumel en `ArtDirectionV4/src/catalog.js`) y el multiplicador `ownerHeightRelative` del vecino, tal como está en su manifiesto de personajes. Aplicar los pies reales de la lámina animable al punto de contacto. Añadir una sombra de contacto corta y suave bajo las patas o la huella de cada objeto, no un halo ni una sombra ya horneada en el sprite. Ajustar el tamaño visual definitivo con el dispositivo.

Las áreas de colocación se trazaron para evitar paredes, obstáculos fijos y barandillas. No hay capas de oclusión separadas: escoger anclajes fijos delante de los elementos pintados, comprobar la huella y no superponer actores al stock. No calcular rutas ni corregir posiciones con movimiento. Los objetos no deben parecer suspendidos sobre el suelo.

## 3. Stock rotatorio: mantener las reglas de NIDO

El número de `stockSlots` coincide con los límites de `cozy.json` (7, 4, 5, 6, 5). Son anclajes de **contacto de la exhibición** orientativos, no identificadores de productos. Asociar la oferta viva del motor a cada anclaje; no fijar los artículos del ejemplo. Mantener el ID de la oferta, el precio, renovación, estado vendido y encargo. Los productos vendidos dejan su hueco vacío; mantener la asociación durante el día.

El catálogo V5 existente en `ArtDirectionV4/assets/full/manifest.json` proporciona los sprites de producto. Consultar el tipo de la pieza en el catálogo del juego:

- `floor` / `toy`: contacto con el suelo, sombra corta, profundidad.
- `rug`: sobre el suelo, debajo de los actores.
- `top`: si se expone en un hueco libre, apoyar en una peana pequeña del catálogo (en la prueba se usa `stool`) o una superficie física disponible.
- `wall` / `window`: si no hay una pared libre preparada, representar en un soporte de exhibición o una previsualización, sin superponerlo a ventanas o arquitectura pintadas. La prueba usa `easel` del catálogo como soporte, no como producto nuevo. La política final corresponde al adaptador del motor.

`ejemplo_stock.webp` muestra una composición ilustrativa con los artículos iniciales que existen en el catálogo, sus soportes y los vecinos originales. No son artículos permanentes del fondo. Una tienda puede mostrar los precios encima de cada sprite, usando sus ofertas reales y conservar el diálogo o la ficha de compra.

## 4. Prueba de aceptación tras la integración

- Los 5 comercios y los 16 hogares abren por sus IDs sin cambiar desbloqueos ni horarios.
- Las visitas conservan el mapa, el stock, los diálogos y las interacciones existentes.
- El propietario y el jugador quedan apoyados en la ilustración, a escala móvil, en posiciones fijas y sin solapar barandillas, mobiliario fijo ni stock.
- Durante una visita, su anclaje permanece fijo: ningún desplazamiento, animación de caminar, movimiento al tocar el suelo ni pathfinding. Reabrir en el mismo intervalo mantiene actividad y posición; visitar más tarde puede mostrar otra pose/anclaje. Si una actividad cambia estando visible, no interpolar el traslado.
- Aplicar esta regla también a la criatura del jugador en su casa, jardín y otros escenarios, sin cambiar las acciones de cuidado, cultivo o decoración.
- El stock rota sin necesidad de cambiar la imagen de fondo y los vendidos desaparecen.
- Los objetos se ordenan por profundidad, no por el orden en que se cargan.
- El Safari/iPhone muestra el fondo completo o un recorte controlado con la misma transformación para el arte, los hotspots y las coordenadas.
- La casa editable del jugador conserva sus funciones; su criatura se representa mediante poses ancladas sin locomoción.

## 5. Alcance y referencias

Este paquete parte de la rama de Claude `claude/amazing-archimedes-5o7kr6` en el commit `c2f941613efe904635619f896610f4ce9a00054a`. Solo añade `ArtDirectionComercios/`. No sustituye `Web`, `Packages`, `Render25D`, `Art`, `ArtDirectionV4` ni los otros paquetes. Importar únicamente esta carpeta y enlazar los sprites de los vecinos desde su rama artística.
