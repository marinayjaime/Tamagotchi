import XCTest
@testable import GameCore

final class CozyTests: XCTestCase {
    struct Calm {
        let engine: GameEngine
        var save: GameSave
        var now: Date
        let tz = madrid
        init(seed: UInt64 = 7, biome: String = "mistwood", at: Date = baseDate) throws {
            engine = try GameEngine.calmly(allowsDebugCommands: true)
            now = at
            save = engine.newGame(now: now, seed: seed, timeZoneID: madrid.identifier)
            try run(.createEgg(lineage: .brumal, name: "Miga", pronouns: "", caretakerName: "", careMode: .serene, bedtimeMinutes: 22 * 60, wakeMinutes: 450, biome: biome))
            wait(1)
        }
        @discardableResult mutating func run(_ command: GameCommand) throws -> [GameEvent] { try engine.perform(GameAction(id: UUID(), at: now, command: command), on: &save, timeZone: tz).get() }
        @discardableResult mutating func `do`(_ command: CozyCommand) throws -> [GameEvent] { try run(.cozy(command)) }
        @discardableResult mutating func wait(_ seconds: Double) -> [GameEvent] { now += seconds; return engine.reconcile(&save, to: now, timeZone: tz) }
        var report: CozyReport { engine.cozyReport(of: save, at: now, timeZone: tz)! }
        /// La llegada entera, hecha a mano.
        mutating func settle() throws {
            try `do`(.intro(.welcome)); try `do`(.intro(.farm)); try `do`(.harvest)
            try `do`(.buy(shop: "general", piece: "pouf"))
            try place("pouf")
        }
        mutating func place(_ kind: String) throws {
            var plan = engine.dwelling(of: save).plan
            plan.items.append(try XCTUnwrap(plan.spot(for: kind, nearX: 0, z: 0, engine.catalog.home)))
            try run(.arrangeHome(plan))
        }
        mutating func seeds(_ n: Int) throws { try run(.debugGrantSeeds(n)) }
    }

    func testShopsAreAlwaysOpen() throws {
        var c = try Calm()
        for _ in 0..<24 { XCTAssertEqual(c.report.shops.first { $0.id == "general" }?.open, true); c.wait(3600) }
        try c.settle()
        // No hay horario: a cualquier hora se entra en todas.
        for _ in 0..<24 { c.wait(3600); XCTAssertTrue(c.report.shops.allSatisfy(\.open)) }
    }

    func testRulesAndStoryAreValid() throws {
        let (rules, book) = try CozyRules.load()
        XCTAssertEqual(rules.validate(try Balance.load(), try Catalog.load(), book), [])
        XCTAssertEqual(try Catalog.load().home.items.count, 150)
        XCTAssertEqual(rules.farm.plots.filter { $0 == 0 }.count, 4)
        XCTAssertEqual(rules.farm.crops[0].minutes, 120)
        XCTAssertTrue(rules.farm.crops.allSatisfy { $0.minutes == 120 }, "se recoge cada 2 horas")
        XCTAssertEqual(rules.shops.hours, 6)
        // Jaime: 500 semillas cada 2 horas desde el primer cultivo, con las parcelas de salida.
        XCTAssertEqual(rules.farm.crops[0].seeds * rules.farm.plots.filter { $0 == 0 }.count, 500)
        XCTAssertTrue(rules.farm.crops.allSatisfy { $0.minutes == 120 })
        XCTAssertEqual(rules.farm.baskets.map(\.harvests), [1], "las cosechas no se acumulan")
    }

    /// Llega a una casa sin nada y todo lo de la llegada pasa haciendo cosas.
    func testArrival() throws {
        var c = try Calm()
        XCTAssertTrue(c.save.pet!.hasHatched)
        XCTAssertEqual(c.save.wallet.seeds, 0)
        XCTAssertTrue(c.engine.dwelling(of: c.save).plan.items.isEmpty)
        XCTAssertTrue(c.engine.dwelling(of: c.save).stock.isEmpty)
        XCTAssertEqual(c.report.intro, "home")
        XCTAssertThrowsError(try c.do(.buy(shop: "general", piece: "pouf")))
        try c.do(.intro(.welcome))
        XCTAssertEqual(c.save.village?.guest?.who, "moka")
        try c.do(.intro(.farm))
        XCTAssertEqual(c.save.wallet.seeds, c.engine.cozy!.economy.start)
        XCTAssertEqual(c.report.farm.ready, 1)
        try c.do(.harvest)
        XCTAssertEqual(c.save.wallet.seeds, c.engine.cozy!.economy.start + 500)
        XCTAssertEqual(c.report.intro, "shop")
        XCTAssertEqual(c.report.shops.first { $0.id == "general" }!.offers.map(\.piece).sorted(), c.engine.cozy!.shop("general")!.first.sorted())
        try c.do(.buy(shop: "general", piece: "pouf"))
        XCTAssertEqual(c.report.intro, "place")
        try c.place("pouf")
        XCTAssertEqual(c.report.intro, "done")
        XCTAssertNil(c.save.village?.guest)
        XCTAssertTrue(c.save.journal.contains { $0.kind == "arrived" })
    }

