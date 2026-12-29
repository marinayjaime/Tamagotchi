#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Reconciliación temporal por tramos. Entre dos fronteras consecutivas todas las tasas son constantes,
/// así que el resultado no depende de en cuántos bloques se calcule la ausencia.
struct SimContext {
    let tz: TimeZone
    var events: [GameEvent] = []
    var away: [AwayItem] = []

    mutating func note(_ at: Date, _ kind: String, _ params: [String: String] = [:]) {
        away.append(AwayItem(at: at, kind: kind, params: params))
    }
}

struct SegmentRates {
    var needs: [NeedKind: Double] = [:]   // puntos por hora
    var dirt: [String: Double] = [:]      // suciedad por hora en cada estancia
    var development: Double = 0           // segundos de desarrollo por segundo real
    var asleep = false
    var tracksCare = false
}

extension GameEngine {
    static let epsilon = 1e-6
    static let basics: [NeedKind] = [.satiety, .hydration, .energy, .hygiene]

    /// Avanza la simulación hasta `now`. Si el reloj retrocede, no otorga nada y registra la anomalía.
    @discardableResult
    public func reconcile(_ save: inout GameSave, to now: Date, timeZone: TimeZone) -> [GameEvent] {
        guard now.timeIntervalSince1970.isFinite else { return [] }
        if now < save.lastSimulatedAt {
            // Una partida de antes se adapta también cuando su reloj va por delante de este.
            if cozy != nil, save.cozy == nil, save.pet != nil { adopt(&save, at: save.lastSimulatedAt) }
            paintHome(&save); returnBasket(&save)
            let gap = save.lastSimulatedAt.timeIntervalSince(now)
            // Pequeños desajustes (<2 s) son ruido del sistema; lo demás se anota sin castigo.
            if gap > 2, save.clockAnomalies.last?.detectedAt != now {
                save.clockAnomalies.append(ClockAnomaly(detectedAt: now, expectedAtLeast: save.lastSimulatedAt))
                if save.clockAnomalies.count > balance.limits.anomaliesMax {
                    save.clockAnomalies.removeFirst(save.clockAnomalies.count - balance.limits.anomaliesMax)
                }
                return [.clockAnomaly]
            }
            return []
        }
        // También la partida de siempre, con el reloj en hora: la casa pasa a su lámina la primera vez que se abre.
        if save.cozy != nil { paintHome(&save); returnBasket(&save) }
        let start = save.lastSimulatedAt, needsBefore = save.pet?.hasHatched == true ? save.pet?.needs : nil
        save.timeZoneID = timeZone.identifier
        var ctx = SimContext(tz: timeZone)
        advance(&save, to: now, &ctx)
        save.lastSimulatedAt = now
        if save.mortalSince == nil { save.mortalSince = now }
        if now > save.maxObservedTime { save.maxObservedTime = now }
        if cozy == nil { updateGoals(&save, at: now, tz: timeZone, caretaker: [], background: ctx.events, events: &ctx.events) }

        let gap = now.timeIntervalSince(start)
        let dropped = NeedKind.allCases.contains { kind in
            guard let before = needsBefore, let after = save.pet?.needs else { return false }
            return before[kind] - after[kind] >= balance.absence.awayReportMinDrop
        }
        if gap >= balance.absence.awayReportMinMinutes * 60, !ctx.away.isEmpty || dropped {
            let previous = save.awayReport
            let items = (previous?.items ?? []) + ctx.away
            let before = needsBefore.map { needs in Dictionary(uniqueKeysWithValues: NeedKind.allCases.map { ($0.rawValue, needs[$0]) }) }
            save.awayReport = AwayReport(from: previous?.from ?? start, to: now, items: GameEngine.summarize(items), before: previous?.before ?? before)
        }
        return ctx.events
    }

