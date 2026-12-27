# Corpus de auditoría en español

Seis archivos gzip, 60.000 líneas distintas por archivo. Total: 360.000 textos concretos, deduplicados globalmente mediante Unicode NFC y comparación sin distinción de mayúsculas. Se han usado nombres ficticios de ejemplo en los pocos textos con campos dinámicos.

La muestra procede de 1.626 frases núcleo originales, combinadas con aperturas compatibles con la edad y cierres por familia semántica. No son 360.000 frases redactadas manualmente una a una. Las variantes comparten estructuras, como cualquier repertorio combinatorio. El motor prefiere frases breves y evita combinar preámbulos/cierres en momentos urgentes, acciones inmediatas, adivinanzas o chistes. Las edades iniciales tienen deliberadamente un lenguaje mucho más reducido.

**No empaquetar el corpus en la app.** Solo se necesita el catálogo comprimido en estructura JSON de `Sources/NidoDialogue/Resources/`. No se requieren API ni modelo de lenguaje. El corpus es una auditoría reproducible; contiene posibles diálogos, no cronología de una partida ni conversaciones que deban reproducirse en ese orden. Las 160 líneas de los mundos, el prólogo y las ramas de cuentos son contenido adicional, no están contadas en las 360.000.

```bash
python3 Tools/build_catalog.py
python3 Tools/build_worlds.py
python3 Tools/validate.py
```
