import Foundation

/// Escenarios dibujados en un lienzo lógico de 390 × 844 (retrato). El suelo empieza en `horizon`.
public enum RoomArt {
    public static let width = 390.0
    public static let height = 844.0
    public static let horizon = 520.0

    /// Puntos de interés de una habitación, en coordenadas del lienzo.
    public struct Anchors: Equatable, Sendable {
        public var creature: Vec
        public var bed: Vec
        public var foodSpot: Vec
        public var waterSpot: Vec
        public var tub: Vec
        public var toilet: Vec
        public var toy: Vec
        public var lamp: Vec
        public var window: Vec
        public var dirtSpots: [Vec]
    }

    public static func anchors(_ room: RoomID) -> Anchors {
        switch room {
        case .den:
            return Anchors(creature: Vec(205, 652), bed: Vec(96, 612), foodSpot: Vec(262, 668), waterSpot: Vec(300, 668),
                           tub: Vec(0, 0), toilet: Vec(0, 0), toy: Vec(306, 640), lamp: Vec(118, 178), window: Vec(282, 262),
                           dirtSpots: [Vec(150, 690), Vec(318, 612), Vec(60, 668), Vec(250, 600), Vec(336, 690)])
        case .washKitchen:
            return Anchors(creature: Vec(170, 660), bed: Vec(0, 0), foodSpot: Vec(120, 676), waterSpot: Vec(92, 676),
                           tub: Vec(288, 618), toilet: Vec(62, 606), toy: Vec(0, 0), lamp: Vec(196, 150), window: Vec(292, 236),
                           dirtSpots: [Vec(190, 700), Vec(336, 690), Vec(40, 690), Vec(230, 610), Vec(130, 612)])
        }
    }

    /// Tinte ambiental que se superpone a toda la escena según la hora y la lámpara.
    public static func ambient(_ phase: DayPhase, lampOn: Bool) -> RGBA {
        switch phase {
        case .dawn: return RGBA(hex: "#FFC79A", alpha: 0.12)
        case .day: return RGBA(hex: "#FFFFFF", alpha: 0)
        case .dusk: return RGBA(hex: "#E8875A", alpha: 0.18)
        case .night: return RGBA(hex: "#141B3C", alpha: lampOn ? 0.26 : 0.52)
        }
    }

    // MARK: Cielo de la ventana

    static func sky(_ phase: DayPhase, in rect: (x: Double, y: Double, w: Double, h: Double)) -> [ArtShape] {
        let (x, y, w, h) = rect
        var shapes: [ArtShape] = []
        let top: RGBA, bottom: RGBA
        switch phase {
        case .dawn: (top, bottom) = (RGBA(hex: "#F3B9A0"), RGBA(hex: "#FBE6C4"))
        case .day: (top, bottom) = (RGBA(hex: "#9DD3E8"), RGBA(hex: "#E6F4EC"))
        case .dusk: (top, bottom) = (RGBA(hex: "#8E7FC0"), RGBA(hex: "#F6B58A"))
        case .night: (top, bottom) = (RGBA(hex: "#1B2247"), RGBA(hex: "#3C4A7A"))
        }
        shapes.append(ArtShape(.rect(x: x, y: y, w: w, h: h), fill: .vertical(top, bottom)))
        switch phase {
        case .dawn:
            shapes.append(.fill(.circle(cx: x + w * 0.3, cy: y + h * 0.66, r: w * 0.3), RGBA(hex: "#FFF3D6"), opacity: 0.6, blur: 8))
            shapes.append(.fill(.circle(cx: x + w * 0.3, cy: y + h * 0.66, r: w * 0.13), RGBA(hex: "#FFE9A8")))
        case .day:
            shapes.append(.fill(.circle(cx: x + w * 0.72, cy: y + h * 0.26, r: w * 0.11), RGBA(hex: "#FFF3C4")))
            for (cx, cy, s) in [(0.3, 0.3, 1.0), (0.62, 0.5, 0.7)] {
                for (dx, r) in [(-12.0, 8.0), (0, 11), (13, 8)] {
                    shapes.append(.fill(.circle(cx: x + w * cx + dx * s, cy: y + h * cy, r: r * s), .white, opacity: 0.85))
                }
            }
        case .dusk:
            shapes.append(.fill(.circle(cx: x + w * 0.7, cy: y + h * 0.68, r: w * 0.28), RGBA(hex: "#FFD9A0"), opacity: 0.55, blur: 8))
            shapes.append(.fill(.circle(cx: x + w * 0.7, cy: y + h * 0.68, r: w * 0.12), RGBA(hex: "#FFC27A")))
        case .night:
            shapes.append(.fill(.circle(cx: x + w * 0.68, cy: y + h * 0.3, r: w * 0.2), RGBA(hex: "#FFF6D8"), opacity: 0.3, blur: 7))
            shapes.append(.fill(.circle(cx: x + w * 0.68, cy: y + h * 0.3, r: w * 0.1), RGBA(hex: "#FFF6D8")))
            shapes.append(.fill(.circle(cx: x + w * 0.73, cy: y + h * 0.27, r: w * 0.085), top))
            var rng = SeededRNG(seed: 21)
            for _ in 0..<12 {
                shapes.append(.fill(.sparkle(cx: x + rng.nextDouble(in: 0.06...0.94) * w, cy: y + rng.nextDouble(in: 0.06...0.6) * h,
                                             r: rng.nextDouble(in: 1.6...3.4)), RGBA(hex: "#FFF6D8"), opacity: 0.9))
            }
        }
        // Colinas del valle.
        let dark = phase == .night
        let far = dark ? RGBA(hex: "#2F3D66") : RGBA(hex: "#A9C5A0")
        let near = dark ? RGBA(hex: "#243055") : RGBA(hex: "#7FA487")
        shapes.append(.fill(VectorPath.smoothClosed([Vec(x, y + h), Vec(x, y + h * 0.74), Vec(x + w * 0.25, y + h * 0.64), Vec(x + w * 0.55, y + h * 0.76),
                                                     Vec(x + w * 0.8, y + h * 0.66), Vec(x + w, y + h * 0.72), Vec(x + w, y + h)], tension: 0.7), far))
        shapes.append(.fill(VectorPath.smoothClosed([Vec(x, y + h), Vec(x, y + h * 0.88), Vec(x + w * 0.3, y + h * 0.8), Vec(x + w * 0.62, y + h * 0.9),
                                                     Vec(x + w, y + h * 0.82), Vec(x + w, y + h)], tension: 0.7), near))
        return shapes
    }

