import UIKit

/// Vibraciones breves. Se desactivan desde los ajustes.
@MainActor
final class Haptics {
    var enabled = true
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let soft = UIImpactFeedbackGenerator(style: .soft)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let notify = UINotificationFeedbackGenerator()

    func tap() { if enabled { light.impactOccurred() } }
    func soften() { if enabled { soft.impactOccurred(intensity: 0.7) } }
    func thump() { if enabled { medium.impactOccurred() } }
    func success() { if enabled { notify.notificationOccurred(.success) } }
    func warning() { if enabled { notify.notificationOccurred(.warning) } }
}
