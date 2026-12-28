#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Algo que se recibe: alimento, sobre de semillas, material, pieza de la casa o semillas doradas.
public struct Reward: Codable, Equatable, Sendable {
    public enum Kind: String, Codable, Sendable { case food, packet, material, piece, seeds }
    public var kind: Kind
    public var what: String
    public var amount: Int
    public init(_ kind: Kind, _ what: String, _ amount: Int) { self.kind = kind; self.what = what; self.amount = amount }

    /// Varios en una línea, para guardarlos en un aviso. Las semillas se suman.
    static func text(_ all: [Reward]) -> String {
        var out: [Reward] = []
        for one in all { if let i = out.firstIndex(where: { $0.kind == one.kind && ($0.what == one.what || one.kind == .seeds) }) { out[i].amount += one.amount } else { out.append(one) } }
        return out.map { "\($0.kind.rawValue) \($0.kind == .seeds ? "gold" : $0.what) \($0.amount)" }.joined(separator: ",")
    }
    static func list(_ text: String) -> [Reward] {
        text.split(separator: ",").compactMap { part in
            let bits = part.split(separator: " ")
            guard bits.count == 3, let kind = Kind(rawValue: String(bits[0])), let amount = Int(bits[2]) else { return nil }
            return Reward(kind, String(bits[1]), amount)
        }
    }
}

/// Una amistad.
public struct Friend: Codable, Equatable, Sendable {
    public var metAt: Date
    public var points = 0
    /// Lo ganado hoy sin contar encargos, y qué día es ese hoy.
    public var today = 0
    public var day = 0
    /// Veces que ha venido, que se le ha visitado, encargos hechos y capítulos cerrados.
    public var visits = 0
    public var trips = 0
    public var errands = 0
    public var chapter = 0
    public var tripDay: Int?
    public var giftDay: Int?
    /// Nivel de su casa la última vez que se vio.
    public var seen = 0
    /// Alimentos que se sabe cómo le sientan.
    public var tasted: [String] = []
}

/// Paquete sin abrir en la puerta.
public struct Parcel: Codable, Equatable, Sendable {
    public var id: Int
    public var who: String
    public var at: Date
    public var gift: Reward
}

public struct Errand: Codable, Equatable, Sendable {
    public var id: Int
    public var who: String
    public var task: Balance.VillageRules.Task
    public var seeds: Int
}

/// Un rato con un vecino, aquí o en su casa.
public struct Meeting: Codable, Equatable, Sendable {
    public var who: String
    public var from: Date
    public var until: Date
    public var greeted = false
    public var fed = false
    public var played = false
    public var gifted = false
    public var helped = false
    /// En su casa: mueble donde está lo que se ha perdido, intentos que quedan y si ha aparecido.
    public var treasure: Int?
    public var tries: Int?
    public var found: Bool?
}

public struct VillageState: Codable, Equatable, Sendable {
    /// Azar propio: los vecinos no alteran ninguna otra decisión del juego.
    public var rng: SeededRNG
    public var friends: [String: Friend] = [:]
    public var guest: Meeting?
    public var trip: Meeting?
    public var nextVisitAt: Date
    public var nextErrandAt: Date?
    public var parcels: [Parcel] = []
    public var errands: [Errand] = []
    public var serial = 0
}

public enum VisitAct: String, Codable, CaseIterable, Sendable { case greet, snack, play, gift, help }

extension GameEngine {
    var village: Balance.VillageRules { balance.village }
    func neighbour(_ id: String) -> Balance.VillageRules.Neighbour? { village.neighbours.first { $0.id == id } }

    public func hearts(_ points: Int) -> Int { max(0, village.hearts.lastIndex { points >= $0 } ?? 0) }

    /// Su casa mejora con los días de amistad, con el cariño y con cada capítulo.
    func houseLevel(_ friend: Friend, at t: Date) -> Int {
        min(village.levelMax, 1 + max(0, Int(t.timeIntervalSince(friend.metAt) / 86400 / village.levelDays)) + hearts(friend.points) / 2 + friend.chapter)
    }
    /// El plano de la casa que se está visitando.
    public func tripPlan(of save: GameSave) -> (biome: String, plan: HomePlan)? {
        guard let state = save.village, let trip = state.trip, let who = neighbour(trip.who), let friend = state.friends[trip.who] else { return nil }
        return (who.biome, neighbourPlan(who, friend, at: trip.from))
    }
    func neighbourPlan(_ who: Balance.VillageRules.Neighbour, _ friend: Friend, at t: Date) -> HomePlan {
        let level = houseLevel(friend, at: t)
        return VillageCache.shared.plan(who.id, "\(level).\(friend.chapter)") { VillageHouse.plan(for: who, level: level, chapters: friend.chapter, catalog.home, homeRules) }
    }

