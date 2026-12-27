import XCTest
@testable import GameCore

/// Ritmo de las necesidades y la cadena desatención → grave → muerte.
final class VitalTests: XCTestCase {
    /// Criatura crecida, sana y con todo cubierto a las 10:00.
    private func ready(mode: CareMode = .standard, stage days: Double = 8) throws -> Harness {
        var h = try Harness(mode: mode)
        h.hatch()
        h.save.pet?.developmentSeconds = days * day
        h.advance(1)
        fill(&h)
        try h.run(.checkIn)
        return h
    }

    private func fill(_ h: inout Harness, _ value: Double = 95) {
        for kind in NeedKind.allCases { h.save.pet?.needs[kind] = kind == .health ? 100 : value }
        h.save.pet?.digestion = []
        h.save.pet?.riskSince = nil
        h.save.awayReport = nil
    }

    func testTwoHoursAwayAreNoticed() throws {
        var h = try ready()
        h.advance(2 * hour)
        XCTAssertLessThan(h.pet.needs.hydration, 70)
        XCTAssertLessThan(h.pet.needs.satiety, 75)
        XCTAssertNotNil(h.engine.snapshot(of: h.save, at: h.now, timeZone: h.tz)?.wish ?? .hydration)
        let report = try XCTUnwrap(h.save.awayReport)
        XCTAssertEqual(report.before?["hydration"] ?? 0, 95, accuracy: 0.5)
    }

    func testANightOrAWorkdayNeverEndangersIt() throws {
        for (start, hours) in [(12.0, 9.5), (0.0, 9.0)] {
            var h = try ready()
            h.advance(start * hour)
            if h.pet.sleep.isAsleep { h.save.pet?.sleep = SleepState() }
            fill(&h)
            try h.run(.checkIn)
            h.advance(hours * hour)
            XCTAssertEqual(h.pet.needs.health, 100, accuracy: 0.01, "\(hours) h desde las \(10 + start)")
            XCTAssertNil(h.pet.vital?.graveSince)
        }
    }

    /// Sin nadie: primero avisa, luego está grave con horas de margen y al final muere, siempre en el mismo instante.
    func testNeglectGoesThroughEveryStepBeforeDeath() throws {
        var h = try ready(), critical: Double?, grave: Double?, died: Double?
        for step in 1...(24 * 6) {
            for event in h.advance(hour) {
                switch event {
                case .needBecameCritical: critical = critical ?? Double(step)
                case .becameGrave: grave = Double(step)
                case .died: died = Double(step)
                default: break
                }
            }
        }
        let c = try XCTUnwrap(critical), g = try XCTUnwrap(grave), d = try XCTUnwrap(died)
        XCTAssertGreaterThan(c, 10)
        XCTAssertGreaterThan(g, 24, "un día entero sin entrar no la deja grave")
        XCTAssertGreaterThan(d - g, 5, "hay margen para salvarla")
        XCTAssertTrue((36...80).contains(d), "muere a las \(d) h")
        XCTAssertEqual(h.pet.status, .dead)
        XCTAssertNotNil(h.pet.vital?.cause)
        XCTAssertEqual(h.save.journal.filter { $0.kind == "died" }.count, 1)
        XCTAssertEqual(h.attempt(.giveWater), .failure(.dead))

        var once = try ready()
        once.advance(24 * 6 * hour)
        XCTAssertEqual(once.pet.vital?.diedAt?.timeIntervalSince1970 ?? 0, h.pet.vital?.diedAt?.timeIntervalSince1970 ?? 1, accuracy: 1, "da igual abrir la app muchas veces o una")
        let development = once.pet.developmentSeconds
        once.advance(day)
        XCTAssertEqual(once.pet.developmentSeconds, development, "muerta no crece")
    }

