#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Reglas de balance versionadas. Viven en `Resources/balance.json`, no dispersas por las vistas.
public struct Balance: Codable, Sendable {
    public struct NeedsRules: Codable, Sendable {
        public var decayPerHour: [String: Double]
        public var sleepDecayMultiplier: [String: Double]
        public var stageMultiplier: [String: Double]
        public var modeMultiplier: [String: Double]
        public var absenceSlowdownAfterHours: Double
        public var absenceDecayMultiplier: Double
        public var attentionThreshold: Double
        public var criticalThreshold: Double
        public var goodThreshold: Double
        public var greatThreshold: Double
        public var sereneFloor: Double
        public var sereneHealthFloor: Double
        public struct Link: Codable, Sendable {
            public var when: NeedKind
            public var affects: NeedKind
            public var multiplier: Double
        }
        /// Con `when` baja, `affects` cae más deprisa.
        public var links: [Link]
    }

    /// Estado grave, tratamiento de urgencia y muerte.
    public struct VitalRules: Codable, Sendable {
        public var graveBelow: Double
        public var graveExit: Double
        public var eachExtraNeed: Double
        public var ailmentPerHour: Double
        public var ailmentFloor: Double
        public var dirtyHome: Double
        public var dirtyComfort: Double
        public var doseHealth: Double
        public var doseMinutes: Double
        public var doseBondXP: Double
        public var legacy: Double
    }

    public struct SleepRules: Codable, Sendable {
        public var nightEnergyPerHour: Double
        public var napEnergyPerHour: Double
        public var comfortPerHour: Double
        public var napWakeEnergy: Double
        public var autoNapThreshold: [String: Double]
        public var manualWakeOverrideMinutes: Double
        public var earlyNightWindowMinutes: Double
        public var minEnergyToRefuseSleep: Double
    }

    public struct HealthRules: Codable, Sendable {
        public var riskGraceHours: [String: Double]
        public var decayPerHour: Double
        public var recoveryPerHour: Double
        public var developmentRateWhenCritical: Double
    }

    public struct AbsenceRules: Codable, Sendable {
        public var autoCareAfterHours: Double
        public var autoCareRestoreTo: Double
        public var awayReportMinMinutes: Double
        /// Bajada de una necesidad que ya merece contarse al volver.
        public var awayReportMinDrop: Double
    }

    public struct StageRules: Codable, Sendable {
        public var thresholdSeconds: [String: Double]
    }

    public struct IncubationRules: Codable, Sendable {
        public var minSeconds: Double
        public var maxSeconds: Double
        public var secondsPerWarmTouch: Double
        public var maxWarmReduction: Double
    }

    public struct FeedingRules: Codable, Sendable {
        public var fullThreshold: Double
        public var hydrationFullThreshold: Double
        public var digestionMinMinutes: Double
        public var digestionMaxMinutes: Double
        public var digestionCostPerPortion: Double
        public var boredomRepeatCount: Int
        public var recentMealsWindow: Int
        public var meaningfulBelow: Double
        public var favoriteBonus: Double
        public var dislikedPenalty: Double
        public var waterAmount: Double
    }

    public struct ToiletRules: Codable, Sendable {
        public var accidentThreshold: Double
        public var signalThreshold: Double
        public var usableBelow: Double
        public var trainingPerUse: Double
        public var accidentHygieneCost: Double
        public var accidentRoomDirt: Double
        public var autoUseTraining: Double
    }

    /// Digestión, cacas y lo que cuesta no limpiarlas.
    public struct GutRules: Codable, Sendable {
        /// Tiempo de digestión por etapa, respecto al normal.
        public var pace: [String: Double]
        public var hatchBathroom: Double
        public var hatchBowel: Double
        public var poopFrom: Double
        public var urgent: Double
        public var softSweets: Int
        public var hardHydration: Double
        public var hardLeft: Double
        public var hardComfort: Double
        public var stainMinutes: Double
        public var maxMesses: Int
        public var logMax: Int
        public var compostMax: Int
        public var dirt: [String: Double]
        public var smellPerHour: [String: Double]
        public var dirtyHygiene: Double
        public var aloneTraining: Double
        public var praiseMinutes: Double
        public var praiseTraining: Double
    }

