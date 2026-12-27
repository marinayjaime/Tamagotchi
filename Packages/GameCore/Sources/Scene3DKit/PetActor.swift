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

/// Paso de una coreografía. Solo representa; nunca cambia la partida.
public enum PetStep: Equatable, Sendable {
    case move(to: V3, run: Bool)
    /// Salto con arco hasta un punto a otra altura (subir o bajar de la cama).
    case hop(to: V3)
    /// Reproduce un clip. Con `seconds` lo mantiene ese tiempo; sin él, una vez entero.
    case play(PetClip, seconds: Float?)
    case turn(toward: V3)
    /// Aviso para la escena (cambiar de modelo, mostrar un efecto).
    case signal(String)
}

/// Puntos de interés de un escenario, tomados de sus anclas.
public struct SceneLayout: Equatable, Sendable {
    public var spawn: V3
    public var bed: V3?
    public var bedApproach: V3?
    public var food: V3
    public var foodLook: V3
    public var water: V3
    public var waterLook: V3
    public var play: V3
    public var care: V3
    public var exit: V3
    public var kitchen: V3
    public var wander: [V3]
    /// Interior de la bañera y punto del suelo desde el que se sube. Sin bañera, el baño se representa de pie.
    public var bath: V3?
    public var bathApproach: V3?
    public var toilet: V3?

    /// Casa: `home_diorama.glb`.
    public static func home(_ model: Model3D) -> SceneLayout? {
        guard let spawn = model.restPosition(of: "anchor_spawn") else { return nil }
        func anchor(_ name: String) -> V3 { model.restPosition(of: name) ?? spawn }
        func toward(_ from: V3, _ to: V3, _ distance: Float) -> V3 {
            let d = V3(to.x - from.x, 0, to.z - from.z)
            let l = d.length
            return l > 1e-4 ? V3(from.x + d.x / l * distance, from.y, from.z + d.z / l * distance) : from
        }
        let bed = model.restPosition(of: "anchor_bed")
        let foodAnchor = anchor("anchor_food"), waterAnchor = anchor("anchor_water")
        let food = toward(foodAnchor, spawn, 0.5), water = toward(waterAnchor, spawn, 0.2)
        let play = anchor("anchor_play"), care = anchor("anchor_petting"), exit = anchor("anchor_exit")
        let bath = model.restPosition(of: "anchor_bath")
        return SceneLayout(
            spawn: spawn, bed: bed,
            bedApproach: bed.map { V3($0.x, spawn.y, $0.z + 1.35) },
            food: food, foodLook: V3(foodAnchor.x + 0.45, food.y, foodAnchor.z - 0.35),
            water: water, waterLook: V3(waterAnchor.x + 0.45, water.y, waterAnchor.z - 0.65),
            play: play, care: care, exit: toward(exit, spawn, 0.7),
            kitchen: V3((food.x + water.x) / 2 - 0.5, spawn.y, max(food.z, water.z) + 0.45),
            wander: [spawn, care, anchor("anchor_photo"), toward(play, spawn, 0.45), V3(spawn.x + 0.85, spawn.y, spawn.z + 0.5),
                     V3(spawn.x - 0.8, spawn.y, spawn.z - 0.25)],
            bath: bath, bathApproach: bath.map { toward(V3($0.x, spawn.y, $0.z), spawn, 1.15) },
            toilet: model.restPosition(of: "anchor_toilet").map { toward($0, spawn, 0.3) }
        )
    }

    /// Cocina y baño. Es una habitación como la casa, pero sin cama: ahí no se duerme.
    public static func care(_ model: Model3D) -> SceneLayout? {
        guard var layout = home(model) else { return nil }
        layout.bed = nil
        layout.bedApproach = nil
        return layout
    }

    /// Jardín: `garden_diorama.glb`.
    public static func garden(_ model: Model3D) -> SceneLayout? {
        guard let spawn = model.restPosition(of: "anchor_spawn") else { return nil }
        func anchor(_ name: String) -> V3 { model.restPosition(of: name) ?? spawn }
        let fountain = anchor("anchor_fountain"), bench = anchor("anchor_bench"), photo = anchor("anchor_photo")
        return SceneLayout(
            spawn: photo, bed: nil, bedApproach: nil, food: bench, foodLook: bench, water: fountain,
            waterLook: V3(fountain.x + 1, fountain.y, fountain.z - 0.5), play: photo, care: photo, exit: spawn, kitchen: photo,
            wander: [photo, fountain, bench, anchor("anchor_garden_bed_1"), anchor("anchor_garden_bed_2"),
                     anchor("anchor_garden_bed_3"), spawn]
        )
    }

