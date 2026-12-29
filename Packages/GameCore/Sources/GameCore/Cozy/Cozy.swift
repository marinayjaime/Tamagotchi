#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

extension GameEngine {
    /// Hora a la que las tiendas reponen.
    /// La primera reposición del día; las demás van a partir de ella, cada `shops.hours`.
    static let restockHour = 5.0

    // MARK: Empezar y traer partidas anteriores

    func freshCozy(at t: Date, seed: UInt64, intro: CozyState.Intro) -> CozyState {
        let rules = cozy!
        let crop = rules.farm.crops[0]
        // La cesta del día de la llegada está llena: alguien plantó antes de irse.
        let since = t.addingTimeInterval(-crop.minutes * 60 * Double(rules.farm.baskets[0].harvests))
        return CozyState(rng: SeededRNG(seed: seed).derived("cozy"), startedAt: t, intro: intro,
                         farm: .init(crop: crop.id, since: since, plots: rules.farm.plots.filter { $0 == 0 }.count, basket: 0, crops: [crop.id]), wildSince: t)
    }

    /// Las cosechas ya no se acumulan, así que una cesta más honda no sirve de nada: a quien la compró se le devuelve lo que costó.
    func returnBasket(_ save: inout GameSave) {
        guard let basket = save.cozy?.farm.basket, basket > 0 else { return }
        save.wallet.seeds += [500, 2600].prefix(basket).reduce(0, +)
        save.cozy?.farm.basket = 0
    }

    /// Una casa sin nada: paredes, suelo y luz.
    public func bareDwelling(_ biome: String) -> Dwelling {
        let level = homeRules.levels[0]
        var out = Dwelling(plan: HomePlan(cols: level.cols, rows: level.rows), level: 1, stock: [:], styles: [], work: nil, stars: [:], roles: [], charm: 0)
        if HomeShell.sources[biome] != nil { out.plan.shell = HomeShell.house(of: biome) }
        out.review(catalog.home, homeRules)
        return out
    }

    /// La casa es la de la lámina de su bioma. A quien ya jugaba se le recoloca lo que tuviera fuera del dibujo; lo que no quepa vuelve al trastero.
    @discardableResult
    func paintHome(_ save: inout GameSave) -> Bool {
        guard cozy != nil, var home = save.home.dwelling, let biome = save.biome, HomeShell.sources[biome] != nil, home.plan.shell != HomeShell.house(of: biome) else { return false }
        // Las medianeras eran de la cuadrícula: se devuelve lo que costaron.
        save.wallet.seeds += home.plan.wallCount * homeRules.wallPrice
        for kind in home.plan.settle(in: biome, catalog.home) { home.stock[kind, default: 0] += 1 }
        home.review(catalog.home, homeRules); save.home.dwelling = home
        return true
    }

    /// Suelos y papeles puestos en un plano: los que venían con la casa son suyos.
    static func coversUsed(_ plan: HomePlan, _ home: HomeCatalog) -> [String] {
        func ids(_ letters: String, _ covers: [HomeCatalog.Cover], _ prefix: String) -> [String] {
            Set(letters.utf8).compactMap { covers[safe: Int($0) - Int(UInt8(ascii: "a"))] }.filter { $0.price > 0 }.map { prefix + $0.id }
        }
        return ids(plan.floor, home.floors, "floor.") + ids(plan.paper, home.papers, "paper.")
    }

    /// El suelo y la pared de la propia casa, sin nada encima.
    static func bareCovers(_ home: HomeCatalog) -> (floor: String, paper: String) {
        func letter(_ covers: [HomeCatalog.Cover], _ id: String) -> String { String(UnicodeScalar(UInt8(ascii: "a") + UInt8(covers.firstIndex { $0.id == id } ?? 0))) }
        return (letter(home.floors, "planks"), letter(home.papers, "motif"))
    }

