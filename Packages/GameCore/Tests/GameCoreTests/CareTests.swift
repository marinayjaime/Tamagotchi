import XCTest
@testable import GameCore

final class CareTests: XCTestCase {
    func testBasicFoodAndWaterAreFreeWithZeroSeeds() throws {
        var h = try Harness()
        h.hatch()
        h.save.wallet.seeds = 0
        h.save.inventory = [:]
        try h.run(.debugSetNeed(.satiety, 20))
        try h.run(.debugSetNeed(.hydration, 20))
        let fed = try h.run(.feed(foodID: "papilla_valle"))
        XCTAssertTrue(fed.contains { if case .ate = $0 { return true } else { return false } })
        XCTAssertTrue(try h.run(.giveWater).contains(.drank))
        XCTAssertGreaterThan(h.pet.needs.satiety, 20)
        XCTAssertGreaterThan(h.pet.needs.hydration, 20)
        XCTAssertEqual(h.save.wallet.seeds, 0)
    }

    func testRepeatedActionIDConsumesOnce() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.debugSetNeed(.satiety, 10))
        let id = UUID()
        let stock = h.save.inventory["sopa_nube"]!
        try h.run(.feed(foodID: "sopa_nube"), id: id)
        let afterFirst = h.save
        let events = try h.run(.feed(foodID: "sopa_nube"), id: id)
        XCTAssertEqual(events, [.duplicateIgnored])
        XCTAssertEqual(h.save, afterFirst, "repetir un ActionID no cambia nada")
        XCTAssertEqual(h.save.inventory["sopa_nube"], stock - 1)
    }

    func testFullPetRefusesFoodWithoutConsuming() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.debugSetNeed(.satiety, 99))
        let stock = h.save.inventory["sopa_nube"]!
        XCTAssertEqual(try h.run(.feed(foodID: "sopa_nube")), [.refusedFood(reason: .full)])
        XCTAssertEqual(h.save.inventory["sopa_nube"], stock)
        try h.run(.debugSetNeed(.hydration, 99))
        XCTAssertEqual(try h.run(.giveWater), [.refusedWater])
    }

    func testFeedingErrorsLeaveStateUntouched() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.debugSetNeed(.satiety, 10))
        let before = h.save
        XCTAssertEqual(h.attempt(.feed(foodID: "no_existe")), .failure(.unknownItem("no_existe")))
        XCTAssertEqual(h.attempt(.feed(foodID: "brochetas_bosque")), .failure(.stageTooYoung(required: .juvenile)))
        h.save.inventory["sopa_nube"] = 0
        let emptied = h.save
        XCTAssertEqual(h.attempt(.feed(foodID: "sopa_nube")), .failure(.notInInventory("sopa_nube")))
        XCTAssertEqual(h.save, emptied)
        XCTAssertEqual(before.pet, emptied.pet)
    }

    func testDigestionLeadsToToiletOrCleanAccident() throws {
        var h = try Harness()
        h.hatch()
        for _ in 0..<3 {
            try h.run(.debugSetNeed(.satiety, 10))
            try h.run(.feed(foodID: "papilla_valle"))
        }
        XCTAssertEqual(h.pet.digestion.count, 3)
        try h.run(.debugSetNeed(.bathroom, 20))
        h.advance(2 * hour)
        XCTAssertTrue(h.pet.digestion.isEmpty)
        XCTAssertGreaterThan(h.save.home.dirt(.den), 0, "sin hábito todavía, queda algo que limpiar")
        XCTAssertGreaterThan(h.pet.needs.bathroom, 50)
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        XCTAssertTrue(try h.run(.cleanRoom(.den)).contains(.roomCleaned(.den)))
        XCTAssertEqual(h.save.home.dirt(.den), 0)
        XCTAssertEqual(h.attempt(.cleanRoom(.den)), .failure(.notNeeded))
    }

    func testTrainedPetUsesToiletAlone() throws {
        var h = try Harness()
        h.hatch()
        h.save.pet!.toiletTraining = 100
        try h.run(.debugSetNeed(.bathroom, 6))
        let events = h.advance(2 * hour)
        XCTAssertTrue(events.contains(.usedToilet))
        XCTAssertEqual(h.save.home.dirt(.den), 0)
    }

    func testCaressHasDiminishingReturns() throws {
        var h = try Harness()
        h.hatch()
        var strengths: [Double] = []
        for _ in 0..<12 {
            for event in try h.run(.caress) {
                if case let .caressed(strength) = event { strengths.append(strength) }
            }
        }
        XCTAssertEqual(strengths.first, 1)
        XCTAssertEqual(strengths.last ?? 1, 0, accuracy: 0.001, "acariciar sin parar deja de dar beneficio")
        let bond = h.pet.bondXP, xp = h.pet.totalXP
        for _ in 0..<50 { try h.run(.caress) }
        XCTAssertEqual(h.pet.bondXP, bond, accuracy: 0.001)
        XCTAssertEqual(h.pet.totalXP, xp, "no hay XP infinita por tocar")
        h.advance(20 * 60)
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        let later = try h.run(.caress)
        XCTAssertTrue(later.contains(.caressed(strength: 1)), "la ternura se recarga con el tiempo")
    }

    func testSleepCommands() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.debugSetNeed(.energy, 95))
        XCTAssertEqual(h.attempt(.startSleep), .failure(.notSleepy), "a media mañana y descansado no tiene sueño")
        try h.run(.debugSetNeed(.energy, 60))
        XCTAssertTrue(try h.run(.startSleep).contains(.fellAsleep(kind: .nap, automatic: false)))
        XCTAssertEqual(h.attempt(.feed(foodID: "papilla_valle")), .failure(.asleep))
        XCTAssertEqual(h.attempt(.startSleep), .failure(.asleep))
        let events = h.advance(3 * hour)
        XCTAssertTrue(events.contains(.wokeUp(automatic: true)), "la siesta termina sola al recuperarse")
        XCTAssertEqual(h.attempt(.wake), .failure(.notAsleep))
    }

    func testManualWakeAtNightIsRespectedForAWhile() throws {
        var h = try Harness()
        h.hatch()
        h.advance(14 * hour) // 00:00
        XCTAssertTrue(h.pet.sleep.isAsleep)
        try h.run(.wake)
        h.advance(20 * 60)
        XCTAssertFalse(h.pet.sleep.isAsleep, "no se vuelve a dormir de inmediato")
        h.advance(40 * 60)
        XCTAssertTrue(h.pet.sleep.isAsleep, "pasado el margen, vuelve a dormirse solo")
    }

    func testNewbornNapsOnItsOwn() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        try h.run(.debugSetNeed(.energy, 47))
        let events = h.advance(40 * 60)
        XCTAssertTrue(events.contains(.fellAsleep(kind: .nap, automatic: true)))
    }

    func testCriticalEventOpensOnceAndClosesWhenFixed() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        try h.run(.debugSetNeed(.hydration, 11))
        var opened = 0
        for _ in 0..<40 {
            for event in h.advance(5 * 60) where event == .needBecameCritical(.hydration) { opened += 1 }
        }
        XCTAssertEqual(opened, 1, "una necesidad crítica genera un único evento, no cien")
        XCTAssertEqual(h.pet.careEvents.filter { $0.need == .hydration && $0.resolvedAt == nil }.count, 1)
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        let events = try h.run(.giveWater)
        XCTAssertTrue(events.contains(.needRecovered(.hydration)))
        XCTAssertTrue(h.pet.careEvents.allSatisfy { $0.resolvedAt != nil })
    }

    func testHealthDropsOnlyAfterGraceAndRecovers() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        for kind in NeedKind.allCases { try h.run(.debugSetNeed(kind, 90)) }
        try h.run(.debugSetNeed(.hydration, 5))
        h.advance(2 * hour)
        XCTAssertEqual(h.pet.needs.health, 90, accuracy: 0.01, "dentro del margen de gracia la salud no baja")
        h.advance(4 * hour)
        XCTAssertLessThan(h.pet.needs.health, 90)
        let low = h.pet.needs.health
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        for kind in NeedKind.allCases where kind != .health { try h.run(.debugSetNeed(kind, 95)) }
        h.advance(3 * hour)
        XCTAssertGreaterThan(h.pet.needs.health, low, "la salud se recupera con cuidados")
    }

    func testSereneModeNeverReachesCriticalAndCaretakerHelps() throws {
        var h = try Harness(mode: .serene)
        h.hatch()
        var caretaker = 0
        for _ in 0..<(30 * 4) {
            for event in h.advance(6 * hour) where event == .caretakerHelped { caretaker += 1 }
            XCTAssertEqual(h.pet.status, .active)
            for kind in NeedKind.allCases where kind != .bathroom {
                XCTAssertGreaterThanOrEqual(h.pet.needs[kind], 19.99, "\(kind) no cae por debajo del suelo sereno")
            }
            XCTAssertGreaterThanOrEqual(h.pet.needs.health, 45)
        }
        XCTAssertGreaterThan(caretaker, 20, "en una ausencia de un mes la cuidadora pasa a diario")
        XCTAssertNotNil(h.save.awayReport)
        XCTAssertLessThanOrEqual(h.save.awayReport!.items.count, 5)
    }

    func testStandardAbsenceLeadsToShelterWithoutLoss() throws {
        for mode in [CareMode.standard, .challenge] {
            var h = try Harness(mode: mode)
            h.hatch()
            let xpBefore = h.pet.totalXP
            h.advance(30 * day)
            XCTAssertEqual(h.pet.status, .sheltered)
            XCTAssertGreaterThanOrEqual(h.pet.totalXP, xpBefore)
            XCTAssertGreaterThanOrEqual(h.pet.needs.health, 0)
            XCTAssertGreaterThan(h.pet.developmentSeconds, 20 * day, "el desarrollo no se pierde por la ausencia")
            XCTAssertEqual(h.attempt(.giveWater), .failure(.sheltered))
            XCTAssertTrue(try h.run(.leaveShelter).contains(.leftShelter))
            XCTAssertEqual(h.pet.status, .active)
            for kind in NeedKind.allCases { XCTAssertGreaterThanOrEqual(h.pet.needs[kind], 60) }
            XCTAssertEqual(h.attempt(.leaveShelter), .failure(.notSheltered))
        }
    }

    func testNamesAreNormalizedAndValidated() throws {
        XCTAssertEqual(NameRules.normalize("  Miga   de\tpan "), "Miga de pan")
        XCTAssertEqual(NameRules.normalize("Cafe\u{301}"), "Café")
        XCTAssertEqual(NameRules.normalize("🌱Brote👨‍👩‍👧"), "🌱Brote👨‍👩‍👧")
        XCTAssertNil(NameRules.normalize("   "))
        XCTAssertNil(NameRules.normalize(String(repeating: "a", count: 25)))
        XCTAssertEqual(NameRules.normalize("a\nb\u{0}c"), "a b c")
        var h = try Harness()
        XCTAssertEqual(h.attempt(.renamePet("")), .failure(.invalidName))
        try h.run(.renamePet("Lía ✨"))
        XCTAssertEqual(h.pet.name, "Lía ✨")
    }

    func testDebugCommandsRejectedOutsideDebug() throws {
        var h = try Harness(debug: false)
        h.hatch()
        XCTAssertEqual(h.attempt(.debugGrantSeeds(500)), .failure(.debugOnly))
        XCTAssertEqual(h.attempt(.debugGrantXP(500)), .failure(.debugOnly))
        XCTAssertEqual(h.attempt(.debugSetNeed(.energy, 100)), .failure(.debugOnly))
    }

    func testNonFiniteInputsAreRejected() throws {
        var h = try Harness()
        h.hatch()
        XCTAssertEqual(h.attempt(.bath(quality: .nan)), .failure(.invalidValue))
        XCTAssertEqual(h.attempt(.debugSetNeed(.energy, .infinity)), .failure(.invalidValue))
        XCTAssertEqual(h.attempt(.startPause(hours: -3)), .failure(.invalidValue))
        XCTAssertEqual(h.attempt(.setSleepSchedule(bedtimeMinutes: 600, wakeMinutes: 660)), .failure(.invalidSchedule))
        XCTAssertTrue(h.pet.needs.isValid)
    }
}
