import XCTest
@testable import GameCore

/// Vida propia: huerto, oficios, obras y tareas de etapa.
final class LifeTests: XCTestCase {
    /// Criatura de la etapa pedida, con todo cubierto y las actividades encendidas.
    private func home(stage: LifeStage = .child, seed: UInt64 = 7, growth: Bool = false) throws -> Harness {
        var h = try Harness(seed: seed, life: true, growth: growth)
        h.hatch()
        h.save.pet?.stage = stage
        h.save.pet?.developmentSeconds = h.engine.balance.stageThreshold(stage)!
        h.advance(60)
        return h
    }
    private func spend(_ h: inout Harness, days: Double, step: TimeInterval = 2 * hour) {
        var left = days * day
        while left > 0 { let dt = min(left, step); h.advance(dt); h.fillNeeds(); left -= dt }
    }
    private func report(_ h: Harness) -> LifeReport { h.engine.lifeReport(of: h.save, at: h.now, timeZone: h.tz)! }

    func testRulesAreConsistent() throws {
        let balance = try Balance.load(), catalog = try Catalog.load()
        XCTAssertEqual(balance.life.validate(catalog), [])
        XCTAssertGreaterThanOrEqual(balance.life.activities.count, 25)
        for stage in [LifeStage.newborn, .baby, .child, .adult] {
            for phase in DayPhase.allCases {
                XCTAssertTrue(balance.life.activities.contains { $0.job == .none && $0.minStage <= stage && $0.phases?.contains(phase) ?? true }, "\(stage) \(phase) sin nada que hacer")
            }
        }
        // Todo lo cocinable se puede cultivar antes o al mismo nivel de su oficio y todo se paga con lo que cabe.
        for recipe in balance.life.recipes { XCTAssertNotNil(catalog.food(recipe.food)) }
    }

    func testLivesOnItsOwnAndLeavesResults() throws {
        var h = try home()
        spend(&h, days: 12)
        let yard = h.save.yard!, life = h.pet.life!
        XCTAssertGreaterThan(yard.harvested.values.reduce(0, +), 5, "sola mantiene el huerto a medias, no lo llena")
        XCTAssertGreaterThan(yard.painted, 3)
        XCTAssertGreaterThan(yard.cooked.values.reduce(0, +), 0)
        XCTAssertGreaterThan(yard.works.values.reduce(0, +), 0)
        XCTAssertGreaterThan(life.times.count, 14, "variedad: \(life.times)")
        let most = life.times.values.max()!, all = life.times.values.reduce(0, +)
        XCTAssertLessThan(Double(most) / Double(all), 0.3, "nada acapara el día: \(life.times)")
        for value in h.save.inventory.values { XCTAssertGreaterThanOrEqual(value, 0) }
        for (key, value) in yard.materials { XCTAssertTrue((0...h.engine.balance.life.materialMax).contains(value), key) }
        for value in yard.stock.values { XCTAssertGreaterThanOrEqual(value, 0) }
        let days = 12.0
        print("NIDO-VIDA al día: \(life.times.mapValues { (Double($0) / days * 10).rounded() / 10 }.sorted { $0.value > $1.value })")
    }

    /// Mirar cada minuto o volver a las diez horas da exactamente lo mismo.
    func testAbsenceDoesNotDependOnHowItIsSplit() throws {
        let start = try home()
        var whole = start, split = start
        whole.advance(9 * hour)
        for _ in 0..<(9 * 60) { split.advance(60) }
        XCTAssertEqual(whole.pet.life?.times, split.pet.life?.times)
        XCTAssertEqual(whole.pet.life?.doing, split.pet.life?.doing)
        XCTAssertEqual(whole.save.yard?.harvested, split.save.yard?.harvested)
        XCTAssertEqual(whole.save.yard?.materials, split.save.yard?.materials)
        for (a, b) in zip(whole.save.yard!.plots, split.save.yard!.plots) {
            XCTAssertEqual(whole.engine.growth(a, at: whole.now), split.engine.growth(b, at: split.now), accuracy: 0.01)
        }
    }

    func testCropsNeedWaterAndWeeding() throws {
        let h = try home(), engine = h.engine, rules = engine.balance.life, t = h.now
        let dry = Plot(tilled: true, crop: "carrot", since: t), wet = Plot(tilled: true, crop: "carrot", since: t, wateredAt: t)
        XCTAssertEqual(engine.growth(wet, at: t.addingTimeInterval(4 * hour)), 4 * hour, accuracy: 1)
        XCTAssertEqual(engine.growth(dry, at: t.addingTimeInterval(4 * hour)), 4 * hour * rules.dryGrowth, accuracy: 1)
        // Se seca a mitad de camino.
        let later = rules.dryHours + 4
        XCTAssertEqual(engine.growth(wet, at: t.addingTimeInterval(later * hour)), (rules.dryHours + 4 * rules.dryGrowth) * hour, accuracy: 1)
        var weedy = wet
        weedy.weedsAt = t.addingTimeInterval(2 * hour)
        XCTAssertEqual(engine.growth(weedy, at: t.addingTimeInterval(4 * hour)), (2 + 2 * rules.weedGrowth) * hour, accuracy: 1)
        XCTAssertFalse(engine.ripe(wet, at: t.addingTimeInterval(10 * hour)))
    }

