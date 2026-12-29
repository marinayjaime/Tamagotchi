import GameCore

/// La otra criatura que se ve: una visita en casa o quien recibe en la suya. Tampoco camina: aparece y desaparece al pasar la hoja.
public struct Companion: Sendable {
    public let who: String
    public let form: String
    public internal(set) var actor: PetActor?
    /// Recibe en su casa.
    public let host: Bool
    /// Ha venido a contar algo: se queda donde se le ve hasta que acaba.
    public let telling: Place?
    /// En qué se le encuentra.
    public let act: Vignette?

    public enum Place: String, Sendable {
        case home, garden
        /// Dónde se pone quien cuenta y dónde quien escucha. En metros.
        var teller: V3 { self == .home ? V3(0.95, 0, -1.5) : V3(1, 0, 3.5) }
        var listener: V3 { self == .home ? V3(-0.6, 0, -1.3) : V3(-0.6, 0, 3.7) }
    }

    func same(as other: Companion) -> Bool { who == other.who && host == other.host && telling == other.telling && act == other.act }
}

extension StageDirector {
    /// Quién debería acompañar ahora. Se ve al pasar la hoja, cuando ya se tiene su modelo.
    public mutating func setCompanion(_ who: String?, form: String?, host: Bool, telling: Companion.Place? = nil, act: Vignette? = nil) {
        expected = who.flatMap { who in form.map { Companion(who: who, form: $0, actor: nil, host: host, telling: telling, act: act) } }
    }

    /// Forma cuyo modelo falta para poder dibujar a la compañía.
    public var missingCompanion: String? { expected.flatMap { guestModel?.form != $0.form ? $0.form : nil } }

    public mutating func addCompanion(_ model: Model3D, formID: String, radius: Float) {
        guestModel = (formID, model, max(0.12, min(0.44, radius * 0.92)))
    }

    /// La compañía que se ve no es la que toca (y la que toca ya se puede dibujar).
    var companionStale: Bool {
        guard let expected else { return companion != nil }
        return missingCompanion == nil && layout != nil && !(companion.map { $0.actor != nil && $0.same(as: expected) } ?? false)
    }

    /// Coloca a la compañía que toca, o la retira.
    mutating func settleCompanion(_ now: Bool) {
        guard now else { return }
        guard var next = expected else { companion = nil; return }
        guard companionStale, let guestModel, let layout else { if missingCompanion != nil { companion = nil }; return }
        let post: V3
        if let home, home.room != nil {
            // En su tienda o en su casa, uno de los sitios que marca la lámina.
            let posts = home.anchors.keys.filter { $0 == "host" || $0.hasPrefix("host~") }.sorted(), key = posts[(next.act?.spot ?? 0) % posts.count]
            post = home.anchors[key].map { V3(Float($0.x), 0, Float($0.z)) } ?? layout.rest
        } else {
            post = beside(next.telling?.teller ?? (next.host ? V3(0.6, 0, 0.3) : layout.rest), radius: guestModel.radius)
        }
        let act = next.act, asleep = act?.beats.first?.hasPrefix("Sleep") == true
        let scene = StageScene(id: "\(next.who):\(act?.act ?? "")", at: post, asleep: asleep, beats: asleep ? [] : act?.beats ?? [], hold: act?.hold, pose: act?.pose)
        var actor = PetActor(model: guestModel.model, scene: scene, seed: StableHash.fnv1a(next.who))
        actor.restYaw = restYaw
        actor.radius = guestModel.radius
        actor.place(scene, base: asleep ? .sleeping : .idle)
        next.actor = actor
        companion = next
    }

    /// El sitio libre más cercano a `near` desde el que la compañía y la criatura se ven enteras.
    private func beside(_ near: V3, radius: Float) -> V3 {
        guard let nav else { return near }
        let pet = actor.flatMap { $0.scene.absent ? nil : $0.position } ?? V3(99, 0, 99)
        var best = (at: nav.settle(near, radius: radius), cost: Float.infinity)
        for i in 0..<25 { for j in 0..<25 {
            let p = V3(near.x - 4.2 + Float(i) * 0.35, 0, near.z - 4.2 + Float(j) * 0.35)
            guard near.z < 1.4 ? p.z < 1.2 : p.z > 1.6, nav.isFree(p, radius: radius) else { continue }
            let cost = PetActor.hidden(p, by: pet, yaw: restYaw) * 20 + p.groundDistance(to: near)
            if cost < best.cost { best = (p, cost) }
        } }
        return best.at
    }

    /// Las dos hacen algo juntas, cada una desde su sitio.
    mutating func together(_ act: VisitAct, _ mood: String) {
        guard var pet = actor, var other = companion?.actor, pet.base != .sleeping, other.base != .sleeping, pendingForm == nil else { return }
        var ours: [PetStep] = [.turn(toward: StageScene.open(from: pet.position, to: other.position))], theirs: [PetStep] = [.turn(toward: StageScene.open(from: other.position, to: pet.position))]
        switch act {
        case .greet: ours += [.play(.wave, seconds: nil), .play(.happy, seconds: nil)]; theirs += [.play(.wave, seconds: nil), .signal("friend:hearts"), .play(.happy, seconds: nil)]
        case .snack:
            ours += [.play(.curious, seconds: nil), .play(mood == "hated" ? .curious : .happy, seconds: nil)]
            theirs += [.signal("friend:snack"), .play(.eat, seconds: 2.6), .signal("friend:" + mood), .play(mood == "hated" ? .reject : .happy, seconds: nil)]
        case .play:
            ours += [.signal("ball:on"), .faceCamera, .play(.dance, seconds: 3.6), .signal("ball:off"), .play(.happy, seconds: nil)]
            theirs += [.faceCamera, .play(.dance, seconds: 3), .signal("friend:hearts"), .play(.happy, seconds: nil)]
        case .gift, .help: ours += [.play(.wave, seconds: nil), .play(.happy, seconds: nil)]; theirs += [.play(.curious, seconds: nil), .signal("friend:" + (mood == "loved" ? "loved" : "hearts")), .play(.happy, seconds: nil)]
        }
        pet.perform(ours, replacing: true); pet.caring = true
        other.perform(theirs, replacing: true)
        actor = pet
        companion?.actor = other
    }

    /// Mira hacia un mueble y, si allí estaba lo que buscaba, se alegra.
    mutating func search(_ item: Int, found: Bool) {
        guard var pet = actor, let home, let at = home.plan.item(item), pendingForm == nil, let c = searchPoint(at.host.flatMap { home.plan.item($0) } ?? at) else { return }
        pet.perform([.turn(toward: StageScene.open(from: pet.position, to: c)), .play(.curious, seconds: nil)] + (found ? [.signal("friend:treasure"), .play(.jump, seconds: nil), .play(.happy, seconds: nil)] : [.play(.lookAround, seconds: nil)]), replacing: true)
        pet.caring = true
        actor = pet
    }

    /// Avanza a la compañía en su sitio.
    mutating func updateCompanion(_ dt: Float) -> [String] {
        companion?.actor?.update(dt).filter { $0.hasPrefix("friend:") } ?? []
    }
}
