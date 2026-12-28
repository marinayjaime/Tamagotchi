import XCTest
@testable import GameCore

final class GoalTests: XCTestCase {
    private func ready(days: Int = 2, seed: UInt64 = 42) throws -> Harness {
        var h = try Harness(seed: seed)
        h.hatch()
        for _ in 0..<(days * 4) { h.advance(6 * hour); h.fill() }
        XCTAssertFalse(h.pet.sleep.isAsleep)
        return h
    }

    private func report(_ h: Harness) -> GoalsReport { h.engine.goalsReport(of: h.save, at: h.now, timeZone: h.tz)! }

    func testStarterQuestIsPaidExactlyOnce() throws {
        var h = try Harness()
        h.hatch()
        XCTAssertEqual(report(h).starter.count, 8)
        XCTAssertEqual(h.attempt(.claimQuest("first.caresses")), .failure(.notNeeded), "sin cumplir no se cobra")
        XCTAssertTrue(try h.run(.caress).contains(.questCompleted(id: "first.caresses")))
        let seeds = h.save.wallet.seeds, id = UUID()
        let claimed = try h.run(.claimQuest("first.caresses"), id: id)
        XCTAssertTrue(claimed.contains(.questClaimed(id: "first.caresses", seeds: 8, xp: 15)))
        XCTAssertEqual(h.save.wallet.seeds, seeds + 8)
        XCTAssertEqual(try h.run(.claimQuest("first.caresses"), id: id), [.duplicateIgnored])
        XCTAssertEqual(h.attempt(.claimQuest("first.caresses")), .failure(.notNeeded))
        XCTAssertEqual(h.save.wallet.seeds, seeds + 8)
        XCTAssertEqual(h.attempt(.claimQuest("otra")), .failure(.unknownItem("otra")))
    }

    func testDailyQuestsChangeWithTheDayAndSurviveReloading() throws {
        var h = try ready()
        let first = h.save.goals!
        XCTAssertEqual(first.daily.count, 5)
        XCTAssertEqual(first.weekly.count, 4)
        XCTAssertEqual(Set(first.daily.map(\.id)).count, 5)
        let copy = try JSONDecoder().decode(GameSave.self, from: JSONEncoder().encode(h.save))
        XCTAssertEqual(copy.goals, first)
        h.advance(hour)
        XCTAssertEqual(h.save.goals?.daily, first.daily, "el mismo día no cambian")
        var seen: Set<String> = []
        for _ in 0..<20 {
            h.advance(day)
            h.fill()
            seen.formUnion(h.save.goals!.daily.map(\.id))
        }
        XCTAssertGreaterThan(seen.count, 4)
        // Retrasar el reloj no da misiones nuevas.
        let now = h.now, goals = h.save.goals
        h.now = now.addingTimeInterval(-3 * day)
        _ = h.attempt(.checkIn)
        XCTAssertEqual(h.save.goals?.day, goals?.day)
        XCTAssertEqual(h.save.goals?.daily.map(\.id), goals?.daily.map(\.id))
    }

    func testCompletedQuestIsPaidIfTheDayEndsUnclaimed() throws {
        var h = try ready()
        h.save.goals!.daily = [QuestState(id: "day.caresses", base: h.save.goals!.counts["caresses"] ?? 0)]
        for _ in 0..<3 { try h.run(.caress) }
        XCTAssertTrue(report(h).daily[0].completed)
        let before = h.save.wallet.seeds
        XCTAssertTrue(h.advance(day).contains(.questClaimed(id: "day.caresses", seeds: 5, xp: 12)))
        XCTAssertGreaterThanOrEqual(h.save.wallet.seeds, before + 5)
        XCTAssertFalse(h.advance(day).contains { if case .questClaimed = $0 { return true }; return false })
    }

