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

/// Algo que limpiar, ya colocado en el suelo del escenario.
public struct MessMark: Equatable, Sendable {
    public var mess: Mess
    public var at: V3
    /// Aún no se ve: la criatura está en cuclillas.
    public var hidden: Bool
}

/// Dirige la escena sin depender de ningún motor gráfico: qué modelo se ve, dónde está la criatura,
/// qué clip suena y cuándo se cambia de forma. Solo representa lo que el motor del juego ya decidió.
public struct StageDirector: Sendable {
    public private(set) var world: Model3D?
    public private(set) var worldPlayer: ClipPlayer?
    public private(set) var layout: SceneLayout?
    public internal(set) var actor: PetActor?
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
    /// Hacia la cámara, que mira la casa de frente.
    public var restYaw: Float = 0
    /// Segundos del clip `Hatch` hasta que la cáscara deja ver a la criatura.
    public static let eggOpening: Float = 1.7

    private var models: [String: Model3D] = [:]
    private var room: RoomID = .den
    private var genome: Genome?
    private var looks: [String: CreatureLook] = [:]
    private var swapWaiting: String?
    private var focus: V3?
    /// Lo que hace por su cuenta, según el motor.
    public private(set) var job: StageJob?
    /// La visita, o quien recibe en su casa.
    public internal(set) var companion: Companion?
    var guestModel: (form: String, model: Model3D, radius: Float)?
    /// Centro de cada pieza que se puede registrar.
    func searchPoint(_ item: HomeItem) -> V3? { sizes?.item(item.kind).flatMap { info in home.map { let c = $0.plan.rect(item, info).center; return V3(Float(c.x), 0, Float(c.z)) } } }
    private var sizes: HomeCatalog?
    /// Obras del jardín que ya ocupan sitio.
    private var works: [String] = []

    public init() {}

    public func hasModel(_ formID: String) -> Bool { models[formID] != nil }
    /// Color de catálogo de la forma, sin la variación del individuo.
    public var referenceTint: GeneticTint? { shownForm.flatMap { looks[$0] }.map { GeneticTint(look: $0, genome: nil) } }
    public var shownModel: Model3D? { shownForm.flatMap { models[$0] } }

    /// Cambia de escenario. La criatura se recoloca en el punto de descanso del nuevo lugar.
    var nav: NavGrid? { didSet { companion?.actor?.nav = nav; companion?.actor?.open = ground } }
    /// Suelo del escenario sin contar lo que haya que limpiar.
    public private(set) var ground: NavGrid?
    public private(set) var messes: [MessMark] = []
    public private(set) var toiletFull = false
    /// Ganas de ir al baño, de 0 a 1.
    public private(set) var urge: Float = 0
    /// Estado de fondo que pide la partida. Si cambia a mitad de una evolución, se aplica al terminarla.
    private var wantedBase: PetBase?
    private var radii: [String: Float] = [:]

    /// La casa que se ve: de su plano salen los sitios y el suelo de dentro.
    public private(set) var home: HomeSpace?
    /// Suelo del jardín, tal como viene con el escenario.
    private var yard: NavGrid?

    /// Pone o cambia la casa. Quien esté dentro se recoloca si le ha caído un mueble encima.
    public mutating func setHome(_ plan: HomePlan, _ catalog: HomeCatalog) {
        guard home?.plan != plan || home?.room != nil else { return }
        move(to: HomeSpace(plan, catalog), catalog, entering: false)
    }

    /// Lleva a un sitio pintado: una tienda o la casa de un vecino. Al llegar aparece en la entrada; si solo cambia lo que se vende, sigue donde estaba.
    public mutating func setRoom(_ room: PaintedRoom, _ catalog: HomeCatalog) {
        guard home?.room != room else { return }
        move(to: HomeSpace(room, catalog), catalog, entering: home?.room?.plate != room.plate)
    }

