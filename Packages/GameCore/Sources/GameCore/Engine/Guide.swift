#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Lo más útil que se puede hacer ahora mismo. La pantalla enseña uno solo.
public struct GuideStep: Codable, Equatable, Sendable {
    /// need: lo pide el cuerpo · claim: hay premio · plot: el huerto · task: para crecer · quest: encargo de hoy
    /// asleep, waitCrop, waitGrow, free: no hay nada que hacer; dice qué viene después.
    public var kind: String
    /// Cuidado que lo resuelve, si es de cuidar.
    public var care: String?
    public var metric: String?
    public var target: Int?
    public var progress: Int?
    public var quest: String?
    public var plot: Int?
    public var chore: String?
    public var crop: String?
    public var urgent = false
    public var secondsLeft: Double?
}

/// Un mapa del progreso: dónde está, cuánto lleva y qué puede hacerse ya.
public struct GuideReport: Codable, Equatable, Sendable {
    public enum When: String, Codable, Sendable {
        /// Se puede hacer ya · todavía no toca · lo hace por su cuenta
        case now, later, alone
    }
    public var step: GuideStep
    public var stages: [String]
    public var stage: String
    /// Parte vivida (tareas), parte de la edad cumplida y media de las dos: el anillo.
    public var lived: Double
    public var aged: Double
    public var whole: Double
    public var secondsLeft: Double?
    public var when: [String: When]
}

extension GameEngine {
    /// Si quien cuida puede avanzar ahora en algo, si debe esperar o si depende solo de la criatura.
    func opportunity(_ metric: GoalMetric, _ save: GameSave, _ pet: Pet, at now: Date, _ tz: TimeZone) -> GuideReport.When {
        func open(_ ok: Bool) -> GuideReport.When { ok ? .now : .later }
        let plots = save.yard?.plots ?? []
        switch metric {
        case .meals: return open(pet.needs.satiety < balance.feeding.fullThreshold)
        case .drinks: return open(pet.needs.hydration < balance.feeding.hydrationFullThreshold)
        case .caresses: return open(affectionCharge(pet, at: now) > 0.5 * balance.affection.costPerStroke)
        case .plays: return open(playCharge(pet, at: now) > 0.5 * balance.play.costPerPlay && pet.needs.energy >= balance.play.minEnergy && pet.vital?.graveSince == nil)
        case .baths: return open(pet.needs.hygiene < balance.hygiene.bathMeaningfulBelow)
        case .tidies: return open(dirtiest(save) > 5)
        case .sleeps:
            let bedtime = GameEngine.nextTimeOfDay(save.settings.bedtimeMinutes, after: now, tz)
            return open(isNight(now, tz, save.settings) || bedtime.timeIntervalSince(now) <= balance.sleep.earlyNightWindowMinutes * 60)
        case .games, .rainRecord, .memoryRecord, .gardenRecord, .pulseRecord, .fishRecord, .cookRecord, .choirRecord, .fishKinds, .songs, .perfectSongs:
            return open(catalog.miniGames.contains { pet.stage >= $0.minStage } && pet.needs.energy >= balance.play.minEnergy)
        case .checkups: return open(pet.stage >= .baby && (pet.clinic?.checkupAt.map { GameEngine.dayIndex($0, tz) != GameEngine.dayIndex(now, tz) } ?? true))
        case .handCares: return open(pet.needs.hygiene < balance.hygiene.bathMeaningfulBelow || canBrushTeeth(save, at: now))
        case .brushings: return open(clinicReport(of: save, at: now, timeZone: tz)?.canBrush ?? false)
        case .foods:
            return open(pet.needs.satiety < balance.feeding.fullThreshold && catalog.foods.contains { food in
                pet.foodPreferences[food.id] == nil && pet.stage >= food.minStage && (food.basic || (save.inventory[food.id] ?? 0) > 0 || (food.homemade != true && food.price <= save.wallet.seeds))
            })
        case .purchases: return open(catalog.foods.contains { !$0.basic && $0.homemade != true && pet.stage >= $0.minStage && $0.price <= save.wallet.seeds })
        case .quests: return open(save.goals.map { ($0.starter + $0.daily + $0.weekly).contains { $0.completedAt != nil && $0.claimedAt == nil } } ?? false)
        case .tending: return open(plots.indices.contains { chore(plots[$0], save, pet, season(at: now, save, tz), at: now) != nil })
        case .harvests, .crops: return open(plots.contains { ripe($0, at: now) })
        case .dishes, .recipes, .artworks, .projects, .craft, .mastery, .gifts, .habits, .collected, .findGroups: return .alone
        case .friendActs, .finds: return open(save.village.map { state in (state.trip ?? state.guest).map { !$0.greeted || !$0.fed || !$0.played || (state.trip != nil && $0.found != true) } ?? false } ?? false)
        case .errands, .chapters: return open(villageReport(of: save, at: now, timeZone: tz)?.jobs.contains { $0.ready && ($0.chapter > 0) == (metric == .chapters) } ?? false)
        case .trips: return open(save.village.map { state in state.friends.values.contains { hearts($0.points) >= village.tripHeart && $0.tripDay != GameEngine.dayIndex(now, tz) } } ?? false && pet.needs.energy >= village.tripEnergy)
        case .outings: return open(balance.outings.places.contains { outingBar($0, save, at: now, tz: tz) == nil })
        case .storyChapters, .storiesDone: return open(balance.outings.stories.contains { story in storyState(story, save, at: now, tz: tz) == "open" && balance.outings.places.contains { $0.id == story.place && outingBar($0, save, at: now, tz: tz) == nil } })
        case .friends, .hearts: return .later
        case .homeLevel: return open(homeReport(of: save, at: now)?.next?.ready ?? false)
        case .homeStars: return .now
        case .skill, .level, .bond, .stage, .days, .evolutions: return .later
        }
    }

