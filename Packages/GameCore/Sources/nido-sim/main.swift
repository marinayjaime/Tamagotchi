import Foundation
import GameCore

// Simulador de ritmos y economía. Uso:
//   nido-sim [--days N] [--mode serene|standard|challenge] [--profile casual|moderate|intensive|absent|all] [--seed N] [--tasks yes|no]
// Recorre el tiempo con un cuidador sintético y resume necesidades, eventos críticos, nivel y saldo.

struct Options {
    var days = 30.0
    var modes: [CareMode] = CareMode.allCases
    var profiles = ["casual", "moderate", "intensive", "absent"]
    var seed: UInt64 = 2027
    /// Hace las tareas de la etapa que le faltan, o solo cuida.
    var follows = true
}

func parse() -> Options {
    var options = Options()
    var args = Array(CommandLine.arguments.dropFirst())
    while !args.isEmpty {
        let flag = args.removeFirst()
        guard !args.isEmpty else { break }
        let value = args.removeFirst()
        switch flag {
        case "--days": options.days = Double(value) ?? options.days
        case "--mode": if let mode = CareMode(rawValue: value) { options.modes = [mode] }
        case "--profile": if value != "all" { options.profiles = [value] }
        case "--tasks": options.follows = value != "no"
        case "--seed": options.seed = UInt64(value) ?? options.seed
        default: break
        }
    }
    return options
}

/// Horas locales de visita de cada perfil.
func visitHours(_ profile: String) -> [Double] {
    switch profile {
    case "none": return []
    case "daily": return [20.5]
    case "casual": return [8.5, 20.5]
    case "moderate": return [8, 13.5, 18, 21.5]
    case "intensive": return [7.75, 9.5, 11.5, 13.5, 15.5, 17.5, 19.5, 21.5]
    default: return []
    }
}

struct Report {
    var samples = 0
    var sums: [NeedKind: Double] = [:]
    var mins: [NeedKind: Double] = [:]
    var criticalEvents = 0
    var accidents = 0
    var caretaker = 0
    var grave = 0
    var diedDay: Double?
    var visits = 0
    var goalSeeds = 0
}

