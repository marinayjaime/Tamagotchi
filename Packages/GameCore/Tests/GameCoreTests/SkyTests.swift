import XCTest
@testable import GameCore

/// Estaciones y tiempo: salen de la partida, el bioma y la hora, y cambian lo que ya había.
final class SkyTests: XCTestCase {
    private func home(biome: String = "dewmeadow", seed: UInt64 = 7, start: Date = baseDate, life: Bool = false) throws -> Harness {
        var h = try Harness(seed: seed, start: start, life: life)
        h.hatch()
        h.save.pet?.stage = .child
        h.save.pet?.developmentSeconds = h.engine.balance.stageThreshold(.child)!
        try h.run(.settleIn(biome: biome))
        if !life { var yard = YardState(); yard.plots = (0..<h.engine.balance.life.plots).map { _ in Plot(since: h.now) }; h.save.yard = yard }
        h.advance(60)
        return h
    }
    /// Mediodía en Madrid del día y mes pedidos.
    private func noon(_ month: Int, _ day: Int = 15, year: Int = 2027) -> Date {
        var c = DateComponents(); c.year = year; c.month = month; c.day = day; c.hour = 12
        var calendar = Calendar(identifier: .gregorian); calendar.timeZone = madrid
        return calendar.date(from: c)!
    }
    private func force(_ season: Season, _ kind: SkyKind, snow: Double = 0) -> GameCommand { .debugSky(SkyForce(season: season, kind: kind, snow: snow)) }

    func testRulesAreValid() throws {
        let balance = try Balance.load()
        XCTAssertEqual(balance.validate(), [])
        for season in Season.allCases {
            XCTAssertEqual(balance.life.crops.filter { $0.season == season }.count, 1)
            XCTAssertEqual(balance.finds.groups.filter { $0.season == season }.count, 1)
            XCTAssertEqual(balance.village.neighbours.filter { $0.season == season }.count, 1)
        }
    }

    func testSeasonsFollowTheCalendar() {
        let expected: [Season] = [.winter, .winter, .spring, .spring, .spring, .summer, .summer, .summer, .autumn, .autumn, .autumn, .winter], turned: [Season: Season] = [.winter: .summer, .summer: .winter, .spring: .autumn, .autumn: .spring]
        for month in 1...12 {
            for day in [1, 28] {
                XCTAssertEqual(GameEngine.season(at: noon(month, day), .north, madrid), expected[month - 1], "\(day)/\(month)")
                XCTAssertEqual(GameEngine.season(at: noon(month, day), .south, madrid), turned[expected[month - 1]]!, "\(day)/\(month)")
            }
        }
        // En bisiesto, el 29 de febrero sigue siendo invierno.
        XCTAssertEqual(GameEngine.season(at: noon(2, 29, year: 2028), .north, madrid), .winter)
        // Una por semana: las cuatro en cuatro semanas y siete días cada una.
        let days = (0..<28).map { GameEngine.season(at: noon(3, 1).addingTimeInterval(Double($0) * day), .brisk, madrid) }
        for season in Season.allCases { XCTAssertEqual(days.filter { $0 == season }.count, 7) }
    }

    func testWeatherIsTheSameHoweverYouAsk() throws {
        let h = try home(), wide = h.engine.spells(from: h.now, to: h.now.addingTimeInterval(20 * day), biome: "dewmeadow", h.save, h.tz)
        for (a, b) in zip(wide, wide.dropFirst()) { XCTAssertEqual(a.until, b.from); XCTAssertNotEqual(a.kind, b.kind) }
        for i in 0..<(20 * 24) {
            let t = h.now.addingTimeInterval(Double(i) * hour), one = h.engine.spell(at: t, biome: "dewmeadow", h.save, h.tz)
            XCTAssertEqual(one.kind, wide.first { $0.from <= t && t < $0.until }?.kind, "hora \(i)")
        }
        let other = h.engine.spells(from: h.now, to: h.now.addingTimeInterval(20 * day), biome: "crystaloasis", h.save, h.tz)
        XCTAssertNotEqual(wide.map(\.kind), other.map(\.kind), "cada bioma tiene su tiempo")
    }

    /// Un año entero por bioma: nieva solo en invierno, llueve en todos y ningún tiempo se queda días.
    func testEachBiomeHasItsYear() throws {
        let h = try home()
        for biome in h.engine.balance.sky.biomes.keys.sorted() {
            var hours: [SkyKind: Double] = [:], longest = 0.0
            for spell in h.engine.spells(from: h.now, to: h.now.addingTimeInterval(365 * day), biome: biome, h.save, h.tz) {
                let long = spell.until.timeIntervalSince(spell.from) / hour
                hours[spell.kind, default: 0] += long
                if spell.kind != .sunny { longest = max(longest, long) }
                if spell.kind == .snow { XCTAssertEqual(GameEngine.season(at: spell.from.addingTimeInterval(6 * hour), .north, madrid) == .winter || GameEngine.season(at: spell.from, .north, madrid) == .winter, true, biome) }
            }
            let total = hours.values.reduce(0, +)
            for kind in SkyKind.allCases { XCTAssertGreaterThan(hours[kind] ?? 0, 0, "\(biome) sin \(kind)") }
            XCTAssertLessThan(hours[.rain]! / total, 0.35, biome)
            XCTAssertLessThan(longest, 60, biome)
            print("NIDO-TIEMPO", biome, SkyKind.allCases.map { "\($0) \(Int((hours[$0]! / total * 100).rounded()))%" }.joined(separator: " "))
        }
    }