    /// Reduce la lista de sucesos de una ausencia a un máximo de cinco, por relevancia y sin repetir tipo.
    static func summarize(_ items: [AwayItem]) -> [AwayItem] {
        let priority = ["hatched", "died", "grave", "survived", "evolved", "caretaker", "stage", "accident", "critical", "unwell", "recovered",
                        "order", "project", "guest", "outing", "habit.tidy", "habit.eat", "habit.drink", "habit.brush", "toiletAuto", "sleptNight", "selfPlay", "napped", "woke"]
        var byKind: [String: (item: AwayItem, count: Int)] = [:]
        for item in items {
            if let existing = byKind[item.kind] {
                byKind[item.kind] = (item, existing.count + 1)
            } else {
                byKind[item.kind] = (item, 1)
            }
        }
        var result: [AwayItem] = []
        for kind in priority {
            guard let entry = byKind[kind] else { continue }
            var item = entry.item
            if let stored = item.params["count"], let n = Int(stored) {
                item.params["count"] = String(max(n, entry.count))
            } else {
                item.params["count"] = String(entry.count)
            }
            result.append(item)
            if result.count == 5 { break }
        }
        return result.sorted { $0.at < $1.at } + lifeSummary(items)
    }

    /// Lo que ha hecho por su cuenta, sumado por actividad y resultado: primero lo que deja algo.
    private static func lifeSummary(_ items: [AwayItem]) -> [AwayItem] {
        let order = ["build", "harvest", "cook", "paint", "sow", "gather", "water", "compost", "weed", "till", "sweep"]
        var merged: [String: AwayItem] = [:]
        for item in items where item.kind.hasPrefix("life.") {
            let id = String(item.kind.dropFirst(5)), key = ["harvest", "cook", "build"].contains(id) ? item.kind + ":" + (item.params["what"] ?? "") : item.kind
            var next = item
            if let old = merged[key] {
                for name in ["count", "minutes", "amount"] {
                    let fallback = name == "count" ? 1 : 0
                    next.params[name] = String((Int(old.params[name] ?? "") ?? fallback) + (Int(item.params[name] ?? "") ?? fallback))
                }
                if id == "build" { next.params["amount"] = item.params["amount"] }
            } else if next.params["count"] == nil { next.params["count"] = "1" }
            merged[key] = next
        }
        func rank(_ item: AwayItem) -> Int { order.firstIndex(of: String(item.kind.dropFirst(5))) ?? order.count }
        func minutes(_ item: AwayItem) -> Int { Int(item.params["minutes"] ?? "") ?? 0 }
        return Array(merged.sorted { rank($0.value) != rank($1.value) ? rank($0.value) < rank($1.value) : minutes($0.value) != minutes($1.value) ? minutes($0.value) > minutes($1.value) : $0.key < $1.key }.map(\.value).prefix(7))
    }

    func advance(_ save: inout GameSave, to target: Date, _ ctx: inout SimContext) {
        var t = save.lastSimulatedAt
        var iterations = 0
        settle(&save, at: t, &ctx)
        while t < target {
            iterations += 1
            if iterations > 500_000 { break }
            let rates = segmentRates(save, at: t, ctx.tz)
            var boundary = nextBoundary(save, at: t, rates: rates, limit: target, ctx.tz)
            if boundary <= t { boundary = min(target, t.addingTimeInterval(0.001)) }
            integrate(&save, from: t, to: boundary, rates)
            t = boundary
            settle(&save, at: t, &ctx)
        }
    }

    // MARK: Tasas del tramo

