#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// «Rocío veloz»: mueve el cuenco para recoger gotas de rocío. Lógica pura y determinista.
/// El campo va de 0 a 1 en ambos ejes; y crece hacia abajo.
public struct RainGame: Equatable, Sendable {
    public enum DropKind: String, Sendable { case clean, golden, mud }

    public struct Drop: Equatable, Sendable, Identifiable {
        public var id: Int
        public var x: Double
        public var y: Double
        public var speed: Double
        public var kind: DropKind
    }

    public enum Event: Equatable, Sendable {
        case caught(DropKind, points: Int, x: Double)
        case missed(DropKind, x: Double)
        case comboBonus(Int)
        case finished
    }

    public static let duration: Double = 45
    public static let bowlY: Double = 0.84
    public static let bowlHalfWidth: Double = 0.115
    /// Medio ancho del cuenco de esta partida.
    public let bowlHalf: Double
    public static let gameID = "rocio_veloz"

    public private(set) var drops: [Drop] = []
    public private(set) var score = 0
    public private(set) var combo = 0
    public private(set) var bestCombo = 0
    public private(set) var caught = 0
    public private(set) var elapsed: Double = 0
    public private(set) var bowlX: Double = 0.5
    public private(set) var isFinished = false
    var rng: SeededRNG
    var nextID = 0
    var spawnIn: Double = 0.6

    public init(seed: UInt64, bowlScale: Double = 1) {
        bowlHalf = RainGame.bowlHalfWidth * bowlScale
        rng = SeededRNG(seed: seed)
    }

    public var remaining: Double { max(0, RainGame.duration - elapsed) }
    /// 0 al empezar, 1 al final: sube el ritmo de forma gradual.
    public var intensity: Double { (elapsed / RainGame.duration).clamped(0, 1) }

    public mutating func moveBowl(to x: Double) {
        guard x.isFinite else { return }
        bowlX = x.clamped(bowlHalf * 0.6, 1 - bowlHalf * 0.6)
    }

    /// Avanza la partida. Pasos largos se subdividen para no atravesar el cuenco.
    public mutating func step(_ dt: Double) -> [Event] {
        guard !isFinished, dt.isFinite, dt > 0 else { return [] }
        var events: [Event] = []
        var left = min(dt, 0.5)
        while left > 0, !isFinished {
            let h = min(left, 1.0 / 60)
            left -= h
            advance(h, &events)
        }
        return events
    }

    private mutating func advance(_ h: Double, _ events: inout [Event]) {
        elapsed += h
        spawnIn -= h
        if spawnIn <= 0, elapsed < RainGame.duration - 1.2 {
            let roll = rng.nextDouble()
            let kind: DropKind = roll < 0.07 ? .golden : (roll < 0.07 + 0.12 + 0.1 * intensity ? .mud : .clean)
            let speed = 0.34 + 0.3 * intensity + rng.nextDouble(in: 0...0.12)
            drops.append(Drop(id: nextID, x: rng.nextDouble(in: 0.08...0.92), y: -0.05, speed: speed, kind: kind))
            nextID += 1
            spawnIn = (0.95 - 0.45 * intensity) * rng.nextDouble(in: 0.75...1.25)
        }
        var kept: [Drop] = []
        for var drop in drops {
            let previous = drop.y
            drop.y += drop.speed * h
            if previous < RainGame.bowlY, drop.y >= RainGame.bowlY, abs(drop.x - bowlX) <= bowlHalf {
                switch drop.kind {
                case .clean, .golden:
                    let points = drop.kind == .golden ? 5 : 1
                    score += points
                    caught += 1
                    combo += 1
                    bestCombo = max(bestCombo, combo)
                    events.append(.caught(drop.kind, points: points, x: drop.x))
                    if combo % 5 == 0 {
                        score += 2
                        events.append(.comboBonus(combo))
                    }
                case .mud:
                    score = max(0, score - 2)
                    combo = 0
                    events.append(.caught(.mud, points: -2, x: drop.x))
                }
                continue
            }
            if drop.y > 1.06 {
                if drop.kind != .mud { combo = 0 }
                events.append(.missed(drop.kind, x: drop.x))
                continue
            }
            kept.append(drop)
        }
        drops = kept
        if elapsed >= RainGame.duration {
            isFinished = true
            drops = []
            events.append(.finished)
        }
    }
}
