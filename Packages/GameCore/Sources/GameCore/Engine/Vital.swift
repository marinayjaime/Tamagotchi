#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Estado grave y muerte por desatención. Cadena única: necesidad básica crítica mantenida → pierde salud →
/// grave (aún se puede salvar) → muere. Cada paso es un instante calculado, no un sorteo.
public struct VitalState: Codable, Equatable, Sendable {
    public var graveSince: Date?
    public var doses = 0
    public var doseAt: Date?
    /// Veces que ha salido de un estado grave.
    public var survived = 0
    public var diedAt: Date?
    /// Necesidad que llevaba más tiempo sin atender.
    public var cause: String?

    public init() {}
}

/// Recuerdo de una criatura que vivió aquí.
public struct Memorial: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var name: String
    public var lineage: Lineage
    public var formID: String?
    public var stage: LifeStage
    public var bornAt: Date
    public var diedAt: Date
    public var cause: String?
    public var level: Int
    public var bondTier: BondTier
    /// Habilidad que mejor dominaba: su sucesora empieza con parte de esa práctica.
    public var skill: String?
    public var skillPoints: Double
}

public struct VitalReport: Codable, Equatable, Sendable {
    public var grave: Bool
    /// Tiempo hasta la muerte si no se hace nada. `nil` si ahora mismo no pierde salud.
    public var secondsLeft: Double?
    public var health: Double
    public var goal: Double
    public var doses: Int
    public var secondsToDose: Double
    /// Necesidad básica que impide que el tratamiento haga efecto.
    public var blockedBy: String?
    public var cause: String?
}

extension GameEngine {
    /// En modo sereno no muere. Tampoco por el tiempo que pasó antes de que existiera esta regla.
    func isMortal(_ save: GameSave, at t: Date) -> Bool {
        save.settings.careMode != .serene && (save.mortalSince.map { t >= $0 } ?? false)
    }

    func healthFloor(_ save: GameSave, at t: Date) -> Double {
        if save.settings.careMode == .serene { return balance.needs.sereneHealthFloor }
        return isMortal(save, at: t) ? 0 : balance.vital.graveExit
    }

    private func neglected(_ pet: Pet) -> [NeedKind] {
        GameEngine.basics.filter { pet.needs[$0] <= balance.needs.criticalThreshold + GameEngine.epsilon }
    }

    /// Puntos de salud por hora. Varias necesidades críticas a la vez se suman; un malestar sin tratar también desgasta.
    func healthRate(_ save: GameSave, _ pet: Pet, at t: Date) -> Double {
        let mode = save.settings.careMode, rules = balance.vital, health = pet.needs.health
        let unwell = pet.clinic?.current?.isUnwell == true
        var rate = 0.0
        if let risk = pet.riskSince {
            if t >= risk.addingTimeInterval((balance.health.riskGraceHours[mode.rawValue] ?? 3) * 3600) {
                let count = Double(max(1, neglected(pet).count))
                rate = -balance.health.decayPerHour * (balance.needs.modeMultiplier[mode.rawValue] ?? 1) * (1 + rules.eachExtraNeed * (count - 1))
            }
        } else if !unwell, GameEngine.basics.allSatisfy({ pet.needs[$0] > balance.needs.attentionThreshold + GameEngine.epsilon }) {
            rate = balance.health.recoveryPerHour
        }
        // Un malestar solo no mata: deja de restar en `ailmentFloor`.
        if unwell, rate < 0 || health > rules.ailmentFloor + GameEngine.epsilon { rate -= rules.ailmentPerHour }
        if rate < 0, health <= healthFloor(save, at: t) + GameEngine.epsilon { return 0 }
        if rate > 0, health >= 100 - GameEngine.epsilon { return 0 }
        return rate
    }

    /// Unas necesidades arrastran a otras: con hambre se cansa antes, sucia está incómoda, sola se entristece.
    func linkedDrain(_ save: GameSave, _ pet: Pet, _ kind: NeedKind) -> Double {
        var factor = 1.0
        for link in balance.needs.links where link.affects == kind && pet.needs[link.when] <= balance.needs.attentionThreshold + GameEngine.epsilon {
            factor *= link.multiplier
        }
        if kind == .comfort || kind == .hygiene, dirt(save, pet.room) >= balance.vital.dirtyHome - GameEngine.epsilon {
            factor *= kind == .comfort ? balance.vital.dirtyComfort : balance.gut.dirtyHygiene
        }
        return factor
    }

