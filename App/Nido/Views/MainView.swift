import SwiftUI
import GameCore

/// Mantiene viva la escena 3D mientras dura la pantalla principal.
@MainActor
final class StageModel: ObservableObject {
    let stage = Stage3D()
    @Published var place: StagePlace = .home
    @Published var showsStatistics = false
}

enum MainSheet: String, Identifiable {
    case needs, food, journal, settings, game, gallery
    var id: String { rawValue }
}

struct MainView: View {
    @EnvironmentObject private var store: GameStore
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var model = StageModel()
    @State private var sheet: MainSheet?

    private var pet: Pet? { store.save.pet }
    private var isEgg: Bool { pet.map { !$0.hasHatched } ?? false }

    var body: some View {
        ZStack {
            Stage3DView(stage: model.stage, isActive: scenePhase == .active && sheet != .game && sheet != .gallery,
                        showsStatistics: model.showsStatistics, accessibilityText: sceneDescription,
                        onTap: handle(tap:), onStroke: { store.send(.caress, quietFailure: true) })
                .ignoresSafeArea()

            VStack(spacing: 0) {
                TopBar(sheet: $sheet)
                if model.stage.assetsMissing {
                    Text(L("scene.missing")).font(Theme.caption).foregroundStyle(Theme.ink).padding(10).card(padding: 6)
                }
                Spacer(minLength: 0)
                if isEgg { EggCard() } else { ActionBar(model: model, sheet: $sheet) }
            }

            if let toast = store.toast {
                VStack { ToastView(text: toast.text).padding(.top, 96); Spacer() }
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .allowsHitTesting(false)
            }

            if let moment = store.currentMoment {
                MomentCard(moment: moment)
            } else if let report = store.save.awayReport, !report.items.isEmpty {
                AwayCard(report: report)
            }
        }
        .animation(.easeOut(duration: 0.25), value: store.toast)
        .onAppear { syncStage(immediate: true) }
        .onChange(of: store.save.pet) { _, _ in syncStage(immediate: false) }
        .onChange(of: store.snapshot) { _, _ in syncStage(immediate: false) }
        .onChange(of: store.save.home.lampOn) { _, _ in syncLighting() }
        .onChange(of: store.save.gameID) { _, _ in syncStage(immediate: true) }
        .onChange(of: model.place) { _, place in
            model.stage.setPlace(place)
            syncLighting()
        }
        .onReceive(store.events) { model.stage.handle($0) }
        .sheet(item: $sheet) { item in
            switch item {
            case .needs: NeedsSheet()
            case .food: FoodSheet()
            case .journal: JournalSheet()
            case .settings: SettingsSheet(model: model, sheet: $sheet)
            case .game: RainGameView()
            case .gallery: GalleryView()
            }
        }
    }

    private var sceneDescription: String {
        guard let pet else { return "" }
        if isEgg { return L("scene.egg") }
        let mood = store.snapshot.map { Texts.mood($0.mood, name: pet.name) } ?? ""
        return L("scene.pet", pet.name, Texts.formName(pet.formID), mood)
    }

    private func syncLighting() {
        let phase = store.snapshot?.phase ?? store.engine.dayPhase(at: store.now, timeZone: store.timeZone)
        model.stage.setLighting(phase: phase, lampOn: store.save.home.lampOn)
    }

    private func syncStage(immediate: Bool) {
        model.stage.sync(pet: store.save.pet, snapshot: store.snapshot, catalog: store.engine.catalog, immediate: immediate)
        syncLighting()
    }

    private func handle(tap: StageTap) {
        guard let pet else { return }
        if isEgg {
            if tap == .bed { store.send(.warmEgg) }
            return
        }
        switch tap {
        case .pet: store.send(.caress, quietFailure: true)
        case .bed: store.send(pet.sleep.isAsleep ? .wake : .startSleep)
        case .food: sheet = .food
        case .water: store.send(.giveWater)
        case .toy:
            if let toy = store.engine.catalog.toys.first(where: { $0.basic }) { store.send(.playWithToy(toyID: toy.id)) }
        case .floor: break
        }
    }
}

