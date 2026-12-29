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
    public struct Spot: Equatable, Sendable { public var x: Double, z: Double, dx: Double, dz: Double, top: Double, base = 0.0 }
    struct Plate { var door: (Double, Double), unit: Double, side: Double, panes: [(Double, Double, Double, Double)] = [], floor: [(Double, Double)], walls: [[(Double, Double, Double)]], view = View(), loft: Loft? = nil }
    /// Desde dónde está pintada la lámina: su ancho, cuánto mira de lado y desde arriba, y cuánto crece con la casa (1, lo mismo que ella).
    struct View { var width = 1122.0, yaw = 0.78539816, sine = 0.56464247, cosine = 0.82533561, grow = 1.0, snug = false }
    /// La segunda planta: cuántos puntos sube en el dibujo, su suelo y sus muros.
    struct Loft { var rise: Double, floor: [(Double, Double)], walls: [[(Double, Double, Double)]] }

    /// Contorno del suelo, en metros.
    public var floor: [(x: Double, z: Double)] { floors[0] }
    /// El suelo de cada planta.
    public let floors: [[(x: Double, z: Double)]]
    /// A qué altura está cada planta.
    public let rises: [Double]
    /// Los muros de abajo van primero; a partir de este número son del altillo.
    let upstairs: Int
    /// Los muebles se arriman a los muros.
    public let snug: Bool
    /// Cada muro, de izquierda a derecha del dibujo: pie y alto.
    public let walls: [[(x: Double, z: Double, top: Double)]]
    /// Los cristales de cada muro: por dónde empiezan y acaban, y de qué altura a qué altura.
    let panes: [[(from: Double, to: Double, low: Double, high: Double)]]
    /// Cuánto crece la lámina con la casa: 1 en la de 13 × 11.
    public let scale: Double
    /// Hacia qué lado del plano está quien mira: a un paso de ahí, la barandilla tapa los pies.
    let near: (x: Double, z: Double)
    /// Lo que ocupa el suelo, en casillas pequeñas.
    public var box: HomeRect { boxes[0] }
    let boxes: [HomeRect]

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
        "amberwood": Plate(door: (922, 1087), unit: 85, side: -1, panes: [(165, 240, 449, 560), (683, 235, 872, 512)],
            floor: [(63, 767), (76, 740), (80, 664), (138, 628), (181, 610), (538, 532), (580, 536), (640, 560), (933, 640), (980, 642), (1037, 700), (1048, 736), (1086, 770), (1093, 810), (1080, 851), (1058, 883), (1028, 926), (975, 949), (942, 1007), (840, 1055), (749, 1057), (306, 1053), (215, 1020), (152, 974), (86, 923), (53, 872), (42, 832)],
            walls: [[(78, 661, 420), (137, 624, 372)], [(180, 609, 330), (300, 582, 235), (450, 549, 235), (538, 529, 330)], [(602, 531, 370), (640, 543, 305), (700, 562, 260), (850, 609, 260), (890, 621, 310), (933, 635, 385)], [(977, 637, 400), (1037, 697, 455)]]),
        "cloudisles": Plate(door: (148, 1154), unit: 94, side: 1, panes: [(97, 295, 286, 598), (338, 185, 742, 457), (843, 300, 1052, 668)],
            floor: [(55, 705), (124, 653), (283, 554), (333, 537), (495, 529), (706, 535), (780, 550), (835, 584), (1010, 721), (1058, 767), (1069, 817), (1057, 849), (1035, 884), (1017, 927), (981, 966), (930, 994), (894, 1030), (798, 1061), (745, 1083), (653, 1109), (505, 1122), (430, 1123), (330, 1109), (267, 1090), (237, 1060), (194, 1006), (152, 957), (93, 916), (61, 875), (39, 827), (39, 769)],
            walls: [[(57, 697, 420), (100, 664, 320), (150, 635, 235), (250, 575, 212), (288, 551, 240)], [(320, 546, 262), (370, 537, 180), (450, 530, 140), (600, 528, 140), (720, 534, 190), (768, 542, 270)], [(806, 556, 310), (838, 580, 232), (904, 628, 217), (985, 690, 262), (1037, 740, 325), (1074, 787, 400)]]),
        "crystaloasis": Plate(door: (957, 1093), unit: 91, side: -1, panes: [(240, 320, 340, 505), (888, 320, 968, 505)],
            floor: [(112, 691), (183, 650), (411, 570), (480, 548), (610, 538), (765, 546), (832, 580), (989, 655), (1009, 705), (1031, 770), (1047, 814), (1041, 870), (1012, 914), (960, 919), (919, 940), (865, 982), (830, 1020), (803, 1064), (740, 1093), (705, 1109), (607, 1103), (549, 1097), (515, 1108), (434, 1107), (379, 1088), (303, 1068), (240, 1051), (189, 1022), (163, 979), (106, 945), (100, 924), (59, 881), (51, 850), (58, 813), (101, 798), (112, 771)],
            walls: [[(112, 668, 420), (160, 641, 375)], [(212, 622, 400), (240, 616, 300), (295, 602, 235), (360, 586, 240), (397, 570, 330)], [(845, 573, 330), (880, 588, 262), (935, 616, 240), (990, 650, 350)]]),
        "dewmeadow": Plate(door: (792, 1140), unit: 86, side: -1, panes: [(173, 240, 449, 600), (533, 385, 708, 555), (823, 438, 1000, 630)],
            floor: [(58, 795), (83, 758), (148, 705), (170, 674), (305, 633), (447, 615), (485, 615), (730, 640), (771, 658), (1009, 758), (1068, 816), (1080, 843), (1058, 879), (1035, 908), (1000, 946), (949, 994), (891, 1037), (844, 1073), (828, 1125), (733, 1148), (708, 1090), (672, 1106), (527, 1125), (490, 1117), (441, 1120), (325, 1117), (239, 1097), (205, 1076), (151, 1050), (100, 1018), (70, 978), (92, 913), (78, 890), (52, 840)],
            walls: [[(60, 793, 590), (85, 765, 545), (140, 710, 520)], [(173, 683, 420), (250, 650, 270), (330, 628, 235), (420, 615, 290), (450, 613, 370)], [(486, 613, 410), (530, 616, 345), (610, 622, 333), (690, 636, 348), (742, 650, 425)], [(778, 665, 450), (822, 682, 380), (880, 703, 362), (950, 736, 415), (1015, 768, 505), (1055, 791, 610)]]),
        "snowlantern": Plate(door: (308, 1170), unit: 80, side: 1, panes: [(213, 405, 354, 664), (578, 288, 877, 630)],
            floor: [(56, 808), (121, 751), (177, 722), (368, 662), (552, 623), (586, 630), (919, 701), (1038, 758), (1073, 817), (1072, 841), (1046, 875), (998, 914), (1004, 1005), (961, 1055), (895, 1101), (808, 1126), (648, 1148), (574, 1130), (485, 1115), (428, 1099), (373, 1106), (350, 1172), (248, 1147), (239, 1045), (207, 1014), (155, 958), (91, 888), (55, 836)],
            walls: [[(174, 720, 480), (225, 704, 425), (310, 677, 383), (360, 661, 362)], [(398, 654, 430), (525, 624, 420)], [(557, 624, 385), (620, 634, 310), (710, 648, 278), (800, 663, 310), (865, 673, 372), (905, 680, 425)]]),
        // La casa de dos plantas de NIDO V6: Codex la pinta más de frente y desde más abajo que las otras. Medida sobre la lámina (1024 × 1536).
        "dewmeadow.v6": Plate(door: (740, 965), unit: 85, side: -1, panes: [(120, 540, 262, 700), (775, 495, 892, 645), (525, 275, 640, 400)],
            floor: [(100, 767), (200, 721), (300, 690), (440, 645), (458, 640), (560, 665), (605, 677), (622, 703), (640, 720), (668, 720), (758, 698), (905, 752), (925, 775), (905, 808), (850, 855), (775, 908), (745, 928), (700, 950), (655, 957), (630, 962), (560, 980), (425, 990), (300, 980), (215, 958), (150, 928), (105, 885), (100, 850), (115, 840), (118, 800)],
            walls: [[(302, 690, 600), (330, 681, 560), (365, 670, 545), (410, 656, 545), (436, 647, 585)], [(462, 641, 575), (485, 646, 540), (510, 652, 520), (552, 662, 550)], [(764, 700, 480), (775, 703, 420), (840, 727, 390), (905, 752, 470)]],
            view: View(width: 1024, yaw: 0.738, sine: 0.269, cosine: 0.963, grow: 0.6, snug: true),
            loft: Loft(rise: 253, floor: [(187, 447), (437, 392), (457, 388), (560, 416), (580, 440), (567, 474), (285, 548), (175, 512)], walls: [[(462, 385, 290), (500, 395, 262), (560, 412, 258), (625, 432, 270)]])),
    ]
    /// De qué lámina sale cada casa, y si va del revés. Los nombres sin apellido de las cinco con lámina propia son los de cuando la tomaban prestada: hacen falta para mudar las partidas de entonces.
    static let sources: [String: (plate: String, flip: Bool)] = [
        "mistwood": ("mistwood", false), "amberwood": ("mistwood", true), "pearlcove": ("pearlcove", false), "crystaloasis": ("pearlcove", false), "cloudisles": ("pearlcove", true),
        "starlitgrove": ("starlitgrove", false), "snowlantern": ("starlitgrove", false), "dewmeadow": ("starlitgrove", true),
        "amberwood.v5": ("amberwood", false), "cloudisles.v5": ("cloudisles", false), "crystaloasis.v5": ("crystaloasis", false), "dewmeadow.v5": ("dewmeadow", false), "snowlantern.v5": ("snowlantern", false),
        "dewmeadow.v6": ("dewmeadow.v6", false),
    ]
    public static let biomes = ["amberwood", "cloudisles", "crystaloasis", "dewmeadow", "mistwood", "pearlcove", "snowlantern", "starlitgrove"]
    /// La casa que le toca hoy a un bioma.
    public static func house(of biome: String) -> String { [".v6", ".v5"].map { biome + $0 }.first { sources[$0] != nil } ?? biome }

    public init?(_ biome: String?, cols: Int, rows: Int) {
        guard let biome, let source = HomeShell.sources[biome], let plate = HomeShell.plates[source.plate] else { return nil }
        let flip = source.flip, side = flip ? -plate.side : plate.side, view = plate.view, door = flip ? view.width - plate.door.0 : plate.door.0
        // Los metros que ocupa la casa de esquina a esquina, frente a los de la casa con la que se midió la lámina.
        let scale = 1 + (Double(2 * cols + 2 * rows) * HomePlan.unit / 14.4 - 1) * view.grow, unit = plate.unit / scale, c = cos(view.yaw), s = side * sin(view.yaw)
        func ground(_ px: Double, _ py: Double) -> (x: Double, z: Double) {
            let a = ((flip ? view.width - px : px) - door) / unit, b = (py - plate.door.1) / (unit * view.sine)
            return (a * c + b * s, b * c - a * s + 1.2)
        }
        self.scale = scale; near = (s, c); snug = view.snug; upstairs = plate.walls.count
        let up = plate.loft?.rise ?? 0, drawn = plate.walls + (plate.loft?.walls ?? []), low = plate.walls.count, tall = unit * view.cosine
        rises = plate.loft == nil ? [0] : [0, up / tall]
        floors = [plate.floor.map { ground($0.0, $0.1) }] + (plate.loft.map { [$0.floor.map { ground($0.0, $0.1 + up) }] } ?? [])
        walls = drawn.enumerated().map { n, wall in (flip ? wall.reversed() : wall).map { p in let at = ground(p.0, p.1 + (n < low ? 0 : up)); return (at.x, at.z, (p.1 - p.2) / tall) } }
        panes = flip ? walls.map { _ in [] } : zip(drawn, walls).map { line, wall in
            var run = [0.0]; for (a, b) in zip(wall, wall.dropFirst()) { run.append(run.last! + hypot(b.x - a.x, b.z - a.z)) }
            /// A qué distancia del principio cae una columna del dibujo, y dónde está ahí el suelo.
            func at(_ px: Double) -> (s: Double, foot: Double) {
                let i = max(0, min(line.count - 2, (line.firstIndex { $0.0 > px } ?? line.count - 1) - 1)), k = max(0, min(1, (px - line[i].0) / (line[i + 1].0 - line[i].0)))
                return (run[i] + (run[i + 1] - run[i]) * k, line[i].1 + (line[i + 1].1 - line[i].1) * k)
            }
            return plate.panes.filter { $0.0 < line.last!.0 && $0.2 > line[0].0 }.map { pane in
                let foot = at((pane.0 + pane.2) / 2).foot
                return (at(pane.0).s, at(pane.2).s, (foot - pane.3) / tall, (foot - pane.1) / tall)
            }
        }
        boxes = floors.map { floor in
        let u = HomePlan.unit, xs = floor.map(\.x), zs = floor.map(\.z)
        let x0 = Int((xs.min()! / u).rounded(.down)), x1 = Int((xs.max()! / u).rounded(.up)), z0 = Int((zs.min()! / u).rounded(.down)), z1 = min(4, Int((zs.max()! / u).rounded(.up)))
        return HomeRect(x: x0, z: z0, w: x1 - x0, d: z1 - z0)
        }
    }

    /// Metros hasta el borde del suelo: positivos dentro y negativos fuera.
    public func inside(_ x: Double, _ z: Double, _ story: Int = 0) -> Double { Outline.distance(x, z, floors[story]) }
    public var stories: Int { floors.count }
    func box(_ story: Int) -> HomeRect { boxes.indices.contains(story) ? boxes[story] : HomeRect(x: 0, z: 0, w: 0, d: 0) }
    /// En qué planta está un muro y a qué altura empieza cada planta.
    public func story(of wall: Int) -> Int { wall < upstairs ? 0 : 1 }
    public func rise(_ story: Int) -> Double { rises.indices.contains(story) ? rises[story] : 0 }
    /// Metros en una dirección hasta el borde del suelo; negativos si ya está fuera por un dedo.
    func reach(_ x: Double, _ z: Double, _ dx: Double, _ dz: Double, _ story: Int) -> Double {
        guard floors.indices.contains(story) else { return .infinity }
        let line = floors[story]
        var best = Double.infinity, j = line.count - 1
        for i in line.indices {
            let a = line[j], ex = line[i].x - a.x, ez = line[i].z - a.z, det = ex * dz - ez * dx
            j = i
            guard abs(det) > 1e-9 else { continue }
            let t = (ex * (a.z - z) - ez * (a.x - x)) / det, k = (dx * (a.z - z) - dz * (a.x - x)) / det
            if k >= 0, k <= 1, t > -0.13, t < best { best = t }
        }
        return best
    }
    /// Una pieza cabe si pisa suelo pintado con las cuatro esquinas y los medios lados. Se perdona un dedo: el dibujo es redondo y las piezas no.
    func holds(_ q: HomeRect, _ story: Int = 0) -> Bool {
        guard floors.indices.contains(story) else { return false }
        let floor = floors[story]
        let u = HomePlan.unit, slack = 0.12, x0 = Double(q.x) * u, z0 = Double(q.z) * u, w = Double(q.w) * u, d = Double(q.d) * u
        guard q.z + q.d <= 4 else { return false }
        for (a, b) in [(0.0, 0.0), (1, 0), (0, 1), (1, 1), (0.5, 0), (0, 0.5), (1, 0.5), (0.5, 1)] where inside(x0 + a * w, z0 + b * d, story) < -slack { return false }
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
                return Spot(x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / long, dz: (b.z - a.z) / long, top: a.top + (b.top - a.top) * k, base: rise(story(of: wall)))
            }
            left -= long
        }
        return nil
    }
    /// Qué parte del hueco que pide una pieza cae sobre un cristal, de 0 a 1.
    func onGlass(_ wall: Int, from: Double, to: Double, low: Double, high: Double) -> Double {
        panes[wall].reduce(0) { $0 + max(0, min(to, $1.to) - max(from, $1.from)) * max(0, min(high, $1.high) - max(low, $1.low)) } / max(1e-6, (to - from) * (high - low))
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
    func floor(_ biome: String, _ cols: Int, _ rows: Int, _ story: Int = 0) -> [Bool]? {
        let key = "\(biome).\(cols).\(rows).\(story)"
        gate.lock(); let hit = floors[key]; gate.unlock()
        if let hit { return hit }
        guard let shell = shell(biome, cols, rows), story < shell.stories else { return nil }
        let made = (0..<HomeSpace.cols * HomeSpace.rows).map { i in let p = HomeSpace.center(i); return p.z < 1.2 && shell.inside(p.x, p.z, story) > 0 }
        gate.lock(); floors[key] = made; gate.unlock()
        return made
    }
}

