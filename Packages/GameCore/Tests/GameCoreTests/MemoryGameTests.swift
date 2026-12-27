import XCTest
@testable import GameCore

final class MemoryGameTests: XCTestCase {
    /// Juega con memoria perfecta; `gap` es el tiempo entre toques.
    private func perfect(seed: UInt64, gap: Double) -> MemoryGame {
        var game = MemoryGame(seed: seed)
        while !game.isFinished {
            _ = game.step(gap)
            guard game.phase == .play, let first = game.cards.firstIndex(where: { !$0.isUp }) else { continue }
            let second = game.cards.lastIndex { $0.symbol == game.cards[first].symbol }!
            XCTAssertEqual(game.tap(first), [.flipped])
            _ = game.step(gap)
            if game.isFinished { break }
            XCTAssertTrue(game.tap(second).contains { if case .matched = $0 { return true }; return false })
        }
        return game
    }

    private func playing(seed: UInt64 = 3) -> MemoryGame {
        var game = MemoryGame(seed: seed)
        while game.phase == .preview { _ = game.step(0.1) }
        return game
    }

    func testEveryLevelHasExactPairsAndIsDeterministic() {
        for seed in UInt64(1)...60 {
            var game = MemoryGame(seed: seed)
            XCTAssertEqual(game, MemoryGame(seed: seed))
            var seen = [0: game.cards]
            while !game.isFinished {
                _ = game.step(0.2)
                seen[game.level] = seen[game.level] ?? game.cards
                guard game.phase == .play, let first = game.cards.firstIndex(where: { !$0.isUp }) else { continue }
                _ = game.tap(first)
                _ = game.step(0.2)
                _ = game.tap(game.cards.lastIndex { $0.symbol == game.cards[first].symbol }!)
            }
            XCTAssertEqual(seen.count, 3)
            for (level, cards) in seen {
                XCTAssertEqual(cards.count, MemoryGame.pairsPerLevel[level] * 2)
                XCTAssertTrue(Dictionary(grouping: cards, by: \.symbol).values.allSatisfy { $0.count == 2 })
            }
        }
        XCTAssertNotEqual(MemoryGame(seed: 1).cards, MemoryGame(seed: 2).cards)
    }

    func testPreviewIgnoresTapsAndDoesNotSpendTime() {
        var game = MemoryGame(seed: 3)
        XCTAssertTrue(game.cards.allSatisfy(\.isUp))
        XCTAssertTrue(game.tap(0).isEmpty)
        while game.phase == .preview { _ = game.step(0.1) }
        XCTAssertTrue(game.cards.allSatisfy { !$0.isUp })
        XCTAssertEqual(game.remaining, MemoryGame.duration)
    }

    func testMissHidesBothCardsAndCostsNothing() {
        var game = playing()
        let other = game.cards.firstIndex { $0.symbol != game.cards[0].symbol }!
        _ = game.tap(0)
        XCTAssertTrue(game.tap(0).isEmpty, "tocar dos veces la misma no cuenta")
        _ = game.step(0.2)
        XCTAssertEqual(game.tap(other), [.flipped, .missed])
        XCTAssertTrue(game.cards[0].isUp)
        for _ in 0..<5 { _ = game.step(0.2) }
        XCTAssertTrue(game.cards.allSatisfy { !$0.isUp })
        XCTAssertEqual(game.score, 0)
    }

    func testTappingAfterAMissDoesNotForceWaiting() {
        var game = playing()
        let other = game.cards.firstIndex { $0.symbol != game.cards[0].symbol }!
        _ = game.tap(0)
        _ = game.step(0.2)
        _ = game.tap(other)
        _ = game.step(0.2)
        XCTAssertEqual(game.tap(0), [.flipped])
        XCTAssertEqual(game.cards.filter(\.isUp).count, 1)
    }

    func testOutOfRangeTapsAreIgnored() {
        var game = playing()
        XCTAssertTrue(game.tap(-1).isEmpty)
        XCTAssertTrue(game.tap(99).isEmpty)
    }

    func testTimeRunsOutWithoutPlaying() {
        var game = MemoryGame(seed: 9), events: [MemoryGame.Event] = []
        for _ in 0..<700 { events += game.step(0.2) }
        XCTAssertTrue(game.isFinished)
        XCTAssertEqual(game.score, 0)
        XCTAssertEqual(events.filter { $0 == .finished }.count, 1)
    }

    func testFastestPossiblePlayIsAcceptedByTheEngine() throws {
        let rules = try XCTUnwrap(try Catalog.load().miniGame(MemoryGame.gameID))
        for seed in UInt64(1)...20 {
            for gap in [0.12, 0.3, 0.8] {
                let game = perfect(seed: seed, gap: gap)
                XCTAssertGreaterThan(game.score, 120)
                XCTAssertLessThanOrEqual(Double(game.score), rules.maxScorePerSecond * game.elapsed)
                XCTAssertTrue((rules.minDurationSeconds...rules.maxDurationSeconds).contains(game.elapsed))
            }
        }
        var h = try Harness()
        h.hatch()
        h.advance(2 * hour + 60)
        if h.pet.sleep.isAsleep { _ = try h.run(.wake) }
        let game = perfect(seed: 4, gap: 0.5)
        let events = try h.run(.completeMiniGame(gameID: MemoryGame.gameID, score: game.score, durationSeconds: game.elapsed))
        XCTAssertTrue(events.contains { if case .miniGameRewarded = $0 { return true }; return false })
        XCTAssertEqual(h.save.miniGames[MemoryGame.gameID]?.bestScore, game.score)
        XCTAssertNil(h.save.miniGames[RainGame.gameID], "cada juego guarda su récord")
    }
}