    /// Una partida de antes conserva criatura, casa, amistades, hallazgos y diario. Lo que ya no existe se cambia por semillas.
    func adopt(_ save: inout GameSave, at t: Date) {
        guard let rules = cozy else { return }
        var state = freshCozy(at: t, seed: StableHash.fnv1a(save.gameID.uuidString), intro: .home)
        defer { save.cozy = state }
        guard var pet = save.pet else { save.wallet.seeds = 0; save.inventory = [:]; return }
        state.intro = .done
        pet.clinic = nil; pet.vital = nil; pet.gut = nil; pet.careEvents = []; pet.digestion = []; pet.riskSince = nil
        pet.status = .active; pet.shelteredSince = nil
        pet.needs = GameEngine.calm
        if let next = balance.nextStage(after: pet.stage) { pet.developmentSeconds = min(max(pet.developmentSeconds, balance.stageThreshold(pet.stage) ?? 0), next.threshold - 3600) }
        pet.life?.doing = nil
        save.pet = pet
        // Un huevo a medias nace ya.
        if pet.egg != nil { save.pet?.egg?.hatchDueAt = t }
        var worth = 0
        for (id, n) in save.inventory where n > 0 { worth += (catalog.price(of: id) ?? 2) * n / 2 }
        if var yard = save.yard {
            for n in yard.materials.values { worth += n * 2 }
            for (id, n) in yard.stock { worth += (crop(id)?.price ?? 4) * n }
            let crops = Set(yard.plots.compactMap(\.crop))
            yard.plots = []; yard.stock = [:]; yard.materials = [:]; yard.wanted = nil; yard.asked = nil
            // Una obra a medias se da por hecha.
            for project in balance.life.projects where (yard.works[project.id] ?? 0) > 0 { yard.works[project.id] = project.sessions }
            save.yard = yard
            state.farm.crops += rules.farm.crops.filter { crops.contains($0.id) && $0.minutes <= 60 }.map(\.id).filter { !state.farm.crops.contains($0) }
        }
        save.inventory = [:]
        if worth > 0 { give(Reward(.seeds, "adopt", min(worth, 1500)), &save, at: t, reason: "adopt") }
        save.pause = nil; save.awayReport = nil; save.outings?.now = nil
        save.home.messes = nil; save.home.toiletFull = nil; save.home.compost = nil; save.home.roomDirt = [:]
        let kept: Set<String> = ["evolved", "heart", "findGroup", "homeLevel"]
        save.pendingMoments.removeAll { !kept.contains($0.kind) }
        if var village = save.village {
            village.trip = nil; village.errands = []; village.nextErrandAt = nil
            for i in village.parcels.indices where village.parcels[i].gift.kind != .piece && village.parcels[i].gift.kind != .seeds { village.parcels[i].gift = Reward(.seeds, "adopt", 25) }
            save.village = village
        }
        if var home = save.home.dwelling {
            // Nivel que le corresponde por tamaño: nadie pierde una baldosa.
            let i = homeRules.levels.firstIndex { $0.cols >= home.plan.cols && $0.rows >= home.plan.rows } ?? homeRules.levels.count - 1
            home.level = i + 1; home.work = nil
            home.styles = Array(Set(home.styles + GameEngine.coversUsed(home.plan, catalog.home))).sorted()
            // Quien no había pintado ve la casa tal como es ahora. Lo que venía puesto sigue siendo suyo, por si lo quiere.
            let born = HomePlan.start(in: save.biome ?? "", catalog.home), bare = GameEngine.bareCovers(catalog.home)
            if home.plan.floor == born.floor { home.plan.floor = String(repeating: bare.floor, count: born.floor.utf8.count) }
            if home.plan.paper == born.paper { home.plan.paper = String(repeating: bare.paper, count: born.paper.utf8.count) }
            save.home.dwelling = home
        } else { save.home.dwelling = startHome; save.home.dwelling!.level = 3 }
        state.places = rules.shops.list.map { "shop." + $0.id } + CozyRules.outdoors + (save.village?.friends.keys.sorted().map { "home." + $0 } ?? [])
        state.biomes = Array(Set([save.biome ?? "mistwood"] + (save.village?.friends.keys.compactMap { neighbour($0)?.biome } ?? []))).sorted()
        let own = Set(save.home.dwelling!.plan.items.map(\.kind) + save.home.dwelling!.stock.keys).sorted()
        state.seen = own; state.had = own; state.used = own
        // Las historias de presentación ya no hacen falta.
        for one in book.stories where !(one.give?.open ?? []).isEmpty || !(one.give?.meet ?? []).isEmpty || one.free == true { state.stories[one.id] = t }
        for shop in rules.shops.list { state.shops[shop.id] = .init(openedAt: t, day: Int.min / 2) }
    }

    /// Está bien siempre: nadie tiene que ocuparse de sus necesidades.
    static let calm: Needs = { var n = Needs(all: 80); n.health = 100; n.energy = 90; return n }()

    // MARK: Plantación

    func farmCrop(_ id: String) -> CozyRules.Farm.Crop { cozy!.farm.crops.first { $0.id == id } ?? cozy!.farm.crops[0] }

    /// Cosechas que esperan, cuánto dan y cuánto va de la siguiente.
    func farm(_ farm: CozyState.Farm, at t: Date) -> (ready: Int, seeds: Int, part: Double, full: Bool) {
        let crop = farmCrop(farm.crop), cap = cozy!.farm.baskets[min(farm.basket, cozy!.farm.baskets.count - 1)].harvests
        let batches = max(0, t.timeIntervalSince(farm.since)) / (crop.minutes * 60), ready = min(cap, Int(batches + 1e-9))
        return (ready, ready * crop.seeds * farm.plots, ready >= cap ? 1 : batches - Double(ready), ready >= cap)
    }

    private func reap(_ save: inout GameSave, _ state: inout CozyState, at now: Date) -> Int {
        let got = farm(state.farm, at: now)
        guard got.ready > 0 else { return 0 }
        // El rato que llevaba la siguiente no se pierde; con la cesta llena, empieza ahora.
        state.farm.since = got.full ? now : state.farm.since.addingTimeInterval(Double(got.ready) * farmCrop(state.farm.crop).minutes * 60)
        state.farm.harvests += 1
        give(Reward(.seeds, "farm", got.seeds), &save, at: now, reason: "farm")
        return got.seeds
    }

    // MARK: Tiendas

    /// Cuántas veces al día se repone.
    private var restocks: Int { max(1, 24 / cozy!.shops.hours) }
    /// Número de la reposición en curso: sube uno cada `shops.hours` horas del reloj de quien juega.
    func restockTurn(_ t: Date, _ tz: TimeZone) -> Int {
        let at = t.addingTimeInterval(-GameEngine.restockHour * 3600)
        return GameEngine.dayIndex(at, tz) * restocks + min(restocks - 1, Int(GameEngine.localMinutes(at, tz) / 60) / cozy!.shops.hours)
    }
    func nextRestock(after t: Date, _ tz: TimeZone) -> Date {
        (0..<restocks).map { GameEngine.nextTimeOfDay((Int(GameEngine.restockHour) + $0 * cozy!.shops.hours) % 24 * 60, after: t, tz) }.min()!
    }

    /// Las tiendas están siempre abiertas. Estas horas solo dicen cuándo su dueño está en ella y no en casa o en la plaza; si se entra a otra hora, también está.
    func keeping(_ shop: CozyRules.Shop, at t: Date, _ tz: TimeZone) -> Bool {
        let hour = GameEngine.localMinutes(t, tz) / 60
        return (hour >= Double(shop.open) && hour < Double(shop.close)) || hour + 24 < Double(shop.close)
    }