    func segmentRates(_ save: GameSave, at t: Date, _ tz: TimeZone) -> SegmentRates {
        var rates = SegmentRates()
        guard let pet = save.pet, pet.hasHatched, save.pause == nil else { return rates }
        if cozy != nil { rates.development = 1; rates.asleep = pet.sleep.isAsleep; rates.tracksCare = true; return rates }
        guard pet.status != .dead else { return rates }
        let criticalHealth = pet.needs.health <= balance.needs.criticalThreshold + GameEngine.epsilon
        rates.development = criticalHealth ? balance.health.developmentRateWhenCritical : 1
        guard pet.status == .active else { return rates }

        rates.asleep = pet.sleep.isAsleep
        rates.tracksCare = true
        let mode = save.settings.careMode
        let stageMult = balance.needs.stageMultiplier[pet.stage.rawValue] ?? 1
        let modeMult = balance.needs.modeMultiplier[mode.rawValue] ?? 1
        let slowAt = save.lastInteractionAt.addingTimeInterval(balance.needs.absenceSlowdownAfterHours * 3600)
        let absenceMult = t >= slowAt ? balance.needs.absenceDecayMultiplier : 1
        let perk = form(of: pet)?.perk

        for kind in NeedKind.allCases where kind != .health {
            var decay = (balance.needs.decayPerHour[kind.rawValue] ?? 0) * stageMult * modeMult * absenceMult
            if let perk, perk.need == kind { decay *= perk.decayMultiplier }
            decay *= ailmentDrain(pet, kind) * linkedDrain(save, pet, kind)
            switch kind {
            // Una estancia bien puesta también cuida: baño, salón, cocina, cuarto de juegos e invernadero.
            case .social: decay *= talent(.socialDecay, pet)
            case .hygiene: decay *= talent(.hygieneDecay, pet) * roomRelief("bathroom", save)
            case .comfort: decay *= talent(.comfortDecay, pet) * roomRelief("living", save)
            case .satiety: decay *= roomRelief("kitchen", save)
            case .stimulation: decay *= roomRelief("playroom", save)
            case .happiness: decay *= roomRelief("greenhouse", save)
            case .bathroom: decay *= talent(.bathroomDecay, pet)
            default: break
            }
            var rate = -decay
            if pet.sleep.isAsleep {
                rate = -decay * (balance.needs.sleepDecayMultiplier[kind.rawValue] ?? 0.3)
                if kind == .energy {
                    rate = (pet.sleep.kind == .night ? balance.sleep.nightEnergyPerHour : balance.sleep.napEnergyPerHour) * talent(.sleepEnergy, pet) * roomBoost("bedroom", save)
                } else if kind == .comfort {
                    rate = balance.sleep.comfortPerHour * talent(.sleepComfort, pet)
                }
            }
            let value = pet.needs[kind]
            if rate < 0 {
                let floor = mode == .serene ? balance.needs.sereneFloor : 0
                if value <= floor + GameEngine.epsilon { rate = 0 }
            } else if rate > 0, value >= 100 - GameEngine.epsilon {
                rate = 0
            }
            rates.needs[kind] = rate
        }

        rates.needs[.health] = healthRate(save, pet, at: t)
        rates.dirt = dirtRates(save)
        return rates
    }

    // MARK: Fronteras

    func sleepAllowedAt(_ save: GameSave, _ pet: Pet) -> Date {
        let afterInteraction = save.lastInteractionAt.addingTimeInterval(600)
        if let override = pet.sleep.awakeOverrideUntil { return max(override, afterInteraction) }
        return afterInteraction
    }

