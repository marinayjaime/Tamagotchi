#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore
import Scene3DKit
import NidoDialogue

public struct WebReply {
    public var json: Data
    public var binary: [UInt8]
}

/// Puente entre el navegador y el juego. El navegador solo dibuja y recoge gestos:
/// la partida, las reglas, el guardado, la lectura de los GLB y la animación viven aquí, en Swift.
public final class WebApp {
    /// Cabecera del búfer de fotograma, en `Float`.
    public static let frameCapacity = 32

    public private(set) var session: GameSession?
    public private(set) var director = StageDirector()
    public let frame: UnsafeMutablePointer<Float>
    private var store = SaveMemoryStore()
    private var clock = OffsetClock()
    private var tzOffset = 0
    private var debug = false
    private var persistedRevision = 0
    var game: (any MiniGameSession)?
    /// Baño o cepillado con el dedo en marcha.
    var care: HandCare?
    private var signals: [String] = []
    private var signalCount = 0

    // Diálogos y mundo narrativo (paquete DialogueSystem). Observan la partida; nunca la cambian.
    static let dialogueSlot = "dialogo.json"
    static let worldSlot = "mundo.json"
    struct WorldProfile: Codable, Equatable {
        var gameID: String
        var petID: String
        var biomeID: String
    }
    struct WorldFile: Codable {
        var onboarding: NarrativeOnboarding
        var profile: WorldProfile?
    }
    struct BackupFile: Codable {
        var formato = "nido-copia"
        var version = 1
        var partida: String
        var dialogo: String?
        var mundo: String?
    }
    private var dialogue: DialogueEngine?
    private var dialogueState: DialogueState?
    public private(set) var onboarding = NarrativeOnboarding()
    private var profile: WorldProfile?
    private var aux: [String: String] = [:]
    private var auxDirty = false
    private var foodNames: [String: String] = [:]
    private var enabledActions: Set<String> = []
    /// Biomas cuyo escenario existe de verdad. Solo esos activan diálogos propios del mundo.
    private var renderedBiomes: Set<String> = []

    public init() {
        frame = UnsafeMutablePointer<Float>.allocate(capacity: WebApp.frameCapacity)
        frame.initialize(repeating: 0, count: WebApp.frameCapacity)
    }

    deinit { frame.deallocate() }

    private var timeZone: TimeZone { TimeZone(secondsFromGMT: tzOffset) ?? TimeZone(secondsFromGMT: 0)! }

    // MARK: Respuestas

    struct ErrorDTO: Encodable {
        var code: String
        var args: [String]
    }

    struct SnapshotDTO: Encodable {
        var mood: String
        var wish: String?
        var suggestion: String?
        var bands: [String: String]
        var level: Int
        var levelProgress: Double
        var xpIntoLevel: Int
        var xpNeeded: Int
        var bondPercent: Double
        var bondTier: String
        var isNight: Bool
        var phase: String
        var stageProgress: Double?
        var nextStage: String?
        var secondsToNextStage: Double?
        var affectionCharge: Double
        var playCharge: Double
        var roomDirt: Double
    }

    struct FoodDTO: Encodable {
        var id: String
        var category: String
        var owned: Int?
        var price: Int
    }

    struct StageDTO: Encodable {
        var form: String?
        var pending: String?
        var missing: String?
        /// Forma de la visita, y su modelo si aún no ha llegado.
        var guest: String?
        var guestMissing: String?
        var clip: String?
        var busy: Bool
        var egg: Bool
        var revision: Int
        var scale: Float
        var tint: [String: [Float]]
        /// Mismos papeles con el color de catálogo: sirve para teñir sin borrar el degradado del modelo.
        var reference: [String: [Float]]
        var signals: [String]
        /// Sitio del muñeco de nieve.
        var snowman: [Float]?
        var messes: [MessDTO]
        var toiletFull: Bool
        var urge: Float
        var job: JobDTO?
        /// Lo que tiene entre manos la compañía.
        var guestJob: JobDTO?
        /// Hay una viñeta nueva esperando a que se pase la hoja: a qué profundidad de la parcela queda lo que cambia.
        var turn: [Float]?
        /// La ilustración fija de cada una, y las que tendrán al pasar la hoja: hay que traerlas antes.
        var pose: String?
        var guestPose: String?
        var coming: [String?]
    }

    /// Lo que tiene entre manos: el navegador pone la herramienta y monta lo que haga falta.
    struct JobDTO: Encodable {
        var id: String
        var clip: String
        var hold: String?
        var set: String?
        var what: String?
        var plot: Int?
        var stand: [Float]
        var look: [Float]?
    }

    struct MessDTO: Encodable {
        var id: String
        var kind: String
        var stool: String
        var size: Double
        var at: Double
        var place: [Float]
    }

    struct StateDTO: Encodable {
        var session: String
        var sessionDetail: String?
        var now: Double
        var debug: Bool
        var save: GameSave
        var snapshot: SnapshotDTO?
        var clinic: ClinicReport?
        var vital: VitalReport?
        var habits: [HabitReport]
        var goals: GoalsReport?
        var guide: GuideReport?
        var gamePrize: Double
        var skills: SkillsReport?
        var life: LifeReport?
        var profile: ProfileReport?
        var home: HomeReport?
        var village: VillageReport?
        var finds: FindsReport?
        var sky: SkyReport?
        var active: ActiveReport?
        var outings: OutingReport?
        /// Plantación, tiendas, encargos e historias.
        var cozy: CozyReport?
        /// Dónde está mirando quien juega: su casa, una tienda o la casa de alguien.
        var place: String
        /// La criatura no está en lo que se ve: ha salido, o se ha quedado durmiendo.
        var alone: Bool
        /// Lo que llega con el siguiente nivel.
        var nextLevelGifts: [Reward]?
        var phase: String
        var eggProgress: Double?
        var eggRemaining: Double?
        var foods: [FoodDTO]
        var market: [FoodDTO]
        var basicToy: String?
        /// Práctica con la que ya va sola al baño.
        var toiletGoal: Double
        var saveError: String?
        var clockOffset: Double
    }

    struct Reply: Encodable {
        var ok = true
        var error: ErrorDTO?
        var events: [J]?
        var state: StateDTO?
        var stage: StageDTO?
        var extra: J?
        var persist: [String: String]?
        var say: DialogueUtterance?
        var onboarding: NarrativeOnboarding?
        var biome: String?
    }

    private func encode(_ reply: Reply, binary: [UInt8] = []) -> WebReply {
        var reply = reply
        if store.revision != persistedRevision || auxDirty {
            persistedRevision = store.revision
            auxDirty = false
            var out = aux
            for (name, data) in store.slots { out[name] = String(decoding: data, as: UTF8.self) }
            reply.persist = out
        }
        if session?.save.pet == nil { reply.onboarding = onboarding }
        reply.biome = profile?.biomeID
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]   // respuesta estable: la interfaz compara textos para no repintar sin motivo
        encoder.dateEncodingStrategy = .millisecondsSince1970
        let data = (try? encoder.encode(reply)) ?? Data(#"{"ok":false,"error":{"code":"encoding","args":[]}}"#.utf8)
        return WebReply(json: data, binary: binary)
    }

    private func failure(_ code: String, _ args: [String] = []) -> WebReply {
        encode(Reply(ok: false, error: ErrorDTO(code: code, args: args), state: state(), stage: stageState()))
    }

    // MARK: Estado

