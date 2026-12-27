// swift-tools-version: 5.9
import PackageDescription
import Foundation

// Integración web (NIDO_WEB=1): sin recursos empaquetados, para no enlazar Foundation completa en WebAssembly.
let forWeb = ProcessInfo.processInfo.environment["NIDO_WEB"] == "1"

let package = Package(
    name: "NidoDialogue",
    defaultLocalization: "es",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "NidoDialogue", targets: ["NidoDialogue"])],
    targets: [
        .target(name: "NidoDialogue", exclude: forWeb ? ["Resources"] : [], resources: forWeb ? [] : [.process("Resources")]),
        .testTarget(name: "NidoDialogueTests", dependencies: ["NidoDialogue"])
    ]
)
