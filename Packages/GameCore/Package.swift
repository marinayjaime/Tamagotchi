// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "GameCore",
    defaultLocalization: "es",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "GameCore", targets: ["GameCore"]),
        .library(name: "Scene3DKit", targets: ["Scene3DKit"]),
        .executable(name: "nido-sim", targets: ["nido-sim"]),
        .executable(name: "nido-3d", targets: ["nido-3d"]),
    ],
    targets: [
        .target(
            name: "GameCore",
            resources: [.process("Resources")]
        ),
        // Lectura de los modelos GLB de ArtDirection, animación y coreografía. Swift puro, sin SceneKit.
        .target(name: "Scene3DKit", dependencies: ["GameCore"]),
        .executableTarget(name: "nido-sim", dependencies: ["GameCore"]),
        .executableTarget(name: "nido-3d", dependencies: ["Scene3DKit"]),
        .testTarget(name: "GameCoreTests", dependencies: ["GameCore"]),
        .testTarget(name: "Scene3DKitTests", dependencies: ["Scene3DKit"]),
    ]
)
