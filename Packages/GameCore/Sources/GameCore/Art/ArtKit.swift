import Foundation

// Arte vectorial definido en código: una única descripción (lista de piezas y trazados)
// que se exporta a SVG para revisarla y que la app rasteriza con CoreGraphics para SpriteKit.
// Coordenadas: x hacia la derecha, y hacia abajo (como SVG y UIKit).

public struct Vec: Equatable, Sendable {
    public var x: Double
    public var y: Double
    public init(_ x: Double, _ y: Double) { self.x = x; self.y = y }

    public static let zero = Vec(0, 0)
    public static func + (a: Vec, b: Vec) -> Vec { Vec(a.x + b.x, a.y + b.y) }
    public static func - (a: Vec, b: Vec) -> Vec { Vec(a.x - b.x, a.y - b.y) }
    public static func * (a: Vec, k: Double) -> Vec { Vec(a.x * k, a.y * k) }

    public func rotated(_ radians: Double) -> Vec {
        let c = cos(radians), s = sin(radians)
        return Vec(x * c - y * s, x * s + y * c)
    }
}

public struct RGBA: Equatable, Sendable {
    public var r: Double
    public var g: Double
    public var b: Double
    public var a: Double

    public init(_ r: Double, _ g: Double, _ b: Double, _ a: Double = 1) {
        self.r = r.clamped(0, 1); self.g = g.clamped(0, 1); self.b = b.clamped(0, 1); self.a = a.clamped(0, 1)
    }

    public init(hex: String, alpha: Double = 1) {
        var value: UInt64 = 0
        let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        Scanner(string: digits).scanHexInt64(&value)
        self.init(Double((value >> 16) & 0xFF) / 255, Double((value >> 8) & 0xFF) / 255, Double(value & 0xFF) / 255, alpha)
    }

    public static let white = RGBA(1, 1, 1)
    public static let black = RGBA(0, 0, 0)
    public static let clear = RGBA(0, 0, 0, 0)

    public func alpha(_ value: Double) -> RGBA { RGBA(r, g, b, value) }
    public func mix(_ other: RGBA, _ t: Double) -> RGBA {
        let k = t.clamped(0, 1)
        return RGBA(r + (other.r - r) * k, g + (other.g - g) * k, b + (other.b - b) * k, a + (other.a - a) * k)
    }
    public func lighter(_ t: Double) -> RGBA { mix(RGBA(1, 1, 1, a), t) }
    public func darker(_ t: Double) -> RGBA { mix(RGBA(0, 0, 0, a), t) }

    /// Desplaza el tono en grados conservando luminosidad aproximada.
    public func hueShifted(_ degrees: Double) -> RGBA {
        let maxC = max(r, g, b), minC = min(r, g, b)
        let delta = maxC - minC
        guard delta > 0.0001 else { return self }
        var h: Double
        if maxC == r { h = ((g - b) / delta).truncatingRemainder(dividingBy: 6) }
        else if maxC == g { h = (b - r) / delta + 2 }
        else { h = (r - g) / delta + 4 }
        h = (h * 60 + degrees).truncatingRemainder(dividingBy: 360)
        if h < 0 { h += 360 }
        let l = (maxC + minC) / 2
        let s = delta / (1 - abs(2 * l - 1))
        let c = (1 - abs(2 * l - 1)) * s
        let x = c * (1 - abs((h / 60).truncatingRemainder(dividingBy: 2) - 1))
        let m = l - c / 2
        let (r1, g1, b1): (Double, Double, Double)
        switch h {
        case ..<60: (r1, g1, b1) = (c, x, 0)
        case ..<120: (r1, g1, b1) = (x, c, 0)
        case ..<180: (r1, g1, b1) = (0, c, x)
        case ..<240: (r1, g1, b1) = (0, x, c)
        case ..<300: (r1, g1, b1) = (x, 0, c)
        default: (r1, g1, b1) = (c, 0, x)
        }
        return RGBA(r1 + m, g1 + m, b1 + m, a)
    }

    public var svg: String {
        String(format: "rgba(%d,%d,%d,%.3f)", Int((r * 255).rounded()), Int((g * 255).rounded()), Int((b * 255).rounded()), a)
    }
}

public enum PathCommand: Equatable, Sendable {
    case move(Vec)
    case line(Vec)
    case quad(control: Vec, to: Vec)
    case cubic(c1: Vec, c2: Vec, to: Vec)
    case close
}

