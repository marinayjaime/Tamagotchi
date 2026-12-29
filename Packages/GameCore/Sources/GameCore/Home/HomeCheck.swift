#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Mira si una pieza cabe donde está, sin repasar el resto de la casa.
struct HomeJudge {
    typealias Placed = (item: HomeItem, info: HomeCatalog.Item, rect: HomeRect)
    let plan: HomePlan, catalog: HomeCatalog, walls: HomeWalls, box: HomeRect, shell: HomeShell?
    var placed: [Placed] = []

    init?(_ plan: HomePlan, _ catalog: HomeCatalog) {
        self.plan = plan; self.catalog = catalog; walls = HomeWalls(plan); box = plan.area; shell = plan.painted
        for item in plan.items { guard let one = seat(item) else { return nil }; placed.append(one) }
    }
    func seat(_ item: HomeItem) -> Placed? {
        guard let info = catalog.item(item.kind), (0...3).contains(item.turn), abs(item.x) <= 60, abs(item.z) <= 60, abs(item.lift ?? 0) <= 20, (0...1).contains(item.level ?? 0) else { return nil }
        return (item, info, plan.rect(item, info))
    }
    /// Alguna pared pasa por en medio.
    func cut(_ q: HomeRect) -> Bool {
        for z in q.z..<(q.z + q.d) { for x in q.x..<(q.x + q.w) {
            let c = HomePlan.column(x), r = HomePlan.row(z)
            if x + 1 < q.x + q.w, HomePlan.column(x + 1) != c, walls.side(c, r) != HomeWalls.none { return true }
            if z + 1 < q.z + q.d, HomePlan.row(z + 1) != r, walls.back(c, r - 1) != HomeWalls.none { return true }
        } }
        return false
    }
    /// Lo que le impide estar ahí, contando con las piezas de `others`.
    func fault(_ a: Placed, among others: ArraySlice<Placed>) -> HomeProblem? {
        let item = a.item, info = a.info, q = a.rect
        if info.slot == .top {
            guard let host = placed.first(where: { $0.item.id == item.host }), let spots = host.info.tops, let spot = item.spot, spots.indices.contains(spot) else { return HomeProblem(.lost, item: item.id) }
            return others.first { $0.item.host == item.host && $0.item.spot == spot }.map { HomeProblem(.overlap, item: item.id, other: $0.item.id) }
        }
        let mural = info.slot == .wall || info.slot == .window
        if let shell { return fault(a, among: others, on: shell, mural) }
        guard q.x >= box.x, q.z >= box.z, q.x + q.w <= box.x + box.w, q.z + q.d <= box.z + box.d else { return HomeProblem(.outside, item: item.id) }
        if mural {
            let backed = item.turn == 0 ? q.z == box.z : item.turn == 1 ? q.x == box.x : item.turn == 3 ? q.x + q.w == box.x + box.w : false
            guard backed else { return HomeProblem(.noWall, item: item.id) }
            let up = Double(item.lift ?? 0) * 0.1, front = Double(q.z + q.d) * HomePlan.unit
            if info.y0 + up < 0.93 || info.y1 + up > (item.turn == 0 ? HomePlan.wallHeight : HomePlan.sideHeight(front)) - 0.02 { return HomeProblem(.tooHigh, item: item.id) }
            if item.turn == 0, cut(q) { return HomeProblem(.wall, item: item.id) }
        } else if cut(q) { return HomeProblem(.wall, item: item.id) }
        if info.slot == .floor || info.slot == .toy, q.touches(HomeRect(x: -3, z: 2, w: 6, d: 2)) { return HomeProblem(.doorstep, item: item.id) }
        for b in others where b.info.slot != .top && q.touches(b.rect) {
            let other = b.info.slot == .wall || b.info.slot == .window, rugs = (info.slot == .rug ? 1 : 0) + (b.info.slot == .rug ? 1 : 0)
            if rugs == 1 { continue }
            if mural || other {
                let lowA = info.y0 + Double(item.lift ?? 0) * 0.1, lowB = b.info.y0 + Double(b.item.lift ?? 0) * 0.1
                let highA = info.y1 + Double(item.lift ?? 0) * 0.1, highB = b.info.y1 + Double(b.item.lift ?? 0) * 0.1
                if lowA >= highB - 0.01 || lowB >= highA - 0.01 { continue }
            }
            return HomeProblem(.overlap, item: item.id, other: b.item.id)
        }
        return nil
    }
    /// Lo mismo, en la casa pintada.
    private func fault(_ a: Placed, among others: ArraySlice<Placed>, on shell: HomeShell, _ mural: Bool) -> HomeProblem? {
        let item = a.item, info = a.info, u = HomePlan.unit
        func hangs(_ b: Placed) -> Bool { b.info.slot == .wall || b.info.slot == .window }
        if mural {
            guard let cells = shell.cells(item.z, info) else { return HomeProblem(.noWall, item: item.id) }
            let from = Double(item.x) * u, to = from + Double(cells) * u, low = info.y0 + Double(item.lift ?? 0) * 0.1, high = info.y1 + Double(item.lift ?? 0) * 0.1
            guard item.turn == 0, from >= -0.01, to <= shell.length(item.z) + 0.01 else { return HomeProblem(.noWall, item: item.id) }
            for k in [0.12, 0.5, 0.88] { if let at = shell.spot(item.z, from + (to - from) * k), low < 0.3 || high > at.top + 0.08 { return HomeProblem(.tooHigh, item: item.id) } }
            for b in others where hangs(b) && b.item.z == item.z {
                let x = Double(b.item.x) * u, lowB = b.info.y0 + Double(b.item.lift ?? 0) * 0.1, highB = b.info.y1 + Double(b.item.lift ?? 0) * 0.1
                if from < x + Double(shell.cells(b.item.z, b.info) ?? b.info.w) * u - 0.01, x < to - 0.01, low < highB - 0.01, lowB < high - 0.01 { return HomeProblem(.overlap, item: item.id, other: b.item.id) }
            }
            return nil
        }
        let story = item.level ?? 0
        guard shell.holds(a.rect, story) else { return HomeProblem(.outside, item: item.id) }
        for b in others where b.info.slot != .top && !hangs(b) && (b.item.level ?? 0) == story && (info.slot == .rug) == (b.info.slot == .rug) && a.rect.touches(b.rect) { return HomeProblem(.overlap, item: item.id, other: b.item.id) }
        return nil
    }
}

