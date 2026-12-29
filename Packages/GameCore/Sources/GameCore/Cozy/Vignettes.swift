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
        /// Lo que dura cada rato, en minutos.
        public var minutes: Double
        /// Cuánto pesa lo que va con el carácter de cada uno.
        public var taste: Double
        public var acts: [Act]
        public var tastes: [String: [String]]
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
        let out = ["plaza", "forest", "beach"].contains(place), likes = folk.tastes[who] ?? []
        func pick(_ turn: Int, _ hour: Double, besides last: String?) -> CozyRules.Folk.Act? {
            let open = folk.acts.filter { !(awake && $0.firm == true) && ($0.at.contains(place) || out && $0.at.contains("out")) && ($0.hours.map { CozyRules.within($0, hour) } ?? true) }
            if let firm = open.first(where: { $0.firm == true }) { return firm }
            let fresh = open.filter { $0.id != last }, list = fresh.isEmpty ? open : fresh
            func weight(_ act: CozyRules.Folk.Act) -> Double { act.weight * (likes.contains(act.id) ? folk.taste : 1) }
            // El rato va delante: esta suma mezcla mal lo último que se le da.
            var roll = StableHash.unit("\(turn):\(who):\(place):\(save.gameID.uuidString)") * list.reduce(0) { $0 + weight($1) }
            for act in list { roll -= weight(act); if roll < 0 { return act } }
            return list.last
        }
        let before = pick(turn - 1, (hour - folk.minutes / 60 + 24).truncatingRemainder(dividingBy: 24), besides: nil)?.id
        guard let act = pick(turn, hour, besides: before) else { return nil }
        return Vignette(act: act.id, hold: act.hold, beats: act.beats, spot: Int(StableHash.unit("\(turn):\(who):\(place):sitio") * 6), turn: turn)
    }

    /// Lo que pesa una actividad a esta hora en el día de la criatura.
    func timely(_ id: String, at t: Date, _ tz: TimeZone) -> Double {
        guard let routine = cozy?.routine, let hours = routine.hours[id] else { return 1 }
        return CozyRules.within(hours, Double(GameEngine.localMinutes(t, tz)) / 60) ? routine.factor : 1 / routine.factor
    }
}
