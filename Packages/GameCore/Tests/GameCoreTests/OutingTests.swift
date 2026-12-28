import XCTest
@testable import GameCore

private extension Harness {
    @discardableResult mutating func act(_ command: GameCommand) throws -> [GameEvent] { try run(command) }
    /// Descansada, sana y despierta: aquí se miden los paseos, no los cuidados.
    mutating func restore() {
        for need in NeedKind.allCases { save.pet?.needs[need] = 90 }
        save.pet?.sleep.isAsleep = false
        save.pet?.clinic = nil; save.pet?.vital = nil
        save.pet?.status = .active
        save.home.messes = []
    }
    mutating func rest(_ hours: Int) { for _ in 0..<hours { advance(hour); restore() } }
    /// Hasta la próxima vez que sea esa hora, a pasos cortos para que no enferme por el camino.
    mutating func go(toHour target: Double) {
        repeat { advance(600); restore() } while abs(GameEngine.localMinutes(now, tz) - target * 60) > 10
    }
}

/// Salir de casa: paseos, historias de varios días y mercado.
final class OutingTests: XCTestCase {
    private func grown(level: Int = 25) throws -> Harness {
        var h = try Harness()
        h.hatch()
        h.save.pet?.stage = .juvenile
        h.save.pet?.developmentSeconds = h.engine.balance.stageThreshold(.juvenile)!
        h.save.pet?.life = LifeState(rng: SeededRNG(seed: 1))
        h.save.pet?.totalXP = h.engine.balance.totalXP(toReach: level)
        h.save.yard = YardState()
        h.restore()
        return h
    }
    private var rules: Balance.OutingRules { try! Balance.load().outings }

    func testRulesAreSound() throws {
        let balance = try Balance.load(), catalog = try Catalog.load()
        XCTAssertEqual(balance.outings.validate(catalog, balance.life), [])
        XCTAssertEqual(balance.outings.stories.count, 6)
        XCTAssertEqual(Set(balance.outings.stories.map(\.prize)).count, 6)
        // Las medallas de capítulos e historias se pueden completar.
        let medals = Dictionary(uniqueKeysWithValues: balance.goals.medals.map { ($0.id, $0.tiers.last!) })
        XCTAssertLessThanOrEqual(medals["storyChapters"]!, balance.outings.stories.map(\.chapters.count).reduce(0, +))
        XCTAssertEqual(medals["storiesDone"], 6)
    }

    func testWalkGivesThingsAndEndsAlone() throws {
        var h = try grown()
        let events = try h.act(.goOut(place: "forest"))
        XCTAssertTrue(events.contains(.outingStarted(place: "forest", first: true)))
        XCTAssertTrue(h.engine.isOut(h.save))
        let trip = h.save.outings!.now!
        XCTAssertEqual(trip.spots.count, rules.spotsOpen)
        for spot in trip.spots.prefix(trip.steps) { XCTAssertTrue(try h.act(.outingSpot(spot.id)).contains { if case .outingGot = $0 { return true }; return false }) }
        XCTAssertThrowsError(try h.run(.outingSpot(trip.spots.last!.id)))
        // No se puede repetir hoy ni ir a otro sitio a la vez.
        XCTAssertThrowsError(try h.run(.goOut(place: "beach")))
        h.advance(rules.minutes * 60 + 60)
        XCTAssertFalse(h.engine.isOut(h.save))
        XCTAssertThrowsError(try h.run(.goOut(place: "forest")))
        h.restore()
        XCTAssertNoThrow(try h.run(.goOut(place: "beach")))
    }

