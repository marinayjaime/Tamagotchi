import XCTest
import SceneKit
import GameCore
import Scene3DKit
@testable import Nido

@MainActor
final class NidoTests: XCTestCase {
    private func makeStore() throws -> GameStore {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("nido-test-\(UUID().uuidString)")
        return try GameStore(directory: directory, clock: OffsetClock(offset: 0), seed: 11)
    }

    /// Partida con la criatura ya nacida y despierta.
    private func makeHatchedStore() throws -> GameStore {
        let store = try makeStore()
        store.send(.createEgg(lineage: .brumal, name: "Miga", pronouns: "", caretakerName: "", careMode: .serene,
                              bedtimeMinutes: 22 * 60, wakeMinutes: 7 * 60 + 30), silent: true)
        store.timeTravel(400)
        if store.save.pet?.sleep.isAsleep == true { store.send(.wake, silent: true) }
        XCTAssertEqual(store.save.pet?.hasHatched, true)
        return store
    }

    private func run(_ stage: Stage3D, seconds: Double) {
        let renderer = SCNRenderer(device: nil, options: nil)
        renderer.scene = stage.scene
        var time = 100.0
        stage.renderer(renderer, updateAtTime: time)
        for _ in 0..<Int(seconds * 30) {
            time += 1.0 / 30
            stage.renderer(renderer, updateAtTime: time)
        }
    }

    /// Avanza la escena hasta que la criatura termina lo que tenía en cola.
    private func runUntilIdle(_ stage: Stage3D, limit: Double = 60) {
        var elapsed = 0.0
        while elapsed < limit {
            run(stage, seconds: 0.25)
            elapsed += 0.25
            if !stage.debugState.busy { return }
        }
    }

    func testContentLoadsInsideTheAppBundle() throws {
        let engine = try GameEngine.standard()
        XCTAssertEqual(engine.balance.validate(), [])
        XCTAssertEqual(engine.catalog.validate(), [])
    }

    func testAll33ModelsAndBothWorldsAreInTheBundle() throws {
        let engine = try GameEngine.standard()
        let library = AssetLibrary.shared
        XCTAssertEqual(library.manifest?.creatures.count, 33)
        for form in engine.catalog.forms {
            XCTAssertNotNil(library.creatureURL(form.id), "falta el modelo de \(form.id)")
        }
        XCTAssertNotNil(library.world("home"))
        XCTAssertNotNil(library.world("garden"))
    }

    func testEveryModelBuildsSceneKitNodesWithItsClips() throws {
        let engine = try GameEngine.standard()
        var worstLoad = 0.0, totalLoad = 0.0, maxDrawCalls = 0
        for form in engine.catalog.forms {
            let start = Date()
            let model = try XCTUnwrap(AssetLibrary.shared.creature(form.id), form.id)
            let node = ModelNode(model: model)
            let elapsed = Date().timeIntervalSince(start) * 1000
            worstLoad = max(worstLoad, elapsed)
            totalLoad += elapsed
            maxDrawCalls = max(maxDrawCalls, node.drawCalls)
            XCTAssertEqual(model.clips.count, 19, form.id)
            XCTAssertGreaterThan(node.drawCalls, 0)
            var player = ClipPlayer(model: model)
            for clip in PetClip.allCases {
                XCTAssertTrue(player.play(clip.rawValue, loop: clip.loops, fade: 0), "\(form.id) \(clip.rawValue)")
                player.update(0.2)
                node.apply(player.pose)
            }
            node.apply(GeneticTint(look: form.look, genome: nil))
            XCTAssertNotNil(node.diffuseColor(role: "Skin"))
        }
        print(String(format: "NIDO-PERF carga de 33 modelos (simulador): media %.1f ms, peor %.1f ms, máx. %d lotes por criatura",
                     totalLoad / 33, worstLoad, maxDrawCalls))
    }