    func nextBoundary(_ save: GameSave, at t: Date, rates: SegmentRates, limit: Date, _ tz: TimeZone) -> Date {
        var best = limit
        func consider(_ date: Date?) {
            if let date, date > t, date < best { best = date }
        }
        consider(save.pause?.endsAt)
        guard let pet = save.pet else { return best }
        if let egg = pet.egg { consider(egg.hatchDueAt); return best }
        guard save.pause == nil else { return best }

        // Etapa siguiente.
        if rates.development > 0, let next = balance.nextStage(after: pet.stage) {
            let remaining = next.threshold - pet.developmentSeconds
            if remaining > 0 { consider(t.addingTimeInterval(remaining / rates.development)) }
        }
        guard pet.status == .active else { return best }
        if cozy != nil {
            for date in lifeBoundaries(save) + cozyBoundaries(save, at: t, tz) { consider(date) }
            consider(save.home.dwelling?.work?.endsAt)
            consider(GameEngine.nextTimeOfDay(save.settings.wakeMinutes, after: t, tz))
            consider(GameEngine.nextTimeOfDay(save.settings.bedtimeMinutes, after: t, tz))
            if !pet.sleep.isAsleep { consider(sleepAllowedAt(save, pet)) }
            return best
        }

        let mode = save.settings.careMode
        consider(save.lastInteractionAt.addingTimeInterval(balance.needs.absenceSlowdownAfterHours * 3600))
        if mode == .serene {
            consider(save.nextAutoCareAt)
        }
        if let riskSince = pet.riskSince {
            consider(riskSince.addingTimeInterval((balance.health.riskGraceHours[mode.rawValue] ?? 3) * 3600))
        }
        for event in pet.digestion { consider(event.dueAt) }
        for date in clinicBoundaries(pet) { consider(date) }
        for date in routineBoundaries(pet) { consider(date) }
        for date in lifeBoundaries(save) { consider(date) }
        for date in skyBoundaries(save, at: t, tz) { consider(date) }
        for date in villageBoundaries(save) { consider(date) }
        if let until = save.outings?.now?.until { consider(until) }
        consider(save.home.dwelling?.work?.endsAt)
        if let last = pet.lastSelfPlayAt {
            consider(last.addingTimeInterval(balance.autonomy.selfPlayCooldownHours * 3600))
        }

        // Sueño.
        if pet.sleep.isAsleep {
            if pet.sleep.kind == .night, let since = pet.sleep.since {
                consider(GameEngine.nextTimeOfDay(save.settings.wakeMinutes, after: since, tz))
            } else {
                consider(GameEngine.nextTimeOfDay(save.settings.bedtimeMinutes, after: t, tz))
            }
        } else {
            consider(GameEngine.nextTimeOfDay(save.settings.bedtimeMinutes, after: t, tz))
            consider(sleepAllowedAt(save, pet))
        }

        for (room, rate) in rates.dirt {
            guard let value = RoomID(rawValue: room).map({ dirt(save, $0) }) else { continue }
            for threshold in dirtThresholds where threshold - value > GameEngine.epsilon { consider(t.addingTimeInterval((threshold - value) / rate * 3600)) }
        }

        // Cruces de umbral con tasas constantes.
        for kind in NeedKind.allCases {
            guard let rate = rates.needs[kind], rate != 0 else { continue }
            let value = pet.needs[kind]
            var thresholds: [Double] = [0, 100, balance.needs.criticalThreshold, balance.needs.attentionThreshold,
                                        balance.needs.criticalThreshold + 5]
            thresholds.append(contentsOf: clinicThresholds(kind))
            thresholds.append(contentsOf: routineThresholds(kind))
            if mode == .serene {
                thresholds.append(kind == .health ? balance.needs.sereneHealthFloor : balance.needs.sereneFloor)
            }
            switch kind {
            case .energy:
                thresholds.append(balance.sleep.napWakeEnergy)
                if let nap = balance.sleep.autoNapThreshold[pet.stage.rawValue] { thresholds.append(nap) }
            case .bathroom:
                thresholds.append(balance.toilet.accidentThreshold)
                thresholds.append(balance.toilet.signalThreshold)
                thresholds.append(balance.gut.urgent)
            case .stimulation:
                thresholds.append(balance.autonomy.selfPlayThreshold)
            case .health:
                thresholds += [balance.vital.graveBelow, balance.vital.graveExit, balance.vital.ailmentFloor]
            default:
                break
            }
            for threshold in thresholds {
                let distance = threshold - value
                if (rate < 0 && distance < -GameEngine.epsilon) || (rate > 0 && distance > GameEngine.epsilon) {
                    consider(t.addingTimeInterval(distance / rate * 3600))
                }
            }
        }
        return best
    }

    // MARK: Integración

    func integrate(_ save: inout GameSave, from: Date, to: Date, _ rates: SegmentRates) {
        let dt = to.timeIntervalSince(from)
        guard dt > 0, var pet = save.pet, pet.hasHatched else { return }
        let before = pet.needs.wellbeing
        for (kind, rate) in rates.needs where rate != 0 {
            var value = pet.needs[kind] + rate * dt / 3600
            // Ajuste a umbrales para que el cruce quede registrado con exactitud.
            for threshold in [0, 100, balance.needs.criticalThreshold, balance.needs.attentionThreshold] {
                if abs(value - threshold) < 1e-7 { value = threshold }
            }
            pet.needs[kind] = value
        }
        for (room, rate) in rates.dirt { save.home.roomDirt[room] = min(100, (save.home.roomDirt[room] ?? 0) + rate * dt / 3600) }
        pet.developmentSeconds += rates.development * dt
        // Mientras le queden cosas por vivir en esta etapa, el tiempo de la siguiente no corre.
        if let next = balance.nextStage(after: pet.stage), pet.developmentSeconds > next.threshold, !hasGrown(save) { pet.developmentSeconds = next.threshold }
        if rates.tracksCare {
            pet.careProfile.wellbeingIntegral += (before + pet.needs.wellbeing) / 2 * dt
            pet.careProfile.seconds += dt
            if rates.asleep { pet.careProfile.bump("sleepSeconds", by: dt) }
        }
        save.pet = pet
    }

