# Traspaso para Claude: integrar sin convertir el juego en una demo

## 1. Importación segura

La única carpeta nueva es `Render25D/`. La rama de arte parte de V5 para disponer de los atlas en las pruebas; **no hagas merge de toda esa rama sobre tu trabajo**. Trae únicamente la carpeta o el commit del motor, revisa el diff y conserva tu implementación 2D actual y los assets más recientes. No toques GameCore, diálogos, progresión, inventario ni reglas de construcción. No introduzcas datos del banco de pruebas en la app.

Primero identifica el renderer que actualmente dibuja las parcelas y la casa (la captura con los elementos flotantes no corresponde a la última revisión remota publicada, que aún muestra la arquitectura 3D). Usa las posiciones, cámara, tamaños, fases, formas y sprites reales de ese renderer. No reconstruyas el motor de juego.

## 2. Contrato del compositor

```js
import { Render25D, fitArtCamera, bakedOccluder } from '../Render25D/src/index.js';
// Ajustar esta ruta a la ubicación real del módulo importador.

const renderer = new Render25D({
  strict: true, // durante desarrollo: detectar todos los atlas sin metadatos
  onDiagnostic: d => console.warn('[Paperwood 2.5D]', d)
});

// En la única función de render ya existente, tras consumir el snapshot de GameCore.
// canvas de destino tiene width = widthCSS * dpr; lo establece su propietario.
const result = renderer.render(ctx, {
  width: widthCSS, height: heightCSS, dpr,
  camera, // misma transformación para TODOS los recursos
  biome: actualBiome, phase: actualPhase, weather: actualWeather,
  background: { sprite: { image: terrainImage }, box: terrainBox },
  groundMask: { sprite: { image: groundAlphaMask }, box: terrainBox },
  materialAt: (x, z) => sampleAuthoredMaterial(x,z),
  entities: realEntities,
  occluders: realForegroundLayers
});
```

El frame contiene sólo presentación. El compositor no avanza el tiempo ni copia/modifica el estado. `camera.project(x,y,z)` recibe coordenadas nativas y devuelve `{x,y,depth}` en píxeles CSS, con depth mayor cuanto más cerca de la cámara. `camera.groundAt(px,py,y)` es opcional, útil para conectar la proyección inversa al sistema de selección/colocación nativo. Puede adaptarse la proyección ya calibrada con el terreno de Claude; no crees una cámara independiente para los objetos.

### Calibrar las ocho parcelas

1. Localiza tres anclas no colineales del mundo (p. ej. centro de tres elementos de referencia reales) y sus posiciones de píxel exactas en el fondo 2D. Usa `calibratedCamera({points,up,depth})` con un cuarto punto de control. Si el error supera 3 px en la resolución de arte, no lo fuerces: conserva el modelo de proyección actual o una proyección no afín calibrada con ese fondo. Para zoom, paneo y resize, transforma fondo, cámara, capas y máscaras juntos; `fitArtCamera` conserva la relación de aspecto.
2. El fondo base sólo contiene terreno y elementos que no se deben ocultar: no debe tener árboles, arbustos, rocas, puentes o mobiliario interactivo duplicados. Preserva las imágenes originales pero separa las siluetas de aquellos elementos que necesitan profundidad. Exporta capas transparentes con la misma resolución y anclas de mundo. Para una planta pintada ya alineada, `bakedOccluder({id,sprite,rect,artWidth,artHeight,artBox,x,z,depth})` conserva EXACTAMENTE su rectángulo en pantalla y sólo usa la posición de suelo para la oclusión. La máscara alfa de terreno excluye agua, huecos y zonas no receptoras. No uses la imagen opaca del fondo como capa delante de la criatura: borraría todos los sprites.
3. Si una construcción, pared o árbol atraviesa varias celdas, divide sus capas (base, copa, vidriera, muro...) y usa un punto de profundidad por pieza. La ordenación de sprites es 2.5D, no un z-buffer 3D por píxel. Las transparencias de vegetación permiten ver a la criatura a través de los huecos; el picking devuelve el ID visible, no el rectángulo transparente.
4. Si el fondo cambia por estación, clima o fase del día, activa la variante original y aplica los mismos parámetros de luz a los elementos móviles. No tiñas dos veces una imagen que ya contiene el ambiente. Usa `lit:false` en la vegetación pintada y `light:{direction,length,ambient,opacity,softness}` para sincronizar con su luz medida.

### Entidades

Formato (un objeto para cada pieza real visible):

```js
{
  id: instanceID,       // estable, único por instancia; nunca ID aleatorio por frame
  kindId: assetID,      // identificador nativo del catálogo / obra / cultivo, no nombre mostrado
  x: worldX, y: worldY, z: worldZ, groundY: receiverY,
  yaw: nativeYaw, scale: nativeScale,
  sprite: { image, rect: [sx,sy,sw,sh] }, // acepta img del atlas V5; sólo sprite real
  // Opcionales, y recomendables para tus recursos exteriores y animados:
  anchor: [u,v],        // coordenadas normalizadas del punto del suelo en el sprite
  visual: {
    kind: 'solid',      // solid, stone, plant, post, actor, wall, surface, ground, water
    footprint: [widthInWorldUnits, depthInWorldUnits],
    height: visibleHeightInWorldUnits,
    contacts: [[uFoot,vFoot,radiusXFraction,radiusZFraction]]
  },
  material: 'sand',     // si este punto difiere del terreno habitual del bioma
  flip: nativeFlip,
  supportId: nativeHostID,
  interactive: true
}
```

