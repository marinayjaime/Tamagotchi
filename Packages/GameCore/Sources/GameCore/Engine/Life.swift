#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Un bancal. Lo que ha crecido se guarda hasta `since`; el resto se calcula, así que da igual cada cuánto se mire.
public struct Plot: Codable, Equatable, Sendable {
    public var tilled = false
    public var crop: String?
    /// Segundos de crecimiento con riego.
    public var grown: Double = 0
    public var since: Date
    public var wateredAt: Date?
    /// Cuándo salen (o salieron) malas hierbas.
    public var weedsAt: Date?
    public var fed = false
    /// Segundos que ha pasado seca o con malas hierbas: de eso depende la cosecha.
    public var strain: Double?
    /// Lo que corre de más por sembrarse en su estación.
    public var pace: Double?
}

public struct Artwork: Codable, Equatable, Sendable {
    public var number: Int
    public var at: Date
    public var subject: String
    public var seed: Int
    /// Nivel de arte con el que lo hizo.
    public var skill: Int
}

/// Lo que va quedando en casa: huerto, materiales, obras, platos y cuadros. No se pierde si cambia de criatura.
public struct YardState: Codable, Equatable, Sendable {
    public var plots: [Plot] = []
    public var stock: [String: Int] = [:]
    public var materials: [String: Int] = [:]
    /// Ratos trabajados en cada obra.
    public var works: [String: Int] = [:]
    /// Obra elegida por quien juega.
    public var wanted: String?
    /// Lo que se le ha pedido que busque: un material o «seed».
    public var asked: String?
    public var harvested: [String: Int] = [:]
    public var cooked: [String: Int] = [:]
    public var artworks: [Artwork] = []
    public var painted = 0
    /// Cuándo hizo el muñeco de nieve que hay en el jardín.
    public var snowman: Date?
}

/// Lo que está haciendo ahora mismo.
public struct Doing: Codable, Equatable, Sendable {
    public var id: String
    /// Ancla de la escena donde lo hace.
    public var place: String
    public var plot: Int?
    /// Cultivo, plato, obra o tema, según la actividad.
    public var what: String?
    public var startedAt: Date
    public var endsAt: Date
}

public struct LifeState: Codable, Equatable, Sendable {
    /// Azar propio: su vida no altera ninguna otra decisión del juego.
    public var rng: SeededRNG
    public var doing: Doing?
    public var nextAt: Date?
    public var recent: [String] = []
    public var lastAt: [String: Date] = [:]
    /// Minutos dedicados a cada oficio.
    public var minutes: [String: Double] = [:]
    public var times: [String: Int] = [:]
}

public struct PlotReport: Codable, Equatable, Sendable {
    public var index: Int
    public var crop: String?
    public var food: String?
    /// bare, tilled, sprout, young, grown, ripe
    public var stage: String
    public var progress: Double
    public var secondsLeft: Double?
    public var moisture: Double
    public var weeds: Bool
    public var fed: Bool
    /// De 0 a 3: cómo se ha cuidado. Decide cuánto da.
    public var stars: Int
    public var yieldMin: Int
    public var yieldMax: Int
    /// Lo que pide y se puede hacer ya.
    public var chore: String?
    /// Lo sembraron en su estación.
    public var brisk: Bool = false
}

public struct CraftReport: Codable, Equatable, Sendable {
    public var id: String
    public var level: Int
    public var into: Double
    public var needed: Double
}

public struct CropReport: Codable, Equatable, Sendable {
    public var id: String
    public var food: String
    public var level: Int
    public var price: Int
    public var hours: Double
    public var stock: Int
    public var known: Bool
    /// Estaciones que le van; si es de temporada, la única en la que se siembra; y cómo está hoy.
    public var likes: [String]
    public var season: String?
    public var open: Bool
    public var brisk: Bool
}

public struct ProjectReport: Codable, Equatable, Sendable {
    public var id: String
    public var level: Int
    public var done: Int
    public var sessions: Int
    /// 0 sin empezar, 1 y 2 en obras, 3 terminada.
    public var phase: Int
    public var materials: [String: Int]
    public var known: Bool
    public var current: Bool
}

public struct RecipeReport: Codable, Equatable, Sendable {
    public var food: String
    public var uses: [String: Int]
    public var level: Int
    public var times: Int
    public var known: Bool
}

public struct LifeReport: Codable, Equatable, Sendable {
    public var doing: Doing?
    public var secondsLeft: Double?
    public var plots: [PlotReport]
    public var crafts: [CraftReport]
    public var crops: [CropReport]
    public var projects: [ProjectReport]
    public var recipes: [RecipeReport]
    public var materials: [String: Int]
    public var materialMax: Int
    public var tillCost: [String: Int]
    /// Con qué nivel del hogar se abren los bancales que aún no lo están.
    public var closedPlots: [Int]
    public var asked: String?
    public var compost: Int
    public var artworks: [Artwork]
    /// Lo que más le gusta, por carácter.
    public var likes: [String]
}

public enum TendAction: String, Codable, CaseIterable, Sendable { case till, water, weed, harvest, seed, compost }

/// Escena de prueba: solo la acepta un motor en modo depuración.
public struct Rehearsal: Sendable {
    public var activity: String?
    public var place: String?
    public var plot: Int?
    public var what: String?
    public var minutes = 10.0
    /// Ratos trabajados en cada obra.
    public var works: [String: Int] = [:]
    /// Cultivo y parte crecida de cada bancal.
    public var crops: [(crop: String, grown: Double)] = []
    public var artworks: [String] = []
    /// Sin dolencias: para rodar sin que enferme a mitad.
    public var well = false
    public init() {}
}