    func testAGravePetCanBeSaved() throws {
        var h = try ready()
        h.save.pet?.needs.health = 24
        XCTAssertTrue(h.advance(1).contains(.becameGrave))
        XCTAssertEqual(h.attempt(.playWithToy(toyID: "ovillo_musgo")), .failure(.tooWeak))
        XCTAssertEqual(h.attempt(.clinicCare), .failure(.notNeeded))
        h.save.pet?.needs.hydration = 12
        XCTAssertEqual(h.attempt(.intensiveCare), .failure(.needsFirst(.hydration)))
        var dry = h
        dry.save.pet?.needs.hydration = 0
        dry.advance(1)
        let left = try XCTUnwrap(dry.engine.vitalReport(of: dry.save, at: dry.now)?.secondsLeft)
        XCTAssertGreaterThan(left, 3 * hour, "la cuenta incluye el margen de gracia")
        XCTAssertTrue(dry.advance(left - 60).allSatisfy { $0 != .died })
        try h.run(.giveWater)
        try h.run(.intensiveCare)
        XCTAssertEqual(h.attempt(.intensiveCare), .failure(.notNeeded), "hay que esperar entre dosis")
        var doses = 1, events: [GameEvent] = []
        while h.pet.vital?.graveSince != nil, doses < 6 {
            events += h.advance(41 * 60)
            fill(&h, 95); h.save.pet?.needs.health = min(44, 24 + Double(doses) * 9)
            if h.pet.vital?.graveSince != nil { events += try h.run(.intensiveCare); doses += 1 }
            events += h.advance(1)
        }
        XCTAssertTrue(events.contains(.pulledThrough))
        XCTAssertGreaterThan(doses, 1)
        XCTAssertEqual(h.pet.vital?.survived, 1)
    }

    func testSerenePetNeverDies() throws {
        var h = try ready(mode: .serene)
        h.advance(60 * day)
        XCTAssertEqual(h.pet.status, .active)
        XCTAssertNil(h.pet.vital?.graveSince)
    }

    func testAnAilmentAloneDoesNotKill() throws {
        var h = try ready()
        for _ in 0..<40 {
            let health = min(41, h.pet.needs.health); fill(&h); h.save.pet?.needs.health = health
            var clinic = ClinicState(); clinic.current = Episode(ailment: "teeth", startedAt: h.now)
            h.save.pet?.clinic = clinic
            h.advance(hour)
        }
        XCTAssertGreaterThanOrEqual(h.pet.needs.health, h.engine.balance.vital.ailmentFloor - 0.01)
    }

    /// Quien actualiza tras una semana fuera no se encuentra a su criatura muerta por una regla que no existía.
    func testOldSavesGetAFreshStart() throws {
        var h = try ready()
        h.save.mortalSince = nil
        h.advance(7 * day)
        XCTAssertEqual(h.pet.status, .active)
        XCTAssertNil(h.pet.vital?.graveSince)
        XCTAssertNotNil(h.save.mortalSince)
        h.advance(5 * day)
        XCTAssertEqual(h.pet.status, .dead)
    }

    func testLowNeedsDragOthersDown() throws {
        var h = try ready(), hungry = h
        hungry.save.pet?.needs.satiety = 25
        h.advance(hour); hungry.advance(hour)
        XCTAssertLessThan(hungry.pet.needs.energy, h.pet.needs.energy - 1)
        XCTAssertLessThan(hungry.pet.needs.happiness, h.pet.needs.happiness - 1)
    }

    func testGoodbyeKeepsTheHomeAndTheNextOneInherits() throws {
        var h = try ready()
        XCTAssertEqual(h.attempt(.sayGoodbye), .failure(.notNeeded))
        var practiced = SkillState()
        practiced.points = 200
        h.save.pet?.skills = ["logic": practiced]
        h.save.wallet.seeds = 321
        h.advance(6 * day)
        let medals = h.save.goals?.medals ?? [:], id = h.pet.id
        XCTAssertTrue(try h.run(.sayGoodbye).contains(.saidGoodbye))
        XCTAssertNil(h.save.pet)
        let memorial = try XCTUnwrap(h.save.memorials?.first)
        XCTAssertEqual(memorial.id, id)
        XCTAssertEqual(memorial.name, "Miga")
        XCTAssertEqual(try SaveCodec.decode(try SaveCodec.encode(h.save)).memorials?.first?.name, "Miga")
        let seeds = h.save.wallet.seeds
        XCTAssertGreaterThanOrEqual(seeds, 321)
        try h.run(.createEgg(lineage: .nacar, name: "Nube", pronouns: "", caretakerName: "", careMode: .standard, bedtimeMinutes: 1320, wakeMinutes: 450))
        h.hatch()
        XCTAssertEqual(h.pet.status, .active)
        XCTAssertEqual(h.pet.name, "Nube")
        XCTAssertGreaterThan(h.pet.skills?["logic"]?.points ?? 0, 0)
        XCTAssertEqual(h.save.goals?.medals.filter { medals[$0.key] != nil }, medals)
    }
}
