#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// NIDO es un libro de escenas fijas: nadie camina. Esto decide en qué se encuentra a cada cual a una hora dada.
public struct Vignette: Codable, Equatable, Sendable {
    /// Qué hace, con qué en la mano y la secuencia que repite sin moverse del sitio.
    public var act: String, hold: String?, beats: [String]
    /// Cuál de sus sitios ocupa: 0 es el principal.
    public var spot: Int
    /// El rato al que pertenece. Mientras no cambie, volver a abrir enseña lo mismo.
    public var turn: Int
    /// La ilustración entera que lo cuenta, si Codex la ha dibujado. Va tal cual: sin caras encima, sin nada en la mano y sin doblarla.
    public var pose: String?
}

extension CozyRules {
    /// Lo que hacen los vecinos y la criatura cuando se está fuera de casa.
    public struct Folk: Codable, Sendable {
        public struct Act: Codable, Sendable, Identifiable {
            public var id: String, hold: String?, beats: [String]
            /// Dónde: `home`, `shop`, `out` (o uno solo: `plaza`, `forest`, `beach`) y `visit` (la criatura, de visita).
            public var at: [String]
            /// Horas en las que apetece, [desde, hasta). Pasadas las 24, sigue en la madrugada. Sin horas, siempre.
            public var hours: [[Double]]?
            public var weight: Double
            /// Solo se hace a esas horas, y entonces casi siempre: dormir de noche.
            public var firm: Bool?
        }
        /// Una ilustración propia de alguien, con sus sitios y sus horas.
        public struct Pose: Codable, Sendable, Identifiable {
            public var id: String
            /// Como en `Act`. Sentado o de rodillas, solo donde hay suelo libre: nunca detrás de un mostrador.
            public var at: [String]
            public var hours: [[Double]]?
            public var weight: Double
            public var firm: Bool?
            /// Con los ojos cerrados: no tiene conversación.
            public var asleep: Bool?
            /// Solo se le ve así cuando ya se le ha visitado estas veces.
            public var after: Int?
        }
        /// Lo que dura cada rato, en minutos.
        public var minutes: Double
        /// Cuánto pesa lo que va con el carácter de cada uno.
        public var taste: Double
        public var acts: [Act]
        public var tastes: [String: [String]]
        /// Las ilustraciones de cada cual; `yo` es la criatura cuando está fuera de casa.
        public var poses: [String: [Pose]]
        /// De cada cien ratos, en cuántos se le ve en una de sus ilustraciones: los vecinos y la criatura.
        public var share: [Double]
    }
    /// El día de la criatura: cuánto dura cada cosa y a qué horas le apetece más.
    public struct Routine: Codable, Sendable {
        public var minutes: [Double], factor: Double, hours: [String: [[Double]]]
    }

    static func within(_ hours: [[Double]], _ hour: Double) -> Bool { hours.contains { $0.count == 2 && (hour >= $0[0] && hour < $0[1] || hour + 24 >= $0[0] && hour + 24 < $0[1]) } }

    func scenesProblems(_ balance: Balance) -> [String] {
        var out: [String] = []
        if folk.minutes < 10 || folk.taste < 1 || routine.minutes.count != 2 || routine.minutes[0] < 10 || routine.minutes[1] < routine.minutes[0] || routine.factor < 1 { out.append("escenas: ritmo") }
        let ids = Set(folk.acts.map(\.id)), folkIDs = Set(balance.village.neighbours.map(\.id))
        for act in folk.acts where act.beats.isEmpty || act.at.isEmpty || act.weight <= 0 || act.beats.contains(where: { $0.hasPrefix("Walk") || $0.hasPrefix("Run") }) { out.append("escenas: \(act.id)") }
        for (who, likes) in folk.tastes where !folkIDs.contains(who) || !likes.allSatisfy(ids.contains) { out.append("escenas: gustos de \(who)") }
        for id in folkIDs where folk.tastes[id] == nil { out.append("escenas: \(id) sin gustos") }
        if folk.share.count != 2 || !folk.share.allSatisfy({ $0 > 0 && $0 < 100 }) { out.append("escenas: reparto") }
        for (who, poses) in folk.poses {
            if who != "yo", !folkIDs.contains(who) { out.append("escenas: poses de \(who)") }
            for pose in poses where pose.at.isEmpty || pose.weight <= 0 || pose.after ?? 0 < 0 || pose.id.isEmpty { out.append("escenas: \(who).\(pose.id)") }
        }
        for id in folkIDs where folk.poses[id]?.isEmpty ?? true { out.append("escenas: \(id) sin ilustraciones") }
        for id in routine.hours.keys where !balance.life.activities.contains(where: { $0.id == id }) { out.append("escenas: rutina \(id)") }
        // A cualquier hora hay algo que hacer en cada sitio.
        for place in ["home", "shop", "out", "visit"] { for hour in 0..<24 where !folk.acts.contains(where: { $0.at.contains(place) && $0.hours.map { CozyRules.within($0, Double(hour)) } ?? true }) { out.append("escenas: \(place) a las \(hour)") } }
        return out
    }
}

