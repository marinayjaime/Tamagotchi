#if os(WASI)
import FoundationEssentials
#else
import Foundation
#endif

// All dates are supplied by the game. The engine is deterministic and never changes gameplay.
public enum DialogueStage: String, Codable, CaseIterable {
    case egg, newborn, baby, child, juvenile, teen, youngAdult, adult, veteran
    var rank: Int { Self.allCases.firstIndex(of: self)! }
}
public enum DialogueSeverity: Int, Codable { case mild, low, critical }
public struct DialogueNeed: Codable {
    public var kind: String
    public var severity: DialogueSeverity
    public init(_ kind: String, _ severity: DialogueSeverity) {
        self.kind = kind; self.severity = severity
    }
}
public struct DialogueMemory: Codable {
    public var id: String
    public var kind: String
    public var date: Date
    public var displayValues: [String: String]
    public init(id: String, kind: String, date: Date, displayValues: [String: String] = [:]) {
        self.id = id; self.kind = kind; self.date = date; self.displayValues = displayValues
    }
}
public struct DialogueEvent {
    public var id: String
    public var intent: String
    public init(id: String, intent: String) { self.id = id; self.intent = intent }
}
public enum DialogueRequest {
    case spontaneous, tap, greeting, event(DialogueEvent), choice(String)
}
public struct DialogueContext {
    public var petID: String
    public var stage: DialogueStage
    public var now: Date
    public var mood: String = "content"
    public var activeBiomeID: String?
    public var archetype: String = ""
    public var need: DialogueNeed?
    public var sleeping = false
    public var paused = false
    public var sheltered = false
    public var facts: Set<String> = []
    public var availableActions: Set<String> = []
    public var displayValues: [String: String] = [:]
    public var memories: [DialogueMemory] = []
    public init(petID: String, stage: DialogueStage, now: Date) {
        self.petID = petID; self.stage = stage; self.now = now
    }
}
public struct DialogueChoice: Codable, Equatable, Identifiable {
    public var id: String
    public var label: String
}
public struct DialogueUtterance: Codable, Identifiable {
    public var id: String
    public var intent: String
    public var text: String
    public var animation: String
    public var suggestion: String?
    public var choices: [DialogueChoice]
    public var nonverbal: Bool
    public var mood: String
    public var memoryID: String?
}
public struct DialogueState: Codable {
    public let petID: String
    public var version = 1
    public var lastSpokenAt: Date?
    public var lastTopicAt: [String: Date] = [:]
    public var recentText: [UInt64] = []
    public var recentCores: [String] = []
    public var seenEvents: [String] = []
    public var seenOnce: Set<String> = []
    public var recentMemoryIDs: [String] = []
    public var randomState: UInt64
    public var sequence: UInt64 = 0
    public var activeChoices: [String] = []
    public var choicesExpireAt: Date?
    public var storyID: String?
    public var riddleAnswer: String?
    public var lastStoryID: String?
    public init(petID: String) {
        self.petID = petID; self.randomState = stableHash(petID)
    }
}
public struct DialogueProposal {
    public let utterance: DialogueUtterance
    public let nextState: DialogueState
}

struct Topic: Codable {
    let id, family, minStage, animation: String
    let baby, child, mature, teen, veteran, requirements, tokens, choices: [String]
    let suggestion: String?
    let weight: Int
    let once, rare: Bool
    func cores(_ stage: DialogueStage) -> [String] {
        switch stage {
        case .egg, .newborn, .baby: return baby
        case .child: return child
        case .teen: return mature + teen
        case .veteran: return mature + veteran
        default: return mature
        }
    }
}
struct Story: Codable {
    let id, title, begin, middle, endA, endB: String
}
struct Catalog: Codable {
    let version: Int
    let locale: String
    let archetypes, events, unframed, riddleAnswers: [String]
    let openers, closers: [String: [String]]
    let topics: [Topic]
    let stories: [Story]
}
enum DialogueLoadError: Error { case missingCatalog, invalidCatalog }

private func stableHash(_ s: String) -> UInt64 {
    s.utf8.reduce(UInt64(14695981039346656037)) { ($0 ^ UInt64($1)) &* 1099511628211 }
}
private func pick(_ n: Int, _ state: inout DialogueState) -> Int {
    precondition(n > 0)
    state.randomState &+= 0x9E3779B97F4A7C15
    var z = state.randomState
    z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
    z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
    z ^= z >> 31
    return Int(z % UInt64(n))
}
private func safeDisplay(_ s: String?) -> String? {
    guard let s else { return nil }
    let text = s.components(separatedBy: .controlCharacters).joined(separator: " ")
        .trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, !text.contains("{"), !text.contains("}") else { return nil }
    return String(text.prefix(40))
}
private func push<T>(_ item: T, into list: inout [T], limit: Int) {
    list.append(item)
    if list.count > limit { list.removeFirst(list.count - limit) }
}

