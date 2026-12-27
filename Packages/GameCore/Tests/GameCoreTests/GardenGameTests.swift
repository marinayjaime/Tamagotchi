import XCTest
@testable import GameCore

final class GardenGameTests: XCTestCase {
    /// Cadena larga encontrada avanzando siempre que se puede. `useful` prefiere plantas de los encargos.
    static func chain(_ game: GardenGame, useful: Bool, longest: Int = 42) -> [Int] {
        var best: [Int] = [], bestValue = -1
        for start in game.cells.indices {
            var copy = game
            guard !copy.begin(start).isEmpty else { continue }
            while copy.path.count < longest, let next = GardenGame.neighbours(copy.path.last!).first(where: { index in
                var trial = copy
                return !copy.path.contains(index) && !trial.extend(index).isEmpty
            }) { _ = copy.extend(next) }
            let plant = copy.path.map { game.cells[$0].plant }.first { $0 != .seed }
            let wanted = game.orders.contains { $0.plant == plant && $0.left > 0 }
            let value = copy.path.count + (useful && wanted ? 3 : 0)
            if copy.path.count >= 3, value > bestValue { best = copy.path; bestValue = value }
        }
        return best
    }

    static func play(seed: UInt64, useful: Bool, longest: Int = 42, target: Int = GardenGame.orderTarget) -> GardenGame {
        var game = GardenGame(seed: seed, target: target)
        while !game.isFinished {
            for _ in 0..<2 { _ = game.step(0.5) }
            let path = chain(game, useful: useful, longest: longest)
            guard let first = path.first, !game.begin(first).isEmpty else { continue }
            for index in path.dropFirst() { _ = game.extend(index) }
            _ = game.release()
        }
        return game
    }

    func testSameSeedSameGameAndAlwaysPlayable() {
        for seed in UInt64(1)...40 {
            XCTAssertEqual(GardenGame(seed: seed), GardenGame(seed: seed))
            var game = GardenGame(seed: seed)
            XCTAssertEqual(Set(game.orders.map(\.plant)).count, 3)
            while !game.isFinished {
                XCTAssertTrue(game.hasMove || game.moves == 0 || game.won)
                XCTAssertEqual(game.cells.count, 42)
                XCTAssertEqual(Set(game.cells.map(\.id)).count, 42)
                _ = game.step(0.5)
                let path = Self.chain(game, useful: false)
                guard let first = path.first else { continue }
                _ = game.begin(first)
                for index in path.dropFirst() { _ = game.extend(index) }
                _ = game.release()
            }
        }
    }

    func testChainsMustTouchAndMatch() {
        var game = GardenGame(seed: 8)
        _ = game.begin(0)
        XCTAssertTrue(game.extend(2).isEmpty, "no son vecinas")
        for index in GardenGame.neighbours(0) where game.cells[index].plant != game.cells[0].plant { XCTAssertTrue(game.extend(index).isEmpty) }
        XCTAssertTrue(game.extend(-1).isEmpty)
        XCTAssertTrue(game.extend(99).isEmpty)
        let before = game
        XCTAssertTrue(game.release().isEmpty, "una sola planta no gasta movimiento")
        XCTAssertEqual(game.moves, before.moves)
        XCTAssertEqual(game.cells, before.cells)
        XCTAssertFalse(GardenGame.neighbours(5).contains(6), "el borde derecho no toca la fila siguiente")
    }

    func testGoingBackUndoesTheLastStep() {
        var game = GardenGame(seed: 8)
        let path = Self.chain(game, useful: false)
        _ = game.begin(path[0])
        _ = game.extend(path[1])
        _ = game.extend(path[2])
        XCTAssertEqual(game.extend(path[1]), [.linked(2)])
        XCTAssertEqual(game.path, Array(path.prefix(2)))
    }

