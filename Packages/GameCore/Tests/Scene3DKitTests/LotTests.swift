import XCTest
import GameCore
@testable import Scene3DKit

/// Paquete en uso (`Art`): 33 criaturas y una parcela por bioma con dormitorio, cocina, baño y jardín.
final class LotTests: XCTestCase {
    func testEveryFormHasAModelWithAllItsClips() throws {
        let manifest = try JSONDecoder().decode(ArtManifest.self, from: Data(contentsOf: Pack.root.appendingPathComponent("manifest.json"))), catalog = try Catalog.load()
        XCTAssertEqual(Set(manifest.creatures.map(\.formID)), Set(catalog.forms.map(\.id)))
        XCTAssertEqual(Set(manifest.worlds.map(\.id)), Set(Pack.biomes.map { "lot_" + $0 }))
        for item in manifest.creatures {
            let model = try Pack.model(item.file)
            XCTAssertEqual(item.look, catalog.form(item.formID)?.look, item.formID)
            for clip in PetClip.allCases { XCTAssertGreaterThan(model.clips[clip.rawValue]?.duration ?? 0, 0, "\(item.formID) \(clip.rawValue)") }
        }
    }

    /// Desde la cama se llega andando a todos los rincones de los ocho hogares.
    func testEverySpotOfEveryHomeCanBeReached() throws {
        for biome in Pack.biomes {
            let layout = try XCTUnwrap(SceneLayout.lot(try Pack.lot(biome)), biome), nav = try Pack.ground(biome)
            var stands = [layout.bedApproach, layout.food, layout.water, layout.play, layout.bathApproach, layout.toiletApproach, layout.care, layout.kitchen] + layout.rests.values
            for place in [StagePlace.home, .kitchen, .care, .garden] {
                let spots = try XCTUnwrap(layout.spots[place])
                XCTAssertGreaterThanOrEqual(spots.count, 3, "\(biome) \(place)")
                stands += spots.map(\.stand)
            }
            for point in stands {
                let end = try XCTUnwrap(nav.path(from: layout.spawn, to: point, radius: 0.26).last)
                XCTAssertLessThan(end.groundDistance(to: point), 0.3, "\(biome): no llega a \(point)")
            }
        }
    }

    private func director(_ place: StagePlace, pet: Pet, form: String = "brumin", hatched: Bool = true) throws -> StageDirector {
        var director = StageDirector()
        director.setWorld(try Pack.lot(), place: place)
        director.setGround(try Pack.ground("mistwood"))
        director.addCreature(try Pack.creature(form), formID: form)
        if hatched { director.sync(pet: pet, snapshot: nil, catalog: try Catalog.load(), immediate: true) }
        return director
    }

    private func grown() throws -> (egg: Pet, born: Pet, form: String) {
        let engine = try GameEngine.standard(), start = Date(timeIntervalSince1970: 1_800_000_000), tz = TimeZone(identifier: "Europe/Madrid")!
        var save = engine.newGame(now: start, seed: 4, timeZoneID: tz.identifier)
        _ = try engine.perform(GameAction(id: UUID(), at: start, command: .createEgg(lineage: .brumal, name: "Miga", pronouns: "", caretakerName: "", careMode: .standard, bedtimeMinutes: 1320, wakeMinutes: 450)), on: &save, timeZone: tz)
        let egg = save.pet!
        _ = engine.reconcile(&save, to: start.addingTimeInterval(400), timeZone: tz)
        return (egg, save.pet!, save.pet!.formID!)
    }

    private struct Seen { var clips: [PetClip] = [], signals: [String] = [], during: [PetClip: V3] = [:] }
    private func watch(_ director: inout StageDirector, seconds: Float) -> Seen {
        var out = Seen()
        for _ in 0..<Int(seconds * 30) {
            out.signals += director.update(1 / 30)
            guard let actor = director.actor else { continue }
            if out.clips.last != actor.clip { out.clips.append(actor.clip) }
            out.during[actor.clip] = actor.position
            if !actor.isBusy { break }
        }
        return out
    }

    func testTheEggOpensBeforeTheCreatureIsBorn() throws {
        let pets = try grown()
        var director = try director(.home, pet: pets.egg, form: pets.form, hatched: false)
        director.sync(pet: pets.egg, snapshot: nil, catalog: try Catalog.load(), immediate: true)
        XCTAssertTrue(director.showsEgg)
        // Mientras incuba no hay modelos: se vuelve a pedir al nacer.
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertTrue(director.showsEgg, "el huevo espera al modelo")
        director.addCreature(try Pack.creature(pets.form), formID: pets.form)
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertFalse(director.showsEgg)
        XCTAssertEqual(try XCTUnwrap(director.actor).position.y, try XCTUnwrap(director.layout).bed.y, accuracy: 0.01, "nace en la cama")
        XCTAssertEqual(Array(watch(&director, seconds: 30).clips.prefix(3)), [.idle, .birth, .jump])
    }