    func testStageShowsThePetAndNeverChangesTheGame() throws {
        let store = try makeHatchedStore()
        let stage = Stage3D()
        XCTAssertFalse(stage.assetsMissing)
        stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: true)
        XCTAssertEqual(stage.debugState.form, store.save.pet?.formID)
        let before = store.save
        stage.handle([.ate(foodID: "papilla_valle", preference: .liked, newlyDiscovered: false), .caressed(strength: 1), .bathed])
        XCTAssertTrue(stage.debugState.busy)
        runUntilIdle(stage)
        XCTAssertFalse(stage.debugState.busy)
        XCTAssertEqual(stage.debugState.clip, "Idle")
        XCTAssertEqual(store.save, before, "la escena 3D no debe tocar la partida")
        print(String(format: "NIDO-PERF casa: %d lotes y %d triángulos; criatura: %d lotes y %d triángulos; carga del escenario %.0f ms",
                     stage.stats.worldDrawCalls, stage.stats.worldTriangles, stage.stats.creatureDrawCalls,
                     stage.stats.creatureTriangles, stage.stats.loadMs))
    }

    func testFeedingThroughTheEngineIsRepresentedOnce() throws {
        let store = try makeHatchedStore()
        store.send(.debugSetNeed(.satiety, 30), silent: true)
        let stage = Stage3D()
        stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: true)
        let satietyBefore = try XCTUnwrap(store.save.pet).needs[.satiety]
        let events = try store.send(.feed(foodID: "papilla_valle"), silent: true).get()
        stage.handle(events)
        let satietyAfter = try XCTUnwrap(store.save.pet).needs[.satiety]
        XCTAssertGreaterThan(satietyAfter, satietyBefore)
        run(stage, seconds: 20)
        XCTAssertEqual(try XCTUnwrap(store.save.pet).needs[.satiety], satietyAfter, "animar no vuelve a alimentar")
    }

    func testSleepAndPlaceChangeKeepTheCharacter() throws {
        let store = try makeHatchedStore()
        let stage = Stage3D()
        stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: true)
        let form = stage.debugState.form
        stage.setPlace(.garden)
        XCTAssertEqual(stage.place, .garden)
        run(stage, seconds: 2)
        XCTAssertEqual(stage.debugState.form, form)
        stage.setPlace(.home)
        store.send(.debugSetNeed(.energy, 10), silent: true)
        if case .success = store.send(.startSleep, silent: true) {
            stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: false)
            runUntilIdle(stage)
            run(stage, seconds: 0.5)
            XCTAssertEqual(stage.debugState.clip, "Sleep")
        }
        XCTAssertEqual(stage.debugState.form, form)
    }

    func testEvolutionSwapsTheModelAndSurvivesRestart() throws {
        let store = try makeHatchedStore()
        let stage = Stage3D()
        stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: true)
        let first = try XCTUnwrap(stage.debugState.form)
        // Avanza días hasta que el motor decida una evolución.
        var evolved: String?
        for _ in 0..<40 {
            store.timeTravel(12 * 3600)
            store.send(.debugSetNeed(.satiety, 80), silent: true)
            if let form = store.save.pet?.formID, form != first { evolved = form; break }
        }
        let target = try XCTUnwrap(evolved, "el motor no evolucionó en 20 días")
        stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: false)
        XCTAssertEqual(stage.debugState.form, first, "el modelo cambia al terminar el clip Evolve")
        run(stage, seconds: 8)
        let expectation = expectation(description: "cambio de modelo")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { expectation.fulfill() }
        wait(for: [expectation], timeout: 5)
        XCTAssertEqual(stage.debugState.form, target)

        // Tras cerrar y abrir: una escena nueva muestra la forma guardada sin repetir nada.
        let xpBefore = store.save.pet?.totalXP
        let reopened = Stage3D()
        reopened.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: true)
        XCTAssertEqual(reopened.debugState.form, target)
        XCTAssertEqual(store.save.pet?.totalXP, xpBefore)
    }

    func testExportAndImportKeepFormAndGenome() throws {
        let store = try makeHatchedStore()
        let pet = try XCTUnwrap(store.save.pet)
        let backup = try store.session.exportBackup()
        store.startOver()
        XCTAssertNil(store.save.pet)
        XCTAssertTrue(store.importBackup(backup))
        XCTAssertEqual(store.save.pet?.formID, pet.formID)
        XCTAssertEqual(store.save.pet?.genome, pet.genome)
        XCTAssertEqual(store.save.pet?.id, pet.id)
        let stage = Stage3D()
        stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: true)
        XCTAssertEqual(stage.debugState.form, pet.formID)
    }

    func testInterfaceTextsExistInBothLanguages() {
        for code in ["es", "en"] {
            L10n.code = code
            for key in ["action.feed", "needs.title", "mood.happy", "stage.newborn", "food.papilla_valle", "settings.title"] {
                XCTAssertTrue(L10n.has(key), "\(code): \(key)")
            }
        }
        L10n.code = "es"
        XCTAssertEqual(L("hud.level", "3"), "Nivel 3")
    }
}
