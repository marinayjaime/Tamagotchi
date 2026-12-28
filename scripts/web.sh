#!/bin/bash
# Compila el motor a WebAssembly y lo deja en Web/engine. Necesita Swift 6.1 y el SDK wasm32-unknown-wasi 6.1:
#   swift sdk install https://github.com/swiftwasm/swift/releases/download/swift-wasm-6.1-RELEASE/swift-wasm-6.1-RELEASE-wasm32-unknown-wasi.artifactbundle.zip
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${NIDO_SCRATCH:-Packages/GameCore/.build-web}"
NIDO_WEB=1 swift build --package-path Packages/GameCore --swift-sdk 6.1-RELEASE-wasm32-unknown-wasi \
  --product nido-web -c release -Xswiftc -Osize --scratch-path "$OUT"
mkdir -p Web/engine
# Con «import Foundation» en vez de FoundationEssentials se enlaza Foundation entera y el motor pesa cuatro veces más.
if [ "$(stat -c %s "$OUT/release/nido-web.wasm")" -gt 24000000 ]; then echo "El motor pesa demasiado: ¿algún «import Foundation» suelto?"; exit 1; fi
gzip -9 -n -c "$OUT/release/nido-web.wasm" > Web/engine/nido.wasm.gz
HASH=$(sha256sum Web/engine/nido.wasm.gz | cut -c1-12)
printf '{ "engine": "%s", "bytes": %s }\n' "$HASH" "$(stat -c %s Web/engine/nido.wasm.gz)" > Web/engine/build.json
cat Web/engine/build.json
