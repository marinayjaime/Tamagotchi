#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Lo que se lleva de una partida además de las semillas.
public struct GameHaul: Codable, Equatable, Sendable {
    public var fish: [FishCatch] = []
    public var dish: HandDish?
    public var song: SongHaul?
    public init(fish: [FishCatch] = [], dish: HandDish? = nil, song: SongHaul? = nil) { self.fish = fish; self.dish = dish; self.song = song }
}
public struct SongHaul: Codable, Equatable, Sendable {
    public var seed: UInt64
    public var stars: Int
    public init(seed: UInt64, stars: Int) { self.seed = seed; self.stars = stars }
}

/// Cuaderno de pesca, recetas que se pueden hacer ahora y canciones, para las tarjetas de cada juego.
public struct ActiveReport: Codable, Equatable, Sendable {
    public struct Fish: Codable, Equatable, Sendable {
        public var id: String
        /// Nada hasta que se saca el primero.
        public var count: Int
        public var best: Double
        /// Puede picar ahora mismo.
        public var here: Bool
        public var seasons: [String]
        public var skies: [String]
        public var night: Bool?
    }
    public struct Dish: Codable, Equatable, Sendable {
        public var food: String
        public var uses: [String: Int]
        /// Lo que se corta, en orden.
        public var ready: Bool
        public var level: Int
        public var times: Int
    }
    public struct Tune: Codable, Equatable, Sendable {
        /// La semilla va como texto: no cabe exacta en un número de JavaScript.
        public var seed: String
        public var stars: Int
        /// [rana, segundo] de cada nota.
        public var notes: [[Double]]
    }
    public var fish: [Fish]
    public var dishes: [Dish]
    public var songs: [Tune]
    public var songsMax: Int
    public var beat: Double
}

extension GameEngine {
    private var active: Balance.ActiveRules { balance.active }
    private func isDark(_ now: Date, _ tz: TimeZone) -> Bool { [.dusk, .night].contains(DayPhase.phase(forLocalMinutes: GameEngine.localMinutes(now, tz))) }

    func waters(_ save: GameSave, at now: Date, tz: TimeZone) -> [Balance.FishingRules.Species] {
        active.fishing.open(season: season(at: now, save, tz), sky: skyReport(of: save, at: now, timeZone: tz)?.kind ?? .sunny, night: isDark(now, tz))
    }

    /// Recetas que sabe hacer y para las que hay de todo.
    func cookable(_ food: String, _ save: GameSave) -> Balance.LifeRules.Recipe? {
        guard let pet = save.pet, let recipe = balance.life.recipes.first(where: { $0.food == food }), recipe.level <= craftLevel(.cook, pet),
              (save.inventory[food] ?? 0) < balance.life.foodMax else { return nil }
        return hasAll(recipe, save) ? recipe : nil
    }
    private func ingredient(_ crop: String) -> String { balance.life.crops.first { $0.id == crop }?.food ?? crop }
    private func hasAll(_ recipe: Balance.LifeRules.Recipe, _ save: GameSave) -> Bool { recipe.uses.allSatisfy { (save.inventory[ingredient($0.key)] ?? 0) >= $0.value } }

    /// Empieza una partida. `pick`: la receta o la canción elegida.
    public func startMiniGame(_ id: String, seed: UInt64, in save: GameSave, at now: Date, timeZone tz: TimeZone, pick: String? = nil) -> (any MiniGameSession)? {
        switch id {
        case FishingGame.gameID:
            return FishingGame(seed: seed, rules: active.fishing, season: season(at: now, save, tz), sky: skyReport(of: save, at: now, timeZone: tz)?.kind ?? .sunny,
                               night: isDark(now, tz), known: (save.fishBook ?? [:]).mapValues(\.best))
        case ChoirGame.gameID:
            return ChoirGame(seed: pick.flatMap(UInt64.init) ?? seed, rules: active.choir)
        case CookGame.gameID:
            guard let pick else { return CookGame(seed: seed, rules: active.cooking, dish: nil, items: [], level: 0) }
            guard let recipe = cookable(pick, save) else { return nil }
            let items = recipe.uses.sorted { $0.key < $1.key }.flatMap { Array(repeating: ingredient($0.key), count: $0.value) }
            return CookGame(seed: seed, rules: active.cooking, dish: pick, items: items, level: recipe.level)
        default: return startMiniGame(id, seed: seed, for: save.pet)
        }
    }

    func practiceKind(of gameID: String) -> PracticeKind {
        switch gameID {
        case RainGame.gameID: return .rainGame
        case PulseGame.gameID: return .rhythm
        case FishingGame.gameID: return .fishing
        case CookGame.gameID: return .cooking
        case ChoirGame.gameID: return .choir
        default: return .puzzle
        }
    }