    private mutating func move(to space: HomeSpace, _ catalog: HomeCatalog, entering: Bool) {
        home = space
        sizes = catalog
        defer { if companion?.actor != nil { let kept = companion!.leaving; if kept { companion = nil } else { companion?.fresh = false; seatCompanion() } } }
        joinGround()
        guard let world, let home, let fresh = SceneLayout.lot(world, home: home) else { return }
        layout = fresh
        refreshNav()
        guard var current = actor else { return }
        current.layout = fresh
        current.nav = nav; current.open = ground
        current.restPoint = fresh.rest(for: room)
        current.perform([], replacing: true)
        if entering, let entry = home.anchors["entry"] {
            current.position = current.stand(V3(Float(entry.x), 0, Float(entry.z))); current.yaw = restYaw
            if current.base != .sleeping { current.perform([.faceCamera, .play(.wave, seconds: nil)], replacing: true) }
        } else if current.base == .sleeping { current.setBase(.sleeping, immediate: true) } else { current.position = current.stand(V3(current.position.x, 0, current.position.z)) }
        actor = current
        messes = messes.map { var mark = $0; mark.at = settled(mark.at); return mark }
    }

    /// Junta el suelo de la casa con el del jardín en una sola cuadrícula.
    private mutating func joinGround() {
        guard let yard, let home else { return }
        let cell = Float(HomeSpace.cell), x0 = min(yard.x0, Float(HomeSpace.x0)), z0 = min(yard.z0, Float(HomeSpace.z0))
        let cols = Int(((yard.x0 + Float(yard.cols) * cell - x0) / cell).rounded()), rows = Int(((yard.z0 + Float(yard.rows) * cell - z0) / cell).rounded())
        // Un sitio pintado no tiene jardín ni prado detrás de la puerta.
        if home.room != nil { ground = NavGrid(x0: Float(HomeSpace.x0), z0: Float(HomeSpace.z0), cell: cell, cols: HomeSpace.cols, rows: HomeSpace.rows, free: home.free); return }
        let half = Float(home.plan.cols) * Float(HomePlan.unit) + 0.3
        var free = [Bool](repeating: false, count: cols * rows)
        for r in 0..<rows { for c in 0..<cols {
            let x = x0 + (Float(c) + 0.5) * cell, z = z0 + (Float(r) + 0.5) * cell
            // Delante de la casa, las jardineras y el escalón: solo se pasa por en medio.
            if z < 1.4, abs(x) < half || z < 1.2 {
                free[r * cols + c] = z < 1.2 ? HomeSpace.index(Double(x), Double(z)).map { home.free[$0] } ?? false : abs(x) < 0.8
            } else { free[r * cols + c] = yard.isFree(V3(x, 0, z), radius: 0.01) }
        } }
        ground = NavGrid(x0: x0, z0: z0, cell: cell, cols: cols, rows: rows, free: free)
    }

    private func settled(_ p: V3) -> V3 { ground.map { let q = $0.settle(p, radius: 0.24); return V3(q.x, p.y, q.z) } ?? p }

    public mutating func setWorld(_ model: Model3D) {
        world = model
        var player = ClipPlayer(model: model)
        player.play("AmbientLoop", loop: true, fade: 0)
        worldPlayer = player
        layout = home.flatMap { SceneLayout.lot(model, home: $0) }
        if var current = actor, let layout {
            current.layout = layout
            current.nav = nil
            current.restPoint = layout.rest(for: room)
            current.position = current.restPoint
            current.perform([], replacing: true)
            current.setBase(current.base, immediate: true)
            actor = current
        }
        // En otra parcela, quien acompaña se vuelve a colocar cuando haya suelo.
        companion?.actor = nil
        focus = nil
        nav = nil
        ground = nil
        yard = nil
        messes = []
        // Al vaciar la cola se pierde el aviso de cambio de modelo: la evolución pendiente se completa aquí.
        if let next = pendingForm {
            if models[next] != nil { install(next) } else { swapWaiting = next; missingForm = next }
        }
    }