    public struct AffectionRules: Codable, Sendable {
        public var rechargeMinutes: Double
        public var costPerStroke: Double
        public var happiness: Double
        public var social: Double
        public var comfort: Double
        public var bondXP: Double
        public var eggComfortBondXP: Double
    }

    public struct PlayRules: Codable, Sendable {
        public var rechargeMinutes: Double
        public var costPerPlay: Double
        public var happiness: Double
        public var stimulation: Double
        public var social: Double
        public var energyCost: Double
        public var bondXP: Double
        public var minEnergy: Double
    }

    public struct AutonomyRules: Codable, Sendable {
        public var selfPlayThreshold: Double
        public var selfPlayCooldownHours: Double
        public var selfPlayStimulation: Double
        public var selfPlayHappiness: Double
        public var selfPlayMinStage: LifeStage
    }

    public struct HygieneRules: Codable, Sendable {
        public var bathRestore: Double
        public var bathComfort: Double
        public var bathMeaningfulBelow: Double
        public var cleanRoomRestore: Double
    }

    public struct XPRules: Codable, Sendable {
        public var base: Double
        public var linear: Double
        public var powerCoefficient: Double
        public var powerExponent: Double
        public var maxLevel: Int
        public var careMeaningful: Int
        public var careMinor: Int
        public var firstCareOfDay: Int
        public var milestone: Int
        public var evolution: Int
        public var discovery: Int
        public var levelUpSeeds: Int
    }

    public struct BondRules: Codable, Sendable {
        public var tierThresholds: [String: Double]
    }

    public struct EconomyRules: Codable, Sendable {
        public var startingSeeds: Int
        public var sellRatio: Double
    }

    public struct HabitRules: Codable, Sendable {
        public var id: HabitID
        public var minStage: LifeStage
        public var minBond: BondTier
        /// Prácticas necesarias, y horas que deben separarlas.
        public var steps: Int
        public var spacingHours: Double
        /// Nivel que la mueve a actuar (necesidad, desorden o dulces), y cuánto recupera.
        public var trigger: Double
        public var amount: Double
        public var digestion: Double
        public var cooldownHours: Double
    }

    public struct SceneRules: Codable, Sendable {
        public var id: String
        public var minStage: LifeStage
        public var minBond: BondTier
        public var traits: [TraitKind]
        public var needs: [String: Double]
        public var seedsMin: Int
        public var seedsMax: Int
        public var oncePerDay: Bool
    }

    public struct QuestRules: Codable, Sendable {
        public var id: String
        public var kind: QuestKind
        public var metric: GoalMetric
        public var target: Int
        public var minStage: LifeStage
    }

    public struct GrowthRules: Codable, Sendable {
        public var stage: LifeStage
        /// Cuántas de las tareas hacen falta.
        public var need: Int
        public var tasks: [String: Int]
    }

    public struct MedalRules: Codable, Sendable {
        public var id: String
        public var metric: GoalMetric
        public var tiers: [Int]
        /// No se muestra hasta conseguirla.
        public var secret: Bool
    }

    public struct QuestReward: Codable, Sendable {
        public var count: Int
        public var seeds: Int
        public var xp: Int
    }

    /// Misiones y medallas.
    public struct GoalRules: Codable, Sendable {
        public var starter: QuestReward
        public var daily: QuestReward
        public var weekly: QuestReward
        public var quests: [QuestRules]
        public var medals: [MedalRules]
        /// Lo que hay que vivir en cada etapa para pasar a la siguiente. Vacío: solo cuenta el tiempo.
        public var growth: [GrowthRules]

        public func reward(_ kind: QuestKind) -> QuestReward {
            switch kind {
            case .starter: return starter
            case .daily: return daily
            case .weekly: return weekly
            }
        }
    }

    public struct PracticeRules: Codable, Sendable {
        public var kind: PracticeKind
        public var skill: SkillID
        public var points: Double
    }

    public struct TalentRules: Codable, Sendable {
        public var id: String
        public var skill: SkillID
        public var level: Int
        public var effect: TalentEffect
        public var value: Double
    }

    /// Habilidades: práctica por actividad, curva de niveles y talentos (uno por escalón).
    public struct SkillRules: Codable, Sendable {
        public var maxLevel: Int
        public var basePoints: Double
        public var pointsPerLevel: Double
        /// Práctica diaria a pleno rendimiento; a partir de ahí baja hasta cero al doblarla.
        public var dailyFull: Double
        public var levelXP: Int
        public var changeHours: Double
        public var pastFactor: Double
        public var pastMax: Double
        public var practice: [PracticeRules]
        public var talents: [TalentRules]
    }

