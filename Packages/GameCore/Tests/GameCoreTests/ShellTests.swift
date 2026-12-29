import XCTest
@testable import GameCore

/// La casa pintada: se coloca en todo el suelo del dibujo y se cuelga de sus muros.
final class ShellTests: XCTestCase {
    private func cozy() throws -> GameEngine { try GameEngine.calmly() }

    func testEveryHomeHasRoomForFurnitureOnAllItsFloor() throws {
        let catalog = try cozy().catalog.home
        for biome in HomeShell.biomes { for (cols, rows) in [(9, 9), (13, 11), (19, 17)] {
            let shell = try XCTUnwrap(HomeShell(biome, cols: cols, rows: rows)), side = Double(cols) * 0.6 * Double(rows) * 0.6
            var plan = HomePlan(cols: cols, rows: rows); plan.shell = biome
            var fits = 0, all = 0
            for x in shell.box.x..<(shell.box.x + shell.box.w) { for z in shell.box.z..<4 where shell.inside((Double(x) + 0.5) * 0.3, (Double(z) + 0.5) * 0.3) > 0 {
                all += 1
                if shell.holds(HomeRect(x: x, z: z, w: 1, d: 1)) { fits += 1 }
            } }
            XCTAssertGreaterThan(Double(all) * 0.09, side * 0.9, "\(biome) \(cols): el suelo pintado no es menor que la cuadrícula")
            XCTAssertGreaterThan(Double(fits), Double(all) * 0.88, "\(biome) \(cols): se coloca en casi todo")
            let space = HomeSpace(plan, catalog)
            XCTAssertNotNil(space.anchors["spawn"], biome)
            XCTAssertGreaterThan(space.reached.filter { $0 }.count, space.free.filter { $0 }.count / 2, "\(biome) \(cols): se anda por la casa")
            XCTAssertEqual(plan.problems(catalog).map(\.code), [], biome)
        } }
    }

    func testTheBackOfTheRoomIsUsable() throws {
        let catalog = try cozy().catalog.home, kind = try XCTUnwrap(catalog.items.first { $0.slot == .floor && $0.w == 3 && $0.d == 3 }).id
        for biome in HomeShell.biomes {
            var plan = HomePlan(cols: 9, rows: 9); plan.shell = biome
            let shell = try XCTUnwrap(plan.painted), back = shell.floor.min { $0.x * ($0.x > 0 ? 0 : 0) + $0.z < $1.z }!
            let item = try XCTUnwrap(plan.spot(for: kind, nearX: back.x, z: back.z, catalog), biome), q = plan.rect(item, catalog.item(kind)!)
            XCTAssertLessThan(hypot(q.center.x - back.x, q.center.z - back.z), 1.7, "\(biome): cabe al fondo del todo")
            XCTAssertLessThan(q.center.z, plan.area.center.z, "\(biome): más atrás que el centro de la cuadrícula de antes")
        }
    }

    /// Lo que se vende tiene que caber en la casa recién estrenada; lo pequeño, encima de una mesa.
    func testEveryPieceForSaleFitsInEveryEmptyHome() throws {
        let engine = try cozy(), catalog = engine.catalog.home
        for biome in HomeShell.biomes {
            let plan = engine.bareDwelling(biome).plan
            var seen: Set<String> = []
            // Dos piezas con la misma planta y altura caben igual: basta con probar una.
            for info in catalog.items where info.slot != .top && seen.insert("\(info.slot) \(info.w) \(info.d) \(info.slot == .wall || info.slot == .window ? "\(info.y0) \(info.y1)" : "")").inserted {
                var full = plan
                guard let item = full.spot(for: info.id, nearX: 0, z: -2, catalog) else { XCTFail("\(biome): no cabe \(info.id)"); continue }
                full.items.append(item)
                XCTAssertEqual(full.problems(catalog).map(\.code), [], "\(biome): \(info.id)")
            }
        }
    }