    /// Mapa de suelo libre del escenario actual. Recoloca a la criatura si estaba encima de un mueble.
    public mutating func setGround(_ grid: NavGrid) {
        yard = grid
        joinGround()
        refreshNav()
        if companion?.actor == nil { seatCompanion() }
        guard var current = actor else { return }
        current.nav = nav; current.open = ground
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
        actor?.nav = nav; actor?.open = ground
        // La barriga cede un poco; los pasos de la casa admiten hasta 0,44.
        actor?.radius = max(0.12, min(0.44, (radii[shownForm] ?? 0.35) * (tint?.scale ?? 1) * 0.92))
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
    public mutating func sync(pet: Pet?, snapshot: PetSnapshot?, catalog: Catalog, immediate: Bool,
                              doing: Doing? = nil, activity: Balance.LifeRules.Activity? = nil, homely: Bool = false) {
        job = doing.flatMap { stageJob($0, activity) }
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
        actor?.homely = homely
        genome = pet.genome
        looks[formID] = form.look
        let base = PetChoreography.base(for: snapshot?.mood ?? .content)
        wantedBase = base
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
                current.homely = homely
                current.restPoint = layout.rest(for: room)
                if hatching {
                    current.position = layout.bed
                    // Primero se abre el huevo; después nace la criatura. Con arte sin huevo ni `Birth`, solo despierta.
                    let model = models[formID]
                    let birth: [PetStep] = model?.clips[PetClip.birth.rawValue] == nil ? [.play(.wake, seconds: nil)]
                        : [.play(.idle, seconds: StageDirector.eggOpening), .play(.birth, seconds: nil)]
                    current.perform(birth + [.hop(to: layout.bedApproach), .faceCamera,
                                     .play(.happy, seconds: nil), .play(.wave, seconds: nil)], replacing: true)
                } else {
                    current.setBase(base, immediate: true)
                    if job != nil { current.setJob(job, immediate: true) }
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
            current.plea = urge > 0 ? layout.toiletApproach : layout.plea(for: snapshot?.mood ?? .content)
            if pendingForm == nil { current.setJob(job) }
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

    private func stageJob(_ doing: Doing, _ activity: Balance.LifeRules.Activity?) -> StageJob? {
        guard let layout, let activity else { return nil }
        // Si en la casa hay varios (dos sofás, tres ventanas), cada vez va a uno.
        let same = layout.places.keys.filter { $0 == doing.place || $0.hasPrefix(doing.place + "~") }.sorted()
        guard !same.isEmpty else { return nil }
        let name = same[Int(abs(doing.startedAt.timeIntervalSince1970).truncatingRemainder(dividingBy: 9973)) % same.count], bits = name.split(separator: "~", maxSplits: 1)
        func part(_ suffix: String) -> V3? { layout.place(bits[0] + suffix + (bits.count > 1 ? "~" + bits[1] : "")) }
        guard let stand = layout.place(name) else { return nil }
        return StageJob(id: doing.id, startedAt: doing.startedAt, stand: stand, look: activity.set.flatMap { ground(for: $0, at: stand) } ?? part("_look"),
                        seat: part("_seat"), beats: activity.beats, hold: activity.hold, set: activity.set)
    }

    /// Dónde va en el césped lo que saca para jugar: el charco y las hojas, bajo sus pies; el muñeco, a un lado; el mantel, delante.
    func ground(for set: String, at stand: V3) -> V3? {
        switch set {
        case "puddle", "leaves": return V3(stand.x, stand.y, stand.z + 0.06)
        case "snowman": return snowmanSpot(by: stand)
        case "picnic": return V3(stand.x, stand.y, stand.z + 0.62)
        default: return nil
        }
    }

    /// Dónde queda el muñeco de nieve.
    public var snowman: V3? { layout?.place("photo").flatMap { snowmanSpot(by: $0) } }

    /// Al lado de quien lo hace, en suelo libre y lo más lejos posible de los bancales.
    private func snowmanSpot(by stand: V3) -> V3 {
        let beds = (1...6).compactMap { layout?.place("garden_bed_\($0)_look") }
        var best = (at: V3(stand.x - 0.6, stand.y, stand.z + 0.3), room: -Float.infinity)
        for r: Float in [0.62, 0.8, 1.0, 1.25, 1.5] { for i in 0..<16 {
            let a = Float(i) * .pi / 8, p = V3(stand.x + cos(a) * r, stand.y, stand.z + sin(a) * r)
            guard ground?.isFree(p, radius: 0.24) ?? true else { continue }
            // A metro y medio del centro del bancal ya sobra; a igualdad, cerca.
            let room = min(1.6, beds.map { $0.groundDistance(to: p) }.min() ?? 1) - r * 0.12
            // Ni delante ni detrás de quien lo hace: al lado.
            guard abs(p.x - stand.x) > 0.5 else { continue }
            if room > best.room { best = (p, room) }
        } }
        return best.at
    }

    /// Las obras empezadas ocupan su sitio: nadie las atraviesa.
    public mutating func setWorks(_ ids: [String]) {
        guard ids != works else { return }
        works = ids
        refreshNav()
        actor?.nav = nav; actor?.open = ground
    }

    /// Se entra y se sale de la bañera por un punto del suelo donde quepa la criatura.
    private func standing(_ layout: SceneLayout, _ actor: PetActor) -> SceneLayout {
        var out = layout
        out.bathApproach = actor.stand(layout.bathApproach)
        out.toiletApproach = actor.stand(layout.toiletApproach)
        return out
    }

    private mutating func refreshNav() {
        guard let ground else { return }
        let solid: [(V3, Float)] = works.compactMap { id in
            // El muñeco de nieve se queda donde lo hizo.
            if id == "snowman" { return snowman.map { ($0, 0.22) } }
            guard let layout, let at = layout.place("site_\(id)_look"), let edge = layout.place("site_\(id)_edge") else { return nil }
            return (at, at.groundDistance(to: edge))
        }
        nav = ground.blocking(solid + messes.filter { !$0.hidden && $0.mess.kind != .stain }.map { ($0.at, 0.17 * Float($0.mess.size)) })
    }

    /// Coloca en el suelo lo que hay que limpiar. Devuelve los sitios nuevos para que la partida los recuerde.
    public mutating func setMesses(_ list: [Mess], toiletFull full: Bool, urge need: Float, now: Date) -> [(id: UUID, at: V3)] {
        toiletFull = full
        urge = need
        guard let layout, let ground else { return [] }
        var marks: [MessMark] = [], placed: [(id: UUID, at: V3)] = []
        for mess in list {
            if let old = messes.first(where: { $0.mess.id == mess.id }) { marks.append(MessMark(mess: mess, at: old.at, hidden: old.hidden)); continue }
            if let x = mess.x, let z = mess.z { marks.append(MessMark(mess: mess, at: floor(settled(V3(Float(x), 0, Float(z))), layout), hidden: false)); continue }
            // Si acaba de pasar y está despierta, se la ve hacerlo donde está; si no, se encuentra en cualquier rincón.
            let live = now.timeIntervalSince(mess.at) < 30 && actor.map { $0.base != .sleeping && $0.position.y < 0.3 } ?? false && pendingForm == nil
            let bytes = mess.id.uuid
            var rng = SeededRNG(seed: UInt64(bytes.0) << 24 | UInt64(bytes.3) << 16 | UInt64(bytes.7) << 8 | UInt64(bytes.15) | 1)
            var spot = live ? actor!.position : layout.rest
            for _ in 0..<12 {
                if !live, !layout.spots.isEmpty {
                    let stand = layout.spots[rng.nextInt(in: 0...(layout.spots.count - 1))].stand
                    spot = V3(stand.x + Float(rng.nextDouble() - 0.5) * 1.4, stand.y, stand.z + Float(rng.nextDouble() - 0.5) * 1.4)
                }
                // Holgura para que no tape un paso ni toque un mueble.
                spot = ground.settle(spot, radius: 0.5)
                if !marks.contains(where: { $0.at.groundDistance(to: spot) < 0.6 }) { break }
                if live { spot = V3(spot.x + Float(rng.nextDouble() - 0.5) * 1.6, spot.y, spot.z + Float(rng.nextDouble() - 0.5) * 1.6) }
            }
            let at = floor(spot, layout)
            marks.append(MessMark(mess: mess, at: at, hidden: live))
            placed.append((mess.id, at))
        }
        if marks != messes {
            messes = marks
            refreshNav()
            actor?.nav = nav; actor?.open = ground
        }
        return placed
    }

    /// La altura del suelo en ese punto es la del sitio conocido más cercano.
    private func floor(_ p: V3, _ layout: SceneLayout) -> V3 {
        let near = layout.spots.min { $0.stand.groundDistance(to: p) < $1.stand.groundDistance(to: p) }?.stand ?? layout.rest
        return V3(p.x, near.y, p.z)
    }

    /// Se pone en cuclillas, lo suelta, se aparta y lo mira con apuro.
    private func squat(_ mark: MessMark, _ actor: PetActor) -> [PetStep] {
        // Hacia un lado, no delante: si no, taparía lo que hay que limpiar.
        let here = mark.at, reach = 0.4 + actor.radius, home = layout?.rest ?? here, side: Float = home.x >= here.x ? 1 : -1
        let options = [side, -side].map { actor.stand(V3(here.x + $0 * reach, here.y, here.z - 0.1)) }
        let aside = options.first { abs($0.x - here.x) > reach * 0.8 } ?? options[0]
        return [.move(to: here, run: true), .faceCamera, .play(.sit, seconds: nil), .signal("plop:" + mark.mess.id.uuidString),
                .move(to: aside, run: false), .turn(toward: here), .play(.sad, seconds: nil), .faceCamera, .play(.sad, seconds: nil)]
    }

    /// Representa los sucesos que el motor ya aplicó.
    public mutating func handle(_ events: [GameEvent]) {
        guard var current = actor, let layout, pendingForm == nil else { return }
        for event in events {
            switch event {
            case .evolved, .hatched, .fellAsleep, .wokeUp: continue
            case let .friendAct(_, act, _, mood, _): actor = current; together(act, mood); current = actor ?? current
            case let .searched(item, heat, _, _): actor = current; search(item, found: heat == 3); current = actor ?? current
            // Dormida no se levanta a reaccionar: sigue durmiendo.
            default:
                if current.base == .sleeping { continue }
                if case .accident = event, let mark = messes.last(where: \.hidden) { current.perform(squat(mark, current), replacing: true); continue }
                // A mano: la coreografía de siempre no se repite. Si se deja a medias, termina ella sola donde está.
                if let kind = handCare {
                    if case .handCared = event { current.perform(PetChoreography.steps(for: event, layout: standing(layout, current)), replacing: true); current.caring = true; continue }
                    if event == .bathed, kind == "bath" {
                        if !events.contains(.handCared(.bath)), current.position.groundDistance(to: layout.bath) < 0.3 {
                            current.perform([.signal("bath:on"), .play(.bathe, seconds: 5), .signal("bath:off"), .hop(to: standing(layout, current).bathApproach), .faceCamera, .signal("thanks:bath"), .play(.happy, seconds: nil)], replacing: true)
                            current.caring = true
                        } else if !events.contains(.handCared(.bath)) { current.perform(PetChoreography.steps(for: event, layout: standing(layout, current)), replacing: true); current.caring = true }
                        continue
                    }
                    if event == .brushed, kind == "teeth" { if !events.contains(.handCared(.teeth)) { current.perform([.signal("teeth:off")] + PetChoreography.steps(for: event, layout: layout), replacing: true) }; continue }
                }
                var steps = PetChoreography.steps(for: event, layout: standing(layout, current))
                // Si se ha olvidado de tirar de la cadena, no suena.
                if event == .usedToilet, toiletFull { steps.removeAll { $0 == .signal("flush") } }
                // Atenderla va por delante de las celebraciones que tuviera en cola; dos cuidados seguidos se hacen en orden.
                switch event {
                case .ate, .drank, .played, .bathed, .usedToilet:
                    current.perform(steps, replacing: !current.caring)
                    current.caring = true
                // Solo celebra lo que acaba de hacer a la vista, no lo de hace horas.
                case .cooked, .painted, .projectDone, .craftLevel: if events.count < 6 { current.perform(steps) }
                default: current.perform(steps)
                }
            }
        }
        actor = current
    }

    /// Cuidado con el dedo en marcha: `bath` o `teeth`. Se queda en su sitio hasta que se acaba.
    public private(set) var handCare: String?

    /// Va a la bañera o al espejo y espera allí. Avisa al llegar (`bath:on`, `teeth:on`).
    public mutating func beginCare(_ kind: String) -> Bool {
        guard var current = actor, let layout, pendingForm == nil, current.base != .sleeping else { return false }
        let at = standing(layout, current)
        if kind == "bath" {
            current.perform([.move(to: at.bathApproach, run: true), .hop(to: layout.bath), .faceCamera, .signal("bath:on"), .play(.bathe, seconds: 1200)], replacing: true)
        } else {
            current.perform([.move(to: layout.place("mirror") ?? layout.care, run: true), .faceCamera, .signal("teeth:on"), .play(.idle, seconds: 1200)], replacing: true)
        }
        current.caring = true
        actor = current
        handCare = kind
        return true
    }
    public mutating func endCare() { handCare = nil }

    /// Gesto que acompaña a una frase: la criatura mira al frente y hace el clip pedido.
    /// No interrumpe lo que esté haciendo ni el sueño. Sin un gesto propio, habla.
    @discardableResult
    public mutating func gesture(_ name: String) -> Bool {
        guard var current = actor, pendingForm == nil, !current.isBusy || current.leisure, current.base != .sleeping else { return false }
        var clip = PetClip(rawValue: name) ?? .talk
        // Lo que necesita su sitio (bañera, plato, cuenco) o cambia de estado no se gesticula en cualquier parte.
        if [.idle, .sleep, .wake, .evolve, .walk, .run, .blink, .birth, .bathe, .eat, .drink].contains(clip) || PetClip.works.contains(clip) { clip = .talk }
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
            if pendingForm == nil, let wantedBase, current.base != wantedBase, !current.isBusy || current.leisure { current.setBase(wantedBase) }
            // Nunca se queda encima de algo que hay que limpiar ni metida en un mueble.
            if current.steps.isEmpty, current.base != .sleeping, current.position.y < 0.12, let nav, !nav.isFree(current.position, radius: current.radius * 0.95) {
                let free = current.stand(current.position)
                if free.groundDistance(to: current.position) > 0.04 { current.perform([.move(to: free, run: false), .faceCamera], leisure: true) }
            }
            actor = current
        }
        signals += updateCompanion(dt)
        // Lo que esperaba a que terminara en cuclillas aparece con su aviso, o ya mismo si algo la interrumpió.
        if messes.contains(where: \.hidden) {
            let waiting = actor?.steps ?? []
            for i in messes.indices where messes[i].hidden && !waiting.contains(.signal("plop:" + messes[i].mess.id.uuidString)) { messes[i].hidden = false }
            if !messes.contains(where: \.hidden) { refreshNav(); actor?.nav = nav; actor?.open = ground }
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
}
