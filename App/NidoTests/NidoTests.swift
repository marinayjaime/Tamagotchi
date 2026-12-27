import XCTest
import GameCore
@testable import Nido

final class NidoTests: XCTestCase {
    func testContentLoadsInsideTheAppBundle() throws {
        let engine = try GameEngine.standard()
        XCTAssertEqual(engine.balance.validate(), [])
        XCTAssertEqual(engine.catalog.validate(), [])
    }
}