    func state() -> StateDTO? {
        guard let session else { return nil }
        let save = session.save
        let now = session.now
        let snapshot = session.engine.snapshot(of: save, at: now, timeZone: timeZone)
        var name = "ready"
        var detail: String?
        switch session.state {
        case .ready: break
        case let .recovered(from): name = "recovered"; detail = from
        case let .corrupted(reason): name = "corrupted"; detail = reason
        }
        var bands: [String: String] = [:]
        if let snapshot { for (kind, band) in snapshot.bands { bands[kind.rawValue] = band.rawValue } }
        let inventory = save.inventory
        return StateDTO(
            session: name, sessionDetail: detail, now: now.timeIntervalSince1970 * 1000, debug: debug, save: save,
            snapshot: snapshot.map {
                SnapshotDTO(mood: $0.mood.rawValue, wish: $0.wish?.rawValue, suggestion: $0.suggestion?.rawValue, bands: bands,
                            level: $0.level, levelProgress: $0.levelProgress, xpIntoLevel: $0.xpIntoLevel, xpNeeded: $0.xpNeeded,
                            bondPercent: $0.bondPercent, bondTier: $0.bondTier.rawValue, isNight: $0.isNight,
                            phase: $0.phase.rawValue, stageProgress: $0.stageProgress, nextStage: $0.nextStage?.rawValue,
                            secondsToNextStage: $0.secondsToNextStage, affectionCharge: $0.affectionCharge,
                            playCharge: $0.playCharge, roomDirt: $0.roomDirt)
            },
            clinic: session.engine.clinicReport(of: save, at: now, timeZone: timeZone), vital: session.engine.vitalReport(of: save, at: now), habits: session.engine.habitReports(of: save),
            goals: session.engine.goalsReport(of: save, at: now, timeZone: timeZone),
            guide: session.engine.guide(of: save, at: now, timeZone: timeZone),
            gamePrize: session.engine.gamePrizeFactor(save, at: now),
            skills: session.engine.skillsReport(of: save, at: now, timeZone: timeZone),
            life: session.engine.lifeReport(of: save, at: now, timeZone: timeZone),
            profile: session.engine.profileReport(of: save, at: now, timeZone: timeZone),
            home: session.engine.homeReport(of: save, at: now),
            village: session.engine.villageReport(of: save, at: now, timeZone: timeZone),
            finds: session.engine.findsReport(of: save, at: now, timeZone: timeZone), sky: session.engine.skyReport(of: save, at: now, timeZone: timeZone), active: session.engine.activeReport(of: save, at: now, timeZone: timeZone), outings: session.engine.outingReport(of: save, at: now, timeZone: timeZone),
            cozy: session.engine.cozyReport(of: save, at: now, timeZone: timeZone), place: visiting ?? "home", alone: isAlone(save),
            nextLevelGifts: save.pet.map { session.engine.levelGifts(session.engine.balance.levelInfo(totalXP: $0.totalXP).level + 1, save) },
            phase: session.engine.dayPhase(at: now, timeZone: timeZone).rawValue,
            eggProgress: save.pet.flatMap { $0.egg == nil ? nil : session.engine.eggProgress($0, at: now) },
            eggRemaining: save.pet?.egg.map { max(0, $0.hatchDueAt.timeIntervalSince(now)) },
            foods: session.engine.availableFoods(in: save).map {
                FoodDTO(id: $0.food.id, category: $0.food.category, owned: $0.owned, price: $0.food.price)
            },
            market: session.engine.marketFoods(in: save).map {
                FoodDTO(id: $0.id, category: $0.category, owned: inventory[$0.id] ?? 0, price: $0.price)
            },
            basicToy: session.engine.catalog.toys.first { $0.basic }?.id,
            toiletGoal: session.engine.balance.toilet.autoUseTraining,
            saveError: session.lastSaveError, clockOffset: clock.currentOffset
        )
    }

    func stageState(drainSignals: Bool = false) -> StageDTO {
        var tint: [String: [Float]] = [:]
        if let roles = director.tint?.roles {
            for (role, color) in roles { tint[role] = color.map { GeneticTint.srgb($0) } }
        }
        var reference: [String: [Float]] = [:]
        for (role, color) in director.referenceTint?.roles ?? [:] { reference[role] = color.map { GeneticTint.srgb($0) } }
        let out = StageDTO(form: director.shownForm, pending: director.pendingForm,
                           missing: director.missingForm, guest: director.companion?.form, guestMissing: director.missingCompanion, clip: director.actor?.clip.rawValue,
                           busy: director.actor?.isBusy ?? false, egg: director.showsEgg,
                           revision: director.appearanceRevision, scale: director.tint?.scale ?? 1, tint: tint, reference: reference,
                           signals: drainSignals ? signals : [],
                           snowman: director.snowman.map { [$0.x, $0.y, $0.z] },
                           messes: director.messes.filter { !$0.hidden }.map {
                               MessDTO(id: $0.mess.id.uuidString, kind: $0.mess.kind.rawValue, stool: $0.mess.stool.rawValue, size: $0.mess.size,
                                       at: $0.mess.at.timeIntervalSince1970 * 1000, place: [$0.at.x, $0.at.y, $0.at.z])
                           },
                           toiletFull: director.toiletFull, urge: director.urge, job: jobState(),
                           guestJob: director.companion?.actor.flatMap { $0.scene.beats.isEmpty ? nil : WebApp.work($0.scene) }, turn: director.turning,
                           pose: director.poses.mine, guestPose: director.poses.other, coming: [director.poses.nextMine, director.poses.nextOther, director.expected?.form])
        if drainSignals { signals.removeAll() }
        return out
    }

    private func activity(_ doing: Doing?) -> Balance.LifeRules.Activity? {
        doing.flatMap { doing in session?.engine.balance.life.activities.first { $0.id == doing.id } }
    }

    private func jobState() -> JobDTO? { director.job.map(WebApp.work) }
    /// Lo que alguien tiene entre manos en su viñeta.
    private static func work(_ job: StageScene) -> JobDTO {
        let clips = job.beats.compactMap { $0.split(separator: ":").first.flatMap { PetClip(rawValue: String($0)) } }
        return JobDTO(id: job.id, clip: (clips.first(where: PetClip.works.contains) ?? clips.first ?? .idle).rawValue, hold: job.hold, set: job.set, what: job.doing?.what, plot: job.doing?.plot,
                      stand: [job.stand.x, job.stand.y, job.stand.z], look: job.look.map { [$0.x, $0.y, $0.z] })
    }

    /// La tienda o la casa donde está quien juega. No se guarda: al volver a abrir se empieza en casa.
    private var visiting: String?
    /// Quien sale en una escena que se está contando.
    private var cast: String?
    /// Dónde se cuenta: en casa o en el jardín. Quien habla se queda ahí hasta que acaba.
    private var castAt = Companion.Place.home

    /// La criatura acompaña a quien juega si estaba en casa y despierta. Si ha salido por su cuenta, está donde haya ido.
    private func isAlone(_ save: GameSave) -> Bool {
        guard let session, save.cozy != nil, let pet = save.pet else { return false }
        let here = visiting ?? "home", at = session.engine.whereabouts(of: save)
        return at == "home" ? here != "home" && pet.sleep.isAsleep : at != here
    }

    /// El plano de la casa que se visita: levantarlo cuesta, así que se hace una vez por viaje.
    private var tripShown: (who: String, from: Date, plan: HomePlan)?

    /// La casa que toca ver.
    private func showHome() {
        guard let session else { return }
        if let place = visiting, let (_, room) = session.engine.room(place, of: session.save) { director.setRoom(room, session.engine.catalog.home); return }
        // De visita se ve la del vecino.
        if let trip = session.save.village?.trip {
            if tripShown?.from != trip.from || tripShown?.who != trip.who { tripShown = (trip.who, trip.from, session.engine.tripPlan(of: session.save)?.plan ?? HomePlan.start()) }
            director.setHome(tripShown!.plan, session.engine.catalog.home)
        } else {
            tripShown = nil
            director.setHome(session.engine.dwelling(of: session.save).plan, session.engine.catalog.home)
        }
    }

    /// Quien recibe: en su tienda, a sus horas; en su casa, si no está atendiendo.
    private func host(_ report: CozyReport?) -> String? {
        guard let place = visiting, let report else { return nil }
        let id = String(place.dropFirst(5))
        if place.hasPrefix("shop.") { return report.shops.first { $0.id == id && $0.open }?.keeper }
        return report.shops.contains { $0.keeper == id && $0.open } ? nil : id
    }

