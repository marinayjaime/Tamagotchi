# NIDO · Paperwood V4

Dirección artística original 2D para el juego NIDO. Ilustraciones con tinta, madera orgánica, colores cálidos apagados, confort rural, perspectiva tres cuartos de diorama y una interfaz ligera para móvil. No reutiliza personajes, mapas, interfaz ni recursos de ningún otro juego.

## Ver la demostración funcional
Desde la raíz del repositorio:

```sh
cd ArtDirectionV4
python3 -m http.server 8765
```
Abrir http://localhost:8765/ en Safari o navegador moderno. El iPhone en la misma red puede usar la IP del Mac y el puerto 8765. No hace falta compilar, instalar paquetes ni tener conexión para renderizar los recursos locales. No abrir por file://, porque usa módulos ES.

Toca el suelo para caminar; toca la criatura para acariciarla. Las cinco acciones (comer, beber, jugar, cuidar, dormir) tienen desplazamiento y animación, y modifican medidores de prueba. Toca su nombre para elegir una de las tres familias y sus cuatro formas; icono de casa para refugios o editor; sol para iluminación. Pellizca para ampliar. Desktop: selector lateral de familias, evoluciones y luz.

El editor permite elegir piezas transparentes, ponerlas en el suelo, seleccionar, mover y quitar. Conserva distribución en memoria mientras se explora el prototipo. La ilustración completa es un modo de referencia visual con muebles pintados integrados; la arquitectura vacía y los muebles separados son un modo editable distinto.

## Incluye

- 3 casas completas + 3 variantes arquitectónicas vacías (WebP).
- 12 sprites transparentes, cuatro edades por cada familia: Brumal, Nácar, Lucero.
- 12 muebles originales reutilizables con profundidad por ancla de suelo.
- HTML/CSS responsive, Canvas 2D, navegación delimitada, zoom, animación ligera, luz, gestos y sonidos de interfaz opcionales.
- Catálogo de arte y compatibilidad visual con formas anteriores.
- Adaptador para el motor existente, manifiesto SHA-256, scripts de empaquetado y pruebas.

## Estado

Este directorio es un **paquete artístico ejecutable y una demostración independiente**. No es el reemplazo integrado de la aplicación existente. No modifica partidas ni ramas activas de Claude. El estado demo es efímero. El adaptador solo consume estado y frames existentes; no implementa GameCore, el editor de producción, jardín, visitas, demás biomas, o minijuegos. Las colisiones con muebles, rotaciones artísticas de 4 orientaciones y animación cuadro a cuadro aún no están implementadas. La geometría está calibrada de forma aproximada; las vistas de arquitectura son ilustradas, no mapas 3D. Las ilustraciones editables difieren ligeramente de las completamente amuebladas. La luz nocturna es una capa visual, no un render dinámico 3D.

## Pruebas

```sh
npm install
npm test
# Opcional: PNG generados por el renderizador real.
NIDO_PREVIEWS=/tmp/nido-preview npm test
```
Las dependencias son solo para pruebas y empaquetado de assets; la demo no las necesita. Las pruebas verifican 12 formas, navegación, coordenadas, hashes y renderizado real mediante Canvas nativo de Node, acciones, iluminación y editor. Safari iOS real aún no verificado.

Consultar [INTEGRATION.md](INTEGRATION.md) antes de migrar el motor.

En la rama piloto adicional, consultar [PILOT.md](PILOT.md) para probar la integración voluntaria con la partida real mediante `?paperwood=1`.

## Ampliación Paperwood V5
Abrir [complete.html](complete.html) para ver los tres interiores con cocina, baño, dormitorio y salón, los jardines, las tres muestras editables y el catálogo de 150 objetos originales. Incluye 20 superficies, un lector de planos nativos y pruebas independientes de renderizado. Sigue siendo un paquete artístico y un piloto; leer [FULL_ART.md](FULL_ART.md) para integrar el catálogo completo en la aplicación.
