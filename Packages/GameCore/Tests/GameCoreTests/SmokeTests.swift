import XCTest
@testable import GameCore

final class SmokeTests: XCTestCase {
    func testLoads() throws {
        let engine = try GameEngine.standard()
        XCTAssertEqual(engine.balance.validate(), [])
        XCTAssertEqual(engine.catalog.validate(), [])
    }
}