    /// Lo que el navegador necesita para levantar la casa: el plano y dónde queda cada cosa.
    private func houseState() -> J {
        guard let home = director.home else { return .null }
        // En un sitio pintado no hay plano que levantar: hay una lámina, sus medidas y lo que se vende.
        if let place = visiting, let session, let (biome, room) = session.engine.room(place, of: session.save) {
            return .obj(["place": .str(place), "biome": .str(biome), "room": WebApp.json(room), "offers": .obj(Dictionary(uniqueKeysWithValues: (room.wares ?? []).map { (String($0.id), J.str($0.kind)) })),
                         "anchors": anchors(home), "ground": ground()])
        }
        return .obj(["place": .str("home"), "biome": .null, "offers": .obj([:]),
                     "plan": WebApp.json(home.plan), "shell": home.plan.painted.map(shell) ?? .null, "anchors": anchors(home), "ground": ground()])
    }
    /// El suelo y los muros de la lámina, en metros.
    private func shell(_ one: HomeShell) -> J {
        .obj(["scale": .num(one.scale), "snug": .bool(one.snug), "floor": .arr(one.floor.map { .arr([.num($0.x), .num($0.z)]) }), "floors": .arr(one.floors.map { .arr($0.map { .arr([.num($0.x), .num($0.z)]) }) }), "rises": .arr(one.rises.map { .num($0) }), "stories": .arr(one.walls.indices.map { .num(Double(one.story(of: $0))) }), "walls": .arr(one.walls.map { .arr($0.map { .arr([.num($0.x), .num($0.z), .num($0.top)]) }) })])
    }
    private func anchors(_ home: HomeSpace) -> J { .obj(home.anchors.mapValues { .arr([.num($0.x), .num($0.y), .num($0.z)]) }) }
    private func ground() -> J { director.ground.map { .obj(["x0": .num(Double($0.x0)), "z0": .num(Double($0.z0)), "cell": .num(Double($0.cell)), "cols": .num(Double($0.cols)), "free": .str($0.map)]) } ?? .null }

    static func json<T: Encodable>(_ value: T) -> J { (try? JSONDecoder().decode(J.self, from: JSONEncoder().encode(value))) ?? .null }

    private func syncStage(immediate: Bool) {
        guard let session else { return }
        let save = session.save, doing = visiting == nil && cast == nil ? save.pet?.life?.doing : nil
        showHome()
        // De visita, el jardín también es el del vecino.
        let state = save.village, away = state?.trip != nil
        director.setWorks(away ? session.engine.villageReport(of: save, at: session.now, timeZone: timeZone)?.works?.sorted() ?? [] : (save.yard?.works ?? [:]).filter { $0.value > 0 }.keys.sorted() + (save.yard?.snowman != nil && doing?.id != "snowman" ? ["snowman"] : []))
        func form(_ who: String?) -> String? { who.flatMap { id in session.engine.balance.village.neighbours.first { $0.id == id }?.form } }
        var act: Vignette?
        if save.cozy != nil {
            let report = session.engine.cozyReport(of: save, at: session.now, timeZone: timeZone), who = cast ?? host(report)
            func scene(_ who: String, _ place: String) -> Vignette? { session.engine.vignette(of: who, in: place, save, at: session.now, timeZone: timeZone, awake: report?.scenes.contains { $0.who == who && $0.at == visiting } ?? false) }
            director.setCompanion(who, form: form(who), host: visiting != nil, telling: visiting == nil && cast != nil ? castAt : nil, act: visiting.flatMap { place in who.flatMap { scene($0, place.hasPrefix("shop.") ? "shop" : "home") } })
            if visiting != nil { act = scene("yo", "visit") }
        } else {
            let meet = state?.trip ?? state?.guest
            director.setCompanion(meet?.who, form: form(meet?.who), host: away)
        }
        director.sync(pet: save.pet, snapshot: session.engine.snapshot(of: save, at: session.now, timeZone: timeZone),
                      catalog: session.engine.catalog, immediate: immediate, doing: doing, activity: activity(doing), act: act, alone: isAlone(save),
                      waiting: save.cozy.map { $0.intro != .done } ?? false, slot: Int(session.now.timeIntervalSince1970 / 2400))
    }

    /// Lo que hay por el suelo se coloca una vez y la partida recuerda el sitio.
    private func placeMesses() {
        guard let session else { return }
        let save = session.save, signal = session.engine.balance.toilet.signalThreshold
        let need = save.pet.map { $0.hasHatched && !$0.sleep.isAsleep && $0.status == .active ? max(0, 1 - $0.needs.bathroom / signal) : 0 } ?? 0
        for spot in director.setMesses(!session.engine.isOut(save) ? save.home.messes ?? [] : [], toiletFull: save.home.toiletFull == true, urge: Float(need), now: session.now) {
            _ = session.perform(.placeMess(spot.id, x: Double(spot.at.x), z: Double(spot.at.z)))
        }
    }

    private func done(events: [GameEvent] = [], extra: J? = nil, binary: [UInt8] = [], say: DialogueUtterance? = nil) -> WebReply {
        placeMesses()
        if !events.isEmpty { director.handle(events) }
        syncStage(immediate: false)
        return encode(Reply(events: events.map(WebApp.describe), state: state(), stage: stageState(), extra: extra, say: say),
                      binary: binary)
    }

    // MARK: Diálogos

    private func saveAux() {
        let encoder = JSONEncoder()
        if let dialogueState, let data = try? encoder.encode(dialogueState) {
            aux[WebApp.dialogueSlot] = String(decoding: data, as: UTF8.self)
        } else {
            aux[WebApp.dialogueSlot] = nil
        }
        if let data = try? encoder.encode(WorldFile(onboarding: onboarding, profile: profile)) {
            aux[WebApp.worldSlot] = String(decoding: data, as: UTF8.self)
        }
        auxDirty = true
    }

    /// Ajusta el prólogo y el estado de diálogo a la partida real, de forma conservadora.
    private func reconcileNarrative() {
        guard let session else { return }
        // Con la partida ilegible no se toca nada hasta que la persona decida.
        if case .corrupted = session.state { return }
        let save = session.save
        let before = WorldFile(onboarding: onboarding, profile: profile)
        if let profile, profile.gameID != save.gameID.uuidString || profile.petID != save.pet?.id.uuidString { self.profile = nil }
        if let pet = save.pet {
            if onboarding.step == .creationPending, let world = dialogue?.world, let biome = onboarding.biomeID,
               onboarding.apply(.eggCreated(petID: pet.id.uuidString), world: world) {
                profile = WorldProfile(gameID: save.gameID.uuidString, petID: pet.id.uuidString, biomeID: biome)
            }
            if dialogueState?.petID != pet.id.uuidString { dialogueState = DialogueState(petID: pet.id.uuidString) }
        } else {
            if onboarding.step == .creationPending, let world = dialogue?.world { _ = onboarding.apply(.cancelCreation, world: world) }
            if onboarding.step == .complete { onboarding = NarrativeOnboarding() }
            dialogueState = nil
        }
        if before.onboarding != onboarding || before.profile != profile { saveAux() }
        // Las partidas de antes del tiempo no guardaban dónde viven.
        if save.biome == nil, save.pet != nil, let biome = profile?.biomeID { _ = session.perform(.settleIn(biome: biome)) }
    }

    private func dialogueContext() -> DialogueContext? {
        guard let session else { return nil }
        let biome = profile?.biomeID
        // Solo se habla del tiempo que de verdad se ve en pantalla.
        let sky = session.engine.skyReport(of: session.save, at: session.now, timeZone: timeZone)
        let world = sky.map { Set(["weather:" + $0.kind.rawValue, "season:" + $0.season.rawValue]) } ?? []
        return DialogueBridge.context(session: session, offset: tzOffset, enabledActions: enabledActions, foodNames: foodNames, worldFacts: world,
                                      activeBiomeID: biome.flatMap { renderedBiomes.contains($0) ? $0 : nil })
    }