extension GameEngine {
    func rehearse(_ scene: Rehearsal, _ save: inout GameSave, at t: Date) -> Bool {
        guard allowsDebugCommands, var yard = save.yard, var state = save.pet?.life else { return false }
        if scene.well { save.pet?.clinic?.current = nil; save.pet?.vital?.graveSince = nil }
        for (id, done) in scene.works { yard.works[id] = done }
        for (index, item) in scene.crops.enumerated() where yard.plots.indices.contains(index) {
            guard let crop = crop(item.crop) else { yard.plots[index] = Plot(since: t); continue }
            yard.plots[index] = Plot(tilled: true, crop: crop.id, grown: crop.hours * 3600 * item.grown, since: t, wateredAt: t.addingTimeInterval(-Double(index) * 0.4 * life.dryHours * 3600), weedsAt: t.addingTimeInterval(index == 2 ? -60 : 86400))
        }
        for subject in scene.artworks { yard.painted += 1; yard.artworks.append(Artwork(number: yard.painted, at: t, subject: subject, seed: yard.painted * 7919, skill: yard.painted % 10)) }
        if let id = scene.activity, let item = life.activities.first(where: { $0.id == id }) {
            let place = scene.plot.map { "garden_bed_\($0 + 1)" } ?? (item.at == ["site"] ? "site_" + (scene.what ?? "") : scene.place ?? item.at[0])
            state.doing = Doing(id: id, place: place, plot: scene.plot, what: scene.what, startedAt: t, endsAt: t.addingTimeInterval(scene.minutes * 60))
        }
        save.yard = yard
        save.pet?.life = state
        return true
    }

    private var life: Balance.LifeRules { balance.life }

    // MARK: Huerto

    func crop(_ id: String?) -> Balance.LifeRules.Crop? { id.flatMap { id in life.crops.first { $0.id == id } } }

    /// Lo que ha crecido hasta `t`: deprisa con agua, despacio en seco, a medias con malas hierbas.
    func growth(_ plot: Plot, at t: Date) -> Double {
        guard plot.crop != nil, t > plot.since else { return plot.grown }
        let dry = plot.wateredAt?.addingTimeInterval(life.dryHours * 3600) ?? plot.since, weeds = plot.weedsAt ?? .distantFuture
        var total = plot.grown, from = plot.since
        for edge in [dry, weeds, t].sorted() where edge > from {
            let to = min(edge, t)
            let rate = (from < dry ? 1 : life.dryGrowth) * (from >= weeds ? life.weedGrowth : 1) * (plot.fed ? life.compostGrowth : 1) * (plot.pace ?? 1)
            total += to.timeIntervalSince(from) * rate
            from = to
            if from >= t { break }
        }
        return total
    }

    /// Lo que ha pasado seca o entre hierbas mientras crecía. Las dos cosas a la vez cuentan una.
    func strain(_ plot: Plot, at t: Date) -> Double {
        let before = plot.strain ?? 0
        guard plot.crop != nil, t > plot.since else { return before }
        let dry = plot.wateredAt?.addingTimeInterval(life.dryHours * 3600) ?? plot.since, end = min(t, plot.since.addingTimeInterval(secondsLeft(plot, at: plot.since) ?? 0))
        return before + max(0, end.timeIntervalSince(max(plot.since, min(dry, plot.weedsAt ?? .distantFuture))))
    }
    /// Tres estrellas con mimo; ninguna si se ha dejado casi siempre.
    func stars(_ plot: Plot, at t: Date) -> Int {
        guard let crop = crop(plot.crop) else { return 0 }
        let share = strain(plot, at: t) / (crop.hours * 3600)
        return life.starShares.filter { share <= $0 }.count
    }
    private func yields(_ plot: Plot, _ crop: Balance.LifeRules.Crop, _ pet: Pet?, at t: Date) -> ClosedRange<Int> {
        let extra = (plot.fed ? life.compostYield : 0) + (pet.map { craftLevel(.garden, $0) } ?? 0) / 4, span = crop.yieldMax - crop.yieldMin
        switch stars(plot, at: t) {
        case 3: return crop.yieldMax - span / 3 + extra...crop.yieldMax + extra
        case 2: return crop.yieldMin + extra...crop.yieldMin + span * 2 / 3 + extra
        case 1: return max(1, crop.yieldMin / 2)...max(1, crop.yieldMin)
        default: return 1...1
        }
    }
    func canTill(_ yard: YardState, times: Int = 1) -> Bool { life.tillCost.allSatisfy { (yard.materials[$0.key] ?? 0) >= $0.value * times } }
    private func payTill(_ yard: inout YardState) { for (key, cost) in life.tillCost { yard.materials[key, default: 0] -= cost } }

    /// Fija lo crecido antes de cambiar algo que altera el ritmo.
    private func advance(_ plot: inout Plot, to t: Date) {
        plot.strain = strain(plot, at: t)
        plot.grown = growth(plot, at: t)
        plot.since = max(plot.since, t)
    }

    func ripe(_ plot: Plot, at t: Date) -> Bool { crop(plot.crop).map { growth(plot, at: t) >= $0.hours * 3600 - 1e-6 } ?? false }
    func moisture(_ plot: Plot, at t: Date) -> Double { plot.wateredAt.map { (1 - t.timeIntervalSince($0) / (life.dryHours * 3600)).clamped(0, 1) } ?? 0 }
    func weedy(_ plot: Plot, at t: Date) -> Bool { plot.crop != nil && plot.weedsAt.map { t >= $0 } ?? false }

