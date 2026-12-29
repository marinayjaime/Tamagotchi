// Una partida guardada con una versión anterior del juego se abre con esta y deja decorar en toda la casa. Uso: node heredada.js <partida.json> [carpeta] [ANCHOxALTO]
// partida.json: el contenido de localStorage de aquella versión con ?debug=1 (claves «nido:cd:…»).
const { open } = require('./lib.js'), fs = require('fs'), [,, fuente, carpeta, medida = '390x844'] = process.argv;
(async () => {
  const old = JSON.parse(fs.readFileSync(fuente, 'utf8')), g = await open({ carpeta, medida }), { p, wait, shot, check } = g;
  await p.evaluate(all => { localStorage.clear(); for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value); return new Promise(done => { const one = indexedDB.deleteDatabase('nido'); one.onsuccess = one.onerror = one.onblocked = done; }); }, old);
  await g.load(); await wait(2000); await g.hour(12); await wait(800);
  for (let i = 0; i < 4 && await p.$('#overlay:not([hidden]) .primary'); i++) { await p.click('#overlay .primary'); await wait(250); }
  await p.evaluate(() => nido.go('home')); await wait(1800); await shot('casa');
  const now = await p.evaluate(() => { const { home, save } = nido.state; return { shell: home.plan.shell, biome: save.biome, drawn: !!nido.stage.house.shell, nook: nido.stage.house.nook.some(v => v > 0), items: home.plan.items.length, stock: Object.values(home.stock).reduce((a, b) => a + b, 0) }; });
  console.log(JSON.stringify(now)); check([now.biome, now.biome + '.v5', now.biome + '.v6'].includes(now.shell) && now.drawn, 'la casa es la de la lámina'); check(!now.nook, 'el suelo no lleva sombras de la planta anterior');
  // Con el dedo: una pieza a cada esquina del suelo dibujado, más allá de donde llegaba la cuadrícula.
  await p.evaluate(() => nido.arrange.open()); await wait(1200);
  const kinds = await p.evaluate(() => { const a = nido.arrange; for (const { id } of [...a.plan.items]) { if (!a.plan.items.some(item => item.id === id)) continue; a.hold(id); a.store?.(); } return Object.keys(nido.state.home.stock).concat(nido.state.home.plan.items.map(i => i.kind)).filter(k => ['floor'].includes(a.info[k].slot)).sort((x, y) => a.info[x].w * a.info[x].d - a.info[y].w * a.info[y].d).slice(0, 3); });
  const corners = await p.evaluate(() => { const s = nido.stage, floor = s.house.shell.floor, y = ([x, z]) => s.heart.clone().set(x, 0, z).project(s.camera), pick = f => floor.reduce((a, b) => f(y(b)) > f(y(a)) ? b : a), n = floor.length, mid = [0, 1].map(i => floor.reduce((sum, q) => sum + q[i], 0) / n), near = q => q.map((v, i) => v + (mid[i] - v) / Math.hypot(mid[0] - q[0], mid[1] - q[1]) * .9); return { fondo: near(pick(v => v.y)), izquierda: near(pick(v => -v.x)), derecha: near(pick(v => v.x)) }; });
  const where = ([x, z]) => p.evaluate(([x, z]) => { const s = nido.stage, v = s.heart.clone().set(x, 0, z).project(s.camera); return [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight]; }, [x, z]);
  const middle = () => p.evaluate(() => { const at = nido.stage.house.spot(nido.arrange.item()); return [at.x, at.z]; });
  for (const [i, [name, goal]] of Object.entries(corners).entries()) {
    const kind = kinds[i % kinds.length]; if (!kind) { check(false, 'hay algo que colocar'); break; }
    await p.evaluate(kind => { const a = nido.arrange, there = a.plan.items.find(item => item.kind === kind); if (there) a.hold(there.id); else a.add(kind); }, kind); await wait(900);
    // El dedo coge la pieza y la lleva; si el sitio queda fuera de la vista, aguanta en el borde y la casa corre sola.
    const [w, h] = medida.split('x').map(Number), [x0, y0] = await where(await middle()); await p.mouse.move(x0, y0 - 4); await p.mouse.down(); let left = 40;
    for (;;) { const [x, y] = await where(goal), inside = x > 36 && x < w - 36 && y > 75; await p.mouse.move(Math.max(12, Math.min(w - 12, x)), Math.max(y > 75 ? 0 : 62, y - 4), { steps: 3 }); await wait(120); if (inside || !left--) break; }
    await shot(name + '_llevando'); await p.mouse.up(); await wait(350);
    const at = await middle(), edge = await p.evaluate(([x, z]) => { const line = nido.stage.house.shell.floor; return Math.min(...line.map(([x0, z0], i) => { const [x1, z1] = line[(i + 1) % line.length], dx = x1 - x0, dz = z1 - z0, k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x0 - dx * k, z - z0 - dz * k); })); }, at), off = Math.hypot(at[0] - goal[0], at[1] - goal[1]), wrong = await p.evaluate(() => nido.arrange.wrong() ?? null), [ax, ay] = await where(at), [gx, gy] = await where(goal), px = Math.hypot(ax - gx, ay - gy); console.log(name, kind, 'a', off.toFixed(2), `m (${px.toFixed(0)} px) del dedo y`, edge.toFixed(2), 'del borde'); check((off < 1.3 || px < 30) && edge < 1.1 && !wrong /* con la cámara baja, pocos puntos de pantalla son mucho fondo: manda lo que se ve */, `${kind} se queda junto al borde: ${name}`);
    await p.evaluate(() => nido.arrange.hold(null)); await wait(500);
  }
  await shot('colocado'); await p.evaluate(() => nido.arrange.save()); await wait(1500); check(await p.evaluate(() => !nido.arrange.on), 'se guarda'); await shot('guardado');
  const kept = await p.evaluate(() => { nido.send('persist'); return nido.state.home.plan.items.length; }); await g.load(); await wait(1200); check(await p.evaluate(n => nido.state.home.plan.items.length === n && nido.state.home.plan.shell.split('.')[0] === nido.state.save.biome, kept), 'sigue igual al volver'); await g.end();
})().catch(error => { console.log('FALLO:', error.stack.slice(0, 500)); process.exit(1); });
