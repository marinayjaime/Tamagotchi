#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore

/// Comportamiento de fondo cuando no hay nada en cola.
public enum PetBase: String, Sendable {
    case idle, sleeping, sick, sad
}

/// Paso de una coreografía. Solo representa; nunca cambia la partida ni el sitio: en NIDO nadie camina.
public enum PetStep: Equatable, Sendable {
    /// Reproduce un clip. Con `seconds` lo mantiene ese tiempo; sin él, una vez entero.
    case play(PetClip, seconds: Float?)
    case turn(toward: V3)
    /// Se gira hacia la cámara: así da las gracias.
    case faceCamera
    /// Aviso para la escena (cambiar de modelo, mostrar un efecto).
    case signal(String)
}

/// Un sitio de la parcela donde se puede estar: dónde se pone, a qué mira y si se sube.
public struct Spot: Equatable, Sendable {
    /// Ancla del escenario de la que sale.
    public var id: String
    public var zone: StagePlace
    public var stand: V3
    public var look: V3?
    public var seat: V3?
}

/// Una viñeta: alguien en un sitio fijo, con lo que hace y lo que lleva. Mientras dura, no se mueve de ahí.
public struct StageScene: Equatable, Sendable {
    /// Dos viñetas con el mismo nombre son la misma.
    public var id: String
    /// Dónde está: de pie en el suelo o subida a su asiento.
    public var at: V3
    /// El suelo desde el que se usa el sitio.
    public var stand: V3
    public var look: V3?
    public var asleep = false
    /// No está: ha salido o se ha quedado durmiendo en casa.
    public var absent = false
    public var beats: [String] = []
    /// Lleva la herramienta en la mano mientras trabaja.
    public var hold: String?
    /// Lo que monta en el suelo, en `look`.
    public var set: String?
    /// La ilustración fija que lo cuenta: mientras dure no se mueve nada más que el aire.
    public var pose: String?
    /// Lo que el motor dice que está haciendo.
    public var doing: Doing?

    public init(id: String, at: V3, stand: V3? = nil, look: V3? = nil, asleep: Bool = false, beats: [String] = [], hold: String? = nil, set: String? = nil, pose: String? = nil, doing: Doing? = nil) {
        self.id = id; self.at = at; self.stand = stand ?? at; self.look = look; self.asleep = asleep; self.beats = beats; self.hold = hold; self.set = set; self.pose = pose; self.doing = doing
    }

    var seated: Bool { at.y > stand.y + 0.05 || at.groundDistance(to: stand) > 0.05 }
    /// La misma ilustración: ni otro sitio ni otra cosa.
    func same(as other: StageScene) -> Bool { id == other.id && at.groundDistance(to: other.at) < 0.05 && abs(at.y - other.at.y) < 0.05 }

    /// Hacia dónde se vuelve: hacia lo que hace, pero abierta a cámara como en un teatro, para que se le vea la cara.
    static func open(from at: V3, to look: V3) -> V3 {
        let dx = look.x - at.x, dz = look.z - at.z, angle = atan2(dx, dz), size = abs(angle), free: Float = .pi / 3
        guard size > free else { return look }
        let turned = (free + (size - free) * 0.45) * (angle < 0 ? -1 : 1)
        return V3(at.x + sin(turned), look.y, at.z + cos(turned))
    }

    /// Hacia dónde mira mientras hace lo suyo. Con 0, a la cámara.
    var aim: Float? { seated ? nil : look.map { let to = StageScene.open(from: at, to: $0); return atan2(to.x - at.x, to.z - at.z) } }

    /// Una tanda de lo que hace, siempre en el mismo sitio.
    var steps: [PetStep] {
        func aim() -> PetStep { seated ? .faceCamera : look.map { .turn(toward: StageScene.open(from: at, to: $0)) } ?? .faceCamera }
        var out: [PetStep] = [aim(), .signal("work:on")]
        for beat in beats {
            let parts = beat.split(separator: ":"), name = String(parts.first ?? "")
            if name == "cam" { out.append(.faceCamera); continue }
            guard let clip = PetClip(rawValue: name) else { continue }
            if clip.loops, PetClip.works.contains(clip), out.last == .faceCamera, !seated, set != nil { out.append(aim()) }
            out.append(.play(clip, seconds: parts.count > 1 ? Float(parts[1]) : nil))
        }
        return out
    }
}