public struct DialogueEngine {
    let catalog: Catalog
    public let world: NarrativeWorld
    #if !os(WASI)
    public init() throws {
        guard let url = Bundle.module.url(forResource: "catalog.es", withExtension: "json") else {
            throw DialogueLoadError.missingCatalog
        }
        try self.init(catalog: Data(contentsOf: url), world: NarrativeWorld())
    }
    #endif

    /// Integración web: el navegador descarga los JSON y los entrega ya leídos.
    public init(catalog data: Data, world: NarrativeWorld) throws {
        let decoded = try JSONDecoder().decode(Catalog.self, from: data)
        guard decoded.version == 1, !decoded.topics.isEmpty, !decoded.stories.isEmpty,
              Set(decoded.topics.map(\.id)).count == decoded.topics.count else { throw DialogueLoadError.invalidCatalog }
        catalog = decoded
        self.world = world
    }

    // Return nil for a silent moment. Persist nextState only if its bubble is actually displayed.
    public func propose(_ request: DialogueRequest, context c: DialogueContext, state initial: DialogueState) -> DialogueProposal? {
        guard initial.petID == c.petID, initial.version == 1, !c.paused, !c.sheltered else { return nil }
        var state = initial
        let elapsed = state.lastSpokenAt.map { max(0, c.now.timeIntervalSince($0)) } ?? .infinity
        let event: DialogueEvent?
        if case .event(let e) = request {
            guard !e.id.isEmpty, !state.seenEvents.contains(e.id), catalog.events.contains(e.intent) else { return nil }
            event = e
        } else { event = nil }

        if c.stage == .egg {
            guard event?.intent == "egg_warm", elapsed >= 15 else { return nil }
            return sayTopic("egg_warm", c, &state, event: event, allowFrames: false)
        }
        if event?.intent == "hatch", c.stage == .newborn {
            return sayTopic("hatch", c, &state, event: event, allowFrames: false)
        }
        if c.sleeping {
            guard event?.intent == "sleep_started", elapsed >= 1 else { return nil }
            return sayTopic("sleep_started", c, &state, event: event, allowFrames: false)
        }

        // Critical needs outrank generic chatter, stories and requests. Never force an action.
        if let n = c.need, n.severity == .critical {
            let minimum: TimeInterval
            if case .tap = request { minimum = 15 } else { minimum = 75 }
            guard elapsed >= minimum else { return nil }
            return sayTopic("need_" + n.kind, c, &state, event: nil, allowFrames: false)
        }
        if c.stage == .newborn {
            guard elapsed >= 45 else { return nil }
            if let n = c.need { return sayTopic("need_" + n.kind, c, &state, event: nil, allowFrames: false) }
            return nil
        }

        switch request {
        case .event(let e):
            guard elapsed >= 1 else { return nil }
            if e.intent == "stage_changed", let biome = world.biome(c.activeBiomeID),
               let line = biome.chapters[c.stage.rawValue] {
                let key = "world:" + biome.id + ":" + c.stage.rawValue
                if !state.seenOnce.contains(key) {
                    state.seenOnce.insert(key)
                    push(e.id, into: &state.seenEvents, limit: 256)
                    return emit(line, intent: key, animation: "Happy", choices: ["story","quiet"], c: c, state: &state)
                }
            }
            return sayTopic(e.intent, c, &state, event: e, allowFrames: false)
        case .choice(let id):
            guard elapsed >= 1, state.activeChoices.contains(id),
                  let expiry = state.choicesExpireAt, expiry >= c.now else { return nil }
            return choose(id, c, &state)
        case .tap:
            guard elapsed >= 4 else { return nil }
        case .greeting:
            guard elapsed >= 30 else { return nil }
        case .spontaneous:
            guard elapsed >= 120 else { return nil }
        }
        if let n = c.need, n.severity == .low {
            if let p = sayTopic("need_" + n.kind, c, &state, event: nil, allowFrames: false) { return p }
        }

        let isGreeting: Bool
        if case .greeting = request { isGreeting = true } else { isGreeting = false }
        let nowFacts = facts(c)
        let phaseIDs = ["morning", "afternoon", "evening", "night"]
        let greetings = ["hello", "hello_named"] + phaseIDs.filter { nowFacts.contains($0) }
        let calmMood = ["sad", "upset", "anxious", "angry", "tired", "sick", "unwell", "distressed", "hungry", "thirsty", "exhausted", "dirty", "needsToilet", "lonely", "bored", "uncomfortable"].contains(c.mood)
        let goodMood = ["happy", "radiant", "joyful"].contains(c.mood)
        if !isGreeting, !calmMood, c.stage.rank >= DialogueStage.child.rank,
           let biome = world.biome(c.activeBiomeID), pick(7,&state) == 0 {
            let key = "biome:" + biome.id
            if state.lastTopicAt[key].map({ c.now.timeIntervalSince($0) >= 900 }) ?? true {
                let lines = c.stage == .child ? biome.childDialogue : biome.matureDialogue
                let fresh = lines.filter { !state.recentText.contains(stableHash($0)) }
                if !fresh.isEmpty {
                    let line = fresh[pick(fresh.count,&state)]
                    return emit(line, intent: key, animation: "Curious", choices: ["story","quiet"], c: c, state: &state)
                }
            }
        }
        var pool: [Topic] = []
        var score: [Int] = []
        for t in catalog.topics {
            guard eligible(t, c, state), !catalog.events.contains(t.id), !t.id.hasPrefix("need_"), !t.id.hasPrefix("reply_") else { continue }
            if isGreeting && !greetings.contains(t.id) { continue }
            if (t.id == "radiant" && c.mood != "radiant") || (t.id == "happy" && !goodMood) || (t.id == "content" && calmMood) { continue }
            if t.id == "hello" || t.id == "hello_named" || phaseIDs.contains(t.id) {
                if !isGreeting && elapsed < 1800 { continue }
            }
            if catalog.archetypes.contains(t.id) && t.id != c.archetype { continue }
            if calmMood && !["quiet", "warm", "need"].contains(t.family) { continue }
            if t.rare {
                // A rare discovery is once per pet and still dependent on verified facts.
                if pick(8, &state) != 0 { continue }
            }
            let cool: TimeInterval = t.rare ? (t.once ? 0 : 86_400) : (t.id.hasPrefix("memory_") ? 1800 : 240)
            if let last = state.lastTopicAt[t.id], c.now.timeIntervalSince(last) < cool { continue }
            var w = max(1, t.weight)
            if t.id == c.archetype { w *= 7 }
            if t.id == c.mood { w *= 6 }
            if t.id.hasPrefix("memory_") { w *= 2 }
            if t.rare { w *= 8 }
            if t.id.hasPrefix("suggest_") { w *= 2 }
            pool.append(t); score.append(w)
        }
        while !pool.isEmpty {
            var roll = pick(score.reduce(0,+), &state)
            var index = 0
            for i in score.indices { if roll < score[i] { index = i; break }; roll -= score[i] }
            let t = pool.remove(at: index); score.remove(at: index)
            if let proposal = say(t, c, &state, event: nil, allowFrames: true) { return proposal }
        }
        return nil
    }

