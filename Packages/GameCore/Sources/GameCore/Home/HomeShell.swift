#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// La casa tal como está pintada en la lámina de su bioma: qué suelo se pisa y en qué muros se cuelga.
///
/// Antes se colocaba en una cuadrícula que no coincidía con el dibujo; ahora vale todo el suelo pintado. Las medidas se han tomado
/// punto a punto sobre las láminas vacías de Codex (1122 × 1402) y aquí se pasan a metros. La lámina crece con la casa y la puerta no se mueve.
public struct HomeShell: Sendable {
    /// Un sitio de un muro, con su dirección a lo largo y lo alto que llega.
    public struct Spot: Equatable, Sendable { public var x: Double, z: Double, dx: Double, dz: Double, top: Double }
    struct Plate { var door: (Double, Double), unit: Double, side: Double, floor: [(Double, Double)], walls: [[(Double, Double, Double)]] }

    /// Contorno del suelo, en metros.
    public let floor: [(x: Double, z: Double)]
    /// Cada muro, de izquierda a derecha del dibujo: pie y alto.
    public let walls: [[(x: Double, z: Double, top: Double)]]
    /// Cuánto crece la lámina con la casa: 1 en la de 13 × 11.
    public let scale: Double
    /// Lo que ocupa el suelo, en casillas pequeñas.
    public let box: HomeRect

    static let width = 1122.0
    static let plates: [String: Plate] = [
        "mistwood": Plate(door: (375, 1062), unit: 92, side: 1,
            floor: [(36, 738), (110, 697), (200, 662), (300, 632), (345, 634), (400, 646), (470, 628), (530, 602), (534, 545), (600, 530), (680, 543), (740, 555), (765, 562), (880, 594), (1010, 612), (1056, 628), (1056, 792), (825, 1012), (820, 1058), (357, 1062), (352, 1020), (25, 845)],
            walls: [[(95, 455, 330), (180, 432, 190), (400, 412, 150)], [(534, 540, 190), (600, 524, 130), (680, 537, 120), (736, 548, 200)]]),
        "pearlcove": Plate(door: (835, 985), unit: 97, side: -1,
            floor: [(498, 500), (572, 466), (625, 474), (720, 494), (800, 522), (872, 526), (825, 575), (766, 640), (770, 698), (808, 700), (915, 806), (1055, 818), (960, 858), (880, 912), (832, 1000), (745, 1082), (640, 1094), (480, 1104), (430, 1080), (350, 1054), (260, 1038), (182, 985), (112, 932), (180, 892), (272, 846), (280, 770), (232, 742), (215, 722), (252, 684), (335, 680), (388, 640), (382, 618), (480, 588), (498, 520)],
            walls: [[(100, 470, 280), (200, 428, 232), (320, 406, 200), (440, 402, 190)], [(745, 345, 140), (862, 376, 110)]]),
        "starlitgrove": Plate(door: (325, 1080), unit: 92, side: 1,
            floor: [(48, 800), (110, 758), (200, 708), (330, 678), (345, 664), (470, 632), (600, 616), (664, 616), (676, 668), (740, 684), (800, 688), (830, 694), (995, 768), (1062, 798), (995, 872), (958, 1052), (900, 1128), (780, 1176), (640, 1172), (500, 1140), (410, 1100), (366, 1100), (285, 1062), (240, 1030)],
            walls: [[(48, 778, 560), (120, 718, 478), (320, 660, 345)], [(348, 648, 330), (470, 620, 240), (632, 598, 228)], [(815, 676, 590), (850, 690, 535), (992, 745, 468)], [(1014, 756, 476), (1066, 780, 515)]]),
    ]
    /// De qué lámina sale cada bioma, y si va del revés.
    static let sources: [String: (plate: String, flip: Bool)] = [
        "mistwood": ("mistwood", false), "amberwood": ("mistwood", true), "pearlcove": ("pearlcove", false), "crystaloasis": ("pearlcove", false), "cloudisles": ("pearlcove", true),
        "starlitgrove": ("starlitgrove", false), "snowlantern": ("starlitgrove", false), "dewmeadow": ("starlitgrove", true),
    ]
    public static var biomes: [String] { sources.keys.sorted() }

