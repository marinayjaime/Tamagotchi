import XCTest
@testable import GameCore

let madrid = TimeZone(identifier: "Europe/Madrid")!

/// 15 de enero de 2027, 10:00 en Madrid (UTC+1): mediodía laborable sin cambio de hora cercano.
let baseDate = Date(timeIntervalSince1970: 1_800_003_600)

struct Harness {
    let engine: GameEngine
    var save: GameSave
    var now: Date
    var tz: TimeZone

    init(seed: UInt64 = 42, mode: CareMode = .standard, lineage: Lineage = .brumal, start: Date = baseDate,
         tz: TimeZone = madrid, debug: Bool = true,
         life: Bool = false, growth: Bool = false, village: Bool = false) throws {
        // Las pruebas de reglas sueltas miden una sola cosa: sin actividades propias ni tareas de etapa salvo que se pidan.
        var balance = try Balance.load()
        if !life { balance.life.activities = [] }
        if !growth { balance.goals.growth = [] }
        if !village { balance.village.neighbours = [] }
        engine = GameEngine(balance: balance, catalog: try Catalog.load(), allowsDebugCommands: debug)
        self.tz = tz
        now = start
        save = engine.newGame(now: start, seed: seed, timeZoneID: tz.identifier)
        try run(.createEgg(lineage: lineage, name: "Miga", pronouns: "", caretakerName: "", careMode: mode,
                           bedtimeMinutes: 22 * 60, wakeMinutes: 7 * 60 + 30))
    }

    @discardableResult
    mutating func run(_ command: GameCommand, id: UUID = UUID()) throws -> [GameEvent] {
        try engine.perform(GameAction(id: id, at: now, command: command), on: &save, timeZone: tz).get()
    }

    mutating func attempt(_ command: GameCommand, id: UUID = UUID()) -> Result<[GameEvent], GameError> {
        engine.perform(GameAction(id: id, at: now, command: command), on: &save, timeZone: tz)
    }

    @discardableResult
    mutating func advance(_ seconds: TimeInterval) -> [GameEvent] {
        now = now.addingTimeInterval(seconds)
        return engine.reconcile(&save, to: now, timeZone: tz)
    }

    mutating func hatch() {
        advance(200)
    }

    var pet: Pet { save.pet! }
}

let hour: TimeInterval = 3600
let day: TimeInterval = 86400
