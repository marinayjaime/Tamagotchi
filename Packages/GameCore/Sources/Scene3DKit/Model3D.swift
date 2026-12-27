#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Material PBR sin texturas. `baseColor` y `emissive` están en espacio lineal, como en glTF.
public struct MaterialData: Equatable, Sendable {
    public var name: String
    public var baseColor: [Float]
    public var roughness: Float
    public var metallic: Float
    public var emissive: [Float]
    public var emissiveStrength: Float
    public var clearcoat: Float
    public var doubleSided: Bool

    /// Parte final del nombre (`brumin_Skin` → `Skin`): identifica el papel del material.
    public var role: String {
        guard let cut = name.firstIndex(of: "_") else { return name }
        return String(name[name.index(after: cut)...])
    }
}

/// Nodo que se conserva en ejecución: se anima, sirve de ancla o es antepasado de uno que lo hace.
public struct Joint: Equatable, Sendable {
    public var name: String
    public var parent: Int?
    public var rest: TRS
}

/// Malla rígida unida a un `Joint`, ya fusionada por material.
public struct MeshPart: Sendable {
    public var joint: Int
    public var material: Int
    public var positions: [Float]
    public var normals: [Float]
    public var indices: [UInt32]

    public var vertexCount: Int { positions.count / 3 }
    public var triangleCount: Int { indices.count / 3 }
}

public enum TrackPath: String, Sendable {
    case translation, rotation, scale
}

public struct Track: Sendable {
    public var joint: Int
    public var path: TrackPath
    public var times: [Float]
    public var values: [Float]
}

public struct Clip: Sendable {
    public var name: String
    public var duration: Float
    public var tracks: [Track]
}

/// Postura: transformación local de cada `Joint`.
public struct Pose: Equatable, Sendable {
    public var locals: [TRS]
}

/// Modelo listo para pintar: jerarquía mínima de nodos, mallas agrupadas, materiales y clips.
public struct Model3D: Sendable {
    public var joints: [Joint]
    public var parts: [MeshPart]
    public var materials: [MaterialData]
    public var clips: [String: Clip]
    public var clipNames: [String]
    public var boundsMin: V3
    public var boundsMax: V3
    /// Mallas del archivo original, antes de agruparlas.
    public var sourceMeshCount: Int

    public var triangleCount: Int { parts.reduce(0) { $0 + $1.triangleCount } }
    public var vertexCount: Int { parts.reduce(0) { $0 + $1.vertexCount } }
    public var restPose: Pose { Pose(locals: joints.map(\.rest)) }

    public func jointIndex(named name: String) -> Int? {
        joints.firstIndex { $0.name == name }
    }

    /// Matrices de cada `Joint` en el espacio del modelo. Los padres siempre preceden a los hijos.
    public func worldMatrices(for pose: Pose) -> [Mat4] {
        var out = [Mat4](repeating: .identity, count: joints.count)
        for (index, joint) in joints.enumerated() {
            let local = pose.locals[index].matrix
            if let parent = joint.parent { out[index] = out[parent] * local } else { out[index] = local }
        }
        return out
    }

    /// Posición en reposo de un nodo con nombre (anclas y sockets), en el espacio del modelo.
    public func restPosition(of name: String) -> V3? {
        guard let index = jointIndex(named: name) else { return nil }
        return worldMatrices(for: restPose)[index].translation
    }

    /// Nombres de anclas (`anchor_…`) o sockets (`socket_…`).
    public func markers(prefix: String) -> [String] {
        joints.map(\.name).filter { $0.hasPrefix(prefix) }.sorted()
    }
}

