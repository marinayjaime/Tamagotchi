#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Solo hay habilidades con una actividad real detrás. Cocina, jardinería, pesca… llegarán con sus sistemas.
public enum SkillID: String, Codable, CaseIterable, Sendable { case athletics, logic, sociability, selfCare, order }

/// Actividades que ejercitan una habilidad.
public enum PracticeKind: String, Codable, CaseIterable, Sendable {
    case play, rainGame, rhythm, puzzle, fishing, cooking, choir, caress, bath, brush, checkup, treatment, clean, toilet, bedtime
}

/// Qué cambia un talento. `gardenMoves` suma; el resto multiplica.
public enum TalentEffect: String, Codable, CaseIterable, Sendable {
    case playEnergy, playHappiness, sleepEnergy, rainBowl
    case memoryPreview, gardenMoves, gameEnergy, gameHappiness
    case caressSocial, caressRest, socialDecay, playSocial
    case hygieneDecay, bathComfort, recoveryTime, brushHygiene
    case comfortDecay, bathroomDecay, habitRest, sleepComfort
}

public struct SkillState: Codable, Equatable, Sendable {
    /// Práctica total: única fuente del nivel. Nunca baja.
    public var points: Double = 0
    /// Práctica del día, para que insistir rinda cada vez menos.
    public var day = 0
    public var today: Double = 0
    /// Talento elegido en cada escalón y cuándo.
    public var talents: [String: String] = [:]
    public var chosenAt: [String: Date] = [:]

    public init() {}
}

public struct TalentReport: Codable, Equatable, Sendable {
    public var id: String
    public var effect: String
    /// Tanto por ciento que cambia, o unidades si suma.
    public var amount: Int
    public var level: Int
    public var unlocked: Bool
    public var chosen: Bool
    /// Segundos hasta poder cambiar la elección de este escalón.
    public var secondsLeft: Double
}

/// Lo que ejercita una habilidad y cuántos puntos da con ganas.
public struct PracticeReport: Codable, Equatable, Sendable {
    public var kind: String
    public var points: Int
}

public struct SkillReport: Codable, Equatable, Sendable {
    public var id: String
    public var level: Int
    public var maxLevel: Int
    public var points: Int
    public var needed: Int
    public var favorite: Bool
    /// Hoy ya ha practicado mucho: rinde menos.
    public var tired: Bool
    /// Parte de la práctica de hoy que rinde del todo, ya gastada.
    public var today: Double
    public var practice: [PracticeReport]
    public var talents: [TalentReport]
}

public struct SkillsReport: Codable, Equatable, Sendable {
    public var skills: [SkillReport]
    /// Escalones abiertos sin talento elegido.
    public var openSlots: Int
}

extension GameEngine {
    func skillLevel(points: Double) -> (level: Int, into: Double, needed: Double) {
        let rules = balance.skills
        var left = max(0, points)
        for level in 0..<rules.maxLevel {
            let needed = rules.basePoints + rules.pointsPerLevel * Double(level)
            if left < needed { return (level, left, needed) }
            left -= needed
        }
        return (rules.maxLevel, 0, 0)
    }

    public func skillLevel(_ skill: SkillID, of pet: Pet) -> Int { skillLevel(points: pet.skills?[skill.rawValue]?.points ?? 0).level }

    /// Valor de un efecto si algún talento elegido lo tiene; `nil` si no.
    func talentValue(_ effect: TalentEffect, _ pet: Pet) -> Double? {
        guard let skills = pet.skills else { return nil }
        for state in skills.values where !state.talents.isEmpty {
            for id in state.talents.values {
                if let rule = balance.skills.talents.first(where: { $0.id == id }), rule.effect == effect { return rule.value }
            }
        }
        return nil
    }

    /// Multiplicador de un efecto: 1 sin talento.
    func talent(_ effect: TalentEffect, _ pet: Pet) -> Double { talentValue(effect, pet) ?? 1 }

    /// Practicar suma según el esfuerzo real. Pasada la práctica normal del día rinde cada vez menos, hasta cero.
    func train(_ kind: PracticeKind, by strength: Double = 1, _ save: inout GameSave, at now: Date, tz: TimeZone, events: inout [GameEvent]) {
        guard var pet = save.pet, let rule = balance.skills.practice.first(where: { $0.kind == kind }), strength.isFinite, strength > 0 else { return }
        var skills = pet.skills ?? [:]
        var state = skills[rule.skill.rawValue] ?? SkillState()
        let day = GameEngine.dayIndex(now, tz), full = balance.skills.dailyFull
        // Solo hacia delante: retrasar el reloj no devuelve el cupo.
        if day > state.day { state.day = day; state.today = 0 }
        let before = skillLevel(points: state.points).level
        let gain = rule.points * min(1, strength) * (1 - (state.today - full) / full).clamped(0, 1)
        guard gain > 0, before < balance.skills.maxLevel else { return }
        state.points += gain
        state.today += gain
        skills[rule.skill.rawValue] = state
        pet.skills = skills
        save.pet = pet
        let after = skillLevel(points: state.points).level
        guard after > before else { return }
        for level in (before + 1)...after {
            events.append(.skillLevel(skill: rule.skill, level: level))
            if level % 5 == 0 { journal(&save, at: now, "skill", ["skill": rule.skill.rawValue, "level": String(level)]) }
            grantXP(balance.skills.levelXP, &save, at: now, events: &events)
        }
    }