extension HomePlan {
    /// Comprueba que el plano se puede construir y que en él se puede vivir. Sin problemas, devuelve la lista vacía.
    public func problems(_ catalog: HomeCatalog) -> [HomeProblem] {
        let n = HomePlan.maxCols * HomePlan.maxRows
        guard cols % 2 == 1, (7...HomePlan.maxCols).contains(cols), (6...HomePlan.maxRows).contains(rows), floor.utf8.count == n, paper.utf8.count == n,
              across.utf8.count == (HomePlan.maxCols - 1) * HomePlan.maxRows, along.utf8.count == HomePlan.maxCols * (HomePlan.maxRows - 1),
              across.utf8.allSatisfy(HomeWalls.kinds.contains), along.utf8.allSatisfy(HomeWalls.kinds.contains),
              Set(floor.utf8).allSatisfy({ catalog.floor($0) != nil }), Set(paper.utf8).allSatisfy({ catalog.paper($0) != nil }),
              Set(items.map(\.id)).count == items.count, items.count <= 400 else { return [HomeProblem(.broken)] }
        var out: [HomeProblem] = []
        guard let judge = HomeJudge(self, catalog) else { return [HomeProblem(.broken, item: items.first { catalog.item($0.kind) == nil || !(0...3).contains($0.turn) || abs($0.x) > 60 || abs($0.z) > 60 || abs($0.lift ?? 0) > 20 || !(0...1).contains($0.level ?? 0) }?.id)] }
        let placed = judge.placed
        for i in placed.indices { if let wrong = judge.fault(placed[i], among: placed[..<i]) { out.append(wrong) } }
        for role in catalog.bare ? [] : HomePlan.essentials where !placed.contains(where: { $0.info.uses.contains { $0.role == role } }) { out.append(HomeProblem(.missing, what: role)) }
        guard out.isEmpty else { return out }
        // Colocado en regla: falta saber si se llega a lo imprescindible.
        let space = HomeSpace(self, catalog)
        for role in catalog.bare ? [] : HomePlan.essentials where space.anchors[role] == nil {
            out.append(HomeProblem(.unreachable, item: space.blocked.first { $0.role == role }?.item, what: role))
        }
        if space.anchors["spawn"] == nil { out.append(HomeProblem(.unreachable, what: "spawn")) }
        return out
    }

