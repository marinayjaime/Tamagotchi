#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public struct PlayerSettings: Codable, Equatable, Sendable {
    public var language: String
    public var careMode: CareMode
    /// Minutos desde medianoche local.
    public var bedtimeMinutes: Int
    public var wakeMinutes: Int
    public var caretakerName: String
    public var soundEnabled: Bool
    public var ambienceVolume: Double
    public var effectsVolume: Double
    public var voiceVolume: Double
    public var hapticsEnabled: Bool
    public var reduceMotion: Bool
    public var notificationsCare: Bool
    public var notificationsDiscoveries: Bool
    /// Consentimiento explícito de pérdida irreversible en modo reto. Desactivado por defecto.
    public var irreversibleLossConsent: Bool
    /// Cómo pasan las estaciones. Vacío: calendario del norte.
    public var seasons: SeasonMode?

    public init(
        language: String = "es", careMode: CareMode = .serene,
        bedtimeMinutes: Int = 22 * 60, wakeMinutes: Int = 7 * 60 + 30,
        caretakerName: String = "", soundEnabled: Bool = true,
        ambienceVolume: Double = 0.6, effectsVolume: Double = 0.8, voiceVolume: Double = 0.8,
        hapticsEnabled: Bool = true, reduceMotion: Bool = false,
        notificationsCare: Bool = false, notificationsDiscoveries: Bool = false,
        irreversibleLossConsent: Bool = false
    ) {
        self.language = language
        self.careMode = careMode
        self.bedtimeMinutes = bedtimeMinutes
        self.wakeMinutes = wakeMinutes
        self.caretakerName = caretakerName
        self.soundEnabled = soundEnabled
        self.ambienceVolume = ambienceVolume
        self.effectsVolume = effectsVolume
        self.voiceVolume = voiceVolume
        self.hapticsEnabled = hapticsEnabled
        self.reduceMotion = reduceMotion
        self.notificationsCare = notificationsCare
        self.notificationsDiscoveries = notificationsDiscoveries
        self.irreversibleLossConsent = irreversibleLossConsent
    }
}

public enum SleepKind: String, Codable, Sendable {
    case night, nap
}

public struct SleepState: Codable, Equatable, Sendable {
    public var isAsleep: Bool
    public var kind: SleepKind
    public var since: Date?
    /// Si el cuidador lo despierta de noche, no vuelve a dormirse solo hasta este instante.
    public var awakeOverrideUntil: Date?
    public var lastNapEndedAt: Date?

    public init(isAsleep: Bool = false, kind: SleepKind = .night, since: Date? = nil) {
        self.isAsleep = isAsleep
        self.kind = kind
        self.since = since
    }
}

public struct EggState: Codable, Equatable, Sendable {
    public var startedAt: Date
    public var hatchDueAt: Date
    public var baseDuration: TimeInterval
    public var warmth: Int
}

public struct DigestionEvent: Codable, Equatable, Sendable {
    public var id: UUID
    public var dueAt: Date
    public var amount: Double
    /// Comida o bebida. Opcional: antes no se distinguía.
    public var solid: Bool?
}

/// Evento de cuidado abierto: una necesidad en estado crítico. Se abre una vez y se cierra al corregirla.
public struct CareEvent: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var need: NeedKind
    public var startedAt: Date
    public var resolvedAt: Date?
}

public enum PetStatus: String, Codable, Sendable {
    /// `sheltered` solo existe en partidas anteriores: ya no se entra en el refugio.
    case active, sheltered, dead
}

public struct EvolutionRecord: Codable, Equatable, Sendable {
    public var at: Date
    public var fromFormID: String?
    public var toFormID: String
    public var stage: LifeStage
}

/// Historial de atención de la etapa en curso. Alimenta la evolución; no es un contador de castigo.
public struct CareProfile: Codable, Equatable, Sendable {
    /// Integral de bienestar (0–100) por segundos, y los segundos acumulados.
    public var wellbeingIntegral: Double = 0
    public var seconds: Double = 0
    public var counts: [String: Double] = [:]
    public var foodsTried: [String] = []
    public var nightInteractions: Double = 0
    public var dayInteractions: Double = 0