    // MARK: Simulación

    func villageBoundaries(_ save: GameSave) -> [Date] {
        guard let state = save.village else { return [] }
        var out = [state.guest?.until, state.trip?.until].compactMap { $0 }
        if state.guest == nil, !isOut(save) { out.append(state.nextVisitAt) }
        if state.errands.count < village.errands, !state.friends.isEmpty, let next = state.nextErrandAt { out.append(next) }
        return out
    }

    /// Está para recibir a alguien o para salir.
    func sociable(_ pet: Pet) -> Bool {
        pet.status == .active && !pet.sleep.isAsleep && pet.vital?.graveSince == nil && !GameEngine.basics.contains { pet.needs[$0] <= balance.needs.criticalThreshold + GameEngine.epsilon }
    }

    func settleVillage(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard !village.neighbours.isEmpty, let pet = save.pet, pet.hasHatched, pet.status == .active else { return false }
        guard var state = save.village else {
            save.village = VillageState(rng: SeededRNG(seed: pet.genome.seed).derived("village"), nextVisitAt: t.addingTimeInterval(village.firstHours * 3600))
            return true
        }
        if let trip = state.trip, t >= trip.until || !sociable(pet) {
            state.trip = nil
            save.village = state
            ctx.events.append(.tripEnded(who: trip.who))
            return true
        }
        if let guest = state.guest, t >= guest.until || !sociable(pet) {
            state.guest = nil
            state.nextVisitAt = opening(t.addingTimeInterval(state.rng.nextDouble(in: village.gapMinHours...village.gapMaxHours) * 3600), ctx.tz, &state.rng)
            save.village = state
            ctx.events.append(.guestLeft(who: guest.who))
            return true
        }
        if state.guest == nil, !isOut(save), t >= state.nextVisitAt {
            let hour = GameEngine.localMinutes(t, ctx.tz) / 60
            guard hour >= Double(village.openHour), hour < Double(village.closeHour) else { state.nextVisitAt = opening(t, ctx.tz, &state.rng); save.village = state; return true }
            guard sociable(pet), let who = caller(state, pet, season(at: t, save, ctx.tz), at: t, &state.rng) else { state.nextVisitAt = t.addingTimeInterval(2700); save.village = state; return true }
            receive(who, &save, &state, at: t, &ctx)
            return true
        }
        if state.errands.count < village.errands, let next = state.nextErrandAt, t >= next {
            state.nextErrandAt = t.addingTimeInterval(state.rng.nextDouble(in: village.errandMinHours...village.errandMaxHours) * 3600)
            if let errand = errand(save, state, pet, season(at: t, save, ctx.tz), &state.rng) { state.serial += 1; state.errands.append(Errand(id: state.serial, who: errand.who, task: errand.task, seeds: errand.seeds)); ctx.events.append(.errandPosted(who: errand.who)) }
            save.village = state
            return true
        }
        return false
    }

    /// Si había alguien de visita, se despide antes de salir.
    func sayGoodbye(_ save: inout GameSave, at now: Date, tz: TimeZone, _ events: inout [GameEvent]) {
        guard var state = save.village, let guest = state.guest else { return }
        state.guest = nil
        state.nextVisitAt = opening(now.addingTimeInterval(village.gapMinHours * 3600), tz, &state.rng)
        save.village = state
        events.append(.guestLeft(who: guest.who))
    }

    /// La siguiente hora de visitas a partir de `t`.
    private func opening(_ t: Date, _ tz: TimeZone, _ rng: inout SeededRNG) -> Date {
        let minutes = GameEngine.localMinutes(t, tz), open = Double(village.openHour * 60), close = Double(village.closeHour * 60)
        if minutes >= open, minutes < close - 10 { return t }
        return t.addingTimeInterval((minutes < open ? open - minutes : 1440 - minutes + open) * 60 + rng.nextDouble(in: 0...120) * 60)
    }