    func settleVital(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var pet = save.pet, isMortal(save, at: t) else { return false }
        var vital = pet.vital ?? VitalState()
        let health = pet.needs.health
        if health <= GameEngine.epsilon {
            let open = pet.careEvents.filter { $0.resolvedAt == nil && GameEngine.basics.contains($0.need) }
            vital.cause = open.min { $0.startedAt < $1.startedAt }?.need.rawValue ?? neglected(pet).first?.rawValue
            vital.diedAt = t
            vital.graveSince = nil
            pet.vital = vital
            pet.status = .dead
            pet.sleep.isAsleep = false
            pet.sleep.since = nil
            pet.riskSince = nil
            pet.digestion = []
            save.pet = pet
            save.pendingMoments = []
            journal(&save, at: t, "died", ["name": pet.name, "need": vital.cause ?? ""])
            ctx.note(t, "died")
            ctx.events.append(.died)
            return true
        }
        if vital.graveSince == nil, health <= balance.vital.graveBelow + GameEngine.epsilon {
            vital.graveSince = t
            vital.doses = 0
            vital.doseAt = nil
            pet.vital = vital
            save.pet = pet
            journal(&save, at: t, "grave", ["name": pet.name])
            ctx.note(t, "grave")
            ctx.events.append(.becameGrave)
            return true
        }
        if vital.graveSince != nil, health >= balance.vital.graveExit - GameEngine.epsilon {
            vital.graveSince = nil
            vital.survived += 1
            pet.vital = vital
            save.pet = pet
            journal(&save, at: t, "survived", ["name": pet.name])
            ctx.note(t, "survived")
            ctx.events.append(.pulledThrough)
            return true
        }
        return false
    }

    /// Tratamiento de urgencia. Necesita que antes haya comido y bebido, y tiempo entre dosis.
    func intensiveCare(_ save: inout GameSave, now: Date, tz: TimeZone, events: inout [GameEvent]) throws {
        guard let patient = save.pet, patient.vital?.graveSince != nil else { throw GameError.notNeeded }
        let report = vitalReport(of: save, at: now)
        if let need = report?.blockedBy.flatMap(NeedKind.init(rawValue:)) { throw GameError.needsFirst(need) }
        guard (report?.secondsToDose ?? 0) <= 0 else { throw GameError.notNeeded }
        touch(&save, now: now, tz: tz)
        guard var pet = save.pet, var vital = pet.vital else { return }
        vital.doses += 1
        vital.doseAt = now
        pet.vital = vital
        pet.needs.health += balance.vital.doseHealth
        pet.needs.comfort += balance.clinic.treatmentComfort
        save.pet = pet
        events.append(.caredAtClinic)
        grantBond(balance.vital.doseBondXP, &save, at: now, events: &events)
    }

    /// Cierra una vida: queda su recuerdo, y la casa, las semillas y las medallas pasan a quien venga después.
    func sayGoodbye(_ save: inout GameSave, events: inout [GameEvent]) throws {
        guard let pet = save.pet, pet.status == .dead, let diedAt = pet.vital?.diedAt else { throw GameError.notNeeded }
        let best = (pet.skills ?? [:]).max { ($0.value.points, $1.key) < ($1.value.points, $0.key) }
        save.memorials = (save.memorials ?? []) + [Memorial(
            id: pet.id, name: pet.name, lineage: pet.lineage, formID: pet.formID, stage: pet.stage, bornAt: pet.bornAt ?? pet.createdAt, diedAt: diedAt,
            cause: pet.vital?.cause, level: balance.levelInfo(totalXP: pet.totalXP).level, bondTier: balance.bondTier(for: pet.bondXP),
            skill: best?.key, skillPoints: best?.value.points ?? 0)]
        save.pet = nil
        save.pendingMoments = []
        save.awayReport = nil
        save.home.scrub()
        save.home.toiletFull = nil
        save.goals?.day = .min
        save.goals?.week = .min
        save.goals?.growth = nil
        save.watchedAt = nil
        events.append(.saidGoodbye)
    }

    /// Lo que hereda quien nace en una casa donde ya vivió alguien.
    func inheritedSkills(_ save: GameSave) -> [String: SkillState]? {
        guard let last = save.memorials?.last else { return nil }
        guard let skill = last.skill, last.skillPoints > 0 else { return [:] }
        var state = SkillState()
        state.points = min(balance.skills.pastMax, last.skillPoints * balance.vital.legacy)
        return [skill: state]
    }

    public func vitalReport(of save: GameSave, at now: Date) -> VitalReport? {
        guard let pet = save.pet, pet.hasHatched else { return nil }
        let vital = pet.vital ?? VitalState()
        // Si ya corre el margen de gracia, la cuenta atrás lo incluye: «estable» sería falso.
        let graceEnd = pet.riskSince?.addingTimeInterval((balance.health.riskGraceHours[save.settings.careMode.rawValue] ?? 3) * 3600)
        let grace = max(0, graceEnd?.timeIntervalSince(now) ?? 0)
        let rate = pet.status == .active && save.pause == nil ? healthRate(save, pet, at: now.addingTimeInterval(grace)) : 0
        let thirsty: [NeedKind] = [.hydration, .satiety]
        return VitalReport(
            grave: vital.graveSince != nil, secondsLeft: rate < 0 && isMortal(save, at: now) ? grace + pet.needs.health / -rate * 3600 : nil,
            health: pet.needs.health, goal: balance.vital.graveExit, doses: vital.doses,
            secondsToDose: max(0, vital.doseAt.map { $0.addingTimeInterval(balance.vital.doseMinutes * 60).timeIntervalSince(now) } ?? 0),
            blockedBy: thirsty.first { pet.needs[$0] <= balance.needs.attentionThreshold + GameEngine.epsilon }?.rawValue, cause: vital.cause)
    }
}
