#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Levanta la casa de un vecino. Con los mismos datos sale siempre la misma, y la de un nivel más es la de antes con cosas nuevas: así se la ve cambiar.
struct VillageHouse {
    /// Reparto de una casa pequeña de 13 × 11: qué zona ocupa cada cosa (columnas y filas) y qué paredes hay.
    private struct Layout {
        var zones: [String: HomeRect]
        /// Tramos (columna, fila) a la derecha de la baldosa y detrás de ella.
        var across: [(ClosedRange<Int>, Int, Character)]
        var along: [(ClosedRange<Int>, Int, Character)]
    }
    private static func zone(_ c: ClosedRange<Int>, _ r: ClosedRange<Int>) -> HomeRect { HomeRect(x: c.lowerBound, z: r.lowerBound, w: c.count, d: r.count) }
    private static let layouts: [Layout] = [
        // Dormitorio y baño al fondo; salón y cocina delante.
        Layout(zones: ["sleep": zone(3...9, 6...10), "bath": zone(10...15, 6...10), "living": zone(3...9, 0...5), "kitchen": zone(10...15, 0...5)],
               across: [(6...7, 9, "d"), (8...10, 9, "w")], along: [(3...5, 5, "w"), (6...7, 5, "d"), (8...12, 5, "w"), (13...14, 5, "d"), (15...15, 5, "w")]),
        // Cocina al fondo, con la mesa cerca, y el dormitorio tras una celosía.
        Layout(zones: ["kitchen": zone(3...9, 6...10), "bath": zone(11...15, 5...10), "sleep": zone(11...15, 0...4), "living": zone(3...10, 0...5)],
               across: [(5...6, 10, "d"), (7...10, 10, "w"), (0...0, 10, "."), (1...2, 10, "d"), (3...4, 10, "g")], along: [(11...15, 4, "w")]),
        // Tres cuartos al fondo y todo lo demás abierto.
        Layout(zones: ["sleep": zone(3...7, 6...10), "bath": zone(8...11, 6...10), "study": zone(12...15, 6...10), "living": zone(3...9, 0...5), "kitchen": zone(10...15, 0...5)],
               across: [(6...10, 7, "w"), (6...10, 11, "w")], along: [(3...4, 5, "w"), (5...6, 5, "d"), (7...8, 5, "w"), (9...10, 5, "d"), (11...12, 5, "w"), (13...14, 5, "d"), (15...15, 5, "w")]),
        // Un ala entera para dormir y bañarse; al otro lado, salón y cocina seguidos.
        Layout(zones: ["bath": zone(3...7, 6...10), "sleep": zone(3...7, 0...5), "kitchen": zone(8...15, 6...10), "living": zone(8...15, 0...5)],
               across: [(1...2, 7, "d"), (3...5, 7, "w"), (6...7, 7, "d"), (8...10, 7, "w"), (0...0, 7, "r")], along: [(3...7, 5, "w"), (8...10, 5, "r"), (11...12, 5, "d"), (13...15, 5, "r")]),
    ]

    private let catalog: HomeCatalog, rules: Balance.HomeRules, who: Balance.VillageRules.Neighbour
    private var rng: SeededRNG
    private var plan = HomePlan(cols: 13, rows: 11)
    private var zones: [String: HomeRect] = [:]
    private var judge: HomeJudge!
    private var dreams: [String: Int] = [:]

    static func plan(for who: Balance.VillageRules.Neighbour, level: Int, chapters: Int, _ catalog: HomeCatalog, _ rules: Balance.HomeRules) -> HomePlan {
        var build = VillageHouse(who, catalog, rules)
        build.raise()
        for next in stride(from: 2, through: max(1, level), by: 1) { build.grow(to: next) }
        // El hueco de su proyecto está guardado desde antes: hasta que se cierra el capítulo, se ve vacío.
        for kind in who.dream.prefix(chapters) where build.dreams[kind] == nil { build.dream(kind) }
        let waiting = Set(who.dream.dropFirst(chapters).compactMap { build.dreams[$0] })
        build.plan.items.removeAll { waiting.contains($0.id) || $0.host.map(waiting.contains) ?? false }
        return build.plan
    }

