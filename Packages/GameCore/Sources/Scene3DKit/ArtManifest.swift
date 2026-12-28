#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore

/// Índice de los recursos 3D (`ArtDirection/manifest.json`).
public struct ArtManifest: Decodable, Sendable {
    public struct ClipInfo: Decodable, Sendable {
        public var durationSeconds: Double
        public var channels: Int?
        public var movingChannels: Int?
        public var loop: Bool
    }

    public struct Creature: Decodable, Sendable {
        public var file: String
        public var bytes: Int
        public var sha256: String
        /// Solo los paquetes con malla; un dibujo de papel no tiene.
        public var vertices: Int?
        public var triangles: Int?
        public var meshCount: Int?
        public var attachments: [String]
        public var animations: [String: ClipInfo]
        public var formID: String
        public var lineage: String
        public var tier: String
        public var from: [String]
        public var look: CreatureLook?
    }

    public struct World: Decodable, Sendable {
        public var id: String
        public var file: String
        public var bytes: Int
        public var sha256: String
        public var triangles: Int
        public var meshCount: Int
        public var attachments: [String]
        public var animations: [String: ClipInfo]
    }

    public var schemaVersion: Int
    public var coordinateSystem: String
    public var creatures: [Creature]
    public var worlds: [World]

    public static func load(_ data: Data) throws -> ArtManifest {
        try JSONDecoder().decode(ArtManifest.self, from: data)
    }

    public func creature(_ formID: String) -> Creature? { creatures.first { $0.formID == formID } }
    public func world(_ id: String) -> World? { worlds.first { $0.id == id } }
}

/// Clips de las criaturas. Los cuatro últimos solo vienen en Cozy V2: si el modelo no los tiene, el paso se salta.
public enum PetClip: String, CaseIterable, Sendable {
    case idle = "Idle", walk = "Walk", run = "Run", happy = "Happy", sad = "Sad", sleep = "Sleep", eat = "Eat"
    case drink = "Drink", pet = "Pet", sick = "Sick", wave = "Wave", jump = "Jump", dance = "Dance", bathe = "Bathe"
    case curious = "Curious", evolve = "Evolve", wake = "Wake", blink = "Blink", reject = "Reject"
    case birth = "Birth", talk = "Talk", sit = "Sit", lookAround = "LookAround"
    /// Trabajos y aficiones: con la herramienta en la mano derecha.
    case water = "Water", dig = "Dig", pick = "Pick", hammer = "Hammer", stir = "Stir", paint = "Paint", sweep = "Sweep"
    case read = "Read", strum = "Strum", fish = "Fish", tinker = "Tinker", sip = "Sip", swing = "Swing", gaze = "Gaze"

    /// Los que trae cualquier paquete de arte.
    public static let required = allCases.filter { ![.birth, .talk, .sit, .lookAround].contains($0) && !works.contains($0) }
    public static let works: Set<PetClip> = [.water, .dig, .pick, .hammer, .stir, .paint, .sweep, .read, .strum, .fish, .tinker, .sip, .swing, .gaze]

    /// Clips pensados para repetirse, según el manifiesto.
    public var loops: Bool {
        switch self {
        case .idle, .walk, .run, .sleep, .eat, .drink, .sick, .dance, .bathe: return true
        default: return PetClip.works.contains(self)
        }
    }
}

/// Puente genético: color de cada material y tamaño propios del individuo.
public struct GeneticTint: Equatable, Sendable {
    /// Color lineal RGB por papel de material (`Skin`, `Soft`, `Inner`, `Marking`, `Detail`, `Accent`, `Blush`).
    public var roles: [String: [Float]]
    /// Factor sobre el tamaño del modelo. La escala de etapa ya va en el propio modelo.
    public var scale: Float

    public static let tintedRoles = ["Skin", "Soft", "Inner", "Marking", "Detail", "Accent", "Blush"]

    public init(look: CreatureLook, genome: Genome?) {
        var base = GeneticTint.linear(hex: look.base)
        var detail = GeneticTint.linear(hex: look.detail)
        var accent = GeneticTint.linear(hex: look.accent)
        let belly = GeneticTint.linear(hex: look.belly)
        var size: Float = 1
        if let genome {
            let tone = Float(genome.expressed("tone")) - 2.5
            base = GeneticTint.hueShifted(base, degrees: tone * 5)
            detail = GeneticTint.hueShifted(detail, degrees: tone * 5)
            accent = GeneticTint.hueShifted(accent, degrees: (Float(genome.expressed("texture")) - 2.5) * 4)
            size = 0.96 + Float(genome.expressed("size")) * 0.016
        }
        func blend(_ a: [Float], _ b: [Float], _ t: Float) -> [Float] {
            [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t]
        }
        roles = [
            "Skin": base,
            "Soft": blend(base, belly, 0.4),
            "Inner": blend(accent, belly, 0.36),
            "Marking": belly,
            "Detail": detail,
            "Accent": accent,
            "Blush": blend(base, GeneticTint.linear(hex: "#FF997D"), 0.56),
        ]
        scale = size
    }

    public static func linear(hex: String) -> [Float] {
        let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        let value = UInt64(digits, radix: 16) ?? 0
        func channel(_ shift: UInt64) -> Float {
            let c = Float((value >> shift) & 0xFF) / 255
            return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4)
        }
        return [channel(16), channel(8), channel(0)]
    }

    /// Pasa un canal lineal a sRGB (0–1), para crear colores de interfaz.
    public static func srgb(_ linear: Float) -> Float {
        let c = max(0, min(1, linear))
        return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(c, 1 / 2.4) - 0.055
    }

    /// Gira el tono conservando la luminancia (rotación alrededor del eje gris).
    static func hueShifted(_ c: [Float], degrees: Float) -> [Float] {
        let a = degrees * .pi / 180
        let cosA = cos(a), sinA = sin(a)
        let k: Float = 1 / 3
        let s = (1 / 3 as Float).squareRoot()
        let m00 = cosA + (1 - cosA) * k, m01 = k * (1 - cosA) - s * sinA, m02 = k * (1 - cosA) + s * sinA
        let r = c[0] * m00 + c[1] * m01 + c[2] * m02
        let g = c[0] * m02 + c[1] * m00 + c[2] * m01
        let b = c[0] * m01 + c[1] * m02 + c[2] * m00
        return [max(0, min(1, r)), max(0, min(1, g)), max(0, min(1, b))]
    }
}