    public init?(_ biome: String?, cols: Int, rows: Int) {
        guard let biome, let source = HomeShell.sources[biome], let plate = HomeShell.plates[source.plate] else { return nil }
        let flip = source.flip, side = flip ? -plate.side : plate.side, door = flip ? HomeShell.width - plate.door.0 : plate.door.0
        // Los metros que ocupa la casa de esquina a esquina, frente a los de la casa con la que se midió la lámina.
        let scale = Double(2 * cols + 2 * rows) * HomePlan.unit / 14.4, unit = plate.unit / scale
        func ground(_ px: Double, _ py: Double) -> (x: Double, z: Double) {
            let a = ((flip ? HomeShell.width - px : px) - door) / (unit * 0.70710678), b = (py - plate.door.1) / (unit * 0.70710678 * 0.56464247)
            return side > 0 ? ((a + b) / 2, (b - a) / 2 + 1.2) : ((a - b) / 2, (a + b) / 2 + 1.2)
        }
        self.scale = scale
        floor = plate.floor.map { ground($0.0, $0.1) }
        walls = plate.walls.map { wall in (flip ? wall.reversed() : wall).map { p in let at = ground(p.0, p.1); return (at.x, at.z, (p.1 - p.2) / (unit * 0.82533561)) } }
        let u = HomePlan.unit, xs = floor.map(\.x), zs = floor.map(\.z)
        let x0 = Int((xs.min()! / u).rounded(.down)), x1 = Int((xs.max()! / u).rounded(.up)), z0 = Int((zs.min()! / u).rounded(.down)), z1 = min(4, Int((zs.max()! / u).rounded(.up)))
        box = HomeRect(x: x0, z: z0, w: x1 - x0, d: z1 - z0)
    }

    /// Metros hasta el borde del suelo: positivos dentro y negativos fuera.
    public func inside(_ x: Double, _ z: Double) -> Double { Outline.distance(x, z, floor) }
    /// Una pieza cabe si pisa suelo pintado con las cuatro esquinas y los medios lados. Se perdona un dedo: el dibujo es redondo y las piezas no.
    func holds(_ q: HomeRect) -> Bool {
        let u = HomePlan.unit, slack = 0.12, x0 = Double(q.x) * u, z0 = Double(q.z) * u, w = Double(q.w) * u, d = Double(q.d) * u
        guard q.z + q.d <= 4 else { return false }
        for (a, b) in [(0.0, 0.0), (1, 0), (0, 1), (1, 1), (0.5, 0), (0, 0.5), (1, 0.5), (0.5, 1)] where inside(x0 + a * w, z0 + b * d) < -slack { return false }
        // Un saliente que entre por un lado también estorba.
        return !floor.contains { $0.x > x0 + slack && $0.x < x0 + w - slack && $0.z > z0 + slack && $0.z < z0 + d - slack }
    }

    /// Largo de un muro, en metros.
    public func length(_ wall: Int) -> Double { zip(walls[wall], walls[wall].dropFirst()).reduce(0) { $0 + hypot($1.1.x - $1.0.x, $1.1.z - $1.0.z) } }
    /// El punto a `s` metros del principio del muro.
    public func spot(_ wall: Int, _ s: Double) -> Spot? {
        guard walls.indices.contains(wall) else { return nil }
        var left = s
        let line = walls[wall]
        for i in 0..<(line.count - 1) {
            let a = line[i], b = line[i + 1], long = hypot(b.x - a.x, b.z - a.z)
            if left <= long || i == line.count - 2 {
                let k = left / long
                return Spot(x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / long, dz: (b.z - a.z) / long, top: a.top + (b.top - a.top) * k)
            }
            left -= long
        }
        return nil
    }
    /// Casillas que ocupa una pieza en un muro. Una guirnalda más larga que el muro se recoge hasta caber; lo demás, hasta seis décimos.
    public func cells(_ wall: Int, _ info: HomeCatalog.Item) -> Int? {
        guard walls.indices.contains(wall) else { return nil }
        let room = min(info.w, Int((length(wall) / HomePlan.unit + 0.02).rounded(.down)))
        return Double(room) >= Double(info.w) * (info.w >= 9 ? 0.45 : 0.6) ? room : nil
    }
    /// Dónde cuelga una pieza: `x` es la casilla a lo largo del muro y `z`, qué muro.
    public func hung(_ item: HomeItem, _ info: HomeCatalog.Item) -> Spot? { cells(item.z, info).flatMap { spot(item.z, (Double(item.x) + Double($0) / 2) * HomePlan.unit) } }
}

