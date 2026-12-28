import XCTest
@testable import GameCore

final class VillageTests: XCTestCase {
    private func grown() throws -> Harness {
        var h = try Harness(life: true, village: true)
        h.hatch()
        for need in NeedKind.allCases { try h.run(.debugSetNeed(need, 95)) }
        return h
    }

    func testRulesAreValid() throws {
        let catalog = try Catalog.load(), balance = try Balance.load()
        XCTAssertEqual(balance.village.validate(catalog), [])
        XCTAssertEqual(balance.village.neighbours.count, 16)
    }

    /// Cada casa de vecino se puede vivir en todos sus niveles, crece de verdad y sale siempre igual.
    func testNeighbourHousesAreLegalAndGrow() throws {
        let catalog = try Catalog.load(), balance = try Balance.load()
        for who in balance.village.neighbours {
            var last = 0
            for (level, chapters) in [(1, 0), (4, 1), (8, 2), (14, 4)] {
                let from = Date(), plan = VillageHouse.plan(for: who, level: level, chapters: chapters, catalog.home, balance.home), spent = Date().timeIntervalSince(from)
                XCTAssertEqual(plan.problems(catalog.home), [], "\(who.id) \(level)")
                XCTAssertGreaterThan(plan.items.count, last + 2, "\(who.id) \(level)")
                last = plan.items.count
                for kind in who.dream.prefix(chapters) { XCTAssertTrue(plan.items.contains { $0.kind == kind }, "\(who.id) sin \(kind)") }
                let worth = plan.worth(catalog.home, balance.home)
                print("casa", who.id, level, "piezas", plan.items.count, "encanto", worth.charm, "estrellas", worth.stars, String(format: "%.2fs", spent))
                if level == 4 { XCTAssertEqual(plan, VillageHouse.plan(for: who, level: level, chapters: chapters, catalog.home, balance.home)) }
            }
        }
    }

    func testGuestComesBringsParcelAndLeaves() throws {
        var h = try grown()
        let events = try h.run(.debugGuest("moka"))
        XCTAssertTrue(events.contains(.guestArrived(who: "moka", first: true)))
        XCTAssertEqual(h.save.village?.parcels.count, 1)
        let before = h.save.village!.parcels[0]
        XCTAssertEqual(before.gift.kind, .piece)
        let owned = h.engine.dwelling(of: h.save).owned(before.gift.what)
        _ = try h.run(.openParcel(before.id))
        XCTAssertEqual(h.engine.dwelling(of: h.save).owned(before.gift.what), owned + 1)
        XCTAssertThrowsError(try h.run(.openParcel(before.id)))
        // Saludar cuenta una vez por visita.
        _ = try h.run(.visitAct(.greet, nil))
        XCTAssertEqual(h.save.village?.friends["moka"]?.points, 1)
        XCTAssertThrowsError(try h.run(.visitAct(.greet, nil)))
        // Su plato favorito gusta más y se recuerda.
        h.save.inventory["galletas_hojarasca"] = 1
        _ = try h.run(.visitAct(.snack, "galletas_hojarasca"))
        XCTAssertEqual(h.save.village?.friends["moka"]?.points, 5)
        XCTAssertEqual(h.save.inventory["galletas_hojarasca"], 0)
        XCTAssertEqual(h.save.goals?.counts["friendActs"], 2)
        XCTAssertEqual(h.engine.villageReport(of: h.save, at: h.save.lastSimulatedAt, timeZone: h.tz)?.friends[0].loves, ["galletas_hojarasca"])
        let left = h.advance(3600)
        XCTAssertTrue(left.contains(.guestLeft(who: "moka")))
        XCTAssertNil(h.save.village?.guest)
    }

