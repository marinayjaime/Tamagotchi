#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Lo que enseña la pantalla. Nada de esto se guarda.
public struct CozyReport: Codable, Equatable, Sendable {
    public struct Crop: Codable, Equatable, Sendable { public var id: String, minutes: Double, seeds: Int, price: Int, owned: Bool }
    public struct Farm: Codable, Equatable, Sendable {
        public var crop: String, plots: Int, maxPlots: Int, plotPrice: Int?
        public var harvests: Int, basketPrice: Int?, nextHarvests: Int?
        /// Cosechas que esperan, lo que dan, parte de la siguiente y segundos hasta ella y hasta llenar la cesta.
        public var ready: Int, seeds: Int, part: Double, next: Double?, full: Double?
        public var perHarvest: Int
        public var crops: [Crop]
    }
    public struct Offer: Codable, Equatable, Sendable { public var piece: String, price: Int, sold: Bool, rarity: String, left: Double, owned: Int, new: Bool, star: Bool }
    public struct Order: Codable, Equatable, Sendable { public var piece: String, left: Double }
    public struct Shop: Codable, Equatable, Sendable {
        public var id: String, keeper: String, biome: String, known: Bool, open: Bool, from: Int, to: Int
        /// Segundos hasta la próxima reposición.
        public var renew: Double
        public var offers: [Offer], order: Order?, visits: Int
    }
    public struct Work: Codable, Equatable, Sendable { public var id: String, price: Int, hours: Double, state: String, left: Double? }
    public struct Letter: Codable, Equatable, Sendable { public var id: String, who: String, at: Date, read: Bool }
    public struct Scene: Codable, Equatable, Sendable { public var id: String, at: String, who: String?
        /// En qué se encuentra a quien espera.
        public var vignette: Vignette?
    }
    public var day: Int
    public var intro: String
    public var farm: Farm
    public var shops: [Shop]
    public var wild: [CozyState.Wild]
    public var away: String?
    public var awayLeft: Double?
    public var places: [String]
    public var biomes: [String]
    public var scenes: [Scene]
    public var letters: [Letter]
    public var errand: CozyState.Errand?
    public var works: [Work]
    public var garden: [String: String]
    public var spots: Int
    public var seen: [String]
    public var had: [String]
    public var chatted: [String]
    public var orderExtra: Double
    /// En qué se encuentra a la criatura en la plaza, el bosque y la playa.
    public var outside: [String: Vignette]
    /// La hoja de sellos: lo que deja cada uno, cuántos hay puestos y si el de hoy ya está.
    public struct Sheet: Codable, Equatable, Sendable { public var days: [Int], filled: Int, today: Bool, total: Int }
    public var stamps: Sheet
    public var moments: [Moment]
}

