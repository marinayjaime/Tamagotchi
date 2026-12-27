#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Cómo sale una caca. Depende de lo que ha comido y bebido, así que también es una pista de su salud.
public enum Stool: String, Codable, CaseIterable, Sendable {
    case firm, soft, hard
}

public enum MessKind: String, Codable, CaseIterable, Sendable {
    case poop, puddle
    /// Lo que queda en el suelo al recoger una caca blanda o vieja: hay que frotar.
    case stain
}

/// Algo que limpiar, en un punto concreto de la casa. Dónde cae lo decide la escena; aquí solo se guarda.
public struct Mess: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var kind: MessKind
    public var stool: Stool
    public var size: Double
    public var at: Date
    public var room: RoomID
    public var x: Double?
    public var z: Double?
}

public struct GutEntry: Codable, Equatable, Sendable {
    public var at: Date
    public var kind: MessKind
    public var stool: Stool
    public var inToilet: Bool
}

/// Lo que lleva dentro. `bathroom` dice cuántas ganas tiene; `bowel`, qué parte de esas ganas viene de comer.
public struct GutState: Codable, Equatable, Sendable {
    public var bowel = 0.0
    /// Ya ha pedido ir y ya ha decidido si se atreve sola: una vez por cada apretón.
    public var asked = false
    public var decided = false
    public var toiletAt: Date?
    public var praised = false
    public var log: [GutEntry] = []

    public init() {}
}

extension HomeState {
    /// Suciedad de una estancia: el polvo acumulado más lo que hay en el suelo.
    public func dirt(_ room: RoomID, _ rules: Balance.GutRules) -> Double {
        min(100, dirt(room) + (messes ?? []).filter { $0.room == room }.reduce(0) { $0 + (rules.dirt[$1.kind.rawValue] ?? 0) * $1.size })
    }

    mutating func scrub() {
        roomDirt = [:]
        messes = nil
    }
}

extension GameEngine {
    public func dirt(_ save: GameSave, _ room: RoomID) -> Double { save.home.dirt(room, balance.gut) }

    func dirtiest(_ save: GameSave) -> Double { RoomID.allCases.map { dirt(save, $0) }.max() ?? 0 }

    /// Lo que hay en el suelo huele y ensucia más cuanto más tiempo pasa.
    func dirtRates(_ save: GameSave) -> [String: Double] {
        var out: [String: Double] = [:]
        for mess in save.home.messes ?? [] { out[mess.room.rawValue, default: 0] += balance.gut.smellPerHour[mess.kind.rawValue] ?? 0 }
        return out.filter { room, rate in rate > 0 && RoomID(rawValue: room).map { dirt(save, $0) < 100 - GameEngine.epsilon } ?? false }
    }

    /// Suciedades que abren una causa de malestar, ensucian el ambiente o despiertan una costumbre.
    var dirtThresholds: [Double] {
        balance.clinic.ailments.filter { $0.cause.kind == .dirt }.map(\.cause.limit) + [balance.vital.dirtyHome, 100]
            + balance.routine.habits.filter { $0.id == .tidy }.map(\.trigger)
    }

    /// Lo comido y bebido llega al final de su camino. Cuanto más pequeña, más deprisa.
    func swallow(_ pet: inout Pet, amount: Double, solid: Bool, at t: Date) {
        var rng = pet.rng
        let pace = balance.gut.pace[pet.stage.rawValue] ?? 1
        // En segundos enteros: la fecha se guarda y se lee sin perder precisión.
        let delay = (rng.nextDouble(in: balance.feeding.digestionMinMinutes...balance.feeding.digestionMaxMinutes) * 60 * pace).rounded()
        pet.digestion.append(DigestionEvent(id: rng.nextUUID(), dueAt: t.addingTimeInterval(delay), amount: amount, solid: solid))
        pet.rng = rng
    }

    func digest(_ pet: inout Pet, _ event: DigestionEvent) {
        pet.needs.bathroom = pet.needs.bathroom - event.amount
        guard event.solid ?? (event.amount >= 10) else { return }
        var gut = pet.gut ?? GutState()
        gut.bowel = min(gut.bowel + event.amount, 100 - pet.needs.bathroom)
        pet.gut = gut
    }

    private func stool(_ pet: Pet) -> Stool {
        let sweets = pet.recentMeals.filter { id in catalog.foods.first { $0.id == id }.map { balance.clinic.sweetCategories.contains($0.category) } ?? false }.count
        let upset = pet.clinic?.current.flatMap { $0.isUnwell ? ailment($0.ailment) : nil }?.cause.kind == .sweets
        if upset || sweets >= balance.gut.softSweets { return .soft }
        return pet.needs.hydration <= balance.gut.hardHydration ? .hard : .firm
    }

