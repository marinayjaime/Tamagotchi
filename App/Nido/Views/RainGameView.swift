import SwiftUI
import GameCore

/// Minijuego «Rocío veloz». La lógica vive en `RainGame`; aquí solo se dibuja con formas básicas
/// y se envía el resultado al motor, que decide la recompensa.
struct RainGameView: View {
    @EnvironmentObject private var store: GameStore
    @Environment(\.dismiss) private var dismiss
    @State private var game = RainGame(seed: UInt64.random(in: 1...UInt64.max))
    @State private var lastTick: Date?
    @State private var started = false
    @State private var reward: (seeds: Int, xp: Int, record: Bool)?
    @State private var reported = false

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            ZStack {
                LinearGradient(colors: [Theme.water.opacity(0.35), Theme.cream], startPoint: .top, endPoint: .bottom)
                    .ignoresSafeArea()
                TimelineView(.animation(paused: !started || game.isFinished)) { timeline in
                    Canvas { context, canvasSize in
                        for drop in game.drops {
                            let center = CGPoint(x: drop.x * canvasSize.width, y: drop.y * canvasSize.height)
                            let radius: CGFloat = drop.kind == .golden ? 15 : 12
                            let color: Color = drop.kind == .clean ? Theme.water : (drop.kind == .golden ? Theme.gold : Theme.wood)
                            context.fill(Path(ellipseIn: CGRect(x: center.x - radius, y: center.y - radius * 1.2,
                                                                 width: radius * 2, height: radius * 2.4)), with: .color(color))
                        }
                        let half = RainGame.bowlHalfWidth * canvasSize.width
                        let bowl = CGRect(x: game.bowlX * canvasSize.width - half, y: RainGame.bowlY * canvasSize.height,
                                          width: half * 2, height: 22)
                        context.fill(Path(roundedRect: bowl, cornerRadius: 11), with: .color(Theme.moss))
                    }
                    .onChange(of: timeline.date) { _, now in advance(to: now) }
                }
                .gesture(DragGesture(minimumDistance: 0).onChanged { value in
                    guard started, !game.isFinished else { return }
                    game.moveBowl(to: Double(value.location.x / max(1, size.width)))
                })
                .accessibilityElement()
                .accessibilityLabel(L("game.rain.title"))
                .accessibilityAdjustableAction { direction in
                    game.moveBowl(to: game.bowlX + (direction == .increment ? 0.1 : -0.1))
                }

                VStack {
                    HStack {
                        Label("\(game.score)", systemImage: "drop.fill").foregroundStyle(Theme.ink)
                            .accessibilityLabel(L("game.score", String(game.score)))
                        Spacer()
                        Text(String(format: "%.0f s", game.remaining)).foregroundStyle(Theme.ink)
                        Spacer()
                        Button { dismiss() } label: { Image(systemName: "xmark.circle.fill").font(.system(size: 26)) }
                            .foregroundStyle(Theme.wood.opacity(0.7))
                            .accessibilityLabel(L("common.close"))
                            .accessibilityIdentifier("game.close")
                    }
                    .font(Theme.headline)
                    .padding(18)
                    Spacer()
                }

                if !started {
                    panel(title: L("game.rain.title"), detail: L("game.rain.how"), button: L("game.start")) {
                        started = true
                        lastTick = nil
                    }
                } else if game.isFinished {
                    let detail = reward.map { L("game.reward", String($0.seeds), String($0.xp)) + ($0.record ? "\n" + L("game.record") : "") }
                        ?? L("game.noReward")
                    panel(title: L("game.score", String(game.score)), detail: detail, button: L("common.ok")) { dismiss() }
                }
            }
        }
        .interactiveDismissDisabled()
    }

    private func panel(title: String, detail: String, button: String, action: @escaping () -> Void) -> some View {
        VStack(spacing: 12) {
            Text(title).font(Theme.title(22)).foregroundStyle(Theme.ink)
            Text(detail).font(Theme.callout).foregroundStyle(Theme.wood).multilineTextAlignment(.center)
            Button(button, action: action).buttonStyle(PillButtonStyle()).accessibilityIdentifier("game.primary")
        }
        .card(padding: 22)
        .padding(30)
    }

    private func advance(to now: Date) {
        guard started, !game.isFinished else { return }
        let dt = min(0.05, max(0, now.timeIntervalSince(lastTick ?? now)))
        lastTick = now
        for event in game.step(dt) {
            switch event {
            case let .caught(kind, _, _):
                if kind == .mud { store.haptics.warning() } else { store.haptics.tap() }
                store.sound.play(kind == .golden ? .sparkle : (kind == .mud ? .soft : .pop))
            case .comboBonus: store.sound.play(.coin)
            case .finished: report()
            case .missed: break
            }
        }
    }

    private func report() {
        guard !reported else { return }
        reported = true
        let result = store.send(.completeMiniGame(gameID: RainGame.gameID, score: game.score, durationSeconds: game.elapsed),
                                quietFailure: true)
        if case let .success(events) = result {
            for event in events {
                if case let .miniGameRewarded(_, seeds, xp, record) = event { reward = (seeds, xp, record) }
            }
        }
    }
}
