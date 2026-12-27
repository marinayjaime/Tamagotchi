import SwiftUI
import UniformTypeIdentifiers
import GameCore

struct SheetHeader: View {
    @Environment(\.dismiss) private var dismiss
    let title: String

    var body: some View {
        HStack {
            Text(title).font(Theme.title(22)).foregroundStyle(Theme.ink)
            Spacer()
            Button { dismiss() } label: { Image(systemName: "xmark.circle.fill").font(.system(size: 26)) }
                .foregroundStyle(Theme.wood.opacity(0.7))
                .accessibilityLabel(L("common.close"))
                .accessibilityIdentifier("sheet.close")
        }
        .padding(.horizontal, 20)
        .padding(.top, 18)
    }
}

/// Estado de las diez necesidades, nivel, vínculo y etapa.
struct NeedsSheet: View {
    @EnvironmentObject private var store: GameStore

    var body: some View {
        VStack(spacing: 0) {
            SheetHeader(title: L("needs.title"))
            ScrollView {
                VStack(spacing: 10) {
                    if let pet = store.save.pet, let snapshot = store.snapshot {
                        ForEach(NeedKind.allCases, id: \.self) { kind in
                            let band = snapshot.bands[kind] ?? .good
                            HStack(spacing: 12) {
                                Image(systemName: Theme.needSymbol(kind)).foregroundStyle(Theme.bandColor(band)).frame(width: 26)
                                VStack(alignment: .leading, spacing: 4) {
                                    HStack {
                                        Text(Texts.need(kind)).font(Theme.callout.weight(.semibold)).foregroundStyle(Theme.ink)
                                        Spacer()
                                        Text(Texts.band(band)).font(Theme.caption).foregroundStyle(Theme.bandColor(band))
                                    }
                                    ProgressView(value: min(1, max(0, pet.needs[kind] / 100))).tint(Theme.bandColor(band))
                                }
                            }
                            .accessibilityElement(children: .combine)
                        }
                        Divider().padding(.vertical, 4)
                        row(L("needs.level"), "\(snapshot.level)  ·  \(snapshot.xpIntoLevel)/\(snapshot.xpNeeded)")
                        row(L("needs.bond"), Texts.bondTier(snapshot.bondTier))
                        row(L("needs.stage"), Texts.stage(pet.stage))
                        if let next = snapshot.nextStage, let seconds = snapshot.secondsToNextStage {
                            row(L("needs.nextStage"), "\(Texts.stage(next)) · \(Texts.duration(seconds))")
                        }
                        row(L("needs.mode"), Texts.careMode(store.save.settings.careMode))
                    }
                }
                .padding(20)
            }
        }
        .background(Theme.cream.ignoresSafeArea())
    }

    private func row(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title).font(Theme.callout).foregroundStyle(Theme.wood)
            Spacer()
            Text(value).font(Theme.callout.weight(.semibold)).foregroundStyle(Theme.ink)
        }
    }
}

/// Despensa y mercado. Dar de comer y comprar pasan siempre por el motor.
struct FoodSheet: View {
    @EnvironmentObject private var store: GameStore
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(spacing: 0) {
            SheetHeader(title: L("food.title"))
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(store.engine.availableFoods(in: store.save), id: \.food.id) { item in
                        Button {
                            if case .success = store.send(.feed(foodID: item.food.id)) { dismiss() }
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(Texts.food(item.food.id)).font(Theme.callout.weight(.semibold)).foregroundStyle(Theme.ink)
                                    Text(L("food.category.\(item.food.category)")).font(Theme.small).foregroundStyle(Theme.wood)
                                }
                                Spacer()
                                Text(item.owned.map { "×\($0)" } ?? L("food.free")).font(Theme.caption).foregroundStyle(Theme.moss)
                            }
                            .card(padding: 12)
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("food.\(item.food.id)")
                    }

