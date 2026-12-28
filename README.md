# NIDO

Simulador de vida de una mascota virtual en un mundo de papel ilustrado. Es una **app web**: se abre en Safari, se añade a la pantalla de inicio y funciona sin conexión, sin instaladores ni App Store. «NIDO» es un nombre provisional.

## Abrirla

**https://marinayjaime.github.io/Tamagotchi/** es la versión estable (rama `claude/amazing-archimedes-5o7kr6`). El rediseño de esta rama se prueba en **https://marinayjaime.github.io/Tamagotchi/nuevo/**; cada versión guarda su partida aparte.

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
| Comprobar el paquete de arte | `python3 ArtStudio/comprobar.py` |

Documentación en [`Docs/`](Docs): [estado y siguiente tarea](Docs/ROADMAP.md), [arquitectura](Docs/ARCHITECTURE.md), [contrato de arte](Docs/CONTRATO_ARTE.md), [pruebas](Docs/TEST_PLAN.md), [decisiones](Docs/DECISIONS.md).
