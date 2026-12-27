#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum SessionState: Equatable, Sendable {
    case ready
    /// La partida principal estaba dañada y se cargó una copia.
    case recovered(from: String)
    /// No hay ninguna copia válida. No se escribe nada hasta que el usuario decida.
    case corrupted(String)
}

/// Orquesta una partida: carga, reconcilia el tiempo, aplica comandos y guarda.
/// No depende de ninguna interfaz; la app la envuelve para publicar cambios.
public final class GameSession {
    public private(set) var engine: GameEngine
    public let store: any SaveStoring
    public let clock: GameClock
    public var timeZone: () -> TimeZone

    public private(set) var save: GameSave
    public private(set) var state: SessionState
    public private(set) var lastSaveError: String?
    private var dirty = false
    private var lastPersistAt: Date?

    public init(engine: GameEngine, store: any SaveStoring, clock: GameClock, seed: UInt64? = nil,
                timeZone: @escaping () -> TimeZone = { GameSession.systemTimeZone }) {
        self.engine = engine
        self.store = store
        self.clock = clock
        self.timeZone = timeZone
        let now = clock.now()
        let fresh = { engine.newGame(now: now, seed: seed ?? GameSession.randomSeed(), timeZoneID: timeZone().identifier) }
        do {
            let loaded = try store.load()
            save = loaded.save
            state = loaded.recoveredFrom.map { .recovered(from: $0) } ?? .ready
            if case .recovered = state { dirty = true }
        } catch SaveError.notFound {
            save = fresh()
            state = .ready
            dirty = true
        } catch {
            save = fresh()
            state = .corrupted(String(describing: error))
        }
    }

    public static var systemTimeZone: TimeZone {
        #if os(WASI)
        return TimeZone(secondsFromGMT: 0)!
        #else
        return TimeZone.current
        #endif
    }

    static func randomSeed() -> UInt64 {
        var generator = SystemRandomNumberGenerator()
        return generator.next()
    }

    public var now: Date { clock.now() }

    /// Avanza la simulación hasta el instante actual.
    /// Ensayo para las pruebas: deja el huerto, las obras y lo que hace como se pida.
    public func rehearse(_ scene: Rehearsal) { if engine.rehearse(scene, &save, at: clock.now()) { dirty = true } }

    /// Viaje de prueba: aplica el tiempo sin exigir las tareas de la etapa.
    @discardableResult
    public func refreshGrowing() -> [GameEvent] {
        engine.growsFreely = engine.allowsDebugCommands
        defer { engine.growsFreely = false }
        return refresh()
    }

    /// `present`: hay alguien mirando la pantalla.
    @discardableResult
    public func refresh(present: Bool = false) -> [GameEvent] {
        let before = save
        let events = engine.reconcile(&save, to: clock.now(), timeZone: timeZone())
        if present { engine.watch(&save, at: save.lastSimulatedAt) }
        if save != before { dirty = true }
        return events
    }

    /// Aplica un comando y guarda si tuvo efecto.
    public func perform(_ command: GameCommand, id: UUID = UUID()) -> Result<[GameEvent], GameError> {
        let result = engine.perform(GameAction(id: id, at: clock.now(), command: command), on: &save, timeZone: timeZone())
        if case .success = result {
            dirty = true
            persist()
        }
        return result
    }

    /// Guarda si hay cambios. Con `minInterval` evita escribir en cada fotograma.
    public func persist(minInterval: TimeInterval = 0) {
        guard dirty else { return }
        if case .corrupted = state { return }
        let real = Date()
        if minInterval > 0, let last = lastPersistAt, real.timeIntervalSince(last) < minInterval { return }
        do {
            try store.write(save)
            dirty = false
            lastPersistAt = real
            lastSaveError = nil
        } catch {
            lastSaveError = String(describing: error)
        }
    }

    /// Empieza de cero. Los archivos anteriores se apartan, no se borran.
    public func startOver(seed: UInt64? = nil) throws {
        try store.archiveAll()
        save = engine.newGame(now: clock.now(), seed: seed ?? GameSession.randomSeed(), timeZoneID: timeZone().identifier)
        state = .ready
        dirty = true
        persist()
    }

    public func exportBackup() throws -> Data {
        try SaveCodec.encode(save)
    }

    /// Sustituye la partida por una copia exportada, tras validarla. La partida actual se aparta.
    public func importBackup(_ data: Data) throws {
        let imported = try SaveCodec.decode(data)
        let problems = SaveValidator.problems(in: imported, catalog: engine.catalog)
        guard problems.isEmpty else { throw SaveError.corrupted(problems.joined(separator: "; ")) }
        try store.archiveAll()
        save = imported
        state = .ready
        dirty = true
        persist()
    }
}
