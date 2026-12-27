import SpriteKit
import UIKit
import GameCore

extension SKAction {
    func eased(_ mode: SKActionTimingMode = .easeInEaseOut) -> SKAction {
        timingMode = mode
        return self
    }
}

enum SceneFX {
    static var textureScale: CGFloat { UIScreen.main.scale }

    static func sprite(_ part: ArtPart, key: String, scale: CGFloat = 1) -> SKSpriteNode {
        let sprite = SKSpriteNode.flattened(part, scale: textureScale * max(1, scale), cacheKey: "fx:\(key)")
        sprite.setScale(scale)
        return sprite
    }

    /// Lanza `count` piezas pequeñas que suben, se abren y se desvanecen.
    static func burst(_ make: @autoclosure () -> SKSpriteNode, count: Int, at point: CGPoint, in layer: SKNode,
                      spread: CGFloat = 46, rise: CGFloat = 70, duration: TimeInterval = 1.0) {
        for index in 0..<count {
            let node = make()
            node.position = CGPoint(x: point.x + CGFloat.random(in: -spread * 0.4...spread * 0.4),
                                    y: point.y + CGFloat.random(in: -8...8))
            node.zPosition = 50
            node.alpha = 0
            let base = node.xScale
            node.setScale(base * 0.4)
            layer.addChild(node)
            let dx = CGFloat.random(in: -spread...spread)
            let delay = Double(index) * 0.06
            node.run(.sequence([
                .wait(forDuration: delay),
                .group([
                    .fadeIn(withDuration: 0.12),
                    .scale(to: base * CGFloat.random(in: 0.8...1.15), duration: 0.25).eased(.easeOut),
                    .moveBy(x: dx, y: rise * CGFloat.random(in: 0.7...1.2), duration: duration).eased(.easeOut),
                    .sequence([.wait(forDuration: duration * 0.55), .fadeOut(withDuration: duration * 0.45)]),
                ]),
                .removeFromParent(),
            ]))
        }
    }

    static func floatingText(_ text: String, at point: CGPoint, in layer: SKNode, color: UIColor = .white, size: CGFloat = 20) {
        let label = SKLabelNode(text: text)
        label.fontName = "AvenirNext-Heavy"
        label.fontSize = size
        label.fontColor = color
        label.position = point
        label.zPosition = 60
        label.verticalAlignmentMode = .center
        layer.addChild(label)
        label.run(.sequence([
            .group([.moveBy(x: 0, y: 44, duration: 0.9).eased(.easeOut),
                    .sequence([.wait(forDuration: 0.5), .fadeOut(withDuration: 0.4)])]),
            .removeFromParent(),
        ]))
    }

    /// Textura de un símbolo del sistema, para globos de pensamiento.
    static func symbolTexture(_ name: String, pointSize: CGFloat, color: UIColor) -> SKTexture? {
        let config = UIImage.SymbolConfiguration(pointSize: pointSize, weight: .bold)
        guard let symbol = UIImage(systemName: name, withConfiguration: config)?
            .withTintColor(color, renderingMode: .alwaysOriginal) else { return nil }
        let format = UIGraphicsImageRendererFormat()
        format.scale = UIScreen.main.scale
        let image = UIGraphicsImageRenderer(size: symbol.size, format: format).image { _ in
            symbol.draw(at: .zero)
        }
        return SKTexture(image: image)
    }
}

/// Criatura articulada con su repertorio de gestos.
final class CreatureNode: SKNode {
    enum Eyes { case open, happy, sleep, half }

    private var rig: RigNode?
    private let holder = SKNode()
    private var baseRotation: [String: CGFloat] = [:]
    private var basePosition: [String: CGPoint] = [:]
    private(set) var key = ""
    private(set) var metrics: CreatureArt.Metrics?
    private(set) var mood: PetMood = .content
    var reduceMotion = false
    /// Escala adicional de la escena sobre la propia de la forma.
    var displayScale: CGFloat = 1.25

    override init() {
        super.init()
        addChild(holder)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) no se usa") }

    /// Altura aproximada en puntos de la escena, para colocar globos y efectos.
    var visualHeight: CGFloat {
        guard let metrics else { return 120 }
        return CGFloat(metrics.totalHeight * metrics.scale) * displayScale
    }

    var headPoint: CGPoint {
        guard let metrics else { return CGPoint(x: 0, y: 90) }
        return CGPoint(x: 0, y: CGFloat(-metrics.headCenterY * metrics.scale) * displayScale)
    }

