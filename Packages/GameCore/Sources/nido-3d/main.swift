import Foundation
import Scene3DKit

// Herramienta de línea de órdenes para revisar los recursos 3D sin Xcode.
//   nido-3d stats <ArtDirection>                         tabla de mallas, lotes, triángulos y tiempo de carga
//   nido-3d dump <modelo.glb> <clip> <segundos> <salida> geometría ya posada en JSON, para verla en un navegador

func fail(_ message: String) -> Never {
    FileHandle.standardError.write((message + "\n").data(using: .utf8)!)
    exit(1)
}

let args = CommandLine.arguments
guard args.count >= 3 else { fail("uso: nido-3d stats <ArtDirection> | dump <glb> <clip> <segundos> <salida.json>") }

switch args[1] {
case "stats":
    let root = URL(fileURLWithPath: args[2])
    guard let manifestData = try? Data(contentsOf: root.appendingPathComponent("manifest.json")),
          let manifest = try? ArtManifest.load(manifestData) else { fail("no se pudo leer manifest.json") }
    print("archivo                      mallas  lotes  nodos  triángulos  vértices  clips  carga(ms)")
    var totalMs = 0.0
    let files = manifest.creatures.map(\.file) + manifest.worlds.map(\.file)
    for file in files {
        guard let data = try? Data(contentsOf: root.appendingPathComponent(file)) else { fail("falta \(file)") }
        let start = Date()
        guard let model = try? Model3D.load(glb: data) else { fail("no se pudo cargar \(file)") }
        let ms = Date().timeIntervalSince(start) * 1000
        totalMs += ms
        let name = file.padding(toLength: 28, withPad: " ", startingAt: 0)
        print(String(format: "%@ %6d %6d %6d %11d %9d %6d %10.1f", name, model.sourceMeshCount, model.parts.count,
                     model.joints.count, model.triangleCount, model.vertexCount, model.clips.count, ms))
    }
    print(String(format: "total: %d archivos, %.0f ms", files.count, totalMs))
case "dump":
    guard args.count >= 6, let time = Float(args[4]) else { fail("uso: nido-3d dump <glb> <clip> <segundos> <salida.json>") }
    guard let data = try? Data(contentsOf: URL(fileURLWithPath: args[2])), let model = try? Model3D.load(glb: data) else {
        fail("no se pudo cargar \(args[2])")
    }
    var pose = model.restPose
    if let clip = model.clips[args[3]] { model.sample(clip, at: time, into: &pose) }
    let world = model.worldMatrices(for: pose)
    var parts: [[String: Any]] = []
    for part in model.parts {
        let matrix = world[part.joint], normal = matrix.normalMatrix
        var positions: [Float] = [], normals: [Float] = []
        for i in stride(from: 0, to: part.positions.count, by: 3) {
            let p = matrix.point(V3(part.positions[i], part.positions[i + 1], part.positions[i + 2]))
            positions += [p.x, p.y, p.z]
            let nx = part.normals[i], ny = part.normals[i + 1], nz = part.normals[i + 2]
            let n = V3(normal[0] * nx + normal[3] * ny + normal[6] * nz, normal[1] * nx + normal[4] * ny + normal[7] * nz,
                       normal[2] * nx + normal[5] * ny + normal[8] * nz).normalized
            normals += [n.x, n.y, n.z]
        }
        let material = model.materials[part.material]
        parts.append(["positions": positions, "normals": normals, "indices": part.indices.map { Int($0) },
                      "color": material.baseColor, "roughness": material.roughness, "emissive": material.emissive,
                      "name": material.name])
    }
    let anchors = Dictionary(uniqueKeysWithValues: (model.markers(prefix: "anchor_") + model.markers(prefix: "socket_")).map {
        name -> (String, [Float]) in
        let p = world[model.jointIndex(named: name)!].translation
        return (name, [p.x, p.y, p.z])
    })
    let out: [String: Any] = ["parts": parts, "anchors": anchors,
                              "min": [model.boundsMin.x, model.boundsMin.y, model.boundsMin.z],
                              "max": [model.boundsMax.x, model.boundsMax.y, model.boundsMax.z]]
    guard let json = try? JSONSerialization.data(withJSONObject: out) else { fail("no se pudo serializar") }
    do { try json.write(to: URL(fileURLWithPath: args[5])) } catch { fail("no se pudo escribir \(args[5])") }
default:
    fail("orden desconocida: \(args[1])")
}
