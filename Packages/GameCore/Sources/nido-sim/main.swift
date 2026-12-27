import Foundation
import GameCore

// Simulador de ritmos y economía. Uso:
//   nido-sim [--days N] [--mode serene|standard|challenge] [--profile casual|moderate|intensive|absent|all] [--seed N]
// Recorre el tiempo con un cuidador sintético y resume necesidades, eventos críticos, nivel y saldo.

struct Options {
    var days = 30.0
    var modes: [CareMode] = CareMode.allCases
    var profiles = ["casual", "moderate", "intensive", "absent"]
    var seed: UInt64 = 2027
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

func simulate(engine: GameEngine, mode: CareMode, profile: String, days: Double, seed: UInt64) {
    let tz = TimeZone(identifier: "Europe/Madrid")!
    // 15 de enero de 2027, 07:00 locales.
    var now = Date(timeIntervalSince1970: 1_799_992_800)
    let start = now
    var save = engine.newGame(now: now, seed: seed, timeZoneID: tz.identifier)
    var report = Report()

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

    func visit() {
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
        for skill in engine.skillsReport(of: save, at: now, timeZone: tz)?.skills ?? [] {
            for level in Set(skill.talents.map(\.level)) where !skill.talents.contains(where: { $0.level == level && $0.chosen }) {
                if let talent = skill.talents.first(where: { $0.level == level && $0.unlocked }) { _ = run(.chooseTalent(talent.id)) }
            }
        }
        if let goals = engine.goalsReport(of: save, at: now, timeZone: tz) {
            for quest in goals.starter + goals.daily + goals.weekly where quest.completed && !quest.claimed { count(run(.claimQuest(quest.id))) }
        }
    }

    let end = now.addingTimeInterval(days * 86400)
    let hours = visitHours(profile)
    let step: TimeInterval = 15 * 60
    while now < end {
        now = now.addingTimeInterval(step)
        count(engine.reconcile(&save, to: now, timeZone: tz))
        let local = (now.timeIntervalSince1970 + Double(tz.secondsFromGMT(for: now))).truncatingRemainder(dividingBy: 86400) / 3600
        if hours.contains(where: { abs($0 - local) < 0.01 }) { visit() }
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
}

let options = parse()
do {
    let engine = try GameEngine.standard()
    print("NIDO · simulación de \(Int(options.days)) días (semilla \(options.seed))")
    for mode in options.modes {
        for profile in options.profiles {
            simulate(engine: engine, mode: mode, profile: profile, days: options.days, seed: options.seed)
        }
    }
} catch {
    print("No se pudo cargar el contenido: \(error)")
    exit(1)
}