    /// Lo que dice traer tiene que ser posible.
    func check(_ haul: GameHaul, of gameID: String, during seconds: Double, _ save: GameSave, at now: Date, tz: TimeZone) throws {
        guard haul.fish.isEmpty || gameID == FishingGame.gameID, haul.dish == nil || gameID == CookGame.gameID, haul.song == nil || gameID == ChoirGame.gameID else { throw GameError.invalidResult }
        guard Double(haul.fish.count) <= seconds / 3 else { throw GameError.invalidResult }
        for item in haul.fish {
            // Pudo cambiar el tiempo durante la partida: basta con que la especie exista y la talla sea suya.
            guard let s = active.fishing.species.first(where: { $0.id == item.species }), item.size >= s.sizeMin - 0.05, item.size <= s.sizeMax + 0.05 else { throw GameError.invalidResult }
        }
        if let dish = haul.dish { guard (0...3).contains(dish.stars), cookable(dish.food, save) != nil else { throw GameError.invalidResult } }
        if let song = haul.song { guard (0...3).contains(song.stars) else { throw GameError.invalidResult } }
    }

    func keep(_ haul: GameHaul, _ save: inout GameSave, at now: Date, tz: TimeZone, events: inout [GameEvent]) {
        for item in haul.fish {
            var book = save.fishBook ?? [:]
            let new = book[item.species] == nil
            var record = book[item.species] ?? FishRecord(firstAt: now)
            record.count += 1
            record.best = max(record.best, item.size)
            book[item.species] = record
            save.fishBook = book
            events.append(.fishNoted(species: item.species, size: item.size, new: new))
            if new { journal(&save, at: now, "firstFish", ["fish": item.species]) }
        }
        if let song = haul.song, song.stars > 0 {
            var songs = save.songs ?? []
            let old = songs.firstIndex { $0.seed == song.seed }
            if let old { songs[old].stars = max(songs[old].stars, song.stars); songs[old].at = now }
            else {
                songs.append(Song(seed: song.seed, stars: song.stars, at: now))
                // Se olvida la menos lucida, no la más vieja.
                if songs.count > active.choir.songsMax, let worst = songs.indices.dropLast().min(by: { (songs[$0].stars, songs[$0].at) < (songs[$1].stars, songs[$1].at) }) { songs.remove(at: worst) }
            }
            save.songs = songs
            events.append(.songLearned(stars: song.stars, new: old == nil))
        }
        if let dish = haul.dish, let recipe = cookable(dish.food, save), var pet = save.pet {
            for (key, cost) in recipe.uses { save.inventory[ingredient(key), default: 0] -= cost }
            let amount = 1 + (craftLevel(.cook, pet) >= 6 ? 1 : 0) + (dish.stars == 3 ? 1 : 0)
            save.inventory[dish.food] = min(balance.life.foodMax, (save.inventory[dish.food] ?? 0) + amount)
            var yard = save.yard ?? YardState()
            if yard.cooked[dish.food] == nil { journal(&save, at: now, "firstDish", ["food": dish.food]) }
            yard.cooked[dish.food, default: 0] += amount
            save.yard = yard
            // Cocinando juntas también aprende el oficio.
            let was = craftLevel(.cook, pet)
            pet.life?.minutes[Craft.cook.rawValue, default: 0] += active.cooking.craftMinutes
            save.pet = pet
            let level = craftLevel(.cook, pet)
            events.append(.dishMade(food: dish.food, stars: dish.stars, amount: amount))
            if level > was {
                journal(&save, at: now, "craft", ["craft": Craft.cook.rawValue, "level": String(level)])
                events.append(.craftLevel(craft: .cook, level: level))
                grantXP(balance.life.craftXP, &save, at: now, events: &events)
            }
        }
    }

    /// Empieza a bañarla o a cepillarla con el dedo, si toca.
    public func startHandCare(_ kind: HandCare.Kind, seed: UInt64, in save: GameSave, at now: Date) -> HandCare? {
        guard let pet = try? awakePet(save) else { return nil }
        switch kind {
        case .bath: return HandCare(kind: .bath, rules: active.bath, grime: 1 - pet.needs.hygiene / 100, seed: seed)
        case .teeth:
            guard canBrushTeeth(save, at: now) else { return nil }
            return HandCare(kind: .teeth, rules: active.teeth, grime: 0.3 + 0.2 * Double(pet.clinic?.sweetsSinceBrushing ?? 0), seed: seed)
        }
    }

    public func activeReport(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> ActiveReport? {
        guard let pet = save.pet, pet.hasHatched else { return nil }
        let here = Set(waters(save, at: now, tz: tz).map(\.id)), level = craftLevel(.cook, pet)
        return ActiveReport(
            fish: active.fishing.species.map { s in
                let r = save.fishBook?[s.id]
                return .init(id: s.id, count: r?.count ?? 0, best: r?.best ?? 0, here: here.contains(s.id), seasons: (s.seasons ?? []).map(\.rawValue), skies: (s.skies ?? []).map(\.rawValue), night: s.night)
            },
            dishes: balance.life.recipes.filter { $0.level <= level }.map { r in
                .init(food: r.food, uses: Dictionary(uniqueKeysWithValues: r.uses.map { (ingredient($0.key), $0.value) }), ready: cookable(r.food, save) != nil, level: r.level, times: save.yard?.cooked[r.food] ?? 0)
            },
            songs: (save.songs ?? []).map { song in .init(seed: String(song.seed), stars: song.stars, notes: ChoirGame.melody(song.seed, beat: active.choir.beat).map { [Double($0.frog), ($0.time * 1000).rounded() / 1000] }) },
            songsMax: active.choir.songsMax, beat: active.choir.beat)
    }
}