    /// Cuánto falta con el ritmo actual, contando cuándo se secará.
    func harvestIn(_ plot: Plot, at t: Date) -> Double? { secondsLeft(plot, at: t) }
    private func secondsLeft(_ plot: Plot, at t: Date) -> Double? {
        guard let crop = crop(plot.crop) else { return nil }
        let need = crop.hours * 3600 - growth(plot, at: t)
        guard need > 0 else { return 0 }
        let base = (weedy(plot, at: t) ? life.weedGrowth : 1) * (plot.fed ? life.compostGrowth : 1) * (plot.pace ?? 1), wet = moisture(plot, at: t) * life.dryHours * 3600
        return need <= wet * base ? need / base : wet + (need - wet * base) / (base * life.dryGrowth)
    }

    /// Los de temporada solo se siembran en la suya.
    func open(_ crop: Balance.LifeRules.Crop, _ today: Season) -> Bool { crop.season == nil || crop.season == today }

    /// La lluvia hace lo mismo que la regadera.
    func soak(_ plot: inout Plot, at t: Date) { advance(&plot, to: t); plot.wateredAt = t }

    private func sow(_ id: String, _ plot: inout Plot, at t: Date, _ today: Season?, _ rng: inout SeededRNG) {
        plot = Plot(tilled: true, crop: id, grown: 0, since: t, wateredAt: plot.wateredAt, weedsAt: t.addingTimeInterval(rng.nextDouble(in: life.weedMinHours...life.weedMaxHours) * 3600), fed: plot.fed)
        if let today, crop(id)?.likes?.contains(today) == true { plot.pace = skyRules.inSeason }
    }

    private func harvest(_ index: Int, keepSeed: Bool = false, _ save: inout GameSave, at t: Date, _ rng: inout SeededRNG) -> (crop: String, amount: Int, seeds: Int)? {
        guard var yard = save.yard, yard.plots.indices.contains(index), ripe(yard.plots[index], at: t), let crop = crop(yard.plots[index].crop) else { return nil }
        let care = stars(yard.plots[index], at: t)
        var amount = rng.nextInt(in: yields(yard.plots[index], crop, save.pet, at: t)), seeds = 0
        // Guardar simiente cuesta la mitad de la cosecha. Si no, un sobre sale solo de vez en cuando y con buen cuidado.
        if keepSeed { amount = max(1, amount / 2); seeds = care >= 3 ? 2 : 1 } else if rng.chance(life.seedBackChance * Double(care) / 3) { seeds = 1 }
        save.inventory[crop.food] = min(life.foodMax, (save.inventory[crop.food] ?? 0) + amount)
        yard.harvested[crop.id, default: 0] += amount
        yard.stock[crop.id, default: 0] += seeds
        yard.plots[index] = Plot(since: t)
        save.yard = yard
        if yard.harvested[crop.id] == amount { journal(&save, at: t, "firstHarvest", ["crop": crop.id]) }
        return (crop.id, amount, seeds)
    }

    /// Un huerto con algo ya creciendo: nadie empieza mirando tierra vacía.
    private func freshYard(at t: Date, _ rng: inout SeededRNG) -> YardState {
        var yard = YardState()
        yard.stock = life.starterSeeds
        yard.materials = life.starterMaterials
        for index in 0..<life.plots {
            var plot = Plot(since: t)
            if index < 2, life.wildCrops.count > index {
                let id = life.wildCrops[life.wildCrops.count - 1 - index]
                sow(id, &plot, at: t, nil, &rng)
                plot.wateredAt = t.addingTimeInterval(-life.dryHours * 3600 * (index == 0 ? 0.3 : 0.85))
                plot.grown = (crop(id)?.hours ?? 1) * 3600 * (index == 0 ? 0.62 : 0.3)
            }
            yard.plots.append(plot)
        }
        return yard
    }

    // MARK: Oficios

    /// El nivel n pide `craftMinutes · n²` minutos: el último tarda meses.
    public func craftLevel(_ craft: Craft, _ pet: Pet) -> Int {
        min(life.craftMax, Int(((pet.life?.minutes[craft.rawValue] ?? 0) / life.craftMinutes).squareRoot() + 1e-9))
    }

    // MARK: Qué le apetece

    private func able(_ save: GameSave, _ pet: Pet) -> Bool {
        pet.status == .active && !pet.sleep.isAsleep && pet.vital?.graveSince == nil && pet.clinic?.current?.isUnwell != true
            && !GameEngine.basics.contains { pet.needs[$0] <= balance.needs.criticalThreshold + GameEngine.epsilon }
    }

    /// Hay alguien mirando: ha tocado algo hace poco o tiene la pantalla abierta.
    private func watched(_ save: GameSave, at t: Date) -> Bool {
        t.timeIntervalSince(max(save.lastInteractionAt, save.watchedAt ?? .distantPast)) <= life.presenceMinutes * 60
    }

    /// Gusto innato por una actividad, de 0,5 a 1,5: cada individuo tiene sus aficiones.
    private func fondness(_ id: String, _ pet: Pet) -> Double { 0.5 + pet.genome.affinity("life:" + id) }

    private func phaseDone(_ project: Balance.LifeRules.Project, _ yard: YardState) -> Int {
        let done = yard.works[project.id] ?? 0
        return done <= 0 ? 0 : done >= project.sessions ? 3 : done * 2 < project.sessions ? 1 : 2
    }