    /// Repone lo que toca. Sale de la partida, la tienda y el turno: volver a abrir el juego o mover el reloj hacia atrás no lo cambia.
    private func restock(_ save: GameSave, _ state: inout CozyState, at t: Date, _ tz: TimeZone) -> Bool {
        let turn = restockTurn(t, tz), today = season(at: t, save, tz), home = dwelling(of: save)
        var changed = false
        for shop in cozy!.shops.list {
            // Las tiendas de antes no tenían estrella: se ponen al día una vez, sin esperar al siguiente turno.
            guard var now = state.shops[shop.id], now.day < turn || now.day == turn && !now.offers.contains(where: { $0.star == true }) else { continue }
            let new = now.offers.isEmpty && now.day < 0
            now.offers = []
            now.day = turn
            var rng = SeededRNG(seed: StableHash.fnv1a(save.gameID.uuidString)).derived("shop:\(shop.id):\(turn)")
            // Se repone siempre a la misma hora, aunque se mire más tarde.
            let until = nextRestock(after: t, tz), rules = cozy!.shops
            var pool = catalog.home.items.filter { $0.shop == shop.id && ($0.season == nil || $0.season == today) }
            func put(_ item: HomeCatalog.Item, star: Bool) {
                pool.removeAll { $0.id == item.id }
                now.offers.append(.init(piece: item.id, price: item.price, until: until, sold: false, star: star))
                state.shown[item.id] = turn
            }
            /// Pesa más lo que hace mucho que no sale y lo que aún no se tiene.
            func draw(_ from: [HomeCatalog.Item]) -> HomeCatalog.Item? {
                let weights = from.map { item in (rules.weights[item.rarity ?? ""] ?? 1) * (1 + rules.unseen * Double(min(40, max(0, turn - (state.shown[item.id] ?? turn - 16))))) * (home.owned(item.id) == 0 ? rules.unowned : 1) }
                var roll = rng.nextDouble() * weights.reduce(0, +)
                for (i, w) in weights.enumerated() { roll -= w; if roll < 0 { return from[i] } }
                return from.last
            }
            if new { for (i, id) in shop.first.enumerated() { if let item = pool.first(where: { $0.id == id }) { put(item, star: i == shop.first.count - 1) } } } else if let star = draw(pool.filter { $0.price >= rules.starFrom }) {
                put(star, star: true)
                while now.offers.count <= rules.daily, let item = draw(pool.filter { $0.price < star.price && ($0.price < rules.starFrom || $0.rarity == "uncommon") }) { put(item, star: false) }
            }
            state.shops[shop.id] = now
            changed = true
        }
        return changed
    }

    /// El sitio pintado de una tienda, con lo que hoy está a la venta en sus huecos, o el de la casa de una amistad.
    public func room(_ place: String, of save: GameSave) -> (biome: String, room: PaintedRoom)? {
        guard let room = rooms[place] else { return nil }
        let id = String(place.dropFirst(5))
        if place.hasPrefix("shop."), let shop = cozy?.shop(id), let state = save.cozy?.shops[id] { return (shop.biome, room.showing(state.offers)) }
        guard place.hasPrefix("home."), let one = neighbour(id), save.village?.friends[id] != nil else { return nil }
        return (one.biome, room)
    }

    // MARK: Historias

    /// Lo que ya podría contarse, en orden.
    private func ripe(_ one: Story, _ save: GameSave, _ state: CozyState, at t: Date, _ tz: TimeZone) -> Bool {
        guard state.stories[one.id] == nil else { return false }
        if let day = one.day, Double(GameEngine.dayIndex(t, tz) - GameEngine.dayIndex(state.startedAt, tz)) < day { return false }
        if let after = one.after, after.contains(where: { state.stories[$0] == nil }) { return false }
        for (who, least) in one.hearts ?? [:] where hearts(save.village?.friends[who]?.points ?? -1) < least || save.village?.friends[who] == nil { return false }
        // A una tienda o a una casa que no se conoce no se puede ir.
        if let at = one.at, at != "home", at != "garden", !state.places.contains(at) { return false }
        if one.at != nil, let who = one.who, save.village?.friends[who] == nil, one.give?.meet?.contains(who) != true { return false }
        let home = dwelling(of: save)
        if let piece = one.piece, home.owned(piece) == 0 { return false }
        if let n = one.pieces, home.plan.items.count < n { return false }
        if let level = one.level, home.level < level { return false }
        if let stage = one.stage, (save.pet?.stage ?? .egg) < stage { return false }
        if let when = one.season, when != season(at: t, save, tz) { return false }
        if let sky = one.sky, let biome = save.biome, !sky.contains(spell(at: t, biome: biome, save, tz).kind) { return false }
        if let phase = one.phase, !phase.contains(dayPhase(at: t, timeZone: tz)) { return false }
        return true
    }

    /// Como mucho dos novedades al día: quien vuelve tras un mes no recibe veinte cartas de golpe.
    private func offer(_ save: GameSave, _ state: inout CozyState, at t: Date, _ tz: TimeZone) -> Bool {
        guard state.intro == .done else { return false }
        let day = GameEngine.dayIndex(t, tz), pace = cozy!.stories
        if state.storyDay != day { state.storyDay = day; state.storyCount = 0 }
        for one in book.stories where !state.waiting.contains(one.id) && ripe(one, save, state, at: t, tz) {
            if one.free != true {
                guard state.storyCount < pace.perDay, state.storyAt.map({ t.timeIntervalSince($0) >= pace.gapHours * 3600 }) ?? true else { continue }
                // No se amontonan: con tres esperando, primero esas.
                guard state.waiting.count < 3 else { continue }
                state.storyCount += 1; state.storyAt = t
            }
            if one.kind == .letter { state.letters.append(.init(id: one.id, at: t, read: false)); state.stories[one.id] = t } else { state.waiting.append(one.id) }
            return true
        }
        return false
    }

    private func grant(_ gift: Story.Gift, from who: String?, _ save: inout GameSave, _ state: inout CozyState, at now: Date, _ tz: TimeZone, _ events: inout [GameEvent]) {
        for one in gift.meet ?? [] { meet(one, &save, &state, at: now, &events) }
        for place in gift.open ?? [] { reveal(place, &state, at: now, &events) }
        if let biome = gift.biome, !state.biomes.contains(biome) { state.biomes.append(biome); events.append(.cozy("biome", ["biome": biome])) }
        if let seeds = gift.seeds { give(Reward(.seeds, "story", seeds), &save, at: now, reason: "story"); events.append(.cozy("seeds", ["amount": String(seeds)])) }
        if let piece = gift.piece { give(Reward(.piece, piece, 1), &save, at: now, reason: "story"); note(piece, &state); events.append(.cozy("piece", ["piece": piece])) }
        if gift.chapter == true, let who { save.village?.friends[who]?.chapter += 1 }
        if let points = gift.points, let who { _ = warm(who, points, capped: false, &save, at: now, tz: tz, &events) }
    }

