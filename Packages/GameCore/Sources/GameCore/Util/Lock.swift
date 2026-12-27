#if os(WASI)
/// En WebAssembly solo hay un hilo: el cerrojo no hace nada.
public final class GameLock: @unchecked Sendable {
    public init() {}
    public func lock() {}
    public func unlock() {}
}
#else
import Foundation
public typealias GameLock = NSLock
#endif