    // MARK: Sucesos instantáneos en una frontera

    /// Aplica todo lo que corresponde al instante `t` hasta que el estado queda estable.
    func settle(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) {
        for _ in 0..<24 {
            if !settleOnce(&save, at: t, &ctx) { break }
        }
    }

    private func settleOnce(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) -> Bool {
        if let pause = save.pause, let end = pause.endsAt, t >= end {
            save.pause = nil
            save.lastInteractionAt = max(save.lastInteractionAt, end)
            refreshAutoCare(&save)
            ctx.events.append(.pauseEnded)
            return true
        }
        if cozy != nil, save.cozy == nil { adopt(&save, at: t); paintHome(&save); return true }
        if settleHome(&save, at: t, &ctx) { return true }
        guard var pet = save.pet else { return false }

        // Eclosión: una sola vez, en el instante previsto aunque la app estuviera cerrada.
        if let egg = pet.egg {
            guard t >= egg.hatchDueAt else { return false }
            hatch(&save, at: egg.hatchDueAt, &ctx)
            return true
        }
        guard save.pause == nil else { return false }
        if settleSky(&save, at: t, ctx.tz) { return true }

        // Cambio de etapa y posible evolución.
        if let next = balance.nextStage(after: pet.stage), pet.developmentSeconds >= next.threshold - 1e-6, hasGrown(save) {
            changeStage(&save, to: next.stage, at: t, &ctx)
            return true
        }
        guard pet.status == .active else { return false }
        if cozy != nil { return settleCalm(&save, pet, at: t, &ctx) }
        let mode = save.settings.careMode

        // Digestión pendiente.
        if let index = pet.digestion.firstIndex(where: { $0.dueAt <= t }) {
            let event = pet.digestion.remove(at: index)
            digest(&pet, event)
            save.pet = pet
            return true
        }

        // Ganas, baño y accidentes.
        if settleGut(&save, at: t, &ctx) { return true }

        // Cuidador automático del modo sereno.
        if mode == .serene, let due = save.nextAutoCareAt, t >= due {
            let level = balance.absence.autoCareRestoreTo
            for kind in [NeedKind.satiety, .hydration, .hygiene, .happiness, .social, .bathroom, .comfort] {
                pet.needs[kind] = max(pet.needs[kind], level)
            }
            save.home.scrub()
            save.pet = pet
            save.nextAutoCareAt = due.addingTimeInterval(balance.absence.autoCareAfterHours * 3600)
            journal(&save, at: due, "caretaker")
            ctx.note(due, "caretaker")
            ctx.events.append(.caretakerHelped)
            return true
        }

        // Estado grave y muerte.
        if settleVital(&save, at: t, &ctx) { return true }

        // Sueño.
        let night = isNight(t, ctx.tz, save.settings)
        if pet.sleep.isAsleep {
            if pet.sleep.kind == .night {
                if let since = pet.sleep.since,
                   t >= GameEngine.nextTimeOfDay(save.settings.wakeMinutes, after: since, ctx.tz) {
                    pet.sleep.isAsleep = false
                    pet.sleep.since = nil
                    pet.sleep.awakeOverrideUntil = nil
                    pet.careProfile.bump("nights")
                    save.pet = pet
                    ctx.note(t, "sleptNight")
                    ctx.events.append(.wokeUp(automatic: true))
                    return true
                }
            } else if night {
                // La siesta que alcanza la hora de dormir se convierte en sueño nocturno.
                pet.sleep.kind = .night
                pet.sleep.since = t
                save.pet = pet
                return true
            } else if pet.needs.energy >= balance.sleep.napWakeEnergy - GameEngine.epsilon {
                pet.sleep.isAsleep = false
                pet.sleep.since = nil
                pet.sleep.lastNapEndedAt = t
                save.pet = pet
                ctx.note(t, "napped")
                ctx.events.append(.wokeUp(automatic: true))
                return true
            }
        } else {
            if night, t >= sleepAllowedAt(save, pet) {
                pet.sleep = SleepState(isAsleep: true, kind: .night, since: t)
                pet.room = .den
                save.pet = pet
                ctx.events.append(.fellAsleep(kind: .night, automatic: true))
                return true
            }
            if !night, let threshold = balance.sleep.autoNapThreshold[pet.stage.rawValue],
               pet.needs.energy <= threshold + GameEngine.epsilon, t >= sleepAllowedAt(save, pet) {
                var sleep = SleepState(isAsleep: true, kind: .nap, since: t)
                sleep.lastNapEndedAt = pet.sleep.lastNapEndedAt
                pet.sleep = sleep
                pet.room = .den
                save.pet = pet
                ctx.events.append(.fellAsleep(kind: .nap, automatic: true))
                return true
            }
        }

        // Autonomía: si se aburre y está despierto, se entretiene solo de vez en cuando.
        if !pet.sleep.isAsleep, pet.stage >= balance.autonomy.selfPlayMinStage,
           pet.needs.stimulation <= balance.autonomy.selfPlayThreshold + GameEngine.epsilon,
           pet.needs.energy > balance.play.minEnergy,
           pet.lastSelfPlayAt.map({ t >= $0.addingTimeInterval(balance.autonomy.selfPlayCooldownHours * 3600) }) ?? true {
            pet.needs.stimulation += balance.autonomy.selfPlayStimulation
            pet.needs.happiness += balance.autonomy.selfPlayHappiness
            pet.lastSelfPlayAt = t
            pet.traits.nudge(.independence, by: 0.05)
            save.pet = pet
            ctx.note(t, "selfPlay")
            ctx.events.append(.playedAlone)
            return true
        }

        // Costumbres aprendidas: van antes que los malestares, porque los previenen.
        if settleHabits(&save, at: t, &ctx) { return true }

        // Malestares ficticios: aparecen y se pasan por causas visibles.
        if settleClinic(&save, at: t, &ctx) { return true }

        // Factor de riesgo para la salud.
        let atRisk = GameEngine.basics.contains { pet.needs[$0] <= balance.needs.criticalThreshold + GameEngine.epsilon }
        if atRisk, pet.riskSince == nil {
            pet.riskSince = t
            save.pet = pet
            return true
        }
        if !atRisk, pet.riskSince != nil {
            pet.riskSince = nil
            save.pet = pet
            return true
        }

        // Eventos de cuidado: se abren una vez al entrar en crítico y se cierran al recuperarse.
        for kind in NeedKind.allCases {
            let value = pet.needs[kind]
            let openIndex = pet.careEvents.firstIndex { $0.need == kind && $0.resolvedAt == nil }
            if value <= balance.needs.criticalThreshold + GameEngine.epsilon, openIndex == nil {
                pet.careEvents.append(CareEvent(id: save.rng.nextUUID(), need: kind, startedAt: t, resolvedAt: nil))
                if pet.careEvents.count > 40 { pet.careEvents.removeFirst(pet.careEvents.count - 40) }
                save.pet = pet
                ctx.note(t, "critical", ["need": kind.rawValue])
                ctx.events.append(.needBecameCritical(kind))
                return true
            }
            if let openIndex, value >= balance.needs.criticalThreshold + 5 - GameEngine.epsilon {
                pet.careEvents[openIndex].resolvedAt = t
                save.pet = pet
                ctx.events.append(.needRecovered(kind))
                return true
            }
        }
        // Su vida: huerto, oficios y aficiones.
        if settleOuting(&save, at: t, &ctx) { return true }
        if settleVillage(&save, at: t, &ctx) { return true }
        if !isOut(save), settleLife(&save, at: t, &ctx) { return true }
        // Lo último: una escena espontánea, cuando no hay nada más importante.
        return settleScene(&save, at: t, &ctx)
    }

