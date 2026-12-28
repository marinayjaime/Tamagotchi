#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Plato hecho a cuatro manos.
public struct HandDish: Codable, Equatable, Sendable {
    public var food: String
    public var stars: Int
    public init(food: String, stars: Int) { self.food = food; self.stars = stars }
}

/// «A la cazuela»: cortar, remover, cuidar el fuego y sazonar. Con receta gasta sus ingredientes y sale el plato; sin ella es una sopa de prueba.
/// Lógica pura y determinista.
public struct CookGame: MiniGameSession, Equatable {
    public enum Phase: String, Sendable { case chop, stir, heat, season, done }
    public enum Grade: String, Sendable { case perfect, good, poor }
    public enum Event: Equatable, Sendable {
        case cut(item: Int, mark: Int, Grade)
        case sliced(item: Int)
        case phase(Phase)
        case splash
        case sticking
        case tempo(Int)
        case tooHot
        case tooCold
        case pinch(Grade)
        case finished
    }

    public static let gameID = "a_la_cazuela"
    public let rules: Balance.CookingRules
    /// Plato que saldrá, o nada si es de prueba.
    public let dish: String?
    /// Lo que se corta, por orden.
    public let items: [String]
    public let marks: [[Double]]
    public private(set) var cuts: [[Double?]]
    public private(set) var phase = Phase.chop
    public private(set) var item = 0
    /// Avance de la fase en curso, de 0 a 1.
    public private(set) var progress: Double = 0
    public private(set) var speed: Double = 0
    public private(set) var tempo = 0
    public private(set) var heat: Double = 0.15
    public private(set) var zone: Double = 0.5
    public private(set) var swing: Double = 0
    public private(set) var pinches: [Double] = []
    public private(set) var score = 0
    public private(set) var elapsed: Double = 0
    public private(set) var isFinished = false
    private var clock: Double = 0
    private var angle: Double?
    private var turned: Double = 0
    private var holding = false
    private var warned: Double = 0
    private var inZone: Double = 0
    private var active: Double = 0
    private var parts: [Double] = []
    private var flow: Double = 0
    private let wave: (Double, Double, Double)

    public static func == (a: CookGame, b: CookGame) -> Bool { a.elapsed == b.elapsed && a.score == b.score && a.phase == b.phase && a.cuts == b.cuts && a.progress == b.progress }

    /// Ritmos de remover, en vueltas por segundo: [mínimo, máximo].
    static let tempos = [(0.35, 0.95), (0.95, 1.9), (0.35, 0.95)]

    public init(seed: UInt64, rules: Balance.CookingRules, dish: String?, items: [String], level: Int) {
        var rng = SeededRNG(seed: seed)
        self.rules = rules
        self.dish = dish
        self.items = items.isEmpty ? ["huerto_zanahoria"] : Array(items.prefix(3))
        let count = min(rules.cutsMax, rules.cuts + level / max(1, rules.cutsPerLevels))
        var rows: [[Double]] = []
        for _ in self.items {
            var row: [Double] = []
            for i in 0..<count {
                let even: Double = (Double(i) + 0.5) / Double(count) * 2 - 1
                row.append(even * 0.78 + (rng.nextDouble() - 0.5) * 0.09)
            }
            rows.append(row)
        }
        marks = rows
        cuts = marks.map { $0.map { _ in nil } }
        wave = (rng.nextDouble() * 6, 0.55 + rng.nextDouble() * 0.2, 0.95 + rng.nextDouble() * 0.4)
    }

    /// De 0 a 1: media de las cuatro fases.
    public var quality: Double { parts.isEmpty ? 0 : parts.reduce(0, +) / Double(parts.count) }
    public var stars: Int { rules.stars.filter { quality >= $0 }.count }
    public var band: (low: Double, high: Double) { CookGame.tempos[min(tempo, 2)] }

    // MARK: Dedo

