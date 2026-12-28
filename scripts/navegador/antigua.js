// Una partida de la versión anterior se trae a esta sin tocar la original. Uso: node antigua.js <partida.json> [carpeta]
// partida.json: el contenido de localStorage de la versión estable con ?debug=1 (claves «nido:d:…»).
const { open } = require('./lib.js'), fs = require('fs'), [,, fuente, carpeta] = process.argv;
(async () => {
  const old = JSON.parse(fs.readFileSync(fuente, 'utf8')), g = await open({ carpeta }), { p, wait, shot, check } = g, kept = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(key => key.startsWith('nido:d:')).sort().map(key => [key, localStorage.getItem(key)])));
  await p.evaluate(all => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value); }, old); await g.load(); const before = await kept(); await wait(2500);
  for (let i = 0; i < 4 && !await p.$('#old-bring'); i++) { await p.click('#film'); await wait(1500); } await shot('pregunta');
  check(!/Alguien/.test(await p.evaluate(() => document.getElementById('film').innerText)), 'se la llama por su nombre'); await p.click('#old-bring'); await g.until(() => nido.state.save?.pet, 'la partida traída'); await wait(3500); await g.until(() => nido.state.cozy, 'la casa traída'); await shot('traida');
  check(await p.evaluate(() => nido.state.cozy.intro === 'done' && nido.state.home.plan.items.length > 0), 'llega con su casa'); check(await kept() === before, 'la partida antigua sigue igual'); await g.end();
})().catch(error => { console.log('FALLO:', error.message.slice(0, 400)); process.exit(1); });
