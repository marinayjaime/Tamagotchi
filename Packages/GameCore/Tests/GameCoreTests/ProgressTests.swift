import XCTest
@testable import GameCore

final class ProgressTests: XCTestCase {
    func testXPCurveMatchesFormulaAndIsMonotonic() throws {
        let balance = try Balance.load()
        XCTAssertEqual(balance.xpToAdvance(from: 1), Int((40 + 22 + 2.2).rounded(.up)))
        XCTAssertEqual(balance.xpToAdvance(from: 10), Int((40.0 + 220.0 + 2.2 * 100.0).rounded(.up)))
        var previous = 0
        for level in 1..<100 {
            let needed = balance.xpToAdvance(from: level)
            XCTAssertGreaterThan(needed, previous)
            previous = needed
        }
        XCTAssertEqual(balance.levelInfo(totalXP: 0).level, 1)
        XCTAssertEqual(balance.levelInfo(totalXP: balance.totalXP(toReach: 37)).level, 37)
        XCTAssertEqual(balance.levelInfo(totalXP: balance.totalXP(toReach: 37) - 1).level, 36)
        XCTAssertEqual(balance.levelInfo(totalXP: Int.max / 2).level, 100)
    }

    func testMultipleLevelUpsAndCap() throws {
        var h = try Harness()
        h.hatch()
        let seeds = h.save.wallet.seeds
        let events = try h.run(.debugGrantXP(h.engine.balance.totalXP(toReach: 6)))
        let levels = events.compactMap { event -> Int? in
            if case let .leveledUp(level) = event { return level } else { return nil }
        }
        XCTAssertEqual(levels, [2, 3, 4, 5, 6], "se aplican varias subidas de golpe")
        XCTAssertEqual(h.save.wallet.seeds, seeds + 5 * h.engine.balance.xp.levelUpSeeds)
        XCTAssertEqual(h.save.pendingMoments.filter { $0.kind == "levelUp" }.count, 1, "un solo aviso de nivel")
        try h.run(.debugGrantXP(1_000_000))
        try h.run(.debugGrantXP(1_000_000))
        XCTAssertEqual(h.engine.balance.levelInfo(totalXP: h.pet.totalXP).level, 100)
        let capped = h.pet.totalXP
        try h.run(.debugGrantXP(5000))
        XCTAssertEqual(h.pet.totalXP, capped, "la XP no pasa del máximo")
    }

