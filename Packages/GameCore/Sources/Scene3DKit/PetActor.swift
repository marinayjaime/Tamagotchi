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
    /// Se gira hacia la cámara: así da las gracias.
    case faceCamera
    /// Aviso para la escena (cambiar de modelo, mostrar un efecto).
    case signal(String)
}

/// Rincón al que puede ir por gusto: dónde se pone, a qué mira, si se sube y qué hace allí.
public struct Spot: Equatable, Sendable {
    public var stand: V3
    public var look: V3?
    public var seat: V3?
    public var clip: PetClip?

    public var steps: [PetStep] {
        var out: [PetStep] = [.move(to: stand, run: false)]
        if let seat { out.append(.hop(to: seat)) }
        if let look { out.append(.turn(toward: look)) } else { out.append(.faceCamera) }
        if let clip { out.append(.play(clip, seconds: nil)) }
        if seat != nil { out.append(.hop(to: stand)) }
        return out
    }
    /// Lo que se toca para ir a este rincón.
    var target: V3 { seat ?? look ?? stand }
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
    /// Zona de la parcela donde vive ahora: decide dónde descansa y por dónde pasea.
    public var place: StagePlace = .home
    public var rests: [StagePlace: V3]
    public var spots: [StagePlace: [Spot]]

    /// `nil` si al modelo le falta alguna de las anclas del contrato (`Docs/CONTRATO_ARTE.md`).
    public static func lot(_ model: Model3D, place: StagePlace = .home) -> SceneLayout? {
        func at(_ name: String) -> V3? { model.restPosition(of: "anchor_" + name) }
        func spot(_ name: String, _ clip: PetClip?) -> Spot? {
            at(name).map { Spot(stand: $0, look: at(name + "_look"), seat: at(name + "_seat"), clip: clip) }
        }
        guard let spawn = at("spawn"), let bed = at("bed"), let bedApproach = at("bed_approach"), let food = at("food"), let foodLook = at("food_look"),
              let water = at("water"), let waterLook = at("water_look"), let play = at("play"), let playLook = at("play_look"),
              let bath = at("bath"), let bathApproach = at("bath_approach"), let toilet = at("toilet"), let toiletApproach = at("toilet_approach"),
              let care = at("petting"), let kitchen = at("kitchen"), let mat = at("mat"), let photo = at("photo") else { return nil }
        return SceneLayout(
            spawn: spawn, bed: bed, bedApproach: bedApproach, food: food, foodLook: foodLook, water: water, waterLook: waterLook,
            play: play, playLook: playLook, bath: bath, bathApproach: bathApproach, toilet: toilet, toiletApproach: toiletApproach,
            care: care, kitchen: kitchen, place: place,
            rests: [.home: spawn, .kitchen: kitchen, .care: mat, .garden: photo],
            spots: [
                .home: [spot("spawn", .sit), spot("petting", .lookAround), spot("play", .curious), spot("shelf", .curious)].compactMap { $0 },
                .kitchen: [spot("kitchen", .sit), spot("food", .curious), spot("stove", .curious)].compactMap { $0 },
                .care: [spot("mat", .lookAround), spot("mirror", .happy), spot("bath_approach", .curious)].compactMap { $0 },
                .garden: [spot("photo", .sit), spot("fountain", .curious), spot("bridge", .lookAround), spot("bench", .sit), spot("garden_bed_1", .curious),
                          spot("garden_bed_2", .curious), spot("garden_bed_3", .curious), spot("cottage", .curious), spot("chest", .happy)].compactMap { $0 },
            ]
        )
    }

    public var rest: V3 { rests[place] ?? spawn }
    public func rest(for room: RoomID) -> V3 { place == .home && room != .den ? kitchen : rest }

    /// Sitios a los que se sube, con el punto del suelo por el que se baja de cada uno.
    var perches: [(top: V3, ground: V3)] {
        [(bed, bedApproach), (bath, bathApproach), (toilet, toiletApproach)] + spots.values.joined().compactMap { spot in spot.seat.map { ($0, spot.stand) } }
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
    private var trots = false
    /// Lo que hace ahora es por gusto (pasear, sentarse): cualquier cuidado lo interrumpe.
    public private(set) var leisure = false

    private var rng: SeededRNG
    private var stepElapsed: Float = 0
    private var stepStarted = false
    private var stepOrigin: V3 = .zero
    private var idleTimer: Float = 4
    private var blinkTimer: Float = 3

    public static let walkSpeed: Float = 1.15
    public static let runSpeed: Float = 2.5
    public static let maxQueue = 28
    /// Los trayectos largos los hace trotando.
    public static let trotDistance: Float = 3.4

    public init(model: Model3D, layout: SceneLayout, at point: V3? = nil, seed: UInt64 = 1) {
        player = ClipPlayer(model: model)
        self.layout = layout
        position = point ?? layout.rest
        restPoint = layout.rest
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
            position = newBase == .sleeping ? layout.bed : stand(restPoint)
            yaw = restYaw
            apply(baseClip, loop: true, fade: 0)
            return
        }
        if newBase == .sleeping {
            perform([.move(to: layout.bedApproach, run: false), .hop(to: layout.bed), .faceCamera], replacing: true)
        } else if old == .sleeping {
            perform([.play(.wake, seconds: nil), .hop(to: layout.bedApproach), .faceCamera, .signal("thanks:rest"), .play(.happy, seconds: nil),
                     .move(to: restPoint, run: false)], replacing: true)
        }
    }