    public func rest(for room: RoomID) -> V3 {
        room == .den ? spawn : kitchen
    }
}

/// Lleva a la criatura por el escenario y decide qué clip suena en cada momento.
public struct PetActor: Sendable {
    public private(set) var player: ClipPlayer
    public var position: V3
    /// Giro sobre el eje vertical en radianes. Con 0 mira a +Z (hacia la cámara).
    public var yaw: Float = 0
    public private(set) var base: PetBase = .idle
    public private(set) var steps: [PetStep] = []
    public private(set) var clip: PetClip = .idle
    public var layout: SceneLayout
    public var restPoint: V3
    /// Paseos espontáneos cuando está tranquila.
    public var wanders = true
    /// Orientación a la que vuelve cuando descansa (hacia la cámara).
    public var restYaw: Float = 0

    /// Suelo transitable del escenario y espacio que ocupa la criatura. Sin mapa camina en línea recta.
    public var nav: NavGrid?
    public var radius: Float = 0.3
    /// Tramos que quedan del paso `move` en curso, y punto final ya ajustado del paso actual.
    private var route: [V3] = []
    private var goal: V3 = .zero

    private var rng: SeededRNG
    private var stepElapsed: Float = 0
    private var stepStarted = false
    private var stepOrigin: V3 = .zero
    private var idleTimer: Float = 4
    private var blinkTimer: Float = 3

    public static let walkSpeed: Float = 1.15
    public static let runSpeed: Float = 2.5
    public static let maxQueue = 14

    public init(model: Model3D, layout: SceneLayout, at point: V3? = nil, seed: UInt64 = 1) {
        player = ClipPlayer(model: model)
        self.layout = layout
        position = point ?? layout.spawn
        restPoint = layout.spawn
        rng = SeededRNG(seed: seed)
        player.play(PetClip.idle.rawValue, loop: true, fade: 0)
        player.update(0)
    }

    public var isBusy: Bool { !steps.isEmpty }
    public var pose: Pose { player.pose }

    /// Cambia de modelo (evolución) sin perder posición ni cola.
    public mutating func setModel(_ model: Model3D) {
        player = ClipPlayer(model: model)
        apply(clip, loop: true, fade: 0)
        player.update(0)
    }

    /// Fija el comportamiento de fondo. Con `immediate` coloca a la criatura sin transición (al abrir la app).
    public mutating func setBase(_ newBase: PetBase, immediate: Bool = false) {
        guard newBase != base || immediate else { return }
        let old = base
        base = newBase
        if immediate {
            steps.removeAll()
            stepStarted = false
            if newBase == .sleeping, let bed = layout.bed {
                position = bed
            } else {
                position = stand(restPoint)
            }
            yaw = newBase == .sleeping ? 0 : restYaw
            apply(baseClip, loop: true, fade: 0)
            return
        }
        if newBase == .sleeping, let bed = layout.bed, let approach = layout.bedApproach {
            perform([.move(to: approach, run: false), .hop(to: bed), .turn(toward: V3(bed.x, bed.y, bed.z + 2))], replacing: true)
        } else if old == .sleeping {
            var wake: [PetStep] = [.play(.wake, seconds: nil)]
            if let approach = layout.bedApproach, layout.bed != nil { wake.append(.hop(to: approach)) }
            wake.append(.move(to: restPoint, run: false))
            perform(wake, replacing: true)
        }
    }

    /// Añade una coreografía a la cola. `replacing` descarta lo pendiente.
    public mutating func perform(_ newSteps: [PetStep], replacing: Bool = false) {
        if replacing {
            steps = newSteps
            stepStarted = false
        } else if steps.count + newSteps.count <= PetActor.maxQueue {
            steps.append(contentsOf: newSteps)
        }
    }

    /// Punto donde cabe la criatura, lo más cerca posible del pedido.
    public func stand(_ point: V3) -> V3 { nav?.settle(point, radius: radius) ?? point }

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

    private mutating func face(_ target: V3, dt: Float, rate: Float = 9) -> Float {
        let dx = target.x - position.x, dz = target.z - position.z
        guard dx * dx + dz * dz > 1e-6 else { return 0 }
        return turn(to: atan2(dx, dz), dt: dt, rate: rate)
    }

