import SwiftUI
import SceneKit
import Scene3DKit

/// Escena mínima para revisar un modelo y sus clips. Solo se usa desde el panel de depuración.
final class GalleryStage: NSObject, SCNSceneRendererDelegate {
    let scene = SCNScene()
    let cameraNode = SCNNode()
    private let holder = SCNNode()
    private let lock = NSLock()
    private var node: ModelNode?
    private var player: ClipPlayer?
    private var lastTime: TimeInterval?
    private(set) var info = ""

    override init() {
        super.init()
        let camera = SCNCamera()
        camera.fieldOfView = 34
        cameraNode.camera = camera
        cameraNode.position = SCNVector3(1.5, 1.35, 4.2)
        cameraNode.look(at: SCNVector3(0, 0.62, 0))
        scene.rootNode.addChildNode(cameraNode)
        let key = SCNLight()
        key.type = .directional
        key.intensity = 950
        let keyNode = SCNNode()
        keyNode.light = key
        keyNode.position = SCNVector3(-4, 7, 5)
        keyNode.look(at: SCNVector3(0, 0, 0))
        scene.rootNode.addChildNode(keyNode)
        let ambient = SCNLight()
        ambient.type = .ambient
        ambient.intensity = 420
        let ambientNode = SCNNode()
        ambientNode.light = ambient
        scene.rootNode.addChildNode(ambientNode)
        scene.background.contents = UIColor(red: 0.91, green: 0.93, blue: 0.88, alpha: 1)
        scene.rootNode.addChildNode(holder)
    }

    @discardableResult
    func show(formID: String, clip: String) -> Bool {
        let start = Date()
        guard let model = AssetLibrary.shared.creature(formID) else { return false }
        let created = ModelNode(model: model)
        var newPlayer = ClipPlayer(model: model)
        newPlayer.play(clip, loop: true, fade: 0)
        lock.lock()
        node?.root.removeFromParentNode()
        node = created
        player = newPlayer
        holder.addChildNode(created.root)
        lock.unlock()
        info = String(format: "%d lotes · %d triángulos · %.0f ms", created.drawCalls, model.triangleCount,
                      Date().timeIntervalSince(start) * 1000)
        return true
    }

    func play(_ clip: String) {
        lock.lock()
        player?.play(clip, loop: true, fade: 0.2)
        lock.unlock()
    }

    func renderer(_ renderer: SCNSceneRenderer, updateAtTime time: TimeInterval) {
        lock.lock()
        let dt = Float(min(0.05, max(0, time - (lastTime ?? time))))
        lastTime = time
        player?.update(dt)
        if let pose = player?.pose { node?.apply(pose) }
        lock.unlock()
    }
}

struct GalleryStageView: UIViewRepresentable {
    let stage: GalleryStage

    func makeUIView(context: Context) -> SCNView {
        let view = SCNView(frame: .zero)
        view.scene = stage.scene
        view.pointOfView = stage.cameraNode
        view.delegate = stage
        view.antialiasingMode = .multisampling2X
        view.isPlaying = true
        view.showsStatistics = true
        view.accessibilityIdentifier = "gallery3d"
        return view
    }

    func updateUIView(_ view: SCNView, context: Context) {}
}

@MainActor
final class GalleryModel: ObservableObject {
    let stage = GalleryStage()
    @Published var formIndex = 0
    @Published var clip = PetClip.idle
    @Published var info = ""
    let forms: [String]

    init() {
        forms = AssetLibrary.shared.manifest?.creatures.map(\.formID) ?? []
        reload()
    }

    func reload() {
        guard forms.indices.contains(formIndex) else { return }
        info = stage.show(formID: forms[formIndex], clip: clip.rawValue) ? stage.info : "No se pudo cargar"
    }

    func step(_ delta: Int) {
        guard !forms.isEmpty else { return }
        formIndex = (formIndex + delta + forms.count) % forms.count
        reload()
    }
}

struct GalleryView: View {
    @StateObject private var model = GalleryModel()

    var body: some View {
        VStack(spacing: 0) {
            SheetHeader(title: "Galería 3D")
            GalleryStageView(stage: model.stage)
            VStack(spacing: 10) {
                HStack {
                    Button { model.step(-1) } label: { Image(systemName: "chevron.left.circle.fill").font(.system(size: 30)) }
                        .accessibilityLabel("Anterior")
                    Spacer()
                    VStack(spacing: 2) {
                        Text(model.forms.indices.contains(model.formIndex) ? Texts.formName(model.forms[model.formIndex]) : "—")
                            .font(Theme.headline).foregroundStyle(Theme.ink)
                            .accessibilityIdentifier("gallery.form")
                        Text("\(model.formIndex + 1)/\(model.forms.count) · \(model.info)").font(Theme.small).foregroundStyle(Theme.wood)
                    }
                    Spacer()
                    Button { model.step(1) } label: { Image(systemName: "chevron.right.circle.fill").font(.system(size: 30)) }
                        .accessibilityLabel("Siguiente")
                        .accessibilityIdentifier("gallery.next")
                }
                .foregroundStyle(Theme.moss)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(PetClip.allCases, id: \.self) { clip in
                            Button(clip.rawValue) {
                                model.clip = clip
                                model.stage.play(clip.rawValue)
                            }
                            .buttonStyle(SoftButtonStyle())
                            .opacity(model.clip == clip ? 1 : 0.6)
                            .accessibilityIdentifier("gallery.clip.\(clip.rawValue)")
                        }
                    }
                }
            }
            .padding(16)
        }
        .background(Theme.cream.ignoresSafeArea())
    }
}
