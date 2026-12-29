import XCTest
@testable import GameCore

/// El móvil: sellos y Momentos.
final class PocketTests: XCTestCase {
    func settled() throws -> CozyTests.Calm { var c = try CozyTests.Calm(); try c.settle(); return c }

    func testOneStampADay() throws {
        var c = try CozyTests.Calm()
        XCTAssertThrowsError(try c.do(.stamp), "antes de instalarse no hay hoja")
        try c.settle()
        let days = c.engine.cozy!.pocket.stamps, before = c.save.wallet.seeds
        try c.do(.stamp)
        XCTAssertEqual(c.save.wallet.seeds, before + days[0])
        XCTAssertTrue(c.report.stamps.today); XCTAssertEqual(c.report.stamps.filled, 1)
        XCTAssertThrowsError(try c.do(.stamp), "el mismo día no da otro")
        c.now -= 3 * 86400
        XCTAssertThrowsError(try c.do(.stamp), "atrasar el reloj tampoco")
        c.now += 3 * 86400
        // Faltar un mes no borra nada.
        c.wait(30 * 86400)
        XCTAssertEqual(c.report.stamps.filled, 1); XCTAssertFalse(c.report.stamps.today)
        for n in 2...7 {
            let had = Set(c.save.cozy!.had), seeds = c.save.wallet.seeds, stock = c.engine.dwelling(of: c.save).stock
            try c.do(.stamp)
            XCTAssertEqual(c.report.stamps.filled, n)
            if days[n - 1] == 0 {
                let new = Set(c.save.cozy!.had).subtracting(had)
                XCTAssertEqual(new.count, 1); XCTAssertEqual(c.save.wallet.seeds, seeds)
                XCTAssertEqual(c.engine.dwelling(of: c.save).stock[new.first!], (stock[new.first!] ?? 0) + 1)
            } else { XCTAssertEqual(c.save.wallet.seeds, seeds + days[n - 1]) }
            c.wait(86400)
        }
        XCTAssertEqual(c.report.stamps.filled, 0, "hoja nueva al día siguiente")
        XCTAssertEqual(c.report.stamps.total, 7)
    }

    func testMomentsStay() throws {
        var c = try settled()
        for shop in ["general", "cafe", "nursery", "workshop", "bazaar"] { try c.do(.debugShop(shop)) }
        XCTAssertTrue(c.report.moments.allSatisfy { $0.at <= c.now })
        var seen: [String: Moment] = [:], acts = Set<String>(), kinds = Set<String>()
        for _ in 0..<160 {
            c.wait(6 * 3600)
            let list = c.report.moments
            XCTAssertEqual(list, list.sorted { $0.at > $1.at }); XCTAssertEqual(Set(list.map(\.id)).count, list.count)
            for one in list {
                XCTAssertLessThanOrEqual(one.at, c.now); XCTAssertNotNil(c.save.village?.friends[one.who])
                XCTAssertFalse(one.fans.contains(one.who)); XCTAssertNotNil(one.photo)
                if one.kind == "act" { acts.insert(one.who + "." + one.about["pose"]!) }
                kinds.insert(one.kind)
                // Lo publicado no cambia; solo pueden sumarse gustos.
                if var was = seen[one.id] { was.liked = one.liked; XCTAssertEqual(was.who, one.who); XCTAssertEqual(was.kind, one.kind); XCTAssertEqual(was.n, one.n) }
                seen[one.id] = one
            }
        }
        XCTAssertGreaterThan(seen.count, 60); XCTAssertGreaterThan(acts.count, 8); XCTAssertTrue(kinds.isSuperset(of: ["act", "sky"]), "\(kinds)")
    }

    func testLikes() throws {
        var c = try settled(); c.wait(2 * 86400)
        let id = try XCTUnwrap(c.report.moments.first).id, seeds = c.save.wallet.seeds
        try c.do(.like(id)); XCTAssertTrue(c.report.moments[0].liked); XCTAssertEqual(c.save.wallet.seeds, seeds, "gustar no da nada")
        try c.do(.like(id)); XCTAssertFalse(c.report.moments[0].liked)
        XCTAssertThrowsError(try c.do(.like("0.0")))
    }

    /// Una partida de antes del móvil se abre igual.
    func testOlderSaves() throws {
        var c = try settled(); try c.do(.stamp)
        var raw = try JSONSerialization.jsonObject(with: JSONEncoder().encode(c.save)) as! [String: Any], cozy = raw["cozy"] as! [String: Any]
        cozy["stamps"] = nil; cozy["liked"] = nil; raw["cozy"] = cozy
        c.save = try JSONDecoder().decode(GameSave.self, from: JSONSerialization.data(withJSONObject: raw))
        XCTAssertEqual(c.report.stamps.filled, 0); XCTAssertNoThrow(try c.do(.stamp))
    }
}
