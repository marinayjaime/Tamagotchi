#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Motor de reglas puro: no conoce SwiftUI, SpriteKit, red ni relojes del sistema.
/// La interfaz envía comandos; el motor valida, aplica y devuelve eventos.
public struct GameEngine: Sendable {
    public let balance: Balance
    public let catalog: Catalog
    /// Los comandos de depuración solo se aceptan si el anfitrión lo permite (compilaciones Debug).
    public var allowsDebugCommands: Bool
    /// Reglas e historias del juego tranquilo. Sin ellas, el motor se comporta como la versión anterior.
    public let cozy: CozyRules?
    let book: StoryBook
    /// Los sitios pintados: `shop.<tienda>` y `home.<vecino>`.
    public let rooms: [String: PaintedRoom]
    /// Solo para pruebas: se crece por edad aunque falten tareas de la etapa.
    public var growsFreely = false
    /// La casa de quien aún no la ha tocado.
    let startHome: Dwelling

    public init(balance: Balance, catalog: Catalog, allowsDebugCommands: Bool = false, cozy: CozyRules? = nil, book: StoryBook = StoryBook(), rooms: [String: PaintedRoom] = [:]) {
        var balance = balance, catalog = catalog
        if let cozy {
            balance.home.levels = cozy.home.levels.map { .init(cols: $0.cols, rows: $0.rows, pieces: $0.pieces, charm: 0, stars: 0, seeds: $0.price, materials: [:], hours: $0.hours) }
            balance.home.sellShare = cozy.economy.sellShare
            balance.stages.thresholdSeconds = cozy.stages
            catalog.home.bare = true
        }
        self.cozy = cozy
        self.book = book
        self.rooms = rooms
        self.balance = balance
        self.catalog = catalog
        self.allowsDebugCommands = allowsDebugCommands
        startHome = GameEngine.freshDwelling(balance, catalog)
    }

    #if !os(WASI)
    public static func standard(allowsDebugCommands: Bool = false) throws -> GameEngine {
        GameEngine(balance: try Balance.load(), catalog: try Catalog.load(), allowsDebugCommands: allowsDebugCommands)
    }

    /// El juego tranquilo, con sus reglas y sus historias.
    public static func calmly(allowsDebugCommands: Bool = false) throws -> GameEngine {
        let (rules, book) = try CozyRules.load()
        return GameEngine(balance: try Balance.load(), catalog: try Catalog.load(), allowsDebugCommands: allowsDebugCommands, cozy: rules, book: book, rooms: try CozyRules.rooms())
    }
    #endif

    public func newGame(now: Date, seed: UInt64, timeZoneID: String, language: String = "es") -> GameSave {
        var rng = SeededRNG(seed: seed)
        let gameID = rng.nextUUID()
        return GameSave(
            schemaVersion: GameSave.currentSchemaVersion,
            gameID: gameID,
            contentVersion: catalog.version,
            revision: 0,
            createdAt: now,
            lastSimulatedAt: now,
            maxObservedTime: now,
            lastInteractionAt: now,
            timeZoneID: timeZoneID,
            rng: rng,
            settings: PlayerSettings(language: language),
            wallet: Wallet(seeds: balance.economy.startingSeeds),
            inventory: catalog.starterInventory,
            home: HomeState(),
            pet: nil,
            pause: nil,
            journal: [],
            ledger: [],
            processedActionIDs: [],
            claimedKeys: [],
            pendingMoments: [],
            awayReport: nil,
            miniGames: [:],
            nextAutoCareAt: nil,
            clockAnomalies: [],
            tutorialFlags: []
        )
    }

    // MARK: Tiempo local

    static func offset(_ tz: TimeZone, _ date: Date) -> Double { Double(tz.secondsFromGMT(for: date)) }

    static func localMinutes(_ date: Date, _ tz: TimeZone) -> Double {
        let local = date.timeIntervalSince1970 + offset(tz, date)
        let seconds = local - (local / 86400).rounded(.down) * 86400
        return seconds / 60
    }

    static func dayIndex(_ date: Date, _ tz: TimeZone) -> Int {
        Int(((date.timeIntervalSince1970 + offset(tz, date)) / 86400).rounded(.down))
    }

