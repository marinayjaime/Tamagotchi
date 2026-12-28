#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Canción aprendida con las ranas. La melodía sale entera de la semilla.
public struct Song: Codable, Equatable, Sendable {
    public var seed: UInt64
    public var stars: Int
    public var at: Date
}

/// «Coro del estanque»: cinco ranas, cinco notas. Cantan una frase, se les responde y al final se canta la canción entera con ellas.
/// Lógica pura y determinista. Las melodías son propias, en escala pentatónica.
public struct ChoirGame: MiniGameSession, Equatable {
    public struct Note: Equatable, Sendable { public var frog: Int; public var time: Double }
    public enum Phase: String, Sendable { case intro, listen, answer, rest, together }
    public enum Grade: String, Sendable { case perfect, good }
    public enum Event: Equatable, Sendable {
        case round(Int)
        case sing(frog: Int)
        case turn
        case right(frog: Int, Grade, points: Int)
        case wrong(frog: Int, expected: Int)
        case phraseDone(clean: Bool)
        case again
        case finale
        case missed(frog: Int)
        case finished
    }

    public static let gameID = "coro_estanque"
    public static let frogs = 5
    /// Compases que se cantan en cada ronda.
    static let rounds: [[Int]] = [[0], [1], [0, 1], [2], [3], [2, 3]]
    static let slots = 8

    public let rules: Balance.ChoirRules
    public let seed: UInt64
    /// Cuatro compases de ocho corcheas.
    let bars: [[(slot: Int, frog: Int)]]
    public private(set) var phase = Phase.intro
    public private(set) var round = 0
    public private(set) var score = 0
    public private(set) var elapsed: Double = 0
    public private(set) var isFinished = false
    public private(set) var phrase: [Note] = []
    public private(set) var done = 0
    public private(set) var tries = 0
    private var clock: Double = 0
    private var cursor = 0
    private var firstTap: Double = 0
    private var idle: Double = 0
    private var earned = 0
    private var possible = 0
    private var graded: Set<Int> = []

    public static func == (a: ChoirGame, b: ChoirGame) -> Bool { a.seed == b.seed && a.elapsed == b.elapsed && a.score == b.score && a.phase == b.phase }

    public init(seed: UInt64, rules: Balance.ChoirRules) {
        self.seed = seed
        self.rules = rules
        bars = ChoirGame.compose(seed)
    }

    /// Compone la canción: motivo, respuesta, contraste y cierre en la nota grave.
    static func compose(_ seed: UInt64) -> [[(slot: Int, frog: Int)]] {
        var rng = SeededRNG(seed: seed ^ 0x51ED_270B)
        let shapes = [[0, 2, 4], [0, 3, 4], [0, 2, 4, 6], [0, 2, 3, 4], [0, 4, 5, 6], [0, 1, 2, 4]]
        var at = rng.nextInt(in: 1...3)
        func walk(_ from: Int, _ rng: inout SeededRNG) -> Int {
            let step = [-2, -1, -1, 1, 1, 2][rng.nextInt(in: 0...5)], to = from + step
            return (0..<frogs).contains(to) ? to : from - step
        }
        var out: [[(slot: Int, frog: Int)]] = []
        for bar in 0..<4 {
            let shape = bar == 0 ? shapes[rng.nextInt(in: 0...1)] : bar == 3 ? shapes[rng.nextInt(in: 0...1)] : shapes[rng.nextInt(in: 1...(shapes.count - 1))]
            var notes: [(slot: Int, frog: Int)] = []
            for (i, slot) in shape.enumerated() {
                // La respuesta empieza como el motivo, para que se pueda recordar.
                if bar == 1, i < 2 { at = out[0][i].frog } else if !(bar == 0 && i == 0) { at = walk(at, &rng) }
                notes.append((slot, at))
            }
            if bar == 3 { notes[notes.count - 1].frog = [0, 2][rng.nextInt(in: 0...1)]; if notes[notes.count - 2].frog == notes[notes.count - 1].frog { notes[notes.count - 2].frog += 1 } }
            out.append(notes)
        }
        return out
    }

    /// La canción entera, en segundos, a un pulso dado.
    public static func melody(_ seed: UInt64, beat: Double) -> [Note] {
        compose(seed).enumerated().flatMap { bar, notes in notes.map { Note(frog: $0.frog, time: (Double(bar * slots + $0.slot)) * beat / 2) } }
    }

