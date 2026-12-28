extension Balance {
    /// Los vecinos y cómo se hace uno amigo suyo.
    public struct VillageRules: Codable, Sendable {
        public struct Task: Codable, Equatable, Sendable {
            /// crop, dish, material, art, room, craft
            public var kind: String
            public var what: String
            public var amount: Int
        }
        public struct Neighbour: Codable, Sendable, Identifiable {
            public var id: String
            public var name: String
            public var form: String
            public var biome: String
            /// Días desde el nacimiento a partir de los que puede presentarse.
            public var day: Double
            public var seed: Int
            /// Alimentos que le encantan y los que no puede ni ver.
            public var loves: [String]
            public var hates: [String]
            /// Qué muebles prefiere y qué suelos y papeles usa.
            public var cats: [String]
            public var floors: [String]
            public var papers: [String]
            /// Lo que suele traer de su tierra.
            public var material: String
            public var crop: String
            /// Su proyecto: cada capítulo que se le ayuda a cerrar deja una pieza en su casa.
            public var dream: [String]
            public var chapters: [Task]
            /// Viajero: solo está en esta estación, y vuelve cada año.
            public var season: Season?
        }
        public struct Points: Codable, Sendable {
            public var greet, loved, liked, fine, play, gift, help, found, visit, errand, chapter: Int
        }
        public var firstHours: Double
        public var gapMinHours: Double
        public var gapMaxHours: Double
        /// Si al abrir el juego falta menos que esto para la próxima visita, llega enseguida.
        public var soonHours: Double
        public var visitMinutes: Double
        public var openHour: Int
        public var closeHour: Int
        public var parcelChance: Double
        public var parcelsMax: Int
        /// Puntos con los que se llega a cada corazón, del 0 al 10.
        public var hearts: [Int]
        /// Lo más que sube una amistad en un día sin contar los encargos.
        public var dailyPoints: Int
        public var points: Points
        public var tripHeart: Int
        public var tripMinutes: Double
        public var tripEnergy: Double
        public var searches: Int
        public var errands: Int
        public var errandMinHours: Double
        public var errandMaxHours: Double
        /// Lo que se paga por un encargo respecto a lo que vale lo pedido.
        public var errandShare: Double
        public var chapterHearts: [Int]
        public var chapterSeeds: [Int]
        /// Lo que sube a la criatura cada rato con un amigo.
        public var needs: [String: Double]
        /// Días de amistad que tarda su casa en subir un nivel.
        public var levelDays: Double
        public var levelMax: Int
        public var neighbours: [Neighbour]

        public func validate(_ catalog: Catalog) -> [String] {
            var out: [String] = []
            for n in neighbours {
                // Cada vecino tiene su propio dibujo, con su nombre; no es una forma que pueda tomar la criatura.
                if n.form != n.id, catalog.form(n.form) == nil { out.append("vecinos: forma \(n.form)") }
                for food in n.loves + n.hates where catalog.food(food) == nil { out.append("vecinos: alimento \(food)") }
                for piece in n.dream where catalog.home.item(piece) == nil { out.append("vecinos: pieza \(piece)") }
                if n.dream.count != chapterHearts.count || n.chapters.count != chapterHearts.count { out.append("vecinos: capítulos de \(n.id)") }
            }
            if hearts.count != 11 || hearts != hearts.sorted() || chapterSeeds.count != chapterHearts.count { out.append("vecinos: corazones") }
            return out
        }
    }
}
