#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Evolución ramificada: puntúa las formas candidatas con el perfil de desarrollo de la criatura.
/// Ninguna forma es un castigo; cada cuidado activa fortalezas distintas.
public enum EvolutionEngine {
    public static let activityKeys = ["feed", "variety", "play", "affection", "bath", "rest", "tidy", "night"]
    public static let environmentKeys = ["forest", "water", "sky", "home", "day", "night"]

    public struct Profile: Equatable, Sendable {
        public var care: Double
        public var activities: [String: Double]
        public var environment: [String: Double]
        public var distinctFoods: Int
        public var nightRatio: Double
        public var bondXP: Double
        public var counts: [String: Double]
    }

    public struct Scored: Equatable, Sendable {
        public var formID: String
        public var total: Double
        public var components: [String: Double]
    }

    public static func profile(for pet: Pet) -> Profile {
        let p = pet.careProfile
        let feed = p.count("feed"), play = p.count("play"), affection = p.count("affection")
        let bath = p.count("bath"), tidy = p.count("tidy")
        let total = max(1, feed + play + affection + bath + tidy)
        func share(_ value: Double) -> Double { (value / total * 2.5).clamped(0, 1) }
        let interactions = p.nightInteractions + p.dayInteractions
        let nightRatio = interactions > 0 ? p.nightInteractions / interactions : 0
        let sleepShare = p.seconds > 0 ? p.count("sleepSeconds") / p.seconds : 0.4
        let distinct = Set(p.foodsTried).count

        let activities: [String: Double] = [
            "feed": share(feed),
            "variety": (Double(distinct) / 8).clamped(0, 1),
            "play": share(play),
            "affection": share(affection),
            "bath": share(bath),
            "rest": (sleepShare * 2.2).clamped(0, 1),
            "tidy": share(tidy),
            "night": nightRatio.clamped(0, 1),
        ]
        func element(_ lineage: Lineage, _ name: String) -> Double {
            pet.lineage == lineage ? 1 : 0.5 * pet.genome.affinity("element:\(name)")
        }
        let environment: [String: Double] = [
            "forest": element(.brumal, "forest"),
            "water": (element(.nacar, "water") + 0.4 * share(bath)).clamped(0, 1),
            "sky": element(.lucero, "sky"),
            "home": (0.45 + 0.35 * share(tidy) + 0.2 * share(affection)).clamped(0, 1),
            "day": (1 - nightRatio).clamped(0, 1),
            "night": nightRatio.clamped(0, 1),
        ]
        return Profile(care: (p.averageWellbeing / 100).clamped(0, 1), activities: activities,
                       environment: environment, distinctFoods: distinct, nightRatio: nightRatio,
                       bondXP: pet.bondXP, counts: p.counts)
    }

    public static func isEligible(_ form: FormDefinition, profile: Profile) -> Bool {
        guard let req = form.requires else { return true }
        if let minCare = req.minCare, profile.care < minCare { return false }
        if let minBond = req.minBondXP, profile.bondXP < minBond { return false }
        if let minFoods = req.minDistinctFoods, profile.distinctFoods < minFoods { return false }
        if let minNight = req.minNightRatio, profile.nightRatio < minNight { return false }
        if let minCounts = req.minCounts {
            for (key, needed) in minCounts where (profile.counts[key] ?? 0) < needed { return false }
        }
        return true
    }

    public static func candidates(for pet: Pet, toward tier: FormTier, catalog: Catalog) -> [FormDefinition] {
        let tiers: [FormTier] = tier == .adult ? [.adult, .special] : [tier]
        return catalog.forms.filter { form in
            guard tiers.contains(form.tier), form.accepts(pet.lineage) else { return false }
            if form.from.isEmpty { return true }
            guard let current = pet.formID else { return false }
            return form.from.contains(current)
        }
    }

    public static func score(_ form: FormDefinition, pet: Pet, profile: Profile, balance: Balance) -> Scored {
        func weighted(_ weights: [String: Double], _ values: [String: Double]) -> Double {
            let total = weights.values.reduce(0) { $0 + abs($1) }
            guard total > 0 else { return 0.5 }
            return (weights.reduce(0) { $0 + $1.value * (values[$1.key] ?? 0) } / total).clamped(0, 1)
        }
        let care = 1 - min(1, abs(profile.care - form.careTarget) / 0.5)
        let environment = weighted(form.environment, profile.environment)
        let activities = weighted(form.activities, profile.activities)
        var personality = 0.5
        let traitTotal = form.traits.values.reduce(0) { $0 + abs($1) }
        if traitTotal > 0 {
            let sum = form.traits.reduce(0.0) { partial, entry in
                guard let kind = TraitKind(rawValue: entry.key) else { return partial }
                return partial + entry.value * (pet.traits[kind] - 50) / 50
            }
            personality = (0.5 + 0.5 * sum / traitTotal).clamped(0, 1)
        }
        let genetics = pet.genome.affinity("form:\(form.id)")
        let experiences = (balance.bondPercent(for: profile.bondXP) / 100).clamped(0, 1)
        let components = ["care": care, "environment": environment, "activities": activities,
                          "personality": personality, "genetics": genetics, "experiences": experiences]
        var total = components.reduce(0.0) { $0 + (balance.evolution.weights[$1.key] ?? 0) * $1.value }
        // Cumplir las condiciones de una forma especial debe notarse: es un descubrimiento, no una lotería.
        if form.tier == .special { total += 0.12 }
        return Scored(formID: form.id, total: total, components: components)
    }

    /// Elige la forma siguiente. Determinista para una misma criatura, perfil y estado de RNG.
    public static func choose(for pet: Pet, toward tier: FormTier, catalog: Catalog, balance: Balance,
                              rng: inout SeededRNG) -> FormDefinition? {
        let profile = profile(for: pet)
        let pool = candidates(for: pet, toward: tier, catalog: catalog).sorted { $0.id < $1.id }
        var eligible = pool.filter { isEligible($0, profile: profile) }
        if eligible.isEmpty {
            eligible = catalog.forms(tier: tier, lineage: pet.lineage).filter { $0.requires == nil }.sorted { $0.id < $1.id }
        }
        var best: FormDefinition?
        var bestScore = -Double.infinity
        for form in eligible {
            let jitter = (rng.nextDouble() - 0.5) * 2 * balance.evolution.jitter
            let total = score(form, pet: pet, profile: profile, balance: balance).total + jitter
            if total > bestScore {
                bestScore = total
                best = form
            }
        }
        return best
    }
}
