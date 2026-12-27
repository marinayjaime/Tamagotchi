import Foundation
import XCTest
@testable import NidoDialogue

final class DialogueEngineTests: XCTestCase {
    let now = Date(timeIntervalSince1970: 1_800_000_000)
    func context(_ stage: DialogueStage = .adult) -> DialogueContext {
        var c = DialogueContext(petID: "test-pet", stage: stage, now: now)
        c.availableActions = ["feed","play","caress","water"]
        return c
    }
    func testEggIsSilentExceptWarmth() throws {
        let engine = try DialogueEngine()
        let c = context(.egg), s = DialogueState(petID: c.petID)
        XCTAssertNil(engine.propose(.spontaneous, context: c, state: s))
        XCTAssertNil(engine.propose(.tap, context: c, state: s))
        let p = try XCTUnwrap(engine.propose(.event(.init(id:"warm", intent:"egg_warm")), context:c,state:s))
        XCTAssertTrue(p.utterance.nonverbal)
        XCTAssertNil(p.utterance.suggestion)
    }
    func testNewbornDoesNotSpeakAdultLanguage() throws {
        let engine = try DialogueEngine()
        var c = context(.newborn)
        let s = DialogueState(petID: c.petID)
        c.need = DialogueNeed("satiety", .critical)
        let p = try XCTUnwrap(engine.propose(.spontaneous,context:c,state:s))
        XCTAssertTrue(p.utterance.nonverbal)
        XCTAssertEqual(p.utterance.intent,"need_satiety")
        XCTAssertTrue(p.utterance.choices.isEmpty)
    }
    /// Un bebé solo dice palabras sueltas y a un niño no se le pega una coletilla de adulto.
    func testBabyAndChildSpeakTheirAge() throws {
        let engine = try DialogueEngine()
        let closers = engine.catalog.closers.values.flatMap { $0 }
        let baby = Set(engine.catalog.topics.flatMap(\.baby))
        for stage in [DialogueStage.baby, .child] {
            var spoken = 0
            for pet in 0..<60 {
                var c = context(stage)
                c.petID = "pet-\(pet)"
                c.archetype = engine.catalog.archetypes[pet % engine.catalog.archetypes.count]
                c.mood = ["content", "happy", "radiant", "bored", "sad"][pet % 5]
                c.facts = [["morning", "afternoon", "evening", "night"][pet % 4]]
                var s = DialogueState(petID: c.petID)
                for turn in 0..<60 {
                    c.now = now.addingTimeInterval(Double(turn) * 2000)
                    let request: DialogueRequest = turn % 3 == 0 ? .greeting : turn % 3 == 1 ? .tap : .spontaneous
                    guard let p = engine.propose(request, context: c, state: s) else { continue }
                    spoken += 1
                    s = p.nextState
                    let text = p.utterance.text
                    if stage == .baby { XCTAssertTrue(baby.contains(text), text) }
                    XCTAssertFalse(closers.contains { text.hasSuffix(" " + $0) }, text)
                }
            }
            XCTAssertGreaterThan(spoken, 500)
        }
    }
    func testUrgentNeedAndUnavailableAction() throws {
        let engine = try DialogueEngine()
        var c = context(); c.need = .init("hydration",.critical); c.availableActions = []
        let p = try XCTUnwrap(engine.propose(.tap, context:c,state:.init(petID:c.petID)))
        XCTAssertEqual(p.utterance.intent, "need_hydration")
        XCTAssertNil(p.utterance.suggestion)
        XCTAssertTrue(p.utterance.choices.isEmpty)
        XCTAssertNil(engine.propose(.tap,context:c,state:p.nextState))
    }
    func testEventRequiresConfirmationAndCannotBeReplayed() throws {
        let engine = try DialogueEngine()
        var c = context(); let s = DialogueState(petID:c.petID)
        let e = DialogueEvent(id:"action-1",intent:"ate_favorite")
        XCTAssertNil(engine.propose(.event(e),context:c,state:s))
        c.facts.insert("favoriteConfirmed")
        let p = try XCTUnwrap(engine.propose(.event(e),context:c,state:s))
        XCTAssertEqual(p.utterance.intent,"ate_favorite")
        c.now = now.addingTimeInterval(600)
        XCTAssertNil(engine.propose(.event(e),context:c,state:p.nextState))
    }
    func testMemoryNeedsActualEntry() throws {
        let engine = try DialogueEngine()
        var c = context()
        var s = DialogueState(petID:c.petID)
        c.facts.insert("memory:born") // Reserved prefix cannot be forged.
        for _ in 0..<100 {
            if let p = engine.propose(.tap,context:c,state:s) {
                XCTAssertNotEqual(p.utterance.intent,"memory_born")
                XCTAssertFalse(engine.catalog.events.contains(p.utterance.intent))
                s = p.nextState
            }
            c.now.addTimeInterval(600)
        }
        c.memories = [.init(id:"born-1",kind:"born",date:now)]
        var observed = false
        for _ in 0..<200 {
            if let p = engine.propose(.tap, context:c,state:s) {
                if p.utterance.intent == "memory_born" {
                    XCTAssertEqual(p.utterance.memoryID,"born-1")
                    observed = true
                }
                s = p.nextState
            }
            c.now.addTimeInterval(1800)
        }
        XCTAssertTrue(observed)
    }
    func testDeterministicAndPersisted() throws {
        let engine = try DialogueEngine()
        let c = context(), s = DialogueState(petID:c.petID)
        let a = try XCTUnwrap(engine.propose(.greeting,context:c,state:s))
        let b = try XCTUnwrap(engine.propose(.greeting,context:c,state:s))
        XCTAssertEqual(a.utterance.text,b.utterance.text)
        let decoded = try JSONDecoder().decode(DialogueState.self, from: JSONEncoder().encode(a.nextState))
        XCTAssertEqual(decoded.recentText,a.nextState.recentText)
        XCTAssertEqual(decoded.randomState,a.nextState.randomState)
        XCTAssertEqual(decoded.sequence,1)
    }
    func testQuietAndStoryConversation() throws {
        let engine = try DialogueEngine()
        var c = context()
        var s = DialogueState(petID:c.petID)
        s.activeChoices = ["story"]; s.choicesExpireAt = now.addingTimeInterval(300)
        let a = try XCTUnwrap(engine.propose(.choice("story"),context:c,state:s))
        c.now.addTimeInterval(4)
        let b = try XCTUnwrap(engine.propose(.choice("story_continue"),context:c,state:a.nextState))
        XCTAssertEqual(a.nextState.storyID,b.nextState.storyID)
        c.now.addTimeInterval(4)
        let d = try XCTUnwrap(engine.propose(.choice("story_end_b"),context:c,state:b.nextState))
        XCTAssertNil(d.nextState.storyID)
        XCTAssertTrue(d.utterance.choices.contains(where: { $0.id == "more_story" }))
        c.paused = true
        XCTAssertNil(engine.propose(.tap,context:c,state:d.nextState))
        c.paused = false; c.sleeping = true
        XCTAssertNil(engine.propose(.tap,context:c,state:d.nextState))
    }
    func testClockDiscoveryOnceAndNoFutureMemories() throws {
        let engine = try DialogueEngine()
        var c = context()
        c.facts.insert("clock1133")
        c.memories = [.init(id:"future-1",kind:"born",date:now.addingTimeInterval(100_000_000))]
        var s = DialogueState(petID:c.petID)
        var seen = 0
        for _ in 0..<500 {
            if let p = engine.propose(.tap,context:c,state:s) {
                if p.utterance.intent == "egg_1133" { seen += 1 }
                XCTAssertNotEqual(p.utterance.memoryID,"future-1")
                s = p.nextState
            }
            c.now.addTimeInterval(600)
        }
        XCTAssertEqual(seen,1)
    }
}

