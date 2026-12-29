import XCTest
@testable import GameCore
@testable import Scene3DKit

/// Paquete en uso (`Art`): 33 criaturas y una parcela por bioma con dormitorio, cocina, baño y jardín.
final class LotTests: XCTestCase {
    func testEveryFormHasAModelWithAllItsClips() throws {
        let manifest = try JSONDecoder().decode(ArtManifest.self, from: Data(contentsOf: Pack.root.appendingPathComponent("manifest.json"))), catalog = try Catalog.load()
        XCTAssertEqual(Set(manifest.creatures.map(\.formID)), Set(catalog.forms.map(\.id)))
        XCTAssertEqual(Set(manifest.worlds.map(\.id)), Set(Pack.biomes.map { "lot_" + $0 }))
        for item in manifest.creatures {
            let model = try Pack.model(item.file)
            if item.look != nil { XCTAssertEqual(item.look, catalog.form(item.formID)?.look, item.formID) }
            for clip in PetClip.allCases { XCTAssertGreaterThan(model.clips[clip.rawValue]?.duration ?? 0, 0, "\(item.formID) \(clip.rawValue)") }
        }
    }

    /// En cada rincón de los ocho hogares cabe alguien, cerca de donde marca su ancla.
    func testEverySpotOfEveryHomeHasRoom() throws {
        for biome in Pack.biomes {
            let layout = try XCTUnwrap(Pack.stage(biome).layout, biome), nav = try XCTUnwrap(Pack.stage(biome).nav)
            XCTAssertGreaterThanOrEqual(layout.spots.count, 20, biome)
            for zone in StagePlace.allCases { XCTAssertGreaterThanOrEqual(layout.spots.filter { $0.zone == zone }.count, 3, "\(biome) \(zone)") }
            for point in [layout.bedApproach] + layout.spots.map(\.stand) { XCTAssertLessThan(nav.settle(point, radius: 0.44).groundDistance(to: point), 0.3, "\(biome): no cabe en \(point)") }
        }
    }

