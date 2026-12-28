#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum QuestKind: String, Codable, CaseIterable, Sendable { case starter, daily, weekly }

/// Lo que se puede contar. Los de la segunda línea se leen del estado; el resto son acciones acumuladas.
public enum GoalMetric: String, Codable, CaseIterable, Sendable {
    case meals, drinks, caresses, plays, baths, tidies, sleeps, games, checkups, brushings, purchases, gifts, evolutions, quests
    case foods, habits, skill, level, bond, stage, days, rainRecord, memoryRecord, gardenRecord, pulseRecord, fishRecord, cookRecord, choirRecord, fishKinds, songs, perfectSongs
    /// Vida propia. `tending` cuenta lo que hace quien juega en el huerto; el resto se lee de la casa.
    case tending, harvests, crops, dishes, recipes, artworks, projects, craft, mastery
    /// Baños y cepillados con el dedo.
    case handCares
    /// Vecinos: gestos con ellos, encargos, viajes, tesoros encontrados, conocidos y corazones.
    case friendActs, errands, trips, finds, friends, hearts, chapters
    /// Casa: nivel y estrellas de sus estancias.
    case homeLevel, homeStars
    /// Colección: hallazgos distintos y series completas.
    case collected, findGroups
    /// Fuera de casa: paseos, capítulos vividos e historias terminadas.
    case outings, storyChapters, storiesDone

    /// Se mide por lo que hay, no por lo hecho desde cierto momento.
    var isLevel: Bool {
        switch self {
        case .foods, .habits, .skill, .level, .bond, .stage, .days, .rainRecord, .memoryRecord, .gardenRecord, .pulseRecord, .fishRecord, .cookRecord, .choirRecord, .fishKinds, .songs, .perfectSongs, .storyChapters, .storiesDone, .crops, .recipes, .projects, .craft, .mastery, .friends, .hearts, .chapters, .homeLevel, .homeStars, .collected, .findGroups: return true
        default: return false
        }
    }
}

/// Tareas de la etapa en curso.
public struct GrowthState: Codable, Equatable, Sendable {
    public var stage: LifeStage
    public var base: [String: Int] = [:]
    public var done: [String] = []
}

public struct GrowthReport: Codable, Equatable, Sendable {
    public struct Task: Codable, Equatable, Sendable {
        public var metric: String
        public var target: Int
        public var progress: Int
        public var done: Bool
    }
    public var stage: String
    public var need: Int
    public var done: Int
    public var tasks: [Task]
}

public struct QuestState: Codable, Equatable, Sendable {
    public var id: String
    /// Cuenta que había al activarse: solo suma lo hecho desde entonces.
    public var base: Int
    public var completedAt: Date?
    public var claimedAt: Date?
}

public struct GoalsState: Codable, Equatable, Sendable {
    public var counts: [String: Int] = [:]
    public var day = 0
    public var week = 0
    public var starter: [QuestState] = []
    public var daily: [QuestState] = []
    public var weekly: [QuestState] = []
    /// Peldaño alcanzado de cada medalla y cuándo se logró el último.
    public var medals: [String: Int] = [:]
    public var medalDates: [String: Date] = [:]
    public var growth: GrowthState?

    public init() {}
}

public struct QuestReport: Codable, Equatable, Sendable {
    public var id: String
    public var metric: String
    public var target: Int
    public var progress: Int
    public var completed: Bool
    public var claimed: Bool
    public var seeds: Int
    public var xp: Int
}

public struct MedalReport: Codable, Equatable, Sendable {
    public var id: String
    public var metric: String
    public var tier: Int
    public var tiers: Int
    public var value: Int
    /// Meta del siguiente peldaño, o del último si ya están todos.
    public var target: Int
    public var hidden: Bool
    public var earnedAt: Date?
}

public struct GoalsReport: Codable, Equatable, Sendable {
    public var starter: [QuestReport]
    public var daily: [QuestReport]
    public var weekly: [QuestReport]
    public var medals: [MedalReport]
    public var growth: GrowthReport?
    public var claimable: Int
    public var secondsToNextDay: Double
}

extension GameEngine {
    /// Semana natural, de lunes a domingo.
    static func weekIndex(day: Int) -> Int { Int((Double(day + 3) / 7).rounded(.down)) }