    func testRainWatersWithTheAppClosed() throws {
        var h = try home(start: noon(4))
        for i in h.save.yard!.plots.indices { h.save.yard!.plots[i].tilled = true; h.save.yard!.plots[i].wateredAt = nil }
        // Se busca la próxima lluvia larga y se vuelve al acabar.
        let rain = h.engine.spells(from: h.now, to: h.now.addingTimeInterval(20 * day), biome: "dewmeadow", h.save, h.tz).first { $0.kind == .rain && $0.from > h.now }!
        h.save.yard!.plots[0].wateredAt = nil
        var dry = h
        dry.advance(rain.from.timeIntervalSince(dry.now) - 60)
        for i in dry.save.yard!.plots.indices { dry.save.yard!.plots[i].wateredAt = nil }
        XCTAssertNil(dry.save.yard!.plots[0].wateredAt)
        dry.advance(5 * 60)
        XCTAssertNil(dry.save.yard!.plots[0].wateredAt, "cuatro minutos de lluvia no calan")
        dry.advance(rain.until.timeIntervalSince(dry.now) + 60)
        let plot = dry.save.yard!.plots[0]
        XCTAssertGreaterThan(dry.engine.moisture(plot, at: dry.now), 0.97)
        // De una vez o a trozos, lo mismo.
        h.advance(rain.from.timeIntervalSince(h.now) - 60)
        for i in h.save.yard!.plots.indices { h.save.yard!.plots[i].wateredAt = nil }
        let end = rain.until.addingTimeInterval(60)
        while h.now < end { h.advance(min(7 * 60, end.timeIntervalSince(h.now))) }
        XCTAssertEqual(h.save.yard!.plots.map(\.wateredAt), dry.save.yard!.plots.map(\.wateredAt))
    }

    func testSnowGathersAndMelts() throws {
        let h = try home(biome: "snowlantern", start: noon(1)), engine = h.engine
        let list = engine.spells(from: h.now, to: h.now.addingTimeInterval(40 * day), biome: "snowlantern", h.save, h.tz)
        let snowy = list.first { $0.kind == .snow && $0.until.timeIntervalSince($0.from) > 6 * hour }!
        XCTAssertGreaterThan(engine.ground(at: snowy.until, biome: "snowlantern", h.save, h.tz).snow, 0.9)
        for i in 0..<(60 * 24) {
            let g = engine.ground(at: noon(5).addingTimeInterval(Double(i) * hour), biome: "snowlantern", h.save, h.tz)
            XCTAssertEqual(g.snow, 0, "no hay nieve a finales de primavera")
            XCTAssertTrue((0...1).contains(g.wet))
        }
    }

    func testSeasonalCropsOnlyInTheirSeason() throws {
        var h = try home(life: true)
        for i in h.save.yard!.plots.indices { h.save.yard!.plots[i] = Plot(since: h.now); h.save.yard!.plots[i].tilled = true }
        h.save.pet?.life?.minutes["garden"] = 5000
        h.save.yard!.stock = ["romanesco": 3, "pepper": 3, "carrot": 3, "tomato": 3]
        try h.run(force(.winter, .sunny))
        XCTAssertEqual(h.attempt(.sowPlot(0, crop: "pepper")), .failure(.outOfSeason("summer")))
        try h.run(.sowPlot(0, crop: "romanesco"))
        // En su época crece más deprisa; el tomate en invierno va a su paso normal.
        XCTAssertGreaterThan(h.save.yard!.plots[0].pace ?? 1, 1)
        try h.run(.sowPlot(1, crop: "tomato"))
        XCTAssertNil(h.save.yard!.plots[1].pace)
        let report = h.engine.lifeReport(of: h.save, at: h.now, timeZone: h.tz)!
        XCTAssertEqual(report.crops.first { $0.id == "pepper" }?.open, false)
        XCTAssertEqual(report.crops.first { $0.id == "romanesco" }?.open, true)
        // Lo sembrado no se pierde al cambiar la estación.
        try h.run(force(.spring, .sunny))
        XCTAssertEqual(h.save.yard!.plots[0].crop, "romanesco")
    }

    func testSnowmanMeltsWithTheSnow() throws {
        var h = try home()
        try h.run(force(.winter, .snow, snow: 1))
        try h.run(.debugSnowman(true))
        h.advance(5 * hour)
        XCTAssertNotNil(h.save.yard!.snowman)
        XCTAssertEqual(h.engine.skyReport(of: h.save, at: h.now, timeZone: h.tz)?.snowman, true)
        try h.run(force(.winter, .sunny, snow: 0))
        h.advance(2 * hour)
        XCTAssertNil(h.save.yard!.snowman)
    }