    func testSkippingArrivalLosesNothing() throws {
        var c = try Calm()
        try c.do(.intro(.done))
        XCTAssertEqual(c.save.wallet.seeds, c.engine.cozy!.economy.start)
        XCTAssertNotNil(c.save.village?.friends["moka"])
        XCTAssertTrue(c.report.shops[0].known)
        XCTAssertEqual(c.report.farm.ready, 1)
    }

    /// Crece con la aplicación cerrada, no se estropea nunca y no se acumula: pase lo que pase, espera una sola cosecha.
    func testFarmRunsInRealTime() throws {
        var c = try Calm(); try c.settle()
        XCTAssertEqual(c.report.farm.ready, 0)
        c.wait(119 * 60); XCTAssertEqual(c.report.farm.ready, 0)
        c.wait(61); XCTAssertEqual(c.report.farm.seeds, 500)
        c.wait(2 * 3600); XCTAssertEqual(c.report.farm.seeds, 500)
        c.wait(90 * 86400); XCTAssertEqual(c.report.farm.seeds, 500)
        XCTAssertNil(c.report.farm.next)
        let before = c.save.wallet.seeds
        try c.do(.harvest)
        XCTAssertEqual(c.save.wallet.seeds, before + 500)
        XCTAssertThrowsError(try c.do(.harvest))
        // La siguiente empieza a crecer al recoger.
        c.wait(150 * 60); try c.do(.harvest); c.wait(119 * 60); XCTAssertEqual(c.report.farm.ready, 0)
        c.wait(61); XCTAssertEqual(c.report.farm.ready, 1)
    }

    /// Quien compró una cesta más honda cuando servía de algo recupera lo que pagó, una sola vez.
    func testADeeperBasketIsPaidBack() throws {
        for (basket, back) in [(1, 500), (2, 3100)] {
            var c = try Calm(); try c.settle(); c.save.cozy?.farm.basket = basket; let before = c.save.wallet.seeds
            c.wait(5 * 86400); XCTAssertEqual(c.save.wallet.seeds, before + back); XCTAssertEqual(c.report.farm.seeds, 500)
            c.wait(86400); XCTAssertEqual(c.save.wallet.seeds, before + back)
        }
    }

    func testCropsAndPlots() throws {
        var c = try Calm(); try c.settle(); try c.seeds(20000)
        XCTAssertThrowsError(try c.do(.unlockCrop("lettuce")), "sin conocer el invernadero")
        try c.do(.debugShop("nursery"))
        try c.do(.unlockCrop("lettuce")); try c.do(.plant("lettuce"))
        try c.do(.buyPlot); XCTAssertThrowsError(try c.do(.buyBasket))
        c.wait(86400)
        XCTAssertEqual(c.report.farm.seeds, 130 * 5)
        try c.do(.buyPlot)
        XCTAssertEqual(c.report.farm.ready, 0, "la parcela nueva no multiplica lo que ya esperaba")
        XCTAssertThrowsError(try c.do(.buyPlot))
    }

    /// Ni recargar ni mover el reloj cambian lo que hay a la venta.
    func testStockCannotBeForced() throws {
        var c = try Calm(); try c.settle()
        for id in ["cafe", "nursery", "workshop", "bazaar"] { try c.do(.debugShop(id)) }
        var kinds: Set<String> = []
        for _ in 0..<30 {
            c.wait(86400)
            let copy = c.save
            let first = c.report.shops.map { $0.offers.map(\.piece) }
            // Otra carga de la misma partida, y el reloj hacia atrás.
            var again = copy
            _ = c.engine.reconcile(&again, to: c.now.addingTimeInterval(-3 * 86400), timeZone: c.tz)
            _ = c.engine.reconcile(&again, to: c.now, timeZone: c.tz)
            XCTAssertEqual(again.cozy?.shops, copy.cozy?.shops)
            for shop in c.report.shops {
                XCTAssertEqual(shop.offers.count, 5, shop.id)
                XCTAssertEqual(Set(shop.offers.map(\.piece)).count, 5)
                XCTAssertEqual(shop.offers.filter(\.star).count, 1)
                let star = shop.offers.first(where: \.star)!
                XCTAssertTrue(shop.offers.allSatisfy { $0.star || $0.price < star.price }, "la estrella es la mejor del día")
                XCTAssertTrue(shop.offers.allSatisfy { $0.left <= 6 * 3600 && $0.left == shop.renew }, "todo cambia a la vez, cada 6 horas")
            }
            kinds.formUnion(first.flatMap { $0 })
        }
        print("piezas distintas a la venta en 30 días:", kinds.count)
        XCTAssertGreaterThan(kinds.count, 90)
        // Lo mismo se decide tanto si se mira cada día como si se vuelve al cabo de una semana.
        XCTAssertGreaterThan(c.report.shops[0].renew, 0)
    }