    static func plank(_ y: Double, _ color: RGBA) -> ArtShape {
        var line = VectorPath(); line.move(0, y); line.line(width, y)
        return .line(line, color, width: 1.4, opacity: 0.35)
    }

    static func pottedPlant(at p: Vec, scale: Double = 1, leaf: RGBA = Palette.moss) -> [ArtShape] {
        var shapes: [ArtShape] = []
        for (angle, length) in [(-0.7, 30.0), (-0.25, 38.0), (0.2, 36.0), (0.7, 28.0)] {
            shapes.append(ArtShape(VectorPath.leaf(length: length * scale, width: 9 * scale, bend: angle * 8).rotated(angle).translated(p.x, p.y - 14 * scale),
                                   fill: .vertical(leaf.lighter(0.2), leaf), stroke: leaf.darker(0.3).alpha(0.5), strokeWidth: 1))
        }
        var pot = VectorPath()
        pot.move(p.x - 13 * scale, p.y - 18 * scale); pot.line(p.x + 13 * scale, p.y - 18 * scale)
        pot.line(p.x + 9 * scale, p.y); pot.line(p.x - 9 * scale, p.y); pot.close()
        shapes.append(ArtShape(pot, fill: .vertical(Palette.terracotta.lighter(0.1), Palette.terracotta.darker(0.1)), stroke: Palette.ink.alpha(0.3), strokeWidth: 1.2))
        shapes.append(.fill(.roundedRect(x: p.x - 15 * scale, y: p.y - 22 * scale, w: 30 * scale, h: 6 * scale, r: 2), Palette.terracotta.lighter(0.18)))
        return shapes
    }

    // MARK: Habitaciones

    public static func background(_ room: RoomID, phase: DayPhase, lampOn: Bool) -> ArtPart {
        switch room {
        case .den: return den(phase: phase, lampOn: lampOn)
        case .washKitchen: return washKitchen(phase: phase, lampOn: lampOn)
        }
    }

