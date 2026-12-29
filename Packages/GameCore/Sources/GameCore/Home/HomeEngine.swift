#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

extension HomePlan {
    /// La casa con la que se empieza: dormitorio y baño al fondo, salón y cocina delante.
    public static func start(cols: Int = 13, rows: Int = 11) -> HomePlan {
        var plan = HomePlan(cols: 13, rows: 11)
        func write(_ text: inout String, _ change: (inout [UInt8]) -> Void) { var bytes = Array(text.utf8); change(&bytes); text = String(decoding: bytes, as: UTF8.self) }
        let w = UInt8(ascii: "w"), d = UInt8(ascii: "d")
        write(&plan.along) { for c in 3..<16 { $0[5 * maxCols + c] = c == 6 || c == 7 ? d : w } }
        write(&plan.across) { for r in 6..<11 { $0[r * (maxCols - 1) + 9] = r < 8 ? d : w } }
        // Baldosas en el baño y damero en la cocina. Fuera de la casa se repite lo del borde, para cuando crezca.
        write(&plan.floor) { bytes in for r in 0..<maxRows { for c in 0..<maxCols { bytes[r * maxCols + c] = UInt8(ascii: r > 5 ? (c > 9 ? "c" : "a") : c > 10 ? "b" : "a") } } }
        write(&plan.paper) { bytes in for r in 0..<maxRows { for c in 0..<maxCols where r > 5 && c > 9 { bytes[r * maxCols + c] = UInt8(ascii: "b") } } }
        var list: [HomeItem] = []
        func put(_ kind: String, _ x: Int, _ z: Int, _ turn: Int = 0) { list.append(HomeItem(id: list.count + 1, kind: kind, x: x, z: z, turn: turn)) }
        func top(_ kind: String, _ host: String, _ spot: Int) { list.append(HomeItem(id: list.count + 1, kind: kind, host: list.first { $0.kind == host }!.id, spot: spot)) }
        put("bed_bear", -13, -18); put("nightstand", -7, -18); put("dresser", -4, -18); put("window_round", -7, -18); put("rug_small", -7, -14)
        put("plant_bloom", -13, -10); put("frame_print", -13, -11, 1); put("toy_plush", -9, -10); put("toy_yarn", -7, -12)
        put("tub_sunflower", 4, -18); put("toilet", 1, -18); put("basin", 10, -18); put("mirror_flower", 10, -18); put("bath_mat", 5, -14); put("window_square", 12, -14, 3); put("plant_leaf", 10, -11)
        put("fireplace", -13, -8); put("sofa_cloud", -13, -2, 1); put("rug_round", -9, -4); put("lamp_mushroom", -13, -5); put("pouf", -9, 1, 1); put("toy_ball", -4, 2); put("gramophone", -3, -8)
        put("sink", 1, -8); put("stove", 4, -8); put("counter", 7, -8); put("fridge", 10, -8); put("table_round", 8, -1); put("stool", 6, 0); put("bowl", 4, 2)
        put("toy_block_1", -4, -3); put("toy_block_2", -4, -1); put("frame_face", 12, -5, 3); list[list.count - 1].lift = -2
        top("lamp_table", "nightstand", 0); top("bread", "counter", 0); top("teapot", "counter", 1); top("vase", "fireplace", 0); top("photo", "fireplace", 1); top("books", "fireplace", 2)
        plan.items = list
        return cols == 13 && rows == 11 ? plan : plan.grown(cols: cols, rows: rows)
    }

