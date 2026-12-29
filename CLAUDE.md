# NIDO: guía breve para quien programa

- App web para Safari. El motor es Swift (`Packages/GameCore`) compilado a WebAssembly; `Web/` solo dibuja y transporta.
- Diseño vigente: `Docs/REDISENO.md` (vida tranquila, sin castigos ni medidores). La versión anterior se retiró el 28-12-2026; está en el historial, commit `45f1e59`.
- Reparto: la dirección artística es de Codex (Paperwood V5, carpeta `ArtDirectionV4/`, commit `e9cf82f`; los 16 vecinos, `ArtDirectionVecinos/`, commit `4fb3f37`; las cinco tiendas y las dieciséis casas ajenas, `ArtDirectionComercios/`, commit `36d422a`; las poses de vecinos y formas, `ArtDirectionPoses/`, y las cinco casas propias, `ArtDirectionHomes/`, commit `6803003`; el piloto V6 de la Pradera del Rocío, `NIDOV6/`, commit `d1e1e92`; la tanda 1 de muebles de cuatro caras, `NIDOV6/furniture/`, commit `7bd386b`, y cómo entran las siguientes, en `ArtStudio/README.md`; motor de luz y sombra `Render25D/`, commit `b0b9b4d`, que se importa sin editar) y también los diálogos (`DialogueSystem`). Aquí se integra. Lo que dice la criatura es de Codex; la llegada, las cartas, lo que dicen los vecinos y lo que publican en Momentos se escriben aquí (`scripts/cuentos.py`, `scripts/charlas.py`, `scripts/momentos.py`).
- **Ningún personaje camina, se desliza ni se desplaza a la vista, nunca** (`Docs/REDISENO.md`, punto 6). Cada uno está en una viñeta fija; los cambios se ven al pasar una hoja o al cambiar de sitio con el mapa. Tocar el suelo no hace nada.
- Todo se ve como papel ilustrado en 2D. Nada de modelos 3D, ni brillos, ni mezclar las dos estéticas: three.js solo coloca láminas y recortes con cámara fija.
- Las reglas y los números viven en Swift y en `Packages/GameCore/Sources/GameCore/Resources/*.json`. JavaScript nunca decide valores del juego.
- Al cambiar Swift: pruebas, `scripts/web.sh` y subir `Web/engine`. Si cambian propiedades almacenadas de un `struct`, compilar desde cero: la compilación incremental ha dado fallos falsos.
- Textos de la interfaz: solo en `scripts/textos.py`. No editar `Web/i18n/*.json` a mano.
- Arte: lo prepara Python (`ArtStudio/README.md`) a partir de las láminas de Codex y sale en `Art/`, que es lo único que carga la app. Las carpetas `ArtDirection*` son entregas de Codex: no se editan; de V2 solo se usa `ui/cozy.css`. Al cambiar algo en `Art/`: `ArtStudio/paper/manifiesto.py` y `ArtStudio/comprobar.py`.
- Antes de publicar algo visual: pasar `llegada.js` y `vuelta.js` de `scripts/navegador`, mirar las fotos y compararlos con lo que pidió Jaime. Que cargue sin errores no basta.
- Nada se marca como probado en `Docs/ROADMAP.md` sin haber ejecutado la prueba.
- Especificación completa: `Docs/PROMPT_MAESTRO.md`. Lo que la contradice está en `Docs/DECISIONS.md` y manda.
- Publicar: `python3 scripts/publicar.py <carpeta>` deja solo lo que el navegador necesita. La página sale de `claude/amazing-archimedes-5o7kr6`; tras cada cambio, `python3 scripts/publicar.py nuevo` para que `/nuevo/` sirva lo mismo.
