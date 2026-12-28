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
            if item.look != nil { XCTAssertEqual(item.look, catalog.form(item.formID)?.look, item.formID) }
            for clip in PetClip.allCases { XCTAssertGreaterThan(model.clips[clip.rawValue]?.duration ?? 0, 0, "\(item.formID) \(clip.rawValue)") }
        }
    }

    /// Desde la cama se llega andando a todos los rincones de los ocho hogares.
    func testEverySpotOfEveryHomeCanBeReached() throws {
        for biome in Pack.biomes {
            let layout = try XCTUnwrap(Pack.stage(biome).layout, biome), nav = try XCTUnwrap(Pack.stage(biome).nav)
            var stands = [layout.bedApproach, layout.food, layout.water, layout.play, layout.bathApproach, layout.toiletApproach, layout.care, layout.kitchen]
            for zone in StagePlace.allCases {
                let spots = layout.spots.filter { $0.zone == zone }
                XCTAssertGreaterThanOrEqual(spots.count, 3, "\(biome) \(zone)")
                stands += spots.map(\.stand)
            }
            XCTAssertGreaterThanOrEqual(layout.spots.count, 20, biome)
            for point in stands {
                let end = try XCTUnwrap(nav.path(from: layout.spawn, to: point, radius: 0.44).last)
                XCTAssertLessThan(end.groundDistance(to: point), 0.3, "\(biome): no llega a \(point)")
            }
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

    /// Si la llaman a comer mientras celebra algo, va a comer: la orden no se pierde en la cola.
    func testCareComesBeforeCelebrations() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        for _ in 0..<20 { director.handle([.leveledUp(level: 2), .needRecovered(.hygiene)]) }
        XCTAssertGreaterThan(director.actor?.steps.count ?? 0, 20)
        director.handle([.ate(foodID: "x", preference: .neutral, newlyDiscovered: false), .leveledUp(level: 3)])
        guard case .move? = director.actor?.steps.first else { return XCTFail("tendría que ir al plato") }
        // Un segundo cuidado espera su turno en vez de cortar el primero.
        director.handle([.drank])
        let clips = watch(&director, seconds: 60).clips
        let eat = try XCTUnwrap(clips.firstIndex(of: .eat)), drink = try XCTUnwrap(clips.firstIndex(of: .drink))
        XCTAssertLessThan(eat, drink)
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
        XCTAssertEqual(Array(watch(&director, seconds: 30).clips.prefix(3)), [.idle, .birth, .jump])
    }

    /// Cada cuidado se hace en su sitio, avisa a la escena y termina dando las gracias en el suelo.
    func testEveryCareHappensInItsPlaceAndIsThanked() throws {
        let pets = try grown(), layout = try XCTUnwrap(SceneLayout.lot(try Pack.lot(), home: Pack.home))
        let cares: [(GameEvent, PetClip, V3, [String])] = [
            (.bathed, .bathe, layout.bath, ["bath:on", "bath:off", "thanks:bath"]),
            (.usedToilet, .sit, layout.toilet, ["flush", "thanks:toilet"]),
            (.drank, .drink, layout.water, ["thanks:water"]),
            (.ate(foodID: "x", preference: .favorite, newlyDiscovered: false), .eat, layout.food, ["thanks:food"]),
            (.played(toyID: "x", strength: 1), .dance, layout.play, ["ball:on", "ball:off", "thanks:play"]),
        ]
        for (event, clip, at, signals) in cares {
            var director = try director(pet: pets.born, form: pets.form)
            director.handle([event])
            let seen = watch(&director, seconds: 60)
            XCTAssertEqual(seen.signals, signals, "\(event)")
            let where_ = try XCTUnwrap(seen.during[clip], "\(event)")
            XCTAssertLessThan(where_.groundDistance(to: at), 0.3, "\(event)")
            XCTAssertEqual(where_.y, at.y, accuracy: 0.02, "\(event)")
            let actor = try XCTUnwrap(director.actor)
            XCTAssertFalse(actor.isBusy)
            XCTAssertEqual(actor.position.y, 0, accuracy: 0.02)
        }
    }

    /// Nadie le dice adónde ir: en un cuarto de hora ha pasado por toda la casa y el jardín, siempre andando.
    func testItLivesOnItsOwnAllOverTheLot() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form), last = try XCTUnwrap(director.actor).position, still: Float = 0, longest: Float = 0
        var visited = Set<String>(), zones = Set<StagePlace>()
        let layout = try XCTUnwrap(director.layout)
        for _ in 0..<(15 * 60 * 15) {
            _ = director.update(1 / 15)
            let actor = try XCTUnwrap(director.actor)
            XCTAssertLessThan(actor.position.groundDistance(to: last), 0.45, "no se teletransporta: \(last) → \(actor.position) \(actor.clip) \(actor.steps.count)")
            still = actor.isBusy ? 0 : still + 1 / 15
            longest = max(longest, still)
            last = actor.position
            for spot in layout.spots where spot.stand.groundDistance(to: actor.position) < 0.3 { visited.insert(spot.id); zones.insert(spot.zone) }
        }
        XCTAssertEqual(zones, Set(StagePlace.allCases))
        XCTAssertGreaterThanOrEqual(visited.count, 14, "\(visited.sorted())")
        XCTAssertLessThan(longest, 5, "nunca se queda parada mucho rato")
    }

    /// De visita, la nuestra no se queda delante de quien recibe.
    func testAVisitDoesNotHideTheHost() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        director.setCompanion("moka", form: "orelia", host: true, fresh: true)
        director.addCompanion(try Pack.creature("orelia"), formID: "orelia", radius: 0.4)
        var hidden = 0, frames = 0
        director.sync(pet: pets.born, snapshot: nil, catalog: try Catalog.load(), immediate: false, homely: true)
        var out = 0
        for _ in 0..<(5 * 60 * 15) {
            _ = director.update(1 / 15)
            let a = try XCTUnwrap(director.actor), b = try XCTUnwrap(director.companion?.actor)
            if a.position.z > 1.8 || b.position.z > 1.8 { out += 1 }
            guard !a.isBusy || a.leisure else { continue }
            frames += 1
            if !PetActor.apart(a.position, b.position, yaw: director.restYaw) { hidden += 1 }
        }
        XCTAssertGreaterThan(frames, 1000)
        XCTAssertLessThan(Double(hidden) / Double(frames), 0.12, "solo de paso")
        XCTAssertEqual(out, 0, "nadie se va al jardín, que desde aquí no se ve")
    }

    /// Una visita entra por el jardín, saluda, pasa el rato sin meterse dentro de nadie y se marcha andando.
    func testAGuestComesSharesTheHouseAndLeaves() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        director.setCompanion("moka", form: "orelia", host: false, fresh: true)
        XCTAssertEqual(director.missingCompanion, "orelia")
        director.addCompanion(try Pack.creature("orelia"), formID: "orelia", radius: 0.4)
        XCTAssertNil(director.missingCompanion)
        XCTAssertGreaterThan(try XCTUnwrap(director.companion?.actor).position.z, 5, "llega por el jardín")
        var front: Float = 9
        for _ in 0..<(14 * 30) { _ = director.update(1 / 30); front = min(front, director.companion?.actor?.position.z ?? 9) }
        XCTAssertLessThan(front, 2, "ha llegado a la puerta")
        // Cada gesto las junta y las dos responden.
        for (act, mood, signal) in [(VisitAct.greet, "", "friend:hearts"), (.snack, "loved", "friend:loved"), (.play, "", "friend:hearts"), (.gift, "liked", "friend:hearts")] {
            director.handle([.friendAct(who: "moka", act: act, what: "", mood: mood, points: 1)])
            var signals: [String] = [], nearest: Float = 9
            for _ in 0..<(25 * 30) {
                signals += director.update(1 / 30)
                guard let a = director.actor, let b = director.companion?.actor else { continue }
                if a.position.y < 0.1, b.position.y < 0.1 { nearest = min(nearest, a.position.groundDistance(to: b.position)) }
            }
            XCTAssertTrue(signals.contains(signal), "\(act): \(signals)")
            XCTAssertLessThan(nearest, 1.6, "\(act): se acercan")
        }
        // Pillándolas en cualquier momento y sitio, siempre acaban juntándose.
        for n in 0..<40 {
            for _ in 0..<(137 + n * 53 % 400) { _ = director.update(1 / 30) }
            let from = director.companion!.actor!, pet = director.actor!
            director.handle([.friendAct(who: "moka", act: .greet, what: "", mood: "", points: 1)])
            var met = false, last: [PetClip] = []
            for _ in 0..<(25 * 30) where !met { met = director.update(1 / 30).contains("friend:hearts"); let c = director.companion!.actor!; if last.last != c.clip { last.append(c.clip) } }
            XCTAssertTrue(met, "\(n): \(from.position) \(from.clip) con \(pet.position) \(pet.clip) → \(director.companion!.actor!.position) \(last)")
        }
        var overlaps = 0, frames = 0, spread = Set<String>()
        for _ in 0..<(10 * 60 * 15) {
            _ = director.update(1 / 15)
            let a = try XCTUnwrap(director.actor), b = try XCTUnwrap(director.companion?.actor)
            frames += 1
            if abs(a.position.y - b.position.y) < 0.3, a.position.groundDistance(to: b.position) < (a.radius + b.radius) * 0.75 { overlaps += 1 }
            for spot in b.layout.spots where spot.stand.groundDistance(to: b.position) < 0.3 { spread.insert(spot.id) }
        }
        XCTAssertLessThan(Double(overlaps) / Double(frames), 0.005, "casi nunca se rozan: \(overlaps) de \(frames)")
        XCTAssertGreaterThan(spread.count, 7)
        director.setCompanion(nil, form: nil, host: false, fresh: false)
        var gone = false
        for _ in 0..<(40 * 30) where !gone { gone = director.update(1 / 30).contains("friend:gone") }
        XCTAssertTrue(gone)
        XCTAssertNil(director.companion)
    }

    /// Si le falta algo se acerca a ese sitio, para que se note.
    func testItGoesToWhatItNeeds() throws {
        let pets = try grown(), engine = try GameEngine.standard(), tz = TimeZone(identifier: "Europe/Madrid")!, start = Date(timeIntervalSince1970: 1_800_000_000)
        var director = try director(pet: pets.born, form: pets.form)
        var save = engine.newGame(now: start, seed: 4, timeZoneID: tz.identifier)
        save.pet = pets.born
        for need in NeedKind.allCases { save.pet?.needs[need] = 90 }
        save.pet?.needs[.hydration] = 8
        let snapshot = try XCTUnwrap(engine.snapshot(of: save, at: start.addingTimeInterval(400), timeZone: tz))
        XCTAssertEqual(snapshot.mood, .thirsty)
        director.sync(pet: save.pet, snapshot: snapshot, catalog: try Catalog.load(), immediate: false)
        let water = try XCTUnwrap(director.layout).water
        var near = Float.infinity
        for _ in 0..<(60 * 30) { _ = director.update(1 / 30); near = min(near, try XCTUnwrap(director.actor).position.groundDistance(to: water)) }
        XCTAssertLessThan(near, 0.4)
    }

    /// Un entretenimiento se deja a medias si hay un cuidado.
    func testCareInterruptsAPastime() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form)
        for _ in 0..<(30 * 240) where !(director.actor?.leisure ?? false) || director.actor?.clip != .walk { _ = director.update(1 / 30) }
        XCTAssertTrue(try XCTUnwrap(director.actor).leisure)
        director.handle([.drank])
        XCTAssertFalse(try XCTUnwrap(director.actor).leisure)
        XCTAssertEqual(watch(&director, seconds: 60).signals, ["thanks:water"])
    }

    /// Si deja la pelota a medias para atender un cuidado, la pelota vuelve a su sitio.
    func testAnInterruptedBallIsPutAway() throws {
        let pets = try grown()
        var director = try director(pet: pets.born, form: pets.form), signals: [String] = []
        for _ in 0..<(30 * 900) where !signals.contains("ball:on") { signals += director.update(1 / 30) }
        XCTAssertEqual(signals, ["ball:on"])
        director.handle([.drank])
        XCTAssertEqual(watch(&director, seconds: 60).signals, ["ball:off", "thanks:water"])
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
        for _ in 0..<(30 * 40) { _ = director.update(1 / 30) }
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
