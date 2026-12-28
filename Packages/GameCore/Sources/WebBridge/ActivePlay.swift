#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore

/// Pesca, cocina, coro y cuidado con el dedo: traduce el dedo al motor y el motor a la escena.
extension WebApp {
    private static func n(_ v: Double) -> J { .num((v * 1000).rounded() / 1000) }
    private static func e(_ name: String, _ more: [String: J] = [:]) -> J { .obj(more.merging(["t": .str(name)]) { a, _ in a }) }

    static func haul(_ game: any MiniGameSession) -> GameHaul {
        switch game {
        case let g as FishingGame: return GameHaul(fish: g.caught)
        case let g as CookGame: return GameHaul(dish: g.dish.map { HandDish(food: $0, stars: g.stars) })
        case let g as ChoirGame: return GameHaul(song: SongHaul(seed: g.seed, stars: g.stars))
        default: return GameHaul()
        }
    }

    func stepActive(_ dt: Double, _ args: J) -> J? {
        let hold = args["hold"].bool ?? false
        if var g = game as? FishingGame { g.hold(hold); let out = g.step(dt); game = g; return activeState(out.map(WebApp.describe)) }
        if var g = game as? ChoirGame { let out = g.step(dt); game = g; return activeState(out.map(WebApp.describe)) }
        if var g = game as? CookGame { g.hold(hold); g.stir(args["angle"].double); let out = g.step(dt); game = g; return activeState(out.map(WebApp.describe)) }
        return nil
    }

    func touchActive(_ args: J) -> J? {
        let kind = args["kind"].string ?? ""
        if var g = game as? FishingGame {
            let out = kind == "cast" ? g.cast(x: args["x"].double ?? 0, y: args["y"].double ?? 0.5) : g.tap()
            game = g
            return activeState(out.map(WebApp.describe))
        }
        if var g = game as? ChoirGame { let out = g.tap(args["frog"].int ?? -1); game = g; return activeState(out.map(WebApp.describe)) }
        if var g = game as? CookGame {
            let out = kind == "cut" ? g.cut(args["x"].double ?? 9) : g.tap()
            game = g
            return activeState(out.map(WebApp.describe))
        }
        return nil
    }

    func activeState(_ events: [J]) -> J? {
        guard var o = (game as? FishingGame).map(pond) ?? (game as? ChoirGame).map(choir) ?? (game as? CookGame).map(kitchen) else { return nil }
        o["score"] = whole(game?.score ?? 0)
        o["finished"] = .bool(game?.isFinished ?? true)
        o["events"] = .arr(events)
        return .obj(o)
    }
    private func whole(_ v: Int) -> J { .num(Double(v)) }

    private func pond(_ g: FishingGame) -> [String: J] {
        var o: [String: J] = [:]
        var shoal: [J] = []
        for f in g.fish {
            let s = g.species(f)
            // Cuánto de grande es para su especie, de 0 a 1.
            let scale: Double = (f.size - s.sizeMin) / (s.sizeMax - s.sizeMin)
            var row: [J] = [whole(f.id), .str(s.id)]
            row.append(contentsOf: [f.size, f.x, f.y, f.heading].map(WebApp.n))
            row.append(.str(f.mood.rawValue))
            row.append(WebApp.n(scale))
            shoal.append(.arr(row))
        }
        o["fish"] = .arr(shoal)
        o["phase"] = .str(g.phase.rawValue)
        o["float"] = .arr([WebApp.n(g.float.x), WebApp.n(g.float.y)])
        o["line"] = WebApp.n(g.line)
        o["tension"] = WebApp.n(g.tension)
        o["pulling"] = .bool(g.pulling)
        o["hooked"] = g.hooked.map { whole($0.id) } ?? .null
        o["count"] = whole(g.caught.count)
        o["remaining"] = WebApp.n(g.remaining)
        return o
    }
    private func choir(_ g: ChoirGame) -> [String: J] {
        var o: [String: J] = [:]
        o["phase"] = .str(g.phase.rawValue)
        o["round"] = whole(g.round)
        o["rounds"] = whole(g.rounds)
        o["length"] = whole(g.phrase.count)
        o["done"] = whole(g.done)
        o["tries"] = whole(g.tries)
        o["triesMax"] = whole(g.rules.tries)
        var coming: [J] = []
        for note in g.coming { coming.append(.arr([whole(note.frog), WebApp.n(note.lead), whole(note.index)])) }
        o["coming"] = .arr(coming)
        o["stars"] = whole(g.stars)
        o["seed"] = .str(String(g.seed))
        return o
    }
    private func kitchen(_ g: CookGame) -> [String: J] {
        var o: [String: J] = [:]
        o["phase"] = .str(g.phase.rawValue)
        o["dish"] = g.dish.map { J.str($0) } ?? .null
        o["items"] = .arr(g.items.map { J.str($0) })
        o["item"] = whole(g.item)
        var marks: [J] = [], cuts: [J] = []
        for row in g.marks { marks.append(.arr(row.map(WebApp.n))) }
        for row in g.cuts { cuts.append(.arr(row.map { cut -> J in cut.map(WebApp.n) ?? .null })) }
        o["marks"] = .arr(marks)
        o["cuts"] = .arr(cuts)
        o["progress"] = WebApp.n(g.progress)
        o["speed"] = WebApp.n(g.speed)
        o["band"] = .arr([WebApp.n(g.band.low), WebApp.n(g.band.high)])
        o["heat"] = WebApp.n(g.heat)
        o["zone"] = WebApp.n(g.zone)
        o["width"] = WebApp.n(g.rules.heatWidth)
        o["swing"] = WebApp.n(g.swing)
        o["pinches"] = whole(g.pinches.count)
        o["pinchesMax"] = whole(g.rules.pinches)
        o["stars"] = whole(g.stars)
        o["quality"] = WebApp.n(g.quality)
        return o
    }

