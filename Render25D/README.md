# NIDO · motor de integración 2.5D (v1.0)

**Estado:** módulo independiente ejecutable y verificado, listo para adaptar a la rama actual del juego. No está activado en producción. No contiene una nueva versión de GameCore ni reemplaza las ilustraciones de Claude.

El problema que resuelve es que el suelo, las plantas, los muebles y la criatura se dibujaban como contextos visuales independientes. Este compositor compone todos los sprites usando una única proyección y un único entorno de luz. El punto de apoyo se calcula a partir de las coordenadas del mundo, no de la posición arbitraria del rectángulo de la textura.

## Cobertura

- Los ocho biomas nativos: mistwood, dewmeadow, pearlcove, starlitgrove, cloudisles, amberwood, snowlantern y crystaloasis.
- Los **150 IDs** de mobiliario de la revisión nativa `757e14591937ee63d24f5b47b16f29ec79925dc0` y los atlas originales Paperwood V5. Medidas, slots y anclas de apoyo derivadas del catálogo. Los precios, inventario, reglas de colocación y colisiones siguen exclusivamente en GameCore.
- Perfiles visuales iniciales para las 13 obras del jardín (incluidas las cuatro fases de construcción), 16 cultivos, elementos naturales, herramientas y criaturas; dimensiones exteriores aún estimadas hasta que Claude las mida en sus sprites actuales. Cualquier otro recurso se admite con metadatos visuales explícitos; el modo estricto detecta IDs sin medidas en vez de sustituirlos por una figura.
- Distintos materiales receptores: arena, arcilla, musgo, césped, hojarasca, nieve, nube, cristal, madera, baldosa y agua.
- Sombras a partir de la silueta alfa real de cada imagen; dirección, longitud e intensidad compartidas según hora y tiempo. Parches de contacto, compresión y marcas discretas específicas del material, contacto de patas/postes, sombras en superficie para elementos apoyados. Las sombras no son manchas pintadas sobre toda la pantalla.
- Escala según la proyección y el footprint, sin deformar la relación de aspecto. Orden estable por profundidad, anclas de host para sobremesa, máscaras alfa separadas para vegetación pintada y picking por alfa.
- El motor no requiere Three.js, WASM, dependencias de navegador, red ni un segundo requestAnimationFrame. Los tests sí usan Canvas nativo de Node. Caché LRU limitada a 256 elementos/24 MiB de datos preparados (estimación, no mide toda la memoria del navegador). Los atlas de arte y los canvas de salida tienen su propio coste.

## Comparativa de prueba

![Antes y después con sprites originales](demo/preview-pearlcove.webp)

## Probar

Desde la raíz de la rama:

```sh
python3 -m http.server 8765
```

Entrar en `http://localhost:8765/Render25D/demo/`. Los dos canvas comparten posiciones, escalas y sprites originales. El terreno de calibración es deliberadamente sencillo; no es una imagen del juego integrado. El selector aplica las ocho respuestas de material/luz, cuatro fases y seis tipos de tiempo. No altera ninguna partida.

```sh
cd Render25D
npm install
npm test
node tests/catalog-art.mjs
node tests/art-preview.mjs /tmp/nido-25d-previews
```

Los dos últimos scripts utilizan los diez atlas de `../ArtDirectionV4/assets/full/`, que existen en la rama base V5; no duplicarlos en la aplicación.

## Verificación

- 11 pruebas unitarias y de renderizado real mediante Canvas nativo: calibración e inversa, perfiles, 1.200 combinaciones sintéticas, recorte de sombras, cambio de dirección, materiales, oclusión/picking, soportes, rotación, límites de memoria e inmutabilidad.
- 1.200 combinaciones adicionales con los **150 sprites reales × 8 biomas**, 80 fotogramas, integridad SHA-256 de los diez atlas.
- 8 comparativas antes/después, con sprites reales.
- No se ha ejecutado Safari/iPhone ni el WASM integrado. No se ha tenido acceso a los archivos 2D recientes que aún no figuran en la rama remota de Claude. El ajuste visual de cada sprite exterior y la separación de las capas de fondo deben verificarse sobre esa versión.

Leer [INTEGRATION.md](INTEGRATION.md) antes de activar el compositor.
