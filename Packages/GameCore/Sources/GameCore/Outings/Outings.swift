#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Paseos fuera de casa. Es de la casa, no de una criatura: las historias siguen aunque cambie quien las vive.
public struct OutingState: Codable, Equatable, Sendable {
    public struct Spot: Codable, Equatable, Sendable {
        public var id: String
        public var act: String
        public var done = false
    }
    public struct Trip: Codable, Equatable, Sendable {
        public var place: String
        public var from: Date
        public var until: Date
        public var steps: Int
        public var spots: [Spot]
    }
    public struct Story: Codable, Equatable, Sendable {
        public var chapter = 0
        /// Tareas hechas del capítulo en curso.
        public var done = 0
        /// Primer día en que puede seguir.
        public var openDay = 0
        public var startedAt: Date
        public var finishedAt: Date?
    }
    public struct Stall: Codable, Equatable, Sendable {
        public struct Want: Codable, Equatable, Sendable { public var food: String; public var amount: Int; public var seeds: Int; public var done = false }
        public struct Offer: Codable, Equatable, Sendable { public var gift: Reward; public var price: Int; public var left: Int }
        public var day: Int
        public var wants: [Want]
        public var offers: [Offer]
    }
    public var rng: SeededRNG
    public var now: Trip?
    public var visits: [String: Int] = [:]
    public var lastDay: [String: Int] = [:]
    public var stories: [String: Story] = [:]
    public var stall: Stall?
}

public struct OutingReport: Codable, Equatable, Sendable {
    public struct Task: Codable, Equatable, Sendable {
        public var at: String
        public var act: String
        public var bring: [String: Int]?
        public var have: [String: Int]?
        public var song: Bool?
        public var done: Bool
        public var ready: Bool
    }
    public struct Story: Codable, Equatable, Sendable {
        public var id: String
        public var place: String
        public var level: Int
        public var chapter: Int
        public var total: Int
        /// `locked` (nivel u otra historia antes), `tomorrow`, `night`, `open` o `done`.
        public var state: String
        public var started: Bool
        public var days: Int
        public var prize: String
        public var tasks: [Task]
    }
    public struct Place: Codable, Equatable, Sendable {
        public var id: String
        public var stage: String
        public var level: Int
        public var visits: Int
        /// `stage`, `level`, `today`, `asleep`, `tired`, `unwell`, `out` o nada si se puede ir.
        public var why: String?
    }
    public struct Now: Codable, Equatable, Sendable {
        public var place: String
        public var until: Date
        public var fresh: Bool
        public var steps: Int
        public var spots: [OutingState.Spot]
        public var stall: OutingState.Stall?
        public var have: [String: Int]?
    }
    public var now: Now?
    public var places: [Place]
    public var stories: [Story]
}

extension GameEngine {
    private var outings: Balance.OutingRules { balance.outings }
    private func place(_ id: String) -> Balance.OutingRules.Place? { outings.places.first { $0.id == id } }

    /// No está en casa: de visita o de paseo.
    public func isOut(_ save: GameSave) -> Bool { save.village?.trip != nil || save.outings?.now != nil }

    /// Por qué no puede salir ahora a un sitio.
    func outingBar(_ place: Balance.OutingRules.Place, _ save: GameSave, at now: Date, tz: TimeZone) -> String? {
        guard let pet = save.pet, pet.hasHatched, pet.status == .active else { return "unwell" }
        if pet.stage < place.stage { return "stage" }
        if balance.levelInfo(totalXP: pet.totalXP).level < place.level { return "level" }
        if isOut(save) { return "out" }
        if save.outings?.lastDay[place.id] == GameEngine.dayIndex(now, tz) { return "today" }
        if pet.sleep.isAsleep { return "asleep" }
        if pet.needs[.energy] < outings.energyNeed { return "tired" }
        return sociable(pet) ? nil : "unwell"
    }

    // MARK: Historias

