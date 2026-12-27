import XCTest
@testable import GameCore

final class GutTests: XCTestCase {
    private func ready(_ bowel: Double = 40, bathroom: Double = 40) throws -> Harness {
        var h = try Harness()
        h.hatch()
        h.save.pet?.digestion = []
        h.save.pet?.needs.bathroom = bathroom
        h.save.pet?.gut?.bowel = bowel
        return h
    }

    func testNewbornAsksWithinItsFirstMinutesOfCare() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.feed(foodID: "papilla_valle"))
        try h.run(.giveWater)
        XCTAssertTrue(h.advance(30 * 60).contains(.urge), "recién nacida digiere deprisa y lo dice")
        XCTAssertGreaterThan(h.pet.gut?.bowel ?? 0, h.engine.balance.gut.poopFrom)
    }

    func testSolidFoodMakesPoopAndWaterMakesPuddles() throws {
        var fed = try ready(40, bathroom: 6)
        XCTAssertTrue(fed.advance(hour).contains(.accident(room: .den)))
        XCTAssertEqual(fed.save.home.messes?.first?.kind, .poop)
        XCTAssertGreaterThan(fed.pet.needs.bathroom, 90)

        var watered = try ready(5, bathroom: 6)
        watered.advance(hour)
        XCTAssertEqual(watered.save.home.messes?.first?.kind, .puddle)
        XCTAssertEqual(watered.pet.gut?.bowel ?? 0, 5, accuracy: 0.001, "el pis no vacía la tripa")
    }

    func testDietShowsInTheStool() throws {
        var sweet = try ready(40, bathroom: 6)
        let sweets = sweet.engine.catalog.foods.filter { sweet.engine.balance.clinic.sweetCategories.contains($0.category) }.prefix(1).map(\.id)
        sweet.save.pet?.recentMeals = Array(repeating: sweets[0], count: 3)
        sweet.advance(hour)
        XCTAssertEqual(sweet.save.home.messes?.first?.stool, .soft)

        var dry = try ready(40, bathroom: 6)
        dry.save.pet?.needs.hydration = 20
        let comfort = dry.pet.needs.comfort
        dry.advance(hour)
        XCTAssertEqual(dry.save.home.messes?.first?.stool, .hard)
        XCTAssertLessThan(dry.pet.needs.comfort, comfort - 7)
        XCTAssertGreaterThan(dry.pet.gut?.bowel ?? 0, 0, "estreñida: no sale todo")
    }

    func testMessSmellsUntilItMakesHerIll() throws {
        var h = try ready(40, bathroom: 6)
        h.advance(hour)
        let fresh = h.engine.dirt(h.save, .den)
        XCTAssertGreaterThan(fresh, 10)
        for _ in 0..<30 {
            for need in [NeedKind.satiety, .hydration, .energy, .bathroom, .hygiene] { h.save.pet?.needs[need] = 90 }
            h.advance(hour)
        }
        XCTAssertGreaterThan(h.engine.dirt(h.save, .den), 60)
        XCTAssertEqual(h.pet.clinic?.current?.ailment, "dust")
    }

    func testCleaningTakesOneGestureOrTwo() throws {
        var h = try ready(40, bathroom: 6)
        h.advance(35 * 60)
        let fresh = try XCTUnwrap(h.save.home.messes?.first)
        let events = try h.run(.cleanMess(fresh.id))
        XCTAssertTrue(events.contains(.messScooped(id: fresh.id.uuidString)))
        XCTAssertTrue(events.contains(.roomCleaned(.den)))
        XCTAssertNil(h.save.home.messes)
        XCTAssertEqual(h.save.home.compost, 1)
        XCTAssertEqual(h.attempt(.cleanMess(fresh.id)), .failure(.notNeeded))

        var old = try ready(40, bathroom: 6)
        old.advance(3 * hour)
        let mess = try XCTUnwrap(old.save.home.messes?.first)
        XCTAssertFalse(try old.run(.cleanMess(mess.id)).contains(.roomCleaned(.den)))
        XCTAssertEqual(old.save.home.messes?.first?.kind, .stain, "seca, deja mancha")
        XCTAssertTrue(try old.run(.cleanMess(mess.id)).contains(.roomCleaned(.den)))
    }

    func testLearnsLittleByLittleAndForgetsToFlush() throws {
        var alone = 0, blocked = 0
        for seed in 0..<40 {
            var h = try ready(40, bathroom: 19)
            h.save.pet?.rng = SeededRNG(seed: UInt64(seed * 7 + 1))
            h.save.pet?.toiletTraining = 50
            let events = h.advance(3 * hour)
            if events.contains(.usedToilet) {
                alone += 1
                XCTAssertEqual(h.save.home.toiletFull, true)
                h.save.pet?.needs.bathroom = 19
                h.save.pet?.toiletTraining = 100
                if h.advance(12 * hour).contains(.accident(room: .den)) { blocked += 1 }
                XCTAssertTrue(try h.run(.flushToilet).contains(.flushed))
                XCTAssertEqual(h.attempt(.flushToilet), .failure(.notNeeded))
            }
        }
        XCTAssertTrue((8...32).contains(alone), "con media práctica acierta unas veces sí y otras no: \(alone)")
        XCTAssertEqual(blocked, alone, "nadie usa un váter sin tirar de la cadena")
    }

    func testPraiseRightAfterTheToiletTeaches() throws {
        var h = try ready(40, bathroom: 30)
        try h.run(.useToilet)
        let taught = h.pet.toiletTraining
        XCTAssertTrue(try h.run(.caress).contains(.toiletPraised))
        XCTAssertGreaterThan(h.pet.toiletTraining, taught)
        XCTAssertFalse(try h.run(.caress).contains(.toiletPraised), "una vez por visita")
    }

    func testAbsenceDoesNotDependOnHowItIsSplit() throws {
        var whole = try ready(40, bathroom: 30), parts = whole
        whole.advance(20 * hour)
        for _ in 0..<80 { parts.advance(15 * 60) }
        XCTAssertEqual(whole.save.home.messes?.count, parts.save.home.messes?.count)
        XCTAssertEqual(whole.engine.dirt(whole.save, .den), parts.engine.dirt(parts.save, .den), accuracy: 0.01)
    }

    func testPlaceIsRememberedOnce() throws {
        var h = try ready(40, bathroom: 6)
        h.advance(hour)
        let id = try XCTUnwrap(h.save.home.messes?.first?.id)
        try h.run(.placeMess(id, x: 1, z: 2))
        XCTAssertEqual(h.save.home.messes?.first?.x, 1)
        XCTAssertEqual(h.attempt(.placeMess(id, x: 3, z: 4)), .failure(.notNeeded))
    }
}
