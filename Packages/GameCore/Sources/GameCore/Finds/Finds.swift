#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

extension Balance {
    /// Lo que trae de sus paseos y tareas: series de seis, de lo corriente a lo que se ve una vez en la vida.
    public struct FindRules: Codable, Sendable {
        public struct Item: Codable, Equatable, Sendable {
            public var id: String
            /// 0 corriente, 1 poco común, 2 raro, 3 extraordinario.
            public var rarity: Int
        }
        public struct Group: Codable, Equatable, Sendable {
            public var id: String
            public var craft: Craft
            /// Actividades en las que puede aparecer algo de la serie. `hunt` es buscar en casa de un vecino.
            public var from: [String]
            /// Pieza para la casa al completarla.
            public var prize: String
            public var items: [Item]
            /// Solo aparece en esta estación, todos los años.
            public var season: Season?
        }

        /// Reparto por rareza cuando aparece algo.
        public var shares: [Double]
        /// Hallazgos seguidos sin nada raro tras los que el siguiente lo es seguro.
        public var pity: Int
        /// Probabilidad de que una actividad deje algo, y lo que sube por cada nivel del oficio.
        public var chance: Double
        public var perCraft: Double
        public var hunt: Double
        /// Semillas por algo nuevo y por algo repetido, según la rareza.
        public var seeds: [Int]
        public var again: [Int]
        public var xp: [Int]
        /// Lo que se aprende de más en el oficio de una serie completa.
        public var masteryBonus: Double
        public var groups: [Group]

        public func validate(_ catalog: Catalog, _ life: LifeRules) -> [String] {
            var out: [String] = []
            if [shares.count, seeds.count, again.count, xp.count] != [4, 4, 4, 4] || abs(shares.reduce(0, +) - 1) > 0.001 { out.append("hallazgos: reparto") }
            let ids = groups.flatMap(\.items).map(\.id)
            if Set(ids).count != ids.count { out.append("hallazgos: repetidos") }
            for group in groups {
                if catalog.home.item(group.prize) == nil { out.append("hallazgos: premio \(group.prize)") }
                for name in group.from where !["hunt", "forest", "beach", "market"].contains(name) && !life.activities.contains(where: { $0.id == name }) { out.append("hallazgos: actividad \(name)") }
                if Set(group.items.map(\.rarity)) != [0, 1, 2, 3] { out.append("hallazgos: rarezas de \(group.id)") }
            }
            return out
        }
    }

    /// Lo que se recibe al subir de nivel.
    public struct LevelGifts: Codable, Equatable, Sendable {
        public var seeds: Int
        public var perLevel: Double
        /// Cada cuántos niveles llega un sobre de semillas y cada cuántos, una pieza para la casa.
        public var packetEvery: Int
        public var pieceEvery: Int
        public var pieceBudget: Int
    }
}

public struct Found: Codable, Equatable, Sendable {
    public var count: Int
    public var at: Date
}

public struct FindsState: Codable, Equatable, Sendable {
    /// Azar propio: coleccionar no altera ninguna otra decisión del juego.
    public var rng: SeededRNG
    public var got: [String: Found] = [:]
    /// Hallazgos desde el último raro.
    public var dry = 0
    public var done: [String: Date] = [:]
}

public struct FindsReport: Codable, Equatable, Sendable {
    public struct Item: Codable, Equatable, Sendable {
        /// Vacío mientras no se haya visto nunca.
        public var id: String?
        public var rarity: Int
        public var count: Int
        public var at: Date?
    }
    public struct Group: Codable, Equatable, Sendable {
        public var id: String
        public var craft: String
        public var from: [String]
        public var prize: String
        public var got: Int
        public var done: Bool
        public var items: [Item]
        /// De qué estación es, y si ahora se puede encontrar.
        public var season: String?
        public var open: Bool
    }
    public var got: Int
    public var total: Int
    public var masteryBonus: Double
    public var groups: [Group]
}

extension GameEngine {
    var finds: Balance.FindRules { balance.finds }

