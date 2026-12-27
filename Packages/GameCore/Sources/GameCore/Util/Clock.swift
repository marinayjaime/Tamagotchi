#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif

/// Fuente de tiempo inyectable. Las reglas nunca llaman a `Date()` directamente.
public protocol GameClock: Sendable {
    func now() -> Date
}

public struct SystemClock: GameClock {
    public init() {}
    public func now() -> Date { Date() }
}

/// Reloj real más un desfase ajustable. Lo usa el panel de depuración para viajar en el tiempo.
public final class OffsetClock: GameClock, @unchecked Sendable {
    private let lock = GameLock()
    private var offset: TimeInterval

    public init(offset: TimeInterval = 0) { self.offset = offset }

    public func now() -> Date {
        lock.lock(); defer { lock.unlock() }
        return Date().addingTimeInterval(offset)
    }

    public func advance(by seconds: TimeInterval) {
        lock.lock(); offset += seconds; lock.unlock()
    }

    public var currentOffset: TimeInterval {
        lock.lock(); defer { lock.unlock() }
        return offset
    }
}

/// Reloj totalmente manual para pruebas.
public final class FakeClock: GameClock, @unchecked Sendable {
    private let lock = GameLock()
    private var current: Date

    public init(_ start: Date) { self.current = start }

    public func now() -> Date {
        lock.lock(); defer { lock.unlock() }
        return current
    }

    public func set(_ date: Date) {
        lock.lock(); current = date; lock.unlock()
    }

    public func advance(by seconds: TimeInterval) {
        lock.lock(); current = current.addingTimeInterval(seconds); lock.unlock()
    }
}
