import XCTest
@testable import GameCore

final class SkillTests: XCTestCase {
    private func grown(_ points: [SkillID: Double] = [:]) throws -> Harness {
        var h = try Harness()
        h.hatch()
        for (skill, value) in points {
            var state = SkillState()
            state.points = value
            h.save.pet?.skills?[skill.rawValue] = state
        }
        h.fill()
        return h
    }

    private func points(_ h: Harness, _ skill: SkillID) -> Double { h.pet.skills?[skill.rawValue]?.points ?? 0 }
    private func report(_ h: Harness, _ skill: SkillID) -> SkillReport {
        h.engine.skillsReport(of: h.save, at: h.now, timeZone: h.tz)!.skills.first { $0.id == skill.rawValue }!
    }

    func testOnlyRealPracticeCounts() throws {
        var h = try grown()
        XCTAssertEqual(h.pet.skills, [:])
        try h.run(.bath(quality: 1))
        XCTAssertEqual(points(h, .selfCare), 0, "bañar a quien está limpio no enseña nada")
        h.save.pet?.needs[.hygiene] = 30
        try h.run(.bath(quality: 1))
        XCTAssertEqual(points(h, .selfCare), 6)
        try h.run(.caress)
        XCTAssertEqual(points(h, .sociability), 2)
        for _ in 0..<40 { try h.run(.caress) }
        XCTAssertLessThan(points(h, .sociability), 20, "las caricias sin pausa se agotan")
        h.save.pet?.stage = .child
        try h.run(.completeMiniGame(gameID: RainGame.gameID, score: 0, durationSeconds: 45))
        XCTAssertEqual(points(h, .athletics), 0, "dejar el juego quieto no es practicar")
    }

    func testDailyPracticeFadesButNeverBlocksCare() throws {
        var h = try grown()
        for _ in 0..<200 { h.save.pet?.needs[.hygiene] = 30; try h.run(.bath(quality: 1)) }
        let first = points(h, .selfCare)
        XCTAssertGreaterThan(first, 45)
        XCTAssertLessThanOrEqual(first, 61)
        XCTAssertTrue(report(h, .selfCare).tired)
        // Retrasar el reloj no devuelve la práctica del día.
        h.now = h.now.addingTimeInterval(-2 * day)
        h.save.pet?.needs[.hygiene] = 30
        _ = h.attempt(.bath(quality: 1))
        XCTAssertLessThan(points(h, .selfCare) - first, 0.5)
        h.now = h.now.addingTimeInterval(3 * day)
        h.advance(0)
        h.fill()
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        h.save.pet?.needs[.hygiene] = 30
        let before = points(h, .selfCare)
        try h.run(.bath(quality: 1))
        XCTAssertEqual(points(h, .selfCare) - before, 6, accuracy: 1e-9)
    }

    func testLevelsRewardOnceAndStopAtTheTop() throws {
        var h = try grown([.selfCare: 11])
        h.save.pet?.needs[.hygiene] = 30
        let events = try h.run(.bath(quality: 1))
        XCTAssertTrue(events.contains(.skillLevel(skill: .selfCare, level: 1)))
        h.save.pet?.needs[.hygiene] = 30
        XCTAssertFalse(try h.run(.bath(quality: 1)).contains(.skillLevel(skill: .selfCare, level: 1)))
        XCTAssertEqual(h.engine.skillLevel(points: 1e9).level, 20)
        var top = try grown([.selfCare: 1e6])
        top.save.pet?.needs[.hygiene] = 30
        try top.run(.bath(quality: 1))
        XCTAssertEqual(points(top, .selfCare), 1e6)
        XCTAssertEqual(report(top, .selfCare).needed, 0)
    }

    func testOneTalentPerStepAndChangingKeepsPractice() throws {
        var h = try grown([.athletics: 140])
        XCTAssertEqual(h.engine.skillsReport(of: h.save, at: h.now, timeZone: h.tz)?.openSlots, 1)
        XCTAssertEqual(h.attempt(.chooseTalent("bigBowl")), .failure(.notNeeded), "le falta nivel")
        XCTAssertEqual(h.attempt(.chooseTalent("otro")), .failure(.unknownItem("otro")))
        XCTAssertEqual(h.attempt(.chooseTalent("goodEye")), .failure(.notNeeded), "otra habilidad sin práctica")
        XCTAssertTrue(try h.run(.chooseTalent("runner")).contains(.talentChosen(id: "runner")))
        XCTAssertEqual(h.engine.skillsReport(of: h.save, at: h.now, timeZone: h.tz)?.openSlots, 0)
        XCTAssertEqual(h.attempt(.chooseTalent("joker")), .failure(.notNeeded), "hay que esperar para cambiar")
        XCTAssertGreaterThan(report(h, .athletics).talents.first { $0.id == "joker" }!.secondsLeft, 0)
        h.advance(20 * hour)
        try h.run(.chooseTalent("joker"))
        XCTAssertEqual(h.pet.skills?["athletics"]?.talents, ["4": "joker"])
        XCTAssertEqual(points(h, .athletics), 140)
        let copy = try JSONDecoder().decode(GameSave.self, from: JSONEncoder().encode(h.save))
        XCTAssertEqual(copy.pet?.skills, h.pet.skills)
    }

