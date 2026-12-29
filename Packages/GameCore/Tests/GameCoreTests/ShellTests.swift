import XCTest
@testable import GameCore

/// La casa pintada: se coloca en todo el suelo del dibujo y se cuelga de sus muros.
final class ShellTests: XCTestCase {
    private func cozy() throws -> GameEngine { try GameEngine.calmly() }

    func testEveryHomeHasRoomForFurnitureOnAllItsFloor() throws {
        let catalog = try cozy().catalog.home
        for biome in HomeShell.biomes { for (cols, rows) in [(9, 9), (13, 11), (19, 17)] {
            let shell = try XCTUnwrap(HomeShell(HomeShell.house(of: biome), cols: cols, rows: rows)), side = Double(cols) * 0.6 * Double(rows) * 0.6
            var plan = HomePlan(cols: cols, rows: rows); plan.shell = HomeShell.house(of: biome)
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
            var plan = HomePlan(cols: 9, rows: 9); plan.shell = HomeShell.house(of: biome)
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
            var plan = HomePlan(cols: 9, rows: 9); plan.shell = HomeShell.house(of: biome)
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
            XCTAssertEqual(home.plan.shell, HomeShell.house(of: biome))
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

    /// Quien ya vivía en una de las cinco casas prestadas se muda a la suya con todo.
    func testAHomeOnABorrowedPlateMovesToItsOwn() throws {
        let engine = try cozy(), catalog = engine.catalog.home
        for biome in HomeShell.biomes where HomeShell.house(of: biome) != biome {
            var game = try CozyTests.Calm(biome: biome)
            try game.settle()
            var old = game.save.home.dwelling!
            old.plan.shell = biome; old.plan.items = []
            for (n, kind) in ["bed", "table", "shelf", "painting", "bookcase", "lamp"].enumerated() where catalog.item(kind) != nil { if var item = old.plan.spot(for: kind, nearX: Double(n % 3) - 1, z: -Double(n), catalog) { item.id = n + 1; old.plan.items.append(item) } }
            XCTAssertGreaterThan(old.plan.items.count, 2)
            let had = (old.plan.items.map(\.kind) + old.stock.flatMap { Array(repeating: $0.key, count: $0.value) }).sorted()
            game.save.home.dwelling = old
            game.wait(60)
            let home = game.engine.dwelling(of: game.save)
            XCTAssertEqual(home.plan.shell, HomeShell.house(of: biome))
            XCTAssertEqual((home.plan.items.map(\.kind) + home.stock.flatMap { Array(repeating: $0.key, count: $0.value) }).sorted(), had, biome)
            XCTAssertEqual(home.plan.problems(catalog).filter { ![.unreachable, .missing].contains($0.code) }.map(\.code), [], biome)
        }
    }

    /// Un cuadro busca pared, no cristal; y si solo queda cristal, se puede poner donde se quiera.
    func testPicturesPreferPlasterToGlass() throws {
        let catalog = try cozy().catalog.home, info = try XCTUnwrap(catalog.item("frame_face"))
        for biome in ["amberwood", "dewmeadow", "snowlantern"] {
            var plan = HomePlan(cols: 9, rows: 9); plan.shell = HomeShell.house(of: biome)
            let shell = try XCTUnwrap(plan.painted), item = try XCTUnwrap(plan.spot(for: info.id, nearX: 0, z: -3, catalog)), from = Double(item.x) * 0.3, rise = Double(item.lift ?? 0) * 0.1
            XCTAssertLessThan(shell.onGlass(item.z, from: from, to: from + Double(shell.cells(item.z, info)!) * 0.3, low: info.y0 + rise, high: info.y1 + rise), 0.05, biome)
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

    /// En una casa recién estrenada, la criatura nunca se pone pegada a la barandilla de delante, que la taparía.
    func testItNeverHidesBehindTheRail() throws {
        let engine = try cozy(), catalog = engine.catalog.home
        for biome in HomeShell.biomes {
            let plan = engine.bareDwelling(biome).plan, space = HomeSpace(plan, catalog), shell = try XCTUnwrap(plan.painted)
            for role in ["spawn", "play", "blocks", "play_side"] {
                let at = try XCTUnwrap(space.anchors[role], "\(biome) \(role)")
                XCTAssertGreaterThan(shell.inside(at.x + shell.near.x * 0.9, at.z + shell.near.z * 0.9), 0, "\(biome) \(role)")
            }
        }
    }

    // MARK: La casa de dos plantas

    private func tall(_ cols: Int = 9, _ rows: Int = 9) -> HomePlan { var plan = HomePlan(cols: cols, rows: rows); plan.shell = "dewmeadow.v6"; return plan }

    func testDewmeadowHasALoftThatFurnitureFitsIn() throws {
        let catalog = try cozy().catalog.home
        XCTAssertEqual(HomeShell.house(of: "dewmeadow"), "dewmeadow.v6")
        for (cols, rows) in [(9, 9), (13, 11), (19, 17)] {
            var plan = tall(cols, rows); let shell = try XCTUnwrap(plan.painted)
            XCTAssertEqual(shell.stories, 2); XCTAssertGreaterThan(shell.rise(1), 2.2)
            for kind in ["bed_bear", "rug_small", "lamp_mushroom"] {
                let item = try XCTUnwrap(plan.spot(for: kind, nearX: 3, z: -8, catalog, level: 1), "\(cols) \(kind)")
                XCTAssertEqual(item.level, 1); plan.items.append(item)
            }
            XCTAssertEqual(plan.problems(catalog).map(\.code), [], "\(cols)")
            // Duerme arriba, y a la cama se llega por arriba.
            let space = HomeSpace(plan, catalog)
            XCTAssertEqual(try XCTUnwrap(space.anchors["bed_approach"]).y, shell.rise(1), accuracy: 1e-9)
            XCTAssertGreaterThan(try XCTUnwrap(space.anchors["bed"]).y, shell.rise(1))
            XCTAssertEqual(space.anchors["spawn"]?.y, 0)
        }
    }

    /// Lo de arriba y lo de abajo no se estorban aunque compartan sitio en el plano; en la misma planta, sí.
    func testTheTwoFloorsDoNotCollide() throws {
        let catalog = try cozy().catalog.home
        var plan = tall()
        let up = try XCTUnwrap(plan.spot(for: "bed_bear", nearX: 3, z: -8, catalog, level: 1)); plan.items = [up]
        var down = up; down.id = 2; down.level = nil; down.kind = "chest"; down.x += 2; down.z += 2
        plan.items.append(down)
        XCTAssertEqual(plan.problems(catalog).filter { $0.code == .overlap }.count, 0)
        plan.items[1].level = 1
        XCTAssertEqual(plan.problems(catalog).filter { $0.code == .overlap }.count, 1)
        // Una casa sin altillo no admite piezas arriba.
        var flat = HomePlan(cols: 9, rows: 9); flat.shell = "mistwood"; flat.items = [HomeItem(id: 1, kind: "chest", x: 0, z: -4, level: 1)]
        XCTAssertEqual(flat.problems(catalog).first?.code, .outside)
    }

    /// Arrimado a un muro, el mueble lo toca; en medio de la sala no se mueve.
    func testNewFurnitureComesInFacingYou() throws {
        let catalog = try cozy().catalog.home; var plan = HomePlan(cols: 13, rows: 11); plan.shell = HomeShell.house(of: "dewmeadow")
        for kind in ["dresser", "bed_bear", "sofa_cloud", "bookcase", "coffee_table", "chest", "bench"] {
            for level in 0...1 { XCTAssertEqual(try XCTUnwrap(plan.spot(for: kind, nearX: 0, z: -2, catalog, level: level)).turn, 3, "\(kind) \(level)") }
        }
    }

    func testFurnitureSnugsAgainstTheWall() throws {
        let catalog = try cozy().catalog.home, info = try XCTUnwrap(catalog.item("dresser")), plan = tall(), shell = try XCTUnwrap(plan.painted)
        var snug = 0
        for x in shell.box.x..<(shell.box.x + shell.box.w) { for z in shell.box.z..<(shell.box.z + 6) {
            let item = HomeItem(id: 1, kind: "dresser", x: x, z: z)
            guard shell.holds(plan.rect(item, info)) else { continue }
            let by = plan.nudge(item, info); XCTAssertEqual(by.x, 0, accuracy: 1e-9); XCTAssertLessThan(abs(by.z), 0.3)
            if by.z < 0 { snug += 1 }
        } }
        XCTAssertGreaterThan(snug, 4)
        let middle = HomeItem(id: 1, kind: "dresser", x: 6, z: -12)
        XCTAssertTrue(plan.nudge(middle, info).x == 0 && plan.nudge(middle, info).z == 0)
    }

    /// Cada pieza de vistas rectas cabe pegada a los muros de las dos plantas, de espaldas a ellos y sin dejar hueco.
    func testEveryStraightPieceSitsAgainstEveryWall() throws {
        let catalog = try cozy().catalog.home
        let kinds = ["armchair", "basin", "bed_bear", "bed_cloud", "bed_nest", "bench", "bookcase", "bookcase_low", "chair", "chest", "coffee_table", "counter", "desk", "dresser", "egg_chair", "fireplace", "fridge", "nightstand", "rocker", "sink", "sofa_cloud", "stove", "table_long", "toilet", "tub_sunflower", "wardrobe", "washer"]
        for (cols, rows) in [(9, 9), (13, 11), (19, 17)] { for kind in kinds {
            guard let info = catalog.item(kind) else { XCTFail(kind); continue }
            for level in 0...1 { for turn in [0, 3] {
                var plan = tall(cols, rows); let shell = try XCTUnwrap(plan.painted), box = shell.box(level), w = turn % 2 == 0 ? info.w : info.d, d = turn % 2 == 0 ? info.d : info.w
                var fits = 0
                look: for x in box.x...max(box.x, box.x + box.w - w) { for z in box.z...max(box.z, box.z + box.d - d) {
                    let item = HomeItem(id: 1, kind: kind, x: x, z: z, turn: turn, level: level == 0 ? nil : level), by = plan.nudge(item, info)
                    guard by.x != 0 || by.z != 0, shell.holds(plan.rect(item, info), level) else { continue }
                    XCTAssertTrue(plan.backs(item, info).contains(turn), "\(kind) \(turn)")
                    plan.items = [item]; if !plan.problems(catalog).contains(where: { ![.unreachable, .missing].contains($0.code) }) { fits += 1; break look }
                } }
                XCTAssertGreaterThan(fits, 0, "\(cols) \(kind) planta \(level) giro \(turn)")
            } }
        } }
    }

    /// Empujada más allá de cualquiera de los dos muros, en las dos plantas, la pieza se queda pegada y de espaldas; girada a mano, no se da la vuelta.
    func testAPiecePushedIntoAWallStaysAgainstIt() throws {
        let catalog = try cozy().catalog.home, plan = tall(13, 11), shell = try XCTUnwrap(plan.painted)
        for kind in ["armchair", "bed_cloud", "bookcase", "table_long", "fireplace", "tub_sunflower", "bench"] { let info = try XCTUnwrap(catalog.item(kind))
            for level in 0...1 { let line = shell.floors[level], box = shell.box(level), mid = (x: line.reduce(0) { $0 + $1.x } / Double(line.count), z: line.reduce(0) { $0 + $1.z } / Double(line.count))
                for (turn, x, z) in [(0, Int(mid.x / 0.3), box.z - 1), (3, box.x + box.w - 1, Int(mid.z / 0.3))] { for start in 0..<4 {
                    let item = HomeItem(id: 1, kind: kind, x: x, z: z, turn: start, level: level == 0 ? nil : level), next = plan.leaned(item, info)
                    XCTAssertTrue(shell.holds(plan.rect(next, info), level), "\(kind) \(level)"); // En un rincón vale cualquiera de los dos muros, y no cambia si ya le daba la espalda a uno.
                    let backs = plan.backs(next, info); XCTAssertTrue(backs.contains(turn) && (next.turn == turn || start == next.turn && backs.contains(start)), "\(kind) planta \(level) desde \(start): \(next.turn) \(backs)")
                    XCTAssertEqual(plan.leaned(item, info, own: true).turn, start)
                } }
            }
        }
    }

    /// Junto a un muro se sabe a cuál darle la espalda; en medio de la sala, a ninguno. Al buscarle hueco conserva hacia dónde miraba.
    func testAPieceKnowsWhichWallIsBehindIt() throws {
        let catalog = try cozy().catalog.home, info = try XCTUnwrap(catalog.item("chest")), plan = tall(13, 11), shell = try XCTUnwrap(plan.painted)
        var seen: Set<Int> = []
        for x in shell.box.x..<(shell.box.x + shell.box.w) { for z in shell.box.z..<(shell.box.z + shell.box.d) {
            let item = HomeItem(id: 1, kind: "chest", x: x, z: z, turn: 3); if shell.holds(plan.rect(item, info)) { seen.formUnion(plan.backs(item, info)) }
        } }
        XCTAssertEqual(seen, [0, 3])
        for turn in 0..<4 { XCTAssertEqual(plan.spot(for: "chest", nearX: 0, z: -2, catalog, turn: turn)?.turn, turn) }
        let middle = try XCTUnwrap(plan.spot(for: "chest", nearX: shell.floor.reduce(0) { $0 + $1.x } / Double(shell.floor.count), z: shell.floor.reduce(0) { $0 + $1.z } / Double(shell.floor.count), catalog))
        XCTAssertEqual(plan.backs(middle, info), [])
    }

    /// Quien ya vivía en la lámina anterior de Dewmeadow se muda con todo; lo que no quepa queda en el baúl.
    func testAnOldDewmeadowHomeMovesToTheTwoFloors() throws {
        let engine = try cozy(), catalog = engine.catalog.home
        var game = try CozyTests.Calm(biome: "dewmeadow"); try game.settle()
        var old = game.save.home.dwelling!
        old.plan.shell = "dewmeadow.v5"; old.plan.items = []
        for kind in ["bed_bear", "dresser", "rug_small", "sofa_cloud", "coffee_table", "frame_face", "chest"] { if let item = old.plan.spot(for: kind, nearX: 0, z: -2, catalog) { old.plan.items.append(item) } }
        XCTAssertGreaterThan(old.plan.items.count, 4)
        let had = (old.plan.items.map(\.kind) + old.stock.flatMap { Array(repeating: $0.key, count: $0.value) }).sorted()
        game.save.home.dwelling = old; game.wait(60)
        let home = game.engine.dwelling(of: game.save)
        XCTAssertEqual(home.plan.shell, "dewmeadow.v6")
        XCTAssertEqual((home.plan.items.map(\.kind) + home.stock.flatMap { Array(repeating: $0.key, count: $0.value) }).sorted(), had)
        XCTAssertGreaterThanOrEqual(home.plan.items.count, old.plan.items.count - 1)
        XCTAssertEqual(home.plan.problems(catalog).filter { ![.unreachable, .missing].contains($0.code) }.map(\.code), [])
    }
}