    /// Pide una intervención al motor de diálogo. Si la hay, su estado queda guardado: el navegador la muestra siempre.
    private func speak(_ request: DialogueRequest, _ context: DialogueContext?) -> DialogueUtterance? {
        guard let dialogue, let context, let state = dialogueState, state.petID == context.petID,
              let proposal = dialogue.propose(request, context: context, state: state) else { return nil }
        dialogueState = proposal.nextState
        saveAux()
        director.gesture(proposal.utterance.animation)
        return proposal.utterance
    }

    /// Como mucho una reacción por acción, la de mayor prioridad que el motor acepte.
    private func react(to events: [GameEvent], actionID: UUID) -> DialogueUtterance? {
        guard !events.isEmpty, let context = dialogueContext() else { return nil }
        for reaction in DialogueBridge.reactions(events, actionID: actionID, context: context) {
            if let utterance = speak(reaction.request, reaction.context) { return utterance }
        }
        return nil
    }

    private func perform(_ command: GameCommand) -> WebReply {
        guard let session else { return failure("notBooted") }
        let id = UUID()
        switch session.perform(command, id: id) {
        case let .success(events):
            reconcileNarrative()
            return done(events: events, say: react(to: events, actionID: id))
        case let .failure(error):
            let (code, values) = WebApp.describe(error)
            return failure(code, values)
        }
    }

    // MARK: Entrada