    private func facts(_ c: DialogueContext) -> Set<String> {
        // Reserved prefixes are derived from actual available actions and actual journal records.
        var f = Set(c.facts.filter { !$0.hasPrefix("action:") && !$0.hasPrefix("memory:") })
        for a in c.availableActions { f.insert("action:" + a) }
        for m in c.memories where m.date <= c.now && !m.id.isEmpty { f.insert("memory:" + m.kind) }
        return f
    }
    private func matchingMemory(_ t: Topic, _ c: DialogueContext, _ state: DialogueState) -> DialogueMemory? {
        guard let requirement = t.requirements.first(where: { $0.hasPrefix("memory:") }) else { return nil }
        let kind = String(requirement.dropFirst(7))
        let found = c.memories.filter { memory in
            memory.kind == kind && memory.date <= c.now && !memory.id.isEmpty &&
            t.tokens.allSatisfy { token in safeDisplay(memory.displayValues[token]) != nil || (token != "food" && safeDisplay(c.displayValues[token]) != nil) }
        }
        return found.sorted { a,b in
            let seenA = state.recentMemoryIDs.contains(a.id), seenB = state.recentMemoryIDs.contains(b.id)
            if seenA != seenB { return !seenA }
            return a.date == b.date ? a.id < b.id : a.date > b.date
        }.first
    }
    private func eligible(_ t: Topic, _ c: DialogueContext, _ state: DialogueState) -> Bool {
        guard let min = DialogueStage(rawValue: t.minStage), c.stage.rank >= min.rank,
              !t.cores(c.stage).isEmpty, !t.once || !state.seenOnce.contains(t.id) else {
            // Newborn needs intentionally borrow only baby's onomatopoeias.
            if c.stage == .newborn && t.id.hasPrefix("need_") { return !t.baby.isEmpty }
            return false
        }
        if t.id == "egg_warm" && c.stage != .egg { return false }
        if t.id == "hatch" && c.stage != .newborn { return false }
        let f = facts(c)
        guard t.requirements.allSatisfy({ f.contains($0) }) else { return false }
        let memory = matchingMemory(t,c,state)
        if t.requirements.contains(where: { $0.hasPrefix("memory:") }) && memory == nil { return false }
        return t.tokens.allSatisfy { token in
            let value = memory?.displayValues[token] ?? (token == "food" && memory != nil ? nil : c.displayValues[token])
            return safeDisplay(value) != nil
        }
    }
    private func sayTopic(_ id: String, _ c: DialogueContext, _ state: inout DialogueState, event: DialogueEvent?, allowFrames: Bool) -> DialogueProposal? {
        guard let t = catalog.topics.first(where: { $0.id == id }), eligible(t,c,state) else { return nil }
        return say(t,c,&state,event: event,allowFrames: allowFrames)
    }

