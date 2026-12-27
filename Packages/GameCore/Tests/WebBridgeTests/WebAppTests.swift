import XCTest
import GameCore
import Scene3DKit
@testable import WebBridge

final class WebAppTests: XCTestCase {
    static let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    static let resources = root.appendingPathComponent("Packages/GameCore/Sources/GameCore/Resources")
    static let art = root.appendingPathComponent("ArtDirection")

    private func text(_ name: String) throws -> String {
        try String(contentsOf: WebAppTests.resources.appendingPathComponent(name), encoding: .utf8)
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
                                       "tz": .num(3600), "seed": .num(7), "clockOffset": .num(offset)])
        return (app, reply)
    }

    private func glb(_ path: String) throws -> [UInt8] {
        Array(try Data(contentsOf: WebAppTests.art.appendingPathComponent(path)))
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

    func testDebugOpsAreRefusedOutsideDebug() throws {
        let (app, _) = try boot(debug: false)
        XCTAssertEqual(call(app, "timeTravel", ["seconds": .num(400)])["error"]["code"], .str("debugOnly"))
        call(app, "cmd", ["name": .str("createEgg"), "lineage": .str("nacar"), "petName": .str("Luz"), "careMode": .str("standard")])
        XCTAssertEqual(call(app, "cmd", ["name": .str("debugGrantSeeds"), "amount": .num(50)])["ok"], .bool(false))
    }

    func testStageLoadsRealModelsAndFillsTheFrame() throws {
        let (app, _) = try boot()
        let world = app.call(request("world", ["place": .str("home")]), binary: try glb("world/home_diorama.glb"))
        let info = try JSONDecoder().decode(J.self, from: world.json)["extra"]
        XCTAssertGreaterThan(info["parts"].array?.count ?? 0, 10)
        let lastPart = try XCTUnwrap(info["parts"].array?.last)
        let end = (lastPart["i"].array?[0].double ?? 0) + (lastPart["i"].array?[1].double ?? 0) * 4
        XCTAssertEqual(Int(end), world.binary.count)
        XCTAssertEqual(call(app, "state")["stage"]["egg"], .bool(false))

        hatch(app)
        let waiting = call(app, "state")["stage"]
        let form = try XCTUnwrap(waiting["missing"].string)
        XCTAssertEqual(waiting["form"], .null)
        let loaded = app.call(request("creature", ["form": .str(form)]), binary: try glb("models/\(form).glb"))
        let stage = try JSONDecoder().decode(J.self, from: loaded.json)["stage"]
        XCTAssertEqual(stage["form"], .str(form))
        XCTAssertEqual(stage["missing"], .null)
        XCTAssertEqual(stage["tint"].object?.count, 7)

        app.advance(0.016)
        XCTAssertEqual(app.frame[1], 1)
        XCTAssertGreaterThan(app.frame[7], 10)
        XCTAssertGreaterThan(app.frame[8], 5)
        let first = WebApp.frameHeader
        XCTAssertTrue((0..<16).allSatisfy { app.frame[first + $0].isFinite })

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
        XCTAssertEqual(call(app, "tap", ["x": .num(-2.2), "z": .num(-1.45)])["extra"]["tap"], .str("bed"))
    }

    func testEvolutionWaitsForTheNewModel() throws {
        let (app, _) = try boot()
        _ = app.call(request("world", ["place": .str("home")]), binary: try glb("world/home_diorama.glb"))
        hatch(app)
        let first = try XCTUnwrap(call(app, "state")["stage"]["missing"].string)
        _ = app.call(request("creature", ["form": .str(first)]), binary: try glb("models/\(first).glb"))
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
        _ = app.call(request("creature", ["form": .str(next)]), binary: try glb("models/\(next).glb"))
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
}
