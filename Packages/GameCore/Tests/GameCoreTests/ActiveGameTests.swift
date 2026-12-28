import XCTest
@testable import GameCore

/// Pesca, coro, cocina y cuidado con el dedo.
final class ActiveGameTests: XCTestCase {
    private func child() throws -> Harness {
        var h = try Harness()
        h.hatch()
        h.save.pet?.stage = .child
        h.save.pet?.developmentSeconds = h.engine.balance.stageThreshold(.child)!
        h.save.pet?.life = LifeState(rng: SeededRNG(seed: 1))
        h.save.yard = YardState()
        return h
    }
    private var rules: Balance.ActiveRules { try! Balance.load().active }

    private func fishing(_ seed: UInt64, known: [String: Double] = [:]) -> FishingGame {
        FishingGame(seed: seed, rules: rules.fishing, season: .spring, sky: .sunny, night: false, known: known)
    }

    /// Juega como alguien atento: lanza cerca de un pez, espera al tirón y afloja cuando tira.
    private func fishWell(_ game: inout FishingGame, reaction: Double = 0.25) {
        var wait = 0.0, guardCount = 0
        while !game.isFinished, guardCount < 60_000 {
            guardCount += 1
            switch game.phase {
            case .ready:
                if let f = game.fish.filter({ $0.mood == .roam && abs($0.x) < 0.8 && $0.y > 0.3 }).min(by: { $0.id < $1.id }) {
                    _ = game.cast(x: f.x + (f.x > 0 ? -0.24 : 0.24), y: f.y); wait = 0
                }
            case .waiting: wait += 1.0 / 60; if wait > 14 { _ = game.tap() }
            case .bite: wait = max(0, wait); wait += 1.0 / 60; if wait > reaction { _ = game.tap(); wait = 0 }
            case .fight: game.hold(!(game.pulling && game.tension > 0.45) && game.tension < 0.8)
            case .landed: wait = 0
            }
            if game.phase != .bite, game.phase != .waiting { wait = 0 }
            _ = game.step(1.0 / 60)
        }
    }

    func testFishingRewardsPatience() {
        var total = 0
        for seed in 1...12 as ClosedRange<UInt64> {
            var g = fishing(seed)
            fishWell(&g)
            XCTAssertTrue(g.isFinished)
            total += g.caught.count
            XCTAssertLessThan(g.elapsed, 260)
            XCTAssertLessThanOrEqual(Double(g.score), (try! Catalog.load()).miniGame(FishingGame.gameID)!.maxScorePerSecond * g.elapsed + 5)
        }
        let mean = Double(total) / 12
        XCTAssertGreaterThan(mean, 2.5, "jugando bien se pesca")
        XCTAssertLessThan(mean, 12, "y no salen solos")
        print("PESCA media \(mean)")
    }

    func testFishingPunishesHasteAndForce() {
        var g = fishing(3)
        // Encima de un pez: huye.
        let f = g.fish.first { abs($0.x) < 0.9 }!
        XCTAssertTrue(g.cast(x: f.x, y: f.y).contains(.scared))
        XCTAssertEqual(g.cast(x: 0, y: 0.5), [], "con el hilo en el agua no se vuelve a lanzar")
        // Tirar siempre rompe el hilo.
        var snapped = 0, landed = 0
        for seed in 1...10 as ClosedRange<UInt64> {
            var h = fishing(seed)
            for _ in 0..<30_000 where !h.isFinished {
                if h.phase == .ready, let f = h.fish.first(where: { $0.mood == .roam && abs($0.x) < 0.8 && $0.y > 0.3 }) { _ = h.cast(x: f.x + (f.x > 0 ? -0.24 : 0.24), y: f.y) }
                if h.phase == .bite { _ = h.tap() }
                h.hold(true)
                for e in h.step(1.0 / 60) { if e == .snapped { snapped += 1 }; if case .caught = e { landed += 1 } }
            }
        }
        XCTAssertGreaterThan(snapped, landed, "a la fuerza se rompe más de lo que se saca")
    }

    func testFishingIsDeterministic() {
        var a = fishing(9), b = fishing(9)
        fishWell(&a); fishWell(&b)
        XCTAssertEqual(a.caught, b.caught)
        XCTAssertEqual(a.score, b.score)
    }