    /// Quién viene: si toca presentar a alguien nuevo, ese; si no, los amigos, y más los que hace tiempo que no pasan.
    private func caller(_ state: VillageState, _ pet: Pet, _ today: Season, at t: Date, _ rng: inout SeededRNG) -> Balance.VillageRules.Neighbour? {
        let age = pet.bornAt.map { t.timeIntervalSince($0) / 86400 } ?? 0
        if let new = village.neighbours.first(where: { $0.season == nil && state.friends[$0.id] == nil }), age >= new.day || state.friends.isEmpty { return new }
        // Quien viaja con las estaciones solo está unas semanas: pasa más a menudo.
        if let new = village.neighbours.first(where: { $0.season == today && state.friends[$0.id] == nil }), age >= new.day { return new }
        let known = village.neighbours.filter { state.friends[$0.id] != nil && ($0.season == nil || $0.season == today) }
        let weights = known.map { (1 + Double(hearts(state.friends[$0.id]!.points)) * 0.35) * ($0.season == nil ? 1 : 2.2) }
        var roll = rng.nextDouble() * weights.reduce(0, +)
        for (i, w) in weights.enumerated() { roll -= w; if roll < 0 { return known[i] } }
        return known.last
    }

    private func receive(_ who: Balance.VillageRules.Neighbour, _ save: inout GameSave, _ state: inout VillageState, at t: Date, _ ctx: inout SimContext) {
        let first = state.friends[who.id] == nil
        var friend = state.friends[who.id] ?? Friend(metAt: t)
        friend.visits += 1
        state.friends[who.id] = friend
        state.guest = Meeting(who: who.id, from: t, until: t.addingTimeInterval(village.visitMinutes * 60))
        if first || state.rng.chance(village.parcelChance) { pack(first ? piece(for: who, budget: 95, save, &state.rng) : present(from: who, hearts(friend.points), save, &state.rng), from: who.id, &state, at: t) }
        if state.nextErrandAt == nil { state.nextErrandAt = t.addingTimeInterval(state.rng.nextDouble(in: 0.3...1) * 3600) }
        save.village = state
        // Que venga alguien le alegra aunque nadie esté mirando.
        cheer(&save)
        if first { journal(&save, at: t, "friend", ["who": who.id]) }
        ctx.note(t, "guest", ["who": who.id])
        ctx.events.append(.guestArrived(who: who.id, first: first))
    }

    private func cheer(_ save: inout GameSave) {
        for (name, amount) in village.needs { if let kind = NeedKind(rawValue: name), let now = save.pet?.needs[kind] { save.pet?.needs[kind] = now + amount } }
        save.pet?.traits.nudge(.sociability, by: 0.05)
    }

    private func pack(_ gift: Reward, from who: String, _ state: inout VillageState, at t: Date) {
        guard state.parcels.count < village.parcelsMax else { return }
        state.serial += 1
        state.parcels.append(Parcel(id: state.serial, who: who, at: t, gift: gift))
    }

    private func present(from who: Balance.VillageRules.Neighbour, _ hearts: Int, _ save: GameSave, _ rng: inout SeededRNG) -> Reward {
        switch rng.nextDouble() {
        case ..<0.4: return Reward(.food, rng.pick(who.loves) ?? who.loves[0], 1 + hearts / 4)
        case ..<0.65: return Reward(.material, who.material, rng.nextInt(in: 2...4) + hearts / 2)
        case ..<0.86: return Reward(.packet, who.crop, 1 + hearts / 5)
        default: return piece(for: who, budget: 60 + hearts * 30, save, &rng)
        }
    }
    /// Una pieza de su gusto que no se salga de presupuesto. Puede ser de las que aún no están a la venta.
    private func piece(for who: Balance.VillageRules.Neighbour, budget: Int, _ save: GameSave, _ rng: inout SeededRNG) -> Reward {
        let home = dwelling(of: save), pool = catalog.home.items.filter { $0.price >= budget / 4 && $0.price <= budget && $0.level <= home.level + 3 && $0.slot != .window }
        let new = pool.filter { home.owned($0.id) == 0 }, mine = new.filter { who.cats.contains($0.cat) || who.dream.contains($0.id) }
        return Reward(.piece, (rng.pick(mine.isEmpty ? new.isEmpty ? pool : new : mine) ?? catalog.home.items[0]).id, 1)
    }

    func give(_ gift: Reward, _ save: inout GameSave, at now: Date, reason: String) {
        switch gift.kind {
        case .food: save.inventory[gift.what] = min(max(balance.life.foodMax, save.inventory[gift.what] ?? 0), (save.inventory[gift.what] ?? 0) + gift.amount)
        case .packet: save.yard?.stock[gift.what, default: 0] += gift.amount
        case .material:
            let had = save.yard?.materials[gift.what] ?? 0
            save.yard?.materials[gift.what] = min(max(balance.life.materialMax, had), had + gift.amount)
        case .piece:
            var home = dwelling(of: save)
            home.stock[gift.what, default: 0] += gift.amount
            save.home.dwelling = home
        case .seeds:
            save.wallet.seeds += gift.amount
            ledger(&save, id: save.rng.nextUUID(), at: now, seeds: gift.amount, items: [:], reason: reason, source: gift.what)
        }
    }

