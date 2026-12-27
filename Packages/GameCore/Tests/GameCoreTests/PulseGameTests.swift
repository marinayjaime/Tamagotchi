import XCTest
@testable import GameCore

final class PulseGameTests: XCTestCase {
    /// Juega a 60 imágenes por segundo tocando cada anillo con el desfase que dé `offset`; nil lo deja pasar.
    static func play(seed: UInt64, dt: Double = 1.0 / 60, offset: (PulseGame.Note) -> Double?) -> PulseGame {
        var game = PulseGame(seed: seed)
        var taps = game.notes.compactMap { note in offset(note).map { (time: note.time + $0, lane: note.lane) } }.sorted { $0.time < $1.time }
        while !game.isFinished {
            _ = game.step(dt)
            while let tap = taps.first, tap.time <= game.elapsed { _ = game.tap(tap.lane); taps.removeFirst() }
        }
        return game
    }

    func testChartsAreRepeatableFairAndShort() {
        var different = Set<[Int]>()
        for seed in UInt64(1)...200 {
            let game = PulseGame(seed: seed)
            XCTAssertEqual(game, PulseGame(seed: seed))
            different.insert(game.notes.map(\.lane))
            XCTAssertTrue((30...180).contains(game.duration), "\(game.duration)")
            XCTAssertEqual(game.notes.map(\.time), game.notes.map(\.time).sorted())
            XCTAssertGreaterThan(game.notes[0].time - game.notes[0].lead, 1, "da tiempo a prepararse")
            XCTAssertLessThan(game.notes.last!.time + PulseGame.kindWindow, game.duration)
            for (a, b) in zip(game.notes, game.notes.dropFirst()) { XCTAssertGreaterThan(b.time - a.time, 0.3, "nada exige reflejos extremos") }
            for lane in 0..<PulseGame.lanes {
                let own = game.notes.filter { $0.lane == lane }
                // Con esta separación un toque tardío nunca gasta el anillo siguiente.
                for (a, b) in zip(own, own.dropFirst()) { XCTAssertGreaterThan(b.time - a.time, PulseGame.earlyWindow + PulseGame.goodWindow) }
            }
        }
        XCTAssertGreaterThan(different.count, 190)
    }

    func testTimingDecidesThePoints() {
        let exact = Self.play(seed: 5) { _ in 0 }
        XCTAssertEqual(exact.bestCombo, exact.notes.count)
        XCTAssertEqual(exact.score, exact.notes.count * 3 + exact.notes.count / 10 * 5)
        let loose = Self.play(seed: 5) { $0.id % 2 == 0 ? 0.17 : -0.17 }
        XCTAssertEqual(loose.bestCombo, loose.notes.count)
        XCTAssertEqual(loose.score, loose.notes.count * 2 + loose.notes.count / 10 * 5)
        XCTAssertEqual(Self.play(seed: 5) { _ in nil }.score, 0)
        XCTAssertEqual(Self.play(seed: 5) { _ in -0.33 }.score, 0, "demasiado pronto pierde el anillo")
    }

    func testMashingEarnsNothing() {
        for gap in [2, 6, 12, 18, 30] {
            var game = PulseGame(seed: 9), frame = 0
            while !game.isFinished {
                _ = game.step(1.0 / 60)
                frame += 1
                if frame % gap == 0 { for lane in 0..<PulseGame.lanes { _ = game.tap(lane) } }
            }
            XCTAssertLessThan(game.score, 40, "aporreando cada \(gap) imágenes")
        }
    }

    func testHelpArrivesAfterThreeMissesAndLeaves() {
        var game = PulseGame(seed: 3)
        let fourth = game.notes[3]
        while game.elapsed < fourth.time + 0.25 {
            _ = game.step(1.0 / 60)
        }
        XCTAssertTrue(game.isHelping)
        XCTAssertEqual(game.tap(fourth.lane).first, .hit(lane: fourth.lane, .good, points: 2), "con ayuda el margen es mayor")
        XCTAssertFalse(game.isHelping)
    }

    func testStrayTapsBreakTheStreakButLateOnesAreForgiven() {
        var game = PulseGame(seed: 3)
        _ = game.step(0.1)
        XCTAssertEqual(game.tap(0), [.stray(lane: 0)])
        XCTAssertEqual(game.score, 0)
        let first = game.notes[0]
        while game.elapsed < first.time + 0.3 { _ = game.step(1.0 / 60) }
        XCTAssertEqual(game.notes[0].state, .missed)
        XCTAssertTrue(game.tap(first.lane).isEmpty)
        XCTAssertTrue(game.tap(7).isEmpty)
        XCTAssertTrue(game.tap(-1).isEmpty)
        XCTAssertTrue(game.step(.nan).isEmpty)
    }

    func testFrameRateDoesNotChangeTheResult() {
        XCTAssertEqual(Self.play(seed: 11, dt: 1.0 / 120) { _ in 0.02 }.score, Self.play(seed: 11, dt: 1.0 / 30) { _ in 0.02 }.score)
    }

    func testRewardsAndGoldMedalAreReachable() throws {
        let engine = try GameEngine.standard(), rules = try XCTUnwrap(engine.catalog.miniGame(PulseGame.gameID))
        let gold = try XCTUnwrap(engine.balance.goals.medals.first { $0.metric == .pulseRecord }).tiers.last!
        for seed in UInt64(1)...60 {
            let best = Self.play(seed: seed) { _ in 0 }
            XCTAssertLessThan(Double(best.score) / best.elapsed, rules.maxScorePerSecond)
            // El oro se alcanza fallando uno de cada diez y con la mitad de los toques solo «bien».
            let human = Self.play(seed: seed) { $0.id % 10 == 7 ? nil : $0.id % 2 == 0 ? 0.03 : 0.16 }
            XCTAssertGreaterThan(human.score, gold, "semilla \(seed), perfecto \(best.score)")
        }
        var h = try Harness()
        h.hatch()
        h.save.pet?.stage = .child
        for kind in NeedKind.allCases { h.save.pet?.needs[kind] = 90 }
        let events = try h.run(.completeMiniGame(gameID: PulseGame.gameID, score: 150, durationSeconds: 55))
        XCTAssertTrue(events.contains { if case .miniGameRewarded = $0 { return true } else { return false } })
        XCTAssertGreaterThan(h.save.pet?.skills?["athletics"]?.points ?? 0, 0)
    }
}
