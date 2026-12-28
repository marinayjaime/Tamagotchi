import XCTest
@testable import GameCore

final class HomeTests: XCTestCase {
    private func pieces() throws -> HomeCatalog { try Catalog.load().home }

    func testStartingHouseIsValidAndLivable() throws {
        let pieces = try pieces(), plan = HomePlan.start()
        XCTAssertEqual(plan.problems(pieces), [])
        let space = HomeSpace(plan, pieces)
        XCTAssertTrue(space.blocked.isEmpty, "\(space.blocked.map { "\(plan.item($0.item)!.kind) \($0.role)" })")
        for name in ["bed", "bed_approach", "food", "food_look", "food_plate", "water", "water_look", "bath", "bath_approach", "bath_shower", "toilet", "toilet_approach", "mirror", "mat", "fire", "fire_flame", "sofa", "sofa_seat", "radio", "stove", "stove_pot", "fridge", "stool", "stool_seat", "window", "shelf", "spawn", "petting", "play", "play_look", "blocks", "play_side", "kitchen"] {
            XCTAssertNotNil(space.anchors[name], name)
        }
        // Los sitios para estar y jugar no son el mismo.
        XCTAssertGreaterThan(space.anchors["spawn"]!.distance(space.anchors["play"]!), 0.9)
    }

    /// Las ocho casas de salida, cada una con su plano: valen, se llega a todo y crecen hasta el último nivel.
    func testEveryBiomeStartsInALivableHouse() throws {
        let pieces = try pieces(), rules = try Balance.load().home
        var seen = Set<String>(), charms: [String: Int] = [:]
        for (biome, start) in HomePlan.starts.sorted(by: { $0.key < $1.key }) {
            let first = HomePlan.start(in: biome, pieces)
            func told(_ plan: HomePlan) -> [String] { plan.problems(pieces).map { "\($0.code) \($0.item.flatMap { plan.item($0)?.kind } ?? "-") \($0.other.flatMap { plan.item($0)?.kind } ?? "") \($0.what ?? "")" } }
            XCTAssertEqual(told(first), [], biome)
            XCTAssertEqual(first.items.suffix(start.extras.count).map(\.kind), start.extras.map(\.kind), "\(biome): lo suyo cabe")
            let space = HomeSpace(first, pieces)
            XCTAssertTrue(space.blocked.isEmpty, "\(biome) \(space.blocked.map { "\(first.item($0.item)!.kind) \($0.role)" })")
            for name in ["bed_approach", "food", "water", "bath_approach", "toilet_approach", "mirror", "fire", "sofa", "spawn", "play"] { XCTAssertNotNil(space.anchors[name], "\(biome) \(name)") }
            seen.insert(first.across + first.along + first.floor)
            charms[biome] = first.worth(pieces, rules).charm
            var plan = first
            for level in rules.levels {
                let old = plan
                plan = old.grown(cols: level.cols, rows: level.rows)
                if plan != old { plan = plan.hugging(old, pieces) }
                XCTAssertEqual(told(plan), [], "\(biome) \(level.cols)×\(level.rows)")
            }
        }
        XCTAssertEqual(HomePlan.starts.count, 8); XCTAssertEqual(seen.count, 8, "ninguna casa es igual que otra")
        XCTAssertLessThan(charms.values.max()! - charms.values.min()!, 30, "ningún bioma sale con ventaja: \(charms)")
    }

    /// La casa de salida, ampliada a todos los niveles, sigue siendo habitable y sus paredes llegan al fondo.
    func testGrowsThroughEveryLevel() throws {
        let pieces = try pieces(), rules = try Balance.load().home
        var plan = HomePlan.start()
        for level in rules.levels {
            let old = plan
            plan = old.grown(cols: level.cols, rows: level.rows)
            if plan != old { plan = plan.hugging(old, pieces) }
            XCTAssertEqual(plan.problems(pieces), [], "\(level.cols)×\(level.rows)")
            XCTAssertEqual(HomeWalls(plan).side(9, plan.rows - 1), UInt8(ascii: "w"))
            let bed = plan.items.first { $0.kind == "bed_bear" }!
            XCTAssertEqual(bed.z, plan.area.z, "la cama sigue pegada al fondo")
        }
        XCTAssertEqual(plan.cols, 19); XCTAssertEqual(plan.rows, 17)
    }

