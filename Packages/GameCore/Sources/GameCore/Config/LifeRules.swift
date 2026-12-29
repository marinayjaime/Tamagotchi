#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Oficios en los que mejora con la práctica.
public enum Craft: String, Codable, CaseIterable, Sendable { case garden, build, cook, art, music, letters, nature, home }

/// Qué resuelve una actividad al terminar. `none` solo entretiene.
public enum LifeJob: String, Codable, CaseIterable, Sendable {
    case none, till, sow, water, weed, harvest, compost, gather, build, cook, paint, sweep
}

extension Balance {
    /// Vida propia: lo que hace sola, el huerto, la cocina y las obras del jardín.
    public struct LifeRules: Codable, Sendable {
        public struct Activity: Codable, Sendable, Identifiable {
            public var id: String
            public var craft: Craft
            public var job: LifeJob
            /// Anclas donde puede hacerla. `plot` y `site` son el bancal y la obra que toquen.
            public var at: [String]
            public var weight: Double
            public var minStage: LifeStage
            public var phases: [DayPhase]?
            public var traits: [TraitKind]
            public var cooldownHours: Double
            /// Efecto en las necesidades por hora de actividad.
            public var needs: [String: Double]
            /// Representación: clip de trabajo, lo que lleva en la mano, lo que monta en el suelo y la secuencia que repite.
            public var clip: String
            public var hold: String?
            public var set: String?
            public var beats: [String]
            /// La ilustración entera que lo cuenta (`ArtDirectionPoses/player`).
            public var pose: String?
            /// Solo con este tiempo, en estas estaciones, o con al menos esta nieve o estos charcos.
            public var sky: [SkyKind]?
            public var seasons: [Season]?
            public var snow: Double?
            public var wet: Double?
        }
        public struct Crop: Codable, Sendable, Identifiable {
            public var id: String
            /// Alimento que se recoge.
            public var food: String
            public var hours: Double
            public var yieldMin: Int
            public var yieldMax: Int
            /// Nivel de huerto con el que se aprende.
            public var level: Int
            public var price: Int
            /// Estaciones en las que crece más deprisa, y la única en la que se puede sembrar, si es de temporada.
            public var likes: [Season]?
            public var season: Season?
        }
        public struct Recipe: Codable, Sendable, Identifiable {
            public var id: String { food }
            public var food: String
            public var uses: [String: Int]
            public var level: Int
        }
        public struct Project: Codable, Sendable, Identifiable {
            public var id: String
            public var sessions: Int
            public var materials: [String: Int]
            public var level: Int
        }
        /// Trabaja a ratos cortos si hay alguien mirando y a ratos largos si no.
        public var presenceMinutes: Double
        public var presentMin: Double
        public var presentMax: Double
        public var presentRestMin: Double
        public var presentRestMax: Double
        public var awayMin: Double
        public var awayMax: Double
        public var awayRestMin: Double
        public var awayRestMax: Double
        /// Lo que le queda, como mucho, de lo que estuviera haciendo cuando alguien llega.
        public var arriveMinutes: Double
        public var recentCount: Int
        public var recentFactor: Double
        public var urgentFactor: Double
        /// Minutos de práctica para el nivel n: `craftMinutes · n²`.
        public var craftMinutes: Double
        public var craftMax: Int
        public var craftXP: Int
        public var plots: Int
        /// Nivel del hogar con el que se abre cada bancal de más.
        public var morePlots: [Int]
        public var dryHours: Double
        public var dryGrowth: Double
        public var weedMinHours: Double
        public var weedMaxHours: Double
        public var weedGrowth: Double
        public var compostGrowth: Double
        public var compostYield: Int
        /// Lo maduro espera este rato por si quiere cogerlo quien juega.
        public var ripeWaitHours: Double
        /// Lo que cuesta preparar un bancal.
        public var tillCost: [String: Int]
        /// Parte del tiempo de cultivo mal atendida que admite cada estrella, de tres a una.
        public var starShares: [Double]
        /// De que la cosecha deje un sobre con el mejor cuidado.
        public var seedBackChance: Double
        /// De volver con un sobre en vez de material, y lo mismo si se le ha pedido.
        public var gatherSeedChance: Double
        public var askedSeedChance: Double
        public var askedFactor: Double
        public var starterMaterials: [String: Int]
        public var starterSeeds: [String: Int]
        public var wildCrops: [String]
        public var materials: [String]
        public var gatherMin: Int
        public var gatherMax: Int
        public var materialMax: Int
        public var foodMax: Int
        public var projectXP: Int
        public var artworksMax: Int
        public var subjects: [String]
        public var activities: [Activity]
        public var crops: [Crop]
        public var recipes: [Recipe]
        public var projects: [Project]

        /// Bancales abiertos con ese nivel del hogar.
        public func plots(at level: Int) -> Int { plots + morePlots.filter { $0 <= level }.count }

        func validate(_ catalog: Catalog?) -> [String] {
            var out: [String] = []
            if activities.isEmpty { return out }
            func unique(_ ids: [String], _ what: String) { if Set(ids).count != ids.count { out.append("life: \(what) repetidos") } }
            unique(activities.map(\.id), "actividades"); unique(crops.map(\.id), "cultivos"); unique(recipes.map(\.food), "recetas"); unique(projects.map(\.id), "obras")
            if presentMin <= 0 || presentMax < presentMin || awayMin <= 0 || awayMax < awayMin || presentRestMin <= 0 || awayRestMin <= 0 || awayRestMax < awayRestMin || presentRestMax < presentRestMin { out.append("life: ritmo imposible") }
            if plots < 1 || dryHours <= 0 || weedMinHours <= 0 || weedMaxHours < weedMinHours || craftMinutes <= 0 || craftMax < 1 { out.append("life: huerto u oficios imposibles") }
            if morePlots != morePlots.sorted() || morePlots.contains(where: { $0 < 2 }) { out.append("life: bancales de más imposibles") }
            for item in activities {
                if item.at.isEmpty || item.weight <= 0 || item.beats.isEmpty { out.append("life: \(item.id) incompleta") }
                for need in item.needs.keys where NeedKind(rawValue: need) == nil { out.append("life: \(item.id) usa la necesidad \(need)") }
            }
            for job in LifeJob.allCases where job != .none && activities.filter({ $0.job == job }).count != 1 { out.append("life: \(job.rawValue) debe tener una actividad") }
            let known = Set(crops.map(\.id))
            for (id, cost) in tillCost where !materials.contains(id) || cost > materialMax { out.append("life: cavar cuesta un \(id) imposible") }
            if starShares.count != 3 || starShares != starShares.sorted() { out.append("life: estrellas imposibles") }
            for id in Array(starterSeeds.keys) + wildCrops where !known.contains(id) { out.append("life: cultivo desconocido \(id)") }
            for item in crops where item.hours <= 0 || item.yieldMin < 1 || item.yieldMax < item.yieldMin { out.append("life: cultivo \(item.id) imposible") }
            for item in projects where item.sessions < 1 || item.materials.keys.contains(where: { !materials.contains($0) }) || item.materials.values.contains(where: { $0 > materialMax }) { out.append("life: obra \(item.id) imposible") }
            for item in recipes where item.uses.isEmpty || item.uses.keys.contains(where: { !known.contains($0) }) { out.append("life: receta \(item.food) imposible") }
            if let catalog {
                for food in crops.map(\.food) + recipes.map(\.food) where catalog.food(food)?.homemade != true { out.append("life: falta el alimento casero \(food)") }
            }
            return out
        }
    }
}