    /// Añade una coreografía a la cola. `replacing` descarta lo pendiente.
    public mutating func perform(_ newSteps: [PetStep], replacing: Bool = false, leisure byChoice: Bool = false) {
        guard !newSteps.isEmpty || replacing else { return }
        let interrupts = leisure
        leisure = byChoice
        if replacing || interrupts {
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
                    if position.y > target.y + 0.15 {
                        // Está subida a algo (cama, bañera, banco): primero baja por su lado.
                        let way = layout.perches.min { $0.top.groundDistance(to: position) < $1.top.groundDistance(to: position) }?.ground ?? target
                        steps.insert(.hop(to: V3(way.x, target.y, way.z)), at: 0)
                        stepStarted = false
                        continue
                    }
                    route = nav?.path(from: position, to: target, radius: radius) ?? [target]
                    trots = zip([position] + route, route).reduce(0) { $0 + $1.0.groundDistance(to: $1.1) } > PetActor.trotDistance
                case let .hop(target):
                    goal = target.y < position.y - 0.15 ? stand(target) : target
                default: break
                }
            }
            var done = false
            switch step {
            case let .signal(name):
                signals.append(name)
                done = true
            case let .move(_, wantsRun):
                let run = wantsRun || trots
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
            case .faceCamera:
                stepElapsed += dt
                if turn(to: restYaw, dt: dt) < 0.05 || stepElapsed > 0.8 { done = true }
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
            leisure = false
            apply(baseClip, loop: true)
            if base != .sleeping { _ = turn(to: restYaw, dt: dt, rate: 4) }
            switch base {
            case .idle:
                idleTimer -= dt
                if idleTimer <= 0 {
                    idleTimer = 5 + Float(rng.nextDouble()) * 6
                    let roll = rng.nextDouble()
                    let spots = layout.spots[layout.place] ?? []
                    if wanders, roll < 0.62, !spots.isEmpty {
                        perform(spots[rng.nextInt(in: 0...(spots.count - 1))].steps, leisure: true)
                    } else if roll < 0.78 {
                        perform([.play(roll < 0.7 ? .curious : .lookAround, seconds: nil)], leisure: true)
                    } else if roll < 0.86 {
                        perform([.play(.wave, seconds: nil)], leisure: true)
                    } else if roll < 0.96 {
                        perform([.play(.sit, seconds: nil)], leisure: true)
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
                    perform([.play(.sad, seconds: nil)], leisure: true)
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

    /// Mira a quien la cuida y se lo agradece.
    static func thanks(_ what: String, _ clip: PetClip = .happy) -> [PetStep] { [.faceCamera, .signal("thanks:" + what), .play(clip, seconds: nil)] }

    public static func steps(for event: GameEvent, layout: SceneLayout, rest: V3) -> [PetStep] {
        switch event {
        case let .ate(_, preference, _):
            let loved = preference == .favorite || preference == .liked
            return [.move(to: layout.food, run: false), .turn(toward: layout.foodLook), .play(.eat, seconds: 3.6)]
                + thanks("food", loved ? .happy : .wave) + [.move(to: rest, run: false)]
        case .didHabit(.drink):
            return steps(for: .drank, layout: layout, rest: rest)
        case .didHabit(.eat):
            return [.move(to: layout.food, run: false), .turn(toward: layout.foodLook), .play(.eat, seconds: 3.6), .move(to: rest, run: false)]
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
                return (layout.spots[layout.place] ?? []).suffix(2).flatMap { [.move(to: $0.stand, run: false), .play(.curious, seconds: nil)] } + [.move(to: rest, run: false)]
            case "practice": return [.play(.jump, seconds: nil), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
            default: return [.move(to: rest, run: true), .play(.wave, seconds: nil)]
            }
        case .refusedFood, .refusedWater:
            return [.play(.reject, seconds: nil)]
        case .drank:
            return [.move(to: layout.water, run: false), .turn(toward: layout.waterLook), .play(.drink, seconds: 3)]
                + thanks("water") + [.move(to: rest, run: false)]
        case let .caressed(strength):
            return strength > 0.2 ? [.play(.pet, seconds: nil)] : []
        case .played, .playedAlone:
            return [.move(to: layout.play, run: true), .turn(toward: layout.playLook), .signal("ball:on"), .faceCamera, .play(.dance, seconds: 3.8), .signal("ball:off")]
                + thanks("play") + [.move(to: rest, run: false)]
        case .bathed:
            return [.move(to: layout.bathApproach, run: false), .hop(to: layout.bath), .faceCamera, .signal("bath:on"),
                    .play(.bathe, seconds: 9.2), .signal("bath:off"), .hop(to: layout.bathApproach)] + thanks("bath") + [.move(to: rest, run: false)]
        case .usedToilet:
            return [.move(to: layout.toiletApproach, run: true), .hop(to: layout.toilet), .faceCamera, .play(.sit, seconds: nil), .signal("flush"),
                    .hop(to: layout.toiletApproach)] + thanks("toilet") + [.move(to: rest, run: false)]
        case .brushed, .caredAtClinic, .treated(_, effective: true):
            return thanks("clinic")
        case .accident, .needBecameCritical, .fellIll:
            return [.play(.sad, seconds: nil)]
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