    // MARK: Cuidado con el dedo

    func touchCare(_ args: J) -> J? {
        guard var c = care else { return nil }
        let dt = min(0.1, max(0, args["dt"].double ?? 0))
        var out: [HandCare.Event] = []
        c.step(dt)
        for item in args["rub"].array ?? [] { if let pair = item.array, pair.count == 2, let cell = pair[0].int, let amount = pair[1].double { out += c.rub(cell, amount) } }
        if let cells = args["rinse"].array { out += c.rinse(cells.compactMap(\.int), dt) }
        care = c
        return careState(out.map(WebApp.describe))
    }

    func careState(_ events: [J]) -> J {
        guard let c = care else { return .null }
        return .obj(["kind": .str(c.kind.rawValue), "phase": .str(c.phase.rawValue), "dirt": .arr(c.dirt.map(WebApp.n)), "foam": .arr(c.foam.map(WebApp.n)), "progress": WebApp.n(c.progress), "finished": .bool(c.phase == .done), "events": .arr(events)])
    }

    // MARK: Avisos

    static func describe(_ event: FishingGame.Event) -> J {
        switch event {
        case let .cast(x, y): return e("cast", ["x": n(x), "y": n(y)])
        case .scared: return e("scared")
        case let .curious(id): return e("curious", ["id": .num(Double(id))])
        case .nibble: return e("nibble")
        case .bite: return e("bite")
        case .early: return e("early")
        case .late: return e("late")
        case .hooked: return e("hooked")
        case let .pull(on): return e("pull", ["on": .bool(on)])
        case .snapped: return e("snapped")
        case .loose: return e("loose")
        case let .caught(species, size, points, new, record): return e("caughtFish", ["species": .str(species), "size": n(size), "points": .num(Double(points)), "new": .bool(new), "record": .bool(record)])
        case .finished: return e("finished")
        }
    }
    static func describe(_ event: ChoirGame.Event) -> J {
        switch event {
        case let .round(i): return e("round", ["round": .num(Double(i))])
        case let .sing(frog): return e("sing", ["frog": .num(Double(frog))])
        case .turn: return e("turn")
        case let .right(frog, grade, points): return e("right", ["frog": .num(Double(frog)), "grade": .str(grade.rawValue), "points": .num(Double(points))])
        case let .wrong(frog, expected): return e("wrong", ["frog": .num(Double(frog)), "expected": .num(Double(expected))])
        case let .phraseDone(clean): return e("phraseDone", ["clean": .bool(clean)])
        case .again: return e("again")
        case .finale: return e("finale")
        case let .missed(frog): return e("missedNote", ["frog": .num(Double(frog))])
        case .finished: return e("finished")
        }
    }
    static func describe(_ event: CookGame.Event) -> J {
        switch event {
        case let .cut(item, mark, grade): return e("cut", ["item": .num(Double(item)), "mark": .num(Double(mark)), "grade": .str(grade.rawValue)])
        case let .sliced(item): return e("sliced", ["item": .num(Double(item))])
        case let .phase(phase): return e("phase", ["phase": .str(phase.rawValue)])
        case .splash: return e("splash")
        case .sticking: return e("sticking")
        case let .tempo(i): return e("tempo", ["tempo": .num(Double(i))])
        case .tooHot: return e("tooHot")
        case .tooCold: return e("tooCold")
        case let .pinch(grade): return e("pinch", ["grade": .str(grade.rawValue)])
        case .finished: return e("finished")
        }
    }
    static func describe(_ event: HandCare.Event) -> J {
        switch event {
        case let .clean(cell): return e("clean", ["cell": .num(Double(cell))])
        case let .phase(phase): return e("phase", ["phase": .str(phase.rawValue)])
        case let .rinsed(cell): return e("rinsed", ["cell": .num(Double(cell))])
        case .finished: return e("finished")
        }
    }
}
