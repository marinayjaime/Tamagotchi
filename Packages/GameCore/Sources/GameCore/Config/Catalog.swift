#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Parámetros visuales de una forma. El renderizador construye el personaje a partir de ellos.
public struct CreatureLook: Codable, Equatable, Sendable {
    public var body: String
    public var bodyWidth: Double
    public var bodyHeight: Double
    public var headSize: Double
    public var ears: String
    public var earSize: Double
    public var tail: String
    public var arms: String
    public var pattern: String
    public var extras: [String]
    public var eyes: String
    public var eyeSize: Double
    public var base: String
    public var belly: String
    public var accent: String
    public var detail: String
    public var eye: String
    public var glow: String?
    public var scale: Double

    public static let bodies = ["round", "pear", "bean", "drop", "tall"]
    public static let earStyles = ["leaf", "leafLong", "tuft", "plume", "finEar", "crest", "antenna", "antennaCurl"]
    public static let tails = ["puff", "leaf", "fan", "ribbon", "comet", "curl", "none"]
    public static let armStyles = ["paw", "fin", "wing"]
    public static let patterns = ["none", "belly", "spots", "stripes", "freckles", "stars", "scales", "bands"]
    public static let extraNames = ["cheekFluff", "mane", "backFin", "glowTips", "collar", "whiskers", "browTufts", "chestStar"]
    public static let eyeStyles = ["round", "almond", "sleepy", "sparkle"]
}

public struct FormRequirements: Codable, Equatable, Sendable {
    public var minCare: Double?
    public var minBondXP: Double?
    public var minDistinctFoods: Int?
    public var minNightRatio: Double?
    public var minCounts: [String: Double]?
}

public struct FormPerk: Codable, Equatable, Sendable {
    public var need: NeedKind
    public var decayMultiplier: Double
}

public struct FormDefinition: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var tier: FormTier
    /// `brumal`, `nacar`, `lucero` o `any` (formas especiales entre linajes).
    public var lineage: String
    public var from: [String]
    public var careTarget: Double
    public var traits: [String: Double]
    public var activities: [String: Double]
    public var environment: [String: Double]
    public var perk: FormPerk
    public var look: CreatureLook
    public var requires: FormRequirements?

    public func accepts(_ lineage: Lineage) -> Bool {
        self.lineage == "any" || self.lineage == lineage.rawValue
    }
}

public struct FoodDefinition: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var category: String
    public var satiety: Double
    public var hydration: Double
    public var happiness: Double
    public var energy: Double
    public var comfort: Double
    public var portion: Double
    public var price: Int
    public var minStage: LifeStage
    public var tags: [String]
    public var basic: Bool
    /// Sale del huerto o de su cocina: no se vende.
    public var homemade: Bool?

    public static let categories = ["basic", "fruit", "vegetable", "cooked", "soup", "dessert", "snack", "drink"]
}

public struct ToyDefinition: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var price: Int
    public var basic: Bool
    public var minStage: LifeStage
    public var happiness: Double
    public var stimulation: Double
}

public struct MiniGameDefinition: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var minStage: LifeStage
    public var maxScorePerSecond: Double
    public var minDurationSeconds: Double
    public var maxDurationSeconds: Double
    public var seedsBase: Double
    public var seedsPerPoint: Double
    public var seedsMax: Int
    public var xpBase: Double
    public var xpPerPoint: Double
    public var xpMax: Int
    public var happiness: Double
    public var stimulation: Double
    public var energyCost: Double
    public var rechargeMinutes: Double
    public var costPerSession: Double
    public var bondXP: Double
}

public struct Catalog: Sendable {
    struct FormsFile: Codable { var version: Int; var forms: [FormDefinition] }
    struct ContentFile: Codable {
        var version: Int
        var foods: [FoodDefinition]
        var starterInventory: [String: Int]
        var toys: [ToyDefinition]
        var miniGames: [MiniGameDefinition]
    }