    private func story(_ id: String) -> Balance.OutingRules.Story? { outings.stories.first { $0.id == id } }
    private func isLate(_ now: Date, _ tz: TimeZone) -> Bool { [.dusk, .night].contains(DayPhase.phase(forLocalMinutes: GameEngine.localMinutes(now, tz))) }

    func storyState(_ story: Balance.OutingRules.Story, _ save: GameSave, at now: Date, tz: TimeZone) -> String {
        let mine = outings.stories.filter { $0.place == story.place }, record = save.outings?.stories[story.id], today = GameEngine.dayIndex(now, tz)
        if record?.finishedAt != nil { return "done" }
        if let record {
            if today < record.openDay { return "tomorrow" }
            return story.chapters[record.chapter].night == true && !isLate(now, tz) ? "night" : "open"
        }
        guard (save.pet.map { balance.levelInfo(totalXP: $0.totalXP).level } ?? 0) >= story.level else { return "locked" }
        // Las de un mismo sitio van una detrás de otra, con un descanso.
        if let i = mine.firstIndex(of: story), i > 0 {
            guard let before = save.outings?.stories[mine[i - 1].id]?.finishedAt else { return "locked" }
            if today < GameEngine.dayIndex(before, tz) + outings.restDays { return "tomorrow" }
        }
        return story.chapters[0].night == true && !isLate(now, tz) ? "night" : "open"
    }

    /// Lo que hay en casa de algo que se pide.
    private func stock(_ key: String, _ save: GameSave) -> Int {
        switch key {
        case "crop": return balance.life.crops.reduce(0) { $0 + (save.inventory[$1.food] ?? 0) }
        case "dish": return balance.life.recipes.reduce(0) { $0 + (save.inventory[$1.food] ?? 0) }
        default: return save.yard?.materials[key] ?? 0
        }
    }
    /// Gasta primero de lo que más hay.
    private func spend(_ key: String, _ amount: Int, _ save: inout GameSave) {
        guard key == "crop" || key == "dish" else { save.yard?.materials[key, default: 0] -= amount; return }
        let foods = key == "crop" ? balance.life.crops.map(\.food) : balance.life.recipes.map(\.food)
        for _ in 0..<amount { if let most = foods.sorted().max(by: { (save.inventory[$0] ?? 0) < (save.inventory[$1] ?? 0) }), (save.inventory[most] ?? 0) > 0 { save.inventory[most]! -= 1 } }
    }
    private func isReady(_ task: Balance.OutingRules.Task, _ save: GameSave) -> Bool {
        (task.bring ?? [:]).allSatisfy { stock($0.key, save) >= $0.value } && (task.song != true || !(save.songs ?? []).isEmpty)
    }

    // MARK: Simulación

    func settleOuting(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard let trip = save.outings?.now, let pet = save.pet, t >= trip.until || !sociable(pet) else { return false }
        save.outings?.now = nil
        ctx.events.append(.outingEnded(place: trip.place))
        return true
    }

    // MARK: Órdenes