    private init(_ who: Balance.VillageRules.Neighbour, _ catalog: HomeCatalog, _ rules: Balance.HomeRules) {
        self.who = who; self.catalog = catalog; self.rules = rules
        rng = SeededRNG(seed: UInt64(who.seed)).derived("house")
    }

    /// Nivel uno: paredes, suelos y lo imprescindible.
    private mutating func raise() {
        let layout = VillageHouse.layouts[who.seed / 37 % VillageHouse.layouts.count], flip = who.seed / 37 % 8 >= 4
        func col(_ c: Int) -> Int { flip ? 18 - c : c }
        var across = Array(plan.across.utf8), along = Array(plan.along.utf8), floors = Array(plan.floor.utf8), papers = Array(plan.paper.utf8)
        for (rows, c, kind) in layout.across { for r in rows { across[r * (HomePlan.maxCols - 1) + (flip ? 17 - c : c)] = kind.asciiValue! } }
        for (cols, r, kind) in layout.along { for c in cols { along[r * HomePlan.maxCols + col(c)] = kind.asciiValue! } }
        for (cat, q) in layout.zones { zones[cat] = HomeRect(x: flip ? 18 - (q.x + q.w - 1) : q.x, z: q.z, w: q.w, d: q.d) }
        func letter(_ covers: [HomeCatalog.Cover], _ id: String?) -> UInt8 { HomeCatalog.letter(covers.firstIndex { $0.id == id } ?? 0) }
        let main = (letter(catalog.floors, who.floors.first), letter(catalog.papers, who.papers.first)), second = (letter(catalog.floors, who.floors.last), letter(catalog.papers, who.papers.last))
        // Fuera de la casa se repite lo del borde, para cuando crezca.
        for r in 0..<HomePlan.maxRows { for c in 0..<HomePlan.maxCols {
            let cc = max(3, min(15, c)), rr = min(10, r), wet = ["bath", "kitchen"].contains { zones[$0].map { cc >= $0.x && cc < $0.x + $0.w && rr >= $0.z && rr < $0.z + $0.d } ?? false }
            floors[r * HomePlan.maxCols + c] = wet ? second.0 : main.0; papers[r * HomePlan.maxCols + c] = wet ? second.1 : main.1
        } }
        plan.across = String(decoding: across, as: UTF8.self); plan.along = String(decoding: along, as: UTF8.self)
        plan.floor = String(decoding: floors, as: UTF8.self); plan.paper = String(decoding: papers, as: UTF8.self)
        judge = HomeJudge(plan, catalog)
        for (n, kind) in ["bed_bear", "tub_sunflower", "toilet", "table_round", "bowl", "basin", "stove", "sink", "fridge", "counter", "stool", "sofa_cloud", "fireplace", "wardrobe", "nightstand", "window_round", "window_square",
                     "lamp_mushroom", "rug_round", "bath_mat", "plant_bloom", "frame_print", "lamp_table", "teapot", "vase", "toy_ball"].enumerated() { add(kind, patience: n < 5 ? 200 : 14) }
    }

    /// Una obra: más sitio y unas cuantas cosas a su gusto.
    private mutating func grow(to level: Int) {
        guard let rule = rules.levels[safe: level - 1] else { return }
        let old = plan
        plan = old.grown(cols: rule.cols, rows: rule.rows).hugging(old, catalog)
        judge = HomeJudge(plan, catalog)
        // Lo mejor de lo que ya tiene, en el mismo sitio.
        for (was, now) in [("bed_bear", "bed_cloud"), ("bed_cloud", "bed_nest"), ("tub_sunflower", "tub_barrel"), ("stool", "chair"), ("nightstand", "dresser")] where catalog.item(now)?.level == level {
            guard let i = plan.items.firstIndex(where: { $0.kind == was }), rng.chance(0.7) else { continue }
            var next = plan
            next.items[i].kind = now
            if next.problems(catalog).isEmpty { plan = next; judge = HomeJudge(plan, catalog) }
        }
        for kind in who.dream where dreams[kind] == nil { dream(kind) }
        var pool = catalog.items.filter { item in
            item.level <= level && item.price <= 260 + level * 240 && item.season == nil && !who.dream.contains(item.id) && !["bed_bear", "bed_cloud", "bed_nest", "bed_canopy", "tent", "tub_sunflower", "tub_barrel", "toilet", "bowl"].contains(item.id)
                && plan.items.filter { $0.kind == item.id }.count < (item.level == 1 && item.slot != .floor || item.cat == "plants" || item.id == "chair" ? 2 : 1)
        }
        for _ in 0..<(5 + level / 4) where plan.items.count < rule.pieces - 6 && !pool.isEmpty {
            let weights = pool.map { (who.cats.contains($0.cat) ? 3.0 : 1) * ($0.level == level ? 2.5 : 1) }
            var roll = rng.nextDouble() * weights.reduce(0, +), pick = pool.count - 1
            for (i, w) in weights.enumerated() { roll -= w; if roll < 0 { pick = i; break } }
            add(pool.remove(at: pick).id)
        }
    }

