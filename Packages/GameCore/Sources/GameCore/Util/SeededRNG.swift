#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Generador pseudoaleatorio determinista (SplitMix64), persistible y testeable.
/// Toda decisión de juego con azar pasa por aquí; las vistas nunca llaman a `random()`.
public struct SeededRNG: Codable, Equatable, Sendable {
    public private(set) var state: UInt64

    public init(seed: UInt64) {
        self.state = seed &+ 0x9E37_79B9_7F4A_7C15
    }

    public mutating func nextUInt64() -> UInt64 {
        state = state &+ 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }

    /// Valor uniforme en [0, 1).
    public mutating func nextDouble() -> Double {
        Double(nextUInt64() >> 11) * (1.0 / 9_007_199_254_740_992.0)
    }

    public mutating func nextDouble(in range: ClosedRange<Double>) -> Double {
        range.lowerBound + (range.upperBound - range.lowerBound) * nextDouble()
    }

    public mutating func nextInt(in range: ClosedRange<Int>) -> Int {
        let span = UInt64(range.upperBound - range.lowerBound + 1)
        return range.lowerBound + Int(nextUInt64() % span)
    }

    public mutating func chance(_ probability: Double) -> Bool {
        nextDouble() < probability
    }

    public mutating func pick<T>(_ items: [T]) -> T? {
        guard !items.isEmpty else { return nil }
        return items[nextInt(in: 0...(items.count - 1))]
    }

    /// Flujo independiente derivado de una etiqueta: no consume estado del original.
    public func derived(_ label: String) -> SeededRNG {
        SeededRNG(seed: state ^ StableHash.fnv1a(label))
    }
}

public enum StableHash {
    /// FNV-1a de 64 bits. Estable entre plataformas y ejecuciones (a diferencia de `Hasher`).
    public static func fnv1a(_ string: String) -> UInt64 {
        fnv1a(Array(string.utf8))
    }

    public static func fnv1a(_ bytes: [UInt8]) -> UInt64 {
        var hash: UInt64 = 0xCBF2_9CE4_8422_2325
        for byte in bytes {
            hash ^= UInt64(byte)
            hash = hash &* 0x0000_0100_0000_01B3
        }
        return hash
    }

    /// Valor estable en [0, 1) a partir de una etiqueta.
    public static func unit(_ string: String) -> Double {
        Double(fnv1a(string) >> 11) * (1.0 / 9_007_199_254_740_992.0)
    }
}

extension Double {
    /// Limita a un rango y neutraliza valores no finitos.
    public func clamped(_ lower: Double, _ upper: Double) -> Double {
        guard isFinite else { return lower }
        return Swift.min(upper, Swift.max(lower, self))
    }
}

extension SeededRNG {
    /// UUID determinista: los identificadores de diario y momentos no dependen del azar del sistema.
    public mutating func nextUUID() -> UUID {
        let a = nextUInt64(), b = nextUInt64()
        var bytes = [UInt8](repeating: 0, count: 16)
        for i in 0..<8 {
            bytes[i] = UInt8((a >> (UInt64(i) * 8)) & 0xFF)
            bytes[8 + i] = UInt8((b >> (UInt64(i) * 8)) & 0xFF)
        }
        bytes[6] = (bytes[6] & 0x0F) | 0x40
        bytes[8] = (bytes[8] & 0x3F) | 0x80
        return UUID(uuid: (bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
                           bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]))
    }
}