    static func den(phase: DayPhase, lampOn: Bool) -> ArtPart {
        var s: [ArtShape] = []
        let rim = Palette.ink.alpha(0.3)
        // Pared.
        s.append(ArtShape(.rect(x: 0, y: 0, w: width, h: horizon), fill: .vertical(RGBA(hex: "#F1E2C8"), RGBA(hex: "#E6CDA9"))))
        var rng = SeededRNG(seed: 3)
        for row in 0..<9 {
            for col in 0..<7 {
                let x = Double(col) * 62 + (row % 2 == 0 ? 14 : 45), y = Double(row) * 58 + 30
                s.append(.fill(VectorPath.leaf(length: 13, width: 5).rotated(rng.nextDouble(in: -0.6...0.6)).translated(x, y), RGBA(hex: "#C9A877"), opacity: 0.22))
            }
        }
        // Vigas.
        s.append(ArtShape(.rect(x: 0, y: 0, w: width, h: 26), fill: .vertical(Palette.woodDark, Palette.wood)))
        for x in [26.0, 364.0] {
            s.append(ArtShape(.rect(x: x - 9, y: 26, w: 18, h: horizon - 26), fill: .linear(Palette.wood, Palette.woodDark, from: Vec(0, 0), to: Vec(1, 0)), opacity: 0.9))
        }
        // Guirnalda.
        var garland: [Vec] = []
        for i in 0...10 { let t = Double(i) / 10; garland.append(Vec(35 + 320 * t, 44 + sin(t * Double.pi) * 30)) }
        s.append(.line(VectorPath.smoothOpen(garland), Palette.moss.darker(0.2), width: 1.6))
        for (i, p) in garland.enumerated() where i > 0 && i < 10 {
            let color = [Palette.coral, Palette.gold, Palette.sage, RGBA(hex: "#B9A8E0")][i % 4]
            s.append(ArtShape(VectorPath.leaf(length: 15, width: 7).rotated(Double.pi).translated(p.x, p.y + 1), fill: .solid(color), stroke: rim, strokeWidth: 0.8))
        }
        // Ventana redonda.
        let w = Vec(282, 262), r = 74.0
        s.append(.fill(.circle(cx: w.x, cy: w.y + 4, r: r + 14), Palette.woodDark, opacity: 0.25, blur: 5))
        s.append(ArtShape(.circle(cx: w.x, cy: w.y, r: r + 11), fill: .vertical(Palette.wood.lighter(0.12), Palette.woodDark), stroke: rim, strokeWidth: 1.5))
        let denSky = ArtPart("sky", z: 0.2, shapes: sky(phase, in: (w.x - r, w.y - r, r * 2, r * 2)), clip: .circle(cx: w.x, cy: w.y, r: r))
        var f: [ArtShape] = []
        var bars = VectorPath(); bars.move(w.x - r, w.y); bars.line(w.x + r, w.y); bars.move(w.x, w.y - r); bars.line(w.x, w.y + r)
        f.append(.line(bars, Palette.wood, width: 5))
        f.append(ArtShape(.circle(cx: w.x, cy: w.y, r: r), stroke: Palette.woodDark, strokeWidth: 3))
        f.append(.fill(VectorPath.ellipse(cx: w.x - 28, cy: w.y - 30, rx: 12, ry: 26).rotated(0.5), .white, opacity: 0.14))
        f.append(ArtShape(.roundedRect(x: w.x - 70, y: w.y + r + 6, w: 140, h: 12, r: 4), fill: .vertical(Palette.wood.lighter(0.15), Palette.woodDark), stroke: rim, strokeWidth: 1))
        f.append(contentsOf: pottedPlant(at: Vec(w.x + 44, w.y + r + 7), scale: 0.8))
        // Estante.
        f.append(ArtShape(.roundedRect(x: 44, y: 330, w: 132, h: 10, r: 3), fill: .vertical(Palette.wood.lighter(0.15), Palette.woodDark), stroke: rim, strokeWidth: 1))
        for (x, h, color) in [(56.0, 34.0, Palette.coral), (67, 40, Palette.sage), (78, 30, Palette.gold), (88, 37, RGBA(hex: "#8E86C8"))] {
            f.append(ArtShape(.roundedRect(x: x, y: 330 - h, w: 9, h: h, r: 1.5), fill: .vertical(color.lighter(0.1), color.darker(0.1)), stroke: rim, strokeWidth: 0.8))
        }
        f.append(contentsOf: pottedPlant(at: Vec(150, 330), scale: 0.9, leaf: Palette.sage.darker(0.1)))
        f.append(ArtShape(.roundedRect(x: 106, y: 304, w: 20, h: 26, r: 6), fill: .vertical(RGBA(hex: "#F6E3A8"), Palette.gold), stroke: rim, strokeWidth: 1))
        f.append(.fill(.roundedRect(x: 104, y: 299, w: 24, h: 7, r: 2), Palette.woodDark))
        // Cuadro.
        f.append(ArtShape(.roundedRect(x: 60, y: 392, w: 62, h: 74, r: 5), fill: .solid(Palette.paper), stroke: Palette.woodDark, strokeWidth: 5))
        f.append(.fill(VectorPath.smoothClosed([Vec(66, 460), Vec(66, 444), Vec(82, 434), Vec(100, 446), Vec(116, 438), Vec(116, 460)]), Palette.sage))
        f.append(.fill(.circle(cx: 100, cy: 414, r: 8), Palette.gold))
        // Zócalo y suelo.
        f.append(ArtShape(.rect(x: 0, y: horizon - 14, w: width, h: 14), fill: .vertical(Palette.wood, Palette.woodDark)))
        f.append(ArtShape(.rect(x: 0, y: horizon, w: width, h: height - horizon), fill: .vertical(RGBA(hex: "#CFA77A"), RGBA(hex: "#A97D52"))))
        for (i, y) in [546.0, 580, 622, 672, 732, 800].enumerated() {
            f.append(plank(y, Palette.woodDark))
            var joints = VectorPath()
            let next = i < 5 ? [580.0, 622, 672, 732, 800, 844][i] : 844
            for x in stride(from: i % 2 == 0 ? 70.0 : 150.0, to: width, by: 170) { joints.move(x, y); joints.line(x, next) }
            f.append(.line(joints, Palette.woodDark, width: 1.2, opacity: 0.28))
        }
        // Alfombra.
        f.append(ArtShape(.ellipse(cx: 205, cy: 668, rx: 142, ry: 40), fill: .radial(inner: RGBA(hex: "#F3D9C2"), outer: RGBA(hex: "#E2A98F"), center: Vec(0.5, 0.5), radius: 0.6), stroke: Palette.terracotta.alpha(0.5), strokeWidth: 2))
        f.append(ArtShape(.ellipse(cx: 205, cy: 668, rx: 112, ry: 30), stroke: Palette.paper.alpha(0.8), strokeWidth: 2.5))
        f.append(ArtShape(.ellipse(cx: 205, cy: 668, rx: 78, ry: 20), stroke: Palette.terracotta.alpha(0.4), strokeWidth: 1.5))
        // Cama nido.
        let b = Vec(96, 612)
        f.append(.fill(.ellipse(cx: b.x, cy: b.y + 22, rx: 76, ry: 14), RGBA(hex: "#1B1A2A"), opacity: 0.2, blur: 5))
        f.append(ArtShape(.ellipse(cx: b.x, cy: b.y - 8, rx: 70, ry: 26), fill: .vertical(Palette.woodDark.darker(0.2), Palette.woodDark)))
        f.append(ArtShape(.ellipse(cx: b.x, cy: b.y - 6, rx: 60, ry: 20), fill: .radial(inner: RGBA(hex: "#FBF1E2"), outer: RGBA(hex: "#E9D3BC"), center: Vec(0.45, 0.4), radius: 0.7)))
        f.append(contentsOf: bedFrontShapes(at: b))
        f.append(ArtShape(VectorPath.smoothClosed([Vec(b.x + 6, b.y - 16), Vec(b.x + 40, b.y - 20), Vec(b.x + 62, b.y - 6), Vec(b.x + 48, b.y + 10), Vec(b.x + 10, b.y + 12), Vec(b.x - 4, b.y)]),
                          fill: .vertical(RGBA(hex: "#B9A8E0"), RGBA(hex: "#8E86C8")), stroke: rim, strokeWidth: 1.2))
        f.append(.fill(.sparkle(cx: b.x + 30, cy: b.y - 6, r: 4), RGBA(hex: "#FFF6D8")))
        f.append(.fill(.sparkle(cx: b.x + 46, cy: b.y + 2, r: 2.6), RGBA(hex: "#FFF6D8")))

        // Lámpara colgante.
        let l = Vec(118, 178)
        var lamp: [ArtShape] = []
        var cord = VectorPath(); cord.move(l.x, 26); cord.line(l.x, l.y - 30)
        lamp.append(.line(cord, Palette.woodDark, width: 2))
        if lampOn {
            lamp.append(.fill(.circle(cx: l.x, cy: l.y + 6, r: 120), RGBA(hex: "#FFE2A0"), opacity: phase == .night ? 0.38 : 0.2, blur: 30))
            lamp.append(.fill(.circle(cx: l.x, cy: l.y + 4, r: 22), RGBA(hex: "#FFF3C4"), opacity: 0.95, blur: 5))
        }
        var shade = VectorPath()
        shade.move(l.x - 12, l.y - 30); shade.line(l.x + 12, l.y - 30); shade.cubic(l.x + 30, l.y - 20, l.x + 38, l.y - 4, l.x + 38, l.y)
        shade.line(l.x - 38, l.y); shade.cubic(l.x - 38, l.y - 4, l.x - 30, l.y - 20, l.x - 12, l.y - 30); shade.close()
        lamp.append(ArtShape(shade, fill: .vertical(lampOn ? RGBA(hex: "#FFD98A") : RGBA(hex: "#D9B98A"), lampOn ? RGBA(hex: "#F2A65A") : RGBA(hex: "#B98B5E")), stroke: rim, strokeWidth: 1.4))
        lamp.append(.fill(.ellipse(cx: l.x, cy: l.y + 1, rx: 12, ry: 6), lampOn ? RGBA(hex: "#FFFBE8") : RGBA(hex: "#E6DCC8")))
        return ArtPart("den", children: [ArtPart("room", shapes: s), denSky, ArtPart("front", z: 0.4, shapes: f), ArtPart("lamp", z: 1, shapes: lamp)])
    }