func simulate(engine: GameEngine, mode: CareMode, profile: String, days: Double, seed: UInt64, follows: Bool) {
    let tz = TimeZone(identifier: "Europe/Madrid")!
    // 15 de enero de 2027, 07:00 locales.
    var now = Date(timeIntervalSince1970: 1_799_992_800)
    let start = now
    var save = engine.newGame(now: now, seed: seed, timeZoneID: tz.identifier)
    var report = Report()
    let hours = visitHours(profile)

    func run(_ command: GameCommand) -> [GameEvent] {
        (try? engine.perform(GameAction(at: now, command: command), on: &save, timeZone: tz).get()) ?? []
    }
    _ = run(.createEgg(lineage: .brumal, name: "Sim", pronouns: "", caretakerName: "", careMode: mode,
                       bedtimeMinutes: 22 * 60, wakeMinutes: 7 * 60 + 30))

    func count(_ events: [GameEvent]) {
        for event in events {
            switch event {
            case .needBecameCritical: report.criticalEvents += 1
            case .accident: report.accidents += 1
            case .caretakerHelped: report.caretaker += 1
            case .becameGrave: report.grave += 1
            case .died: report.diedDay = now.timeIntervalSince(start) / 86400
            case let .questClaimed(_, seeds, _): report.goalSeeds += seeds
            default: break
            }
        }
    }

    var spent = 0, sown = 0
    var visit = 0.0, grew: [String] = [], stage = save.pet?.stage
    /// Atiende a quien esté de visita, abre paquetes, hace favores, sale una vez al día y amplía la casa cuando puede.
    func neighbours() {
        func company(_ all: Bool) {
            let liked = engine.villageReport(of: save, at: now, timeZone: tz).flatMap { state in state.here.flatMap { here in state.friends.first { $0.id == here.who } } }?.loves ?? []
            _ = run(.visitAct(.greet, nil)); _ = run(.visitAct(.play, nil)); if all { _ = run(.visitAct(.help, nil)) }
            _ = run(.visitAct(.snack, liked.first { (save.inventory[$0] ?? 0) > 0 } ?? engine.catalog.foods.first { $0.basic }?.id))
            if let spare = save.home.dwelling?.stock.keys.sorted().first { _ = run(.visitAct(.gift, spare)) }
        }
        guard let state = engine.villageReport(of: save, at: now, timeZone: tz) else { return }
        for parcel in state.parcels { _ = run(.openParcel(parcel.id)) }
        if state.here != nil { company(false) }
        for job in state.jobs where job.ready { _ = run(.deliver(who: job.who, chapter: job.chapter > 0)) }
        if state.here == nil, let who = state.friends.filter({ $0.visit == "open" }).max(by: { $0.hearts < $1.hearts }) {
            _ = run(.goVisit(who: who.id))
            if engine.villageReport(of: save, at: now, timeZone: tz)?.here?.away == true {
                company(true)
                for item in engine.tripPlan(of: save)?.plan.items.prefix(7) ?? [] { _ = run(.searchHome(item: item.id)) }
                _ = run(.comeHome)
            }
        }
        if engine.homeReport(of: save, at: now)?.next?.ready == true { _ = run(.growHome) }
    }

    func attend() {
        guard let pet = save.pet, pet.hasHatched else { return }
        report.visits += 1
        _ = run(.checkIn)
        if pet.status == .dead { return }
        if pet.vital?.graveSince != nil { _ = run(.intensiveCare) }
        if save.pet?.sleep.isAsleep == true { return }
        let basics = engine.catalog.foods.filter { $0.basic && $0.minStage <= pet.stage }
        var guardCount = 0
        while let current = save.pet, current.needs.hydration < 70, guardCount < 3 { _ = run(.giveWater); guardCount += 1; _ = current }
        guardCount = 0
        while let current = save.pet, current.needs.satiety < 70, guardCount < 4 {
            let food = basics[(report.visits + guardCount) % max(1, basics.count)]
            count(run(.feed(foodID: food.id)))
            guardCount += 1
        }
        if let current = save.pet, current.needs.bathroom < 70 { _ = run(.useToilet) }
        for _ in 0..<2 { for mess in save.home.messes ?? [] { _ = run(.cleanMess(mess.id)) } }
        if engine.dirt(save, .den) > 0 { _ = run(.cleanRoom(.den)) }
        if let current = save.pet, current.needs.hygiene < 55 { _ = run(.bath(quality: 0.8)) }
        for _ in 0..<3 { _ = run(.caress) }
        if let current = save.pet, current.stage >= .baby, engine.canPlay(current) {
            _ = run(.playWithToy(toyID: "ovillo_musgo"))
            if profile != "casual" || report.visits % 2 == 0 {
                count(run(.completeMiniGame(gameID: "rocio_veloz", score: 70, durationSeconds: 60)))
                count(run(.completeMiniGame(gameID: "bosque_memoria", score: 80, durationSeconds: 90)))
                count(run(.completeMiniGame(gameID: "jardin_colores", score: 150, durationSeconds: 120)))
                count(run(.completeMiniGame(gameID: "latidos_luz", score: 130, durationSeconds: 55)))
            }
        }
        // Quien mira la pestaña «Etapa» hace lo que le falta.
        if follows, let growth = engine.goalsReport(of: save, at: now, timeZone: tz)?.growth, let current = save.pet, !current.sleep.isAsleep {
            for task in growth.tasks where !task.done {
                switch task.metric {
                case "plays": _ = run(.playWithToy(toyID: "ovillo_musgo"))
                case "baths": _ = run(.bath(quality: 0.9))
                case "brushings": _ = run(.brushTeeth)
                case "checkups": for tool in engine.balance.clinic.tools { _ = run(.examine(tool: tool)) }
                case "sleeps": if visit == hours.last { _ = run(.startSleep) }
                case "foods":
                    if let food = engine.catalog.foods.first(where: { food in
                        food.minStage <= current.stage && !current.careProfile.foodsTried.contains(food.id) && (food.basic || (save.inventory[food.id] ?? 0) > 0 || food.homemade != true && food.price < save.wallet.seeds / 2)
                    }) {
                        if !food.basic, (save.inventory[food.id] ?? 0) == 0 { _ = run(.buy(itemID: food.id, quantity: 1)) }
                        _ = run(.feed(foodID: food.id))
                    }
                default: break
                }
            }
            for (index, plot) in (engine.lifeReport(of: save, at: now, timeZone: tz)?.plots ?? []).enumerated() {
                if plot.stage == "ripe" { _ = run(.tend(plot: index, .harvest)) } else if plot.weeds { _ = run(.tend(plot: index, .weed)) } else if plot.crop != nil, plot.moisture < 0.4 { _ = run(.tend(plot: index, .water)) }
                else if plot.chore == "till" { _ = run(.tend(plot: index, .till)) }
                guard let life = engine.lifeReport(of: save, at: now, timeZone: tz), life.plots[index].stage == "tilled" else { continue }
                let known = life.crops.filter(\.known)
                if known.allSatisfy({ $0.stock == 0 }), let dear = known.last(where: { $0.price <= save.wallet.seeds }) { _ = run(.buySeeds(crop: dear.id, quantity: 1)); spent += dear.price }
                if let crop = engine.lifeReport(of: save, at: now, timeZone: tz)?.crops.last(where: { $0.known && $0.stock > 0 }) { _ = run(.sowPlot(index, crop: crop.id)); sown += 1 }
            }
            if let life = engine.lifeReport(of: save, at: now, timeZone: tz) {
                let short = life.tillCost.filter { (life.materials[$0.key] ?? 0) < $0.value * 2 }.keys.sorted().first
                if life.asked != short { _ = run(.askFor(short)) }
            }
        }
        for skill in engine.skillsReport(of: save, at: now, timeZone: tz)?.skills ?? [] {
            for level in Set(skill.talents.map(\.level)) where !skill.talents.contains(where: { $0.level == level && $0.chosen }) {
                if let talent = skill.talents.first(where: { $0.level == level && $0.unlocked }) { _ = run(.chooseTalent(talent.id)) }
            }
        }
        if let goals = engine.goalsReport(of: save, at: now, timeZone: tz) {
            for quest in goals.starter + goals.daily + goals.weekly where quest.completed && !quest.claimed { count(run(.claimQuest(quest.id))) }
        }
        if follows { neighbours() }
    }

    let end = now.addingTimeInterval(days * 86400)
    let step: TimeInterval = 15 * 60
    while now < end {
        now = now.addingTimeInterval(step)
        count(engine.reconcile(&save, to: now, timeZone: tz))
        let local = (now.timeIntervalSince1970 + Double(tz.secondsFromGMT(for: now))).truncatingRemainder(dividingBy: 86400) / 3600
        if hours.contains(where: { abs($0 - local) < 0.01 }) { visit = hours.min { abs($0 - local) < abs($1 - local) } ?? 0; attend() }
        if let next = save.pet?.stage, next != stage { stage = next; grew.append("\(next.rawValue) " + String(format: "%.1f", now.timeIntervalSince(start) / 86400)) }
        if let pet = save.pet, pet.hasHatched, pet.status == .active {
            report.samples += 1
            for kind in NeedKind.allCases {
                report.sums[kind, default: 0] += pet.needs[kind]
                report.mins[kind] = min(report.mins[kind] ?? 100, pet.needs[kind])
            }
        }
    }

    guard let pet = save.pet else { return }
    let level = engine.balance.levelInfo(totalXP: pet.totalXP).level
    func avg(_ kind: NeedKind) -> String {
        String(format: "%3.0f/%3.0f", report.sums[kind, default: 0] / Double(max(1, report.samples)), report.mins[kind] ?? 0)
    }
    let line = [
        mode.rawValue.padding(toLength: 9, withPad: " ", startingAt: 0),
        profile.padding(toLength: 9, withPad: " ", startingAt: 0),
        "nivel \(String(level).padding(toLength: 3, withPad: " ", startingAt: 0))",
        "semillas \(String(save.wallet.seeds).padding(toLength: 5, withPad: " ", startingAt: 0))",
        "habilidades \(SkillID.allCases.map { String(engine.skillLevel($0, of: pet)) }.joined(separator: "/"))",
        "de misiones \(String(report.goalSeeds).padding(toLength: 4, withPad: " ", startingAt: 0))",
        "etapa \(pet.stage.rawValue.padding(toLength: 10, withPad: " ", startingAt: 0))",
        "forma \((pet.formID ?? "-").padding(toLength: 9, withPad: " ", startingAt: 0))",
        "vínculo \(String(format: "%3.0f", engine.balance.bondPercent(for: pet.bondXP)))",
        "críticos \(report.criticalEvents)", "limpiezas \(report.accidents)",
        "cuidadora \(report.caretaker)", "graves \(report.grave)", report.diedDay.map { String(format: "MUERE día %.1f", $0) } ?? "vive",
        "| media/mín: sac \(avg(.satiety)) hid \(avg(.hydration)) ene \(avg(.energy)) ale \(avg(.happiness))"
            + " hig \(avg(.hygiene)) soc \(avg(.social)) est \(avg(.stimulation)) sal \(avg(.health))",
    ].joined(separator: "  ")
    print(line)
    if !grew.isEmpty { print("          crece: " + grew.joined(separator: " · ")) }
    if let growth = engine.goalsReport(of: save, at: now, timeZone: tz)?.growth { print("          le falta: \(growth.done)/\(growth.need) · " + growth.tasks.filter { !$0.done }.map { "\($0.metric) \($0.progress)/\($0.target)" }.joined(separator: ", ")) }
    print("          huerto: \(sown) siembras a mano, \(spent) semillas en sobres, cosechado \(save.yard?.harvested.values.reduce(0, +) ?? 0), material \(save.yard?.materials.sorted { $0.key < $1.key }.map { "\($0.key) \($0.value)" }.joined(separator: " ") ?? ""), sobres \(save.yard?.stock.values.reduce(0, +) ?? 0), obras \(save.yard?.works.values.reduce(0, +) ?? 0) ratos")
    let folk = engine.villageReport(of: save, at: now, timeZone: tz)?.friends.filter(\.met) ?? [], counts = save.goals?.counts ?? [:]
    print("          vecinos: \(folk.count), corazones \(folk.map { String($0.hearts) }.joined(separator: "/")), planes \(folk.reduce(0) { $0 + $1.chapter }), " + ["friendActs", "errands", "trips", "finds"].map { "\($0) \(counts[$0] ?? 0)" }.joined(separator: ", ") + ", casa \(engine.homeReport(of: save, at: now)?.level ?? 0)")
    if let found = engine.findsReport(of: save, at: now, timeZone: tz) { print("          hallazgos: \(found.got) de \(found.total) en \(found.groups.flatMap(\.items).reduce(0) { $0 + $1.count }), series \(found.groups.map { "\($0.id) \($0.got)" }.joined(separator: " ")), nivel \(engine.balance.levelInfo(totalXP: pet.totalXP).level)") }
    let medals = engine.goalsReport(of: save, at: now, timeZone: tz)?.medals ?? []
    print("          medallas: \(medals.reduce(0) { $0 + $1.tier }) de \(medals.reduce(0) { $0 + $1.tiers }) peldaños")
}

let options = parse()
do {
    let engine = try GameEngine.standard()
    print("NIDO · simulación de \(Int(options.days)) días (semilla \(options.seed))")
    for mode in options.modes {
        for profile in options.profiles {
            simulate(engine: engine, mode: mode, profile: profile, days: options.days, seed: options.seed, follows: options.follows)
        }
    }
} catch {
    print("No se pudo cargar el contenido: \(error)")
    exit(1)
}
