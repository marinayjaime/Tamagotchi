# Plan de pruebas

## Automáticas
| Batería | Orden | Último resultado (28-12-2026) |
| --- | --- | --- |
| Motor, guardado, escena, puente y diálogos | `swift test --package-path Packages/GameCore` | 294 de 294 |
| Textos | `python3 scripts/textos.py comprobar` | 2202 claves, 0 problemas |
| Dibujos y manifiesto | `python3 ArtStudio/comprobar.py` | 149 archivos correctos, 150 muebles dibujados |
| La llegada entera | `llegada.js` | 0 fallos en las tres casas |
| Cerrar en cada paso de la llegada | `reanudar.js` | 0 fallos |
| Todos los sitios y menús a los 12 días; botones que se pisan, se salen o son pequeños | `vuelta.js` | 0 fallos en 390×844 y 320×568 |
| Traer una partida anterior | `antigua.js` | 0 fallos; la original, idéntica byte a byte |
| Motor 2.5D | `npm install && npm test` en una copia de `Render25D` | 11 de 11 |
| Ausencias en el motor publicado | a mano | 1 día 74 ms, 30 días 0,8 s, 90 días 1,5 s (Chromium de escritorio) |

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
Repetir `llegada.js` y `vuelta.js` con los recursos reales, y luego la lista de iPhone.