public extension Model3D {
    /// Carga un GLB: lee geometría, materiales y animaciones y agrupa las mallas rígidas por nodo y material.
    /// Lee un GLB. Con `geometry: false` solo se leen los nodos, los anclajes y la duración de los clips:
    /// basta para dirigir la escena y admite cualquier modelo glTF (mallas con texturas, pieles o morphs),
    /// que dibuja el motor gráfico del navegador.
    static func load(glb data: Data, geometry: Bool = true) throws -> Model3D {
        let file = try GLBFile(data: data)
        let gltf = file.gltf
        let nodes = gltf.nodes ?? []
        let meshes = gltf.meshes ?? []
        let roots = gltf.scenes?[safe: gltf.scene ?? 0]?.nodes ?? []
        guard !nodes.isEmpty, !roots.isEmpty else { throw GLBError.unsupported("escena vacía") }

        var parentOf = [Int?](repeating: nil, count: nodes.count)
        for (index, node) in nodes.enumerated() {
            for child in node.children ?? [] where nodes.indices.contains(child) { parentOf[child] = index }
        }

        // Nodos que hay que conservar: raíces, animados, anclas, sockets y todos sus antepasados.
        var keep = Set(roots)
        for animation in gltf.animations ?? [] {
            for channel in animation.channels { if let node = channel.target.node { keep.insert(node) } }
        }
        for (index, node) in nodes.enumerated() {
            let name = node.name ?? ""
            if name.hasPrefix("anchor_") || name.hasPrefix("socket_") { keep.insert(index) }
        }
        for index in Array(keep) {
            var cursor = parentOf[index]
            while let up = cursor, !keep.contains(up) { keep.insert(up); cursor = parentOf[up] }
        }

        func local(_ node: GLTF.Node) throws -> TRS {
            if node.matrix != nil { throw GLBError.unsupported("nodo con matriz") }
            var trs = TRS.identity
            if let t = node.translation, t.count == 3 { trs.t = V3(t[0], t[1], t[2]) }
            if let r = node.rotation, r.count == 4 { trs.r = Quat(r[0], r[1], r[2], r[3]).normalized }
            if let s = node.scale, s.count == 3 { trs.s = V3(s[0], s[1], s[2]) }
            return trs
        }

        var joints: [Joint] = []
        var jointOfNode: [Int: Int] = [:]
        struct Key: Hashable { var joint: Int; var material: Int }
        var order: [Key] = []
        var merged: [Key: MeshPart] = [:]
        var visited = Set<Int>()

        var materials: [MaterialData] = (gltf.materials ?? []).enumerated().map { index, m in
            MaterialData(
                name: m.name ?? "material\(index)",
                baseColor: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1],
                roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1,
                metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1,
                emissive: m.emissiveFactor ?? [0, 0, 0],
                emissiveStrength: m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
                clearcoat: m.extensions?.KHR_materials_clearcoat?.clearcoatFactor ?? 0,
                doubleSided: m.doubleSided ?? false
            )
        }
        var fallbackMaterial: Int?