/// Cabecera: nombre, forma, nivel, semillas y accesos a paneles.
struct TopBar: View {
    @EnvironmentObject private var store: GameStore
    @Binding var sheet: MainSheet?

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            if let pet = store.save.pet {
                VStack(alignment: .leading, spacing: 2) {
                    Text(pet.name).font(Theme.headline).foregroundStyle(Theme.ink).lineLimit(1)
                    if pet.hasHatched {
                        Text("\(Texts.formName(pet.formID)) · \(Texts.stage(pet.stage))")
                            .font(Theme.small).foregroundStyle(Theme.wood).lineLimit(1)
                        if let snapshot = store.snapshot {
                            Text(Texts.mood(snapshot.mood, name: pet.name)).font(Theme.caption)
                                .foregroundStyle(snapshot.mood.isNegative ? Theme.coral : Theme.moss).lineLimit(1)
                                .accessibilityIdentifier("hud.mood")
                        }
                    } else {
                        Text(Texts.lineage(pet.lineage)).font(Theme.small).foregroundStyle(Theme.wood)
                    }
                }
                .accessibilityElement(children: .combine)
            }
            Spacer(minLength: 4)
            if let snapshot = store.snapshot {
                Button { sheet = .needs } label: {
                    HStack(spacing: 6) {
                        RingGauge(value: snapshot.levelProgress, color: Theme.moss, symbol: "star.fill", size: 34)
                        Text("\(snapshot.level)").font(Theme.headline).foregroundStyle(Theme.ink)
                    }
                }
                .accessibilityLabel(L("hud.level", String(snapshot.level)))
                .accessibilityIdentifier("hud.needs")
            }
            HStack(spacing: 4) {
                Image(systemName: "leaf.circle.fill").foregroundStyle(Theme.gold)
                Text("\(store.save.wallet.seeds)").font(Theme.headline).foregroundStyle(Theme.ink)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(L("hud.seeds", String(store.save.wallet.seeds)))
            Button { sheet = .journal } label: { Image(systemName: "book.fill") }
                .accessibilityLabel(L("journal.title"))
            Button { sheet = .settings } label: { Image(systemName: "gearshape.fill") }
                .accessibilityLabel(L("settings.title"))
                .accessibilityIdentifier("hud.settings")
        }
        .font(.system(size: 19, weight: .semibold))
        .foregroundStyle(Theme.wood)
        .card(padding: 10)
        .padding(.horizontal, 12)
        .padding(.top, 4)
    }
}

/// Incubación: progreso, tiempo restante y calor.
struct EggCard: View {
    @EnvironmentObject private var store: GameStore

    var body: some View {
        if let pet = store.save.pet, let egg = pet.egg {
            let progress = store.engine.eggProgress(pet, at: store.now)
            VStack(spacing: 10) {
                Text(L("egg.title")).font(Theme.headline).foregroundStyle(Theme.ink)
                ProgressView(value: progress).tint(Theme.moss)
                Text(L("egg.remaining", Texts.duration(egg.hatchDueAt.timeIntervalSince(store.now))))
                    .font(Theme.small).foregroundStyle(Theme.wood)
                Button(L("egg.warm")) { store.send(.warmEgg) }
                    .buttonStyle(PillButtonStyle(color: Theme.coral))
                    .accessibilityIdentifier("egg.warm")
            }
            .card()
            .padding(.horizontal, 16)
            .padding(.bottom, 12)
        }
    }
}

