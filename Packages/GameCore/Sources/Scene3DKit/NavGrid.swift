#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Suelo transitable de un escenario: una cuadrícula con lo que está libre y a qué distancia queda el obstáculo más cercano.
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
        // Transformada de distancia en dos pasadas (vecinos rectos y diagonales).
        let far: Float = 1e6, diagonal = cell * 1.41421356
        var d = free.map { $0 ? far : 0 }
        func at(_ c: Int, _ r: Int) -> Float { c < 0 || r < 0 || c >= cols || r >= rows ? 0 : d[r * cols + c] }
        for r in 0..<rows { for c in 0..<cols where d[r * cols + c] > 0 {
            d[r * cols + c] = min(at(c - 1, r) + cell, at(c, r - 1) + cell, at(c - 1, r - 1) + diagonal, at(c + 1, r - 1) + diagonal)
        } }
        for r in stride(from: rows - 1, through: 0, by: -1) { for c in stride(from: cols - 1, through: 0, by: -1) where d[r * cols + c] > 0 {
            d[r * cols + c] = min(d[r * cols + c], at(c + 1, r) + cell, at(c, r + 1) + cell, at(c + 1, r + 1) + diagonal, at(c - 1, r + 1) + diagonal)
        } }
        clearance = d
    }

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

    /// Celdas a las que se llega desde `start` sin pasar por huecos más estrechos que `radius`.
    private func reachable(from start: Int, radius: Float) -> [Bool] {
        var seen = [Bool](repeating: false, count: clearance.count)
        var queue = [start]
        seen[start] = true
        var head = 0
        while head < queue.count {
            let i = queue[head]; head += 1
            let c = i % cols, r = i / cols
            for (dc, dr) in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)] {
                let nc = c + dc, nr = r + dr
                guard nc >= 0, nr >= 0, nc < cols, nr < rows else { continue }
                let n = nr * cols + nc
                if !seen[n], clearance[n] >= radius { seen[n] = true; queue.append(n) }
            }
        }
        return seen
    }

    /// La zona abierta más grande para ese tamaño: la casa y el jardín. Los huecos sueltos entre muebles no cuentan,
    /// porque de ahí no se podría salir andando.
    private func mainland(radius: Float) -> [Bool] {
        var seen = [Bool](repeating: false, count: clearance.count), best = seen, most = 0
        for i in clearance.indices where clearance[i] >= radius && !seen[i] {
            let zone = reachable(from: i, radius: radius)
            var size = 0
            for j in zone.indices where zone[j] { seen[j] = true; size += 1 }
            if size > most { most = size; best = zone }
        }
        return best
    }

    private func nearest(to p: V3, where allowed: (Int) -> Bool) -> Int? {
        var best: Int?, bestDistance = Float.infinity
        for i in clearance.indices where allowed(i) {
            let q = center(i, y: 0), d = (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z)
            if d < bestDistance { bestDistance = d; best = i }
        }
        return best
    }

    /// El punto pedido o, si ahí no cabe, el libre más cercano.
    public func settle(_ p: V3, radius: Float) -> V3 {
        let zone = mainland(radius: radius)
        if isFree(p, radius: radius), { let (c, r) = index(p); return zone[r * cols + c] }() { return p }
        guard let i = nearest(to: p, where: { zone[$0] }) else { return p }
        return center(i, y: p.y)
    }

    /// Camino que rodea los obstáculos. Termina en el punto alcanzable más cercano al destino.
    public func path(from start: V3, to goal: V3, radius: Float) -> [V3] {
        let zone = mainland(radius: radius)
        guard let from = nearest(to: start, where: { zone[$0] }) else { return [goal] }
        let goalFree = isFree(goal, radius: radius) && { let (c, r) = index(goal); return zone[r * cols + c] }()
        guard let to = goalFree ? { let (c, r) = index(goal); return r * cols + c }() : nearest(to: goal, where: { zone[$0] }) else { return [] }
        let end = goalFree ? goal : center(to, y: goal.y)
        let origin = isFree(start, radius: radius) ? start : center(from, y: goal.y)
        if clear(origin, end, radius: radius) { return isFree(start, radius: radius) ? [end] : [origin, end] }

        // A* en ocho direcciones con cola por montículo.
        var cost = [Float](repeating: .infinity, count: clearance.count), parent = [Int](repeating: -1, count: clearance.count)
        var heap: [(Float, Int)] = []
        func push(_ item: (Float, Int)) {
            heap.append(item)
            var i = heap.count - 1
            while i > 0, heap[(i - 1) / 2].0 > heap[i].0 { heap.swapAt(i, (i - 1) / 2); i = (i - 1) / 2 }
        }
        func pop() -> (Float, Int) {
            let top = heap[0], last = heap.removeLast()
            guard !heap.isEmpty else { return top }
            heap[0] = last
            var i = 0
            while true {
                var k = i
                for child in [2 * i + 1, 2 * i + 2] where child < heap.count && heap[child].0 < heap[k].0 { k = child }
                if k == i { return top }
                heap.swapAt(i, k); i = k
            }
        }
        func guess(_ i: Int) -> Float { let a = center(i, y: 0), b = center(to, y: 0); return a.groundDistance(to: b) }
        cost[from] = 0
        push((guess(from), from))
        while !heap.isEmpty {
            let (estimate, i) = pop()
            if i == to { break }
            if estimate > cost[i] + guess(i) + 1e-3 { continue }
            let c = i % cols, r = i / cols
            for dr in -1...1 { for dc in -1...1 where dr != 0 || dc != 0 {
                let nc = c + dc, nr = r + dr
                guard nc >= 0, nr >= 0, nc < cols, nr < rows else { continue }
                let n = nr * cols + nc
                guard clearance[n] >= radius, clearance[r * cols + nc] >= radius, clearance[nr * cols + c] >= radius else { continue }
                let next = cost[i] + cell * (dr != 0 && dc != 0 ? 1.41421356 : 1)
                if next < cost[n] - 1e-5 { cost[n] = next; parent[n] = i; push((next + guess(n), n)) }
            } }
        }
        guard parent[to] >= 0 else { return [end] }
        var cells = [to]
        while let i = cells.last, parent[i] >= 0 { cells.append(parent[i]) }
        var points = cells.reversed().map { center($0, y: goal.y) }
        points[0] = origin
        points[points.count - 1] = end
        // Se quitan los puntos intermedios que sobran: la criatura camina en tramos rectos, no en escalera.
        var out: [V3] = isFree(start, radius: radius) ? [] : [origin]
        var i = 0
        while i < points.count - 1 {
            var j = points.count - 1
            while j > i + 1, !clear(points[i], points[j], radius: radius) { j -= 1 }
            out.append(points[j])
            i = j
        }
        return out
    }

    private func clear(_ a: V3, _ b: V3, radius: Float) -> Bool {
        let distance = a.groundDistance(to: b), n = max(1, Int(distance / (cell * 0.5)))
        for i in 0...n where !isFree(a.mix(b, Float(i) / Float(n)), radius: radius) { return false }
        return true
    }
}