        func append(mesh meshIndex: Int, owner: Int, matrix: Mat4) throws {
            guard let mesh = meshes[safe: meshIndex] else { throw GLBError.outOfBounds("malla \(meshIndex)") }
            for primitive in mesh.primitives {
                guard (primitive.mode ?? 4) == 4 else { throw GLBError.unsupported("primitiva que no es de triángulos") }
                guard let positionAccessor = primitive.attributes["POSITION"] else { continue }
                let positions = try file.floats(positionAccessor)
                let count = positions.count / 3
                var normals: [Float]
                if let normalAccessor = primitive.attributes["NORMAL"] {
                    normals = try file.floats(normalAccessor)
                    guard normals.count == positions.count else { throw GLBError.unsupported("normales incompletas") }
                } else {
                    normals = [Float](repeating: 0, count: positions.count)
                    for i in 0..<count { normals[i * 3 + 1] = 1 }
                }
                var indices: [UInt32]
                if let indexAccessor = primitive.indices {
                    indices = try file.indices(indexAccessor)
                } else {
                    indices = (0..<UInt32(count)).map { $0 }
                }
                guard indices.count % 3 == 0, indices.allSatisfy({ Int($0) < count }) else {
                    throw GLBError.outOfBounds("índices de malla \(meshIndex)")
                }
                let material: Int
                if let m = primitive.material, materials.indices.contains(m) {
                    material = m
                } else if let existing = fallbackMaterial {
                    material = existing
                } else {
                    materials.append(MaterialData(name: "default", baseColor: [0.8, 0.8, 0.8, 1], roughness: 0.6, metallic: 0,
                                                  emissive: [0, 0, 0], emissiveStrength: 1, clearcoat: 0, doubleSided: true))
                    fallbackMaterial = materials.count - 1
                    material = materials.count - 1
                }
                let key = Key(joint: owner, material: material)
                var part = merged[key] ?? MeshPart(joint: owner, material: material, positions: [], normals: [], indices: [])
                if merged[key] == nil { order.append(key) }
                let base = UInt32(part.vertexCount)
                let m = matrix.m
                let n = matrix.normalMatrix
                let isIdentity = matrix == .identity
                part.positions.reserveCapacity(part.positions.count + positions.count)
                part.normals.reserveCapacity(part.normals.count + normals.count)
                for i in 0..<count {
                    let px = positions[i * 3], py = positions[i * 3 + 1], pz = positions[i * 3 + 2]
                    let nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2]
                    if isIdentity {
                        part.positions.append(px); part.positions.append(py); part.positions.append(pz)
                        part.normals.append(nx); part.normals.append(ny); part.normals.append(nz)
                    } else {
                        part.positions.append(m[0] * px + m[4] * py + m[8] * pz + m[12])
                        part.positions.append(m[1] * px + m[5] * py + m[9] * pz + m[13])
                        part.positions.append(m[2] * px + m[6] * py + m[10] * pz + m[14])
                        let tx = n[0] * nx + n[3] * ny + n[6] * nz
                        let ty = n[1] * nx + n[4] * ny + n[7] * nz
                        let tz = n[2] * nx + n[5] * ny + n[8] * nz
                        let length = (tx * tx + ty * ty + tz * tz).squareRoot()
                        let k: Float = length > 1e-12 ? 1 / length : 0
                        part.normals.append(tx * k); part.normals.append(ty * k); part.normals.append(tz * k)
                    }
                }
                // Una transformación que refleja invierte el sentido de los triángulos.
                if matrix.determinant3 < 0 {
                    for t in stride(from: 0, to: indices.count, by: 3) { indices.swapAt(t + 1, t + 2) }
                }
                part.indices.reserveCapacity(part.indices.count + indices.count)
                for index in indices { part.indices.append(index + base) }
                merged[key] = part
            }
        }

        func walk(_ index: Int, owner: Int?, matrix: Mat4) throws {
            guard nodes.indices.contains(index), visited.insert(index).inserted else { return }
            let node = nodes[index]
            var currentOwner: Int
            var currentMatrix: Mat4
            if keep.contains(index) {
                joints.append(Joint(name: node.name ?? "node\(index)", parent: owner, rest: try local(node)))
                currentOwner = joints.count - 1
                jointOfNode[index] = currentOwner
                currentMatrix = .identity
            } else {
                guard let owner else { throw GLBError.unsupported("nodo sin raíz") }
                currentOwner = owner
                let nodeMatrix: Mat4
                if let raw = node.matrix, raw.count == 16 { nodeMatrix = Mat4(raw) } else { nodeMatrix = try local(node).matrix }
                currentMatrix = matrix * nodeMatrix
            }
            if geometry, let mesh = node.mesh { try append(mesh: mesh, owner: currentOwner, matrix: currentMatrix) }
            for child in node.children ?? [] { try walk(child, owner: currentOwner, matrix: currentMatrix) }
        }
        for root in roots { try walk(root, owner: nil, matrix: .identity) }

        var clips: [String: Clip] = [:]
        var clipNames: [String] = []
        for (index, animation) in (gltf.animations ?? []).enumerated() {
            let name = animation.name ?? "clip\(index)"
            var tracks: [Track] = []
            var duration: Float = 0
            for channel in animation.channels {
                guard let sampler = animation.samplers[safe: channel.sampler] else { continue }
                let times = try file.floats(sampler.input)
                // Sin geometría basta la duración: los canales que aquí no se evalúan (morphs, splines) también cuentan.
                if !geometry { duration = max(duration, times.last ?? 0) }
                guard let node = channel.target.node, let joint = jointOfNode[node],
                      let path = TrackPath(rawValue: channel.target.path) else { continue }
                let interpolation = sampler.interpolation ?? "LINEAR"
                guard interpolation == "LINEAR" || interpolation == "STEP" else {
                    if geometry { throw GLBError.unsupported("interpolación \(interpolation)") }
                    continue
                }
                let values = try file.floats(sampler.output)
                let width = path == .rotation ? 4 : 3
                guard !times.isEmpty, values.count == times.count * width else {
                    throw GLBError.unsupported("pista incompleta en \(name)")
                }
                duration = max(duration, times[times.count - 1])
                tracks.append(Track(joint: joint, path: path, times: times, values: values))
            }
            clips[name] = Clip(name: name, duration: duration, tracks: tracks)
            clipNames.append(name)
        }

        var model = Model3D(joints: joints, parts: order.compactMap { merged[$0] }, materials: materials, clips: clips,
                            clipNames: clipNames, boundsMin: .zero, boundsMax: .zero,
                            sourceMeshCount: nodes.filter { $0.mesh != nil }.count)
        let world = model.worldMatrices(for: model.restPose)
        var lo = V3(.greatestFiniteMagnitude, .greatestFiniteMagnitude, .greatestFiniteMagnitude)
        var hi = V3(-.greatestFiniteMagnitude, -.greatestFiniteMagnitude, -.greatestFiniteMagnitude)
        for part in model.parts {
            let matrix = world[part.joint]
            for i in stride(from: 0, to: part.positions.count, by: 3) {
                let p = matrix.point(V3(part.positions[i], part.positions[i + 1], part.positions[i + 2]))
                lo = V3(min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z))
                hi = V3(max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z))
            }
        }
        if !model.parts.isEmpty { model.boundsMin = lo; model.boundsMax = hi }
        return model
    }
}

