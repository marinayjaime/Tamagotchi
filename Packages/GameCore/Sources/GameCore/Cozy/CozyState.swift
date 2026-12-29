#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Lo que se guarda del juego tranquilo.
public struct CozyState: Codable, Equatable, Sendable {
    /// Pasos de la llegada. Cada uno se cierra haciendo algo en la escena, no leyendo instrucciones.
    public enum Intro: String, Codable, CaseIterable, Sendable {
        /// Casa vacía · llega Moka · la primera cosecha · la primera tienda · colocar lo comprado · ya vive aquí.
        case home, welcome, farm, shop, place, done
        var order: Int { Intro.allCases.firstIndex(of: self) ?? 0 }
    }
    public struct Farm: Codable, Equatable, Sendable {
        public var crop: String
        /// Desde cuándo crece lo que hay sin recoger.
        public var since: Date
        public var plots: Int
        /// Mejora de la cesta: su lugar en la lista.
        public var basket: Int
        public var crops: [String]
        public var harvests = 0
    }
    public struct Offer: Codable, Equatable, Sendable {
        public var piece: String
        public var price: Int
        public var until: Date
        public var sold: Bool
        /// La pieza estrella del día. Las partidas de antes no lo llevan.
        public var star: Bool?
    }
    public struct Shop: Codable, Equatable, Sendable {
        public var openedAt: Date
        /// Día de la última reposición: nunca retrocede.
        public var day: Int
        public var offers: [Offer] = []
        public var visits = 0
        public var order: Order?
    }
    public struct Order: Codable, Equatable, Sendable { public var piece: String, readyAt: Date }
    public struct Wild: Codable, Equatable, Sendable { public var id: Int, place: String, find: String }
    public struct Letter: Codable, Equatable, Sendable { public var id: String, at: Date, read: Bool }
    public struct Errand: Codable, Equatable, Sendable {
        public var who: String
        /// `gather`: encontrar cosas; `piece`: poner en casa algo de una clase; `visit`: ir a un sitio.
        public var kind: String
        public var what: String
        public var need: Int
        public var have: Int
        public var seeds: Int
        public var at: Date
    }
    /// En qué se encontró a alguien la última vez: el rato, lo último que se le ha visto hacer (lo más reciente, delante) y en cuántos ratos distintos se le ha visitado.
    public struct Met: Codable, Equatable, Sendable { public var turn: Int, last: [String], times: Int }
    public struct Work: Codable, Equatable, Sendable { public var from: Date, until: Date }
    public struct Away: Codable, Equatable, Sendable { public var place: String, from: Date, until: Date }

    /// Azar propio: no altera ninguna otra decisión del juego.
    public var rng: SeededRNG
    public var startedAt: Date
    public var intro: Intro
    public var farm: Farm
    public var shops: [String: Shop] = [:]
    /// Último día que se enseñó cada pieza.
    public var shown: [String: Int] = [:]
    /// Piezas vistas y piezas que se han tenido alguna vez.
    public var seen: [String] = []
    public var had: [String] = []
    /// Piezas que ya ha estrenado.
    public var used: [String] = []
    public var wild: [Wild] = []
    public var wildSince: Date
    public var serial = 0
    /// Sitios que se conocen, además de la casa y el jardín, y biomas que salen en el mapa.
    public var places: [String] = []
    public var biomes: [String] = []
    public var stories: [String: Date] = [:]
    /// Lo que está esperando a que se vea, y cuántas novedades han salido hoy.
    public var waiting: [String] = []
    public var storyDay = 0
    public var storyCount = 0
    public var storyAt: Date?
    public var letters: [Letter] = []
    public var errand: Errand?
    public var nextErrandAt: Date?
    public var works: [String: Work] = [:]
    /// Sitio del jardín y lo que hay puesto.
    public var garden: [String: String] = [:]
    public var away: Away?
    public var nextAwayAt: Date?
    /// Último día que se charló con cada cual.
    public var chats: [String: Int] = [:]
    /// Lo que se ha visto de cada cual en cada sitio. Las partidas de antes no lo llevan.
    public var met: [String: Met]?
    /// La hoja de sellos y los Momentos que han gustado. Las partidas de antes no los llevan.
    public var stamps: Stamps?
    public var liked: [String]?
}

public enum CozyCommand: Equatable, Sendable {
    /// Cierra un paso de la llegada; `done` se la salta entera sin perder nada.
    case intro(CozyState.Intro)
    case harvest
    case plant(String)
    case unlockCrop(String)
    case buyPlot
    case buyBasket
    case pick(Int)
    case enter(String)
    case buy(shop: String, piece: String)
    case order(shop: String, piece: String)
    case work(String)
    case putOut(spot: Int, piece: String?)
    case story(String)
    case chat(String)
    case claimErrand
    case dropErrand
    /// El sello de hoy.
    case stamp
    /// Gusta, o deja de gustar, un Momento.
    case like(String)
    case debugStory(String)
    case debugAway(String, minutes: Double)
    case debugShop(String)
}