    /// Reconstruye el personaje solo si cambió su forma, etapa o individuo.
    func configure(look: CreatureLook, genome: Genome?, stage: LifeStage, formID: String) {
        let newKey = "\(formID):\(stage.rawValue):\(genome?.seed ?? 0)"
        guard newKey != key else { return }
        key = newKey
        rig?.removeFromParent()
        let m = CreatureArt.metrics(for: CreatureArt.individualized(look, genome: genome), stage: stage)
        metrics = m
        let scale = CGFloat(m.scale) * displayScale
        let built = RigNode(part: CreatureArt.build(look: look, genome: genome, stage: stage),
                            textureScale: UIScreen.main.scale * max(1, scale))
        built.setScale(scale)
        holder.addChild(built)
        rig = built
        baseRotation = [:]
        basePosition = [:]
        for (name, node) in built.parts {
            baseRotation[name] = node.zRotation
            basePosition[name] = node.position
        }
        startIdle()
        applyFace()
    }

    private func part(_ name: String) -> SKNode? { rig?[name] }

    // MARK: Rostro

    func setFace(mouth: String, eyes: Eyes) {
        for name in CreatureArt.mouthNames { part(name)?.isHidden = name != mouth }
        let open = eyes == .open || eyes == .half
        part("eyeL")?.isHidden = !open
        part("eyeR")?.isHidden = !open
        part("eyesHappy")?.isHidden = eyes != .happy
        part("eyesSleep")?.isHidden = eyes != .sleep
        for name in ["lidL", "lidR"] {
            guard let lid = part(name) else { continue }
            lid.removeAction(forKey: "blink")
            lid.isHidden = eyes != .half
            lid.yScale = eyes == .half ? 0.5 : 1
        }
    }

    private func baseFace() -> (String, Eyes) {
        switch mood {
        case .asleep: return ("mouthFlat", .sleep)
        case .radiant: return ("mouthOpen", .open)
        case .happy, .content: return ("mouthSmile", .open)
        case .hungry, .thirsty, .needsToilet: return ("mouthO", .open)
        case .exhausted: return ("mouthFlat", .half)
        case .sick: return ("mouthSad", .half)
        case .dirty, .bored, .uncomfortable: return ("mouthFlat", .open)
        case .sad, .lonely: return ("mouthSad", .open)
        }
    }

    private func applyFace() {
        let (mouth, eyes) = baseFace()
        setFace(mouth: mouth, eyes: eyes)
        let droop: CGFloat = mood.isNegative ? 0.28 : 0
        for (name, side) in [("earL", CGFloat(1)), ("earR", CGFloat(-1))] {
            guard let ear = part(name), let base = baseRotation[name] else { continue }
            ear.run(.rotate(toAngle: base + droop * side, duration: 0.4).eased(), withKey: "droop")
        }
    }

    func setMood(_ newMood: PetMood) {
        guard newMood != mood else { return }
        mood = newMood
        removeAction(forKey: "face")
        applyFace()
        startIdle()
    }

    /// Cara temporal durante `duration`; después vuelve la del estado de ánimo.
    private func flashFace(mouth: String, eyes: Eyes, duration: TimeInterval) {
        setFace(mouth: mouth, eyes: eyes)
        run(.sequence([.wait(forDuration: duration), .run { [weak self] in self?.applyFace() }]), withKey: "face")
    }

    // MARK: Reposo

