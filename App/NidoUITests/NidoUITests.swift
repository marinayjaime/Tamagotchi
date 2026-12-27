import XCTest

final class NidoUITests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    private func launch(demo: Bool) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-nido-ui-test"] + (demo ? ["-nido-demo"] : []) + ["-AppleLanguages", "(es)"]
        app.launch()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 30))
        return app
    }

    private func capture(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testOnboardingCreatesTheEgg() throws {
        let app = launch(demo: false)
        let name = app.textFields["onboarding.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 15))
        capture(app, "01-alta")
        name.tap()
        name.typeText("Miga\n")
        app.buttons["onboarding.start"].tap()
        XCTAssertTrue(app.buttons["egg.warm"].waitForExistence(timeout: 20))
        sleep(2)
        capture(app, "02-huevo")
        app.buttons["egg.warm"].tap()
    }

    func testHomeCareLoopIn3D() throws {
        let app = launch(demo: true)
        XCTAssertTrue(app.buttons["action.feed"].waitForExistence(timeout: 30))
        sleep(3)
        capture(app, "03-casa")

        app.buttons["action.feed"].tap()
        let food = app.buttons["food.papilla_valle"]
        XCTAssertTrue(food.waitForExistence(timeout: 10))
        capture(app, "04-despensa")
        food.tap()
        sleep(5)
        capture(app, "05-comiendo")
        sleep(5)

        app.buttons["action.caress"].tap()
        sleep(1)
        capture(app, "06-caricia")

        app.buttons["hud.needs"].tap()
        XCTAssertTrue(app.buttons["sheet.close"].waitForExistence(timeout: 10))
        capture(app, "07-estado")
        app.buttons["sheet.close"].tap()

        app.buttons["action.place"].tap()
        sleep(4)
        capture(app, "08-jardin")
        app.buttons["action.place"].tap()
        sleep(2)
    }

    func testGalleryShowsModelsAndClips() throws {
        let app = launch(demo: true)
        XCTAssertTrue(app.buttons["hud.settings"].waitForExistence(timeout: 30))
        app.buttons["hud.settings"].tap()
        let gallery = app.buttons["debug.gallery"]
        var attempts = 0
        while !gallery.exists && attempts < 8 {
            app.swipeUp()
            attempts += 1
        }
        XCTAssertTrue(gallery.waitForExistence(timeout: 5))
        gallery.tap()
        XCTAssertTrue(app.buttons["gallery.next"].waitForExistence(timeout: 15))
        sleep(2)
        capture(app, "09-galeria-brumin")
        for _ in 0..<12 { app.buttons["gallery.next"].tap() }
        app.buttons["gallery.clip.Dance"].tap()
        sleep(2)
        capture(app, "10-galeria-baile")
    }
}
