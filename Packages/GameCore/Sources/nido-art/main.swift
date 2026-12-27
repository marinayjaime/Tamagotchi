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

// Huevos.
var eggs: [ArtPart] = []
for (index, lineage) in Lineage.allCases.enumerated() {
    var nest = EggArt.nest(); nest.position = Vec(130 + Double(index) * 220, 250)
    var egg = EggArt.build(lineage); egg.position = Vec(130 + Double(index) * 220, 246)
    if index == 1, var shell = egg.children.last {
        shell.children = shell.children.map { var c = $0; if c.name.hasPrefix("crack") { c.hidden = false }; return c }
        egg.children[egg.children.count - 1] = shell
    }
    eggs.append(nest); eggs.append(egg)
}
try write("huevos.svg", SVGExporter.document(eggs, width: 700, height: 320, origin: .zero, background: Palette.cream))

// Habitaciones y valle.
func roomSheet(_ name: String, _ scenes: [(ArtPart, RGBA)]) throws {
    var all: [ArtPart] = []
    for (index, (scene, tint)) in scenes.enumerated() {
        var copy = scene; copy.position = Vec(Double(index) * 400, 0)
        all.append(copy)
        all.append(ArtPart("tint", at: Vec(Double(index) * 400, 0), z: 5, shapes: [.fill(.rect(x: 0, y: 0, w: 390, h: 844), tint.alpha(1), opacity: tint.a)]))
    }
    try write(name, SVGExporter.document(all, width: Double(scenes.count) * 400 - 10, height: 844, origin: .zero, background: .white))
}
func withCreature(_ room: RoomID, _ phase: DayPhase, lamp: Bool, form: String) -> ArtPart {
    var scene = RoomArt.background(room, phase: phase, lampOn: lamp)
    if let f = catalog.form(form) {
        let m = CreatureArt.metrics(for: f.look, stage: .baby)
        var c = scaled(CreatureArt.build(look: f.look, stage: .baby), m.scale * 1.25)
        c.position = RoomArt.anchors(room).creature
        c.z = 3
        scene.children.append(c)
    }
    var dirt = RoomArt.dirt(seed: 4); dirt.position = RoomArt.anchors(room).dirtSpots[0]; dirt.z = 2
    scene.children.append(dirt)
    var bowl = RoomArt.floorBowl(water: true); bowl.position = RoomArt.anchors(room).waterSpot; bowl.z = 2
    scene.children.append(bowl)
    return scene
}
try roomSheet("habitaciones.svg", [
    (withCreature(.den, .day, lamp: false, form: "brumin"), RoomArt.ambient(.day, lampOn: false)),
    (withCreature(.den, .night, lamp: true, form: "lucin"), RoomArt.ambient(.night, lampOn: true)),
    (withCreature(.washKitchen, .dusk, lamp: false, form: "nacarin"), RoomArt.ambient(.dusk, lampOn: false)),
    (ValleyArt.scene(.dawn), RGBA.clear),
    (ValleyArt.scene(.night, meadow: true), RGBA.clear),
])

// Alimentos y objetos.
var props: [ArtPart] = []
for (index, food) in catalog.foods.enumerated() {
    var part = PropArt.food(food); part.position = Vec(50 + Double(index % 8) * 90, 50 + Double(index / 8) * 90)
    props.append(part)
}
for (index, part) in [PropArt.mossBall(), PropArt.drop("clean"), PropArt.drop("golden"), PropArt.drop("mud"), PropArt.catchBowl()].enumerated() {
    var copy = part; copy.position = Vec(50 + Double(index) * 90, 240)
    props.append(copy)
}
try write("objetos.svg", SVGExporter.document(props, width: 740, height: 300, origin: .zero, background: Palette.cream))
print("Arte exportado en \(output.path)")