    /// Una partida anterior a las habilidades empieza con parte de lo ya practicado.
    func startSkills(_ save: inout GameSave) {
        guard var pet = save.pet, pet.hasHatched, pet.skills == nil else { return }
        let counts = save.goals?.counts ?? [:], games = save.miniGames
        func count(_ metric: GoalMetric) -> Int { counts[metric.rawValue] ?? 0 }
        let past: [(PracticeKind, Int)] = [
            (.play, count(.plays)), (.caress, count(.caresses)), (.bath, count(.baths)), (.brush, count(.brushings)), (.checkup, count(.checkups)),
            (.clean, count(.tidies)), (.bedtime, count(.sleeps)), (.rainGame, games[RainGame.gameID]?.plays ?? 0), (.rhythm, games[PulseGame.gameID]?.plays ?? 0),
            (.puzzle, (games[MemoryGame.gameID]?.plays ?? 0) + (games[GardenGame.gameID]?.plays ?? 0)),
        ]
        var skills: [String: SkillState] = [:]
        for (kind, times) in past where times > 0 {
            guard let rule = balance.skills.practice.first(where: { $0.kind == kind }) else { continue }
            var state = skills[rule.skill.rawValue] ?? SkillState()
            state.points = min(balance.skills.pastMax, state.points + rule.points * Double(times) * balance.skills.pastFactor)
            skills[rule.skill.rawValue] = state
        }
        pet.skills = skills
        save.pet = pet
    }

    /// Un talento por escalón. Se puede cambiar cada cierto tiempo sin perder práctica.
    func chooseTalent(_ id: String, _ save: inout GameSave, at now: Date, events: inout [GameEvent]) throws {
        guard let rule = balance.skills.talents.first(where: { $0.id == id }) else { throw GameError.unknownItem(id) }
        guard var pet = save.pet, var state = pet.skills?[rule.skill.rawValue], skillLevel(points: state.points).level >= rule.level else { throw GameError.notNeeded }
        let slot = String(rule.level)
        guard state.talents[slot] != id else { throw GameError.notNeeded }
        if let last = state.chosenAt[slot], now.timeIntervalSince(last) < balance.skills.changeHours * 3600 { throw GameError.notNeeded }
        state.talents[slot] = id
        state.chosenAt[slot] = now
        pet.skills?[rule.skill.rawValue] = state
        save.pet = pet
        events.append(.talentChosen(id: id))
    }

    public func skillsReport(of save: GameSave, at now: Date, timeZone: TimeZone) -> SkillsReport? {
        guard let pet = save.pet, pet.hasHatched else { return nil }
        let skills = pet.skills ?? [:], rules = balance.skills, day = GameEngine.dayIndex(now, timeZone)
        let best = skills.values.map(\.points).max() ?? 0
        var open = 0, favoriteFound = false
        let reports = SkillID.allCases.map { skill in
            let state = skills[skill.rawValue] ?? SkillState(), info = skillLevel(points: state.points)
            let talents = rules.talents.filter { $0.skill == skill }.map { rule in
                let slot = String(rule.level), chosen = state.talents[slot] == rule.id
                return TalentReport(
                    id: rule.id, effect: rule.effect.rawValue,
                    amount: rule.effect == .gardenMoves ? Int(rule.value) : Int((abs(rule.value - 1) * 100).rounded()),
                    level: rule.level, unlocked: info.level >= rule.level, chosen: chosen,
                    secondsLeft: chosen ? 0 : max(0, state.chosenAt[slot].map { $0.addingTimeInterval(rules.changeHours * 3600).timeIntervalSince(now) } ?? 0))
            }
            open += Set(talents.filter(\.unlocked).map(\.level)).subtracting(talents.filter(\.chosen).map(\.level)).count
            let favorite = !favoriteFound && best > 0 && state.points == best
            if favorite { favoriteFound = true }
            return SkillReport(id: skill.rawValue, level: info.level, maxLevel: rules.maxLevel, points: Int(info.into), needed: Int(info.needed),
                               favorite: favorite, tired: state.day == day && state.today >= rules.dailyFull,
                               today: state.day == day ? (state.today / rules.dailyFull).clamped(0, 1) : 0,
                               practice: rules.practice.filter { $0.skill == skill }.map { PracticeReport(kind: $0.kind.rawValue, points: Int($0.points)) }, talents: talents)
        }
        return SkillsReport(skills: reports, openSlots: open)
    }

    /// Partida de minijuego con los talentos de la criatura aplicados.
    /// Los juegos que no dependen de cómo está la partida. Pesca, cocina y coro se empiezan en `Active.swift`.
    public func startMiniGame(_ id: String, seed: UInt64, for pet: Pet?) -> (any MiniGameSession)? {
        switch id {
        case RainGame.gameID: return RainGame(seed: seed, bowlScale: pet.map { talent(.rainBowl, $0) } ?? 1)
        case MemoryGame.gameID: return MemoryGame(seed: seed, previewScale: pet.map { talent(.memoryPreview, $0) } ?? 1)
        case GardenGame.gameID: return GardenGame(seed: seed, extraMoves: Int(pet.flatMap { talentValue(.gardenMoves, $0) } ?? 0))
        case PulseGame.gameID: return PulseGame(seed: seed)
        default: return nil
        }
    }
}