    func applyOuting(_ command: GameCommand, now: Date, tz: TimeZone, _ save: inout GameSave, _ events: inout [GameEvent]) throws {
        guard var pet = save.pet else { throw GameError.noPet }
        var state = save.outings ?? OutingState(rng: SeededRNG(seed: pet.genome.seed).derived("outings"))
        let today = GameEngine.dayIndex(now, tz)
        switch command {
        case let .goOut(id):
            guard let place = place(id) else { throw GameError.invalidValue }
            switch outingBar(place, save, at: now, tz: tz) {
            case nil: break
            case "stage": throw GameError.stageTooYoung(required: place.stage)
            case "level": throw GameError.homeLevel(place.level)
            case "today": throw GameError.friendToday
            case "asleep": throw GameError.asleep
            case "tired": throw GameError.tooTired
            case "unwell": throw GameError.friendUnwell
            default: throw GameError.notNeeded
            }
            sayGoodbye(&save, at: now, tz: tz, &events)
            // Los sitios de la historia de hoy quedan libres para ella.
            let busy = Set(outings.stories.filter { $0.place == id && storyState($0, save, at: now, tz: tz) == "open" }.flatMap { $0.chapters[save.outings?.stories[$0.id]?.chapter ?? 0].tasks.map(\.at) })
            var free = place.spots.filter { !busy.contains($0.id) && !$0.acts.isEmpty }, spots: [OutingState.Spot] = []
            while spots.count < outings.spotsOpen, !free.isEmpty { let spot = free.remove(at: state.rng.nextInt(in: 0...(free.count - 1))); spots.append(.init(id: spot.id, act: state.rng.pick(spot.acts)!)) }
            let finished = outings.stories.filter { $0.place == id && state.stories[$0.id]?.finishedAt != nil }.count
            state.now = .init(place: id, from: now, until: now.addingTimeInterval(outings.minutes * 60), steps: outings.steps + finished, spots: spots.sorted { $0.id < $1.id })
            state.lastDay[id] = today
            let first = state.visits[id] == nil
            state.visits[id, default: 0] += 1
            if place.market == true, state.stall?.day != today { state.stall = stall(save, &state.rng, day: today) }
            save.outings = state
            pet.needs[.energy] = max(balance.needs.criticalThreshold + 4, pet.needs[.energy] - outings.energyCost)
            pet.needs[.happiness] = min(100, pet.needs[.happiness] + outings.happiness)
            pet.needs[.stimulation] = min(100, pet.needs[.stimulation] + outings.stimulation)
            pet.bondXP += outings.bondXP
            if var life = pet.life { life.doing = nil; life.nextAt = now.addingTimeInterval(outings.minutes * 60 + 60); pet.life = life }
            save.pet = pet
            if first { journal(&save, at: now, "outing", ["place": id]) }
            events.append(.outingStarted(place: id, first: first))
            careXP(&save, category: "outing", meaningful: true, now: now, tz: tz, events: &events)
        case .endOuting:
            guard let trip = state.now else { throw GameError.notNeeded }
            state.now = nil
            save.outings = state
            save.pet?.life?.nextAt = now.addingTimeInterval(60)
            events.append(.outingEnded(place: trip.place))
        case let .outingSpot(id):
            guard var trip = state.now, let place = place(trip.place), let i = trip.spots.firstIndex(where: { $0.id == id && !$0.done }) else { throw GameError.notNeeded }
            guard trip.steps > 0 else { throw GameError.tooTired }
            trip.steps -= 1
            trip.spots[i].done = true
            let when = season(at: now, save, tz), late = isLate(now, tz), act = trip.spots[i].act
            let options = place.loot.filter { $0.act == act && ($0.seasons?.contains(when) ?? true) && ($0.night ?? late) == late }
            var roll = state.rng.nextDouble() * options.reduce(0) { $0 + $1.weight }, picked = options.last
            for item in options { roll -= item.weight; if roll < 0 { picked = item; break } }
            guard let picked else { throw GameError.contentMissing("loot") }
            let gift = Reward(picked.gift.kind, picked.gift.what, state.rng.nextInt(in: picked.gift.amount...picked.max))
            state.now = trip
            save.outings = state
            give(gift, &save, at: now, reason: "outing")
            events.append(.outingGot(spot: id, gift: gift))
            lookAround(trip.place, &save, at: now, tz: tz, &events)
        case let .outingTask(id):
            guard let trip = state.now, let story = story(id), story.place == trip.place, storyState(story, save, at: now, tz: tz) == "open" else { throw GameError.notNeeded }
            let first = state.stories[id] == nil
            var record = state.stories[id] ?? .init(startedAt: now)
            let chapter = story.chapters[record.chapter], task = chapter.tasks[record.done]
            guard isReady(task, save) else { throw GameError.notInInventory(task.bring?.keys.sorted().first { stock($0, save) < task.bring![$0]! } ?? "song") }
            for (key, amount) in task.bring ?? [:] { spend(key, amount, &save) }
            record.done += 1
            let step = record.done, closed = step == chapter.tasks.count
            if closed { record.done = 0; record.chapter += 1; record.openDay = today + 1 }
            let last = closed && record.chapter == story.chapters.count
            if last { record.chapter = story.chapters.count - 1; record.finishedAt = now }
            state.stories[id] = record
            save.outings = state
            events.append(.storyStep(story: id, chapter: chapter.id, step: step, closed: closed, last: last))
            if first { journal(&save, at: now, "storyStart", ["story": id]) }
            guard closed else { return }
            grantXP(last ? outings.storyXP : outings.chapterXP, &save, at: now, events: &events)
            guard last else { return }
            give(Reward(.piece, story.prize, 1), &save, at: now, reason: "story")
            give(Reward(.seeds, id, outings.storySeeds), &save, at: now, reason: "story")
            journal(&save, at: now, "storyEnd", ["story": id, "piece": story.prize])
            moment(&save, at: now, "storyEnd", ["story": id, "piece": story.prize, "seeds": String(outings.storySeeds)])
        case let .stallSell(i):
            guard let trip = state.now, place(trip.place)?.market == true, var stall = state.stall, stall.wants.indices.contains(i), !stall.wants[i].done else { throw GameError.notNeeded }
            let want = stall.wants[i]
            guard (save.inventory[want.food] ?? 0) >= want.amount else { throw GameError.notInInventory(want.food) }
            save.inventory[want.food]! -= want.amount
            stall.wants[i].done = true
            state.stall = stall
            save.outings = state
            give(Reward(.seeds, want.food, want.seeds), &save, at: now, reason: "stall")
            events.append(.stallDeal(sold: true, gift: Reward(.food, want.food, want.amount), seeds: want.seeds))
        case let .stallBuy(i):
            guard let trip = state.now, place(trip.place)?.market == true, var stall = state.stall, stall.offers.indices.contains(i), stall.offers[i].left > 0 else { throw GameError.notNeeded }
            let offer = stall.offers[i]
            guard save.wallet.seeds >= offer.price else { throw GameError.insufficientSeeds(needed: offer.price, available: save.wallet.seeds) }
            stall.offers[i].left -= 1
            state.stall = stall
            save.outings = state
            save.wallet.seeds -= offer.price
            ledger(&save, id: save.rng.nextUUID(), at: now, seeds: -offer.price, items: [offer.gift.what: offer.gift.amount], reason: "stall", source: offer.gift.what)
            give(offer.gift, &save, at: now, reason: "stall")
            events.append(.stallDeal(sold: false, gift: offer.gift, seeds: offer.price))
        case let .debugStory(id, chapter):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            guard let story = story(id), story.chapters.indices.contains(chapter) else { throw GameError.invalidValue }
            state.stories[id] = .init(chapter: chapter, done: 0, openDay: 0, startedAt: now)
            state.lastDay[story.place] = nil
            for before in balance.outings.stories where before.place == story.place {
                if before.id == story.id { break }
                state.stories[before.id] = .init(chapter: before.chapters.count - 1, done: 0, openDay: 0, startedAt: now, finishedAt: now)
            }
            // Con lo que pide ese capítulo a mano, para poder recorrerlo entero.
            for task in story.chapters[chapter].tasks {
                if task.song == true, (save.songs ?? []).isEmpty { save.songs = [Song(seed: 3, stars: 3, at: now)] }
                for (key, amount) in task.bring ?? [:] {
                    switch key {
                    case "crop": if let crop = balance.life.crops.first { save.inventory[crop.food, default: 0] += amount }
                    case "dish": if let dish = balance.life.recipes.first { save.inventory[dish.food, default: 0] += amount }
                    default: save.yard?.materials[key, default: 0] += amount
                    }
                }
            }
            save.outings = state
        default: throw GameError.invalidValue
        }
    }