    // MARK: Encargos

    /// Lo que vale una unidad de lo pedido.
    private func worth(_ task: Balance.VillageRules.Task) -> Double {
        switch task.kind {
        case "crop": return Double(crop(task.what).flatMap { catalog.food($0.food)?.price } ?? 3) + 1
        case "dish": return Double(catalog.food(task.what)?.price ?? 8) + 2
        case "material": return 2.5
        case "art": return 16
        default: return 14
        }
    }

    /// Un encargo que se pueda cumplir con lo que ya sabe hacer.
    private func errand(_ save: GameSave, _ state: VillageState, _ pet: Pet, _ today: Season, _ rng: inout SeededRNG) -> Errand? {
        let busy = Set(state.errands.map(\.who)), free = village.neighbours.filter { state.friends[$0.id] != nil && !busy.contains($0.id) && ($0.season == nil || $0.season == today) }
        guard let who = rng.pick(free), let friend = state.friends[who.id] else { return nil }
        let garden = craftLevel(.garden, pet), cook = craftLevel(.cook, pet), more = hearts(friend.points) / 3
        var options: [Balance.VillageRules.Task] = []
        func add(_ kind: String, _ what: String?, _ amount: Int) { if let what { options.append(.init(kind: kind, what: what, amount: amount)) } }
        add("crop", rng.pick(balance.life.crops.filter { $0.level <= garden && open($0, today) })?.id, rng.nextInt(in: 2...4) + more)
        add("material", rng.pick(balance.life.materials), rng.nextInt(in: 3...6) + more * 2)
        if pet.stage >= .child { add("dish", rng.pick(balance.life.recipes.filter { $0.level <= cook && $0.uses.keys.allSatisfy { crop($0).map { open($0, today) } ?? false } })?.food, 1 + more / 2) }
        if craftLevel(.art, pet) >= 1 { add("art", rng.pick(balance.life.subjects), 1) }
        if let room = rng.pick(homeRules.rooms.filter { (dwelling(of: save).stars[$0.id] ?? 0) < 4 }), rng.chance(0.4) { add("room", room.id, (dwelling(of: save).stars[room.id] ?? 0) + 1) }
        guard let task = rng.pick(options) else { return nil }
        return Errand(id: 0, who: who.id, task: task, seeds: max(8, Int((worth(task) * Double(task.kind == "room" ? 1 : task.amount) * village.errandShare).rounded())))
    }

    /// El capítulo que tiene abierto un amigo, si el cariño ya da para ello.
    func chapter(_ who: Balance.VillageRules.Neighbour, _ friend: Friend) -> Errand? {
        guard friend.chapter < who.chapters.count, hearts(friend.points) >= village.chapterHearts[friend.chapter] else { return nil }
        return Errand(id: -1, who: who.id, task: who.chapters[friend.chapter], seeds: village.chapterSeeds[friend.chapter])
    }

    func has(_ task: Balance.VillageRules.Task, _ save: GameSave) -> Int {
        switch task.kind {
        case "crop": return save.inventory[crop(task.what)?.food ?? ""] ?? 0
        case "dish": return save.inventory[task.what] ?? 0
        case "material": return save.yard?.materials[task.what] ?? 0
        case "art": return save.yard?.artworks.filter { $0.subject == task.what }.count ?? 0
        case "room": return dwelling(of: save).stars[task.what] ?? 0
        case "craft": return save.pet.flatMap { pet in Craft(rawValue: task.what).map { craftLevel($0, pet) } } ?? 0
        default: return 0
        }
    }
    private func hand(_ task: Balance.VillageRules.Task, _ save: inout GameSave) {
        switch task.kind {
        case "crop": save.inventory[crop(task.what)?.food ?? "", default: 0] -= task.amount
        case "dish": save.inventory[task.what, default: 0] -= task.amount
        case "material": save.yard?.materials[task.what, default: 0] -= task.amount
        case "art": for _ in 0..<task.amount { if let i = save.yard?.artworks.firstIndex(where: { $0.subject == task.what }) { save.yard?.artworks.remove(at: i) } }
        default: break
        }
    }

    // MARK: Lo que hace quien juega