    /// Dónde cabe una pieza nueva, lo más cerca posible de un punto (en metros). Prefiere sitios en los que todo se pueda seguir usando.
    /// `level`: en qué planta se busca; sin decirlo, abajo y, si no cabe, en el altillo.
    /// `turn`: hacia dónde miraba ya, para que no se dé la vuelta al buscarle hueco.
    public func spot(for kind: String, nearX x: Double, z: Double, _ catalog: HomeCatalog, level: Int? = nil, turn kept: Int? = nil) -> HomeItem? {
        guard let level else {
            let low = spot(for: kind, nearX: x, z: z, catalog, level: 0, turn: kept)
            return low == nil && (painted?.stories ?? 1) > 1 ? spot(for: kind, nearX: x, z: z, catalog, level: 1, turn: kept) : low
        }
        guard let info = catalog.item(kind), !problems(catalog).contains(where: { $0.code == .broken }), let judge = HomeJudge(self, catalog) else { return nil }
        let id = nextID, shell = painted, box = shell?.box(level) ?? area
        var tries: [(HomeItem, Double)] = []
        func add(_ item: HomeItem, _ bias: Double = 0) {
            let at = rect(item, info).center
            tries.append((item, (at.x - x) * (at.x - x) + (at.z - z) * (at.z - z) + bias))
        }
        switch info.slot {
        case .top:
            for host in items { guard let base = catalog.item(host.kind), let tops = base.tops, story(host) == level else { continue }
                for spot in tops.indices where !items.contains(where: { $0.host == host.id && $0.spot == spot }) {
                    let at = point(tops[spot], of: host, base)
                    tries.append((HomeItem(id: id, kind: kind, host: host.id, spot: spot), (at.x - x) * (at.x - x) + (at.z - z) * (at.z - z)))
                } }
        case .wall, .window:
            if let shell {
                for (wall, line) in shell.walls.enumerated() {
                    guard shell.story(of: wall) == level, let wide = shell.cells(wall, info), !line.isEmpty else { continue }
                    let cells = max(0, Int((shell.length(wall) / HomePlan.unit).rounded(.down)) - wide)
                    for i in 0...cells { for lift in -8...14 {
                        let item = HomeItem(id: id, kind: kind, x: i, z: wall, turn: 0, lift: lift == 0 ? nil : lift)
                        guard let at = shell.hung(item, info) else { continue }
                        // Mejor a la altura de los ojos y donde se mira.
                        let middle = (info.y0 + info.y1) / 2 + Double(lift) * 0.1, eye = min(1.55, at.top * 0.55)
                        // Un cristal pintado no se tapa si queda pared.
                        let from = Double(i) * HomePlan.unit, rise = Double(lift) * 0.1, glass = shell.onGlass(wall, from: from, to: from + Double(wide) * HomePlan.unit, low: info.y0 + rise, high: info.y1 + rise)
                        tries.append((item, ((at.x - x) * (at.x - x) + (at.z - z) * (at.z - z)) * 0.05 + (middle - eye) * (middle - eye) * 4 + glass * 6))
                    } }
                }
                break
            }
            for (n, lift) in [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6].enumerated() {
                let up = lift == 0 ? nil : lift, bias = Double(n) * 0.25
                for i in box.x...max(box.x, box.x + box.w - info.w) { add(HomeItem(id: id, kind: kind, x: i, z: box.z, turn: 0, lift: up), bias) }
                for j in box.z...max(box.z, box.z + box.d - info.w) {
                    add(HomeItem(id: id, kind: kind, x: box.x, z: j, turn: 1, lift: up), bias + 0.6)
                    add(HomeItem(id: id, kind: kind, x: box.x + box.w - info.d, z: j, turn: 3, lift: up), bias + 0.6)
                }
            }
        case .floor, .rug, .toy:
            // Donde los muebles se ven por sus cuatro caras, entran de frente.
            var bias = shell?.snug == true ? [12, 18, 12, 0] : [0, 0.5, 2, 0.5]
            if let kept { bias = bias.map { $0 + 6 }; bias[((kept % 4) + 4) % 4] = 0 }
            for turn in 0..<(info.slot == .toy ? 1 : 4) {
                let w = turn % 2 == 0 ? info.w : info.d, d = turn % 2 == 0 ? info.d : info.w
                guard w <= box.w, d <= box.d else { continue }
                for i in box.x...(box.x + box.w - w) { for j in box.z...(box.z + box.d - d) { add(HomeItem(id: id, kind: kind, x: i, z: j, turn: turn, level: level == 0 ? nil : level), info.slot == .toy ? 0 : bias[turn]) } }
            }
        }
        // En una casa por amueblar nada es imprescindible, pero lo que se pone tiene que poder usarse y no estorbar a lo demás.
        let painting = shell != nil, stuck = painting ? Set(HomeSpace(self, catalog, spots: false).blocked.map(\.item)) : []
        func usable(_ plan: HomePlan, _ item: HomeItem) -> Bool {
            HomeSpace(plan, catalog, spots: false).blocked.allSatisfy { stuck.contains($0.item) }
        }
        var plan = self, spare: HomeItem?, checked = 0, skipped = 0
        plan.items.append(HomeItem(id: id, kind: kind))
        for (item, _) in tries.sorted(by: { $0.1 < $1.1 }) {
            if let one = judge.seat(item), judge.fault(one, among: judge.placed[...]) != nil { continue }
            // Si alrededor de donde se pide taparía lo demás, se va mirando más lejos a saltos.
            if checked > 12, skipped < 6 { skipped += 1; continue }
            skipped = 0
            plan.items[plan.items.count - 1] = item
            let wrong = plan.problems(catalog)
            if wrong.isEmpty, !painting || usable(plan, item) { return item }
            // Lo que ya estaba mal antes de ponerla no es culpa suya.
            if !wrong.contains(where: { $0.item == id && $0.code != .unreachable }) {
                if spare == nil { spare = item }
                checked += 1
                if checked > 48 { break }
            }
        }
        return spare
    }

