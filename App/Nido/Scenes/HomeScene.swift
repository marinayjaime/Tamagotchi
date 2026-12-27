import SpriteKit
import SwiftUI
import GameCore

@MainActor
final class HomeSceneModel: ObservableObject {
    @Published var bathing = false
    @Published var bathProgress: Double = 0
}

/// Lienzo común de las escenas: coloca el arte (390 × 844, y hacia abajo) dentro de la vista.
class CanvasScene: SKScene {
    let world = SKNode()
    /// Altura que ocupan los controles inferiores; el lienzo se eleva para que el suelo útil quede a la vista.
    var bottomInset: CGFloat = 0 { didSet { if oldValue != bottomInset { layoutCanvas() } } }
    private(set) var canvasScale: CGFloat = 1
    private(set) var lift: CGFloat = 0

    override init(size: CGSize) {
        super.init(size: size)
        scaleMode = .resizeFill
        backgroundColor = ArtRenderer.color(Palette.cream)
        addChild(world)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) no se usa") }

    override func didChangeSize(_ oldSize: CGSize) {
        super.didChangeSize(oldSize)
        layoutCanvas()
    }

    func layoutCanvas() {
        guard size.width > 0, size.height > 0 else { return }
        let s = max(size.width / CGFloat(RoomArt.width), size.height / CGFloat(RoomArt.height))
        canvasScale = s
        lift = max(0, bottomInset - 130 * s)
        world.setScale(s)
        world.position = CGPoint(x: (size.width - CGFloat(RoomArt.width) * s) / 2, y: lift + CGFloat(RoomArt.height) * s)
        canvasDidLayout()
    }

    func canvasDidLayout() {}

    /// Punto del arte → coordenadas del nodo `world`.
    func point(_ v: Vec) -> CGPoint { CGPoint(x: v.x, y: -v.y) }
    func point(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: -y) }

    /// Fondo a pantalla completa a partir de una pieza del arte.
    func backdrop(_ part: ArtPart) -> SKSpriteNode {
        let rect = CGRect(x: 0, y: 0, width: RoomArt.width, height: RoomArt.height)
        let image = ArtRenderer.image(of: [part], in: rect, scale: UIScreen.main.scale, opaque: true)
        let sprite = SKSpriteNode(texture: SKTexture(image: image))
        sprite.size = rect.size
        sprite.anchorPoint = CGPoint(x: 0, y: 1)
        sprite.position = .zero
        return sprite
    }
}

/// La casa: habitación, criatura y todo lo que se toca directamente.
final class HomeScene: CanvasScene {
    weak var store: GameStore?
    let model = HomeSceneModel()

    private let backLayer = SKNode()
    private let propLayer = SKNode()
    private let frontLayer = SKNode()
    private let fxLayer = SKNode()
    private let creature = CreatureNode()
    private let tint = SKSpriteNode(color: .clear, size: CGSize(width: RoomArt.width, height: RoomArt.height + 400))
    private let floor = SKSpriteNode(color: .clear, size: CGSize(width: RoomArt.width, height: 400))

    private var roomKey = ""
    private var room: RoomID = .den
    private var isAsleep = false
    private var isNight = false
    private var dirtCount = -1
    private var wishKey = ""
    private var wishBubble: SKNode?
    private var bedFront: SKSpriteNode?
    private var tubFront: SKSpriteNode?
    private var toyBall: SKSpriteNode?
    private var busy = false
    private var lastTouch: CGPoint?
    private var touchTravel: CGFloat = 0
    private var strokeTravel: CGFloat = 0

    override init(size: CGSize) {
        super.init(size: size)
        backLayer.zPosition = 0
        propLayer.zPosition = 5
        creature.zPosition = 10
        frontLayer.zPosition = 30
        tint.zPosition = 40
        fxLayer.zPosition = 50
        tint.anchorPoint = CGPoint(x: 0, y: 1)
        floor.anchorPoint = CGPoint(x: 0, y: 1)
        floor.position = CGPoint(x: 0, y: -RoomArt.height + 1)
        floor.zPosition = -1
        [backLayer, floor, propLayer, creature, frontLayer, tint, fxLayer].forEach { world.addChild($0) }
        isUserInteractionEnabled = true
        run(.repeatForever(.sequence([
            .wait(forDuration: 11, withRange: 8),
            .run { [weak self] in self?.ambientSound() },
        ])), withKey: "ambience")
    }

