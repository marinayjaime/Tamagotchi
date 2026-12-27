import UIKit
import SpriteKit
import GameCore

/// Convierte el arte vectorial definido en GameCore en imágenes y texturas con CoreGraphics.
enum ArtRenderer {
    static func color(_ c: RGBA) -> UIColor {
        UIColor(red: CGFloat(c.r), green: CGFloat(c.g), blue: CGFloat(c.b), alpha: CGFloat(c.a))
    }

    static func cgPath(_ path: VectorPath) -> CGPath {
        let result = CGMutablePath()
        for command in path.commands {
            switch command {
            case let .move(p): result.move(to: CGPoint(x: p.x, y: p.y))
            case let .line(p): result.addLine(to: CGPoint(x: p.x, y: p.y))
            case let .quad(control, to):
                result.addQuadCurve(to: CGPoint(x: to.x, y: to.y), control: CGPoint(x: control.x, y: control.y))
            case let .cubic(c1, c2, to):
                result.addCurve(to: CGPoint(x: to.x, y: to.y), control1: CGPoint(x: c1.x, y: c1.y),
                                control2: CGPoint(x: c2.x, y: c2.y))
            case .close: result.closeSubpath()
            }
        }
        return result
    }

    private static func gradient(_ colors: [RGBA], _ locations: [CGFloat]) -> CGGradient? {
        let space = CGColorSpaceCreateDeviceRGB()
        var components: [CGFloat] = []
        for c in colors { components += [CGFloat(c.r), CGFloat(c.g), CGFloat(c.b), CGFloat(c.a)] }
        return CGGradient(colorSpace: space, colorComponents: components, locations: locations, count: colors.count)
    }

    /// Los desenfoques se aproximan con un degradado radial sobre la caja del trazado:
    /// es estable en cualquier contexto y suficiente para brillos, sombras y neblina.
    private static func drawSoft(_ shape: ArtShape, color: RGBA, in ctx: CGContext) {
        let box = cgPath(shape.path).boundingBoxOfPath
        guard box.width > 0, box.height > 0 else { return }
        let sigma = CGFloat(shape.blur)
        let rx = box.width / 2, ry = box.height / 2
        let spread = sigma * 2.2
        let inner = max(0, (min(rx, ry) - sigma * 1.2) / (min(rx, ry) + spread))
        let alpha = color.a * shape.opacity
        let stops = [color.alpha(alpha), color.alpha(alpha), color.alpha(alpha * 0.42), color.alpha(0)]
        guard let g = gradient(stops, [0, inner, inner + (1 - inner) * 0.5, 1]) else { return }
        ctx.saveGState()
        ctx.translateBy(x: box.midX, y: box.midY)
        ctx.scaleBy(x: rx + spread, y: ry + spread)
        ctx.drawRadialGradient(g, startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: 1, options: [])
        ctx.restoreGState()
    }