                    Text(L("food.market")).font(Theme.headline).foregroundStyle(Theme.ink).padding(.top, 12)
                    ForEach(store.engine.marketFoods(in: store.save)) { food in
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(Texts.food(food.id)).font(Theme.callout.weight(.semibold)).foregroundStyle(Theme.ink)
                                Text(L("food.owned", String(store.save.inventory[food.id] ?? 0)))
                                    .font(Theme.small).foregroundStyle(Theme.wood)
                            }
                            Spacer()
                            Button {
                                store.send(.buy(itemID: food.id, quantity: 1))
                            } label: {
                                Label("\(food.price)", systemImage: "leaf.circle.fill")
                            }
                            .buttonStyle(SoftButtonStyle())
                            .accessibilityLabel(L("food.buy", Texts.food(food.id), String(food.price)))
                        }
                        .card(padding: 12)
                    }
                }
                .padding(20)
            }
        }
        .background(Theme.cream.ignoresSafeArea())
    }
}

/// Diario: registro de hitos con fecha.
struct JournalSheet: View {
    @EnvironmentObject private var store: GameStore

    var body: some View {
        VStack(spacing: 0) {
            SheetHeader(title: L("journal.title"))
            if store.save.journal.isEmpty {
                Spacer()
                Text(L("journal.empty")).font(Theme.callout).foregroundStyle(Theme.wood)
                Spacer()
            } else {
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
                        ForEach(store.save.journal.reversed()) { entry in
                            HStack(alignment: .top, spacing: 10) {
                                Button {
                                    store.send(.setJournalFavorite(entryID: entry.id, favorite: !entry.isFavorite), silent: true)
                                } label: {
                                    Image(systemName: entry.isFavorite ? "star.fill" : "star").foregroundStyle(Theme.gold)
                                }
                                .accessibilityLabel(L("journal.favorite"))
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(Texts.journal(entry)).font(Theme.callout.weight(.semibold)).foregroundStyle(Theme.ink)
                                    Text(Texts.date(entry.at, timeZone: store.timeZone)).font(Theme.small).foregroundStyle(Theme.wood)
                                }
                                Spacer(minLength: 0)
                            }
                            .card(padding: 12)
                        }
                    }
                    .padding(20)
                }
            }
        }
        .background(Theme.cream.ignoresSafeArea())
    }
}

/// Archivo de copia de seguridad para exportar e importar.
struct BackupDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json, .data] }
    var data: Data

    init(data: Data) {
        self.data = data
    }

    init(configuration: ReadConfiguration) throws {
        data = configuration.file.regularFileContents ?? Data()
    }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

struct SettingsSheet: View {
    @EnvironmentObject private var store: GameStore
    @ObservedObject var model: StageModel
    @Binding var sheet: MainSheet?
    @State private var confirmingReset = false
    @State private var exporting = false
    @State private var importing = false
    @State private var backup = BackupDocument(data: Data())
    @State private var newName = ""

    private func update(_ change: (inout PlayerSettings) -> Void) {
        var settings = store.save.settings
        change(&settings)
        store.send(.updateSettings(settings), silent: true)
    }

    private func binding<T>(_ keyPath: WritableKeyPath<PlayerSettings, T>) -> Binding<T> {
        Binding(get: { store.save.settings[keyPath: keyPath] }, set: { value in update { $0[keyPath: keyPath] = value } })
    }

