import XCTest
@testable import GameCore

final class SessionTests: XCTestCase {
    func makeSession(_ dir: URL, clock: FakeClock) throws -> GameSession {
        GameSession(engine: try GameEngine.standard(), store: SaveFileStore(directory: dir), clock: clock, seed: 7, timeZone: { madrid })
    }

    func tempDir() -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("nido-session-\(UUID().uuidString)")
    }

    func testSessionPersistsAcrossRestarts() throws {
        let dir = tempDir()
        let clock = FakeClock(baseDate)
        let first = try makeSession(dir, clock: clock)
        XCTAssertEqual(first.state, .ready)
        _ = try first.perform(.createEgg(lineage: .nacar, name: "Olu", pronouns: "elle", caretakerName: "", careMode: .serene,
                                         bedtimeMinutes: 22 * 60, wakeMinutes: 7 * 60)).get()
        clock.advance(by: 10 * 60)
        first.refresh()
        first.persist()
        XCTAssertEqual(first.save.pet?.hasHatched, true)

        clock.advance(by: 3 * hour)
        let second = try makeSession(dir, clock: clock)
        XCTAssertEqual(second.save.pet?.name, "Olu")
        second.refresh()
        XCTAssertNotNil(second.save.awayReport)
        XCTAssertEqual(second.save.pet?.stage, .baby)
    }

    func testCorruptedSaveIsNeverOverwrittenSilently() throws {
        let dir = tempDir()
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let main = dir.appendingPathComponent(SaveFileStore.mainName)
        try Data("esto no es una partida".utf8).write(to: main)
        let session = try makeSession(dir, clock: FakeClock(baseDate))
        guard case .corrupted = session.state else { return XCTFail("debía detectarse el daño") }
        _ = session.perform(.checkIn)
        session.persist()
        XCTAssertEqual(try Data(contentsOf: main), Data("esto no es una partida".utf8))
        try session.startOver(seed: 3)
        XCTAssertEqual(session.state, .ready)
        XCTAssertNoThrow(try SaveFileStore(directory: dir).load())
    }

    func testExportAndImportRoundTrip() throws {
        let clock = FakeClock(baseDate)
        let a = try makeSession(tempDir(), clock: clock)
        _ = try a.perform(.createEgg(lineage: .lucero, name: "Nim", pronouns: "", caretakerName: "", careMode: .standard,
                                     bedtimeMinutes: 23 * 60, wakeMinutes: 8 * 60)).get()
        let backup = try a.exportBackup()
        let b = try makeSession(tempDir(), clock: clock)
        try b.importBackup(backup)
        XCTAssertEqual(b.save, a.save)
        XCTAssertThrowsError(try b.importBackup(Data("x".utf8)))
        XCTAssertEqual(b.save, a.save)
    }

    func testSnapshotReflectsTheMostUrgentNeed() throws {
        var h = try Harness(lineage: .brumal)
        h.hatch()
        _ = try h.run(.debugSetNeed(.satiety, 90))
        _ = try h.run(.debugSetNeed(.hydration, 12))
        var snapshot = try XCTUnwrap(h.engine.snapshot(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertEqual(snapshot.wish, .hydration)
        XCTAssertEqual(snapshot.mood, .thirsty)
        XCTAssertEqual(snapshot.suggestion, .water)
        for kind in NeedKind.allCases { _ = try h.run(.debugSetNeed(kind, 95)) }
        snapshot = try XCTUnwrap(h.engine.snapshot(of: h.save, at: h.now, timeZone: madrid))
        XCTAssertNil(snapshot.wish)
        XCTAssertEqual(snapshot.mood, .radiant)
        XCTAssertEqual(snapshot.level, 1)
        XCTAssertNotNil(snapshot.stageProgress)
    }

    func testAvailableFoodsRespectStageAndInventory() throws {
        var h = try Harness(lineage: .brumal)
        h.hatch()
        let foods = h.engine.availableFoods(in: h.save)
        XCTAssertTrue(foods.contains { $0.food.id == "papilla_valle" && $0.owned == nil })
        XCTAssertFalse(foods.contains { $0.food.minStage > .newborn })
        XCTAssertTrue(foods.allSatisfy { $0.owned == nil || ($0.owned ?? 0) > 0 })
    }
}

final class RainGameTests: XCTestCase {
    func testDeterministicForSeedAndIndependentOfFrameRate() {
        var a = RainGame(seed: 11), b = RainGame(seed: 11)
        for _ in 0..<(45 * 60 + 10) { _ = a.step(1.0 / 60) }
        for _ in 0..<(45 * 30 + 10) { _ = b.step(1.0 / 30) }
        XCTAssertTrue(a.isFinished)
        XCTAssertTrue(b.isFinished)
        XCTAssertEqual(a.score, b.score)
    }

    func testPerfectPlayStaysWithinTheAntiCheatLimit() throws {
        let limit = try XCTUnwrap(try Catalog.load().miniGame(RainGame.gameID)).maxScorePerSecond
        for seed in UInt64(1)...40 {
            var game = RainGame(seed: seed)
            while !game.isFinished {
                // Jugador ideal: se coloca bajo la gota buena más baja y evita el barro.
                if let target = game.drops.filter({ $0.kind != .mud && $0.y < RainGame.bowlY }).max(by: { $0.y < $1.y }) {
                    game.moveBowl(to: target.x)
                }
                _ = game.step(1.0 / 60)
            }
            XCTAssertLessThanOrEqual(Double(game.score), limit * RainGame.duration * 0.8, "semilla \(seed)")
            XCTAssertGreaterThan(game.score, 15, "semilla \(seed)")
        }
    }

    func testMudBreaksComboAndNeverGoesNegative() {
        var game = RainGame(seed: 5)
        var sawMud = false
        while !game.isFinished {
            if let mud = game.drops.first(where: { $0.kind == .mud }) { game.moveBowl(to: mud.x) }
            for event in game.step(1.0 / 60) {
                if case .caught(.mud, _, _) = event { sawMud = true; XCTAssertEqual(game.combo, 0) }
            }
            XCTAssertGreaterThanOrEqual(game.score, 0)
        }
        XCTAssertTrue(sawMud)
    }

    func testScoreIsAcceptedByTheEngine() throws {
        var h = try Harness(lineage: .nacar)
        h.hatch()
        h.advance(2 * hour + 60)
        if h.pet.sleep.isAsleep { _ = try h.run(.wake) }
        var game = RainGame(seed: 2)
        while !game.isFinished {
            if let target = game.drops.filter({ $0.kind != .mud }).max(by: { $0.y < $1.y }) { game.moveBowl(to: target.x) }
            _ = game.step(1.0 / 60)
        }
        let events = try h.run(.completeMiniGame(gameID: RainGame.gameID, score: game.score, durationSeconds: RainGame.duration))
        XCTAssertTrue(events.contains { if case .miniGameRewarded = $0 { return true } else { return false } })
    }
}

final class ArtTests: XCTestCase {
    func testEveryFormBuildsACompleteRig() throws {
        let catalog = try Catalog.load()
        let required = ["shadow", "body", "head", "face", "eyeL", "eyeR", "lidL", "lidR", "eyesHappy", "eyesSleep",
                        "cheeks", "footL", "footR", "armL", "armR"] + CreatureArt.mouthNames
        for form in catalog.forms {
            var rng = SeededRNG(seed: StableHash.fnv1a(form.id))
            let rig = CreatureArt.build(look: form.look, genome: Genome.founder(rng: &rng), stage: .adult)
            let names = Set(rig.allNames)
            for name in required { XCTAssertTrue(names.contains(name), "\(form.id) no tiene \(name)") }
            XCTAssertEqual(names.count, rig.allNames.count, "\(form.id) repite nombres de pieza")
        }
    }

    func testFoodGlyphsAndScenesProduceShapes() throws {
        let catalog = try Catalog.load()
        for food in catalog.foods { XCTAssertFalse(PropArt.food(food).shapes.isEmpty, food.id) }
        for lineage in Lineage.allCases {
            let egg = EggArt.build(lineage)
            for crack in ["crack1", "crack2", "crack3"] { XCTAssertNotNil(egg.find(crack)) }
        }
        for room in RoomID.allCases {
            for phase in DayPhase.allCases {
                let svg = SVGExporter.document([RoomArt.background(room, phase: phase, lampOn: true)], width: RoomArt.width,
                                               height: RoomArt.height, origin: .zero)
                XCTAssertTrue(svg.contains("<svg") && !svg.contains("nan"))
            }
        }
    }

    func testDayPhases() {
        XCTAssertEqual(DayPhase.phase(forLocalMinutes: 7 * 60), .dawn)
        XCTAssertEqual(DayPhase.phase(forLocalMinutes: 12 * 60), .day)
        XCTAssertEqual(DayPhase.phase(forLocalMinutes: 20 * 60), .dusk)
        XCTAssertEqual(DayPhase.phase(forLocalMinutes: 23 * 60), .night)
        XCTAssertEqual(DayPhase.phase(forLocalMinutes: 3 * 60), .night)
    }
}
