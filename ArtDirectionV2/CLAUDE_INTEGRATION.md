# Cozy V2 — contrato de integración para NIDO (Safari)

**Rama:** `art/nido-cozy-production-v2`. La carpeta es autónoma. No se toca la rama de Claude, GameCore, el sistema narrativo, WASM, guardados ni las ilustraciones existentes.
**Esperar a `READY.json` con `status: ready` en la rama remota.** El estado indica que los assets han superado la validación para integrarlos, no que la app publicada ya haya sido probada en iPhone ni que la calidad artística haya sido aprobada en el dispositivo.

## Archivos

- `manifest.json`: esquema del cargador existente `Web/js/art.js`. Contiene 33 formas por `formID`, ocho hogares, ocho jardines, ocho espacios de cuidados (cocina y baño), el huevo y dos alias de fallback `home`/`garden` al Bosque de la Bruma. Los alias no duplican el binario.
- `models/*.glb`: formas completas, posiciones +Y arriba / +Z cara, mallas 3D con materiales y texturas UV empaquetadas, 6 sockets y 23 clips por forma. No son PNG ni maquetas 2D.
- `world/*.glb`: 24 escenas geométricas con un bucle ambiental, ventana/horizonte en 3D, equipo de cuidado, anclas. Los espacios `care_<bioma>` son escenarios útiles pero aún no corresponden a un StagePlace del motor actual.
- `props/egg.glb`: Idle, Warm, Wiggle, Hatch; cáscara superior/inferior y núcleo visible al abrirse.
- `ui/cozy.css`: hoja adicional con reglas acotadas a `html[data-art="cozy-v2"]`. No contiene lógica ni sustituye el HTML.
- `ui/weather.js` y `ui/coat-tint.js`: componentes visuales, no alteran reglas.
- `previews/`: imágenes renderizadas de los GLB. Son material para el selector de mundo y revisión visual, no fondos estáticos del juego.
- `src/`: fuente Blender y pruebas reproducibles.

## Integración segura

1. Ejecuta `git fetch origin art/nido-cozy-production-v2`. Desde tu rama activa conserva tu trabajo e incorpora **solo** `ArtDirectionV2/` de esa rama (p. ej. copia/checkout selectivo después de guardar tu trabajo). No hagas reset, force push, ni sobrescribas GameCore.
2. El cargador existente ya busca primero `../ArtDirectionV2/manifest.json` como paquete optional `cozy-v2`. Una vez incorporado, ninguna forma ni bioma debe caer al V1. Comprueba los IDs de catálogo en tu HEAD más reciente.
3. Incluye la hoja adicional después de Web/style.css, con `<link rel="stylesheet" href="../ArtDirectionV2/ui/cozy.css">`. Activa `document.documentElement.dataset.art='cozy-v2'` solo si el catálogo indica que se ha cargado `cozy-v2`. Respeta los botones, traducciones y accesibilidad actuales.
4. Escenas: `home_<id>` y `garden_<id>` resuelven sin adaptar reglas del motor. Resuelve `care_<id>` solo si el modo de escena y el selector existen de verdad; de lo contrario deja estos assets disponibles para la siguiente versión. Usa las anclas existentes; `anchor_bath`, `anchor_toilet`, `anchor_kitchen`, `anchor_lamp` son adicionales, no implican acciones nuevas. Verifica rutas de caminar y alturas de cama con el director real.
5. Texturas: respeta `material.map`, `normalMap`, colores por vértice, roughness y emisión del GLB; no sustituyas por plástico/fieltro V1. Los materiales `CoatComposite`, `CoatPaw`, `CoatToe`, `CoatSoft` tienen pigmento original. Para aplicar genética sin borrar el degradado de la cara, usa `tintCoat(THREE, material, individualSRGB, referenceSRGB)` con el color individual y el color del catálogo base en sRGB (no aplicar el tinte absoluto anterior a Coat*). Los materiales Accent/Inner/Detail conservan los roles tradicionales. Si no puedes calcular la referencia, conserva el color original y documenta la limitación; no inventes genética.
6. 19 clips mantienen sus nombres y contrato de PetClip. `Birth`, `Talk`, `Sit`, `LookAround` son extra; deben enlazarse a la capa de presentación (todavía no se amplió PetClip). Usa el clip real y el último frame correcto; fallback Idle. Para el nacimiento, anima el huevo en la cama con `Warm` al dar calor, `Wiggle` en anticipación y `Hatch` una sola vez cuando el motor confirme su eclosión. La criatura puede usar `Birth` al entrar. No adelantes eventos ni alteres la duración real de la incubación. El huevo incluye clips reales, no solo una malla.
7. Ambiente: `AmbientLoop` ya se reproduce con el mixer existente. El fondo tras la ventana es una escena 3D; la iluminación de día/noche debe seguir al director, y las lámparas al estado real. Configura `createCozyWeather(THREE, scene, { reducedMotion, maxParticles: 100 })` solo con datos de clima reales del juego (si no existen, mantén clear o un efecto decorativo explícitamente no meteorológico); actualiza con dt y desactívalo en background. La vista no modifica necesidades, tiempo, premios ni memoria.
8. En `ArtDirectionV2/preview.html` puedes explorar todos los recursos en el checkout integrado. No uses las imágenes de previews como fondo del escenario ni como sustituto del GLB.
9. Carga bajo demanda: el conjunto contiene aproximadamente 104 MB en binarios GLB. El hogar activo mínimo ronda 2,5–4,5 MB y la criatura 0,9–1,5 MB; no descargues todos en el arranque. Solo cachea el mundo/forma activos y el huevo; la descarga offline completa debe ser explícita y comprobar cuota. Conserva versionado de hashes, libera recursos de escena previa y valida memoria real.
10. Si el host concreto rechaza la extensión GLB, usa `src/convert_for_host.py` para escribir una copia con glTF autocontenido en un directorio de distribución. El lector `Web/js/models.js` ya entiende ambos formatos. No conviertas mediante scripts opacos ni edites los modelos manualmente.