    func testRejectsImpossiblePlans() throws {
        let pieces = try pieces(), good = HomePlan.start()
        func code(_ change: (inout HomePlan) -> Void) -> HomeProblem.Code? { var plan = good; change(&plan); return plan.problems(pieces).first?.code }
        func move(_ kind: String, _ x: Int, _ z: Int, _ turn: Int = 0) -> (inout HomePlan) -> Void { { p in let i = p.items.firstIndex { $0.kind == kind }!; p.items[i].x = x; p.items[i].z = z; p.items[i].turn = turn } }
        XCTAssertEqual(code(move("fridge", 40, -8)), .outside)
        XCTAssertEqual(code(move("fridge", 5, -8)), .overlap)
        XCTAssertEqual(code(move("table_round", -1, 0)), .doorstep)
        XCTAssertEqual(code(move("table_round", -12, -9)), .wall)
        XCTAssertEqual(code(move("window_round", -7, -12)), .noWall)
        XCTAssertEqual(code(move("window_square", 12, -4, 3)), .tooHigh)
        // La ventana no cabe detrás del cabecero.
        XCTAssertEqual(code(move("window_round", -12, -18)), .overlap)
        XCTAssertEqual(code { $0.items.removeAll { $0.kind == "toilet" } }, .missing)
        XCTAssertEqual(code { $0.items.removeAll { $0.kind == "nightstand" } }, .lost)
        XCTAssertEqual(code { $0.floor = "" }, .broken)
        XCTAssertEqual(code { $0.items[0].turn = 7 }, .broken)
        // Sin pasos en las paredes no se llega al baño ni a la cama.
        XCTAssertEqual(code { $0.across = $0.across.replacingOccurrences(of: "d", with: "w"); $0.along = $0.along.replacingOccurrences(of: "d", with: "w") }, .unreachable)
    }

    /// Cada pieza que se puede comprar al principio encuentra sitio sola, y una silla no tapa la salida.
    func testFindsRoomForNewPieces() throws {
        let pieces = try pieces(), plan = HomePlan.start()
        // En la casa de salida no queda pared para otra ventana: eso se dice, no se inventa.
        for info in pieces.items where info.price <= 450 && info.slot != .window {
            let item = try XCTUnwrap(plan.spot(for: info.id, nearX: 0, z: -1, pieces), info.id)
            var next = plan; next.items.append(item)
            XCTAssertFalse(next.problems(pieces).contains { $0.item == item.id && $0.code != .unreachable }, info.id)
        }
        XCTAssertNil(plan.spot(for: "nada", nearX: 0, z: 0, pieces))
    }

    func testRoomsAndWorth() throws {
        let pieces = try pieces(), rules = try Balance.load().home, plan = HomePlan.start()
        let map = plan.rooms()
        XCTAssertEqual(Set(map.filter { $0 >= 0 }).count, 3)
        let worth = plan.worth(pieces, rules)
        func stars(_ id: String) -> HomeRoom { worth.rooms.first { $0.id == id }! }
        XCTAssertGreaterThan(stars("bedroom").stars, 0); XCTAssertGreaterThan(stars("bathroom").stars, 0)
        XCTAssertEqual(stars("bedroom").shared, 0); XCTAssertGreaterThan(stars("kitchen").shared, 0)
        // Separar la cocina del salón con una celosía la hace valer más.
        var split = plan, bytes = Array(split.across.utf8)
        for r in 2..<6 { bytes[r * 18 + 9] = UInt8(ascii: "g") }
        for r in 0..<2 { bytes[r * 18 + 9] = UInt8(ascii: "d") }
        split.across = String(decoding: bytes, as: UTF8.self)
        XCTAssertGreaterThan(split.worth(pieces, rules).rooms.first { $0.id == "kitchen" }!.charm, stars("kitchen").charm)
        // Diez taburetes iguales no son diez veces más bonitos.
        var many = plan
        for i in 0..<10 { many.items.append(HomeItem(id: 900 + i, kind: "stool", x: 0, z: 0)) }
        XCTAssertLessThan(many.worth(pieces, rules).charm, worth.charm + 6)
    }

    func testBuyPlaceAndSell() throws {
        var h = try Harness(); h.hatch()
        XCTAssertThrowsError(try h.run(.buyFurniture("bed_canopy")))
        XCTAssertThrowsError(try h.run(.buyFurniture("fireplace")))
        try h.run(.debugGrantSeeds(500))
        let before = h.save.wallet.seeds
        try h.run(.buyFurniture("bookcase_low"))
        XCTAssertEqual(h.save.wallet.seeds, before - h.engine.catalog.home.item("bookcase_low")!.price)
        var plan = h.engine.dwelling(of: h.save).plan
        // Pegada al paso del baño lo taparía; donde estaba el peluche, cabe.
        plan.items.append(HomeItem(id: plan.nextID, kind: "bookcase_low", x: -1, z: -14, turn: 3))
        XCTAssertEqual(h.engine.review(plan, for: h.save).problems.first?.code, .unreachable)
        plan.items.removeLast()
        plan.items.removeAll { $0.kind == "toy_plush" }
        plan.items.append(HomeItem(id: plan.nextID, kind: "bookcase_low", x: -11, z: -10, turn: 2))
        XCTAssertEqual(h.engine.review(plan, for: h.save).problems, [])
        try h.run(.arrangeHome(plan))
        XCTAssertNil(h.engine.dwelling(of: h.save).stock["bookcase_low"])
        // No se puede poner lo que no se tiene.
        plan.items.append(HomeItem(id: plan.nextID, kind: "bookcase_low", x: 5, z: -10, turn: 0))
        XCTAssertEqual(h.attempt(.arrangeHome(plan)), .failure(.homeProblem("notOwned")))
        // Quitarlo lo devuelve al trastero y venderlo da una parte.
        plan.items.removeAll { $0.kind == "bookcase_low" }
        try h.run(.arrangeHome(plan))
        XCTAssertEqual(h.engine.dwelling(of: h.save).stock["bookcase_low"], 1)
        let had = h.save.wallet.seeds
        try h.run(.sellFurniture("bookcase_low"))
        XCTAssertEqual(h.save.wallet.seeds, had + Int(Double(h.engine.catalog.home.item("bookcase_low")!.price) * h.engine.balance.home.sellShare))
        XCTAssertEqual(h.attempt(.sellFurniture("bookcase_low")), .failure(.notInInventory("bookcase_low")))
    }

