import GameCore

/// La otra criatura que se ve: una visita en casa o quien recibe en la suya.
public struct Companion: Sendable {
    public let who: String
    public let form: String
    public internal(set) var actor: PetActor?
    /// Recibe en su casa: ni llega ni se va.
    public let host: Bool
    /// Se está yendo: desaparece al llegar a la entrada.
    public internal(set) var leaving = false
    /// Acaba de presentarse: entra por el jardín en vez de aparecer en cualquier sitio.
    var fresh: Bool
    /// Segundos que llevan estorbándose: si no hay manera, se dejan pasar.
    var jam: Float = 0
    /// Lo que falta para volver a mirar si se tapan.
    var calm: Float = 0
}

extension StageDirector {
    /// Entrada de la parcela, delante del jardín.
    private func gate(_ radius: Float) -> V3 { nav?.settle(V3(0.35, 0, 7.4), radius: radius) ?? V3(0, 0, 7) }

    /// Quién acompaña ahora. Al dejar de estar, se despide y se va andando.
    public mutating func setCompanion(_ who: String?, form: String?, host: Bool, fresh: Bool) {
        guard let who, let form else {
            guard var now = companion else { return }
            guard !now.host, !now.leaving, var actor = now.actor else { if !now.leaving { companion = nil }; return }
            now.leaving = true
            actor.perform([.faceCamera, .play(.wave, seconds: nil), .move(to: gate(actor.radius), run: false)], replacing: true)
            now.actor = actor
            companion = now
            return
        }
        if companion?.who == who, companion?.host == host, companion?.leaving == false { return }
        companion = Companion(who: who, form: form, host: host, fresh: fresh)
        if guestModel?.form == form { seatCompanion() }
    }

    /// Forma cuyo modelo falta para poder dibujar a la compañía.
    public var missingCompanion: String? { companion.flatMap { $0.actor == nil && guestModel?.form != $0.form ? $0.form : nil } }

    public mutating func addCompanion(_ model: Model3D, formID: String, radius: Float) {
        guestModel = (formID, model, max(0.12, min(0.44, radius * 0.92)))
        if companion?.form == formID, companion?.actor == nil { seatCompanion() }
    }

    mutating func seatCompanion() {
        guard var now = companion, let guestModel, let layout else { return }
        var seed: UInt64 = 7
        for byte in now.who.utf8 { seed = seed &* 31 &+ UInt64(byte) }
        var fit = layout
        // La cama y el baño no son para las visitas.
        fit.spots = layout.spots.filter { $0.zone != .care }
        // En su tienda o en su casa espera donde lo marca la lámina, y de ahí no se mueve.
        let post = home?.room.map { V3(Float($0.host[0]), 0, Float($0.host[1])) }
        if post != nil { fit.spots = [] }
        let door = post ?? nav?.settle(V3(0.6, 0, 0.3), radius: guestModel.radius) ?? layout.rest
        var actor = PetActor(model: guestModel.model, layout: fit, at: now.fresh && !now.host ? gate(guestModel.radius) : now.host ? door : layout.rest, seed: seed)
        actor.restYaw = restYaw; actor.yaw = restYaw
        actor.nav = nav; actor.open = ground; actor.radius = guestModel.radius
        actor.taken = self.actor?.destination
        actor.homely = now.host
        if now.host { actor.perform([.faceCamera, .play(.wave, seconds: nil), .play(.happy, seconds: nil)]) }
        else if now.fresh { actor.yaw = .pi; actor.perform([.move(to: door, run: false), .faceCamera, .play(.wave, seconds: nil), .play(.happy, seconds: nil), .move(to: layout.rest, run: false), .play(.lookAround, seconds: nil)]) }
        else { actor.setBase(.idle, immediate: true) }
        now.actor = actor
        companion = now
        // Quien recibe ya está en su sitio: la nuestra aparece donde no lo tape.
        if now.host, post == nil, var pet = self.actor, !pet.isBusy, !PetActor.apart(pet.position, door, yaw: restYaw), let free = clear(of: door, for: pet, near: pet.position) { pet.position = free; self.actor = pet }
    }

    /// El suelo libre más cercano desde el que no se tapan; si con lo que ocupa no hay ninguno, donde menos se tapen.
    private func clear(of other: V3, for one: PetActor, near: V3) -> V3? {
        guard let nav else { return nil }
        func hidden(_ p: V3) -> Float { PetActor.hidden(p, by: other, yaw: restYaw) }
        var best: (at: V3, cost: Float)?
        for i in 0..<17 { for j in 0..<17 {
            let p = V3(other.x - 4 + Float(i) * 0.5, 0, other.z - 4 + Float(j) * 0.5)
            guard p.z < 1.2, nav.isFree(p, radius: one.radius) else { continue }
            let cost = hidden(p) * 20 + p.groundDistance(to: near)
            if cost < best?.cost ?? .infinity { best = (p, cost) }
        } }
        guard let best, hidden(best.at) < hidden(near) - 0.1 else { return nil }
        return one.stand(best.at)
    }