public struct VectorPath: Equatable, Sendable {
    public var commands: [PathCommand]

    public init(_ commands: [PathCommand] = []) { self.commands = commands }

    public mutating func move(_ x: Double, _ y: Double) { commands.append(.move(Vec(x, y))) }
    public mutating func line(_ x: Double, _ y: Double) { commands.append(.line(Vec(x, y))) }
    public mutating func quad(_ cx: Double, _ cy: Double, _ x: Double, _ y: Double) {
        commands.append(.quad(control: Vec(cx, cy), to: Vec(x, y)))
    }
    public mutating func cubic(_ c1x: Double, _ c1y: Double, _ c2x: Double, _ c2y: Double, _ x: Double, _ y: Double) {
        commands.append(.cubic(c1: Vec(c1x, c1y), c2: Vec(c2x, c2y), to: Vec(x, y)))
    }
    public mutating func close() { commands.append(.close) }

    public static func + (a: VectorPath, b: VectorPath) -> VectorPath { VectorPath(a.commands + b.commands) }

    // MARK: Constructores

    public static func ellipse(cx: Double, cy: Double, rx: Double, ry: Double) -> VectorPath {
        let k = 0.5522847498
        var p = VectorPath()
        p.move(cx + rx, cy)
        p.cubic(cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry)
        p.cubic(cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy)
        p.cubic(cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry)
        p.cubic(cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy)
        p.close()
        return p
    }

    public static func circle(cx: Double, cy: Double, r: Double) -> VectorPath {
        ellipse(cx: cx, cy: cy, rx: r, ry: r)
    }

    public static func rect(x: Double, y: Double, w: Double, h: Double) -> VectorPath {
        var p = VectorPath()
        p.move(x, y); p.line(x + w, y); p.line(x + w, y + h); p.line(x, y + h); p.close()
        return p
    }

    public static func roundedRect(x: Double, y: Double, w: Double, h: Double, r: Double) -> VectorPath {
        let radius = min(r, w / 2, h / 2)
        let k = radius * 0.5522847498
        var p = VectorPath()
        p.move(x + radius, y)
        p.line(x + w - radius, y)
        p.cubic(x + w - radius + k, y, x + w, y + radius - k, x + w, y + radius)
        p.line(x + w, y + h - radius)
        p.cubic(x + w, y + h - radius + k, x + w - radius + k, y + h, x + w - radius, y + h)
        p.line(x + radius, y + h)
        p.cubic(x + radius - k, y + h, x, y + h - radius + k, x, y + h - radius)
        p.line(x, y + radius)
        p.cubic(x, y + radius - k, x + radius - k, y, x + radius, y)
        p.close()
        return p
    }

    public static func polygon(_ points: [Vec]) -> VectorPath {
        var p = VectorPath()
        for (index, point) in points.enumerated() {
            if index == 0 { p.commands.append(.move(point)) } else { p.commands.append(.line(point)) }
        }
        p.close()
        return p
    }