    private mutating func dream(_ kind: String) {
        let id = plan.nextID
        add(kind, patience: 120)
        if plan.items.last?.id == id { dreams[kind] = id }
    }

    /// La zona que le toca, con lo que la casa ha crecido.
    private func room(_ cat: String) -> HomeRect {
        let first = plan.firstCol, last = first + plan.cols - 1
        var name = cat
        if zones[name] == nil { name = ["study": "living", "play": rng.state % 2 == 0 ? "living" : "sleep", "plants": "living", "small": "living", "wall": "living", "rugs": "living"][cat] ?? "living" }
        var q = zones[name] ?? HomeRect(x: first, z: 0, w: plan.cols, d: plan.rows)
        if q.x == 3 { q.w += 3 - first; q.x = first }
        if q.x + q.w - 1 == 15 { q.w = last - q.x + 1 }
        if q.z + q.d - 1 == 10 { q.d = plan.rows - q.z }
        return HomeRect(x: 2 * q.x - 19, z: 4 - 2 * (q.z + q.d), w: 2 * q.w, d: 2 * q.d)
    }

    /// Busca sitio a una pieza: en su zona, contra una pared si es de las que van contra ella, y sin cerrar el paso a nada.
    private mutating func add(_ kind: String, patience: Int = 14) {
        guard let info = catalog.item(kind) else { return }
        let id = plan.nextID, box = plan.area
        var tries: [(HomeItem, Double)] = []
        let mates = ["stool": "table_round", "chair": "table_round", "bench": "table_long", "nightstand": "bed", "coffee_table": "sofa", "bath_mat": "tub", "bowl": "sink"]
        let mate = mates[kind].flatMap { name in plan.items.first { $0.kind.hasPrefix(name) } }.flatMap { host in catalog.item(host.kind).map { plan.rect(host, $0).center } }
        let scatter = ["rugs", "plants", "wall", "small", "play"], rooms = zones.keys.sorted()
        // Lo de baño va al baño aunque sea alfombra o cuelgue de la pared.
        let cat = ["bath_mat", "towels", "paper_roll", "shelf_bath", "mirror_flower"].contains(kind) ? "bath" : ["pans", "shelf_spice"].contains(kind) ? "kitchen" : scatter.contains(info.cat) ? rng.pick(rooms.filter { $0 != "bath" }) ?? "living" : info.cat
        let area = room(cat), aim = area.center, loose = ["table_round", "table_long", "coffee_table", "pouf", "island", "stool", "chair", "bench", "drums", "train", "trampoline", "ball_pit", "bowl"].contains(kind)
        func score(_ q: HomeRect, _ turn: Int) -> Double {
            let at = q.center, goal = mate ?? (x: aim.x, z: aim.z)
            var out = hypot(at.x - goal.x, at.z - goal.z) * (mate == nil ? 0.35 : 2)
            if !(q.x >= area.x && q.z >= area.z && q.x + q.w <= area.x + area.w && q.z + q.d <= area.z + area.d) { out += 5 }
            if info.slot == .floor, !loose { out += backed(q, turn) ? 0 : 4; if turn != 0 { out += 0.5 } }
            return out
        }
        switch info.slot {
        case .top:
            for host in plan.items { guard let base = catalog.item(host.kind), let tops = base.tops else { continue }
                for spot in tops.indices { tries.append((HomeItem(id: id, kind: kind, host: host.id, spot: spot), rng.nextDouble())) } }
        case .wall, .window:
            for lift in [0, -2, 2, -4] {
                let up = lift == 0 ? nil : lift, extra = Double(abs(lift)) * 0.4
                for x in box.x...max(box.x, box.x + box.w - info.w) { let item = HomeItem(id: id, kind: kind, x: x, z: box.z, turn: 0, lift: up); tries.append((item, score(plan.rect(item, info), 0) + extra + rng.nextDouble() * 1.2)) }
                for z in box.z...max(box.z, box.z + box.d - info.w) { for turn in [1, 3] {
                    let item = HomeItem(id: id, kind: kind, x: turn == 1 ? box.x : box.x + box.w - info.d, z: z, turn: turn, lift: up)
                    tries.append((item, score(plan.rect(item, info), turn) + extra + 0.8 + rng.nextDouble() * 1.2))
                } }
            }
        case .floor, .rug, .toy:
            for turn in info.slot == .floor ? [0, 1, 3] : [0] {
                let w = turn % 2 == 0 ? info.w : info.d, d = turn % 2 == 0 ? info.d : info.w
                guard w <= box.w, d <= box.d else { continue }
                for x in box.x...(box.x + box.w - w) { for z in box.z...(box.z + box.d - d) {
                    tries.append((HomeItem(id: id, kind: kind, x: x, z: z, turn: turn), score(HomeRect(x: x, z: z, w: w, d: d), turn) + rng.nextDouble() * 0.9))
                } }
            }
        }
        var checked = 0, failed: [HomeItem] = []
        for (item, _) in tries.sorted(by: { $0.1 < $1.1 }) {
            guard let one = judge.seat(item), judge.fault(one, among: judge.placed[...]) == nil else { continue }
            // Al lado de donde ya ha estorbado, estorbará igual.
            if failed.contains(where: { $0.turn == item.turn && abs($0.x - item.x) < 2 && abs($0.z - item.z) < 2 }) { continue }
            var next = plan
            next.items.append(item)
            // Solo lo que ocupa suelo puede cerrar el paso; mientras falte algo imprescindible se mira que lo puesto siga a mano.
            if info.slot == .floor {
                let space = HomeSpace(next, catalog, spots: false), here = Set(next.items.compactMap { catalog.item($0.kind) }.flatMap { $0.uses.map(\.role) })
                if HomePlan.essentials.contains(where: { here.contains($0) && space.anchors[$0] == nil }) || space.blocked.contains(where: { $0.item == id }) {
                    checked += 1
                    failed.append(item)
                    if checked > patience { return }
                    continue
                }
            }
            plan = next
            judge.placed.append(one)
            return
        }
    }