    /// Tramos de pared levantados (los pasos no cuentan).
    public var wallCount: Int { (Array(across.utf8) + Array(along.utf8)).reduce(0) { $0 + ($1 == HomeWalls.none || $1 == HomeWalls.door ? 0 : 1) } }
}

/// Una estancia valorada.
public struct HomeRoom: Codable, Equatable, Sendable {
    public var id: String
    public var stars: Int
    public var charm: Double
    /// Encanto con el que llega la siguiente estrella.
    public var next: Double?
    /// Con cuántas estancias comparte sitio.
    public var shared: Int
}

/// Qué tal está la casa.
public struct HomeWorth: Codable, Equatable, Sendable {
    public var charm: Int
    public var rooms: [HomeRoom]
    public var stars: Int { rooms.reduce(0) { $0 + $1.stars } }
}

extension HomePlan {
    /// Baldosas agrupadas por estancias: las separan paredes, barandillas y pasos.
    func rooms() -> [Int] {
        let walls = HomeWalls(self), cols = HomePlan.maxCols
        var out = [Int](repeating: -1, count: cols * HomePlan.maxRows), next = 0
        for r0 in 0..<rows { for c0 in colRange where out[r0 * cols + c0] < 0 {
            var queue = [(c0, r0)]
            out[r0 * cols + c0] = next
            while let (c, r) = queue.popLast() {
                func go(_ nc: Int, _ nr: Int, _ wall: UInt8) { if wall == HomeWalls.none, out[nr * cols + nc] < 0 { out[nr * cols + nc] = next; queue.append((nc, nr)) } }
                if c + 1 < colRange.upperBound { go(c + 1, r, walls.side(c, r)) }
                if c > colRange.lowerBound { go(c - 1, r, walls.side(c - 1, r)) }
                if r + 1 < rows { go(c, r + 1, walls.back(c, r)) }
                if r > 0 { go(c, r - 1, walls.back(c, r - 1)) }
            }
            next += 1
        } }
        return out
    }