    func testOnlyRealCareCounts() throws {
        var h = try ready()
        let before = h.save.goals!.counts
        for _ in 0..<30 { try h.run(.caress) }
        XCTAssertLessThanOrEqual((h.save.goals!.counts["caresses"] ?? 0) - (before["caresses"] ?? 0), 5, "acariciar sin pausa no suma")
        var learned = HabitState()
        learned.learnedAt = h.now
        h.save.pet?.routine?.habits["eat"] = learned
        h.save.pet?.needs[.satiety] = 20
        XCTAssertTrue(h.advance(60).contains(.didHabit(.eat)))
        XCTAssertEqual(h.save.goals!.counts["meals"], before["meals"], "lo que come sola no completa misiones")
    }

    func testOldSaveKeepsWhatWasAlreadyDone() throws {
        var h = try ready()
        for _ in 0..<31 {
            h.save.pet?.needs[.satiety] = 40
            h.save.pet?.recentMeals = []
            try h.run(.feed(foodID: "papilla_valle"))
        }
        h.save.goals = nil
        let events = h.advance(60)
        XCTAssertGreaterThanOrEqual(h.save.goals!.counts["meals"]!, 31)
        XCTAssertEqual(h.save.goals?.medals["meals"], 1)
        XCTAssertFalse(events.contains { if case .medalEarned = $0 { return true }; return false }, "sin avalancha de avisos")
        XCTAssertTrue(report(h).starter.first { $0.id == "first.meals" }!.completed)
    }

    func testMedalsClimbAndNeverGoDown() throws {
        var h = try ready()
        h.save.goals!.counts["meals"] = 199
        h.save.pet?.needs[.satiety] = 40
        XCTAssertTrue(try h.run(.feed(foodID: "papilla_valle")).contains(.medalEarned(id: "meals", tier: 2)))
        h.save.goals!.counts["meals"] = 0
        h.advance(60)
        XCTAssertEqual(report(h).medals.first { $0.id == "meals" }?.tier, 2)
        XCTAssertTrue(report(h).medals.first { $0.id == "gifts" }!.hidden)
    }

