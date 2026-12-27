#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore

public enum StagePlace: String, Sendable, CaseIterable {
    /// Zonas de la parcela. `home` es el dormitorio y `care`, el baño.
    case home, kitchen, care, garden
}

public enum StageTap: String, Sendable {
    case pet, bed, food, water, toy, bath, toilet, floor
}

/// Dirige la escena sin depender de ningún motor gráfico: qué modelo se ve, dónde está la criatura,
/// qué clip suena y cuándo se cambia de forma. Solo representa lo que el motor del juego ya decidió.
public struct StageDirector: Sendable {
    public private(set) var place: StagePlace = .home
    public private(set) var world: Model3D?
    public private(set) var worldPlayer: ClipPlayer?
    public private(set) var layout: SceneLayout?
    public private(set) var actor: PetActor?
    /// Forma cuyo modelo se está mostrando.
    public private(set) var shownForm: String?
    /// Evolución en curso: el modelo cambia cuando termina el clip `Evolve`.
    public private(set) var pendingForm: String?
    public private(set) var tint: GeneticTint?
    /// Hay huevo incubándose (no hay criatura que mostrar).
    public private(set) var showsEgg = false
    /// Forma que hace falta y cuyo modelo aún no se ha cargado.
    public private(set) var missingForm: String?
    /// Sube cada vez que cambia el modelo o el tinte mostrado, para que el dibujo se actualice.
    public private(set) var appearanceRevision = 0
    /// Hacia la cámara, que mira la parcela desde su esquina abierta.
    public var restYaw: Float = .pi / 4
    /// Segundos del clip `Hatch` hasta que la cáscara deja ver a la criatura.
    public static let eggOpening: Float = 1.7

    private var models: [String: Model3D] = [:]
    private var room: RoomID = .den
    private var genome: Genome?
    private var looks: [String: CreatureLook] = [:]
    private var swapWaiting: String?
    private var focus: V3?

    public init() {}

    public func hasModel(_ formID: String) -> Bool { models[formID] != nil }
    /// Color de catálogo de la forma, sin la variación del individuo.
    public var referenceTint: GeneticTint? { shownForm.flatMap { looks[$0] }.map { GeneticTint(look: $0, genome: nil) } }
    public var shownModel: Model3D? { shownForm.flatMap { models[$0] } }

    /// Cambia de escenario. La criatura se recoloca en el punto de descanso del nuevo lugar.
    private var nav: NavGrid?
    private var radii: [String: Float] = [:]

    public mutating func setWorld(_ model: Model3D, place: StagePlace) {
        self.place = place
        world = model
        var player = ClipPlayer(model: model)
        player.play("AmbientLoop", loop: true, fade: 0)
        worldPlayer = player
        layout = SceneLayout.lot(model, place: place)
        if var current = actor, let layout {
            current.layout = layout
            current.nav = nil
            current.restPoint = layout.rest(for: room)
            current.position = current.restPoint
            current.perform([], replacing: true)
            current.setBase(current.base, immediate: true)
            actor = current
        }
        focus = nil
        nav = nil
        // Al vaciar la cola se pierde el aviso de cambio de modelo: la evolución pendiente se completa aquí.
        if let next = pendingForm {
            if models[next] != nil { install(next) } else { swapWaiting = next; missingForm = next }
        }
    }

    /// Cambia de zona sin cambiar de escenario: la criatura va andando hasta allí.
    public mutating func setArea(_ next: StagePlace) {
        place = next
        layout?.place = next
        guard var current = actor, let layout else { return }
        current.layout = layout
        current.restPoint = layout.rest(for: room)
        if current.base != .sleeping, pendingForm == nil {
            let go: [PetStep] = [.move(to: current.restPoint, run: true)]
            if current.isBusy, !current.leisure { current.perform(go) } else { current.perform(go, replacing: true, leisure: true) }
        }
        actor = current
    }

    /// Va a donde se ha tocado. Si hay un rincón cerca, hace lo suyo allí. No interrumpe un cuidado ni el sueño.
    @discardableResult
    public mutating func go(to point: V3) -> Bool {
        guard var current = actor, let layout, pendingForm == nil, current.base != .sleeping, !current.isBusy || current.leisure else { return false }
        let near = layout.spots.values.joined().min { $0.target.groundDistance(to: point) < $1.target.groundDistance(to: point) }
        if let near, near.target.groundDistance(to: point) < 0.8 {
            current.perform(near.steps, replacing: true, leisure: true)
        } else {
            current.perform([.move(to: V3(point.x, layout.spawn.y, point.z), run: false), .faceCamera, .play(.curious, seconds: nil)], replacing: true, leisure: true)
        }
        actor = current
        return true
    }