    /// La obra en marcha; si no hay, la que se ha pedido, o la primera que se pueda pagar.
    func currentProject(_ yard: YardState, _ pet: Pet) -> Balance.LifeRules.Project? {
        let level = craftLevel(.build, pet), open = life.projects.filter { $0.level <= level && (yard.works[$0.id] ?? 0) < $0.sessions }
        if let wanted = open.first(where: { $0.id == yard.wanted }) { return wanted }
        return open.first { (yard.works[$0.id] ?? 0) > 0 } ?? open.first
    }
    private func affordable(_ project: Balance.LifeRules.Project, _ yard: YardState) -> Bool {
        (yard.works[project.id] ?? 0) > 0 || project.materials.allSatisfy { (yard.materials[$0.key] ?? 0) >= $0.value }
    }

    private struct Idea {
        var activity: Balance.LifeRules.Activity
        var weight: Double
        var plot: Int?
        var what: String?
    }

    /// Lo que se puede hacer ahora, con cuánto le tira cada cosa.
    private func ideas(_ save: GameSave, _ pet: Pet, _ state: LifeState, _ yard: YardState, at t: Date, tz: TimeZone, _ rng: inout SeededRNG) -> [Idea] {
        let phase = dayPhase(at: t, timeZone: tz), home = dwelling(of: save), today = season(at: t, save, tz)
        let air = save.biome.map { spell(at: t, biome: $0, save, tz).kind } ?? .sunny, floor = save.biome.map { ground(at: t, biome: $0, save, tz) } ?? (snow: 0, wet: 0)
        var out: [Idea] = []
        for item in life.activities {
            guard pet.stage >= item.minStage, item.phases?.contains(phase) ?? true, !available(item.at, in: home).isEmpty else { continue }
            if let last = state.lastAt[item.id], t < last.addingTimeInterval(item.cooldownHours * 3600) { continue }
            // Hay cosas que solo pide un tiempo o una estación, y con lluvia apetece menos salir.
            guard item.sky?.contains(air) ?? true, item.seasons?.contains(today) ?? true, floor.snow >= item.snow ?? 0, floor.wet >= item.wet ?? 0, item.id != "snowman" || yard.snowman == nil else { continue }
            var idea = Idea(activity: item, weight: item.weight, plot: nil, what: nil), urgent = false
            if item.sky == nil, item.snow == nil, item.wet == nil, !available(item.at, in: home).contains(where: { !skyRules.outdoors.contains($0) }) { idea.weight *= skyRules.outside[air.rawValue] ?? 1 }
            func plot(_ fits: (Plot) -> Bool) -> Bool {
                idea.plot = yard.plots.indices.first { fits(yard.plots[$0]) }
                return idea.plot != nil
            }
            if let farm = save.cozy?.farm {
                // En el juego tranquilo nada de esto hace falta: se le ve hacerlo porque le apetece.
                switch item.job {
                case .none, .sweep, .gather: break
                case .paint: idea.what = rng.pick(life.subjects)
                case .water, .weed: idea.plot = rng.nextInt(in: 0...(farm.plots - 1)); idea.what = farm.crop
                case .build: guard let id = save.cozy?.works.keys.sorted().first else { continue }; idea.what = id
                case .cook: idea.what = rng.pick(life.recipes)?.food
                default: continue
                }
                let mean = item.traits.map { pet.traits[$0] }.reduce(0, +) / Double(max(1, item.traits.count))
                idea.weight *= max(0.15, mean * mean / 2500) * fondness(item.id, pet) * timely(item.id, at: t, tz) * (state.recent.contains(item.id) ? life.recentFactor : 1)
                // Lo que se hace con un mueble tira más que hacer lo de siempre en el suelo.
                if available(item.at, in: home).contains(where: GameEngine.furnished.contains) { idea.weight *= 1.6 }
                out.append(idea)
                continue
            }
            switch item.job {
            case .none, .paint: break
            case .sweep: guard save.home.roomDirt.values.contains(where: { $0 > 8 }) else { continue }
            // Lo que cuesta conseguir no lo gasta sin más: cava si sobra material y hay algo que plantar, y siempre deja un sobre de cada.
            case .till: guard canTill(yard, times: 2), life.crops.contains(where: { open($0, today) && (yard.stock[$0.id] ?? 0) > 1 }), plot({ $0.crop == nil && !$0.tilled }) else { continue }; urgent = true
            case .sow:
                guard plot({ $0.crop == nil && $0.tilled }) else { continue }
                urgent = true
                let level = craftLevel(.garden, pet), growing = Set(yard.plots.compactMap(\.crop))
                let kept = life.crops.filter { $0.level <= level && open($0, today) && (yard.stock[$0.id] ?? 0) > 1 }.map(\.id)
                guard !kept.isEmpty else { continue }
                let varied = kept.filter { !growing.contains($0) }
                idea.what = rng.pick(varied.isEmpty ? kept : varied)
            case .water: guard air != .rain, plot({ $0.crop != nil && moisture($0, at: t) < 0.3 && !ripe($0, at: t) }) else { continue }; urgent = true
            case .weed: guard plot({ weedy($0, at: t) && !ripe($0, at: t) }) else { continue }; urgent = true
            case .harvest:
                guard plot({ ripe($0, at: t) && growth($0, at: t) - (crop($0.crop)?.hours ?? 0) * 3600 >= life.ripeWaitHours * 3600 * life.dryGrowth }) else { continue }
                urgent = true
                idea.what = yard.plots[idea.plot!].crop
            case .compost: guard (save.home.compost ?? 0) > 0, plot({ $0.crop != nil && !$0.fed && !ripe($0, at: t) }) else { continue }
            case .gather:
                let short = life.materials.filter { (yard.materials[$0] ?? 0) < life.materialMax }
                guard !short.isEmpty else { continue }
                if let asked = yard.asked, asked == "seed" || short.contains(asked) { idea.what = asked; idea.weight *= life.askedFactor; break }
                // Primero, lo que pide la próxima obra.
                let wants = currentProject(yard, pet).map { p in (yard.works[p.id] ?? 0) > 0 ? [] : p.materials.filter { (yard.materials[$0.key] ?? 0) < $0.value }.map(\.key).sorted() } ?? []
                idea.what = rng.chance(0.75) ? rng.pick(wants) ?? rng.pick(short) : rng.pick(short)
            case .build:
                guard let project = currentProject(yard, pet), affordable(project, yard) else { continue }
                idea.what = project.id
            case .cook:
                let level = craftLevel(.cook, pet), can = life.recipes.filter { r in
                    r.level <= level && (save.inventory[r.food] ?? 0) < life.foodMax && r.uses.allSatisfy { use in (save.inventory[crop(use.key)?.food ?? ""] ?? 0) >= use.value }
                }
                guard !can.isEmpty else { continue }
                let new = can.filter { yard.cooked[$0.food] == nil }
                idea.what = rng.pick(new.isEmpty ? can : new)?.food
            }
            if [.water, .weed, .compost].contains(item.job) { idea.what = idea.plot.flatMap { yard.plots[$0].crop } }
            if item.job == .paint { idea.what = rng.pick(life.subjects) }
            let mean = item.traits.map { pet.traits[$0] }.reduce(0, +) / Double(max(1, item.traits.count))
            idea.weight *= max(0.15, mean * mean / 2500) * fondness(item.id, pet) * timely(item.id, at: t, tz)
            if urgent { idea.weight *= life.urgentFactor } else if state.recent.contains(item.id) { idea.weight *= life.recentFactor }
            out.append(idea)
        }
        return out
    }