    /// La misma casa, más ancha o más honda. Lo que estaba pegado a un muro sigue pegado a él y las paredes que llegaban al borde vuelven a llegar.
    public func grown(cols newCols: Int, rows newRows: Int) -> HomePlan {
        guard newCols >= cols, newRows >= rows else { return self }
        var out = self
        var floors = Array(floor.utf8), papers = Array(paper.utf8), sides = Array(across.utf8), backs = Array(along.utf8)
        let first = colRange.lowerBound, last = colRange.upperBound - 1, back = rows - 1, wide = (newCols - cols) / 2, n = HomePlan.maxCols
        for r in 0..<rows { for k in 1...max(1, wide) where wide > 0 {
            for (from, to) in [(first, first - k), (last, last + k)] {
                floors[r * n + to] = floors[r * n + from]; papers[r * n + to] = papers[r * n + from]
                if r + 1 < rows { let wall = backs[r * n + from]; backs[r * n + to] = wall == HomeWalls.door ? HomeWalls.none : wall }
            }
        } }
        for r in rows..<max(rows, newRows) { for c in (first - wide)...(last + wide) {
            floors[r * n + c] = floors[back * n + c]; papers[r * n + c] = papers[back * n + c]
            if c < last + wide { let wall = sides[back * (n - 1) + c]; sides[r * (n - 1) + c] = wall == HomeWalls.door ? HomeWalls.none : wall }
        } }
        out.floor = String(decoding: floors, as: UTF8.self); out.paper = String(decoding: papers, as: UTF8.self)
        out.across = String(decoding: sides, as: UTF8.self); out.along = String(decoding: backs, as: UTF8.self)
        out.cols = newCols; out.rows = newRows
        return out
    }

    /// Lleva con el muro lo que estaba pegado a él.
    func hugging(_ old: HomePlan, _ catalog: HomeCatalog) -> HomePlan {
        var out = self
        let was = old.area, now = area
        for i in out.items.indices {
            guard let info = catalog.item(out.items[i].kind), info.slot != .top, info.slot != .rug, info.slot != .toy else { continue }
            let q = rect(out.items[i], info)
            if q.z == was.z { out.items[i].z = now.z }
            if q.x == was.x { out.items[i].x = now.x } else if q.x + q.w == was.x + was.w { out.items[i].x = now.x + now.w - q.w }
        }
        // Un rincón raro puede no admitir el cambio: entonces cada cosa se queda donde estaba, salvo lo colgado.
        if out.problems(catalog).isEmpty { return out }
        for i in out.items.indices { if let info = catalog.item(out.items[i].kind), info.slot != .wall, info.slot != .window { out.items[i] = items[i] } }
        return out
    }
}

/// La casa de la partida: el plano, el nivel, el trastero y la obra que tenga en marcha.
public struct Dwelling: Codable, Equatable, Sendable {
    public struct Work: Codable, Equatable, Sendable {
        public var level: Int
        public var startedAt: Date
        public var endsAt: Date
    }
    public var plan: HomePlan
    public var level: Int
    /// Piezas guardadas en el trastero.
    public var stock: [String: Int]
    /// Suelos (`floor.x`) y papeles (`paper.x`) comprados.
    public var styles: [String]
    public var work: Work?
    /// Estrellas de cada estancia y sitios que hay, tal como quedaron al colocar la casa: se consultan a menudo.
    public var stars: [String: Int]
    public var roles: [String]
    public var charm: Int

    public func placed(_ kind: String) -> Int { plan.items.filter { $0.kind == kind }.count }
    public func owned(_ kind: String) -> Int { placed(kind) + (stock[kind] ?? 0) }
}

extension GameEngine {
    var homeRules: Balance.HomeRules { balance.home }

    static func freshDwelling(_ balance: Balance, _ catalog: Catalog, biome: String = "") -> Dwelling {
        var plan = HomePlan.start(in: biome, catalog.home)
        plan.items.removeAll { catalog.home.item($0.kind) == nil }
        var out = Dwelling(plan: plan, level: 1, stock: ["wardrobe": 1, "frame_face": 1, "plant_bloom": 1, "runner": 1, "stool": 1, "toy_block_3": 1], styles: coversUsed(plan, catalog.home).sorted(), work: nil, stars: [:], roles: [], charm: 0)
        if !catalog.home.items.isEmpty { out.review(catalog.home, balance.home) }
        return out
    }

    public func dwelling(of save: GameSave) -> Dwelling { save.home.dwelling ?? startHome }