    /// Atiende una petición del navegador. `binary` lleva los bytes de un GLB cuando hace falta.
    public func call(_ request: Data, binary: [UInt8] = []) -> WebReply {
        guard let root = try? JSONDecoder().decode(J.self, from: request), let op = root["op"].string else {
            return failure("badRequest")
        }
        let args = root["args"]
        if let tz = args["tz"].int { tzOffset = tz }
        if op == "boot" { return boot(args) }
        guard let session else { return failure("notBooted") }
        switch op {
        case "state":
            return done()
        case "tick":
            // Tic periódico con la pantalla visible: lo que ocurra ahora mismo sí merece una reacción.
            let events = session.refresh(present: true)
            reconcileNarrative()
            return done(events: events, say: react(to: events, actionID: UUID()))
        case "resume":
            // Al abrir o volver: se concilia el tiempo, se registra la presencia y, como mucho, un saludo.
            let previous = session.save.lastInteractionAt
            var events = session.refresh()
            // Lo primero que se ve al volver es la escena que esperaba, si había una.
            if case let .success(arrival) = session.perform(.checkIn) {
                events = arrival.filter { if case .scene = $0 { return true }; return false } + events
            }
            reconcileNarrative()
            var say: DialogueUtterance?
            if let context = dialogueContext() {
                if let back = DialogueBridge.returnReaction(previousInteraction: previous, resumeID: UUID(), context: context) {
                    say = speak(back.request, back.context)
                }
                if say == nil { say = speak(.greeting, context) }
            }
            return done(events: events, say: say)
        case "talk":
            let request: DialogueRequest
            switch args["kind"].string {
            case "tap": request = .tap
            case "spontaneous": request = .spontaneous
            case "greeting": request = .greeting
            case "choice":
                guard let id = args["id"].string else { return failure("badRequest") }
                request = .choice(id)
            default: return failure("badRequest")
            }
            return encode(Reply(stage: stageState(), say: speak(request, dialogueContext())))
        case "onboarding":
            guard let world = dialogue?.world else { return failure("noNarrative") }
            guard session.save.pet == nil else { return failure("petAlreadyExists") }
            let action: OnboardingAction
            switch args["action"].string {
            case "next": action = .next
            case "back": action = .back
            case "selectBiome": action = .selectBiome(args["id"].string ?? "")
            case "selectLineage": action = .selectLineage(args["id"].string ?? "")
            case "names": action = .names(pet: args["pet"].string ?? "", caretaker: args["caretaker"].string ?? "")
            default: return failure("badRequest")
            }
            guard onboarding.apply(action, world: world) else { return failure("onboardingRejected") }
            saveAux()
            return done()
        case "onboardingCreate":
            // La elección queda pendiente, se crea el huevo de verdad y solo entonces se da por completada.
            guard let world = dialogue?.world, onboarding.step == .review, let lineage = onboarding.lineageID.flatMap(Lineage.init(rawValue:)),
                  let mode = args["careMode"].string.flatMap(CareMode.init(rawValue:)),
                  onboarding.apply(.confirm, world: world) else { return failure("onboardingRejected") }
            let id = UUID()
            let command = GameCommand.createEgg(
                lineage: lineage, name: onboarding.petName, pronouns: args["pronouns"].string ?? "",
                caretakerName: onboarding.caretakerName, careMode: mode,
                bedtimeMinutes: args["bedtimeMinutes"].int ?? 22 * 60, wakeMinutes: args["wakeMinutes"].int ?? 7 * 60 + 30, biome: onboarding.biomeID ?? "")
            switch session.perform(command, id: id) {
            case let .success(events):
                reconcileNarrative()
                syncStage(immediate: true)
                return done(events: events, say: react(to: events, actionID: id))
            case let .failure(error):
                _ = onboarding.apply(.cancelCreation, world: world)
                saveAux()
                let (code, values) = WebApp.describe(error)
                return failure(code, values)
            }
        case "persist":
            session.persist()
            return done()
        case "cmd":
            guard let command = WebApp.command(from: args) else { return failure("unknownCommand", [args["name"].string ?? ""]) }
            return perform(command)
        case "timeTravel":
            guard debug, let seconds = args["seconds"].double, seconds.isFinite, seconds > 0 else { return failure("debugOnly") }
            clock.advance(by: seconds)
            return done(events: args["grow"].bool == false ? session.refresh() : session.refreshGrowing())
        case "rehearse":
            guard debug else { return failure("debugOnly") }
            var scene = Rehearsal()
            scene.activity = args["activity"].string; scene.place = args["place"].string; scene.what = args["what"].string
            scene.plot = args["plot"].double.map { Int($0) }
            scene.well = args["well"].bool ?? false
            scene.minutes = args["minutes"].double ?? 10
            if case let .obj(works) = args["works"] { for (id, value) in works { scene.works[id] = Int(value.double ?? 0) } }
            if case let .arr(crops) = args["crops"] { scene.crops = crops.map { ($0["crop"].string ?? "", $0["grown"].double ?? 0) } }
            if case let .arr(list) = args["artworks"] { scene.artworks = list.compactMap(\.string) }
            session.rehearse(scene)
            return done()
        case "startOver":
            visiting = nil; cast = nil
            do { try session.startOver() } catch { return failure("startOverFailed", ["\(error)"]) }
            // El diálogo y el mundo de la partida anterior se apartan con ella; nunca se reutilizan para otra criatura.
            aux["archivo." + WebApp.dialogueSlot] = aux[WebApp.dialogueSlot]
            aux["archivo." + WebApp.worldSlot] = aux[WebApp.worldSlot]
            dialogueState = nil
            profile = nil
            onboarding = NarrativeOnboarding()
            saveAux()
            syncStage(immediate: true)
            return done()
        case "export":
            guard let data = try? session.exportBackup(),
                  let bundle = try? JSONEncoder().encode(BackupFile(partida: String(decoding: data, as: UTF8.self),
                                                                    dialogo: aux[WebApp.dialogueSlot], mundo: aux[WebApp.worldSlot]))
            else { return failure("exportFailed") }
            return done(extra: .obj(["text": .str(String(decoding: bundle, as: UTF8.self))]))
        case "import":
            visiting = nil; cast = nil
            guard let text = args["text"].string else { return failure("importFailed") }
            // Admite la copia completa (partida + diálogo + mundo) y también una partida suelta.
            let bundle = try? JSONDecoder().decode(BackupFile.self, from: Data(text.utf8))
            do { try session.importBackup(Data((bundle?.partida ?? text).utf8)) } catch { return failure("importFailed", ["\(error)"]) }
            aux[WebApp.dialogueSlot] = bundle?.dialogo
            aux[WebApp.worldSlot] = bundle?.mundo
            loadNarrative()
            reconcileNarrative()
            saveAux()
            syncStage(immediate: true)
            return done()
        case "world":
            do {
                let model = try Model3D.load(glb: Data(binary), geometry: false)
                director.setWorld(model)
                showHome()
                guard director.layout != nil else { return failure("badModel", ["faltan anclas"]) }
            } catch { return failure("badModel", ["\(error)"]) }
            syncStage(immediate: director.shownForm == nil)
            return done()
        case "ground":
            guard let x0 = args["x0"].double, let z0 = args["z0"].double, let cell = args["cell"].double,
                  let cols = args["cols"].double, let free = args["free"].string, cols >= 2,
                  let grid = NavGrid(x0: Float(x0), z0: Float(z0), cell: Float(cell), cols: Int(cols), rows: free.utf8.count / Int(cols),
                                     free: free.utf8.map { $0 == UInt8(ascii: "1") }) else { return failure("badRequest") }
            director.setGround(grid)
            return done()
        case "go":
            // Ir a una tienda o a casa de alguien, y volver.
            let place = args["place"].string ?? "home", inside = place.hasPrefix("shop.") || place.hasPrefix("home.")
            guard case let .success(events) = session.perform(.cozy(.enter(place))) else { return failure("notNeeded") }
            visiting = inside ? place : nil
            cast = nil
            syncStage(immediate: true)
            return encode(Reply(events: events.map(WebApp.describe), state: state(), stage: stageState(), extra: houseState()))
        case "cast":
            // Quien aparece mientras se cuenta una escena en casa o en el jardín.
            cast = args["who"].string; castAt = args["at"].string.flatMap(Companion.Place.init(rawValue:)) ?? .home
            syncStage(immediate: false)
            return encode(Reply(state: state(), stage: stageState()))
        case "arrive":
            // Se elige casa y llega la criatura: el resto de la llegada pasa ya dentro del juego.
            guard session.save.pet == nil, let lineage = args["lineage"].string.flatMap(Lineage.init(rawValue:)), let biome = args["biome"].string else { return failure("badRequest") }
            switch session.perform(.createEgg(lineage: lineage, name: args["name"].string ?? "", pronouns: "", caretakerName: "", careMode: .serene, bedtimeMinutes: args["bedtimeMinutes"].int ?? 22 * 60,
                                              wakeMinutes: args["wakeMinutes"].int ?? 7 * 60 + 30, biome: biome)) {
            case .success:
                _ = session.refresh()
                if let pet = session.save.pet { profile = WorldProfile(gameID: session.save.gameID.uuidString, petID: pet.id.uuidString, biomeID: biome) }
                reconcileNarrative()
                saveAux()
                syncStage(immediate: true)
                return done()
            case let .failure(error):
                let (code, values) = WebApp.describe(error)
                return failure(code, values)
            }
        case "turn":
            // Se ha pasado la hoja: cada cual aparece en su viñeta nueva.
            syncStage(immediate: false)
            director.turn()
            return encode(Reply(state: state(), stage: stageState()))
        case "house":
            showHome()
            return encode(Reply(extra: houseState()))
        case "premiere":
            // Antes de que haya partida: la casa con la que se empezaría en un bioma, para enseñarla en la presentación.
            guard session.save.pet == nil, let biome = args["biome"].string else { return failure("badRequest") }
            director.setHome(session.engine.cozy == nil ? HomePlan.start(in: biome, session.engine.catalog.home) : session.engine.bareDwelling(biome).plan, session.engine.catalog.home)
            return encode(Reply(extra: houseState()))
        case "homeCheck":
            // El editor pregunta a cada movimiento: qué falla, cuánto cuesta y cómo queda la casa.
            guard let data = try? JSONEncoder().encode(args["plan"]), let plan = try? JSONDecoder().decode(HomePlan.self, from: data) else { return failure("badRequest") }
            let (problems, cost) = session.engine.review(plan, for: session.save)
            let worth = problems.first?.code == .broken ? nil : plan.worth(session.engine.catalog.home, session.engine.balance.home)
            return encode(Reply(extra: .obj(["problems": WebApp.json(problems), "cost": .num(Double(cost)), "worth": worth.map { WebApp.json($0) } ?? .null])))
        case "homeSpot":
            guard let data = try? JSONEncoder().encode(args["plan"]), let plan = try? JSONDecoder().decode(HomePlan.self, from: data),
                  let kind = args["kind"].string, let x = args["x"].double, let z = args["z"].double else { return failure("badRequest") }
            return encode(Reply(extra: plan.spot(for: kind, nearX: x, z: z, session.engine.catalog.home, level: args["level"].double.map { Int($0) }, turn: args["turn"].double.map { Int($0) }).map { WebApp.json($0) } ?? .null))
        case "homeLean":
            guard let data = try? JSONEncoder().encode(args["plan"]), let plan = try? JSONDecoder().decode(HomePlan.self, from: data),
                  let id = args["id"].double, let item = plan.item(Int(id)), let info = session.engine.catalog.home.item(item.kind) else { return failure("badRequest") }
            struct Lean: Encodable { var item: HomeItem, backs: [Int] }
            let next = plan.leaned(item, info, own: args["own"].bool ?? false)
            return encode(Reply(extra: WebApp.json(Lean(item: next, backs: plan.backs(next, info)))))
        case "companion":
            guard let form = args["form"].string else { return failure("badRequest") }
            do { director.addCompanion(try Model3D.load(glb: Data(binary), geometry: false), formID: form, radius: Float(args["radius"].double ?? 0.35)) } catch { return failure("badModel", ["\(error)"]) }
            return done()
        case "creature":
            guard let form = args["form"].string else { return failure("badRequest") }
            do {
                let model = try Model3D.load(glb: Data(binary), geometry: false)
                // Contrato mínimo de animación: sin estos clips la criatura no puede representarse.
                let missing = PetClip.required.map(\.rawValue).filter { model.clips[$0] == nil }
                guard missing.isEmpty else { return failure("badModel", ["faltan clips: " + missing.joined(separator: ", ")]) }
                if let radius = args["radius"].double { director.setRadius(Float(radius), formID: form) }
                director.addCreature(model, formID: form)
            } catch { return failure("badModel", ["\(error)"]) }
            syncStage(immediate: args["immediate"].bool ?? false)
            return done()
        case "sync":
            syncStage(immediate: args["immediate"].bool ?? false)
            return done()
        case "poll":
            return encode(Reply(stage: stageState(drainSignals: true)))
        case "gameStart":
            var generator = SystemRandomNumberGenerator()
            let seed = args["seed"].double.map { UInt64(max(1, $0)) } ?? generator.next()
            guard let started = session.engine.startMiniGame(args["id"].string ?? RainGame.gameID, seed: seed, in: session.save, at: session.now, timeZone: timeZone, pick: args["pick"].string) else { return failure("badRequest") }
            game = started
            return encode(Reply(extra: gameState()))
        case "gameStep":
            let dt = min(0.1, max(0, args["dt"].double ?? 0))
            if var rain = game as? RainGame {
                if let bowl = args["bowl"].double { rain.moveBowl(to: bowl) }
                let events = rain.step(dt)
                game = rain
                return encode(Reply(extra: rainState(rain, events: events)))
            }
            if var memory = game as? MemoryGame {
                let events = memory.step(dt)
                game = memory
                return encode(Reply(extra: memoryState(memory, events: events)))
            }
            if var garden = game as? GardenGame {
                let events = garden.step(dt)
                game = garden
                return encode(Reply(extra: gardenState(garden, events: events)))
            }
            if var pulse = game as? PulseGame {
                let events = pulse.step(dt)
                game = pulse
                return encode(Reply(extra: pulseState(pulse, events: events)))
            }
            return stepActive(dt, args).map { encode(Reply(extra: $0)) } ?? failure("noGame")
        case "gameDo":
            return touchActive(args).map { encode(Reply(extra: $0)) } ?? failure("noGame")
        case "careStart":
            guard let kind = args["kind"].string.flatMap(HandCare.Kind.init(rawValue:)) else { return failure("badRequest") }
            var generator = SystemRandomNumberGenerator()
            guard let started = session.engine.startHandCare(kind, seed: args["seed"].double.map { UInt64(max(1, $0)) } ?? generator.next(), in: session.save, at: session.now) else { return failure("notNeeded") }
            care = started
            return done(extra: careState([]))
        case "careDo":
            return touchCare(args).map { encode(Reply(extra: $0)) } ?? failure("noGame")
        case "careEnd":
            // Acabado, vale por hecho a mano; a medias, sigue ella sola con el cuidado de siempre.
            guard let current = care else { return failure("noGame") }
            care = nil
            let reply = perform(current.phase == .done ? .handCare(current.kind) : current.kind == .bath ? .bath(quality: 1) : .brushTeeth)
            return reply
        case "gameTouch":
            guard var garden = game as? GardenGame else { return failure("noGame") }
            let cell = args["cell"].double.flatMap { Int(exactly: $0) } ?? -1
            var events: [GardenGame.Event] = []
            switch args["kind"].string {
            case "begin": events = garden.begin(cell)
            case "extend": events = garden.extend(cell)
            case "pick": events = garden.pick(cell)
            case "release": events = garden.release()
            case "cancel": garden.cancel()
            default: return failure("badRequest")
            }
            game = garden
            return encode(Reply(extra: gardenState(garden, events: events)))
        case "gameTap":
            if var pulse = game as? PulseGame {
                let events = pulse.tap(args["lane"].double.flatMap { Int(exactly: $0) } ?? -1)
                game = pulse
                return encode(Reply(extra: pulseState(pulse, events: events)))
            }
            guard var memory = game as? MemoryGame else { return failure("noGame") }
            let events = memory.tap(args["card"].double.flatMap { Int(exactly: $0) } ?? -1)
            game = memory
            return encode(Reply(extra: memoryState(memory, events: events)))
        case "gameReport":
            guard let current = game, current.isFinished else { return failure("noGame") }
            game = nil
            return perform(.completeMiniGame(gameID: type(of: current).gameID, score: current.score, durationSeconds: current.elapsed, haul: WebApp.haul(current)))
        default:
            return failure("unknownOp", [op])
        }
    }