    static func washKitchen(phase: DayPhase, lampOn: Bool) -> ArtPart {
        var s: [ArtShape] = []
        let rim = Palette.ink.alpha(0.3)
        // Pared superior y azulejos.
        s.append(ArtShape(.rect(x: 0, y: 0, w: width, h: 330), fill: .vertical(RGBA(hex: "#F3E9D6"), RGBA(hex: "#EBDDC4"))))
        s.append(ArtShape(.rect(x: 0, y: 330, w: width, h: horizon - 330), fill: .vertical(RGBA(hex: "#D3E7E2"), RGBA(hex: "#BFD9D6"))))
        var grid = VectorPath()
        for x in stride(from: 0.0, through: width, by: 39) { grid.move(x, 330); grid.line(x, horizon) }
        for y in stride(from: 330.0, through: horizon, by: 38) { grid.move(0, y); grid.line(width, y) }
        s.append(.line(grid, .white, width: 2, opacity: 0.55))
        var rng = SeededRNG(seed: 9)
        for _ in 0..<7 {
            let col = Double(rng.nextInt(in: 0...9)), row = Double(rng.nextInt(in: 0...4))
            s.append(.fill(.rect(x: col * 39 + 1, y: 330 + row * 38 + 1, w: 37, h: 36), RGBA(hex: "#8CCBD6"), opacity: 0.3))
        }
        s.append(ArtShape(.rect(x: 0, y: 322, w: width, h: 10), fill: .vertical(Palette.wood.lighter(0.1), Palette.woodDark)))
        s.append(ArtShape(.rect(x: 0, y: 0, w: width, h: 24), fill: .vertical(Palette.woodDark, Palette.wood)))
        // Ventana.
        let wx = 232.0, wy = 176.0, ww = 120.0, wh = 120.0
        s.append(ArtShape(.roundedRect(x: wx - 9, y: wy - 9, w: ww + 18, h: wh + 18, r: 10), fill: .vertical(Palette.wood.lighter(0.12), Palette.woodDark), stroke: rim, strokeWidth: 1.4))
        let washSky = ArtPart("sky", z: 0.2, shapes: sky(phase, in: (wx, wy, ww, wh)), clip: .rect(x: wx, y: wy, w: ww, h: wh))
        var f: [ArtShape] = []
        var bars = VectorPath(); bars.move(wx + ww / 2, wy); bars.line(wx + ww / 2, wy + wh); bars.move(wx, wy + wh / 2); bars.line(wx + ww, wy + wh / 2)
        f.append(.line(bars, Palette.wood, width: 5))
        f.append(ArtShape(.rect(x: wx, y: wy, w: ww, h: wh), stroke: Palette.woodDark, strokeWidth: 2.5))
        f.append(ArtShape(.roundedRect(x: wx - 16, y: wy + wh + 9, w: ww + 32, h: 11, r: 4), fill: .vertical(Palette.wood.lighter(0.15), Palette.woodDark), stroke: rim, strokeWidth: 1))
        f.append(contentsOf: pottedPlant(at: Vec(wx + 24, wy + wh + 9), scale: 0.75))
        // Estante con tarros.
        f.append(ArtShape(.roundedRect(x: 30, y: 250, w: 150, h: 10, r: 3), fill: .vertical(Palette.wood.lighter(0.15), Palette.woodDark), stroke: rim, strokeWidth: 1))
        for (x, color, h) in [(44.0, Palette.coral, 34.0), (76, Palette.gold, 28), (106, Palette.sage, 38), (140, RGBA(hex: "#B9A8E0"), 30)] {
            f.append(ArtShape(.roundedRect(x: x, y: 250 - h, w: 24, h: h, r: 6), fill: .vertical(color.lighter(0.25), color), stroke: rim, strokeWidth: 1, opacity: 0.95))
            f.append(.fill(.roundedRect(x: x - 1, y: 250 - h - 5, w: 26, h: 7, r: 2), Palette.woodDark))
            f.append(.fill(.roundedRect(x: x + 4, y: 250 - h + 5, w: 4, h: h - 12, r: 2), .white, opacity: 0.4))
        }
        // Utensilios colgados.
        var rail = VectorPath(); rail.move(34, 296); rail.line(176, 296)
        f.append(.line(rail, Palette.woodDark, width: 3))
        for (x, kind) in [(54.0, 0), (84, 1), (114, 0), (146, 2)] {
            var handle = VectorPath(); handle.move(x, 296); handle.line(x, 318)
            f.append(.line(handle, Palette.wood.lighter(0.1), width: 3))
            switch kind {
            case 0: f.append(ArtShape(.ellipse(cx: x, cy: 326, rx: 7, ry: 9), fill: .solid(Palette.wood.lighter(0.2)), stroke: rim, strokeWidth: 1))
            case 1: f.append(ArtShape(.roundedRect(x: x - 7, y: 316, w: 14, h: 18, r: 3), fill: .solid(RGBA(hex: "#D8D2C8")), stroke: rim, strokeWidth: 1))
            default: f.append(ArtShape(.circle(cx: x, cy: 327, r: 9), stroke: Palette.wood.lighter(0.1), strokeWidth: 3))
            }
        }
        // Suelo de piedra.
        f.append(ArtShape(.rect(x: 0, y: horizon - 12, w: width, h: 12), fill: .vertical(RGBA(hex: "#A9C5C0"), RGBA(hex: "#8FB0AB"))))
        f.append(ArtShape(.rect(x: 0, y: horizon, w: width, h: height - horizon), fill: .vertical(RGBA(hex: "#DAD2C2"), RGBA(hex: "#BDB3A0"))))
        let rows = [horizon, 556.0, 602, 660, 734, 844]
        for i in 0..<5 {
            var lines = VectorPath(); lines.move(0, rows[i + 1]); lines.line(width, rows[i + 1])
            let step = 70.0 + Double(i) * 16
            for x in stride(from: (i % 2 == 0 ? 0.0 : step / 2) - 20, through: width + 40, by: step) {
                lines.move(x, rows[i]); lines.line(x - 6, rows[i + 1])
            }
            f.append(.line(lines, RGBA(hex: "#8C8474"), width: 1.3, opacity: 0.3))
        }
        // Encimera.
        f.append(.fill(.ellipse(cx: 96, cy: 574, rx: 96, ry: 10), RGBA(hex: "#1B1A2A"), opacity: 0.18, blur: 5))
        f.append(ArtShape(.roundedRect(x: 16, y: 452, w: 164, h: 118, r: 8), fill: .vertical(Palette.wood.lighter(0.1), Palette.woodDark), stroke: rim, strokeWidth: 1.5))
        f.append(ArtShape(.roundedRect(x: 10, y: 440, w: 176, h: 18, r: 6), fill: .vertical(RGBA(hex: "#F3E9D6"), RGBA(hex: "#D9C9AE")), stroke: rim, strokeWidth: 1.3))
        for x in [28.0, 102.0] {
            f.append(ArtShape(.roundedRect(x: x, y: 472, w: 66, h: 84, r: 6), fill: .solid(Palette.wood.lighter(0.18)), stroke: Palette.woodDark.alpha(0.6), strokeWidth: 1.4, opacity: 0.8))
            f.append(.fill(.circle(cx: x + (x < 60 ? 56 : 10), cy: 514, r: 3.5), Palette.gold.darker(0.2)))
        }
        // Olla y cuenco sobre la encimera.
        f.append(ArtShape(.roundedRect(x: 36, y: 408, w: 52, h: 34, r: 9), fill: .vertical(RGBA(hex: "#E08F76"), Palette.terracotta), stroke: rim, strokeWidth: 1.3))
        f.append(.fill(.roundedRect(x: 30, y: 403, w: 64, h: 9, r: 4), Palette.terracotta.darker(0.15)))
        f.append(.fill(.circle(cx: 62, cy: 400, r: 4.5), Palette.woodDark))
        for x in [52.0, 68.0] {
            f.append(.line(VectorPath.smoothOpen([Vec(x, 392), Vec(x + 4, 382), Vec(x - 2, 372), Vec(x + 3, 362)]), .white, width: 2.2, opacity: 0.55))
        }
        f.append(contentsOf: [
            ArtShape(.ellipse(cx: 138, cy: 428, rx: 24, ry: 7), fill: .solid(RGBA(hex: "#F7C873")), stroke: rim, strokeWidth: 1),
            ArtShape(VectorPath.smoothClosed([Vec(114, 428), Vec(120, 442), Vec(138, 446), Vec(156, 442), Vec(162, 428), Vec(138, 434)]), fill: .vertical(Palette.paper, Palette.cream.darker(0.12)), stroke: rim, strokeWidth: 1.2),
        ])
        // Rincón de hojas (aseo).
        let t = Vec(62, 606)
        f.append(.fill(.ellipse(cx: t.x, cy: t.y + 20, rx: 54, ry: 9), RGBA(hex: "#1B1A2A"), opacity: 0.18, blur: 4))
        f.append(ArtShape(.roundedRect(x: t.x - 48, y: t.y - 6, w: 96, h: 26, r: 8), fill: .vertical(Palette.wood.lighter(0.1), Palette.woodDark), stroke: rim, strokeWidth: 1.4))
        f.append(ArtShape(.ellipse(cx: t.x, cy: t.y - 5, rx: 44, ry: 10), fill: .solid(Palette.moss.darker(0.15))))
        var leafRng = SeededRNG(seed: 5)
        for _ in 0..<14 {
            let x = t.x + leafRng.nextDouble(in: -36...36), y = t.y - 4 + leafRng.nextDouble(in: -5...4)
            let color = leafRng.chance(0.5) ? Palette.sage : Palette.moss.lighter(0.15)
            f.append(ArtShape(VectorPath.leaf(length: 15, width: 7).rotated(leafRng.nextDouble(in: -1.4...1.4)).translated(x, y + 4), fill: .solid(color), stroke: Palette.moss.darker(0.3).alpha(0.4), strokeWidth: 0.8))
        }
        // Bañera de madera.
        let b = Vec(288, 618)
        f.append(.fill(.ellipse(cx: b.x, cy: b.y + 40, rx: 88, ry: 13), RGBA(hex: "#1B1A2A"), opacity: 0.2, blur: 5))
        var pipe = VectorPath(); pipe.move(372, 470); pipe.line(350, 470); pipe.cubic(338, 470, 334, 478, 334, 490); pipe.line(334, 540)
        f.append(.line(pipe, RGBA(hex: "#C9A24A"), width: 7))
        f.append(.fill(.roundedRect(x: 326, y: 536, w: 16, h: 10, r: 3), RGBA(hex: "#E0BC62")))
        f.append(.fill(.circle(cx: 356, cy: 470, r: 7), RGBA(hex: "#E0BC62")))
        f.append(ArtShape(.ellipse(cx: b.x, cy: b.y - 32, rx: 82, ry: 20), fill: .vertical(Palette.woodDark.darker(0.15), Palette.woodDark)))
        f.append(ArtShape(.ellipse(cx: b.x, cy: b.y - 29, rx: 74, ry: 16), fill: .vertical(RGBA(hex: "#BFE6EE"), Palette.water)))
        f.append(.line(VectorPath.smoothOpen([Vec(b.x - 50, b.y - 30), Vec(b.x - 30, b.y - 34), Vec(b.x - 10, b.y - 30), Vec(b.x + 10, b.y - 34), Vec(b.x + 30, b.y - 30)]), .white, width: 2, opacity: 0.6))
        f.append(contentsOf: tubFrontShapes(at: b))
        // Toalla.
        f.append(ArtShape(.roundedRect(x: 196, y: 372, w: 26, h: 62, r: 4), fill: .vertical(RGBA(hex: "#F6C9B8"), Palette.coral), stroke: rim, strokeWidth: 1))
        f.append(.fill(.rect(x: 196, y: 418, w: 26, h: 5), Palette.paper, opacity: 0.8))
        var hook = VectorPath(); hook.move(190, 372); hook.line(228, 372)
        f.append(.line(hook, Palette.woodDark, width: 3.5))

        // Farol.
        let l = Vec(196, 150)
        var lamp: [ArtShape] = []
        var cord = VectorPath(); cord.move(l.x, 24); cord.line(l.x, l.y - 26)
        lamp.append(.line(cord, Palette.woodDark, width: 2))
        if lampOn {
            lamp.append(.fill(.circle(cx: l.x, cy: l.y, r: 110), RGBA(hex: "#FFE2A0"), opacity: phase == .night ? 0.36 : 0.18, blur: 28))
        }
        lamp.append(ArtShape(.roundedRect(x: l.x - 15, y: l.y - 22, w: 30, h: 40, r: 9), fill: .vertical(lampOn ? RGBA(hex: "#FFF3C4") : RGBA(hex: "#E6DCC8"), lampOn ? RGBA(hex: "#FFD98A") : RGBA(hex: "#CFC0A4")), stroke: Palette.woodDark, strokeWidth: 2.5))
        lamp.append(.fill(.roundedRect(x: l.x - 18, y: l.y - 28, w: 36, h: 8, r: 3), Palette.woodDark))
        lamp.append(.fill(.roundedRect(x: l.x - 12, y: l.y + 16, w: 24, h: 6, r: 2), Palette.woodDark))
        return ArtPart("washKitchen", children: [ArtPart("room", shapes: s), washSky, ArtPart("front", z: 0.4, shapes: f), ArtPart("lamp", z: 1, shapes: lamp)])
    }

