/// Lo que comparten todos los minijuegos: el puente solo necesita esto para dar la recompensa.
public protocol MiniGameSession: Sendable {
    static var gameID: String { get }
    var score: Int { get }
    var elapsed: Double { get }
    var isFinished: Bool { get }
}

extension RainGame: MiniGameSession {}

/// «Bosque de memoria»: emparejar símbolos naturales en tres niveles. Lógica pura y determinista.
/// El tiempo no corre mientras se enseñan las cartas ni al cambiar de nivel.
public struct MemoryGame: MiniGameSession, Equatable {
    public enum Symbol: String, CaseIterable, Sendable { case leaf, mushroom, acorn, flower, berry, shell, moon, drop }
    public enum Phase: String, Sendable { case preview, play, cleared, finished }

    public struct Card: Equatable, Sendable {
        public var symbol: Symbol
        public var isUp = true
        public var isMatched = false
    }

    public enum Event: Equatable, Sendable {
        case flipped, missed, finished
        case matched(points: Int)
        case levelCleared
        case levelStarted(Int)
    }

    public static let gameID = "bosque_memoria"
    public static let pairsPerLevel = [4, 6, 8]
    public static let duration: Double = 120
    /// Pausa mínima entre toques: ninguna persona baja de aquí, y acota la puntuación por segundo.
    static let tapGap = 0.12
    static let missSeconds = 0.8
    static let clearedSeconds = 0.9

    public private(set) var cards: [Card] = []
    public private(set) var level = 0
    public private(set) var phase = Phase.preview
    public private(set) var score = 0
    public private(set) var streak = 0
    public private(set) var elapsed: Double = 0
    public private(set) var remaining = MemoryGame.duration
    private var phaseLeft: Double = 0
    private var missLeft: Double = 0
    private var sinceTap: Double = 1
    private let previewScale: Double
    private var rng: SeededRNG

    public var isFinished: Bool { phase == .finished }

    public init(seed: UInt64, previewScale: Double = 1) {
        self.previewScale = previewScale
        rng = SeededRNG(seed: seed)
        deal()
    }

    private var openCards: [Int] { cards.indices.filter { cards[$0].isUp && !cards[$0].isMatched } }

    private mutating func deal() {
        func shuffled<T>(_ items: [T], _ rng: inout SeededRNG) -> [T] {
            var items = items
            for i in stride(from: items.count - 1, to: 0, by: -1) { items.swapAt(i, rng.nextInt(in: 0...i)) }
            return items
        }
        let symbols = shuffled(Symbol.allCases, &rng).prefix(MemoryGame.pairsPerLevel[level])
        cards = shuffled(Array(symbols) + Array(symbols), &rng).map { Card(symbol: $0) }
        phase = .preview
        phaseLeft = (1.6 + 0.2 * Double(symbols.count)) * previewScale
        missLeft = 0
    }

    private mutating func hideOpenCards() {
        for index in openCards { cards[index].isUp = false }
        missLeft = 0
    }

    public mutating func tap(_ index: Int) -> [Event] {
        guard phase == .play, cards.indices.contains(index), !cards[index].isMatched, sinceTap >= MemoryGame.tapGap else { return [] }
        // Tras un fallo no hace falta esperar: tocar otra carta recoge las dos anteriores.
        if missLeft > 0 { hideOpenCards() }
        guard !cards[index].isUp else { return [] }
        sinceTap = 0
        let first = openCards.first
        cards[index].isUp = true
        guard let first else { return [.flipped] }
        guard cards[first].symbol == cards[index].symbol else {
            streak = 0
            missLeft = MemoryGame.missSeconds
            return [.flipped, .missed]
        }
        cards[first].isMatched = true
        cards[index].isMatched = true
        // Encadenar aciertos suma un poco más, con tope. Fallar no resta.
        let points = 4 + min(streak, 3)
        streak += 1
        score += points
        var events: [Event] = [.flipped, .matched(points: points)]
        if cards.allSatisfy(\.isMatched) {
            score += 5
            phase = .cleared
            phaseLeft = MemoryGame.clearedSeconds
            events.append(.levelCleared)
        }
        return events
    }

    public mutating func step(_ dt: Double) -> [Event] {
        guard phase != .finished, dt.isFinite, dt > 0 else { return [] }
        let dt = min(dt, 0.5)
        elapsed += dt
        sinceTap += dt
        switch phase {
        case .preview:
            phaseLeft -= dt
            guard phaseLeft <= 0 else { return [] }
            for index in cards.indices { cards[index].isUp = false }
            phase = .play
            return [.levelStarted(level + 1)]
        case .cleared:
            phaseLeft -= dt
            guard phaseLeft <= 0 else { return [] }
            if level + 1 < MemoryGame.pairsPerLevel.count {
                level += 1
                deal()
                return []
            }
            score += Int(remaining / 10)
            phase = .finished
            return [.finished]
        case .play:
            if missLeft > 0 {
                missLeft -= dt
                if missLeft <= 0 { hideOpenCards() }
            }
            remaining = max(0, remaining - dt)
            guard remaining <= 0 else { return [] }
            phase = .finished
            return [.finished]
        case .finished:
            return []
        }
    }
}
