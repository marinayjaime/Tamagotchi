import XCTest
@testable import GameCore

final class EvolutionTests: XCTestCase {
    func testCatalogHasPlannedFormCounts() throws {
        let catalog = try Catalog.load()
        XCTAssertEqual(catalog.forms.filter { $0.tier == .neonatal }.count, 3)
        XCTAssertEqual(catalog.forms.filter { $0.tier == .infantile }.count, 6)
        XCTAssertEqual(catalog.forms.filter { $0.tier == .juvenile }.count, 9)
        XCTAssertEqual(catalog.forms.filter { $0.tier == .adult }.count, 12)
        XCTAssertEqual(catalog.forms.filter { $0.tier == .special }.count, 3)
    }

    func testStagesAdvanceOnScheduleAndEvolveAtTierChanges() throws {
        var h = try Harness(mode: .serene)
        h.hatch()
        XCTAssertEqual(h.pet.stage, .newborn)
        XCTAssertEqual(h.pet.formID, "brumin")
        h.advance(2 * hour + 300)
        XCTAssertEqual(h.pet.stage, .baby)
        XCTAssertEqual(h.pet.formID, "brumin", "bebé conserva la forma neonatal")
        h.advance(day)
        XCTAssertEqual(h.pet.stage, .child)
        XCTAssertTrue(["hojuelo", "musguito"].contains(h.pet.formID!))
        h.advance(26 * day)
        XCTAssertEqual(h.pet.stage, .youngAdult)
        XCTAssertEqual(h.pet.evolutionHistory.count, 4, "neonatal, infantil, juvenil y adulta")
        XCTAssertEqual(h.engine.catalog.form(h.pet.formID!)!.tier, .adult)
        h.advance(30 * day)
        XCTAssertEqual(h.pet.stage, .adult)
        XCTAssertEqual(h.pet.evolutionHistory.count, 4)
        // Cada transición ocurre en orden y deja su registro.
        XCTAssertEqual(h.save.journal.filter { $0.kind == "evolved" }.count, 3)
        XCTAssertEqual(h.pet.evolutionHistory.map(\.stage), [.newborn, .child, .juvenile, .youngAdult])
    }

    func testEvolutionIsFixedAndCannotBeRerolled() throws {
        var a = try Harness(seed: 21)
        a.hatch()
        a.advance(day - 600)
        let beforeEvolution = a.save
        var outcomes = Set<String>()
        for attempt in 0..<8 {
            var copy = a
            copy.save = beforeEvolution
            // Reabrir en momentos distintos no cambia la forma resultante.
            copy.advance(1200 + Double(attempt) * 977)
            outcomes.insert(copy.pet.formID!)
        }
        XCTAssertEqual(outcomes.count, 1, "cerrar y reabrir no permite elegir otra evolución")
    }

    func testDifferentCareLeadsToDifferentForms() throws {
        // Dos criaturas con el mismo genotipo y cuidados opuestos.
        func raise(active: Bool) throws -> String {
            var h = try Harness(seed: 77, mode: .standard)
            h.hatch()
            for step in 0..<46 {
                h.advance(30 * 60)
                guard h.pet.stage < .child else { break }
                if h.pet.sleep.isAsleep { continue }
                if active {
                    if h.pet.stage >= .baby { _ = h.attempt(.playWithToy(toyID: "ovillo_musgo")) }
                    if step % 2 == 0 { _ = h.attempt(.feed(foodID: step % 4 == 0 ? "bayas_silvestres" : "papilla_valle")) }
                    _ = h.attempt(.giveWater)
                } else {
                    _ = h.attempt(.caress)
                    if step % 3 == 0 { _ = h.attempt(.feed(foodID: "papilla_valle")); _ = h.attempt(.giveWater) }
                    if step % 5 == 0 { _ = h.attempt(.bath(quality: 1)) }
                    if h.pet.needs.energy < 70 { _ = h.attempt(.startSleep) }
                }
            }
            h.advance(day)
            return h.pet.formID!
        }
        XCTAssertNotEqual(try raise(active: true), try raise(active: false),
                          "cuidados distintos producen formas distintas")
    }