    func testThingsHangOnThePaintedWallsWithoutOverlapping() throws {
        let catalog = try cozy().catalog.home
        for biome in HomeShell.biomes {
            var plan = HomePlan(cols: 9, rows: 9); plan.shell = biome
            var hung = 0
            for info in catalog.items where info.slot == .wall || info.slot == .window {
                guard let item = plan.spot(for: info.id, nearX: 0, z: -3, catalog) else { continue }
                plan.items.append(item); hung += 1
                XCTAssertEqual(plan.problems(catalog).filter { $0.code != .unreachable }.map(\.code), [], "\(biome) \(info.id)")
                if hung == 3 { break }
            }
            XCTAssertGreaterThanOrEqual(hung, 2, biome)
            // Dos veces en el mismo sitio, no.
            var twice = plan; var same = plan.items[0]; same.id = 99; twice.items.append(same)
            XCTAssertEqual(twice.problems(catalog).first?.code, .overlap)
        }
    }

    func testAnOldHouseKeepsEverythingWhenItMovesToThePaintedOne() throws {
        let catalog = try cozy().catalog.home
        for biome in HomeShell.biomes {
            let old = HomePlan.start(in: biome, catalog)
            var plan = old
            let lost = plan.settle(in: biome, catalog)
            XCTAssertEqual((plan.items.map(\.kind) + lost).sorted(), old.items.map(\.kind).sorted(), biome)
            XCTAssertEqual(Set(plan.items.map(\.id)).count, plan.items.count)
            XCTAssertLessThanOrEqual(lost.count, 4, "\(biome): \(lost)")
            XCTAssertEqual(plan.problems(catalog).filter { ![.unreachable, .missing].contains($0.code) }.map(\.code), [], biome)
            // Al ampliar, tampoco se pierde nada.
            let before = plan
            plan = plan.grown(cols: 17, rows: 14)
            let gone = plan.settle(in: biome, catalog, from: before)
            XCTAssertEqual((plan.items.map(\.kind) + gone).sorted(), before.items.map(\.kind).sorted(), biome)
            XCTAssertEqual(plan.problems(catalog).filter { ![.unreachable, .missing].contains($0.code) }.map(\.code), [], biome)
        }
    }

    /// Una partida corriente de la versión de la cuadrícula, abierta con el reloj en hora: pasa a la lámina entera sin perder nada y deja decorar hasta el fondo.
    func testAGameInProgressMovesToThePaintedHomeWhenOpened() throws {
        for biome in HomeShell.biomes {
            var game = try CozyTests.Calm(biome: biome)
            try game.settle()
            var old = game.save.home.dwelling!
            old.plan.shell = nil
            old.plan.items[0].x = -1; old.plan.items[0].z = -16
            old.plan.across = "##" + old.plan.across.dropFirst(2)
            let walls = old.plan.wallCount
            XCTAssertGreaterThan(walls, 0)
            game.save.home.dwelling = old
            let seeds = game.save.wallet.seeds
            game.wait(60)
            let home = game.engine.dwelling(of: game.save)
            XCTAssertEqual(home.plan.shell, biome)
            XCTAssertEqual(home.plan.items.map(\.kind) + home.stock.flatMap { Array(repeating: $0.key, count: $0.value) }, ["pouf"], biome)
            XCTAssertEqual(game.save.wallet.seeds, seeds + walls * game.engine.homeRules.wallPrice, "las medianeras se devuelven")
            XCTAssertEqual(home.plan.wallCount, 0)
            // Al fondo, donde la cuadrícula no llegaba.
            let shell = try XCTUnwrap(home.plan.painted), back = try XCTUnwrap(shell.floor.min { $0.x + $0.z < $1.x + $1.z })
            var plan = home.plan; plan.items = []
            let item = try XCTUnwrap(plan.spot(for: "pouf", nearX: back.x, z: back.z, game.engine.catalog.home)); plan.items = [item]
            XCTAssertNoThrow(try game.run(.arrangeHome(plan)), biome)
        }
    }

    func testPlansFromBeforeStillLoad() throws {
        var plan = HomePlan(cols: 9, rows: 9)
        var data = try JSONEncoder().encode(plan)
        XCTAssertFalse(String(decoding: data, as: UTF8.self).contains("shell"))
        XCTAssertNil(try JSONDecoder().decode(HomePlan.self, from: data).shell)
        plan.shell = "pearlcove"; data = try JSONEncoder().encode(plan)
        XCTAssertEqual(try JSONDecoder().decode(HomePlan.self, from: data), plan)
    }
}
