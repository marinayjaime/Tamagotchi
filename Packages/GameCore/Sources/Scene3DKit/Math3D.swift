#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Vector de tres componentes. Ejes como en glTF: X derecha, Y arriba, +Z hacia delante.
public struct V3: Equatable, Sendable {
    public var x: Float
    public var y: Float
    public var z: Float

    public init(_ x: Float, _ y: Float, _ z: Float) {
        self.x = x; self.y = y; self.z = z
    }

    public static let zero = V3(0, 0, 0)
    public static let one = V3(1, 1, 1)

    public static func + (a: V3, b: V3) -> V3 { V3(a.x + b.x, a.y + b.y, a.z + b.z) }
    public static func - (a: V3, b: V3) -> V3 { V3(a.x - b.x, a.y - b.y, a.z - b.z) }
    public static func * (a: V3, k: Float) -> V3 { V3(a.x * k, a.y * k, a.z * k) }

    public var length: Float { (x * x + y * y + z * z).squareRoot() }
    public var normalized: V3 {
        let l = length
        return l > 1e-12 ? V3(x / l, y / l, z / l) : V3(0, 1, 0)
    }

    public func mix(_ other: V3, _ w: Float) -> V3 {
        V3(x + (other.x - x) * w, y + (other.y - y) * w, z + (other.z - z) * w)
    }

    /// Distancia sobre el suelo (ignora la altura).
    public func groundDistance(to other: V3) -> Float {
        let dx = other.x - x, dz = other.z - z
        return (dx * dx + dz * dz).squareRoot()
    }
}

/// Cuaternión unitario (x, y, z, w), como en glTF.
public struct Quat: Equatable, Sendable {
    public var x: Float
    public var y: Float
    public var z: Float
    public var w: Float

    public init(_ x: Float, _ y: Float, _ z: Float, _ w: Float) {
        self.x = x; self.y = y; self.z = z; self.w = w
    }

    public static let identity = Quat(0, 0, 0, 1)

    /// Giro alrededor del eje vertical. Con 0 el modelo mira a +Z.
    public init(yaw: Float) {
        self.init(0, sin(yaw / 2), 0, cos(yaw / 2))
    }

    public var normalized: Quat {
        let l = (x * x + y * y + z * z + w * w).squareRoot()
        return l > 1e-12 ? Quat(x / l, y / l, z / l, w / l) : .identity
    }

    public static func slerp(_ a: Quat, _ b: Quat, _ t: Float) -> Quat {
        var bx = b.x, by = b.y, bz = b.z, bw = b.w
        var dot = a.x * bx + a.y * by + a.z * bz + a.w * bw
        if dot < 0 { dot = -dot; bx = -bx; by = -by; bz = -bz; bw = -bw }
        if dot > 0.9995 {
            return Quat(a.x + (bx - a.x) * t, a.y + (by - a.y) * t, a.z + (bz - a.z) * t, a.w + (bw - a.w) * t).normalized
        }
        let theta = acos(min(1, dot))
        let s = sin(theta)
        let wa = sin((1 - t) * theta) / s, wb = sin(t * theta) / s
        return Quat(a.x * wa + bx * wb, a.y * wa + by * wb, a.z * wa + bz * wb, a.w * wa + bw * wb)
    }
}

/// Traslación, rotación y escala de un nodo respecto a su padre.
public struct TRS: Equatable, Sendable {
    public var t: V3
    public var r: Quat
    public var s: V3

    public init(t: V3 = .zero, r: Quat = .identity, s: V3 = .one) {
        self.t = t; self.r = r; self.s = s
    }

    public static let identity = TRS()

    public func mix(_ other: TRS, _ w: Float) -> TRS {
        TRS(t: t.mix(other.t, w), r: Quat.slerp(r, other.r, w), s: s.mix(other.s, w))
    }

    public var matrix: Mat4 {
        let x = r.x, y = r.y, z = r.z, w = r.w
        let xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z
        return Mat4([
            (1 - 2 * (yy + zz)) * s.x, (2 * (xy + wz)) * s.x, (2 * (xz - wy)) * s.x, 0,
            (2 * (xy - wz)) * s.y, (1 - 2 * (xx + zz)) * s.y, (2 * (yz + wx)) * s.y, 0,
            (2 * (xz + wy)) * s.z, (2 * (yz - wx)) * s.z, (1 - 2 * (xx + yy)) * s.z, 0,
            t.x, t.y, t.z, 1,
        ])
    }
}

/// Matriz 4×4 en orden de columnas, como en glTF.
public struct Mat4: Equatable, Sendable {
    public var m: [Float]

    public init(_ m: [Float]) {
        precondition(m.count == 16)
        self.m = m
    }

    public static let identity = Mat4([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

    public static func * (a: Mat4, b: Mat4) -> Mat4 {
        var r = [Float](repeating: 0, count: 16)
        for c in 0..<4 {
            for row in 0..<4 {
                var sum: Float = 0
                for k in 0..<4 { sum += a.m[k * 4 + row] * b.m[c * 4 + k] }
                r[c * 4 + row] = sum
            }
        }
        return Mat4(r)
    }

    public func point(_ p: V3) -> V3 {
        V3(m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12],
           m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13],
           m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14])
    }

    public var translation: V3 { V3(m[12], m[13], m[14]) }

    /// Determinante de la parte 3×3. Negativo si la transformación refleja.
    public var determinant3: Float {
        m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2])
    }

    /// Matriz para normales (cofactores de la parte 3×3), en orden de columnas.
    public var normalMatrix: [Float] {
        let a = m[0], b = m[4], c = m[8]
        let d = m[1], e = m[5], f = m[9]
        let g = m[2], h = m[6], i = m[10]
        let sign: Float = determinant3 < 0 ? -1 : 1
        return [
            (e * i - f * h) * sign, (c * h - b * i) * sign, (b * f - c * e) * sign,
            (f * g - d * i) * sign, (a * i - c * g) * sign, (c * d - a * f) * sign,
            (d * h - e * g) * sign, (b * g - a * h) * sign, (a * e - b * d) * sign,
        ]
    }
}
