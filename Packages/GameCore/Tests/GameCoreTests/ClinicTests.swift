import XCTest
@testable import GameCore

final class ClinicTests: XCTestCase {
    /// Criatura de tres días, por la mañana y con todo al 90 %.
    private func ready(mode: CareMode = .standard) throws -> Harness {
        var h = try Harness(mode: mode)
        h.hatch()
        for _ in 0..<12 {
            h.advance(6 * hour)
            h.fill()
        }
        XCTAssertFalse(h.pet.sleep.isAsleep)
        XCTAssertGreaterThanOrEqual(h.pet.stage, .child)
        XCTAssertNil(h.pet.clinic?.current)
        return h
    }

    private func report(_ h: Harness) -> ClinicReport { h.engine.clinicReport(of: h.save, at: h.now, timeZone: h.tz)! }

    private func eatSweets(_ h: inout Harness, _ count: Int) throws {
        let sweets = ["galletas_hojarasca", "compota_brumosa", "pudin_niebla"]
        for index in 0..<count {
            h.save.inventory[sweets[index % 3]] = 5
            try h.run(.debugSetNeed(.satiety, 40))
            try h.run(.feed(foodID: sweets[index % 3]))
        }
    }

    func testTooManySweetsCauseATummyAcheThatIsDiagnosedAndTreated() throws {
        var h = try ready()
        try eatSweets(&h, 2)
        XCTAssertEqual(report(h).status, .healthy)
        XCTAssertEqual(report(h).watch, ["tummy"], "avisa antes de que ocurra")
        try eatSweets(&h, 1)
        XCTAssertEqual(report(h).status, .unwell)
        XCTAssertNil(report(h).ailment, "el nombre no se adelanta")
        let snapshot = h.engine.snapshot(of: h.save, at: h.now, timeZone: h.tz)!
        XCTAssertEqual(snapshot.mood, .sick)
        XCTAssertEqual(snapshot.suggestion, .clinic)

        XCTAssertEqual(h.attempt(.treat(remedy: "drink")), .failure(.notDiagnosed))
        XCTAssertTrue(try h.run(.examine(tool: "stethoscope")).contains(.examined(tool: "stethoscope", clue: "gurgle")))
        try h.run(.examine(tool: "stethoscope"))
        try h.run(.examine(tool: "magnifier"))
        XCTAssertEqual(report(h).status, .unwell)
        XCTAssertTrue(try h.run(.examine(tool: "thermometer")).contains(.diagnosed(ailment: "tummy")))
        XCTAssertEqual(report(h).ailment, "tummy")

        let before = h.pet.needs
        XCTAssertTrue(try h.run(.treat(remedy: "warmth")).contains(.treated(remedy: "warmth", effective: false)))
        XCTAssertEqual(h.pet.needs, before, "equivocarse no tiene coste")
        XCTAssertEqual(report(h).remedies.filter(\.tried).map(\.id), ["warmth"])
        XCTAssertTrue(try h.run(.treat(remedy: "drink")).contains(.treated(remedy: "drink", effective: true)))
        XCTAssertEqual(report(h).status, .recovering)
        XCTAssertNotEqual(h.engine.snapshot(of: h.save, at: h.now, timeZone: h.tz)!.mood, .sick)
        XCTAssertEqual(h.attempt(.treat(remedy: "drink")), .failure(.notNeeded))

        XCTAssertTrue(h.advance(1.5 * hour).contains(.recovered(ailment: "tummy")))
        XCTAssertEqual(report(h).status, .healthy)
        XCTAssertEqual(report(h).history.map(\.ailment), ["tummy"])
        XCTAssertEqual(h.save.journal.last { $0.kind == "recovered" }?.params["ailment"], "tummy")
    }

    func testAilmentPassesOnItsOwnWithoutLoss() throws {
        var h = try ready()
        try eatSweets(&h, 3)
        h.advance(8 * hour)
        XCTAssertNil(h.pet.clinic?.current)
        XCTAssertEqual(report(h).history.first?.treated, false)
        XCTAssertEqual(h.pet.status, .active)
    }

    func testBrushingPreventsToothTrouble() throws {
        func play(brushing: Bool) throws -> Harness {
            var h = try ready()
            for _ in 0..<4 {
                try eatSweets(&h, 2)
                if brushing { try h.run(.brushTeeth) }
                h.advance(4.1 * hour)
                h.fill()
                if h.pet.sleep.isAsleep { h.advance(12 * hour); h.fill() }
            }
            return h
        }
        let careless = try play(brushing: false).pet.clinic
        XCTAssertEqual(careless?.current?.ailment ?? careless?.history.last?.ailment, "teeth")
        let careful = try play(brushing: true)
        XCTAssertNil(careful.pet.clinic?.current)
        XCTAssertEqual(careful.pet.clinic?.history, [])
    }

    func testBrushingTwiceInARowIsNotNeeded() throws {
        var h = try ready()
        try h.run(.brushTeeth)
        XCTAssertEqual(h.attempt(.brushTeeth), .failure(.notNeeded))
    }