    private func say(_ t: Topic, _ c: DialogueContext, _ state: inout DialogueState, event: DialogueEvent?, allowFrames: Bool) -> DialogueProposal? {
        let memory = matchingMemory(t,c,state)
        let cores = t.id == "joke" && c.stage == .child ? t.mature : t.cores(c.stage)
        let nonverbal = c.stage.rank <= DialogueStage.newborn.rank
        let candidates: [(Int,String)] = Array(cores.enumerated()).map { i,s in (i,s) }
        let fresh = candidates.filter { !state.recentCores.contains(t.id + ":" + String($0.0)) }
        let use = fresh.isEmpty ? candidates : fresh
        guard !use.isEmpty else { return nil }
        let suggestions = t.suggestion.flatMap { c.availableActions.contains($0) ? $0 : nil }
        var choices = t.choices.filter { $0 != "play" || c.availableActions.contains("play") }
        if c.stage.rank < DialogueStage.child.rank { choices = [] }
        if t.id == "riddle", c.stage.rank < DialogueStage.juvenile.rank { choices = [] }
        // A baby only knows single words, and the closers are full adult sentences: never glue them to a baby or child line.
        let frame = allowFrames && c.stage.rank >= DialogueStage.child.rank && !t.id.hasPrefix("need_") && !catalog.unframed.contains(t.id)
        let opening = catalog.openers[c.stage.rawValue] ?? []
        let closing = c.stage.rank >= DialogueStage.juvenile.rank ? catalog.closers[t.family] ?? [] : []
        var fallback: (String, Int)?
        for _ in 0..<18 {
            let (i, core) = use[pick(use.count,&state)]
            var text = core
            if nonverbal && c.stage == .newborn && t.id.hasPrefix("need_") {
                let newbornSounds = ["Piu…", "Mmm…", "¡Ah!", "Uh…"]
                text = newbornSounds[pick(newbornSounds.count,&state)]
            }
            for token in t.tokens {
                guard let value = safeDisplay(memory?.displayValues[token] ?? c.displayValues[token]) else { return nil }
                text = text.replacingOccurrences(of: "{" + token + "}", with: value)
            }
            // Most bubbles are concise. Longer, stage-appropriate variants only in nonurgent conversations.
            if frame {
                if !opening.isEmpty && pick(5,&state) == 0 { text = opening[pick(opening.count,&state)] + " " + text }
                if !closing.isEmpty && pick(5,&state) == 0 { text += " " + closing[pick(closing.count,&state)] }
            }
            if fallback == nil { fallback = (text,i) }
            if !state.recentText.contains(stableHash(text)) || t.id.hasPrefix("need_") {
                fallback = (text,i); break
            }
        }
        guard let (text, index) = fallback else { return nil }
        if !t.id.hasPrefix("need_") && state.recentText.contains(stableHash(text)) { return nil }
        let answer = t.id == "riddle" && index < catalog.riddleAnswers.count ? catalog.riddleAnswers[index] : nil
        if t.once { state.seenOnce.insert(t.id) }
        if let e = event { push(e.id, into: &state.seenEvents, limit: 256) }
        if let m = memory { push(m.id, into: &state.recentMemoryIDs, limit: 48) }
        push(t.id + ":" + String(index), into: &state.recentCores, limit: 72)
        return emit(text, intent: t.id, animation: t.animation, suggestion: suggestions, choices: choices, nonverbal: nonverbal, memoryID: memory?.id, storyID: nil, answer: answer, c: c, state: &state)
    }
    private func choose(_ id: String, _ c: DialogueContext, _ state: inout DialogueState) -> DialogueProposal? {
        guard c.stage.rank >= DialogueStage.child.rank else { return nil }
        switch id {
        case "story", "more_story":
            let options = catalog.stories.filter { $0.id != state.lastStoryID }
            guard !options.isEmpty else { return nil }
            let story = options[pick(options.count,&state)]
            state.lastStoryID = story.id
            return emit(story.begin, intent: story.id + "_begin", animation: "Curious", choices: ["story_continue","quiet"], storyID: story.id, c: c, state: &state)
        case "story_continue":
            guard let story = catalog.stories.first(where: { $0.id == state.storyID }) else { return nil }
            return emit(story.middle, intent: story.id + "_middle", animation: "Curious", choices: ["story_end_a","story_end_b"], storyID: story.id, c: c, state: &state)
        case "story_end_a", "story_end_b":
            guard let story = catalog.stories.first(where: { $0.id == state.storyID }) else { return nil }
            return emit(id == "story_end_a" ? story.endA : story.endB, intent: story.id + "_" + id, animation: "Happy", choices: ["more_story","quiet"], c: c, state: &state)
        case "riddle_answer":
            guard let answer = state.riddleAnswer else { return nil }
            return emit("La respuesta es: " + answer, intent: "riddle_answer", animation: "Happy", choices: ["story","joke"], c: c, state: &state)
        case "joke": return sayTopic("joke",c,&state,event:nil,allowFrames:false)
        case "play": return sayTopic("suggest_play",c,&state,event:nil,allowFrames:false)
        case "quiet": return sayTopic("reply_quiet",c,&state,event:nil,allowFrames:false)
        case "idea": return sayTopic("reply_idea",c,&state,event:nil,allowFrames:false)
        default: return nil
        }
    }
    private func emit(_ text: String, intent: String, animation: String, suggestion: String? = nil, choices: [String] = [], nonverbal: Bool = false, memoryID: String? = nil, storyID: String? = nil, answer: String? = nil, c: DialogueContext, state: inout DialogueState) -> DialogueProposal {
        let labels = ["story":"Cuéntame un cuento", "more_story":"Otro cuento", "joke":"Un chiste", "play":"Jugar", "quiet":"Un rato tranquilo", "idea":"Otra idea", "riddle_answer":"Ver respuesta", "story_continue":"¿Y qué pasó?", "story_end_a":"Que explore un poco más", "story_end_b":"Que comparta su aventura"]
        let valid = choices.compactMap { id in labels[id].map { DialogueChoice(id: id, label: $0) } }
        state.sequence &+= 1
        state.lastSpokenAt = c.now
        state.lastTopicAt[intent] = c.now
        push(stableHash(text), into: &state.recentText, limit: 128)
        state.activeChoices = valid.map(\.id)
        state.choicesExpireAt = valid.isEmpty ? nil : c.now.addingTimeInterval(300)
        state.storyID = storyID
        state.riddleAnswer = answer
        let utterance = DialogueUtterance(id: c.petID + ":" + String(state.sequence), intent: intent, text: text, animation: animation, suggestion: suggestion, choices: valid, nonverbal: nonverbal, mood: c.mood, memoryID: memoryID)
        return DialogueProposal(utterance: utterance, nextState: state)
    }
}

// One file per creature. Store only after a bubble is actually shown.
#if !os(WASI)
public enum DialoguePersistence {
    public static func load(from url: URL, petID: String) throws -> DialogueState {
        guard FileManager.default.fileExists(atPath: url.path) else { return DialogueState(petID: petID) }
        let decoded = try JSONDecoder().decode(DialogueState.self, from: Data(contentsOf: url))
        guard decoded.petID == petID, decoded.version == 1 else { return DialogueState(petID: petID) }
        return decoded
    }
    public static func save(_ state: DialogueState, to url: URL) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(state).write(to: url, options: [.atomic])
    }
}
#endif
