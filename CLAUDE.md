# NIDO: guía breve para quien programa

- App web para Safari. El motor es Swift (`Packages/GameCore`) compilado a WebAssembly; `Web/` solo dibuja y transporta.
- Reparto: la dirección artística es de Codex (Paperwood V5, carpeta `ArtDirectionV4/`, commit `e9cf82f`) y también los diálogos (`DialogueSystem`). Aquí se integra; no se escriben diálogos.
- Todo se ve como papel ilustrado en 2D. Nada de modelos 3D, ni brillos, ni mezclar las dos estéticas: three.js solo coloca láminas y recortes con cámara fija.
- Las reglas y los números viven en Swift y en `Packages/GameCore/Sources/GameCore/Resources/*.json`. JavaScript nunca decide valores del juego.
- Al cambiar Swift: pruebas, `scripts/web.sh` y subir `Web/engine`. Si cambian propiedades almacenadas de un `struct`, compilar desde cero: la compilación incremental ha dado fallos falsos.
- Textos de la interfaz: solo en `scripts/textos.py`. No editar `Web/i18n/*.json` a mano.
- Arte: lo prepara Python (`ArtStudio/README.md`) a partir de las láminas de Codex y sale en `Art/`, que es lo único que carga la app. Las carpetas `ArtDirection*` son entregas de Codex: no se editan; de V2 solo se usa `ui/cozy.css`. Al cambiar algo en `Art/`: `ArtStudio/paper/manifiesto.py` y `ArtStudio/comprobar.py`.
- Antes de publicar algo visual: rodarlo con `scripts/navegador/pelicula.js`, mirar los fotogramas y compararlos con lo que pidió Jaime. Que cargue sin errores no basta.
- Nada se marca como probado en `Docs/ROADMAP.md` sin haber ejecutado la prueba.
- Especificación completa: `Docs/PROMPT_MAESTRO.md`. Lo que la contradice está en `Docs/DECISIONS.md` y manda.