    private func ambientSound() {
        guard !isPaused else { return }
        store?.sound.play(isNight ? .cricket : .bird)
    }

    // MARK: Sincronización con la partida

    func sync(save: GameSave, snapshot: PetSnapshot?, engine: GameEngine) {
        guard let pet = save.pet, pet.hasHatched, let form = pet.formID.flatMap({ engine.catalog.form($0) }) else { return }
        let phase = snapshot?.phase ?? .day
        isNight = phase == .night
        let key = "\(pet.room.rawValue):\(phase.rawValue):\(save.home.lampOn)"
        if key != roomKey {
            let changedRoom = room != pet.room || roomKey.isEmpty
            roomKey = key
            room = pet.room
            rebuildRoom(phase: phase, lampOn: save.home.lampOn, fade: changedRoom)
            if changedRoom {
                endBath(cancelled: true)
                dirtCount = -1
                creature.removeAllActions()
                creature.position = restPosition(asleep: pet.sleep.isAsleep)
            }
        }
        creature.reduceMotion = save.settings.reduceMotion || UIAccessibility.isReduceMotionEnabled
        let firstBuild = creature.key.isEmpty
        creature.configure(look: form.look, genome: pet.genome, stage: pet.stage, formID: form.id)
        if firstBuild { creature.position = restPosition(asleep: pet.sleep.isAsleep) }
        creature.setMood(snapshot?.mood ?? .content)
        creature.setDirty((snapshot?.bands[.hygiene] ?? .good) <= .low)
        updateSleep(pet.sleep.isAsleep)
        updateDirt(save.home.dirt(pet.room))
        updateWish(snapshot, asleep: pet.sleep.isAsleep)
    }

    private func rebuildRoom(phase: DayPhase, lampOn: Bool, fade: Bool) {
        backLayer.removeAllChildren()
        propLayer.removeAllChildren()
        frontLayer.removeAllChildren()
        toyBall = nil
        backLayer.addChild(backdrop(RoomArt.background(room, phase: phase, lampOn: lampOn)))
        floor.color = ArtRenderer.color(RoomArt.floorEdgeColor(room))
        let ambient = RoomArt.ambient(phase, lampOn: lampOn)
        tint.color = ArtRenderer.color(ambient.alpha(1))
        tint.alpha = CGFloat(ambient.a)
        let anchors = RoomArt.anchors(room)
        let scale = UIScreen.main.scale
        switch room {
        case .den:
            let front = SKSpriteNode.flattened(RoomArt.bedFront(), scale: scale, cacheKey: "bedFront")
            front.position = point(anchors.bed)
            front.isHidden = !isAsleep
            frontLayer.addChild(front)
            bedFront = front
            tubFront = nil
            let ball = SKSpriteNode.flattened(PropArt.mossBall(), scale: scale, cacheKey: "mossBall")
            ball.position = point(anchors.toy)
            ball.name = "toy"
            propLayer.addChild(ball)
            toyBall = ball
        case .washKitchen:
            let front = SKSpriteNode.flattened(RoomArt.tubFront(), scale: scale, cacheKey: "tubFront")
            front.position = point(anchors.tub)
            front.isHidden = !model.bathing
            frontLayer.addChild(front)
            tubFront = front
            bedFront = nil
        }
        if fade {
            world.alpha = 0.2
            world.run(.fadeIn(withDuration: 0.3))
        }
    }

    private func restPosition(asleep: Bool) -> CGPoint {
        let anchors = RoomArt.anchors(room)
        if asleep, room == .den { return point(anchors.bed.x, anchors.bed.y + 6) }
        return point(anchors.creature)
    }

