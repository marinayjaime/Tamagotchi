#if os(WASI)
import FoundationEssentials
#else
import Foundation
#endif
import GameCore
import NidoDialogue

/// Adaptación de `DialogueSystem/Integration/GameCoreDialogueBridge.swift` para la web.
/// Hace lo mismo sin `Calendar`, que en WebAssembly no está disponible: el motor de diálogo
/// observa la partida y nunca la cambia.
enum DialogueBridge {
    struct Civil {
        var year: Int, month: Int, day: Int, hour: Int, minute: Int, dayIndex: Int
    }

    /// Fecha civil para un desfase fijo respecto a UTC (algoritmo de días civiles de Howard Hinnant).
    static func civil(_ date: Date, offset: Int) -> Civil {
        func floorDiv(_ a: Int, _ b: Int) -> Int { a >= 0 ? a / b : -((-a + b - 1) / b) }
        let t = Int(date.timeIntervalSince1970.rounded(.down)) + offset
        let days = floorDiv(t, 86400)
        let seconds = t - days * 86400
        let z = days + 719468
        let era = floorDiv(z, 146097)
        let doe = z - era * 146097
        let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
        let mp = (5 * doy + 2) / 153
        let day = doy - (153 * mp + 2) / 5 + 1
        let month = mp < 10 ? mp + 3 : mp - 9
        return Civil(year: yoe + era * 400 + (month <= 2 ? 1 : 0), month: month, day: day,
                     hour: seconds / 3600, minute: (seconds % 3600) / 60, dayIndex: days)
    }

    static func context(session: GameSession, offset: Int, enabledActions: Set<String>, foodNames: [String: String],
                        worldFacts: Set<String> = [], activeBiomeID: String? = nil) -> DialogueContext? {
        let save = session.save
        let now = session.now
        guard let pet = save.pet, let stage = DialogueStage(rawValue: pet.stage.rawValue) else { return nil }
        if case .corrupted = session.state { return nil }
        // Esta entrega solo trae texto en español: no se usa en silencio para otro idioma.
        guard save.settings.language.lowercased().hasPrefix("es") else { return nil }
        var c = DialogueContext(petID: pet.id.uuidString, stage: stage, now: now)
        c.activeBiomeID = activeBiomeID
        c.sleeping = pet.sleep.isAsleep
        c.paused = save.pause != nil
        c.sheltered = pet.status == .sheltered
        c.availableActions = enabledActions
        c.archetype = Archetype.emerging(from: pet.traits).rawValue
        c.displayValues["caretaker"] = save.settings.caretakerName
        c.facts = Set(worldFacts.filter { $0.hasPrefix("weather:") || $0.hasPrefix("season:") })
        let local = civil(now, offset: offset)
        let h = local.hour, m = local.minute
        if h >= 6 && h < 12 { c.facts.insert("morning") }
        else if h >= 12 && h < 19 { c.facts.insert("afternoon") }
        else if h >= 19 && h < 22 { c.facts.insert("evening") }
        else { c.facts.insert("night") }
        if h == 11 && m == 33 { c.facts.insert("clock1133") }
        if h == 22 && m == 22 { c.facts.insert("clock2222") }
        let tz = TimeZone(secondsFromGMT: offset) ?? TimeZone(secondsFromGMT: 0)!
        if let snapshot = session.engine.snapshot(of: save, at: now, timeZone: tz) {
            c.mood = snapshot.mood.rawValue
            if let wish = snapshot.wish, let band = snapshot.bands[wish] {
                let severity: DialogueSeverity
                switch band {
                case .critical: severity = .critical
                case .low: severity = .low
                default: severity = .mild
                }
                c.need = DialogueNeed(wish.rawValue, severity)
            }
            // Con malestar habla de cómo se encuentra; una necesidad crítica sigue teniendo prioridad.
            if snapshot.suggestion == .clinic { c.need = DialogueNeed(NeedKind.health.rawValue, .low) }
            if snapshot.bondTier == .deepBond { c.facts.insert("deepBond") }
            if snapshot.level == 42 { c.facts.insert("level42") }
        }
        if save.wallet.seeds == 0 { c.facts.insert("walletZero") }
        if pet.lifetime("games") >= 100 { c.facts.insert("games100") }
        if let id = pet.formID, session.engine.catalog.form(id)?.tier == .special { c.facts.insert("specialForm") }
        if let born = pet.bornAt, born <= now {
            let birth = civil(born, offset: offset)
            let days = local.dayIndex - birth.dayIndex
            if days == 100 { c.facts.insert("age100") }
            if days >= 365 && birth.month == local.month && birth.day == local.day { c.facts.insert("anniversary") }
        }
        if save.awayReport != nil { c.facts.insert("awayReport") }
        // El diario real es la única fuente de recuerdos.
        c.memories = save.journal.filter { $0.at <= now }.map { entry in
            var values: [String: String] = [:]
            if entry.kind == "favoriteFood", let food = entry.params["food"], pet.foodPreferences[food] == .favorite,
               let name = foodNames[food] { values["food"] = name }
            return DialogueMemory(id: entry.id.uuidString, kind: entry.kind, date: entry.at, displayValues: values)
        }
        if save.journal.contains(where: { entry in
            entry.isFavorite && entry.note.unicodeScalars.contains { !$0.properties.isWhitespace }
        }) {
            c.facts.insert("favoriteMemory")
        }
        return c
    }

