// Guarda la partida de forma que cerrar la app de golpe no la pierda.
// `localStorage` se escribe en memoria y el navegador lo baja a disco cuando quiere: por sí solo no basta.
// Aquí cada guardado va además a IndexedDB, pidiendo escritura inmediata, y a una tercera copia en Cache Storage.
// Este archivo no interpreta la partida: solo la mueve, la numera y elige la copia más reciente.

const DEBUG = new URLSearchParams(location.search).has('debug');
const PREFIX = DEBUG ? 'nido:d:' : 'nido:p:', SEAL = 'sello.json', LOG = 'nido-partida', KEEP = 8, SPACING = 20 * 60e3;
const soon = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('sin respuesta del almacén')), ms))]);
const ask = request => new Promise((yes, no) => { request.onsuccess = () => yes(request.result); request.onerror = () => no(request.error); });

let opening = null, stamp = 0, lastHistory = 0, line = Promise.resolve();
function database() {
  return opening ??= soon(new Promise((yes, no) => {
    const request = indexedDB.open('nido', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('partidas');
    request.onsuccess = () => { const db = request.result; db.onclose = db.onversionchange = () => { db.close(); opening = null; }; yes(db); };
    request.onerror = () => no(request.error);
  }), 4000).catch(error => { opening = null; throw error; });
}
async function table(mode, work) {
  const db = await database();
  let open; try { open = db.transaction('partidas', mode, { durability: 'strict' }); } catch { open = db.transaction('partidas', mode); }
  const done = new Promise((yes, no) => { open.oncomplete = yes; open.onerror = open.onabort = () => no(open.error || new Error('guardado interrumpido')); });
  const out = await work(open.objectStore('partidas'));
  await done;
  return out;
}

/** ¿Hay criatura en esta copia? */
const holds = item => item.pet || Object.entries(item.slots).some(([name, text]) => name.startsWith('partida') && /"pet"\s*:\s*\{/.test(text));

function local() {
  const slots = {};
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key.startsWith(PREFIX)) slots[key.slice(PREFIX.length)] = localStorage.getItem(key); } } catch { return null; }
  let seal = null; try { seal = JSON.parse(slots[SEAL]); } catch { /* partida anterior al sello */ }
  delete slots[SEAL];
  return Object.keys(slots).length ? { n: 0, at: 0, pet: null, ...seal, slots, from: 'local' } : null;
}
function writeLocal(record) {
  // Primero se escribe lo nuevo; solo después se retira lo que sobra. El sello va al final: si falta algo, no cuenta.
  for (const [name, text] of Object.entries(record.slots)) localStorage.setItem(PREFIX + name, text);
  localStorage.setItem(PREFIX + SEAL, JSON.stringify({ n: record.n, at: record.at, pet: record.pet, fresh: record.fresh }));
  const stale = [];
  for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i), name = key.slice(PREFIX.length); if (key.startsWith(PREFIX) && name !== SEAL && !(name in record.slots)) stale.push(key); }
  stale.forEach(key => localStorage.removeItem(key));
}
const cacheKey = () => new URL('partida-' + (DEBUG ? 'd' : 'p') + '.json', location.href).href;
async function cached() { const hit = await (await caches.open(LOG)).match(cacheKey()); return hit ? { ...await hit.json(), from: 'cache' } : null; }

async function spare(record) { await (await caches.open(LOG)).put(cacheKey(), new Response(JSON.stringify(record), { headers: { 'Content-Type': 'application/json' } })); }

/** Copias disponibles, de la mejor a la peor. Una partida con criatura gana a una vacía, salvo que se haya empezado de nuevo a propósito. */
export async function candidates() {
  const near = local(), [deep, third] = await Promise.all([
    table('readonly', store => ask(store.get(PREFIX + 'actual'))).then(r => r && { ...r, from: 'disco' }, () => null),
    soon(cached(), 2500).catch(() => null),
  ]);
  const own = [near, deep].filter(Boolean).sort((a, b) => b.n - a.n), out = [...own];
  // La tercera copia puede venir de Safari al abrir desde la pantalla de inicio: solo sirve si aquí no hay nada mejor.
  if (third) out.push(third);
  stamp = Math.max(0, ...out.map(item => item.n));
  if (own[0]?.fresh) return own;
  const past = await history().catch(() => []);
  const all = [...out, ...past.map(item => ({ ...item, from: 'historial' }))], keepers = all.filter(holds);
  return [...keepers, ...all.filter(item => !keepers.includes(item))];
}

