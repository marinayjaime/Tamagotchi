import XCTest
@testable import GameCore
@testable import Scene3DKit

private let frame: Float = 1 / 60

/// Ejecuta al actor hasta que vacía la cola o se agota el tiempo. Devuelve avisos y clips vistos.
@discardableResult
private func drive(_ actor: inout PetActor, seconds: Float, untilIdle: Bool = true) -> (signals: [String], clips: [PetClip]) {
    var signals: [String] = []
    var clips: [PetClip] = []
    var elapsed: Float = 0
    while elapsed < seconds {
        signals += actor.update(frame)
        if clips.last != actor.clip { clips.append(actor.clip) }
        elapsed += frame
        if untilIdle, !actor.isBusy { break }
    }
    return (signals, clips)
}

private func makeActor(seed: UInt64 = 7, form: String = "brumin", scene: StageScene? = nil) throws -> PetActor {
    let layout = try XCTUnwrap(SceneLayout.lot(try Pack.lot(), home: Pack.home))
    return PetActor(model: try Pack.creature(form), scene: scene ?? StageScene(id: "wait", at: layout.spawn), seed: seed)
}

final class ClipPlayerTests: XCTestCase {
    func testLoopWrapsAndOneShotStops() throws {
        let model = try Assets.cached("models/brumin.glb")
        var player = ClipPlayer(model: model)
        XCTAssertTrue(player.play("Idle", loop: true, fade: 0))
        for _ in 0..<1500 { player.update(frame) }
        XCTAssertLessThan(player.time, player.clipDuration)
        XCTAssertFalse(player.isFinished)
        XCTAssertTrue(player.play("Jump", loop: false))
        for _ in 0..<200 { player.update(frame) }
        XCTAssertTrue(player.isFinished)
        XCTAssertEqual(player.time, player.clipDuration, accuracy: 0.0001)
        XCTAssertFalse(player.play("NoExiste", loop: true))
        XCTAssertEqual(player.clipName, "Jump")
    }

    func testCrossFadeIsContinuous() throws {
        let model = try Assets.cached("models/brumin.glb")
        var player = ClipPlayer(model: model)
        player.play("Dance", loop: true, fade: 0)
        for _ in 0..<40 { player.update(frame) }
        let before = player.pose
        player.play("Sleep", loop: true, fade: 0.2)
        player.update(frame)
        let head = try XCTUnwrap(model.jointIndex(named: "head"))
        let a = before.locals[head].r, b = player.pose.locals[head].r
        let dot = abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)
        XCTAssertGreaterThan(dot, 0.995, "el cambio de clip no debe dar un salto brusco")
        for _ in 0..<30 { player.update(frame) }
        var target = model.restPose
        model.sample(try XCTUnwrap(model.clips["Sleep"]), at: player.time, into: &target)
        XCTAssertEqual(player.pose.locals[head].r.w, target.locals[head].r.w, accuracy: 0.0005)
    }

    func testBlinkOverlayOnlyTouchesTheEyes() throws {
        let model = try Assets.cached("models/brumin.glb")
        var plain = ClipPlayer(model: model), blinking = ClipPlayer(model: model)
        plain.play("Idle", loop: true, fade: 0); blinking.play("Idle", loop: true, fade: 0)
        blinking.overlay("Blink", jointsNamed: "eye_")
        for _ in 0..<12 { plain.update(frame); blinking.update(frame) }
        var changed: [String] = []
        for (index, joint) in model.joints.enumerated() where plain.pose.locals[index] != blinking.pose.locals[index] {
            changed.append(joint.name)
        }
        XCTAssertEqual(Set(changed), ["eye_L", "eye_R"])
    }
}

final class ActorTests: XCTestCase {
    func testStartsIdleWhereItIsPlaced() throws {
        var actor = try makeActor()
        XCTAssertEqual(actor.position, actor.scene.at)
        drive(&actor, seconds: 1, untilIdle: false)
        XCTAssertEqual(actor.clip, .idle)
        XCTAssertFalse(actor.isBusy)
    }

    /// La regla de NIDO: pase lo que pase, nadie se mueve de su sitio ni da un paso.
    func testNothingEverMovesIt() throws {
        let events: [GameEvent] = [.ate(foodID: "x", preference: .favorite, newlyDiscovered: false), .drank, .bathed, .usedToilet, .played(toyID: "x", strength: 1), .caressed(strength: 1), .leveledUp(level: 2), .cooked(food: "x"), .urge]
        for beats in [[], ["Idle:3", "Read:4", "cam", "Happy"], ["side", "Dance:2"]] {
            var actor = try makeActor(scene: StageScene(id: "a", at: V3(0.4, 0, -1), look: V3(0.4, 0, -3), beats: beats, hold: "book"))
            let at = actor.position
            for i in 0..<(60 * 90) {
                if i % 400 == 0 { actor.perform(PetChoreography.steps(for: events[i / 400 % events.count]), replacing: i % 800 == 0) }
                if i == 3000 { actor.setBase(.sad) }
                _ = actor.update(frame)
                XCTAssertEqual(actor.position, at)
                XCTAssertFalse([.walk, .run].contains(actor.clip))
                XCTAssertTrue(actor.pose.locals.allSatisfy { $0.t.x.isFinite && $0.r.w.isFinite && $0.s.x.isFinite })
            }
        }
    }

