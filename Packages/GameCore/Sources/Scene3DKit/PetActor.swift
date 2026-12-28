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

/// Algo que le gusta hacer en un sitio de su casa: dónde se pone, a qué mira, si se sube y a qué se entretiene.
public struct Spot: Equatable, Sendable {
    public enum Deed: Sendable { case sit, warm, peek, admire, gaze, dance, ball, chase }
    /// Ancla del escenario de la que sale.
    public var id: String
    public var zone: StagePlace
    public var stand: V3
    public var look: V3?
    public var seat: V3?
    public var deed: Deed

    public var steps: [PetStep] {
        var out: [PetStep] = [.move(to: stand, run: deed == .chase)]
        if let seat { out.append(.hop(to: seat)) }
        // Al sentarse mira hacia fuera; a lo demás se asoma.
        if let look, deed != .sit { out.append(.turn(toward: look)) } else { out.append(.faceCamera) }
        switch deed {
        case .sit: out += [.play(.sit, seconds: nil), .play(.sit, seconds: nil), .play(.lookAround, seconds: nil)]
        case .warm: out += [.play(.sit, seconds: nil), .faceCamera, .play(.sit, seconds: nil), .play(.happy, seconds: nil)]
        case .peek: out += [.play(.curious, seconds: nil), .faceCamera, .play(.lookAround, seconds: nil)]
        case .admire: out += [.play(.curious, seconds: nil), .play(.happy, seconds: nil)]
        case .gaze: out += [.play(.lookAround, seconds: nil), .play(.curious, seconds: nil)]
        case .dance: out += [.play(.curious, seconds: nil), .faceCamera, .play(.dance, seconds: 4.4)]
        case .ball: out += [.signal("ball:on"), .faceCamera, .play(.dance, seconds: 3.8), .signal("ball:off"), .play(.happy, seconds: nil)]
        case .chase: out += [.play(.jump, seconds: nil), .play(.jump, seconds: nil), .play(.lookAround, seconds: nil)]
        }
        if seat != nil { out.append(.hop(to: stand)) }
        return out
    }
}

/// Lo que el motor dice que está haciendo por su cuenta, ya con su sitio en el escenario.
public struct StageJob: Equatable, Sendable {
    public var id: String
    /// Distingue dos tandas seguidas de lo mismo.
    public var startedAt: Date
    public var stand: V3
    public var look: V3?
    public var seat: V3?
    public var beats: [String]
    /// Lleva la herramienta en la mano mientras trabaja.
    public var hold: String?
    /// Lo que monta en el suelo, en `look`.
    public var set: String?

    /// Desde dónde trabaja: subida a su asiento o de pie.
    var place: V3 { seat ?? stand }

    /// Hacia dónde se vuelve: hacia lo que hace, pero abierta a cámara como en un teatro, para que se le vea la cara.
    static func open(from at: V3, to look: V3) -> V3 {
        let dx = look.x - at.x, dz = look.z - at.z, angle = atan2(dx, dz), size = abs(angle), free: Float = .pi / 3
        guard size > free else { return look }
        let turned = (free + (size - free) * 0.45) * (angle < 0 ? -1 : 1)
        return V3(at.x + sin(turned), look.y, at.z + cos(turned))
    }

