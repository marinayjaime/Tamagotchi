# NIDO V6 · Dewmeadow, corte vertical verificable

Paquete independiente de trabajo para Claude. No modifica la aplicación existente ni las ramas de Claude. El objetivo es validar el nuevo lenguaje visual y los contratos de interacción **antes** de rediseñar los siete biomas restantes.

## Probar

Desde la raíz del repositorio (rama `art/nido-v6-world`), servir por HTTP, por ejemplo `python3 -m http.server 8080`, y abrir `http://localhost:8080/NIDOV6/`. No usar file://. Safari moderno y Chromium deberían soportar las APIs empleadas; se necesita comprobar en dispositivos reales. El prototipo usa una clave localStorage independiente, `nido-v6-dewmeadow-demo-v1`; nunca lee ni escribe la partida real.

## Arte y escena

- `assets/world/dew-home.webp`: interior de dos plantas, escalera, entorno continuo y jardín. Sin mobiliario incrustado.
- `assets/world/dew-village.webp`: plaza con dos comercios, puente, arroyo y terreno continuo. El escenario es original y no reproduce niveles de otros juegos.
- `assets/world/dew-map.webp`: mapa ilustrado original, puntos interactivos definidos en el prototipo.
- `assets/objects/`: 16 objetos base (incluidos iconos y mobiliario) y 32 vistas cardinales de ocho tipos de mueble. Las ilustraciones base son miniaturas de inventario; NO usar sus vistas diagonales para muebles rotables dentro del escenario. `index.json` contiene el tamaño y anclaje de apoyo en píxeles desde arriba a la izquierda.
- `assets/characters/`: versiones de 144 px de altura de las ilustraciones de Luminza, Moka y Coral ya entregadas, para mejorar el muestreo en móvil. A mayor escala se leen las láminas originales de `Art/` y `ArtDirectionPoses/`, sin cambiar identidad ni rig.
- `review/`: cómputo rasterizado del lienzo de escena y hoja cardinal. No son capturas de la aplicación actual ni de un navegador.

## Orientación y apoyo: requisito de Jaime

La vista del objeto debe responder al giro de 90°: frente, derecha (solo perfil lateral, con aperturas orientadas a la derecha), atrás, izquierda (solo perfil lateral opuesto). **No** se usan tres cuartos ni se gira un PNG frontal en pantalla. El frontal de cómoda enseña los tres cajones; los laterales no enseñan cajones y la trasera es madera lisa. Cama, sofá, estantería, mesa, baúl, banco y alfombra tienen cuatro entradas. En `layout.mjs`, `spriteId()` selecciona la vista correspondiente; `sideSwap` corrige el sentido de los dibujos laterales de cama, sofá y banco. Para objetos de simetría radial (lámpara, maceta) no se muestra rotación. La alfombra usa una proyección al plano del suelo, no un billboard vertical.

`floors` define origen y dos ejes de plano (píxeles ilustrados por unidad local), límites y exclusiones; `project/unproject` son inversas. Cada objeto guarda `type, floor, u, v, dir`. La huella usa dimensiones distintas al cambiar entre orientaciones. `place()` ajusta a pared si se entra en el margen de atracción y permite el giro manual sin imán. La pared local v=0 orienta a derecha (1), la pared u=0 a frente (0), conforme a la proyección usada aquí. `isValid` evita que la huella atraviese paredes, escaleras u otros muebles; una alfombra puede ir debajo. El apoyo queda registrado en el dibujo y se proyecta al suelo, en vez de usar su centro visual.

El prototipo utiliza planos locales aproximados y un recorte manual para la barandilla del altillo. Los perfiles cardinales son dibujos planos deliberadamente elegidos por el usuario; la integración en el motor 3D deberá validar su escala, coincidencia visual de los puntos de contacto, visualización desde las dos cámaras, oclusión precisa y colocación en las paredes curvas. No aplicar deformaciones a los muebles verticales para forzar perspectiva. Para ampliar al catálogo completo, obtener las cuatro vistas de cada mueble asimétrico; no reutilizar el frontal como alternativa silenciosa.

## Entorno con vida