    /// Lo suyo se repite con pausas y sin soltar la herramienta; una frase lo interrumpe y luego sigue.
    func testItsSceneGoesOnAndOn() throws {
        var actor = try makeActor(scene: StageScene(id: "read", at: V3(0, 0, -1), beats: ["Read:3", "Happy"], hold: "book"))
        var read = 0, working = 0
        for _ in 0..<(60 * 60) { _ = actor.update(frame); if actor.clip == .read { read += 1 }; if actor.working { working += 1 } }
        XCTAssertGreaterThan(read, 60 * 12)
        XCTAssertGreaterThan(working, 60 * 58)
        XCTAssertTrue(actor.leisure); XCTAssertFalse(actor.occupied)
        actor.perform([.play(.talk, seconds: 1)])
        XCTAssertFalse(actor.leisure)
        for _ in 0..<(60 * 20) where !actor.leisure { _ = actor.update(frame) }
        XCTAssertTrue(actor.leisure, "vuelve a lo suyo")
    }

    func testItWakesUpInBed() throws {
        let bed = V3(-2, 0.5, -3)
        var actor = try makeActor()
        actor.place(StageScene(id: "sleep", at: bed, stand: V3(-1, 0, -3), asleep: true), base: .sleeping)
        drive(&actor, seconds: 5, untilIdle: false)
        XCTAssertEqual(actor.clip, .sleep); XCTAssertEqual(actor.position, bed)
        actor.setBase(.idle)
        XCTAssertEqual(drive(&actor, seconds: 20).clips.first, .wake)
        XCTAssertEqual(actor.position, bed, "se levanta al pasar la hoja, no andando")
    }

    func testEvolutionSignalsTheSwapOnceAndKeepsPlace() throws {
        var actor = try makeActor()
        let place = actor.position
        actor.perform(PetChoreography.steps(for: .evolved(from: "brumin", to: "hojuelo")))
        var signals: [String] = []
        var clips: [PetClip] = []
        for _ in 0..<(60 * 12) {
            let fired = actor.update(frame)
            signals += fired
            if clips.last != actor.clip { clips.append(actor.clip) }
            if fired.contains("swap:hojuelo") { actor.setModel(try Assets.cached("models/hojuelo.glb")) }
            if !actor.isBusy { break }
        }
        XCTAssertEqual(signals, ["swap:hojuelo"])
        XCTAssertEqual(clips, [.evolve, .happy, .idle])
        XCTAssertEqual(actor.position, place)
        XCTAssertEqual(actor.player.model.joints.first?.name, "hojuelo_ROOT")
    }

    func testEveryEngineEventMapsToClipsThatExist() throws {
        let actorModel = try Pack.creature("brumin")
        let events: [GameEvent] = [
            .eggCreated, .eggWarmed(remainingSeconds: 1), .hatched(formID: "brumin"),
            .ate(foodID: "x", preference: .neutral, newlyDiscovered: true), .refusedFood(reason: .full), .drank, .refusedWater,
            .caressed(strength: 1), .played(toyID: "x", strength: 1), .playedAlone, .bathed, .usedToilet, .accident(room: .den), .urge, .toiletPraised, .flushed, .messScooped(id: "x"), .messWiped(id: "x"),
            .roomCleaned(.den), .fellAsleep(kind: .night, automatic: true), .wokeUp(automatic: true), .lampChanged(on: true),
            .movedRoom(.washKitchen), .miniGameRewarded(gameID: "x", seeds: 1, xp: 1, newRecord: true),
            .bought(itemID: "x", quantity: 1, cost: 1), .xpGained(1), .leveledUp(level: 2), .stageChanged(.baby),
            .evolved(from: nil, to: "hojuelo"), .needBecameCritical(.satiety), .needRecovered(.satiety), .caretakerHelped,
            .becameGrave, .pulledThrough, .died, .saidGoodbye, .leftShelter, .pauseStarted, .pauseEnded, .settingsChanged, .clockAnomaly, .duplicateIgnored,
            .fellIll, .examined(tool: "x", clue: "y"), .checkupDone, .treated(remedy: "x", effective: true),
            .treated(remedy: "x", effective: false), .recovered(ailment: "x"), .brushed, .caredAtClinic, .habitLearned(.drink),
        ] + HabitID.allCases.map { .didHabit($0) }
            + ["gift", "dance", "explore", "greet", "practice"].map { .scene(id: $0, seeds: 0) }
        for event in events {
            for step in PetChoreography.steps(for: event) {
                if case let .play(clip, _) = step { XCTAssertNotNil(actorModel.clips[clip.rawValue], "\(event)"); XCTAssertFalse([.walk, .run].contains(clip), "\(event)") }
            }
        }
        for mood in PetMood.allCases { _ = PetChoreography.base(for: mood) }
        XCTAssertEqual(PetChoreography.base(for: .asleep), .sleeping)
        XCTAssertEqual(PetChoreography.base(for: .sick), .sick)
    }

    func testQueueIsBounded() throws {
        var actor = try makeActor(seed: 99)
        for _ in 0..<50 { actor.perform([.play(.happy, seconds: nil)]) }
        XCTAssertLessThanOrEqual(actor.steps.count, PetActor.maxQueue)
    }

    // MARK: Suelo donde colocar

    func testBlockedPlacesSettleNearby() throws {
        // Sala de 4 × 4 m con un mueble en medio.
        var free = [Bool](repeating: true, count: 40 * 40)
        for r in 18..<22 { for c in 0..<30 { free[r * 40 + c] = false } }
        let grid = try XCTUnwrap(NavGrid(x0: 0, z0: 0, cell: 0.1, cols: 40, rows: 40, free: free)), settled = grid.settle(V3(1, 0, 2), radius: 0.3)
        XCTAssertTrue(grid.isFree(settled, radius: 0.3))
        XCTAssertLessThan(settled.groundDistance(to: V3(1, 0, 2)), 0.7)
        XCTAssertNil(NavGrid(x0: 0, z0: 0, cell: 0.1, cols: 3, rows: 3, free: [true]))
    }
}