    func testEverySpeciesHasItsMoment() {
        var seen = Set<String>()
        for season in Season.allCases { for sky in SkyKind.allCases { for night in [true, false] { seen.formUnion(rules.fishing.open(season: season, sky: sky, night: night).map(\.id)) } } }
        XCTAssertEqual(seen, Set(rules.fishing.species.map(\.id)))
        XCTAssertFalse(rules.fishing.open(season: .summer, sky: .sunny, night: false).contains { $0.id == "copo" || $0.id == "luna" })
    }

    private func sing(_ seed: UInt64, wrongEvery: Int = 0, late: Double = 0) -> ChoirGame {
        var g = ChoirGame(seed: seed, rules: rules.choir), clock = 0.0, taps = 0
        for _ in 0..<60_000 where !g.isFinished {
            let before = g.phase
            _ = g.step(1.0 / 60)
            if g.phase != before { clock = 0 }
            if g.phase == .answer {
                clock += 1.0 / 60
                let note = g.phrase[g.done], due = 0.4 + note.time - g.phrase[0].time + late * Double(g.done)
                if clock >= due { taps += 1; _ = g.tap(wrongEvery > 0 && taps % wrongEvery == 0 ? (note.frog + 1) % 5 : note.frog) }
            } else if g.phase == .together, let next = g.coming.first(where: { $0.lead <= 0.02 }) { _ = g.tap(next.frog) }
        }
        return g
    }

    func testChoirGradesSinging() {
        for seed in 1...20 as ClosedRange<UInt64> {
            let good = sing(seed)
            XCTAssertTrue(good.isFinished)
            XCTAssertEqual(good.stars, 3, "semilla \(seed): \(good.quality)")
            let bad = sing(seed, wrongEvery: 3)
            XCTAssertTrue(bad.isFinished, "fallar no deja la canción a medias")
            XCTAssertLessThan(bad.score, good.score)
            XCTAssertLessThanOrEqual(Double(good.score), (try! Catalog.load()).miniGame(ChoirGame.gameID)!.maxScorePerSecond * good.elapsed + 5)
        }
        print("CORO", (1...8 as ClosedRange<UInt64>).map { let g = sing($0); return "\(g.score)/\(Int(g.elapsed))s" })
    }

    func testSongsAreSingableAndDifferent() {
        var all = Set<String>()
        for seed in 0..<300 as Range<UInt64> {
            let bars = ChoirGame.compose(seed)
            XCTAssertEqual(bars.count, 4)
            for bar in bars { for (a, b) in zip(bar, bar.dropFirst()) { XCTAssertLessThan(a.slot, b.slot); XCTAssertLessThanOrEqual(abs(a.frog - b.frog), 4) } }
            XCTAssertTrue(bars.joined().allSatisfy { (0..<5).contains($0.frog) }, "semilla \(seed)")
            all.insert(ChoirGame.melody(seed, beat: 0.6).map { "\($0.frog)@\($0.time)" }.joined())
        }
        XCTAssertGreaterThan(all.count, 280)
    }

    private func cook(_ seed: UInt64, dish: String? = nil, items: [String] = [], level: Int = 0, care: Double) -> CookGame {
        var g = CookGame(seed: seed, rules: rules.cooking, dish: dish, items: items, level: level), angle = 0.0
        for _ in 0..<40_000 where !g.isFinished {
            let dt = 1.0 / 60
            switch g.phase {
            case .chop: if let i = g.cuts[g.item].firstIndex(where: { $0 == nil }) { _ = g.cut(g.marks[g.item][i] + 0.2 * (1 - care)) }
            case .stir: angle += dt * 2 * .pi * (care > 0.5 ? (g.band.low + g.band.high) / 2 : 3.4); g.stir(angle)
            case .heat: g.hold(care > 0.5 ? g.heat < g.zone : g.elapsed.truncatingRemainder(dividingBy: 3) < 1.6)
            case .season: if care > 0.5 ? abs(g.swing) < 0.12 : abs(g.swing) > 0.5 { _ = g.tap() }
            case .done: break
            }
            _ = g.step(dt)
        }
        return g
    }