    /// Lo que solo se hace con cierto tiempo no sale con otro.
    func testActivitiesFollowTheWeather() throws {
        let special = ["puddles", "snowman", "flakes", "kite", "leafpile", "picnic", "rainbow"]
        let cases: [(Season, SkyKind, Double, Set<String>)] = [(.winter, .snow, 1, ["snowman", "flakes"]), (.autumn, .wind, 0, ["kite", "leafpile"]), (.spring, .rain, 0, ["puddles"]), (.summer, .sunny, 0, ["picnic"]), (.spring, .rainbow, 0, ["rainbow", "picnic", "puddles"]), (.winter, .cloudy, 0, [])]
        for (season, kind, snow, allowed) in cases {
            var h = try home(life: true), seen: Set<String> = []
            try h.run(force(season, kind, snow: snow))
            h.save.pet?.life?.times = [:]
            for _ in 0..<72 { h.advance(hour); for need in NeedKind.allCases { try h.run(.debugSetNeed(need, 92)) }; h.save.yard?.snowman = nil }
            seen = Set(h.pet.life!.times.keys.filter { special.contains($0) })
            XCTAssertTrue(seen.isSubset(of: allowed), "\(season) \(kind): \(seen)")
            if !allowed.isEmpty { XCTAssertFalse(seen.isEmpty, "\(season) \(kind): en tres días no ha salido nada propio") }
        }
    }

    func testFindsAndTravellersKeepTheirSeason() throws {
        var h = try Harness(life: true, village: true)
        h.hatch(); h.save.pet?.stage = .child
        try h.run(.settleIn(biome: "dewmeadow"))
        try h.run(force(.autumn, .sunny))
        let finds = h.engine.findsReport(of: h.save, at: h.now, timeZone: h.tz)!
        XCTAssertEqual(finds.groups.filter { $0.season != nil && $0.open }.map(\.id), ["autumn"])
        let today = h.now
        for _ in 0..<400 { var events: [GameEvent] = []; h.engine.lookAround("gather", &h.save, at: h.now, tz: h.tz, &events); h.now.addTimeInterval(8 * hour) }
        h.now = today
        let rules = h.engine.balance.finds.groups, got = Set((h.save.finds?.got ?? [:]).keys)
        XCTAssertFalse(got.isDisjoint(with: rules.first { $0.id == "autumn" }!.items.map(\.id)))
        for id in ["spring", "summer", "winter"] { XCTAssertTrue(got.isDisjoint(with: rules.first { $0.id == id }!.items.map(\.id)), id) }
        // La viajera de invierno no está en otoño; la de otoño, sí.
        for who in ["escarcha", "hojarasca"] { try h.run(.debugFriend(who, points: 5000)) }
        for need in NeedKind.allCases { try h.run(.debugSetNeed(need, 95)) }
        XCTAssertEqual(h.attempt(.goVisit(who: "escarcha")), .failure(.outOfSeason("winter")))
        try h.run(.goVisit(who: "hojarasca"))
        XCTAssertEqual(h.engine.skyReport(of: h.save, at: h.now, timeZone: h.tz)?.season, .autumn)
    }

    /// Una partida guardada antes de que hubiera tiempo se abre igual y se instala en su bioma.
    func testSavesFromBeforeStillOpen() throws {
        var h = try Harness(life: true, village: true)
        h.hatch(); h.advance(3 * hour)
        var raw = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(h.save)) as? [String: Any])
        raw["biome"] = nil; raw["skyForced"] = nil
        var settings = try XCTUnwrap(raw["settings"] as? [String: Any]); settings["seasons"] = nil; raw["settings"] = settings
        var old = try JSONDecoder().decode(GameSave.self, from: JSONSerialization.data(withJSONObject: raw))
        XCTAssertNil(old.biome)
        XCTAssertNil(h.engine.skyReport(of: old, at: h.now, timeZone: h.tz))
        _ = h.engine.reconcile(&old, to: h.now.addingTimeInterval(6 * hour), timeZone: h.tz)
        XCTAssertEqual(old.pet?.name, "Miga")
        _ = try h.engine.perform(GameAction(id: UUID(), at: h.now.addingTimeInterval(6 * hour), command: .settleIn(biome: "pearlcove")), on: &old, timeZone: h.tz).get()
        XCTAssertNotNil(h.engine.skyReport(of: old, at: h.now, timeZone: h.tz))
        // Y no se muda dos veces.
        _ = try h.engine.perform(GameAction(id: UUID(), at: h.now.addingTimeInterval(6 * hour), command: .settleIn(biome: "amberwood")), on: &old, timeZone: h.tz).get()
        XCTAssertEqual(old.biome, "pearlcove")
    }
}