    /// Las cinco piezas cambian a las 5, 11, 17 y 23, y en medio no se mueven.
    func testShopsChangeEverySixHours() throws {
        var c = try Calm(); try c.settle(); c.wait(86400)
        func shelf() -> [String] { c.report.shops[0].offers.map(\.piece) }
        for _ in 0..<8 {
            c.wait(c.report.shops[0].renew + 1)
            let hour = GameEngine.localMinutes(c.now, c.tz) / 60
            XCTAssertTrue([5, 11, 17, 23].contains { abs(hour - $0) < 0.05 }, "\(hour)")
            let now = shelf(), renew = c.report.shops[0].renew
            XCTAssertEqual(renew, 6 * 3600, accuracy: 5)
            c.wait(renew - 60); XCTAssertEqual(shelf(), now)
            c.wait(61); XCTAssertNotEqual(shelf(), now)
        }
    }

    /// Una partida de cuando se cambiaba una vez al día se repone una vez al abrirla y sigue con el ritmo nuevo.
    func testDailyStockMovesToTurns() throws {
        var c = try Calm(); try c.settle(); c.wait(86400)
        let day = try XCTUnwrap(c.save.cozy?.shops["general"]?.day) / 4
        c.save.cozy!.shops["general"]!.day = day
        for id in c.save.cozy!.shown.keys { c.save.cozy!.shown[id] = day - 3 }
        c.wait(60)
        XCTAssertEqual(c.report.shops[0].offers.count, 5); XCTAssertLessThanOrEqual(c.report.shops[0].renew, 6 * 3600)
        let shelf = c.report.shops[0].offers.map(\.piece); c.wait(60)
        XCTAssertEqual(c.report.shops[0].offers.map(\.piece), shelf)
    }

    /// Una partida guardada cuando las tiendas tenían hasta siete piezas se pone al día al abrirla, y una sola vez.
    func testOldStockTurnsIntoFourAndAStar() throws {
        var c = try Calm(); try c.settle(); c.wait(86400)
        var old = c.save, day = try XCTUnwrap(old.cozy?.shops["general"]?.day)
        old.cozy!.shops["general"]!.offers = ["pouf", "plush", "sofa_cloud", "bed_bear", "rug_small", "lamp_table", "table_round"].map { .init(piece: $0, price: 100, until: c.now.addingTimeInterval(9999), sold: $0 == "pouf") }
        old = try JSONDecoder().decode(GameSave.self, from: JSONEncoder().encode(old))
        _ = c.engine.reconcile(&old, to: c.now.addingTimeInterval(60), timeZone: c.tz)
        let shop = try XCTUnwrap(old.cozy?.shops["general"])
        XCTAssertEqual(shop.offers.count, 5); XCTAssertEqual(shop.offers.filter { $0.star == true }.count, 1); XCTAssertEqual(shop.day, day)
        day = shop.day; let again = shop
        _ = c.engine.reconcile(&old, to: c.now.addingTimeInterval(120), timeZone: c.tz)
        XCTAssertEqual(old.cozy?.shops["general"], again)
    }

