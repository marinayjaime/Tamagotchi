#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Valor JSON genérico para el puente con el navegador.
public enum J: Codable, Equatable, Sendable {
    case null
    case bool(Bool)
    case num(Double)
    case str(String)
    case arr([J])
    case obj([String: J])

    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let v = try? c.decode(Bool.self) { self = .bool(v) }
        else if let v = try? c.decode(Double.self) { self = .num(v) }
        else if let v = try? c.decode(String.self) { self = .str(v) }
        else if let v = try? c.decode([J].self) { self = .arr(v) }
        else { self = .obj(try c.decode([String: J].self)) }
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .null: try c.encodeNil()
        case let .bool(v): try c.encode(v)
        case let .num(v): try c.encode(v)
        case let .str(v): try c.encode(v)
        case let .arr(v): try c.encode(v)
        case let .obj(v): try c.encode(v)
        }
    }

    public subscript(key: String) -> J {
        if case let .obj(o) = self { return o[key] ?? .null }
        return .null
    }

    public var string: String? { if case let .str(v) = self { return v } else { return nil } }
    public var double: Double? { if case let .num(v) = self { return v } else { return nil } }
    public var int: Int? { double.flatMap { $0.isFinite ? Int($0) : nil } }
    public var bool: Bool? { if case let .bool(v) = self { return v } else { return nil } }
    public var array: [J]? { if case let .arr(v) = self { return v } else { return nil } }
    public var object: [String: J]? { if case let .obj(v) = self { return v } else { return nil } }
}
