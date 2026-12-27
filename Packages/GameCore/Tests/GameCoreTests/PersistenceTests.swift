import XCTest
@testable import GameCore

final class PersistenceTests: XCTestCase {
    private func tempDirectory() -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("nido-tests-\(UUID().uuidString)")
    }

    func testRoundTripPreservesEverything() throws {
        var h = try Harness()
        h.hatch()
        try h.run(.feed(foodID: "papilla_valle"))
        try h.run(.caress)
        h.advance(5 * hour)
        let data = try SaveCodec.encode(h.save)
        let decoded = try SaveCodec.decode(data)
        XCTAssertEqual(decoded, h.save)
        // Y la simulación continúa igual desde la copia restaurada.
        var restored = h
        restored.save = decoded
        h.advance(2 * day); restored.advance(2 * day)
        XCTAssertEqual(h.save, restored.save)
    }

    func testStoreWritesLoadsAndRotatesBackups() throws {
        let dir = tempDirectory()
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = SaveFileStore(directory: dir)
        XCTAssertThrowsError(try store.load()) { XCTAssertEqual($0 as? SaveError, .notFound) }
        var h = try Harness()
        try store.write(h.save)
        h.hatch()
        try store.write(h.save)
        try h.run(.giveWater)
        try store.write(h.save)
        let loaded = try store.load()
        XCTAssertNil(loaded.recoveredFrom)
        XCTAssertEqual(loaded.save, h.save)
        for name in SaveFileStore.backupNames {
            XCTAssertTrue(FileManager.default.fileExists(atPath: dir.appendingPathComponent(name).path))
        }
        let leftovers = try FileManager.default.contentsOfDirectory(atPath: dir.path).filter { $0.contains("tmp") }
        XCTAssertEqual(leftovers, [], "no quedan temporales")
    }

    func testCorruptedMainFallsBackToBackupAndNeverResetsSilently() throws {
        let dir = tempDirectory()
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = SaveFileStore(directory: dir)
        var h = try Harness()
        try store.write(h.save)
        h.hatch()
        let good = h.save
        try store.write(good)
        try h.run(.giveWater)
        try store.write(h.save)
        let main = dir.appendingPathComponent(SaveFileStore.mainName)
        try Data("basura".utf8).write(to: main)
        let recovered = try store.load()
        XCTAssertEqual(recovered.recoveredFrom, SaveFileStore.backupNames[0])
        XCTAssertEqual(recovered.save, good)
        // Si todas las copias están dañadas, se informa: nunca se devuelve una partida vacía.
        for name in SaveFileStore.backupNames { try Data("x".utf8).write(to: dir.appendingPathComponent(name)) }
        XCTAssertThrowsError(try store.load()) { error in
            guard case .corrupted = error as? SaveError else { return XCTFail("se esperaba .corrupted") }
        }
        // Y escribir de nuevo no usa el archivo dañado como copia de seguridad válida.
        try store.write(good)
        XCTAssertEqual(try store.load().save, good)
    }

    /// Una partida vacía nunca tapa a una copia que todavía tiene a la criatura.
    func testAnEmptyMainNeverHidesABackupWithAPet() throws {
        let engine = try GameEngine.standard(), zone = TimeZone(identifier: "Europe/Madrid")!, start = Date(timeIntervalSince1970: 1_800_000_000)
        let empty = engine.newGame(now: start, seed: 4, timeZoneID: zone.identifier)
        var full = empty
        _ = try engine.perform(GameAction(id: UUID(), at: start, command: .createEgg(lineage: .brumal, name: "Miga", pronouns: "", caretakerName: "", careMode: .standard, bedtimeMinutes: 1320, wakeMinutes: 450)), on: &full, timeZone: zone)
        let store = SaveMemoryStore(slots: [SaveSlots.main: try SaveCodec.encode(empty), SaveSlots.backups[0]: try SaveCodec.encode(full)])
        let found = try store.load()
        XCTAssertEqual(found.save.pet?.name, "Miga")
        XCTAssertEqual(found.recoveredFrom, SaveSlots.backups[0])
        XCTAssertNil(try SaveMemoryStore(slots: [SaveSlots.main: try SaveCodec.encode(empty)]).load().save.pet)
    }

    func testImportValidation() throws {
        var h = try Harness()
        h.hatch()
        let data = try SaveCodec.encode(h.save)
        // Truncado.
        XCTAssertThrowsError(try SaveCodec.decode(data.prefix(data.count / 2)))
        // Manipulado: cambia un byte del contenido sin actualizar el checksum.
        var tampered = data
        tampered[tampered.count - 20] ^= 0x01
        XCTAssertThrowsError(try SaveCodec.decode(tampered))
        // Formato ajeno.
        XCTAssertThrowsError(try SaveCodec.decode(Data("{\"hola\":1}\n{}".utf8)))
        XCTAssertThrowsError(try SaveCodec.decode(Data()))
        // Versión futura.
        var future = h.save
        future.schemaVersion = 99
        XCTAssertThrowsError(try SaveCodec.decode(try SaveCodec.encode(future))) {
            XCTAssertEqual($0 as? SaveError, .unsupportedVersion(99))
        }
        // Valores fuera de rango con checksum válido.
        var invalid = h.save
        invalid.wallet.seeds = -50
        XCTAssertThrowsError(try SaveCodec.decode(try SaveCodec.encode(invalid)))
        var badNeeds = h.save
        badNeeds.pet!.needs.energy = 500
        XCTAssertThrowsError(try SaveCodec.decode(try SaveCodec.encode(badNeeds)))
        var badName = h.save
        badName.pet!.name = String(repeating: "x", count: 200)
        XCTAssertThrowsError(try SaveCodec.decode(try SaveCodec.encode(badName)))
    }

    func testSaveGrowthIsBounded() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        for _ in 0..<1500 {
            h.advance(20 * 60)
            if h.pet.status == .sheltered { try h.run(.leaveShelter) }
            if h.pet.sleep.isAsleep { continue }
            _ = h.attempt(.giveWater)
            _ = h.attempt(.caress)
            _ = h.attempt(.completeMiniGame(gameID: "rocio_veloz", score: 30, durationSeconds: 30))
            _ = h.attempt(.buy(itemID: "perlas_rocio", quantity: 1))
            _ = h.attempt(.feed(foodID: "perlas_rocio"))
        }
        let limits = h.engine.balance.limits
        XCTAssertLessThanOrEqual(h.save.ledger.count, limits.ledgerMax)
        XCTAssertLessThanOrEqual(h.save.processedActionIDs.count, limits.processedActionsMax)
        XCTAssertLessThanOrEqual(h.save.journal.count, limits.journalMax)
        XCTAssertLessThanOrEqual(h.pet.careEvents.count, 40)
        XCTAssertLessThan(try SaveCodec.encode(h.save).count, 600_000, "la partida no crece sin límite")
    }

    func testArchivingTwiceInTheSameSecondKeepsBoth() throws {
        let dir = tempDirectory()
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = SaveFileStore(directory: dir)
        let h = try Harness()
        for _ in 0..<3 {
            try store.write(h.save)
            try store.archiveAll()
        }
        let archives = try FileManager.default.contentsOfDirectory(atPath: dir.path).filter { $0.hasPrefix("archivo-") }
        XCTAssertEqual(archives.count, 3)
    }

    func testArchiveKeepsOldFiles() throws {
        let dir = tempDirectory()
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = SaveFileStore(directory: dir)
        let h = try Harness()
        try store.write(h.save)
        try store.archiveAll()
        XCTAssertFalse(store.hasAnyFile)
        let archives = try FileManager.default.contentsOfDirectory(atPath: dir.path).filter { $0.hasPrefix("archivo-") }
        XCTAssertEqual(archives.count, 1, "reiniciar aparta la partida, no la destruye sin copia")
    }
}
