#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum GameCommand: Equatable, Sendable {
    case createEgg(lineage: Lineage, name: String, pronouns: String, caretakerName: String,
                   careMode: CareMode, bedtimeMinutes: Int, wakeMinutes: Int)
    case warmEgg
    case renamePet(String)
    case feed(foodID: String)
    case giveWater
    case caress
    case playWithToy(toyID: String)
    case bath(quality: Double)
    case useToilet
    case cleanRoom(RoomID)
    case cleanMess(UUID)
    /// La escena dice dónde ha caído. Solo una vez.
    case placeMess(UUID, x: Double, z: Double)
    case flushToilet
    case startSleep
    case wake
    case setLamp(on: Bool)
    case moveToRoom(RoomID)
    case completeMiniGame(gameID: String, score: Int, durationSeconds: Double)
    case buy(itemID: String, quantity: Int)
    case setCareMode(CareMode)
    case setSleepSchedule(bedtimeMinutes: Int, wakeMinutes: Int)
    case updateSettings(PlayerSettings)
    case startPause(hours: Double?)
    case endPause
    case leaveShelter
    case acknowledgeMoment(UUID)
    case dismissAwayReport
    case setJournalFavorite(entryID: UUID, favorite: Bool)
    case setJournalNote(entryID: UUID, note: String)
    case markTutorial(String)
    /// Clínica ficticia: usar un instrumento, probar un cuidado, cepillar los dientes y cuidado gratuito.
    case examine(tool: String)
    case treat(remedy: String)
    case brushTeeth
    case clinicCare
    /// Dosis de urgencia en estado grave.
    case intensiveCare
    /// Despedirse de quien ha muerto y dejar sitio a otro huevo.
    case sayGoodbye
    /// Recoger la recompensa de una misión cumplida.
    case claimQuest(String)
    case chooseTalent(String)
    /// Huerto y obras del jardín.
    case tend(plot: Int, TendAction)
    case sowPlot(Int, crop: String)
    case buySeeds(crop: String, quantity: Int)
    case wantProject(String)
    /// Qué debe buscar cuando salga; nada para que decida.
    case askFor(String?)
    /// El cuidador ha abierto la app: cuenta como presencia.
    case checkIn
    case debugSetNeed(NeedKind, Double)
    case debugGrantXP(Int)
    case debugGrantSeeds(Int)
}

public struct GameAction: Equatable, Sendable {
    public var id: UUID
    public var at: Date
    public var command: GameCommand

    public init(id: UUID = UUID(), at: Date, command: GameCommand) {
        self.id = id
        self.at = at
        self.command = command
    }
}

public enum GameError: Error, Equatable, Sendable {
    case contentMissing(String)
    case noPet
    case petAlreadyExists
    case notHatched
    case alreadyHatched
    case invalidName
    case invalidSchedule
    case unknownItem(String)
    case stageTooYoung(required: LifeStage)
    case notInInventory(String)
    case insufficientSeeds(needed: Int, available: Int)
    case invalidQuantity
    case asleep
    case notAsleep
    case notSleepy
    case paused
    case sheltered
    case dead
    case tooWeak
    case needsFirst(NeedKind)
    case notSheltered
    case notNeeded
    case notDiagnosed
    case tooTired
    case invalidResult
    case unknownMoment
    case unknownEntry
    case invalidValue
    case debugOnly
}

/// Resultado visible de una acción: lo usa la interfaz para animar, sonar y vibrar. No otorga nada por sí mismo.
public enum GameEvent: Equatable, Sendable {
    case duplicateIgnored
    case eggCreated
    case eggWarmed(remainingSeconds: Double)
    case hatched(formID: String)
    case ate(foodID: String, preference: PreferenceLevel, newlyDiscovered: Bool)
    case refusedFood(reason: FoodRefusal)
    case drank
    case refusedWater
    case caressed(strength: Double)
    case played(toyID: String, strength: Double)
    case playedAlone
    case bathed
    case usedToilet
    /// Empieza a tener ganas.
    case urge
    case toiletPraised
    case flushed
    case messScooped(id: String)
    case messWiped(id: String)
    case accident(room: RoomID)
    case roomCleaned(RoomID)
    case fellAsleep(kind: SleepKind, automatic: Bool)
    case wokeUp(automatic: Bool)
    case lampChanged(on: Bool)
    case movedRoom(RoomID)
    case miniGameRewarded(gameID: String, seeds: Int, xp: Int, newRecord: Bool)
    case bought(itemID: String, quantity: Int, cost: Int)
    case xpGained(Int)
    case leveledUp(level: Int)
    case bondTierReached(BondTier)
    case stageChanged(LifeStage)
    case evolved(from: String?, to: String)
    case needBecameCritical(NeedKind)
    case needRecovered(NeedKind)
    case caretakerHelped
    /// Sin nombre a propósito: se averigua en la clínica.
    case fellIll
    case examined(tool: String, clue: String)
    case diagnosed(ailment: String)
    case checkupDone
    case treated(remedy: String, effective: Bool)
    case recovered(ailment: String)
    case brushed
    case caredAtClinic
    case habitLearned(HabitID)
    case skillLevel(skill: SkillID, level: Int)
    case talentChosen(id: String)
    case didHabit(HabitID)
    case scene(id: String, seeds: Int)
    /// Vida propia: ha terminado algo por su cuenta.
    case activityDone(id: String, what: String, amount: Int)
    case harvested(crop: String, amount: Int, alone: Bool)
    case tended(action: TendAction, crop: String)
    case seedsFound(crop: String, quantity: Int)
    case askedFor(what: String)
    case sown(crop: String)
    case cooked(food: String)
    case painted(subject: String, number: Int)
    case projectDone(id: String)
    case projectWanted(id: String)
    case craftLevel(craft: Craft, level: Int)
    case questCompleted(id: String)
    case questClaimed(id: String, seeds: Int, xp: Int)
    case medalEarned(id: String, tier: Int)
    /// Tarea de la etapa cumplida.
    case growthTask(metric: String, done: Int, need: Int)
    case becameGrave
    case pulledThrough
    case died
    case saidGoodbye
    case leftShelter
    case pauseStarted
    case pauseEnded
    case settingsChanged
    case clockAnomaly
}

public enum FoodRefusal: String, Equatable, Sendable {
    case full, bored, asleep
}
