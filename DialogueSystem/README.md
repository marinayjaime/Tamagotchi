# NIDO — sistema narrativo y diálogos vivos

Paquete independiente para el proyecto iPhone. No modifica GameCore, App/Nido, archivos de Claude, diseños ni la rama principal.

## Contenido real

- 360.000 frases concretas únicas en un corpus de auditoría, generadas a partir de 1.626 núcleos originales + combinaciones por edad/familia.
- 133 intenciones temáticas, 9 edades reales del modelo de GameCore, los 14 arquetipos del juego y las 10 necesidades.
- 12 cuentos originales con estructura de inicio, nudo y dos posibles finales, chistes, adivinanzas con respuestas, conversaciones, sugerencias de acciones y 10 descubrimientos secretos de una sola vez y 1 aniversario recurrente, todos sujetos a hechos.
- Prólogo de 3 escenas antes de crear el huevo. 8 biomas seleccionables, 3 linajes existentes de GameCore, nombre del cuidador opcional y nombre de la criatura. Cada bioma contiene identidad, clima, ambientación, objetos previstos, diálogos propios y capítulos por edad.
- Motor Swift nativo y local: no requiere Internet, IA externa o claves API. Estado persistente separado por criatura; eventos idempotentes, historial de repetición, elecciones con caducidad, RNG estable por mascota.
- Solo menciona recuerdos procedentes del diario real y de hechos explícitos. Las historias ficticias están identificadas como imaginarias.
- Integración de ejemplo preparada para la API de GameCore publicada por Claude. El paquete no crea la interfaz de la app ni renderiza biomas.

## Navegación

- `Sources/NidoDialogue/`: motor, recursos y máquina de estados del prólogo.
- `Integration/`: adaptadores de ejemplo con GameCore.
- `Tools/`: generadores reproducibles y comprobación integral de contenido.
- `Corpus/`: seis archivos gzip de auditoría y manifiesto (no incluir en el binario).
- `Docs/CLAUDE_INTEGRATION.md`: instrucciones concretas para integrar y probar.
- `Tests/`: pruebas XCTest que deben ejecutarse con Swift/Xcode.

## Estado de verificación

El corpus y su esquema se verificaron con Python: 360.000 líneas únicas, integridad de los seis gzip y hashes, recursos narrativos, cobertura y referencias. El entorno de trabajo no tiene Swift ni Xcode; las pruebas XCTest y la compilación del adaptador están pendientes de ejecución en macOS/CI. No confundir código publicado con una versión integrada o instalada en iPhone.