    private func boot(_ args: J) -> WebReply {
        guard let balanceText = args["balance"].string, let catalogText = args["catalog"].string,
              let formsText = args["forms"].string, let homeText = args["home"].string else { return failure("badRequest") }
        do {
            let balance = try JSONDecoder().decode(Balance.self, from: Data(balanceText.utf8))
            let catalog = try Catalog.load(forms: Data(formsText.utf8), content: Data(catalogText.utf8), home: Data(homeText.utf8))
            let problems = balance.validate() + catalog.validate() + balance.village.validate(catalog) + balance.finds.validate(catalog, balance.life) + balance.outings.validate(catalog, balance.life)
            guard problems.isEmpty else { return failure("badContent", problems) }
            debug = args["debug"].bool ?? false
            var slots: [String: Data] = [:]
            aux = [:]
            for (name, value) in args["saves"].object ?? [:] {
                guard let text = value.string else { continue }
                if name.hasSuffix(WebApp.dialogueSlot) || name.hasSuffix(WebApp.worldSlot) { aux[name] = text } else { slots[name] = Data(text.utf8) }
            }
            auxDirty = false
            foodNames = [:]
            for (id, name) in args["foodNames"].object ?? [:] { foodNames[id] = name.string }
            enabledActions = Set((args["actions"].array ?? []).compactMap(\.string))
            renderedBiomes = Set((args["renderedBiomes"].array ?? []).compactMap(\.string))
            dialogue = nil
            if let catalogText = args["dialogue"].string, let worldsText = args["worlds"].string,
               let world = try? NarrativeWorld(data: Data(worldsText.utf8)) {
                dialogue = try? DialogueEngine(catalog: Data(catalogText.utf8), world: world)
            }
            store = SaveMemoryStore(slots: slots)
            persistedRevision = 0
            clock = OffsetClock(offset: debug ? (args["clockOffset"].double ?? 0) : 0)
            // Sin las reglas nuevas el motor se comporta como la versión anterior.
            let rules = try args["cozy"].string.map { try JSONDecoder().decode(CozyRules.self, from: Data($0.utf8)) }
            let book = try args["story"].string.map { try JSONDecoder().decode(StoryBook.self, from: Data($0.utf8)) } ?? StoryBook()
            let rooms = try args["rooms"].string.map { try JSONDecoder().decode([String: PaintedRoom].self, from: Data($0.utf8)) } ?? [:]
            if let faults = rules?.validate(balance, catalog, book), !faults.isEmpty { return failure("badContent", faults) }
            let engine = GameEngine(balance: balance, catalog: catalog, allowsDebugCommands: debug, cozy: rules, book: book, rooms: rooms)
            visiting = nil; cast = nil
            let created = GameSession(engine: engine, store: store, clock: clock, seed: args["seed"].double.map { UInt64(max(1, $0)) },
                                      timeZone: { [unowned self] in self.timeZone })
            session = created
            director = StageDirector()
            let events = created.refresh()
            created.persist()
            loadNarrative()
            reconcileNarrative()
            return encode(Reply(events: events.map(WebApp.describe), state: state(), stage: stageState(),
                                extra: .obj(["clips": .arr(WebApp.clipNames.map { .str($0) }),
                                             "narrative": .bool(dialogue != nil)])))
        } catch {
            return failure("badContent", ["\(error)"])
        }
    }

    private func loadNarrative() {
        onboarding = NarrativeOnboarding()
        profile = nil
        dialogueState = nil
        if let text = aux[WebApp.worldSlot], let file = try? JSONDecoder().decode(WorldFile.self, from: Data(text.utf8)) {
            onboarding = file.onboarding
            profile = file.profile
        }
        if let text = aux[WebApp.dialogueSlot] {
            dialogueState = try? JSONDecoder().decode(DialogueState.self, from: Data(text.utf8))
        }
    }

    // MARK: Fotograma

    /// Clips que puede pedir la escena, en el orden de `PetClip.allCases`: el fotograma lleva su índice.
    public static let clipNames = PetClip.allCases.map(\.rawValue)

    /// Avanza la escena y deja en `frame` dónde está la criatura y qué clip suena, con su tiempo exacto.
    /// El navegador dibuja el mismo GLB con su lector glTF y se limita a seguir estos valores.
    public func advance(_ dt: Float) {
        let step = dt.isFinite ? min(0.05, max(0, dt)) : 0
        let fired = director.update(step)
        if !fired.isEmpty {
            signals.append(contentsOf: fired)
            signalCount += fired.count
        }
        frame[0] = Float(director.appearanceRevision)
        if let actor = director.actor, !actor.scene.absent {
            frame[1] = 1
            frame[2] = actor.position.x; frame[3] = actor.position.y; frame[4] = actor.position.z
            frame[5] = actor.yaw
            frame[6] = director.tint?.scale ?? 1
            frame[7] = Float(actor.player.clipName.flatMap { WebApp.clipNames.firstIndex(of: $0) } ?? -1)
            frame[8] = actor.player.time
            frame[15] = actor.player.loops ? 1 : 0
            frame[10] = Float(actor.player.overlayName.flatMap { WebApp.clipNames.firstIndex(of: $0) } ?? -1)
            frame[11] = actor.player.overlayTime
        } else {
            frame[1] = 0
            frame[7] = -1
            frame[10] = -1
        }
        frame[9] = director.worldPlayer?.time ?? 0
        frame[12] = Float(signalCount)
        frame[13] = director.actor?.isBusy == true ? 1 : 0
        frame[14] = director.missingForm == nil ? 0 : 1
        let focus = director.cameraFocus
        frame[19] = director.actor?.working == true ? 1 : 0
        // La visita, o quien recibe en su casa.
        if let other = director.companion?.actor {
            frame[20] = 1
            frame[21] = other.position.x; frame[22] = other.position.y; frame[23] = other.position.z; frame[24] = other.yaw
            frame[25] = Float(other.player.clipName.flatMap { WebApp.clipNames.firstIndex(of: $0) } ?? -1)
            frame[26] = other.player.time
            frame[27] = other.player.loops ? 1 : 0
            frame[28] = Float(other.player.overlayName.flatMap { WebApp.clipNames.firstIndex(of: $0) } ?? -1)
            frame[29] = other.player.overlayTime
        } else { frame[20] = 0; frame[25] = -1; frame[28] = -1 }
        frame[16] = focus.x; frame[17] = focus.y; frame[18] = focus.z
    }

