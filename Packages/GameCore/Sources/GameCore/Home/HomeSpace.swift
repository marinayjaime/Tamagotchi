#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Distancia de cada celda libre al obstáculo o borde más cercano: transformada en dos pasadas (vecinos rectos y diagonales).
public enum Clearance {
    public static func field(free: [Bool], cols: Int, rows: Int, cell: Float) -> [Float] {
        let far: Float = 1e6, diagonal = cell * 1.41421356
        var d = free.map { $0 ? far : 0 }
        func at(_ c: Int, _ r: Int) -> Float { c < 0 || r < 0 || c >= cols || r >= rows ? 0 : d[r * cols + c] }
        for r in 0..<rows { for c in 0..<cols where d[r * cols + c] > 0 {
            d[r * cols + c] = min(at(c - 1, r) + cell, at(c, r - 1) + cell, at(c - 1, r - 1) + diagonal, at(c + 1, r - 1) + diagonal)
        } }
        for r in stride(from: rows - 1, through: 0, by: -1) { for c in stride(from: cols - 1, through: 0, by: -1) where d[r * cols + c] > 0 {
            d[r * cols + c] = min(d[r * cols + c], at(c + 1, r) + cell, at(c, r + 1) + cell, at(c + 1, r + 1) + diagonal, at(c - 1, r + 1) + diagonal)
        } }
        return d
    }
}

/// Lo que se deduce de un plano: dónde se pisa, desde dónde se usa cada pieza y dónde queda sitio para jugar.
public struct HomeSpace: Sendable {
    public struct Point: Equatable, Sendable, Codable {
        public var x: Double, y: Double, z: Double
        public init(_ x: Double, _ y: Double, _ z: Double) { self.x = x; self.y = y; self.z = z }
        func distance(_ o: Point) -> Double { ((x - o.x) * (x - o.x) + (z - o.z) * (z - o.z)).squareRoot() }
    }
    /// Cuadrícula de 10 cm que cubre la casa más grande y el umbral del jardín.
    public static let cell = 0.1, x0 = -11.0, z0 = -16.2, cols = 220, rows = 183
    /// Lo que ocupa la criatura más ancha.
    public static let body: Float = 0.4

    public let plan: HomePlan
    /// Si no es una casa con muebles, sino un sitio pintado.
    public let room: PaintedRoom?
    public let free: [Bool]
    /// Se llega desde el jardín.
    public let reached: [Bool]
    /// Sitios por nombre, como las anclas del escenario: `sofa`, `sofa_look`, `sofa_seat`; los repetidos, `sofa~2`.
    public private(set) var anchors: [String: Point] = [:]
    /// Pieza y uso a los que no se llega.
    public private(set) var blocked: [(item: Int, role: String)] = []
    private let clearance: [Float]
    /// El altillo, si lo hay: a qué altura está y dónde se cabe en él.
    private struct Loft: Sendable { let rise: Double, reached: [Bool] }
    private let loft: Loft?
    /// Altura del altillo.
    public var rise: Double? { loft?.rise }

    static func center(_ i: Int) -> Point { Point(x0 + (Double(i % cols) + 0.5) * cell, 0, z0 + (Double(i / cols) + 0.5) * cell) }
    public static func index(_ x: Double, _ z: Double) -> Int? {
        let c = Int(((x - x0) / cell).rounded(.down)), r = Int(((z - z0) / cell).rounded(.down))
        return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : nil
    }

