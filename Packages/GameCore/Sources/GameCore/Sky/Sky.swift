#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum Season: String, Codable, CaseIterable, Sendable { case spring, summer, autumn, winter }

/// Cómo pasan las estaciones: con el calendario del norte, con el del sur o a una por semana.
public enum SeasonMode: String, Codable, CaseIterable, Sendable { case north, south, brisk }

public enum SkyKind: String, Codable, CaseIterable, Sendable { case sunny, cloudy, rain, fog, wind, snow, rainbow }

/// Tiempo fijado para pruebas y rodajes: solo lo acepta un motor en modo depuración.
public struct SkyForce: Codable, Equatable, Sendable {
    public var season: Season
    public var kind: SkyKind
    /// Nieve en el suelo, de 0 a 1.
    public var snow: Double
    public var strength: Double
    public init(season: Season, kind: SkyKind, snow: Double = 0, strength: Double = 1) { self.season = season; self.kind = kind; self.snow = snow; self.strength = strength }
}

extension Balance {
    /// El tiempo que hace. Sale de la partida, el bioma y la hora: ni internet ni ubicación, y repetir el cálculo da lo mismo.
    public struct SkyRules: Codable, Sendable {
        public var blockHours: Double
        /// De que un rato siga como el anterior.
        public var persist: Double
        /// Peso de cada tiempo según la estación, y lo que lo cambia el bioma.
        public var weights: [String: [String: Double]]
        public var biomes: [String: [String: Double]]
        /// La niebla es cosa de primera hora.
        public var fogDawn: Double
        public var fogDay: Double
        public var rainbow: Double
        public var rainbowMinutes: Double
        /// Lo que tarda la lluvia en calar la tierra.
        public var soakMinutes: Double
        /// Horas de nevada para cubrirlo todo, horas que tarda en irse y lo mismo si llueve.
        public var snowHours: Double
        public var meltHours: [String: Double]
        public var rainMeltHours: Double
        /// Horas que duran los charcos.
        public var puddleHours: Double
        /// Un cultivo en su estación crece más deprisa.
        public var inSeason: Double
        /// Cuánto tira salir con cada tiempo.
        public var outside: [String: Double]
        /// Sitios al aire libre.
        public var outdoors: [String]
        /// De que, buscando, el sobre sea del cultivo de la estación.
        public var seasonSeed: Double

        func validate() -> [String] {
            var out: [String] = []
            for season in Season.allCases {
                guard let row = weights[season.rawValue] else { out.append("tiempo: falta \(season.rawValue)"); continue }
                if row.values.reduce(0, +) <= 0 || row.keys.contains(where: { SkyKind(rawValue: $0) == nil || $0 == "rainbow" }) { out.append("tiempo: \(season.rawValue)") }
                if (meltHours[season.rawValue] ?? 0) <= 0 { out.append("tiempo: deshielo de \(season.rawValue)") }
            }
            if blockHours <= 0 || persist < 0 || persist > 0.9 || snowHours <= 0 || rainMeltHours <= 0 || puddleHours <= 0 || inSeason < 1 || soakMinutes <= 0 { out.append("tiempo: tramos imposibles") }
            for row in biomes.values where row.keys.contains(where: { SkyKind(rawValue: $0) == nil }) { out.append("tiempo: bioma") }
            return out
        }
    }
}

/// Un rato con el mismo tiempo.
public struct Spell: Equatable, Sendable {
    public var kind: SkyKind
    public var from: Date
    public var until: Date
    public var strength: Double
}

public struct SkyReport: Codable, Equatable, Sendable {
    public struct Next: Codable, Equatable, Sendable {
        public var kind: SkyKind
        public var hours: Double
    }
    public var season: Season
    public var kind: SkyKind
    public var strength: Double
    /// Nieve acumulada y charcos, de 0 a 1.
    public var snow: Double
    public var wet: Double
    public var secondsLeft: Double
    /// Lo que viene después.
    public var next: [Next]
    /// Días que quedan de estación, y la siguiente.
    public var daysLeft: Int
    public var after: Season
    public var snowman: Bool
}

extension GameEngine {
    var skyRules: Balance.SkyRules { balance.sky }

    // MARK: Estaciones

    public func season(at t: Date, _ save: GameSave, _ tz: TimeZone) -> Season { save.skyForced?.season ?? GameEngine.season(at: t, save.settings.seasons ?? .north, tz) }

