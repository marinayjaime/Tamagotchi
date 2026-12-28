// Sin conexión: primero la red para el código y los datos; los modelos y el motor llevan versión en la URL
// y se sirven desde la copia local.
// Las copias `nido-` eran de la versión retirada. `nido-partida` guarda partidas: no se borra nunca.
const CACHE = 'cozy-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (/^(cozy|nido)-/.test(name) && name !== CACHE && name !== 'nido-partida') await caches.delete(name);
  await self.clients.claim();
})()));
async function store(cache, url, request, response, versioned) {
  if (versioned) {
    // Al llegar una versión nueva se retira la anterior del mismo archivo.
    for (const old of await cache.keys()) if (new URL(old.url).pathname === url.pathname && old.url !== request.url) await cache.delete(old);
  }
  await cache.put(request, response);
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const versioned = url.searchParams.has('v');
    if (versioned) {
      const hit = await cache.match(event.request);
      if (hit) return hit;
    }
    try {
      const response = await fetch(event.request, versioned ? {} : { cache: 'no-cache' });
      // Guardar la copia no retrasa la respuesta, y si no queda espacio la app sigue funcionando.
      if (response.ok) event.waitUntil(store(cache, url, event.request, response.clone(), versioned).catch(() => {}));
      return response;
    } catch (error) {
      const hit = await cache.match(event.request, { ignoreSearch: event.request.mode === 'navigate' });
      if (hit) return hit;
      throw error;
    }
  })());
});