/// Cuentas con contornos cerrados.
enum Outline {
    static func distance(_ x: Double, _ z: Double, _ line: [(x: Double, z: Double)]) -> Double {
        var within = false, least = Double.infinity, j = line.count - 1
        for i in line.indices {
            let a = line[i], b = line[j]
            if (a.z > z) != (b.z > z), x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x { within.toggle() }
            let dx = b.x - a.x, dz = b.z - a.z, k = max(0, min(1, ((x - a.x) * dx + (z - a.z) * dz) / max(1e-9, dx * dx + dz * dz)))
            let ex = x - a.x - dx * k, ez = z - a.z - dz * k
            least = min(least, ex * ex + ez * ez)
            j = i
        }
        return within ? least.squareRoot() : -least.squareRoot()
    }
}

/// El suelo de cada lámina en casillas de 10 cm: no cambia, así que se cuenta una vez.
final class ShellCache: @unchecked Sendable {
    static let shared = ShellCache()
    private let gate = GameLock()
    private var shells: [String: HomeShell] = [:], floors: [String: [Bool]] = [:]
    func shell(_ biome: String, _ cols: Int, _ rows: Int) -> HomeShell? {
        let key = "\(biome).\(cols).\(rows)"
        gate.lock(); let hit = shells[key]; gate.unlock()
        if let hit { return hit }
        guard let made = HomeShell(biome, cols: cols, rows: rows) else { return nil }
        gate.lock(); shells[key] = made; gate.unlock()
        return made
    }
    func floor(_ biome: String, _ cols: Int, _ rows: Int) -> [Bool]? {
        let key = "\(biome).\(cols).\(rows)"
        gate.lock(); let hit = floors[key]; gate.unlock()
        if let hit { return hit }
        guard let shell = shell(biome, cols, rows) else { return nil }
        let made = (0..<HomeSpace.cols * HomeSpace.rows).map { i in let p = HomeSpace.center(i); return p.z < 1.2 && shell.inside(p.x, p.z) > 0 }
        gate.lock(); floors[key] = made; gate.unlock()
        return made
    }
}

extension HomePlan {
    /// El dibujo de la casa, si la casa es la de una lámina.
    public var painted: HomeShell? { shell.flatMap { ShellCache.shared.shell($0, cols, rows) } }

    /// Pasa a la lámina una casa hecha sobre la cuadrícula, o la lleva a otra lámina o a otro tamaño. Cada pieza se queda donde estaba si cabe; si no, en el hueco más cercano. Devuelve lo que no ha cabido.
    mutating func settle(in biome: String, _ catalog: HomeCatalog, from old: HomePlan? = nil) -> [String] {
        guard let shell = ShellCache.shared.shell(biome, cols, rows) else { return [] }
        let before = old ?? self, grow = before.painted.map { shell.scale / $0.scale } ?? 1, u = HomePlan.unit
        self.shell = biome
        across = String(repeating: ".", count: across.utf8.count); along = String(repeating: ".", count: along.utf8.count)
        let all = before.items
        var lost: [String] = [], gone: Set<Int> = []
        items = []
        // Primero lo grande; lo de encima va con su mueble.
        func area(_ item: HomeItem) -> Int { catalog.item(item.kind).map { $0.slot == .rug ? 0 : $0.w * $0.d } ?? 0 }
        for item in all.sorted(by: { (area($0), $1.id) > (area($1), $0.id) }) {
            guard let info = catalog.item(item.kind), info.slot != .top else { continue }
            var next = item, near = (x: 0.0, z: 0.0)
            if info.slot == .wall || info.slot == .window {
                if before.shell != nil { next.x = Int(((Double(item.x) + Double(info.w) / 2) * grow - Double(info.w) / 2).rounded()) } else { next.turn = 0; next.z = -1; near = before.rect(item, info).center }
            } else {
                let at = before.rect(item, info), mid = at.center
                near = (mid.x * grow, 1.2 + (mid.z - 1.2) * grow)
                next.x = Int((near.x / u - Double(at.w) / 2).rounded()); next.z = Int((near.z / u - Double(at.d) / 2).rounded())
            }
            if let judge = HomeJudge(self, catalog), let one = judge.seat(next), judge.fault(one, among: judge.placed[...]) == nil { items.append(next); continue }
            if var found = spot(for: item.kind, nearX: near.x, z: near.z, catalog) { found.id = item.id; items.append(found) } else { lost.append(item.kind); gone.insert(item.id) }
        }
        for item in all where catalog.item(item.kind)?.slot == .top { if let host = item.host, !gone.contains(host) { items.append(item) } else { lost.append(item.kind) } }
        let order = Dictionary(uniqueKeysWithValues: all.enumerated().map { ($1.id, $0) })
        items.sort { order[$0.id, default: 0] < order[$1.id, default: 0] }
        return lost
    }
}
