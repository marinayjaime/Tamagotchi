#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Pez sacado en una partida.
public struct FishCatch: Codable, Equatable, Sendable {
    public var species: String
    /// Centímetros, con un decimal.
    public var size: Double
}
/// Lo que se recuerda de cada especie.
public struct FishRecord: Codable, Equatable, Sendable {
    public var count = 0
    public var best: Double = 0
    public var firstAt: Date
}

/// «El estanque»: se lanza cerca de una sombra, se espera al tirón de verdad y se recoge sin romper el hilo.
/// Lógica pura y determinista. El estanque mide de -1 a 1 de ancho y de 0 (orilla de ella) a 1 (orilla nuestra) de fondo.
public struct FishingGame: MiniGameSession, Equatable {
    public enum Phase: String, Sendable { case ready, waiting, bite, fight, landed }
    public enum Mood: String, Sendable { case roam, curious, nibble, hooked, fleeing }

    public struct Fish: Equatable, Sendable, Identifiable {
        public var id: Int
        public var species: Int
        public var size: Double
        public var x: Double
        public var y: Double
        public var heading: Double
        public var mood = Mood.roam
        var goal: (x: Double, y: Double) = (0, 0.5)
        var timer: Double = 0
        var nibbles = 0
        public static func == (a: Fish, b: Fish) -> Bool { a.id == b.id && a.x == b.x && a.y == b.y && a.mood == b.mood }
    }

    public enum Event: Equatable, Sendable {
        case cast(x: Double, y: Double)
        case scared
        case curious(id: Int)
        case nibble
        case bite
        case early
        case late
        case hooked
        case pull(Bool)
        case snapped
        case loose
        case caught(species: String, size: Double, points: Int, new: Bool, record: Bool)
        case finished
    }

    public static let gameID = "estanque"
    public let rules: Balance.FishingRules
    let open: [Balance.FishingRules.Species]
    public private(set) var fish: [Fish] = []
    public private(set) var phase = Phase.ready
    public private(set) var float: (x: Double, y: Double) = (0, 0)
    public private(set) var line: Double = 0
    public private(set) var tension: Double = 0
    public private(set) var pulling = false
    public private(set) var caught: [FishCatch] = []
    public private(set) var score = 0
    public private(set) var elapsed: Double = 0
    public private(set) var isFinished = false
    /// Tiempo de juego: enseñar lo pescado no lo gasta.
    public private(set) var used: Double = 0
    private var known: [String: Double]
    private var rng: SeededRNG
    private var nextID = 0
    private var holding = false
    private var clock: Double = 0
    private var rhythm: Double = 0
    private var active: Int?
    private var waitingSpawns: [Double] = []

    public static func == (a: FishingGame, b: FishingGame) -> Bool { a.elapsed == b.elapsed && a.score == b.score && a.fish == b.fish && a.phase == b.phase && a.line == b.line && a.tension == b.tension }

    /// `known`: el mayor de cada especie sacado hasta ahora.
    public init(seed: UInt64, rules: Balance.FishingRules, season: Season, sky: SkyKind, night: Bool, known: [String: Double] = [:]) {
        self.rules = rules
        open = rules.open(season: season, sky: sky, night: night)
        self.known = known
        rng = SeededRNG(seed: seed)
        for _ in 0..<rules.fish { spawn(anywhere: true) }
    }

    public var remaining: Double { max(0, rules.seconds - used) }
    public func species(_ fish: Fish) -> Balance.FishingRules.Species { open[fish.species] }
    public var hooked: Fish? { active.flatMap { id in fish.first { $0.id == id } } }

    private mutating func random(_ a: Double, _ b: Double) -> Double { a + rng.nextDouble() * (b - a) }

    private mutating func spawn(anywhere: Bool) {
        guard !open.isEmpty else { return }
        var roll = rng.nextDouble() * open.reduce(0) { $0 + $1.weight }, kind = 0
        for (i, s) in open.enumerated() { kind = i; roll -= s.weight; if roll < 0 { break } }
        let s = open[kind]
        // Los grandes son raros: la talla sale de multiplicar dos azares.
        let size = s.sizeMin + (s.sizeMax - s.sizeMin) * (0.15 + 0.85 * rng.nextDouble() * (0.45 + 0.55 * rng.nextDouble()))
        let side: Double = rng.chance(0.5) ? 1 : -1
        var one = Fish(id: nextID, species: kind, size: (size * 10).rounded() / 10, x: anywhere ? random(-0.85, 0.85) : side * 1.15, y: random(0.25, 0.92), heading: side > 0 ? -.pi / 2 : .pi / 2)
        one.goal = (random(-0.8, 0.8), random(0.22, 0.92))
        nextID += 1
        fish.append(one)
    }

