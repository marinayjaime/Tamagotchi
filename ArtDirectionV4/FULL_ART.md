# Paperwood V5 — hogares y catálogo
Esta rama amplía el piloto visual V4. Los cambios de V5 están exclusivamente en `ArtDirectionV4/` y no reemplazan las partidas, el motor o la rama de trabajo de Claude.

## Arte listo para integración
- Tres hogares originales: bosque de Brumal (mistwood), gruta litoral de Nácar (pearlcove), refugio de Lucero (starlitgrove). Cada ilustración muestra dormitorio, cocina/comedor, baño, salón y zona libre; conservamos las tres ilustraciones y arquitecturas de V4.
- Tres jardines originales, uno por hogar, con zonas de cultivo y descanso pintadas. Fondo artístico; no sustituye la simulación de parcelas.
- 150 objetos ilustrados independientemente en 10 atlas WebP transparentes. Coinciden con los 150 identificadores de `GameCore/rules/home.json` de la revisión 757e14591937ee63d24f5b47b16f29ec79925dc0. No hay alias ni sustitutos genéricos.
- 20 patrones independientes de suelo y papel pintado (10 + 10), con los índices originales.
- Se mantienen las 12 formas originales (tres familias, cuatro etapas) del paquete V4.
- El paquete adicional pesa 7,58 MB en imágenes WebP. Los sprites se cargan por atlas y se cachean.

## Demostración
`cd ArtDirectionV4 && python3 -m http.server 8765`
Abrir `http://localhost:8765/complete.html`. Cambiar hogar y vista: ilustración, plano editable, jardín o catálogo. El plano de ejemplo contiene cuatro zonas, 26 objetos y sus anclas. Añadir, mover, rotar o quitar piezas; elegir suelos y paredes. Las modificaciones son locales y efímeras. El plano dibujado por componentes y la ilustración amueblada **son modos distintos**, no una imagen falsa del editor final.

## Integración a cargo de Claude
Leer este documento y `PILOT.md`. El piloto existente usa `?paperwood=1`; **no** activa por sí mismo el catálogo V5.
1. Copiar/sincronizar `ArtDirectionV4/` a la rama actual sin sustituir sus archivos de `Web/`, GameCore ni diálogos. Mantener el fallback del render actual mientras se integra.
2. Cargar `openArt()` de `src/full-art.js`. `art.sprite(kind)` devuelve imagen, rectángulo de origen, definición nativa; `art.tile('floor'|'paper', id)` devuelve patrón; `art.scene(biome+'-complete'|'*-garden')` devuelve fondo.
3. `assets/full/catalog-rules.json` es un mapa de arte y una copia de lectura de reglas, no una fuente alternativa de inventario, precio, nivel o colisión. La lógica real vive en GameCore. Si han cambiado sus IDs, reconciliarlos de forma explícita, no usar assets al azar.
4. `HousePlan2D` de `src/house-plan2d.js` recibe un snapshot `{cols, rows, floor, paper, across, along, items}`, conserva el original, proyecta las posiciones y anclas de `Web/js/house.js`, dibuja suelos, paredes y piezas ordenadas, proporciona `pick()` y `groundAt()`.
5. Conectar clics a las acciones existentes de inventario/edición, comprobar colocaciones con `houseCheck`/autoridad del motor, mantener colisiones y transiciones. No copiar los cambios de muestra como mutaciones del juego real. Integrar animaciones de criatura y las acciones existentes del piloto, HUD y accesibilidad.
6. Portar los tres fondos de jardín como arte, manteniendo las seis parcelas y la lógica actual; las plantas y sus fases reales requieren anclas y sprites específicos. Mantener los demás biomas y el fallback para ellos.
7. Probar Safari en iPhone: reproducción de todos los diálogos, restauración de partida, compras, interacciones, edición de habitaciones, crecimiento, sueño, escalas/touch. No marcar el juego migrado hasta verificarlo.

## Verificación y límites
`npm test`: 12 pruebas, incluidas todas las 150 imágenes, hashes, dimensiones, coordenadas y render real de los tres planos. `NIDO_PREVIEWS=/tmp/nido-preview npm test` produce capturas del Canvas de ejemplo; `npm run preview -- /tmp/nido-preview` genera las láminas de interiores/jardines y catálogo.
Los muebles tienen una vista ilustrada y su espejo, no cuatro vistas reales. Los planos prueban lectura y dibujo pero no la autoridad de colisiones/guardados. El catálogo no cambia la arquitectura de los otros cinco biomas existentes. No se ha ejecutado Safari real, WASM completo o la integración V5 en producción. No confundir la prueba del paquete con un juego final publicado.