    private func updateSleep(_ asleep: Bool) {
        guard asleep != isAsleep else { return }
        isAsleep = asleep
        bedFront?.isHidden = !(asleep && room == .den)
        if !busy { walk(to: restPosition(asleep: asleep)) }
        fxLayer.removeAction(forKey: "zzz")
        if asleep {
            fxLayer.run(.repeatForever(.sequence([
                .run { [weak self] in self?.emitZ() },
                .wait(forDuration: 1.5),
            ])), withKey: "zzz")
        }
    }

    private func emitZ() {
        let label = SKLabelNode(text: "z")
        label.fontName = "AvenirNext-Heavy"
        label.fontSize = 20
        label.fontColor = UIColor.white.withAlphaComponent(0.9)
        label.position = CGPoint(x: creature.position.x + 26, y: creature.position.y + creature.visualHeight * 0.62)
        label.setScale(0.6)
        fxLayer.addChild(label)
        label.run(.sequence([
            .group([.moveBy(x: 22, y: 46, duration: 1.8).eased(.easeOut), .scale(to: 1.3, duration: 1.8),
                    .sequence([.wait(forDuration: 1.0), .fadeOut(withDuration: 0.8)])]),
            .removeFromParent(),
        ]))
    }

    private func updateDirt(_ dirt: Double) {
        let count = min(5, Int((dirt / 20).rounded(.up)))
        guard count != dirtCount else { return }
        dirtCount = count
        propLayer.children.filter { $0.name == "dirt" }.forEach { $0.removeFromParent() }
        let spots = RoomArt.anchors(room).dirtSpots
        for index in 0..<min(count, spots.count) {
            let node = SKSpriteNode.flattened(RoomArt.dirt(seed: UInt64(index) + 4), scale: UIScreen.main.scale, cacheKey: "dirt:\(index)")
            node.name = "dirt"
            node.position = point(spots[index])
            propLayer.addChild(node)
        }
    }

    private func updateWish(_ snapshot: PetSnapshot?, asleep: Bool) {
        var key = ""
        if let wish = snapshot?.wish, !asleep, (snapshot?.bands[wish] ?? .good) <= .low { key = wish.rawValue }
        guard key != wishKey else { return }
        wishKey = key
        wishBubble?.removeFromParent()
        wishBubble = nil
        guard let wish = snapshot?.wish, !key.isEmpty else { return }
        let bubble = SKNode()
        let circle = SKShapeNode(circleOfRadius: 21)
        circle.fillColor = .white
        circle.strokeColor = ArtRenderer.color(Palette.ink.alpha(0.25))
        circle.lineWidth = 1.5
        bubble.addChild(circle)
        for (dx, dy, r) in [(-17.0, -20.0, 5.0), (-25.0, -30.0, 3.0)] {
            let dot = SKShapeNode(circleOfRadius: CGFloat(r))
            dot.fillColor = .white
            dot.strokeColor = circle.strokeColor
            dot.lineWidth = 1
            dot.position = CGPoint(x: dx, y: dy)
            bubble.addChild(dot)
        }
        let band = snapshot?.bands[wish] ?? .low
        if let texture = SceneFX.symbolTexture(Theme.needSymbol(wish), pointSize: 19, color: UIColor(Theme.bandColor(band))) {
            let icon = SKSpriteNode(texture: texture)
            icon.zPosition = 1
            bubble.addChild(icon)
        }
        bubble.zPosition = 34
        bubble.setScale(0.1)
        world.addChild(bubble)
        bubble.run(.scale(to: 1, duration: 0.3).eased(.easeOut))
        bubble.run(.repeatForever(.sequence([.moveBy(x: 0, y: 5, duration: 1.1).eased(), .moveBy(x: 0, y: -5, duration: 1.1).eased()])))
        wishBubble = bubble
        placeBubble()
    }

    private func placeBubble() {
        wishBubble?.position = CGPoint(x: creature.position.x + 52, y: creature.position.y + creature.visualHeight + 4)
    }

    override func update(_ currentTime: TimeInterval) {
        if wishBubble != nil, creature.hasActions() { placeBubble() }
    }

    // MARK: Movimiento

