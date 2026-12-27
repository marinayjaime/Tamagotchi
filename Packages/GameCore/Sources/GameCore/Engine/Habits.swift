#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Costumbres que la criatura aprende por repetición espaciada, vínculo y madurez.
public enum HabitID: String, Codable, CaseIterable, Sendable {
    case drink, eat, tidy, brush
}

public struct HabitState: Codable, Equatable, Sendable {
    public var practice = 0
    public var practicedAt: Date?
    public var learnedAt: Date?
    public var lastAt: Date?

    public init() {}
}

/// Vida propia: costumbres aprendidas y próxima escena.
public struct RoutineState: Codable, Equatable, Sendable {
    public var habits: [String: HabitState] = [:]
    public var nextSceneAt: Date?
    public var lastScene: String?

    public init() {}
}

public struct HabitReport: Codable, Equatable, Sendable {
    public var id: String
    public var practice: Int
    public var steps: Int
    public var learned: Bool
    /// Etapa y vínculo que aún le faltan, si los hay.
    public var needsStage: LifeStage?
    public var needsBond: BondTier?
}

extension GameEngine {
    private func rules(_ habit: HabitID) -> Balance.HabitRules? {
        balance.routine.habits.first { $0.id == habit }
    }

    private func reaches(_ pet: Pet, stage: LifeStage, bond: BondTier) -> Bool {
        let tiers = BondTier.allCases
        return pet.stage >= stage
            && (tiers.firstIndex(of: balance.bondTier(for: pet.bondXP)) ?? 0) >= (tiers.firstIndex(of: bond) ?? 0)
    }

    /// Una práctica cuenta como mucho una vez por intervalo: repetir seguido no enseña más.
    func practice(_ habit: HabitID, _ pet: inout Pet, at now: Date) {
        guard let rules = rules(habit) else { return }
        var routine = pet.routine ?? RoutineState()
        var state = routine.habits[habit.rawValue] ?? HabitState()
        guard state.learnedAt == nil, state.practice < rules.steps else { return }
        if let last = state.practicedAt, now.timeIntervalSince(last) < rules.spacingHours * 3600 { return }
        state.practice += 1
        state.practicedAt = now
        routine.habits[habit.rawValue] = state
        pet.routine = routine
    }

    private func wantsToAct(_ habit: HabitID, _ rules: Balance.HabitRules, _ save: GameSave, _ pet: Pet) -> Bool {
        switch habit {
        case .drink: return pet.needs.hydration <= rules.trigger + GameEngine.epsilon
        case .eat: return pet.needs.satiety <= rules.trigger + GameEngine.epsilon
        case .tidy: return (save.home.roomDirt.values.max() ?? 0) >= rules.trigger
        case .brush: return Double(pet.clinic?.sweetsSinceBrushing ?? 0) >= rules.trigger
        }
    }

    func routineThresholds(_ kind: NeedKind) -> [Double] {
        switch kind {
        case .hydration: return rules(.drink).map { [$0.trigger] } ?? []
        case .satiety: return rules(.eat).map { [$0.trigger] } ?? []
        default: return []
        }
    }

    func routineBoundaries(_ pet: Pet) -> [Date] {
        guard let routine = pet.routine else { return [] }
        var dates = routine.nextSceneAt.map { [$0] } ?? []
        for (id, state) in routine.habits {
            guard state.learnedAt != nil, let last = state.lastAt, let rules = HabitID(rawValue: id).flatMap({ rules($0) }) else { continue }
            dates.append(last.addingTimeInterval(rules.cooldownHours * talent(.habitRest, pet) * 3600))
        }
        return dates
    }

    /// Costumbres: se aprenden y, ya aprendidas, las hace sola cuando toca. Solo despierta.
    func settleHabits(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var pet = save.pet, !pet.sleep.isAsleep, var routine = pet.routine else { return false }
        for rules in balance.routine.habits {
            guard var state = routine.habits[rules.id.rawValue] else { continue }
            if state.learnedAt == nil {
                guard state.practice >= rules.steps, reaches(pet, stage: rules.minStage, bond: rules.minBond) else { continue }
                state.learnedAt = t
                routine.habits[rules.id.rawValue] = state
                pet.routine = routine
                pet.traits.nudge(.independence, by: 0.5)
                save.pet = pet
                journal(&save, at: t, "habit", ["habit": rules.id.rawValue])
                moment(&save, at: t, "habit", ["habit": rules.id.rawValue])
                ctx.events.append(.habitLearned(rules.id))
                return true
            }
            if let last = state.lastAt, t < last.addingTimeInterval(rules.cooldownHours * talent(.habitRest, pet) * 3600) { continue }
            guard wantsToAct(rules.id, rules, save, pet) else { continue }
            state.lastAt = t
            routine.habits[rules.id.rawValue] = state
            pet.routine = routine
            switch rules.id {
            case .drink, .eat:
                if rules.id == .drink { pet.needs.hydration += rules.amount } else { pet.needs.satiety += rules.amount }
                var rng = pet.rng
                let delay = rng.nextDouble(in: balance.feeding.digestionMinMinutes...balance.feeding.digestionMaxMinutes) * 60
                pet.digestion.append(DigestionEvent(id: rng.nextUUID(), dueAt: t.addingTimeInterval(delay), amount: rules.digestion))
                pet.rng = rng
            case .tidy:
                save.home.roomDirt = [:]
            case .brush:
                pet.clinic?.sweetsSinceBrushing = 0
                pet.clinic?.brushedAt = t
            }
            save.pet = pet
            ctx.note(t, "habit." + rules.id.rawValue)
            ctx.events.append(.didHabit(rules.id))
            return true
        }
        return false
    }