    func meet(_ who: String, _ save: inout GameSave, _ state: inout CozyState, at t: Date, _ events: inout [GameEvent]) {
        if save.village == nil { save.village = VillageState(rng: state.rng.derived("village"), nextVisitAt: t.addingTimeInterval(cozy!.visits.gapHours[0] * 3600)) }
        guard save.village?.friends[who] == nil else { return }
        save.village?.friends[who] = Friend(metAt: t)
        if let biome = neighbour(who)?.biome, !state.biomes.contains(biome) { state.biomes.append(biome) }
        journal(&save, at: t, "friend", ["who": who])
        events.append(.cozy("met", ["who": who]))
    }

    private func reveal(_ place: String, _ state: inout CozyState, at t: Date, _ events: inout [GameEvent]) {
        guard !state.places.contains(place) else { return }
        state.places.append(place)
        if place.hasPrefix("shop.") {
            let id = String(place.dropFirst(5))
            state.shops[id] = .init(openedAt: t, day: Int.min / 2)
            // El rincón donde está la tienda también se ve en el mapa.
            if let biome = cozy?.shop(id)?.biome, !state.biomes.contains(biome) { state.biomes.append(biome) }
        }
        events.append(.cozy("place", ["place": place]))
    }

    private func note(_ piece: String, _ state: inout CozyState) {
        if !state.seen.contains(piece) { state.seen.append(piece) }
        if !state.had.contains(piece) { state.had.append(piece) }
    }

    // MARK: Lo que pasa solo

    func cozyBoundaries(_ save: GameSave, at t: Date, _ tz: TimeZone) -> [Date] {
        guard let state = save.cozy, state.intro == .done else { return [] }
        var out: [Date?] = [state.away?.until, state.nextErrandAt, nextRestock(after: t, tz), GameEngine.nextTimeOfDay(0, after: t, tz)]
        if state.away == nil { out.append(state.nextAwayAt) }
        if state.wild.count < cozy!.wild.max { out.append(state.wildSince.addingTimeInterval(cozy!.wild.hours * 3600)) }
        out += state.shops.values.map { $0.order?.readyAt }
        for work in state.works.values { out += [work.from.addingTimeInterval(work.until.timeIntervalSince(work.from) / 2), work.until] }
        if let at = state.storyAt { out.append(at.addingTimeInterval(cozy!.stories.gapHours * 3600)) }
        if let guest = save.village?.guest { out.append(guest.until) } else { out.append(save.village?.nextVisitAt) }
        return out.compactMap { $0 }
    }

    /// Un paso: aplica lo primero que toque y dice si ha cambiado algo.
    func settleCozy(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var state = save.cozy, state.intro == .done, let rules = cozy, let pet = save.pet else { return false }
        let tz = ctx.tz, day = Double(GameEngine.dayIndex(t, tz) - GameEngine.dayIndex(state.startedAt, tz)), hour = GameEngine.localMinutes(t, tz) / 60
        if restock(save, &state, at: t, tz) { save.cozy = state; ctx.events.append(.cozy("restock", [:])); return true }
        // Encargos que llegan en paquete a la puerta.
        for shop in rules.shops.list { if let order = state.shops[shop.id]?.order, t >= order.readyAt {
            state.shops[shop.id]!.order = nil
            if save.village == nil { save.village = VillageState(rng: state.rng.derived("village"), nextVisitAt: t.addingTimeInterval(3600)) }
            save.village!.serial += 1
            save.village!.parcels.append(Parcel(id: save.village!.serial, who: shop.keeper, at: t, gift: Reward(.piece, order.piece, 1)))
            save.cozy = state
            ctx.note(t, "order", ["piece": order.piece])
            ctx.events.append(.cozy("order", ["piece": order.piece]))
            return true
        } }
        // Las obras del jardín avanzan por días, no por ratos trabajados.
        for (id, work) in state.works.sorted(by: { $0.key < $1.key }) {
            guard let project = balance.life.projects.first(where: { $0.id == id }) else { continue }
            let part = t.timeIntervalSince(work.from) / max(1, work.until.timeIntervalSince(work.from)), done = part >= 1 ? project.sessions : part >= 0.5 ? (project.sessions + 1) / 2 : 1
            guard (save.yard?.works[id] ?? 0) < done else { continue }
            if save.yard == nil { save.yard = YardState() }
            save.yard!.works[id] = done
            if part >= 1 {
                state.works[id] = nil
                journal(&save, at: t, "project", ["project": id])
                ctx.note(t, "project", ["project": id])
                ctx.events.append(.projectDone(id: id))
            }
            save.cozy = state
            return true
        }
        // Cosas sueltas por el campo.
        if state.wild.count < rules.wild.max, t >= state.wildSince.addingTimeInterval(rules.wild.hours * 3600) {
            state.wildSince = state.wildSince.addingTimeInterval(rules.wild.hours * 3600)
            if let find = wildFind(&save, &state, season(at: t, save, tz)) {
                let open = ["garden"] + CozyRules.outdoors.filter(state.places.contains)
                state.serial += 1
                state.wild.append(.init(id: state.serial, place: state.rng.pick(open) ?? "garden", find: find))
            }
            save.cozy = state
            return true
        }
        if state.wild.count >= rules.wild.max, state.wildSince < t.addingTimeInterval(-60) { state.wildSince = t; save.cozy = state; return true }
        // Con confianza, su casa queda abierta.
        for (who, friend) in (save.village?.friends ?? [:]).sorted(by: { $0.key < $1.key }) where hearts(friend.points) >= village.tripHeart && !state.places.contains("home." + who) {
            state.places.append("home." + who); save.cozy = state
            ctx.events.append(.cozy("place", ["place": "home." + who]))
            return true
        }
        if offer(save, &state, at: t, tz) { save.cozy = state; ctx.events.append(.cozy("news", [:])); return true }
        // Un encargo cada vez, desde que se conoce el café.
        if state.errand == nil, state.places.contains("shop.cafe") {
            guard let next = state.nextErrandAt else { state.nextErrandAt = t.addingTimeInterval(2 * 3600); save.cozy = state; return true }
            if t >= next {
                state.errand = errand(save, &state, at: t)
                state.nextErrandAt = state.errand == nil ? t.addingTimeInterval(6 * 3600) : nil
                save.cozy = state
                return true
            }
        }
        // Sale un rato y vuelve.
        let night = isNight(t, tz, save.settings)
        if let away = state.away {
            guard t >= away.until || night else { return false }
            state.away = nil
            state.nextAwayAt = t.addingTimeInterval(state.rng.nextDouble(in: rules.away.gapHours[0]...rules.away.gapHours[1]) * 3600)
            save.pet?.life?.nextAt = t.addingTimeInterval(120)
            save.cozy = state
            ctx.note(t, "outing", ["place": away.place])
            ctx.events.append(.cozy("back", ["place": away.place]))
            return true
        }
        if day >= rules.away.fromDay, !pet.sleep.isAsleep, !night, hour >= 9, hour < 20, save.village?.guest == nil {
            guard let next = state.nextAwayAt else { state.nextAwayAt = t.addingTimeInterval(3600); save.cozy = state; return true }
            if t >= next {
                let options = state.places.filter { CozyRules.outdoors.contains($0) || ($0.hasPrefix("shop.") && rules.shop(String($0.dropFirst(5))) != nil) || ($0.hasPrefix("home.") && hearts(save.village?.friends[String($0.dropFirst(5))]?.points ?? 0) >= village.tripHeart) }
                let wet = save.biome.map { [.rain, .snow].contains(spell(at: t, biome: $0, save, tz).kind) } ?? false
                if state.rng.chance(wet ? rules.away.chance / 2 : rules.away.chance), let place = state.rng.pick(options) {
                    state.away = .init(place: place, from: t, until: t.addingTimeInterval(state.rng.nextDouble(in: rules.away.minutes[0]...rules.away.minutes[1]) * 60))
                    save.pet?.life?.doing = nil
                    ctx.events.append(.cozy("left", ["place": place]))
                } else { state.nextAwayAt = t.addingTimeInterval(state.rng.nextDouble(in: 1...3) * 3600) }
                save.cozy = state
                return true
            }
        }
        return settleGuests(&save, &state, day, at: t, &ctx)
    }