    /// Suma cariño. Lo de cada día tiene un tope; los encargos, no.
    private func warm(_ who: String, _ points: Int, capped: Bool = true, _ save: inout GameSave, at now: Date, tz: TimeZone, _ events: inout [GameEvent]) -> Int {
        guard var state = save.village, var friend = state.friends[who], points > 0 else { return 0 }
        let day = GameEngine.dayIndex(now, tz)
        if friend.day != day { friend.day = day; friend.today = 0 }
        let gain = capped ? min(points, max(0, village.dailyPoints - friend.today)) : points, before = hearts(friend.points)
        if capped { friend.today += gain }
        friend.points += gain
        let after = hearts(friend.points)
        state.friends[who] = friend
        if after > before, let one = neighbour(who) {
            // Algunos corazones traen un regalo de los buenos.
            for heart in (before + 1)...after where [3, 5, 7, 10].contains(heart) { pack(piece(for: one, budget: heart * 70, save, &state.rng), from: who, &state, at: now) }
            save.village = state
            journal(&save, at: now, "heart", ["who": who, "heart": String(after)])
            moment(&save, at: now, "heart", ["who": who, "heart": String(after)])
            events.append(.heart(who: who, level: after))
        } else { save.village = state }
        return gain
    }

    func applyVillage(_ command: GameCommand, now: Date, tz: TimeZone, _ save: inout GameSave, _ events: inout [GameEvent]) throws {
        guard let pet = save.pet, pet.hasHatched else { throw GameError.notHatched }
        guard pet.status == .active else { throw GameError.dead }
        guard var state = save.village else { throw GameError.notNeeded }
        switch command {
        case let .visitAct(act, what):
            let away = state.trip != nil
            guard var meet = state.trip ?? state.guest, let who = neighbour(meet.who), var friend = state.friends[meet.who] else { throw GameError.notNeeded }
            guard !pet.sleep.isAsleep else { throw GameError.asleep }
            var gain = 0, mood = ""
            switch act {
            case .greet: guard !meet.greeted else { throw GameError.notNeeded }; meet.greeted = true; gain = village.points.greet
            case .snack:
                guard !meet.fed else { throw GameError.notNeeded }
                guard let what, let food = catalog.food(what), food.basic || (save.inventory[what] ?? 0) > 0 else { throw GameError.notInInventory(what ?? "") }
                if !food.basic { save.inventory[what, default: 0] -= 1 }
                meet.fed = true
                mood = who.loves.contains(what) ? "loved" : who.hates.contains(what) ? "hated" : who.loves.contains { catalog.food($0)?.category == food.category } ? "liked" : "fine"
                gain = mood == "loved" ? village.points.loved : mood == "liked" ? village.points.liked : mood == "fine" ? village.points.fine : 0
                if !friend.tasted.contains(what) { friend.tasted.append(what) }
            case .play:
                guard !meet.played else { throw GameError.notNeeded }
                guard pet.needs[.energy] > balance.needs.criticalThreshold + 6 else { throw GameError.tooTired }
                meet.played = true; gain = village.points.play
                save.pet?.needs[.energy] = pet.needs[.energy] - 4
            case .gift:
                guard !meet.gifted, friend.giftDay != GameEngine.dayIndex(now, tz) else { throw GameError.notNeeded }
                var home = dwelling(of: save)
                guard let what, let info = catalog.home.item(what), let left = home.stock[what], left > 0 else { throw GameError.notInInventory(what ?? "") }
                home.stock[what] = left > 1 ? left - 1 : nil
                save.home.dwelling = home
                meet.gifted = true
                friend.giftDay = GameEngine.dayIndex(now, tz)
                let fond = who.cats.contains(info.cat) || who.dream.contains(what)
                mood = fond ? "loved" : "liked"
                gain = max(1, min(8, info.price / 40 + (fond ? 3 : 0)))
            case .help: guard away, !meet.helped else { throw GameError.notNeeded }; meet.helped = true; gain = village.points.help; save.pet?.life?.minutes["garden", default: 0] += 6
            }
            if away { state.trip = meet } else { state.guest = meet }
            state.friends[meet.who] = friend
            save.village = state
            cheer(&save)
            gain = warm(meet.who, gain, capped: act != .gift, &save, at: now, tz: tz, &events)
            events.insert(.friendAct(who: meet.who, act: act, what: what ?? "", mood: mood, points: gain), at: max(0, events.count - (events.last.map { if case .heart = $0 { return true } else { return false } } == true ? 1 : 0)))
            careXP(&save, category: "friend", meaningful: gain > 0, now: now, tz: tz, events: &events)
        case let .openParcel(id):
            guard let i = state.parcels.firstIndex(where: { $0.id == id }) else { throw GameError.notNeeded }
            let parcel = state.parcels.remove(at: i)
            save.village = state
            give(parcel.gift, &save, at: now, reason: "parcel")
            events.append(.parcelOpened(who: parcel.who, gift: parcel.gift))
        case let .deliver(who, isChapter):
            guard let one = neighbour(who), let friend = state.friends[who] else { throw GameError.notNeeded }
            guard let errand = isChapter ? chapter(one, friend) : state.errands.first(where: { $0.who == who }) else { throw GameError.notNeeded }
            guard has(errand.task, save) >= errand.task.amount else { throw GameError.notInInventory(errand.task.what) }
            hand(errand.task, &save)
            if isChapter { state.friends[who]!.chapter += 1 } else {
                state.friends[who]!.errands += 1
                state.errands.removeAll { $0.id == errand.id }
                if state.nextErrandAt.map({ $0 <= now }) ?? true { state.nextErrandAt = now.addingTimeInterval(state.rng.nextDouble(in: village.errandMinHours...village.errandMaxHours) * 3600) }
            }
            save.village = state
            give(Reward(.seeds, "errand." + who, errand.seeds), &save, at: now, reason: "errand")
            if isChapter {
                // Al cerrar su proyecto regala la pieza que lo termina.
                let last = friend.chapter + 1 == one.dream.count, gift = Reward(.piece, one.dream[friend.chapter], 1)
                if last || friend.chapter == 1 { var next = save.village!; pack(gift, from: who, &next, at: now); save.village = next }
                journal(&save, at: now, "chapter", ["who": who, "chapter": String(friend.chapter + 1)])
                moment(&save, at: now, "chapter", ["who": who, "chapter": String(friend.chapter + 1), "piece": one.dream[friend.chapter]])
            }
            events.append(.errandDone(who: who, chapter: isChapter ? friend.chapter + 1 : 0, seeds: errand.seeds))
            _ = warm(who, isChapter ? village.points.chapter : village.points.errand, capped: false, &save, at: now, tz: tz, &events)
            careXP(&save, category: "errand", meaningful: true, now: now, tz: tz, events: &events)
        case let .dropErrand(who):
            guard state.errands.contains(where: { $0.who == who }) else { throw GameError.notNeeded }
            state.errands.removeAll { $0.who == who }
            state.nextErrandAt = max(state.nextErrandAt ?? now, now.addingTimeInterval(state.rng.nextDouble(in: 1...3) * 3600))
            save.village = state
        case let .goVisit(who):
            guard !isOut(save), let one = neighbour(who), var friend = state.friends[who] else { throw GameError.notNeeded }
            if let when = one.season, when != season(at: now, save, tz) { throw GameError.outOfSeason(when.rawValue) }
            guard hearts(friend.points) >= village.tripHeart else { throw GameError.friendHeart(village.tripHeart) }
            guard friend.tripDay != GameEngine.dayIndex(now, tz) else { throw GameError.friendToday }
            guard !pet.sleep.isAsleep else { throw GameError.asleep }
            guard pet.needs[.energy] >= village.tripEnergy else { throw GameError.tooTired }
            guard sociable(pet) else { throw GameError.friendUnwell }
            // Si había alguien de visita, se despide antes de salir.
            if let guest = state.guest { state.guest = nil; state.nextVisitAt = opening(now.addingTimeInterval(village.gapMinHours * 3600), tz, &state.rng); events.append(.guestLeft(who: guest.who)) }
            friend.tripDay = GameEngine.dayIndex(now, tz)
            friend.trips += 1
            let level = houseLevel(friend, at: now), changed = friend.seen > 0 && level > friend.seen
            friend.seen = level
            state.friends[who] = friend
            let plan = neighbourPlan(one, friend, at: now), hides = plan.items.filter { catalog.home.item($0.kind).map { $0.slot == .floor && $0.y1 > 0.3 } ?? false }
            state.trip = Meeting(who: who, from: now, until: now.addingTimeInterval(village.tripMinutes * 60), treasure: state.rng.pick(hides)?.id, tries: village.searches, found: false)
            save.village = state
            if var life = save.pet?.life { life.doing = nil; life.nextAt = now.addingTimeInterval(village.tripMinutes * 60 + 60); save.pet?.life = life }
            events.append(.tripStarted(who: who, changed: changed))
            _ = warm(who, village.points.visit, &save, at: now, tz: tz, &events)
        case .comeHome:
            guard let trip = state.trip else { throw GameError.notNeeded }
            state.trip = nil
            save.village = state
            events.append(.tripEnded(who: trip.who))
        case let .searchHome(item):
            guard var trip = state.trip, let hidden = trip.treasure, let tries = trip.tries, tries > 0, trip.found != true, let one = neighbour(trip.who), let friend = state.friends[trip.who] else { throw GameError.notNeeded }
            let plan = neighbourPlan(one, friend, at: trip.from)
            func middle(_ id: Int) -> (x: Double, z: Double)? { plan.item(id).flatMap { item in let host = item.host.flatMap { plan.item($0) } ?? item; return catalog.home.item(host.kind).map { plan.rect(host, $0).center } } }
            guard let here = middle(item), let there = middle(hidden) else { throw GameError.invalidValue }
            let far = hypot(here.x - there.x, here.z - there.z), found = item == hidden || plan.item(item)?.host == hidden
            trip.tries = tries - 1
            trip.found = found
            state.trip = trip
            var gift: Reward?
            if found {
                switch state.rng.nextDouble() {
                case ..<0.45: gift = Reward(.seeds, "treasure", state.rng.nextInt(in: 8...18))
                case ..<0.7: gift = Reward(.packet, one.crop, 1)
                case ..<0.9: gift = Reward(.material, one.material, state.rng.nextInt(in: 3...6))
                default: gift = piece(for: one, budget: 110, save, &state.rng)
                }
            }
            save.village = state
            if let gift { give(gift, &save, at: now, reason: "treasure") }
            events.append(.searched(item: item, heat: found ? 3 : far < 1.5 ? 2 : far < 3 ? 1 : 0, left: tries - 1, gift: gift))
            if found { lookAround("hunt", &save, at: now, tz: tz, &events) }
            if found { _ = warm(trip.who, village.points.found, &save, at: now, tz: tz, &events) }
        case .debugGuest(let who):
            guard allowsDebugCommands, let one = neighbour(who) else { throw GameError.debugOnly }
            var ctx = SimContext(tz: tz)
            state.guest = nil; state.trip = nil
            receive(one, &save, &state, at: now, &ctx)
            events += ctx.events
        case let .debugFriend(who, points):
            guard allowsDebugCommands, neighbour(who) != nil else { throw GameError.debugOnly }
            var friend = state.friends[who] ?? Friend(metAt: now)
            friend.points = points; friend.tripDay = nil
            state.friends[who] = friend
            save.village = state
        default: throw GameError.invalidValue
        }
        save.lastInteractionAt = now
    }

