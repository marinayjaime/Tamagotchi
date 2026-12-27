# NIDO

Simulador de vida de una mascota virtual en 3D. Es una **app web**: se abre en Safari, se añade a la pantalla de inicio y funciona sin conexión, sin instaladores ni App Store. «NIDO» es un nombre provisional.

## Abrirla

Con GitHub Pages activado en este repositorio, la dirección es `https://marinayjaime.github.io/Tamagotchi/`.

Para activarlo (una vez): **Settings → Pages → Deploy from a branch**, rama `claude/amazing-archimedes-5o7kr6`, carpeta `/ (root)`.

En el iPhone: Safari → Compartir → Añadir a pantalla de inicio.

## Probarla en un ordenador

    python3 -m http.server 8123
    # http://localhost:8123/Web/            partida normal
    # http://localhost:8123/Web/?debug=1    con panel de depuración y partida aparte

## Desarrollo

| Qué | Orden |
| --- | --- |
| Pruebas del motor | `swift test --package-path Packages/GameCore` |
| Recompilar el motor para la web | `scripts/web.sh` |
| Textos de la interfaz | `python3 scripts/textos.py generar` y `comprobar` |
| Carpeta única para otro alojamiento | `python3 scripts/paquete.py <carpeta nueva>` |

Documentación en [`Docs/`](Docs): [estado y siguiente tarea](Docs/ROADMAP.md), [arquitectura](Docs/ARCHITECTURE.md), [contrato de arte](Docs/CONTRATO_ARTE.md), [pruebas](Docs/TEST_PLAN.md), [decisiones](Docs/DECISIONS.md).