    /// Se alivia. Devuelve qué ha salido y deja dentro lo que no.
    func relieve(_ pet: inout Pet, inToilet: Bool, at t: Date) -> (kind: MessKind, stool: Stool, size: Double) {
        var gut = pet.gut ?? GutState()
        let bowel = min(gut.bowel, 100 - pet.needs.bathroom), kind: MessKind = bowel >= balance.gut.poopFrom ? .poop : .puddle
        let form = kind == .poop ? stool(pet) : .firm
        gut.bowel = kind == .puddle ? bowel : form == .hard ? bowel * balance.gut.hardLeft : 0
        pet.needs.bathroom = 100 - gut.bowel
        if form == .hard { pet.needs.comfort -= balance.gut.hardComfort }
        gut.asked = false
        gut.decided = false
        if inToilet { gut.toiletAt = t; gut.praised = false }
        gut.log = Array((gut.log + [GutEntry(at: t, kind: kind, stool: form, inToilet: inToilet)]).suffix(balance.gut.logMax))
        pet.gut = gut
        return (kind, form, kind == .poop ? (0.7 + bowel / 130).clamped(0.8, 1.4) : 1)
    }

    /// Ganas, decisión de ir sola y, si nadie la lleva, accidente en el suelo.
    func settleGut(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        guard var pet = save.pet else { return false }
        let value = pet.needs.bathroom
        var gut = pet.gut ?? GutState()
        let trained = pet.toiletTraining >= balance.toilet.autoUseTraining, blocked = save.home.toiletFull == true

        func goAlone() {
            _ = relieve(&pet, inToilet: true, at: t)
            // Hasta que aprende del todo se olvida de tirar de la cadena.
            if !trained {
                save.home.toiletFull = true
                pet.toiletTraining = (pet.toiletTraining + balance.gut.aloneTraining).clamped(0, 100)
            }
            pet.careProfile.bump("tidy")
            save.pet = pet
            ctx.note(t, "toiletAuto")
            ctx.events.append(.usedToilet)
        }

        if value <= balance.toilet.accidentThreshold + GameEngine.epsilon {
            if trained, !blocked { goAlone(); return true }
            let out = relieve(&pet, inToilet: false, at: t)
            pet.needs.hygiene -= balance.toilet.accidentHygieneCost
            var messes = save.home.messes ?? []
            messes.append(Mess(id: pet.rng.nextUUID(), kind: out.kind, stool: out.stool, size: out.size, at: t, room: pet.room, x: nil, z: nil))
            // Con el suelo lleno ya no caben más sitios: lo que sobra se queda como suciedad.
            if messes.count > balance.gut.maxMesses {
                messes.removeFirst()
                save.home.roomDirt[pet.room.rawValue] = (save.home.dirt(pet.room) + balance.toilet.accidentRoomDirt).clamped(0, 100)
            }
            save.home.messes = messes
            save.pet = pet
            ctx.note(t, "accident")
            ctx.events.append(.accident(room: pet.room))
            return true
        }
        guard !pet.sleep.isAsleep else { return false }
        if !gut.decided, value <= balance.gut.urgent + GameEngine.epsilon {
            gut.decided = true
            pet.gut = gut
            var rng = pet.rng
            let dares = rng.nextDouble() * 100 < pet.toiletTraining || trained
            pet.rng = rng
            if dares, !blocked { goAlone() } else { save.pet = pet }
            return true
        }
        if !gut.asked, value <= balance.toilet.signalThreshold + GameEngine.epsilon {
            gut.asked = true
            pet.gut = gut
            save.pet = pet
            ctx.events.append(.urge)
            return true
        }
        return false
    }

    /// Un gesto de limpieza sobre una cosa concreta. Una caca blanda o vieja deja mancha, y la mancha se frota aparte.
    func cleanMess(_ id: UUID, _ save: inout GameSave, at now: Date, tz: TimeZone, events: inout [GameEvent]) throws {
        guard var messes = save.home.messes, let index = messes.firstIndex(where: { $0.id == id }) else { throw GameError.notNeeded }
        let mess = messes[index]
        if mess.kind == .poop {
            save.home.compost = min(balance.gut.compostMax, (save.home.compost ?? 0) + 1)
            events.append(.messScooped(id: id.uuidString))
        }
        if mess.kind == .poop, mess.stool == .soft || now.timeIntervalSince(mess.at) >= balance.gut.stainMinutes * 60 {
            messes[index].kind = .stain
            save.home.messes = messes
            return
        }
        messes.remove(at: index)
        save.home.messes = messes.isEmpty ? nil : messes
        if mess.kind != .poop { events.append(.messWiped(id: id.uuidString)) }
        save.pet?.careProfile.bump("tidy")
        if var pet = save.pet { practice(.tidy, &pet, at: now); save.pet = pet }
        careXP(&save, category: "clean", meaningful: true, now: now, tz: tz, events: &events)
        train(.clean, by: 0.6, &save, at: now, tz: tz, events: &events)
        if messes.isEmpty { events.append(.roomCleaned(mess.room)) }
    }

    /// La caricia justo después de usar el baño enseña más que la que llega tarde.
    func praise(_ pet: inout Pet, at now: Date) -> Bool {
        guard var gut = pet.gut, !gut.praised, let at = gut.toiletAt, now.timeIntervalSince(at) <= balance.gut.praiseMinutes * 60,
              pet.toiletTraining < balance.toilet.autoUseTraining else { return false }
        gut.praised = true
        pet.gut = gut
        pet.toiletTraining = (pet.toiletTraining + balance.gut.praiseTraining).clamped(0, 100)
        return true
    }
}