## Pruebas ejecutadas

- `python3 ArtDirectionV2/src/validate.py`: 33 formas × 23 clips, 24 escenarios reales, huevo con 4 clips, UV y mapas embebidos, hashes, anclas y curvas.
- `node ArtDirectionV2/src/test-web-contract.mjs`: ejecuta WASM real del checkout de Claude (commit bf40bee) y GLTFLoader de Three.js. 49 casos aceptados por WASM (33 criaturas + 16 home/garden) y 58 lecturas de GLTFLoader. Node usa comprobación de cabeceras PNG en vez de decodificador GPU. No certifica rendimiento Safari.
- `node ArtDirectionV2/src/test-web-contract.mjs` repetido también con WASM y balance de la rama Claude en `f59e1230435bd5f3feb28aca051abb79a91a9f63`: los 49 casos de motor y 58 lecturas Three.js pasan igualmente.
- `node ArtDirectionV2/src/test-art-loading.mjs`: el catálogo real selecciona Cozy V2 para las 33 formas, los 24 escenarios, los 2 alias y el huevo; coinciden los bytes y los SHA-256. Los 85 archivos originales recuperados coinciden por SHA Git y tamaño con el checkpoint remoto `56025fd2ed3af275697b2fce1647f0652b86b140`.
- Sintaxis de los módulos del visor y UI e importaciones del visor comprobadas. La prueba visual de navegador no pudo ejecutarse por falta de un binario Chromium funcional en el entorno.
- Blender: renders reales del pack, no conceptos.
- Pendiente en tu rama: Playwright/Safari/iPhone, probar todos los biomas, paso de prologue → huevo → nacimiento → alimentación, descanso, jardín, evolución y cambio de escena. Verificar raycast, colisiones y cámara, 320/390 px, Reduce Motion, modo noche, memoria offline y FPS (no declararlos sin medir).

## Importante: calidad

El concepto PNG es una meta artística. Estos assets constituyen una primera producción 3D de tiempo real, con escultura paramétrica, mapas procedurales y animación de nodos articulados, optimizada para navegador. No son el render cinematográfico ni una simulación de pelo individual. La aceptación artística final requiere ver el resultado en el videojuego; la rama no promete una equivalencia píxel a píxel. Mantén un fallback V1 solo para casos de error y reporta errores de carga en vez de ocultarlos.

La rama publicada es un paquete de arte listo para integrar cuando READY lo indique, no una versión de aplicación desplegada. Claude sigue siendo responsable de las mecánicas, cámara dinámica, transiciones, UI real, navegación, comportamiento y pruebas finales del juego.
