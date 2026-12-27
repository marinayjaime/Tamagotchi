import Foundation

/// Paleta del universo: crema, verde salvia, azul nocturno, terracota y coral.
public enum Palette {
    public static let cream = RGBA(hex: "#F4EBDD")
    public static let paper = RGBA(hex: "#FBF6EC")
    public static let sage = RGBA(hex: "#9DB69A")
    public static let moss = RGBA(hex: "#6E9A6B")
    public static let night = RGBA(hex: "#2E3A5C")
    public static let terracotta = RGBA(hex: "#C9785A")
    public static let coral = RGBA(hex: "#F08A75")
    public static let wood = RGBA(hex: "#B98B5E")
    public static let woodDark = RGBA(hex: "#8A6240")
    public static let gold = RGBA(hex: "#FFD98A")
    public static let water = RGBA(hex: "#8CCBD6")
    public static let ink = RGBA(hex: "#3A2E2A")
}

public enum DayPhase: String, CaseIterable, Sendable {
    case dawn, day, dusk, night

    /// Fase del día a partir de los minutos locales desde medianoche.
    public static func phase(forLocalMinutes minutes: Double) -> DayPhase {
        switch minutes {
        case 360..<510: return .dawn
        case 510..<1140: return .day
        case 1140..<1290: return .dusk
        default: return .night
        }
    }
}