    /// Al llegar a casa de un vecino, entra andando por el jardín y saluda.
    public mutating func arrive() {
        guard var current = actor, let layout else { return }
        current.position = gate(current.radius); current.yaw = .pi
        var door = nav?.settle(V3(-0.5, 0, 0.5), radius: current.radius) ?? layout.rest
        // Se queda donde no tape a quien recibe, que espera cerca de la puerta.
        let host = companion?.actor?.position ?? nav?.settle(V3(0.6, 0, 0.3), radius: 0.4) ?? layout.rest
        if !PetActor.apart(door, host, yaw: restYaw), let free = clear(of: host, for: current, near: door) { door = free }
        current.perform([.move(to: door, run: false), .faceCamera, .play(.wave, seconds: nil), .play(.happy, seconds: nil)], replacing: true)
        actor = current
    }

    /// Las dos hacen algo juntas: se buscan, se miran y reaccionan.
    mutating func together(_ act: VisitAct, _ mood: String) {
        guard var pet = actor, var other = companion?.actor, companion?.leaving == false, pet.base != .sleeping, pendingForm == nil else { return }
        let gap = pet.radius + other.radius + 0.24
        // Se juntan donde está la nuestra; si está subida a algo, al pie.
        let start = pet.stand(pet.position.y > 0.2 ? pet.layout.perches.min { $0.top.groundDistance(to: pet.position) < $1.top.groundDistance(to: pet.position) }?.ground ?? pet.position : pet.position)
        var best = (at: start, by: other.stand(V3(start.x + gap, start.y, start.z)), miss: Float.infinity)
        // En un rincón no caben las dos: entonces quedan en el sitio despejado más cercano.
        let open = [start] + [pet.layout.spawn, pet.layout.play, pet.layout.kitchen] + pet.layout.spots.filter { $0.zone == .garden }.map(\.stand).sorted { $0.groundDistance(to: start) < $1.groundDistance(to: start) }.prefix(2)
        for middle in open { for side: Float in [gap, -gap] { for shift: Float in [0, 0.5, -0.5] {
            let at = pet.stand(V3(middle.x - side * 0.3 + shift, 0, middle.z + abs(shift) * 0.6)), by = other.stand(V3(at.x + side, 0, at.z)), d = at.groundDistance(to: by)
            let miss = abs(d - gap) * 2 + at.groundDistance(to: start) * 0.2 + abs(by.z - at.z) + other.position.groundDistance(to: by) * 0.02
            if d > gap * 0.8, miss < best.miss { best = (at, by, miss) }
        } } }
        let walk = { (from: V3, to: V3) -> Float in from.groundDistance(to: to) * 1.25 / PetActor.runSpeed }
        let a = walk(pet.position, best.at), b = walk(other.position, best.by), wait = max(a, b)
        func come(_ to: V3, _ mine: Float, _ look: V3) -> [PetStep] { [.move(to: to, run: true), .turn(toward: StageJob.open(from: to, to: look))] + (wait - mine > 0.3 ? [.play(.idle, seconds: wait - mine)] : []) }
        var ours = come(best.at, a, best.by), theirs = come(best.by, b, best.at)
        switch act {
        case .greet: ours += [.play(.wave, seconds: nil), .play(.happy, seconds: nil)]; theirs += [.play(.wave, seconds: nil), .signal("friend:hearts"), .play(.happy, seconds: nil)]
        case .snack:
            ours += [.play(.curious, seconds: nil), .play(mood == "hated" ? .curious : .happy, seconds: nil)]
            theirs += [.signal("friend:snack"), .play(.eat, seconds: 2.6), .signal("friend:" + mood), .play(mood == "hated" ? .reject : .happy, seconds: nil)] + (mood == "loved" ? [.play(.jump, seconds: nil), .play(.dance, seconds: 1.8)] : [])
        case .play:
            ours += [.signal("ball:on"), .faceCamera, .play(.dance, seconds: 3.6), .signal("ball:off"), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
            theirs += [.faceCamera, .play(.jump, seconds: nil), .play(.dance, seconds: 3), .signal("friend:hearts"), .play(.happy, seconds: nil)]
        case .gift: ours += [.play(.wave, seconds: nil), .play(.happy, seconds: nil)]; theirs += [.play(.curious, seconds: nil), .signal("friend:" + (mood == "loved" ? "loved" : "hearts")), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        case .help:
            // Riega su huerto mientras quien vive allí mira.
            let bed = pet.layout.place("garden_bed_1") ?? best.at, look = pet.layout.place("garden_bed_1_look") ?? best.by
            ours = [.move(to: bed, run: true), .turn(toward: StageJob.open(from: bed, to: look)), .signal("work:on"), .play(.water, seconds: 4.2), .signal("work:off"), .faceCamera, .play(.happy, seconds: nil)]
            theirs = [.move(to: other.stand(V3(bed.x + gap, 0, bed.z - 0.3)), run: true), .turn(toward: look), .play(.curious, seconds: nil), .play(.wave, seconds: nil), .signal("friend:hearts"), .play(.jump, seconds: nil), .play(.happy, seconds: nil)]
        }
        pet.perform(ours, replacing: true); pet.caring = true
        other.perform(theirs, replacing: true)
        actor = pet
        companion?.actor = other
    }

    /// Busca en un mueble: se acerca, curiosea y, si lo encuentra, salta.
    mutating func search(_ item: Int, found: Bool) {
        guard var pet = actor, let home, let at = home.plan.item(item), pendingForm == nil else { return }
        let host = at.host.flatMap { home.plan.item($0) } ?? at
        guard let c = searchPoint(host) else { return }
        let here = pet.stand(V3(c.x, 0, c.z + 0.2))
        pet.perform([.move(to: here, run: true), .turn(toward: StageJob.open(from: here, to: c)), .play(.curious, seconds: nil)] + (found ? [.signal("friend:treasure"), .play(.jump, seconds: nil), .play(.happy, seconds: nil)] : [.play(.lookAround, seconds: nil)]), replacing: true)
        pet.caring = true
        actor = pet
    }

    /// Avanza a la compañía y evita que las dos se pisen.
    mutating func updateCompanion(_ dt: Float) -> [String] {
        guard var now = companion, var other = now.actor else { return [] }
        other.nav = nav; other.open = ground
        let signals = other.update(dt)
        if now.leaving, other.steps.isEmpty { companion = nil; return signals + ["friend:gone"] }
        if var pet = actor {
            pet.taken = other.destination; other.taken = pet.destination; now.calm -= dt
            // De visita, quien recibe no se mueve: es la nuestra la que busca otro sitio.
            if now.host, !pet.isBusy, pet.base != .sleeping, pet.position.z < 1.6, home?.room == nil, now.calm <= 0, !PetActor.apart(pet.destination, other.destination, yaw: restYaw), let free = clear(of: other.destination, for: pet, near: pet.destination) {
                now.calm = 4; pet.perform([.move(to: free, run: false), .faceCamera, .play(.lookAround, seconds: nil)], replacing: true, leisure: true)
            }
            // Si a la nuestra le toca ponerse donde está la visita, la visita se aparta.
            if !now.host, other.leisure || !other.isBusy, !now.leaving, pet.destination.groundDistance(to: other.destination) < 0.85, let away = other.layout.spots.filter({ $0.stand.groundDistance(to: pet.destination) > 1.3 }).min(by: { $0.stand.groundDistance(to: other.position) < $1.stand.groundDistance(to: other.position) }) {
                other.perform([.move(to: away.stand, run: false), .faceCamera, .play(.lookAround, seconds: nil)], replacing: true, leisure: true)
            }
            // Al cruzarse se ceden el paso con un empujoncito.
            let dx = other.position.x - pet.position.x, dz = other.position.z - pet.position.z, d = (dx * dx + dz * dz).squareRoot(), need = pet.radius + other.radius + 0.03
            let close = d < need && abs(other.position.y - pet.position.y) < 0.35
            now.jam = close ? now.jam + dt : max(0, now.jam - dt * 0.5)
            if close, now.jam < 0.9 {
                let l = max(0.001, d), nx = d < 0.001 ? 1 : dx / l, nz = d < 0.001 ? 0 : dz / l, push = min(need - d, 1.6 * dt)
                // De lado y hacia fuera, para rodearse en vez de frenarse en seco.
                func moved(_ a: PetActor, _ s: Float) -> V3? {
                    guard a.position.y < 0.12, a.base != .sleeping else { return nil }
                    for (x, z) in [(nx * s - nz * 0.6, nz * s + nx * 0.6), (nx * s, nz * s), (-nz, nx), (nz, -nx)] {
                        let p = V3(a.position.x + x * push, a.position.y, a.position.z + z * push)
                        if nav?.isFree(p, radius: a.radius * 0.95) ?? true { return p }
                    }
                    return nil
                }
                if let p = moved(other, 1) { other.position = p } else if let p = moved(pet, -1) { pet.position = p }
                if let p = moved(pet, -0.4), d < need * 0.8 { pet.position = p }
            }
            actor = pet
        }
        now.actor = other
        companion = now
        return signals.filter { $0.hasPrefix("friend:") }
    }
}