    private func startIdle() {
        guard let rig else { return }
        let asleep = mood == .asleep
        let slow = asleep || mood.isNegative
        let period: TimeInterval = asleep ? 2.6 : (slow ? 2.0 : 1.5)
        for name in ["body", "head", "tail", "armL", "armR"] { part(name)?.removeAction(forKey: "idle") }
        removeAction(forKey: "blinkLoop")
        removeAction(forKey: "whim")
        guard !reduceMotion else { return }

        if let body = part("body") {
            body.run(.repeatForever(.sequence([
                .scaleX(to: 0.985, y: 1.03, duration: period).eased(),
                .scaleX(to: 1, y: 1, duration: period).eased(),
            ])), withKey: "idle")
        }
        if let head = part("head"), let base = basePosition["head"] {
            head.position = base
            let lift: CGFloat = asleep ? 1.2 : 2.2
            head.run(.repeatForever(.sequence([
                .moveTo(y: base.y + lift, duration: period).eased(),
                .moveTo(y: base.y, duration: period).eased(),
            ])), withKey: "idle")
            head.run(.rotate(toAngle: asleep ? -0.1 : 0, duration: 0.5).eased())
        }
        if let tail = part("tail"), let base = baseRotation["tail"], !asleep {
            let swing: CGFloat = mood == .radiant || mood == .happy ? 0.2 : 0.08
            let beat: TimeInterval = mood == .radiant ? 0.32 : (slow ? 1.1 : 0.6)
            tail.run(.repeatForever(.sequence([
                .rotate(toAngle: base + swing, duration: beat).eased(),
                .rotate(toAngle: base - swing, duration: beat).eased(),
            ])), withKey: "idle")
        }
        for (name, side) in [("armL", CGFloat(1)), ("armR", CGFloat(-1))] {
            guard let arm = part(name), let base = baseRotation[name], !asleep else { continue }
            arm.run(.repeatForever(.sequence([
                .rotate(toAngle: base + 0.06 * side, duration: period * 1.1).eased(),
                .rotate(toAngle: base - 0.04 * side, duration: period * 1.1).eased(),
            ])), withKey: "idle")
        }
        if !asleep, mood != .exhausted, mood != .sick {
            run(.repeatForever(.sequence([
                .wait(forDuration: 3.4, withRange: 2.6),
                .run { [weak self] in self?.blink() },
            ])), withKey: "blinkLoop")
        }
        if mood == .radiant || mood == .happy {
            run(.repeatForever(.sequence([
                .wait(forDuration: 7, withRange: 5),
                .run { [weak self] in self?.hop(height: 12) },
            ])), withKey: "whim")
        } else if mood == .needsToilet {
            run(.repeatForever(.sequence([
                .wait(forDuration: 1.6, withRange: 0.8),
                .run { [weak self] in self?.fidget() },
            ])), withKey: "whim")
        }
        _ = rig
    }

    private func blink() {
        guard part("eyeL")?.isHidden == false else { return }
        for name in ["lidL", "lidR"] {
            guard let lid = part(name) else { continue }
            lid.isHidden = false
            lid.yScale = 0.05
            lid.run(.sequence([
                .scaleY(to: 1, duration: 0.07),
                .wait(forDuration: 0.05),
                .scaleY(to: 0.05, duration: 0.09),
                .run { lid.isHidden = true; lid.yScale = 1 },
            ]), withKey: "blink")
        }
    }

    // MARK: Gestos

    func hop(height: CGFloat = 22, times: Int = 1) {
        guard !reduceMotion else { return }
        let one = SKAction.sequence([
            .group([.moveBy(x: 0, y: height, duration: 0.17).eased(.easeOut), .scaleX(to: 0.96, y: 1.05, duration: 0.17)]),
            .group([.moveBy(x: 0, y: -height, duration: 0.17).eased(.easeIn), .scaleX(to: 1, y: 1, duration: 0.17)]),
            .scaleX(to: 1.06, y: 0.94, duration: 0.07),
            .scaleX(to: 1, y: 1, duration: 0.1),
        ])
        holder.removeAction(forKey: "move")
        holder.position = .zero
        holder.setScale(1)
        holder.run(.repeat(one, count: max(1, times)), withKey: "move")
    }

    private func fidget() {
        guard !reduceMotion else { return }
        holder.run(.sequence([
            .moveBy(x: -5, y: 0, duration: 0.09), .moveBy(x: 10, y: 0, duration: 0.14), .moveBy(x: -5, y: 0, duration: 0.09),
        ]), withKey: "move")
    }

    private func tiltHead(_ angle: CGFloat, duration: TimeInterval) {
        guard let head = part("head"), !reduceMotion else { return }
        head.run(.sequence([
            .rotate(toAngle: angle, duration: duration * 0.3).eased(),
            .wait(forDuration: duration * 0.4),
            .rotate(toAngle: mood == .asleep ? -0.1 : 0, duration: duration * 0.3).eased(),
        ]), withKey: "tilt")
    }

    func nuzzle() {
        if mood == .asleep {
            flashFace(mouth: "mouthSmile", eyes: .sleep, duration: 1.4)
            return
        }
        flashFace(mouth: "mouthSmile", eyes: .happy, duration: 1.3)
        tiltHead(CGFloat.random(in: -0.12...0.12), duration: 1.2)
    }

    func poke() {
        guard mood != .asleep else { return }
        flashFace(mouth: "mouthO", eyes: .open, duration: 0.5)
        hop(height: 8)
    }