    /// Alguien pasa por casa: solo quien ya se conoce, y solo si la criatura está despierta y en casa.
    private func settleGuests(_ save: inout GameSave, _ state: inout CozyState, _ day: Double, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var town = save.village, let pet = save.pet, let rules = cozy else { return false }
        func later(_ from: Date) -> Date {
            let at = from.addingTimeInterval(state.rng.nextDouble(in: rules.visits.gapHours[0]...rules.visits.gapHours[1]) * 3600), hour = GameEngine.localMinutes(at, ctx.tz) / 60
            return hour >= 9.5 && hour < 20 ? at : GameEngine.nextTimeOfDay(10 * 60, after: at, ctx.tz).addingTimeInterval(state.rng.nextDouble(in: 0...150) * 60)
        }
        if let guest = town.guest {
            guard t >= guest.until || pet.sleep.isAsleep else { return false }
            town.guest = nil; town.nextVisitAt = later(t)
            save.village = town; save.cozy = state
            ctx.events.append(.guestLeft(who: guest.who))
            return true
        }
        guard t >= town.nextVisitAt else { return false }
        let today = season(at: t, save, ctx.tz)
        let known = village.neighbours.filter { town.friends[$0.id] != nil && ($0.season == nil || $0.season == today) }
        guard day >= 1, !pet.sleep.isAsleep, state.away == nil, let who = state.rng.pick(known) else { town.nextVisitAt = later(t); save.village = town; save.cozy = state; return true }
        town.friends[who.id]!.visits += 1
        town.guest = Meeting(who: who.id, from: t, until: t.addingTimeInterval(rules.visits.minutes * 60))
        if state.rng.chance(rules.visits.giftChance), town.parcels.count < village.parcelsMax {
            let heart = hearts(town.friends[who.id]!.points), small = catalog.home.items.filter { $0.price <= 120 && $0.season == nil && dwelling(of: save).owned($0.id) == 0 }
            let piece = heart >= 2 && state.rng.chance(0.4) ? state.rng.pick(small) : nil
            town.serial += 1
            town.parcels.append(Parcel(id: town.serial, who: who.id, at: t, gift: piece.map { Reward(.piece, $0.id, 1) } ?? Reward(.seeds, "guest", state.rng.nextInt(in: rules.visits.seeds[0]...rules.visits.seeds[1]) + heart * 4)))
        }
        save.village = town; save.cozy = state
        ctx.note(t, "guest", ["who": who.id])
        ctx.events.append(.guestArrived(who: who.id, first: false))
        return true
    }

    private func wildFind(_ save: inout GameSave, _ state: inout CozyState, _ today: Season) -> String? {
        let groups = balance.finds.groups.filter { $0.season == nil || $0.season == today }
        guard let group = state.rng.pick(groups) else { return nil }
        var roll = state.rng.nextDouble(), rarity = 0
        for (i, share) in balance.finds.shares.enumerated() { rarity = i; roll -= share; if roll < 0 { break } }
        return state.rng.pick(group.items.filter { $0.rarity == rarity })?.id
    }

    private func errand(_ save: GameSave, _ state: inout CozyState, at t: Date) -> CozyState.Errand? {
        let folk = village.neighbours.filter { save.village?.friends[$0.id] != nil && $0.season == nil }
        guard let who = state.rng.pick(folk) else { return nil }
        let rules = cozy!.errand, seeds = rules.seeds + rules.perHeart * hearts(save.village?.friends[who.id]?.points ?? 0)
        switch state.rng.nextInt(in: 0...2) {
        case 0: return .init(who: who.id, kind: "gather", what: "", need: state.rng.nextInt(in: rules.gather[0]...rules.gather[1]), have: 0, seeds: seeds, at: t)
        case 1:
            let cats = Set(catalog.home.items.filter { $0.price <= 450 && state.places.contains("shop." + ($0.shop ?? "")) }.map(\.cat)).sorted()
            guard let cat = state.rng.pick(cats) else { return nil }
            return .init(who: who.id, kind: "piece", what: cat, need: 1, have: 0, seeds: seeds + 30, at: t)
        default:
            guard let place = state.rng.pick(state.places.filter { !$0.hasPrefix("home.") }) else { return nil }
            return .init(who: who.id, kind: "visit", what: place, need: 1, have: 0, seeds: seeds - 20, at: t)
        }
    }