    /// Se abre el juego: si faltaba poco para una visita, llega mientras se mira.
    func hurry(_ save: inout GameSave, at now: Date) {
        guard var state = save.village, state.guest == nil, state.trip == nil, state.nextVisitAt > now, state.nextVisitAt < now.addingTimeInterval(village.soonHours * 3600) else { return }
        state.nextVisitAt = min(state.nextVisitAt, now.addingTimeInterval(state.rng.nextDouble(in: 1.5...5) * 60))
        save.village = state
    }
}

/// Lo que enseña el menú de los vecinos.
public struct VillageReport: Codable, Equatable, Sendable {
    public struct One: Codable, Equatable, Sendable {
        public var id: String
        public var name: String
        public var form: String
        public var biome: String
        /// Sin conocer todavía: solo se sabe que hay alguien.
        public var met: Bool
        public var hearts: Int
        /// Parte del siguiente corazón.
        public var part: Double
        public var visits: Int
        public var trips: Int
        public var errands: Int
        public var level: Int
        /// Su casa ha cambiado desde la última visita.
        public var changed: Bool
        /// Gustos que ya se conocen.
        public var loves: [String]
        public var hates: [String]
        public var secrets: Int
        public var chapter: Int
        public var chapters: Int
        public var chapterHeart: Int?
        public var dream: [String]
        /// open, heart, today, away, season
        public var visit: String
        /// Estación en la que pasa por el valle, si viaja.
        public var season: String?
    }
    public struct Job: Codable, Equatable, Sendable {
        public var who: String
        public var kind: String
        public var what: String
        public var amount: Int
        public var have: Int
        public var seeds: Int
        /// Número de capítulo, o 0 si es un encargo corriente.
        public var chapter: Int
        public var ready: Bool
    }
    public struct Here: Codable, Equatable, Sendable {
        public var who: String
        public var away: Bool
        public var secondsLeft: Double
        public var acts: [String]
        /// Lo que espera ahora: greet, snack, play o nada.
        public var wish: String?
        public var tries: Int?
        public var found: Bool?
        public var biome: String
    }
    public var friends: [One]
    public var jobs: [Job]
    public var parcels: [Parcel]
    public var here: Here?
    public var tripHeart: Int
    public var news: Int
    /// Mientras se está fuera: el huerto y las obras del vecino.
    public var plots: [PlotReport]?
    public var works: [String]?
}