public enum EggArt {
    /// Huevo original de cada linaje. Origen en la base; mide unas 130 unidades de alto.
    public static func build(_ lineage: Lineage) -> ArtPart {
        let height = 128.0, halfW = 50.0
        let shell = CreatureArt.outline(halfWidth: halfW, top: -height, height: height, samples: 14) { u in
            pow(sin(Double.pi * u), 0.55) * (0.74 + 0.3 * u)
        }
        var shapes: [ArtShape] = []
        var extras: [ArtPart] = []
        let rim: RGBA
        switch lineage {
        case .brumal:
            let base = RGBA(hex: "#B4CBA6")
            rim = RGBA(hex: "#4E6B4B").alpha(0.45)
            shapes.append(ArtShape(shell, fill: .volume(base, light: 0.3, shade: 0.18), stroke: rim, strokeWidth: 2))
            for (x, y, r) in [(-20.0, -86.0, 5.0), (14, -98, 3.5), (24, -60, 6), (-28, -48, 4), (4, -40, 5), (-8, -70, 3), (30, -84, 3)] {
                shapes.append(.fill(.ellipse(cx: x, cy: y, rx: r, ry: r * 0.8), RGBA(hex: "#6E9A6B"), opacity: 0.5))
            }
            shapes.append(ArtShape(VectorPath.smoothClosed([Vec(-46, -22), Vec(-30, -30), Vec(-12, -24), Vec(6, -31), Vec(26, -24), Vec(45, -30),
                                                            Vec(46, -8), Vec(30, 0), Vec(0, 2), Vec(-30, 0), Vec(-47, -8)]),
                                   fill: .vertical(RGBA(hex: "#7FA487"), RGBA(hex: "#56805A")), opacity: 0.95))
            extras.append(ArtPart("sprout", at: Vec(0, -height + 2), z: 2, shapes: [
                .line(VectorPath.smoothOpen([Vec(0, 0), Vec(1, -12)]), RGBA(hex: "#56805A"), width: 2.4),
                ArtShape(VectorPath.leaf(length: 16, width: 6).rotated(-0.8).translated(1, -11), fill: .solid(RGBA(hex: "#8DB37F")), stroke: rim, strokeWidth: 1),
                ArtShape(VectorPath.leaf(length: 13, width: 5).rotated(0.9).translated(1, -11), fill: .solid(RGBA(hex: "#A9C5A0")), stroke: rim, strokeWidth: 1),
            ]))
        case .nacar:
            let base = RGBA(hex: "#CFE6EE")
            rim = RGBA(hex: "#5E9FB0").alpha(0.5)
            shapes.append(ArtShape(shell, fill: .linear(RGBA(hex: "#F6F1FA"), RGBA(hex: "#8CCBD6"), from: Vec(0.3, 0), to: Vec(0.7, 1)), stroke: rim, strokeWidth: 2))
            _ = base
            for y in [-74.0, -46.0] {
                var points: [Vec] = []
                for i in 0...8 {
                    let t = Double(i) / 8
                    let u = (y + height) / height
                    let w = halfW * pow(sin(Double.pi * u), 0.55) * (0.74 + 0.3 * u) * 0.92
                    points.append(Vec(-w + 2 * w * t, y + sin(t * Double.pi * 4) * 4))
                }
                shapes.append(.line(VectorPath.smoothOpen(points), RGBA(hex: "#FFFFFF"), width: 5, opacity: 0.7))
                shapes.append(.line(VectorPath.smoothOpen(points.map { Vec($0.x * 0.96, $0.y + 7) }), RGBA(hex: "#B9A8E0"), width: 2, opacity: 0.6))
            }
            for (x, y, r) in [(-18.0, -98.0, 5.0), (20, -22, 6), (-26, -24, 4), (10, -104, 3)] {
                shapes.append(ArtShape(.circle(cx: x, cy: y, r: r), fill: .solid(RGBA.white.alpha(0.35)), stroke: RGBA.white.alpha(0.8), strokeWidth: 1.2))
            }
            for side in [-1.0, 1.0] {
                let fin = VectorPath.smoothClosed([Vec(0, 4), Vec(side * 12, -8), Vec(side * 26, -6), Vec(side * 20, 4), Vec(side * 28, 12), Vec(side * 10, 12)])
                extras.append(ArtPart(side < 0 ? "finL" : "finR", at: Vec(side * 40, -16), z: -1, shapes: [
                    ArtShape(fin, fill: .vertical(RGBA(hex: "#F5A6B8"), RGBA(hex: "#F08A75")), stroke: rim, strokeWidth: 1.2),
                ]))
            }
        case .lucero:
            rim = RGBA(hex: "#232848").alpha(0.55)
            extras.append(ArtPart("halo", at: Vec(0, -height * 0.5), z: -2, shapes: [
                .fill(.circle(cx: 0, cy: 0, r: 78), RGBA(hex: "#FFE9A8"), opacity: 0.4, blur: 16),
            ]))
            shapes.append(ArtShape(shell, fill: .linear(RGBA(hex: "#8E86C8"), RGBA(hex: "#2E3A5C"), from: Vec(0.3, 0), to: Vec(0.7, 1)), stroke: rim, strokeWidth: 2))
            for (x, y, r) in [(-16.0, -92.0, 6.0), (18, -70, 4.5), (-24, -54, 3.5), (8, -36, 5), (26, -44, 2.5), (-4, -112, 2.5), (-30, -30, 2.5)] {
                shapes.append(.fill(.sparkle(cx: x, cy: y, r: r), RGBA(hex: "#FFE9A8")))
            }
            var cloud: [ArtShape] = []
            for (x, r) in [(-34.0, 12.0), (-16, 15), (4, 13), (22, 15), (38, 11)] {
                cloud.append(.fill(.circle(cx: x, cy: -6, r: r), RGBA(hex: "#F1E9F2"), opacity: 0.95))
            }
            extras.append(ArtPart("cloud", z: 2, shapes: cloud))
        }
        // Brillo de la cáscara.
        shapes.append(.fill(VectorPath.ellipse(cx: -18, cy: -92, rx: 9, ry: 16).rotated(0.35), .white, opacity: 0.38, blur: 2))

        // Grietas: tres piezas que se van mostrando.
        let crackPaths: [[Vec]] = [
            [Vec(-8, -86), Vec(0, -76), Vec(-9, -68), Vec(2, -58)],
            [Vec(2, -58), Vec(14, -62), Vec(20, -50), Vec(32, -54)],
            [Vec(-9, -68), Vec(-22, -64), Vec(-26, -52), Vec(-38, -50), Vec(-8, -86), Vec(-2, -100), Vec(8, -106)],
        ]
        var cracks: [ArtPart] = []
        for (index, points) in crackPaths.enumerated() {
            var path = VectorPath()
            for (i, p) in points.enumerated() {
                if i == 0 || (index == 2 && i == 4) { path.move(p.x, p.y) } else { path.line(p.x, p.y) }
            }
            cracks.append(ArtPart("crack\(index + 1)", z: 3, hidden: true, shapes: [
                .line(path, RGBA(hex: "#FFF6D8"), width: 4.2, opacity: 0.9),
                .line(path, Palette.ink.alpha(0.8), width: 1.7),
            ]))
        }
        let shellPart = ArtPart("shell", z: 0, shapes: shapes, children: extras + cracks)
        let shadow = ArtPart("shadow", at: Vec(0, 2), z: -10, shapes: [
            .fill(.ellipse(cx: 0, cy: 0, rx: 58, ry: 10), RGBA(hex: "#1B1A2A"), opacity: 0.22, blur: 4),
        ])
        return ArtPart("egg", children: [shadow, shellPart])
    }

