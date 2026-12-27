/// «Jardín de colores»: unir plantas iguales vecinas para completar tres encargos. Lógica pura y determinista.
/// Se juega por movimientos, sin prisa: el tiempo solo se mide para validar el resultado.
public struct GardenGame: MiniGameSession, Equatable {
    /// `seed` une cualquier planta: aparece al hacer una cadena larga.
    public enum Plant: String, CaseIterable, Sendable { case leaf, mushroom, flower, berry, acorn, seed }

    public struct Cell: Equatable, Sendable {
        public var id: Int
        public var plant: Plant
    }

    public struct Order: Equatable, Sendable {
        public var plant: Plant
        public var target: Int
        public var left: Int
    }

    public enum Event: Equatable, Sendable {
        case linked(Int)
        case harvested(count: Int, points: Int)
        case seedGrown, orderDone, shuffled
        case finished(won: Bool)
    }

    public static let gameID = "jardin_colores"
    public static let columns = 6
    public static let rows = 7
    public static let startMoves = 18
    public static let orderTarget = 13
    public static let minChain = 3
    static let seedChain = 6
    /// Más plantas en una cadena siguen contando para el encargo, pero no dan más puntos.
    static let maxScoredChain = 10
    static let settleSeconds = 0.4
    static let endSeconds = 0.8
    static let kinds: [Plant] = [.leaf, .mushroom, .flower, .berry, .acorn]

    public private(set) var cells: [Cell] = []
    public private(set) var path: [Int] = []
    public private(set) var orders: [Order] = []
    public private(set) var moves = GardenGame.startMoves
    public private(set) var score = 0
    public private(set) var elapsed: Double = 0
    public private(set) var isFinished = false
    private var ending: Double?
    private var settling: Double = 0
    private var nextID = 0
    private var rng: SeededRNG

    public var won: Bool { orders.allSatisfy { $0.left == 0 } }

    public init(seed: UInt64, extraMoves: Int = 0) {
        self.init(seed: seed, target: GardenGame.orderTarget)
        moves += max(0, extraMoves)
    }

    init(seed: UInt64, target: Int) {
        rng = SeededRNG(seed: seed)
        for _ in 0..<(GardenGame.columns * GardenGame.rows) { cells.append(newCell()) }
        var kinds = GardenGame.kinds
        for _ in 0..<3 {
            orders.append(Order(plant: kinds.remove(at: rng.nextInt(in: 0...(kinds.count - 1))), target: target, left: target))
        }
        while !hasMove { shuffle() }
    }

    private mutating func newCell() -> Cell {
        nextID += 1
        return Cell(id: nextID, plant: GardenGame.kinds[rng.nextInt(in: 0...(GardenGame.kinds.count - 1))])
    }

    static func neighbours(_ index: Int) -> [Int] {
        let column = index % columns, row = index / columns
        var out: [Int] = []
        for dy in -1...1 {
            for dx in -1...1 where dx != 0 || dy != 0 {
                let x = column + dx, y = row + dy
                if (0..<columns).contains(x), (0..<rows).contains(y) { out.append(y * columns + x) }
            }
        }
        return out
    }

    /// Planta de la cadena: la primera que no sea semilla.
    private func kind(of path: [Int]) -> Plant? { path.map { cells[$0].plant }.first { $0 != .seed } }

    private func fits(_ index: Int, _ path: [Int]) -> Bool {
        guard let last = path.last, !path.contains(index), GardenGame.neighbours(last).contains(index) else { return false }
        guard cells[index].plant != .seed, let kind = kind(of: path) else { return true }
        return cells[index].plant == kind
    }

    /// ¿Queda alguna cadena posible?
    var hasMove: Bool {
        func search(_ path: [Int]) -> Bool {
            path.count >= GardenGame.minChain || GardenGame.neighbours(path[path.count - 1]).contains { fits($0, path) && search(path + [$0]) }
        }
        return cells.indices.contains { search([$0]) }
    }

    private mutating func shuffle() {
        for i in stride(from: cells.count - 1, to: 0, by: -1) { cells.swapAt(i, rng.nextInt(in: 0...i)) }
    }

    private var canPlay: Bool { !isFinished && ending == nil && settling <= 0 }

    public mutating func begin(_ index: Int) -> [Event] {
        guard canPlay, cells.indices.contains(index) else { return [] }
        path = [index]
        return [.linked(1)]
    }

    /// El dedo pasa por una casilla: la añade, o deshace el último paso si vuelve atrás.
    public mutating func extend(_ index: Int) -> [Event] {
        guard canPlay, cells.indices.contains(index), !path.isEmpty else { return [] }
        if path.count >= 2, path[path.count - 2] == index {
            path.removeLast()
            return [.linked(path.count)]
        }
        guard fits(index, path) else { return [] }
        path.append(index)
        return [.linked(path.count)]
    }

    /// Sin arrastrar (teclado o lector de pantalla): se elige casilla a casilla y se repite la última para recoger.
    public mutating func pick(_ index: Int) -> [Event] {
        if index == path.last { return release() }
        let events = extend(index)
        return events.isEmpty ? begin(index) : events
    }

    /// El sistema interrumpe el gesto: no gasta movimiento.
    public mutating func cancel() { path = [] }

    public mutating func release() -> [Event] {
        defer { path = [] }
        guard canPlay, path.count >= GardenGame.minChain else { return [] }
        let count = path.count, last = path[count - 1]
        let points = 3 * min(count, GardenGame.maxScoredChain) - 6
        score += points
        moves -= 1
        var events: [Event] = [.harvested(count: count, points: points)]
        if let kind = kind(of: path), let order = orders.firstIndex(where: { $0.plant == kind && $0.left > 0 }) {
            orders[order].left = max(0, orders[order].left - count)
            if orders[order].left == 0 {
                score += 10
                events.append(.orderDone)
            }
        }
        var removed = Set(path)
        if count >= GardenGame.seedChain {
            nextID += 1
            cells[last] = Cell(id: nextID, plant: .seed)
            removed.remove(last)
            events.append(.seedGrown)
        }
        // Las de arriba caen y entran nuevas por encima.
        for column in 0..<GardenGame.columns {
            var stack = (0..<GardenGame.rows).map { $0 * GardenGame.columns + column }.filter { !removed.contains($0) }.map { cells[$0] }
            while stack.count < GardenGame.rows { stack.insert(newCell(), at: 0) }
            for row in 0..<GardenGame.rows { cells[row * GardenGame.columns + column] = stack[row] }
        }
        settling = GardenGame.settleSeconds
        if won {
            score += 20 + 3 * moves
            ending = GardenGame.endSeconds
        } else if moves == 0 {
            ending = GardenGame.endSeconds
        } else if !hasMove {
            while !hasMove { shuffle() }
            events.append(.shuffled)
        }
        return events
    }

    public mutating func step(_ dt: Double) -> [Event] {
        guard !isFinished, dt.isFinite, dt > 0 else { return [] }
        let dt = min(dt, 0.5)
        elapsed += dt
        settling = max(0, settling - dt)
        guard let left = ending else { return [] }
        ending = left - dt
        guard left - dt <= 0 else { return [] }
        isFinished = true
        return [.finished(won: won)]
    }
}
