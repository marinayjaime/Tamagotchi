#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Un malestar ficticio, desde que aparece hasta que se pasa.
public struct Episode: Codable, Equatable, Sendable {
    public var ailment: String
    public var startedAt: Date
    public var diagnosedAt: Date?
    public var treatedAt: Date?
    public var endedAt: Date?
    /// Cuidados probados que no eran el suyo. No tienen ninguna consecuencia.
    public var tried: [String] = []

    /// Con malestar y sin el cuidado adecuado todavía.
    public var isUnwell: Bool { treatedAt == nil && endedAt == nil }
}

public struct ClinicState: Codable, Equatable, Sendable {
    public var current: Episode?
    /// Desde cuándo se mantiene la causa de cada malestar (necesidades y desorden).
    public var causeSince: [String: Date] = [:]
    public var sweets: [Date] = []
    public var plays: [Date] = []
    public var sweetsSinceBrushing = 0
    public var brushedAt: Date?
    /// Instrumentos ya usados en la revisión en curso.
    public var examined: [String] = []
    public var checkupAt: Date?
    public var careAt: Date?
    public var history: [Episode] = []

    public init() {}
}

/// Lo que la interfaz puede enseñar: nunca adelanta el nombre del malestar antes de terminar la revisión.
public struct ClinicReport: Codable, Equatable, Sendable {
    public enum Status: String, Codable, Sendable { case tooYoung, healthy, unwell, diagnosed, recovering }
    public struct Tool: Codable, Equatable, Sendable {
        public var id: String
        /// Lo que se ha visto con este instrumento; `nil` si aún no se ha usado.
        public var clue: String?
    }
    public struct Remedy: Codable, Equatable, Sendable {
        public var id: String
        public var tried: Bool
    }
    public struct Past: Codable, Equatable, Sendable {
        public var ailment: String
        public var endedAt: Date
        public var treated: Bool
    }
    public var status: Status
    public var ailment: String?
    public var tools: [Tool]
    public var remedies: [Remedy]
    public var secondsLeft: Double?
    /// Malestares cuya causa ya se está acumulando: sirve para prevenir.
    public var watch: [String]
    public var canBrush: Bool
    public var canCare: Bool
    public var checkedToday: Bool
    public var history: [Past]
}

extension GameEngine {
    static let healthyClue = "healthy"
    /// La causa se da por resuelta con este margen, para que no parpadee en el umbral.
    static let causeMargin = 5.0

    func ailment(_ id: String?) -> Balance.AilmentRules? {
        id.flatMap { id in balance.clinic.ailments.first { $0.id == id } }
    }

    private func dirtiest(_ save: GameSave) -> Double { save.home.roomDirt.values.max() ?? 0 }

    private func count(_ dates: [Date], at t: Date, hours: Double) -> Int {
        dates.filter { t.timeIntervalSince($0) < hours * 3600 }.count
    }

    private func causeStarted(_ rules: Balance.AilmentRules, _ save: GameSave, _ pet: Pet) -> Bool {
        switch rules.cause.kind {
        case .need: return rules.cause.need.map { pet.needs[$0] <= rules.cause.limit + GameEngine.epsilon } ?? false
        case .dirt: return dirtiest(save) >= rules.cause.limit
        case .sweets, .plaque, .play: return false
        }
    }

    private func causeEnded(_ rules: Balance.AilmentRules, _ save: GameSave, _ pet: Pet) -> Bool {
        switch rules.cause.kind {
        case .need: return rules.cause.need.map { pet.needs[$0] >= rules.cause.limit + GameEngine.causeMargin - GameEngine.epsilon } ?? true
        case .dirt: return dirtiest(save) < rules.cause.limit
        case .sweets, .plaque, .play: return true
        }
    }

    /// Factor con el que el malestar acelera la bajada de una necesidad.
    func ailmentDrain(_ pet: Pet, _ kind: NeedKind) -> Double {
        guard let episode = pet.clinic?.current, episode.isUnwell, let rules = ailment(episode.ailment), rules.drains == kind else { return 1 }
        return rules.drainMultiplier
    }