    /// Costumbres y escenas espontáneas.
    public struct RoutineRules: Codable, Sendable {
        public var habits: [HabitRules]
        public var sceneMinStage: LifeStage
        public var firstSceneMinutes: Double
        public var minMinutes: Double
        public var maxMinutes: Double
        /// Minutos desde la última acción durante los que se considera presente al cuidador.
        public var presenceMinutes: Double
        public var scenes: [SceneRules]
    }

    /// Un malestar ficticio: qué lo causa, qué se nota, cuánto dura y cómo se cuida.
    public struct AilmentRules: Codable, Sendable {
        public struct Cause: Codable, Sendable {
            /// `need`: necesidad en `limit` o menos durante `hours`. `dirt`: desorden de `limit` o más durante `hours`.
            /// `sweets` y `play`: `limit` veces en `hours`. `plaque`: `limit` dulces sin cepillar los dientes.
            public enum Kind: String, Codable, Sendable { case need, dirt, sweets, play, plaque }
            public var kind: Kind
            public var need: NeedKind?
            public var limit: Double
            public var hours: Double
        }
        public var id: String
        public var cause: Cause
        /// Si no se cuida, se pasa solo tras este tiempo cuando la causa ya no está.
        public var lastsHours: Double
        public var recoveryHours: Double
        public var remedy: String
        public var clues: [String: String]
        public var drains: NeedKind
        public var drainMultiplier: Double
    }

    /// Clínica ficticia. Solo hay un malestar a la vez: ninguno es compatible con otro.
    public struct ClinicRules: Codable, Sendable {
        public var minStage: LifeStage
        public var tools: [String]
        public var remedies: [String]
        public var sweetCategories: [String]
        public var treatmentHealth: Double
        public var treatmentComfort: Double
        public var treatmentBondXP: Double
        public var brushHygiene: Double
        public var brushEveryHours: Double
        public var careBelow: Double
        public var careHealth: Double
        public var careEveryHours: Double
        public var historyMax: Int
        public var ailments: [AilmentRules]
    }

    public struct EvolutionRules: Codable, Sendable {
        public var weights: [String: Double]
        public var jitter: Double
    }

    public struct Limits: Codable, Sendable {
        public var ledgerMax: Int
        public var processedActionsMax: Int
        public var journalMax: Int
        public var anomaliesMax: Int
    }

    public var version: Int
    public var needs: NeedsRules
    public var sleep: SleepRules
    public var health: HealthRules
    public var vital: VitalRules
    public var absence: AbsenceRules
    public var clinic: ClinicRules
    public var routine: RoutineRules
    /// Semillas y XP de minijuegos: una sola recarga para todos, así añadir juegos no multiplica los ingresos.
    public struct GamePrizes: Codable, Sendable {
        public var rechargeMinutes: Double
        public var costPerSession: Double
        public var minFactor: Double
    }

    public var gamePrizes: GamePrizes
    public var goals: GoalRules
    public var skills: SkillRules
    public var life: LifeRules
    public var home: HomeRules
    public var village: VillageRules
    public var finds: FindRules
    public var sky: SkyRules
    public var active: ActiveRules
    public var outings: OutingRules
    public var levelGifts: LevelGifts
    public var stages: StageRules
    public var incubation: IncubationRules
    public var feeding: FeedingRules
    public var toilet: ToiletRules
    public var gut: GutRules
    public var affection: AffectionRules
    public var play: PlayRules
    public var autonomy: AutonomyRules
    public var hygiene: HygieneRules
    public var xp: XPRules
    public var bond: BondRules
    public var economy: EconomyRules
    public var evolution: EvolutionRules
    public var limits: Limits

    // MARK: Consultas derivadas

    public func band(for value: Double) -> NeedBand {
        if value < needs.criticalThreshold { return .critical }
        if value < needs.attentionThreshold { return .low }
        if value < needs.goodThreshold { return .attention }
        if value < needs.greatThreshold { return .good }
        return .great
    }

    public func stageThreshold(_ stage: LifeStage) -> Double? {
        stages.thresholdSeconds[stage.rawValue]
    }