    /// Nido de ramitas sobre el que reposa el huevo.
    public static func nest() -> ArtPart {
        var shapes: [ArtShape] = [
            ArtShape(.ellipse(cx: 0, cy: 6, rx: 92, ry: 26), fill: .vertical(Palette.wood, Palette.woodDark)),
            .fill(.ellipse(cx: 0, cy: -2, rx: 70, ry: 15), Palette.woodDark.darker(0.25), opacity: 0.85),
        ]
        var rng = SeededRNG(seed: 7)
        for _ in 0..<26 {
            let x = rng.nextDouble(in: -84...84), y = rng.nextDouble(in: -2...22)
            let length = rng.nextDouble(in: 18...38), angle = rng.nextDouble(in: -0.5...0.5)
            var twig = VectorPath()
            twig.move(x - cos(angle) * length / 2, y - sin(angle) * length / 2)
            twig.quad(x, y - 5, x + cos(angle) * length / 2, y + sin(angle) * length / 2)
            shapes.append(.line(twig, rng.chance(0.5) ? Palette.wood.lighter(0.25) : Palette.woodDark.darker(0.1), width: 2.6, opacity: 0.9))
        }
        for (x, y, angle) in [(-70.0, 2.0, -1.1), (66, 0, 1.0), (-30, 18, -0.4)] {
            shapes.append(ArtShape(VectorPath.leaf(length: 20, width: 7).rotated(angle).translated(x, y), fill: .solid(Palette.sage), stroke: Palette.moss.alpha(0.6), strokeWidth: 1))
        }
        return ArtPart("nest", z: -4, shapes: shapes)
    }
}

public enum PropArt {
    static let rim = Palette.ink.alpha(0.3)