    // MARK: Simulación

    func lifeBoundaries(_ save: GameSave) -> [Date] {
        guard let state = save.pet?.life else { return [] }
        return state.doing.map { [$0.endsAt] } ?? state.nextAt.map { [$0] } ?? []
    }

    /// Empieza y termina lo que hace por su cuenta. Es lo último que se decide: nunca pasa por delante de una necesidad.
    func settleLife(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard !life.activities.isEmpty, var pet = save.pet, pet.hasHatched else { return false }
        var state = pet.life ?? LifeState(rng: SeededRNG(seed: pet.genome.seed).derived("life"))
        if save.yard == nil { save.yard = cozy != nil ? YardState() : freshYard(at: t, &state.rng); pet.life = state; save.pet = pet; return true }
        // Mientras llega a su casa no se va por ahí: está en lo que se cuenta.
        if let cozy = save.cozy, cozy.intro != .done { return false }
        // Una casa mayor abre más huerto. Las partidas de antes lo reciben igual.
        let room = cozy != nil ? 0 : life.plots(at: dwelling(of: save).level)
        while let count = save.yard?.plots.count, count < room { save.yard!.plots.append(Plot(since: t)) }
        let ready = able(save, pet)
        if let doing = state.doing {
            guard ready else {
                state.doing = nil
                state.nextAt = t.addingTimeInterval(60)
                pet.life = state
                save.pet = pet
                return true
            }
            guard t >= doing.endsAt else { return false }
            finish(doing, &save, state, at: t, &ctx)
            return true
        }
        guard ready else { return false }
        guard let next = state.nextAt else {
            state.nextAt = cozy != nil ? t : t.addingTimeInterval(life.presentRestMax * 60)
            pet.life = state
            save.pet = pet
            return true
        }
        guard t >= next, let yard = save.yard else { return false }
        let seen = watched(save, at: t)
        let list = ideas(save, pet, state, yard, at: t, tz: ctx.tz, &state.rng)
        var roll = state.rng.nextDouble() * list.reduce(0) { $0 + $1.weight }
        guard var chosen = list.last else {
            state.nextAt = t.addingTimeInterval(life.awayRestMax * 60)
            pet.life = state
            save.pet = pet
            return true
        }
        for idea in list { roll -= idea.weight; if roll < 0 { chosen = idea; break } }
        // Si llueve o nieva y puede hacerlo dentro, lo hace dentro.
        let item = chosen.activity, spots = available(item.at, in: dwelling(of: save)), inside = spots.filter { !skyRules.outdoors.contains($0) }
        let shelter = !inside.isEmpty && item.sky == nil && save.biome.map { [.rain, .snow].contains(spell(at: t, biome: $0, save, ctx.tz).kind) } ?? false
        let name = state.rng.pick(shelter ? inside : spots) ?? item.at[0]
        let place = name == "plot" ? "garden_bed_\((chosen.plot ?? 0) + 1)" : name == "site" ? "site_" + (chosen.what ?? "") : name
        // En el juego tranquilo cada cosa dura lo suyo, se mire o no: quien vuelve al rato la encuentra en lo mismo.
        let long = cozy.map { $0.routine.minutes[0]...$0.routine.minutes[1] }
        let minutes = state.rng.nextDouble(in: long ?? (seen ? life.presentMin...life.presentMax : life.awayMin...life.awayMax))
        state.doing = Doing(id: item.id, place: place, plot: chosen.plot, what: chosen.what, startedAt: t, endsAt: t.addingTimeInterval(minutes * 60))
        state.recent = Array((state.recent + [item.id]).suffix(life.recentCount))
        pet.life = state
        save.pet = pet
        return true
    }

