#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// «Latidos de luz»: tres faroles y anillos que se cierran al compás; se toca cuando el anillo llega a la luz.
/// Lógica pura y determinista. Los ritmos son propios y todo se ve, así que sin sonido se juega igual.
public struct PulseGame: MiniGameSession, Equatable {
    public enum Grade: String, Sendable { case perfect, good }
    public enum State: String, Sendable { case waiting, hit, missed }

    public struct Note: Equatable, Sendable, Identifiable {
        public var id: Int
        public var lane: Int
        /// Segundo exacto en que el anillo toca la luz.
        public var time: Double
        /// Cuánto antes aparece el anillo.
        public var lead: Double
        public var state = State.waiting
    }

    public enum Event: Equatable, Sendable {
        case beat(strong: Bool)
        case hit(lane: Int, Grade, points: Int)
        case comboBonus(Int)
        case missed(lane: Int)
        /// Toque donde no había nada: corta la racha y resta un punto.
        case stray(lane: Int)
        case levelStarted(Int)
        case finished
    }

    struct Level: Sendable {
        var tempo: Double
        var lead: Double
        /// Orden de los compases: se repiten para que el ritmo se pueda aprender.
        var phrase: [Int]
        /// Compases posibles, en medios pulsos (0…7).
        var bars: [[Int]]
    }

    public static let gameID = "latidos_luz"
    public static let lanes = 3
    static let levels = [
        Level(tempo: 70, lead: 1.5, phrase: [0, 0, 1, 0], bars: [[0, 4], [0, 2, 4], [0, 4, 6], [0, 2, 4, 6]]),
        Level(tempo: 84, lead: 1.35, phrase: [0, 0, 1, 0, 1, 1], bars: [[0, 2, 4, 6], [0, 2, 3, 6], [0, 3, 4, 6], [0, 2, 4, 5]]),
        Level(tempo: 98, lead: 1.2, phrase: [0, 0, 1, 1, 0, 1], bars: [[0, 2, 3, 4, 6], [0, 1, 2, 4, 6], [0, 2, 4, 5, 6], [0, 2, 3, 5, 6]]),
    ]
    static let perfectWindow = 0.11
    static let goodWindow = 0.22
    /// Tras tres fallos seguidos el margen crece hasta recuperar la racha.
    static let kindWindow = 0.28
    /// Un toque algo adelantado pierde ese anillo; más lejos ya es un toque al aire.
    static let earlyWindow = 0.34
    /// Un toque tardío sobre un anillo que ya se fue no se castiga otra vez.
    static let lateGrace = 0.45
    static let comboStep = 10

    public private(set) var notes: [Note] = []
    public private(set) var score = 0
    public private(set) var combo = 0
    public private(set) var bestCombo = 0
    public private(set) var level = 0
    public private(set) var elapsed: Double = 0
    public private(set) var isFinished = false
    public let duration: Double
    private let schedule: Schedule
    private var nextBeat = 0
    private var missesInARow = 0

    struct Schedule: Equatable, Sendable {
        struct Beat: Equatable, Sendable { var time: Double; var strong: Bool }
        var beats: [Beat] = []
        var starts: [Double] = []
    }

    public var levelCount: Int { PulseGame.levels.count }
    public var remaining: Double { max(0, duration - elapsed) }
    public var isHelping: Bool { missesInARow >= 3 }
    /// Los anillos que hay que dibujar ahora.
    public var visible: [Note] { notes.filter { $0.state == .waiting && $0.time - $0.lead <= elapsed } }
    private var window: Double { isHelping ? PulseGame.kindWindow : PulseGame.goodWindow }

    public init(seed: UInt64) {
        var rng = SeededRNG(seed: seed), plan = Schedule(), made: [Note] = [], clock = 0.3
        for level in PulseGame.levels {
            let half = 30 / level.tempo
            plan.starts.append(clock)
            // Cuatro pulsos de entrada y luego la frase.
            let bars = level.phrase.count + 1
            for beat in 0..<(bars * 4) { plan.beats.append(.init(time: clock + Double(beat) * half * 2, strong: beat % 4 == 0)) }
            let first = rng.nextInt(in: 0...(level.bars.count - 1))
            let second = (first + rng.nextInt(in: 1...(level.bars.count - 1))) % level.bars.count
            let motifs: [[(slot: Int, lane: Int)]] = [first, second].map { index in
                var bar: [(slot: Int, lane: Int)] = []
                for slot in level.bars[index] {
                    var lane = rng.nextInt(in: 0...(PulseGame.lanes - 1))
                    // Dos anillos muy seguidos van siempre a faroles distintos.
                    if let last = bar.last, slot - last.slot == 1, lane == last.lane { lane = (lane + 1) % PulseGame.lanes }
                    bar.append((slot, lane))
                }
                return bar
            }
            for (index, motif) in level.phrase.enumerated() {
                let start = clock + Double(index + 1) * half * 8
                for item in motifs[motif] {
                    made.append(Note(id: made.count, lane: item.lane, time: start + Double(item.slot) * half, lead: level.lead))
                }
            }
            clock += Double(bars) * half * 8
        }
        notes = made
        schedule = plan
        duration = clock + 0.6
    }

    public mutating func step(_ dt: Double) -> [Event] {
        guard !isFinished, dt.isFinite, dt > 0 else { return [] }
        var events: [Event] = []
        elapsed += min(dt, 0.5)
        while level + 1 < schedule.starts.count, elapsed >= schedule.starts[level + 1] {
            level += 1
            events.append(.levelStarted(level))
        }
        while nextBeat < schedule.beats.count, elapsed >= schedule.beats[nextBeat].time {
            events.append(.beat(strong: schedule.beats[nextBeat].strong))
            nextBeat += 1
        }
        for index in notes.indices where notes[index].state == .waiting {
            guard elapsed - notes[index].time > window else { break }
            miss(index, &events)
        }
        if elapsed >= duration {
            isFinished = true
            events.append(.finished)
        }
        return events
    }

    public mutating func tap(_ lane: Int) -> [Event] {
        guard !isFinished, (0..<PulseGame.lanes).contains(lane) else { return [] }
        var events: [Event] = []
        guard let index = notes.firstIndex(where: { $0.lane == lane && $0.state == .waiting && $0.time - elapsed <= PulseGame.earlyWindow }) else {
            let late = notes.contains { $0.lane == lane && $0.state != .waiting && abs(elapsed - $0.time) <= PulseGame.lateGrace }
            guard !late else { return [] }
            combo = 0
            score = max(0, score - 1)
            return [.stray(lane: lane)]
        }
        let gap = abs(notes[index].time - elapsed)
        guard gap <= window else {
            miss(index, &events)
            return events
        }
        let grade: Grade = gap <= PulseGame.perfectWindow ? .perfect : .good
        let points = grade == .perfect ? 3 : 2
        notes[index].state = .hit
        missesInARow = 0
        score += points
        combo += 1
        bestCombo = max(bestCombo, combo)
        events.append(.hit(lane: lane, grade, points: points))
        if combo % PulseGame.comboStep == 0 {
            score += 5
            events.append(.comboBonus(combo))
        }
        return events
    }

    private mutating func miss(_ index: Int, _ events: inout [Event]) {
        notes[index].state = .missed
        combo = 0
        missesInARow += 1
        events.append(.missed(lane: notes[index].lane))
    }
}
