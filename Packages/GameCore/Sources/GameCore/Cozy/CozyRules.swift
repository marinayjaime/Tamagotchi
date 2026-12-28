#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Las reglas del juego tranquilo: plantación, tiendas, ampliaciones y encargos. Los números, en `cozy.json`.
public struct CozyRules: Codable, Sendable {
    public struct Farm: Codable, Sendable {
        public struct Basket: Codable, Sendable { public var harvests: Int, price: Int }
        public struct Crop: Codable, Sendable { public var id: String, minutes: Double, seeds: Int, price: Int }
        /// Lo que cuesta cada parcela; las primeras, nada.
        public var plots: [Int]
        /// Cuántas cosechas se guardan sin recoger.
        public var baskets: [Basket]
        public var crops: [Crop]
    }
    public struct Wild: Codable, Sendable { public var hours: Double, max: Int, seeds: [Int], again: [Int] }
    public struct Economy: Codable, Sendable {
        public var start: Int
        public var sellShare: Double
        public var orderExtra: Double
        public var orderDays: [String: Double]
    }
    public struct Home: Codable, Sendable {
        public struct Level: Codable, Sendable { public var cols: Int, rows: Int, pieces: Int, price: Int, hours: Double }
        public var levels: [Level]
    }
    public struct Shop: Codable, Sendable, Identifiable {
        public struct Fixture: Codable, Sendable { public var kind: String, x: Int, z: Int, turn: Int }
        public var id: String
        public var keeper: String
        public var biome: String
        /// Horas en las que está quien atiende. Pasadas las 24, sigue en la madrugada.
        public var open: Int
        public var close: Int
        public var cols: Int
        public var rows: Int
        public var floor: String
        public var paper: String
        /// Lo que hay el día que se descubre; la última es la pieza estrella.
        public var first: [String]
        /// Dónde se cuelga lo que va en la pared, por orden: donde la lámina tiene pared lisa, no una ventana ni una cortina.
        public struct Hook: Codable, Sendable { public var x: Int, z: Int, turn: Int, lift: Int }
        public var walls: [Hook]
        /// Los muebles de la tienda: no se venden.
        public var fixtures: [Fixture]
    }
    public struct Shops: Codable, Sendable {
        public var weights: [String: Double]
        /// Piezas corrientes al día en cada tienda. Además hay una estrella, que cuesta al menos `starFrom` y siempre más que las otras.
        public var daily: Int
        public var starFrom: Int
        /// Lo que gana de peso una pieza por cada día sin salir, y lo que tira algo que aún no se tiene.
        public var unseen: Double
        public var unowned: Double
        public var list: [Shop]
    }
    public struct Errand: Codable, Sendable { public var seeds: Int, perHeart: Int, gapHours: Double, gather: [Int] }
    public struct Work: Codable, Sendable { public var id: String, price: Int, hours: Double }
    public struct Garden: Codable, Sendable { public var spots: Int }
    public struct Away: Codable, Sendable { public var fromDay: Double, gapHours: [Double], minutes: [Double], chance: Double }
    public struct Visits: Codable, Sendable { public var gapHours: [Double], minutes: Double, giftChance: Double, seeds: [Int] }
    public struct Friends: Codable, Sendable { public var chat: Int, errand: Int }
    public struct Pace: Codable, Sendable { public var perDay: Int, gapHours: Double }

    public var farm: Farm
    public var wild: Wild
    public var economy: Economy
    public var home: Home
    public var shops: Shops
    public var errand: Errand
    public var stages: [String: Double]
    public var works: [Work]
    public var garden: Garden
    public var away: Away
    public var visits: Visits
    public var friends: Friends
    public var stories: Pace

    #if !os(WASI)
    public static func load() throws -> (CozyRules, StoryBook) {
        func data(_ name: String) throws -> Data {
            guard let url = Bundle.module.url(forResource: name, withExtension: "json") else { throw GameError.contentMissing(name) }
            return try Data(contentsOf: url)
        }
        return (try JSONDecoder().decode(CozyRules.self, from: data("cozy")), try JSONDecoder().decode(StoryBook.self, from: data("story")))
    }
    #endif

    public func shop(_ id: String) -> Shop? { shops.list.first { $0.id == id } }