extension GameEngine {
    /// En qué se encuentra a alguien: sale de la hora, de su carácter y de la partida, no de cuándo se mira. `place`: `home`, `shop`, `plaza`, `forest`, `beach` o `visit`.
    /// `awake`: tiene algo que contar, así que no se ha acostado.
    public func vignette(of who: String, in place: String, _ save: GameSave, at t: Date, timeZone tz: TimeZone, awake: Bool = false) -> Vignette? {
        guard let folk = cozy?.folk else { return nil }
        // Cada uno cambia de ocupación a su minuto, no todos a la vez.
        let long = folk.minutes * 60, shift = StableHash.unit("rato:" + who) * long
        let turn = Int(((t.timeIntervalSince1970 + shift) / long).rounded(.down)), hour = Double(GameEngine.localMinutes(Date(timeIntervalSince1970: Double(turn) * long - shift + long / 2), tz)) / 60
        let out = ["plaza", "forest", "beach"].contains(place), likes = folk.tastes[who] ?? [], met = save.cozy?.met?[GameEngine.met(who, place)]
        struct Option { var id: String, weight: Double, firm: Bool, hold: String?, beats: [String], pose: String? }
        func open(_ hour: Double) -> [Option] {
            func fits(_ at: [String], _ hours: [[Double]]?) -> Bool { (at.contains(place) || out && at.contains("out")) && (hours.map { CozyRules.within($0, hour) } ?? true) }
            var poses: [Option] = []
            for one in folk.poses[who] ?? [] where !(awake && one.asleep == true) && fits(one.at, one.hours) && (one.firm == true || (met?.times ?? 0) >= one.after ?? 0) && !poses.contains(where: { $0.id == one.id }) {
                poses.append(Option(id: one.id, weight: one.weight, firm: one.firm == true, hold: nil, beats: [one.asleep == true ? "Sleep:60" : "Idle:60"], pose: one.id))
            }
            // Si algo tiene ilustración propia, se ve la ilustración: dos escenas con el mismo nombre se confundirían al volver a entrar.
            let acts = folk.acts.filter { act in !poses.contains { $0.id == act.id } }.filter { !(awake && $0.firm == true) && fits($0.at, $0.hours) }.map { Option(id: $0.id, weight: $0.weight * (likes.contains($0.id) ? folk.taste : 1), firm: $0.firm == true, hold: $0.hold, beats: $0.beats, pose: nil) }
            // Las ilustraciones se reparten su parte de los ratos, haya las que haya a esa hora.
            let mine = poses.reduce(0) { $0 + $1.weight }, rest = acts.reduce(0) { $0 + $1.weight }, share = folk.share[who == "yo" ? 1 : 0] / 100, k = mine > 0 && rest > 0 ? share / (1 - share) * rest / mine : 1
            return poses.map { var one = $0; one.weight *= k; return one } + acts
        }
        func pick(_ turn: Int, _ hour: Double, besides seen: [String]) -> Option? {
            let all = open(hour); if let firm = all.first(where: \.firm) { return firm }
            // Primero se descarta lo visto hace más; si no queda nada, vale repetir.
            var list = all; for id in seen where list.contains(where: { $0.id != id }) { list.removeAll { $0.id == id } }
            // El rato va delante: esta suma mezcla mal lo último que se le da.
            var roll = StableHash.unit("\(turn):\(who):\(place):\(save.gameID.uuidString)") * list.reduce(0) { $0 + $1.weight }
            for one in list { roll -= one.weight; if roll < 0 { return one } }
            return list.last
        }
        func scene(_ one: Option) -> Vignette { Vignette(act: one.id, hold: one.hold, beats: one.beats, spot: Int(StableHash.unit("\(turn):\(who):\(place):sitio") * 6), turn: turn, pose: one.pose) }
        // En el mismo rato se le encuentra igual, por muchas veces que se entre y se salga.
        if let met, met.turn == turn, let same = open(hour).first(where: { $0.id == met.last.first }) { return scene(same) }
        let before = pick(turn - 1, (hour - folk.minutes / 60 + 24).truncatingRemainder(dividingBy: 24), besides: [])?.id
        // Cada visita enseña algo distinto de lo que se vio en las anteriores.
        return pick(turn, hour, besides: (met.map(\.last) ?? before.map { [$0] } ?? [])).map(scene)
    }
    static func met(_ who: String, _ place: String) -> String { who + "@" + place }
    /// Apunta en qué se ha encontrado a alguien: así no cambia al volver a entrar y la próxima visita trae otra cosa.
    func glimpse(_ who: String, in place: String, awake: Bool, _ save: inout GameSave, at t: Date, timeZone tz: TimeZone) {
        let key = GameEngine.met(who, place), was = save.cozy?.met?[key]
        guard let seen = vignette(of: who, in: place, save, at: t, timeZone: tz, awake: awake), was?.turn != seen.turn || was?.last.first != seen.act else { return }
        let fresh = was?.turn != seen.turn
        var met = save.cozy?.met ?? [:]
        met[key] = CozyState.Met(turn: seen.turn, last: Array(([seen.act] + (was?.last ?? []).dropFirst(fresh ? 0 : 1).filter { $0 != seen.act }).prefix(3)), times: (was?.times ?? 0) + (fresh ? 1 : 0))
        save.cozy?.met = met
    }

    /// Lo que pesa una actividad a esta hora en el día de la criatura.
    func timely(_ id: String, at t: Date, _ tz: TimeZone) -> Double {
        guard let routine = cozy?.routine, let hours = routine.hours[id] else { return 1 }
        return CozyRules.within(hours, Double(GameEngine.localMinutes(t, tz)) / 60) ? routine.factor : 1 / routine.factor
    }
}