    /// Dormir de noche, salir, recibir y entretenerse. Sin necesidades ni nada que atender.
    private func settleCalm(_ save: inout GameSave, _ was: Pet, at t: Date, _ ctx: inout SimContext) -> Bool {
        var pet = was
        if pet.needs != GameEngine.calm { pet.needs = GameEngine.calm; save.pet = pet; return true }
        if settleCozy(&save, at: t, &ctx) { return true }
        // Durante la llegada nadie se duerme a mitad de una escena.
        guard save.cozy?.intro == .done else { return false }
        let night = isNight(t, ctx.tz, save.settings)
        if pet.sleep.isAsleep {
            guard !night || pet.sleep.kind == .nap else { return false }
            pet.sleep.isAsleep = false; pet.sleep.since = nil; pet.sleep.awakeOverrideUntil = nil
            pet.careProfile.bump("nights")
            save.pet = pet
            ctx.events.append(.wokeUp(automatic: true))
            return true
        }
        if night, save.cozy?.away == nil, t >= sleepAllowedAt(save, pet) {
            pet.sleep = SleepState(isAsleep: true, kind: .night, since: t)
            pet.room = .den
            pet.life?.doing = nil
            save.pet = pet
            ctx.events.append(.fellAsleep(kind: .night, automatic: true))
            return true
        }
        return save.cozy?.away == nil && settleLife(&save, at: t, &ctx)
    }