    static func bedFrontShapes(at b: Vec) -> [ArtShape] {
        let rim = Palette.ink.alpha(0.3)
        var s: [ArtShape] = []
        var basket = VectorPath()
        basket.move(b.x - 72, b.y - 8); basket.cubic(b.x - 70, b.y + 28, b.x - 40, b.y + 34, b.x, b.y + 34)
        basket.cubic(b.x + 40, b.y + 34, b.x + 70, b.y + 28, b.x + 72, b.y - 8)
        basket.cubic(b.x + 50, b.y + 12, b.x - 50, b.y + 12, b.x - 72, b.y - 8); basket.close()
        s.append(ArtShape(basket, fill: .vertical(Palette.wood.lighter(0.12), Palette.woodDark), stroke: rim, strokeWidth: 1.5))
        for i in 0..<9 {
            let x = b.x - 56 + Double(i) * 14
            var weave = VectorPath(); weave.move(x, b.y + 8); weave.quad(x + 4, b.y + 18, x, b.y + 30)
            s.append(.line(weave, Palette.woodDark.darker(0.2), width: 1.3, opacity: 0.4))
        }
        return s
    }

    static func tubFrontShapes(at b: Vec) -> [ArtShape] {
        let rim = Palette.ink.alpha(0.3)
        var s: [ArtShape] = []
        var tub = VectorPath()
        tub.move(b.x - 84, b.y - 32); tub.cubic(b.x - 80, b.y + 30, b.x - 60, b.y + 42, b.x, b.y + 42)
        tub.cubic(b.x + 60, b.y + 42, b.x + 80, b.y + 30, b.x + 84, b.y - 32)
        tub.cubic(b.x + 60, b.y - 8, b.x - 60, b.y - 8, b.x - 84, b.y - 32); tub.close()
        s.append(ArtShape(tub, fill: .vertical(Palette.wood.lighter(0.15), Palette.woodDark), stroke: rim, strokeWidth: 1.6))
        for i in 0..<8 {
            let x = b.x - 63 + Double(i) * 18
            var stave = VectorPath(); stave.move(x, b.y - 14 + abs(Double(i) - 3.5) * -1.5); stave.line(x + (Double(i) - 3.5) * -1.2, b.y + 38 - abs(Double(i) - 3.5) * 2.4)
            s.append(.line(stave, Palette.woodDark.darker(0.25), width: 1.3, opacity: 0.4))
        }
        for y in [b.y + 2, b.y + 26] {
            var hoop = VectorPath(); hoop.move(b.x - 80 + (y - b.y) * 0.25, y - 8); hoop.quad(b.x, y + 12, b.x + 80 - (y - b.y) * 0.25, y - 8)
            s.append(.line(hoop, RGBA(hex: "#C9A24A"), width: 4, opacity: 0.9))
        }
        return s
    }

