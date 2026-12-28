#if os(WASI)
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Con qué casa se empieza en cada bioma: tres planos y sus espejos, cada una con sus suelos y unas cuantas cosas propias.
extension HomePlan {
    enum Shape { case classic, hall, nook }
    struct Start {
        var shape: Shape, flip: Bool
        /// Letras de suelo y papel: salón, dormitorio, cocina y baño.
        var floors: String, papers: String
        var extras: [(kind: String, x: Double, z: Double)]
    }
    static let starts: [String: Start] = [
        "mistwood": Start(shape: .classic, flip: false, floors: "aabc", papers: "aaab", extras: [("shelf", -3.6, -2), ("towels", 3.6, -4), ("mug", 2.7, 0), ("clock_wall", 1, -5)]),
        "dewmeadow": Start(shape: .nook, flip: false, floors: "aabb", papers: "aaab", extras: [("towels", 3, -5), ("fruit", -2, -3.6), ("plush", 2, -2), ("clock_wall", -3.6, -3)]),
        "pearlcove": Start(shape: .hall, flip: false, floors: "acbc", papers: "aabb", extras: [("shelf", -2, -5), ("fruit", 2.4, -4), ("towels", 3.6, -2), ("clock_wall", 0, -5)]),
        "starlitgrove": Start(shape: .nook, flip: true, floors: "aaab", papers: "aaab", extras: [("shelf", 3.6, -3), ("plush", -2, -2), ("mug", 2, -3.6), ("clock_wall", -1, -5)]),
        "cloudisles": Start(shape: .hall, flip: true, floors: "babb", papers: "aaab", extras: [("bunting", 2, -5), ("plush", 3, -2), ("shelf", 0, -5), ("fruit", -2, -4)]),
        "amberwood": Start(shape: .classic, flip: true, floors: "aabb", papers: "aaab", extras: [("spices", -2, -2), ("fruit", -2.7, 0), ("clock_wall", 1, -5), ("shelf", 3.6, -2)]),
        "snowlantern": Start(shape: .classic, flip: false, floors: "aaca", papers: "aaab", extras: [("candle", -2, -2), ("mug", 2.7, 0), ("towels", 3.6, -4), ("shelf", -1, -5)]),
        "crystaloasis": Start(shape: .hall, flip: false, floors: "caac", papers: "aaab", extras: [("clock_wall", 0, -5), ("fruit", 2.4, -4), ("shelf", -2, -5), ("spices", 2, -5)]),
    ]

    /// La casa de salida de un bioma, con sus cosas ya puestas. Sin bioma, o si algo no cuadra, la clásica.
    public static func start(in biome: String, _ catalog: HomeCatalog) -> HomePlan {
        guard let start = starts[biome] else { return start() }
        var plan = shaped(start.shape)
        // Suelos y papeles por estancia. Lo de fuera repite el borde, para cuando crezca.
        let zone: (Int, Int) -> Int = { c, r in
            let back = r > 5
            switch start.shape {
            case .classic: return back ? (c > 9 ? 3 : 1) : (c > 10 ? 2 : 0)
            case .hall: return back ? (c > 9 ? 2 : 0) : (c < 8 ? 1 : c > 10 ? 3 : 0)
            case .nook: return back ? (c > 9 ? 3 : 2) : (c > 10 ? 1 : 0)
            }
        }
        var floors = Array(plan.floor.utf8), papers = Array(plan.paper.utf8)
        for r in 0..<maxRows { for c in 0..<maxCols { let k = zone(c, r); floors[r * maxCols + c] = Array(start.floors.utf8)[k]; papers[r * maxCols + c] = Array(start.papers.utf8)[k] } }
        plan.floor = String(decoding: floors, as: UTF8.self); plan.paper = String(decoding: papers, as: UTF8.self)
        if start.flip { plan = plan.mirrored(catalog) }
        for extra in start.extras {
            guard let item = plan.spot(for: extra.kind, nearX: extra.x, z: extra.z, catalog) else { continue }
            var next = plan; next.items.append(item)
            if next.problems(catalog).isEmpty { plan = next }
        }
        return plan
    }