    func testSoldStaysSoldAndOrdersArrive() throws {
        var c = try Calm(); try c.settle(); try c.seeds(30000)
        let offer = try XCTUnwrap(c.report.shops[0].offers.first { !$0.sold })
        try c.do(.buy(shop: "general", piece: offer.piece))
        XCTAssertTrue(c.report.shops[0].offers.first { $0.piece == offer.piece }!.sold)
        XCTAssertThrowsError(try c.do(.buy(shop: "general", piece: offer.piece)))
        // Encargar lo ya visto: más caro, llega en un paquete.
        try c.do(.enter("shop.general"))
        let before = c.save.wallet.seeds
        try c.do(.order(shop: "general", piece: offer.piece))
        XCTAssertLessThanOrEqual(c.save.wallet.seeds, before - Int(Double(offer.price) * 1.25))
        XCTAssertThrowsError(try c.do(.order(shop: "general", piece: "bed_bear")))
        XCTAssertThrowsError(try c.do(.order(shop: "general", piece: "telescope")))
        c.wait(5 * 86400)
        let parcel = try XCTUnwrap(c.save.village?.parcels.first { $0.gift.what == offer.piece })
        try c.run(.openParcel(parcel.id))
        XCTAssertEqual(c.engine.dwelling(of: c.save).owned(offer.piece), 2)
        XCTAssertThrowsError(try c.run(.buyFurniture("sofa_cloud")), "las piezas solo se compran en su tienda")
        // Vender devuelve la mitad.
        let had = c.save.wallet.seeds
        try c.run(.sellFurniture(offer.piece))
        XCTAssertEqual(c.save.wallet.seeds, had + c.engine.catalog.home.item(offer.piece)!.price / 2)
    }

    /// Se abra cuando se abra, a la misma hora está en lo mismo; más tarde, en otra cosa. Y mirar no lo cambia.
    func testItsDayFollowsTheClock() throws {
        var a = try Calm(), b = try Calm(); try a.settle(); try b.settle()
        XCTAssertEqual(a.now, b.now)
        var kinds = Set<String>(), same = 0, checks = 0, tea = [0, 0], lengths: [Double] = []
        for i in 0..<(6 * 24 * 12) {
            a.wait(300)
            guard i % 12 == 11 else { continue }
            b.wait(3600)
            let one = a.save.pet!.life?.doing, two = b.save.pet!.life?.doing
            checks += 1; if one?.id == two?.id { same += 1 }
            if a.save.pet!.sleep.isAsleep { XCTAssertNil(one); continue }
            if a.save.cozy?.away != nil { XCTAssertNil(one); continue }
            let doing = try XCTUnwrap(one, "despierta, siempre está con algo")
            kinds.insert(doing.id); lengths.append(doing.endsAt.timeIntervalSince(doing.startedAt) / 60)
            let hour = GameEngine.localMinutes(a.now, a.tz) / 60
            if doing.id == "tea" { tea[(7..<10).contains(hour) || (16..<19).contains(hour) ? 0 : 1] += 1 }
        }
        XCTAssertEqual(same, checks, "abrir cada cinco minutos o cada hora enseña lo mismo")
        XCTAssertGreaterThan(kinds.count, 7, "\(kinds)")
        XCTAssertGreaterThanOrEqual(lengths.min()!, 28); XCTAssertLessThanOrEqual(lengths.max()!, 55)
    }

    /// A los vecinos se les encuentra en cosas distintas según la hora y su carácter, y siempre en lo mismo dentro del mismo rato.
    func testNeighboursHaveTheirOwnRoutines() throws {
        var c = try Calm(); try c.settle()
        let folk = c.engine.balance.village.neighbours.map(\.id), start = c.now, poses = c.engine.cozy!.folk.poses
        for place in ["home", "shop", "plaza", "forest", "beach", "visit"] { for who in folk + ["yo"] {
            var acts: [String: Int] = [:], last: Vignette?, changes = 0
            for i in 0..<(7 * 24 * 12) {
                let t = start.addingTimeInterval(Double(i) * 300), hour = GameEngine.localMinutes(t, c.tz) / 60
                let one = try XCTUnwrap(c.engine.vignette(of: who, in: place, c.save, at: t, timeZone: c.tz))
                if one.turn == last?.turn { XCTAssertEqual(one, last) } else { changes += 1 }
                // De noche, en casa, quien tiene su ilustración durmiendo duerme.
                if place == "home", hour < 6, let bed = poses[who]?.first(where: { $0.firm == true }) { XCTAssertEqual(one.act, bed.id, who); XCTAssertEqual(one.pose, bed.id, who) }
                if (10..<21).contains(hour) { acts[one.act, default: 0] += 1 }
                last = one
            }
            XCTAssertGreaterThanOrEqual(acts.count, 3, "\(who) \(place) \(acts)")
            XCTAssertGreaterThan(changes, 7 * 24)
        } }
        // Lira toca más que Níspero; Níspero escribe más que Lira.
        func times(_ who: String, _ act: String) -> Int { (0..<2000).filter { c.engine.vignette(of: who, in: "home", c.save, at: start.addingTimeInterval(Double($0) * 2700), timeZone: c.tz)?.act == act }.count }
        XCTAssertGreaterThan(times("lira", "music"), times("nispero", "music") * 3 / 2)
        XCTAssertGreaterThan(times("nispero", "write"), times("copo", "write") * 3 / 2)
    }

