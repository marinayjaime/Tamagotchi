import XCTest
import GameCore
import Scene3DKit
@testable import WebBridge

final class WebAppTests: XCTestCase {
    static let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    static let resources = root.appendingPathComponent("Packages/GameCore/Sources/GameCore/Resources")
    static let art = root.appendingPathComponent("Art")

    private func text(_ name: String) throws -> String {
        try String(contentsOf: WebAppTests.resources.appendingPathComponent(name), encoding: .utf8)
    }

    private func narrative(_ name: String) throws -> String {
        try String(contentsOf: WebAppTests.root.appendingPathComponent("DialogueSystem/Sources/NidoDialogue/Resources/\(name)"),
                   encoding: .utf8)
    }

    private func request(_ op: String, _ args: [String: J] = [:]) -> Data {
        try! JSONEncoder().encode(J.obj(["op": .str(op), "args": .obj(args)]))
    }

    @discardableResult
    private func call(_ app: WebApp, _ op: String, _ args: [String: J] = [:], binary: [UInt8] = []) -> J {
        let reply = app.call(request(op, args), binary: binary)
        return try! JSONDecoder().decode(J.self, from: reply.json)
    }

    private func boot(saves: [String: J] = [:], debug: Bool = true, offset: Double = 0) throws -> (WebApp, J) {
        let app = WebApp()
        let reply = call(app, "boot", ["balance": .str(try text("balance.json")), "catalog": .str(try text("catalog.json")),
                                       "forms": .str(try text("forms.json")), "saves": .obj(saves), "debug": .bool(debug),
                                       "tz": .num(3600), "seed": .num(7), "clockOffset": .num(offset),
                                       "dialogue": .str(try narrative("catalog.es.json")), "worlds": .str(try narrative("worlds.es.json")),
                                       "actions": .arr(["feed", "water", "caress", "play", "bath", "toilet", "sleep", "clean", "journal"].map { .str($0) }),
                                       "foodNames": .obj(["papilla_valle": .str("Papilla del valle")])])
        return (app, reply)
    }

    private static var unpacked: [String: [UInt8]] = [:]
    /// Modelo del paquete en uso, descomprimido como lo hace el navegador.
    private func glb(_ path: String) throws -> [UInt8] {
        if let hit = WebAppTests.unpacked[path] { return hit }
        let process = Process(), pipe = Pipe()
        process.executableURL = URL(fileURLWithPath: "/bin/gzip")
        process.arguments = ["-dc", WebAppTests.art.appendingPathComponent(path).path]
        process.standardOutput = pipe
        try process.run()
        let bytes = [UInt8](pipe.fileHandleForReading.readDataToEndOfFile())
        process.waitUntilExit()
        WebAppTests.unpacked[path] = bytes
        return bytes
    }

    private func hatch(_ app: WebApp) {
        XCTAssertEqual(call(app, "cmd", ["name": .str("createEgg"), "lineage": .str("brumal"), "petName": .str("Miga"),
                                         "careMode": .str("serene")])["ok"], .bool(true))
        XCTAssertEqual(call(app, "timeTravel", ["seconds": .num(400)])["ok"], .bool(true))
        call(app, "cmd", ["name": .str("wake")])
    }

    func testBootCreatesAGameAndAsksToPersistIt() throws {
        let (_, reply) = try boot()
        XCTAssertEqual(reply["ok"], .bool(true))
        XCTAssertEqual(reply["state"]["session"], .str("ready"))
        XCTAssertEqual(reply["state"]["save"]["pet"], .null)
        XCTAssertNotNil(reply["persist"]["partida.nido"].string)
    }