    private func quest(_ id: String) -> Balance.QuestRules? { balance.goals.quests.first { $0.id == id } }

    func value(_ metric: GoalMetric, _ save: GameSave, _ goals: GoalsState) -> Int {
        guard let pet = save.pet else { return 0 }
        switch metric {
        case .foods: return pet.foodPreferences.count
        case .habits: return habitReports(of: save).filter(\.learned).count
        case .skill: return SkillID.allCases.map { skillLevel($0, of: pet) }.max() ?? 0
        case .level: return balance.levelInfo(totalXP: pet.totalXP).level
        case .bond: return BondTier.allCases.firstIndex(of: balance.bondTier(for: pet.bondXP)) ?? 0
        case .stage: return LifeStage.allCases.firstIndex(of: pet.stage) ?? 0
        case .days: return pet.bornAt.map { max(0, Int(save.lastSimulatedAt.timeIntervalSince($0) / 86400)) } ?? 0
        case .rainRecord: return save.miniGames[RainGame.gameID]?.bestScore ?? 0
        case .memoryRecord: return save.miniGames[MemoryGame.gameID]?.bestScore ?? 0
        case .gardenRecord: return save.miniGames[GardenGame.gameID]?.bestScore ?? 0
        case .pulseRecord: return save.miniGames[PulseGame.gameID]?.bestScore ?? 0
        case .fishRecord: return save.miniGames[FishingGame.gameID]?.bestScore ?? 0
        case .cookRecord: return save.miniGames[CookGame.gameID]?.bestScore ?? 0
        case .choirRecord: return save.miniGames[ChoirGame.gameID]?.bestScore ?? 0
        case .fishKinds: return save.fishBook?.count ?? 0
        case .songs: return save.songs?.count ?? 0
        case .perfectSongs: return save.songs?.filter { $0.stars == 3 }.count ?? 0
        case .harvests: return save.yard?.harvested.values.reduce(0, +) ?? 0
        case .crops: return save.yard?.harvested.count ?? 0
        case .dishes: return save.yard?.cooked.values.reduce(0, +) ?? 0
        case .artworks: return save.yard?.painted ?? 0
        case .projects: return balance.life.projects.filter { (save.yard?.works[$0.id] ?? 0) >= $0.sessions }.count
        case .recipes: return save.yard?.cooked.count ?? 0
        case .mastery: return Craft.allCases.map { craftLevel($0, pet) }.reduce(0, +)
        case .craft: return Craft.allCases.map { craftLevel($0, pet) }.max() ?? 0
        case .friends: return save.village?.friends.count ?? 0
        case .hearts: return save.village?.friends.values.map { hearts($0.points) }.reduce(0, +) ?? 0
        case .chapters: return save.village?.friends.values.map(\.chapter).reduce(0, +) ?? 0
        case .homeLevel: return dwelling(of: save).level
        case .homeStars: return dwelling(of: save).stars.values.reduce(0, +)
        case .collected: return save.finds?.got.count ?? 0
        case .storyChapters: return balance.outings.stories.reduce(0) { $0 + (save.outings?.stories[$1.id].map { r in r.finishedAt != nil ? r.chapter + 1 : r.chapter } ?? 0) }
        case .storiesDone: return save.outings?.stories.values.filter { $0.finishedAt != nil }.count ?? 0
        case .findGroups: return save.finds?.done.count ?? 0
        default: return goals.counts[metric.rawValue] ?? 0
        }
    }

