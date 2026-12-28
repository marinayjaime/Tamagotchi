# Handoff a Claude · Paperwood V4

## Objetivo y límites
Migrar la presentación 3D existente a una presentación 2D original y coherente con este paquete, preservando la narrativa, simulación de necesidades, inventario, ciclos, diálogos, progresión, eventos y funciones desarrolladas. El código aquí se aísla a propósito en ArtDirectionV4. No mezclar los medidores demo con GameCore. No tocar las partidas existentes ni reducir biomas por la ausencia de ilustraciones V4.

### Identidad visual
- Perspectiva tres cuartos fija y escenarios ilustrados con siluetas claras, sombreado suave y contornos de tinta pardos.
- Paleta: crema paper #f4e7c7, tinta #513f31, musgo #80915d, madera #c7a375, agua #8eb9b6, noche ciruela/azul apagado.
- Personajes originales integrados en el mismo medio gráfico. No volver a esfera de plástico, un fondo vacío, o tarjetas superpuestas en exceso.
- Texturas raster originales; los SVG/Canvas del código son iconos y señales, no sustitutos de la ilustración.
- Las tres familias canónicas son Brumal (brumin, hojuelo, helechin, brumel), Nácar (nacarin, burbujel, espumela, nacaro) y Lucero (lucin, chispin, cometin, luminza). Las cuatro edades tienen sprites distintos. Los alias de formas previas son **solo visuales**, no cambios destructivos de partida.

### Integración progresiva
1. Probar index.html por servidor local y revisar escenarios/12 formas con selector. Mantener `Web/` actual intacto durante evaluación.
2. En la aplicación real, crear una opción de renderizado 2D detrás de feature flag, con canvas independiente. Reutilizar acciones y modales existentes, aplicar style.css como punto de partida (acotar sus selectores bajo raíz de V4, no importar globalmente).
3. El motor actual usa Three/GLB en Web/js/stage.js y carga/registración de modelos en app.js/art.js. Antes de retirar Stage, inventariar callbacks de cámara/proyección, actor, animaciones, transiciones, exterior, objetos, registro de formas y editor. Mantener su ruta 3D mientras se completan estas equivalencias.
4. Implementar glue de app: pasar el estado autoritativo normalizado, y reenviar el mismo frame de motor ya calculado. El adaptador **nunca** llama engine.frame, poll, guarda estado o cambia la cronología. Ejemplo (los nombres state y clipNames representan valores existentes, no una nueva API del motor):

```js
import {createArtAdapter} from '../ArtDirectionV4/src/engine-adapter.js';
const art = createArtAdapter(canvas, {clipNames, onIntent: forwardIntent});
const result = await art.apply({biome, formID, lineage, phase, visible});
if (!result.ok) keepExistingRenderer(result);
// En el único bucle del motor existente:
art.frame(existingFrame);
// ForwardIntent conecta los eventos type: ground/pet/prop con acciones existentes.
```

El paquete reconoce solo mistwood, pearlcove y starlitgrove. Para un mundo sin arte, no cambiar identidad: mantener render anterior y marcar pendiente. frame usa índices de puente 1 visibilidad, 2/3/4 posición x/y/z, 5 yaw, 6 escala, 7 clip y 8 tiempo. Confirmar estos índices al integrar, y usar tabla de clips real. Revisar movimiento y calibración antes de conectar tap a comando motor.

### Casa editable de producción
`src/furniture.js` define 12 tipos gráficos independientes y anclas de suelo en [0..1]. `PainterStage.setScene(biome,{editable:true,furniture:[{id,type,pos:[u,v]}]})`. El orden depende de la profundidad y la alfombra se pinta al fondo. `addFurniture`, `moveFurniture`, `removeFurniture` en la DEMO son operaciones gráficas de la memoria local. No persistir estas de forma paralela. Adaptar los IDs de catálogo y x/z/turn/lift/host/spot del plan real de casa mediante la API existente; la perspectiva/calibración no sustituye esa API ni las reglas de colisión, cuadrícula, altura y rotación. Dibujar los elementos a partir del snapshot real. Proteger los objetos no cubiertos por el nuevo catálogo con fallback explícito.

### Calibración
Cada escenario tiene polígonos y puntos de acción normalizados en scenes.js. geometry.js permite convertir entre mundo, plano de arte y pantalla, y generar rutas dentro de la forma del suelo. La calibración afín por escena no representa puertas y escaleras del motor 3D; ajustar con puntos reales. Hacer pruebas en móvil real de cada hogar, editor, caminar, pinch/zoom y modal. Las posiciones de muebles pueden requerir rebalanceo. Añadir máscaras de oclusión, obstáculos y orientaciones específicas antes de quitar el render anterior.

### Criterio de aceptación de integración
- 12 sprites cargados y preservación de formas/partidas heredadas.
- Guardar/cargar y evolucionar con el mismo GameCore.
- Acciones, diálogos, editor, colocación, inventario, navegación y exteriores sin regresión.
- Revisión de iPhone Safari en vertical, escalado/carga y estados de día/noche.
- Completar arte faltante de biomas, exteriores y objetos; no confundir esta demo con el juego final.