    /// Corte en `x`, de -1 a 1 a lo largo de la pieza.
    public mutating func cut(_ x: Double) -> [Event] {
        guard !isFinished, phase == .chop, x.isFinite, abs(x) <= 1.15 else { return [] }
        let open = marks[item].indices.filter { cuts[item][$0] == nil }
        guard let mark = open.min(by: { abs(marks[item][$0] - x) < abs(marks[item][$1] - x) }) else { return [] }
        let gap = abs(marks[item][mark] - x), grade: Grade = gap <= rules.cutPerfect ? .perfect : gap <= rules.cutGood ? .good : .poor
        // El corte se queda entre sus vecinos: dos no se cruzan.
        cuts[item][mark] = grade == .poor ? marks[item][mark] + (x > marks[item][mark] ? 1 : -1) * rules.cutGood : x
        score += [.perfect: 3, .good: 2, .poor: 1][grade]!
        active += [.perfect: 1, .good: 0.7, .poor: 0.25][grade]!
        progress = Double(cuts.joined().filter { $0 != nil }.count) / Double(marks.joined().count)
        var out = [Event.cut(item: item, mark: mark, grade)]
        if open.count == 1 {
            out.append(.sliced(item: item))
            if item + 1 < items.count { item += 1 } else { close(active / Double(marks.joined().count), .stir, &out) }
        }
        return out
    }
    /// Ángulo del dedo alrededor de la olla; sin dedo, nada.
    public mutating func stir(_ angle: Double?) {
        guard phase == .stir else { return }
        guard let angle, angle.isFinite else { self.angle = nil; return }
        if let old = self.angle {
            var d = (angle - old).truncatingRemainder(dividingBy: 2 * .pi)
            if d > .pi { d -= 2 * .pi } else if d < -.pi { d += 2 * .pi }
            turned += abs(d)
        }
        self.angle = angle
    }
    public mutating func hold(_ on: Bool) { holding = on }
    public mutating func tap() -> [Event] {
        guard !isFinished, phase == .season, clock > 0.35 else { return [] }
        let gap = abs(swing), grade: Grade = gap < 0.2 ? .perfect : gap < 0.45 ? .good : .poor
        pinches.append(swing)
        score += [.perfect: 6, .good: 4, .poor: 1][grade]!
        active += [.perfect: 1, .good: 0.7, .poor: 0.2][grade]!
        clock = 0
        progress = Double(pinches.count) / Double(rules.pinches)
        var out = [Event.pinch(grade)]
        if pinches.count >= rules.pinches { close(active / Double(rules.pinches), .done, &out); isFinished = true; out.append(.finished) }
        return out
    }

    private mutating func close(_ part: Double, _ next: Phase, _ out: inout [Event]) {
        parts.append(part.clamped(0, 1))
        phase = next
        progress = 0
        clock = 0
        active = 0
        inZone = 0
        warned = 0
        holding = false
        if next != .done { out.append(.phase(next)) }
    }

    // MARK: Tiempo

    public mutating func step(_ dt: Double) -> [Event] {
        guard !isFinished, dt.isFinite, dt > 0 else { return [] }
        let dt = min(dt, 0.1)
        var out: [Event] = []
        elapsed += dt
        clock += dt
        warned -= dt
        switch phase {
        case .chop, .done: break
        case .stir:
            speed += (turned / dt / (2 * .pi) - speed) * min(1, dt * 5)
            turned = 0
            let next = min(2, Int(progress * 3))
            if next != tempo { tempo = next; out.append(.tempo(next)) }
            guard speed > 0.06 else { break }
            active += dt
            let (low, high) = band
            if speed >= low, speed <= high { inZone += dt; progress += dt / rules.stirSeconds }
            else {
                progress += dt / rules.stirSeconds * 0.3
                if warned <= 0 { warned = 1.1; out.append(speed > high ? .splash : .sticking) }
            }
            if progress >= 1 {
                let part = min(1, inZone / max(0.1, active) * 1.12)
                score += Int((part * 24).rounded())
                close(part, .heat, &out)
            }
        case .heat:
            // El fuego tiene inercia: tarda en subir y en bajar.
            flow += ((holding ? 0.52 : -0.4) - flow) * min(1, dt * 4)
            heat = (heat + flow * dt).clamped(0, 1)
            if heat <= 0 || heat >= 1 { flow = 0 }
            zone = 0.52 + 0.24 * sin(elapsed * wave.1 + wave.0) + 0.07 * sin(elapsed * wave.2)
            active += dt
            if abs(heat - zone) <= rules.heatWidth / 2 { inZone += dt; progress += dt / rules.heatSeconds }
            else if warned <= 0, clock > 2 { warned = 1.6; out.append(heat > zone ? .tooHot : .tooCold) }
            if progress >= 1 {
                // Lo que se tarde en coger el punto al principio no cuenta.
                let part = (inZone / max(0.1, active - 2.5)).clamped(0, 1)
                score += Int((part * 24).rounded())
                close(part, .season, &out)
            }
        case .season:
            swing = sin(elapsed * (2.1 + 0.35 * Double(pinches.count)))
        }
        return out
    }
}
