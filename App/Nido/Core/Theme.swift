import SwiftUI
import GameCore

extension Color {
    init(_ c: RGBA) {
        self.init(.sRGB, red: c.r, green: c.g, blue: c.b, opacity: c.a)
    }
}

enum Theme {
    static let cream = Color(Palette.cream)
    static let paper = Color(Palette.paper)
    static let sage = Color(Palette.sage)
    static let moss = Color(Palette.moss)
    static let night = Color(Palette.night)
    static let terracotta = Color(Palette.terracotta)
    static let coral = Color(Palette.coral)
    static let gold = Color(Palette.gold)
    static let water = Color(Palette.water)
    static let ink = Color(Palette.ink)
    static let wood = Color(Palette.woodDark)

    static func title(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy, design: .rounded) }
    static let headline = Font.system(.headline, design: .rounded).weight(.bold)
    static let body = Font.system(.body, design: .rounded)
    static let callout = Font.system(.callout, design: .rounded)
    static let caption = Font.system(.caption, design: .rounded).weight(.semibold)
    static let small = Font.system(.footnote, design: .rounded)

    static func bandColor(_ band: NeedBand) -> Color {
        switch band {
        case .critical: return Color(RGBA(hex: "#D9534F"))
        case .low: return Color(RGBA(hex: "#E8875A"))
        case .attention: return Color(RGBA(hex: "#E6B84D"))
        case .good: return Color(RGBA(hex: "#7FB07A"))
        case .great: return Color(RGBA(hex: "#4FA3A0"))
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

/// Imagen de una pieza del arte vectorial, rasterizada y guardada en caché.
struct ArtView: View {
    let part: ArtPart
    let key: String
    var height: CGFloat

    var body: some View {
        let scale = UIScreen.main.scale
        let image = ArtCache.shared.image("view:\(key)") {
            ArtRenderer.fittedImage(of: part, scale: scale * 1.5)?.image ?? UIImage()
        }
        Image(uiImage: image)
            .resizable()
            .scaledToFit()
            .frame(height: height)
            .accessibilityHidden(true)
    }
}

/// Retrato de la criatura con su forma y su genoma.
struct CreaturePortrait: View {
    let pet: Pet
    let catalog: Catalog
    var height: CGFloat = 120

    var body: some View {
        if let form = pet.formID.flatMap({ catalog.form($0) }) {
            ArtView(part: CreatureArt.build(look: form.look, genome: pet.genome, stage: pet.stage),
                    key: "pet:\(form.id):\(pet.stage.rawValue):\(pet.genome.seed)", height: height)
        } else {
            ArtView(part: EggArt.build(pet.lineage), key: "egg:\(pet.lineage.rawValue)", height: height)
        }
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
