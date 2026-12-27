#!/bin/bash
# Regenera Nido.xcodeproj a partir de project.yml. Requiere XcodeGen (brew install xcodegen).
set -euo pipefail
cd "$(dirname "$0")/.."
xcodegen generate --spec project.yml
