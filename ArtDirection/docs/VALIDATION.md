# Validación realizada

- Los modelos GLB son binarios glTF 2.0 y sus buffers, bufferViews, accessors, índices de nodos, valores finitos, quaternions y canales de animación se comprobaban con `src/validate_assets.py`.
- 33 de 33 identificadores del catálogo presentes; 19 clips distintos por modelo; 627 clips de criatura; 2 escenarios con AmbientLoop.
- Todos los loops declarados superaron la comprobación de endpoints dentro de tolerancia. Esta es validación numérica, no una valoración de la calidad cinematográfica de cada transición.
- Los dos escenarios fueron optimizados sin pérdida mediante deduplicación de bufferViews, sin compresión que requiera un decodificador adicional.
- Rango de triángulos por compañero: 24.952–47.440. Casa: 62.508; jardín: 107.900. Los modelos y mundos no deben renderizarse todos simultáneamente.
- Importación real en Blender 4.3.2 probada: Brumin y Coralin, los 19 nombres de pista presentes en cada uno; home_diorama y garden_diorama, AmbientLoop presente.
- Renders de revisión calculados con las mallas reales. No se ha probado la integración en Swift/SpriteKit, la conversión a USDZ, la reproducción en RealityKit/SceneKit, el visor web en un navegador real ni el rendimiento de iPhone. Es tarea del siguiente hito de integración.
