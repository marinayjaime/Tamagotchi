import XCTest
import GameCore
@testable import WebBridge

/// El juego tranquilo a través del puente, tal y como lo usa el navegador.
final class CozyWebTests: XCTestCase {
    private func text(_ name: String) throws -> String { try String(contentsOf: WebAppTests.resources.appendingPathComponent(name), encoding: .utf8) }
    private func call(_ app: WebApp, _ op: String, _ args: [String: J] = [:]) -> J {
        try! JSONDecoder().decode(J.self, from: app.call(try! JSONEncoder().encode(J.obj(["op": .str(op), "args": .obj(args)]))).json)
    }
    private func boot(_ saves: [String: J] = [:]) throws -> (WebApp, J) {
        let app = WebApp()
        return (app, call(app, "boot", ["balance": .str(try text("balance.json")), "catalog": .str(try text("catalog.json")), "forms": .str(try text("forms.json")), "home": .str(try text("home.json")),
                                        "cozy": .str(try text("cozy.json")), "story": .str(try text("story.json")), "rooms": .str(try text("rooms.json")), "saves": .obj(saves), "debug": .bool(true), "tz": .num(3600), "seed": .num(9)]))
    }
    private func cozy(_ app: WebApp, _ what: String, _ more: [String: J] = [:]) -> J { call(app, "cmd", ["name": .str("cozy"), "do": .str(what)].merging(more) { $1 }) }

    func testArrivalShopAndBack() throws {
        let (app, first) = try boot()
        XCTAssertEqual(first["ok"], .bool(true), "\(first["error"])")
        XCTAssertEqual(call(app, "premiere", ["biome": .str("pearlcove")])["extra"]["plan"]["cols"].int, 9)
        let born = call(app, "arrive", ["lineage": .str("brumal"), "biome": .str("pearlcove"), "name": .str("Miga")])
        XCTAssertEqual(born["ok"], .bool(true))
        XCTAssertEqual(born["biome"].string, "pearlcove")
        XCTAssertEqual(born["state"]["cozy"]["intro"].string, "home")
        XCTAssertEqual(born["state"]["save"]["pet"]["stage"].string, "newborn")
        _ = cozy(app, "intro", ["id": .str("welcome")]); _ = cozy(app, "intro", ["id": .str("farm")])
        XCTAssertEqual(cozy(app, "harvest")["events"].array?.first?["what"].string, "harvest")
        let shop = call(app, "go", ["place": .str("shop.general")])
        XCTAssertEqual(shop["extra"]["biome"].string, "pearlcove")
        XCTAssertEqual(shop["extra"]["offers"].object?.count, 5)
        XCTAssertEqual(shop["extra"]["room"]["plate"].string, "local_shop_general")
        XCTAssertEqual(shop["extra"]["room"]["wares"].array?.count, 5)
        XCTAssertEqual(shop["state"]["place"].string, "shop.general")
        XCTAssertEqual(cozy(app, "buy", ["id": .str("general"), "piece": .str("pouf")])["ok"], .bool(true))
        // Lo vendido desaparece de la sala.
        XCTAssertEqual(call(app, "house")["extra"]["offers"].object?.count, 4)
        let home = call(app, "go", ["place": .str("home")])
        XCTAssertEqual(home["extra"]["plan"]["items"].array?.count, 0)
        XCTAssertEqual(home["state"]["home"]["stock"]["pouf"].int, 1)
        XCTAssertEqual(call(app, "go", ["place": .str("shop.bazaar")])["ok"], .bool(false))
    }

    func testCreatureStaysWhereItWent() throws {
        let (app, _) = try boot()
        _ = call(app, "arrive", ["lineage": .str("brumal"), "biome": .str("mistwood"), "name": .str("Miga")])
        _ = cozy(app, "intro", ["id": .str("done")])
        // A mediodía, se lance cuando se lance: de noche duerme y no sale.
        let second = (Date().timeIntervalSince1970 + 3600).truncatingRemainder(dividingBy: 86400)
        _ = call(app, "timeTravel", ["seconds": .num((43200 - second + 86400).truncatingRemainder(dividingBy: 86400) + 1)])
        _ = cozy(app, "debugAway", ["id": .str("home"), "minutes": .num(0)])
        XCTAssertEqual(call(app, "state")["state"]["alone"].bool, false)
        _ = cozy(app, "debugShop", ["id": .str("cafe")])
        XCTAssertEqual(cozy(app, "debugAway", ["id": .str("shop.cafe"), "minutes": .num(60)])["state"]["alone"].bool, true)
        XCTAssertEqual(call(app, "go", ["place": .str("shop.cafe")])["state"]["alone"].bool, false)
    }
}