    func testStoryTakesOneChapterADay() throws {
        for story in rules.stories {
            var h = try grown()
            var days = 0, closed = 0
            // Las primeras historias del sitio, hechas: se prueba cada una por separado.
            for before in rules.stories where before.place == story.place && before.id != story.id { h.save.outings = h.save.outings ?? OutingState(rng: SeededRNG(seed: 1)); h.save.outings?.stories[before.id] = .init(startedAt: h.now.addingTimeInterval(-90 * 86400), finishedAt: h.now.addingTimeInterval(-60 * 86400)) }
            h.save.songs = [Song(seed: 3, stars: 2, at: h.now)]
            while closed < story.chapters.count, days < 40 {
                days += 1
                h.restore()
                for key in h.engine.balance.life.materials { h.save.yard?.materials[key] = 30 }
                h.save.inventory["huerto_rabano"] = 20; h.save.inventory["casero_sopa_huerto"] = 5
                h.save.inventory[h.engine.balance.life.recipes[0].food] = 5
                h.go(toHour: story.chapters[closed].night == true ? 20.9 : 11)
                h.restore()
                try h.act(.goOut(place: story.place))
                let tasks = story.chapters[closed].tasks
                for i in tasks.indices {
                    let events = try h.act(.outingTask(story: story.id))
                    XCTAssertTrue(events.contains { if case let .storyStep(id, _, step, _, _) = $0 { return id == story.id && step == i + 1 }; return false }, "\(story.id) \(closed) \(i)")
                }
                // El siguiente capítulo espera a mañana.
                XCTAssertThrowsError(try h.run(.outingTask(story: story.id)))
                closed += 1
                try h.act(.endOuting)
                h.rest(14)
            }
            XCTAssertEqual(closed, story.chapters.count, story.id)
            XCTAssertNotNil(h.save.outings?.stories[story.id]?.finishedAt)
            XCTAssertEqual(h.save.home.dwelling?.stock[story.prize], 1, story.id)
            // Las cuentas de medallas y misiones suben con lo hecho de verdad.
            XCTAssertGreaterThanOrEqual(h.engine.value(.storyChapters, h.save, h.save.goals!), story.chapters.count, story.id)
            XCTAssertEqual(h.engine.value(.storiesDone, h.save, h.save.goals!), rules.stories.filter { $0.place == story.place }.count, story.id)
            XCTAssertEqual(h.save.goals?.counts[GoalMetric.outings.rawValue], days, story.id)
        }
    }

    func testStoryAsksForWhatItNeeds() throws {
        var h = try grown()
        try h.act(.debugStory("nest", chapter: 1))
        h.save.yard?.materials = ["wood": 3, "fibre": 3]
        try h.act(.goOut(place: "forest"))
        try h.act(.outingTask(story: "nest"))
        XCTAssertThrowsError(try h.run(.outingTask(story: "nest")))
        h.save.yard?.materials["wood"] = 5
        try h.act(.outingTask(story: "nest"))
        XCTAssertEqual(h.save.yard?.materials["wood"], 1)
        XCTAssertEqual(h.save.yard?.materials["fibre"], 0)
    }

    func testMarketBuysAndSells() throws {
        var h = try grown()
        try h.act(.goOut(place: "market"))
        let stall = h.save.outings!.stall!
        XCTAssertEqual(stall.wants.count, rules.market.wants)
        XCTAssertEqual(stall.offers.count, rules.market.offers)
        let want = stall.wants[0]
        h.save.inventory[want.food] = 0
        XCTAssertThrowsError(try h.run(.stallSell(0)))
        h.save.inventory[want.food] = want.amount
        let seeds = h.save.wallet.seeds
        try h.act(.stallSell(0))
        XCTAssertEqual(h.save.wallet.seeds, seeds + want.seeds)
        XCTAssertThrowsError(try h.run(.stallSell(0)))
        h.save.wallet.seeds = 500
        try h.act(.stallBuy(0))
        XCTAssertEqual(h.save.wallet.seeds, 500 - stall.offers[0].price)
        // Mañana hay otras cosas.
        try h.act(.endOuting); h.rest(14); h.go(toHour: 11); h.restore()
        try h.act(.goOut(place: "market"))
        XCTAssertNotEqual(h.save.outings!.stall!.day, stall.day)
    }

    func testOldSavesStillOpen() throws {
        var h = try grown()
        h.save.outings = nil
        var json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(h.save)) as! [String: Any]
        json["outings"] = nil
        let back = try JSONDecoder().decode(GameSave.self, from: JSONSerialization.data(withJSONObject: json))
        XCTAssertNil(back.outings)
        XCTAssertNotNil(h.engine.outingReport(of: back, at: h.now, timeZone: h.tz))
    }
}
