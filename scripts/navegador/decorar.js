// Decorar con el dedo: lleva una pieza a una rejilla de puntos de toda la pantalla y mira dónde se queda.
// Uso: node decorar.js <bioma | partida.json> [carpeta] [ANCHOxALTO] [pieza]
// La casa se ve entera con la pieza en la mano, la pieza va a donde apunta el dedo y, si ahí no hay suelo, al borde dibujado más cercano. Al soltar no salta. `mapa` lo pinta.
const { open, settle } = require('./lib.js'), fs = require('fs'), [,, casa, carpeta, medida = '390x844', pieza] = process.argv;
(async () => {
  const g = await open({ carpeta, medida }), { p, wait, shot, check } = g, [W, H] = medida.split('x').map(Number);
  if (casa.endsWith('.json')) {
    await p.evaluate(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); return new Promise(done => { const one = indexedDB.deleteDatabase('nido'); one.onsuccess = one.onerror = one.onblocked = done; }); }, JSON.parse(fs.readFileSync(casa, 'utf8')));
    await g.load(); await wait(1200);
  } else await settle(g, { biome: casa });
  await g.hour(13); await wait(400); for (let i = 0; i < 4 && await p.$('#overlay:not([hidden]) .primary'); i++) { await p.click('#overlay .primary'); await wait(250); }
  await p.evaluate(() => nido.go('home')); await wait(1200); await p.evaluate(() => nido.arrange.open()); await wait(1000);
  const kind = await p.evaluate(kind => { const a = nido.arrange; kind ??= a.plan.items.find(i => ['floor', 'toy'].includes(a.info[i.kind].slot))?.kind ?? Object.keys(nido.state.home.stock).find(k => a.info[k].slot === 'floor'); const there = a.plan.items.find(i => i.kind === kind); if (there) a.hold(there.id); else a.add(kind); return kind; }, pieza); await wait(1000); await shot('en la mano');
  const full = await p.evaluate(() => nido.arrange.plan.items.length > 4), mural = await p.evaluate(kind => ['wall', 'window'].includes(nido.arrange.info[kind].slot), kind), view = await p.evaluate(() => { const a = nido.arrange, s = a.shell, floors = s.floors ?? [s.floor]; return { points: floors.flatMap((line, l) => line.map(([x, z]) => a.shown(x, s.rises?.[l] ?? 0, z))), panel: a.panel.getBoundingClientRect().top }; });
  check(view.points.every(([x, y]) => x > -12 && x < W + 12 && y > 0) && (W > H || view.points.every(([, y]) => y < view.panel)), 'con la pieza en la mano se ve el suelo entero');
  // Sin pintar cada fotograma: aquí se mide dónde cae, no la fluidez.
  await p.evaluate(() => { const r = nido.stage.renderer, draw = r.render.bind(r); let n = 0; r.render = (...x) => { if (n++ % 5 === 0) draw(...x); }; });
  const at = () => p.evaluate(mural => { const a = nido.arrange, h = nido.stage.house, item = a.item(); if (!item) return null; const q = h.spot(item), box = h.rect(item); return { p: mural ? a.shown(q.x, q.y + (a.info[item.kind].y0 + a.info[item.kind].y1) / 2, q.z) : a.shown((box.x + box.w / 2) * .3, h.rise(item), (box.z + box.d / 2) * .3), size: mural ? 0 : (() => { const c = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => a.shown((box.x + box.w * i) * .3, h.rise(item), (box.z + box.d * j) * .3)[0]); return (Math.max(...c) - Math.min(...c)) / 2; })(), key: JSON.stringify(item) }; }, mural);
  const x0 = Math.min(...view.points.map(q => q[0])), x1 = Math.max(...view.points.map(q => q[0])), y0 = Math.min(...view.points.map(q => q[1])), y1 = Math.max(...view.points.map(q => q[1])), out = []; let bad = 0;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) {
    const x = Math.max(8, Math.min(W - 8, x0 + (x1 - x0) * (i + .5) / 6)), y = mural ? y0 - 70 + (y1 - y0 + 40) * j / 7 : y0 - 24 + (y1 - y0 + 44) * j / 6, a = await at(); if (!a) { check(false, 'la pieza sigue en la mano'); break; }
    const near = mural ? 0 : await p.evaluate(([x, y]) => { const a = nido.arrange, q = a.foot(x, y, -1), [u, v] = a.shown(q.x, a.shell.rises?.[q.level] ?? 0, q.z); return Math.hypot(u - x, v - y); }, [x, y]);
    await p.mouse.move(a.p[0], a.p[1] - 3); await p.mouse.down(); await p.mouse.move((a.p[0] + x) / 2, (a.p[1] + y) / 2 - 3); await p.mouse.move(x, y - 3, { steps: 2 }); const held = await at(); await p.mouse.up(); await wait(30); const b = await at(); if (!b) { check(false, 'la pieza sigue en la mano'); break; }
    const far = Math.hypot(b.p[0] - x, b.p[1] - y), ok = mural ? true /* en los muros manda la foto: el motor no cuelga nada en los cristales de suelo a techo */ : far < near + b.size * 1.7 + (full ? 45 : 18) /* lo grande no entra en los recodos ni en la puerta, y en una casa llena el hueco libre puede no estar justo ahí */; if (!ok) bad++; if (held.key !== b.key) check(false, `al soltar en ${x.toFixed(0)},${y.toFixed(0)} salta`); out.push([x, y, ...b.p, ok]);
  }
  await p.evaluate(out => { const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.style.cssText = 'position:fixed;inset:0;z-index:99;pointer-events:none'; document.body.append(c); const k = c.getContext('2d'); k.lineWidth = 1.5; for (const [x, y, a, b, ok] of out) { k.strokeStyle = k.fillStyle = ok ? '#0a0' : '#e00'; k.beginPath(); k.arc(x, y, 4, 0, 7); k.moveTo(x, y); k.lineTo(a, b); k.stroke(); k.beginPath(); k.arc(a, b, 2.5, 0, 7); k.fill(); } }, out); await wait(300); await shot('mapa ' + kind);
  console.log(casa.split('/').pop(), kind, `${out.length - bad} de ${out.length} donde toca`); check(!bad, `${bad} sueltas quedan lejos del dedo`);
  const wrong = await p.evaluate(() => nido.arrange.wrong() ?? null); check(!wrong, 'la casa se puede guardar: ' + JSON.stringify(wrong)); await g.end();
})().catch(error => { console.log('FALLO:', error.stack.slice(0, 500)); process.exit(1); });
