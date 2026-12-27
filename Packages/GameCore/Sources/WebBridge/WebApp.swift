#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import GameCore
import Scene3DKit

public struct WebReply {
    public var json: Data
    public var binary: [UInt8]
}

/// Puente entre el navegador y el juego. El navegador solo dibuja y recoge gestos:
/// la partida, las reglas, el guardado, la lectura de los GLB y la animación viven aquí, en Swift.
public final class WebApp {
    /// Cabecera del búfer de fotograma, en `Float`.
    public static let frameHeader = 16
    public static let frameCapacity = frameHeader + 16 * 1024

    public private(set) var session: GameSession?
    public private(set) var director = StageDirector()
    public let frame: UnsafeMutablePointer<Float>
    private var store = SaveMemoryStore()
    private var clock = OffsetClock()
    private var tzOffset = 0
    private var debug = false
    private var persistedRevision = 0
    private var game: RainGame?
    private var signals: [String] = []
    private var signalCount = 0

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
        var place: String
        var form: String?
        var pending: String?
        var missing: String?
        var clip: String?
        var busy: Bool
        var egg: Bool
        var revision: Int
        var scale: Float
        var tint: [String: [Float]]
        var signals: [String]
    }

    struct StateDTO: Encodable {
        var session: String
        var sessionDetail: String?
        var now: Double
        var debug: Bool
        var save: GameSave
        var snapshot: SnapshotDTO?
        var phase: String
        var eggProgress: Double?
        var eggRemaining: Double?
        var foods: [FoodDTO]
        var market: [FoodDTO]
        var basicToy: String?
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
    }

    private func encode(_ reply: Reply, binary: [UInt8] = []) -> WebReply {
        var reply = reply
        if store.revision != persistedRevision {
            persistedRevision = store.revision
            var out: [String: String] = [:]
            for (name, data) in store.slots { out[name] = String(decoding: data, as: UTF8.self) }
            reply.persist = out
        }
        let encoder = JSONEncoder()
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
            saveError: session.lastSaveError, clockOffset: clock.currentOffset
        )
    }

    func stageState(drainSignals: Bool = false) -> StageDTO {
        var tint: [String: [Float]] = [:]
        if let roles = director.tint?.roles {
            for (role, color) in roles { tint[role] = color.map { GeneticTint.srgb($0) } }
        }
        let out = StageDTO(place: director.place.rawValue, form: director.shownForm, pending: director.pendingForm,
                           missing: director.missingForm, clip: director.actor?.clip.rawValue,
                           busy: director.actor?.isBusy ?? false, egg: director.showsEgg,
                           revision: director.appearanceRevision, scale: director.tint?.scale ?? 1, tint: tint,
                           signals: drainSignals ? signals : [])
        if drainSignals { signals.removeAll() }
        return out
    }

    private func syncStage(immediate: Bool) {
        guard let session else { return }
        let save = session.save
        director.sync(pet: save.pet, snapshot: session.engine.snapshot(of: save, at: session.now, timeZone: timeZone),
                      catalog: session.engine.catalog, immediate: immediate)
    }

    private func done(events: [GameEvent] = [], extra: J? = nil, binary: [UInt8] = []) -> WebReply {
        if !events.isEmpty { director.handle(events) }
        syncStage(immediate: false)
        return encode(Reply(events: events.map(WebApp.describe), state: state(), stage: stageState(), extra: extra), binary: binary)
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
            return done(events: session.refresh())
        case "persist":
            session.persist()
            return done()
        case "cmd":
            guard let command = WebApp.command(from: args) else { return failure("unknownCommand", [args["name"].string ?? ""]) }
            switch session.perform(command) {
            case let .success(events): return done(events: events)
            case let .failure(error):
                let (code, values) = WebApp.describe(error)
                return failure(code, values)
            }
        case "timeTravel":
            guard debug, let seconds = args["seconds"].double, seconds.isFinite, seconds > 0 else { return failure("debugOnly") }
            clock.advance(by: seconds)
            return done(events: session.refresh())
        case "startOver":
            do { try session.startOver() } catch { return failure("startOverFailed", ["\(error)"]) }
            syncStage(immediate: true)
            return done()
        case "export":
            guard let data = try? session.exportBackup() else { return failure("exportFailed") }
            return done(extra: .obj(["text": .str(String(decoding: data, as: UTF8.self))]))
        case "import":
            guard let text = args["text"].string else { return failure("importFailed") }
            do { try session.importBackup(Data(text.utf8)) } catch { return failure("importFailed", ["\(error)"]) }
            syncStage(immediate: true)
            return done()
        case "world":
            guard let place = args["place"].string.flatMap(StagePlace.init(rawValue:)),
                  let model = try? Model3D.load(glb: Data(binary)) else { return failure("badModel") }
            director.setWorld(model, place: place)
            syncStage(immediate: director.shownForm == nil)
            let (info, blob) = WebApp.geometry(of: model)
            return done(extra: info, binary: blob)
        case "creature":
            guard let form = args["form"].string, let model = try? Model3D.load(glb: Data(binary)) else { return failure("badModel") }
            // `preview` solo devuelve la geometría (galería); no cambia la escena.
            if args["preview"].bool != true {
                director.addCreature(model, formID: form)
                syncStage(immediate: args["immediate"].bool ?? false)
            }
            let (info, blob) = WebApp.geometry(of: model)
            return done(extra: info, binary: blob)
        case "sync":
            syncStage(immediate: args["immediate"].bool ?? false)
            return done()
        case "poll":
            return encode(Reply(stage: stageState(drainSignals: true)))
        case "tap":
            let kind = director.tap(ground: V3(Float(args["x"].double ?? 0), 0, Float(args["z"].double ?? 0)))
            return encode(Reply(extra: .obj(["tap": .str(kind.rawValue)])))
        case "gameStart":
            var generator = SystemRandomNumberGenerator()
            game = RainGame(seed: args["seed"].double.map { UInt64(max(1, $0)) } ?? generator.next())
            return encode(Reply(extra: gameState(events: [])))
        case "gameStep":
            guard var current = game else { return failure("noGame") }
            if let bowl = args["bowl"].double { current.moveBowl(to: bowl) }
            let events = current.step(min(0.1, max(0, args["dt"].double ?? 0)))
            game = current
            return encode(Reply(extra: gameState(events: events)))
        case "gameReport":
            guard let current = game, current.isFinished else { return failure("noGame") }
            game = nil
            switch session.perform(.completeMiniGame(gameID: RainGame.gameID, score: current.score, durationSeconds: current.elapsed)) {
            case let .success(events): return done(events: events)
            case let .failure(error):
                let (code, values) = WebApp.describe(error)
                return failure(code, values)
            }
        default:
            return failure("unknownOp", [op])
        }
    }

    private func boot(_ args: J) -> WebReply {
        guard let balanceText = args["balance"].string, let catalogText = args["catalog"].string,
              let formsText = args["forms"].string else { return failure("badRequest") }
        do {
            let balance = try JSONDecoder().decode(Balance.self, from: Data(balanceText.utf8))
            let catalog = try Catalog.load(forms: Data(formsText.utf8), content: Data(catalogText.utf8))
            let problems = balance.validate() + catalog.validate()
            guard problems.isEmpty else { return failure("badContent", problems) }
            debug = args["debug"].bool ?? false
            var slots: [String: Data] = [:]
            for (name, value) in args["saves"].object ?? [:] { if let text = value.string { slots[name] = Data(text.utf8) } }
            store = SaveMemoryStore(slots: slots)
            persistedRevision = 0
            clock = OffsetClock(offset: debug ? (args["clockOffset"].double ?? 0) : 0)
            let engine = GameEngine(balance: balance, catalog: catalog, allowsDebugCommands: debug)
            let created = GameSession(engine: engine, store: store, clock: clock, seed: args["seed"].double.map { UInt64(max(1, $0)) },
                                      timeZone: { [unowned self] in self.timeZone })
            session = created
            director = StageDirector()
            let events = created.refresh()
            created.persist()
            return encode(Reply(events: events.map(WebApp.describe), state: state(), stage: stageState()))
        } catch {
            return failure("badContent", ["\(error)"])
        }
    }

    // MARK: Fotograma

    /// Avanza la escena y deja en `frame` la colocación de la criatura y las matrices de cada articulación.
    public func advance(_ dt: Float) {
        let step = dt.isFinite ? min(0.05, max(0, dt)) : 0
        let fired = director.update(step)
        if !fired.isEmpty {
            signals.append(contentsOf: fired)
            signalCount += fired.count
        }
        var cursor = WebApp.frameHeader
        func write(_ matrices: [Mat4]) -> Int {
            let count = min(matrices.count, (WebApp.frameCapacity - cursor) / 16)
            for index in 0..<count {
                let m = matrices[index].m
                for k in 0..<16 { frame[cursor + k] = m[k] }
                cursor += 16
            }
            return count
        }
        frame[0] = Float(director.appearanceRevision)
        var creatureJoints = 0
        if let actor = director.actor {
            frame[1] = 1
            frame[2] = actor.position.x; frame[3] = actor.position.y; frame[4] = actor.position.z
            frame[5] = actor.yaw
            frame[6] = director.tint?.scale ?? 1
            creatureJoints = write(actor.player.model.worldMatrices(for: actor.pose))
        } else {
            frame[1] = 0
        }
        frame[7] = Float(creatureJoints)
        var worldJoints = 0
        if let player = director.worldPlayer { worldJoints = write(player.model.worldMatrices(for: player.pose)) }
        frame[8] = Float(worldJoints)
        let focus = director.cameraFocus
        frame[9] = focus.x; frame[10] = focus.y; frame[11] = focus.z
        frame[12] = Float(signalCount)
        frame[13] = director.actor?.isBusy == true ? 1 : 0
        frame[14] = director.missingForm == nil ? 0 : 1
    }

    // MARK: Minijuego

    private func gameState(events: [RainGame.Event]) -> J {
        guard let game else { return .null }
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
            "bowl": .num(game.bowlX), "bowlY": .num(RainGame.bowlY), "bowlHalf": .num(RainGame.bowlHalfWidth),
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
        let (name, values) = fields(of: event)
        var out: [String: J] = ["t": .str(name)]
        for (label, value) in values { out[label] = plain(value) }
        return .obj(out)
    }

    static func describe(_ error: GameError) -> (String, [String]) {
        let (name, values) = fields(of: error)
        return (name, values.map { "\($0.1)" })
    }

    static func command(from a: J) -> GameCommand? {
        func s(_ key: String) -> String? { a[key].string }
        func i(_ key: String) -> Int? { a[key].int }
        func d(_ key: String) -> Double? { a[key].double }
        func uuid(_ key: String) -> UUID? { s(key).flatMap(UUID.init(uuidString:)) }
        switch s("name") {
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
        case "checkIn": return .checkIn
        case "debugSetNeed":
            guard let need = s("need").flatMap(NeedKind.init(rawValue:)), let value = d("value") else { return nil }
            return .debugSetNeed(need, value)
        case "debugGrantXP": return i("amount").map { .debugGrantXP($0) }
        case "debugGrantSeeds": return i("amount").map { .debugGrantSeeds($0) }
        default: return nil
        }
    }

    /// Geometría lista para dibujar: descripción en JSON y, aparte, los vértices, normales e índices.
    static func geometry(of model: Model3D) -> (J, [UInt8]) {
        var blob: [UInt8] = []
        blob.reserveCapacity(model.vertexCount * 24 + model.triangleCount * 12)
        func append<T>(_ values: [T]) -> J {
            let offset = blob.count
            values.withUnsafeBytes { blob.append(contentsOf: $0) }
            return .arr([.num(Double(offset)), .num(Double(values.count))])
        }
        var parts: [J] = []
        for part in model.parts {
            parts.append(.obj(["joint": .num(Double(part.joint)), "material": .num(Double(part.material)),
                               "v": append(part.positions), "n": append(part.normals), "i": append(part.indices)]))
        }
        let materials: [J] = model.materials.map { m in
            .obj(["name": .str(m.name), "role": .str(m.role),
                  "color": .arr(m.baseColor.prefix(3).map { .num(Double(GeneticTint.srgb($0))) }),
                  "alpha": .num(Double(m.baseColor.count > 3 ? m.baseColor[3] : 1)),
                  "roughness": .num(Double(m.roughness)), "metallic": .num(Double(m.metallic)),
                  "emissive": .arr(m.emissive.prefix(3).map { .num(Double(GeneticTint.srgb($0))) }),
                  "emissiveStrength": .num(Double(m.emissiveStrength)), "clearcoat": .num(Double(m.clearcoat)),
                  "doubleSided": .bool(m.doubleSided)])
        }
        let rest = model.worldMatrices(for: model.restPose)
        let info: J = .obj([
            "joints": .num(Double(model.joints.count)), "parts": .arr(parts), "materials": .arr(materials),
            "clips": .arr(model.clipNames.map { .str($0) }), "triangles": .num(Double(model.triangleCount)),
            "sourceMeshes": .num(Double(model.sourceMeshCount)),
            "rest": .arr(rest.flatMap { $0.m.map { .num(Double($0)) } }),
        ])
        return (info, blob)
    }
}