/// Puntos de interés de la parcela, tomados de sus anclas: dormitorio, cocina, baño y jardín comparten el mismo suelo.
public struct SceneLayout: Equatable, Sendable {
    public var spawn: V3
    public var bed: V3, bedApproach: V3
    public var food: V3, foodLook: V3
    public var water: V3, waterLook: V3
    public var play: V3, playLook: V3
    public var bath: V3, bathApproach: V3
    public var toilet: V3, toiletApproach: V3
    public var care: V3
    public var kitchen: V3
    /// Los sitios donde se la puede encontrar en toda la parcela.
    public var spots: [Spot]
    /// Todas las anclas por su nombre: las actividades las usan como sitio.
    public var places: [String: V3] = [:]
    public func place(_ name: String) -> V3? { places[name] }

    /// El jardín pone sus anclas en el modelo; las de la casa salen de su plano. `nil` si falta alguna de las imprescindibles (`Docs/CONTRATO_ARTE.md`).
    public static func lot(_ model: Model3D, home: HomeSpace) -> SceneLayout? {
        func at(_ name: String) -> V3? { home.anchors[name].map { V3(Float($0.x), Float($0.y), Float($0.z)) } ?? model.restPosition(of: "anchor_" + name) }
        /// `sofa~2` mira a `sofa_look~2`.
        func of(_ name: String, _ part: String) -> V3? { let bits = name.split(separator: "~", maxSplits: 1); return at(bits[0] + part + (bits.count > 1 ? "~" + bits[1] : "")) }
        guard let spawn = at("spawn"), let bed = at("bed"), let bedApproach = at("bed_approach"), let food = at("food"), let foodLook = at("food_look"),
              let water = at("water"), let waterLook = at("water_look"), let play = at("play"), let playLook = at("play_look"),
              let bath = at("bath"), let bathApproach = at("bath_approach"), let toilet = at("toilet"), let toiletApproach = at("toilet_approach"),
              let care = at("petting"), let kitchen = at("kitchen") else { return nil }
        let known: [(String, StagePlace)] = [
            ("spawn", .home), ("sofa", .home), ("fire", .home), ("window", .home), ("shelf", .home), ("radio", .home), ("play", .home),
            ("stove", .kitchen), ("stool", .kitchen), ("fridge", .kitchen), ("mirror", .care), ("mat", .care), ("bath_approach", .care),
            ("photo", .garden), ("fountain", .garden), ("bridge", .garden), ("bench", .garden), ("garden_bed_1", .garden), ("garden_bed_2", .garden), ("garden_bed_3", .garden),
            ("garden_bed_4", .garden), ("garden_bed_5", .garden), ("garden_bed_6", .garden), ("cottage", .garden), ("chest", .garden), ("meadow", .garden),
        ]
        let world = model.worldMatrices(for: model.restPose)
        var places: [String: V3] = [:]
        for name in model.markers(prefix: "anchor_") { if let index = model.jointIndex(named: name) { places[String(name.dropFirst(7))] = world[index].translation } }
        for (name, p) in home.anchors { places[name] = V3(Float(p.x), Float(p.y), Float(p.z)) }
        // Los muebles repetidos también son sitios: el segundo sofá, la otra ventana.
        let all = known.flatMap { item in [item] + (2...6).map { (item.0 + "~\($0)", item.1) }.filter { home.anchors[$0.0] != nil } }
        return SceneLayout(
            spawn: spawn, bed: bed, bedApproach: bedApproach, food: food, foodLook: foodLook, water: water, waterLook: waterLook,
            play: play, playLook: playLook, bath: bath, bathApproach: bathApproach, toilet: toilet, toiletApproach: toiletApproach,
            care: care, kitchen: kitchen,
            spots: all.compactMap { name, zone in at(name).map { Spot(id: name, zone: zone, stand: $0, look: of(name, "_look"), seat: of(name, "_seat")) } },
            places: places
        )
    }

    public var rest: V3 { spawn }
}

