import XCTest
@testable import GameCore

final class TimeTests: XCTestCase {
    func testEggHatchesOnceEvenWhenClosed() throws {
        var h = try Harness()
        XCTAssertEqual(h.pet.stage, .egg)
        let due = h.pet.egg!.hatchDueAt
        let events = h.advance(3 * hour)
        XCTAssertEqual(events.filter { if case .hatched = $0 { return true } else { return false } }.count, 1)
        XCTAssertEqual(h.pet.stage, .baby, "tras 3 h ya ha pasado de recién nacido a bebé")
        XCTAssertEqual(h.pet.bornAt, due, "el nacimiento queda registrado en su instante exacto")
        XCTAssertEqual(h.save.journal.filter { $0.kind == "born" }.count, 1)
        XCTAssertEqual(h.save.pendingMoments.filter { $0.kind == "hatched" }.count, 1)
        let again = h.advance(10)
        XCTAssertFalse(again.contains { if case .hatched = $0 { return true } else { return false } })
        XCTAssertEqual(h.save.journal.filter { $0.kind == "born" }.count, 1)
    }

    func testIncubationWithinConfiguredRangeAndWarmthShortensIt() throws {
        var h = try Harness()
        let egg = h.pet.egg!
        XCTAssertGreaterThanOrEqual(egg.baseDuration, 60)
        XCTAssertLessThanOrEqual(egg.baseDuration, 180)
        for _ in 0..<200 { try h.run(.warmEgg) }
        let after = h.pet.egg!
        let reduction = egg.hatchDueAt.timeIntervalSince(after.hatchDueAt)
        XCTAssertGreaterThan(reduction, 0)
        XCTAssertLessThanOrEqual(reduction, egg.baseDuration * 0.3 + 0.001, "el calor nunca acorta más del 30 %")
    }

    /// La misma ausencia calculada en un bloque o en muchos debe dar el mismo estado.
    func testReconcileIsChunkInvariant() throws {
        for mode in CareMode.allCases {
            var single = try Harness(seed: 7, mode: mode)
            var chunked = try Harness(seed: 7, mode: mode)
            single.hatch(); chunked.hatch()
            try single.run(.feed(foodID: "papilla_valle")); try chunked.run(.feed(foodID: "papilla_valle"))
            let total = 9 * day + 5 * hour + 17
            single.advance(total)
            var rng = SeededRNG(seed: 99)
            var remaining = total
            while remaining > 0 {
                let step = min(remaining, rng.nextDouble(in: 1...(11 * hour)))
                chunked.advance(step)
                remaining -= step
            }
            let a = single.pet, b = chunked.pet
            XCTAssertEqual(a.stage, b.stage, "\(mode)")
            XCTAssertEqual(a.formID, b.formID, "\(mode)")
            XCTAssertEqual(a.status, b.status, "\(mode)")
            XCTAssertEqual(a.sleep.isAsleep, b.sleep.isAsleep, "\(mode)")
            XCTAssertEqual(a.totalXP, b.totalXP, "\(mode)")
            XCTAssertEqual(a.rng, b.rng, "\(mode): el RNG debe consumirse igual")
            XCTAssertEqual(single.save.journal.map(\.kind), chunked.save.journal.map(\.kind), "\(mode)")
            XCTAssertEqual(a.developmentSeconds, b.developmentSeconds, accuracy: 0.01, "\(mode)")
            for kind in NeedKind.allCases {
                XCTAssertEqual(a.needs[kind], b.needs[kind], accuracy: 0.001, "\(mode) \(kind)")
            }
        }
    }

    func testLongAbsencesAreBoundedAndValid() throws {
        for mode in CareMode.allCases {
            let spans: [TimeInterval] = [5 * 60, 8 * hour, day, 7 * day, 30 * day, 365 * day]
            for span in spans {
                var h = try Harness(seed: 3, mode: mode)
                h.hatch()
                let started = Date()
                h.advance(span)
                XCTAssertLessThan(Date().timeIntervalSince(started), 5, "reconciliar \(span) s debe ser rápido")
                XCTAssertTrue(h.pet.needs.isValid)
                XCTAssertEqual(SaveValidator.problems(in: h.save, catalog: h.engine.catalog), [])
            }
        }
    }

    func testClockGoingBackwardsGivesNothing() throws {
        var h = try Harness()
        h.hatch()
        h.advance(2 * hour)
        let snapshot = h.save
        let events = h.engine.reconcile(&h.save, to: h.now.addingTimeInterval(-6 * hour), timeZone: h.tz)
        XCTAssertEqual(events, [.clockAnomaly])
        XCTAssertEqual(h.save.pet, snapshot.pet)
        XCTAssertEqual(h.save.lastSimulatedAt, snapshot.lastSimulatedAt)
        XCTAssertEqual(h.save.clockAnomalies.count, 1)
        // Una acción con fecha atrasada se aplica en el último instante simulado, sin retroceder.
        let result = h.engine.perform(GameAction(at: h.now.addingTimeInterval(-6 * hour), command: .giveWater),
                                      on: &h.save, timeZone: h.tz)
        XCTAssertNoThrow(try result.get())
        XCTAssertEqual(h.save.lastSimulatedAt, snapshot.lastSimulatedAt)
    }

