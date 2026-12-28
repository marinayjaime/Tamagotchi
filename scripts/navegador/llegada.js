// La llegada entera, tocando la pantalla como quien juega. Uso: node llegada.js <carpeta> [mistwood|dewmeadow|pearlcove] [ANCHOxALTO]
const { open } = require('./lib.js'), [,, carpeta, home = 'mistwood', medida] = process.argv;
(async () => {
  const g = await open({ carpeta, medida }), { p, wait, shot, say, until, check } = g, next = () => p.click('#film', { position: { x: 60, y: 200 } }), intro = () => p.evaluate(() => nido.state.cozy.intro);
  await wait(2500); await shot('lluvia'); for (let i = 0; i < 8 && !await p.$('#pet-name'); i++) { await next(); await wait(900); }
  await p.fill('#pet-name', 'Nube'); await shot('nombre'); await p.click('#name-ok');
  for (let i = 0; i < 8 && !await p.$('#home-' + home); i++) { await wait(900); await next(); }
  await wait(1200); await p.click('#home-' + home); await wait(600); await shot('casas'); await p.click('#home-ok'); await wait(8000); await shot('amanece');
  for (let i = 0; i < 12 && !await p.evaluate(() => !!nido.state?.save?.pet && nido.talker.on); i++) { await next().catch(() => {}); await wait(1500); }
  await until(() => nido.talker.on, 'la casa vacía'); await wait(900); await shot('vacia'); check(await p.evaluate(() => nido.state.home.plan.items.length === 0), 'la casa está vacía');
  await say(8); await until(() => nido.talker.on, 'Moka'); await wait(900); await shot('moka'); await say(20); await p.waitForSelector('#pouch-ok'); await shot('semillas'); await p.click('#pouch-ok');
  await until(() => nido.view === 'garden' && nido.talker.on, 'el huerto'); await say(8); await p.waitForSelector('#mark-harvest'); await wait(700); await shot('cosecha'); await p.click('#mark-harvest');
  await until(() => nido.state.cozy.intro === 'shop', 'la primera cosecha'); await until(() => nido.talker.on, 'lo que dice Moka'); await say(12);
  await until(() => nido.view === 'shop.general' && nido.talker.on, 'la tienda'); await wait(900); await say(12); await wait(900); await shot('tienda');
  check(!/\d/.test(await p.$eval('#marks', all => all.textContent)), 'la tienda no enseña precios hasta que se toca una pieza');
  const kind = await p.evaluate(() => nido.state.cozy.shops[0].offers.find(one => one.price <= nido.state.save.wallet.seeds).piece), spot = await p.evaluate(kind => { const { offers } = nido.app, ids = new Set(Object.keys(offers)); for (let y = 90; y < innerHeight - 90; y += 5) for (let x = 5; x < innerWidth; x += 5) if (offers[nido.stage.ware(x, y, ids)] === kind && document.elementFromPoint(x, y)?.id === 'scene') return [x, y]; }, kind);
  check(!!spot, 'la pieza se puede tocar en la sala'); await p.touchscreen.tap(...spot); await p.waitForSelector('#buy'); check(/\d/.test(await p.$eval('#buy', one => one.textContent)), 'al tocarla sale su precio'); await wait(500); await shot('pieza'); await p.click('#buy');
  await until(() => nido.talker.on, 'lo que dice Coral'); await say(12); await until(() => nido.arrange.on, 'colocar'); await wait(1500); await shot('colocar'); await p.click('#decor-drop'); await wait(400); await p.click('#decor-save');
  await until(() => nido.talker.on, 'el final'); await wait(600); await shot('final'); await say(8); await wait(1200); await shot('casa');
  check(await intro() === 'done', 'la llegada termina'); check(await p.evaluate(() => nido.view === 'home' && nido.state.home.plan.items.length === 1), 'hay una pieza puesta en casa'); check(!await p.$('#find-pet'), 'la criatura está en casa');
  await g.end();
})().catch(error => { console.log('FALLO:', error.message.slice(0, 400)); process.exit(1); });
