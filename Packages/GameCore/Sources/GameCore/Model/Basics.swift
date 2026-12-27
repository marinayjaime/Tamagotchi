#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum Lineage: String, Codable, CaseIterable, Sendable {
    case brumal, nacar, lucero
}

public enum LifeStage: String, Codable, CaseIterable, Sendable, Comparable {
    case egg, newborn, baby, child, juvenile, teen, youngAdult, adult, veteran

    public var order: Int { LifeStage.allCases.firstIndex(of: self) ?? 0 }
    public static func < (lhs: LifeStage, rhs: LifeStage) -> Bool { lhs.order < rhs.order }
}

/// Escalón del catálogo de formas. Varias etapas vitales comparten forma y cambian de tamaño.
public enum FormTier: String, Codable, CaseIterable, Sendable {
    case neonatal, infantile, juvenile, adult, special

    public static func tier(for stage: LifeStage) -> FormTier? {
        switch stage {
        case .egg: return nil
        case .newborn, .baby: return .neonatal
        case .child: return .infantile
        case .juvenile, .teen: return .juvenile
        case .youngAdult, .adult, .veteran: return .adult
        }
    }
}

public enum CareMode: String, Codable, CaseIterable, Sendable {
    case serene, standard, challenge
}

public enum NeedKind: String, Codable, CaseIterable, Sendable {
    case satiety, hydration, energy, happiness, hygiene, comfort, social, health, stimulation, bathroom
}

public enum NeedBand: String, Codable, Sendable, Comparable {
    case critical, low, attention, good, great

    public var order: Int {
        switch self {
        case .critical: return 0
        case .low: return 1
        case .attention: return 2
        case .good: return 3
        case .great: return 4
        }
    }
    public static func < (lhs: NeedBand, rhs: NeedBand) -> Bool { lhs.order < rhs.order }
}

/// Necesidades 0–100 (100 = óptimo). Se guardan como Double y solo se redondean al mostrar.
public struct Needs: Codable, Equatable, Sendable {
    public var satiety: Double
    public var hydration: Double
    public var energy: Double
    public var happiness: Double
    public var hygiene: Double
    public var comfort: Double
    public var social: Double
    public var health: Double
    public var stimulation: Double
    public var bathroom: Double

    public init(all value: Double = 100) {
        let v = value.clamped(0, 100)
        satiety = v; hydration = v; energy = v; happiness = v; hygiene = v
        comfort = v; social = v; health = v; stimulation = v; bathroom = v
    }

    public subscript(kind: NeedKind) -> Double {
        get {
            switch kind {
            case .satiety: return satiety
            case .hydration: return hydration
            case .energy: return energy
            case .happiness: return happiness
            case .hygiene: return hygiene
            case .comfort: return comfort
            case .social: return social
            case .health: return health
            case .stimulation: return stimulation
            case .bathroom: return bathroom
            }
        }
        set {
            let v = newValue.clamped(0, 100)
            switch kind {
            case .satiety: satiety = v
            case .hydration: hydration = v
            case .energy: energy = v
            case .happiness: happiness = v
            case .hygiene: hygiene = v
            case .comfort: comfort = v
            case .social: social = v
            case .health: health = v
            case .stimulation: stimulation = v
            case .bathroom: bathroom = v
            }
        }
    }

    /// Media de las necesidades salvo salud: mide el cuidado reciente.
    public var wellbeing: Double {
        let kinds = NeedKind.allCases.filter { $0 != .health }
        return kinds.reduce(0) { $0 + self[$1] } / Double(kinds.count)
    }

    public var isValid: Bool {
        NeedKind.allCases.allSatisfy { self[$0].isFinite && self[$0] >= 0 && self[$0] <= 100 }
    }
}

public enum TraitKind: String, Codable, CaseIterable, Sendable {
    case sociability, curiosity, vigor, creativity, patience, courage, independence
    case order, sensitivity, perseverance, empathy, humor, exploration, nature
}

/// Rasgos latentes 0–100. Cambian despacio con la experiencia; nunca por una sola acción.
public struct Traits: Codable, Equatable, Sendable {
    public var values: [String: Double]

    public init(values: [String: Double] = [:]) { self.values = values }

    public subscript(kind: TraitKind) -> Double {
        get { values[kind.rawValue] ?? 50 }
        set { values[kind.rawValue] = newValue.clamped(0, 100) }
    }

    public mutating func nudge(_ kind: TraitKind, by delta: Double) {
        self[kind] = self[kind] + delta
    }

