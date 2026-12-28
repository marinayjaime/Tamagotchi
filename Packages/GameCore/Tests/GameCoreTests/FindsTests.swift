import XCTest
@testable import GameCore

final class FindsTests: XCTestCase {
    func testRulesAreValid() throws {
        let balance = try Balance.load(), catalog = try Catalog.load()
        XCTAssertEqual(balance.finds.validate(catalog, balance.life), [])
        XCTAssertEqual(balance.finds.groups.flatMap(\.items).count, 72)
    }

    /// Miles de paseos: el reparto se parece al escrito y nunca pasan más de `pity` hallazgos sin algo raro.
    func testRarityFollowsTheSharesAndMercyHolds() throws {
        var h = try Harness()
        h.hatch()
        var counts = [0, 0, 0, 0], dry = 0, worst = 0
        for i in 0..<30_000 {
            var events: [GameEvent] = []
            h.engine.lookAround(["fish", "birds", "gather", "stars"][i % 4], &h.save, at: h.now, tz: h.tz, &events)
            for case let .found(_, rarity, _, _) in events { counts[rarity] += 1; dry = rarity >= 2 ? 0 : dry + 1; worst = max(worst, dry) }
        }
        let total = Double(counts.reduce(0, +))
        XCTAssertEqual(total / 30_000, h.engine.finds.chance, accuracy: 0.02)
        XCTAssertLessThanOrEqual(worst, h.engine.finds.pity)
        XCTAssertGreaterThan(Double(counts[0]) / total, 0.5)
        XCTAssertGreaterThan(counts[3], 0)
        XCTAssertLessThan(Double(counts[3]) / total, 0.06)
    }

    func testCompletingAGroupGivesItsPieceOnceAndTeaches() throws {
        var h = try Harness()
        h.hatch()
        let group = h.engine.finds.groups.first { $0.id == "shore" }!
        let before = h.engine.dwelling(of: h.save).owned(group.prize)
        XCTAssertEqual(h.engine.findBoost(group.craft, h.save), 1)
        var done = 0
        for _ in 0..<60_000 {
            var events: [GameEvent] = []
            h.engine.lookAround("fish", &h.save, at: h.now, tz: h.tz, &events)
            for case .findGroupDone in events { done += 1 }
        }
        XCTAssertEqual(done, 1)
        XCTAssertEqual(h.engine.dwelling(of: h.save).owned(group.prize), before + 1)
        XCTAssertGreaterThan(h.engine.findBoost(group.craft, h.save), 1)
        let report = h.engine.findsReport(of: h.save, at: h.now, timeZone: h.tz)!
        XCTAssertEqual(report.got, 6)
        XCTAssertTrue(report.groups.first { $0.id == "shore" }!.done)
        XCTAssertNil(report.groups.first { $0.id == "sky" }!.items[0].id, "lo que no se ha visto no se dice")
        XCTAssertEqual(h.save.finds?.got.count, 6)
        h.advance(60)
        let medals = h.engine.goalsReport(of: h.save, at: h.now, timeZone: h.tz)!.medals
        XCTAssertEqual(medals.first { $0.id == "collected" }?.tier, 1)
        XCTAssertEqual(medals.first { $0.id == "findGroups" }?.tier, 1)
    }

    func testLevelsGiveWhatTheySaid() throws {
        var h = try Harness()
        h.hatch()
        while h.engine.balance.levelInfo(totalXP: h.pet.totalXP).level < 4 { try h.run(.debugGrantXP(20)) }
        let promised = h.engine.levelGifts(5, h.save)
        XCTAssertTrue(promised.contains { $0.kind == .piece })
        let seeds = h.save.wallet.seeds, piece = promised.first { $0.kind == .piece }!, had = h.engine.dwelling(of: h.save).owned(piece.what)
        while h.engine.balance.levelInfo(totalXP: h.pet.totalXP).level < 5 { try h.run(.debugGrantXP(20)) }
        XCTAssertEqual(h.save.wallet.seeds, seeds + promised.first { $0.kind == .seeds }!.amount)
        XCTAssertEqual(h.engine.dwelling(of: h.save).owned(piece.what), had + 1)
        let gifts = Reward.list(h.save.pendingMoments.last { $0.kind == "levelUp" }?.params["gifts"] ?? "")
        XCTAssertTrue(gifts.contains { $0.kind == .piece && $0.what == piece.what })
        XCTAssertEqual(Reward.list(Reward.text(gifts)), gifts)
    }
}
