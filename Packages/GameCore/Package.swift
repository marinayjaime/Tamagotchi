// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "GameCore",
    defaultLocalization: "es",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "GameCore", targets: ["GameCore"]),
        .executable(name: "nido-sim", targets: ["nido-sim"]),
        .executable(name: "nido-art", targets: ["nido-art"]),
    ],
    targets: [
        .target(
            name: "GameCore",
            resources: [.process("Resources")]
        ),
        .executableTarget(name: "nido-sim", dependencies: ["GameCore"]),
        .executableTarget(name: "nido-art", dependencies: ["GameCore"]),
        .testTarget(name: "GameCoreTests", dependencies: ["GameCore"]),
    ]
)
