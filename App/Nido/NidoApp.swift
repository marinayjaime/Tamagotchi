import SwiftUI
import GameCore

/// Crea la partida una sola vez. En las pruebas de interfaz usa una carpeta temporal propia.
@MainActor
final class StoreHolder: ObservableObject {
    let store: GameStore?

    init() {
        let arguments = ProcessInfo.processInfo.arguments
        var directory: URL?
        var clock: GameClock?
        if arguments.contains("-nido-ui-test") {
            directory = FileManager.default.temporaryDirectory.appendingPathComponent("nido-ui-\(UUID().uuidString)", isDirectory: true)
            clock = OffsetClock(offset: 0)
        }
        let created = try? GameStore(directory: directory, clock: clock)
        store = created
        #if DEBUG
        if let created, arguments.contains("-nido-demo"), created.save.pet == nil {
            // Partida de demostración para capturas: criatura recién nacida.
            created.send(.createEgg(lineage: .brumal, name: "Miga", pronouns: "", caretakerName: "",
                                    careMode: .serene, bedtimeMinutes: 22 * 60, wakeMinutes: 7 * 60 + 30), silent: true)
            created.timeTravel(400)
            for moment in created.save.pendingMoments { created.send(.acknowledgeMoment(moment.id), silent: true) }
            created.send(.dismissAwayReport, silent: true, quietFailure: true)
            if created.save.pet?.sleep.isAsleep == true { created.send(.wake, silent: true) }
            created.send(.debugSetNeed(.satiety, 45), silent: true)
            created.send(.debugSetNeed(.energy, 80), silent: true)
        }
        #endif
    }
}

@main
struct NidoApp: App {
    @StateObject private var holder = StoreHolder()

    var body: some Scene {
        WindowGroup {
            if let store = holder.store {
                RootView()
                    .environmentObject(store)
                    .preferredColorScheme(.light)
            } else {
                Text(L("error.generic")).padding()
            }
        }
    }
}
