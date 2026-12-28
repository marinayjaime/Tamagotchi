import XCTest
import GameCore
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

private func makeActor(seed: UInt64 = 7, form: String = "brumin") throws -> PetActor {
    let layout = try XCTUnwrap(SceneLayout.lot(try Pack.lot(), home: Pack.home))
    var actor = PetActor(model: try Pack.creature(form), layout: layout, seed: seed)
    actor.wanders = false
    return actor
}

final class ClipPlayerTests: XCTestCase {
    func testLoopWrapsAndOneShotStops() throws {
        let model = try Assets.cached("models/brumin.glb")
        var player = ClipPlayer(model: model)
        XCTAssertTrue(player.play("Walk", loop: true, fade: 0))
        for _ in 0..<150 { player.update(frame) }
        XCTAssertLessThan(player.time, 1.0)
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
    func testStartsIdleAtSpawn() throws {
        var actor = try makeActor()
        XCTAssertEqual(actor.position, actor.layout.spawn)
        drive(&actor, seconds: 1, untilIdle: false)
        XCTAssertEqual(actor.clip, .idle)
        XCTAssertFalse(actor.isBusy)
    }

    func testFeedingWalksToTheTableEatsAndComesBack() throws {
        var actor = try makeActor()
        let layout = actor.layout
        actor.perform(PetChoreography.steps(for: .ate(foodID: "x", preference: .favorite, newlyDiscovered: false),
                                            layout: layout))
        var reachedTable = false
        var clips: [PetClip] = []
        for _ in 0..<(60 * 30) {
            _ = actor.update(frame)
            if clips.last != actor.clip { clips.append(actor.clip) }
            if actor.clip == .eat {
                reachedTable = true
                XCTAssertLessThan(actor.position.groundDistance(to: layout.food), 0.05)
            }
            if !actor.isBusy { break }
        }
        XCTAssertTrue(reachedTable)
        XCTAssertTrue([.walk, .run].contains(clips.first))
        XCTAssertEqual(Array(clips.dropFirst()), [.eat, .happy, .idle], "va andando y se queda donde está: no vuelve a ningún sitio fijo")
        XCTAssertLessThan(actor.position.groundDistance(to: layout.food), 0.05)
        XCTAssertEqual(actor.position.y, layout.spawn.y, accuracy: 0.001, "los pies siguen en el suelo")
    }

    func testSleepClimbsOnTheBedAndWakingComesDown() throws {
        var actor = try makeActor()
        let bed = actor.layout.bed
        actor.setBase(.sleeping)
        let going = drive(&actor, seconds: 20)
        XCTAssertTrue([.walk, .run].contains(going.clips.first), "\(going.clips)")
        XCTAssertTrue(going.clips.contains(.jump))
        drive(&actor, seconds: 0.5, untilIdle: false)
        XCTAssertEqual(actor.clip, .sleep)
        XCTAssertEqual(actor.position, bed)

        actor.setBase(.idle)
        let waking = drive(&actor, seconds: 20)
        XCTAssertEqual(waking.clips.first, .wake)
        XCTAssertLessThan(actor.position.groundDistance(to: actor.layout.bedApproach), 0.05, "se queda al pie de la cama y sigue con su día")
        XCTAssertEqual(actor.position.y, actor.layout.spawn.y, accuracy: 0.001)
    }

    func testImmediateBasePlacesWithoutTransition() throws {
        var actor = try makeActor()
        actor.setBase(.sleeping, immediate: true)
        XCTAssertEqual(actor.position, actor.layout.bed)
        XCTAssertFalse(actor.isBusy)
        drive(&actor, seconds: 0.2, untilIdle: false)
        XCTAssertEqual(actor.clip, .sleep)
    }

    func testEvolutionSignalsTheSwapOnceAndKeepsPlace() throws {
        var actor = try makeActor()
        let layout = actor.layout
        actor.perform([.move(to: layout.play, run: true)])
        drive(&actor, seconds: 10)
        let place = actor.position
        actor.perform(PetChoreography.steps(for: .evolved(from: "brumin", to: "hojuelo"), layout: layout))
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
        let layout = try makeActor().layout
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
            for step in PetChoreography.steps(for: event, layout: layout) {
                if case let .play(clip, _) = step { XCTAssertNotNil(actorModel.clips[clip.rawValue], "\(event)") }
            }
        }
        for mood in PetMood.allCases { _ = PetChoreography.base(for: mood) }
        XCTAssertEqual(PetChoreography.base(for: .asleep), .sleeping)
        XCTAssertEqual(PetChoreography.base(for: .sick), .sick)
    }

