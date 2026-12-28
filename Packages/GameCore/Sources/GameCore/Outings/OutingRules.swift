#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Salir de casa: qué hay en cada sitio, qué se encuentra y las historias que pasan allí, un capítulo por día.
extension Balance {
    public struct OutingRules: Codable, Sendable {
        /// Algo que se puede tocar en el sitio. La posición la pone el arte (`spot_<id>`).
        public struct Spot: Codable, Equatable, Sendable {
            public var id: String
            /// Gestos posibles allí cuando hay algo que recoger.
            public var acts: [String]
        }
        public struct Loot: Codable, Equatable, Sendable {
            public var act: String
            public var gift: Reward
            public var max: Int
            public var weight: Double
            public var seasons: [Season]?
            public var night: Bool?
        }
        public struct Place: Codable, Equatable, Sendable, Identifiable {
            public var id: String
            public var stage: LifeStage
            public var level: Int
            public var spots: [Spot]
            public var loot: [Loot]
            /// Tiene puestos donde comprar y vender.
            public var market: Bool?
        }
        public struct Task: Codable, Equatable, Sendable {
            public var at: String
            public var act: String
            /// Lo que hay que llevar: un material, `crop` (lo que sea del huerto) o `dish` (un plato hecho en casa).
            public var bring: [String: Int]?
            /// Hace falta saber alguna canción de las ranas.
            public var song: Bool?
        }
        public struct Chapter: Codable, Equatable, Sendable {
            public var id: String
            public var night: Bool?
            public var tasks: [Task]
        }
        public struct Story: Codable, Equatable, Sendable, Identifiable {
            public var id: String
            public var place: String
            public var level: Int
            /// Pieza para la casa que se trae al terminar.
            public var prize: String
            public var chapters: [Chapter]
        }
        public struct Market: Codable, Equatable, Sendable {
            public var wants: Int
            public var offers: Int
            /// Cuánto paga de más por lo que hoy busca, y a cuánto vende.
            public var pay: Double
            public var price: Double
            public var materialPrice: Int
            /// Descuento del mueble del día, cuando el puesto cerrado ya ha abierto.
            public var pieceOff: Double
            public var stall: String
        }

        public var minutes: Double
        public var energyNeed: Double
        public var energyCost: Double
        /// Cosas que da tiempo a mirar en un paseo, y una más por historia terminada allí.
        public var steps: Int
        public var spotsOpen: Int
        /// Días entre dos historias del mismo sitio.
        public var restDays: Int
        public var happiness: Double
        public var stimulation: Double
        public var bondXP: Double
        public var chapterXP: Int
        public var storyXP: Int
        public var storySeeds: Int
        public var findChance: Double
        public var market: Market
        public var places: [Place]
        public var stories: [Story]

        public static let acts: Set<String> = ["look", "pick", "dig", "shake", "clean", "build", "give", "follow", "play", "light", "sweep", "paint", "plant", "feed", "ride"]

        public func validate(_ catalog: Catalog, _ life: LifeRules) -> [String] {
            var out: [String] = []
            if minutes <= 0 || steps < 1 || spotsOpen < steps { out.append("salidas: paseo") }
            for place in places {
                let ids = Set(place.spots.map(\.id))
                if ids.count != place.spots.count || place.spots.count < spotsOpen { out.append("salidas: sitios de \(place.id)") }
                for spot in place.spots { for act in spot.acts where !place.loot.contains(where: { $0.act == act && $0.seasons == nil && $0.night == nil }) { out.append("salidas: nada que \(act) en \(place.id)") } }
                for item in place.loot {
                    let known: Bool
                    switch item.gift.kind {
                    case .food: known = catalog.food(item.gift.what) != nil
                    case .packet: known = life.crops.contains { $0.id == item.gift.what }
                    case .material: known = life.materials.contains(item.gift.what)
                    case .piece: known = catalog.home.item(item.gift.what) != nil
                    case .seeds: known = true
                    }
                    if !known || item.max < item.gift.amount || item.weight <= 0 { out.append("salidas: \(item.gift.what)") }
                }
            }
            for story in stories {
                guard let place = places.first(where: { $0.id == story.place }) else { out.append("salidas: sitio de \(story.id)"); continue }
                if catalog.home.item(story.prize) == nil { out.append("salidas: premio \(story.prize)") }
                if story.chapters.isEmpty { out.append("salidas: \(story.id) vacía") }
                for chapter in story.chapters {
                    if chapter.tasks.isEmpty { out.append("salidas: \(chapter.id) vacío") }
                    for task in chapter.tasks {
                        if !place.spots.contains(where: { $0.id == task.at }) { out.append("salidas: \(chapter.id) en \(task.at)") }
                        if !OutingRules.acts.contains(task.act) { out.append("salidas: gesto \(task.act)") }
                        for key in (task.bring ?? [:]).keys where !life.materials.contains(key) && key != "crop" && key != "dish" { out.append("salidas: llevar \(key)") }
                    }
                }
            }
            if !stories.contains(where: { $0.id == market.stall }) { out.append("salidas: puesto") }
            return out
        }
    }
}