    func testPlayerWorksThePlot() throws {
        var h = try home()
        let engine = h.engine
        func plot(_ i: Int) -> PlotReport { engine.lifeReport(of: h.save, at: h.now, timeZone: h.tz)!.plots[i] }
        XCTAssertEqual(plot(0).crop, "carrot")
        XCTAssertEqual(plot(2).stage, "bare")
        XCTAssertEqual(h.attempt(.sowPlot(0, crop: "radish")), .failure(.invalidValue), "ocupado")
        XCTAssertTrue(try h.run(.tend(plot: 2, .till)).contains(.tended(action: .till, crop: "")))
        XCTAssertEqual(h.attempt(.tend(plot: 2, .till)), .failure(.notNeeded))
        XCTAssertEqual(h.attempt(.sowPlot(2, crop: "starfruit")), .failure(.unknownItem("starfruit")), "aún no sabe")
        XCTAssertEqual(h.attempt(.sowPlot(1, crop: "radish")), .failure(.invalidValue))
        let seeds = report(h).crops.first { $0.id == "radish" }!.stock
        try h.run(.sowPlot(2, crop: "radish"))
        XCTAssertEqual(report(h).crops.first { $0.id == "radish" }!.stock, seeds - 1)
        try h.run(.tend(plot: 2, .water))
        XCTAssertEqual(h.attempt(.tend(plot: 2, .water)), .failure(.notNeeded))
        XCTAssertEqual(h.attempt(.tend(plot: 2, .harvest)), .failure(.notNeeded))
        XCTAssertEqual(h.attempt(.tend(plot: 2, .compost)), .failure(.notInInventory("compost")))
        h.save.home.compost = 1
        try h.run(.tend(plot: 2, .compost))
        XCTAssertEqual(h.save.home.compost, 0)
        h.save.yard!.plots[2].grown = 4 * hour
        let events = try h.run(.tend(plot: 2, .harvest)), food = "huerto_rabano"
        guard case let .harvested(_, amount, alone)? = events.first(where: { if case .harvested = $0 { return true }; return false }) else { return XCTFail("sin cosecha") }
        XCTAssertFalse(alone)
        XCTAssertGreaterThanOrEqual(amount, 5, "bien cuidado y con abono da lo máximo")
        XCTAssertEqual(h.save.inventory[food], amount)
        XCTAssertEqual(plot(2).stage, "bare")
        // Lo cosechado se come y no se vende.
        h.save.pet?.needs[.satiety] = 30
        try h.run(.feed(foodID: food))
        XCTAssertEqual(h.save.inventory[food], amount - 1)
        XCTAssertFalse(h.engine.marketFoods(in: h.save).contains { $0.homemade == true })
        XCTAssertNotEqual(h.attempt(.buy(itemID: food, quantity: 1)), .success([]), "")
        if case .success = h.attempt(.buy(itemID: food, quantity: 1)) { XCTFail("lo del huerto no se compra") }
        // Sobres de semillas.
        let money = h.save.wallet.seeds
        try h.run(.buySeeds(crop: "radish", quantity: 2))
        XCTAssertEqual(h.save.wallet.seeds, money - 2 * h.engine.balance.life.crops[0].price)
        XCTAssertEqual(h.attempt(.buySeeds(crop: "melon", quantity: 1)), .failure(.unknownItem("melon")))
        XCTAssertEqual(h.attempt(.wantProject("greenhouse")), .failure(.unknownItem("greenhouse")))
        XCTAssertTrue(try h.run(.wantProject("birdhouse")).contains(.projectWanted(id: "birdhouse")))
        XCTAssertEqual(report(h).projects.first { $0.current }?.id, "birdhouse")
    }

