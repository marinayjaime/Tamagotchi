#!/usr/bin/env python3
"""Reúne la app web en una sola carpeta que funciona en cualquier alojamiento de archivos.

Uso: python3 scripts/paquete.py <carpeta de salida>
En GitHub Pages no hace falta: allí se sirve el repositorio tal cual.
"""
import base64, gzip, json, pathlib, shutil, struct, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
if len(sys.argv) != 2:
    sys.exit(__doc__)
OUT = pathlib.Path(sys.argv[1]).resolve()
if OUT.exists():
    sys.exit(f"{OUT} ya existe: indica una carpeta nueva")
shutil.copytree(ROOT / "Web", OUT, ignore=shutil.ignore_patterns("src", "sw.js", "manifest.webmanifest", "nido.wasm.gz", "*.map"))

def as_gltf(path):
    """GLB → glTF en JSON con el búfer incluido: hay alojamientos que no sirven archivos .glb."""
    data = path.read_bytes()
    magic, version, _ = struct.unpack_from("<III", data)
    if magic != 0x46546C67 or version != 2:
        sys.exit(f"{path.name}: no es un GLB 2.0")
    size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + size])
    length = struct.unpack_from("<I", data, 20 + size)[0]
    body = data[28 + size:28 + size + length][:gltf["buffers"][0]["byteLength"]]
    gltf["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(body).decode()
    return json.dumps(gltf, ensure_ascii=False, separators=(",", ":"))

def rewrite(path, pairs):
    text = path.read_text()
    for old, new in pairs:
        if old not in text:
            sys.exit(f"{path.name}: no se encuentra «{old}»")
        text = text.replace(old, new)
    path.write_text(text)

game = ROOT / "Packages/GameCore/Sources/GameCore/Resources"
talk = ROOT / "DialogueSystem/Sources/NidoDialogue/Resources"
(OUT / "data/juego").mkdir()
for source in [game / "balance.json", game / "catalog.json", game / "forms.json", game / "home.json", talk / "catalog.es.json", talk / "worlds.es.json"]:
    name = "dialogos.es.json" if source.name == "catalog.es.json" else source.name
    shutil.copy(source, OUT / "data/juego" / name)
(OUT / "engine/nido.wasm").write_bytes(gzip.decompress((ROOT / "Web/engine/nido.wasm.gz").read_bytes()))
rewrite(OUT / "js/app.js", [
    ("'../Packages/GameCore/Sources/GameCore/Resources/'", "'data/juego/'"),
    ("'../DialogueSystem/Sources/NidoDialogue/Resources/'", "'data/juego/'"),
    ("narrative + 'catalog.es.json'", "narrative + 'dialogos.es.json'"),
    ("engine/nido.wasm.gz", "engine/nido.wasm"),
    ("build.bytes", "build.rawBytes"),
])
build = json.loads((OUT / "engine/build.json").read_text())
build["rawBytes"] = (OUT / "engine/nido.wasm").stat().st_size
(OUT / "engine/build.json").write_text(json.dumps(build))
rewrite(OUT / "index.html", [
    ('<link rel="manifest" href="manifest.webmanifest">\n', ""),
    ("<title>NIDO</title>", '<title>NIDO</title>\n<meta name="claude:search" content="NIDO es un juego de mascota virtual en 3D, en español. Se elige un hogar ilustrado, nace una criatura y se la cuida: comer, beber, jugar, bañarse y dormir. Estética de cuento acogedor, con madera, lino y musgo.">'),
])

# Arte: solo los paquetes que existen, con los archivos que cita su manifiesto.
art = json.loads((OUT / "data/art.json").read_text())
packs = []
for pack in art["packs"]:
    base = (ROOT / "Web" / pack["base"]).resolve()
    if not (base / pack["manifest"]).exists():
        continue
    target = OUT / "arte" / pack["id"]
    data = json.loads((base / pack["manifest"]).read_text())
    for item in data.get("creatures", []) + data.get("worlds", []) + data.get("props", []):
        (target / item["file"]).parent.mkdir(parents=True, exist_ok=True)
        source, item["file"] = base / item["file"], item["file"].removesuffix(".glb") + ".gltf.json"
        (target / item["file"]).write_text(as_gltf(source))
    (target / pack["manifest"]).write_text(json.dumps(data, ensure_ascii=False))
    packs.append({**pack, "base": f"arte/{pack['id']}/"})
art["packs"] = packs
(OUT / "data/art.json").write_text(json.dumps(art, ensure_ascii=False, indent=2))
files = [f for f in OUT.rglob("*") if f.is_file()]
print(f"{len(files)} archivos, {sum(f.stat().st_size for f in files) / 1e6:.1f} MB en {OUT}")