    private func finish(_ doing: Doing, _ save: inout GameSave, _ before: LifeState, at t: Date, _ ctx: inout SimContext) {
        var state = before
        guard let item = life.activities.first(where: { $0.id == doing.id }), var pet = save.pet, var yard = save.yard else {
            state.doing = nil
            save.pet?.life = state
            return
        }
        let seen = watched(save, at: t), spent = max(0, doing.endsAt.timeIntervalSince(doing.startedAt)), craft = item.craft, was = craftLevel(craft, pet)
        state.doing = nil
        // De una escena se pasa a la siguiente.
        state.nextAt = cozy != nil ? t : t.addingTimeInterval(state.rng.nextDouble(in: seen ? life.presentRestMin...life.presentRestMax : life.awayRestMin...life.awayRestMax) * 60)
        state.lastAt[item.id] = t
        state.minutes[craft.rawValue, default: 0] += spent / 60 * roomBoost("study", save) * findBoost(craft, save)
        state.times[item.id, default: 0] += 1
        for (name, perHour) in item.needs { if let kind = NeedKind(rawValue: name) { pet.needs[kind] = settled(pet.needs[kind], perHour * spent / 3600) } }
        for trait in item.traits { pet.traits.nudge(trait, by: 0.01) }
        var what = doing.what ?? "", amount = 0
        func plot(_ change: (inout Plot) -> Void) {
            guard let i = doing.plot, yard.plots.indices.contains(i) else { return }
            advance(&yard.plots[i], to: t)
            change(&yard.plots[i])
        }
        switch cozy != nil && item.job != .paint ? .none : item.job {
        case .none: if item.id == "snowman" { yard.snowman = t }
        case .sweep: for key in save.home.roomDirt.keys { save.home.roomDirt[key] = max(0, (save.home.roomDirt[key] ?? 0) - 14) }
        case .till:
            if canTill(yard), let i = doing.plot, yard.plots.indices.contains(i), yard.plots[i].crop == nil, !yard.plots[i].tilled { payTill(&yard); yard.plots[i].tilled = true }
        case .water: plot { $0.wateredAt = t }
        case .weed:
            let next = t.addingTimeInterval(state.rng.nextDouble(in: life.weedMinHours...life.weedMaxHours) * 3600)
            plot { $0.weedsAt = next }
        case .compost:
            if (save.home.compost ?? 0) > 0 { save.home.compost! -= 1; plot { $0.fed = true } }
        case .sow:
            if let i = doing.plot, yard.plots.indices.contains(i), yard.plots[i].crop == nil, yard.plots[i].tilled, crop(what) != nil {
                if let left = yard.stock[what], left > 0 { yard.stock[what] = left - 1; sow(what, &yard.plots[i], at: t, season(at: t, save, ctx.tz), &state.rng) }
            }
        case .harvest:
            save.pet = pet
            // Sin un solo sobre en casa, guarda simiente para poder seguir.
            let bare = !yard.stock.values.contains { $0 > 0 }
            if let i = doing.plot, let got = harvest(i, keepSeed: bare, &save, at: t, &state.rng) { what = got.crop; amount = got.amount; ctx.events.append(.harvested(crop: got.crop, amount: got.amount, alone: true)); if got.seeds > 0 { ctx.events.append(.seedsFound(crop: got.crop, quantity: got.seeds)) } }
            pet = save.pet ?? pet
            yard = save.yard ?? yard
        case .gather:
            let seeking = what == "seed"
            if state.rng.chance(seeking ? life.askedSeedChance : life.gatherSeedChance) {
                let level = craftLevel(.nature, pet), pool = life.crops.filter { $0.season == nil && (life.wildCrops.contains($0.id) || ($0.level > 0 && $0.level <= level / 2)) }.map(\.id), today = season(at: t, save, ctx.tz)
                // Los de temporada casi siempre salen así: buscando en su estación.
                let special = life.crops.first { $0.season == today }.flatMap { level >= $0.level && state.rng.chance(skyRules.seasonSeed) ? $0.id : nil }
                what = "seed." + (special ?? state.rng.pick(pool) ?? life.wildCrops[0])
                yard.stock[String(what.dropFirst(5)), default: 0] += 1
                amount = 1
                ctx.events.append(.seedsFound(crop: String(what.dropFirst(5)), quantity: 1))
                break
            }
            // Buscaba semillas y no las encontró: vuelve con algo del camino.
            if seeking { what = state.rng.pick(life.materials) ?? life.materials[0] }
            amount = min(life.materialMax - (yard.materials[what] ?? 0), state.rng.nextInt(in: life.gatherMin...life.gatherMax) + craftLevel(.nature, pet) / 4)
            yard.materials[what, default: 0] += max(0, amount)
        case .build:
            if let project = life.projects.first(where: { $0.id == what }), affordable(project, yard) {
                let old = phaseDone(project, yard)
                if (yard.works[what] ?? 0) == 0 { for (key, cost) in project.materials { yard.materials[key, default: 0] -= cost } }
                yard.works[what, default: 0] += 1
                let phase = phaseDone(project, yard)
                amount = phase
                if phase == 3, old < 3 {
                    if yard.wanted == what { yard.wanted = nil }
                    journal(&save, at: t, "project", ["project": what])
                    ctx.events.append(.projectDone(id: what))
                    pet.life = state
                    save.pet = pet
                    save.yard = yard
                    grantXP(life.projectXP, &save, at: t, events: &ctx.events)
                    pet = save.pet ?? pet
                }
            }
        case .cook:
            if let recipe = life.recipes.first(where: { $0.food == what }), recipe.uses.allSatisfy({ (save.inventory[crop($0.key)?.food ?? ""] ?? 0) >= $0.value }) {
                for (key, cost) in recipe.uses { if let food = crop(key)?.food { save.inventory[food, default: 0] -= cost } }
                amount = 1 + (craftLevel(.cook, pet) >= 6 ? 1 : 0)
                save.inventory[what] = min(life.foodMax, (save.inventory[what] ?? 0) + amount)
                if yard.cooked[what] == nil { journal(&save, at: t, "firstDish", ["food": what]) }
                yard.cooked[what, default: 0] += amount
                ctx.events.append(.cooked(food: what))
            }
        case .paint:
            yard.painted += 1
            yard.artworks.append(Artwork(number: yard.painted, at: t, subject: what, seed: yard.painted * 7919, skill: craftLevel(.art, pet)))
            if yard.artworks.count > life.artworksMax { yard.artworks.removeFirst(yard.artworks.count - life.artworksMax) }
            ctx.events.append(.painted(subject: what, number: yard.painted))
        }
        pet.life = state
        save.pet = pet
        save.yard = yard
        ctx.note(t, "life." + item.id, ["what": what, "amount": String(amount), "minutes": String(Int(spent / 60))])
        ctx.events.append(.activityDone(id: item.id, what: what, amount: amount))
        if cozy != nil { firstUse(doing, &save, at: t, &ctx) }
        let before = ctx.events.count
        lookAround(item.id, &save, at: t, tz: ctx.tz, &ctx.events)
        for case let .found(id, _, first, _) in ctx.events.dropFirst(before) where first { ctx.note(t, "find", ["find": id]) }
        let now = craftLevel(craft, pet)
        if now > was, cozy == nil {
            journal(&save, at: t, "craft", ["craft": craft.rawValue, "level": String(now)])
            ctx.events.append(.craftLevel(craft: craft, level: now))
            grantXP(life.craftXP, &save, at: t, events: &ctx.events)
        }
    }

