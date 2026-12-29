#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Lo que trae el móvil y no estaba en otro sitio: la hoja de sellos y los Momentos de los vecinos.
extension CozyRules {
    public struct Pocket: Codable, Sendable {
        /// Lo que deja cada sello de la hoja, en semillas; 0 es un mueble que aún no se ha tenido.
        public var stamps: [Int]
        /// Hasta qué rareza llega ese mueble.
        public var prizes: [String]
        /// Días que se conservan los Momentos y a qué horas sale cada uno, más o menos `spread` minutos.
        public var days: Int, hours: [Double], spread: Double
        /// Lo que se cuenta del tiempo y de lo que ha pasado en casa.
        public var skies: [SkyKind], news: [String], skyChance: Double
        /// Dónde se ponen en la lámina de la plaza: lámina, puntos por metro y sitios.
        public var plaza: Spot
    }
    public struct Spot: Codable, Sendable { public var plate: String, unit: Double, at: [[Double]] }

    func pocketProblems() -> [String] {
        var out: [String] = []
        if pocket.stamps.count != 7 || pocket.stamps.contains(where: { $0 < 0 }) || !pocket.stamps.contains(0) || pocket.prizes.contains(where: { shops.weights[$0] == nil }) { out.append("móvil: sellos") }
        if pocket.days < 1 || pocket.hours.isEmpty || pocket.hours != pocket.hours.sorted() || pocket.plaza.at.contains(where: { $0.count != 2 }) || pocket.plaza.at.isEmpty { out.append("móvil: momentos") }
        return out
    }
}

/// La hoja de sellos: uno por cada día que se abre. No hay racha que perder: si se falta un mes, sigue donde estaba.
public struct Stamps: Codable, Equatable, Sendable {
    public var count = 0
    /// Último día sellado, contado en la hora del jugador.
    public var day = Int.min / 2
}

/// Lo que publica un vecino: qué estaba haciendo, dónde y con qué tiempo. No se guarda: sale de la partida y de la hora.
public struct Moment: Codable, Equatable, Sendable {
    public struct Photo: Codable, Equatable, Sendable { public var plate: String, unit: Double, x: Double, y: Double, pose: String }
    public var id: String, who: String, at: Date
    /// `home`, `shop.cafe` o `plaza`.
    public var place: String
    /// `act`: lo que hacía. `sky`: el tiempo que hacía. Si no, algo que ha pasado: `home`, `project`, `outing`…
    public var kind: String, about: [String: String]
    /// Para elegir la frase; no significa nada más.
    public var n: Int
    public var photo: Photo?
    /// A quién más le ha gustado.
    public var fans: [String], liked: Bool
}

extension GameEngine {
    /// Inclinación con la que están pintadas las salas de tiendas y vecinos.
    static let roomPitch = 0.60

    public func stamped(_ save: GameSave, at now: Date, _ tz: TimeZone) -> (filled: Int, today: Bool) {
        let mine = save.cozy?.stamps ?? Stamps(), today = mine.day >= GameEngine.dayIndex(now, tz), n = cozy!.pocket.stamps.count
        // La hoja llena se ve entera hasta el día siguiente.
        return (today && mine.count > 0 && mine.count % n == 0 ? n : mine.count % n, today)
    }

    /// El mueble de la hoja: uno que no se haya tenido, si queda.
    func stampPrize(_ state: CozyState, _ n: Int, _ save: GameSave) -> String? {
        let all = catalog.home.items.filter { $0.shop != nil && $0.season == nil && cozy!.pocket.prizes.contains($0.rarity ?? "") }, fresh = all.filter { !state.had.contains($0.id) }, list = fresh.isEmpty ? all : fresh
        return list.isEmpty ? nil : list[Int(StableHash.unit("sello:\(n):\(save.gameID.uuidString)") * Double(list.count))].id
    }