    /// Icono de alimento (unas 64 unidades), centrado en el origen.
    public static func food(_ food: FoodDefinition) -> ArtPart {
        let c1 = RGBA(hex: food.color1), c2 = RGBA(hex: food.color2)
        var shapes: [ArtShape] = []
        func bowl(_ content: RGBA) {
            shapes.append(ArtShape(.ellipse(cx: 0, cy: -4, rx: 25, ry: 9), fill: .vertical(content.lighter(0.15), content), stroke: rim, strokeWidth: 1.2))
            var body = VectorPath()
            body.move(-27, -4); body.cubic(-25, 18, -12, 24, 0, 24); body.cubic(12, 24, 25, 18, 27, -4)
            body.cubic(14, 4, -14, 4, -27, -4); body.close()
            shapes.append(ArtShape(body, fill: .vertical(Palette.paper, Palette.cream.darker(0.12)), stroke: rim, strokeWidth: 1.4))
            shapes.append(.fill(.roundedRect(x: -11, y: 22, w: 22, h: 4, r: 2), Palette.terracotta))
        }
        switch food.glyph {
        case "bowl":
            bowl(c1)
            shapes.append(.fill(.ellipse(cx: -7, cy: -6, rx: 6, ry: 2.4), c2, opacity: 0.9))
            shapes.append(.fill(.ellipse(cx: 8, cy: -3, rx: 4, ry: 1.8), c2, opacity: 0.8))
            for x in [-8.0, 4.0] {
                shapes.append(.line(VectorPath.smoothOpen([Vec(x, -14), Vec(x + 3, -20), Vec(x - 1, -26), Vec(x + 2, -31)]), .white, width: 1.8, opacity: 0.7))
            }
        case "berries":
            shapes.append(.line(VectorPath.smoothOpen([Vec(0, -22), Vec(-3, -10), Vec(-10, 0)]), c2.darker(0.2), width: 2))
            shapes.append(.line(VectorPath.smoothOpen([Vec(0, -22), Vec(6, -8), Vec(10, 4)]), c2.darker(0.2), width: 2))
            for (x, y, r) in [(-11.0, 6.0, 11.0), (10, 9, 12), (0, -6, 9.5)] {
                shapes.append(ArtShape(.circle(cx: x, cy: y, r: r), fill: .volume(c1), stroke: rim, strokeWidth: 1.2))
                shapes.append(.fill(.circle(cx: x - r * 0.35, cy: y - r * 0.4, r: r * 0.22), .white, opacity: 0.7))
            }
            shapes.append(ArtShape(VectorPath.leaf(length: 16, width: 6).rotated(0.9).translated(0, -22), fill: .solid(c2), stroke: rim, strokeWidth: 1))
        case "toast":
            let slice = VectorPath.smoothClosed([Vec(-20, 20), Vec(-22, -6), Vec(-24, -16), Vec(-12, -24), Vec(0, -20), Vec(12, -24), Vec(24, -16), Vec(22, -6), Vec(20, 20)], tension: 0.8)
            shapes.append(ArtShape(slice, fill: .vertical(c1.lighter(0.1), c1.darker(0.12)), stroke: Palette.woodDark.alpha(0.6), strokeWidth: 2.4))
            shapes.append(.fill(VectorPath.smoothClosed([Vec(-14, 12), Vec(-15, -8), Vec(-6, -15), Vec(6, -14), Vec(15, -8), Vec(14, 12)]), c2, opacity: 0.85))
            for (x, y) in [(-6.0, -4.0), (5, 2), (-2, 8), (8, -8)] {
                shapes.append(.fill(.ellipse(cx: x, cy: y, rx: 2.4, ry: 1.5), Palette.gold.darker(0.25)))
            }
        case "pearls":
            shapes.append(ArtShape(VectorPath.leaf(length: 44, width: 22).rotated(Double.pi / 2).translated(-22, 12), fill: .vertical(Palette.sage.lighter(0.1), Palette.moss), stroke: rim, strokeWidth: 1.2))
            for (x, y, r) in [(-10.0, 4.0, 9.0), (6, 6, 10.5), (-1, -8, 8)] {
                shapes.append(ArtShape(.circle(cx: x, cy: y, r: r), fill: .radial(inner: c2, outer: c1, center: Vec(0.35, 0.3), radius: 0.8), stroke: Palette.water.darker(0.2).alpha(0.6), strokeWidth: 1))
                shapes.append(.fill(.circle(cx: x - r * 0.3, cy: y - r * 0.35, r: r * 0.25), .white, opacity: 0.9))
            }
        case "cookie":
            for (x, y, r) in [(-8.0, 6.0, 15.0), (9, -6, 14)] {
                shapes.append(ArtShape(.circle(cx: x, cy: y, r: r), fill: .volume(c1), stroke: c2.alpha(0.7), strokeWidth: 1.6))
                shapes.append(ArtShape(VectorPath.leaf(length: 14, width: 5).rotated(0.6).translated(x - 3, y + 6), fill: .solid(c2), opacity: 0.75))
                shapes.append(.fill(.circle(cx: x + 5, cy: y - 4, r: 1.8), c2))
            }
        case "cup":
            var cup = VectorPath()
            cup.move(-17, -12); cup.line(17, -12); cup.cubic(17, 10, 10, 20, 0, 20); cup.cubic(-10, 20, -17, 10, -17, -12); cup.close()
            shapes.append(.line(VectorPath.smoothOpen([Vec(16, -6), Vec(27, -4), Vec(26, 8), Vec(14, 10)]), Palette.cream.darker(0.15), width: 4))
            shapes.append(ArtShape(cup, fill: .vertical(Palette.paper, Palette.cream.darker(0.1)), stroke: rim, strokeWidth: 1.4))
            shapes.append(ArtShape(.ellipse(cx: 0, cy: -12, rx: 17, ry: 5), fill: .vertical(c1.lighter(0.2), c1), stroke: rim, strokeWidth: 1.1))
            shapes.append(ArtShape(VectorPath.leaf(length: 9, width: 4).rotated(1.0).translated(-3, -12), fill: .solid(c2)))
            for x in [-5.0, 5.0] {
                shapes.append(.line(VectorPath.smoothOpen([Vec(x, -19), Vec(x + 3, -24), Vec(x - 1, -29)]), .white, width: 1.6, opacity: 0.7))
            }
            shapes.append(.fill(.ellipse(cx: 0, cy: 22, rx: 20, ry: 4), Palette.cream.darker(0.18)))
        case "skewer":
            shapes.append(.line(VectorPath.smoothOpen([Vec(-26, 22), Vec(26, -24)]), Palette.wood, width: 2.6))
            for (i, t) in [0.22, 0.42, 0.62, 0.82].enumerated() {
                let x = -26 + 52 * t, y = 22 - 46 * t
                let color = i % 2 == 0 ? c1 : c2
                shapes.append(ArtShape(VectorPath.roundedRect(x: -8, y: -8, w: 16, h: 16, r: 5).rotated(-0.7).translated(x, y), fill: .volume(color), stroke: rim, strokeWidth: 1.2))
            }
        case "jar":
            shapes.append(ArtShape(.roundedRect(x: -17, y: -12, w: 34, h: 36, r: 9), fill: .vertical(c1.lighter(0.15), c1.darker(0.05)), stroke: rim, strokeWidth: 1.4))
            shapes.append(.fill(.roundedRect(x: -13, y: -8, w: 6, h: 24, r: 3), .white, opacity: 0.35))
            shapes.append(ArtShape(.roundedRect(x: -19, y: -22, w: 38, h: 12, r: 4), fill: .vertical(c2, c2.darker(0.1)), stroke: rim, strokeWidth: 1.2))
            shapes.append(.fill(.roundedRect(x: -10, y: 2, w: 20, h: 12, r: 3), Palette.paper, opacity: 0.9))
        case "salad":
            bowl(c1)
            for (x, angle, color) in [(-12.0, -0.5, c1.lighter(0.15)), (0, 0.0, Palette.moss), (12, 0.5, c1)] {
                shapes.append(ArtShape(VectorPath.leaf(length: 22, width: 9).rotated(angle).translated(x, -4), fill: .solid(color), stroke: rim, strokeWidth: 1))
            }
            shapes.append(.fill(.circle(cx: -4, cy: -8, r: 3.5), Palette.coral))
        case "pudding":
            let dome = VectorPath.smoothClosed([Vec(-20, 14), Vec(-17, -6), Vec(-9, -16), Vec(9, -16), Vec(17, -6), Vec(20, 14)], tension: 0.9)
            shapes.append(.fill(.ellipse(cx: 0, cy: 16, rx: 27, ry: 6), Palette.cream.darker(0.15)))
            shapes.append(ArtShape(dome, fill: .vertical(c1, c1.darker(0.08)), stroke: rim, strokeWidth: 1.3))
            shapes.append(.fill(VectorPath.smoothClosed([Vec(-11, -13), Vec(0, -19), Vec(11, -13), Vec(13, -5), Vec(6, -8), Vec(0, -3), Vec(-6, -8), Vec(-13, -5)]), c2, opacity: 0.9))
            shapes.append(.fill(.circle(cx: 0, cy: -20, r: 4), Palette.coral))
        case "roll":
            for x in [-12.0, 12.0] {
                shapes.append(ArtShape(.ellipse(cx: x, cy: 4, rx: 12, ry: 15), fill: .volume(c1), stroke: rim, strokeWidth: 1.3))
                shapes.append(.fill(.ellipse(cx: x, cy: -2, rx: 8, ry: 7), c2))
                shapes.append(.fill(.circle(cx: x, cy: -2, r: 3.2), Palette.coral))
            }
        default:
            bowl(c1)
        }
        return ArtPart("food:\(food.id)", shapes: shapes)
    }

