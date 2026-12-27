// Example integration in App/Nido, not an app-target change.
import Foundation
import GameCore
import NidoDialogue

@MainActor
final class OnboardingCoordinator {
    private(set) var narrative: NarrativeOnboarding
    let world: NarrativeWorld
    let stateURL: URL

    init(stateURL: URL) throws {
        self.stateURL = stateURL
        world = try NarrativeWorld()
        if FileManager.default.fileExists(atPath: stateURL.path) {
            narrative = try JSONDecoder().decode(NarrativeOnboarding.self, from: Data(contentsOf: stateURL))
        } else {
            narrative = NarrativeOnboarding()
        }
    }

    // Write first, then publish the new UI state. Never lose the choice during interrupted creation.
    func transition(_ action: OnboardingAction) throws -> Bool {
        var next = narrative
        guard next.apply(action, world: world) else { return false }
        try FileManager.default.createDirectory(at: stateURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(next).write(to: stateURL, options: [.atomic])
        narrative = next
        return true
    }

    // Invoke only after the player accepts review. The game engine remains authoritative.
    func createEgg(session: GameSession, pronouns: String, careMode: CareMode, bedtimeMinutes: Int, wakeMinutes: Int) throws -> Result<[GameEvent], GameError> {
        guard narrative.step == .creationPending,
              let id = narrative.lineageID, let lineage = Lineage(rawValue: id),
              session.save.pet == nil else { return .failure(.invalidValue) }
        let result = session.perform(.createEgg(lineage: lineage, name: narrative.petName, pronouns: pronouns,
            caretakerName: narrative.caretakerName, careMode: careMode, bedtimeMinutes: bedtimeMinutes, wakeMinutes: wakeMinutes))
        switch result {
        case .success(let events):
            if let pet = session.save.pet, events.contains(.eggCreated) {
                if session.lastSaveError != nil { return result } // Keep pending; retry actual persistence before completing.
                _ = try transition(.eggCreated(petID: pet.id.uuidString))
            }
        case .failure:
            _ = try transition(.cancelCreation)
        }
        return result
    }

    // Do not guess if the app crashed mid-creation. A matching pet in THIS save slot is required.
    func recoverPendingCreation(session: GameSession) throws -> Bool {
        guard narrative.step == .creationPending, session.lastSaveError == nil, let pet = session.save.pet,
              pet.name == narrative.petName, pet.lineage.rawValue == narrative.lineageID else { return false }
        if case .corrupted = session.state { return false }
        return try transition(.eggCreated(petID: pet.id.uuidString))
    }

    // The renderer must actually activate the biome. Until then, pass nil to DialogueContext.activeBiomeID.
    func selectedBiome(session: GameSession) -> NarrativeBiome? {
        guard narrative.step == .complete, narrative.petID == session.save.pet?.id.uuidString else { return nil }
        return world.biome(narrative.biomeID)
    }
}