extension GameEngine {
    public func villageReport(of save: GameSave, at now: Date, timeZone: TimeZone) -> VillageReport? {
        guard let state = save.village else { return nil }
        let day = GameEngine.dayIndex(now, timeZone), today = season(at: now, save, timeZone)
        func gone(_ who: Balance.VillageRules.Neighbour) -> Bool { who.season != nil && who.season != today }
        let ones = village.neighbours.map { who -> VillageReport.One in
            guard let friend = state.friends[who.id] else {
                return .init(id: who.id, name: "", form: who.form, biome: who.biome, met: false, hearts: 0, part: 0, visits: 0, trips: 0, errands: 0, level: 0, changed: false, loves: [], hates: [], secrets: 0, chapter: 0, chapters: who.chapters.count, chapterHeart: nil, dream: [], visit: "away", season: who.season?.rawValue)
            }
            let heart = hearts(friend.points), level = houseLevel(friend, at: now), next = village.hearts[safe: heart + 1]
            return .init(id: who.id, name: who.name, form: who.form, biome: who.biome, met: true, hearts: heart, part: next.map { Double(friend.points - village.hearts[heart]) / Double($0 - village.hearts[heart]) } ?? 1,
                         visits: friend.visits, trips: friend.trips, errands: friend.errands, level: level, changed: friend.seen > 0 && level > friend.seen,
                         loves: who.loves.filter(friend.tasted.contains), hates: who.hates.filter(friend.tasted.contains), secrets: who.loves.filter { !friend.tasted.contains($0) }.count,
                         chapter: friend.chapter, chapters: who.chapters.count, chapterHeart: village.chapterHearts[safe: friend.chapter], dream: who.dream,
                         visit: gone(who) ? "season" : heart < village.tripHeart ? "heart" : friend.tripDay == day ? "today" : "open", season: who.season?.rawValue)
        }
        func job(_ e: Errand, _ chapter: Int) -> VillageReport.Job {
            let have = has(e.task, save)
            return .init(who: e.who, kind: e.task.kind, what: e.task.what, amount: e.task.amount, have: have, seeds: e.seeds, chapter: chapter, ready: have >= e.task.amount)
        }
        let story = village.neighbours.compactMap { who in state.friends[who.id].flatMap { friend in chapter(who, friend).map { job($0, friend.chapter + 1) } } }
        let jobs = story + state.errands.map { job($0, 0) }, away = state.trip != nil
        let here = (state.trip ?? state.guest).flatMap { meet in neighbour(meet.who).map { who -> VillageReport.Here in
            var acts: [String] = []
            if !meet.greeted { acts.append("greet") }
            if !meet.fed { acts.append("snack") }
            if !meet.played { acts.append("play") }
            if !meet.gifted, state.friends[meet.who]?.giftDay != day { acts.append("gift") }
            if away, !meet.helped { acts.append("help") }
            return .init(who: meet.who, away: away, secondsLeft: max(0, meet.until.timeIntervalSince(now)), acts: acts, wish: ["greet", "snack", "play"].first(where: acts.contains), tries: meet.tries, found: meet.found, biome: who.biome)
        } }
        var out = VillageReport(friends: ones, jobs: jobs, parcels: state.parcels, here: here, tripHeart: village.tripHeart, news: state.parcels.count + jobs.filter(\.ready).count)
        if let trip = state.trip, let who = neighbour(trip.who), let friend = state.friends[trip.who] {
            // Su jardín también crece: más obras con cada nivel y bancales con lo que suele plantar.
            let level = houseLevel(friend, at: trip.from), n = balance.life.projects.count
            out.works = (0..<min(n, level)).map { balance.life.projects[($0 * 5 + who.seed) % n].id }
            var rng = SeededRNG(seed: UInt64(who.seed)).derived("yard\(friend.trips)")
            out.plots = (0..<balance.life.plots(at: level)).map { i in
                let id = i == 0 ? who.crop : rng.pick(balance.life.crops.filter { $0.level <= level && $0.season == nil })?.id ?? who.crop, grown = rng.nextDouble(in: 0.25...1)
                let stage = grown < 0.35 ? "sprout" : grown < 0.65 ? "young" : grown < 0.95 ? "grown" : "ripe"
                return PlotReport(index: i, crop: id, food: crop(id)?.food, stage: stage, progress: grown, secondsLeft: nil, moisture: trip.helped ? 1 : 0.2, weeds: false, fed: false, stars: 3, yieldMin: 1, yieldMax: 1, chore: nil)
            }
        }
        return out
    }
}
