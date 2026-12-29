#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Una pieza puesta en casa.
public struct HomeItem: Codable, Equatable, Sendable {
    public var id: Int
    public var kind: String
    /// Esquina de menor x y z de su huella, en casillas pequeñas de 30 cm.
    public var x: Int
    public var z: Int
    /// Cuartos de vuelta: 0 mira al frente, 1 a la derecha, 2 al fondo y 3 a la izquierda.
    public var turn: Int
    /// Lo que se sube en la pared, en decímetros.
    public var lift: Int?
    /// Pieza sobre la que está y hueco que ocupa en ella.
    public var host: Int?
    public var spot: Int?
    /// La planta: nada o 0, abajo; 1, el altillo. Lo de encima de un mueble está en la de su mueble, y lo colgado, en la de su muro.
    public var level: Int?

    public init(id: Int, kind: String, x: Int = 0, z: Int = 0, turn: Int = 0, lift: Int? = nil, host: Int? = nil, spot: Int? = nil, level: Int? = nil) {
        self.level = level; self.id = id; self.kind = kind; self.x = x; self.z = z; self.turn = turn; self.lift = lift; self.host = host; self.spot = spot
    }
}

/// Rectángulo en casillas pequeñas.
public struct HomeRect: Equatable, Sendable {
    public var x: Int, z: Int, w: Int, d: Int
    public func touches(_ o: HomeRect) -> Bool { x < o.x + o.w && o.x < x + w && z < o.z + o.d && o.z < z + d }
    public var center: (x: Double, z: Double) { ((Double(x) + Double(w) / 2) * HomePlan.unit, (Double(z) + Double(d) / 2) * HomePlan.unit) }
}

/// El plano de una casa: tamaño, suelos, papeles, paredes y todo lo que hay dentro.
///
/// La casa crece hacia los lados y hacia el fondo sobre una cuadrícula fija de 19 × 17 baldosas de 60 cm, así que al ampliarla nada cambia de sitio.
/// La columna `c` ocupa de `2c − 19` a `2c − 17` casillas pequeñas; la fila `r`, de `2 − 2r` a `4 − 2r`. La fila 0 es la del jardín.
public struct HomePlan: Codable, Equatable, Sendable {
    public static let unit = 0.3
    public static let maxCols = 19, maxRows = 17
    /// Sin esto no se puede vivir: tiene que estar y hay que poder llegar.
    public static let essentials = ["bed", "food", "water", "bath", "toilet"]
    /// Baldosas de la salida al jardín: siempre libres.
    public static let doorstep = 8...10

    public var cols: Int
    public var rows: Int
    /// Una letra por baldosa, 19 por fila.
    public var floor: String
    public var paper: String
    /// Paredes entre una columna y la siguiente (18 por fila) y entre una fila y la siguiente (19 por fila): `.` nada, `w` pared, `d` paso, `r` barandilla, `g` celosía.
    public var across: String
    public var along: String
    public var items: [HomeItem]
    /// El bioma de su lámina, si la casa es la que está pintada: entonces manda el dibujo y no la cuadrícula.
    public var shell: String?

    public init(cols: Int, rows: Int) {
        self.cols = cols; self.rows = rows
        floor = String(repeating: "a", count: HomePlan.maxCols * HomePlan.maxRows)
        paper = floor
        across = String(repeating: ".", count: (HomePlan.maxCols - 1) * HomePlan.maxRows)
        along = String(repeating: ".", count: HomePlan.maxCols * (HomePlan.maxRows - 1))
        items = []
    }

    public var firstCol: Int { (HomePlan.maxCols - cols) / 2 }
    public var colRange: Range<Int> { firstCol..<(firstCol + cols) }
    /// Interior en casillas pequeñas.
    public var area: HomeRect { HomeRect(x: -cols, z: 4 - 2 * rows, w: 2 * cols, d: 2 * rows) }
    public static func column(_ x: Int) -> Int { (x + 19) >> 1 }
    public static func row(_ z: Int) -> Int { (3 - z) >> 1 }

