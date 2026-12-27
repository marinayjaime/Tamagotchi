// Carga el módulo WebAssembly del juego (Swift) y habla con él en JSON.
// Aquí no hay reglas del juego: solo transporte, reloj del sistema y guardado en el navegador.

// La depuración (?debug=1) usa su propia partida: nunca toca la de verdad.
const DEBUG = new URLSearchParams(location.search).has('debug');
const SLOT_PREFIX = DEBUG ? 'nido:d:' : 'nido:p:';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function wasiImports(module, memory) {
  const view = () => new DataView(memory().buffer);
  const bytes = () => new Uint8Array(memory().buffer);
  let line = '';
  const impl = {
    args_sizes_get: (argc, size) => { view().setUint32(argc, 0, true); view().setUint32(size, 0, true); return 0; },
    args_get: () => 0,
    environ_sizes_get: (count, size) => { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0; },
    environ_get: () => 0,
    clock_res_get: (id, out) => { view().setBigUint64(out, 1000000n, true); return 0; },
    clock_time_get: (id, precision, out) => {
      const ms = id === 0 ? Date.now() : performance.now();
      view().setBigUint64(out, BigInt(Math.round(ms * 1e6)), true);
      return 0;
    },
    random_get: (ptr, length) => {
      const target = bytes().subarray(ptr, ptr + length);
      for (let i = 0; i < length; i += 65536) crypto.getRandomValues(target.subarray(i, Math.min(length, i + 65536)));
      return 0;
    },
    fd_write: (fd, iovs, count, written) => {
      let total = 0;
      for (let i = 0; i < count; i++) {
        const ptr = view().getUint32(iovs + i * 8, true), len = view().getUint32(iovs + i * 8 + 4, true);
        line += decoder.decode(bytes().slice(ptr, ptr + len));
        total += len;
      }
      if (line.includes('\n')) { console.warn('[nido]', line.trimEnd()); line = ''; }
      view().setUint32(written, total, true);
      return 0;
    },
    fd_fdstat_get: (fd, out) => {
      if (fd > 2) return 8;
      bytes().fill(0, out, out + 24);
      view().setUint8(out, 2);
      return 0;
    },
    fd_prestat_get: () => 8,
    fd_close: () => 0,
    fd_seek: () => 70,
    fd_read: (fd, iovs, count, read) => { view().setUint32(read, 0, true); return 0; },
    sched_yield: () => 0,
    proc_exit: code => { throw new Error('el módulo terminó con código ' + code); },
  };
  const out = {};
  for (const entry of WebAssembly.Module.imports(module)) {
    if (entry.kind !== 'function') continue;
    out[entry.module] ??= {};
    out[entry.module][entry.name] = impl[entry.name] ?? (() => 52);
  }
  return out;
}

export function readSlots() {
  const slots = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith(SLOT_PREFIX)) slots[key.slice(SLOT_PREFIX.length)] = localStorage.getItem(key);
    }
  } catch (error) { console.info('Sin almacenamiento: la partida no se conservará.', error.name); }
  return slots;
}

function writeSlots(slots) {
  // Primero se escribe lo nuevo; solo después se retira lo que sobra.
  for (const [name, text] of Object.entries(slots)) localStorage.setItem(SLOT_PREFIX + name, text);
  const stale = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith(SLOT_PREFIX) && !(key.slice(SLOT_PREFIX.length) in slots)) stale.push(key);
  }
  stale.forEach(key => localStorage.removeItem(key));
}

async function gunzip(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;   // el servidor ya lo descomprimió
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function loadEngine(url, onProgress, bytes = 0) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('no se pudo descargar ' + url);
  const total = bytes || Number(response.headers.get('Content-Length')) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress?.(total ? Math.min(1, received / total) : 0);
  }
  const buffer = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
  const module = await WebAssembly.compile(await gunzip(buffer));
  let instance;
  instance = await WebAssembly.instantiate(module, wasiImports(module, () => instance.exports.memory));
  const ex = instance.exports;
  ex._initialize?.();

  const engine = {
    saveError: null,
    crashed: null,
    onCrash: null,
    /** Envía una petición al juego. `binary` lleva los bytes de un GLB cuando hace falta. */
    call(op, args = {}, binary = null) {
      if (engine.crashed) throw engine.crashed;
      try { return perform(op, args, binary); } catch (error) { fail(error); throw error; }
    },
    /** Avanza la escena y devuelve el fotograma (colocación, clip y tiempos). */
    frame(dt) {
      if (engine.crashed) return null;
      try { return new Float32Array(ex.memory.buffer, ex.nido_frame(dt), 32); } catch (error) { fail(error); return null; }
    },
  };

  function fail(error) {
    if (engine.crashed) return;
    engine.crashed = error;
    console.error(error);
    engine.onCrash?.(error);
  }

  function perform(op, args, binary) {
    const request = encoder.encode(JSON.stringify({ op, args: { ...args, tz: -new Date().getTimezoneOffset() * 60 } }));
    const pointer = ex.nido_alloc(request.length);
    new Uint8Array(ex.memory.buffer, pointer, request.length).set(request);
    let binaryPointer = 0, binaryLength = 0;
    if (binary) {
      binaryLength = binary.byteLength;
      binaryPointer = ex.nido_alloc(binaryLength);
      new Uint8Array(ex.memory.buffer, binaryPointer, binaryLength).set(new Uint8Array(binary));
    }
    const length = ex.nido_call(pointer, request.length, binaryPointer, binaryLength);
    ex.nido_free(pointer);
    if (binaryPointer) ex.nido_free(binaryPointer);
    const reply = JSON.parse(decoder.decode(new Uint8Array(ex.memory.buffer, ex.nido_reply_json(), length)));
    if (reply.persist) {
      try { writeSlots(reply.persist); engine.saveError = null; } catch (error) { engine.saveError = String(error); }
    }
    return reply;
  }
  return engine;
}