    public func validate(_ balance: Balance, _ catalog: Catalog, _ book: StoryBook) -> [String] {
        var out: [String] = []
        if farm.plots.first != 0 || farm.plots != farm.plots.sorted() || farm.baskets.first?.price != 0 || farm.crops.first?.price != 0 { out.append("plantación: sin nada de salida") }
        for crop in farm.crops where crop.minutes <= 0 || crop.seeds <= 0 || !balance.life.crops.contains(where: { $0.id == crop.id }) { out.append("plantación: \(crop.id)") }
        for (a, b) in zip(farm.crops, farm.crops.dropFirst()) where b.minutes <= a.minutes || b.seeds <= a.seeds || b.price <= a.price { out.append("plantación: \(b.id) no mejora a \(a.id)") }
        if wild.seeds.count != 4 || wild.again.count != 4 || wild.max < 1 || wild.hours <= 0 { out.append("hallazgos sueltos") }
        for (a, b) in zip(home.levels, home.levels.dropFirst()) where b.cols < a.cols || b.rows < a.rows || b.pieces <= a.pieces || b.price <= a.price { out.append("casa: ampliaciones") }
        for shop in shops.list {
            let own = Set(catalog.home.items.filter { $0.shop == shop.id }.map(\.id))
            let sold = catalog.home.items.filter { $0.shop == shop.id && $0.season == nil }, stars = sold.filter { $0.price >= shops.starFrom }
            if stars.count < 2 || sold.count - stars.count <= shops.daily { out.append("tienda \(shop.id): pocas piezas") }
            if shop.first.count != shops.daily + 1 || !stars.contains(where: { $0.id == shop.first.last }) { out.append("tienda \(shop.id): primer día") }
            for id in shop.first where !own.contains(id) { out.append("tienda \(shop.id): no vende \(id)") }
            for one in shop.fixtures where catalog.home.item(one.kind) == nil { out.append("tienda \(shop.id): mueble \(one.kind)") }
            if !balance.village.neighbours.contains(where: { $0.id == shop.keeper }) { out.append("tienda \(shop.id): sin quien atienda") }
            if !catalog.home.floors.contains(where: { $0.id == shop.floor }) || !catalog.home.papers.contains(where: { $0.id == shop.paper }) { out.append("tienda \(shop.id): suelo o papel") }
        }
        for item in catalog.home.items where shop(item.shop ?? "") == nil || shops.weights[item.rarity ?? ""] == nil || item.set == nil { out.append("catálogo: \(item.id) sin tienda, rareza o colección") }
        for work in works where !balance.life.projects.contains(where: { $0.id == work.id }) { out.append("obras: \(work.id)") }
        for stage in LifeStage.allCases where stage != .egg && stage != .veteran && stages[stage.rawValue] == nil { out.append("edades: \(stage.rawValue)") }
        return out + book.validate(self, balance, catalog)
    }
}

/// Una escena, una carta o un recuerdo que espera su momento. Lo que se dice está en los textos; aquí, cuándo pasa y qué deja.
public struct Story: Codable, Sendable, Identifiable {
    public enum Kind: String, Codable, Sendable { case scene, letter }
    public struct Gift: Codable, Sendable {
        public var seeds: Int?
        public var piece: String?
        /// Sitios que se abren (`shop.cafe`, `forest`, `home.moka`) y biomas que salen en el mapa.
        public var open: [String]?
        public var biome: String?
        /// Amistades que empiezan, y cariño que suma quien la cuenta.
        public var meet: [String]?
        public var points: Int?
        /// Su casa estrena algo.
        public var chapter: Bool?
    }
    public var id: String
    public var kind: Kind
    public var who: String?
    /// Dónde ocurre: `home`, `garden`, `plaza`, `forest`, `beach`, `shop.cafe`, `home.moka`…
    public var at: String?
    /// Días desde que se empezó.
    public var day: Double?
    public var after: [String]?
    public var hearts: [String: Int]?
    public var piece: String?
    public var pieces: Int?
    public var level: Int?
    public var stage: LifeStage?
    public var season: Season?
    public var sky: [SkyKind]?
    public var phase: [DayPhase]?
    /// Va con la historia principal: no cuenta para el ritmo diario.
    public var free: Bool?
    public var give: Gift?
}

public struct StoryBook: Codable, Sendable {
    public var stories: [Story]
    public init(stories: [Story] = []) { self.stories = stories }

    func validate(_ rules: CozyRules, _ balance: Balance, _ catalog: Catalog) -> [String] {
        var out: [String] = []
        let ids = Set(stories.map(\.id)), folk = Set(balance.village.neighbours.map(\.id))
        if ids.count != stories.count { out.append("historias repetidas") }
        for one in stories {
            for id in one.after ?? [] where !ids.contains(id) { out.append("historia \(one.id): espera a \(id)") }
            for who in [one.who].compactMap({ $0 }) + (one.give?.meet ?? []) + (one.hearts.map { Array($0.keys) } ?? []) where !folk.contains(who) { out.append("historia \(one.id): \(who)") }
            for piece in [one.piece, one.give?.piece].compactMap({ $0 }) where catalog.home.item(piece) == nil { out.append("historia \(one.id): pieza \(piece)") }
            for place in [one.at].compactMap({ $0 }) + (one.give?.open ?? []) where !CozyRules.isPlace(place, rules, folk) { out.append("historia \(one.id): sitio \(place)") }
            if one.kind == .scene, one.at == nil { out.append("historia \(one.id): sin sitio") }
        }
        return out
    }
}

extension CozyRules {
    static let outdoors = ["plaza", "forest", "beach"]
    static func isPlace(_ id: String, _ rules: CozyRules, _ folk: Set<String>) -> Bool {
        if ["home", "garden"].contains(id) || outdoors.contains(id) { return true }
        if id.hasPrefix("shop.") { return rules.shop(String(id.dropFirst(5))) != nil }
        return id.hasPrefix("home.") && folk.contains(String(id.dropFirst(5)))
    }
}