    /// Con `spots` a falso no busca los huecos para estar y jugar, que es lo que más tarda: basta para saber si se llega a todo.
    public init(_ plan: HomePlan, _ catalog: HomeCatalog, spots: Bool = true) {
        self.plan = plan; room = nil
        let n = HomeSpace.cols * HomeSpace.rows, walls = HomeWalls(plan), area = plan.area
        var free = [Bool](repeating: false, count: n)
        /// Marca un rectángulo en metros.
        func fill(_ x: Double, _ z: Double, _ w: Double, _ d: Double, _ value: Bool) { mark(&free, x, z, w, d, value) }
        func mark(_ free: inout [Bool], _ x: Double, _ z: Double, _ w: Double, _ d: Double, _ value: Bool) {
            let c0 = max(0, Int(((x - HomeSpace.x0) / HomeSpace.cell).rounded())), c1 = min(HomeSpace.cols, Int(((x + w - HomeSpace.x0) / HomeSpace.cell).rounded()))
            let r0 = max(0, Int(((z - HomeSpace.z0) / HomeSpace.cell).rounded())), r1 = min(HomeSpace.rows, Int(((z + d - HomeSpace.z0) / HomeSpace.cell).rounded()))
            guard c0 < c1, r0 < r1 else { return }
            for r in r0..<r1 { for c in c0..<c1 { free[r * HomeSpace.cols + c] = value } }
        }
        let u = HomePlan.unit
        let drawn = plan.shell.flatMap { ShellCache.shared.floor($0, plan.cols, plan.rows) }
        if let drawn { free = drawn } else { fill(Double(area.x) * u, Double(area.z) * u, Double(area.w) * u, Double(area.d) * u, true) }
        // Barandilla del jardín, con su paso.
        if drawn == nil { fill(Double(area.x) * u, 1.1, Double(area.w) * u, 0.1, false) } else { fill(-0.8, 0.5, 1.6, 0.7, true) }
        fill(-0.8, 1.1, 1.6, 1.0, true)
        // Las paredes medianeras quitan 10 cm por cada lado y otros tantos en los extremos.
        for r in 0..<plan.rows { for c in plan.colRange {
            if c + 1 < plan.colRange.upperBound { let k = walls.side(c, r); if k != HomeWalls.none, k != HomeWalls.door { fill(Double(2 * c - 17) * u - 0.1, Double(2 - 2 * r) * u - 0.1, 0.2, 2 * u + 0.2, false) } }
            if r + 1 < plan.rows { let k = walls.back(c, r); if k != HomeWalls.none, k != HomeWalls.door { fill(Double(2 * c - 19) * u - 0.1, Double(2 - 2 * r) * u - 0.1, 2 * u + 0.2, 0.2, false) } }
        } }
        var above = plan.shell.flatMap { ShellCache.shared.floor($0, plan.cols, plan.rows, 1) }
        for item in plan.items { if let info = catalog.item(item.kind), info.slot == .floor {
            let q = plan.rect(item, info)
            if item.level == 1, above != nil { mark(&above!, Double(q.x) * u, Double(q.z) * u, Double(q.w) * u, Double(q.d) * u, false) } else { fill(Double(q.x) * u, Double(q.z) * u, Double(q.w) * u, Double(q.d) * u, false) }
        } }
        loft = above.map { free in Loft(rise: plan.painted?.rise(1) ?? 0, reached: Clearance.field(free: free, cols: HomeSpace.cols, rows: HomeSpace.rows, cell: Float(HomeSpace.cell)).map { $0 >= HomeSpace.body }) }
        self.free = free
        clearance = Clearance.field(free: free, cols: HomeSpace.cols, rows: HomeSpace.rows, cell: Float(HomeSpace.cell))
        // En la casa pintada nadie anda: basta con que quepa donde se pone.
        reached = drawn == nil ? HomeSpace.flood(clearance, from: Point(0.05, 0, 1.35)) : clearance.map { $0 >= HomeSpace.body }
        place(catalog)
        if spots { openSpots(catalog) }
        if spots, catalog.bare { settleForLess() }
    }