    func testCookingGradesCare() {
        for seed in 1...10 as ClosedRange<UInt64> {
            let good = cook(seed, items: ["a", "b", "c"], level: 5, care: 1), bad = cook(seed, items: ["a", "b", "c"], level: 5, care: 0)
            XCTAssertTrue(good.isFinished && bad.isFinished)
            XCTAssertEqual(good.stars, 3, "\(good.quality)")
            XCTAssertLessThan(bad.stars, 2, "\(bad.quality)")
            XCTAssertLessThan(bad.score, good.score)
            if seed < 4 { print("COCINA \(good.score) en \(Int(good.elapsed)) s, mal \(bad.score) calidad \(bad.quality)") }
        }
    }

    func testCookingSpendsAndServes() throws {
        var h = try child()
        let engine = h.engine
        h.save.inventory["huerto_zanahoria"] = 2
        let at = h.save.lastSimulatedAt
        XCTAssertNil(engine.startMiniGame(CookGame.gameID, seed: 1, in: h.save, at: at, timeZone: h.tz, pick: "casero_ensalada_huerta"), "sin ingredientes no se empieza")
        XCTAssertNotNil(engine.startMiniGame(CookGame.gameID, seed: 1, in: h.save, at: at, timeZone: h.tz, pick: "casero_crema_zanahoria"))
        let had = h.save.inventory["casero_crema_zanahoria"] ?? 0
        let events = try h.run(.completeMiniGame(gameID: CookGame.gameID, score: 60, durationSeconds: 60, haul: GameHaul(dish: HandDish(food: "casero_crema_zanahoria", stars: 3))))
        XCTAssertEqual(h.save.inventory["huerto_zanahoria"], 0)
        XCTAssertEqual(h.save.inventory["casero_crema_zanahoria"], had + 2, "con tres estrellas sale una ración más")
        XCTAssertTrue(events.contains(.dishMade(food: "casero_crema_zanahoria", stars: 3, amount: 2)))
        let before = h.save
        XCTAssertThrowsError(try h.run(.completeMiniGame(gameID: CookGame.gameID, score: 60, durationSeconds: 60, haul: GameHaul(dish: HandDish(food: "casero_crema_zanahoria", stars: 3)))))
        XCTAssertEqual(h.save.inventory, before.inventory, "sin ingredientes no sale nada")
    }

    func testFishBookKeepsTheBest() throws {
        var h = try child()
        let one = GameHaul(fish: [FishCatch(species: "gota", size: 8), FishCatch(species: "gota", size: 11.5), FishCatch(species: "almendra", size: 20)])
        let events = try h.run(.completeMiniGame(gameID: FishingGame.gameID, score: 20, durationSeconds: 100, haul: one))
        XCTAssertEqual(h.save.fishBook?["gota"]?.count, 2)
        XCTAssertEqual(h.save.fishBook?["gota"]?.best, 11.5)
        XCTAssertEqual(events.filter { if case .fishNoted(_, _, true) = $0 { return true } else { return false } }.count, 2)
        for bad in [GameHaul(fish: [FishCatch(species: "gota", size: 90)]), GameHaul(fish: [FishCatch(species: "ballena", size: 9)]), GameHaul(fish: Array(repeating: FishCatch(species: "gota", size: 8), count: 60))] {
            XCTAssertThrowsError(try h.run(.completeMiniGame(gameID: FishingGame.gameID, score: 20, durationSeconds: 100, haul: bad)))
        }
        XCTAssertThrowsError(try h.run(.completeMiniGame(gameID: ChoirGame.gameID, score: 20, durationSeconds: 100, haul: one)))
    }

    func testSongsAreKeptAndImproved() throws {
        var h = try child()
        func learn(_ seed: UInt64, _ stars: Int) throws { _ = try h.run(.completeMiniGame(gameID: ChoirGame.gameID, score: 40, durationSeconds: 90, haul: GameHaul(song: SongHaul(seed: seed, stars: stars)))) }
        try learn(.max, 1); try learn(.max, 3); try learn(.max, 2)
        XCTAssertEqual(h.save.songs?.count, 1)
        XCTAssertEqual(h.save.songs?.first?.stars, 3)
        try learn(5, 0)
        XCTAssertEqual(h.save.songs?.count, 1, "sin estrellas no se aprende")
        for seed in 10..<30 as Range<UInt64> { try learn(seed, 1) }
        XCTAssertEqual(h.save.songs?.count, rules.choir.songsMax)
        XCTAssertTrue(h.save.songs!.contains { $0.seed == .max }, "la mejor no se olvida")
        XCTAssertEqual(h.engine.activeReport(of: h.save, at: h.save.lastSimulatedAt, timeZone: h.tz)?.songs.first?.seed, String(UInt64.max))
        // Ida y vuelta por el archivo: la semilla no pierde precisión.
        let back = try JSONDecoder().decode(GameSave.self, from: JSONEncoder().encode(h.save))
        XCTAssertEqual(back.songs, h.save.songs)
    }