    func testMessyHomeCausesDustAndTheCauseMustBeFixed() throws {
        var h = try ready()
        h.save.home.roomDirt["den"] = 70
        h.advance(1)
        XCTAssertEqual(report(h).watch, ["dust"])
        h.advance(6 * hour)
        XCTAssertEqual(h.pet.clinic?.current?.ailment, "dust")
        h.fill()
        h.save.home.roomDirt["den"] = 70
        h.advance(20 * hour)
        XCTAssertEqual(h.pet.clinic?.current?.ailment, "dust", "no se pasa mientras siga la causa")
        h.save.home.roomDirt = [:]
        h.advance(1)
        XCTAssertNil(h.pet.clinic?.current)
    }

    func testCleaningInTimePreventsDust() throws {
        var h = try ready()
        h.save.home.roomDirt["den"] = 70
        h.advance(5 * hour)
        try h.run(.cleanRoom(.den))
        h.advance(3 * hour)
        XCTAssertEqual(report(h).watch.contains("dust"), false)
        XCTAssertNil(h.pet.clinic?.current)
    }

    func testNonStopPlayOverwhelms() throws {
        var h = try ready()
        let toy = h.engine.catalog.toys.first { $0.basic }!.id
        for _ in 0..<11 { try h.run(.playWithToy(toyID: toy)) }
        XCTAssertNil(h.pet.clinic?.current)
        try h.run(.playWithToy(toyID: toy))
        XCTAssertEqual(h.pet.clinic?.current?.ailment, "overwhelm")
    }

    func testOneAilmentAtATimeAndNoneForNewborns() throws {
        var h = try ready()
        h.save.home.roomDirt["den"] = 70
        try eatSweets(&h, 3)
        h.advance(7 * hour)
        XCTAssertEqual(h.pet.clinic?.current?.ailment, "tummy")

        var baby = try Harness()
        baby.hatch()
        XCTAssertEqual(baby.attempt(.examine(tool: "magnifier")), .failure(.stageTooYoung(required: .baby)))
        XCTAssertEqual(report(baby).status, .tooYoung)
    }

    func testHealthyCheckupRewardsOncePerDay() throws {
        var h = try ready()
        for tool in h.engine.balance.clinic.tools.dropLast() { try h.run(.examine(tool: tool)) }
        let last = h.engine.balance.clinic.tools.last!
        let first = try h.run(.examine(tool: last))
        XCTAssertTrue(first.contains(.checkupDone))
        XCTAssertTrue(first.contains { if case .xpGained = $0 { return true }; return false })
        let xp = h.pet.totalXP
        for tool in h.engine.balance.clinic.tools { try h.run(.examine(tool: tool)) }
        XCTAssertEqual(h.pet.totalXP, xp, "repetir la revisión no da más experiencia")
        XCTAssertTrue(report(h).checkedToday)
    }

    func testFreeCareWhenHealthIsLow() throws {
        var h = try ready()
        XCTAssertEqual(h.attempt(.clinicCare), .failure(.notNeeded))
        try h.run(.debugSetNeed(.health, 25))
        h.save.wallet.seeds = 0
        try h.run(.clinicCare)
        XCTAssertGreaterThan(h.pet.needs.health, 54)
        XCTAssertEqual(h.save.wallet.seeds, 0)
        try h.run(.debugSetNeed(.health, 25))
        XCTAssertEqual(h.attempt(.clinicCare), .failure(.notNeeded))
    }

    func testShelterEndsTheAilment() throws {
        var h = try ready()
        h.save.home.roomDirt["den"] = 70
        h.advance(80 * hour)
        XCTAssertEqual(h.pet.status, .sheltered)
        XCTAssertNil(h.pet.clinic?.current)
    }

    func testSerenePetLeftAloneNeverFallsIll() throws {
        var h = try ready(mode: .serene)
        for _ in 0..<10 { h.advance(day) }
        XCTAssertEqual(h.pet.clinic?.history ?? [], [])
    }

    func testOldSaveWithoutClinicStillLoads() throws {
        var h = try ready()
        try eatSweets(&h, 3)
        let encoder = JSONEncoder()
        var json = try JSONSerialization.jsonObject(with: encoder.encode(h.save)) as! [String: Any]
        var pet = json["pet"] as! [String: Any]
        XCTAssertNotNil(pet.removeValue(forKey: "clinic"))
        json["pet"] = pet
        let old = try JSONDecoder().decode(GameSave.self, from: JSONSerialization.data(withJSONObject: json))
        XCTAssertNil(old.pet?.clinic)
        h.save = old
        h.advance(hour)
        XCTAssertEqual(report(h).status, .healthy)
    }

    func testClinicIsChunkInvariant() throws {
        var whole = try ready()
        whole.save.home.roomDirt["den"] = 70
        whole.save.pet?.needs.hygiene = 45
        var parts = whole
        whole.advance(30 * hour)
        for _ in 0..<300 { parts.advance(0.1 * hour) }
        XCTAssertEqual(whole.pet.clinic?.history.map(\.ailment), parts.pet.clinic?.history.map(\.ailment))
        XCTAssertEqual(whole.pet.clinic?.current?.ailment, parts.pet.clinic?.current?.ailment)
        for kind in NeedKind.allCases { XCTAssertEqual(whole.pet.needs[kind], parts.pet.needs[kind], accuracy: 0.01, kind.rawValue) }
    }

    func testRulesAreValid() throws {
        XCTAssertEqual(try Balance.load().validate(), [])
    }
}

private extension Harness {
    mutating func fill() {
        for kind in NeedKind.allCases { save.pet?.needs[kind] = 90 }
        save.home.roomDirt = [:]
        save.lastInteractionAt = now
    }
}
