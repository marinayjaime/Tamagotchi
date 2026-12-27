import Foundation

/// Construye el personaje como un árbol de piezas articuladas a partir de los parámetros de su forma.
/// Origen en el centro de los pies; hacia arriba es −y. Todas las piezas tienen el pivote en su origen.
public enum CreatureArt {
    public struct Metrics: Equatable, Sendable {
        public var halfWidth: Double
        public var bodyHeight: Double
        public var bodyTop: Double
        public var bodyCenterY: Double
        public var headRX: Double
        public var headRY: Double
        public var headCenterY: Double
        public var eyeRadius: Double
        public var eyeOffsetX: Double
        public var eyeY: Double
        public var scale: Double
        /// Altura total aproximada (sin escala), para encuadrar.
        public var totalHeight: Double
    }

    public static let mouthNames = ["mouthSmile", "mouthOpen", "mouthSad", "mouthO", "mouthFlat"]

    // MARK: Variación individual

    static let irisTints = ["#F2A65A", "#8FD0C8", "#B9A8E0", "#F08A75", "#9CC08F", "#FFD98A"]

    /// Aplica el genotipo: tono, tamaño y proporciones propias de cada individuo.
    public static func individualized(_ look: CreatureLook, genome: Genome?) -> CreatureLook {
        guard let genome else { return look }
        var result = look
        let tone = Double(genome.expressed("tone")) - 2.5
        func shift(_ hex: String, _ degrees: Double) -> String {
            let c = RGBA(hex: hex).hueShifted(degrees)
            return String(format: "#%02X%02X%02X", Int((c.r * 255).rounded()), Int((c.g * 255).rounded()), Int((c.b * 255).rounded()))
        }
        result.base = shift(look.base, tone * 5)
        result.detail = shift(look.detail, tone * 5)
        result.scale = look.scale * (0.96 + Double(genome.expressed("size")) * 0.016)
        result.earSize = look.earSize * (0.92 + Double(genome.expressed("crest")) * 0.032)
        result.accent = shift(look.accent, (Double(genome.expressed("texture")) - 2.5) * 4)
        return result
    }

    public static func stageScale(_ stage: LifeStage) -> Double {
        switch stage {
        case .egg: return 1
        case .newborn: return 0.88
        case .baby: return 1.0
        case .child: return 1.0
        case .juvenile: return 0.96
        case .teen: return 1.05
        case .youngAdult: return 0.97
        case .adult, .veteran: return 1.03
        }
    }

    public static func metrics(for look: CreatureLook, stage: LifeStage = .adult) -> Metrics {
        let halfW = 50 * look.bodyWidth
        let height = 104 * look.bodyHeight
        let bodyTop = -6 - height
        let headR = 50 * look.headSize
        let rx = headR * 1.1, ry = headR * 0.95
        let headCY = bodyTop - ry * 0.5 + height * 0.16
        let eyeR = 11.5 * look.eyeSize * look.headSize
        return Metrics(halfWidth: halfW, bodyHeight: height, bodyTop: bodyTop, bodyCenterY: -6 - height / 2,
                       headRX: rx, headRY: ry, headCenterY: headCY, eyeRadius: eyeR, eyeOffsetX: rx * 0.43,
                       eyeY: ry * 0.1, scale: look.scale * stageScale(stage),
                       totalHeight: -(headCY - ry) + 70 * look.earSize)
    }

    // MARK: Perfiles de cuerpo

    static func profile(_ style: String, _ u: Double) -> Double {
        let s = sin(Double.pi * u)
        switch style {
        case "pear": return pow(s, 0.5) * (0.66 + 0.36 * u)
        case "drop": return pow(sin(Double.pi * pow(u, 0.72)), 0.62) * (0.62 + 0.4 * u)
        case "bean": return pow(s, 0.42) * 0.95
        case "tall": return pow(s, 0.36) * (0.84 + 0.14 * u)
        default: return pow(s, 0.5)
        }
    }

    static func outline(halfWidth: Double, top: Double, height: Double, samples: Int = 12,
                        width: (Double) -> Double) -> VectorPath {
        var right: [Vec] = []
        for i in 0...samples {
            let u = (1 - cos(Double.pi * Double(i) / Double(samples))) / 2
            right.append(Vec(halfWidth * width(u), top + height * u))
        }
        let left = right.dropFirst().dropLast().reversed().map { Vec(-$0.x, $0.y) }
        return VectorPath.smoothClosed(right + left)
    }

    // MARK: Construcción

