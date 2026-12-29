# NIDO · Comercios y hogares / Paperwood V5

Dirección artística original para los cinco comercios y los dieciséis hogares de vecinos ya definidos en NIDO. Cada localización es una ilustración individual de 1122 × 1402 px, WebP opaco, con la misma orientación vertical y lenguaje visual que los fondos de `ArtDirectionV4/assets/`: lápiz marrón, acuarela, papel con grano, madera y piedra pintadas y una cámara 2.5D de corte abierto.

No se añaden negocios, personajes ni reglas económicas. Las localizaciones, los IDs, los propietarios, sus biomas y el número de ofertas de cada tienda proceden de las definiciones existentes en `Packages/GameCore/Sources/GameCore/Resources/cozy.json` y `balance.json`. Las casas se inspiran en sus gustos y mobiliario soñado. Níspero vive en Mistwood y trabaja en Snowlantern, como ya establece el juego.

## Comercios (5)

| Localización | Vecino | Bioma | Ofertas |
|---|---|---|---:|
| `shop.general` · El desván de Coral | Coral | pearlcove | 7 |
| `shop.cafe` · Café de Moka | Moka | amberwood | 4 |
| `shop.nursery` · Invernadero de Trufa | Trufa | mistwood | 5 |
| `shop.workshop` · Taller Níspero | Níspero | snowlantern | 6 |
| `shop.bazaar` · Bazar de Media Luna | Astra | starlitgrove | 5 |

Los objetos fijos del local están pintados en el fondo. El suelo principal queda abierto para el stock del día y los visitantes. Los fondos no tienen pintados ni al vendedor ni los productos rotatorios.

## Hogares (16)

Todas las casas tienen su ID `home.<vecino>` y su archivo en `assets/homes/`. Los cinco tenderos tienen una casa distinta de su comercio. Copo, Kiwi, Perla, Brisa, Tinta, Zafiro, Lira, Brote, Ola, Hojarasca y Escarcha reciben sus propios interiores privados, conservando el bioma y la disponibilidad que marca el motor.

## Material de revisión

- [Los cinco comercios con sus vecinos](catalogo_comercios.webp)
- [Hogares — primera mitad](catalogo_hogares_1.webp)
- [Hogares — segunda mitad](catalogo_hogares_2.webp)
- [Ejemplo del stock dinámico real](ejemplo_stock.webp): composición de prueba con los productos iniciales del catálogo existente, no una captura del juego.
- [Calibración de comercios](calibracion_comercios.webp)
- [Calibración de hogares 1](calibracion_hogares_1.webp)
- [Calibración de hogares 2](calibracion_hogares_2.webp)

Las hojas de revisión incluyen los sprites de `ArtDirectionVecinos` como composición visual. Las láminas de fondo entregadas están limpias de personajes, textos de UI y stock rotatorio. Cada casa tiene tratamiento individual. Los originales de los hogares creados como dípticos se separaron y normalizaron al formato común; no son mosaicos en tiempo de juego.

## Integración

- [`localizaciones.json`](localizaciones.json): manifiesto de 21 escenas, archivos, dimensiones, biomas, propietarios, anclajes fijos, áreas de colocación, 27 huecos de stock y escalas orientativas.
- [`INTEGRATION.md`](INTEGRATION.md): instrucciones para el motor 2.5D y el render del catálogo.
- Verificación independiente sin instalar dependencias: `node ArtDirectionComercios/validate.mjs`.

El trabajo consiste en arte, especificaciones y revisión visual. **No se ha cambiado ni ejecutado el motor del juego**. La integración y la escala final deberán verificarse en Safari/iPhone con Claude. No hay máscaras de oclusión separadas; las áreas de colocación conservadoras mantienen al personaje delante de los elementos fijos.

**Regla de dirección de juego (v2):** ni los vecinos, ni los comerciantes, ni la criatura del jugador caminan. Se observan en una pose fija según la actividad y el horario; al volver en otro momento puede haber otra viñeta, pero no se anima el desplazamiento. Los antiguos polígonos `walkable` pasan a `placementArea` y no se usan como red de navegación. Ver `INTEGRATION.md`.
