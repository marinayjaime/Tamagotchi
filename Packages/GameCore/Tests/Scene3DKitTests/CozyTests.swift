import XCTest
import GameCore
@testable import Scene3DKit

/// Paquete Cozy V2 (`ArtDirectionV2`), leído desde la raíz del repositorio.
final class CozyTests: XCTestCase {
    private static let root = Assets.root.deletingLastPathComponent().appendingPathComponent("ArtDirectionV2")
    private struct Pack: Decodable {
        struct Item: Decodable { var file: String; var formID: String?; var id: String?; var look: CreatureLook? }
        var creatures: [Item], worlds: [Item], props: [Item]
    }

    private func pack() throws -> Pack {
        try JSONDecoder().decode(Pack.self, from: Data(contentsOf: Self.root.appendingPathComponent("manifest.json")))
    }

    private func model(_ file: String) throws -> Model3D {
        try Model3D.load(glb: Data(contentsOf: Self.root.appendingPathComponent(file)), geometry: false)
    }

    private static let biomes = ["mistwood", "dewmeadow", "pearlcove", "starlitgrove", "cloudisles", "amberwood", "snowlantern", "crystaloasis"]

    func testEveryFormHasACozyModelWithAllItsClips() throws {
        let pack = try pack(), catalog = try Catalog.load()
        XCTAssertEqual(Set(pack.creatures.compactMap(\.formID)), Set(catalog.forms.map(\.id)))
        for item in pack.creatures {
            let model = try model(item.file), id = item.formID!
            XCTAssertEqual(item.look, catalog.form(id)?.look, id)
            for clip in PetClip.allCases { XCTAssertGreaterThan(model.clips[clip.rawValue]?.duration ?? 0, 0, "\(id) \(clip.rawValue)") }
        }
    }

    func testEveryBiomeHasHomeGardenAndCareRooms() throws {
        let worlds = Dictionary(uniqueKeysWithValues: try pack().worlds.map { ($0.id!, $0.file) })
        for biome in Self.biomes {
            let home = try XCTUnwrap(SceneLayout.home(try model(try XCTUnwrap(worlds["home_\(biome)"])))), care = try XCTUnwrap(SceneLayout.care(try model(try XCTUnwrap(worlds["care_\(biome)"]))))
            XCTAssertNotNil(SceneLayout.garden(try model(try XCTUnwrap(worlds["garden_\(biome)"]))))
            XCTAssertNotNil(home.bed, biome)
            XCTAssertNil(care.bed, "\(biome): en el baño no se duerme")
            let bath = try XCTUnwrap(care.bath), approach = try XCTUnwrap(care.bathApproach)
            XCTAssertGreaterThan(bath.y, care.spawn.y + 0.1)
            XCTAssertEqual(approach.groundDistance(to: bath), 1.15, accuracy: 0.01)
            XCTAssertNotNil(care.toilet)
        }
    }

    private func director(_ place: StagePlace, pet: inout Pet, form: String = "brumin", hatched: Bool = true) throws -> StageDirector {
        var director = StageDirector()
        let pack = try pack()
        director.setWorld(try model(pack.worlds.first { $0.id == "\(place.rawValue)_mistwood" }!.file), place: place)
        director.addCreature(try model(pack.creatures.first { $0.formID == form }!.file), formID: form)
        if hatched { director.sync(pet: pet, snapshot: nil, catalog: try Catalog.load(), immediate: true) }
        return director
    }

    private func grown() throws -> (egg: Pet, born: Pet, form: String) {
        let engine = try GameEngine.standard(), start = Date(timeIntervalSince1970: 1_800_000_000), tz = TimeZone(identifier: "Europe/Madrid")!
        var save = engine.newGame(now: start, seed: 4, timeZoneID: tz.identifier)
        _ = try engine.perform(GameAction(id: UUID(), at: start, command: .createEgg(lineage: .brumal, name: "Miga", pronouns: "", caretakerName: "", careMode: .standard, bedtimeMinutes: 1320, wakeMinutes: 450)), on: &save, timeZone: tz).get()
        let egg = save.pet!
        _ = engine.reconcile(&save, to: start.addingTimeInterval(400), timeZone: tz)
        return (egg, save.pet!, save.pet!.formID!)
    }

    private func clips(_ director: inout StageDirector, seconds: Float) -> (clips: [PetClip], signals: [String], highest: Float) {
        var out: [PetClip] = [], signals: [String] = [], highest: Float = 0
        for _ in 0..<Int(seconds * 30) {
            signals += director.update(1 / 30)
            guard let actor = director.actor else { continue }
            if out.last != actor.clip { out.append(actor.clip) }
            if actor.clip == .bathe { highest = max(highest, actor.position.y) }
            if !actor.isBusy { break }
        }
        return (out, signals, highest)
    }

    func testTheEggOpensBeforeTheCreatureIsBorn() throws {
        var pets = try grown()
        var director = try director(.home, pet: &pets.egg, form: pets.form, hatched: false)
        director.sync(pet: pets.egg, snapshot: nil, catalog: try Catalog.load(), immediate: true)
        XCTAssertTrue(director.showsEgg)
        // Mientras incuba no hay modelos: se vuelve a pedir al nacer.
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertTrue(director.showsEgg, "el huevo espera al modelo")
        director.addCreature(try model("models/\(pets.form).glb"), formID: pets.form)
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertFalse(director.showsEgg)
        XCTAssertEqual(try XCTUnwrap(director.actor).position.y, try XCTUnwrap(director.layout?.bed).y, accuracy: 0.01, "nace en la cama")
        let seen = clips(&director, seconds: 30)
        XCTAssertEqual(Array(seen.clips.prefix(3)), [.idle, .birth, .jump])
    }

    func testBathHappensInsideTheTubAndTheCreatureComesBack() throws {
        for place in [StagePlace.care, .home] {
            var pets = try grown()
            var director = try director(place, pet: &pets.born, form: pets.form)
            director.handle([.bathed])
            let seen = clips(&director, seconds: 40)
            XCTAssertEqual(seen.signals, ["bath:on", "bath:off"])
            XCTAssertEqual(seen.highest, director.layout!.bath!.y, accuracy: 0.01)
            XCTAssertEqual(try XCTUnwrap(director.actor).position.y, director.layout!.spawn.y, accuracy: 0.02)
        }
    }

    func testSpeakingWithoutAGestureUsesTalk() throws {
        var pets = try grown()
        var director = try director(.home, pet: &pets.born, form: pets.form)
        XCTAssertTrue(director.gesture("nada"))
        XCTAssertTrue(clips(&director, seconds: 6).clips.contains(.talk))
        XCTAssertTrue(director.gesture("Happy"))
        XCTAssertTrue(clips(&director, seconds: 6).clips.contains(.happy))
    }
}