    /// Frente de la cama, para dibujarlo por delante de la criatura cuando duerme dentro.
    public static func bedFront() -> ArtPart {
        ArtPart("bedFront", shapes: bedFrontShapes(at: .zero))
    }

    /// Frente de la bañera, para dibujarlo por delante de la criatura durante el baño.
    public static func tubFront() -> ArtPart {
        ArtPart("tubFront", shapes: tubFrontShapes(at: .zero))
    }

    /// Color del borde inferior del suelo, para prolongarlo bajo el lienzo.
    public static func floorEdgeColor(_ room: RoomID) -> RGBA {
        room == .den ? RGBA(hex: "#A97D52") : RGBA(hex: "#BDB3A0")
    }

    // MARK: Elementos móviles

    /// Mancha de suciedad del suelo.
    public static func dirt(seed: UInt64) -> ArtPart {
        var rng = SeededRNG(seed: seed)
        var points: [Vec] = []
        for i in 0..<9 {
            let angle = Double(i) / 9 * 2 * Double.pi
            let radius = rng.nextDouble(in: 11...19)
            points.append(Vec(cos(angle) * radius * 1.5, sin(angle) * radius * 0.55))
        }
        var shapes: [ArtShape] = [ArtShape(.smoothClosed(points), fill: .solid(RGBA(hex: "#6E5236")), stroke: RGBA(hex: "#4A3220").alpha(0.5), strokeWidth: 1, opacity: 0.75)]
        for _ in 0..<3 {
            shapes.append(.fill(.ellipse(cx: rng.nextDouble(in: -22...22), cy: rng.nextDouble(in: -8...8), rx: rng.nextDouble(in: 2...4), ry: 1.6), RGBA(hex: "#8A6A48"), opacity: 0.9))
        }
        return ArtPart("dirt", shapes: shapes)
    }