    // MARK: Lo que hace quien juega

    private func spend(_ cost: Int, _ save: inout GameSave, at now: Date, reason: String, source: String, items: [String: Int] = [:]) throws {
        guard save.wallet.seeds >= cost else { throw GameError.insufficientSeeds(needed: cost, available: save.wallet.seeds) }
        save.wallet.seeds -= cost
        ledger(&save, id: save.rng.nextUUID(), at: now, seeds: -cost, items: items, reason: reason, source: source)
    }

    /// Colocar algo en casa cierra la llegada y cumple el encargo que lo pedía.
    func arranged(_ before: HomePlan, _ save: inout GameSave, at now: Date, _ events: inout [GameEvent]) {
        guard var state = save.cozy else { return }
        let plan = dwelling(of: save).plan
        if state.intro == .place, !plan.items.isEmpty { finishIntro(&save, &state, at: now, &events) }
        if var job = state.errand, job.kind == "piece" {
            let was = before.items.filter { catalog.home.item($0.kind)?.cat == job.what }.count, has = plan.items.filter { catalog.home.item($0.kind)?.cat == job.what }.count
            if has > was { job.have = min(job.need, job.have + has - was); state.errand = job }
        }
        save.cozy = state
    }

    private func finishIntro(_ save: inout GameSave, _ state: inout CozyState, at now: Date, _ events: inout [GameEvent]) {
        state.intro = .done
        state.startedAt = now
        state.wildSince = now
        // Lo primero que hace en su casa es quedarse un rato en ella.
        if var pet = save.pet {
            var own = pet.life ?? LifeState(rng: SeededRNG(seed: pet.genome.seed).derived("life"))
            own.doing = nil; own.nextAt = now.addingTimeInterval(5 * 60); pet.life = own; save.pet = pet
        }
        save.village?.guest = nil
        save.village?.nextVisitAt = now.addingTimeInterval(20 * 3600)
        journal(&save, at: now, "arrived", ["name": save.pet?.name ?? "", "biome": save.biome ?? ""])
        events.append(.cozy("settled", [:]))
    }

