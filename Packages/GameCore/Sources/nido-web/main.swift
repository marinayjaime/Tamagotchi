#if os(WASI)
// En WebAssembly se usa solo la parte esencial de Foundation: la completa arrastra 37 MB de datos de ICU.
import FoundationEssentials
import WASILibc
#else
import Foundation
#endif
import WebBridge

// Módulo WebAssembly del juego. El navegador llama a estas funciones; no hay bucle principal aquí.
var app = WebApp()
var replyJSON = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: 0)
var replyBinary = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: 0)

func keep(_ bytes: [UInt8], in buffer: inout UnsafeMutableBufferPointer<UInt8>) {
    buffer.deallocate()
    buffer = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: bytes.count)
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
    let reply = app.call(json, binary: bytes)
    keep(Array(reply.json), in: &replyJSON)
    keep(reply.binary, in: &replyBinary)
    return Int32(replyJSON.count)
}

@_cdecl("nido_reply_json")
public func nidoReplyJSON() -> UnsafeMutablePointer<UInt8>? { replyJSON.baseAddress }

@_cdecl("nido_reply_binary")
public func nidoReplyBinary() -> UnsafeMutablePointer<UInt8>? { replyBinary.baseAddress }

@_cdecl("nido_reply_binary_length")
public func nidoReplyBinaryLength() -> Int32 { Int32(replyBinary.count) }

/// Avanza la escena `dt` segundos y devuelve el búfer de fotograma.
@_cdecl("nido_frame")
public func nidoFrame(_ dt: Float) -> UnsafeMutablePointer<Float> {
    app.advance(dt)
    return app.frame
}