    func testHandCare() throws {
        for kind in [HandCare.Kind.bath, .teeth] {
            var c = HandCare(kind: kind, rules: kind == .bath ? rules.bath : rules.teeth, grime: 0.8, seed: 4), t = 0.0
            _ = c.rub(0, 1000)
            XCTAssertGreaterThan(c.dirt[0], 0, "un manotazo no limpia")
            while c.phase == .rub, t < 200 { t += 1.0 / 60; c.step(1.0 / 60); _ = c.rub(c.dirt.firstIndex { $0 > 0 }!, 0.05) }
            XCTAssertEqual(c.phase, .rinse)
            while c.phase == .rinse, t < 200 { t += 1.0 / 60; _ = c.rinse([c.foam.firstIndex { $0 > 0 }!], 1.0 / 60) }
            XCTAssertEqual(c.phase, .done)
            XCTAssertGreaterThan(t, 5); XCTAssertLessThan(t, 40)
            print("MANO \(kind.rawValue) \(t)")
        }
        var h = try child()
        var plain = h
        h.save.pet?.needs.hygiene = 40; plain.save.pet?.needs.hygiene = 40
        let events = try h.run(.handCare(.bath))
        _ = try plain.run(.bath(quality: 1))
        XCTAssertTrue(events.contains(.bathed) && events.contains(.handCared(.bath)))
        XCTAssertEqual(h.save.pet!.needs.hygiene, plain.save.pet!.needs.hygiene, accuracy: 0.01, "limpia lo mismo")
        XCTAssertGreaterThan(h.save.pet!.bondXP, plain.save.pet!.bondXP, "y une más")
        _ = try h.run(.handCare(.teeth))
        XCTAssertThrowsError(try h.run(.handCare(.teeth)), "recién cepillados no hace falta")
    }

    func testOldSavesOpen() throws {
        let h = try child()
        var raw = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(h.save)) as? [String: Any])
        raw["fishBook"] = nil; raw["songs"] = nil
        let old = try JSONDecoder().decode(GameSave.self, from: JSONSerialization.data(withJSONObject: raw))
        XCTAssertNil(old.fishBook)
        let report = h.engine.activeReport(of: old, at: old.lastSimulatedAt, timeZone: h.tz)
        XCTAssertEqual(report?.fish.count, rules.fishing.species.count)
        XCTAssertEqual(report?.songs, [])
    }

    /// Lo que se ve limpio está limpio: ningún resto invisible impide terminar.
    func testHandCareLeavesNoInvisibleRest() {
        for seed in 1...40 as ClosedRange<UInt64> {
            var care = HandCare(kind: .teeth, rules: rules.teeth, grime: 0.6, seed: seed), guardCount = 0
            func seen(_ x: Double) -> Bool { (x * 100).rounded() > 0 }
            while care.phase != .done, guardCount < 8000 {
                guardCount += 1
                care.step(1.0 / 30)
                if care.phase == .rub, let cell = care.dirt.firstIndex(where: seen) { _ = care.rub(cell, 0.031) }
                else if care.phase == .rinse, let cell = care.foam.firstIndex(where: seen) { _ = care.rinse([cell], 1.0 / 30) }
            }
            XCTAssertEqual(care.phase, .done, "semilla \(seed)")
        }
    }

    /// Pasar por sitios ya limpios no frena: el último cuesta lo mismo que el primero.
    func testCleanSpotsDoNotSlowTheRest() {
        var care = HandCare(kind: .bath, rules: rules.bath, grime: 1, seed: 7), seconds = 0.0
        while care.phase == .rub, seconds < 60 { care.step(1.0 / 30); seconds += 1.0 / 30; for cell in care.dirt.indices { _ = care.rub(cell, 0.05) } }
        XCTAssertEqual(care.phase, .rinse)
        XCTAssertLessThan(seconds, 8)
    }
}