    private func walk(to target: CGPoint, duration: TimeInterval = 0.5, then: (() -> Void)? = nil) {
        creature.removeAction(forKey: "walk")
        let distance = hypot(target.x - creature.position.x, target.y - creature.position.y)
        guard distance > 1 else { then?(); return }
        let time = creature.reduceMotion ? 0.01 : max(0.25, min(duration, Double(distance) / 260))
        if !creature.reduceMotion { creature.hop(height: 12, times: max(1, Int(time / 0.5))) }
        creature.run(.sequence([
            .move(to: target, duration: time).eased(),
            .run { [weak self] in self?.placeBubble(); then?() },
        ]), withKey: "walk")
    }

    private var creatureFrame: CGRect {
        let h = creature.visualHeight
        return CGRect(x: creature.position.x - h * 0.45, y: creature.position.y - 10, width: h * 0.9, height: h + 16)
    }

    private var mouthPoint: CGPoint {
        CGPoint(x: creature.position.x, y: creature.position.y + creature.headPoint.y - 12)
    }

    // MARK: Sucesos del motor

    func handle(_ events: [GameEvent]) {
        for event in events {
            switch event {
            case let .ate(foodID, preference, newlyDiscovered):
                animateEating(foodID: foodID, preference: preference, discovered: newlyDiscovered)
            case .refusedFood, .refusedWater:
                creature.refuse()
            case .drank:
                animateDrinking()
            case let .caressed(strength):
                creature.nuzzle()
                let hearts = strength > 0.5 ? 3 : (strength > 0.2 ? 1 : 0)
                if hearts > 0 {
                    SceneFX.burst(SceneFX.sprite(PropArt.heart(), key: "heart"), count: hearts,
                                  at: lastTouch ?? mouthPoint, in: fxLayer)
                }
            case let .played(_, strength):
                animateToy(strength: strength)
            case .playedAlone:
                animateToy(strength: 0.4)
            case .bathed:
                SceneFX.burst(SceneFX.sprite(PropArt.bubble(), key: "bubble"), count: 10, at: mouthPoint, in: fxLayer, spread: 70, rise: 90)
                creature.shake()
            case .usedToilet:
                animateToilet()
            case .accident:
                creature.refuse()
            case .roomCleaned:
                for spot in RoomArt.anchors(room).dirtSpots.prefix(3) {
                    SceneFX.burst(SceneFX.sprite(PropArt.twinkle(), key: "twinkle"), count: 2, at: point(spot), in: fxLayer, spread: 20, rise: 34)
                }
            case .fellAsleep:
                creature.yawn()
            case .wokeUp:
                creature.hop(height: 14)
            case .leveledUp, .bondTierReached:
                creature.celebrate()
                SceneFX.burst(SceneFX.sprite(PropArt.twinkle(), key: "twinkle"), count: 8, at: mouthPoint, in: fxLayer, spread: 80, rise: 100)
            case .miniGameRewarded:
                creature.celebrate()
            case .caretakerHelped, .needRecovered:
                SceneFX.burst(SceneFX.sprite(PropArt.twinkle(), key: "twinkle"), count: 3, at: mouthPoint, in: fxLayer)
            default:
                break
            }
        }
    }