    // MARK: Mercado

    /// Lo que hoy buscan y ofrecen los puestos. No cambia hasta mañana.
    private func stall(_ save: GameSave, _ rng: inout SeededRNG, day: Int) -> OutingState.Stall {
        let rules = outings.market, life = balance.life
        var foods = life.crops.filter { $0.level <= max(1, save.pet.map { craftLevel(.nature, $0) } ?? 1) }.map { ($0.food, rng.nextInt(in: 2...4)) }
        foods += life.recipes.filter { (save.yard?.cooked[$0.food] ?? 0) > 0 }.map { ($0.food, 1) }
        var wants: [OutingState.Stall.Want] = []
        while wants.count < rules.wants, !foods.isEmpty {
            let (food, amount) = foods.remove(at: rng.nextInt(in: 0...(foods.count - 1)))
            wants.append(.init(food: food, amount: amount, seeds: max(1, Int((Double((catalog.food(food)?.price ?? 3) * amount) * rules.pay).rounded()))))
        }
        var goods: [OutingState.Stall.Offer] = life.materials.map { .init(gift: Reward(.material, $0, 3), price: rules.materialPrice * 3, left: 2) }
        // Sobres de lo que aún no se da en casa, algo más caros: aquí se adelantan.
        goods += life.crops.filter { $0.price > 0 }.map { .init(gift: Reward(.packet, $0.id, 1), price: max(1, Int((Double($0.price) * rules.price).rounded(.up))), left: 2) }
        var offers: [OutingState.Stall.Offer] = []
        while offers.count < rules.offers, !goods.isEmpty { offers.append(goods.remove(at: rng.nextInt(in: 0...(goods.count - 1)))) }
        // El puesto que se reabrió tiene cada día un mueble rebajado.
        if save.outings?.stories[rules.stall]?.finishedAt != nil, let piece = rng.pick(catalog.home.items.filter { $0.price > 60 && $0.level <= (save.home.dwelling?.level ?? 1) + 1 }) {
            offers.append(.init(gift: Reward(.piece, piece.id, 1), price: Int((Double(piece.price) * (1 - rules.pieceOff)).rounded()), left: 1))
        }
        return .init(day: day, wants: wants, offers: offers)
    }