    /// Etapa que corresponde a unos segundos de desarrollo efectivo.
    public func stage(forDevelopment seconds: Double) -> LifeStage {
        var result = LifeStage.newborn
        for stage in LifeStage.allCases where stage != .egg {
            if let threshold = stageThreshold(stage), seconds >= threshold { result = stage }
        }
        return result
    }

    public func nextStage(after stage: LifeStage) -> (stage: LifeStage, threshold: Double)? {
        let later = LifeStage.allCases.filter { $0 > stage }
        for candidate in later {
            if let threshold = stageThreshold(candidate) { return (candidate, threshold) }
        }
        return nil
    }

    // MARK: Experiencia

    /// XP necesaria para pasar de `level` a `level + 1`.
    public func xpToAdvance(from level: Int) -> Int {
        let l = Double(level)
        return Int((xp.base + xp.linear * l + xp.powerCoefficient * pow(l, xp.powerExponent)).rounded(.up))
    }

    /// Nivel y progreso a partir de la XP total (única fuente de verdad).
    public func levelInfo(totalXP: Int) -> (level: Int, intoLevel: Int, needed: Int) {
        var remaining = max(0, totalXP)
        var level = 1
        while level < xp.maxLevel {
            let needed = xpToAdvance(from: level)
            if remaining < needed { return (level, remaining, needed) }
            remaining -= needed
            level += 1
        }
        return (xp.maxLevel, 0, 0)
    }

    public func totalXP(toReach level: Int) -> Int {
        guard level > 1 else { return 0 }
        return (1..<min(level, xp.maxLevel)).reduce(0) { $0 + xpToAdvance(from: $1) }
    }

    public func bondTier(for bondXP: Double) -> BondTier {
        var result = BondTier.strangers
        for tier in BondTier.allCases {
            if let threshold = bond.tierThresholds[tier.rawValue], bondXP >= threshold { result = tier }
        }
        return result
    }

    /// Vínculo 0–100 para la representación gráfica.
    public func bondPercent(for bondXP: Double) -> Double {
        let top = bond.tierThresholds[BondTier.deepBond.rawValue] ?? 4500
        return (100 * (1 - exp(-3 * max(0, bondXP) / top)) / (1 - exp(-3))).clamped(0, 100)
    }

    // MARK: Validación