    /// Cada cuidado se hace en su sitio, avisa a la escena y termina dando las gracias en el suelo.
    func testEveryCareHappensInItsPlaceAndIsThanked() throws {
        let pets = try grown(), layout = try XCTUnwrap(SceneLayout.lot(try Pack.lot()))
        let cares: [(GameEvent, PetClip, V3, [String])] = [
            (.bathed, .bathe, layout.bath, ["bath:on", "bath:off", "thanks:bath"]),
            (.usedToilet, .sit, layout.toilet, ["flush", "thanks:toilet"]),
            (.drank, .drink, layout.water, ["thanks:water"]),
            (.ate(foodID: "x", preference: .favorite, newlyDiscovered: false), .eat, layout.food, ["thanks:food"]),
            (.played(toyID: "x", strength: 1), .dance, layout.play, ["ball:on", "ball:off", "thanks:play"]),
        ]
        for place in [StagePlace.home, .garden] {
            for (event, clip, at, signals) in cares {
                var director = try director(place, pet: pets.born, form: pets.form)
                director.handle([event])
                let seen = watch(&director, seconds: 60)
                XCTAssertEqual(seen.signals, signals, "\(event)")
                let where_ = try XCTUnwrap(seen.during[clip], "\(event)")
                XCTAssertLessThan(where_.groundDistance(to: at), 0.3, "\(event)")
                XCTAssertEqual(where_.y, at.y, accuracy: 0.02, "\(event)")
                let actor = try XCTUnwrap(director.actor)
                XCTAssertFalse(actor.isBusy)
                XCTAssertEqual(actor.position.y, 0, accuracy: 0.02)
                XCTAssertLessThan(actor.position.groundDistance(to: try XCTUnwrap(layout.rests[place])), 0.4, "vuelve a su zona")
            }
        }
    }

    func testChangingAreaMakesItWalkThere() throws {
        let pets = try grown()
        var director = try director(.home, pet: pets.born, form: pets.form)
        for place in [StagePlace.kitchen, .garden, .care, .home] {
            let from = try XCTUnwrap(director.actor).position
            director.setArea(place)
            XCTAssertEqual(try XCTUnwrap(director.actor).position, from, "no se teletransporta")
            _ = watch(&director, seconds: 30)
            XCTAssertLessThan(try XCTUnwrap(director.actor).position.groundDistance(to: try XCTUnwrap(director.layout?.rests[place])), 0.4, "\(place)")
        }
    }

    /// Un paseo se deja a medias si hay un cuidado; un cuidado no se corta por tocar el suelo.
    func testCareInterruptsAStrollButNotTheOtherWayRound() throws {
        let pets = try grown()
        var director = try director(.home, pet: pets.born, form: pets.form)
        let bench = try XCTUnwrap(director.layout?.spots[.garden]?.first { $0.seat != nil })
        XCTAssertTrue(director.go(to: try XCTUnwrap(bench.seat)))
        for _ in 0..<20 { _ = director.update(1 / 30) }
        director.handle([.drank])
        XCTAssertFalse(director.go(to: V3(0, 0, 2)))
        let seen = watch(&director, seconds: 60)
        XCTAssertEqual(seen.signals, ["thanks:water"])
        XCTAssertFalse(seen.clips.contains(.sit))
        XCTAssertTrue(director.go(to: try XCTUnwrap(bench.seat)))
        let sat = watch(&director, seconds: 60)
        XCTAssertEqual(try XCTUnwrap(sat.during[.sit]).y, try XCTUnwrap(bench.seat).y, accuracy: 0.02)
        XCTAssertEqual(try XCTUnwrap(director.actor).position.y, 0, accuracy: 0.02)
    }

    func testTappingFindsTheFurniture() throws {
        let pets = try grown()
        let director = try director(.home, pet: pets.born, form: pets.form), layout = try XCTUnwrap(director.layout)
        XCTAssertEqual(director.tap(ground: layout.bed), .bed)
        XCTAssertEqual(director.tap(ground: layout.bath), .bath)
        XCTAssertEqual(director.tap(ground: layout.toilet), .toilet)
        XCTAssertEqual(director.tap(ground: layout.foodLook), .food)
        XCTAssertEqual(director.tap(ground: layout.waterLook), .water)
        XCTAssertEqual(director.tap(ground: layout.playLook), .toy)
        XCTAssertEqual(director.tap(ground: V3(2, 0, 2.6)), .floor)
    }

    func testSpeakingWithoutAGestureUsesTalk() throws {
        let pets = try grown()
        var director = try director(.home, pet: pets.born, form: pets.form)
        XCTAssertTrue(director.gesture("nada"))
        XCTAssertTrue(watch(&director, seconds: 6).clips.contains(.talk))
        XCTAssertTrue(director.gesture("Happy"))
        XCTAssertTrue(watch(&director, seconds: 6).clips.contains(.happy))
    }
}
