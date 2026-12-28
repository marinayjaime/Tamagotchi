#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Los juegos que se hacen con ella: pescar, cocinar, cantar con las ranas, y bañarla y cepillarle los dientes con el dedo.
extension Balance {
    public struct ActiveRules: Codable, Sendable {
        public var fishing: FishingRules
        public var cooking: CookingRules
        public var choir: ChoirRules
        public var bath: HandCareRules
        public var teeth: HandCareRules
        /// Vínculo y consuelo de más cuando se hace con el dedo en vez de mandarla sola.
        public var handBondXP: Double
        public var handComfort: Double
    }

    public struct FishingRules: Codable, Equatable, Sendable {
        public struct Species: Codable, Equatable, Sendable, Identifiable {
            public var id: String
            public var weight: Double
            /// Cuándo se deja ver. Sin nada, siempre.
            public var seasons: [Season]?
            public var skies: [SkyKind]?
            /// Verdadero: solo con poca luz. Falso: solo de día.
            public var night: Bool?
            public var sizeMin: Double
            public var sizeMax: Double
            public var points: Double
            /// Cuánto tira y cuánto duran los tirones y los descansos.
            public var pull: Double
            public var pullSeconds: Double
            public var restSeconds: Double
            /// Toques falsos antes de picar de verdad y tiempo para reaccionar.
            public var nibbles: Int
            public var window: Double
            public var speed: Double
        }
        public var seconds: Double
        public var fish: Int
        public var species: [Species]
        /// Dónde ha de caer el corcho: más cerca asusta, más lejos no lo ven.
        public var scare: Double
        public var sense: Double
        public var reel: Double
        public var slack: Double
        public var strain: Double
        public var relief: Double
        public var newBonus: Int
        public var recordBonus: Int
    }

    public struct CookingRules: Codable, Equatable, Sendable {
        /// Cortes por ingrediente: los de base y uno más cada tantos niveles de receta.
        public var cuts: Int
        public var cutsPerLevels: Int
        public var cutsMax: Int
        public var cutPerfect: Double
        public var cutGood: Double
        public var stirSeconds: Double
        public var heatSeconds: Double
        public var heatWidth: Double
        public var pinches: Int
        /// Calidad (0 a 1) que pide cada estrella.
        public var stars: [Double]
        /// Minutos de oficio que gana en la cocina.
        public var craftMinutes: Double
    }

    public struct ChoirRules: Codable, Equatable, Sendable {
        public var beat: Double
        public var tries: Int
        public var perfect: Double
        public var good: Double
        public var stars: [Double]
        /// Canciones que recuerda.
        public var songsMax: Int
    }

    public struct HandCareRules: Codable, Equatable, Sendable {
        public var cells: Int
        /// Cuánto hay que frotar cada sitio y cuánto tarda en aclararse.
        public var rub: Double
        public var rinseSeconds: Double
        /// Lo que puede avanzar por segundo, por rápido que vaya el dedo.
        public var maxPerSecond: Double
    }
}

extension Balance.ActiveRules {
    public func validate() -> [String] {
        var out: [String] = []
        let f = fishing, k = cooking, c = choir
        if Set(f.species.map(\.id)).count != f.species.count { out.append("pesca: especies repetidas") }
        for s in f.species where s.weight <= 0 || s.sizeMin <= 0 || s.sizeMax <= s.sizeMin || s.points <= 0 || s.pull <= 0 || s.window <= 0.2 || s.pullSeconds <= 0 || s.restSeconds <= 0 || s.speed <= 0 || s.nibbles < 0 {
            out.append("pesca: \(s.id) con números imposibles")
        }
        // En cualquier momento del año, con cualquier tiempo, tiene que haber variedad en el agua.
        for season in Season.allCases { for sky in SkyKind.allCases { for night in [false, true] where f.open(season: season, sky: sky, night: night).count < 4 { out.append("pesca: casi sin peces en \(season.rawValue) con \(sky.rawValue)") } } }
        if f.seconds < 30 || f.fish < 2 || f.scare <= 0 || f.sense <= f.scare || f.reel <= 0 || f.strain <= 0 || f.relief <= 0 { out.append("pesca: reglas imposibles") }
        if k.cuts < 1 || k.cutsMax < k.cuts || k.cutPerfect <= 0 || k.cutGood <= k.cutPerfect || k.stirSeconds <= 0 || k.heatSeconds <= 0 || !(0.05...0.9).contains(k.heatWidth) || k.pinches < 1 || k.stars.count != 3 || k.stars != k.stars.sorted() { out.append("cocina: reglas imposibles") }
        if c.beat <= 0.1 || c.tries < 1 || c.perfect <= 0 || c.good <= c.perfect || c.stars.count != 3 || c.stars != c.stars.sorted() || c.songsMax < 1 { out.append("coro: reglas imposibles") }
        for h in [bath, teeth] where h.cells < 1 || h.rub <= 0 || h.rinseSeconds <= 0 || h.maxPerSecond <= 0 { out.append("cuidado a mano: reglas imposibles") }
        return out
    }
}

extension Balance.FishingRules {
    /// Lo que nada ahora mismo en el estanque.
    public func open(season: Season, sky: SkyKind, night: Bool) -> [Species] {
        species.filter { $0.seasons?.contains(season) ?? true && $0.skies?.contains(sky) ?? true && ($0.night.map { $0 == night } ?? true) }
    }
}