    public init() {}

    public var averageWellbeing: Double {
        seconds > 0 ? (wellbeingIntegral / seconds).clamped(0, 100) : 70
    }

    public mutating func bump(_ key: String, by amount: Double = 1) {
        counts[key, default: 0] += amount
    }

    public func count(_ key: String) -> Double { counts[key] ?? 0 }
}

public struct Pet: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var name: String
    public var pronouns: String
    public var lineage: Lineage
    public var genome: Genome
    public var rng: SeededRNG
    public var createdAt: Date
    public var bornAt: Date?
    public var stage: LifeStage
    public var stageStartedAt: Date
    public var formID: String?
    /// Segundos de desarrollo efectivo desde el nacimiento (se detiene en pausa).
    public var developmentSeconds: Double
    public var egg: EggState?
    public var needs: Needs
    public var traits: Traits
    public var sleep: SleepState
    public var status: PetStatus
    public var shelteredSince: Date?
    public var totalXP: Int
    public var bondXP: Double
    public var affectionCharge: Double
    public var affectionChargeAt: Date
    public var playCharge: Double
    public var playChargeAt: Date
    public var digestion: [DigestionEvent]
    public var careEvents: [CareEvent]
    /// Momento en que empezó el factor de riesgo ficticio actual (necesidad crítica mantenida).
    public var riskSince: Date?
    public var recentMeals: [String]
    public var foodPreferences: [String: PreferenceLevel]
    public var toiletTraining: Double
    public var careProfile: CareProfile
    public var lifetimeCounts: [String: Double]
    public var evolutionHistory: [EvolutionRecord]
    public var room: RoomID
    public var lastSelfPlayAt: Date?
    /// Opcional: las partidas anteriores a la clínica no lo traen.
    public var clinic: ClinicState?
    /// Opcional por el mismo motivo.
    public var routine: RoutineState?
    /// Práctica y talentos por habilidad. Opcional por el mismo motivo.
    public var skills: [String: SkillState]?
    /// Opcional por el mismo motivo.
    public var vital: VitalState?
    /// Opcional por el mismo motivo.
    public var gut: GutState?
    /// Lo que hace por su cuenta y los oficios que aprende. Opcional por el mismo motivo.
    public var life: LifeState?

    public var hasHatched: Bool { stage != .egg }

    public func lifetime(_ key: String) -> Double { lifetimeCounts[key] ?? 0 }
}

public struct Wallet: Codable, Equatable, Sendable {
    public var seeds: Int
}

public struct LedgerEntry: Codable, Equatable, Sendable {
    public var transactionID: UUID
    public var at: Date
    public var currencyDelta: Int
    public var itemDeltas: [String: Int]
    public var reason: String
    public var sourceID: String
    public var revision: Int
}

public struct JournalEntry: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var at: Date
    public var kind: String
    public var params: [String: String]
    public var isFavorite: Bool
    public var note: String

    public init(id: UUID, at: Date, kind: String, params: [String: String] = [:]) {
        self.id = id
        self.at = at
        self.kind = kind
        self.params = params
        self.isFavorite = false
        self.note = ""
    }
}

/// Momento de presentación pendiente (cinemática de nacimiento, evolución, subida de nivel).
/// Se guarda hasta que la interfaz lo confirma: la animación nunca vuelve a otorgar nada.
public struct PendingMoment: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var at: Date
    public var kind: String
    public var params: [String: String]
}

public struct AwayItem: Codable, Equatable, Sendable {
    public var at: Date
    public var kind: String
    public var params: [String: String]
}

public struct AwayReport: Codable, Equatable, Sendable {
    public var from: Date
    public var to: Date
    public var items: [AwayItem]
    /// Necesidades al empezar la ausencia, para enseñar cuánto han cambiado.
    public var before: [String: Double]?
}