    /// Próxima vez (estrictamente posterior) en que el reloj local marca `minutes`.
    static func nextTimeOfDay(_ minutes: Int, after date: Date, _ tz: TimeZone) -> Date {
        let off = offset(tz, date)
        let local = date.timeIntervalSince1970 + off
        let dayStart = (local / 86400).rounded(.down) * 86400
        var candidate = dayStart + Double(minutes) * 60
        if candidate <= local + 0.001 { candidate += 86400 }
        var result = Date(timeIntervalSince1970: candidate - off)
        let off2 = offset(tz, result)
        if off2 != off {
            result = Date(timeIntervalSince1970: candidate - off2)
            if result <= date { result = result.addingTimeInterval(86400) }
        }
        return result
    }

    func isNight(_ date: Date, _ tz: TimeZone, _ settings: PlayerSettings) -> Bool {
        let m = GameEngine.localMinutes(date, tz)
        let bed = Double(settings.bedtimeMinutes), wake = Double(settings.wakeMinutes)
        return bed > wake ? (m >= bed || m < wake) : (m >= bed && m < wake)
    }

    static func isValidSchedule(bedtime: Int, wake: Int) -> Bool {
        guard (0..<1440).contains(bedtime), (0..<1440).contains(wake) else { return false }
        let duration = (wake - bedtime + 1440) % 1440
        return duration >= 6 * 60 && duration <= 12 * 60
    }

    // MARK: Utilidades compartidas

    func form(of pet: Pet) -> FormDefinition? {
        pet.formID.flatMap { catalog.form($0) }
    }

    func journal(_ save: inout GameSave, at: Date, _ kind: String, _ params: [String: String] = [:]) {
        save.journal.append(JournalEntry(id: save.rng.nextUUID(), at: at, kind: kind, params: params))
        if save.journal.count > balance.limits.journalMax {
            // Se conservan favoritos e hitos; se compactan las entradas corrientes más antiguas.
            let overflow = save.journal.count - balance.limits.journalMax
            var removed = 0
            save.journal.removeAll { entry in
                guard removed < overflow, !entry.isFavorite, !GameEngine.milestoneKinds.contains(entry.kind) else { return false }
                removed += 1
                return true
            }
        }
    }

    static let milestoneKinds: Set<String> = ["born", "arrived", "firstUse", "story", "evolved", "stage", "bondTier", "favoriteFood", "project", "firstDish", "firstHarvest", "homeLevel", "friend", "heart", "chapter", "find", "findGroup", "shelterOut", "died", "survived"]

    func moment(_ save: inout GameSave, at: Date, _ kind: String, _ params: [String: String] = [:]) {
        // Las subidas de nivel se funden en un único momento pendiente.
        if kind == "levelUp" { save.pendingMoments.removeAll { $0.kind == "levelUp" } }
        save.pendingMoments.append(PendingMoment(id: save.rng.nextUUID(), at: at, kind: kind, params: params))
    }

    func ledger(_ save: inout GameSave, id: UUID, at: Date, seeds: Int, items: [String: Int], reason: String, source: String) {
        save.ledger.append(LedgerEntry(transactionID: id, at: at, currencyDelta: seeds, itemDeltas: items,
                                       reason: reason, sourceID: source, revision: save.revision + 1))
        if save.ledger.count > balance.limits.ledgerMax {
            save.ledger.removeFirst(save.ledger.count - balance.limits.ledgerMax)
        }
    }

    /// Reclama una clave de un solo uso. Devuelve `false` si ya estaba reclamada.
    func claim(_ save: inout GameSave, _ key: String) -> Bool {
        if save.claimedKeys.contains(key) { return false }
        save.claimedKeys.append(key)
        let daily = save.claimedKeys.filter { $0.hasPrefix("day:") }
        if daily.count > 240 {
            let drop = Set(daily.prefix(daily.count - 240))
            save.claimedKeys.removeAll { drop.contains($0) }
        }
        return true
    }

    func grantXP(_ amount: Int, _ save: inout GameSave, at: Date, events: inout [GameEvent]) {
        guard cozy == nil, amount > 0, var pet = save.pet else { return }
        let before = balance.levelInfo(totalXP: pet.totalXP).level
        let cap = balance.totalXP(toReach: balance.xp.maxLevel)
        pet.totalXP = min(cap, pet.totalXP + amount)
        save.pet = pet
        events.append(.xpGained(amount))
        let after = balance.levelInfo(totalXP: pet.totalXP).level
        guard after > before else { return }
        // Las subidas pendientes de ver se juntan en una: sus regalos también.
        var gifts = save.pendingMoments.last { $0.kind == "levelUp" }.flatMap { $0.params["gifts"] }.map(Reward.list) ?? []
        for level in (before + 1)...after {
            events.append(.leveledUp(level: level))
            if claim(&save, "level:\(pet.id.uuidString):\(level)") {
                for gift in levelGifts(level, save) { give(gift, &save, at: at, reason: "levelUp"); gifts.append(gift) }
            }
            if level % 5 == 0 || level == 2 {
                journal(&save, at: at, "level", ["level": String(level)])
            }
        }
        moment(&save, at: at, "levelUp", ["level": String(after), "gifts": Reward.text(gifts)])
    }