    func applyCozy(_ command: CozyCommand, now: Date, tz: TimeZone, _ save: inout GameSave, _ events: inout [GameEvent]) throws {
        guard let rules = cozy, var state = save.cozy, let pet = save.pet else { throw GameError.noPet }
        defer { if save.cozy != nil { save.cozy = state } }
        switch command {
        case let .intro(step):
            guard step.order > state.intro.order else { throw GameError.notNeeded }
            let was = state.intro
            // Lo que deja cada paso se recibe aunque se salte.
            if was.order < 1, step.order >= 1 { meet("moka", &save, &state, at: now, &events) }
            if was.order < 2, step.order >= 2 {
                give(Reward(.seeds, "welcome", rules.economy.start), &save, at: now, reason: "welcome")
                events.append(.cozy("seeds", ["amount": String(rules.economy.start)]))
            }
            if was.order < 3, step.order >= 3 { reveal("shop.general", &state, at: now, &events); meet("coral", &save, &state, at: now, &events); _ = restock(save, &state, at: now, tz) }
            state.intro = step
            save.village?.guest = step == .welcome ? Meeting(who: "moka", from: now, until: now.addingTimeInterval(3600)) : nil
            if step == .done { finishIntro(&save, &state, at: now, &events) }
        case .harvest:
            let seeds = reap(&save, &state, at: now)
            guard seeds > 0 else { throw GameError.notNeeded }
            events.append(.cozy("harvest", ["amount": String(seeds), "crop": state.farm.crop]))
            if state.intro == .farm { state.intro = .shop; reveal("shop.general", &state, at: now, &events); _ = restock(save, &state, at: now, tz) }
        case let .plant(id):
            guard state.farm.crops.contains(id) else { throw GameError.unknownItem(id) }
            guard id != state.farm.crop else { throw GameError.notNeeded }
            let seeds = reap(&save, &state, at: now)
            if seeds > 0 { events.append(.cozy("harvest", ["amount": String(seeds), "crop": state.farm.crop])) }
            state.farm.crop = id; state.farm.since = now
            events.append(.cozy("planted", ["crop": id]))
        case let .unlockCrop(id):
            guard let crop = rules.farm.crops.first(where: { $0.id == id }) else { throw GameError.unknownItem(id) }
            guard !state.farm.crops.contains(id), state.places.contains("shop.nursery") else { throw GameError.notNeeded }
            try spend(crop.price, &save, at: now, reason: "farm", source: id)
            state.farm.crops.append(id)
            events.append(.cozy("crop", ["crop": id]))
        case .buyPlot:
            guard let price = rules.farm.plots[safe: state.farm.plots], state.places.contains("shop.nursery") else { throw GameError.notNeeded }
            try spend(price, &save, at: now, reason: "farm", source: "plot")
            // Lo que ya esperaba se recoge antes: una parcela nueva no multiplica lo de atrás.
            let seeds = reap(&save, &state, at: now)
            if seeds > 0 { events.append(.cozy("harvest", ["amount": String(seeds), "crop": state.farm.crop])) }
            state.farm.plots += 1
            events.append(.cozy("plot", [:]))
        case .buyBasket:
            guard let next = rules.farm.baskets[safe: state.farm.basket + 1], state.places.contains("shop.nursery") else { throw GameError.notNeeded }
            try spend(next.price, &save, at: now, reason: "farm", source: "basket")
            state.farm.basket += 1
            events.append(.cozy("basket", [:]))
        case let .pick(id):
            guard let i = state.wild.firstIndex(where: { $0.id == id }) else { throw GameError.notNeeded }
            let one = state.wild.remove(at: i)
            // Con todo el campo lleno el reloj estaba parado.
            if state.wild.count == rules.wild.max - 1 { state.wildSince = now }
            if state.errand?.kind == "gather" { state.errand!.have = min(state.errand!.need, state.errand!.have + 1) }
            collect(one.find, &save, &state, at: now, &events)
        case let .enter(place):
            guard place == "home" || place == "garden" || state.places.contains(place) else { throw GameError.notNeeded }
            if place.hasPrefix("shop."), let shop = state.shops[String(place.dropFirst(5))] {
                for offer in shop.offers where !state.seen.contains(offer.piece) { state.seen.append(offer.piece) }
                state.shops[String(place.dropFirst(5))]!.visits += 1
            }
            if place.hasPrefix("home.") {
                let who = String(place.dropFirst(5))
                guard let friend = save.village?.friends[who] else { throw GameError.notNeeded }
                guard hearts(friend.points) >= village.tripHeart else { throw GameError.friendHeart(village.tripHeart) }
                let day = GameEngine.dayIndex(now, tz)
                if friend.tripDay != day { save.village!.friends[who]!.tripDay = day; save.village!.friends[who]!.trips += 1; save.village!.friends[who]!.seen = houseLevel(friend, at: now) }
            }
            if state.errand?.kind == "visit", state.errand?.what == place { state.errand!.have = state.errand!.need }
            events.append(.cozy("entered", ["place": place]))
            // Lo que se encuentra al llegar queda apuntado: así la próxima visita trae otra cosa.
            let kind = place.hasPrefix("shop.") ? "shop" : place.hasPrefix("home.") ? "home" : place, name = String(place.dropFirst(5)), busy = rules.shops.list.contains { $0.keeper == name && keeping($0, at: now, tz) }
            func telling(_ who: String) -> Bool { state.waiting.contains { id in book.stories.first { $0.id == id }.map { $0.who == who && $0.at == place } ?? false } }
            let host = kind == "shop" ? rules.shop(name)?.keeper : kind == "home" && place != "home" ? (busy ? nil : name) : state.waiting.lazy.compactMap { id in self.book.stories.first { $0.id == id && $0.at == place }?.who }.first
            save.cozy = state
            if let host, place != "home", place != "garden" { glimpse(host, in: kind, awake: telling(host), &save, at: now, timeZone: tz) }
            if place != "home", place != "garden" { glimpse("yo", in: ["shop", "home"].contains(kind) ? "visit" : kind, awake: false, &save, at: now, timeZone: tz) }
            state = save.cozy ?? state
        case let .buy(shop, piece):
            guard let i = state.shops[shop]?.offers.firstIndex(where: { $0.piece == piece && !$0.sold }) else { throw GameError.unknownItem(piece) }
            let price = state.shops[shop]!.offers[i].price
            try spend(price, &save, at: now, reason: "buy", source: piece, items: ["home." + piece: 1])
            var home = dwelling(of: save)
            home.stock[piece, default: 0] += 1
            save.home.dwelling = home
            state.shops[shop]!.offers[i].sold = true
            note(piece, &state)
            events.append(.bought(itemID: "home." + piece, quantity: 1, cost: price))
            if state.intro == .shop { state.intro = .place }
        case let .order(shop, piece):
            guard let now0 = state.shops[shop], let info = catalog.home.item(piece), info.shop == shop, state.seen.contains(piece) else { throw GameError.unknownItem(piece) }
            guard now0.order == nil else { throw GameError.notNeeded }
            if let when = info.season, when != season(at: now, save, tz) { throw GameError.outOfSeason(when.rawValue) }
            let price = orderPrice(info), days = rules.economy.orderDays[info.rarity ?? ""] ?? 2
            try spend(price, &save, at: now, reason: "order", source: piece)
            state.shops[shop]!.order = .init(piece: piece, readyAt: now.addingTimeInterval(days * 86400))
            events.append(.cozy("ordered", ["piece": piece]))
        case let .work(id):
            guard let work = rules.works.first(where: { $0.id == id }), state.places.contains("shop.workshop") else { throw GameError.unknownItem(id) }
            guard state.works.isEmpty, (save.yard?.works[id] ?? 0) == 0 else { throw GameError.notNeeded }
            try spend(work.price, &save, at: now, reason: "work", source: id)
            state.works[id] = .init(from: now, until: now.addingTimeInterval(work.hours * 3600))
            if save.yard == nil { save.yard = YardState() }
            save.yard!.works[id] = 1
            events.append(.cozy("work", ["work": id]))
        case let .putOut(spot, piece):
            guard (0..<rules.garden.spots).contains(spot) else { throw GameError.invalidValue }
            var home = dwelling(of: save)
            if let old = state.garden[String(spot)] { home.stock[old, default: 0] += 1; state.garden[String(spot)] = nil }
            if let piece {
                guard let info = catalog.home.item(piece), info.outdoor == true else { throw GameError.unknownItem(piece) }
                guard let left = home.stock[piece], left > 0 else { throw GameError.notInInventory(piece) }
                home.stock[piece] = left > 1 ? left - 1 : nil
                state.garden[String(spot)] = piece
                if state.errand?.kind == "piece", state.errand?.what == info.cat { state.errand!.have = state.errand!.need }
                if state.intro == .place { finishIntro(&save, &state, at: now, &events) }
            }
            save.home.dwelling = home
            events.append(.cozy("garden", ["spot": String(spot)]))
        case let .story(id):
            guard let one = book.stories.first(where: { $0.id == id }) else { throw GameError.unknownItem(id) }
            if one.kind == .letter {
                guard let i = state.letters.firstIndex(where: { $0.id == id && !$0.read }) else { throw GameError.notNeeded }
                state.letters[i].read = true
            } else {
                guard let i = state.waiting.firstIndex(of: id) else { throw GameError.notNeeded }
                state.waiting.remove(at: i)
                state.stories[id] = now
                if one.give?.chapter == true || one.free != true { journal(&save, at: now, "story", ["story": id, "who": one.who ?? ""]) }
            }
            if let gift = one.give { grant(gift, from: one.who, &save, &state, at: now, tz, &events) }
            events.append(.cozy("story", ["story": id]))
        case let .chat(who):
            guard save.village?.friends[who] != nil else { throw GameError.notNeeded }
            let day = GameEngine.dayIndex(now, tz)
            guard state.chats[who] != day else { throw GameError.friendToday }
            state.chats[who] = day
            if save.village?.guest?.who == who { save.village!.guest!.greeted = true }
            let points = warm(who, rules.friends.chat, capped: false, &save, at: now, tz: tz, &events)
            events.append(.cozy("chat", ["who": who, "points": String(points)]))
        case .claimErrand:
            guard let job = state.errand, job.have >= job.need else { throw GameError.notNeeded }
            state.errand = nil
            state.nextErrandAt = now.addingTimeInterval(rules.errand.gapHours * 3600)
            give(Reward(.seeds, "errand." + job.who, job.seeds), &save, at: now, reason: "errand")
            save.village?.friends[job.who]?.errands += 1
            events.append(.errandDone(who: job.who, chapter: 0, seeds: job.seeds))
            _ = warm(job.who, rules.friends.errand, capped: false, &save, at: now, tz: tz, &events)
        case .dropErrand:
            guard state.errand != nil else { throw GameError.notNeeded }
            state.errand = nil
            state.nextErrandAt = now.addingTimeInterval(rules.errand.gapHours * 1800)
        case .stamp:
            guard state.intro == .done, !stamped(save, at: now, tz).today else { throw GameError.notNeeded }
            var sheet = state.stamps ?? Stamps()
            let seeds = rules.pocket.stamps[sheet.count % rules.pocket.stamps.count]
            sheet.count += 1; sheet.day = GameEngine.dayIndex(now, tz)
            state.stamps = sheet
            if seeds == 0, let piece = stampPrize(state, sheet.count, save) {
                give(Reward(.piece, piece, 1), &save, at: now, reason: "stamp")
                note(piece, &state)
                events.append(.cozy("piece", ["piece": piece]))
            } else {
                give(Reward(.seeds, "stamp", seeds), &save, at: now, reason: "stamp")
                events.append(.cozy("seeds", ["amount": String(seeds)]))
            }
        case let .like(id):
            guard moments(of: save, at: now, timeZone: tz).contains(where: { $0.id == id }) else { throw GameError.notNeeded }
            var liked = state.liked ?? []
            if let i = liked.firstIndex(of: id) { liked.remove(at: i) } else { liked.append(id) }
            // Lo que ya no se ve no hace falta recordarlo.
            state.liked = Array(liked.suffix(30))
        case let .debugStory(id):
            guard allowsDebugCommands, let one = book.stories.first(where: { $0.id == id }) else { throw GameError.debugOnly }
            state.stories[id] = nil
            if let who = one.who { meet(who, &save, &state, at: now, &events) }
            if let at = one.at, at != "home", at != "garden" { reveal(at, &state, at: now, &events) }
            if one.kind == .letter { state.letters.append(.init(id: id, at: now, read: false)) } else { state.waiting.append(id) }
        case let .debugAway(place, minutes):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            state.away = minutes <= 0 ? nil : .init(place: place, from: now, until: now.addingTimeInterval(minutes * 60))
            save.pet?.life?.doing = nil
        case let .debugShop(id):
            guard allowsDebugCommands, let shop = rules.shop(id) else { throw GameError.debugOnly }
            meet(shop.keeper, &save, &state, at: now, &events)
            reveal("shop." + id, &state, at: now, &events)
            _ = restock(save, &state, at: now, tz)
        }
        _ = pet
        save.lastInteractionAt = now
    }