    /// Tiene una pared detrás.
    private func backed(_ q: HomeRect, _ turn: Int) -> Bool {
        let box = judge.box
        func solid(_ w: UInt8) -> Bool { w == UInt8(ascii: "w") || w == UInt8(ascii: "g") || w == UInt8(ascii: "r") }
        switch turn {
        case 0: return q.z == box.z || (q.z % 2 == 0 && (q.x..<(q.x + q.w)).allSatisfy { solid(judge.walls.back(HomePlan.column($0), HomePlan.row(q.z))) })
        case 1: return q.x == box.x || (abs(q.x) % 2 == 1 && (q.z..<(q.z + q.d)).allSatisfy { solid(judge.walls.side(HomePlan.column(q.x) - 1, HomePlan.row($0))) })
        case 3: let end = q.x + q.w; return end == box.x + box.w || (abs(end) % 2 == 1 && (q.z..<(q.z + q.d)).allSatisfy { solid(judge.walls.side(HomePlan.column(end) - 1, HomePlan.row($0))) })
        default: return false
        }
    }
}

/// La última casa levantada de cada vecino: se pide varias veces por viaje y levantarla cuesta.
final class VillageCache: @unchecked Sendable {
    static let shared = VillageCache()
    private let gate = GameLock()
    private var store: [String: (key: String, plan: HomePlan)] = [:]
    func plan(_ who: String, _ key: String, _ build: () -> HomePlan) -> HomePlan {
        gate.lock()
        let hit = store[who]
        gate.unlock()
        if let hit, hit.key == key { return hit.plan }
        let plan = build()
        gate.lock()
        store[who] = (key, plan)
        gate.unlock()
        return plan
    }
}