    public static func build(look rawLook: CreatureLook, genome: Genome? = nil, stage: LifeStage = .adult) -> ArtPart {
        let look = individualized(rawLook, genome: genome)
        let m = metrics(for: look, stage: stage)
        let base = RGBA(hex: look.base), belly = RGBA(hex: look.belly), accent = RGBA(hex: look.accent)
        let detail = RGBA(hex: look.detail), eye = RGBA(hex: look.eye)
        let glow = look.glow.map { RGBA(hex: $0) } ?? accent.lighter(0.5)
        let rim = detail.alpha(0.42)
        let extras = Set(look.extras)
        let glowTips = extras.contains("glowTips")

        var parts: [ArtPart] = []

        parts.append(ArtPart("shadow", at: Vec(0, 2), z: -10, shapes: [
            .fill(.ellipse(cx: 0, cy: 0, rx: m.halfWidth * 1.15, ry: 9), RGBA(hex: "#1B1A2A"), opacity: 0.2, blur: 4),
        ]))

        // Cola.
        if let tail = tailPart(look, m, base: base, belly: belly, accent: accent, detail: detail, glow: glow, glowTips: glowTips) {
            parts.append(tail)
        }
        if extras.contains("backFin") {
            let fin = VectorPath.smoothClosed([Vec(0, 0), Vec(-9, -16), Vec(-3, -40), Vec(6, -22), Vec(10, 0)])
            parts.append(ArtPart("backFin", at: Vec(m.halfWidth * 0.5, m.bodyTop + m.bodyHeight * 0.34), z: -6, rotation: 0.5, shapes: [
                ArtShape(fin, fill: .vertical(accent.lighter(0.15), accent.darker(0.1)), stroke: rim, strokeWidth: 1.4),
            ]))
        }

        // Brazos tipo ala: detrás del cuerpo.
        if look.arms == "wing" {
            for side in [-1.0, 1.0] {
                parts.append(armPart(look, m, side: side, base: base, accent: accent, detail: detail, belly: belly))
            }
        }

        // Cuerpo.
        let bodyPath = outline(halfWidth: m.halfWidth, top: m.bodyTop, height: m.bodyHeight) { profile(look.body, $0) }
        var bodyShapes: [ArtShape] = [
            ArtShape(bodyPath, fill: .volume(base), stroke: rim, strokeWidth: 1.8),
        ]
        let bellyScale = look.pattern == "belly" ? 1.0 : 0.82
        let bellyCY = m.bodyTop + m.bodyHeight * 0.64
        bodyShapes.append(ArtShape(.ellipse(cx: 0, cy: bellyCY, rx: m.halfWidth * 0.62 * bellyScale, ry: m.bodyHeight * 0.29 * bellyScale),
                                   fill: .radial(inner: belly, outer: belly.mix(base, 0.35), center: Vec(0.5, 0.4), radius: 0.7),
                                   opacity: 0.95))
        bodyShapes.append(contentsOf: bodyPattern(look, m, accent: accent, detail: detail, glow: glow))
        if extras.contains("chestStar") {
            bodyShapes.append(.fill(.circle(cx: 0, cy: m.bodyTop + m.bodyHeight * 0.44, r: 9), glow, opacity: 0.5, blur: 4))
            bodyShapes.append(.fill(.sparkle(cx: 0, cy: m.bodyTop + m.bodyHeight * 0.44, r: 8), glow.lighter(0.4)))
        }
        parts.append(ArtPart("body", z: 0, shapes: bodyShapes))

        // Pies.
        for side in [-1.0, 1.0] {
            let foot = VectorPath.ellipse(cx: 0, cy: 0, rx: 14, ry: 8.5)
            parts.append(ArtPart(side < 0 ? "footL" : "footR", at: Vec(side * m.halfWidth * 0.44, -5), z: 1, shapes: [
                ArtShape(foot, fill: .volume(base.darker(0.1)), stroke: rim, strokeWidth: 1.4),
            ]))
        }

        // Cuello: collar o melena.
        let neckY = m.bodyTop + m.bodyHeight * 0.2
        if extras.contains("mane") {
            var shapes: [ArtShape] = []
            let count = 9
            for i in 0..<count {
                let t = Double(i) / Double(count - 1)
                let angle = Double.pi * (0.08 + 0.84 * t)
                let x = cos(angle) * m.halfWidth * 0.86
                let y = neckY + sin(angle) * 15
                shapes.append(ArtShape(.circle(cx: x, cy: y, r: 10.5), fill: .volume(belly.mix(base, 0.12), light: 0.1, shade: 0.1)))
            }
            parts.append(ArtPart("mane", z: 2, shapes: shapes))
        } else if extras.contains("collar") {
            var shapes: [ArtShape] = []
            let count = 7
            for i in 0..<count {
                let t = Double(i) / Double(count - 1)
                let x = (t - 0.5) * m.halfWidth * 1.3
                let y = neckY + 8 - pow((t - 0.5) * 2, 2) * 7
                shapes.append(ArtShape(.leaf(length: 13, width: 6.5).rotated(Double.pi).translated(x, y - 2),
                                       fill: .vertical(accent.lighter(0.2), accent), stroke: rim, strokeWidth: 0.9))
            }
            parts.append(ArtPart("collar", z: 2, shapes: shapes))
        }

        // Brazos delanteros.
        if look.arms != "wing" {
            for side in [-1.0, 1.0] {
                parts.append(armPart(look, m, side: side, base: base, accent: accent, detail: detail, belly: belly))
            }
        }

        parts.append(headPart(look, m, genome: genome, base: base, belly: belly, accent: accent, detail: detail,
                              eye: eye, glow: glow, rim: rim))

        return ArtPart("creature", children: parts)
    }

