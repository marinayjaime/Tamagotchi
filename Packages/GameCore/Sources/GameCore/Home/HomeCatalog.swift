#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Muebles, suelos y papeles que existen, con su huella en casillas pequeñas (30 cm). Sale de `ArtStudio/homekit.py`, junto con los modelos.
public struct HomeCatalog: Codable, Sendable {
    /// Dónde va una pieza: en el suelo, tumbada (alfombra), en la pared, de hueco en la pared, encima de otra o suelta para jugar.
    public enum Slot: String, Codable, Sendable { case floor, rug, wall, window, top, toy }
    public enum Side: String, Codable, Sendable { case front, around, left }
    public struct Use: Codable, Sendable {
        public var role: String
        public var side: Side
        /// Dónde se sube, respecto al centro de la pieza.
        public var seat: [Double]?
    }
    /// Nivel de lo que no se compra: se trae al terminar una historia de fuera.
    public static let souvenir = 99
    public struct Item: Codable, Sendable, Identifiable {
        public var id: String
        public var cat: String
        public var slot: Slot
        public var level: Int
        public var price: Int
        public var charm: Int
        public var w: Int
        public var d: Int
        public var y0: Double
        public var y1: Double
        public var uses: [Use]
        public var tops: [[Double]]?
        public var lamp: [Double]?
        public var shower: [Double]?
        /// Rareza, tienda que la trae, colección, estación en la que sale y si puede ir al jardín.
        public var rarity: String?
        public var shop: String?
        public var set: String?
        public var season: Season?
        public var outdoor: Bool?
    }
    public struct Cover: Codable, Sendable, Identifiable {
        public var id: String
        public var level: Int
        public var price: Int
    }
    public var items: [Item]
    public var floors: [Cover]
    public var papers: [Cover]
    /// Una casa puede estar vacía: nada es imprescindible.
    public var bare = false
    private var index: [String: Int]

    enum CodingKeys: String, CodingKey { case items, floors, papers }
    public init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: CodingKeys.self)
        items = try box.decode([Item].self, forKey: .items)
        floors = try box.decode([Cover].self, forKey: .floors)
        papers = try box.decode([Cover].self, forKey: .papers)
        index = Dictionary(items.enumerated().map { ($1.id, $0) }, uniquingKeysWith: { a, _ in a })
    }
    public init() { items = []; floors = []; papers = []; index = [:] }

    public func item(_ id: String) -> Item? { index[id].map { items[$0] } }
    /// Letra con la que un suelo o un papel se escribe en el plano: su orden en el catálogo.
    public static func letter(_ index: Int) -> UInt8 { UInt8(ascii: "a") + UInt8(index) }
    public func floor(_ letter: UInt8) -> Cover? { cover(letter, floors) }
    public func paper(_ letter: UInt8) -> Cover? { cover(letter, papers) }
    private func cover(_ letter: UInt8, _ list: [Cover]) -> Cover? {
        let i = Int(letter) - Int(UInt8(ascii: "a"))
        return list.indices.contains(i) ? list[i] : nil
    }

    func validate() -> [String] {
        var out: [String] = []
        if items.isEmpty { return out }
        if Set(items.map(\.id)).count != items.count { out.append("home: piezas repetidas") }
        for item in items {
            if item.w < 1 || item.d < 1 || item.w > 12 || item.d > 12 || item.price < 0 || item.charm < 0 || item.y1 <= item.y0 - 0.01 { out.append("home: \(item.id) imposible") }
            if (item.tops ?? []).contains(where: { $0.count != 3 }) || item.uses.contains(where: { ($0.seat?.count ?? 3) != 3 }) { out.append("home: \(item.id) con puntos mal escritos") }
        }
        for role in HomePlan.essentials where !items.contains(where: { $0.level == 1 && $0.uses.contains { $0.role == role } }) { out.append("home: nadie sirve de \(role) al empezar") }
        if floors.count > 26 || papers.count > 26 || floors.first?.level != 1 || papers.first?.level != 1 { out.append("home: suelos o papeles imposibles") }
        return out
    }
}

extension Balance {
    /// Niveles del hogar, estancias y precios de obra.
    public struct HomeRules: Codable, Sendable {
        public struct Level: Codable, Sendable {
            /// Tamaño en casillas de 60 cm.
            public var cols: Int
            public var rows: Int
            /// Cuántas piezas caben.
            public var pieces: Int
            /// Lo que pide para subir hasta aquí: encanto y estrellas de la casa, semillas, material y horas de obra.
            public var charm: Int
            public var stars: Int
            public var seeds: Int
            public var materials: [String: Int]
            public var hours: Double
        }
        public struct Room: Codable, Sendable, Identifiable {
            public var id: String
            /// Tiene que haber algo que sirva para esto.
            public var roles: [String]
            /// Categoría propia de la estancia y cuántas piezas suyas hacen falta como mínimo.
            public var cat: String
            public var least: Int
        }
        public var levels: [Level]
        public var rooms: [Room]
        /// Encanto que pide cada estrella.
        public var starCharm: [Double]
        /// Lo que cuenta en una estancia el encanto de lo que no es suyo, y lo que pierde por cada estancia con la que comparte sitio.
        public var guestShare: Double
        public var sharedLoss: Double
        /// Semillas por cada tramo nuevo de pared de 60 cm.
        public var wallPrice: Int
        /// Parte del precio que se recupera al vender.
        public var sellShare: Double
        /// Ventaja por cada estrella de su estancia.
        public var perStar: Double

        func validate(_ catalog: Catalog?) -> [String] {
            var out: [String] = []
            guard let first = levels.first else { return ["home: sin niveles"] }
            if first.seeds != 0 || first.hours != 0 { out.append("home: el primer nivel se tiene de salida") }
            for (a, b) in zip(levels, levels.dropFirst()) where b.cols < a.cols || b.rows < a.rows || b.pieces < a.pieces || b.charm < a.charm || b.seeds <= a.seeds || b.hours <= 0 { out.append("home: niveles desordenados") }
            for level in levels where level.cols > HomePlan.maxCols || level.rows > HomePlan.maxRows || level.cols % 2 == 0 || level.cols < 7 || level.rows < 6 { out.append("home: tamaño imposible") }
            if starCharm.count != 5 || starCharm != starCharm.sorted() || !(0...1).contains(guestShare) || !(0...0.5).contains(sharedLoss) || wallPrice < 0 || !(0...1).contains(sellShare) || !(0...0.1).contains(perStar) { out.append("home: reglas imposibles") }
            if let catalog, !catalog.home.items.isEmpty {
                let cats = Set(catalog.home.items.map(\.cat))
                for room in rooms where !cats.contains(room.cat) { out.append("home: estancia \(room.id) sin piezas") }
                for item in catalog.home.items where item.level != HomeCatalog.souvenir && (item.level > levels.count || item.level < 1) { out.append("home: \(item.id) no se consigue nunca") }
            }
            return out
        }
    }
}
