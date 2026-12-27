#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

public enum SaveError: Error, Equatable, Sendable {
    case notFound
    case corrupted(String)
    case unsupportedVersion(Int)
    case tooLarge
    case writeFailed(String)
}

/// Formato de archivo: una línea de cabecera JSON (formato, versión, checksum, longitud) y, debajo, la partida en JSON.
/// Sirve igual para el guardado interno y para las copias exportadas.
public enum SaveCodec {
    public static let formatName = "nido-save"
    public static let maxBytes = 20 * 1024 * 1024

    struct Header: Codable {
        var format: String
        var schemaVersion: Int
        var checksum: String
        var length: Int
    }

    static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .secondsSince1970
        encoder.outputFormatting = [.sortedKeys]
        return encoder
    }

    static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .secondsSince1970
        return decoder
    }

    public static func encode(_ save: GameSave) throws -> Data {
        let payload = try encoder().encode(save)
        let header = Header(format: formatName, schemaVersion: save.schemaVersion,
                            checksum: String(StableHash.fnv1a(Array(payload)), radix: 16), length: payload.count)
        var data = try JSONEncoder().encode(header)
        data.append(0x0A)
        data.append(payload)
        return data
    }

    /// Valida formato, tamaño, checksum, versión y coherencia interna antes de aceptar una partida.
    public static func decode(_ data: Data) throws -> GameSave {
        guard data.count <= maxBytes else { throw SaveError.tooLarge }
        guard let newline = data.firstIndex(of: 0x0A) else { throw SaveError.corrupted("sin cabecera") }
        let headerData = data[data.startIndex..<newline]
        let payload = data[data.index(after: newline)...]
        guard let header = try? JSONDecoder().decode(Header.self, from: headerData), header.format == formatName else {
            throw SaveError.corrupted("cabecera inválida")
        }
        guard header.length == payload.count,
              header.checksum == String(StableHash.fnv1a(Array(payload)), radix: 16) else {
            throw SaveError.corrupted("checksum incorrecto")
        }
        guard header.schemaVersion <= GameSave.currentSchemaVersion, header.schemaVersion >= 1 else {
            throw SaveError.unsupportedVersion(header.schemaVersion)
        }
        let migrated = try SaveMigrator.migrate(Data(payload), from: header.schemaVersion)
        guard let save = try? decoder().decode(GameSave.self, from: migrated) else {
            throw SaveError.corrupted("contenido ilegible")
        }
        let problems = SaveValidator.problems(in: save)
        guard problems.isEmpty else { throw SaveError.corrupted(problems.joined(separator: "; ")) }
        return save
    }
}

/// Migraciones versionadas del JSON de la partida. Cada paso transforma la versión N en N+1.
public enum SaveMigrator {
    #if !os(WASI)
    typealias Step = (inout [String: Any]) -> Void
    static let steps: [Int: Step] = [:]
    #endif

    public static func migrate(_ payload: Data, from version: Int) throws -> Data {
        guard version < GameSave.currentSchemaVersion else { return payload }
        #if os(WASI)
        // Aún no existe ninguna migración. Cuando exista, deberá escribirse también para la web,
        // que no dispone de JSONSerialization.
        throw SaveError.unsupportedVersion(version)
        #else
        guard var object = (try? JSONSerialization.jsonObject(with: payload)) as? [String: Any] else {
            throw SaveError.corrupted("JSON inválido")
        }
        var current = version
        while current < GameSave.currentSchemaVersion {
            guard let step = steps[current] else { throw SaveError.unsupportedVersion(current) }
            step(&object)
            current += 1
            object["schemaVersion"] = current
        }
        return try JSONSerialization.data(withJSONObject: object)
        #endif
    }
}