    // MARK: Minijuego

    private func gameState() -> J {
        if let rain = game as? RainGame { return rainState(rain, events: []) }
        if let memory = game as? MemoryGame { return memoryState(memory, events: []) }
        if let garden = game as? GardenGame { return gardenState(garden, events: []) }
        if let pulse = game as? PulseGame { return pulseState(pulse, events: []) }
        return activeState([]) ?? .null
    }

    private func pulseState(_ game: PulseGame, events: [PulseGame.Event]) -> J {
        let out: [J] = events.map { event in
            switch event {
            case let .beat(strong): return .obj(["t": .str("beat"), "strong": .bool(strong)])
            case let .hit(lane, grade, points): return .obj(["t": .str("hit"), "lane": .num(Double(lane)), "grade": .str(grade.rawValue), "points": .num(Double(points))])
            case let .comboBonus(combo): return .obj(["t": .str("combo"), "combo": .num(Double(combo))])
            case let .missed(lane): return .obj(["t": .str("missed"), "lane": .num(Double(lane))])
            case let .stray(lane): return .obj(["t": .str("stray"), "lane": .num(Double(lane))])
            case let .levelStarted(level): return .obj(["t": .str("level"), "level": .num(Double(level + 1))])
            case .finished: return .obj(["t": .str("finished")])
            }
        }
        // Cada anillo: identificador, farol y cuánto le falta para tocar la luz (1 al aparecer, 0 en su momento).
        return .obj([
            "rings": .arr(game.visible.map { .arr([.num(Double($0.id)), .num(Double($0.lane)), .num(($0.time - game.elapsed) / $0.lead)]) }),
            "lanes": .num(Double(PulseGame.lanes)), "level": .num(Double(game.level + 1)), "levels": .num(Double(game.levelCount)), "combo": .num(Double(game.combo)),
            "score": .num(Double(game.score)), "remaining": .num(game.remaining), "finished": .bool(game.isFinished), "events": .arr(out),
        ])
    }

    private func gardenState(_ game: GardenGame, events: [GardenGame.Event]) -> J {
        let out: [J] = events.map { event in
            switch event {
            case let .linked(count): return .obj(["t": .str("linked"), "count": .num(Double(count))])
            case let .harvested(count, points): return .obj(["t": .str("harvested"), "count": .num(Double(count)), "points": .num(Double(points))])
            case .seedGrown: return .obj(["t": .str("seedGrown")])
            case .orderDone: return .obj(["t": .str("orderDone")])
            case .shuffled: return .obj(["t": .str("shuffled")])
            case let .finished(won): return .obj(["t": .str("finished"), "won": .bool(won)])
            }
        }
        return .obj([
            "cells": .arr(game.cells.map { .arr([.num(Double($0.id)), .str($0.plant.rawValue)]) }), "path": .arr(game.path.map { .num(Double($0)) }),
            "columns": .num(Double(GardenGame.columns)), "rows": .num(Double(GardenGame.rows)), "minChain": .num(Double(GardenGame.minChain)),
            "orders": .arr(game.orders.map { .obj(["plant": .str($0.plant.rawValue), "target": .num(Double($0.target)), "left": .num(Double($0.left))]) }),
            "moves": .num(Double(game.moves)), "score": .num(Double(game.score)), "won": .bool(game.won), "finished": .bool(game.isFinished), "events": .arr(out),
        ])
    }

    private func memoryState(_ game: MemoryGame, events: [MemoryGame.Event]) -> J {
        let out: [J] = events.map { event in
            switch event {
            case .flipped: return .obj(["t": .str("flipped")])
            case .missed: return .obj(["t": .str("missed")])
            case let .matched(points): return .obj(["t": .str("matched"), "points": .num(Double(points))])
            case .levelCleared: return .obj(["t": .str("cleared")])
            case let .levelStarted(level): return .obj(["t": .str("level"), "level": .num(Double(level))])
            case .finished: return .obj(["t": .str("finished")])
            }
        }
        // Lo tapado no sale del motor.
        return .obj([
            "cards": .arr(game.cards.map { .obj(["symbol": $0.isUp ? .str($0.symbol.rawValue) : .null, "matched": .bool($0.isMatched)]) }),
            "level": .num(Double(game.level + 1)), "levels": .num(Double(MemoryGame.pairsPerLevel.count)), "phase": .str(game.phase.rawValue),
            "score": .num(Double(game.score)), "remaining": .num(game.remaining), "finished": .bool(game.isFinished), "events": .arr(out),
        ])
    }

    private func rainState(_ game: RainGame, events: [RainGame.Event]) -> J {
        let kinds: [RainGame.DropKind: Double] = [.clean: 0, .golden: 1, .mud: 2]
        var out: [J] = []
        for event in events {
            switch event {
            case let .caught(kind, points, _): out.append(.obj(["t": .str("caught"), "kind": .str(kind.rawValue), "points": .num(Double(points))]))
            case let .missed(kind, _): out.append(.obj(["t": .str("missed"), "kind": .str(kind.rawValue)]))
            case let .comboBonus(bonus): out.append(.obj(["t": .str("combo"), "points": .num(Double(bonus))]))
            case .finished: out.append(.obj(["t": .str("finished")]))
            }
        }
        return .obj([
            "drops": .arr(game.drops.map { .arr([.num($0.x), .num($0.y), .num(kinds[$0.kind] ?? 0)]) }),
            "score": .num(Double(game.score)), "combo": .num(Double(game.combo)), "remaining": .num(game.remaining),
            "bowl": .num(game.bowlX), "bowlY": .num(RainGame.bowlY), "bowlHalf": .num(game.bowlHalf),
            "finished": .bool(game.isFinished), "events": .arr(out),
        ])
    }

    // MARK: Conversión

    static func plain(_ value: Any) -> J {
        switch value {
        case let v as Bool: return .bool(v)
        case let v as Int: return .num(Double(v))
        case let v as Double: return .num(v)
        case let v as String: return .str(v)
        case let v as Reward: return .obj(["kind": .str(v.kind.rawValue), "what": .str(v.what), "amount": .num(Double(v.amount))])
        case let v as Reward?: return v.map { plain($0) } ?? .null
        case let v as String?: return v.map { .str($0) } ?? .null
        default: return .str("\(value)")
        }
    }

    /// Nombre del caso y sus valores asociados, tal como los declara el enum.
    static func fields(of value: Any) -> (String, [(String, Any)]) {
        let mirror = Mirror(reflecting: value)
        guard let child = mirror.children.first else { return ("\(value)", []) }
        let inner = Mirror(reflecting: child.value)
        if inner.displayStyle == .tuple {
            return (child.label ?? "", inner.children.enumerated().map { index, item in
                (item.label.map { $0.hasPrefix(".") ? "v\(index)" : $0 } ?? "v\(index)", item.value)
            })
        }
        return (child.label ?? "", [("v0", child.value)])
    }

    static func describe(_ event: GameEvent) -> J {
        if case let .cozy(what, data) = event { return .obj(data.mapValues { .str($0) }.merging(["t": .str("cozy"), "what": .str(what)]) { $1 }) }
        let (name, values) = fields(of: event)
        var out: [String: J] = ["t": .str(name)]
        for (label, value) in values { out[label] = plain(value) }
        return .obj(out)
    }

    static func describe(_ error: GameError) -> (String, [String]) {
        let (name, values) = fields(of: error)
        return (name, values.map { "\($0.1)" })
    }