/// Alguien en su viñeta: decide qué clip suena en cada momento. No sabe andar: solo cambia de sitio con `place`, y eso pasa con la escena tapada.
public struct PetActor: Sendable {
    public private(set) var player: ClipPlayer
    public private(set) var position: V3
    /// Giro sobre el eje vertical en radianes. Con 0 mira a +Z (hacia la cámara).
    public private(set) var yaw: Float = 0
    public private(set) var base: PetBase = .idle
    public private(set) var steps: [PetStep] = []
    public private(set) var clip: PetClip = .idle
    /// La viñeta en la que está.
    public private(set) var scene: StageScene
    /// Orientación a la que vuelve cuando descansa (hacia la cámara).
    public var restYaw: Float = 0
    /// Lo que ocupa en el suelo.
    public var radius: Float = 0.3
    /// Está con un cuidado que le ha pedido quien juega.
    public internal(set) var caring = false
    /// Lo que hace ahora es lo suyo, lo de la viñeta: una frase o una caricia lo interrumpen.
    public private(set) var leisure = false
    /// Tiene entre manos lo de su viñeta, con su herramienta.
    public private(set) var working = false

    private var rng: SeededRNG
    private var stepElapsed: Float = 0
    private var stepStarted = false
    private var idleTimer: Float = 4
    private var blinkTimer: Float = 3
    /// Aviso de cierre que falta por dar (`ball:off`).
    private var pendingOff: String?

    public static let maxQueue = 28

    public init(model: Model3D, scene: StageScene, seed: UInt64 = 1) {
        player = ClipPlayer(model: model)
        self.scene = scene
        position = scene.at
        rng = SeededRNG(seed: seed)
        player.play(PetClip.idle.rawValue, loop: true, fade: 0)
        player.update(0)
        place(scene)
    }

    public var isBusy: Bool { !steps.isEmpty }
    /// Está a algo que hay que dejarle terminar.
    public var occupied: Bool { isBusy && !leisure }
    public var pose: Pose { player.pose }

    /// Si dos criaturas en esos puntos se ven enteras: ni una delante de la otra ni codo con codo. `yaw`: desde dónde se mira.
    public static func apart(_ a: V3, _ b: V3, yaw: Float) -> Bool {
        let dx = a.x - b.x, dz = a.z - b.z, c = cos(yaw), s = sin(yaw)
        return abs(dx * c - dz * s) > 1.15 || abs(dx * s + dz * c) > 2.4
    }

    /// Cuánto se tapan: de 0, nada, a 1, una encima de la otra.
    public static func hidden(_ a: V3, by b: V3, yaw: Float) -> Float {
        let dx = a.x - b.x, dz = a.z - b.z, c = cos(yaw), s = sin(yaw)
        return min(max(0, 1 - abs(dx * c - dz * s) / 1.3), max(0, 1 - abs(dx * s + dz * c) / 2.6))
    }

    /// Cambia de modelo (evolución) sin perder el sitio ni la cola.
    public mutating func setModel(_ model: Model3D) {
        player = ClipPlayer(model: model)
        apply(clip, loop: true, fade: 0)
        player.update(0)
    }

    /// Pone la viñeta: aparece ya en su sitio y a lo suyo. Es la única forma de cambiar de sitio.
    public mutating func place(_ next: StageScene, base newBase: PetBase? = nil) {
        scene = next
        base = newBase ?? base
        position = next.at
        yaw = next.asleep ? restYaw : next.aim ?? restYaw
        steps.removeAll()
        stepStarted = false; working = false; caring = false; leisure = false; pendingOff = nil
        idleTimer = 1 + Float(rng.nextDouble()) * 2
        apply(baseClip, loop: true, fade: 0)
        if base == .idle, !next.asleep { resume() }
    }

    /// Fija el ánimo de fondo sin moverla.
    public mutating func setBase(_ newBase: PetBase) {
        guard newBase != base else { return }
        let old = base
        base = newBase
        // Se despierta en la cama; de ella sale al pasar la hoja.
        if old == .sleeping { perform([.play(.wake, seconds: nil), .faceCamera, .signal("thanks:rest"), .play(.happy, seconds: nil)], replacing: true) } else if leisure { perform([], replacing: true) }
    }

    /// Vuelve a lo suyo.
    private mutating func resume() {
        guard !scene.beats.isEmpty else { return }
        perform(scene.steps, replacing: true, leisure: true)
    }