    func testFrozenClockChangesNothing() throws {
        var h = try Harness()
        h.hatch()
        let before = h.save
        h.advance(0)
        XCTAssertEqual(h.save.pet, before.pet)
    }

    func testSleepsAtBedtimeAndWakesInTheMorningWithoutCrisis() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        // Día de cuidados: a las 21:30 queda atendido.
        h.advance(11.5 * hour)
        for kind in NeedKind.allCases { try h.run(.debugSetNeed(kind, 90)) }
        let evening = h.now
        h.advance(2 * hour) // 23:30
        XCTAssertTrue(h.pet.sleep.isAsleep, "duerme solo a su hora")
        XCTAssertEqual(h.pet.sleep.kind, .night)
        h.advance(8.5 * hour) // 08:00
        XCTAssertFalse(h.pet.sleep.isAsleep, "despierta por la mañana")
        XCTAssertGreaterThan(h.pet.needs.energy, 80)
        for kind in NeedKind.allCases {
            XCTAssertGreaterThan(h.pet.needs[kind], h.engine.balance.needs.attentionThreshold,
                                 "\(kind) no debe entrar en zona de atención tras una noche")
        }
        XCTAssertTrue(h.pet.careEvents.allSatisfy { $0.startedAt < evening }, "dormir ocho horas no provoca crisis")
    }

    func testSleepSurvivesReopening() throws {
        var h = try Harness()
        h.hatch()
        h.advance(13 * hour) // 23:00
        XCTAssertTrue(h.pet.sleep.isAsleep)
        let since = h.pet.sleep.since
        let data = try SaveCodec.encode(h.save)
        h.save = try SaveCodec.decode(data)
        h.advance(30 * 60)
        XCTAssertTrue(h.pet.sleep.isAsleep)
        XCTAssertEqual(h.pet.sleep.since, since, "el sueño no se reinicia al reabrir")
    }

    func testDaylightSavingTransitionsKeepSchedule() throws {
        // Último domingo de marzo de 2027: cambio a horario de verano en Madrid (28 de marzo).
        let beforeDST = Date(timeIntervalSince1970: 1_806_105_600) // 27 mar 2027 00:00 UTC
        var h = try Harness(start: beforeDST.addingTimeInterval(10 * hour))
        h.hatch()
        h.advance(3 * day)
        XCTAssertTrue(h.pet.needs.isValid)
        // A las 12:00 locales, tres días después, debe estar despierto o en siesta, no en sueño nocturno.
        let minutes = GameEngine.localMinutes(h.now, h.tz)
        XCTAssertGreaterThan(minutes, 8 * 60)
        if h.pet.sleep.isAsleep { XCTAssertEqual(h.pet.sleep.kind, .nap) }
    }

    func testTimeZoneChangeDoesNotBreakOrDuplicate() throws {
        var h = try Harness()
        h.hatch()
        h.advance(day)
        let xp = h.pet.totalXP
        h.tz = TimeZone(identifier: "America/New_York")!
        h.advance(hour)
        h.tz = TimeZone(identifier: "Asia/Tokyo")!
        h.advance(hour)
        XCTAssertTrue(h.pet.needs.isValid)
        XCTAssertEqual(h.pet.totalXP, xp, "cambiar de zona no otorga experiencia")
        XCTAssertEqual(h.save.journal.filter { $0.kind == "born" }.count, 1)
    }

    func testPauseFreezesNeedsAndDevelopment() throws {
        var h = try Harness()
        h.hatch()
        h.advance(hour)
        try h.run(.startPause(hours: 24))
        let needs = h.pet.needs, dev = h.pet.developmentSeconds
        h.advance(20 * hour)
        XCTAssertEqual(h.pet.needs, needs)
        XCTAssertEqual(h.pet.developmentSeconds, dev)
        XCTAssertNotNil(h.save.pause)
        XCTAssertEqual(h.attempt(.giveWater), .failure(.paused))
        h.advance(5 * hour)
        XCTAssertNil(h.save.pause, "la pausa temporal termina sola")
        h.advance(hour)
        XCTAssertGreaterThan(h.pet.developmentSeconds, dev)
    }

    func testUnlimitedPauseNeedsExplicitEnd() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.startPause(hours: nil))
        let needs = h.pet.needs
        h.advance(400 * day)
        XCTAssertEqual(h.pet.needs, needs)
        try h.run(.endPause)
        XCTAssertNil(h.save.pause)
    }

    func testModeChangeIsNotRetroactive() throws {
        var a = try Harness(seed: 5, mode: .standard)
        var b = try Harness(seed: 5, mode: .standard)
        a.hatch(); b.hatch()
        a.advance(2 * hour); b.advance(2 * hour)
        try b.run(.setCareMode(.serene))
        XCTAssertEqual(a.pet.needs, b.pet.needs, "el tramo anterior se calculó con el modo anterior")
    }
}
