import XCTest
import GameCore
@testable import Scene3DKit

/// Recursos reales de `ArtDirection`, leídos desde la raíz del repositorio.
enum Assets {
    static let root: URL = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("ArtDirection")

    static func data(_ path: String) throws -> Data { try Data(contentsOf: root.appendingPathComponent(path)) }
    static func manifest() throws -> ArtManifest { try ArtManifest.load(try data("manifest.json")) }
    static func model(_ path: String) throws -> Model3D { try Model3D.load(glb: try data(path)) }

    private static var cache: [String: Model3D] = [:]
    static func cached(_ path: String) throws -> Model3D {
        if let hit = cache[path] { return hit }
        let model = try model(path)
        cache[path] = model
        return model
    }
}

/// Paquete en uso (`Art`): los modelos van comprimidos, como los descarga la app.
enum Pack {
    static let root = Assets.root.deletingLastPathComponent().appendingPathComponent("Art")
    static let biomes = ["mistwood", "dewmeadow", "pearlcove", "starlitgrove", "cloudisles", "amberwood", "snowlantern", "crystaloasis"]
    private static var files: [String: Data] = [:], models: [String: Model3D] = [:]

    static func data(_ path: String) throws -> Data {
        if let hit = files[path] { return hit }
        let process = Process(), pipe = Pipe()
        process.executableURL = URL(fileURLWithPath: "/bin/gzip")
        process.arguments = ["-dc", root.appendingPathComponent(path).path]
        process.standardOutput = pipe
        try process.run()
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        files[path] = data
        return data
    }
    static func model(_ path: String) throws -> Model3D {
        if let hit = models[path] { return hit }
        let model = try Model3D.load(glb: try data(path), geometry: false)
        models[path] = model
        return model
    }
    static func lot(_ biome: String = "mistwood") throws -> Model3D { try model("worlds/lot_\(biome).glb.gz") }
    static let home = HomeSpace(HomePlan.start(), (try? Catalog.load().home) ?? HomeCatalog())
    /// Parcela con la casa de salida puesta.
    static func stage(_ biome: String = "mistwood", plan: HomePlan = .start()) throws -> StageDirector {
        var director = StageDirector()
        director.setHome(plan, try Catalog.load().home)
        director.setWorld(try lot(biome))
        director.setGround(try ground(biome))
        return director
    }
    /// Todas las formas comparten el ritmo de sus gestos; el dibujo lo pone la escena.
    static func creature(_ form: String) throws -> Model3D { try model("paper/ritmo.glb.gz") }

    /// Suelo libre que trae el propio escenario en su nodo `world`.
    static func ground(_ biome: String) throws -> NavGrid {
        struct File: Decodable { struct Node: Decodable { struct Extras: Decodable { struct Ground: Decodable { var x0: Float, z0: Float, cell: Float, cols: Int, free: String }; var ground: Ground? }; var name: String?, extras: Extras? }; var nodes: [Node] }
        let raw = [UInt8](try data("worlds/lot_\(biome).glb.gz")), length = (0..<4).reduce(0) { $0 | Int(raw[12 + $1]) << (8 * $1) }
        let file = try JSONDecoder().decode(File.self, from: Data(raw[20..<(20 + length)]))
        let ground = try XCTUnwrap(file.nodes.first { $0.name == "world" }?.extras?.ground), free = ground.free.utf8.map { $0 == 49 }
        return try XCTUnwrap(NavGrid(x0: ground.x0, z0: ground.z0, cell: ground.cell, cols: ground.cols, rows: free.count / ground.cols, free: free))
    }
}

