#if os(WASI)
import FoundationEssentials
#else
import Foundation
#endif

public struct NarrativePage: Codable, Equatable {
    public let title, speaker, text: String
}
public struct NarrativeLineage: Codable, Equatable, Identifiable {
    public let id, name, description: String
}
public struct NarrativeBiome: Codable, Equatable, Identifiable {
    public let id, name, tagline, description, climate, ambience: String
    public let features, childDialogue, matureDialogue: [String]
    public let chapters: [String:String]
}
public struct NarrativeWorld: Codable {
    public let version: Int
    public let worldName: String
    public let intro: [NarrativePage]
    public let lineages: [NarrativeLineage]
    public let creation: [String]
    public let biomes: [NarrativeBiome]
    #if !os(WASI)
    public init() throws {
        guard let url = Bundle.module.url(forResource: "worlds.es", withExtension: "json") else { throw DialogueLoadError.missingCatalog }
        try self.init(data: Data(contentsOf: url))
    }
    #endif

    /// Integración web: el navegador descarga el JSON y lo entrega ya leído.
    public init(data: Data) throws {
        let world = try JSONDecoder().decode(NarrativeWorld.self, from: data)
        guard world.version == 1, !world.intro.isEmpty, !world.biomes.isEmpty,
              Set(world.biomes.map(\.id)).count == world.biomes.count else { throw DialogueLoadError.invalidCatalog }
        self = world
    }
    public func biome(_ id: String?) -> NarrativeBiome? {
        biomes.first { $0.id == id }
    }
}

public enum OnboardingStep: String, Codable {
    case prologue, chooseBiome, chooseLineage, names, review, creationPending, complete
}
public enum OnboardingAction {
    case next, back, selectBiome(String), selectLineage(String), names(pet: String, caretaker: String), confirm, cancelCreation
    case eggCreated(petID: String)
}
public struct NarrativeOnboarding: Codable, Equatable {
    public var step: OnboardingStep = .prologue
    public var page = 0
    public var biomeID: String?
    public var lineageID: String?
    public var petName = ""
    public var caretakerName = ""
    public var petID: String?
    public init() {}

    // Validation is separate from the actual GameCore createEgg command.
    // The creationPending state must be saved before calling that command.
    public mutating func apply(_ action: OnboardingAction, world: NarrativeWorld) -> Bool {
        switch (step, action) {
        case (.prologue,.next):
            if page + 1 < world.intro.count { page += 1 } else { step = .chooseBiome }
        case (.chooseBiome,.selectBiome(let id)):
            guard world.biome(id) != nil else { return false }
            biomeID = id; step = .chooseLineage
        case (.chooseLineage,.selectLineage(let id)):
            guard world.lineages.contains(where: { $0.id == id }) else { return false }
            lineageID = id; step = .names
        case (.names,.names(let pet, let caretaker)):
            let p = pet.trimmingCharacters(in: .whitespacesAndNewlines)
            let c = caretaker.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !p.isEmpty, p.count <= 30, c.count <= 40,
                  !p.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }),
                  !c.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }) else { return false }
            petName = p; caretakerName = c; step = .review
        case (.review,.confirm):
            guard world.biome(biomeID) != nil, world.lineages.contains(where: { $0.id == lineageID }), !petName.isEmpty else { return false }
            step = .creationPending
        case (.creationPending,.eggCreated(let id)):
            guard !id.isEmpty, world.biome(biomeID) != nil else { return false }
            petID = id; step = .complete
        case (.creationPending,.cancelCreation): step = .review
        case (.prologue,.back) where page > 0: page -= 1
        case (.chooseBiome,.back): step = .prologue; page = world.intro.count - 1
        case (.chooseLineage,.back): step = .chooseBiome
        case (.names,.back): step = .chooseLineage
        case (.review,.back): step = .names
        default: return false
        }
        return true
    }
}