    public func item(_ id: Int) -> HomeItem? { items.first { $0.id == id } }
    public var nextID: Int { (items.map(\.id).max() ?? 0) + 1 }

    public func rect(_ item: HomeItem, _ info: HomeCatalog.Item) -> HomeRect {
        item.turn % 2 == 0 ? HomeRect(x: item.x, z: item.z, w: info.w, d: info.d) : HomeRect(x: item.x, z: item.z, w: info.d, d: info.w)
    }

    /// En qué planta está una pieza que se apoya en el suelo.
    func story(_ item: HomeItem) -> Int { (item.host.flatMap { self.item($0) } ?? item).level ?? 0 }

    /// Cuánto se arrima un mueble al muro que tiene detrás, en metros: el dibujo no va recto y las casillas sí. Nunca llega a una casilla entera, así que no puede pisar a otro.
    public func nudge(_ item: HomeItem, _ info: HomeCatalog.Item) -> (x: Double, z: Double) {
        guard info.slot == .floor, let shell = painted, shell.snug else { return (0, 0) }
        let (bx, bz) = HomePlan.turned(0, -1, item.turn), (rx, rz) = HomePlan.turned(1, 0, item.turn), at = rect(item, info).center
        let half = Double(info.w) * HomePlan.unit / 2 - 0.08, deep = Double(info.d) * HomePlan.unit / 2 - 0.15, story = item.level ?? 0
        let far = [-half, 0, half].map { shell.reach(at.x + rx * $0 + bx * deep, at.z + rz * $0 + bz * deep, bx, bz, story) - 0.15 }.min()!
        return far > -0.13 && far < 0.45 ? (bx * min(far, 0.28), bz * min(far, 0.28)) : (0, 0)
    }

    /// Los muros que tiene al lado un mueble, dichos por el giro que le pondría la espalda contra cada uno, del más cercano al más lejano.
    /// Las barandillas no cuentan: ahí la espalda miraría a quien juega.
    public func backs(_ item: HomeItem, _ info: HomeCatalog.Item) -> [Int] {
        guard info.slot == .floor, let shell = painted, shell.snug else { return [] }
        let q = rect(item, info), at = q.center, story = item.level ?? 0
        return (0..<4).compactMap { turn -> (Int, Double)? in
            let (bx, bz) = HomePlan.turned(0, -1, turn), (rx, rz) = HomePlan.turned(1, 0, turn)
            guard bx * shell.near.x + bz * shell.near.z < 0 else { return nil }
            let deep = Double(turn % 2 == 0 ? q.d : q.w) * HomePlan.unit / 2 - 0.15, half = Double(turn % 2 == 0 ? q.w : q.d) * HomePlan.unit / 2 - 0.08
            let far = [-half, 0, half].map { shell.reach(at.x + rx * $0 + bx * deep, at.z + rz * $0 + bz * deep, bx, bz, story) - 0.15 }.min()!
            return far < 0.45 ? (turn, far) : nil
        }.sorted { $0.1 < $1.1 }.map(\.0)
    }

    /// Dónde queda una pieza que se lleva con el dedo: si se empuja contra un muro resbala y se queda pegada, y se pone de espaldas a él.
    /// `own`: se giró a mano junto a ese muro y no hay que tocarla.
    public func leaned(_ item: HomeItem, _ info: HomeCatalog.Item, own: Bool = false) -> HomeItem {
        guard let shell = painted, [.floor, .rug, .toy].contains(info.slot) else { return item }
        let story = item.level ?? 0
        func slid(_ item: HomeItem) -> HomeItem {
            var best = item, least = Int.max
            if shell.holds(rect(item, info), story) { return item }
            for dx in -9...9 { for dz in -9...9 where dx * dx + dz * dz < least {
                var next = item; next.x += dx; next.z += dz
                if shell.holds(rect(next, info), story) { best = next; least = dx * dx + dz * dz }
            } }
            return best
        }
        let here = slid(item), near = backs(here, info)
        // Entre dos muros, el que se está empujando; si no se empuja ninguno, el más cercano.
        func push(_ turn: Int) -> Double { let (bx, bz) = HomePlan.turned(0, -1, turn); return Double(item.x - here.x) * bx + Double(item.z - here.z) * bz }
        guard !own, !near.contains(((here.turn % 4) + 4) % 4), var turn = near.first else { return here }
        for other in near where push(other) > push(turn) { turn = other }
        // Gira sobre su centro, que es por donde se lleva cogida.
        let q = rect(item, info); var next = item; next.turn = turn
        let r = rect(next, info); next.x += Int((Double(q.w - r.w) / 2).rounded()); next.z += Int((Double(q.d - r.d) / 2).rounded())
        next = slid(next); return shell.holds(rect(next, info), story) ? next : here
    }