    /// Cada cuenta que usa una misión o medalla debe subir con acciones reales de la partida.
    func testEveryMetricIsReachable() throws {
        var h = try ready(days: 40)
        h.save.wallet.seeds = 5000
        h.save.pet?.bondXP = 5000
        let start = h.save.goals!.counts
        for food in h.engine.catalog.foods {
            if food.homemade == true { h.save.inventory[food.id] = 1 } else if !food.basic { try h.run(.buy(itemID: food.id, quantity: 1)) }
            h.fill()
            h.save.pet?.needs[.satiety] = 40
            h.save.pet?.needs[.hydration] = 40
            h.save.pet?.recentMeals = []
            try h.run(.feed(foodID: food.id))
        }
        XCTAssertEqual(h.pet.careProfile.foodsTried.count, h.engine.catalog.foods.count)
        h.fill()
        h.save.pet?.needs[.hydration] = 40
        try h.run(.giveWater)
        h.save.pet?.needs[.hygiene] = 30
        try h.run(.bath(quality: 1))
        h.save.home.roomDirt["den"] = 60
        try h.run(.cleanRoom(.den))
        h.advance(hour)
        h.fill()
        try h.run(.caress)
        try h.run(.playWithToy(toyID: "ovillo_musgo"))
        for tool in h.engine.balance.clinic.tools { try h.run(.examine(tool: tool)) }
        h.save.pet?.clinic?.sweetsSinceBrushing = 2
        try h.run(.brushTeeth)
        for game in [RainGame.gameID, MemoryGame.gameID, GardenGame.gameID, PulseGame.gameID] { try h.run(.completeMiniGame(gameID: game, score: 90, durationSeconds: 60)) }
        // Los juegos con botín y el cuidado con el dedo suben sus propias cuentas.
        try h.run(.completeMiniGame(gameID: FishingGame.gameID, score: 30, durationSeconds: 90, haul: GameHaul(fish: [FishCatch(species: "gota", size: 9)])))
        try h.run(.completeMiniGame(gameID: CookGame.gameID, score: 40, durationSeconds: 60))
        try h.run(.completeMiniGame(gameID: ChoirGame.gameID, score: 60, durationSeconds: 90, haul: GameHaul(song: SongHaul(seed: 3, stars: 3))))
        h.save.pet?.needs[.hygiene] = 30
        try h.run(.handCare(.bath))
        for metric in [GoalMetric.fishRecord, .cookRecord, .choirRecord, .fishKinds, .songs, .perfectSongs] { XCTAssertGreaterThan(h.engine.value(metric, h.save, h.save.goals!), 0, metric.rawValue) }
        h.save.pet?.needs[.energy] = 10
        try h.run(.startSleep)
        if let quest = report(h).starter.first(where: { $0.completed && !$0.claimed }) { try h.run(.claimQuest(quest.id)) }
        for _ in 0..<400 where h.save.goals!.counts["gifts", default: 0] == start["gifts", default: 0] {
            h.advance(6 * hour)
            h.fill()
            // Las escenas ocurren sin dolencias y con alguien delante.
            h.save.pet?.clinic?.current = nil
            _ = h.attempt(.checkIn)
            h.advance(60)
        }
        let counts = h.save.goals!.counts
        for metric in GoalMetric.allCases {
            switch metric {
            case .foods, .habits, .level, .bond, .stage, .days, .rainRecord, .memoryRecord, .gardenRecord, .pulseRecord, .skill, .fishRecord, .cookRecord, .choirRecord, .fishKinds, .songs, .perfectSongs: break
            // Lo del huerto y los oficios se comprueba en LifeTests, con la vida propia en marcha.
            case .tending, .harvests, .crops, .dishes, .recipes, .artworks, .projects, .craft, .mastery: break
            // Paseos e historias: OutingTests.
            case .outings, .storyChapters, .storiesDone: break
            // Vecinos, casa y colección: VillageTests, HomeTests y FindsTests.
            case .collected, .findGroups, .friendActs, .errands, .trips, .finds, .friends, .hearts, .chapters, .homeLevel, .homeStars: break
            case .evolutions: XCTAssertGreaterThan(counts["evolutions"] ?? 0, 0)
            default: XCTAssertGreaterThan(counts[metric.rawValue] ?? 0, start[metric.rawValue] ?? 0, metric.rawValue)
            }
        }
        let medals = Dictionary(uniqueKeysWithValues: report(h).medals.map { ($0.id, $0) })
        for id in ["foods", "level", "bond", "stage", "days", "rainRecord", "memoryRecord", "gardenRecord", "pulseRecord"] { XCTAssertGreaterThan(medals[id]!.tier, 0, id) }
    }

    func testRecordMedalsAreWithinReach() throws {
        let goals = try GameEngine.standard().balance.goals
        var best = 0
        for seed in UInt64(1)...30 {
            var game = RainGame(seed: seed)
            while !game.isFinished {
                if let target = game.drops.filter({ $0.kind != .mud && $0.y < RainGame.bowlY }).max(by: { $0.y < $1.y }) { game.moveBowl(to: target.x) }
                _ = game.step(1.0 / 60)
            }
            best = max(best, game.score)
        }
        print("NIDO-ROCIO mejor \(best)")
        XCTAssertLessThan(goals.medals.first { $0.metric == .rainRecord }!.tiers.last!, best * 8 / 10)
        XCTAssertGreaterThanOrEqual(goals.medals.map(\.tiers.count).reduce(0, +), 50)
        XCTAssertLessThanOrEqual(goals.medals.first { $0.metric == .foods }!.tiers.last!, try Catalog.load().foods.count)
        XCTAssertLessThanOrEqual(goals.medals.first { $0.metric == .habits }!.tiers.last!, HabitID.allCases.count + 1)
    }
}

private extension Harness {
    mutating func fill() {
        for kind in NeedKind.allCases { save.pet?.needs[kind] = 90 }
        save.home.roomDirt = [:]
        save.lastInteractionAt = now
    }
}
