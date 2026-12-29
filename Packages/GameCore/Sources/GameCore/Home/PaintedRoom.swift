#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Un sitio ajeno con su propia lámina: una tienda o la casa de un vecino. Los muebles están pintados; aquí solo está por dónde se anda y dónde se pone lo que se vende.
/// Las medidas salen de `ArtDirectionComercios/localizaciones.json` (`ArtStudio/paper/locales.py`), ya en metros.
public struct PaintedRoom: Codable, Equatable, Sendable {
    /// Algo a la venta, en su hueco.
    public struct Ware: Codable, Equatable, Sendable {
        public var id: Int, kind: String, star: Bool
        public var x: Double, z: Double
        /// Lo que puede medir sin tapar a nadie.
        public var w: Double, h: Double
    }
    public var plate: String
    /// Puntos de la lámina por metro, el punto que cae en el origen y lo que mide.
    public var unit: Double, pin: [Double], size: [Double]
    /// Dónde se puede poner a alguien o algo: un polígono de [x, z]. No es un camino: aquí nadie anda.
    public var area: [[Double]]
    /// Sitios fijos de quien recibe y de la criatura cuando va de visita.
    public var host: [Double], visitor: [Double]
    /// Los sitios que va ocupando quien vive en la casa, según el rato.
    public var posts: [[Double]]?
    /// Huecos para la mercancía, la pieza estrella en el primero: [x, z, ancho, alto].
    public var slots: [[Double]]
    public var wares: [Ware]?

    /// La misma sala con lo que hoy se vende.
    func showing(_ offers: [CozyState.Offer]) -> PaintedRoom {
        var room = self, next = 1
        room.wares = offers.enumerated().compactMap { i, offer in
            let star = offer.star == true, n = star ? 0 : next
            if !star { next += 1 }
            // Lo vendido deja su hueco: lo demás no se mueve en todo el día.
            guard !offer.sold, let at = slots[safe: n] else { return nil }
            return Ware(id: 1000 + i, kind: offer.piece, star: star, x: at[0], z: at[1], w: at[2], h: at[3])
        }
        return room
    }

    /// Lo que se sale el polígono al pasarlo a la cuadrícula: menos que el radio de la criatura más pequeña, así que los pies nunca salen de él.
    static let rim = 0.1
    /// Hasta dónde se para alguien a cada lado: lo que en un móvil de pie se ve entero.
    static let seen = 2.6
    /// Distancia al borde del polígono: positiva dentro.
    func inside(_ x: Double, _ z: Double) -> Double {
        var within = false, least = Double.infinity, j = area.count - 1
        for i in area.indices {
            let (ax, az, bx, bz) = (area[i][0], area[i][1], area[j][0], area[j][1])
            if (az > z) != (bz > z), x < (bx - ax) * (z - az) / (bz - az) + ax { within.toggle() }
            let dx = bx - ax, dz = bz - az, k = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / max(1e-9, dx * dx + dz * dz)))
            let ex = x - ax - dx * k, ez = z - az - dz * k
            least = min(least, (ex * ex + ez * ez).squareRoot())
            j = i
        }
        return within ? least : -least
    }

    /// Un recuadro en la vista: por dónde queda en pantalla alguien o algo que está de pie en el suelo.
    struct Box { var x: Double, w: Double, low: Double, high: Double
        func over(_ o: Box) -> Double { max(0, min(x + w / 2, o.x + o.w / 2) - max(x - w / 2, o.x - o.w / 2)) * max(0, min(high, o.high) - max(low, o.low)) }
    }
    static func box(_ x: Double, _ z: Double, _ w: Double, _ h: Double) -> Box { let y = -z * 0.565; return Box(x: x, w: w, low: y, high: y + h) }
}