    /// Lo que ayuda una estancia bien puesta: 1 sin estrellas.
    func roomBoost(_ room: String, _ save: GameSave) -> Double { 1 + homeRules.perStar * Double(dwelling(of: save).stars[room] ?? 0) }
    func roomRelief(_ room: String, _ save: GameSave) -> Double { 1 - homeRules.perStar * Double(dwelling(of: save).stars[room] ?? 0) }

    /// Sitios de la casa que solo existen si hay un mueble para ello.
    static let furnished: Set<String> = ["sofa", "stool", "fire", "radio", "window", "shelf", "mirror", "stove", "fridge"]
    func available(_ places: [String], in home: Dwelling) -> [String] { places.filter { !GameEngine.furnished.contains($0) || home.roles.contains($0) } }

    func owns(_ style: String, _ covers: [HomeCatalog.Cover], _ prefix: String, _ home: Dwelling) -> Bool {
        covers.first { $0.id == style }.map { $0.price == 0 || home.styles.contains(prefix + style) } ?? false
    }

    /// Qué falla en un plano nuevo y cuánto cuesta su obra.
    public func review(_ plan: HomePlan, for save: GameSave) -> (problems: [HomeProblem], cost: Int) {
        let home = dwelling(of: save), pieces = catalog.home
        var plan = plan; plan.shell = home.plan.shell
        let cost = max(0, plan.wallCount - home.plan.wallCount) * homeRules.wallPrice
        guard let level = homeRules.levels[safe: home.level - 1], plan.cols == home.plan.cols, plan.rows == home.plan.rows else { return ([HomeProblem(.broken)], 0) }
        var out = plan.problems(pieces)
        if out.first?.code == .broken { return (out, 0) }
        if plan.items.count > max(level.pieces, home.plan.items.count) { out.append(HomeProblem(.crowded, what: String(level.pieces))) }
        var used: [String: Int] = [:]
        for item in plan.items { used[item.kind, default: 0] += 1; if used[item.kind]! > home.owned(item.kind) { out.append(HomeProblem(.notOwned, item: item.id, what: item.kind)) } }
        for (text, covers, prefix) in [(plan.floor, pieces.floors, "floor."), (plan.paper, pieces.papers, "paper.")] {
            for letter in Set(text.utf8) { if let cover = covers[safe: Int(letter) - Int(UInt8(ascii: "a"))], !owns(cover.id, covers, prefix, home) { out.append(HomeProblem(.notOwned, what: prefix + cover.id)) } }
        }
        return (out, cost)
    }

    private func pay(_ cost: Int, _ save: inout GameSave, at now: Date, items: [String: Int], reason: String, source: String) throws {
        guard save.wallet.seeds >= cost else { throw GameError.insufficientSeeds(needed: cost, available: save.wallet.seeds) }
        save.wallet.seeds -= cost
        if cost != 0 || !items.isEmpty { ledger(&save, id: save.rng.nextUUID(), at: now, seeds: -cost, items: items, reason: reason, source: source) }
    }