    // MARK: Piezas

    static func armPart(_ look: CreatureLook, _ m: Metrics, side: Double, base: RGBA, accent: RGBA, detail: RGBA,
                        belly: RGBA) -> ArtPart {
        let name = side < 0 ? "armL" : "armR"
        let rim = detail.alpha(0.42)
        let shoulderY = m.bodyTop + m.bodyHeight * 0.4
        let shoulderX = side * m.halfWidth * profile(look.body, 0.4) * 0.9
        switch look.arms {
        case "fin":
            let fin = VectorPath.smoothClosed([Vec(0, -4), Vec(9, 4), Vec(10, 22), Vec(2, 36), Vec(-7, 22), Vec(-7, 4)])
            let path = side < 0 ? fin.mirroredX() : fin
            return ArtPart(name, at: Vec(shoulderX, shoulderY), z: 3, rotation: -side * 0.55, shapes: [
                ArtShape(path, fill: .vertical(base.lighter(0.05), accent.mix(base, 0.35)), stroke: rim, strokeWidth: 1.4),
                .line(VectorPath.smoothOpen([Vec(side * 1, 8), Vec(side * 2, 28)]), detail.alpha(0.3), width: 1.2),
            ])
        case "wing":
            var shapes: [ArtShape] = []
            let lengths = [50.0, 42, 32]
            for (i, length) in lengths.enumerated() {
                let angle = side * (2.35 - Double(i) * 0.36)
                let feather = VectorPath.leaf(length: length, width: 11).rotated(angle)
                let color = i == 0 ? accent.mix(base, 0.3) : base.darker(0.06 * Double(i))
                shapes.append(ArtShape(feather, fill: .vertical(color.lighter(0.12), color.darker(0.08)), stroke: rim, strokeWidth: 1.2))
            }
            return ArtPart(name, at: Vec(shoulderX * 0.9, shoulderY - 4), z: -3, shapes: shapes)
        default:
            let paw = VectorPath.ellipse(cx: 0, cy: 14, rx: 8.5, ry: 15)
            return ArtPart(name, at: Vec(shoulderX, shoulderY), z: 3, rotation: -side * 0.42, shapes: [
                ArtShape(paw, fill: .volume(base.darker(0.04)), stroke: rim, strokeWidth: 1.4),
                .fill(.ellipse(cx: 0, cy: 23, rx: 5, ry: 4), belly, opacity: 0.55),
            ])
        }
    }

    static func tailPart(_ look: CreatureLook, _ m: Metrics, base: RGBA, belly: RGBA, accent: RGBA, detail: RGBA,
                         glow: RGBA, glowTips: Bool) -> ArtPart? {
        let rim = detail.alpha(0.42)
        let position = Vec(m.halfWidth * 0.66, -m.bodyHeight * 0.2 - 6)
        var shapes: [ArtShape] = []
        var rotation = 0.0
        switch look.tail {
        case "puff":
            shapes.append(ArtShape(.circle(cx: 12, cy: -4, r: 15), fill: .volume(belly.mix(base, 0.15)), stroke: rim, strokeWidth: 1.3))
            shapes.append(.fill(.circle(cx: 20, cy: -12, r: 7), belly.lighter(0.2), opacity: 0.8))
        case "leaf":
            rotation = 1.05
            shapes.append(ArtShape(.leaf(length: 46, width: 15), fill: .vertical(accent.lighter(0.15), base.darker(0.05)), stroke: rim, strokeWidth: 1.3))
            shapes.append(.line(VectorPath.smoothOpen([Vec(0, -4), Vec(0, -40)]), detail.alpha(0.4), width: 1.3))
        case "fan":
            rotation = 0.95
            for (i, angle) in [-0.55, 0.0, 0.55].enumerated() {
                let lobe = VectorPath.leaf(length: i == 1 ? 40 : 33, width: 12).rotated(angle)
                shapes.append(ArtShape(lobe, fill: .vertical(accent.lighter(0.25), accent.mix(base, 0.4)), stroke: rim, strokeWidth: 1.2))
            }
        case "ribbon":
            let curve = VectorPath.smoothOpen([Vec(0, 0), Vec(16, -10), Vec(24, -28), Vec(40, -34), Vec(50, -52)])
            shapes.append(.line(curve, accent.mix(base, 0.25), width: 10))
            shapes.append(.line(curve, accent.lighter(0.35), width: 3.5, opacity: 0.8))
        case "comet":
            rotation = 1.0
            shapes.append(ArtShape(.leaf(length: 40, width: 9), fill: .vertical(glow, base), stroke: rim, strokeWidth: 1.1))
            shapes.append(.fill(.circle(cx: 0, cy: -42, r: 11), glow, opacity: 0.55, blur: 5))
            shapes.append(.fill(.star(cx: 0, cy: -42, points: 5, outer: 9, inner: 4.2), glow.lighter(0.3)))
        case "curl":
            var points: [Vec] = []
            for i in 0...16 {
                let t = Double(i) / 16
                let angle = Double.pi + t * 2 * Double.pi * 1.55
                let radius = 25 - t * 18
                points.append(Vec(25 + cos(angle) * radius, -20 + sin(angle) * radius))
            }
            let curve = VectorPath.smoothOpen([Vec(0, 0)] + points)
            shapes.append(.line(curve, base.darker(0.05), width: 9))
            shapes.append(.line(curve, accent.lighter(0.2), width: 3, opacity: 0.7))
        default:
            return nil
        }
        if glowTips, look.tail == "curl" || look.tail == "ribbon" {
            let tip = look.tail == "ribbon" ? Vec(50, -52) : Vec(25 + cos(Double.pi * 4.1) * 7, -20 + sin(Double.pi * 4.1) * 7)
            shapes.append(.fill(.circle(cx: tip.x, cy: tip.y, r: 9), glow, opacity: 0.5, blur: 4))
            shapes.append(.fill(.circle(cx: tip.x, cy: tip.y, r: 4), glow.lighter(0.4)))
        }
        return ArtPart("tail", at: position, z: -5, rotation: rotation, shapes: shapes)
    }