    /// Umbrales de necesidad que abren o cierran una causa.
    func clinicThresholds(_ kind: NeedKind) -> [Double] {
        balance.clinic.ailments.filter { $0.cause.kind == .need && $0.cause.need == kind }
            .flatMap { [$0.cause.limit, $0.cause.limit + GameEngine.causeMargin] }
    }

    /// Instantes en los que el malestar aparece o se pasa.
    func clinicBoundaries(_ pet: Pet) -> [Date] {
        guard let clinic = pet.clinic else { return [] }
        if let episode = clinic.current {
            guard let rules = ailment(episode.ailment) else { return [] }
            if let treated = episode.treatedAt { return [treated.addingTimeInterval(rules.recoveryHours * talent(.recoveryTime, pet) * 3600)] }
            return [episode.startedAt.addingTimeInterval(rules.lastsHours * 3600)]
        }
        return clinic.causeSince.compactMap { id, since in ailment(id).map { since.addingTimeInterval($0.cause.hours * 3600) } }
    }

    /// Aplica un cambio de estado de salud si toca en `t`. Todo depende de causas visibles: no hay azar.
    func settleClinic(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var pet = save.pet, pet.stage >= balance.clinic.minStage else { return false }
        var clinic = pet.clinic ?? ClinicState()

        if var episode = clinic.current {
            let rules = ailment(episode.ailment)
            let over: Bool
            if let treated = episode.treatedAt {
                over = t >= treated.addingTimeInterval((rules?.recoveryHours ?? 0) * talent(.recoveryTime, pet) * 3600)
            } else if let rules {
                over = t >= episode.startedAt.addingTimeInterval(rules.lastsHours * 3600) && causeEnded(rules, save, pet)
            } else {
                over = true   // Malestar retirado del catálogo.
            }
            guard over else { return false }
            episode.endedAt = t
            clinic.current = nil
            clinic.examined = []
            remember(episode, in: &clinic)
            pet.clinic = clinic
            save.pet = pet
            journal(&save, at: t, "recovered", ["ailment": episode.ailment])
            ctx.note(t, "recovered")
            ctx.events.append(.recovered(ailment: episode.ailment))
            return true
        }

        for rules in balance.clinic.ailments {
            let begins: Bool
            switch rules.cause.kind {
            case .need, .dirt:
                if let since = clinic.causeSince[rules.id] {
                    if causeEnded(rules, save, pet) {
                        clinic.causeSince[rules.id] = nil
                        pet.clinic = clinic
                        save.pet = pet
                        return true
                    }
                    begins = t >= since.addingTimeInterval(rules.cause.hours * 3600)
                } else {
                    if causeStarted(rules, save, pet) {
                        clinic.causeSince[rules.id] = t
                        pet.clinic = clinic
                        save.pet = pet
                        return true
                    }
                    begins = false
                }
            case .sweets: begins = count(clinic.sweets, at: t, hours: rules.cause.hours) >= Int(rules.cause.limit)
            case .play: begins = count(clinic.plays, at: t, hours: rules.cause.hours) >= Int(rules.cause.limit)
            case .plaque: begins = clinic.sweetsSinceBrushing >= Int(rules.cause.limit)
            }
            guard begins else { continue }
            clinic.current = Episode(ailment: rules.id, startedAt: t)
            // La cuenta que lo provocó queda saldada: al recuperarse se empieza de cero.
            clinic.causeSince = [:]
            clinic.examined = []
            switch rules.cause.kind {
            case .sweets: clinic.sweets = []
            case .play: clinic.plays = []
            case .plaque: clinic.sweetsSinceBrushing = 0
            case .need, .dirt: break
            }
            pet.clinic = clinic
            save.pet = pet
            ctx.note(t, "unwell")
            ctx.events.append(.fellIll)
            return true
        }
        return false
    }

    private func remember(_ episode: Episode, in clinic: inout ClinicState) {
        clinic.history.append(episode)
        if clinic.history.count > balance.clinic.historyMax {
            clinic.history.removeFirst(clinic.history.count - balance.clinic.historyMax)
        }
    }

