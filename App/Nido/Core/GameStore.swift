import SwiftUI
import Combine
import GameCore

struct Toast: Equatable, Identifiable {
    let id = UUID()
    let text: String
}

/// Fachada de la partida para la interfaz: reconcilia el tiempo, aplica comandos, guarda y publica cambios.
@MainActor
final class GameStore: ObservableObject {
    @Published private(set) var save: GameSave
    @Published private(set) var snapshot: PetSnapshot?
    @Published private(set) var sessionState: SessionState
    @Published var toast: Toast?

    /// Sucesos del motor para que las escenas animen. No conceden nada por sí mismos.
    let events = PassthroughSubject<[GameEvent], Never>()
    let session: GameSession
    let sound = SoundEngine()
    let haptics = Haptics()
    /// Reloj con desfase para el panel de depuración. `nil` si se inyectó otro reloj.
    let offsetClock: OffsetClock?
    private let persistsOffset: Bool
    private var toastTask: Task<Void, Never>?

    static let debugOffsetKey = "nido.debug.clockOffset"

    static var isDebugBuild: Bool {
        #if DEBUG
        return true
        #else
        return false
        #endif
    }

    static func defaultDirectory() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base.appendingPathComponent("Nido", isDirectory: true)
    }

    init(directory: URL? = nil, clock: GameClock? = nil, seed: UInt64? = nil) throws {
        let engine = try GameEngine.standard(allowsDebugCommands: GameStore.isDebugBuild)
        let chosenClock: GameClock
        if let clock {
            chosenClock = clock
            offsetClock = clock as? OffsetClock
            persistsOffset = false
        } else {
            // El desfase solo existe en compilaciones de depuración; en Release el reloj es el real.
            let stored = GameStore.isDebugBuild ? UserDefaults.standard.double(forKey: GameStore.debugOffsetKey) : 0
            let offset = OffsetClock(offset: stored)
            chosenClock = offset
            offsetClock = offset
            persistsOffset = true
        }
        session = GameSession(engine: engine, store: SaveFileStore(directory: directory ?? GameStore.defaultDirectory()),
                              clock: chosenClock, seed: seed)
        save = session.save
        sessionState = session.state
        snapshot = nil
        if session.save.pet == nil, session.save.revision == 0 {
            // Partida nueva: el idioma inicial sigue al del sistema.
            var settings = session.save.settings
            settings.language = L10n.systemDefault
            _ = session.perform(.updateSettings(settings))
        }
        publish()
    }

    var engine: GameEngine { session.engine }
    var now: Date { session.now }
    var timeZone: TimeZone { session.timeZone() }
    var pet: Pet? { save.pet }

    private func publish() {
        save = session.save
        sessionState = session.state
        snapshot = engine.snapshot(of: session.save, at: session.now, timeZone: session.timeZone())
        L10n.code = L10n.supported.contains(session.save.settings.language) ? session.save.settings.language : "es"
        sound.enabled = session.save.settings.soundEnabled
        sound.effectsVolume = Float(session.save.settings.effectsVolume)
        sound.voiceVolume = Float(session.save.settings.voiceVolume)
        sound.ambienceVolume = Float(session.save.settings.ambienceVolume)
        haptics.enabled = session.save.settings.hapticsEnabled
    }

    /// Latido de la app: avanza la simulación y guarda de vez en cuando.
    func tick() {
        let before = session.save
        let produced = session.refresh()
        session.persist(minInterval: 20)
        if session.save != before || snapshot == nil {
            publish()
        } else {
            // Las recargas de cariño y juego dependen solo del reloj.
            let fresh = engine.snapshot(of: session.save, at: session.now, timeZone: session.timeZone())
            if fresh != snapshot { snapshot = fresh }
        }
        if !produced.isEmpty {
            react(to: produced)
            events.send(produced)
        }
    }

    /// Aplica un comando. `silent` omite sonido y vibración; `quietFailure` omite solo el aviso de error.
    @discardableResult
    func send(_ command: GameCommand, silent: Bool = false, quietFailure: Bool = false) -> Result<[GameEvent], GameError> {
        let result = session.perform(command)
        publish()
        switch result {
        case let .success(produced):
            if !silent { react(to: produced) }
            events.send(produced)
        case let .failure(error):
            if !silent && !quietFailure {
                show(Texts.error(error))
                haptics.warning()
                sound.play(.soft)
            }
        }
        return result
    }

    func show(_ text: String) {
        toast = Toast(text: text)
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            if !Task.isCancelled { self?.toast = nil }
        }
    }

    /// Sonido y vibración para cada suceso.
    private func react(to produced: [GameEvent]) {
        for event in produced {
            switch event {
            case .eggWarmed: haptics.soften(); sound.play(.pop)
            case .hatched: haptics.success(); sound.play(.hatch)
            case let .ate(_, preference, _):
                haptics.tap(); sound.play(.munch)
                if preference == .favorite { sound.play(.sparkle) }
            case .refusedFood, .refusedWater: haptics.warning(); sound.play(.soft)
            case .drank: haptics.tap(); sound.play(.gulp)
            case let .caressed(strength): if strength > 0.2 { haptics.soften(); sound.play(.chirp) }
            case .played: haptics.tap(); sound.play(.chirp)
            case .bathed: haptics.success(); sound.play(.splash)
            case .usedToilet, .roomCleaned: haptics.tap(); sound.play(.sparkle)
            case .accident: haptics.warning()
            case .fellAsleep: sound.play(.sleep)
            case .wokeUp: sound.play(.chirp)
            case .lampChanged: haptics.tap(); sound.play(.tap)
            case .movedRoom: sound.play(.tap)
            case .miniGameRewarded: haptics.success(); sound.play(.coin)
            case .bought: haptics.tap(); sound.play(.coin)
            case .leveledUp: haptics.success(); sound.play(.levelUp)
            case .evolved: haptics.success(); sound.play(.levelUp)
            case .bondTierReached: sound.play(.sparkle)
            case .needBecameCritical: haptics.warning(); sound.play(.sad)
            default: break
            }
        }
    }

    func enterBackground() {
        session.refresh()
        session.persist()
        sound.stop()
    }

    func enterForeground() {
        tick()
        if save.pet != nil { send(.checkIn, silent: true) }
        sound.start()
    }

    // MARK: Momentos pendientes

    /// Siguiente momento que mostrar. De cada tipo se enseña solo el más reciente.
    var currentMoment: PendingMoment? {
        let pending = save.pendingMoments
        for kind in ["hatched", "evolved", "stageGrew", "levelUp", "bondTier"] {
            if let last = pending.last(where: { $0.kind == kind }) { return last }
        }
        return pending.last
    }

    /// Confirma el momento mostrado y los anteriores del mismo tipo.
    func acknowledge(_ moment: PendingMoment) {
        var kinds = [moment.kind]
        if moment.kind == "evolved" { kinds.append("stageGrew") }
        let ids = save.pendingMoments.filter { kinds.contains($0.kind) }.map(\.id)
        for id in ids { send(.acknowledgeMoment(id), silent: true) }
    }

    // MARK: Mantenimiento

    func startOver() {
        do {
            try session.startOver()
            publish()
        } catch {
            show(L("error.generic"))
        }
    }

    func importBackup(_ data: Data) -> Bool {
        do {
            try session.importBackup(data)
            publish()
            return true
        } catch {
            return false
        }
    }

    func timeTravel(_ seconds: TimeInterval) {
        guard GameStore.isDebugBuild, let offsetClock else { return }
        offsetClock.advance(by: seconds)
        if persistsOffset { UserDefaults.standard.set(offsetClock.currentOffset, forKey: GameStore.debugOffsetKey) }
        tick()
    }
}
