#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum PetMood: String, CaseIterable, Sendable {
    case asleep, sick, hungry, thirsty, exhausted, dirty, needsToilet, sad, lonely, bored, uncomfortable
    case content, happy, radiant

    /// Estados que piden atención.
    public var isNegative: Bool {
        switch self {
        case .asleep, .content, .happy, .radiant: return false
        default: return true
        }
    }
}

public enum CareSuggestion: String, Sendable {
    case feed, water, sleep, bath, toilet, caress, play, rest, clean, clinic
}

/// Lectura del estado de la criatura para la interfaz. No guarda nada: se calcula a partir de la partida.
public struct PetSnapshot: Equatable, Sendable {
    public var mood: PetMood
    /// Necesidad que más pesa ahora mismo, si alguna está por debajo de «bien».
    public var wish: NeedKind?
    public var suggestion: CareSuggestion?
    public var bands: [NeedKind: NeedBand]
    public var level: Int
    public var levelProgress: Double
    public var xpIntoLevel: Int
    public var xpNeeded: Int
    public var bondPercent: Double
    public var bondTier: BondTier
    public var isNight: Bool
    public var phase: DayPhase
    /// Progreso 0–1 hacia la siguiente etapa; `nil` en la etapa final.
    public var stageProgress: Double?
    public var nextStage: LifeStage?
    public var secondsToNextStage: Double?
    public var affectionCharge: Double
    public var playCharge: Double
    public var roomDirt: Double
}

extension GameEngine {
    static func mood(for need: NeedKind) -> PetMood {
        switch need {
        case .satiety: return .hungry
        case .hydration: return .thirsty
        case .energy: return .exhausted
        case .happiness: return .sad
        case .hygiene: return .dirty
        case .comfort: return .uncomfortable
        case .social: return .lonely
        case .health: return .sick
        case .stimulation: return .bored
        case .bathroom: return .needsToilet
        }
    }

    static func suggestion(for need: NeedKind) -> CareSuggestion {
        switch need {
        case .satiety: return .feed
        case .hydration: return .water
        case .energy: return .sleep
        case .happiness, .social: return .caress
        case .hygiene: return .bath
        case .comfort: return .clean
        case .health: return .rest
        case .stimulation: return .play
        case .bathroom: return .toilet
        }
    }

    public func isNight(at date: Date, timeZone: TimeZone, settings: PlayerSettings) -> Bool {
        isNight(date, timeZone, settings)
    }

    public func dayPhase(at date: Date, timeZone: TimeZone) -> DayPhase {
        DayPhase.phase(forLocalMinutes: GameEngine.localMinutes(date, timeZone))
    }

    /// Fracción 0–1 de la incubación ya transcurrida.
    public func eggProgress(_ pet: Pet, at now: Date) -> Double {
        guard let egg = pet.egg else { return 1 }
        let total = egg.hatchDueAt.timeIntervalSince(egg.startedAt)
        guard total > 0 else { return 1 }
        return (now.timeIntervalSince(egg.startedAt) / total).clamped(0, 1)
    }

    public func snapshot(of save: GameSave, at now: Date, timeZone: TimeZone) -> PetSnapshot? {
        guard let pet = save.pet, pet.hasHatched else { return nil }
        var bands: [NeedKind: NeedBand] = [:]
        for kind in NeedKind.allCases { bands[kind] = balance.band(for: pet.needs[kind]) }

        // La necesidad más urgente: primero la banda más baja y, a igualdad, el valor más bajo.
        let ordered = NeedKind.allCases.sorted { a, b in
            let ba = bands[a]?.order ?? 9, bb = bands[b]?.order ?? 9
            return ba != bb ? ba < bb : pet.needs[a] < pet.needs[b]
        }
        let wish = ordered.first { (bands[$0]?.order ?? 9) <= NeedBand.attention.order }

        // Una necesidad crítica pasa por delante; si no, lo que más pesa es el malestar.
        let grave = pet.vital?.graveSince != nil
        let unwell = grave || pet.clinic?.current?.isUnwell == true && wish.flatMap { bands[$0] } != .critical
        let mood: PetMood
        if pet.sleep.isAsleep {
            mood = .asleep
        } else if unwell {
            mood = .sick
        } else if let wish, (bands[wish]?.order ?? 9) <= NeedBand.low.order {
            mood = GameEngine.mood(for: wish)
        } else {
            let wellbeing = pet.needs.wellbeing
            mood = wellbeing >= 82 && wish == nil ? .radiant : (wellbeing >= 62 ? .happy : .content)
        }

        // Con ganas de ir al baño no hay nada más urgente; y lo que hay en el suelo va antes que los caprichos.
        let urge = pet.needs.bathroom <= balance.toilet.signalThreshold && !pet.sleep.isAsleep
        let pressing = wish.flatMap { bands[$0]?.order }.map { $0 <= NeedBand.low.order } ?? false
        let suggestion: CareSuggestion? = unwell ? .clinic : urge ? .toilet : save.home.messes != nil && !pressing ? .clean : wish.map(GameEngine.suggestion(for:))

        let info = balance.levelInfo(totalXP: pet.totalXP)
        var stageProgress: Double?
        var nextStage: LifeStage?
        var secondsLeft: Double?
        if let next = balance.nextStage(after: pet.stage) {
            let start = balance.stageThreshold(pet.stage) ?? 0
            let span = max(1, next.threshold - start)
            stageProgress = ((pet.developmentSeconds - start) / span).clamped(0, 1)
            nextStage = next.stage
            secondsLeft = max(0, next.threshold - pet.developmentSeconds)
        }
        return PetSnapshot(
            mood: mood, wish: wish, suggestion: suggestion, bands: bands,
            level: info.level, levelProgress: info.needed > 0 ? Double(info.intoLevel) / Double(info.needed) : 1,
            xpIntoLevel: info.intoLevel, xpNeeded: info.needed,
            bondPercent: balance.bondPercent(for: pet.bondXP), bondTier: balance.bondTier(for: pet.bondXP),
            isNight: isNight(now, timeZone, save.settings), phase: dayPhase(at: now, timeZone: timeZone),
            stageProgress: stageProgress, nextStage: nextStage, secondsToNextStage: secondsLeft,
            affectionCharge: affectionCharge(pet, at: now), playCharge: playCharge(pet, at: now),
            roomDirt: dirt(save, pet.room)
        )
    }

    /// Alimentos que la criatura puede comer ahora: básicos siempre; el resto, si hay existencias.
    public func availableFoods(in save: GameSave) -> [(food: FoodDefinition, owned: Int?)] {
        guard let pet = save.pet else { return [] }
        return catalog.foods.compactMap { food in
            guard pet.stage >= food.minStage else { return nil }
            if food.basic { return (food, nil) }
            let owned = save.inventory[food.id] ?? 0
            return owned > 0 ? (food, owned) : nil
        }
    }

    /// Alimentos a la venta para la etapa actual.
    public func marketFoods(in save: GameSave) -> [FoodDefinition] {
        guard let pet = save.pet else { return [] }
        return catalog.foods.filter { !$0.basic && $0.homemade != true && pet.stage >= $0.minStage }
    }
}
