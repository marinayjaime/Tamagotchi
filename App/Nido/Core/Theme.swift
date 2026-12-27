import SwiftUI
import GameCore

extension Color {
    init(hex: String) {
        var value: UInt64 = 0
        Scanner(string: hex.hasPrefix("#") ? String(hex.dropFirst()) : hex).scanHexInt64(&value)
        self.init(.sRGB, red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255,
                  blue: Double(value & 0xFF) / 255, opacity: 1)
    }
}

/// Colores de la interfaz, tomados de los materiales de los escenarios de ArtDirection.
enum Theme {
    static let cream = Color(hex: "#FFF1D8")
    static let paper = Color(hex: "#FDF9EF")
    static let sage = Color(hex: "#A0BA91")
    static let moss = Color(hex: "#668B68")
    static let night = Color(hex: "#727DAF")
    static let terracotta = Color(hex: "#D69D7F")
    static let coral = Color(hex: "#F2A18F")
    static let gold = Color(hex: "#EAC782")
    static let water = Color(hex: "#72B9C9")
    static let ink = Color(hex: "#3A2E2A")
    static let wood = Color(hex: "#805D48")

    static func title(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy, design: .rounded) }
    static let headline = Font.system(.headline, design: .rounded).weight(.bold)
    static let body = Font.system(.body, design: .rounded)
    static let callout = Font.system(.callout, design: .rounded)
    static let caption = Font.system(.caption, design: .rounded).weight(.semibold)
    static let small = Font.system(.footnote, design: .rounded)

    static func bandColor(_ band: NeedBand) -> Color {
        switch band {
        case .critical: return Color(hex: "#D4636B")
        case .low: return Color(hex: "#E8875A")
        case .attention: return Color(hex: "#DFAE4E")
        case .good: return Color(hex: "#668B68")
        case .great: return Color(hex: "#4E9FB0")
        }
    }

    static func needSymbol(_ kind: NeedKind) -> String {
        switch kind {
        case .satiety: return "fork.knife"
        case .hydration: return "drop.fill"
        case .energy: return "bolt.fill"
        case .happiness: return "heart.fill"
        case .hygiene: return "sparkles"
        case .comfort: return "house.fill"
        case .social: return "person.2.fill"
        case .health: return "cross.case.fill"
        case .stimulation: return "puzzlepiece.fill"
        case .bathroom: return "leaf.fill"
        }
    }
}

/// Tarjeta de papel con borde suave: el contenedor base de la interfaz.
struct Card: ViewModifier {
    var padding: CGFloat = 14
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Theme.paper))
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Theme.wood.opacity(0.18), lineWidth: 1))
            .shadow(color: Theme.ink.opacity(0.12), radius: 10, x: 0, y: 4)
    }
}

extension View {
    func card(padding: CGFloat = 14) -> some View { modifier(Card(padding: padding)) }
}

struct PillButtonStyle: ButtonStyle {
    var color: Color = Theme.moss
    var foreground: Color = .white
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.headline)
            .foregroundStyle(foreground)
            .padding(.horizontal, 22)
            .padding(.vertical, 13)
            .frame(minHeight: 48)
            .background(Capsule().fill(color))
            .overlay(Capsule().stroke(Color.white.opacity(0.35), lineWidth: 1))
            .shadow(color: color.opacity(0.35), radius: 6, x: 0, y: 3)
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.6), value: configuration.isPressed)
    }
}

struct SoftButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.callout.weight(.semibold))
            .foregroundStyle(Theme.ink)
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .frame(minHeight: 44)
            .background(Capsule().fill(Theme.cream))
            .overlay(Capsule().stroke(Theme.wood.opacity(0.25), lineWidth: 1))
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
    }
}

/// Anillo de progreso con un símbolo en el centro.
struct RingGauge: View {
    var value: Double
    var color: Color
    var symbol: String
    var size: CGFloat = 44

    var body: some View {
        ZStack {
            Circle().fill(Theme.paper)
            Circle().stroke(Theme.ink.opacity(0.1), lineWidth: size * 0.11)
            Circle()
                .trim(from: 0, to: max(0.02, min(1, value)))
                .stroke(color, style: StrokeStyle(lineWidth: size * 0.11, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Image(systemName: symbol)
                .font(.system(size: size * 0.36, weight: .bold))
                .foregroundStyle(color)
        }
        .frame(width: size, height: size)
        .animation(.easeOut(duration: 0.5), value: value)
    }
}

struct ToastView: View {
    let text: String
    var body: some View {
        Text(text)
            .font(Theme.callout.weight(.semibold))
            .foregroundStyle(Theme.ink)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 18)
            .padding(.vertical, 12)
            .background(Capsule().fill(Theme.paper))
            .overlay(Capsule().stroke(Theme.wood.opacity(0.25), lineWidth: 1))
            .shadow(color: Theme.ink.opacity(0.18), radius: 10, x: 0, y: 4)
            .padding(.horizontal, 24)
            .accessibilityAddTraits(.isStaticText)
    }
}