    struct Reaction {
        var request: DialogueRequest
        var context: DialogueContext
        var priority: Int
    }

    /// Reacciones a los sucesos de un comando recién aplicado, de mayor a menor prioridad.
    static func reactions(_ events: [GameEvent], actionID: UUID, context: DialogueContext) -> [Reaction] {
        events.enumerated().compactMap { index, event -> Reaction? in
            var c = context
            let intent: String
            let priority: Int
            switch event {
            case .eggWarmed: intent = "egg_warm"; priority = 90
            case .hatched: intent = "hatch"; priority = 100
            case let .ate(_, preference, discovered):
                switch preference {
                case .favorite: intent = "ate_favorite"; c.facts.insert("favoriteConfirmed")
                case .liked: intent = discovered ? "food_discovered" : "ate_liked"
                case .neutral: intent = discovered ? "food_discovered" : "ate_neutral"
                case .disliked: intent = "ate_disliked"
                }
                priority = 70
            case let .refusedFood(reason):
                switch reason {
                case .full: intent = "refused_full"
                case .bored: intent = "refused_bored"
                case .asleep: return nil
                }
                priority = 75
            case .drank: intent = "drank"; priority = 70
            case .refusedWater: intent = "refused_water"; priority = 70
            case .caressed: intent = "caressed"; priority = 55
            case .played: intent = "played"; priority = 60
            case .playedAlone: intent = "played_alone"; priority = 30; c.facts.insert("playedAloneConfirmed")
            case .bathed: intent = "bathed"; priority = 70
            case .usedToilet: intent = "toilet_done"; priority = 70
            case .accident: intent = "accident"; priority = 80
            case .roomCleaned: intent = "room_cleaned"; priority = 60
            case .fellAsleep: intent = "sleep_started"; priority = 85
            case .wokeUp: intent = "woke_up"; priority = 85
            case let .lampChanged(on): intent = on ? "lamp_on" : "lamp_off"; priority = 40
            case .movedRoom: intent = "moved_room"; priority = 40
            case let .miniGameRewarded(_, _, _, newRecord):
                intent = newRecord ? "minigame_record" : "minigame_done"
                if newRecord { c.facts.insert("recordConfirmed") }
                priority = 80
            case .bought: intent = "item_bought"; priority = 50
            case .leveledUp: intent = "level_up"; priority = 88
            case .bondTierReached: intent = "bond_up"; priority = 89
            case .stageChanged: intent = "stage_changed"; priority = 92
            case .evolved: intent = "evolved"; priority = 95
            case .needRecovered, .recovered: intent = "need_recovered"; priority = 50
            case .caretakerHelped: intent = "caretaker_helped"; priority = 35; c.facts.insert("caretakerConfirmed")
            case .leftShelter: intent = "shelter_return"; priority = 95
            case .pauseEnded: intent = "pause_return"; priority = 94
            default: return nil
            }
            // Dormida no comenta lo que pasó antes; solo el momento de dormirse y la luz.
            if context.sleeping, !["sleep_started", "lamp_on", "lamp_off"].contains(intent) { return nil }
            let eventID = actionID.uuidString + ":" + String(index)
            return Reaction(request: .event(DialogueEvent(id: eventID, intent: intent)), context: c, priority: priority)
        }.sorted { $0.priority > $1.priority }
    }

    /// Solo al reanudar de verdad, con `lastInteractionAt` anterior al `checkIn`.
    static func returnReaction(previousInteraction: Date, resumeID: UUID, context: DialogueContext) -> Reaction? {
        let away = context.now.timeIntervalSince(previousInteraction)
        guard away >= 30 * 60 else { return nil }
        var c = context
        let intent: String
        if away >= 24 * 3600 { c.facts.insert("longReturn"); intent = "return_long" }
        else { c.facts.insert("returned"); intent = "return_short" }
        return Reaction(request: .event(DialogueEvent(id: resumeID.uuidString, intent: intent)), context: c, priority: 40)
    }
}