public extension Model3D {
    /// Escribe en `pose` los valores del clip en el instante `time` (segundos). Solo toca los nodos que el clip anima.
    func sample(_ clip: Clip, at time: Float, into pose: inout Pose, only mask: Set<Int>? = nil) {
        for track in clip.tracks {
            if let mask, !mask.contains(track.joint) { continue }
            let times = track.times
            let width = track.path == .rotation ? 4 : 3
            var low = 0
            var weight: Float = 0
            if time <= times[0] {
                low = 0
            } else if time >= times[times.count - 1] {
                low = times.count - 1
            } else {
                var a = 0, b = times.count - 1
                while b - a > 1 {
                    let mid = (a + b) / 2
                    if times[mid] <= time { a = mid } else { b = mid }
                }
                low = a
                let span = times[b] - times[a]
                weight = span > 0 ? (time - times[a]) / span : 0
            }
            let high = min(low + 1, times.count - 1)
            let i = low * width, j = high * width
            let v = track.values
            switch track.path {
            case .translation:
                pose.locals[track.joint].t = V3(v[i], v[i + 1], v[i + 2]).mix(V3(v[j], v[j + 1], v[j + 2]), weight)
            case .scale:
                pose.locals[track.joint].s = V3(v[i], v[i + 1], v[i + 2]).mix(V3(v[j], v[j + 1], v[j + 2]), weight)
            case .rotation:
                pose.locals[track.joint].r = Quat.slerp(Quat(v[i], v[i + 1], v[i + 2], v[i + 3]).normalized,
                                                        Quat(v[j], v[j + 1], v[j + 2], v[j + 3]).normalized, weight)
            }
        }
    }
}

/// Reproduce clips sobre un modelo con fundido entre ellos y una capa opcional (parpadeo).
public struct ClipPlayer: Sendable {
    public let model: Model3D
    public private(set) var clipName: String?
    public private(set) var time: Float = 0
    public private(set) var loops = true
    public var speed: Float = 1
    public private(set) var pose: Pose

    private var fadeFrom: Pose?
    private var fadeElapsed: Float = 0
    private var fadeDuration: Float = 0
    public private(set) var overlayName: String?
    public private(set) var overlayTime: Float = 0
    private var overlayMask: Set<Int> = []

    public init(model: Model3D) {
        self.model = model
        pose = model.restPose
    }

    public var clipDuration: Float { clipName.flatMap { model.clips[$0]?.duration } ?? 0 }
    /// `true` cuando un clip sin bucle ha llegado al final.
    public var isFinished: Bool { !loops && time >= clipDuration }

    /// Cambia de clip. Si el clip no existe, no hace nada y devuelve `false`.
    @discardableResult
    public mutating func play(_ name: String, loop: Bool, fade: Float = 0.2, restart: Bool = true) -> Bool {
        guard model.clips[name] != nil else { return false }
        if name == clipName, !restart {
            loops = loop
            return true
        }
        if clipName != nil, fade > 0 {
            fadeFrom = pose
            fadeElapsed = 0
            fadeDuration = fade
        } else {
            fadeFrom = nil
        }
        clipName = name
        loops = loop
        time = 0
        return true
    }

    /// Superpone un clip corto solo sobre los nodos indicados (por ejemplo, los ojos al parpadear).
    public mutating func overlay(_ name: String, jointsNamed prefix: String) {
        guard model.clips[name] != nil else { return }
        overlayName = name
        overlayTime = 0
        overlayMask = Set(model.joints.indices.filter { model.joints[$0].name.hasPrefix(prefix) })
    }

    public mutating func update(_ dt: Float) {
        guard let name = clipName, let clip = model.clips[name] else { return }
        time += max(0, dt) * speed
        if loops, clip.duration > 0 {
            time = time.truncatingRemainder(dividingBy: clip.duration)
        } else {
            time = min(time, clip.duration)
        }
        var target = model.restPose
        model.sample(clip, at: time, into: &target)
        if let overlay = overlayName, let overlayClip = model.clips[overlay] {
            overlayTime += max(0, dt)
            if overlayTime >= overlayClip.duration {
                overlayName = nil
            } else {
                model.sample(overlayClip, at: overlayTime, into: &target, only: overlayMask)
            }
        }
        if let from = fadeFrom {
            fadeElapsed += max(0, dt)
            let raw = fadeDuration > 0 ? min(1, fadeElapsed / fadeDuration) : 1
            let w = raw * raw * (3 - 2 * raw)
            if raw >= 1 {
                fadeFrom = nil
            } else {
                for index in target.locals.indices { target.locals[index] = from.locals[index].mix(target.locals[index], w) }
            }
        }
        pose = target
    }
}