    func testTripNeedsHeartsAndTreasureCanBeFound() throws {
        var h = try grown()
        _ = try h.run(.debugGuest("trufa"))
        XCTAssertThrowsError(try h.run(.goVisit(who: "trufa"))) { XCTAssertEqual($0 as? GameError, .friendHeart(2)) }
        _ = try h.run(.debugFriend("trufa", points: 50))
        let start = try h.run(.goVisit(who: "trufa"))
        XCTAssertTrue(start.contains(.tripStarted(who: "trufa", changed: false)))
        XCTAssertNil(h.save.village?.guest)
        let plan = try XCTUnwrap(h.engine.tripPlan(of: h.save)), hidden = try XCTUnwrap(h.save.village?.trip?.treasure)
        XCTAssertEqual(plan.biome, "mistwood")
        let other = plan.plan.items.first { $0.id != hidden && $0.host != hidden }!
        _ = try h.run(.searchHome(item: other.id))
        let found = try h.run(.searchHome(item: hidden))
        XCTAssertTrue(found.contains { if case let .searched(_, heat, left, gift) = $0 { return heat == 3 && left == 5 && gift != nil } else { return false } })
        XCTAssertThrowsError(try h.run(.searchHome(item: hidden)))
        XCTAssertEqual(h.save.goals?.counts["trips"], 1)
        XCTAssertEqual(h.save.goals?.counts["finds"], 1)
        _ = try h.run(.comeHome)
        XCTAssertThrowsError(try h.run(.goVisit(who: "trufa"))) { XCTAssertEqual($0 as? GameError, .friendToday) }
    }

    /// Encargos: se piden cosas que se pueden conseguir, se entregan una vez y pagan.
    func testErrandsAndChapters() throws {
        var h = try grown()
        _ = try h.run(.debugGuest("moka"))
        h.save.village?.errands = [Errand(id: 7, who: "moka", task: .init(kind: "material", what: "wood", amount: 3), seeds: 12)]
        h.save.yard?.materials["wood"] = 2
        XCTAssertThrowsError(try h.run(.deliver(who: "moka", chapter: false)))
        h.save.yard?.materials["wood"] = 5
        let seeds = h.save.wallet.seeds
        _ = try h.run(.deliver(who: "moka", chapter: false))
        XCTAssertEqual(h.save.yard?.materials["wood"], 2)
        XCTAssertEqual(h.save.wallet.seeds, seeds + 12)
        XCTAssertThrowsError(try h.run(.deliver(who: "moka", chapter: true)))
        _ = try h.run(.debugFriend("moka", points: 45))
        h.save.inventory["huerto_zanahoria"] = 4
        let done = try h.run(.deliver(who: "moka", chapter: true))
        XCTAssertTrue(done.contains(.errandDone(who: "moka", chapter: 1, seeds: 40)))
        XCTAssertEqual(h.save.village?.friends["moka"]?.chapter, 1)
        XCTAssertEqual(h.save.goals?.counts["errands"], 2)
        XCTAssertTrue(h.engine.neighbourPlan(h.engine.neighbour("moka")!, h.save.village!.friends["moka"]!, at: h.save.lastSimulatedAt).items.contains { $0.kind == "tea_cart" })
    }

    /// Diez días sin tocar nada: vienen de día, traen cosas y no se acumulan sin fin.
    func testVillageLivesOnItsOwn() throws {
        var h = try grown()
        var arrivals = 0, hours: Set<Int> = []
        for _ in 0..<240 {
            for need in NeedKind.allCases { h.save.pet?.needs[need] = 90 }
            for event in h.advance(3600) { if case .guestArrived = event { arrivals += 1; hours.insert(Int(GameEngine.localMinutes(h.save.village!.guest?.from ?? h.save.lastSimulatedAt, h.tz) / 60)) } }
        }
        XCTAssertGreaterThan(arrivals, 9)
        XCTAssertLessThan(arrivals, 26)
        XCTAssertTrue(hours.allSatisfy { (8...22).contains($0) }, "\(hours)")
        XCTAssertLessThanOrEqual(h.save.village!.parcels.count, 9)
        XCTAssertGreaterThanOrEqual(h.save.village!.friends.count, 4)
        XCTAssertLessThanOrEqual(h.save.village!.errands.count, 3)
        XCTAssertFalse(h.save.village!.errands.isEmpty)
    }
}
