#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum GLBError: Error, Equatable {
    case badHeader
    case badChunk
    case missingJSON
    case missingBinary
    case unsupported(String)
    case outOfBounds(String)
}

/// Estructura JSON de glTF 2.0: solo lo que usan los recursos de NIDO.
struct GLTF: Decodable {
    struct Scene: Decodable { var nodes: [Int]? }
    struct Node: Decodable {
        var name: String?
        var children: [Int]?
        var mesh: Int?
        var translation: [Float]?
        var rotation: [Float]?
        var scale: [Float]?
        var matrix: [Float]?
    }
    struct Primitive: Decodable {
        var attributes: [String: Int]
        var indices: Int?
        var material: Int?
        var mode: Int?
    }
    struct Mesh: Decodable { var primitives: [Primitive] }
    struct PBR: Decodable {
        var baseColorFactor: [Float]?
        var metallicFactor: Float?
        var roughnessFactor: Float?
    }
    struct Clearcoat: Decodable { var clearcoatFactor: Float? }
    struct EmissiveStrength: Decodable { var emissiveStrength: Float? }
    struct Extensions: Decodable {
        var KHR_materials_clearcoat: Clearcoat?
        var KHR_materials_emissive_strength: EmissiveStrength?
    }
    struct Material: Decodable {
        var name: String?
        var pbrMetallicRoughness: PBR?
        var emissiveFactor: [Float]?
        var doubleSided: Bool?
        var extensions: Extensions?
    }
    struct Accessor: Decodable {
        var bufferView: Int?
        var byteOffset: Int?
        var componentType: Int
        var count: Int
        var type: String
    }
    struct BufferView: Decodable {
        var byteOffset: Int?
        var byteLength: Int
        var byteStride: Int?
    }
    struct Sampler: Decodable {
        var input: Int
        var output: Int
        var interpolation: String?
    }
    struct Target: Decodable {
        var node: Int?
        var path: String
    }
    struct Channel: Decodable {
        var sampler: Int
        var target: Target
    }
    struct Animation: Decodable {
        var name: String?
        var channels: [Channel]
        var samplers: [Sampler]
    }

    var scene: Int?
    var scenes: [Scene]?
    var nodes: [Node]?
    var meshes: [Mesh]?
    var materials: [Material]?
    var accessors: [Accessor]?
    var bufferViews: [BufferView]?
    var animations: [Animation]?
}

/// Contenedor GLB ya separado en su JSON y su bloque binario.
struct GLBFile {
    let gltf: GLTF
    let bin: Data

    init(data: Data) throws {
        guard data.count >= 20 else { throw GLBError.badHeader }
        let bytes = [UInt8](data)
        func u32(_ offset: Int) -> Int {
            Int(bytes[offset]) | Int(bytes[offset + 1]) << 8 | Int(bytes[offset + 2]) << 16 | Int(bytes[offset + 3]) << 24
        }
        guard u32(0) == 0x4654_6C67, u32(4) == 2 else { throw GLBError.badHeader }
        let total = min(u32(8), bytes.count)
        var offset = 12
        var json: Data?
        var binary: Data?
        while offset + 8 <= total {
            let length = u32(offset), kind = u32(offset + 4)
            let start = offset + 8
            guard length >= 0, start + length <= bytes.count else { throw GLBError.badChunk }
            if kind == 0x4E4F_534A, json == nil {
                json = Data(bytes[start..<(start + length)])
            } else if kind == 0x004E_4942, binary == nil {
                binary = Data(bytes[start..<(start + length)])
            }
            offset = start + length
        }
        guard let json else { throw GLBError.missingJSON }
        guard let binary else { throw GLBError.missingBinary }
        gltf = try JSONDecoder().decode(GLTF.self, from: json)
        bin = binary
    }

    private static func components(_ type: String) throws -> Int {
        switch type {
        case "SCALAR": return 1
        case "VEC2": return 2
        case "VEC3": return 3
        case "VEC4": return 4
        default: throw GLBError.unsupported("accessor \(type)")
        }
    }

    private func layout(_ index: Int, elementSize: Int) throws -> (start: Int, stride: Int, count: Int, comps: Int) {
        guard let accessors = gltf.accessors, accessors.indices.contains(index) else {
            throw GLBError.outOfBounds("accessor \(index)")
        }
        let accessor = accessors[index]
        guard let viewIndex = accessor.bufferView, let views = gltf.bufferViews, views.indices.contains(viewIndex) else {
            throw GLBError.unsupported("accessor sin bufferView")
        }
        let view = views[viewIndex]
        let comps = try GLBFile.components(accessor.type)
        let stride = view.byteStride ?? comps * elementSize
        let start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
        if accessor.count > 0 {
            let end = start + stride * (accessor.count - 1) + comps * elementSize
            guard start >= 0, end <= bin.count else { throw GLBError.outOfBounds("accessor \(index)") }
        }
        return (start, stride, accessor.count, comps)
    }

    /// Lee un accessor de coma flotante como lista plana.
    func floats(_ index: Int) throws -> [Float] {
        guard gltf.accessors?[safe: index]?.componentType == 5126 else {
            throw GLBError.unsupported("accessor \(index) no es float")
        }
        let l = try layout(index, elementSize: 4)
        var out = [Float](repeating: 0, count: l.count * l.comps)
        bin.withUnsafeBytes { raw in
            for i in 0..<l.count {
                for c in 0..<l.comps {
                    let bits = raw.loadUnaligned(fromByteOffset: l.start + i * l.stride + c * 4, as: UInt32.self)
                    out[i * l.comps + c] = Float(bitPattern: UInt32(littleEndian: bits))
                }
            }
        }
        return out
    }

    /// Lee un accessor de índices (8, 16 o 32 bits sin signo).
    func indices(_ index: Int) throws -> [UInt32] {
        guard let type = gltf.accessors?[safe: index]?.componentType else { throw GLBError.outOfBounds("accessor \(index)") }
        let size: Int
        switch type {
        case 5121: size = 1
        case 5123: size = 2
        case 5125: size = 4
        default: throw GLBError.unsupported("índices de tipo \(type)")
        }
        let l = try layout(index, elementSize: size)
        var out = [UInt32](repeating: 0, count: l.count)
        bin.withUnsafeBytes { raw in
            for i in 0..<l.count {
                let at = l.start + i * l.stride
                switch size {
                case 1: out[i] = UInt32(raw.load(fromByteOffset: at, as: UInt8.self))
                case 2: out[i] = UInt32(UInt16(littleEndian: raw.loadUnaligned(fromByteOffset: at, as: UInt16.self)))
                default: out[i] = UInt32(littleEndian: raw.loadUnaligned(fromByteOffset: at, as: UInt32.self))
                }
            }
        }
        return out
    }
}

extension Array {
    subscript(safe index: Int) -> Element? { indices.contains(index) ? self[index] : nil }
}