/** Conserva una versión nueva. Devuelve una promesa que se cumple cuando está en disco. */
export function keep(slots, pet, fresh) {
  const record = { n: ++stamp, at: Date.now(), pet, fresh: !pet && fresh, slots };
  // Una partida vacía nunca pisa a una con criatura si nadie ha pedido empezar de nuevo: puede que solo haya fallado la lectura.
  const guards = old => !record.pet && !record.fresh && old && holds(old);
  let error = null; try { if (!guards(local())) writeLocal(record); } catch (problem) { error = problem; }
  // En fila: un guardado viejo nunca pisa a uno nuevo.
  const deep = line = line.catch(() => {}).then(() => table('readwrite', async store => {
    if (guards(await ask(store.get(PREFIX + 'actual')))) return;
    store.put(record, PREFIX + 'actual');
    if (pet && record.at - lastHistory > SPACING) { lastHistory = record.at; store.put(record, PREFIX + 'h:' + String(record.at).padStart(15, '0')); prune(store); }
  }));
  if (pet) spare(record).catch(() => {});
  return deep.catch(problem => { if (error) throw problem; });
}
const range = () => IDBKeyRange.bound(PREFIX + 'h:', PREFIX + 'h:~');
function prune(store) { const request = store.getAllKeys(range()); request.onsuccess = () => request.result.slice(0, -KEEP).forEach(key => store.delete(key)); }
/** Versiones anteriores con criatura, de la más nueva a la más vieja. */
export async function history() { return (await table('readonly', store => ask(store.getAll(range())))).reverse(); }
/** Antes de empezar de cero o de cambiar de partida: la que hay pasa al historial, nunca se borra. */
export function shelve() {
  const near = local();
  line = line.catch(() => {}).then(() => table('readwrite', async store => {
    const now = await ask(store.get(PREFIX + 'actual')) || near;
    if (now && holds(now)) store.put(now, PREFIX + 'h:' + String(now.at || Date.now()).padStart(15, '0'));
  }));
}
/** Vuelve a una versión anterior. Tras esto hay que recargar la página. */
export async function adopt(record) { shelve(); await keep(record.slots, true); }
export const settled = () => line.catch(() => {});

/** Estreno: las partidas empezadas antes de esta fecha se retiran una sola vez, con todas sus copias. Lo pidió Jaime al cerrar esta versión. */
const PREMIERE = Date.UTC(2026, 11, 28, 3, 20), MARK = 'nido:estreno-' + (DEBUG ? 'd' : 'p');
function born(record) {
  for (const [name, text] of Object.entries(record.slots || {})) {
    if (!name.startsWith('partida')) continue;
    try { const at = JSON.parse(text.slice(text.indexOf('\n') + 1)).createdAt; if (at) return at * 1000; } catch { /* ilegible: manda la fecha del guardado */ }
  }
  return record.at || 0;
}
export async function premiere() {
  try { if (localStorage.getItem(MARK)) return false; } catch { return false; }
  const old = record => record && born(record) < PREMIERE;
  let gone = false;
  if (old(local())) {
    gone = true;
    Object.keys(localStorage).filter(key => key.startsWith(PREFIX)).forEach(key => localStorage.removeItem(key));
  }
  // Si un almacén no responde se vuelve a intentar al abrir la próxima vez: la marca solo se pone con todo limpio.
  try {
    await table('readwrite', async store => {
      const keys = await ask(store.getAllKeys(IDBKeyRange.bound(PREFIX, PREFIX + '~')));
      for (const key of keys) if (old(await ask(store.get(key)))) { gone = true; store.delete(key); }
    });
    const third = await soon(cached(), 2500);
    if (old(third)) { gone = true; await (await caches.open(LOG)).delete(cacheKey()); }
    localStorage.setItem(MARK, String(Date.now()));
  } catch { /* se repetirá */ }
  return gone;
}