    /// Cada talento cambia de verdad lo que dice su texto.
    func testEveryTalentHasItsEffect() throws {
        func measure(_ id: String?, _ effect: TalentEffect) throws -> Double {
            var h = try grown(Dictionary(uniqueKeysWithValues: SkillID.allCases.map { ($0, 5000) }))
            h.save.pet?.stage = .child
            for kind in NeedKind.allCases { h.save.pet?.needs[kind] = 50 }
            if let id { try h.run(.chooseTalent(id)) }
            h.save.pet?.rng = SeededRNG(seed: 1)
            let before = h.pet.needs
            func change(_ kind: NeedKind, _ command: GameCommand) throws -> Double { try h.run(command); return abs(h.pet.needs[kind] - before[kind]) }
            func decay(_ kind: NeedKind) -> Double { abs(h.engine.segmentRates(h.save, at: h.now, h.tz).needs[kind] ?? 0) }
            func asleep(_ kind: NeedKind) -> Double {
                let since = h.now
                h.save.pet?.sleep = SleepState(isAsleep: true, kind: .nap, since: since)
                return decay(kind)
            }
            let toy = GameCommand.playWithToy(toyID: "ovillo_musgo"), game = GameCommand.completeMiniGame(gameID: MemoryGame.gameID, score: 40, durationSeconds: 60)
            switch effect {
            case .playEnergy: return try change(.energy, toy)
            case .playHappiness: return try change(.happiness, toy)
            case .playSocial: return try change(.social, toy)
            case .gameEnergy: return try change(.energy, game)
            case .gameHappiness: return try change(.happiness, game)
            case .caressSocial: return try change(.social, .caress)
            case .caressRest: try h.run(.caress); return 1 - h.pet.affectionCharge
            case .bathComfort: return try change(.comfort, .bath(quality: 1))
            case .brushHygiene: return try change(.hygiene, .brushTeeth)
            case .sleepEnergy: return asleep(.energy)
            case .sleepComfort: return asleep(.comfort)
            case .socialDecay: return decay(.social)
            case .hygieneDecay: return decay(.hygiene)
            case .comfortDecay: return decay(.comfort)
            case .bathroomDecay: return decay(.bathroom)
            case .rainBowl: return (h.engine.startMiniGame(RainGame.gameID, seed: 1, for: h.pet) as! RainGame).bowlHalf
            case .gardenMoves: return Double((h.engine.startMiniGame(GardenGame.gameID, seed: 1, for: h.pet) as! GardenGame).moves)
            case .memoryPreview:
                var memory = h.engine.startMiniGame(MemoryGame.gameID, seed: 1, for: h.pet) as! MemoryGame
                while memory.phase == .preview { _ = memory.step(0.01) }
                return memory.elapsed
            case .recoveryTime:
                var clinic = ClinicState()
                clinic.current = Episode(ailment: "tired", startedAt: h.now)
                clinic.current?.treatedAt = h.now
                h.save.pet?.clinic = clinic
                return h.engine.clinicBoundaries(h.pet)[0].timeIntervalSince(h.now)
            case .habitRest:
                var routine = RoutineState(), habit = HabitState()
                habit.learnedAt = h.now
                habit.lastAt = h.now
                routine.habits["drink"] = habit
                h.save.pet?.routine = routine
                return h.engine.routineBoundaries(h.pet)[0].timeIntervalSince(h.now)
            }
        }
        for rule in try GameEngine.standard().balance.skills.talents {
            let plain = try measure(nil, rule.effect), chosen = try measure(rule.id, rule.effect)
            XCTAssertGreaterThan(plain, 0, rule.id)
            if rule.effect == .gardenMoves { XCTAssertEqual(chosen, plain + rule.value) } else { XCTAssertEqual(chosen / plain, rule.value, accuracy: 0.02, rule.id) }
        }
    }

    func testOldSavesKeepPartOfWhatTheyPractised() throws {
        var h = try grown()
        for _ in 0..<20 { h.advance(4 * hour); h.fill(); if h.pet.sleep.isAsleep { continue }; _ = h.attempt(.playWithToy(toyID: "ovillo_musgo")) }
        h.save.pet?.skills = nil
        h.advance(60)
        XCTAssertGreaterThan(points(h, .athletics), 5)
        XCTAssertEqual(points(h, .logic), 0)
        let before = h.pet.skills
        h.advance(hour)
        XCTAssertEqual(h.pet.skills, before, "solo se calcula una vez")
        h.save.goals?.counts["plays"] = 100_000
        h.save.pet?.skills = nil
        h.advance(60)
        XCTAssertEqual(points(h, .athletics), h.engine.balance.skills.pastMax)
    }

    func testTalentsDoNotBreakLongAbsences() throws {
        var a = try grown(Dictionary(uniqueKeysWithValues: SkillID.allCases.map { ($0, 5000) }))
        for id in ["innerPeace", "freshFur", "ownRhythm", "helper", "deepSleeper", "quickHealer"] { try a.run(.chooseTalent(id)) }
        var b = a
        a.advance(3 * day)
        for _ in 0..<72 { b.advance(hour) }
        for kind in NeedKind.allCases { XCTAssertEqual(a.pet.needs[kind], b.pet.needs[kind], accuracy: 1e-4, kind.rawValue) }
        XCTAssertEqual(a.pet.skills, b.pet.skills)
    }
}

private extension Harness {
    mutating func fill() {
        for kind in NeedKind.allCases { save.pet?.needs[kind] = 90 }
        save.home.roomDirt = [:]
        save.lastInteractionAt = now
    }
}
