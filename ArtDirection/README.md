# NIDO — Dirección artística Kawaii 3D (v1)

Paquete artístico independiente de la aplicación. Esta rama no sustituye el motor, la persistencia, la genética ni las reglas escritas por Claude Code. Los modelos son 3D reales, originales y editables mediante los scripts Blender incluidos; **no son dibujos sobre un plano ni sprites de un juego comercial**.

## Qué contiene

- 33 modelos glTF 2.0 binarios, uno por cada `formID` del catálogo de NIDO, con materiales, mallas, jerarquía articulada y 19 clips de animación por criatura (627 clips en total).
- Dos dioramas tridimensionales inéditos: hogar y jardín. Sus muebles, plantas, agua, fuentes, mariposas, nubes y otros elementos tienen geometría propia. Cada escenario incluye un clip ambiental en bucle y anclas de interacción.
- `manifest.json`: IDs, etapas, linajes, predecesores, genética visual, rutas, tamaños, hashes, cantidad de triángulos, clips, duraciones y sockets.
- `previews/`: imágenes de revisión renderizadas a partir de las mallas reales. Son imágenes de los recursos, **no capturas de la app iOS**.
- `viewer.html`: visor 3D experimental de recursos que permite elegir criatura, animación y escenario, orbitar, acercar y probar el gesto de caricia. Usa Three.js mediante CDN para la revisión, no es la aplicación iOS ni una dependencia del motor.
- `src/`: scripts reproducibles de modelado, animación, creación de escenas y validación. El catálogo de formas se ha fijado a la versión que se encontró en la rama de Claude al empezar.
- `docs/ART_BIBLE.md` y `docs/CLAUDE_INTEGRATION.md`: especificaciones visuales y contrato de integración.

## Revisar en el Mac

Desde la raíz del repo, en la rama artística:

```sh
python3 -m http.server 8080
```

Abrir **http://localhost:8080/ArtDirection/viewer.html** en un navegador de escritorio. El visor necesita internet para cargar Three.js, pero los modelos GLB son archivos locales y autónomos. Si no se puede cargar la CDN, abrir los GLB directamente con Blender (importar glTF 2.0) para revisar mallas y clips.

## Regenerar y validar

Blender 4.3.2, Python 3 (no hacen falta paquetes externos).

```sh
blender -b --python ArtDirection/src/build_creatures.py -- --all
blender -b --python ArtDirection/src/build_world.py
python3 ArtDirection/src/compact_glb.py ArtDirection/world/*.glb
blender -b --python ArtDirection/src/build_creatures.py -- --sheet
python3 ArtDirection/src/validate_assets.py
```

Un modelo concreto: `blender -b --python ArtDirection/src/build_creatures.py -- --id brumin`.

## Nivel de acabado y alcance

Son una **primera biblioteca 3D funcional**, creada proceduralmente: mallas suaves, materiales físicos PBR, articulación por nodos de transformación y animaciones keyframeadas. No se han integrado en la aplicación iOS. No son esqueletos riggeados para deformación avanzada de piel ni simulaciones físicas de pelaje/tela. Los fotogramas intermedios se interpolan en el motor; todavía hay que probar transiciones, navegación, interacción con objetos, colisiones y rendimiento en el iPhone real. Los efectos especiales de una metamorfosis entre formas deben coordinarse con el motor, no duplicar la evolución ya existente. Los dioramas son el primer hogar y jardín, no todas las doce regiones del documento maestro. Los renders son pruebas de aspecto, con renderizado CPU y algo de grano; no son el límite de calidad del render final.

Todos los activos visuales son originales de esta tarea; no se han importado personajes, texturas, música ni ilustraciones de un juego comercial. No se ha añadido música. Los scripts de arte están en la misma carpeta para hacer posible cualquier refinamiento posterior.