    /// Una tanda. `here` si ya está en su sitio, para no volver a llegar.
    func steps(here: Bool, stand at: V3) -> [PetStep] {
        var out: [PetStep] = here ? [] : [.move(to: at, run: false)] + (seat.map { [.hop(to: $0)] } ?? [])
        var feet = at
        func aim() -> PetStep { seat == nil ? look.map { .turn(toward: StageJob.open(from: feet, to: $0)) } ?? .faceCamera : .faceCamera }
        out += [aim(), .signal("work:on")]
        var side: Float = 1
        for beat in beats {
            let parts = beat.split(separator: ":"), name = String(parts.first ?? "")
            switch name {
            case "cam": out.append(.faceCamera)
            case "side":
                // Cambia de lado del bancal o de la obra sin soltar lo que lleva.
                guard seat == nil, let look else { continue }
                let dx = look.x - at.x, dz = look.z - at.z, l = max(0.01, (dx * dx + dz * dz).squareRoot())
                feet = V3(at.x - dz / l * 0.34 * side, at.y, at.z + dx / l * 0.34 * side)
                out += [.move(to: feet, run: false), aim()]
                side = -side
            default:
                guard let clip = PetClip(rawValue: name) else { continue }
                if clip.loops, PetClip.works.contains(clip), out.last == .faceCamera, seat == nil, set != nil { out.append(aim()) }
                out.append(.play(clip, seconds: parts.count > 1 ? Float(parts[1]) : nil))
            }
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
    /// Lo que puede hacer por su cuenta en toda la parcela.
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
        let pastimes: [(String, StagePlace, Spot.Deed)] = [
            ("spawn", .home, .sit), ("sofa", .home, .sit), ("fire", .home, .warm), ("window", .home, .gaze), ("shelf", .home, .peek), ("radio", .home, .dance), ("play", .home, .ball),
            ("stove", .kitchen, .admire), ("stool", .kitchen, .sit), ("fridge", .kitchen, .peek),
            ("mirror", .care, .admire), ("mat", .care, .gaze), ("bath_approach", .care, .peek),
            ("photo", .garden, .sit), ("fountain", .garden, .gaze), ("bridge", .garden, .gaze), ("bench", .garden, .sit), ("garden_bed_1", .garden, .peek),
            ("garden_bed_2", .garden, .peek), ("garden_bed_3", .garden, .admire), ("garden_bed_4", .garden, .peek), ("garden_bed_5", .garden, .admire), ("garden_bed_6", .garden, .peek), ("cottage", .garden, .peek), ("chest", .garden, .admire), ("meadow", .garden, .chase),
        ]
        let world = model.worldMatrices(for: model.restPose)
        var places: [String: V3] = [:]
        for name in model.markers(prefix: "anchor_") { if let index = model.jointIndex(named: name) { places[String(name.dropFirst(7))] = world[index].translation } }
        for (name, p) in home.anchors { places[name] = V3(Float(p.x), Float(p.y), Float(p.z)) }
        // Los muebles repetidos también son sitios: el segundo sofá, la otra ventana.
        let all = pastimes.flatMap { item in [item] + (2...6).map { (item.0 + "~\($0)", item.1, item.2) }.filter { home.anchors[$0.0] != nil } }
        return SceneLayout(
            spawn: spawn, bed: bed, bedApproach: bedApproach, food: food, foodLook: foodLook, water: water, waterLook: waterLook,
            play: play, playLook: playLook, bath: bath, bathApproach: bathApproach, toilet: toilet, toiletApproach: toiletApproach,
            care: care, kitchen: kitchen,
            spots: all.compactMap { name, zone, deed in
                at(name).map { Spot(id: name, zone: zone, stand: $0, look: of(name, "_look"), seat: of(name, "_seat"), deed: deed) }
            },
            places: places
        )
    }

    public var rest: V3 { spawn }
    public func rest(for room: RoomID) -> V3 { room == .den ? spawn : kitchen }

    /// Dónde se planta para que se vea lo que le falta.
    public func plea(for mood: PetMood) -> V3? {
        switch mood {
        case .hungry: return food
        case .thirsty: return water
        case .exhausted: return bedApproach
        case .needsToilet: return toiletApproach
        case .dirty: return bathApproach
        case .bored: return play
        default: return nil
        }
    }

    /// Sitios a los que se sube, con el punto del suelo por el que se baja de cada uno.
    var perches: [(top: V3, ground: V3)] {
        [(bed, bedApproach), (bath, bathApproach), (toilet, toiletApproach)] + spots.compactMap { spot in spot.seat.map { ($0, spot.stand) } }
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
    /// Vive a su aire: elige sola qué hacer. Nadie le dice adónde ir.
    public var wanders = true
    /// Se queda entre sus paredes: acaba de llegar o de estrenar casa.
    public var homely = false
    /// Sitio de lo que ahora le hace falta: de vez en cuando se acerca y mira a quien la cuida.
    public var plea: V3?
    /// Donde está o adonde va la otra: ese sitio no lo elige.
    public var taken: V3?
    /// Últimos entretenimientos, para no repetirse.
    public private(set) var recent: [String] = []
    /// Orientación a la que vuelve cuando descansa (hacia la cámara).
    public var restYaw: Float = 0

    /// Suelo transitable del escenario y espacio que ocupa la criatura. Sin mapa camina en línea recta.
    public var nav: NavGrid?
    /// Está con un cuidado que le ha pedido quien juega.
    public internal(set) var caring = false
    /// El mismo suelo sin contar lo que hay que limpiar: si una caca corta el paso, la salta en vez de quedarse encerrada.
    public var open: NavGrid?
    public var radius: Float = 0.3
    /// Tramos que quedan del paso `move` en curso, y punto final ya ajustado del paso actual.
    private var route: [V3] = []
    private var goal: V3 = .zero
    private var trots = false
    /// Lo que hace ahora es por gusto (pasear, sentarse): cualquier cuidado lo interrumpe.
    public private(set) var leisure = false

    /// Lo que está haciendo por su cuenta. La repite, con algún descanso, hasta que el motor la da por terminada.
    public private(set) var job: StageJob?
    /// Está en su sitio y con la herramienta en la mano.
    public private(set) var working = false
    /// La cola actual es de trabajo.
    private var jobbing = false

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
            // Al abrir la app no está esperando en la alfombra: se la encuentra en cualquiera de sus sitios de dentro. Al jardín sale andando.
            position = newBase == .sleeping ? layout.bed : stand(wanders ? pastime(inside: true)?.stand ?? restPoint : restPoint)
            yaw = restYaw
            apply(baseClip, loop: true, fade: 0)
            return
        }
        if newBase == .sleeping {
            perform([.move(to: layout.bedApproach, run: false), .hop(to: layout.bed), .faceCamera], replacing: true)
        } else if old == .sleeping {
            perform([.play(.wake, seconds: nil), .hop(to: layout.bedApproach), .faceCamera, .signal("thanks:rest"), .play(.happy, seconds: nil)], replacing: true)
        }
    }

