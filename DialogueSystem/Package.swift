// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "NidoDialogue",
    defaultLocalization: "es",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "NidoDialogue", targets: ["NidoDialogue"])],
    targets: [
        .target(name: "NidoDialogue", resources: [.process("Resources")]),
        .testTarget(name: "NidoDialogueTests", dependencies: ["NidoDialogue"])
    ]
)
