#if os(WASI)
import FoundationEssentials
#else
import Foundation
#endif

// La ficha de la criatura: qué necesita y para cuándo, cómo va la confianza y cómo es.
// No guarda nada: se calcula a partir de la partida.

public struct NeedReport: Codable, Equatable, Sendable {
    public enum Trend: String, Codable, Sendable { case up, down, still }
    public var id: String
    public var value: Int
    public var band: String
    public var care: String
    public var trend: Trend
    /// Segundos hasta que le haga falta si nadie lo atiende; `nil` si ya le hace falta, si no baja o si queda muy lejos.
    public var secondsToNeed: Double?
}

public struct TraitReport: Codable, Equatable, Sendable {
    public var id: String
    public var value: Int
    /// Destaca por encima de lo normal, o se queda por debajo.
    public var strong: Bool
    public var weak: Bool
}

public struct ProfileReport: Codable, Equatable, Sendable {
    public var needs: [NeedReport]
    /// Lo que antes hay que atender: la que ya aprieta o, si está a gusto, la próxima.
    public var next: String?
    public var pressing: Bool
    /// Confianza: escalón (desde 0), escalones que hay y lo recorrido hasta el siguiente.
    public var bondStep: Int
    public var bondSteps: Int
    public var bondPart: Double
    public var archetype: String
    public var traits: [TraitReport]
    public var foods: [String: String]
    public var daysTogether: Int
    public var lifetime: [String: Int]
}

extension GameEngine {
    /// Hasta dónde se mira al calcular cuándo hará falta algo.
    private static let horizon = 48 * 3600.0

    public func profileReport(of save: GameSave, at now: Date, timeZone: TimeZone) -> ProfileReport? {
        guard let pet = save.pet, pet.hasHatched, pet.status != .dead, let snapshot = snapshot(of: save, at: now, timeZone: timeZone) else { return nil }
        let rates = segmentRates(save, at: now, timeZone)
        let slowAt = save.lastInteractionAt.addingTimeInterval(balance.needs.absenceSlowdownAfterHours * 3600)
        let needs = NeedKind.allCases.map { kind -> NeedReport in
            let value = pet.needs[kind], rate = rates.needs[kind] ?? 0, line = balance.needs.goodThreshold
            var wait: Double?
            // Dormida gasta de otra manera: hasta que despierte no se puede decir.
            if rate < 0, value > line, !pet.sleep.isAsleep { wait = secondsToDrop(value - line, perHour: -rate, slowIn: kind == .health ? nil : max(0, slowAt.timeIntervalSince(now))) }
            return NeedReport(id: kind.rawValue, value: Int(value.rounded()), band: balance.band(for: value).rawValue, care: GameEngine.suggestion(for: kind).rawValue,
                              trend: rate > 0.01 ? .up : rate < -0.01 ? .down : .still, secondsToNeed: wait)
        }
        let soonest = needs.filter { $0.secondsToNeed != nil }.min { $0.secondsToNeed! < $1.secondsToNeed! }
        let step = BondTier.allCases.firstIndex(of: snapshot.bondTier) ?? 0
        let from = balance.bond.tierThresholds[snapshot.bondTier.rawValue] ?? 0
        let to = step + 1 < BondTier.allCases.count ? balance.bond.tierThresholds[BondTier.allCases[step + 1].rawValue] : nil
        let days = GameEngine.dayIndex(now, timeZone) - GameEngine.dayIndex(pet.bornAt ?? pet.createdAt, timeZone)
        return ProfileReport(
            needs: needs, next: snapshot.wish?.rawValue ?? soonest?.id, pressing: snapshot.wish != nil,
            bondStep: step, bondSteps: BondTier.allCases.count, bondPart: to.map { ((pet.bondXP - from) / max(1, $0 - from)).clamped(0, 1) } ?? 1,
            archetype: Archetype.emerging(from: pet.traits).rawValue,
            traits: pet.traits.ranked.map { TraitReport(id: $0.rawValue, value: Int(pet.traits[$0].rounded()), strong: pet.traits[$0] >= 60, weak: pet.traits[$0] < 45) },
            foods: pet.foodPreferences.mapValues(\.rawValue), daysTogether: max(1, days + 1),
            lifetime: pet.lifetimeCounts.mapValues { Int($0) }
        )
    }

    /// Segundos en bajar `amount`, contando con que a partir de `slowIn` segundos sin visitas todo va más despacio.
    private func secondsToDrop(_ amount: Double, perHour: Double, slowIn: Double?) -> Double? {
        var seconds = amount / perHour * 3600
        if let slowIn {
            let slow = balance.needs.absenceDecayMultiplier
            if slowIn <= 0 { return seconds <= GameEngine.horizon ? seconds : nil }   // ya va despacio: la tasa lo trae puesto
            if seconds > slowIn { seconds = slowIn + (seconds - slowIn) / max(0.01, slow) }
        }
        return seconds <= GameEngine.horizon ? seconds : nil
    }
}