    var body: some View {
        VStack(spacing: 0) {
            SheetHeader(title: L("settings.title"))
            Form {
                Section(L("settings.game")) {
                    Picker(L("settings.language"), selection: binding(\.language)) {
                        Text("Español").tag("es")
                        Text("English").tag("en")
                    }
                    Picker(L("onboarding.mode"), selection: Binding(get: { store.save.settings.careMode },
                                                                      set: { store.send(.setCareMode($0)) })) {
                        ForEach(CareMode.allCases, id: \.self) { Text(Texts.careMode($0)).tag($0) }
                    }
                    Stepper(L("settings.bedtime", Texts.clock(store.save.settings.bedtimeMinutes)), onIncrement: {
                        schedule(bed: 30, wake: 0)
                    }, onDecrement: { schedule(bed: -30, wake: 0) })
                    Stepper(L("settings.wake", Texts.clock(store.save.settings.wakeMinutes)), onIncrement: {
                        schedule(bed: 0, wake: 30)
                    }, onDecrement: { schedule(bed: 0, wake: -30) })
                    Toggle(L("settings.pause"), isOn: Binding(get: { store.save.pause != nil },
                                                               set: { store.send($0 ? .startPause(hours: nil) : .endPause) }))
                    if store.save.pet?.status == .sheltered {
                        Button(L("settings.leaveShelter")) { store.send(.leaveShelter) }
                    }
                }
                if store.save.pet != nil {
                    Section(L("settings.rename")) {
                        HStack {
                            TextField(store.save.pet?.name ?? "", text: $newName).autocorrectionDisabled()
                            Button(L("common.ok")) {
                                if case .success = store.send(.renamePet(newName)) { newName = "" }
                            }
                            .disabled(newName.isEmpty)
                        }
                    }
                }
                Section(L("settings.sound")) {
                    Toggle(L("settings.soundEnabled"), isOn: binding(\.soundEnabled))
                    Toggle(L("settings.haptics"), isOn: binding(\.hapticsEnabled))
                    Toggle(L("settings.reduceMotion"), isOn: binding(\.reduceMotion))
                }
                Section(L("settings.data")) {
                    Button(L("settings.export")) {
                        if let data = try? store.session.exportBackup() {
                            backup = BackupDocument(data: data)
                            exporting = true
                        }
                    }
                    Button(L("settings.import")) { importing = true }
                    Button(L("settings.reset"), role: .destructive) { confirmingReset = true }
                }
                #if DEBUG
                Section("Debug") {
                    Toggle("Estadísticas de SceneKit (FPS, draw calls)", isOn: $model.showsStatistics)
                    Button("Galería 3D: 33 modelos y clips") { sheet = .gallery }
                        .accessibilityIdentifier("debug.gallery")
                    Text("Criatura: \(model.stage.stats.creatureDrawCalls) lotes, \(model.stage.stats.creatureTriangles) triángulos")
                    Text("Escenario: \(model.stage.stats.worldDrawCalls) lotes, \(model.stage.stats.worldTriangles) triángulos, "
                         + String(format: "%.0f ms de carga", model.stage.stats.loadMs))
                    Button("+1 hora") { store.timeTravel(3600) }
                    Button("+8 horas") { store.timeTravel(8 * 3600) }
                    Button("+1 día") { store.timeTravel(86400) }
                    Button("+100 semillas") { store.send(.debugGrantSeeds(100)) }
                    Button("+200 XP") { store.send(.debugGrantXP(200)) }
                    Button("Hambre crítica") { store.send(.debugSetNeed(.satiety, 5)) }
                    Button("Sueño crítico") { store.send(.debugSetNeed(.energy, 5)) }
                }
                #endif
                Section {
                    Text(L("settings.about")).font(Theme.small).foregroundStyle(Theme.wood)
                }
            }
            .scrollContentBackground(.hidden)
        }
        .background(Theme.cream.ignoresSafeArea())
        .confirmationDialog(L("settings.reset.confirm"), isPresented: $confirmingReset, titleVisibility: .visible) {
            Button(L("settings.reset"), role: .destructive) {
                store.startOver()
                sheet = nil
            }
            Button(L("common.cancel"), role: .cancel) {}
        }
        .fileExporter(isPresented: $exporting, document: backup, contentType: .json, defaultFilename: "nido-copia") { result in
            if case .success = result { store.show(L("settings.export.done")) }
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json, .data]) { result in
            guard case let .success(url) = result else { return }
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            if let data = try? Data(contentsOf: url), store.importBackup(data) {
                store.show(L("settings.import.done"))
                sheet = nil
            } else {
                store.show(L("settings.import.failed"))
            }
        }
    }

    private func schedule(bed: Int, wake: Int) {
        let settings = store.save.settings
        let bedtime = (settings.bedtimeMinutes + bed + 1440) % 1440
        let wakeTime = (settings.wakeMinutes + wake + 1440) % 1440
        store.send(.setSleepSchedule(bedtimeMinutes: bedtime, wakeMinutes: wakeTime))
    }
}