    func celebrate() {
        flashFace(mouth: "mouthOpen", eyes: .happy, duration: 1.6)
        hop(height: 26, times: 2)
        for (name, side) in [("armL", CGFloat(1)), ("armR", CGFloat(-1))] {
            guard let arm = part(name), let base = baseRotation[name], !reduceMotion else { continue }
            arm.run(.sequence([
                .rotate(toAngle: base - 1.5 * side, duration: 0.18).eased(.easeOut),
                .wait(forDuration: 0.5),
                .rotate(toAngle: base, duration: 0.3).eased(),
            ]))
        }
    }

    /// Mastica `bites` veces. La cara final depende de cuánto le ha gustado.
    func eat(bites: Int = 4, liked: Bool, disliked: Bool) {
        removeAction(forKey: "face")
        var steps: [SKAction] = []
        for _ in 0..<bites {
            steps.append(.run { [weak self] in self?.setFace(mouth: "mouthOpen", eyes: .open) })
            steps.append(.wait(forDuration: 0.16))
            steps.append(.run { [weak self] in self?.setFace(mouth: "mouthFlat", eyes: .happy) })
            steps.append(.wait(forDuration: 0.16))
        }
        steps.append(.run { [weak self] in
            guard let self else { return }
            if disliked {
                self.setFace(mouth: "mouthSad", eyes: .open)
            } else {
                self.setFace(mouth: liked ? "mouthOpen" : "mouthSmile", eyes: .happy)
                if liked { self.hop(height: 16) }
            }
        })
        steps.append(.wait(forDuration: 1.0))
        steps.append(.run { [weak self] in self?.applyFace() })
        run(.sequence(steps), withKey: "face")
        if let head = part("head"), let base = basePosition["head"], !reduceMotion {
            head.run(.repeat(.sequence([.moveTo(y: base.y - 3, duration: 0.16), .moveTo(y: base.y, duration: 0.16)]), count: bites),
                     withKey: "idle")
            run(.sequence([.wait(forDuration: Double(bites) * 0.32 + 0.1), .run { [weak self] in self?.startIdle() }]))
        }
    }

    func drink() {
        flashFace(mouth: "mouthO", eyes: .happy, duration: 1.2)
        tiltHead(0.16, duration: 1.2)
    }

    func refuse() {
        flashFace(mouth: "mouthFlat", eyes: .open, duration: 1.0)
        guard let head = part("head"), !reduceMotion else { return }
        head.run(.sequence([
            .rotate(toAngle: 0.13, duration: 0.1), .rotate(toAngle: -0.13, duration: 0.16),
            .rotate(toAngle: 0.1, duration: 0.14), .rotate(toAngle: 0, duration: 0.1),
        ]), withKey: "tilt")
    }

    func shake() {
        guard !reduceMotion else { return }
        flashFace(mouth: "mouthSmile", eyes: .happy, duration: 1.0)
        holder.run(.repeat(.sequence([
            .rotate(toAngle: 0.09, duration: 0.05), .rotate(toAngle: -0.09, duration: 0.1), .rotate(toAngle: 0, duration: 0.05),
        ]), count: 4), withKey: "move")
    }

    /// Manchas visibles cuando necesita un baño.
    func setDirty(_ dirty: Bool) {
        let existing = holder.children.filter { $0.name == "smudge" }
        if dirty == !existing.isEmpty { return }
        existing.forEach { $0.removeFromParent() }
        guard dirty, let metrics else { return }
        let scale = CGFloat(metrics.scale) * displayScale
        let spots: [(Double, Double)] = [(-0.5, 0.35), (0.45, 0.55), (-0.1, 0.8)]
        for (index, spot) in spots.enumerated() {
            let smudge = SKSpriteNode.flattened(RoomArt.dirt(seed: UInt64(index) + 31), scale: UIScreen.main.scale, cacheKey: "smudge:\(index)")
            smudge.name = "smudge"
            smudge.setScale(0.32 * scale)
            smudge.alpha = 0.8
            smudge.zPosition = 24
            smudge.position = CGPoint(x: CGFloat(spot.0 * metrics.halfWidth) * scale,
                                      y: CGFloat(-(metrics.bodyTop + metrics.bodyHeight * spot.1)) * scale)
            holder.addChild(smudge)
        }
    }

    func yawn() {
        flashFace(mouth: "mouthO", eyes: .sleep, duration: 1.2)
    }
}