public enum SaveValidator {
    /// Comprueba rangos y coherencia. Una partida importada nunca ejecuta código: solo son datos validados.
    public static func problems(in save: GameSave) -> [String] {
        var problems: [String] = []
        if save.schemaVersion != GameSave.currentSchemaVersion { problems.append("versión de esquema inesperada") }
        if save.wallet.seeds < 0 || save.wallet.seeds > 100_000_000 { problems.append("saldo fuera de rango") }
        if save.inventory.values.contains(where: { $0 < 0 || $0 > 100_000 }) { problems.append("inventario fuera de rango") }
        if save.revision < 0 { problems.append("revisión negativa") }
        if !GameEngine.isValidSchedule(bedtime: save.settings.bedtimeMinutes, wake: save.settings.wakeMinutes) {
            problems.append("horario de sueño inválido")
        }
        #if !os(WASI)
        if TimeZone(identifier: save.timeZoneID) == nil { problems.append("zona horaria desconocida") }
        #endif
        let dates = [save.createdAt, save.lastSimulatedAt, save.maxObservedTime, save.lastInteractionAt]
        if dates.contains(where: { !$0.timeIntervalSince1970.isFinite }) { problems.append("fechas no finitas") }
        if let pet = save.pet {
            if !pet.needs.isValid { problems.append("necesidades fuera de rango") }
            if NameRules.normalize(pet.name) != pet.name { problems.append("nombre inválido") }
            if !pet.genome.isValid { problems.append("genotipo inválido") }
            if pet.totalXP < 0 { problems.append("XP negativa") }
            if !pet.bondXP.isFinite || pet.bondXP < 0 { problems.append("vínculo inválido") }
            if !pet.developmentSeconds.isFinite || pet.developmentSeconds < 0 { problems.append("desarrollo inválido") }
            if pet.stage == .egg && pet.egg == nil { problems.append("huevo sin estado de incubación") }
            if pet.stage != .egg && pet.formID == nil { problems.append("criatura sin forma") }
            if pet.traits.values.values.contains(where: { !$0.isFinite || $0 < 0 || $0 > 100 }) {
                problems.append("rasgos fuera de rango")
            }
        }
        return problems
    }

    /// Comprueba además que las referencias a contenido existen en el catálogo.
    public static func problems(in save: GameSave, catalog: Catalog) -> [String] {
        var problems = problems(in: save)
        if let formID = save.pet?.formID, catalog.form(formID) == nil { problems.append("forma desconocida: \(formID)") }
        for itemID in save.inventory.keys where catalog.price(of: itemID) == nil {
            problems.append("objeto desconocido: \(itemID)")
        }
        return problems
    }
}

public struct LoadResult: Sendable {
    public var save: GameSave
    /// `nil` si se cargó el archivo principal; en otro caso, nombre de la copia usada.
    public var recoveredFrom: String?
}

/// Guardado en disco: escritura atómica, validación antes de sustituir y copias rotatorias.
/// Nunca se sobrescribe la única copia válida ni se reinicia la partida en silencio.
/// Dónde se guarda la partida. La app nativa usa archivos; la web, un almacén en memoria que el navegador conserva.
public protocol SaveStoring: AnyObject {
    func write(_ save: GameSave) throws
    func load() throws -> LoadResult
    func archiveAll() throws
    var hasAnyFile: Bool { get }
}

/// Nombres de la partida principal y de sus copias, comunes a todos los almacenes.
public enum SaveSlots {
    public static let main = "partida.nido"
    public static let backups = ["partida.copia1.nido", "partida.copia2.nido"]
}

#if !os(WASI)
public final class SaveFileStore: SaveStoring, @unchecked Sendable {
    public let directory: URL
    private let lock = GameLock()
    private let fileManager = FileManager.default
    public static let mainName = SaveSlots.main
    public static let backupNames = SaveSlots.backups

    public init(directory: URL) {
        self.directory = directory
    }

    private var mainURL: URL { directory.appendingPathComponent(SaveFileStore.mainName) }
    private func backupURL(_ index: Int) -> URL { directory.appendingPathComponent(SaveFileStore.backupNames[index]) }

    public var hasAnyFile: Bool {
        ([SaveFileStore.mainName] + SaveFileStore.backupNames).contains {
            fileManager.fileExists(atPath: directory.appendingPathComponent($0).path)
        }
    }

    public func write(_ save: GameSave) throws {
        lock.lock(); defer { lock.unlock() }
        do {
            try fileManager.createDirectory(at: directory, withIntermediateDirectories: true)
            let data = try SaveCodec.encode(save)
            // Se valida lo que se va a escribir antes de tocar el archivo actual.
            _ = try SaveCodec.decode(data)
            // Rotación: principal → copia1 → copia2. Solo si el principal actual es válido.
            if let current = try? Data(contentsOf: mainURL), (try? SaveCodec.decode(current)) != nil {
                if fileManager.fileExists(atPath: backupURL(0).path) {
                    try? fileManager.removeItem(at: backupURL(1))
                    try? fileManager.moveItem(at: backupURL(0), to: backupURL(1))
                }
                try? fileManager.copyItem(at: mainURL, to: backupURL(0))
            }
            // Escritura atómica: se escribe en un temporal y se renombra sobre el principal.
            try data.write(to: mainURL, options: .atomic)
        } catch let error as SaveError {
            throw error
        } catch {
            throw SaveError.writeFailed(String(describing: error))
        }
    }