    /// El refugio también cuida: al entrar se cierra cualquier malestar.
    func closeClinic(_ pet: inout Pet, at t: Date) {
        guard var clinic = pet.clinic else { return }
        if var episode = clinic.current {
            episode.treatedAt = episode.treatedAt ?? t
            episode.endedAt = t
            remember(episode, in: &clinic)
        }
        clinic.current = nil
        clinic.causeSince = [:]
        clinic.sweets = []
        clinic.plays = []
        clinic.examined = []
        pet.clinic = clinic
    }

    // MARK: Lo que suma o previene

    func noteSweet(_ pet: inout Pet, category: String, at now: Date) {
        guard balance.clinic.sweetCategories.contains(category), pet.stage >= balance.clinic.minStage else { return }
        var clinic = pet.clinic ?? ClinicState()
        let window = balance.clinic.ailments.filter { $0.cause.kind == .sweets }.map(\.cause.hours).max() ?? 0
        clinic.sweets = clinic.sweets.filter { now.timeIntervalSince($0) < window * 3600 } + [now]
        clinic.sweetsSinceBrushing += 1
        pet.clinic = clinic
    }

    func notePlay(_ pet: inout Pet, at now: Date) {
        guard pet.stage >= balance.clinic.minStage else { return }
        var clinic = pet.clinic ?? ClinicState()
        let window = balance.clinic.ailments.filter { $0.cause.kind == .play }.map(\.cause.hours).max() ?? 0
        clinic.plays = clinic.plays.filter { now.timeIntervalSince($0) < window * 3600 } + [now]
        pet.clinic = clinic
    }

    // MARK: Comandos

    func applyClinic(_ command: GameCommand, now: Date, tz: TimeZone, _ save: inout GameSave, _ events: inout [GameEvent]) throws {
        let rules = balance.clinic
        let visitor = try awakePet(save)
        guard visitor.stage >= rules.minStage else { throw GameError.stageTooYoung(required: rules.minStage) }
        var clinic = visitor.clinic ?? ClinicState()
        switch command {
        case let .examine(tool):
            guard rules.tools.contains(tool) else { throw GameError.unknownItem(tool) }
            touch(&save, now: now, tz: tz)
            guard var pet = save.pet else { return }
            let unwell = clinic.current?.isUnwell == true
            if clinic.examined.count >= rules.tools.count, !unwell { clinic.examined = [] }
            let isNew = !clinic.examined.contains(tool)
            if isNew { clinic.examined.append(tool) }
            let clue = unwell ? ailment(clinic.current?.ailment)?.clues[tool] ?? GameEngine.healthyClue : GameEngine.healthyClue
            events.append(.examined(tool: tool, clue: clue))
            let complete = isNew && clinic.examined.count >= rules.tools.count
            if complete {
                clinic.checkupAt = now
                if unwell, clinic.current?.diagnosedAt == nil {
                    clinic.current?.diagnosedAt = now
                    events.append(.diagnosed(ailment: clinic.current?.ailment ?? ""))
                } else {
                    events.append(.checkupDone)
                }
            }
            pet.clinic = clinic
            save.pet = pet
            careXP(&save, category: "checkup", meaningful: complete && claimPeek(save, "day:\(GameEngine.dayIndex(now, tz)):checkup"),
                   now: now, tz: tz, events: &events)

        case let .treat(remedy):
            guard rules.remedies.contains(remedy) else { throw GameError.unknownItem(remedy) }
            guard var episode = clinic.current, episode.isUnwell else { throw GameError.notNeeded }
            guard episode.diagnosedAt != nil else { throw GameError.notDiagnosed }
            touch(&save, now: now, tz: tz)
            guard var pet = save.pet else { return }
            let effective = ailment(episode.ailment)?.remedy == remedy
            if effective {
                episode.treatedAt = now
                pet.needs.health += rules.treatmentHealth
                pet.needs.comfort += rules.treatmentComfort
                pet.careProfile.bump("clinic")
                pet.traits.nudge(.patience, by: 0.1)
            } else if !episode.tried.contains(remedy) {
                episode.tried.append(remedy)
            }
            clinic.current = episode
            pet.clinic = clinic
            save.pet = pet
            events.append(.treated(remedy: remedy, effective: effective))
            if effective { grantBond(rules.treatmentBondXP, &save, at: now, events: &events) }
            careXP(&save, category: "treatment", meaningful: effective, now: now, tz: tz, events: &events)

        case .brushTeeth:
            guard canBrush(clinic, at: now) else { throw GameError.notNeeded }
            touch(&save, now: now, tz: tz)
            guard var pet = save.pet else { return }
            clinic.sweetsSinceBrushing = 0
            clinic.brushedAt = now
            pet.clinic = clinic
            pet.needs.hygiene += rules.brushHygiene * talent(.brushHygiene, pet)
            practice(.brush, &pet, at: now)
            pet.careProfile.bump("tidy")
            save.pet = pet
            events.append(.brushed)
            careXP(&save, category: "brush", meaningful: claimPeek(save, "day:\(GameEngine.dayIndex(now, tz)):brush"),
                   now: now, tz: tz, events: &events)

        case .clinicCare:
            guard canCare(visitor, clinic, at: now) else { throw GameError.notNeeded }
            touch(&save, now: now, tz: tz)
            guard var pet = save.pet else { return }
            clinic.careAt = now
            pet.clinic = clinic
            pet.needs.health += rules.careHealth
            pet.needs.comfort += rules.treatmentComfort
            save.pet = pet
            events.append(.caredAtClinic)

        default: throw GameError.invalidValue
        }
    }

