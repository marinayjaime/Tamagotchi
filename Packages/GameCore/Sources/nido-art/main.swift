import Foundation
import GameCore

// Genera SVG de revisión del arte definido en código.
//   nido-art <directorio de salida>

let output = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "art-preview")
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
let catalog = try Catalog.load()

func write(_ name: String, _ svg: String) throws {
    try svg.write(to: output.appendingPathComponent(name), atomically: true, encoding: .utf8)
}

// Lámina con todas las formas.
let cell = 230.0
let columns = 7
let rows = Int((Double(catalog.forms.count) / Double(columns)).rounded(.up))
var parts: [ArtPart] = []
for (index, form) in catalog.forms.enumerated() {
    let stage: LifeStage
    switch form.tier {
    case .neonatal: stage = .baby
    case .infantile: stage = .child
    case .juvenile: stage = .teen
    case .adult, .special: stage = .adult
    }
    var creature = CreatureArt.build(look: form.look, genome: nil, stage: stage)
    let m = CreatureArt.metrics(for: form.look, stage: stage)
    let x = (Double(index % columns) + 0.5) * cell
    let y = Double(index / columns + 1) * cell - 26
    // La escala se aplica envolviendo la pieza: el SVG no tiene escala por pieza.
    creature.position = Vec(x, y)
    parts.append(scaled(creature, m.scale))
}

/// Escala todas las coordenadas de una pieza (posiciones y trazados).
func scaled(_ part: ArtPart, _ k: Double) -> ArtPart {
    var copy = part
    copy.shapes = part.shapes.map { shape in
        var s = shape
        s.path = shape.path.scaled(k)
        s.strokeWidth = shape.strokeWidth * k
        s.blur = shape.blur * k
        return s
    }
    copy.children = part.children.map { child in
        var c = scaled(child, k)
        c.position = child.position * k
        return c
    }
    return copy
}

try write("formas.svg", SVGExporter.document(parts, width: cell * Double(columns), height: cell * Double(rows) + 10,
                                             origin: .zero, background: RGBA(hex: "#F4EBDD")))
print("Arte exportado en \(output.path)")

// Icono de la app: la forma neonatal del linaje brumal sobre el amanecer del valle.
if let form = catalog.form("brumin") {
    var creature = scaled(CreatureArt.build(look: form.look, genome: nil, stage: .baby), 4.4)
    creature.position = Vec(512, 900)
    let sky = ArtPart("sky", z: -20, shapes: [
        ArtShape(.rect(x: 0, y: 0, w: 1024, h: 1024), fill: .vertical(RGBA(hex: "#F6D9B8"), RGBA(hex: "#BFD3B4"))),
        .fill(.circle(cx: 512, cy: 470, r: 400), RGBA(hex: "#FFF6E6"), opacity: 0.55, blur: 40),
        ArtShape(.ellipse(cx: 512, cy: 1010, rx: 760, ry: 230), fill: .vertical(RGBA(hex: "#9DB69A"), RGBA(hex: "#6E9A6B"))),
    ])
    try write("icono.svg", SVGExporter.document([sky, creature], width: 1024, height: 1024, origin: .zero))
}
