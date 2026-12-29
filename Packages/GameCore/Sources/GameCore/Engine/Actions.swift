#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

extension GameEngine {
    /// Aplica un comando de forma atómica e idempotente: o cambia todo el estado o no cambia nada.
    public func perform(_ action: GameAction, on save: inout GameSave, timeZone: TimeZone) -> Result<[GameEvent], GameError> {
        if save.processedActionIDs.contains(action.id) { return .success([.duplicateIgnored]) }
        var copy = save
        var events = reconcile(&copy, to: action.at, timeZone: timeZone)
        let now = copy.lastSimulatedAt, reconciled = events.count
        do {
            try apply(action.command, id: action.id, now: now, tz: timeZone, &copy, &events)
        } catch let error as GameError {
            return .failure(error)
        } catch {
            return .failure(.invalidValue)
        }
        var ctx = SimContext(tz: timeZone)
        settle(&copy, at: now, &ctx)
        let caretaker = Array(events[reconciled...])
        events.append(contentsOf: ctx.events)
        if cozy == nil { updateGoals(&copy, at: now, tz: timeZone, caretaker: caretaker, background: ctx.events, events: &events) }
        copy.processedActionIDs.append(action.id)
        if copy.processedActionIDs.count > balance.limits.processedActionsMax {
            copy.processedActionIDs.removeFirst(copy.processedActionIDs.count - balance.limits.processedActionsMax)
        }
        copy.revision += 1
        save = copy
        return .success(events)
    }

    // MARK: Requisitos comunes

    private func hatchedPet(_ save: GameSave) throws -> Pet {
        guard let pet = save.pet else { throw GameError.noPet }
        guard pet.hasHatched else { throw GameError.notHatched }
        return pet
    }

    /// Criatura lista para recibir cuidados: nacida, en casa y sin pausa activa.
    private func carePet(_ save: GameSave) throws -> Pet {
        let pet = try hatchedPet(save)
        if save.pause != nil { throw GameError.paused }
        if pet.status == .sheltered { throw GameError.sheltered }
        if pet.status == .dead { throw GameError.dead }
        return pet
    }

    func awakePet(_ save: GameSave) throws -> Pet {
        let pet = try carePet(save)
        if pet.sleep.isAsleep { throw GameError.asleep }
        return pet
    }

    func touch(_ save: inout GameSave, now: Date, tz: TimeZone) {
        save.lastInteractionAt = now
        refreshAutoCare(&save)
        if var pet = save.pet, pet.hasHatched {
            if isNight(now, tz, save.settings) { pet.careProfile.nightInteractions += 1 } else { pet.careProfile.dayInteractions += 1 }
            save.pet = pet
        }
    }

    /// XP de cuidado: recompensa completa solo si la necesidad se atendió de verdad.
    func careXP(_ save: inout GameSave, category: String, meaningful: Bool, now: Date, tz: TimeZone,
                        events: inout [GameEvent]) {
        guard meaningful else { return }
        var amount = balance.xp.careMeaningful
        if claim(&save, "day:\(GameEngine.dayIndex(now, tz)):\(category)") { amount += balance.xp.firstCareOfDay }
        grantXP(amount, &save, at: now, events: &events)
    }

    private func firstTime(_ save: inout GameSave, _ key: String, journalKind: String, now: Date) {
        guard var pet = save.pet else { return }
        let count = pet.lifetime(key)
        pet.lifetimeCounts[key] = count + 1
        save.pet = pet
        if count == 0 { journal(&save, at: now, journalKind, ["name": pet.name]) }
    }

    // MARK: Comandos