    /// Curva cerrada y suave que pasa por los puntos (Catmull-Rom convertida a Bézier).
    public static func smoothClosed(_ points: [Vec], tension: Double = 1) -> VectorPath {
        let n = points.count
        guard n >= 3 else { return polygon(points) }
        var p = VectorPath()
        p.commands.append(.move(points[0]))
        for i in 0..<n {
            let p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n]
            let c1 = p1 + (p2 - p0) * (tension / 6)
            let c2 = p2 - (p3 - p1) * (tension / 6)
            p.commands.append(.cubic(c1: c1, c2: c2, to: p2))
        }
        p.close()
        return p
    }

    /// Curva abierta y suave por los puntos.
    public static func smoothOpen(_ points: [Vec], tension: Double = 1) -> VectorPath {
        let n = points.count
        guard n >= 2 else { return VectorPath() }
        var p = VectorPath()
        p.commands.append(.move(points[0]))
        for i in 0..<(n - 1) {
            let p0 = points[max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[min(n - 1, i + 2)]
            let c1 = p1 + (p2 - p0) * (tension / 6)
            let c2 = p2 - (p3 - p1) * (tension / 6)
            p.commands.append(.cubic(c1: c1, c2: c2, to: p2))
        }
        return p
    }

    /// Hoja o pétalo apuntando hacia arriba (−y) desde la base en el origen.
    public static func leaf(length: Double, width: Double, bend: Double = 0) -> VectorPath {
        var p = VectorPath()
        p.move(0, 0)
        p.cubic(-width * 0.9, -length * 0.25, -width * 0.7 + bend, -length * 0.8, bend, -length)
        p.cubic(width * 0.7 + bend, -length * 0.8, width * 0.9, -length * 0.25, 0, 0)
        p.close()
        return p
    }

    public static func star(cx: Double, cy: Double, points: Int, outer: Double, inner: Double, rotation: Double = -Double.pi / 2) -> VectorPath {
        var vertices: [Vec] = []
        for i in 0..<(points * 2) {
            let radius = i % 2 == 0 ? outer : inner
            let angle = rotation + Double(i) * Double.pi / Double(points)
            vertices.append(Vec(cx + cos(angle) * radius, cy + sin(angle) * radius))
        }
        return polygon(vertices)
    }

    /// Destello de cuatro puntas con lados cóncavos.
    public static func sparkle(cx: Double, cy: Double, r: Double) -> VectorPath {
        var p = VectorPath()
        let k = r * 0.18
        p.move(cx, cy - r)
        p.quad(cx + k, cy - k, cx + r, cy)
        p.quad(cx + k, cy + k, cx, cy + r)
        p.quad(cx - k, cy + k, cx - r, cy)
        p.quad(cx - k, cy - k, cx, cy - r)
        p.close()
        return p
    }

    // MARK: Transformaciones

    public func mapped(_ transform: (Vec) -> Vec) -> VectorPath {
        VectorPath(commands.map { command in
            switch command {
            case let .move(p): return .move(transform(p))
            case let .line(p): return .line(transform(p))
            case let .quad(c, to): return .quad(control: transform(c), to: transform(to))
            case let .cubic(c1, c2, to): return .cubic(c1: transform(c1), c2: transform(c2), to: transform(to))
            case .close: return .close
            }
        })
    }

    public func translated(_ dx: Double, _ dy: Double) -> VectorPath { mapped { Vec($0.x + dx, $0.y + dy) } }
    public func scaled(_ sx: Double, _ sy: Double? = nil) -> VectorPath { mapped { Vec($0.x * sx, $0.y * (sy ?? sx)) } }
    public func rotated(_ radians: Double) -> VectorPath { mapped { $0.rotated(radians) } }
    public func mirroredX() -> VectorPath { mapped { Vec(-$0.x, $0.y) } }

    /// Caja envolvente (incluye puntos de control: es un superconjunto seguro).
    public var bounds: (min: Vec, max: Vec)? {
        var points: [Vec] = []
        for command in commands {
            switch command {
            case let .move(p), let .line(p): points.append(p)
            case let .quad(c, to): points.append(c); points.append(to)
            case let .cubic(c1, c2, to): points.append(c1); points.append(c2); points.append(to)
            case .close: break
            }
        }
        guard let first = points.first else { return nil }
        var minV = first, maxV = first
        for p in points {
            minV = Vec(min(minV.x, p.x), min(minV.y, p.y))
            maxV = Vec(max(maxV.x, p.x), max(maxV.y, p.y))
        }
        return (minV, maxV)
    }

    public var svgData: String {
        func f(_ v: Double) -> String { String(format: "%.2f", v) }
        return commands.map { command in
            switch command {
            case let .move(p): return "M\(f(p.x)) \(f(p.y))"
            case let .line(p): return "L\(f(p.x)) \(f(p.y))"
            case let .quad(c, to): return "Q\(f(c.x)) \(f(c.y)) \(f(to.x)) \(f(to.y))"
            case let .cubic(c1, c2, to): return "C\(f(c1.x)) \(f(c1.y)) \(f(c2.x)) \(f(c2.y)) \(f(to.x)) \(f(to.y))"
            case .close: return "Z"
            }
        }.joined(separator: " ")
    }
}

/// Relleno. Los degradados usan coordenadas relativas a la caja del trazado (0–1).
public enum Paint: Equatable, Sendable {
    case solid(RGBA)
    case linear(RGBA, RGBA, from: Vec, to: Vec)
    case radial(inner: RGBA, outer: RGBA, center: Vec, radius: Double)