    func refreshAutoCare(_ save: inout GameSave) {
        if save.settings.careMode == .serene, save.pet?.hasHatched == true {
            save.nextAutoCareAt = save.lastInteractionAt.addingTimeInterval(balance.absence.autoCareAfterHours * 3600)
        } else {
            save.nextAutoCareAt = nil
        }
    }

    private func hatch(_ save: inout GameSave, at t: Date, _ ctx: inout SimContext) {
        guard var pet = save.pet, pet.egg != nil else { return }
        let neonatal = catalog.forms(tier: .neonatal, lineage: pet.lineage).first { $0.lineage != "any" }
        pet.egg = nil
        pet.bornAt = t
        pet.stage = .newborn
        pet.stageStartedAt = t
        pet.formID = neonatal?.id
        pet.developmentSeconds = 0
        var needs = Needs(all: 80)
        needs.satiety = 55
        needs.hydration = 55
        needs.health = 100
        needs.bathroom = balance.gut.hatchBathroom
        needs.energy = 75
        pet.needs = needs
        pet.gut = GutState()
        pet.gut?.bowel = balance.gut.hatchBowel
        pet.careProfile = CareProfile()
        pet.evolutionHistory.append(EvolutionRecord(at: t, fromFormID: nil, toFormID: neonatal?.id ?? "", stage: .newborn))
        save.pet = pet
        refreshAutoCare(&save)
        journal(&save, at: t, "born", ["name": pet.name, "form": neonatal?.id ?? "", "lineage": pet.lineage.rawValue])
        if cozy == nil { moment(&save, at: t, "hatched", ["form": neonatal?.id ?? ""]) }
        ctx.note(t, "hatched")
        ctx.events.append(.hatched(formID: neonatal?.id ?? ""))
    }

    private func changeStage(_ save: inout GameSave, to stage: LifeStage, at t: Date, _ ctx: inout SimContext) {
        guard var pet = save.pet else { return }
        let previousTier = FormTier.tier(for: pet.stage)
        pet.stage = stage
        pet.stageStartedAt = t
        save.pet = pet
        ctx.events.append(.stageChanged(stage))
        journal(&save, at: t, "stage", ["stage": stage.rawValue])

        if let tier = FormTier.tier(for: stage), tier != previousTier {
            let oldForm = pet.formID
            var rng = pet.rng
            let chosen = EvolutionEngine.choose(for: pet, toward: tier, catalog: catalog, balance: balance, rng: &rng)
            pet.rng = rng
            if let chosen {
                pet.formID = chosen.id
                pet.evolutionHistory.append(EvolutionRecord(at: t, fromFormID: oldForm, toFormID: chosen.id, stage: stage))
                pet.careProfile = CareProfile()
                save.pet = pet
                journal(&save, at: t, "evolved", ["from": oldForm ?? "", "to": chosen.id])
                moment(&save, at: t, "evolved", ["from": oldForm ?? "", "to": chosen.id, "stage": stage.rawValue])
                ctx.note(t, "evolved", ["to": chosen.id])
                ctx.events.append(.evolved(from: oldForm, to: chosen.id))
                var events: [GameEvent] = []
                grantXP(balance.xp.evolution, &save, at: t, events: &events)
                ctx.events.append(contentsOf: events)
                return
            }
            save.pet = pet
        }
        if cozy == nil { moment(&save, at: t, "stageGrew", ["stage": stage.rawValue]) }
        ctx.note(t, "stage", ["stage": stage.rawValue])
        var events: [GameEvent] = []
        grantXP(balance.xp.milestone, &save, at: t, events: &events)
        ctx.events.append(contentsOf: events)
    }
}
