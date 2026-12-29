#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore

/// Suelo libre de un escenario: una cuadrícula con lo que está libre y a qué distancia queda el obstáculo más cercano.
/// Se calcula a partir de la geometría real del escenario, así que un escenario nuevo no necesita datos aparte.
public struct NavGrid: Sendable {
    public let x0: Float, z0: Float, cell: Float
    public let cols: Int, rows: Int
    /// Distancia en metros al obstáculo o borde más cercano (0 = ocupado).
    private var clearance: [Float]

    /// `free` va por filas de z; `true` = se puede pisar.
    public init?(x0: Float, z0: Float, cell: Float, cols: Int, rows: Int, free: [Bool]) {
        guard cell > 0.01, cols > 1, rows > 1, cols * rows <= 200_000, free.count == cols * rows, free.contains(true) else { return nil }
        self.x0 = x0; self.z0 = z0; self.cell = cell; self.cols = cols; self.rows = rows
        clearance = Clearance.field(free: free, cols: cols, rows: rows, cell: cell)
    }

    /// Una cifra por celda: `1` se puede pisar.
    public var map: String { String(decoding: clearance.map { $0 > 0 ? UInt8(ascii: "1") : UInt8(ascii: "0") }, as: UTF8.self) }

    /// El mismo suelo con obstáculos sueltos encima (lo que hay que limpiar).
    public func blocking(_ discs: [(at: V3, radius: Float)]) -> NavGrid {
        guard !discs.isEmpty else { return self }
        let free = clearance.indices.map { i in clearance[i] > 0 && !discs.contains { center(i, y: 0).groundDistance(to: $0.at) < $0.radius } }
        return NavGrid(x0: x0, z0: z0, cell: cell, cols: cols, rows: rows, free: free) ?? self
    }

    private func index(_ p: V3) -> (Int, Int) {
        (max(0, min(cols - 1, Int((p.x - x0) / cell))), max(0, min(rows - 1, Int((p.z - z0) / cell))))
    }
    private func center(_ i: Int, y: Float) -> V3 { V3(x0 + (Float(i % cols) + 0.5) * cell, y, z0 + (Float(i / cols) + 0.5) * cell) }

    public func isFree(_ p: V3, radius: Float) -> Bool {
        guard p.x >= x0, p.z >= z0, p.x < x0 + Float(cols) * cell, p.z < z0 + Float(rows) * cell else { return false }
        let (c, r) = index(p)
        return clearance[r * cols + c] >= radius
    }

    /// El punto pedido o, si ahí no cabe, el libre más cercano. Es para colocar, no para ir: aquí nadie anda.
    public func settle(_ p: V3, radius: Float) -> V3 {
        if isFree(p, radius: radius) { return p }
        var best: Int?, least = Float.infinity
        for i in clearance.indices where clearance[i] >= radius {
            let q = center(i, y: 0), d = (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z)
            if d < least { least = d; best = i }
        }
        // Donde no cabe en ninguna parte, el hueco más ancho.
        if best == nil { best = clearance.indices.max { clearance[$0] < clearance[$1] } }
        return best.map { center($0, y: p.y) } ?? p
    }
}