final class ManifestTests: XCTestCase {
    func testEveryCatalogFormHasA3DModelAndViceVersa() throws {
        let catalog = try Catalog.load()
        let manifest = try Assets.manifest()
        XCTAssertEqual(manifest.creatures.count, 33)
        XCTAssertEqual(Set(manifest.creatures.map(\.formID)), Set(catalog.forms.map(\.id)))
        for form in catalog.forms {
            let entry = try XCTUnwrap(manifest.creature(form.id), form.id)
            XCTAssertEqual(entry.lineage, form.lineage, form.id)
            XCTAssertEqual(entry.tier, form.tier.rawValue, form.id)
            XCTAssertEqual(entry.from, form.from, form.id)
            XCTAssertEqual(entry.look, form.look, "\(form.id): el aspecto del manifiesto no coincide con el catálogo")
            XCTAssertTrue(FileManager.default.fileExists(atPath: Assets.root.appendingPathComponent(entry.file).path), entry.file)
        }
    }

    func testEveryCreatureDeclaresThe19Clips() throws {
        let manifest = try Assets.manifest()
        let expected = Set(PetClip.required.map(\.rawValue))
        XCTAssertEqual(expected.count, 19)
        var total = 0
        for creature in manifest.creatures {
            XCTAssertEqual(Set(creature.animations.keys), expected, creature.formID)
            for clip in PetClip.required {
                XCTAssertEqual(creature.animations[clip.rawValue]?.loop, clip.loops, "\(creature.formID) \(clip.rawValue)")
            }
            total += creature.animations.count
        }
        XCTAssertEqual(total, 627)
        XCTAssertEqual(Set(manifest.worlds.map(\.id)), ["home", "garden"])
    }
}

final class ModelLoadingTests: XCTestCase {
    func testAll33ModelsLoadWithGeometryClipsAndSockets() throws {
        let manifest = try Assets.manifest()
        let sockets = ["socket_back", "socket_face", "socket_hand_L", "socket_hand_R", "socket_head", "socket_neck"]
        for entry in manifest.creatures {
            let model = try Assets.model(entry.file)
            XCTAssertEqual(model.triangleCount, entry.triangles, entry.formID)
            XCTAssertEqual(model.vertexCount, entry.vertices, entry.formID)
            XCTAssertEqual(model.sourceMeshCount, entry.meshCount, entry.formID)
            XCTAssertLessThan(model.parts.count, entry.meshCount ?? 0, "\(entry.formID): agrupar debe reducir lotes")
            XCTAssertEqual(model.markers(prefix: "socket_"), sockets, entry.formID)
            XCTAssertEqual(model.joints.first?.name, "\(entry.formID)_ROOT")
            for clip in PetClip.required {
                let loaded = try XCTUnwrap(model.clips[clip.rawValue], "\(entry.formID) \(clip.rawValue)")
                let declared = try XCTUnwrap(entry.animations[clip.rawValue])
                XCTAssertEqual(Double(loaded.duration), declared.durationSeconds, accuracy: 0.002)
                XCTAssertEqual(loaded.tracks.count, declared.channels)
            }
            // De pie sobre el suelo, centrada y mirando a +Z.
            XCTAssertEqual(model.boundsMin.y, 0, accuracy: 0.08, entry.formID)
            XCTAssertGreaterThan(model.boundsMax.y, 0.5, entry.formID)
            XCTAssertLessThan(model.boundsMax.y, 2.6, entry.formID)
            XCTAssertEqual((model.boundsMin.x + model.boundsMax.x) / 2, 0, accuracy: 0.12, entry.formID)
            for part in model.parts {
                XCTAssertTrue(part.positions.allSatisfy(\.isFinite) && part.normals.allSatisfy(\.isFinite), entry.formID)
            }
        }
    }

    func testLoopingClipsEndWhereTheyStart() throws {
        let manifest = try Assets.manifest()
        for entry in manifest.creatures {
            let model = try Assets.model(entry.file)
            for clip in PetClip.required where clip.loops {
                let data = try XCTUnwrap(model.clips[clip.rawValue])
                var first = model.restPose, last = model.restPose
                model.sample(data, at: 0, into: &first)
                model.sample(data, at: data.duration, into: &last)
                for (a, b) in zip(first.locals, last.locals) {
                    XCTAssertEqual(a.t.x, b.t.x, accuracy: 0.002); XCTAssertEqual(a.t.y, b.t.y, accuracy: 0.002)
                    XCTAssertEqual(a.s.y, b.s.y, accuracy: 0.002)
                    let dot = abs(a.r.x * b.r.x + a.r.y * b.r.y + a.r.z * b.r.z + a.r.w * b.r.w)
                    XCTAssertEqual(dot, 1, accuracy: 0.001, "\(entry.formID) \(clip.rawValue)")
                }
            }
        }
    }