    static func season(at t: Date, _ mode: SeasonMode, _ tz: TimeZone) -> Season {
        let day = dayIndex(t, tz)
        if mode == .brisk { return Season.allCases[((weekIndex(day: day) % 4) + 4) % 4] }
        // Meses del calendario: marzo abre la primavera del norte.
        let index = ((month(day: day) + 9) % 12) / 3
        return Season.allCases[mode == .north ? index : (index + 2) % 4]
    }
    /// Mes, de 1 a 12, de un día contado desde 1970.
    static func month(day: Int) -> Int {
        let z = day + 719468, era = (z >= 0 ? z : z - 146096) / 146097, doe = z - era * 146097
        let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365, doy = doe - (365 * yoe + yoe / 4 - yoe / 100), mp = (5 * doy + 2) / 153
        return mp < 10 ? mp + 3 : mp - 9
    }
    private func seasonEnd(_ t: Date, _ save: GameSave, _ tz: TimeZone) -> (days: Int, next: Season) {
        let now = season(at: t, save, tz)
        for day in 1...100 { let then = season(at: t.addingTimeInterval(Double(day) * 86400), save, tz); if then != now { return (day, then) } }
        return (100, now)
    }

    // MARK: Tiempo

    /// Donde vive.
    func biome(of save: GameSave) -> String { save.biome ?? "" }

    private func skySeed(_ save: GameSave, _ biome: String) -> SeededRNG { SeededRNG(seed: StableHash.fnv1a(save.gameID.uuidString)).derived("sky:" + biome) }

    private func edge(_ block: Int, _ root: SeededRNG) -> Date {
        var rng = root.derived("edge\(block)")
        let hours = skyRules.blockHours
        return Date(timeIntervalSince1970: (Double(block) + (rng.nextDouble() - 0.5) * 0.5) * hours * 3600)
    }

    private func pick(_ block: Int, _ root: SeededRNG, _ biome: String, _ save: GameSave, _ tz: TimeZone) -> (SkyKind, Double) {
        var b = block, guardrail = 0
        while guardrail < 6 { var again = root.derived("keep\(b)"); guard again.chance(skyRules.persist) else { break }; b -= 1; guardrail += 1 }
        var rng = root.derived("kind\(b)")
        let start = Date(timeIntervalSince1970: Double(block) * skyRules.blockHours * 3600), row = skyRules.weights[season(at: start, save, tz).rawValue] ?? [:], local = skyRules.biomes[biome] ?? [:]
        let hour = GameEngine.localMinutes(start, tz) / 60
        let table = SkyKind.allCases.map { kind -> Double in (row[kind.rawValue] ?? 0) * (local[kind.rawValue] ?? 1) * (kind == .fog ? (hour >= 3 && hour < 10 ? skyRules.fogDawn : skyRules.fogDay) : 1) }
        var roll = rng.nextDouble() * table.reduce(0, +)
        for (i, w) in table.enumerated() { roll -= w; if roll < 0, w > 0 { return (SkyKind.allCases[i], 0.55 + 0.45 * rng.nextDouble()) } }
        return (.sunny, 1)
    }

    /// Los ratos seguidos que hay entre dos momentos, ya unidos los iguales y con el arcoíris tras la lluvia.
    func spells(from: Date, to: Date, biome: String, _ save: GameSave, _ tz: TimeZone) -> [Spell] {
        if let force = save.skyForced { return [Spell(kind: force.kind, from: from.addingTimeInterval(-86400 * 30), until: to.addingTimeInterval(86400 * 30), strength: force.strength)] }
        let root = skySeed(save, biome), hours = skyRules.blockHours, first = Int((from.timeIntervalSince1970 / 3600 / hours).rounded(.down)) - 2, last = Int((to.timeIntervalSince1970 / 3600 / hours).rounded(.down)) + 2
        var out: [Spell] = []
        for block in first...last {
            let (kind, strength) = pick(block, root, biome, save, tz), start = edge(block, root), end = edge(block + 1, root)
            if let previous = out.last {
                if previous.kind == kind { out[out.count - 1].until = end; continue }
                var luck = root.derived("rainbow\(block)")
                if previous.kind == .rain, kind == .sunny || kind == .wind, luck.chance(skyRules.rainbow) {
                    let mid = start.addingTimeInterval(skyRules.rainbowMinutes * 60)
                    out.append(Spell(kind: .rainbow, from: start, until: mid, strength: 1))
                    out.append(Spell(kind: kind, from: mid, until: end, strength: strength))
                    continue
                }
            }
            out.append(Spell(kind: kind, from: start, until: end, strength: strength))
        }
        return out.filter { $0.until > from && $0.from < to }
    }