    /// Añade una coreografía a la cola. `replacing` descarta lo pendiente.
    public mutating func perform(_ newSteps: [PetStep], replacing: Bool = false, leisure byChoice: Bool = false) {
        guard !newSteps.isEmpty || replacing else { return }
        if steps.isEmpty { caring = false }
        let interrupts = leisure
        leisure = byChoice
        if replacing || interrupts {
            // Lo que quedó a medias (la pelota en el aire) se cierra antes de cambiar de idea.
            steps = (byChoice ? [] : pendingOff.map { [.signal($0)] } ?? []) + newSteps
            stepStarted = false
        } else if steps.count + newSteps.count <= PetActor.maxQueue {
            steps.append(contentsOf: newSteps)
        }
    }

    private var baseClip: PetClip {
        switch base {
        case .idle, .sad: return .idle
        case .sleeping: return .sleep
        case .sick: return .sick
        }
    }

    private mutating func apply(_ next: PetClip, loop: Bool, fade: Float = 0.2, restart: Bool = false) {
        if player.play(next.rawValue, loop: loop, fade: fade, restart: restart) { clip = next }
    }

    private mutating func turn(to wanted: Float, dt: Float, rate: Float = 9) -> Float {
        var delta = (wanted - yaw).truncatingRemainder(dividingBy: 2 * .pi)
        if delta > .pi { delta -= 2 * .pi }
        if delta < -.pi { delta += 2 * .pi }
        let stepSize = max(-rate * dt, min(rate * dt, delta))
        yaw += stepSize
        return abs(delta - stepSize)
    }

    /// Avanza el tiempo. Devuelve los avisos (`signal`) alcanzados en este paso. El sitio no cambia nunca aquí.
    public mutating func update(_ dt: Float) -> [String] {
        var signals: [String] = []
        while let step = steps.first {
            if !stepStarted { stepStarted = true; stepElapsed = 0 }
            var done = false
            switch step {
            case let .signal(name):
                signals.append(name)
                if name == "work:on" { working = true } else if name == "work:off" { working = false }
                pendingOff = name.hasSuffix(":on") ? name.dropLast(2) + "off" : name.hasSuffix(":off") ? nil : pendingOff
                done = true
            case let .play(next, seconds):
                if stepElapsed == 0 { apply(next, loop: seconds != nil && next.loops, restart: true) }
                stepElapsed += dt
                if stepElapsed >= seconds ?? (player.model.clips[next.rawValue]?.duration ?? 0) { done = true }
            case let .turn(target):
                stepElapsed += dt
                let dx = target.x - position.x, dz = target.z - position.z
                if dx * dx + dz * dz < 1e-6 || turn(to: atan2(dx, dz), dt: dt) < 0.05 || stepElapsed > 0.8 { done = true }
            case .faceCamera:
                stepElapsed += dt
                if turn(to: restYaw, dt: dt) < 0.05 || stepElapsed > 0.8 { done = true }
            }
            if done {
                steps.removeFirst()
                stepStarted = false
                // Los avisos no gastan tiempo: dejan seguir.
                if case .signal = step { continue }
            }
            break
        }

        // Entre una tanda y otra se queda un momento quieta, sin soltar lo que lleva.
        if steps.isEmpty, leisure, base == .idle { steps = [.play(.idle, seconds: 3 + Float(rng.nextDouble()) * 5)] + scene.steps.filter { $0 != .signal("work:on") }; stepStarted = false }
        if steps.isEmpty {
            if working || pendingOff != nil {
                if let off = pendingOff { signals.append(off) }
                pendingOff = nil
                working = false
            }
            leisure = false
            apply(baseClip, loop: true)
            if base != .sleeping { _ = turn(to: scene.aim ?? restYaw, dt: dt, rate: 4) }
            idleTimer -= dt
            if idleTimer <= 0 {
                idleTimer = 4 + Float(rng.nextDouble()) * 4
                switch base {
                case .idle: if scene.beats.isEmpty { perform([.faceCamera, .play(rng.nextDouble() < 0.3 ? .wave : .lookAround, seconds: nil)], leisure: false) } else { resume() }
                case .sad: perform([.faceCamera, .play(.sad, seconds: nil)])
                case .sleeping, .sick: break
                }
            }
        }
        if base == .idle, clip == .idle {
            blinkTimer -= dt
            if blinkTimer <= 0 {
                blinkTimer = 2.5 + Float(rng.nextDouble()) * 4
                player.overlay(PetClip.blink.rawValue, jointsNamed: "eye_")
            }
        }
        player.update(dt)
        return signals
    }
}