    private func animateEating(foodID: String, preference: PreferenceLevel, discovered: Bool) {
        guard let food = store?.engine.catalog.food(foodID) else { return }
        let sprite = SceneFX.sprite(PropArt.food(food), key: "food:\(foodID)", scale: 0.9)
        let target = mouthPoint
        sprite.position = CGPoint(x: target.x + 70, y: target.y - 40)
        sprite.zPosition = 32
        sprite.alpha = 0
        world.addChild(sprite)
        sprite.run(.sequence([
            .group([.fadeIn(withDuration: 0.15), .move(to: CGPoint(x: target.x + 6, y: target.y - 6), duration: 0.35).eased(.easeOut)]),
            .scale(to: 0.66, duration: 0.3), .scale(to: 0.42, duration: 0.3), .scale(to: 0.2, duration: 0.3),
            .group([.scale(to: 0.05, duration: 0.25), .fadeOut(withDuration: 0.25)]),
            .removeFromParent(),
        ]))
        let liked = preference == .favorite || preference == .liked
        run(.sequence([.wait(forDuration: 0.35), .run { [weak self] in
            self?.creature.eat(bites: 4, liked: liked, disliked: preference == .disliked)
        }]))
        run(.sequence([.wait(forDuration: 1.7), .run { [weak self] in
            guard let self else { return }
            if liked {
                SceneFX.burst(SceneFX.sprite(PropArt.heart(), key: "heart"), count: preference == .favorite ? 5 : 2,
                              at: self.mouthPoint, in: self.fxLayer)
            }
            if discovered {
                SceneFX.floatingText(L("home.favoriteFound"), at: CGPoint(x: self.creature.position.x, y: self.creature.position.y + self.creature.visualHeight + 20),
                                     in: self.fxLayer, color: ArtRenderer.color(Palette.gold), size: 19)
            }
        }]))
    }

    private func animateDrinking() {
        let bowl = SKSpriteNode.flattened(RoomArt.floorBowl(water: true), scale: UIScreen.main.scale, cacheKey: "waterBowl")
        bowl.position = CGPoint(x: creature.position.x + 44, y: creature.position.y - 6)
        bowl.zPosition = 31
        bowl.alpha = 0
        world.addChild(bowl)
        bowl.run(.sequence([.fadeIn(withDuration: 0.2), .wait(forDuration: 1.4), .fadeOut(withDuration: 0.3), .removeFromParent()]))
        creature.drink()
        SceneFX.burst(SceneFX.sprite(PropArt.drop("clean"), key: "drop", scale: 0.5), count: 3,
                      at: CGPoint(x: bowl.position.x, y: bowl.position.y + 12), in: fxLayer, spread: 18, rise: 30, duration: 0.7)
    }

    private func animateToy(strength: Double) {
        guard room == .den, let ball = toyBall else {
            creature.hop(height: 16, times: 2)
            return
        }
        let home = point(RoomArt.anchors(.den).toy)
        let reach = CGPoint(x: creature.position.x - 70, y: creature.position.y + 4)
        ball.removeAllActions()
        let arc = { (to: CGPoint, height: CGFloat, time: TimeInterval) -> SKAction in
            let path = CGMutablePath()
            path.move(to: ball.position)
            path.addQuadCurve(to: to, control: CGPoint(x: (ball.position.x + to.x) / 2, y: max(ball.position.y, to.y) + height))
            return .follow(path, asOffset: false, orientToPath: false, duration: time)
        }
        ball.run(.sequence([
            .group([arc(reach, 90, 0.5), .rotate(byAngle: 6, duration: 0.5)]),
            .run { [weak self] in
                guard let self else { return }
                if strength > 0.5 { self.creature.celebrate() } else { self.creature.hop(height: 12) }
                if strength > 0.5 {
                    SceneFX.burst(SceneFX.sprite(PropArt.note(), key: "note"), count: 3, at: self.mouthPoint, in: self.fxLayer)
                }
            },
            .wait(forDuration: 0.5),
            .run { ball.run(.group([.move(to: home, duration: 0.6).eased(), .rotate(byAngle: -5, duration: 0.6)])) },
        ]))
        if !creature.reduceMotion {
            creature.run(.sequence([
                .moveBy(x: -34, y: 0, duration: 0.4).eased(),
                .wait(forDuration: 0.5),
                .move(to: restPosition(asleep: false), duration: 0.4).eased(),
            ]), withKey: "walk")
        }
    }

    private func animateToilet() {
        guard room == .washKitchen else { return }
        let anchors = RoomArt.anchors(room)
        busy = true
        walk(to: point(anchors.toilet.x + 8, anchors.toilet.y + 10)) { [weak self] in
            guard let self else { return }
            self.run(.sequence([.wait(forDuration: 0.9), .run { [weak self] in
                guard let self else { return }
                SceneFX.burst(SceneFX.sprite(PropArt.twinkle(), key: "twinkle"), count: 4, at: self.mouthPoint, in: self.fxLayer)
                self.busy = false
                self.walk(to: self.restPosition(asleep: self.isAsleep))
            }]))
        }
    }