    func testPickingOneByOneWorksWithoutDragging() {
        var game = GardenGame(seed: 8)
        let path = Array(Self.chain(game, useful: false).prefix(3))
        for index in path { _ = game.pick(index) }
        XCTAssertEqual(game.path, path)
        XCTAssertTrue(game.pick(path[2]).contains(.harvested(count: 3, points: 3)))
        XCTAssertEqual(game.moves, GardenGame.startMoves - 1)
    }

    func testLongChainLeavesASeedThatLinksAnything() {
        for seed in UInt64(1)...200 {
            var game = GardenGame(seed: seed)
            let path = Self.chain(game, useful: false)
            guard path.count >= 6 else { continue }
            _ = game.begin(path[0])
            for index in path.dropFirst() { _ = game.extend(index) }
            XCTAssertTrue(game.release().contains(.seedGrown))
            let wild = game.cells.firstIndex { $0.plant == .seed }!
            _ = game.step(0.5)
            for index in GardenGame.neighbours(wild) {
                _ = game.begin(index)
                XCTAssertEqual(game.extend(wild), [.linked(2)])
            }
            return
        }
        XCTFail("ninguna semilla dio una cadena larga")
    }

    func testScoresFitTheLimitsAndTheGoldMedal() throws {
        let rules = try XCTUnwrap(try Catalog.load().miniGame(GardenGame.gameID))
        var scores: [Int] = []
        for seed in UInt64(1)...100 {
            let game = Self.play(seed: seed, useful: true)
            scores.append(game.score)
            XCTAssertLessThanOrEqual(Double(game.score), rules.maxScorePerSecond * game.elapsed)
            XCTAssertGreaterThanOrEqual(game.elapsed, rules.minDurationSeconds)
        }
        scores.sort()
        let gold = try GameEngine.standard().balance.goals.medals.first { $0.metric == .gardenRecord }!.tiers.last!
        XCTAssertLessThan(gold, scores[80], "la medalla de oro debe estar al alcance")
    }

    /// Tener más minijuegos da variedad, no más semillas.
    func testAllGamesShareOnePrizePool() throws {
        func earned(_ ids: [String]) throws -> [Int] {
            var h = try Harness()
            h.hatch()
            h.save.pet?.stage = .child
            return try (0..<6).map { round in
                h.save.pet?.needs.energy = 90
                let events = try h.run(.completeMiniGame(gameID: ids[round % ids.count], score: 0, durationSeconds: 60))
                return events.compactMap { if case let .miniGameRewarded(_, seeds, _, _) = $0 { return seeds }; return nil }.first ?? -1
            }
        }
        let one = try earned([RainGame.gameID]), three = try earned([RainGame.gameID, MemoryGame.gameID, GardenGame.gameID])
        XCTAssertEqual(one, [5, 5, 5, 5, 1, 1])
        XCTAssertEqual(three, one)
        var h = try Harness()
        h.hatch()
        XCTAssertEqual(h.engine.gamePrizeFactor(h.save, at: h.now), 1, "una partida anterior empieza con la recarga llena")
    }

    func testSlowGameIsStillRewarded() throws {
        var h = try Harness()
        h.hatch()
        h.save.pet?.stage = .child
        let game = Self.play(seed: 3, useful: true)
        let events = try h.run(.completeMiniGame(gameID: GardenGame.gameID, score: game.score, durationSeconds: 1500))
        XCTAssertTrue(events.contains { if case .miniGameRewarded = $0 { return true }; return false }, "veinticinco minutos pensando también valen")
    }

    /// Tres formas de jugar: de tres en tres, cadenas normales de cinco y cadenas tan largas como se pueda.
    func testDifficultyCurve() {
        func wins(_ longest: Int) -> Int { (UInt64(1)...100).filter { Self.play(seed: $0, useful: true, longest: longest).won }.count }
        XCTAssertLessThan(wins(3), 25)
        XCTAssertTrue((45...80).contains(wins(5)))
        XCTAssertGreaterThan(wins(42), 90)
    }
}