    private mutating func turn(to wanted: Float, dt: Float, rate: Float = 9) -> Float {
        var delta = (wanted - yaw).truncatingRemainder(dividingBy: 2 * .pi)
        if delta > .pi { delta -= 2 * .pi }
        if delta < -.pi { delta += 2 * .pi }
        let stepSize = max(-rate * dt, min(rate * dt, delta))
        yaw += stepSize
        return abs(delta - stepSize)
    }

    /// Avanza el tiempo. Devuelve los avisos (`signal`) alcanzados en este paso.
    public mutating func update(_ dt: Float) -> [String] {
        var signals: [String] = []
        var guardCount = 0
        while let step = steps.first, guardCount < 24 {
            guardCount += 1
            if !stepStarted {
                stepStarted = true
                stepElapsed = 0
                stepOrigin = position
                switch step {
                case let .move(target, _):
                    if position.y > target.y + 0.3 {
                        // Está subida a algo (la cama): primero baja.
                        steps.insert(.hop(to: V3(layout.bedApproach?.x ?? target.x, target.y, layout.bedApproach?.z ?? target.z)), at: 0)
                        stepStarted = false
                        continue
                    }
                    route = nav?.path(from: position, to: target, radius: radius) ?? [target]
                case let .hop(target):
                    goal = target.y < position.y - 0.3 ? stand(target) : target
                default: break
                }
            }
            var done = false
            switch step {
            case let .signal(name):
                signals.append(name)
                done = true
            case let .move(_, run):
                guard let target = route.first else { done = true; break }
                let distance = position.groundDistance(to: target)
                if distance < 0.03 {
                    position = target
                    route.removeFirst()
                    done = route.isEmpty
                    if !done { continue }
                } else {
                    apply(run ? .run : .walk, loop: true)
                    _ = face(target, dt: dt)
                    let advance = min(distance, (run ? PetActor.runSpeed : PetActor.walkSpeed) * dt)
                    let k = advance / distance
                    position = V3(position.x + (target.x - position.x) * k, position.y + (target.y - position.y) * k,
                                  position.z + (target.z - position.z) * k)
                }
            case .hop:
                let target = goal
                let duration = max(0.4, player.model.clips[PetClip.jump.rawValue]?.duration ?? 1)
                if stepElapsed == 0 { apply(.jump, loop: false, restart: true) }
                stepElapsed += dt
                let raw = min(1, stepElapsed / duration)
                // El salto del clip despega pasado el primer cuarto: el desplazamiento se concentra en el aire.
                let air = max(0, min(1, (raw - 0.25) / 0.5))
                let k = air * air * (3 - 2 * air)
                position = stepOrigin.mix(target, k)
                position.y += sin(.pi * air) * 0.35
                _ = face(target, dt: dt)
                if raw >= 1 { position = target; done = true }
            case let .play(next, seconds):
                if stepElapsed == 0 { apply(next, loop: seconds != nil && next.loops, restart: true) }
                stepElapsed += dt
                let duration = seconds ?? (player.model.clips[next.rawValue]?.duration ?? 0)
                if stepElapsed >= duration { done = true }
            case let .turn(target):
                stepElapsed += dt
                if face(target, dt: dt) < 0.05 || stepElapsed > 0.8 { done = true }
            }
            if done {
                steps.removeFirst()
                stepStarted = false
                if case .signal = step { continue }
                // Los pasos con duración consumen el fotograma; los instantáneos dejan seguir.
                if case .move = step, dt > 0 { continue }
            }
            break
        }

        if steps.isEmpty {
            apply(baseClip, loop: true)
            if base != .sleeping { _ = turn(to: restYaw, dt: dt, rate: 4) }
            switch base {
            case .idle:
                idleTimer -= dt
                if idleTimer <= 0 {
                    idleTimer = 5 + Float(rng.nextDouble()) * 6
                    let roll = rng.nextDouble()
                    if wanders, roll < 0.45, !layout.wander.isEmpty {
                        let target = layout.wander[rng.nextInt(in: 0...(layout.wander.count - 1))]
                        if target.groundDistance(to: position) > 0.25 { perform([.move(to: target, run: false)]) }
                    } else if roll < 0.7 {
                        perform([.play(roll < 0.58 ? .curious : .lookAround, seconds: nil)])
                    } else if roll < 0.8 {
                        perform([.play(.wave, seconds: nil)])
                    } else if roll < 0.92 {
                        perform([.play(.sit, seconds: nil)])
                    }
                }
                blinkTimer -= dt
                if blinkTimer <= 0 {
                    blinkTimer = 2.5 + Float(rng.nextDouble()) * 4
                    player.overlay(PetClip.blink.rawValue, jointsNamed: "eye_")
                }
            case .sad:
                idleTimer -= dt
                if idleTimer <= 0 {
                    idleTimer = 9 + Float(rng.nextDouble()) * 6
                    perform([.play(.sad, seconds: nil)])
                }
            case .sleeping, .sick:
                break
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

    public static func steps(for event: GameEvent, layout: SceneLayout, rest: V3) -> [PetStep] {
        switch event {
        case let .ate(_, preference, _):
            var steps: [PetStep] = [.move(to: layout.food, run: false), .turn(toward: layout.foodLook), .play(.eat, seconds: 2.4)]
            if preference == .favorite || preference == .liked { steps.append(.play(.happy, seconds: nil)) }
            steps.append(.move(to: rest, run: false))
            return steps
        case .didHabit(.drink):
            return steps(for: .drank, layout: layout, rest: rest)
        case .didHabit(.eat):
            return [.move(to: layout.food, run: false), .turn(toward: layout.foodLook), .play(.eat, seconds: 2.4), .move(to: rest, run: false)]
        case .didHabit(.tidy):
            return [.move(to: layout.kitchen, run: false), .play(.curious, seconds: nil), .move(to: layout.play, run: false),
                    .play(.happy, seconds: nil), .move(to: rest, run: false)]
        case .didHabit(.brush):
            return [.move(to: layout.care, run: false), .play(.curious, seconds: nil), .play(.happy, seconds: nil), .move(to: rest, run: false)]
        case .habitLearned:
            return [.play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case let .scene(id, _):
            switch id {
            case "gift": return [.move(to: layout.play, run: true), .play(.curious, seconds: nil), .move(to: rest, run: true), .play(.happy, seconds: nil)]
            case "dance": return [.play(.dance, seconds: 4), .play(.happy, seconds: nil)]
            case "explore":
                return layout.wander.suffix(2).flatMap { [.move(to: $0, run: false), .play(.curious, seconds: nil)] } + [.move(to: rest, run: false)]
            case "practice": return [.play(.jump, seconds: nil), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
            default: return [.move(to: rest, run: true), .play(.wave, seconds: nil)]
            }
        case .refusedFood, .refusedWater:
            return [.play(.reject, seconds: nil)]
        case .drank:
            return [.move(to: layout.water, run: false), .turn(toward: layout.waterLook), .play(.drink, seconds: 2.4),
                    .move(to: rest, run: false)]
        case let .caressed(strength):
            return strength > 0.2 ? [.play(.pet, seconds: nil)] : []
        case .played, .playedAlone:
            return [.move(to: layout.play, run: true), .play(.dance, seconds: 2.6), .play(.happy, seconds: nil),
                    .move(to: rest, run: false)]
        case .bathed:
            if let bath = layout.bath, let approach = layout.bathApproach {
                return [.move(to: approach, run: false), .hop(to: bath), .turn(toward: V3(bath.x + 0.6, bath.y, bath.z + 2)), .signal("bath:on"),
                        .play(.bathe, seconds: 4.2), .signal("bath:off"), .hop(to: approach), .play(.happy, seconds: nil), .move(to: rest, run: false)]
            }
            return [.move(to: layout.care, run: false), .signal("bath:on"), .play(.bathe, seconds: 2.8), .signal("bath:off"),
                    .play(.happy, seconds: nil), .move(to: rest, run: false)]
        case .usedToilet:
            return [.move(to: layout.toilet ?? layout.exit, run: true), .play(.curious, seconds: nil), .move(to: rest, run: false)]
        case .accident, .needBecameCritical, .fellIll:
            return [.play(.sad, seconds: nil)]
        case .roomCleaned, .needRecovered, .recovered, .brushed, .caredAtClinic, .checkupDone, .treated(_, effective: true):
            return [.play(.happy, seconds: nil)]
        case let .miniGameRewarded(_, _, _, newRecord):
            return [.play(.dance, seconds: 2.6)] + (newRecord ? [.play(.jump, seconds: nil)] : [])
        case .leveledUp:
            return [.play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case .bondTierReached:
            return [.play(.wave, seconds: nil)]
        case let .evolved(_, to):
            return [.play(.evolve, seconds: nil), .signal("swap:\(to)"), .play(.happy, seconds: nil)]
        case let .movedRoom(room):
            return [.move(to: layout.rest(for: room), run: false)]
        case .treated(_, effective: false):
            return [.play(.reject, seconds: nil)]
        case .lampChanged, .examined:
            return [.play(.curious, seconds: nil)]
        default:
            return []
        }
    }
}
