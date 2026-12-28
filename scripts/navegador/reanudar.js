// Cerrar la app en cada paso de la llegada y volver a abrir: sigue donde estaba.
const { open } = require('./lib.js');
(async () => {
  const g = await open({ carpeta: process.argv[2] }), { p, wait, check } = g, seen = [];
  await p.evaluate(() => { for (const lineage of ['grove', 'brumal', 'lumen', 'forest']) if (nido.send('arrive', { lineage, name: 'Nube', biome: 'mistwood' }).ok) break; nido.engine.call('persist'); });
  for (let i = 0; i < 7; i++) {
    await wait(400); await g.load(); await wait(2500); const [step, view] = await p.evaluate(() => [nido.state.cozy.intro, nido.view]); seen.push(step); await g.shot(step);
    check(view === { home: 'home', welcome: 'home', farm: 'garden', shop: 'shop.general', place: 'home', done: 'home' }[step], `al volver en «${step}» se está en su sitio (${view})`); if (step === 'done') break;
    await p.evaluate(step => {
      const quiet = { silent: true }, { state } = nido;
      if (step === 'shop') nido.cozy('buy', { id: 'general', piece: state.cozy.shops[0].offers.find(one => one.price <= state.save.wallet.seeds).piece }, quiet);
      else if (step === 'place') { const plan = structuredClone(state.home.plan); plan.items.push(nido.engine.call('homeSpot', { plan, kind: Object.keys(state.home.stock)[0], x: 0, z: 0 }).extra); nido.command('arrangeHome', { plan }); }
      else if (step === 'farm') nido.cozy('harvest', {}, quiet); else nido.cozy('intro', { id: step === 'home' ? 'welcome' : 'farm' }, quiet);
      nido.engine.call('persist');
    }, step);
  }
  check(seen.join() === 'home,welcome,farm,shop,place,done', 'se pasa por todos los pasos: ' + seen); await g.end();
})().catch(error => { console.log('FALLO:', error.message.slice(0, 400)); process.exit(1); });