    /// Lo que pide un bancal, por orden de prisa.
    func chore(_ plot: Plot, _ save: GameSave, _ pet: Pet, _ today: Season, at now: Date) -> String? {
        if plot.crop == nil {
            guard plot.tilled else { return save.yard.map { canTill($0) } ?? false ? "till" : nil }
            return balance.life.crops.contains { $0.level <= craftLevel(.garden, pet) && open($0, today) && (save.yard?.stock[$0.id] ?? 0) > 0 } ? "sow" : nil
        }
        return ripe(plot, at: now) ? "harvest" : weedy(plot, at: now) ? "weed" : moisture(plot, at: now) <= 0 ? "water" : nil
    }

    public func guide(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> GuideReport? {
        guard let pet = save.pet, pet.hasHatched, let view = snapshot(of: save, at: now, timeZone: tz), let goals = goalsReport(of: save, at: now, timeZone: tz) else { return nil }
        var when: [String: GuideReport.When] = [:]
        for metric in GoalMetric.allCases { when[metric.rawValue] = opportunity(metric, save, pet, at: now, tz) }

        // Cuentan las tareas que más cerca están de cumplirse: son las que hacen falta.
        let tasks = goals.growth?.tasks ?? [], need = goals.growth?.need ?? 0
        let parts = tasks.map { $0.done ? 1 : Double($0.progress) / Double(max(1, $0.target)) }.sorted(by: >).prefix(need)
        let lived = need > 0 ? parts.reduce(0, +) / Double(need) : 1, aged = view.stageProgress ?? 1

        return GuideReport(step: step(save, pet, view, goals, when, season(at: now, save, tz), at: now), stages: LifeStage.allCases.filter { $0 != .egg }.map(\.rawValue), stage: pet.stage.rawValue,
                           lived: lived, aged: aged, whole: (lived + aged) / 2, secondsLeft: view.secondsToNextStage, when: when)
    }

    private func step(_ save: GameSave, _ pet: Pet, _ view: PetSnapshot, _ goals: GoalsReport, _ when: [String: GuideReport.When], _ today: Season, at now: Date) -> GuideStep {
        if pet.sleep.isAsleep { return GuideStep(kind: "asleep") }
        // Primero, el cuerpo y la casa.
        let pressing = view.wish.flatMap { view.bands[$0]?.order }.map { $0 <= NeedBand.low.order } ?? false
        if let care = view.suggestion, pressing || [.clinic, .toilet, .clean].contains(care) { return GuideStep(kind: "need", care: care.rawValue, urgent: true) }
        // Un premio ganado se recoge antes de seguir.
        let quests = goals.starter + goals.daily + goals.weekly
        if let done = quests.first(where: { $0.completed && !$0.claimed }) { return GuideStep(kind: "claim", metric: done.metric, target: done.target, quest: done.id) }
        // El huerto: primero cosechar, luego lo que se estropea.
        let plots = save.yard?.plots ?? [], jobs = plots.indices.compactMap { i in chore(plots[i], save, pet, today, at: now).map { (i, $0) } }
        for wanted in ["harvest", "water", "weed"] {
            if let job = jobs.first(where: { $0.1 == wanted }) { return GuideStep(kind: "plot", plot: job.0, chore: wanted, crop: plots[job.0].crop) }
        }
        if let care = view.suggestion { return GuideStep(kind: "need", care: care.rawValue) }
        // Después, lo que más cerca está de cumplirse para crecer y, si no, los encargos del día.
        func open(_ metric: String) -> Bool { when[metric] == .now && metric != GoalMetric.quests.rawValue && metric != GoalMetric.tending.rawValue }
        let short = goals.growth.map { $0.done < $0.need } ?? false
        if short, let task = goals.growth?.tasks.filter({ !$0.done && open($0.metric) }).max(by: { Double($0.progress) / Double($0.target) < Double($1.progress) / Double($1.target) }) {
            return GuideStep(kind: "task", metric: task.metric, target: task.target, progress: task.progress)
        }
        if let quest = (goals.starter + goals.daily).first(where: { !$0.completed && open($0.metric) }) {
            return GuideStep(kind: "quest", metric: quest.metric, target: quest.target, progress: quest.progress, quest: quest.id)
        }
        if let job = jobs.first { return GuideStep(kind: "plot", plot: job.0, chore: job.1) }
        // Nada pendiente: qué es lo próximo que va a pasar.
        let crops = plots.compactMap { plot in harvestIn(plot, at: now).map { (plot.crop, $0) } }.min { $0.1 < $1.1 }
        if let left = view.secondsToNextStage, left > 0, !short, left < crops?.1 ?? .infinity { return GuideStep(kind: "waitGrow", secondsLeft: left) }
        if let crops { return GuideStep(kind: "waitCrop", crop: crops.0, secondsLeft: crops.1) }
        return GuideStep(kind: "free")
    }
}