    /// Una tienda o la casa de un vecino: cada cual en el sitio fijo que marca su lámina, sin tapar lo que se vende.
    public init(_ room: PaintedRoom, _ catalog: HomeCatalog) {
        plan = HomePlan(cols: HomePlan.maxCols, rows: HomePlan.maxRows); self.room = room; loft = nil
        let wares = room.wares ?? []
        func covers(_ ware: PaintedRoom.Ware, _ p: Point) -> Bool {
            guard let info = catalog.item(ware.kind), info.slot != .rug else { return false }
            return abs(p.x - ware.x) < min(ware.w, Double(info.w + info.d) * 0.23) * 0.45 && abs(p.z - ware.z) < 0.3
        }
        free = (0..<HomeSpace.cols * HomeSpace.rows).map { i in let p = HomeSpace.center(i); return room.inside(p.x, p.z) > -PaintedRoom.rim && !wares.contains { covers($0, p) } }
        clearance = Clearance.field(free: free, cols: HomeSpace.cols, rows: HomeSpace.rows, cell: Float(HomeSpace.cell))
        reached = clearance.map { $0 >= HomeSpace.body }
        let visitor = Point(room.visitor[0], 0, room.visitor[1]), posts = (room.posts ?? [room.host]).map { Point($0[0], 0, $0[1]) }
        anchors = ["visitor": visitor, "spawn": visitor, "petting": visitor, "play": visitor, "play_look": Point(visitor.x, 0, visitor.z + 2)]
        for (i, post) in posts.enumerated() { anchors[i == 0 ? "host" : "host~\(i + 1)"] = post }
        settleForLess()
    }

    /// A dónde se llega andando desde un punto.
    private static func flood(_ clearance: [Float], from p: Point) -> [Bool] {
        var seen = [Bool](repeating: false, count: clearance.count), queue: [Int] = []
        if let start = HomeSpace.index(p.x, p.z), clearance[start] >= HomeSpace.body { seen[start] = true; queue = [start] }
        var head = 0
        while head < queue.count {
            let i = queue[head]; head += 1
            let c = i % HomeSpace.cols
            for (dc, dn) in [(1, 1), (-1, -1), (0, HomeSpace.cols), (0, -HomeSpace.cols)] where c + dc >= 0 && c + dc < HomeSpace.cols {
                let j = i + dn
                if j >= 0, j < clearance.count, !seen[j], clearance[j] >= HomeSpace.body { seen[j] = true; queue.append(j) }
            }
        }
        return seen
    }

    /// Punto al que se llega más cercano al pedido, si no queda lejos.
    private func stand(near p: Point, within reach: Double, story: Int = 0) -> Point? {
        let reached = story == 1 ? loft?.reached ?? [] : self.reached
        guard !reached.isEmpty else { return nil }
        var best: Point?, least = reach
        let span = Int(reach / HomeSpace.cell) + 1
        for dr in -span...span { for dc in -span...span {
            guard let i = HomeSpace.index(p.x + Double(dc) * HomeSpace.cell, p.z + Double(dr) * HomeSpace.cell), reached[i] else { continue }
            let q = HomeSpace.center(i), d = q.distance(p)
            if d < least { least = d; best = q }
        } }
        if story == 1 { best?.y = loft?.rise ?? 0 }
        return best
    }