    public func validate() -> [String] {
        var problems: [String] = active.validate()
        for kind in NeedKind.allCases where needs.decayPerHour[kind.rawValue] == nil {
            problems.append("needs.decayPerHour sin \(kind.rawValue)")
        }
        for stage in LifeStage.allCases where needs.stageMultiplier[stage.rawValue] == nil {
            problems.append("needs.stageMultiplier sin \(stage.rawValue)")
        }
        for mode in CareMode.allCases where needs.modeMultiplier[mode.rawValue] == nil {
            problems.append("needs.modeMultiplier sin \(mode.rawValue)")
        }
        for mode in CareMode.allCases where health.riskGraceHours[mode.rawValue] == nil {
            problems.append("health.riskGraceHours sin \(mode.rawValue)")
        }
        if gamePrizes.rechargeMinutes <= 0 || !(0.01...1).contains(gamePrizes.costPerSession) || !(0...1).contains(gamePrizes.minFactor) {
            problems.append("gamePrizes: valores imposibles")
        }
        if skills.maxLevel < 1 || skills.basePoints <= 0 || skills.pointsPerLevel < 0 || skills.dailyFull <= 0 {
            problems.append("skills: curva imposible")
        }
        for kind in PracticeKind.allCases where skills.practice.filter({ $0.kind == kind && $0.points > 0 }).count != 1 {
            problems.append("skills: \(kind.rawValue) debe ejercitar una habilidad")
        }
        for effect in TalentEffect.allCases where skills.talents.filter({ $0.effect == effect }).count != 1 {
            problems.append("skills: el efecto \(effect.rawValue) debe tener un talento")
        }
        for skill in SkillID.allCases {
            for (_, group) in Dictionary(grouping: skills.talents.filter { $0.skill == skill }, by: \.level) where group.count != 2 {
                problems.append("skills: \(skill.rawValue) necesita dos talentos por escalón")
            }
        }
        for item in skills.talents where item.level < 1 || item.level > skills.maxLevel || item.value <= 0 {
            problems.append("skills: talento \(item.id) con valores imposibles")
        }
        if Set(goals.quests.map(\.id)).count != goals.quests.count || Set(goals.medals.map(\.id)).count != goals.medals.count {
            problems.append("goals: identificadores repetidos")
        }
        for item in goals.growth where item.need < 1 || item.need > item.tasks.count || item.tasks.contains(where: { GoalMetric(rawValue: $0.key) == nil || $0.value < 1 }) { problems.append("goals: etapa \(item.stage.rawValue) imposible") }
        for item in goals.quests where item.target < 1 { problems.append("goals: \(item.id) sin meta") }
        for item in goals.medals where item.tiers.isEmpty || item.tiers[0] < 1 || zip(item.tiers, item.tiers.dropFirst()).contains(where: { $0 >= $1 }) {
            problems.append("goals: medalla \(item.id) con peldaños inválidos")
        }
        if Set(routine.habits.map(\.id)).count != HabitID.allCases.count || routine.habits.count != HabitID.allCases.count {
            problems.append("routine: cada costumbre debe aparecer una vez")
        }
        for item in routine.habits where item.steps < 1 || item.cooldownHours <= 0 || item.amount < 0 || item.trigger <= 0 {
            problems.append("routine: \(item.id) con números inválidos")
        }
        for item in routine.scenes where item.traits.isEmpty || item.seedsMin > item.seedsMax || item.seedsMin < 0
            || (item.seedsMax > 0 && !item.oncePerDay) || item.needs.keys.contains(where: { NeedKind(rawValue: $0) == nil }) {
            problems.append("routine: escena \(item.id) inválida")
        }
        if !(routine.minMinutes > 0 && routine.minMinutes < routine.maxMinutes) { problems.append("routine: intervalo inválido") }
        for item in clinic.ailments {
            if !clinic.remedies.contains(item.remedy) { problems.append("clinic: \(item.id) sin cuidado válido") }
            if Set(item.clues.keys).subtracting(clinic.tools).isEmpty == false || item.clues.isEmpty { problems.append("clinic: \(item.id) con pistas inválidas") }
            if (item.cause.kind == .need) != (item.cause.need != nil) { problems.append("clinic: \(item.id) con causa incompleta") }
            if !(item.cause.limit > 0 && item.cause.hours >= 0 && item.lastsHours > 0 && item.recoveryHours > 0
                && item.drainMultiplier >= 1 && item.drainMultiplier <= 2) { problems.append("clinic: \(item.id) con números inválidos") }
        }
        if Set(clinic.ailments.map(\.id)).count != clinic.ailments.count { problems.append("clinic: malestares repetidos") }
        let all = Array(needs.decayPerHour.values) + Array(needs.stageMultiplier.values) + Array(needs.modeMultiplier.values)
        if all.contains(where: { !$0.isFinite || $0 < 0 }) { problems.append("tasas negativas o no finitas") }
        if !(needs.criticalThreshold < needs.attentionThreshold && needs.attentionThreshold < needs.goodThreshold
            && needs.goodThreshold < needs.greatThreshold) {
            problems.append("umbrales de necesidad desordenados")
        }
        if incubation.minSeconds <= 0 || incubation.maxSeconds < incubation.minSeconds {
            problems.append("incubación inválida")
        }
        var previous = -1.0
        for stage in LifeStage.allCases where stage != .egg {
            if let t = stageThreshold(stage) {
                if t <= previous && stage != .newborn { problems.append("umbral de etapa no creciente: \(stage.rawValue)") }
                previous = t
            }
        }
        problems += life.validate(nil) + home.validate(nil) + sky.validate()
        if xp.maxLevel < 2 { problems.append("xp.maxLevel inválido") }
        let weightSum = evolution.weights.values.reduce(0, +)
        if abs(weightSum - 1) > 0.001 { problems.append("los pesos de evolución no suman 1") }
        return problems
    }
}

#if !os(WASI)
public enum ResourceLoader {
    public static func data(named name: String) throws -> Data {
        guard let url = Bundle.module.url(forResource: name, withExtension: "json") else {
            throw GameError.contentMissing(name)
        }
        return try Data(contentsOf: url)
    }

    public static func decode<T: Decodable>(_ type: T.Type, named name: String) throws -> T {
        try JSONDecoder().decode(T.self, from: data(named: name))
    }
}

extension Balance {
    public static func load() throws -> Balance {
        try ResourceLoader.decode(Balance.self, named: "balance")
    }
}
#endif