public struct PauseState: Codable, Equatable, Sendable {
    public var startedAt: Date
    /// `nil` = pausa ilimitada hasta que se desactive de forma explícita.
    public var endsAt: Date?
}

public struct MiniGameRecord: Codable, Equatable, Sendable {
    public var bestScore: Int = 0
    public var plays: Int = 0
    public var lastPlayedAt: Date?
    public var rewardCharge: Double = 1
    public var rewardChargeAt: Date?
    public init() {}
}

public struct HomeState: Codable, Equatable, Sendable {
    public var lampOn: Bool
    /// Suciedad de la estancia 0–100 (distinta de la higiene de la criatura).
    public var roomDirt: [String: Double]
    /// Lo que hay por el suelo. Opcionales: las partidas anteriores no los traen.
    public var messes: [Mess]?
    public var toiletFull: Bool?
    /// Cacas recogidas: sirven de abono.
    public var compost: Int?
    /// Plano, nivel y trastero. Sin él, la casa de salida.
    public var dwelling: Dwelling?

    public init() {
        lampOn = true
        roomDirt = [:]
    }

    public func dirt(_ room: RoomID) -> Double { roomDirt[room.rawValue] ?? 0 }
}

public struct ClockAnomaly: Codable, Equatable, Sendable {
    public var detectedAt: Date
    public var expectedAtLeast: Date
}

public struct GameSave: Codable, Equatable, Sendable {
    public static let currentSchemaVersion = 1

    public var schemaVersion: Int
    public var gameID: UUID
    public var contentVersion: Int
    public var revision: Int
    public var createdAt: Date
    public var lastSimulatedAt: Date
    public var maxObservedTime: Date
    public var lastInteractionAt: Date
    public var timeZoneID: String
    public var rng: SeededRNG
    public var settings: PlayerSettings
    public var wallet: Wallet
    public var inventory: [String: Int]
    public var home: HomeState
    public var pet: Pet?
    public var pause: PauseState?
    public var journal: [JournalEntry]
    public var ledger: [LedgerEntry]
    public var processedActionIDs: [UUID]
    public var claimedKeys: [String]
    public var pendingMoments: [PendingMoment]
    public var awayReport: AwayReport?
    public var miniGames: [String: MiniGameRecord]
    public var nextAutoCareAt: Date?
    public var clockAnomalies: [ClockAnomaly]
    public var tutorialFlags: [String]
    /// Misiones y medallas. Opcional: las partidas anteriores no lo tienen.
    public var goals: GoalsState?
    /// Recarga común de los premios de minijuegos; en partidas anteriores empieza llena.
    public var gamePrizeCharge: Double?
    public var gamePrizeChargeAt: Date?
    /// Desde cuándo puede morir por desatención. Vacío en partidas anteriores a esa regla.
    public var mortalSince: Date?
    public var memorials: [Memorial]?
    /// Huerto, obras, cocina y cuadros: son de la casa, no de una criatura.
    public var yard: YardState?
    /// Vecinos, visitas y encargos.
    public var village: VillageState?
    /// Hallazgos: la colección es de la casa y pasa de una criatura a la siguiente.
    public var finds: FindsState?
    /// Cuaderno de pesca y canciones aprendidas con las ranas.
    public var fishBook: [String: FishRecord]?
    public var songs: [Song]?
    /// Paseos por el bosque, la playa y el mercado, y sus historias.
    public var outings: OutingState?
    /// Última vez que había alguien mirando la pantalla.
    public var watchedAt: Date?
    /// Bioma donde vive: de él depende el tiempo. Las partidas anteriores lo reciben al abrirse.
    public var biome: String?
    /// Plantación, tiendas e historias. Las partidas anteriores lo reciben al abrirse.
    public var cozy: CozyState?
    /// Solo en pruebas.
    public var skyForced: SkyForce?
}
