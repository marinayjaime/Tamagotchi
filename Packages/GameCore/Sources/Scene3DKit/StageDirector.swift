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
///
/// Nadie camina. Cada cual está en una viñeta (`StageScene`) y solo pasa a otra con `turn()`, que quien dibuja pide cuando la escena está tapada:
/// mientras tanto, la viñeta nueva espera y se avisa con `scene:turn`.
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
    /// La viñeta en la que debería estar la criatura; si no es la que se ve, espera a que se pase la hoja.
    private var wanted: StageScene?
    /// Falta avisar de que hay una viñeta nueva.
    private var warned = false
    /// Ha cambiado el sitio entero: se coloca sin esperar, porque quien dibuja ya lo tiene tapado.
    var loose = true
    /// Lo que tiene entre manos en la viñeta que se ve.
    public var job: StageScene? { actor.flatMap { $0.scene.beats.isEmpty || $0.scene.absent || $0.base == .sleeping ? nil : $0.scene } }
    /// La visita, o quien recibe en su casa, tal como se ve ahora.
    public internal(set) var companion: Companion?
    /// Quién debería estar.
    public internal(set) var expected: Companion?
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

    /// Suelo libre donde se puede colocar a alguien.
    var nav: NavGrid?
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

    /// Pone o cambia la casa.
    public mutating func setHome(_ plan: HomePlan, _ catalog: HomeCatalog) {
        guard home?.plan != plan || home?.room != nil else { return }
        move(to: HomeSpace(plan, catalog), catalog)
    }

    /// Lleva a un sitio pintado: una tienda o la casa de un vecino. Allí cada cual tiene su sitio marcado en la lámina.
    public mutating func setRoom(_ room: PaintedRoom, _ catalog: HomeCatalog) {
        guard home?.room != room else { return }
        move(to: HomeSpace(room, catalog), catalog)
    }

    private mutating func move(to space: HomeSpace, _ catalog: HomeCatalog) {
        // Otra lámina es otra escena; si solo cambian los muebles, la que se ve espera a que se pase la hoja.
        if home?.room?.plate != space.room?.plate { loose = true }
        home = space
        sizes = catalog
        joinGround()
        guard let world, let home, let fresh = SceneLayout.lot(world, home: home) else { return }
        layout = fresh
        refreshNav()
        messes = messes.map { var mark = $0; mark.at = settled(mark.at); return mark }
    }

    /// Junta el suelo de la casa con el del jardín en una sola cuadrícula.
    private mutating func joinGround() {
        guard let yard, let home else { return }
        let cell = Float(HomeSpace.cell), x0 = min(yard.x0, Float(HomeSpace.x0)), z0 = min(yard.z0, Float(HomeSpace.z0))
        let cols = Int(((yard.x0 + Float(yard.cols) * cell - x0) / cell).rounded()), rows = Int(((yard.z0 + Float(yard.rows) * cell - z0) / cell).rounded())
        // Un sitio pintado no tiene jardín ni prado detrás de la puerta.
        if home.room != nil { ground = NavGrid(x0: Float(HomeSpace.x0), z0: Float(HomeSpace.z0), cell: cell, cols: HomeSpace.cols, rows: HomeSpace.rows, free: home.free); return }
        let half = Float(home.plan.painted.map { $0.floor.map { abs($0.x) }.max() ?? 0 } ?? Double(home.plan.cols) * HomePlan.unit) + 0.3
        var free = [Bool](repeating: false, count: cols * rows)
        for r in 0..<rows { for c in 0..<cols {
            let x = x0 + (Float(c) + 0.5) * cell, z = z0 + (Float(r) + 0.5) * cell
            // Delante de la casa, las jardineras y el escalón: solo se cabe por en medio.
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
        loose = true
        companion = nil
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

    /// Mapa de suelo libre del escenario actual.
    public mutating func setGround(_ grid: NavGrid) {
        if ground == nil { loose = true }
        yard = grid
        joinGround()
        refreshNav()
    }

    /// Espacio que ocupa cada criatura en el suelo, medido en su modelo.
    public mutating func setRadius(_ radius: Float, formID: String) {
        radii[formID] = radius
        if shownForm == formID { applyRadius() }
    }

    private mutating func applyRadius() {
        guard let shownForm else { return }
        // La barriga cede un poco.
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

    /// Ajusta la escena a la partida. Con `immediate` coloca todo sin esperar a pasar la hoja (al abrir, restaurar o cambiar de sitio).
    /// `act`: en qué se la encuentra cuando está de visita. `waiting`: durante la llegada se queda en su sitio de siempre. `slot`: el rato del día.
    public mutating func sync(pet: Pet?, snapshot: PetSnapshot?, catalog: Catalog, immediate: Bool,
                              doing: Doing? = nil, activity: Balance.LifeRules.Activity? = nil, act: Vignette? = nil, alone: Bool = false, waiting: Bool = false, slot: Int = 0) {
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
            wanted = nil
            settleCompanion(immediate)
            return
        }
        room = pet.room
        genome = pet.genome
        looks[formID] = form.look
        let base = PetChoreography.base(for: snapshot?.mood ?? .content)
        wantedBase = base
        wanted = compose(asleep: base == .sleeping, doing: doing, activity: activity, act: act, waiting: waiting, slot: slot)
        if alone { wanted = StageScene(id: "away", at: wanted?.at ?? V3(0, 0, 0)); wanted?.absent = true }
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
                if hatching {
                    current.place(StageScene(id: "birth", at: layout.bed, stand: layout.bedApproach), base: .idle)
                    // Primero se abre el huevo; después nace la criatura. Con arte sin huevo ni `Birth`, solo despierta.
                    let model = models[formID]
                    let birth: [PetStep] = model?.clips[PetClip.birth.rawValue] == nil ? [.play(.wake, seconds: nil)]
                        : [.play(.idle, seconds: StageDirector.eggOpening), .play(.birth, seconds: nil)]
                    current.perform(birth + [.faceCamera, .play(.happy, seconds: nil), .play(.wave, seconds: nil)], replacing: true)
                    actor = current
                    loose = false
                    settleCompanion(immediate)
                } else { turn() }
            }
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
        if pendingForm == nil { if loose { turn() } else if stale { warned = false } }
    }

    /// La ilustración fija de cada una, ella y su compañía: la que se ve y la que se verá al pasar la hoja.
    public var poses: (mine: String?, other: String?, nextMine: String?, nextOther: String?) {
        (actor?.scene.pose, companion?.actor?.scene.pose, petStale ? wanted?.pose : actor?.scene.pose, expected.map { $0.act?.pose } ?? companion?.actor?.scene.pose)
    }
    /// Hay una viñeta nueva esperando a que se pase la hoja.
    public var stale: Bool { petStale || companionStale }
    /// Dónde está lo que cambia (la z de lo que se ve y de lo que se verá): si nada de eso está a la vista, no hace falta pasar la hoja.
    public var turning: [Float]? {
        guard stale else { return nil }
        var out: [Float] = []
        if petStale { out += [actor.flatMap { $0.scene.absent ? nil : $0.position.z }, wanted.flatMap { $0.absent ? nil : $0.at.z }].compactMap { $0 } }
        if companionStale { out += [companion?.actor?.position.z, expected.map { $0.telling == .garden ? 3.5 : 0 }].compactMap { $0 } }
        return out
    }
    private var petStale: Bool {
        guard pendingForm == nil, let actor, let wanted, let base = wantedBase else { return false }
        return !actor.scene.same(as: wanted) || (base == .sleeping) != (actor.base == .sleeping)
    }

    /// Pasa la hoja: cada cual aparece ya en su viñeta nueva. Se llama con la escena tapada o cuando no se está mirando.
    public mutating func turn() {
        let moved = petStale
        warned = false; loose = false
        if moved, let wanted {
            actor?.place(wanted, base: wantedBase)
            focus = nil
        }
        // Si ella cambia de sitio, a su lado hay que volver a mirar dónde cabe la compañía.
        if moved, home?.room == nil { companion = nil }
        settleCompanion(true)
    }

    /// Dónde y en qué se encuentra a la criatura.
    private func compose(asleep: Bool, doing: Doing?, activity: Balance.LifeRules.Activity?, act: Vignette?, waiting: Bool, slot: Int) -> StageScene? {
        guard let layout else { return nil }
        if let home, home.room != nil, let at = home.anchors["visitor"] {
            let here = V3(Float(at.x), 0, Float(at.z)), host = home.anchors["host"].map { V3(Float($0.x), 0, Float($0.z)) }
            return StageScene(id: "visit:\(act?.act ?? "")", at: here, look: host, beats: act?.beats ?? [], hold: act?.hold, pose: act?.pose)
        }
        if asleep { return StageScene(id: "sleep", at: layout.bed, stand: layout.bedApproach, asleep: true, pose: "sleep") }
        let own = doing.flatMap { doing in activity.flatMap { scene(doing, $0) } }
        // Cuando alguien viene a contar algo, está donde se cuenta: si ya andaba por allí con lo suyo, sigue; si no, a su lado.
        if let place = expected?.telling, waiting || place == .garden || (own?.at.z ?? 9) > 1.2 { return StageScene(id: "hear:" + place.rawValue, at: standing(place.listener)) }
        if waiting { return StageScene(id: "wait", at: standing(layout.spawn)) }
        if let own { return own }
        // Sin nada entre manos, en alguno de sus sitios de la casa, y otro distinto al rato siguiente.
        let calm = layout.spots.filter { ($0.zone == .home || $0.zone == .kitchen) && $0.id != "play" }
        guard !calm.isEmpty else { return StageScene(id: "rest", at: standing(layout.spawn)) }
        let spot = calm[Int(StableHash.fnv1a("\(slot):\(genome?.seed ?? 0):reposo") % UInt64(calm.count))], stand = standing(spot.stand)
        return StageScene(id: "rest:\(spot.id):\(slot)", at: spot.seat ?? stand, stand: stand, look: spot.look, beats: ["Idle:6", "LookAround", "Idle:7", "cam", "Happy"])
    }

    /// Un sitio del suelo donde quepa quien se pone.
    func standing(_ p: V3, radius: Float? = nil) -> V3 {
        guard p.y < 0.3, let nav else { return p }
        let q = nav.settle(p, radius: radius ?? actor?.radius ?? 0.3)
        return V3(q.x, p.y, q.z)
    }

    private mutating func install(_ formID: String) {
        guard let model = models[formID], let layout else { return }
        if var current = actor {
            current.setModel(model)
            actor = current
        } else {
            var created = PetActor(model: model, scene: wanted ?? StageScene(id: "wait", at: layout.rest), seed: genome?.seed ?? 1)
            created.restYaw = restYaw
            if let wantedBase { created.place(created.scene, base: wantedBase) }
            actor = created
            loose = true
        }
        shownForm = formID
        pendingForm = nil
        if missingForm == formID { missingForm = nil }
        tint = looks[formID].map { GeneticTint(look: $0, genome: genome) }
        applyRadius()
        models = models.filter { $0.key == formID }
        appearanceRevision += 1
    }

    private func scene(_ doing: Doing, _ activity: Balance.LifeRules.Activity) -> StageScene? {
        guard let layout else { return nil }
        // Si en la casa hay varios (dos sofás, tres ventanas), cada vez está en uno.
        let same = layout.places.keys.filter { $0 == doing.place || $0.hasPrefix(doing.place + "~") }.sorted()
        guard !same.isEmpty else { return nil }
        let name = same[Int(abs(doing.startedAt.timeIntervalSince1970).truncatingRemainder(dividingBy: 9973)) % same.count], bits = name.split(separator: "~", maxSplits: 1)
        func part(_ suffix: String) -> V3? { layout.place(bits[0] + suffix + (bits.count > 1 ? "~" + bits[1] : "")) }
        guard let at = layout.place(name) else { return nil }
        let stand = standing(at), seat = part("_seat")
        return StageScene(id: "\(doing.id)@\(Int(doing.startedAt.timeIntervalSince1970))", at: seat ?? stand, stand: stand, look: activity.set.flatMap { ground(for: $0, at: stand) } ?? part("_look"),
                          beats: activity.beats, hold: activity.hold, set: activity.set, pose: activity.pose, doing: doing)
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

    /// Las obras empezadas ocupan su sitio: ahí no se coloca a nadie.
    public mutating func setWorks(_ ids: [String]) {
        guard ids != works else { return }
        works = ids
        refreshNav()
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
            // Ella no se mueve de donde está: lo que haya que limpiar queda a su lado.
            var spot = live ? V3(actor!.position.x + (actor!.position.x > 0 ? -0.75 : 0.75), actor!.position.y, actor!.position.z + 0.1) : layout.rest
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
        }
        return placed
    }

    /// La altura del suelo en ese punto es la del sitio conocido más cercano.
    private func floor(_ p: V3, _ layout: SceneLayout) -> V3 {
        let near = layout.spots.min { $0.stand.groundDistance(to: p) < $1.stand.groundDistance(to: p) }?.stand ?? layout.rest
        return V3(p.x, near.y, p.z)
    }

    /// Se pone en cuclillas y lo mira con apuro, sin moverse del sitio.
    private func squat(_ mark: MessMark) -> [PetStep] {
        [.faceCamera, .play(.sit, seconds: nil), .signal("plop:" + mark.mess.id.uuidString), .turn(toward: mark.at), .play(.sad, seconds: nil), .faceCamera, .play(.sad, seconds: nil)]
    }

    /// Representa los sucesos que el motor ya aplicó.
    public mutating func handle(_ events: [GameEvent]) {
        guard var current = actor, pendingForm == nil else { return }
        for event in events {
            switch event {
            case .evolved, .hatched, .fellAsleep, .wokeUp: continue
            case let .friendAct(_, act, _, mood, _): actor = current; together(act, mood); current = actor ?? current
            case let .searched(item, heat, _, _): actor = current; search(item, found: heat == 3); current = actor ?? current
            // Dormida no se levanta a reaccionar: sigue durmiendo.
            default:
                if current.base == .sleeping { continue }
                if case .accident = event, let mark = messes.last(where: \.hidden) { current.perform(squat(mark), replacing: true); continue }
                var steps = PetChoreography.steps(for: event)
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

    /// Gesto que acompaña a una frase: la criatura mira al frente y hace el clip pedido.
    /// No interrumpe lo que esté haciendo ni el sueño. Sin un gesto propio, habla.
    @discardableResult
    public mutating func gesture(_ name: String) -> Bool {
        guard var current = actor, pendingForm == nil, !current.isBusy || current.leisure, current.base != .sleeping else { return false }
        var clip = PetClip(rawValue: name) ?? .talk
        // Lo que necesita su sitio (bañera, plato, cuenco) o cambia de estado no se gesticula en cualquier parte; andar, nunca.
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
            // El ánimo cambia en el sitio; dormirse y levantarse se ven al pasar la hoja, salvo el despertar, que es en la cama.
            if pendingForm == nil, let wantedBase, current.base != wantedBase, wantedBase != .sleeping, !current.occupied { current.setBase(wantedBase) }
            actor = current
        }
        signals += updateCompanion(dt)
        // Lo que esperaba a que terminara en cuclillas aparece con su aviso, o ya mismo si algo la interrumpió.
        if messes.contains(where: \.hidden) {
            let waiting = actor?.steps ?? []
            for i in messes.indices where messes[i].hidden && !waiting.contains(.signal("plop:" + messes[i].mess.id.uuidString)) { messes[i].hidden = false }
            if !messes.contains(where: \.hidden) { refreshNav() }
        }
        // Se avisa una vez, cuando nadie está a medias de nada: quien dibuja pasa la hoja en cuanto puede.
        if !warned, stale, actor?.occupied != true { warned = true; signals.append("scene:turn") }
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