    static func bodyPattern(_ look: CreatureLook, _ m: Metrics, accent: RGBA, detail: RGBA, glow: RGBA) -> [ArtShape] {
        var shapes: [ArtShape] = []
        let top = m.bodyTop, h = m.bodyHeight, w = m.halfWidth
        switch look.pattern {
        case "spots":
            for (x, u, r) in [(-0.58, 0.5, 6.5), (0.6, 0.56, 5.5), (-0.5, 0.72, 4.5), (0.5, 0.76, 5.0)] {
                shapes.append(.fill(.ellipse(cx: x * w * profile(look.body, u), cy: top + h * u, rx: r, ry: r * 0.85), accent, opacity: 0.6))
            }
        case "stripes":
            for side in [-1.0, 1.0] {
                for u in [0.5, 0.62, 0.74] {
                    let edge = side * w * profile(look.body, u)
                    var stripe = VectorPath()
                    stripe.move(edge * 0.985, top + h * u - 4)
                    stripe.quad(edge * 0.7, top + h * u - 1, edge * 0.56, top + h * u + 3)
                    stripe.quad(edge * 0.74, top + h * u + 4, edge * 0.985, top + h * u + 5)
                    stripe.close()
                    shapes.append(.fill(stripe, detail, opacity: 0.45))
                }
            }
        case "stars":
            for (x, u, r) in [(-0.5, 0.5, 5.0), (0.52, 0.6, 4.0), (-0.34, 0.8, 3.5)] {
                shapes.append(.fill(.sparkle(cx: x * w, cy: top + h * u, r: r), glow, opacity: 0.9))
            }
        case "scales":
            for row in 0..<3 {
                let y = top + h * (0.54 + Double(row) * 0.09)
                let count = 3 - (row % 2)
                for i in 0..<count {
                    let x = (Double(i) - Double(count - 1) / 2) * 13
                    var arc = VectorPath()
                    arc.move(x - 5.5, y)
                    arc.quad(x, y + 7, x + 5.5, y)
                    shapes.append(.line(arc, detail, width: 1.3, opacity: 0.35))
                }
            }
        case "bands":
            for (u1, u2) in [(0.6, 0.67), (0.76, 0.83)] {
                var points: [Vec] = []
                for i in 0...6 {
                    let u = u1 + (u2 - u1) * Double(i) / 6
                    points.append(Vec(w * profile(look.body, u) * 0.975, top + h * u))
                }
                let left = points.reversed().map { Vec(-$0.x, $0.y) }
                shapes.append(.fill(.polygon(points + left), detail, opacity: 0.28))
            }
        default:
            break
        }
        return shapes
    }