    /// Carga el archivo principal; si está dañado, intenta las copias. Lanza `.corrupted` si no hay ninguna válida.
    public func load() throws -> LoadResult {
        lock.lock(); defer { lock.unlock() }
        let candidates: [(URL, String?)] = [(mainURL, nil), (backupURL(0), SaveFileStore.backupNames[0]),
                                            (backupURL(1), SaveFileStore.backupNames[1])]
        var sawFile = false
        var lastProblem = "sin datos"
        for (url, label) in candidates {
            guard let data = try? Data(contentsOf: url) else { continue }
            sawFile = true
            do {
                return LoadResult(save: try SaveCodec.decode(data), recoveredFrom: label)
            } catch let error as SaveError {
                lastProblem = String(describing: error)
            } catch {
                lastProblem = String(describing: error)
            }
        }
        if !sawFile { throw SaveError.notFound }
        throw SaveError.corrupted(lastProblem)
    }

    /// Aparta los archivos actuales (no los borra) para poder empezar de cero tras confirmarlo el usuario.
    public func archiveAll() throws {
        lock.lock(); defer { lock.unlock() }
        let stamp = Int(Date().timeIntervalSince1970)
        // Dos archivados en el mismo segundo no pueden compartir carpeta: el segundo chocaría con el primero.
        var archive = directory.appendingPathComponent("archivo-\(stamp)")
        var copy = 2
        while fileManager.fileExists(atPath: archive.path) {
            archive = directory.appendingPathComponent("archivo-\(stamp)-\(copy)")
            copy += 1
        }
        try fileManager.createDirectory(at: archive, withIntermediateDirectories: true)
        for name in [SaveFileStore.mainName] + SaveFileStore.backupNames {
            let url = directory.appendingPathComponent(name)
            if fileManager.fileExists(atPath: url.path) {
                try fileManager.moveItem(at: url, to: archive.appendingPathComponent(name))
            }
        }
    }
}
#endif

/// Almacén en memoria con la misma rotación de copias que los archivos. El anfitrión (el navegador)
/// lee `slots` tras cada cambio de `revision` y lo conserva; al arrancar, se lo devuelve.
public final class SaveMemoryStore: SaveStoring, @unchecked Sendable {
    private let lock = GameLock()
    public private(set) var slots: [String: Data]
    /// Sube con cada escritura o archivado.
    public private(set) var revision = 0

    public init(slots: [String: Data] = [:]) {
        self.slots = slots
    }

    public var hasAnyFile: Bool {
        lock.lock(); defer { lock.unlock() }
        return ([SaveSlots.main] + SaveSlots.backups).contains { slots[$0] != nil }
    }

    public func write(_ save: GameSave) throws {
        lock.lock(); defer { lock.unlock() }
        let data = try SaveCodec.encode(save)
        _ = try SaveCodec.decode(data)
        if let current = slots[SaveSlots.main], (try? SaveCodec.decode(current)) != nil {
            if let first = slots[SaveSlots.backups[0]] { slots[SaveSlots.backups[1]] = first }
            slots[SaveSlots.backups[0]] = current
        }
        slots[SaveSlots.main] = data
        revision += 1
    }

    public func load() throws -> LoadResult {
        lock.lock(); defer { lock.unlock() }
        var sawFile = false
        var lastProblem = "sin datos", empty: LoadResult?
        for (name, label) in [(SaveSlots.main, nil), (SaveSlots.backups[0], SaveSlots.backups[0]),
                              (SaveSlots.backups[1], SaveSlots.backups[1])] as [(String, String?)] {
            guard let data = slots[name] else { continue }
            sawFile = true
            do {
                let found = LoadResult(save: try SaveCodec.decode(data), recoveredFrom: label)
                // Empezar de nuevo aparta también las copias: una copia con criatura junto a una principal vacía es una pérdida, no una decisión.
                if found.save.pet != nil { return found }
                empty = empty ?? found
            } catch {
                lastProblem = String(describing: error)
            }
        }
        if let empty { return empty }
        if !sawFile { throw SaveError.notFound }
        throw SaveError.corrupted(lastProblem)
    }

    /// Aparta la partida actual bajo el prefijo `archivo.`; solo se conserva el último archivado.
    public func archiveAll() throws {
        lock.lock(); defer { lock.unlock() }
        for name in [SaveSlots.main] + SaveSlots.backups {
            slots["archivo." + name] = slots[name]
            slots[name] = nil
        }
        revision += 1
    }
}