`main.mjs` conserva los personajes como viñetas fijas de actividad. Implementa cámara táctil de desplazamiento y pellizco (rueda en escritorio), sin caminar. Árboles con deformación localizada de la copa, amortiguada tras tocar; tronco fijo. El agua tiene un desplazamiento suave restringido a polígonos y una onda breve al tocar. No hay partículas mágicas permanentes. Luz ambiental según la hora local y luces puntuales cálidas en lámparas. El botón solar alterna auto, día y noche para revisión. Respeta prefers-reduced-motion. Los efectos están contenidos dentro de la ilustración, no deforman los objetos ni el personaje. Las zonas de agua/copa/oclusión son anotaciones manuales de esta lámina, no máscaras segmentadas de los ocho biomas.

## Brújula

- Mochila (inventario separado de descubrimientos y colecciones).
- Martillo solo en casa; el borrador permite seleccionar, arrastrar, girar, guardar en mochila, añadir objetos, deshacer y guardar o cancelar. Soporta planta baja y altillo.
- Dispositivo ilustrado original: Mapa (casa/plaza), Recompensas (un sello diario, racha, premios acumulados), Momentos (tres publicaciones contextuales con reacciones persistentes), Colecciones (tres recuerdos con pistas), Enciclopedia (catálogo de la prueba con siluetas de no descubiertos) y Correo (dos cartas y regalo único).
- Los datos son deliberadamente reducidos: 13 entradas de catálogo, 3 recuerdos, 2 ubicaciones, 3 personajes. Son datos de prueba, no el catálogo completo de la partida. No usar cantidades, moneda ni inicialización de estado del prototipo para reemplazar los datos reales.

## Integración propuesta para Claude

1. Revisar esta prueba y acordar dirección visual antes de replicar el mundo para los ocho biomas. Reutilizar los recursos V5 de poses y las personalidades, inventario, diálogos, progresión, calendarios y recuerdos reales.
2. Adaptar el contrato de `layout.mjs` al plano real de `Web/js/house.js`. Las máscaras y sombreado del motor deben tomar la huella y la capa/planta; no es necesario sustituir el motor Three.js por este canvas de prueba.
3. En el editor real, usar los sprites cardinales por orientación del objeto con la cámara actual, ajustar a las paredes y persistir coordenadas y giro en el esquema de la partida. El mueble debe poder girar aunque esté cerca de una pared, siempre que tenga espacio disponible. Validar arrastre, colisiones y oclusión de puertas/muebles/plantas.
4. Integrar efectos de agua y vegetación en `Web/js/paper.js` y shaders correspondientes a la escena, mediante máscaras específicas y desplazamientos localizados. Mantener el personaje inmóvil en una posición de actividad.
5. Conservar las funciones actuales y conectar Brújula a los servicios/datos existentes (cuaderno, mapa, huerto, catálogo, eventos y memoria). Extender Momentos a los 16 vecinos con publicaciones vinculadas a rutinas, meteorología, lugar y recuerdos; no rellenar el feed con contenido aleatorio repetitivo. Regalos diarios con idempotencia por fecha local.
6. Verificar Safari iOS real y escritorio: zoom y arrastre con dos dedos, cambio entre escenas, seguridad de la partida, visibilidad, distintos tamaños, modo noche, todas las vistas de muebles, las dos plantas y relación entre actividades y horarios.

## Pruebas y estado verificable

`node NIDOV6/tests/layout.test.mjs`: inversa de la proyección, límites, nueve muebles iniciales válidos, ajuste a pared, colisión, exclusión de escalera y cuatro vistas para los ocho objetos rotables.

`tests/smoke.cjs` (requiere módulos de desarrollo `@napi-rs/canvas` y `sharp`): se ejecutó el módulo real con un DOM simulado y canvas nativo, verificando carga de 63 imágenes, viaje, recompensa única, reacciones, correo, rotación y guardado, reacción de copa/agua y persistencia. Genera PNG de revisión; no reemplaza la prueba de navegador.

El ejecutable Chromium local no estaba instalado. No se ha comprobado el funcionamiento en Safari/iPhone real ni integrado con el motor V5. Falta extender a los siete biomas restantes, preparar todas las orientaciones del catálogo real, completar el sistema narrativo de publicaciones, revestimientos y ampliaciones. El paquete es un corte vertical funcional de referencia, no una V6 de producción terminada.