    static func headPart(_ look: CreatureLook, _ m: Metrics, genome: Genome?, base: RGBA, belly: RGBA, accent: RGBA,
                         detail: RGBA, eye: RGBA, glow: RGBA, rim: RGBA) -> ArtPart {
        let rx = m.headRX, ry = m.headRY
        let extras = Set(look.extras)
        let glowTips = extras.contains("glowTips")
        var children: [ArtPart] = []

        let headPath = outline(halfWidth: rx, top: -ry, height: ry * 2, samples: 12) { u in
            pow(sin(Double.pi * u), 0.5) * (0.93 + 0.1 * exp(-pow((u - 0.66) / 0.2, 2)))
        }
        var headShapes: [ArtShape] = [ArtShape(headPath, fill: .volume(base), stroke: rim, strokeWidth: 1.8)]
        if look.pattern == "belly" {
            headShapes.append(ArtShape(.ellipse(cx: 0, cy: ry * 0.42, rx: rx * 0.6, ry: ry * 0.44),
                                       fill: .radial(inner: belly, outer: belly.mix(base, 0.5), center: Vec(0.5, 0.5), radius: 0.6),
                                       opacity: 0.9))
        }
        switch look.pattern {
        case "spots":
            for (x, y, r) in [(-0.5, -0.62, 6.0), (0.3, -0.72, 4.5), (0.62, -0.5, 5.0)] {
                headShapes.append(.fill(.ellipse(cx: x * rx, cy: y * ry, rx: r, ry: r * 0.8), accent, opacity: 0.6))
            }
        case "stripes":
            for x in [-0.22, 0.0, 0.22] {
                let stripe = VectorPath.leaf(length: 15 - abs(x) * 20, width: 3.6).rotated(Double.pi).translated(x * rx, -ry * 0.97)
                headShapes.append(.fill(stripe, detail, opacity: 0.45))
            }
        case "stars":
            headShapes.append(.fill(.sparkle(cx: 0, cy: -ry * 0.56, r: 6), glow))
            headShapes.append(.fill(.sparkle(cx: rx * 0.3, cy: -ry * 0.72, r: 3), glow, opacity: 0.8))
        case "freckles":
            for side in [-1.0, 1.0] {
                for (dx, dy) in [(0.0, 0.0), (0.09, -0.07), (0.11, 0.07)] {
                    headShapes.append(.fill(.circle(cx: side * rx * (0.6 + dx), cy: ry * (0.36 + dy), r: 1.5), detail, opacity: 0.5))
                }
            }
        default:
            break
        }
        // Marca de la frente: propia de cada individuo.
        if let genome {
            let y = -ry * 0.5
            switch genome.expressed("marks") {
            case 1: headShapes.append(.fill(.circle(cx: 0, cy: y, r: 3.2), accent, opacity: 0.8))
            case 2: headShapes.append(.fill(.star(cx: 0, cy: y, points: 2, outer: 5.5, inner: 3), accent, opacity: 0.8))
            case 3: headShapes.append(.fill(.leaf(length: 9, width: 4).translated(0, y + 4), accent, opacity: 0.8))
            case 4:
                headShapes.append(.fill(.circle(cx: -4, cy: y, r: 2.2), accent, opacity: 0.8))
                headShapes.append(.fill(.circle(cx: 4, cy: y, r: 2.2), accent, opacity: 0.8))
            case 5 where look.pattern != "stars":
                headShapes.append(.fill(.sparkle(cx: 0, cy: y, r: 5), accent.lighter(0.3)))
            default: break
            }
        }

        children.append(contentsOf: earParts(look, m, base: base, belly: belly, accent: accent, detail: detail, glow: glow, glowTips: glowTips))

        if extras.contains("cheekFluff") {
            for side in [-1.0, 1.0] {
                var shapes: [ArtShape] = []
                for (angle, length) in [(1.25, 15.0), (1.65, 18.0), (2.05, 14.0)] {
                    shapes.append(ArtShape(VectorPath.leaf(length: length, width: 6.5).rotated(side * angle),
                                           fill: .solid(base.lighter(0.08)), stroke: rim, strokeWidth: 1))
                }
                children.append(ArtPart(side < 0 ? "fluffL" : "fluffR", at: Vec(side * rx * 0.88, ry * 0.3), z: -0.5, shapes: shapes))
            }
        }
        if extras.contains("browTufts") {
            var shapes: [ArtShape] = []
            for (angle, length) in [(-0.45, 13.0), (0.0, 18.0), (0.45, 13.0)] {
                shapes.append(ArtShape(VectorPath.leaf(length: length, width: 5).rotated(angle),
                                       fill: .solid(base.lighter(0.1)), stroke: rim, strokeWidth: 1))
            }
            children.append(ArtPart("tuft", at: Vec(0, -ry * 0.96), z: 1, shapes: shapes))
        }

        // Rostro.
        let er = m.eyeRadius, ex = m.eyeOffsetX, ey = m.eyeY
        let irisTint = genome.map { RGBA(hex: irisTints[$0.expressed("eyes") % irisTints.count]) } ?? accent
        var face: [ArtPart] = []
        for side in [-1.0, 1.0] {
            let almond = look.eyes == "almond"
            let erx = er * (almond ? 1.06 : 0.92), ery = er * (almond ? 0.84 : 1.0)
            var shapes: [ArtShape] = [
                ArtShape(.ellipse(cx: 0, cy: 0, rx: erx, ry: ery),
                         fill: .radial(inner: eye.lighter(0.18), outer: eye, center: Vec(0.5, 0.35), radius: 0.7)),
                .fill(.ellipse(cx: 0, cy: ery * 0.42, rx: erx * 0.62, ry: ery * 0.4), irisTint, opacity: 0.38),
                .fill(.circle(cx: -erx * 0.3, cy: -ery * 0.34, r: er * (look.eyes == "sparkle" ? 0.36 : 0.3)), .white),
                .fill(.circle(cx: erx * 0.32, cy: ery * 0.3, r: er * 0.14), .white, opacity: 0.85),
            ]
            if look.eyes == "sparkle" {
                shapes.append(.fill(.sparkle(cx: erx * 0.28, cy: -ery * 0.36, r: er * 0.2), .white, opacity: 0.9))
            }
            if look.eyes == "sleepy" {
                var lid = VectorPath()
                lid.move(-erx * 1.08, -ery * 0.1)
                lid.quad(0, ery * 0.25, erx * 1.08, -ery * 0.1)
                lid.line(erx * 1.08, -ery * 1.1)
                lid.line(-erx * 1.08, -ery * 1.1)
                lid.close()
                shapes.append(.fill(lid, base.lighter(0.04)))
                var lash = VectorPath()
                lash.move(-erx * 1.02, -ery * 0.1)
                lash.quad(0, ery * 0.25, erx * 1.02, -ery * 0.1)
                shapes.append(.line(lash, eye, width: 1.8, opacity: 0.7))
            }
            face.append(ArtPart(side < 0 ? "eyeL" : "eyeR", at: Vec(side * ex, ey), z: 1, shapes: shapes))

            // Párpado: escalado en vertical desde el borde superior para parpadear.
            var lidPath = VectorPath.ellipse(cx: 0, cy: er, rx: er * 1.16, ry: er * 1.12)
            lidPath = lidPath + VectorPath()
            var lashPath = VectorPath()
            lashPath.move(-er * 1.0, er * 1.55)
            lashPath.quad(0, er * 2.25, er * 1.0, er * 1.55)
            face.append(ArtPart(side < 0 ? "lidL" : "lidR", at: Vec(side * ex, ey - er * 1.05), z: 2, hidden: true, shapes: [
                .fill(lidPath, base.lighter(0.04)),
                .line(lashPath, eye, width: 2, opacity: 0.75),
            ]))
        }
        // Ojos cerrados: contento (arco hacia arriba) y dormido (arco hacia abajo).
        for (name, direction) in [("eyesHappy", -1.0), ("eyesSleep", 1.0)] {
            var shapes: [ArtShape] = []
            for side in [-1.0, 1.0] {
                var arc = VectorPath()
                arc.move(side * ex - er * 0.85, ey + direction * er * -0.15)
                arc.quad(side * ex, ey + direction * er * 0.75, side * ex + er * 0.85, ey + direction * er * -0.15)
                shapes.append(.line(arc, eye, width: 2.8))
            }
            face.append(ArtPart(name, z: 1, hidden: true, shapes: shapes))
        }
        // Mejillas.
        var cheekShapes: [ArtShape] = []
        for side in [-1.0, 1.0] {
            cheekShapes.append(.fill(.ellipse(cx: side * (ex + er * 0.95), cy: ey + er * 1.25, rx: er * 0.62, ry: er * 0.38),
                                     RGBA(hex: "#F08A75"), opacity: 0.4, blur: 1.6))
        }
        face.append(ArtPart("cheeks", z: 0.5, shapes: cheekShapes))

        // Hocico: solo en formas de pelaje.
        let hasNose = ["leaf", "leafLong", "tuft", "plume"].contains(look.ears)
        let mouthY = ey + er * (hasNose ? 1.5 : 1.3)
        if hasNose {
            face.append(ArtPart("nose", at: Vec(0, ey + er * 0.95), z: 1, shapes: [
                .fill(.ellipse(cx: 0, cy: 0, rx: 3.6, ry: 2.5), detail.darker(0.3)),
                .fill(.ellipse(cx: -1, cy: -0.8, rx: 1.2, ry: 0.7), .white, opacity: 0.5),
            ]))
        }
        let ink = eye
        var smile = VectorPath(); smile.move(-6.5, 0); smile.quad(0, 7, 6.5, 0)
        var sad = VectorPath(); sad.move(-5.5, 3.5); sad.quad(0, -3, 5.5, 3.5)
        var flat = VectorPath(); flat.move(-4.5, 1.5); flat.line(4.5, 1.5)
        let open = VectorPath.smoothClosed([Vec(-7, 0), Vec(0, -1.5), Vec(7, 0), Vec(4.5, 8.5), Vec(0, 10), Vec(-4.5, 8.5)])
        face.append(ArtPart("mouthSmile", at: Vec(0, mouthY), z: 1, shapes: [.line(smile, ink, width: 2.6)]))
        face.append(ArtPart("mouthSad", at: Vec(0, mouthY), z: 1, hidden: true, shapes: [.line(sad, ink, width: 2.6)]))
        face.append(ArtPart("mouthFlat", at: Vec(0, mouthY), z: 1, hidden: true, shapes: [.line(flat, ink, width: 2.6)]))
        face.append(ArtPart("mouthO", at: Vec(0, mouthY), z: 1, hidden: true, shapes: [
            .fill(.ellipse(cx: 0, cy: 3, rx: 3.6, ry: 4.6), ink.darker(0.2)),
        ]))
        face.append(ArtPart("mouthOpen", at: Vec(0, mouthY), z: 1, hidden: true, shapes: [
            ArtShape(open, fill: .solid(RGBA(hex: "#5A2A32")), stroke: ink, strokeWidth: 1.6),
            .fill(.ellipse(cx: 0, cy: 7.2, rx: 3.6, ry: 2.4), RGBA(hex: "#F08A75")),
        ]))
        if extras.contains("whiskers") {
            var shapes: [ArtShape] = []
            for side in [-1.0, 1.0] {
                for dy in [-3.0, 4.0] {
                    var whisker = VectorPath()
                    whisker.move(side * (ex + er * 1.4), mouthY - 4 + dy)
                    whisker.quad(side * (rx * 0.98), mouthY - 6 + dy * 1.6, side * (rx * 1.22), mouthY - 2 + dy * 2.2)
                    shapes.append(.line(whisker, accent.lighter(0.2), width: 1.5, opacity: 0.9))
                }
            }
            face.append(ArtPart("whiskers", z: 0.8, shapes: shapes))
        }
        children.append(ArtPart("face", z: 2, children: face))

        return ArtPart("head", at: Vec(0, m.headCenterY), z: 5, shapes: headShapes, children: children)
    }