    /// Desde dónde se usa una pieza.
    private func approach(_ item: HomeItem, _ info: HomeCatalog.Item, _ side: HomeCatalog.Side) -> Point? {
        let q = plan.rect(item, info), out = 0.46, hung = info.slot == .wall || info.slot == .window ? plan.painted?.hung(item, info) : nil
        let story = hung == nil ? plan.story(item) : plan.painted!.story(of: item.z)
        if let hung { for far in [0.5, 0.9, 1.4, 2.0] { if let found = stand(near: Point(hung.x - hung.dz * far, 0, hung.z + hung.dx * far), within: 0.5, story: story) { return found } }; return nil }
        let at = q.center
        let w = Double(info.w) * HomePlan.unit / 2, d = Double(info.d) * HomePlan.unit / 2
        func local(_ x: Double, _ z: Double) -> Point { let (a, b) = HomePlan.turned(x, z, item.turn); return Point(at.x + a, 0, at.z + b) }
        var tries: [Point]
        switch side {
        case .front: tries = [local(0, d + out), local(-w * 0.5, d + out), local(w * 0.5, d + out)]
        case .left: tries = [local(-w - out, 0), local(w + out, 0), local(-w * 0.5, d + out), local(w * 0.5, -d - out), local(0, d + out)]
        case .around:
            let hw = Double(q.w) * HomePlan.unit / 2, hd = Double(q.d) * HomePlan.unit / 2
            // De frente a quien mira la casa si se puede; si no, por un lado.
            tries = [Point(at.x + hw + out, 0, at.z + hd * 0.4), Point(at.x - hw - out, 0, at.z + hd * 0.4), Point(at.x, 0, at.z - hd - out), Point(at.x, 0, at.z + hd + out),
                     Point(at.x + hw + out, 0, at.z - hd * 0.5), Point(at.x - hw - out, 0, at.z - hd * 0.5)]
        }
        for p in tries { if let found = stand(near: p, within: 0.26, story: story) { return found } }
        return nil
    }

    private mutating func place(_ catalog: HomeCatalog) {
        var count: [String: Int] = [:]
        func p(_ v: (x: Double, y: Double, z: Double)) -> Point { Point(v.x, v.y, v.z) }
        for item in plan.items {
            guard let info = catalog.item(item.kind) else { continue }
            for use in info.uses {
                guard let at = approach(item, info, use.side) else { blocked.append((item.id, use.role)); continue }
                let n = (count[use.role] ?? 0) + 1
                count[use.role] = n
                let name = n == 1 ? use.role : "\(use.role)~\(n)", middle = plan.point([0, 0, 0], of: item, info)
                func put(_ suffix: String, _ q: Point) { anchors[n == 1 ? use.role + suffix : "\(use.role)\(suffix)~\(n)"] = q }
                switch use.role {
                case "bed", "bath", "toilet":
                    anchors[name] = p(plan.point(use.seat ?? [0, 0, 0], of: item, info))
                    put("_approach", at)
                    if use.role == "bath", let shower = info.shower { put("_shower", p(plan.point(shower, of: item, info))) }
                case "food":
                    anchors[name] = at
                    put("_look", Point(middle.x, at.y, middle.z))
                    if let seat = use.seat { put("_plate", p(plan.point(seat, of: item, info))) }
                default:
                    anchors[name] = at
                    put("_look", Point(middle.x, at.y, middle.z))
                    if let seat = use.seat { put("_seat", p(plan.point(seat, of: item, info))) }
                    if use.role == "fire" { put("_flame", p(plan.point([0, 0.12, Double(info.d) * 0.15 - 0.1], of: item, info))) }
                    if use.role == "stove" { put("_pot", p(plan.point([0.15, 1.15, -0.06], of: item, info))) }
                }
            }
        }
        if let bath = anchors["bath_approach"] {
            let mat = plan.items.first { $0.kind == "bath_mat" }.flatMap { m in catalog.item(m.kind).map { plan.rect(m, $0).center } }
            anchors["mat"] = mat.flatMap { stand(near: Point($0.x, 0, $0.z), within: 0.5) }.flatMap { bath.y == 0 ? $0 : nil } ?? bath
            anchors["mat_look"] = anchors["bath"].map { Point($0.x, 0, $0.z) }
        }
    }