    /// Traduce lo ocurrido a cuentas. Las costumbres y lo que pasa a solas no completan misiones del cuidador.
    private func tally(_ events: [GameEvent], byCaretaker: Bool, _ counts: inout [String: Int]) {
        for event in events {
            let metric: GoalMetric?
            switch event {
            case .evolved: metric = .evolutions
            case let .scene(_, seeds): metric = seeds > 0 ? .gifts : nil
            case .ate where byCaretaker: metric = .meals
            case .drank where byCaretaker: metric = .drinks
            // Repetir sin pausa no cuenta: es el mismo umbral que da vínculo pleno.
            case let .caressed(strength) where byCaretaker: metric = strength > 0.5 ? .caresses : nil
            case let .played(_, strength) where byCaretaker: metric = strength > 0.5 ? .plays : nil
            case .bathed where byCaretaker: metric = .baths
            case .roomCleaned where byCaretaker: metric = .tidies
            case .fellAsleep where byCaretaker: metric = .sleeps
            case .miniGameRewarded where byCaretaker: metric = .games
            case .checkupDone where byCaretaker, .diagnosed where byCaretaker: metric = .checkups
            case .brushed where byCaretaker: metric = .brushings
            case .handCared where byCaretaker: metric = .handCares
            case .tended where byCaretaker, .sown where byCaretaker: metric = .tending
            case .bought where byCaretaker: metric = .purchases
            case .friendAct where byCaretaker: metric = .friendActs
            case .errandDone where byCaretaker: metric = .errands
            case .tripStarted where byCaretaker: metric = .trips
            case .outingStarted where byCaretaker: metric = .outings
            case let .searched(_, heat, _, _) where byCaretaker: metric = heat == 3 ? .finds : nil
            default: metric = nil
            }
            if let metric { counts[metric.rawValue, default: 0] += 1 }
        }
    }

    /// Cuenta lo ocurrido, renueva misiones si ha cambiado el día y reparte medallas.
    func updateGoals(_ save: inout GameSave, at now: Date, tz: TimeZone, caretaker: [GameEvent], background: [GameEvent],
                     events: inout [GameEvent]) {
        guard let pet = save.pet, pet.hasHatched else { return }
        let isNew = save.goals == nil
        var goals = save.goals ?? initialGoals(pet, save)
        if !isNew {
            tally(background, byCaretaker: false, &goals.counts)
            let slept = goals.counts[GoalMetric.sleeps.rawValue]
            tally(caretaker, byCaretaker: true, &goals.counts)
            // Acostarla y despertarla una y otra vez no cuenta: entre dos sueños tiene que pasar un rato.
            if goals.counts[GoalMetric.sleeps.rawValue] != slept {
                let minute = Int(now.timeIntervalSince1970 / 60)
                if let last = goals.counts["sleepMinute"], minute - last < 90 { goals.counts[GoalMetric.sleeps.rawValue] = slept } else { goals.counts["sleepMinute"] = minute }
            }
        }
        save.goals = goals
        renewQuests(&save, at: now, tz: tz, events: &events)
        completeQuests(&save, at: now, events: &events)
        growUp(&save, events: &events)
        startSkills(&save)
        awardMedals(&save, at: now, silent: isNew, events: &events)
    }

    /// Una partida anterior a las misiones conserva lo que ya había hecho.
    private func initialGoals(_ pet: Pet, _ save: GameSave) -> GoalsState {
        var goals = GoalsState()
        for (metric, key) in [(GoalMetric.meals, "meals"), (.drinks, "drinks"), (.caresses, "caresses"), (.plays, "plays"),
                              (.baths, "baths"), (.sleeps, "sleeps"), (.games, "games")] {
            goals.counts[metric.rawValue] = Int(pet.lifetime(key))
        }
        let past = save.journal
        goals.counts[GoalMetric.evolutions.rawValue] = past.filter { $0.kind == "evolved" }.count
        goals.counts[GoalMetric.gifts.rawValue] = past.filter { $0.kind == "gift" }.count
        goals.starter = balance.goals.quests.filter { $0.kind == .starter }.map { QuestState(id: $0.id, base: 0) }
        goals.day = Int.min
        goals.week = Int.min
        return goals
    }

    private func renewQuests(_ save: inout GameSave, at now: Date, tz: TimeZone, events: inout [GameEvent]) {
        let day = GameEngine.dayIndex(now, tz), week = GameEngine.weekIndex(day: day)
        // Solo se renuevan hacia delante: retrasar el reloj o viajar no da misiones nuevas.
        for kind in [QuestKind.daily, .weekly] {
            guard var goals = save.goals, kind == .daily ? day > goals.day : week > goals.week else { continue }
            // Lo cumplido y no recogido no se pierde.
            for quest in (kind == .daily ? goals.daily : goals.weekly) where quest.completedAt != nil && quest.claimedAt == nil {
                payQuest(quest.id, transaction: save.rng.nextUUID(), &save, at: now, events: &events)
            }
            goals = save.goals ?? goals
            let chosen = pickQuests(kind, period: kind == .daily ? day : week, save, goals)
            if kind == .daily { goals.day = day; goals.daily = chosen } else { goals.week = week; goals.weekly = chosen }
            save.goals = goals
        }
    }