extension GameEngine {
    public func cozyReport(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> CozyReport? {
        guard let rules = cozy, let state = save.cozy, save.pet != nil else { return nil }
        let crop = farmCrop(state.farm.crop), got = farm(state.farm, at: now), cap = rules.farm.baskets[min(state.farm.basket, rules.farm.baskets.count - 1)].harvests, home = dwelling(of: save)
        let step = crop.minutes * 60, next = rules.farm.baskets[safe: state.farm.basket + 1], today = GameEngine.dayIndex(now, tz)
        let renew = nextRestock(after: now, tz).timeIntervalSince(now)
        return CozyReport(
            day: GameEngine.dayIndex(now, tz) - GameEngine.dayIndex(state.startedAt, tz), intro: state.intro.rawValue,
            farm: .init(crop: crop.id, plots: state.farm.plots, maxPlots: rules.farm.plots.count, plotPrice: rules.farm.plots[safe: state.farm.plots], harvests: cap, basketPrice: next?.price, nextHarvests: next?.harvests,
                        ready: got.ready, seeds: got.seeds, part: got.part, next: got.full ? nil : (1 - got.part) * step,
                        full: got.full ? nil : max(0, state.farm.since.addingTimeInterval(Double(cap) * step).timeIntervalSince(now)), perHarvest: crop.seeds * state.farm.plots,
                        crops: rules.farm.crops.map { .init(id: $0.id, minutes: $0.minutes, seeds: $0.seeds, price: $0.price, owned: state.farm.crops.contains($0.id)) }),
            shops: rules.shops.list.map { shop in
                let mine = state.shops[shop.id]
                return .init(id: shop.id, keeper: shop.keeper, biome: shop.biome, known: mine != nil, open: state.intro != .done || keeping(shop, at: now, tz) /* quien llega de noche también encuentra a Coral */, from: shop.open, to: shop.close % 24, renew: renew,
                             offers: (mine?.offers ?? []).map { .init(piece: $0.piece, price: $0.price, sold: $0.sold, rarity: catalog.home.item($0.piece)?.rarity ?? "common", left: max(0, $0.until.timeIntervalSince(now)),
                                                                     owned: home.owned($0.piece), new: !state.seen.contains($0.piece), star: $0.star == true) },
                             order: mine?.order.map { .init(piece: $0.piece, left: max(0, $0.readyAt.timeIntervalSince(now))) }, visits: mine?.visits ?? 0)
            },
            wild: state.wild, away: state.away?.place, awayLeft: state.away.map { max(0, $0.until.timeIntervalSince(now)) }, places: state.places, biomes: state.biomes,
            scenes: state.waiting.compactMap { id in book.stories.first { $0.id == id }.map { one in .init(id: id, at: one.at ?? "home", who: one.who, vignette: one.who.flatMap { vignette(of: $0, in: one.at ?? "home", save, at: now, timeZone: tz, awake: true) }) } },
            letters: state.letters.reversed().map { letter in .init(id: letter.id, who: book.stories.first { $0.id == letter.id }?.who ?? "", at: letter.at, read: letter.read) },
            errand: state.errand,
            works: rules.works.map { work in
                let done = save.yard?.works[work.id] ?? 0, all = balance.life.projects.first { $0.id == work.id }?.sessions ?? 1
                return .init(id: work.id, price: work.price, hours: work.hours, state: done >= all ? "done" : done > 0 ? "building" : "open", left: state.works[work.id].map { max(0, $0.until.timeIntervalSince(now)) })
            },
            garden: state.garden, spots: rules.garden.spots, seen: state.seen, had: state.had, chatted: state.chats.filter { $0.value == today }.keys.sorted(), orderExtra: rules.economy.orderExtra,
            outside: Dictionary(uniqueKeysWithValues: ["plaza", "forest", "beach"].compactMap { place in vignette(of: "yo", in: place, save, at: now, timeZone: tz).map { (place, $0) } }),
            stamps: .init(days: rules.pocket.stamps, filled: stamped(save, at: now, tz).filled, today: stamped(save, at: now, tz).today, total: state.stamps?.count ?? 0),
            moments: moments(of: save, at: now, timeZone: tz)
        )
    }

    /// Las parcelas, como las dibuja el jardín.
    func farmPlots(_ save: GameSave, at now: Date) -> [PlotReport] {
        guard let state = save.cozy else { return [] }
        let got = farm(state.farm, at: now), left = got.full ? nil : (1 - got.part) * farmCrop(state.farm.crop).minutes * 60
        return (0..<state.farm.plots).map { i in
            PlotReport(index: i, crop: state.farm.crop, food: nil, stage: got.ready > 0 ? "ripe" : got.part < 0.2 ? "sprout" : got.part < 0.6 ? "young" : "grown", progress: got.ready > 0 ? 1 : got.part, secondsLeft: got.ready > 0 ? 0 : left,
                       moisture: 0.6, weeds: false, fed: false, stars: 3, yieldMin: 0, yieldMax: 0, chore: got.ready > 0 ? "harvest" : nil)
        }
    }

    /// Dónde está la criatura ahora: en casa si no ha salido.
    public func whereabouts(of save: GameSave) -> String { save.cozy?.away?.place ?? "home" }
}