    func applyHome(_ command: GameCommand, _ save: inout GameSave, at now: Date, _ events: inout [GameEvent]) throws {
        var home = dwelling(of: save)
        switch command {
        case let .arrangeHome(plan):
            let (problems, cost) = review(plan, for: save)
            if let first = problems.first { throw GameError.homeProblem(first.code.rawValue) }
            try pay(cost, &save, at: now, items: [:], reason: "walls", source: "home")
            var left: [String: Int] = home.stock
            for item in home.plan.items { left[item.kind, default: 0] += 1 }
            for item in plan.items { left[item.kind, default: 0] -= 1 }
            home.stock = left.filter { $0.value > 0 }
            let before = home.stars, was = home.plan
            home.plan = plan; home.plan.shell = was.shell
            home.review(catalog.home, homeRules)
            save.home.dwelling = home
            events.append(.homeArranged(cost: cost))
            if save.cozy != nil { arranged(was, &save, at: now, &events) }
            for room in cozy == nil ? homeRules.rooms : [] { let stars = home.stars[room.id] ?? 0; if stars > before[room.id] ?? 0, claim(&save, "home.\(room.id).\(stars)") { events.append(.roomStar(room: room.id, stars: stars)) } }
        case let .buyFurniture(kind):
            // Las piezas se compran en su tienda; aquí, solo suelos y papeles del taller.
            if let cozy = save.cozy { guard catalog.home.item(kind) == nil, cozy.places.contains("shop.workshop") else { throw GameError.notNeeded } }
            if let info = catalog.home.item(kind) {
                guard info.level != HomeCatalog.souvenir else { throw GameError.notNeeded }
                guard info.level <= home.level else { throw GameError.homeLevel(info.level) }
                try pay(info.price, &save, at: now, items: ["home." + kind: 1], reason: "buy", source: kind)
                home.stock[kind, default: 0] += 1
                events.append(.bought(itemID: "home." + kind, quantity: 1, cost: info.price))
            } else if let (prefix, cover) = style(kind) {
                guard cover.level <= home.level else { throw GameError.homeLevel(cover.level) }
                guard cover.price > 0, !home.styles.contains(prefix + cover.id) else { throw GameError.notNeeded }
                try pay(cover.price, &save, at: now, items: ["home." + kind: 1], reason: "buy", source: kind)
                home.styles.append(prefix + cover.id)
                events.append(.bought(itemID: "home." + kind, quantity: 1, cost: cover.price))
            } else { throw GameError.unknownItem(kind) }
            save.home.dwelling = home
        case let .sellFurniture(kind):
            guard let info = catalog.home.item(kind) else { throw GameError.unknownItem(kind) }
            // Un recuerdo no se vende: no habría manera de volver a tenerlo.
            guard info.level != HomeCatalog.souvenir else { throw GameError.notNeeded }
            guard let left = home.stock[kind], left > 0 else { throw GameError.notInInventory(kind) }
            home.stock[kind] = left > 1 ? left - 1 : nil
            save.home.dwelling = home
            let gain = Int(Double(info.price) * homeRules.sellShare)
            try pay(-gain, &save, at: now, items: ["home." + kind: -1], reason: "sell", source: kind)
            events.append(.sold(itemID: "home." + kind, gain: gain))
        case .growHome:
            if let cozy = save.cozy, !cozy.places.contains("shop.workshop") { throw GameError.notNeeded }
            guard home.work == nil, let next = homeRules.levels[safe: home.level] else { throw GameError.notNeeded }
            let worth = home.plan.worth(catalog.home, homeRules)
            guard worth.charm >= next.charm, worth.stars >= next.stars else { throw GameError.homeProblem("notYet") }
            for (key, amount) in next.materials.sorted(by: { $0.key < $1.key }) where (save.yard?.materials[key] ?? 0) < amount { throw GameError.notInInventory(key) }
            try pay(next.seeds, &save, at: now, items: [:], reason: "homeLevel", source: "home.\(home.level + 1)")
            for (key, amount) in next.materials { save.yard?.materials[key, default: 0] -= amount }
            home.work = Dwelling.Work(level: home.level + 1, startedAt: now, endsAt: now.addingTimeInterval(next.hours * 3600))
            save.home.dwelling = home
            events.append(.homeGrowing(level: home.level + 1))
        default: throw GameError.invalidValue
        }
        save.lastInteractionAt = now
    }

    private func style(_ id: String) -> (String, HomeCatalog.Cover)? {
        for (prefix, covers) in [("floor.", catalog.home.floors), ("paper.", catalog.home.papers)] where id.hasPrefix(prefix) { return covers.first { prefix + $0.id == id }.map { (prefix, $0) } }
        return nil
    }