    /// Ovillo de musgo: el primer juguete.
    public static func mossBall() -> ArtPart {
        var shapes: [ArtShape] = [
            .fill(.ellipse(cx: 0, cy: 15, rx: 15, ry: 4), RGBA(hex: "#1B1A2A"), opacity: 0.2, blur: 2),
            ArtShape(.circle(cx: 0, cy: 0, r: 16), fill: .volume(Palette.sage), stroke: Palette.moss.darker(0.2).alpha(0.6), strokeWidth: 1.4),
        ]
        for (a, b, c) in [(Vec(-14, -4), Vec(0, -12), Vec(14, -2)), (Vec(-12, 8), Vec(2, 0), Vec(12, 9)), (Vec(-6, -14), Vec(-4, 0), Vec(-8, 14)), (Vec(7, -14), Vec(10, 0), Vec(5, 14))] {
            var strand = VectorPath(); strand.move(a.x, a.y); strand.quad(b.x, b.y, c.x, c.y)
            shapes.append(.line(strand, Palette.moss, width: 1.6, opacity: 0.7))
        }
        shapes.append(.line(VectorPath.smoothOpen([Vec(12, 10), Vec(20, 16), Vec(18, 22), Vec(26, 24)]), Palette.moss, width: 1.8))
        return ArtPart("mossBall", shapes: shapes)
    }