struct ActionButton: View {
    let symbol: String
    let label: String
    var color: Color = Theme.moss
    var badge: Bool = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 4) {
                ZStack(alignment: .topTrailing) {
                    Image(systemName: symbol)
                        .font(.system(size: 21, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 52, height: 52)
                        .background(Circle().fill(color))
                        .overlay(Circle().stroke(Color.white.opacity(0.4), lineWidth: 1))
                    if badge { Circle().fill(Theme.coral).frame(width: 13, height: 13).overlay(Circle().stroke(.white, lineWidth: 2)) }
                }
                Text(label).font(Theme.caption).foregroundStyle(Theme.ink).lineLimit(1).minimumScaleFactor(0.7)
            }
            .frame(width: 66)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// Acciones de cuidado. Cada botón envía un comando al motor; la escena solo lo representa.
struct ActionBar: View {
    @EnvironmentObject private var store: GameStore
    @ObservedObject var model: StageModel
    @Binding var sheet: MainSheet?

    var body: some View {
        let pet = store.save.pet
        let snapshot = store.snapshot
        let asleep = pet?.sleep.isAsleep ?? false
        let wish = snapshot?.suggestion
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ActionButton(symbol: "fork.knife", label: L("action.feed"), badge: wish == .feed) { sheet = .food }
                    .accessibilityIdentifier("action.feed")
                ActionButton(symbol: "drop.fill", label: L("action.water"), color: Theme.water, badge: wish == .water) {
                    store.send(.giveWater)
                }
                .accessibilityIdentifier("action.water")
                ActionButton(symbol: "heart.fill", label: L("action.caress"), color: Theme.coral, badge: wish == .caress) {
                    store.send(.caress)
                }
                .accessibilityIdentifier("action.caress")
                ActionButton(symbol: "tennisball.fill", label: L("action.play"), color: Theme.gold, badge: wish == .play) {
                    if let toy = store.engine.catalog.toys.first(where: { $0.basic }) { store.send(.playWithToy(toyID: toy.id)) }
                }
                ActionButton(symbol: "bathtub.fill", label: L("action.bath"), color: Theme.water, badge: wish == .bath) {
                    store.send(.bath(quality: 1))
                }
                ActionButton(symbol: "toilet.fill", label: L("action.toilet"), color: Theme.sage, badge: wish == .toilet) {
                    store.send(.useToilet)
                }
                ActionButton(symbol: asleep ? "sun.max.fill" : "moon.zzz.fill", label: L(asleep ? "action.wake" : "action.sleep"),
                             color: Theme.night, badge: wish == .sleep || wish == .rest) {
                    store.send(asleep ? .wake : .startSleep)
                }
                .accessibilityIdentifier("action.sleep")
                ActionButton(symbol: store.save.home.lampOn ? "lightbulb.fill" : "lightbulb", label: L("action.lamp"),
                             color: Theme.terracotta) {
                    store.send(.setLamp(on: !store.save.home.lampOn))
                }
                if let pet, (snapshot?.roomDirt ?? 0) > 5 {
                    ActionButton(symbol: "sparkles", label: L("action.clean"), color: Theme.sage, badge: wish == .clean) {
                        store.send(.cleanRoom(pet.room))
                    }
                }
                ActionButton(symbol: "gamecontroller.fill", label: L("action.game"), color: Theme.moss) { sheet = .game }
                    .accessibilityIdentifier("action.game")
                ActionButton(symbol: model.place == .home ? "tree.fill" : "house.fill",
                             label: L(model.place == .home ? "place.garden" : "place.home"), color: Theme.wood) {
                    model.place = model.place == .home ? .garden : .home
                }
                .accessibilityIdentifier("action.place")
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
        }
        .background(
            RoundedRectangle(cornerRadius: 26, style: .continuous).fill(Theme.paper.opacity(0.94))
                .shadow(color: Theme.ink.opacity(0.14), radius: 10, y: 3)
        )
        .padding(.horizontal, 10)
        .padding(.bottom, 8)
    }
}

/// Momento pendiente (nacimiento, evolución, nivel, vínculo). Se confirma una sola vez.
struct MomentCard: View {
    @EnvironmentObject private var store: GameStore
    let moment: PendingMoment

    private var text: String {
        let p = moment.params
        switch moment.kind {
        case "hatched": return L("moment.hatched", Texts.formName(p["form"]))
        case "evolved": return L("moment.evolved", Texts.formName(p["to"]))
        case "stageGrew": return L("moment.stageGrew", L("stage.\(p["stage"] ?? "")"))
        case "levelUp": return L("moment.levelUp", p["level"] ?? "")
        case "bondTier": return L("moment.bondTier", L("bond.\(p["tier"] ?? "")"))
        default: return moment.kind
        }
    }

    var body: some View {
        VStack {
            Spacer()
            VStack(spacing: 12) {
                Image(systemName: "sparkles").font(.system(size: 26, weight: .bold)).foregroundStyle(Theme.gold)
                Text(text).font(Theme.headline).foregroundStyle(Theme.ink).multilineTextAlignment(.center)
                Button(L("common.ok")) { store.acknowledge(moment) }
                    .buttonStyle(PillButtonStyle())
                    .accessibilityIdentifier("moment.ok")
            }
            .card(padding: 18)
            .padding(.horizontal, 28)
            .padding(.bottom, 130)
        }
        .transition(.opacity)
    }
}

/// Resumen de lo ocurrido mientras la app estuvo cerrada.
struct AwayCard: View {
    @EnvironmentObject private var store: GameStore
    let report: AwayReport

    var body: some View {
        let name = store.save.pet?.name ?? ""
        VStack {
            Spacer()
            VStack(alignment: .leading, spacing: 8) {
                Text(L("away.title", Texts.duration(report.to.timeIntervalSince(report.from))))
                    .font(Theme.headline).foregroundStyle(Theme.ink)
                ForEach(Array(report.items.suffix(6).enumerated()), id: \.offset) { _, item in
                    Text("· " + Texts.away(item, name: name)).font(Theme.callout).foregroundStyle(Theme.ink)
                }
                Button(L("common.ok")) { store.send(.dismissAwayReport, silent: true) }
                    .buttonStyle(PillButtonStyle())
                    .frame(maxWidth: .infinity)
                    .accessibilityIdentifier("away.ok")
            }
            .card(padding: 18)
            .padding(.horizontal, 22)
            .padding(.bottom, 130)
        }
    }
}