    /// Entretenerse no puede llevar una necesidad a zona crítica.
    private func settled(_ value: Double, _ change: Double) -> Double {
        let floor = balance.needs.attentionThreshold
        return change < 0 ? (value <= floor ? value : max(floor, value + change)) : value + change
    }

    /// Alguien llega o sigue mirando: lo que hacía a su ritmo largo termina pronto y luego trabaja a ratos cortos.
    public func watch(_ save: inout GameSave, at now: Date) {
        let new = !watched(save, at: now)
        save.watchedAt = now
        if new { arrive(&save, at: now); hurry(&save, at: now) }
    }
    func arrive(_ save: inout GameSave, at now: Date) {
        guard var state = save.pet?.life else { return }
        if var doing = state.doing { doing.endsAt = min(doing.endsAt, now.addingTimeInterval(life.arriveMinutes * 60)); state.doing = doing }
        if let next = state.nextAt { state.nextAt = min(next, now.addingTimeInterval(life.presentRestMax * 60)) }
        save.pet?.life = state
    }

    // MARK: Lo que hace quien juega

    func applyLife(_ command: GameCommand, now: Date, tz: TimeZone, _ save: inout GameSave, _ events: inout [GameEvent]) throws {
        guard var pet = save.pet, pet.hasHatched else { throw GameError.notHatched }
        guard pet.status == .active else { throw GameError.dead }
        guard var yard = save.yard, var state = pet.life else { throw GameError.notNeeded }
        /// Si estaba con ese mismo bancal, busca otra cosa que hacer.
        func free(_ index: Int) {
            guard state.doing?.plot == index else { return }
            state.doing = nil
            state.nextAt = now.addingTimeInterval(life.presentRestMin * 60)
        }
        switch command {
        case let .tend(index, action):
            guard yard.plots.indices.contains(index) else { throw GameError.invalidValue }
            var plot = yard.plots[index]
            advance(&plot, to: now)
            let crop = plot.crop ?? ""
            switch action {
            case .till:
                guard plot.crop == nil, !plot.tilled else { throw GameError.notNeeded }
                if let missing = life.tillCost.keys.sorted().first(where: { (yard.materials[$0] ?? 0) < life.tillCost[$0]! }) { throw GameError.notInInventory(missing) }
                payTill(&yard)
                plot.tilled = true
            case .water: guard plot.crop != nil, moisture(plot, at: now) < 0.9, !ripe(plot, at: now) else { throw GameError.notNeeded }; plot.wateredAt = now
            case .weed:
                guard weedy(plot, at: now) else { throw GameError.notNeeded }
                plot.weedsAt = now.addingTimeInterval(state.rng.nextDouble(in: life.weedMinHours...life.weedMaxHours) * 3600)
            case .compost:
                guard plot.crop != nil, !plot.fed, !ripe(plot, at: now) else { throw GameError.notNeeded }
                guard (save.home.compost ?? 0) > 0 else { throw GameError.notInInventory("compost") }
                save.home.compost! -= 1
                plot.fed = true
            case .harvest, .seed:
                guard ripe(plot, at: now) else { throw GameError.notNeeded }
                free(index)
                let got = harvest(index, keepSeed: action == .seed, &save, at: now, &state.rng)
                save.pet?.life = state
                touch(&save, now: now, tz: tz)
                if let got {
                    events.append(.harvested(crop: got.crop, amount: got.amount, alone: false))
                    events.append(.tended(action: action, crop: got.crop))
                    if got.seeds > 0 { events.append(.seedsFound(crop: got.crop, quantity: got.seeds)) }
                    careXP(&save, category: "harvest", meaningful: true, now: now, tz: tz, events: &events)
                }
                return
            }
            yard.plots[index] = plot
            free(index)
            events.append(.tended(action: action, crop: crop))
        case let .sowPlot(index, id):
            guard yard.plots.indices.contains(index), yard.plots[index].crop == nil, yard.plots[index].tilled else { throw GameError.invalidValue }
            guard let crop = crop(id), crop.level <= craftLevel(.garden, pet) else { throw GameError.unknownItem(id) }
            guard open(crop, season(at: now, save, tz)) else { throw GameError.outOfSeason(crop.season!.rawValue) }
            guard let left = yard.stock[id], left > 0 else { throw GameError.notInInventory(id) }
            yard.stock[id] = left - 1
            sow(id, &yard.plots[index], at: now, season(at: now, save, tz), &state.rng)
            free(index)
            events.append(.sown(crop: id))
        case let .buySeeds(id, quantity):
            guard let crop = crop(id), crop.level <= craftLevel(.garden, pet) else { throw GameError.unknownItem(id) }
            guard open(crop, season(at: now, save, tz)) else { throw GameError.outOfSeason(crop.season!.rawValue) }
            guard quantity > 0, quantity <= 20 else { throw GameError.invalidQuantity }
            let cost = crop.price * quantity
            guard save.wallet.seeds >= cost else { throw GameError.insufficientSeeds(needed: cost, available: save.wallet.seeds) }
            save.wallet.seeds -= cost
            yard.stock[id, default: 0] += quantity
            ledger(&save, id: save.rng.nextUUID(), at: now, seeds: -cost, items: ["packet." + id: quantity], reason: "buy", source: id)
            events.append(.bought(itemID: "packet." + id, quantity: quantity, cost: cost))
        case let .wantProject(id):
            guard let project = life.projects.first(where: { $0.id == id }), project.level <= craftLevel(.build, pet), (yard.works[id] ?? 0) < project.sessions else { throw GameError.unknownItem(id) }
            yard.wanted = id
            events.append(.projectWanted(id: id))
        case let .askFor(what):
            guard what.map({ $0 == "seed" || life.materials.contains($0) }) ?? true else { throw GameError.unknownItem(what ?? "") }
            yard.asked = what
            events.append(.askedFor(what: what ?? ""))
        default: throw GameError.invalidValue
        }
        pet.life = state
        save.pet = pet
        save.yard = yard
        touch(&save, now: now, tz: tz)
    }