    func testClipsActuallyMoveTheBody() throws {
        let model = try Assets.cached("models/brumin.glb")
        let rest = model.restPose
        for clip in PetClip.required {
            let data = try XCTUnwrap(model.clips[clip.rawValue])
            var moved = false
            for fraction in [0.25, 0.5, 0.75] as [Float] {
                var pose = rest
                model.sample(data, at: data.duration * fraction, into: &pose)
                if pose != rest { moved = true }
            }
            XCTAssertTrue(moved, "\(clip.rawValue) no cambia la postura")
        }
    }

    func testWorldsLoadWithAnchorsAndAmbientLoop() throws {
        let home = try Assets.cached("world/home_diorama.glb")
        XCTAssertEqual(home.triangleCount, 62508)
        XCTAssertEqual(home.markers(prefix: "anchor_"), ["anchor_bed", "anchor_exit", "anchor_food", "anchor_petting",
                                                         "anchor_photo", "anchor_play", "anchor_spawn", "anchor_water"])
        XCTAssertEqual(try XCTUnwrap(home.clips["AmbientLoop"]).duration, 12, accuracy: 0.01)
        XCTAssertLessThan(home.parts.count, 80, "la casa debe quedar en pocos lotes")
        let garden = try Assets.cached("world/garden_diorama.glb")
        XCTAssertEqual(garden.triangleCount, 107900)
        XCTAssertNotNil(garden.clips["AmbientLoop"])
        XCTAssertTrue(garden.markers(prefix: "anchor_").contains("anchor_fountain"))
    }

    func testRejectsBrokenFiles() {
        XCTAssertThrowsError(try Model3D.load(glb: Data([1, 2, 3])))
        XCTAssertThrowsError(try Model3D.load(glb: Data(repeating: 0, count: 64)))
    }
}

final class TintTests: XCTestCase {
    func testTintWithoutGenomeReproducesTheModelMaterials() throws {
        let manifest = try Assets.manifest()
        for entry in manifest.creatures {
            let model = try Assets.model(entry.file)
            let tint = GeneticTint(look: entry.look!, genome: nil)
            XCTAssertEqual(tint.scale, 1)
            for material in model.materials {
                guard let expected = tint.roles[material.role] else { continue }
                for channel in 0..<3 {
                    XCTAssertEqual(material.baseColor[channel], expected[channel], accuracy: 0.004,
                                   "\(entry.formID) \(material.role)")
                }
            }
            for role in ["Skin", "Soft", "Marking", "Detail"] {
                XCTAssertTrue(model.materials.contains { $0.role == role }, "\(entry.formID) sin material \(role)")
            }
        }
    }

    func testGenomeChangesColorAndSizeWithinLimits() throws {
        let catalog = try Catalog.load()
        let form = try XCTUnwrap(catalog.form("brumin"))
        var seen = Set<[Float]>()
        for seed in 1...20 as ClosedRange<UInt64> {
            var rng = SeededRNG(seed: seed)
            let genome = Genome.founder(rng: &rng)
            let tint = GeneticTint(look: form.look, genome: genome)
            XCTAssertEqual(tint, GeneticTint(look: form.look, genome: genome), "el tinte debe ser estable")
            XCTAssertGreaterThanOrEqual(tint.scale, 0.96)
            XCTAssertLessThanOrEqual(tint.scale, 1.04)
            XCTAssertEqual(tint.roles["Marking"], GeneticTint(look: form.look, genome: nil).roles["Marking"])
            seen.insert(try XCTUnwrap(tint.roles["Skin"]))
        }
        XCTAssertGreaterThan(seen.count, 2, "individuos distintos deben verse distintos")
    }
}
