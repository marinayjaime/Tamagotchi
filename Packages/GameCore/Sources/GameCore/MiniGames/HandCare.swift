#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Bañarla o cepillarle los dientes con el dedo. Primero se frota cada sitio y luego se aclara.
/// No es un juego con premio: al terminar vale lo mismo que el cuidado de siempre, con algo más de cariño.
public struct HandCare: Equatable, Sendable {
    public enum Kind: String, Codable, Sendable { case bath, teeth }
    public enum Phase: String, Sendable { case rub, rinse, done }
    public enum Event: Equatable, Sendable { case clean(cell: Int), phase(Phase), rinsed(cell: Int), finished }

    public let kind: Kind
    public let rules: Balance.HandCareRules
    public private(set) var phase = Phase.rub
    /// Suciedad que queda y espuma que hay, de 0 a 1, en cada sitio.
    public private(set) var dirt: [Double]
    public private(set) var foam: [Double]
    private var budget: Double = 0

    /// `grime`: de 0 a 1, lo sucia que está.
    public init(kind: Kind, rules: Balance.HandCareRules, grime: Double, seed: UInt64) {
        var rng = SeededRNG(seed: seed)
        self.kind = kind
        self.rules = rules
        dirt = (0..<rules.cells).map { _ in (0.45 + 0.55 * grime.clamped(0, 1)) * (0.75 + 0.25 * rng.nextDouble()) }
        foam = Array(repeating: 0, count: rules.cells)
    }

    public var progress: Double {
        switch phase {
        case .rub: return 1 - dirt.reduce(0, +) / Double(dirt.count)
        case .rinse: return 1 - foam.reduce(0, +) / Double(foam.count)
        case .done: return 1
        }
    }

    /// El margen se gana con el tiempo: agitar el dedo a lo loco no va más deprisa.
    public mutating func step(_ dt: Double) { budget = min(rules.maxPerSecond * 0.35, budget + rules.maxPerSecond * max(0, min(dt, 0.1))) }

    /// `amount`: lo que ha recorrido el dedo por ese sitio, en alturas de criatura.
    public mutating func rub(_ cell: Int, _ amount: Double) -> [Event] {
        guard phase == .rub, dirt.indices.contains(cell), amount.isFinite, amount > 0 else { return [] }
        // Lo que ya está limpio no gasta: si no, cuanto menos queda, más cuesta.
        let was = dirt[cell], done = min(budget, amount / rules.rub, was)
        budget -= done
        dirt[cell] = HandCare.trim(was - done)
        foam[cell] = min(1, foam[cell] + done * 1.5)
        var out: [Event] = []
        if was > 0, dirt[cell] == 0 { out.append(.clean(cell: cell)) }
        if dirt.allSatisfy({ $0 == 0 }) { phase = .rinse; out.append(.phase(.rinse)) }
        return out
    }

    /// Lo que ya no se ve no cuenta: si no, quedaría sin terminar por un resto invisible.
    private static func trim(_ left: Double) -> Double { left < 0.03 ? 0 : left }

    /// Agua sobre unos sitios durante un rato.
    public mutating func rinse(_ cells: [Int], _ dt: Double) -> [Event] {
        guard phase == .rinse, dt.isFinite, dt > 0 else { return [] }
        var out: [Event] = []
        for cell in Set(cells).sorted() where foam.indices.contains(cell) && foam[cell] > 0 {
            foam[cell] = HandCare.trim(foam[cell] - min(dt, 0.1) / rules.rinseSeconds)
            if foam[cell] == 0 { out.append(.rinsed(cell: cell)) }
        }
        if foam.allSatisfy({ $0 == 0 }) { phase = .done; out += [.phase(.done), .finished] }
        return out
    }
}