    // MARK: Baño

    func beginBath() {
        guard room == .washKitchen, !model.bathing, !isAsleep else { return }
        model.bathing = true
        model.bathProgress = 0
        busy = true
        tubFront?.isHidden = false
        let tub = RoomArt.anchors(.washKitchen).tub
        walk(to: point(tub.x, tub.y + 8))
    }

    /// Termina el baño. La calidad es la parte del frotado que se completó.
    func finishBath() {
        guard model.bathing else { return }
        let quality = max(0.15, model.bathProgress)
        store?.send(.bath(quality: quality))
        endBath(cancelled: false)
    }

    func endBath(cancelled: Bool) {
        guard model.bathing || busy else { return }
        model.bathing = false
        model.bathProgress = 0
        busy = false
        let wait: TimeInterval = cancelled ? 0 : 0.9
        run(.sequence([.wait(forDuration: wait), .run { [weak self] in
            guard let self else { return }
            self.tubFront?.isHidden = true
            self.walk(to: self.restPosition(asleep: self.isAsleep))
        }]))
    }

    private func scrub(at p: CGPoint, distance: CGFloat) {
        model.bathProgress = min(1, model.bathProgress + Double(distance) / 1500)
        if Int(strokeTravel / 26) != Int((strokeTravel - distance) / 26) {
            let bubble = SceneFX.sprite(PropArt.bubble(), key: "bubble", scale: CGFloat.random(in: 0.7...1.3))
            bubble.position = CGPoint(x: p.x + CGFloat.random(in: -10...10), y: p.y + CGFloat.random(in: -10...10))
            bubble.zPosition = 33
            world.addChild(bubble)
            bubble.run(.sequence([
                .group([.moveBy(x: CGFloat.random(in: -12...12), y: 30, duration: 1.4).eased(.easeOut),
                        .sequence([.wait(forDuration: 0.9), .fadeOut(withDuration: 0.5)])]),
                .removeFromParent(),
            ]))
            store?.haptics.soften()
        }
        if model.bathProgress >= 1 { finishBath() }
    }

    // MARK: Toques

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch = touches.first else { return }
        lastTouch = touch.location(in: world)
        touchTravel = 0
        strokeTravel = 0
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch = touches.first, let previous = lastTouch else { return }
        let p = touch.location(in: world)
        let distance = hypot(p.x - previous.x, p.y - previous.y)
        lastTouch = p
        touchTravel += distance
        guard creatureFrame.insetBy(dx: -14, dy: -14).contains(p) else { return }
        strokeTravel += distance
        if model.bathing {
            scrub(at: p, distance: distance)
        } else if strokeTravel >= 110 {
            strokeTravel = 0
            store?.send(.caress, quietFailure: true)
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        defer { strokeTravel = 0 }
        guard let p = lastTouch, touchTravel < 12 else { return }
        tap(at: p)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        strokeTravel = 0
    }

    private func tap(at p: CGPoint) {
        let anchors = RoomArt.anchors(room)
        if dirtCount > 0 {
            for spot in anchors.dirtSpots.prefix(dirtCount) where hypot(p.x - point(spot).x, p.y - point(spot).y) < 36 {
                store?.send(.cleanRoom(room))
                return
            }
        }
        if hypot(p.x - point(anchors.lamp).x, p.y - point(anchors.lamp).y) < 48, let store {
            store.send(.setLamp(on: !store.save.home.lampOn))
            return
        }
        if let ball = toyBall, hypot(p.x - ball.position.x, p.y - ball.position.y) < 34 {
            store?.send(.playWithToy(toyID: "ovillo_musgo"))
            return
        }
        if creatureFrame.contains(p) {
            if isAsleep {
                store?.send(.caress, quietFailure: true)
            } else {
                creature.poke()
                store?.haptics.tap()
                store?.sound.play(.chirp)
            }
        }
    }
}