    public let version: Int
    public let forms: [FormDefinition]
    public let foods: [FoodDefinition]
    public let toys: [ToyDefinition]
    public let miniGames: [MiniGameDefinition]
    public let starterInventory: [String: Int]

    private let formIndex: [String: FormDefinition]
    private let foodIndex: [String: FoodDefinition]
    private let toyIndex: [String: ToyDefinition]
    private let gameIndex: [String: MiniGameDefinition]
    /// Muebles, suelos y papeles.
    public let home: HomeCatalog

    public init(forms: [FormDefinition], foods: [FoodDefinition], toys: [ToyDefinition],
                miniGames: [MiniGameDefinition], starterInventory: [String: Int], version: Int, home: HomeCatalog = HomeCatalog()) {
        self.home = home
        self.version = version
        self.forms = forms
        self.foods = foods
        self.toys = toys
        self.miniGames = miniGames
        self.starterInventory = starterInventory
        formIndex = Dictionary(forms.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        foodIndex = Dictionary(foods.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        toyIndex = Dictionary(toys.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        gameIndex = Dictionary(miniGames.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
    }

    #if !os(WASI)
    public static func load() throws -> Catalog {
        let formsFile = try ResourceLoader.decode(FormsFile.self, named: "forms")
        let content = try ResourceLoader.decode(ContentFile.self, named: "catalog")
        return Catalog(forms: formsFile.forms, foods: content.foods, toys: content.toys,
                       miniGames: content.miniGames, starterInventory: content.starterInventory,
                       version: formsFile.version * 1000 + content.version, home: try ResourceLoader.decode(HomeCatalog.self, named: "home"))
    }
    #endif

    /// Catálogo a partir de los JSON ya leídos (la web los descarga en lugar de leerlos del paquete).
    public static func load(forms: Data, content: Data, home: Data) throws -> Catalog {
        let formsFile = try JSONDecoder().decode(FormsFile.self, from: forms)
        let content = try JSONDecoder().decode(ContentFile.self, from: content)
        let pieces = try JSONDecoder().decode(HomeCatalog.self, from: home)
        return Catalog(forms: formsFile.forms, foods: content.foods, toys: content.toys,
                       miniGames: content.miniGames, starterInventory: content.starterInventory,
                       version: formsFile.version * 1000 + content.version, home: pieces)
    }

    public func form(_ id: String) -> FormDefinition? { formIndex[id] }
    public func food(_ id: String) -> FoodDefinition? { foodIndex[id] }
    public func toy(_ id: String) -> ToyDefinition? { toyIndex[id] }
    public func miniGame(_ id: String) -> MiniGameDefinition? { gameIndex[id] }

    public func forms(tier: FormTier, lineage: Lineage) -> [FormDefinition] {
        forms.filter { $0.tier == tier && $0.accepts(lineage) }
    }

    public func price(of itemID: String) -> Int? {
        if let food = food(itemID) { return food.price }
        if let toy = toy(itemID) { return toy.price }
        return nil
    }

    /// Comprueba referencias, rangos y que el catálogo sea coherente. Devuelve la lista de problemas.
    public func validate() -> [String] {
        var problems: [String] = []
        func unique(_ ids: [String], _ what: String) {
            if Set(ids).count != ids.count { problems.append("IDs duplicados en \(what)") }
        }
        unique(forms.map(\.id), "formas")
        unique(foods.map(\.id), "alimentos")
        unique(toys.map(\.id), "juguetes")
        unique(miniGames.map(\.id), "minijuegos")

        func isHex(_ s: String) -> Bool {
            s.count == 7 && s.hasPrefix("#") && s.dropFirst().allSatisfy(\.isHexDigit)
        }
        for form in forms {
            let look = form.look
            if !CreatureLook.bodies.contains(look.body) { problems.append("\(form.id): cuerpo desconocido \(look.body)") }
            if !CreatureLook.earStyles.contains(look.ears) { problems.append("\(form.id): orejas desconocidas \(look.ears)") }
            if !CreatureLook.tails.contains(look.tail) { problems.append("\(form.id): cola desconocida \(look.tail)") }
            if !CreatureLook.armStyles.contains(look.arms) { problems.append("\(form.id): brazos desconocidos \(look.arms)") }
            if !CreatureLook.patterns.contains(look.pattern) { problems.append("\(form.id): patrón desconocido \(look.pattern)") }
            if !CreatureLook.eyeStyles.contains(look.eyes) { problems.append("\(form.id): ojos desconocidos \(look.eyes)") }
            for extra in look.extras where !CreatureLook.extraNames.contains(extra) {
                problems.append("\(form.id): extra desconocido \(extra)")
            }
            for color in [look.base, look.belly, look.accent, look.detail, look.eye] + (look.glow.map { [$0] } ?? [])
            where !isHex(color) {
                problems.append("\(form.id): color inválido \(color)")
            }
            if form.lineage != "any" && Lineage(rawValue: form.lineage) == nil {
                problems.append("\(form.id): linaje desconocido \(form.lineage)")
            }
            for parent in form.from where self.form(parent) == nil {
                problems.append("\(form.id): forma previa inexistente \(parent)")
            }
            if form.tier != .neonatal && form.from.isEmpty { problems.append("\(form.id): sin forma previa") }
            for key in form.traits.keys where TraitKind(rawValue: key) == nil {
                problems.append("\(form.id): rasgo desconocido \(key)")
            }
            for key in form.activities.keys where !EvolutionEngine.activityKeys.contains(key) {
                problems.append("\(form.id): actividad desconocida \(key)")
            }
            for key in form.environment.keys where !EvolutionEngine.environmentKeys.contains(key) {
                problems.append("\(form.id): entorno desconocido \(key)")
            }
            if !(0...1).contains(form.careTarget) { problems.append("\(form.id): careTarget fuera de rango") }
            if !(0.3...1).contains(form.perk.decayMultiplier) { problems.append("\(form.id): perk fuera de rango") }
        }
        for lineage in Lineage.allCases {
            if forms(tier: .neonatal, lineage: lineage).filter({ $0.lineage != "any" }).count != 1 {
                problems.append("\(lineage.rawValue): debe haber exactamente una forma neonatal")
            }
            // Toda forma debe tener salida incondicional en el escalón siguiente.
            for tier in [FormTier.neonatal, .infantile, .juvenile] {
                let next: FormTier = tier == .neonatal ? .infantile : (tier == .infantile ? .juvenile : .adult)
                for form in forms(tier: tier, lineage: lineage) where form.lineage != "any" {
                    let exits = forms.filter { $0.tier == next && $0.requires == nil && $0.from.contains(form.id) }
                    if exits.isEmpty { problems.append("\(form.id): sin evolución incondicional hacia \(next.rawValue)") }
                }
            }
        }
        for food in foods {
            if !FoodDefinition.categories.contains(food.category) { problems.append("\(food.id): categoría desconocida") }
            let values = [food.satiety, food.hydration, food.happiness, food.energy, food.comfort, food.portion]
            if values.contains(where: { !$0.isFinite || $0 < 0 || $0 > 100 }) { problems.append("\(food.id): efecto fuera de rango") }
            if food.price < 0 { problems.append("\(food.id): precio negativo") }
            if food.basic && food.price != 0 { problems.append("\(food.id): un alimento básico debe ser gratuito") }
        }
        if !foods.contains(where: { $0.basic && $0.minStage == .newborn }) {
            problems.append("falta un alimento básico gratuito disponible desde recién nacido")
        }
        for (id, quantity) in starterInventory {
            if food(id) == nil { problems.append("inventario inicial: alimento inexistente \(id)") }
            if quantity <= 0 { problems.append("inventario inicial: cantidad inválida de \(id)") }
        }
        for game in miniGames {
            if game.maxScorePerSecond <= 0 || game.seedsMax < 0 || game.xpMax < 0 {
                problems.append("\(game.id): límites de minijuego inválidos")
            }
        }
        return problems + home.validate()
    }
}