    // MARK: Lectura

    public func lifeReport(of save: GameSave, at now: Date, timeZone tz: TimeZone) -> LifeReport? {
        guard let pet = save.pet, pet.hasHatched, let yard = save.yard, let state = pet.life else { return nil }
        let garden = craftLevel(.garden, pet), building = craftLevel(.build, pet), kitchen = craftLevel(.cook, pet), current = currentProject(yard, pet)?.id, today = season(at: now, save, tz)
        return LifeReport(
            doing: state.doing, secondsLeft: state.doing.map { max(0, $0.endsAt.timeIntervalSince(now)) },
            plots: cozy != nil ? farmPlots(save, at: now) : yard.plots.enumerated().map { index, plot in
                let crop = crop(plot.crop), k = crop.map { growth(plot, at: now) / ($0.hours * 3600) } ?? 0
                return PlotReport(index: index, crop: plot.crop, food: crop?.food,
                                  stage: crop == nil ? (plot.tilled ? "tilled" : "bare") : ripe(plot, at: now) ? "ripe" : k < 0.18 ? "sprout" : k < 0.55 ? "young" : "grown",
                                  progress: k.clamped(0, 1), secondsLeft: secondsLeft(plot, at: now), moisture: moisture(plot, at: now), weeds: weedy(plot, at: now), fed: plot.fed,
                                  stars: stars(plot, at: now), yieldMin: crop.map { yields(plot, $0, pet, at: now).lowerBound } ?? 0, yieldMax: crop.map { yields(plot, $0, pet, at: now).upperBound } ?? 0, chore: chore(plot, save, pet, today, at: now), brisk: plot.pace != nil)
            },
            crafts: Craft.allCases.map { craft in
                let level = craftLevel(craft, pet), minutes = state.minutes[craft.rawValue] ?? 0, from = life.craftMinutes * Double(level * level), to = life.craftMinutes * Double((level + 1) * (level + 1))
                return CraftReport(id: craft.rawValue, level: level, into: level >= life.craftMax ? 0 : minutes - from, needed: level >= life.craftMax ? 0 : to - from)
            },
            crops: life.crops.map { CropReport(id: $0.id, food: $0.food, level: $0.level, price: $0.price, hours: $0.hours, stock: yard.stock[$0.id] ?? 0, known: $0.level <= garden,
                                                  likes: ($0.likes ?? []).map(\.rawValue), season: $0.season?.rawValue, open: open($0, today), brisk: $0.likes?.contains(today) ?? false) },
            projects: life.projects.map { ProjectReport(id: $0.id, level: $0.level, done: yard.works[$0.id] ?? 0, sessions: $0.sessions, phase: phaseDone($0, yard), materials: $0.materials, known: $0.level <= building, current: $0.id == current) },
            recipes: life.recipes.map { RecipeReport(food: $0.food, uses: $0.uses, level: $0.level, times: yard.cooked[$0.food] ?? 0, known: $0.level <= kitchen) },
            materials: yard.materials, materialMax: life.materialMax, tillCost: life.tillCost, closedPlots: Array(life.morePlots.dropFirst(max(0, yard.plots.count - life.plots))), asked: yard.asked, compost: save.home.compost ?? 0, artworks: yard.artworks,
            likes: life.activities.filter { $0.job == .none || $0.job == .paint }.sorted { fondness($0.id, pet) > fondness($1.id, pet) }.prefix(3).map(\.id)
        )
    }
}
