#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import WebBridge

// Módulo WebAssembly del juego. El navegador llama a estas funciones; no hay bucle principal aquí.
// En modo reactor el código de nivel superior no llega a ejecutarse: todo el estado va en `static`,
// que Swift inicializa en el primer uso.
enum Shared {
    nonisolated(unsafe) static let app = WebApp()
    nonisolated(unsafe) static var replyJSON = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: 1)
    nonisolated(unsafe) static var replyBinary = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: 1)
}

func keep(_ bytes: [UInt8], in buffer: inout UnsafeMutableBufferPointer<UInt8>) {
    buffer.deallocate()
    buffer = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: max(1, bytes.count))
    _ = buffer.initialize(from: bytes)
}

@_cdecl("nido_alloc")
public func nidoAlloc(_ size: Int32) -> UnsafeMutableRawPointer? {
    UnsafeMutableRawPointer.allocate(byteCount: max(1, Int(size)), alignment: 8)
}

@_cdecl("nido_free")
public func nidoFree(_ pointer: UnsafeMutableRawPointer?) {
    pointer?.deallocate()
}

/// Atiende una petición JSON (y, si procede, los bytes de un GLB). La respuesta se lee con `nido_reply_*`.
@_cdecl("nido_call")
public func nidoCall(_ request: UnsafePointer<UInt8>?, _ requestLength: Int32,
                     _ binary: UnsafePointer<UInt8>?, _ binaryLength: Int32) -> Int32 {
    let json = request.map { Data(bytes: $0, count: Int(requestLength)) } ?? Data()
    let bytes = binary.map { Array(UnsafeBufferPointer(start: $0, count: Int(binaryLength))) } ?? []
    let reply = Shared.app.call(json, binary: bytes)
    keep(Array(reply.json), in: &Shared.replyJSON)
    keep(reply.binary, in: &Shared.replyBinary)
    return Int32(reply.json.count)
}

@_cdecl("nido_reply_json")
public func nidoReplyJSON() -> UnsafeMutablePointer<UInt8>? { Shared.replyJSON.baseAddress }

@_cdecl("nido_reply_binary")
public func nidoReplyBinary() -> UnsafeMutablePointer<UInt8>? { Shared.replyBinary.baseAddress }

@_cdecl("nido_reply_binary_length")
public func nidoReplyBinaryLength() -> Int32 { Int32(Shared.replyBinary.count) }

/// Avanza la escena `dt` segundos y devuelve el búfer de fotograma.
@_cdecl("nido_frame")
public func nidoFrame(_ dt: Float) -> UnsafeMutablePointer<Float> {
    Shared.app.advance(dt)
    return Shared.app.frame
}