extension HomePlan {
    /// El dibujo de la casa, si la casa es la de una lámina.
    public var painted: HomeShell? { shell.flatMap { ShellCache.shared.shell($0, cols, rows) } }

    /// Pasa a la lámina una casa hecha sobre la cuadrícula, o la lleva a otra lámina o a otro tamaño. Cada pieza se queda donde estaba si cabe; si no, en el hueco más cercano. Devuelve lo que no ha cabido.
    mutating func settle(in biome: String, _ catalog: HomeCatalog, from old: HomePlan? = nil) -> [String] {
        let biome = HomeShell.house(of: biome)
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
                if before.shell == biome { next.x = Int(((Double(item.x) + Double(info.w) / 2) * grow - Double(info.w) / 2).rounded()) } else { next.turn = 0; next.z = -1; near = before.rect(item, info).center }
            } else {
                let at = before.rect(item, info), mid = at.center
                near = (mid.x * grow, 1.2 + (mid.z - 1.2) * grow)
                next.x = Int((near.x / u - Double(at.w) / 2).rounded()); next.z = Int((near.z / u - Double(at.d) / 2).rounded())
            }
            if let judge = HomeJudge(self, catalog), let one = judge.seat(next), judge.fault(one, among: judge.placed[...]) == nil { items.append(next); continue }
            if var found = (item.level == 1 ? spot(for: item.kind, nearX: near.x, z: near.z, catalog, level: 1) : nil) ?? spot(for: item.kind, nearX: near.x, z: near.z, catalog) { found.id = item.id; items.append(found) } else { lost.append(item.kind); gone.insert(item.id) }
        }
        for item in all where catalog.item(item.kind)?.slot == .top { if let host = item.host, !gone.contains(host) { items.append(item) } else { lost.append(item.kind) } }
        let order = Dictionary(uniqueKeysWithValues: all.enumerated().map { ($1.id, $0) })
        items.sort { order[$0.id, default: 0] < order[$1.id, default: 0] }
        return lost
    }
}
