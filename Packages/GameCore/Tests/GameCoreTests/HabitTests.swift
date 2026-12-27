import XCTest
@testable import GameCore

final class HabitTests: XCTestCase {
    private func ready(stageDays: Double = 4, bond: Double = 500, seed: UInt64 = 42) throws -> Harness {
        var h = try Harness(seed: seed)
        h.hatch()
        for _ in 0..<Int(stageDays * 4) { h.advance(6 * hour); h.fill() }
        h.save.pet?.bondXP = bond
        XCTAssertFalse(h.pet.sleep.isAsleep)
        return h
    }

    private func state(_ h: Harness, _ habit: HabitID) -> HabitState { h.pet.routine?.habits[habit.rawValue] ?? HabitState() }

    private func teachDrinking(_ h: inout Harness) throws {
        for _ in 0..<40 where state(h, .drink).learnedAt == nil {
            if h.pet.sleep.isAsleep { h.advance(3 * hour); h.fill(); continue }
            try h.run(.debugSetNeed(.hydration, 50))
            try h.run(.giveWater)
            h.advance(3 * hour)
            h.fill()
        }
        while h.pet.sleep.isAsleep { h.advance(hour); h.fill() }
        XCTAssertNotNil(state(h, .drink).learnedAt)
    }

    func testRepeatingInARowTeachesOnlyOnce() throws {
        var h = try ready()
        for _ in 0..<5 {
            try h.run(.debugSetNeed(.hydration, 40))
            try h.run(.giveWater)
        }
        XCTAssertEqual(state(h, .drink).practice, 1)
        XCTAssertNil(state(h, .drink).learnedAt)
    }

    func testLearnsToDrinkAndThenDoesItAlone() throws {
        var h = try ready()
        try teachDrinking(&h)
        XCTAssertEqual(h.save.journal.filter { $0.kind == "habit" }.count, 1)
        XCTAssertTrue(h.save.pendingMoments.contains { $0.kind == "habit" })
        try h.run(.debugSetNeed(.hydration, 40))
        XCTAssertTrue(h.advance(hour * 1.2).contains(.didHabit(.drink)))
        XCTAssertGreaterThan(h.pet.needs.hydration, 55)
        // Tiene pausa: no sustituye al cuidador.
        XCTAssertTrue(try h.run(.debugSetNeed(.hydration, 20)).isEmpty)
        XCTAssertLessThan(h.pet.needs.hydration, 21)
    }

    func testNeedsBondAndMaturity() throws {
        var h = try ready(stageDays: 4, bond: 0)
        h.save.pet?.routine?.habits["drink"] = { var s = HabitState(); s.practice = 6; return s }()
        h.advance(60)
        XCTAssertNil(state(h, .drink).learnedAt)
        XCTAssertEqual(h.engine.habitReports(of: h.save).first { $0.id == "drink" }?.needsBond, .firstTrust)
        h.save.pet?.bondXP = 80
        h.advance(60)
        XCTAssertNotNil(state(h, .drink).learnedAt)
    }

    func testTidyHabitPreventsDust() throws {
        var h = try ready()
        var learned = HabitState()
        learned.practice = 5
        learned.learnedAt = h.now
        h.save.pet?.routine?.habits["tidy"] = learned
        h.save.home.roomDirt["den"] = 70
        XCTAssertTrue(h.advance(1).contains(.didHabit(.tidy)))
        XCTAssertEqual(h.save.home.dirt(.den), 0)
        h.advance(7 * hour)
        XCTAssertNil(h.pet.clinic?.current)
    }

    func testScenesWaitForTheCaretakerAndSurviveReloading() throws {
        var h = try ready()
        h.save.pendingMoments = []
        try h.run(.checkIn)
        let away = h.advance(5 * hour)
        XCTAssertFalse(away.contains { if case .scene = $0 { return true }; return false }, "a solas no actúa para nadie")
        h.fill(present: false)
        let copy = h
        let first = try h.run(.checkIn)
        XCTAssertTrue(first.contains { if case .scene = $0 { return true }; return false }, "te recibe con una escena")
        var again = copy
        again.save = try JSONDecoder().decode(GameSave.self, from: JSONEncoder().encode(copy.save))
        XCTAssertEqual(try again.run(.checkIn), first, "recargar no cambia lo que ocurre")
        XCTAssertFalse(try h.run(.checkIn).contains { if case .scene = $0 { return true }; return false })
    }

    func testGiftComesAtMostOncePerDayAndIsRecorded() throws {
        var h = try ready(bond: 5000)
        for trait in [TraitKind.empathy, .exploration, .nature] { h.save.pet?.traits[trait] = 100 }
        var gifts: [Int: Int] = [:]
        let before = h.save.wallet.seeds, ledger = h.save.ledger.count
        var total = 0
        for _ in 0..<200 {
            var events = h.advance(hour)
            h.fill()
            if !h.pet.sleep.isAsleep { events += try h.run(.checkIn) }
            for event in events {
                if case let .scene("gift", seeds) = event {
                    gifts[GameEngine.dayIndex(h.now, h.tz), default: 0] += 1
                    total += seeds
                }
            }
        }
        XCTAssertGreaterThan(gifts.count, 2)
        XCTAssertEqual(gifts.values.max(), 1)
        let other = h.save.ledger.dropFirst(ledger).filter { $0.reason != "gift" }.map(\.currencyDelta).reduce(0, +)
        XCTAssertEqual(h.save.wallet.seeds, before + total + other)
    }

    func testPersonalityChangesWhatItDoes() throws {
        func dances(vigor: Double) throws -> Int {
            var h = try ready(bond: 100), count = 0
            for _ in 0..<150 {
                for kind in TraitKind.allCases { h.save.pet?.traits[kind] = 50 }
                h.save.pet?.traits[.vigor] = vigor
                h.save.pet?.traits[.humor] = vigor
                h.advance(1.5 * hour)
                h.fill()
                if h.pet.sleep.isAsleep { continue }
                count += try h.run(.checkIn).filter { if case .scene("dance", _) = $0 { return true }; return false }.count
            }
            return count
        }
        XCTAssertGreaterThan(try dances(vigor: 95), try dances(vigor: 5) * 2)
    }

    func testHabitsAreChunkInvariant() throws {
        var whole = try ready()
        for habit in HabitID.allCases {
            var learned = HabitState()
            learned.learnedAt = whole.now
            whole.save.pet?.routine?.habits[habit.rawValue] = learned
        }
        var parts = whole
        whole.advance(30 * hour)
        for _ in 0..<300 { parts.advance(0.1 * hour) }
        for kind in NeedKind.allCases { XCTAssertEqual(whole.pet.needs[kind], parts.pet.needs[kind], accuracy: 0.01, kind.rawValue) }
        XCTAssertEqual(whole.pet.rng, parts.pet.rng)
    }
}

private extension Harness {
    mutating func fill(present: Bool = true) {
        for kind in NeedKind.allCases { save.pet?.needs[kind] = 90 }
        save.home.roomDirt = [:]
        if present { save.lastInteractionAt = now }
    }
}
