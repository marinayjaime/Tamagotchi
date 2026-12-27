# Handoff a Claude — V3 art studies

El alcance funcional de lanzamiento queda reducido a los tres linajes y 12 formas del catálogo de ArtDirectionV3/Scope. El motor WASM ya se probó con las 12 formas; la migración real de partidas queda pendiente en el código de GameCore.

Los 12 estudios de alta resolución existen y se generaron realmente en Blender. Incluyen tres escenarios de habitación únicos y nueve sculpts de evolución separados por ID. Los scripts reproducen el modelo, materiales, cámara y render. La comprobación de Blender abre los seis archivos nativos y verifica 12 raíces de modelo, geometría y materiales. La revisión de Jaime de los dos nuevos neonato/bioma y nueve evoluciones sigue pendiente.

**NO importar estas escenas a la app tal cual.** Los filamentos reales, geometría y materiales procedurales de Cycles no se traducen directamente en material PBR compatible con Three.js. Los recuentos de polígonos nativos son altos (ver sculpt-validation.json). Un downgrade a esferas lisas/recoloreadas tampoco satisface el objetivo visual.

Secuencia de producción recomendada:
1. Congelar la apariencia de los 12 sculpts aprobados. Extraer cada criatura de su .blend, manteniendo escala de catálogo, contacto con suelo, ojos y accesorios.
2. Generar mallas de juego retopologizadas y UV, bake de pigmento, normal y AO desde alto detalle, con ojos húmedos, pelo corto y detalles de aletas/hojas mediante material PBR y, si conviene, tarjetas de pelo de bajo coste. Usar presupuestos de geometría/VRAM justificados por la medición real en iPhone, no por una cifra inventada.
3. Preparar jerarquía, rigs y clips según ArtDirection/docs/ART_BIBLE.md. No cambiar estados y operaciones del motor. Respetar nombres, sockets, eventos y attachments requeridos por el loader existente.
4. Reconstruir cada habitación como GLB optimizado, iluminación real-time o lightmap, colisiones y anclas de interacción; crear jardín/cuidado y variantes ambientales. Probar primero Mistwood + Brumin en web real. Después integrar otras once formas y dos temas de hogar. Mantener el fallback de carga y las partidas del usuario.
5. Validar todas las evoluciones con el ejecutable WASM, transiciones de escena, importaciones, animaciones, interacciones y FPS/estabilidad en Safari iPhone; no marcar READY hasta completar dichos puntos.

No tocar la rama de Claude automáticamente. No sustituir V2 por V3 hasta que estén listas las mallas runtime aprobadas. Los previews estáticos solo permiten juzgar dirección artística; no equivalen a una app jugable.