    public static func vertical(_ top: RGBA, _ bottom: RGBA) -> Paint {
        .linear(top, bottom, from: Vec(0.5, 0), to: Vec(0.5, 1))
    }
    /// Volumen suave: luz arriba a la izquierda.
    public static func volume(_ color: RGBA, light: Double = 0.22, shade: Double = 0.16) -> Paint {
        .radial(inner: color.lighter(light), outer: color.darker(shade), center: Vec(0.36, 0.3), radius: 0.85)
    }
}

public struct ArtShape: Equatable, Sendable {
    public var path: VectorPath
    public var fill: Paint?
    public var stroke: RGBA?
    public var strokeWidth: Double
    public var opacity: Double
    public var blur: Double
    /// Regla par-impar: permite huecos dentro de un trazado.
    public var evenOdd: Bool

    public init(_ path: VectorPath, fill: Paint? = nil, stroke: RGBA? = nil, strokeWidth: Double = 0,
                opacity: Double = 1, blur: Double = 0, evenOdd: Bool = false) {
        self.evenOdd = evenOdd
        self.path = path
        self.fill = fill
        self.stroke = stroke
        self.strokeWidth = strokeWidth
        self.opacity = opacity
        self.blur = blur
    }

    public static func fill(_ path: VectorPath, _ color: RGBA, opacity: Double = 1, blur: Double = 0) -> ArtShape {
        ArtShape(path, fill: .solid(color), opacity: opacity, blur: blur)
    }
    public static func line(_ path: VectorPath, _ color: RGBA, width: Double, opacity: Double = 1) -> ArtShape {
        ArtShape(path, stroke: color, strokeWidth: width, opacity: opacity)
    }
}

/// Pieza articulada: sus trazados están en coordenadas locales y su origen es el pivote de giro.
public struct ArtPart: Equatable, Sendable {
    public var name: String
    public var shapes: [ArtShape]
    /// Posición del origen de la pieza en coordenadas de su pieza madre.
    public var position: Vec
    public var z: Double
    public var rotation: Double
    public var hidden: Bool
    public var children: [ArtPart]
    /// Recorte opcional (en coordenadas locales) de los trazados propios y de las hijas.
    /// Solo se respeta al dibujar la pieza aplanada; no se usa en piezas articuladas.
    public var clip: VectorPath?

    public init(_ name: String, at position: Vec = .zero, z: Double = 0, rotation: Double = 0, hidden: Bool = false,
                shapes: [ArtShape] = [], children: [ArtPart] = [], clip: VectorPath? = nil) {
        self.clip = clip
        self.name = name
        self.shapes = shapes
        self.position = position
        self.z = z
        self.rotation = rotation
        self.hidden = hidden
        self.children = children
    }

    /// Caja local de los trazados propios (sin hijas), ampliada por trazo y desenfoque.
    public var localBounds: (min: Vec, max: Vec)? {
        var result: (min: Vec, max: Vec)?
        for shape in shapes {
            guard let b = shape.path.bounds else { continue }
            let pad = shape.strokeWidth / 2 + shape.blur * 2.5 + 1
            let lo = Vec(b.min.x - pad, b.min.y - pad), hi = Vec(b.max.x + pad, b.max.y + pad)
            if let current = result {
                result = (Vec(min(current.min.x, lo.x), min(current.min.y, lo.y)),
                          Vec(max(current.max.x, hi.x), max(current.max.y, hi.y)))
            } else {
                result = (lo, hi)
            }
        }
        return result
    }

    /// Caja de la pieza completa (con hijas visibles) en coordenadas de su pieza madre.
    public var treeBounds: (min: Vec, max: Vec)? {
        guard !hidden else { return nil }
        var corners: [Vec] = []
        if let own = localBounds {
            corners += [own.min, Vec(own.max.x, own.min.y), own.max, Vec(own.min.x, own.max.y)]
        }
        for child in children {
            if let b = child.treeBounds {
                corners += [b.min, Vec(b.max.x, b.min.y), b.max, Vec(b.min.x, b.max.y)]
            }
        }
        guard !corners.isEmpty else { return nil }
        let placed = corners.map { $0.rotated(rotation) + position }
        return (Vec(placed.map(\.x).min() ?? 0, placed.map(\.y).min() ?? 0),
                Vec(placed.map(\.x).max() ?? 0, placed.map(\.y).max() ?? 0))
    }

    public func find(_ name: String) -> ArtPart? {
        if self.name == name { return self }
        for child in children {
            if let found = child.find(name) { return found }
        }
        return nil
    }