    /// Nada sale gratis: sin material no se cava, sin sobre no se siembra y cuidar mal se paga en la cosecha.
    func testTheGardenCostsResources() throws {
        var h = try home()
        let rules = h.engine.balance.life
        h.save.yard!.materials = [:]
        h.save.yard!.stock = [:]
        XCTAssertNil(report(h).plots[2].chore, "no propone lo que no se puede pagar")
        XCTAssertEqual(h.attempt(.tend(plot: 2, .till)), .failure(.notInInventory("clay")))
        h.save.yard!.materials = rules.tillCost
        XCTAssertEqual(report(h).plots[2].chore, "till")
        try h.run(.tend(plot: 2, .till))
        XCTAssertTrue(h.save.yard!.materials.values.allSatisfy { $0 == 0 })
        XCTAssertEqual(h.attempt(.sowPlot(2, crop: "radish")), .failure(.notInInventory("radish")))
        XCTAssertNil(report(h).plots[2].chore)
        // Sin sobres no planta nadie, tampoco por su cuenta.
        h.save.yard!.plots = (0..<3).map { _ in Plot(tilled: true, since: h.now) }
        for _ in 0..<40 { h.advance(30 * 60); h.fillNeeds(); if h.save.yard!.stock.values.contains(where: { $0 > 0 }) { break }; XCTAssertTrue(h.save.yard!.plots.allSatisfy { $0.crop == nil }) }
        // Estrellas: el descuido se paga.
        let t = h.now, crop = rules.crops[2], full = crop.hours * hour
        func plot(_ strain: Double) -> Plot { Plot(tilled: true, crop: crop.id, grown: full, since: t, strain: strain * full) }
        XCTAssertEqual([0, 0.2, 0.6, 0.9].map { h.engine.stars(plot($0), at: t) }, [3, 2, 1, 0])
        var got: [Int] = []
        for strain in [0, 0.9] {
            h.save.yard!.plots[0] = plot(strain)
            for case let .harvested(_, amount, _) in try h.run(.tend(plot: 0, .harvest)) { got.append(amount) }
        }
        XCTAssertGreaterThanOrEqual(got[0], crop.yieldMin + 1)
        XCTAssertEqual(got[1], 1)
        // Guardar simiente: menos comida y sobres seguros.
        h.save.yard!.stock = [:]
        h.save.yard!.plots[0] = plot(0)
        XCTAssertTrue(try h.run(.tend(plot: 0, .seed)).contains(.seedsFound(crop: crop.id, quantity: 2)))
        XCTAssertEqual(h.save.yard!.stock[crop.id], 2)
        // Se le puede pedir qué buscar.
        try h.run(.askFor("clay"))
        XCTAssertEqual(report(h).asked, "clay")
        XCTAssertEqual(h.attempt(.askFor("oro")), .failure(.unknownItem("oro")))
        try h.run(.askFor(nil))
        XCTAssertNil(report(h).asked)
    }

    /// Las necesidades mandan: con hambre crítica, dormido o enfermo no se pone a hacer nada.
    func testNeedsComeFirst() throws {
        var h = try home()
        for _ in 0..<40 where h.pet.life?.doing == nil { h.advance(120) }
        XCTAssertNotNil(h.pet.life?.doing)
        h.save.pet?.needs[.satiety] = 2
        h.advance(30)
        XCTAssertNil(h.pet.life?.doing)
        h.advance(20 * 60)
        XCTAssertNil(h.pet.life?.doing)
        h.fillNeeds()
        for _ in 0..<20 where h.pet.life?.doing == nil { h.advance(120) }
        XCTAssertNotNil(h.pet.life?.doing, "vuelve a lo suyo")
        // Entretenerse nunca deja una necesidad en crítico.
        for _ in 0..<200 { h.advance(10 * 60); XCTAssertGreaterThan(h.pet.needs[.hygiene], -0.1) }
    }

    func testWorksInShortBurstsWhileWatched() throws {
        var h = try home()
        h.advance(3 * hour)
        h.fillNeeds()
        var starts: Set<Date> = []
        for _ in 0..<(20 * 60) {
            h.advance(1)
            h.engine.watch(&h.save, at: h.now)
            if let doing = h.pet.life?.doing { starts.insert(doing.startedAt); XCTAssertLessThan(doing.endsAt.timeIntervalSince(h.now), 125) }
        }
        XCTAssertGreaterThan(starts.count, 8, "en veinte minutos mirando hace muchas cosas")
        var alone = try home()
        alone.advance(5 * hour)
        XCTAssertLessThan(alone.pet.life!.times.values.reduce(0, +), 16, "sin nadie, a ratos largos")
    }

    func testAwayReportTellsWhatItDid() throws {
        var h = try home()
        h.advance(8 * hour)
        let items = h.save.awayReport!.items.filter { $0.kind.hasPrefix("life.") }
        XCTAssertGreaterThan(items.count, 2)
        XCTAssertLessThanOrEqual(items.count, 7)
        XCTAssertEqual(Set(items.map { $0.kind + ($0.params["what"] ?? "") }).count, items.count)
        for item in items { XCTAssertGreaterThan(Int(item.params["minutes"]!)!, 0); XCTAssertGreaterThan(Int(item.params["count"]!)!, 0) }
    }