    /// Un punto de la pieza, girado con ella y ya en metros.
    public func point(_ local: [Double], of item: HomeItem, _ info: HomeCatalog.Item) -> (x: Double, y: Double, z: Double) {
        if info.slot == .wall || info.slot == .window, let on = painted?.hung(item, info) {
            return (on.x + on.dx * local[0] - on.dz * local[2], on.base + local[1] + Double(item.lift ?? 0) * 0.1, on.z + on.dz * local[0] + on.dx * local[2])
        }
        let at = rect(item, info).center, (x, z) = HomePlan.turned(local[0], local[2], item.turn)
        let up = painted?.rise(story(item)) ?? 0, by = nudge(item, info)
        return (at.x + x + by.x, up + local[1] + Double(item.lift ?? 0) * 0.1, at.z + z + by.z)
    }
    static func turned(_ x: Double, _ z: Double, _ turn: Int) -> (Double, Double) {
        switch ((turn % 4) + 4) % 4 {
        case 1: return (z, -x)
        case 2: return (-x, -z)
        case 3: return (-z, x)
        default: return (x, z)
        }
    }

    /// Alto de los muros a esta profundidad: enteros al fondo, bajan hacia el jardín para que se vea la casa.
    public static let wallHeight = 2.5
    public static func sideHeight(_ z: Double) -> Double {
        let k = max(0, min(1, (z + 2.3) / 2.7))
        return 1.06 + (wallHeight - 1.06) * (0.5 + 0.5 * cos(.pi * k))
    }
}

/// Lectura rápida de las cadenas del plano.
struct HomeWalls {
    let across: [UInt8], along: [UInt8]
    static let none = UInt8(ascii: "."), door = UInt8(ascii: "d"), wall = UInt8(ascii: "w"), kinds = Set(".wdrg".utf8)
    init(_ plan: HomePlan) { across = Array(plan.across.utf8); along = Array(plan.along.utf8) }
    /// Entre la columna `c` y la siguiente, en la fila `r`.
    func side(_ c: Int, _ r: Int) -> UInt8 { across[r * (HomePlan.maxCols - 1) + c] }
    /// Entre la fila `r` y la siguiente, en la columna `c`.
    func back(_ c: Int, _ r: Int) -> UInt8 { along[r * HomePlan.maxCols + c] }
}

/// Por qué un plano no vale. `item` es la pieza culpable, si la hay.
public struct HomeProblem: Codable, Equatable, Sendable {
    public enum Code: String, Codable, Sendable {
        /// Plano ilegible, fuera de la casa, encima de otra cosa, atravesada por una pared, sin pared detrás, demasiado alta, tapa la salida,
        /// falta algo imprescindible, no se llega a ella, demasiadas piezas, no es suya, estilo sin comprar.
        case broken, outside, overlap, wall, noWall, tooHigh, doorstep, missing, unreachable, crowded, notOwned, notYet, lost
    }
    public var code: Code
    public var item: Int?
    public var other: Int?
    public var what: String?
    public init(_ code: Code, item: Int? = nil, other: Int? = nil, what: String? = nil) { self.code = code; self.item = item; self.other = other; self.what = what }
}
