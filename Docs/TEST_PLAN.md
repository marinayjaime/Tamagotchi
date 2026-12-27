# Plan de pruebas

## Automáticas
| Batería | Orden | Último resultado (27-12-2026) |
| --- | --- | --- |
| Motor, guardado, escena, puente y diálogos | `swift test --package-path Packages/GameCore` | 162 de 162 |
| Textos | `python3 scripts/textos.py comprobar` | 523 claves, 0 problemas |
| Recorrido completo | `scripts/navegador/recorrido.js` | 0 fallos, 0 errores de consola |
| Clínica | `scripts/navegador/clinica.js` | 0 fallos |
| Costumbres y escenas | `scripts/navegador/costumbres.js` | 0 fallos |
| Bosque de memoria | `scripts/navegador/juegos.js` | 0 fallos, vertical y apaisado |
| Habilidades y talentos | `scripts/navegador/habilidades.js` | 0 fallos |
| Jardín de colores | `scripts/navegador/jardin.js` | 0 fallos |
| Misiones y medallas | `scripts/navegador/misiones.js` | 0 fallos |
| Condiciones difíciles | `scripts/navegador/condiciones.js` | 0 fallos |
| Fallos ya corregidos | `scripts/navegador/regresiones.js` | 0 fallos |
| Disposición | `scripts/navegador/disposicion.js` | 0 problemas en 320×568, 375×667, 390×844, 440×956, 844×390 y 820×1180 |
| Caminos y colisiones | `scripts/navegador/caminos.js` | 33 criaturas en casa y jardín, 0 colisiones |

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