    private func canBrush(_ clinic: ClinicState, at now: Date) -> Bool {
        clinic.sweetsSinceBrushing > 0
            || (clinic.brushedAt.map { now.timeIntervalSince($0) >= balance.clinic.brushEveryHours * 3600 } ?? true)
    }

    private func canCare(_ pet: Pet, _ clinic: ClinicState, at now: Date) -> Bool {
        pet.needs.health < balance.clinic.careBelow
            && (clinic.careAt.map { now.timeIntervalSince($0) >= balance.clinic.careEveryHours * 3600 } ?? true)
    }

    // MARK: Lectura

    public func clinicReport(of save: GameSave, at now: Date, timeZone: TimeZone) -> ClinicReport? {
        guard let pet = save.pet, pet.hasHatched else { return nil }
        let rules = balance.clinic, clinic = pet.clinic ?? ClinicState(), episode = clinic.current
        let known = ailment(episode?.ailment)
        let status: ClinicReport.Status
        if pet.stage < rules.minStage { status = .tooYoung }
        else if let episode { status = !episode.isUnwell ? .recovering : episode.diagnosedAt == nil ? .unwell : .diagnosed }
        else { status = .healthy }
        let named = status == .diagnosed || status == .recovering
        let watch = episode != nil ? [] : rules.ailments.filter { item in
            switch item.cause.kind {
            case .need, .dirt: return clinic.causeSince[item.id] != nil
            case .sweets: return count(clinic.sweets, at: now, hours: item.cause.hours) >= Int(item.cause.limit) - 1
            case .play: return Double(count(clinic.plays, at: now, hours: item.cause.hours)) >= item.cause.limit * 0.6
            case .plaque: return Double(clinic.sweetsSinceBrushing) >= item.cause.limit * 0.6
            }
        }.map(\.id)
        return ClinicReport(
            status: status, ailment: named ? episode?.ailment : nil,
            tools: rules.tools.map { tool in
                let seen = clinic.examined.contains(tool)
                let clue = episode?.isUnwell == true ? known?.clues[tool] ?? GameEngine.healthyClue : GameEngine.healthyClue
                return ClinicReport.Tool(id: tool, clue: seen ? clue : nil)
            },
            remedies: rules.remedies.map { .init(id: $0, tried: episode?.tried.contains($0) ?? false) },
            secondsLeft: episode?.treatedAt.map { max(0, $0.addingTimeInterval((known?.recoveryHours ?? 0) * talent(.recoveryTime, pet) * 3600).timeIntervalSince(now)) },
            watch: watch, canBrush: canBrush(clinic, at: now), canCare: canCare(pet, clinic, at: now),
            checkedToday: clinic.checkupAt.map { GameEngine.dayIndex($0, timeZone) == GameEngine.dayIndex(now, timeZone) } ?? false,
            history: clinic.history.reversed().map { .init(ailment: $0.ailment, endedAt: $0.endedAt ?? $0.startedAt, treated: $0.treatedAt != nil) }
        )
    }
}