    func spell(at t: Date, biome: String, _ save: GameSave, _ tz: TimeZone) -> Spell {
        spells(from: t, to: t.addingTimeInterval(1), biome: biome, save, tz).first ?? Spell(kind: .sunny, from: t, until: t.addingTimeInterval(3600), strength: 1)
    }

    /// Nieve en el suelo y charcos: lo que ha caído en los últimos días menos lo que se ha ido.
    func ground(at t: Date, biome: String, _ save: GameSave, _ tz: TimeZone) -> (snow: Double, wet: Double) {
        if let force = save.skyForced { return (force.snow, force.kind == .rain || force.kind == .rainbow ? 1 : 0) }
        var snow = 0.0, wet = 0.0
        for spell in spells(from: t.addingTimeInterval(-5 * 86400), to: t, biome: biome, save, tz) {
            let hours = min(t, spell.until).timeIntervalSince(max(t.addingTimeInterval(-5 * 86400), spell.from)) / 3600
            guard hours > 0 else { continue }
            let thaw = skyRules.meltHours[season(at: spell.from, save, tz).rawValue] ?? 6
            switch spell.kind {
            case .snow: snow = min(1, snow + hours * spell.strength / skyRules.snowHours); wet = max(0, wet - hours / skyRules.puddleHours)
            case .rain: snow = max(0, snow - hours / skyRules.rainMeltHours); wet = min(1, wet + hours * 60 / skyRules.soakMinutes)
            default: snow = max(0, snow - hours / thaw); wet = max(0, wet - hours / skyRules.puddleHours)
            }
        }
        return (snow, wet)
    }

    // MARK: La lluvia riega

    /// Cuándo cala y cuándo para la próxima lluvia.
    func skyBoundaries(_ save: GameSave, at t: Date, _ tz: TimeZone) -> [Date] {
        guard save.biome != nil, save.yard != nil else { return [] }
        let soak = skyRules.soakMinutes * 60
        return spells(from: t, to: t.addingTimeInterval(36 * 3600), biome: biome(of: save), save, tz).filter { $0.kind == .rain }.flatMap { [$0.from.addingTimeInterval(soak), $0.until] }.filter { $0 > t }
    }

    func settleSky(_ save: inout GameSave, at t: Date, _ tz: TimeZone) -> Bool {
        guard save.biome != nil, var yard = save.yard else { return false }
        let home = biome(of: save)
        if yard.snowman != nil, ground(at: t, biome: home, save, tz).snow < 0.08 { yard.snowman = nil; save.yard = yard; return true }
        let past = spell(at: t.addingTimeInterval(-1), biome: home, save, tz)
        guard past.kind == .rain, t >= past.from.addingTimeInterval(skyRules.soakMinutes * 60) else { return false }
        // Al parar deja la tierra empapada; mientras cae, basta con que no se seque.
        let over = t >= past.until, changed = yard.plots.indices.filter { i in
            let plot = yard.plots[i]
            guard plot.tilled || plot.crop != nil, plot.wateredAt.map({ $0 < t }) ?? true else { return false }
            return over || moisture(plot, at: t) < 0.9
        }
        guard !changed.isEmpty else { return false }
        for i in changed { soak(&yard.plots[i], at: t) }
        save.yard = yard
        return true
    }

    // MARK: Lectura

    /// El tiempo donde esté: en casa o en la del vecino al que visita.
    public func skyReport(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> SkyReport? {
        guard save.biome != nil, save.pet != nil else { return nil }
        let place = save.village?.trip.flatMap { neighbour($0.who)?.biome } ?? biome(of: save), away = save.village?.trip != nil
        let list = spells(from: now, to: now.addingTimeInterval(24 * 3600), biome: place, save, tz), here = list[0], floor = ground(at: now, biome: place, save, tz), end = seasonEnd(now, save, tz)
        return SkyReport(season: season(at: now, save, tz), kind: here.kind, strength: here.strength, snow: floor.snow, wet: floor.wet, secondsLeft: max(0, here.until.timeIntervalSince(now)),
                         next: list.dropFirst().filter { $0.kind != .rainbow }.prefix(3).map { .init(kind: $0.kind, hours: $0.from.timeIntervalSince(now) / 3600) },
                         daysLeft: end.days, after: end.next, snowman: !away && save.yard?.snowman != nil)
    }
}