    /// Mapa de suelo libre del escenario actual. Recoloca a la criatura si estaba encima de un mueble.
    public mutating func setGround(_ grid: NavGrid) {
        nav = grid
        guard var current = actor else { return }
        current.nav = grid
        if current.steps.isEmpty, current.base != .sleeping, layout?.spawn.y ?? 0 > current.position.y - 0.3 {
            current.position = current.stand(current.position)
        }
        actor = current
    }

    /// Espacio que ocupa cada criatura en el suelo, medido en su modelo.
    public mutating func setRadius(_ radius: Float, formID: String) {
        radii[formID] = radius
        if shownForm == formID { applyRadius() }
    }

    private mutating func applyRadius() {
        guard let shownForm else { return }
        actor?.nav = nav
        actor?.radius = { (size: Float) in max(0.12, min(0.55, size), size * 0.72 + 0.1) }((radii[shownForm] ?? 0.35) * (tint?.scale ?? 1))
    }

    /// Añade un modelo ya leído. Solo se conservan el que se muestra y el que se espera.
    public mutating func addCreature(_ model: Model3D, formID: String) {
        models[formID] = model
        if swapWaiting == formID {
            swapWaiting = nil
            install(formID)
        }
    }

    /// Ajusta la escena a la partida. Con `immediate` coloca todo sin transiciones (al abrir o restaurar).
    public mutating func sync(pet: Pet?, snapshot: PetSnapshot?, catalog: Catalog, immediate: Bool) {
        guard let pet, pet.hasHatched, let formID = pet.formID, let form = catalog.form(formID) else {
            actor = nil
            if shownForm != nil { appearanceRevision += 1 }
            shownForm = nil
            pendingForm = nil
            swapWaiting = nil
            missingForm = nil
            tint = nil
            // El navegador también suelta sus modelos: si la próxima criatura usa uno, hay que volver a pedirlo.
            models.removeAll()
            radii.removeAll()
            showsEgg = pet != nil
            return
        }
        room = pet.room
        genome = pet.genome
        looks[formID] = form.look
        let base = PetChoreography.base(for: snapshot?.mood ?? .content)
        if shownForm == nil || immediate {
            pendingForm = nil
            swapWaiting = nil
            guard models[formID] != nil, layout != nil else {
                if immediate, shownForm != nil, shownForm != formID {
                    // Partida restaurada con otra forma: no es una evolución, así que no se representa como tal.
                    actor = nil
                    shownForm = nil
                    showsEgg = false
                    appearanceRevision += 1
                }
                missingForm = formID
                return
            }
            missingForm = nil
            let hatching = showsEgg && !immediate
            showsEgg = false
            if shownForm != formID || actor == nil { install(formID) }
            if var current = actor, let layout {
                current.restPoint = layout.rest(for: room)
                if hatching {
                    current.position = layout.bed
                    // Primero se abre el huevo; después nace la criatura. Con arte sin huevo ni `Birth`, solo despierta.
                    let model = models[formID]
                    let birth: [PetStep] = model?.clips[PetClip.birth.rawValue] == nil ? [.play(.wake, seconds: nil)]
                        : [.play(.idle, seconds: StageDirector.eggOpening), .play(.birth, seconds: nil)]
                    current.perform(birth + [.hop(to: layout.bedApproach), .move(to: current.restPoint, run: false),
                                     .play(.happy, seconds: nil), .play(.wave, seconds: nil)], replacing: true)
                } else {
                    current.setBase(base, immediate: true)
                }
                actor = current
            }
            if immediate { focus = nil }
            return
        }
        if shownForm != formID, pendingForm != formID {
            // Evolución ya aprobada por el motor: se representa y el modelo cambia al llegar el aviso.
            pendingForm = formID
            if models[formID] == nil { missingForm = formID }
            actor?.perform([.play(.evolve, seconds: nil), .signal("swap:\(formID)"), .play(.happy, seconds: nil)], replacing: true)
        }
        if shownForm == formID {
            let wanted = GeneticTint(look: form.look, genome: pet.genome)
            if tint != wanted {
                tint = wanted
                appearanceRevision += 1
            }
        }
        if var current = actor, let layout {
            current.restPoint = layout.rest(for: room)
            if pendingForm == nil { current.setBase(base) }
            actor = current
        }
    }