    func testQueueIsBoundedAndIdleWanderStaysInsideTheRoom() throws {
        var actor = try makeActor(seed: 99)
        for _ in 0..<50 { actor.perform([.play(.happy, seconds: nil)]) }
        XCTAssertLessThanOrEqual(actor.steps.count, PetActor.maxQueue)
        actor.perform([], replacing: true)
        actor.wanders = true
        actor.nav = try Pack.stage().nav
        for _ in 0..<(60 * 180) {
            _ = actor.update(frame)
            XCTAssertTrue((-6.4...6.4).contains(actor.position.x) && (-5.4...20.5).contains(actor.position.z), "\(actor.position)")
            XCTAssertTrue(actor.pose.locals.allSatisfy { $0.t.x.isFinite && $0.r.w.isFinite && $0.s.x.isFinite })
        }
    }

    func testItIsFoundAtHomeAndStaysWhileSettlingIn() throws {
        for seed in 1...40 as ClosedRange<UInt64> {
            var actor = try makeActor(seed: seed)
            actor.wanders = true
            actor.nav = try Pack.stage().nav
            actor.setBase(.idle, immediate: true)
            XCTAssertLessThan(actor.position.z, 1.62, "Al entrar en casa se la encuentra dentro")
            guard seed <= 4 else { continue }
            actor.homely = true
            for _ in 0..<(60 * 120) { _ = actor.update(frame); XCTAssertLessThan(actor.position.z, 1.62) }
        }
    }

    // MARK: Suelo transitable

    /// Sala de 4 × 4 m con un mueble en medio que deja un paso a la derecha.
    private func room() throws -> NavGrid {
        var free = [Bool](repeating: true, count: 40 * 40)
        for r in 18..<22 { for c in 0..<30 { free[r * 40 + c] = false } }
        return try XCTUnwrap(NavGrid(x0: 0, z0: 0, cell: 0.1, cols: 40, rows: 40, free: free))
    }

    func testPathGoesAroundFurniture() throws {
        let grid = try room()
        let start = V3(1, 0, 1), goal = V3(1, 0, 3)
        let path = grid.path(from: start, to: goal, radius: 0.3)
        XCTAssertGreaterThan(path.count, 1)
        XCTAssertEqual(path.last, goal)
        var previous = start
        for point in path {
            for i in 0...50 { XCTAssertTrue(grid.isFree(previous.mix(point, Float(i) / 50), radius: 0.25), "atraviesa el mueble en \(point)") }
            previous = point
        }
        XCTAssertEqual(grid.path(from: start, to: V3(3, 0, 1), radius: 0.3).count, 1, "sin obstáculos va recta")
    }

    /// Una caca en el único paso no la deja encerrada: la rodea si puede y, si no, pasa por encima.
    func testAMessInTheOnlyPassageDoesNotTrapIt() throws {
        let grid = try room()
        var actor = try makeActor()
        actor.perform([], replacing: true)
        actor.radius = 0.3
        actor.open = grid
        actor.nav = grid.blocking([(V3(3.5, 0, 2), 0.4)])
        actor.position = V3(1, 0, 1)
        actor.perform([.move(to: V3(1, 0, 3), run: false)])
        drive(&actor, seconds: 30)
        XCTAssertLessThan(actor.position.groundDistance(to: V3(1, 0, 3)), 0.1)
    }

    func testBlockedGoalsSettleNearby() throws {
        let grid = try room()
        let settled = grid.settle(V3(1, 0, 2), radius: 0.3)
        XCTAssertTrue(grid.isFree(settled, radius: 0.3))
        XCTAssertLessThan(settled.groundDistance(to: V3(1, 0, 2)), 0.7)
        // Si no cabe por el paso, se queda en el punto alcanzable más cercano, sin atravesar nada.
        let end = try XCTUnwrap(grid.path(from: V3(1, 0, 1), to: V3(1, 0, 3), radius: 0.55).last)
        XCTAssertLessThan(end.z, 1.8)
        XCTAssertNil(NavGrid(x0: 0, z0: 0, cell: 0.1, cols: 3, rows: 3, free: [true]))
    }
}