    // MARK: Lo que se enseña

    public func outingReport(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> OutingReport? {
        guard let pet = save.pet, pet.hasHatched else { return nil }
        return OutingReport(
            now: save.outings?.now.map { trip in
                let stall = place(trip.place)?.market == true ? save.outings?.stall : nil
                return .init(place: trip.place, until: trip.until, fresh: now.timeIntervalSince(trip.from) < 40, steps: trip.steps, spots: trip.spots, stall: stall,
                             have: stall.map { s in Dictionary(s.wants.map { ($0.food, save.inventory[$0.food] ?? 0) }, uniquingKeysWith: { a, _ in a }) })
            },
            places: outings.places.map { p in .init(id: p.id, stage: p.stage.rawValue, level: p.level, visits: save.outings?.visits[p.id] ?? 0, why: outingBar(p, save, at: now, tz: tz)) },
            stories: outings.stories.map { s in
                let record = save.outings?.stories[s.id], state = storyState(s, save, at: now, tz: tz), done = record?.finishedAt != nil
                return .init(id: s.id, place: s.place, level: s.level, chapter: done ? s.chapters.count : record?.chapter ?? 0, total: s.chapters.count, state: state, started: record != nil,
                             days: record.map { max(1, GameEngine.dayIndex($0.finishedAt ?? now, tz) - GameEngine.dayIndex($0.startedAt, tz) + 1) } ?? 0, prize: s.prize,
                             tasks: done || state == "locked" ? [] : s.chapters[record?.chapter ?? 0].tasks.enumerated().map { i, task in
                                 .init(at: task.at, act: task.act, bring: task.bring, have: task.bring.map { b in Dictionary(uniqueKeysWithValues: b.keys.map { ($0, stock($0, save)) }) }, song: task.song, done: i < (record?.done ?? 0), ready: isReady(task, save))
                             })
            })
    }
}