    /// Las 64 ilustraciones de los vecinos se llegan a ver, a su hora y en su sitio, y ninguna se dobla detrás de un mostrador.
    func testEveryPoseIsFound() throws {
        var c = try Calm(); try c.settle(); let poses = c.engine.cozy!.folk.poses, folk = c.engine.balance.village.neighbours.map(\.id)
        XCTAssertEqual(folk.reduce(0) { $0 + Set(poses[$1]!.map(\.id)).count }, 64)
        for who in folk {
            var seen = Set<String>(); c.save.cozy!.met = Dictionary(uniqueKeysWithValues: ["home", "shop", "plaza", "forest", "beach"].map { (GameEngine.met(who, $0), CozyState.Met(turn: 0, last: [], times: 9)) })
            for place in ["home", "shop", "plaza", "forest", "beach"] { for i in 0..<900 {
                let one = try XCTUnwrap(c.engine.vignette(of: who, in: place, c.save, at: c.now.addingTimeInterval(Double(i) * 2700), timeZone: c.tz)); guard let pose = one.pose else { continue }
                XCTAssertNil(one.hold, "lo que lleva en la mano ya está pintado"); seen.insert(pose)
                if place == "shop" { XCTAssertEqual(poses[who]!.filter { $0.at.contains("shop") }.map(\.id), [pose], "\(who): en la tienda, solo de pie") }
            } }
            XCTAssertEqual(seen, Set(poses[who]!.map(\.id)), who)
        }
    }

    /// Entrar y salir no cambia nada; volver más tarde enseña otra cosa. Y quien tiene algo que contar no está dormido.
    func testVisitsRememberWhatWasSeen() throws {
        var c = try Calm(); try c.settle(); c.save.village!.friends["moka"] = Friend(metAt: c.now); var other = 0, turns = 0, before: Vignette?
        for _ in 0..<60 {
            c.engine.glimpse("moka", in: "home", awake: true, &c.save, at: c.now, timeZone: c.tz)
            let one = try XCTUnwrap(c.engine.vignette(of: "moka", in: "home", c.save, at: c.now, timeZone: c.tz, awake: true)); XCTAssertNotEqual(one.act, "doze")
            for _ in 0..<3 { c.engine.glimpse("moka", in: "home", awake: true, &c.save, at: c.now, timeZone: c.tz); XCTAssertEqual(c.engine.vignette(of: "moka", in: "home", c.save, at: c.now, timeZone: c.tz, awake: true), one) }
            // De madrugada apenas hay qué hacer: ahí sí se repite.
            if let before, before.turn != one.turn, (8..<22).contains(GameEngine.localMinutes(c.now, c.tz) / 60) { turns += 1; if before.act != one.act { other += 1 } }
            before = one; c.wait(3 * 3600 + 700)
        }
        XCTAssertGreaterThan(turns, 25); XCTAssertEqual(other, turns, "cada visita, otra escena")
        XCTAssertLessThanOrEqual(c.save.cozy!.met!["moka@home"]!.last.count, 3)
    }

    /// La criatura come, juega y se baña por su cuenta, a sus horas, y en la escena sale con su ilustración.
    func testItsOwnPosesComeWithItsDay() throws {
        var c = try Calm(); try c.settle(); var seen: [String: Int] = [:]
        let list = c.engine.balance.life.activities, pose = Dictionary(uniqueKeysWithValues: list.compactMap { one in one.pose.map { (one.id, $0) } })
        XCTAssertEqual(Set(pose.values), ["eat", "play", "bath"])
        for _ in 0..<(8 * 96) { c.wait(900); if let id = c.save.pet!.life?.doing?.id, let one = pose[id] { seen[one, default: 0] += 1 } }
        XCTAssertEqual(Set(seen.keys), ["eat", "play", "bath"], "\(seen)")
    }

