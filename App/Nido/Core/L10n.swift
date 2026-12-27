import Foundation
import GameCore

/// Textos localizados con idioma elegible dentro de la app (es / en).
enum L10n {
    static let supported = ["es", "en"]
    static var code: String = L10n.systemDefault {
        didSet { if oldValue != code { cached = nil } }
    }
    private static var cached: Bundle?

    static var systemDefault: String {
        let preferred = Locale.preferredLanguages.first ?? "es"
        return preferred.hasPrefix("en") ? "en" : "es"
    }

    static var bundle: Bundle {
        if let cached { return cached }
        let found = Bundle.main.path(forResource: code, ofType: "lproj").flatMap(Bundle.init(path:)) ?? Bundle.main
        cached = found
        return found
    }

    static var locale: Locale { Locale(identifier: code == "en" ? "en_GB" : "es_ES") }

    static func has(_ key: String) -> Bool {
        bundle.localizedString(forKey: key, value: "\u{1}", table: nil) != "\u{1}"
    }
}

/// Texto localizado. Los parámetros se insertan en `%@` por orden.
func L(_ key: String, _ args: String...) -> String {
    let format = L10n.bundle.localizedString(forKey: key, value: key, table: nil)
    guard !args.isEmpty else { return format }
    var result = format
    for (index, arg) in args.enumerated() {
        let positional = "%\(index + 1)$@"
        if result.contains(positional) {
            result = result.replacingOccurrences(of: positional, with: arg)
        } else if let range = result.range(of: "%@") {
            result.replaceSubrange(range, with: arg)
        }
    }
    return result
}

enum Texts {
    static func formName(_ id: String?) -> String {
        guard let id, !id.isEmpty else { return "" }
        return id.prefix(1).uppercased() + id.dropFirst()
    }

    static func need(_ kind: NeedKind) -> String { L("need.\(kind.rawValue)") }
    static func band(_ band: NeedBand) -> String { L("band.\(band.rawValue)") }
    static func mood(_ mood: PetMood, name: String) -> String { L("mood.\(mood.rawValue)", name) }
    static func stage(_ stage: LifeStage) -> String { L("stage.\(stage.rawValue)") }
    static func lineage(_ lineage: Lineage) -> String { L("lineage.\(lineage.rawValue)") }
    static func food(_ id: String) -> String { L("food.\(id)") }
    static func careMode(_ mode: CareMode) -> String { L("mode.\(mode.rawValue)") }
    static func bondTier(_ tier: BondTier) -> String { L("bond.\(tier.rawValue)") }
    static func trait(_ trait: TraitKind) -> String { L("trait.\(trait.rawValue)") }
    static func room(_ room: RoomID) -> String { L("room.\(room.rawValue)") }

    static func error(_ error: GameError) -> String {
        switch error {
        case .asleep: return L("error.asleep")
        case .paused: return L("error.paused")
        case .sheltered: return L("error.sheltered")
        case .tooTired: return L("error.tooTired")
        case .notSleepy: return L("error.notSleepy")
        case .notNeeded: return L("error.notNeeded")
        case .notAsleep: return L("error.notAsleep")
        case .invalidName: return L("error.invalidName")
        case .invalidSchedule: return L("error.invalidSchedule")
        case let .stageTooYoung(required): return L("error.stageTooYoung", stage(required))
        case .notInInventory: return L("error.notInInventory")
        case let .insufficientSeeds(needed, available): return L("error.insufficientSeeds", String(needed), String(available))
        default: return L("error.generic")
        }
    }

    static func clock(_ minutes: Int) -> String {
        String(format: "%02d:%02d", minutes / 60, minutes % 60)
    }

    static func duration(_ seconds: Double) -> String {
        let s = max(0, Int(seconds))
        if s >= 86400 { return L("duration.days", String(s / 86400), String((s % 86400) / 3600)) }
        if s >= 3600 { return L("duration.hours", String(s / 3600), String((s % 3600) / 60)) }
        if s >= 60 { return L("duration.minutes", String(s / 60)) }
        return L("duration.seconds", String(s))
    }

    static func date(_ date: Date, timeZone: TimeZone) -> String {
        let formatter = DateFormatter()
        formatter.locale = L10n.locale
        formatter.timeZone = timeZone
        formatter.dateStyle = .medium
        formatter.timeStyle = .short
        return formatter.string(from: date)
    }

    static func journal(_ entry: JournalEntry) -> String {
        let p = entry.params
        switch entry.kind {
        case "born": return L("journal.born", p["name"] ?? "", formName(p["form"]))
        case "evolved": return L("journal.evolved", formName(p["to"]))
        case "stage": return L("journal.stage", L("stage.\(p["stage"] ?? "")"))
        case "level": return L("journal.level", p["level"] ?? "")
        case "bondTier": return L("journal.bondTier", L("bond.\(p["tier"] ?? "")"))
        case "favoriteFood": return L("journal.favoriteFood", food(p["food"] ?? ""))
        case "renamed": return L("journal.renamed", p["from"] ?? "", p["to"] ?? "")
        default: return L("journal.\(entry.kind)", p["name"] ?? "")
        }
    }

    static func away(_ item: AwayItem, name: String) -> String {
        switch item.kind {
        case "evolved": return L("away.evolved", name, formName(item.params["to"]))
        case "stage": return L("away.stage", name, L("stage.\(item.params["stage"] ?? "")"))
        case "critical": return L("away.critical", name, L("need.\(item.params["need"] ?? "")").lowercased())
        default: return L("away.\(item.kind)", name)
        }
    }
}