    func testSatisfiedNeedGivesNoXP() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.debugSetNeed(.satiety, 30))
        try h.run(.feed(foodID: "papilla_valle")) // primera vez: puede descubrir un gusto
        try h.run(.debugSetNeed(.satiety, 80))
        let xp = h.pet.totalXP
        try h.run(.feed(foodID: "papilla_valle"))
        XCTAssertEqual(h.pet.totalXP, xp, "alimentar sin hambre no da experiencia")
        try h.run(.debugSetNeed(.satiety, 30))
        try h.run(.feed(foodID: "papilla_valle"))
        XCTAssertGreaterThan(h.pet.totalXP, xp)
    }

    func testFirstCareOfDayBonusOnlyOncePerDay() throws {
        var h = try Harness()
        h.hatch()
        let balance = h.engine.balance
        try h.run(.debugSetNeed(.hydration, 20))
        var xp = h.pet.totalXP
        try h.run(.giveWater)
        XCTAssertEqual(h.pet.totalXP - xp, balance.xp.careMeaningful + balance.xp.firstCareOfDay)
        try h.run(.debugSetNeed(.hydration, 20))
        xp = h.pet.totalXP
        try h.run(.giveWater)
        XCTAssertEqual(h.pet.totalXP - xp, balance.xp.careMeaningful)
    }

    func testMiniGameRewardsAreBoundedValidatedAndIdempotent() throws {
        var h = try Harness()
        h.hatch()
        h.advance(3 * hour)
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        let game = h.engine.catalog.miniGame("rocio_veloz")!
        XCTAssertEqual(h.attempt(.completeMiniGame(gameID: "rocio_veloz", score: 100_000, durationSeconds: 30)),
                       .failure(.invalidResult), "una puntuación imposible no genera monedas")
        XCTAssertEqual(h.attempt(.completeMiniGame(gameID: "rocio_veloz", score: 10, durationSeconds: 1)),
                       .failure(.invalidResult))
        XCTAssertEqual(h.attempt(.completeMiniGame(gameID: "rocio_veloz", score: -5, durationSeconds: 30)),
                       .failure(.invalidResult))
        XCTAssertEqual(h.attempt(.completeMiniGame(gameID: "x", score: 5, durationSeconds: 30)), .failure(.unknownItem("x")))
        let seeds = h.save.wallet.seeds
        let id = UUID()
        try h.run(.completeMiniGame(gameID: "rocio_veloz", score: 200, durationSeconds: 60), id: id)
        let first = h.save.ledger.last { $0.reason == "miniGame" }!.currencyDelta
        XCTAssertGreaterThanOrEqual(h.save.wallet.seeds - seeds, first)
        let afterFirst = h.save.wallet.seeds
        XCTAssertGreaterThan(first, 0)
        XCTAssertLessThanOrEqual(first, game.seedsMax)
        XCTAssertEqual(try h.run(.completeMiniGame(gameID: "rocio_veloz", score: 200, durationSeconds: 60), id: id), [.duplicateIgnored])
        XCTAssertEqual(h.save.wallet.seeds, afterFirst, "reenviar el mismo resultado no paga dos veces")
        XCTAssertEqual(h.save.miniGames["rocio_veloz"]?.bestScore, 200)
        // Rendimientos decrecientes al encadenar partidas.
        var last = first
        for _ in 0..<6 {
            try h.run(.completeMiniGame(gameID: "rocio_veloz", score: 200, durationSeconds: 60))
            last = h.save.ledger.last { $0.reason == "miniGame" }!.currencyDelta
        }
        XCTAssertLessThan(last, first)
        XCTAssertGreaterThan(last, 0, "jugar siempre da algo")
        XCTAssertEqual(h.save.ledger.filter { $0.reason == "miniGame" }.count, 7)
    }

    func testBuyingValidatesFundsAndQuantities() throws {
        var h = try Harness()
        h.hatch()
        let seeds = h.save.wallet.seeds
        XCTAssertEqual(h.attempt(.buy(itemID: "sopa_nube", quantity: 0)), .failure(.invalidQuantity))
        XCTAssertEqual(h.attempt(.buy(itemID: "sopa_nube", quantity: -3)), .failure(.invalidQuantity))
        XCTAssertEqual(h.attempt(.buy(itemID: "sopa_nube", quantity: 1000)), .failure(.invalidQuantity))
        XCTAssertEqual(h.attempt(.buy(itemID: "nada", quantity: 1)), .failure(.unknownItem("nada")))
        XCTAssertEqual(h.attempt(.buy(itemID: "sopa_nube", quantity: 99)),
                       .failure(.insufficientSeeds(needed: 990, available: seeds)))
        XCTAssertEqual(h.save.wallet.seeds, seeds)
        let stock = h.save.inventory["sopa_nube"] ?? 0
        try h.run(.buy(itemID: "sopa_nube", quantity: 3))
        XCTAssertEqual(h.save.wallet.seeds, seeds - 30)
        XCTAssertEqual(h.save.inventory["sopa_nube"], stock + 3)
        XCTAssertEqual(h.save.ledger.last?.currencyDelta, -30)
        XCTAssertEqual(h.save.ledger.last?.itemDeltas, ["sopa_nube": 3])
    }

    func testLedgerBalancesWithWallet() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        h.advance(3 * hour)
        if h.pet.sleep.isAsleep { try h.run(.wake) }
        try h.run(.buy(itemID: "perlas_rocio", quantity: 2))
        try h.run(.completeMiniGame(gameID: "rocio_veloz", score: 120, durationSeconds: 45))
        try h.run(.debugGrantXP(400))
        let delta = h.save.ledger.reduce(0) { $0 + $1.currencyDelta }
        XCTAssertEqual(h.engine.balance.economy.startingSeeds + delta, h.save.wallet.seeds)
    }

    func testFoodPreferencesAreStableAndDiscovered() throws {
        var h = try Harness(seed: 11)
        h.hatch()
        let pet = h.pet
        let levels = h.engine.catalog.foods.map { h.engine.preference(of: pet, for: $0) }
        XCTAssertEqual(levels, h.engine.catalog.foods.map { h.engine.preference(of: pet, for: $0) })
        XCTAssertTrue(h.pet.foodPreferences.isEmpty, "los gustos no se revelan de entrada")
        try h.run(.debugSetNeed(.satiety, 10))
        let events = try h.run(.feed(foodID: "sopa_nube"))
        XCTAssertTrue(events.contains { if case .ate(_, _, true) = $0 { return true } else { return false } })
        XCTAssertNotNil(h.pet.foodPreferences["sopa_nube"])
        // Distintas criaturas tienen gustos distintos.
        var distinct = Set<[PreferenceLevel]>()
        for seed in UInt64(1)...12 {
            var other = try Harness(seed: seed)
            other.hatch()
            let p = other.pet
            distinct.insert(other.engine.catalog.foods.map { other.engine.preference(of: p, for: $0) })
        }
        XCTAssertGreaterThan(distinct.count, 8)
    }

    func testBoredomRefusesRepeatedFoodUnlessFavorite() throws {
        var h = try Harness(seed: 11)
        h.hatch()
        let pet = h.pet
        guard let food = h.engine.catalog.foods.first(where: { $0.basic && h.engine.preference(of: pet, for: $0) != .favorite }) else {
            throw XCTSkip("esta criatura adora todos los básicos")
        }
        var refused = false
        for _ in 0..<5 {
            try h.run(.debugSetNeed(.satiety, 10))
            if try h.run(.feed(foodID: food.id)).contains(.refusedFood(reason: .bored)) { refused = true }
        }
        XCTAssertTrue(refused, "la misma comida una y otra vez acaba aburriendo")
    }

    func testBondGrowsThroughTiers() throws {
        var h = try Harness()
        h.hatch()
        XCTAssertEqual(h.engine.balance.bondTier(for: h.pet.bondXP), .strangers)
        var reached: [BondTier] = []
        for _ in 0..<60 {
            h.advance(30 * 60)
            if h.pet.sleep.isAsleep { continue }
            for need in GameEngine.basics { try h.run(.debugSetNeed(need, 90)) }
            for event in try h.run(.caress) {
                if case let .bondTierReached(tier) = event { reached.append(tier) }
            }
        }
        XCTAssertTrue(reached.contains(.firstTrust))
        XCTAssertEqual(h.engine.balance.bondPercent(for: 0), 0, accuracy: 0.001)
        XCTAssertEqual(h.engine.balance.bondPercent(for: 4500), 100, accuracy: 0.001)
    }
}