    /// Las cinco tiendas y las dieciséis casas tienen su lámina, con los sitios fijos de cada cual.
    func testRoomsHaveFixedPlaces() throws {
        var c = try Calm(); try c.settle()
        for id in ["cafe", "nursery", "workshop", "bazaar"] { try c.do(.debugShop(id)) }
        let engine = c.engine, home = engine.catalog.home, neighbours = engine.balance.village.neighbours.map(\.id)
        XCTAssertEqual(Set(engine.rooms.keys), Set(engine.cozy!.shops.list.map { "shop." + $0.id } + neighbours.map { "home." + $0 }))
        XCTAssertNil(engine.room("home.lira", of: c.save), "no se entra en casa de quien no se conoce")
        for who in neighbours { c.save.village!.friends[who] = Friend(metAt: c.now) }
        for place in engine.rooms.keys.sorted() {
            let (_, room) = try XCTUnwrap(engine.room(place, of: c.save)), space = HomeSpace(room, home)
            XCTAssertGreaterThan(room.inside(room.visitor[0], room.visitor[1]), 0, place)
            XCTAssertGreaterThan(room.inside(room.host[0], room.host[1]), -0.3, place)
            XCTAssertEqual([space.anchors["visitor"]!.x, space.anchors["visitor"]!.z], room.visitor, place)
            // Quien vive en una casa tiene tres sitios; quien atiende una tienda, el suyo.
            XCTAssertEqual(space.anchors.keys.filter { $0.hasPrefix("host") }.count, place.hasPrefix("home.") ? 3 : 1, place)
            for at in room.posts?.dropFirst() ?? [] { XCTAssertGreaterThan(room.inside(at[0], at[1]), 0.4, place) }
            for ware in room.wares ?? [] { XCTAssertGreaterThan(room.inside(ware.x, ware.z), 0.2, place) }
        }
    }

    /// Lo que se vende ocupa siempre su hueco durante el día: al venderse algo, lo demás no se mueve.
    func testWaresKeepTheirPlace() throws {
        var c = try Calm(); try c.settle()
        for id in ["cafe", "nursery", "workshop", "bazaar"] { try c.do(.debugShop(id)) }
        for _ in 0..<30 {
            for shop in c.report.shops {
                let wares = try XCTUnwrap(c.engine.room("shop." + shop.id, of: c.save)?.room.wares)
                XCTAssertEqual(wares.map(\.kind).sorted(), shop.offers.filter { !$0.sold }.map(\.piece).sorted(), shop.id)
                XCTAssertEqual(Set(wares.map { [$0.x, $0.z] }).count, wares.count, shop.id)
                XCTAssertEqual(wares.filter(\.star).map(\.id), wares.filter { $0.x == c.engine.rooms["shop." + shop.id]!.slots[0][0] && $0.z == c.engine.rooms["shop." + shop.id]!.slots[0][1] }.map(\.id))
            }
            c.wait(86400)
        }
        let before = try XCTUnwrap(c.engine.room("shop.general", of: c.save)?.room.wares), one = before[2]
        try c.seeds(9000); try c.do(.buy(shop: "general", piece: one.kind))
        XCTAssertEqual(try XCTUnwrap(c.engine.room("shop.general", of: c.save)?.room.wares), before.filter { $0.id != one.id })
    }

    /// Meses sin entrar no hacen daño a nadie ni entierran a quien vuelve en cartas.
    func testAbsenceHasNoCost() throws {
        var c = try Calm(); try c.settle()
        let seeds = c.save.wallet.seeds
        c.wait(200 * 86400)
        XCTAssertEqual(c.save.pet!.status, .active)
        XCTAssertNil(c.save.pet!.vital?.graveSince)
        XCTAssertNil(c.save.pet!.clinic)
        XCTAssertEqual(c.save.pet!.needs, GameEngine.calm)
        XCTAssertGreaterThanOrEqual(c.save.wallet.seeds, seeds)
        XCTAssertLessThanOrEqual(c.report.scenes.count + c.report.letters.count, 60)
        XCTAssertLessThanOrEqual(c.report.wild.count, 8)
        XCTAssertGreaterThan(c.save.pet!.stage, .juvenile)
        XCTAssertTrue(c.save.home.messes?.isEmpty ?? true)
        XCTAssertTrue(["radiant", "happy"].contains(c.engine.snapshot(of: c.save, at: c.now, timeZone: c.tz)!.mood.rawValue) || c.save.pet!.sleep.isAsleep)
    }