    /// Cambia de ocupación. Con `immediate` se la encuentra ya en ello.
    public mutating func setJob(_ next: StageJob?, immediate: Bool = false) {
        guard next != job || immediate else { return }
        let old = job
        job = next
        guard base == .idle else { return }
        if immediate, let next, steps.isEmpty {
            position = next.seat ?? stand(next.stand)
            if next.seat == nil, let look = next.look.map({ StageJob.open(from: position, to: $0) }) { yaw = atan2(look.x - position.x, look.z - position.z) }
        }
        // Lo que hacía por gusto lo deja; un cuidado, una frase o una celebración terminan antes.
        if next != nil, !isBusy || leisure { startJob() } else if next == nil, old != nil, jobbing { perform([], replacing: true); idleTimer = 0.4 }
    }

    private mutating func startJob() {
        guard let job else { return }
        let at = stand(job.stand), here = position.groundDistance(to: job.seat ?? at) < 0.5 && abs(position.y - job.place.y) < 0.2
        perform(job.steps(here: here && (working || job.seat != nil), stand: at), replacing: true, leisure: true)
        jobbing = true
    }

    /// Añade una coreografía a la cola. `replacing` descarta lo pendiente.
    public mutating func perform(_ newSteps: [PetStep], replacing: Bool = false, leisure byChoice: Bool = false) {
        guard !newSteps.isEmpty || replacing else { return }
        if steps.isEmpty { caring = false }
        let interrupts = leisure
        leisure = byChoice
        jobbing = false
        if replacing || interrupts {
            // Lo que quedó a medias (la pelota en el aire) se cierra antes de cambiar de idea.
            steps = (pendingOff.map { [.signal($0)] } ?? []) + newSteps
            stepStarted = false
        } else if steps.count + newSteps.count <= PetActor.maxQueue {
            steps.append(contentsOf: newSteps)
        }
    }

    /// Aviso de cierre que falta por dar (`ball:off`).
    private var pendingOff: String?

    /// Elige qué le apetece: nada de lo último que ha hecho y, entre dos ideas, la que le pilla más cerca.
    private mutating func pastime(inside: Bool = false) -> Spot? {
        let fresh = layout.spots.filter { spot in !(inside && spot.zone == .garden) && !recent.contains(spot.id) && taken.map { PetActor.apart($0, spot.stand, yaw: restYaw) && $0.groundDistance(to: spot.stand) > 1.1 && $0.groundDistance(to: spot.seat ?? spot.stand) > 1.1 } ?? true }
        guard !fresh.isEmpty else { return nil }
        let first = fresh[rng.nextInt(in: 0...(fresh.count - 1))], second = fresh[rng.nextInt(in: 0...(fresh.count - 1))]
        let chosen = first.stand.groundDistance(to: position) <= second.stand.groundDistance(to: position) ? first : second
        recent = Array((recent + [chosen.id]).suffix(max(1, layout.spots.count / 2)))
        return chosen
    }

