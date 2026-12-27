import SceneKit
import UIKit
import GameCore
import Scene3DKit

enum StagePlace: String, CaseIterable {
    case home, garden
}

enum StageTap: Equatable {
    case pet, bed, food, water, toy, floor
}

/// Escena 3D de la casa o el jardín con la criatura. Solo representa: lo que pasa lo decide el motor.
final class Stage3D: NSObject, SCNSceneRendererDelegate {
    let scene = SCNScene()
    let cameraNode = SCNNode()
    private let library: AssetLibrary
    private let lock = NSLock()
    private let keyLight = SCNNode()
    private let fillLight = SCNNode()
    private let petHolder = SCNNode()

    private var world: ModelNode?
    private var worldPlayer: ClipPlayer?
    private var layout: SceneLayout?
    private var pet: ModelNode?
    private var actor: PetActor?
    private var shownForm: String?
    private var pendingForm: String?
    private var shownTint: GeneticTint?
    private var showedEgg = false
    private var room: RoomID = .den
    private var catalog: Catalog?
    private var genome: Genome?
    private var lastTime: TimeInterval?
    private var focus = SIMD3<Float>(0, 0.6, 0.6)
    private var zoom: Float = 1
    private var orbit: Float = 0
    private var paused = false

    private(set) var place: StagePlace = .home
    /// `true` si faltan los recursos 3D en la app.
    private(set) var assetsMissing = false
    /// Datos para el panel de depuración.
    private(set) var stats = (creatureDrawCalls: 0, worldDrawCalls: 0, creatureTriangles: 0, worldTriangles: 0, loadMs: 0.0)

    static let cameraOffset = SIMD3<Float>(2.6, 3.0, 5.6)
    static let restYaw: Float = 0.32

    init(library: AssetLibrary = .shared) {
        self.library = library
        super.init()
        let camera = SCNCamera()
        camera.fieldOfView = 34
        camera.zNear = 0.1
        camera.zFar = 80
        camera.wantsHDR = false
        cameraNode.camera = camera
        scene.rootNode.addChildNode(cameraNode)

        let key = SCNLight()
        key.type = .directional
        key.castsShadow = true
        key.shadowMapSize = CGSize(width: 2048, height: 2048)
        key.shadowSampleCount = 8
        key.shadowRadius = 5
        key.shadowColor = UIColor(white: 0, alpha: 0.28)
        key.shadowBias = 4
        keyLight.light = key
        keyLight.position = SCNVector3(-4, 7, 5)
        keyLight.look(at: SCNVector3(0, 0, 0))
        scene.rootNode.addChildNode(keyLight)

        let fill = SCNLight()
        fill.type = .directional
        fill.castsShadow = false
        fillLight.light = fill
        fillLight.position = SCNVector3(6, 4, -3)
        fillLight.look(at: SCNVector3(0, 0, 0))
        scene.rootNode.addChildNode(fillLight)

        scene.lightingEnvironment.contents = Stage3D.environmentImage()
        scene.rootNode.addChildNode(petHolder)
        setPlace(.home)
        setLighting(phase: .day, lampOn: true)
        placeCamera()
    }