    private mutating func install(_ formID: String) {
        guard let model = models[formID], let layout else { return }
        if var current = actor {
            current.setModel(model)
            actor = current
        } else {
            var created = PetActor(model: model, layout: layout, at: layout.rest(for: room), seed: genome?.seed ?? 1)
            created.restYaw = restYaw
            created.yaw = restYaw
            actor = created
        }
        shownForm = formID
        pendingForm = nil
        if missingForm == formID { missingForm = nil }
        tint = looks[formID].map { GeneticTint(look: $0, genome: genome) }
        applyRadius()
        if var current = actor, current.steps.isEmpty, current.base != .sleeping { current.position = current.stand(current.position); actor = current }
        models = models.filter { $0.key == formID }
        appearanceRevision += 1
    }

    /// Se entra y se sale de la bañera por un punto del suelo donde quepa la criatura.
    private func standing(_ layout: SceneLayout, _ actor: PetActor) -> SceneLayout {
        var out = layout
        out.bathApproach = actor.stand(layout.bathApproach)
        out.toiletApproach = actor.stand(layout.toiletApproach)
        return out
    }

    /// Representa los sucesos que el motor ya aplicó.
    public mutating func handle(_ events: [GameEvent]) {
        guard var current = actor, let layout, pendingForm == nil else { return }
        for event in events {
            switch event {
            case .evolved, .hatched, .fellAsleep, .wokeUp: continue
            // Dormida no se levanta a reaccionar: sigue durmiendo.
            default: if current.base == .sleeping { continue }; current.perform(PetChoreography.steps(for: event, layout: standing(layout, current), rest: layout.rest(for: room)))
            }
        }
        actor = current
    }

    /// Gesto que acompaña a una frase: la criatura mira al frente y hace el clip pedido.
    /// No interrumpe lo que esté haciendo ni el sueño. Sin un gesto propio, habla.
    @discardableResult
    public mutating func gesture(_ name: String) -> Bool {
        guard var current = actor, pendingForm == nil, !current.isBusy || current.leisure, current.base != .sleeping else { return false }
        var clip = PetClip(rawValue: name) ?? .talk
        if [.idle, .sleep, .wake, .evolve, .walk, .run, .blink, .birth].contains(clip) { clip = .talk }
        guard shownModel?.clips[clip.rawValue] != nil else { return false }
        current.perform([.faceCamera,
                         .play(clip, seconds: clip.loops ? 2.4 : nil)])
        actor = current
        return true
    }

    /// Avanza las animaciones. Devuelve los avisos de la coreografía (p. ej. `bath:on`).
    public mutating func update(_ dt: Float) -> [String] {
        worldPlayer?.update(dt)
        var signals: [String] = []
        if var current = actor {
            signals = current.update(dt)
            actor = current
        }
        for signal in signals where signal.hasPrefix("swap:") {
            let formID = String(signal.dropFirst(5))
            if models[formID] != nil { install(formID) } else { swapWaiting = formID; missingForm = formID }
        }
        let wanted = cameraTarget
        if let current = focus {
            focus = current.mix(wanted, min(1, dt * 3.5))
        } else {
            focus = wanted
        }
        return signals.filter { !$0.hasPrefix("swap:") }
    }

    /// Punto que debe seguir la cámara.
    public var cameraTarget: V3 {
        if let actor { return V3(actor.position.x, actor.position.y + 0.42, actor.position.z) }
        if let layout {
            let point = showsEgg ? layout.bed : layout.rest
            return V3(point.x, point.y + 0.3, point.z)
        }
        return V3(0, 0.5, 0.6)
    }

    /// Seguimiento suavizado de `cameraTarget`.
    public var cameraFocus: V3 { focus ?? cameraTarget }

    /// Qué hay en el punto del suelo tocado.
    public func tap(ground p: V3) -> StageTap {
        guard let layout else { return .floor }
        let targets: [(StageTap, V3, Float)] = [(.food, layout.foodLook, 0.75), (.water, layout.waterLook, 0.45), (.toy, layout.playLook, 0.4),
                                                (.bed, layout.bed, 1.1), (.bath, layout.bath, 1.05), (.toilet, layout.toilet, 0.5)]
        let hit = targets.filter { $0.1.groundDistance(to: p) < $0.2 }.min { $0.1.groundDistance(to: p) / $0.2 < $1.1.groundDistance(to: p) / $1.2 }
        return hit?.0 ?? .floor
    }
}