    /// Noventa días entrando tres veces al día y mirando todo: la historia llega entera, a su ritmo y sin atascarse.
    func testNinetyDaysOfStory() throws {
        var c = try Calm(seed: 11); try c.settle()
        var days: [Int: [String]] = [:], away: Set<String> = [], guests = 0, asleep = 0, acts: Set<String> = []
        for day in 0..<100 {
            for step in 0..<48 {
                let events = c.wait(1800)
                for event in events {
                    if case let .cozy("left", data) = event { away.insert(data["place"]!) }
                    if case .guestArrived = event { guests += 1 }
                    if case let .activityDone(id, _, _) = event { acts.insert(id) }
                }
                guard [2, 10, 20].contains(step) else { if c.save.pet!.sleep.isAsleep { asleep += 1 }; continue }
                if c.report.farm.ready > 0 { try c.do(.harvest) }
                for one in c.report.wild { try c.do(.pick(one.id)) }
                for one in c.save.village?.parcels ?? [] { try c.run(.openParcel(one.id)) }
                for letter in c.report.letters where !letter.read { try c.do(.story(letter.id)); days[day, default: []].append("✉ " + letter.id) }
                for scene in c.report.scenes { try c.do(.story(scene.id)); days[day, default: []].append(scene.id) }
                for shop in c.report.shops where shop.known { try c.do(.enter("shop." + shop.id)); if !c.report.chatted.contains(shop.keeper), c.save.village?.friends[shop.keeper] != nil { try c.do(.chat(shop.keeper)) } }
                if let guest = c.save.village?.guest?.who, !c.report.chatted.contains(guest) { try c.do(.chat(guest)) }
                if let job = c.report.errand, job.have >= job.need { try c.do(.claimErrand) }
            }
        }
        for (day, list) in days.sorted(by: { $0.key < $1.key }) { print("día", day, list.joined(separator: " · ")) }
        print("salidas:", away.sorted(), "visitas:", guests, "actividades:", acts.sorted())
        XCTAssertTrue(days.values.allSatisfy { $0.count <= 5 })
        for id in ["cena", "zafiro_verdad", "lira_final", "llave"] { XCTAssertNotNil(c.save.cozy?.stories[id], id) }
        XCTAssertEqual(c.report.shops.filter(\.known).count, 5)
        XCTAssertEqual(c.report.biomes.count, 8)
        XCTAssertGreaterThan(away.count, 5)
        XCTAssertGreaterThan(guests, 30)
        XCTAssertGreaterThan(acts.count, 6)
    }

    func testWorksAndExpansionTakeTimeNotEffort() throws {
        var c = try Calm(); try c.settle(); try c.seeds(22000)
        XCTAssertThrowsError(try c.run(.growHome))
        try c.do(.debugShop("workshop"))
        try c.do(.work("scarecrow"))
        XCTAssertThrowsError(try c.do(.work("well")), "una obra cada vez")
        c.wait(5 * hour)
        XCTAssertEqual(c.report.works.first { $0.id == "scarecrow" }?.state, "done")
        try c.run(.growHome)
        c.wait(9 * hour)
        XCTAssertEqual(c.engine.dwelling(of: c.save).plan.cols, 11)
        try c.run(.buyFurniture("floor.checks"))
        XCTAssertEqual(c.save.wallet.seeds >= 0, true)
    }

    func testGardenPieces() throws {
        var c = try Calm(); try c.settle(); try c.seeds(5000)
        try c.do(.debugShop("nursery"))
        let piece = try XCTUnwrap(c.report.shops.first { $0.id == "nursery" }!.offers.first { c.engine.catalog.home.item($0.piece)?.outdoor == true })
        try c.do(.buy(shop: "nursery", piece: piece.piece))
        try c.do(.putOut(spot: 2, piece: piece.piece))
        XCTAssertEqual(c.report.garden, ["2": piece.piece])
        XCTAssertThrowsError(try c.do(.putOut(spot: 3, piece: piece.piece)))
        try c.do(.putOut(spot: 2, piece: nil))
        XCTAssertEqual(c.engine.dwelling(of: c.save).stock[piece.piece], 1)
        XCTAssertThrowsError(try c.do(.putOut(spot: 99, piece: nil)))
    }

    func testNewFurnitureGivesNewThingsToDo() throws {
        var c = try Calm(); try c.settle()
        let bare = c.engine.dwelling(of: c.save).roles
        XCTAssertFalse(bare.contains("bed"))
        try c.seeds(9000)
        for (kind, shop) in [("bed_bear", "general"), ("egg_chair", "general")] { try c.do(.buy(shop: shop, piece: kind)); try c.place(kind) }
        XCTAssertTrue(c.engine.dwelling(of: c.save).roles.contains("bed"))
        c.wait(4 * 86400)
        XCTAssertTrue(c.save.journal.contains { $0.kind == "firstUse" })
        XCTAssertTrue(c.save.cozy!.used.contains { $0 != "pouf" })
    }