    /// La elección depende solo de la partida y de la fecha: recargar no la cambia.
    private func pickQuests(_ kind: QuestKind, period: Int, _ save: GameSave, _ goals: GoalsState) -> [QuestState] {
        guard let pet = save.pet else { return [] }
        let untried = catalog.foods.filter { $0.homemade != true && $0.minStage <= pet.stage && pet.foodPreferences[$0.id] == nil }.count
        var pool = balance.goals.quests.filter { rule in
            rule.kind == kind && pet.stage >= rule.minStage && (rule.metric != .foods || untried >= rule.target)
        }
        var seed: UInt64 = 0xcbf2_9ce4_8422_2325
        for byte in Array("\(save.gameID.uuidString):\(kind.rawValue):\(period)".utf8) { seed = (seed ^ UInt64(byte)) &* 0x100_0000_01b3 }
        var rng = SeededRNG(seed: seed)
        var chosen: [QuestState] = []
        while chosen.count < balance.goals.reward(kind).count, !pool.isEmpty {
            let rule = pool.remove(at: rng.nextInt(in: 0...(pool.count - 1)))
            // Nunca dos iguales el mismo día.
            pool.removeAll { $0.metric == rule.metric }
            chosen.append(QuestState(id: rule.id, base: value(rule.metric, save, goals)))
        }
        return chosen
    }

    private func growthRule(_ stage: LifeStage) -> Balance.GrowthRules? { balance.goals.growth.first { $0.stage == stage } }

    /// ¿Ha vivido ya lo suficiente en esta etapa? El tiempo se mira aparte.
    func hasGrown(_ save: GameSave) -> Bool {
        if cozy != nil { return true }
        guard !growsFreely, let pet = save.pet, let rule = growthRule(pet.stage) else { return true }
        guard let state = save.goals?.growth, state.stage == pet.stage else { return false }
        return state.done.count >= rule.need
    }

    /// Una tarea cumplida no se descumple.
    private func growUp(_ save: inout GameSave, events: inout [GameEvent]) {
        guard var goals = save.goals, let pet = save.pet else { return }
        guard let rule = growthRule(pet.stage) else { goals.growth = nil; save.goals = goals; return }
        var state = goals.growth.flatMap { $0.stage == pet.stage ? $0 : nil } ?? {
            var fresh = GrowthState(stage: pet.stage)
            for name in rule.tasks.keys { if let metric = GoalMetric(rawValue: name), !metric.isLevel { fresh.base[name] = value(metric, save, goals) } }
            return fresh
        }()
        for name in rule.tasks.keys.sorted() where !state.done.contains(name) {
            guard let metric = GoalMetric(rawValue: name), value(metric, save, goals) - (state.base[name] ?? 0) >= rule.tasks[name]! else { continue }
            state.done.append(name)
            events.append(.growthTask(metric: name, done: state.done.count, need: rule.need))
        }
        goals.growth = state
        save.goals = goals
    }

    private func growthReport(_ save: GameSave, _ goals: GoalsState) -> GrowthReport? {
        guard let pet = save.pet, let rule = growthRule(pet.stage), let state = goals.growth, state.stage == pet.stage else { return nil }
        let order = GoalMetric.allCases.map(\.rawValue)
        let tasks = order.compactMap { name -> GrowthReport.Task? in
            guard let target = rule.tasks[name], let metric = GoalMetric(rawValue: name) else { return nil }
            let done = state.done.contains(name)
            return .init(metric: name, target: target, progress: done ? target : min(target, max(0, value(metric, save, goals) - (state.base[name] ?? 0))), done: done)
        }
        return GrowthReport(stage: pet.stage.rawValue, need: rule.need, done: state.done.count, tasks: tasks)
    }