    private func apply(_ command: GameCommand, id: UUID, now: Date, tz: TimeZone,
                       _ save: inout GameSave, _ events: inout [GameEvent]) throws {
        switch command {
        case let .createEgg(lineage, name, pronouns, caretakerName, careMode, bedtime, wake, biome):
            guard save.pet == nil else { throw GameError.petAlreadyExists }
            guard let cleanName = NameRules.normalize(name) else { throw GameError.invalidName }
            guard GameEngine.isValidSchedule(bedtime: bedtime, wake: wake) else { throw GameError.invalidSchedule }
            save.settings.careMode = careMode
            // En el juego tranquilo llega andando a una casa vacía: ni huevo ni muebles.
            // La casa se estrena una vez: quien vuelve a empezar conserva la suya.
            if cozy == nil, save.home.dwelling == nil, HomePlan.starts[biome] != nil { save.home.dwelling = GameEngine.freshDwelling(balance, catalog, biome: biome) }
            save.settings.bedtimeMinutes = bedtime
            save.settings.wakeMinutes = wake
            if !biome.isEmpty { save.biome = biome }
            save.settings.caretakerName = NameRules.normalize(caretakerName) ?? ""
            var petRNG = save.rng.derived("pet:\(lineage.rawValue)")
            _ = save.rng.nextUInt64()
            let genome = Genome.founder(rng: &petRNG)
            if cozy != nil { save.home.dwelling = save.home.dwelling ?? bareDwelling(biome); paintHome(&save) }
            let duration = cozy != nil ? 0 : petRNG.nextDouble(in: balance.incubation.minSeconds...balance.incubation.maxSeconds).rounded()
            var traits = Traits()
            for kind in TraitKind.allCases {
                traits[kind] = 50 + (genome.affinity("trait:\(kind.rawValue)") - 0.5) * 44
            }
            switch lineage {
            case .brumal: traits.nudge(.nature, by: 12); traits.nudge(.patience, by: 6)
            case .nacar: traits.nudge(.sensitivity, by: 8); traits.nudge(.sociability, by: 8)
            case .lucero: traits.nudge(.curiosity, by: 8); traits.nudge(.exploration, by: 8)
            }
            var pet = Pet(
                id: petRNG.nextUUID(), name: cleanName, pronouns: String(pronouns.prefix(24)), lineage: lineage,
                genome: genome, rng: petRNG, createdAt: now, bornAt: nil, stage: .egg, stageStartedAt: now,
                formID: nil, developmentSeconds: 0,
                egg: EggState(startedAt: now, hatchDueAt: now.addingTimeInterval(duration), baseDuration: duration, warmth: 0),
                needs: Needs(all: 100), traits: traits, sleep: SleepState(), status: .active, shelteredSince: nil,
                totalXP: 0, bondXP: 0, affectionCharge: 1, affectionChargeAt: now, playCharge: 1, playChargeAt: now,
                digestion: [], careEvents: [], riskSince: nil, recentMeals: [], foodPreferences: [:], toiletTraining: 0,
                careProfile: CareProfile(), lifetimeCounts: [:], evolutionHistory: [], room: .den, lastSelfPlayAt: nil
            )
            pet.skills = inheritedSkills(save)
            save.mortalSince = min(save.mortalSince ?? now, now)
            save.pet = pet
            if cozy != nil {
                save.wallet.seeds = 0
                save.inventory = [:]
                save.yard = YardState()
                save.cozy = freshCozy(at: now, seed: genome.seed, intro: .home)
                save.cozy!.biomes = [biome]
            }
            save.lastInteractionAt = now
            events.append(.eggCreated)

        case .warmEgg:
            guard var pet = save.pet else { throw GameError.noPet }
            guard var egg = pet.egg else { throw GameError.alreadyHatched }
            let maxTouches = Int((egg.baseDuration * balance.incubation.maxWarmReduction / balance.incubation.secondsPerWarmTouch).rounded(.down))
            if egg.warmth < maxTouches {
                egg.warmth += 1
                egg.hatchDueAt = max(now, egg.hatchDueAt.addingTimeInterval(-balance.incubation.secondsPerWarmTouch))
            }
            pet.egg = egg
            pet.bondXP += balance.affection.eggComfortBondXP * (egg.warmth <= maxTouches ? 1 : 0)
            save.pet = pet
            save.lastInteractionAt = now
            events.append(.eggWarmed(remainingSeconds: max(0, egg.hatchDueAt.timeIntervalSince(now))))

        case let .renamePet(name):
            guard var pet = save.pet else { throw GameError.noPet }
            guard let clean = NameRules.normalize(name) else { throw GameError.invalidName }
            guard clean != pet.name else { return }
            let old = pet.name
            pet.name = clean
            save.pet = pet
            if pet.hasHatched { journal(&save, at: now, "renamed", ["from": old, "to": clean]) }

        case let .feed(foodID):
            var pet = try awakePet(save)
            guard let food = catalog.food(foodID) else { throw GameError.unknownItem(foodID) }
            guard pet.stage >= food.minStage else { throw GameError.stageTooYoung(required: food.minStage) }
            if !food.basic, (save.inventory[foodID] ?? 0) <= 0 { throw GameError.notInInventory(foodID) }
            let isDrink = food.category == "drink"
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            if (isDrink && pet.needs.hydration >= balance.feeding.hydrationFullThreshold)
                || (!isDrink && pet.needs.satiety >= balance.feeding.fullThreshold) {
                events.append(.refusedFood(reason: .full))
                return
            }
            let level = preference(of: pet, for: food)
            let repeats = pet.recentMeals.suffix(balance.feeding.boredomRepeatCount)
            if level != .favorite, repeats.count == balance.feeding.boredomRepeatCount, repeats.allSatisfy({ $0 == foodID }) {
                events.append(.refusedFood(reason: .bored))
                return
            }
            let before = isDrink ? pet.needs.hydration : pet.needs.satiety
            if !food.basic {
                save.inventory[foodID] = (save.inventory[foodID] ?? 0) - 1
                ledger(&save, id: id, at: now, seeds: 0, items: [foodID: -1], reason: "feed", source: foodID)
            }
            var happiness = food.happiness
            switch level {
            case .favorite: happiness = happiness * balance.feeding.favoriteBonus + 4
            case .liked: happiness += 1
            case .neutral: break
            case .disliked: happiness = happiness * balance.feeding.dislikedPenalty - 2
            }
            pet.needs.satiety += food.satiety
            pet.needs.hydration += food.hydration
            pet.needs.energy += food.energy
            pet.needs.comfort += food.comfort
            pet.needs.happiness += happiness
            pet.recentMeals.append(foodID)
            if pet.recentMeals.count > balance.feeding.recentMealsWindow {
                pet.recentMeals.removeFirst(pet.recentMeals.count - balance.feeding.recentMealsWindow)
            }
            pet.careProfile.bump("feed")
            let newFood = !pet.careProfile.foodsTried.contains(foodID)
            if newFood { pet.careProfile.foodsTried.append(foodID) }
            let discovered = pet.foodPreferences[foodID] == nil
            pet.foodPreferences[foodID] = level
            noteSweet(&pet, category: food.category, at: now)
            practice(isDrink ? .drink : .eat, &pet, at: now)
            if discovered { pet.traits.nudge(.curiosity, by: 0.3) }
            swallow(&pet, amount: balance.feeding.digestionCostPerPortion * food.portion, solid: !isDrink, at: now)
            save.pet = pet
            events.append(.ate(foodID: foodID, preference: level, newlyDiscovered: discovered))
            let meaningful = before < balance.feeding.meaningfulBelow
            if meaningful { grantBond(1, &save, at: now, events: &events) }
            careXP(&save, category: isDrink ? "water" : "feed", meaningful: meaningful, now: now, tz: tz, events: &events)
            firstTime(&save, "meals", journalKind: "firstMeal", now: now)
            if discovered, level == .favorite {
                journal(&save, at: now, "favoriteFood", ["food": foodID])
                grantXP(balance.xp.discovery, &save, at: now, events: &events)
            }

        case .giveWater:
            var pet = try awakePet(save)
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            if pet.needs.hydration >= balance.feeding.hydrationFullThreshold {
                events.append(.refusedWater)
                return
            }
            let before = pet.needs.hydration
            pet.needs.hydration += balance.feeding.waterAmount
            pet.careProfile.bump("water")
            practice(.drink, &pet, at: now)
            swallow(&pet, amount: 5, solid: false, at: now)
            save.pet = pet
            events.append(.drank)
            careXP(&save, category: "water", meaningful: before < balance.feeding.meaningfulBelow, now: now, tz: tz, events: &events)
            firstTime(&save, "drinks", journalKind: "firstWater", now: now)

        case .caress:
            var pet = try carePet(save)
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            let available = affectionCharge(pet, at: now)
            let cost = balance.affection.costPerStroke
            var strength = (min(available, cost) / cost).clamped(0, 1)
            pet.affectionCharge = max(0, available - cost * talent(.caressRest, pet))
            pet.affectionChargeAt = now
            if pet.sleep.isAsleep {
                // Dormido: una caricia suave reconforta sin despertarlo.
                strength *= 0.4
                pet.needs.comfort += balance.affection.comfort * strength
            } else {
                pet.needs.happiness += balance.affection.happiness * strength
                pet.needs.social += balance.affection.social * strength * talent(.caressSocial, pet)
                pet.needs.comfort += balance.affection.comfort * strength
                pet.traits.nudge(.sociability, by: 0.05 * strength)
                pet.traits.nudge(.empathy, by: 0.04 * strength)
            }
            if strength > 0.2 { pet.careProfile.bump("affection", by: strength) }
            if strength > 0.2, praise(&pet, at: now) { events.append(.toiletPraised) }
            save.pet = pet
            events.append(.caressed(strength: strength))
            grantBond(balance.affection.bondXP * strength, &save, at: now, events: &events)
            careXP(&save, category: "affection", meaningful: strength > 0.5 && !pet.sleep.isAsleep
                   && claimPeek(save, "day:\(GameEngine.dayIndex(now, tz)):affection"), now: now, tz: tz, events: &events)
            if strength > 0.2, !pet.sleep.isAsleep { train(.caress, by: strength, &save, at: now, tz: tz, events: &events) }
            if strength > 0.5 { firstTime(&save, "caresses", journalKind: "firstCaress", now: now) }

        case let .playWithToy(toyID):
            var pet = try awakePet(save)
            guard let toy = catalog.toy(toyID) else { throw GameError.unknownItem(toyID) }
            guard pet.stage >= toy.minStage else { throw GameError.stageTooYoung(required: toy.minStage) }
            if !toy.basic, (save.inventory[toyID] ?? 0) <= 0 { throw GameError.notInInventory(toyID) }
            if pet.vital?.graveSince != nil { throw GameError.tooWeak }
            if pet.needs.energy < balance.play.minEnergy { throw GameError.tooTired }
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            let available = playCharge(pet, at: now)
            let cost = balance.play.costPerPlay
            let strength = (min(available, cost) / cost).clamped(0, 1)
            pet.playCharge = max(0, available - cost)
            pet.playChargeAt = now
            let before = min(pet.needs.happiness, pet.needs.stimulation)
            pet.needs.happiness += balance.play.happiness * toy.happiness * strength * talent(.playHappiness, pet)
            pet.needs.stimulation += balance.play.stimulation * toy.stimulation * strength
            pet.needs.social += balance.play.social * strength * talent(.playSocial, pet)
            pet.needs.energy = spendEnergy(pet.needs.energy, balance.play.energyCost * max(0.3, strength) * talent(.playEnergy, pet))
            if strength > 0.2 { pet.careProfile.bump("play", by: strength) }
            notePlay(&pet, at: now)
            pet.traits.nudge(.vigor, by: 0.08 * strength)
            pet.traits.nudge(.humor, by: 0.06 * strength)
            save.pet = pet
            events.append(.played(toyID: toyID, strength: strength))
            grantBond(balance.play.bondXP * strength, &save, at: now, events: &events)
            careXP(&save, category: "play", meaningful: strength > 0.5 && before < 80, now: now, tz: tz, events: &events)
            if strength > 0.2 { train(.play, by: strength, &save, at: now, tz: tz, events: &events) }
            if strength > 0.5 { firstTime(&save, "plays", journalKind: "firstPlay", now: now) }

        case let .bath(quality):
            var pet = try awakePet(save)
            guard quality.isFinite else { throw GameError.invalidValue }
            let q = quality.clamped(0, 1)
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            let before = pet.needs.hygiene
            pet.needs.hygiene += balance.hygiene.bathRestore * (0.5 + 0.5 * q)
            pet.needs.comfort += balance.hygiene.bathComfort * q * talent(.bathComfort, pet)
            pet.careProfile.bump("bath")
            pet.traits.nudge(.order, by: 0.1)
            save.pet = pet
            events.append(.bathed)
            let meaningful = before < balance.hygiene.bathMeaningfulBelow
            if meaningful {
                grantBond(1.5, &save, at: now, events: &events)
                train(.bath, &save, at: now, tz: tz, events: &events)
            }
            careXP(&save, category: "bath", meaningful: meaningful, now: now, tz: tz, events: &events)
            firstTime(&save, "baths", journalKind: "firstBath", now: now)

        case .useToilet:
            var pet = try awakePet(save)
            guard pet.needs.bathroom < balance.toilet.usableBelow else { throw GameError.notNeeded }
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            let before = pet.needs.bathroom
            _ = relieve(&pet, inToilet: true, at: now)
            pet.needs.hygiene -= 2
            save.home.toiletFull = nil
            pet.toiletTraining = (pet.toiletTraining + balance.toilet.trainingPerUse).clamped(0, 100)
            pet.careProfile.bump("tidy")
            pet.traits.nudge(.order, by: 0.1)
            save.pet = pet
            events.append(.usedToilet)
            let inTime = before < balance.toilet.signalThreshold + 15
            careXP(&save, category: "toilet", meaningful: inTime, now: now, tz: tz, events: &events)
            if inTime { train(.toilet, &save, at: now, tz: tz, events: &events) }

        case let .cleanRoom(room):
            var pet = try carePet(save)
            let dirt = dirt(save, room)
            guard dirt > 0 else { throw GameError.notNeeded }
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            save.home.roomDirt[room.rawValue] = 0
            save.home.messes = save.home.messes?.filter { $0.room != room }
            if save.home.messes?.isEmpty == true { save.home.messes = nil }
            pet.careProfile.bump("tidy")
            practice(.tidy, &pet, at: now)
            save.pet = pet
            events.append(.roomCleaned(room))
            careXP(&save, category: "clean", meaningful: dirt >= 20, now: now, tz: tz, events: &events)
            if dirt >= 20 { train(.clean, &save, at: now, tz: tz, events: &events) }

        case let .cleanMess(id):
            _ = try carePet(save)
            touch(&save, now: now, tz: tz)
            try cleanMess(id, &save, at: now, tz: tz, events: &events)

        case let .placeMess(id, x, z):
            guard x.isFinite, z.isFinite, let index = save.home.messes?.firstIndex(where: { $0.id == id && $0.x == nil }) else { throw GameError.notNeeded }
            save.home.messes?[index].x = x
            save.home.messes?[index].z = z

        case .flushToilet:
            _ = try carePet(save)
            guard save.home.toiletFull == true else { throw GameError.notNeeded }
            touch(&save, now: now, tz: tz)
            save.home.toiletFull = nil
            events.append(.flushed)

        case .startSleep:
            var pet = try awakePet(save)
            let night = isNight(now, tz, save.settings)
            let bedtime = GameEngine.nextTimeOfDay(save.settings.bedtimeMinutes, after: now, tz)
            let nearNight = bedtime.timeIntervalSince(now) <= balance.sleep.earlyNightWindowMinutes * 60
            if !night, !nearNight, pet.needs.energy >= balance.sleep.minEnergyToRefuseSleep { throw GameError.notSleepy }
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            let kind: SleepKind = (night || nearNight) ? .night : .nap
            var sleep = SleepState(isAsleep: true, kind: kind, since: now)
            sleep.lastNapEndedAt = pet.sleep.lastNapEndedAt
            pet.sleep = sleep
            pet.room = .den
            pet.traits.nudge(.patience, by: 0.05)
            save.pet = pet
            events.append(.fellAsleep(kind: kind, automatic: false))
            // Acostarse a su hora cuenta una vez al día.
            if kind == .night, claim(&save, "day:\(GameEngine.dayIndex(now, tz)):bedtime") { train(.bedtime, &save, at: now, tz: tz, events: &events) }
            firstTime(&save, "sleeps", journalKind: "firstSleep", now: now)

        case .wake:
            var pet = try carePet(save)
            guard pet.sleep.isAsleep else { throw GameError.notAsleep }
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            let wasNap = pet.sleep.kind == .nap
            pet.sleep.isAsleep = false
            pet.sleep.since = nil
            if wasNap { pet.sleep.lastNapEndedAt = now }
            pet.sleep.awakeOverrideUntil = now.addingTimeInterval(balance.sleep.manualWakeOverrideMinutes * 60)
            if pet.needs.energy < balance.needs.attentionThreshold { pet.needs.happiness -= 4 }
            save.pet = pet
            events.append(.wokeUp(automatic: false))

        case let .setLamp(on):
            save.home.lampOn = on
            events.append(.lampChanged(on: on))

        case let .moveToRoom(room):
            var pet = try awakePet(save)
            guard pet.room != room else { return }
            pet.room = room
            save.pet = pet
            events.append(.movedRoom(room))

        case let .claimQuest(questID):
            _ = try hatchedPet(save)
            try claimQuest(questID, transaction: id, &save, at: now, events: &events)

        case let .chooseTalent(talentID):
            _ = try hatchedPet(save)
            try chooseTalent(talentID, &save, at: now, events: &events)

        case let .completeMiniGame(gameID, score, duration, haul):
            var pet = try carePet(save)
            try check(haul, of: gameID, during: duration, save, at: now, tz: tz)
            guard let game = catalog.miniGame(gameID) else { throw GameError.unknownItem(gameID) }
            guard pet.stage >= game.minStage else { throw GameError.stageTooYoung(required: game.minStage) }
            guard duration.isFinite, duration >= game.minDurationSeconds, duration <= game.maxDurationSeconds,
                  score >= 0, Double(score) <= game.maxScorePerSecond * duration + 5 else {
                throw GameError.invalidResult
            }
            touch(&save, now: now, tz: tz)
            pet = save.pet ?? pet
            var record = save.miniGames[gameID] ?? MiniGameRecord()
            let available = charge(record.rewardCharge, since: record.rewardChargeAt ?? now, now: now,
                                   rechargeMinutes: game.rechargeMinutes)
            // Rendimientos decrecientes: jugar siempre da algo, pero no se puede farmear.
            // La diversión se agota juego a juego; las semillas y la XP, entre todos.
            let factor = max(0.25, min(1, available / game.costPerSession))
            record.rewardCharge = max(0, available - game.costPerSession)
            record.rewardChargeAt = now
            let prize = gamePrizeFactor(save, at: now)
            save.gamePrizeCharge = max(0, gamePrizeCharge(save, at: now) - balance.gamePrizes.costPerSession)
            save.gamePrizeChargeAt = now
            let seeds = max(1, Int((min(Double(game.seedsMax), game.seedsBase + game.seedsPerPoint * Double(score)) * prize).rounded()))
            let xp = Int((min(Double(game.xpMax), game.xpBase + game.xpPerPoint * Double(score)) * prize).rounded())
            let newRecord = score > record.bestScore
            if newRecord { record.bestScore = score }
            record.plays += 1
            record.lastPlayedAt = now
            save.miniGames[gameID] = record
            pet.needs.happiness += game.happiness * factor * talent(.gameHappiness, pet)
            pet.needs.stimulation += game.stimulation * factor
            pet.needs.energy = spendEnergy(pet.needs.energy, game.energyCost * talent(.gameEnergy, pet))
            pet.careProfile.bump("play", by: factor)
            notePlay(&pet, at: now)
            pet.traits.nudge(.perseverance, by: 0.12)
            pet.traits.nudge(.curiosity, by: 0.06)
            save.pet = pet
            save.wallet.seeds += seeds
            ledger(&save, id: id, at: now, seeds: seeds, items: [:], reason: "miniGame", source: gameID)
            events.append(.miniGameRewarded(gameID: gameID, seeds: seeds, xp: xp, newRecord: newRecord))
            grantBond(game.bondXP * factor, &save, at: now, events: &events)
            grantXP(xp, &save, at: now, events: &events)
            // Salir perdiendo también es practicar; dejar el juego quieto, no.
            if score > 0 { train(practiceKind(of: gameID), by: factor, &save, at: now, tz: tz, events: &events) }
            keep(haul, &save, at: now, tz: tz, events: &events)
            firstTime(&save, "games", journalKind: "firstGame", now: now)

        case let .buy(itemID, quantity):
            guard (1...99).contains(quantity) else { throw GameError.invalidQuantity }
            guard let price = catalog.price(of: itemID) else { throw GameError.unknownItem(itemID) }
            if catalog.food(itemID)?.basic == true || catalog.food(itemID)?.homemade == true || catalog.toy(itemID)?.basic == true { throw GameError.notNeeded }
            let cost = price * quantity
            guard save.wallet.seeds >= cost else {
                throw GameError.insufficientSeeds(needed: cost, available: save.wallet.seeds)
            }
            let owned = save.inventory[itemID] ?? 0
            guard owned + quantity <= 999 else { throw GameError.invalidQuantity }
            save.wallet.seeds -= cost
            save.inventory[itemID] = owned + quantity
            ledger(&save, id: id, at: now, seeds: -cost, items: [itemID: quantity], reason: "buy", source: itemID)
            events.append(.bought(itemID: itemID, quantity: quantity, cost: cost))

        case let .setCareMode(mode):
            guard mode != save.settings.careMode else { return }
            // El cambio de modo rige desde este instante: el pasado ya se reconcilió con el modo anterior.
            save.settings.careMode = mode
            if mode != .challenge { save.settings.irreversibleLossConsent = false }
            save.lastInteractionAt = now
            refreshAutoCare(&save)
            events.append(.settingsChanged)

        case let .setSleepSchedule(bedtime, wake):
            guard GameEngine.isValidSchedule(bedtime: bedtime, wake: wake) else { throw GameError.invalidSchedule }
            save.settings.bedtimeMinutes = bedtime
            save.settings.wakeMinutes = wake
            events.append(.settingsChanged)

        case let .updateSettings(new):
            var next = new
            // Modo y horario tienen sus propios comandos con validación; aquí no se alteran.
            next.careMode = save.settings.careMode
            next.bedtimeMinutes = save.settings.bedtimeMinutes
            next.wakeMinutes = save.settings.wakeMinutes
            next.ambienceVolume = next.ambienceVolume.clamped(0, 1)
            next.effectsVolume = next.effectsVolume.clamped(0, 1)
            next.voiceVolume = next.voiceVolume.clamped(0, 1)
            next.caretakerName = NameRules.normalize(next.caretakerName) ?? ""
            if next.careMode != .challenge { next.irreversibleLossConsent = false }
            save.settings = next
            events.append(.settingsChanged)

        case let .startPause(hours):
            _ = try hatchedPet(save)
            if let hours {
                guard hours.isFinite, hours > 0, hours <= 24 * 366 else { throw GameError.invalidValue }
                save.pause = PauseState(startedAt: now, endsAt: now.addingTimeInterval(hours * 3600))
            } else {
                save.pause = PauseState(startedAt: now, endsAt: nil)
            }
            events.append(.pauseStarted)

        case .endPause:
            guard save.pause != nil else { return }
            save.pause = nil
            save.lastInteractionAt = now
            refreshAutoCare(&save)
            events.append(.pauseEnded)

        case .leaveShelter:
            var pet = try hatchedPet(save)
            guard pet.status == .sheltered else { throw GameError.notSheltered }
            pet.status = .active
            pet.shelteredSince = nil
            pet.room = .den
            save.pet = pet
            save.lastInteractionAt = now
            refreshAutoCare(&save)
            journal(&save, at: now, "shelterOut", ["name": pet.name])
            events.append(.leftShelter)

        case let .acknowledgeMoment(momentID):
            save.pendingMoments.removeAll { $0.id == momentID }

        case .dismissAwayReport:
            save.awayReport = nil

        case let .setJournalFavorite(entryID, favorite):
            guard let index = save.journal.firstIndex(where: { $0.id == entryID }) else { throw GameError.unknownEntry }
            save.journal[index].isFavorite = favorite

        case let .setJournalNote(entryID, note):
            guard let index = save.journal.firstIndex(where: { $0.id == entryID }) else { throw GameError.unknownEntry }
            save.journal[index].note = String(note.prefix(500))

        case let .markTutorial(flag):
            if !save.tutorialFlags.contains(flag) { save.tutorialFlags.append(flag) }

        case .examine, .treat, .brushTeeth, .clinicCare:
            try applyClinic(command, now: now, tz: tz, &save, &events)

        case let .handCare(kind):
            try apply(kind == .bath ? .bath(quality: 1) : .brushTeeth, id: id, now: now, tz: tz, &save, &events)
            // El cariño de más cuenta lo mismo que el cuidado: si no hacía falta, tampoco suma.
            let useful = events.contains { if case .xpGained = $0 { return true } else { return false } }
            save.pet?.needs.comfort += balance.active.handComfort
            if useful { grantBond(balance.active.handBondXP, &save, at: now, events: &events) }
            events.append(.handCared(kind))

        case .intensiveCare: try intensiveCare(&save, now: now, tz: tz, events: &events)
        case .sayGoodbye: try sayGoodbye(&save, events: &events)

        case .arrangeHome, .buyFurniture, .sellFurniture, .growHome:
            try applyHome(command, &save, at: now, &events)

        case let .debugFind(from):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            guard finds.groups.contains(where: { $0.from.contains(from) }) else { throw GameError.invalidValue }
            let before = events.count
            while events.count == before { lookAround(from, &save, at: now, tz: tz, &events) }

        case let .settleIn(biome):
            guard save.biome == nil, !biome.isEmpty else { return }
            save.biome = biome
        case let .debugSky(force):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            save.skyForced = force
        case let .debugSnowman(on):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            save.yard?.snowman = on ? now : nil

        case .visitAct, .openParcel, .deliver, .dropErrand, .goVisit, .comeHome, .searchHome, .debugGuest, .debugFriend:
            _ = try carePet(save)
            try applyVillage(command, now: now, tz: tz, &save, &events)

        case let .cozy(command):
            try applyCozy(command, now: now, tz: tz, &save, &events)

        case .goOut, .outingSpot, .outingTask, .stallSell, .stallBuy, .endOuting, .debugStory:
            _ = try carePet(save)
            try applyOuting(command, now: now, tz: tz, &save, &events)

        case .tend, .sowPlot, .buySeeds, .wantProject, .askFor:
            _ = try carePet(save)
            try applyLife(command, now: now, tz: tz, &save, &events)

        case .checkIn:
            watch(&save, at: now)
            save.lastInteractionAt = now
            refreshAutoCare(&save)

        case let .debugSetNeed(kind, value):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            guard value.isFinite, var pet = save.pet, pet.hasHatched else { throw GameError.invalidValue }
            pet.needs[kind] = value
            save.pet = pet

        case let .debugGrantXP(amount):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            guard amount > 0, amount <= 1_000_000 else { throw GameError.invalidValue }
            grantXP(amount, &save, at: now, events: &events)

        case let .debugHomeLevel(level):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            var home = dwelling(of: save)
            for rule in homeRules.levels.prefix(level) where rule.cols >= home.plan.cols && rule.rows >= home.plan.rows {
                let old = home.plan
                home.plan = old.grown(cols: rule.cols, rows: rule.rows)
                if let biome = old.shell { for kind in home.plan.settle(in: biome, catalog.home, from: old) { home.stock[kind, default: 0] += 1 } } else if home.plan != old { home.plan = home.plan.hugging(old, catalog.home) }
            }
            home.level = max(1, min(homeRules.levels.count, level)); home.work = nil
            home.review(catalog.home, homeRules)
            save.home.dwelling = home
        case let .debugGrantSeeds(amount):
            guard allowsDebugCommands else { throw GameError.debugOnly }
            guard amount > 0, amount <= 1_000_000 else { throw GameError.invalidValue }
            save.wallet.seeds += amount
            ledger(&save, id: id, at: now, seeds: amount, items: [:], reason: "debug", source: "debug")
        }
    }

    /// El juego cansa, pero nunca empuja la energía a zona crítica.
    private func spendEnergy(_ energy: Double, _ cost: Double) -> Double {
        let floor = balance.needs.criticalThreshold + 4
        return energy <= floor ? energy : max(floor, energy - cost)
    }

    /// ¿Puede jugar ahora? Lo consulta la interfaz antes de abrir un juego.
    public func canPlay(_ pet: Pet) -> Bool {
        pet.hasHatched && pet.status == .active && pet.vital?.graveSince == nil && !pet.sleep.isAsleep && pet.needs.energy >= balance.play.minEnergy
    }

    func claimPeek(_ save: GameSave, _ key: String) -> Bool {
        !save.claimedKeys.contains(key)
    }
}