    public var allNames: [String] { [name] + children.flatMap(\.allNames) }
}

/// Exportación a SVG para revisar el arte fuera de iOS.
public enum SVGExporter {
    public static func document(_ parts: [ArtPart], width: Double, height: Double, origin: Vec,
                                background: RGBA? = nil, scale: Double = 1) -> String {
        var defs: [String] = []
        var counter = 0
        var body = ""
        if let background {
            body += "<rect width=\"100%\" height=\"100%\" fill=\"\(background.svg)\"/>\n"
        }
        body += "<g transform=\"translate(\(origin.x),\(origin.y)) scale(\(scale))\">\n"
        for part in parts.sorted(by: { $0.z < $1.z }) {
            body += render(part, &defs, &counter)
        }
        body += "</g>\n"
        return """
        <svg xmlns="http://www.w3.org/2000/svg" width="\(Int(width))" height="\(Int(height))" viewBox="0 0 \(Int(width)) \(Int(height))">
        <defs>
        \(defs.joined(separator: "\n"))
        </defs>
        \(body)</svg>
        """
    }

    static func render(_ part: ArtPart, _ defs: inout [String], _ counter: inout Int) -> String {
        guard !part.hidden else { return "" }
        let degrees = part.rotation * 180 / Double.pi
        var clipAttribute = ""
        if let clip = part.clip {
            counter += 1
            defs.append("<clipPath id=\"c\(counter)\"><path d=\"\(clip.svgData)\"/></clipPath>")
            clipAttribute = " clip-path=\"url(#c\(counter))\""
        }
        var out = "<g data-name=\"\(part.name)\"\(clipAttribute) transform=\"translate(\(String(format: "%.2f", part.position.x)),\(String(format: "%.2f", part.position.y))) rotate(\(String(format: "%.2f", degrees)))\">\n"
        // Las hijas con z negativa se dibujan detrás de los trazados propios.
        let behind = part.children.filter { $0.z < 0 }.sorted { $0.z < $1.z }
        let front = part.children.filter { $0.z >= 0 }.sorted { $0.z < $1.z }
        for child in behind { out += render(child, &defs, &counter) }
        for shape in part.shapes {
            var attributes = "d=\"\(shape.path.svgData)\""
            if let fill = shape.fill {
                switch fill {
                case let .solid(color):
                    attributes += " fill=\"\(color.svg)\""
                case let .linear(a, b, from, to):
                    counter += 1
                    defs.append("<linearGradient id=\"g\(counter)\" x1=\"\(from.x)\" y1=\"\(from.y)\" x2=\"\(to.x)\" y2=\"\(to.y)\"><stop offset=\"0\" stop-color=\"\(a.svg)\"/><stop offset=\"1\" stop-color=\"\(b.svg)\"/></linearGradient>")
                    attributes += " fill=\"url(#g\(counter))\""
                case let .radial(inner, outer, center, radius):
                    counter += 1
                    defs.append("<radialGradient id=\"g\(counter)\" cx=\"\(center.x)\" cy=\"\(center.y)\" r=\"\(radius)\"><stop offset=\"0\" stop-color=\"\(inner.svg)\"/><stop offset=\"1\" stop-color=\"\(outer.svg)\"/></radialGradient>")
                    attributes += " fill=\"url(#g\(counter))\""
                }
            } else {
                attributes += " fill=\"none\""
            }
            if let stroke = shape.stroke, shape.strokeWidth > 0 {
                attributes += " stroke=\"\(stroke.svg)\" stroke-width=\"\(shape.strokeWidth)\" stroke-linecap=\"round\" stroke-linejoin=\"round\""
            }
            if shape.evenOdd { attributes += " fill-rule=\"evenodd\"" }
            if shape.opacity < 1 { attributes += " opacity=\"\(shape.opacity)\"" }
            if shape.blur > 0 {
                counter += 1
                defs.append("<filter id=\"b\(counter)\" x=\"-50%\" y=\"-50%\" width=\"200%\" height=\"200%\"><feGaussianBlur stdDeviation=\"\(shape.blur)\"/></filter>")
                attributes += " filter=\"url(#b\(counter))\""
            }
            out += "<path \(attributes)/>\n"
        }
        for child in front { out += render(child, &defs, &counter) }
        out += "</g>\n"
        return out
    }
}