    /// La obra termina sola cuando pasa su tiempo.
    func settleHome(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var home = save.home.dwelling, let work = home.work, t >= work.endsAt else { return false }
        home.work = nil
        home.level = work.level
        if let level = homeRules.levels[safe: work.level - 1] {
            let old = home.plan
            home.plan = old.grown(cols: level.cols, rows: level.rows)
            if let biome = old.shell { for kind in home.plan.settle(in: biome, catalog.home, from: old) { home.stock[kind, default: 0] += 1 } } else if home.plan != old { home.plan = home.plan.hugging(old, catalog.home) }
        }
        home.review(catalog.home, homeRules)
        save.home.dwelling = home
        journal(&save, at: work.endsAt, "homeLevel", ["level": String(home.level)])
        moment(&save, at: work.endsAt, "homeLevel", ["level": String(home.level)])
        ctx.events.append(.homeGrown(level: home.level))
        return true
    }
}

extension Dwelling {
    /// Vuelve a valorar la casa después de un cambio.
    mutating func review(_ catalog: HomeCatalog, _ rules: Balance.HomeRules) {
        let worth = plan.worth(catalog, rules)
        charm = worth.charm
        stars = Dictionary(uniqueKeysWithValues: worth.rooms.filter { $0.stars > 0 }.map { ($0.id, $0.stars) })
        roles = HomeSpace(plan, catalog).roles.sorted()
    }
}

extension Array {
    subscript(safe index: Int) -> Element? { indices.contains(index) ? self[index] : nil }
}

/// Lo que enseña el menú de la casa.
public struct HomeReport: Codable, Equatable, Sendable {
    public struct Next: Codable, Equatable, Sendable {
        public var level: Int
        public var seeds: Int
        public var charm: Int
        public var stars: Int
        public var materials: [String: Int]
        public var hours: Double
        public var cols: Int
        public var rows: Int
        public var pieces: Int
        /// Lo que se podrá comprar.
        public var unlocks: [String]
        public var ready: Bool
    }
    public var level: Int
    public var levels: Int
    public var charm: Int
    public var stars: Int
    public var rooms: [HomeRoom]
    public var pieces: Int
    public var maxPieces: Int
    public var next: Next?
    /// Obra en marcha: nivel al que lleva y segundos que faltan de cuántos.
    public var workLevel: Int?
    public var workLeft: Double?
    public var workTotal: Double?
    public var plan: HomePlan
    public var stock: [String: Int]
    public var styles: [String]
    public var wallPrice: Int
    public var sellShare: Double
    public var perStar: Double
}

extension GameEngine {
    public func homeReport(of save: GameSave, at now: Date) -> HomeReport? {
        guard !catalog.home.items.isEmpty else { return nil }
        let home = dwelling(of: save), worth = home.plan.worth(catalog.home, homeRules)
        let next = homeRules.levels[safe: home.level].map { rule in
            HomeReport.Next(level: home.level + 1, seeds: rule.seeds, charm: rule.charm, stars: rule.stars, materials: rule.materials, hours: rule.hours, cols: rule.cols, rows: rule.rows, pieces: rule.pieces,
                            unlocks: catalog.home.items.filter { $0.level == home.level + 1 }.map(\.id) + catalog.home.floors.filter { $0.level == home.level + 1 }.map { "floor." + $0.id } + catalog.home.papers.filter { $0.level == home.level + 1 }.map { "paper." + $0.id },
                            ready: home.work == nil && worth.charm >= rule.charm && worth.stars >= rule.stars && save.wallet.seeds >= rule.seeds && rule.materials.allSatisfy { (save.yard?.materials[$0.key] ?? 0) >= $0.value })
        }
        return HomeReport(level: home.level, levels: homeRules.levels.count, charm: worth.charm, stars: worth.stars, rooms: worth.rooms, pieces: home.plan.items.count,
                          maxPieces: homeRules.levels[safe: home.level - 1]?.pieces ?? 0, next: next, workLevel: home.work?.level, workLeft: home.work.map { max(0, $0.endsAt.timeIntervalSince(now)) },
                          workTotal: home.work.map { $0.endsAt.timeIntervalSince($0.startedAt) }, plan: home.plan, stock: home.stock, styles: home.styles, wallPrice: homeRules.wallPrice, sellShare: homeRules.sellShare, perStar: homeRules.perStar)
    }
}