/// Traduce los sucesos del motor en coreografías. No concede ni quita nada: el motor ya lo aplicó.
public enum PetChoreography {
    public static func base(for mood: PetMood) -> PetBase {
        switch mood {
        case .asleep: return .sleeping
        case .sick: return .sick
        case .sad, .lonely, .hungry, .thirsty, .exhausted: return .sad
        default: return .idle
        }
    }

    /// Mira a quien la cuida y se lo agradece.
    static func thanks(_ what: String, _ clip: PetClip = .happy) -> [PetStep] { [.faceCamera, .signal("thanks:" + what), .play(clip, seconds: nil)] }

    /// Lo que se le nota, sin moverse de donde está.
    public static func steps(for event: GameEvent) -> [PetStep] {
        switch event {
        case let .ate(_, preference, _): return [.play(.eat, seconds: 3.6)] + thanks("food", preference == .favorite || preference == .liked ? .happy : .wave)
        case .didHabit(.eat): return [.play(.eat, seconds: 3.6)]
        case .didHabit(.drink), .drank: return [.play(.drink, seconds: 3)] + thanks("water")
        case .didHabit(.tidy), .didHabit(.brush): return [.play(.curious, seconds: nil), .play(.happy, seconds: nil)]
        case .habitLearned: return [.play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case let .scene(id, _):
            switch id {
            case "gift": return [.play(.curious, seconds: nil), .faceCamera, .play(.happy, seconds: nil)]
            case "dance": return [.play(.dance, seconds: 4), .play(.happy, seconds: nil)]
            case "explore": return [.play(.lookAround, seconds: nil), .play(.curious, seconds: nil)]
            case "practice": return [.play(.jump, seconds: nil), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
            default: return [.faceCamera, .play(.wave, seconds: nil)]
            }
        case .refusedFood, .refusedWater: return [.play(.reject, seconds: nil)]
        case let .caressed(strength): return strength > 0.2 ? [.play(.pet, seconds: nil)] : []
        case .played, .playedAlone: return [.signal("ball:on"), .faceCamera, .play(.dance, seconds: 3.8), .signal("ball:off")] + thanks("play")
        case .bathed, .handCared(.bath): return thanks("bath")
        case .handCared(.teeth): return thanks("clinic")
        case .usedToilet: return [.signal("flush")] + thanks("toilet")
        case .brushed, .caredAtClinic, .treated(_, effective: true):
            return thanks("clinic")
        case .accident, .needBecameCritical, .fellIll:
            return [.play(.sad, seconds: nil)]
        case .urge:
            return [.faceCamera, .play(.dance, seconds: 1.6), .play(.wave, seconds: nil)]
        case .harvested(_, _, alone: false):
            return [.play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case .projectDone:
            return [.faceCamera, .play(.jump, seconds: nil), .play(.dance, seconds: 2.8), .play(.happy, seconds: nil)]
        case .painted, .cooked, .sown:
            return [.faceCamera, .play(.happy, seconds: nil)]
        case .craftLevel:
            return [.play(.jump, seconds: nil)]
        case .toiletPraised:
            return [.play(.jump, seconds: nil)]
        case .roomCleaned, .needRecovered, .recovered, .checkupDone:
            return [.play(.happy, seconds: nil)]
        case let .miniGameRewarded(_, _, _, newRecord):
            return [.play(.dance, seconds: 2.6)] + (newRecord ? [.play(.jump, seconds: nil)] : [])
        case .leveledUp:
            return [.play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case .bondTierReached:
            return [.play(.wave, seconds: nil)]
        case let .evolved(_, to):
            return [.play(.evolve, seconds: nil), .signal("swap:\(to)"), .play(.happy, seconds: nil)]
        case .treated(_, effective: false):
            return [.play(.reject, seconds: nil)]
        case .lampChanged, .examined:
            return [.play(.curious, seconds: nil)]
        default:
            return []
        }
    }
}