    /// Todas las formas declaradas deben poder alcanzarse con algún perfil de crianza.
    func testEveryFormIsReachable() throws {
        let engine = try GameEngine.standard()
        var reached = Set<String>()
        var rng = SeededRNG(seed: 2027)
        for form in engine.catalog.forms where form.tier == .neonatal { reached.insert(form.id) }
        let tiers: [FormTier] = [.infantile, .juvenile, .adult]
        for sample in 0..<6000 {
            let lineage = Lineage.allCases[sample % 3]
            var h = try Harness(seed: rng.nextUInt64(), lineage: lineage)
            h.hatch()
            var pet = h.pet
            for tier in tiers {
                // Perfil de crianza sintético y variado.
                var profile = CareProfile()
                profile.seconds = 1000
                profile.wellbeingIntegral = rng.nextDouble(in: 35...98) * 1000
                for key in ["feed", "play", "affection", "bath", "tidy"] {
                    profile.counts[key] = rng.chance(0.3) ? 0 : rng.nextDouble(in: 0...40)
                }
                profile.counts["sleepSeconds"] = rng.nextDouble(in: 200...520)
                profile.foodsTried = (0..<rng.nextInt(in: 1...12)).map { "f\($0)" }
                profile.nightInteractions = rng.nextDouble(in: 0...30)
                profile.dayInteractions = rng.nextDouble(in: 0...30)
                pet.careProfile = profile
                pet.bondXP = rng.nextDouble(in: 0...900)
                for kind in TraitKind.allCases { pet.traits[kind] = rng.nextDouble(in: 15...85) }
                var petRNG = pet.rng
                guard let chosen = EvolutionEngine.choose(for: pet, toward: tier, catalog: engine.catalog,
                                                          balance: engine.balance, rng: &petRNG) else {
                    XCTFail("sin forma para \(tier)")
                    return
                }
                pet.rng = petRNG
                pet.formID = chosen.id
                reached.insert(chosen.id)
            }
        }
        let missing = engine.catalog.forms.map(\.id).filter { !reached.contains($0) }
        XCTAssertEqual(missing, [], "formas inalcanzables")
    }

    func testSpecialFormsNeedTheirRequirements() throws {
        let engine = try GameEngine.standard()
        var h = try Harness(seed: 5)
        h.hatch()
        var pet = h.pet
        pet.formID = "helechin"
        pet.careProfile = CareProfile()
        pet.careProfile.seconds = 100
        pet.careProfile.wellbeingIntegral = 60 * 100
        let profile = EvolutionEngine.profile(for: pet)
        for id in ["aurorel", "umbrio", "floran"] {
            XCTAssertFalse(EvolutionEngine.isEligible(engine.catalog.form(id)!, profile: profile), id)
        }
    }

    func testFormPerkReducesItsNeedDecay() throws {
        var h = try Harness(mode: .standard)
        h.hatch()
        for kind in NeedKind.allCases { try h.run(.debugSetNeed(kind, 90)) }
        XCTAssertEqual(h.pet.formID, "brumin")
        let perk = h.engine.catalog.form("brumin")!.perk
        XCTAssertEqual(perk.need, .comfort)
        let rates = h.engine.segmentRates(h.save, at: h.now, h.tz)
        let balance = h.engine.balance
        let expected = -(balance.needs.decayPerHour["comfort"]! * balance.needs.stageMultiplier["newborn"]! * perk.decayMultiplier) * h.engine.roomRelief("living", h.save)
        XCTAssertEqual(rates.needs[.comfort]!, expected, accuracy: 0.0001)
    }

    func testTraitsStartFromGenomeAndDriftSlowly() throws {
        var h = try Harness(seed: 9)
        h.hatch()
        let start = h.pet.traits
        XCTAssertGreaterThan(Set(TraitKind.allCases.map { (start[$0] * 10).rounded() }).count, 6)
        try h.run(.debugSetNeed(.satiety, 10))
        try h.run(.feed(foodID: "papilla_valle"))
        for kind in TraitKind.allCases {
            XCTAssertEqual(h.pet.traits[kind], start[kind], accuracy: 1.0, "una comida no cambia la personalidad")
        }
        _ = Archetype.emerging(from: h.pet.traits)
    }
}