    private func completeQuests(_ save: inout GameSave, at now: Date, events: inout [GameEvent]) {
        guard var goals = save.goals else { return }
        func check(_ list: inout [QuestState]) {
            for index in list.indices where list[index].completedAt == nil {
                guard let rule = quest(list[index].id), value(rule.metric, save, goals) - list[index].base >= rule.target else { continue }
                list[index].completedAt = now
                events.append(.questCompleted(id: rule.id))
            }
        }
        var starter = goals.starter, daily = goals.daily, weekly = goals.weekly
        check(&starter); check(&daily); check(&weekly)
        goals.starter = starter; goals.daily = daily; goals.weekly = weekly
        save.goals = goals
    }

    private func awardMedals(_ save: inout GameSave, at now: Date, silent: Bool, events: inout [GameEvent]) {
        guard var goals = save.goals else { return }
        for rule in balance.goals.medals {
            let current = value(rule.metric, save, goals), before = goals.medals[rule.id] ?? 0
            let tier = rule.tiers.filter { current >= $0 }.count
            guard tier > before else { continue }
            goals.medals[rule.id] = tier
            goals.medalDates[rule.id] = now
            if !silent { events.append(.medalEarned(id: rule.id, tier: tier)) }
        }
        save.goals = goals
    }

    func claimQuest(_ id: String, transaction: UUID, _ save: inout GameSave, at now: Date, events: inout [GameEvent]) throws {
        guard quest(id) != nil else { throw GameError.unknownItem(id) }
        guard let goals = save.goals, let state = (goals.starter + goals.daily + goals.weekly).first(where: { $0.id == id }),
              state.completedAt != nil, state.claimedAt == nil else { throw GameError.notNeeded }
        payQuest(id, transaction: transaction, &save, at: now, events: &events)
    }

    private func payQuest(_ id: String, transaction: UUID, _ save: inout GameSave, at now: Date, events: inout [GameEvent]) {
        guard let rule = quest(id), var goals = save.goals else { return }
        func mark(_ list: [QuestState]) -> [QuestState] {
            list.map { item in
                var item = item
                if item.id == id { item.claimedAt = now }
                return item
            }
        }
        goals.starter = mark(goals.starter)
        goals.daily = mark(goals.daily)
        goals.weekly = mark(goals.weekly)
        goals.counts[GoalMetric.quests.rawValue, default: 0] += 1
        save.goals = goals
        let reward = balance.goals.reward(rule.kind)
        save.wallet.seeds += reward.seeds
        ledger(&save, id: transaction, at: now, seeds: reward.seeds, items: [:], reason: "quest", source: id)
        events.append(.questClaimed(id: id, seeds: reward.seeds, xp: reward.xp))
        grantXP(reward.xp, &save, at: now, events: &events)
    }

    public func goalsReport(of save: GameSave, at now: Date, timeZone: TimeZone) -> GoalsReport? {
        guard let goals = save.goals, save.pet != nil else { return nil }
        func reports(_ list: [QuestState]) -> [QuestReport] {
            list.compactMap { state in
                guard let rule = quest(state.id) else { return nil }
                let done = state.completedAt != nil, reward = balance.goals.reward(rule.kind)
                return QuestReport(id: rule.id, metric: rule.metric.rawValue, target: rule.target,
                                   progress: done ? rule.target : min(rule.target, max(0, value(rule.metric, save, goals) - state.base)),
                                   completed: done, claimed: state.claimedAt != nil, seeds: reward.seeds, xp: reward.xp)
            }
        }
        let starter = reports(goals.starter), daily = reports(goals.daily), weekly = reports(goals.weekly)
        let medals = balance.goals.medals.map { rule in
            let tier = goals.medals[rule.id] ?? 0
            return MedalReport(id: rule.id, metric: rule.metric.rawValue, tier: tier, tiers: rule.tiers.count, value: value(rule.metric, save, goals),
                               target: rule.tiers[min(tier, rule.tiers.count - 1)], hidden: rule.secret && tier == 0, earnedAt: goals.medalDates[rule.id])
        }
        return GoalsReport(starter: starter, daily: daily, weekly: weekly, medals: medals, growth: growthReport(save, goals),
                           claimable: (starter + daily + weekly).filter { $0.completed && !$0.claimed }.count,
                           secondsToNextDay: GameEngine.nextTimeOfDay(0, after: now, timeZone).timeIntervalSince(now))
    }
}
