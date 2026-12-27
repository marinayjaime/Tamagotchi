import SceneKit
import UIKit
import Scene3DKit

/// Localiza y carga los recursos 3D incluidos en la app (carpetas `models` y `world` de ArtDirection).
final class AssetLibrary {
    static let shared = AssetLibrary()

    private let bundle: Bundle
    private var worlds: [String: Model3D] = [:]
    private(set) lazy var manifest: ArtManifest? = {
        guard let url = bundle.url(forResource: "manifest", withExtension: "json"), let data = try? Data(contentsOf: url) else {
            return nil
        }
        return try? ArtManifest.load(data)
    }()

    init(bundle: Bundle = .main) {
        self.bundle = bundle
    }

    func creatureURL(_ formID: String) -> URL? {
        bundle.url(forResource: formID, withExtension: "glb", subdirectory: "models")
    }

    func worldURL(_ id: String) -> URL? {
        bundle.url(forResource: "\(id)_diorama", withExtension: "glb", subdirectory: "world")
    }

    /// Modelo de una forma. No se guarda en caché: solo hay una criatura activa.
    func creature(_ formID: String) -> Model3D? {
        guard let url = creatureURL(formID), let data = try? Data(contentsOf: url) else { return nil }
        return try? Model3D.load(glb: data)
    }

    func world(_ id: String) -> Model3D? {
        if let hit = worlds[id] { return hit }
        guard let url = worldURL(id), let data = try? Data(contentsOf: url), let model = try? Model3D.load(glb: data) else {
            return nil
        }
        // Solo se conserva el escenario en uso.
        worlds = [id: model]
        return model
    }
}

/// Árbol de SceneKit construido a partir de un `Model3D`: un nodo por articulación y una geometría por lote.
final class ModelNode {
    let root = SCNNode()
    let model: Model3D
    private var jointNodes: [SCNNode] = []
    private var materials: [SCNMaterial] = []
    private var applied: Pose
    private(set) var drawCalls = 0

    init(model: Model3D, castsShadow: Bool = true) {
        self.model = model
        applied = model.restPose
        for joint in model.joints {
            let node = SCNNode()
            node.name = joint.name
            ModelNode.set(joint.rest, on: node)
            if let parent = joint.parent { jointNodes[parent].addChildNode(node) } else { root.addChildNode(node) }
            jointNodes.append(node)
        }
        materials = model.materials.map(ModelNode.material)
        for part in model.parts where part.vertexCount > 0 && !part.indices.isEmpty {
            let vertices = part.positions.withUnsafeBufferPointer { Data(buffer: $0) }
            let normals = part.normals.withUnsafeBufferPointer { Data(buffer: $0) }
            let stride = MemoryLayout<Float>.size * 3
            let vertexSource = SCNGeometrySource(data: vertices, semantic: .vertex, vectorCount: part.vertexCount,
                                                 usesFloatComponents: true, componentsPerVector: 3,
                                                 bytesPerComponent: MemoryLayout<Float>.size, dataOffset: 0, dataStride: stride)
            let normalSource = SCNGeometrySource(data: normals, semantic: .normal, vectorCount: part.vertexCount,
                                                 usesFloatComponents: true, componentsPerVector: 3,
                                                 bytesPerComponent: MemoryLayout<Float>.size, dataOffset: 0, dataStride: stride)
            let element: SCNGeometryElement
            if part.vertexCount <= Int(UInt16.max) {
                let short = part.indices.map { UInt16(truncatingIfNeeded: $0) }
                element = SCNGeometryElement(data: short.withUnsafeBufferPointer { Data(buffer: $0) }, primitiveType: .triangles,
                                             primitiveCount: part.triangleCount, bytesPerIndex: MemoryLayout<UInt16>.size)
            } else {
                element = SCNGeometryElement(data: part.indices.withUnsafeBufferPointer { Data(buffer: $0) },
                                             primitiveType: .triangles, primitiveCount: part.triangleCount,
                                             bytesPerIndex: MemoryLayout<UInt32>.size)
            }
            let geometry = SCNGeometry(sources: [vertexSource, normalSource], elements: [element])
            geometry.materials = [materials[part.material]]
            let node = SCNNode(geometry: geometry)
            node.castsShadow = castsShadow
            jointNodes[part.joint].addChildNode(node)
            drawCalls += 1
        }
    }

    private static func set(_ trs: TRS, on node: SCNNode) {
        node.simdPosition = SIMD3<Float>(trs.t.x, trs.t.y, trs.t.z)
        node.simdOrientation = simd_quatf(ix: trs.r.x, iy: trs.r.y, iz: trs.r.z, r: trs.r.w)
        node.simdScale = SIMD3<Float>(trs.s.x, trs.s.y, trs.s.z)
    }

    static func color(linear c: [Float], alpha: CGFloat = 1) -> UIColor {
        UIColor(red: CGFloat(GeneticTint.srgb(c.count > 0 ? c[0] : 1)), green: CGFloat(GeneticTint.srgb(c.count > 1 ? c[1] : 1)),
                blue: CGFloat(GeneticTint.srgb(c.count > 2 ? c[2] : 1)), alpha: alpha)
    }

    private static func material(_ data: MaterialData) -> SCNMaterial {
        let material = SCNMaterial()
        material.name = data.name
        material.lightingModel = .physicallyBased
        material.diffuse.contents = color(linear: data.baseColor)
        material.roughness.contents = NSNumber(value: data.roughness)
        material.metalness.contents = NSNumber(value: data.metallic)
        if data.emissive.contains(where: { $0 > 0 }) {
            material.emission.contents = color(linear: data.emissive)
            material.emission.intensity = CGFloat(data.emissiveStrength)
        }
        if data.clearcoat > 0 {
            material.clearCoat.contents = NSNumber(value: data.clearcoat)
            material.clearCoatRoughness.contents = NSNumber(value: 0.3)
        }
        material.isDoubleSided = data.doubleSided
        return material
    }

    /// Aplica una postura. Solo toca los nodos que han cambiado.
    func apply(_ pose: Pose) {
        guard pose.locals.count == jointNodes.count else { return }
        for index in jointNodes.indices where pose.locals[index] != applied.locals[index] {
            ModelNode.set(pose.locals[index], on: jointNodes[index])
        }
        applied = pose
    }

    /// Tiñe los materiales según el genotipo (por el papel del material: Skin, Soft, Marking…).
    func apply(_ tint: GeneticTint) {
        for (index, data) in model.materials.enumerated() {
            if let color = tint.roles[data.role] { materials[index].diffuse.contents = ModelNode.color(linear: color) }
        }
    }

    /// Intensidad de los materiales emisivos (lámpara, faroles).
    func setEmission(_ intensity: CGFloat) {
        for (index, data) in model.materials.enumerated() where data.emissive.contains(where: { $0 > 0 }) {
            materials[index].emission.intensity = CGFloat(data.emissiveStrength) * intensity
        }
    }

    func diffuseColor(role: String) -> UIColor? {
        guard let index = model.materials.firstIndex(where: { $0.role == role }) else { return nil }
        return materials[index].diffuse.contents as? UIColor
    }
}