    func grantBond(_ amount: Double, _ save: inout GameSave, at: Date, events: inout [GameEvent]) {
        guard amount > 0, var pet = save.pet else { return }
        let before = balance.bondTier(for: pet.bondXP)
        pet.bondXP += amount
        save.pet = pet
        let after = balance.bondTier(for: pet.bondXP)
        if after != before {
            events.append(.bondTierReached(after))
            journal(&save, at: at, "bondTier", ["tier": after.rawValue])
            moment(&save, at: at, "bondTier", ["tier": after.rawValue])
        }
    }

    /// Carga 0–1 que se regenera con el tiempo (caricias, juego, premios): se calcula de forma perezosa.
    func charge(_ stored: Double, since: Date, now: Date, rechargeMinutes: Double) -> Double {
        let elapsed = max(0, now.timeIntervalSince(since))
        return (stored + elapsed / (rechargeMinutes * 60)).clamped(0, 1)
    }

    func gamePrizeCharge(_ save: GameSave, at now: Date) -> Double {
        charge(save.gamePrizeCharge ?? 1, since: save.gamePrizeChargeAt ?? now, now: now, rechargeMinutes: balance.gamePrizes.rechargeMinutes)
    }

    /// Parte del premio que daría ahora un minijuego: 1 es completo.
    public func gamePrizeFactor(_ save: GameSave, at now: Date) -> Double {
        max(balance.gamePrizes.minFactor, min(1, gamePrizeCharge(save, at: now) / balance.gamePrizes.costPerSession))
    }

    public func affectionCharge(_ pet: Pet, at now: Date) -> Double {
        charge(pet.affectionCharge, since: pet.affectionChargeAt, now: now, rechargeMinutes: balance.affection.rechargeMinutes)
    }

    public func playCharge(_ pet: Pet, at now: Date) -> Double {
        charge(pet.playCharge, since: pet.playChargeAt, now: now, rechargeMinutes: balance.play.rechargeMinutes)
    }

    /// Gusto de este individuo por un alimento: estable, derivado de su genotipo.
    public func preference(of pet: Pet, for food: FoodDefinition) -> PreferenceLevel {
        let lineageTags: [String]
        switch pet.lineage {
        case .brumal: lineageTags = ["green", "fruit", "crunchy"]
        case .nacar: lineageTags = ["fresh", "sea", "soft"]
        case .lucero: lineageTags = ["sweet", "floral", "rare"]
        }
        var tagScore = 0.5
        if !food.tags.isEmpty {
            tagScore = food.tags.reduce(0) { sum, tag in
                sum + pet.genome.affinity("tag:\(tag)") + (lineageTags.contains(tag) ? 0.18 : 0)
            } / Double(food.tags.count)
        }
        let score = 0.55 * pet.genome.affinity("food:\(food.id)") + 0.45 * tagScore
        let level: PreferenceLevel
        if score >= 0.68 { level = .favorite }
        else if score >= 0.45 { level = .liked }
        else if score >= 0.27 { level = .neutral }
        else { level = .disliked }
        if food.basic && level == .disliked { return .neutral }
        return level
    }
}

public enum NameRules {
    public static let maxLength = 24

    /// Normaliza un nombre (NFC, sin caracteres de control, espacios colapsados). `nil` si no es válido.
    public static func normalize(_ raw: String) -> String? {
        #if os(WASI)
        // En la web, el navegador normaliza a NFC antes de enviar el nombre.
        let composed = raw
        #else
        let composed = raw.precomposedStringWithCanonicalMapping
        #endif
        // Reconstruir desde escalares conserva emoji compuestos al volver a formar grafemas.
        var rebuilt = String.UnicodeScalarView()
        for scalar in composed.unicodeScalars {
            if scalar.properties.generalCategory == .control || scalar == "\u{2028}" || scalar == "\u{2029}" {
                rebuilt.append(" ")
            } else {
                rebuilt.append(scalar)
            }
        }
        let collapsed = String(rebuilt).split(whereSeparator: { $0 == " " || $0 == "\t" }).joined(separator: " ")
        guard !collapsed.isEmpty, collapsed.count <= maxLength else { return nil }
        return collapsed
    }
}