    /// Rasgos ordenados de mayor a menor (desempate estable por nombre).
    public var ranked: [TraitKind] {
        TraitKind.allCases.sorted {
            let a = self[$0], b = self[$1]
            return a == b ? $0.rawValue < $1.rawValue : a > b
        }
    }
}

public enum Archetype: String, Codable, CaseIterable, Sendable {
    case curious, calm, joker, protector, artist, adventurer, dreamer, active
    case methodical, sociable, shy, explorer, tender, tenacious

    /// Rasgos (con signo) que definen cada arquetipo. Se elige el de mayor afinidad: emerge, no se asigna.
    var signature: [(TraitKind, Double)] {
        switch self {
        case .curious: return [(.curiosity, 1), (.exploration, 0.4)]
        case .calm: return [(.patience, 1), (.vigor, -0.6)]
        case .joker: return [(.humor, 1), (.sociability, 0.4)]
        case .protector: return [(.empathy, 0.8), (.courage, 0.8)]
        case .artist: return [(.creativity, 1), (.sensitivity, 0.4)]
        case .adventurer: return [(.courage, 0.9), (.exploration, 0.7)]
        case .dreamer: return [(.sensitivity, 0.8), (.creativity, 0.5), (.vigor, -0.3)]
        case .active: return [(.vigor, 1), (.perseverance, 0.3)]
        case .methodical: return [(.order, 1), (.patience, 0.4)]
        case .sociable: return [(.sociability, 1), (.empathy, 0.4)]
        case .shy: return [(.sociability, -0.9), (.sensitivity, 0.6)]
        case .explorer: return [(.exploration, 1), (.nature, 0.5)]
        case .tender: return [(.empathy, 1), (.sensitivity, 0.3)]
        case .tenacious: return [(.perseverance, 1), (.independence, 0.4)]
        }
    }

    public static func emerging(from traits: Traits) -> Archetype {
        var best = Archetype.curious
        var bestScore = -Double.infinity
        for archetype in Archetype.allCases {
            let sig = archetype.signature
            let norm = sig.reduce(0) { $0 + abs($1.1) }
            let score = sig.reduce(0) { $0 + ($1.1 * (traits[$1.0] - 50)) } / norm
            if score > bestScore {
                bestScore = score
                best = archetype
            }
        }
        return best
    }
}

public struct Gene: Codable, Equatable, Sendable {
    public var a: Int
    public var b: Int
    public init(_ a: Int, _ b: Int) { self.a = a; self.b = b }
    /// Regla de expresión documentada: se expresa el alelo de mayor valor.
    public var expressed: Int { max(a, b) }
}

/// Genotipo: dos alelos por locus. Valores de juego, no biología real.
public struct Genome: Codable, Equatable, Sendable {
    public static let lociNames = ["tone", "marks", "crest", "tail", "eyes", "texture", "size", "affinity", "knack"]
    public static let alleleCount = 6

    public var seed: UInt64
    public var loci: [String: Gene]
    public var inheritedFrom: [String]

    public init(seed: UInt64, loci: [String: Gene], inheritedFrom: [String] = []) {
        self.seed = seed
        self.loci = loci
        self.inheritedFrom = inheritedFrom
    }

    public static func founder(rng: inout SeededRNG) -> Genome {
        var loci: [String: Gene] = [:]
        for name in lociNames {
            loci[name] = Gene(rng.nextInt(in: 0...(alleleCount - 1)), rng.nextInt(in: 0...(alleleCount - 1)))
        }
        return Genome(seed: rng.nextUInt64(), loci: loci)
    }

    public func expressed(_ locus: String) -> Int { loci[locus]?.expressed ?? 0 }

    /// Valor estable 0–1 por etiqueta, propio de este individuo (gustos, afinidades).
    public func affinity(_ label: String) -> Double {
        StableHash.unit("\(seed)|\(label)")
    }

    public var isValid: Bool {
        Genome.lociNames.allSatisfy { name in
            guard let g = loci[name] else { return false }
            return (0..<Genome.alleleCount).contains(g.a) && (0..<Genome.alleleCount).contains(g.b)
        }
    }
}

public enum PreferenceLevel: String, Codable, Sendable {
    case favorite, liked, neutral, disliked
}

public enum BondTier: String, Codable, CaseIterable, Sendable {
    case strangers, firstTrust, companions, greatFriends, deepBond
}

public enum RoomID: String, Codable, CaseIterable, Sendable {
    case den, washKitchen
}