    public func findsReport(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> FindsReport? {
        guard !finds.groups.isEmpty, save.pet != nil else { return nil }
        let got = save.finds?.got ?? [:], today = season(at: now, save, tz)
        let groups = finds.groups.map { group in
            FindsReport.Group(id: group.id, craft: group.craft.rawValue, from: group.from, prize: group.prize, got: group.items.filter { got[$0.id] != nil }.count, done: save.finds?.done[group.id] != nil,
                              items: group.items.map { item in FindsReport.Item(id: got[item.id] == nil ? nil : item.id, rarity: item.rarity, count: got[item.id]?.count ?? 0, at: got[item.id]?.at) },
                              season: group.season?.rawValue, open: group.season == nil || group.season == today)
        }
        return FindsReport(got: groups.reduce(0) { $0 + $1.got }, total: groups.reduce(0) { $0 + $1.items.count }, masteryBonus: finds.masteryBonus, groups: groups)
    }

    /// Una serie completa enseña: su oficio avanza algo más deprisa.
    func findBoost(_ craft: Craft, _ save: GameSave) -> Double {
        let done = finds.groups.filter { $0.craft == craft && save.finds?.done[$0.id] != nil }.count
        return 1 + finds.masteryBonus * Double(done)
    }

    /// Al terminar algo, a veces vuelve con un hallazgo.
    func lookAround(_ activity: String, _ save: inout GameSave, at t: Date, tz: TimeZone, _ events: inout [GameEvent]) {
        guard cozy == nil, let pet = save.pet, pet.hasHatched else { return }
        let today = season(at: t, save, tz), options = finds.groups.filter { $0.from.contains(activity) && ($0.season == nil || $0.season == today) }
        guard !options.isEmpty else { return }
        var state = save.finds ?? FindsState(rng: SeededRNG(seed: pet.genome.seed).derived("finds"))
        defer { save.finds = state }
        let group = options[state.rng.nextInt(in: 0...(options.count - 1))]
        let chance = activity == "hunt" ? finds.hunt : balance.outings.places.contains { $0.id == activity } ? balance.outings.findChance : finds.chance + finds.perCraft * Double(craftLevel(group.craft, pet))
        guard state.rng.chance(chance) else { return }
        var roll = state.rng.nextDouble(), rarity = 0
        if state.dry >= finds.pity { roll = 1 - (finds.shares[2] + finds.shares[3]) * roll }
        for (i, share) in finds.shares.enumerated() { rarity = i; roll -= share; if roll < 0 { break } }
        guard let item = state.rng.pick(group.items.filter { $0.rarity == rarity }) else { return }
        state.dry = rarity >= 2 ? 0 : state.dry + 1
        let first = state.got[item.id] == nil
        state.got[item.id] = Found(count: (state.got[item.id]?.count ?? 0) + 1, at: state.got[item.id]?.at ?? t)
        let seeds = first ? finds.seeds[rarity] : finds.again[rarity]
        give(Reward(.seeds, item.id, seeds), &save, at: t, reason: "find")
        events.append(.found(id: item.id, rarity: rarity, first: first, seeds: seeds))
        guard first else { return }
        journal(&save, at: t, "find", ["find": item.id, "rarity": String(rarity)])
        if rarity >= 2 { moment(&save, at: t, "find", ["find": item.id, "rarity": String(rarity)]) }
        grantXP(finds.xp[rarity], &save, at: t, events: &events)
        if state.done[group.id] == nil, group.items.allSatisfy({ state.got[$0.id] != nil }) {
            state.done[group.id] = t
            give(Reward(.piece, group.prize, 1), &save, at: t, reason: "findGroup")
            journal(&save, at: t, "findGroup", ["group": group.id, "piece": group.prize])
            moment(&save, at: t, "findGroup", ["group": group.id, "piece": group.prize])
            events.append(.findGroupDone(id: group.id, piece: group.prize))
        }
    }

    // MARK: Regalos de nivel

    /// Qué llega con un nivel. El azar sale de la criatura y del nivel: repetir el cálculo da lo mismo.
    public func levelGifts(_ level: Int, _ save: GameSave) -> [Reward] {
        let rules = balance.levelGifts
        var out = [Reward(.seeds, "level:\(level)", rules.seeds + Int(rules.perLevel * Double(level)))]
        guard let pet = save.pet else { return out }
        var rng = SeededRNG(seed: pet.genome.seed).derived("level\(level)")
        if level % rules.packetEvery == 0, let crop = rng.pick(balance.life.crops.filter { $0.season == nil && $0.level <= max(2, craftLevel(.garden, pet) + 1) }) { out.append(Reward(.packet, crop.id, 2)) }
        if level % rules.pieceEvery == 0, !catalog.home.items.isEmpty {
            let home = dwelling(of: save), budget = rules.pieceBudget * level
            let pool = catalog.home.items.filter { $0.price <= budget && $0.price >= budget / 5 && $0.slot != .window }, new = pool.filter { home.owned($0.id) == 0 }
            if let piece = rng.pick(new.isEmpty ? pool : new) { out.append(Reward(.piece, piece.id, 1)) }
        }
        return out
    }
}