    /// Huecos amplios para estar, jugar y recibir caricias, lejos unos de otros.
    private mutating func openSpots(_ catalog: HomeCatalog) {
        let cells = reached.indices.filter { reached[$0] && $0 / HomeSpace.cols < 172 && ($0 % 3 == 0) }
        guard !cells.isEmpty else { return }
        let rugs = plan.items.compactMap { item in catalog.item(item.kind).flatMap { $0.slot == .rug && $0.w * $0.d >= 24 ? plan.rect(item, $0) : nil } }
        func onRug(_ p: Point) -> Bool { rugs.contains { let q = $0; return p.x > Double(q.x) * 0.3 && p.x < Double(q.x + q.w) * 0.3 && p.z > Double(q.z) * 0.3 && p.z < Double(q.z + q.d) * 0.3 } }
        var taken: [Point] = []
        // Pegada a la barandilla de delante solo se le vería la cabeza.
        func hidden(_ p: Point) -> Double { plan.painted.map { 3 * max(0, min(1, 1 - $0.inside(p.x + $0.near.x * 1.1, p.z + $0.near.z * 1.1) / 0.3)) } ?? 0 }
        func pick(_ score: (Point) -> Double) -> Point {
            var best = HomeSpace.center(cells[0]), top = -Double.infinity
            for i in cells {
                let p = HomeSpace.center(i), away = taken.map { p.distance($0) }.min() ?? 9
                let s = Double(min(clearance[i], 1.0)) * 2 + min(away, 1.8) * 1.1 + score(p) - hidden(p)
                if s > top { top = s; best = p }
            }
            taken.append(best)
            return best
        }
        // La vida se hace en medio de la sala.
        let box = plan.painted?.box, mid = box.map { Point((Double($0.x) + Double($0.w) / 2) * HomePlan.unit, 0, (Double($0.z) + Double($0.d) / 2) * HomePlan.unit) } ?? Point(0, 0, -0.2)
        let spawn = pick { (onRug($0) ? 1.4 : 0) - abs($0.x - mid.x) * 0.12 - abs($0.z - mid.z) * 0.4 }
        anchors["spawn"] = spawn; anchors["spawn_look"] = Point(spawn.x, 0, spawn.z + 2.2); anchors["petting"] = spawn
        let play = pick { -abs($0.z - mid.z) * 0.35 - abs($0.x - mid.x) * 0.1 }
        anchors["play"] = play; anchors["play_look"] = Point(play.x + (play.x > 0 ? -0.6 : 0.6), 0, play.z + 0.2)
        let toys = plan.items.compactMap { item in catalog.item(item.kind).flatMap { $0.slot == .toy ? plan.rect(item, $0).center : nil } }
        if toys.isEmpty { missing.insert("blocks") }
        let blocks = pick { p in toys.map { max(0, 1 - Point($0.x, 0, $0.z).distance(p) * 0.6) }.max() ?? 0 }
        anchors["blocks"] = blocks; anchors["blocks_look"] = Point(blocks.x + 0.58, 0, blocks.z)
        let side = pick { -abs($0.z - mid.z + 0.4) * 0.2 }
        anchors["play_side"] = side; anchors["play_side_look"] = Point(side.x, 0, side.z + 0.7)
        anchors["kitchen"] = anchors["food"] ?? spawn
    }

    /// Lo que falta en una casa vacía: duerme en el suelo, hecha un ovillo, y lo demás no lo usa.
    private mutating func settleForLess() {
        guard let floor = anchors["spawn"], let corner = anchors["blocks"] ?? anchors["spawn"] else { return }
        for (role, at) in [("bed", corner), ("bath", floor), ("toilet", floor), ("food", floor), ("water", floor)] where anchors[role] == nil {
            anchors[role] = at
            if role == "food" || role == "water" { anchors[role + "_look"] = Point(at.x, 0, at.z + 1) } else { anchors[role + "_approach"] = at }
            missing.insert(role)
        }
        anchors["kitchen"] = anchors["kitchen"] ?? floor
    }
    /// Usos que no tienen mueble.
    public private(set) var missing: Set<String> = []

    /// Qué se puede hacer en esta casa: los nombres de sitio que tienen dueño.
    public var roles: Set<String> { Set(anchors.keys.filter { !$0.contains("_") && !$0.contains("~") }).union(anchors["play_side"] == nil ? [] : ["play_side"]).subtracting(missing) }
}