    static func cozy(from a: J) -> CozyCommand? {
        let id = a["id"].string ?? ""
        switch a["do"].string {
        case "intro": return CozyState.Intro(rawValue: id).map { .intro($0) }
        case "harvest": return .harvest
        case "plant": return .plant(id)
        case "unlockCrop": return .unlockCrop(id)
        case "buyPlot": return .buyPlot
        case "buyBasket": return .buyBasket
        case "pick": return a["n"].int.map { .pick($0) }
        case "buy": return .buy(shop: id, piece: a["piece"].string ?? "")
        case "order": return .order(shop: id, piece: a["piece"].string ?? "")
        case "work": return .work(id)
        case "putOut": return a["n"].int.map { .putOut(spot: $0, piece: a["piece"].string) }
        case "story": return .story(id)
        case "chat": return .chat(id)
        case "claimErrand": return .claimErrand
        case "dropErrand": return .dropErrand
        case "stamp": return .stamp
        case "like": return .like(id)
        case "debugStory": return .debugStory(id)
        case "debugAway": return .debugAway(id, minutes: a["minutes"].double ?? 60)
        case "debugShop": return .debugShop(id)
        default: return nil
        }
    }

    static func command(from a: J) -> GameCommand? {
        func s(_ key: String) -> String? { a[key].string }
        func i(_ key: String) -> Int? { a[key].int }
        func d(_ key: String) -> Double? { a[key].double }
        func uuid(_ key: String) -> UUID? { s(key).flatMap(UUID.init(uuidString:)) }
        switch s("name") {
        case "cozy": return cozy(from: a).map { .cozy($0) }
        case "createEgg":
            guard let lineage = s("lineage").flatMap(Lineage.init(rawValue:)), let name = s("petName"),
                  let mode = s("careMode").flatMap(CareMode.init(rawValue:)) else { return nil }
            return .createEgg(lineage: lineage, name: name, pronouns: s("pronouns") ?? "", caretakerName: s("caretakerName") ?? "",
                              careMode: mode, bedtimeMinutes: i("bedtimeMinutes") ?? 22 * 60, wakeMinutes: i("wakeMinutes") ?? 7 * 60 + 30)
        case "warmEgg": return .warmEgg
        case "renamePet": return s("petName").map { .renamePet($0) }
        case "feed": return s("foodID").map { .feed(foodID: $0) }
        case "giveWater": return .giveWater
        case "caress": return .caress
        case "playWithToy": return s("toyID").map { .playWithToy(toyID: $0) }
        case "bath": return .bath(quality: d("quality") ?? 1)
        case "useToilet": return .useToilet
        case "cleanRoom": return s("room").flatMap(RoomID.init(rawValue:)).map { .cleanRoom($0) }
        case "cleanMess": return uuid("id").map { .cleanMess($0) }
        case "flushToilet": return .flushToilet
        case "startSleep": return .startSleep
        case "wake": return .wake
        case "setLamp": return a["on"].bool.map { .setLamp(on: $0) }
        case "moveToRoom": return s("room").flatMap(RoomID.init(rawValue:)).map { .moveToRoom($0) }
        case "buy": return s("itemID").map { .buy(itemID: $0, quantity: i("quantity") ?? 1) }
        case "setCareMode": return s("careMode").flatMap(CareMode.init(rawValue:)).map { .setCareMode($0) }
        case "setSleepSchedule":
            guard let bed = i("bedtimeMinutes"), let wake = i("wakeMinutes") else { return nil }
            return .setSleepSchedule(bedtimeMinutes: bed, wakeMinutes: wake)
        case "updateSettings":
            guard let data = try? JSONEncoder().encode(a["settings"]),
                  let settings = try? JSONDecoder().decode(PlayerSettings.self, from: data) else { return nil }
            return .updateSettings(settings)
        case "startPause": return .startPause(hours: d("hours"))
        case "endPause": return .endPause
        case "leaveShelter": return .leaveShelter
        case "acknowledgeMoment": return uuid("id").map { .acknowledgeMoment($0) }
        case "dismissAwayReport": return .dismissAwayReport
        case "setJournalFavorite":
            guard let id = uuid("id"), let favorite = a["favorite"].bool else { return nil }
            return .setJournalFavorite(entryID: id, favorite: favorite)
        case "setJournalNote":
            guard let id = uuid("id"), let note = s("note") else { return nil }
            return .setJournalNote(entryID: id, note: note)
        case "markTutorial": return s("id").map { .markTutorial($0) }
        case "examine": return s("tool").map { .examine(tool: $0) }
        case "treat": return s("remedy").map { .treat(remedy: $0) }
        case "brushTeeth": return .brushTeeth
        case "clinicCare": return .clinicCare
        case "intensiveCare": return .intensiveCare
        case "sayGoodbye": return .sayGoodbye
        case "claimQuest": return s("id").map { .claimQuest($0) }
        case "tend":
            guard let plot = i("plot"), let action = s("action").flatMap(TendAction.init(rawValue:)) else { return nil }
            return .tend(plot: plot, action)
        case "sowPlot":
            guard let plot = i("plot"), let crop = s("crop") else { return nil }
            return .sowPlot(plot, crop: crop)
        case "buySeeds": return s("crop").map { .buySeeds(crop: $0, quantity: i("quantity") ?? 1) }
        case "wantProject": return s("id").map { .wantProject($0) }
        case "askFor": return .askFor(s("what"))
        case "arrangeHome":
            guard let data = try? JSONEncoder().encode(a["plan"]), let plan = try? JSONDecoder().decode(HomePlan.self, from: data) else { return nil }
            return .arrangeHome(plan)
        case "buyFurniture": return s("id").map { .buyFurniture($0) }
        case "sellFurniture": return s("id").map { .sellFurniture($0) }
        case "growHome": return .growHome
        case "chooseTalent": return s("id").map { .chooseTalent($0) }
        case "checkIn": return .checkIn
        case "debugSetNeed":
            guard let need = s("need").flatMap(NeedKind.init(rawValue:)), let value = d("value") else { return nil }
            return .debugSetNeed(need, value)
        case "debugGrantXP": return i("amount").map { .debugGrantXP($0) }
        case "visitAct": return s("act").flatMap(VisitAct.init(rawValue:)).map { .visitAct($0, s("what")) }
        case "openParcel": return i("id").map { .openParcel($0) }
        case "deliver": return s("who").map { .deliver(who: $0, chapter: a["chapter"].bool ?? false) }
        case "dropErrand": return s("who").map { .dropErrand(who: $0) }
        case "goVisit": return s("who").map { .goVisit(who: $0) }
        case "comeHome": return .comeHome
        case "searchHome": return i("item").map { .searchHome(item: $0) }
        case "goOut": return s("place").map { .goOut(place: $0) }
        case "outingSpot": return s("id").map { .outingSpot($0) }
        case "outingTask": return s("story").map { .outingTask(story: $0) }
        case "stallSell": return i("index").map { .stallSell($0) }
        case "stallBuy": return i("index").map { .stallBuy($0) }
        case "endOuting": return .endOuting
        case "debugStory": return s("id").map { .debugStory($0, chapter: i("chapter") ?? 0) }
        case "debugFind": return s("from").map { .debugFind(from: $0) }
        case "debugSky":
            guard let season = s("season").flatMap(Season.init(rawValue:)), let kind = s("kind").flatMap(SkyKind.init(rawValue:)) else { return .debugSky(nil) }
            return .debugSky(SkyForce(season: season, kind: kind, snow: d("snow") ?? 0, strength: d("strength") ?? 1))
        case "debugSnowman": return .debugSnowman(a["on"].bool ?? true)
        case "debugGuest": return s("who").map { .debugGuest($0) }
        case "debugFriend": return s("who").map { .debugFriend($0, points: i("points") ?? 0) }
        case "debugHomeLevel": return i("level").map { .debugHomeLevel($0) }
        case "debugGrantSeeds": return i("amount").map { .debugGrantSeeds($0) }
        default: return nil
        }
    }
}
