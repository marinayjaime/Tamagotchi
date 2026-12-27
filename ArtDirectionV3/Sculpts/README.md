# NIDO V3 — estudios de esculpido y habitaciones

Tres linajes y cuatro formas por linaje (12 en total). Los estudios se han realizado con geometría real de Blender, materiales procedurales y pelo/textiles geométricos. Son fuentes editables de alta resolución artística; no son los activos de ejecución del juego, ni reemplazan automáticamente Cozy V2. La aprobación de Jaime permite avanzar con el diseño de los otros dos linajes a partir del piloto Brumin.

## Tres habitaciones
- **Mistwood / Brumin:** refugio de raíz, ventana a bosque, alfombra tejida, ropa de cama, lanternas y hojas vivas.
- **Pearlcove / Nacarín:** gruta de piedra caliza con vista al mar, cuna de concha estriada, corales, elementos de perla y alfombra con motivo de vieira.
- **Starlitgrove / Lucín:** observatorio crepuscular, arco de vidrio abierto y tracería de latón, telescopio, armilar, lámparas estrella y tejido de luna.

## Nueve estudios de evolución
Los cuatro niveles de cada linaje mantienen su identidad sin ser recolores: las formas posteriores cambian la proporción cabeza/cuerpo, postura, apéndices y marcas.
| ID | Morfología |
|---|---|
| hojuelo | orejas de hoja alargadas, brote nuevo, cola de hoja |
| helechin | penachos de frondas de helecho, collar vegetal, cola de frondas |
| brumel | postura adulta más erguida, orejas de penacho, melena y cola de pompón |
| burbujel | pecas acuáticas, aletas mayores y cola de cintas |
| espumela | cresta de pétalos nacarados, collar de espuma y abanico caudal |
| nacaro | silueta más alta, cresta lavanda, abanico y bigotes sensoriales |
| chispin | antenas luminosas, alas más largas, marcas estelares y cola de cometa |
| cometin | antenas curvas, ala en capas y cola estelar más desarrollada |
| luminza | morfología adulta, doble ala, collar lunar y cola de constelación curvada |

## Reproducción
Desde ArtDirectionV3/Sculpts, con Blender 4.3:
```sh
blender -b -t 8 --python build_pilot_v3b.py
blender -b -t 4 --python build_lineage_pilot.py -- water
blender -b -t 4 --python build_lineage_pilot.py -- star
blender -b -t 3 --python build_evolution_studies.py -- brumal
blender -b -t 3 --python build_evolution_studies.py -- nacar
blender -b -t 3 --python build_evolution_studies.py -- lucero
```
Genera archivos BLEND y PNG junto a los scripts. Los estudios de evolución contienen las tres formas posteriores del linaje como raíces editables separadas; cada raíz identifica el ID y tier correctos del catálogo. No utilizar estos archivos de estudio en la app web.

## Bloqueos de producción
Faltan optimización de geometría, materiales y texturas PBR exportables, animaciones/rigs, sockets, colisiones y anclas de interacción, GLB por ID/bioma/estancia, estados día/noche, jardines y espacios de cuidado, y pruebas de rendimiento en iPhone/Safari. La migración de guardados del catálogo de 33 a 12 formas sigue pendiente en la rama de Claude. El estudio escultórico no es una entrega de app terminada.
