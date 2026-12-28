# Plan de pruebas

## Automáticas
| Batería | Orden | Último resultado (28-12-2026) |
| --- | --- | --- |
| Motor, guardado, escena, puente y diálogos | `swift test --package-path Packages/GameCore` | 274 de 274 |
| Textos | `python3 scripts/textos.py comprobar` | 1991 claves, 0 problemas |
| Dibujos y manifiesto | `python3 ArtStudio/comprobar.py` | 131 archivos correctos, 150 muebles dibujados |
| Recorrido completo | `recorrido.js` | 0 fallos |
| Condiciones difíciles y ocho hogares | `condiciones.js` | 0 fallos |
| Disposición | `disposicion.js` | 0 problemas en 320×568, 375×667, 390×844, 402×874, 440×956, 844×390 y 820×1180 |
| Caminos y colisiones | `caminos.js` | todos los hogares, 0 colisiones |
| Editor de la casa | `decorar.js` | 0 fallos |
| Vecinos | `vecinos.js` | 0 fallos |
| Salidas: bosque, playa y mercado | `salidas.js` | 0 fallos en las tres |
| Pesca, coro y cocina | `activos.js` | 0 fallos en los tres |
| Baño y dientes | `aseo.js` | 0 fallos |
| Cacas, limpieza y física | `cacas.js` | 0 fallos |
| Huerto con el dedo | `faenas.js` | 0 fallos |
| Presentación | `intro.js` | 0 fallos |
| Estaciones y tiempo | `tiempo.js` | 0 fallos |
| Hallazgos, misiones, ficha, guía, costumbres, habilidades, clínica, muerte | un archivo por cada una | 0 fallos |
| Bosque de memoria, Jardín de colores, Latidos | `juegos.js`, `jardin.js`, `latidos.js` | 0 fallos |
| Regresiones, pantalla de iPhone, medida, estreno | un archivo por cada una | 0 fallos |

Las de navegador se han ejecutado en Chromium con tamaño y tacto de iPhone. Cómo lanzarlas: [`scripts/navegador/README.md`](../scripts/navegador/README.md).

## Sin verificar
Exige un iPhone de verdad:
- [ ] Fluidez y calor tras 10 minutos (Ajustes → Mostrar rendimiento).
- [ ] Icono en la pantalla de inicio, márgenes con la isla dinámica y arranque sin conexión.
- [ ] Teclado al escribir los nombres: que no tape el campo.
- [ ] Sonido con el interruptor de silencio, y vibración.
- [ ] Volver tras una noche cerrada: resumen de ausencia correcto.
- [ ] Exportar una copia en Safari e importarla desde el icono.

## Al integrar arte nuevo
Repetir caminos, disposición y recorrido con los recursos reales, y luego la lista de iPhone.