    func testWallsCostAndMovingThemIsFree() throws {
        var h = try Harness(); h.hatch(); try h.run(.debugGrantSeeds(300))
        var plan = h.engine.dwelling(of: h.save).plan, bytes = Array(plan.across.utf8)
        for r in 2..<6 { bytes[r * 18 + 9] = UInt8(ascii: "w") }
        plan.across = String(decoding: bytes, as: UTF8.self)
        // Una columna más allá atravesaría el fregadero.
        var bad = plan, other = Array(plan.across.utf8); other[5 * 18 + 10] = UInt8(ascii: "w"); bad.across = String(decoding: other, as: UTF8.self)
        XCTAssertEqual(h.attempt(.arrangeHome(bad)), .failure(.homeProblem("wall")))
        plan.items.removeAll { $0.kind == "gramophone" }
        XCTAssertEqual(h.engine.review(plan, for: h.save).cost, 24)
        let had = h.save.wallet.seeds
        let events = try h.run(.arrangeHome(plan))
        XCTAssertTrue(events.contains(.homeArranged(cost: 24)))
        XCTAssertEqual(h.save.wallet.seeds, had - 24)
        // Sin gramófono no hay dónde bailar.
        XCTAssertFalse(h.engine.dwelling(of: h.save).roles.contains("radio"))
        XCTAssertTrue(h.engine.available(["radio", "spawn"], in: h.engine.dwelling(of: h.save)) == ["spawn"])
    }

    func testGrowingTakesTimeMaterialAndCharm() throws {
        var h = try Harness(); h.hatch()
        XCTAssertEqual(h.attempt(.growHome), .failure(.homeProblem("notYet")))
        try h.run(.debugGrantSeeds(9000))
        var home = h.engine.dwelling(of: h.save)
        // Se da por hecho el encanto: lo que se prueba es la obra.
        var balance = h.engine.balance
        for i in balance.home.levels.indices { balance.home.levels[i].charm = 0; balance.home.levels[i].stars = 0 }
        let engine = GameEngine(balance: balance, catalog: h.engine.catalog, allowsDebugCommands: true)
        func run(_ command: GameCommand) -> Result<[GameEvent], GameError> { engine.perform(GameAction(at: h.now, command: command), on: &h.save, timeZone: h.tz) }
        var yard = YardState(); yard.materials = ["wood": 40, "stone": 40, "clay": 40, "fibre": 40]; h.save.yard = yard
        XCTAssertNoThrow(try run(.growHome).get())
        XCTAssertEqual(h.save.yard?.materials["wood"], 32)
        XCTAssertEqual(run(.growHome), .failure(.notNeeded))
        XCTAssertEqual(engine.dwelling(of: h.save).plan.rows, 11)
        h.now = h.now.addingTimeInterval(2.1 * hour)
        XCTAssertTrue(engine.reconcile(&h.save, to: h.now, timeZone: h.tz).contains(.homeGrown(level: 2)))
        home = engine.dwelling(of: h.save)
        XCTAssertEqual(home.level, 2); XCTAssertEqual(home.plan.rows, 12); XCTAssertNil(home.work)
        XCTAssertEqual(home.plan.problems(engine.catalog.home), [])
        XCTAssertTrue(h.save.journal.contains { $0.kind == "homeLevel" })
    }

    func testOldSavesHaveTheStartingHouse() throws {
        let h = try Harness()
        XCTAssertNil(h.save.home.dwelling)
        let report = h.engine.homeReport(of: h.save, at: h.now)!
        XCTAssertEqual(report.level, 1); XCTAssertEqual(report.levels, 14); XCTAssertEqual(report.next?.rows, 12)
        XCTAssertGreaterThan(report.charm, 80); XCTAssertLessThan(report.charm, report.next!.charm)
    }
}
