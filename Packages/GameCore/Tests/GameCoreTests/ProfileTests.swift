import XCTest
@testable import GameCore

final class ProfileTests: XCTestCase {
    private func grown() throws -> Harness {
        var h = try Harness(lineage: .brumal)
        h.hatch()
        for kind in NeedKind.allCases { _ = try h.run(.debugSetNeed(kind, 95)) }
        return h
    }

    func testForecastMatchesWhatActuallyHappens() throws {
        var h = try grown()
        let report = try XCTUnwrap(h.engine.profileReport(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertEqual(report.needs.count, NeedKind.allCases.count)
        XCTAssertFalse(report.pressing)
        let next = try XCTUnwrap(report.needs.first { $0.id == report.next }), wait = try XCTUnwrap(next.secondsToNeed)
        XCTAssertEqual(next.trend, .down)
        XCTAssertEqual(report.needs.compactMap(\.secondsToNeed).min(), wait, "la próxima es la que antes llega")
        // Lo anunciado se cumple: un poco antes sigue bien y un poco después ya le hace falta.
        let kind = try XCTUnwrap(NeedKind(rawValue: next.id)), line = h.engine.balance.needs.goodThreshold
        h.advance(wait * 0.9)
        XCTAssertGreaterThan(try XCTUnwrap(h.save.pet).needs[kind], line)
        h.advance(wait * 0.2)
        XCTAssertLessThan(try XCTUnwrap(h.save.pet).needs[kind], line)
    }

    func testPressingNeedComesFirstAndHasNoForecast() throws {
        var h = try grown()
        _ = try h.run(.debugSetNeed(.hydration, 20))
        let report = try XCTUnwrap(h.engine.profileReport(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertTrue(report.pressing)
        XCTAssertEqual(report.next, "hydration")
        let need = try XCTUnwrap(report.needs.first { $0.id == "hydration" })
        XCTAssertNil(need.secondsToNeed)
        XCTAssertEqual(need.band, "low")
        XCTAssertEqual(need.care, "water")
    }

    func testBondCharacterAndPractice() throws {
        var h = try grown()
        var report = try XCTUnwrap(h.engine.profileReport(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertEqual(report.bondSteps, 5)
        XCTAssertTrue((0...1).contains(report.bondPart))
        XCTAssertEqual(report.daysTogether, 1)
        XCTAssertEqual(report.traits.count, TraitKind.allCases.count)
        XCTAssertEqual(report.traits.map(\.value), report.traits.map(\.value).sorted(by: >))
        XCTAssertNotNil(Archetype(rawValue: report.archetype))
        h.save.pet?.bondXP = 1500 + 1500
        report = try XCTUnwrap(h.engine.profileReport(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertEqual(report.bondStep, 3)
        XCTAssertEqual(report.bondPart, 0.5, accuracy: 0.001)
        let skills = try XCTUnwrap(h.engine.skillsReport(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertTrue(skills.skills.allSatisfy { !$0.practice.isEmpty && $0.practice.allSatisfy { $0.points > 0 } })
    }

    func testNoProfileForAnEgg() throws {
        let h = try Harness(lineage: .brumal)
        XCTAssertNil(h.engine.profileReport(of: h.save, at: h.now, timeZone: madrid))
    }
}