    /// Los Momentos de los últimos días, el más reciente delante. Cada uno sale de su día y su hora, así que lo publicado no cambia al volver a mirar.
    public func moments(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> [Moment] {
        guard let rules = cozy, let state = save.cozy, state.intro == .done, save.pet != nil else { return [] }
        let game = save.gameID.uuidString, today = GameEngine.dayIndex(now, tz), minute = (now.timeIntervalSince1970 / 60).rounded(.down) * 60, late = Double(Int(GameEngine.localMinutes(now, tz)))
        let news = save.journal.filter { rules.pocket.news.contains($0.kind) }
        var out: [Moment] = []
        for back in stride(from: rules.pocket.days, through: 0, by: -1) {
            let day = today - back
            var used: Set<String> = []
            for (slot, hour) in rules.pocket.hours.enumerated() {
                let id = "\(day).\(slot)", seed = "momento:\(id):\(game)", minutes = (hour * 60 + (StableHash.unit("hora:" + seed) * 2 - 1) * rules.pocket.spread).rounded()
                let t = Date(timeIntervalSince1970: minute - (late - minutes + Double(back) * 1440) * 60)
                guard t <= now, t > state.startedAt, let one = moment(id, seed, t, news, &used, save, state, tz) else { continue }
                out.append(one)
            }
        }
        return out.reversed()
    }

    private func moment(_ id: String, _ seed: String, _ t: Date, _ news: [JournalEntry], _ used: inout Set<String>, _ save: GameSave, _ state: CozyState, _ tz: TimeZone) -> Moment? {
        let rules = cozy!, season = season(at: t, save, tz).rawValue, friends = save.village?.friends ?? [:]
        // Solo quien ya se conocía entonces; los de temporada, en la suya.
        let known = balance.village.neighbours.filter { one in friends[one.id].map { $0.metAt < t } ?? false && (one.season == nil || one.season?.rawValue == season) }.map(\.id)
        let free = known.filter { !used.contains($0) }
        // Con pocos conocidos hay ratos sin nada que contar, y no siempre a la misma hora.
        guard !free.isEmpty, StableHash.unit("hueco:" + seed) < max(0.35, Double(known.count) / Double(rules.pocket.hours.count)) else { return nil }
        // Lo que ha pasado desde la tanda anterior se comenta una sola vez.
        let slots = rules.pocket.hours, slot = Int(id.split(separator: ".")[1]) ?? 0, gap = slot == 0 ? 24 - slots.last! + slots[0] : slots[slot] - slots[slot - 1]
        var kind = "act", about: [String: String] = [:], who = free[Int(StableHash.unit("quien:" + seed) * Double(free.count))]
        for entry in news.reversed() where entry.at < t && t.timeIntervalSince(entry.at) < gap * 3600 {
            var teller: String?
            switch entry.kind {
            case "outing": let place = entry.params["place"] ?? ""; teller = place.hasPrefix("home.") ? String(place.dropFirst(5)) : place.hasPrefix("shop.") ? rules.shop(String(place.dropFirst(5)))?.keeper : nil
            case "guest": teller = entry.params["who"]
            default: teller = who
            }
            if let teller, free.contains(teller) { kind = entry.kind; about = entry.params; who = teller; break }
        }
        used.insert(who)
        let sky = spell(at: t, biome: neighbour(who)?.biome ?? "", save, tz).kind
        if kind == "act", rules.pocket.skies.contains(sky), StableHash.unit("cielo:" + seed) < rules.pocket.skyChance { kind = "sky"; about = ["sky": sky.rawValue] }
        // Dónde estaba y en qué: una de sus ilustraciones que valga para esa hora. Durmiendo no se publica.
        let shop = rules.shops.list.first { $0.keeper == who && state.shops[$0.id] != nil && keeping($0, at: t, tz) }, hour = GameEngine.localMinutes(t, tz) / 60
        var options: [(place: String, pose: String)] = []
        for pose in rules.folk.poses[who] ?? [] where pose.asleep != true && (pose.hours.map { CozyRules.within($0, hour) } ?? true) {
            if pose.at.contains("home") { options.append(("home", pose.id)) }
            if let shop, pose.at.contains("shop") { options.append(("shop." + shop.id, pose.id)) }
            if state.places.contains("plaza"), kind != "sky", pose.at.contains("plaza") || pose.at.contains("out") { options.append(("plaza", pose.id)) }
        }
        let turn = Int(id.split(separator: ".")[0]) ?? 0, first = StableHash.unit("sitio:" + who + save.gameID.uuidString)
        let pick = options.isEmpty ? nil : options[(turn + slot + Int(first * 97)) % options.count]
        if kind == "act" { guard let pick else { return nil }; about = ["pose": pick.pose] }
        let place = pick?.place ?? "home"
        let fans = known.filter { $0 != who && StableHash.unit("gusta:" + $0 + seed) < 0.3 }.prefix(3)
        return Moment(id: id, who: who, at: t, place: place, kind: kind, about: about, n: Int(StableHash.unit("frase:" + seed) * 1000) + turn, photo: pick.flatMap { photo(of: who, $0.pose, in: place, seed) }, fans: Array(fans), liked: state.liked?.contains(id) == true)
    }

    private func photo(of who: String, _ pose: String, in place: String, _ seed: String) -> Moment.Photo? {
        let u = StableHash.unit("foto:" + seed)
        if place == "plaza" { let spot = cozy!.pocket.plaza, at = spot.at[Int(u * Double(spot.at.count))]; return .init(plate: spot.plate, unit: spot.unit, x: at[0], y: at[1], pose: pose) }
        guard let room = rooms[place == "home" ? "home." + who : place] else { return nil }
        let posts = Array((room.posts ?? []).dropFirst()), at = posts.isEmpty ? [(room.host[0] + room.visitor[0]) / 2, (room.host[1] + room.visitor[1]) / 2] : posts[Int(u * Double(posts.count))]
        return .init(plate: room.plate, unit: room.unit, x: room.pin[0] + at[0] * room.unit, y: room.pin[1] + at[1] * room.unit * sin(GameEngine.roomPitch), pose: pose)
    }
}