- `visual.contacts` son posiciones respecto del centro de la huella, no coordenadas de imagen; sirven para contacto bajo patas, bases, postes y ruedas. Para objetos de tierra, indica la huella ocupada por la base, no la extensión de copa. Las imágenes de casas/árboles con gran vuelo pueden usar `visual.overhang` o `visual.preserveArtSize` según sus medidas.
- Un sprite con ancla calibrada se coloca exactamente en su punto de suelo. Sin metadato explícito, los muebles se ajustan mediante el borde inferior y la proyección frontal del footprint. Conserva la proporción. No son cuatro vistas artísticas generadas automáticamente: usa el atlas de Claude para cada orientación real. Si sólo existe una vista y su espejo, no inventes la espalda.
- Para un suelo o alfombra con arte **cenital**, `visual.kind:'ground'` + `groundTexture:true` proyecta sus cuatro vértices. Si ya viene ilustrada en perspectiva, no la deformes por segunda vez.
- Un objeto elevado proyecta su sombra con desplazamiento de altura. Las alfombras y el agua no generan sombra de objeto alto. Los objetos de mesa usan `supportId` y contacto sobre la superficie de su host. Las paredes y ventanas usan sus anclas al muro. No añadas un halo circular a un objeto fijado a la pared.
- El tamaño y la dirección reales de las obras, las fases de cultivo y los modelos de exterior deben calibrarse con tus datos de arte. `profileFor(id)` tiene un perfil inicial para los 150 objetos nativos y familias de exterior, pero **los perfiles de exterior son estimaciones visuales**, no medidas de GLB/bitmap de tu versión reciente. Si aparecen IDs nuevos, registra sus dimensiones medidas; `strict:true` impide que queden invisibles en desarrollo. En producción, ante datos corruptos, conserva tu renderer anterior para esa escena y emite diagnóstico; no omitas objetos silenciosamente.
- Para imágenes que mutan sobre el mismo canvas, pasa `sprite.revision` al cambiar su contenido o `sprite.dynamic:true`. No regeneres sombras/alpha de un atlas estático en cada fotograma. La caché puede limpiarse al cambiar de lote mediante `renderer.clearCache()`; llama `dispose()` al destruir la escena.
- `renderer.pick(xCSS,yCSS)` es una ayuda visual; enlaza el ID al sistema existente de acciones. **El motor sigue decidiendo permisos, colisiones y colocación**. No interpretes el resultado del picking como validación de movimiento.

### Interior y criatura

`buildHouseEntities(plan,{art,materialAt})` convierte el plan de casa real usando la rejilla nativa de 0,3 unidades, los giros, elevación y anclas de los soportes del snapshot. La interfaz art.sprite(id,turn) puede envolver el atlas Paperwood mediante `paperwoodArt(openArtInstance)`, o tu cargador real. Llama sólo cuando cambie el plano/estado relevante, no en cada frame. `actorFromFrame(frame,{id,kindId,sprite,visual,scale})` consume las coordenadas x/y/z existentes, sin pedir otro frame al motor. Conserva animaciones, acciones, nacimiento, mascota, navegación, zoom, HUD y guardados.

## 3. Criterios de aceptación antes de activar por defecto

- Cotejar cada uno de los 8 biomas, en el Safari de iPhone, con al menos un objeto móvil delante y detrás de vegetación independiente; la base nunca debe flotar ni deslizarse al girar/pellizcar.
- Revisar como mínimo molino, pozo, faroles, arco, bebedero, espantapájaros, tumbona, plantas, árboles, caminos, rocas y criaturas. Las sombras deben tener la misma dirección e intensidad; comprobar cambios de hora y niebla. No proyectar sombras sobre mar o zonas no receptoras.
- Mover muebles, rotar, comprar, guardar/cargar, desarrollar las obras, cultivar, entrar/salir de casa y probar múltiples tamaños de pantalla. Validar que el WASM, las partidas y los diálogos siguen intactos.
- Comparar capturas del mismo terreno antes y después, inspeccionar a tamaño real; no dar por válido sólo porque cargue. La demo únicamente confirma el compositor, no la estética completa del juego.
- Medir FPS, tiempo de composición, memoria y coste de carga en Safari iOS con la herramienta de rendimiento del proyecto. Si falta margen, limitar DPR, usar `quality:'low'` (menos muestras de sombra/contacto), cachear el fondo y evitar redibujar estáticos; no sustituir el arte por vectores. No afirmar 60 FPS sin medir.
- Activar de forma optativa primero, mantener la ruta anterior como fallback hasta que todo lo anterior esté verificado. Dejar una nota de qué sprites/capas faltan. **No declarar la migración terminada si sólo has aplicado sombras a un fondo plano que todavía contiene vegetación fusionada.**