    public var rounds: Int { ChoirGame.rounds.count + 1 }
    public var length: Double { Double((phase == .together ? 4 : ChoirGame.rounds[min(round, ChoirGame.rounds.count - 1)].count) * ChoirGame.slots) * rules.beat / 2 }
    /// De 0 a 1: cuánto se ha acertado.
    public var quality: Double { possible > 0 ? Double(earned) / Double(possible) : 0 }
    public var stars: Int { rules.stars.filter { quality >= $0 }.count }
    public var remaining: Int { max(0, phrase.count - done) }
    /// En la canción final, lo que falta para cada nota: solo las que se ven venir.
    public var coming: [(frog: Int, lead: Double, index: Int)] {
        phase == .together ? phrase.enumerated().filter { !graded.contains($0.offset) && $0.element.time - clock < 1.6 && $0.element.time - clock > -rules.good }.map { ($0.element.frog, ($0.element.time - clock) / 1.6, $0.offset) } : []
    }

    private mutating func begin(_ next: Phase) { phase = next; clock = 0; cursor = 0; done = 0; idle = 0 }
    private mutating func load(_ round: Int) {
        let list = round < ChoirGame.rounds.count ? ChoirGame.rounds[round] : [0, 1, 2, 3]
        phrase = list.enumerated().flatMap { place, bar in bars[bar].map { Note(frog: $0.frog, time: Double(place * ChoirGame.slots + $0.slot) * rules.beat / 2) } }
        tries = 0
    }

    public mutating func step(_ dt: Double) -> [Event] {
        guard !isFinished, dt.isFinite, dt > 0 else { return [] }
        let dt = min(dt, 0.1)
        var events: [Event] = []
        elapsed += dt
        clock += dt
        switch phase {
        case .intro:
            if clock > 1.2 { load(0); begin(.listen); events.append(.round(0)) }
        case .listen:
            // Medio pulso de aire antes de cantar.
            while cursor < phrase.count, clock - 0.5 >= phrase[cursor].time { events.append(.sing(frog: phrase[cursor].frog)); cursor += 1 }
            if cursor == phrase.count, clock - 0.5 > (phrase.last?.time ?? 0) + rules.beat { begin(.answer); events.append(.turn) }
        case .answer:
            idle += dt
            // Si se queda pensando, se la vuelven a cantar. No resta nada.
            if idle > 6 { begin(.listen); events.append(.again) }
        case .rest:
            if clock > 1.1 {
                round += 1
                load(round)
                if round < ChoirGame.rounds.count { begin(.listen); events.append(.round(round)) }
                else { begin(.together); clock = -2.2; graded = []; possible += phrase.count * 3; events.append(.finale) }
            }
        case .together:
            for (i, note) in phrase.enumerated() where !graded.contains(i) && clock - note.time > rules.good { graded.insert(i); events.append(.missed(frog: note.frog)) }
            if clock > (phrase.last?.time ?? 0) + 1.6 { isFinished = true; events.append(.finished) }
        }
        return events
    }

    public mutating func tap(_ frog: Int) -> [Event] {
        guard !isFinished, (0..<ChoirGame.frogs).contains(frog) else { return [] }
        switch phase {
        case .answer:
            idle = 0
            if done == 0 { firstTap = clock }
            let note = phrase[done]
            guard note.frog == frog else {
                tries += 1
                let missed = Event.wrong(frog: frog, expected: note.frog)
                if tries >= rules.tries {
                    // Se sigue adelante: la canción se aprende igual, con menos puntos.
                    possible += phrase.count * 3
                    begin(.rest)
                    return [missed, .phraseDone(clean: false)]
                }
                begin(.listen)
                clock = -0.5
                return [missed, .again]
            }
            let gap = abs((clock - firstTap) - (note.time - phrase[0].time)), grade: Grade = done == 0 || gap <= rules.perfect * 1.6 ? .perfect : .good
            // Repetir la frase tras fallar vale menos.
            let points = max(1, (grade == .perfect ? 3 : 2) - tries)
            // El compás se cuenta desde la última nota: un retraso no arrastra a las siguientes.
            firstTap = clock - (note.time - phrase[0].time)
            score += points
            earned += points
            done += 1
            var out = [Event.right(frog: frog, grade, points: points)]
            if done == phrase.count {
                possible += phrase.count * 3
                out.append(.phraseDone(clean: tries == 0))
                begin(.rest)
            }
            return out
        case .together:
            guard let hit = phrase.enumerated().filter({ !graded.contains($0.offset) && $0.element.frog == frog && abs($0.element.time - clock) <= rules.good }).min(by: { abs($0.element.time - clock) < abs($1.element.time - clock) }) else { return [] }
            graded.insert(hit.offset)
            let grade: Grade = abs(hit.element.time - clock) <= rules.perfect ? .perfect : .good, points = grade == .perfect ? 3 : 2
            score += points
            earned += points
            return [.right(frog: frog, grade, points: points)]
        default: return []
        }
    }
}