extension DialogueEngineTests {
    func testOnboardingPersistsWorldBeforeEggCreation() throws {
        let w = try NarrativeWorld()
        var o = NarrativeOnboarding()
        XCTAssertEqual(w.biomes.count,8)
        for _ in w.intro { XCTAssertTrue(o.apply(.next,world:w)) }
        XCTAssertEqual(o.step,.chooseBiome)
        XCTAssertFalse(o.apply(.selectBiome("unknown"),world:w))
        XCTAssertTrue(o.apply(.selectBiome("pearlcove"),world:w))
        XCTAssertTrue(o.apply(.selectLineage("nacar"),world:w))
        XCTAssertTrue(o.apply(.names(pet:"Nube",caretaker:""),world:w))
        XCTAssertTrue(o.apply(.confirm,world:w))
        XCTAssertEqual(o.step,.creationPending)
        XCTAssertNil(o.petID)
        let reopened = try JSONDecoder().decode(NarrativeOnboarding.self,from:JSONEncoder().encode(o))
        XCTAssertEqual(reopened,o)
        XCTAssertTrue(o.apply(.eggCreated(petID:"real-id"),world:w))
        XCTAssertEqual(o.step,.complete)
        XCTAssertEqual(o.biomeID,"pearlcove")
    }
    func testWorldChapterRequiresActiveBiomeAndRealStageEvent() throws {
        let engine = try DialogueEngine()
        var c = context(.child); c.activeBiomeID = "mistwood"
        let s = DialogueState(petID:c.petID)
        let p = try XCTUnwrap(engine.propose(.event(.init(id:"stage1",intent:"stage_changed")),context:c,state:s))
        XCTAssertEqual(p.utterance.intent,"world:mistwood:child")
        XCTAssertTrue(p.nextState.seenOnce.contains("world:mistwood:child"))
        c.activeBiomeID = nil
        let q = try XCTUnwrap(engine.propose(.event(.init(id:"stage1",intent:"stage_changed")),context:c,state:s))
        XCTAssertEqual(q.utterance.intent,"stage_changed")
    }
}