    /// Luz ambiente: degradado suave de techo claro a suelo templado, generado en ejecución.
    private static func environmentImage() -> UIImage {
        let size = CGSize(width: 64, height: 32)
        return UIGraphicsImageRenderer(size: size).image { context in
            let colors = [UIColor(red: 1, green: 0.98, blue: 0.93, alpha: 1).cgColor,
                          UIColor(red: 0.86, green: 0.88, blue: 0.84, alpha: 1).cgColor,
                          UIColor(red: 0.62, green: 0.6, blue: 0.56, alpha: 1).cgColor] as CFArray
            if let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 0.55, 1]) {
                context.cgContext.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 0, y: size.height), options: [])
            }
        }
    }

    // MARK: Escenario

    func setPlace(_ newPlace: StagePlace) {
        let start = Date()
        guard let model = library.world(newPlace.rawValue) else {
            assetsMissing = true
            return
        }
        let node = ModelNode(model: model, castsShadow: false)
        let newLayout = newPlace == .home ? SceneLayout.home(model) : SceneLayout.garden(model)
        var player = ClipPlayer(model: model)
        player.play("AmbientLoop", loop: true, fade: 0)
        lock.lock()
        world?.root.removeFromParentNode()
        world = node
        worldPlayer = player
        layout = newLayout
        place = newPlace
        scene.rootNode.addChildNode(node.root)
        if let newLayout, var current = actor {
            let base = current.base
            current.layout = newLayout
            current.restPoint = newLayout.rest(for: room)
            current.setBase(base, immediate: true)
            actor = current
        }
        stats.worldDrawCalls = node.drawCalls
        stats.worldTriangles = model.triangleCount
        stats.loadMs = Date().timeIntervalSince(start) * 1000
        lock.unlock()
        snapCamera()
    }

    func setLighting(phase: DayPhase, lampOn: Bool) {
        let key: (UIColor, CGFloat), fill: (UIColor, CGFloat), environment: CGFloat, background: UIColor
        switch phase {
        case .day:
            key = (UIColor(red: 1, green: 0.95, blue: 0.82, alpha: 1), 950)
            fill = (UIColor(red: 0.78, green: 0.88, blue: 1, alpha: 1), 320)
            environment = 1.15
            background = UIColor(red: 0.91, green: 0.93, blue: 0.88, alpha: 1)
        case .dawn:
            key = (UIColor(red: 1, green: 0.84, blue: 0.7, alpha: 1), 760)
            fill = (UIColor(red: 0.8, green: 0.84, blue: 1, alpha: 1), 260)
            environment = 0.95
            background = UIColor(red: 0.97, green: 0.88, blue: 0.8, alpha: 1)
        case .dusk:
            key = (UIColor(red: 1, green: 0.74, blue: 0.56, alpha: 1), 640)
            fill = (UIColor(red: 0.7, green: 0.72, blue: 0.98, alpha: 1), 240)
            environment = 0.8
            background = UIColor(red: 0.93, green: 0.76, blue: 0.7, alpha: 1)
        case .night:
            let lit = lampOn || place == .garden
            key = (lit ? UIColor(red: 1, green: 0.86, blue: 0.62, alpha: 1) : UIColor(red: 0.62, green: 0.7, blue: 1, alpha: 1),
                   lit ? 420 : 160)
            fill = (UIColor(red: 0.5, green: 0.58, blue: 0.95, alpha: 1), lit ? 160 : 110)
            environment = lit ? 0.5 : 0.24
            background = UIColor(red: 0.2, green: 0.23, blue: 0.36, alpha: 1)
        }
        keyLight.light?.color = key.0
        keyLight.light?.intensity = key.1
        fillLight.light?.color = fill.0
        fillLight.light?.intensity = fill.1
        scene.lightingEnvironment.intensity = environment
        scene.background.contents = background
        lock.lock()
        world?.setEmission(phase == .night || phase == .dusk ? (lampOn || place == .garden ? 1.6 : 0.05) : 0.5)
        lock.unlock()
    }

    // MARK: Criatura

    /// Ajusta la escena a la partida. Con `immediate` coloca todo sin transiciones (al abrir o restaurar).
    func sync(pet save: Pet?, snapshot: PetSnapshot?, catalog: Catalog, immediate: Bool) {
        guard let save, save.hasHatched, let formID = save.formID, let form = catalog.form(formID) else {
            lock.lock()
            pet?.root.removeFromParentNode()
            pet = nil
            actor = nil
            shownForm = nil
            pendingForm = nil
            shownTint = nil
            showedEgg = save != nil
            lock.unlock()
            return
        }
        room = save.room
        self.catalog = catalog
        genome = save.genome
        let tint = GeneticTint(look: form.look, genome: save.genome)
        let base = PetChoreography.base(for: snapshot?.mood ?? .content)
        if shownForm == nil || immediate {
            if shownForm != formID || pet == nil { install(formID: formID, tint: tint, seed: save.genome.seed) }
            let hatching = showedEgg && !immediate
            showedEgg = false
            lock.lock()
            if var current = actor, let layout {
                current.restPoint = layout.rest(for: room)
                if hatching, let bed = layout.bed, let approach = layout.bedApproach {
                    current.position = bed
                    current.perform([.play(.wake, seconds: nil), .hop(to: approach), .move(to: current.restPoint, run: false),
                                     .play(.happy, seconds: nil), .play(.wave, seconds: nil)], replacing: true)
                } else {
                    current.setBase(base, immediate: true)
                }
                actor = current
            }
            lock.unlock()
            if immediate { snapCamera() }
            return
        }
        lock.lock()
        if shownForm != formID, pendingForm != formID {
            // Evolución ya aprobada por el motor: se representa y el modelo cambia al llegar el aviso.
            pendingForm = formID
            actor?.perform([.play(.evolve, seconds: nil), .signal("swap:\(formID)"), .play(.happy, seconds: nil)], replacing: true)
        }
        if shownForm == formID, shownTint != tint {
            pet?.apply(tint)
            shownTint = tint
        }
        if var current = actor, let layout {
            current.restPoint = layout.rest(for: room)
            if pendingForm == nil { current.setBase(base) }
            actor = current
        }
        lock.unlock()
    }

    private func install(formID: String, tint: GeneticTint, seed: UInt64) {
        guard let model = library.creature(formID), let layout else {
            assetsMissing = true
            return
        }
        let node = ModelNode(model: model)
        node.apply(tint)
        lock.lock()
        pet?.root.removeFromParentNode()
        pet = node
        petHolder.addChildNode(node.root)
        petHolder.simdScale = SIMD3<Float>(repeating: tint.scale)
        if var current = actor {
            current.setModel(model)
            actor = current
        } else {
            var created = PetActor(model: model, layout: layout, at: layout.rest(for: room), seed: seed)
            created.restYaw = Stage3D.restYaw
            created.yaw = Stage3D.restYaw
            actor = created
        }
        shownForm = formID
        pendingForm = nil
        shownTint = tint
        stats.creatureDrawCalls = node.drawCalls
        stats.creatureTriangles = model.triangleCount
        lock.unlock()
    }

    /// Representa los sucesos que el motor ya aplicó.
    func handle(_ events: [GameEvent]) {
        lock.lock()
        defer { lock.unlock() }
        guard var current = actor, let layout, pendingForm == nil else { return }
        for event in events {
            switch event {
            case .evolved, .hatched, .fellAsleep, .wokeUp: continue
            default: current.perform(PetChoreography.steps(for: event, layout: layout, rest: layout.rest(for: room)))
            }
        }
        actor = current
    }

    private func received(_ signal: String) {
        guard signal.hasPrefix("swap:") else { return }
        let formID = String(signal.dropFirst(5))
        guard let form = catalog?.form(formID) else { return }
        install(formID: formID, tint: GeneticTint(look: form.look, genome: genome), seed: genome?.seed ?? 1)
    }

    // MARK: Cámara y gestos

    func setPaused(_ value: Bool) {
        lock.lock()
        paused = value
        lastTime = nil
        lock.unlock()
    }

    func pinch(scale: CGFloat) {
        lock.lock()
        zoom = max(0.55, min(3.2, zoom / Float(scale)))
        lock.unlock()
    }

    func pan(dx: CGFloat) {
        lock.lock()
        orbit = max(-0.7, min(0.7, orbit - Float(dx) * 0.006))
        lock.unlock()
    }

    private func target() -> SIMD3<Float> {
        if let actor {
            return SIMD3<Float>(actor.position.x, actor.position.y + 0.42, actor.position.z)
        }
        if let layout {
            let point = showedEgg ? (layout.bed ?? layout.spawn) : layout.spawn
            return SIMD3<Float>(point.x, point.y + 0.3, point.z)
        }
        return SIMD3<Float>(0, 0.5, 0.6)
    }

    private func placeCamera() {
        let c = cos(orbit), s = sin(orbit)
        let o = Stage3D.cameraOffset * zoom
        let offset = SIMD3<Float>(o.x * c + o.z * s, o.y, -o.x * s + o.z * c)
        cameraNode.simdPosition = focus + offset
        cameraNode.simdLook(at: focus, up: SIMD3<Float>(0, 1, 0), localFront: SIMD3<Float>(0, 0, -1))
    }

    private func snapCamera() {
        lock.lock()
        focus = target()
        placeCamera()
        lock.unlock()
    }

    /// Qué hay bajo el dedo. Debe llamarse en el hilo principal.
    func tap(at point: CGPoint, in view: SCNView) -> StageTap? {
        let hits = view.hitTest(point, options: [SCNHitTestOption.searchMode: SCNHitTestSearchMode.closest.rawValue])
        guard let hit = hits.first else { return nil }
        var cursor: SCNNode? = hit.node
        while let node = cursor {
            if node === petHolder { return .pet }
            cursor = node.parent
        }
        guard place == .home, let layout else { return .floor }
        let p = V3(Float(hit.worldCoordinates.x), Float(hit.worldCoordinates.y), Float(hit.worldCoordinates.z))
        var candidates: [(StageTap, V3)] = [(.food, layout.foodLook), (.water, layout.waterLook),
                                            (.toy, V3(layout.play.x - 0.42, layout.play.y, layout.play.z))]
        if let bed = layout.bed { candidates.append((.bed, bed)) }
        let nearest = candidates.min { $0.1.groundDistance(to: p) < $1.1.groundDistance(to: p) }
        if let nearest, nearest.1.groundDistance(to: p) < (nearest.0 == .bed ? 1.1 : 0.6) { return nearest.0 }
        return .floor
    }

    func isOnPet(_ point: CGPoint, in view: SCNView) -> Bool {
        tap(at: point, in: view) == .pet
    }

    // MARK: Bucle

    func renderer(_ renderer: SCNSceneRenderer, updateAtTime time: TimeInterval) {
        lock.lock()
        let dt: Float = paused ? 0 : Float(min(0.05, max(0, time - (lastTime ?? time))))
        lastTime = time
        if let world {
            worldPlayer?.update(dt)
            if let pose = worldPlayer?.pose { world.apply(pose) }
        }
        var signals: [String] = []
        if let pet {
            signals = actor?.update(dt) ?? []
            if let actor {
                pet.apply(actor.pose)
                petHolder.simdPosition = SIMD3<Float>(actor.position.x, actor.position.y, actor.position.z)
                petHolder.simdOrientation = simd_quatf(angle: actor.yaw, axis: SIMD3<Float>(0, 1, 0))
            }
        }
        let wanted = target()
        let k = min(1, dt * 3.5)
        focus += (wanted - focus) * k
        placeCamera()
        lock.unlock()
        if !signals.isEmpty {
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                for signal in signals { self.received(signal) }
            }
        }
    }

    /// Estado visible, para pruebas y accesibilidad.
    var debugState: (form: String?, clip: String?, busy: Bool) {
        lock.lock()
        defer { lock.unlock() }
        return (shownForm, actor?.clip.rawValue, actor?.isBusy ?? false)
    }
}