    /// Gota del minijuego. `kind`: clean, golden o mud.
    public static func drop(_ kind: String) -> ArtPart {
        var path = VectorPath()
        path.move(0, -16); path.cubic(10, -4, 12, 4, 12, 7); path.cubic(12, 14, 6, 18, 0, 18)
        path.cubic(-6, 18, -12, 14, -12, 7); path.cubic(-12, 4, -10, -4, 0, -16); path.close()
        switch kind {
        case "golden":
            return ArtPart("drop", shapes: [
                .fill(.circle(cx: 0, cy: 4, r: 20), Palette.gold, opacity: 0.5, blur: 6),
                ArtShape(path, fill: .radial(inner: RGBA(hex: "#FFF6D0"), outer: RGBA(hex: "#F2B84A"), center: Vec(0.35, 0.4), radius: 0.8), stroke: RGBA(hex: "#C98A20").alpha(0.6), strokeWidth: 1.2),
                .fill(.sparkle(cx: -3, cy: 5, r: 5), .white),
            ])
        case "mud":
            let blob = VectorPath.smoothClosed([Vec(0, -14), Vec(11, -8), Vec(15, 4), Vec(8, 14), Vec(-5, 16), Vec(-14, 8), Vec(-13, -5)])
            return ArtPart("drop", shapes: [
                ArtShape(blob, fill: .volume(RGBA(hex: "#8A6240"), light: 0.12, shade: 0.2), stroke: RGBA(hex: "#4A3220").alpha(0.6), strokeWidth: 1.3),
                .fill(.circle(cx: -4, cy: -3, r: 2.6), RGBA(hex: "#B98B5E")),
                .fill(.circle(cx: 5, cy: 6, r: 2), RGBA(hex: "#5C4028")),
            ])
        default:
            return ArtPart("drop", shapes: [
                ArtShape(path, fill: .radial(inner: RGBA(hex: "#F6FBFF"), outer: RGBA(hex: "#6FBFD8"), center: Vec(0.35, 0.45), radius: 0.8), stroke: RGBA(hex: "#3F8296").alpha(0.55), strokeWidth: 1.2),
                .fill(.ellipse(cx: -4, cy: 4, rx: 2.6, ry: 4.5), .white, opacity: 0.8),
            ])
        }
    }

