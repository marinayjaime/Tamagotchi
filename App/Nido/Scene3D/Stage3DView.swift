import SwiftUI
import SceneKit

/// Vista de SceneKit con la escena 3D y sus gestos: tocar, acariciar, girar y acercar.
struct Stage3DView: UIViewRepresentable {
    let stage: Stage3D
    var isActive: Bool
    var showsStatistics: Bool
    var accessibilityText: String
    var onTap: (StageTap) -> Void
    var onStroke: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(stage: stage)
    }

    func makeUIView(context: Context) -> SCNView {
        let view = SCNView(frame: .zero)
        view.scene = stage.scene
        view.pointOfView = stage.cameraNode
        view.delegate = stage
        view.antialiasingMode = .multisampling2X
        view.preferredFramesPerSecond = 60
        view.allowsCameraControl = false
        view.autoenablesDefaultLighting = false
        view.backgroundColor = UIColor(red: 0.91, green: 0.93, blue: 0.88, alpha: 1)
        view.isPlaying = true
        view.isAccessibilityElement = true
        view.accessibilityTraits = .image
        view.accessibilityIdentifier = "stage3d"
        let coordinator = context.coordinator
        coordinator.view = view
        view.addGestureRecognizer(UITapGestureRecognizer(target: coordinator, action: #selector(Coordinator.tapped(_:))))
        view.addGestureRecognizer(UIPanGestureRecognizer(target: coordinator, action: #selector(Coordinator.panned(_:))))
        view.addGestureRecognizer(UIPinchGestureRecognizer(target: coordinator, action: #selector(Coordinator.pinched(_:))))
        return view
    }

    func updateUIView(_ view: SCNView, context: Context) {
        context.coordinator.onTap = onTap
        context.coordinator.onStroke = onStroke
        view.isPlaying = isActive
        stage.setPaused(!isActive)
        view.showsStatistics = showsStatistics
        view.accessibilityLabel = accessibilityText
    }

    final class Coordinator: NSObject {
        let stage: Stage3D
        weak var view: SCNView?
        var onTap: (StageTap) -> Void = { _ in }
        var onStroke: () -> Void = {}
        private var stroking = false
        private var strokeDistance: CGFloat = 0
        private var lastPoint: CGPoint = .zero

        init(stage: Stage3D) {
            self.stage = stage
        }

        @objc func tapped(_ gesture: UITapGestureRecognizer) {
            guard let view, let hit = stage.tap(at: gesture.location(in: view), in: view) else { return }
            onTap(hit)
        }

        @objc func panned(_ gesture: UIPanGestureRecognizer) {
            guard let view else { return }
            let point = gesture.location(in: view)
            switch gesture.state {
            case .began:
                stroking = stage.isOnPet(point, in: view)
                strokeDistance = 0
                lastPoint = point
            case .changed:
                let dx = point.x - lastPoint.x, dy = point.y - lastPoint.y
                lastPoint = point
                if stroking {
                    // Acariciar: cada tramo de dedo sobre la criatura cuenta como una caricia.
                    strokeDistance += (dx * dx + dy * dy).squareRoot()
                    if strokeDistance > 90 {
                        strokeDistance = 0
                        onStroke()
                    }
                } else {
                    stage.pan(dx: dx)
                }
            default:
                stroking = false
            }
        }

        @objc func pinched(_ gesture: UIPinchGestureRecognizer) {
            if gesture.state == .changed {
                stage.pinch(scale: gesture.scale)
                gesture.scale = 1
            }
        }
    }
}
