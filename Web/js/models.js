// Lectura de modelos glTF. Acepta las dos formas del formato: GLB (binario) y glTF en JSON con el búfer incluido,
// que hace falta en alojamientos que no sirven archivos .glb. El resto de la app siempre recibe un GLB.

/** Une el JSON y el búfer de un glTF en un GLB (especificación glTF 2.0, «GLB File Format»). */
async function packGLB(gltf) {
  if (gltf.buffers?.length !== 1 || !gltf.buffers[0].uri?.startsWith('data:')) throw new Error('glTF sin búfer incluido');
  const text = gltf.buffers[0].uri, encoded = atob(text.slice(text.indexOf(',') + 1));
  const body = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) body[i] = encoded.charCodeAt(i);
  delete gltf.buffers[0].uri;
  const head = new TextEncoder().encode(JSON.stringify(gltf));
  const pad = n => (n + 3) & ~3, headSize = pad(head.length), bodySize = pad(body.length), total = 12 + 8 + headSize + 8 + bodySize;
  const out = new Uint8Array(total), view = new DataView(out.buffer);
  [0x46546C67, 2, total, headSize, 0x4E4F534A].forEach((word, i) => view.setUint32(i * 4, word, true));
  out.fill(0x20, 20, 20 + headSize);
  out.set(head, 20);
  view.setUint32(20 + headSize, bodySize, true);
  view.setUint32(24 + headSize, 0x004E4942, true);
  out.set(body, 28 + headSize);
  return out.buffer;
}

export async function fetchModel(entry) {
  const response = await fetch(entry.url);
  if (!response.ok) throw new Error('falta ' + entry.file);
  // Los modelos propios van comprimidos: el navegador los descomprime sin librerías (Safari 16.4 o posterior).
  if (entry.file.endsWith('.gz')) return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return /\.(gltf|json)$/.test(entry.file) ? packGLB(await response.json()) : response.arrayBuffer();
}