    // MARK: Dedo

    public mutating func cast(x: Double, y: Double) -> [Event] {
        guard !isFinished, phase == .ready, x.isFinite, y.isFinite else { return [] }
        float = (x.clamped(-0.95, 0.95), y.clamped(0.12, 0.96))
        phase = .waiting
        clock = 0
        var events = [Event.cast(x: float.x, y: float.y)], scared = false
        for i in fish.indices where fish[i].mood == .roam && distance(fish[i]) < rules.scare { flee(i); scared = true }
        if scared { events.append(.scared) }
        return events
    }

    /// Toque con el hilo en el agua: engancha si ha picado; si no, recoge.
    public mutating func tap() -> [Event] {
        guard !isFinished else { return [] }
        switch phase {
        case .bite:
            phase = .fight
            line = 0.12
            tension = 0.35
            pulling = false
            rhythm = 0.6
            if let i = index { fish[i].mood = .hooked }
            return [.hooked]
        case .waiting:
            let busy = index != nil
            if let i = index { flee(i) }
            active = nil
            phase = .ready
            return busy ? [.early] : []
        default: return []
        }
    }

    public mutating func hold(_ on: Bool) { holding = on }

    // MARK: Tiempo

    public mutating func step(_ dt: Double) -> [Event] {
        guard !isFinished, dt.isFinite, dt > 0 else { return [] }
        let dt = min(dt, 0.1)
        var events: [Event] = []
        elapsed += dt
        clock += dt
        if phase == .landed {
            if clock > 2.4 { phase = .ready }
            return events
        }
        used += dt
        waitingSpawns = waitingSpawns.map { $0 - dt }
        while let i = waitingSpawns.firstIndex(where: { $0 <= 0 }) { waitingSpawns.remove(at: i); spawn(anywhere: false) }
        for i in fish.indices { swim(i, dt, &events) }
        let gone = fish.filter { $0.mood == .fleeing && $0.timer <= 0 }
        fish.removeAll { $0.mood == .fleeing && $0.timer <= 0 }
        for _ in gone { waitingSpawns.append(random(1, 3)) }
        if phase == .bite, let i = index, clock > species(fish[i]).window {
            // Se ha ido con el cebo.
            flee(i)
            active = nil
            phase = .ready
            events.append(.late)
        }
        if phase == .fight { fight(dt, &events) }
        // Con un pez enganchado se le deja acabar.
        if used >= rules.seconds, phase != .fight, phase != .bite {
            isFinished = true
            events.append(.finished)
        }
        return events
    }

    private var index: Int? { active.flatMap { id in fish.firstIndex { $0.id == id } } }
    private func distance(_ f: Fish) -> Double { let dx = f.x - float.x, dy = (f.y - float.y) * 1.1; return (dx * dx + dy * dy).squareRoot() }
    private mutating func flee(_ i: Int) {
        fish[i].mood = .fleeing
        fish[i].timer = 1.6
        fish[i].goal = (fish[i].x + (fish[i].x >= float.x ? 1.4 : -1.4), (fish[i].y + 0.1).clamped(0.2, 0.95))
    }