    /// Escenas espontáneas. Solo ocurren con el cuidador presente; si se cumplía la hora estando fuera, esperan a su vuelta.
    /// La hora y la elección salen del azar guardado en la partida: recargar no las cambia.
    func settleScene(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        let scenes = balance.routine
        guard var pet = save.pet, pet.stage >= scenes.sceneMinStage else { return false }
        var routine = pet.routine ?? RoutineState()
        guard let due = routine.nextSceneAt else {
            routine.nextSceneAt = t.addingTimeInterval(scenes.firstSceneMinutes * 60)
            pet.routine = routine
            save.pet = pet
            return true
        }
        // La salud y las necesidades críticas pasan por delante.
        guard t >= due, !pet.sleep.isAsleep, t.timeIntervalSince(save.lastInteractionAt) <= scenes.presenceMinutes * 60,
              pet.clinic?.current?.isUnwell != true,
              !NeedKind.allCases.contains(where: { pet.needs[$0] <= balance.needs.criticalThreshold + GameEngine.epsilon }) else { return false }
        let today = "day:\(GameEngine.dayIndex(t, ctx.tz)):scene:"
        let options = scenes.scenes.filter { scene in
            scene.id != routine.lastScene && reaches(pet, stage: scene.minStage, bond: scene.minBond)
                && !(scene.oncePerDay && save.claimedKeys.contains(today + scene.id))
        }
        var rng = pet.rng
        routine.nextSceneAt = t.addingTimeInterval(rng.nextDouble(in: scenes.minMinutes...scenes.maxMinutes) * 60)
        guard !options.isEmpty else {
            pet.rng = rng
            pet.routine = routine
            save.pet = pet
            return true
        }
        // Cada escena pesa según los rasgos que la inspiran: la personalidad se nota en lo que hace.
        let weights = options.map { scene in
            let mean = scene.traits.map { pet.traits[$0] }.reduce(0, +) / Double(max(1, scene.traits.count))
            return max(1, mean * mean / 100)
        }
        var roll = rng.nextDouble() * weights.reduce(0, +)
        var chosen = options[options.count - 1]
        for (scene, weight) in zip(options, weights) {
            roll -= weight
            if roll < 0 { chosen = scene; break }
        }
        let seeds = chosen.seedsMax > 0 ? rng.nextInt(in: chosen.seedsMin...chosen.seedsMax) : 0
        for (name, amount) in chosen.needs { if let kind = NeedKind(rawValue: name) { pet.needs[kind] += amount } }
        for trait in chosen.traits { pet.traits.nudge(trait, by: 0.05) }
        routine.lastScene = chosen.id
        pet.rng = rng
        pet.routine = routine
        save.pet = pet
        if chosen.oncePerDay { _ = claim(&save, today + chosen.id) }
        if seeds > 0 {
            save.wallet.seeds += seeds
            ledger(&save, id: save.rng.nextUUID(), at: t, seeds: seeds, items: [:], reason: "gift", source: chosen.id)
            journal(&save, at: t, "gift", ["seeds": String(seeds)])
        }
        ctx.events.append(.scene(id: chosen.id, seeds: seeds))
        return true
    }

    public func habitReports(of save: GameSave) -> [HabitReport] {
        guard let pet = save.pet, pet.hasHatched else { return [] }
        return balance.routine.habits.map { rules in
            let state = pet.routine?.habits[rules.id.rawValue] ?? HabitState(), learned = state.learnedAt != nil
            let tiers = BondTier.allCases
            let bond = tiers.firstIndex(of: balance.bondTier(for: pet.bondXP)) ?? 0
            return HabitReport(id: rules.id.rawValue, practice: state.practice, steps: rules.steps, learned: learned,
                               needsStage: !learned && pet.stage < rules.minStage ? rules.minStage : nil,
                               needsBond: !learned && bond < (tiers.firstIndex(of: rules.minBond) ?? 0) ? rules.minBond : nil)
        } + [HabitReport(id: "toilet", practice: Int(min(pet.toiletTraining, balance.toilet.autoUseTraining) / balance.toilet.trainingPerUse),
                         steps: Int(balance.toilet.autoUseTraining / balance.toilet.trainingPerUse),
                         learned: pet.toiletTraining >= balance.toilet.autoUseTraining, needsStage: nil, needsBond: nil)]
    }
}