    private func director(pet: Pet, form: String = "brumin", hatched: Bool = true) throws -> StageDirector {
        var director = try Pack.stage()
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
        var director = try director(pet: pets.egg, form: pets.form, hatched: false)
        director.sync(pet: pets.egg, snapshot: nil, catalog: try Catalog.load(), immediate: true)
        XCTAssertTrue(director.showsEgg)
        // Mientras incuba no hay modelos: se vuelve a pedir al nacer.
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertTrue(director.showsEgg, "el huevo espera al modelo")
        director.addCreature(try Pack.creature(pets.form), formID: pets.form)
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertFalse(director.showsEgg)
        XCTAssertEqual(try XCTUnwrap(director.actor).position.y, try XCTUnwrap(director.layout).bed.y, accuracy: 0.01, "nace en la cama")
        XCTAssertEqual(Array(watch(&director, seconds: 30).clips.prefix(2)), [.idle, .birth])
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false)
        XCTAssertTrue(director.stale, "de la cama sale al pasar la hoja")
        director.turn()
        XCTAssertFalse(director.stale)
        XCTAssertEqual(try XCTUnwrap(director.actor).position.y, 0, accuracy: 0.6)
    }

    private func sync(_ director: inout StageDirector, _ pet: Pet, doing: String? = nil, at place: String = "spawn", from: Date = Date(timeIntervalSince1970: 1_800_000_000), waiting: Bool = false, immediate: Bool = false, slot: Int = 0) throws {
        let activity = try doing.map { id in try XCTUnwrap(GameEngine.standard().balance.life.activities.first { $0.id == id }) }
        director.sync(pet: pet, snapshot: nil, catalog: try Catalog.load(), immediate: immediate, doing: doing.map { Doing(id: $0, place: place, plot: nil, what: nil, startedAt: from, endsAt: from.addingTimeInterval(1800)) }, activity: activity, waiting: waiting, slot: slot)
    }

    /// La regla de NIDO: se la mire lo que se la mire, no cambia de sitio. Lo nuevo avisa y espera a que se pase la hoja.
    func testNobodyMovesUntilThePageTurns() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        try sync(&director, pets.born, doing: "read", at: "sofa")
        director.turn()
        let first = try XCTUnwrap(director.actor).position
        for _ in 0..<(5 * 60 * 15) { XCTAssertFalse(director.update(1 / 15).contains("scene:turn")); XCTAssertEqual(director.actor?.position, first) }
        // Cambia lo que hace: sigue donde estaba, avisa una vez y solo aparece en el otro sitio al pasar la hoja.
        var warnings = 0
        for _ in 0..<4 {
            try sync(&director, pets.born, doing: "fish", at: "bridge")
            for _ in 0..<(30 * 15) { warnings += director.update(1 / 15).filter { $0 == "scene:turn" }.count; XCTAssertEqual(director.actor?.position, first); XCTAssertNotEqual(director.actor?.clip, .walk) }
        }
        XCTAssertGreaterThan(warnings, 0)
        XCTAssertTrue(director.stale)
        director.turn()
        let layout = try XCTUnwrap(director.layout)
        XCTAssertLessThan(try XCTUnwrap(director.actor).position.groundDistance(to: try XCTUnwrap(layout.place("bridge"))), 0.4)
        XCTAssertFalse(director.stale)
        XCTAssertEqual(director.job?.hold, "rod")
    }

    /// Lo mismo a la misma hora; otra cosa, u otro sitio, más tarde.
    func testLaterItIsFoundSomewhereElse() throws {
        let pets = try grown()
        var places = Set<String>()
        for slot in 0..<30 {
            var one = try director(pet: pets.born, form: pets.form), two = try director(pet: pets.born, form: pets.form)
            try sync(&one, pets.born, immediate: true, slot: slot); try sync(&two, pets.born, immediate: true, slot: slot)
            XCTAssertEqual(one.actor?.position, two.actor?.position)
            let at = try XCTUnwrap(one.actor).position
            XCTAssertLessThan(at.z, 1.62, "se la encuentra dentro de casa")
            places.insert("\(Int(at.x * 10)) \(Int(at.z * 10))")
        }
        XCTAssertGreaterThan(places.count, 5)
    }

    /// Reaccionar a algo no la lleva a ninguna parte.
    func testCaresHappenWhereItIs() throws {
        let pets = try grown()
        for (event, clip, signals) in [(GameEvent.drank, PetClip.drink, ["thanks:water"]), (.ate(foodID: "x", preference: .favorite, newlyDiscovered: false), .eat, ["thanks:food"]), (.played(toyID: "x", strength: 1), .dance, ["ball:on", "ball:off", "thanks:play"])] {
            var director = try director(pet: pets.born, form: pets.form)
            let at = director.actor?.position
            director.handle([event])
            let seen = watch(&director, seconds: 60)
            XCTAssertEqual(seen.signals.filter { !$0.hasPrefix("work:") && $0 != "scene:turn" }, signals, "\(event)")
            XCTAssertEqual(seen.during[clip], at, "\(event)")
        }
    }

    /// Una visita aparece al pasar la hoja, al lado y sin taparse, hace gestos en su sitio y desaparece con otra hoja.
    func testAGuestAppearsStaysPutAndIsGone() throws {
        for telling in [nil, Companion.Place.home, .garden] {
            let pets = try grown()
            var director = try director(pet: pets.born, form: pets.form)
            director.setCompanion("moka", form: "moka", host: false, telling: telling)
            try sync(&director, pets.born, waiting: true)
            XCTAssertEqual(director.missingCompanion, "moka")
            director.addCompanion(try Pack.creature("orelia"), formID: "moka", radius: 0.4)
            XCTAssertNil(director.missingCompanion)
            XCTAssertNil(director.companion, "no aparece de golpe a la vista")
            XCTAssertTrue(director.update(1 / 30).contains("scene:turn"))
            director.turn()
            let pet = try XCTUnwrap(director.actor).position, at = try XCTUnwrap(director.companion?.actor).position
            XCTAssertTrue(PetActor.apart(pet, at, yaw: director.restYaw), "\(pet) \(at)")
            if telling == .garden { XCTAssertGreaterThan(at.z, 1.6) } else { XCTAssertLessThan(at.z, 1.2) }
            for (act, mood, signal) in [(VisitAct.greet, "", "friend:hearts"), (.snack, "loved", "friend:loved"), (.play, "", "friend:hearts"), (.gift, "liked", "friend:hearts")] {
                director.handle([.friendAct(who: "moka", act: act, what: "", mood: mood, points: 1)])
                var signals: [String] = []
                for _ in 0..<(20 * 30) { signals += director.update(1 / 30); XCTAssertEqual(director.companion?.actor?.position, at); XCTAssertEqual(director.actor?.position, pet) }
                XCTAssertTrue(signals.contains(signal), "\(act): \(signals)")
            }
            director.setCompanion(nil, form: nil, host: false)
            for _ in 0..<60 { _ = director.update(1 / 30) }
            XCTAssertNotNil(director.companion, "se queda hasta que se pasa la hoja")
            director.turn()
            XCTAssertNil(director.companion)
        }
    }

    /// En las veintiuna láminas de Codex, cada cual en su sitio fijo y sin taparse, sea cual sea el rato.
    func testEveryPaintedPlaceHasItsFixedPlaces() throws {
        let engine = try GameEngine.standard(), pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        director.addCompanion(try Pack.creature("orelia"), formID: "moka", radius: 0.44)
        for (place, room) in engine.rooms.sorted(by: { $0.key < $1.key }) {
            director.setRoom(room, engine.catalog.home)
            var seen = Set<String>()
            for spot in 0..<3 {
                let act = Vignette(act: "tea\(spot)", hold: "cup", beats: ["Sip:3"], spot: spot, turn: spot)
                director.setCompanion(place, form: "moka", host: true, act: act)
                director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: true, act: act)
                let pet = try XCTUnwrap(director.actor).position, host = try XCTUnwrap(director.companion?.actor).position
                XCTAssertEqual(pet, V3(Float(room.visitor[0]), 0, Float(room.visitor[1])), place)
                XCTAssertTrue(PetActor.apart(pet, host, yaw: 0), "\(place) \(spot): \(pet) \(host)")
                seen.insert("\(host.x) \(host.z)")
            }
            XCTAssertEqual(seen.count, place.hasPrefix("home.") ? 3 : 1, place)
        }
    }

    /// Una frase no la pone a bañarse en mitad del salón.
    func testAGestureNeverBathesOutsideTheTub() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        for name in ["Bathe", "Eat", "Drink"] {
            XCTAssertTrue(director.gesture(name))
            let clips = watch(&director, seconds: 6).clips
            XCTAssertTrue(clips.contains(.talk)); XCTAssertFalse(clips.contains { [.bathe, .eat, .drink].contains($0) }, "\(clips)")
        }
    }

    /// Si se duerme mientras evoluciona, termina de cambiar y se va a la cama.
    func testFallingAsleepWhileEvolvingEndsInBed() throws {
        let pets = try grown(), engine = try GameEngine.standard(), tz = TimeZone(identifier: "Europe/Madrid")!, start = Date(timeIntervalSince1970: 1_800_000_000), catalog = try Catalog.load()
        var director = try director(pet: pets.born, form: pets.form), save = engine.newGame(now: start, seed: 4, timeZoneID: tz.identifier)
        let next = try XCTUnwrap(catalog.forms.first { $0.id != pets.form }).id
        director.addCreature(try Pack.creature(next), formID: next)
        save.pet = pets.born
        save.pet?.formID = next
        save.pet?.sleep = SleepState(isAsleep: true, kind: .nap, since: start.addingTimeInterval(400))
        let snapshot = try XCTUnwrap(engine.snapshot(of: save, at: start.addingTimeInterval(400), timeZone: tz))
        XCTAssertEqual(snapshot.mood, .asleep)
        director.sync(pet: save.pet, snapshot: snapshot, catalog: catalog, immediate: false)
        var warned = false
        for _ in 0..<(30 * 40) { if director.update(1 / 30).contains("scene:turn") { warned = true } }
        XCTAssertTrue(warned)
        director.turn(); _ = director.update(1 / 30)
        XCTAssertEqual(director.shownForm, next)
        XCTAssertEqual(director.actor?.clip, .sleep)
        XCTAssertEqual(director.actor?.position, director.layout?.bed)
    }

    func testSpeakingWithoutAGestureUsesTalk() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        XCTAssertTrue(director.gesture("nada"))
        XCTAssertTrue(watch(&director, seconds: 6).clips.contains(.talk))
        XCTAssertTrue(director.gesture("Happy"))
        XCTAssertTrue(watch(&director, seconds: 6).clips.contains(.happy))
    }
}