    private mutating func swim(_ i: Int, _ dt: Double, _ events: inout [Event]) {
        let s = open[fish[i].species]
        fish[i].timer -= dt
        var speed = s.speed
        switch fish[i].mood {
        case .roam:
            if phase == .waiting, active == nil, clock > 0.5, distance(fish[i]) < rules.sense {
                active = fish[i].id
                fish[i].mood = .curious
                fish[i].nibbles = s.nibbles + rng.nextInt(in: 0...1)
                fish[i].goal = float
                events.append(.curious(id: fish[i].id))
            } else if near(fish[i], 0.06) || fish[i].timer < -6 {
                fish[i].goal = (random(-0.85, 0.85), random(0.2, 0.94))
                fish[i].timer = random(0, 1.5)
            }
            if fish[i].timer > 0 { speed *= 0.25 }
        case .curious:
            guard phase == .waiting else { fish[i].mood = .roam; break }
            fish[i].goal = float
            speed *= 0.9
            if near(fish[i], 0.07) { fish[i].mood = .nibble; fish[i].timer = random(0.5, 1.2) }
        case .nibble:
            speed = 0
            guard phase == .waiting, fish[i].timer <= 0 else { break }
            if fish[i].nibbles > 0 {
                fish[i].nibbles -= 1
                fish[i].timer = random(0.55, 1.5)
                events.append(.nibble)
            } else {
                phase = .bite
                clock = 0
                events.append(.bite)
            }
        case .hooked:
            // Va y viene mientras se le acerca a la orilla.
            let side = sin(elapsed * (pulling ? 5.2 : 1.7) + Double(fish[i].id)) * (pulling ? 0.34 : 0.12)
            let y = float.y * (1 - line) + 0.06 * line
            fish[i].x += ((float.x * (1 - line * 0.8) + side) - fish[i].x) * min(1, dt * 5)
            fish[i].y += (y - fish[i].y) * min(1, dt * 5)
            fish[i].heading = atan2(cos(elapsed * 5), pulling ? 0.8 : -0.8)
            return
        case .fleeing: speed = 0.95
        }
        let dx = fish[i].goal.x - fish[i].x, dy = fish[i].goal.y - fish[i].y, far = (dx * dx + dy * dy).squareRoot()
        guard far > 0.004, speed > 0 else { return }
        // Gira poco a poco: nada en curvas.
        var turn = (atan2(dx, dy) - fish[i].heading).truncatingRemainder(dividingBy: 2 * .pi)
        if turn > .pi { turn -= 2 * .pi } else if turn < -.pi { turn += 2 * .pi }
        let rate = fish[i].mood == .fleeing ? 14.0 : fish[i].mood == .curious ? 6 : 2.6
        fish[i].heading += (turn).clamped(-rate * dt, rate * dt)
        let k = max(0.15, cos(turn)) * speed * dt
        fish[i].x = (fish[i].x + sin(fish[i].heading) * min(far, k)).clamped(-2.4, 2.4)
        fish[i].y = (fish[i].y + cos(fish[i].heading) * min(far, k)).clamped(0.1, 1.0)
    }
    private func near(_ f: Fish, _ r: Double) -> Bool { let dx = f.goal.x - f.x, dy = f.goal.y - f.y; return dx * dx + dy * dy < r * r }

    /// Recoger acerca y tensa; si tira, tensa mucho más. Soltar afloja, pero se aleja.
    private mutating func fight(_ dt: Double, _ events: inout [Event]) {
        guard let i = index else { phase = .ready; return }
        let s = open[fish[i].species], weight = 0.75 + 0.5 * (fish[i].size - s.sizeMin) / (s.sizeMax - s.sizeMin)
        rhythm -= dt
        if rhythm <= 0 {
            pulling.toggle()
            rhythm = (pulling ? s.pullSeconds : s.restSeconds) * random(0.75, 1.3)
            events.append(.pull(pulling))
        }
        let force = pulling ? s.pull * weight : 0
        if holding {
            line += rules.reel * (pulling ? 0.35 : 1) * dt / weight
            tension += rules.strain * (0.45 + force) * dt
        } else {
            line -= rules.slack * (pulling ? 1 + force : 0.4) * dt
            tension -= rules.relief * dt
        }
        tension = max(0, tension)
        if tension >= 1 {
            flee(i); active = nil; phase = .ready; tension = 0
            events.append(.snapped)
        } else if line <= 0 {
            flee(i); active = nil; phase = .ready; tension = 0
            events.append(.loose)
        } else if line >= 1 {
            let size = fish[i].size, best = known[s.id], new = best == nil, record = !new && size > (best ?? 0)
            let points = Int((s.points * (0.6 + 0.8 * (size - s.sizeMin) / (s.sizeMax - s.sizeMin))).rounded()) + (new ? rules.newBonus : record ? rules.recordBonus : 0)
            known[s.id] = max(best ?? 0, size)
            caught.append(FishCatch(species: s.id, size: size))
            score += points
            fish.remove(at: i)
            waitingSpawns.append(random(0.5, 2))
            active = nil; tension = 0; phase = .landed; clock = 0
            events.append(.caught(species: s.id, size: size, points: points, new: new, record: record))
        }
    }
}
