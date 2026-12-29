// Una vuelta por todo el juego tras `dias` días: casa, jardín, prado, tiendas, mapa, baúl, diario y editor. Uso: node vuelta.js <carpeta> [ANCHOxALTO] [dias] [sitios|menus]
const { open, settle, layout } = require('./lib.js'), [,, carpeta, medida, dias = '12', parte = ''] = process.argv;
(async () => {
  const g = await open({ carpeta, medida }), { p, wait, shot, check } = g, look = async name => { await shot(name); for (const one of await layout(p)) check(false, `${name}: ${one}`); };
  await settle(g); for (let i = 0; i < +dias; i++) await g.day(); await g.hour(12); await wait(300); for (let i = 0; i < 4 && await p.$('#overlay:not([hidden]) .primary'); i++) { await p.click('#overlay .primary'); await wait(400); }
  const places = await p.evaluate(() => nido.state.cozy.shops.filter(shop => shop.known).map(shop => 'shop.' + shop.id)); check(+dias < 10 || places.length === 5, `se conocen las cinco tiendas (${places})`);
  if (parte !== 'menus') for (const place of ['garden', 'meadow', ...places, 'home']) { await g.go(place); await wait(1200); check(await p.evaluate(() => nido.view) === place, 'se llega a ' + place); await look(place); }
  if (parte !== 'sitios') {
    for (const sheet of ['phone', 'map', 'stamps', 'moments', 'album', 'guide', 'mail', 'book', 'trunk', 'settings']) { await p.evaluate(name => nido.open(name), sheet); await wait(700); check(await p.isVisible('#sheet'), 'se abre ' + sheet); await look(sheet); await p.click('#sheet-close'); await wait(300); }
    if (places[0]) { await g.go(places[0]); await p.click('#open-shelf'); await wait(600); await look('hoy-hay'); await p.click('#sheet-close'); await g.go('home'); }
    await p.click('#open-decor'); await wait(1200); await look('decorar'); await p.evaluate(() => nido.arrange.close());
  }
  await g.end();
})().catch(error => { console.log('FALLO:', error.message.slice(0, 400)); process.exit(1); });