    /// Encanto total y estrellas de cada estancia. Repetir la misma pieza cuenta cada vez menos.
    public func worth(_ catalog: HomeCatalog, _ rules: Balance.HomeRules) -> HomeWorth {
        let map = rooms()
        var copies: [String: Int] = [:], total = 0.0
        struct Lot { var kind: HomeCatalog.Item; var room: Int; var charm: Double }
        var lots: [Lot] = []
        for item in items {
            guard let info = catalog.item(item.kind) else { continue }
            copies[item.kind, default: 0] += 1
            let charm = Double(info.charm) / Double(copies[item.kind]!)
            total += charm
            let host = item.host.flatMap { self.item($0) }, spot = host ?? item
            let q = host.flatMap { h in catalog.item(h.kind).map { rect(h, $0) } } ?? rect(spot, info)
            let c = max(0, min(HomePlan.maxCols - 1, HomePlan.column(q.x + q.w / 2))), r = max(0, min(HomePlan.maxRows - 1, HomePlan.row(q.z + q.d / 2)))
            lots.append(Lot(kind: info, room: map[r * HomePlan.maxCols + c], charm: charm))
        }
        let themes = Set(rules.rooms.map(\.cat))
        func fits(_ rule: Balance.HomeRules.Room, _ room: Int) -> Bool {
            let own = lots.filter { $0.room == room }
            return own.filter { $0.kind.cat == rule.cat }.count >= rule.least && (rule.roles.isEmpty || own.contains { lot in lot.kind.uses.contains { rule.roles.contains($0.role) } })
        }
        let hosts = Dictionary(uniqueKeysWithValues: Set(lots.map(\.room)).filter { $0 >= 0 }.map { room in (room, rules.rooms.filter { fits($0, room) }.map(\.id)) })
        return HomeWorth(charm: Int(total.rounded()), rooms: rules.rooms.map { rule in
            var best = HomeRoom(id: rule.id, stars: 0, charm: 0, next: rules.starCharm.first, shared: 0)
            for (room, kinds) in hosts where kinds.contains(rule.id) {
                var charm = 0.0
                for lot in lots where lot.room == room { charm += lot.kind.cat == rule.cat ? lot.charm : themes.contains(lot.kind.cat) ? 0 : lot.charm * rules.guestShare }
                charm *= max(0.3, 1 - rules.sharedLoss * Double(kinds.count - 1))
                if charm > best.charm {
                    let stars = rules.starCharm.filter { charm >= $0 }.count
                    best = HomeRoom(id: rule.id, stars: stars, charm: (charm * 10).rounded() / 10, next: stars < 5 ? rules.starCharm[stars] : nil, shared: kinds.count - 1)
                }
            }
            return best
        })
    }
}
