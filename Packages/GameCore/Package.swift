// swift-tools-version: 5.9
import PackageDescription
import Foundation

// La compilación para el navegador (NIDO_WEB=1) no empaqueta recursos: el accesor que genera SwiftPM
// obliga a enlazar Foundation completa. La web descarga los JSON y se los pasa al motor.
let forWeb = ProcessInfo.processInfo.environment["NIDO_WEB"] == "1"

// Funciones que el navegador llama en el módulo WebAssembly.
let webExports = ["nido_alloc", "nido_free", "nido_call", "nido_reply_json", "nido_reply_binary",
                  "nido_reply_binary_length", "nido_frame"]

let package = Package(
    name: "GameCore",
    defaultLocalization: "es",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "GameCore", targets: ["GameCore"]),
        .library(name: "Scene3DKit", targets: ["Scene3DKit"]),
        .executable(name: "nido-sim", targets: ["nido-sim"]),
        .executable(name: "nido-3d", targets: ["nido-3d"]),
        .executable(name: "nido-web", targets: ["nido-web"]),
    ],
    dependencies: [.package(path: "../../DialogueSystem")],
    targets: [
        .target(
            name: "GameCore",
            exclude: forWeb ? ["Resources"] : [],
            resources: forWeb ? [] : [.process("Resources")]
        ),
        // Lectura de los modelos GLB de ArtDirection, animación y coreografía. Swift puro, sin SceneKit.
        .target(name: "Scene3DKit", dependencies: ["GameCore"]),
        .executableTarget(name: "nido-sim", dependencies: ["GameCore"]),
        .executableTarget(name: "nido-3d", dependencies: ["Scene3DKit"]),
        // Puente con el navegador: partida, guardado y escena 3D detrás de una interfaz JSON.
        .target(name: "WebBridge", dependencies: ["GameCore", "Scene3DKit", .product(name: "NidoDialogue", package: "DialogueSystem")]),
        .executableTarget(
            name: "nido-web", dependencies: ["WebBridge"],
            linkerSettings: [.unsafeFlags(["-Xclang-linker", "-mexec-model=reactor", "-Xlinker", "--strip-all", "-Xlinker", "--stack-first", "-Xlinker", "-z", "-Xlinker", "stack-size=4194304", "-Xlinker", "--global-base=4194304"]
                                          + webExports.flatMap { ["-Xlinker", "--export=\($0)"] }, .when(platforms: [.wasi]))]
        ),
        .testTarget(name: "WebBridgeTests", dependencies: ["WebBridge"]),
        .testTarget(name: "GameCoreTests", dependencies: ["GameCore"]),
        .testTarget(name: "Scene3DKitTests", dependencies: ["Scene3DKit"]),
    ]
)