    func testProjectsCostMaterialsOnceAndFinish() throws {
        var h = try home(stage: .teen)
        h.save.yard!.materials = ["wood": 30, "stone": 30, "fibre": 30, "clay": 30]
        var finished: [String] = []
        for _ in 0..<400 {
            for case let .projectDone(id) in h.advance(2 * hour) { finished.append(id) }
            h.fillNeeds()
        }
        XCTAssertGreaterThanOrEqual(finished.count, 2)
        XCTAssertEqual(Set(finished).count, finished.count)
        for item in report(h).projects where finished.contains(item.id) { XCTAssertEqual(item.phase, 3); XCTAssertEqual(item.done, item.sessions) }
        XCTAssertTrue(h.save.journal.contains { $0.kind == "project" })
    }

    func testOldSaveAndNewPetKeepTheGarden() throws {
        var h = try home()
        spend(&h, days: 3)
        let data = try JSONEncoder().encode(h.save)
        XCTAssertEqual(try JSONDecoder().decode(GameSave.self, from: data).yard, h.save.yard)
        var old = h
        old.save.yard = nil
        old.save.pet?.life = nil
        old.save.watchedAt = nil
        old.advance(hour)
        XCTAssertEqual(old.save.yard?.plots.count, 3)
        // Con una casa mayor se abre más huerto, también en una partida de antes, y lo plantado sigue igual.
        let before = old.save.yard!.plots
        XCTAssertEqual(old.engine.lifeReport(of: old.save, at: old.now, timeZone: old.tz)?.closedPlots, [2, 4, 6])
        var bigger = old.engine.dwelling(of: old.save); bigger.level = 4; old.save.home.dwelling = bigger
        old.advance(hour)
        XCTAssertEqual(old.save.yard?.plots.count, 5)
        XCTAssertEqual(old.save.yard?.plots.prefix(3).map(\.crop), before.map(\.crop))
        XCTAssertEqual(old.engine.lifeReport(of: old.save, at: old.now, timeZone: old.tz)?.closedPlots, [6])
        let harvested = h.save.yard?.harvested
        h.save.pet?.status = .dead
        h.save.pet?.vital = VitalState()
        h.save.pet?.vital?.diedAt = h.now
        try h.run(.sayGoodbye)
        XCTAssertEqual(h.save.yard?.harvested, harvested)
    }

    // MARK: Crecer pide tiempo y vivencias

    func testGrowingNeedsMoreThanTime() throws {
        var h = try Harness(growth: true)
        h.hatch()
        for _ in 0..<10 { h.advance(hour); h.fillNeeds() }
        XCTAssertEqual(h.pet.stage, .newborn, "solo con esperar no crece")
        XCTAssertEqual(h.pet.developmentSeconds, h.engine.balance.stageThreshold(.baby)!, accuracy: 1)
        let growth = h.engine.goalsReport(of: h.save, at: h.now, timeZone: h.tz)!.growth!
        XCTAssertEqual(growth.done, 0)
        XCTAssertGreaterThan(growth.tasks.count, growth.need)
        for metric in ["meals", "drinks", "baths", "tidies"] { h.save.goals!.counts[metric, default: 0] += 5 }
        h.advance(10)
        XCTAssertEqual(h.pet.stage, .newborn)
        h.save.goals!.counts["plays", default: 0] += 5
        h.advance(10)
        h.advance(10)
        XCTAssertEqual(h.pet.stage, .baby)
        XCTAssertEqual(h.save.goals!.growth!.done, [])
        XCTAssertEqual(h.engine.goalsReport(of: h.save, at: h.now, timeZone: h.tz)!.growth!.tasks.first { $0.metric == "meals" }!.progress, 0, "cada etapa empieza de cero")
    }

    func testEveryStageListIsPossible() throws {
        let balance = try Balance.load()
        for stage in LifeStage.allCases where balance.nextStage(after: stage) != nil && stage != .egg {
            let rule = try XCTUnwrap(balance.goals.growth.first { $0.stage == stage }, stage.rawValue)
            // Debe quedar margen aunque falten las que dependen del azar.
            XCTAssertLessThan(rule.need, rule.tasks.count)
            if let crops = rule.tasks["crops"] { XCTAssertLessThanOrEqual(crops, balance.life.crops.count) }
            if let recipes = rule.tasks["recipes"] { XCTAssertLessThanOrEqual(recipes, balance.life.recipes.count) }
        }
    }
}

extension Harness {
    mutating func fillNeeds() {
        guard var pet = save.pet else { return }
        for kind in NeedKind.allCases { pet.needs[kind] = max(pet.needs[kind], 85) }
        save.pet = pet
    }
}
