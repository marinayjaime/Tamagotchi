# Piloto integrado · activación voluntaria

Esta rama adicional incorpora la demostración Paperwood al juego existente **como vista experimental de la partida real**, sin usar el estado de prueba de index.html.

## Probar
Desde la raíz del repositorio (no desde Web/), servir todo el árbol:
```sh
python3 -m http.server 8765
```
Abrir http://localhost:8765/Web/?paperwood=1 en un navegador de prueba, preferiblemente en un perfil aparte. Es la aplicación real: las acciones y el guardado siguen perteneciendo a GameCore. Sin el parámetro `paperwood=1` se ejecuta la presentación 3D existente. La URL depende de que el motor WASM y los recursos de la rama base estén presentes y que el servidor sirva también ArtDirectionV4/. Si ya hay un service worker registrado de otra compilación, usar otro puerto/perfil para evitar caché obsoleta.

El piloto no crea, convierte ni altera partidas por sí mismo; no elimina GLB ni recursos del motor. El único owner de engine.frame sigue siendo Stage.tick. La capa 2D usa posición, clip, tiempo, escala y fase existentes. Las caricias se encaminan a los gestos y comandos reales. CSS de papel se aplica únicamente mientras el canvas 2D está visible.

## Qué muestras y qué no

- La vista ilustrada activa se limita a criatura nacida, en su hogar, cuando escena, forma, clip, coordenadas y modo son compatibles.
- Huevos, otras localizaciones, visita/huerto, decoración real, limpieza, aseo, minijuegos, cinemáticas, previews, zonas enfocadas, estado oculto y clips no adaptados permanecen en 3D. Los fallos de carga también mantienen el 3D.
- La casa ilustrada fija no es un reflejo exacto de una casa amueblada por el jugador. Mientras se muestra esta vista quedan ocultos los marcadores de cultivo, que se recuperan al entrar en la vista 3D. Los muebles reales, catálogo, editor, fotos y reglas no se modifican. Para salir del piloto, quitar el parámetro de la URL; no se guarda ninguna preferencia.
- La cámara y el dibujo 2D no son modelos 3D; el pellizco amplía, el arrastre desplaza y la rotación fija es intencionada. El 3D sigue calculándose/dibujándose detrás de la capa para conservar el comportamiento antiguo. Aún no representa una optimización de rendimiento.
- La fase real dawn usa el tono de dusk provisionalmente. No se muestran variantes de genoma ni todos los estados faciales.
- Queda mapear visualmente los aproximadamente 150 elementos del catálogo real, exteriores, tareas, huevo y variantes. El modo no debe convertirse en presentación por defecto hasta haber completado y probado esa migración.
- Los 12 sprites y los 3 refugios son originales. La previsualización independiente sigue estando disponible en ArtDirectionV4/index.html.

## Validación efectuada
`cd ArtDirectionV4 && npm install && npm test`: 6 pruebas del arte y 2 del enlace piloto (filtrado, reenvío del frame exacto, selección, fallback y restauración de métodos). Pruebas de módulos y del dibujo real en Node/Canvas. No se ha ejecutado la aplicación WASM completa ni Safari/iPhone real en esta sesión; Claude debe comprobarlos antes de merge/deploy.

## Cambios mínimos para Claude
- Web/js/stage.js: callback de presentación tras render nativo con su frame autoritativo, y señal nula para modos especiales.
- Web/js/app.js: carga dinámica opcional, snapshot de requisitos y bloqueo de marcas de jardín sobre la ilustración.
- Web/js/paperwood.js: puente con detección y fallback.
- Web/paperwood.css: estilos acotados al estado activo.
- ArtDirectionV4/src: modo manual de PainterStage para no iniciar un segundo bucle.