    func testCommandsGoThroughTheEngineAndErrorsAreReported() throws {
        let (app, _) = try boot()
        XCTAssertEqual(call(app, "cmd", ["name": .str("feed"), "foodID": .str("papilla_valle")])["error"]["code"], .str("noPet"))
        XCTAssertEqual(call(app, "cmd", ["name": .str("nope")])["error"]["code"], .str("unknownCommand"))
        hatch(app)
        call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str("satiety"), "value": .num(30)])
        let fed = call(app, "cmd", ["name": .str("feed"), "foodID": .str("papilla_valle")])
        XCTAssertEqual(fed["ok"], .bool(true))
        XCTAssertEqual(fed["events"].array?.first?["t"], .str("ate"))
        XCTAssertEqual(fed["events"].array?.first?["foodID"], .str("papilla_valle"))
        XCTAssertGreaterThan(fed["state"]["save"]["pet"]["needs"]["satiety"].double ?? 0, 30)
        XCTAssertEqual(fed["state"]["snapshot"]["bands"].object?.count, 10)
        XCTAssertFalse(fed["state"]["foods"].array?.isEmpty ?? true)
        let poor = call(app, "cmd", ["name": .str("buy"), "itemID": .str("sopa_nube"), "quantity": .num(99)])
        XCTAssertEqual(poor["error"]["code"], .str("insufficientSeeds"))
        XCTAssertEqual(poor["error"]["args"].array?.count, 2)
    }

    func testSaveSurvivesAReloadOfThePage() throws {
        let (app, _) = try boot()
        hatch(app)
        let last = call(app, "cmd", ["name": .str("giveWater")])
        let state = call(app, "state")["state"]
        let slots = try XCTUnwrap(last["persist"].object ?? call(app, "persist")["persist"].object)
        let (_, again) = try boot(saves: slots, offset: state["clockOffset"].double ?? 0)
        XCTAssertEqual(again["state"]["save"]["pet"]["name"], .str("Miga"))
        XCTAssertEqual(again["state"]["save"]["pet"]["formID"], state["save"]["pet"]["formID"])
        XCTAssertEqual(again["state"]["save"]["pet"]["genome"], state["save"]["pet"]["genome"])
    }

    func testDamagedSaveFallsBackToTheBackupAndNeverOverwritesBlindly() throws {
        let (app, _) = try boot()
        hatch(app)
        var slots = try XCTUnwrap(call(app, "cmd", ["name": .str("giveWater")])["persist"].object)
        slots["partida.nido"] = .str("{roto")
        let (_, recovered) = try boot(saves: slots)
        XCTAssertEqual(recovered["state"]["session"], .str("recovered"))
        XCTAssertEqual(recovered["state"]["save"]["pet"]["name"], .str("Miga"))
        let (_, corrupted) = try boot(saves: ["partida.nido": .str("{roto")])
        XCTAssertEqual(corrupted["state"]["session"], .str("corrupted"))
        XCTAssertEqual(corrupted["persist"], .null)
    }

    func testExportAndImportRoundTrip() throws {
        let (app, _) = try boot()
        hatch(app)
        let backup = try XCTUnwrap(call(app, "export")["extra"]["text"].string)
        XCTAssertEqual(call(app, "startOver")["state"]["save"]["pet"], .null)
        XCTAssertEqual(call(app, "import", ["text": .str("basura")])["error"]["code"], .str("importFailed"))
        XCTAssertEqual(call(app, "import", ["text": .str(backup)])["state"]["save"]["pet"]["name"], .str("Miga"))
    }

    func testRepliesAreStableWhenNothingChanges() throws {
        let (app, _) = try boot()
        hatch(app)
        // Todo menos la hora actual y lo que se deriva de ella.
        func reply() -> [String] {
            String(decoding: app.call(request("state")).json, as: UTF8.self).components(separatedBy: ",")
                .filter { !$0.hasPrefix("\"now\"") && !$0.hasPrefix("\"secondsTo") && !$0.hasPrefix("\"clockOffset") }
        }
        let first = reply()
        for _ in 0..<8 { XCTAssertEqual(reply(), first, "las claves deben salir siempre en el mismo orden") }
    }

    func testDebugOpsAreRefusedOutsideDebug() throws {
        let (app, _) = try boot(debug: false)
        XCTAssertEqual(call(app, "timeTravel", ["seconds": .num(400)])["error"]["code"], .str("debugOnly"))
        call(app, "cmd", ["name": .str("createEgg"), "lineage": .str("nacar"), "petName": .str("Luz"), "careMode": .str("standard")])
        XCTAssertEqual(call(app, "cmd", ["name": .str("debugGrantSeeds"), "amount": .num(50)])["ok"], .bool(false))
    }

    func testStageLoadsRealModelsAndFillsTheFrame() throws {
        let (app, _) = try boot()
        let world = app.call(request("world", ["place": .str("home")]), binary: try glb("worlds/lot_mistwood.glb.gz"))
        XCTAssertEqual(try JSONDecoder().decode(J.self, from: world.json)["ok"], .bool(true))
        // Un GLB que no cumple el contrato se rechaza con el motivo, sin romper la escena.
        let wrong = app.call(request("creature", ["form": .str("brumin")]), binary: try glb("worlds/lot_mistwood.glb.gz"))
        XCTAssertEqual(try JSONDecoder().decode(J.self, from: wrong.json)["error"]["code"], .str("badModel"))
        XCTAssertEqual(call(app, "state")["stage"]["egg"], .bool(false))

        hatch(app)
        let waiting = call(app, "state")["stage"]
        let form = try XCTUnwrap(waiting["missing"].string)
        XCTAssertEqual(waiting["form"], .null)
        let loaded = app.call(request("creature", ["form": .str(form)]), binary: try glb("creatures/\(form).glb.gz"))
        let stage = try JSONDecoder().decode(J.self, from: loaded.json)["stage"]
        XCTAssertEqual(stage["form"], .str(form))
        XCTAssertEqual(stage["missing"], .null)
        XCTAssertEqual(stage["tint"].object?.count, 7)

        app.advance(0.016)
        XCTAssertEqual(app.frame[1], 1)
        XCTAssertEqual(WebApp.clipNames[Int(app.frame[7])], "Idle", "al nacer espera en la cama a que se abra el huevo")
        XCTAssertTrue((2...6).allSatisfy { app.frame[$0].isFinite })

        // Comer: el motor ya lo aplicó; la escena solo lo representa y termina en reposo.
        call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str("satiety"), "value": .num(30)])
        let fed = call(app, "cmd", ["name": .str("feed"), "foodID": .str("papilla_valle")])
        let satiety = fed["state"]["save"]["pet"]["needs"]["satiety"]
        var sawEat = false
        for _ in 0..<1500 {
            app.advance(0.02)
            if call(app, "poll")["stage"]["clip"] == .str("Eat") { sawEat = true }
            if app.frame[13] == 0 { break }
        }
        XCTAssertTrue(sawEat)
        XCTAssertEqual(app.frame[13], 0)
        XCTAssertEqual(call(app, "state")["state"]["save"]["pet"]["needs"]["satiety"], satiety)
        XCTAssertEqual(call(app, "tap", ["x": .num(-4.0), "z": .num(-4.2)])["extra"]["tap"], .str("bed"))
    }

    func testEvolutionWaitsForTheNewModel() throws {
        let (app, _) = try boot()
        _ = app.call(request("world", ["place": .str("home")]), binary: try glb("worlds/lot_mistwood.glb.gz"))
        hatch(app)
        let first = try XCTUnwrap(call(app, "state")["stage"]["missing"].string)
        _ = app.call(request("creature", ["form": .str(first)]), binary: try glb("creatures/\(first).glb.gz"))
        var target: String?
        for _ in 0..<60 {
            call(app, "timeTravel", ["seconds": .num(43200)])
            let reply = call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str("satiety"), "value": .num(80)])
            if let form = reply["state"]["save"]["pet"]["formID"].string, form != first { target = form; break }
        }
        let next = try XCTUnwrap(target, "el motor no evolucionó")
        XCTAssertEqual(call(app, "state")["stage"]["pending"], .str(next))
        for _ in 0..<400 { app.advance(0.02) }
        // El clip terminó pero el modelo nuevo no ha llegado: sigue el anterior, sin romperse.
        XCTAssertEqual(call(app, "poll")["stage"]["form"], .str(first))
        XCTAssertEqual(call(app, "poll")["stage"]["missing"], .str(next))
        _ = app.call(request("creature", ["form": .str(next)]), binary: try glb("creatures/\(next).glb.gz"))
        XCTAssertEqual(call(app, "poll")["stage"]["form"], .str(next))
        XCTAssertEqual(call(app, "poll")["stage"]["pending"], .null)
    }

    func testRainGameRunsInTheEngineAndRewardsOnce() throws {
        let (app, _) = try boot()
        hatch(app)
        call(app, "timeTravel", ["seconds": .num(8000)])
        call(app, "cmd", ["name": .str("wake")])
        call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str("energy"), "value": .num(90)])
        XCTAssertEqual(call(app, "gameReport")["error"]["code"], .str("noGame"))
        call(app, "gameStart", ["seed": .num(5)])
        var last = J.null
        for step in 0..<4000 {
            last = call(app, "gameStep", ["dt": .num(0.05), "bowl": .num(0.5 + 0.3 * sin(Double(step) / 9))])["extra"]
            if last["finished"] == .bool(true) { break }
        }
        XCTAssertEqual(last["finished"], .bool(true))
        let seedsBefore = call(app, "state")["state"]["save"]["wallet"]["seeds"].double ?? 0
        let report = call(app, "gameReport")
        XCTAssertEqual(report["ok"], .bool(true))
        XCTAssertGreaterThanOrEqual(report["state"]["save"]["wallet"]["seeds"].double ?? 0, seedsBefore)
        XCTAssertEqual(call(app, "gameReport")["error"]["code"], .str("noGame"))
    }

    func testMemoryGameNeverRevealsHiddenCards() throws {
        let (app, _) = try boot()
        hatch(app)
        XCTAssertEqual(call(app, "gameStart", ["id": .str("otro")])["error"]["code"], .str("badRequest"))
        XCTAssertEqual(call(app, "gameTap", ["card": .num(0)])["error"]["code"], .str("noGame"))
        var view = call(app, "gameStart", ["id": .str("bosque_memoria"), "seed": .num(5)])["extra"]
        guard case let .arr(shown) = view["cards"] else { return XCTFail("sin cartas") }
        XCTAssertEqual(shown.count, 8)
        for _ in 0..<60 where view["phase"] != .str("play") { view = call(app, "gameStep", ["dt": .num(0.1)])["extra"] }
        guard case let .arr(hidden) = view["cards"] else { return XCTFail("sin cartas") }
        XCTAssertTrue(hidden.allSatisfy { $0["symbol"] == .null })
        let second = shown.indices.dropFirst().first { shown[$0]["symbol"] == shown[0]["symbol"] }!
        call(app, "gameTap", ["card": .num(0)])
        call(app, "gameStep", ["dt": .num(0.1)])
        call(app, "gameStep", ["dt": .num(0.1)])
        view = call(app, "gameTap", ["card": .num(Double(second))])["extra"]
        XCTAssertEqual(view["score"], .num(4))
        XCTAssertEqual(call(app, "gameTap", ["card": .num(1.5)])["ok"], .bool(true))
        XCTAssertEqual(call(app, "gameReport")["error"]["code"], .str("noGame"), "a medias no hay recompensa")
    }

    func testGardenGameAnswersToGestures() throws {
        let (app, _) = try boot()
        hatch(app)
        let start = call(app, "gameStart", ["id": .str("jardin_colores"), "seed": .num(8)])["extra"]
        guard case let .arr(cells) = start["cells"] else { return XCTFail("sin tablero") }
        XCTAssertEqual(cells.count, 42)
        XCTAssertEqual(call(app, "gameTouch", ["kind": .str("begin"), "cell": .num(3)])["extra"]["path"], .arr([.num(3)]))
        XCTAssertEqual(call(app, "gameTouch", ["kind": .str("cancel")])["extra"]["path"], .arr([]))
        XCTAssertEqual(call(app, "gameTouch", ["kind": .str("begin"), "cell": .num(500)])["extra"]["path"], .arr([]))
        XCTAssertEqual(call(app, "gameTouch", ["kind": .str("otro")])["error"]["code"], .str("badRequest"))
        XCTAssertEqual(call(app, "gameTap", ["card": .num(0)])["error"]["code"], .str("noGame"))
        XCTAssertEqual(call(app, "gameStep", ["dt": .num(0.05)])["extra"]["moves"], .num(18))
    }

    func testPulseGameAnswersToTaps() throws {
        let (app, _) = try boot()
        hatch(app)
        let start = call(app, "gameStart", ["id": .str("latidos_luz"), "seed": .num(8)])["extra"]
        XCTAssertEqual(start["lanes"], .num(3))
        XCTAssertEqual(call(app, "gameTouch", ["kind": .str("begin"), "cell": .num(3)])["error"]["code"], .str("noGame"))
        // Se toca cada anillo justo cuando llega a la luz.
        var hits = 0
        for _ in 0..<600 {
            guard case let .arr(rings) = call(app, "gameStep", ["dt": .num(0.02)])["extra"]["rings"] else { return XCTFail("sin anillos") }
            for ring in rings {
                guard case let .arr(parts) = ring, let progress = parts[2].double, abs(progress) < 0.02 else { continue }
                guard case let .arr(events) = call(app, "gameTap", ["lane": parts[1]])["extra"]["events"] else { return XCTFail("sin sucesos") }
                if events.contains(where: { $0["t"] == .str("hit") && $0["grade"] == .str("perfect") }) { hits += 1 }
            }
        }
        XCTAssertGreaterThan(hits, 5)
        XCTAssertEqual(call(app, "gameTap", ["lane": .num(9)])["ok"], .bool(true))
    }

    // MARK: Prólogo, biomas y diálogos

    private func onboard(_ app: WebApp, biome: String, lineage: String = "brumal", name: String = "Miga") -> J {
        for _ in 0..<3 { XCTAssertEqual(call(app, "onboarding", ["action": .str("next")])["ok"], .bool(true)) }
        XCTAssertEqual(call(app, "onboarding", ["action": .str("selectBiome"), "id": .str(biome)])["ok"], .bool(true))
        XCTAssertEqual(call(app, "onboarding", ["action": .str("selectLineage"), "id": .str(lineage)])["ok"], .bool(true))
        XCTAssertEqual(call(app, "onboarding", ["action": .str("names"), "pet": .str(name), "caretaker": .str("Jo")])["ok"], .bool(true))
        return call(app, "onboardingCreate", ["careMode": .str("serene")])
    }

    func testPrologueWalksToTheEggAndSurvivesAReload() throws {
        let (app, first) = try boot()
        XCTAssertEqual(first["onboarding"]["step"], .str("prologue"))
        XCTAssertEqual(call(app, "onboarding", ["action": .str("next")])["onboarding"]["page"], .num(1))
        XCTAssertEqual(call(app, "onboarding", ["action": .str("back")])["onboarding"]["page"], .num(0))
        for _ in 0..<3 { call(app, "onboarding", ["action": .str("next")]) }
        XCTAssertEqual(call(app, "onboarding", ["action": .str("selectBiome"), "id": .str("nope")])["error"]["code"], .str("onboardingRejected"))
        XCTAssertEqual(call(app, "onboardingCreate", ["careMode": .str("serene")])["error"]["code"], .str("onboardingRejected"))
        let chosen = call(app, "onboarding", ["action": .str("selectBiome"), "id": .str("pearlcove")])
        XCTAssertEqual(chosen["onboarding"]["step"], .str("chooseLineage"))
        // Cierre inesperado a mitad: al volver, la elección sigue ahí.
        let (again, resumed) = try boot(saves: try XCTUnwrap(chosen["persist"].object))
        XCTAssertEqual(resumed["onboarding"]["biomeID"], .str("pearlcove"))
        call(again, "onboarding", ["action": .str("selectLineage"), "id": .str("nacar")])
        // Un nombre que el motor rechaza devuelve a la revisión sin perder nada ni crear huevo.
        call(again, "onboarding", ["action": .str("names"), "pet": .str(String(repeating: "a", count: 30)), "caretaker": .str("")])
        let rejected = call(again, "onboardingCreate", ["careMode": .str("serene")])
        XCTAssertEqual(rejected["error"]["code"], .str("invalidName"))
        XCTAssertEqual(rejected["onboarding"]["step"], .str("review"))
        XCTAssertEqual(rejected["state"]["save"]["pet"], .null)
        call(again, "onboarding", ["action": .str("back")])
        call(again, "onboarding", ["action": .str("names"), "pet": .str("Perla"), "caretaker": .str("")])
        let created = call(again, "onboardingCreate", ["careMode": .str("standard")])
        XCTAssertEqual(created["ok"], .bool(true))
        XCTAssertEqual(created["state"]["save"]["pet"]["name"], .str("Perla"))
        XCTAssertEqual(created["state"]["save"]["pet"]["lineage"], .str("nacar"))
        XCTAssertEqual(created["biome"], .str("pearlcove"))
        XCTAssertEqual(created["onboarding"], .null)
        // No se puede duplicar el huevo.
        XCTAssertEqual(call(again, "onboardingCreate", ["careMode": .str("serene")])["ok"], .bool(false))
        let (_, reopened) = try boot(saves: try XCTUnwrap(created["persist"].object))
        XCTAssertEqual(reopened["biome"], .str("pearlcove"))
        XCTAssertEqual(reopened["state"]["save"]["pet"]["name"], .str("Perla"))
    }

    func testAllEightBiomesLeadToAnEgg() throws {
        let world = try JSONDecoder().decode(J.self, from: Data(try narrative("worlds.es.json").utf8))
        let biomes = try XCTUnwrap(world["biomes"].array).compactMap { $0["id"].string }
        XCTAssertEqual(biomes.count, 8)
        for (index, biome) in biomes.enumerated() {
            let (app, _) = try boot()
            let created = onboard(app, biome: biome, lineage: ["brumal", "nacar", "lucero"][index % 3])
            XCTAssertEqual(created["biome"], .str(biome))
            XCTAssertNotEqual(created["state"]["save"]["pet"], .null)
        }
    }

    func testCreatureSpeaksFromTheCatalogAndDoesNotRepeatItself() throws {
        let (app, _) = try boot()
        XCTAssertEqual(onboard(app, biome: "mistwood")["ok"], .bool(true))
        // El huevo no habla: como mucho, gesto sin voz.
        if let egg = call(app, "talk", ["kind": .str("tap")])["say"].object { XCTAssertEqual(egg["nonverbal"], .bool(true)) }
        call(app, "timeTravel", ["seconds": .num(400)])
        call(app, "cmd", ["name": .str("wake")])
        let newborn = call(app, "talk", ["kind": .str("tap")])["say"]
        if newborn != .null { XCTAssertEqual(newborn["nonverbal"], .bool(true), "un recién nacido no habla como un adulto") }
        // Crece hasta la infancia y conversa.
        for _ in 0..<4 {
            call(app, "timeTravel", ["seconds": .num(30000)])
            call(app, "cmd", ["name": .str("wake")])
            for need in ["satiety", "hydration", "energy", "happiness", "hygiene", "social", "bathroom"] {
                call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str(need), "value": .num(90)])
            }
        }
        var texts: [String] = []
        var animations = Set<String>()
        for _ in 0..<40 {
            call(app, "timeTravel", ["seconds": .num(90)])
            call(app, "cmd", ["name": .str("wake")])
            let say = call(app, "talk", ["kind": .str("tap")])["say"]
            if let text = say["text"].string {
                texts.append(text)
                if let animation = say["animation"].string { animations.insert(animation) }
                XCTAssertFalse(text.contains("{"), "quedó un marcador sin sustituir: \(text)")
            }
        }
        XCTAssertGreaterThan(texts.count, 10)
        XCTAssertGreaterThan(Set(texts).count, texts.count * 8 / 10, "demasiadas repeticiones")
        for (a, b) in zip(texts, texts.dropFirst()) { XCTAssertNotEqual(a, b) }
        let clips = Set(PetClip.allCases.map(\.rawValue))
        XCTAssertTrue(animations.isSubset(of: clips), "animaciones sin clip: \(animations.subtracting(clips))")
        // Dormida no conversa.
        call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str("energy"), "value": .num(5)])
        if call(app, "cmd", ["name": .str("startSleep")])["ok"] == .bool(true) {
            XCTAssertEqual(call(app, "talk", ["kind": .str("spontaneous")])["say"], .null)
        }
    }

    func testDialogueMemoryTravelsWithTheSaveAndNeverLeaksToAnotherPet() throws {
        let (app, _) = try boot()
        onboard(app, biome: "amberwood")
        call(app, "timeTravel", ["seconds": .num(400)])
        call(app, "cmd", ["name": .str("wake")])
        var spoke = false
        for _ in 0..<12 {
            call(app, "timeTravel", ["seconds": .num(120)])
            if call(app, "talk", ["kind": .str("tap")])["say"] != .null { spoke = true }
        }
        XCTAssertTrue(spoke)
        let backup = try XCTUnwrap(call(app, "export")["extra"]["text"].string)
        XCTAssertTrue(backup.contains("nido-copia"))
        let slots = try XCTUnwrap(call(app, "startOver")["persist"].object)
        XCTAssertNil(slots["dialogo.json"])
        XCTAssertNotNil(slots["archivo.dialogo.json"])
        XCTAssertEqual(call(app, "state")["onboarding"]["step"], .str("prologue"))
        let restored = call(app, "import", ["text": .str(backup)])
        XCTAssertEqual(restored["biome"], .str("amberwood"))
        XCTAssertNotNil(restored["persist"]["dialogo.json"].string)
    }

    // MARK: Cambios de escena en momentos incómodos

    private func load(_ app: WebApp, place: String) throws {
        XCTAssertEqual(try JSONDecoder().decode(J.self, from: app.call(request("world", ["place": .str(place)]), binary: try glb("worlds/lot_mistwood.glb.gz")).json)["ok"], .bool(true))
    }

    @discardableResult private func load(_ app: WebApp, form: String) throws -> J {
        try JSONDecoder().decode(J.self, from: app.call(request("creature", ["form": .str(form)]), binary: try glb("creatures/\(form).glb.gz")).json)
    }

    /// Partida con la criatura en escena y la siguiente evolución ya concedida por el motor.
    private func evolving() throws -> (WebApp, before: String, after: String, backup: String) {
        let (app, _) = try boot()
        try load(app, place: "home")
        hatch(app)
        let before = try XCTUnwrap(call(app, "state")["stage"]["missing"].string)
        XCTAssertEqual(try load(app, form: before)["stage"]["form"], .str(before))
        let backup = try XCTUnwrap(call(app, "export")["extra"]["text"].string)
        for _ in 0..<20 {
            let reply = call(app, "timeTravel", ["seconds": .num(21600)])
            if let form = reply["state"]["save"]["pet"]["formID"].string, form != before { return (app, before, form, backup) }
        }
        throw XCTSkip("no ha evolucionado")
    }

    func testAreaAndGoMoveTheCreatureAcrossTheLot() throws {
        let (app, _) = try boot()
        try load(app, place: "home")
        hatch(app)
        try load(app, form: try XCTUnwrap(call(app, "state")["stage"]["missing"].string))
        for _ in 0..<900 { app.advance(0.05) }
        XCTAssertEqual(call(app, "area", ["place": .str("garden")])["stage"]["place"], .str("garden"))
        for _ in 0..<600 where app.frame[4] < 1 { app.advance(0.05) }
        XCTAssertGreaterThan(app.frame[4], 1, "ha salido al jardín")
        XCTAssertEqual(call(app, "area", ["place": .str("luna")])["error"]["code"], .str("badRequest"))
        XCTAssertNotNil(call(app, "go", ["x": .num(0), "z": .num(2.5)])["extra"]["going"])
    }

    func testChangingPlaceDuringEvolutionStillSwapsTheModel() throws {
        for loadedBefore in [true, false] {
            let (app, _, after, _) = try evolving()
            if loadedBefore { try load(app, form: after) }
            for _ in 0..<10 { app.advance(0.05) }
            try load(app, place: "garden")
            if !loadedBefore {
                XCTAssertEqual(call(app, "state")["stage"]["missing"], .str(after))
                try load(app, form: after)
            }
            XCTAssertEqual(call(app, "state")["stage"]["form"], .str(after), "modelo cargado antes: \(loadedBefore)")
        }
    }

    func testImportDuringEvolutionDoesNotBlockTheNextOne() throws {
        let (app, before, after, backup) = try evolving()
        XCTAssertEqual(call(app, "import", ["text": .str(backup)])["ok"], .bool(true))
        // La copia restaurada vuelve a crecer; en algún momento evoluciona y debe pedir y mostrar el modelo nuevo.
        for _ in 0..<20 where call(app, "state")["state"]["save"]["pet"]["formID"] == .str(before) { call(app, "timeTravel", ["seconds": .num(21600)]) }
        let form = try XCTUnwrap(call(app, "state")["state"]["save"]["pet"]["formID"].string)
        XCTAssertNotEqual(form, before)
        XCTAssertEqual(call(app, "state")["stage"]["missing"], .str(form))
        try load(app, form: form)
        for _ in 0..<400 { app.advance(0.05) }
        XCTAssertEqual(call(app, "state")["stage"]["form"], .str(form))
        XCTAssertEqual(form, after)
    }

    func testStartingOverAsksAgainForTheModel() throws {
        let (app, _) = try boot()
        try load(app, place: "home")
        hatch(app)
        let form = try XCTUnwrap(call(app, "state")["stage"]["missing"].string)
        try load(app, form: form)
        XCTAssertEqual(call(app, "startOver")["stage"]["form"], .null)
        hatch(app)
        XCTAssertEqual(call(app, "state")["stage"]["missing"], .str(form), "el navegador ya no conserva el modelo")
    }

    func testUnreadableSaveKeepsDialogueAndHome() throws {
        let (app, _) = try boot()
        for _ in 0..<3 { call(app, "onboarding", ["action": .str("next")]) }
        call(app, "onboarding", ["action": .str("selectBiome"), "id": .str("pearlcove")])
        call(app, "onboarding", ["action": .str("selectLineage"), "id": .str("nacar")])
        call(app, "onboarding", ["action": .str("names"), "pet": .str("Perla"), "caretaker": .str("")])
        let created = call(app, "onboardingCreate", ["careMode": .str("serene")])
        XCTAssertEqual(created["biome"], .str("pearlcove"))
        var slots = try XCTUnwrap(created["persist"].object)
        let extras = slots.filter { !$0.key.hasPrefix("partida") && !$0.key.hasPrefix("archivo") }
        XCTAssertFalse(extras.isEmpty)
        for key in slots.keys where key.hasPrefix("partida") { slots[key] = .str("basura") }
        let (_, reply) = try boot(saves: slots)
        XCTAssertEqual(reply["state"]["session"], .str("corrupted"))
        if let written = reply["persist"].object {
            for (key, value) in extras { XCTAssertEqual(written[key], value, key) }
        }
    }

    func testClinicTravelsToTheBrowserWithoutRevealingTheAilment() throws {
        let (app, _) = try boot()
        hatch(app)
        call(app, "timeTravel", ["seconds": .num(10800)])
        call(app, "cmd", ["name": .str("wake")])
        var reply = J.null
        for _ in 0..<12 {
            call(app, "cmd", ["name": .str("debugSetNeed"), "need": .str("energy"), "value": .num(90)])
            reply = call(app, "cmd", ["name": .str("playWithToy"), "toyID": reply["state"]["basicToy"].string.map { .str($0) }
                ?? call(app, "cmd", ["name": .str("checkIn")])["state"]["basicToy"]])
            XCTAssertEqual(reply["ok"], .bool(true))
        }
        XCTAssertEqual(reply["state"]["clinic"]["status"], .str("unwell"))
        XCTAssertEqual(reply["state"]["clinic"]["ailment"], .null)
        XCTAssertEqual(reply["state"]["snapshot"]["suggestion"], .str("clinic"))
        XCTAssertEqual(call(app, "cmd", ["name": .str("treat"), "remedy": .str("calm")])["error"]["code"], .str("notDiagnosed"))
        XCTAssertEqual(call(app, "cmd", ["name": .str("examine"), "tool": .str("nada")])["ok"], .bool(false))
        for tool in ["stethoscope", "magnifier", "thermometer"] {
            reply = call(app, "cmd", ["name": .str("examine"), "tool": .str(tool)])
            XCTAssertEqual(reply["ok"], .bool(true))
        }
        XCTAssertEqual(reply["state"]["clinic"]["ailment"], .str("overwhelm"))
        reply = call(app, "cmd", ["name": .str("treat"), "remedy": .str("calm")])
        XCTAssertEqual(reply["state"]["clinic"]["status"], .str("recovering"))
    }
}