    /// Los tres planos. Delante de donde come, se sienta o descansa no va nada alto: `vista.js` mide que se la vea.
    /// `classic` es el de siempre; en `hall` un recibidor abre al salón y la cocina del fondo; en `nook` el dormitorio da al jardín y la cocina se abre al salón.
    private static func shaped(_ shape: Shape) -> HomePlan {
        if shape == .classic { return start() }
        var plan = HomePlan(cols: 13, rows: 11)
        var across = Array(plan.across.utf8), along = Array(plan.along.utf8), list: [HomeItem] = []
        let w = HomeWalls.wall, d = HomeWalls.door
        func side(_ c: Int, _ rows: Range<Int>, _ kind: UInt8) { for r in rows { across[r * (maxCols - 1) + c] = kind } }
        func back(_ cols: Range<Int>, _ kind: UInt8) { for c in cols { along[5 * maxCols + c] = kind } }
        func put(_ kind: String, _ x: Int, _ z: Int, _ turn: Int = 0, lift: Int? = nil) { list.append(HomeItem(id: list.count + 1, kind: kind, x: x, z: z, turn: turn, lift: lift)) }
        func top(_ kind: String, _ host: String, _ spot: Int) { list.append(HomeItem(id: list.count + 1, kind: kind, host: list.first { $0.kind == host }!.id, spot: spot)) }
        if shape == .hall {
            back(3..<8, w); back(11..<16, w); side(7, 0..<6, w); side(7, 1..<3, d); side(10, 0..<6, w); side(10, 1..<3, d)
            put("lamp_mushroom", -13, -18); put("fireplace", -10, -18); put("dresser", -5, -18); put("window_round", -5, -18); put("sofa_cloud", -13, -14, 1); put("rug_round", -9, -15); put("pouf", -3, -13, 1); put("toy_ball", -6, -11)
            put("sink", 1, -18); put("stove", 4, -18); put("counter", 7, -18); put("fridge", 10, -18); put("table_round", 6, -12); put("stool", 3, -12); put("bowl", 11, -12)
            put("bed_bear", -13, -8); put("nightstand", -7, -8); put("gramophone", -13, -1, 1); put("rug_small", -9, -1); put("toy_plush", -5, 2); put("toy_yarn", -4, -5)
            put("tub_sunflower", 9, -8, 3); put("toilet", 3, -8); put("basin", 6, -8); put("bath_mat", 5, -4, 1); put("plant_leaf", 10, 1); put("plant_bloom", -1, -18)
            put("toy_block_1", -3, -9); put("toy_block_2", 0, -7); put("frame_face", -13, -12, 1); put("frame_print", 12, -14, 3)
        } else {
            back(3..<6, w); back(10..<16, w); side(9, 6..<11, w); side(9, 6..<8, d); side(10, 0..<6, w); side(10, 1..<3, d)
            put("fridge", -13, -18); put("stove", -10, -18); put("counter", -7, -18); put("window_round", -7, -18); put("sink", -2, -18); put("table_round", -6, -13); put("stool", -8, -12); put("bowl", -4, -18); put("gramophone", 1, -7, 3)
            put("tub_sunflower", 4, -18); put("toilet", 1, -18); put("basin", 10, -18); put("mirror_flower", 10, -18); put("bath_mat", 5, -14); put("plant_leaf", 10, -11)
            put("bed_bear", 7, -8); put("nightstand", 5, -8); put("dresser", 11, 0, 3); put("rug_small", 4, -1); put("toy_plush", -5, 2)
            put("lamp_mushroom", -13, -11); put("fireplace", -13, -8, 1); put("sofa_cloud", -13, -3, 1); put("rug_round", -9, -4); put("pouf", -9, 2, 1); put("toy_ball", -2, -5); put("plant_bloom", 4, 2); put("toy_yarn", -7, 3)
            put("toy_block_1", 0, -4); put("toy_block_2", -4, -6); put("frame_print", 1, -18); put("frame_face", 12, -14, 3)
        }
        top("lamp_table", "nightstand", 0); top("bread", "counter", 0); top("teapot", "counter", 1); top("vase", "fireplace", 0); top("photo", "fireplace", 1); top("books", "fireplace", 2)
        plan.across = String(decoding: across, as: UTF8.self); plan.along = String(decoding: along, as: UTF8.self); plan.items = list
        return plan
    }

    /// La misma casa vista en un espejo: la salida al jardín queda en su sitio porque está en el centro.
    func mirrored(_ catalog: HomeCatalog) -> HomePlan {
        var out = self
        func turned(_ text: String, _ width: Int) -> String {
            let bytes = Array(text.utf8); var new = bytes
            for i in bytes.indices { new[i / width * width + (width - 1 - i % width)] = bytes[i] }
            return String(decoding: new, as: UTF8.self)
        }
        out.floor = turned(floor, HomePlan.maxCols); out.paper = turned(paper, HomePlan.maxCols)
        out.along = turned(along, HomePlan.maxCols); out.across = turned(across, HomePlan.maxCols - 1)
        for i in items.indices where items[i].host == nil {
            guard let info = catalog.item(items[i].kind) else { continue }
            out.items[i].x = -(items[i].x + rect(items[i], info).w)
            if items[i].turn % 2 == 1 { out.items[i].turn = 4 - items[i].turn }
        }
        return out
    }
}