    /// Cuenco del suelo (comida o agua).
    public static func floorBowl(water: Bool) -> ArtPart {
        var body = VectorPath()
        body.move(-20, -4); body.cubic(-18, 10, -10, 13, 0, 13); body.cubic(10, 13, 18, 10, 20, -4)
        body.cubic(10, 1, -10, 1, -20, -4); body.close()
        let content = water ? Palette.water : RGBA(hex: "#E9B872")
        return ArtPart(water ? "waterBowl" : "foodBowl", shapes: [
            .fill(.ellipse(cx: 0, cy: 13, rx: 19, ry: 4), RGBA(hex: "#1B1A2A"), opacity: 0.2, blur: 2),
            ArtShape(.ellipse(cx: 0, cy: -4, rx: 20, ry: 6), fill: .vertical(content.lighter(0.3), content), stroke: Palette.ink.alpha(0.3), strokeWidth: 1),
            ArtShape(body, fill: .vertical(water ? RGBA(hex: "#9FC6CF") : Palette.terracotta.lighter(0.12), water ? RGBA(hex: "#6FA5B2") : Palette.terracotta.darker(0.1)), stroke: Palette.ink.alpha(0.3), strokeWidth: 1.2),
        ])
    }
}

/// Paisaje del valle: portada, incubación y minijuego.
public enum ValleyArt {
    public static func scene(_ phase: DayPhase, meadow: Bool = false) -> ArtPart {
        let w = RoomArt.width, h = RoomArt.height
        var s: [ArtShape] = []
        let top: RGBA, mid: RGBA, bottom: RGBA
        switch phase {
        case .dawn: (top, mid, bottom) = (RGBA(hex: "#F0A98C"), RGBA(hex: "#F9D3A8"), RGBA(hex: "#FBEBCB"))
        case .day: (top, mid, bottom) = (RGBA(hex: "#8CC9E6"), RGBA(hex: "#BFE2EC"), RGBA(hex: "#EAF5E6"))
        case .dusk: (top, mid, bottom) = (RGBA(hex: "#6E66A8"), RGBA(hex: "#D98E8A"), RGBA(hex: "#F9C690"))
        case .night: (top, mid, bottom) = (RGBA(hex: "#141B3C"), RGBA(hex: "#27325E"), RGBA(hex: "#465487"))
        }
        s.append(ArtShape(.rect(x: 0, y: 0, w: w, h: h * 0.36), fill: .vertical(top, mid)))
        s.append(ArtShape(.rect(x: 0, y: h * 0.36 - 1, w: w, h: h * 0.34), fill: .vertical(mid, bottom)))
        let night = phase == .night
        if night {
            var rng = SeededRNG(seed: 44)
            for _ in 0..<46 {
                s.append(.fill(.sparkle(cx: rng.nextDouble(in: 0...w), cy: rng.nextDouble(in: 0...h * 0.45), r: rng.nextDouble(in: 1.2...3.6)), RGBA(hex: "#FFF6D8"), opacity: rng.nextDouble(in: 0.5...1)))
            }
            s.append(.fill(.circle(cx: 290, cy: 150, r: 70), RGBA(hex: "#FFF6D8"), opacity: 0.22, blur: 22))
            s.append(.fill(.circle(cx: 290, cy: 150, r: 34), RGBA(hex: "#FFF6D8")))
            s.append(.fill(.circle(cx: 304, cy: 140, r: 29), top.mix(mid, 0.4)))
        } else {
            let sunY = phase == .day ? 150.0 : 372.0
            let sunX = phase == .dusk ? 286.0 : (phase == .day ? 300.0 : 120.0)
            s.append(.fill(.circle(cx: sunX, cy: sunY, r: 150), RGBA(hex: "#FFF3D6"), opacity: 0.5, blur: 40))
            s.append(.fill(.circle(cx: sunX, cy: sunY, r: 44), RGBA(hex: phase == .day ? "#FFF6C8" : "#FFE2A0")))
            for (cx, cy, k) in [(90.0, 120.0, 1.0), (250, 210, 0.75), (330, 90, 0.6)] {
                for (dx, r) in [(-26.0, 15.0), (-6, 21), (18, 17), (38, 11)] {
                    s.append(.fill(.circle(cx: cx + dx * k, cy: cy, r: r * k), .white, opacity: phase == .day ? 0.85 : 0.5))
                }
            }
        }
        func hill(_ ys: [Double], _ color: RGBA, _ opacity: Double = 1) {
            var points = [Vec(-80, h + 80), Vec(-80, ys[0])]
            for (i, y) in ys.enumerated() { points.append(Vec(w * Double(i) / Double(ys.count - 1), y)) }
            points.append(Vec(w + 80, ys[ys.count - 1]))
            points.append(Vec(w + 80, h + 80))
            s.append(.fill(.smoothClosed(points, tension: 0.8), color, opacity: opacity))
        }
        let c1 = night ? RGBA(hex: "#2B3861") : RGBA(hex: "#C5D8BE"), c2 = night ? RGBA(hex: "#243055") : RGBA(hex: "#A4C29B")
        let c3 = night ? RGBA(hex: "#1D2748") : RGBA(hex: "#84AB7E"), c4 = night ? RGBA(hex: "#18203C") : RGBA(hex: "#6E9A6B")
        hill([430, 392, 420, 380, 410], c1)
        s.append(.fill(.rect(x: 0, y: 430, w: w, h: 46), .white, opacity: night ? 0.06 : 0.3, blur: 12))
        hill([500, 474, 510, 470, 494], c2)
        // Árbol anciano.
        let tx = 300.0, ty = 560.0
        var trunk = VectorPath()
        trunk.move(tx - 13, ty); trunk.cubic(tx - 9, ty - 40, tx - 12, ty - 60, tx - 20, ty - 86)
        trunk.line(tx + 18, ty - 90); trunk.cubic(tx + 10, ty - 60, tx + 9, ty - 40, tx + 15, ty); trunk.close()
        s.append(.fill(trunk, night ? RGBA(hex: "#1B2140") : Palette.woodDark))
        for (dx, dy, r) in [(-36.0, -112.0, 34.0), (4, -134, 42), (40, -110, 32), (-8, -96, 30), (24, -90, 26)] {
            s.append(ArtShape(.circle(cx: tx + dx, cy: ty + dy, r: r), fill: .volume(night ? RGBA(hex: "#2A3A5E") : RGBA(hex: "#7FA487"), light: 0.16, shade: 0.14)))
        }
        hill([580, 548, 566, 556, 590], c3)
        hill([meadow ? 640 : 668, meadow ? 628 : 650, meadow ? 640 : 676, meadow ? 632 : 656, meadow ? 644 : 680], c4)
        s.append(ArtShape(.rect(x: 0, y: 690, w: w, h: h - 690), fill: .vertical(c4, c4.darker(0.18))))
        var rng = SeededRNG(seed: 12)
        for _ in 0..<34 {
            let x = rng.nextDouble(in: 0...w), y = rng.nextDouble(in: 664...h)
            var blade = VectorPath(); blade.move(x, y); blade.quad(x + 2, y - 9, x + rng.nextDouble(in: -5...5), y - 15)
            s.append(.line(blade, c3.lighter(0.25), width: 1.6, opacity: 0.6))
        }
        for _ in 0..<12 {
            let x = rng.nextDouble(in: 10...w - 10), y = rng.nextDouble(in: 680...h - 10)
            let color = [Palette.coral, Palette.gold, Palette.paper, RGBA(hex: "#B9A8E0")][rng.nextInt(in: 0...3)]
            s.append(.fill(.star(cx: x, cy: y, points: 5, outer: 5, inner: 2.4), night ? color.mix(RGBA(hex: "#27325E"), 0.45) : color))
            s.append(.fill(.circle(cx: x, cy: y, r: 1.4), Palette.gold.darker(0.2)))
        }
        return ArtPart("valley", shapes: s, clip: .rect(x: 0, y: 0, w: w, h: h))
    }
}