    /// Cuenco del minijuego (ancho ≈ 84).
    public static func catchBowl() -> ArtPart {
        var body = VectorPath()
        body.move(-42, -10); body.cubic(-38, 20, -18, 28, 0, 28); body.cubic(18, 28, 38, 20, 42, -10)
        body.cubic(22, -2, -22, -2, -42, -10); body.close()
        return ArtPart("bowl", shapes: [
            .fill(.ellipse(cx: 0, cy: 30, rx: 36, ry: 5), RGBA(hex: "#1B1A2A"), opacity: 0.2, blur: 2),
            ArtShape(.ellipse(cx: 0, cy: -10, rx: 42, ry: 11), fill: .vertical(Palette.water.lighter(0.3), Palette.water), stroke: rim, strokeWidth: 1.3),
            ArtShape(body, fill: .vertical(Palette.terracotta.lighter(0.15), Palette.terracotta.darker(0.12)), stroke: rim, strokeWidth: 1.6),
            .line(VectorPath.smoothOpen([Vec(-30, 6), Vec(-14, 12), Vec(0, 9), Vec(14, 12), Vec(30, 6)]), Palette.cream, width: 2.2, opacity: 0.8),
        ])
    }

    // MARK: Efectos

    public static func heart(_ color: RGBA = Palette.coral) -> ArtPart {
        var path = VectorPath()
        path.move(0, 9); path.cubic(-14, -2, -10, -13, 0, -5); path.cubic(10, -13, 14, -2, 0, 9); path.close()
        return ArtPart("heart", shapes: [
            ArtShape(path, fill: .vertical(color.lighter(0.2), color), stroke: color.darker(0.25).alpha(0.5), strokeWidth: 1),
            .fill(.ellipse(cx: -4.5, cy: -4, rx: 2, ry: 1.4), .white, opacity: 0.7),
        ])
    }

    public static func bubble() -> ArtPart {
        ArtPart("bubble", shapes: [
            ArtShape(.circle(cx: 0, cy: 0, r: 9), fill: .radial(inner: RGBA.white.alpha(0.15), outer: RGBA(hex: "#BFE6EE").alpha(0.75), center: Vec(0.5, 0.5), radius: 0.55),
                     stroke: RGBA.white.alpha(0.9), strokeWidth: 1.2),
            .fill(.ellipse(cx: -3, cy: -3.5, rx: 2.4, ry: 1.6), .white, opacity: 0.9),
        ])
    }

    public static func twinkle(_ color: RGBA = Palette.gold) -> ArtPart {
        ArtPart("twinkle", shapes: [
            .fill(.circle(cx: 0, cy: 0, r: 9), color, opacity: 0.45, blur: 3),
            .fill(.sparkle(cx: 0, cy: 0, r: 9), color.lighter(0.5)),
        ])
    }

    public static func note() -> ArtPart {
        var stem = VectorPath(); stem.move(4, 6); stem.line(4, -10); stem.quad(9, -9, 11, -4)
        return ArtPart("note", shapes: [
            .fill(VectorPath.ellipse(cx: 0, cy: 6, rx: 5, ry: 3.8).rotated(-0.3), RGBA(hex: "#8E86C8")),
            .line(stem, RGBA(hex: "#8E86C8"), width: 2.2),
        ])
    }

    public static func shellShard(_ lineage: Lineage, index: Int) -> ArtPart {
        let color: RGBA
        switch lineage {
        case .brumal: color = RGBA(hex: "#B4CBA6")
        case .nacar: color = RGBA(hex: "#CFE6EE")
        case .lucero: color = RGBA(hex: "#6E66A8")
        }
        var rng = SeededRNG(seed: UInt64(index) + 90)
        var points: [Vec] = []
        for i in 0..<5 {
            let angle = Double(i) / 5 * 2 * Double.pi + rng.nextDouble(in: -0.3...0.3)
            let radius = rng.nextDouble(in: 7...15)
            points.append(Vec(cos(angle) * radius, sin(angle) * radius))
        }
        return ArtPart("shard", shapes: [ArtShape(.polygon(points), fill: .volume(color), stroke: Palette.ink.alpha(0.35), strokeWidth: 1)])
    }

    public static func steam() -> ArtPart {
        ArtPart("steam", shapes: [.fill(.circle(cx: 0, cy: 0, r: 10), .white, opacity: 0.5, blur: 4)])
    }
}