    static func earParts(_ look: CreatureLook, _ m: Metrics, base: RGBA, belly: RGBA, accent: RGBA, detail: RGBA,
                         glow: RGBA, glowTips: Bool) -> [ArtPart] {
        let rx = m.headRX, ry = m.headRY, s = look.earSize
        let rim = detail.alpha(0.42)
        var parts: [ArtPart] = []
        func glowDot(_ at: Vec, _ r: Double) -> [ArtShape] {
            [.fill(.circle(cx: at.x, cy: at.y, r: r * 2.1), glow, opacity: 0.5, blur: r * 0.9),
             .fill(.circle(cx: at.x, cy: at.y, r: r), glow.lighter(0.35))]
        }
        switch look.ears {
        case "leaf", "leafLong":
            let long = look.ears == "leafLong"
            let length = (long ? 66.0 : 46.0) * s, width = (long ? 13.0 : 15.0) * s
            for side in [-1.0, 1.0] {
                let bend = side * (long ? 9.0 : 3.0)
                var shapes: [ArtShape] = [
                    ArtShape(.leaf(length: length, width: width, bend: bend), fill: .vertical(base.lighter(0.1), base.darker(0.08)), stroke: rim, strokeWidth: 1.5),
                    .fill(.leaf(length: length * 0.72, width: width * 0.5, bend: bend * 0.7).translated(0, -length * 0.08), accent, opacity: 0.55),
                    .line(VectorPath.smoothOpen([Vec(0, -length * 0.1), Vec(bend * 0.5, -length * 0.55), Vec(bend, -length * 0.9)]), detail.alpha(0.35), width: 1.2),
                ]
                if glowTips { shapes.append(contentsOf: glowDot(Vec(bend, -length), 3.4)) }
                parts.append(ArtPart(side < 0 ? "earL" : "earR", at: Vec(side * rx * 0.56, -ry * 0.74), z: -1,
                                     rotation: side * (long ? 0.62 : 0.42), shapes: shapes))
            }
        case "tuft":
            for side in [-1.0, 1.0] {
                let outer = VectorPath.smoothClosed([Vec(-13 * s, 2), Vec(-9 * s, -20 * s), Vec(0, -32 * s), Vec(9 * s, -20 * s), Vec(13 * s, 2)])
                let inner = VectorPath.smoothClosed([Vec(-6.5 * s, 0), Vec(-4.5 * s, -14 * s), Vec(0, -22 * s), Vec(4.5 * s, -14 * s), Vec(6.5 * s, 0)])
                parts.append(ArtPart(side < 0 ? "earL" : "earR", at: Vec(side * rx * 0.6, -ry * 0.7), z: -1, rotation: side * 0.4, shapes: [
                    ArtShape(outer, fill: .volume(base), stroke: rim, strokeWidth: 1.5),
                    .fill(inner, belly.mix(accent, 0.35), opacity: 0.85),
                ]))
            }
        case "plume":
            for side in [-1.0, 1.0] {
                var shapes: [ArtShape] = []
                for (i, (angle, length)) in [(0.34, 50.0), (0.0, 62.0)].enumerated() {
                    let feather = VectorPath.leaf(length: length * s, width: 9.5 * s, bend: side * 6).rotated(side * angle)
                    let color = i == 0 ? accent : base.lighter(0.06)
                    shapes.append(ArtShape(feather, fill: .vertical(color.lighter(0.18), color.darker(0.06)), stroke: rim, strokeWidth: 1.3))
                }
                if glowTips { shapes.append(contentsOf: glowDot(Vec(side * 6, -62 * s), 3.2)) }
                parts.append(ArtPart(side < 0 ? "earL" : "earR", at: Vec(side * rx * 0.5, -ry * 0.78), z: -1, rotation: side * 0.5, shapes: shapes))
            }
        case "finEar":
            for side in [-1.0, 1.0] {
                let fin = VectorPath.smoothClosed([Vec(0, 6), Vec(-10 * s, -8 * s), Vec(-13 * s, -30 * s), Vec(-3 * s, -24 * s),
                                                   Vec(2 * s, -40 * s), Vec(9 * s, -25 * s), Vec(17 * s, -28 * s), Vec(11 * s, -6 * s)])
                var shapes: [ArtShape] = [
                    ArtShape(fin, fill: .vertical(accent.lighter(0.3), accent.mix(base, 0.3)), stroke: rim, strokeWidth: 1.4),
                ]
                for tip in [Vec(-10 * s, -26 * s), Vec(2 * s, -35 * s), Vec(13 * s, -24 * s)] {
                    shapes.append(.line(VectorPath.smoothOpen([Vec(1, 0), tip]), detail.alpha(0.3), width: 1.1))
                }
                let path = side < 0 ? shapes.map { shape -> ArtShape in
                    var copy = shape; copy.path = shape.path.mirroredX(); return copy
                } : shapes
                parts.append(ArtPart(side < 0 ? "earL" : "earR", at: Vec(side * rx * 0.86, -ry * 0.36), z: -1, rotation: side * 0.95, shapes: path))
            }
        case "crest":
            var shapes: [ArtShape] = []
            for (x, length, width) in [(-13.0, 28.0, 10.0), (0.0, 42.0, 12.0), (13.0, 28.0, 10.0)] {
                let petal = VectorPath.leaf(length: length * s, width: width * s).rotated(x * 0.022).translated(x * s, 0)
                shapes.append(ArtShape(petal, fill: .vertical(accent.lighter(0.3), accent.mix(base, 0.25)), stroke: rim, strokeWidth: 1.3))
            }
            if glowTips { shapes.append(contentsOf: glowDot(Vec(0, -42 * s), 3.4)) }
            parts.append(ArtPart("crest", at: Vec(0, -ry * 0.9), z: -1, shapes: shapes))
            for side in [-1.0, 1.0] {
                let fin = VectorPath.smoothClosed([Vec(0, 5), Vec(-8, -6), Vec(-9, -20), Vec(0, -26), Vec(9, -17), Vec(8, -4)])
                parts.append(ArtPart(side < 0 ? "earL" : "earR", at: Vec(side * rx * 0.9, -ry * 0.22), z: -1, rotation: side * 1.15, shapes: [
                    ArtShape(fin, fill: .vertical(accent.lighter(0.25), accent.mix(base, 0.35)), stroke: rim, strokeWidth: 1.3),
                ]))
            }
        case "antenna", "antennaCurl":
            let curl = look.ears == "antennaCurl"
            for side in [-1.0, 1.0] {
                var points = [Vec(0, 0), Vec(side * 3 * s, -18 * s), Vec(side * 10 * s, -34 * s), Vec(side * 20 * s, -44 * s)]
                var tip = Vec(side * 20 * s, -44 * s)
                if curl {
                    points = [Vec(0, 0), Vec(side * 2 * s, -18 * s), Vec(side * 9 * s, -36 * s), Vec(side * 20 * s, -42 * s),
                              Vec(side * 26 * s, -34 * s), Vec(side * 21 * s, -27 * s), Vec(side * 15 * s, -31 * s)]
                    tip = Vec(side * 15 * s, -31 * s)
                }
                var shapes: [ArtShape] = [
                    .line(VectorPath.smoothOpen(points), base.darker(0.12), width: 3.6),
                ]
                shapes.append(contentsOf: glowTips ? glowDot(tip, 5) : [.fill(.circle(cx: tip.x, cy: tip.y, r: 5), accent)])
                parts.append(ArtPart(side < 0 ? "earL" : "earR", at: Vec(side * rx * 0.34, -ry * 0.9), z: -1, shapes: shapes))
            }
        default:
            break
        }
        return parts
    }
}
