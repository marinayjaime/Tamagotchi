import SwiftUI
import GameCore

struct RootView: View {
    @EnvironmentObject private var store: GameStore
    @Environment(\.scenePhase) private var scenePhase
    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        Group {
            if case let .corrupted(reason) = store.sessionState {
                RecoveryView(reason: reason)
            } else if store.save.pet == nil {
                OnboardingView()
            } else {
                MainView()
            }
        }
        .onReceive(timer) { _ in
            if scenePhase == .active { store.tick() }
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .active: store.enterForeground()
            case .background: store.enterBackground()
            default: break
            }
        }
        .onAppear { store.sound.start() }
    }
}

/// La partida guardada no se puede leer y no hay copias válidas.
struct RecoveryView: View {
    @EnvironmentObject private var store: GameStore
    let reason: String
    @State private var confirming = false

    var body: some View {
        VStack(spacing: 18) {
            Image(systemName: "exclamationmark.triangle.fill").font(.system(size: 44)).foregroundStyle(Theme.coral)
            Text(L("recovery.title")).font(Theme.title(24)).foregroundStyle(Theme.ink)
            Text(L("recovery.body")).font(Theme.body).foregroundStyle(Theme.ink).multilineTextAlignment(.center)
            Text(reason).font(Theme.small).foregroundStyle(Theme.wood)
            Button(L("recovery.startOver")) { confirming = true }
                .buttonStyle(PillButtonStyle(color: Theme.coral))
        }
        .padding(28)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.cream.ignoresSafeArea())
        .confirmationDialog(L("settings.reset.confirm"), isPresented: $confirming, titleVisibility: .visible) {
            Button(L("settings.reset"), role: .destructive) { store.startOver() }
            Button(L("common.cancel"), role: .cancel) {}
        }
    }
}

/// Alta de la partida: nombre, linaje y modo de cuidado.
struct OnboardingView: View {
    @EnvironmentObject private var store: GameStore
    @State private var name = ""
    @State private var lineage: Lineage = .brumal
    @State private var mode: CareMode = .serene

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("NIDO").font(Theme.title(40)).foregroundStyle(Theme.moss)
                    .frame(maxWidth: .infinity, alignment: .center).padding(.top, 30)

                VStack(alignment: .leading, spacing: 8) {
                    Text(L("onboarding.name")).font(Theme.headline).foregroundStyle(Theme.ink)
                    TextField(L("onboarding.name.placeholder"), text: $name)
                        .font(Theme.body)
                        .textInputAutocapitalization(.words)
                        .autocorrectionDisabled()
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: 14).fill(Theme.paper))
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.wood.opacity(0.25)))
                        .accessibilityIdentifier("onboarding.name")
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text(L("onboarding.lineage")).font(Theme.headline).foregroundStyle(Theme.ink)
                    Picker(L("onboarding.lineage"), selection: $lineage) {
                        ForEach(Lineage.allCases, id: \.self) { Text(Texts.lineage($0)).tag($0) }
                    }
                    .pickerStyle(.segmented)
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text(L("onboarding.mode")).font(Theme.headline).foregroundStyle(Theme.ink)
                    Picker(L("onboarding.mode"), selection: $mode) {
                        ForEach(CareMode.allCases, id: \.self) { Text(Texts.careMode($0)).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    Text(L("mode.\(mode.rawValue).detail")).font(Theme.small).foregroundStyle(Theme.wood)
                }

                Button(L("onboarding.start")) {
                    let settings = store.save.settings
                    store.send(.createEgg(lineage: lineage, name: name, pronouns: "", caretakerName: "", careMode: mode,
                                          bedtimeMinutes: settings.bedtimeMinutes, wakeMinutes: settings.wakeMinutes))
                }
                .buttonStyle(PillButtonStyle())
                .frame(maxWidth: .infinity)
                .accessibilityIdentifier("onboarding.start")
            }
            .padding(24)
        }
        .background(Theme.cream.ignoresSafeArea())
    }
}