    /// Una partida de la versión anterior entra entera: criatura, casa, amistades, hallazgos y diario.
    func testOldGameIsAdopted() throws {
        for (seed, days) in [(UInt64(3), 0.05), (4, 3.0), (5, 25.0)] {
            var h = try Harness(seed: seed, life: true, village: true)
            h.hatch()
            for _ in 0..<Int(days * 4) { for need in NeedKind.allCases { try h.run(.debugSetNeed(need, 90)) }; h.advance(6 * hour); if h.save.pet!.sleep.isAsleep { continue }; _ = h.attempt(.checkIn) }
            try h.run(.debugGrantSeeds(100))
            let old = h.save, engine = try GameEngine.calmly()
            var new = try JSONDecoder().decode(GameSave.self, from: JSONEncoder().encode(old))
            XCTAssertNil(new.cozy)
            // Con el reloj del móvil atrasado también se adapta.
            var early = new
            _ = engine.reconcile(&early, to: h.now.addingTimeInterval(-5 * hour), timeZone: madrid)
            XCTAssertEqual(early.cozy?.intro, .done); XCTAssertEqual(early.lastSimulatedAt, new.lastSimulatedAt)
            _ = engine.reconcile(&new, to: h.now, timeZone: madrid)
            XCTAssertEqual(new.cozy?.intro, .done)
            XCTAssertEqual(new.pet?.id, old.pet?.id); XCTAssertEqual(new.pet?.name, old.pet?.name); XCTAssertEqual(new.pet?.stage, old.pet?.stage); XCTAssertEqual(new.pet?.genome, old.pet?.genome)
            let mine = engine.dwelling(of: new).plan, before = h.engine.dwelling(of: old).plan
            XCTAssertEqual(mine.items, before.items); XCTAssertEqual(mine.across, before.across); XCTAssertEqual(mine.along, before.along); XCTAssertEqual(mine.cols, before.cols)
            // Los suelos con los que venía siguen siendo suyos.
            XCTAssertTrue(GameEngine.coversUsed(before, engine.catalog.home).allSatisfy { (new.home.dwelling?.styles ?? []).contains($0) || new.home.dwelling?.level == 3 })
            XCTAssertGreaterThanOrEqual(new.wallet.seeds, old.wallet.seeds)
            XCTAssertEqual(new.village?.friends.keys.sorted(), old.village?.friends.keys.sorted())
            XCTAssertEqual(new.finds?.got.count, old.finds?.got.count)
            XCTAssertGreaterThanOrEqual(new.journal.count, old.journal.count)
            XCTAssertEqual(SaveValidator.problems(in: new, catalog: engine.catalog), [])
            let report = engine.cozyReport(of: new, at: h.now, timeZone: madrid)!
            XCTAssertTrue(report.shops.allSatisfy(\.known))
            // Y sigue viviendo un mes sin problemas.
            _ = engine.reconcile(&new, to: h.now.addingTimeInterval(30 * 86400), timeZone: madrid)
            XCTAssertEqual(new.pet?.status, .active)
            var plan = engine.dwelling(of: new).plan
            XCTAssertEqual(plan.problems(engine.catalog.home), [])
            if !plan.items.isEmpty { plan.items.removeLast(); XCTAssertNoThrow(try engine.perform(GameAction(id: UUID(), at: new.lastSimulatedAt, command: .arrangeHome(plan)), on: &new, timeZone: madrid).get()) }
        }
    }

    func testErrandPays() throws {
        var c = try Calm(); try c.settle(); try c.do(.debugShop("cafe"))
        for _ in 0..<40 where c.report.errand == nil { c.wait(3 * hour) }
        var job = try XCTUnwrap(c.report.errand)
        XCTAssertThrowsError(try c.do(.claimErrand))
        for _ in 0..<60 where job.have < job.need {
            switch job.kind {
            case "visit": try c.do(.enter(job.what))
            case "gather": for one in c.report.wild { try c.do(.pick(one.id)) }; c.wait(3 * hour)
            default: try c.do(.dropErrand); c.wait(12 * hour)
            }
            job = c.report.errand ?? job
        }
        let before = c.save.wallet.seeds
        try c.do(.claimErrand)
        XCTAssertGreaterThan(c.save.wallet.seeds, before)
        XCTAssertNil(c.report.errand)
    }

    func testSaveRoundTrips() throws {
        var c = try Calm(); try c.settle(); c.wait(3 * 86400)
        let data = try JSONEncoder().encode(c.save)
        XCTAssertEqual(try JSONDecoder().decode(GameSave.self, from: data).cozy, c.save.cozy)
        XCTAssertEqual(SaveValidator.problems(in: c.save, catalog: c.engine.catalog), [])
    }
}
