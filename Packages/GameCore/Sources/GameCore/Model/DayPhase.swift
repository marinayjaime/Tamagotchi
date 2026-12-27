#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Tramo del día según la hora local. Lo usan la iluminación de las escenas y los textos.
public enum DayPhase: String, Codable, CaseIterable, Sendable {
    case dawn, day, dusk, night

    /// Fase del día a partir de los minutos locales desde medianoche.
    public static func phase(forLocalMinutes minutes: Double) -> DayPhase {
        switch minutes {
        case 360..<510: return .dawn
        case 510..<1140: return .day
        case 1140..<1290: return .dusk
        default: return .night
        }
    }
}