    /// Adónde va o, si no va a ninguna parte, dónde está.
    public var destination: V3 {
        for step in steps.reversed() { switch step { case let .move(to, _): return to; case let .hop(to): return to; default: continue } }
        return position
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
                    if let open, let end = route.last ?? Optional(position) {
                        let direct = open.path(from: position, to: target, radius: radius)
                        if let there = direct.last, end.groundDistance(to: target) > there.groundDistance(to: target) + 0.3 { route = direct }
                    }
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
                if name == "work:on" { working = true } else if name == "work:off" { working = false }
                pendingOff = name.hasSuffix(":on") ? name.dropLast(2) + "off" : name.hasSuffix(":off") ? nil : pendingOff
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

        // Sigue con lo suyo sin guardar la herramienta; de vez en cuando para y se entretiene.
        if steps.isEmpty, jobbing, job != nil, base == .idle, wanders, rng.nextDouble() < 0.86 { startJob() }
        if steps.isEmpty {
            if working || pendingOff != nil {
                if let off = pendingOff { signals.append(off) }
                pendingOff = nil
                working = false
            }
            jobbing = false
            leisure = false
            apply(baseClip, loop: true)
            if base != .sleeping { _ = turn(to: restYaw, dt: dt, rate: 4) }
            switch base {
            case .idle:
                idleTimer -= dt
                if idleTimer <= 0, wanders {
                    idleTimer = 1.2 + Float(rng.nextDouble()) * 2.8
                    let roll = rng.nextDouble()
                    if job != nil, roll < 0.8 {
                        startJob()
                    } else if let plea, roll < 0.45 {
                        perform([.move(to: plea, run: false), .faceCamera, .play(.curious, seconds: nil), .play(.wave, seconds: nil)], leisure: true)
                    } else if roll < 0.84, let next = pastime(inside: homely) {
                        perform(next.steps, leisure: true)
                    } else {
                        perform([.faceCamera, .play(roll < 0.92 ? .wave : .lookAround, seconds: nil)], leisure: true)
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
                    idleTimer = 5 + Float(rng.nextDouble()) * 4
                    let there = plea.map { $0.groundDistance(to: position) > 0.6 } ?? false
                    perform((there && wanders ? [.move(to: plea!, run: false)] : []) + [.faceCamera, .play(.sad, seconds: nil)], leisure: true)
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

    public static func steps(for event: GameEvent, layout: SceneLayout) -> [PetStep] {
        switch event {
        case let .ate(_, preference, _):
            let loved = preference == .favorite || preference == .liked
            return [.move(to: layout.food, run: false), .turn(toward: layout.foodLook), .play(.eat, seconds: 3.6)]
                + thanks("food", loved ? .happy : .wave)
        case .didHabit(.drink):
            return steps(for: .drank, layout: layout)
        case .didHabit(.eat):
            return [.move(to: layout.food, run: false), .turn(toward: layout.foodLook), .play(.eat, seconds: 3.6)]
        case .didHabit(.tidy):
            return [.move(to: layout.kitchen, run: false), .play(.curious, seconds: nil), .move(to: layout.play, run: false),
                    .play(.happy, seconds: nil)]
        case .didHabit(.brush):
            return [.move(to: layout.care, run: false), .play(.curious, seconds: nil), .play(.happy, seconds: nil)]
        case .habitLearned:
            return [.play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case let .scene(id, _):
            switch id {
            case "gift": return [.move(to: layout.play, run: true), .play(.curious, seconds: nil), .faceCamera, .play(.happy, seconds: nil)]
            case "dance": return [.play(.dance, seconds: 4), .play(.happy, seconds: nil)]
            case "explore":
                return layout.spots.filter { $0.zone == .garden }.suffix(3).flatMap { [.move(to: $0.stand, run: false), .play(.curious, seconds: nil)] }
            case "practice": return [.play(.jump, seconds: nil), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
            default: return [.faceCamera, .play(.wave, seconds: nil)]
            }
        case .refusedFood, .refusedWater:
            return [.play(.reject, seconds: nil)]
        case .drank:
            return [.move(to: layout.water, run: false), .turn(toward: layout.waterLook), .play(.drink, seconds: 3)]
                + thanks("water")
        case let .caressed(strength):
            return strength > 0.2 ? [.play(.pet, seconds: nil)] : []
        case .played, .playedAlone:
            return [.move(to: layout.play, run: true), .turn(toward: layout.playLook), .signal("ball:on"), .faceCamera, .play(.dance, seconds: 3.8), .signal("ball:off")]
                + thanks("play")
        case .bathed:
            return [.move(to: layout.bathApproach, run: false), .hop(to: layout.bath), .faceCamera, .signal("bath:on"),
                    .play(.bathe, seconds: 9.2), .signal("bath:off"), .hop(to: layout.bathApproach)] + thanks("bath")
        // Ya está en la bañera, con su espuma: solo le queda salir.
        case .handCared(.bath):
            return [.play(.bathe, seconds: 2.4), .signal("bath:off"), .hop(to: layout.bathApproach)] + thanks("bath")
        case .handCared(.teeth):
            return [.signal("teeth:off")] + thanks("clinic")
        case .usedToilet:
            return [.move(to: layout.toiletApproach, run: true), .hop(to: layout.toilet), .faceCamera, .play(.sit, seconds: nil), .signal("flush"),
                    .hop(to: layout.toiletApproach)] + thanks("toilet")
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
