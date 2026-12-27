// Copy into the application target when Claude integrates NidoDialogue.
// This file does not belong to the standalone dialogue package target.
import Foundation
import GameCore
import NidoDialogue

enum GameCoreDialogueBridge {
    // All action buttons must also be enabled by the actual game UI.
    // localFoodName is an app localization lookup, never a raw catalogue identifier.
    static func context(
        session: GameSession,
        enabledActions: Set<String>,
        localFoodName: (String) -> String?,
        worldFacts: Set<String> = [],
        activeBiomeID: String? = nil
    ) -> DialogueContext? {
        let save = session.save
        let now = session.now
        guard let pet = save.pet, let stage = DialogueStage(rawValue: pet.stage.rawValue) else { return nil }
        if case .corrupted = session.state { return nil }
        // This release contains only Spanish text. Do not silently use it for another selected language.
        guard save.settings.language.lowercased().hasPrefix("es") else { return nil }
        var c = DialogueContext(petID: pet.id.uuidString, stage: stage, now: now)
        c.activeBiomeID = activeBiomeID
        c.sleeping = pet.sleep.isAsleep
        c.paused = save.pause != nil
        c.sheltered = pet.status == .sheltered
        c.availableActions = enabledActions
        c.archetype = Archetype.emerging(from: pet.traits).rawValue
        c.displayValues["caretaker"] = save.settings.caretakerName
        // Explicit world facts only, never infer weather without an actual world system.
        c.facts = Set(worldFacts.filter { $0.hasPrefix("weather:") || $0.hasPrefix("season:") })
        let tz = session.timeZone()
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = tz
        let parts = cal.dateComponents([.hour,.minute], from: now)
        let h = parts.hour ?? 0, m = parts.minute ?? 0
        if h >= 6 && h < 12 { c.facts.insert("morning") }
        else if h >= 12 && h < 19 { c.facts.insert("afternoon") }
        else if h >= 19 && h < 22 { c.facts.insert("evening") }
        else { c.facts.insert("night") }
        if h == 11 && m == 33 { c.facts.insert("clock1133") }
        if h == 22 && m == 22 { c.facts.insert("clock2222") }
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
            if snapshot.bondTier == .deepBond { c.facts.insert("deepBond") }
            if snapshot.level == 42 { c.facts.insert("level42") }
        }
        if save.wallet.seeds == 0 { c.facts.insert("walletZero") }
        if pet.lifetime("games") >= 100 { c.facts.insert("games100") }
        if let id = pet.formID, session.engine.catalog.form(id)?.tier == .special { c.facts.insert("specialForm") }
        if let born = pet.bornAt, born <= now {
            let days = cal.dateComponents([.day],from: cal.startOfDay(for: born), to: cal.startOfDay(for: now)).day ?? 0
            if days == 100 { c.facts.insert("age100") }
            let birth = cal.dateComponents([.month,.day],from: born)
            let today = cal.dateComponents([.month,.day],from: now)
            if days >= 365 && birth.month == today.month && birth.day == today.day { c.facts.insert("anniversary") }
        }
        if save.awayReport != nil { c.facts.insert("awayReport") }
        // Current journal entries are the source of truth. No fabricated first actions, outcomes or names.
        c.memories = save.journal.filter { $0.at <= now }.map { entry in
            var values: [String:String] = [:]
            if entry.kind == "favoriteFood", let food = entry.params["food"], pet.foodPreferences[food] == .favorite,
               let name = localFoodName(food) { values["food"] = name }
            return DialogueMemory(id: entry.id.uuidString, kind: entry.kind, date: entry.at, displayValues: values)
        }
        // The notebook favorite flag is all we need; never insert the user's private note verbatim.
        if save.journal.contains(where: { $0.isFavorite && !$0.note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) {
            c.facts.insert("favoriteMemory")
        }
        return c
    }

    struct Reaction {
        var request: DialogueRequest
        var context: DialogueContext
        var priority: Int
    }
    // Call once after a successful command, with the original GameAction id.
    // Never replay an array of old catch-up events as live reactions.
    static func reactions(_ events: [GameEvent], actionID: UUID, context: DialogueContext) -> [Reaction] {
        events.enumerated().compactMap { index, event in
            var c = context
            let intent: String
            let priority: Int
            switch event {
            case .eggWarmed: intent = "egg_warm"; priority = 90
            case .hatched: intent = "hatch"; priority = 100
            case .ate(_, let preference, let discovered):
                switch preference {
                case .favorite: intent = "ate_favorite"; c.facts.insert("favoriteConfirmed")
                case .liked: intent = discovered ? "food_discovered" : "ate_liked"
                case .neutral: intent = discovered ? "food_discovered" : "ate_neutral"
                case .disliked: intent = "ate_disliked"
                }
                priority = 70
            case .refusedFood(let reason):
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
            case .lampChanged(let on): intent = on ? "lamp_on" : "lamp_off"; priority = 40
            case .movedRoom: intent = "moved_room"; priority = 40
            case .miniGameRewarded(_,_,_,let newRecord):
                intent = newRecord ? "minigame_record" : "minigame_done"
                if newRecord { c.facts.insert("recordConfirmed") }
                priority = 80
            case .bought: intent = "item_bought"; priority = 50
            case .leveledUp: intent = "level_up"; priority = 88
            case .bondTierReached: intent = "bond_up"; priority = 89
            case .stageChanged: intent = "stage_changed"; priority = 92
            case .evolved: intent = "evolved"; priority = 95
            case .needRecovered: intent = "need_recovered"; priority = 50
            case .caretakerHelped: intent = "caretaker_helped"; priority = 35; c.facts.insert("caretakerConfirmed")
            case .leftShelter: intent = "shelter_return"; priority = 95
            case .pauseEnded: intent = "pause_return"; priority = 94
            default: return nil
            }
            let eventID = actionID.uuidString + ":" + String(index)
            return Reaction(request: .event(DialogueEvent(id: eventID, intent: intent)), context: c, priority: priority)
        }.sorted { $0.priority > $1.priority }
    }

    // Only on a real app resume, using lastInteractionAt BEFORE checkIn changes it.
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
