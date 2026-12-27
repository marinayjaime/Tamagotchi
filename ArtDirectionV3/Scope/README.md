# NIDO — alcance de lanzamiento V3: tres linajes

Decisión de Jaime: solo tres criaturas iniciales, cada una con todas sus evoluciones. Se retiran las bifurcaciones y formas especiales del lanzamiento, no la progresión. El catálogo inicial de 33 formas queda archivado en la historia de Git.

| Linaje (ID) | Neonatal | Infantil | Juvenil | Adulta |
|---|---|---|---|---|
| Bosque (brumal) | brumin | hojuelo | helechin | brumel |
| Agua (nacar) | nacarin | burbujel | espumela | nacaro |
| Estelar (lucero) | lucin | chispin | cometin | luminza |

3 huevos seleccionables, 12 formas diferentes, 9 transiciones de forma. No se suprimen las etapas huevo, recién nacido, bebé, niño, juvenil, adolescente, joven adulto, adulto y veterano. Las etapas intermedias conservan la forma de su tier, sin alterar los relojes existentes ni la duración de la crianza. No eliminar personalidades, necesidades, recuerdos, diálogos, genética visual, vínculos, eventos ni sistemas de cuidado. Las decisiones de cuidado siguen influyendo en la vida de la criatura, aunque ya no determinan una rama visual alternativa. Mantener todos los biomas funcionales existentes: no son linajes adicionales.

## Qué está listo
- forms.json: copia reducida del catálogo real GameCore, formato y datos de cada forma conservados, un único padre por evolución y ninguna condición nueva.
- migration-map.json: correspondencia exhaustiva de los 33 IDs originales a las 12 formas activas; las tres especiales se resuelven por el linaje real de la partida. Los 12 IDs canónicos no cambian.
- build-catalog.mjs: generador reproducible desde el catálogo original de 33 formas.
- test-evolutions.mjs: prueba de integración con el motor WASM real y el archivo de balance del commit base.
- evolution-test-results.json: resultado de las tres partidas nuevas, cada una recorrió los cuatro IDs previstos y conservó cuatro registros de evolución.

## Integración a cargo de Claude (no ejecutada en su rama)

1. Antes de reemplazar Packages/GameCore/Sources/GameCore/Resources/forms.json, implementar una migración de partidas en GameCore. Verificar checksum original usando el codec real **antes** de migrar, sustituir solo el formID activo por el ID del mapa si es retirado y validar la partida contra el catálogo nuevo después. Marcar revisión de catálogo/versión de guardado de manera idempotente. Huevos (formID nulo) y formas canónicas quedan tal como están. Si el linaje de una forma especial no es válido, no elegir uno arbitrariamente: recuperar mediante el procedimiento real de partida inválida. Nunca escribir a mano el JSON de guardado ni alterar el checksum sin el codec.
2. Conservar archivo original, backups, import/export, edad, etapa, XP, nombre, identidad, recuerdos, historial de evolución, diario y logros. El identificador histórico que ya no existe en el catálogo puede conservarse con una tabla de metadatos de legado para presentarlo; no crear un evento de evolución falso por la migración ni cambiar retroactivamente los recuerdos. Comprobar si SaveValidator valida referencias históricas y permitir IDs históricos válidos sin reactivar sus modelos.
3. Reemplazar catálogo activo por forms.json y ajustar índices, colecciones, onboarding, asset requests, textos que sugieran ramificación y las pruebas que asumían 33 formas o evoluciones especiales. Mantener tres huevos. No borrar recursos históricos del repositorio por este cambio. Recompilar WASM si se modifica lógica Swift y actualizar la caché web de acuerdo con su estrategia.
4. Pruebas necesarias: partidas nuevas (los tres linajes y todas las etapas), los 21 IDs retirados (tres linajes para cada especial), las 12 formas conservadas, huevos, guardado/recarga, backup/import/export, checksum dañado, recuperación, migración repetida, persistencia de memoria y ausencia de evolución duplicada, modelos correctos al cambiar habitación o importar (sin pérdidas). Ejecutar suite existente y prueba Safari en iPhone.
5. No integrar Cozy V2 ni sustituir sus modelos por los de V3 automáticamente. El usuario rechazó el aspecto artificial de V2. La dirección visual V3 empieza con **un solo piloto Brumin + Mistwood (habitación)** y requiere aprobación humana expresa antes de desarrollar las restantes 11 formas o habitaciones. No relajar calidad ni usar silenciosamente un modelo provisional como arte final. El piloto Blender de alta complejidad es una escena editable de referencia de producción, no aún un GLB animado optimizado para Safari. Después de aprobar: retopología, texturas PBR, rigs, clips, integración con los puntos de interacción del motor, pruebas de calidad y rendimiento móvil. Aún no se ha aprobado ni publicado una entrega de arte V3 completa.

## Reproducir
Desde raíz del repositorio:
```sh
node ArtDirectionV3/Scope/build-catalog.mjs
node ArtDirectionV3/Scope/test-evolutions.mjs
```
El generador requiere el catálogo de origen de 33 formas; después de integrar el catálogo activo reducido, pasar la ruta de una copia archivada del original como primer argumento. Para probar con el WASM y balance de otro checkout, se admiten NIDO_ENGINE y NIDO_BALANCE. No es una prueba de Safari ni de migración de partidas ya existentes.