    func orderPrice(_ info: HomeCatalog.Item) -> Int { Int((Double(info.price) * (1 + cozy!.economy.orderExtra) / 10).rounded(.up)) * 10 }

    /// Un hallazgo entra en la colección y se paga: más la primera vez.
    private func collect(_ id: String, _ save: inout GameSave, _ state: inout CozyState, at now: Date, _ events: inout [GameEvent]) {
        guard let group = balance.finds.groups.first(where: { $0.items.contains { $0.id == id } }), let item = group.items.first(where: { $0.id == id }) else { return }
        var book = save.finds ?? FindsState(rng: state.rng.derived("finds"))
        let first = book.got[id] == nil, seeds = (first ? cozy!.wild.seeds : cozy!.wild.again)[item.rarity]
        book.got[id] = Found(count: (book.got[id]?.count ?? 0) + 1, at: book.got[id]?.at ?? now)
        let whole = book.done[group.id] == nil && group.items.allSatisfy { book.got[$0.id] != nil }
        if whole { book.done[group.id] = now }
        save.finds = book
        give(Reward(.seeds, id, seeds), &save, at: now, reason: "find")
        events.append(.found(id: id, rarity: item.rarity, first: first, seeds: seeds))
        if first { journal(&save, at: now, "find", ["find": id, "rarity": String(item.rarity)]) }
        if whole {
            give(Reward(.piece, group.prize, 1), &save, at: now, reason: "findGroup")
            note(group.prize, &state)
            journal(&save, at: now, "findGroup", ["group": group.id, "piece": group.prize])
            events.append(.findGroupDone(id: group.id, piece: group.prize))
        }
    }

    /// La primera vez que usa un mueble queda en el diario.
    func firstUse(_ doing: Doing, _ save: inout GameSave, at t: Date, _ ctx: inout SimContext) {
        guard var state = save.cozy else { return }
        let role = String(doing.place.split(separator: "~")[0])
        guard let piece = dwelling(of: save).plan.items.first(where: { item in !state.used.contains(item.kind) && (catalog.home.item(item.kind)?.uses.contains { $0.role == role } ?? false) })?.kind else { return }
        state.used.append(piece)
        save.cozy = state
        journal(&save, at: t, "firstUse", ["piece": piece, "activity": doing.id])
        ctx.events.append(.cozy("firstUse", ["piece": piece, "activity": doing.id]))
    }
}
