import XCTest
@testable import GameCore

final class GuideTests: XCTestCase {
    private func guide(_ h: Harness) -> GuideReport { h.engine.guide(of: h.save, at: h.now, timeZone: h.tz)! }

    func testWhatTheBodyAsksComesFirst() throws {
        var h = try Harness(growth: true)
        XCTAssertNil(h.engine.guide(of: h.save, at: h.now, timeZone: h.tz), "en el huevo no hay guía")
        h.hatch(); h.fill()
        try h.run(.caress)
        h.save.pet!.needs.hydration = 12
        XCTAssertEqual(guide(h).step, GuideStep(kind: "need", care: "water", urgent: true))
        h.fill()
        XCTAssertEqual(guide(h).step.kind, "claim", "sin apuros, lo primero es recoger el premio")
        XCTAssertEqual(guide(h).step.quest, "first.caresses")
    }

    func testItOnlyProposesWhatWorksRightNow() throws {
        var h = try Harness(growth: true)
        h.hatch(); h.fill()
        for _ in 0..<40 {
            let step = guide(h).step
            switch (step.kind, step.metric) {
            case ("claim", _): try h.run(.claimQuest(step.quest!))
            case ("task", "caresses"), ("quest", "caresses"): try h.run(.caress)
            case ("task", "plays"), ("quest", "plays"): try h.run(.playWithToy(toyID: h.engine.catalog.toys.first { $0.basic }!.id))
            case ("task", "meals"), ("quest", "meals"), ("task", "drinks"), ("quest", "drinks"):
                XCTFail("propone \(step.metric!) estando llena")
            default: break
            }
            h.advance(120); h.fill()
        }
        XCTAssertGreaterThan(guide(h).lived, 0.3, "seguir la guía hace avanzar la etapa")
        XCTAssertEqual(guide(h).when["meals"], .later)
        h.save.pet!.needs.satiety = 80
        XCTAssertEqual(guide(h).when["meals"], .now)
    }

    func testRipeCropIsOfferedAndTheRingFillsWithTimeAndTasks() throws {
        var h = try Harness(life: true, growth: true)
        h.hatch(); h.advance(3 * hour); h.fill()
        let first = guide(h)
        XCTAssertEqual(first.whole, (first.lived + first.aged) / 2, accuracy: 1e-9)
        XCTAssertTrue((0...1).contains(first.lived) && (0...1).contains(first.aged))
        XCTAssertEqual(first.stages.count, 8)
        h.save.home.scrub(); h.save.home.toiletFull = nil
        for list in [h.save.goals!.starter, h.save.goals!.daily, h.save.goals!.weekly].flatMap({ $0 }) where list.completedAt != nil && list.claimedAt == nil { try h.run(.claimQuest(list.id)) }
        h.save.yard!.plots[0] = Plot(tilled: true, crop: "carrot", grown: 1e9, since: h.now, wateredAt: h.now)
        // A esa hora le puede haber dado por echarse una siesta: se espera a que despierte.
        for _ in 0..<24 where h.save.pet!.sleep.isAsleep { h.advance(600) }
        h.fill()
        XCTAssertEqual(guide(h).step.chore, "harvest", "\(guide(h).step)")
        XCTAssertEqual(guide(h).when["harvests"], .now)
    }
}

private extension Harness {
    mutating func fill() {
        for kind in NeedKind.allCases { save.pet?.needs[kind] = 97 }
        save.home.roomDirt = [:]
        save.lastInteractionAt = now
    }
}