    static func draw(_ shape: ArtShape, in ctx: CGContext) {
        let path = cgPath(shape.path)
        if shape.blur > 0 {
            var base = RGBA.white
            if let fill = shape.fill {
                switch fill {
                case let .solid(c): base = c
                case let .linear(a, _, _, _): base = a
                case let .radial(inner, _, _, _): base = inner
                }
            } else if let stroke = shape.stroke {
                base = stroke
            }
            drawSoft(shape, color: base, in: ctx)
            return
        }
        ctx.saveGState()
        let layered = shape.opacity < 1
        if layered {
            ctx.setAlpha(CGFloat(shape.opacity))
            ctx.beginTransparencyLayer(auxiliaryInfo: nil)
        }
        if let fill = shape.fill {
            let rule: CGPathFillRule = shape.evenOdd ? .evenOdd : .winding
            switch fill {
            case let .solid(c):
                ctx.addPath(path)
                ctx.setFillColor(color(c).cgColor)
                ctx.fillPath(using: rule)
            case let .linear(a, b, from, to):
                let box = path.boundingBoxOfPath
                if let g = gradient([a, b], [0, 1]), box.width > 0, box.height > 0 {
                    ctx.saveGState()
                    ctx.addPath(path)
                    ctx.clip(using: rule)
                    ctx.drawLinearGradient(
                        g,
                        start: CGPoint(x: box.minX + CGFloat(from.x) * box.width, y: box.minY + CGFloat(from.y) * box.height),
                        end: CGPoint(x: box.minX + CGFloat(to.x) * box.width, y: box.minY + CGFloat(to.y) * box.height),
                        options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
                    ctx.restoreGState()
                }
            case let .radial(inner, outer, center, radius):
                let box = path.boundingBoxOfPath
                if let g = gradient([inner, outer], [0, 1]), box.width > 0, box.height > 0 {
                    ctx.saveGState()
                    ctx.addPath(path)
                    ctx.clip(using: rule)
                    ctx.translateBy(x: box.minX, y: box.minY)
                    ctx.scaleBy(x: box.width, y: box.height)
                    let c = CGPoint(x: center.x, y: center.y)
                    ctx.drawRadialGradient(g, startCenter: c, startRadius: 0, endCenter: c, endRadius: CGFloat(radius),
                                           options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
                    ctx.restoreGState()
                }
            }
        }
        if let stroke = shape.stroke, shape.strokeWidth > 0 {
            ctx.addPath(path)
            ctx.setStrokeColor(color(stroke).cgColor)
            ctx.setLineWidth(CGFloat(shape.strokeWidth))
            ctx.setLineCap(.round)
            ctx.setLineJoin(.round)
            ctx.strokePath()
        }
        if layered { ctx.endTransparencyLayer() }
        ctx.restoreGState()
    }

    /// Dibuja la pieza completa (con hijas) aplanada, respetando orden, giros y recortes.
    static func draw(_ part: ArtPart, in ctx: CGContext) {
        guard !part.hidden else { return }
        ctx.saveGState()
        ctx.translateBy(x: CGFloat(part.position.x), y: CGFloat(part.position.y))
        ctx.rotate(by: CGFloat(part.rotation))
        if let clip = part.clip {
            ctx.addPath(cgPath(clip))
            ctx.clip()
        }
        let behind = part.children.filter { $0.z < 0 }.sorted { $0.z < $1.z }
        let front = part.children.filter { $0.z >= 0 }.sorted { $0.z < $1.z }
        for child in behind { draw(child, in: ctx) }
        for shape in part.shapes { draw(shape, in: ctx) }
        for child in front { draw(child, in: ctx) }
        ctx.restoreGState()
    }

    /// Imagen de una región del lienzo del arte. `rect` está en unidades del arte.
    static func image(of parts: [ArtPart], in rect: CGRect, scale: CGFloat, opaque: Bool = false) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        format.opaque = opaque
        let size = CGSize(width: max(1, rect.width), height: max(1, rect.height))
        return UIGraphicsImageRenderer(size: size, format: format).image { context in
            let ctx = context.cgContext
            ctx.translateBy(x: -rect.minX, y: -rect.minY)
            for part in parts { draw(part, in: ctx) }
        }
    }

    /// Imagen ajustada al contenido de la pieza. Devuelve también la caja usada.
    static func fittedImage(of part: ArtPart, scale: CGFloat, padding: CGFloat = 2) -> (image: UIImage, rect: CGRect)? {
        guard let b = part.treeBounds else { return nil }
        let rect = CGRect(x: b.min.x, y: b.min.y, width: b.max.x - b.min.x, height: b.max.y - b.min.y)
            .insetBy(dx: -padding, dy: -padding).integral
        return (image(of: [part], in: rect, scale: scale), rect)
    }

    /// Imagen solo de los trazados propios de la pieza (sin hijas ni transformación).
    static func ownImage(of part: ArtPart, scale: CGFloat) -> (image: UIImage, rect: CGRect)? {
        guard let b = part.localBounds else { return nil }
        let rect = CGRect(x: b.min.x, y: b.min.y, width: b.max.x - b.min.x, height: b.max.y - b.min.y).integral
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        format.opaque = false
        let image = UIGraphicsImageRenderer(size: rect.size, format: format).image { context in
            let ctx = context.cgContext
            ctx.translateBy(x: -rect.minX, y: -rect.minY)
            for shape in part.shapes { draw(shape, in: ctx) }
        }
        return (image, rect)
    }
}

/// Caché de imágenes ya rasterizadas, por clave.
final class ArtCache {
    static let shared = ArtCache()
    private let cache = NSCache<NSString, UIImage>()

    func image(_ key: String, make: () -> UIImage) -> UIImage {
        if let hit = cache.object(forKey: key as NSString) { return hit }
        let made = make()
        cache.setObject(made, forKey: key as NSString)
        return made
    }

    func clear() { cache.removeAllObjects() }
}

/// Nodo de SpriteKit articulado: cada pieza del arte es un nodo con su textura y sus hijas.
/// El arte usa y hacia abajo; SpriteKit, hacia arriba: se invierten posición y giro.
final class RigNode: SKNode {
    private(set) var parts: [String: SKNode] = [:]

    init(part: ArtPart, textureScale: CGFloat) {
        super.init()
        let root = build(part, textureScale: textureScale)
        root.position = .zero
        addChild(root)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) no se usa") }

    private func build(_ part: ArtPart, textureScale: CGFloat) -> SKNode {
        let node = SKNode()
        node.name = part.name
        node.position = CGPoint(x: part.position.x, y: -part.position.y)
        node.zRotation = CGFloat(-part.rotation)
        node.zPosition = CGFloat(part.z)
        node.isHidden = part.hidden
        if let own = ArtRenderer.ownImage(of: part, scale: textureScale) {
            let sprite = SKSpriteNode(texture: SKTexture(image: own.image))
            sprite.size = own.rect.size
            sprite.anchorPoint = CGPoint(x: -own.rect.minX / own.rect.width, y: 1 + own.rect.minY / own.rect.height)
            sprite.name = part.name + ".sprite"
            node.addChild(sprite)
        }
        for child in part.children {
            node.addChild(build(child, textureScale: textureScale))
        }
        parts[part.name] = node
        return node
    }

    subscript(name: String) -> SKNode? { parts[name] }
}

extension SKSpriteNode {
    /// Sprite de una pieza aplanada, con el origen del arte en la posición del nodo.
    static func flattened(_ part: ArtPart, scale: CGFloat, cacheKey: String? = nil) -> SKSpriteNode {
        var copy = part
        copy.position = .zero
        copy.rotation = 0
        guard let b = copy.treeBounds else { return SKSpriteNode() }
        let rect = CGRect(x: b.min.x, y: b.min.y, width: b.max.x - b.min.x, height: b.max.y - b.min.y)
            .insetBy(dx: -2, dy: -2).integral
        let make = { ArtRenderer.image(of: [copy], in: rect, scale: scale) }
        let image = cacheKey.map { ArtCache.shared.image($0, make: make) } ?? make()
        let sprite = SKSpriteNode(texture: SKTexture(image: image))
        sprite.size = rect.size
        sprite.anchorPoint = CGPoint(x: -rect.minX / rect.width, y: 1 + rect.minY / rect.height)
        return sprite
    }
}
